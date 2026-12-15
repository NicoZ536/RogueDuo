import { describe, expect, it } from 'vitest';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { RARITIES, RARITY_COLORS } from '../../../../src/shared/ids';
import { hasIcon, iconSvg, parseIconId, resolveTint, type IconFrame, type IconOpts } from '../../../../src/ui/icons';

const FRAMES: IconFrame[] = ['none', 'ability', 'talent', 'item', 'round'];

/** Minimal strict XML well-formedness check (elements + quoted attributes, no text nodes expected except <title>). */
function checkXml(xml: string): { ok: boolean; error?: string; ids: string[]; refs: string[]; tags: string[] } {
  const ids: string[] = [];
  const refs: string[] = [];
  const tags: string[] = [];
  const stack: string[] = [];
  const tagRe = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>|([^<]+)/gy;
  let pos = 0;
  while (pos < xml.length) {
    tagRe.lastIndex = pos;
    const m = tagRe.exec(xml);
    if (!m) return { ok: false, error: `unparsable at ${pos}: ${xml.slice(pos, pos + 40)}`, ids, refs, tags };
    pos = tagRe.lastIndex;
    if (m[5] !== undefined) {
      if (stack[stack.length - 1] !== 'title' && m[5].trim() !== '') return { ok: false, error: `stray text "${m[5]}"`, ids, refs, tags };
      if (/&(?!amp;|lt;|gt;|quot;|#39;)/.test(m[5])) return { ok: false, error: 'unescaped &', ids, refs, tags };
      continue;
    }
    const name = m[2]!;
    const attrs = m[3] ?? '';
    const seen = new Set<string>();
    for (const a of attrs.matchAll(/\s+([\w:-]+)="([^"]*)"/g)) {
      if (seen.has(a[1]!)) return { ok: false, error: `duplicate attribute ${a[1]} on <${name}>`, ids, refs, tags };
      seen.add(a[1]!);
      if (a[1] === 'id') ids.push(a[2]!);
      const ref = /url\(#([^)]+)\)/.exec(a[2]!);
      if (ref) refs.push(ref[1]!);
    }
    if (m[1]) {
      const open = stack.pop();
      if (open !== name) return { ok: false, error: `</${name}> closes <${open}>`, ids, refs, tags };
    } else {
      tags.push(name);
      if (!m[4]) stack.push(name);
    }
  }
  if (stack.length) return { ok: false, error: `unclosed <${stack.join('><')}>`, ids, refs, tags };
  return { ok: true, ids, refs, tags };
}

describe('iconSvg markup', () => {
  it('is well-formed standalone SVG for every glyph in every frame', () => {
    for (const glyph of ICON_GLYPHS) {
      for (const frame of FRAMES) {
        for (const dim of [false, true]) {
          const svg = iconSvg(`${glyph}:fire`, { frame, dim, size: 32, rarity: 'epic' });
          const x = checkXml(svg);
          expect(x.ok, `${glyph}/${frame}: ${x.error}`).toBe(true);
          expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), glyph).toBe(true);
          expect(svg.endsWith('</svg>'), glyph).toBe(true);
          expect(x.tags.filter((t) => t === 'svg').length).toBe(1);
          expect(svg).toContain(`viewBox="${frame === 'none' ? '0 0 24 24' : '0 0 48 48'}"`);
          expect(svg).toContain('width="32" height="32"');
          expect(svg).toContain(`data-glyph="${glyph}"`);
          expect(svg).not.toContain('{');
          expect(svg).not.toContain('undefined');
          expect(svg).not.toContain('NaN');
          // Every paint-server reference resolves inside the same <svg>.
          for (const ref of x.refs) expect(x.ids, `${glyph}/${frame}`).toContain(ref);
          expect(new Set(x.ids).size).toBe(x.ids.length);
        }
      }
    }
  });

  it('draws the frames the art direction asks for', () => {
    const none = iconSvg('skull');
    expect(none).toContain('currentColor');
    expect(none).not.toContain('<defs>');
    expect(none).toContain('width="24" height="24"');
    expect(none).toContain('aria-hidden="true"');

    const ability = iconSvg('flame:fire', { frame: 'ability' });
    expect(ability).toContain('<radialGradient');
    expect(ability).toContain('M14 1h20l13 13v20L34 47H14L1 34V14z'); // octagon
    expect(ability).toContain('width="48" height="48"');
    expect(ability).not.toContain('currentColor');

    const talent = iconSvg('leaf:nature', { frame: 'talent' });
    expect(talent).toContain('<radialGradient');
    expect((talent.match(/<circle /g) ?? []).length).toBe(3); // ring, gap, ground

    const item = iconSvg('sword', { frame: 'item', rarity: 'legendary' });
    expect(item).toContain('<linearGradient');
    expect(item).toContain(`<rect x="1" y="1" width="46" height="46" rx="8" fill="${RARITY_COLORS.legendary}"/>`);

    const round = iconSvg('coin:gold', { frame: 'round' });
    expect((round.match(/<circle /g) ?? []).length).toBe(1);
    expect(round).not.toContain('Gradient');
    expect(round).toContain('width="28" height="28"');
  });

  it('uses the rarity colour for item borders (explicit, from the tint name, default common)', () => {
    for (const rarity of RARITIES) {
      expect(iconSvg('ring', { frame: 'item', rarity })).toContain(`rx="8" fill="${RARITY_COLORS[rarity]}"`);
      expect(iconSvg(`ring:${rarity}`, { frame: 'item' })).toContain(`rx="8" fill="${RARITY_COLORS[rarity]}"`);
    }
    expect(iconSvg('ring', { frame: 'item' })).toContain(`rx="8" fill="${RARITY_COLORS.common}"`);
    expect(iconSvg('ring:fire', { frame: 'item' })).toContain(`rx="8" fill="${RARITY_COLORS.common}"`);
    expect(iconSvg('ring:rare', { frame: 'item', rarity: 'mythic' })).toContain(`rx="8" fill="${RARITY_COLORS.mythic}"`);
    expect(iconSvg('ring', { frame: 'item', tint: 'epic' })).toContain(`rx="8" fill="${RARITY_COLORS.epic}"`);
    expect(iconSvg('ring', { frame: 'item', rarity: 'bogus' as never })).toContain(`rx="8" fill="${RARITY_COLORS.common}"`);
  });

  it('gives every framed render its own gradient id', () => {
    const ids = new Set<string>();
    let total = 0;
    for (let round = 0; round < 3; round++) {
      for (const glyph of ICON_GLYPHS) {
        for (const frame of ['ability', 'talent', 'item'] as const) {
          const x = checkXml(iconSvg(glyph, { frame }));
          expect(x.ids.length).toBe(1);
          ids.add(x.ids[0]!);
          total++;
        }
      }
    }
    expect(ids.size).toBe(total);
    const a = iconSvg('bolt:lightning', { frame: 'ability' });
    const b = iconSvg('bolt:lightning', { frame: 'ability' });
    expect(a).not.toBe(b);
    const strip = (s: string): string => s.replace(/rdi[0-9a-z]+/g, 'ID');
    expect(strip(a)).toBe(strip(b));
  });

  it('returns identical (cached) markup for unframed icons', () => {
    expect(iconSvg('heart:blood', { size: 20 })).toBe(iconSvg('heart:blood', { size: 20 }));
    expect(iconSvg('heart')).toBe(iconSvg('heart', {}));
    expect(iconSvg('heart', { size: 20 })).not.toBe(iconSvg('heart', { size: 21 }));
  });
});

