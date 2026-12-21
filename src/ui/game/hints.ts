/**
 * First-minutes onboarding: short contextual hints (move, attack, dash, skills, soul act, revive). Each hint is
 * shown once when its situation first occurs, highlights the control it talks about, disappears as soon as the
 * player has done the thing (or after a while) and is then stored in `settings.gameplay.hints`.
 *
 * HintMachine is DOM-free (unit-tested); Hints renders it.
 */
import type { ControlId } from '@/input/types';
import { Btn, Slot, type PlayerCommand, type PlayerHud, type PlayerInput, type RunState } from '@/sim/api';
import { h } from '../core/dom';
import { icon } from '../core/icon';

export type HintId = 'move' | 'attack' | 'dash' | 'skills' | 'soul' | 'revive';

export interface HintDef {
  id: HintId;
  title: string;
  text: string;
  /** Text variant for keyboard players. */
  keys: string;
  icon: string;
  /** Controls highlighted while the hint is visible. */
  controls: ControlId[];
  /** Where the card sits: next to the joystick, next to the action cluster or in the centre. */
  anchor: 'move' | 'action' | 'center';
}

export const HINTS: readonly HintDef[] = [
  { id: 'move', title: 'Bewegen', text: 'Lege den Daumen links auf den Bildschirm und ziehe – der Joystick erscheint dort, wo du aufsetzt.', keys: 'Bewege dich mit W A S D oder den Pfeiltasten.', icon: 'footsteps', controls: ['stick'], anchor: 'move' },
  { id: 'attack', title: 'Angreifen', text: 'Halte die große Taste gedrückt, um ununterbrochen anzugreifen. Du zielst automatisch auf den nächsten Gegner.', keys: 'Halte J oder die Leertaste, um anzugreifen.', icon: 'slash', controls: ['attack'], anchor: 'action' },
  { id: 'dash', title: 'Ausweichen', text: 'Rote Flächen kündigen Treffer an. Tippe auf Ausweichen und halte dabei die Richtung, in die du willst.', keys: 'Rote Flächen kündigen Treffer an. Weiche mit Umschalt aus.', icon: 'dash', controls: ['dash'], anchor: 'action' },
  { id: 'skills', title: 'Fähigkeiten', text: 'Tippen wirkt sofort auf das nächste Ziel. Ziehen und loslassen zielt von Hand.', keys: 'Fähigkeiten liegen auf 1, 2 und 3, die ultimative Fähigkeit auf R.', icon: 'rune1', controls: ['skill1', 'skill2', 'skill3'], anchor: 'action' },
  { id: 'soul', title: 'Seelenakt', text: 'Eure gemeinsame Seelenenergie reicht für einen Seelenakt. Löst ihr beide innerhalb von 2 Sekunden aus, entsteht Resonanz.', keys: 'Die Seelenenergie reicht für einen Seelenakt (G). Zu zweit innerhalb von 2 Sekunden: Resonanz.', icon: 'eclipse:soul', controls: ['soul'], anchor: 'action' },
  { id: 'revive', title: 'Wiederbeleben', text: 'Dein Partner ist kampfunfähig. Geh zu ihm und halte die Aktionstaste, bis der Ring voll ist.', keys: 'Dein Partner ist kampfunfähig. Geh zu ihm und halte F.', icon: 'revive:soul', controls: ['interact'], anchor: 'center' },
];

/** Longest time a hint stays up when the player does not react. */
export const HINT_TIMEOUT = 14;
/** Quiet time between two hints. */
export const HINT_GAP = 1.2;

export interface HintDeps {
  seen(): readonly string[];
  /** Persist a finished hint (settings.gameplay.hints). */
  markSeen(id: HintId): void;
}

export interface HintSituation {
  run: RunState;
  hud: PlayerHud;
  input: PlayerInput;
  partnerDowned: boolean;
  /** Something else owns the screen (dialog, cutscene, panel, results): hints wait. */
  blocked: boolean;
}

export class HintMachine {
  current: HintDef | null = null;
  rev = 0;
  private age = 0;
  private gap = 0.8;
  private moved = 0;
  private done = false;
  /** Hints finished in this session (covers the delay until the profile store reports the change). */
  private readonly local = new Set<string>();

  constructor(private readonly d: HintDeps) {}

  private isSeen(id: string): boolean {
    return this.local.has(id) || this.d.seen().indexOf(id) >= 0;
  }

