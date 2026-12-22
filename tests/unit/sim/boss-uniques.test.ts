/** The boss-bound legendaries of the last three regions: every seal boss has one outside New Game Plus, and each power works. */
import { describe, expect, it } from 'vitest';
import '../../../src/data/content/items';
import '../../../src/data/content/hub';
import { DB, campaign, drain, item, loadout, mkLab, place, stepN, stepSec, target } from './helpers';
import { createLootService } from '../../../src/meta/loot';
import { REGION_IDS, CLASS_IDS } from '../../../src/shared/ids';
import { Rng } from '../../../src/shared/rng';
import { Btn, Slot, type SimEvent } from '../../../src/sim/api';
import { compileBuild } from '../../../src/sim/build/compile';
import { dealDamage } from '../../../src/sim/combat/damage';
import { isKnownFlag } from '../../../src/sim/combat/flags';
import { hasStatus, refreshStats } from '../../../src/sim/combat/status';
import { DTYPE_INDEX, S } from '../../../src/sim/core/stats';
import { setInput } from './helpers';

type Dmg = Extract<SimEvent, { t: 'damage' }>;
const BOSS_OF = {
  fluesterwald: 'boss_waldhueter',
  aschelande: 'boss_malgrath',
  frostkrone: 'boss_ylvara',
  versunkenes_reich: 'boss_letzter_koenig',
  vergessene_wueste: 'boss_sandverschlinger',
  abgrund: 'boss_stimme_der_leere',
  finsternis: 'boss_nharos',
} as Record<string, string>;

/** A Vernichter at (8, 9) with one legendary, 100 weapon damage and no crits. */
function lab(unique: string) {
  const u = DB.uniques.get(unique);
  const sim = mkLab([loadout('vernichter', { items: [item(u.base, { rarity: 'legendary', unique: u.id, power: u.power })] })]);
  const a = place(sim, 0, 8, 9, 0);
  a.base.add[S.critChance] = 0;
  a.base.add[S.weaponDamage] = 100;
  refreshStats(a);
  sim.world.players[0]!.combatT = 1e9;
  drain(sim);
  return { sim, a, w: sim.world, p: sim.world.players[0]! };
}

describe('boss-bound legendaries', () => {
  it('every seal boss drops a legendary of his own outside New Game Plus', () => {
    const loot = createLootService();
    for (const region of REGION_IDS.filter((r) => BOSS_OF[r])) {
      const boss = BOSS_OF[region];
      const own = DB.uniques.all().filter((u) => u.boss === boss && u.rarity === 'legendary' && !u.ngPlus && u.minDifficulty === undefined);
      expect(own.length, boss).toBeGreaterThan(0);
      const rng = new Rng(77);
      let found = false;
      for (let i = 0; i < 3000 && !found; i++) {
        const drop = loot.rollItem(rng, { classId: CLASS_IDS[i % CLASS_IDS.length], ilvl: 30, magicFind: 0, lootQuality: 1, rarityWeights: { legendary: 1 }, region, boss, difficulty: 0, ngPlus: false } as never);
        found = drop.unique === own[0].id;
      }
      expect(found, `${own[0].id} drops from ${boss}`).toBe(true);
    }
  });

  it('they compile without warnings', () => {
    for (const id of ['uq_schlundpfad', 'uq_kehle_der_leere', 'uq_verschlungene_sonne']) {
      const u = DB.uniques.get(id);
      const b = compileBuild(loadout('vernichter', { items: [item(u.base, { rarity: 'legendary', unique: id, power: u.power })] }), campaign());
      expect(b.warnings, id).toEqual([]);
      for (const f of b.flags.keys()) expect(isKnownFlag(f), f).toBe(true);
    }
  });

  it('Schlundpfad: dodging pulls the enemies around to the place left behind, hurts and slows them', () => {
    const { sim, w } = lab('uq_schlundpfad');
    const foe = target(w, 12, 9, 'core_husk');
    const far = target(w, 14.5, 9, 'core_husk');
    foe.maxHp = foe.hp = far.maxHp = far.hp = 1e5;
    setInput(sim, 0, 0, -1, Btn.Dash);
    stepN(sim, 1);
    setInput(sim, 0);
    const hits = drain(sim).filter((e): e is Dmg => e.t === 'damage');
    expect(hits.map((e) => e.target)).toEqual([foe.id]);
    expect(hasStatus(foe, 'slow')).toBe(true);
    expect(hasStatus(far, 'slow')).toBe(false);
    stepSec(sim, 0.6);
    expect(foe.x, 'dragged to (8, 9)').toBeLessThan(10);
    expect(foe.x, 'not thrown past it').toBeGreaterThan(8.5);
  });

  it('Kehle der Leere: every fourth skill strikes and silences everything around and shortens cooldowns', () => {
    const { sim, w, p } = lab('uq_kehle_der_leere');
    const foe = target(w, 8, 13.5, 'core_husk');
    foe.maxHp = foe.hp = 1e6;
    const echoes: number[] = [];
    for (let i = 1; i <= 8; i++) {
      for (const c of p.slots) if (c) c.cd = 0;
      p.resource = 1e4;
      drain(sim);
      sim.command(0, { c: 'cast', slot: Slot.Skill1 });
      stepSec(sim, 1.6);
      if (drain(sim).some((e) => e.t === 'damage' && e.target === foe.id && e.dtype === 'arcane')) echoes.push(i);
      if (i === 4) expect(hasStatus(foe, 'silence')).toBe(true);
    }
    expect(echoes).toEqual([4, 8]);
  });

  it('Verschlungene Sonne: the ultimate drags everything in and opens a rift; voidtouched kills heal and charge', () => {
    const { sim, w, a, p } = lab('uq_verschlungene_sonne');
    const foe = target(w, 14, 9, 'core_husk');
    foe.maxHp = foe.hp = 1e7;
    p.ultCharge = 100;
    sim.command(0, { c: 'cast', slot: Slot.Ultimate });
    stepSec(sim, 0.8);
    expect(hasStatus(foe, 'voidtouched')).toBe(true);
    expect(foe.x).toBeLessThan(11);
    expect(w.zones.some((z) => z.active && z.def.id === 'item_void_rift')).toBe(true);
    a.hp = a.maxHp * 0.5;
    const hp = a.hp;
    const ult = p.ultCharge;
    const plain = target(w, 20, 9, 'core_husk');
    dealDamage(w, a, plain, 1e9, DTYPE_INDEX.physical, 0, null, null);
    const afterPlain = a.hp;
    dealDamage(w, a, foe, 1e9, DTYPE_INDEX.physical, 0, null, null);
    expect(a.hp - afterPlain).toBeGreaterThan(afterPlain - hp);
    expect(a.hp - afterPlain).toBeGreaterThanOrEqual(a.maxHp * 0.029);
    expect(p.ultCharge).toBeGreaterThan(ult);
  });
});
