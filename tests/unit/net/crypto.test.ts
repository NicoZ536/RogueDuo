import { describe, expect, it } from 'vitest';
import { KEY_CODE, KEY_SECRET, deriveRoomKeys, open, rendezvousId, seal, sealedId } from '../../../src/net/crypto';
import { fromUtf8, utf8 } from '../../../src/net/util/bytes';

const ITER = 1000; // fast for tests; production uses 100 000

describe('signaling crypto', () => {
  it('derives a stable 24 hex rendezvous id that does not contain the code', async () => {
    const a = await rendezvousId('ABCDEF');
    const b = await rendezvousId('ABCDEF');
    const c = await rendezvousId('ABCDEG');
    expect(a).toMatch(/^[0-9a-f]{24}$/);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a.toUpperCase()).not.toContain('ABCDEF');
  });

  it('round trips with the secret key', async () => {
    const host = await deriveRoomKeys('ABCDEF', 'c2VjcmV0c2VjcmV0c2VjcmV0', { secret: true, code: true }, ITER);
    const client = await deriveRoomKeys('ABCDEF', 'c2VjcmV0c2VjcmV0c2VjcmV0', { secret: true, code: false }, ITER);
    expect(client.codeKey).toBeNull();
    const sealed = await seal(client.secretKey!, KEY_SECRET, utf8('{"s":"join","peer":"x.0"}'));
    const opened = await open(host, sealed);
    expect(opened).not.toBeNull();
    expect(opened!.keyId).toBe(KEY_SECRET);
    expect(fromUtf8(opened!.plain)).toBe('{"s":"join","peer":"x.0"}');
    expect(opened!.msgId).toBe(sealedId(sealed));
  });

  it('round trips with the code-only key and reports which key was used', async () => {
    const host = await deriveRoomKeys('ABCDEF', 'c2VjcmV0c2VjcmV0c2VjcmV0', { secret: true, code: true }, ITER);
    const typed = await deriveRoomKeys('ABCDEF', undefined, { secret: false, code: true }, ITER);
    const sealed = await seal(typed.codeKey!, KEY_CODE, utf8('hi'));
    const opened = await open(host, sealed);
    expect(opened!.keyId).toBe(KEY_CODE);
    expect(fromUtf8(opened!.plain)).toBe('hi');
  });

  it('fails with a wrong secret, a wrong code, a flipped bit or a swapped key id', async () => {
    const right = await deriveRoomKeys('ABCDEF', 'c2VjcmV0c2VjcmV0c2VjcmV0', { secret: true, code: true }, ITER);
    const wrongSecret = await deriveRoomKeys('ABCDEF', 'b3RoZXJvdGhlcm90aGVyb3Ro', { secret: true, code: true }, ITER);
    const wrongCode = await deriveRoomKeys('ABCDEG', 'c2VjcmV0c2VjcmV0c2VjcmV0', { secret: true, code: true }, ITER);
    const sealed = await seal(right.secretKey!, KEY_SECRET, utf8('secret message'));
    expect(await open(wrongSecret, sealed)).toBeNull();
    expect(await open(wrongCode, sealed)).toBeNull();
    const flipped = sealed.slice();
    flipped[20] ^= 1;
    expect(await open(right, flipped)).toBeNull();
    const swapped = sealed.slice();
    swapped[0] = KEY_CODE; // key id is authenticated
    expect(await open(right, swapped)).toBeNull();
    expect(await open(right, sealed.subarray(0, 10))).toBeNull();
    // a client without the code key cannot open code-key messages at all
    const secretOnly = await deriveRoomKeys('ABCDEF', 'c2VjcmV0c2VjcmV0c2VjcmV0', { secret: true, code: false }, ITER);
    const codeSealed = await seal(right.codeKey!, KEY_CODE, utf8('x'));
    expect(await open(secretOnly, codeSealed)).toBeNull();
  });

  it('uses a fresh IV for every message', async () => {
    const k = await deriveRoomKeys('ABCDEF', 'c2VjcmV0c2VjcmV0c2VjcmV0', { secret: true, code: false }, ITER);
    const a = await seal(k.secretKey!, KEY_SECRET, utf8('same'));
    const b = await seal(k.secretKey!, KEY_SECRET, utf8('same'));
    expect(sealedId(a)).not.toBe(sealedId(b));
  });
});
