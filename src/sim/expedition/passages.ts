/** Doors, gates, secret walls and the finds in the nooks of an expedition room. */
import { ROOM_TYPE_NAMES } from '../../shared/ids';
import { CAST_IDLE, CAST_RECOVER, CAST_WINDUP } from '../abilities/types';
import { PickupKind, Slot, Tile } from '../api';
import type { Interactable } from '../core/entities';
import { dropPickup, spawnInteractable } from '../interact';
import type { PlayerState } from '../players/player';
import { readLore } from './rooms';
import type { ExpeditionScene } from './scene';
import { consume } from './util';

/** The finds in the nooks (tags 'nook_*') wake up once the room is quiet. */
export function enableFinds(s: ExpeditionScene): void {
  for (const it of s.rt.its.values()) {
    if (!it.tag.startsWith('nook_') || it.on || !it.active) continue;
    it.usable = true;
    it.highlight = it.def.kind !== 'lore';
  }
}
export function useFind(s: ExpeditionScene, it: Interactable): void {
  const w = s.w;
  if (it.def.kind === 'lore') {
    readLore(s, it, null);
    return;
  }
  consume(it);
  if (it.def.kind === 'cage') {
    // the freed soul shares its strength: soul energy, a breath of life, a few shards
    w.vfx('burst_soul', it.x, it.y);
    w.emit({ t: 'sfx', id: 'sfx_cage_open', x: it.x, y: it.y });
    w.emit({ t: 'float', text: 'Seele befreit', x: it.x, y: it.y - 1, style: 'synergy' });
    for (let i = 0; i < 3; i++) dropPickup(w, PickupKind.SoulOrb, 0, it.x, it.y);
    dropPickup(w, PickupKind.HealthOrb, 0, it.x, it.y);
    dropPickup(w, PickupKind.Shards, 6 + s.layer, it.x, it.y);
    return;
  }
  w.vfx('chest_open', it.x, it.y);
  w.emit({ t: 'sfx', id: 'sfx_chest_open', x: it.x, y: it.y });
  // small caches: mostly gold and shards, every third one holds equipment
  if (w.rng.loot.next() < 0.33) s.dropLoot('loot_chest', it.x, it.y, { items: 1, shards: 6 });
  else s.dropLoot('loot_prop', it.x, it.y, { shards: 10 + s.layer });
}

/** Door (or the portal to the finale) for a map node. */
export function spawnExit(s: ExpeditionScene, nodeId: number, x: number, y: number): void {
  const w = s.w;
  const target = w.run.expedition!.map.nodes[nodeId];
  const last = target.layer === s.gen.layers.length - 1;
  const it = spawnInteractable(w, last ? 'exit_portal' : 'exit_door', x, y, null, `exit:${nodeId}`) ?? spawnInteractable(w, 'exit_door', x, y, null, `exit:${nodeId}`);
  if (!it) {
    // no interactable defs loaded: doors still work by position
    s.warn('interactable "exit_door" is not registered — doors are invisible');
    const stub = w.spawnInteractable();
    stub.def = { id: 'exit_door', kind: 'exit', name: 'Durchgang', prompt: '', visual: 'exit_door', radius: 1.2, range: 0.6 };
    stub.x = x;
    stub.y = y;
    stub.tag = `exit:${nodeId}`;
    stub.usable = false;
    stub.prompt = ROOM_TYPE_NAMES[target.type];
    stub.n0 = nodeId;
    s.rt.exits.push(stub);
    return;
  }
  it.usable = false;
  it.highlight = true;
  it.on = true;
  it.prompt = target.hidden ? 'Verborgener Pfad' : ROOM_TYPE_NAMES[target.type];
  it.n0 = nodeId;
  s.rt.exits.push(it);
}

