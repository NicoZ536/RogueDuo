/**
 * Hazards of the region: corruption pools, the eclipse pulse, the soul drain — and the zone tags `corruption`,
 * `obstacle`, `blocks_projectiles` and `quicksand` of the region's own zones (docs/regions/finsternis.md, d).
 */
import { DB } from '../../../data/registry';
import type { ZoneDef } from '../../../data/types';
import { STATUS_IDS } from '../../../shared/ids';
import { zoneContains } from '../../abilities/zones';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyStatus, statusStacks } from '../../combat/status';
import { moveActor, pullTowards } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Zone } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { actorsInHazard, registerHazardScript, type HazardRuntime } from '../../world/hazards';
import { registerWorldStep } from '../../world/steps';
import { fiRoom, inCompany, inLight, lanternNear, snuff, soloEcho, soloEchoAway, stepRoom } from './room';
import { DEEP_SUN, addStatus, dist2, modParam, roomSpell, say } from './util';

const inside: Actor[] = [];
const ENRAGE = STATUS_IDS.indexOf('enrage');
const SOULROT = STATUS_IDS.indexOf('soulrot');
const SHADOW = DTYPE_INDEX.shadow;

// ── corruption pools ─────────────────────────────────────────────────────────
// n[0] = radius, n[1] = tick timer

const gone = (h: HazardRuntime): boolean => h.state === 1;
function setPool(w: World, h: HazardRuntime, r: number): void {
  const before = Math.round(h.n[0] * 10);
  h.n[0] = r;
  h.inst.r = r;
  // the picture follows in steps of a tenth of a metre
  if (Math.round(r * 10) !== before) w.emit({ t: 'env', change: `pool_${h.inst.id}_${Math.round(r * 10)}` });
}
registerHazardScript('fi_corruption_pool', {
  init(_w, h) {
    h.n[0] = h.inst.r > 0 ? h.inst.r : (h.def.params.radius ?? 2.5);
    h.inst.r = h.n[0];
  },
  step(w, h, dt) {
    if (gone(h)) return;
    const p = h.def.params;
    const min = p.minRadius ?? 1.2;
    if (inLight(w, h.inst.x, h.inst.y, p.lightRadius ?? 6)) {
      const r = h.n[0] - (p.shrinkPerSec ?? 0.35) * dt;
      if (r <= min && (p.vanishBelowMin ?? 0) > 0) {
        h.state = 1;
        setPool(w, h, 0);
        w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
        w.vfx('burst_void', h.inst.x, h.inst.y, 0, min);
        return;
      }
      setPool(w, h, Math.max(min, r));
    }
    h.n[1] += dt;
    const every = p.tickInterval ?? 0.5;
    if (h.n[1] < every) return;
    h.n[1] -= every;
    const n = actorsInHazard(w, h, inside);
    for (let i = 0; i < n; i++) {
      const a = inside[i];
      // never more than two stacks from this source: healing is halved, not gone
      const have = statusStacks(a, 'soulrot');
      const cap = p.statusStacks ?? 2;
      dealDamage(w, null, a, (p.dmgPctMaxHp ?? 0.02) * a.maxHp, SHADOW, HF.Unavoidable | HF.NoReact | HF.Proc | HF.Quiet, null, null);
      if (!a.alive) continue;
      if (have < cap) applyStatus(w, a, SOULROT, cap - have, p.statusDuration ?? 4, null);
      else a.st[SOULROT].t = Math.max(a.st[SOULROT].t, p.statusDuration ?? 4);
    }
  },
});

// ── the eclipse pulse ────────────────────────────────────────────────────────
// state 0 = waiting, 1 = announced; t = seconds left; n[0] = 1 once the first fight started

