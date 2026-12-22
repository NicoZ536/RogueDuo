/**
 * Behaviour of the region's regular enemies beyond their library archetypes (docs/regions/versunkenes_reich.md,
 * section e), bound per enemy id through enemies/scripts.ts, plus their spawn rules (E-F7).
 */
import { ANIM_IDS } from '../../../data/types';
import { STATUS_IDS } from '../../../shared/ids';
import { EntFlag, Tile } from '../../api';
import { Brain, aiBegin, brainOf, commit, initBrain, replan, setMode } from '../../ai/brain';
import { BASE, hold, meleeMove } from '../../ai/archetypes/basic';
import { pickAttack, startAttack, attackUsable, type AttackFilter } from '../../ai/select';
import { clearPath } from '../../ai/nav';
import { steerApproach, steerTo } from '../../ai/steer';
import { HF } from '../../combat/flags';
import { KB_FORCE_PER_METRE, pushDir } from '../../core/collision';
import { TEAM_ENEMY, type Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { AI_ACTIVE, AI_IDLE, AI_RECOVER, AI_WINDUP, aiCancelAttack, getAiArchetype } from '../../enemies/ai';
import { registerEnemyScript } from '../../enemies/scripts';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import { registerSpawnRule } from '../../expedition/encounter';
import { tileBlocksMove } from '../../movement';
import type { Point } from '../../world/grid';
import { playAnim, stunBoss } from './util';
import { nearestWater, onWater, playerWithin, waterShare } from './water';

const DEG = Math.PI / 180;
const CHILL = 1 << STATUS_IDS.indexOf('chill');
const FREEZE = 1 << STATUS_IDS.indexOf('freeze');
const ANIM_BURROW = ANIM_IDS.indexOf('burrow');
const ANIM_STUNNED = ANIM_IDS.indexOf('stunned');
const scratch: Actor[] = [];

function param(e: Actor, name: string, dflt: number): number {
  const v = e.enemyDef?.ai.params?.[name];
  return v === undefined ? dflt : v;
}
/** Library archetype by id (all of them are registered before this module loads). */
function lib(id: string): AiArchetypeImpl {
  const a = getAiArchetype(id);
  if (!a) throw new Error(`[vr] archetype ${id} is not registered`);
  return a;
}

// ── Schlickkriecher: slow on dry ground, hops back after a bite ──────────────────────────────────────────────
registerEnemyScript('vr_schlickkriecher', {
  onSpawn(_w, e) {
    e.s0 = e.baseSpeed;
  },
  tick(w, e) {
    if ((w.tick + e.id) % 10 !== 0) return;
    e.baseSpeed = e.s0 * (onWater(w, e.x, e.y) ? 1 : param(e, 'drySpeedMul', 0.7));
  },
  onHit(_w, e, t) {
    const back = param(e, 'retreatAfterHit', 0);
    if (back <= 0) return;
    const d = Math.hypot(e.x - t.x, e.y - t.y) || 1;
    pushDir(e, (e.x - t.x) / d, (e.y - t.y) / d, back * 2 * KB_FORCE_PER_METRE);
  },
});

// ── Ertrunkener Gardist: several advance in one line ─────────────────────────────────────────────────────────
const LINE_GAP = 2;
/** Guards around the caller: writes the count, its own place (by id) and the centre of the line. */
const line = { n: 0, slot: 0, x: 0, y: 0 };
function readLine(c: AiCtx): void {
  const n = c.w.hash.query(c.e.x, c.e.y, 9, TEAM_ENEMY, scratch);
  line.n = 0;
  line.slot = 0;
  line.x = line.y = 0;
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (!a.alive || a.enemyDef !== c.e.enemyDef || line.n >= 5) continue;
    line.n++;
    line.x += a.x;
    line.y += a.y;
    if (a.id < c.e.id) line.slot++;
  }
  if (line.n > 0) {
    line.x /= line.n;
    line.y /= line.n;
  }
}
const GUARD_LINE: AiArchetypeImpl = {
  ...BASE,
  think(c) {
    const b = aiBegin(c);
    if (!b || !replan(c, b)) return;
    if (pickAttack(c)) return hold(c, b);
    const t = c.target as Actor;
    if (c.dist > 4.5 && c.p('holdFormation', 0) > 0) {
      readLine(c);
      if (line.n > 1) {
        const dx = t.x - line.x;
        const dy = t.y - line.y;
        const d = Math.hypot(dx, dy) || 1;
        const side = (line.slot - (line.n - 1) / 2) * LINE_GAP;
        // the place in the line, two metres ahead of where the line is now
        const gx = line.x + (dx / d) * 2 - (dy / d) * side;
        const gy = line.y + (dy / d) * 2 + (dx / d) * side;
        if (clearPath(c.w, c.e.x, c.e.y, gx, gy, c.e.radius, false)) {
          const ahead = ((c.e.x - line.x) * dx + (c.e.y - line.y) * dy) / d;
          // whoever is ahead waits for the others
          steerTo(c, gx, gy, ahead > 1.4 ? 0.5 : 1);
          commit(c, b);
          return;
        }
      }
    }
    meleeMove(c);
    commit(c, b);
  },
};
registerEnemyScript('vr_ertrunkener_gardist', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = GUARD_LINE;
  },
});

