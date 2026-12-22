/** Attacks of Nharos that run through his own attack state machine: maw, thousand hands, soul pull, chains, twins. */
import { DB } from '../../../data/registry';
import type { BossDef } from '../../../data/types';
import { spawnZone } from '../../abilities/zones';
import { DEG, P, atkStatuses, hitRect, playerTargets, retele, teleExtra, telesEnd } from '../../ai/patterns/lib';
import { addBuff, removeBuff } from '../../combat/buffs';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { landHit } from '../../combat/hits';
import { pullTowards } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyHitArc, enemyStrike, enemyTelegraph } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import { pushOut } from './hazards';
import { hide, mirror, mirrorOf, nharos, reveal } from './nharos_state';
import { able, alone, centerOf, dist2, putInFront, solid } from './util';

const players: Actor[] = [];

// ── fi_devour. n[0] victim (−1 none) · n[1] time inside · n[2] tick · n[3] damage when he was caught ─────────────
const MAW: { stat: 'damageTaken'; op: 'more'; value: number }[] = [{ stat: 'damageTaken', op: 'more', value: 0.5 }];
function inMaw(e: Actor, a: Actor): void {
  a.x = e.x + Math.cos(e.facing) * (e.radius + a.radius + 0.2);
  a.y = e.y + Math.sin(e.facing) * (e.radius + a.radius + 0.2);
  a.vx = a.vy = a.kx = a.ky = 0;
  a.facing = e.facing + Math.PI;
}
function spit(c: AttackCtx): void {
  const { w, e, ai } = c;
  const i = ai.n[0];
  ai.n[0] = -1;
  const s = nharos(w, e);
  s.swallowed = -1;
  removeBuff(e, 'fi_maw');
  const a = i >= 0 ? w.playerActor(i) : null;
  if (!a) return;
  reveal(w, a, a.x, a.y, 1);
  putInFront(w, a, e.x, e.y, e.facing, e.radius + P(c, 'spitDistance', 6));
  w.vfx('fi_devour_maw', a.x, a.y, e.facing, 2, a.id);
}
registerAttackPattern('fi_devour', {
  begin(c) {
    c.ai.n[0] = -1;
    const t = c.target;
    if (t) enemyTelegraphFollow(c, t, c.atk.windup);
  },
  windup(c, remaining) {
    const lock = P(c, 'lockTime', 0.4);
    if (remaining > lock) {
      if (c.target && !c.target.downed) {
        c.ai.aimX = c.target.x;
        c.ai.aimY = c.target.y;
        c.ai.aimDir = c.e.facing = Math.atan2(c.ai.aimY - c.e.y, c.ai.aimX - c.e.x);
      }
      c.ai.n[4] = 0;
    } else if (c.ai.n[4] === 0) {
      c.ai.n[4] = 1;
      retele(c, { k: 'circle', r: P(c, 'radius', 2.6) }, c.ai.aimX, c.ai.aimY, 0, remaining);
    }
  },
  fire(c) {
    const { w, e, ai } = c;
    ai.n[0] = -1;
    ai.n[1] = 0;
    ai.n[2] = 0;
    const r = P(c, 'radius', 2.6);
    w.vfx(c.atk.vfx ?? 'fi_devour_maw', ai.aimX, ai.aimY, ai.aimDir, r);
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!able(p) || !p.actor.targetable || p.actor.invulnT > 0) continue;
      const a = p.actor;
      if (dist2(a.x, a.y, ai.aimX, ai.aimY) > (r + a.radius) * (r + a.radius)) continue;
      ai.n[0] = i;
      const s = nharos(w, e);
      s.swallowed = i;
      ai.n[3] = 0;
      s.dealt[0] = s.dealt[1] = 0;
      hide(a);
      a.shield = 0;
      MAW[0].value = P(c, 'mawDamageTaken', 1.5) - 1;
      addBuff(e, 'fi_maw', 'Offener Schlund', 'maw:blood', MAW, P(c, 'maxDuration', 8) + 1, 1);
      const solo = alone(w);
      w.emit({ t: 'announce', text: 'Verschluckt', sub: solo ? 'Schlagt euch heraus' : 'Schlagt auf den Schlund, bis er ihn hergibt', style: 'warning' });
      return;
    }
  },
  active(c) {
    const { w, e, ai } = c;
    const i = ai.n[0];
    if (i < 0) return false;
    const a = w.playerActor(i);
    if (!a || !a.alive) return false;
    inMaw(e, a);
    a.targetable = false;
    ai.n[1] += c.dt;
    ai.n[2] += c.dt;
    const every = P(c, 'tickInterval', 0.5);
    const lonely = alone(w);
    if (ai.n[2] >= every) {
      ai.n[2] -= every;
      let dmg = c.amount;
      const share = a.maxHp * P(c, 'pctMaxHpPerTick', 0.03);
      if (w.playerCount() === 1) dmg = Math.max(0, Math.min(dmg, a.hp - share - a.maxHp * attackFloor(c)));
      const keep = a.invulnT;
      a.invulnT = 0;
      a.targetable = true;
      const room = w.playerCount() === 1 && a.hp - share <= a.maxHp * attackFloor(c);
      if (!room) {
        dealDamage(w, e, a, share, DTYPE_INDEX.shadow, HF.True | HF.Unavoidable | HF.NoReact | HF.Proc | HF.NoCrit | HF.Dot, c.atk.id, null);
        if (dmg > 0 && a.alive && !a.downed) dealDamage(w, e, a, dmg, DTYPE_INDEX.shadow, HF.Unavoidable | HF.NoReact | HF.Proc | HF.Dot, c.atk.id, null);
      }
      a.invulnT = keep;
      a.targetable = false;
    }
    const s = nharos(w, e);
    const need = e.maxHp * (lonely ? P(c, 'soloBreakPct', 0.008) : P(c, 'breakPct', 0.015));
    const done = lonely ? s.dealt[0] + s.dealt[1] : s.dealt[1 - i];
    return !(a.downed || done >= need || ai.n[1] >= P(c, 'maxDuration', 8));
  },
  end(c) {
    if (c.ai.n[0] >= 0) spit(c);
  },
});
const attackFloor = (c: AttackCtx): number => c.def.ai.params?.devourMinHpSolo ?? 0.3;
function enemyTelegraphFollow(c: AttackCtx, t: Actor, dur: number): void {
  c.ai.teleId = c.w.telegraph({ k: 'circle', r: P(c, 'radius', 2.6) }, t.x, t.y, 0, dur, true, t.id, 'boss');
}

