/**
 * Behaviour of the Aschelande enemies beyond their library archetypes (docs/regions/aschelande.md, section e).
 * One script per EnemyDef (enemies/scripts.ts); the numbers come from EnemyDef.ai.params. State: Actor.s0 … s3.
 */
import type { StatMod } from '../../../data/types';
import { STATUS_IDS } from '../../../shared/ids';
import { brainOf, commit, replan, aiBegin } from '../../ai/brain';
import { ARCHETYPE_BASE } from '../../ai';
import { hold } from '../../ai/archetypes/basic';
import { clearPath } from '../../ai/nav';
import { pickAttack, registerPatternCondition } from '../../ai/select';
import { steerTo } from '../../ai/steer';
import { addBuff, buffStacks, removeBuff } from '../../combat/buffs';
import { removeStatusId } from '../../combat/status';
import { CC, TEAM_ENEMY, type Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { AI_ACTIVE, AI_WINDUP, getAiArchetype } from '../../enemies/ai';
import { registerEnemyScript } from '../../enemies/scripts';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import { DEG, animIndex, dist2, farthestPlayer, inFireField, playAnim, reel } from './util';

const ANIM_INTERACT = animIndex('interact');
/** Engine idle turn rate in rad/s that AiState.turnMul scales (enemies/ai.ts). */
const ENGINE_TURN = 8;
const CHILL_BITS = (1 << STATUS_IDS.indexOf('chill')) | (1 << STATUS_IDS.indexOf('freeze'));
const WET_BIT = 1 << STATUS_IDS.indexOf('wet');
const scratch: Actor[] = [];

function param(e: Actor, name: string, dflt: number): number {
  const p = e.enemyDef ? e.enemyDef.ai.params : undefined;
  return p && p[name] !== undefined ? p[name] : dflt;
}
const statCache = new Map<string, StatMod[]>();
function mod(stat: StatMod['stat'], op: StatMod['op'], value: number): StatMod[] {
  const key = `${stat}:${op}:${value}`;
  let s = statCache.get(key);
  if (!s) {
    s = [{ stat, op, value }];
    statCache.set(key, s);
  }
  return s;
}

/** Wrap a library archetype: `think` runs first and returns true when it has decided the tick itself. */
function wrap(base: string, think: (c: AiCtx) => boolean): AiArchetypeImpl {
  const lib = getAiArchetype(base);
  if (!lib) throw new Error(`[aschelande] archetype "${base}" is not registered yet`);
  return {
    ...lib,
    think(c) {
      if (!think(c)) lib.think(c);
    },
  };
}
/** Summoned units are worth nothing: no xp (set by the summoner) and no loot. */
function noSpoils(_w: World, e: Actor): void {
  if (e.spawnedBy !== 0) e.passive = true;
}

// ── al_aschling: brittle when wet ────────────────────────────────────────────

registerEnemyScript('al_aschling', {
  tick(_w, e) {
    const wet = (e.statusMask & WET_BIT) !== 0;
    if (wet === e.s0 > 0) return;
    e.s0 = wet ? 1 : 0;
    if (wet) addBuff(e, 'al_sproede', 'Spröde', 'crack:frost', mod('damageTaken', 'more', param(e, 'wetDamageTaken', 0.5)), 0, 1, 1, true);
    else removeBuff(e, 'al_sproede');
  },
  onDeath: noSpoils,
});

// ── al_glutsoldat: marches in line ───────────────────────────────────────────

/** Soldiers within this distance of each other belong to one line. */
const LINE_RANGE = 7;
/** Closer to the enemy than this (body to body) the line breaks up into a melee. */
const LINE_BREAK = 3.2;

/** Rank and file: own slot, line centre. Returns the number of soldiers in the line. */
const line = { x: 0, y: 0, slot: 0 };
function lineUp(w: World, e: Actor): number {
  const n = w.hash.query(e.x, e.y, LINE_RANGE, TEAM_ENEMY, scratch);
  let k = 0;
  let sx = 0;
  let sy = 0;
  let slot = 0;
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (!a.alive || a.enemyDef !== e.enemyDef || !a.targetable) continue;
    k++;
    sx += a.x;
    sy += a.y;
    if (a.id < e.id) slot++;
  }
  line.x = k > 0 ? sx / k : e.x;
  line.y = k > 0 ? sy / k : e.y;
  line.slot = slot;
  return k;
}
const soldier = wrap('chaser', (c) => {
  const t = c.target;
  if (!t || c.p('formation', 0) <= 0 || c.dist < c.e.radius + t.radius + LINE_BREAK || !c.los) return false;
  const n = lineUp(c.w, c.e);
  if (n < c.p('formationMin', 3)) return false;
  const b = aiBegin(c);
  if (!b) return true;
  if (!replan(c, b)) return true;
  if (pickAttack(c)) {
    hold(c, b);
    return true;
  }
  // the line keeps its front to the enemy and advances one step ahead of its centre
  let dx = t.x - line.x;
  let dy = t.y - line.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  dx /= d;
  dy /= d;
  const off = (line.slot - (n - 1) / 2) * c.p('formationSpacing', 1.6);
  const gx = line.x + dx * 1.4 - dy * off;
  const gy = line.y + dy * 1.4 + dx * off;
  // whoever is ahead of the rank shortens his step until the others have closed up
  const ahead = (c.e.x - line.x) * dx + (c.e.y - line.y) * dy;
  if (clearPath(c.w, c.e.x, c.e.y, gx, gy, c.e.radius, false)) steerTo(c, gx, gy, Math.min(1, Math.max(0.6, 0.92 - ahead * 0.25)));
  else steerTo(c, t.x, t.y);
  commit(c, b);
  return true;
});
registerEnemyScript('al_glutsoldat', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = soldier;
  },
  onDeath: noSpoils,
});

