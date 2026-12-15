import { describe, expect, it } from 'vitest';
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
