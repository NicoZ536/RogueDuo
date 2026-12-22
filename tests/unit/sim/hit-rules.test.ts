/** Regressions around single hits: avoided hits, killing blows, nested hits, stealth openers, props, DoT ticks, charges. */
import { describe, expect, it } from 'vitest';
import { DB, drain, loadout, mkLab, place, stepN, stepSec, target } from './helpers';
import type { SimEvent } from '../../../src/sim/api';
import type { GameSimImpl } from '../../../src/sim';
import { spawnProjectile } from '../../../src/sim/abilities/projectiles';
import { spawnZone, stepZones } from '../../../src/sim/abilities/zones';
import { rawBlast } from '../../../src/sim/ai/patterns/lib';
import { addBuff, buffStacks, findBuff, removeSpentBuffs } from '../../../src/sim/combat/buffs';
import { addShield, dealDamage, lastHit } from '../../../src/sim/combat/damage';
import { HF } from '../../../src/sim/combat/flags';
import { applyStatusId, hasStatus, refreshStats, statusStacks } from '../../../src/sim/combat/status';
import { buildTriggers } from '../../../src/sim/combat/triggers';
import { redirectDamage } from '../../../src/sim/coop/pact';
import { synergyOnAbilityAt } from '../../../src/sim/coop/synergy';
import type { Actor, StatusOnHit } from '../../../src/sim/core/entities';
import { DTYPE_INDEX, S } from '../../../src/sim/core/stats';
import { STATUS_IDS } from '../../../src/shared/ids';

const PHYS = DTYPE_INDEX.physical;
const FREEZE: readonly StatusOnHit[] = [{ status: 'freeze', idx: STATUS_IDS.indexOf('freeze'), chance: 1, stacks: 1, duration: 1 }];
DB.enemies.add({ ...DB.enemies.get('core_husk'), id: 't_hr_nofreeze', statusImmune: ['freeze'], resist: {} });
DB.enemies.add({ ...DB.enemies.get('core_husk'), id: 't_hr_plain', resist: {} });
DB.props.add({ id: 't_hr_crate', visual: 'crate', radius: 0.5, destructible: { hp: 500 } });

function lab(classes: ('vernichter' | 'arkanistin' | 'druidin')[] = ['vernichter']): { sim: GameSimImpl; w: GameSimImpl['world']; a: Actor; b: Actor } {
  const sim = mkLab(classes.map((c) => loadout(c)));
  for (let i = 0; i < classes.length; i++) {
    const p = place(sim, i, 8, 9 + i * 2);
    p.base.add[S.critChance] = 0;
    p.base.add[S.weaponDamage] = 100;
    p.base.add[S.dodge] = 0;
    refreshStats(p);
    p.hp = p.maxHp;
  }
  sim.world.rules.godmode = false;
  drain(sim);
  const b = sim.world.players[1]?.actor ?? sim.world.players[0]!.actor;
  b.godmode = false;
  sim.world.players[0]!.actor.godmode = false;
  return { sim, w: sim.world, a: sim.world.players[0]!.actor, b };
}
function foe(w: GameSimImpl['world'], x: number, y: number, hp = 1e6, def = 't_hr_plain'): Actor {
  const e = target(w, x, y, def);
  e.base.add[S.maxHp] = hp;
  e.base.add[S.armor] = 0;
  refreshStats(e);
  e.maxHp = e.hp = hp;
  return e;
}
const syns = (ev: SimEvent[]): string[] => ev.flatMap((e) => (e.t === 'synergy' ? [e.id] : []));