// ── Laternenqualle: parks over water, never out of everybody's reach ─────────────────────────────────────────
/** Is there walkable ground within `r` metres? */
function groundWithin(w: World, x: number, y: number, r: number): boolean {
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    for (let d = 1; d <= r; d += 1) if (!tileBlocksMove(w.tile(x + Math.cos(a) * d, y + Math.sin(a) * d), false)) return true;
  }
  return false;
}
registerEnemyScript('vr_laternenqualle', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = { ...lib('support'), think: jellyThink };
  },
});
function jellyThink(c: AiCtx): void {
  lib('support').think(c);
  const ai = c.ai;
  const e = c.e;
  if (ai.state !== AI_IDLE || c.p('hoverOverWater', 0) <= 0) return;
  const w = c.w;
  if (w.tile(e.x, e.y) === Tile.Pit) {
    if ((w.tick + e.id) % 12 === 0) e.s1 = groundWithin(w, e.x, e.y, 3) ? 0 : 1;
    if (e.s1 > 0 && c.target) {
      ai.moveX = Math.cos(c.dir);
      ai.moveY = Math.sin(c.dir);
    }
    return;
  }
  if (ai.moveX !== 0 || ai.moveY !== 0 || onWater(w, e.x, e.y)) return;
  // nothing to do: drift over the nearest water
  if ((w.tick + e.id) % 20 === 0) {
    const wet = nearestWater(w, e.x, e.y, 5, 3);
    e.s0 = wet ? 1 : 0;
    if (wet) {
      e.s2 = wet.x;
      e.s3 = wet.y;
    }
  }
  if (e.s0 <= 0) return;
  const d = Math.hypot(e.s2 - e.x, e.s3 - e.y);
  if (d < 0.3) return;
  ai.moveMul = 0.6;
  ai.moveX = (e.s2 - e.x) / d;
  ai.moveY = (e.s3 - e.y) / d;
}

// ── Gezeitenweberin: hits break her casts, cold freezes her orb ──────────────────────────────────────────────
registerEnemyScript('vr_gezeitenweberin', {
  tick(w, e, dt) {
    if (e.s0 > 0) e.s0 -= dt;
    if (e.s0 > 0 || (e.statusMask & (CHILL | FREEZE)) === 0 || !e.ai) return;
    const silence = param(e, 'frostSilence', 3);
    e.s0 = param(e, 'frostSilenceIcd', 8);
    if (e.ai.state === AI_WINDUP) aiCancelAttack(w, e);
    e.ai.gcd = Math.max(e.ai.gcd, silence);
    playAnim(e, ANIM_STUNNED, 0.6);
    w.vfx('hit_frost', e.x, e.y, 0, 1.4, e.id);
    w.emit({ t: 'float', text: 'Kugel gefroren!', x: e.x, y: e.y - 0.6, style: 'good' });
  },
  onDamaged(w, e, _src, amount, hf) {
    if ((hf & HF.Dot) !== 0 || !e.ai || e.ai.state !== AI_WINDUP || e.elite || amount < e.maxHp * 0.05) return;
    stunBoss(w, e, param(e, 'interruptStagger', 1.2));
    w.emit({ t: 'float', text: 'Unterbrochen!', x: e.x, y: e.y - 0.6, style: 'good' });
  },
});