// ── al_schlackenschild: open back, frost cracks the shield ───────────────────

registerEnemyScript('al_schlackenschild', {
  onSpawn(_w, e) {
    const ai = e.ai;
    if (!ai) return;
    ai.weakHalf = Math.PI - (param(e, 'blockArc', 150) / 2) * DEG;
    ai.weakDir = Math.PI;
    ai.weakMul = 1 + param(e, 'backDamageTaken', 0.5);
  },
  // s0 = seconds until the cracked shield holds again
  tick(w, e, dt) {
    const ai = e.ai;
    if (!ai) return;
    if ((e.statusMask & CHILL_BITS) !== 0) {
      if (e.s0 <= 0) {
        ai.guardHalf = 0;
        w.vfx('al_armor_shatter', e.x, e.y, e.facing, e.radius, e.id);
        w.emit({ t: 'float', text: 'Schild gesprungen!', x: e.x, y: e.y, style: 'good' });
      }
      e.s0 = param(e, 'frostBreakDuration', 6);
      addBuff(e, 'al_schild_gesprungen', 'Schild gesprungen', 'armor_down:frost', mod('armor', 'more', -param(e, 'frostBreak', 0.5)), e.s0, 1, 1, true);
    } else if (e.s0 > 0) {
      e.s0 -= dt;
      if (e.s0 <= 0) ai.guardHalf = (param(e, 'blockArc', 150) / 2) * DEG;
    }
  },
});

// ── al_funkenschleuderer: fires over sword rows ──────────────────────────────

const slinger = wrap('kiter', (c) => {
  const t = c.target;
  const b = brainOf(c.ai);
  if (!t || !b || c.ai.state !== 0 || c.dist < c.p('min', 6)) return false;
  // look for a row to stand behind twice a second (b.n[0..1] = spot, b.n[2] = next search, b.n[3] = found)
  if (c.w.time >= b.n[2]) {
    b.n[2] = c.w.time + 0.5;
    b.n[3] = 0;
    let bd = 64;
    const props = c.w.layout.props;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.def !== 'al_sword_row') continue;
      const dx = p.x - t.x;
      const dy = p.y - t.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < c.p('min', 6) - 1 || d > c.p('max', 10) - 1.5) continue;
      const gx = p.x + (dx / d) * 1.7;
      const gy = p.y + (dy / d) * 1.7;
      const e2 = dist2(gx, gy, c.e.x, c.e.y);
      if (e2 >= bd || !clearPath(c.w, c.e.x, c.e.y, gx, gy, c.e.radius, false)) continue;
      bd = e2;
      b.n[0] = gx;
      b.n[1] = gy;
      b.n[3] = 1;
    }
  }
  if (b.n[3] <= 0) return false;
  if (!aiBegin(c) || !replan(c, b)) return true;
  if (pickAttack(c)) {
    hold(c, b);
    return true;
  }
  if (dist2(b.n[0], b.n[1], c.e.x, c.e.y) > 0.25) steerTo(c, b.n[0], b.n[1]);
  else c.ai.moveX = c.ai.moveY = 0;
  commit(c, b);
  return true;
});
registerEnemyScript('al_funkenschleuderer', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = slinger;
  },
});

// ── al_zundertraeger: lit fuse, put out by frost ─────────────────────────────

/** Actor.s0 of a Zunderträger. */
export const FUSE_LIT = 0;
export const FUSE_OUT = 1;
export const FUSE_RELIGHTING = 2;
/** Blew itself up: no second explosion from onDeath. */
export const FUSE_SPENT = 3;
const RELIGHT_TIME = 1.2;

