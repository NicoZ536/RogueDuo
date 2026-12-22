/** What the enemies of the Abgrund do beyond their archetypes (docs/regions/abgrund.md, E-e…), and that every script exists. */
import { describe, expect, it } from 'vitest';
import type { BossDef, EffectOp } from '../../../../../src/data/types';
import type { GameSimImpl } from '../../../../../src/sim';
import { dealDamage, killActor } from '../../../../../src/sim/combat/damage';
import { getEffectScript } from '../../../../../src/sim/combat/effects';
import { HF } from '../../../../../src/sim/combat/flags';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor } from '../../../../../src/sim/core/entities';
import { getAiArchetype, getAttackPattern } from '../../../../../src/sim/enemies/ai';
import { getBossMechanic, getBossPhaseScript } from '../../../../../src/sim/enemies/boss';
import { getModifierScript } from '../../../../../src/sim/enemies/modifiers';
import { getHazardScript } from '../../../../../src/sim/world/hazards';
import { getArena, getRoomGen } from '../../../../../src/sim/world/roomgen';
import { isDazed } from '../../../../../src/sim/regions/abgrund/util';
import { DB, Recorder, loadout, mkRoom, openRoom, put, rimRoom, setInput, spawn, sturdy } from './kit';

const AB = DB.enemies.all().filter((e) => e.region === 'abgrund');
function field(players = 1, rim = false): { sim: GameSimImpl; rec: Recorder; p: Actor } {
  const sim = mkRoom((['vernichter', 'arkanistin'] as const).slice(0, players).map((c) => loadout(c)), rim ? rimRoom() : openRoom(44, 30), { level: 44, downed: 'coop' });
  for (let i = 0; i < players; i++) sturdy(sim, i);
  return { sim, rec: new Recorder(sim), p: sim.world.players[0]!.actor };
}
const tough = (e: Actor): Actor => {
  e.maxHp = e.hp = 1e6;
  return e;
};
const hit = (sim: GameSimImpl, i: number, e: Actor, amount: number, ability = 'test'): void => void dealDamage(sim.world, sim.world.players[i]!.actor, e, amount, 0, HF.NoCrit | HF.True | HF.NoScale | HF.NoReact, ability, null);
const kin = (sim: GameSimImpl, id: string): Actor[] => sim.world.actors.filter((a) => a.alive && a.enemyDef?.id === id);

