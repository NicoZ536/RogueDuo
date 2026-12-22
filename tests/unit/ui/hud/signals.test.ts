// @vitest-environment happy-dom
/** Signals of the HUD: floating texts, locks, cold, room threats, elite affixes, finds, partner marks, signs, lessons. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@/data/content';
import type { GameRole } from '@/app/api';
import { createPartnerView, fillPartnerView } from '@/app/session/partnerView';
import { DB } from '@/data/registry';
import { createInput, type InputSystem } from '@/input';
import { EntFlag, EntKind, PickupKind, Slot, type BuffHud, type PlayerCommand, type SimEvent } from '@/sim/api';
import { createHud } from '@/sim/hud';
import { ensureHudContent } from '@/ui/harness/hud/mockContent';
import { HudMockGame, type HudScenario } from '@/ui/harness/hud/mockGame';
import { CROWDED_BUFFS } from '@/ui/harness/hud/mockSignals';
import { createMockWorldRenderer } from '@/ui/harness/hud/mockWorld';
import { registerMockClasses } from '@/ui/harness/mockClasses';
import { createMockContext } from '@/ui/harness/mockContext';
import type { TipStore } from '@/ui/hud/actions';
import { MAX_BUFFS } from '@/ui/hud/buffs';
import { affixAdvice } from '@/ui/hud/content';
import { debuffWeight, topDebuffs } from '@/ui/hud/effects';
import { EMOTES, EMOTE_SECONDS } from '@/ui/hud/emotes';
import { FLOAT_POOL } from '@/ui/hud/floats';
import { Hud } from '@/ui/hud/hud';
import { LESSONS, LESSON_SECONDS } from '@/ui/hud/lessons';
import { domStats } from '@/ui/hud/patch';

let root: HTMLElement;
let input: InputSystem;
let hud: Hud;
let game: HudMockGame;
let seen: string[];
let hintsOn: boolean;
const renderer = createMockWorldRenderer();
const tips: TipStore = { seen: (k) => seen.includes(k), mark: (k) => void seen.push(k), enabled: () => hintsOn };

const boot = (scenario: HudScenario, role: GameRole = 'host'): void => {
  game = new HudMockGame({ scenario, role, classId: 'arkanistin', partnerClass: 'vernichter', content: ensureHudContent(), onEvent: (e) => hud.handleEvent(e, game) });
  frame(0.016, 3);
};
/** The mock script stands still (dt 0): only the HUD's own clocks run. */
function frame(dt = 0.016, n = 1): void {
  for (let i = 0; i < n; i++) hud.update(dt, game, game.update(0));
}
const send = (e: SimEvent): void => hud.handleEvent(e, game);
const q = (sel: string): HTMLElement => root.querySelector(sel) as HTMLElement;
const shown = (sel: string): HTMLElement[] => Array.from(root.querySelectorAll<HTMLElement>(sel)).filter((e) => !e.hidden);
const floats = (): string[] => shown('.rdh-float').map((e) => e.textContent ?? '');
const act = (id: 'skill2' | 'soul'): HTMLElement => input.face(id)!.querySelector('.rdh-act') as HTMLElement;
const buff = (id: string, t: number, debuff: boolean, stacks = 1): BuffHud => ({ id, name: id, icon: 'rune1', t, stacks, debuff });

beforeEach(() => {
  registerMockClasses();
  ensureHudContent();
  seen = [];
  hintsOn = true;
  const ctx = createMockContext({ delay: 0 });
  (ctx as unknown as { renderer: unknown }).renderer = renderer;
  renderer.resize(852, 393, 1);
  root = document.createElement('div');
  document.body.appendChild(root);
  input = createInput({ root, ctx });
  hud = new Hud({ ctx, input, tips, onPause: () => undefined, onOpenPanel: () => undefined, onLeave: () => undefined });
  root.append(hud.worldEl, hud.el);
  hud.setViewport(852, 393);
});
afterEach(() => {
  hud.dispose();
  input.dispose();
  root.remove();
});

