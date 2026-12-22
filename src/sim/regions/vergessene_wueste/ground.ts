/**
 * Dangerous ground of Die vergessene Wüste: quicksand and fields of broken glass. Both exist as room hazards
 * (hz_quicksand, hz_glass_shards) and as temporary ground left behind by attacks: `sandPatch` / `shardPatch` put a
 * visible zone and a hazard runtime with the same outline in place, so that there is exactly one set of rules.
 */
import { DB } from '../../../data/registry';
import { SIM_DT } from '../../../shared/ids';
import { spawnZone, zoneContains } from '../../abilities/zones';
import { addBuff, removeBuff } from '../../combat/buffs';
import { applyStatusId, removeStatusId } from '../../combat/status';
import { pullTowards } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Delayed, type Interactable, type Zone } from '../../core/entities';
import { S } from '../../core/stats';
import type { World } from '../../core/world';
import { spawnInteractable } from '../../interact';
import { hazardContains, registerHazardScript, getHazardScript, type HazardRuntime } from '../../world/hazards';
import { hasTag, mod, param, pctHit, rushing } from './util';

// ── temporary ground ─────────────────────────────────────────────────────────

interface Lease {
  until: number;
  zone: Zone | null;
  zoneId: number;
}
const leases = new WeakMap<HazardRuntime, Lease>();
/** Temporary fields end with their time or their zone; they also follow it (turning arena floor). */
function expired(w: World, h: HazardRuntime): boolean {
  const l = leases.get(h);
  if (!l) return false;
  const z = l.zone;
  const lives = z !== null && z.active && z.id === l.zoneId;
  if (w.time < l.until && (z === null || lives)) {
    if (lives) {
      h.inst.x = (z as Zone).x;
      h.inst.y = (z as Zone).y;
    }
    return false;
  }
  const i = w.hazards.indexOf(h);
  if (i >= 0) w.hazards.splice(i, 1);
  return true;
}
/** Circular hazard for `seconds`, optionally bound to a zone that shows it. Not part of the RoomLayout. */
export function leaseHazard(w: World, hazardId: string, x: number, y: number, r: number, seconds: number, zone: Zone | null = null): HazardRuntime | null {
  const def = DB.hazards.find(hazardId);
  const script = def ? getHazardScript(def.script) : undefined;
  if (!def || !script) return null;
  const h: HazardRuntime = { inst: { id: 0, def: hazardId, shape: 'circle', x, y, r }, def, script, t: 0, state: 0, acc: 0, n: new Float64Array(4) };
  leases.set(h, { until: w.time + seconds, zone, zoneId: zone ? zone.id : 0 });
  w.hazards.push(h);
  if (script.init) script.init(w, h);
  return h;
}
function patch(w: World, zoneId: string, hazardId: string, owner: Actor | null, x: number, y: number, r: number, seconds: number): Zone | null {
  const def = DB.zones.find(zoneId);
  if (!def) return null;
  const z = spawnZone(w, def, null, x, y, r, seconds);
  z.team = TEAM_ENEMY;
  z.ownerId = owner ? owner.id : 0;
  z.ownerPlayer = -1;
  leaseHazard(w, hazardId, x, y, z.radius, seconds, z);
  return z;
}
export function sandPatch(w: World, owner: Actor | null, x: number, y: number, r: number, seconds: number): Zone | null {
  return patch(w, 'vw_zone_quicksand', 'hz_quicksand', owner, x, y, r, seconds);
}
export function shardPatch(w: World, owner: Actor | null, x: number, y: number, r: number, seconds: number): Zone | null {
  return patch(w, 'vw_zone_glass_shards', 'hz_glass_shards', owner, x, y, r, seconds);
}

const RULES: Record<string, string> = { quicksand: 'hz_quicksand', glass_shards: 'hz_glass_shards' };
function ruleOf(z: Zone): string {
  for (let i = 0; i < z.tags.length; i++) if (RULES[z.tags[i]] !== undefined) return RULES[z.tags[i]];
  return '';
}
/** Hourglass fields: player projectiles inside cover only half of their way. */
function slowShots(w: World, z: Zone): void {
  for (let i = 0; i < w.projectiles.length; i++) {
    const p = w.projectiles[i];
    if (!p.active || p.team === TEAM_ENEMY || !zoneContains(z, p.x, p.y, 0)) continue;
    p.x -= p.vx * SIM_DT * 0.5;
    p.y -= p.vy * SIM_DT * 0.5;
  }
}
const adoptTick = new WeakMap<World, number>();
/**
 * Zones left behind by library attack patterns (tags 'quicksand' / 'glass_shards') get their rules here. Called by
 * the scripts of the enemies that own such attacks; costs one scan of the zone list per tick.
 */
