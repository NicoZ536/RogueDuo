/**
 * Boss framework on top of the generic phase machine in enemies/boss.ts (hp thresholds, bossPhase / music /
 * announce events, invulnerable transition, per-phase attack sets and multipliers, RunState.boss):
 *
 *   - transition handling: a running attack is cancelled when a phase starts, the boss holds still and does not
 *     attack for the transition time, `firstDelay` cooldowns of the new phase's attacks are armed
 *   - enrage timer (BossDef.enrageAfter): announced 15 s ahead; uses the boss's own 'enrage' attack (weight 0)
 *     for the numbers and the name when it has one
 *   - mechanic helpers: parameters (BossPhaseDef.mechanicParams → parameter carrier attack → default), per-boss
 *     mechanic state, the 'special' bar of RunState.boss
 *
 * Parameter carrier: a BossDef attack with `pattern === <mechanic id>` and `weight: 0`. It is never selected by
 * the attack AI; its params / dmg / dtype / status / summon / zone / windup / name / vfx belong to the mechanic.
 */
import { ANIM_IDS, type BossDef, type EnemyAttackDef, type StatMod } from '../../data/types';
import { brainOf } from '../ai/brain';
import { resolvedParams } from '../ai/patterns/lib';
import { applyEnrage } from '../ai/patterns/support';
import type { Actor } from '../core/entities';
import type { World } from '../core/world';
import { aiAttackAllowed, aiCancelAttack } from '../enemies/ai';
import { registerBossStepHook, type BossMechanicCtx } from '../enemies/boss';

const ANIM_ROAR = ANIM_IDS.indexOf('roar');
export const ENRAGE_WARNING = 15;
const DEFAULT_ENRAGE: StatMod[] = [
  { stat: 'power', op: 'more', value: 0.6 },
  { stat: 'moveSpeed', op: 'more', value: 0.25 },
];

// ── parameters ───────────────────────────────────────────────────────────────────────────────────────────────

const carriers = new Map<BossDef, Map<string, EnemyAttackDef | null>>();
/** The parameter carrier attack of a mechanic (see file header), or null. */
export function mechCarrier(def: BossDef, id: string): EnemyAttackDef | null {
  let m = carriers.get(def);
  if (!m) {
    m = new Map();
    carriers.set(def, m);
  }
  let c = m.get(id);
  if (c === undefined) {
    c = def.attacks.find((a) => a.pattern === id) ?? null;
    m.set(id, c);
  }
  return c;
}

/** Numeric parameter of a mechanic: BossPhaseDef.mechanicParams, then the carrier attack, then the default. */
export function mp(c: BossMechanicCtx, id: string, name: string, dflt: number): number {
  const ph = c.phase.mechanicParams;
  if (ph) {
    const set = ph[id];
    if (set) {
      const v = set[name];
      if (v !== undefined) return v;
    }
  }
  const car = mechCarrier(c.def, id);
  if (car) {
    const v = resolvedParams(c.w, car, c.phaseIndex)[name];
    if (v !== undefined) return v;
  }
  return dflt;
}

// ── per-boss mechanic state ──────────────────────────────────────────────────────────────────────────────────

/** Scratch state of one mechanic on one boss. Plain numbers so that mechanics do not allocate per tick. */
export class MechState {
  bossId = 0;
  /** Mechanic specific step (0 = idle). */
  step = 0;
  t = 0;
  t2 = 0;
  readonly n = new Float64Array(8);
  readonly ids = new Int32Array(8);
  readonly pts = new Float64Array(16);
  statsA: StatMod[] | null = null;
  statsB: StatMod[] | null = null;

  reset(boss: Actor): void {
    this.bossId = boss.id;
    this.step = 0;
    this.t = 0;
    this.t2 = 0;
    this.n.fill(0);
    this.ids.fill(0);
    this.pts.fill(0);
  }
}

const mechStates = new WeakMap<Actor, Map<string, MechState>>();
/** State of mechanic `id` on this boss (created on first use, reset when the pooled actor is reused). */
export function mechState(boss: Actor, id: string): MechState {
  let m = mechStates.get(boss);
  if (!m) {
    m = new Map();
    mechStates.set(boss, m);
  }
  let s = m.get(id);
  if (!s) {
    s = new MechState();
    m.set(id, s);
  }
  if (s.bossId !== boss.id) s.reset(boss);
  return s;
}

