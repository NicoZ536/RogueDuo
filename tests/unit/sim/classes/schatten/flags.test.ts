/** Behaviour variants (AbilityMod flags and pure param variants, docs/classes/schatten.md §6.b) through real talents. */
import { describe, expect, it } from 'vitest';
import { S, Slot, buff, cast, castRaw, drain, foe, has, hitsOn, lab, lost, statusStacks, stepN, stepSec, summons, vfx, zones } from './kit';
import { applyStatusId } from '../../../../../src/sim/combat/status';
import { dealDamage } from '../../../../../src/sim/combat/damage';

const AMBUSH = 1.5 * 1.2;
const DECOY = 'summon_sc_doppelgaenger';
const TRICK = ['sc_doppelgaenger', 'sc_schattenschritt', 'sc_schattenfalle'] as [string, string, string];

describe('Schattenschritt variants', () => {
  it('chain: two more jumps at 60 %, only the first strike is an ambush', () => {
    const l = lab({ talents: { scm_kettenschritt: 1 } });
    const es = [foe(l, 13, 5), foe(l, 15, 8), foe(l, 18, 6), foe(l, 21, 6)];
    cast(l, Slot.Skill1, 0.2);
    expect(l.a.invulnT).toBeGreaterThan(0);
    stepSec(l.sim, 0.5);
    expect(es.map((e) => Math.round(lost(e)))).toEqual([Math.round(160 * AMBUSH), 96, 96, 0]);
    expect(vfx(drain(l.sim))).toContain('chain_shadow');
  });
  it('rift_line: cuts everyone on the way, all of them ambushed, 20 % less damage', () => {
    const l = lab({ talents: { scm_schattenriss: 1 } });
    const es = [foe(l, 10, 5.3), foe(l, 13, 4.8), foe(l, 13, 8)];
    cast(l, Slot.Skill1, 0.2);
    expect(l.a.x).toBeCloseTo(15, 0);
    expect(es.map((e) => Math.round(lost(e)))).toEqual([Math.round(128 * AMBUSH), Math.round(128 * AMBUSH), 0]);
    expect(vfx(drain(l.sim))).toContain('slash_shadow_line');
  });
  it('phantom: two free charges, a free point, the partner, stealth afterwards, half damage on a target', () => {
    const l = lab({ talents: { scm_phantomschritt: 1 }, partner: { classId: 'vernichter' } });
    const s = l.pl.slots[Slot.Skill1];
    expect([s.maxCharges, s.ab!.cost]).toEqual([2, 0]);
    cast(l, Slot.Skill1, 0.15, 0, 4);
    expect([l.a.x, l.a.y].map((v) => Math.round(v))).toEqual([8, 9]);
    expect(has(l.a, 'stealth')).toBe(true);
    l.pa!.x = 14;
    l.pa!.y = 9;
    cast(l, Slot.Skill1, 0.3, 6, 0);
    expect(Math.hypot(l.a.x - 14, l.a.y - 9)).toBeLessThan(1.5);
    const e = foe(l, 18, 9);
    stepSec(l.sim, 1.2);
    cast(l, Slot.Skill1, 0.15);
    expect(lost(e)).toBeCloseTo(80 * AMBUSH, 0);
  });
  it('leaves_field: shadow field at the starting point for 3 s', () => {
    const l = lab({ talents: { scm_nachhall: 1 } });
    foe(l, 15, 5);
    cast(l, Slot.Skill1, 0.2);
    const [z] = zones(l.w, 'sc_schattenfeld');
    expect(z!.x).toBeCloseTo(8, 1);
    expect(z!.tags).toContain('shadow_trap');
    stepSec(l.sim, 3);
    expect(zones(l.w, 'sc_schattenfeld')).toHaveLength(0);
  });
  it('recallWindow: a second press returns to the start, free of cost, once', () => {
    const l = lab({ talents: { sct_schattenwechsel: 1 } });
    foe(l, 15, 5);
    cast(l, Slot.Skill1, 0.5);
    expect(l.a.x).toBeGreaterThan(14);
    expect(buff(l.a, 'sc_schattenwechsel')).toBe(1);
    const res = l.pl.resource;
    castRaw(l, Slot.Skill1, 0.02);
    expect(l.a.x).toBeCloseTo(8, 1);
    expect(l.pl.resource).toBeGreaterThanOrEqual(res);
    expect(l.pl.slots[Slot.Skill1].cd).toBeGreaterThan(5);
    l.a.x = 12;
    castRaw(l, Slot.Skill1, 0.3);
    expect(l.a.x).toBeCloseTo(12, 0);
  });
  it('recall marks expire and ignore an accidental double tap', () => {
    const l = lab({ talents: { sct_schattenwechsel: 1 } });
    foe(l, 15, 5);
    cast(l, Slot.Skill1, 0.1);
    castRaw(l, Slot.Skill1, 0.05);
    expect(l.a.x).toBeGreaterThan(14);
    stepSec(l.sim, 4);
    castRaw(l, Slot.Skill1, 0.1);
    expect(l.a.x).toBeGreaterThan(14);
  });
});

