/**
 * Binding engine semantics (docs/SIM_GUIDE.md "Verbindliche Semantik"): one test per rule the class data relies on.
 */
import { describe, expect, it } from 'vitest';
import { DB, campaign, drain, loadout, mkLab, mkSim, place, stepN, stepSec, target } from './helpers';
import type { AbilityDef, ClassDef, EffectOp, TalentNode, TriggerCond, TriggerDef, TriggerEvent } from '../../../src/data/types';
import { ANIM_IDS } from '../../../src/data/types';
import { PickupKind, Slot, type SimEvent } from '../../../src/sim/api';
import { isIntegerParam, resolveAbility, type AbilityModEntry } from '../../../src/sim/build/ability';
import { DEFAULT_POTION_CHARGES, compileBuild } from '../../../src/sim/build/compile';
import { formatAbilityDesc } from '../../../src/sim/build/sheet';
import { buffStacks } from '../../../src/sim/combat/buffs';
import { ZONE_HEAL_TRIGGER_INTERVAL, addShield, dealDamage, healActor, lastHeal } from '../../../src/sim/combat/damage';
import { runEffects } from '../../../src/sim/combat/effects';
import { HF } from '../../../src/sim/combat/flags';
import { hasStatus, refreshStats } from '../../../src/sim/combat/status';
import { TE, fireTriggersAll } from '../../../src/sim/combat/triggers';
import { countSummons, expireSummon, spawnSummon } from '../../../src/sim/abilities/summons';
import { castAnim, zoneTicksAsHits } from '../../../src/sim/abilities/prims';
import { EntKind } from '../../../src/sim/api';
import { DTYPE_INDEX, S } from '../../../src/sim/core/stats';
import type { Actor } from '../../../src/sim/core/entities';
import { dropPickup } from '../../../src/sim/interact';
import { usePotion } from '../../../src/sim/players/control';
import { goldFor, grantGold, grantXp, lootRollOptions, magicFindOf, xpFor } from '../../../src/sim/rewards';
import { loadRoom } from '../../../src/sim/scenes/common';
import type { GameSimImpl } from '../../../src/sim';

// ── test content ─────────────────────────────────────────────────────────────
const base: Omit<AbilityDef, 'id' | 'targeting' | 'params'> = {
  owner: 'shared',
  name: 'Test',
  desc: 'Testfähigkeit',
  icon: 'power',
  slot: 'skill',
  cooldown: 4,
  cost: 0,
  windup: 0,
  recover: 0.1,
  moveFactor: 1,
  range: 6,
  dtype: 'fire',
  tags: ['spell', 'fire'],
  anim: 'cast1',
};
DB.abilities.addAll([
  // projectile by `<id>_proj` convention; flight distance = range
  { ...base, id: 't_sm_bolt', script: 'projectile', targeting: 'dir', tags: ['ranged', 'projectile', 'fire'], params: { coeff: 1 } },
  // zone by `<id>_zone` convention; params override the def numbers
  { ...base, id: 't_sm_field', script: 'zone', targeting: 'ground', params: { radius: 4, duration: 6, tickInterval: 0.25, tickCoeff: 1, healPct: 0.05 } },
  // summon by `<id>_summon` convention
  { ...base, id: 't_sm_pack', script: 'summon', targeting: 'self', params: { count: 2, duration: 9, hpPct: 0.5, damageCoeff: 1.2, cap: 3 } },
  { ...base, id: 't_sm_costly', script: 'nova', targeting: 'self', cost: 60, params: { coeff: 0.1, radius: 1 } },
  { ...base, id: 't_sm_gen', script: 'nova', targeting: 'self', cost: -12, params: { coeff: 0.1, radius: 1 } },
  { ...base, id: 't_sm_heal', script: 'ally_heal', targeting: 'ally', tags: ['spell', 'heal'], params: { healCoeff: 0.5 } },
  { ...base, id: 't_sm_swing', script: 'melee_arc', slot: 'basic', targeting: 'enemy', range: 3, cooldown: 0, dtype: 'physical', tags: ['melee'], anim: 'attack1', params: { coeff: 0.5, arcDeg: 200, comboHits: 4 } },
  { ...base, id: 't_sm_shot', script: 'projectile', slot: 'basic', targeting: 'dir', cooldown: 0, tags: ['ranged'], anim: 'shoot', params: { coeff: 0.5 } },
]);
DB.projectiles.add({ id: 't_sm_bolt_proj', speed: 12, radius: 0.3, lifetime: 5, pierce: 0, visual: 'bolt_fire', tags: ['explosive'] });
DB.projectiles.add({ id: 't_sm_shot', speed: 12, radius: 0.3, lifetime: 1, pierce: 0, visual: 'bolt_fire' });
DB.abilities.addAll([
  { ...base, id: 't_sm_boomerang', script: 'projectile', targeting: 'dir', range: 6, params: { coeff: 1 } },
  { ...base, id: 't_sm_seeker', script: 'projectile', targeting: 'dir', range: 6, params: { coeff: 1 } },
  { ...base, id: 't_sm_rangeless', script: 'projectile', targeting: 'dir', range: 0, params: { coeff: 1 } },
]);
DB.projectiles.add({ id: 't_sm_boomerang_proj', speed: 12, radius: 0.3, lifetime: 9, pierce: -1, returns: true, visual: 'blade_physical' });
DB.projectiles.add({ id: 't_sm_seeker_proj', speed: 12, radius: 0.3, lifetime: 9, pierce: 0, homing: 6, visual: 'bolt_fire' });
DB.projectiles.add({ id: 't_sm_rangeless_proj', speed: 12, radius: 0.3, lifetime: 0.75, pierce: 0, visual: 'bolt_fire' });
DB.zones.add({
  id: 't_sm_field_zone',
  shape: 'circle',
  radius: 2,
  duration: 3,
  tickInterval: 0.5,
  enemyTick: [{ op: 'damage', coeff: 0.5, dtype: 'fire', target: 'target' }],
  allyTick: [{ op: 'heal', pctMaxHp: 0.01, target: 'target' }],
  tags: ['fire_field'],
  visual: 'zone_fire',
});
DB.summons.add({ ...DB.summons.get('summon_wolf'), id: 't_sm_pack_summon', cap: 2, hpPct: 0.2, damageCoeff: 0.6, duration: 20, tags: ['summon', 'beast'], attack: { ...DB.summons.get('summon_wolf').attack, status: 'bleed' } });

