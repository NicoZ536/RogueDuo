/** Boot (loading) and title ("Tippen, um zu beginnen") screens. */
import type { AppContext } from '@/app/api';
import { fullscreenSupported, lockLandscape, requestFullscreen } from '@/pwa/display';
import { isStandalone } from '@/pwa/install';
import { progressBar } from '../core/components';
import { h } from '../core/dom';
import { emblemEl } from '../core/emblem';
import { Screen } from '../core/view';
import { hasJoinLink, takeJoinLink } from './joinLink';

function hero(size: number): HTMLElement {
  return h(
    'div.rd-hero',
    h('div.rd-hero__emblem', emblemEl({ size, animated: true, title: 'Eclipse-Emblem' })),
    h('div.rd-hero__lockup', h('div.rd-hero__title', 'Rogue Duo'), h('div.rd-hero__sub', h('span', 'Eclipse'))),
  );
}

function embers(count: number): HTMLElement {
  const el = h('div.rd-embers', { aria: { hidden: true } });
  for (let i = 0; i < count; i++) {
    const x = (i * 61.8) % 100;
    el.appendChild(h('i', { style: { left: `${x.toFixed(1)}%`, animationDelay: `${(-(i * 1.37) % 9).toFixed(2)}s`, animationDuration: `${(7 + ((i * 2.3) % 6)).toFixed(1)}s` } }));
  }
  return el;
}

export class BootScreen extends Screen {
  override backTarget = null;
  private bar = progressBar({ thick: false });
  private label = h('div.rd-note.rd-boot__label', 'Die Finsternis sammelt sich …');

  mount(): void {
    this.el.classList.add('rd-title');
    this.el.append(embers(14), hero(150), h('div.rd-boot', this.bar.el, this.label));
    const load = (this.ui as unknown as { loadProgress?: { fraction: number; label: string } }).loadProgress;
    if (load) this.setProgress(load.fraction, load.label);
  }

  /** Called through UiRoot.setLoadProgress(). */
  setProgress(fraction: number, label: string): void {
    this.bar.set(fraction, 1);
    if (label) this.label.textContent = label;
  }
}

export class TitleScreen extends Screen {
  override backTarget = null;
  private started = false;

  constructor(ctx: AppContext, params?: Record<string, unknown>) {
    super(ctx, params);
  }

  mount(): void {
    this.el.classList.add('rd-title');
    const start = h('button.rd-title__start', { type: 'button', data: { sfx: 'none' }, aria: { label: 'Tippen, um zu beginnen' } }, h('span.rd-title__tap', 'Tippen, um zu beginnen'));
    start.addEventListener('click', () => void this.begin());
    this.el.append(embers(14), hero(150), start, h('div.rd-title__version.rd-note', `Version ${this.ctx.version}`));
  }

  private async begin(): Promise<void> {
    if (this.started) return;
    this.started = true;
    // All of these need the user gesture; none may block entering the menu.
    void this.ctx.audio.unlock().then(
      () => {
        this.ctx.audio.play('ui_confirm');
        this.ctx.audio.music('music_main_menu', 1.5);
      },
      () => undefined,
    );
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    if (coarse && !isStandalone() && fullscreenSupported()) {
      void requestFullscreen().then((ok) => {
        if (ok) void lockLandscape();
      });
    } else {
      void lockLandscape();
    }
    if (hasJoinLink()) this.ctx.navigate('lobby_join', { ticketText: takeJoinLink() });
    else this.ctx.navigate('main');
  }
}