describe('floating texts', () => {
  const float = (text: string, dx: number, dy: number, style: 'info' | 'good' | 'bad' = 'bad'): void => send({ t: 'float', text, x: game.me.x + dx, y: game.me.y + dy, style });

  it('shows the text with its style, merges repeats and takes it down again', () => {
    boot('fight');
    float('Schlüssel fehlt', 4, 0);
    float('Schlüssel fehlt', 4.3, 0);
    float('Taumelt!', -5, 0, 'good');
    frame();
    expect(floats().sort()).toEqual(['Schlüssel fehlt', 'Taumelt!']);
    expect(shown('.rdh-float').map((e) => e.dataset.style).sort()).toEqual(['bad', 'good']);
    frame(0.1, 25);
    expect(floats()).toEqual([]);
  });

  it('never drops a text on the local player for one far away', () => {
    boot('fight');
    for (let i = 0; i < FLOAT_POOL; i++) float(`fern ${i}`, 7, i * 2 - 7);
    float('Versunken – Dash!', 0, 0);
    frame();
    expect(floats()).toHaveLength(FLOAT_POOL);
    expect(floats()).toContain('Versunken – Dash!');
    // … and a full pool of own texts turns a far one away
    hud.floats.clear();
    for (let i = 0; i < FLOAT_POOL; i++) float(`nah ${i}`, 0, 0);
    float('fern', 7, 0);
    frame();
    expect(floats()).not.toContain('fern');
  });

  it('says why a hit does nothing, at most once per target in 0.6 s', () => {
    boot('fight');
    const miss = (): void => send({ t: 'miss', target: 11, x: game.me.x + 4, y: game.me.y, reason: 'immune' });
    let count = 0;
    const push = hud.floats.push.bind(hud.floats);
    hud.floats.push = (...a) => (count++, push(...a));
    for (let i = 0; i < 10; i++) {
      miss();
      frame(0.05);
    }
    expect(count).toBe(1);
    expect(floats()).toEqual(['Immun']);
    frame(0.05, 4);
    miss();
    expect(count).toBe(2);
    send({ t: 'miss', target: 12, x: game.me.x - 4, y: game.me.y, reason: 'block' });
    send({ t: 'miss', target: 1, x: game.me.x, y: game.me.y, reason: 'dodge' });
    frame();
    expect(floats()).toEqual(expect.arrayContaining(['Geblockt', 'Ausgewichen']));
  });

  it("an enemy's 'Immun' next to the player neither follows them nor pushes out a rule", () => {
    boot('fight');
    for (let i = 0; i < FLOAT_POOL; i++) float(`Regel ${i}`, 3, i * 2 - 7);
    send({ t: 'miss', target: 11, x: game.me.x + 0.5, y: game.me.y, reason: 'immune' });
    frame();
    expect(floats()).toHaveLength(FLOAT_POOL);
    expect(floats()).not.toContain('Immun');
  });

  it('is gone with the room', () => {
    boot('fight');
    float('Klinge', 3, 0, 'info');
    frame();
    send({ t: 'room', roomId: 3, roomType: 'combat' });
    expect(floats()).toEqual([]);
  });
});

