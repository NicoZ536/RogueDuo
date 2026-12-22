/** What the enemies of the Finsternis do beyond their archetypes (docs/regions/finsternis.md, E-E…), and that every script exists. */
import { describe, expect, it } from 'vitest';
import type { BossDef, EffectOp } from '../../../../../src/data/types';
import type { GameSimImpl } from '../../../../../src/sim';
import { HF } from '../../../../../src/sim/combat/flags';
import { dealDamage, killActor } from '../../../../../src/sim/combat/damage';
import { getEffectScript } from '../../../../../src/sim/combat/effects';
import { applyStatusId, hasStatus } from '../../../../../src/sim/combat/status';
import { CC, type Actor } from '../../../../../src/sim/core/entities';
import { getAiArchetype, getAttackPattern } from '../../../../../src/sim/enemies/ai';
import { getBossMechanic, getBossPhaseScript } from '../../../../../src/sim/enemies/boss';
import { getModifierScript } from '../../../../../src/sim/enemies/modifiers';
import { getHazardScript } from '../../../../../src/sim/world/hazards';
import { getArena, getRoomGen } from '../../../../../src/sim/world/roomgen';
import { addHazard, addProp } from '../../../../../src/sim/world/grid';
import { fiRoom } from '../../../../../src/sim/regions/finsternis/room';
import { setHp } from '../../../../../src/sim/regions/finsternis/koloss';
import type { RoomLayout } from '../../../../../src/sim/api';
import { DB, Recorder, loadout, mkRoom, openRoom, put, setInput, spawn, sturdy } from './kit';

const FI = DB.enemies.all().filter((e) => e.region === 'finsternis');
interface Field {
  sim: GameSimImpl;
  rec: Recorder;
  p: Actor;
}
function field(players = 1, edit?: (l: RoomLayout) => void): Field {
  const l = openRoom(44, 30);
  l.scene = 'finsternis';
  edit?.(l);
  const sim = mkRoom((['vernichter', 'arkanistin'] as const).slice(0, players).map((c) => loadout(c)), l, { level: 52, downed: 'coop' });
  for (let i = 0; i < players; i++) sturdy(sim, i);
  return { sim, rec: new Recorder(sim), p: sim.world.players[0]!.actor };
}
const lantern = (x: number, y: number) => (l: RoomLayout) => void (l.tags.lantern1 = { x, y });
const tough = (e: Actor): Actor => {
  setHp(e, 1e6, 1e6);
  return e;
};
const hit = (sim: GameSimImpl, i: number, e: Actor, amount: number, hf = 0): number => {
  const before = e.hp;
  dealDamage(sim.world, sim.world.players[i]!.actor, e, amount, 0, HF.NoCrit | HF.NoScale | HF.NoReact | hf, 'test', null);
  return before - e.hp;
};
const kin = (sim: GameSimImpl, id: string): Actor[] => sim.world.actors.filter((a) => a.alive && a.enemyDef?.id === id);
const at = (e: Actor): string => (e.ai!.state !== 0 ? e.enemyDef!.attacks[e.ai!.atkIdx].id : '');

describe('wiring', () => {
  it('every archetype, pattern, mechanic, arena and script named in the data is registered', () => {
    const missing: string[] = [];
    let attacks = 0;
    const ops = (who: string, list?: readonly EffectOp[]): void => list?.forEach((o) => void (o.op === 'script' && !getEffectScript(o.id) && missing.push(`${who}: effect ${o.id}`)));
    for (const e of FI) {
      if (!getAiArchetype(e.ai.archetype)) missing.push(`${e.id}: archetype ${e.ai.archetype}`);
      for (const a of e.attacks) {
        attacks++;
        if (!getAttackPattern(a.pattern)) missing.push(`${a.id}: pattern ${a.pattern}`);
      }
      const boss = e as BossDef;
      if (boss.arena && !getArena(boss.arena)) missing.push(`${e.id}: arena ${boss.arena}`);
      for (const ph of boss.phases ?? []) {
        for (const m of ph.mechanics ?? []) if (!getBossMechanic(m)) missing.push(`${e.id}: mechanic ${m}`);
        if (ph.onEnter?.script && !getBossPhaseScript(ph.onEnter.script)) missing.push(`${e.id}: phase script ${ph.onEnter.script}`);
        ops(e.id, ph.onEnter?.effects);
      }
      ops(e.id, e.onDeath);
    }
    const region = DB.regions.get('finsternis');
    if (!getRoomGen(region.roomGen)) missing.push(region.roomGen);
    for (const id of region.hazards) if (!getHazardScript(DB.hazards.get(id).script)) missing.push(id);
    for (const m of DB.modifiers.all()) if (m.id.startsWith('mod_fi_') && m.script && !getModifierScript(m.script)) missing.push(m.id);
    for (const q of DB.props.all()) if (q.region === 'finsternis') ops(q.id, q.destructible?.onDestroy);
    expect(missing).toEqual([]);
    expect(attacks).toBeGreaterThan(75);
  });
});

