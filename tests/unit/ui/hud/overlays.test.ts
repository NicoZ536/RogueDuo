// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { DB } from '@/data/registry';
import type { CutsceneDef, DialogDef } from '@/data/types';
import { Btn, Slot, type PlayerCommand, type PlayerHud, type PlayerInput, type RunState, type SimEvent } from '@/sim/api';
import { createUi } from '@/ui';
import type { UiRoot } from '@/ui/core/types';
import { hasPanel, registerPanel } from '@/ui/core/registry';
import { Panel } from '@/ui/core/view';
import { installGameUi, type GameUi } from '@/ui/game';
import { CutsceneController, SKIP_HOLD, type CutsceneDeps } from '@/ui/game/cutscene';
import { AUTO_DELAY, DialogController, TYPE_SPEED, lineSeconds, type DialogDeps } from '@/ui/game/dialog';
import { HINT_GAP, HINT_TIMEOUT, HintMachine, type HintSituation } from '@/ui/game/hints';
import { registerMockClasses } from '@/ui/harness/mockClasses';
import { createMockContext, type MockContext } from '@/ui/harness/mockContext';
import { ensureHudContent, type HudContent } from '@/ui/harness/hud/mockContent';
import { HudMockGame, type HudScenario } from '@/ui/harness/hud/mockGame';
import { createMockWorldRenderer, type MockWorldRenderer } from '@/ui/harness/hud/mockWorld';
import type { GameRole } from '@/app/api';

class BlankPanel extends Panel {
  mount(): void {}
}

const DIALOG: DialogDef = {
  id: 'd1',
  lines: [
    { speaker: 'narrator', text: 'Die Glocke schweigt.', voice: 'voice_a' },
    { speaker: 'p1', text: 'Dann läuten wir sie selbst.' },
  ],
  choices: [{ text: 'Läuten', consequence: 'Man wird euch hören.' }, { text: 'Schweigen', requiresFlag: 'bell_known' }, { text: 'Gehen', notFlag: 'seen_bell' }],
};

describe('DialogController', () => {
  let sent: PlayerCommand[];
  let voices: string[];
  let finishVoice: (() => void) | null;
  let auto = false;
  let flags: string[] = [];
  let speed = 1;
  const deps = (): DialogDeps => ({
    find: (id) => (id === 'd1' ? DIALOG : undefined),
    send: (c) => sent.push(c),
    voice: (id, s) => {
      voices.push(`${id ?? '-'}:${s.toFixed(1)}`);
      return new Promise<void>((r) => (finishVoice = r));
    },
    stopVoice: () => voices.push('stop'),
    textSpeed: () => speed,
    autoAdvance: () => auto,
    flags: () => flags,
  });
  beforeEach(() => {
    sent = [];
    voices = [];
    finishVoice = null;
    auto = false;
    flags = [];
    speed = 1;
  });

  it('types the line at the text speed, tap completes it, second tap asks for the next line', () => {
    const c = new DialogController(deps());
    c.sync({ id: 'd1', line: 0, choosing: false });
    expect(c.mode).toBe('line');
    expect(voices[0]).toBe(`voice_a:${lineSeconds(DIALOG.lines[0]!.text).toFixed(1)}`);
    c.update(0.1);
    expect(Math.floor(c.chars)).toBe(Math.floor(TYPE_SPEED * 0.1));
    expect(c.complete).toBe(false);
    c.tap();
    expect(c.complete).toBe(true);
    expect(sent).toEqual([]);
    c.tap();
    expect(sent).toEqual([{ c: 'dialogNext' }]);
    expect(c.waiting).toBe(true);
    c.tap(); // waiting for the host: no spam
    expect(sent).toHaveLength(1);
    c.sync({ id: 'd1', line: 1, choosing: false });
    expect(c.lineIndex).toBe(1);
    expect(c.waiting).toBe(false);
    expect(c.chars).toBe(0);
  });

  it('text speed scales the typewriter', () => {
    speed = 2;
    const c = new DialogController(deps());
    c.sync({ id: 'd1', line: 0, choosing: false });
    c.update(0.1);
    expect(Math.floor(c.chars)).toBe(Math.floor(TYPE_SPEED * 0.2));
    c.update(10);
    expect(c.complete).toBe(true);
  });

  it('auto-advance waits for the voice line, then sends dialogNext once', async () => {
    auto = true;
    const c = new DialogController(deps());
    c.sync({ id: 'd1', line: 0, choosing: false });
    c.update(5);
    c.update(AUTO_DELAY + 1);
    expect(sent).toEqual([]); // voice still playing
    finishVoice!();
    await Promise.resolve();
    await Promise.resolve();
    c.update(AUTO_DELAY / 2);
    expect(sent).toEqual([]);
    c.update(AUTO_DELAY);
    expect(sent).toEqual([{ c: 'dialogNext' }]);
    c.update(AUTO_DELAY * 3);
    expect(sent).toHaveLength(1);
  });

  it('choices: vote command, flag requirements, hidden options', () => {
    const c = new DialogController(deps());
    c.sync({ id: 'd1', line: 1, choosing: true });
    expect(c.mode).toBe('choice');
    expect(c.complete).toBe(true);
    expect(c.choices).toHaveLength(3);
    expect(c.available(0)).toBe(true);
    expect(c.available(1)).toBe(false);
    c.choose(1);
    expect(sent).toEqual([]);
    c.choose(0);
    expect(sent).toEqual([{ c: 'vote', choice: 0 }]);
    flags = ['bell_known', 'seen_bell'];
    expect(c.available(1)).toBe(true);
    expect(c.shown(2)).toBe(false);
    c.choose(2);
    expect(sent).toHaveLength(1);
    c.tap(); // taps do nothing while choosing
    expect(sent).toHaveLength(1);
  });

  it('tolerates unknown dialog ids and closes cleanly', () => {
    const c = new DialogController(deps());
    c.sync({ id: 'missing', line: 3, choosing: false });
    expect(c.mode).toBe('line');
    expect(c.line).toBeNull();
    expect(c.complete).toBe(true);
    c.tap();
    expect(sent).toEqual([{ c: 'dialogNext' }]); // the session never hangs on missing content
    c.sync(null);
    expect(c.mode).toBe('hidden');
    expect(voices).toContain('stop');
  });
});

