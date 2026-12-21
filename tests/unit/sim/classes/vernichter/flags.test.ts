/** Behaviour flags and form choices of the Vernichter talents (docs/classes/vernichter.md § 5: F1–F5, B1–B3, R1). */
import { describe, expect, it } from 'vitest';
import { Slot, bag, cast, castRaw, drain, foe, hitsOn, lab, lost, place, rebase, stepN, stepSec, vfx, type Lab } from './kit';
import type { ExpeditionSetup } from '../../../../../src/sim/api';
import { compileBuild } from '../../../../../src/sim/build/compile';
import { dealDamage, healActor } from '../../../../../src/sim/combat/damage';
import { applyStatusId, hasStatus, statusStacks } from '../../../../../src/sim/combat/status';
import { knockback, pullTowards } from '../../../../../src/sim/core/collision';
import type { Actor } from '../../../../../src/sim/core/entities';
import { S } from '../../../../../src/sim/core/stats';
import { revivePlayer } from '../../../../../src/sim/coop/revive';
import { spawnEnemy } from '../../../../../src/sim/enemies/spawn';
import { resetPlayerForRoom, resetPlayerForRun } from '../../../../../src/sim/players/player';
import { campaign, loadout } from '../../helpers';

const RAGE = ['vn_blutrausch', 'vn_rasende_klinge', 'vn_zerschmetterer'] as [string, string, string];
const GUARD = ['vn_unaufhaltsam', 'vn_erderschuetterung', 'vn_kriegsschrei'] as [string, string, string];
const SOUL = ['vn_blutdurst', 'vn_todesurteil', 'vn_wirbelsturm'] as [string, string, string];
const kill = (l: Lab, src: Actor | null = l.a): void => void dealDamage(l.w, src, foe(l, 20, 5, 10), 1000, 0, 0, null, null);

describe('F1 Endloser Rausch (kill_extends)', () => {
  it('prolongs enrage and lifesteal by 1 s per kill, at most 6 s per cast', () => {
    const l = lab({ skills: RAGE, talents: { vnb_rausch_endlos: 1 } });
    cast(l, Slot.Skill1, 0.5);
    const left = (): number => l.sim.hud(0).buffs.find((b) => b.id === 'enrage')?.t ?? 0;
    const leech = (): number => l.sim.hud(0).buffs.find((b) => b.id === 'vn_blutrausch')?.t ?? 0;
    const t0 = left();
    kill(l);
    expect(left() - t0).toBeCloseTo(1);
    expect(leech()).toBeCloseTo(left(), 1);
    for (let i = 0; i < 9; i++) kill(l);
    expect(left() - t0).toBeCloseTo(6);
    // a new cast starts a new budget
    cast(l, Slot.Skill1, 0.1);
    const t1 = left();
    kill(l);
    expect(left() - t1).toBeCloseTo(1);
  });

  it('does nothing without the talent, after the rage ended and for enrage from other sources', () => {
    const plain = lab({ skills: RAGE });
    cast(plain, Slot.Skill1, 0.1);
    const t = plain.sim.hud(0).buffs.find((b) => b.id === 'enrage')!.t;
    kill(plain);
    expect(plain.sim.hud(0).buffs.find((b) => b.id === 'enrage')!.t).toBeCloseTo(t);
    const l = lab({ skills: RAGE, talents: { vnb_rausch_endlos: 1 } });
    applyStatusId(l.w, l.a, 'enrage', 1, 3, l.a);
    kill(l);
    expect(l.sim.hud(0).buffs.find((b) => b.id === 'enrage')!.t).toBeCloseTo(3);
  });
});

