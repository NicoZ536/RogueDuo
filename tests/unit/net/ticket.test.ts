import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, buildJoinUrl, formatCode, generateTicket, normalizeCode, parseTicket } from '../../../src/net/ticket';
import { base64ToBytes } from '../../../src/net/util/bytes';

describe('lobby tickets', () => {
  it('generates 6 unambiguous characters, a 128 bit secret and an expiry', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const t = generateTicket(900, 1_000_000);
      expect(t.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
      for (const ch of t.code) expect(CODE_ALPHABET.includes(ch)).toBe(true);
      expect(t.code).not.toMatch(/[01IO]/);
      expect(base64ToBytes(t.secret!).length).toBe(16);
      expect(t.expires).toBe(1_000_000 + 900_000);
      seen.add(t.code + t.secret);
    }
    expect(seen.size).toBe(200);
  });

  it('formats codes as ABC-DEF', () => {
    expect(formatCode('ABCDEF')).toBe('ABC-DEF');
    expect(formatCode('AB')).toBe('AB');
  });

  it('normalises typed codes (case, dashes, spaces)', () => {
    expect(normalizeCode('abc-def')).toBe('ABCDEF');
    expect(normalizeCode('  a b c d e f ')).toBe('ABCDEF');
    expect(normalizeCode('ABC–DEF')).toBe('ABCDEF');
    expect(normalizeCode('ABC.DEF')).toBe('ABCDEF');
    expect(normalizeCode('ABCDE')).toBeNull();
    expect(normalizeCode('ABCDEFG')).toBeNull();
    expect(normalizeCode('ABCDE0')).toBeNull(); // 0 is not in the alphabet
    expect(normalizeCode('ABCDEI')).toBeNull();
  });

  it('builds and parses join URLs', () => {
    const t = generateTicket(900);
    const url = buildJoinUrl('https://user.github.io/RogueDuo/', t);
    expect(url).toBe(`https://user.github.io/RogueDuo/?j=${t.code}.${t.secret}`);
    expect(parseTicket(url)).toEqual({ code: t.code, secret: t.secret });
    // base with stray query / hash is cleaned
    expect(buildJoinUrl('https://x.test/app/index.html?foo=1#bar', t)).toBe(`https://x.test/app/index.html?j=${t.code}.${t.secret}`);
    // other query parameters around it
    expect(parseTicket(`https://x.test/?utm=1&j=${t.code}.${t.secret}&x=2`)).toEqual({ code: t.code, secret: t.secret });
    expect(parseTicket(`https://x.test/#j=${t.code}.${t.secret}`)).toEqual({ code: t.code, secret: t.secret });
  });

  it('parses bare tokens and typed codes', () => {
    expect(parseTicket('ABCDEF.0123456789abcdefABCDEF')).toEqual({ code: 'ABCDEF', secret: '0123456789abcdefABCDEF' });
    expect(parseTicket('abc-def')).toEqual({ code: 'ABCDEF' });
    expect(parseTicket(' abc def ')).toEqual({ code: 'ABCDEF' });
    expect(parseTicket('ABC.DEF')).toEqual({ code: 'ABCDEF' });
    expect(parseTicket('https://x.test/?j=abcdef')).toEqual({ code: 'ABCDEF' });
    expect(parseTicket('?j=ABC-DEF')).toEqual({ code: 'ABCDEF' });
  });

  it('rejects everything else', () => {
    expect(parseTicket('')).toBeNull();
    expect(parseTicket('hello')).toBeNull();
    expect(parseTicket('https://example.com/')).toBeNull();
    expect(parseTicket('ABCDEF.short')).toBeNull(); // damaged secret
    expect(parseTicket('ABCDEF.inv@lid_secret_!!!!!!!')).toBeNull();
    expect(parseTicket('RDO1.AAAA')).toBeNull(); // manual handshake blob
    expect(parseTicket('https://x.test/?j=ABCDE1.0123456789abcdefABCDEF')).toBeNull();
    expect(parseTicket('x'.repeat(5000))).toBeNull();
  });
});
