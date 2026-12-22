/**
 * Dialog box: speaker name + portrait colour, typewriter text at settings.gameplay.textSpeed, tap to complete /
 * advance ('dialogNext'), optional auto-advance, voice through AudioBus.voice, choices with consequence hints
 * ('vote') showing both players' votes and the soul-die tie-break.
 *
 * DialogController is the DOM-free state machine (unit-tested); DialogBox renders it.
 */
import { choiceOpen, outranked } from '@/data/decisions';
import type { DialogChoice, DialogDef, DialogLine } from '@/data/types';
import type { ClassId } from '@/shared/ids';
import type { PlayerCommand, RunState } from '@/sim/api';
import { h } from '../core/dom';
import { icon } from '../core/icon';
import { classColor, speakerInfo } from '../hud/content';

/** Characters per second at text speed 1. */
export const TYPE_SPEED = 42;
/** Pause after a finished line before auto-advance sends 'dialogNext'. */
export const AUTO_DELAY = 0.9;
/** Seconds the host keeps a vote open (VOTE_TIMEOUT in src/sim/expedition/story.ts) … */
export const VOTE_SECONDS = 40;
/** … and from when on the remaining seconds are shown to someone who has not chosen yet. */
export const VOTE_WARNING = 12;
/** Seconds after which a sent 'dialogNext' may be sent again (partner confirmation, lost message). */
const RESEND_AFTER = 1.2;

export interface DialogDeps {
  find(id: string): DialogDef | undefined;
  send(cmd: PlayerCommand): void;
  voice(id: string | undefined, fallbackSeconds: number): Promise<void>;
  stopVoice(): void;
  textSpeed(): number;
  autoAdvance(): boolean;
  /** Campaign flags (for choices with `requiresFlag`). */
  flags(): readonly string[];
  /** Option that counts per decision (CampaignState.decisions): a branch shows only that one. */
  decisions?(): Readonly<Record<string, string>>;
  /** False while nobody waits for the answer (solo): the host then sets no time limit. Default true. */
  timed?(): boolean;
}

export type DialogMode = 'hidden' | 'line' | 'choice';

/** Estimated reading / speaking time of a line when no voice file exists. */
export function lineSeconds(text: string): number {
  return Math.max(1.6, Math.min(12, text.length / 15 + 0.6));
}

/** Number of answers of a dialog that are open with these campaign flags and decisions. */
export function openChoices(def: DialogDef, flags: readonly string[], decisions?: Readonly<Record<string, string>>): number {
  const has = (f: string): boolean => flags.indexOf(f) >= 0;
  const chosen = (id: string): string | undefined => decisions?.[id];
  let n = 0;
  for (let i = 0; i < (def.choices?.length ?? 0); i++) if (choiceOpen(def, i, has, chosen)) n++;
  return n;
}

export class DialogController {
  mode: DialogMode = 'hidden';
  id = '';
  lineIndex = -1;
  def: DialogDef | undefined;
  line: DialogLine | null = null;
  /** Revealed characters of the current line (float; floor for display). */
  chars = 0;
  /** True once the whole line is visible. */
  complete = false;
  /** 'dialogNext' was sent for the current line and the host has not advanced yet. */
  waiting = false;
  choices: DialogChoice[] = [];
  /** Bumped on every visible change so the view knows when to repaint. */
  rev = 0;

  private voiceDone = true;
  private voiceToken = 0;
  private autoT = 0;
  private sentT = 0;
  /** Seconds the vote is open, set by the owner (it may have started before the choices were shown). */
  voteAge = 0;
  /** Whole seconds left to choose, -1 while there is no hurry (or the vote is cast). */
  hurry = -1;
  private choiceT = 0;
  private voted = false;
  private readonly has = (flag: string): boolean => this.d.flags().indexOf(flag) >= 0;
  private readonly chosen = (id: string): string | undefined => this.d.decisions?.()[id];

  constructor(private readonly d: DialogDeps) {}