describe('F2 Wiederkehrende Klinge (return)', () => {
  const T = { vnb_klinge_wiederkehr: 1 };
  it('snaps back to the start and hits the path again for 120 %, as a skill hit with bleeds', () => {
    const l = lab({ skills: RAGE, talents: T });
    expect(l.pl.slots[Slot.Skill2].maxCharges).toBe(1);
    const e = bag(l, 11, 5);
    cast(l, Slot.Skill2, 0.4, 5, 0);
    expect(l.a.x).toBeGreaterThan(14);
    const rage = l.pl.resource;
    stepSec(l.sim, 0.6);
    expect(Math.abs(l.a.x - 8)).toBeLessThan(1.2); // back at the start (plus the short slide every dash has)
    const hits = hitsOn(drain(l.sim), e).map((h) => Math.round(h.amount));
    expect(hits).toEqual([180, 120]);
    expect(statusStacks(e, 'bleed')).toBe(4);
    expect(l.pl.resource).toBeLessThanOrEqual(rage); // no second cost, no generation
    expect(l.pl.slots[Slot.Skill2].charges).toBe(0);
  });

  it('is cancelled by hard CC and waits for a running dash', () => {
    const l = lab({ skills: RAGE, talents: T });
    cast(l, Slot.Skill2, 0.4, 5, 0);
    applyStatusId(l.w, l.a, 'root', 1, 2, null);
    stepSec(l.sim, 0.8);
    expect(l.a.x).toBeGreaterThan(14);
    const d = lab({ skills: RAGE, talents: T });
    cast(d, Slot.Skill2, 0.6, 5, 0);
    castRaw(d, Slot.Dash, 0, 0, 5);
    stepSec(d.sim, 0.1);
    expect(d.a.y).toBeGreaterThan(5.5);
    stepSec(d.sim, 0.7);
    expect(Math.abs(d.a.x - 8)).toBeLessThan(1.3);
    expect(Math.abs(d.a.y - 5)).toBeLessThan(1);
  });

  it('Zerfleischen: three charges, three bleeds, 25 % less damage', () => {
    const l = lab({ skills: RAGE, talents: { vnb_klinge_zerfleischen: 1 } });
    const e = bag(l, 11, 5);
    expect(l.pl.slots[Slot.Skill2].maxCharges).toBe(3);
    cast(l, Slot.Skill2, 0.25, 5, 0);
    expect(hitsOn(drain(l.sim), e).map((h) => Math.round(h.amount))).toEqual([135]);
    expect(statusStacks(e, 'bleed')).toBe(3);
  });
});

describe('F3 Lebender Rammbock (ram)', () => {
  const T = { vnw_haltung_rammbock: 1 };
  it('hits every touched enemy once per cast: 80 %, knockback, stun; half shield and haste', () => {
    const l = lab({ skills: GUARD, talents: T });
    const e = foe(l, 8.9, 5);
    const later = foe(l, 14, 5);
    cast(l, Slot.Skill1, 0.1);
    expect(l.a.shield).toBeCloseTo(l.a.maxHp * 0.1, 0);
    expect(hasStatus(l.a, 'haste')).toBe(true);
    expect(lost(e)).toBeCloseTo(80, 0);
    expect(hasStatus(e, 'stun')).toBe(true);
    stepSec(l.sim, 0.5);
    expect(e.x).toBeGreaterThan(9.3);
    e.x = 8.9; // touched again: only once per cast
    stepSec(l.sim, 0.3);
    expect(lost(e)).toBeCloseTo(80, 0);
    e.y = 12;
    l.a.x = 13.2;
    stepN(l.sim, 3);
    expect(lost(later)).toBeCloseTo(80, 0);
  });

  it('ends with the status and starts over with the next cast', () => {
    const l = lab({ skills: GUARD, talents: T });
    cast(l, Slot.Skill1, 4.2);
    const e = foe(l, 8.9, 5);
    e.kbFactor = 0;
    stepSec(l.sim, 0.3);
    expect(lost(e)).toBe(0);
    cast(l, Slot.Skill1, 0.2);
    cast(l, Slot.Skill1, 0.4); // recast: the old loop must not run on next to the new one
    expect(lost(e)).toBeCloseTo(160, 0);
    stepSec(l.sim, 5);
    expect(l.w.delayed.length).toBe(0);
  });

  it('Fels in der Brandung: three fortify stacks, 6 s unstoppable, longer cooldown', () => {
    const l = lab({ skills: GUARD, talents: { vnw_haltung_fels: 1 } });
    cast(l, Slot.Skill1, 0.1);
    expect(statusStacks(l.a, 'fortify')).toBe(3);
    expect(l.pl.slots[Slot.Skill1].cdMax).toBe(28);
    stepSec(l.sim, 5.5);
    expect(hasStatus(l.a, 'unstoppable')).toBe(true);
  });
});

