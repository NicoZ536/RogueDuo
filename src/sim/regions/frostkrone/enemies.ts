/**
 * Behaviour of the Frostkrone enemies beyond their library archetypes (docs/regions/frostkrone.md, section e).
 * One script per EnemyDef; the numbers come from EnemyDef.ai.params. Scratch: Actor.s0 … s3.
 */
import type { StatMod } from '../../../data/types';
import { STATUS_IDS } from '../../../shared/ids';
import { hold } from '../../ai/archetypes/basic';
import '../../ai';
import { aiBegin, brainOf, commit, replan } from '../../ai/brain';
import { clearPath } from '../../ai/nav';
import { attackUsable, pickAttack } from '../../ai/select';
import { steerAway, steerOrbit, steerTo } from '../../ai/steer';
import { addBuff } from '../../combat/buffs';
import { lastHit } from '../../combat/damage';
import { guardUp } from '../../combat/impact';
import { removeStatusId } from '../../combat/status';
import { CC, TEAM_PLAYER, type Actor } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { AI_ACTIVE, AI_IDLE, AI_RECOVER, AI_WINDUP, aiCancelAttack } from '../../enemies/ai';
import { registerEnemyScript } from '../../enemies/scripts';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import { registerSpawnRule } from '../../expedition/encounter';
import { breakIceAt } from './collapse';
import { colderPlayer } from './patterns';
import { FIGURE, countFigures, nearestFigure } from './props';
import { coldOf, fkRoom, inTaggedZone, litBrazierNear, slipperyAt, warmAt } from './room';
import { DEG, aiParam, angDiff, ap, attackOf, dist2, lib } from './util';

const FIRE = DTYPE_INDEX.fire;
const BURN_BIT = 1 << STATUS_IDS.indexOf('burn');
/** Engine idle turn rate in rad/s that AiState.turnMul scales (enemies/ai.ts). */
export const ENGINE_TURN = 8;

/** Wrap a library archetype: `think` runs first and returns true when it has decided the tick itself. */
export function wrap(base: string, think: (c: AiCtx) => boolean): AiArchetypeImpl {
  const b = lib(base);
  return {
    ...b,
    think(c) {
      if (!think(c)) b.think(c);
    },
  };
}
/** Woken or summoned units carry no loot (their xp is set by whoever called them). */
function noSpoils(_w: World, e: Actor): void {
  if (e.spawnedBy !== 0) e.passive = true;
}
/** Silence breaks a cast in its windup (hard control does anyway). */
function hush(w: World, e: Actor): void {
  if ((e.cc & CC.Silence) !== 0 && e.ai && e.ai.state === AI_WINDUP) aiCancelAttack(w, e);
}
function runningPattern(e: Actor): string {
  const ai = e.ai;
  if (!ai || ai.state === AI_IDLE || !e.enemyDef) return '';
  return e.enemyDef.attacks[ai.atkIdx]?.pattern ?? '';
}

/** Projectiles break on the raised front shield: piercing ones do not come out behind it. */
export function shatterOnShield(e: Actor, w: World): void {
  const ai = e.ai;
  if (!ai || ai.guardHalf <= 0 || w.projectiles.length === 0 || !guardUp(e)) return;
  for (let i = 0; i < w.projectiles.length; i++) {
    const p = w.projectiles[i];
    if (!p.active || p.team !== TEAM_PLAYER || p.pierce <= 0 || p.lobbed) continue;
    const r = e.radius + p.radius + 0.8;
    if (dist2(p.x, p.y, e.x, e.y) > r * r) continue;
    if (Math.abs(angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.facing)) <= ai.guardHalf) p.pierce = 0;
  }
}

registerEnemyScript('fk_frostling', { onDeath: noSpoils });

// ── fk_reifklinge: slides after the lunge when it ends on ice (./hazards.ts), and needs longer to get a grip ──

registerEnemyScript('fk_reifklinge', {
  tick(w, e) {
    const ai = e.ai;
    if (!ai || runningPattern(e) !== 'charge') return;
    if (ai.state === AI_ACTIVE) e.s0 = 1;
    else if (ai.state === AI_RECOVER && e.s0 > 0) {
      e.s0 = 0;
      if (slipperyAt(w, e.x, e.y)) ai.atkT += ap(e.enemyDef?.attacks[ai.atkIdx], 'iceRecover', 0.6);
    }
  },
  onDeath: noSpoils,
});

