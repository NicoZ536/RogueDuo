/** Paladin: Heiliger Schild and its forms, class passive, every bundle flag, trigger talents, co-op synergies. */
import { describe, expect, it } from 'vitest';
import { DB, HF, Slot, attack, buff, cast, castRaw, drain, dummy, lab, lost, norm, place, statusTime, stepN, stepSec, strike, synergies, target, vfx, type Lab } from './kit';
import { addShield, dealDamage, healActor } from '../../../../../src/sim/combat/damage';
import { applyStatusId, hasStatus } from '../../../../../src/sim/combat/status';
import { aiPickTarget } from '../../../../../src/sim/enemies/ai';
import { DTYPE_INDEX, S } from '../../../../../src/sim/core/stats';
import { loadRoom } from '../../../../../src/sim/scenes/common';
import type { Actor } from '../../../../../src/sim/core/entities';

const S1 = Slot.Skill1;
const S2 = Slot.Skill2;
const S3 = Slot.Skill3;
/** Damage of one sword cut and of the fervor smite in the lab (attack damage 100). */
const CUT = 100 * DB.abilities.get('pa_basic_schwert_schild').params.coeff!;
const smite = DB.classes.get('paladin').passive.bundle.triggers!.find((t) => t.id === 'pa_passive_fervor_smite')!.effects[0]!;
const SMITE = smite.op === 'damage' ? 100 * smite.coeff! : NaN;
const near = (v: number, want: number): void => expect(v).toBeCloseTo(want, 0);
const duo = (talents: Record<string, number> = {}, o: Parameters<typeof lab>[0] = {}): Lab => lab({ ...o, talents, partner: { classId: 'vernichter' } });
const clearShields = (a: Actor): void => {
  a.shield = 0;
  for (const s of a.shields) s.amount = 0;
};

describe('Heiliger Schild', () => {
  it('shields both (70 % for the partner within 8 m), replaces itself, expires without a burst', () => {
    const l = duo();
    const e = dummy(l, 7, 9);
    cast(l, S1, 0.3);
    near(l.a.shield, 160);
    near(l.pa.shield, 112);
    cast(l, S1, 0.3);
    near(l.a.shield, 160);
    stepSec(l.sim, 6.2);
    expect(l.a.shield + l.pa.shield).toBe(0);
    expect(lost(e)).toBe(0);
    place(l.sim, 1, 18, 9);
    cast(l, S1, 0.3);
    expect(l.pa.shield).toBe(0);
  });
  it('bursts around the bearer when damage uses it up', () => {
    const l = duo();
    place(l.sim, 1, 13, 9);
    const mine = dummy(l, 7, 9);
    const theirs = dummy(l, 14, 9);
    cast(l, S1, 0.3);
    strike(l, theirs, l.pa, 111);
    expect(lost(theirs)).toBe(0);
    strike(l, theirs, l.pa, 50);
    near(lost(theirs), 90);
    expect(lost(mine)).toBe(0);
    strike(l, mine, l.a, 200);
    near(lost(mine), 90);
    near(l.a.hp, 960);
    expect(vfx(drain(l.sim))).toContain('burst_holy');
  });
  it('Gesegneter Stahl and Schildmeister raise shield, time and burst', () => {
    const l = lab({ talents: { pam_schild_segen: 3, pac_schildmeister: 3 } });
    const e = dummy(l, 7, 9);
    cast(l, S1, 0.2);
    near(l.a.shield, 205);
    stepSec(l.sim, 7);
    near(l.a.shield, 205);
    strike(l, e, l.a, 300);
    near(lost(e), 130.5);
    expect(l.pl.slots[S1].cdMax).toBeCloseTo(12 * 0.82);
  });
  it('Spiegelschild throws shots back and burns melee attackers (0.3 s lock) — also for the partner', () => {
    const l = duo({ pam_schild_spiegel: 1 });
    const e = dummy(l, 11, 11);
    cast(l, S1, 0.3);
    near(l.a.shield, 120);
    expect(strike(l, e, l.pa, 50, HF.Ranged)).toBe(0);
    stepSec(l.sim, 1);
    near(lost(e), 100);
    expect(strike(l, e, l.pa, 10, HF.Ranged | HF.Aoe)).toBe(10); // explosions are not thrown back
    strike(l, e, l.a, 10);
    strike(l, e, l.a, 10);
    near(lost(e), 135);
    stepSec(l.sim, 0.35);
    strike(l, e, l.a, 10);
    near(lost(e), 170);
    stepSec(l.sim, 6);
    expect(strike(l, e, l.a, 10, HF.Ranged)).toBe(10); // shield gone
  });
  it('Geteilte Ägis: full partner shield, 30 % of the partner damage goes to the paladin shield, never to hp', () => {
    const l = duo({ pam_schild_aegis: 1 });
    const e = dummy(l, 7, 9.5);
    cast(l, S1, 0.3);
    near(l.pa.shield, 160);
    near(strike(l, e, l.pa, 100), 70);
    near(l.a.shield, 130);
    near(strike(l, e, l.pa, 600), 470); // the paladin's shield only had 130 left
    expect(l.a.shield).toBe(0);
    expect(l.a.hp).toBe(1000);
    near(lost(e), 180); // both shields burst
    near(strike(l, e, l.pa, 100), 100);
  });
  it('Zornesschild: pressing again detonates both shields without cost or cooldown', () => {
    const l = duo({ pam_schild_zorn: 1 });
    const e = dummy(l, 7, 9);
    cast(l, S1, 0.2);
    const cd = l.pl.slots[S1].cd;
    const res = l.pl.resource;
    expect(castRaw(l, S1)).toBe(false);
    stepSec(l.sim, 0.25);
    expect(l.sim.hud(0).slots[S1]).toMatchObject({ usable: true, active: true });
    expect(castRaw(l, S1)).toBe(true);
    near(lost(e), 90 * 1.5 * 2 + 160 + 112);
    expect(l.a.shield + l.pa.shield).toBe(0);
    expect(l.pl.resource).toBe(res);
    expect(l.pl.slots[S1].cd).toBeGreaterThan(cd - 0.3);
    expect(castRaw(l, S1)).toBe(false);
  });
});

