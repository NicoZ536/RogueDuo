/**
 * Attack patterns that take the whole arena: the storm and the crossing sand walls of the Sandverschlinger, the
 * writing and the brood call of the Skarabäenmutter (docs/regions/vergessene_wueste.md, section a).
 */
import { clampX, clampY, startLineWave } from '../../ai/patterns/lib';
import { registerPatternCondition } from '../../ai/select';
import { HF } from '../../combat/flags';
import { findFreeSpot, pullTowards } from '../../core/collision';
import type { Actor, Delayed } from '../../core/entities';
import type { World } from '../../core/world';
import { registerAttackPattern } from '../../enemies/ai';
import { enemyStrike } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';
import type { PlayerState } from '../../players/player';
import { inBelly } from './devourer';
import { lateCtx } from './late';
import { endMarks, marksOf, victims } from './marks';
import { hatchSacs, inscribe } from './mother';
import { gale, stormRaging } from './state';
import { markLee, sheltered } from './storm';
import { DEG, DT, dist2, dodging, spawnAdd, tagOf } from './util';

const scratch: Actor[] = [];
const P = (c: AttackCtx, name: string, dflt = 0): number => c.p(name, dflt);
const bossStyle = (e: Actor): 'boss' | 'danger' => (e.boss || e.miniboss ? 'boss' : 'danger');

// ── vw_sandstorm_waves ───────────────────────────────────────────────────────

const WARN = 0;
const BLOW = 1;
/** Delayed: n0 = waves left, n1 = stage, n2 = seconds left in it, n3 = tick timer, dir = wind, ref = attack. */
function blow(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  const g = gale(w);
  if (!src || !src.ai) {
    g.until = 0;
    w.emit({ t: 'env', change: 'vw_storm_off', hold: 'storm' });
    return;
  }
  const c = lateCtx(w, src, d.ref as AttackCtx['atk'], d.amount);
  const length = P(c, 'shadowLength', 5);
  const width = P(c, 'shadowWidth', 1.4);
  const dt = DT;
  d.n2 -= dt;
  if (d.n1 === BLOW) {
    d.n3 -= dt;
    const tick = d.n3 <= 0;
    if (tick) d.n3 += P(c, 'tickInterval', 0.5);
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p || !p.up || inBelly(w, i) || sheltered(w, p.actor, d.dir, length, width)) continue;
      const push = P(c, 'pushForce', 2) * dt;
      pullTowards(w, p.actor, p.actor.x + Math.cos(d.dir) * 5, p.actor.y + Math.sin(d.dir) * 5, push);
      if (tick) enemyStrike(c, p.actor, 1, HF.Aoe | HF.NoReact);
    }
  }
  if (d.n2 <= 0) {
    if (d.n1 === WARN) {
      d.n1 = BLOW;
      d.n2 = P(c, 'waveDuration', 4);
      d.n3 = 0;
      w.emit({ t: 'env', change: 'vw_storm_on', hold: 'storm' });
      w.vfx(c.atk.vfx ?? 'aura_sand_storm', w.layout.w / 2, w.layout.h / 2, d.dir, w.layout.w / 2);
    } else {
      d.n0--;
      w.emit({ t: 'env', change: 'vw_storm_off', hold: 'storm' });
      if (d.n0 <= 0) {
        g.until = 0;
        g.done++;
        return;
      }
      d.dir += P(c, 'turnDeg', 90) * DEG;
      d.n1 = WARN;
      d.n2 = P(c, 'gap', 2.5);
      announceWind(w, d.dir, length, width, d.n2, P(c, 'waveDuration', 4));
    }
  }
  g.until = Math.max(g.until, w.time + 0.1);
  d.fn = blow;
  d.t = 0;
}
function announceWind(w: World, dir: number, length: number, width: number, warn: number, wave: number): void {
  markLee(w, dir, length, width, warn + wave);
  w.vfx('wind_warn_sand', w.layout.w / 2, w.layout.h / 2, dir, Math.min(w.layout.w, w.layout.h) / 2, undefined, warn);
}
/** Let the storm loose without a roar (the attack itself, and the endless storm of his rage). */
export function startGale(w: World, boss: Actor, atk: AttackCtx['atk'], amount: number, dir: number): void {
  const d = w.schedule(0, blow);
  d.srcId = boss.id;
  d.amount = amount;
  d.ref = atk;
  d.dir = dir;
  d.n0 = Math.max(1, Math.round(atk.params.waves ?? 3));
  d.n1 = WARN;
  d.n2 = atk.params.announce ?? 3;
  gale(w).until = w.time + 1;
}
registerPatternCondition('vw_sandstorm_waves', (c) => !stormRaging(c.w));
registerAttackPattern('vw_sandstorm_waves', {
  begin(c) {
    // the direction is fixed (and shown) with the roar
    c.ai.n[5] = c.w.rng.ai.int(0, 3) * 90 * DEG;
    const warn = c.atk.windup + P(c, 'announce', 3);
    announceWind(c.w, c.ai.n[5], P(c, 'shadowLength', 5), P(c, 'shadowWidth', 1.4), warn, P(c, 'waveDuration', 4));
  },
  fire(c) {
    startGale(c.w, c.e, c.atk, c.amount, c.ai.n[5]);
    c.w.emit({ t: 'announce', text: 'Sandsturm', sub: 'Sucht den Windschatten hoher Regale und Stundengläser', style: 'warning' });
  },
});

// ── vw_cross_waves ───────────────────────────────────────────────────────────