describe('Sprengbolzen variants', () => {
  it('Streubolzen: three bolts in a fan, 45 % less each', () => {
    const l = lab({ talents: { scm_streubolzen: 1 } });
    cast(l, Slot.Skill2, 0.25);
    expect(l.w.projectiles.filter((p) => p.active)).toHaveLength(3);
    expect(l.pl.slots[Slot.Skill2].ab!.params.coeff).toBeCloseTo(0.825, 5);
  });
  it('sticky: slows the carrier, follows it, detonates after 1.5 s with 60 % more damage', () => {
    const l = lab({ talents: { scm_haftladung: 1 } });
    const e = foe(l, 13, 5);
    cast(l, Slot.Skill2, 0.7);
    expect(lost(e)).toBeCloseTo(60, 0);
    expect(has(e, 'slow')).toBe(true);
    e.x = 16;
    e.y = 8;
    const n = foe(l, 16, 11);
    stepSec(l.sim, 1.6);
    expect(lost(e)).toBeCloseTo(60 + 240, 0);
    expect(lost(n)).toBeCloseTo(240, 0);
  });
  it('sticky: goes off at once when the carrier dies', () => {
    const l = lab({ talents: { scm_haftladung: 1 } });
    const e = foe(l, 13, 5, 500);
    const n = foe(l, 13, 7);
    cast(l, Slot.Skill2, 0.7);
    dealDamage(l.w, null, e, 1e5, 0, 0, null, null);
    stepSec(l.sim, 0.15);
    expect(lost(n)).toBeCloseTo(240, 0);
  });
  it('Kettenreaktion refunds half the cooldown for three different targets, not for two', () => {
    const l = lab({ talents: { scm_kettenreaktion: 1 } });
    foe(l, 13, 5);
    foe(l, 13, 6);
    cast(l, Slot.Skill2, 0.8);
    expect(l.pl.slots[Slot.Skill2].cd).toBeGreaterThan(5);
    foe(l, 13, 4);
    cast(l, Slot.Skill2, 0.8);
    expect(l.pl.slots[Slot.Skill2].cd).toBeLessThan(3);
  });
});

describe('Schattenfalle variants', () => {
  it('vortex: drags everyone within 5 m to the centre, then damages and roots them', () => {
    const l = lab({ talents: { scm_sogfalle: 1 } });
    cast(l, Slot.Skill3, 1, 6, 1);
    const far = foe(l, 18, 6);
    far.kbFactor = 1;
    foe(l, 14, 6);
    stepSec(l.sim, 0.4);
    expect(Math.hypot(far.x - 14, far.y - 6)).toBeLessThan(1.6);
    expect(lost(far)).toBeCloseTo(120, 0);
    expect(has(far, 'root')).toBe(true);
    expect(vfx(drain(l.sim))).toContain('nova_shadow_pull');
  });
  it('poison: poison damage and stacks, no root, leaves a poison cloud; the armed trap stays a shadow_trap', () => {
    const l = lab({ talents: { scm_giftfalle: 1 } });
    cast(l, Slot.Skill3, 1, 6, 0);
    expect(zones(l.w, 'sc_giftfalle')[0]!.tags).toContain('shadow_trap');
    const e = foe(l, 14, 5);
    drain(l.sim);
    stepN(l.sim, 2);
    expect(hitsOn(drain(l.sim), e)[0]!.dtype).toBe('poison');
    expect(statusStacks(e, 'poison')).toBeGreaterThanOrEqual(3);
    expect(has(e, 'root')).toBe(false);
    const [z] = zones(l.w, 'sc_giftwolke');
    expect(z!.tags).toContain('poison_cloud');
    expect(z!.dur).toBeCloseTo(4, 1);
  });
  it('Fallensteller: a third trap', () => {
    const l = lab({ talents: { sct_fallensteller: 3 } });
    for (let i = 0; i < 4; i++) cast(l, Slot.Skill3, 0.5, -3, i * 2);
    expect(zones(l.w, 'sc_schattenfalle')).toHaveLength(3);
  });
});

