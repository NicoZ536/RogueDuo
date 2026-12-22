// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createInput, type InputSystem } from '@/input';
import { Slot } from '@/sim/api';
import { createHud } from '@/sim/hud';
import { PlayerFrame } from '@/ui/hud/frames';
import { Hud } from '@/ui/hud/hud';
import { BarCell, ClassCell, IntCell, PosCell, ShowCell, TextCell, VarCell, domStats } from '@/ui/hud/patch';
import { registerMockClasses } from '@/ui/harness/mockClasses';
import { createMockContext, type MockContext } from '@/ui/harness/mockContext';
import { ensureHudContent, type HudContent } from '@/ui/harness/hud/mockContent';
import { HudMockGame, type HudScenario } from '@/ui/harness/hud/mockGame';
import { createMockWorldRenderer } from '@/ui/harness/hud/mockWorld';
import type { GameRole } from '@/app/api';

let content: HudContent;

/** Counts real DOM mutations (attributes, text, children) below a root. */
function watch(root: Node): { take(): number; stop(): void } {
  let n = 0;
  const mo = new MutationObserver((list) => (n += list.length));
  mo.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
  return {
    take() {
      n += mo.takeRecords().length;
      const v = n;
      n = 0;
      return v;
    },
    stop: () => mo.disconnect(),
  };
}

describe('patch cells', () => {
  it('write once per distinct value', () => {
    const el = document.createElement('div');
    const before = domStats.writes;
    const t = new TextCell(el);
    t.set('a');
    t.set('a');
    const i = new IntCell(el);
    i.set(1200);
    i.set(1200);
    const c = new ClassCell(el, 'on');
    c.set(false);
    c.set(false);
    c.set(true);
    const s = new ShowCell(el);
    s.set(true);
    s.set(true);
    expect(domStats.writes - before).toBe(5);
    expect(el.textContent).toBe('1.200');
    expect(el.classList.contains('on')).toBe(true);
    expect(s.visible).toBe(true);
  });

  it('quantise continuous values so sub-visible changes cost nothing', () => {
    const el = document.createElement('div');
    const before = domStats.writes;
    const bar = new BarCell(el);
    bar.set(0.5);
    bar.set(0.5004);
    bar.set(2); // clamped
    expect(el.style.transform).toBe('scaleX(1)');
    const v = new VarCell(el, '--cd', 100);
    v.set(0.333);
    v.set(0.334);
    const p = new PosCell(el);
    p.set(10.1, 20.2);
    p.set(10.2, 20.1);
    expect(domStats.writes - before).toBe(4);
  });
});

describe('player frame', () => {
  it('marks the heal cap and effects at their last stack', () => {
    const f = new PlayerFrame();
    const hud = createHud(0);
    hud.hp = 60;
    hud.maxHp = 100;
    f.update(hud);
    const cap = f.el.querySelector<HTMLElement>('.rdh-bar__cap')!;
    expect(cap.hidden).toBe(true);
    hud.healCap = 0.6;
    hud.buffs = [
      { id: 'a', name: 'Voll', icon: 'power', t: 5, stacks: 5, debuff: false, full: true },
      { id: 'b', name: 'Halb', icon: 'power', t: 5, stacks: 2, debuff: false, full: false },
    ];
    f.update(hud);
    expect(cap.hidden).toBe(false);
    expect(cap.style.getPropertyValue('--cap')).toBe('60%');
    const chips = [...f.el.querySelectorAll('.rdh-buff')];
    expect(chips.slice(0, 2).map((c) => c.classList.contains('is-full'))).toEqual([true, false]);
  });
});

