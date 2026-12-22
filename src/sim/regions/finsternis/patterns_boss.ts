/**
 * Attack patterns shared by the bosses of the Finsternis: the beam on the fuller scale, the written name, the
 * cross-examination, the arm sweep, the snuffed lantern and calls with a cap of their own.
 */
import '../../ai';
import { DB } from '../../../data/registry';
import type { EnemyAttackDef } from '../../../data/types';
import { DEG, P, addSpot, hitOnce, hitsClear, playerTargets, rayLen, retele, spot, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { HF } from '../../combat/flags';
import { knockback } from '../../core/collision';
import type { Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { getAttackPattern, registerAttackPattern } from '../../enemies/ai';
import { enemyHitTeam, enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import { spawnEnemy } from '../../enemies/spawn';
import type { AttackCtx, AttackPatternImpl } from '../../enemies/types';
import { burning, fiRoom, lanternNear, snuff } from './room';
import { TAU, able, angDiff, dist2, hpPct } from './util';

const players: Actor[] = [];
const near: Actor[] = [];

/** From now on the attack is meant for somebody else. */
export function aimAt(c: AttackCtx, t: Actor): void {
  c.target = t;
  c.ai.targetId = t.id;
  c.ai.retargetT = Math.max(c.ai.retargetT, 2);
  c.ai.aimX = t.x;
  c.ai.aimY = t.y;
  c.ai.aimDir = Math.atan2(t.y - c.e.y, t.x - c.e.x);
  c.e.facing = c.ai.aimDir;
}
/** The player with the higher (sign 1) or lower (sign −1) share of his life; ties go to `tie`. */
export function byShare(w: World, sign: 1 | -1, tie: number): Actor | null {
  let best: Actor | null = null;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!able(p) || !p.actor.targetable) continue;
    const d = best ? (hpPct(p.actor) - hpPct(best)) * sign : 1;
    if (d > 0.005 || (d > -0.005 && i === tie)) best = p.actor;
  }
  return best;
}
/** A library pattern behind an own way to choose the victim. */
function wrapped(id: string, choose: (c: AttackCtx) => void): AttackPatternImpl {
  const inner = getAttackPattern(id);
  if (!inner) throw new Error(`pattern ${id} fehlt`);
  return {
    ...inner,
    begin(c) {
      choose(c);
      inner.begin?.(c);
    },
  };
}

/** „Die Waage“: the beam looks for the player who has more life left. */
registerAttackPattern(
  'fi_judgement_beam',
  wrapped('beam', (c) => {
    const t = P(c, 'targetHighestHpPct', 1) > 0 ? byShare(c.w, 1, c.e.s3 & 1) : null;
    if (t) aimAt(c, t);
  }),
);
/** The name of one player, then of the other. Actor.s2 = whose turn it is. */
registerAttackPattern(
  'fi_name_mark',
  wrapped('mark_target', (c) => {
    const n = playerTargets(c.w, players);
    if (n === 0) return;
    aimAt(c, players[c.e.s2 % n]);
    c.e.s2 = (c.e.s2 + 1) % 2;
  }),
);

// ── fi_cross_beam: half a turn across the hall, starting a quarter turn beside the target ────────────────────
// n[0] time left, n[1] direction of the beam, n[2] turning sense, n[3] until the next section, n[4] marked direction
const SECTION = 0.2;
function crossHalf(c: AttackCtx): number {
  return (P(c, 'arcDeg', 180) * DEG * SECTION) / P(c, 'duration', 2.6) / 2 + Math.atan2(P(c, 'width', 1.4) / 2, 6);
}
registerAttackPattern('fi_cross_beam', {
  begin(c) {
    const { ai, e, atk } = c;
    const d = P(c, 'direction', 0);
    ai.n[2] = d !== 0 ? Math.sign(d) : ai.strafe >= 0 ? 1 : -1;
    ai.strafe = -ai.strafe;
    ai.n[1] = ai.aimDir - (ai.n[2] * P(c, 'arcDeg', 180) * DEG) / 2;
    const len = P(c, 'length', 22);
    enemyTelegraph(c, { k: 'rect', len: rayLen(c.w, e.x, e.y, ai.n[1], len), width: P(c, 'width', 1.4) }, e.x, e.y, ai.n[1], atk.windup, true);
    // the whole half of the hall is announced (with the width of the beam at both ends)
    teleExtra(c, { k: 'cone', r: len, half: (P(c, 'arcDeg', 180) * DEG) / 2 + crossHalf(c) }, e.x, e.y, ai.aimDir, atk.windup, true);
  },
  fire(c) {
    telesEnd(c);
    hitsClear(c);
    c.ai.n[0] = P(c, 'duration', 2.6);
    c.ai.n[3] = 0;
    c.ai.n[4] = c.ai.n[1];
  },
  active(c) {
    const { w, e, ai } = c;
    ai.n[0] -= c.dt;
    ai.n[3] -= c.dt;
    if (ai.n[3] > 0) return true;
    const len = P(c, 'length', 22);
    const half = crossHalf(c);
    const n = w.queryTargets(e.x, e.y, len, enemyHitTeam(e), near);
    for (let i = 0; i < n; i++) {
      const t = near[i];
      const dir = Math.atan2(t.y - e.y, t.x - e.x);
      const far = Math.sqrt(dist2(t.x, t.y, e.x, e.y));
      if (angDiff(dir, ai.n[4]) > half + Math.asin(Math.min(1, t.radius / Math.max(0.5, far)))) continue;
      if (rayLen(w, e.x, e.y, dir, far) < far - 0.8 || t.invulnT > 0 || !hitOnce(c, t.id)) continue;
      enemyStrike(c, t, 1, HF.Aoe | HF.Spell);
    }
    e.facing = ai.n[4];
    w.vfx(c.atk.vfx ?? 'beam_soul', e.x, e.y, ai.n[4], rayLen(w, e.x, e.y, ai.n[4], len), e.id);
    telesEnd(c);
    if (ai.n[0] <= 0) return false;
    ai.n[3] += SECTION;
    ai.n[4] += (ai.n[2] * P(c, 'arcDeg', 180) * DEG * SECTION) / P(c, 'duration', 2.6);
    teleExtra(c, { k: 'cone', r: len, half }, e.x, e.y, ai.n[4], SECTION, true);
    return true;
  },
  end(c) {
    telesEnd(c);
  },
});

// ── fi_arm_sweep: a rectangle on one side of the facing axis, half of it behind him. Actor.s0 = cores open until ─
registerAttackPattern('fi_arm_sweep', {
  begin(c) {
    const { ai, e, atk } = c;
    const side = P(c, 'side', 0);
    // it starts on the side the target stands on and alternates from then on (Actor.s3)
    if (side !== 0) ai.n[0] = Math.sign(side);
    else ai.n[0] = e.s3 !== 0 ? -e.s3 : ai.strafe >= 0 ? 1 : -1;
    e.s3 = ai.n[0];
    ai.n[1] = ai.aimDir;
    const len = P(c, 'length', 30);
    const width = P(c, 'width', 13);
    const lx = -Math.sin(ai.aimDir) * ai.n[0] * (width / 2) - Math.cos(ai.aimDir) * (len / 2);
    const ly = Math.cos(ai.aimDir) * ai.n[0] * (width / 2) - Math.sin(ai.aimDir) * (len / 2);
    ai.n[2] = e.x + lx;
    ai.n[3] = e.y + ly;
    enemyTelegraph(c, { k: 'rect', len, width }, ai.n[2], ai.n[3], ai.aimDir, atk.windup);
  },
  windup(c) {
    c.e.facing = c.ai.n[1];
  },
  fire(c) {
    const { w, e, ai } = c;
    const len = P(c, 'length', 30);
    const width = P(c, 'width', 13);
    const cx = Math.cos(ai.n[1]);
    const cy = Math.sin(ai.n[1]);
    const n = w.queryTargets(ai.n[2] + (cx * len) / 2, ai.n[3] + (cy * len) / 2, len, enemyHitTeam(e), near);
    for (let i = 0; i < n; i++) {
      const t = near[i];
      const rx = t.x - ai.n[2];
      const ry = t.y - ai.n[3];
      const along = rx * cx + ry * cy;
      const lat = -rx * cy + ry * cx;
      if (along < 0 || along > len || Math.abs(lat) > width / 2) continue;
      enemyStrike(c, t, 1, HF.Aoe | HF.Melee);
      // the arm carries everybody along, away from the body
      knockback(t, t.x + cy * ai.n[0], t.y - cx * ai.n[0], P(c, 'knockback', 8));
    }
    for (let k = 0; k < 5; k++) w.vfx(c.atk.vfx ?? 'ground_crack_physical', ai.n[2] + cx * len * (0.1 + 0.2 * k), ai.n[3] + cy * len * (0.1 + 0.2 * k), ai.n[1], 3);
    w.emit({ t: 'shake', amount: 0.5, dur: 0.4 });
    e.s0 = w.time + P(c, 'exposeDuration', 4);
  },
});

// ── fi_snuff_lantern ─────────────────────────────────────────────────────────────────────────────────────────
registerPatternCondition('fi_snuff_lantern', (c, atk) => burning(c.w) > (atk.params.minLit ?? 2));
registerAttackPattern('fi_snuff_lantern', {
  begin(c) {
    const { w, ai, e } = c;
    const k = lanternNear(w, e.x, e.y, 99);
    ai.n[0] = k;
    if (k < 0) return;
    const it = fiRoom(w).lanterns[k].it;
    retele(c, { k: 'circle', r: 2 }, it.x, it.y, 0, c.atk.windup);
  },
  fire(c) {
    // never below `minLit` burning lanterns, even if another one went out during the windup
    if (c.ai.n[0] >= 0 && burning(c.w) > P(c, 'minLit', 2)) snuff(c.w, c.ai.n[0], P(c, 'duration', 12), true);
  },
});

// ── fi_summon: a cap per attack (not per boss), co-op numbers, soul energy for every fallen one ───────────────
/** Living bodies of this kind called by `owner`. */
export function countKind(w: World, owner: number, id: string): number {
  let n = 0;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a.alive && a.spawnedBy === owner && a.enemyDef && a.enemyDef.id === id) n++;
  }
  return n;
}
/** Everybody this attack calls right now. `at` decides where (default: a ring around the caller). Returns how many. */
export function callUp(w: World, e: Actor, atk: EnemyAttackDef, at?: (w: World, k: number, n: number) => boolean): number {
  const id = atk.summon ?? 'fi_schemen';
  const p = atk.params;
  const want = w.playerCount() > 1 ? (p.countCoop ?? p.count ?? 2) : (p.count ?? 2);
  const n = Math.min(want, (p.maxAlive ?? 4) - countKind(w, e.id, id));
  const diff = DB.difficulties.find(w.difficultyId);
  const level = Math.max(1, e.level - (diff ? diff.enemyLevelBonus : 0));
  const a0 = w.rng.ai.next() * TAU;
  let done = 0;
  for (let k = 0; k < n; k++) {
    if (at) {
      if (!at(w, k, n)) continue;
    } else addSpot(w, e.x, e.y, a0 + (k * TAU) / n, p.spawnRadius ?? 4);
    const add = spawnEnemy(w, id, spot.x, spot.y, { level, spawnedBy: e.id, spawnDelay: p.spawnDelay ?? 0.8, how: 'summon' });
    if (!add) break;
    add.xp = 0;
    add.s1 = p.soulOnKill ?? 0;
    w.telegraph({ k: 'circle', r: 0.9 }, add.x, add.y, 0, p.spawnDelay ?? 0.8, true, undefined, 'hazard');
    done++;
  }
  return done;
}
registerPatternCondition('fi_summon', (c, atk) => countKind(c.w, c.e.id, atk.summon ?? '') < (atk.params.maxAlive ?? 4));
registerAttackPattern('fi_summon', {
  begin(c) {
    teleExtra(c, { k: 'circle', r: c.e.radius + 1 }, c.e.x, c.e.y, 0, c.atk.windup, true);
  },
  fire(c) {
    telesEnd(c);
    callUp(c.w, c.e, c.atk);
    c.w.vfx(c.atk.vfx ?? 'spawn_shadow', c.e.x, c.e.y, 0, 3, c.e.id);
  },
  end(c) {
    telesEnd(c);
  },
});
