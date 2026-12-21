import { describe, expect, it } from 'vitest';
import { Btn, DB, loadout, mkLab, place, setInput, stepN, stepSec, target } from './helpers';
import type { EffectOp, TalentNode, TriggerCond, TriggerDef, TriggerEvent } from '../../../src/data/types';
import { Slot } from '../../../src/sim/api';
import { buffStacks } from '../../../src/sim/combat/buffs';
import { dealDamage, healActor } from '../../../src/sim/combat/damage';
import { HF } from '../../../src/sim/combat/flags';
import { applyStatusId, refreshStats } from '../../../src/sim/combat/status';
import { TE, fireTriggers, fireTriggersAll } from '../../../src/sim/combat/triggers';
import { usePotion } from '../../../src/sim/players/control';
import { DTYPE_INDEX, S } from '../../../src/sim/core/stats';
import type { Actor } from '../../../src/sim/core/entities';
import type { GameSimImpl } from '../../../src/sim';

// Each test trigger adds one stack of a marker buff named after the node.
const mark = (id: string): EffectOp => ({ op: 'buff', id, stats: [], duration: 600, maxStacks: 999, target: 'self' });
const nodes: TalentNode[] = [];
function trig(id: string, on: TriggerEvent, opts: Partial<TriggerDef> & { cond?: TriggerCond } = {}): void {
  nodes.push({ id, name: id, desc: '', icon: 'power', kind: 'passive', maxRank: 3, pos: { x: 0, y: 0 }, atRank1: { triggers: [{ id, on, effects: [mark(id)], ...opts }] } });
}
trig('tt_hit', 'onHit');
trig('tt_hit_tag', 'onHit', { cond: { abilityTag: 'aoe' } });
trig('tt_hit_ability', 'onHit', { cond: { abilityId: 'vn_zerschmetterer' } });
trig('tt_hit_fire', 'onHit', { cond: { dtype: 'fire' } });
trig('tt_hit_burning', 'onHit', { cond: { targetStatus: 'burn' } });
trig('tt_hit_self_might', 'onHit', { cond: { selfStatus: 'might' } });
trig('tt_hit_low', 'onHit', { cond: { hpBelow: 0.5 } });
trig('tt_hit_high', 'onHit', { cond: { hpAbove: 0.5 } });
trig('tt_hit_tlow', 'onHit', { cond: { targetHpBelow: 0.5 } });
trig('tt_hit_thigh', 'onHit', { cond: { targetHpAbove: 0.5 } });
trig('tt_hit_elite', 'onHit', { cond: { targetIsElite: true } });
trig('tt_hit_boss', 'onHit', { cond: { targetIsBoss: true } });
trig('tt_hit_nth', 'onHit', { cond: { everyNth: 3 } });
trig('tt_hit_icd', 'onHit', { icd: 1 });
trig('tt_hit_never', 'onHit', { chance: 0 });
trig('tt_hit_half', 'onHit', { chance: 0.5 });
trig('tt_hit_res_hi', 'onHit', { cond: { resourceAbove: 0.5 } }); // fractions of the maximum resource (binding rule)
trig('tt_hit_res_lo', 'onHit', { cond: { resourceBelow: 0.5 } });
trig('tt_hit_near', 'onHit', { cond: { enemiesNear: 3 } });
trig('tt_hit_pwithin', 'onHit', { cond: { partnerWithin: 5 } });
trig('tt_hit_pbeyond', 'onHit', { cond: { partnerBeyond: 5 } });
trig('tt_hit_pdown', 'onHit', { cond: { partnerDowned: true } });
trig('tt_basic', 'onBasicHit');
trig('tt_skill', 'onSkillHit');
trig('tt_crit', 'onCrit');
trig('tt_kill', 'onKill');
trig('tt_elitekill', 'onEliteKill');
trig('tt_damaged', 'onDamaged');
trig('tt_dodge', 'onDodge');
trig('tt_block', 'onBlock');
trig('tt_shieldbreak', 'onShieldBreak');
trig('tt_dash', 'onDash');
trig('tt_cast', 'onCast');
trig('tt_ult', 'onUltimate');
trig('tt_heal', 'onHeal');
trig('tt_status', 'onStatusApplied');
trig('tt_status_burn', 'onStatusApplied', { cond: { status: 'burn' } });
trig('tt_lowhp', 'onLowHp');
trig('tt_lowhp60', 'onLowHp', { cond: { hpBelow: 0.6 } });
trig('tt_roomstart', 'onRoomStart');
trig('tt_roomclear', 'onRoomClear');
trig('tt_interval', 'onInterval', { interval: 0.5 });
trig('tt_potion', 'onPotion');
trig('tt_summon', 'onSummon');
trig('tt_miniondeath', 'onMinionDeath');
trig('tt_pickup', 'onPickup');
trig('tt_synergy', 'onSynergy');
trig('tt_synergy_x', 'onSynergy', { cond: { synergyId: 'kettenblitz' } });
trig('tt_soulact', 'onSoulAct');
trig('tt_revive', 'onRevive');
trig('tt_allydown', 'onAllyDowned');
// rank scaling: the heal amount is multiplied by the rank
nodes.push({ id: 'tt_scaled', name: 'scaled', desc: '', icon: 'power', kind: 'passive', maxRank: 3, pos: { x: 0, y: 0 }, perRank: { triggers: [{ id: 'tt_scaled', on: 'onKill', effects: [{ op: 'heal', flat: 10, target: 'self' }] }] } });
DB.talentTrees.add({ id: 'tt_tree', name: 'Trigger', desc: '', kind: 'character', pool: 'character', nodes });

