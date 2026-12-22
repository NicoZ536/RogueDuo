/**
 * Co-op synergy engine for all five SynergyDef trigger kinds:
 *   status_hit      target has a status (from A), B hits with a damage type / ability tag
 *   zone_ability    B's ability lands in / passes through A's tagged zone
 *   status_status   two statuses from different players meet on one target
 *   zone_zone       tagged zones of both players overlap
 *   ability_ability both players cast tagged abilities within a time window near each other
 *
 * requiresTwoPlayers: the halves must come from different players. Otherwise the synergy also fires when one
 * player (or the environment) provides both halves — as an "Elementarreaktion" scaled by `soloPower`.
 * Each synergy has a global internal cooldown (`icd`), may consume its triggering status / zone, grants shared
 * soul energy and fires onSynergy triggers for the involved players. Without a living enemy the effects and
 * triggers run, but there is no soul energy and no quest progress (a cleared room is not a filling station).
 */
import { DB } from '../../data/registry';
import type { SynergyDef } from '../../data/types';
import { DAMAGE_TYPES, STATUS_IDS } from '../../shared/ids';
import { removeZone, zoneContains } from '../abilities/zones';
import type { ResolvedAbility } from '../build/ability';
import { runEffects } from '../combat/effects';
import { HF } from '../combat/flags';
import { removeStatus } from '../combat/status';
import { TE, fireTriggers } from '../combat/triggers';
import { TEAM_PLAYER, type Actor, type Projectile, type Zone } from '../core/entities';
import { S } from '../core/stats';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';

interface SynInfo {
  def: SynergyDef;
  index: number;
  /** status_hit */
  statusIdx: number;
  dtypeIdx: number;
  tag: string | null;
  /** status_status */
  aIdx: number;
  bIdx: number;
}

let all: SynInfo[] = [];
let byStatusHit: SynInfo[][] = [];
let byStatusPair: SynInfo[][] = [];
let zoneAbility: SynInfo[] = [];
let zoneZone: SynInfo[] = [];
let abilityAbility: SynInfo[] = [];
let tableSize = -1;

function ensureTables(): void {
  if (tableSize === DB.synergies.size) return;
  tableSize = DB.synergies.size;
  all = [];
  byStatusHit = STATUS_IDS.map(() => []);
  byStatusPair = STATUS_IDS.map(() => []);
  zoneAbility = [];
  zoneZone = [];
  abilityAbility = [];
  const defs = DB.synergies.all();
  for (let i = 0; i < defs.length; i++) {
    const def = defs[i];
    const t = def.trigger;
    const info: SynInfo = { def, index: i, statusIdx: -1, dtypeIdx: -1, tag: null, aIdx: -1, bIdx: -1 };
    all.push(info);
    if (t.kind === 'status_hit') {
      info.statusIdx = STATUS_IDS.indexOf(t.status);
      info.dtypeIdx = t.dtype ? DAMAGE_TYPES.indexOf(t.dtype) : -1;
      info.tag = t.tag ?? null;
      if (info.statusIdx >= 0) byStatusHit[info.statusIdx].push(info);
    } else if (t.kind === 'status_status') {
      info.aIdx = STATUS_IDS.indexOf(t.a);
      info.bIdx = STATUS_IDS.indexOf(t.b);
      if (info.aIdx >= 0 && info.bIdx >= 0) {
        byStatusPair[info.aIdx].push(info);
        if (info.bIdx !== info.aIdx) byStatusPair[info.bIdx].push(info);
      }
    } else if (t.kind === 'zone_ability') zoneAbility.push(info);
    else if (t.kind === 'zone_zone') zoneZone.push(info);
    else abilityAbility.push(info);
  }
}

/**
 * Fire a synergy if it is off cooldown. `mask` = bit mask of the involved player indices,
 * `solo` = both halves came from one player / the environment (scaled by soloPower).
 */
function fire(w: World, info: SynInfo, mask: number, solo: boolean, src: Actor | null, tgt: Actor | null, x: number, y: number): boolean {
  const ready = w.coop.synReady;
  if ((ready[info.index] ?? 0) > w.time) return false;
  const def = info.def;
  ready[info.index] = w.time + def.icd;
  const scale = solo ? (def.soloPower ?? 0.5) : 1;
  const counts = w.enemiesAlive > 0; // read before the effects; the last enemy of a room still counts in the tick it falls
  if (counts) {
    w.counters.synergies++;
    w.gainSoulEnergy(def.soulEnergy * scale);
  }
  w.emit({ t: 'synergy', id: def.id, x, y, players: mask });
  if (counts) w.emit({ t: 'progress', ev: { p: 'synergy', id: def.id } });
  if (def.vfx) w.vfx(def.vfx, x, y);
  if (def.audio) w.emit({ t: 'sfx', id: def.audio, x, y });
  runEffects(w, def.effects, src, tgt, x, y, scale, HF.Proc | HF.NoReact | HF.Unavoidable, null, -1, -1, TEAM_PLAYER);
  const energy = w.soulEnergy;
  for (let i = 0; i < 2; i++) {
    if ((mask & (1 << i)) === 0) continue;
    const p = w.players[i];
    if (p && p.up) fireTriggers(w, p, TE.onSynergy, tgt, null, null, -1, -1, def.id, 1, x, y);
  }
  if (!counts && w.soulEnergy > energy) w.soulEnergy = energy; // nor through onSynergy triggers with a `soulEnergy` op
  return true;
}

