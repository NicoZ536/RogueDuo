/** The browser command runs everything there is and says honestly what failed. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JavaScript modules of the browser scripts
import { select, table, verdict } from '../../e2e/report.mjs';
// @ts-expect-error plain JavaScript modules of the browser scripts
import { HELPERS, SUITES } from '../../e2e/suites.mjs';

interface Suite {
  name: string;
  file: string;
  args: string[];
  minutes: number;
  what: string;
}
const suites = SUITES as Suite[];
const helpers = HELPERS as Record<string, string>;
const dir = fileURLToPath(new URL('../../e2e', import.meta.url));

function scripts(at: string): string[] {
  return readdirSync(at, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'artifacts') return [];
    const p = join(at, e.name);
    return e.isDirectory() ? scripts(p) : /\.(cjs|mjs)$/.test(e.name) ? [relative(dir, p).replaceAll('\\', '/')] : [];
  });
}

describe('npm run test:e2e', () => {
  it('starts the runner, and the runner knows every script below tests/e2e', () => {
    const pkg = JSON.parse(readFileSync(join(dir, '../../package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['test:e2e']).toBe('node tests/e2e/run-all.mjs');
    const known = new Set([...suites.map((s) => s.file), ...Object.keys(helpers)]);
    expect(scripts(dir).filter((f) => !known.has(f))).toEqual([]);
    expect([...known].filter((f) => !existsSync(join(dir, f)))).toEqual([]);
    expect(new Set(suites.map((s) => s.name)).size).toBe(suites.length);
  });

  it('scripts that need an address get one', () => {
    for (const s of suites) {
      const text = readFileSync(join(dir, s.file), 'utf8');
      if (/process\.argv\[2\]/.test(text)) expect(s.args[0], s.name).toMatch(/^\{(url|harness)\}$/);
    }
  });

  it('a non-zero exit, a timeout and reported errors all count as failed', () => {
    const s = suites[0]!;
    const r = (over: object) => verdict(s, { code: 0, timedOut: false, text: 'RESULT ok\nerrors: 0', ...over }) as { ok: boolean; note: string };
    expect(r({})).toEqual({ ok: true, note: '' });
    expect(r({ code: 1, text: 'ok a\nABORT no room\nerrors: 0' })).toEqual({ ok: false, note: 'ABORT no room' });
    expect(r({ code: null, timedOut: true, text: 'ok a' }).ok).toBe(false);
    expect(r({ text: "rendered 5\nERRORS sheet.png [ 'x' ]" }).ok).toBe(false);
  });

  it('the table names what failed and what was not run', () => {
    const two = select(suites, 'solo-smoke,tour', '') as Suite[];
    expect(two.map((s) => s.name)).toEqual(['solo-smoke', 'tour']);
    expect((select(suites, '', 'tour') as Suite[]).length).toBe(suites.length - 1);
    const text = table([{ ...two[0], ok: true, note: '', seconds: 9 }, { ...two[1], ok: false, note: 'ABORT x', seconds: 61 }], suites.length, 'Kopf') as string;
    expect(text).toContain('1 von 2 bestanden, 1 fehlgeschlagen');
    expect(text).toContain(`${suites.length - 2} von ${suites.length} Prüfungen wurden nicht ausgeführt`);
    expect(text).toContain('**fehlgeschlagen**: ABORT x | 1 min 01 s');
  });
});