describe('wiring', () => {
  it('every archetype, pattern, mechanic, arena and script named in the data is registered', () => {
    const missing: string[] = [];
    let attacks = 0;
    const ops = (who: string, list?: readonly EffectOp[]): void => list?.forEach((o) => void (o.op === 'script' && !getEffectScript(o.id) && missing.push(`${who}: effect ${o.id}`)));
    for (const e of AB) {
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
    const region = DB.regions.get('abgrund');
    if (!getRoomGen(region.roomGen)) missing.push(region.roomGen);
    for (const id of region.hazards) if (!getHazardScript(DB.hazards.get(id).script)) missing.push(id);
    for (const m of DB.modifiers.all()) if (m.id.startsWith('mod_ab_') && m.script && !getModifierScript(m.script)) missing.push(m.id);
    for (const q of DB.props.all()) if (q.region === 'abgrund') ops(q.id, q.destructible?.onDestroy);
    expect(missing).toEqual([]);
    expect(attacks).toBeGreaterThan(50);
  });
});

describe('enemies', () => {
  it('Splitterling: breaks once into two smaller ones, those do not break again', () => {
    const { sim, rec, p } = field();
    put(sim, 0, 5, 5);
    const e = spawn(sim.world, 'ab_splitterling', 25, 15);
    killActor(sim.world, e, p);
    rec.run(0.6);
    const small = kin(sim, 'ab_splitterling');
    expect(small.length).toBe(2);
    expect(small[0].maxHp / e.maxHp).toBeCloseTo(0.4, 1);
    expect(small[0].radius).toBeLessThan(e.radius);
    for (const s of small) killActor(sim.world, s, p);
    rec.run(0.6);
    expect(kin(sim, 'ab_splitterling').length).toBe(0);
  });
  it('Kristallhüter: shots into his face fly back weaker, shots into his back hit', () => {
    for (const front of [true, false]) {
      const { sim, rec, p } = field();
      const e = tough(spawn(sim.world, 'ab_kristallhueter', 25, 15));
      e.noAi = true;
      e.facing = front ? Math.PI : 0;
      put(sim, 0, 18, 15);
      const q = sim.world.spawnProjectile();
      Object.assign(q, { x: 20, y: 15, vx: 14, vy: 0, dir: 0, speed: 14, radius: 0.2, life: 3, team: TEAM_PLAYER, ownerId: p.id, ownerPlayer: 0, amount: 100, active: true, hitsWalls: true });
      let turned = false;
      rec.run(1, () => {
        if (q.active && q.team === TEAM_ENEMY && q.vx < 0) turned = true;
      });
      expect(turned, front ? 'front' : 'back').toBe(front);
    }
  });
  it('Nachbild: tears when both players hit it within a second, alone when two different abilities do', () => {
    const duo = field(2);
    put(duo.sim, 0, 5, 5);
    put(duo.sim, 1, 5, 8);
    const a = spawn(duo.sim.world, 'ab_nachbild', 25, 15);
    a.noAi = true;
    hit(duo.sim, 0, a, 1, 'x');
    hit(duo.sim, 0, a, 1, 'y');
    expect(a.alive, 'one player is not enough').toBe(true);
    duo.rec.run(1.2);
    hit(duo.sim, 1, a, 1);
    expect(a.alive, 'too late').toBe(true);
    hit(duo.sim, 0, a, 1);
    expect(a.alive).toBe(false);

    const solo = field();
    put(solo.sim, 0, 5, 5);
    const b = spawn(solo.sim.world, 'ab_nachbild', 25, 15);
    b.noAi = true;
    hit(solo.sim, 0, b, 1, 'x');
    hit(solo.sim, 0, b, 1, 'x');
    expect(b.alive).toBe(true);
    hit(solo.sim, 0, b, 1, 'y');
    expect(b.alive).toBe(false);
  });
  it('Implosionskeim: one burst wakes its neighbours, a seed killed early only pulls', () => {
    const { sim, rec, p } = field();
    put(sim, 0, 20, 15);
    spawn(sim.world, 'ab_implosionskeim', 21.2, 15);
    spawn(sim.world, 'ab_implosionskeim', 24, 15);
    rec.run(6, () => setInput(sim, 0, 0, 0));
    expect(kin(sim, 'ab_implosionskeim').length).toBe(0);
    expect(rec.damage.some((d) => d.target === p.id)).toBe(true);

    const early = field();
    put(early.sim, 0, 20, 15);
    const e = spawn(early.sim.world, 'ab_implosionskeim', 22.5, 15);
    e.noAi = true;
    killActor(early.sim.world, e, early.p);
    early.rec.run(1.5);
    expect(early.rec.damage.filter((d) => d.target === early.p.id)).toEqual([]);
    expect(early.p.x).toBeGreaterThan(20.5);
  });
  it('Schwerkraftweber and Spaltrufer: a heavy blow breaks the spell', () => {
    for (const id of ['ab_schwerkraftweber', 'ab_spaltrufer']) {
      const { sim, rec } = field();
      put(sim, 0, 15, 15);
      const e = tough(spawn(sim.world, id, 22, 15));
      let broke = false;
      rec.run(14, () => {
        if (broke || e.ai!.state !== 1) return;
        hit(sim, 0, e, e.maxHp * 0.2);
        broke = isDazed(sim.world, e) && (e.ai!.state as number) === 0;
      });
      expect(broke, id).toBe(true);
      expect(rec.events.some((v) => v.t === 'float' && v.text === 'Unterbrochen')).toBe(true);
    }
  });
  it('Spaltriss: closes on its own once its caller is dead, and never keeps a door shut', () => {
    const { sim, rec, p } = field();
    put(sim, 0, 5, 5);
    const caller = spawn(sim.world, 'ab_spaltrufer', 35, 15);
    caller.noAi = true;
    const rift = spawn(sim.world, 'ab_spaltriss', 32, 15, { spawnedBy: caller.id });
    expect(rift.passive).toBe(true);
    rec.run(3);
    expect(rift.alive).toBe(true);
    killActor(sim.world, caller, p);
    rec.run(11);
    expect(rift.alive).toBe(false);
  });
  it('Kettenschlepper: stumbles when his charge ends at the rim', () => {
    const { sim, rec } = field(1, true);
    const e = tough(spawn(sim.world, 'ab_kettenschlepper', 12, 12));
    const idx = e.enemyDef!.attacks.findIndex((a) => a.pattern === 'charge');
    put(sim, 0, 21, 12);
    let stumbled = false;
    rec.run(20, () => {
      for (let i = 0; i < e.ai!.cds.length; i++) if (i !== idx) e.ai!.cds[i] = 9;
      if (e.ai!.state === 0) {
        e.x = 14;
        e.y = 12;
        put(sim, 0, 21, 12);
      }
      stumbled ||= rec.events.some((v) => v.t === 'float' && v.text === 'Strauchelt!');
    });
    expect(stumbled).toBe(true);
    expect(e.alive).toBe(true);
  });
  it('Echoschütze: every shot comes a second time from where he stood', () => {
    const { sim, rec, p } = field();
    tough(spawn(sim.world, 'ab_echoschuetze', 28, 15));
    put(sim, 0, 20, 15);
    rec.run(8);
    const times = rec.damage.filter((d) => d.target === p.id).map((d) => d.t);
    expect(times.length).toBeGreaterThanOrEqual(2);
    expect(rec.teles.some((t) => t.hostile && t.style === 'soul')).toBe(true);
  });
});
