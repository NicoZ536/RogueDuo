/** Story guests in the refuge (world/hub_layout HUB_VISITORS) with the real content. */
import '../../../src/data/content';
import { describe, expect, it } from 'vitest';
import { DB, campaign, loadout, mkSim } from './helpers';
import { HUB_VISITORS } from '../../../src/sim/world/hub_layout';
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
  it('Maren waits at the gate from Joss until she has his letter', () => {
    expect(talkers(['story_maren_getroffen'])).not.toContain('npc_maren');
    expect(talkers(['story_joss_gefunden'])).toContain('npc_maren');
    expect(talkers(['story_joss_gefunden', 'story_maren_brief'])).not.toContain('npc_maren');
    const q = DB.quests.get('sq_fk_joss_brief');
    expect(q.completeFlags).toContain('story_maren_brief');
    expect(DB.dialogs.get(q.completeDialog!).lines.some((l) => l.speaker === 'npc_maren')).toBe(true);
  });
  it('Maren speaks about the letter, whatever happened to her secret', () => {
    for (const secret of ['decision_maren_verschweigen', 'decision_maren_verraten']) {
      const sim = mkSim([loadout('vernichter')], 1, campaign({ flags: ['story_maren_getroffen', 'story_joss_gefunden', secret] }));
      sim.scene.onInteract!(sim.world.interactables.find((i) => i.active && i.tag === 'npc_maren')!, 0);
      const id = sim.run.dialog!.id;
      expect(DB.dialogs.get(id).lines.map((l) => l.text).join(' '), secret).toContain('Brief');
    }
  });
  it('stand on open ground at every size of the refuge', () => {
    for (const lvl of [0, 2, 5]) {
      const hubLevels = Object.fromEntries(['smith', 'alchemist', 'artifact', 'library', 'training', 'trophy', 'portal'].map((b) => [b, lvl]));
      const l = mkSim([loadout('vernichter')], 1, campaign({ hubLevels })).layout;
      for (const id of HUB_VISITORS.map((v) => v.npc)) {
        const t = l.tags[id];
        expect([Tile.Floor, Tile.FloorAlt], `${id} at level ${lvl}`).toContain(l.tiles[Math.floor(t.y) * l.w + Math.floor(t.x)]);
      }
      // nobody stands in the way of somebody else
      const at = HUB_VISITORS.map((v) => l.tags[v.npc]);
      at.forEach((a, i) => at.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1.8)));
    }
  });
});
