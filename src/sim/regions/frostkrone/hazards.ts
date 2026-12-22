/**
 * Hazard scripts of the Frostkrone (docs/regions/frostkrone.md, section d):
 *   fk_ice_floor     slippery ground (ice tiles, zones tagged 'slippery') for players and enemies; carries the
 *                    per-tick upkeep of the room (braziers, frozen figures, prop hit points)
 *   fk_frost_aura    the cold meter
 *   fk_freeze_zone   ground that freezes on a beat
 *   fk_blizzard_gust lanes of wind with lee behind walls and tall props
 * Breaking ice and falling icicles: ./collapse.ts. Room-wide state: ./room.ts.
 */
import { DB } from '../../../data/registry';
import { STATUS_IDS } from '../../../shared/ids';
import type { HazardInst } from '../../api';
import { spawnZone } from '../../abilities/zones';
import { addBuff, findBuff, removeBuff } from '../../combat/buffs';
import { dealDamage } from '../../combat/damage';
import { HF, registerKnownFlags } from '../../combat/flags';
import { applyStatus } from '../../combat/status';
import { moveActor } from '../../core/collision';
import { CC, type Actor } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { AI_ACTIVE } from '../../enemies/ai';
import { hazardContains, registerHazardScript, type HazardRuntime } from '../../world/hazards';
import { hazardStrike, telegraphShape } from '../../world/hazard_util';
import { COLD_MAX, FREEZE_ALL, FREEZE_MIDDLE, FREEZE_OFF, FREEZE_OUTER, addCold, coverRay, fkRoom, hasFlag, inTaggedZone, slipperyAt, stepRoom, warmAt } from './room';
import { prepareProps } from './props';
import { DEG, modParam, setWeather } from './util';

registerKnownFlags({
  fk_ice_sure: '[sim] sure footing: glazed ground does not slide the owner (fk_ice_floor)',
  fk_cold_slow_30: '[sim] the cold of fk_frost_aura rises 30 % slower for the owner',
});

const CHILL = STATUS_IDS.indexOf('chill');
const FREEZE = STATUS_IDS.indexOf('freeze');
const scratch: Actor[] = [];
export const MOD_WINTER = 'fk_mod_ewiger_winter';
/** No storm blows under the roofs of the keep and the crypt. */
export const underSky = (w: World): boolean => w.layout.theme !== 'fk_hochfirn' && w.layout.theme !== 'fk_stille_halle';
export const MOD_THIN_ICE = 'fk_mod_duennes_eis';

// ── slippery ground ──────────────────────────────────────────────────────────

/** Movement memory of an actor on ice. */
class Glide {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  k = 0;
  tick = -2;
}
const glides = new WeakMap<Actor, Glide>();
function glideOf(a: Actor): Glide {
  let g = glides.get(a);
  if (!g) {
    g = new Glide();
    glides.set(a, g);
  }
  return g;
}
/** How fast a sliding body takes on a new velocity (1/s) and how far the fastest slide carries. */
export const GLIDE_RATE = 3;
const GLIDE_MAX = 7.5;

/** A push that starts on ice carries farther (`mul`). Players and enemies alike. */
function longerPush(a: Actor, g: Glide, mul: number): void {
  const k = Math.sqrt(a.kx * a.kx + a.ky * a.ky);
  if (k > g.k + 1) {
    a.kx *= mul;
    a.ky *= mul;
    g.k = k * mul;
  } else g.k = k;
}

function slideEnemy(w: World, e: Actor, dt: number, kbMul: number): void {
  const g = glideOf(e);
  const mx = e.x - g.x;
  const my = e.y - g.y;
  const fresh = g.tick !== w.tick - 1 || mx * mx + my * my > 9;
  g.tick = w.tick;
  if (fresh) {
    g.vx = g.vy = 0;
    g.k = Math.sqrt(e.kx * e.kx + e.ky * e.ky);
  } else {
    longerPush(e, g, kbMul);
    const dx = mx / dt;
    const dy = my / dt;
    if (e.ai && e.ai.state === AI_ACTIVE) {
      // a lunge has its own pace; its momentum is what carries him on afterwards
      g.vx = dx;
      g.vy = dy;
    } else {
      const pushed = e.kx !== 0 || e.ky !== 0;
      const a = 1 - Math.exp(-GLIDE_RATE * dt);
      g.vx += (dx - g.vx) * (pushed ? 1 : a);
      g.vy += (dy - g.vy) * (pushed ? 1 : a);
    }
    const v = Math.sqrt(g.vx * g.vx + g.vy * g.vy);
    if (v > GLIDE_MAX) {
      g.vx *= GLIDE_MAX / v;
      g.vy *= GLIDE_MAX / v;
    }
    if (!(e.ai && e.ai.state === AI_ACTIVE) && v > 0.05 && (e.cc & CC.Root) === 0) moveActor(w, e, (g.vx - dx) * dt, (g.vy - dy) * dt);
  }
  g.x = e.x;
  g.y = e.y;
}

