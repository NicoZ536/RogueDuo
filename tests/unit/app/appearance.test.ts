import '../../../src/data/content';
import { describe, expect, it, vi } from 'vitest';
import { AppearanceSync } from '../../../src/app/session/appearance';
import { DB, finalizeRegistry } from '../../../src/data/registry';
import type { RunState } from '../../../src/sim/api';
import { item, loadout, mkSim } from '../sim/helpers';

finalizeRegistry();

describe('appearance', () => {
  it('shows the equipped weapon and worn cosmetics of both players, and only when they change', () => {
    const base = DB.itemBases.all().find((b) => b.weaponFamily)!;
    const aura = DB.cosmetics.all().find((c) => c.kind === 'aura')!;
    const sim = mkSim([loadout('vernichter', { items: [item(base.id)], cosmetics: { aura: aura.id } }), loadout('arkanistin')]);
    const setPlayerAppearance = vi.fn();
    const sync = new AppearanceSync({ setPlayerAppearance });
    // what the joining device gets: the run state as JSON
    const run = (): RunState => JSON.parse(JSON.stringify(sim.run)) as RunState;
    sync.sync(run());
    sync.sync(run());
    expect(setPlayerAppearance).toHaveBeenCalledTimes(2); // once per player
    expect(setPlayerAppearance).toHaveBeenCalledWith(0, expect.objectContaining({ weapon: base.weaponFamily, aura: aura.value, trail: null }));
    sim.setLoadout(0, loadout('vernichter'));
    sync.sync(run());
    expect(setPlayerAppearance).toHaveBeenLastCalledWith(0, expect.objectContaining({ weapon: null, aura: null }));
  });
});