describe('F4 Herausforderer (taunt)', () => {
  const setup = (talents: Record<string, number>): { l: Lab; e: Actor; boss: Actor } => {
    const l = lab({ skills: GUARD, talents, partner: { classId: 'arkanistin' } });
    l.w.rules.aiEnabled = true;
    l.w.rules.godmode = true;
    place(l.sim, 1, 13, 5);
    const spawn = (id: string, x: number, y: number): Actor => spawnEnemy(l.w, id, x, y, { spawnDelay: 0, hpMul: 1000 })!;
    const e = spawn('core_husk', 12, 5);
    const boss = spawn('t_vn_boss', 13, 8);
    stepSec(l.sim, 0.6);
    return { l, e, boss };
  };
  it('forces enemies onto the caster for 4 s; bosses ignore it; fortify for the caster', () => {
    const { l, e, boss } = setup({ vnw_herausforderer: 1 });
    expect(e.ai!.targetId).toBe(l.pa!.id);
    cast(l, Slot.Skill3, 0.3);
    expect(e.ai!.targetId).toBe(l.a.id);
    expect(boss.ai!.tauntId).toBe(0);
    expect(hasStatus(l.a, 'fortify')).toBe(true);
    // damage by the partner does not break it
    dealDamage(l.w, l.pa!, e, 500, 0, 0, null, null);
    stepSec(l.sim, 2.5);
    expect(e.ai!.targetId).toBe(l.a.id);
    stepSec(l.sim, 1.5);
    expect(e.ai!.tauntId).toBe(0);
  });
  it('ends when the caster goes down; without the talent nobody is taunted', () => {
    const { l, e } = setup({ vnw_herausforderer: 1 });
    cast(l, Slot.Skill3, 0.3);
    l.w.rules.downed = 'coop';
    l.w.rules.godmode = false;
    l.a.godmode = false;
    dealDamage(l.w, e, l.a, 1e7, 0, 0, null, null);
    stepSec(l.sim, 0.6);
    expect(e.ai!.targetId).toBe(l.pa!.id);
    const plain = setup({});
    cast(plain.l, Slot.Skill3, 0.3);
    expect(plain.e.ai!.targetId).toBe(plain.l.pa!.id);
  });
});

describe('F5 Henkersbeil (execute_reset)', () => {
  const T = { vns_urteil_henker: 1 };
  it('a kill by the blow resets the cooldown and refunds the rage; the execute bonus is 150 %', () => {
    const l = lab({ skills: SOUL, talents: T });
    const e = foe(l, 9.8, 5, 1000);
    e.hp = 700;
    cast(l, Slot.Skill2, 0.32);
    expect(e.hp).toBeCloseTo(400, 0); // above 35 %: plain 300 %
    expect(l.pl.slots[Slot.Skill2].cd).toBeGreaterThan(11);
    e.hp = 340;
    stepSec(l.sim, 0.5);
    cast(l, Slot.Skill2, 0.32);
    expect(e.alive).toBe(false);
    expect(l.pl.slots[Slot.Skill2].cd).toBe(0);
    expect(l.pl.slots[Slot.Skill2].charges).toBe(1);
    expect(l.pl.resource).toBeGreaterThan(97);
    expect(vfx(drain(l.sim))).toContain('explosion_soul');
  });
  it('a kill by something else does not count, nor does a kill without the talent', () => {
    const l = lab({ skills: SOUL, talents: { ...T, vns_wucht_des_richters: 1 } });
    rebase(l.a, S.critChance, 1);
    const e = foe(l, 9.8, 5, 2000);
    applyStatusId(l.w, e, 'mark', 1, 8, l.a);
    // the crit on the marked target deals ≈ 707; the extra soul hit of Wucht des Richters (≈ 86) finishes it
    e.hp = 750;
    e.maxHp = 1200;
    cast(l, Slot.Skill2, 0.32);
    expect(e.alive).toBe(false);
    expect(l.pl.slots[Slot.Skill2].cd).toBeGreaterThan(11);
    const p = lab({ skills: SOUL });
    foe(p, 9.8, 5, 100);
    cast(p, Slot.Skill2, 0.32);
    expect(p.pl.slots[Slot.Skill2].cd).toBeGreaterThan(11);
  });
  it('Verdammnis: vulnerable, two soulrot stacks, longer mark, 15 % less damage', () => {
    const l = lab({ skills: SOUL, talents: { vns_urteil_verdammnis: 1 } });
    const e = bag(l, 9.8, 5);
    cast(l, Slot.Skill2, 0.32);
    expect(lost(e)).toBeCloseTo(255, 0);
    expect(hasStatus(e, 'vulnerable')).toBe(true);
    expect(statusStacks(e, 'soulrot')).toBe(2);
  });
});

