/**
 * Boss support: mechanic script registry (BossPhaseDef.mechanics), generic phase switching by hp thresholds
 * (announce, bossPhase event, invulnerable transition, onEnter effects, speed / damage multipliers, music,
 * arena state) and maintenance of RunState.boss. The 'boss' AI archetype and concrete mechanics are content
 * of the AI agent; everything here is driven by BossDef data.
 */
import { DB, isBossDef } from '../../data/registry';
import type { BossDef, BossPhaseDef, StatMod } from '../../data/types';
import { addBuff } from '../combat/buffs';
import { runEffects } from '../combat/effects';
import type { Actor } from '../core/entities';
import type { World } from '../core/world';

export interface BossMechanicCtx {
  w: World;
  boss: Actor;
  def: BossDef;
  phase: BossPhaseDef;
  phaseIndex: number;
  dt: number;
}
export interface BossMechanicImpl {
  /** The phase using this mechanic started. */
  onEnter?(c: BossMechanicCtx): void;
  /** Every tick while the phase is active. */
  tick?(c: BossMechanicCtx): void;
  /** The phase ended or the boss died. */
  onLeave?(c: BossMechanicCtx): void;
}

const mechanics = new Map<string, BossMechanicImpl>();
export function registerBossMechanic(id: string, impl: BossMechanicImpl): void {
  mechanics.set(id, impl);
}
export function getBossMechanic(id: string): BossMechanicImpl | undefined {
  return mechanics.get(id);
}

/** Hook for phase-entry scripts (BossPhaseDef.onEnter.script). */
export type BossPhaseScript = (c: BossMechanicCtx) => void;
const phaseScripts = new Map<string, BossPhaseScript>();
export function registerBossPhaseScript(id: string, fn: BossPhaseScript): void {
  phaseScripts.set(id, fn);
}
export function getBossPhaseScript(id: string): BossPhaseScript | undefined {
  return phaseScripts.get(id);
}

/**
 * Extension point for the boss framework (src/sim/bosses): called once per tick for the active boss after phase
 * handling and mechanic ticks. `entered` is true on the tick a new phase started.
 */
export type BossStepHook = (w: World, boss: Actor, def: BossDef, phaseIndex: number, entered: boolean, dt: number) => void;
const stepHooks: BossStepHook[] = [];
export function registerBossStepHook(fn: BossStepHook): void {
  if (!stepHooks.includes(fn)) stepHooks.push(fn);
}

const ctx: BossMechanicCtx = { w: null as unknown as World, boss: null as unknown as Actor, def: null as unknown as BossDef, phase: null as unknown as BossPhaseDef, phaseIndex: 0, dt: 0 };
const phaseStatCache = new Map<BossPhaseDef, StatMod[]>();

function phaseStats(ph: BossPhaseDef): StatMod[] {
  let s = phaseStatCache.get(ph);
  if (!s) {
    s = [];
    if (ph.dmgMul !== undefined && ph.dmgMul !== 1) s.push({ stat: 'power', op: 'more', value: ph.dmgMul - 1 });
    if (ph.speedMul !== undefined && ph.speedMul !== 1) s.push({ stat: 'moveSpeed', op: 'more', value: ph.speedMul - 1 });
    phaseStatCache.set(ph, s);
  }
  return s;
}

function runMechanics(w: World, boss: Actor, def: BossDef, index: number, which: 'onEnter' | 'tick' | 'onLeave', dt: number): void {
  const ph = def.phases[index];
  if (!ph || !ph.mechanics) return;
  ctx.w = w;
  ctx.boss = boss;
  ctx.def = def;
  ctx.phase = ph;
  ctx.phaseIndex = index;
  ctx.dt = dt;
  for (const id of ph.mechanics) {
    const impl = mechanics.get(id);
    if (impl && impl[which]) (impl[which] as (c: BossMechanicCtx) => void)(ctx);
  }
}

