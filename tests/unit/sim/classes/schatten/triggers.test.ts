/** Trigger talents of the Schatten and the co-op synergies the class enables. */
import { describe, expect, it } from 'vitest';
import { S, Slot, buff, cast, castRaw, drain, foe, has, hitsOn, lab, lost, statusStacks, stepN, stepSec, summons, synergies, zones, type Lab } from './kit';
import { DB } from '../../../../../src/data/registry';
import { applyStatusId } from '../../../../../src/sim/combat/status';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { fireTriggers, fireTriggersAll, TE } from '../../../../../src/sim/combat/triggers';
import { reviveBy } from '../../../../../src/sim/coop/revive';

/** Unavoidable, ignores armour and resistances. */
const RAW = HF.Unavoidable | HF.True;
const DECOY = 'summon_sc_doppelgaenger';
const ambushHit = (l: Lab): void => {
  cast(l, Slot.Dash, 0.3, 0.1, 0);
  l.a.x = 8;
  l.a.y = 5;
  castRaw(l, Slot.Basic, 0.2);
};
const kill = (l: Lab, x = 9.4, y = 5): void => {
  foe(l, x, y, 10);
  castRaw(l, Slot.Basic, 0.25);
};

describe('class tree', () => {
  it('Nachsetzen, Tödliche Eleganz: kills shorten the dash and speed up', () => {
    const l = lab({ talents: { scc_nachsetzen: 1, scc_toedliche_eleganz: 1 } });
    const s = l.pl.slots[Slot.Dash];
    s.charges = 0;
    s.cd = s.cdMax = 5;
    kill(l);
    expect(s.cd).toBeLessThan(3.4);
    expect(buff(l.a, 'scc_toedliche_eleganz')).toBe(1);
  });
  it('Klingensturm: the fifth basic hit throws three knives', () => {
    const l = lab({ talents: { scc_klingensturm: 1 } });
    foe(l, 9.4, 5);
    for (let i = 0; i < 4; i++) castRaw(l, Slot.Basic, 0.25);
    expect(l.w.projectiles.filter((p) => p.active)).toHaveLength(0);
    castRaw(l, Slot.Basic, 0.12);
    expect(l.w.projectiles.filter((p) => p.active).length).toBeGreaterThanOrEqual(1);
  });
  it('Blutgier, Fokusfluss, Schwachpunkt react to crits', () => {
    const l = lab({ talents: { scc_blutgier: 1, scc_fokusfluss: 1, scc_schwachpunkt: 1 } });
    const e = foe(l, 9.4, 5);
    applyStatusId(l.w, e, 'bleed', 1, 5, l.a);
    l.a.hp = l.a.maxHp * 0.5;
    const hp = l.a.hp;
    ambushHit(l);
    expect(l.a.hp).toBeGreaterThan(hp + l.a.maxHp * 0.014);
    expect(has(e, 'vulnerable')).toBe(true);
  });
  it('Schattenmantel, Fluchtinstinkt, Meister der Schatten', () => {
    const l = lab({ talents: { scc_schattenmantel: 1, scc_fluchtinstinkt: 1, scc_meister_der_schatten: 5 } });
    fireTriggers(l.w, l.pl, TE.onDodge, null);
    expect(buff(l.a, 'scc_schattenmantel')).toBe(1);
    dealDamage(l.w, foe(l, 12, 5), l.a, l.a.maxHp * 0.95, 0, RAW, null, null);
    expect(l.a.hp / l.a.maxHp).toBeLessThan(0.3);
    expect(has(l.a, 'stealth')).toBe(true);
    stepSec(l.sim, 2.5);
    fireTriggersAll(l.w, TE.onRoomStart);
    expect(has(l.a, 'stealth')).toBe(true);
  });
  it('Tanz auf Messers Schneide: stronger below half hp, heals are 30 % weaker', () => {
    const l = lab({ talents: { scc_messers_schneide: 1 } });
    foe(l, 14, 5);
    expect(l.a.stats[S.healTaken]).toBeCloseTo(-0.3, 5);
    l.a.hp = l.a.maxHp * 0.4;
    stepSec(l.sim, 0.7);
    expect(buff(l.a, 'scc_messers_schneide')).toBe(1);
  });
  it('Rückendeckung, Retter im Schatten, Gemeinsame Jagd need the partner', () => {
    const l = lab({ talents: { scc_rueckendeckung: 1, scc_retter_im_schatten: 1, scc_gemeinsame_jagd: 3 }, partner: { classId: 'vernichter' } });
    l.w.rules.downed = 'coop';
    foe(l, 14, 5);
    cast(l, Slot.Dash, 1.2, 0.1, 0);
    expect(l.pa!.shield).toBeCloseTo(l.pa!.maxHp * 0.06, 0);
    expect(buff(l.a, 'scc_gemeinsame_jagd')).toBe(1);
    dealDamage(l.w, foe(l, 15, 6), l.pa!, 1e6, 0, RAW, null, null);
    expect(l.pa!.downed).toBe(true);
    expect(has(l.a, 'stealth')).toBe(true);
    expect(buff(l.a, 'scc_retter_im_schatten')).toBe(1);
  });
});