registerPatternCondition('al_sprengfass', (c) => c.e.s0 === FUSE_LIT);
const carrier = wrap('bomber', (c) => {
  if (c.e.s0 !== FUSE_RELIGHTING) return false;
  c.ai.moveX = c.ai.moveY = 0;
  return true;
});
registerEnemyScript('al_zundertraeger', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = carrier;
  },
  // s1 = timer of the state, s2 = rest of an interrupted fuse
  tick(w, e, dt) {
    if ((e.cc & CC.Freeze) !== 0) {
      if (e.s0 !== FUSE_OUT) {
        e.s0 = FUSE_OUT;
        e.s2 = 0;
        removeBuff(e, 'al_lunte');
        w.vfx('burst_water', e.x, e.y, 0, 0.8, e.id);
        w.emit({ t: 'float', text: 'Lunte gelöscht!', x: e.x, y: e.y, style: 'good' });
      }
      e.s1 = param(e, 'relightTime', 4);
      return;
    }
    if (e.s0 === FUSE_LIT) {
      if (buffStacks(e, 'al_lunte') === 0) addBuff(e, 'al_lunte', 'Brennende Lunte', 'ember:fire', mod('moveSpeed', 'more', param(e, 'litSpeedMul', 1.2) - 1), 0, 1);
      const ai = e.ai;
      // keep away from other carriers, so that chains are the players' doing
      if (!ai || ai.state !== 0 || ((w.tick + e.id) & 3) !== 0) return;
      const b = brainOf(ai);
      if (!b) return;
      const n = w.hash.query(e.x, e.y, 3, TEAM_ENEMY, scratch);
      for (let i = 0; i < n; i++) {
        const o = scratch[i];
        if (o === e || !o.alive || o.enemyDef !== e.enemyDef) continue;
        const d = Math.sqrt(dist2(e.x, e.y, o.x, o.y)) || 1;
        const mx = b.mx + ((e.x - o.x) / d) * 0.9;
        const my = b.my + ((e.y - o.y) / d) * 0.9;
        const l = Math.sqrt(mx * mx + my * my) || 1;
        b.mx = mx / l;
        b.my = my / l;
        break;
      }
      return;
    }
    e.s1 -= dt;
    if (e.s1 > 0) return;
    if (e.s0 === FUSE_OUT) {
      e.s0 = FUSE_RELIGHTING;
      e.s1 = RELIGHT_TIME;
      playAnim(e, ANIM_INTERACT, RELIGHT_TIME);
    } else if (e.s0 === FUSE_RELIGHTING) e.s0 = FUSE_LIT;
  },
});

// ── al_aschenseherin: her casts can be broken ────────────────────────────────

/** A push of about 0.9 m and more (heavy blows, knockback abilities) in m/s of the running knockback. */
const BREAK_PUSH = 15;
registerEnemyScript('al_aschenseherin', {
  tick(w, e) {
    const ai = e.ai;
    if (!ai || ai.state !== AI_WINDUP || ai.atkIdx < 0 || param(e, 'interruptible', 0) <= 0) return;
    if ((e.cc & (CC.Stun | CC.Silence | CC.Freeze)) === 0 && e.kx * e.kx + e.ky * e.ky < BREAK_PUSH * BREAK_PUSH) return;
    const idx = ai.atkIdx;
    const cd = e.enemyDef ? e.enemyDef.attacks[idx].cooldown : 0;
    reel(w, e, param(e, 'interruptStagger', 1.5));
    ai.cds[idx] = cd;
    w.vfx('weak_hit', e.x, e.y, e.facing, e.radius, e.id);
    w.emit({ t: 'float', text: 'Unterbrochen!', x: e.x, y: e.y, style: 'good' });
  },
});

// ── al_glutrufer: stays with the slag heaps ──────────────────────────────────

export const HEAP = 'al_slag_heap';
const caller = wrap('summoner', (c) => {
  const t = c.target;
  const b = brainOf(c.ai);
  if (!t || !b || c.p('seekHeaps', 0) <= 0 || c.dist < c.p('min', 8) - 1.5) return false;
  if (c.w.time >= b.n[2]) {
    // nearest living heap that is not next to the enemy (b.n[0..1], b.n[3] = found)
    b.n[2] = c.w.time + 0.6;
    b.n[3] = 0;
    let bd = Infinity;
    for (let i = 0; i < c.w.props.length; i++) {
      const p = c.w.props[i];
      if (!p.active || p.def.id !== HEAP || dist2(p.x, p.y, t.x, t.y) < 36) continue;
      const d = dist2(p.x, p.y, c.e.x, c.e.y);
      if (d >= bd) continue;
      bd = d;
      b.n[0] = p.x;
      b.n[1] = p.y;
      b.n[3] = 1;
    }
  }
  const r = c.p('heapRadius', 14) * 0.6;
  if (b.n[3] <= 0 || dist2(b.n[0], b.n[1], c.e.x, c.e.y) <= r * r) return false;
  if (!clearPath(c.w, c.e.x, c.e.y, b.n[0], b.n[1], c.e.radius, false)) return false;
  if (!aiBegin(c) || !replan(c, b)) return true;
  if (pickAttack(c)) {
    hold(c, b);
    return true;
  }
  steerTo(c, b.n[0], b.n[1]);
  commit(c, b);
  return true;
});
registerEnemyScript('al_glutrufer', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = caller;
  },
});

