/** Every behaviour flag, param hook, bundle flag, effect script and synergy hook of the Druidin trees. */
import { describe, expect, it } from 'vitest';
import { dealDamage, healActor, killActor } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { applyStatusId, hasStatus, refreshStats, statusStacks } from '../../../../../src/sim/combat/status';
import { DTYPE_INDEX, S } from '../../../../../src/sim/core/stats';
import { synergyOnAbilityAt } from '../../../../../src/sim/coop/synergy';
import { Btn, Slot, bag, buff, cast, drain, foe, healsOn, hitsBy, hitsOn, lab, lost, minions, rebase, setInput, stepN, stepSec, synergies, vfx, zones, type Lab } from './kit';

const PARTNER = { classId: 'vernichter' as const };
const NATUR: [string, string, string] = ['dr_wurzelgefaengnis', 'dr_sturmboee', 'dr_dornenwuchs'];
const BESTIEN: [string, string, string] = ['dr_bestienruf', 'dr_naturgeist', 'dr_jagdbefehl'];
const HEILUNG: [string, string, string] = ['dr_lebensbluete', 'dr_rindenhaut', 'dr_heilkreis'];
/** Fill the class passive: both cycle buffs at five stacks. */
function harmony(l: Lab): void {
  for (let i = 0; i < 6; i++) {
    healActor(l.w, l.a, l.a, 1);
    dealDamage(l.w, l.a, foe(l, 20, 12), 1, DTYPE_INDEX.nature, HF.Skill, 'dr_dornenwuchs', ['spell']);
    stepSec(l.sim, 1.05);
  }
}

describe('Heilkreis variants', () => {
  it('Wandernder Hain follows the druid with a smaller radius', () => {
    const l = lab({ talents: { drm_hk_tiefe_wurzeln: 1, drm_hk_wanderhain: 1 } });
    cast(l, Slot.Skill1, 0.4);
    const z = zones(l, 'dr_heilkreis_wanderhain')[0]!;
    expect(z.radius).toBeCloseTo(4.5 * 1.08 * 0.75, 2);
    l.a.x = 15;
    stepN(l.sim, 2);
    expect(z.x).toBeCloseTo(15, 1);
  });
  it('Dornenring hurts and slows enemies, heals 20 % less', () => {
    const l = lab({ talents: { drm_hk_tiefe_wurzeln: 1, drm_hk_dornenring: 1 } });
    const e = foe(l, 10, 5);
    l.a.hp = 10;
    cast(l, Slot.Skill1, 0.5);
    const ev = drain(l.sim);
    expect(hitsOn(ev, e)[0]!.amount).toBeCloseTo(22, 0);
    expect(hasStatus(e, 'slow')).toBe(true);
    expect(healsOn(ev, l.a)[0]!).toBeCloseTo((20 + l.a.maxHp * 0.012) * 0.8 * 1.03, 1); // + first Lebenstau
  });
  it('Blütenregen heals 60 % of a full circle at once, then stays 3.4 s', () => {
    const l = lab({ talents: { drm_hk_tiefe_wurzeln: 1, drm_hk_bluetenregen: 1 } });
    l.a.hp = 10;
    cast(l, Slot.Skill1, 0.25);
    const ev = drain(l.sim);
    expect(healsOn(ev, l.a)[0]!).toBeCloseTo(4.8 * (20 + l.a.maxHp * 0.012), 0);
    expect(vfx(ev)).toContain('burst_nature_bloom');
    expect(zones(l, 'dr_heilkreis_zone')[0]!.dur).toBeCloseTo(9 * 0.375, 1);
    expect(l.pl.slots[Slot.Skill1].cdMax).toBeCloseTo(11, 1);
  });
  it('Schützender Hain: 10 % less damage inside', () => {
    const l = lab({ talents: { drc_schuetzender_hain: 1 } });
    cast(l, Slot.Skill1, 0.5);
    refreshStats(l.a);
    expect(l.a.stats[S.damageTaken]).toBeCloseTo(-0.1, 3);
    l.a.x = 20;
    stepSec(l.sim, 1.7);
    expect(l.a.stats[S.damageTaken]).toBeCloseTo(0, 3);
  });
});