export const PULSE = 'hz_eclipse_pulse';
function pulsePeriod(w: World, h: HazardRuntime): number {
  const p = h.def.params;
  const a = p.periodMin ?? 25;
  const b = p.periodMax ?? 30;
  return (a + (b - a) * w.rng.world.next()) * modParam(w, DEEP_SUN, 'periodMul', 1);
}
/** The announcement of a pulse at the scale of the room; also used by the arenas. */
export function announcePulse(w: World, x: number, y: number, radius: number, warn: number, style: 'hazard' | 'boss'): number {
  soloEcho(w, 3, warn + 0.3);
  w.vfx('fi_corona_ring_close', x, y, 0, radius);
  w.emit({ t: 'env', change: 'eclipse_warn' });
  w.emit({ t: 'sfx', id: 'sfx_fi_eclipse_warn', x, y });
  return w.telegraph({ k: 'ring', r: radius, inner: Math.max(0.5, radius - 1.2) }, x, y, 0, warn, true, undefined, style);
}
/** Strike everybody who is neither next to his partner nor in the light. Returns the number of players hit. */
export function strikePulse(w: World, p: Record<string, number>): number {
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const a = w.playerActor(i);
    if (!a || !a.alive || a.downed || !a.targetable) continue;
    if (inCompany(w, a, p.partnerRadius ?? 6) || inLight(w, a.x, a.y, p.lightRadius ?? 6)) {
      w.vfx('shield_holy', a.x, a.y, 0, 1, a.id);
      continue;
    }
    roomSpell(w, null, a, (p.dmgPctMaxHp ?? 0.22) * a.maxHp, 'shadow', null);
    addStatus(w, a, 'voidtouched', p.statusStacks ?? 2, p.statusDuration ?? 6, null);
    n++;
  }
  w.emit({ t: 'env', change: 'eclipse_strike' });
  w.emit({ t: 'shake', amount: 0.35, dur: 0.3 });
  return n;
}
/**
 * „Tiefe Sonne“: the light that has just saved somebody goes out and comes back on its own after `seconds` — every
 * lantern in reach, or a place between two of them would be safe for good.
 */
function spendLanterns(w: World, radius: number, seconds: number): void {
  for (let i = 0; i < 2; i++) {
    const a = w.playerActor(i);
    if (!a || !a.alive || a.downed || inCompany(w, a, radius)) continue;
    for (let k = lanternNear(w, a.x, a.y, radius); k >= 0; k = lanternNear(w, a.x, a.y, radius)) snuff(w, k, seconds, true);
  }
}
registerHazardScript('fi_eclipse_pulse', {
  init(_w, h) {
    h.t = h.def.params.firstDelay ?? 12;
  },
  step(w, h, dt) {
    const p = h.def.params;
    const fight = w.enemiesAlive > 0 || w.run.phase === 'combat';
    if (((p.pauseWhenCleared ?? 1) > 0 && !fight) || fiRoom(w).pulseHold) {
      if (h.state === 1) w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
      h.state = 0;
      h.t = Math.max(h.t, 6);
      return;
    }
    h.t -= dt;
    if (h.t > 0) return;
    const warn = p.warn ?? 3;
    if (h.state === 0) {
      h.state = 1;
      h.t = warn;
      // „Tiefe Sonne“: standing still is no answer, the echo has to be reached
      const away = modParam(w, DEEP_SUN, 'soloEchoDist', 0);
      if (away > 0) soloEchoAway(w, away, warn + 0.3);
      announcePulse(w, w.layout.w / 2, w.layout.h / 2, Math.max(w.layout.w, w.layout.h) / 2, warn, 'hazard');
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
      if (h.n[0] === 0) say(w, 'Finsternispuls', w.playerCount() > 1 ? 'Zusammen – oder ins Licht' : 'Ins Licht – oder zu eurem Seelenecho');
      h.n[0] = 1;
      return;
    }
    h.state = 0;
    h.t = pulsePeriod(w, h);
    w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: 0.4 });
    strikePulse(w, p);
    const spent = modParam(w, DEEP_SUN, 'spentLanternTime', 0);
    if (spent > 0) spendLanterns(w, p.lightRadius ?? 6, spent);
  },
});

// ── soul drain ───────────────────────────────────────────────────────────────
// acc = energy owed, n[0] = tick timer, n[1] = 1 while it feeds

const near: Actor[] = [];
registerHazardScript('fi_soul_drain', {
  step(w, h, dt) {
    const p = h.def.params;
    let n = 0;
    for (let i = 0; i < 2; i++) {
      const pl = w.players[i];
      if (pl && pl.up && dist2(pl.actor.x, pl.actor.y, h.inst.x, h.inst.y) <= h.inst.r * h.inst.r) n++;
    }
    const min = p.minEnergy ?? 0;
    const feeds = n > 0 && w.soulEnergy > min;
    if (feeds) {
      const take = Math.min(w.soulEnergy - min, (p.drainPerSec ?? 5) * n * dt);
      w.addSoulEnergy(-take);
    }
    if (feeds !== h.n[1] > 0) {
      h.n[1] = feeds ? 1 : 0;
      w.emit({ t: 'hazard', id: h.inst.id, state: feeds ? 'on' : 'off' });
    }
    h.n[0] -= dt;
    if (!feeds || h.n[0] > 0) return;
    h.n[0] = p.tickInterval ?? 0.5;
    const k = w.queryTargets(h.inst.x, h.inst.y, p.enemyBuffRadius ?? 7, TEAM_ENEMY, near);
    for (let i = 0; i < k; i++) applyStatus(w, near[i], ENRAGE, 1, p.enrageDuration ?? 2, null);
  },
});

// ── zone tags ────────────────────────────────────────────────────────────────

