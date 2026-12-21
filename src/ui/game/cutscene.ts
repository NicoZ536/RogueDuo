/**
 * Cutscene player: executes the steps of a CutsceneDef in order (letterbox, camera moves, title cards, lines,
 * dialogs, fades, shake, waits, music / sfx, environment changes), offers a hold-to-skip button and ALWAYS reports
 * `{ c: 'cutsceneDone', id }` exactly once per started cutscene — also when the definition is unknown, when the
 * player skips and when the host ends the cutscene early.
 *
 * Dialog steps and decisions
 * --------------------------
 * The lines of a 'dialog' step are shown by the dialog box (`dialog` below is what it should display). Decisions
 * belong to the host: it only opens a vote once every player has reported the cutscene as done, then presents
 * ALL decisions of the cutscene one after another as RunState.dialog (src/sim/expedition/story.ts). So a
 * cutscene is cut at its decisions:
 *
 *   playing ──(dialog with open choices)──► deciding: reported as done, the dialog box shows RunState.dialog
 *   deciding ──(host is through with the vote and its follow-up dialogs)──► playing: the remaining steps
 *   playing ──(the host already waits with the next decision)──► the steps in between run compressed and with a
 *                                                                time limit, so the vote never runs out unseen
 *
 * A skipped cutscene drops its remaining steps, never its decisions: the host still presents them.
 *
 * CutsceneController is the DOM-free state machine (unit-tested); CutscenePlayer renders it.
 */
import type { CutsceneDef, CutsceneStep, DialogDef } from '@/data/types';
import type { ClassId } from '@/shared/ids';
import type { PlayerCommand, RunState, SimEvent } from '@/sim/api';
import { h } from '../core/dom';
import { speakerInfo } from '../hud/content';
import { lineSeconds } from './dialog';

/** Seconds the skip button must be held. */
export const SKIP_HOLD = 0.9;
/**
 * Longest time the steps before a decision may take while the host's vote is already open (it closes after 40 s):
 * a real decision leaves the players at least half of it, a branch with a single open answer may use more.
 */
export const HOLD_LIMIT = 18;
export const HOLD_LIMIT_BRANCH = 32;
/** Camera moves, waits and fades run this much shorter while the host waits. */
const HOLD_PACE = 0.6;

export interface CutsceneDeps {
  find(id: string): CutsceneDef | undefined;
  findDialog(id: string): DialogDef | undefined;
  send(cmd: PlayerCommand): void;
  cameraMove(x: number, y: number, zoom: number, dur: number, ease?: 'linear' | 'inout' | 'out'): void;
  cameraRelease(dur: number): void;
  cameraShake(amount: number, dur: number): void;
  /** Resolve a named point ('boss', 'center', 'p1' …) of the current room; null when unknown. */
  tag(name: string): { x: number; y: number } | null;
  music(id: string): void;
  sfx(id: string): void;
  voice(id: string | undefined, fallbackSeconds: number): void;
  stopVoice(): void;
  /** Forward an environment / vfx event to the renderer. */
  world(e: SimEvent): void;
  /** How many answers of a dialog are open with the current campaign flags (missing = all of them). */
  openChoices?(def: DialogDef): number;
}

export type CutsceneMode = 'idle' | 'playing' | 'deciding' | 'waiting';
export type FadeTarget = 'black' | 'white' | 'clear';

interface Subtitle {
  speaker: string;
  text: string;
}

/** A later decision of this cutscene the host already waits with. */
interface Hold {
  id: string;
  step: number;
  /** Remaining seconds until the decision is shown no matter what. */
  left: number;
}

export class CutsceneController {
  mode: CutsceneMode = 'idle';
  id = '';
  def: CutsceneDef | undefined;
  /** Index of the step currently executing. */
  step = -1;
  letterbox = false;
  fade: FadeTarget = 'clear';
  fadeDur = 0;
  title: { text: string; sub: string } | null = null;
  line: Subtitle | null = null;
  /** Line of a dialog step the dialog box should show (same shape as RunState.dialog); null = none. */
  dialog: { id: string; line: number; choosing: boolean } | null = null;
  /** 0..1 progress of the held skip button. */
  skipProgress = 0;
  skippable = false;
  /** Runs beside the fight (boss phase flavour): no input lock, no camera, nothing is reported. */
  ambient = false;
  /** The host has moved on; what still plays is presentation only. */
  detached = false;
  /** Bumped on every visible change. */
  rev = 0;

