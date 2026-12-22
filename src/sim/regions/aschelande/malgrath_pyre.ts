/**
 * Malgrath's arena casts (docs/regions/aschelande.md, section a):
 *   al_scheiterhaufen   the pyre; see the mechanics al_loeschketten / al_glutbecken in ./malgrath.ts
 *   al_becken_loeschen  puts a brazier out (Verdammnis)
 *   al_zehntausend      ghost legion crossing the whole yard (New Game Plus)
 */
import { STATUS_IDS } from '../../../shared/ids';
import { DEG, P, freeTelegraph, playerTargets, startLineWave, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { killActor } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { TEAM_ENEMY, type Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyStrike } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import { walkFirst } from './patterns';
import { tagOf } from './util';
import { BRAZIERS, BRAZIER_TAGS, carrierParam, shelterOf, yardOf } from './yard';


const players: Actor[] = [];

// ── al_scheiterhaufen ────────────────────────────────────────────────────────

/** Extra telegraphs of the running cast (danger ring + shelters). */
const castTeles = new WeakMap<Actor, number[]>();
function endCastTeles(w: World, e: Actor): void {
  const ids = castTeles.get(e);
  if (!ids) return;
  for (const id of ids) w.telegraphEnd(id);
  ids.length = 0;
}
/** Show the shelters behind the burning braziers: circles that lie completely inside the safe wedge. */
export function showShelters(w: World, e: Actor, dur: number): void {
  let ids = castTeles.get(e);
  if (!ids) {
    ids = [];
    castTeles.set(e, ids);
  }
  for (let k = ids.length - 1; k >= 1; k--) w.telegraphEnd(ids[k]);
  if (ids.length > 1) ids.length = 1;
  const y = yardOf(e);
  const c = tagOf(w, 'center');
  const inner = carrierParam(w, e, 'al_glutbecken', 'safeMinRadius', 10.4);
  const half = (carrierParam(w, e, 'al_glutbecken', 'safeArc', 28) / 2) * DEG;
  const mid = (inner + y.outer) / 2;
  const r = Math.max(0.8, Math.min((y.outer - inner) / 2, mid * Math.sin(half)));
  for (let i = 0; i < BRAZIERS; i++) {
    const b = w.layout.tags[BRAZIER_TAGS[i]];
    if (!y.lit[i] || !b) continue;
    const a = Math.atan2(b.y - c.y, b.x - c.x);
    ids.push(w.telegraph({ k: 'circle', r }, c.x + Math.cos(a) * mid, c.y + Math.sin(a) * mid, 0, dur, false, undefined, 'soul'));
  }
}

registerAttackPattern('al_scheiterhaufen', {
  begin(c) {
    c.ai.n[6] = P(c, 'moveToTag', 1) > 0 ? P(c, 'moveTime', 2) : 0;
    c.ai.n[7] = 0;
  },
  windup(c, remaining) {
    if (walkFirst(c, 'boss', 6, 2)) return;
    const w = c.w;
    const e = c.e;
    const y = yardOf(e);
    if (c.ai.n[7] === 0) {
      c.ai.n[7] = 1;
      // marchers who reached the pyre shorten the cast (New Game Plus)
      const cut = y.logs * carrierParam(w, e, 'al_appell_scheiterhaufen', 'castCutPerSoldier', 1);
      const dur = Math.max(Math.min(c.atk.windup, carrierParam(w, e, 'al_appell_scheiterhaufen', 'minCast', 3)), c.atk.windup - cut);
      y.logs = 0;
      y.casting = true;
      y.doused = false;
      c.ai.atkT = dur;
      e.animDur = dur + c.atk.recover;
      e.animT = e.animDur;
      const p = tagOf(w, 'center');
      endCastTeles(w, e);
      castTeles.set(e, [w.telegraph({ k: 'ring', r: y.outer + 1, inner: 3 }, p.x, p.y, 0, dur, true, undefined, 'boss')]);
      showShelters(w, e, dur);
      w.emit({ t: 'announce', text: c.atk.name ?? 'Der Scheiterhaufen', sub: 'Zieht beide Löschketten – oder geht hinter ein brennendes Becken!', style: 'warning' });
      remaining = dur;
    }
    y.castLeft = remaining;
  },
  fire(c) {
    const w = c.w;
    const e = c.e;
    const y = yardOf(e);
    endCastTeles(w, e);
    y.casting = false;
    let used = 0;
    const n = playerTargets(w, players);
    for (let i = 0; i < n; i++) {
      const s = shelterOf(w, e, y, players[i].x, players[i].y);
      if (s >= 0) used |= 1 << s;
      else enemyStrike(c, players[i], 1, HF.Aoe | HF.Spell);
    }
    if (P(c, 'killsSummons', 1) > 0) {
      for (let i = 0; i < w.actors.length; i++) {
        const a = w.actors[i];
        if (a.alive && a.team === TEAM_ENEMY && a.spawnedBy === e.id && shelterOf(w, e, y, a.x, a.y) < 0) killActor(w, a, null);
      }
    }
    // New Game Plus: a brazier that gave shelter is burnt out
    if (w.ngPlus && carrierParam(w, e, 'al_glutbecken', 'usedGoesOutNgPlus', 0) > 0) for (let i = 0; i < BRAZIERS; i++) if ((used & (1 << i)) !== 0) y.dousing[i] = 0.01;
    const p = tagOf(w, 'center');
    w.vfx(c.atk.vfx ?? 'al_scheiterhaufen_blast', p.x, p.y, 0, y.outer);
    w.emit({ t: 'shake', amount: 0.9, dur: 0.6 });
  },
  end(c) {
    yardOf(c.e).casting = false;
    endCastTeles(c.w, c.e);
  },
});

// ── al_becken_loeschen ───────────────────────────────────────────────────────

registerPatternCondition('al_becken_loeschen', (c, atk) => {
  const y = yardOf(c.e);
  let lit = 0;
  for (let i = 0; i < BRAZIERS; i++) if (y.lit[i] && y.dousing[i] <= 0) lit++;
  if (y.casting || lit <= (atk.params.minLit ?? 2)) return false;
  // not right before the pyre
  const attacks = c.def.attacks;
  for (let i = 0; i < attacks.length; i++) if (attacks[i].pattern === 'al_scheiterhaufen' && c.ai.cds[i] < 5) return false;
  return true;
});
registerAttackPattern('al_becken_loeschen', {
  begin(c) {
    const y = yardOf(c.e);
    let left = Math.max(1, Math.round(P(c, 'count', 1)));
    let lit = 0;
    for (let i = 0; i < BRAZIERS; i++) if (y.lit[i]) lit++;
    const from = c.w.rng.ai.int(0, BRAZIERS - 1);
    for (let k = 0; k < BRAZIERS && left > 0 && lit > P(c, 'minLit', 2); k++) {
      const i = (from + k) % BRAZIERS;
      const b = c.w.layout.tags[BRAZIER_TAGS[i]];
      if (!y.lit[i] || !b) continue;
      y.dousing[i] = c.atk.windup;
      y.relight[i] = P(c, 'relight', 20);
      c.w.vfx('al_brazier_out', b.x, b.y, 0, 1);
      c.w.telegraph({ k: 'circle', r: 1.2 }, b.x, b.y, 0, c.atk.windup, false, undefined, 'boss');
      left--;
      lit--;
    }
  },
  fire() {
    /* the brazier goes out through the mechanic al_glutbecken */
  },
});

// ── al_zehntausend ───────────────────────────────────────────────────────────

/** Waves across the whole arena, each from another side; the safe lanes are shown before the front starts. */
function legion(c: AttackCtx, dir: number, dur: number): void {
  const ai = c.ai;
  const w = c.w;
  const centre = tagOf(w, 'center');
  const len = P(c, 'length', 40);
  const width = P(c, 'width', 40);
  const gaps = Math.max(1, Math.round(P(c, 'gaps', 2)));
  const gapW = P(c, 'gapWidth', 3.5);
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  const x = centre.x - (cx * len) / 2;
  const y = centre.y - (cy * len) / 2;
  const lane = width / gaps;
  // keep every gap inside the yard
  const shift = (w.rng.ai.next() - 0.5) * Math.max(0, lane * 0.5 - gapW);
  ai.n[2] = dir;
  ai.n[3] = shift;
  teleExtra(c, { k: 'rect', len, width }, x, y, dir, dur, false);
  for (let k = 0; k < gaps; k++) {
    const lat = lane * (k + 0.5) - width / 2 - shift;
    w.telegraph({ k: 'rect', len, width: gapW }, x - cy * lat, y + cx * lat, dir, dur + len / Math.max(1, P(c, 'speed', 7)), false, undefined, 'soul');
  }
}
registerAttackPattern('al_zehntausend', {
  begin(c) {
    c.ai.n[4] = c.w.rng.ai.int(0, 3);
    legion(c, (c.ai.n[4] * Math.PI) / 2, c.atk.windup);
  },
  fire(c) {
    c.ai.n[0] = Math.max(1, Math.round(P(c, 'count', 3)));
    c.ai.n[1] = 0;
  },
  active(c) {
    const ai = c.ai;
    ai.n[1] -= c.dt;
    if (ai.n[1] > 0) return true;
    const centre = tagOf(c.w, 'center');
    const len = P(c, 'length', 40);
    const width = P(c, 'width', 40);
    telesEnd(c);
    const dir = ai.n[2];
    startLineWave(c, centre.x - (Math.cos(dir) * len) / 2, centre.y - (Math.sin(dir) * len) / 2, dir, len, width, Math.max(1, P(c, 'speed', 7)), 0, 1, Math.round(P(c, 'gaps', 2)), P(c, 'gapWidth', 3.5), ai.n[3]);
    // the ground stays marked until the front has crossed it: the far end is reached seconds after the first warning
    freeTelegraph(c, { k: 'rect', len, width }, centre.x - (Math.cos(dir) * len) / 2, centre.y - (Math.sin(dir) * len) / 2, dir, len / Math.max(1, P(c, 'speed', 7)));
    c.w.vfx(c.atk.vfx ?? 'al_ghost_legion', centre.x - (Math.cos(dir) * len) / 2, centre.y - (Math.sin(dir) * len) / 2, dir, width);
    ai.n[0]--;
    if (ai.n[0] <= 0) return false;
    // the next one comes from the opposite or a neighbouring side once this one is through
    ai.n[1] = Math.max(P(c, 'interval', 1.6), len / Math.max(1, P(c, 'speed', 7)) * 0.6);
    ai.n[4] = (ai.n[4] + 1 + c.w.rng.ai.int(0, 1)) % 4;
    legion(c, (ai.n[4] * Math.PI) / 2, ai.n[1]);
    return true;
  },
  end(c) {
    telesEnd(c);
  },
});