// ── Glockenläuter: looks for water before he rings ───────────────────────────────────────────────────────────
registerEnemyScript('vr_glockenlaeuter', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = { ...lib('summoner'), think: ringerThink };
  },
});
function ringerThink(c: AiCtx): void {
  const e = c.e;
  const b = brainOf(c.ai);
  if (c.p('seekWater', 0) > 0 && b && c.target && c.ai.state === AI_IDLE && c.w.time >= b.staggerUntil && c.dist > 5) {
    if ((c.w.tick + e.id) % 30 === 0 || e.s0 === 0) {
      const wet = nearestWater(c.w, e.x, e.y, 16, 4);
      e.s0 = wet && wet.d > c.p('waterRange', 6) - 1.5 ? 1 : -1;
      if (wet) {
        e.s2 = wet.x;
        e.s3 = wet.y;
      }
    }
    if (e.s0 > 0 && clearPath(c.w, e.x, e.y, e.s2, e.s3, e.radius, false)) {
      const go = aiBegin(c);
      if (go) steerTo(c, e.s2, e.s3, 1.1);
      return;
    }
  }
  lib('summoner').think(c);
}

// ── Aalschatten: dives only in water, comes up under the weaker player ───────────────────────────────────────
const EEL_UP = 0;
const EEL_DIVE = 1;
const EEL_UNDER = 2;

export function eelSubmerged(e: Actor): boolean {
  return (e.flags & EntFlag.Burrowed) !== 0;
}
function goUnder(c: AiCtx, b: Brain): void {
  const e = c.e;
  e.targetable = false;
  e.flags |= EntFlag.Burrowed;
  e.s1 = e.kbFactor;
  e.kbFactor = 0;
  setMode(c, b, EEL_UNDER, c.p('submergeTime', 2.2));
  c.w.emit({ t: 'spawn', ent: e.id, how: 'burrow' });
}
function comeUp(w: World, e: Actor, b: Brain | null): void {
  if (!eelSubmerged(e)) return;
  e.targetable = true;
  e.flags &= ~EntFlag.Burrowed;
  e.kbFactor = e.s1;
  if (b) {
    b.mode = EEL_UP;
    b.modeT = w.time;
    b.modeEnd = 0;
    b.planAt = 0;
  }
  w.vfx('burst_water_shadow', e.x, e.y, 0, e.radius * 2, e.id);
}
const isBite: AttackFilter = (atk) => atk.params.dryOnly > 0;
const isDischarge: AttackFilter = (atk) => atk.params.submergeAfter > 0;
function riseIndex(c: AiCtx): number {
  const a = c.def.attacks;
  for (let i = 0; i < a.length; i++) if (a[i].pattern === 'vr_rise') return i;
  return -1;
}
const EEL: AiArchetypeImpl = {
  ...BASE,
  init(c) {
    initBrain(c);
    c.e.s1 = c.e.kbFactor;
  },
  pickTarget(c) {
    if (c.p('targetWeaker', 0) <= 0 || (c.e.cc & 0x7f) !== 0) return BASE.pickTarget?.(c);
    let best: Actor | null = null;
    for (let i = 0; i < 2; i++) {
      const p = c.w.players[i];
      if (!p || !p.up || !p.actor.targetable) continue;
      if (!best || p.actor.hp / p.actor.maxHp < best.hp / best.maxHp - 0.05) best = p.actor;
    }
    return best ?? BASE.pickTarget?.(c);
  },
  think(c) {
    const w = c.w;
    const e = c.e;
    const pre = c.ai.data as Brain;
    if (pre.mode === EEL_UNDER && (!c.target || !onWater(w, e.x, e.y))) comeUp(w, e, pre);
    const b = aiBegin(c);
    if (!b) return;
    const t = c.target as Actor;
    const time = w.time;
    if (b.mode === EEL_UNDER) {
      // hunts below the surface; strikes as soon as the prey stands in or next to water
      const idx = riseIndex(c);
      if (time - b.modeT > 0.7 && idx >= 0 && c.ai.cds[idx] <= 0 && nearestWater(w, t.x, t.y, 2) && attackUsable(c, idx)) {
        startAttack(c, idx);
        return hold(c, b);
      }
      if (time >= b.modeEnd) {
        comeUp(w, e, b);
        return;
      }
      steerApproach(c, 1.5, c.p('submergedSpeedMul', 1.3));
      const m = c.ai;
      if (!onWater(w, e.x + m.moveX * 0.8, e.y + m.moveY * 0.8)) m.moveX = m.moveY = 0;
      return;
    }
    if (b.mode === EEL_DIVE) {
      c.ai.moveX = c.ai.moveY = 0;
      if (time < b.modeEnd) return;
      if (onWater(w, e.x, e.y)) goUnder(c, b);
      else setMode(c, b, EEL_UP);
      return;
    }
    if (!replan(c, b)) return;
    const wet = onWater(w, e.x, e.y);
    if (wet) {
      // a parting shock for whoever is close, then down again
      if (c.dist < 4.5 && pickAttack(c, isDischarge)) {
        b.n[2] = 1;
        return hold(c, b);
      }
      const idx = riseIndex(c);
      if (b.n[2] > 0 || (idx >= 0 && c.ai.cds[idx] < 1.2)) {
        b.n[2] = 0;
        setMode(c, b, EEL_DIVE, 0.45);
        playAnim(e, ANIM_BURROW, 0.45);
        return hold(c, b);
      }
    }
    if (pickAttack(c, isBite)) return hold(c, b);
    const home = wet ? null : nearestWater(w, e.x, e.y, 9);
    if (home && clearPath(w, e.x, e.y, home.x, home.y, e.radius, false)) steerTo(c, home.x, home.y);
    else meleeMove(c);
    commit(c, b);
  },
};
registerEnemyScript('vr_aalschatten', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = EEL;
  },
  tick(w, e) {
    // the bite brings it to the surface: open for `recover` seconds
    if (e.ai && eelSubmerged(e) && (e.ai.state === AI_ACTIVE || e.ai.state === AI_RECOVER)) comeUp(w, e, brainOf(e.ai));
  },
});

