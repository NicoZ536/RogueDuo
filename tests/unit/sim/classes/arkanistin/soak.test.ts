/** Arkanistin: long random play with every ability and with every talent maxed — no exception, NaN or leak. */
import { describe, expect, it } from 'vitest';
import { Rng } from '../../../../../src/shared/rng';
import { spawnEnemy } from '../../../../../src/sim/enemies/spawn';
import type { GameSimImpl } from '../../../../../src/sim';
import { S } from '../../../../../src/sim/core/stats';
import { Btn, DB, arena, drain, loadout, setInput, weaponItem } from './kit';

const SKILLS = DB.abilities.all().filter((a) => a.owner === 'arkanistin' && a.slot === 'skill').map((a) => a.id);
const ULTS = DB.abilities.all().filter((a) => a.owner === 'arkanistin' && a.slot === 'ultimate').map((a) => a.id);
const TREES = DB.talentTrees.all().filter((t) => t.classId === 'arkanistin');
const FAMS = ['zauberstab', 'runenbuch', 'magierstab'] as const;

function mash(sim: GameSimImpl, rng: Rng, seconds: number, label: string): { zones: number; projs: number; delayed: number } {
  const w = sim.world;
  const p = w.players[0]!;
  const peak = { zones: 0, projs: 0, delayed: 0 };
  for (let t = 0; t < seconds * 60; t++) {
    if (t % 12 === 0) {
      const ang = rng.range(0, Math.PI * 2);
      setInput(sim, 0, Math.cos(ang) * 0.8, Math.sin(ang) * 0.8, rng.next() < 0.7 ? Btn.Attack : 0);
      sim.command(0, rng.next() < 0.5 ? { c: 'cast', slot: rng.int(0, 5) } : { c: 'cast', slot: rng.int(0, 5), ax: rng.range(-8, 8), ay: rng.range(-8, 8), ground: true });
      if (rng.next() < 0.3) p.resource = p.actor.stats[S.resourceMax];
      if (rng.next() < 0.1) p.ultCharge = 100;
    }
    if (t % 90 === 0 && w.enemiesAlive < 8) spawnEnemy(w, rng.next() < 0.7 ? 'core_husk' : 'core_spitter', rng.range(4, 22), rng.range(3, 15), { elite: rng.next() < 0.1 });
    sim.step();
    if (t % 30 === 0) {
      drain(sim);
      const a = p.actor;
      for (const v of [a.x, a.y, a.hp, a.shield, p.resource, p.ultCharge]) if (!Number.isFinite(v)) throw new Error(`${label}: not finite at ${t}`);
      for (const e of w.actors) if (!Number.isFinite(e.hp) || !Number.isFinite(e.x)) throw new Error(`${label}: enemy not finite`);
      peak.zones = Math.max(peak.zones, w.zones.length);
      peak.projs = Math.max(peak.projs, w.projectiles.length);
      peak.delayed = Math.max(peak.delayed, w.delayed.length);
    }
  }
  return peak;
}
function expectClean(sim: GameSimImpl, label: string): void {
  setInput(sim, 0);
  sim.command(0, { c: 'training', action: 'clear' });
  for (let i = 0; i < 16 * 60; i++) sim.step();
  const w = sim.world;
  expect([w.zones.length, w.projectiles.length, w.delayed.length], label).toEqual([0, 0, 0]);
}

describe('soak', () => {
  it('60 s of random casts per loadout; together they use every ability', () => {
    const rng = new Rng(4711);
    const used = new Set<string>();
    for (let k = 0; k < 3; k++) {
      const skills = [0, 1, 2].map((i) => SKILLS[(k * 3 + i) % SKILLS.length]!) as [string, string, string];
      const sim = arena([loadout('arkanistin', { level: 60, skills, ultimate: ULTS[k]!, items: [weaponItem(FAMS[k]!, 100)] })], 100 + k);
      const peak = mash(sim, rng, 60, `loadout ${k}`);
      for (const id of sim.world.players[0]!.abilityDmg.keys()) used.add(id);
      expect(peak.zones).toBeLessThan(12);
      expectClean(sim, `loadout ${k}`);
    }
    const dealing = [...SKILLS, ...ULTS].filter((id) => id !== 'ar_magische_barriere');
    for (const id of dealing) expect(used.has(id), id).toBe(true);
  }, 60000);

  it('every single talent maxed in turn, and whole trees at once', () => {
    const rng = new Rng(99);
    let k = 0;
    const run = (talents: Record<string, number>, seconds: number, label: string): void => {
      k++;
      const skills = [0, 1, 2].map((i) => SKILLS[(k + i * 3) % SKILLS.length]!) as [string, string, string];
      const sim = arena([loadout('arkanistin', { level: 60, talents, skills, ultimate: ULTS[k % 3]!, items: [weaponItem(FAMS[k % 3]!, 100)] })], 1000 + k);
      expect(sim.world.players[0]!.build.warnings, label).toEqual([]);
      const peak = mash(sim, rng, seconds, label);
      expect(peak.zones, `${label}: zones`).toBeLessThan(24);
      expect(peak.projs, `${label}: projectiles`).toBeLessThan(80);
      if (seconds > 5) expectClean(sim, label);
    };
    for (const t of TREES) for (const n of t.nodes) run({ [n.id]: n.maxRank }, 3, n.id);
    for (const t of TREES) run(Object.fromEntries(t.nodes.map((n) => [n.id, n.maxRank])), 20, `tree ${t.id}`);
    run(Object.fromEntries(TREES.flatMap((t) => t.nodes.map((n) => [n.id, n.maxRank]))), 40, 'everything');
  }, 120000);
});