describe('Dornenwuchs variants', () => {
  it('Dornenranken: two poisoning turrets, at most three, no field', () => {
    const l = lab({ talents: { drm_dw_wucherung: 1, drm_dw_dornenranke: 1 } });
    const e = bag(l, 14, 5);
    cast(l, Slot.Skill2, 4);
    expect([minions(l, 'summon_dornenranke').length, zones(l, 'dr_dornenfeld').length]).toEqual([2, 0]);
    expect(hasStatus(e, 'poison')).toBe(true);
    cast(l, Slot.Skill2, 1);
    expect(minions(l, 'summon_dornenranke').length).toBe(3);
  });
  it('Dornenwall: stands across the aim, holds ground enemies, lets bosses and players through, bleeds', () => {
    const l = lab({ talents: { drm_dw_wucherung: 1, drm_dw_dornenwall: 1 } });
    cast(l, Slot.Skill2, 0.6, 6, 0);
    const z = zones(l, 'dr_dornenwall')[0]!;
    expect([z.radius, Math.abs(Math.sin(z.dir))]).toEqual([3.5, 1]);
    const e = foe(l, 17, 5);
    const boss = foe(l, 17, 6, 1e6, undefined, 't_dr_boss');
    for (let i = 0; i < 180; i++) {
      e.x -= 0.06; // both try to walk through
      boss.x -= 0.06;
      l.a.x += 0.03;
      l.sim.step();
    }
    expect(e.x).toBeGreaterThan(14.5);
    expect(statusStacks(e, 'bleed')).toBeGreaterThan(1);
    expect(boss.x).toBeLessThan(10);
    expect(l.a.x).toBeGreaterThan(13);
    stepSec(l.sim, 4);
    expect(l.w.delayed.length).toBe(0); // the guard ends with the wall
  });
  it('Giftsporen: poison cloud with the synergy tag; Blutdornen adds wounds', () => {
    const l = lab({ talents: { drm_dw_wucherung: 1, drm_dw_giftsporen: 1, drc_blutdornen: 1, drc_wilder_wuchs: 1 } });
    const e = bag(l, 14, 5);
    cast(l, Slot.Skill2, 0.5);
    expect([statusStacks(e, 'poison') >= 2, statusStacks(e, 'bleed')]).toEqual([true, 2]);
    drain(l.sim);
    stepSec(l.sim, 1);
    const tick = hitsOn(drain(l.sim), e)[0]!;
    expect([Math.round(tick.amount * 10), tick.dtype]).toEqual([112, 'poison']);
    expect(zones(l, 'dr_giftsporen')[0]!.tags).toContain('poison_cloud');
    expect(hasStatus(e, 'slow')).toBe(false);
  });
  it('Wucherung 3 gives a second charge, Stechende Ranken a longer slow', () => {
    const l = lab({ talents: { drm_dw_wucherung: 3, drc_stechende_ranken: 2, drc_wilder_wuchs: 1 } });
    const e = foe(l, 14, 5);
    cast(l, Slot.Skill2, 0.6);
    expect(l.pl.slots[Slot.Skill2].charges).toBe(1);
    expect(e.st[7]!.active || hasStatus(e, 'slow')).toBe(true);
    expect(hitsOn(drain(l.sim), e)[0]!.amount).toBeCloseTo(143, 0);
    stepSec(l.sim, 0.6);
    expect(hitsOn(drain(l.sim), e)[0]!.amount).toBeCloseTo(14 * 1.4, 0);
    expect(zones(l, 'dr_dornenfeld')[0]!.statuses?.[0]?.duration).toBeCloseTo(2.5);
  });
});

