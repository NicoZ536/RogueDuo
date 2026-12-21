/** Trigger nodes of the Vernichter trees and the co-op synergies the class enables. */
import { describe, expect, it } from 'vitest';
import { Btn, Slot, bag, buff, cast, castRaw, drain, foe, hitsOn, lab, lost, place, rebase, setInput, stepN, stepSec, synergies, type Lab } from './kit';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { applyStatusId, hasStatus, statusStacks } from '../../../../../src/sim/combat/status';
import { TE, fireTriggers, fireTriggersAll } from '../../../../../src/sim/combat/triggers';
import { S } from '../../../../../src/sim/core/stats';
import { synergyOnAbilityAt } from '../../../../../src/sim/coop/synergy';
import { reviveBy } from '../../../../../src/sim/coop/revive';
import { usePotion } from '../../../../../src/sim/players/control';
import type { Actor } from '../../../../../src/sim/core/entities';

const PARTNER = { classId: 'arkanistin' } as const;
const kill = (l: Lab, opts?: { elite?: boolean }): void => void dealDamage(l.w, l.a, foe(l, 20, 5, 10, opts), 1000, 0, HF.NoLifesteal, null, null);
const hurt = (l: Lab, src: Actor, amount: number): void => void dealDamage(l.w, src, l.a, amount, 0, HF.Melee | HF.True, null, null);
const synergy = (l: Lab): void => fireTriggers(l.w, l.pl, TE.onSynergy, null, null, null, -1, -1, 'feuersturm', 1, 9, 5);
const fightOn = (l: Lab): void => {
  l.pl.combatT = 1e9;
};
const down = (l: Lab): void => {
  l.w.rules.downed = 'coop';
  dealDamage(l.w, null, l.pa!, 1e7, 0, HF.True, null, null);
  expect(l.pa!.downed).toBe(true);
};

