/** docs/GAME_FEEL.md §2 "Zielmagnet". */
import { describe, expect, it } from 'vitest';
import { DB, loadout, mkLab, place, setInput, stepN, target } from '../helpers';
import { Slot, Tile } from '../../../../src/sim/api';
import { MAGNET_REACH, magnetReach, standGap } from '../../../../src/sim/abilities/magnet';
import { applyStatusId } from '../../../../src/sim/combat/status';
import type { Actor } from '../../../../src/sim/core/entities';
import type { GameSimImpl } from '../../../../src/sim';

const gap = (a: Actor, b: Actor): number => Math.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius;

function swing(sim: GameSimImpl): { maxStep: number; closest: number; e: Actor } {
  const a = sim.world.players[0]!.actor;
  const e = sim.world.actors.find((x) => x.team === 1)!;
  let maxStep = 0;
  let closest = gap(a, e);
  sim.command(0, { c: 'cast', slot: Slot.Basic });
  while (sim.world.players[0]!.cast.state === 1) {
    const x = a.x;
    const y = a.y;
    sim.step();
    maxStep = Math.max(maxStep, Math.hypot(a.x - x, a.y - y));
    closest = Math.min(closest, gap(a, e));
  }
  return { maxStep, closest, e };
}

describe('target magnet', () => {
  it('glides up to 1.5 m so that a swing from outside the weapon reach connects', () => {
    const sim = mkLab([loadout('vernichter')]);
    const a = place(sim, 0, 8, 9);
    const ab = sim.world.players[0]!.slots[0]!.ab!;
    // just out of reach: radius 2.5 + body + dummy
    const e = target(sim.world, 8 + ab.range + a.radius + 0.5 + 1.2, 9, 'core_husk', { hpMul: 100 });
    const hp = e.hp;
    const r = swing(sim);
    expect(e.hp).toBeLessThan(hp);
    expect(a.x - 8).toBeGreaterThan(1.2);
    expect(a.x - 8).toBeLessThanOrEqual(MAGNET_REACH + 1e-6);
    expect(r.maxStep).toBeLessThan(0.45); // a glide over several frames, no teleport
  });

  it('stops at a stand distance, never inside or behind the target', () => {
    for (const d of [0.6, 1.2, 1.8, 2.6, 3.4]) {
      const sim = mkLab([loadout('vernichter')]);
      const a = place(sim, 0, 8, 9);
      const ab = sim.world.players[0]!.slots[0]!.ab!;
      const e = target(sim.world, 8 + d, 9, 'core_dummy');
      const before = gap(a, e);
      swing(sim);
      expect(a.x).toBeLessThan(e.x);
      expect(gap(a, e)).toBeGreaterThanOrEqual(Math.min(before, standGap(ab)) - 1e-6);
    }
  });

  it('every melee basic attack of all classes reaches 1.5 m, casters stay where they are', () => {
    for (const cls of DB.classes.all()) {
      for (const [family, id] of Object.entries(cls.basicAttacks)) {
        const sim = mkLab([loadout(cls.id)]);
        const pl = sim.world.players[0]!;
        const ab = pl.build.ability(id as string);
        if (!ab) continue;
        const own = ab.params.magnet;
        const want = own !== undefined ? own : ab.tags.includes('melee') && ab.def.targeting === 'enemy' ? MAGNET_REACH : 0;
        expect(magnetReach(ab), `${cls.id}/${family}`).toBe(want);
      }
    }
  });

  it('respects walls, pits and roots', () => {
    for (const block of [Tile.Wall, Tile.Pit] as const) {
      const sim = mkLab([loadout('vernichter')]);
      const l = sim.world.layout;
      const a = place(sim, 0, 8.5, 9.5);
      for (let y = 0; y < l.h; y++) sim.world.setTile(10, y, block);
      target(sim.world, 12, 9.5, 'core_dummy');
      swing(sim);
      expect(a.x).toBeLessThanOrEqual(10 - a.radius + 1e-6);
    }
    const sim = mkLab([loadout('vernichter')]);
    const a = place(sim, 0, 8, 9);
    target(sim.world, 12, 9, 'core_dummy');
    applyStatusId(sim.world, a, 'root', 1, 2);
    swing(sim);
    expect(a.x).toBeCloseTo(8, 5);
  });

  it('a stick pushed away from the target keeps the player in control', () => {
    const sim = mkLab([loadout('vernichter')]);
    const a = place(sim, 0, 8, 9);
    target(sim.world, 11.4, 9, 'core_dummy');
    setInput(sim, 0, -1, 0);
    swing(sim);
    expect(a.x).toBeLessThan(8);
  });

  it('without a target the ability only steps its own lunge forward', () => {
    const sim = mkLab([loadout('vernichter')]);
    const a = place(sim, 0, 8, 9);
    sim.command(0, { c: 'cast', slot: Slot.Basic });
    const lunge = sim.world.players[0]!.slots[0]!.ab!.params.lunge ?? 0;
    stepN(sim, 40);
    expect(a.x - 8).toBeCloseTo(lunge, 2);
  });
});
