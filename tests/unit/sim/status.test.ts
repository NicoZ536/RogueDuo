import { describe, expect, it } from 'vitest';
import { Btn, drain, loadout, mkLab, place, setInput, stepN, stepSec, target } from './helpers';
import { pickCluster, pickEnemy } from '../../../src/sim/abilities/targeting';
import { dealDamage, healActor, lastHit } from '../../../src/sim/combat/damage';
import { HF } from '../../../src/sim/combat/flags';
import { applyStatusId, cleanse, ensureStats, hasStatus, refreshStats, statusStacks } from '../../../src/sim/combat/status';
import { CC, type Actor } from '../../../src/sim/core/entities';
import { DTYPE_INDEX, S } from '../../../src/sim/core/stats';
import { aiPickTarget } from '../../../src/sim/enemies/ai';
import type { GameSimImpl } from '../../../src/sim';

const PHYS = DTYPE_INDEX.physical;

function lab(defId = 'core_dummy'): { sim: GameSimImpl; p: Actor; e: Actor } {
  const sim = mkLab([loadout('vernichter')]);
  const p = place(sim, 0, 10, 9);
  p.base.add[S.critChance] = 0;
  p.base.add[S.weaponDamage] = 100;
  p.base.add[S.armor] = 0;
  refreshStats(p);
  const e = target(sim.world, 13, 9, defId);
  e.base.add[S.armor] = 0;
  for (let i = S.res_physical; i <= S.res_nature; i++) e.base.add[i] = 0;
  refreshStats(e);
  return { sim, p, e };
}
const stat = (a: Actor, s: number): number => {
  ensureStats(a);
  return a.stats[s];
};
const hit = (sim: GameSimImpl, src: Actor | null, tgt: Actor, amount = 100, dt = PHYS, hf: number = HF.NoCrit): number => dealDamage(sim.world, src, tgt, amount, dt, hf, null, null);

describe('damage over time', () => {
  it('burn: stacks to 5, refreshes, ticks fire damage every 0.5 s per stack', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    for (let i = 0; i < 7; i++) applyStatusId(w, e, 'burn', 1, 0, p);
    expect(statusStacks(e, 'burn')).toBe(5);
    const hp = e.hp;
    stepSec(sim, 1.02);
    // 2 ticks × 0.1 × 100 weapon damage × 5 stacks
    expect(hp - e.hp).toBeCloseTo(100, 0);
    stepSec(sim, 3.2);
    expect(hasStatus(e, 'burn')).toBe(false);
    expect(drain(sim).some((ev) => ev.t === 'damage' && ev.dot && ev.dtype === 'fire')).toBe(true);
  });

  it('poison: stacks to 10 and ticks once per second', () => {
    const { sim, p, e } = lab();
    applyStatusId(sim.world, e, 'poison', 12, 0, p);
    expect(statusStacks(e, 'poison')).toBe(10);
    const hp = e.hp;
    stepSec(sim, 2.02);
    expect(hp - e.hp).toBeCloseTo(2 * 0.09 * 100 * 10, 0);
  });

  it('bleed: every wound has its own timer', () => {
    const { sim, p, e } = lab();
    applyStatusId(sim.world, e, 'bleed', 1, 0, p);
    stepSec(sim, 3);
    applyStatusId(sim.world, e, 'bleed', 1, 0, p);
    expect(statusStacks(e, 'bleed')).toBe(2);
    stepSec(sim, 2.2);
    expect(statusStacks(e, 'bleed')).toBe(1);
    stepSec(sim, 3);
    expect(hasStatus(e, 'bleed')).toBe(false);
  });

  it('soulrot: percent max hp damage and reduced healing; blocks regen', () => {
    const { sim, p, e } = lab('core_husk');
    const w = sim.world;
    e.maxHp = e.base.add[S.maxHp] = 1000;
    refreshStats(e);
    e.hp = 500;
    applyStatusId(w, e, 'soulrot', 2, 0, p);
    expect(stat(e, S.healTaken)).toBeCloseTo(-0.5);
    expect(healActor(w, null, e, 100)).toBeCloseTo(50);
    const hp = e.hp;
    stepSec(sim, 1.02);
    expect(hp - e.hp).toBeCloseTo((0.01 * 1000 + 0.04 * 100) * 2, 0);
    expect(applyStatusId(w, e, 'regen', 1, 0, null)).toBe(false);
    expect(hasStatus(e, 'regen')).toBe(false);
  });

  it('voidtouched: lowers all resistances per stack and is purged by holy damage', () => {
    const { sim, p, e } = lab();
    applyStatusId(sim.world, e, 'voidtouched', 3, 0, p);
    expect(stat(e, S.res_fire)).toBeCloseTo(-0.15);
    const dmg = hit(sim, p, e, 100, DTYPE_INDEX.holy);
    expect(dmg).toBeCloseTo(100 * 1.25 * 1.15);
    expect(hasStatus(e, 'voidtouched')).toBe(false);
  });
});

