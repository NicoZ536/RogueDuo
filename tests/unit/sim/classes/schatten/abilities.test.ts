/** Every Schatten ability casts and does what docs/classes/schatten.md §6.a says. */
import { describe, expect, it } from 'vitest';
import { DB, S, Slot, buff, cast, castRaw, drain, foe, has, hitsOn, lab, lost, setInput, Btn, statusStacks, stepN, stepSec, summons, vfx, zones } from './kit';
import { applyStatusId } from '../../../../../src/sim/combat/status';

const AMBUSH = 1.5 * 1.2;

describe('Hinterhalt (class passive)', () => {
  it('a dash prepares it; the next direct hit crits, deals +20 % and grants 12 focus once', () => {
    const l = lab();
    const e = foe(l, 9.5, 5);
    cast(l, Slot.Dash, 0.4, 0, 1);
    expect(buff(l.a, 'sc_hinterhalt')).toBe(1);
    l.a.x = 8;
    l.a.y = 5;
    stepN(l.sim, 1);
    l.pl.resource = 0;
    rebaseRegen(l);
    drain(l.sim);
    castRaw(l, Slot.Basic, 0.25);
    const [h] = hitsOn(drain(l.sim), e);
    expect(h!.crit).toBe(true);
    expect(h!.amount).toBeCloseTo(50 * AMBUSH, 0);
    expect(buff(l.a, 'sc_hinterhalt')).toBe(0);
    expect(l.pl.resource).toBeCloseTo(12 + 2, 0);
    castRaw(l, Slot.Basic, 0.25);
    expect(hitsOn(drain(l.sim), e)[0]!.amount).toBeCloseTo(50, 0);
  });

  it('covers every target of the same swing, expires after 3 s and is not eaten by procs', () => {
    const l = lab({ weapon: 'katanas' });
    const a = foe(l, 9.6, 4.4);
    const b = foe(l, 9.6, 5.8);
    cast(l, Slot.Dash, 0.3, 0.1, 0);
    l.a.x = 8;
    l.a.y = 5;
    castRaw(l, Slot.Basic, 0.4);
    expect(lost(a)).toBeCloseTo(80 * AMBUSH, 0);
    expect(lost(b)).toBeCloseTo(80 * AMBUSH, 0);
    cast(l, Slot.Dash, 3.3, 0.1, 0);
    expect(buff(l.a, 'sc_hinterhalt')).toBe(0);
  });

  it('a hit out of stealth is an ambush and ends the stealth', () => {
    const l = lab();
    const e = foe(l, 9.4, 5);
    applyStatusId(l.w, l.a, 'stealth', 1, 5, l.a);
    castRaw(l, Slot.Basic, 0.25);
    expect(lost(e)).toBeCloseTo(50 * AMBUSH, 0);
    expect(has(l.a, 'stealth')).toBe(false);
  });
});

function rebaseRegen(l: ReturnType<typeof lab>): void {
  l.a.base.add[S.resourceRegen] = 0;
  l.a.statsDirty = true;
}