describe('Bestienruf variants and pack talents', () => {
  it('Wolfsrudel: two weaker, smaller wolves per call, four at once', () => {
    const l = lab({ talents: { drm_br_leitwolf: 1, drm_br_rudel: 1 }, skills: BESTIEN });
    for (let i = 0; i < 3; i++) cast(l, Slot.Skill1, 0.6);
    const wolves = minions(l, 'summon_wolf');
    expect(wolves.length).toBe(4);
    expect(wolves[0]!.scale).toBeCloseTo(0.85);
    expect(wolves[0]!.dmgCoeffMul).toBeCloseTo(0.7);
    expect(wolves[0]!.maxHp).toBeCloseTo(l.a.maxHp * 0.4 * 0.7, 0);
  });
  it('Höhlenbär: one tank that draws enemies and sweeps', () => {
    const l = lab({ talents: { drm_br_leitwolf: 1, drm_br_baer: 1 }, skills: BESTIEN });
    const e = bag(l, 12, 5);
    const f = bag(l, 12, 6.4);
    cast(l, Slot.Skill1, 3);
    cast(l, Slot.Skill1, 0.6);
    const bear = minions(l, 'summon_baer');
    expect(bear.length).toBe(1);
    expect(bear[0]!.taunt).toBeGreaterThan(1);
    stepSec(l.sim, 3);
    expect([hasStatus(e, 'weaken'), lost(e) > 0, lost(f) > 0]).toEqual([true, true, true]);
  });
  it('Rabenschwarm: three ravens shoot from a distance; the first feather carries the leap', () => {
    const l = lab({ talents: { drm_br_leitwolf: 1, drm_br_raben: 1 }, skills: BESTIEN });
    const e = bag(l, 14, 5);
    cast(l, Slot.Skill1, 1.2);
    const ravens = minions(l, 'summon_rabe');
    expect(ravens.length).toBe(3);
    const ev = drain(l.sim);
    expect(hitsBy(ev, ravens[0]!)[0]!.amount).toBeCloseTo(90 * 1.2, 0);
    stepSec(l.sim, 4);
    expect(hitsBy(drain(l.sim), ravens[0]!)[0]!.amount).toBeCloseTo(28, 0);
    expect(ravens.every((r) => r.flying && Math.hypot(r.x - e.x, r.y - e.y) > 3)).toBe(true);
  });
  it('Leitwolf 3: the howl gives might; Pfad des Rudels and Schwarmjagd raise cap and speed', () => {
    const l = lab({ talents: { drm_br_leitwolf: 3, drc_pfad_des_rudels: 1, drb_schwarm: 1 }, skills: BESTIEN, partner: PARTNER });
    for (let i = 0; i < 5; i++) cast(l, Slot.Skill1, 0.5);
    expect(minions(l, 'summon_wolf').length).toBe(4);
    expect([hasStatus(l.a, 'might'), hasStatus(l.pa!, 'might')]).toEqual([true, true]);
    expect([buff(l.a, 'drc_rudelruf'), buff(l.a, 'drb_schwarm')]).toEqual([1, 4]);
    // running buffs of the druid reach beasts that are already out
    const wolf = minions(l, 'summon_wolf')[0]!;
    stepN(l.sim, 2);
    expect(wolf.stats[S.weaponDamage]).toBeCloseTo(100 * (1 - 0.1 + 0.2), 0);
    // might counts once (their own), "own damage" penalties do not touch them
    expect(wolf.statAdd[S.power]).toBeCloseTo(l.a.statAdd[S.power]);
    expect(l.a.statAdd[S.dmgSkill]).toBeCloseTo(-0.06);
  });
  it('Alphatier: one beast less, bites splash', () => {
    const l = lab({ talents: { drb_alpha: 1 }, skills: BESTIEN });
    const e = bag(l, 12, 5);
    const f = bag(l, 12, 6.2);
    cast(l, Slot.Skill1, 0.5);
    cast(l, Slot.Skill1, 1);
    const wolves = minions(l, 'summon_wolf');
    expect(wolves.length).toBe(1);
    expect(wolves[0]!.scale).toBeCloseTo(1.2);
    expect([lost(e) > 0, lost(f) > 0]).toEqual([true, true]);
  });
  it('Geisterbund: the slain wolf fights on for 6 s, untouchable; Ruf der Gefallenen shortens the call', () => {
    const l = lab({ talents: { drb_geisterbund: 1, drb_ruf_der_gefallenen: 1 }, skills: BESTIEN });
    const e = bag(l, 11, 5);
    cast(l, Slot.Skill1, 1);
    const cd = l.pl.slots[Slot.Skill1].cd;
    l.pl.resource = 10;
    killActor(l.w, minions(l)[0]!, null);
    expect([cd - l.pl.slots[Slot.Skill1].cd > 3.9, l.pl.resource]).toEqual([true, 20]);
    const ghost = minions(l, 'summon_wolf')[0]!;
    expect([ghost.targetable, ghost.dmgCoeffMul]).toEqual([false, 0.5]);
    dealDamage(l.w, e, ghost, 1e6, 0, 0, null, null);
    expect(ghost.alive).toBe(true);
    drain(l.sim);
    stepSec(l.sim, 5);
    expect(hitsBy(drain(l.sim), ghost).length).toBeGreaterThan(2);
    stepSec(l.sim, 1.3);
    expect(minions(l).length).toBe(0);
  });
  it('Opferbund: a dying beast explodes and heals', () => {
    const l = lab({ talents: { drb_opferbund: 1 }, skills: BESTIEN });
    cast(l, Slot.Skill1, 0.6);
    const wolf = minions(l)[0]!;
    const e = bag(l, wolf.x + 1, wolf.y);
    l.a.hp = 10;
    killActor(l.w, wolf, null);
    expect(lost(e)).toBeCloseTo(120, 0);
    expect(l.a.hp).toBeCloseTo(10 + l.a.maxHp * 0.04, 0);
  });
  it('Eins mit dem Rudel: beasts carry 20 % of the damage, none without beasts', () => {
    const l = lab({ talents: { drb_eins_mit_dem_rudel: 1 }, skills: BESTIEN });
    rebase(l.a, S.armor, 0);
    const e = bag(l, 25, 12);
    dealDamage(l.w, e, l.a, 50, 0, 0, null, null);
    const alone = lost(l.a);
    l.a.hp = l.a.maxHp;
    cast(l, Slot.Skill1, 0.6);
    cast(l, Slot.Skill1, 0.6);
    const pack = minions(l);
    const hp = pack.map((m) => m.hp);
    dealDamage(l.w, e, l.a, 50, 0, 0, null, null);
    expect(lost(l.a)).toBeCloseTo(alone * 0.8, 1);
    expect(pack.map((m, i) => Math.round((hp[i]! - m.hp) * 10) / 10)).toEqual([5, 5].map((x) => Math.round(x * alone * 2) / 100));
  });
  it('Zwillingsgeist: a second, weaker spirit follows the partner; Meutenrausch and Reißzähne', () => {
    const l = lab({ talents: { drb_naturgeist: 1, drb_zwillingsgeist: 1, drb_meutenrausch: 1, drb_jagdbefehl: 1, drb_reisszaehne: 2 }, skills: BESTIEN, partner: PARTNER });
    l.pa!.x = 16;
    cast(l, Slot.Skill2, 2);
    const g = minions(l, 'summon_naturgeist');
    expect(g.length).toBe(2);
    expect(Math.min(...g.map((x) => Math.hypot(x.x - l.pa!.x, x.y - l.pa!.y)))).toBeLessThan(3);
    const e = foe(l, 12, 5, 1);
    dealDamage(l.w, l.a, e, 10, 0, 0, null, null);
    expect(buff(l.a, 'drb_meutenrausch')).toBe(1);
    expect(l.pl.slots[Slot.Skill3].ab!.params.minionLeapCoeff).toBeCloseTo(1.2);
  });
});

