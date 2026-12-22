/**
 * Interactables (doors, chests, shrines, hub buildings …) and pickups (gold, orbs, items).
 * Scenes spawn interactables and set `onUse`; the interact command / button is routed to the nearest usable
 * one in range. Hold-interactables need Btn.Interact held for InteractableDef.holdTime seconds.
 * Whoever works on something turns to it and shows it ('interact' pose, part of the snapshot: the partner sees it too).
 */
import { DB } from '../data/registry';
import { ANIM_IDS, type ItemInstance } from '../data/types';
import { RARITIES } from '../shared/ids';
import { turnTowards } from '../shared/math';
import { CAST_IDLE } from './abilities/types';
import { EntKind, PickupKind, Tile } from './api';
import { healActor } from './combat/damage';
import { TE, fireTriggers } from './combat/triggers';
import type { Interactable, InteractFn, Pickup } from './core/entities';
import { S } from './core/stats';
import type { World } from './core/world';
import { tileBlocksMove } from './movement';
import type { PlayerState } from './players/player';

export const PICKUP_RADIUS = 1.6;
/** Pickups inside the magnet radius fly to the player and are collected on contact. */
export const PICKUP_MAGNET_FACTOR = 1.75;
export const PICKUP_FLY_SPEED = 14;

const ANIM_IDLE = ANIM_IDS.indexOf('idle');
const ANIM_INTERACT = ANIM_IDS.indexOf('interact');
/** Seconds the pose outlasts the button: longer than a tick, so that it never flickers while the button is held. */
const WORK_LINGER = 0.12;
/** A single press: opening, taking, touching … and reading, which takes a moment longer. */
const TOUCH_POSE = 0.5;
const READ_POSE = 1.2;
/** Turning towards the object in rad/s. */
const WORK_TURN = 14;

/** Items granted through pickups since the scene last cleared the log (RunSummary.loot). */
const lootLogs = new WeakMap<World, { player: number; item: ItemInstance }[]>();
export function lootLog(w: World): { player: number; item: ItemInstance }[] {
  let log = lootLogs.get(w);
  if (!log) {
    log = [];
    lootLogs.set(w, log);
  }
  return log;
}
/** Emit an item grant for one player and record it for the run summary. */
export function grantItem(w: World, player: number, item: ItemInstance, source: 'drop' | 'chest' | 'boss' | 'quest' | 'event' | 'shop' | 'run_end' | 'pickup'): void {
  w.emit({ t: 'grant', gid: w.nextGrantId(), player, items: [item], source });
  w.emit({ t: 'progress', ev: { p: 'loot', rarity: item.rarity } });
  lootLog(w).push({ player, item });
}
export const HEALTH_ORB_PCT = 0.15;
export const SOUL_ORB_ENERGY = 5;

/** Spawn an interactable for a registered InteractableDef. Returns null when the def is not registered (yet). */
export function spawnInteractable(w: World, defId: string, x: number, y: number, onUse: InteractFn | null = null, tag = ''): Interactable | null {
  const def = DB.interactables.find(defId);
  if (!def) return null;
  const it = w.spawnInteractable();
  it.def = def;
  it.defIndex = DB.interactables.index(def.id);
  it.kind = def.kind === 'npc' ? EntKind.Npc : EntKind.Interactable;
  it.x = x;
  it.y = y;
  it.onUse = onUse;
  it.tag = tag;
  it.facing = Math.PI / 2; // front towards the camera (south); scenes may turn it
  return it;
}

function inRange(it: Interactable, x: number, y: number): boolean {
  const dx = it.x - x;
  const dy = it.y - y;
  const r = it.def.range + it.def.radius;
  return dx * dx + dy * dy <= r * r;
}

/** Nearest usable, visible interactable in range of the player (or null). */
export function findInteractable(w: World, p: PlayerState): Interactable | null {
  const a = p.actor;
  let best: Interactable | null = null;
  let bd = Infinity;
  for (let i = 0; i < w.interactables.length; i++) {
    const it = w.interactables[i];
    if (!it.active || !it.usable || it.hidden || it.exceptPlayer === p.index) continue;
    if (!inRange(it, a.x, a.y)) continue;
    const d = (it.x - a.x) * (it.x - a.x) + (it.y - a.y) * (it.y - a.y);
    if (d < bd || (d === bd && best !== null && it.id < best.id)) {
      bd = d;
      best = it;
    }
  }
  return best;
}

export function useInteractable(w: World, it: Interactable, player: number): void {
  w.emit({ t: 'interact', ent: it.id, player, kind: it.eventKind || it.def.kind });
  if (it.onUse) it.onUse(w, it, player);
  w.scene.onInteract?.(it, player);
}

/**
 * Show for `seconds` that the player's hands are busy at (x, y). Casts, dashes and other actions come first, and only
 * somebody who stands still turns to the object. Call every tick to keep the pose up.
 */
