/** Save layer public surface: ProfileStore factory, envelope helpers and the migration framework. */
export { createProfileStore, KEY_PRIMARY, KEY_BACKUP, KEY_CORRUPT, KEY_OTHER, DEFAULT_DB_NAME } from './store';
export type { ProfileStoreOptions, ProfileStoreHandle, StorageStatus } from './store';
export { onStorageHealth, storageHealth } from './health';
export type { StorageHealth } from './health';
export { makeEnvelope, encodeEnvelope, parseEnvelope, profileChecksum, SAVE_FORMAT } from './envelope';
export { migrateProfile, MigrationError, MIGRATIONS } from './migrations';
export type { Migration, MigrationTable } from './migrations';
export { MemoryBackend, LocalStorageBackend, IndexedDbBackend, openBackendChain } from './backends';
export type { KvBackend, BackendKind, StorageLike } from './backends';
export type * from './schema';
