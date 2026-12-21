/**
 * Coach marks: the first time a control matters, one short line appears at that control together with a soft
 * pulse. At most one at a time; it vanishes the moment the player does the thing (or after a few seconds), never
 * takes a touch, never covers the middle of the picture and never comes back (`settings.gameplay.hints`).
 * Things the player does on their own are ticked off silently, so experienced players see none of this.
 *
 * HintMachine is DOM-free (unit-tested); Hints renders it.
 */
import type { ControlId } from '@/input/types';
import { Btn, Slot, type PlayerCommand, type PlayerHud, type PlayerInput, type RunState } from '@/sim/api';
import { h } from '../core/dom';

export type HintId = 'move' | 'attack' | 'dash' | 'skills' | 'soul' | 'revive';

export interface HintDef {
  id: HintId;
  text: string;
  /** Text for keyboard players. */
  keys: string;
  /** The control the mark is attached to. */
  control: ControlId;
}

export const HINTS: readonly HintDef[] = [
  { id: 'move', text: 'Ziehen zum Bewegen', keys: 'W A S D zum Bewegen', control: 'stick' },
  { id: 'attack', text: 'Halten zum Angreifen', keys: 'J halten zum Angreifen', control: 'attack' },
  { id: 'dash', text: 'Tippen zum Ausweichen', keys: 'Umschalt zum Ausweichen', control: 'dash' },
  { id: 'skills', text: 'Tippen – ziehen zum Zielen', keys: 'Fähigkeiten: 1, 2, 3', control: 'skill1' },
  { id: 'soul', text: 'Seelenakt: gemeinsam auslösen', keys: 'G: Seelenakt gemeinsam auslösen', control: 'soul' },
  { id: 'revive', text: 'Beim Partner halten', keys: 'Beim Partner F halten', control: 'interact' },
];

/** Longest time a mark stays up when the player does not react. */
export const HINT_TIMEOUT = 4;
/** Quiet time between two marks. */
export const HINT_GAP = 1.2;
/** Seconds of movement after which moving counts as understood. */
const MOVE_LEARNT = 0.6;

/** Urgent situations first, then the basics in teaching order. */
const ORDER: readonly HintId[] = ['revive', 'move', 'attack', 'dash', 'skills', 'soul'];

export interface HintDeps {
  seen(): readonly string[];
  /** Persist a finished hint (settings.gameplay.hints). */
  markSeen(id: HintId): void;
  /** Setting "Tipps" (missing = on). */
  enabled?(): boolean;
}

export interface HintSituation {
  run: RunState;
  hud: PlayerHud;
  input: PlayerInput;
  partnerDowned: boolean;
  /** Something else owns the screen (dialog, cutscene, panel, results): hints wait. */
  blocked: boolean;
  /** The player is being hit right now: everything that can wait does. */
  pressure?: boolean;
  /** Another label is up (ability name): wait for it. */
  busy?: boolean;
}

export class HintMachine {
  current: HintDef | null = null;
  rev = 0;
  private age = 0;
  private gap = 0.8;
  private moved = 0;
  private done = false;
  /** Finished in this session but not reported back by the profile store yet. */
  private readonly local = new Set<string>();

  constructor(private readonly d: HintDeps) {}

  /** The store is the truth: "Tipps zurücksetzen" empties it and every mark may appear again. */
  isSeen(id: string): boolean {
    if (this.d.seen().indexOf(id) >= 0) {
      this.local.delete(id);
      return true;
    }
    return this.local.has(id);
  }

  private learn(id: HintId): void {
    if (this.isSeen(id)) return;
    this.d.markSeen(id);
    if (this.d.seen().indexOf(id) < 0) this.local.add(id);
  }

  private wants(id: HintId, s: HintSituation): boolean {
    if (s.hud.downedT >= 0) return false;
    const combat = s.run.phase === 'combat' || s.run.enemiesLeft > 0 || s.run.boss !== null;
    const calm = s.pressure !== true;
    switch (id) {
      case 'move':
        return true;
      case 'attack':
        // taught in the quiet first room if possible, otherwise as soon as something attacks
        return combat || !!s.run.expedition;
      case 'dash':
        return calm && (s.run.scene === 'hub' || (combat && this.isSeen('attack')));
      case 'skills':
        return calm && combat && this.isSeen('attack') && (s.hud.slots[Slot.Skill1]?.ability ?? '') !== '';
      case 'soul':
        return calm && s.hud.soulActUsable;
      case 'revive':
        return s.partnerDowned;
      default:
        return false;
    }
  }