const PLAIN: DialogDef = { id: 'd_plain', lines: DIALOG.lines };

const CUTSCENE: CutsceneDef = {
  id: 'cs1',
  name: 'Test',
  skippable: true,
  steps: [
    { t: 'letterbox', on: true },
    { t: 'fade', to: 'black', dur: 0 },
    { t: 'music', id: 'music_x' },
    { t: 'env', change: 'eclipse_on' },
    { t: 'camera', to: { tag: 'boss' }, zoom: 0.8, dur: 2, ease: 'inout' },
    { t: 'fade', to: 'clear', dur: 1 },
    { t: 'title', text: 'Kapitel I', sub: 'Der Wald', dur: 3 },
    { t: 'sfx', id: 'sfx_x' },
    { t: 'vfx', fx: 'fx_y', at: { x: 3, y: 4 }, scale: 2 },
    { t: 'shake', amount: 0.5, dur: 0.3 },
    { t: 'line', speaker: 'p1', text: 'Hörst du das?', dur: 2 },
    { t: 'dialog', id: 'd_plain' },
    { t: 'anim', tag: 'boss', anim: 'idle' as never },
    { t: 'wait', dur: 1 },
    { t: 'camera', to: { tag: 'unknown' }, dur: 0 },
    { t: 'letterbox', on: false },
  ],
};