describe('debuffs', () => {
  it('chill slows per stack and the fifth stack freezes', () => {
    const { sim, p, e } = lab('core_husk');
    const w = sim.world;
    applyStatusId(w, e, 'chill', 2, 0, p);
    expect(stat(e, S.moveSpeed)).toBeCloseTo(-0.16);
    expect(stat(e, S.attackSpeed)).toBeCloseTo(-0.12);
    applyStatusId(w, e, 'chill', 2, 0, p);
    expect(statusStacks(e, 'chill')).toBe(4);
    expect(hasStatus(e, 'freeze')).toBe(false);
    applyStatusId(w, e, 'chill', 1, 0, p);
    expect(hasStatus(e, 'freeze')).toBe(true);
    expect(hasStatus(e, 'chill')).toBe(false);
  });

  it('shock lowers lightning resistance and arcs to a second target on hit', () => {
    const { sim, p, e } = lab();
    const other = target(sim.world, 14.5, 9, 'core_dummy');
    applyStatusId(sim.world, e, 'shock', 1, 0, p);
    expect(stat(e, S.res_lightning)).toBeCloseTo(-0.15);
    const hp = other.hp;
    hit(sim, p, e, 50);
    expect(other.hp).toBeLessThan(hp);
    const after = other.hp;
    hit(sim, p, e, 50); // internal cooldown 0.6 s
    expect(other.hp).toBe(after);
  });

  it('slow, sanded and wet change the documented stats', () => {
    const { sim, e } = lab('core_husk');
    const w = sim.world;
    applyStatusId(w, e, 'slow');
    expect(stat(e, S.moveSpeed)).toBeCloseTo(-0.35);
    cleanse(w, e);
    applyStatusId(w, e, 'sanded', 3);
    expect(stat(e, S.moveSpeed)).toBeCloseTo(-0.3);
    cleanse(w, e);
    applyStatusId(w, e, 'wet');
    expect(stat(e, S.res_lightning)).toBeCloseTo(-0.2);
    expect(stat(e, S.res_fire)).toBeCloseTo(0.15);
  });

  it('curse, vulnerable and mark increase damage taken; weaken lowers damage dealt', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    applyStatusId(w, e, 'curse');
    expect(hit(sim, p, e)).toBeCloseTo(112);
    applyStatusId(w, e, 'vulnerable');
    expect(hit(sim, p, e)).toBeCloseTo(132);
    cleanse(w, e);
    applyStatusId(w, e, 'mark');
    expect(hit(sim, p, e)).toBeCloseTo(108);
    cleanse(w, e);
    applyStatusId(w, p, 'weaken');
    expect(hit(sim, p, e)).toBeCloseTo(75);
  });

  it('mark detonates on a critical hit and is consumed', () => {
    const { sim, p, e } = lab();
    applyStatusId(sim.world, e, 'mark');
    const dmg = hit(sim, p, e, 100, PHYS, HF.ForceCrit);
    expect(dmg).toBeCloseTo(100 * 1.5 * 1.4 * 1.08);
    expect(hasStatus(e, 'mark')).toBe(false);
  });
});

