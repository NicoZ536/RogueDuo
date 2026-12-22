/**
 * In-app QR scanner view: <video> driven by QrScanner (src/net/qr.ts) with a framing overlay and clear states
 * for "no permission" / "no camera" / "not supported". The camera keeps running after a result (the owner decides
 * whether it was the right code) and stops with stop() or when the owning scope is disposed.
 */
import { LOBBY_ERROR_TEXT, type LobbyError } from '@/net/api';
import { QrScanner } from '@/net/qr';
import { button, spinner } from '../../core/components';
import { clear, h } from '../../core/dom';
import { icon } from '../../core/icon';
import type { Scope } from '../../core/lifecycle';

export type ScannerState = 'idle' | 'starting' | 'scanning' | 'denied' | 'unavailable' | 'unsupported';

interface TorchTrack extends MediaStreamTrack {
  getCapabilities(): MediaTrackCapabilities & { torch?: boolean };
}

export class ScannerView {
  readonly el: HTMLElement;
  private readonly video: HTMLVideoElement;
  private readonly msg = h('div.rd-scanner__msg');
  private readonly torchBtn: HTMLButtonElement;
  private scanner: QrScanner | null = null;
  private state: ScannerState = 'idle';
  private lastText = '';
  private lastAt = 0;
  private torchOn = false;
  private paused = false;

  constructor(
    private readonly scope: Scope,
    private readonly opts: { onResult(text: string): void; onState?(state: ScannerState): void },
  ) {
    this.video = h('video.rd-scanner__video', { muted: true, autoplay: true });
    this.video.setAttribute('playsinline', '');
    this.video.setAttribute('webkit-playsinline', '');
    this.torchBtn = h('button.rd-iconbtn.rd-scanner__torch', { type: 'button', hidden: true, aria: { label: 'Kameralicht umschalten' }, title: 'Kameralicht' }, icon('lantern', 22));
    this.torchBtn.addEventListener('click', () => void this.toggleTorch());
    this.el = h(
      'div.rd-scanner',
      { data: { state: 'idle' } },
      this.video,
      h('div.rd-scanner__frame', { aria: { hidden: true } }, h('i'), h('i'), h('i'), h('i'), h('div.rd-scanner__line')),
      this.msg,
      this.torchBtn,
    );
    scope.add(() => this.stop());
  }

  get current(): ScannerState {
    return this.state;
  }

  /** State check that survives awaits (callbacks may have changed the state in between). */
  private is(state: ScannerState): boolean {
    return this.state === state;
  }

  /** Ignore results until resume() (while a scanned code is being processed). */
  pause(): void {
    this.paused = true;
  }
  /** Look for the next code. The one just refused is usually still in the picture: it counts again a moment later. */
  resume(): void {
    this.paused = false;
    this.lastAt = Date.now();
  }

  async start(): Promise<void> {
    if (this.state === 'starting' || this.state === 'scanning') return;
    if (!QrScanner.isSupported()) {
      this.setState('unsupported');
      return;
    }
    this.setState('starting');
    this.paused = false;
    const scanner = new QrScanner(this.video, {
      onResult: (text) => this.handleResult(text),
      onError: (err, detail) => this.handleError(err, detail),
    });
    this.scanner = scanner;
    try {
      await scanner.start();
    } catch (err) {
      // QrScanner reports through onError; a thrown error without a callback is treated as "unavailable"
      if (this.scanner === scanner && this.is('starting')) this.handleError('camera_unavailable', err instanceof Error ? err.message : undefined);
      return;
    }
    if (this.scope.disposed || this.scanner !== scanner) {
      scanner.stop();
      return;
    }
    if (this.is('starting')) {
      this.setState('scanning');
      this.detectTorch();
    }
  }

  stop(): void {
    const s = this.scanner;
    this.scanner = null;
    this.torchOn = false;
    if (s) {
      try {
        s.stop();
      } catch {
        // already stopped
      }
    }
    if (this.state === 'scanning' || this.state === 'starting') this.setState('idle');
  }

  private handleResult(text: string): void {
    if (this.paused || !text) return;
    const now = Date.now();
    if (text === this.lastText && now - this.lastAt < 2500) return;
    this.lastText = text;
    this.lastAt = now;
    this.opts.onResult(text);
  }

  private handleError(err: LobbyError, detail?: string): void {
    if (detail) console.warn('[scanner]', err, detail);
    const s = this.scanner;
    this.scanner = null;
    try {
      s?.stop();
    } catch {
      // ignore
    }
    this.setState(err === 'camera_denied' ? 'denied' : 'unavailable');
  }

  private setState(state: ScannerState): void {
    this.state = state;
    this.el.dataset.state = state;
    clear(this.msg);
    this.torchBtn.hidden = true;
    if (state === 'starting') {
      this.msg.append(spinner(true), h('p.rd-text-sm', 'Kamera wird gestartet …'));
    } else if (state === 'idle') {
      this.msg.append(icon('camera:gold', 40), button({ label: 'Kamera starten', icon: 'camera', size: 'sm', onClick: () => void this.start() }));
    } else if (state === 'denied') {
      this.msg.append(
        icon('camera:blood', 40),
        h('p.rd-text-sm', LOBBY_ERROR_TEXT.camera_denied),
        h('p.rd-note', 'Erlaube den Kamerazugriff in den Website-Einstellungen deines Browsers und versuche es erneut.'),
        button({ label: 'Erneut versuchen', icon: 'camera', size: 'sm', onClick: () => void this.start() }),
      );
    } else if (state === 'unavailable') {
      this.msg.append(icon('camera:bone', 40), h('p.rd-text-sm', LOBBY_ERROR_TEXT.camera_unavailable), button({ label: 'Erneut versuchen', icon: 'camera', size: 'sm', onClick: () => void this.start() }));
    } else if (state === 'unsupported') {
      this.msg.append(icon('camera:bone', 40), h('p.rd-text-sm', 'Dieser Browser erlaubt hier keinen Kamerazugriff (nur über HTTPS). Du kannst den Code manuell eingeben.'));
    }
    this.opts.onState?.(state);
  }

  private track(): TorchTrack | null {
    const stream = this.video.srcObject as MediaStream | null;
    const track = stream && typeof stream.getVideoTracks === 'function' ? stream.getVideoTracks()[0] : undefined;
    return (track as TorchTrack | undefined) ?? null;
  }

  private detectTorch(): void {
    try {
      const track = this.track();
      const caps = track && typeof track.getCapabilities === 'function' ? track.getCapabilities() : null;
      this.torchBtn.hidden = !(caps && caps.torch);
    } catch {
      this.torchBtn.hidden = true;
    }
  }

  private async toggleTorch(): Promise<void> {
    const track = this.track();
    if (!track) return;
    try {
      this.torchOn = !this.torchOn;
      await track.applyConstraints({ advanced: [{ torch: this.torchOn } as MediaTrackConstraintSet] });
      this.torchBtn.classList.toggle('is-on', this.torchOn);
    } catch {
      this.torchOn = false;
      this.torchBtn.hidden = true;
    }
  }
}