// ── Korallenkoloss: the sunglass core in his chest ───────────────────────────────────────────────────────────
registerEnemyScript('vr_korallenkoloss', {
  onSpawn(_w, e) {
    if (!e.ai) return;
    e.ai.weakHalf = (param(e, 'weakArc', 70) / 2) * DEG;
    e.ai.weakDir = 0;
    e.ai.weakMul = param(e, 'weakMul', 1.5);
  },
});

// ── spawn rules (E-F7) ───────────────────────────────────────────────────────────────────────────────────────
/** 15 % of the larger rooms of the generator is as much water as the 25 % of the design (≈ 90 cells and more). */
export const EEL_WATER = 0.15;
registerSpawnRule('vr_aalschatten', { allowed: (w) => waterShare(w) >= EEL_WATER, place: (w, at) => wetSpot(w, at, 7) });
registerSpawnRule('vr_glockenlaeuter', { place: (w, at, points) => nearWaterPoint(w, at, points, 6) });
registerSpawnRule('vr_korallenkoloss', { allowed: (w) => w.layout.w >= 32 && w.layout.h >= 24 && (w.layout.theme !== 'vr_kanalwerk' || w.layout.w >= 34) });
registerSpawnRule('vr_laternenqualle', { minOthers: 2 });
registerSpawnRule('vr_harpunier', { place: acrossTheCanal });

/** The nearest water cell to the entry point that keeps the distance to the players. */
function wetSpot(w: World, at: Point, range: number): Point {
  const p = nearestWater(w, at.x, at.y, range, 6);
  return p ? { x: p.x, y: p.y } : at;
}
function nearWaterPoint(w: World, at: Point, points: readonly Point[], range: number): Point {
  if (nearestWater(w, at.x, at.y, range)) return at;
  let best = at;
  let bd = Infinity;
  for (const p of points) {
    if (playerWithin(w, p.x, p.y, 6) || !nearestWater(w, p.x, p.y, range)) continue;
    const d = (p.x - at.x) * (p.x - at.x) + (p.y - at.y) * (p.y - at.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}
/** A firing position 7–13 m away with a canal in between, if the room has one. */
function acrossTheCanal(w: World, at: Point, points: readonly Point[]): Point {
  let best = at;
  let bs = 0;
  for (const p of points) {
    if (playerWithin(w, p.x, p.y, 7)) continue;
    for (let i = 0; i < 2; i++) {
      const pl = w.players[i];
      if (!pl || !pl.up) continue;
      const dx = pl.actor.x - p.x;
      const dy = pl.actor.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 13) continue;
      let wet = 0;
      for (let s = 1; s < d; s += 1) {
        const t = w.tile(p.x + (dx / d) * s, p.y + (dy / d) * s);
        if (t === Tile.Wall) {
          wet = -99;
          break;
        }
        if (t === Tile.Pit) wet += 2;
        else if (t === Tile.Water) wet++;
      }
      if (wet > bs) {
        bs = wet;
        best = p;
      }
    }
  }
  return best;
}
