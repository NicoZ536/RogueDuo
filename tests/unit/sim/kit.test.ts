/** Class kits, generic script primitives, Vernichter mods, class resources, ultimate charge, potions. */
import { describe, expect, it } from 'vitest';
import { Btn, DB, drain, loadout, mkLab, mkSim, place, setInput, stepN, stepSec, target } from './helpers';
import type { AbilityDef } from '../../../src/data/types';
import { Slot, type ExpeditionSetup } from '../../../src/sim/api';
import { getAbilityScript } from '../../../src/sim/abilities/registry';
import { countSummons } from '../../../src/sim/abilities/summons';
import { buffStacks } from '../../../src/sim/combat/buffs';
import { dealDamage } from '../../../src/sim/combat/damage';
import { HF } from '../../../src/sim/combat/flags';
import { ensureStats, hasStatus, refreshStats, statusStacks } from '../../../src/sim/combat/status';
import { registerModifierScript } from '../../../src/sim/enemies/modifiers';
import { S } from '../../../src/sim/core/stats';
import type { Actor } from '../../../src/sim/core/entities';
import type { GameSimImpl } from '../../../src/sim';

// ── pure-data test abilities on generic primitives ─────────────────────────────
const base: Omit<AbilityDef, 'id' | 'script' | 'params' | 'targeting'> = {
  owner: 'shared',
  name: 'Test',
  desc: 'Testfähigkeit',
  icon: 'power',
  slot: 'skill',
  cooldown: 1,
  cost: 0,
  windup: 0,
  recover: 0.1,
  moveFactor: 1,
  range: 8,
  dtype: 'lightning',
  tags: ['spell'],
  anim: 'cast1',
};
DB.abilities.addAll([
  { ...base, id: 'tk_chain', script: 'chain', targeting: 'enemy', params: { coeff: 1, chains: 2, chainRange: 6, falloff: 0.5 } },
  { ...base, id: 'tk_pull', script: 'pull', targeting: 'ground', params: { radius: 5, pull: 3, coeff: 0.5 } },
  { ...base, id: 'tk_leap', script: 'leap_slam', targeting: 'ground', params: { radius: 3, coeff: 2, leapTime: 0.4 }, tags: ['melee', 'movement'] },
  { ...base, id: 'tk_summon', script: 'summon', targeting: 'self', params: { count: 2 } },
  { ...base, id: 'tk_trap', script: 'trap', targeting: 'ground', params: { coeff: 1.5 }, dtype: 'shadow' },
  { ...base, id: 'tk_heal', script: 'ally_heal', targeting: 'ally', params: { healPct: 0.2, healCoeff: 0.5, alsoSelf: 1, ally_regen: 4 } },
  { ...base, id: 'tk_fan', script: 'projectile_fan', targeting: 'enemy', params: { coeff: 0.5, count: 5, spreadDeg: 60 } },
  { ...base, id: 'tk_combo', script: 'melee_arc', slot: 'basic', targeting: 'enemy', range: 2.5, cooldown: 0, dtype: 'physical', tags: ['melee'], anim: 'attack1', params: { coeff: 0.5, arcDeg: 90, comboHits: 2, comboWindow: 0.5, finisherCoeff: 2, finisherBleedStacks: 2, bleedDuration: 3 } },
]);
DB.summons.add({ ...DB.summons.get('summon_wolf'), id: 'tk_summon' });
DB.zones.add({ ...DB.zones.get('shadow_trap'), id: 'tk_trap' });
DB.projectiles.add({ id: 'tk_fan', speed: 14, radius: 0.2, lifetime: 0.6, pierce: 0, visual: 'blade_physical' });