describe('dash trails', () => {
  it('Blütenspur heals allies on the dashed path, Dornenspur hurts and slows enemies there', () => {
    const h = lab({ talents: { drc_windlaeufer: 1, drc_bluetenspur: 1 }, partner: PARTNER });
    h.pa!.x = 11;
    h.pa!.y = 5;
    h.pa!.hp = 10;
    cast(h, Slot.Dash, 1.2, 1, 0);
    expect(healsOn(drain(h.sim), h.pa!)[0]!).toBeCloseTo(10, 0);
    expect(zones(h, 'dr_bluetenspur').length).toBe(1);
    const t = lab({ talents: { drc_windlaeufer: 1, drc_dornenspur: 1 } });
    const e = foe(t, 11, 5.4);
    const far = foe(t, 11, 8);
    cast(t, Slot.Dash, 1.2, 1, 0);
    const hits = hitsOn(drain(t.sim), e);
    expect(hits.length).toBe(3);
    expect(hits[0]!.amount).toBeCloseTo(20, 0);
    expect([hasStatus(e, 'slow'), lost(far)]).toEqual([true, 0]);
  });
});

describe('dr_natur talents', () => {
  it('Auge des Orkans 2 drags enemies to the centre; Pollensturm poisons', () => {
    const l = lab({ talents: { drn_sturmboee: 1, drn_orkanauge: 2, drn_pollensturm: 1 }, skills: NATUR });
    const e = foe(l, 12.5, 7.5);
    cast(l, Slot.Skill2, 0.3, 5, 0);
    const z = zones(l, 'dr_sturmboee_sog')[0]!;
    const d0 = Math.hypot(e.x - z.x, e.y - z.y);
    stepSec(l.sim, 1.5);
    expect(Math.hypot(e.x - z.x, e.y - z.y)).toBeLessThan(d0 - 1);
    expect(statusStacks(e, 'poison')).toBeGreaterThanOrEqual(1);
  });
  it('rooted victims: Saatbett grows thorns, Wandernde Wurzeln spreads, Eiserne Wurzeln makes vulnerable', () => {
    const l = lab({ talents: { drn_wurzelgefaengnis: 1, drn_saatbett: 1, drn_wandernde_wurzeln: 1, drn_dornen_im_fleisch: 1 }, skills: NATUR });
    const e = foe(l, 14, 5, 500);
    cast(l, Slot.Skill1, 0.6);
    const n = foe(l, 16, 5);
    expect(statusStacks(e, 'bleed')).toBe(2);
    dealDamage(l.w, l.a, e, 1e6, 0, 0, null, null);
    expect(e.alive).toBe(false);
    expect(hasStatus(n, 'root')).toBe(true);
    expect(zones(l, 'dr_dornenfeld').length).toBe(1);
    // not rooted: nothing happens
    const plain = foe(l, 24, 12, 10);
    dealDamage(l.w, l.a, plain, 1e6, 0, 0, null, null);
    expect(zones(l, 'dr_dornenfeld').length).toBe(1);
    const v = lab({ talents: { drn_wurzelgefaengnis: 1, drn_eiserne_wurzeln: 1 }, skills: NATUR });
    const t = foe(v, 14, 5);
    applyStatusId(v.w, t, 'root', 1, 2, v.a);
    dealDamage(v.w, v.a, t, 10, 0, HF.Skill, 'dr_sturmboee', ['spell']);
    expect(hasStatus(t, 'vulnerable')).toBe(true);
  });
  it('Herrin des Dickichts: longer, larger and faster zones, half basic damage; Uralter Hain', () => {
    const l = lab({ talents: { drn_herrin_des_dickichts: 1, drn_uralter_hain: 2 }, skills: NATUR });
    const e = bag(l, 13, 5);
    cast(l, Slot.Skill3, 0.6);
    const z = zones(l, 'dr_dornenfeld')[0]!;
    expect([z.dur, z.radius, z.tickInterval].map((x) => Math.round(x * 100) / 100)).toEqual([6.5, 3.84, 0.43]);
    l.pl.slots[Slot.Basic].cd = 0;
    drain(l.sim);
    z.active = false;
    setInput(l.sim, 0, 0, 0, Btn.Attack);
    stepSec(l.sim, 0.6);
    expect(Math.abs(hitsOn(drain(l.sim), e)[0]!.amount - 31.5)).toBeLessThan(0.6);
    setInput(l.sim, 0);
    cast(l, Slot.Ultimate, 1);
    expect(zones(l, 'dr_urwald')[0]!.n1).toBe(5);
  });
});

