/** What lasts in a room is part of its layout: World.emit keeps it there for whoever builds the room later (core/room_state). */
import { describe, expect, it } from 'vitest';
import type { HazardInst, RoomLayout, SimEvent } from '../../../src/sim/api';
import { Tile } from '../../../src/sim/api';
import { decodeLayout, encodeLayout } from '../../../src/net/replication';
import { keepRoomState } from '../../../src/sim/core/room_state';
import { getModifierScript } from '../../../src/sim/enemies/modifiers';
import { DB, loadout, mkRoom, openRoom } from './regions/versunkenes_reich/kit';
import { Recorder } from './regions/versunkenes_reich/kit';
import { fillRect } from '../../../src/sim/world/grid';

const hz = (id: number, def: string, o: Partial<HazardInst> = {}): HazardInst => ({ id, def, shape: 'circle', x: 10, y: 10, r: 2, ...o });
const wire = (l: RoomLayout): RoomLayout => decodeLayout(JSON.parse(JSON.stringify(encodeLayout(l))) as ReturnType<typeof encodeLayout>);

describe('keepRoomState', () => {
  const play = (l: RoomLayout, ...events: SimEvent[]): RoomLayout => {
    for (const e of events) keepRoomState(l, e);
    return l;
  };
  it('a hazard keeps its warning and its work, forgets its rest, and remembers going out for good', () => {
    const l = openRoom(20, 20);
    l.hazards.push(hz(1, 'hz_teleport_field'), hz(2, 'hz_current'));
    play(l, { t: 'hazard', id: 1, state: 'off' }, { t: 'hazard', id: 2, state: 'warn', dir: 1 });
    expect(l.hazards.map((h) => [h.state, h.stateDir])).toEqual([['off', undefined], ['warn', 1]]);
    play(l, { t: 'hazard', id: 2, state: 'on', dir: 2 });
    expect([l.hazards[1].state, l.hazards[1].stateDir]).toEqual(['on', 2]);
    play(l, { t: 'hazard', id: 2, state: 'off' });
    expect(l.hazards[1].state).toBeUndefined();
    expect(JSON.stringify(wire(l).hazards)).toBe(JSON.stringify(l.hazards));
  });
  it('a change of the same thing replaces the older one; cutscenes and passing events leave nothing', () => {
    const l = openRoom(20, 20);
    play(l, { t: 'env', change: 'one', hold: 'arena' }, { t: 'env', change: 'x', hold: 'slab_0' }, { t: 'env', change: 'two', hold: 'arena' }, { t: 'env', change: 'eclipse_warn' }, { t: 'env', change: 'cut', hold: 'arena', cut: true }, { t: 'env', change: 'darkness_40', cut: true });
    // in the order in which they happened: replayed, the last word is the one that was spoken last
    expect(l.holds).toEqual([{ key: 'slab_0', change: 'x' }, { key: 'arena', change: 'two' }]);
    expect([l.darkness, l.limitedSight]).toEqual([0, undefined]);
    play(l, { t: 'env', change: 'darkness_40' });
    expect([wire(l).darkness, wire(l).limitedSight]).toEqual([0.4, 0.4]);
  });
});

describe('the copy of a guest who was there from the beginning', () => {
  it('follows weather and pools too, so that a renderer that lost its context rebuilds the room of now', () => {
    const l = openRoom(20, 20);
    l.hazards.push(hz(4, 'hz_corruption_pool', { r: 2.5 }));
    keepRoomState(l, { t: 'env', change: 'weather_black_sun' });
    keepRoomState(l, { t: 'env', change: 'pool_4_17' });
    expect([l.weather, l.hazards[0].r]).toEqual(['black_sun', 1.7]);
    // the host's radius is finer than the message: the rules never feel the rounding
    l.hazards[0].r = 1.6543;
    keepRoomState(l, { t: 'env', change: 'pool_4_17' });
    expect(l.hazards[0].r).toBe(1.6543);
    keepRoomState(l, { t: 'env', change: 'pool_4_0' });
    expect(l.hazards[0].r).toBe(0);
  });
  it('a force keeps its direction', () => {
    const l = openRoom(20, 20);
    keepRoomState(l, { t: 'env', change: 'ab_gravity_on', hold: 'gravity', dir: 1.5, dur: 6 });
    expect(wire(l).holds).toEqual([{ key: 'gravity', change: 'ab_gravity_on', dir: 1.5 }]);
  });
});

describe('Finsternis (mod_darkness)', () => {
  const start = (mood: number): { l: RoomLayout; sent: string[] } => {
    const l = openRoom(24, 20);
    l.darkness = mood;
    const sim = mkRoom([loadout('vernichter')], l);
    const rec = new Recorder(sim);
    const def = DB.modifiers.all().find((m) => m.script === 'mod_darkness');
    expect(def).toBeDefined();
    getModifierScript('mod_darkness')?.onRoomStart?.(sim.world, def as never);
    rec.run(0.1);
    return { l: sim.world.layout, sent: rec.events.filter((e) => e.t === 'env').map((e) => (e as { change: string }).change) };
  };
  it('limits the sight as a rule in every room, also in one that is dark by itself', () => {
    for (const mood of [0, 1]) {
      const { l, sent } = start(mood);
      expect(sent).toEqual(['darkness_100']);
      expect([l.darkness, l.limitedSight]).toEqual([1, 1]);
      expect(wire(l).limitedSight).toBe(1);
    }
  });
});

describe('water that is high from the beginning', () => {
  it('says so in the layout, so that its first warning is not taken for a rising tide', () => {
    const l = openRoom(40, 30);
    fillRect(l, 10, 8, 12, 10, Tile.FloorAlt);
    l.hazards.push(hz(1, 'hz_flood', { shape: 'rect', x: 20, y: 15, r: 0, h: 0, phase: 13 }));
    const sim = mkRoom([loadout('vernichter')], l);
    expect(sim.world.tile(12, 10)).toBe(Tile.Water);
    expect(l.hazards[0].state).toBe('on');
    expect(l.holds).toEqual([{ key: 'water', change: 'vr_flood_high' }]);
  });
});