/** Decide duo / solo for a half provided by `otherMask` (players who own the first half) and the acting player. */
function mode(def: SynergyDef, otherMask: number, player: number): number {
  // returns 0 = no fire, 1 = duo, 2 = solo
  if ((otherMask & ~(1 << player)) !== 0) return 1;
  return def.requiresTwoPlayers ? 0 : 2;
}

/**
 * status_hit: called by the damage pipeline for direct hits of player-side actors on enemies. A target killed by the
 * hit has lost its statuses already: then those it died with count (StatusInst.srcMask outlives the removal).
 */
export function synergyOnHit(w: World, player: number, src: Actor | null, tgt: Actor, dt: number, tags: readonly string[] | null): void {
  const dead = !tgt.alive;
  let m = dead ? tgt.deathStatusMask : tgt.statusMask;
  if (m === 0) return;
  ensureTables();
  if (all.length === 0) return;
  while (m !== 0) {
    const low = m & -m;
    const i = 31 - Math.clz32(low);
    m ^= low;
    const list = byStatusHit[i];
    for (let k = 0; k < list.length; k++) {
      const info = list[k];
      if (info.dtypeIdx >= 0 && info.dtypeIdx !== dt) continue;
      if (info.tag !== null && (!tags || !tags.includes(info.tag))) continue;
      if (!dead && (tgt.statusMask & low) === 0) break; // removed by an earlier synergy
      const md = mode(info.def, tgt.st[i].srcMask, player);
      if (md === 0) continue;
      const mask = md === 1 ? tgt.st[i].srcMask | (1 << player) : 1 << player;
      if (fire(w, info, mask, md === 2, src, tgt, tgt.x, tgt.y) && info.def.consume) {
        removeStatus(w, tgt, i, false);
        break;
      }
    }
  }
}

/** status_status: called when a player-side actor applied status `idx` to an enemy. */
export function synergyOnStatus(w: World, tgt: Actor, idx: number, player: number, src: Actor | null): void {
  ensureTables();
  const list = byStatusPair[idx];
  for (let k = 0; k < list.length; k++) {
    const info = list[k];
    const other = info.aIdx === idx ? info.bIdx : info.aIdx;
    if (other === idx) continue;
    if ((tgt.statusMask & (1 << other)) === 0 || (tgt.statusMask & (1 << idx)) === 0) continue;
    const md = mode(info.def, tgt.st[other].srcMask, player);
    if (md === 0) continue;
    const mask = md === 1 ? tgt.st[other].srcMask | (1 << player) : 1 << player;
    if (fire(w, info, mask, md === 2, src, tgt, tgt.x, tgt.y) && info.def.consume) {
      removeStatus(w, tgt, other, false);
      removeStatus(w, tgt, idx, false);
    }
  }
}

/**
 * zone_ability: an ability of `player` with `tags` takes effect at (x, y) with radius r (impact point,
 * melee swing centre, or a projectile's current position). Returns true if a synergy fired.
 */
export function synergyOnAbilityAt(
  w: World,
  player: number,
  src: Actor | null,
  tags: readonly string[],
  x: number,
  y: number,
  r: number,
  proj: Projectile | null = null,
  abilityId: string | null = null,
): boolean {
  if (w.zones.length === 0) return false;
  ensureTables();
  if (zoneAbility.length === 0) return false;
  let fired = false;
  for (let k = 0; k < zoneAbility.length; k++) {
    const info = zoneAbility[k];
    const t = info.def.trigger as { zoneTag: string; abilityTag: string };
    if (!tags.includes(t.abilityTag)) continue;
    const bit = info.index < 31 ? 1 << info.index : 0;
    if (proj && (proj.synDone & bit) !== 0) continue;
    // a zone of the partner wins over an own one, whichever is older
    let zone: Zone | null = null;
    let md = 0;
    for (let i = 0; i < w.zones.length; i++) {
      const z = w.zones[i];
      if (!z.active || z.team !== TEAM_PLAYER || !z.tags.includes(t.zoneTag)) continue;
      // an ability never reacts with the zone it created itself
      const aid = proj ? proj.abilityId : abilityId;
      if (aid !== null && z.abilityId === aid && z.ownerPlayer === player) continue;
      if (!zoneContains(z, x, y, r)) continue;
      const m = mode(info.def, z.ownerPlayer >= 0 ? 1 << z.ownerPlayer : 0, player);
      if (m === 0 || (m === 2 && zone !== null)) continue;
      zone = z;
      md = m;
      if (m === 1) break;
    }
    if (zone === null) continue;
    const mask = md === 1 ? (1 << zone.ownerPlayer) | (1 << player) : 1 << player;
    if (!fire(w, info, mask, md === 2, src, null, zone.x, zone.y)) continue;
    fired = true;
    if (proj) proj.synDone |= bit;
    if (info.def.consume) removeZone(w, zone, false);
  }
  return fired;
}