// ── fi_thousand_hands: a chequerboard, then its other colour ─────────────────────────────────────────────────
// Only the fields around the players are marked and strike (n0 colour; ref = the marked fields).
const REACH = 11;
interface Field {
  cells: Int16Array;
  n: number;
}
const FIELDS: Field[] = [0, 1, 2, 3].map(() => ({ cells: new Int16Array(80), n: 0 }));
let nextField = 0;
function handsMark(w: World, boss: Actor, delay: number, colour: number, cell: number, r: number, amount: number, atk: AttackCtx['atk']): void {
  const c = centerOf(w);
  const cx = c.x;
  const cy = c.y;
  const f = FIELDS[nextField];
  nextField = (nextField + 1) % FIELDS.length;
  f.n = 0;
  const half = Math.ceil(r / cell);
  for (let j = -half; j < half; j++) {
    for (let i = -half; i < half; i++) {
      if (((i + j + colour) & 1) !== 0) continue;
      const x = cx + (i + 0.5) * cell;
      const y = cy + (j + 0.5) * cell;
      if (dist2(x, y, cx, cy) > r * r || !solid(w, x, y) || f.n >= f.cells.length / 2) continue;
      let close = false;
      for (let k = 0; k < 2; k++) {
        const a = w.playerActor(k);
        if (a && a.alive && !a.downed && dist2(a.x, a.y, x, y) < REACH * REACH) close = true;
      }
      if (!close) continue;
      f.cells[f.n * 2] = i;
      f.cells[f.n * 2 + 1] = j;
      f.n++;
      w.telegraph({ k: 'rect', len: cell - 0.2, width: cell - 0.2 }, x - cell / 2 + 0.1, y, 0, delay, true, undefined, 'boss');
    }
  }
  const d = w.schedule(delay, handsStrike);
  d.srcId = boss.id;
  d.x = cx;
  d.y = cy;
  d.radius = cell;
  d.amount = amount;
  d.dtype = atk.dtype;
  d.abilityId = atk.id;
  d.statuses = atkStatuses(atk);
  d.vfx = atk.vfx ?? null;
  d.ref = f;
}
function handsStrike(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const f = d.ref as Field;
  const n = playerTargets(w, players);
  for (let k = 0; k < n; k++) {
    const a = players[k];
    const i = Math.floor((a.x - d.x) / d.radius);
    const j = Math.floor((a.y - d.y) / d.radius);
    for (let q = 0; q < f.n; q++) {
      if (f.cells[q * 2] !== i || f.cells[q * 2 + 1] !== j) continue;
      if (a.invulnT > 0) break;
      dealDamage(w, src, a, d.amount, DTYPE_INDEX[d.dtype], HF.Aoe, d.abilityId, null);
      landHit(w, src, a, d.statuses, 0, 0, 0);
      break;
    }
  }
  w.vfx(d.vfx ?? 'fi_hands_field', d.x, d.y, 0, 22);
}
function handsWave(w: World, d: Delayed): void {
  const boss = w.getAlive(d.srcId);
  if (!boss || !boss.ai || boss.ai.phase > 3 || boss.invulnT > 1) return;
  const atk = (boss.enemyDef as BossDef).attacks.find((a) => a.id === d.abilityId);
  if (atk) handsMark(w, boss, d.n1, d.n0, d.radius, d.n2, d.amount, atk);
}
registerAttackPattern('fi_thousand_hands', {
  begin(c) {
    const { w, e, ai } = c;
    ai.n[0] = w.rng.ai.next() < 0.5 ? 0 : 1;
    const cell = P(c, 'cell', 4);
    const gap = P(c, 'waveInterval', 1.6);
    handsMark(w, e, c.atk.windup, ai.n[0], cell, P(c, 'radius', 22), c.amount, c.atk);
    for (let k = 1; k < P(c, 'waves', 2); k++) {
      const d = w.schedule(c.atk.windup + (k - 1) * gap, handsWave);
      d.srcId = e.id;
      d.abilityId = c.atk.id;
      d.amount = c.amount;
      d.radius = cell;
      d.n0 = (ai.n[0] + k) & 1;
      d.n1 = gap;
      d.n2 = P(c, 'radius', 22);
    }
  },
  fire() {},
});

