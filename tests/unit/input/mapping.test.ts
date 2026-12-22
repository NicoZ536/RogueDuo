import { describe, expect, it, vi } from 'vitest';
import { ActionCore, AIM_FULL_PX, AIM_THRESHOLD_PX, ATTACK_HOLD_MS, ATTACK_LATCH_MS } from '@/input/core';
import { DEFAULT_LAYOUT, MIN_SIZE, MIN_TOUCH, SCALE_MAX, createLayoutMap, defaultEntry, defaultPlacement, resolveLayout, resolvePlacement, sanitizeEntry, toEntry, type Rect } from '@/input/layout';
import { LayoutEditorModel, hasCustomLayout } from '@/input/layoutEditor';
import { applyDeadzone, createStick, screenToWorld, stickEnd, stickMove, stickStart, type StickConfig } from '@/input/stick';
import { viewportScale } from '@/input/scale';
import { BUTTON_IDS, CONTROL_IDS } from '@/input/types';
import { KEY_ACTIONS, KEY_BUTTONS, buttonForKey } from '@/input/keyboard';
import { PAD_BUTTONS } from '@/input/gamepad';
import type { ControlSettings } from '@/save/schema';
import { Btn, Slot, type PlayerCommand, type SlotHud } from '@/sim/api';

const controls = (over: Partial<ControlSettings> = {}): ControlSettings => ({ layout: {}, joystickMode: 'floating', joystickSize: 1, joystickDeadzone: 0.12, sensitivity: 1, buttonScale: 1, buttonOpacity: 0.85, haptics: true, manualAim: true, autoAttack: true, leftHanded: false, showPotionButton: true, ...over });
const SAFE: Rect = { x: 59, y: 0, w: 734, h: 372 }; // iPhone 15 Pro landscape
const slots = (): SlotHud[] => ['basic', 's1', 's2', 's3', 'dash', 'ult'].map((ability) => ({ ability, cd: 0, cdMax: 5, charges: 1, maxCharges: 1, usable: true, active: false }));

describe('stick', () => {
  const out = { x: 0, y: 0, mag: 0 };
  it('is silent inside the dead zone and has no jump at its edge', () => {
    applyDeadzone(4, 0, 50, 0.12, out);
    expect(out).toEqual({ x: 0, y: 0, mag: 0 });
    applyDeadzone(6.5, 0, 50, 0.12, out);
    expect(out.mag).toBeGreaterThan(0);
    expect(out.mag).toBeLessThan(0.02);
  });

  it('is analog between dead zone and rim and clamps to length 1 beyond it', () => {
    applyDeadzone(28, 0, 50, 0.12, out);
    expect(out.x).toBeCloseTo((0.56 - 0.12) / 0.88, 5);
    applyDeadzone(300, 400, 50, 0.12, out);
    expect(out.mag).toBe(1);
    expect(Math.hypot(out.x, out.y)).toBeCloseTo(1, 6);
    expect(out.x).toBeCloseTo(0.6, 6);
    expect(out.y).toBeCloseTo(0.8, 6);
  });

  it('tolerates a zero radius and absurd dead zones', () => {
    applyDeadzone(10, 0, 0, 0.12, out);
    expect(out.mag).toBe(0);
    applyDeadzone(49, 0, 50, 5, out); // clamped to 0.9
    expect(out.mag).toBeGreaterThan(0);
  });

  it('floating stick follows the thumb past the rim, fixed stick does not', () => {
    const cfg: StickConfig = { radius: 40, deadzone: 0.1, follow: true };
    const s = createStick();
    stickStart(s, cfg, 7, 100, 100, 100, 100);
    expect(s.active).toBe(true);
    expect(s.mag).toBe(0);
    stickMove(s, cfg, 200, 100);
    expect(s.cx).toBeCloseTo(160, 5); // base dragged along: thumb is exactly on the rim
    expect(s.kx).toBeCloseTo(40, 5);
    expect(s.x).toBeCloseTo(1, 5);
    stickMove(s, cfg, 150, 100); // reversing needs no long way back
    expect(s.x).toBeLessThan(0);

    const fixed = createStick();
    const cfg2: StickConfig = { ...cfg, follow: false };
    stickStart(fixed, cfg2, 1, 100, 100, 300, 100);
    expect(fixed.cx).toBe(100);
    expect(fixed.kx).toBeCloseTo(40, 5);
    expect(fixed.x).toBeCloseTo(1, 5);
  });

  it('is neutral immediately after release and ignores moves while inactive', () => {
    const cfg: StickConfig = { radius: 40, deadzone: 0.1, follow: true };
    const s = createStick();
    stickStart(s, cfg, 3, 0, 0, 30, 0);
    stickEnd(s);
    expect(s).toMatchObject({ active: false, pointerId: -1, x: 0, y: 0, mag: 0, kx: 0, ky: 0 });
    stickMove(s, cfg, 500, 500);
    expect(s.mag).toBe(0);
  });

  it('rotates screen vectors into world axes by the camera yaw', () => {
    const w = { x: 0, y: 0 };
    screenToWorld(1, 0, 0, w);
    expect(w).toEqual({ x: 1, y: 0 });
    screenToWorld(1, 0, Math.PI / 2, w);
    expect(w.x).toBeCloseTo(0, 6);
    expect(w.y).toBeCloseTo(-1, 6);
    screenToWorld(0.6, 0.8, 0.7, w);
    expect(Math.hypot(w.x, w.y)).toBeCloseTo(1, 6); // rotation keeps the analog magnitude
  });
});