describe('dr_heilung talents', () => {
  it('Doppelblüte plants a second blossom, Dornenblüte strikes back', () => {
    const l = lab({ talents: { drh_lebensbluete: 1, drh_doppelbluete: 1, drh_dornenbluete: 1 }, skills: HEILUNG, partner: PARTNER });
    const e = foe(l, 9.5, 7);
    l.a.hp = l.a.maxHp * 0.6;
    l.pa!.hp = l.pa!.maxHp * 0.6;
    cast(l, Slot.Skill1, 0.4);
    expect(l.pl.slots[Slot.Skill1].maxCharges).toBe(2);
    expect(zones(l, 'dr_lebensbluete_zone').length).toBe(2);
    expect(healsOn(drain(l.sim), l.a)[0]!).toBeCloseTo(6, 0);
    stepSec(l.sim, 6);
    const ev = drain(l.sim);
    expect(hitsOn(ev, e).map((h) => Math.round(h.amount)).sort((x, y) => x - y)[0]! / (1 + l.a.statAdd[S.power])).toBeCloseTo(60, 0);
    expect(hitsOn(ev, e).length).toBe(2);
    expect(vfx(ev)).toContain('burst_nature_thorns');
  });
  it('Ewige Blüte never blooms and lasts as long as other heals follow', () => {
    const l = lab({ talents: { drh_lebensbluete: 1, drh_ewige_bluete: 1 }, skills: HEILUNG });
    cast(l, Slot.Skill1, 8);
    const z = zones(l, 'dr_lebensbluete_ewig')[0]!;
    expect(z.life).toBeLessThan(5);
    healActor(l.w, l.a, l.a, 5);
    expect(z.life).toBeCloseTo(12, 1);
    drain(l.sim);
    l.a.hp = l.a.maxHp * 0.2;
    stepSec(l.sim, 11.5);
    expect(zones(l, 'dr_lebensbluete_ewig').length).toBe(1);
    stepSec(l.sim, 1);
    expect(l.w.zones.length).toBe(0);
    expect(healsOn(drain(l.sim), l.a).every((h) => h < 16)).toBe(true);
  });
  it('Splitternde Rinde bursts when the shield breaks and when it runs out', () => {
    const l = lab({ talents: { drh_rindenhaut: 1, drh_splitternde_rinde: 1 }, skills: HEILUNG });
    const e = foe(l, 9.5, 5);
    cast(l, Slot.Skill2, 0.3);
    dealDamage(l.w, e, l.a, 1e4, 0, HF.True, null, null);
    l.a.downed = false;
    stepSec(l.sim, 0.2);
    expect(lost(e)).toBeGreaterThan(90);
    const k = lab({ talents: { drh_rindenhaut: 1, drh_splitternde_rinde: 1 }, skills: HEILUNG });
    const f = foe(k, 9.5, 5);
    cast(k, Slot.Skill2, 5.5);
    expect(lost(f)).toBe(0);
    stepSec(k.sim, 1);
    expect(lost(f)).toBeCloseTo(100, 0);
    expect(hasStatus(f, 'slow')).toBe(true);
  });
  it('Pfad der Blüte: overheal becomes a capped shield; Lebensspenderin: heals crit', () => {
    const l = lab({ talents: { drc_pfad_der_bluete: 1 } });
    healActor(l.w, l.a, l.a, 100);
    expect(l.a.shield).toBeCloseTo(100 * 1.06 * 0.3, 0);
    for (let i = 0; i < 10; i++) healActor(l.w, l.a, l.a, 100);
    expect(l.a.shield).toBeCloseTo(l.a.maxHp * 0.15, 0);
    const c = lab({ talents: { drh_lebensspenderin: 1 } });
    c.a.hp = 1;
    rebase(c.a, S.critChance, 1);
    expect(healActor(c.w, c.a, c.a, 100)).toBeCloseTo(100 * 1.1 * 1.5, 0);
  });
  it('Hüterin des Lebens: heals give might, own damage −25 %, beasts are untouched', () => {
    const l = lab({ talents: { drh_hueterin_des_lebens: 1 } });
    const e = bag(l, 13, 5);
    healActor(l.w, l.a, l.a, 10);
    expect(hasStatus(l.a, 'might')).toBe(true);
    applyStatusId(l.w, e, 'poison', 1, 6, l.a);
    cast(l, Slot.Skill2, 0.5);
    expect(hitsOn(drain(l.sim), e)[0]!.amount).toBeCloseTo(110 * (1 + l.a.statAdd[S.power] - 0.25), 0);
    expect(l.a.statAdd[S.power]).toBeGreaterThan(0);
  });
});

