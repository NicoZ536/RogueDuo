/** Attack patterns of the Stimme der Leere (docs/regions/abgrund.md, E-a12 … E-a18). */
import { P, freeTelegraph, startWave, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { setBossSpecial } from '../../bosses/framework';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import type { Actor, Delayed } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { aiAttackAllowed, registerAttackPattern } from '../../enemies/ai';
import { enemyHitCircle, enemyHitLine } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import { tagAt } from './bosses';
import { castGhost, newTake, type Take } from './ghost';
import { startShift } from './gravity';
import { beginVerse, choir, endVerse, flipDirection, muteBoss, verseBroken } from './sereth';
import { dropSegments, fallenShare } from './segments';
import { DEG, ablePlayers, angDiff, lockAttack, standing } from './util';

// ── ab_widerhall ─────────────────────────────────────────────────────────────
registerPatternCondition('ab_widerhall', (c) => choir(c.w).take.atk >= 0);
registerAttackPattern('ab_widerhall', {
  begin(c) {
    // the silhouette carries the shapes and the damage; she herself is free again right away
    const s = choir(c.w);
    if (s.take.atk >= 0) castGhost(c.w, c.e, s.take, c.atk.dmg, c.atk.windup);
    s.take.atk = -1;
    c.ai.n[0] = 0;
  },
  fire() {},
});

// ── ab_quote_roots ───────────────────────────────────────────────────────────
/** Aim lines of the cast: angle and step (0 aimed, 1 neighbour, 2 outer). Per caster (echoes sing along). */
interface Roots {
  dir: number[];
  step: number[];
  n: number;
}
const roots = new WeakMap<Actor, Roots>();
function rootsOf(e: Actor): Roots {
  let r = roots.get(e);
  if (!r) roots.set(e, (r = { dir: [], step: [], n: 0 }));
  return r;
}
function addLine(r: Roots, dir: number, step: number): void {
  for (let i = 0; i < r.n; i++) if (Math.abs(angDiff(r.dir[i], dir)) < 10 * DEG) return;
  r.dir[r.n] = dir;
  r.step[r.n] = step;
  r.n++;
}
registerAttackPattern('ab_quote_roots', {
  begin(c) {
    const { w, e } = c;
    const r = rootsOf(e);
    r.n = 0;
    const side = Math.floor(P(c, 'count', 3) / 2);
    const ang = P(c, 'angle', 22) * DEG;
    // an echo repeats the aim it recorded
    const echo = e.passive;
    for (let s = 0; s <= side; s++) {
      if (echo) {
        addLine(r, c.ai.aimDir + s * ang, s);
        if (s > 0) addLine(r, c.ai.aimDir - s * ang, s);
        continue;
      }
      for (let i = 0; i < 2; i++) {
        const p = standing(w, i);
        if (!p) continue;
        const d = Math.atan2(p.y - e.y, p.x - e.x);
        addLine(r, d + s * ang, s);
        if (s > 0) addLine(r, d - s * ang, s);
      }
    }
    const len = P(c, 'length', 18);
    for (let i = 0; i < r.n; i++) teleExtra(c, { k: 'rect', len, width: P(c, 'width', 1.6) }, e.x, e.y, r.dir[i], c.atk.windup + r.step[i] * P(c, 'stagger', 0.3));
    c.ai.n[2] = e.x;
    c.ai.n[3] = e.y;
  },
  fire(c) {
    c.ai.n[0] = 0;
    c.ai.n[1] = 0;
  },
  active(c) {
    const { e, ai } = c;
    ai.n[1] -= c.dt;
    if (ai.n[1] > 0) return true;
    const r = rootsOf(e);
    const step = ai.n[0];
    const len = P(c, 'length', 18);
    let more = false;
    for (let i = 0; i < r.n; i++) {
      if (r.step[i] > step) more = true;
      if (r.step[i] !== step) continue;
      // (the hit line ends in a half circle: it must not reach past the drawn strip)
      enemyHitLine(c, ai.n[2], ai.n[3], r.dir[i], len - P(c, 'width', 1.6) / 2, P(c, 'width', 1.6) / 2);
      c.w.vfx(c.atk.vfx ?? 'pillar_nature', ai.n[2], ai.n[3], r.dir[i], len);
    }
    ai.n[0]++;
    ai.n[1] = P(c, 'stagger', 0.3);
    return more;
  },
  end(c, interrupted) {
    if (interrupted) telesEnd(c);
  },
});

// ── ab_leerensturz, ab_gravity_flip (normally driven by ab_kanzel_kippt) ─────
registerPatternCondition('ab_leerensturz', (c, atk) => fallenShare(c.w) < (atk.params.maxFallenPct ?? 0.4) - 0.05);
registerAttackPattern('ab_leerensturz', {
  begin(c) {
    dropSegments(c.w, c.w.rng.ai.int(P(c, 'segMin', 2), P(c, 'segMax', 3)), c.atk.windup, P(c, 'maxFallenPct', 0.4), 4);
  },
  fire() {},
});
registerAttackPattern('ab_gravity_flip', {
  begin(c) {
    startShift(c.w, flipDirection(c.w, c.ai.n[7]), c.atk.windup, P(c, 'duration', 6), P(c, 'pullSpeed', 2.5), 0.5, 0);
  },
  fire() {},
});

// ── ab_schlussvers ───────────────────────────────────────────────────────────
registerAttackPattern('ab_schlussvers', {
  begin(c) {
    const { w, e, ai } = c;
    beginVerse(w);
    // alone one has to walk from one crystal to the other
    if (ablePlayers(w) < 2) ai.atkT = Math.max(ai.atkT, P(c, 'soloWindup', c.atk.windup));
    ai.n[2] = ai.atkT;
    ai.n[3] = 0;
    e.invulnT = Math.max(e.invulnT, ai.atkT + 0.1);
    ai.n[0] = P(c, 'pulseInterval', 2.2) * 0.6;
    ai.n[1] = w.rng.ai.range(0, Math.PI * 2);
    w.vfx(c.atk.vfx ?? 'ab_verse_charge', e.x, e.y, 0, 3, e.id);
    const solo = w.playerCount() < 2;
    w.emit({
      t: 'announce',
      text: 'Schlussvers',
      sub: w.ngPlus ? 'Nur eine Resonanz bricht ihn!' : solo ? 'Bindet ein Seelenecho an einen Kristall und schlagt den anderen!' : 'Schlagt beide Kristalle – jeder einen!',
      style: 'warning',
    });
  },
  windup(c, remaining) {
    const { w, e, ai } = c;
    // she glides home while she sings
    const home = tagAt(w, 'boss');
    const dx = home.x - e.x;
    const dy = home.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 0.1) {
      const go = Math.min(d, 4 * c.dt);
      e.x += (dx / d) * go;
      e.y += (dy / d) * go;
    }
    setBossSpecial(w, remaining / ai.n[2], 'Schlussvers');
    if (verseBroken(w)) {
      endVerse(w, 1);
      muteBoss(w, e);
      return;
    }
    if (remaining < 1.4 && ai.n[3] === 0) {
      // the last line reaches everybody: the whole pulpit glows
      ai.n[3] = 1;
      teleExtra(c, { k: 'circle', r: 20 }, home.x, home.y, 0, remaining);
    }
    ai.n[0] -= c.dt;
    if (ai.n[0] > 0 || remaining < 0.8) return;
    ai.n[0] = P(c, 'pulseInterval', 2.2);
    ai.n[1] += 40 * DEG;
    const gaps = Math.round(P(c, 'pulseGaps', 3));
    startWave(c, e.x, e.y, e.radius, 20, 7, 0.5, P(c, 'pulseDmg', 0.6) / c.atk.dmg, gaps, 50 * DEG, ai.n[1]);
    freeTelegraph(c, { k: 'ring', r: 20, inner: e.radius }, e.x, e.y, ai.n[1], 0.5);
    w.vfx('nova_arcane_big', e.x, e.y, ai.n[1], 20, e.id);
  },
  fire(c) {
    const { w, e } = c;
    endVerse(w, 2);
    e.invulnT = Math.min(e.invulnT, 0);
    for (let i = 0; i < 2; i++) {
      const p = standing(w, i);
      if (p) dealDamage(w, e, p, Math.min(c.amount, p.maxHp * P(c, 'maxHpCap', 0.6)), DTYPE_INDEX.soul, HF.Aoe | HF.Unavoidable | HF.NoCrit | HF.NoScale | HF.True, c.atk.id, null);
    }
    w.vfx('nova_soul', e.x, e.y, 0, 20, e.id);
    dropSegments(w, Math.round(P(c, 'failSegments', 1)), 1, 1, 4);
  },
  end(c, interrupted) {
    telesEnd(c);
    if (interrupted) endVerse(c.w, 0);
  },
});