describe('ActionCore (buttons → Btn flags / commands)', () => {
  const make = (): { core: ActionCore; cmds: PlayerCommand[]; fb: string[] } => {
    const cmds: PlayerCommand[] = [];
    const fb: string[] = [];
    const core = new ActionCore({ emit: (c) => cmds.push(c), feedback: (k, id) => fb.push(`${k}:${id}`) });
    core.setContext({ interactPrompt: null, slots: slots() });
    return { core, cmds, fb };
  };

  it('attack is a held flag (latched so a short tap is never lost), not a command', () => {
    const { core, cmds } = make();
    expect(core.press('attack', 1000)).toBe('held');
    expect(core.buttons(1000) & Btn.Attack).toBe(Btn.Attack);
    core.release('attack');
    expect(core.buttons(1000 + ATTACK_LATCH_MS - 1) & Btn.Attack).toBe(Btn.Attack);
    expect(core.buttons(1000 + ATTACK_LATCH_MS + 1)).toBe(0);
    expect(cmds).toEqual([]);
  });

  it('without auto attack a short press stays one attack, but holding always keeps attacking', () => {
    const { core } = make();
    core.autoAttack = false;
    core.press('attack', 0);
    expect(core.buttons(50) & Btn.Attack).toBe(Btn.Attack);
    expect(core.buttons(ATTACK_LATCH_MS + 5)).toBe(0);
    expect(core.buttons(ATTACK_HOLD_MS) & Btn.Attack).toBe(Btn.Attack);
    expect(core.buttons(5000) & Btn.Attack).toBe(Btn.Attack);
    core.release('attack');
    expect(core.buttons(5001)).toBe(0);
  });

  it('skills, dash, ultimate, potion and soul act are sent exactly once as commands and never as bits', () => {
    const { core, cmds } = make();
    for (const id of ['skill1', 'skill2', 'skill3', 'dash', 'ultimate', 'potion', 'soul'] as const) core.press(id, 0);
    expect(core.buttons(0)).toBe(0);
    expect(cmds).toEqual([{ c: 'cast', slot: Slot.Skill1 }, { c: 'cast', slot: Slot.Skill2 }, { c: 'cast', slot: Slot.Skill3 }, { c: 'cast', slot: Slot.Dash }, { c: 'cast', slot: Slot.Ultimate }, { c: 'potion' }, { c: 'soulAct' }]);
    // a second device holding the same button does not fire again
    expect(core.press('skill1', 0)).toBe('held');
    expect(cmds).toHaveLength(7);
  });

  it('interact: tap = command, hold interaction = Btn.Interact while held', () => {
    const { core, cmds } = make();
    core.press('interact', 0);
    expect(cmds).toEqual([{ c: 'interact' }]);
    core.release('interact');
    core.setContext({ interactPrompt: 'Wiederbeleben', slots: slots(), interactHold: 2.5 });
    expect(core.press('interact', 0)).toBe('held');
    expect(core.buttons(0)).toBe(Btn.Interact);
    core.release('interact');
    expect(core.buttons(0)).toBe(0);
    expect(cmds).toHaveLength(1);
  });

  it('combines held bits into one mask', () => {
    const { core } = make();
    core.setContext({ interactPrompt: 'x', slots: slots(), interactHold: 1 });
    core.press('attack', 0);
    core.press('interact', 0);
    expect(core.buttons(10)).toBe(Btn.Attack | Btn.Interact);
  });

  it('manual aim: quick tap = auto aim, drag = aimed cast on release, cancel = nothing', () => {
    const { core, cmds } = make();
    core.setContext({ interactPrompt: null, slots: slots(), aim: [null, { range: 8, ground: false }, { range: 6, ground: true }, null, null, null] });
    expect(core.press('skill1', 0, true)).toBe('aiming');
    expect(cmds).toEqual([]);
    core.release('skill1');
    expect(cmds).toEqual([{ c: 'cast', slot: Slot.Skill1 }]);

    core.press('skill1', 0, true);
    core.drag('skill1', AIM_THRESHOLD_PX - 2, 0);
    expect(core.aim.active).toBe(false);
    core.drag('skill1', 0, -60);
    expect(core.aim).toMatchObject({ active: true, slot: Slot.Skill1, sx: 0, sy: -1, ground: false });
    core.release('skill1', false, 0, -1);
    expect(cmds[1]).toEqual({ c: 'cast', slot: Slot.Skill1, ax: 0, ay: -1 });
    expect(core.aim.active).toBe(false);

    // ground target: drag distance = fraction of the range
    core.press('skill2', 0, true);
    core.drag('skill2', AIM_THRESHOLD_PX + (AIM_FULL_PX - AIM_THRESHOLD_PX) / 2, 0);
    expect(core.aim.power).toBeCloseTo(0.5, 5);
    core.release('skill2', false, 1, 0);
    expect(cmds[2]).toEqual({ c: 'cast', slot: Slot.Skill2, ax: 3, ay: 0, ground: true });

    core.press('skill1', 0, true);
    core.drag('skill1', 50, 0);
    core.release('skill1', true, 1, 0);
    expect(cmds).toHaveLength(3);
    expect(core.aim.active).toBe(false);
  });

  it('with manual aim off, or for self-cast skills, the button fires on touch-down', () => {
    const { core, cmds } = make();
    core.setContext({ interactPrompt: null, slots: slots(), aim: [null, { range: 8, ground: false }, null, null, null, null] });
    core.manualAim = false;
    expect(core.press('skill1', 0, true)).toBe('fired');
    core.manualAim = true;
    expect(core.press('skill2', 0, true)).toBe('fired');
    expect(cmds).toHaveLength(2);
  });

  it('empty slots are ignored, unusable ones report "denied" but still send (the host decides)', () => {
    const { core, cmds, fb } = make();
    const s = slots();
    s[Slot.Skill2]!.ability = '';
    s[Slot.Skill1]!.usable = false;
    core.setContext({ interactPrompt: null, slots: s });
    expect(core.press('skill2', 0)).toBe('ignored');
    core.press('skill1', 0);
    expect(fb).toContain('denied:skill1');
    expect(cmds).toEqual([{ c: 'cast', slot: Slot.Skill1 }]);
  });

  it('releaseAll and disabling drop everything without casting', () => {
    const { core, cmds } = make();
    core.setContext({ interactPrompt: null, slots: slots(), aim: [null, { range: 8, ground: false }, null, null, null, null] });
    core.press('attack', 0);
    core.press('skill1', 0, true);
    core.drag('skill1', 40, 0);
    core.releaseAll();
    expect(core.buttons(1)).toBe(0);
    expect(core.aim.active).toBe(false);
    expect(BUTTON_IDS.every((id) => !core.isHeld(id))).toBe(true);
    core.release('skill1');
    expect(cmds).toEqual([]);
    core.enabled = false;
    expect(core.press('dash', 0)).toBe('ignored');
    expect(core.buttons(0)).toBe(0);
  });

  it('a continuous aim (mouse / right stick) is attached to casts without a drag aim', () => {
    const { core, cmds } = make();
    core.setAimOverride(true, 0, 1);
    core.press('skill1', 0);
    core.press('dash', 0);
    expect(cmds).toEqual([{ c: 'cast', slot: Slot.Skill1, ax: 0, ay: 1 }, { c: 'cast', slot: Slot.Dash }]);
  });
});

