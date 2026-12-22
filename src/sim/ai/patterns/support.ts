/**
 * Attack patterns, part 6 — allies and self: summon, heal_allies, buff_allies, shield_allies, tether, enrage.
 * Param tables: docs/ENEMY_GUIDE.md.
 */
import { DB } from '../../../data/registry';
import type { EnemyAttackDef, StatMod } from '../../../data/types';
import { STATUS_IDS, type StatusId } from '../../../shared/ids';
import { EntFlag } from '../../api';
import { addBuff, removeBuff } from '../../combat/buffs';
import { addShield, healActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyStatus, cleanse } from '../../combat/status';
import { hasLos } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Delayed } from '../../core/entities';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import { spawnEnemy } from '../../enemies/spawn';
import type { AiCtx, AttackCtx } from '../../enemies/types';
import { brainOf } from '../brain';
import { registerPatternCondition } from '../select';
import { P, addSpot, countAdds, pp, spot, teleExtra, telesEnd } from './lib';

const scratch: Actor[] = [];

/** Living allies of an enemy within `radius` (optionally including itself). Writes `scratch`. */
function allies(w: World, e: Actor, radius: number, includeSelf: boolean): number {
  const n = w.hash.query(e.x, e.y, radius, TEAM_ENEMY, scratch);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (!a.enemyDef || a.passive || (a === e && !includeSelf)) continue;
    scratch[k++] = a;
  }
  scratch.length = k;
  return k;
}

// ── summon ───────────────────────────────────────────────────────────────────────────────────────────────────

function summonCap(p: Record<string, number>): number {
  return p.cap ?? p.max ?? p.maxAlive ?? 4;
}
registerPatternCondition('summon', (c: AiCtx, atk: EnemyAttackDef) => !!DB.enemies.find(atk.summon) && countAdds(c.w, c.e.id) < summonCap(atk.params));

/** Calls adds (EnemyAttackDef.summon = EnemyDef id) around the caster; never more than `cap` alive at once. */
registerAttackPattern('summon', {
  begin(c) {
    const e = c.e;
    teleExtra(c, { k: 'circle', r: P(c, 'spawnRadius', 2.5) + 0.5 }, e.x, e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    telesEnd(c);
    const w = c.w;
    const e = c.e;
    const id = c.atk.summon;
    if (!id || !DB.enemies.find(id)) return;
    const cap = pp(c, 'cap', 'max', P(c, 'maxAlive', 4));
    const count = Math.max(1, Math.round(P(c, 'count', 2)));
    const radius = P(c, 'spawnRadius', 2.5) + e.radius;
    const diff = DB.difficulties.find(w.difficultyId);
    const level = Math.max(1, e.level - (diff ? diff.enemyLevelBonus : 0));
    let alive = countAdds(w, e.id);
    const base = w.rng.ai.next() * Math.PI * 2;
    for (let i = 0; i < count && alive < cap; i++) {
      const a = base + (i / count) * Math.PI * 2;
      addSpot(w, e.x, e.y, a, radius);
      const add = spawnEnemy(w, id, spot.x, spot.y, {
        level,
        spawnedBy: e.id,
        spawnDelay: P(c, 'spawnDelay', 0.6),
        how: 'summon',
        hpMul: P(c, 'hpMul', 1),
        dmgMul: P(c, 'dmgMul', 1),
      });
      if (!add) break;
      // summoned adds are not worth experience (no farming a summoner)
      add.xp = 0;
      alive++;
    }
    w.vfx(c.atk.vfx ?? `summon_${c.atk.dtype}`, e.x, e.y, 0, radius, e.id);
  },
  end(c) {
    telesEnd(c);
  },
});

// ── heal_allies ──────────────────────────────────────────────────────────────────────────────────────────────

function mostHurt(w: World, e: Actor, radius: number, includeSelf: boolean, below: number): Actor | null {
  const n = allies(w, e, radius, includeSelf);
  let best: Actor | null = null;
  let bf = below;
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    const f = a.hp / a.maxHp;
    if (f < bf || (f === bf && best !== null && a.id < best.id)) {
      bf = f;
      best = a;
    }
  }
  return best;
}
registerPatternCondition('heal_allies', (c, atk) => mostHurt(c.w, c.e, atk.params.radius ?? atk.params.range ?? 8, (atk.params.includeSelf ?? 0) > 0, atk.params.threshold ?? 0.9) !== null);