describe('basic attacks', () => {
  it('daggers: 50 / 50 / 85 %, the finisher bleeds', () => {
    const l = lab();
    const e = foe(l, 9.4, 5);
    for (const want of [50, 100, 185]) {
      castRaw(l, Slot.Basic, 0.24);
      expect(lost(e)).toBeGreaterThanOrEqual(want - 0.5);
      expect(lost(e)).toBeLessThan(want + 1);
    }
    expect(statusStacks(e, 'bleed')).toBe(1);
  });

  it('katanas: wide arc, the third cut hits all around', () => {
    const l = lab({ weapon: 'katanas' });
    const front = foe(l, 9.6, 5);
    const back = foe(l, 7.2, 6.8);
    castRaw(l, Slot.Basic, 0.4);
    castRaw(l, Slot.Basic, 0.4);
    expect(lost(front)).toBeCloseTo(160, 0);
    expect(lost(back)).toBe(0);
    castRaw(l, Slot.Basic, 0.4);
    expect(lost(front)).toBeGreaterThan(280);
    expect(lost(back)).toBeGreaterThan(120);
  });

  it('crossbow: pierces one enemy, every 4th shot explodes in shadow and counts as a basic hit', () => {
    const l = lab({ weapon: 'armbrust' });
    const a = foe(l, 12, 5);
    const b = foe(l, 14, 5);
    const c = foe(l, 16, 5);
    castRaw(l, Slot.Basic, 0.8);
    expect([lost(a), lost(b), lost(c)].map(Math.round)).toEqual([95, 95, 0]);
    castRaw(l, Slot.Basic, 0.8);
    castRaw(l, Slot.Basic, 0.8);
    const beside = foe(l, 12.6, 6.4);
    drain(l.sim);
    const before = lost(a);
    castRaw(l, Slot.Basic, 0.8);
    const ev = drain(l.sim);
    expect(lost(a) - before).toBeCloseTo(130, 0);
    expect(lost(beside)).toBeCloseTo(130, 0);
    expect(hitsOn(ev, a)[0]!.dtype).toBe('shadow');
    expect(vfx(ev)).toContain('explosion_shadow');
  });
});

describe('starter skills', () => {
  it('Schattenschritt appears behind the target and strikes everyone around it as an ambush', () => {
    const l = lab();
    const e = foe(l, 14, 5); // faces -x: behind = +x
    const n = foe(l, 14.4, 6.2);
    cast(l, Slot.Skill1, 0.2);
    expect(l.a.x).toBeGreaterThan(e.x);
    expect(lost(e)).toBeCloseTo(140 * AMBUSH, 0);
    expect(lost(n)).toBeCloseTo(140 * AMBUSH, 0);
    expect(Math.abs(l.a.facing)).toBeGreaterThan(2);
  });
  it('Schattenschritt without a target blinks forward and still prepares the ambush', () => {
    const l = lab();
    cast(l, Slot.Skill1, 0.2);
    expect(l.a.x).toBeCloseTo(14, 0);
    expect(buff(l.a, 'sc_hinterhalt')).toBe(1);
  });
  it('Schattenschritt never leaves the room next to a wall', () => {
    const l = lab();
    const e = foe(l, 12, 1.5);
    e.facing = Math.PI / 2; // back to the wall
    cast(l, Slot.Skill1, 0.2);
    expect(l.a.y).toBeGreaterThan(1);
    expect(lost(e)).toBeGreaterThan(0);
  });

  it('Sprengbolzen: direct hit plus an explosion that includes the target', () => {
    const l = lab();
    const e = foe(l, 14, 5);
    const n = foe(l, 14.5, 7);
    const far = foe(l, 14, 11);
    cast(l, Slot.Skill2, 1);
    expect(lost(e)).toBeCloseTo(50 + 130, 0);
    expect(lost(n)).toBeCloseTo(130, 0);
    expect(lost(far)).toBe(0);
  });

  it('Schattenfalle arms, springs on contact, roots and leaves a slowing field; at most two lie at once', () => {
    const l = lab();
    cast(l, Slot.Skill3, 0.3, 5, 0);
    expect(zones(l.w, 'sc_schattenfalle')).toHaveLength(1);
    stepSec(l.sim, 1);
    const e = foe(l, 13.8, 5);
    const n = foe(l, 13, 7);
    stepN(l.sim, 2);
    expect(lost(e)).toBeCloseTo(120, 0);
    expect(lost(n)).toBeCloseTo(120, 0);
    expect(has(e, 'root') && has(n, 'root')).toBe(true);
    expect(zones(l.w, 'sc_schattenfalle')).toHaveLength(0);
    expect(zones(l.w, 'sc_schattenfeld')).toHaveLength(1);
    stepSec(l.sim, 1);
    expect(has(e, 'slow')).toBe(true);
    expect(lost(e)).toBeGreaterThan(125);
    for (let i = 0; i < 3; i++) cast(l, Slot.Skill3, 0.5, -3, 2 + i);
    expect(zones(l.w, 'sc_schattenfalle')).toHaveLength(2);
  });
  it('a sprung trap neither consumes a prepared ambush nor ends stealth', () => {
    const l = lab();
    cast(l, Slot.Skill3, 1, 5, 0);
    applyStatusId(l.w, l.a, 'stealth', 1, 5, l.a);
    const e = foe(l, 13, 5);
    stepN(l.sim, 3);
    expect(lost(e)).toBeCloseTo(120, 0);
    expect(has(l.a, 'stealth')).toBe(true);
  });
});

