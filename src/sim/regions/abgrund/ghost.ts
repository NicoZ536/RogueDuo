/**
 * Echoes: a translucent, untouchable silhouette repeats an attack of an enemy — same place, same aim, same shapes and
 * timing, through the very same attack pattern (Widerhall, the solo echo of the Spiegelzwilling, Echozonen, the
 * echo modifier, quotes sung by two voices).
 *
 * A ghost is a passive actor (EntFlag.Illusion, not targetable, no AI) that is driven here instead of in
 * enemies/ai.ts. Its target is a marker standing where the original aimed, so every pattern aims there again.
 */
import type { BossDef, EnemyAttackDef, EnemyDef } from '../../../data/types';
import { SIM_DT } from '../../../shared/ids';
import { EntFlag, EntKind, type RoomLayout } from '../../api';
import { Actor, TEAM_ENEMY, type Delayed } from '../../core/entities';
import { S } from '../../core/stats';
import type { World } from '../../core/world';
import { getAttackPattern } from '../../enemies/ai';
import type { AttackCtx } from '../../enemies/types';
import { animIdx } from './util';

/** What has to be known about an attack to repeat it. */
export interface Take {
  /** Index into def.attacks, -1 = nothing recorded. */
  atk: number;
  x: number;
  y: number;
  aimX: number;
  aimY: number;
  aimDir: number;
}
export function newTake(): Take {
  return { atk: -1, x: 0, y: 0, aimX: 0, aimY: 0, aimDir: 0 };
}
/** Record the running attack of `e`. */
export function record(e: Actor, t: Take): void {
  const ai = e.ai;
  if (!ai) return;
  t.atk = ai.atkIdx;
  t.x = e.x;
  t.y = e.y;
  t.aimX = ai.aimX;
  t.aimY = ai.aimY;
  t.aimDir = ai.aimDir;
}

export const GHOST_STATE_WINDUP = 1;
class Ghost {
  actor: Actor | null = null;
  id = 0;
  owner = 0;
  readonly marker = new Actor();
  def: EnemyDef | BossDef | null = null;
  atk: EnemyAttackDef | null = null;
  /** 0 free, 1 windup, 2 active, 3 lingering (its timers still run). */
  state = 0;
  t = 0;
  amount = 0;
  layout: RoomLayout | null = null;
}
const pools = new WeakMap<World, Ghost[]>();
const stepping = new WeakSet<RoomLayout>();
/** Seconds a ghost stays around after its attack so that delayed blasts, waves and beams can finish. */
const LINGER = 6;

const ctx: AttackCtx = {
  w: null as unknown as World,
  e: null as unknown as Actor,
  def: null as unknown as EnemyDef,
  atk: null as unknown as EnemyAttackDef,
  ai: null as unknown as AttackCtx['ai'],
  dt: 0,
  target: null,
  amount: 0,
  p(name, dflt = 0) {
    return this.atk.params[name] ?? dflt;
  },
};
function fill(w: World, g: Ghost, dt: number): void {
  const e = g.actor as Actor;
  ctx.w = w;
  ctx.e = e;
  ctx.def = g.def as EnemyDef;
  ctx.atk = g.atk as EnemyAttackDef;
  ctx.ai = e.ai as AttackCtx['ai'];
  ctx.dt = dt;
  ctx.target = g.marker;
  ctx.amount = g.amount;
}

const scaled = new Map<EnemyAttackDef, Map<number, EnemyAttackDef>>();
/** The attack with its own windup length for the ghost (cached). */
function takeDef(atk: EnemyAttackDef, windup: number): EnemyAttackDef {
  let m = scaled.get(atk);
  if (!m) scaled.set(atk, (m = new Map()));
  const key = Math.round(windup * 1000);
  let d = m.get(key);
  if (!d) {
    d = { ...atk, windup, chain: undefined };
    // an original without a warning shape of its own still has to warn when it comes back
    if (d.telegraph === 'none') d.telegraph = 'circle';
    m.set(key, d);
  }
  return d;
}

/**
 * Let an echo of `owner` perform attack `idx` of its def as recorded in `take`, `windup` seconds from now, with
 * `mul` × the original damage. Returns the entity id of the silhouette (0 = not possible).
 */