// ── fk_gletscherschild: the floe melts ───────────────────────────────────────
// s0 fire hits so far · s1 time of the last one · s2 1 = shield gone

const MELTED: StatMod[] = [{ stat: 'armor', op: 'more', value: -0.5 }];
registerEnemyScript('fk_gletscherschild', {
  tick(w, e) {
    if (e.s2 <= 0) shatterOnShield(e, w);
  },
  onDamaged(w, e, src) {
    if (e.s2 > 0 || !src || lastHit.dt !== FIRE || !e.ai) return;
    const def = e.enemyDef;
    if (w.time - e.s1 > aiParam(def, 'shieldMeltWindow', 10)) e.s0 = 0;
    e.s0++;
    e.s1 = w.time;
    w.vfx('burst_steam', e.x + Math.cos(e.facing) * e.radius, e.y + Math.sin(e.facing) * e.radius, 0, 0.8, e.id);
    if (e.s0 < aiParam(def, 'shieldMeltHits', 3)) return;
    e.s2 = 1;
    e.ai.guardHalf = 0;
    MELTED[0].value = aiParam(def, 'meltedArmorMul', 0.5) - 1;
    addBuff(e, 'fk_shield_melted', 'Schild geschmolzen', 'shield:fire', MELTED, 0, 1, 1, true);
    w.vfx('fk_shield_melt', e.x, e.y, e.facing, e.radius * 2, e.id);
    w.emit({ t: 'sfx', id: 'sfx_fk_shield_melt', x: e.x, y: e.y });
    w.emit({ t: 'float', text: 'Schild geschmolzen!', x: e.x, y: e.y - 0.6, style: 'good' });
  },
});

// ── fk_schneeweberin: changes her place while she weaves ─────────────────────
// s0 = next change of place

const weaver = wrap('caster', (c) => {
  const e = c.e;
  const w = c.w;
  if (!c.target || c.ai.gcd > 0) return false;
  const every = c.p('repositionEvery', 5);
  if (e.s0 === 0) e.s0 = w.time + every;
  if (w.time < e.s0) return false;
  if (w.time > e.s0 + 1.1) {
    e.s0 = w.time + every;
    return false;
  }
  const b = aiBegin(c);
  if (!b || !replan(c, b)) return true;
  steerOrbit(c, (c.p('min', 7) + c.p('max', 11)) / 2, 1);
  commit(c, b);
  return true;
});
registerEnemyScript('fk_schneeweberin', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = weaver;
  },
  tick: hush,
});

// ── fk_klagefrau: walks to the dead she wants to wake ────────────────────────

const mourner = wrap('summoner', (c) => {
  const w = c.w;
  const e = c.e;
  const range = c.p('seekPropRange', 14);
  const atk = attackOf(c.def, 'fk_thaw_frozen');
  if (range <= 0 || !atk || !c.target || c.ai.gcd > 0) return false;
  const idx = c.def.attacks.indexOf(atk);
  if (c.ai.cds[idx] > 2) return false;
  const near = ap(atk, 'searchRadius', 8) - 2;
  if (countFigures(w, e.x, e.y, near, false) > 0) return false;
  const f = nearestFigure(w, e.x, e.y, e.x, e.y, range, false, null, 0);
  // never through the middle of the players
  if (!f || dist2(f.x, f.y, c.target.x, c.target.y) < 16) return false;
  const b = aiBegin(c);
  if (!b || !replan(c, b)) return true;
  if (pickAttack(c)) {
    hold(c, b);
    return true;
  }
  steerTo(c, f.x, f.y);
  commit(c, b);
  return true;
});
registerEnemyScript('fk_klagefrau', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = mourner;
  },
  tick: hush,
});
/** She only comes where at least two frozen figures stand, and enters next to them. */
const FIGURES_NEAR = 8;
registerSpawnRule('fk_klagefrau', {
  allowed(w) {
    let n = 0;
    for (let i = 0; i < w.props.length; i++) if (w.props[i].active && w.props[i].def.id === FIGURE) n++;
    return n >= 2;
  },
  place(w, at, points) {
    let best = at;
    let bn = countFigures(w, at.x, at.y, FIGURES_NEAR, false);
    for (const p of points) {
      if (bn >= 2) break;
      let far = true;
      for (let i = 0; i < 2; i++) {
        const pl = w.players[i];
        if (pl && dist2(pl.actor.x, pl.actor.y, p.x, p.y) < 36) far = false;
      }
      if (!far) continue;
      const n = countFigures(w, p.x, p.y, FIGURES_NEAR, false);
      if (n > bn) {
        bn = n;
        best = p;
      }
    }
    return best;
  },
});