  /** Remaining seconds of the blocking step. */
  private wait = 0;
  private lineOpen = false;
  private skipHeld = false;
  /** 'cutsceneDone' was sent for the running cutscene. */
  private reported = false;
  private dlg: DialogDef | null = null;
  /** Id of the decision being taken. */
  private decision = '';
  private hold: Hold | null = null;
  /** Id for which 'cutsceneDone' was already sent while RunState still shows it. */
  private doneId = '';

  constructor(private readonly d: CutsceneDeps) {}

  /**
   * Mirror RunState (call when RunState.rev changed): the running cutscene, the dialog the host presents and
   * whether the fight is on again (then nothing may cover the screen any longer).
   */
  sync(id: string | null, dialogId: string | null = null, fighting = false): void {
    if (id !== null && id !== '') {
      if (this.mode !== 'idle' && !this.ambient && !this.detached && id === this.id) return;
      if (id === this.doneId) return;
      this.finish();
      this.start(id);
      return;
    }
    this.doneId = '';
    if (this.mode === 'idle' || this.ambient) return;
    if (this.mode === 'waiting') {
      this.mode = 'idle';
      this.rev++;
      return;
    }
    if (!this.reported) {
      // the host ended it (time limit); a decision it presents now is shown in place
      const at = this.decisionStep(dialogId, this.step);
      if (at < 0) {
        this.finish();
        this.mode = 'idle';
        this.rev++;
        return;
      }
      this.report();
      this.detached = true;
      this.jump(at);
      return;
    }
    this.detached = true;
    if (fighting) {
      this.finish();
      return;
    }
    if (this.mode === 'deciding') {
      if (dialogId === null) this.resume();
      else if (dialogId !== this.decision) {
        const at = this.decisionStep(dialogId, this.step + 1);
        // otherwise it is a follow-up of the decision just taken: the dialog box shows it
        if (at >= 0) {
          this.setHold(dialogId, at);
          this.resume();
        }
      }
      return;
    }
    if (this.hold) {
      if (dialogId === this.hold.id) return;
      // the vote is over without us
      if (dialogId === null) this.hold = null;
      else this.jump(this.hold.step);
      return;
    }
    if (dialogId === null) return;
    const at = this.decisionStep(dialogId, this.step + 1);
    if (at >= 0) this.setHold(dialogId, at);
    else this.finish();
  }

  /** Start a cutscene (normally through sync()). */
  start(id: string, ambient = false): void {
    if (this.mode === 'playing' && id === this.id) return;
    this.finish();
    this.id = id;
    this.def = this.d.find(id);
    this.mode = 'playing';
    this.ambient = ambient;
    this.detached = false;
    this.reported = false;
    this.step = -1;
    this.reset();
    this.letterbox = false;
    this.fade = 'clear';
    this.fadeDur = 0;
    this.hold = null;
    this.decision = '';
    this.skippable = !ambient && this.def ? this.def.skippable : false;
    this.doneId = '';
    this.rev++;
    if (!this.def) {
      // unknown id (content mismatch): never leave the session hanging
      console.warn(`[cutscene] unknown cutscene "${id}" – reporting it as done`);
      this.finish();
      return;
    }
    this.advance();
  }