function lab(skills: [string, string, string], cls: 'vernichter' | 'arkanistin' = 'arkanistin', talents: Record<string, number> = {}, two = false): { sim: GameSimImpl; p: Actor } {
  const sim = mkLab(two ? [loadout(cls, { skills, talents }), loadout('vernichter')] : [loadout(cls, { skills, talents })]);
  const p = place(sim, 0, 8, 9, 0);
  p.base.add[S.critChance] = 0;
  p.base.add[S.weaponDamage] = 100;
  refreshStats(p);
  sim.world.players[0]!.resource = 100;
  sim.world.players[0]!.combatT = 1e9;
  drain(sim);
  return { sim, p };
}
const dmg = (a: Actor): number => Math.round(a.maxHp - a.hp);
const cast = (sim: GameSimImpl, slot: number): void => sim.command(0, { c: 'cast', slot });

describe('generic primitives as pure-data abilities', () => {
  it('chain jumps with falloff; pull drags and hits; fan spreads projectiles', () => {
    const { sim } = lab(['tk_chain', 'tk_pull', 'tk_fan']);
    const w = sim.world;
    const a = target(w, 12, 9, 'core_dummy');
    const b = target(w, 15, 9, 'core_dummy');
    const c = target(w, 18, 9, 'core_dummy');
    cast(sim, Slot.Skill1);
    stepN(sim, 2);
    expect([dmg(a), dmg(b), dmg(c)]).toEqual([100, 50, 25]); // falloff 0.5 per jump
    stepN(sim, 10);
    const husk = target(w, 12, 14, 'core_husk');
    sim.command(0, { c: 'cast', slot: Slot.Skill2, ax: 4, ay: 2, ground: true }); // point (12, 11)
    stepN(sim, 2);
    expect(husk.y).toBeLessThan(11.6);
    expect(dmg(husk)).toBeGreaterThan(0);
    stepSec(sim, 0.3);
    cast(sim, Slot.Skill3);
    stepN(sim, 2);
    expect(w.projectiles.filter((p) => p.def.id === 'tk_fan').length).toBe(5);
  });

  it('leap + slam, summon, trap and ally heal', () => {
    const { sim, p } = lab(['tk_leap', 'tk_summon', 'tk_trap'], 'arkanistin', {}, true);
    const w = sim.world;
    const e = target(w, 14, 9, 'core_dummy');
    sim.command(0, { c: 'cast', slot: Slot.Skill1, ax: 5, ay: 0, ground: true });
    stepN(sim, 10);
    expect(p.z).toBeGreaterThan(0.5); // airborne
    expect(sim.hud(0).moveFlags.flying).toBe(true);
    stepSec(sim, 0.4);
    expect(p.x).toBeCloseTo(13, 0);
    expect(p.z).toBe(0);
    expect(dmg(e)).toBeGreaterThan(190);
    cast(sim, Slot.Skill2);
    stepN(sim, 2);
    expect(countSummons(w, p.id, DB.summons.get('tk_summon'))).toBe(2);
    stepN(sim, 10);
    sim.command(0, { c: 'cast', slot: Slot.Skill3, ax: 0, ay: 3, ground: true });
    stepN(sim, 2);
    const trap = w.zones.find((z) => z.def.id === 'tk_trap')!;
    expect(trap.amount).toBeCloseTo(150);
    expect(trap.y).toBeCloseTo(p.y + 3);
    // ally heal on a second sim
    const h = lab(['tk_heal', 'tk_chain', 'tk_pull'], 'arkanistin', {}, true);
    const partner = place(h.sim, 1, 10, 9);
    partner.hp = 10;
    h.p.hp = 10;
    cast(h.sim, Slot.Skill1);
    stepN(h.sim, 2);
    expect(partner.hp).toBeCloseTo(10 + partner.maxHp * 0.2 + 50, 0);
    expect(h.p.hp).toBeGreaterThan(10 + h.p.maxHp * 0.2);
    expect(hasStatus(partner, 'regen')).toBe(true);
    expect(hasStatus(h.p, 'regen')).toBe(true);
  });

  it('melee_arc supports the comboHits / finisher* naming', () => {
    const { sim, p } = lab(['tk_chain', 'tk_pull', 'tk_fan']);
    const w = sim.world;
    const pl = w.players[0]!;
    // put the test basic attack into the basic slot
    pl.slots[Slot.Basic].ab = pl.build.ability('tk_combo');
    pl.slots[Slot.Basic].script = getAbilityScript('melee_arc')!;
    const e = target(w, 9.8, 9, 'core_dummy');
    setInput(sim, 0, 0, 0, Btn.Attack);
    stepN(sim, 3);
    expect(dmg(e)).toBe(50);
    expect(hasStatus(e, 'bleed')).toBe(false);
    stepN(sim, 8);
    expect(dmg(e)).toBe(250); // finisher on the second hit
    expect(statusStacks(e, 'bleed')).toBe(2);
    void p;
  });
});