// ── ab_double_quote ──────────────────────────────────────────────────────────
const FORBIDDEN: readonly (readonly [string, string])[] = [['zitat_flut', 'zitat_frost'], ['zitat_flut', 'zitat_wurzel']];
/** May these two quotes be sung at once? */
export function quotesFit(a: string, b: string): boolean {
  for (const [x, y] of FORBIDDEN) if ((a === x && b === y) || (a === y && b === x)) return false;
  return a !== b;
}
const usable: number[] = [];
const take: Take = newTake();
function singQuote(w: World, e: Actor, idx: number, mul: number): void {
  const atk = e.enemyDef?.attacks[idx];
  const t = standing(w, w.rng.ai.int(0, 1)) ?? standing(w, 0) ?? standing(w, 1);
  if (!atk || !t) return;
  take.atk = idx;
  take.x = e.x;
  take.y = e.y;
  take.aimX = t.x;
  take.aimY = t.y;
  take.aimDir = Math.atan2(t.y - e.y, t.x - e.x);
  castGhost(w, e, take, mul, atk.windup);
}
function laterQuote(w: World, d: Delayed): void {
  const e = w.getAlive(d.srcId);
  if (e && w.time >= choir(w).muteUntil) singQuote(w, e, d.n0, d.amount);
}
registerAttackPattern('ab_double_quote', {
  begin(c) {
    const { w, e, ai } = c;
    ai.n[0] = ai.n[1] = -1;
    usable.length = 0;
    for (let i = 0; i < c.def.attacks.length; i++) if (c.def.attacks[i].params.quote && aiAttackAllowed(w, c.def, ai, c.def.attacks[i])) usable.push(i);
    if (usable.length < 2) return;
    const a = usable[w.rng.ai.int(0, usable.length - 1)];
    let n = 0;
    let b = -1;
    for (const i of usable) {
      if (!quotesFit(c.def.attacks[a].id, c.def.attacks[i].id)) continue;
      n++;
      if (w.rng.ai.next() < 1 / n) b = i;
    }
    ai.n[0] = a;
    ai.n[1] = b;
    w.vfx('ab_voices_gather', e.x, e.y, 0, 2, e.id);
    for (const i of [a, b]) if (i >= 0) w.emit({ t: 'env', change: `ab_quote_${c.def.attacks[i].params.quote}` });
    if (ai.phase < 2 && b >= 0) w.emit({ t: 'announce', text: 'Zwei Stimmen zugleich', style: 'warning' });
  },
  fire(c) {
    const { w, e, ai } = c;
    const s = choir(w);
    for (let k = 0; k < 2; k++) {
      const i = ai.n[k];
      if (i < 0) continue;
      const atk = c.def.attacks[i];
      lockAttack(e, i, atk.cooldown);
      const j = s.bag.indexOf(i);
      if (j >= 0) s.bag.splice(j, 1);
      s.sung |= 1 << (atk.params.quote ?? 0);
      if (k === 0) singQuote(w, e, i, c.atk.dmg);
      else {
        const d = w.schedule(P(c, 'stagger', 0.6), laterQuote);
        d.srcId = e.id;
        d.n0 = i;
        d.amount = c.atk.dmg;
      }
    }
    s.nextQuote = Math.max(s.nextQuote, w.time + QUOTE_GAP);
  },
});
const QUOTE_GAP = 7;