describe('keyboard and gamepad mapping', () => {
  it('maps the documented keys', () => {
    expect(KEY_BUTTONS.KeyJ).toBe('attack');
    expect(KEY_BUTTONS.Space).toBe('attack');
    expect([KEY_BUTTONS.Digit1, KEY_BUTTONS.Digit2, KEY_BUTTONS.Digit3]).toEqual(['skill1', 'skill2', 'skill3']);
    expect([KEY_BUTTONS.KeyK, KEY_BUTTONS.KeyL, KEY_BUTTONS.Semicolon]).toEqual(['skill1', 'skill2', 'skill3']);
    expect(KEY_BUTTONS.ShiftLeft).toBe('dash');
    expect(KEY_BUTTONS.KeyR).toBe('ultimate');
    expect(KEY_BUTTONS.KeyF).toBe('interact');
    expect(KEY_BUTTONS.KeyQ).toBe('potion');
    expect(KEY_BUTTONS.KeyG).toBe('soul');
    expect(KEY_ACTIONS.Tab).toBe('map');
    expect(KEY_ACTIONS.KeyV).toBe('emotes');
    expect(buttonForKey('', 'ö')).toBe('skill3'); // layouts that report no code
    expect(buttonForKey('KeyX', 'x')).toBeUndefined();
  });

  it('standard gamepad mapping covers every action button exactly once', () => {
    const used = PAD_BUTTONS.filter((b): b is NonNullable<typeof b> => b !== null);
    expect(new Set(used).size).toBe(used.length);
    expect([...used].sort()).toEqual([...BUTTON_IDS].sort());
  });
});

