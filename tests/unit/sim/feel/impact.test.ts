/** docs/GAME_FEEL.md §2: weight classes, knockback, flinch, stagger bar, death throw, presentation events. */
import { describe, expect, it } from 'vitest';
import { Btn, DB, drain, loadout, mkLab, place, setInput, stepN, stepSec, stateHash, target } from '../helpers';
import { ANIM_IDS, type AbilityDef, type EnemyDef } from '../../../../src/data/types';
import { finalizeRegistry } from '../../../../src/data/registry';
import type { SimEvent } from '../../../../src/sim/api';
import { Slot, Tile } from '../../../../src/sim/api';
import { resolveAbility } from '../../../../src/sim/build/ability';
import { dealDamage } from '../../../../src/sim/combat/damage';
import { HF } from '../../../../src/sim/combat/flags';
import { DEATH_THROW_M, HITSTOP_MAX, HITSTOP_MS, KNOCKBACK_M, STAGGER_ELITE, STAGGER_TIME, onDirectHit } from '../../../../src/sim/combat/impact';
import { WEIGHT_HEAVY, WEIGHT_LIGHT, WEIGHT_MEDIUM, abilityWeight } from '../../../../src/sim/combat/weight';
import { applyStatusId } from '../../../../src/sim/combat/status';
import { knockback } from '../../../../src/sim/core/collision';
import type { Actor } from '../../../../src/sim/core/entities';
import { S } from '../../../../src/sim/core/stats';
import type { GameSimImpl } from '../../../../src/sim';

type Ev<T extends SimEvent['t']> = Extract<SimEvent, { t: T }>;
const of = <T extends SimEvent['t']>(ev: SimEvent[], t: T): Ev<T>[] => ev.filter((e): e is Ev<T> => e.t === t);

const ab = (id: string, over: Partial<AbilityDef>): AbilityDef => ({
  id,
  owner: 'shared',
  name: id,
  desc: '',
  icon: 'x',
  slot: 'skill',
  cooldown: 0,
  cost: 0,
  windup: 0.1,
  recover: 0.1,
  moveFactor: 1,
  range: 2.5,
  targeting: 'enemy',
  dtype: 'physical',
  tags: ['melee'],
  anim: 'attack1',
  params: { coeff: 0.5, radius: 2.5, arc: 160 },
  script: 'melee_arc',
  ...over,
});
const foe = (id: string, over: Partial<EnemyDef> = {}): EnemyDef => ({
  ...(DB.enemies.get('core_husk') as EnemyDef),
  id,
  hp: 100000,
  ...over,
});
if (!DB.abilities.has('ti_light')) {
  DB.abilities.addAll([
    ab('ti_light', {}),
    ab('ti_medium', { params: { coeff: 1.2, radius: 2.5, arc: 160 } }),
    ab('ti_heavy', { params: { coeff: 2.2, radius: 2.5, arc: 160 } }),
    ab('ti_nopush', { params: { coeff: 2.2, radius: 2.5, arc: 160, knockback: 0 } }),
    ab('ti_far', { params: { coeff: 0.5, radius: 2.5, arc: 160, knockback: 18 } }),
  ]);
  DB.enemies.addAll([
    foe('ti_foe'),
    foe('ti_warden', { category: 'miniboss' }),
    foe('ti_brute', { category: 'brute' }),
    foe('ti_slow', { attacks: [{ ...(DB.enemies.get('core_husk') as EnemyDef).attacks[0]!, id: 'ti_slow_hit', windup: 1.4 }] }),
  ]);
  finalizeRegistry();
}