describe('Assassine', () => {
  it('Kehlenschnitt and Meisterassassine mark ambush victims only', () => {
    const l = lab({ talents: { sca_kehlenschnitt: 1, sca_meisterassassine: 5 } });
    const e = foe(l, 9.4, 5);
    castRaw(l, Slot.Basic, 0.25);
    expect(has(e, 'weaken') || has(e, 'vulnerable')).toBe(false);
    stepSec(l.sim, 1);
    ambushHit(l);
    expect(statusStacks(e, 'bleed')).toBe(2);
    expect(has(e, 'weaken') && has(e, 'vulnerable')).toBe(true);
  });
  it('Blutspur: a kill prepares the next ambush, at most every 4 s', () => {
    const l = lab({ talents: { sca_blutspur: 1 } });
    kill(l);
    expect(buff(l.a, 'sc_hinterhalt')).toBe(1);
    kill(l);
    expect(buff(l.a, 'sc_hinterhalt')).toBe(0);
  });
  it('Einzelgänger alone, Rudeljäger and Blutsbrüder together', () => {
    const solo = lab({ talents: { sca_einzelgaenger: 1 } });
    foe(solo, 14, 5);
    stepSec(solo.sim, 1.2);
    expect(buff(solo.a, 'sca_einzelgaenger')).toBe(1);
    const duo = lab({ talents: { sca_rudeljaeger: 1, sca_blutsbrueder: 1 }, partner: { classId: 'vernichter' } });
    foe(duo, 14, 5);
    stepSec(duo.sim, 1.2);
    expect(buff(duo.a, 'sca_rudeljaeger') + buff(duo.pa!, 'sca_rudeljaeger')).toBe(2);
    kill(duo);
    expect(has(duo.a, 'might') && has(duo.pa!, 'might')).toBe(true);
  });
  it('Kopfgeldjäger, Seelenernte', () => {
    const l = lab({ skills: ['sc_todeszeichen', 'sc_hinrichtung', 'sc_schattenschritt'], talents: { sca_kopfgeldjaeger: 1, sca_seelenernte: 1 } });
    foe(l, 9.4, 5, 10, { elite: true });
    l.pl.resource = 0;
    l.pl.ultCharge = 0;
    castRaw(l, Slot.Basic, 0.25);
    expect(l.pl.resource).toBeGreaterThan(90);
    expect(l.pl.ultCharge).toBeGreaterThanOrEqual(15);
    l.pl.slots[Slot.Skill1].cd = 9;
    l.pl.slots[Slot.Skill1].charges = 0;
    fireTriggers(l.w, l.pl, TE.onSoulAct, null);
    stepN(l.sim, 2);
    expect(l.pl.slots[Slot.Skill1].charges).toBe(1);
    expect(buff(l.a, 'sc_hinterhalt')).toBe(1);
  });
});

