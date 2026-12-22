/** Training hall level 4: a summoned enemy carries the chosen elite affixes. */
import { describe, expect, it } from 'vitest';
import '../../../src/data';
import type { GameSimImpl } from '../../../src/sim';
import { TEAM_ENEMY } from '../../../src/sim/core/entities';
import { DB, mkSim } from './helpers';

/** Affix ids an enemy carries (Actor.affixes also holds behaviour scripts). */
const carried = (e: { affixMask: number }): string[] => DB.eliteAffixes.all().filter((a) => e.affixMask & (1 << DB.eliteAffixes.index(a.id))).map((a) => a.id);
const enemies = (sim: GameSimImpl) => sim.world.actors.filter((a) => a.team === TEAM_ENEMY && a.alive);

describe('training elites', () => {
  const spawn = (arg: string, affixes?: unknown) => {
    const sim = mkSim();
    sim.enterTraining();
    sim.command(0, { c: 'training', action: 'spawn', arg, affixes } as never);
    return enemies(sim).find((e) => e.enemyDef?.id === arg)!;
  };

  it('summons a regular enemy with the chosen affixes, tougher than the plain one', () => {
    const [a] = DB.eliteAffixes.all();
    const plain = spawn('core_husk');
    const elite = spawn('core_husk', [a.id]);
    expect([plain.elite, carried(plain).length]).toEqual([false, 0]);
    expect(elite.elite).toBe(true);
    expect(carried(elite)).toEqual([a.id]);
    expect(elite.maxHp).toBeGreaterThan(plain.maxHp);
  });

  it('drops unknown, doubled, excluded and surplus affixes and never turns bosses into elites', () => {
    const all = DB.eliteAffixes.all();
    const max = Math.max(...DB.difficulties.all().map((d) => d.eliteAffixes[1]));
    const [a] = all;
    expect(carried(spawn('core_husk', ['nonsense', 5, a.id, a.id])).length).toBe(1);
    expect(spawn('core_husk', 'nonsense').elite).toBe(false);
    expect(carried(spawn('core_husk', all.map((x) => x.id))).length).toBeLessThanOrEqual(max);
    const rival = all.find((x) => x.excludes?.length)!;
    expect(carried(spawn('core_husk', [rival.id, rival.excludes![0]])).length).toBe(1);
    const boss = DB.enemies.all().find((e) => e.category === 'boss')!;
    expect(carried(spawn(boss.id, [a.id])).length).toBe(0);
  });
});