/** Open a gate: wall cells become floor, pit cells a bridge. */
export function openGate(s: ExpeditionScene, tag: string): void {
  const g = s.rt.gates.get(tag);
  if (!g || g.open) return;
  g.open = true;
  const l = s.w.layout;
  for (const c of g.cells) s.w.setTile(c % l.w, (c / l.w) | 0, l.tiles[c] === Tile.Pit ? Tile.Bridge : Tile.Floor);
  const it = s.rt.its.get(tag);
  if (it) it.on = true;
  s.w.vfx('gate_open', g.cells.length > 0 ? (g.cells[0] % l.w) + 0.5 : 0, g.cells.length > 0 ? ((g.cells[0] / l.w) | 0) + 0.5 : 0);
}
/** Close a gate again; returns false (and stays open) while an actor stands in it. */
export function closeGate(s: ExpeditionScene, tag: string): boolean {
  const g = s.rt.gates.get(tag);
  if (!g || !g.open) return true;
  const w = s.w;
  const l = w.layout;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive) continue;
    for (const c of g.cells) {
      const cx = (c % l.w) + 0.5;
      const cy = ((c / l.w) | 0) + 0.5;
      if (Math.abs(a.x - cx) < 0.5 + a.radius && Math.abs(a.y - cy) < 0.5 + a.radius) return false;
    }
  }
  g.open = false;
  for (const c of g.cells) w.setTile(c % l.w, (c / l.w) | 0, l.tiles[c] === Tile.Bridge ? Tile.Pit : Tile.Wall);
  const it = s.rt.its.get(tag);
  if (it) it.on = false;
  return true;
}

/** Open a secret wall: bonus alcove or the hidden exit. */
export function openSecret(s: ExpeditionScene, i: number): void {
  const w = s.w;
  const sec = s.rt.secrets[i];
  if (!sec || sec.open) return;
  sec.open = true;
  const l = w.layout;
  for (const c of sec.def.cells) w.setTile(c % l.w, (c / l.w) | 0, Tile.Floor);
  const it = s.rt.its.get(sec.tag);
  if (it) it.active = false;
  w.vfx('secret_reveal', sec.def.x, sec.def.y);
  w.emit({ t: 'sfx', id: 'sfx_secret_found', x: sec.def.x, y: sec.def.y });
  w.emit({ t: 'announce', text: 'Ein verborgener Pfad', style: 'objective' });
  if (sec.def.kind === 'alcove') {
    const chest = s.rt.its.get('secret_chest');
    if (chest) {
      chest.hidden = false;
      chest.usable = true;
    }
  } else {
    const map = w.run.expedition!.map;
    for (const id of s.rt.node.next) if (map.nodes[id].hidden) map.nodes[id].hidden = false;
    w.touchRun();
    if (s.choosing) s.openDoors();
  }
}

/** True on the tick a player starts an attack aimed at (x, y) within reach. `castBefore` = cast state of the last tick. */
export function struckBy(p: PlayerState, castBefore: number, x: number, y: number, radius: number): boolean {
  const c = p.cast;
  if (c.state === CAST_IDLE || !c.ab || c.slot === Slot.Dash) return false;
  // a held or buffered attack goes from the recovery of one blow straight into the windup of the next
  if (castBefore !== CAST_IDLE && !(castBefore === CAST_RECOVER && c.state === CAST_WINDUP)) return false;
  const a = p.actor;
  const dx = x - a.x;
  const dy = y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > Math.max(2.6, c.ab.range) + radius) return false;
  if (d < 0.6) return true;
  let diff = Math.atan2(dy, dx) - a.facing;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) < 1.2;
}

/** Secret walls: noticed from close by, opened by a strike (in deep darkness by following the path to its end). */
export function stepSecrets(s: ExpeditionScene): void {
  const w = s.w;
  for (let i = 0; i < s.rt.secrets.length; i++) {
    const sec = s.rt.secrets[i];
    if (sec.open) continue;
    const it = s.rt.its.get(sec.tag);
    for (let k = 0; k < 2; k++) {
      const p = w.players[k];
      if (!p || !p.up) continue;
      const dx = p.actor.x - sec.def.x;
      const dy = p.actor.y - sec.def.y;
      const d2 = dx * dx + dy * dy;
      if (it && it.hidden && d2 < 16) it.hidden = false;
      if ((w.layout.darkness >= 1 && d2 < 2.6 * 2.6) || s.struckBy(p, sec.def.x, sec.def.y, 1)) {
        openSecret(s, i);
        break;
      }
    }
  }
}
