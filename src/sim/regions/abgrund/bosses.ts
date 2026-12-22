/** Shared parts of the three bosses of the Abgrund: thinking with an attack filter, second bodies, lane dashes. */
import type { BossDef } from '../../../data/types';
import { hold } from '../../ai/archetypes/basic';
import { P, hitOnce, hitsClear } from '../../ai/patterns/lib';
import { aiBegin, commit, replan } from '../../ai/brain';
import { pickAttack, type AttackFilter } from '../../ai/select';
import { addBuff, findBuff } from '../../combat/buffs';
import { lastHit } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { knockback } from '../../core/collision';
import { S } from '../../core/stats';
import type { Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { enemyHitTeam, enemyStrike } from '../../enemies/patterns';
import { spawnEnemy } from '../../enemies/spawn';
import type { AiCtx, AttackCtx } from '../../enemies/types';
import { circleBlocked } from '../../movement';
import { voidAhead } from './room';

/** The library's boss brain with an attack filter and an own way to move. */
export function bossThink(c: AiCtx, filter: AttackFilter | undefined, move: (c: AiCtx) => void): void {
  const b = aiBegin(c);
  if (!b) return;
  if (b.attacks !== b.n[0]) {
    b.n[0] = b.attacks;
    const gap = c.p('comboGap', 0.5);
    if (c.ai.gcd < gap) c.ai.gcd = gap;
  }
  if (!replan(c, b)) return;
  if (pickAttack(c, filter)) return hold(c, b);
  move(c);
  commit(c, b);
}

/** Give a body its own hit points. */
export function setMaxHp(e: Actor, hp: number): void {
  const v = Math.max(1, Math.round(hp));
  e.base.add[S.maxHp] = v; // (StatBlock.base would add to it)
  e.stats[S.maxHp] = v;
  e.maxHp = v;
  e.hp = v;
  e.statsDirty = true;
}

/** A second body of the same boss (half, twin): shares phase and phase strength with the first. */
export function secondBody(w: World, boss: Actor, def: BossDef, x: number, y: number): Actor | null {
  const o = spawnEnemy(w, def.id, x, y, { level: w.enemyLevel, how: 'portal', spawnDelay: 0.1 });
  if (!o || !o.ai || !boss.ai) return o;
  o.xp = 0;
  o.spawnedBy = -1; // one warden, one reward: the second body leaves no spoils
  followPhase(boss, o);
  o.invulnT = Math.max(o.invulnT, boss.invulnT);
  return o;
}
export function followPhase(boss: Actor, o: Actor): void {
  if (!boss.ai || !o.ai) return;
  if (o.ai.phase === boss.ai.phase) return;
  o.ai.phase = boss.ai.phase;
  o.ai.fightSince = boss.ai.fightSince;
  const b = findBuff(boss, 'boss_phase');
  if (b) {
    const p = addBuff(o, 'boss_phase', b.name, b.icon, b.stats, 0, 1);
    p.stats = b.stats;
    o.statsDirty = true;
  }
}

// ── lane dash: rush along ai.aimDir, everybody in the lane is hit once ───────
export function laneBegin(c: AttackCtx, length: number): void {
  c.ai.n[0] = length;
  hitsClear(c);
}
/** One tick of the rush. Returns false when the lane, the floor or the hall ends. */
export function laneStep(c: AttackCtx, dflt: number): boolean {
  const { w, e, ai } = c;
  const go = Math.min(ai.n[0], P(c, 'speed', dflt) * c.dt);
  const ux = Math.cos(ai.aimDir);
  const uy = Math.sin(ai.aimDir);
  let open = true;
  if (circleBlocked(w.layout, e.x + ux * go, e.y + uy * go, Math.min(e.radius, 0.45), false) || voidAhead(w, e.x, e.y, ux, uy, 0)) open = false;
  else {
    e.x += ux * go;
    e.y += uy * go;
  }
  ai.n[0] -= go;
  const half = P(c, 'width', 1.2) / 2;
  const n = w.queryTargets(e.x, e.y, half, enemyHitTeam(e), near);
  for (let i = 0; i < n; i++) {
    if (near[i] === e || !hitOnce(c, near[i].id)) continue;
    enemyStrike(c, near[i], 1, HF.Melee);
    const kb = P(c, 'knockback', 0);
    if (kb > 0 && !lastHit.avoided) knockback(near[i], e.x, e.y, kb);
  }
  return open && ai.n[0] > 0.01;
}
const near: Actor[] = [];

/** Position of an arena tag, or the middle of the room. */
export function tagAt(w: World, tag: string): { x: number; y: number } {
  return w.layout.tags[tag] ?? w.layout.tags.center ?? w.layout.tags.boss;
}