const PHYS = DTYPE_INDEX.physical;
const all: Record<string, number> = {};
for (const n of nodes) all[n.id] = 1;

function lab(two = false): { sim: GameSimImpl; p: Actor; e: Actor } {
  const sim = mkLab(two ? [loadout('vernichter', { talents: all }), loadout('arkanistin')] : [loadout('vernichter', { talents: all })]);
  const p = place(sim, 0, 10, 9);
  p.base.add[S.critChance] = 0;
  p.base.add[S.weaponDamage] = 100;
  refreshStats(p);
  if (two) place(sim, 1, 12, 9);
  const e = target(sim.world, 13, 9, 'core_dummy');
  sim.world.players[0]!.combatT = 1e9;
  return { sim, p, e };
}
const n = (a: Actor, id: string): number => buffStacks(a, id);
const hit = (sim: GameSimImpl, p: Actor, e: Actor, hf = 0, dt = PHYS, ability: string | null = null, tags: string[] | null = null): number =>
  dealDamage(sim.world, p, e, 10, dt, hf | HF.NoCrit, ability, tags);

describe('trigger conditions', () => {
  it('ability, tag, damage type and status conditions', () => {
    const { sim, p, e } = lab();
    hit(sim, p, e);
    expect(n(p, 'tt_hit')).toBe(1);
    expect(n(p, 'tt_hit_tag') + n(p, 'tt_hit_ability') + n(p, 'tt_hit_fire') + n(p, 'tt_hit_burning') + n(p, 'tt_hit_self_might')).toBe(0);
    hit(sim, p, e, 0, DTYPE_INDEX.fire, 'vn_zerschmetterer', ['melee', 'aoe']);
    expect(n(p, 'tt_hit_tag')).toBe(1);
    expect(n(p, 'tt_hit_ability')).toBe(1);
    expect(n(p, 'tt_hit_fire')).toBe(1);
    applyStatusId(sim.world, e, 'burn', 1, 0, null);
    applyStatusId(sim.world, p, 'might');
    hit(sim, p, e);
    expect(n(p, 'tt_hit_burning')).toBe(1);
    expect(n(p, 'tt_hit_self_might')).toBe(1);
  });

  it('hp, target hp, elite / boss and resource conditions', () => {
    const { sim, p, e } = lab();
    const pl = sim.world.players[0]!;
    pl.resource = 80;
    hit(sim, p, e);
    expect([n(p, 'tt_hit_high'), n(p, 'tt_hit_low'), n(p, 'tt_hit_thigh'), n(p, 'tt_hit_tlow')]).toEqual([1, 0, 1, 0]);
    expect([n(p, 'tt_hit_res_hi'), n(p, 'tt_hit_res_lo'), n(p, 'tt_hit_elite'), n(p, 'tt_hit_boss')]).toEqual([1, 0, 0, 0]);
    p.hp = p.maxHp * 0.3;
    e.hp = e.maxHp * 0.3;
    pl.resource = 20;
    e.elite = true;
    e.boss = true;
    hit(sim, p, e);
    expect([n(p, 'tt_hit_high'), n(p, 'tt_hit_low'), n(p, 'tt_hit_thigh'), n(p, 'tt_hit_tlow')]).toEqual([1, 1, 1, 1]);
    expect([n(p, 'tt_hit_res_hi'), n(p, 'tt_hit_res_lo'), n(p, 'tt_hit_elite'), n(p, 'tt_hit_boss')]).toEqual([1, 1, 1, 1]);
  });

  it('everyNth, icd and chance', () => {
    const { sim, p, e } = lab();
    for (let i = 0; i < 9; i++) hit(sim, p, e);
    expect(n(p, 'tt_hit')).toBe(9);
    expect(n(p, 'tt_hit_nth')).toBe(3);
    expect(n(p, 'tt_hit_icd')).toBe(1);
    expect(n(p, 'tt_hit_never')).toBe(0);
    stepSec(sim, 1.1);
    hit(sim, p, e);
    expect(n(p, 'tt_hit_icd')).toBe(2);
    for (let i = 0; i < 190; i++) hit(sim, p, e);
    expect(n(p, 'tt_hit_half')).toBeGreaterThan(70);
    expect(n(p, 'tt_hit_half')).toBeLessThan(130);
  });

  it('enemiesNear and partner conditions', () => {
    const { sim, p, e } = lab(true);
    const w = sim.world;
    hit(sim, p, e);
    expect([n(p, 'tt_hit_near'), n(p, 'tt_hit_pwithin'), n(p, 'tt_hit_pbeyond'), n(p, 'tt_hit_pdown')]).toEqual([0, 1, 0, 0]);
    target(w, 11, 10, 'core_dummy');
    target(w, 11, 8, 'core_dummy');
    place(sim, 1, 20, 9);
    hit(sim, p, e);
    expect([n(p, 'tt_hit_near'), n(p, 'tt_hit_pwithin'), n(p, 'tt_hit_pbeyond'), n(p, 'tt_hit_pdown')]).toEqual([1, 1, 1, 0]);
    const partner = w.players[1]!.actor;
    partner.downed = true;
    hit(sim, p, e);
    expect(n(p, 'tt_hit_pdown')).toBe(1);
    expect(n(p, 'tt_hit_pbeyond')).toBe(2); // a downed partner counts as absent
  });
});