  update(dt: number): void {
    if (this.mode !== 'playing') return;
    if (this.skipHeld && this.skippable) {
      this.skipProgress = Math.min(1, this.skipProgress + dt / SKIP_HOLD);
      this.rev++;
      if (this.skipProgress >= 1) {
        this.skip();
        return;
      }
    }
    if (this.hold) {
      this.hold.left -= dt;
      if (this.hold.left <= 0) {
        this.jump(this.hold.step);
        return;
      }
    }
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait > 0) return;
    }
    this.advance();
  }

  /** Tap on the screen: finish the current spoken line early. */
  tap(): void {
    if (this.mode !== 'playing' || !this.lineOpen || this.ambient) return;
    this.wait = 0;
    this.advance();
  }

  /** The dialog box asks for the next line of the dialog step on screen. */
  dialogNext(): void {
    if (this.mode !== 'playing' || !this.dlg) return;
    this.wait = 0;
    this.advance();
  }

  holdSkip(on: boolean): void {
    if (this.mode !== 'playing' || !this.skippable) return;
    this.skipHeld = on;
    if (!on && this.skipProgress > 0) {
      this.skipProgress = 0;
      this.rev++;
    }
  }

  /** Skip now (hold completed / keyboard). Decisions are never skipped. */
  skip(): void {
    if (this.mode !== 'playing' || !this.skippable) return;
    if (this.hold) {
      this.jump(this.hold.step);
      return;
    }
    if (!this.reported) this.d.send({ c: 'skipCutscene' });
    this.finish();
  }

  private open(def: DialogDef): number {
    if (!def.choices || def.choices.length === 0) return 0;
    return this.d.openChoices ? this.d.openChoices(def) : def.choices.length;
  }

  /** Index (>= from) of the dialog step with choices that has this id; -1 = none. */
  private decisionStep(id: string | null, from: number): number {
    const def = this.def;
    if (!def || id === null) return -1;
    for (let i = Math.max(0, from); i < def.steps.length; i++) {
      const s = def.steps[i] as CutsceneStep;
      if (s.t === 'dialog' && s.id === id) return (this.d.findDialog(id)?.choices?.length ?? 0) > 0 ? i : -1;
    }
    return -1;
  }

  private setHold(id: string, step: number): void {
    const def = this.d.findDialog(id);
    this.hold = { id, step, left: def && this.open(def) === 1 ? HOLD_LIMIT_BRANCH : HOLD_LIMIT };
  }

  private resolve(at: { x: number; y: number } | { tag: string }): { x: number; y: number } | null {
    if ('tag' in at) return this.d.tag(at.tag);
    return at;
  }

  private pace(seconds: number): number {
    return Math.max(0, seconds) * (this.hold ? HOLD_PACE : 1);
  }

  private say(speaker: string, text: string, voice: string | undefined, dur: number | undefined): void {
    this.line = { speaker, text };
    this.lineOpen = true;
    this.wait = dur !== undefined && dur > 0 ? dur : lineSeconds(text);
    this.d.voice(voice, this.wait);
    this.rev++;
  }

  /** The dialog box types and voices the line; it moves on by itself after the usual reading time. */
  private sayDialog(def: DialogDef, line: number): void {
    this.dlg = def;
    this.dialog = { id: def.id, line, choosing: false };
    this.wait = lineSeconds((def.lines[line] as DialogDef['lines'][number]).text);
    this.rev++;
  }

  /** Lines of a dialog step are through: hand over when it is a decision. Returns true when it blocks. */
  private decide(def: DialogDef): boolean {
    if (!def.choices || def.choices.length === 0) return false;
    if (this.reported) {
      if (this.hold?.id !== def.id) return false; // the host had nothing to decide here
    } else {
      if (this.ambient || this.open(def) === 0) return false;
      this.report();
    }
    this.hold = null;
    this.decision = def.id;
    this.mode = 'deciding';
    this.wait = 0;
    this.rev++;
    return true;
  }

  /** Go straight to a decision step. */
  private jump(step: number): void {
    const s = this.def?.steps[step];
    this.reset();
    this.step = step;
    this.hold = null;
    this.decision = s && s.t === 'dialog' ? s.id : '';
    this.mode = 'deciding';
    this.fade = 'clear';
    this.fadeDur = 0.4;
    this.d.stopVoice();
    this.rev++;
  }

  private resume(): void {
    this.mode = 'playing';
    this.decision = '';
    this.reset();
    this.rev++;
    this.advance();
  }

  /** Nothing said, nothing waited for. */
  private reset(): void {
    this.title = null;
    this.line = null;
    this.lineOpen = false;
    this.dlg = null;
    this.dialog = null;
    this.wait = 0;
    this.skipHeld = false;
    this.skipProgress = 0;
  }

  /** Run steps until one blocks or the cutscene ends. */
  private advance(): void {
    const def = this.def;
    if (!def) return;
    for (;;) {
      if (this.lineOpen) {
        this.lineOpen = false;
        this.line = null;
        this.d.stopVoice();
        this.rev++;
      }
      if (this.title) {
        this.title = null;
        this.rev++;
      }
      const dlg = this.dlg;
      if (dlg) {
        const next = (this.dialog?.line ?? 0) + 1;
        if (next < dlg.lines.length) {
          this.sayDialog(dlg, next);
          return;
        }
        this.dlg = null;
        // while the others still watch, the last line stays readable
        if (this.decide(dlg)) return;
        this.dialog = null;
        this.rev++;
      }
      this.step++;
      if (this.step >= def.steps.length) {
        this.finish();
        return;
      }
      if (this.run(def.steps[this.step] as CutsceneStep)) return;
    }
  }

  /** Execute one step. Returns true when it blocks (this.wait set). */
  private run(s: CutsceneStep): boolean {
    switch (s.t) {
      case 'letterbox':
        if (this.ambient) return false;
        this.letterbox = s.on;
        this.rev++;
        return false;
      case 'camera': {
        if (this.ambient) return false;
        const p = this.resolve(s.to);
        const dur = this.pace(s.dur);
        if (p) this.d.cameraMove(p.x, p.y, s.zoom ?? 1, dur, s.ease);
        this.wait = dur;
        return dur > 0;
      }
      case 'dialog': {
        const dlg = this.d.findDialog(s.id);
        if (!dlg || this.ambient) return false;
        if (dlg.lines.length === 0) return this.decide(dlg);
        this.sayDialog(dlg, 0);
        return true;
      }
      case 'line':
        this.say(s.speaker, s.text, s.voice, s.dur);
        return true;
      case 'title':
        this.title = { text: s.text, sub: s.sub ?? '' };
        this.wait = Math.max(0.5, s.dur);
        this.rev++;
        return true;
      case 'vfx': {
        const p = this.resolve(s.at);
        if (p) this.d.world({ t: 'vfx', fx: s.fx, x: p.x, y: p.y, scale: s.scale });
        return false;
      }
      case 'shake':
        this.d.cameraShake(s.amount, s.dur);
        return false;
      case 'fade':
        if (this.ambient) return false;
        this.fade = s.to;
        this.fadeDur = this.pace(s.dur);
        this.wait = this.fadeDur;
        this.rev++;
        return this.wait > 0;
      case 'wait':
        this.wait = this.pace(s.dur);
        return this.wait > 0;
      case 'music':
        this.d.music(s.id);
        return false;
      case 'sfx':
        this.d.sfx(s.id);
        return false;
      case 'env':
        this.d.world({ t: 'env', change: s.change });
        return false;
      case 'anim':
        // staged character animations are driven by the simulation; nothing to do on the presentation side
        return false;
      default:
        return false;
    }
  }

  private report(): void {
    this.reported = true;
    this.d.send({ c: 'cutsceneDone', id: this.id });
  }

  /** End whatever runs: clean up, report if that has not happened yet. No-op when nothing is running. */
  finish(): void {
    if (this.mode !== 'playing' && this.mode !== 'deciding') return;
    const { ambient, reported } = this;
    this.reset();
    this.letterbox = false;
    this.fade = 'clear';
    this.fadeDur = 0.4;
    this.hold = null;
    this.decision = '';
    this.ambient = false;
    // RunState still shows the id until every player is done
    this.mode = ambient || this.detached ? 'idle' : 'waiting';
    this.d.stopVoice();
    if (!ambient) {
      this.d.cameraRelease(0.6);
      if (!this.detached) this.doneId = this.id;
      if (!reported) this.report();
    }
    this.rev++;
  }

  /** Screen is going away: finish whatever is running (still reports). */
  dispose(): void {
    this.finish();
    this.mode = 'idle';
  }
}