const mark = (id: string): EffectOp => ({ op: 'buff', id, stats: [], duration: 600, maxStacks: 999, target: 'self' });
const nodes: TalentNode[] = [];
function trig(id: string, on: TriggerEvent, opts: Partial<TriggerDef> & { cond?: TriggerCond } = {}, extra: EffectOp[] = []): void {
  nodes.push({ id, name: id, desc: '', icon: 'power', kind: 'passive', maxRank: 3, pos: { x: 0, y: 0 }, atRank1: { triggers: [{ id, on, effects: [mark(id), ...extra], ...opts }] } });
}
trig('sm_hit_fire', 'onHit', { cond: { abilityTag: 'fire' } });
trig('sm_hit_explosive', 'onHit', { cond: { abilityTag: 'explosive' } });
trig('sm_skillhit', 'onSkillHit');
trig('sm_hit', 'onHit');
trig('sm_kill_fire', 'onKill', { cond: { abilityTag: 'fire' } });
trig('sm_kill', 'onKill');
trig('sm_cast_rich', 'onCast', { cond: { resourceAbove: 0.5 } });
trig('sm_cast_poor', 'onCast', { cond: { resourceBelow: 0.5 } });
trig('sm_damaged', 'onDamaged');
trig('sm_block', 'onBlock');
trig('sm_heal', 'onHeal');
trig('sm_potion_heals', 'onPotion', {}, [{ op: 'heal', pctMaxHp: 0.05, target: 'self' }]);
trig('sm_summon', 'onSummon');
trig('sm_summon_beast', 'onSummon', { cond: { abilityTag: 'beast' } });
trig('sm_miniondeath', 'onMinionDeath');
trig('sm_status_bleed', 'onStatusApplied', { cond: { status: 'bleed' } });
trig('sm_roomstart', 'onRoomStart');
trig('sm_roomclear', 'onRoomClear');
// a trigger whose damage must neither re-trigger onHit nor loop
nodes.push({ id: 'sm_proc', name: 'proc', desc: '', icon: 'power', kind: 'passive', maxRank: 1, pos: { x: 0, y: 0 }, atRank1: { triggers: [{ id: 'sm_proc', on: 'onHit', effects: [{ op: 'damage', flat: 5, dtype: 'soul', target: 'target' }] }] } });
// rank scaling
nodes.push({
  id: 'sm_ranked',
  name: 'ranked',
  desc: '',
  icon: 'power',
  kind: 'passive',
  maxRank: 3,
  pos: { x: 0, y: 0 },
  perRank: {
    stats: [{ stat: 'power', op: 'add', value: 0.1 }],
    abilityMods: [
      { ability: 't_sm_bolt', param: 'coeff', op: 'add', value: 0.25 },
      { ability: 't_sm_bolt', param: 'range', op: 'add', value: 3 },
    ],
    triggers: [{ id: 'sm_ranked_t', on: 'onPotion', effects: [{ op: 'shield', flat: 10, duration: 60, target: 'self' }] }],
    flags: ['t_sm_counter_+1'],
  },
  atRank1: { flags: ['t_sm_switch'], triggers: [{ id: 'sm_ranked_r1', on: 'onPotion', effects: [{ op: 'resource', amount: 5, target: 'self' }] }] },
  atMax: { stats: [{ stat: 'armor', op: 'add', value: 50 }] },
});
DB.talentTrees.add({ id: 't_sm_tree', name: 'Semantik', desc: '', kind: 'character', pool: 'character', nodes });

const PHYS = DTYPE_INDEX.physical;
const FIRE = DTYPE_INDEX.fire;
const ALL: Record<string, number> = {};
for (const n of nodes) if (n.id !== 'sm_ranked' && n.id !== 'sm_proc') ALL[n.id] = 1;
const n = (a: Actor, id: string): number => buffStacks(a, id);