registerHazardScript('fk_ice_floor', {
  init(w) {
    prepareProps(w);
    w.room.ownGround = true; // thin ice follows the rules of ./collapse.ts
  },
  step(w, h, dt) {
    const p = h.def.params;
    stepRoom(w);
    // several patches share one rule: the first instance does the work
    if (h.n[0] === 0) h.n[0] = firstOf(w, h) ? 1 : -1;
    if (h.n[0] < 0) return;
    const dash = Math.max(p.dashDistanceMul ?? 1.4, modParam(w, MOD_THIN_ICE, 'dashDistanceMul', 0));
    for (let i = 0; i < 2; i++) {
      const pl = w.players[i];
      if (!pl) continue;
      const a = pl.actor;
      const on = pl.up && slipperyAt(w, a.x, a.y);
      pl.dashDistMul = on ? dash : 1;
      const sure = hasFlag(pl, 'fk_ice_sure');
      pl.slip = sure ? -1 : on ? 1 : 0;
      const g = glideOf(a);
      if (on && !sure) longerPush(a, g, p.knockbackMul ?? 1.5);
      else g.k = Math.sqrt(a.kx * a.kx + a.ky * a.ky);
    }
    for (let i = 0; i < w.actors.length; i++) {
      const e = w.actors[i];
      if (!e.alive || !e.enemyDef || e.flying || e.z > 0.3 || e.noAi || e.boss || e.miniboss || e.baseSpeed <= 0) continue;
      if (e.enemyDef.tags?.includes('ice_sure') || !slipperyAt(w, e.x, e.y)) continue;
      slideEnemy(w, e, dt, p.knockbackMul ?? 1.5);
    }
  },
});
function firstOf(w: World, h: HazardRuntime): boolean {
  for (let i = 0; i < w.hazards.length; i++) if (w.hazards[i].def === h.def) return w.hazards[i] === h;
  return true;
}

// ── cold ─────────────────────────────────────────────────────────────────────

const NO_STATS: readonly never[] = [];
/** Shown as a debuff: its stacks are the reading of the meter (steps of five). */
function showCold(a: Actor, value: number): void {
  const shown = Math.round(value / 5) * 5;
  const b = findBuff(a, 'fk_cold');
  if (shown <= 0) {
    if (b) removeBuff(a, 'fk_cold');
    return;
  }
  const buff = b ?? addBuff(a, 'fk_cold', 'Kälte', 'snowflake:frost', NO_STATS, 0, COLD_MAX, 1, true);
  buff.stacks = shown;
}
/** Hold `stacks` of chill without ever adding up to a freeze. */
function holdChill(w: World, a: Actor, stacks: number): void {
  const st = a.st[CHILL];
  if (!st.active || st.stacks < stacks) applyStatus(w, a, CHILL, stacks - (st.active ? st.stacks : 0), 1.5, null, true);
  else if (st.t < 0.8) {
    st.t = 1.2;
    for (let i = 0; i < st.stackT.length; i++) if (st.stackT[i] < 1.2) st.stackT[i] = 1.2;
  }
}

/** Change of the meter per second at a player's place (positive = colder). */
export function coldRate(w: World, h: HazardRuntime, index: number): number {
  const p = h.def.params;
  const r = fkRoom(w);
  const pl = w.players[index];
  if (!pl) return 0;
  const a = pl.actor;
  if (warmAt(w, a.x, a.y, p.heatRadius ?? 5)) return -(p.heatFallPerSec ?? 14);
  if (inTaggedZone(w, a.x, a.y, 'fire_field')) return -(p.fireZoneFallPerSec ?? 6);
  if (((p.combatOnly ?? 1) > 0 && w.enemiesAlive <= 0) || (h.inst.r > 0 && !hazardContains(h.inst, a.x, a.y))) return -(p.idleFallPerSec ?? 2);
  if (inTaggedZone(w, a.x, a.y, 'no_cold')) return 0;
  let rate = p.risePerSec ?? 3;
  const mate = w.partnerOf(index);
  if (!mate) rate *= p.soloRiseMul ?? 0.65;
  else if (mate.up && (mate.actor.x - a.x) * (mate.actor.x - a.x) + (mate.actor.y - a.y) * (mate.actor.y - a.y) <= (p.partnerRange ?? 5) * (p.partnerRange ?? 5)) rate *= p.partnerRiseMul ?? 0.5;
  if (w.layout.weather === 'blizzard') rate *= p.blizzardMul ?? 1.5;
  else if (w.layout.weather === 'clear_cold') rate *= p.clearColdMul ?? 1.25;
  if (hasFlag(pl, 'fk_cold_slow_30')) rate *= 0.7;
  return rate * r.coldState * r.coldSong * r.coldRage * modParam(w, MOD_WINTER, 'coldRiseMul', 1);
}

