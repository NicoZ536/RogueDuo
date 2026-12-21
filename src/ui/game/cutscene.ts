/**
 * Cutscene player: executes the steps of a CutsceneDef in order (letterbox, camera moves, title cards, lines,
 * fades, shake, waits, music / sfx, environment changes), offers a hold-to-skip button and ALWAYS reports
 * `{ c: 'cutsceneDone', id }` exactly once per started cutscene — also when the definition is unknown, when the
 * player skips and when the host ends the cutscene early.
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
}

export type CutsceneMode = 'idle' | 'playing' | 'waiting';
export type FadeTarget = 'black' | 'white' | 'clear';

interface Subtitle {
  speaker: string;
  text: string;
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
  /** 0..1 progress of the held skip button. */
  skipProgress = 0;
  skippable = false;
  /** Bumped on every visible change. */
  rev = 0;

  /** Remaining seconds of the blocking step. */
  private wait = 0;
  /** Lines of an inlined dialog step still to show. */
  private queue: Subtitle[] = [];
  private queueVoices: (string | undefined)[] = [];
  private lineOpen = false;
  private skipHeld = false;
  /** Id for which 'cutsceneDone' was already sent while RunState still shows it. */
  private doneId = '';

  constructor(private readonly d: CutsceneDeps) {}

  /** Mirror RunState.cutscene (call when RunState.rev changed). */
  sync(id: string | null): void {
    if (id === null || id === '') {
      // the host ended it (partner skipped / everyone done)
      if (this.mode === 'playing') this.finish();
      if (this.mode !== 'idle') {
        this.mode = 'idle';
        this.rev++;
      }
      this.doneId = '';
      return;
    }
    if (this.mode !== 'idle' && id === this.id) return;
    if (id === this.doneId) return;
    if (this.mode === 'playing') this.finish();
    this.start(id);
  }

  /** Start from a `cutscene` SimEvent (same effect as sync, for hosts that announce before RunState changes). */
  start(id: string): void {
    if (this.mode === 'playing' && id === this.id) return;
    if (this.mode === 'playing') this.finish();
    this.id = id;
    this.def = this.d.find(id);
    this.mode = 'playing';
    this.step = -1;
    this.wait = 0;
    this.queue = [];
    this.queueVoices = [];
    this.lineOpen = false;
    this.letterbox = false;
    this.fade = 'clear';
    this.fadeDur = 0;
    this.title = null;
    this.line = null;
    this.skipProgress = 0;
    this.skipHeld = false;
    this.skippable = this.def ? this.def.skippable : false;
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
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait > 0) return;
    }
    this.advance();
  }

  /** Tap on the screen: finish the current spoken line early. */
  tap(): void {
    if (this.mode !== 'playing' || !this.lineOpen) return;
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

  /** Skip now (hold completed / keyboard). */
  skip(): void {
    if (this.mode !== 'playing' || !this.skippable) return;
    this.d.send({ c: 'skipCutscene' });
    this.finish();
  }

  private resolve(at: { x: number; y: number } | { tag: string }): { x: number; y: number } | null {
    if ('tag' in at) return this.d.tag(at.tag);
    return at;
  }

  private say(speaker: string, text: string, voice: string | undefined, dur: number | undefined): void {
    this.title = null;
    this.line = { speaker, text };
    this.lineOpen = true;
    this.wait = dur !== undefined && dur > 0 ? dur : lineSeconds(text);
    this.d.voice(voice, this.wait);
    this.rev++;
  }

  /** Run steps until one blocks or the cutscene ends. */
  private advance(): void {
    const def = this.def;
    if (!def) return;
    // guard against definitions made only of instant steps looping forever is unnecessary: steps are finite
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
      if (this.queue.length > 0) {
        const next = this.queue.shift() as Subtitle;
        this.say(next.speaker, next.text, this.queueVoices.shift(), undefined);
        return;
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
        this.letterbox = s.on;
        this.rev++;
        return false;
      case 'camera': {
        const p = this.resolve(s.to);
        if (p) this.d.cameraMove(p.x, p.y, s.zoom ?? 1, Math.max(0, s.dur), s.ease);
        this.wait = Math.max(0, s.dur);
        return this.wait > 0;
      }
      case 'dialog': {
        const dlg = this.d.findDialog(s.id);
        if (!dlg || dlg.lines.length === 0) return false;
        for (const l of dlg.lines) {
          this.queue.push({ speaker: l.speaker, text: l.text });
          this.queueVoices.push(l.voice);
        }
        const first = this.queue.shift() as Subtitle;
        this.say(first.speaker, first.text, this.queueVoices.shift(), undefined);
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
        this.fade = s.to;
        this.fadeDur = Math.max(0, s.dur);
        this.wait = this.fadeDur;
        this.rev++;
        return this.wait > 0;
      case 'wait':
        this.wait = Math.max(0, s.dur);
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

  /** Clean up and report. Safe to call once per started cutscene only (guarded by mode). */
  private finish(): void {
    if (this.mode !== 'playing') return;
    const id = this.id;
    this.mode = 'waiting';
    this.letterbox = false;
    this.fade = 'clear';
    this.fadeDur = 0.4;
    this.title = null;
    this.line = null;
    this.lineOpen = false;
    this.queue = [];
    this.queueVoices = [];
    this.wait = 0;
    this.skipHeld = false;
    this.skipProgress = 0;
    this.doneId = id;
    this.d.stopVoice();
    this.d.cameraRelease(0.6);
    this.d.send({ c: 'cutsceneDone', id });
    this.rev++;
  }

  /** Screen is going away: finish whatever is running (still reports). */
  dispose(): void {
    if (this.mode === 'playing') this.finish();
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
      h('i.rdg-cut__skipring'),
      h('span', 'Halten zum Überspringen'),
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

  get active(): boolean {
    return this.ctl.mode !== 'idle';
  }
  get playing(): boolean {
    return this.ctl.mode === 'playing';
  }

  /** Slow path: RunState changed. */
  sync(run: RunState): void {
    this.players = run.players;
    this.ctl.sync(run.cutscene);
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
    this.waitEl.hidden = c.mode !== 'waiting';
  }
}
