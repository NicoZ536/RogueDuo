/** The three documented example builds: compile cleanly, kill in the target band of docs/BALANCE.md, survive, sustain. */
import { describe, expect, it } from 'vitest';
import { spawnEnemy } from '../../../../../src/sim/enemies/spawn';
import { enemyHpLevelMul } from '../../../../../src/sim/enemies/scaling';
import { BUILDS, arena, buildLoadout, fight, ranksAtLevel, target, type ArBuild, type FightStats } from './kit';

const dummy = (b: ArBuild, level: number, talents = true, gear = true, noUlt = false): FightStats => {
  const sim = arena([buildLoadout(b, level, talents, gear)]);
  target(sim.world, 12, 9, 'core_dummy');
  return fight(sim, { limit: 60, dist: 4, still: true, noUlt });
};

describe('reference rotation (docs/BALANCE.md § 3.3)', () => {
  it('starter kit without talents matches the reference dps with every weapon (±20 %)', () => {
    for (const [level, ref] of [[1, 54], [20, 258], [60, 687]] as const) {
      for (const weapon of ['zauberstab', 'runenbuch', 'magierstab'] as const) {
        const b: ArBuild = { ...BUILDS[0]!, weapon, skills: ['ar_feuerball', 'ar_frostnova', 'ar_arkaner_strahl'] };
        const r = dummy(b, level, false, false, true);
        expect(r.dps / ref, `L${level} ${weapon}`).toBeGreaterThan(0.8);
        expect(r.dps / ref, `L${level} ${weapon}`).toBeLessThan(1.2);
      }
    }
  });
});

describe.each(BUILDS)('$title', (b) => {
  it.each([20, 60])('level %i: no warnings, time to kill within a factor 2 of the targets, mana sustains', (level) => {
    const l = buildLoadout(b, level);
    const ranks = ranksAtLevel(b, level);
    expect(Object.values(ranks).reduce((x, y) => x + y, 0)).toBe(level === 60 ? 70 : 20);
    if (level === 60) expect(ranks).toEqual(b.ranks);
    const sim = arena([l]);
    expect(sim.world.players[0]!.build.warnings).toEqual([]);
    // both spec skills are affordable with 20 points, the whole kit with 70
    expect(l.skills).toEqual(b.skills);
    if (level === 60) expect(l.ultimate).toBe(b.ult);

    const r = dummy(b, level);
    const lf = enemyHpLevelMul(level);
    const elite = (70 * 9 * lf) / r.dps;
    const boss = (8000 * lf) / r.dps / 60;
    // targets: elite 12–20 s, boss 2.5–4 min (dummy numbers = 100 % uptime, real fights take longer)
    expect(elite, 'elite s').toBeGreaterThan(6);
    expect(elite, 'elite s').toBeLessThan(40);
    expect(boss, 'boss min').toBeGreaterThan(1.25);
    expect(boss, 'boss min').toBeLessThan(8);
    // resource economy: ready skills are almost never locked by mana, every skill is really used
    expect(r.starved).toBeLessThan(0.15);
    for (const id of b.skills) expect(r.casts[id] ?? 0, id).toBeGreaterThanOrEqual(3);
    if (l.ultimate) expect(r.casts[b.ult] ?? 0).toBeGreaterThanOrEqual(1);
  });

  it.each([20, 60])('level %i: beats a pack and an elite of its level', (level) => {
    const pack = arena([buildLoadout(b, level)]);
    for (let i = 0; i < 8; i++) spawnEnemy(pack.world, i % 3 === 2 ? 'core_spitter' : 'core_husk', 17 + (i % 3) * 1.5, 4 + i * 1.3);
    const p = fight(pack, { limit: 60, dist: b.dist });
    expect(p).toMatchObject({ won: true, downs: 0 });
    expect(p.time).toBeLessThan(20);
    const duel = arena([buildLoadout(b, level)]);
    spawnEnemy(duel.world, 'core_husk', 17, 9, { elite: true });
    const e = fight(duel, { limit: 90, dist: b.dist });
    expect(e).toMatchObject({ won: true, downs: 0 });
    expect(e.time).toBeGreaterThan(4);
    expect(e.time).toBeLessThan(40);
    expect(e.minHp).toBeGreaterThan(0.2);
  });
});
