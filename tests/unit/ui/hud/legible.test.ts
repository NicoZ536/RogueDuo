/**
 * Free texts and symbols of the HUD stand on whatever the region paints: pale sand, snow, stone. The rules that keep
 * them readable live in the style sheets, so they are checked there.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (dir: string): [string, string][] =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => [f, readFileSync(`${dir}/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')]);
const HUD = read('src/ui/hud');
const ALL = [...HUD, ...read('src/ui/game')];
const hud = HUD.map(([, css]) => css).join('\n');
/** Declarations of the first rule whose selector list contains `sel` on a line of its own. */
const rule = (css: string, sel: string, prop: string): string => {
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1]!.split(',').some((s) => s.trim() === sel)) continue;
    const d = new RegExp(`(?:^|;)\\s*${prop}:\\s*([^;]+)`).exec(m[2]!);
    if (d) return d[1]!.replace(/\s+/g, ' ').trim();
  }
  return '';
};
const alphas = (value: string): number[] => Array.from(value.matchAll(/rgba\([^)]*,\s*([\d.]+)\)/g), (m) => Number(m[1]));

describe('legibility on bright ground', () => {
  it('every text shadow of HUD, hints, dialogue and scenes is an ink outline, not just a blur', () => {
    let n = 0;
    for (const [file, css] of ALL) {
      for (const m of css.matchAll(/text-shadow:\s*([^;]+);/g)) {
        n++;
        expect(m[1]!.trim() === 'none' || m[1]!.includes('var(--rdh-outline)'), `${file}: ${m[1]}`).toBe(true);
      }
    }
    expect(n).toBeGreaterThan(8);
    expect(rule(hud, '.rdh', 'text-shadow')).toBe('var(--rdh-outline)');
    // closed all around: at least the four sides and the four corners
    expect(rule(hud, '.rdh', '--rdh-outline').match(/var\(--rdh-ink\)/g)!.length).toBeGreaterThanOrEqual(8);
  });

  it('symbols on the bare ground are inked, quiet texts are not thinned out by opacity', () => {
    for (const sel of ['.rdh-buttons .rd-iconbtn.rd-iconbtn svg', '.rdh-chip svg', '.rdh-left svg', '.rdh-room__icon svg', '.rdh-stat svg']) expect(rule(hud, sel, 'filter'), sel).toContain('var(--rdh-outline-icon)');
    for (const sel of ['.rdh-info__row', '.rdh-chip', '.rdh-conn', '.rdh-buttons .rd-iconbtn.rd-iconbtn', '.rdh-objective', '.rdh-bar__text > i']) expect(rule(hud, sel, 'opacity'), sel).toBe('');
  });

  it('the lines at the top lie on a wash that fades out completely', () => {
    for (const sel of ['.rdh-room', '.rdh-objective', '.rdh-info__row', '.rdh-chips']) expect(rule(hud, sel, 'background'), sel).toBe('var(--rdh-wash)');
    expect(rule(hud, '.rdh', '--rdh-wash')).toMatch(/^radial-gradient\(closest-side, .*transparent\)$/);
  });

  it('resting buttons keep their disc, also next to the button of a hint', () => {
    const input = readFileSync('src/input/input.css', 'utf8');
    expect(Number(/--rdi-idle: calc\(var\(--rdi-opacity\) \* ([\d.]+)\)/.exec(input)![1])).toBeGreaterThanOrEqual(0.9);
    for (const a of alphas(/background: (radial-gradient\(circle at 50% 36%[^;]+);/.exec(input)![1]!)) expect(a).toBeGreaterThanOrEqual(0.75);
    const game = readFileSync('src/ui/game/game.css', 'utf8');
    expect(Number(/is-coaching[^{]*\{\s*opacity: ([\d.]+)/.exec(game)![1])).toBeGreaterThanOrEqual(0.45);
  });
});

describe('scenes and conversations', () => {
  it('the note about the partner does not shine through the answers of a vote', () => {
    const css = ALL.find(([f]) => f === 'dialog.css')![1];
    expect(rule(css, '.rdg-cut:has(+ .rdg-dialog:not([hidden])) .rdg-cut__wait', 'display')).toBe('none');
    // the rule needs the dialogue right behind the scene
    expect(readFileSync('src/ui/game/screen.ts', 'utf8')).toContain('this.cutscene.el, this.dialog.el,');
  });

  it('take the HUD and its labels in the world away for good, running animations included', () => {
    expect(rule(hud, '.rdh.is-cinematic > :not(.rdh-reconnect)', 'visibility')).toBe('hidden');
    expect(rule(hud, '.rdh-world.is-cinematic', 'visibility')).toBe('hidden');
  });

  it('the conversation darkens no edge of the picture', () => {
    const css = ALL.find(([f]) => f === 'dialog.css')![1];
    expect(rule(css, '.rdg-dialog', 'background')).toBe('');
    expect(rule(css, '.rdg-dialog.is-choice:not(.is-branch)', 'background')).toMatch(/^radial-gradient\(ellipse .*transparent\)$/);
    // nothing left of the shade at the left and right edge: its half axis is not wider than half the picture
    expect(Number(/^radial-gradient\(ellipse (\d+)%/.exec(rule(css, '.rdg-dialog.is-choice:not(.is-branch)', 'background'))![1])).toBeLessThanOrEqual(50);
    expect(css).not.toMatch(/\.is-branch\.is-choice \{[^}]*gradient/);
  });
});
