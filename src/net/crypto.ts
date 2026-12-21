/**
 * Signaling encryption (WebCrypto).
 *
 *  rendezvous id  = first 24 hex chars of SHA-256('rde1:' + code)      → MQTT topic, hides the code itself
 *  secret key (1) = HKDF-SHA256(ikm = secret, salt = 'rde1:' + code)   → QR / link joins (128 bit secret)
 *  code key   (2) = PBKDF2-SHA256(code, salt = 'rde1:code-only')       → typed code; host must confirm the join
 *
 * Sealed message layout: [keyId u8][iv 12 bytes][AES-256-GCM ciphertext + tag]; the key id is authenticated (AAD).
 */
import { bytesToHex, concatBytes, randomBytes, toArrayBuffer, utf8 } from './util/bytes';

export const KEY_SECRET = 1;
export const KEY_CODE = 2;
export type KeyId = typeof KEY_SECRET | typeof KEY_CODE;

export interface RoomKeys {
  /** 24 hex chars, used as rendezvous topic component. */
  topicId: string;
  /** Present when the ticket carries a secret. */
  secretKey: CryptoKey | null;
  /** Present on the host (accepts code-only joins) and on clients that joined by typed code. */
  codeKey: CryptoKey | null;
}

function subtle(): SubtleCrypto {
  const s = globalThis.crypto?.subtle;
  // shown to the player as error detail → German
  if (!s) throw new Error('Verschlüsselung (WebCrypto) ist nicht verfügbar – die Seite muss über HTTPS oder localhost geladen werden.');
  return s;
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await subtle().digest('SHA-256', toArrayBuffer(utf8(text)));
  return bytesToHex(new Uint8Array(digest));
}

export async function rendezvousId(code: string): Promise<string> {
  return (await sha256Hex('rde1:' + code)).slice(0, 24);
}

export async function deriveSecretKey(code: string, secret: string): Promise<CryptoKey> {
  const s = subtle();
  const ikm = await s.importKey('raw', toArrayBuffer(utf8(secret)), 'HKDF', false, ['deriveKey']);
  return s.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: toArrayBuffer(utf8('rde1:' + code)), info: toArrayBuffer(utf8('rde1-signal-v1')) },
    ikm,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function deriveCodeKey(code: string, iterations = 100000): Promise<CryptoKey> {
  const s = subtle();
  const base = await s.importKey('raw', toArrayBuffer(utf8(code)), 'PBKDF2', false, ['deriveKey']);
  return s.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: toArrayBuffer(utf8('rde1:code-only')), iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/**
 * @param want which keys to derive: the host needs both, a client only the one matching its ticket.
 */
export async function deriveRoomKeys(
  code: string,
  secret: string | undefined,
  want: { secret: boolean; code: boolean },
  iterations?: number,
): Promise<RoomKeys> {
  const [topicId, secretKey, codeKey] = await Promise.all([
    rendezvousId(code),
    want.secret && secret ? deriveSecretKey(code, secret) : Promise.resolve(null),
    want.code ? deriveCodeKey(code, iterations) : Promise.resolve(null),
  ]);
  return { topicId, secretKey, codeKey };
}

export async function seal(key: CryptoKey, keyId: KeyId, plain: Uint8Array): Promise<Uint8Array> {
  const iv = randomBytes(12);
  const aad = new Uint8Array([keyId]);
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(aad) }, key, toArrayBuffer(plain));
  return concatBytes(aad, iv, new Uint8Array(ct));
}

export interface Opened {
  keyId: KeyId;
  plain: Uint8Array;
  /** Hex of the IV — unique per message, used for de-duplication across brokers. */
  msgId: string;
}

/** Returns null when the message is malformed, uses a key we do not hold, or fails authentication. */
export async function open(keys: RoomKeys, data: Uint8Array): Promise<Opened | null> {
  if (data.length < 1 + 12 + 16) return null;
  const keyId = data[0];
  const key = keyId === KEY_SECRET ? keys.secretKey : keyId === KEY_CODE ? keys.codeKey : null;
  if (!key) return null;
  const iv = data.subarray(1, 13);
  try {
    const plain = await subtle().decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(data.subarray(0, 1)) },
      key,
      toArrayBuffer(data.subarray(13)),
    );
    return { keyId: keyId as KeyId, plain: new Uint8Array(plain), msgId: bytesToHex(iv) };
  } catch {
    return null;
  }
}

/** Message id of a sealed message without decrypting it (cheap duplicate check). */
export function sealedId(data: Uint8Array): string {
  return bytesToHex(data.subarray(1, 13));
}