describe('trigger events', () => {
  it('hit-like events: basic / skill / crit / kill / elite kill, not for DoTs or procs', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    hit(sim, p, e, HF.Basic);
    hit(sim, p, e, HF.Skill);
    hit(sim, p, e, HF.Ultimate);
    dealDamage(w, p, e, 10, PHYS, HF.ForceCrit, null, null);
    hit(sim, p, e, HF.Dot);
    hit(sim, p, e, HF.Proc);
    expect([n(p, 'tt_hit'), n(p, 'tt_basic'), n(p, 'tt_skill'), n(p, 'tt_crit')]).toEqual([4, 1, 2, 1]);
    const weak = target(w, 12, 10, 'core_husk', { elite: true });
    dealDamage(w, p, weak, 1e7, PHYS, HF.NoCrit, null, null);
    expect([n(p, 'tt_kill'), n(p, 'tt_elitekill')]).toEqual([1, 1]);
    p.hp = 50;
    const hp = p.hp;
    const weak2 = target(w, 12, 11, 'core_husk');
    dealDamage(w, p, weak2, 1e7, PHYS, HF.NoCrit, null, null);
    expect(n(p, 'tt_elitekill')).toBe(1);
    expect(p.hp).toBeCloseTo(hp + 10); // tt_scaled at rank 1 heals 10 per kill
  });

  it('scales trigger effects with the talent rank', () => {
    const sim = mkLab([loadout('vernichter', { talents: { tt_scaled: 3 } })]);
    const p = place(sim, 0, 10, 9);
    p.hp = 50;
    const weak = target(sim.world, 12, 10, 'core_husk');
    dealDamage(sim.world, p, weak, 1e7, PHYS, HF.NoCrit, null, null);
    expect(p.hp).toBeCloseTo(80);
  });

  it('defensive events: damaged, dodge, block, shield break, low hp', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    dealDamage(w, e, p, 10, PHYS, HF.NoCrit, null, null);
    expect(n(p, 'tt_damaged')).toBe(1);
    applyStatusId(w, p, 'barrier', 1);
    dealDamage(w, e, p, 10, PHYS, HF.NoCrit, null, null);
    expect(n(p, 'tt_block')).toBe(1);
    w.players[0]!.actor.shields[0].amount = 5;
    p.shield = 5;
    dealDamage(w, e, p, 50, PHYS, HF.NoCrit | HF.True, null, null);
    expect(n(p, 'tt_shieldbreak')).toBe(1);
    p.base.add[S.dodge] = 1;
    refreshStats(p);
    for (let i = 0; i < 20; i++) dealDamage(w, e, p, 10, PHYS, HF.NoCrit, null, null);
    expect(n(p, 'tt_dodge')).toBeGreaterThan(3);
    p.base.add[S.dodge] = 0;
    refreshStats(p);
    // low hp: fires once when crossing the threshold (default 30 %, custom 60 %)
    p.hp = p.maxHp;
    dealDamage(w, e, p, p.maxHp * 0.45, PHYS, HF.True | HF.NoCrit, null, null);
    expect([n(p, 'tt_lowhp60'), n(p, 'tt_lowhp')]).toEqual([1, 0]);
    dealDamage(w, e, p, p.maxHp * 0.3, PHYS, HF.True | HF.NoCrit, null, null);
    expect([n(p, 'tt_lowhp60'), n(p, 'tt_lowhp')]).toEqual([1, 1]);
    dealDamage(w, e, p, p.maxHp * 0.05, PHYS, HF.True | HF.NoCrit, null, null);
    expect([n(p, 'tt_lowhp60'), n(p, 'tt_lowhp')]).toEqual([1, 1]);
  });

  it('action events: cast, ultimate, dash, potion, heal, status applied', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    const pl = w.players[0]!;
    pl.resource = 100;
    pl.ultCharge = 100;
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 1);
    expect([n(p, 'tt_cast'), n(p, 'tt_ult'), n(p, 'tt_dash')]).toEqual([1, 0, 0]);
    setInput(sim, 0, 0, 1, Btn.Dash);
    stepN(sim, 3);
    setInput(sim, 0, 0, 0, 0);
    expect(n(p, 'tt_dash')).toBe(1);
    stepSec(sim, 0.5);
    sim.command(0, { c: 'cast', slot: Slot.Ultimate });
    stepSec(sim, 1.5);
    expect([n(p, 'tt_cast'), n(p, 'tt_ult')]).toEqual([2, 1]);
    expect(pl.ultCharge).toBeLessThan(100);
    p.hp = 10;
    expect(usePotion(w, pl)).toBe(true);
    expect(n(p, 'tt_potion')).toBe(1);
    expect(p.hp).toBeGreaterThan(10);
    healActor(w, p, p, 5);
    expect(n(p, 'tt_heal')).toBeGreaterThanOrEqual(1);
    const before = n(p, 'tt_status');
    applyStatusId(w, e, 'slow', 1, 0, p);
    applyStatusId(w, e, 'burn', 1, 0, p);
    expect(n(p, 'tt_status') - before).toBe(2);
    expect(n(p, 'tt_status_burn')).toBe(1);
  });

  it('room events and onInterval (only while fighting)', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const pl = w.players[0]!;
    fireTriggersAll(w, TE.onRoomStart);
    fireTriggersAll(w, TE.onRoomClear);
    expect([n(p, 'tt_roomstart'), n(p, 'tt_roomclear')]).toEqual([1, 1]);
    const start = n(p, 'tt_interval');
    stepSec(sim, 2.05);
    expect(n(p, 'tt_interval') - start).toBe(4);
    // out of combat and no enemies: the interval stops
    sim.command(0, { c: 'training', action: 'clear' });
    pl.combatT = -100;
    stepN(sim, 2);
    const idle = n(p, 'tt_interval');
    stepSec(sim, 2);
    expect(n(p, 'tt_interval')).toBe(idle);
    // direct API with synergy id
    fireTriggers(w, pl, TE.onSynergy, null, null, null, -1, -1, 'feuersturm');
    expect([n(p, 'tt_synergy'), n(p, 'tt_synergy_x')]).toEqual([1, 0]);
    fireTriggers(w, pl, TE.onSynergy, null, null, null, -1, -1, 'kettenblitz');
    expect([n(p, 'tt_synergy'), n(p, 'tt_synergy_x')]).toEqual([2, 1]);
  });
});

export { all as ALL_TEST_TRIGGERS };