function lab(skill = 'ti_medium', cls: 'vernichter' | 'arkanistin' = 'vernichter'): GameSimImpl {
  const sim = mkLab([loadout(cls, { skills: [skill, 'ti_light', 'ti_heavy'] })]);
  place(sim, 0, 10, 9);
  const a = sim.world.players[0]!.actor;
  a.base.add[S.critChance] = -1; // no crits: exact numbers
  a.statsDirty = true;
  return sim;
}
/** One hit with skill 1 (windup 6 ticks); returns the events of the hit tick. */
function strike(sim: GameSimImpl): SimEvent[] {
  sim.command(0, { c: 'cast', slot: Slot.Skill1 });
  stepN(sim, 5);
  drain(sim);
  for (let i = 0; i < 4; i++) {
    sim.step();
    const ev = drain(sim);
    if (of(ev, 'damage').length > 0) return ev;
  }
  throw new Error('no hit');
}
const brains = (sim: GameSimImpl): void => {
  sim.world.rules.aiEnabled = true;
  sim.world.rules.godmode = true;
};

describe('weight classes', () => {
  const w = (over: Partial<AbilityDef>, step = 0): number => abilityWeight(resolveAbility(ab('x', over), []), step);
  it('derives them from windup, coefficient, slot and channel', () => {
    expect(w({ slot: 'basic', windup: 0.1 })).toBe(WEIGHT_LIGHT);
    expect(w({ slot: 'basic', windup: 0.18 })).toBe(WEIGHT_MEDIUM);
    expect(w({ slot: 'basic', windup: 0.26 })).toBe(WEIGHT_HEAVY);
    expect(w({ slot: 'basic', windup: 0.26, tags: ['ranged'] })).toBe(WEIGHT_MEDIUM);
    expect(w({ params: { coeff: 0.6 } })).toBe(WEIGHT_LIGHT);
    expect(w({ params: { coeff: 1.3 } })).toBe(WEIGHT_MEDIUM);
    expect(w({ params: { coeff: 2.4 } })).toBe(WEIGHT_HEAVY);
    expect(w({ params: { coeff: 3, channel: 2 } })).toBe(WEIGHT_LIGHT);
    expect(w({ slot: 'ultimate', params: {} })).toBe(WEIGHT_HEAVY);
  });
  it('makes combo finishers one class heavier and obeys the overrides', () => {
    const basic = { slot: 'basic', windup: 0.1 } as const;
    expect(w({ ...basic, params: { coeff: 0.5, coeff3: 1 } }, 1)).toBe(WEIGHT_LIGHT);
    expect(w({ ...basic, params: { coeff: 0.5, coeff3: 1 } }, 2)).toBe(WEIGHT_MEDIUM);
    expect(w({ ...basic, params: { coeff: 0.5, finisherCoeff: 1, comboHits: 2 } }, 1)).toBe(WEIGHT_MEDIUM);
    expect(w({ ...basic, params: { coeff: 0.5, coeff3: 0.5 } }, 2)).toBe(WEIGHT_LIGHT);
    expect(w({ ...basic, params: { coeff: 0.5, weight: 3 } })).toBe(WEIGHT_HEAVY);
    expect(w({ ...basic, params: { coeff: 0.5, coeff3: 1, finisherWeight: 3 } }, 2)).toBe(WEIGHT_HEAVY);
  });
});