  /** The player did something: completes the matching hint, or ticks it off before it was ever shown. */
  command(cmd: PlayerCommand): void {
    let id: HintId | null = null;
    if (cmd.c === 'cast') {
      if (cmd.slot === Slot.Dash) id = 'dash';
      else if (cmd.slot === Slot.Skill1 || cmd.slot === Slot.Skill2 || cmd.slot === Slot.Skill3) id = 'skills';
    } else if (cmd.c === 'soulAct') id = 'soul';
    if (!id) return;
    if (this.current?.id === id) this.done = true;
    else this.learn(id);
  }

  update(dt: number, s: HintSituation): void {
    const cur = this.current;
    const moving = s.input.mx * s.input.mx + s.input.my * s.input.my > 0.2;
    if (moving) this.moved += dt;
    const attacking = (s.input.buttons & Btn.Attack) !== 0;
    if (cur) {
      this.age += dt;
      if (cur.id === 'move') {
        if (this.moved > MOVE_LEARNT) this.done = true;
      } else if (cur.id === 'attack') {
        if (attacking && this.age > 0.3) this.done = true;
      } else if (cur.id === 'revive') {
        if (!s.partnerDowned) this.done = true;
      } else if (cur.id === 'soul') {
        if (!s.hud.soulActUsable && this.age > 1) this.done = true;
      }
      // a blocked screen hides the hint without consuming it (it comes back afterwards)
      if (!this.done && (s.blocked || this.d.enabled?.() === false)) {
        this.current = null;
        this.rev++;
        return;
      }
      if (this.done || this.age >= HINT_TIMEOUT) {
        this.learn(cur.id);
        this.current = null;
        this.gap = HINT_GAP;
        this.rev++;
      }
      return;
    }
    if (this.moved > MOVE_LEARNT) this.learn('move');
    if (attacking) this.learn('attack');
    if (s.blocked || s.busy || this.d.enabled?.() === false) return;
    if (this.gap > 0) {
      this.gap -= dt;
      return;
    }
    for (let i = 0; i < ORDER.length; i++) {
      const id = ORDER[i] as HintId;
      if (this.isSeen(id) || !this.wants(id, s)) continue;
      this.current = HINTS.find((x) => x.id === id) ?? null;
      this.age = 0;
      this.moved = 0;
      this.done = false;
      this.rev++;
      return;
    }
  }

  dismiss(): void {
    if (this.current) this.done = true;
  }
}

export interface HintViewDeps {
  /** Root of the touch controls (gets `is-coaching` so the neighbours step back). */
  readonly controls: HTMLElement;
  control(id: ControlId): HTMLElement | null;
  keyboard(): boolean;
}

export class Hints {
  readonly el: HTMLElement;
  private readonly textEl = h('span.rdg-coach__text');
  private paintedRev = -1;
  private marked: HTMLElement | null = null;

  constructor(
    readonly machine: HintMachine,
    private readonly d: HintViewDeps,
  ) {
    this.el = h('div.rdg-coach', { hidden: true, role: 'status' }, h('i.rdg-coach__ring'), this.textEl);
  }

  update(dt: number, s: HintSituation): void {
    const m = this.machine;
    m.update(dt, s);
    if (m.rev === this.paintedRev) return;
    this.paintedRev = m.rev;
    this.unmark();
    const cur = m.current;
    this.el.hidden = cur === null;
    if (!cur) return;
    this.textEl.textContent = this.d.keyboard() ? cur.keys : cur.text;
    this.el.dataset.hint = cur.id;
    this.place();
  }

  private unmark(): void {
    this.marked?.classList.remove('is-hinted');
    this.marked = null;
    this.d.controls.classList.remove('is-coaching');
  }

  /** Attach to the control. Reads layout once per mark (and again after a resize), never per frame. */
  place(): void {
    const cur = this.machine.current;
    if (!cur) return;
    this.unmark();
    const control = this.d.control(cur.control);
    const host = this.el.parentElement;
    const usable = control && !control.classList.contains('is-hidden');
    this.el.classList.toggle('is-free', !usable);
    if (!usable || !host) return;
    control.classList.add('is-hinted');
    this.marked = control;
    this.d.controls.classList.add('is-coaching');
    const box = host.getBoundingClientRect();
    const r = control.getBoundingClientRect();
    const size = r.width > 0 ? r.width : parseFloat(control.style.getPropertyValue('--size')) || 0;
    const x = r.left + r.width / 2 - box.left;
    const st = this.el.style;
    st.setProperty('--x', `${x.toFixed(1)}px`);
    st.setProperty('--y', `${(r.top + r.height / 2 - box.top).toFixed(1)}px`);
    st.setProperty('--size', `${size.toFixed(1)}px`);
    // the line of text runs from the control towards the middle of the screen
    this.el.classList.toggle('is-right', x > box.width / 2);
  }

  dispose(): void {
    this.unmark();
  }
}
