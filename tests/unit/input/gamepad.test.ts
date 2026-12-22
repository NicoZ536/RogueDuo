// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActionCore } from '@/input/core';
import { GamepadInput } from '@/input/gamepad';
import { Btn, Slot, type PlayerCommand } from '@/sim/api';

interface Pad {
  index: number;
  connected: boolean;
  axes: number[];
  buttons: { pressed: boolean; value: number }[];
}
const A = 0;
const X = 2;

describe('gamepad connection', () => {
  let pads: (Pad | null)[];
  let core: ActionCore;
  let cmds: PlayerCommand[];
  let pad: GamepadInput;
  const now = 1000;

  const plug = (index = 0): Pad => (pads[index] = { index, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) });
  const fire = (type: string, gamepad: Pad): void => void window.dispatchEvent(Object.assign(new Event(type), { gamepad }));
  const create = (): GamepadInput => new GamepadInput({ core, now: () => now, action: () => undefined, activity: () => undefined });
  const attacking = (): boolean => (core.buttons(now + 1000) & Btn.Attack) !== 0;

  beforeEach(() => {
    pads = [null, null, null, null];
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
    cmds = [];
    core = new ActionCore({ emit: (c) => cmds.push(c) });
    pad = create();
  });
  afterEach(() => {
    pad.dispose();
    delete (navigator as { getGamepads?: unknown }).getGamepads;
  });

  it('losing the pad lets go of what was held and leaves the buttons usable', () => {
    const p = plug();
    fire('gamepadconnected', p);
    p.buttons[A]!.pressed = p.buttons[X]!.pressed = true;
    p.axes[0] = 1;
    pad.poll();
    expect(attacking()).toBe(true);
    expect(pad.x).toBe(1);
    expect(cmds).toEqual([{ c: 'cast', slot: Slot.Skill1 }]);

    fire('gamepaddisconnected', p); // still listed while the event runs
    pads[0] = null;
    expect(pad.connected).toBe(0);
    expect(attacking()).toBe(false);
    expect(pad.x).toBe(0);

    const again = plug();
    fire('gamepadconnected', again);
    again.buttons[A]!.pressed = again.buttons[X]!.pressed = true;
    pad.poll();
    expect(cmds).toHaveLength(2);
    again.buttons[A]!.pressed = again.buttons[X]!.pressed = false;
    pad.poll();
    expect(attacking()).toBe(false);
  });

  it('a pad that silently vanishes from the list is let go as well', () => {
    const p = plug();
    fire('gamepadconnected', p);
    p.buttons[A]!.pressed = true;
    pad.poll();
    pads[0] = null;
    pad.poll();
    expect(attacking()).toBe(false);
  });

  it('a pad that was announced before this session works at once', () => {
    const p = plug(1);
    fire('gamepadconnected', p);
    pad.dispose();
    pad = create(); // second session on the same page: no new event
    p.buttons[X]!.pressed = true;
    pad.poll();
    expect(cmds).toEqual([{ c: 'cast', slot: Slot.Skill1 }]);
  });

  it('works without the Gamepad API or when it is blocked', () => {
    pad.dispose();
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: vi.fn(() => { throw new Error('SecurityError'); }) });
    pad = create();
    expect(pad.connected).toBe(0);
    pad.poll();
  });
});