  /** Mirror RunState.dialog (call when RunState.rev changed). */
  sync(state: RunState['dialog']): void {
    if (!state) {
      if (this.mode !== 'hidden') this.close();
      return;
    }
    const sameLine = this.mode !== 'hidden' && state.id === this.id && state.line === this.lineIndex;
    const changed = state.id !== this.id || this.mode === 'hidden';
    if (changed) {
      this.id = state.id;
      this.def = this.d.find(state.id);
      this.choices = this.def?.choices ?? [];
    }
    if (state.choosing) {
      // (a branch without lines may follow directly on another choice)
      if (this.mode !== 'choice' || changed) {
        this.mode = 'choice';
        this.lineIndex = state.line;
        this.setLine(state.line, false);
        this.reveal();
        this.choiceT = 0;
        this.voted = false;
        this.hurry = -1;
        this.rev++;
      }
      return;
    }
    if (sameLine && this.mode === 'line') return;
    this.mode = 'line';
    this.lineIndex = state.line;
    this.setLine(state.line, true);
    this.rev++;
  }

  private setLine(index: number, speak: boolean): void {
    const lines = this.def?.lines;
    const line = lines && lines.length > 0 ? (lines[Math.max(0, Math.min(lines.length - 1, index))] as DialogLine) : null;
    this.line = line;
    this.chars = 0;
    this.complete = line === null || line.text.length === 0;
    this.waiting = false;
    this.autoT = 0;
    this.sentT = 0;
    if (!speak) return;
    const token = ++this.voiceToken;
    this.voiceDone = false;
    const text = line ? line.text : '';
    // missing definitions still pace like a short line so both players stay in step
    this.d
      .voice(line?.voice, lineSeconds(text))
      .catch(() => undefined)
      .then(() => {
        if (token === this.voiceToken) this.voiceDone = true;
      });
  }

  private reveal(): void {
    if (this.line) this.chars = this.line.text.length;
    this.complete = true;
  }

  /** Typewriter + auto-advance. */
  update(dt: number): void {
    if (this.mode === 'choice') {
      this.updateChoice(dt);
      return;
    }
    if (this.mode !== 'line') return;
    const line = this.line;
    if (!this.complete && line) {
      const before = Math.floor(this.chars);
      this.chars += dt * TYPE_SPEED * Math.max(0.25, this.d.textSpeed());
      if (this.chars >= line.text.length) this.reveal();
      if (Math.floor(this.chars) !== before || this.complete) this.rev++;
      return;
    }
    if (this.waiting) {
      this.sentT += dt;
      return;
    }
    if (this.d.autoAdvance() && this.voiceDone) {
      this.autoT += dt;
      if (this.autoT >= AUTO_DELAY) this.next();
    }
  }

  /** Tap on the box: finish the typewriter first, then ask the host for the next line. */
  tap(): void {
    if (this.mode === 'choice') {
      const sole = this.sole;
      if (sole >= 0) this.choose(sole);
      return;
    }
    if (this.mode !== 'line') return;
    if (!this.complete) {
      this.reveal();
      this.rev++;
      return;
    }
    if (this.waiting && this.sentT < RESEND_AFTER) return;
    this.next();
  }

  private next(): void {
    this.waiting = true;
    this.sentT = 0;
    this.autoT = 0;
    this.d.stopVoice();
    this.d.send({ c: 'dialogNext' });
    this.rev++;
  }

  private unlocked(c: DialogChoice): boolean {
    return !c.requiresFlag || this.d.flags().indexOf(c.requiresFlag) >= 0;
  }

  /**
   * Is the choice available (its `requiresFlag` is set in the campaign)? The host has the last word: if our copy
   * of the campaign knows no open answer at all, every shown one may be tried.
   */
  available(index: number): boolean {
    const c = this.choices[index];
    if (!c) return false;
    if (this.unlocked(c)) return true;
    for (let i = 0; i < this.choices.length; i++) if (this.shown(i) && this.unlocked(this.choices[i] as DialogChoice)) return false;
    return true;
  }

  /**
   * Index of the only open answer, -1 when there is something to decide. A single open answer is a branch the
   * story takes by itself (the flags decide): it is shown as a line and confirmed after reading time.
   */
  get sole(): number {
    let found = -1;
    for (let i = 0; i < this.choices.length; i++) {
      if (!this.shown(i) || !this.available(i)) continue;
      if (found >= 0) return -1;
      found = i;
    }
    return found;
  }