export function adoptZones(w: World): void {
  if (adoptTick.get(w) === w.tick) return;
  adoptTick.set(w, w.tick);
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (!z.active || z.team !== TEAM_ENEMY) continue;
    if (z.tags.includes('time_slow')) slowShots(w, z);
    const rule = ruleOf(z);
    if (rule === '') continue;
    let known = false;
    for (let k = 0; k < w.hazards.length && !known; k++) {
      const l = leases.get(w.hazards[k]);
      known = l !== undefined && l.zone === z && l.zoneId === z.id;
    }
    if (known) continue;
    z.amount = -1; // the ground follows its hazard's rules, not the implicit damage tick of attack zones
    leaseHazard(w, rule, z.x, z.y, z.radius, z.life, z);
  }
}

// ── quicksand ────────────────────────────────────────────────────────────────

export const SAND_SCRIPT = 'vw_quicksand';
export const STUCK_BUFF = 'vw_versunken';
const DRAG_BUFF = 'vw_treibsand';
/** Seconds after a release in which the sand lets go completely. */
const GRACE = 2.5;

interface Sink {
  /** 0 = on top, 1 = swallowed. */
  depth: number;
  lastT: number;
  stuckUntil: number;
  graceUntil: number;
}
interface SandBook {
  room: number;
  sinks: Map<number, Sink>;
}
const books = new WeakMap<World, SandBook>();
function sinkOf(w: World, id: number): Sink {
  let b = books.get(w);
  if (!b) {
    b = { room: w.layout.roomId, sinks: new Map() };
    books.set(w, b);
  }
  if (b.room !== w.layout.roomId) {
    b.room = w.layout.roomId;
    b.sinks.clear();
  }
  let s = b.sinks.get(id);
  if (!s) {
    s = { depth: 0, lastT: -1, stuckUntil: 0, graceUntil: 0 };
    b.sinks.set(id, s);
  }
  return s;
}
/** How deep an actor has sunk (0..1; 1 = stuck). */
export function sinkDepth(w: World, a: Actor): number {
  const s = sinkOf(w, a.id);
  return s.stuckUntil > w.time ? 1 : s.depth;
}
/** Walks on top of the sand: beetles, burrowers, everything light, bosses. */
export function treadsSand(a: Actor, lightThreatMax: number): boolean {
  const d = a.enemyDef;
  if (!d) return a.player === null;
  return a.boss || a.miniboss || d.threat <= lightThreatMax || hasTag(a, 'light') || hasTag(a, 'burrower') || param(a, 'ignoresQuicksand') > 0;
}
/** Is there quicksand under this point? */
export function inQuicksand(w: World, x: number, y: number): boolean {
  for (let i = 0; i < w.hazards.length; i++) {
    const h = w.hazards[i];
    if (h.def.script === SAND_SCRIPT && hazardContains(h.inst, x, y)) return true;
  }
  return false;
}

function release(w: World, a: Actor, s: Sink): void {
  s.depth = 0;
  s.stuckUntil = 0;
  s.graceUntil = w.time + GRACE;
  removeBuff(a, STUCK_BUFF);
  removeBuff(a, DRAG_BUFF);
  w.vfx('burst_sand', a.x, a.y, 0, 1, a.id);
}
function dropRope(w: World, d: Delayed): void {
  const it = d.ref as Interactable | null;
  if (it && it.id === d.n1) {
    const i = w.interactables.indexOf(it);
    if (i >= 0) it.active = false;
  }
}
/** One timer per stuck player: frees him by his own dash, by time or when he goes down; the rope follows him. */
function watchStuck(w: World, d: Delayed): void {
  const p = w.players[d.ownerPlayer];
  const s = p ? sinkOf(w, p.actor.id) : null;
  if (!p || !s || s.stuckUntil <= 0) return dropRope(w, d);
  if (p.dashT > 0 || w.time >= s.stuckUntil || !p.up) {
    release(w, p.actor, s);
    return dropRope(w, d);
  }
  const it = d.ref as Interactable | null;
  if (it && it.active && it.id === d.n1) {
    it.x = p.actor.x;
    it.y = p.actor.y;
  }
  d.fn = watchStuck;
  d.t = 0;
}
function pullOut(w: World, it: Interactable): void {
  const p = w.players[it.n0];
  if (!p) return;
  const s = sinkOf(w, p.actor.id);
  if (s.stuckUntil <= 0) return;
  release(w, p.actor, s);
  w.emit({ t: 'float', text: 'Herausgezogen!', x: p.actor.x, y: p.actor.y, style: 'good' });
}
function swallow(w: World, h: HazardRuntime, a: Actor, s: Sink): void {
  const p = h.def.params;
  const hold = p.rootMax ?? 4;
  s.stuckUntil = w.time + hold;
  s.depth = 1;
  pctHit(w, a, p.dmgPctMaxHp ?? 0);
  if (!a.alive) return;
  if (!a.player) {
    applyStatusId(w, a, 'root', 1, hold, null);
    return;
  }
  addBuff(a, STUCK_BUFF, 'Versunken', 'grab:gold', mod('moveSpeed', 'more', -1), hold, 1, 1, true);
  w.emit({ t: 'float', text: 'Versunken – Dash!', x: a.x, y: a.y, style: 'bad' });
  const d = w.schedule(0, watchStuck);
  d.ownerPlayer = a.player.index;
  const mate = w.partnerOf(a.player.index);
  if (!mate || !mate.connected) return;
  const it = spawnInteractable(w, 'vw_seil', a.x, a.y, pullOut, 'vw_seil');
  if (!it) return;
  it.exceptPlayer = a.player.index;
  it.n0 = a.player.index;
  it.highlight = true;
  d.ref = it;
  d.n1 = it.id;
}