describe('Doppelgänger variants', () => {
  it('volatile: explodes by itself after 2.5 s, 60 % stronger', () => {
    const l = lab({ skills: TRICK, talents: { sct_sprengkopie: 1 } });
    const e = foe(l, 9, 7.2);
    cast(l, Slot.Skill1, 2.4);
    const before = lost(e);
    stepSec(l.sim, 0.4);
    expect(lost(e) - before).toBeCloseTo(180 * 1.6, 0);
    expect(vfx(drain(l.sim))).toContain('explosion_shadow_big');
  });
  it('mirror: no taunt, repeats basic attacks at 35 % without feeding the owner', () => {
    const l = lab({ skills: TRICK, talents: { sct_spiegelbild: 1 } });
    cast(l, Slot.Skill1, 0.3);
    const [d] = summons(l.w, DECOY);
    l.a.x = 20;
    const mine = foe(l, 21.4, 5);
    const its = foe(l, d!.x + 1.6, d!.y);
    expect(its.ai!.targetId).not.toBe(d!.id);
    l.pl.resource = 0;
    castRaw(l, Slot.Basic, 0.2);
    expect(lost(mine)).toBeGreaterThan(0);
    expect(lost(its)).toBeCloseTo(50 * 0.35, 0);
  });
  it('mirror works for the crossbow, explosive bolts included', () => {
    const l = lab({ skills: TRICK, weapon: 'armbrust', talents: { sct_spiegelbild: 1 } });
    cast(l, Slot.Skill1, 0.3);
    const [d] = summons(l.w, DECOY);
    const its = foe(l, d!.x - 4, d!.y);
    foe(l, 14, 5);
    const seen: number[] = [];
    for (let i = 0; i < 4; i++) {
      castRaw(l, Slot.Basic, 0.8);
      seen.push(Math.round(lost(its)));
    }
    expect(seen).toEqual([33, 67, 100, 145]);
  });
  it('bulwark: sturdier, weakens attackers, does not explode', () => {
    const l = lab({ skills: TRICK, talents: { sct_lockvogel: 1 } });
    const e = foe(l, 9, 6);
    cast(l, Slot.Skill1, 0.3);
    const [d] = summons(l.w, DECOY);
    expect(d!.maxHp).toBeCloseTo(l.a.maxHp * 1.25, 0);
    dealDamage(l.w, e, d!, 5, 0, 0, null, null);
    expect(has(e, 'weaken')).toBe(true);
    drain(l.sim);
    dealDamage(l.w, e, d!, 1e6, 0, 0, null, null);
    expect(d!.alive).toBe(false);
    expect(vfx(drain(l.sim))).not.toContain('explosion_shadow');
  });
  it('Herr der Masken: two decoys, stronger blasts, own attacks 10 % weaker', () => {
    const l = lab({ skills: TRICK, talents: { sct_herr_der_masken: 1 } });
    cast(l, Slot.Skill1, 0.3);
    cast(l, Slot.Skill1, 0.3);
    expect(summons(l.w, DECOY)).toHaveLength(2);
    const e = foe(l, 9.4, 5);
    l.a.statusMask && stepSec(l.sim, 1.5); // let the stealth run out
    const before = lost(e);
    drain(l.sim);
    castRaw(l, Slot.Basic, 0.2);
    expect(hitsOn(drain(l.sim), e).map((h) => Math.round(h.amount))).toContain(45); // 50 × 0.9
    expect(lost(e)).toBeGreaterThan(before);
    stepSec(l.sim, 6);
    expect(hitsOn(drain(l.sim), e).map((h) => Math.round(h.amount))).toContain(270); // 180 × 1.5
  });
});

