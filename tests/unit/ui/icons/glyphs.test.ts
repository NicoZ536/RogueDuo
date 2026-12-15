import { describe, expect, it } from 'vitest';
import { ICON_GLYPHS } from '../../../../src/shared/icons';
import { GLYPH_GROUPS, GLYPHS } from '../../../../src/ui/icons/glyphs';
import { hasIcon } from '../../../../src/ui/icons';
import { analyzeGlyph, analyzePath, GLYPH_BOX, MIN_STROKE, parseLayers } from '../../../../src/ui/icons/pathdata';

const table: Record<string, string> = GLYPHS;
const names = Object.keys(table);

describe('icon glyph vocabulary', () => {
  it('has exactly one glyph for every ICON_GLYPHS name', () => {
    const missing = ICON_GLYPHS.filter((n) => !Object.prototype.hasOwnProperty.call(table, n));
    const extra = names.filter((n) => !(ICON_GLYPHS as readonly string[]).includes(n));
    expect(missing).toEqual([]);
    expect(extra).toEqual([]);
    expect(names.length).toBe(ICON_GLYPHS.length);
    expect(new Set(ICON_GLYPHS).size).toBe(ICON_GLYPHS.length);
    for (const n of ICON_GLYPHS) expect(hasIcon(n)).toBe(true);
  });

  it('assigns every glyph to exactly one authoring group', () => {
    const seen = new Map<string, string>();
    for (const [group, glyphs] of Object.entries(GLYPH_GROUPS)) {
      for (const n of Object.keys(glyphs)) {
        expect(seen.has(n), `${n} is in ${seen.get(n)} and ${group}`).toBe(false);
        seen.set(n, group);
      }
    }
    expect(seen.size).toBe(ICON_GLYPHS.length);
  });

  it('hasIcon rejects unknown names and prototype keys', () => {
    for (const n of ['', 'nope', 'toString', 'constructor', '__proto__', 'sword:fire', 'Sword']) expect(hasIcon(n)).toBe(false);
    expect(hasIcon(undefined as unknown as string)).toBe(false);
  });
});

describe('glyph path data', () => {
  it('contains only layer prefixes, path commands, numbers and separators', () => {
    for (const n of names) {
      expect(table[n], n).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s|~^+-]+$/);
      expect(table[n]!.trim(), n).toBe(table[n]);
      expect(table[n]!.length, n).toBeGreaterThan(8);
    }
  });

  it('parses (valid commands, argument counts, arc flags) in every layer', () => {
    for (const n of names) {
      const info = analyzeGlyph(table[n]!);
      expect(info.errors, n).toEqual([]);
      expect(info.ok, n).toBe(true);
      for (const layer of parseLayers(table[n]!)) {
        const p = analyzePath(layer.d);
        expect(p.ok, `${n}: ${p.error}`).toBe(true);
        expect(layer.d[0] === 'M' || layer.d[0] === 'm', `${n}: layer must start with M`).toBe(true);
        // Filled layers must be closed shapes; an open sub-path would fill unpredictably.
        if (layer.kind === 'fill') expect(/[Zz]\s*$/.test(layer.d), `${n}: fill layer not closed`).toBe(true);
      }
    }
  });

  it('keeps all geometry inside the 24×24 viewBox (including stroke width)', () => {
    const outside: string[] = [];
    for (const n of names) {
      const info = analyzeGlyph(table[n]!);
      if (info.minX < 0 || info.minY < 0 || info.maxX > GLYPH_BOX || info.maxY > GLYPH_BOX) {
        outside.push(`${n} [${info.minX.toFixed(2)} ${info.minY.toFixed(2)} ${info.maxX.toFixed(2)} ${info.maxY.toFixed(2)}]`);
      }
    }
    expect(outside).toEqual([]);
  });

  it('uses a consistent optical size and stays centred', () => {
    const offenders: string[] = [];
    for (const n of names) {
      const info = analyzeGlyph(table[n]!);
      const w = info.maxX - info.minX;
      const h = info.maxY - info.minY;
      const dx = (info.minX + info.maxX) / 2 - 12;
      const dy = (info.minY + info.maxY) / 2 - 12;
      const size = `${w.toFixed(1)}×${h.toFixed(1)}`;
      if (Math.max(w, h) < 17) offenders.push(`${n}: too small (${size})`);
      if (Math.max(w, h) > 23.6) offenders.push(`${n}: touches the box (${size})`);
      if (Math.min(w, h) < 2.4) offenders.push(`${n}: too thin (${size})`);
      if (Math.abs(dx) > 1.25 || Math.abs(dy) > 1.25) offenders.push(`${n}: off-centre by ${dx.toFixed(2)}, ${dy.toFixed(2)}`);
    }
    expect(offenders).toEqual([]);
  });

  it('never uses strokes thinner than 1.5 units', () => {
    for (const n of names) {
      for (const layer of parseLayers(table[n]!)) {
        if (layer.kind === 'stroke') {
          expect(layer.width, n).toBeGreaterThanOrEqual(MIN_STROKE);
          expect(layer.width, n).toBeLessThanOrEqual(4);
        }
      }
    }
  });

  it('has no duplicate path data between different names', () => {
    const norm = (d: string): string => d.replace(/\s+/g, ' ').trim();
    const byData = new Map<string, string>();
    for (const n of names) {
      const key = norm(table[n]!);
      expect(byData.has(key), `${n} duplicates ${byData.get(key)}`).toBe(false);
      byData.set(key, n);
    }
    // Layer sets must differ too (same layers in another order would still be the same picture).
    const byLayers = new Map<string, string>();
    for (const n of names) {
      const key = table[n]!.split('|').map(norm).sort().join('|');
      expect(byLayers.has(key), `${n} duplicates ${byLayers.get(key)}`).toBe(false);
      byLayers.set(key, n);
    }
  });
});