describe('enemies', () => {
  it('Schemen: slower in the light, steal soul energy with their grip', () => {
    const speed = (lit: boolean): number => {
      const { sim, rec } = field(1, lit ? lantern(30, 15) : undefined);
      put(sim, 0, 8, 15);
      const e = tough(spawn(sim.world, 'fi_schemen', 30, 15));
      rec.run(0.8);
      const x = e.x;
      rec.run(0.6);
      return x - e.x;
    };
    expect(speed(true) / speed(false)).toBeLessThan(0.75);
    const { sim, rec } = field();
    put(sim, 0, 20, 15);
    tough(spawn(sim.world, 'fi_schemen', 21, 15));
    sim.world.soulEnergy = 50;
    rec.run(6);
    expect(sim.world.soulEnergy).toBeLessThan(49);
  });
  it('Hohle Stadtwache: salutes once before anything else and takes more meanwhile; slows last longer on her', () => {
    const { sim, rec } = field();
    put(sim, 0, 20, 15);
    const e = tough(spawn(sim.world, 'fi_stadtwache', 24, 15));
    const seen: string[] = [];
    let greeted = 0;
    rec.run(12, () => {
      const a = at(e);
      if (a && a !== seen[seen.length - 1]) seen.push(a);
      if (a === 'salut' && !greeted && e.ai!.state === 1) greeted = hit(sim, 0, e, 1000);
    });
    expect(seen[0]).toBe('salut');
    expect(seen.filter((a) => a === 'salut').length).toBe(1);
    expect(seen.length).toBeGreaterThan(1);
    expect(greeted / hit(sim, 0, e, 1000)).toBeCloseTo(1.25, 1);
    const long = (id: string): number => {
      const f = field();
      const v = tough(spawn(f.sim.world, id, 30, 15));
      v.noAi = true;
      applyStatusId(f.sim.world, v, 'slow', 1, 4, f.p);
      let t = 0;
      while (hasStatus(v, 'slow') && t < 12) f.rec.run(0.1), (t += 0.1);
      return t;
    };
    expect(long('fi_stadtwache') / long('fi_schemen')).toBeGreaterThan(1.3);
  });
  it('Beinpanzer: the shield holds the front, breaks under heavy blows and comes back', () => {
    const { sim, rec } = field();
    const e = tough(spawn(sim.world, 'fi_beinpanzer', 22, 15));
    e.noAi = true;
    e.facing = Math.PI;
    put(sim, 0, 18, 15);
    const front = hit(sim, 0, e, 1000);
    put(sim, 0, 26, 15);
    const back = hit(sim, 0, e, 1000);
    expect(front / back).toBeLessThan(0.3);
    put(sim, 0, 18, 15);
    hit(sim, 0, e, 3e6);
    rec.run(0.1);
    expect(rec.events.some((v) => v.t === 'float' && v.text === 'Schild gebrochen')).toBe(true);
    expect(e.extra).toBe(1);
    e.hp = e.maxHp;
    expect(hit(sim, 0, e, 1000) / back).toBeGreaterThan(0.9);
    rec.run(6.2);
    expect(e.extra).toBe(0);
    e.facing = Math.PI;
    put(sim, 0, 18, 15);
    expect(hit(sim, 0, e, 1000) / back).toBeLessThan(0.3);
  });
  it('Finsternispriester: twice as slow in the light, a blow breaks the spell, three pools at most', () => {
    const windup = (lit: boolean): number => {
      const { sim, rec } = field(1, lit ? lantern(24, 15) : undefined);
      put(sim, 0, 17, 15);
      const e = tough(spawn(sim.world, 'fi_finsternispriester', 24, 15));
      let longest = 0;
      let t = 0;
      rec.run(8, () => {
        put(sim, 0, 17, 15);
        if (at(e) === 'verfinsterung' && e.ai!.state === 1) t += 1 / 60;
        else t = 0;
        longest = Math.max(longest, t);
      });
      return longest;
    };
    const dark = windup(false);
    expect(dark).toBeGreaterThan(0.4);
    expect(windup(true) / dark).toBeGreaterThan(1.7);

    const { sim, rec } = field();
    const e = tough(spawn(sim.world, 'fi_finsternispriester', 24, 15));
    let broke = false;
    rec.run(12, () => {
      if (!broke && e.ai!.state === 1) {
        hit(sim, 0, e, e.maxHp * 0.2);
        broke = e.ai!.state !== (1 as number);
      }
    });
    expect(broke).toBe(true);

    const p = field();
    const c = tough(spawn(p.sim.world, 'fi_finsternispriester', 24, 15));
    const i = c.enemyDef!.attacks.findIndex((a) => a.id === 'verderbnis_giessen');
    let most = 0;
    p.rec.run(30, () => {
      put(p.sim, 0, 17, 10 + ((p.sim.time * 0.7) % 10));
      for (let k = 0; k < c.ai!.cds.length; k++) c.ai!.cds[k] = k === i ? Math.min(c.ai!.cds[k], 1) : 9;
      most = Math.max(most, p.sim.world.zones.filter((z) => z.active && z.def.id === 'fi_verderbnis').length);
    });
    expect(most).toBe(3);
  });
  it('Totenrufer: calls people out of a row or a pile, never more than six, and has nothing to call without them', () => {
    const calls = (edit?: (l: RoomLayout) => void): { most: number; f: Field; e: Actor } => {
      const f = field(1, edit);
      put(f.sim, 0, 6, 15);
      const e = tough(spawn(f.sim.world, 'fi_totenrufer', 28, 15));
      let most = 0;
      f.rec.run(26, () => {
        put(f.sim, 0, 6, 15);
        most = Math.max(most, kin(f.sim, 'fi_schemen').filter((s) => s.spawnedBy === e.id).length);
        for (const s of kin(f.sim, 'fi_schemen')) s.noAi = true;
      });
      return { most, f, e };
    };
    const none = calls();
    expect(none.most).toBe(0);
    const row = calls((l) => void addHazard(l, 'hz_hollow_queue', 'rect', 30, 20, 6, { h: 0.5, dir: 0, rot: 0 }));
    expect(row.most).toBeGreaterThanOrEqual(3);
    expect(row.most).toBeLessThanOrEqual(6);
    expect(fiRoom(row.f.sim.world).queues[0].left).toBeLessThan(fiRoom(row.f.sim.world).queues[0].n);
    const pile = calls((l) => void addProp(l, 'fi_bone_pile', 30, 20));
    expect(pile.most).toBeGreaterThanOrEqual(3);
    // three calls of a third each eat the pile
    pile.f.rec.run(20, () => {
      put(pile.f.sim, 0, 6, 15);
      for (const s of kin(pile.f.sim, 'fi_schemen')) killActor(pile.f.sim.world, s, pile.f.p);
    });
    expect(pile.f.sim.world.props.some((q) => q.active && q.def.id === 'fi_bone_pile')).toBe(false);
  });
  it('Totenrufer: who dies while calling calls nobody', () => {
    const { sim, rec, p } = field(1, (l) => void addProp(l, 'fi_bone_pile', 30, 18));
    put(sim, 0, 8, 15);
    const e = spawn(sim.world, 'fi_totenrufer', 28, 15);
    let killed = false;
    rec.run(20, () => {
      if (!killed && at(e) === 'aufrufen' && e.ai!.state === 1) killActor(sim.world, e, p), (killed = true);
    });
    expect(killed).toBe(true);
    expect(kin(sim, 'fi_schemen').length).toBe(0);
  });
  it('Seelenhäscher: opens hidden, goes for the weaker one, is caught by the other player after his leap', () => {
    const { sim, rec, p } = field(2);
    const q = sim.world.players[1]!.actor;
    put(sim, 0, 14, 10);
    put(sim, 1, 14, 20);
    q.hp = q.maxHp * 0.5;
    const e = tough(spawn(sim.world, 'fi_seelenhaescher', 28, 15));
    let hidden = false;
    let first = -1;
    let caught = false;
    rec.run(14, () => {
      hidden ||= (e.cc & CC.Stealth) !== 0;
      if (first < 0 && at(e) === 'hakensprung') first = e.ai!.targetId;
      if (at(e) === 'hakensprung' && e.ai!.state >= 2 && !caught) {
        hit(sim, 1, e, 10);
        expect(hasStatus(e, 'stun'), 'his victim cannot do it').toBe(false);
        hit(sim, 0, e, 10);
        caught = hasStatus(e, 'stun');
      }
    });
    expect(hidden).toBe(true);
    expect(first).toBe(q.id);
    expect(caught).toBe(true);
    void p;
    // in the light he cannot hide
    const lit = field(1, lantern(28, 15));
    put(lit.sim, 0, 20, 15);
    const f = tough(spawn(lit.sim.world, 'fi_seelenhaescher', 28, 15));
    let any = 0;
    lit.rec.run(2, () => {
      if (Math.hypot(f.x - 28, f.y - 15) < 5.5 && (f.cc & CC.Stealth) !== 0) any++;
    });
    expect(any).toBeLessThan(12);
  });
  it('Gebeinriese: his back is soft', () => {
    const { sim, rec } = field();
    const e = tough(spawn(sim.world, 'fi_gebeinriese', 22, 15));
    rec.run(0.2, () => (e.facing = Math.PI));
    e.facing = Math.PI;
    put(sim, 0, 17, 15);
    const front = hit(sim, 0, e, 1000);
    put(sim, 0, 27, 15);
    expect(hit(sim, 0, e, 1000) / front).toBeCloseTo(1.5, 1);
  });
  it('Gebeinriese: his storm tears people out of a row', () => {
    const { sim, rec } = field(1, (l) => void addHazard(l, 'hz_hollow_queue', 'rect', 22, 15, 6, { h: 0.5, dir: Math.PI / 2, rot: Math.PI / 2 }));
    const e = tough(spawn(sim.world, 'fi_gebeinriese', 30, 15));
    const i = e.enemyDef!.attacks.findIndex((a) => a.id === 'sturmlauf');
    const q = fiRoom(sim.world).queues[0];
    rec.run(12, () => {
      put(sim, 0, 18, 15);
      for (let k = 0; k < e.ai!.cds.length; k++) if (k !== i) e.ai!.cds[k] = 9;
    });
    expect(q.left).toBeLessThan(q.n);
    expect(kin(sim, 'fi_schemen').length).toBeGreaterThan(0);
  });
  it('Klageglocke: puts lanterns out, the second stroke follows the first after four seconds — alone, together, in the light', () => {
    const toll = (players: number, together: boolean, lit = false): { hits: number; gap: number } => {
      const { sim, rec } = field(players, lit ? lantern(20, 15) : undefined);
      put(sim, 0, 20, 15);
      if (players > 1) put(sim, 1, together ? 22 : 30, 15);
      const e = tough(spawn(sim.world, 'fi_klageglocke', 25, 15));
      let one = 0;
      let two = 0;
      let n = 0;
      rec.run(14, () => {
        put(sim, 0, 20, 15);
        if (players > 1) put(sim, 1, together ? 22 : 30, 15);
        e.x = 25;
        e.y = lit ? 21 : 15;
        if (lit && fiRoom(sim.world).lanterns[0] && !fiRoom(sim.world).lanterns[0].it.on) fiRoom(sim.world).lanterns[0].it.on = true;
        if (!one && at(e) === 'erster_schlag' && e.ai!.state >= 2) one = sim.time;
        if (!two && at(e) === 'zweiter_schlag') two = sim.time;
        if (two && sim.time > two + 2.5) n++;
      });
      const until = two + 2.5;
      return { hits: rec.damage.filter((d) => d.source === e.id && d.t > two && d.t < until && !d.dot).length, gap: two - one };
    };
    const apart = toll(2, false);
    expect(apart.gap).toBeGreaterThan(3.8);
    expect(apart.gap).toBeLessThan(4.6);
    expect(apart.hits).toBe(2);
    expect(toll(2, true).hits).toBe(0);
    expect(toll(1, false, true).hits).toBe(0);
    // it hangs beside a lantern and the lantern dies
    const { sim, rec } = field(1, lantern(28, 15));
    put(sim, 0, 8, 15);
    tough(spawn(sim.world, 'fi_klageglocke', 30, 15));
    rec.run(4);
    expect(fiRoom(sim.world).lanterns[0].it.on).toBe(false);
  });
  it('Klageglocke: a bell that falls before the second stroke takes it along', () => {
    const { sim, rec, p } = field();
    put(sim, 0, 20, 15);
    const e = tough(spawn(sim.world, 'fi_klageglocke', 25, 15));
    let dead = false;
    rec.run(16, () => {
      if (!dead && e.s0 > 0) killActor(sim.world, e, p), (dead = true);
    });
    expect(dead).toBe(true);
    expect(rec.damage.filter((d) => d.target === p.id)).toEqual([]);
  });
  it('Rippenschütze: keeps his distance but never sidesteps a shot', () => {
    const { sim, rec } = field();
    const e = tough(spawn(sim.world, 'fi_rippenschuetze', 24, 15));
    put(sim, 0, 22, 15);
    setInput(sim, 0, 0, 0);
    const x = e.x;
    rec.run(4);
    expect(e.x - x).toBeGreaterThan(1);
    expect(rec.damage.some((d) => d.source === e.id)).toBe(true);
  });
});
