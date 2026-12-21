// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createInput, type InputSystem } from '@/input';
import { openLayoutEditor } from '@/input/layoutEditor';
import { Btn, Slot, type PlayerCommand, type PlayerInput, type SlotHud } from '@/sim/api';
import { createMockContext, type MockContext } from '@/ui/harness/mockContext';

const slots = (): SlotHud[] => ['basic', 's1', 's2', 's3', 'dash', 'ult'].map((ability) => ({ ability, cd: 0, cdMax: 5, charges: 1, maxCharges: 1, usable: true, active: false }));

function pointer(el: Element, type: string, id: number, x: number, y: number, pointerType = 'touch'): void {
  const e = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, clientX: x, clientY: y, pointerType, button: 0 } as PointerEventInit);
  el.dispatchEvent(e);
}

describe('touch controls (DOM)', () => {
  let ctx: MockContext;
  let root: HTMLElement;
  let input: InputSystem;
  let cmds: PlayerCommand[];
  let now = 1000;
  const pi: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
  const q = (sel: string): HTMLElement => root.querySelector(sel) as HTMLElement;
  const btn = (id: string): HTMLElement => q(`.rdi-btn[data-control="${id}"]`);

  beforeEach(() => {
    ctx = createMockContext({ delay: 0 });
    root = document.createElement('div');
    document.body.appendChild(root);
    now = 1000;
    input = createInput({ root, ctx, now: () => now });
    cmds = [];
    input.onCommand((c) => cmds.push(c));
    input.setContext({ interactPrompt: null, slots: slots(), aim: [null, { range: 8, ground: false }, null, null, null, null] });
    pi.seq = 0;
  });
  afterEach(() => {
    input.dispose();
    root.remove();
  });

  it('builds one control per button plus the joystick and hides the contextual ones', () => {
    expect(root.querySelectorAll('.rdi-btn')).toHaveLength(9);
    expect(q('.rdi-stick')).toBeTruthy();
    expect(btn('interact').classList.contains('is-hidden')).toBe(true);
    input.setContext({ interactPrompt: 'Öffnen', slots: slots() });
    expect(btn('interact').classList.contains('is-hidden')).toBe(false);
    const s = slots();
    s[Slot.Ultimate]!.ability = '';
    input.setContext({ interactPrompt: null, slots: s, soulHidden: true, potionHidden: true });
    for (const id of ['ultimate', 'soul', 'potion', 'interact']) expect(btn(id).classList.contains('is-hidden'), id).toBe(true);
    expect(input.face('attack')).toBe(btn('attack').querySelector('.rdi-btn__face'));
    expect(input.control('stick')).toBe(q('.rdi-stick'));
  });

  it('samples movement from the floating joystick and increments seq', () => {
    const zone = q('.rdi-zone');
    pointer(zone, 'pointerdown', 1, 120, 200);
    input.sample(pi);
    expect(pi.seq).toBe(1);
    expect(pi.mx).toBe(0);
    pointer(zone, 'pointermove', 1, 220, 200);
    input.sample(pi);
    expect(pi.seq).toBe(2);
    expect(pi.mx).toBeCloseTo(1, 5);
    expect(pi.my).toBeCloseTo(0, 5);
    pointer(zone, 'pointermove', 1, 215, 200); // tiny step back from the rim: analog
    input.sample(pi);
    expect(pi.mx).toBeGreaterThan(0.5);
    expect(pi.mx).toBeLessThan(1);
    pointer(zone, 'pointerup', 1, 215, 200);
    input.sample(pi);
    expect(pi.mx).toBe(0);
  });

  it('true multi-touch: joystick, held attack and a skill tap at the same time', () => {
    const zone = q('.rdi-zone');
    pointer(zone, 'pointerdown', 1, 100, 200);
    pointer(zone, 'pointermove', 1, 100, 100);
    pointer(btn('attack'), 'pointerdown', 2, 700, 300);
    pointer(btn('dash'), 'pointerdown', 3, 600, 300);
    input.sample(pi);
    expect(pi.my).toBeCloseTo(-1, 5);
    expect(pi.buttons & Btn.Attack).toBe(Btn.Attack);
    expect(cmds).toEqual([{ c: 'cast', slot: Slot.Dash }]);
    expect(btn('attack').classList.contains('is-down')).toBe(true);
    // releasing one pointer leaves the others untouched
    pointer(btn('dash'), 'pointerup', 3, 600, 300);
    now += 500;
    input.sample(pi);
    expect(pi.buttons & Btn.Attack).toBe(Btn.Attack);
    expect(pi.my).toBeCloseTo(-1, 5);
    // a foreign pointer id must not release a button it does not own
    pointer(btn('attack'), 'pointerup', 9, 700, 300);
    input.sample(pi);
    expect(pi.buttons & Btn.Attack).toBe(Btn.Attack);
    pointer(btn('attack'), 'pointerup', 2, 700, 300);
    now += 500;
    input.sample(pi);
    expect(pi.buttons).toBe(0);
    expect(btn('attack').classList.contains('is-down')).toBe(false);
  });

  it('buttons react on pointerdown, never on click', () => {
    btn('dash').click();
    expect(cmds).toEqual([]);
    pointer(btn('dash'), 'pointerdown', 4, 0, 0);
    expect(cmds).toEqual([{ c: 'cast', slot: Slot.Dash }]);
  });

  it('pointercancel never sticks and never casts', () => {
    const zone = q('.rdi-zone');
    pointer(zone, 'pointerdown', 1, 100, 200);
    pointer(zone, 'pointermove', 1, 200, 200);
    pointer(btn('attack'), 'pointerdown', 2, 700, 300);
    pointer(btn('skill1'), 'pointerdown', 3, 600, 200); // aimable: waits for release
    pointer(btn('skill1'), 'pointermove', 3, 660, 200);
    expect(input.aim.active).toBe(true);
    pointer(zone, 'pointercancel', 1, 200, 200);
    pointer(btn('attack'), 'pointercancel', 2, 700, 300);
    pointer(btn('skill1'), 'pointercancel', 3, 660, 200);
    now += 500;
    input.sample(pi);
    expect(pi).toMatchObject({ mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 });
    expect(input.aim.active).toBe(false);
    expect(cmds).toEqual([]);
    expect(root.querySelectorAll('.is-down, .is-aiming, .is-active')).toHaveLength(0);
  });

  it('window blur and a hidden page release everything', () => {
    pointer(q('.rdi-zone'), 'pointerdown', 1, 100, 200);
    pointer(q('.rdi-zone'), 'pointermove', 1, 200, 200);
    pointer(btn('attack'), 'pointerdown', 2, 700, 300);
    window.dispatchEvent(new Event('blur'));
    now += 500;
    input.sample(pi);
    expect(pi).toMatchObject({ mx: 0, my: 0, buttons: 0 });
    // the old pointers going up later must not do anything
    pointer(btn('attack'), 'pointerup', 2, 700, 300);
    expect(cmds).toEqual([]);

    pointer(btn('attack'), 'pointerdown', 5, 700, 300);
    window.dispatchEvent(new Event('pagehide'));
    now += 500;
    input.sample(pi);
    expect(pi.buttons).toBe(0);
  });

  it('dragging a skill button aims manually and casts with the direction on release', () => {
    const b = btn('skill1');
    pointer(b, 'pointerdown', 1, 600, 200);
    expect(b.classList.contains('is-aiming')).toBe(true);
    pointer(b, 'pointermove', 1, 600, 140);
    input.sample(pi);
    expect(pi.ax).toBeCloseTo(0, 5);
    expect(pi.ay).toBeCloseTo(-1, 5);
    pointer(b, 'pointerup', 1, 600, 140);
    expect(cmds).toEqual([{ c: 'cast', slot: Slot.Skill1, ax: 0, ay: -1 }]);
    input.sample(pi);
    expect(pi.ay).toBe(0);
    // quick tap = auto aim
    pointer(b, 'pointerdown', 2, 600, 200);
    pointer(b, 'pointerup', 2, 601, 201);
    expect(cmds[1]).toEqual({ c: 'cast', slot: Slot.Skill1 });
  });

  it('maps the stick to world axes with the camera yaw', () => {
    (ctx.renderer.camera as { yaw: number }).yaw = Math.PI / 2;
    const zone = q('.rdi-zone');
    pointer(zone, 'pointerdown', 1, 100, 200);
    pointer(zone, 'pointermove', 1, 300, 200); // screen right
    input.sample(pi);
    expect(pi.mx).toBeCloseTo(0, 5);
    expect(pi.my).toBeCloseTo(-1, 5);
  });

  it('disabled input samples neutral, emits nothing and releases what was held', () => {
    pointer(btn('attack'), 'pointerdown', 1, 0, 0);
    input.setEnabled(false);
    expect(input.enabled).toBe(false);
    pointer(btn('dash'), 'pointerdown', 2, 0, 0);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'q' }));
    input.sample(pi);
    expect(pi).toMatchObject({ mx: 0, my: 0, buttons: 0 });
    expect(cmds).toEqual([]);
    expect(q('.rdi-root').classList.contains('is-off')).toBe(true);
    input.setEnabled(true);
    pointer(btn('dash'), 'pointerdown', 3, 0, 0);
    expect(cmds).toHaveLength(1);
  });

  it('keyboard: WASD moves (normalised diagonals), keys press buttons, Tab asks for the map', () => {
    const actions: string[] = [];
    input.onAction((a) => actions.push(a));
    const key = (type: string, code: string, k = ''): void => void window.dispatchEvent(new KeyboardEvent(type, { code, key: k, bubbles: true, cancelable: true }));
    key('keydown', 'KeyD');
    key('keydown', 'KeyS');
    input.sample(pi);
    expect(pi.mx).toBeCloseTo(Math.SQRT1_2, 5);
    expect(pi.my).toBeCloseTo(Math.SQRT1_2, 5);
    key('keyup', 'KeyS');
    input.sample(pi);
    expect(pi.mx).toBe(1);
    expect(input.device).toBe('keyboard');
    key('keydown', 'Space', ' ');
    input.sample(pi);
    expect(pi.buttons & Btn.Attack).toBe(Btn.Attack);
    key('keydown', 'Digit2', '2');
    key('keydown', 'ShiftLeft', 'Shift');
    key('keydown', 'KeyR', 'r');
    key('keydown', 'KeyQ', 'q');
    key('keydown', 'KeyG', 'g');
    key('keydown', 'KeyF', 'f');
    expect(cmds).toEqual([{ c: 'cast', slot: Slot.Skill2 }, { c: 'cast', slot: Slot.Dash }, { c: 'cast', slot: Slot.Ultimate }, { c: 'potion' }, { c: 'soulAct' }, { c: 'interact' }]);
    key('keydown', 'Tab', 'Tab');
    expect(actions).toEqual(['map']);
    key('keyup', 'Space', ' ');
    key('keyup', 'KeyD');
    now += 500;
    input.sample(pi);
    expect(pi).toMatchObject({ mx: 0, my: 0, buttons: 0 });
  });

  it('applies settings live: left-handed class, opacity, hidden potion button', () => {
    ctx.profile.updateSettings((s) => {
      s.controls.leftHanded = true;
      s.controls.buttonOpacity = 0.5;
      s.controls.showPotionButton = false;
      s.controls.joystickMode = 'fixed';
    });
    const el = q('.rdi-root');
    expect(el.classList.contains('is-left')).toBe(true);
    expect(el.classList.contains('is-fixed')).toBe(true);
    expect(el.style.getPropertyValue('--rdi-opacity')).toBe('0.5');
    expect(btn('potion').classList.contains('is-hidden')).toBe(true);
  });

  it('dispose removes the DOM and stops listening', () => {
    input.dispose();
    expect(root.querySelector('.rdi-root')).toBeNull();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'q' }));
    expect(cmds).toEqual([]);
  });
});

