/**
 * Der Sandverschlinger, part 1: "Verschlingen" (vw_devour), the turning floor ring (vw_turning_ring) and the vortex
 * of phase III (vw_maelstrom). Part 2 — the name — lives in ./name.
 */
import { DB } from '../../../data/registry';
import type { EnemyAttackDef } from '../../../data/types';
import { applyStatusId } from '../../combat/status';
import { addBuff } from '../../combat/buffs';
import { killActor, dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { brainOf } from '../../ai/brain';
import { mechState, mp, setBossSpecial } from '../../bosses/framework';
import { moveActor, pullTowards, teleportActor } from '../../core/collision';
import type { Actor } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import type { World } from '../../core/world';
import { registerBossMechanic, registerBossPhaseScript } from '../../enemies/boss';
import type { PlayerState } from '../../players/player';
import { piece, stunBoss } from '../versunkenes_reich/util';
import { comeUp } from './state';
import { DEG, angleGap, bindProp, breakProp, dist2, mod, moveProp, pctHit, propAlive, spawnAdd, spitOut, tagOf } from './util';

// ── Verschlingen ─────────────────────────────────────────────────────────────

const DEVOUR = 'vw_devour';
interface Meal {
  room: number;
  boss: number;
  /** Swallowed player (-1 = nobody), seconds left (-1 = just swallowed), tick timer. */
  player: number;
  t: number;
  tick: number;
  /** Damage done to the throat from outside / to the belly from inside. */
  throat: number;
  belly: number;
  adds: number[];
  /** Sim time until which a player cannot be swallowed again. */
  safe: [number, number];
  atk: EnemyAttackDef | null;
}
const meals = new WeakMap<World, Meal>();
/** Hits into the glowing throat (half angle around the boss's facing) count double. */
const THROAT_HALF = 55 * DEG;
function meal(w: World): Meal {
  let m = meals.get(w);
  if (m && m.room === w.layout.roomId) return m;
  m = { room: w.layout.roomId, boss: 0, player: -1, t: 0, tick: 0, throat: 0, belly: 0, adds: [], safe: [0, 0], atk: null };
  meals.set(w, m);
  const own = m;
  w.damageWatchers.push({
    onDamage(world, src, tgt, amount) {
      if (own.player < 0 || meals.get(world) !== own || !src || !src.player) return;
      if (src.player.index === own.player) {
        if (own.adds.includes(tgt.id)) own.belly += amount;
      } else if (tgt.id === own.boss) {
        own.throat += angleGap(Math.atan2(src.y - tgt.y, src.x - tgt.x), tgt.facing) <= THROAT_HALF ? amount * 2 : amount;
      }
    },
  });
  return m;
}
/** Is this player inside the worm right now? Arena-wide effects spare him. */
export function inBelly(w: World, player: number): boolean {
  const m = meals.get(w);
  return !!m && m.room === w.layout.roomId && m.player === player;
}
export function chewing(w: World): boolean {
  const m = meals.get(w);
  return !!m && m.room === w.layout.roomId && m.player >= 0;
}
export function canSwallow(w: World, _boss: Actor, p: PlayerState): boolean {
  const m = meal(w);
  return m.player < 0 && m.safe[p.index] <= w.time && !!w.layout.tags.belly;
}
export function swallow(w: World, boss: Actor, p: PlayerState, atk: EnemyAttackDef): void {
  const m = meal(w);
  m.boss = boss.id;
  m.player = p.index;
  m.t = -1;
  m.throat = m.belly = 0;
  m.adds.length = 0;
  m.atk = atk;
  const b = tagOf(w, 'belly');
  teleportActor(w, p.actor, b.x, b.y);
  w.vfx('burst_sand_swallow', b.x, b.y, 0, 2);
  const other = w.players[1 - p.index];
  w.emit({ t: 'announce', text: 'Verschlungen!', sub: other && other.up ? 'Trefft die leuchtende Kehle' : 'Zerschlage, was sich im Leib regt', style: 'warning' });
}
function release(w: World, boss: Actor, m: Meal, freed: boolean, stagger: number, taken: number, immunity: number): void {
  const p = w.players[m.player];
  const dir = boss.facing;
  if (p) {
    spitOut(w, p.actor, boss.x + Math.cos(dir) * boss.radius, boss.y + Math.sin(dir) * boss.radius, dir, 6);
    m.safe[m.player] = w.time + immunity;
    w.vfx('explosion_sand_big', p.actor.x, p.actor.y, 0, 2, p.actor.id);
  }
  m.player = -1;
  for (const id of m.adds) {
    const a = w.getAlive(id);
    if (a) killActor(w, a, null);
  }
  m.adds.length = 0;
  boss.ai && (boss.ai.weakHalf = 0);
  setBossSpecial(w, -1);
  if (!freed || !boss.alive) return;
  stunBoss(w, boss, stagger);
  addBuff(boss, 'vw_ausgespien', 'Würgt', 'vulnerable:gold', mod('damageTaken', 'more', taken), stagger, 1, 1, true);
  w.emit({ t: 'announce', text: 'Ausgespien!', style: 'objective' });
}
registerBossMechanic(DEVOUR, {
  onEnter(c) {
    meal(c.w);
  },
  tick(c) {
    const { w, boss } = c;
    const m = meal(w);
    if (m.player < 0) return;
    const p = w.players[m.player];
    const immunity = mp(c, DEVOUR, 'immunityAfter', 20);
    if (!p || !p.up) return release(w, boss, m, false, 0, 0, immunity);
    if (m.t < 0) {
      m.t = mp(c, DEVOUR, 'bellyDuration', 6);
      m.tick = mp(c, DEVOUR, 'bellyTickInterval', 1);
      const n = Math.round(mp(c, DEVOUR, 'bellyAdds', 3));
      const b = tagOf(w, 'belly');
      for (let k = 0; k < n; k++) {
        const a = (k * Math.PI * 2) / n + 0.5;
        const add = spawnAdd(w, 'vw_buchkaefer', b.x + Math.cos(a) * 2.4, b.y + Math.sin(a) * 2.4, boss, 0.3);
        if (add) m.adds.push(add.id);
      }
    }
    // he chews: stays up, stays put, turns after nobody
    comeUp(w, boss);
    if (boss.ai) {
      boss.ai.gcd = Math.max(boss.ai.gcd, 0.4);
      boss.ai.weakHalf = THROAT_HALF;
      boss.ai.weakDir = 0;
      boss.ai.weakMul = 1;
    }
    if (w.tick % 30 === 0) w.vfx('aura_soul_throat', boss.x + Math.cos(boss.facing) * boss.radius, boss.y + Math.sin(boss.facing) * boss.radius, 0, 1.4, boss.id);
    m.t -= c.dt;
    m.tick -= c.dt;
    if (m.tick <= 0 && m.atk) {
      m.tick += mp(c, DEVOUR, 'bellyTickInterval', 1);
      dealDamage(w, boss, p.actor, boss.stats[S.weaponDamage] * m.atk.dmg, DTYPE_INDEX[m.atk.dtype], HF.Unavoidable | HF.NoReact | HF.NoCrit, m.atk.id, null);
      if (!p.up) return release(w, boss, m, false, 0, 0, immunity);
    }
    const done = m.throat / (boss.maxHp * mp(c, DEVOUR, 'throatHpPct', 0.025)) + m.belly / (boss.maxHp * mp(c, DEVOUR, 'soloBellyHpPct', 0.015));
    let brood = m.adds.length;
    for (const id of m.adds) if (!w.getAlive(id)) brood--;
    setBossSpecial(w, Math.min(1, done), 'Kehle');
    if (done >= 1 || (brood === 0 && m.adds.length > 0)) {
      release(w, boss, m, true, mp(c, DEVOUR, 'spitStagger', 3), mp(c, DEVOUR, 'spitDamageTaken', 0.25), immunity);
    } else if (m.t <= 0) {
      pctHit(w, p.actor, mp(c, DEVOUR, 'failDmgPctMaxHp', 0.3), 'physical', HF.Unavoidable | HF.NoCrit, boss, 'verschlingen');
      release(w, boss, m, false, 0, 0, immunity);
    }
  },
  onLeave(c) {
    const m = meal(c.w);
    if (m.player >= 0) release(c.w, c.boss, m, false, 0, 0, 5);
  },
});

// ── the turning ring ─────────────────────────────────────────────────────────

const RING = 'vw_turning_ring';
const SHELVES = ['shelf1', 'shelf2', 'shelf3', 'shelf4', 'shelf5', 'shelf6'] as const;
export const SYLLABLE_TAGS = ['syl1', 'syl2', 'syl3', 'syl4', 'syl5', 'syl6'] as const;
const RING_SHELF = 'vw_bookshelf';
/** Inner edge of the ring in metres from the centre (the outer one is the wall). */
const RING_IN = 9.6;
interface Ring {
  room: number;
  /** Layout prop indices of the shelves that ride along. */
  shelves: number[];
}
const rings = new WeakMap<World, Ring>();
function ringOf(w: World): Ring {
  let r = rings.get(w);
  if (r && r.room === w.layout.roomId) return r;
  r = { room: w.layout.roomId, shelves: [] };
  rings.set(w, r);
  for (let k = 0; k < SHELVES.length; k++) {
    const t = w.layout.tags[SHELVES[k]];
    if (!t) continue;
    for (let i = 0; i < w.layout.props.length; i++) {
      const p = w.layout.props[i];
      if (p.def !== RING_SHELF || dist2(p.x, p.y, t.x, t.y) > 0.5) continue;
      r.shelves.push(i);
      bindProp(w, i); // players cannot break them, only the dune roller does
    }
  }
  // from Verdammnis on the hall has already lost two of its shelves
  const diff = DB.difficulties.find(w.difficultyId);
  if (diff && diff.order >= 3) for (const i of r.shelves.splice(4)) breakProp(w, i);
  w.rebuildShotGrid();
  return r;
}
const spin = { x: 0, y: 0 };
function turn(cx: number, cy: number, x: number, y: number, a: number): void {
  const dx = x - cx;
  const dy = y - cy;
  spin.x = cx + dx * Math.cos(a) - dy * Math.sin(a);
  spin.y = cy + dx * Math.sin(a) + dy * Math.cos(a);
}
/** step 0 rest / 1 announced / 2 turning · t = seconds in it · n[0] direction · n[1] metres of announcement. */
registerBossMechanic(RING, {
  onEnter(c) {
    const s = mechState(c.boss, RING);
    if (s.step === 0) s.t = mp(c, RING, 'firstDelay', 12);
    ringOf(c.w);
  },
  tick(c) {
    const { w } = c;
    const s = mechState(c.boss, RING);
    const mid = tagOf(w, 'center');
    s.t -= c.dt;
    if (s.step === 0) {
      if (s.t > 0) return;
      s.step = 1;
      s.t = mp(c, RING, 'announce', 3);
      s.n[0] = w.rng.ai.next() < 0.5 ? -1 : 1;
      const outer = w.layout.tags.segment1 ? Math.sqrt(dist2(w.layout.tags.segment1.x, w.layout.tags.segment1.y, mid.x, mid.y)) + 4 : 18;
      w.telegraph({ k: 'ring', r: outer, inner: RING_IN }, mid.x, mid.y, s.n[0] > 0 ? 0 : Math.PI, s.t, false, undefined, 'hazard');
      w.emit({ t: 'announce', text: 'Der Boden dreht sich', style: 'warning' });
      return;
    }
    if (s.step === 1) {
      if (s.t > 0) return;
      s.step = 2;
      s.t = mp(c, RING, 'moveTime', 3);
      w.emit({ t: 'shake', amount: 0.25, dur: s.t });
      return;
    }
    const total = mp(c, RING, 'moveTime', 3);
    const a = ((mp(c, RING, 'stepDeg', 60) * DEG) / total) * c.dt * s.n[0];
    const in2 = RING_IN * RING_IN;
    const belly = w.layout.tags.belly;
    const announce = w.tick % 6 === 0 || s.t <= 0;
    for (const i of ringOf(w).shelves) {
      if (!propAlive(w, i)) continue;
      const p = w.layout.props[i];
      turn(mid.x, mid.y, p.x, p.y, a);
      moveProp(w, i, spin.x, spin.y, p.rot + a, announce);
    }
    for (let i = 0; i < w.actors.length; i++) {
      const u = w.actors[i];
      if (!u.alive || u.flying || u.boss || dist2(u.x, u.y, mid.x, mid.y) < in2) continue;
      if (belly && dist2(u.x, u.y, belly.x, belly.y) < 36) continue;
      turn(mid.x, mid.y, u.x, u.y, a);
      moveActor(w, u, spin.x - u.x, spin.y - u.y);
    }
    for (let i = 0; i < w.zones.length; i++) {
      const z = w.zones[i];
      if (!z.active || z.attachId !== 0 || dist2(z.x, z.y, mid.x, mid.y) < in2) continue;
      turn(mid.x, mid.y, z.x, z.y, a);
      z.x = spin.x;
      z.y = spin.y;
    }
    const diff = DB.difficulties.find(w.difficultyId);
    if (diff && diff.order >= mp(c, RING, 'platesRideMinDifficulty', 1)) {
      for (const tag of SYLLABLE_TAGS) {
        const it = piece(w, tag, 'plate');
        if (!it) continue;
        turn(mid.x, mid.y, it.x, it.y, a);
        it.x = spin.x;
        it.y = spin.y;
      }
    }
    if (s.t > 0) return;
    s.step = 0;
    s.t = mp(c, RING, 'interval', 20) - mp(c, RING, 'announce', 3) - total;
    w.rebuildShotGrid();
  },
});

// ── the vortex ───────────────────────────────────────────────────────────────

const VORTEX = 'vw_maelstrom';
const ISLANDS = ['island1', 'island2', 'island3', 'island4', 'island5', 'island6'] as const;
interface Vortex {
  room: number;
  /** State of the six anchors: 0 sunk, 1 standing, 2 crumbling, 3 rising. */
  up: number[];
  tele: number[];
  /** Permanent mark of the grinding core. */
  core: number;
}
const vortices = new WeakMap<World, Vortex>();
/** Safe ground of the vortex (standing or crumbling island). */
export function onIsland(w: World, x: number, y: number, r: number): boolean {
  const v = vortices.get(w);
  if (!v || v.room !== w.layout.roomId) return false;
  for (let i = 0; i < ISLANDS.length; i++) {
    const t = w.layout.tags[ISLANDS[i]];
    if (t && (v.up[i] === 1 || v.up[i] === 2) && dist2(x, y, t.x, t.y) <= r * r) return true;
  }
  return false;
}
export const glowing = new WeakMap<World, boolean>();
function mark(w: World, v: Vortex, i: number, r: number, dur: number): void {
  if (v.tele[i]) w.telegraphEnd(v.tele[i]);
  const t = w.layout.tags[ISLANDS[i]];
  v.tele[i] = t ? w.telegraph({ k: 'circle', r }, t.x, t.y, 0, dur, false, undefined, 'soul') : 0;
}
/** t = seconds until the next swap · t2 = announcement left · n[0..1] sand timers · n[2] tick of the core. */
registerBossMechanic(VORTEX, {
  onEnter(c) {
    const { w, boss } = c;
    const s = mechState(boss, VORTEX);
    const v: Vortex = { room: w.layout.roomId, up: [0, 0, 0, 0, 0, 0], tele: [0, 0, 0, 0, 0, 0], core: 0 };
    vortices.set(w, v);
    s.t = mp(c, VORTEX, 'swapInterval', 20);
    s.t2 = 0;
    s.n[2] = 2; // time to get out of the middle
    const active = Math.round(mp(c, VORTEX, 'activeIslands', 3));
    const first = w.rng.ai.int(0, 5);
    for (let k = 0; k < active; k++) {
      const i = (first + k * 2) % 6;
      v.up[i] = 1;
      mark(w, v, i, mp(c, VORTEX, 'islandRadius', 3.5), s.t + 5);
    }
    v.core = w.telegraph({ k: 'circle', r: mp(c, VORTEX, 'coreRadius', 4.5) }, boss.x, boss.y, 0, 3600, true, undefined, 'hazard');
    w.vfx('aura_sand_maelstrom', boss.x, boss.y, 0, 16, boss.id);
    w.emit({ t: 'announce', text: 'Der Strudel öffnet sich', sub: 'Die türkisen Inseln tragen euch', style: 'warning' });
  },
  tick(c) {
    const { w, boss } = c;
    const s = mechState(boss, VORTEX);
    const v = vortices.get(w);
    if (!v) return;
    const r = mp(c, VORTEX, 'islandRadius', 3.5);
    const interval = mp(c, VORTEX, 'swapInterval', 20);
    const announce = mp(c, VORTEX, 'swapAnnounce', 3);
    s.t -= c.dt;
    if (s.t <= announce && s.t2 === 0) {
      s.t2 = 1;
      const down = pickIsland(w, v, 1);
      const next = pickIsland(w, v, 0);
      if (down >= 0 && next >= 0) {
        v.up[down] = 2;
        v.up[next] = 3;
        mark(w, v, next, r, announce + interval + 1);
        const t = tagOf(w, ISLANDS[down]);
        w.vfx('ground_crack_sand', t.x, t.y, 0, r);
        w.emit({ t: 'float', text: 'Insel versinkt', x: t.x, y: t.y, style: 'bad' });
      }
    }
    if (s.t <= 0) {
      s.t += interval;
      s.t2 = 0;
      for (let i = 0; i < 6; i++) {
        if (v.up[i] === 2) {
          v.up[i] = 0;
          if (v.tele[i]) w.telegraphEnd(v.tele[i]);
          v.tele[i] = 0;
        } else if (v.up[i] === 3) v.up[i] = 1;
        if (v.up[i] === 1) mark(w, v, i, r, interval + 1);
      }
    }
    const mid = tagOf(w, 'center');
    const core = mp(c, VORTEX, 'coreRadius', 4.5);
    s.n[2] -= c.dt;
    const tick = s.n[2] <= 0;
    if (tick) s.n[2] += 0.5;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p || !p.up || inBelly(w, i)) continue;
      const a = p.actor;
      const d = dist2(a.x, a.y, mid.x, mid.y);
      if (tick && d < core * core && p.dashT <= 0) pctHit(w, a, mp(c, VORTEX, 'coreDmgPctMaxHp', 0.08) * 0.5, 'physical', HF.NoReact | HF.NoCrit | HF.Proc, boss, 'strudel');
      if (onIsland(w, a.x, a.y, r) || (glowing.get(w) && onPlate(w, a.x, a.y))) {
        s.n[i] = 0;
        continue;
      }
      if (d > (boss.radius + 0.5) ** 2) pullTowards(w, a, mid.x, mid.y, mp(c, VORTEX, 'pull', 2.2) * c.dt);
      s.n[i] += c.dt;
      if (s.n[i] >= mp(c, VORTEX, 'sandedEvery', 2)) {
        s.n[i] = 0;
        applyStatusId(w, a, 'sanded', 1, 0, boss);
      }
    }
  },
  onLeave(c) {
    const v = vortices.get(c.w);
    if (v) {
      for (const id of v.tele) if (id) c.w.telegraphEnd(id);
      c.w.telegraphEnd(v.core);
    }
    vortices.delete(c.w);
  },
});
function pickIsland(w: World, v: Vortex, state: number): number {
  let n = 0;
  let out = -1;
  for (let i = 0; i < 6; i++) if (v.up[i] === state && w.rng.ai.next() < 1 / ++n) out = i;
  return out;
}
function onPlate(w: World, x: number, y: number): boolean {
  for (let i = 0; i < w.interactables.length; i++) {
    const it = w.interactables[i];
    if (it.active && it.highlight && it.tag.startsWith('syl') && dist2(it.x, it.y, x, y) < 2.6) return true;
  }
  return false;
}

// ── phase scripts ────────────────────────────────────────────────────────────

registerBossPhaseScript('vw_sv_rise', ({ w, boss }) => {
  comeUp(w, boss);
  const m = tagOf(w, 'center');
  teleportActor(w, boss, m.x, m.y);
  boss.facing = Math.PI / 2;
  w.vfx('explosion_sand_big', m.x, m.y, 0, 5);
  w.emit({ t: 'shake', amount: 0.8, dur: 1.5 });
});
registerBossPhaseScript('vw_sv_maelstrom', ({ w, boss }) => {
  comeUp(w, boss);
  const m = tagOf(w, 'center');
  teleportActor(w, boss, m.x, m.y);
  const b = boss.ai ? brainOf(boss.ai) : null;
  if (b) b.n[6] = w.time + 4 + 6; // the first storm follows six seconds after the entrance
  w.vfx('nova_sand_big', m.x, m.y, 0, 8);
  w.emit({ t: 'shake', amount: 0.8, dur: 1.5 });
});