describe('B1 Ewiger Zorn (vn_rage_no_decay)', () => {
  it('rage stays between fights and rooms, maximum 150, Kriegsschrei generates nothing', () => {
    const l = lab({ talents: { vnc_ewiger_zorn: 1 } });
    expect(l.a.stats[S.resourceMax]).toBe(150);
    l.pl.resource = 120;
    l.pl.combatT = -100;
    stepSec(l.sim, 5);
    expect(l.pl.resource).toBe(120);
    resetPlayerForRoom(l.w, l.pl);
    expect(l.pl.resource).toBe(120);
    castRaw(l, Slot.Skill3, 0.5);
    expect(l.pl.resource).toBe(120);
    expect(l.a.statMul[S.damageTaken]).toBeCloseTo(1.08);
  });
});

describe('B2 Am Abgrund (vn_heal_cap)', () => {
  it('no heal lifts the hp above 60 %; runs, rooms and revives respect the cap; the HUD shows it', () => {
    const l = lab({ talents: { vnb_am_abgrund: 1 } });
    const cap = (): number => l.a.maxHp * 0.6;
    l.a.hp = 100;
    healActor(l.w, l.a, l.a, 1e6);
    expect(l.a.hp).toBeCloseTo(cap());
    l.a.hp = cap() - 1;
    stepSec(l.sim, 3); // hpRegen
    expect(l.a.hp).toBeCloseTo(cap());
    l.a.hp = l.a.maxHp;
    resetPlayerForRoom(l.w, l.pl);
    expect(l.a.hp).toBeCloseTo(cap());
    resetPlayerForRun(l.w, l.pl);
    expect(l.a.hp).toBeCloseTo(cap());
    l.a.downed = true;
    revivePlayer(l.w, l.pl, 1, -1);
    expect(l.a.hp).toBeCloseTo(cap());
    expect(l.sim.hud(0).healCap).toBe(0.6);
    expect(lab().sim.hud(0).healCap).toBeUndefined();
  });
  it('applies at the start of a real expedition', () => {
    const l = lab({ talents: { vnb_am_abgrund: 1 } });
    const setup: ExpeditionSetup = { regionId: 'none', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 5, ngPlus: false } as unknown as ExpeditionSetup;
    l.sim.startExpedition(setup);
    expect(l.a.hp).toBeCloseTo(l.a.maxHp * 0.6);
  });
});

describe('B3 Koloss (vn_immovable)', () => {
  it('knockbacks and pulls do not move the player, own movement and stuns work', () => {
    const l = lab({ talents: { vnw_koloss: 1 } });
    knockback(l.a, 5, 5, 20);
    pullTowards(l.w, l.a, 15, 5, 5);
    stepSec(l.sim, 0.3);
    expect(l.a.x).toBe(8);
    expect(l.pl.slots[Slot.Dash].maxCharges).toBe(1);
    castRaw(l, Slot.Dash, 0.4);
    expect(l.a.x).toBeGreaterThan(12);
    applyStatusId(l.w, l.a, 'stun', 1, 1, null);
    expect(hasStatus(l.a, 'stun')).toBe(true);
    const plain = lab();
    knockback(plain.a, 5, 5, 20);
    stepSec(plain.sim, 0.3);
    expect(plain.a.x).toBeGreaterThan(8.5);
  });
});

describe('R1 damage type conversions', () => {
  it('a conversion addressed to the ability beats a group selector in any talent order', () => {
    for (const talents of [{ vnm_wirbel_glut: 1, vns_seelenzehrer: 1 }, { vns_seelenzehrer: 1, vnm_wirbel_glut: 1 }]) {
      const b = compileBuild(loadout('vernichter', { talents }), campaign());
      expect(b.ability('vn_wirbelsturm')!.dtype).toBe('fire');
      expect(b.ability('vn_zerschmetterer')!.dtype).toBe('soul');
      expect(b.ability('vn_basic_doppelaxt')!.dtype).toBe('soul');
      expect(b.ability('vn_erderschuetterung')!.dtype).toBe('soul');
      expect(b.ability('vn_weltenspalter')!.dtype).toBe('soul');
    }
  });
});