describe('knockback', () => {
  it('pushes 0.3 / 0.6 / 1 m by weight in hit direction, eased out within 0.3 s', () => {
    for (const [skill, weight] of [
      ['ti_light', 0],
      ['ti_medium', 1],
      ['ti_heavy', 2],
    ] as const) {
      const sim = lab(skill);
      const e = target(sim.world, 11.6, 9.6, 'ti_foe');
      const dir = Math.atan2(e.y - 9, e.x - sim.world.players[0]!.actor.x);
      strike(sim);
      const x = e.x;
      const y = e.y;
      const x0 = 11.6;
      const y0 = 9.6;
      stepN(sim, 6);
      const early = Math.hypot(e.x - x0, e.y - y0);
      stepN(sim, 12);
      const all = Math.hypot(e.x - x0, e.y - y0);
      expect(all).toBeGreaterThan(KNOCKBACK_M[weight] * 0.93);
      expect(all).toBeLessThan(KNOCKBACK_M[weight] * 1.02);
      expect(early).toBeGreaterThan(all * 0.75); // fast start, soft end
      expect(Math.atan2(e.y - y0, e.x - x0)).toBeCloseTo(dir, 1);
      stepN(sim, 10);
      expect(e.kx).toBe(0);
      void x;
      void y;
    }
  });

  it('an ability can push further or not at all; the weaker push never replaces the stronger one', () => {
    const sim = lab('ti_far');
    const e = target(sim.world, 11.8, 9, 'ti_foe');
    strike(sim);
    stepSec(sim, 0.5);
    expect(e.x - 11.8).toBeGreaterThan(1.9);
    const sim2 = lab('ti_nopush');
    const e2 = target(sim2.world, 11.8, 9, 'ti_foe');
    strike(sim2);
    stepSec(sim2, 0.5);
    expect(e2.x).toBeCloseTo(11.8, 5);
    knockback(e2, 0, 9, 18);
    const v = e2.kx;
    knockback(e2, 0, 9, 3);
    expect(e2.kx).toBe(v);
  });

  it('stops at walls and pit edges; elites, wardens and unstoppable enemies hold their ground', () => {
    for (const block of [Tile.Wall, Tile.Pit] as const) {
      const sim = lab('ti_far');
      for (let y = 0; y < sim.layout.h; y++) sim.world.setTile(13, y, block);
      const e = target(sim.world, 12, 9, 'ti_foe');
      strike(sim);
      stepSec(sim, 0.4);
      expect(e.x).toBeLessThanOrEqual(13 - e.radius + 1e-6);
      expect(e.x).toBeGreaterThan(12.2);
      expect(e.kx).toBe(0);
    }
    const sim = lab('ti_heavy');
    const elite = target(sim.world, 11.8, 9, 'ti_foe', { elite: true });
    const warden = target(sim.world, 11.8, 10, 'ti_warden');
    const still = target(sim.world, 11.8, 8, 'ti_foe');
    applyStatusId(sim.world, still, 'unstoppable', 1, 5);
    strike(sim);
    stepSec(sim, 0.4);
    expect([elite.x, warden.x, still.x]).toEqual([11.8, 11.8, 11.8]);
  });
});

describe('flinch', () => {
  const windup = (sim: GameSimImpl, e: Actor): void => {
    for (let i = 0; i < 400 && e.ai!.state !== 1; i++) sim.step();
    expect(e.ai!.state).toBe(1);
    stepN(sim, 3);
  };
  const smack = (sim: GameSimImpl, e: Actor, coeff: number, weight: number): void => {
    const p = sim.world.players[0]!.actor;
    const wd = p.stats[S.weaponDamage];
    // through the pipeline, as any script would do it
    dealDamage(sim.world, p, e, wd * coeff, 0, HF.Melee | HF.Skill, weight === 2 ? 'ti_heavy' : 'ti_light', null);
  };

  it('stops a normal enemy, interrupts a light windup and shows the hit pose', () => {
    const sim = lab();
    brains(sim);
    const e = target(sim.world, 11.4, 9, 'ti_foe', { noAi: false });
    windup(sim, e);
    drain(sim);
    smack(sim, e, 0.5, 0);
    expect(e.ai!.state).toBe(0);
    expect(e.anim).toBe(ANIM_IDS.indexOf('hit'));
    expect(e.flinchT).toBeGreaterThan(0.1);
    expect(of(drain(sim), 'telegraphEnd').length).toBe(1);
  });

  it('never stun-locks: under permanent fire the enemy still gets attacks off', () => {
    const sim = lab();
    brains(sim);
    const e = target(sim.world, 11.4, 9, 'ti_foe', { noAi: false });
    let fired = 0;
    let prev = 0;
    for (let i = 0; i < 60 * 12; i++) {
      if (i % 12 === 0) smack(sim, e, 0.01, 0); // five light hits per second
      sim.step();
      place(sim, 0, e.x - 1.4, e.y); // stay in its face
      if (prev === 1 && (e.ai!.state === 2 || e.ai!.state === 3)) fired++;
      prev = e.ai!.state;
    }
    expect(fired).toBeGreaterThanOrEqual(3);
  });

  it('long windups are only interrupted by nothing lighter than they are; elites never flinch', () => {
    const sim = lab();
    brains(sim);
    const slow = target(sim.world, 11.4, 9, 'ti_slow', { noAi: false });
    windup(sim, slow);
    smack(sim, slow, 0.01, 2);
    expect(slow.ai!.state).toBe(1);
    const sim2 = lab();
    brains(sim2);
    const elite = target(sim2.world, 11.4, 9, 'ti_foe', { noAi: false, elite: true });
    windup(sim2, elite);
    smack(sim2, elite, 0.5, 2);
    expect(elite.ai!.state).toBe(1);
    expect(elite.flinchT).toBe(0);
    expect(elite.stagger).toBeGreaterThan(0);
    const brute = target(sim2.world, 14, 9, 'ti_brute');
    smack(sim2, brute, 0.5, 0);
    expect(brute.flinchT).toBe(0);
    smack(sim2, brute, 0.5, 2);
    expect(brute.flinchT).toBeGreaterThan(0);
  });
});

