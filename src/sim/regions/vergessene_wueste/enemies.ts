/**
 * Behaviour of the desert's regular enemies beyond their library archetypes (docs/regions/vergessene_wueste.md,
 * section e). One script per EnemyDef; numbers come from EnemyDef.ai.params. State: Actor.s0 … s3.
 */
import { STATUS_IDS } from '../../../shared/ids';
import { aiBegin, brainOf, commit, replan } from '../../ai/brain';
import '../../ai';
import { hold } from '../../ai/archetypes/basic';
import { clearPath } from '../../ai/nav';
import { attackUsable, findAttack, pickAttack, registerPatternCondition, startAttack } from '../../ai/select';
import { steerTo } from '../../ai/steer';
import { countAdds } from '../../ai/patterns/lib';
import { addBuff } from '../../combat/buffs';
import { killActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { CC, type Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { AI_ACTIVE, AI_IDLE, AI_WINDUP, getAiArchetype } from '../../enemies/ai';
import { registerEnemyScript } from '../../enemies/scripts';
import type { AiArchetypeImpl, AiCtx } from '../../enemies/types';
import { stunBoss } from '../versunkenes_reich/util';
import { adoptZones, inQuicksand } from './ground';
import { dist2, mod, param } from './util';

const bit = (id: (typeof STATUS_IDS)[number]): number => 1 << STATUS_IDS.indexOf(id);
const CHILL_BITS = bit('chill') | bit('freeze');
const DRAG = [STATUS_IDS.indexOf('slow'), STATUS_IDS.indexOf('chill'), STATUS_IDS.indexOf('sanded')];

/** Wrap a library archetype: `think` runs first and returns true when it has decided the tick itself. */
export function wrap(base: string, think: (c: AiCtx) => boolean): AiArchetypeImpl {
  const lib = getAiArchetype(base);
  if (!lib) throw new Error(`[vergessene_wueste] archetype "${base}" is not registered yet`);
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

/** Break the running attack off: half its cooldown is gone, the caster reels. */
function breakCast(w: World, e: Actor, seconds: number): void {
  const ai = e.ai;
  if (!ai || !e.enemyDef || ai.atkIdx < 0) return;
  const idx = ai.atkIdx;
  stunBoss(w, e, seconds);
  ai.cds[idx] = e.enemyDef.attacks[idx].cooldown / 2;
  w.vfx('weak_hit', e.x, e.y, e.facing, e.radius, e.id);
  w.emit({ t: 'float', text: 'Unterbrochen!', x: e.x, y: e.y, style: 'good' });
}
/** Share of the maximum life a single hit must take to break an interruptible cast. */
const BREAK_SHARE = 0.04;
function castOf(e: Actor): boolean {
  return !!e.ai && e.ai.state === AI_WINDUP && param(e, 'interruptible') > 0;
}

/**
 * Clockwork runs down: after `after` attacks (EnemyAttackDef.params of the listed vw_rewind attack) the next action
 * is the rewinding. Actor.s0 = attacks started when the spring was wound up last. True = it has started.
 */
export function windUp(c: AiCtx): boolean {
  const b = brainOf(c.ai);
  if (!b || c.ai.state !== AI_IDLE || !c.target) return false;
  const attacks = c.def.attacks;
  let idx = -1;
  for (let i = 0; i < attacks.length; i++) {
    if (attacks[i].pattern !== 'vw_rewind') continue;
    const ph = 'phases' in c.def && c.ai.phase >= 0 ? c.def.phases[c.ai.phase] : null;
    if (!ph || ph.attacks.includes(attacks[i].id)) idx = i;
  }
  if (idx < 0 || b.attacks - c.e.s0 < (attacks[idx].params.after ?? 3)) return false;
  c.ai.gcd = 0;
  if (!startAttack(c, idx)) return false;
  c.e.s0 = b.attacks;
  return true;
}

// ── vw_buchkaefer ────────────────────────────────────────────────────────────

registerEnemyScript('vw_buchkaefer', { onDeath: noSpoils });

// ── vw_sandlaeufer: slows stick to him, quicksand swallows his landing ───────

/** Damage taken while he is stuck. */
const STUCK_TAKEN = 0.25;
registerEnemyScript('vw_sandlaeufer', {
  // s0 = 1 while a leap is in the air
  tick(w, e, dt) {
    const longer = 1 - 1 / Math.max(1, param(e, 'slowDurationMul', 1.5));
    for (let i = 0; i < DRAG.length; i++) if ((e.statusMask & (1 << DRAG[i])) !== 0) e.st[DRAG[i]].t += dt * longer;
    const ai = e.ai;
    if (!ai || !e.enemyDef) return;
    const atk = ai.atkIdx >= 0 ? e.enemyDef.attacks[ai.atkIdx] : null;
    const air = ai.state === AI_ACTIVE && !!atk && atk.pattern === 'leap';
    if (!air && e.s0 > 0 && atk && atk.params.quicksandStuck > 0 && inQuicksand(w, e.x, e.y)) {
      const t = atk.params.quicksandStuck;
      stunBoss(w, e, t);
      addBuff(e, 'vw_steckt_fest', 'Steckt fest', 'grab:gold', mod('damageTaken', 'more', STUCK_TAKEN), t, 1, 1, true);
      w.vfx('burst_sand', e.x, e.y, 0, 1.4, e.id);
      w.emit({ t: 'float', text: 'Steckt fest!', x: e.x, y: e.y, style: 'good' });
    }
    e.s0 = air ? 1 : 0;
  },
});

// ── vw_stundenwaechter: runs down after three attacks ────────────────────────

registerEnemyScript('vw_stundenwaechter', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = wrap('guardian', windUp);
  },
});

// ── vw_glasschuetze: shoots through lenses, helpless in melee ────────────────

const archer = wrap('kiter', (c) => {
  const t = c.target;
  const b = brainOf(c.ai);
  if (!t || !b || c.ai.state !== AI_IDLE || c.dist < c.p('min', 4)) return false;
  // look for a spot behind a lens twice a second (b.n[0..1] = spot, b.n[2] = next search, b.n[3] = found)
  if (c.w.time >= b.n[2]) {
    b.n[2] = c.w.time + 0.5;
    b.n[3] = 0;
    let bd = 81;
    for (let i = 0; i < c.w.props.length; i++) {
      const p = c.w.props[i];
      if (!p.active || p.def.id !== 'vw_sunglass_lens') continue;
      const d = Math.sqrt(dist2(p.x, p.y, t.x, t.y));
      if (d < 2 || d > 9) continue;
      const gx = p.x + ((p.x - t.x) / d) * 3.5;
      const gy = p.y + ((p.y - t.y) / d) * 3.5;
      const own = dist2(gx, gy, c.e.x, c.e.y);
      if (own >= bd || !clearPath(c.w, c.e.x, c.e.y, gx, gy, c.e.radius, false)) continue;
      bd = own;
      b.n[0] = gx;
      b.n[1] = gy;
      b.n[3] = 1;
    }
  }
  if (b.n[3] <= 0 || dist2(b.n[0], b.n[1], c.e.x, c.e.y) < 0.3) return false;
  if (!aiBegin(c) || !replan(c, b)) return true;
  if (pickAttack(c)) hold(c, b);
  else {
    steerTo(c, b.n[0], b.n[1]);
    commit(c, b);
  }
  return true;
});
registerEnemyScript('vw_glasschuetze', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = archer;
  },
  onDamaged(w, e, _src, _amount, hf) {
    const ai = e.ai;
    if (!ai || !e.enemyDef || (hf & HF.Melee) === 0 || param(e, 'interruptOnMeleeHit') <= 0) return;
    if (ai.state !== AI_WINDUP && ai.state !== AI_ACTIVE) return;
    if (e.enemyDef.attacks[ai.atkIdx]?.pattern === 'vw_glass_beam') breakCast(w, e, 1);
  },
});