describe('taken away by an enemy', () => {
  it('a forgotten skill: call-out, shake, own look that wins over the cooldown, one flash on return', () => {
    boot('fight');
    const s = game.hud.slots[Slot.Skill2]!;
    s.cd = 4;
    frame(0.06);
    expect(act('skill2').classList.contains('is-cd')).toBe(true);
    s.locked = 7.4;
    s.usable = false;
    send({ t: 'denied', player: 0, kind: 'skill', id: s.ability, slot: Slot.Skill2, dur: 8 });
    const name = DB.abilities.find(s.ability)!.name;
    // the simulation names the loss a second time at the figure
    send({ t: 'float', text: `Vergessen: ${name}`, x: game.me.x, y: game.me.y, style: 'bad' });
    frame(0.06);
    const el = act('skill2');
    expect(el.classList.contains('is-locked')).toBe(true);
    expect(el.classList.contains('is-cd')).toBe(false);
    expect(el.classList.contains('is-unusable')).toBe(false);
    expect(el.classList.contains('is-shaking')).toBe(true);
    expect(el.querySelector('.rdh-act__num')!.textContent).toBe('8');
    expect(shown('.rdh-callout').map((e) => e.textContent)).toEqual([`Vergessen: ${name}8 s`]);
    expect(floats()).toEqual([]);
    s.locked = 3.7;
    frame(0.06);
    expect((el.querySelector('.rdh-act__lock') as HTMLElement).style.getPropertyValue('--lock')).toBe('0.5');
    s.locked = undefined;
    s.cd = 0;
    s.usable = true;
    frame(0.06);
    expect(el.classList.contains('is-locked')).toBe(false);
    expect(el.classList.contains('is-back-a') !== el.classList.contains('is-back-b')).toBe(true);
    expect((el.querySelector('.rdh-act__num') as HTMLElement).hidden).toBe(true);
  });

  it('the soul act: button and meter are sealed for the same seconds', () => {
    boot('fight');
    game.hud.soulActUsable = false;
    game.hud.soulActLock = 4.2;
    send({ t: 'denied', player: 0, kind: 'soulAct', id: 'seelenstoss', dur: 5 });
    frame(0.06);
    expect(act('soul').classList.contains('is-locked')).toBe(true);
    expect(act('soul').querySelector('.rdh-act__num')!.textContent).toBe('5');
    expect(q('.rdh-soul').classList.contains('is-locked')).toBe(true);
    expect(q('.rdh-soul__seal').hidden).toBe(false);
    expect(q('.rdh-soul__label').textContent).toBe('Seelenakt gesperrt5 s');
    game.hud.soulActLock = undefined;
    game.hud.soulActUsable = true;
    frame(0.06);
    expect(q('.rdh-soul__seal').hidden).toBe(true);
    expect(q('.rdh-soul__label').textContent).toContain('Seelenakt bereit');
  });

  it('a struck boon stands first in the row and counts down, even for somebody who never saw the event (reconnect)', () => {
    boot('fight');
    const boon = DB.boons.all()[0]!;
    game.hud.boonStruck = boon.id;
    game.hud.boonStruckT = 12;
    frame(0.016);
    const chip = q('.rdh-buff.is-struck');
    expect(chip.hidden).toBe(false);
    expect(chip.getAttribute('aria-label')).toBe(`Segen gestrichen: ${boon.name}`);
    expect(chip.textContent).toBe('12');
    frame(0.5, 4);
    expect(chip.textContent).toBe('10');
    game.hud.boonStruckT = 7.4; // the simulation has the last word
    frame();
    expect(chip.textContent).toBe('8');
    game.hud.boonStruck = undefined;
    game.hud.boonStruckT = undefined;
    frame();
    expect(chip.hidden).toBe(true);
  });

  it('the partner loses something: marks on their frame, no call-out here', () => {
    boot('fight');
    const p = game.partnerHud!;
    p.debuffs = [buff('freeze', 1.4, true), buff('fk_cold', -1, true, 70), buff('burn', 3, true)];
    p.locked = 5.5;
    send({ t: 'denied', player: 1, kind: 'skill', id: 'x', slot: 1, dur: 6 });
    frame();
    const frameEl = q('.rdh-frame--partner');
    expect(frameEl.classList.contains('is-denied')).toBe(true);
    expect(shown('.rdh-callout')).toHaveLength(0);
    const marks = shown('.rdh-pmark');
    expect(marks.map((m) => `${m.getAttribute('aria-label')} ${m.textContent}`)).toEqual(['freeze 2', 'Fähigkeit vergessen 6', 'fk_cold 70']);
    p.downedT = 20; // only the countdown matters now
    frame();
    expect(shown('.rdh-pmark')).toHaveLength(0);
  });
});