describe('avoided hits land with nothing', () => {
  /** An enemy bolt with freeze and a push; returns what the player suffered. */
  function bolt(prepare: (p: Actor, w: GameSimImpl['world']) => void): { p: Actor; hp: number; moved: number; calls: boolean[] } {
    const { sim, w, a } = lab();
    const e = foe(w, 14, 9);
    prepare(a, w);
    const hp = a.hp;
    const x = a.x;
    const calls: boolean[] = [];
    const pr = spawnProjectile(w, DB.projectiles.all()[0], e, 10, 9, Math.PI, 5, 'physical');
    Object.assign(pr, { lobbed: false, homing: 0, returns: false, bounces: 0, pierce: 0, explodeRadius: 0, onHit: null, speed: 12, vx: -12, vy: 0, life: 2, maxLife: 2 });
    pr.x = 9.5;
    pr.y = 9;
    pr.statuses = FREEZE;
    pr.knockback = 12;
    pr.onHitFn = (_w, _p, _a, _dealt, avoided) => void calls.push(avoided);
    stepN(sim, 40);
    return { p: a, hp: hp - a.hp, moved: Math.abs(a.x - x), calls };
  }

  it('projectile: a barrier stack and a dodge stop status and knockback; shields do not', () => {
    const plain = bolt(() => undefined);
    expect(plain.hp).toBeGreaterThan(0);
    expect(plain.moved).toBeGreaterThan(0.5);
    expect(hasStatus(plain.p, 'freeze')).toBe(true);

    const barrier = bolt((p, w) => void applyStatusId(w, p, 'barrier', 1, 0, p));
    expect(hasStatus(barrier.p, 'barrier')).toBe(false); // used up
    expect(barrier.hp).toBe(0);
    expect(barrier.moved).toBe(0);
    expect(hasStatus(barrier.p, 'freeze')).toBe(false);

    const dodge = bolt((p) => {
      p.base.add[S.dodge] = 5;
      refreshStats(p);
      p.stats[S.dodge] = 1;
    });
    expect(dodge.hp).toBe(0);
    expect(dodge.moved).toBe(0);
    expect(hasStatus(dodge.p, 'freeze')).toBe(false);

    const shield = bolt((p, w) => void addShield(w, p, p, 1000, 10));
    expect(shield.hp).toBe(0);
    expect(shield.moved).toBeGreaterThan(0.5);
    expect(hasStatus(shield.p, 'freeze')).toBe(true);
    // scripts count every actor reached and learn whether the hit was avoided
    expect([plain.calls, barrier.calls, dodge.calls, shield.calls]).toEqual([[false], [true], [true], [false]]);
  });

  it('enemy blasts: a barrier stack stops status and knockback', () => {
    for (const guarded of [false, true]) {
      const { sim, w, a } = lab();
      const e = foe(w, 12, 9);
      if (guarded) applyStatusId(w, a, 'barrier', 1, 0, a);
      const x = a.x;
      const d = rawBlast(w, 0.05, e, 0, 9, 9, 3, 5, 'physical', null, FREEZE, null);
      d.knockback = 12;
      stepN(sim, 40);
      expect(hasStatus(a, 'barrier')).toBe(false);
      expect(hasStatus(a, 'freeze')).toBe(!guarded);
      expect(Math.abs(a.x - x) > 0.3).toBe(!guarded);
    }
  });
});

describe('killing blows', () => {
  it('still trigger status_hit synergies, once, and the burst reaches the neighbours', () => {
    const { sim, w, a, b } = lab(['vernichter', 'arkanistin']);
    const weak = foe(w, 12, 9, 20);
    const near = foe(w, 13.5, 9);
    applyStatusId(w, weak, 'freeze', 1, 0, b);
    drain(sim);
    const energy = w.soulEnergy;
    dealDamage(w, a, weak, 100, PHYS, HF.Melee | HF.NoCrit, null, ['melee']);
    expect(weak.alive).toBe(false);
    const ev = drain(sim);
    expect(syns(ev)).toEqual(['eisbrecher']);
    expect(ev.filter((e) => e.t === 'death').length).toBe(1);
    expect(w.counters.kills).toBe(1);
    expect(near.hp).toBeLessThan(near.maxHp);
    expect(w.soulEnergy - energy).toBeGreaterThanOrEqual(DB.synergies.get('eisbrecher').soulEnergy);
  });

  it('Kettenblitz jumps on from the victim', () => {
    const { sim, w, a, b } = lab(['vernichter', 'arkanistin']);
    const weak = foe(w, 12, 9, 20);
    const far = foe(w, 17, 9); // outside of the 1.5 m start radius, inside the 7 m jump
    applyStatusId(w, weak, 'chill', 1, 0, b);
    drain(sim);
    dealDamage(w, a, weak, 100, DTYPE_INDEX.lightning, HF.NoCrit, null, null);
    expect(syns(drain(sim))).toEqual(['kettenblitz']);
    expect(far.hp).toBeLessThan(far.maxHp);
  });

  it('statuses that ended before the kill do not count', () => {
    const { sim, w, a, b } = lab(['vernichter', 'arkanistin']);
    const weak = foe(w, 12, 9, 20);
    applyStatusId(w, weak, 'freeze', 1, 0.2, b);
    stepSec(sim, 0.4);
    drain(sim);
    dealDamage(w, a, weak, 100, PHYS, HF.Melee | HF.NoCrit, null, ['melee']);
    expect(syns(drain(sim))).toEqual([]);
  });

  it('lastHit describes the hit itself, not the damage it triggered', () => {
    const { w, a } = lab();
    const weak = foe(w, 12, 9, 20);
    const other = foe(w, 13, 9);
    const scene = w.scene as { onActorDeath?: unknown };
    const old = scene.onActorDeath;
    scene.onActorDeath = (): void => void dealDamage(w, a, other, 7, PHYS, HF.Proc | HF.NoCrit, null, null);
    dealDamage(w, a, weak, 100, PHYS, HF.ForceCrit, null, null);
    scene.onActorDeath = old;
    expect(other.hp).toBeLessThan(other.maxHp);
    expect(lastHit).toMatchObject({ killed: true, crit: true, avoided: false });
    expect(lastHit.amount).toBeGreaterThan(100);
  });
});