// ── fi_soul_pull: a whirl at the place of the target. n[0] left · n[1] tick · n[2 / 3] centre · n[4] drained ────
registerAttackPattern('fi_soul_pull', {
  begin(c) {
    c.ai.n[2] = c.ai.aimX;
    c.ai.n[3] = c.ai.aimY;
    enemyTelegraph(c, { k: 'circle', r: P(c, 'radius', 8) }, c.ai.aimX, c.ai.aimY, 0, c.atk.windup);
  },
  fire(c) {
    const { ai } = c;
    ai.n[0] = P(c, 'duration', 2.5);
    ai.n[1] = P(c, 'tickInterval', 0.5);
    ai.n[4] = 0;
    teleExtra(c, { k: 'circle', r: P(c, 'innerRadius', 3) }, ai.n[2], ai.n[3], 0, ai.n[0]);
    c.w.vfx(c.atk.vfx ?? 'aura_soul', ai.n[2], ai.n[3], 0, P(c, 'radius', 8));
  },
  active(c) {
    const { w, ai } = c;
    ai.n[0] -= c.dt;
    ai.n[1] -= c.dt;
    const r = P(c, 'radius', 8);
    const inner = P(c, 'innerRadius', 3);
    const n = playerTargets(w, players);
    const strike = ai.n[1] <= 0;
    if (strike) ai.n[1] += P(c, 'tickInterval', 0.5);
    for (let i = 0; i < n; i++) {
      const a = players[i];
      const d = Math.sqrt(dist2(a.x, a.y, ai.n[2], ai.n[3]));
      if (d > r) continue;
      if (d > 0.3) pullTowards(w, a, ai.n[2], ai.n[3], P(c, 'pullSpeed', 4) * c.dt);
      if (!strike || d > inner + a.radius || a.invulnT > 0) continue;
      enemyStrike(c, a, 1, HF.Aoe | HF.Spell);
      if (ai.n[4] === 0) {
        ai.n[4] = 1;
        w.addSoulEnergy(-P(c, 'soulDrain', 15));
      }
    }
    if (ai.n[0] > 0) return true;
    telesEnd(c);
    return false;
  },
  end(c) {
    telesEnd(c);
  },
});