describe('effects', () => {
  it('orders debuffs by what the player has to know and keeps every kind apart', () => {
    expect(debuffWeight('vw_versunken')).toBe(3);
    expect(debuffWeight('hz_darkness')).toBe(2);
    expect(debuffWeight('mark')).toBe(1);
    expect(debuffWeight('burn')).toBe(0);
    const out: BuffHud[] = [];
    expect(topDebuffs(CROWDED_BUFFS, out, 2)).toBe(2);
    expect(out.map((b) => b.id)).toEqual(['vw_versunken', 'hz_darkness']);
  });

  it('a full row shows the harmful ones first and counts the rest', () => {
    boot('fight');
    game.hud.buffs = CROWDED_BUFFS.map((b) => ({ ...b }));
    frame();
    const chips = shown('.rdh-buff').sort((a, b) => Number(a.style.order) - Number(b.style.order));
    expect(chips).toHaveLength(MAX_BUFFS);
    expect(chips.slice(0, 3).map((c) => c.getAttribute('aria-label'))).toEqual(['Versunken', 'Finsternis', 'Brennen']);
    expect(q('.rdh-buff__more').textContent).toBe(`+${CROWDED_BUFFS.length - MAX_BUFFS}`);
    // a new debuff does not redraw the symbols of its neighbours
    const icons = chips.slice(0, 3).map((c) => c.querySelector('svg'));
    game.hud.buffs.unshift(buff('freeze', 2, true));
    frame();
    expect(shown('.rdh-buff').some((c) => c.getAttribute('aria-label') === 'freeze')).toBe(true);
    for (const i of icons) expect(root.contains(i)).toBe(true);
    game.hud.buffs.length = 2;
    frame();
    expect(q('.rdh-buff__more').hidden).toBe(true);
  });

  it('cold is a meter with a direction, not a chip', () => {
    boot('fight');
    const cold = buff('fk_cold', -1, true, 45);
    game.hud.buffs = [cold];
    frame();
    const el = q('.rdh-cold');
    expect(el.hidden).toBe(false);
    expect(shown('.rdh-buff')).toHaveLength(0);
    expect(el.classList.contains('is-rising')).toBe(true);
    expect(el.classList.contains('is-critical')).toBe(false);
    cold.stacks = 80;
    frame();
    expect(el.querySelector('.rdh-cold__num')!.textContent).toBe('80');
    expect(el.classList.contains('is-critical')).toBe(true);
    cold.stacks = 75;
    frame();
    expect(el.classList.contains('is-falling')).toBe(true);
    expect(el.classList.contains('is-critical')).toBe(false);
    game.hud.buffs = [];
    frame();
    expect(el.hidden).toBe(true);
  });

  it('the partner view carries the worst debuffs, the longest lock and no garbage', () => {
    const h = createHud(1);
    h.buffs = CROWDED_BUFFS.map((b) => ({ ...b }));
    h.slots[1]!.locked = 3;
    h.slots[2]!.locked = 7;
    h.boonStruck = 'b1';
    h.boonStruckT = 4.5;
    const view = createPartnerView();
    const list = view.debuffs;
    fillPartnerView(view, h);
    expect(view.debuffs).toBe(list);
    expect(view.debuffs!.map((b) => b.id)).toEqual(['vw_versunken', 'hz_darkness', 'burn']);
    expect(view.locked).toBe(7);
    expect(view.boonStruck).toBe('b1');
    expect(view.boonStruckT).toBe(4.5);
    h.buffs = [];
    h.slots[1]!.locked = h.slots[2]!.locked = undefined;
    fillPartnerView(view, h);
    expect(view.debuffs).toHaveLength(0);
    expect(view.locked).toBeUndefined();
  });
});