  private wants(id: HintId, s: HintSituation): boolean {
    const combat = s.run.phase === 'combat' || s.run.enemiesLeft > 0 || s.run.boss !== null;
    const alive = s.hud.downedT < 0;
    switch (id) {
      case 'move':
        return alive;
      case 'attack':
        return alive && combat;
      case 'dash':
        return alive && combat && this.isSeen('attack');
      case 'skills':
        return alive && combat && this.isSeen('attack') && (s.hud.slots[Slot.Skill1]?.ability ?? '') !== '';
      case 'soul':
        return alive && s.hud.soulActUsable;
      case 'revive':
        return alive && s.partnerDowned;
      default:
        return false;
    }
  }

  /** The player did something: completes the matching hint. */
  command(cmd: PlayerCommand): void {
    const cur = this.current;
    if (!cur) return;
    if (cmd.c === 'cast') {
      if (cur.id === 'dash' && cmd.slot === Slot.Dash) this.done = true;
      if (cur.id === 'skills' && (cmd.slot === Slot.Skill1 || cmd.slot === Slot.Skill2 || cmd.slot === Slot.Skill3)) this.done = true;
    } else if (cmd.c === 'soulAct' && cur.id === 'soul') this.done = true;
  }

  update(dt: number, s: HintSituation): void {
    const cur = this.current;
    if (cur) {
      this.age += dt;
      if (cur.id === 'move') {
        if (s.input.mx * s.input.mx + s.input.my * s.input.my > 0.2) this.moved += dt;
        if (this.moved > 0.7) this.done = true;
      } else if (cur.id === 'attack') {
        if ((s.input.buttons & Btn.Attack) !== 0 && this.age > 0.4) this.done = true;
      } else if (cur.id === 'revive') {
        if (!s.partnerDowned) this.done = true;
      } else if (cur.id === 'soul') {
        if (!s.hud.soulActUsable && this.age > 1) this.done = true;
      }
      // a blocked screen hides the hint without consuming it (it comes back afterwards)
      if (s.blocked && !this.done) {
        this.current = null;
        this.rev++;
        return;
      }
      if (this.done || this.age >= HINT_TIMEOUT) {
        this.local.add(cur.id);
        this.d.markSeen(cur.id);
        this.current = null;
        this.gap = HINT_GAP;
        this.rev++;
      }
      return;
    }
    if (s.blocked) return;
    if (this.gap > 0) {
      this.gap -= dt;
      return;
    }
    // urgent situations first, then the basics in teaching order
    const order: HintId[] = ['revive', 'move', 'attack', 'dash', 'skills', 'soul'];
    for (const id of order) {
      if (this.isSeen(id) || !this.wants(id, s)) continue;
      this.current = HINTS.find((x) => x.id === id) ?? null;
      this.age = 0;
      this.moved = 0;
      this.done = false;
      this.rev++;
      return;
    }
  }

  /** Dismiss by tapping the card. */
  dismiss(): void {
    if (this.current) this.done = true;
  }
}

export class Hints {
  readonly el: HTMLElement;
  private readonly iconHost = h('span.rdg-hint__icon');
  private readonly titleEl = h('span.rdg-hint__title');
  private readonly textEl = h('span.rdg-hint__text');
  private paintedRev = -1;
  private marked: HTMLElement[] = [];

  constructor(
    readonly machine: HintMachine,
    private readonly control: (id: ControlId) => HTMLElement | null,
    private readonly keyboard: () => boolean,
  ) {
    this.el = h('button.rdg-hint', { type: 'button', hidden: true, data: { sfx: 'none' }, aria: { live: 'polite' } }, this.iconHost, h('span.rdg-hint__body', this.titleEl, this.textEl), h('span.rdg-hint__ok', 'Verstanden'));
    this.el.addEventListener('click', () => this.machine.dismiss());
  }

  update(dt: number, s: HintSituation): void {
    const m = this.machine;
    m.update(dt, s);
    if (m.rev === this.paintedRev) return;
    this.paintedRev = m.rev;
    for (const el of this.marked) el.classList.remove('is-hinted');
    this.marked = [];
    const cur = m.current;
    this.el.hidden = cur === null;
    if (!cur) return;
    this.el.dataset.anchor = cur.anchor;
    this.iconHost.replaceChildren(icon(cur.icon, 26));
    this.titleEl.textContent = cur.title;
    this.textEl.textContent = this.keyboard() ? cur.keys : cur.text;
    for (const id of cur.controls) {
      const el = this.control(id);
      if (el) {
        el.classList.add('is-hinted');
        this.marked.push(el);
      }
    }
  }

  dispose(): void {
    for (const el of this.marked) el.classList.remove('is-hinted');
    this.marked = [];
  }
}