describe('synergies', () => {
  function storm(own: boolean[], enemies: boolean): { ev: SimEvent[]; energy: number; count: number; triggered: number } {
    const { sim, w, a, b } = lab(['vernichter', 'arkanistin']);
    if (enemies) foe(w, 13, 9);
    for (const mine of own) spawnZone(w, DB.zones.get('wind_zone'), mine ? a : b, 13, 9);
    // items and boons may pay extra energy per synergy
    const p = w.players[0]!;
    p.build.triggers.push({ def: { id: 't_hr_syn', on: 'onSynergy', effects: [{ op: 'soulEnergy', amount: 5 }, { op: 'buff', id: 't_hr_syn', stats: [], duration: 9, target: 'self' }] }, id: 't_hr_syn', scale: 1 });
    buildTriggers(p);
    drain(sim);
    expect(synergyOnAbilityAt(w, 0, a, ['lightning'], 13, 9, 1)).toBe(true);
    return { ev: drain(sim), energy: w.soulEnergy, count: w.counters.synergies, triggered: buffStacks(a, 't_hr_syn') };
  }

  it('without a living enemy: effects and triggers run, but no soul energy and no progress', () => {
    const full = storm([true], true);
    expect(full.energy).toBeGreaterThan(5);
    expect(full.count).toBe(1);
    expect(full.ev.some((e) => e.t === 'progress' && e.ev.p === 'synergy')).toBe(true);
    const empty = storm([true], false);
    expect(syns(empty.ev)).toEqual(['gewittersturm']);
    expect(empty.energy).toBe(0);
    expect(empty.count).toBe(0);
    expect(empty.triggered).toBe(1);
    expect(empty.ev.some((e) => e.t === 'progress')).toBe(false);
  });

  it("the partner's zone wins over an own one, in either order", () => {
    const players = (own: boolean[]): number[] => storm(own, true).ev.flatMap((e) => (e.t === 'synergy' ? [e.players] : []));
    expect(players([true, false])).toEqual([3]);
    expect(players([false, true])).toEqual([3]);
    expect(players([true])).toEqual([1]);
  });

  it('zone_zone: overlapping zones of both players win over two own ones', () => {
    const { sim, w, a, b } = lab(['vernichter', 'arkanistin']);
    foe(w, 13, 9);
    spawnZone(w, DB.zones.get('fire_field'), a, 13, 9);
    spawnZone(w, DB.zones.get('ice_field'), a, 13, 9);
    spawnZone(w, DB.zones.get('ice_field'), b, 13, 9);
    drain(sim);
    stepSec(sim, 0.3);
    const ev = drain(sim).filter((e) => e.t === 'synergy');
    expect(ev.length).toBe(1);
    expect(ev[0]).toMatchObject({ id: 'dampfexplosion', players: 3 });
  });
});

describe('statuses', () => {
  it('chill on a freeze-immune target stays at its cap instead of being eaten', () => {
    const { w, a } = lab();
    const e = foe(w, 12, 9, 1e6, 't_hr_nofreeze');
    const seen: number[] = [];
    for (let i = 0; i < 7; i++) {
      applyStatusId(w, e, 'chill', 1, 0, a);
      seen.push(statusStacks(e, 'chill'));
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 5, 5]);
    expect(hasStatus(e, 'freeze')).toBe(false);
  });

  it('chill during the immunity window after a freeze is kept; the next one after it freezes', () => {
    const { sim, w, a } = lab();
    const e = foe(w, 12, 9);
    applyStatusId(w, e, 'chill', 5, 0, a);
    expect(hasStatus(e, 'freeze')).toBe(true);
    stepSec(sim, 2.2); // thawed, 5 s immune
    for (let i = 0; i < 6; i++) applyStatusId(w, e, 'chill', 1, 0, a);
    expect(statusStacks(e, 'chill')).toBe(5);
    stepSec(sim, 3);
    applyStatusId(w, e, 'chill', 1, 0, a);
    stepSec(sim, 2.2);
    applyStatusId(w, e, 'chill', 1, 0, a);
    expect(hasStatus(e, 'freeze')).toBe(true);
    expect(statusStacks(e, 'chill')).toBe(0);
  });

  it('a damage over time effect gets every tick of its duration, the last one included', () => {
    const ticks = (id: 'burn' | 'bleed' | 'poison', dur: number): number => {
      const { sim, w, a } = lab();
      const e = foe(w, 12, 9);
      applyStatusId(w, e, id, 1, dur, a);
      drain(sim);
      let n = 0;
      for (let i = 0; i < 60 * 12; i++) {
        sim.step();
        for (const ev of drain(sim)) if (ev.t === 'damage' && ev.target === e.id) n++;
      }
      expect(hasStatus(e, id)).toBe(false);
      return n;
    };
    expect(ticks('burn', 4)).toBe(8);
    expect(ticks('burn', 1)).toBe(2);
    expect(ticks('burn', 1.2)).toBe(2);
    expect(ticks('bleed', 5)).toBe(10);
    expect(ticks('poison', 6)).toBe(6);
  });
});