describe('CutsceneController', () => {
  let log: string[];
  let sent: PlayerCommand[];
  const deps = (): CutsceneDeps => ({
    find: (id) => (id === 'cs1' ? CUTSCENE : id === 'cs_fixed' ? { ...CUTSCENE, id: 'cs_fixed', skippable: false } : id === 'cs_empty' ? { id: 'cs_empty', name: '', skippable: true, steps: [] } : undefined),
    findDialog: (id) => (id === 'd1' ? DIALOG : id === 'd_plain' ? PLAIN : undefined),
    send: (c) => sent.push(c),
    cameraMove: (x, y, zoom, dur, ease) => log.push(`move:${x},${y},${zoom},${dur},${ease ?? ''}`),
    cameraRelease: () => log.push('release'),
    cameraShake: (a) => log.push(`shake:${a}`),
    tag: (name) => (name === 'boss' ? { x: 12, y: 5 } : null),
    music: (id) => log.push(`music:${id}`),
    sfx: (id) => log.push(`sfx:${id}`),
    voice: (id) => log.push(`voice:${id ?? '-'}`),
    stopVoice: () => undefined,
    world: (e: SimEvent) => log.push(e.t === 'env' ? `env:${e.change}` : e.t === 'vfx' ? `vfx:${e.fx}@${e.x},${e.y}` : e.t),
  });
  const done = (): PlayerCommand[] => sent.filter((c) => c.c === 'cutsceneDone');
  beforeEach(() => {
    log = [];
    sent = [];
  });

  it('runs the steps in order and always ends with cutsceneDone', () => {
    const c = new CutsceneController(deps());
    c.sync('cs1');
    expect(c.mode).toBe('playing');
    expect(c.letterbox).toBe(true);
    expect(c.fade).toBe('black');
    expect(log).toEqual(['music:music_x', 'env:eclipse_on', 'move:12,5,0.8,2,inout']);
    c.update(1.9);
    expect(c.fade).toBe('black');
    c.update(0.2); // camera done → fade to clear over 1 s
    expect(c.fade).toBe('clear');
    expect(c.fadeDur).toBe(1);
    c.update(1.01);
    expect(c.title).toEqual({ text: 'Kapitel I', sub: 'Der Wald' });
    c.update(3.01);
    expect(c.title).toBeNull();
    expect(log.slice(3)).toEqual(['sfx:sfx_x', 'vfx:fx_y@3,4', 'shake:0.5', 'voice:-']);
    expect(c.line).toEqual({ speaker: 'p1', text: 'Hörst du das?' });
    c.update(2.01); // dialog step: its lines go to the dialog box, one after another
    expect(c.line).toBeNull();
    expect(c.dialog).toEqual({ id: 'd_plain', line: 0, choosing: false });
    c.tap(); // the subtitle tap does not touch the dialog box
    expect(c.dialog!.line).toBe(0);
    c.dialogNext();
    expect(c.dialog).toEqual({ id: 'd_plain', line: 1, choosing: false });
    c.update(lineSeconds(PLAIN.lines[1]!.text) + 0.01); // … or by itself after reading time
    expect(c.dialog).toBeNull();
    expect(done()).toEqual([]);
    c.update(1.01); // wait, camera to an unknown tag (ignored), letterbox off → end
    expect(c.mode).toBe('waiting');
    expect(c.letterbox).toBe(false);
    expect(log[log.length - 1]).toBe('release');
    expect(sent).toEqual([{ c: 'cutsceneDone', id: 'cs1' }]);
    // host still shows the id (partner is watching): nothing restarts, nothing is sent twice
    c.sync('cs1');
    c.update(5);
    expect(sent).toHaveLength(1);
    c.sync(null);
    expect(c.mode).toBe('idle');
    expect(sent).toHaveLength(1);
  });

  it('hold-to-skip sends skipCutscene and then cutsceneDone; releasing early cancels', () => {
    const c = new CutsceneController(deps());
    c.sync('cs1');
    c.holdSkip(true);
    c.update(SKIP_HOLD / 2);
    expect(c.skipProgress).toBeCloseTo(0.5, 5);
    c.holdSkip(false);
    expect(c.skipProgress).toBe(0);
    c.update(SKIP_HOLD);
    expect(sent).toEqual([]);
    c.holdSkip(true);
    c.update(SKIP_HOLD / 2);
    c.update(SKIP_HOLD / 2 + 0.01);
    expect(sent).toEqual([{ c: 'skipCutscene' }, { c: 'cutsceneDone', id: 'cs1' }]);
    expect(c.mode).toBe('waiting');
    expect(c.letterbox).toBe(false);
    expect(log).toContain('release');
    c.update(10);
    expect(sent).toHaveLength(2);
  });

  it('non-skippable cutscenes ignore the skip button', () => {
    const c = new CutsceneController(deps());
    c.sync('cs_fixed');
    expect(c.skippable).toBe(false);
    c.holdSkip(true);
    c.update(SKIP_HOLD * 2);
    c.skip();
    expect(sent).toEqual([]);
    expect(c.mode).toBe('playing');
  });

  it('missing and empty definitions report done immediately', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const c = new CutsceneController(deps());
    c.sync('nope');
    expect(sent).toEqual([{ c: 'cutsceneDone', id: 'nope' }]);
    expect(c.mode).toBe('waiting');
    c.sync('nope');
    expect(sent).toHaveLength(1);
    c.sync(null);
    c.sync('cs_empty');
    expect(done()).toEqual([{ c: 'cutsceneDone', id: 'nope' }, { c: 'cutsceneDone', id: 'cs_empty' }]);
    warn.mockRestore();
  });

  it('host ending or replacing a running cutscene still reports it exactly once', () => {
    const c = new CutsceneController(deps());
    c.sync('cs1');
    c.update(0.5);
    c.sync(null); // partner skipped
    expect(sent).toEqual([{ c: 'cutsceneDone', id: 'cs1' }]);
    expect(c.mode).toBe('idle');
    c.sync('cs1'); // played again later
    c.sync('cs_fixed'); // replaced mid-way
    expect(done()).toEqual([{ c: 'cutsceneDone', id: 'cs1' }, { c: 'cutsceneDone', id: 'cs1' }]);
    expect(c.id).toBe('cs_fixed');
    c.dispose(); // screen unmounted
    expect(done()).toHaveLength(3);
    expect(done()[2]).toEqual({ c: 'cutsceneDone', id: 'cs_fixed' });
  });
});