describe('HUD patching', () => {
  let ctx: MockContext;
  let root: HTMLElement;
  let input: InputSystem;
  let hud: Hud;
  let game: HudMockGame;
  const renderer = createMockWorldRenderer();

  const boot = (scenario: HudScenario, role: GameRole = 'host'): void => {
    game = new HudMockGame({ scenario, role, classId: 'arkanistin', partnerClass: 'vernichter', content, onEvent: (e) => hud.handleEvent(e, game) });
    // settle: first frames build icons, pips …
    for (let i = 0; i < 3; i++) hud.update(0.016, game, game.update(0));
  };

  beforeEach(() => {
    registerMockClasses();
    content = ensureHudContent();
    ctx = createMockContext({ delay: 0 });
    (ctx as unknown as { renderer: unknown }).renderer = renderer;
    root = document.createElement('div');
    document.body.appendChild(root);
    input = createInput({ root, ctx });
    hud = new Hud({ ctx, input, onPause: () => undefined, onOpenPanel: () => undefined, onLeave: () => undefined });
    root.append(hud.worldEl, hud.el);
    hud.setViewport(852, 393);
  });
  afterEach(() => {
    hud.dispose();
    input.dispose();
    root.remove();
  });

  it('performs no DOM writes at all while nothing changes', () => {
    boot('fight');
    const w = watch(root);
    const before = domStats.writes;
    for (let i = 0; i < 120; i++) hud.update(0, game, game.update(0));
    expect(domStats.writes - before).toBe(0);
    expect(w.take()).toBe(0);
    w.stop();
  });

  it('a changed hp value touches only the hp nodes', () => {
    boot('fight');
    const w = watch(root);
    const before = domStats.writes;
    game.hud.hp -= 40;
    hud.update(0, game, game.update(0));
    const writes = domStats.writes - before;
    expect(writes).toBeGreaterThan(0);
    expect(writes).toBeLessThanOrEqual(4); // fill, lag bar, number (+ low-hp class at most)
    expect(w.take()).toBeLessThanOrEqual(4);
    hud.update(0, game, game.update(0));
    expect(w.take()).toBe(0);
    w.stop();
    expect(root.querySelector('.rdh-frame--self .rdh-bar__text')!.textContent).toBe('324/420');
  });

  it('cooldown sweeps refresh at most 20 times per second', () => {
    boot('fight');
    game.command({ c: 'cast', slot: Slot.Skill1 });
    hud.update(0.06, game, game.update(0));
    const act = input.face('skill1')!.querySelector('.rdh-act') as HTMLElement;
    expect(act.classList.contains('is-cd')).toBe(true);
    let changes = 0;
    let last = act.style.getPropertyValue('--cd');
    for (let i = 0; i < 60; i++) {
      game.hud.slots[Slot.Skill1]!.cd -= 1 / 60;
      hud.update(1 / 60, game, game.update(0));
      const v = act.style.getPropertyValue('--cd');
      if (v !== last) changes++;
      last = v;
    }
    expect(changes).toBeGreaterThan(5);
    expect(changes).toBeLessThanOrEqual(21);
    expect(act.querySelector('.rdh-act__num')!.textContent).toMatch(/^[56]$/);
  });

  it('shows the slot state: charges, missing resource, active, ultimate ring', () => {
    boot('boss');
    const face = (id: 'dash' | 'ultimate' | 'skill3' | 'attack'): HTMLElement => input.face(id)!.querySelector('.rdh-act') as HTMLElement;
    expect(face('dash').querySelectorAll('.rdh-act__pips > i.is-on')).toHaveLength(2);
    expect(face('ultimate').classList.contains('has-ring')).toBe(true);
    expect(face('ultimate').classList.contains('is-glow')).toBe(true);
    game.command({ c: 'cast', slot: Slot.Dash });
    game.run.paused = true; // freeze the mock script so the values below stay as set
    game.hud.slots[Slot.Skill3]!.usable = false;
    game.hud.slots[Slot.Basic]!.active = true;
    hud.update(0.06, game, game.update(0));
    expect(face('skill3').classList.contains('is-unusable')).toBe(true);
    expect(face('attack').classList.contains('is-active')).toBe(true);
    expect(face('dash').querySelectorAll('.rdh-act__pips > i.is-on')).toHaveLength(1);
    expect(face('dash').classList.contains('is-cd')).toBe(false); // one charge left: still usable
  });

  it('boss bar: name, title, phase pips, phase name, special bar', () => {
    boot('boss');
    const boss = root.querySelector('.rdh-boss') as HTMLElement;
    expect(boss.hidden).toBe(false);
    expect(boss.querySelector('.rdh-boss__name')!.textContent).toBe('Der Waldhüter');
    expect(boss.querySelector('.rdh-boss__title')!.textContent).toBe('Erster Siegelwächter');
    expect(boss.querySelector('.rdh-boss__phase')!.textContent).toBe('Erwachte Wurzeln');
    const pips = boss.querySelectorAll('.rdh-boss__pip');
    expect(pips).toHaveLength(3);
    expect(pips[0]!.classList.contains('is-done')).toBe(true);
    expect(pips[1]!.classList.contains('is-now')).toBe(true);
    expect((boss.querySelector('.rdh-boss__special') as HTMLElement).hidden).toBe(false);
    expect(boss.querySelector('.rdh-boss__speciallabel')!.textContent).toBe('Rindenpanzer');
    expect(root.querySelector('.rdh')!.classList.contains('is-boss')).toBe(true);
  });

  it('downed overlay, partner downed frame with bleed-out timer and revive prompt', () => {
    boot('downed');
    const downed = root.querySelector('.rdh-downed') as HTMLElement;
    expect(downed.hidden).toBe(false);
    expect(downed.querySelector('.rdh-downed__title')!.textContent).toBe('Kampfunfähig');
    expect(downed.textContent).toContain('Dein Partner kann dich wiederbeleben');
    expect(root.querySelector('.rdi-root')!.classList.contains('is-downed')).toBe(true);

    boot('partner_downed');
    const partner = root.querySelector('.rdh-frame--partner') as HTMLElement;
    expect(partner.classList.contains('is-downed')).toBe(true);
    expect(partner.querySelector('.rdh-partner__down')!.textContent).toContain('0:19');
    const prompt = root.querySelector('.rdh-prompt') as HTMLElement;
    expect(prompt.hidden).toBe(false);
    expect(prompt.textContent).toContain('Wiederbeleben');
    expect(prompt.classList.contains('is-revive')).toBe(true);
    expect(input.control('interact')!.classList.contains('is-hidden')).toBe(false);
    expect((root.querySelector('.rdh-downed') as HTMLElement).hidden).toBe(true);
  });

  it('door labels in the choice phase carry room type, hint and both votes', () => {
    boot('doors');
    const doors = Array.from(root.querySelectorAll<HTMLElement>('.rdh-door'));
    expect(doors.map((d) => d.dataset.room)).toEqual(['elite', 'merchant', 'shrine']);
    expect(doors[0]!.textContent).toContain('Hohes Risiko');
    expect(doors[1]!.querySelectorAll('.rdh-door__vote.is-on')).toHaveLength(1);
    expect(doors[2]!.querySelectorAll('.rdh-door__vote.is-on')).toHaveLength(1);
    expect(root.querySelector('.rdh-doors')!.classList.contains('is-docked')).toBe(false); // anchored to the exits
    game.command({ c: 'vote', choice: 2 });
    hud.update(0.016, game, game.update(0));
    expect(doors[2]!.querySelectorAll('.rdh-door__vote.is-on')).toHaveLength(2);
  });

  it('events: announcements, synergy call-outs, loot toasts (capped) and pickup counters', () => {
    boot('fight');
    game.stage('announce_boss');
    hud.handleEvent({ t: 'synergy', id: 'feuersturm', x: 0, y: 0, players: 3 }, game);
    hud.update(0.016, game, game.update(0));
    expect(root.querySelector('.rdh-announce')!.textContent).toContain('Der Waldhüter');
    expect((root.querySelector('.rdh-announce') as HTMLElement).dataset.style).toBe('boss');
    expect(root.querySelector('.rdh-callout:not([hidden]) .rdh-callout__text')!.textContent).toMatch(/!$/);
    expect(root.querySelector('.rdh-callout:not([hidden]) .rdh-callout__sub')!.textContent).toBe('Synergie');
    for (let i = 0; i < 6; i++) game.stage('loot');
    hud.update(0.016, game, game.update(0));
    const toasts = root.querySelectorAll('.rdh-loot__list > *');
    expect(toasts.length).toBeGreaterThan(0);
    expect(toasts.length).toBeLessThanOrEqual(4);
    expect(root.querySelector('.rdh-gain--gold')!.textContent).toBe('+720');
    // toasts expire on their own
    for (let i = 0; i < 100; i++) hud.update(0.1, game, game.update(0));
    expect(root.querySelectorAll('.rdh-loot__list > *')).toHaveLength(0);
  });

  it('solo hides the partner frame and the connection indicator; co-op shows quality and ms', () => {
    boot('fight', 'solo');
    for (let i = 0; i < 40; i++) hud.update(0.05, game, game.update(0.05));
    expect((root.querySelector('.rdh-frame--partner') as HTMLElement).hidden).toBe(true);
    expect((root.querySelector('.rdh-conn') as HTMLElement).hidden).toBe(true);
    boot('fight', 'host');
    for (let i = 0; i < 40; i++) hud.update(0.05, game, game.update(0.05));
    const conn = root.querySelector('.rdh-conn') as HTMLElement;
    expect(conn.hidden).toBe(false);
    expect(conn.textContent).toMatch(/^\d+ ms$/);
    expect(conn.querySelector('.rd-bars')!.getAttribute('data-q')).toBe('4');
  });

  it('reconnect overlay: countdown, "Allein fortsetzen" only for the host', () => {
    boot('reconnect', 'host');
    // the stand-in reports its link after 0.8 s; the countdown starts with the lost link
    for (let i = 0; i < 40; i++) hud.update(0.05, game, game.update(0.05));
    const overlay = root.querySelector('.rdh-reconnect') as HTMLElement;
    expect(overlay.hidden).toBe(false);
    expect(hud.blocking).toBe(true);
    expect(overlay.textContent).toContain('Verbindung verloren');
    expect(overlay.textContent).toContain('Warte auf Partner');
    expect(overlay.querySelector('.rdh-reconnect__count')!.textContent).toMatch(/Noch 0:5\d/);
    const alone = Array.from(overlay.querySelectorAll('button')).find((b) => b.textContent!.includes('Allein fortsetzen'))!;
    expect(alone.hidden).toBe(false);
    alone.click();
    hud.update(0.05, game, game.update(0.05));
    expect(overlay.hidden).toBe(true);
    expect(game.run.paused).toBe(false);

    boot('reconnect', 'client');
    for (let i = 0; i < 20; i++) hud.update(0.05, game, game.update(0.05));
    const alone2 = Array.from(root.querySelectorAll<HTMLButtonElement>('.rdh-reconnect button')).find((b) => b.textContent!.includes('Allein fortsetzen'))!;
    expect(alone2.hidden).toBe(true);
  });

  it('a guest is told what is at stake while the host is gone, the host is not', () => {
    const stake = (): HTMLElement => root.querySelector('.rdh-reconnect__stake') as HTMLElement;
    boot('reconnect', 'client');
    for (let i = 0; i < 20; i++) hud.update(0.05, game, game.update(0.05));
    expect(stake().hidden).toBe(false);
    expect(stake().textContent).toBe('Kommt der Host nicht zurück, endet die Expedition. Beute, die du schon erhalten hast, behältst du.');
    boot('reconnect', 'client');
    game.run.expedition = null; // in the refuge there is no expedition to lose
    hud.update(0.05, game, game.update(0)); // the link is still up: the overlay closes
    for (let i = 0; i < 20; i++) hud.update(0.05, game, game.update(0.05));
    expect(stake().textContent).toMatch(/endet die Sitzung/);
    boot('reconnect', 'host');
    for (let i = 0; i < 40; i++) hud.update(0.05, game, game.update(0.05));
    expect(stake().hidden).toBe(true);
  });

  it('off-screen partner arrow appears only when the partner leaves the view', () => {
    boot('fight');
    const arrow = root.querySelector('.rdh-parrow') as HTMLElement;
    renderer.resize(852, 393, 1);
    hud.update(0.016, game, game.update(0));
    expect(arrow.hidden).toBe(true);
    game.partnerAway();
    hud.update(0.016, game, game.update(0.016));
    expect(arrow.hidden).toBe(false);
  });
});