describe('class passive Inbrunst', () => {
  it('5 faith per hit taken, also when a shield swallows it, at most every 0.4 s', () => {
    const l = lab();
    const e = dummy(l, 9, 9);
    strike(l, e, l.a, 10);
    strike(l, e, l.a, 10);
    expect(l.pl.resource).toBe(5);
    addShield(l.w, l.a, l.a, 500, 9);
    stepSec(l.sim, 0.5);
    strike(l, e, l.a, 10);
    near(l.pl.resource, 10);
    expect(l.a.hp).toBe(980);
  });
  it('from 50 % faith basic attacks smite and heal the most wounded ally 1 % per second', () => {
    const l = duo({}, { weapon: 'schwert_schild' });
    place(l.sim, 1, 6, 13);
    const e = dummy(l, 7.6, 9);
    l.pa.hp = 500;
    attack(l, 0.25);
    near(lost(e), CUT);
    expect(l.pa.hp).toBe(500);
    stepSec(l.sim, 2);
    const before = lost(e);
    l.pl.resource = 60;
    attack(l, 0.25);
    near(lost(e) - before, CUT + SMITE);
    near(l.pa.hp, 510);
  });
});

describe('bundle flags', () => {
  it('pa_fervor_always: fervor without faith, skills cost 35 % more, generation is untouched', () => {
    const l = lab({ talents: { pac_gefaess_des_lichts: 1 }, weapon: 'schwert_schild' });
    const e = dummy(l, 7.6, 9);
    attack(l, 0.25);
    near(lost(e), CUT + SMITE);
    expect(l.pl.build.ability('pa_lichtlanze')!.cost).toBeCloseTo(27);
    expect(l.pl.build.ability('pa_vergeltungsschlag')!.cost).toBe(-12);
  });
  it('pa_overdraw: missing faith costs 0.4 % max hp per point, never kills', () => {
    const l = lab({ talents: { pap_opfergabe: 1 } });
    l.pl.resource = 5;
    expect(l.sim.hud(0).slots[S2].usable).toBe(true);
    castRaw(l, S2, 0.3);
    // 15 points missing, plus what decayed during the windup (1.5/s)
    expect(l.a.hp).toBeLessThanOrEqual(1000 - 15 * 4);
    expect(l.a.hp).toBeGreaterThan(1000 - 15.5 * 4);
    expect(l.pl.resource).toBe(0);
    l.a.hp = 10;
    l.pl.slots[S2].cd = 0;
    l.pl.slots[S2].charges = 1;
    castRaw(l, S2, 0.3);
    expect(l.a.hp).toBe(1);
    const m = lab();
    expect(castRaw(m, S2, 0.3)).toBe(false);
  });
  it('pa_sonnenkern: holy skills cost 6 % max hp and no faith', () => {
    const l = lab({ talents: { pal_sonnenkern: 1 } });
    castRaw(l, S2, 0.3);
    near(l.a.hp, 940);
    expect(l.pl.resource).toBe(0);
    castRaw(l, S3, 0.4); // generates: no price
    near(l.a.hp, 940);
    near(l.pl.resource, 12);
  });
  it('pa_cheat_death: once per room 1 hp, invulnerable, faith gone', () => {
    const l = lab({ talents: { pap_letzter_eid: 1 } });
    const e = dummy(l, 9, 9);
    l.pl.resource = 80;
    strike(l, e, l.a, 5000);
    expect(l.a.downed).toBe(false);
    expect(l.a.hp).toBe(1);
    expect(l.pl.resource).toBeLessThanOrEqual(5);
    expect(strike(l, e, l.a, 5000)).toBe(0);
    stepSec(l.sim, 2.1);
    strike(l, e, l.a, 5000);
    expect(l.a.downed).toBe(true);
    stepSec(l.sim, 2.5);
    loadRoom(l.w, l.w.layout);
    norm(l.a);
    l.a.invulnT = 0;
    const f = dummy(l, 9, 9);
    strike(l, f, l.a, 5000);
    expect(l.a.downed).toBe(false);
  });
  it('pa_overheal_shield: overheal of abilities becomes a shield up to 10 % max hp; lifesteal does not', () => {
    const l = duo({ pal_pfad_der_gnade: 1 }, { skills: ['pa_lichtsegen', 'pa_lichtlanze', 'pa_vergeltungsschlag'] });
    l.pa.hp = 950;
    cast(l, S1, 0.3);
    near(l.pa.hp, 1000);
    near(l.pa.shield, 90);
    cast(l, S1, 0.3);
    expect(l.pa.shield + l.a.shield).toBeLessThanOrEqual(200);
    clearShields(l.a);
    healActor(l.w, l.a, l.a, 100, true);
    expect(l.a.shield).toBe(0);
  });
  it('pa_guard_link: 15 % of the partner damage within 6 m, stored for the Vergeltungsschlag, no onDamaged', () => {
    const l = duo({ pas_schutzgeluebde: 1 });
    const e = dummy(l, 9, 9);
    near(strike(l, e, l.pa, 100), 85);
    near(l.a.hp, 1000 - 15 * 0.96);
    expect(l.pl.resource).toBe(0);
    near(l.st.logged(l.w.time, 4), 14.4);
    place(l.sim, 1, 18, 9);
    near(strike(l, e, l.pa, 100), 100);
    // never kills the paladin
    place(l.sim, 1, 6, 11);
    l.a.hp = 5;
    l.pa.hp = 1000;
    strike(l, e, l.pa, 900);
    expect(l.a.hp).toBe(1);
  });
  it('pa_threat_up: enemies prefer the paladin over a closer partner', () => {
    const pick = (talents: Record<string, number>): number => {
      const l = duo(talents);
      place(l.sim, 0, 6, 9);
      place(l.sim, 1, 14, 9);
      const e = target(l.w, 10.4, 9, 'core_husk');
      return aiPickTarget(l.w, e, 30)!.ownerPlayer;
    };
    expect(pick({})).toBe(1);
    expect(pick({ pas_herausforderung: 1 })).toBe(0);
  });
  it('pa_shields_persist: shields stay (also across rooms), capped at 40 % per bearer, and still burst', () => {
    const l = duo({ pas_unzerbrechlich: 1 });
    cast(l, S1, 20);
    near(l.a.shield, 160);
    near(l.pa.shield, 112);
    for (let i = 0; i < 6; i++) addShield(l.w, l.a, l.a, 100, 3);
    near(l.a.shield, 400);
    stepSec(l.sim, 10);
    near(l.a.shield, 400);
    loadRoom(l.w, l.w.layout);
    near(l.a.shield, 400);
    norm(l.a);
    const e = dummy(l, l.a.x + 1, l.a.y);
    strike(l, e, l.a, 500);
    near(lost(e), 90);
  });
  it('pa_shield_to_wrath: no shields, +1 % damage per 1 % max hp up to +40 % for 8 s; the partner still gets his', () => {
    const l = duo({ pav_fleischgewordener_zorn: 1 });
    cast(l, S1, 0.2);
    expect(l.a.shield).toBe(0);
    near(l.pa.shield, 112);
    expect(l.a.statAdd[S.power]).toBeCloseTo(0.16);
    addShield(l.w, l.a, l.a, 900, 5);
    stepN(l.sim, 1);
    expect(l.a.statAdd[S.power]).toBeCloseTo(0.4);
    stepSec(l.sim, 8.1);
    expect(l.a.statAdd[S.power]).toBeCloseTo(0);
  });
});