export class CutscenePlayer {
  readonly el: HTMLElement;
  private readonly fadeEl = h('div.rdg-cut__fade');
  private readonly titleEl = h('div.rdg-cut__title', { hidden: true });
  private readonly titleText = h('h2.rdg-cut__titletext');
  private readonly titleSub = h('p.rdg-cut__titlesub');
  private readonly lineEl = h('div.rdg-cut__line', { hidden: true });
  private readonly speakerEl = h('span.rdg-cut__speaker');
  private readonly textEl = h('span.rdg-cut__text');
  private readonly skipEl: HTMLElement;
  private readonly waitEl = h('div.rdg-cut__wait', { hidden: true }, 'Warte auf Partner …');
  private paintedRev = -1;
  private players: RunState['players'] = [];
  private fadeKey = '';
  private skipQ = -1;

  constructor(readonly ctl: CutsceneController) {
    this.titleEl.append(h('i.rdg-cut__rule'), this.titleText, this.titleSub, h('i.rdg-cut__rule'));
    this.lineEl.append(this.speakerEl, this.textEl);
    this.skipEl = h(
      'button.rdg-cut__skip',
      { type: 'button', hidden: true, data: { sfx: 'none' }, aria: { label: 'Zwischensequenz überspringen (halten)' } },
      h('span', 'Überspringen'),
      h('i.rdg-cut__skipring'),
    );
    const hold = (on: boolean) => (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      this.ctl.holdSkip(on);
    };
    this.skipEl.addEventListener('pointerdown', hold(true));
    this.skipEl.addEventListener('pointerup', hold(false));
    this.skipEl.addEventListener('pointercancel', hold(false));
    this.skipEl.addEventListener('pointerleave', hold(false));
    this.skipEl.addEventListener('contextmenu', (e) => e.preventDefault());
    this.el = h('div.rdg-cut', { hidden: true }, this.fadeEl, h('div.rdg-cut__bar.rdg-cut__bar--top'), h('div.rdg-cut__bar.rdg-cut__bar--bottom'), this.titleEl, this.lineEl, this.skipEl, this.waitEl);
    this.el.addEventListener('pointerdown', () => this.ctl.tap());
  }

