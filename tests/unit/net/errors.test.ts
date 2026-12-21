import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOBBY_ERROR_TEXT, type LobbyError } from '../../../src/net/api';
import { LobbyFailure, toLobbyError, toLobbyFailure } from '../../../src/net/errors';

const CODES = Object.keys(LOBBY_ERROR_TEXT) as LobbyError[];

function sources(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...sources(p));
    else if (name.endsWith('.ts') && name !== 'api.ts' && !name.startsWith('harness')) out.push(p);
  }
  return out;
}

describe('lobby errors', () => {
  it('every error code has a German player-facing text', () => {
    expect(CODES.length).toBe(12);
    for (const code of CODES) {
      const text = LOBBY_ERROR_TEXT[code];
      expect(text.length, code).toBeGreaterThan(10);
      expect(text, code).toMatch(/[.!?]$/);
      expect(new LobbyFailure(code).text).toBe(text);
    }
  });

  it('every error code is actually produced somewhere in src/net (no dead entries the UI waits for in vain)', () => {
    const all = sources(join(__dirname, '../../../src/net')).map((p) => readFileSync(p, 'utf-8')).join('\n');
    for (const code of CODES) expect(all.includes(`'${code}'`), `'${code}' is emitted by the net layer`).toBe(true);
  });

  it('values from the wire are mapped to a known code; anything thrown becomes a LobbyFailure', () => {
    for (const code of CODES) expect(toLobbyError(code)).toBe(code);
    for (const junk of ['', 'toString', '__proto__', 'constructor', 'hasOwnProperty', 'EXPIRED', 5, null, undefined, {}, ['expired']]) {
      expect(toLobbyError(junk)).toBe('unknown');
    }
    const f = toLobbyFailure(new Error('boom'), 'signaling_unreachable');
    expect(f).toBeInstanceOf(LobbyFailure);
    expect(f.code).toBe('signaling_unreachable');
    expect(f.detail).toBe('boom');
    expect(toLobbyFailure('text').detail).toBe('text');
    expect(toLobbyFailure(undefined).code).toBe('unknown');
    const same = new LobbyFailure('expired');
    expect(toLobbyFailure(same, 'unknown')).toBe(same);
  });
});
