/** What the enemies of the Frostkrone do beyond their archetypes (docs/regions/frostkrone.md, e), and that every script exists. */
import { describe, expect, it } from 'vitest';
import type { BossDef, EffectOp } from '../../../../../src/data/types';
import { Tile, type RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { getAiArchetype, getAttackPattern } from '../../../../../src/sim/enemies/ai';
import { getBossMechanic, getBossPhaseScript } from '../../../../../src/sim/enemies/boss';
import { getModifierScript } from '../../../../../src/sim/enemies/modifiers';
import { getHazardScript } from '../../../../../src/sim/world/hazards';
import { getEffectScript } from '../../../../../src/sim/combat/effects';
import { findBuff } from '../../../../../src/sim/combat/buffs';
import { dealDamage, killActor } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { applyStatusId, hasStatus } from '../../../../../src/sim/combat/status';
import { CC, type Actor } from '../../../../../src/sim/core/entities';
import { DTYPE_INDEX } from '../../../../../src/sim/core/stats';
import { bindBraziers, isLit } from '../../../../../src/sim/regions/frostkrone/room';
import { DB, Recorder, loadout, mkRoom, openRoom, put, spawn, sturdy } from './kit';

const FK = DB.enemies.all().filter((e) => e.region === 'frostkrone');
function field(build?: (l: RoomLayout) => void, players = 1): { sim: GameSimImpl; rec: Recorder; p: Actor } {
  const l = openRoom(40, 30);
  l.hazards = [{ id: 0, def: 'hz_ice_floor', shape: 'circle', x: 20, y: 15, r: 0 } as RoomLayout['hazards'][number]];
  build?.(l);
  const sim = mkRoom((['vernichter', 'arkanistin'] as const).slice(0, players).map((c) => loadout(c)), l, { level: 20 });
  const p = sturdy(sim, 0);
  if (players > 1) sturdy(sim, 1);
  return { sim, rec: new Recorder(sim), p };
}
const tough = (e: Actor): Actor => {
  e.maxHp = e.hp = 1e7;
  return e;
};
const prop = (l: RoomLayout, def: string, x: number, y: number, variant = 0): void => void l.props.push({ def, x, y, rot: 0, scale: 1, variant, ent: 0 });
/** Damage of one plain hit of 1000 with the attacker at a point. */
function hit(sim: GameSimImpl, e: Actor, x: number, y: number, dt = DTYPE_INDEX.physical): number {
  const a = put(sim, 0, x, y);
  const hp = e.hp;
  dealDamage(sim.world, a, e, 1000, dt, HF.NoCrit | HF.Proc | HF.NoReact, null, null);
  return hp - e.hp;
}

describe('wiring', () => {
  it('every archetype, pattern, mechanic and phase script named in the data is registered', () => {
    const missing: string[] = [];
    let attacks = 0;
    for (const e of FK) {
      if (!getAiArchetype(e.ai.archetype)) missing.push(`${e.id}: archetype ${e.ai.archetype}`);
      for (const a of e.attacks) {
        attacks++;
        if (!getAttackPattern(a.pattern)) missing.push(`${a.id}: pattern ${a.pattern}`);
      }
      for (const ph of (e as BossDef).phases ?? []) {
        for (const m of ph.mechanics ?? []) if (!getBossMechanic(m)) missing.push(`${e.id}: mechanic ${m}`);
        if (ph.onEnter?.script && !getBossPhaseScript(ph.onEnter.script)) missing.push(`${e.id}: phase script ${ph.onEnter.script}`);
      }
      const ops = (list?: readonly EffectOp[]): void => list?.forEach((o) => void (o.op === 'script' && !getEffectScript(o.id) && missing.push(`${e.id}: effect ${o.id}`)));
      ops(e.onDeath);
    }
    for (const h of DB.hazards.all()) if (h.visual?.startsWith('fk_') && !getHazardScript(h.script)) missing.push(`${h.id}: ${h.script}`);
    for (const m of DB.modifiers.all()) if (m.id.startsWith('mod_fk_') && m.script && !getModifierScript(m.script)) missing.push(m.id);
    for (const q of DB.props.all()) if (q.region === 'frostkrone') q.destructible?.onDestroy?.forEach((o) => void (o.op === 'script' && !getEffectScript(o.id) && missing.push(`${q.id}: ${o.id}`)));
    expect(missing).toEqual([]);
    expect(attacks).toBeGreaterThan(50);
  });
});

describe('enemies', () => {
  it('Frostling: bursts late and marked after his death', () => {
    const { sim, rec, p } = field();
    const e = spawn(sim.world, 'fk_frostling', 20, 15);
    put(sim, 0, 21, 15);
    killActor(sim.world, e, p);
    rec.run(0.3);
    expect(rec.damage.length).toBe(0);
    expect(rec.teles.some((t) => t.shape.k === 'circle' && t.hostile)).toBe(true);
    rec.run(0.6);
    expect(rec.damage.filter((d) => d.target === p.id).length).toBe(1);
  });
  it('Frostling: a burst caught by a barrier chills nobody', () => {
    for (const shielded of [true, false]) {
      const { sim, rec, p } = field();
      const e = spawn(sim.world, 'fk_frostling', 20, 15);
      put(sim, 0, 20.5, 15);
      killActor(sim.world, e, null);
      let chilled = false;
      rec.run(0.9, () => {
        if (shielded && !hasStatus(p, 'barrier') && rec.damage.length === 0) applyStatusId(sim.world, p, 'barrier', 1);
        chilled ||= hasStatus(p, 'chill');
      });
      expect(chilled).toBe(!shielded);
      expect(rec.damage.some((d) => d.target === p.id)).toBe(!shielded);
    }
  });
  it('Gletscherschild: strong front, three fire hits melt the floe for good', () => {
    const { sim, rec } = field();
    const e = tough(spawn(sim.world, 'fk_gletscherschild', 20, 15));
    e.cc |= CC.Root;
    put(sim, 0, 26, 15);
    rec.run(0.3);
    e.facing = 0;
    const front = hit(sim, e, 23, 15);
    const back = hit(sim, e, 17, 15);
    expect(front / back).toBeLessThan(0.7);
    for (let i = 0; i < 3; i++) hit(sim, e, 17, 15, DTYPE_INDEX.fire);
    expect(e.s2).toBe(1);
    rec.run(0.3);
    expect(rec.events.some((q) => q.t === 'float' && q.text === 'Schild geschmolzen!')).toBe(true);
    e.facing = 0;
    const open = hit(sim, e, 23, 15);
    expect(open / hit(sim, e, 17, 15)).toBeCloseTo(1, 1);
    expect(open).toBeGreaterThan(back);
  });
  it('Klagefrau: walks to the frozen before she laments, and they rise', () => {
    const { sim, rec } = field((l) => {
      for (const [x, y] of [[8, 8], [10, 7], [9, 10]]) prop(l, 'fk_frozen_figure', x, y);
    });
    put(sim, 0, 32, 22);
    const e = tough(spawn(sim.world, 'fk_klagefrau', 19, 12));
    let woken = false;
    rec.run(20, () => {
      put(sim, 0, 32, 22);
      woken ||= sim.world.actors.some((a) => a.alive && a.spawnedBy === e.id);
    });
    expect(woken).toBe(true);
    expect(sim.world.props.filter((q) => q.active && q.def.id === 'fk_frozen_figure').length).toBeLessThan(3);
  });
  it('Firnschleicher: hidden from afar, a burning bowl gives him away, so does a wound', () => {
    const hidden = (fire: boolean, wound = false): boolean => {
      const { sim, rec, p } = field((l) => {
        if (fire) l.tags.brazier1 = { x: 20, y: 17 };
      });
      const e = tough(spawn(sim.world, 'fk_firnschleicher', 20, 15));
      put(sim, 0, 36, 26);
      rec.run(1.2, () => {
        e.cc |= CC.Root;
      });
      if (wound) {
        dealDamage(sim.world, p, e, 10, 0, HF.NoCrit | HF.Proc, null, null);
        rec.run(0.05);
      }
      return (e.cc & CC.Stealth) !== 0;
    };
    expect(hidden(false)).toBe(true);
    expect(hidden(true)).toBe(false);
    expect(hidden(false, true)).toBe(false);
  });
  it('Gletscherhauer: breaks thin ice in his charge and stands defenceless afterwards', () => {
    const { sim, rec, p } = field((l) => {
      l.hazards.push({ id: 1, def: 'hz_collapsing_ice', shape: 'rect', x: 20, y: 15, r: 18, h: 12 } as RoomLayout['hazards'][number]);
      for (let y = 4; y < 8; y++) for (let x = 14; x < 26; x++) l.tiles[y * l.w + x] = Tile.Cracked;
    });
    const e = tough(spawn(sim.world, 'fk_gletscherhauer', 12, 15));
    let open = false;
    rec.run(12, () => {
      put(sim, 0, 22, 15);
      open ||= findBuff(e, 'fk_wehrlos') !== null;
    });
    expect(open).toBe(true);
    expect(rec.damage.some((d) => d.target === p.id)).toBe(true);
  });
  it('Kältelicht: puts out the bowl, which stays out for its lock, then it can burn again', () => {
    const { sim, rec } = field((l) => {
      l.tags.brazier1 = { x: 20, y: 15 };
    });
    tough(spawn(sim.world, 'fk_kaeltelicht', 14, 12));
    put(sim, 0, 34, 24);
    const r = bindBraziers(sim.world);
    expect(isLit(r, 0)).toBe(true);
    rec.run(12, () => void put(sim, 0, 34, 24));
    expect(isLit(r, 0)).toBe(false);
    const it0 = r.braziers[0]!;
    let again = it0.usable;
    rec.run(12, () => {
      again ||= it0.usable;
    });
    expect(again).toBe(true);
  });
  it('Schneeweberin: silence and stuns break her weaving; she hovers over thin ice', () => {
    const { sim, rec } = field((l) => {
      l.hazards.push({ id: 1, def: 'hz_collapsing_ice', shape: 'rect', x: 20, y: 15, r: 18, h: 12 } as RoomLayout['hazards'][number]);
      for (let y = 3; y < 27; y++) for (let x = 3; x < 20; x++) l.tiles[y * l.w + x] = Tile.Cracked;
    });
    const e = tough(spawn(sim.world, 'fk_schneeweberin', 12, 15));
    let broken = 0;
    let started = 0;
    rec.run(12, () => {
      put(sim, 0, 24, 15);
      const ai = e.ai!;
      if (ai.state === 1 && ai.atkT > 0.2) {
        started++;
        e.cc |= CC.Silence;
      }
      if (started > 0 && ai.state === 0) broken++;
    });
    expect(started).toBeGreaterThan(0);
    expect(broken).toBeGreaterThan(0);
    expect(sim.world.layout.tiles.includes(Tile.Pit as never)).toBe(false);
    expect(hasStatus(e, 'slow')).toBe(false);
  });
});
