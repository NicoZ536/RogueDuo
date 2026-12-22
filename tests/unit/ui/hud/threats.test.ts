// @vitest-environment happy-dom
/** Room threats of the later regions: tide, live water, the bond; and what somebody sees who joins in the middle. */
import { beforeEach, describe, expect, it } from 'vitest';
import '@/data/content';
import type { RoomLayout, SimEvent } from '@/sim/api';
import { ThreatChip } from '@/ui/hud/threats';

let chip: ThreatChip;
let layout: RoomLayout;
beforeEach(() => {
  chip = new ThreatChip();
  layout = { roomId: 1, scene: 'versunkenes_reich', roomType: 'combat', theme: '', seed: 1, w: 20, h: 20, tiles: new Uint8Array(400), props: [], hazards: [{ id: 3, def: 'hz_flood', shape: 'rect', x: 10, y: 10, r: 0, h: 0 }], lights: [], spawns: [], darkness: 0, tags: {} } as unknown as RoomLayout;
});
const send = (e: SimEvent): void => chip.handleEvent(e, layout);
const env = (change: string, dur?: number): void => send({ t: 'env', change, dur });
const step = (dt = 0.1, n = 1): string => {
  for (let i = 0; i < n; i++) chip.update(dt, null, null as never);
  if (!chip.visible) return '';
  return Array.from(chip.el.querySelectorAll<HTMLElement>('span')).filter((x) => !x.hidden && !x.querySelector('span,svg') && !x.className.includes('icon') && !x.className.includes('arrow')).map((x) => x.textContent).join(' ').trim();
};

describe('tide', () => {
  it('rises, stands, falls and is over', () => {
    send({ t: 'hazard', id: 3, state: 'warn', dur: 3 });
    expect(step()).toBe('Wasser steigt 3 s');
    send({ t: 'hazard', id: 3, state: 'on', dur: 8 });
    env('vr_flood_high');
    expect(step()).toBe('Hochwasser 8 s');
    send({ t: 'hazard', id: 3, state: 'warn', dur: 3 });
    expect(step()).toBe('Wasser fällt 3 s');
    expect(chip.el.classList.contains('is-calm')).toBe(true);
    send({ t: 'hazard', id: 3, state: 'off' });
    env('vr_flood_low');
    expect(step()).toBe('');
  });
  it('the high water of a whole phase gives way to the current in it and comes back after', () => {
    env('lk_flut');
    expect(step()).toBe('Hochwasser');
    env('lk_blitz_warn', 2.5);
    expect(step()).toBe('Blitz ins Wasser 3 s');
    env('lk_blitz_an', 5);
    expect(step()).toBe('Wasser unter Strom 5 s');
    env('lk_blitz_aus');
    expect(step()).toBe('Hochwasser');
    env('lk_abgelassen');
    expect(step()).toBe('');
  });
});

describe('bond', () => {
  it('names the rule that holds now, with its own seconds', () => {
    env('bond_far_warn', 2);
    expect(step()).toBe('Band strafft sich 2 s');
    env('bond_far', 6);
    expect(step()).toBe('Nah beieinander 6 s');
    env('bond_crimson');
    expect(step()).toBe('');
    env('bond_near_warn', 2);
    env('bond_near', 6);
    expect(step()).toBe('Abstand halten 6 s');
    // a knot beside it has its own clock, afterwards the rule counts on
    env('bond_knot', 3);
    expect(step()).toBe('Vertauschung 3 s');
    env('bond_near', 2);
    expect(step()).toBe('Abstand halten 2 s');
    env('normal');
    expect(step()).toBe('');
  });
  it('a full bond has no clock; its marks on the players take nothing away from it', () => {
    env('soul_overfill');
    expect(step()).toBe('Band entladen');
    send({ t: 'telegraph', id: 5, shape: { k: 'circle', r: 1.2 }, x: 0, y: 0, dir: 0, dur: 1.5, hostile: true });
    expect(step(0.5, 8)).toBe('Band entladen');
  });
});

describe('joining in the middle', () => {
  it('shows what holds in the room, but not what has long passed', () => {
    layout.holds = [{ key: 'charge', change: 'lk_blitz_an' }, { key: 'traps', change: 'vw_traps_on' }];
    chip.enter(layout);
    expect(step()).toBe('Wasser unter Strom');
    layout.holds = [{ key: 'traps', change: 'vw_traps_on' }];
    chip.enter(layout);
    expect(step()).toBe('');
    layout.hazards[0]!.state = 'on';
    chip.enter(layout);
    expect(step()).toBe('Hochwasser');
    send({ t: 'hazard', id: 3, state: 'warn', dur: 3 });
    expect(step()).toBe('Wasser fällt 3 s');
  });
  it('counts the seconds of the world, which stands still while a partner builds the room', () => {
    let t = 100;
    const world = (seconds: number, speed: number): void => {
      for (let i = 0; i < seconds * 60; i++) chip.update(1 / 60, null, null as never, (t += speed / 60));
    };
    world(0.1, 1);
    env('ab_gravity_on', 6);
    world(1.5, 1);
    expect(chip.el.textContent).toContain('5 s');
    world(30, 0);
    expect(chip.visible).toBe(true);
    expect(chip.el.textContent).toContain('5 s');
    world(8, 1);
    expect(chip.visible).toBe(false);
  });
});