describe('stagger bar', () => {
  function pound(sim: GameSimImpl, e: Actor, max = 80): number {
    const p = sim.world.players[0]!.actor;
    let n = 0;
    while (e.staggerT <= 0 && n < max) {
      dealDamage(sim.world, p, e, p.stats[S.weaponDamage], 0, HF.Melee | HF.Skill, 'ti_medium', null);
      n++;
      sim.step();
    }
    return n;
  }

  it('fills with the attack coefficient, breaks for 1.5 s, cancels the attack, takes 20 % more and becomes tougher', () => {
    const sim = lab();
    brains(sim);
    const e = target(sim.world, 11.4, 9, 'ti_foe', { noAi: false, elite: true });
    for (let i = 0; i < 400 && e.ai!.state !== 1; i++) sim.step();
    drain(sim);
    const p = sim.world.players[0]!.actor;
    const normal = dealDamage(sim.world, p, e, 100, 0, HF.Melee | HF.Proc, null, null);
    const n = pound(sim, e);
    expect(n).toBe(STAGGER_ELITE); // coefficient 1, medium weight = 1 per hit
    const ev = of(drain(sim), 'stagger');
    expect(ev.filter((x) => x.state === 'fill').length).toBeGreaterThan(10);
    expect(ev.at(-1)).toMatchObject({ state: 'break', value: 1, dur: STAGGER_TIME, ent: e.id });
    expect(e.anim).toBe(ANIM_IDS.indexOf('stunned'));
    expect(e.ai!.state).toBe(0);
    expect(dealDamage(sim.world, p, e, 100, 0, HF.Melee | HF.Proc, null, null)).toBeCloseTo(normal * 1.2);
    const x = e.x;
    let ticks = 0;
    while (e.staggerT > 0) {
      sim.step();
      ticks++;
      expect(e.ai!.state).toBe(0);
    }
    expect(ticks / 60).toBeCloseTo(STAGGER_TIME, 1);
    expect(e.x).toBeCloseTo(x, 1);
    expect(of(drain(sim), 'stagger').some((s) => s.state === 'end')).toBe(true);
    expect(pound(sim, e)).toBeGreaterThan(n);
  });

  it('drains when the enemy is left alone', () => {
    const sim = lab();
    brains(sim);
    const e = target(sim.world, 25, 15, 'ti_foe', { noAi: false, elite: true });
    const p = sim.world.players[0]!.actor;
    for (let i = 0; i < 8; i++) dealDamage(sim.world, p, e, p.stats[S.weaponDamage], 0, HF.Melee | HF.Skill, 'ti_medium', null);
    const v = e.stagger;
    stepSec(sim, 3);
    expect(e.stagger).toBe(v);
    stepSec(sim, 9);
    expect(e.stagger).toBe(0);
  });

  it('breaks a raised guard: frontal hits are blocked first, afterwards the guard stays down', () => {
    const sim = lab();
    brains(sim);
    const e = target(sim.world, 11.4, 9, 'ti_foe', { noAi: false });
    e.ai!.guardHalf = 1.2;
    e.ai!.guardMul = 0.3;
    e.facing = Math.PI;
    const p = sim.world.players[0]!.actor;
    const blocked = dealDamage(sim.world, p, e, 100, 0, HF.Melee | HF.Skill, 'ti_medium', null);
    expect(e.flinchT).toBe(0); // the guard holds
    pound(sim, e);
    while (e.staggerT > 0) sim.step();
    e.facing = Math.atan2(p.y - e.y, p.x - e.x);
    const open = dealDamage(sim.world, p, e, 100, 0, HF.Melee | HF.Skill, 'ti_medium', null);
    expect(open).toBeGreaterThan(blocked * 3);
  });

  it('is not spent on committed or invulnerable phases: the break waits', () => {
    const sim = lab();
    brains(sim);
    const e = target(sim.world, 11.4, 9, 'ti_foe', { noAi: false, elite: true });
    e.stagger = 1000;
    e.invulnT = 0.5;
    stepN(sim, 10);
    expect(e.staggerT).toBe(0);
    stepSec(sim, 0.6);
    expect(e.staggerT).toBeGreaterThan(0);
  });
});

