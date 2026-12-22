/**
 * QR code generation (SVG) and camera scanning.
 *
 * Scanning: BarcodeDetector where the browser has it (Chrome on Android), otherwise jsQR on a down-scaled canvas
 * (iOS Safari). Frames are sampled every ~120 ms, never per animation frame at full resolution. jsQR passes
 * alternate between the whole frame (code anywhere in view) and the centre square at higher resolution (dense
 * codes such as the offline handshake, 45–49 modules, need more pixels per module than a whole 16:9 frame
 * scaled to 480 px can give).
 *
 * QR codes must be dark on light (the default of qrSvg): inverted codes are not searched for.
 */
import qrcode from 'qrcode-generator';
import type { LobbyError } from './api';

export interface QrSvgOptions {
  /** Quiet zone in modules (default 4, the minimum the standard asks for). */
  margin?: number;
  dark?: string;
  light?: string;
}

function attr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** Module matrix of the QR code for `text` (true = dark). Error correction M for short texts, L for long ones. */
export function qrMatrix(text: string): boolean[][] {
  // qrcode-generator's byte mode takes one char per byte → feed it the UTF-8 bytes as a binary string
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
  const qr = qrcode(0, bytes.length > 160 ? 'L' : 'M');
  qr.addData(bin, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const rows: boolean[][] = [];
  for (let y = 0; y < n; y++) {
    const row: boolean[] = [];
    for (let x = 0; x < n; x++) row.push(qr.isDark(y, x));
    rows.push(row);
  }
  return rows;
}

/**
 * Complete `<svg>` markup for a QR code: viewBox based (scales to any CSS size), crisp edges, one rectangle
 * per horizontal run of dark modules.
 */
export function qrSvg(text: string, opts: QrSvgOptions = {}): string {
  const margin = Math.max(0, Math.floor(opts.margin ?? 4));
  const dark = opts.dark ?? '#000000';
  const light = opts.light ?? '#ffffff';
  const m = qrMatrix(text);
  const n = m.length;
  const size = n + margin * 2;
  let rects = '';
  for (let y = 0; y < n; y++) {
    const row = m[y]!;
    let x = 0;
    while (x < n) {
      if (!row[x]) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < n && row[x + w]) w++;
      rects += `<rect x="${x + margin}" y="${y + margin}" width="${w}" height="1"/>`;
      x += w;
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="100%" height="100%" shape-rendering="crispEdges" role="img" aria-label="QR-Code">` +
    `<rect width="${size}" height="${size}" fill="${attr(light)}"/>` +
    `<g fill="${attr(dark)}">${rects}</g></svg>`
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Scanner
// ─────────────────────────────────────────────────────────────────────────────

export interface QrScannerOptions {
  onResult(text: string): void;
  onError(err: LobbyError, detail?: string): void;
}

interface DetectorLike {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
type JsQrFn = (data: Uint8ClampedArray, width: number, height: number, opts?: { inversionAttempts?: string }) => { data: string } | null;

const SCAN_INTERVAL_MS = 120;
/** Longest time to wait for video.play() before scanning starts anyway. */
const PLAY_WAIT_MS = 1500;
/** Longest side of the canvas handed to jsQR for the whole-frame pass. */
const SCAN_MAX_SIDE = 480;
/** Side of the canvas for the centre-square pass. */
const SCAN_CROP_SIDE = 512;

export class QrScanner {
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  /** Incremented on every start/stop so stale async continuations can tell they are obsolete. */
  private epoch = 0;
  private detector: DetectorLike | null = null;
  private jsqr: JsQrFn | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private busy = false;
  private pass = 0;
  private listening = false;
  /** The camera was released because the page went into the background; scanning resumes when it is visible again. */
  private suspended = false;
  private readonly onVisibility = (): void => {
    if (typeof document === 'undefined') return;
    if (document.visibilityState === 'hidden') {
      // iOS stops camera capture in the background anyway; releasing it also turns the camera indicator off
      if (this.running) {
        this.release();
        this.suspended = true;
      }
    } else if (this.suspended) {
      this.suspended = false;
      void this.start();
    }
  };
  private readonly onPageHide = (): void => this.stop();

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly opts: QrScannerOptions,
  ) {}

  /** Camera access is possible at all (secure context + getUserMedia). Says nothing about permissions. */
  static isSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      !!navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      (typeof window === 'undefined' || window.isSecureContext !== false)
    );
  }

  get active(): boolean {
    return this.running;
  }

  /** Ask for the camera and start scanning. Problems are reported through `onError` (the promise resolves). */
  async start(): Promise<void> {
    if (this.running) return;
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      this.opts.onError('camera_unavailable', 'Die Kamera funktioniert nur über eine sichere Verbindung (HTTPS oder localhost).');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      this.opts.onError('camera_unavailable', 'Dieser Browser stellt keine Kamera-Schnittstelle bereit.');
      return;
    }
    this.running = true;
    const epoch = ++this.epoch;
    let stream: MediaStream;
    try {
      // "ideal" constraints never fail; the higher resolution gives dense codes enough pixels per module
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
    } catch (err) {
      if (epoch !== this.epoch) return;
      this.running = false;
      const name = err instanceof Error ? err.name : '';
      const message = err instanceof Error ? err.message : String(err);
      if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') this.opts.onError('camera_denied', message);
      else if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') this.opts.onError('camera_unavailable', message);
      else if (name === 'NotReadableError' || name === 'AbortError') this.opts.onError('camera_unavailable', `Die Kamera wird gerade von einer anderen App verwendet (${message}).`);
      else this.opts.onError('camera_unavailable', message);
      return;
    }
    if (epoch !== this.epoch) {
      // stop() was called while the permission prompt was open
      for (const t of stream.getTracks()) t.stop();
      return;
    }
    this.stream = stream;
    const video = this.video;
    // iOS Safari: without playsinline the video would open fullscreen; autoplay needs muted
    video.setAttribute('playsinline', '');
    video.setAttribute('muted', '');
    video.setAttribute('autoplay', '');
    video.playsInline = true;
    video.muted = true;
    video.autoplay = true;
    video.srcObject = stream;
    // Autoplay may still start once metadata arrived, and WebKit may leave the promise pending for as long as it
    // likes (low power mode, element not visible yet): never wait for it alone, the scan loop checks readyState.
    const playing = (async () => video.play())().catch(() => undefined);
    await Promise.race([playing, new Promise<void>((r) => setTimeout(r, PLAY_WAIT_MS))]);
    if (epoch !== this.epoch) return;
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', () => {
        if (epoch !== this.epoch || !this.running) return;
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
          // the system took the camera away because the app went into the background: resume when visible
          this.release();
          this.suspended = true;
          return;
        }
        this.stop();
        this.opts.onError('camera_unavailable', 'Die Kamera wurde getrennt.');
      });
    }
    if (!this.listening) {
      this.listening = true;
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVisibility);
      if (typeof window !== 'undefined') window.addEventListener('pagehide', this.onPageHide);
    }
    try {
      await this.prepareDecoder();
    } catch (err) {
      // the lazily loaded decoder chunk could not be fetched (offline right after an update, flaky network)
      if (epoch !== this.epoch) return;
      this.stop();
      this.opts.onError('camera_unavailable', `Der QR-Leser konnte nicht geladen werden (${err instanceof Error ? err.message : String(err)}).`);
      return;
    }
    if (epoch !== this.epoch) return;
    this.schedule(epoch);
  }

  private async prepareDecoder(): Promise<void> {
    if (this.detector || this.jsqr) return;
    const BD = (globalThis as { BarcodeDetector?: { new (o: { formats: string[] }): DetectorLike; getSupportedFormats?(): Promise<string[]> } }).BarcodeDetector;
    if (BD) {
      try {
        const formats = BD.getSupportedFormats ? await BD.getSupportedFormats() : ['qr_code'];
        if (formats.includes('qr_code')) {
          this.detector = new BD({ formats: ['qr_code'] });
          return;
        }
      } catch {
        // fall through to jsQR
      }
    }
    await this.loadJsQr();
  }

  private async loadJsQr(): Promise<void> {
    if (this.jsqr) return;
    const mod = (await import('jsqr')) as unknown as { default?: unknown };
    const inner = mod.default as { default?: unknown } | undefined;
    const fn = typeof inner === 'function' ? inner : typeof inner?.default === 'function' ? inner.default : (mod as unknown);
    this.jsqr = fn as JsQrFn;
  }

  private schedule(epoch: number): void {
    this.timer = setTimeout(() => {
      this.timer = null;
      if (epoch !== this.epoch || !this.running) return;
      void this.scanOnce(epoch).finally(() => {
        if (epoch === this.epoch && this.running) this.schedule(epoch);
      });
    }, SCAN_INTERVAL_MS);
  }

  private async scanOnce(epoch: number): Promise<void> {
    const video = this.video;
    if (this.busy || video.readyState < 2 || video.videoWidth === 0) return;
    this.busy = true;
    try {
      let text = '';
      if (this.detector) {
        try {
          const found = await this.detector.detect(video);
          if (found.length > 0) text = found[0]!.rawValue;
        } catch {
          // some implementations throw on certain frames / lose the service: switch to jsQR for good
          this.detector = null;
          await this.loadJsQr();
        }
      } else if (this.jsqr) {
        text = this.scanCanvas(video, this.jsqr, (this.pass++ & 1) === 1);
      }
      // Keeps scanning: only the caller knows whether this was the code it wants. A foreign code (Wi-Fi sticker,
      // poster) must not end the scan, and a restart would ask for the camera again on iOS. stop() ends it.
      if (text && epoch === this.epoch && this.running) this.opts.onResult(text);
    } finally {
      this.busy = false;
    }
  }

  private scanCanvas(video: HTMLVideoElement, jsqr: JsQrFn, centre: boolean): string {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    // source rectangle: the whole frame, or its centre square
    const side = Math.min(vw, vh);
    const sw = centre ? side : vw;
    const sh = centre ? side : vh;
    const sx = (vw - sw) / 2;
    const sy = (vh - sh) / 2;
    const scale = Math.min(1, (centre ? SCAN_CROP_SIDE : SCAN_MAX_SIDE) / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    }
    const canvas = this.canvas;
    const ctx = this.ctx;
    if (!ctx) return '';
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
    const image = ctx.getImageData(0, 0, w, h);
    const res = jsqr(image.data, w, h, { inversionAttempts: 'dontInvert' });
    return res ? res.data : '';
  }

  /** Stop scanning and release the camera (all tracks). Safe to call at any time. */
  stop(): void {
    this.suspended = false;
    if (this.listening) {
      this.listening = false;
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisibility);
      if (typeof window !== 'undefined') window.removeEventListener('pagehide', this.onPageHide);
    }
    this.release();
  }

  /** Release the camera and stop the scan loop, but keep listening for the page becoming visible again. */
  private release(): void {
    this.epoch++;
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const stream = this.stream;
    this.stream = null;
    if (stream) for (const t of stream.getTracks()) t.stop();
    try {
      this.video.pause();
      this.video.srcObject = null;
    } catch {
      // element may be detached
    }
  }
}
