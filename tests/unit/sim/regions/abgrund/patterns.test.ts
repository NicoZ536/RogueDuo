/**
 * Every attack of the Abgrund roster, wardens and boss: it is announced before it hits and it only hits inside what
 * was announced. The room is full of probes, so whatever an attack touches is checked.
 */
import { describe, expect, it } from 'vitest';
import { AB_ALL_ENEMY_DEFS } from '../../../../../src/data/content/enemies/abgrund';
import type { EnemyAttackDef, EnemyDef } from '../../../../../src/data/types';
import { isBossDef } from '../../../../../src/data/registry';
import { getAiArchetype, getAttackPattern, registerAiArchetype } from '../../../../../src/sim/enemies/ai';
import { aiDamaged, initBrain } from '../../../../../src/sim/ai/brain';
import { pickAttack } from '../../../../../src/sim/ai/select';
import { applyStatusId } from '../../../../../src/sim/combat/status';
import type { Actor } from '../../../../../src/sim/core/entities';
import { TEAM_ENEMY } from '../../../../../src/sim/core/entities';
import { Recorder, loadout, mkRoom, openRoom, probe, put, setInput, spawn, sturdy } from './kit';

const real = (a: EnemyAttackDef): boolean => getAttackPattern(a.pattern) !== undefined;

/** Stands still, looks at player 0 and starts whatever is ready. */
registerAiArchetype('ab_t_stand' as never, {
  init: (c) => void initBrain(c),
  pickTarget: (c) => c.w.playerActor(0),
  onDamaged: aiDamaged,
  think(c) {
    if (c.target) pickAttack(c);
  },
});

/** Keep every attack but one on cooldown. */
function only(e: Actor, idx: number): void {
  const ai = e.ai!;
  for (let i = 0; i < ai.cds.length; i++) if (i !== idx) ai.cds[i] = 9;
  if (idx >= 0 && ai.state === 0) ai.cds[idx] = 0;
}

interface Shot {
  rec: Recorder;
  e: Actor;
  player: Actor;
  started: number;
  /** Hostile zones and when they were last on the ground: their last tick falls on the frame in which they vanish. */
  zones: Map<number, { x: number; y: number; r: number; t: number }>;
}
function shoot(def: EnemyDef, atk: EnemyAttackDef, phase: number, moving: boolean): Shot {
  const boss = isBossDef(def);
  const layout = openRoom(44, 32);
  const sim = mkRoom([{ ...loadout('vernichter'), soulAct: 'seelenstoss' }], layout, { level: 42, difficulty: atk.minDifficulty ? ['wanderer', 'veteran', 'albtraum', 'verdammnis'][atk.minDifficulty] : 'wanderer', ngPlus: !!atk.ngPlus });
  const w = sim.world;
  const player = sturdy(sim, 0);
  const at = { x: 22, y: 16 };
  const gap = Math.max(0.6, Math.min(atk.range[1] - 0.3, Math.max(atk.range[0] + 0.6, 1.2)));
  const e = spawn(w, def.id, at.x, at.y);
  e.immortal = true;
  e.ai!.arch = getAiArchetype('ab_t_stand' as never)!;
  put(sim, 0, at.x, at.y + def.radius + 0.4 + gap, -Math.PI / 2);
  if (boss) e.hp = e.maxHp * (def.phases[phase].hpBelow - 0.02);
  for (let y = 2.5; y < layout.h - 2; y += 2.1) {
    for (let x = 2.5; x < layout.w - 2; x += 2.1) {
      const i = Math.floor(y) * layout.w + Math.floor(x);
      if (![0, 7, 8].includes(layout.tiles[i]) || Math.hypot(x - at.x, y - at.y) < def.radius + 1 || Math.hypot(x - player.x, y - player.y) < 1.2) continue;
      probe(w, x, y);
    }
  }
  const idx = def.attacks.indexOf(atk);
  const rec = new Recorder(sim);
  let started = 0;
  let was = false;
  const zones: Shot['zones'] = new Map();
  let t = 0;
  // until the attack went off twice (or the time is up)
  const limit = 2;
  while (t < 26 && !(started >= limit && !was && e.ai!.state === 0 && t > 6)) {
    rec.run(1 / 60, () => {
      for (const z of w.zones) if (z.active && z.team === TEAM_ENEMY) zones.set(z.id, { x: z.x, y: z.y, r: z.radius, t: sim.time });
      only(e, started < limit ? idx : -1);
      const on = e.ai!.state !== 0 && e.ai!.atkIdx === idx;
      if (on && !was) started++;
      was = on;
      if (moving) setInput(sim, 0, Math.sin(t * 1.3) * 0.5, Math.cos(t * 0.9) * 0.4, 0);
    });
    t += 1 / 60;
  }
  rec.run(3);
  return { rec, e, player, started, zones };
}
const PROJECTILES = new Set(['shot', 'spread', 'burst', 'spiral', 'mortar', 'ab_echo_shot']);
const BIG = new Set(['ab_mirror_resonance', 'ab_schlussvers', 'ab_widerhall', 'ab_double_quote', 'ab_bond_line']);