describe('class passive and class tree mechanics', () => {
  it('Kreislauf: hits give Lebenstau, heals give Dornensaft, both full = Einklang (+3 essence/s)', () => {
    const l = lab({ talents: { drc_tiefer_einklang: 1 } });
    harmony(l);
    expect([buff(l.a, 'dr_lebenstau'), buff(l.a, 'dr_dornensaft'), buff(l.a, 'dr_einklang')]).toEqual([5, 5, 1]);
    expect(l.a.stats[S.healPower]).toBeCloseTo(0.15);
    expect(l.a.statAdd[S.power]).toBeCloseTo(0.15);
    expect(l.a.stats[S.cdr]).toBeCloseTo(0.1);
    l.pl.resource = 0;
    stepSec(l.sim, 2);
    expect(l.pl.resource).toBeGreaterThan(13);
    expect(l.pl.resource).toBeLessThan(15);
  });
  it('Fotosynthese only pays inside an own zone', () => {
    const l = lab({ talents: { drc_fotosynthese: 1 } });
    foe(l, 25, 12);
    const gain = (): number => {
      l.pl.resource = 0;
      stepSec(l.sim, 2);
      return l.pl.resource;
    };
    const outside = gain();
    cast(l, Slot.Skill1, 0.4);
    expect(gain() - outside).toBeCloseTo(6, 0);
  });
  it('Zähe Wurzeln and Zweite Blüte save the druid at low hp', () => {
    const l = lab({ talents: { drc_zaehe_wurzeln: 1, drp_zweite_bluete: 1 } });
    const e = foe(l, 10, 5);
    rebase(l.a, S.armor, 0);
    dealDamage(l.w, e, l.a, l.a.maxHp * 0.75, DTYPE_INDEX.physical, 0, null, null);
    expect(hasStatus(e, 'root')).toBe(true);
    expect(l.a.shield).toBeGreaterThan(0);
    expect(l.a.hp / l.a.maxHp).toBeGreaterThan(0.4);
  });
});