describe('rage economy nodes', () => {
  it('Aufgestaute Wut, Schmerz zu Zorn, Blutzoll, Kochendes Blut, Zornesader', () => {
    const l = lab({ weapon: 'doppelaxt', talents: { vnc_aufgestaute_wut: 3, vnc_schmerz_zu_zorn: 1, vnc_blutzoll: 1, vnp_kochendes_blut: 3, vnp_zornesader: 5 } });
    expect(l.a.stats[S.resourceMax]).toBe(115);
    fireTriggersAll(l.w, TE.onRoomStart);
    expect(l.pl.resource).toBe(20);
    l.pl.resource = 0;
    const e = foe(l, 9.7, 5);
    hurt(l, e, 5);
    expect(l.pl.resource).toBe(4 + 3);
    l.pl.resource = 0;
    hurt(l, e, l.a.maxHp * 0.8);
    expect(l.a.hp / l.a.maxHp).toBeLessThan(0.35);
    expect(l.pl.resource).toBeGreaterThanOrEqual(40);
    expect(statusStacks(l.a, 'might')).toBe(2);
    l.pl.resource = 0;
    applyStatusId(l.w, e, 'bleed', 1, 5, l.a);
    dealDamage(l.w, l.a, e, 10, 0, HF.Basic | HF.Melee, 'vn_basic_doppelaxt', ['melee']);
    expect(l.pl.resource).toBeCloseTo(8 + 2.5 + 2);
    l.pl.resource = 0;
    kill(l);
    expect(l.pl.resource).toBeGreaterThanOrEqual(3);
  });

  it('Schwelende Wut holds from 60 % of the maximum, Entfesselte Wut below 50 % before paying', () => {
    const l = lab({ talents: { vnc_wut_schwelend: 1 } });
    fightOn(l);
    l.pl.resource = 59;
    stepSec(l.sim, 1.1);
    expect(buff(l.a, 'vnc_wut_schwelend')).toBe(0);
    l.pl.resource = 60;
    stepSec(l.sim, 1.1);
    expect(buff(l.a, 'vnc_wut_schwelend')).toBe(1);
    expect(l.a.statAdd[S.power]).toBeCloseTo(0.1);
    l.pl.resource = 10;
    stepSec(l.sim, 2);
    expect(buff(l.a, 'vnc_wut_schwelend')).toBe(0);

    const u = lab({ talents: { vnc_wut_entfesselt: 1 } });
    fightOn(u);
    u.pl.slots[Slot.Skill2].charges = 0;
    u.pl.slots[Slot.Skill2].cd = u.pl.slots[Slot.Skill2].cdMax = 9;
    u.pl.resource = 80;
    castRaw(u, Slot.Skill1, 0.4);
    expect(u.pl.slots[Slot.Skill2].cd).toBeCloseTo(8.6, 1);
    stepSec(u.sim, 0.5);
    u.pl.slots[Slot.Skill1].cd = 0;
    u.pl.slots[Slot.Skill1].charges = 1;
    u.pl.resource = 45;
    castRaw(u, Slot.Skill1, 0.4);
    expect(u.pl.slots[Slot.Skill2].cd).toBeCloseTo(8.6 - 0.9 - 1.5, 1);
  });

  it('Schlagfolge, Markerschütternd, Urgewalt', () => {
    const l = lab({ talents: { vnc_schlagfolge: 1, vnc_markerschuetternd: 2, vnc_urgewalt: 2 } });
    fightOn(l);
    cast(l, Slot.Skill1, 0.6);
    const cd = l.pl.slots[Slot.Skill1].cd;
    l.pl.slots[Slot.Skill2].cd = 0;
    castRaw(l, Slot.Skill2, 0.2);
    expect(l.pl.slots[Slot.Skill1].cd).toBeCloseTo(cd - 2.2, 1);
    expect(l.pl.slots[Slot.Skill1].ab!.cost).toBe(17);
    stepSec(l.sim, 3);
    l.pl.resource = 0;
    castRaw(l, Slot.Skill3, 0.3);
    expect(l.pl.resource).toBeGreaterThanOrEqual(39);
  });

  it('Aderlass: every bleed pays rage and lasts longer; Offene Wunden: melee crits bleed', () => {
    const l = lab({ talents: { vnb_aderlass: 2, vnb_offene_wunden: 1 } });
    const e = foe(l, 9.8, 5);
    applyStatusId(l.w, e, 'bleed', 1, 5, l.a);
    expect(l.pl.resource).toBe(2);
    expect(e.st.some((s) => s.active && Math.abs(s.t - 5.8) < 0.01)).toBe(true);
    rebase(l.a, S.critChance, 1);
    const f = foe(l, 9.8, 5.5);
    cast(l, Slot.Skill1, 0.4);
    expect(hasStatus(e, 'bleed') || hasStatus(f, 'bleed')).toBe(true);
  });

  it('Kampftrunk and Unstillbarer Zorn', () => {
    const l = lab({ talents: { vnp_kampftrunk: 1, vnp_unstillbarer_zorn: 1 } });
    expect(usePotion(l.w, l.pl)).toBe(true);
    expect(l.pl.resource).toBe(40);
    expect(hasStatus(l.a, 'enrage')).toBe(true);
    l.pl.resource = 0;
    l.pl.ultCharge = 100;
    castRaw(l, Slot.Ultimate, 0.5);
    expect(l.pl.resource).toBeGreaterThan(99);
  });
});