// ── ab_player_quotes (NG+) ───────────────────────────────────────────────────
/** Soul acts that only give (heal, shield, revive): she takes them for herself. */
export function givingAct(params: Record<string, number>): boolean {
  for (const k in params) if (/heal|shield|revive|restore|transfer/i.test(k)) return true;
  return false;
}
registerAttackPattern('ab_player_quotes', {
  begin(c) {
    const { w, e } = c;
    for (let k = 0; k < 2; k++) {
      const p = w.players[k] ?? w.players[0] ?? w.players[1];
      const act = p?.soulAct;
      const t = standing(w, 1 - k) ?? standing(w, k);
      const lead = c.atk.windup + k * 0.8;
      c.ai.n[k * 3] = 0;
      if (!p || !act || !t) continue;
      if (givingAct(act.params)) {
        c.ai.n[k * 3] = 2;
        freeTelegraph(c, { k: 'ring', r: 8, inner: e.radius }, e.x, e.y, 0, lead);
      } else {
        c.ai.n[k * 3] = 1;
        c.ai.n[k * 3 + 1] = t.x;
        c.ai.n[k * 3 + 2] = t.y;
        freeTelegraph(c, { k: 'circle', r: 5 }, t.x, t.y, 0, lead);
      }
      w.emit({ t: 'float', text: act.name, x: e.x, y: e.y - 1 - k, style: 'info' });
    }
  },
  fire(c) {
    c.ai.n[6] = 0;
    c.ai.n[7] = 0;
  },
  active(c) {
    const { w, e, ai } = c;
    ai.n[7] -= c.dt;
    if (ai.n[7] > 0) return true;
    const k = ai.n[6];
    if (ai.n[k * 3] === 1) {
      enemyHitCircle(c, ai.n[k * 3 + 1], ai.n[k * 3 + 2], 5);
      w.vfx('nova_soul', ai.n[k * 3 + 1], ai.n[k * 3 + 2], 0, 5);
    } else if (ai.n[k * 3] === 2) {
      startWave(c, e.x, e.y, e.radius, 8, 9);
      e.shield = Math.max(e.shield, e.maxHp * 0.02 * P(c, 'powerPct', 0.6));
      w.vfx('nova_soul', e.x, e.y, 0, 8, e.id);
    }
    ai.n[6]++;
    ai.n[7] = 0.8;
    return ai.n[6] < 2;
  },
});