describe('HintMachine', () => {
  const slots = ['b', 's1', 's2', 's3', 'd', 'u'].map((ability) => ({ ability, cd: 0, cdMax: 1, charges: 1, maxCharges: 1, usable: true, active: false }));
  const make = (seen: string[] = []): { m: HintMachine; s: HintSituation; stored: string[] } => {
    const stored = [...seen];
    const m = new HintMachine({ seen: () => stored, markSeen: (id) => void stored.push(id) });
    const input: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
    const s: HintSituation = { run: { phase: 'idle', enemiesLeft: 0, boss: null } as RunState, hud: { downedT: -1, soulActUsable: false, slots } as unknown as PlayerHud, input, partnerDowned: false, blocked: false };
    return { m, s, stored };
  };
  const run = (m: HintMachine, s: HintSituation, seconds: number): void => {
    for (let t = 0; t < seconds; t += 0.1) m.update(0.1, s);
  };

  it('teaches moving first and stores the hint once the player has moved', () => {
    const { m, s, stored } = make();
    run(m, s, 1);
    expect(m.current?.id).toBe('move');
    s.input.mx = 1;
    run(m, s, 1);
    expect(m.current).toBeNull();
    expect(stored).toEqual(['move']);
  });

  it('walks through attack → dash → skills in combat and completes them on the matching input', () => {
    const { m, s, stored } = make(['move']);
    run(m, s, 2);
    expect(m.current).toBeNull(); // nothing to teach outside combat
    s.run.phase = 'combat';
    s.run.enemiesLeft = 3;
    run(m, s, 1);
    expect(m.current?.id).toBe('attack');
    s.input.buttons = Btn.Attack;
    run(m, s, 0.6);
    s.input.buttons = 0;
    expect(stored).toEqual(['move', 'attack']);
    run(m, s, HINT_GAP + 0.2);
    expect(m.current?.id).toBe('dash');
    m.command({ c: 'potion' }); // wrong action: hint stays
    run(m, s, 0.2);
    expect(m.current?.id).toBe('dash');
    m.command({ c: 'cast', slot: Slot.Dash });
    run(m, s, 0.2);
    run(m, s, HINT_GAP + 0.2);
    expect(m.current?.id).toBe('skills');
    m.command({ c: 'cast', slot: Slot.Skill2 });
    run(m, s, 0.2);
    expect(stored).toEqual(['move', 'attack', 'dash', 'skills']);
  });

  it('soul act and revive hints appear in their situation; revive takes priority', () => {
    const { m, s, stored } = make(['move', 'attack', 'dash', 'skills']);
    (s.hud as { soulActUsable: boolean }).soulActUsable = true;
    s.partnerDowned = true;
    run(m, s, 1);
    expect(m.current?.id).toBe('revive');
    s.partnerDowned = false;
    run(m, s, 0.2);
    run(m, s, HINT_GAP + 0.2);
    expect(m.current?.id).toBe('soul');
    m.command({ c: 'soulAct' });
    run(m, s, 0.2);
    expect(stored).toEqual(['move', 'attack', 'dash', 'skills', 'revive', 'soul']);
    run(m, s, 5);
    expect(m.current).toBeNull();
  });

  it('teaches dodging in the quiet of the hub and waits while the player is under pressure', () => {
    const { m, s, stored } = make(['move']);
    s.run.scene = 'hub';
    s.pressure = true;
    run(m, s, 2);
    expect(m.current).toBeNull();
    s.pressure = false;
    s.busy = true; // an ability name is up
    run(m, s, 2);
    expect(m.current).toBeNull();
    s.busy = false;
    run(m, s, 1);
    expect(m.current?.id).toBe('dash');
    m.command({ c: 'cast', slot: Slot.Dash });
    run(m, s, 0.2);
    expect(stored).toEqual(['move', 'dash']);
  });

  it('ticks off what the player does unasked, so no mark appears for it', () => {
    const { m, s, stored } = make();
    s.input.mx = 1;
    run(m, s, 0.7);
    s.input.mx = 0;
    m.command({ c: 'cast', slot: Slot.Dash });
    m.command({ c: 'cast', slot: Slot.Skill3 });
    s.input.buttons = Btn.Attack;
    run(m, s, 0.1);
    expect(stored).toEqual(['move', 'dash', 'skills', 'attack']);
    s.run.phase = 'combat';
    run(m, s, 5);
    expect(m.current).toBeNull();
  });

  it('can be switched off, and "Tipps zurücksetzen" brings every mark back in the same session', () => {
    const stored: string[] = [];
    let on = true;
    const m = new HintMachine({ seen: () => stored, markSeen: (id) => void stored.push(id), enabled: () => on });
    const { s } = make();
    run(m, s, 1);
    expect(m.current?.id).toBe('move');
    on = false;
    run(m, s, 0.2);
    expect(m.current).toBeNull();
    expect(stored).toEqual([]);
    on = true;
    run(m, s, HINT_TIMEOUT + 1);
    expect(stored).toEqual(['move']);
    stored.length = 0; // the settings screen empties the list
    run(m, s, HINT_GAP + 0.3);
    expect(m.current?.id).toBe('move');
  });

  it('hints wait while the screen is blocked, time out on their own and can be dismissed', () => {
    const { m, s, stored } = make();
    s.blocked = true;
    run(m, s, 3);
    expect(m.current).toBeNull();
    s.blocked = false;
    run(m, s, 1);
    expect(m.current?.id).toBe('move');
    s.blocked = true; // a dialog opens: hidden but not consumed
    run(m, s, 0.2);
    expect(m.current).toBeNull();
    expect(stored).toEqual([]);
    s.blocked = false;
    run(m, s, 0.2);
    expect(m.current?.id).toBe('move');
    run(m, s, HINT_TIMEOUT + 0.2);
    expect(stored).toEqual(['move']);
    s.run.phase = 'combat';
    run(m, s, HINT_GAP + 0.3);
    expect(m.current?.id).toBe('attack');
    m.dismiss();
    run(m, s, 0.2);
    expect(stored).toEqual(['move', 'attack']);
  });
});