// ── al_russklinge: smoke, visible in fire light ──────────────────────────────

registerEnemyScript('al_russklinge', {
  tick(w, e) {
    if ((e.cc & CC.Stealth) === 0 || param(e, 'revealInFire', 0) <= 0 || ((w.tick + e.id) & 7) !== 0) return;
    if (!inFireField(w, e.x, e.y, e.radius)) return;
    removeStatusId(w, e, 'stealth');
    const b = brainOf(e.ai);
    if (b) b.n[2] = w.time + 3; // library assassin: earliest next stealth
    w.vfx('weak_hit', e.x, e.y, 0, e.radius, e.id);
  },
});

// ── al_magmakoloss: open back after the charge, frost hardens the core ───────

/** A finished charge leaves the back open: no turning, no attack for `seconds`. s0 = seconds left. */
registerEnemyScript('al_magmakoloss', {
  onSpawn(_w, e) {
    const ai = e.ai;
    if (!ai) return;
    ai.turnMul = (param(e, 'turnRate', 70) * DEG) / ENGINE_TURN;
    ai.weakHalf = Math.PI / 2;
    ai.weakDir = Math.PI;
    ai.weakMul = 1 + param(e, 'backDamageTaken', 0.5);
  },
  tick(w, e, dt) {
    const ai = e.ai;
    if (!ai) return;
    if ((e.statusMask & CHILL_BITS) !== 0) {
      const slow = param(e, 'frostSlow', 0.3);
      addBuff(e, 'al_gehaerteter_kern', 'Gehärteter Kern', 'snowflake:frost', mod('moveSpeed', 'more', -slow), param(e, 'frostSlowDuration', 5), 1, 1, true);
    }
    // s1 = 1 while the charge runs
    const charging = ai.state === AI_ACTIVE && e.enemyDef !== null && e.enemyDef.attacks[ai.atkIdx]?.pattern === 'charge';
    if (charging) e.s1 = 1;
    else if (e.s1 > 0) {
      e.s1 = 0;
      e.s0 = param(e, 'exposeAfterCharge', 2.5);
      ai.turnMul = 0;
      const b = brainOf(ai);
      if (b) b.staggerUntil = Math.max(b.staggerUntil, w.time + e.s0);
      ai.gcd = Math.max(ai.gcd, e.s0);
      w.emit({ t: 'float', text: 'Rücken offen!', x: e.x, y: e.y, style: 'good' });
    }
    if (e.s0 > 0) {
      e.s0 -= dt;
      if (e.s0 <= 0) ai.turnMul = (param(e, 'turnRate', 70) * DEG) / ENGINE_TURN;
    }
  },
});

// ── al_mb_schlackenbestie: goes for the one who stands far away ──────────────

registerEnemyScript('al_mb_schlackenbestie', {
  // s0 = attack state seen last tick
  tick(w, e) {
    const ai = e.ai;
    if (!ai) return;
    const state = ai.state;
    const started = state === AI_WINDUP && e.s0 !== AI_WINDUP;
    e.s0 = state;
    if (!started || !e.enemyDef) return;
    const pattern = e.enemyDef.attacks[ai.atkIdx]?.pattern;
    if ((pattern !== 'charge' && pattern !== 'mortar') || w.rng.ai.next() >= param(e, 'preferFarTarget', 0)) return;
    const far = farthestPlayer(w, e.x, e.y);
    if (!far || far.id === ai.targetId) return;
    ai.targetId = far.id;
    ai.retargetT = Math.max(ai.retargetT, ai.atkT + 1);
    ai.aimX = far.x;
    ai.aimY = far.y;
  },
});

// ── marching soldiers of the last roll call (al_appell_scheiterhaufen) ───────

/** Marches straight to the pyre and fights nobody; crowd control, slows and pushes work as usual. */
export const MARCHER: AiArchetypeImpl = {
  ...ARCHETYPE_BASE,
  pickTarget() {
    return null;
  },
  think(c) {
    const p = c.w.layout.tags.center;
    if (!p) return;
    const dx = p.x - c.e.x;
    const dy = p.y - c.e.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    c.ai.moveX = dx / d;
    c.ai.moveY = dy / d;
    c.ai.moveMul = c.e.s1 > 0 ? c.e.s1 : 1;
  },
};