/** An elite has nine times the hp: a full percentage heal on it would outpace what one player deals. */
const ELITE_HEAL = 0.15;
function healOne(c: AttackCtx, a: Actor): void {
  // fraction of the ally's max hp; wardens and bosses only get a tenth
  const pct = pp(c, 'heal', 'healPct', 0.08) * (a.boss || a.miniboss ? 0.1 : a.elite ? ELITE_HEAL : 1);
  healActor(c.w, c.e, a, a.maxHp * pct, true);
  c.w.vfx(c.atk.vfx ?? 'heal_beam', c.e.x, c.e.y, Math.atan2(a.y - c.e.y, a.x - c.e.x), 1, a.id);
}
function healPulse(c: AttackCtx): void {
  const radius = pp(c, 'radius', 'range', 8);
  const self = P(c, 'includeSelf', 0) > 0;
  const targets = Math.round(P(c, 'targets', 1));
  if (targets === 1) {
    const a = mostHurt(c.w, c.e, radius, self, 1);
    if (a) healOne(c, a);
    return;
  }
  const n = allies(c.w, c.e, radius, self);
  let left = targets > 0 ? targets : n;
  for (let i = 0; i < n && left > 0; i++) {
    if (scratch[i].hp >= scratch[i].maxHp) continue;
    healOne(c, scratch[i]);
    left--;
  }
}

/** Mends the most hurt ally (or `targets` of them); with `duration` as a channel in pulses of `tick`. */
registerAttackPattern('heal_allies', {
  fire(c) {
    healPulse(c);
    c.ai.n[0] = P(c, 'duration', 0);
    c.ai.n[1] = pp(c, 'tick', 'tickInterval', 0.5);
  },
  active(c) {
    const ai = c.ai;
    if (ai.n[0] <= 0) return false;
    ai.n[0] -= c.dt;
    ai.n[1] -= c.dt;
    if (ai.n[1] <= 0) {
      ai.n[1] += Math.max(0.1, pp(c, 'tick', 'tickInterval', 0.5));
      healPulse(c);
    }
    return ai.n[0] > 0;
  },
});

// ── buff_allies / shield_allies ──────────────────────────────────────────────────────────────────────────────

const HASTE = STATUS_IDS.indexOf('haste');
const ENRAGE = STATUS_IDS.indexOf('enrage');
const UNSTOPPABLE = STATUS_IDS.indexOf('unstoppable');
const MIGHT = STATUS_IDS.indexOf('might');

function minAlliesOk(c: AiCtx, atk: EnemyAttackDef): boolean {
  const self = (atk.params.includeSelf ?? 0) > 0;
  return allies(c.w, c.e, atk.params.radius ?? 8, self) >= (atk.params.minAllies ?? 1);
}
registerPatternCondition('buff_allies', minAlliesOk);
registerPatternCondition('shield_allies', minAlliesOk);

/**
 * Applies EnemyAttackDef.status (a buff status such as haste, might, fortify, enrage, regen) to the allies in
 * `radius`. The flag params haste / enrage / unstoppable / might select further statuses; `cleanse` removes
 * debuffs from them.
 */
registerAttackPattern('buff_allies', {
  fire(c) {
    const w = c.w;
    const e = c.e;
    const dur = P(c, 'duration', 6);
    const st = c.atk.status;
    const idx = st ? STATUS_IDS.indexOf(st.id as StatusId) : -1;
    const n = allies(w, e, P(c, 'radius', 8), P(c, 'includeSelf', 0) > 0);
    for (let i = 0; i < n; i++) {
      const a = scratch[i];
      if (idx >= 0) applyStatus(w, a, idx, st?.stacks ?? 1, st?.duration ?? dur, e);
      if (P(c, 'haste', 0) > 0) applyStatus(w, a, HASTE, 1, dur, e);
      if (P(c, 'enrage', 0) > 0) applyStatus(w, a, ENRAGE, 1, dur, e);
      if (P(c, 'might', 0) > 0) applyStatus(w, a, MIGHT, 1, dur, e);
      if (P(c, 'unstoppable', 0) > 0) applyStatus(w, a, UNSTOPPABLE, 1, dur, e);
      if (P(c, 'cleanse', 0) > 0) cleanse(w, a);
      w.vfx(c.atk.vfx ?? 'buff_ally', a.x, a.y, 0, a.radius, a.id);
    }
  },
});

/** Absorb shields worth `shieldPct` of each ally's max hp (wardens and bosses: a tenth). */
registerAttackPattern('shield_allies', {
  fire(c) {
    const w = c.w;
    const e = c.e;
    const pct = pp(c, 'shieldPct', 'shieldPctMaxHp', 0.15);
    const dur = P(c, 'duration', 6);
    const n = allies(w, e, P(c, 'radius', 8), P(c, 'includeSelf', 0) > 0);
    let left = Math.round(pp(c, 'maxTargets', 'count', 0));
    if (left <= 0) left = n;
    for (let i = 0; i < n && left > 0; i++) {
      const a = scratch[i];
      addShield(w, e, a, a.maxHp * pct * (a.boss || a.miniboss ? 0.1 : 1), dur);
      w.vfx(c.atk.vfx ?? 'shield_ally', a.x, a.y, 0, a.radius, a.id);
      left--;
    }
  },
});