describe('game screen', () => {
  let ctx: MockContext;
  let host: HTMLElement;
  let ui: UiRoot;
  let gameUi: GameUi;
  let game: HudMockGame;
  let content: HudContent;
  let renderer: MockWorldRenderer;

  const start = (scenario: HudScenario, role: GameRole = 'host'): void => {
    game = new HudMockGame({ scenario, role, classId: 'arkanistin', partnerClass: 'vernichter', content, onEvent: (e) => gameUi.handleEvent(e) });
    ctx.game = game;
    ui.show('game');
    frames(3);
  };
  const frames = (n: number, dt = 0.05): void => {
    for (let i = 0; i < n; i++) gameUi.update(dt, game, game.update(dt));
  };
  const q = (sel: string): HTMLElement => host.querySelector(sel) as HTMLElement;

  beforeEach(() => {
    registerMockClasses();
    content = ensureHudContent();
    ctx = createMockContext({ delay: 0 });
    renderer = createMockWorldRenderer();
    (ctx as unknown as { renderer: unknown }).renderer = renderer;
    ctx.profile.updateSettings((s) => (s.gameplay.hints = ['move', 'attack', 'dash', 'skills', 'soul', 'revive']));
    host = document.createElement('div');
    document.body.appendChild(host);
    ui = createUi(ctx, host, { transitions: false, backHandling: false, guards: false });
    ctx.navigate = (s, p) => ui.show(s, p);
    ctx.confirm = (o) => ui.confirm(o);
    gameUi = installGameUi(ui);
  });
  afterEach(() => {
    ui.dispose();
    host.remove();
  });

  it('registers the game screen and its panels, hosts the canvas beneath the HUD and feeds input to the client', () => {
    expect(hasPanel('pause')).toBe(true);
    expect(hasPanel('shop')).toBe(true);
    expect(gameUi.screen).toBeNull();
    start('fight');
    expect(gameUi.screen).not.toBeNull();
    const stage = q('.rdg-game');
    expect(stage.firstElementChild!.contains(renderer.canvas)).toBe(true);
    expect(q('.rdh')).toBeTruthy();
    expect(q('.rdi-root')).toBeTruthy();
    const seq = game.input.seq;
    frames(5);
    expect(game.input.seq).toBe(seq + 5);
    // commands from the controls reach the client
    q('.rdi-btn[data-control="dash"]').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, bubbles: true, cancelable: true } as PointerEventInit));
    expect(game.commands).toEqual([{ c: 'cast', slot: Slot.Dash }]);
    ui.show('main');
    expect(gameUi.screen).toBeNull();
    expect(host.contains(renderer.canvas)).toBe(false);
    expect(host.querySelector('.rdi-root')).toBeNull();
    gameUi.update(0.016, game, game.update(0.016)); // harmless while unmounted
    gameUi.handleEvent({ t: 'roomClear', roomId: 1 });
  });

  it('quick buttons exist only for registered panels', () => {
    start('fight');
    const labels = Array.from(host.querySelectorAll('.rdh-buttons button')).map((b) => b.getAttribute('aria-label'));
    expect(labels).toContain('Pause');
    expect(labels.includes('Karte')).toBe(hasPanel('map'));
    expect(labels.includes('Inventar')).toBe(hasPanel('inventory'));
  });

  it('pause panel pauses the session, resumes on close and blocks input meanwhile', async () => {
    start('fight');
    (host.querySelector('.rdh-buttons button[aria-label="Pause"]') as HTMLButtonElement).click();
    expect(ui.topPanel).toBe('pause');
    expect(game.paused).toBe(true);
    frames(2);
    expect(gameUi.screen!.input.enabled).toBe(false);
    expect(host.textContent).toContain('Das Spiel ist für euch beide pausiert.');
    const buttons = (): HTMLButtonElement[] => Array.from(host.querySelectorAll<HTMLButtonElement>('.rdg-pause button'));
    expect(buttons().map((b) => b.textContent)).toEqual(expect.arrayContaining(['Fortsetzen', 'Einstellungen', 'Expedition aufgeben', 'Sitzung verlassen']));
    // abandon needs the partner
    buttons().find((b) => b.textContent === 'Expedition aufgeben')!.click();
    await Promise.resolve();
    (Array.from(host.querySelectorAll<HTMLButtonElement>('.rd-modal button')).find((b) => b.textContent === 'Aufgeben') as HTMLButtonElement).click();
    await Promise.resolve();
    await Promise.resolve();
    expect(game.commands).toContainEqual({ c: 'abandon' });
    frames(1);
    expect(q('.rdg-pause__note').textContent).toContain('Warte auf die Zustimmung deines Partners');
    buttons().find((b) => b.textContent === 'Fortsetzen')!.click();
    expect(ui.topPanel).toBeNull();
    expect(game.paused).toBe(false);
    frames(2);
    expect(gameUi.screen!.input.enabled).toBe(true);
  });

  it('"Sitzung verlassen" asks first and then leaves the session', async () => {
    start('fight', 'solo');
    ui.back(); // Android back / Escape opens the pause menu
    expect(ui.topPanel).toBe('pause');
    const closed = vi.fn();
    game.on('closed', closed);
    (Array.from(host.querySelectorAll<HTMLButtonElement>('.rdg-pause button')).find((b) => b.textContent === 'Sitzung verlassen') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(closed).not.toHaveBeenCalled();
    (Array.from(host.querySelectorAll<HTMLButtonElement>('.rd-modal button')).find((b) => b.textContent === 'Verlassen') as HTMLButtonElement).click();
    await Promise.resolve();
    await Promise.resolve();
    expect(closed).toHaveBeenCalledWith({ reason: 'menu' });
    expect(ui.current).toBe('main');
  });

  it('dialog: typewriter, tap to advance, choices with votes and the soul-die note', () => {
    start('dialog_line');
    const dialog = q('.rdg-dialog');
    expect(dialog.hidden).toBe(false);
    expect(q('.rdh').classList.contains('is-cinematic')).toBe(true);
    expect(gameUi.screen!.input.enabled).toBe(false);
    const box = q('.rdg-dialog__box');
    const tap = (): void => void box.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true } as PointerEventInit));
    let guard = 0;
    while (game.run.dialog && !game.run.dialog.choosing && guard++ < 40) {
      tap(); // complete the line
      tap(); // next
      frames(1);
    }
    expect(game.run.dialog?.choosing).toBe(true);
    frames(1);
    const choices = Array.from(host.querySelectorAll<HTMLButtonElement>('.rdg-dialog__choices .rdg-choice'));
    expect(choices.length).toBeGreaterThanOrEqual(2);
    choices[0]!.click();
    expect(game.commands).toContainEqual({ c: 'vote', choice: 0 });
    frames(1);
    expect(choices[0]!.querySelectorAll('.rdg-vote.is-on')).toHaveLength(1);
    game.run.votes[1] = 1; // partner disagrees → the mock host rolls the soul die
    frames(40);
    expect(choices[0]!.classList.contains('is-picked')).toBe(true);
    expect(q('.rdg-dialog__die').hidden).toBe(false);
    expect(q('.rdg-dialog__die').textContent).toContain('Seelenwürfel');
  });

  it('cutscene: letterbox, skip button, cutsceneDone and the HUD returns', () => {
    start('cutscene');
    const cut = q('.rdg-cut');
    expect(cut.hidden).toBe(false);
    expect(cut.classList.contains('is-letterbox')).toBe(true);
    expect(q('.rdh').classList.contains('is-cinematic')).toBe(true);
    const skip = q('.rdg-cut__skip');
    expect(skip.hidden).toBe(false);
    skip.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true } as PointerEventInit));
    frames(30);
    expect(game.commands.map((c) => c.c)).toEqual(['skipCutscene', 'cutsceneDone']);
    expect(renderer.cameraLog[renderer.cameraLog.length - 1]).toBe('release');
    frames(2);
    expect(cut.hidden).toBe(true);
    expect(q('.rdh').classList.contains('is-cinematic')).toBe(false);
    expect(gameUi.screen!.input.enabled).toBe(true);
  });

  it('boon choice: three cards, pick, wait for the partner, close', () => {
    start('boon');
    const cards = Array.from(host.querySelectorAll<HTMLButtonElement>('.rdg-boon'));
    expect(cards).toHaveLength(3);
    expect(q('.rdg-boons').hidden).toBe(false);
    expect(q('.rdg-boons__status').textContent).toBe('Dein Partner wählt ebenfalls.');
    const reroll = Array.from(host.querySelectorAll<HTMLButtonElement>('.rdg-boons button')).find((b) => b.textContent!.includes('Neu würfeln'))!;
    expect(reroll.hidden).toBe(false);
    reroll.click();
    frames(1);
    expect(game.commands).toEqual([{ c: 'boonReroll' }]);
    expect(reroll.hidden).toBe(true);
    Array.from(host.querySelectorAll<HTMLButtonElement>('.rdg-boon'))[1]!.click();
    frames(1);
    expect(game.commands[1]).toEqual({ c: 'boonPick', option: 1 });
    const now = Array.from(host.querySelectorAll<HTMLButtonElement>('.rdg-boon'));
    expect(now[1]!.classList.contains('is-picked')).toBe(true);
    expect(now[0]!.disabled).toBe(true);
    frames(60);
    expect(q('.rdg-boons').hidden).toBe(true);
  });

  it('merchant: offers, sold state, too expensive, buying spends shards', () => {
    start('shop');
    const shopBtn = q('.rdg-shopbtn');
    expect(shopBtn.hidden).toBe(false);
    shopBtn.click();
    expect(ui.topPanel).toBe('shop');
    const offers = (): HTMLElement[] => Array.from(host.querySelectorAll<HTMLElement>('.rdg-offer'));
    expect(offers()).toHaveLength(6);
    expect(q('.rdg-shop__purse').textContent).toContain('142');
    expect(offers()[4]!.classList.contains('is-sold')).toBe(true);
    expect(offers()[3]!.classList.contains('is-poor')).toBe(true);
    expect(offers()[3]!.querySelector('button')!.disabled).toBe(true);
    offers()[2]!.querySelector('button')!.click();
    expect(game.commands).toEqual([{ c: 'shopBuy', offer: 2 }]);
    frames(1);
    expect(q('.rdg-shop__purse').textContent).toContain('112');
    expect(offers()[2]!.classList.contains('is-sold')).toBe(true);
    // the merchant is opened by interacting with him, too
    ui.closeAllPanels();
    gameUi.handleEvent({ t: 'interact', ent: 5, player: game.localPlayer, kind: 'merchant' });
    expect(ui.topPanel).toBe('shop');
  });

  it('event room: options with votes, result text, continue', () => {
    start('event');
    const ev = q('.rdg-event');
    expect(ev.hidden).toBe(false);
    const options = Array.from(ev.querySelectorAll<HTMLButtonElement>('.rdg-event__options .rdg-choice'));
    expect(options.length).toBeGreaterThanOrEqual(2);
    expect(options[0]!.querySelectorAll('.rdg-vote.is-on')).toHaveLength(1); // the partner's vote
    const pick = options.findIndex((o) => !o.disabled);
    options[pick]!.click();
    expect(game.commands).toEqual([{ c: 'eventPick', option: pick }]);
    frames(1);
    expect(q('.rdg-event__result').hidden).toBe(false);
    expect(q('.rdg-event__options').hidden).toBe(true);
    (q('.rdg-event__result button') as HTMLButtonElement).click();
    frames(1);
    expect(ev.hidden).toBe(true);
  });

  it('results and failure: summary, loot in rarity colours, ready with partner state', () => {
    start('results');
    const res = q('.rdg-res');
    // the heroes cheer first: the summary would cover them
    expect(res.hidden).toBe(true);
    expect(q('.rdh').classList.contains('is-cinematic')).toBe(false);
    frames(32);
    expect(res.hidden).toBe(false);
    expect(res.classList.contains('is-failed')).toBe(false);
    expect(res.textContent).toContain('Expedition erfolgreich');
    expect(res.textContent).toContain('18:47');
    expect(res.querySelectorAll('.rdg-res__player')).toHaveLength(2);
    expect(res.querySelectorAll('.rdg-lootrow')).toHaveLength(5);
    expect((res.querySelector('.rdg-lootrow') as HTMLElement).style.getPropertyValue('--rdg-rarity')).toBe('#f0a030');
    expect(res.textContent).toContain('1.840');
    expect(q('.rdg-res__partner').textContent).toBe('Tharok ist bereit');
    const ready = q('.rdg-res__foot button') as HTMLButtonElement;
    ready.click();
    expect(game.commands).toEqual([{ c: 'ready', ready: true }]);
    frames(1);
    expect(ready.classList.contains('is-on')).toBe(true);
    expect(ready.textContent).toBe('Bereit');

    start('failed', 'solo');
    expect(q('.rdg-res').hidden).toBe(true);
    expect(q('.rdh').classList.contains('is-cinematic')).toBe(true); // no "hold on" beside the last pose
    frames(32);
    const failed = q('.rdg-res');
    expect(failed.classList.contains('is-failed')).toBe(true);
    expect(failed.textContent).toContain('Expedition gescheitert');
    expect(failed.querySelectorAll('.rdg-res__player')).toHaveLength(1);
    expect(q('.rdg-res__partner').hidden).toBe(true);
  });

  it('onboarding hints are shown once and stored in settings.gameplay.hints', () => {
    ctx.profile.updateSettings((s) => (s.gameplay.hints = []));
    start('hub', 'solo');
    frames(30);
    const mark = q('.rdg-coach');
    expect(mark.hidden).toBe(false);
    expect(mark.textContent).toBe('Ziehen zum Bewegen');
    expect(q('.rdi-stick').classList.contains('is-hinted')).toBe(true);
    expect(q('.rdi-root').classList.contains('is-coaching')).toBe(true);
    // moving completes it at once
    const zone = q('.rdi-zone');
    const drag = (type: string, x: number): void => void zone.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, clientX: x, clientY: 200, pointerType: 'touch' } as PointerEventInit));
    drag('pointerdown', 100);
    drag('pointermove', 180);
    frames(16);
    drag('pointerup', 180);
    expect(mark.hidden).toBe(true);
    expect(ctx.profile.profile.settings.gameplay.hints[0]).toBe('move');
    expect(q('.rdi-stick').classList.contains('is-hinted')).toBe(false);
    expect(q('.rdi-root').classList.contains('is-coaching')).toBe(false);
  });

  it('ability names appear once, one at a time, and are remembered', () => {
    start('fight', 'solo');
    frames(2);
    const labels = (): string[] => Array.from(host.querySelectorAll<HTMLElement>('.rdh-act__label:not([hidden])')).map((e) => e.textContent!);
    expect(labels()).toHaveLength(1);
    const first = labels()[0];
    frames(70);
    const seen = ctx.profile.profile.settings.gameplay.hints.filter((x) => x.startsWith('ability:'));
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(labels()[0]).not.toBe(first);
    frames(260);
    expect(labels()).toEqual([]);
    const count = ctx.profile.profile.settings.gameplay.hints.length;
    start('fight', 'solo');
    frames(5);
    expect(labels()).toEqual([]);
    expect(ctx.profile.profile.settings.gameplay.hints).toHaveLength(count);
  });

  it('"Tipps" off: neither coach marks nor ability names', () => {
    ctx.profile.updateSettings((s) => {
      s.gameplay.hints = [];
      s.gameplay.hintsOff = true;
    });
    start('fight', 'solo');
    frames(80);
    expect(q('.rdg-coach').hidden).toBe(true);
    expect(host.querySelectorAll('.rdh-act__label:not([hidden])')).toHaveLength(0);
    expect(ctx.profile.profile.settings.gameplay.hints).toEqual([]);
  });

  it('invitations to an expedition disappear when it starts', () => {
    start('hub', 'host');
    ui.toast('Tharok schlägt eine Expedition vor.', 'info', { key: 'portal-proposal', sticky: true });
    ui.toast('Gespeichert.', 'good', { sticky: true });
    frames(2);
    expect(host.querySelectorAll('.rd-toast')).toHaveLength(2);
    game.run.scene = 'expedition' as RunState['scene'];
    game.run.rev++;
    frames(1);
    expect(Array.from(host.querySelectorAll('.rd-toast')).map((t) => t.textContent)).toEqual(['Gespeichert.']);
  });

  it('lost connection: the dialog lies above every other overlay', () => {
    for (const scenario of ['boon', 'event', 'results', 'cutscene'] as const) {
      start(scenario, 'client');
      if (scenario === 'results') frames(32);
      game.setLink(false, true);
      frames(1);
      const dialog = q('.rdh-reconnect');
      expect(dialog.hidden, scenario).toBe(false);
      // a sibling layer after the overlays (game.css gives it the higher z-index), not a part of the HUD below them
      const layer = dialog.parentElement!;
      expect(layer.className).toBe('rdg-linklayer');
      expect(layer.previousElementSibling!.className).toBe('rdg-overlays');
    }
    const css = readFileSync('src/ui/game/game.css', 'utf8');
    const z = (sel: string): number => Number(new RegExp(`\\n\\.${sel} \\{[^}]*z-index: (\\d+)`).exec(css)![1]);
    expect(z('rdg-linklayer')).toBeGreaterThan(z('rdg-overlays'));
    expect(z('rdg-requr')).toBeGreaterThan(z('rdg-linklayer'));
  });

  it('a panel does not hide what the partner starts: a banner leads to the dialog and to its vote', () => {
    registerPanel('t_smith', (c, p) => new BlankPanel(c, p));
    start('hub', 'client');
    ui.openPanel('t_smith');
    frames(2);
    const banner = (): string[] => Array.from(host.querySelectorAll('.rd-toast__text')).map((e) => e.textContent!);
    expect(banner()).toEqual([]);
    const dialog = DB.dialogs.all().find((d) => (d.choices?.length ?? 0) > 1)!;
    const say = (d: RunState['dialog']): void => {
      game.run.dialog = d;
      game.run.phase = d ? 'dialog' : 'idle';
      game.run.rev++;
      frames(1);
    };
    say({ id: dialog.id, line: 0, choosing: false });
    expect(banner()).toEqual(['Ein Gespräch hat begonnen.']);
    say({ id: dialog.id, line: dialog.lines.length - 1, choosing: true });
    expect(banner()).toEqual(['Eine Entscheidung steht an. Stimme mit ab!']);
    expect(ui.topPanel).toBe('t_smith');
    q('.rd-toast__action').click();
    expect(ui.topPanel).toBeNull();
    frames(1);
    expect(banner()).toEqual([]);
    expect(q('.rdg-dialog').hidden).toBe(false);
    // gone again before the player looked
    ui.openPanel('t_smith');
    frames(1);
    expect(banner()).toHaveLength(1);
    say(null);
    expect(banner()).toEqual([]);
  });

  it('merchant: the discount talent counts for label, affordability and the button', () => {
    start('shop');
    const node = DB.talentTrees.all().flatMap((t) => t.nodes).find((n) => n.perRank?.flags?.includes('merchant_discount_+5'));
    // the harness has no permanent tree: add one with the real flag
    if (!node) DB.talentTrees.add({ id: 't_perm', name: 'T', desc: '', pool: 'permanent', nodes: [{ id: 't_disc', name: 'Feilscher', desc: '', icon: 'coins:gold', x: 0, y: 0, maxRank: 3, cost: 1, requires: [], perRank: { flags: ['merchant_discount_+5'] } }] } as never);
    ctx.profile.profile.characterTalents[node?.id ?? 't_disc'] = 3;
    const offer = game.run.shop!.offers[0]!;
    offer.price = 160; // the purse holds 142: 160 − 15 % = 136
    ui.openPanel('shop');
    const buy = q('.rdg-offer button') as HTMLButtonElement;
    expect(buy.textContent).toBe('136');
    expect(buy.getAttribute('aria-label')).toContain('für 136 Seelenscherben');
    expect(buy.disabled).toBe(false);
    expect(q('.rdg-offer').classList.contains('is-poor')).toBe(false);
  });

  it('results on a guest: a new but equal summary keeps the list and its scroll position', () => {
    start('results', 'client');
    frames(32);
    const body = q('.rdg-res__body');
    const row = q('.rdg-lootrow');
    body.scrollTop = 120;
    game.run.summary = JSON.parse(JSON.stringify(game.run.summary)) as RunState['summary'];
    game.run.ready[0] = true;
    game.run.rev++;
    frames(1);
    expect(q('.rdg-lootrow')).toBe(row);
    expect(body.scrollTop).toBe(120);
    expect(q('.rdg-res__partner').textContent).toContain('ist bereit');
    // other content is built anew
    game.run.summary = { ...game.run.summary!, kills: 999 };
    game.run.rev++;
    frames(1);
    expect(q('.rdg-lootrow')).not.toBe(row);
    expect(q('.rdg-res').textContent).toContain('999');
  });

  it('publishes the global HUD scale and applies the "HUD-Größe" live', () => {
    start('fight');
    const stage = q('.rdg-game');
    const base = Number(stage.style.getPropertyValue('--rd-hud'));
    expect(base).toBeGreaterThan(0);
    const size = (): number => parseFloat(q('.rdi-btn[data-control="attack"]').style.getPropertyValue('--size'));
    const before = size();
    ui.openPanel('hud_options');
    const slider = host.querySelector<HTMLInputElement>('.rdg-hudopts input[type="range"]')!;
    slider.value = '1.2';
    slider.dispatchEvent(new Event('input'));
    expect(ctx.profile.profile.settings.controls.hudScale).toBe(1.2);
    expect(Number(stage.style.getPropertyValue('--rd-hud'))).toBeCloseTo(base * 1.2, 2);
    expect(size()).toBeGreaterThan(before);
    const toggle = host.querySelector<HTMLButtonElement>('.rdg-hudopts [role="switch"]')!;
    toggle.click();
    expect(ctx.profile.profile.settings.gameplay.hintsOff).toBe(true);
  });
});
