/** Arkanistin: behaviour of the three specialisation trees — flags, scripts, triggers and ability variants. */
import { describe, expect, it } from 'vitest';
import { applyStatusId, hasStatus, statusStacks } from '../../../../../src/sim/combat/status';
import { killActor } from '../../../../../src/sim/combat/damage';
import { S } from '../../../../../src/sim/core/stats';
import { Slot, buff, cast, castRaw, drain, enemyHit, lab, lost, place, rebase, settle, steam, stepN, stepSec, target, vfx } from './kit';

const FEUER: [string, string, string] = ['ar_feuerball', 'ar_meteor', 'ar_flammenwand'];
const FROST: [string, string, string] = ['ar_eislanze', 'ar_blizzard', 'ar_frostnova'];
const ARKAN: [string, string, string] = ['ar_arkaner_strahl', 'ar_magische_barriere', 'ar_dimensionsriss'];

describe('Feuer', () => {
  it('Komet and Sternschnuppen reshape Meteor', () => {
    const k = lab({ talents: { arf_meteor_komet: 1 }, skills: FEUER });
    const e = target(k.w, 11, 9, 'core_dummy');
    const rim = target(k.w, 11, 13.9, 'core_dummy');
    cast(k, Slot.Skill2, 1.8);
    expect(lost(e)).toBe(0);
    stepSec(k.sim, 0.3);
    expect(lost(e)).toBeGreaterThanOrEqual(450);
    expect(lost(rim)).toBeGreaterThanOrEqual(450);
    const s = lab({ talents: { arf_meteor_schauer: 1 }, skills: FEUER });
    target(s.w, 11, 9, 'core_dummy');
    castRaw(s, Slot.Skill2, 0.7);
    castRaw(s, Slot.Skill2, 0.7);
    expect(s.pl.slots[Slot.Skill2].charges).toBe(0);
    expect(s.pl.slots[Slot.Skill2].cdMax).toBeCloseTo(9);
  });
  it('Feuerring: closed ring around the caster — the band burns and slows, the inside is safe for enemies', () => {
    const l = lab({ talents: { arf_wand_feuerring: 1 }, skills: FEUER });
    const inside = target(l.w, 7.4, 9, 'core_husk');
    const band = target(l.w, 9.5, 9, 'core_husk');
    const outside = target(l.w, 11.2, 9, 'core_husk');
    for (const e of [inside, band, outside]) {
      rebase(e, S.maxHp, 1e6);
      e.hp = e.maxHp;
    }
    cast(l, Slot.Skill3, 0.3, 6, 0); // the aim point is ignored
    const z = l.w.zones[0]!;
    expect([z.def.id, z.def.shape, z.attachId]).toEqual(['ar_flammenwand_ring', 'ring', 0]);
    expect([z.x, z.y]).toEqual([6, 9]);
    expect(z.radius - z.width).toBeCloseTo(1.4);
    expect(z.dur).toBeCloseTo(8);
    place(l.sim, 0, 3, 14);
    stepSec(l.sim, 2);
    expect(z.x).toBe(6); // stays where it was cast
    expect(lost(band)).toBeGreaterThanOrEqual(4 * 28);
    expect(hasStatus(band, 'slow')).toBe(true);
    expect([lost(inside), lost(outside)]).toEqual([0, 0]);
  });
  it('Flammenschneise: longer, hotter, shorter lived', () => {
    const l = lab({ talents: { arf_wand_schneise: 1 }, skills: FEUER });
    cast(l, Slot.Skill3, 0.3, 5, 0);
    expect(l.w.zones[0]).toMatchObject({ radius: 6, dur: 4 });
    expect(l.w.zones[0]!.amount).toBeCloseTo(39.2);
  });
  it('Sengende Hitze ignites, Brandmal marks burning enemies for everybody', () => {
    const l = lab({ talents: { arf_sengende_hitze: 1, arf_brandmal: 1 }, skills: FEUER });
    const e = target(l.w, 10, 9, 'core_dummy');
    let burns = 0;
    for (let i = 0; i < 40; i++) {
      cast(l, Slot.Skill1, 0.7);
      if (hasStatus(e, 'burn')) burns++;
      applyStatusId(l.w, e, 'burn', 1, 0.01, l.a);
      stepN(l.sim, 2);
    }
    expect(burns).toBeGreaterThan(3);
    expect(burns).toBeLessThan(25);
    applyStatusId(l.w, e, 'burn', 1, 0, l.a);
    expect(buff(e, 'arf_brandmal')).toBe(1);
    stepN(l.sim, 1);
    expect(e.statMul[S.damageTaken]).toBeCloseTo(1.08);
  });
  it('Lauffeuer (ar_burn_spread): the burn of a dying enemy jumps with its stacks, only from own burns', () => {
    const l = lab({ talents: { arf_lauffeuer: 1 }, skills: FEUER });
    const victim = target(l.w, 12, 9, 'core_husk');
    const near = target(l.w, 14, 9, 'core_dummy');
    const far = target(l.w, 18, 9, 'core_dummy');
    applyStatusId(l.w, victim, 'burn', 3, 0, l.a);
    killActor(l.w, victim, null); // whoever lands the killing blow
    stepSec(l.sim, 0.2);
    expect(statusStacks(near, 'burn')).toBe(3);
    expect(near.st[0]!.srcPlayer === 0 || hasStatus(near, 'burn')).toBe(true);
    expect(hasStatus(far, 'burn')).toBe(false);
    expect(vfx(drain(l.sim))).toContain('burst_fire_small');
    // a burn nobody of the players applied does not spread
    const l2 = lab({ talents: { arf_lauffeuer: 1 }, skills: FEUER });
    const v2 = target(l2.w, 12, 9, 'core_husk');
    const n2 = target(l2.w, 14, 9, 'core_dummy');
    applyStatusId(l2.w, v2, 'burn', 3, 0, null);
    killActor(l2.w, v2, null);
    stepSec(l2.sim, 0.2);
    expect(hasStatus(n2, 'burn')).toBe(false);
  });
  it('Lauffeuer chains through a burning swarm', () => {
    const l = lab({ talents: { arf_lauffeuer: 1 }, skills: FEUER });
    const row = [10, 13, 16, 19].map((x) => target(l.w, x, 9, 'core_husk'));
    for (const e of row) e.hp = 5;
    applyStatusId(l.w, row[0]!, 'burn', 2, 0, l.a);
    stepSec(l.sim, 4);
    expect(row.map((e) => e.alive)).toEqual([false, false, false, false]);
    expect(l.pl.kills).toBe(4);
  });
  it('Weißglut (ar_burn_detonate): critical fire hits turn burn stacks into an explosion', () => {
    const l = lab({ talents: { arf_pfad_weissglut: 1 }, skills: FEUER });
    rebase(l.a, S.critChance, 1);
    const e = target(l.w, 10, 9, 'core_dummy');
    const side = target(l.w, 10, 12, 'core_dummy'); // beyond the fireball blast + body, inside 2.5 m + body
    applyStatusId(l.w, e, 'burn', 4, 20, l.a);
    cast(l, Slot.Skill1, 0.7);
    expect(hasStatus(e, 'burn')).toBe(false);
    expect(lost(side)).toBeCloseTo(4 * 30 * 1.03, 0); // no crit
    expect(vfx(drain(l.sim))).toContain('explosion_fire_small');
    const before = lost(side);
    cast(l, Slot.Skill1, 0.7); // nothing left to detonate
    expect(lost(side)).toBeCloseTo(before);
  });
  it('Flächenbrand leaves fields but fields do not breed without limit', () => {
    const l = lab({ talents: { arf_pfad_flaechenbrand: 1 }, skills: FEUER });
    for (let i = 0; i < 8; i++) target(l.w, 11 + (i % 4) * 0.6, 8 + Math.floor(i / 4), 'core_dummy');
    cast(l, Slot.Skill2, 2);
    let peak = 0;
    for (let i = 0; i < 20; i++) {
      stepSec(l.sim, 1);
      peak = Math.max(peak, l.w.zones.length);
    }
    expect(peak).toBeGreaterThanOrEqual(1);
    expect(peak).toBeLessThanOrEqual(4);
  });
  it('Kettenreaktion: a reaction leaves a fire field and charges the ultimate', () => {
    const l = lab({ talents: { arf_kettenreaktion: 1 }, skills: FEUER });
    steam(l, 16, 9);
    stepSec(l.sim, 0.35);
    expect(l.w.zones.map((z) => [z.def.id, z.x])).toEqual([['fire_field', 16]]);
    expect(l.pl.ultCharge).toBeGreaterThanOrEqual(6);
  });
  it('Höllenregen adds meteors; Weltenbrand turns every spell into fire at the price of taking more damage', () => {
    const l = lab({ talents: { arf_hoellenregen: 3, arf_weltenbrand: 1, arf_sengende_hitze: 1 }, skills: ['ar_feuerball', 'ar_frostnova', 'ar_arkaner_strahl'] });
    const e = target(l.w, 9, 9, 'core_dummy');
    cast(l, Slot.Ultimate, 6);
    expect(vfx(drain(l.sim)).filter((f) => f === 'explosion_fire_big')).toHaveLength(11);
    drain(l.sim);
    cast(l, Slot.Skill2, 0.4);
    const types = new Set<string>();
    for (const x of drain(l.sim)) if (x.t === 'damage' && x.target === e.id && !x.dot) types.add(x.dtype);
    expect([...types]).toEqual(['fire']);
    expect(l.a.statMul[S.damageTaken]).toBeCloseTo(1.15);
  });
});