  private updateChoice(dt: number): void {
    if (this.voted) return;
    this.choiceT += dt;
    const sole = this.sole;
    if (sole >= 0) {
      if (this.choiceT >= lineSeconds((this.choices[sole] as DialogChoice).text)) this.choose(sole);
      return;
    }
    // alone there is no limit, and it starts anew when the partner is back
    if (this.d.timed?.() === false) this.choiceT = 0;
    const left = Math.ceil(VOTE_SECONDS - Math.max(this.voteAge, this.choiceT));
    const hurry = left <= VOTE_WARNING && this.d.timed?.() !== false ? Math.max(0, left) : -1;
    if (hurry !== this.hurry) {
      this.hurry = hurry;
      this.rev++;
    }
  }

  /**
   * Is the choice shown at all (its `notFlag` is not set, and no other choice stands for the option that counts)?
   * Hidden choices keep their index.
   */
  shown(index: number): boolean {
    const c = this.choices[index];
    if (!c) return false;
    if (c.notFlag && this.has(c.notFlag)) return false;
    return !this.def || !outranked(this.def, index, this.has, this.chosen);
  }

  choose(index: number): void {
    if (this.mode !== 'choice' || !this.shown(index) || !this.available(index)) return;
    this.voted = true;
    if (this.hurry >= 0) {
      this.hurry = -1;
      this.rev++;
    }
    this.d.send({ c: 'vote', choice: index });
  }

  close(): void {
    this.mode = 'hidden';
    this.id = '';
    this.lineIndex = -1;
    this.line = null;
    this.def = undefined;
    this.choices = [];
    this.waiting = false;
    this.voiceToken++;
    this.d.stopVoice();
    this.rev++;
  }
}

interface ChoiceView {
  el: HTMLButtonElement;
  votes: [HTMLElement, HTMLElement];
}

export class DialogBox {
  readonly el: HTMLElement;
  private readonly portrait = h('div.rdg-dialog__portrait');
  private readonly nameEl = h('div.rdg-dialog__name');
  private readonly shown = h('span');
  private readonly rest = h('span.rdg-dialog__rest');
  private readonly moreEl = h('div.rdg-dialog__more');
  private readonly box: HTMLElement;
  private readonly choicesEl = h('div.rdg-dialog__choices', { hidden: true });
  private readonly dieEl = h('div.rdg-dialog__die', { hidden: true });
  private readonly hurryEl = h('div.rdg-dialog__hurry', { hidden: true, role: 'status' });
  private choiceViews: ChoiceView[] = [];
  private paintedRev = -1;
  private paintedLine: DialogLine | null = null;
  private paintedMode: DialogMode = 'hidden';
  private paintedId = '';
  private voteKey = '';
  private players: RunState['players'] = [];
  private run: RunState | null = null;

