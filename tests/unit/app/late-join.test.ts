/** A guest who joins in the middle of a room gets the room as it is now, not as it was built; both copies stay equal. */
import { describe, expect, it } from 'vitest';
import { ClientGame } from '../../../src/app/session/clientGame';
import { HostGame } from '../../../src/app/session/hostGame';
import { encodeLayout } from '../../../src/net/replication';
import type { RoomLayout } from '../../../src/sim/api';
import type { GameSimImpl } from '../../../src/sim';
import { memoryStore as store, TestLink } from './helpers/duo';

const run = (g: { update(dt: number): unknown }, seconds: number): void => {
  for (let i = 0; i < seconds * 60; i++) g.update(1 / 60);
};
const world = (g: HostGame): GameSimImpl['world'] => (g.simulation as GameSimImpl).world;
const json = (l: RoomLayout | null | undefined): string => (l ? JSON.stringify(encodeLayout(l)) : '');

describe('what lasts in a room', () => {
  it('reaches a guest who was there by its events and a guest who comes later with the layout', () => {
    const link = new TestLink();
    const { host: a, guest: b } = link;
    const host = new HostGame({ profile: store('A'), classId: 'vernichter', session: a, sessionId: 's', seed: 3 });
    const guest = new ClientGame({ profile: store('B'), classId: 'arkanistin', session: b, sessionId: 's2' });
    run(host, 0.5);
    host.requestScene('training');
    run(host, 0.5);
    expect(guest.layout?.scene).toBe('training');
    const w = world(host);
    w.emit({ t: 'env', change: 'darkness_100' });
    w.emit({ t: 'env', change: 'ab_slab_broken_2', hold: 'slab_2' });
    run(host, 0.2);
    expect([guest.layout?.limitedSight, guest.layout?.darkness, guest.layout?.holds]).toEqual([1, 1, [{ key: 'slab_2', change: 'ab_slab_broken_2' }]]);
    // equal copies: a short break of the connection does not rebuild the room
    expect(json(guest.layout)).toBe(json(w.layout));
    link.drop();
    run(host, 0.2);
    const late = new ClientGame({ profile: store('C'), classId: 'arkanistin', session: b, sessionId: 's3' });
    link.restore();
    run(host, 0.5);
    expect(late.layout?.scene).toBe('training');
    expect([late.layout?.limitedSight, late.layout?.holds]).toEqual([1, [{ key: 'slab_2', change: 'ab_slab_broken_2' }]]);
  });
});