// ── fk_firnschleicher: camouflage, warmth gives it away ──────────────────────
// s0 = the double leap has already turned to its second victim · s1 = next look for warmth

const STEALTH_LIFT = 'stealth' as const;
/** Something burning close by: bowls, camp fires, fire fields, burning bodies. */
function warmthNear(w: World, e: Actor, r: number): boolean {
  if (warmAt(w, e.x, e.y, r) || (e.statusMask & BURN_BIT) !== 0 || inTaggedZone(w, e.x, e.y, 'fire_field')) return true;
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (z.active && z.tags.includes('fire_field') && dist2(z.x, z.y, e.x, e.y) <= (r + z.radius) * (r + z.radius)) return true;
  }
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a.alive && (a.statusMask & BURN_BIT) !== 0 && dist2(a.x, a.y, e.x, e.y) <= r * r) return true;
  }
  return false;
}
function reveal(w: World, e: Actor, seconds: number): void {
  const b = brainOf(e.ai);
  if (b) b.n[2] = Math.max(b.n[2], w.time + seconds); // the assassin archetype hides again from then on
  if ((e.cc & CC.Stealth) === 0) return;
  removeStatusId(w, e, STEALTH_LIFT);
  w.vfx('fk_stalker_reveal', e.x, e.y, e.facing, e.radius * 2, e.id);
}
const stalkerBase = wrap('assassin', (c) => {
  // hidden and waiting for the leap: lie down in the nearest drift
  const w = c.w;
  const e = c.e;
  if ((e.cc & CC.Stealth) === 0 || c.p('hideInDrifts', 1) <= 0 || !c.target || c.dist < 5) return false;
  const leap = attackOf(c.def, 'leap');
  if (!leap || c.ai.cds[c.def.attacks.indexOf(leap)] <= 0.3) return false;
  const props = w.layout.props;
  let bx = 0;
  let by = 0;
  let bd = 64;
  for (let i = 0; i < props.length; i++) {
    if (props[i].def !== 'fk_snow_drift') continue;
    const d = dist2(props[i].x, props[i].y, e.x, e.y);
    if (d >= bd || dist2(props[i].x, props[i].y, c.target.x, c.target.y) < 20) continue;
    bd = d;
    bx = props[i].x;
    by = props[i].y;
  }
  if (bd >= 64) return false;
  const b = aiBegin(c);
  if (!b || !replan(c, b)) return true;
  if (bd < 0.5) hold(c, b);
  else if (clearPath(w, e.x, e.y, bx, by, e.radius, false)) steerTo(c, bx, by);
  else return false;
  commit(c, b);
  return true;
});
const stalker: AiArchetypeImpl = {
  ...stalkerBase,
  pickTarget(c) {
    // the one who freezes harder smells of an easy meal
    if (c.p('targetColder', 1) > 0 && fkRoom(c.w).hasCold) {
      const t = colderPlayer(c.w);
      if (t && t.player && (t.cc & CC.Stealth) === 0 && coldOf(c.w, t.player.index) > 10) return t;
    }
    return stalkerBase.pickTarget ? stalkerBase.pickTarget(c) : undefined;
  },
};
registerEnemyScript('fk_firnschleicher', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = stalker;
  },
  tick(w, e) {
    const ai = e.ai;
    if (!ai || !e.enemyDef) return;
    if (w.time >= e.s1) {
      e.s1 = w.time + 0.2;
      if (warmthNear(w, e, aiParam(e.enemyDef, 'revealRadius', 5))) reveal(w, e, 0.5);
    }
    if (runningPattern(e) !== 'leap') {
      e.s0 = 0;
      return;
    }
    if (ai.state === AI_WINDUP) reveal(w, e, aiParam(e.enemyDef, 'restealthDelay', 3)); // the leap itself breaks cover
    // the second leap of the double leap goes for the partner
    if (ai.state !== AI_RECOVER || e.s0 > 0 || ap(e.enemyDef.attacks[ai.atkIdx], 'chainOtherTarget', 0) <= 0) return;
    e.s0 = 1;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p || !p.up || p.actor.id === ai.targetId || !p.actor.targetable) continue;
      ai.targetId = p.actor.id;
      ai.retargetT = Math.max(ai.retargetT, ai.atkT + 0.3);
      break;
    }
  },
  onDamaged(w, e) {
    reveal(w, e, aiParam(e.enemyDef, 'revealOnHit', 2.5));
  },
});