describe('Vernichter kit and mods', () => {
  const V: [string, string, string] = ['vn_zerschmetterer', 'vn_wirbelsturm', 'vn_kriegsschrei'];

  it('Zerschmetterer: stuns; Sprungschlag leaps, Nachbeben hits again, Kraterschlag widens', () => {
    const plain = lab(V, 'vernichter');
    const e = target(plain.sim.world, 10.5, 9, 'core_husk');
    e.base.add[S.maxHp] = 1e6;
    refreshStats(e);
    e.hp = e.maxHp;
    cast(plain.sim, Slot.Skill1);
    stepSec(plain.sim, 0.6);
    const single = dmg(e);
    expect(single).toBeGreaterThan(200);
    expect(hasStatus(e, 'stun')).toBe(true);
    stepSec(plain.sim, 1);
    expect(dmg(e)).toBe(single);

    const after = lab(V, 'vernichter', { vnm_zs_nachbeben: 1, vnm_zs_blutung: 2 });
    const e2 = target(after.sim.world, 10.5, 9, 'core_dummy');
    cast(after.sim, Slot.Skill1);
    stepSec(after.sim, 0.6);
    const first = dmg(e2);
    expect(statusStacks(e2, 'bleed')).toBe(2);
    stepSec(after.sim, 0.7);
    expect(dmg(e2)).toBeGreaterThan(first * 1.4); // aftershock + bleed ticks

    const leap = lab(V, 'vernichter', { vnm_zs_sprung: 1 });
    const far = target(leap.sim.world, 14, 9, 'core_dummy');
    expect(leap.sim.world.players[0]!.slots[Slot.Skill1].ab!.range).toBe(7);
    cast(leap.sim, Slot.Skill1);
    stepSec(leap.sim, 1.2);
    expect(leap.p.x).toBeGreaterThan(12);
    expect(dmg(far)).toBeGreaterThan(200);

    const wide = lab(V, 'vernichter', { vnm_zs_krater: 3 });
    const edge = target(wide.sim.world, 13.9, 9, 'core_dummy'); // 4.1 m from the slam centre (9.8)
    const edgePlain = target(plain.sim.world, 13.9, 12, 'core_dummy');
    cast(wide.sim, Slot.Skill1);
    stepSec(wide.sim, 0.6);
    expect(dmg(edge)).toBeGreaterThan(0);
    expect(dmg(edgePlain)).toBe(0);
  });

  it('Wirbelsturm: channelled spin with a wind zone; Sog pulls, Glutwirbel converts to fire and burns', () => {
    const plain = lab(V, 'vernichter');
    const e = target(plain.sim.world, 10, 9, 'core_dummy');
    cast(plain.sim, Slot.Skill2);
    stepSec(plain.sim, 0.5);
    expect(plain.sim.world.zones.some((z) => z.tags.includes('wind'))).toBe(true);
    stepSec(plain.sim, 2.5);
    expect(dmg(e)).toBeGreaterThan(300); // ≥ 7 ticks × 0.5
    expect(plain.sim.world.zones.length).toBe(0);
    expect(drain(plain.sim).some((x) => x.t === 'damage' && x.dtype === 'physical')).toBe(true);

    const mod = lab(V, 'vernichter', { vnm_wirbel_sog: 1, vnm_wirbel_glut: 1, vnm_wirbel_dauer: 2 });
    const ab = mod.sim.world.players[0]!.slots[Slot.Skill2].ab!;
    expect(ab.dtype).toBe('fire');
    expect(ab.tags).toContain('fire');
    expect(ab.params.channel).toBeCloseTo(3.6);
    const husk = target(mod.sim.world, 12.5, 9, 'core_husk');
    husk.base.add[S.maxHp] = 1e6;
    refreshStats(husk);
    husk.hp = husk.maxHp;
    cast(mod.sim, Slot.Skill2);
    stepSec(mod.sim, 2);
    expect(husk.x).toBeLessThan(11.5); // pulled in
    const ev = drain(mod.sim);
    expect(ev.some((x) => x.t === 'damage' && x.dtype === 'fire' && !x.dot)).toBe(true);
    expect(hasStatus(husk, 'burn')).toBe(true);
  });

  it('Kriegsschrei: generates rage, buffs allies, weakens enemies; Schreckensschrei adds fear', () => {
    const { sim, p } = lab(V, 'vernichter', { vnm_schrei_furcht: 1 }, true);
    const w = sim.world;
    const partner = place(sim, 1, 10, 9);
    const e = target(w, 12, 9, 'core_husk');
    w.players[0]!.resource = 0;
    cast(sim, Slot.Skill3);
    stepSec(sim, 0.3);
    expect(w.players[0]!.resource).toBeGreaterThanOrEqual(30);
    expect(hasStatus(p, 'might')).toBe(true);
    expect(hasStatus(partner, 'might')).toBe(true);
    expect(hasStatus(e, 'weaken')).toBe(true);
    expect(hasStatus(e, 'fear')).toBe(true);
  });

  it('Ansturm: Rammbock damages along the path, Rastlos adds a charge', () => {
    const plain = lab(V, 'vernichter');
    const mod = lab(V, 'vernichter', { vnm_dash_schaden: 1, vnm_dash_ladung: 1 });
    expect(plain.sim.world.players[0]!.slots[Slot.Dash].maxCharges).toBe(2);
    expect(mod.sim.world.players[0]!.slots[Slot.Dash].maxCharges).toBe(3);
    for (const { sim } of [plain, mod]) {
      target(sim.world, 10.5, 9, 'core_dummy');
      sim.command(0, { c: 'cast', slot: Slot.Dash, ax: 1, ay: 0 });
      stepSec(sim, 0.4);
    }
    expect(plain.p.x).toBeCloseTo(13.5, 0);
    expect(dmg(plain.sim.world.actors[1])).toBe(0);
    expect(dmg(mod.sim.world.actors[1])).toBe(80);
  });

  it('spec skills and ultimates work', () => {
    const { sim, p } = lab(['vn_blutrausch', 'vn_blutdurst', 'vn_todesurteil'], 'vernichter');
    const w = sim.world;
    const e = target(w, 10, 9, 'core_dummy');
    cast(sim, Slot.Skill1);
    stepN(sim, 3);
    expect(hasStatus(p, 'enrage')).toBe(true);
    ensureStats(p);
    expect(p.stats[S.lifesteal]).toBeCloseTo(0.05);
    expect(buffStacks(p, 'vn_blutrausch')).toBe(1);
    stepSec(sim, 0.3);
    p.hp = 50;
    cast(sim, Slot.Skill2);
    stepSec(sim, 0.6);
    expect(p.hp).toBeGreaterThan(50 + p.maxHp * 0.12);
    e.hp = e.maxHp * 0.3;
    const before = e.hp;
    cast(sim, Slot.Skill3);
    stepSec(sim, 0.9);
    // 2.6 × 2 (execute) × 1.25 enrage × 100
    expect(before - e.hp).toBeCloseTo(650, -1);
    expect(hasStatus(e, 'mark')).toBe(true);
    // ultimate needs a full charge
    const pl = w.players[0]!;
    pl.ultCharge = 50;
    cast(sim, Slot.Ultimate);
    stepSec(sim, 1.5);
    expect(pl.ultCharge).toBe(50);
    pl.ultCharge = 100;
    const hp = e.hp;
    cast(sim, Slot.Ultimate);
    stepSec(sim, 1.5);
    expect(pl.ultCharge).toBeLessThan(20);
    expect(hp - e.hp).toBeGreaterThan(500);
  });
});