  /** Owns the screen (HUD hidden, input locked). Ambient scenes run beside the fight. */
  get active(): boolean {
    return this.ctl.mode !== 'idle' && !this.ctl.ambient;
  }
  get playing(): boolean {
    return this.ctl.mode === 'playing' && !this.ctl.ambient;
  }

  /** Slow path: RunState changed. */
  sync(run: RunState): void {
    this.players = run.players;
    this.ctl.sync(run.cutscene, run.dialog ? run.dialog.id : null, run.phase === 'combat');
  }

  /** What the dialog box should show: lines of a running cutscene, otherwise the host's dialog. */
  dialogOf(run: RunState): RunState['dialog'] {
    const c = this.ctl;
    if (!this.active) return run.dialog;
    if (c.mode === 'playing') return c.dialog;
    return run.dialog ?? c.dialog;
  }

  /** Per frame; only writes when the controller's rev moved. */
  update(dt: number): void {
    const c = this.ctl;
    if (c.mode === 'playing') c.update(dt);
    if (c.rev === this.paintedRev) return;
    this.paintedRev = c.rev;
    this.paint();
  }

  private paint(): void {
    const c = this.ctl;
    this.el.hidden = c.mode === 'idle';
    this.el.classList.toggle('is-letterbox', c.letterbox);
    this.el.classList.toggle('is-ambient', c.ambient);
    const fadeKey = `${c.fade}|${c.fadeDur}`;
    if (fadeKey !== this.fadeKey) {
      this.fadeKey = fadeKey;
      this.fadeEl.style.transitionDuration = `${Math.round(c.fadeDur * 1000)}ms`;
      this.fadeEl.dataset.to = c.fade;
    }
    const title = c.title;
    this.titleEl.hidden = title === null;
    if (title) {
      this.titleText.textContent = title.text;
      this.titleSub.textContent = title.sub;
      this.titleSub.hidden = title.sub === '';
    }
    const line = c.line;
    this.lineEl.hidden = line === null;
    if (line) {
      const info = speakerInfo(line.speaker, this.players as ({ name: string; classId: ClassId } | null)[]);
      this.speakerEl.textContent = info.name;
      this.speakerEl.hidden = info.narrator || info.name === '';
      this.lineEl.classList.toggle('is-narrator', info.narrator);
      this.lineEl.style.setProperty('--rdg-speaker', info.color);
      this.textEl.textContent = line.text;
    }
    this.skipEl.hidden = !(c.mode === 'playing' && c.skippable);
    const q = Math.round(c.skipProgress * 50);
    if (q !== this.skipQ) {
      this.skipQ = q;
      this.skipEl.style.setProperty('--skip', String(q / 50));
      this.skipEl.classList.toggle('is-held', q > 0);
    }
    this.waitEl.hidden = !(c.mode === 'waiting' || (c.mode === 'deciding' && !c.detached));
  }
}