describe('boss stagger', () => {
  it('fills below the health and runs empty while the boss is defenceless', () => {
    boot('boss');
    const b = game.run.boss!;
    const bar = q('.rdh-bar--stagger');
    const fill = bar.querySelector('.rdh-bar__fill') as HTMLElement;
    expect(bar.hidden).toBe(true); // nobody has hit it yet
    b.stagger = 0.65;
    game.run.rev++;
    frame();
    expect(bar.hidden).toBe(false);
    expect(fill.style.transform).toBe('scaleX(0.65)');
    expect(q('.rdh-boss__open').hidden).toBe(true);
    b.stagger = 1;
    b.open = true;
    game.run.rev++;
    send({ t: 'stagger', ent: b.ent, state: 'break', value: 1, dur: 2 });
    frame(0);
    expect(q('.rdh-boss__open').textContent).toBe('Wehrlos');
    frame(0.5, 2);
    expect(fill.style.transform).toBe('scaleX(0.5)');
    b.stagger = 0;
    b.open = false;
    game.run.rev++;
    frame();
    expect(q('.rdh-boss').classList.contains('is-open')).toBe(false);
    expect(fill.style.transform).toBe('scaleX(0)');
  });
});

describe('room threats', () => {
  const chip = (): string => (q('.rdh-threat').hidden ? '' : shown('.rdh-threat > span').map((e) => e.textContent).join(' ').trim());

  it('eclipse pulse: the seconds come from the telegraph, strike or call-off end it', () => {
    boot('fight');
    const warn = (id: number): void => {
      send({ t: 'env', change: 'eclipse_warn' });
      send({ t: 'telegraph', id, shape: { k: 'ring', r: 12, inner: 11 }, x: 0, y: 0, dir: 0, dur: 3, hostile: true });
      frame(0.1);
    };
    warn(7);
    expect(chip()).toBe('Finsternispuls 3 s');
    // the room's title and the boss's caption make way
    expect(hud.el.classList.contains('has-alert') && hud.el.classList.contains('has-threat')).toBe(true);
    expect(q('.rdh-threat__arrow').hidden).toBe(true);
    frame(0.5, 2);
    expect(chip()).toBe('Finsternispuls 2 s');
    send({ t: 'env', change: 'eclipse_strike' });
    frame();
    expect(chip()).toBe('');
    warn(8);
    send({ t: 'telegraphEnd', id: 8 });
    frame();
    expect(chip()).toBe('');
    expect(hud.el.classList.contains('has-threat')).toBe(false);
    // the small pulse of the death bell says nothing when it strikes: the chip goes with its time
    warn(9);
    frame(0.5, 7);
    expect(chip()).toBe('');
  });

  it('gravity: warning and pull with their direction on the screen', () => {
    boot('fight');
    send({ t: 'env', change: 'ab_gravity_warn' });
    send({ t: 'vfx', fx: 'ab_gravity_arrow', x: 0, y: 0, dir: Math.PI, scale: 8, dur: 2 });
    frame(0.1);
    expect(chip()).toBe('Schwerkraft kippt 2 s');
    expect(q('.rdh-threat').classList.contains('is-warn')).toBe(true);
    expect(Number(q('.rdh-threat__arrow').style.getPropertyValue('--rot'))).toBeCloseTo(Math.PI, 1);
    send({ t: 'env', change: 'ab_gravity_on' });
    send({ t: 'vfx', fx: 'ab_gravity_pull', x: 0, y: 0, dir: Math.PI, scale: 8, dur: 4 });
    frame(0.1);
    expect(chip()).toBe('Schwerkraft 4 s');
    send({ t: 'env', change: 'ab_gravity_off' });
    frame();
    expect(chip()).toBe('');
  });

  it('sandstorm of a room hazard; sleeping traps give way to it and say when they wake', () => {
    boot('fight');
    game.layout!.hazards.push({ id: 5, def: 'hz_sandstorm', shape: 'rect', x: 12, y: 9, r: 12, h: 9 });
    send({ t: 'env', change: 'vw_traps_off' });
    frame();
    expect(chip()).toBe('Fallen schlafen');
    send({ t: 'hazard', id: 5, state: 'warn', dur: 3, dir: 0 });
    frame(0.1);
    expect(chip()).toBe('Sandsturm 3 s');
    send({ t: 'hazard', id: 5, state: 'on', dur: 6, dir: 0 });
    send({ t: 'env', change: 'vw_storm_on' });
    frame(0.1);
    expect(chip()).toBe('Sandsturm 6 s');
    expect(q('.rdh-threat__arrow').hidden).toBe(false);
    send({ t: 'hazard', id: 5, state: 'off' });
    send({ t: 'env', change: 'vw_storm_off' });
    send({ t: 'env', change: 'vw_traps_on' });
    frame();
    expect(chip()).toBe('Fallen wieder scharf');
    frame(0.5, 6);
    expect(chip()).toBe('');
  });

  it('the countdown rests while the game is paused; a new room clears it', () => {
    boot('fight');
    send({ t: 'vfx', fx: 'wind_warn_sand', x: 0, y: 0, dir: 0, scale: 8, dur: 3 });
    game.run.paused = true;
    frame(0.5, 6);
    expect(chip()).toBe('Sandsturm 3 s');
    send({ t: 'room', roomId: 4, roomType: 'combat' });
    frame();
    expect(chip()).toBe('');
  });
});