describe('stealth', () => {
  it('zone ticks and procs neither end it nor take the guaranteed crit; the next own hit does', () => {
    const { w, a } = lab(['druidin']);
    const e = foe(w, 12, 9);
    applyStatusId(w, a, 'stealth', 1, 5, a);
    for (const hf of [HF.Zone | HF.Aoe, HF.Zone | HF.TickHit, HF.Proc]) {
      dealDamage(w, a, e, 10, PHYS, hf, null, null);
      expect(lastHit.crit).toBe(false);
      expect(hasStatus(a, 'stealth')).toBe(true);
    }
    dealDamage(w, a, e, 10, PHYS, HF.Melee, null, null);
    expect(lastHit.crit).toBe(true);
    expect(hasStatus(a, 'stealth')).toBe(false);
  });
});

describe('piercing projectiles and props', () => {
  function flight(over: Record<string, unknown>): { prop: number; enemy: number } {
    const { sim, w, a } = lab();
    const c = w.spawnProp();
    c.def = DB.props.get('t_hr_crate') as typeof c.def;
    c.x = 11;
    c.y = 9;
    c.radius = 0.5;
    c.hp = c.maxHp = 500;
    const e = foe(w, 14, 9);
    const pr = spawnProjectile(w, DB.projectiles.all()[0], a, 9, 9, 0, 10, 'physical');
    Object.assign(pr, { lobbed: false, homing: 0, returns: false, bounces: 0, explodeRadius: 0, onHit: null, speed: 12, vx: 12, vy: 0, life: 1, maxLife: 1, ...over });
    stepSec(sim, 1.2);
    return { prop: 500 - c.hp, enemy: e.maxHp - e.hp };
  }

  it('hit a prop once per flight and reach what stands behind it', () => {
    const p3 = flight({ pierce: 3 });
    expect(p3.prop).toBeCloseTo(10);
    expect(p3.enemy).toBeGreaterThan(0);
    expect(flight({ pierce: -1 }).prop).toBeCloseTo(10);
  });
  it('the explosion spares the prop that was struck directly, like actors', () => {
    expect(flight({ pierce: 0, explodeRadius: 2 }).prop).toBeCloseTo(10);
  });
});

describe('small rules', () => {
  it('damage redirected to an invulnerable partner is swallowed', () => {
    const { w, a, b } = lab(['vernichter', 'arkanistin']);
    const hp = b.hp;
    addShield(w, b, b, 30, 10);
    const shield = b.shield;
    b.invulnT = 5;
    redirectDamage(w, b, 50, a);
    expect(b.hp).toBe(hp);
    expect(b.shield).toBe(shield);
    b.invulnT = 0;
    redirectDamage(w, b, 50, a);
    expect(b.shield).toBe(0);
    expect(b.hp).toBeLessThan(hp);
  });

  it('a charge gained after the consuming hit of the same tick is kept as a new one', () => {
    const { a } = lab();
    addBuff(a, 't_charge', '', '', [], 8, 5);
    addBuff(a, 't_charge', '', '', [], 8, 5);
    findBuff(a, 't_charge')!.spent = true;
    addBuff(a, 't_charge', '', '', [], 8, 5);
    removeSpentBuffs(a);
    expect(buffStacks(a, 't_charge')).toBe(1);
  });

  it('a zone tick stopped by a barrier stack applies no status', () => {
    const { w, a } = lab();
    const e = foe(w, 12, 9);
    const z = spawnZone(w, { ...DB.zones.get('fire_field'), enemyTick: undefined }, e, a.x, a.y, 2, 3);
    z.amount = 5;
    z.statuses = FREEZE;
    applyStatusId(w, a, 'barrier', 1, 0, a);
    stepZones(w, 0.2);
    expect(hasStatus(a, 'barrier')).toBe(false);
    expect(hasStatus(a, 'freeze')).toBe(false);
  });
});
