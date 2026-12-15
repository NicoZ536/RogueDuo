/**
 * Interactables (doors, chests, shrines, hub buildings …) and pickups (gold, orbs, items).
 * Scenes spawn interactables and set `onUse`; the interact command / button is routed to the nearest usable
 * one in range. Hold-interactables need Btn.Interact held for InteractableDef.holdTime seconds.
 */
import { DB } from '../data/registry';
import type { ItemInstance } from '../data/types';
import { EntKind, PickupKind } from './api';
import { healActor } from './combat/damage';
import { TE, fireTriggers } from './combat/triggers';
import type { Interactable, InteractFn, Pickup } from './core/entities';
import { S } from './core/stats';
import type { World } from './core/world';
import type { PlayerState } from './players/player';

export const PICKUP_RADIUS = 1.6;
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
    if (!it.active || !it.usable || it.hidden) continue;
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
  w.emit({ t: 'interact', ent: it.id, player, kind: it.def.kind });
  if (it.onUse) it.onUse(w, it, player);
  w.scene.onInteract?.(it, player);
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
  it.blocked = '';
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
    if (pressed) useInteractable(w, it, p.index);
    return;
  }
  if (held) {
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

/** Drop a pickup with a small deterministic scatter. */
export function dropPickup(w: World, kind: number, amount: number, x: number, y: number, ownerPlayer = -1, item: ItemInstance | null = null, ref = ''): Pickup {
  const p = w.spawnPickup();
  const ang = w.rng.loot.range(0, Math.PI * 2);
  const d = w.rng.loot.range(0.2, 0.9);
  p.kind = kind;
  p.amount = amount;
  p.x = Math.min(w.layout.w - 1.2, Math.max(1.2, x + Math.cos(ang) * d));
  p.y = Math.min(w.layout.h - 1.2, Math.max(1.2, y + Math.sin(ang) * d));
  p.ownerPlayer = ownerPlayer;
  p.item = item;
  p.ref = ref;
  p.life = 60;
  p.delay = 0.35;
  p.extra = item ? Math.max(0, ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'].indexOf(item.rarity)) : Math.min(255, Math.round(amount));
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
      w.addSoulEnergy(pk.amount > 0 ? pk.amount : SOUL_ORB_ENERGY);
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
      if (!pk.item) break;
      w.emit({ t: 'grant', gid: w.nextGrantId(), player: pk.ownerPlayer >= 0 ? pk.ownerPlayer : p.index, items: [pk.item], source: 'drop' });
      w.emit({ t: 'progress', ev: { p: 'loot', rarity: pk.item.rarity } });
      break;
  }
  w.emit({ t: 'pickup', player: p.index, kind: pk.kind, amount: pk.amount, x: pk.x, y: pk.y });
  return true;
}

export function stepPickups(w: World, dt: number): void {
  const list = w.pickups;
  for (let i = 0; i < list.length; i++) {
    const pk = list[i];
    if (!pk.active) continue;
    pk.life -= dt;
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
      if (dx * dx + dy * dy > r * r) continue;
      if (collect(w, pk, p)) {
        pk.active = false;
        break;
      }
    }
  }
}
