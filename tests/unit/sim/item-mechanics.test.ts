/**
 * Item mechanics that need simulation support (docs/PROGRESSION_GUIDE.md §4.4), tested against the real item
 * content: Seelenschneider end to end, consume_buff_on_attack, minion flags, the meteor ability-mod flag and the
 * loot conventions (lootQuality multiplier, 0-based minDifficulty order, cumulative hub bundles).
 */
import { describe, expect, it } from 'vitest';
import '../../../src/data/content/items';
import '../../../src/data/content/hub';
import { DB, campaign, drain, item, loadout, mkLab, place, stepN, stepSec, target } from './helpers';
import { PickupKind, Slot, type SimEvent } from '../../../src/sim/api';
import { spawnSummon } from '../../../src/sim/abilities/summons';
import { compileBuild } from '../../../src/sim/build/compile';
import { addBuff, buffStacks } from '../../../src/sim/combat/buffs';
import { MINION_ROOT_CHANCE, dealDamage } from '../../../src/sim/combat/damage';
import { HF, isKnownAbilityFlag, isKnownFlag } from '../../../src/sim/combat/flags';
import { applyStatusId, hasStatus, refreshStats, removeStatusId } from '../../../src/sim/combat/status';
import { DTYPE_INDEX, S } from '../../../src/sim/core/stats';
import type { Actor } from '../../../src/sim/core/entities';
import { lootRollOptions } from '../../../src/sim/rewards';
import { SOUL_FRAGMENT_REF } from '../../../src/sim/scripts/progression';
import type { GameSimImpl } from '../../../src/sim';

type Dmg = Extract<SimEvent, { t: 'damage' }>;
const PHYS = DTYPE_INDEX.physical;
const power = (id: string, base = 'base_ring_iron') => item(base, { rarity: 'legendary', power: id });
const SEELENSCHNEIDER = () => item('base_grossschwert_t3', { rarity: 'legendary', power: 'pw_seelenschneider' });

function lab(items: ReturnType<typeof item>[], two = false, cls: 'vernichter' | 'arkanistin' = 'vernichter'): { sim: GameSimImpl; a: Actor; b: Actor | null } {
  const sim = mkLab(two ? [loadout(cls, { items }), loadout('arkanistin')] : [loadout(cls, { items })]);
  const a = place(sim, 0, 8, 9, 0);
  a.base.add[S.critChance] = 0;
  a.base.add[S.weaponDamage] = 100;
  refreshStats(a);
  sim.world.players[0]!.combatT = 1e9;
  const b = two ? place(sim, 1, 8, 12) : null;
  drain(sim);
  return { sim, a, b };
}
const fragments = (sim: GameSimImpl) => sim.world.pickups.filter((p) => p.active && p.kind === PickupKind.SoulOrb && p.ref === SOUL_FRAGMENT_REF);
/** Put every fragment under the player's feet and let one tick collect them. */
function collect(sim: GameSimImpl, a: Actor): void {
  for (const f of fragments(sim)) {
    f.delay = 0;
    f.x = a.x;
    f.y = a.y;
  }
  stepN(sim, 1);
}