const scratch: Actor[] = [];
registerHazardScript(SAND_SCRIPT, {
  step(w, h, dt) {
    if (expired(w, h)) return;
    const inst = h.inst;
    const p = h.def.params;
    const bound = inst.shape === 'circle' ? inst.r : Math.hypot(inst.r, inst.h ?? inst.r);
    const n = w.queryTargets(inst.x, inst.y, bound, -1, scratch);
    for (let i = 0; i < n; i++) {
      const a = scratch[i];
      if (a.flying || a.z > 0.3 || !hazardContains(inst, a.x, a.y) || treadsSand(a, p.lightThreatMax ?? 1)) continue;
      const s = sinkOf(w, a.id);
      if (s.lastT === w.time) continue; // overlapping fields count once
      if (rushing(a)) {
        s.depth = 0;
        s.lastT = w.time;
        continue;
      }
      if (s.lastT >= 0) s.depth = Math.max(0, s.depth - Math.max(0, w.time - s.lastT - dt * 1.5) * ((p.sinkDecay ?? 1.5) / (p.sinkTime ?? 3)));
      s.lastT = w.time;
      if (s.stuckUntil > 0) {
        if (w.time < s.stuckUntil) {
          pullTowards(w, a, inst.x, inst.y, (p.pullToCentre ?? 0.6) * dt);
          continue;
        }
        if (!a.player) release(w, a, s);
      }
      if (s.graceUntil > w.time) continue;
      if (((w.tick + a.id) & 7) === 0) addBuff(a, DRAG_BUFF, 'Treibsand', 'boot:gold', mod('moveSpeed', 'more', -(p.slow ?? 0.6)), 0.25, 1, 1, true);
      s.depth += dt / (p.sinkTime ?? 3);
      if (s.depth >= 1) swallow(w, h, a, s);
    }
  },
});
/** Free an actor at once (swallowed by the boss, room scripts). */
export function freeFromSand(w: World, a: Actor): void {
  const s = sinkOf(w, a.id);
  if (s.stuckUntil > 0) release(w, a, s);
  if (!a.player) removeStatusId(w, a, 'root');
}

// ── broken glass ─────────────────────────────────────────────────────────────

/** Sim time of the last cut per actor (shared by all fields of a world). */
const cuts = new WeakMap<World, Map<number, number>>();
function cut(w: World, d: Delayed): void {
  const a = w.getAlive(d.srcId);
  if (!a || a.downed) return;
  if (a.invulnT > 0 || rushing(a)) {
    // the splinters of a dash are felt when it is over
    d.fn = cut;
    d.t = 0;
    return;
  }
  pctHit(w, a, d.amount);
  if (a.alive) applyStatusId(w, a, 'bleed', d.n0, d.n1, null);
  w.vfx('hit_physical_glass', a.x, a.y, 0, 0.7, a.id);
}
registerHazardScript('vw_glass_shards', {
  step(w, h) {
    if (expired(w, h)) return;
    const inst = h.inst;
    const p = h.def.params;
    const bound = inst.shape === 'circle' ? inst.r : Math.hypot(inst.r, inst.h ?? inst.r);
    const n = w.queryTargets(inst.x, inst.y, bound, -1, scratch);
    for (let i = 0; i < n; i++) {
      const a = scratch[i];
      if (a.flying || !rushing(a) || a.boss || a.miniboss || (!a.player && a.stats[S.armor] >= (p.armorIgnore ?? 60)) || !hazardContains(inst, a.x, a.y)) continue;
      let m = cuts.get(w);
      if (!m) {
        m = new Map();
        cuts.set(w, m);
      }
      const last = m.get(a.id);
      if (last !== undefined && last <= w.time && w.time - last < (p.icd ?? 1)) continue;
      m.set(a.id, w.time);
      const d = w.schedule(0, cut);
      d.srcId = a.id;
      d.amount = p.dmgPctMaxHp ?? 0.03;
      d.n0 = p.bleedStacks ?? 1;
      d.n1 = p.bleedDuration ?? 5;
    }
  },
});