/** Set the special bar of the boss frame (0..1, or -1 to hide). Quantised so that RunState.rev does not spin. */
export function setBossSpecial(w: World, value: number, label?: string): void {
  const bar = w.run.boss;
  if (!bar) return;
  const q = value < 0 ? -1 : Math.round(Math.min(1, value) * 40) / 40;
  if (bar.special === q && bar.specialLabel === label) return;
  bar.special = q;
  bar.specialLabel = label;
  w.run.rev++;
}

// ── transition + enrage ──────────────────────────────────────────────────────────────────────────────────────

class FightState {
  bossId = 0;
  fightT = 0;
  warned = false;
  enraged = false;
}
const fights = new WeakMap<Actor, FightState>();
function fight(boss: Actor): FightState {
  let f = fights.get(boss);
  if (!f) {
    f = new FightState();
    fights.set(boss, f);
  }
  if (f.bossId !== boss.id) {
    f.bossId = boss.id;
    f.fightT = 0;
    f.warned = false;
    f.enraged = false;
  }
  return f;
}

/** Seconds the boss has been fighting (counts while it has a target). */
export function bossFightTime(boss: Actor): number {
  return fight(boss).fightT;
}

const enrageStats = new Map<EnemyAttackDef, StatMod[]>();
/** Enrage a boss now (also used by the timer). */
export function enrageBoss(w: World, boss: Actor, def: BossDef): void {
  const f = fight(boss);
  if (f.enraged) return;
  f.enraged = true;
  const atk = def.attacks.find((a) => a.pattern === 'enrage' && (a.weight ?? 1) <= 0) ?? null;
  let stats = DEFAULT_ENRAGE;
  let cdMul = 0.6;
  if (atk) {
    let s = enrageStats.get(atk);
    if (!s) {
      s = [];
      const dmg = atk.params.dmgMul ?? 1.6;
      const spd = atk.params.speedMul ?? 1.25;
      if (dmg !== 1) s.push({ stat: 'power', op: 'more', value: dmg - 1 });
      if (spd !== 1) s.push({ stat: 'moveSpeed', op: 'more', value: spd - 1 });
      enrageStats.set(atk, s);
    }
    stats = s;
    cdMul = atk.params.cdMul ?? atk.params.cooldownMul ?? 0.6;
  }
  applyEnrage(w, boss, stats, cdMul, 0, atk?.name ?? 'Raserei');
  w.emit({ t: 'announce', text: atk?.name ?? `${def.name} gerät in Raserei!`, sub: atk ? `${def.name} gerät in Raserei!` : undefined, style: 'warning' });
  w.vfx(atk?.vfx ?? 'enrage_burst', boss.x, boss.y, 0, boss.radius * 2, boss.id);
  if (atk?.audio) w.emit({ t: 'sfx', id: atk.audio, x: boss.x, y: boss.y });
}

registerBossStepHook((w, boss, def, phase, entered, dt) => {
  const ai = boss.ai;
  if (!ai) return;
  const f = fight(boss);
  if (entered) {
    const ph = def.phases[phase];
    const hold = ph.onEnter?.duration ?? 0;
    if (phase > 0 || hold > 0) {
      // a new phase interrupts whatever the boss was doing; it gathers itself for the transition time
      aiCancelAttack(w, boss);
      if (ai.gcd < hold + 0.4) ai.gcd = hold + 0.4;
      const b = brainOf(ai);
      if (b && hold > 0 && b.staggerUntil < w.time + hold) b.staggerUntil = w.time + hold;
      if (hold > 0) {
        boss.anim = ANIM_ROAR;
        boss.animSeq = (boss.animSeq + 1) & 0xffff;
        boss.animDur = hold;
        boss.animT = hold;
      }
    }
    // timed attacks of the new phase start counting now
    const attacks = def.attacks;
    for (let i = 0; i < attacks.length && i < ai.cds.length; i++) {
      const atk = attacks[i];
      const fd = atk.params.firstDelay;
      if (fd === undefined || !ph.attacks.includes(atk.id) || !aiAttackAllowed(w, def, ai, atk)) continue;
      if (ai.cds[i] < fd + hold) ai.cds[i] = fd + hold;
    }
  }
  if (ai.targetId !== 0) f.fightT += dt;
  const limit = def.enrageAfter;
  if (limit === undefined || limit <= 0 || f.enraged) return;
  if (!f.warned && f.fightT >= limit - ENRAGE_WARNING) {
    f.warned = true;
    w.emit({ t: 'announce', text: `${def.name} verliert die Geduld …`, style: 'warning' });
  }
  if (f.fightT >= limit) enrageBoss(w, boss, def);
});