/** Two walls of sand run against each other on parallel lanes; the alley between them stays free. */
registerAttackPattern('vw_cross_waves', {
  begin(c) {
    const w = c.w;
    const m = marksOf(c.ai);
    endMarks(w, m);
    const n = Math.min(4, Math.max(1, Math.round(P(c, 'count', 2))));
    const len = P(c, 'length', 30);
    const width = P(c, 'width', 6);
    const shift = P(c, 'lateralOffset', 7);
    // the first lane runs over the target, the second beside it (towards the middle of the arena), from the far end
    const mid = tagOf(w, 'center');
    const t = c.target;
    const dir = c.ai.aimDir;
    const nx = -Math.sin(dir);
    const ny = Math.cos(dir);
    const tx = t ? t.x : mid.x;
    const ty = t ? t.y : mid.y;
    const along = (tx - mid.x) * Math.cos(dir) + (ty - mid.y) * Math.sin(dir);
    const side = (mid.x - tx) * nx + (mid.y - ty) * ny >= 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const back = P(c, 'opposite', 1) > 0 && i % 2 === 1;
      const d = back ? dir + Math.PI : dir;
      const ox = tx - Math.cos(dir) * along + nx * side * shift * i;
      const oy = ty - Math.sin(dir) * along + ny * side * shift * i;
      m.x[i] = clampX(w, ox - Math.cos(d) * (len / 2));
      m.y[i] = clampY(w, oy - Math.sin(d) * (len / 2));
      m.dir[i] = d;
      m.tele[i] = w.telegraph({ k: 'rect', len, width }, m.x[i], m.y[i], d, c.atk.windup, true, undefined, bossStyle(c.e));
      m.n = i + 1;
    }
  },
  fire(c) {
    const m = marksOf(c.ai);
    const len = P(c, 'length', 30);
    const width = P(c, 'width', 6);
    const speed = P(c, 'speed', 9);
    for (let i = 0; i < m.n; i++) {
      startLineWave(c, m.x[i], m.y[i], m.dir[i], len, width, speed);
      c.w.vfx(c.atk.vfx ?? 'burst_sand_wave', m.x[i], m.y[i], m.dir[i], width);
      // the lane stays marked until the front has passed
      c.w.telegraph({ k: 'rect', len, width }, m.x[i], m.y[i], m.dir[i], len / speed, true, undefined, bossStyle(c.e));
    }
  },
  end(c) {
    endMarks(c.w, marksOf(c.ai));
  },
});

// ── vw_inscribe, vw_brood_call ───────────────────────────────────────────────

/** Circle on the farther player; whoever stands in it when it closes is written on (mechanic vw_inscribed). */
function inscribeAim(c: AttackCtx, dur: number): void {
  const m = marksOf(c.ai);
  endMarks(c.w, m);
  const n = victims(c, scratch);
  if (n === 0) return;
  let t = scratch[0];
  if (n > 1 && P(c, 'preferFarther', 1) > 0) {
    if (c.ai.n[4] === 0) c.ai.n[4] = dist2(scratch[1].x, scratch[1].y, c.e.x, c.e.y) > dist2(t.x, t.y, c.e.x, c.e.y) ? scratch[1].id : t.id;
    if (scratch[1].id === c.ai.n[4]) t = scratch[1];
  }
  m.x[0] = t.x;
  m.y[0] = t.y;
  m.tele[0] = c.w.telegraph({ k: 'circle', r: P(c, 'radius', 2.5) }, t.x, t.y, 0, dur, true, undefined, bossStyle(c.e));
  m.n = 1;
  m.draw = c.w.time + 0.12;
}
registerAttackPattern('vw_inscribe', {
  begin(c) {
    c.ai.n[4] = 0;
    inscribeAim(c, c.atk.windup);
  },
  windup(c, remaining) {
    if (c.atk.windup - remaining <= P(c, 'trackUntil', 0.6) && c.w.time >= marksOf(c.ai).draw) inscribeAim(c, remaining);
  },
  fire(c) {
    const m = marksOf(c.ai);
    if (m.n === 0) return;
    const r = P(c, 'radius', 2.5);
    c.w.vfx(c.atk.vfx ?? 'cast_nature_inscribe', m.x[0], m.y[0], 0, r);
    let best: PlayerState | null = null;
    let bd = Infinity;
    for (let i = 0; i < 2; i++) {
      const p = c.w.players[i];
      if (!p || !p.up || dodging(p.actor)) continue;
      const d = dist2(p.actor.x, p.actor.y, m.x[0], m.y[0]);
      if (d <= (r + p.actor.radius) * (r + p.actor.radius) && d < bd) {
        bd = d;
        best = p;
      }
    }
    if (best) inscribe(c.w, c.e, best);
  },
  end(c) {
    endMarks(c.w, marksOf(c.ai));
  },
});

/** Hatch up to `sacs` egg sacs at once; without any left the brood crawls out of the rubble beside her. */
registerAttackPattern('vw_brood_call', {
  fire(c) {
    const w = c.w;
    w.vfx(c.atk.vfx ?? 'nova_nature_call', c.e.x, c.e.y, 0, 6, c.e.id);
    const cap = P(c, 'cap', 12);
    if (hatchSacs(w, c.e, Math.round(P(c, 'sacs', 2)), P(c, 'hatchTime', 3), Math.round(P(c, 'count', 3)), cap) > 0) return;
    const n = Math.round(P(c, 'fallbackCount', 3));
    for (let i = 0; i < n; i++) {
      const a = c.e.facing + Math.PI + (i - (n - 1) / 2) * 0.7;
      const s = findFreeSpot(w, c.e.x + Math.cos(a) * (c.e.radius + 2), c.e.y + Math.sin(a) * (c.e.radius + 2), 0.4, 4);
      spawnAdd(w, c.atk.summon ?? 'vw_buchkaefer', s.x, s.y, c.e, 1);
    }
  },
});