describe('death throw', () => {
  it('throws the corpse in hit direction and announces it', () => {
    const sim = lab('ti_heavy');
    const e = target(sim.world, 11.8, 9, 'core_husk', { hpMul: 0.01 });
    const ev = strike(sim);
    const d = of(ev, 'death')[0]!;
    expect(d.dir).toBeCloseTo(0, 1);
    expect(d.force).toBeCloseTo(DEATH_THROW_M[2]);
    stepN(sim, 20);
    expect(e.alive).toBe(false);
    expect(e.x - 11.8).toBeGreaterThan(DEATH_THROW_M[2] * 0.9);
  });

  it('a damage-over-time kill has no direction', () => {
    const sim = lab();
    const e = target(sim.world, 13, 9, 'core_husk', { hpMul: 0.01 });
    dealDamage(sim.world, sim.world.players[0]!.actor, e, 500, 0, HF.Dot | HF.Proc, null, null);
    const d = of(drain(sim), 'death')[0]!;
    expect(d.dir).toBeUndefined();
    expect(e.kx).toBe(0);
  });
});

describe('presentation events', () => {
  it('one swing through several enemies = one impact, one hitstop, one kick; every hit carries direction and weight', () => {
    const sim = lab('ti_heavy');
    const foes = [8.2, 9, 9.8].map((y) => target(sim.world, 11.6, y, 'ti_foe'));
    const ev = strike(sim);
    const im = of(ev, 'impact');
    expect(im.length).toBe(1);
    expect(im[0]).toMatchObject({ player: 0, weight: 2, hits: 3, kills: 0, melee: true, dtype: 'physical', ability: 'ti_heavy' });
    expect(im[0]!.dir).toBeCloseTo(0, 1);
    const hs = of(ev, 'hitstop');
    expect(hs.length).toBe(1);
    expect(hs[0]!.ms).toBe(HITSTOP_MS[2]);
    expect(hs[0]!.ent).toBe(sim.world.players[0]!.actor.id);
    expect([...hs[0]!.targets!].sort()).toEqual(foes.map((f) => f.id).sort());
    const sh = of(ev, 'shake');
    expect(sh.length).toBe(1);
    expect(sh[0]).toMatchObject({ player: 0 });
    expect(sh[0]!.dir).toBeCloseTo(0, 1);
    for (const d of of(ev, 'damage')) {
      expect(d.weight).toBe(2);
      expect(d.dir).toBeDefined();
    }
    expect(of(ev, 'vfx').filter((v) => v.fx === 'hit_physical').length).toBe(3);
  });

  it('light hits: short hitstop, no shake; damage over time and procs: nothing', () => {
    const sim = lab('ti_light');
    const e = target(sim.world, 11.6, 9, 'ti_foe');
    const ev = strike(sim);
    expect(of(ev, 'hitstop')[0]!.ms).toBe(HITSTOP_MS[0]);
    expect(of(ev, 'shake').length).toBe(0);
    const p = sim.world.players[0]!.actor;
    dealDamage(sim.world, p, e, 10, 0, HF.Dot | HF.Proc, 'ti_light', null);
    dealDamage(sim.world, p, e, 10, 0, HF.Proc, 'ti_light', null);
    sim.step();
    expect(drain(sim).filter((x) => x.t === 'impact' || x.t === 'hitstop').length).toBe(0);
  });

  it('crits stop longer, never beyond the cap', () => {
    const sim = lab();
    const p = sim.world.players[0]!.actor;
    const e = target(sim.world, 11.6, 9, 'ti_foe');
    dealDamage(sim.world, p, e, 10, 0, HF.Melee | HF.Skill | HF.ForceCrit, 'ti_light', null);
    sim.step();
    expect(of(drain(sim), 'hitstop')[0]!.ms).toBe(60);
    dealDamage(sim.world, p, e, 10, 0, HF.Melee | HF.Skill | HF.ForceCrit, 'ti_heavy', null);
    sim.step();
    expect(of(drain(sim), 'hitstop')[0]!.ms).toBe(Math.min(HITSTOP_MAX, HITSTOP_MS[2] + 18));
  });

  it('elite kills and the last enemy of a fight ask for slow motion once', () => {
    const sim = lab('ti_heavy');
    const w = sim.world;
    w.setPhase('combat');
    target(w, 11.6, 8.6, 'core_husk', { hpMul: 0.01 });
    target(w, 11.6, 9.4, 'core_husk', { hpMul: 0.01 });
    const far = target(w, 20, 9, 'core_husk', { hpMul: 0.01 });
    expect(of(strike(sim), 'slowmo').length).toBe(0); // one is still standing
    drain(sim);
    dealDamage(w, w.players[0]!.actor, far, 500, 0, HF.Skill, 'ti_light', null);
    sim.step();
    expect(of(drain(sim), 'slowmo')).toMatchObject([{ reason: 'lastEnemy', ent: far.id }]);
    const elite = target(w, 12, 9, 'core_husk', { elite: true, hpMul: 0.01 });
    target(w, 20, 9, 'core_husk');
    dealDamage(w, w.players[0]!.actor, elite, 5000, 0, HF.Skill, 'ti_light', null);
    sim.step();
    expect(of(drain(sim), 'slowmo')).toMatchObject([{ reason: 'elite', dur: 0.15 }]);
  });

  it('own damage: one directed shake for the player who was hit', () => {
    const sim = lab();
    const p = sim.world.players[0]!.actor;
    const e = target(sim.world, 13, 9, 'ti_foe');
    dealDamage(sim.world, e, p, 30, 0, HF.Melee, null, null);
    sim.step();
    const sh = of(drain(sim), 'shake');
    expect(sh).toMatchObject([{ player: 0, hurt: true }]);
    expect(Math.abs(sh[0]!.dir!)).toBeCloseTo(Math.PI, 1);
  });

  it('never slows the simulation: hitstop and slow motion do not change a single tick of the co-op partner', () => {
    const run = (fightFirst: boolean): number[] => {
      const sim = mkLab([loadout('vernichter', { skills: ['ti_heavy', 'ti_light', 'ti_medium'] }), loadout('arkanistin')]);
      place(sim, 0, 10, 9);
      const b = place(sim, 1, 5, 15);
      if (fightFirst) target(sim.world, 11.6, 9, 'ti_foe', { elite: true });
      setInput(sim, 0, 0, 0, fightFirst ? Btn.Attack : 0);
      setInput(sim, 1, 1, 0);
      const xs: number[] = [];
      for (let i = 0; i < 90; i++) {
        sim.step();
        xs.push(b.x);
      }
      return xs;
    };
    expect(run(true)).toEqual(run(false));
  });

  it('is deterministic', () => {
    const run = (): string => {
      const sim = lab('ti_medium');
      brains(sim);
      for (let i = 0; i < 6; i++) target(sim.world, 12 + i * 0.6, 7 + i, i === 3 ? 'ti_warden' : 'ti_foe', { noAi: false });
      setInput(sim, 0, 0.6, 0.2, Btn.Attack | Btn.Skill1);
      stepSec(sim, 8);
      return stateHash(sim);
    };
    expect(run()).toBe(run());
  });
});
void onDirectHit;
