/**
 * What has happened to a room since it began. Events tell the players who are there; whoever builds the room later (late
 * join, reconnect, restored renderer) only gets the layout. So the layout remembers what lasts: the state of its
 * hazards, limited sight, weather, the size of pools, and every 'env' change that names a thing it is about (`hold`).
 *
 * The simulation applies this to everything it emits (World.emit); a guest applies it to everything he receives, so
 * that his copy of the layout stays the one the host would send.
 */
import type { RoomLayout, SimEvent } from '../api';

const SIGHT = 'darkness_';
const WEATHER = 'weather_';
const POOL = 'pool_';

export function keepRoomState(l: RoomLayout, ev: SimEvent): void {
  if (ev.t === 'hazard') {
    for (let i = 0; i < l.hazards.length; i++) {
      const h = l.hazards[i];
      if (h.id !== ev.id) continue;
      // back to rest is no news; going out without ever having come on is
      const rests = ev.state === 'off' && h.state !== undefined && h.state !== 'off';
      h.state = rests ? undefined : ev.state;
      h.stateDir = ev.state === 'off' ? undefined : ev.dir;
      return;
    }
    return;
  }
  if (ev.t !== 'env' || ev.cut) return;
  if (ev.change.startsWith(SIGHT)) {
    const v = Number(ev.change.slice(SIGHT.length));
    if (v >= 0 && v <= 100) l.darkness = l.limitedSight = v / 100;
    return;
  }
  if (ev.change.startsWith(WEATHER)) {
    l.weather = ev.change.slice(WEATHER.length);
    return;
  }
  if (ev.change.startsWith(POOL)) {
    resizePool(l, ev.change);
    return;
  }
  if (ev.hold === undefined) return;
  const list = (l.holds ??= []);
  // the newest change goes to the end: replayed, they come in the order in which they happened
  for (let i = list.length - 1; i >= 0; i--) if (list[i].key === ev.hold) list.splice(i, 1);
  list.push(ev.dir === undefined ? { key: ev.hold, change: ev.change } : { key: ev.hold, change: ev.change, dir: ev.dir });
}

/** 'pool_<hazard>_<radius * 10>'. The host's own radius is finer than the message and stays as it is. */
function resizePool(l: RoomLayout, change: string): void {
  const cut = change.indexOf('_', POOL.length);
  const id = Number(change.slice(POOL.length, cut));
  const r = Number(change.slice(cut + 1)) / 10;
  if (cut < 0 || !(r >= 0)) return;
  for (let i = 0; i < l.hazards.length; i++) if (l.hazards[i].id === id && Math.abs(l.hazards[i].r - r) > 0.06) l.hazards[i].r = r;
}
