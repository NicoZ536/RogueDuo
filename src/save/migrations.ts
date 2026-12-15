/**
 * Versioned save migrations. A migration upgrades a profile from version N to N + 1; migrateProfile() chains
 * them up to the target version. Migrations receive a deep copy and must never drop player data silently.
 *
 * Adding a format change:
 *   1. bump SAVE_VERSION in src/shared/ids.ts (lead-owned) from N to N + 1
 *   2. add `MIGRATIONS[N] = (old) => { …; return upgraded; }` below
 *   3. add a test with a fixture of the old format (tests/unit/save/migrations.test.ts shows the pattern)
 * Purely additive optional fields need no migration — sanitizeProfile() fills defaults.
 */
import { SAVE_VERSION } from '../shared/ids';

/** Upgrades a profile object from version `N` (the table key) to `N + 1`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Migration = (profile: any) => any;
export type MigrationTable = Readonly<Record<number, Migration>>;

/** Real migrations of the game. Empty while SAVE_VERSION is 1 (there is no older released format). */
export const MIGRATIONS: MigrationTable = {};

export class MigrationError extends Error {
  constructor(
    readonly code: 'newer' | 'missing_step' | 'failed' | 'invalid',
    readonly fromVersion: number,
    readonly toVersion: number,
    detail?: string,
  ) {
    super(`[save] migration ${code}: v${fromVersion} -> v${toVersion}${detail ? ' (' + detail + ')' : ''}`);
    this.name = 'MigrationError';
  }
}

/**
 * Upgrade `profile` from version `from` to `to`. Returns a new object (the input is not modified) whose
 * `version` field is `to`. Throws MigrationError when the save is newer than the game, a step is missing or a
 * step throws.
 */
export function migrateProfile(profile: unknown, from: number, to: number = SAVE_VERSION, table: MigrationTable = MIGRATIONS): unknown {
  if (!Number.isInteger(from) || from < 0) throw new MigrationError('invalid', from, to);
  if (from > to) throw new MigrationError('newer', from, to);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let current: any = JSON.parse(JSON.stringify(profile));
  for (let v = from; v < to; v++) {
    const step = table[v];
    if (!step) throw new MigrationError('missing_step', v, to);
    try {
      current = step(current);
    } catch (err) {
      throw new MigrationError('failed', v, to, err instanceof Error ? err.message : String(err));
    }
    if (typeof current !== 'object' || current === null) throw new MigrationError('failed', v, to, 'migration returned no object');
    current.version = v + 1;
  }
  return current;
}