describe('abgrund: every attack is announced and hits only where it was announced', () => {
  for (const def of AB_ALL_ENEMY_DEFS) {
    for (const atk of def.attacks) {
      if (!real(atk) || atk.dmg <= 0 || (atk.weight === 0 && !(atk.params.priority > 0) && atk.pattern !== 'enrage')) continue;
      if (atk.pattern === 'enrage') continue; // started by the clock (see mechanics.test.ts)
      if (BIG.has(atk.pattern)) continue; // answered by a mechanic (see mechanics.test.ts)
      const phase = isBossDef(def) ? def.phases.findIndex((p) => p.attacks.includes(atk.id)) : 0;
      it(atk.id, () => {
        let hits = 0;
        for (const moving of [false, true]) {
          const s = shoot(def, atk, phase, moving);
          expect(s.started, 'the attack never started').toBeGreaterThan(0);
          const mine = s.rec.damage.filter((d) => d.source === s.e.id && !d.dot && !d.inZone);
          hits += s.rec.damage.filter((d) => d.source === s.e.id && !d.dot).length;
          const hostile = s.rec.teles.filter((t) => t.hostile);
          if (mine.length > 0) {
            expect(hostile.length).toBeGreaterThan(0);
            expect(mine[0].t).toBeGreaterThan(hostile[0].t + 0.3);
          }
          const pad = 0.8 + (PROJECTILES.has(atk.pattern) ? 0.5 : 0);
          const outside = mine.filter((d) => !s.rec.announced(d, pad, 0.2, 4) && ![...s.zones.values()].some((z) => d.t - z.t < 0.05 && d.t >= z.t && Math.hypot(d.x - z.x, d.y - z.y) <= z.r + 0.6));
          expect(outside.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}@${d.t.toFixed(2)} ${d.amount.toFixed(0)}`)).toEqual([]);
        }
        expect(hits, 'hits nothing').toBeGreaterThan(0);
      }, 30000);
    }
  }
});

describe('abgrund: an avoided hit does not push', () => {
  /** How far the push of one attack carries a player who stands in it. */
  function pushed(enemy: string, attack: string, barrier: boolean): number {
    const def = AB_ALL_ENEMY_DEFS.find((d) => d.id === enemy)!;
    const layout = openRoom(44, 32);
    const sim = mkRoom([loadout('vernichter')], layout, { level: 42 });
    const p = sturdy(sim, 0);
    const e = spawn(sim.world, enemy, 22, 16);
    e.immortal = true;
    e.ai!.arch = getAiArchetype('ab_t_stand' as never)!;
    const idx = def.attacks.findIndex((a) => a.id === attack);
    put(sim, 0, 22, 16 + def.radius + 1.2 + def.attacks[idx].range[0], -Math.PI / 2);
    const rec = new Recorder(sim);
    let started = false;
    let far = 0;
    rec.run(def.attacks[idx].windup + 5, () => {
      only(e, started ? -1 : idx);
      if (e.ai!.state !== 0) started = true;
      if (barrier) applyStatusId(sim.world, p, 'barrier', 1, 5, null);
      far = Math.max(far, Math.hypot(p.kx, p.ky));
    });
    expect(started).toBe(true);
    return far;
  }
  for (const [enemy, attack] of [['ab_kettenschlepper', 'aufschlag'], ['ab_mb_risswandler', 'risssprung']] as const) {
    it(attack, () => {
      expect(pushed(enemy, attack, false)).toBeGreaterThan(1);
      expect(pushed(enemy, attack, true)).toBe(0);
    });
  }
});
