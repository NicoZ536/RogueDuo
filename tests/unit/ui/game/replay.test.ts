import { describe, expect, it } from 'vitest';
import '../../../../src/data/content';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import type { CutsceneDef } from '../../../../src/data/types';
import { replaySteps } from '../../../../src/ui/game/replay';

finalizeRegistry();

describe('watching a cutscene again', () => {
  it('spells out dialogs, shortens pauses and drops camera work and effects', () => {
    const def = {
      id: 'x', name: 'X', skippable: false,
      steps: [
        { t: 'letterbox', on: true },
        { t: 'camera', to: { x: 1, y: 1 }, dur: 5 },
        { t: 'title', text: 'Titel', dur: 3 },
        { t: 'wait', dur: 9 },
        { t: 'dialog', id: 'd' },
        { t: 'line', speaker: 'narrator', text: 'Ende.' },
        { t: 'shake', amount: 1, dur: 1 },
      ],
    } as unknown as CutsceneDef;
    const steps = replaySteps(def, () => ({ id: 'd', lines: [{ speaker: 'p1', text: 'Hallo.' }, { speaker: 'p2', text: 'Ja.' }] }) as never);
    expect(steps.map((s) => s.t)).toEqual(['title', 'wait', 'line', 'line', 'line']);
    expect(steps[1]).toMatchObject({ dur: 1.2 });
  });

  it('keeps every spoken word of the game', () => {
    for (const def of DB.cutscenes.all()) {
      if (!def.steps.some((s) => s.t === 'line' || s.t === 'title' || s.t === 'dialog')) continue; // wordless on purpose
      const steps = replaySteps(def, (id) => DB.dialogs.find(id));
      expect(steps.some((s) => s.t === 'line' || s.t === 'title'), def.id).toBe(true);
    }
  });
});