describe('class tree skills', () => {
  it('Klingenfächer: five knives, repeat hits on one target deal half', () => {
    const l = lab({ skills: ['sc_klingenfaecher', 'sc_verschwinden', 'sc_schattenfalle'] });
    const near = foe(l, 9.1, 5);
    cast(l, Slot.Skill1, 0.6);
    const hits = hitsOn(drain(l.sim), near).map((h) => Math.round(h.amount));
    expect(hits[0]).toBe(60);
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect(hits.slice(1).every((h) => h === 30)).toBe(true);
  });
  it('Verschwinden: stealth, speed, cleanse; the speed ends with the first hit', () => {
    const l = lab({ skills: ['sc_verschwinden', 'sc_klingenfaecher', 'sc_schattenfalle'] });
    applyStatusId(l.w, l.a, 'slow', 1, 9, null);
    applyStatusId(l.w, l.a, 'weaken', 1, 9, null);
    cast(l, Slot.Skill1, 0.1);
    expect(has(l.a, 'stealth')).toBe(true);
    expect(has(l.a, 'slow') || has(l.a, 'weaken')).toBe(false);
    expect(buff(l.a, 'sc_verschwinden')).toBe(1);
    const fast = l.a.statAdd[S.moveSpeed];
    foe(l, 9.4, 5);
    castRaw(l, Slot.Basic, 0.3);
    expect(has(l.a, 'stealth')).toBe(false);
    expect(buff(l.a, 'sc_verschwinden')).toBe(0);
    expect(fast - l.a.statAdd[S.moveSpeed]).toBeGreaterThanOrEqual(0.3 - 1e-6);
  });
});

describe('Assassine', () => {
  const kit = { skills: ['sc_todeszeichen', 'sc_hinrichtung', 'sc_schattenschritt'] as [string, string, string] };
  it('Todeszeichen stores 25 % of the damage and releases it at the end', () => {
    const l = lab(kit);
    const e = foe(l, 9.4, 5);
    cast(l, Slot.Skill1, 0.3);
    expect(has(e, 'mark')).toBe(true);
    castRaw(l, Slot.Basic, 0.25);
    castRaw(l, Slot.Basic, 0.25);
    const dealt = lost(e);
    expect(dealt).toBeCloseTo(100 * 1.08, 0);
    drain(l.sim);
    stepSec(l.sim, 6);
    expect(lost(e) - dealt).toBeCloseTo(dealt * 0.25, 0);
    expect(vfx(drain(l.sim))).toContain('burst_shadow');
    expect(l.w.damageWatchers).toHaveLength(0);
  });
  it('Todeszeichen is capped, and jumps to the neighbours when the target dies', () => {
    const l = lab(kit);
    const e = foe(l, 9.4, 5, 5000);
    const n = foe(l, 10.4, 6.5);
    cast(l, Slot.Skill1, 0.3);
    l.pl.actor.base.add[S.weaponDamage] = 20000;
    l.pl.actor.statsDirty = true;
    castRaw(l, Slot.Basic, 0.25);
    expect(e.alive).toBe(false);
    expect(lost(n)).toBeCloseTo(600, 0); // 6 × the attack damage at the time of the mark
  });
  it('Todeszeichen without a target costs nothing', () => {
    const l = lab(kit);
    cast(l, Slot.Skill1, 0.3);
    expect(l.pl.resource).toBeCloseTo(100, 0);
    expect(l.pl.slots[Slot.Skill1].charges).toBe(1);
  });
  it('Hinrichtung leaps in, doubles below 30 % and refunds cooldown on a kill', () => {
    const l = lab(kit);
    const e = foe(l, 12, 5, 10000);
    cast(l, Slot.Skill2, 0.4);
    expect(l.a.x).toBeGreaterThan(10);
    expect(lost(e)).toBeCloseTo(260, 0);
    e.hp = 2900;
    stepSec(l.sim, 0.3);
    cast(l, Slot.Skill2, 0.6);
    expect(e.hp).toBeCloseTo(2900 - 520, 0);
    e.hp = 100;
    cast(l, Slot.Skill2, 0.3);
    expect(e.alive).toBe(false);
    expect(l.pl.slots[Slot.Skill2].cd).toBeLessThan(4.1);
  });
  it('Todestanz: eight strikes on a lone target plus the finale, untouchable meanwhile', () => {
    const l = lab(kit);
    const e = foe(l, 12, 5);
    cast(l, Slot.Ultimate, 0.5);
    expect(l.a.invulnT).toBeGreaterThan(0.2);
    expect(has(l.a, 'stealth')).toBe(true);
    stepSec(l.sim, 1.5);
    expect(lost(e)).toBeCloseTo(8 * 90 + 250, 0);
    expect(has(l.a, 'stealth')).toBe(false);
    expect(l.a.invulnT).toBeLessThanOrEqual(0);
    expect(l.pl.cast.state).toBe(0);
  });
  it('Todestanz spreads over several targets', () => {
    const l = lab(kit);
    const es = [foe(l, 12, 3), foe(l, 13, 6), foe(l, 10, 8), foe(l, 6, 7)];
    cast(l, Slot.Ultimate, 2);
    for (const e of es) expect(lost(e)).toBeGreaterThanOrEqual(179);
  });
});