describe('Trickster', () => {
  it('Desorientierung + Meister der Verwirrung, Puppenspieler', () => {
    const l = lab({ talents: { sct_desorientierung: 1, sct_puppenspieler: 1 } });
    const e = foe(l, 9.5, 6);
    cast(l, Slot.Dash, 0.1, 0, -1);
    expect(has(e, 'blind')).toBe(true);
    applyStatusId(l.w, e, 'root', 1, 2, l.a);
    expect(has(e, 'vulnerable')).toBe(true);
    const m = lab({ talents: { sct_meister_der_verwirrung: 1 } });
    let confused = 0;
    for (let i = 0; i < 40; i++) {
      const t = foe(m, 14, 5);
      applyStatusId(m.w, t, 'blind', 1, 2, m.a);
      if (has(t, 'confuse')) confused++;
    }
    expect(confused).toBeGreaterThan(5);
    expect(confused).toBeLessThan(25);
  });
  it('Komplize hides and shields the partner', () => {
    const l = lab({ skills: ['sc_doppelgaenger', 'sc_rauchbombe', 'sc_schattenfalle'], talents: { sct_komplize: 1 }, partner: { classId: 'vernichter' } });
    cast(l, Slot.Skill1, 0.2);
    expect(has(l.pa!, 'stealth')).toBe(true);
    expect(l.pa!.shield).toBeCloseTo(l.pa!.maxHp * 0.08, 0);
  });
  it('Fluchtkünstler and Großmeister raise extra decoys that never displace the ability decoy', () => {
    const l = lab({ skills: ['sc_doppelgaenger', 'sc_rauchbombe', 'sc_schattenfalle'], talents: { sct_fluchtkuenstler: 1, sct_grossmeister: 5 } });
    cast(l, Slot.Skill1, 0.2);
    for (let i = 0; i < 3; i++) cast(l, Slot.Dash, 0.4, i % 2 ? 1 : -1, 0);
    expect(summons(l.w, DECOY)).toHaveLength(2);
    l.a.hp = l.a.maxHp * 0.45;
    l.a.invulnT = 0;
    dealDamage(l.w, foe(l, 20, 15), l.a, 5, 0, RAW, null, null);
    expect(summons(l.w, DECOY)).toHaveLength(3);
    expect(has(l.a, 'stealth')).toBe(true);
    stepSec(l.sim, 9);
    expect(summons(l.w, DECOY)).toHaveLength(0);
  });
  it('Seelentausch: two decoys and stealth for both after a revive', () => {
    const l = lab({ talents: { sct_seelentausch: 1 }, partner: { classId: 'vernichter' } });
    dealDamage(l.w, foe(l, 20, 15), l.pa!, 1e6, 0, RAW, null, null);
    reviveBy(l.w, l.pl, l.w.players[1]!, 0.4);
    expect(summons(l.w, DECOY)).toHaveLength(2);
    expect(has(l.a, 'stealth') && has(l.pa!, 'stealth')).toBe(true);
  });
});