registerHazardScript('fk_frost_aura', {
  init(w) {
    fkRoom(w).hasCold = true;
    if (modParam(w, MOD_WINTER, 'forceBlizzard', 0) > 0 && underSky(w)) setWeather(w, 'blizzard');
  },
  step(w, h, dt) {
    const p = h.def.params;
    const r = stepRoom(w);
    r.hasCold = true;
    const max = p.max ?? COLD_MAX;
    for (let i = 0; i < 2; i++) {
      const pl = w.players[i];
      if (!pl) continue;
      const a = pl.actor;
      if (!pl.up) {
        r.cold[i] = Math.max(0, r.cold[i] - 10 * dt);
        continue;
      }
      let v = r.cold[i] + coldRate(w, h, i) * dt;
      if (v < 0) v = 0;
      if (v >= max) {
        v = max * (p.afterFreezeFactor ?? 0.5);
        applyStatus(w, a, FREEZE, 1, p.freezeDuration ?? 1.5, null);
        w.vfx('nova_frost', a.x, a.y, 0, 1.4, a.id);
        dealDamage(w, null, a, a.maxHp * (p.freezeDmgPctMaxHp ?? 0.08), DTYPE_INDEX.frost, HF.Unavoidable | HF.NoReact | HF.Proc, null, null);
      }
      r.cold[i] = v;
      if (((w.tick + i) & 7) !== 0) continue;
      showCold(a, v);
      const stacks = v >= max * (p.chill2At ?? 0.8) ? 2 : v >= max * (p.chillAt ?? 0.5) ? 1 : 0;
      if (stacks > 0 && (a.cc & CC.Freeze) === 0) holdChill(w, a, stacks);
    }
  },
});

// ── freezing ground ──────────────────────────────────────────────────────────

/** Is this field switched on in the current arena state? */
function fieldRuns(w: World, i: HazardInst): boolean {
  const mode = fkRoom(w).freeze;
  if (mode === FREEZE_ALL) return true;
  if (mode === FREEZE_OFF) return false;
  const c = w.layout.tags.center;
  const far = c !== undefined && (i.x - c.x) * (i.x - c.x) + (i.y - c.y) * (i.y - c.y) > 144;
  return mode === FREEZE_OUTER ? far : mode === FREEZE_MIDDLE ? !far : false;
}
registerHazardScript('fk_freeze_zone', {
  init(w, h) {
    const p = h.def.params;
    const period = p.period ?? 7;
    // t counts down to the next warning
    const offset = h.inst.phase !== undefined ? h.inst.phase : (p.phaseJitter ?? 1) > 0 ? w.rng.world.next() * period : 0;
    h.t = 1.5 + (offset % period);
    h.state = 0;
  },
  step(w, h, dt) {
    const p = h.def.params;
    const period = p.period ?? 7;
    const warn = p.warn ?? 1.5;
    const active = p.active ?? 0.3;
    h.t -= dt;
    if (h.state === 0) {
      if (h.t > 0) return;
      if (!fieldRuns(w, h.inst)) {
        h.t += period;
        return;
      }
      h.state = 1;
      h.t = warn;
      telegraphShape(w, h, warn);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: warn });
    } else if (h.state === 1) {
      if (h.t > 0) return;
      h.state = 2;
      h.t = active;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: active });
      const def = DB.zones.find('fk_zone_glatteis');
      if (def && (p.leavesIce ?? 0) + (fkRoom(w).freeze !== FREEZE_ALL ? 1 : 0) > 0) spawnZone(w, def, null, h.inst.x, h.inst.y, Math.min(h.inst.r, h.inst.h ?? h.inst.r), period);
      strikeOnce(w, h);
    } else {
      strikeOnce(w, h);
      if (h.t > 0) return;
      h.state = 0;
      h.t = Math.max(0.5, period - warn - active);
      w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
    }
  },
});
/** Everybody inside is caught once per pulse. */
function strikeOnce(w: World, h: HazardRuntime): void {
  const i = h.inst;
  const bound = i.shape === 'circle' ? i.r : Math.hypot(i.r, i.h ?? i.r);
  const n = w.queryTargets(i.x, i.y, bound, -1, scratch);
  for (let k = 0; k < n; k++) {
    const a = scratch[k];
    if (a.flying || a.z > 0.3 || a.boss || a.miniboss || (a.statusImmuneMask & (1 << FREEZE)) !== 0) continue;
    if ((a.cc & CC.Freeze) !== 0 || a.invulnT > 0 || w.time < a.immuneUntil[FREEZE] || !hazardContains(i, a.x, a.y, a.radius * 0.5)) continue;
    if (struckAt(a, w.time, h.def.params.active ?? 0.3)) continue;
    hazardStrike(w, h, a);
  }
}
const struck = new WeakMap<Actor, { t: number }>();
function struckAt(a: Actor, now: number, within: number): boolean {
  let s = struck.get(a);
  if (!s) {
    s = { t: -100 };
    struck.set(a, s);
  }
  if (now >= s.t && now - s.t <= within + 0.1) return true;
  s.t = now;
  return false;
}

