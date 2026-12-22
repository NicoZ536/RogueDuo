/**
 * Scripts of the two region modifiers:
 *   al_mod_glutregen    ember rain in every room (denser), fire fields creep faster
 *   al_mod_nachruecken  an extra wave of soldiers in formation after the last regular one
 */
import { DB } from '../../../data/registry';
import type { HazardDef } from '../../../data/types';
import type { World } from '../../core/world';
import { registerModifierScript } from '../../enemies/modifiers';
import type { ExpeditionScene } from '../../expedition/scene';
import { TEAM_ENEMY } from '../../core/entities';
import { getHazardScript, type HazardRuntime } from '../../world/hazards';
import { clampX, clampY } from '../../ai/patterns/lib';
import { REGION_ID } from './util';

const denser = new Map<number, HazardDef>();
/** hz_ember_rain with a shorter interval (cached: defs are shared data). */
function denseRain(mul: number): HazardDef | null {
  const def = DB.hazards.find('hz_ember_rain');
  if (!def) return null;
  let d = denser.get(mul);
  if (!d) {
    d = { ...def, params: { ...def.params, interval: (def.params.interval ?? 1.6) * mul } };
    denser.set(mul, d);
  }
  return d;
}

const FIGHT_ROOMS = ['combat', 'elite', 'challenge', 'treasure', 'event'];
registerModifierScript('al_mod_glutregen', {
  onRoomStart(w, def) {
    if (w.layout.scene !== REGION_ID) return;
    const p = def.params ?? {};
    for (const h of w.hazards) if (h.def.script === 'al_fire_spread') h.n[0] = p.fireSpreadMul ?? 2;
    if (!FIGHT_ROOMS.includes(w.layout.roomType)) return;
    const rain = denseRain(p.strikeIntervalMul ?? 0.75);
    const script = rain ? getHazardScript(rain.script) : undefined;
    if (!rain || !script) return;
    w.layout.weather = 'ember_rain';
    for (const h of w.hazards) {
      if (h.def.id !== rain.id) continue;
      h.def = rain;
      return;
    }
    const h: HazardRuntime = { inst: { id: 9100, def: rain.id, shape: 'circle', x: w.layout.w / 2, y: w.layout.h / 2, r: 0 }, def: rain, script, t: 0, state: 0, acc: 0, n: new Float64Array(4) };
    w.hazards.push(h);
    script.init?.(w, h);
  },
});

/** Rooms (World.roomSerial at entry) whose extra waves have been called: waves already sent. */
interface March {
  sent: number;
}
const marches = new WeakMap<World, March>();

function living(w: World): number {
  let n = 0;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a.alive && a.team === TEAM_ENEMY && !a.passive) n++;
  }
  return n;
}
registerModifierScript('al_mod_nachruecken', {
  onRoomStart(w) {
    marches.set(w, { sent: 0 });
  },
  tick(w, def) {
    if (w.run.phase !== 'combat' || w.scene.id !== 'expedition') return;
    const type = w.layout.roomType;
    if (type !== 'combat' && type !== 'elite') return;
    const m = marches.get(w);
    const p = def.params ?? {};
    if (!m || m.sent >= (p.extraWaves ?? 1)) return;
    const s = w.scene as ExpeditionScene;
    const enc = s.enc;
    // the last regular wave is down (this runs before the encounter notices): the ranks close up
    if (!enc.active || enc.wave < enc.waves || enc.pending > 0 || living(w) > 0) return;
    m.sent++;
    const count = Math.round(w.playerCount() > 1 ? (p.countCoop ?? 5) : (p.count ?? 3));
    const shield = w.rng.spawn.next() < (p.shieldChance ?? 0.35);
    const at = enc.spawnPoint();
    let tx = w.layout.tags.center.x;
    let ty = w.layout.tags.center.y;
    for (let i = 0; i < 2; i++) {
      const pl = w.players[i];
      if (!pl || !pl.up) continue;
      tx = pl.actor.x;
      ty = pl.actor.y;
      break;
    }
    const dir = Math.atan2(ty - at.y, tx - at.x);
    w.emit({ t: 'announce', text: 'Die Reihen rücken nach.', style: 'warning' });
    w.setWave(enc.waves + m.sent, enc.waves + m.sent);
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) / 2) * 1.6;
      const id = shield && i === count >> 1 ? 'al_schlackenschild' : 'al_glutsoldat';
      enc.spawn(id, { x: clampX(w, at.x - Math.sin(dir) * off), y: clampY(w, at.y + Math.cos(dir) * off) }, { level: s.level, how: 'fade', spawnDelay: 0.4 }, Math.max(0, (p.delay ?? 2) - 0.8));
    }
  },
});