describe('layout', () => {
  const tmp = { x: 0, y: 0, size: 0 };

  it('default layout: joystick left, attack under the right thumb, everything inside the safe area', () => {
    const map = resolveLayout(controls(), SAFE, createLayoutMap());
    expect(map.stick.x).toBeLessThan(SAFE.x + SAFE.w * 0.45);
    expect(map.attack.x).toBeGreaterThan(SAFE.x + SAFE.w * 0.8);
    expect(map.attack.size).toBeGreaterThan(map.skill1.size);
    for (const id of CONTROL_IDS) {
      const p = map[id];
      expect(p.size).toBeGreaterThanOrEqual(MIN_SIZE);
      expect(p.x - p.size / 2).toBeGreaterThanOrEqual(SAFE.x - 0.01);
      expect(p.x + p.size / 2).toBeLessThanOrEqual(SAFE.x + SAFE.w + 0.01);
      expect(p.y - p.size / 2).toBeGreaterThanOrEqual(SAFE.y - 0.01);
      expect(p.y + p.size / 2).toBeLessThanOrEqual(SAFE.y + SAFE.h + 0.01);
    }
  });

  it('default buttons keep at least 8 px between each other', () => {
    const map = resolveLayout(controls(), SAFE, createLayoutMap());
    for (let i = 0; i < BUTTON_IDS.length; i++) {
      for (let j = i + 1; j < BUTTON_IDS.length; j++) {
        const a = map[BUTTON_IDS[i]!];
        const b = map[BUTTON_IDS[j]!];
        const gap = Math.hypot(a.x - b.x, a.y - b.y) - (a.size + b.size) / 2;
        expect(gap, `${BUTTON_IDS[i]} / ${BUTTON_IDS[j]}`).toBeGreaterThanOrEqual(7.9);
      }
    }
  });

  it('left-handed mode mirrors every control around the centre of the safe area', () => {
    const right = resolveLayout(controls(), SAFE, createLayoutMap());
    const left = resolveLayout(controls({ leftHanded: true }), SAFE, createLayoutMap());
    for (const id of CONTROL_IDS) {
      expect(left[id].x).toBeCloseTo(2 * SAFE.x + SAFE.w - right[id].x, 4);
      expect(left[id].y).toBeCloseTo(right[id].y, 4);
    }
  });

  it('stored entries are normalised to the safe area and survive a round trip', () => {
    const e = toEntry(SAFE.x + SAFE.w * 0.25, SAFE.y + SAFE.h * 0.5, 1.2, SAFE, false);
    expect(e).toEqual({ x: 0.25, y: 0.5, scale: 1.2 });
    const p = resolvePlacement('skill1', controls({ layout: { skill1: e } }), SAFE, tmp);
    expect(p.x).toBeCloseTo(SAFE.x + SAFE.w * 0.25, 3);
    expect(p.y).toBeCloseTo(SAFE.y + SAFE.h * 0.5, 3);
    expect(p.size).toBeCloseTo(DEFAULT_LAYOUT.skill1.size * 1.2, 3);
    // the same entry on another screen keeps its relative place
    const small: Rect = { x: 0, y: 0, w: 667, h: 375 };
    expect(resolvePlacement('skill1', controls({ layout: { skill1: e } }), small, tmp).x).toBeCloseTo(667 * 0.25, 3);
    // stored right-handed, mirrored at resolve time
    const mirrored = resolvePlacement('skill1', controls({ layout: { skill1: e }, leftHanded: true }), SAFE, tmp);
    expect(mirrored.x).toBeCloseTo(SAFE.x + SAFE.w * 0.75, 3);
    expect(toEntry(mirrored.x, mirrored.y, 1.2, SAFE, true).x).toBeCloseTo(0.25, 3);
  });

  it('rejects malformed entries and clamps wild values', () => {
    expect(sanitizeEntry(null)).toBeNull();
    expect(sanitizeEntry({ x: 'a', y: 1 })).toBeNull();
    expect(sanitizeEntry({ x: 0.5, y: NaN, scale: 1 })).toBeNull();
    expect(sanitizeEntry({ x: 7, y: -3, scale: 99 })).toEqual({ x: 1, y: 0, scale: SCALE_MAX });
    expect(sanitizeEntry({ x: 0.5, y: 0.5 })).toEqual({ x: 0.5, y: 0.5, scale: 1 });
    // a control dragged to the very corner is pulled back inside
    const p = resolvePlacement('attack', controls({ layout: { attack: { x: 1, y: 1, scale: 1 } } }), SAFE, tmp);
    expect(p.x + p.size / 2).toBeLessThanOrEqual(SAFE.x + SAFE.w + 0.01);
    expect(p.y + p.size / 2).toBeLessThanOrEqual(SAFE.y + SAFE.h + 0.01);
  });

  it('the global HUD scale and the group scales multiply; nothing is drawn smaller than MIN_SIZE', () => {
    const hud = 0.873;
    const a = defaultPlacement('attack', controls(), SAFE, { x: 0, y: 0, size: 0 }, hud);
    expect(a.size).toBeCloseTo(DEFAULT_LAYOUT.attack.size * hud, 3);
    expect(SAFE.x + SAFE.w - a.x).toBeCloseTo(DEFAULT_LAYOUT.attack.dx * hud, 3);
    const custom = resolvePlacement('attack', controls({ layout: { attack: { x: 0.5, y: 0.5, scale: 1.2 } } }), SAFE, { x: 0, y: 0, size: 0 }, hud);
    expect(custom.size).toBeCloseTo(DEFAULT_LAYOUT.attack.size * 1.2 * hud, 3);
    const big = defaultPlacement('attack', controls({ buttonScale: 1.3 }), SAFE, { x: 0, y: 0, size: 0 });
    expect(big.size).toBeCloseTo(DEFAULT_LAYOUT.attack.size * 1.3, 3);
    const tiny = defaultPlacement('potion', controls({ buttonScale: 0.5 }), SAFE, { x: 0, y: 0, size: 0 });
    expect(tiny.size).toBe(MIN_SIZE);
    const d = defaultEntry('attack', controls(), SAFE);
    const back = resolvePlacement('attack', controls({ layout: { attack: d } }), SAFE, tmp);
    const def = defaultPlacement('attack', controls(), SAFE, { x: 0, y: 0, size: 0 });
    expect(back.x).toBeCloseTo(def.x, 0);
    expect(back.y).toBeCloseTo(def.y, 0);
  });
});