export function workPose(p: PlayerState, x: number, y: number, seconds: number, turn: number): void {
  const a = p.actor;
  if (p.cast.state !== CAST_IDLE || p.dashT > 0) return;
  if (a.anim !== ANIM_INTERACT) {
    if (a.anim !== ANIM_IDLE && a.animT > 0) return;
    a.anim = ANIM_INTERACT;
    a.animSeq = (a.animSeq + 1) & 0xffff;
    a.animDur = 0;
    a.animT = 0;
  }
  if (a.animT < seconds) a.animT = seconds;
  if (a.vx * a.vx + a.vy * a.vy > 0.25) return;
  const dx = x - a.x;
  const dy = y - a.y;
  if (dx * dx + dy * dy > 0.01) a.facing = turnTowards(a.facing, Math.atan2(dy, dx), turn);
}

/** The helper of a revive channel bends over the partner. */
export function reviveWork(p: PlayerState, target: { x: number; y: number }, dt: number): void {
  workPose(p, target.x, target.y, WORK_LINGER, WORK_TURN * dt);
}

/** Pose of a single press; talking, trading and entering a building need no hands. */
function touchPose(p: PlayerState, it: Interactable): void {
  const k = it.def.kind;
  if (k === 'npc' || k === 'merchant' || k === 'building' || k === 'portal') return;
  workPose(p, it.x, it.y, k === 'lore' || k === 'memory' ? READ_POSE : TOUCH_POSE, Math.PI);
}

/** Per-tick interaction handling for one upright player. */
export function stepInteract(w: World, p: PlayerState, dt: number, pressed: boolean, held: boolean): void {
  const it = findInteractable(w, p);
  if (!it) {
    p.interactId = 0;
    p.interactHold = 0;
    return;
  }
  if (p.interactId !== it.id) {
    p.interactId = it.id;
    p.interactHold = 0;
  }
  it.blocked = it.lock;
  if (it.def.needsBoth) {
    const partner = w.partnerOf(p.index);
    if (partner && partner.connected && (!partner.up || !inRange(it, partner.actor.x, partner.actor.y))) it.blocked = 'Partner fehlt';
  }
  if (it.blocked) {
    p.interactHold = 0;
    return;
  }
  const hold = it.def.holdTime ?? 0;
  if (hold <= 0) {
    if (pressed) {
      touchPose(p, it);
      useInteractable(w, it, p.index);
    }
    return;
  }
  if (held) {
    workPose(p, it.x, it.y, WORK_LINGER, WORK_TURN * dt);
    p.interactHold += dt;
    it.hold[p.index] = p.interactHold;
    if (p.interactHold >= hold) {
      p.interactHold = 0;
      it.hold[p.index] = 0;
      useInteractable(w, it, p.index);
    }
  } else if (p.interactHold > 0) {
    p.interactHold = 0;
    it.hold[p.index] = 0;
  }
}

/** Can loot lie here: solid, safe ground that is not covered by a prop? */
function canLie(w: World, x: number, y: number): boolean {
  const t = w.tile(x, y);
  if (t === Tile.Lava || tileBlocksMove(t, false)) return false;
  const props = w.layout.props;
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const r = w.propRadius(p.def) * p.scale;
    if (r <= 0.4 || (p.ent !== 0 && w.deadProps.has(p.ent))) continue;
    if ((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < r * r) return false;
  }
  return true;
}

/** Drop a pickup with a small deterministic scatter; it never lands in a hole, in lava or inside a prop. */
export function dropPickup(w: World, kind: number, amount: number, x: number, y: number, ownerPlayer = -1, item: ItemInstance | null = null, ref = ''): Pickup {
  const p = w.spawnPickup();
  const ang = w.rng.loot.range(0, Math.PI * 2);
  const d = w.rng.loot.range(0.2, 0.9);
  p.kind = kind;
  p.amount = amount;
  p.x = Math.min(w.layout.w - 1.2, Math.max(1.2, x + Math.cos(ang) * d));
  p.y = Math.min(w.layout.h - 1.2, Math.max(1.2, y + Math.sin(ang) * d));
  if (!canLie(w, p.x, p.y)) {
    p.x = x;
    p.y = y;
    // the source itself may hover over a hole (flying enemies, knocked over the edge): spiral outwards
    for (let k = 1; k <= 40 && !canLie(w, p.x, p.y); k++) {
      const r = 0.5 + k * 0.15;
      const a = ang + k * 2.4;
      const nx = Math.min(w.layout.w - 1.2, Math.max(1.2, x + Math.cos(a) * r));
      const ny = Math.min(w.layout.h - 1.2, Math.max(1.2, y + Math.sin(a) * r));
      if (!canLie(w, nx, ny)) continue;
      p.x = nx;
      p.y = ny;
    }
  }
  p.ownerPlayer = ownerPlayer;
  p.item = item;
  p.ref = ref;
  p.life = 60;
  p.delay = 0.35;
  p.extra = item ? Math.max(0, RARITIES.indexOf(item.rarity)) : Math.min(255, Math.round(amount));
  return p;
}