// ── fi_chain_lash: across the whole arena, and the chain stays ───────────────────────────────────────────────
const edge = { a: 0, b: 0 };
/** How far a line through (x, y) reaches inside the round arena, backwards and forwards. */
function chord(w: World, x: number, y: number, dir: number): void {
  const c = centerOf(w);
  const r = Math.min(w.layout.w, w.layout.h) / 2 - 2;
  const dx = x - c.x;
  const dy = y - c.y;
  const b = dx * Math.cos(dir) + dy * Math.sin(dir);
  const q = Math.sqrt(Math.max(1, b * b - (dx * dx + dy * dy - r * r)));
  edge.a = -b - q;
  edge.b = -b + q;
}
registerAttackPattern('fi_chain_lash', {
  begin(c) {
    const { w, e, ai } = c;
    chord(w, e.x, e.y, ai.aimDir);
    ai.n[0] = e.x + Math.cos(ai.aimDir) * edge.a;
    ai.n[1] = e.y + Math.sin(ai.aimDir) * edge.a;
    ai.n[2] = Math.min(P(c, 'length', 44), edge.b - edge.a);
    enemyTelegraph(c, { k: 'rect', len: ai.n[2], width: P(c, 'width', 1.8) }, ai.n[0], ai.n[1], ai.aimDir, c.atk.windup);
  },
  fire(c) {
    const { w, e, ai } = c;
    const width = P(c, 'width', 1.8);
    hitRect(c, ai.n[0], ai.n[1], ai.aimDir, ai.n[2], width / 2, 1, HF.Aoe | HF.Melee, P(c, 'knockback', 4));
    const mx = ai.n[0] + (Math.cos(ai.aimDir) * ai.n[2]) / 2;
    const my = ai.n[1] + (Math.sin(ai.aimDir) * ai.n[2]) / 2;
    w.vfx(c.atk.vfx ?? 'fi_chain_lash', mx, my, ai.aimDir, ai.n[2]);
    const def = DB.zones.find(c.atk.zone);
    if (!def) return;
    let oldest = -1;
    let n = 0;
    for (let i = 0; i < w.zones.length; i++) {
      const z = w.zones[i];
      if (!z.active || z.def !== def) continue;
      n++;
      if (oldest < 0 || z.life < w.zones[oldest].life) oldest = i;
    }
    if (n >= P(c, 'maxLingering', 3) && oldest >= 0) w.zones[oldest].life = 0;
    const z = spawnZone(w, def, e, mx, my, ai.n[2] / 2, P(c, 'lingerDuration', 4));
    z.team = TEAM_ENEMY;
    z.dir = ai.aimDir;
    z.width = width / 2;
    pushOut(w, z);
  },
});

// ── fi_twin_strike: two shapes, each strikes at „its“ player. n[0..2] / n[3..5] = origin and direction ─────────
function twin(c: AttackCtx, k: number, x: number, y: number): void {
  const { e, ai } = c;
  const dir = Math.atan2(y - e.y, x - e.x);
  const d = P(c, 'originDistance', 4);
  ai.n[k * 3] = x - Math.cos(dir) * d;
  ai.n[k * 3 + 1] = y - Math.sin(dir) * d;
  ai.n[k * 3 + 2] = dir;
  teleExtra(c, { k: 'cone', r: P(c, 'radius', 6), half: (P(c, 'angle', 110) / 2) * DEG }, ai.n[k * 3], ai.n[k * 3 + 1], dir, c.atk.windup);
}
registerAttackPattern('fi_twin_strike', {
  begin(c) {
    const { w, ai } = c;
    ai.n[6] = 0;
    const n = playerTargets(w, players);
    for (let i = 0; i < n; i++) twin(c, i, players[i].x, players[i].y);
    ai.n[6] = n;
    if (n !== 1) return;
    // alone the second shape strikes at the echo
    mirrorOf(w, players[0]);
    twin(c, 1, mirror.x, mirror.y);
    ai.n[6] = 2;
  },
  fire(c) {
    telesEnd(c);
    const { w, ai } = c;
    for (let k = 0; k < ai.n[6]; k++) {
      enemyHitArc(c, ai.n[k * 3], ai.n[k * 3 + 1], ai.n[k * 3 + 2], P(c, 'radius', 6), (P(c, 'angle', 110) / 2) * DEG, 1, HF.Aoe | HF.Melee);
      w.vfx(c.atk.vfx ?? 'slash_shadow', ai.n[k * 3], ai.n[k * 3 + 1], ai.n[k * 3 + 2], P(c, 'radius', 6));
    }
  },
  end(c) {
    telesEnd(c);
  },
});