// ── tether ───────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Binds the target: while it stays within `breakRange` of the caster (and in sight) it takes the attack's damage
 * and status every `tick`. Leaving the marked circle or breaking the line of sight tears the tether.
 */
registerAttackPattern('tether', {
  begin(c) {
    const e = c.e;
    enemyTelegraph(c, { k: 'circle', r: pp(c, 'breakRange', 'range', c.atk.range[1] + 3) }, e.x, e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    const e = c.e;
    const ai = c.ai;
    ai.n[0] = P(c, 'duration', 5);
    ai.n[1] = Math.max(0.2, P(c, 'tick', 0.5));
    ai.n[2] = c.target ? c.target.id : 0;
    // the danger area stays marked while the tether holds
    teleExtra(c, { k: 'circle', r: pp(c, 'breakRange', 'range', c.atk.range[1] + 3) }, e.x, e.y, 0, ai.n[0], true);
  },
  active(c) {
    const e = c.e;
    const ai = c.ai;
    const w = c.w;
    const t = w.getAlive(ai.n[2]);
    const range = pp(c, 'breakRange', 'range', c.atk.range[1] + 3);
    if (!t || !t.targetable || t.downed) {
      telesEnd(c);
      return false;
    }
    const dx = t.x - e.x;
    const dy = t.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d - t.radius > range || !hasLos(w, e.x, e.y, t.x, t.y)) {
      w.vfx('tether_break', t.x, t.y, 0, 1, t.id);
      telesEnd(c);
      return false;
    }
    e.facing = Math.atan2(dy, dx);
    ai.n[0] -= c.dt;
    ai.n[1] -= c.dt;
    if (ai.n[1] <= 0) {
      ai.n[1] += Math.max(0.2, P(c, 'tick', 0.5));
      enemyStrike(c, t, 1, HF.Spell | HF.Dot);
      if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: c.atk.vfx ?? `tether_${c.atk.dtype}`, x: e.x, y: e.y, x2: t.x, y2: t.y, ent: e.id, dur: 0.5 });
    }
    if (ai.n[0] <= 0) {
      telesEnd(c);
      return false;
    }
    return true;
  },
  end(c) {
    telesEnd(c);
  },
});

// ── enrage ───────────────────────────────────────────────────────────────────────────────────────────────────

const enrageStats = new Map<EnemyAttackDef, StatMod[]>();
export const ENRAGE_BUFF = 'enrage_pattern';

registerPatternCondition('enrage', (c) => {
  const b = brainOf(c.ai);
  return !b || !b.enraged;
});

function enrageEnd(w: World, d: Delayed): void {
  const e = w.getAlive(d.srcId);
  if (!e || !e.ai) return;
  const b = brainOf(e.ai);
  if (b) {
    b.enraged = false;
    b.cdRate = 1;
  }
  removeBuff(e, ENRAGE_BUFF);
  e.flags &= ~EntFlag.Enraged;
}

/** Enrage an enemy: damage / speed multipliers and a faster attack pace; `duration` 0 = until death. */
export function applyEnrage(w: World, e: Actor, stats: readonly StatMod[], cdMul: number, duration: number, name = 'Raserei'): void {
  const b = e.ai ? brainOf(e.ai) : null;
  addBuff(e, ENRAGE_BUFF, name, 'rage', stats, duration, 1);
  if (b) {
    b.enraged = true;
    b.cdRate = cdMul > 0 ? 1 / cdMul : 1;
  }
  e.flags |= EntFlag.Enraged;
  if (duration > 0) w.schedule(duration, enrageEnd).srcId = e.id;
}

registerAttackPattern('enrage', {
  fire(c) {
    const e = c.e;
    let stats = enrageStats.get(c.atk);
    if (!stats) {
      stats = [];
      const dmg = P(c, 'dmgMul', 1.5);
      const spd = P(c, 'speedMul', 1.3);
      if (dmg !== 1) stats.push({ stat: 'power', op: 'more', value: dmg - 1 });
      if (spd !== 1) stats.push({ stat: 'moveSpeed', op: 'more', value: spd - 1 });
      enrageStats.set(c.atk, stats);
    }
    applyEnrage(c.w, e, stats, pp(c, 'cdMul', 'cooldownMul', 0.7), P(c, 'duration', 0), c.atk.name);
    c.w.vfx(c.atk.vfx ?? 'enrage_burst', e.x, e.y, 0, e.radius * 2, e.id);
  },
});
