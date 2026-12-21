import { describe, expect, it } from 'vitest';
import { Btn, DB, drain, loadout, mkLab, place, setInput, stepN, stepSec, target } from './helpers';
import { ANIM_IDS } from '../../../src/data/types';
import { Slot, type SimEvent } from '../../../src/sim/api';
import { requestCast } from '../../../src/sim/abilities/cast';
import { applyStatusId, refreshStats } from '../../../src/sim/combat/status';
import { S } from '../../../src/sim/core/stats';
import type { GameSimImpl } from '../../../src/sim';

const casts = (ev: SimEvent[], ability?: string): Extract<SimEvent, { t: 'cast' }>[] =>
  ev.filter((e): e is Extract<SimEvent, { t: 'cast' }> => e.t === 'cast' && (!ability || e.ability === ability));

function vern(): GameSimImpl {
  const sim = mkLab([loadout('vernichter')]);
  place(sim, 0, 10, 9);
  sim.world.players[0]!.resource = 100;
  sim.world.players[0]!.combatT = 1e9; // "in combat": Wut does not decay during the test
  return sim;
}

describe('cast state machine', () => {
  it('runs windup → effect → recover and emits a cast event with the windup', () => {
    const sim = vern();
    const w = sim.world;
    const pl = w.players[0]!;
    const e = target(w, 12, 9, 'core_dummy');
    const hp = e.hp;
    const def = DB.abilities.get('vn_zerschmetterer');
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    const ev = casts(drain(sim), 'vn_zerschmetterer');
    expect(ev.length).toBe(1);
    expect(ev[0].windup).toBeCloseTo(def.windup);
    expect(ev[0].ent).toBe(pl.actor.id);
    expect(pl.cast.state).toBe(1);
    expect(pl.actor.anim).toBe(ANIM_IDS.indexOf('attack_heavy'));
    expect(pl.actor.animDur).toBeCloseTo(def.windup + def.recover);
    stepSec(sim, def.windup - 0.05);
    expect(e.hp).toBe(hp); // not yet
    expect(pl.resource).toBe(100);
    stepSec(sim, 0.1);
    expect(e.hp).toBeLessThan(hp);
    expect(pl.resource).toBe(100 - def.cost);
    expect(pl.cast.state).toBe(3);
    stepSec(sim, def.recover + 0.05);
    expect(pl.cast.state).toBe(0);
    expect(pl.actor.anim).toBe(0);
  });

  it('enforces cooldowns (with cdr) and shows them in the HUD', () => {
    const sim = vern();
    const pl = sim.world.players[0]!;
    pl.actor.base.add[S.cdr] = 0.5;
    refreshStats(pl.actor);
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 1);
    const hud = sim.hud(0).slots[Slot.Skill1];
    expect(hud.cdMax).toBeCloseTo(3); // 6 s × (1 − 0.5)
    expect(hud.cd).toBeGreaterThan(1.5);
    expect(hud.usable).toBe(false);
    drain(sim);
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 0.5);
    expect(casts(drain(sim)).length).toBe(0);
    stepSec(sim, 2);
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    expect(casts(drain(sim)).length).toBe(1);
  });

  it('uses charges one by one and recharges them sequentially', () => {
    const sim = vern();
    const pl = sim.world.players[0]!;
    const slot = pl.slots[Slot.Dash];
    expect(slot.maxCharges).toBe(2);
    setInput(sim, 0, 1, 0, Btn.Dash);
    stepN(sim, 2);
    expect(slot.charges).toBe(1);
    setInput(sim, 0, 1, 0, 0);
    stepSec(sim, 0.5);
    setInput(sim, 0, 1, 0, Btn.Dash);
    stepN(sim, 2);
    expect(slot.charges).toBe(0);
    setInput(sim, 0, 0, 0, 0);
    stepSec(sim, 0.5);
    setInput(sim, 0, 1, 0, Btn.Dash);
    stepN(sim, 2);
    expect(casts(drain(sim), 'vn_dash').length).toBe(2); // third press had no charge
    setInput(sim, 0, 0, 0, 0);
    stepSec(sim, 4.2); // first charge back 5 s after the first dash
    expect(slot.charges).toBe(1);
    stepSec(sim, 5);
    expect(slot.charges).toBe(2);
    expect(slot.cd).toBe(0);
  });

  it('refuses casts without enough resource and generates resource for negative costs', () => {
    const sim = vern();
    const pl = sim.world.players[0]!;
    pl.resource = 10;
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 0.6);
    expect(casts(drain(sim)).length).toBe(0);
    expect(sim.hud(0).slots[Slot.Skill1].usable).toBe(false);
    sim.command(0, { c: 'cast', slot: Slot.Skill3 }); // Kriegsschrei: cost −30
    stepSec(sim, 0.6);
    expect(pl.resource).toBeGreaterThanOrEqual(39);
  });

  it('buffers a request made during another cast and fires it afterwards', () => {
    const sim = vern();
    const pl = sim.world.players[0]!;
    const ab = pl.slots[Slot.Skill1].ab!;
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, ab.windup + ab.recover * 0.4);
    drain(sim);
    sim.command(0, { c: 'cast', slot: Slot.Skill3 }); // during recover → buffered
    expect(pl.cast.ab?.id).toBe('vn_zerschmetterer');
    stepSec(sim, 0.3);
    expect(casts(drain(sim), 'vn_kriegsschrei').length).toBe(1);
    // a request that comes too early is dropped after 0.25 s
    stepSec(sim, 2);
    sim.command(0, { c: 'cast', slot: Slot.Skill2 }); // Wirbelsturm channels for 2.4 s
    stepSec(sim, 0.3);
    drain(sim);
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 3.5);
    expect(casts(drain(sim), 'vn_zerschmetterer').length).toBe(0);
  });

  it('is interrupted by hard CC during the windup without paying cost or cooldown', () => {
    const sim = vern();
    const w = sim.world;
    const pl = w.players[0]!;
    const e = target(w, 12, 9, 'core_dummy');
    const hp = e.hp;
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 0.2);
    applyStatusId(w, pl.actor, 'stun', 1, 0.5);
    stepSec(sim, 1);
    expect(e.hp).toBe(hp);
    expect(pl.resource).toBe(100);
    expect(pl.slots[Slot.Skill1].charges).toBe(1);
    expect(pl.cast.state).toBe(0);
  });

  it('chains basic attacks through attack1/2/3 while the button is held and resets the chain after a pause', () => {
    const sim = vern();
    const pl = sim.world.players[0]!;
    const anims: number[] = [];
    let lastSeq = pl.actor.animSeq;
    setInput(sim, 0, 0, 0, Btn.Attack);
    for (let i = 0; i < 120; i++) {
      sim.step();
      if (pl.actor.animSeq !== lastSeq) {
        lastSeq = pl.actor.animSeq;
        anims.push(pl.actor.anim);
      }
    }
    const a1 = ANIM_IDS.indexOf('attack1');
    expect(anims.slice(0, 4)).toEqual([a1, a1 + 1, a1 + 2, a1]);
    expect(casts(drain(sim), 'vn_basic_grossschwert').length).toBe(anims.length);
    setInput(sim, 0, 0, 0, 0);
    stepSec(sim, 2);
    setInput(sim, 0, 0, 0, Btn.Attack);
    stepN(sim, 2);
    expect(pl.actor.anim).toBe(a1);
  });

  it('speeds up basic attacks with attackSpeed and skills with castSpeed', () => {
    const sim = vern();
    const pl = sim.world.players[0]!;
    pl.actor.base.add[S.attackSpeed] = 1;
    pl.actor.base.add[S.castSpeed] = 0.5;
    refreshStats(pl.actor);
    requestCast(sim.world, pl, Slot.Basic);
    const basic = casts(drain(sim))[0];
    expect(basic.windup).toBeCloseTo(DB.abilities.get('vn_basic_grossschwert').windup / 2);
    stepSec(sim, 1);
    requestCast(sim.world, pl, Slot.Skill1);
    expect(casts(drain(sim))[0].windup).toBeCloseTo(DB.abilities.get('vn_zerschmetterer').windup / 1.5);
  });

  it('applies the cast move factor to movement', () => {
    const sim = vern();
    const pl = sim.world.players[0]!;
    setInput(sim, 0, 1, 0, 0);
    stepSec(sim, 0.2);
    const free = sim.hud(0).moveSpeed;
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepN(sim, 3);
    expect(sim.hud(0).moveSpeed).toBeCloseTo(free * DB.abilities.get('vn_zerschmetterer').moveFactor);
    void pl;
  });

  it('channels end when the time is over, when the resource runs out or by hard CC', () => {
    const sim = mkLab([loadout('arkanistin')]);
    const w = sim.world;
    const pl = w.players[0]!;
    place(sim, 0, 8, 9);
    const e = target(w, 13, 9, 'core_dummy');
    const hp = e.hp;
    sim.command(0, { c: 'cast', slot: Slot.Skill3 }); // Arkaner Strahl
    stepSec(sim, 1);
    expect(pl.cast.state).toBe(2);
    expect(sim.hud(0).slots[Slot.Skill3].active).toBe(true);
    expect(e.hp).toBeLessThan(hp);
    stepSec(sim, 1.6);
    expect(pl.cast.state).toBe(0);
    // resource drain ends it early
    stepSec(sim, 6);
    pl.resource = 12;
    pl.actor.base.add[S.resourceRegen] = 0;
    refreshStats(pl.actor);
    sim.command(0, { c: 'cast', slot: Slot.Skill3 });
    stepSec(sim, 0.9);
    expect(pl.resource).toBe(0);
    expect(pl.cast.state).not.toBe(2);
    // hard CC interrupts
    stepSec(sim, 8);
    pl.resource = 100;
    sim.command(0, { c: 'cast', slot: Slot.Skill3 });
    stepSec(sim, 0.6);
    expect(pl.cast.state).toBe(2);
    applyStatusId(w, pl.actor, 'freeze', 1, 0.3);
    stepN(sim, 2);
    expect(pl.cast.state).toBe(0);
  });

  it('lets the dash cancel a windup', () => {
    const sim = vern();
    const pl = sim.world.players[0]!;
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 0.1);
    sim.command(0, { c: 'cast', slot: Slot.Dash, ax: 1, ay: 0 });
    expect(pl.cast.ab?.id).toBe('vn_dash');
    stepSec(sim, 0.5);
    expect(pl.resource).toBe(100); // Zerschmetterer never fired
    expect(pl.actor.x).toBeGreaterThan(14);
  });
});