describe('layout editor (DOM)', () => {
  it('opens, persists a drag into settings.controls.layout and closes with "Fertig"', async () => {
    const ctx = createMockContext({ delay: 0 });
    const done = openLayoutEditor(ctx);
    expect(openLayoutEditor(ctx)).toBe(done); // one editor at a time
    const el = document.querySelector('.rdi-edit') as HTMLElement;
    expect(el).toBeTruthy();
    expect(el.querySelectorAll('.rdi-edit__ctl')).toHaveLength(10);
    const dash = el.querySelector('.rdi-edit__ctl[data-control="dash"]') as HTMLElement;
    pointer(dash, 'pointerdown', 1, 500, 300);
    expect(dash.classList.contains('is-selected')).toBe(true);
    expect(el.querySelector('.rdi-edit__name')!.textContent).toBe('Ausweichen');
    pointer(el, 'pointermove', 1, 420, 260);
    pointer(el, 'pointerup', 1, 420, 260);
    const stored = ctx.profile.profile.settings.controls.layout.dash;
    expect(stored).toBeTruthy();
    expect(stored!.x).toBeGreaterThanOrEqual(0);
    expect(stored!.x).toBeLessThanOrEqual(1);
    // slider scales the selected control
    const slider = el.querySelector('.rdi-edit__slider') as HTMLInputElement;
    slider.value = '1.4';
    slider.dispatchEvent(new Event('input'));
    slider.dispatchEvent(new Event('change'));
    expect(ctx.profile.profile.settings.controls.layout.dash!.scale).toBe(1.4);
    // reset all
    const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('.rdi-edit__btn'));
    buttons.find((b) => b.textContent === 'Alle zurücksetzen')!.click();
    expect(ctx.profile.profile.settings.controls.layout).toEqual({});
    buttons.find((b) => b.textContent === 'Fertig')!.click();
    await done;
    expect(document.querySelector('.rdi-edit')).toBeNull();
  });
});
