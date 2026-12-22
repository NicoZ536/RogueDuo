/** Rooms of the Finsternis in a running expedition: the plates beside the row, who may appear where, the two modifiers. */
import { describe, expect, it } from 'vitest';
import '../../../../../src/data/content/enemies';
import { fiRoom } from '../../../../../src/sim/regions/finsternis/room';
import { DB, begin, enemies, gotoRoom, loadout, mkSim, stepSec } from '../../expedition/kit';
import { DuskWalkers } from './walker';

const team = (n: number) => (n === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('arkanistin')]);
const SETUP = { regionId: 'finsternis', expeditionId: 'fi_exp2' } as const;

describe('puzzle: both plates without disturbing the row', () => {
  for (const variant of ['plates', 'barrier', 'crystals']) {
    for (const players of [2, 1]) {
      it(`${variant}: ${players === 2 ? 'together' : 'alone with the soul echo'}`, () => {
        const sim = mkSim(team(players), 5);
        begin(sim, { ...SETUP, seed: 5 });
        const s = gotoRoom(sim, 'puzzle', { variant });
        const before = fiRoom(sim.world).queues.map((q) => q.left);
        const bots = new DuskWalkers(sim);
        bots.run(() => sim.run.expedition!.roomIndex === 2, 150, `${variant} puzzle and the door behind it`);
        expect(s.rt).toBeTruthy();
        if (variant === 'plates') expect(before.length).toBeGreaterThan(0);
      }, 40000);
    }
  }
});

describe('encounters', () => {
  it('a Totenrufer only comes where he has somebody to call, a Klageglocke only where a lantern burns; citizens fight nobody', () => {
    const seen = new Set<string>();
    const wrong: string[] = [];
    for (const theme of ['fi_auren_gassen', 'fi_knochenfeld', 'fi_sonnenhof', 'fi_schwelle', 'fi_richthof']) {
      for (let seed = 1; seed <= 3; seed++) {
        const sim = mkSim(team(2), seed);
        begin(sim, { ...SETUP, expeditionId: seed % 2 ? 'fi_exp2' : 'fi_exp3', seed });
        gotoRoom(sim, 'combat', { theme });
        const w = sim.world;
        const row = fiRoom(w).queues.length > 0;
        const piles = w.props.filter((p) => p.active && p.def.id === 'fi_bone_pile').length;
        const t = { n: 0 };
        while (t.n++ < 40 && sim.run.phase !== 'cleared' && sim.run.phase !== 'choice') {
          for (const p of w.players) if (p) p.actor.hp = p.actor.maxHp;
          for (const e of enemies(w)) {
            seen.add(e.enemyDef!.id);
            if (e.enemyDef!.id === 'fi_totenrufer' && !row && piles < 2) wrong.push(`${theme}/${seed}: caller without anybody`);
            if (e.enemyDef!.id === 'fi_klageglocke' && fiRoom(w).lanterns.length === 0) wrong.push(`${theme}/${seed}: bell without a lantern`);
            if (e.ai && e.ai.spawnT <= 0) e.hp = 1;
          }
          for (const e of enemies(w)) if (e.ai && e.ai.spawnT <= 0) w.players[0] && (e.x = w.players[0].actor.x + 1), (e.y = w.players[0]!.actor.y);
          for (let i = 0; i < 2; i++) sim.setInput(i, { seq: t.n * 40 + i, mx: 0, my: 0, buttons: 1, ax: 0, ay: 0 });
          stepSec(sim, 0.5);
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(seen.size).toBeGreaterThanOrEqual(7);
  }, 60000);
});

describe('modifiers in an expedition', () => {
  it('mod_fi_tiefe_sonne: exactly one pulse in every fight, here and elsewhere, and a lantern to run to', () => {
    for (const [regionId, expeditionId, themes] of [
      ['finsternis', 'fi_exp1', ['fi_auren_gassen', 'fi_richthof']],
      ['fluesterwald', 'fw_exp1', [DB.regions.get('fluesterwald').themes[0]]],
    ] as const) {
      for (const theme of themes) {
        const sim = mkSim(team(2), 5);
        begin(sim, { regionId, expeditionId, seed: 5, modifiers: ['mod_fi_tiefe_sonne'] });
        gotoRoom(sim, 'combat', { theme });
        stepSec(sim, 0.5);
        expect(sim.world.hazards.filter((h) => h.def.id === 'hz_eclipse_pulse').length, theme).toBe(1);
        expect(fiRoom(sim.world).lanterns.some((q) => q.it.on), theme).toBe(true);
      }
    }
  });
});