  constructor(readonly ctl: DialogController) {
    this.box = h(
      'div.rdg-dialog__box',
      { role: 'button', tabindex: -1, data: { sfx: 'none' }, aria: { label: 'Dialog fortsetzen' } },
      this.portrait,
      h('div.rdg-dialog__body', this.nameEl, h('p.rdg-dialog__text', this.shown, this.rest)),
      this.moreEl,
    );
    this.box.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.ctl.tap();
    });
    this.el = h('div.rdg-dialog', { hidden: true }, this.dieEl, this.hurryEl, this.choicesEl, this.box);
  }

  get visible(): boolean {
    return this.ctl.mode !== 'hidden';
  }

  /** Slow path: RunState changed. `state`: what to show (a cutscene may present its own lines or hold a vote back). */
  sync(run: RunState, state: RunState['dialog'] = run.dialog): void {
    this.players = run.players;
    this.run = run;
    this.ctl.sync(state);
    // the choice rows are built on the next paint; votes for rows that already exist are patched right away
    if (this.ctl.mode === 'choice' && this.paintedMode === 'choice') this.paintVotes(run);
  }

  /** Per frame while visible: typewriter. Only writes when the controller's rev moved. */
  update(dt: number): void {
    const c = this.ctl;
    if (c.mode !== 'hidden') c.update(dt);
    if (c.rev === this.paintedRev) return;
    this.paintedRev = c.rev;
    this.paint();
  }

  private paint(): void {
    const c = this.ctl;
    this.hurryEl.hidden = c.hurry < 0;
    if (c.hurry >= 0) this.hurryEl.textContent = `Entscheidet euch – noch ${c.hurry} s`;
    if (c.mode !== this.paintedMode || (c.mode === 'choice' && c.id !== this.paintedId)) {
      this.el.hidden = c.mode === 'hidden';
      this.choicesEl.hidden = c.mode !== 'choice';
      this.el.classList.toggle('is-choice', c.mode === 'choice');
      if (c.mode === 'choice') {
        this.buildChoices();
        this.voteKey = '';
        if (this.run) this.paintVotes(this.run);
      } else {
        this.dieEl.hidden = true;
        this.hurryEl.hidden = true;
        this.voteKey = '';
      }
      this.paintedMode = c.mode;
      this.paintedId = c.id;
    }
    if (c.mode === 'hidden') {
      this.paintedLine = null;
      return;
    }
    const line = c.line;
    if (line !== this.paintedLine) {
      this.paintedLine = line;
      const info = speakerInfo(line ? line.speaker : 'narrator', this.players as ({ name: string; classId: ClassId } | null)[]);
      this.el.style.setProperty('--rdg-speaker', info.color);
      this.el.classList.toggle('is-narrator', info.narrator);
      this.nameEl.textContent = info.name;
      this.portrait.replaceChildren(icon(info.icon, 20));
      this.el.dataset.emotion = line?.emotion ?? 'neutral';
    }
    const text = line ? line.text : '…';
    const n = c.complete ? text.length : Math.floor(c.chars);
    this.shown.textContent = text.slice(0, n);
    this.rest.textContent = text.slice(n);
    this.moreEl.classList.toggle('is-on', c.mode === 'line' && c.complete && !c.waiting);
    this.moreEl.classList.toggle('is-waiting', c.waiting);
  }

  private buildChoices(): void {
    const c = this.ctl;
    this.choiceViews = [];
    this.choicesEl.replaceChildren();
    const sole = c.sole;
    this.el.classList.toggle('is-branch', sole >= 0);
    c.choices.forEach((choice, i) => {
      const ok = c.available(i);
      const v0 = h('i.rdg-vote');
      const v1 = h('i.rdg-vote');
      const el = h(
        'button.rdg-choice',
        { type: 'button', disabled: !ok, data: { sfx: 'ui_confirm' } },
        h('span.rdg-choice__index', h('b', String(i + 1))),
        h('span.rdg-choice__body', h('span.rdg-choice__text', choice.text), choice.consequence ? h('span.rdg-choice__hint', choice.consequence) : null, ok ? null : h('span.rdg-choice__hint', icon('lock', 12), 'Nicht verfügbar')),
        h('span.rdg-choice__votes', v0, v1),
      );
      el.addEventListener('click', () => c.choose(i));
      // a branch shows only the way it takes, never what could have been
      el.hidden = !c.shown(i) || (sole >= 0 && sole !== i);
      this.choicesEl.appendChild(el);
      this.choiceViews.push({ el, votes: [v0, v1] });
    });
  }

  private paintVotes(run: RunState): void {
    const result = run.voteResult ?? null;
    const key = `${run.votes[0]}|${run.votes[1]}|${result ? `${result.choice}${result.tie}` : ''}|${run.players[0]?.classId ?? ''}|${run.players[1]?.classId ?? ''}`;
    if (key === this.voteKey) return;
    this.voteKey = key;
    for (let i = 0; i < this.choiceViews.length; i++) {
      const v = this.choiceViews[i] as ChoiceView;
      for (let p = 0; p < 2; p++) {
        const pip = v.votes[p] as HTMLElement;
        const info = run.players[p];
        // alone there is nothing to compare
        pip.hidden = !info || !run.players[1 - p];
        pip.style.setProperty('--rdh-class', classColor(info?.classId));
        pip.classList.toggle('is-on', run.votes[p] === i);
      }
      v.el.classList.toggle('is-picked', result !== null && result.choice === i);
      v.el.classList.toggle('is-lost', result !== null && result.choice !== i);
    }
    const tie = result !== null && result.tie;
    this.dieEl.hidden = !tie;
    if (tie) this.dieEl.replaceChildren(icon('dice:soul', 20), h('span', 'Uneinigkeit – der Seelenwürfel hat entschieden.'));
  }
}
