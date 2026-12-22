import { describe, expect, it } from 'vitest';
import '../../../src/data/content/world';
import { ANIM_IDS } from '../../../src/data/types';
import { createSnapshot } from '../../../src/sim/api';
import { playerDowned } from '../../../src/sim/coop/revive';
import { spawnInteractable } from '../../../src/sim/interact';
import { Btn, loadout, mkLab, place, setInput, stepN, stepSec } from './helpers';

const IDLE = ANIM_IDS.indexOf('idle');
const INTERACT = ANIM_IDS.indexOf('interact');

/** Two heroes, an interactable of the given kind south of the first one. */
function room(def: string) {
  const sim = mkLab([loadout('vernichter'), loadout('paladin')]);
  const w = sim.world;
  const a = place(sim, 0, 20, 20);
  place(sim, 1, 26, 20);
  for (const it of w.interactables) it.usable = false;
  let used = 0;
  const it = spawnInteractable(w, def, 20, 21.2, () => used++);
  if (!it) throw new Error(`no interactable ${def}`);
  it.usable = true;
  setInput(sim, 0);
  stepN(sim, 2);
  return { sim, a, it, used: () => used };
}

describe('pose of a hero at work', () => {
  it('holding the button shows it from the first moment to the last, in the snapshot for both players', () => {
    const { sim, a, it: chest, used } = room('chest_cursed');
    const hold = chest.def.holdTime!;
    expect(hold).toBeGreaterThan(0.5);
    setInput(sim, 0, 0, 0, Btn.Interact);
    sim.step();
    expect(a.anim).toBe(INTERACT);
    const seq = a.animSeq;
    for (let t = 1 / 60; t < hold - 0.1; t += 1 / 60) {
      sim.step();
      expect(a.anim).toBe(INTERACT);
    }
    expect(a.animSeq, 'one pose, not restarted every tick').toBe(seq);
    expect(Math.abs(a.facing - Math.PI / 2), 'turned to the chest').toBeLessThan(0.05);
    const snap = createSnapshot();
    sim.writeSnapshot(snap);
    expect(snap.ents.slice(0, snap.count).find((e) => e.id === a.id)?.anim).toBe(INTERACT);
    stepSec(sim, 0.2);
    expect(used()).toBe(1);
  });

  it('letting go ends it at once', () => {
    const { sim, a } = room('chest_cursed');
    setInput(sim, 0, 0, 0, Btn.Interact);
    stepSec(sim, 0.4);
    expect(a.anim).toBe(INTERACT);
    setInput(sim, 0);
    stepSec(sim, 0.2);
    expect(a.anim).toBe(IDLE);
  });

  it('a single press is a gesture, reading takes longer, talking needs no hands', () => {
    const pose = (def: string): number => {
      const { sim, a } = room(def);
      setInput(sim, 0, 0, 0, Btn.Interact);
      let n = 0;
      for (let i = 0; i < 180; i++) {
        sim.step();
        if (i === 0) setInput(sim, 0);
        if (a.anim === INTERACT) n++;
      }
      return n / 60;
    };
    const chest = pose('chest');
    const tablet = pose('lore_tablet');
    expect(chest).toBeGreaterThan(0.35);
    expect(tablet).toBeGreaterThan(chest + 0.4);
    expect(pose('npc_spot')).toBe(0);
  });

  it('an attack wins over the pose', () => {
    const { sim, a } = room('chest_cursed');
    setInput(sim, 0, 0, 0, Btn.Interact);
    stepSec(sim, 0.2);
    setInput(sim, 0, 0, 0, Btn.Interact | Btn.Attack);
    stepN(sim, 2);
    expect(a.anim).not.toBe(INTERACT);
    expect(a.anim).not.toBe(IDLE);
  });

  it('the helper bends over the partner for the whole revive', () => {
    const { sim, a } = room('npc_spot');
    const w = sim.world;
    w.rules.downed = 'coop';
    w.reviveTokens = 1;
    w.rules.godmode = false;
    const b = place(sim, 1, 21.2, 20);
    playerDowned(w, w.players[1]!);
    expect(b.downed).toBe(true);
    setInput(sim, 0, 0, 0, Btn.Interact);
    stepSec(sim, 1);
    expect(w.players[0]!.reviveTarget).toBe(1);
    expect(a.anim).toBe(INTERACT);
    setInput(sim, 0);
    stepSec(sim, 0.2);
    expect(a.anim).toBe(IDLE);
  });
});