describe('Seelenschneider (end to end)', () => {
  it('the content exists and compiles without warnings; every flag it sets is known', () => {
    expect(DB.itemBases.has('base_grossschwert_t3')).toBe(true);
    const b = compileBuild(loadout('vernichter', { items: [SEELENSCHNEIDER()] }), campaign());
    expect(b.warnings).toEqual([]);
    expect(b.weaponFamily).toBe('grossschwert');
    expect(b.hasFlag('consume_buff_on_attack:seelenschneider_ladung')).toBe(true);
    for (const f of b.flags.keys()) expect(isKnownFlag(f), f).toBe(true);
  });

  it('hits deal 25 % bonus soul damage; crits and kills leave soul fragments (with their internal cooldowns)', () => {
    const { sim, a } = lab([SEELENSCHNEIDER()]);
    const w = sim.world;
    const dummy = target(w, 10, 9, 'core_dummy');
    dealDamage(w, a, dummy, 100, PHYS, HF.NoCrit | HF.Basic, 'vn_basic_grossschwert', ['melee']);
    const ev = drain(sim).filter((e): e is Dmg => e.t === 'damage' && e.target === dummy.id);
    expect(ev.map((e) => e.dtype)).toEqual(['physical', 'soul']); // the hit, then the bonus proc
    const soul = ev.find((e) => e.dtype === 'soul')!;
    expect(soul.amount).toBeCloseTo(100 * 0.25 * 1.3 * (1 - 0), 0); // 25 % weapon damage × (1 + 30 % soul damage)
    expect(fragments(sim).length).toBe(0);
    // crit → one fragment at the target, bound to the wielder; icd 1.2 s
    dealDamage(w, a, dummy, 100, PHYS, HF.ForceCrit | HF.Basic, 'vn_basic_grossschwert', ['melee']);
    dealDamage(w, a, dummy, 100, PHYS, HF.ForceCrit | HF.Basic, 'vn_basic_grossschwert', ['melee']);
    expect(fragments(sim).length).toBe(1);
    const f = fragments(sim)[0];
    expect(f.ownerPlayer).toBe(0);
    expect(f.life).toBeLessThanOrEqual(10);
    expect(Math.hypot(f.x - dummy.x, f.y - dummy.y)).toBeLessThan(1.2);
    // kill → another fragment (own trigger, own icd)
    const husk = target(w, 10, 11, 'core_husk');
    dealDamage(w, a, husk, 1e6, PHYS, HF.NoCrit | HF.Basic, 'vn_basic_grossschwert', ['melee']);
    expect(husk.alive).toBe(false);
    expect(fragments(sim).length).toBe(2);
    // fragments expire
    stepSec(sim, 10.5);
    expect(fragments(sim).length).toBe(0);
  });

  it('collected fragments charge the blade (max 5); the next attack is empowered and consumes all charges', () => {
    const { sim, a } = lab([SEELENSCHNEIDER()]);
    const w = sim.world;
    const dummy = target(w, 9.6, 9, 'core_dummy');
    const pl = w.players[0]!;
    const swing = (): number => {
      dummy.hp = dummy.maxHp;
      pl.comboStep = 0;
      pl.comboT = 0;
      drain(sim);
      sim.command(0, { c: 'cast', slot: Slot.Basic });
      stepSec(sim, 1.2);
      // physical part of the swing only (the soul bonus is a proc and does not benefit from dmgBasic)
      return drain(sim)
        .filter((e): e is Dmg => e.t === 'damage' && e.target === dummy.id && e.dtype === 'physical')
        .reduce((s, e) => s + e.amount, 0);
    };
    const plain = swing();
    expect(plain).toBeGreaterThan(0);
    // three kills (0.5 s icd apart) → three fragments → three charges; each pickup counts as an orb (onPickup)
    for (let i = 0; i < 3; i++) {
      dealDamage(w, a, target(w, 12, 12 + i, 'core_husk'), 1e6, PHYS, HF.NoCrit, null, null);
      stepSec(sim, 0.6);
    }
    expect(fragments(sim).length).toBe(3);
    const energy = w.soulEnergy;
    collect(sim, a);
    expect(fragments(sim).length).toBe(0);
    expect(buffStacks(a, 'seelenschneider_ladung')).toBe(3);
    expect(w.soulEnergy).toBeGreaterThan(energy);
    expect(sim.hud(0).buffs.some((b) => b.id === 'seelenschneider_ladung' && b.stacks === 3)).toBe(true);
    // empowered swing: +20 % basic damage per charge; the charges are gone afterwards
    const empowered = swing();
    expect(empowered / plain).toBeCloseTo(1.6, 1);
    expect(buffStacks(a, 'seelenschneider_ladung')).toBe(0);
    expect(swing() / plain).toBeCloseTo(1, 1);
    // the cap: seven fragments still give five charges
    for (let i = 0; i < 7; i++) addBuff(a, 'seelenschneider_ladung', 'Seelenladung', 'soul:soul', [{ stat: 'dmgBasic', op: 'add', value: 0.2 }], 8, 5);
    expect(buffStacks(a, 'seelenschneider_ladung')).toBe(5);
    // procs and DoT ticks do not consume the charge, a direct hit does (at the next player step)
    dealDamage(w, a, dummy, 10, PHYS, HF.Proc, null, null);
    dealDamage(w, a, dummy, 10, PHYS, HF.Dot, null, null);
    stepN(sim, 2);
    expect(buffStacks(a, 'seelenschneider_ladung')).toBe(5);
    dealDamage(w, a, dummy, 10, PHYS, HF.NoCrit, null, null);
    stepN(sim, 1);
    expect(buffStacks(a, 'seelenschneider_ladung')).toBe(0);
  });

  it('a co-op synergy involving the wielder detonates a soul explosion at the target (220 % weapon damage, 4 m)', () => {
    const { sim, a, b } = lab([SEELENSCHNEIDER()], true);
    const w = sim.world;
    const e = target(w, 13, 9, 'core_dummy');
    const near = target(w, 15.5, 10, 'core_dummy'); // within 4 m of the synergy target, outside the chain range check
    const far = target(w, 22, 15, 'core_dummy');
    applyStatusId(w, e, 'chill', 1, 0, b!); // partner chills …
    drain(sim);
    dealDamage(w, a, e, 10, DTYPE_INDEX.lightning, HF.NoCrit, null, null); // … the wielder strikes with lightning
    const ev = drain(sim);
    expect(ev.some((x) => x.t === 'synergy' && x.id === 'kettenblitz')).toBe(true);
    expect(ev.some((x) => x.t === 'vfx' && x.fx === 'fx_soul_explosion')).toBe(true);
    const boom = ev.filter((x): x is Dmg => x.t === 'damage' && x.dtype === 'soul' && x.target === near.id);
    expect(boom.length).toBe(1);
    expect(boom[0].amount).toBeCloseTo(100 * 2.2 * 1.3, 0); // 220 % × (1 + 30 % soul damage)
    expect(far.hp).toBe(far.maxHp);
  });
});