describe('crowd control', () => {
  it('stun: no actions or movement, then an immunity window', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const pl = w.players[0]!;
    pl.resource = 100;
    applyStatusId(w, p, 'stun');
    const x = p.x;
    setInput(sim, 0, 1, 0, Btn.Skill1 | Btn.Attack);
    stepSec(sim, 1);
    expect(p.x).toBeCloseTo(x);
    expect(drain(sim).some((ev) => ev.t === 'cast')).toBe(false);
    stepSec(sim, 0.6);
    expect(hasStatus(p, 'stun')).toBe(false);
    expect(applyStatusId(w, p, 'stun')).toBe(false); // immune for 3 s
    stepSec(sim, 3.1);
    expect(applyStatusId(w, p, 'stun')).toBe(true);
  });

  it('freeze: stops enemies; a heavy physical hit shatters it, a light one does not', () => {
    const { sim, p, e } = lab('core_husk');
    const w = sim.world;
    e.base.add[S.maxHp] = 1000;
    refreshStats(e);
    e.hp = 1000;
    const near = target(w, 14, 9, 'core_dummy');
    applyStatusId(w, e, 'freeze', 1, 0, p);
    expect(e.cc & CC.Freeze).toBeTruthy();
    expect(hit(sim, p, e, 30)).toBeCloseTo(30); // 3 % of max hp: too light
    expect(hasStatus(e, 'freeze')).toBe(true);
    const nearHp = near.hp;
    expect(hit(sim, p, e, 100)).toBeCloseTo(150);
    expect(hasStatus(e, 'freeze')).toBe(false);
    expect(near.hp).toBeLessThan(nearHp); // ice shards
  });

  it('root: blocks movement and movement abilities but not attacks', () => {
    const { sim, p } = lab();
    const w = sim.world;
    applyStatusId(w, p, 'root');
    const x = p.x;
    setInput(sim, 0, 1, 0, Btn.Dash);
    stepN(sim, 10);
    expect(p.x).toBeCloseTo(x);
    setInput(sim, 0, 0, 0, Btn.Attack);
    stepN(sim, 5);
    expect(drain(sim).some((ev) => ev.t === 'cast' && ev.ability.includes('basic'))).toBe(true);
  });

  it('confuse inverts player movement; silence blocks skills but not basic attacks', () => {
    const { sim, p } = lab();
    const w = sim.world;
    const pl = w.players[0]!;
    pl.resource = 100;
    applyStatusId(w, p, 'confuse');
    const x = p.x;
    setInput(sim, 0, 1, 0, 0);
    stepSec(sim, 0.5);
    expect(p.x).toBeLessThan(x - 1);
    expect(sim.hud(0).moveFlags.inverted).toBe(true);
    cleanse(w, p);
    applyStatusId(w, p, 'silence');
    drain(sim);
    setInput(sim, 0, 0, 0, Btn.Skill1);
    stepN(sim, 5);
    expect(drain(sim).some((ev) => ev.t === 'cast')).toBe(false);
    expect(sim.hud(0).slots[1].usable).toBe(false);
    setInput(sim, 0, 0, 0, Btn.Attack);
    stepN(sim, 5);
    expect(drain(sim).some((ev) => ev.t === 'cast')).toBe(true);
  });

  it('blind: a player hits within 4 m, half of the farther attacks miss and say so; enemies miss at any distance', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    const hits = (src: Actor, tgt: Actor): number => {
      let n = 0;
      for (let i = 0; i < 300; i++) if (hit(sim, src, tgt, 1) > 0) n++;
      return n;
    };
    applyStatusId(w, p, 'blind', 1, 60);
    e.x = p.x + 4 + e.radius - 0.05;
    expect(hits(p, e)).toBe(300);
    e.x = p.x + 4 + e.radius + 0.5;
    drain(sim);
    const far = hits(p, e);
    expect(far).toBeGreaterThan(110);
    expect(far).toBeLessThan(190);
    const ev = drain(sim);
    expect(ev.filter((q) => q.t === 'float' && q.text === 'Verfehlt')).toHaveLength(1); // one notice, not a wall of text
    expect(ev.some((q) => q.t === 'miss')).toBe(false); // nobody dodged
    p.hp = p.maxHp = 1e6;
    e.x = p.x + 1;
    applyStatusId(w, e, 'blind', 1, 60);
    const back = hits(e, p);
    expect(back).toBeGreaterThan(110);
    expect(back).toBeLessThan(190);
  });

  it('blind: the automatic aim of a player ends at 4 m', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    e.x = p.x + 7;
    e.y = p.y;
    stepN(sim, 1);
    expect(pickEnemy(w, p, 10, 0, false)).toBe(e);
    expect(pickCluster(w, p, 10, 3)).toBe(e);
    applyStatusId(w, p, 'blind', 1, 5);
    expect(pickEnemy(w, p, 10, 0, false)).toBeNull();
    expect(pickCluster(w, p, 10, 3)).toBeNull();
    e.x = p.x + 3;
    stepN(sim, 1);
    expect(pickEnemy(w, p, 10, 0, false)).toBe(e);
  });

  it('stealth: the automatic aim does not give a hidden enemy away before 4 m', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    const near = target(w, p.x + 9, p.y, 'core_dummy');
    e.x = p.x + 7;
    applyStatusId(w, e, 'stealth', 1, 5);
    stepN(sim, 1);
    expect(pickEnemy(w, p, 12, 0, false)).toBe(near);
    expect(pickCluster(w, p, 12, 1)).toBe(near);
    e.x = p.x + 3;
    stepN(sim, 1);
    expect(pickEnemy(w, p, 12, 0, false)).toBe(e);
  });

  it('fear makes the victim run away from the source', () => {
    const { sim, p, e } = lab('core_husk');
    const w = sim.world;
    e.noAi = false;
    w.rules.aiEnabled = true;
    applyStatusId(w, e, 'fear', 1, 0, p);
    const d0 = e.x - p.x;
    stepSec(sim, 1);
    expect(e.x - p.x).toBeGreaterThan(d0 + 1.5);
    // players flee too
    const husk = target(w, p.x + 2, p.y, 'core_husk');
    applyStatusId(w, p, 'fear', 1, 0, husk);
    const px = p.x;
    stepSec(sim, 1);
    expect(p.x).toBeLessThan(px - 1.5);
  });

  it('unstoppable blocks hard CC and removes it when gained; ccResist shortens CC', () => {
    const { sim, p, e } = lab('core_husk');
    const w = sim.world;
    applyStatusId(w, p, 'root');
    applyStatusId(w, p, 'slow');
    applyStatusId(w, p, 'unstoppable');
    expect(hasStatus(p, 'root')).toBe(false);
    expect(hasStatus(p, 'slow')).toBe(true); // not a hard CC
    expect(applyStatusId(w, p, 'stun')).toBe(false);
    expect(applyStatusId(w, p, 'freeze')).toBe(false);
    e.base.add[S.ccResist] = 0.5;
    refreshStats(e);
    applyStatusId(w, e, 'stun', 1, 2);
    expect(e.st[6].t).toBeCloseTo(1);
  });
});