describe('trigger talents', () => {
  it('Berstendes Licht, Schildreflex, Eiserner Wille react to shields', () => {
    const l = lab({ talents: { pac_schildbrecher: 1, pas_schildreflex: 1, pas_eiserner_wille: 1 } });
    const e = dummy(l, 7.5, 9);
    addShield(l.w, l.a, l.a, 100, 9);
    strike(l, e, l.a, 50, HF.Ranged);
    near(lost(e), 50); // Schildreflex
    near(l.pl.resource, 11); // passive 5 + Eiserner Wille 6
    strike(l, e, l.a, 200, HF.Ranged);
    near(lost(e), 100); // Berstendes Licht
    expect(l.pl.resource).toBeGreaterThanOrEqual(21);
  });
  it('Pfad des Lichtzorns and Nachglühen answer ability heals', () => {
    const l = duo({ pal_pfad_des_lichtzorns: 1, pal_nachgluehen: 1 }, { skills: ['pa_lichtsegen', 'pa_lichtlanze', 'pa_vergeltungsschlag'] });
    place(l.sim, 1, 13, 9);
    l.pa.hp = 400;
    const e = dummy(l, 14, 9);
    cast(l, S1, 0.3);
    near(lost(e), 120 + 45);
    expect(hasStatus(l.pa, 'regen')).toBe(true);
  });
  it('Glaubenssturm shortens running cooldowns when cast from 90 % faith', () => {
    const l = lab({ talents: { pac_glaubenssturm: 1 } });
    cast(l, S1, 0.3);
    l.w.players[0]!.triggers.forEach((t) => (t.readyAt = 0));
    const before = l.pl.slots[S1].cd;
    cast(l, S2, 0.25);
    expect(l.pl.slots[S1].cd).toBeLessThan((before - 0.2) * 0.81);
  });
  it('interval buffs (Lodernde Inbrunst, Wächtereid, Zwillingslicht, Märtyrerhaltung) hold only while their condition does', () => {
    const l = duo({ pac_lodernde_inbrunst: 1, pac_waechtereid: 1, pal_zwillingslicht: 1, pav_haltung_maertyrer: 1 });
    target(l.w, 20, 4, 'core_husk', { hpMul: 100 });
    l.pl.resource = 100;
    l.a.hp = 300;
    stepSec(l.sim, 1.2);
    for (const id of ['pac_lodernde_inbrunst', 'pac_waechtereid_self', 'pal_zwillingslicht', 'pav_haltung_maertyrer']) expect(buff(l.a, id), id).toBe(1);
    expect(buff(l.pa, 'pac_waechtereid_partner')).toBe(1);
    l.pl.resource = 0;
    l.a.hp = 1000;
    place(l.sim, 1, 22, 15);
    stepSec(l.sim, 1.8);
    for (const id of ['pac_lodernde_inbrunst', 'pac_waechtereid_self', 'pal_zwillingslicht', 'pav_haltung_maertyrer']) expect(buff(l.a, id), id).toBe(0);
  });
  it('partner down: Schutzengel, Rächer, Letzte Ölung; revive: Segen der Rückkehr and the nova', () => {
    const l = duo({ pac_schutzengel: 1, pav_raecher: 1, pal_letzte_oelung: 1, pac_segen_der_rueckkehr: 1 }, { ult: 'pa_erloesung' });
    l.w.rules.downed = 'coop';
    const e = dummy(l, 9, 9);
    strike(l, e, l.pa, 5000);
    expect(hasStatus(l.a, 'unstoppable')).toBe(true);
    near(l.a.shield, 200);
    stepSec(l.sim, 1.2);
    expect(buff(l.a, 'pav_raecher') + buff(l.a, 'pal_letzte_oelung')).toBe(2);
    l.pl.ultCharge = 100;
    castRaw(l, Slot.Ultimate, 0.6);
    expect(l.pa.downed).toBe(false);
    expect(l.pa.shield).toBeGreaterThan(150);
    expect(statusTime(l.pa, 'blessed')).toBeGreaterThan(7);
    expect(lost(e)).toBeGreaterThan(350 + 199);
    expect(l.pl.ultCharge).toBeGreaterThanOrEqual(20);
  });
});

