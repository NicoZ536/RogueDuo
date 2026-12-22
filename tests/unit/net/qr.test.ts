import { afterEach, describe, expect, it, vi } from 'vitest';
import jsQRImport from 'jsqr';
import { QrScanner, qrMatrix, qrSvg } from '../../../src/net/qr';

type JsQr = (data: Uint8ClampedArray, w: number, h: number) => { data: string } | null;
const jsQR = ((jsQRImport as unknown as { default?: JsQr }).default ?? jsQRImport) as unknown as JsQr;

/** Rasterise the SVG's rects into RGBA pixels (so the test checks the SVG that is actually shown). */
function rasterise(svg: string, scale: number): { data: Uint8ClampedArray; size: number } {
  const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(svg)!;
  const n = Number(vb[1]);
  const size = n * scale;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  const body = svg.slice(svg.indexOf('<g'));
  const re = /<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"\/>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    const [x, y, w, h] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    for (let py = y * scale; py < (y + h) * scale; py++)
      for (let px = x * scale; px < (x + w) * scale; px++) {
        const o = (py * size + px) * 4;
        data[o] = data[o + 1] = data[o + 2] = 0;
      }
  }
  return { data, size };
}

describe('qrSvg', () => {
  it('produces a complete, viewBox based SVG with crisp rects', () => {
    const svg = qrSvg('https://user.github.io/RogueDuo/?j=ABCDEF.0123456789abcdefABCDEF');
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('shape-rendering="crispEdges"');
    const n = qrMatrix('https://user.github.io/RogueDuo/?j=ABCDEF.0123456789abcdefABCDEF').length;
    expect(svg).toContain(`viewBox="0 0 ${n + 8} ${n + 8}"`);
    expect(svg).not.toMatch(/width="\d+px"/);
    expect(svg).toContain('fill="#000000"');
    expect(svg).toContain('fill="#ffffff"');
  });

  it('honours margin and colours and escapes them', () => {
    const svg = qrSvg('abc', { margin: 1, dark: '#1a1320', light: '"><script>' });
    const n = qrMatrix('abc').length;
    expect(svg).toContain(`viewBox="0 0 ${n + 2} ${n + 2}"`);
    expect(svg).toContain('fill="#1a1320"');
    expect(svg).not.toContain('<script>');
    expect(qrSvg('abc', { margin: 0 })).toContain(`viewBox="0 0 ${n} ${n}"`);
  });

  it('is decodable: join URL, typed code, umlauts and a long handshake blob', () => {
    const texts = [
      'https://user.github.io/RogueDuo/?j=ABCDEF.0123456789abcdefABCDEF',
      'ABC-DEF',
      'Grüße aus der Letzten Zuflucht – äöüß €',
      'RDO1.' + 'Abc_-9'.repeat(40),
    ];
    for (const text of texts) {
      const { data, size } = rasterise(qrSvg(text), 4);
      const res = jsQR(data, size, size);
      expect(res, text).not.toBeNull();
      expect(res!.data).toBe(text);
    }
  });

  it('keeps the join QR small enough for a phone screen', () => {
    const n = qrMatrix('https://someuser.github.io/RogueDuo/?j=ABCDEF.0123456789abcdefABCDEF').length;
    expect(n).toBeLessThanOrEqual(41); // version ≤ 6
  });
});

describe('QrScanner (environment without camera)', () => {
  it('reports camera_unavailable instead of throwing when there is no mediaDevices', async () => {
    expect(QrScanner.isSupported()).toBe(false);
    const errors: [string, string | undefined][] = [];
    const video = {} as HTMLVideoElement;
    const s = new QrScanner(video, { onResult: () => undefined, onError: (e, d) => errors.push([e, d]) });
    await s.start();
    expect(s.active).toBe(false);
    expect(errors).toHaveLength(1);
    expect(errors[0]![0]).toBe('camera_unavailable');
    expect(errors[0]![1]).toBeTruthy();
    s.stop(); // harmless
  });
});

