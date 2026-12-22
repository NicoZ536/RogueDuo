/** The guest's own movement: dash without waiting for the host, props that fell or were raised in the meantime. */
import { describe, expect, it } from 'vitest';
import { DB } from '../../../src/data/registry';
import type { FrameView } from '../../../src/render/api';
import { Slot } from '../../../src/sim/api';
import { Duo } from './helpers/duo';

const own = (f: FrameView): { x: number; y: number } => {
  const e = f.ents.find((x) => x.id === f.localEnt)!;
  return { x: e.x, y: e.y };
};

/** Guest alone at a free spot of the training ground. */
function training(delay: number): Duo {
  const d = new Duo({ delay });
  d.host.requestScene('training');
  d.play(1.5);
  return d;
}

function put(d: Duo, x: number, y: number): void {
  const a = d.world.players[1]!.actor;
  a.x = x;
  a.y = y;
  d.play(1);
}

describe('dash of the guest', () => {
  it('starts on the own screen before the host has even heard of it, and ends where the host ends', () => {
    const d = training(0.1);
    const start = own(d.guest.update(0));
    d.guest.command({ c: 'cast', slot: Slot.Dash, ax: -1, ay: 0 });
    d.play(0.1);
    const early = own(d.guest.update(0));
    const host = d.world.players[1]!.actor;
    expect(host.x).toBeCloseTo(start.x, 1);
    expect(start.x - early.x).toBeGreaterThan(0.8);
    let back = 0;
    let last = early.x;
    d.play(1, () => {
      const x = own(d.guest.update(0)).x;
      back = Math.max(back, x - last);
      last = x;
    });
    expect(back).toBeLessThan(0.1); // no rubber band
    expect(start.x - host.x).toBeGreaterThan(2);
    expect(last).toBeCloseTo(host.x, 1);
    d.dispose();
  });

  it('is sent once, in order with other commands, and does not come to life after a pause', () => {
    const d = training(0);
    const cmds = (): unknown[] => d.link.sent(1, 'cmd').map((m) => (m.m === 'cmd' ? m.cmd : null));
    const n = cmds().length;
    d.guest.command({ c: 'cast', slot: Slot.Dash });
    d.guest.command({ c: 'interact', target: 0 } as never);
    d.play(0.2);
    expect(cmds().slice(n)).toEqual([{ c: 'cast', slot: Slot.Dash }, { c: 'interact', target: 0 }]);
    d.play(5);
    d.host.setPaused(true);
    d.play(0.1);
    const x = own(d.guest.update(0));
    d.guest.command({ c: 'cast', slot: Slot.Dash, ax: -1, ay: 0 });
    d.play(0.3);
    expect(own(d.guest.update(0)).x).toBeCloseTo(x.x, 1);
    d.dispose();
  });
});

describe('props', () => {
  /** A destructible blocking prop next to the guest, known to the host only by its entity. */
  function raise(d: Duo, x: number, y: number): number {
    const def = DB.props.all().find((p) => p.destructible && p.radius >= 0.4)!;
    const w = d.world;
    const p = w.spawnProp();
    p.def = def;
    p.defIndex = DB.props.index(def.id);
    p.x = x;
    p.y = y;
    p.radius = def.radius;
    p.hp = p.maxHp = 50;
    p.propIndex = w.layout.props.length;
    w.layout.props.push({ def: def.id, x, y, rot: 0, scale: 1, variant: 0, ent: p.id });
    return p.id;
  }
  function destroy(d: Duo, id: number): void {
    const w = d.world;
    const p = w.props.find((q) => q.active && q.id === id)!;
    p.active = false;
    w.deadProps.add(id);
    w.emit({ t: 'death', ent: id, kind: 7, def: p.defIndex, x: p.x, y: p.y, elite: false, boss: false });
  }
  /** Walks left for a second; returns how far the picture jumps against the walk and the gap to the host. */
  function walk(d: Duo): { moved: number; gap: number } {
    const from = own(d.guest.update(0)).x;
    let gap = 0;
    d.guest.setInput({ seq: 0, mx: -1, my: 0, buttons: 0, ax: 0, ay: 0 });
    d.play(0.5, () => {
      gap = Math.max(gap, Math.abs((d.guest as unknown as { predictor: { x: number } }).predictor.x - d.world.players[1]!.actor.x));
    });
    d.guest.setInput({ seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 });
    d.play(0.3);
    return { moved: from - own(d.guest.update(0)).x, gap };
  }

  it('a prop raised in the middle of a room blocks the guest, a destroyed one does not, also after a reconnect', () => {
    const d = training(0);
    const a = d.world.players[1]!.actor;
    const [x, y] = [a.x, a.y];
    const free = walk(d);
    expect(free.moved).toBeGreaterThan(1.5);
    put(d, x, y);
    const id = raise(d, x - 1.3, y);
    d.play(0.2);
    const blocked = walk(d);
    expect(blocked.gap).toBeLessThan(0.3);
    expect(blocked.moved).toBeLessThan(free.moved - 0.3);
    destroy(d, id);
    put(d, x, y);
    const open = walk(d);
    expect(open.moved).toBeCloseTo(free.moved, 0);
    expect(open.gap).toBeLessThan(0.3);
    d.link.drop();
    d.play(0.2);
    d.link.restore();
    put(d, x, y);
    expect(walk(d).gap).toBeLessThan(0.3);
    // a guest who joins now has never seen it stand
    d.link.drop();
    d.host.continueSolo();
    d.play(0.2);
    d.link.restore();
    d.play(0.3);
    put(d, x, y);
    expect(walk(d).gap).toBeLessThan(0.3);
    d.dispose();
  });

  it('scenery that the host takes out of the room no longer blocks the guest', () => {
    const d = training(0);
    const a = d.world.players[1]!.actor;
    const [x, y] = [a.x, a.y];
    const free = walk(d);
    const def = DB.props.all().find((p) => !p.destructible && p.radius >= 0.4)!;
    // part of the room from the start: no entity, neither here nor there
    const prop = (): (typeof d.world.layout.props)[number] => ({ def: def.id, x: x - 1.3, y, rot: 0, scale: 1, variant: 0, ent: 0 });
    d.world.layout.props.push(prop());
    d.guest.layout!.props.push(prop());
    put(d, x, y);
    expect(walk(d).moved).toBeLessThan(free.moved - 0.3);
    // what sim/regions/finsternis removeProp does: an entity only to leave the stage
    const p = d.world.spawnProp();
    p.def = def;
    p.defIndex = DB.props.index(def.id);
    p.x = x - 1.3;
    p.y = y;
    d.world.layout.props.at(-1)!.ent = p.id;
    destroy(d, p.id);
    put(d, x, y);
    const open = walk(d);
    expect(open.moved).toBeCloseTo(free.moved, 0);
    expect(open.gap).toBeLessThan(0.3);
    d.dispose();
  });
});