describe('Arkanistin kit', () => {
  it('Frostnova chills and freezes on the second cast; Meteor, Blizzard and Dimensionsriss work', () => {
    const { sim, p } = lab(['ar_frostnova', 'ar_meteor', 'ar_dimensionsriss']);
    const w = sim.world;
    const e = target(w, 10.5, 9, 'core_husk');
    e.base.add[S.maxHp] = 1e6;
    refreshStats(e);
    e.hp = e.maxHp;
    cast(sim, Slot.Skill1);
    stepSec(sim, 0.5);
    expect(statusStacks(e, 'chill')).toBe(3);
    w.players[0]!.slots[Slot.Skill1].cd = 0;
    w.players[0]!.slots[Slot.Skill1].charges = 1;
    cast(sim, Slot.Skill1);
    stepSec(sim, 0.5);
    expect(hasStatus(e, 'freeze')).toBe(true);
    const d0 = dmg(e);
    cast(sim, Slot.Skill2); // Meteor on the cluster
    stepSec(sim, 2);
    expect(dmg(e) - d0).toBeGreaterThan(300);
    expect(w.zones.some((z) => z.def.id === 'fire_field')).toBe(true);
    const far = target(w, 14, 13, 'core_husk');
    sim.command(0, { c: 'cast', slot: Slot.Skill3, ax: 4, ay: 2, ground: true }); // rift at (12, 11)
    stepSec(sim, 0.5);
    const rift = w.zones.find((z) => z.def.id === 'ar_dimensionsriss')!;
    expect(rift.pull).toBeGreaterThan(0);
    stepSec(sim, 3.2);
    expect(Math.hypot(far.x - rift.x, far.y - rift.y)).toBeLessThan(1.5); // sucked in
    expect(drain(sim).some((x) => x.t === 'vfx' && x.fx === 'explosion_arcane')).toBe(true);
    void p;
  });

  it('blink crosses pits; the three basic attacks feel different', () => {
    const { sim, p } = lab(['ar_feuerball', 'ar_frostnova', 'ar_arkaner_strahl']);
    sim.command(0, { c: 'cast', slot: Slot.Dash, ax: 0, ay: -1 });
    stepN(sim, 2);
    expect(p.y).toBeCloseTo(3, 0);
    const cls = DB.classes.get('arkanistin');
    const ids = Object.values(cls.basicAttacks).map((id) => DB.abilities.get(id));
    expect(new Set(ids.map((a) => a.windup)).size).toBe(3);
    expect(new Set(ids.map((a) => a.script ?? a.id)).size).toBe(3);
    const vn = Object.values(DB.classes.get('vernichter').basicAttacks).map((id) => DB.abilities.get(id));
    expect(new Set(vn.map((a) => a.windup)).size).toBe(3);
  });
});