// ── fk_gletscherhauer: breaks the ice, slides out defenceless ────────────────
// s0 = 1 while the charge runs

const OPEN: StatMod[] = [{ stat: 'damageTaken', op: 'add', value: 0.25 }];
registerEnemyScript('fk_gletscherhauer', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.turnMul = aiParam(e.enemyDef, 'turnRate', 103) * DEG / ENGINE_TURN;
  },
  tick(w, e) {
    const ai = e.ai;
    if (!ai || !e.enemyDef) return;
    if (runningPattern(e) !== 'charge') {
      e.s0 = 0;
      return;
    }
    const atk = e.enemyDef.attacks[ai.atkIdx];
    if (ai.state === AI_ACTIVE) {
      e.s0 = 1;
      if (ap(atk, 'breaksIce', 0) > 0) breakIceAt(w, e.x + Math.cos(ai.aimDir) * 0.6, e.y + Math.sin(ai.aimDir) * 0.6, e.radius + 0.3);
    } else if (ai.state === AI_RECOVER && e.s0 > 0) {
      e.s0 = 0;
      const t = ap(atk, 'exposed', 2);
      OPEN[0].value = ap(atk, 'exposedDamageTaken', 0.25);
      addBuff(e, 'fk_wehrlos', 'Wehrlos', 'crack:frost', OPEN, t, 1, 1, true);
      const b = brainOf(ai);
      if (b) b.exposedUntil = Math.max(b.exposedUntil, w.time + t);
      w.emit({ t: 'float', text: 'Wehrlos!', x: e.x, y: e.y - 1, style: 'good' });
    }
  },
});

// ── fk_kaeltelicht: puts out the bowls first ─────────────────────────────────

const coldlight = wrap('support', (c) => {
  const w = c.w;
  const e = c.e;
  const t = c.target;
  if (!t) return false;
  // too close: get away before anything else but the pulse
  const keep = c.p('keepFromPlayers', 8);
  const atk = attackOf(c.def, 'fk_douse_brazier');
  const idx = atk ? c.def.attacks.indexOf(atk) : -1;
  const slot = idx >= 0 && c.ai.cds[idx] <= 1 ? litBrazierNear(w, e.x, e.y, c.p('seekBrazierRange', 12)) : -1;
  if (slot < 0 && c.dist > keep * 0.5) return false;
  const b = aiBegin(c);
  if (!b || !replan(c, b)) return true;
  if (slot >= 0) {
    if (attackUsable(c, idx) ? pickAttack(c, isDouse) : pickAttack(c)) {
      hold(c, b);
      return true;
    }
    const it = fkRoom(w).braziers[slot];
    if (it && dist2(it.x, it.y, e.x, e.y) > (ap(atk, 'radius', 6) - 1.5) * (ap(atk, 'radius', 6) - 1.5)) steerTo(c, it.x, it.y);
    else if (c.dist < keep * 0.5) steerAway(c, t.x, t.y, c.p('fleeSpeedMul', 1.2));
    commit(c, b);
    return true;
  }
  if (pickAttack(c)) {
    hold(c, b);
    return true;
  }
  if (!steerAway(c, t.x, t.y, c.p('fleeSpeedMul', 1.2))) steerOrbit(c, keep, 1);
  commit(c, b);
  return true;
});
const isDouse = (atk: { pattern: string }): boolean => atk.pattern === 'fk_douse_brazier';
registerEnemyScript('fk_kaeltelicht', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = coldlight;
  },
});