describe('layout on real phone viewports', () => {
  const PHONES: [string, number, number, Rect][] = [
    ['small phone, Safari', 667, 331, { x: 0, y: 0, w: 667, h: 331 }],
    ['iPhone 15 Pro, Safari', 734, 343, { x: 0, y: 0, w: 734, h: 343 }],
    ['iPhone 15 Pro, installed', 852, 393, { x: 59, y: 0, w: 734, h: 372 }],
    ['notch only left', 852, 393, { x: 59, y: 0, w: 793, h: 372 }],
    ['notch only right', 852, 393, { x: 0, y: 0, w: 793, h: 372 }],
    ['large phone', 932, 430, { x: 62, y: 0, w: 808, h: 409 }],
  ];
  it.each(PHONES)('%s: inside the safe area, below the top row, clear of the picture centre', (_name, w, h, safe) => {
    const hud = viewportScale(w, h);
    for (const leftHanded of [false, true]) {
      const map = resolveLayout(controls({ leftHanded }), safe, createLayoutMap(), hud);
      for (const id of BUTTON_IDS) {
        const p = map[id];
        const r = p.size / 2;
        expect(p.x - r, id).toBeGreaterThanOrEqual(safe.x - 0.01);
        expect(p.x + r, id).toBeLessThanOrEqual(safe.x + safe.w + 0.01);
        expect(p.y + r, id).toBeLessThanOrEqual(safe.y + safe.h + 0.01);
        // quick buttons + run chips end at 60 px (scale 1)
        expect(p.y - r, id).toBeGreaterThan(60 * hud);
        // hit slop brings every control to MIN_TOUCH
        expect(Math.max(p.size + 10, MIN_TOUCH), id).toBeGreaterThanOrEqual(44);
        if (id === 'interact') continue; // contextual, may reach in
        // the middle 55 % × 55 % of the safe area stays free
        const dx = Math.max(0, Math.abs(p.x - (safe.x + safe.w / 2)) - safe.w * 0.275);
        const dy = Math.max(0, Math.abs(p.y - (safe.y + safe.h / 2)) - safe.h * 0.275);
        expect(Math.hypot(dx, dy), `${id} reaches into the centre`).toBeGreaterThan(r);
      }
    }
  });
});