describe('Frost', () => {
  it('Raureif: every third basic hit chills', () => {
    const l = lab({ talents: { arfr_raureif: 1 }, weapon: 'magierstab' });
    const e = target(l.w, 9, 9, 'core_dummy');
    castRaw(l, Slot.Basic, 0.6);
    castRaw(l, Slot.Basic, 0.6);
    expect(hasStatus(e, 'chill')).toBe(false);
    castRaw(l, Slot.Basic, 0.6);
    expect(statusStacks(e, 'chill')).toBe(1);
  });
  it('Splitterfächer: three weaker lances', () => {
    const l = lab({ talents: { arfr_lanze_faecher: 1 }, skills: FROST });
    const e = target(l.w, 12, 9, 'core_dummy');
    cast(l, Slot.Skill1, 0.25);
    expect(l.w.projectiles).toHaveLength(3);
    stepSec(l.sim, 0.6);
    expect(lost(e)).toBeCloseTo(160 * 0.55 * 1.03, 0);
  });
  it('Gletscherspeer + Ewiger Winter + Eisige Adern: freeze, vulnerability, lance ready again', () => {
    const l = lab({ talents: { arfr_lanze_gletscher: 1, arfr_pfad_winter: 1, arfr_eisige_adern: 1 }, skills: FROST });
    rebase(l.a, S.resourceRegen, 0);
    const e = target(l.w, 10, 9, 'core_dummy');
    castRaw(l, Slot.Skill1, 0.6);
    expect(hasStatus(e, 'freeze')).toBe(true);
    expect(hasStatus(e, 'vulnerable')).toBe(true);
    expect(l.pl.slots[Slot.Skill1].charges).toBe(1);
    expect(l.pl.resource).toBeCloseTo(100 - 25 + 8);
    // frozen again only after the immunity: the second lance goes on cooldown
    castRaw(l, Slot.Skill1, 0.6);
    expect(l.pl.slots[Slot.Skill1].charges).toBe(0);
  });
  it('Zersplittern: skill hits on frozen enemies burst and chill the neighbours', () => {
    const l = lab({ talents: { arfr_zersplittern: 1 }, skills: FROST });
    const e = target(l.w, 10, 9, 'core_dummy');
    const side = target(l.w, 10, 12, 'core_dummy');
    applyStatusId(l.w, e, 'freeze', 1, 0, l.a);
    cast(l, Slot.Skill1, 0.6);
    expect(lost(side)).toBeCloseTo(120 * 1.03, 0);
    expect(statusStacks(side, 'chill')).toBe(2);
  });
  it('Splitterfrost: critical frost hits splinter', () => {
    const l = lab({ talents: { arfr_pfad_splitterfrost: 1 }, skills: FROST });
    rebase(l.a, S.critChance, 1);
    target(l.w, 10, 9, 'core_dummy');
    const side = target(l.w, 10, 11.8, 'core_dummy');
    cast(l, Slot.Skill1, 0.6);
    expect(lost(side)).toBeCloseTo(70 * 1.03, 0);
  });
  it('Kälteschock: a reaction chills around it and gives mana', () => {
    const l = lab({ talents: { arfr_kaelteschock: 1 }, skills: FROST });
    rebase(l.a, S.resourceRegen, 0);
    l.pl.resource = 10;
    const e = target(l.w, 18.5, 9, 'core_dummy');
    steam(l, 15, 9);
    stepSec(l.sim, 0.3);
    expect(statusStacks(e, 'chill')).toBeGreaterThanOrEqual(3);
    expect(l.pl.resource).toBeCloseTo(22);
  });
  it('Eisblock: below 30 % hp invulnerable, healed, chills attackers', () => {
    const l = lab({ talents: { arfr_eisblock: 1 }, skills: FROST });
    const e = target(l.w, 8, 9, 'core_dummy');
    l.a.hp = l.a.maxHp * 0.32;
    enemyHit(l, l.a.maxHp * 0.1, e);
    const hp = l.a.hp;
    expect(hp).toBeGreaterThan(l.a.maxHp * 0.4);
    expect(enemyHit(l, 500, e)).toBe(0);
    expect(l.a.hp).toBe(hp);
    expect(statusStacks(e, 'chill')).toBe(3);
    stepSec(l.sim, 2.7);
    expect(enemyHit(l, 10, e)).toBeGreaterThan(0);
  });
  it('Auge des Sturms (follow): the blizzard starts on the caster and follows her, even through a blink', () => {
    const l = lab({ talents: { arfr_auge_des_sturms: 1 }, skills: FROST });
    expect(l.pl.slots[Slot.Dash].maxCharges).toBe(1);
    const e = target(l.w, 20, 9, 'core_dummy');
    cast(l, Slot.Skill2, 0.5, 8, 0);
    const z = l.w.zones[0]!;
    expect([z.x, z.y, z.attachId]).toEqual([6, 9, l.a.id]);
    expect(z.dur).toBeCloseTo(9);
    expect(lost(e)).toBe(0);
    castRaw(l, Slot.Dash, 0.1, 1, 0);
    expect(z.x).toBeCloseTo(l.a.x);
    place(l.sim, 0, 17, 9);
    stepSec(l.sim, 1);
    expect(lost(e)).toBeGreaterThanOrEqual(40);
    // a downed caster leaves the storm behind
    l.w.rules.downed = 'coop';
    l.a.downed = true;
    stepSec(l.sim, 0.6);
    expect(z.active).toBe(true);
    expect(z.attachId).toBe(0);
  });
  it('without the flag the blizzard stays at the aim point', () => {
    const l = lab({ skills: FROST });
    cast(l, Slot.Skill2, 0.5, 6, 0);
    expect([l.w.zones[0]!.x, l.w.zones[0]!.attachId]).toEqual([12, 0]);
  });
});