const CORRUPT = 1;
const BLOCK = 2;
const BLOCK_SHOTS = 4;
const SAND = 8;
const kinds = new Map<ZoneDef, number>();
/** Only the region's own zones carry these meanings: other regions use words like „quicksand“ for their own scripts. */
function kindOf(def: ZoneDef): number {
  let k = kinds.get(def);
  if (k === undefined) {
    k = 0;
    if (def.id.startsWith('fi_') && def.tags) {
      if (def.tags.includes('corruption')) k |= CORRUPT;
      if (def.tags.includes('obstacle')) k |= BLOCK;
      if (def.tags.includes('blocks_projectiles')) k |= BLOCK_SHOTS;
      if (def.tags.includes('quicksand')) k |= SAND;
    }
    kinds.set(def, k);
  }
  return k;
}
const QUICKSAND_PULL = 1.5;
let poolRules: { min: number; max: number; grow: number; shrink: number; light: number } | null = null;
function rules(): NonNullable<typeof poolRules> {
  if (!poolRules) {
    const p = DB.hazards.find('hz_corruption_pool')?.params ?? {};
    poolRules = { min: p.minRadius ?? 1.2, max: p.maxRadius ?? 5, grow: p.growPerDeath ?? 0.5, shrink: p.shrinkPerSec ?? 0.35, light: p.lightRadius ?? 6 };
  }
  return poolRules;
}
/** Everybody inside the footprint goes to the nearer long side. */
export function pushOut(w: World, z: Zone): void {
  const c = Math.cos(z.dir);
  const s = Math.sin(z.dir);
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!a.alive || a.boss || a.miniboss || (a.flying && a.team === TEAM_ENEMY)) continue;
    const rx = a.x - z.x;
    const ry = a.y - z.y;
    const need = (z.width || 1) + a.radius;
    const lat = -rx * s + ry * c;
    if (Math.abs(lat) >= need || Math.abs(rx * c + ry * s) > z.radius + a.radius) continue;
    const side = lat >= 0 ? 1 : -1;
    const by = need - Math.abs(lat) + 0.01;
    moveActor(w, a, -s * side * by, c * side * by);
  }
}
function stepZoneTags(w: World, dt: number): void {
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (!z.active) continue;
    const k = kindOf(z.def);
    if (k === 0) continue;
    if ((k & CORRUPT) !== 0) {
      const r = rules();
      if (inLight(w, z.x, z.y, r.light)) {
        z.radius -= r.shrink * dt;
        if (z.radius <= Math.min(r.min, z.def.radius ?? r.min)) z.life = 0;
      }
    }
    if ((k & BLOCK) !== 0) pushOut(w, z);
    if ((k & BLOCK_SHOTS) !== 0) {
      for (let q = 0; q < w.projectiles.length; q++) {
        const pr = w.projectiles[q];
        if (!pr.active || pr.lobbed || !zoneContains(z, pr.x, pr.y, pr.radius)) continue;
        w.vfx('hit_shadow', pr.x, pr.y, pr.dir, 0.6);
        pr.active = false;
      }
    }
    if ((k & SAND) !== 0) {
      for (let q = 0; q < 2; q++) {
        const a = w.playerActor(q);
        if (a && a.alive && !a.downed && zoneContains(z, a.x, a.y, 0)) pullTowards(w, a, z.x, z.y, QUICKSAND_PULL * dt);
      }
    }
  }
}
/** An enemy fell: corruption under it grows. Called by the scripts of every enemy of the region. */
export function feedCorruption(w: World, x: number, y: number): void {
  const r = rules();
  for (let i = 0; i < w.hazards.length; i++) {
    const h = w.hazards[i];
    if (h.def.script !== 'fi_corruption_pool' || gone(h) || dist2(h.inst.x, h.inst.y, x, y) > h.inst.r * h.inst.r) continue;
    setPool(w, h, Math.min(h.def.params.maxRadius ?? 5, h.n[0] + (h.def.params.growPerDeath ?? 0.5)));
    w.vfx('burst_void', x, y, 0, 1);
  }
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (z.active && (kindOf(z.def) & CORRUPT) !== 0 && dist2(z.x, z.y, x, y) <= z.radius * z.radius) z.radius = Math.min(r.max, z.radius + r.grow);
  }
}

/** Does the current room need the region's upkeep at all? */
function concerned(w: World): boolean {
  if (w.layout.scene === 'finsternis') return true;
  const r = fiRoom(w);
  if (!r.bound) stepRoom(w, 0);
  return r.lanterns.length > 0;
}
registerWorldStep((w, dt) => {
  if (!w.layout) return;
  if (concerned(w)) stepRoom(w, dt);
  if (w.zones.length > 0) stepZoneTags(w, dt);
});

