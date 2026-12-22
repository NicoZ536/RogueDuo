/** Renders CutsceneController: letterbox, fades, title cards, subtitles, hold-to-skip, 'waiting for the partner'. */
import type { ClassId } from '@/shared/ids';
import type { RunState } from '@/sim/api';
import { h } from '../core/dom';
import { speakerInfo } from '../hud/content';
import type { CutsceneController } from './cutscene';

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

  constructor(
    readonly ctl: CutsceneController,
    /** Tap anywhere while a dialog line of the cutscene is up (the dialog box decides: finish typing / next line). */
    private readonly onDialogTap?: () => void,
  ) {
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
    this.el.addEventListener('pointerdown', () => (this.ctl.dialog ? this.onDialogTap?.() : this.ctl.tap()));
  }

  /** Owns the screen (HUD hidden, input locked). Ambient scenes run beside the fight. */
  get active(): boolean {
    return this.ctl.mode !== 'idle' && !this.ctl.ambient;
  }
  get playing(): boolean {
    return this.ctl.mode === 'playing' && !this.ctl.ambient;
  }

  /** Names behind the speakers 'p1' / 'p2' (normally taken from RunState by sync()). */
  setPlayers(players: RunState['players']): void {
    this.players = players;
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