export function castGhost(w: World, owner: Actor, take: Take, mul: number, windup: number, noStatus = false): number {
  const def = owner.enemyDef;
  const base = def?.attacks[take.atk];
  const pattern = base ? getAttackPattern(base.pattern) : undefined;
  if (!def || !base || !pattern) return 0;
  let pool = pools.get(w);
  if (!pool) pools.set(w, (pool = []));
  let g: Ghost | undefined;
  for (let i = 0; i < pool.length; i++) if (pool[i].state === 0) g = pool[i];
  if (!g) pool.push((g = new Ghost()));
  const e = w.spawnActor(EntKind.Enemy, TEAM_ENEMY);
  e.enemyDef = def;
  e.defIndex = owner.defIndex;
  e.level = owner.level;
  e.x = take.x;
  e.y = take.y;
  e.radius = owner.radius;
  e.scale = owner.scale;
  e.extra = owner.extra;
  e.flying = true;
  e.facing = take.aimDir;
  e.targetable = false;
  e.passive = true;
  e.noAi = true;
  e.kbFactor = 0;
  e.baseSpeed = 0;
  e.hp = e.maxHp = 1;
  e.immortal = true;
  e.invulnT = 1e6;
  e.flags = EntFlag.Illusion | EntFlag.Ghost;
  e.stats.set(owner.stats);
  e.statAdd.set(owner.statAdd);
  e.statMul.set(owner.statMul);
  e.statsDirty = false;
  const atk = noStatus && base.status ? plain(base, windup) : takeDef(base, windup);
  const ai = e.ai as NonNullable<Actor['ai']>;
  ai.phase = owner.ai ? owner.ai.phase : -1;
  ai.atkIdx = take.atk;
  ai.pattern = pattern;
  ai.state = GHOST_STATE_WINDUP;
  ai.atkT = ai.atkDur = windup;
  ai.aimX = take.aimX;
  ai.aimY = take.aimY;
  ai.aimDir = take.aimDir;
  g.actor = e;
  g.id = e.id;
  g.owner = owner.id;
  g.def = def;
  g.atk = atk;
  g.state = 1;
  g.t = windup;
  g.amount = owner.stats[S.weaponDamage] * base.dmg * mul;
  g.layout = w.layout;
  g.marker.reset();
  g.marker.alive = g.marker.active = g.marker.targetable = true;
  g.marker.x = take.aimX;
  g.marker.y = take.aimY;
  e.anim = animIdx(base.anim);
  e.animSeq = (e.animSeq + 1) & 0xffff;
  e.animDur = e.animT = windup + base.recover;
  w.emit({ t: 'spawn', ent: e.id, how: 'fade' });
  w.vfx('ab_echo_ghost', e.x, e.y, take.aimDir, e.radius * 2, e.id);
  fill(w, g, 0);
  pattern.begin?.(ctx);
  if (!stepping.has(w.layout)) {
    stepping.add(w.layout);
    w.schedule(0, ghostTick);
  }
  return e.id;
}
const plains = new Map<EnemyAttackDef, Map<number, EnemyAttackDef>>();
function plain(atk: EnemyAttackDef, windup: number): EnemyAttackDef {
  let m = plains.get(atk);
  if (!m) plains.set(atk, (m = new Map()));
  const key = Math.round(windup * 1000);
  let d = m.get(key);
  if (!d) m.set(key, (d = { ...takeDef(atk, windup), status: undefined }));
  return d;
}

function ghostTick(w: World, d: Delayed): void {
  const pool = pools.get(w);
  let busy = false;
  if (pool) {
    for (let i = 0; i < pool.length; i++) {
      const g = pool[i];
      if (g.state === 0) continue;
      if (g.layout !== w.layout) {
        g.state = 0;
        g.actor = null;
        continue;
      }
      stepGhost(w, g, SIM_DT);
      if ((g.state as number) !== 0) busy = true;
    }
  }
  if (!busy) {
    stepping.delete(w.layout);
    return;
  }
  d.t = 0;
  d.fn = ghostTick;
}

function dismiss(w: World, g: Ghost): void {
  if (g.actor && g.actor.id === g.id) w.despawnActor(g.actor);
  g.actor = null;
  g.state = 0;
}
function stepGhost(w: World, g: Ghost, dt: number): void {
  const e = g.actor as Actor;
  const ai = e.ai as NonNullable<Actor['ai']>;
  const pattern = ai.pattern;
  if (!w.getAlive(g.owner) || !pattern) {
    fill(w, g, 0);
    if (pattern && g.state < 3) pattern.end?.(ctx, true);
    dismiss(w, g);
    return;
  }
  g.t -= dt;
  fill(w, g, dt);
  if (g.state === 1) {
    ai.atkT = g.t;
    pattern.windup?.(ctx, g.t);
    if (g.t > 0) return;
    if (ai.teleId) {
      w.telegraphEnd(ai.teleId);
      ai.teleId = 0;
    }
    pattern.fire(ctx);
    g.state = 2;
    ai.state = 2;
    if (!pattern.active) finish(w, g);
    return;
  }
  if (g.state === 2) {
    if (!pattern.active || !pattern.active(ctx)) finish(w, g);
    return;
  }
  if (g.t <= 0) dismiss(w, g);
}
function finish(w: World, g: Ghost): void {
  const e = g.actor as Actor;
  e.ai?.pattern?.end?.(ctx, false);
  g.state = 3;
  g.t = LINGER;
  if (e.ai) e.ai.state = 0;
  // the silhouette fades; the entity stays as the source of everything still in the air
  e.flags |= EntFlag.Hidden;
  w.vfx('ab_echo_fade', e.x, e.y, 0, e.radius * 2);
}

/** Number of silhouettes that are performing right now (tests, caps). */
export function ghostCount(w: World): number {
  let n = 0;
  const pool = pools.get(w);
  if (pool) for (let i = 0; i < pool.length; i++) if (pool[i].state === 1 || pool[i].state === 2) n++;
  return n;
}
/** Remove all echoes of an owner (a broken verse, a resonance). */
export function dismissGhosts(w: World, owner: number): void {
  const pool = pools.get(w);
  if (!pool) return;
  for (let i = 0; i < pool.length; i++) {
    const g = pool[i];
    if (g.state === 0 || g.owner !== owner || !g.actor) continue;
    fill(w, g, 0);
    if (g.state < 3) g.actor.ai?.pattern?.end?.(ctx, true);
    dismiss(w, g);
  }
}