function collect(w: World, pk: Pickup, p: PlayerState): boolean {
  const a = p.actor;
  switch (pk.kind) {
    case PickupKind.HealthOrb:
      if (a.hp >= a.maxHp) return false;
      healActor(w, a, a, a.maxHp * (pk.amount > 0 ? pk.amount : HEALTH_ORB_PCT), true);
      fireTriggers(w, p, TE.onPickup, a);
      break;
    case PickupKind.SoulOrb:
      w.gainSoulEnergy(pk.amount > 0 ? pk.amount : SOUL_ORB_ENERGY);
      fireTriggers(w, p, TE.onPickup, a);
      break;
    case PickupKind.Gold: {
      const gold = Math.round(pk.amount * (1 + a.stats[S.goldFind]));
      w.counters.gold += gold;
      w.emit({ t: 'grant', gid: w.nextGrantId(), player: -1, gold, source: 'pickup' });
      break;
    }
    case PickupKind.Shards:
      if (w.run.expedition) {
        w.run.expedition.shards += pk.amount;
        w.run.rev++;
      }
      break;
    case PickupKind.Key:
      if (w.run.expedition) {
        w.run.expedition.keys += Math.max(1, pk.amount);
        w.run.rev++;
      }
      break;
    case PickupKind.Material:
      w.counters.materials[pk.ref] = (w.counters.materials[pk.ref] ?? 0) + pk.amount;
      w.emit({ t: 'grant', gid: w.nextGrantId(), player: -1, materials: { [pk.ref]: pk.amount }, source: 'pickup' });
      break;
    case PickupKind.Consumable:
      w.emit({ t: 'grant', gid: w.nextGrantId(), player: -1, consumables: { [pk.ref]: Math.max(1, pk.amount) }, source: 'pickup' });
      break;
    case PickupKind.Item:
      if (pk.perPlayer) {
        // shared drop: every player receives the item rolled for them, whoever picks it up
        for (let i = 0; i < pk.perPlayer.length; i++) {
          const it = pk.perPlayer[i];
          if (it && w.players[i]) grantItem(w, i, it, 'drop');
        }
        break;
      }
      if (!pk.item) break;
      grantItem(w, pk.ownerPlayer >= 0 ? pk.ownerPlayer : p.index, pk.item, 'drop');
      break;
  }
  w.emit({ t: 'pickup', player: p.index, kind: pk.kind, amount: pk.amount, x: pk.x, y: pk.y });
  return true;
}

/**
 * Pick up everything of value that still lies around (room change, end of the run): loot is never lost because
 * nobody stepped on it. Orbs are left behind — they only matter in the moment.
 */
export function collectRemaining(w: World): void {
  for (let i = 0; i < w.pickups.length; i++) {
    const pk = w.pickups[i];
    if (!pk.active || pk.kind === PickupKind.HealthOrb || pk.kind === PickupKind.SoulOrb) continue;
    const p = pk.ownerPlayer >= 0 ? w.players[pk.ownerPlayer] : (w.players[0] ?? w.players[1]);
    if (p) collect(w, pk, p);
    pk.active = false;
  }
}

export function stepPickups(w: World, dt: number): void {
  const list = w.pickups;
  for (let i = 0; i < list.length; i++) {
    const pk = list[i];
    if (!pk.active) continue;
    // only orbs fade; valuables wait until they are picked up (or the room is left)
    if (pk.kind === PickupKind.HealthOrb || pk.kind === PickupKind.SoulOrb) pk.life -= dt;
    if (pk.life <= 0) {
      pk.active = false;
      continue;
    }
    if (pk.delay > 0) {
      pk.delay -= dt;
      continue;
    }
    for (let k = 0; k < 2; k++) {
      const p = w.players[k];
      if (!p || !p.up) continue;
      if (pk.ownerPlayer >= 0 && pk.ownerPlayer !== k) continue;
      const a = p.actor;
      const r = PICKUP_RADIUS * (1 + a.stats[S.pickupRadius]);
      const dx = pk.x - a.x;
      const dy = pk.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > r * r) {
        // magnet: drift towards the player once inside the wider magnet radius (health orbs only when useful)
        const m = r * PICKUP_MAGNET_FACTOR;
        if (d2 <= m * m && !(pk.kind === PickupKind.HealthOrb && a.hp >= a.maxHp)) {
          const d = Math.sqrt(d2);
          const step = Math.min(d, PICKUP_FLY_SPEED * dt);
          pk.x -= (dx / d) * step;
          pk.y -= (dy / d) * step;
          break;
        }
        continue;
      }
      if (collect(w, pk, p)) {
        pk.active = false;
        break;
      }
    }
  }
}