// ── gusts ────────────────────────────────────────────────────────────────────
// h.state 0 wait (t = seconds left) / 1 announced / 2 blowing · n[0..1] a point of the lane axis · n[2] wind direction

/** Sheltered from a wind blowing along `dir`? */
export function inLee(w: World, x: number, y: number, dir: number, dist: number): boolean {
  return coverRay(w, x, y, dir + Math.PI, dist) < dist;
}
function inLane(h: HazardRuntime, a: Actor, width: number): boolean {
  const c = Math.cos(h.n[2]);
  const s = Math.sin(h.n[2]);
  return Math.abs(-(a.x - h.n[0]) * s + (a.y - h.n[1]) * c) <= width / 2 + a.radius * 0.5;
}
function nextGust(w: World, h: HazardRuntime): number {
  const p = h.def.params;
  const j = p.intervalJitter ?? 2;
  return ((p.interval ?? 9) + w.rng.world.range(-j, j)) * fkRoom(w).gustMul * modParam(w, MOD_WINTER, 'gustIntervalMul', 1);
}
registerHazardScript('fk_blizzard_gust', {
  init(w, h) {
    h.t = 3 + nextGust(w, h) * 0.5;
  },
  step(w, h, dt) {
    const p = h.def.params;
    const l = w.layout;
    const width = p.laneWidth ?? 6;
    h.t -= dt;
    if (h.state === 0) {
      if (h.t > 0) return;
      if (l.weather !== 'blizzard' || !fkRoom(w).gusts || w.enemiesAlive <= 0) {
        h.t = 1;
        return;
      }
      // the lane crosses the room through somebody's place
      const n = w.rng.world.int(0, 1);
      const pl = w.players[n]?.up ? w.players[n] : w.players[1 - n];
      h.n[0] = pl ? pl.actor.x : l.w / 2;
      h.n[1] = pl ? pl.actor.y : l.h / 2;
      const jit = (p.dirJitterDeg ?? 20) * DEG;
      h.n[2] = (h.inst.dir ?? 0) + w.rng.world.range(-jit, jit);
      h.state = 1;
      h.t = p.warn ?? 1.6;
      const len = Math.hypot(l.w, l.h);
      w.telegraph({ k: 'rect', len: len * 2, width }, h.n[0] - Math.cos(h.n[2]) * len, h.n[1] - Math.sin(h.n[2]) * len, h.n[2], h.t, true, undefined, 'hazard');
      w.emit({ t: 'hazard', id: h.inst.id, state: 'warn', dur: h.t });
      return;
    }
    if (h.state === 1) {
      if (h.t > 0) return;
      h.state = 2;
      h.t = p.pushTime ?? 0.6;
      w.emit({ t: 'hazard', id: h.inst.id, state: 'on', dur: h.t });
      w.vfx('fk_blizzard_front', h.n[0], h.n[1], h.n[2], width);
      const n = w.queryTargets(l.w / 2, l.h / 2, 60, -1, scratch);
      for (let i = 0; i < n; i++) {
        const a = scratch[i];
        if (a.boss || a.miniboss || a.invulnT > 0 || !inLane(h, a, width) || inLee(w, a.x, a.y, h.n[2], p.leeDistance ?? 2.5)) continue;
        applyStatus(w, a, CHILL, p.chillStacks ?? 1, 0, null);
        if (a.player) addCold(w, a.player.index, p.coldAdd ?? 6);
      }
      return;
    }
    const v = (p.push ?? 4) / Math.max(0.1, p.pushTime ?? 0.6);
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (!a.alive || a.kbFactor <= 0 || a.miniboss || a.boss || (a.cc & CC.Unstoppable) !== 0 || a.invulnT > 0) continue;
      if (!inLane(h, a, width) || inLee(w, a.x, a.y, h.n[2], p.leeDistance ?? 2.5)) continue;
      const f = v * dt * (a.flying ? (p.flyingPushMul ?? 1.5) : 1) * (a.team === 1 ? a.kbFactor : 1);
      moveActor(w, a, Math.cos(h.n[2]) * f, Math.sin(h.n[2]) * f);
    }
    if (h.t > 0) return;
    h.state = 0;
    h.t = nextGust(w, h);
    w.emit({ t: 'hazard', id: h.inst.id, state: 'off' });
  },
});