function lab(skills: [string, string, string] = ['t_sm_bolt', 't_sm_field', 't_sm_pack'], talents: Record<string, number> = ALL, two = false): { sim: GameSimImpl; p: Actor } {
  const sim = mkLab(two ? [loadout('vernichter', { skills, talents }), loadout('arkanistin')] : [loadout('vernichter', { skills, talents })]);
  const p = place(sim, 0, 8, 9, 0);
  p.base.add[S.critChance] = 0;
  p.base.add[S.weaponDamage] = 100;
  refreshStats(p);
  sim.world.players[0]!.resource = 100;
  sim.world.players[0]!.combatT = 1e9;
  if (two) place(sim, 1, 9, 9);
  drain(sim);
  return { sim, p };
}
const cast = (sim: GameSimImpl, slot: number): void => sim.command(0, { c: 'cast', slot });
const entry = (ability: string, param: string, op: 'add' | 'inc' | 'more', value: number, mult = 1): AbilityModEntry => ({ mod: { ability, param, op, value }, mult });

// ─────────────────────────────────────────────────────────────────────────────
describe('build: rank scaling and AbilityMod formula', () => {
  it('perRank stats / abilityMods / flag counts × rank; perRank triggers carry scale = rank; atRank1 once; atMax only at max rank', () => {
    const r2 = compileBuild(loadout('vernichter', { talents: { sm_ranked: 2 } }), campaign());
    expect(r2.stats.add[S.power]).toBeCloseTo(0.2);
    expect(r2.ability('t_sm_bolt')!.params.coeff).toBeCloseTo(1.5);
    expect(r2.ability('t_sm_bolt')!.range).toBeCloseTo(12);
    expect(r2.flagCount('t_sm_counter_+1')).toBe(2);
    expect(r2.flagCount('t_sm_switch')).toBe(1);
    expect(r2.triggers.find((t) => t.id === 'sm_ranked_t')!.scale).toBe(2);
    expect(r2.triggers.find((t) => t.id === 'sm_ranked_r1')!.scale).toBe(1);
    const armor2 = r2.stats.add[S.armor];
    const r3 = compileBuild(loadout('vernichter', { talents: { sm_ranked: 3 } }), campaign());
    expect(r3.stats.add[S.power]).toBeCloseTo(0.3);
    expect(r3.stats.add[S.armor] - armor2).toBe(50);
    // ranks above the maximum are capped
    expect(compileBuild(loadout('vernichter', { talents: { sm_ranked: 9 } }), campaign()).flagCount('t_sm_counter_+1')).toBe(3);
  });

  it('value = (base + Σadd) × (1 + Σinc) × Π(1 + more) on params and built-in fields', () => {
    const def = DB.abilities.get('t_sm_bolt');
    const ab = resolveAbility(def, [
      entry('t_sm_bolt', 'coeff', 'add', 1),
      entry('t_sm_bolt', 'coeff', 'inc', 0.5),
      entry('t_sm_bolt', 'coeff', 'inc', 0.5),
      entry('t_sm_bolt', 'coeff', 'more', 0.5),
      entry('tag:fire', 'cooldown', 'more', -0.25),
      entry('slot:skill', 'cooldown', 'more', -0.2),
      entry('slot:skill', 'range', 'inc', 0.5),
      entry('slot:skill', 'windup', 'add', 0.3),
      entry('slot:skill', 'recover', 'more', 1),
      entry('slot:basic', 'range', 'add', 99), // other slot: ignored
      entry('t_sm_bolt', 'newParam', 'add', 2, 3), // mods may introduce params (base 0), value × rank
    ]);
    expect(ab.params.coeff).toBeCloseTo((1 + 1) * (1 + 1) * 1.5);
    expect(ab.cooldown).toBeCloseTo(4 * 0.75 * 0.8);
    expect(ab.range).toBeCloseTo(9);
    expect(ab.windup).toBeCloseTo(0.3);
    expect(ab.recover).toBeCloseTo(0.2);
    expect(ab.params.newParam).toBe(6);
  });

  it('`more −1` yields 0; built-in fields never drop below 0', () => {
    const def = DB.abilities.get('t_sm_costly');
    const ab = resolveAbility(def, [entry('t_sm_costly', 'cost', 'more', -1), entry('t_sm_costly', 'coeff', 'more', -1), entry('t_sm_costly', 'cooldown', 'add', -99), entry('t_sm_costly', 'range', 'more', -3)]);
    expect(ab.cost).toBe(0);
    expect(ab.params.coeff).toBe(0);
    expect(ab.cooldown).toBe(0);
    expect(ab.range).toBe(0);
  });

  it('counting params are rounded to the nearest integer after the formula', () => {
    for (const name of ['count', 'charges', 'chains', 'jumps', 'hits', 'cap', 'everyNth', 'comboHits', 'maxTraps', 'maxMinions', 'chainCount', 'poisonStacks', 'finisherBleedStacks', 'st_bleed_stacks']) {
      expect(isIntegerParam(name), name).toBe(true);
    }
    for (const name of ['coeff', 'radius', 'duration', 'healPct', 'critBonus', 'tickCoeff', 'st_bleed', 'st_bleed_dur']) expect(isIntegerParam(name), name).toBe(false);
    const def = DB.abilities.get('t_sm_pack');
    const up = resolveAbility(def, [entry('t_sm_pack', 'count', 'inc', 0.3)]); // 2 × 1.3 = 2.6 → 3
    const down = resolveAbility(def, [entry('t_sm_pack', 'count', 'inc', 0.2)]); // 2 × 1.2 = 2.4 → 2
    const half = resolveAbility(def, [entry('t_sm_pack', 'count', 'inc', 0.25)]); // 2.5 → 3 (half up)
    expect([up.params.count, down.params.count, half.params.count]).toEqual([3, 2, 3]);
    expect(up.params.duration).toBe(9);
  });

  it('charges: abilities without charges have 1; add raises them; never below 1', () => {
    const def = DB.abilities.get('t_sm_bolt');
    expect(resolveAbility(def, []).charges).toBe(1);
    expect(resolveAbility(def, [entry('slot:skill', 'charges', 'add', 1)]).charges).toBe(2);
    expect(resolveAbility(def, [entry('slot:skill', 'charges', 'inc', 0.6)]).charges).toBe(2);
    expect(resolveAbility(def, [entry('slot:skill', 'charges', 'more', -1)]).charges).toBe(1);
  });

  it('negative costs are generation: group selectors never touch them, direct mods do, the sign never flips', () => {
    const def = DB.abilities.get('t_sm_gen');
    expect(resolveAbility(def, [entry('slot:skill', 'cost', 'more', -0.5), entry('tag:fire', 'cost', 'inc', 1)]).cost).toBe(-12);
    expect(resolveAbility(def, [entry('t_sm_gen', 'cost', 'more', 0.5)]).cost).toBe(-18);
    expect(resolveAbility(def, [entry('t_sm_gen', 'cost', 'add', 50)]).cost).toBe(0);
    // positive costs take every mod
    expect(resolveAbility(DB.abilities.get('t_sm_costly'), [entry('slot:skill', 'cost', 'more', -0.5)]).cost).toBe(30);
  });

  it('every class has at least the default potion charges', () => {
    const poor = { ...DB.classes.get('vernichter'), id: 't_sm_class', baseStats: { ...DB.classes.get('vernichter').baseStats, potionCharges: 1 } } as unknown as ClassDef;
    DB.classes.add(poor);
    const b = compileBuild(loadout('vernichter', { classId: 't_sm_class' as never }), campaign());
    expect(b.stats.add[S.potionCharges]).toBe(DEFAULT_POTION_CHARGES);
    for (const cls of DB.classes.all()) {
      const sim = mkSim([loadout(cls.id, { skills: [...cls.starterSkills] as [string, string, string], ultimate: null })]);
      expect(sim.world.players[0]!.potionsMax, cls.id).toBeGreaterThanOrEqual(DEFAULT_POTION_CHARGES);
    }
  });

  it('tooltip placeholders: {x%} and params ending in Pct / Chance are percentages, others raw with a decimal comma', () => {
    const def: AbilityDef = { ...DB.abilities.get('t_sm_bolt'), id: 't_sm_fmt', params: { coeff: 1.25, healPct: 0.125, critChance: 0.3, storePct: 0.2, count: 3, slow: 0.35 } };
    const ab = resolveAbility(def, []);
    expect(formatAbilityDesc('{coeff}× Waffenschaden, {count} Geschosse', ab)).toBe('1,25× Waffenschaden, 3 Geschosse');
    expect(formatAbilityDesc('heilt {healPct} % der LP', ab)).toBe('heilt 12,5 % der LP');
    expect(formatAbilityDesc('heilt {healPct}% der LP', ab)).toBe('heilt 12,5 % der LP');
    expect(formatAbilityDesc('{critChance} Chance, speichert {storePct} des Schadens', ab)).toBe('30 % Chance, speichert 20 % des Schadens');
    expect(formatAbilityDesc('verlangsamt um {slow%}', ab)).toBe('verlangsamt um 35 %');
    expect(formatAbilityDesc('{cooldown} s, {range} m, {charges} Aufladung, {cost} Mana, {unknown}', ab)).toBe('4 s, 6 m, 1 Aufladung, 0 Mana, {unknown}');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('trigger conditions and events', () => {
  it('abilityTag matches the hit tags AND the resolved tags of the causing ability', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const e = target(w, 11, 9, 'core_dummy');
    dealDamage(w, p, e, 10, PHYS, HF.NoCrit, null, null);
    expect(n(p, 'sm_hit_fire')).toBe(0);
    dealDamage(w, p, e, 10, PHYS, HF.NoCrit, null, ['fire']); // tag on the hit
    expect(n(p, 'sm_hit_fire')).toBe(1);
    dealDamage(w, p, e, 10, PHYS, HF.NoCrit, 't_sm_bolt', ['fire_field']); // zone-style tags, ability carries 'fire'
    expect(n(p, 'sm_hit_fire')).toBe(2);
    // projectile: ability tags ∪ ProjectileDef tags
    cast(sim, Slot.Skill1);
    stepSec(sim, 0.5);
    expect(n(p, 'sm_hit_fire')).toBe(3);
    expect(n(p, 'sm_hit_explosive')).toBe(1);
  });

  it('onKill carries the context of the killing hit (abilityTag works) and counts procs and summons', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const a = target(w, 11, 9, 'core_husk');
    dealDamage(w, p, a, 1e6, FIRE, HF.NoCrit, 't_sm_bolt', null);
    expect([n(p, 'sm_kill'), n(p, 'sm_kill_fire')]).toEqual([1, 1]);
    const b = target(w, 11, 10, 'core_husk');
    dealDamage(w, p, b, 1e6, PHYS, HF.NoCrit | HF.Proc, null, null); // proc kill: counts, but no fire context
    expect([n(p, 'sm_kill'), n(p, 'sm_kill_fire')]).toEqual([2, 1]);
    const wolf = spawnSummon(w, DB.summons.get('t_sm_pack_summon'), p, 9, 9);
    const c = target(w, 11, 11, 'core_husk');
    dealDamage(w, wolf, c, 1e6, PHYS, HF.NoCrit | HF.Proc, null, null);
    expect(n(p, 'sm_kill')).toBe(3);
  });

  it('resourceAbove / resourceBelow are fractions of the maximum; onCast sees the resource before the cost is paid', () => {
    const { sim, p } = lab(['t_sm_costly', 't_sm_gen', 't_sm_bolt']);
    const pl = sim.world.players[0]!;
    pl.resource = 70; // 70 % → paying 60 leaves 10 %
    cast(sim, Slot.Skill1);
    stepSec(sim, 0.4);
    expect(pl.resource).toBeLessThan(15);
    expect([n(p, 'sm_cast_rich'), n(p, 'sm_cast_poor')]).toEqual([1, 0]);
    pl.resource = 40;
    cast(sim, Slot.Skill2); // generates 12 at the effect moment: 40 → 52, the condition still sees 40 %
    stepSec(sim, 0.4);
    expect(pl.resource).toBeCloseTo(52, 0);
    expect([n(p, 'sm_cast_rich'), n(p, 'sm_cast_poor')]).toEqual([1, 1]);
    // exactly at the threshold counts as "above"
    pl.resource = 50;
    cast(sim, Slot.Skill3);
    stepSec(sim, 0.4);
    expect(n(p, 'sm_cast_rich')).toBe(2);
  });

  it('onDamaged (hit cost hp) and onBlock (fully absorbed) are exclusive; DoT ticks fire neither', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const e = target(w, 11, 9, 'core_husk');
    addShield(w, p, p, 50, 10);
    dealDamage(w, e, p, 20, PHYS, HF.True | HF.Unavoidable, null, null); // swallowed by the shield
    expect([n(p, 'sm_damaged'), n(p, 'sm_block')]).toEqual([0, 1]);
    dealDamage(w, e, p, 50, PHYS, HF.True | HF.Unavoidable, null, null); // 30 shield + 20 hp
    expect([n(p, 'sm_damaged'), n(p, 'sm_block')]).toEqual([1, 1]);
    dealDamage(w, e, p, 10, PHYS, HF.True | HF.Unavoidable, null, null);
    expect([n(p, 'sm_damaged'), n(p, 'sm_block')]).toEqual([2, 1]);
    dealDamage(w, e, p, 10, PHYS, HF.True | HF.Dot, null, null);
    expect([n(p, 'sm_damaged'), n(p, 'sm_block')]).toEqual([2, 1]);
  });

  it('trigger damage is a proc: it never fires onHit again, but its kills count', () => {
    const { sim, p } = lab(undefined, { sm_hit: 1, sm_kill: 1, sm_proc: 1 });
    const w = sim.world;
    const e = target(w, 11, 9, 'core_dummy');
    dealDamage(w, p, e, 10, PHYS, HF.NoCrit, null, null);
    expect(n(p, 'sm_hit')).toBe(1);
    expect(Math.round(e.maxHp - e.hp)).toBeGreaterThanOrEqual(15); // 10 + 5 proc
    const husk = target(w, 11, 10, 'core_husk');
    husk.hp = 12;
    dealDamage(w, p, husk, 10, PHYS, HF.NoCrit | HF.True, null, null); // the 5 proc damage finishes it
    expect(husk.alive).toBe(false);
    expect(n(p, 'sm_kill')).toBe(1);
  });

  it('onHeal: ability heals fire (also at full hp); trigger heals and potions do not; zone ticks are rate limited', () => {
    const { sim, p } = lab(['t_sm_heal', 't_sm_field', 't_sm_bolt']);
    const w = sim.world;
    p.hp = p.maxHp * 0.5;
    cast(sim, Slot.Skill1);
    stepN(sim, 2);
    expect(n(p, 'sm_heal')).toBe(1);
    p.hp = p.maxHp;
    healActor(w, p, p, 30);
    expect(n(p, 'sm_heal')).toBe(2);
    expect([lastHeal.amount, lastHeal.overheal]).toEqual([0, 30]);
    // potion + heal inside a trigger: quiet
    p.hp = p.maxHp * 0.5;
    usePotion(w, w.players[0]!);
    expect(n(p, 'sm_potion_heals')).toBe(1);
    expect(n(p, 'sm_heal')).toBe(2);
    // zone heal ticks every 0.25 s for 2 s → at most one onHeal per second
    p.hp = p.maxHp * 0.2;
    const before = n(p, 'sm_heal');
    sim.command(0, { c: 'cast', slot: Slot.Skill2, ax: 0.01, ay: 0, ground: true });
    stepSec(sim, 2.05);
    const fired = n(p, 'sm_heal') - before;
    expect(fired).toBeGreaterThanOrEqual(2);
    expect(fired).toBeLessThanOrEqual(Math.ceil(2.05 / ZONE_HEAL_TRIGGER_INTERVAL) + 1);
  });

  it('zone ticks are procs (no onHit) unless the script opts in with zoneTicksAsHits', () => {
    const { sim, p } = lab(['t_sm_field', 't_sm_bolt', 't_sm_pack']);
    const w = sim.world;
    target(w, 12, 9, 'core_dummy');
    sim.command(0, { c: 'cast', slot: Slot.Skill1, ax: 4, ay: 0, ground: true });
    stepSec(sim, 1);
    expect(n(p, 'sm_hit')).toBe(0);
    const z = w.zones[0];
    zoneTicksAsHits(z);
    stepSec(sim, 1);
    expect(n(p, 'sm_skillhit')).toBeGreaterThanOrEqual(3);
    expect(n(p, 'sm_hit_fire')).toBeGreaterThanOrEqual(3); // ability tags through the zone's ability id
  });

  it('`cooldown` without ability shortens the three skill slots only (seconds, then pct of the rest)', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const pl = w.players[0]!;
    for (const s of pl.slots) {
      s.charges = 0;
      s.cd = 10;
      s.cdMax = 10;
    }
    runEffects(w, [{ op: 'cooldown', seconds: 2 }], p, null, p.x, p.y);
    expect(pl.slots.map((s) => s.cd)).toEqual([10, 8, 8, 8, 10, 10]);
    runEffects(w, [{ op: 'cooldown', pct: 0.5 }], p, null, p.x, p.y, 1);
    expect(pl.slots.map((s) => s.cd)).toEqual([10, 4, 4, 4, 10, 10]);
    runEffects(w, [{ op: 'cooldown', ability: 'slot:dash', pct: 1 }], p, null, p.x, p.y);
    expect(pl.slots[Slot.Dash].cd).toBeLessThan(0.01);
    expect(pl.slots[Slot.Ultimate].cd).toBe(10);
  });

  it('onAllyDowned: target = the downed partner; `zone at: partner` uses the position of a downed partner too', () => {
    const { sim, p } = lab(undefined, {}, true);
    const w = sim.world;
    w.rules.downed = 'coop';
    w.reviveTokens = 1;
    const partner = w.players[1]!.actor;
    place(sim, 1, 20, 12);
    partner.invulnT = 0;
    dealDamage(w, null, partner, 1e9, PHYS, HF.True | HF.Unavoidable, null, null);
    expect(partner.downed).toBe(true);
    runEffects(w, [{ op: 'zone', zone: 't_sm_field_zone', at: 'partner' }], p, partner, partner.x, partner.y);
    expect(w.zones.length).toBe(1);
    expect([w.zones[0].x, w.zones[0].y]).toEqual([20, 12]);
    // …while `target: 'partner'` effects still need a standing partner
    runEffects(w, [{ op: 'shield', flat: 10, duration: 5, target: 'partner' }], p, null, p.x, p.y);
    expect(partner.shield).toBe(0);
  });

  it('room events: loadRoom fires onRoomStart, fireTriggersAll(onRoomClear) reaches every standing player', () => {
    const { sim, p } = lab();
    const w = sim.world;
    loadRoom(w, w.layout);
    expect(n(p, 'sm_roomstart')).toBe(1);
    fireTriggersAll(w, TE.onRoomClear);
    expect(n(p, 'sm_roomclear')).toBe(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('abilities: params override def numbers', () => {
  it('projectiles of abilities fly `range` metres (range mods and the id convention <ability>_proj work)', () => {
    const run = (talents: Record<string, number>): number => {
      const { sim } = lab(['t_sm_bolt', 't_sm_field', 't_sm_pack'], talents);
      cast(sim, Slot.Skill1);
      stepN(sim, 2);
      const pr = sim.world.projectiles[0];
      expect(pr.def.id).toBe('t_sm_bolt_proj');
      return pr.maxLife * pr.speed;
    };
    expect(run({})).toBeCloseTo(6, 5); // ProjectileDef.lifetime would allow 60 m
    expect(run({ sm_ranked: 1 })).toBeCloseTo(9, 5);
  });

  it('projectile range: returning projectiles turn around at the range, homing gets 50 % slack, range 0 keeps the def lifetime', () => {
    const { sim } = lab(['t_sm_boomerang', 't_sm_seeker', 't_sm_rangeless'], {});
    const w = sim.world;
    const life = (slot: number): number => {
      cast(sim, slot);
      stepSec(sim, 0.4);
      const pr = w.projectiles[w.projectiles.length - 1];
      return pr.maxLife;
    };
    expect(life(Slot.Skill1)).toBeCloseTo((6 / 12) * 2, 5);
    expect(life(Slot.Skill2)).toBeCloseTo((6 / 12) * 1.5, 5);
    expect(life(Slot.Skill3)).toBeCloseTo(0.75, 5);
  });

  it('castAnim overrides the animation of the running cast', () => {
    const { sim, p } = lab();
    cast(sim, Slot.Skill1);
    stepN(sim, 1);
    expect(ANIM_IDS[p.anim]).toBe('cast1');
    castAnim(sim.world.players[0]!.ctx, 'attack_heavy');
    expect(ANIM_IDS[p.anim]).toBe('attack_heavy');
  });

  it('zones placed by abilities take radius / duration / tickInterval / coeff / healPct from the params', () => {
    const { sim, p } = lab();
    const w = sim.world;
    sim.command(0, { c: 'cast', slot: Slot.Skill2, ax: 3, ay: 0, ground: true });
    stepN(sim, 2);
    const z = w.zones[0];
    expect(z.def.id).toBe('t_sm_field_zone');
    expect(z.radius).toBeCloseTo(4);
    expect(z.dur).toBeCloseTo(6);
    expect(z.tickInterval).toBeCloseTo(0.25);
    expect(z.amount).toBeCloseTo(100); // tickCoeff 1 × attack damage replaces the def's 0.5
    expect(z.healPct).toBeCloseTo(0.05);
    // heal ticks use the param (5 % per tick), not the def's 1 %
    p.hp = 1;
    const e = target(w, 11.5, 9, 'core_dummy');
    stepSec(sim, 0.3);
    expect(p.hp).toBeGreaterThan(p.maxHp * 0.05);
    expect(Math.round(e.maxHp - e.hp)).toBeGreaterThanOrEqual(100);
  });

  it('zones spawned by a trigger effect use the def numbers; EffectOp duration / radius / coeff override them', () => {
    const { sim, p } = lab();
    const w = sim.world;
    runEffects(w, [{ op: 'zone', zone: 't_sm_field_zone', at: 'self' }], p, null, p.x, p.y);
    runEffects(w, [{ op: 'zone', zone: 't_sm_field_zone', at: 'self', duration: 8, radius: 5, coeff: 2 }], p, null, p.x, p.y);
    const [a, b] = w.zones;
    expect([a.radius, a.dur, a.tickInterval, a.amount, a.healPct]).toEqual([2, 3, 0.5, -1, -1]);
    expect([b.radius, b.dur, b.amount]).toEqual([5, 8, 200]);
  });

  it('summon abilities: <ability>_summon convention, params hpPct / damageCoeff / duration / cap, onSummon once per cast', () => {
    const { sim, p } = lab();
    const w = sim.world;
    cast(sim, Slot.Skill3);
    stepN(sim, 2);
    const wolves = w.actors.filter((a) => a.kind === EntKind.Summon && a.alive);
    expect(wolves.length).toBe(2);
    expect(wolves[0].summonDef!.id).toBe('t_sm_pack_summon');
    expect(wolves[0].maxHp).toBeCloseTo(p.maxHp * 0.5, 0);
    expect(wolves[0].dmgCoeffMul).toBeCloseTo(2);
    expect(wolves[0].life).toBeGreaterThan(8.5);
    expect([n(p, 'sm_summon'), n(p, 'sm_summon_beast')]).toEqual([1, 1]);
    // cap param 3 (def: 2): a second cast replaces one unit silently
    stepSec(sim, 0.4);
    w.players[0]!.slots[Slot.Skill3].charges = 1;
    cast(sim, Slot.Skill3);
    stepSec(sim, 0.4);
    expect(countSummons(w, p.id, DB.summons.get('t_sm_pack_summon'))).toBe(3);
    expect(n(p, 'sm_miniondeath')).toBe(0);
  });

  it('effect summons: own pool of SummonDef.cap, never displace ability summons; onSummon once per op', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const def = DB.summons.get('t_sm_pack_summon');
    const mine = [spawnSummon(w, def, p, 9, 9), spawnSummon(w, def, p, 9, 10)];
    runEffects(w, [{ op: 'summon', summon: def.id, count: 3, duration: 5, at: 'self' }], p, null, p.x, p.y);
    expect(n(p, 'sm_summon')).toBe(1);
    expect(mine.every((m) => m.alive)).toBe(true);
    const extras = w.actors.filter((a) => a.kind === EntKind.Summon && a.alive && a.extraSummon);
    expect(extras.length).toBe(def.cap); // 3 requested, pool size 2
    expect(extras[0].life).toBeLessThanOrEqual(5);
  });

  it('onMinionDeath: killed minions fire it, expired / replaced ones do not; minion statuses fire onStatusApplied', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const def = DB.summons.get('t_sm_pack_summon');
    const a = spawnSummon(w, def, p, 9, 9);
    const b = spawnSummon(w, def, p, 9, 10);
    expireSummon(w, a);
    expect(n(p, 'sm_miniondeath')).toBe(0);
    dealDamage(w, null, b, 1e9, PHYS, HF.True | HF.Unavoidable, null, null);
    expect(n(p, 'sm_miniondeath')).toBe(1);
    // a minion's attack applies bleed → counts as applied by the owner
    const c = spawnSummon(w, def, p, 10, 9);
    const e = target(w, 11, 9, 'core_dummy');
    stepSec(sim, 2);
    expect(c.alive).toBe(true);
    expect(hasStatus(e, 'bleed')).toBe(true);
    expect(n(p, 'sm_status_bleed')).toBeGreaterThanOrEqual(1);
    expect(n(p, 'sm_hit')).toBe(0); // …but minion hits are not the owner's hits
  });

  it("`allies`: both players; heal and status ops also reach the source player's own summons", () => {
    const { sim, p } = lab(undefined, ALL, true);
    const w = sim.world;
    const partner = w.players[1]!.actor;
    const wolf = spawnSummon(w, DB.summons.get('t_sm_pack_summon'), p, 9, 10);
    p.hp = partner.hp = 10;
    wolf.hp = 1;
    runEffects(w, [{ op: 'heal', flat: 20, target: 'allies' }, { op: 'status', status: 'might', duration: 5, target: 'allies' }, { op: 'shield', flat: 30, duration: 5, target: 'allies' }], p, null, p.x, p.y);
    expect([p.hp, partner.hp, wolf.hp].map(Math.round)).toEqual([30, 30, 21]);
    expect([hasStatus(p, 'might'), hasStatus(partner, 'might'), hasStatus(wolf, 'might')]).toEqual([true, true, true]);
    expect([p.shield, partner.shield, wolf.shield]).toEqual([30, 30, 0]);
  });

  it('basic attacks: resource per hit is granted once per swing; anim attack1/2/3 follows the combo step', () => {
    const cls = { ...DB.classes.get('vernichter'), id: 't_sm_swinger', basicAttacks: { grossschwert: 't_sm_swing', kriegshammer: 't_sm_swing', doppelaxt: 't_sm_swing' } } as unknown as ClassDef;
    DB.classes.add(cls);
    const sim = mkLab([loadout('vernichter', { classId: 't_sm_swinger' as never })]);
    const w = sim.world;
    const p = place(sim, 0, 8, 9, 0);
    const pl = w.players[0]!;
    for (let i = 0; i < 4; i++) target(w, 9.5, 8 + i * 0.6, 'core_dummy');
    pl.resource = 0;
    const anims: string[] = [];
    for (let i = 0; i < 4; i++) {
      sim.command(0, { c: 'cast', slot: Slot.Basic });
      stepN(sim, 1);
      anims.push(ANIM_IDS[p.anim]);
      stepSec(sim, 0.6);
    }
    // 4 swings × 4 targets, 8 rage per basic hit → 32 (not 128)
    expect(pl.resource).toBeCloseTo(4 * cls.resource.onBasicHit, 0);
    expect(anims).toEqual(['attack1', 'attack2', 'attack3', 'attack3']);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('rewards and soul energy', () => {
  it('soulGain: the higher stat of the two players applies (no stacking), costs are not scaled', () => {
    const { sim, p } = lab(undefined, {}, true);
    const w = sim.world;
    const partner = w.players[1]!.actor;
    p.base.add[S.soulGain] = 0.2;
    partner.base.add[S.soulGain] = 0.5;
    refreshStats(p);
    refreshStats(partner);
    w.gainSoulEnergy(10);
    expect(w.soulEnergy).toBeCloseTo(15);
    runEffects(w, [{ op: 'soulEnergy', amount: 10 }], p, null, p.x, p.y);
    expect(w.soulEnergy).toBeCloseTo(30);
    w.addSoulEnergy(-10);
    expect(w.soulEnergy).toBeCloseTo(20);
    // soul orbs are gains as well
    const pk = dropPickup(w, PickupKind.SoulOrb, 4, p.x, p.y);
    pk.delay = 0;
    pk.x = p.x;
    pk.y = p.y;
    stepN(sim, 1);
    expect(w.soulEnergy).toBeCloseTo(26, 0);
  });

  it('xpGain / goldFind / magicFind enter grants and loot rolls per player', () => {
    const { sim, p } = lab(undefined, {}, true);
    const w = sim.world;
    p.base.add[S.xpGain] = 0.2;
    p.base.add[S.goldFind] = 0.5;
    p.base.add[S.magicFind] = 0.25;
    refreshStats(p);
    expect([xpFor(w, 0, 100), xpFor(w, 1, 100)]).toEqual([120, 100]);
    expect([goldFor(w, 0, 100), goldFor(w, 1, 100)]).toEqual([150, 100]);
    expect([magicFindOf(w, 0), magicFindOf(w, 1)]).toEqual([0.25, 0]);
    drain(sim);
    grantXp(w, 100, 'run_end');
    grantGold(w, 40, 'chest');
    const grants = drain(sim).filter((e): e is Extract<SimEvent, { t: 'grant' }> => e.t === 'grant');
    expect(grants.map((g) => [g.player, g.xp ?? 0, g.gold ?? 0])).toEqual([
      [0, 120, 0],
      [1, 100, 0],
      [0, 0, 60],
      [1, 0, 40],
    ]);
    const opts = lootRollOptions(w, 0, 12, { rare: 1 });
    expect([opts.classId, opts.ilvl, opts.magicFind, opts.lootQuality, opts.difficulty, opts.ngPlus]).toEqual(['vernichter', 12, 0.25, 1, 0, false]);
    // gold picked up from the ground: the collector's goldFind
    const pk = dropPickup(w, PickupKind.Gold, 10, p.x, p.y);
    pk.delay = 0;
    pk.x = p.x;
    pk.y = p.y;
    stepN(sim, 1);
    const g = drain(sim).find((e) => e.t === 'grant') as Extract<SimEvent, { t: 'grant' }>;
    expect(g.gold).toBe(15);
  });
});