describe('flags from item content', () => {
  it('consume_buff_on_attack:<buffId> (Nachtgespinst): the ambush buff lasts for exactly one attack', () => {
    // four set pieces (any wearer: set bonuses are not class-bound in the sim) + Seelenschneider: two buffs to consume
    const pieces = [1, 2, 3, 4].map(() => item('base_ring_iron', { set: 'set_nachtgespinst' }));
    const { sim, a } = lab([...pieces, power('pw_seelenschneider', 'base_grossschwert_t3')]);
    const pl = sim.world.players[0]!;
    expect(pl.build.hasFlag('consume_buff_on_attack:nachtgespinst_hinterhalt')).toBe(true);
    expect(pl.consumeBuffs.slice().sort()).toEqual(['nachtgespinst_hinterhalt', 'seelenschneider_ladung']);
    const w = sim.world;
    const dummy = target(w, 10, 9, 'core_dummy');
    addBuff(a, 'other_buff', 'X', 'power', [], 8, 1);
    addBuff(a, 'seelenschneider_ladung', 'Seelenladung', 'soul:soul', [], 8, 5);
    addBuff(a, 'nachtgespinst_hinterhalt', 'Hinterhalt', 'stealth:shadow', [{ stat: 'critChance', op: 'add', value: 1 }], 8, 1);
    // a multi-hit in the same tick is one attack: both hits happen before the buffs go (both crit through the ambush)
    drain(sim);
    dealDamage(w, a, dummy, 10, PHYS, 0, 'x', null);
    expect(buffStacks(a, 'seelenschneider_ladung')).toBe(1);
    dealDamage(w, a, dummy, 10, PHYS, 0, 'x', null);
    expect(drain(sim).filter((e): e is Dmg => e.t === 'damage' && e.dtype === 'physical').every((e) => e.crit)).toBe(true);
    stepN(sim, 1);
    expect(buffStacks(a, 'seelenschneider_ladung')).toBe(0);
    expect(buffStacks(a, 'nachtgespinst_hinterhalt')).toBe(0);
    expect(buffStacks(a, 'other_buff')).toBe(1);
    // a buff gained after the hit (same tick) survives until the next attack
    dealDamage(w, a, dummy, 10, PHYS, HF.NoCrit, 'x', null);
    addBuff(a, 'seelenschneider_ladung', 'Seelenladung', 'soul:soul', [], 8, 5);
    stepN(sim, 1);
    expect(buffStacks(a, 'seelenschneider_ladung')).toBe(1);
  });

  it('minions_inherit_onhit: direct hits of minions fire the owner’s onHit triggers (and only those)', () => {
    const wolf = DB.summons.get('summon_wolf');
    const run = (withFlag: boolean): number => {
      const items = [SEELENSCHNEIDER()];
      if (withFlag) items.push(item('base_ring_iron', { rarity: 'epic', artifact: 'art_hand_des_puppenspielers' }));
      const { sim, a } = lab(items);
      const w = sim.world;
      expect(w.players[0]!.build.hasFlag('minions_inherit_onhit')).toBe(withFlag);
      const dummy = target(w, 11, 9, 'core_dummy');
      spawnSummon(w, wolf, a, 10, 9);
      drain(sim);
      stepSec(sim, 3);
      // Seelenschneider's onHit bonus (soul damage) is the observable owner trigger
      return drain(sim).filter((e): e is Dmg => e.t === 'damage' && e.target === dummy.id && e.dtype === 'soul').length;
    };
    expect(run(false)).toBe(0);
    expect(run(true)).toBeGreaterThanOrEqual(1);
  });

  it('minions_root_on_hit: minion hits root with 20 % chance (deterministic for a fixed seed)', () => {
    expect(MINION_ROOT_CHANCE).toBe(0.2);
    const wolf = DB.summons.get('summon_wolf');
    const run = (withFlag: boolean): number => {
      const { sim, a } = lab(withFlag ? [power('pw_rosenkoenigin')] : []);
      const w = sim.world;
      expect(w.players[0]!.build.hasFlag('minions_root_on_hit')).toBe(withFlag);
      const dummy = target(w, 11, 9, 'core_dummy');
      const s = spawnSummon(w, wolf, a, 10, 9);
      let roots = 0;
      for (let i = 0; i < 200; i++) {
        dealDamage(w, s, dummy, 5, PHYS, HF.Proc | HF.NoCrit, wolf.id, wolf.tags);
        if (hasStatus(dummy, 'root')) {
          roots++;
          removeStatusId(w, dummy, 'root');
          dummy.immuneUntil.fill(0); // no anti-lock immunity between the samples
        }
      }
      return roots;
    };
    expect(run(false)).toBe(0);
    const r = run(true);
    expect(r).toBeGreaterThan(15);
    expect(r).toBeLessThan(70);
  });

  it('ability-mod flag `meteor` on tag:fire (Sternenfall): fire abilities resolve their meteor variant', () => {
    const b = compileBuild(loadout('arkanistin', { items: [item('base_magierstab_t3', { rarity: 'legendary', power: 'pw_sternenfall' })] }), campaign());
    expect(b.warnings).toEqual([]);
    const fb = b.ability('ar_feuerball')!;
    expect(fb.tags).toContain('fire');
    expect(fb.flags.has('meteor')).toBe(true);
    expect(isKnownAbilityFlag(fb.script, 'meteor')).toBe(true);
    // non-fire abilities are untouched
    for (const id of b.skillIds) {
      const ab = b.ability(id);
      if (ab && !ab.tags.includes('fire')) expect(ab.flags.has('meteor'), id).toBe(false);
    }
    // in play: the cast drops a delayed meteor instead of a projectile
    const { sim } = lab([item('base_magierstab_t3', { rarity: 'legendary', power: 'pw_sternenfall' })], false, 'arkanistin');
    const w = sim.world;
    const pl = w.players[0]!;
    const slot = pl.slots.findIndex((s) => s.ab?.id === 'ar_feuerball');
    expect(slot).toBeGreaterThan(0);
    const dummy = target(w, 13, 9, 'core_dummy');
    pl.resource = 1000;
    sim.command(0, { c: 'cast', slot });
    stepSec(sim, 0.6);
    expect(w.projectiles.length).toBe(0);
    stepSec(sim, 1.5);
    expect(dummy.hp).toBeLessThan(dummy.maxHp);
  });

  it('standard params from items: slot:basic range, slot:skill charges, cooldown effect on slot:dash', () => {
    const b = compileBuild(
      loadout('vernichter', {
        items: [],
        talents: {},
      }),
      campaign(),
      { bundles: [{ abilityMods: [{ ability: 'slot:basic', param: 'range', op: 'add', value: 0.5 }, { ability: 'slot:skill', param: 'charges', op: 'add', value: 1 }] }] },
    );
    const plain = compileBuild(loadout('vernichter'), campaign());
    expect(b.ability(b.basicId)!.range).toBeCloseTo(plain.ability(plain.basicId)!.range + 0.5);
    for (const id of b.skillIds) expect(b.ability(id)!.charges).toBe(plain.ability(id)!.charges + 1);
    expect(b.ability(b.dashId)!.charges).toBe(plain.ability(plain.dashId)!.charges);
  });
});