describe('buffs', () => {
  it('haste, might and enrage change stats; might stacks to 3', () => {
    const { sim, p } = lab();
    const w = sim.world;
    applyStatusId(w, p, 'haste');
    expect(stat(p, S.moveSpeed)).toBeCloseTo(0.25);
    expect(stat(p, S.attackSpeed)).toBeCloseTo(0.2);
    for (let i = 0; i < 5; i++) applyStatusId(w, p, 'might');
    expect(statusStacks(p, 'might')).toBe(3);
    expect(stat(p, S.power)).toBeCloseTo(0.3);
    applyStatusId(w, p, 'enrage');
    expect(stat(p, S.power)).toBeCloseTo(1.3 * 1.25 - 1);
    expect(stat(p, S.damageTaken)).toBeCloseTo(0.1);
  });

  it('fortify reduces damage taken per stack', () => {
    const { sim, p, e } = lab();
    applyStatusId(sim.world, e, 'fortify', 2);
    expect(hit(sim, p, e)).toBeCloseTo(100 * (1 - 0.24));
  });

  it('regen heals 2.5 % max hp per second', () => {
    const { sim, p } = lab();
    p.hp = p.maxHp * 0.5;
    p.base.add[S.hpRegen] = 0;
    refreshStats(p);
    applyStatusId(sim.world, p, 'regen');
    stepSec(sim, 3.05);
    expect(p.hp).toBeCloseTo(p.maxHp * 0.575, 0);
  });

  it('stealth hides from enemies, the first hit crits and breaks it', () => {
    const { sim, p, e } = lab('core_husk');
    const w = sim.world;
    p.x = 20;
    w.hash.rebuild(w.actors);
    expect(aiPickTarget(w, e, 60)).toBe(p);
    applyStatusId(w, p, 'stealth');
    expect(aiPickTarget(w, e, 60)).toBeNull();
    hit(sim, p, e, 10, PHYS, 0);
    expect(lastHit.crit).toBe(true);
    expect(hasStatus(p, 'stealth')).toBe(false);
  });

  it('invulnerable blocks damage and debuffs', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    applyStatusId(w, p, 'invulnerable');
    expect(hit(sim, e, p)).toBe(0);
    expect(applyStatusId(w, p, 'burn', 1, 0, e)).toBe(false);
    expect(sim.hud(0).buffs.some((b) => b.id === 'invulnerable' && !b.debuff)).toBe(true);
  });

  it('thorns reflects damage to melee attackers', () => {
    const { sim, p, e } = lab();
    applyStatusId(sim.world, p, 'thorns');
    const hp = e.hp;
    hit(sim, e, p, 10, PHYS, HF.NoCrit | HF.Melee);
    expect(hp - e.hp).toBeCloseTo(60);
  });

  it('barrier negates one direct hit per stack', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    applyStatusId(w, p, 'barrier', 2);
    const hp = p.hp;
    expect(hit(sim, e, p)).toBe(0);
    expect(hit(sim, e, p)).toBe(0);
    expect(hasStatus(p, 'barrier')).toBe(false);
    expect(hit(sim, e, p)).toBeGreaterThan(0);
    expect(p.hp).toBeLessThan(hp);
    expect(drain(sim).filter((ev) => ev.t === 'miss' && ev.reason === 'block').length).toBe(2);
  });

  it('blessed raises healing taken and resistances and wards off one curse', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    applyStatusId(w, p, 'blessed');
    expect(stat(p, S.healTaken)).toBeCloseTo(0.25);
    expect(stat(p, S.res_shadow)).toBeCloseTo(0.1);
    expect(applyStatusId(w, p, 'curse', 1, 0, e)).toBe(false);
    expect(hasStatus(p, 'blessed')).toBe(false);
    expect(applyStatusId(w, p, 'curse', 1, 0, e)).toBe(true);
  });
});