describe('tint resolution', () => {
  it('resolves named tints and hex colours', () => {
    for (const [name, hex] of Object.entries(ICON_TINTS)) {
      expect(resolveTint(name)).toBe(hex);
      expect(iconSvg(`flame:${name}`)).toContain(`fill="${hex}"`);
    }
    expect(iconSvg('flame:#12ab9F')).toContain('fill="#12ab9f"');
    expect(iconSvg('flame:#abc')).toContain('fill="#abc"');
    expect(resolveTint('#12345')).toBeUndefined();
    expect(resolveTint('fire;')).toBeUndefined();
    expect(resolveTint(undefined)).toBeUndefined();
    expect(parseIconId('gem:legendary')).toEqual({ glyph: 'gem', tint: ICON_TINTS.legendary, tintName: 'legendary' });
  });

  it('lets opts.tint override the tint in the id and ignores unknown tints', () => {
    const svg = iconSvg('flame:fire', { tint: 'frost' });
    expect(svg).toContain(ICON_TINTS.frost!);
    expect(svg).not.toContain(ICON_TINTS.fire!);
    expect(iconSvg('flame:fire', { tint: '#00ff00' })).toContain('#00ff00');
    expect(iconSvg('flame:fire', { tint: 'nonsense' })).toContain(ICON_TINTS.fire!);
    expect(iconSvg('flame:nonsense')).toContain('currentColor');
    expect(iconSvg('flame:"><script>')).toContain('currentColor');
  });

  it('colours the ground of framed icons from the tint', () => {
    const fire = iconSvg('flame:fire', { frame: 'ability' });
    const frost = iconSvg('flame:frost', { frame: 'ability' });
    const strip = (s: string): string => s.replace(/rdi[0-9a-z]+/g, 'ID');
    expect(strip(fire)).not.toBe(strip(frost));
    // Warm ground for fire: red channel dominates the first gradient stop.
    const stop = /stop-color="#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})"/.exec(fire)!;
    expect(parseInt(stop[1]!, 16)).toBeGreaterThan(parseInt(stop[3]!, 16));
    const stopFrost = /stop-color="#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})"/.exec(frost)!;
    expect(parseInt(stopFrost[3]!, 16)).toBeGreaterThan(parseInt(stopFrost[1]!, 16));
  });

  it('renders a desaturated variant for dim', () => {
    for (const frame of FRAMES) {
      const lit = iconSvg('flame:fire', { frame });
      const dim = iconSvg('flame:fire', { frame, dim: true });
      expect(dim).toContain('rd-icon--dim');
      expect(lit).not.toContain('rd-icon--dim');
      expect(dim).not.toContain(ICON_TINTS.fire!);
      // No saturated colour survives: every hex in the dim render has a small channel spread.
      for (const m of dim.matchAll(/#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})\b/g)) {
        const c = [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)];
        expect(Math.max(...c) - Math.min(...c), `${frame} ${m[0]}`).toBeLessThan(48);
      }
    }
    expect(iconSvg('flame', { dim: true })).toContain('opacity=".42"');
  });
});