describe('Todeszeichen variants', () => {
  const skills = ['sc_todeszeichen', 'sc_hinrichtung', 'sc_schattenschritt'] as [string, string, string];
  it('Zeichen des Todes kills below 12 %, but no bosses', () => {
    const l = lab({ skills, talents: { sca_zeichen_des_todes: 1 } });
    const e = foe(l, 9.4, 5, 10000);
    cast(l, Slot.Skill1, 0.3);
    castRaw(l, Slot.Basic, 0.25);
    expect(e.alive).toBe(true);
    e.hp = 1200;
    castRaw(l, Slot.Basic, 0.25);
    expect(e.alive).toBe(false);
    expect(l.pl.kills).toBe(1);
    const b = foe(l, 9.4, 5, 10000, undefined, 't_sc_boss');
    cast(l, Slot.Skill1, 0.3);
    b.hp = 900;
    castRaw(l, Slot.Basic, 0.25);
    expect(b.alive).toBe(true);
  });
  it('Zeichen der Beute also stores 15 % of the partner damage', () => {
    const l = lab({ skills, talents: { sca_zeichen_der_beute: 1 }, partner: { classId: 'vernichter' } });
    const e = foe(l, 12, 5);
    cast(l, Slot.Skill1, 0.3);
    dealDamage(l.w, l.pa, e, 1000, 0, 0, null, null);
    const dealt = lost(e);
    stepSec(l.sim, 6.2);
    expect(lost(e) - dealt).toBeCloseTo(Math.min(600, dealt * 0.15), 0);
  });
});

describe('numeric upgrades of the ambush', () => {
  it('Hinterhältig, Lauern and Klinge der Geduld add up on the ambush only', () => {
    const l = lab({ talents: { scc_hinterhaeltig: 3, sca_lauern: 3, sca_klinge_der_geduld: 1 } });
    const e = foe(l, 9.4, 5);
    castRaw(l, Slot.Basic, 0.24);
    expect(lost(e)).toBeCloseTo(37.5, 0);
    cast(l, Slot.Dash, 4.2, 0.1, 0); // window 3 + 1.5 s
    expect(buff(l.a, 'sc_hinterhalt')).toBe(1);
    l.a.x = 8;
    l.a.y = 5;
    const before = lost(e);
    l.pl.slots[Slot.Skill1].cd = 5;
    l.pl.slots[Slot.Skill1].charges = 0;
    castRaw(l, Slot.Basic, 0.2);
    expect(lost(e) - before).toBeCloseTo(37.5 * 1.5 * 1.98, 0);
    expect(l.pl.slots[Slot.Skill1].cd).toBeLessThan(4);
  });
  it('Scharfschütze: every third bolt explodes', () => {
    const l = lab({ weapon: 'armbrust', talents: { scc_stil_armbrust: 1 } });
    const e = foe(l, 13, 5);
    for (let i = 0; i < 3; i++) castRaw(l, Slot.Basic, 0.8);
    expect(lost(e)).toBeCloseTo(95 * 2 + 130, 0);
  });
  it('a storm eaten by a synergy gathers again', () => {
    const l = lab({ skills: ['sc_giftklingen', 'sc_giftwolke', 'sc_sprengbolzen'], ult: 'sc_seuchensturm' });
    cast(l, Slot.Ultimate, 1);
    const [z] = zones(l.w, 'sc_seuchensturm');
    z!.active = false;
    stepSec(l.sim, 0.2);
    const [again] = zones(l.w, 'sc_seuchensturm');
    expect(again!.life).toBeGreaterThan(6);
    expect(again!.life).toBeLessThan(7.5);
    stepSec(l.sim, 7.5);
    expect(zones(l.w, 'sc_seuchensturm')).toHaveLength(0);
  });
  it('stealth of the caster survives own procs and clouds', () => {
    const l = lab({ skills: ['sc_giftklingen', 'sc_giftwolke', 'sc_sprengbolzen'] });
    foe(l, 13, 5);
    cast(l, Slot.Skill2, 0.9);
    applyStatusId(l.w, l.a, 'stealth', 1, 5, l.a);
    stepSec(l.sim, 2);
    expect(has(l.a, 'stealth')).toBe(true);
    expect(l.a.stats[S.critChance]).toBe(0);
  });
});