describe('Trickster', () => {
  const kit = { skills: ['sc_doppelgaenger', 'sc_rauchbombe', 'sc_schattenfalle'] as [string, string, string], ult: 'sc_maskenball' };
  it('Doppelgänger taunts, hides the caster and explodes at the end; only one at a time', () => {
    const l = lab(kit);
    const e = foe(l, 12, 5);
    cast(l, Slot.Skill1, 0.3);
    const [d] = summons(l.w, 'summon_sc_doppelgaenger');
    expect(d).toBeDefined();
    expect(d!.maxHp).toBeCloseTo(l.a.maxHp * 0.5, 0);
    expect(has(l.a, 'stealth')).toBe(true);
    expect(e.ai!.targetId).toBe(d!.id);
    e.x = 9.5;
    l.a.x = 20;
    cast(l, Slot.Skill1, 0.2);
    expect(summons(l.w, 'summon_sc_doppelgaenger')).toHaveLength(1);
    expect(lost(e)).toBeGreaterThanOrEqual(140);
    const first = lost(e);
    e.x = 20.5;
    stepSec(l.sim, 6);
    expect(summons(l.w, 'summon_sc_doppelgaenger')).toHaveLength(0);
    expect(lost(e) - first).toBeGreaterThanOrEqual(140);
  });
  it('Rauchbombe blinds enemies, shelters allies and keeps the caster hidden while it ticks', () => {
    const l = lab(kit);
    const e = foe(l, 12, 5);
    cast(l, Slot.Skill2, 1.2, 3, 0);
    expect(zones(l.w, 'sc_rauchwolke')).toHaveLength(1);
    expect(has(e, 'blind')).toBe(true);
    expect(lost(e)).toBeGreaterThan(0);
    expect(has(l.a, 'stealth')).toBe(true);
    l.a.x = 11;
    stepSec(l.sim, 0.6);
    expect(l.a.stats[S.dodge]).toBeCloseTo(0.25, 5);
  });
  it('Maskenball: three clones fight, enemies are confused (bosses are not), every clone explodes', () => {
    const l = lab(kit);
    const e = foe(l, 11, 5);
    const boss = foe(l, 11, 8, 1e6, undefined, 't_sc_boss');
    cast(l, Slot.Ultimate, 0.5);
    expect(summons(l.w, 'summon_schattenklon')).toHaveLength(3);
    expect(has(e, 'confuse')).toBe(true);
    expect(has(boss, 'confuse')).toBe(false);
    stepSec(l.sim, 5);
    expect(lost(e) + lost(boss)).toBeGreaterThan(45 * 6);
    const mid = lost(e) + lost(boss);
    cast(l, Slot.Ultimate, 0.5);
    expect(summons(l.w, 'summon_schattenklon')).toHaveLength(3);
    expect(lost(e) + lost(boss) - mid).toBeGreaterThanOrEqual(150 * 3);
  });
});