function setBossBar(w: World, boss: Actor, def: BossDef, phase: number): void {
  const ph = def.phases[phase];
  w.run.boss = {
    ent: boss.id,
    def: def.id,
    name: def.name,
    title: def.title,
    phase,
    phaseCount: def.phases.length,
    phaseName: ph ? ph.name : '',
    special: -1,
  };
  w.run.rev++;
}

/** Active boss actor (alive enemy with a BossDef), or null. */
export function findBoss(w: World): Actor | null {
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a.alive && a.enemyDef && (a.boss || a.miniboss) && isBossDef(a.enemyDef)) return a;
  }
  return null;
}

/** Per-tick boss upkeep: phase transitions, mechanics, RunState.boss. */
export function stepBosses(w: World, dt: number): void {
  const bar = w.run.boss;
  let boss: Actor | null = bar ? w.getAlive(bar.ent) : null;
  if (!boss) {
    if (bar) {
      // boss gone: leave mechanics of its last phase
      const def = DB.enemies.find(bar.def);
      const dead = w.getActor(bar.ent);
      if (def && isBossDef(def) && dead) runMechanics(w, dead, def, bar.phase, 'onLeave', dt);
      w.run.boss = null;
      w.run.rev++;
    }
    if (w.enemiesAlive === 0) return;
    boss = findBoss(w);
    if (!boss) return;
  }
  const def = boss.enemyDef as BossDef;
  const ai = boss.ai;
  if (!ai || !isBossDef(def) || ai.spawnT > 0) return;
  const frac = boss.hp / boss.maxHp;
  let phase = 0;
  for (let i = 0; i < def.phases.length; i++) if (frac <= def.phases[i].hpBelow) phase = i;
  if (phase < ai.phase) phase = ai.phase; // phases never go back (heals)
  // one phase after the other: the next one starts when the entrance of the current one is over
  if (ai.phase >= 0 && phase > ai.phase) phase = boss.invulnT > 0 ? ai.phase : ai.phase + 1;
  const prevPhase = ai.phase;
  if (phase !== ai.phase) {
    const prev = ai.phase;
    if (prev >= 0) runMechanics(w, boss, def, prev, 'onLeave', dt);
    ai.phase = phase;
    if (prev < 0) ai.fightSince = w.time;
    const ph = def.phases[phase];
    setBossBar(w, boss, def, phase);
    addBuff(boss, 'boss_phase', ph.name, 'power', phaseStats(ph), 0, 1);
    w.emit({ t: 'bossPhase', boss: boss.id, phase, name: ph.name, music: ph.music });
    if (ph.music) w.emit({ t: 'music', id: ph.music });
    if (ph.arenaState) w.emit({ t: 'env', change: ph.arenaState, hold: 'arena' });
    const en = ph.onEnter;
    if (en) {
      if (en.announce) w.emit({ t: 'announce', text: en.announce, style: 'phase' });
      if (en.duration && en.duration > boss.invulnT) boss.invulnT = en.duration;
      if (en.cutscene && prev >= 0) w.emit({ t: 'cutscene', id: en.cutscene });
      if (en.effects) runEffects(w, en.effects, boss, null, boss.x, boss.y);
      if (en.script) {
        const fn = phaseScripts.get(en.script);
        if (fn) {
          ctx.w = w;
          ctx.boss = boss;
          ctx.def = def;
          ctx.phase = ph;
          ctx.phaseIndex = phase;
          ctx.dt = dt;
          fn(ctx);
        }
      }
    }
    runMechanics(w, boss, def, phase, 'onEnter', dt);
  } else if (!w.run.boss) setBossBar(w, boss, def, phase);
  const next = def.phases[phase + 1];
  boss.hpFloor = next && next.hpBelow > 0 ? next.hpBelow * boss.maxHp * 0.9999 : 0;
  const entered = phase !== prevPhase;
  runMechanics(w, boss, def, phase, 'tick', dt);
  for (let i = 0; i < stepHooks.length; i++) stepHooks[i](w, boss, def, phase, entered, dt);
}