describe('Arkan', () => {
  it('Arkane Geschosse: every third cast fires three homing missiles that find a flanking target', () => {
    const l = lab({ talents: { ara_arkane_geschosse: 1 } });
    const e = target(l.w, 9.5, 13.5, 'core_dummy'); // outside the nova, beside the caster
    for (let i = 0; i < 2; i++) cast(l, Slot.Skill2, 0.4);
    expect(l.w.projectiles).toHaveLength(0);
    cast(l, Slot.Skill2, 0.2);
    expect(l.w.projectiles.map((p) => p.def.id)).toEqual(['ar_arkangeschoss', 'ar_arkangeschoss', 'ar_arkangeschoss']);
    const b = lost(e);
    stepSec(l.sim, 1);
    expect(lost(e) - b).toBeCloseTo(3 * 50 * 1.09, -1);
  });
  it('Prismenschild: two barriers, half the shield; Beschleunigungsfeld: haste', () => {
    const p = lab({ talents: { ara_barriere_prisma: 1 }, skills: ARKAN });
    cast(p, Slot.Skill2, 0.2);
    expect(statusStacks(p.a, 'barrier')).toBe(2);
    expect(p.a.shield).toBeCloseTo(p.a.maxHp * 0.125, 0);
    const t = lab({ talents: { ara_barriere_tempo: 1 }, skills: ARKAN });
    cast(t, Slot.Skill2, 0.2);
    expect(hasStatus(t.a, 'haste')).toBe(true);
    expect(t.pl.slots[Slot.Skill2].cdMax).toBeCloseTo(22);
  });
  it('Destabilisieren: the beam strips resistances up to five stacks', () => {
    const l = lab({ talents: { ara_destabilisieren: 1 }, skills: ARKAN });
    const e = target(l.w, 10, 9, 'core_dummy');
    cast(l, Slot.Skill1, 2.2);
    expect(buff(e, 'ara_destabilisiert')).toBe(5);
    expect(e.stats[S.res_arcane]).toBeCloseTo(-0.15);
  });
  it('Raumkrümmer stuns on collapse only; Kollaps comes earlier and hits harder', () => {
    const r = lab({ talents: { ara_pfad_raumkruemmer: 1 }, skills: ARKAN });
    const e = target(r.w, 11, 9, 'core_dummy');
    cast(r, Slot.Skill3, 3.9, 5, 0);
    expect(hasStatus(e, 'stun')).toBe(false);
    stepSec(r.sim, 0.6);
    expect(hasStatus(e, 'stun')).toBe(true);
    const k = lab({ talents: { ara_pfad_kollaps: 1 }, skills: ARKAN });
    const f = target(k.w, 11, 9, 'core_dummy');
    cast(k, Slot.Skill3, 1.95, 5, 0);
    expect(lost(f)).toBeGreaterThanOrEqual(375);
    expect(k.pl.slots[Slot.Skill3].cdMax).toBeCloseTo(12);
  });
  it('Zeitschleife: absorbed hits shorten cooldowns and give mana', () => {
    const l = lab({ talents: { ara_zeitschleife: 1 }, skills: ARKAN });
    rebase(l.a, S.resourceRegen, 0);
    cast(l, Slot.Skill2, 0.3);
    l.pl.resource = 10;
    const cd = l.pl.slots[Slot.Skill2].cd;
    enemyHit(l, 5); // the barrier stack
    expect(l.pl.slots[Slot.Skill2].cd).toBeCloseTo(cd - 2);
    expect(l.pl.resource).toBeCloseTo(16);
    stepSec(l.sim, 1.1);
    enemyHit(l, 5); // swallowed by the shield
    expect(l.pl.resource).toBeCloseTo(22);
  });
  it('Resonanzsalve, Sternenregen: volleys on reactions and ultimates', () => {
    const l = lab({ talents: { ara_resonanzsalve: 1, ara_sternenregen: 1 }, ult: 'ar_absoluter_nullpunkt' });
    target(l.w, 14, 9, 'core_dummy');
    l.w.soulEnergy = 0;
    steam(l, 18, 14);
    stepSec(l.sim, 0.3);
    expect(l.w.projectiles).toHaveLength(5);
    expect(l.w.soulEnergy).toBeGreaterThan(4);
    settle(l, 2);
    cast(l, Slot.Ultimate, 0.45);
    expect(l.w.projectiles).toHaveLength(10);
  });
  it('Astralleib: every cast shields 6 % of the (reduced) maximum hp', () => {
    const base = lab().a.maxHp;
    const l = lab({ talents: { ara_astralleib: 1 } });
    expect(l.a.maxHp).toBeCloseTo(base * 0.75, 0);
    cast(l, Slot.Skill2, 0.3);
    expect(l.a.shield).toBeCloseTo(l.a.maxHp * 0.06, 0);
  });
});