// ── vw_sandschreiber: his casts can be broken ────────────────────────────────

registerPatternCondition('vw_strike_boon', (c) => {
  const p = c.target ? c.target.player : null;
  if (!p || p.struckBoon !== '') return false;
  if (c.e.miniboss || c.e.boss) return true;
  for (const id in p.boons) if (p.boons[id] > 0) return true;
  return false;
});
registerEnemyScript('vw_sandschreiber', {
  tick(w, e) {
    if (castOf(e) && (e.cc & (CC.Stun | CC.Silence | CC.Freeze)) !== 0) breakCast(w, e, 0.6);
  },
  onDamaged(w, e, _src, amount) {
    if (castOf(e) && amount >= e.maxHp * BREAK_SHARE) breakCast(w, e, 0.8);
  },
});

// ── vw_urnenhueterin ─────────────────────────────────────────────────────────

registerPatternCondition('vw_urn_throw', (c, atk) => countAdds(c.w, c.e.id) < (atk.params.cap ?? 9));

// ── vw_truggestalt: mirages dissolve at the first touch ──────────────────────

function dissolve(w: World, e: Actor): void {
  w.vfx('teleport_arcane_mirage', e.x, e.y, 0, 1);
  e.passive = true;
  killActor(w, e, null);
}
registerEnemyScript('vw_truggestalt', {
  tick(w, e, dt) {
    if (e.s3 <= 0) return;
    e.s2 -= dt;
    if (e.s2 <= 0 || !w.getAlive(e.spawnedBy)) dissolve(w, e);
  },
  onDamaged(w, e) {
    if (e.s3 <= 0 || !e.alive) return;
    e.s3--;
    if (e.s3 <= 0) {
      e.s3 = 1; // stays marked as a mirage while it dies
      dissolve(w, e);
    }
  },
  onDeath(w, e) {
    if (e.s3 > 0) return;
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (a.alive && a.s3 > 0 && a.spawnedBy === e.id) dissolve(w, a);
    }
  },
});

// ── vw_duenenbrecher: frost keeps him above ground ───────────────────────────

registerEnemyScript('vw_duenenbrecher', {
  // s0 = seconds the frozen sand still holds
  tick(w, e, dt) {
    adoptZones(w);
    const ai = e.ai;
    if (!ai || !e.enemyDef) return;
    if ((e.statusMask & CHILL_BITS) !== 0) {
      if (e.s0 <= 0) w.emit({ t: 'float', text: 'Sand erstarrt!', x: e.x, y: e.y, style: 'good' });
      e.s0 = param(e, 'frostLock', 4);
    } else if (e.s0 > 0) e.s0 -= dt;
    if (e.s0 <= 0) return;
    for (let i = 0; i < e.enemyDef.attacks.length; i++) if (e.enemyDef.attacks[i].pattern === 'vw_burrow_strike') ai.cds[i] = Math.max(ai.cds[i], e.s0);
  },
});

// ── vw_namenloser: hides his allies before he fights himself ─────────────────

const nameless = wrap('support', (c) => {
  const b = brainOf(c.ai);
  if (!b || !b.aggro || c.ai.state !== AI_IDLE || c.ai.gcd > 0 || b.staggerUntil > c.w.time || !c.target) return false;
  const idx = findAttack(c, 'vw_forget_ally');
  if (idx < 0 || !attackUsable(c, idx)) return false;
  return startAttack(c, idx);
});
registerEnemyScript('vw_namenloser', {
  onSpawn(_w, e) {
    if (e.ai) e.ai.arch = nameless;
  },
});
