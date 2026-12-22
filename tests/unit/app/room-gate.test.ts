import { describe, expect, it } from 'vitest';
import { MAX_HOLD_S, RoomGate } from '../../../src/app/session/roomGate';
import { HostGame } from '../../../src/app/session/hostGame';
import { ClientGame } from '../../../src/app/session/clientGame';
import type { GameSimImpl } from '../../../src/sim';
import { memoryStore as store, TestLink } from './helpers/duo';

const run = (g: { update(dt: number): unknown }, seconds: number): void => {
  for (let i = 0; i < seconds * 60; i++) g.update(1 / 60);
};
const time = (g: HostGame): number => (g.simulation as GameSimImpl).world.time;

describe('RoomGate', () => {
  it('opens when both screens show the current room, never for an old one, and always after the limit', () => {
    const g = new RoomGate();
    expect(g.tick(1)).toBe(false);
    g.close(true, true);
    g.shownLocal();
    expect(g.tick(0.1)).toBe(true);
    g.shownRemote(g.room - 1);
    expect(g.closed).toBe(true);
    g.shownRemote(g.room);
    expect(g.closed).toBe(false);
    g.close(true, true);
    expect(g.tick(MAX_HOLD_S - 0.1)).toBe(true);
    expect(g.tick(0.2)).toBe(false);
    g.close(false, true);
    g.dropRemote();
    expect(g.closed).toBe(false);
  });
});

describe('session', () => {
  it('solo: the simulation stands still until the renderer reports the room', () => {
    const g = new HostGame({ profile: store('A'), classId: 'vernichter', session: null, sessionId: 's', seed: 3, roomGate: true });
    run(g, 1);
    const t = time(g);
    run(g, 2);
    expect(time(g)).toBe(t);
    g.roomShown();
    run(g, 1);
    expect(time(g)).toBeGreaterThan(t + 0.9);
  });
  it('co-op: a new room waits for both devices, then both continue', () => {
    const { host: a, guest: b } = new TestLink();
    const host = new HostGame({ profile: store('A'), classId: 'vernichter', session: a, sessionId: 's', seed: 3, roomGate: true });
    const client = new ClientGame({ profile: store('B'), classId: 'arkanistin', session: b, sessionId: 's2' });
    run(host, 0.1);
    host.roomShown();
    run(host, 0.5);
    expect(client.layout?.scene).toBe('hub');
    host.requestScene('training');
    run(host, 0.2);
    expect(client.layout?.scene).toBe('training');
    const t = time(host);
    host.roomShown();
    run(host, 1);
    expect(time(host)).toBe(t); // the partner still builds
    client.roomShown();
    run(host, 1);
    expect(time(host)).toBeGreaterThan(t + 0.9);
    client.setInput({ seq: 0, mx: 1, my: 0, buttons: 0, ax: 0, ay: 0 });
    for (let i = 0; i < 60; i++) {
      client.update(1 / 60);
      host.update(1 / 60);
    }
    expect((host.simulation as GameSimImpl).world.players[1]!.actor.vx).toBeGreaterThan(0.5);
  });
});
