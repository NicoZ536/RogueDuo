/**
 * Every attack of the desert's roster, wardens and boss: it is announced before it hits and it only hits inside what
 * was announced. The room is full of probes, so whatever an attack touches is checked.
 */
import { describe, expect, it } from 'vitest';
import { VW_BOSSES, VW_ENEMIES } from '../../../../../src/data/content/enemies/vergessene_wueste';
import { isBossDef } from '../../../../../src/data/registry';
import type { EnemyAttackDef, EnemyDef } from '../../../../../src/data/types';
import { aiDamaged, initBrain } from '../../../../../src/sim/ai/brain';
import { pickAttack } from '../../../../../src/sim/ai/select';
import { TEAM_ENEMY, type Actor } from '../../../../../src/sim/core/entities';
import { getAiArchetype, getAttackPattern, registerAiArchetype } from '../../../../../src/sim/enemies/ai';
import { Tile } from '../../../../../src/sim/api';
import { Recorder, arenaOf, loadout, mkRoom, openRoom, probe, put, setInput, spawn, sturdy } from './kit';

/** Stands still, looks at player 0 and starts whatever is ready. */
registerAiArchetype('vw_t_stand' as never, {
  init: (c) => void initBrain(c),
  pickTarget: (c) => c.w.playerActor(0),
  onDamaged: aiDamaged,
  think(c) {
    if (c.target) pickAttack(c);
  },
});
function only(e: Actor, idx: number): void {
  const ai = e.ai!;
  for (let i = 0; i < ai.cds.length; i++) if (i !== idx) ai.cds[i] = 9;
  if (idx >= 0 && ai.state === 0) ai.cds[idx] = 0;
}
interface Shot {
  rec: Recorder;
  e: Actor;
  started: number;
  zones: Map<number, { x: number; y: number; r: number; t: number }>;
  /** Inside of the worm: whoever is swallowed takes damage there (vw_devour). */
  belly?: { x: number; y: number };
}
function shoot(def: EnemyDef, atk: EnemyAttackDef, phase: number, moving: boolean): Shot {
  const boss = isBossDef(def);
  const layout = boss ? arenaOf(def.id) : openRoom(44, 32);
  const sim = mkRoom([loadout('vernichter')], layout, { level: 10, difficulty: ['wanderer', 'veteran', 'albtraum', 'verdammnis'][atk.minDifficulty ?? 0], ngPlus: !!atk.ngPlus });
  const w = sim.world;
  const player = sturdy(sim, 0);
  const at = boss ? { x: layout.tags.center.x, y: layout.tags.center.y } : { x: 22, y: 16 };
  const gap = Math.max(0.6, Math.min(atk.range[1] - 0.3, Math.max(atk.range[0] + 0.6, 1.2)));
  const e = spawn(w, def.id, at.x, at.y);
  e.immortal = true;
  e.ai!.arch = getAiArchetype('vw_t_stand' as never)!;
  put(sim, 0, at.x, Math.min(layout.h - 4, at.y + def.radius + 0.4 + gap), -Math.PI / 2);
  if (boss) e.hp = e.maxHp * (def.phases[phase].hpBelow - 0.02);
  for (let y = 2.5; y < layout.h - 2; y += 2.1) {
    for (let x = 2.5; x < layout.w - 2; x += 2.1) {
      const t = layout.tiles[Math.floor(y) * layout.w + Math.floor(x)];
      if ((t !== Tile.Floor && t !== Tile.FloorAlt) || Math.hypot(x - at.x, y - at.y) < def.radius + 1 || Math.hypot(x - player.x, y - player.y) < 1.2) continue;
      probe(w, x, y);
    }
  }
  const idx = def.attacks.indexOf(atk);
  const rec = new Recorder(sim);
  let started = 0;
  let was = false;
  const zones: Shot['zones'] = new Map();
  let t = 0;
  while (t < 24 && !(started >= 2 && !was && e.ai!.state === 0 && t > 5)) {
    rec.run(1 / 60, () => {
      for (const z of w.zones) if (z.active && z.team === TEAM_ENEMY) zones.set(z.id, { x: z.x, y: z.y, r: z.radius, t: sim.time });
      only(e, started < 2 ? idx : -1);
      const on = e.ai!.state !== 0 && e.ai!.atkIdx === idx;
      if (on && !was) started++;
      was = on;
      if (moving) setInput(sim, 0, Math.sin(t * 1.3) * 0.5, Math.cos(t * 0.9) * 0.4, 0);
    });
    t += 1 / 60;
  }
  rec.run(3);
  return { rec, e, started, zones, belly: layout.tags.belly };
}
/** Bolts keep flying after their lane has faded. */
const PROJECTILES = new Set(['shot', 'spread', 'burst', 'spiral', 'mortar', 'vw_trap_lanes', 'vw_urn_throw']);

describe('vergessene_wueste: every attack is announced and hits only where it was announced', () => {
  for (const def of [...VW_ENEMIES, ...VW_BOSSES]) {
    for (const atk of def.attacks) {
      // weight 0: started by a rule (see enemies.test.ts), 'enrage' by the clock; the storm marks what is safe instead
      // of what is dangerous (mechanics.test.ts)
      if (!getAttackPattern(atk.pattern) || atk.dmg <= 0 || atk.weight === 0 || atk.pattern === 'enrage' || atk.pattern === 'vw_sandstorm_waves') continue;
      const phase = isBossDef(def) ? def.phases.findIndex((p) => p.attacks.includes(atk.id)) : 0;
      it(atk.id, () => {
        let hits = 0;
        for (const moving of [false, true]) {
          const s = shoot(def, atk, phase, moving);
          expect(s.started, 'the attack never started').toBeGreaterThan(0);
          const mine = s.rec.damage.filter((d) => d.source === s.e.id && !d.dot && !d.inZone);
          hits += s.rec.damage.filter((d) => d.source === s.e.id).length;
          const hostile = s.rec.teles.filter((t) => t.hostile);
          if (mine.length > 0) {
            expect(hostile.length).toBeGreaterThan(0);
            expect(mine[0].t).toBeGreaterThan(hostile[0].t + 0.3);
          }
          const pad = 0.8 + (PROJECTILES.has(atk.pattern) ? 0.5 : 0);
          const belly = isBossDef(def) ? s.belly : undefined;
          const outside = mine.filter((d) => !(belly && Math.hypot(d.x - belly.x, d.y - belly.y) < 5) && !(atk.status?.id === 'shock' && s.rec.damage.some((k) => k !== d && Math.abs(k.t - d.t) < 0.1 && k.inZone && Math.hypot(k.x - d.x, k.y - d.y) < 7)) && !s.rec.announced(d, pad, 0.2, 4) && ![...s.zones.values()].some((z) => d.t - z.t < 0.05 && d.t >= z.t && Math.hypot(d.x - z.x, d.y - z.y) <= z.r + 0.6));
          expect(outside.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}@${d.t.toFixed(2)}`)).toEqual([]);
        }
        expect(hits, 'hits nothing').toBeGreaterThan(0);
      }, 30000);
    }
  }
});