describe('loot and hub conventions', () => {
  it('the loot quality is 1 + the difficulty bonus and difficulty the 0-based DifficultyDef.order', () => {
    DB.difficulties.addAll([
      { id: 't_easy', order: 0, name: 'E', desc: '', enemyHp: 1, enemyDmg: 1, enemyLevelBonus: 0, lootQuality: 0, xpMul: 1, goldMul: 1, eliteAffixes: [0, 1], eliteChance: 0, modifierSlots: 0, forcedModifiers: 0, color: '#fff' },
      { id: 't_hard', order: 2, name: 'H', desc: '', enemyHp: 2, enemyDmg: 2, enemyLevelBonus: 2, lootQuality: 0.5, xpMul: 1, goldMul: 1, eliteAffixes: [1, 2], eliteChance: 0.1, modifierSlots: 1, forcedModifiers: 0, color: '#f00' },
    ]);
    const { sim } = lab([]);
    const w = sim.world;
    w.difficultyId = 't_easy';
    expect([lootRollOptions(w, 0, 5, {}).lootQuality, lootRollOptions(w, 0, 5, {}).difficulty]).toEqual([1, 0]);
    w.difficultyId = 't_hard';
    w.ngPlus = true;
    const o = lootRollOptions(w, 0, 5, {});
    expect([o.lootQuality, o.difficulty, o.ngPlus]).toEqual([1.5, 2, true]);
    w.difficultyId = 'unknown';
    expect(lootRollOptions(w, 0, 5, {}).lootQuality).toBe(1);
  });

  it('hub building bundles are cumulative over all reached levels', () => {
    const withBundles = DB.hubBuildings.all().find((b) => b.levels.filter((l) => l.bundle && l.bundle.stats && l.bundle.stats.length > 0).length >= 2);
    if (!withBundles) {
      // no building with two stat levels in the content: verify with a synthetic building
      DB.hubBuildings.add({ id: 't_hub' as never, name: 'T', npc: '', desc: '', icon: 'power', levels: [1, 2, 3].map((level) => ({ level, name: '', desc: '', cost: {}, unlocks: [], bundle: { stats: [{ stat: 'power', op: 'add', value: 0.01 }] } })) as never });
    }
    const bld = withBundles ?? DB.hubBuildings.get('t_hub' as never);
    const lv = bld.levels.filter((l) => l.bundle && l.bundle.stats && l.bundle.stats.length > 0);
    const stat = lv[0].bundle!.stats![0];
    const at = (level: number): number => {
      const b = compileBuild(loadout('vernichter'), campaign({ hubLevels: { [bld.id]: level } }));
      const i = S[stat.stat as keyof typeof S] as number;
      return stat.op === 'add' ? b.stats.add[i] : stat.op === 'inc' ? b.stats.inc[i] : b.stats.more[i];
    };
    const base = at(0);
    const one = at(lv[0].level);
    const two = at(lv[1].level);
    expect(one).not.toBe(base);
    // the second level adds on top of the first (same stat) or at least keeps the first level's bonus
    const sameStat = lv[1].bundle!.stats!.some((s) => s.stat === stat.stat && s.op === stat.op);
    if (sameStat) expect(Math.abs(two - base)).toBeGreaterThan(Math.abs(one - base));
    else expect(two).toBe(one);
  });
});