describe('targeting', () => {
  it('prefers the enemy in the facing / move direction over a slightly closer one behind', () => {
    const sim = mkLab([loadout('arkanistin')]);
    const w = sim.world;
    const p = place(sim, 0, 13, 9, 0);
    const front = target(w, 18, 9, 'core_dummy');
    const back = target(w, 9, 9, 'core_dummy');
    sim.command(0, { c: 'cast', slot: Slot.Basic });
    let ev = casts(drain(sim))[0];
    expect(Math.abs(ev.dir)).toBeLessThan(0.01); // towards +x (front, 5 m) although back is 4 m away
    stepSec(sim, 0.8);
    p.facing = Math.PI;
    sim.command(0, { c: 'cast', slot: Slot.Basic });
    ev = casts(drain(sim))[0];
    expect(Math.abs(Math.abs(ev.dir) - Math.PI)).toBeLessThan(0.01);
    void front;
    void back;
  });

  it('aims ground abilities at the densest enemy cluster', () => {
    const sim = mkLab([loadout('arkanistin', { skills: ['ar_meteor', 'ar_frostnova', 'ar_arkaner_strahl'] })]);
    const w = sim.world;
    place(sim, 0, 13, 9, 0);
    target(w, 17, 9, 'core_dummy'); // single enemy straight ahead
    target(w, 13, 3.5, 'core_dummy');
    target(w, 14, 3, 'core_dummy');
    target(w, 12.5, 2.8, 'core_dummy');
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    const ev = casts(drain(sim), 'ar_meteor')[0];
    expect(ev.ty).toBeLessThan(4);
  });

  it('manual aim overrides auto targeting (direction and ground offset)', () => {
    const sim = mkLab([loadout('arkanistin', { skills: ['ar_meteor', 'ar_frostnova', 'ar_arkaner_strahl'] })]);
    const w = sim.world;
    place(sim, 0, 13, 9, 0);
    target(w, 17, 9, 'core_dummy');
    sim.command(0, { c: 'cast', slot: Slot.Basic, ax: 0, ay: 1 });
    expect(casts(drain(sim))[0].dir).toBeCloseTo(Math.PI / 2);
    stepSec(sim, 1);
    sim.command(0, { c: 'cast', slot: Slot.Skill1, ax: -3, ay: 2, ground: true });
    const ev = casts(drain(sim), 'ar_meteor')[0];
    expect(ev.tx).toBeCloseTo(10);
    expect(ev.ty).toBeCloseTo(11);
  });

  it('ally targeting picks the partner in range, otherwise the caster', () => {
    const sim = mkLab([loadout('arkanistin', { skills: ['ar_magische_barriere', 'ar_frostnova', 'ar_arkaner_strahl'] }), loadout('vernichter')]);
    const w = sim.world;
    const a = place(sim, 0, 8, 9);
    const b = place(sim, 1, 12, 9);
    sim.command(0, { c: 'cast', slot: Slot.Skill1 });
    stepSec(sim, 0.3);
    expect(a.shield).toBeGreaterThan(0);
    expect(b.shield).toBeCloseTo(a.shield);
    expect(b.statusMask).not.toBe(0); // barrier
    void w;
  });
});
