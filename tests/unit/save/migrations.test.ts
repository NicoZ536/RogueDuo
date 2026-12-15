import { describe, expect, it } from 'vitest';
import { encodeEnvelope, makeEnvelope, parseEnvelope, profileChecksum } from '@/save/envelope';
import { MIGRATIONS, MigrationError, migrateProfile } from '@/save/migrations';
import type { MigrationTable } from '@/save/migrations';
import { createProfile } from '@/meta/profile';
import { SAVE_VERSION } from '@/shared/ids';

/**
 * Fabricated history for the framework test:
 *   v0: { coins, bag: string[] (item uids), hero: { lvl } }
 *   v1: { gold, inventory: [{ uid }], hero: { lvl } }
 *   v2: { gold, inventory, characters: { hero: { level } } }
 */
const TABLE: MigrationTable = {
  0: (p) => {
    const { coins, bag, ...rest } = p;
    return { ...rest, gold: coins ?? 0, inventory: (bag ?? []).map((uid: string) => ({ uid })) };
  },
  1: (p) => {
    const { hero, ...rest } = p;
    return { ...rest, characters: { hero: { level: hero?.lvl ?? 1 } } };
  },
};

describe('migration framework', () => {
  it('migrates a fabricated v0 save to v1 without losing data', () => {
    const v0 = { version: 0, id: 'old', coins: 250, bag: ['a', 'b'], hero: { lvl: 7 } };
    const v1 = migrateProfile(v0, 0, 1, TABLE);
    expect(v1).toEqual({ version: 1, id: 'old', gold: 250, inventory: [{ uid: 'a' }, { uid: 'b' }], hero: { lvl: 7 } });
    expect(v0).toEqual({ version: 0, id: 'old', coins: 250, bag: ['a', 'b'], hero: { lvl: 7 } }); // input untouched
  });

  it('chains migrations vN -> vN+1 -> … up to the target', () => {
    const v0 = { version: 0, id: 'old', coins: 5, bag: [], hero: { lvl: 3 } };
    expect(migrateProfile(v0, 0, 2, TABLE)).toEqual({ version: 2, id: 'old', gold: 5, inventory: [], characters: { hero: { level: 3 } } });
    // starting in the middle of the chain
    const v1 = { version: 1, id: 'mid', gold: 9, inventory: [], hero: { lvl: 2 } };
    expect(migrateProfile(v1, 1, 2, TABLE)).toEqual({ version: 2, id: 'mid', gold: 9, inventory: [], characters: { hero: { level: 2 } } });
  });

  it('returns an equal copy when the save is already current', () => {
    const p = { version: 2, x: [1, 2] };
    const out = migrateProfile(p, 2, 2, TABLE);
    expect(out).toEqual(p);
    expect(out).not.toBe(p);
  });

  it('fails loudly for newer saves, missing steps, throwing or broken migrations', () => {
    const code = (fn: () => unknown): string => {
      try {
        fn();
      } catch (e) {
        expect(e).toBeInstanceOf(MigrationError);
        return (e as MigrationError).code;
      }
      return 'no error';
    };
    expect(code(() => migrateProfile({}, 3, 2, TABLE))).toBe('newer');
    expect(code(() => migrateProfile({}, 0, 3, TABLE))).toBe('missing_step');
    expect(code(() => migrateProfile({}, -1, 2, TABLE))).toBe('invalid');
    expect(code(() => migrateProfile({}, 0.5, 2, TABLE))).toBe('invalid');
    expect(code(() => migrateProfile({}, 0, 1, { 0: () => { throw new Error('boom'); } }))).toBe('failed');
    expect(code(() => migrateProfile({}, 0, 1, { 0: () => null }))).toBe('failed');
  });

  it('the real table covers every version below SAVE_VERSION', () => {
    for (let v = 1; v < SAVE_VERSION; v++) expect(MIGRATIONS[v], `migration from v${v}`).toBeTypeOf('function');
    const p = createProfile('Test');
    expect(migrateProfile(p, p.version)).toEqual(p);
  });
});

describe('save envelope', () => {
  it('round-trips a profile and verifies the checksum', () => {
    const p = createProfile('Mira', { id: 'p1', campaignId: 'c1', now: 5 });
    p.materials = { '10': 1, '9': 2, mat_x: 3 }; // integer-like keys are re-ordered by JS engines
    const env = makeEnvelope(p, 777);
    expect(env).toMatchObject({ format: 'rogue-duo-eclipse-save', version: SAVE_VERSION, savedAt: 777 });
    expect(env.checksum).toMatch(/^[0-9a-f]{8}$/);
    expect(env.checksum).toBe(profileChecksum(p));
    const parsed = parseEnvelope(encodeEnvelope(p, 777));
    expect(parsed).toEqual({ ok: true, version: SAVE_VERSION, savedAt: 777, profile: p });
  });

  it('detects modified, truncated and foreign data', () => {
    const p = createProfile('Mira', { id: 'p1', campaignId: 'c1', now: 5 });
    const json = encodeEnvelope(p, 1);
    expect(parseEnvelope(json.replace('"gold":100', '"gold":999999'))).toEqual({ ok: false, problem: 'checksum' });
    expect(parseEnvelope(json.slice(0, json.length - 20))).toEqual({ ok: false, problem: 'not_json' });
    expect(parseEnvelope('')).toEqual({ ok: false, problem: 'not_json' });
    expect(parseEnvelope('42')).toEqual({ ok: false, problem: 'not_a_save' });
    expect(parseEnvelope('{"format":"something-else","version":1,"checksum":"x","profile":{}}')).toEqual({ ok: false, problem: 'not_a_save' });
    expect(parseEnvelope(JSON.stringify({ ...JSON.parse(json), profile: null }))).toEqual({ ok: false, problem: 'not_a_save' });
  });
});