describe('Giftmeister', () => {
  it('Kontaktgift, Schwächendes Gift, Nervengift, Blutgift', () => {
    const l = lab({ talents: { scg_kontaktgift: 1, scg_schwaechendes_gift: 1, scg_nervengift: 1 } });
    const e = foe(l, 9.4, 5);
    for (let i = 0; i < 30; i++) castRaw(l, Slot.Basic, 0.25);
    expect(statusStacks(e, 'poison')).toBeGreaterThan(0);
    applyStatusId(l.w, e, 'poison', 1, 0, l.a);
    expect(has(e, 'weaken') && has(e, 'slow')).toBe(true);
    const b = lab({ talents: { scg_blutgift: 1 } });
    const t = foe(b, 9.4, 5);
    applyStatusId(b.w, t, 'poison', 1, 0, b.a);
    expect(statusStacks(t, 'bleed')).toBe(1);
  });
  it('Ansteckung and Seelengift: a poisoned victim spreads its poison', () => {
    const l = lab({ talents: { scg_ansteckung: 1, scg_seelengift: 1 } });
    const n = foe(l, 11, 6);
    const e = foe(l, 9.4, 5, 10);
    applyStatusId(l.w, e, 'poison', 1, 0, l.a);
    const soul = l.w.soulEnergy;
    castRaw(l, Slot.Basic, 0.2);
    expect(e.alive).toBe(false);
    expect(statusStacks(n, 'poison')).toBe(2);
    expect(l.w.soulEnergy).toBeGreaterThan(soul);
  });
  it('Toxische Detonation, Schleichender Tod', () => {
    const l = lab({ skills: ['sc_schattenschritt', 'sc_sprengbolzen', 'sc_klingenfaecher'], talents: { scg_toxische_detonation: 1 } });
    const e = foe(l, 12, 5);
    const n = foe(l, 12, 7.2);
    applyStatusId(l.w, e, 'poison', 1, 0, l.a);
    drain(l.sim);
    cast(l, Slot.Skill3, 0.5);
    expect(hitsOn(drain(l.sim), n).some((h) => h.dtype === 'poison' && Math.round(h.amount) === 70)).toBe(true);
    const s = lab({ talents: { scg_schleichender_tod: 1 } });
    const t = foe(s, 9.4, 5);
    applyStatusId(s.w, t, 'poison', 1, 0, s.a);
    ambushHit(s);
    expect(statusStacks(t, 'poison')).toBe(2);
  });
  it('Pestträger poisons every target of a swing; Seuchenfürst clouds stay bounded', () => {
    const l = lab({ weapon: 'katanas', talents: { scg_pesttraeger: 1, scg_seuchenfuerst: 5 } });
    const es = [0, 1, 2, 3, 4].map((i) => foe(l, 9.7, 4 + i * 0.5));
    castRaw(l, Slot.Basic, 0.4);
    for (const e of es) expect(statusStacks(e, 'poison')).toBeGreaterThanOrEqual(1);
    let most = 0;
    for (let i = 0; i < 40; i++) {
      castRaw(l, Slot.Basic, 0.4);
      most = Math.max(most, l.w.zones.filter((z) => z.active).length);
    }
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(2);
  });
  it('Gegengift, Miasma help the partner', () => {
    const l = lab({ talents: { scg_gegengift: 1, scg_miasma: 1 }, partner: { classId: 'vernichter' } });
    foe(l, 14, 5);
    applyStatusId(l.w, l.pa!, 'weaken', 1, 30, null);
    stepSec(l.sim, 8.2);
    expect(has(l.pa!, 'weaken')).toBe(false);
    expect(has(l.pa!, 'regen')).toBe(true);
    expect(buff(l.pa!, 'scg_miasma')).toBe(1);
  });
});

describe('passives', () => {
  it('Reflexe, Fokusreserve, Narbengewebe, Vollendung, Zweite Haut', () => {
    const l = lab({ talents: { scp_reflexe: 3, scp_fokusreserve: 3, scp_narbengewebe: 1, scp_vollendung: 5, scp_zweite_haut: 1 } });
    foe(l, 12, 5);
    l.pl.resource = 0;
    fireTriggers(l.w, l.pl, TE.onDodge, null);
    expect(l.pl.resource).toBeCloseTo(10, 5);
    applyStatusId(l.w, l.a, 'weaken', 1, 30, null);
    cast(l, Slot.Dash, 0.3, 1, 0);
    expect(has(l.a, 'weaken')).toBe(false);
    l.a.invulnT = 0;
    dealDamage(l.w, foe(l, 12, 9), l.a, l.a.maxHp * 0.95, 0, RAW, null, null);
    expect(l.a.shield).toBeGreaterThan(l.a.maxHp * 0.09);
    l.pl.ultCharge = 100;
    l.pl.resource = 0;
    castRaw(l, Slot.Ultimate, 0.3);
    expect(l.pl.resource).toBeGreaterThan(100);
    expect(has(l.a, 'haste')).toBe(true);
  });
});