/** ability_ability: called when a player's ability takes effect. */
export function synergyOnCast(w: World, p: PlayerState, ab: ResolvedAbility, x: number, y: number): void {
  ensureTables();
  const co = w.coop;
  if (abilityAbility.length > 0) {
    for (let k = 0; k < abilityAbility.length; k++) {
      const info = abilityAbility[k];
      const t = info.def.trigger as { tagA: string; tagB: string; window: number };
      const hasA = ab.tags.includes(t.tagA);
      const hasB = ab.tags.includes(t.tagB);
      if (!hasA && !hasB) continue;
      for (let i = 0; i < co.casts.length; i++) {
        const rec = co.casts[i];
        if (rec.player < 0 || !rec.tags || w.time - rec.time > t.window) continue;
        const match = (hasA && rec.tags.includes(t.tagB)) || (hasB && rec.tags.includes(t.tagA));
        if (!match) continue;
        const dx = rec.x - x;
        const dy = rec.y - y;
        if (dx * dx + dy * dy > 144) continue;
        const md = mode(info.def, 1 << rec.player, p.index);
        if (md === 0) continue;
        // a single ability carrying both tags does not react with itself in solo mode
        if (md === 2 && rec.tags === ab.tags) continue;
        const mask = md === 1 ? (1 << rec.player) | (1 << p.index) : 1 << p.index;
        if (fire(w, info, mask, md === 2, p.actor, null, (rec.x + x) / 2, (rec.y + y) / 2)) break;
      }
    }
  }
  const rec = co.casts[co.castIdx];
  co.castIdx = (co.castIdx + 1) % co.casts.length;
  rec.player = p.index;
  rec.time = w.time;
  rec.x = x;
  rec.y = y;
  rec.tags = ab.tags;
}

function zonesOverlap(a: Zone, b: Zone): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = a.radius + b.radius;
  return dx * dx + dy * dy <= r * r;
}

/** zone_zone: periodic overlap check (4 Hz). */
export function stepSynergies(w: World, dt: number): void {
  const co = w.coop;
  co.zoneT -= dt;
  if (co.zoneT > 0) return;
  co.zoneT = 0.25;
  if (w.zones.length < 2) return;
  ensureTables();
  if (zoneZone.length === 0) return;
  for (let k = 0; k < zoneZone.length; k++) {
    const info = zoneZone[k];
    const t = info.def.trigger as { a: string; b: string };
    if ((co.synReady[info.index] ?? 0) > w.time) continue;
    // zones of both players first (want 1), only then the solo version (want 2)
    let done = false;
    for (let want = 1; want <= 2 && !done; want++) {
      for (let i = 0; i < w.zones.length && !done; i++) {
        const za = w.zones[i];
        if (!za.active || za.team !== TEAM_PLAYER || za.ownerPlayer < 0 || !za.tags.includes(t.a)) continue;
        for (let j = 0; j < w.zones.length; j++) {
          const zb = w.zones[j];
          if (j === i || !zb.active || zb.team !== TEAM_PLAYER || zb.ownerPlayer < 0 || !zb.tags.includes(t.b)) continue;
          if (mode(info.def, 1 << za.ownerPlayer, zb.ownerPlayer) !== want || !zonesOverlap(za, zb)) continue;
          const mask = (1 << za.ownerPlayer) | (1 << zb.ownerPlayer);
          const owner = w.getAlive(zb.ownerId);
          if (!fire(w, info, mask, want === 2, owner, null, (za.x + zb.x) / 2, (za.y + zb.y) / 2)) continue;
          if (info.def.consume) {
            removeZone(w, za, false);
            removeZone(w, zb, false);
          }
          done = true;
          break;
        }
      }
    }
  }
}

/** Reset synergy cooldowns and the cast history (scene change). */
export function resetSynergies(w: World): void {
  w.coop.synReady.length = 0;
  for (const rec of w.coop.casts) {
    rec.player = -1;
    rec.time = -100;
    rec.tags = null;
  }
  w.coop.zoneT = 0;
}