describe('other forms and the mods tree', () => {
  it('Fesselnde Erde roots without knockback, Berstende Erde hits harder and makes vulnerable', () => {
    const r = lab({ skills: GUARD, talents: { vnw_beben_fessel: 1 } });
    const e = foe(r, 12, 5);
    cast(r, Slot.Skill2, 0.6);
    expect(hasStatus(e, 'root')).toBe(true);
    expect(e.x).toBeCloseTo(12, 2);
    const b = lab({ skills: GUARD, talents: { vnw_beben_bersten: 1 } });
    const f = foe(b, 12, 5);
    cast(b, Slot.Skill2, 0.35);
    expect(lost(f)).toBeCloseTo(280, 0);
    expect(hasStatus(f, 'vulnerable')).toBe(true);
    expect(b.pl.resource).toBeLessThanOrEqual(60);
  });

  it('Seelenschlag converts and rots at half the heal, Weiter Durst widens the arc', () => {
    const s = lab({ skills: SOUL, talents: { vns_durst_seelenschlag: 1 } });
    const e = bag(s, 9.8, 5);
    s.a.hp = 100;
    cast(s, Slot.Skill1, 0.25);
    expect(hitsOn(drain(s.sim), e)[0]!.dtype).toBe('soul');
    expect(hasStatus(e, 'soulrot')).toBe(true);
    expect(s.a.hp - 100).toBeLessThan(s.a.maxHp * 0.07);
    const w = lab({ skills: SOUL, talents: { vns_durst_weit: 1 } });
    const front = bag(w, 10, 5);
    const side = bag(w, 8.7, 7.7);
    cast(w, Slot.Skill1, 0.25, 5, 0);
    expect(lost(front)).toBeCloseTo(260, 0);
    expect(lost(side)).toBeCloseTo(260, 0);
  });

  it('Todesrausch: three might stacks, 5 s, shorter cooldown', () => {
    const l = lab({ skills: RAGE, talents: { vnb_rausch_todesrausch: 1 } });
    cast(l, Slot.Skill1, 0.1);
    expect(statusStacks(l.a, 'might')).toBe(3);
    expect(l.pl.slots[Slot.Skill1].cdMax).toBe(15);
    stepSec(l.sim, 5);
    expect(hasStatus(l.a, 'enrage') || hasStatus(l.a, 'might')).toBe(false);
  });

  it('dash forms: Wutsprung gives rage and haste, Eisenschritt fortifies on a shorter dash', () => {
    const w = lab({ talents: { vnc_ansturm_wutsprung: 1 } });
    castRaw(w, Slot.Dash, 0.3);
    expect(hasStatus(w.a, 'haste')).toBe(true);
    expect(w.pl.resource).toBeGreaterThan(8);
    expect(w.pl.slots[Slot.Dash].cdMax).toBe(6);
    const e = lab({ talents: { vnc_ansturm_eisenschritt: 1 } });
    castRaw(e, Slot.Dash, 0.3);
    expect(hasStatus(e.a, 'fortify') && hasStatus(e.a, 'unstoppable')).toBe(true);
    expect(e.a.x).toBeLessThan(12.5);
  });

  it('mods: Schreckensschrei, Rammbock, Rastlos, Sprungschlag, Nachbeben', () => {
    const l = lab({ talents: { vnm_schrei_furcht: 1, vnm_dash_schaden: 1, vnm_dash_ladung: 1, vnm_zs_nachbeben: 1, vnc_zertruemmern: 3 } });
    expect(l.pl.slots[Slot.Dash].maxCharges).toBe(3);
    const e = foe(l, 11, 5);
    cast(l, Slot.Skill3, 0.25);
    expect(hasStatus(e, 'fear')).toBe(true);
    castRaw(l, Slot.Dash, 0.1, 5, 0);
    expect(lost(e)).toBeCloseTo(88, 0); // 80 % + 10 % might from the shout
    const n = lab({ talents: { vnm_zs_nachbeben: 1, vnc_zertruemmern: 3 } });
    const t = bag(n, 10, 5);
    cast(n, Slot.Skill1, 1.2);
    expect(hitsOn(drain(n.sim), t).map((h) => Math.round(h.amount))).toEqual([298, 149]);
    const j = lab({ talents: { vnm_zs_sprung: 1 } });
    const far = bag(j, 14, 5);
    cast(j, Slot.Skill1, 1);
    expect(lost(far)).toBeCloseTo(240, 0);
    expect(j.a.x).toBeGreaterThan(12.5);
  });
});
