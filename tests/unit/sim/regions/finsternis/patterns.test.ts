/**
 * Every attack of the Finsternis roster, wardens and boss: it is announced before it hits and it only hits inside what
 * was announced. The room is full of probes, so whatever an attack touches is checked.
 */
import { describe, expect, it } from 'vitest';
import { BOSS_NHAROS, FI_ENEMIES, FI_HELPERS, FI_WARDENS } from '../../../../../src/data/content/enemies/finsternis';
import { FI_CUSTOM_PATTERNS } from '../../../../../src/data/content/enemies/finsternis/mechanics';
import type { BossDef, EnemyAttackDef, EnemyDef } from '../../../../../src/data/types';
import { isBossDef } from '../../../../../src/data/registry';
import { aiDamaged, initBrain } from '../../../../../src/sim/ai/brain';
import { pickAttack } from '../../../../../src/sim/ai/select';
import type { Actor } from '../../../../../src/sim/core/entities';
import { TEAM_ENEMY } from '../../../../../src/sim/core/entities';
import { getAiArchetype, registerAiArchetype } from '../../../../../src/sim/enemies/ai';
import { nharosOf } from '../../../../../src/sim/regions/finsternis/nharos_state';
import { Recorder, loadout, mkRoom, openRoom, probe, put, setInput, spawn, sturdy } from './kit';

const ALL: EnemyDef[] = [...FI_ENEMIES, ...FI_WARDENS, BOSS_NHAROS, ...FI_HELPERS];

/** Stands still, looks at player 0 and starts whatever is ready. */
registerAiArchetype('fi_t_stand' as never, {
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
  started: number;
  /** Hostile zones and when they were last on the ground: their last tick falls on the frame in which they vanish. */
  zones: Map<number, { x: number; y: number; r: number; t: number }>;
}
function shoot(def: EnemyDef, atk: EnemyAttackDef, phase: number, moving: boolean): Shot {
  const boss = isBossDef(def);
  const layout = def.id === 'boss_nharos' ? openRoom(52, 52) : openRoom(44, 32);
  const cx = layout.w / 2;
  const cy = layout.h / 2;
  const sim = mkRoom([{ ...loadout('vernichter'), soulAct: 'seelenstoss' }], layout, { level: 52, difficulty: ['wanderer', 'veteran', 'albtraum', 'verdammnis'][atk.minDifficulty ?? 0], ngPlus: !!atk.ngPlus });
  const w = sim.world;
  const player = sturdy(sim, 0);
  const gap = Math.max(0.6, Math.min(atk.range[1] - 0.3, Math.max(atk.range[0] + 0.6, 1.2)));
  const e = spawn(w, def.id, cx, cy);
  e.immortal = true;
  e.ai!.arch = getAiArchetype('fi_t_stand' as never)!;
  put(sim, 0, cx, cy + def.radius + 0.4 + gap, -Math.PI / 2);
  if (boss) e.hp = e.maxHp * (def.phases[phase].hpBelow - 0.02);
  for (let y = 2.5; y < layout.h - 2; y += 2.3) {
    for (let x = 2.5; x < layout.w - 2; x += 2.3) {
      if (Math.hypot(x - cx, y - cy) < def.radius + 1 || Math.hypot(x - player.x, y - player.y) < 1.2) continue;
      probe(w, x, y);
    }
  }
  const idx = def.attacks.indexOf(atk);
  const rec = new Recorder(sim);
  const zones: Shot['zones'] = new Map();
  let started = 0;
  let was = false;
  let t = 0;
  while (t < 26 && !(started >= 2 && !was && e.ai!.state === 0 && t > 6)) {
    rec.run(1 / 60, () => {
      for (const z of w.zones) if (z.active && z.team === TEAM_ENEMY) zones.set(z.id, { x: z.x, y: z.y, r: z.radius, t: sim.time });
      only(e, started < 2 ? idx : -1);
      nharosOf(w)?.cds.fill(99); // what runs beside the attacks is measured in nharos_mechanics.test.ts
      const on = e.ai!.state !== 0 && e.ai!.atkIdx === idx;
      if (on && !was) started++;
      was = on;
      if (moving) setInput(sim, 0, Math.sin(t * 1.3) * 0.5, Math.cos(t * 0.9) * 0.4, 0);
    });
    t += 1 / 60;
  }
  rec.run(6);
  return { rec, e, started, zones };
}
const PROJECTILES = new Set(['shot', 'spread', 'spiral', 'mortar', 'pull']);
/** Answered by a mechanic and measured there (mechanics.test.ts, nharos_mechanics.test.ts, roster.test.ts). */
const MECHANIC = new Set(['fi_toll_pulse', 'fi_devour', 'enrage']);
const background = (a: EnemyAttackDef): boolean => a.weight === 0 && !((a.params.priority ?? 0) > 0);

describe('finsternis: every attack is announced and hits only where it was announced', () => {
  for (const def of ALL) {
    for (const atk of def.attacks) {
      if (atk.dmg <= 0 || background(atk) || MECHANIC.has(atk.pattern) || atk.id === 'siegelecho_doppelt') continue;
      // the second phase of the colossus is fought by his halves (fi_koloss_haelfte, checked below)
      if (def.id === 'fi_mb_knochenkoloss' && !(def as BossDef).phases[0].attacks.includes(atk.id)) continue;
      const phase = isBossDef(def) ? Math.max(0, def.phases.findIndex((p) => p.attacks.includes(atk.id))) : 0;
      it(`${def.id}/${atk.id}`, () => {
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
          const outside = mine.filter((d) => !s.rec.announced(d, pad, 0.2, 5) && ![...s.zones.values()].some((z) => d.t - z.t < 0.05 && d.t >= z.t && Math.hypot(d.x - z.x, d.y - z.y) <= z.r + 0.6));
          expect(outside.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}@${d.t.toFixed(2)} ${d.amount.toFixed(0)}`)).toEqual([]);
        }
        expect(hits, 'hits nothing').toBeGreaterThan(0);
      }, 30000);
    }
  }
});

it('every custom pattern of the region belongs to an attack', () => {
  const used = new Set(ALL.flatMap((e) => e.attacks.map((a) => a.pattern)));
  expect(FI_CUSTOM_PATTERNS.filter((p) => !used.has(p))).toEqual([]);
});