describe('player resources', () => {
  it('Wut: starts empty, builds on basic hits and when hit, decays out of combat', () => {
    const sim = mkLab([loadout('vernichter')]);
    const w = sim.world;
    const pl = w.players[0]!;
    place(sim, 0, 8, 9, 0);
    const e = target(w, 9.8, 9, 'core_dummy');
    expect(pl.resource).toBe(0);
    setInput(sim, 0, 0, 0, Btn.Attack);
    stepSec(sim, 1.5);
    expect(pl.resource).toBeGreaterThanOrEqual(16); // 8 per basic hit
    const r = pl.resource;
    dealDamage(w, e, pl.actor, 5, 0, HF.NoCrit | HF.Unavoidable, null, null);
    expect(pl.resource).toBeCloseTo(r + 4); // class passive
    setInput(sim, 0, 0, 0, 0);
    stepSec(sim, 4.5);
    const r2 = pl.resource;
    stepSec(sim, 2);
    expect(pl.resource).toBeLessThan(r2 - 6); // 4 / s decay
  });

  it('Mana: starts full, regenerates; ultimate charge grows from damage dealt and taken; potions heal with a cooldown', () => {
    const sim = mkLab([loadout('arkanistin')]);
    const w = sim.world;
    const pl = w.players[0]!;
    const p = place(sim, 0, 8, 9, 0);
    const e = target(w, 12, 9, 'core_dummy');
    expect(pl.resource).toBe(100);
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 0.4);
    expect(pl.resource).toBeLessThan(90);
    stepSec(sim, 3);
    expect(pl.resource).toBe(100);
    expect(pl.ultCharge).toBeGreaterThan(0);
    const u = pl.ultCharge;
    dealDamage(w, e, p, p.maxHp * 0.2, 0, HF.NoCrit | HF.Unavoidable | HF.True, null, null);
    expect(pl.ultCharge).toBeCloseTo(u + 5, 0);
    p.base.add[S.ultCharge] = 1;
    refreshStats(p);
    dealDamage(w, e, p, p.maxHp * 0.2, 0, HF.NoCrit | HF.Unavoidable | HF.True, null, null);
    expect(pl.ultCharge).toBeCloseTo(u + 15, 0);
    // potion
    p.hp = 10;
    setInput(sim, 0, 0, 0, Btn.Potion);
    stepN(sim, 2);
    expect(p.hp).toBeGreaterThan(10 + p.maxHp * 0.3);
    expect(sim.hud(0)).toMatchObject({ potions: 2, potionsMax: 3 });
    expect(sim.hud(0).potionCd).toBeGreaterThan(7);
    p.hp = 10;
    setInput(sim, 0, 0, 0, 0);
    stepN(sim, 2);
    setInput(sim, 0, 0, 0, Btn.Potion);
    stepN(sim, 2);
    expect(sim.hud(0).potions).toBe(2); // on cooldown
  });

  it('soul energy: proximity gain while fighting together, scaled by soulGain', () => {
    const run = (soulGain: number, dist: number): number => {
      const sim = mkLab([loadout('vernichter'), loadout('arkanistin')]);
      const w = sim.world;
      const a = place(sim, 0, 8, 9);
      place(sim, 1, 8 + dist, 9);
      a.base.add[S.soulGain] = soulGain;
      refreshStats(a);
      const e = target(w, 20, 15, 'core_husk');
      e.passive = false;
      w.players[0]!.combatT = 1e9;
      stepSec(sim, 10);
      return w.soulEnergy;
    };
    expect(run(0, 3)).toBeCloseTo(5, 0);
    expect(run(1, 3)).toBeCloseTo(10, 0);
    expect(run(0, 12)).toBe(0);
  });
});

describe('expedition modifier scripts', () => {
  it('receive start, room, tick and enemy spawn hooks', () => {
    const log = { start: 0, room: 0, tick: 0, spawn: 0 };
    registerModifierScript('tk_mod_script', { onStart: () => void log.start++, onRoomStart: () => void log.room++, tick: () => void log.tick++, onEnemySpawn: () => void log.spawn++ });
    DB.modifiers.add({ id: 'tk_mod', name: 'Skript', desc: '', icon: 'curse', risk: 0.1, script: 'tk_mod_script' });
    const sim = mkSim([loadout('vernichter')]);
    const setup: ExpeditionSetup = { regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'wanderer', modifiers: ['tk_mod'], seed: 1, ngPlus: false };
    sim.startExpedition(setup);
    stepSec(sim, 2);
    expect(log.start).toBe(1);
    expect(log.room).toBe(1);
    expect(log.tick).toBe(120);
    expect(log.spawn).toBe(5);
  });
});