describe('robustness', () => {
  it('falls back to rune1 for unknown ids and never throws', () => {
    const fallback = iconSvg('rune1');
    const weird: unknown[] = ['', 'definitely_not_a_glyph', 'x:y:z', ':fire', '<svg onload=1>', '"', 'toString', '__proto__', undefined, null, 42, {}, []];
    for (const id of weird) {
      for (const frame of FRAMES) {
        const svg = iconSvg(id as string, { frame });
        expect(svg, String(id)).toContain('data-glyph="rune1"');
        expect(checkXml(svg).ok, String(id)).toBe(true);
        expect(svg).not.toContain('onload');
      }
    }
    expect(iconSvg('definitely_not_a_glyph')).toBe(fallback);
    expect(iconSvg('nope:fire')).toBe(iconSvg('rune1:fire'));
    // A trailing colon is just an empty tint, not an unknown glyph.
    expect(iconSvg('sword:')).toContain('data-glyph="sword"');
    expect(hasIcon('rune1')).toBe(true);
  });

  it('tolerates invalid options', () => {
    const bad: IconOpts[] = [
      { size: -5 },
      { size: NaN },
      { size: Infinity },
      { frame: 'hexagon' as never },
      { rarity: 'shiny' as never, frame: 'item' },
      { tint: '' },
      { tint: 'url(#x)' },
      { title: '' },
    ];
    for (const o of bad) {
      const svg = iconSvg('sword', o);
      expect(checkXml(svg).ok, JSON.stringify(o)).toBe(true);
      expect(svg).toMatch(/width="\d+(\.\d+)?" height="\d+(\.\d+)?"/);
    }
    expect(iconSvg('sword', null as unknown as IconOpts)).toBe(iconSvg('sword'));
  });

  it('escapes titles and exposes them accessibly', () => {
    const svg = iconSvg('sword', { title: 'Schwert & <Schild> "groß"' });
    expect(checkXml(svg).ok).toBe(true);
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-label="Schwert &amp; &lt;Schild&gt; &quot;groß&quot;"');
    expect(svg).toContain('<title>Schwert &amp; &lt;Schild&gt; &quot;groß&quot;</title>');
    expect(svg).not.toContain('aria-hidden');
  });

  it('stays fast when hundreds of icons are rendered repeatedly', () => {
    const t0 = performance.now();
    let length = 0;
    for (let round = 0; round < 20; round++) {
      for (const glyph of ICON_GLYPHS) {
        length += iconSvg(`${glyph}:shadow`, { frame: 'ability', size: 40 }).length;
        length += iconSvg(glyph, { size: 20 }).length;
      }
    }
    const ms = performance.now() - t0;
    expect(length).toBeGreaterThan(0);
    // ~9000 renders; cached path is a string join. Generous bound to stay stable on slow CI.
    expect(ms).toBeLessThan(1500);
  });
});
