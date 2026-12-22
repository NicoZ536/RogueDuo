/** Rooms of the Abgrund in a running expedition: the light bridge of the soul puzzle, and the region's two modifiers. */
import { describe, expect, it } from 'vitest';
import '../../../../../src/data/content/enemies';
import { Tile } from '../../../../../src/sim/api';
import { reach, walkMask } from '../../../../../src/sim/world/validate';
import { begin, drain, gotoRoom, loadout, mkSim, stepSec } from '../../expedition/kit';
import { RiftBots } from './walker';

const team = (n: number) => (n === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('arkanistin')]);
const SETUP = { regionId: 'abgrund', expeditionId: 'ab_exp1' } as const;

describe('soul puzzle: the light bridge', () => {
  for (const variant of ['plates', 'crystals']) {
    for (const players of [2, 1]) {
      it(`${variant}: ${players === 2 ? 'together' : 'alone with the soul echo'}`, () => {
        const sim = mkSim(team(players), 5);
        begin(sim, { ...SETUP, seed: 5 });
        const s = gotoRoom(sim, 'puzzle', { variant });
        expect(s.rt.variant).toBe(variant);
        const gate = s.rt.gates.get('gate')!;
        const l = sim.layout;
        for (const c of gate.cells) expect(l.tiles[c]).toBe(Tile.Pit);
        stepSec(sim, 2);
        expect(gate.open).toBe(false);
        const bots = new RiftBots(sim);
        bots.run(() => gate.open, 90, `${variant} puzzle`);
        // the gap has become a bridge, and it carries
        for (const c of gate.cells) expect(l.tiles[c]).toBe(Tile.Bridge);
        const chest = s.it('chest')!;
        const seen = reach(l, walkMask(l), l.spawns[0]);
        let ok = false;
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) ok ||= seen[(Math.floor(chest.y) + y) * l.w + Math.floor(chest.x) + x] === 1;
        expect(ok).toBe(true);
        bots.run(() => sim.run.expedition!.roomIndex === 2, 60, 'door behind the bridge');
      }, 40000);
    }
  }
});

describe('modifiers', () => {
  const fight = (modifiers: string[], theme: string) => {
    const sim = mkSim(team(2), 5);
    begin(sim, { ...SETUP, seed: 5, modifiers });
    gotoRoom(sim, 'combat', { theme });
    stepSec(sim, 0.5);
    return sim;
  };
  it('mod_ab_schwerkraftsturm: gravity shifts in every fight, exactly one per room', () => {
    for (const theme of ['ab_rand', 'ab_kettengrube', 'ab_spiegelhalle']) {
      const sim = fight(['mod_ab_schwerkraftsturm'], theme);
      expect(sim.world.hazards.filter((h) => h.def.id === 'hz_gravity_shift').length, theme).toBe(1);
    }
    expect(fight([], 'ab_rand').world.hazards.some((h) => h.def.id === 'hz_gravity_shift')).toBe(false);
  });
  it('mod_ab_hallende_leere: attacks of the enemies come back as untouchable echoes', () => {
    const echoes = (modifiers: string[]): number => {
      const sim = fight(modifiers, 'ab_rand');
      drain(sim);
      const seen = new Set<number>();
      for (let i = 0; i < 60 * 14; i++) {
        stepSec(sim, 1 / 60);
        for (const p of sim.world.players) if (p) p.actor.hp = p.actor.maxHp;
        for (const a of sim.world.actors) if (a.alive && a.passive && a.enemyDef && !a.targetable && a.enemyDef.region === 'abgrund' && a.enemyDef.id !== 'ab_spaltriss') seen.add(a.id);
      }
      return seen.size;
    };
    expect(echoes([])).toBe(0);
    expect(echoes(['mod_ab_hallende_leere'])).toBeGreaterThan(1);
  }, 40000);
});
