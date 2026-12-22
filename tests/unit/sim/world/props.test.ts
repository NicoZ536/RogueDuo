/** Hit points of destructible props follow the enemy level of the room (PropDef.destructible). */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content/enemies';
import '../../../../src/data/content/world';
import { DB, drain, loadout, mkSim } from '../helpers';
import { finalizeRegistry } from '../../../../src/data/registry';
import { damageProp } from '../../../../src/sim/combat/damage';
import type { PropEnt } from '../../../../src/sim/core/entities';
import type { World } from '../../../../src/sim/core/world';
import { enemyHpLevelMul, scaledEnemyHp } from '../../../../src/sim/enemies/scaling';
import { loadRoom } from '../../../../src/sim/scenes/common';
import { simpleRoom } from '../../../../src/sim/world/grid';
import type { RegionId } from '../../../../src/shared/ids';

finalizeRegistry();

/** A bare room of a region at an enemy level that holds one of each prop. */
function roomWith(region: RegionId, level: number, defs: readonly string[]): { w: World; props: PropEnt[] } {
  const sim = mkSim([loadout()]);
  const w = sim.world;
  const l = simpleRoom(40, 12, region, 'combat', { theme: 'arena', seed: 1 });
  defs.forEach((def, i) => l.props.push({ def, x: 5 + i * 3, y: 5, rot: 0, scale: 1, variant: 0, ent: 0 }));
  w.enemyLevel = level;
  loadRoom(w, l);
  drain(sim);
  return { w, props: w.props.filter((p) => p.active) };
}

describe('destructible props', () => {
  it('take the same number of blows on every level: their hp grows like the hp of the enemies', () => {
    const enemy = DB.enemies.get('fw_dornling');
    const share = (level: number): number => roomWith('fluesterwald', level, ['fw_bramble']).props[0].maxHp / scaledEnemyHp(enemy, level, null, 1, false);
    for (const level of [1, 12, 30, 60]) expect(Math.abs(share(level) / share(1) - 1)).toBeLessThan(0.08);
    expect(roomWith('fluesterwald', 1, ['fw_bramble']).props[0].maxHp).toBe(DB.props.get('fw_bramble').destructible!.hp);
  });

  it('every region follows the same rule, once', () => {
    const cases: [RegionId, number, string[]][] = [
      ['aschelande', 14, ['al_powder_keg', 'al_cooling_trough', 'al_slag_heap']],
      ['versunkenes_reich', 20, ['vr_amphora', 'vr_coral_cluster']],
      ['frostkrone', 28, ['fk_ice_pillar_cracked', 'fk_frost_crystal']],
      ['vergessene_wueste', 34, ['vw_bookshelf', 'vw_egg_sac']],
      ['abgrund', 44, ['ab_crystal_cluster', 'ab_gravity_pylon']],
    ];
    for (const [region, level, ids] of cases) {
      const { props } = roomWith(region, level, ids);
      expect(props.map((p) => p.def.id)).toEqual(ids);
      for (const p of props) expect(p.maxHp, p.def.id).toBe(Math.round(p.def.destructible!.hp * enemyHpLevelMul(level)));
    }
  });

  it('one-hit things stay one-hit things', () => {
    const { w, props } = roomWith('frostkrone', 60, ['fk_icicle_cluster']);
    expect(props[0].maxHp).toBe(1);
    expect(damageProp(w, props[0], 1, null)).toBe(true);
  });
});
