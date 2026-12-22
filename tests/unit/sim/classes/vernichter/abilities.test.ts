/** Every Vernichter ability casts and has its intended effect; timings, unlock rules, class passive, rage economy. */
import { describe, expect, it } from 'vitest';
import { Btn, DB, Slot, bag, buff, cast, castRaw, drain, foe, hitsOn, lab, lost, place, rebase, setInput, stepN, stepSec, vfx } from './kit';
import { dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { hasStatus, statusStacks } from '../../../../../src/sim/combat/status';
import { S } from '../../../../../src/sim/core/stats';
import { abilityTooltip } from '../../../../../src/sim/build/sheet';
import { campaign, loadout } from '../../helpers';

const near = (v: number, want: number): void => expect(v, `${v} ≈ ${want}`).toBeCloseTo(want, 0);

describe('Vernichter: data contract', () => {
  const abilities = DB.abilities.all().filter((a) => a.owner === 'vernichter');

  it('cast timings follow docs/GAME_FEEL.md', () => {
    for (const a of abilities) {
      if (a.slot === 'basic') {
        const [lo, hi] = a.weapon === 'doppelaxt' ? [0.14, 0.2] : [0.2, 0.3];
        expect(a.windup, `${a.id} windup`).toBeGreaterThanOrEqual(lo!);
        expect(a.windup, `${a.id} windup`).toBeLessThanOrEqual(hi!);
        expect(a.moveFactor, `${a.id} movement`).toBeGreaterThanOrEqual(0.6);
        // pushed 0.3–1.2 m per hit (distance ≈ force / 9)
        expect(a.params.knockback, `${a.id} knockback`).toBeGreaterThanOrEqual(2.7);
        expect(a.params.knockback, `${a.id} knockback`).toBeLessThanOrEqual(10.8);
      } else if (a.slot === 'skill') expect(a.windup, `${a.id} windup`).toBeLessThanOrEqual(0.3);
      if (a.windup > 0) expect(a.recover, `${a.id} recover`).toBeLessThanOrEqual(a.windup * 1.25 + 0.02);
    }
    const dash = DB.abilities.get('vn_dash');
    expect(dash.windup).toBe(0);
    expect(dash.params.iframes).toBeGreaterThanOrEqual(0.2);
  });

  it('descriptions resolve every placeholder', () => {
    for (const a of abilities) expect(abilityTooltip(a.id, loadout('vernichter'), campaign()).desc, a.id).not.toMatch(/[{}]/);
    expect(abilityTooltip('vn_kriegsschrei', loadout('vernichter', { talents: { vnc_markerschuetternd: 2 } }), campaign()).desc).toContain('erzeugt 40 Wut');
    expect(abilityTooltip('vn_todesurteil', loadout('vernichter', { talents: { vns_urteil_henker: 1 } }), campaign()).desc).toContain('150 % mehr');
  });
});

describe('Vernichter: basic attacks', () => {
  const swing = (l: ReturnType<typeof lab>): void => {
    setInput(l.sim, 0, 0, 0, Btn.Attack);
  };

  it('Großschwert: two wide swings, then a stronger half circle', () => {
    const l = lab();
    const e = bag(l, 9.8, 5);
    const side = bag(l, 8.2, 6.9); // 84° off the aim: only the 180° finisher reaches it
    swing(l);
    stepSec(l.sim, 1.25);
    setInput(l.sim, 0);
    stepSec(l.sim, 0.3);
    const hits = hitsOn(drain(l.sim), e).map((h) => Math.round(h.amount));
    expect(hits.slice(0, 3)).toEqual([100, 105, 195]);
    near(lost(side), 195);
    expect(l.pl.resource).toBeGreaterThanOrEqual(24); // 8 rage per swing, once per swing
  });

  it('Kriegshammer: knockback, third hit slams the ground and stuns', () => {
    const l = lab({ weapon: 'kriegshammer' });
    const e = foe(l, 9.6, 5);
    const x0 = e.x;
    swing(l);
    stepSec(l.sim, 0.4);
    setInput(l.sim, 0);
    near(lost(e), 125);
    stepSec(l.sim, 0.3);
    expect(e.x - x0).toBeGreaterThan(0.4);
    e.x = 9.6;
    swing(l);
    for (let i = 0; i < 120 && !hasStatus(e, 'stun'); i++) stepN(l.sim, 1);
    expect(hasStatus(e, 'stun')).toBe(true);
    near(lost(e), 125 + 125 + 200);
    expect(vfx(drain(l.sim))).toContain('ground_crack_physical');
  });

  it('Doppelaxt: fast chops that bleed, the third attack hits all around', () => {
    const l = lab({ weapon: 'doppelaxt', talents: { vnc_waffenmeister: 3 } });
    expect(l.pl.slots[Slot.Basic].ab!.params.st_bleed).toBeCloseTo(0.6);
    const e = bag(l, 9.6, 5);
    const back = bag(l, 6.2, 5);
    swing(l);
    stepSec(l.sim, 0.85);
    expect(lost(back)).toBeGreaterThanOrEqual(95 - 0.01);
    stepSec(l.sim, 3);
    expect(statusStacks(e, 'bleed')).toBeGreaterThan(0);
  });
});

describe('Vernichter: starter skills and dash', () => {
  it('Ansturm covers its distance with i-frames, two charges and no damage without Rammbock', () => {
    const l = lab();
    const e = bag(l, 10, 5);
    castRaw(l, Slot.Dash);
    stepN(l.sim, 2);
    expect(l.a.invulnT).toBeGreaterThan(0.2);
    stepSec(l.sim, 0.3);
    expect(l.a.x).toBeCloseTo(13.5, 0);
    expect(lost(e)).toBe(0);
    expect(l.pl.slots[Slot.Dash].charges).toBe(1);
  });

  it('Zerschmetterer: circle damage, stun, cost and cooldown', () => {
    const l = lab();
    const e = foe(l, 10, 5);
    const out = foe(l, 14, 5);
    cast(l, Slot.Skill1, 0.4);
    near(lost(e), 280);
    expect(hasStatus(e, 'stun')).toBe(true);
    expect(lost(out)).toBe(0);
    expect(l.pl.resource).toBeGreaterThan(72); // 100 − 25, minus a moment of decay
    expect(l.pl.resource).toBeLessThanOrEqual(75);
    expect(l.pl.slots[Slot.Skill1].cd).toBeGreaterThan(5.5);
  });

  it('Wirbelsturm: hits every 0.3 s for its channel and carries a wind zone that ends with it', () => {
    const l = lab();
    const e = bag(l, 10, 5);
    cast(l, Slot.Skill2, 1);
    expect(l.w.zones.some((z) => z.active && z.tags.includes('wind'))).toBe(true);
    stepSec(l.sim, 2);
    expect(lost(e) / 58).toBeGreaterThanOrEqual(8);
    expect(lost(e) / 58).toBeLessThanOrEqual(9.01);
    expect(l.w.zones.some((z) => z.active)).toBe(false);
  });

  it('Kriegsschrei: 30 rage, might for both players, weakened enemies, no damage', () => {
    const l = lab({ partner: { classId: 'arkanistin' } });
    const e = foe(l, 12, 5);
    l.pl.resource = 0;
    l.pl.slots[Slot.Skill3].cd = 0;
    castRaw(l, Slot.Skill3, 0.3);
    expect(l.pl.resource).toBeGreaterThan(29);
    expect(hasStatus(l.a, 'might') && hasStatus(l.pa!, 'might')).toBe(true);
    expect(hasStatus(e, 'weaken')).toBe(true);
    expect(lost(e)).toBe(0);
  });
});

describe('Vernichter: specialisation skills and ultimates', () => {
  it('Blutrausch: enrage and lifesteal for 8 s', () => {
    const l = lab({ skills: ['vn_blutrausch', 'vn_rasende_klinge', 'vn_zerschmetterer'] });
    bag(l, 9.8, 5);
    cast(l, Slot.Skill1, 0.2);
    expect(hasStatus(l.a, 'enrage')).toBe(true);
    expect(l.a.stats[S.lifesteal]).toBeCloseTo(0.05);
    l.a.hp = 100;
    cast(l, Slot.Skill3, 0.4);
    expect(l.a.hp).toBeGreaterThan(110);
    stepSec(l.sim, 7.6);
    expect(hasStatus(l.a, 'enrage')).toBe(false);
    expect(buff(l.a, 'vn_blutrausch')).toBe(0);
  });

  it('Rasende Klinge: dashes through the line, two bleeds each, two charges', () => {
    const l = lab({ skills: ['vn_rasende_klinge', 'vn_wirbelsturm', 'vn_kriegsschrei'] });
    const e1 = bag(l, 10, 5);
    const e2 = bag(l, 13, 5.5);
    const off = bag(l, 12, 9);
    cast(l, Slot.Skill1, 0.35, 5, 0);
    expect(l.a.x).toBeGreaterThan(14);
    for (const e of [e1, e2]) {
      expect(lost(e)).toBeGreaterThanOrEqual(180 - 0.01);
      expect(statusStacks(e, 'bleed')).toBe(2);
    }
    expect(lost(off)).toBe(0);
    expect(l.pl.slots[Slot.Skill1].charges).toBe(1);
  });

  it('Rasende Klinge stops at walls and only cuts the path it really travelled', () => {
    const l = lab({ skills: ['vn_rasende_klinge', 'vn_wirbelsturm', 'vn_kriegsschrei'] });
    place(l.sim, 0, 3, 5, Math.PI);
    cast(l, Slot.Skill1, 0.4, -5, 0);
    expect(l.a.x).toBeGreaterThan(0.9);
    const ev = drain(l.sim).find((e) => e.t === 'vfx' && e.fx === 'slash_blood');
    expect(ev && 'scale' in ev ? ev.scale : 0).toBeLessThan(3);
  });

  it('Unaufhaltsam: breaks CC, grants immunity, fortify and a 20 % shield', () => {
    const l = lab({ skills: ['vn_unaufhaltsam', 'vn_erderschuetterung', 'vn_kriegsschrei'] });
    const e = bag(l, 9, 5);
    cast(l, Slot.Skill1, 0.1);
    expect(l.a.shield).toBeCloseTo(l.a.maxHp * 0.2, 0);
    expect([hasStatus(l.a, 'unstoppable'), statusStacks(l.a, 'fortify')]).toEqual([true, 1]);
    stepSec(l.sim, 1);
    expect(lost(e), 'no ram without the talent').toBe(0);
  });

  it('Erderschütterung: 8 m line, slow, knockback', () => {
    const l = lab({ skills: ['vn_unaufhaltsam', 'vn_erderschuetterung', 'vn_kriegsschrei'] });
    const e = foe(l, 14, 5);
    const off = foe(l, 12, 9);
    cast(l, Slot.Skill2, 0.7);
    near(lost(e), 200);
    expect(hasStatus(e, 'slow')).toBe(true);
    expect(e.x).toBeGreaterThan(14.4);
    expect(lost(off)).toBe(0);
  });

  it('Blutdurst heals 12 % only when it hits', () => {
    const l = lab({ skills: ['vn_blutdurst', 'vn_todesurteil', 'vn_kriegsschrei'] });
    l.a.hp = 100;
    cast(l, Slot.Skill1, 0.3);
    expect(l.a.hp).toBeLessThan(105);
    stepSec(l.sim, 0.3);
    const e = bag(l, 9.8, 5);
    const before = l.a.hp;
    cast(l, Slot.Skill1, 0.3);
    near(lost(e), 230);
    expect(l.a.hp - before).toBeGreaterThan(l.a.maxHp * 0.12 - 1);
  });

  it('Todesurteil: soul damage, death mark, double damage below 35 % hp', () => {
    const l = lab({ skills: ['vn_blutdurst', 'vn_todesurteil', 'vn_kriegsschrei'] });
    const e = bag(l, 9.8, 5);
    cast(l, Slot.Skill2, 0.4);
    near(lost(e), 260);
    expect(hasStatus(e, 'mark')).toBe(true);
    const hit = hitsOn(drain(l.sim), e)[0]!;
    expect(hit.dtype).toBe('soul');
    const low = foe(l, 9.8, 5, 1e5);
    e.x = 20;
    low.hp = 3e4;
    stepSec(l.sim, 0.4);
    cast(l, Slot.Skill2, 0.4);
    near(3e4 - low.hp, 520);
  });

  it('ultimates: Weltenspalter, Ehernes Bollwerk, Seelenernte', () => {
    const b = lab({ ult: 'vn_weltenspalter' });
    const far = bag(b, 19, 5);
    cast(b, Slot.Ultimate, 0.6);
    expect(lost(far)).toBeGreaterThanOrEqual(600 - 0.1);
    expect(statusStacks(far, 'bleed')).toBe(3);
    expect(b.pl.ultCharge).toBeLessThan(10);

    const w = lab({ ult: 'vn_bollwerk', partner: { classId: 'arkanistin' } });
    const e = foe(w, 12, 5);
    cast(w, Slot.Ultimate, 0.4);
    expect(w.a.shield).toBeCloseTo(w.a.maxHp * 0.5, 0);
    expect(w.pa!.shield).toBeCloseTo(w.a.maxHp * 0.5, 0);
    expect(hasStatus(w.pa!, 'unstoppable') && hasStatus(w.pa!, 'fortify')).toBe(true);
    expect(hasStatus(e, 'stun')).toBe(true);
    near(lost(e), 300);

    const s = lab({ ult: 'vn_seelenernte' });
    const t = [bag(s, 10, 5), bag(s, 8, 9), bag(s, 13, 6)];
    s.a.hp = 100;
    cast(s, Slot.Ultimate, 0.5);
    for (const x of t) {
      expect(lost(x)).toBeGreaterThanOrEqual(400 - 0.1);
      expect(hasStatus(x, 'soulrot')).toBe(true);
    }
    expect(s.a.hp).toBeGreaterThan(100 + s.a.maxHp * 0.12 - 1);
  });
});

describe('Vernichter: passive and rage', () => {
  it('Schlachtenzorn stacks on kills (max 5); hits taken give 4 rage at most every 0.5 s', () => {
    const l = lab();
    for (let i = 0; i < 7; i++) dealDamage(l.w, l.a, foe(l, 10, 5, 10), 1000, 0, 0, null, null);
    expect(buff(l.a, 'vn_schlachtenzorn')).toBe(5);
    stepN(l.sim, 1);
    expect(l.a.stats[S.attackSpeed]).toBeCloseTo(0.2);
    expect(l.a.stats[S.moveSpeed]).toBeCloseTo(0.15);
    const e = foe(l, 10, 5);
    l.pl.resource = 0;
    dealDamage(l.w, e, l.a, 5, 0, HF.Melee, null, null);
    dealDamage(l.w, e, l.a, 5, 0, HF.Melee, null, null);
    expect(l.pl.resource).toBe(4);
  });

  it('rage decays out of combat and one swing pays once, however many enemies it hits', () => {
    const l = lab();
    for (let i = 0; i < 4; i++) bag(l, 9.7, 4 + i * 0.6);
    setInput(l.sim, 0, 0, 0, Btn.Attack);
    stepSec(l.sim, 0.3);
    setInput(l.sim, 0);
    expect(l.pl.resource).toBe(8);
    l.pl.resource = 50;
    l.pl.combatT = -100;
    rebase(l.a, S.resourceRegen, 0);
    stepSec(l.sim, 2);
    expect(l.pl.resource).toBeCloseTo(42, 0);
  });
});