describe('damage and defence nodes', () => {
  it('Lodernder Zorn: skill hits on elites and wardens build Schlachtenzorn', () => {
    const l = lab({ talents: { vnc_lodernder_zorn: 1 } });
    const n = foe(l, 9.8, 5);
    cast(l, Slot.Skill1, 0.6);
    expect(buff(l.a, 'vn_schlachtenzorn')).toBe(0);
    n.x = 20;
    foe(l, 9.8, 5, 1e6, { elite: true });
    cast(l, Slot.Skill1, 0.6);
    expect(buff(l.a, 'vn_schlachtenzorn')).toBe(1);
  });

  it('Zermalmer, Wuchtiger Rhythmus, Brechende Hiebe, Fäulnis der Seele', () => {
    const l = lab({ talents: { vnc_zermalmer: 1, vnc_wuchtiger_rhythmus: 1, vns_brechende_hiebe: 3 } });
    const e = bag(l, 9.8, 5);
    applyStatusId(l.w, e, 'stun', 1, 3, l.a);
    for (let i = 1; i <= 4; i++) {
      dealDamage(l.w, l.a, e, 10, 0, HF.Basic | HF.Melee, 'vn_basic_grossschwert', ['melee']);
      expect(hasStatus(e, 'weaken'), `hit ${i}`).toBe(i >= 3);
    }
    expect(hasStatus(e, 'vulnerable')).toBe(true);
    expect(hitsOn(drain(l.sim), e).filter((h) => h.amount > 50)).toHaveLength(1); // shockwave on the 4th hit
    const s = lab({ skills: ['vn_blutdurst', 'vn_todesurteil', 'vn_zerschmetterer'], talents: { vns_seelenfaeule: 1, vns_seelenzehrer: 1 } });
    const t = bag(s, 9.8, 5);
    cast(s, Slot.Skill3, 0.4);
    expect(hasStatus(t, 'soulrot')).toBe(true);
  });

  it('Seelenzehrer ignores armour and cuts healing, Wucht des Richters, Seelenfresser', () => {
    const l = lab({ talents: { vns_seelenzehrer: 1, vns_seelenfresser: 1 } });
    const e = foe(l, 9.8, 5);
    rebase(e, S.armor, 300);
    cast(l, Slot.Skill1, 0.4);
    expect(lost(e)).toBeCloseTo(240, 0);
    kill(l);
    expect(buff(l.a, 'vns_seelenfresser')).toBe(1);
    l.a.hp = 100;
    kill(l, { elite: true });
    expect(l.a.hp - 100).toBeCloseTo(l.a.maxHp * 0.08 * 0.6, 0);
  });

  it('Gegenwehr: thorns and a counter blow only while fortified; Standfest pays for blocked hits', () => {
    const l = lab({ talents: { vnw_gegenwehr: 2, vnw_standfest: 1 } });
    const e = foe(l, 9.6, 5);
    hurt(l, e, 10);
    expect(lost(e)).toBeCloseTo(50, 0);
    applyStatusId(l.w, l.a, 'fortify', 1, 6, l.a);
    hurt(l, e, 10);
    expect(lost(e)).toBeCloseTo(50 + 50 + 80, 0);
    l.pl.resource = 0;
    l.a.shields[0].amount = l.a.shield = 500;
    l.a.shields[0].t = 5;
    hurt(l, e, 10);
    expect(l.pl.resource).toBe(5);
  });

  it('Letzte Bastion, Zweiter Atem, Zäher Hund, Todesverachtung, Schlachtenlenker, Kampfnarben', () => {
    const l = lab({ talents: { vnw_letzte_bastion: 1 } });
    const e = foe(l, 9.6, 5);
    hurt(l, e, l.a.maxHp * 0.8);
    expect(l.a.shield).toBeGreaterThan(l.a.maxHp * 0.19);
    expect(hasStatus(l.a, 'unstoppable')).toBe(true);

    const z = lab({ talents: { vnp_zweiter_atem: 1, vnc_zaeher_hund: 1, vnb_todesverachtung: 1, vnp_kampfnarben: 1 } });
    applyStatusId(z.w, z.a, 'burn', 1, 4, null);
    hurt(z, foe(z, 9.6, 5), z.a.maxHp * 0.9);
    expect(z.a.hp / z.a.maxHp).toBeGreaterThan(0.2);
    expect(hasStatus(z.a, 'burn')).toBe(false);
    const hp = z.a.hp;
    kill(z);
    expect(z.a.hp - hp).toBeCloseTo(z.a.maxHp * 0.03 * 1.03, 0);
    stepSec(z.sim, 1.1);
    expect(buff(z.a, 'vnb_todesverachtung')).toBe(1);
    const before = z.a.hp;
    fireTriggersAll(z.w, TE.onRoomClear);
    expect(z.a.hp - before).toBeCloseTo(z.a.maxHp * 0.1 * 1.03, 0);

    const m = lab({ talents: { vnp_schlachtenlenker: 1 } });
    fightOn(m);
    for (let i = 0; i < 3; i++) foe(m, 10, 4 + i);
    stepSec(m.sim, 1.1);
    expect(buff(m.a, 'vnp_schlachtenlenker')).toBe(0);
    foe(m, 11, 5);
    stepSec(m.sim, 1.1);
    expect(buff(m.a, 'vnp_schlachtenlenker')).toBe(1);
  });

  it('Blutgeruch stacks attack speed on bleeding targets', () => {
    const l = lab({ weapon: 'doppelaxt', talents: { vnb_blutgeruch: 2, vnc_waffenmeister: 3 } });
    bag(l, 9.6, 5);
    setInput(l.sim, 0, 0, 0, Btn.Attack);
    stepSec(l.sim, 5);
    expect(buff(l.a, 'vnb_blutgeruch')).toBe(5);
  });
});