describe('co-op synergies the paladin takes part in', () => {
  it('Läuterung: holy hits purge a partner curse', () => {
    const l = duo();
    const e = dummy(l, 7.6, 9);
    applyStatusId(l.w, e, 'curse', 1, 9, l.pa);
    drain(l.sim);
    cast(l, S3, 0.4, [1.6, 0]);
    expect(synergies(drain(l.sim))).toContain('laeuterung');
    expect(hasStatus(e, 'curse')).toBe(false);
  });
  it('Heiliges Feuer with a fire ability, Zwillingsschlag with a melee skill, Eisbrecher on frozen enemies', () => {
    const f = lab({ partner: { classId: 'arkanistin' } });
    dummy(f, 9, 9);
    cast(f, S1, 0.4, undefined, 1);
    drain(f.sim);
    cast(f, S2, 0.4);
    expect(synergies(drain(f.sim))).toContain('heiliges_feuer');
    const z = duo();
    dummy(z, 7.6, 9);
    cast(z, S1, 0.31, undefined, 1);
    cast(z, S3, 0.3);
    expect(synergies(drain(z.sim))).toContain('zwillingsschlag');
    const i = duo();
    const e = dummy(i, 7.6, 9);
    applyStatusId(i.w, e, 'freeze', 1, 5, i.pa);
    attack(i, 0.4);
    expect(synergies(drain(i.sim))).toContain('eisbrecher');
  });
  it('onSynergy talents: Göttliche Resonanz, Gesegnete Einheit, Zündfunke, Seelenlicht', () => {
    const l = duo({ pal_goettliche_resonanz: 1, pas_gesegnete_einheit: 1, pav_zuendfunke: 1, pac_seelenlicht: 1 });
    const e = dummy(l, 7.6, 9);
    applyStatusId(l.w, e, 'curse', 1, 9, l.pa);
    l.a.hp = l.pa.hp = 500;
    l.pl.slots[S3].cd = l.pl.slots[S3].cdMax = 7;
    l.pl.slots[S3].charges = 0;
    dealDamage(l.w, l.a, e, 100, DTYPE_INDEX.holy, HF.Skill, 'pa_lichtlanze', ['holy']);
    stepN(l.sim, 2);
    near(l.pa.hp, 550);
    expect(l.pa.shield).toBeGreaterThan(70);
    expect(hasStatus(l.a, 'fortify')).toBe(true);
    expect(l.pl.slots[S3].charges).toBe(1);
    expect(l.w.zones.some((q) => q.def.id === 'pa_geweihter_boden')).toBe(true);
    expect(l.pl.resource).toBeGreaterThanOrEqual(25);
    expect(DB.synergies.has('laeuterung')).toBe(true);
  });
});