describe('status interactions', () => {
  it('burn thaws chill and freeze', () => {
    const { sim, p, e } = lab('core_husk');
    const w = sim.world;
    applyStatusId(w, e, 'chill', 3, 0, p);
    applyStatusId(w, e, 'burn', 1, 0, p);
    expect(hasStatus(e, 'chill')).toBe(false);
    expect(hasStatus(e, 'burn')).toBe(true);
    applyStatusId(w, e, 'freeze', 1, 0, p);
    applyStatusId(w, e, 'burn', 1, 0, p);
    expect(hasStatus(e, 'freeze')).toBe(false);
  });

  it('wet + lightning: bonus damage, chain to nearby targets, wet is consumed', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    const other = target(w, 15, 9, 'core_dummy');
    applyStatusId(w, e, 'wet');
    const hp = other.hp;
    // 1.3 interaction multiplier × 1.2 from the lowered lightning resistance
    expect(hit(sim, p, e, 100, DTYPE_INDEX.lightning)).toBeCloseTo(100 * 1.3 * 1.2);
    expect(hasStatus(e, 'wet')).toBe(false);
    expect(other.hp).toBeLessThan(hp);
  });

  it('wet + chill: one extra chill stack per application', () => {
    const { sim, p, e } = lab('core_husk');
    const w = sim.world;
    applyStatusId(w, e, 'wet');
    applyStatusId(w, e, 'chill', 1, 0, p);
    expect(statusStacks(e, 'chill')).toBe(2);
  });

  it('poison + fire: Giftbrand burst that ignites enemies around', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    const other = target(w, 14.5, 9, 'core_dummy');
    applyStatusId(w, e, 'poison', 3, 0, p);
    const hp = other.hp;
    hit(sim, p, e, 10, DTYPE_INDEX.fire);
    expect(hasStatus(e, 'poison')).toBe(false);
    expect(other.hp).toBeLessThan(hp);
    expect(hasStatus(other, 'burn')).toBe(true);
    expect(drain(sim).some((ev) => ev.t === 'vfx' && ev.fx === 'explosion_poison')).toBe(true);
  });

  it('curse amplifies burn, poison and bleed by one stack', () => {
    const { sim, p, e } = lab();
    const w = sim.world;
    applyStatusId(w, e, 'curse');
    applyStatusId(w, e, 'burn', 1, 0, p);
    applyStatusId(w, e, 'poison', 1, 0, p);
    applyStatusId(w, e, 'bleed', 1, 0, p);
    expect(statusStacks(e, 'burn')).toBe(2);
    expect(statusStacks(e, 'poison')).toBe(2);
    expect(statusStacks(e, 'bleed')).toBe(2);
  });

  it('emits status events and exposes the mask in snapshots', () => {
    const { sim, p, e } = lab();
    drain(sim);
    applyStatusId(sim.world, e, 'burn', 2, 0, p);
    const ev = drain(sim).find((x) => x.t === 'status');
    expect(ev).toMatchObject({ t: 'status', target: e.id, status: 'burn', stacks: 2, on: true });
    stepSec(sim, 4.2);
    expect(drain(sim).some((x) => x.t === 'status' && x.status === 'burn' && !x.on)).toBe(true);
  });
});