describe('partner nodes', () => {
  it('Waffenbrüder, Blutsbrüder, Schutzschwur, Seelenband only within range', () => {
    const l = lab({ partner: PARTNER, talents: { vnc_waffenbrueder: 1 } });
    l.a.hp = l.pa!.hp = 100;
    cast(l, Slot.Skill3, 0.3);
    expect(hasStatus(l.pa!, 'haste')).toBe(true);
    expect(l.pa!.hp).toBeGreaterThan(100 + l.pa!.maxHp * 0.05);
    const far = lab({ partner: PARTNER, talents: { vnc_waffenbrueder: 1 } });
    place(far.sim, 1, 22, 5);
    cast(far, Slot.Skill3, 0.3);
    expect(hasStatus(far.pa!, 'haste')).toBe(false);

    const b = lab({ partner: PARTNER, skills: ['vn_blutrausch', 'vn_unaufhaltsam', 'vn_blutdurst'], talents: { vnb_blutsbrueder: 1, vnw_schutzschwur: 1, vns_seelenband: 1 } });
    cast(b, Slot.Skill1, 0.2);
    expect(hasStatus(b.pa!, 'enrage')).toBe(true);
    cast(b, Slot.Skill2, 0.2);
    expect(b.pa!.shield).toBeCloseTo(b.pa!.maxHp * 0.15, 0);
    expect(hasStatus(b.pa!, 'fortify')).toBe(true);
    b.pa!.hp = 100;
    foe(b, 9.7, 5);
    cast(b, Slot.Skill3, 0.3);
    expect(b.pa!.hp).toBeGreaterThan(100 + b.pa!.maxHp * 0.055);
  });

  it('onSynergy nodes: Blutsbande, Schlachtfieber, Bollwerk der Zwei, Seelenecho', () => {
    const l = lab({
      partner: PARTNER,
      skills: ['vn_rasende_klinge', 'vn_unaufhaltsam', 'vn_todesurteil'],
      talents: { vnc_blutsbande: 1, vnb_schlachtfieber: 1, vnw_bollwerk_der_zwei: 1, vns_seelenecho: 1 },
    });
    fightOn(l);
    for (const slot of [Slot.Skill1, Slot.Skill2, Slot.Skill3]) {
      const s = l.pl.slots[slot];
      s.charges = 0;
      s.cd = s.cdMax = 7;
    }
    synergy(l);
    stepN(l.sim, 2);
    expect(l.pl.resource).toBeGreaterThanOrEqual(44);
    expect(buff(l.a, 'vn_schlachtenzorn')).toBe(1);
    expect(buff(l.pa!, 'vnb_schlachtfieber')).toBe(1);
    expect(l.pl.slots[Slot.Skill1].charges).toBe(1);
    expect(l.pl.slots[Slot.Skill2].cd).toBeCloseTo(4, 0);
    expect(l.pl.slots[Slot.Skill3].cd).toBeCloseTo(3, 0);
    expect(l.pl.ultCharge).toBeCloseTo(6);
    expect(l.pa!.shield).toBeCloseTo(l.pa!.maxHp * 0.1, 0);
  });

  it('partner down: Letztes Gefecht, Blutrache, Wacht am Gefallenen, Totenwache; revive effects', () => {
    const l = lab({ partner: PARTNER, talents: { vnc_letztes_gefecht: 1, vnb_blutrache: 1, vnw_wacht_am_gefallenen: 1, vns_totenwache: 1 } });
    const e = foe(l, 11, 5);
    down(l);
    expect(l.pl.resource).toBe(100);
    expect(statusStacks(l.a, 'fortify')).toBe(2);
    expect(hasStatus(l.a, 'unstoppable') && hasStatus(l.a, 'enrage')).toBe(true);
    expect(buff(l.a, 'vnb_blutrache')).toBe(1);
    expect(hasStatus(e, 'mark') && hasStatus(e, 'weaken')).toBe(true);
    stepSec(l.sim, 1.1);
    expect(l.a.stats[S.reviveSpeed]).toBeCloseTo(0.9);
    const energy = l.w.soulEnergy;
    reviveBy(l.w, l.pl, l.w.players[1]!, 0.4);
    expect(l.pa!.shield).toBeCloseTo(l.pa!.maxHp * 0.2, 0);
    expect(l.w.soulEnergy - energy).toBeCloseTo(12, 0);
    expect(lost(e)).toBeGreaterThan(200);
  });
});