describe('elite affixes', () => {
  it('names every affix of the elite nearby, the one hit last first', () => {
    boot('fight');
    const defs = DB.eliteAffixes.all();
    game.enemies[0]!.extra = 1 | 2;
    frame(0.25);
    const names = (): string[] => shown('.rdh-elite__affix').map((e) => e.textContent ?? '');
    expect(q('.rdh-elite').hidden).toBe(false);
    expect(names()).toEqual([defs[0]!.name, defs[1]!.name]);
    game.enemies[1]!.extra = 4;
    game.enemies[1]!.x = game.me.x + 12;
    send({ t: 'damage', target: game.enemies[1]!.id, source: 1, amount: 5, dtype: 'physical', crit: false, kill: false, x: 0, y: 0 });
    frame(0.25);
    expect(names()).toEqual([defs[2]!.name]);
    for (const e of game.enemies) e.flags |= EntFlag.Dead;
    frame(0.25, 6);
    expect(q('.rdh-elite').hidden).toBe(true);
  });

  it('has a short piece of advice for every affix', () => {
    for (const d of DB.eliteAffixes.all()) {
      const text = affixAdvice(d.id);
      expect(text.startsWith(`${d.name}: `), d.id).toBe(true);
      expect(text.length, d.id).toBeLessThanOrEqual(110);
    }
  });
});

describe('finds and pings', () => {
  const kinds = (): string[] => shown('.rdh-mark').map((e) => e.dataset.kind ?? '');
  const defOf = (kind: string): number => DB.interactables.index(DB.interactables.all().find((i) => i.kind === kind)!.id);

  it('marks chests, secret walls and orbs only with the talent, and only what is out of view', () => {
    boot('fight');
    game.place(EntKind.Interactable, defOf('chest'), 40, 9);
    game.place(EntKind.Interactable, defOf('chest'), 13, 9); // in view
    game.place(EntKind.Interactable, defOf('secret_wall'), 12, 8); // in view, but it looks like any wall
    game.place(EntKind.Pickup, PickupKind.HealthOrb, -20, 9);
    game.place(EntKind.Pickup, PickupKind.Gold, 12, 40);
    frame(0.3);
    expect(kinds()).toEqual([]);
    game.run.revealSecrets = true;
    frame(0.3);
    expect(kinds().sort()).toEqual(['chest', 'health', 'secret']);
    expect(q('.rdh-mark[data-kind="secret"]').classList.contains('is-here')).toBe(true);
    const far = game.update(0).ents.find((e) => e.x === 40)!;
    far.flags |= EntFlag.Active; // opened
    frame(0.3);
    expect(kinds().sort()).toEqual(['health', 'secret']);
  });

  it('shows a ping for a moment, at the edge when it is out of view', () => {
    boot('fight');
    send({ t: 'ping', player: 1, x: 60, y: 9 });
    frame();
    expect(kinds()).toEqual(['ping']);
    expect(q('.rdh-mark[data-kind="ping"]').classList.contains('is-here')).toBe(false);
    frame(0.5, 8);
    expect(kinds()).toEqual([]);
  });
});

