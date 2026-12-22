/** Story guests in the refuge (world/hub_layout HUB_VISITORS) with the real content. */
import '../../../src/data/content';
import { describe, expect, it } from 'vitest';
import { campaign, loadout, mkSim } from './helpers';
import { Tile } from '../../../src/sim/api';

describe('guests of the refuge', () => {
  const talkers = (flags: string[]) => {
    const sim = mkSim([loadout('vernichter')], 1, campaign({ flags }));
    return sim.world.interactables.filter((i) => i.active && i.def.kind === 'npc').map((i) => i.tag);
  };
  it('appear only after the decision that brings them', () => {
    expect(talkers([])).toHaveLength(7);
    expect(talkers(['decision_wald_welken'])).toContain('npc_schoessling');
    expect(talkers(['decision_wald_welken'])).not.toContain('npc_emmerich');
    expect(talkers(['decision_herold_dienst'])).toContain('npc_emmerich');
  });
  it('stand on open ground at every size of the refuge', () => {
    for (const lvl of [0, 2, 5]) {
      const hubLevels = Object.fromEntries(['smith', 'alchemist', 'artifact', 'library', 'training', 'trophy', 'portal'].map((b) => [b, lvl]));
      const l = mkSim([loadout('vernichter')], 1, campaign({ hubLevels })).layout;
      for (const id of ['npc_schoessling', 'npc_emmerich']) {
        const t = l.tags[id];
        expect([Tile.Floor, Tile.FloorAlt], `${id} at level ${lvl}`).toContain(l.tiles[Math.floor(t.y) * l.w + Math.floor(t.x)]);
      }
    }
  });
});