describe('co-op synergies', () => {
  const arkan = { classId: 'arkanistin' as const, skills: ['ar_feuerball', 'ar_frostnova', 'ar_arkaner_strahl'] as [string, string, string] };
  it('Schattenexplosion: a blast bolt of the partner ignites the trap; the own bolt does not', () => {
    const own = lab();
    cast(own, Slot.Skill3, 1, 5, 0);
    foe(own, 18, 5);
    cast(own, Slot.Skill2, 0.8);
    expect(synergies(drain(own.sim))).not.toContain('schattenexplosion');
    const l = lab({ partner: { classId: 'schatten' } });
    cast(l, Slot.Skill3, 1, 5, 0);
    const e = foe(l, 15.6, 5);
    drain(l.sim);
    cast(l, Slot.Skill2, 0.8, undefined, undefined, 1);
    expect(synergies(drain(l.sim))).toContain('schattenexplosion');
    expect(zones(l.w, 'sc_schattenfalle')).toHaveLength(0);
    expect(lost(e)).toBeGreaterThan(300);
  });
  it('Schattenexplosion through the explosive crossbow bolt, the volatile decoy and the shadow field', () => {
    const l = lab({ weapon: 'armbrust', partner: { classId: 'schatten' } });
    cast(l, Slot.Skill3, 1, 4, 1, 1); // the partner's trap at (12, 8)
    l.a.y = 8;
    foe(l, 16, 8);
    drain(l.sim);
    for (let i = 0; i < 3; i++) castRaw(l, Slot.Basic, 0.8);
    expect(synergies(drain(l.sim))).toHaveLength(0);
    castRaw(l, Slot.Basic, 0.8);
    expect(synergies(drain(l.sim))).toContain('schattenexplosion');

    const v = lab({ skills: ['sc_doppelgaenger', 'sc_schattenschritt', 'sc_schattenfalle'], talents: { sct_sprengkopie: 1 }, partner: { classId: 'schatten', talents: { scm_nachhall: 1 } } });
    foe(v, 15, 7);
    cast(v, Slot.Skill1, 0.4);
    cast(v, Slot.Skill1, 0.3, undefined, undefined, 1); // partner leaves a shadow field at (8, 7)
    drain(v.sim);
    stepSec(v.sim, 2.6);
    expect(synergies(drain(v.sim))).toContain('schattenexplosion');
  });
  it('Verpuffung and Giftbrand: fire of the Arkanistin meets the poison', () => {
    const l = lab({ skills: ['sc_giftklingen', 'sc_giftwolke', 'sc_sprengbolzen'], partner: arkan });
    const e = foe(l, 13, 5);
    cast(l, Slot.Skill2, 1);
    drain(l.sim);
    cast(l, Slot.Skill1, 1.5, undefined, undefined, 1);
    const ev = synergies(drain(l.sim));
    expect(ev).toContain('verpuffung');
    expect(ev).toContain('giftbrand');
    expect(lost(e)).toBeGreaterThan(400);
  });
  it('Seelenjäger, Trickreich, Brandbeschleuniger answer to a synergy', () => {
    const l = lab({ talents: { scc_seelenjaeger: 1, sct_trickreich: 1, scg_giftbrand: 1 }, partner: { classId: 'schatten' } });
    for (const s of [Slot.Skill1, Slot.Skill3]) {
      l.pl.slots[s].cd = l.pl.slots[s].cdMax = 6;
      l.pl.slots[s].charges = 0;
    }
    cast(l, Slot.Skill3, 1, 5, -2, 1);
    foe(l, 13, 8);
    l.pl.resource = 60;
    l.pl.ultCharge = 0;
    drain(l.sim);
    cast(l, Slot.Skill2, 0.6, 5, 0);
    expect(synergies(drain(l.sim))).toContain('schattenexplosion');
    expect(l.pl.slots[Slot.Skill1].charges).toBe(1);
    expect(l.pl.slots[Slot.Skill3].charges).toBe(1);
    expect(l.pl.ultCharge).toBeGreaterThanOrEqual(6);
    expect(zones(l.w, 'sc_giftwolke')).toHaveLength(1);
  });
  it('the synergy halves of the class exist in the synergy table', () => {
    const t = DB.synergies.all().map((s) => JSON.stringify(s.trigger)).join('|');
    for (const tag of ['shadow_trap', 'explosive', 'poison_cloud']) expect(t).toContain(tag);
  });
});