describe('co-op', () => {
  it('her zones feed the partner: wind + fire, spores + fire, heal circle + holy lance, thorns + fire field', () => {
    const fire = (l: Lab, tags: string[], x: number): string[] => {
      drain(l.sim);
      synergyOnAbilityAt(l.w, 1, l.pa, tags, x, 5, 0.5, null, 'partner_ability');
      return synergies(drain(l.sim));
    };
    const wind = lab({ skills: NATUR, partner: PARTNER });
    foe(wind, 13, 5);
    cast(wind, Slot.Skill2, 0.4, 5, 0);
    expect(fire(wind, ['fire'], 12)).toEqual(['feuersturm']);
    const spores = lab({ talents: { drm_dw_wucherung: 1, drm_dw_giftsporen: 1 }, partner: PARTNER });
    foe(spores, 13, 5);
    cast(spores, Slot.Skill2, 0.6);
    expect(fire(spores, ['fire'], 13)).toEqual(['verpuffung']);
    const circle = lab({ partner: PARTNER });
    cast(circle, Slot.Skill1, 0.4);
    expect(fire(circle, ['holy_lance'], 8)).toEqual(['goettliche_nova']);
  });
  it('a real fireball of the Arkanistin ignites the wind', () => {
    const l = lab({ skills: NATUR, partner: { classId: 'arkanistin' } });
    const e = foe(l, 14, 6);
    cast(l, Slot.Skill2, 0.4, 5, 0);
    drain(l.sim);
    l.w.players[1]!.resource = 100;
    l.sim.command(1, { c: 'cast', slot: Slot.Skill1 });
    stepSec(l.sim, 1);
    expect(synergies(drain(l.sim))).toContain('feuersturm');
    expect(lost(e)).toBeGreaterThan(300);
  });
  it('synergy talents of all trees answer', () => {
    const l = lab({ talents: { drc_seelengarten: 1, drn_resonanzwurzeln: 1, drb_seelenjagd: 1, drh_seelenpflege: 1 }, partner: PARTNER });
    const e = foe(l, 11, 5);
    l.pa!.hp = 10;
    cast(l, Slot.Skill1, 0.4);
    l.pa!.hp = 10;
    synergyOnAbilityAt(l.w, 1, l.pa, ['holy_lance'], 8, 5, 0.5, null, 'x');
    stepN(l.sim, 2);
    expect(hasStatus(e, 'root')).toBe(true);
    expect(minions(l, 'summon_wolf').length).toBe(1);
    expect(zones(l, 'dr_heilkreis_zone').length).toBe(2);
    expect(l.pa!.hp).toBeGreaterThan(10 + l.pa!.maxHp * 0.06);
  });
  it('a downed partner is guarded: bear, heal circle, faster revive', () => {
    const l = lab({ talents: { drb_treuer_waechter: 1, drh_letzter_fruehling: 1 }, partner: PARTNER });
    l.w.rules.downed = 'coop';
    l.pa!.x = 14;
    killActor(l.w, l.pa!, null);
    stepN(l.sim, 2);
    const bear = minions(l, 'summon_baer')[0]!;
    expect(Math.hypot(bear.x - 14, bear.y - l.pa!.y)).toBeLessThan(2.5);
    expect(zones(l, 'dr_heilkreis_zone')[0]!.x).toBeCloseTo(14);
    expect(l.a.stats[S.reviveSpeed]).toBeCloseTo(0.8);
  });
});
