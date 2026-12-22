/** Exported backups: what leaves the device, and checking what comes back in. */
import { profileShapeError, sanitizeProfile } from '../meta/profile';
import { validateTalents } from '../meta/talents';
import { encodeEnvelope, parseEnvelope } from './envelope';
import { MigrationError, migrateProfile } from './migrations';
import type { MigrationTable } from './migrations';
import type { Profile } from './schema';

/** Backup file content. The login of the player's own relay server is left out: it stays on this device. */
export function writeBackup(p: Profile, savedAt: number): string {
  const { settings } = p;
  const network = { ...settings.gameplay.network, turnUser: '', turnCredential: '' };
  return encodeEnvelope({ ...p, settings: { ...settings, gameplay: { ...settings.gameplay, network } } }, savedAt);
}

/** An imported backup carries no relay login: keep this device's, unless the backup names another server. */
export function keepRelayLogin(imported: Profile, current: Profile): void {
  const to = imported.settings.gameplay.network;
  const from = current.settings.gameplay.network;
  if (to.turnUser || to.turnCredential || (to.turnUrl && to.turnUrl !== from.turnUrl)) return;
  to.turnUrl = from.turnUrl;
  to.turnUser = from.turnUser;
  to.turnCredential = from.turnCredential;
}

/** Verify, migrate and repair a backup; every refusal is explained in German. */
export function readBackup(json: string, table: MigrationTable, target: number): { ok: true; profile: Profile } | { ok: false; error: string } {
  const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
  if (typeof json !== 'string' || json.trim().length === 0) return fail('Die Sicherung ist leer.');
  const env = parseEnvelope(json);
  if (!env.ok) {
    if (env.problem === 'not_json') return fail('Die Sicherung ist keine gültige Datei (kein lesbares JSON). Wurde sie vollständig kopiert?');
    if (env.problem === 'not_a_save') return fail('Das ist kein Spielstand von ROGUE DUO – ECLIPSE.');
    return fail('Die Prüfsumme stimmt nicht: Die Sicherung ist beschädigt oder wurde verändert und wird nicht importiert.');
  }
  let upgraded: unknown;
  try {
    upgraded = migrateProfile(env.profile, env.version, target, table);
  } catch (err) {
    if (err instanceof MigrationError && err.code === 'newer') {
      return fail(`Die Sicherung stammt aus einer neueren Spielversion (Format ${env.version}, dieses Spiel: ${target}). Aktualisiere die App und versuche es erneut.`);
    }
    return fail(`Die Sicherung (Format ${env.version}) kann nicht in das aktuelle Format überführt werden.`);
  }
  const shape = profileShapeError(upgraded);
  if (shape) return fail(`Die Sicherung ist unvollständig: ${shape}`);
  const profile = sanitizeProfile(upgraded as Profile);
  profile.version = target;
  validateTalents(profile);
  return { ok: true, profile };
}
