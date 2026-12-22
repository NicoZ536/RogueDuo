// @vitest-environment happy-dom
/** The setting "Reduzierte Effekte" and the system's preference for less motion: same rules, and nothing gets lost. */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyReducedEffects } from '@/ui/styles/reduced';

const base = readFileSync('src/ui/styles/base.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const squeeze = (s: string): string => s.replace(/\s+/g, ' ').trim();
const mediaAt = base.indexOf('@media (prefers-reduced-motion: reduce)');
const mediaEnd = base.indexOf('\n}', mediaAt);
const system = squeeze(base.slice(base.indexOf('{', mediaAt) + 1, mediaEnd));
const setting = squeeze(base.slice(mediaEnd + 2));

/** Selectors whose animation ends invisible and stays that way (fill mode 'both' / 'forwards'). */
function vanishing(css: string): string[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const gone = new Set<string>();
  for (const m of text.matchAll(/@keyframes ([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) {
    for (const f of m[2]!.matchAll(/([^{}]*)\{([^{}]*)\}/g)) if (/100%|\bto\b/.test(f[1]!) && /opacity:\s*0\s*;/.test(f[2]!)) gone.add(m[1]!);
  }
  const out: string[] = [];
  for (const r of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const anim = /animation:([^;]+);/.exec(r[2]!)?.[1] ?? '';
    if (/\b(both|forwards)\b/.test(anim) && anim.split(/[\s,]+/).some((w) => gone.has(w))) out.push(squeeze(r[1]!));
  }
  return out;
}

describe('reduced effects', () => {
  it('the setting switches the class', () => {
    const el = document.createElement('div');
    applyReducedEffects(el, true);
    expect(el.classList.contains('rd-reduced')).toBe(true);
    applyReducedEffects(el, false);
    expect(el.classList.contains('rd-reduced')).toBe(false);
  });

  it('means the same as the system preference', () => {
    expect(system).toContain('animation-iteration-count: 1 !important');
    expect(setting.replaceAll('.rd-root.rd-reduced', '.rd-root')).toBe(system);
  });

  it('keeps every line readable that fades out at the end of its animation', () => {
    const still = /([^{}]*)\{ animation: none !important; \}/.exec(setting)![1]!;
    const found: string[] = [];
    for (const dir of ['src/ui/hud', 'src/ui/game', 'src/ui/styles']) {
      for (const f of readdirSync(dir)) if (f.endsWith('.css')) found.push(...vanishing(readFileSync(`${dir}/${f}`, 'utf8')));
    }
    expect(found.length).toBeGreaterThan(3); // announcements, call-outs, ability names, resonance window
    for (const selector of found) expect(still, selector).toContain(/\.([\w-]+)(?:\.is-[\w-]+)?$/.exec(selector)![1]);
  });

  it('a slow fade of a cutscene does not become a flash', () => {
    expect(setting).toContain('.rd-root.rd-reduced *:where(:not(.rdg-cut__fade)),');
  });
});
