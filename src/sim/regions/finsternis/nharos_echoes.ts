/**
 * Phase III of Nharos: six chain anchors quote the carriers that hold him. An echo starts at its anchor, announces
 * its own shape for `ECHO_WARN` seconds and runs on its own, so two of them can sound at once.
 */
import type { BossDef, EnemyAttackDef } from '../../../data/types';
import { DB } from '../../../data/registry';
import { DEG, P, atkStatuses, rawBlast, startLineWave, startWave, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { landHit } from '../../combat/hits';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { TEAM_PLAYER, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import type { AttackCtx } from '../../enemies/types';
import { attackOf, nharos, strength, type AnchorState } from './nharos_state';
import { TAU, able, angDiff, centerOf, dist2 } from './util';

export const ECHO_WARN = 0.9;
const near: Actor[] = [];

/** Attack context for shapes that outlive the state machine (library waves read amount, dtype and statuses). */
const ctx: AttackCtx = {
  w: null as unknown as World,
  e: null as unknown as Actor,
  def: null as unknown as BossDef,
  atk: null as unknown as EnemyAttackDef,
  ai: null as unknown as AttackCtx['ai'],
  dt: 0,
  target: null,
  amount: 0,
  p: (name, dflt = 0) => ctx.atk.params[name] ?? dflt,
};
function echoCtx(w: World, boss: Actor, def: BossDef, atk: EnemyAttackDef): AttackCtx {
  ctx.w = w;
  ctx.e = boss;
  ctx.def = def;
  ctx.atk = atk;
  ctx.ai = boss.ai as AttackCtx['ai'];
  ctx.amount = strength(boss, atk);
  return ctx;
}
/** A living player to aim at; `turn` alternates between both. */
function victim(w: World, turn: number): Actor | null {
  for (let k = 0; k < 2; k++) {
    const p = w.players[(turn + k) % 2];
    if (able(p) && p.actor.targetable) return p.actor;
  }
  return null;
}
function blast(w: World, boss: Actor, atk: EnemyAttackDef, delay: number, x: number, y: number, r: number, tick = 0): void {
  const d = rawBlast(w, delay, boss, TEAM_PLAYER, x, y, r, strength(boss, atk), atk.dtype, atk.id, atkStatuses(atk), atk.vfx ?? null, 'boss', true);
  const z = DB.zones.find(atk.zone);
  if (!z) return;
  d.ref = z;
  d.n1 = strength(boss, atk) * tick;
  d.n2 = atk.params.zoneDuration ?? z.duration;
  d.n3 = r;
}

/** Ylvara's gaze: sections of a cone, each marked before it strikes. n0 left, n1 step, n2 length, n3 half angle. */
const GAZE_STEP = 0.3;
function gazeStep(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const n = w.queryTargets(d.x, d.y, d.n2, TEAM_PLAYER, near);
  for (let i = 0; i < n; i++) {
    const t = near[i];
    const far = Math.max(0.5, Math.sqrt(dist2(t.x, t.y, d.x, d.y)));
    if (angDiff(Math.atan2(t.y - d.y, t.x - d.x), d.dir) > d.n3 + Math.asin(Math.min(1, t.radius / far))) continue;
    dealDamage(w, src, t, d.amount, DTYPE_INDEX[d.dtype], HF.Aoe | HF.Spell, d.abilityId, null);
    landHit(w, src, t, d.statuses, 0, 0, 0);
  }
  w.vfx('beam_frost', d.x, d.y, d.dir, d.n2);
  d.n0 -= GAZE_STEP;
  if (d.n0 <= 0) return;
  d.dir += d.n1;
  w.telegraph({ k: 'cone', r: d.n2, half: d.n3 }, d.x, d.y, d.dir, GAZE_STEP, true, undefined, 'boss');
  d.fn = gazeStep;
  d.t = GAZE_STEP;
}

/**
 * Sereth's song crosses the whole court: the ring it is about to sweep lights up band by band, half a second ahead.
 * x / y centre · n0 inner edge of the band · n1 speed · n2 outer limit
 */
const BAND = 4;
const BAND_LEAD = 0.5;
function songBand(w: World, d: Delayed): void {
  if (!w.getAlive(d.srcId)) return;
  w.telegraph({ k: 'ring', r: d.n0 + BAND, inner: d.n0 }, d.x, d.y, 0, BAND_LEAD + BAND / d.n1, true, undefined, 'boss');
  d.n0 += BAND;
  if (d.n0 >= d.n2) return;
  d.fn = songBand;
  d.t = BAND / d.n1;
}

/** Let one echo sound. `turn` = which player it is meant for. */
export function castEcho(w: World, boss: Actor, def: BossDef, atk: EnemyAttackDef, turn: number): void {
  const s = nharos(w, boss);
  const a = s.anchors.find((q) => q.attack === atk.id);
  if (!a || a.broken) return;
  const p = atk.params;
  const t = victim(w, turn);
  if (!t) return;
  w.vfx(atk.vfx ?? 'cast_soul', a.x, a.y, 0, 2);
  if (atk.audio) w.emit({ t: 'sfx', id: atk.audio, x: a.x, y: a.y });
  const c = centerOf(w);
  switch (a.n) {
    case 1: {
      // roots under both players and at three places around them
      const r = p.radius ?? 2.4;
      let n = p.count ?? 5;
      for (let i = 0; i < 2; i++) {
        const q = w.players[i];
        if (!able(q) || n <= 0) continue;
        blast(w, boss, atk, ECHO_WARN, q.actor.x, q.actor.y, r);
        n--;
      }
      const spread = p.spread ?? 10;
      const a0 = w.rng.ai.next() * TAU;
      for (let k = 0; k < n; k++) {
        const d = spread * (0.45 + 0.55 * w.rng.ai.next());
        blast(w, boss, atk, ECHO_WARN + 0.15 * k, t.x + Math.cos(a0 + (k * TAU) / n) * d, t.y + Math.sin(a0 + (k * TAU) / n) * d, r);
      }
      break;
    }
    case 2: {
      const dir = Math.atan2(t.y - a.y, t.x - a.x);
      const n = p.count ?? 7;
      for (let k = 1; k <= n; k++) blast(w, boss, atk, ECHO_WARN + (k - 1) * (p.delay ?? 0.35), a.x + Math.cos(dir) * (p.spacing ?? 3) * k, a.y + Math.sin(dir) * (p.spacing ?? 3) * k, p.radius ?? 1.8, 0.2);
      break;
    }
    case 3: {
      // a wall of water from the side of the anchor; the gap is never at its edge
      const dir = Math.atan2(c.y - a.y, c.x - a.x);
      const width = p.width ?? 40;
      const gap = p.gapWidth ?? 4;
      const x = a.x - Math.cos(dir) * 5;
      const y = a.y - Math.sin(dir) * 5;
      const shift = (w.rng.ai.next() - 0.5) * 20;
      const depth = p.depth ?? 2;
      const warn = ECHO_WARN + 0.5;
      // both halves of the front are marked, the lane between them is what to run for
      const lx = -Math.sin(dir);
      const ly = Math.cos(dir);
      const mid = -shift;
      const left = width / 2 + mid - gap / 2;
      const right = width / 2 - mid - gap / 2;
      const len = p.length ?? 44;
      if (left > 1) w.telegraph({ k: 'rect', len, width: left }, x + lx * (mid - gap / 2 - left / 2), y + ly * (mid - gap / 2 - left / 2), dir, warn, true, undefined, 'boss');
      if (right > 1) w.telegraph({ k: 'rect', len, width: right }, x + lx * (mid + gap / 2 + right / 2), y + ly * (mid + gap / 2 + right / 2), dir, warn, true, undefined, 'boss');
      startLineWave(echoCtx(w, boss, def, atk), x, y, dir, len, width, p.speed ?? 11, warn, 1, p.gaps ?? 1, gap, shift);
      w.vfx('burst_water', x, y, dir, depth * 3);
      break;
    }
    case 4: {
      const sweep = (p.sweepDeg ?? 70) * DEG;
      const steps = Math.max(1, Math.round((p.duration ?? 2.4) / GAZE_STEP));
      const sense = turn % 2 === 0 ? 1 : -1;
      const d = w.schedule(ECHO_WARN, gazeStep);
      d.srcId = boss.id;
      d.x = a.x;
      d.y = a.y;
      d.dir = Math.atan2(t.y - a.y, t.x - a.x) - (sense * sweep) / 2;
      d.amount = strength(boss, atk);
      d.dtype = atk.dtype;
      d.abilityId = atk.id;
      d.statuses = atkStatuses(atk);
      d.n0 = p.duration ?? 2.4;
      d.n1 = (sense * sweep) / steps;
      d.n2 = p.length ?? 40;
      d.n3 = Math.abs(d.n1) / 2 + Math.atan2((p.width ?? 2.2) / 2, 18);
      w.telegraph({ k: 'cone', r: d.n2, half: d.n3 }, a.x, a.y, d.dir, ECHO_WARN, true, undefined, 'boss');
      w.telegraph({ k: 'cone', r: d.n2, half: sweep / 2 }, a.x, a.y, d.dir + (sense * sweep) / 2, ECHO_WARN, true, undefined, 'hazard');
      break;
    }
    case 5:
      for (let i = 0; i < 2; i++) {
        const q = w.players[i];
        if (able(q)) blast(w, boss, atk, ECHO_WARN, q.actor.x, q.actor.y, p.radius ?? 4, 0.35);
      }
      break;
    default: {
      const n = p.count ?? 2;
      const r = p.radius ?? 44;
      w.telegraph({ k: 'ring', r: 10, inner: 0.5 }, a.x, a.y, 0, ECHO_WARN + 0.3, true, undefined, 'boss');
      const speed = p.speed ?? 10;
      const far = Math.min(r, Math.max(w.layout.w, w.layout.h) / 2 + Math.sqrt(dist2(a.x, a.y, c.x, c.y)));
      for (let k = 0; k < n; k++) {
        const at = ECHO_WARN + 0.3 + k * (p.interval ?? 0.9);
        startWave(echoCtx(w, boss, def, atk), a.x, a.y, 0.5, r, speed, at);
        const d = w.schedule(at - BAND_LEAD, songBand);
        d.srcId = boss.id;
        d.x = a.x;
        d.y = a.y;
        d.n0 = 0.5;
        d.n1 = speed;
        d.n2 = far;
      }
      break;
    }
  }
}

const standing: AnchorState[] = [];
function standingAnchors(w: World, boss: Actor): number {
  standing.length = 0;
  for (const a of nharos(w, boss).anchors) if (!a.broken) standing.push(a);
  return standing.length;
}
registerPatternCondition('fi_seal_echo', (c, atk) => nharos(c.w, c.e).anchors.some((a) => a.attack === atk.id && !a.broken));
registerAttackPattern('fi_seal_echo', {
  begin(c) {
    const a = nharos(c.w, c.e).anchors.find((q) => q.attack === c.atk.id);
    if (a) c.ai.teleId = c.w.telegraph({ k: 'circle', r: 1.6 }, a.x, a.y, 0, c.atk.windup, true, undefined, 'soul');
  },
  fire(c) {
    c.e.s2 = (c.e.s2 + 1) % 2;
    castEcho(c.w, c.e, c.def as BossDef, c.atk, c.e.s2);
  },
});

function secondVoice(w: World, d: Delayed): void {
  const boss = w.getAlive(d.srcId);
  if (boss && d.abilityId && boss.ai && boss.ai.phase === 2) castEcho(w, boss, boss.enemyDef as BossDef, attackOf(boss.enemyDef as BossDef, d.abilityId), d.n0);
}
registerPatternCondition('fi_double_echo', (c, atk) => standingAnchors(c.w, c.e) >= (atk.params.minAnchors ?? 2));
registerAttackPattern('fi_double_echo', {
  begin(c) {
    const { w, e, ai } = c;
    const n = standingAnchors(w, e);
    ai.n[0] = ai.n[1] = -1;
    if (n < 2) return;
    const i = w.rng.ai.int(0, n - 1);
    let j = w.rng.ai.int(0, n - 2);
    if (j >= i) j++;
    ai.n[0] = standing[i].n;
    ai.n[1] = standing[j].n;
    for (let k = 0; k < 2; k++) {
      const a = k === 0 ? standing[i] : standing[j];
      teleExtra(c, { k: 'circle', r: 1.6 }, a.x, a.y, 0, c.atk.windup);
    }
  },
  fire(c) {
    telesEnd(c);
    const { w, e, ai } = c;
    const def = c.def as BossDef;
    for (let k = 0; k < 2; k++) {
      const a = nharos(w, e).anchors.find((q) => q.n === ai.n[k]);
      if (!a) continue;
      const idx = def.attacks.findIndex((q) => q.id === a.attack);
      if (idx >= 0 && idx < ai.cds.length) ai.cds[idx] = def.attacks[idx].cooldown;
      if (k === 0) castEcho(w, e, def, def.attacks[idx], 0);
      else {
        const d = w.schedule(P(c, 'offset', 0.8), secondVoice);
        d.srcId = e.id;
        d.abilityId = a.attack;
        d.n0 = 1;
      }
    }
  },
  end(c) {
    telesEnd(c);
  },
});