describe('co-op synergies with a partner class', () => {
  const duo = (skills: [string, string, string], o: Parameters<typeof lab>[0] = {}): Lab => {
    const l = lab({ skills, partner: { classId: 'arkanistin', skills: ['ar_feuerball', 'ar_frostnova', 'ar_arkaner_strahl'] }, ...o });
    drain(l.sim);
    return l;
  };
  it('Feuersturm: a fireball of the partner into the Wirbelsturm', () => {
    const l = duo(['vn_wirbelsturm', 'vn_zerschmetterer', 'vn_kriegsschrei']);
    const e = foe(l, 10, 5);
    cast(l, Slot.Skill1, 0.3);
    cast(l, Slot.Skill1 as number, 0, undefined, undefined, 1);
    stepSec(l.sim, 1.2);
    expect(synergies(drain(l.sim))).toContain('feuersturm');
    expect(hasStatus(e, 'burn')).toBe(true);
  });
  it('Gewittersturm: a lightning ability of the partner inside the Wirbelsturm', () => {
    const l = duo(['vn_wirbelsturm', 'vn_zerschmetterer', 'vn_kriegsschrei']);
    cast(l, Slot.Skill1, 0.3);
    synergyOnAbilityAt(l.w, 1, l.pa, ['lightning'], l.a.x, l.a.y, 1);
    expect(synergies(drain(l.sim))).toContain('gewittersturm');
  });
  it('Eisbrecher: a melee hit on a target the partner froze', () => {
    const l = duo(['vn_zerschmetterer', 'vn_wirbelsturm', 'vn_kriegsschrei']);
    const e = foe(l, 9.8, 5);
    applyStatusId(l.w, e, 'freeze', 1, 2, l.pa!);
    cast(l, Slot.Skill1, 0.4);
    expect(synergies(drain(l.sim))).toContain('eisbrecher');
  });
  it('Blutmond, Seelenriss: bleeds, soulrot and marks pair up with statuses of the partner', () => {
    const l = duo(['vn_rasende_klinge', 'vn_todesurteil', 'vn_kriegsschrei']);
    const e = foe(l, 10, 5);
    applyStatusId(l.w, e, 'curse', 1, 8, l.pa!);
    applyStatusId(l.w, e, 'soulrot', 1, 8, l.pa!);
    cast(l, Slot.Skill1, 0.5, 5, 0);
    expect(synergies(drain(l.sim))).toContain('blutmond');
    place(l.sim, 0, e.x - 1.6, e.y);
    cast(l, Slot.Skill2, 0.5);
    expect(synergies(drain(l.sim))).toContain('seelenriss');
  });
  it('Zwillingsschlag: two melee skills at the same moment', () => {
    const l = lab({ skills: ['vn_zerschmetterer', 'vn_wirbelsturm', 'vn_kriegsschrei'], partner: { classId: 'vernichter' } });
    foe(l, 9.8, 6);
    cast(l, Slot.Skill1);
    cast(l, Slot.Skill1, 0.5, undefined, undefined, 1);
    expect(synergies(drain(l.sim))).toContain('zwillingsschlag');
  });
  it('a real synergy feeds the onSynergy nodes', () => {
    const l = lab({ talents: { vnc_blutsbande: 1 }, partner: { classId: 'vernichter' } });
    foe(l, 9.8, 6);
    cast(l, Slot.Skill1);
    cast(l, Slot.Skill1, 0.5, undefined, undefined, 1);
    expect(buff(l.a, 'vn_schlachtenzorn')).toBe(1);
  });
});
