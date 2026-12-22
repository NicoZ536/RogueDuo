/** Soul puzzle „Zwei Feuerschalen“ (variant 'braziers') in a running expedition, and the region's two modifiers. */
import { describe, expect, it } from 'vitest';
import '../../../../../src/data/content/enemies';
import { Tile } from '../../../../../src/sim/api';
import { fkRoom, isLit } from '../../../../../src/sim/regions/frostkrone/room';
import { reach, walkMask } from '../../../../../src/sim/world/validate';
import { begin, drain, gotoRoom, loadout, mkSim, stepSec } from '../../expedition/kit';

function setup(players: 1 | 2) {
  const sim = mkSim(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('arkanistin')], 5);
  begin(sim, { regionId: 'frostkrone', expeditionId: 'fk_exp1', seed: 5 });
  const s = gotoRoom(sim, 'puzzle', { variant: 'braziers', theme: 'fk_hochfirn' });
  stepSec(sim, 1);
  drain(sim);
  const r = fkRoom(sim.world);
  return { sim, s, r, light: (n: number, player: number) => r.braziers[n]!.onUse!(sim.world, r.braziers[n]!, player) };
}

describe('puzzle: Zwei Feuerschalen', () => {
  it('both bowls can be reached from the start; the reward waits behind a closed gate', () => {
    const { sim, s, r } = setup(2);
    expect(s.rt.variant).toBe('braziers');
    expect(s.rt.gates.get('gate')!.open).toBe(false);
    expect(s.it('chest')!.usable).toBe(false);
    const l = sim.layout;
    const near = reach(l, walkMask(l), l.spawns[0]);
    const at = (x: number, y: number): boolean => {
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) if (near[(Math.floor(y) + oy) * l.w + Math.floor(x) + ox]) return true;
      return false;
    };
    for (const i of [0, 1]) {
      expect(isLit(r, i)).toBe(false);
      expect(at(r.braziers[i]!.x, r.braziers[i]!.y)).toBe(true);
    }
    expect(at(s.it('chest')!.x, s.it('chest')!.y)).toBe(false);
    // two places, not one: nobody lights both within the window alone
    expect(Math.hypot(r.braziers[0]!.x - r.braziers[1]!.x, r.braziers[0]!.y - r.braziers[1]!.y)).toBeGreaterThan(8);
  });
  it('co-op: one after the other dies down, together they open the gate', () => {
    const { sim, s, r, light } = setup(2);
    light(0, 0);
    stepSec(sim, 3.4);
    expect(isLit(r, 0)).toBe(false);
    light(1, 1);
    stepSec(sim, 0.5);
    expect(s.rt.state).toBe(0);
    light(0, 0);
    stepSec(sim, 0.2);
    expect(s.rt.state).toBe(1);
    expect(s.rt.gates.get('gate')!.open).toBe(true);
    expect(s.it('chest')!.usable).toBe(true);
    stepSec(sim, 5);
    expect(isLit(r, 0) && isLit(r, 1)).toBe(true);
    expect(drain(sim).some((e) => e.t === 'announce' && e.text === 'Seelenrätsel gelöst')).toBe(true);
  });
  it('alone: the soul echo answers', () => {
    const { sim, s, light } = setup(1);
    light(0, 0);
    stepSec(sim, 2);
    expect(s.rt.state).toBe(1);
  });
});

describe('modifiers', () => {
  const fight = (modifiers: string[], theme: string, seed = 5) => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')], 5);
    begin(sim, { regionId: 'frostkrone', expeditionId: 'fk_exp1', seed, modifiers });
    gotoRoom(sim, 'combat', { theme });
    stepSec(sim, 0.5);
    return sim;
  };
  it('mod_fk_ewiger_winter: storm and gusts in every open room, exactly one gust hazard, halls stay calm', () => {
    for (const theme of ['fk_nordpass', 'fk_gefrorener_zug']) {
      const open = fight(['mod_fk_ewiger_winter'], theme);
      expect(open.layout.weather).toBe('blizzard');
      expect(open.world.hazards.filter((h) => h.def.id === 'hz_blizzard_gust').length).toBe(1);
    }
    for (const theme of ['fk_hochfirn', 'fk_stille_halle']) {
      const hall = fight(['mod_fk_ewiger_winter'], theme);
      expect(hall.layout.weather).not.toBe('blizzard');
      expect(hall.world.hazards.some((h) => h.def.id === 'hz_blizzard_gust')).toBe(false);
    }
  });
  it('mod_fk_duennes_eis: more thin plates, and even if all of them break the exits stay reachable', () => {
    for (const theme of ['fk_hochfirn', 'fk_gletscherspalte', 'fk_stille_halle', 'fk_gefrorener_zug']) {
      const plain = fight([], theme);
      const thin = fight(['mod_fk_duennes_eis'], theme);
      const count = (t: Uint8Array): number => t.reduce((n, v) => n + (v === Tile.Cracked ? 1 : 0), 0);
      expect(count(thin.layout.tiles)).toBeGreaterThan(count(plain.layout.tiles));
      const l = thin.layout;
      const tiles = l.tiles.map((t) => (t === Tile.Cracked ? Tile.Pit : t));
      const broken = { ...l, tiles: tiles as typeof l.tiles };
      const near = reach(broken, walkMask(broken, undefined, true), l.spawns[0]);
      const ex = Object.entries(l.tags).filter(([k]) => /^exit\d/.test(k));
      expect(ex.length).toBeGreaterThan(0);
      for (const [k, e] of ex) {
        let ok = false;
        for (let oy = -2; oy <= 3; oy++) for (let ox = -2; ox <= 2; ox++) ok ||= near[(Math.floor(e.y) + oy) * l.w + Math.floor(e.x) + ox] === 1;
        expect(ok, `${theme} ${k}`).toBe(true);
      }
    }
  });
});