describe('path analysis', () => {
  it('computes bounding boxes for lines, relative commands, curves and arcs', () => {
    const rect = analyzePath('M2 3h10v5H2z');
    expect(rect).toMatchObject({ ok: true, minX: 2, minY: 3, maxX: 12, maxY: 8 });
    const circle = analyzePath('M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z');
    expect(circle.ok).toBe(true);
    expect(circle.minX).toBeCloseTo(3, 1);
    expect(circle.maxX).toBeCloseTo(21, 1);
    expect(circle.minY).toBeCloseTo(3, 1);
    expect(circle.maxY).toBeCloseTo(21, 1);
    const curve = analyzePath('M2 12C2 2 22 2 22 12');
    expect(curve.minY).toBeCloseTo(4.5, 1);
    const quad = analyzePath('M2 20Q12 0 22 20T22 4');
    expect(quad.ok).toBe(true);
    const smooth = analyzePath('M2 12C4 4 8 4 10 12S16 20 18 12');
    expect(smooth.ok).toBe(true);
    expect(smooth.maxY).toBeGreaterThan(14);
  });

  it('rejects malformed path data without throwing', () => {
    for (const bad of ['', 'L2 3', 'M2', 'M2 3L4', 'M2 3X4 5', 'M2 3A1 1 0 2 0 4 4', 'M2 3 4 5 6', '12 12', 'M1 1L2 2 url(#x)']) {
      const p = analyzePath(bad);
      expect(p.ok, bad).toBe(false);
      expect(typeof p.error, bad).toBe('string');
    }
    expect(analyzeGlyph('').ok).toBe(false);
    expect(analyzeGlyph('~0.5M2 2L20 20').ok).toBe(false);
  });

  it('splits glyph strings into fill and stroke layers', () => {
    const layers = parseLayers('M1 1h2v2z|~M2 2L4 4|^2.4M3 3V9|~1.6 M5 5H9');
    expect(layers).toEqual([
      { kind: 'fill', sharp: false, width: 0, d: 'M1 1h2v2z' },
      { kind: 'stroke', sharp: false, width: 2, d: 'M2 2L4 4' },
      { kind: 'stroke', sharp: true, width: 2.4, d: 'M3 3V9' },
      { kind: 'stroke', sharp: false, width: 1.6, d: 'M5 5H9' },
    ]);
  });
});