describe('Giftmeister', () => {
  const kit = { skills: ['sc_giftklingen', 'sc_giftwolke', 'sc_sprengbolzen'] as [string, string, string], ult: 'sc_seuchensturm' };
  it('Giftklingen: every hit adds poison damage and stacks, skills two', () => {
    const l = lab(kit);
    const e = foe(l, 9.4, 5);
    cast(l, Slot.Skill1, 0.2);
    drain(l.sim);
    castRaw(l, Slot.Basic, 0.24);
    expect(hitsOn(drain(l.sim), e).map((h) => Math.round(h.amount))).toEqual([50, 15]);
    expect(statusStacks(e, 'poison')).toBe(1);
    cast(l, Slot.Skill3, 0.35); // direct hit and blast land together: one coating
    expect(statusStacks(e, 'poison')).toBe(3);
  });
  it('Giftwolke: impact, ticks, poison and weakness', () => {
    const l = lab(kit);
    const e = foe(l, 13, 5);
    cast(l, Slot.Skill2, 0.85);
    expect(lost(e)).toBeGreaterThanOrEqual(50);
    expect(zones(l.w, 'sc_giftwolke')).toHaveLength(1);
    stepSec(l.sim, 2);
    expect(statusStacks(e, 'poison')).toBeGreaterThanOrEqual(4);
    expect(has(e, 'weaken')).toBe(true);
  });
  it('Seuchensturm follows the caster and breaks out at the end', () => {
    const l = lab(kit);
    const e = foe(l, 11, 5);
    cast(l, Slot.Ultimate, 1);
    const [z] = zones(l.w, 'sc_seuchensturm');
    l.a.x = 10;
    stepN(l.sim, 2);
    expect(z!.x).toBeCloseTo(10, 1);
    stepSec(l.sim, 6.9);
    expect(statusStacks(e, 'poison')).toBe(10);
    drain(l.sim);
    stepSec(l.sim, 0.6);
    const max = Math.max(...hitsOn(drain(l.sim), e).map((h) => h.amount));
    expect(max).toBeCloseTo(500, 0);
    expect(zones(l.w, 'sc_seuchensturm')).toHaveLength(0);
  });
  it('the storm ends without an outbreak when the caster goes down', () => {
    const l = lab(kit);
    const e = foe(l, 11, 5);
    cast(l, Slot.Ultimate, 2);
    drain(l.sim);
    l.a.downed = true;
    l.a.targetable = false;
    l.pl.downedT = 30;
    stepSec(l.sim, 0.6);
    expect(zones(l.w, 'sc_seuchensturm')).toHaveLength(0);
    expect(Math.max(0, ...hitsOn(drain(l.sim), e).map((h) => h.amount))).toBeLessThan(100);
  });
});

describe('controls', () => {
  it('holding attack chains the combo and a dash cancels it', () => {
    const l = lab();
    const e = foe(l, 9.4, 5);
    for (let i = 0; i < 90; i++) {
      setInput(l.sim, 0, 0, 0, Btn.Attack);
      l.sim.step();
    }
    expect(lost(e)).toBeGreaterThan(300);
    castRaw(l, Slot.Dash, 0, 0, 1);
    expect(l.pl.dashT).toBeGreaterThan(0);
  });
  it('every ability of the class has a registered script', () => {
    const own = DB.abilities.all().filter((x) => x.owner === 'schatten');
    expect(own).toHaveLength(18);
  });
});