describe('calling out', () => {
  const button = (): HTMLButtonElement => q('.rdh-buttons button[aria-label="Zurufen"]') as HTMLButtonElement;
  const take = (): PlayerCommand[] => game.commands.splice(0);

  it('is there with a partner only', () => {
    boot('fight', 'solo');
    expect(button().hidden).toBe(true);
    boot('fight', 'host');
    expect(button().hidden).toBe(false);
  });

  it('sends sign and place, closes, and does not fire like a drum roll', () => {
    boot('fight');
    take();
    button().click();
    expect(q('.rdh-emotes').hidden).toBe(false);
    const press = (id: number): void => (q(`.rdh-emotes [data-emote="${id}"]`) as HTMLButtonElement).click();
    press(0);
    expect(take()).toEqual([{ c: 'emote', id: 0 }, { c: 'ping', x: game.me.x, y: game.me.y }]);
    expect(q('.rdh-emotes').hidden).toBe(true);
    button().click();
    press(5);
    expect(take()).toEqual([]);
    frame(0.5, 2);
    button().click();
    press(1); // the elite, although others stand closer
    const elite = game.enemies.find((e) => (e.flags & EntFlag.Elite) !== 0)!;
    expect(take()).toEqual([{ c: 'emote', id: 1 }, { c: 'ping', x: elite.x, y: elite.y }]);
    frame(0.5, 2);
    button().click();
    frame(0.5, 11);
    expect(q('.rdh-emotes').hidden).toBe(true);
  });

  it('shows the sign above whoever sent it, for about two seconds', () => {
    boot('fight');
    send({ t: 'emote', player: 1, id: 2 });
    send({ t: 'emote', player: 0, id: 99 }); // unknown sign of a newer build
    frame();
    expect(shown('.rdh-sign').map((e) => e.textContent)).toEqual([EMOTES[2]!.text]);
    game.partnerAway();
    frame();
    expect(q('.rdh-sign.is-away')).not.toBeNull();
    frame(EMOTE_SECONDS / 4, 5);
    expect(shown('.rdh-sign')).toHaveLength(0);
  });
});

describe('lessons', () => {
  it('explain a loss once, wait for the prompt and respect the setting', () => {
    boot('fight');
    const lose = (): void => send({ t: 'denied', player: 0, kind: 'soulAct', id: 'x', dur: 5 });
    game.hud.interact = { ent: 9, prompt: 'Öffnen', hold: 0, progress: 0 };
    lose();
    frame();
    expect(q('.rdh-lesson').hidden).toBe(true);
    expect(seen).toEqual([]);
    game.hud.interact = null;
    frame();
    expect(q('.rdh-lesson').textContent).toBe(LESSONS.soulAct.text);
    expect(seen).toEqual([LESSONS.soulAct.key]);
    frame(LESSON_SECONDS / 4, 5);
    expect(q('.rdh-lesson').hidden).toBe(true);
    lose();
    frame();
    expect(q('.rdh-lesson').hidden).toBe(true);
    seen = [];
    hintsOn = false;
    lose();
    frame();
    expect(q('.rdh-lesson').hidden).toBe(true);
  });

  it('fit into two short lines', () => {
    for (const l of Object.values(LESSONS)) expect(l.text.length, l.key).toBeLessThanOrEqual(88);
  });
});

it('writes nothing while all signals are up and nothing changes', () => {
  boot('boss');
  game.run.boss!.stagger = 0.4;
  game.run.revealSecrets = true;
  game.run.rev++;
  game.hud.buffs = [...CROWDED_BUFFS.map((b) => ({ ...b })), buff('fk_cold', -1, true, 85)];
  game.hud.slots[Slot.Skill2]!.locked = 5;
  game.hud.soulActLock = 5;
  game.enemies[0]!.extra = 3;
  game.place(EntKind.Pickup, PickupKind.SoulOrb, 60, 9);
  game.partnerHud!.debuffs = [buff('freeze', 2, true)];
  send({ t: 'env', change: 'vw_storm_on' });
  frame(0.3, 3);
  const before = domStats.writes;
  frame(0, 60);
  expect(domStats.writes - before).toBe(0);
});