describe('layout editor model', () => {
  it('moves, scales, clamps into the safe area and resets', () => {
    const settings = controls();
    const m = new LayoutEditorModel(() => settings, SAFE);
    expect(m.customised).toBe(false);
    m.moveTo('dash', SAFE.x + 300, SAFE.y + 200);
    expect(m.entries.dash).toMatchObject({ x: Number((300 / SAFE.w).toFixed(4)), y: Number((200 / SAFE.h).toFixed(4)) });
    m.moveTo('dash', -500, 9999); // dragged off screen
    const p = m.placement('dash', { x: 0, y: 0, size: 0 });
    expect(p.x - p.size / 2).toBeGreaterThanOrEqual(SAFE.x - 0.5);
    expect(p.y + p.size / 2).toBeLessThanOrEqual(SAFE.y + SAFE.h + 0.5);
    m.setScale('dash', 5);
    expect(m.scaleOf('dash')).toBe(SCALE_MAX);
    const grown = m.placement('dash', { x: 0, y: 0, size: 0 });
    expect(grown.x - grown.size / 2).toBeGreaterThanOrEqual(SAFE.x - 0.5); // pulled back in after growing
    expect(Object.keys(m.toLayout())).toEqual(['dash']);
    expect(hasCustomLayout({ ...settings, layout: m.toLayout() })).toBe(true);
    m.reset('dash');
    expect(m.customised).toBe(false);
    m.moveTo('attack', 400, 200);
    m.moveTo('stick', 200, 200);
    m.resetAll();
    expect(m.toLayout()).toEqual({});
  });

  it('stores positions right-handed while editing a left-handed layout', () => {
    const settings = controls({ leftHanded: true });
    const m = new LayoutEditorModel(() => settings, SAFE);
    m.moveTo('attack', SAFE.x + SAFE.w * 0.1, SAFE.y + SAFE.h * 0.8); // on screen: left side
    expect(m.entries.attack!.x).toBeCloseTo(0.9, 3);
    const shown = m.placement('attack', { x: 0, y: 0, size: 0 });
    expect(shown.x).toBeCloseTo(SAFE.x + SAFE.w * 0.1, 1);
  });

  it('reads existing entries and ignores broken ones', () => {
    const settings = controls({ layout: { attack: { x: 0.5, y: 0.5, scale: 1 }, dash: { x: NaN, y: 0, scale: 1 } } });
    const m = new LayoutEditorModel(() => settings, SAFE);
    expect(Object.keys(m.entries)).toEqual(['attack']);
    expect(vi.isMockFunction(m.load)).toBe(false);
  });
});