describe('QrScanner error mapping (stubbed getUserMedia)', () => {
  afterEach(() => vi.unstubAllGlobals());

  function fakeVideo(): HTMLVideoElement {
    return { setAttribute: () => undefined, play: async () => undefined, pause: () => undefined, readyState: 0, videoWidth: 0, videoHeight: 0 } as unknown as HTMLVideoElement;
  }

  async function startWith(error: { name: string; message: string } | null, secure = true): Promise<{ errors: [string, string | undefined][]; scanner: QrScanner; constraints: unknown[]; stopped: number }> {
    const constraints: unknown[] = [];
    let stopped = 0;
    const tracks = [{ stop: () => stopped++, addEventListener: () => undefined }];
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: async (c: unknown) => {
          constraints.push(c);
          if (error) throw Object.assign(new Error(error.message), { name: error.name });
          return { getTracks: () => tracks, getVideoTracks: () => tracks };
        },
      },
    });
    vi.stubGlobal('window', { isSecureContext: secure, addEventListener: () => undefined, removeEventListener: () => undefined });
    const errors: [string, string | undefined][] = [];
    const scanner = new QrScanner(fakeVideo(), { onResult: () => undefined, onError: (e, d) => errors.push([e, d]) });
    await scanner.start();
    const result = { errors, scanner, constraints, get stopped() { return stopped; } };
    return result;
  }

  it('NotAllowedError / SecurityError → camera_denied', async () => {
    for (const name of ['NotAllowedError', 'SecurityError']) {
      const r = await startWith({ name, message: 'Permission denied' });
      expect(r.errors).toEqual([['camera_denied', 'Permission denied']]);
      expect(r.scanner.active).toBe(false);
    }
  });

  it('NotFoundError / OverconstrainedError / NotReadableError → camera_unavailable', async () => {
    for (const name of ['NotFoundError', 'OverconstrainedError', 'NotReadableError', 'SomethingElse']) {
      const r = await startWith({ name, message: 'nope' });
      expect(r.errors).toHaveLength(1);
      expect(r.errors[0]![0]).toBe('camera_unavailable');
      expect(r.scanner.active).toBe(false);
    }
  });

  it('insecure context → camera_unavailable with a clear detail, without touching the camera', async () => {
    const r = await startWith(null, false);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]![0]).toBe('camera_unavailable');
    expect(r.errors[0]![1]).toMatch(/HTTPS/);
    expect(r.constraints).toEqual([]);
    expect(QrScanner.isSupported()).toBe(false);
  });

  it('asks for the rear camera without audio and stops every track on stop()', async () => {
    const r = await startWith(null);
    expect(r.constraints).toEqual([{ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }]);
    expect(r.errors).toEqual([]);
    expect(r.scanner.active).toBe(true);
    expect(QrScanner.isSupported()).toBe(true);
    r.scanner.stop();
    expect(r.scanner.active).toBe(false);
    expect(r.stopped).toBe(1);
    r.scanner.stop(); // idempotent
  });

  it('scanning starts although video.play() never settles (WebKit), and stop() during that wait releases the camera', async () => {
    vi.useFakeTimers();
    try {
      let stopped = 0;
      const tracks = [{ stop: () => stopped++, addEventListener: () => undefined }];
      vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => tracks, getVideoTracks: () => tracks }) } });
      vi.stubGlobal('window', { isSecureContext: true, addEventListener: () => undefined, removeEventListener: () => undefined });
      let frames = 0;
      class Detector {
        static async getSupportedFormats(): Promise<string[]> {
          return ['qr_code'];
        }
        async detect(): Promise<{ rawValue: string }[]> {
          return ++frames >= 2 ? [{ rawValue: 'ABC-DEF' }] : [];
        }
      }
      vi.stubGlobal('BarcodeDetector', Detector);
      const video = (): HTMLVideoElement =>
        ({ setAttribute: () => undefined, play: () => new Promise(() => undefined), pause: () => undefined, readyState: 4, videoWidth: 640, videoHeight: 480 }) as unknown as HTMLVideoElement;
      const results: string[] = [];
      const errors: string[] = [];
      const opts = { onResult: (t: string) => results.push(t), onError: (e: string) => errors.push(e) };

      const first = new QrScanner(video(), opts);
      void first.start();
      await vi.advanceTimersByTimeAsync(2500);
      // a result does not end the scan: the first code in view may be a foreign one
      expect(results[0]).toBe('ABC-DEF');
      expect(results.length).toBeGreaterThan(1);
      expect(first.active).toBe(true);
      expect(stopped).toBe(0);
      const seen = results.length;
      first.stop();
      await vi.advanceTimersByTimeAsync(1000);
      expect(results.length).toBe(seen);
      expect(stopped).toBe(1);

      frames = 0;
      const second = new QrScanner(video(), opts);
      void second.start();
      await vi.advanceTimersByTimeAsync(200);
      second.stop();
      await vi.advanceTimersByTimeAsync(5000);
      expect(stopped).toBe(2);
      expect(frames).toBe(0);
      expect(errors).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});
