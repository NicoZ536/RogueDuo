/**
 * Compact SDP container for the serverless QR handshake.
 *
 * A data-channel-only session needs very little from the SDP: ICE credentials, the DTLS fingerprint, the DTLS
 * setup role, the SCTP port and the ICE candidates. Those are packed into a binary record and base64url
 * encoded (never compressed, see packSdp):
 *
 *   "RDO1." + base64url(record)   offer        "RDA1." + base64url(record)   answer
 *
 * record: [hdr u8: bit0-3 version=1, bit4 deflated (accepted when reading, never written)] then:
 *   flags u8 (bit0-1 setup: 0 actpass 1 active 2 passive, bit2 ufrag packed, bit3 pwd packed)
 *   ufrag (len u8 + bytes) · pwd (len u8 + bytes) · fingerprint sha-256 (32 bytes) · sctp port u16 · max msg size u32
 *   candidate count u8, each: head u8 (bit0-1 type, bit2-3 address kind) · address · port u16 · priority u32
 *
 * The receiver rebuilds a minimal but complete SDP that Chromium / WebKit / Gecko accept.
 */
import { base64ToBytes, bytesToBase64, bytesToBase64Url, bytesToHex, concatBytes, fromUtf8, hexToBytes, toArrayBuffer, utf8 } from '../util/bytes';

export interface PackedCandidate {
  type: 'host' | 'srflx' | 'prflx' | 'relay';
  address: string;
  port: number;
  priority: number;
}

export interface SdpEssence {
  type: 'offer' | 'answer';
  ufrag: string;
  pwd: string;
  /** SHA-256 fingerprint as 32 bytes. */
  fingerprint: Uint8Array;
  setup: 'actpass' | 'active' | 'passive';
  sctpPort: number;
  maxMessageSize: number;
  candidates: PackedCandidate[];
}

const SETUPS = ['actpass', 'active', 'passive'] as const;
const TYPES = ['host', 'srflx', 'prflx', 'relay'] as const;
const MAX_CANDIDATES = 6;
const B64_PACKABLE = /^[A-Za-z0-9+/]+$/;
const UUID_LOCAL = /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i;
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function line(sdp: string, re: RegExp): string | null {
  const m = re.exec(sdp);
  return m ? m[1]!.trim() : null;
}

/** Extract what a data-channel-only session needs. Throws if the SDP is unusable. */
export function extractSdp(type: 'offer' | 'answer', sdp: string): SdpEssence {
  const ufrag = line(sdp, /^a=ice-ufrag:(.+)$/m);
  const pwd = line(sdp, /^a=ice-pwd:(.+)$/m);
  const fp = /^a=fingerprint:(\S+)\s+([0-9A-Fa-f:]+)\s*$/m.exec(sdp);
  if (!ufrag || !pwd || !fp) throw new Error('SDP without ICE credentials or fingerprint');
  if (fp[1]!.toLowerCase() !== 'sha-256') throw new Error(`unsupported fingerprint algorithm ${fp[1]}`);
  const fingerprint = hexToBytes(fp[2]!);
  if (fingerprint.length !== 32) throw new Error('malformed fingerprint');
  const setupText = line(sdp, /^a=setup:(\w+)$/m) ?? 'actpass';
  const setup = (SETUPS as readonly string[]).includes(setupText) ? (setupText as SdpEssence['setup']) : 'actpass';
  const sctpPort = Number(line(sdp, /^a=sctp-port:(\d+)$/m) ?? 5000);
  const maxMessageSize = Number(line(sdp, /^a=max-message-size:(\d+)$/m) ?? 262144);

  const all: PackedCandidate[] = [];
  const re = /^a=candidate:(\S+) (\d+) (\S+) (\d+) (\S+) (\d+) typ (\S+)/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sdp))) {
    if (m[2] !== '1' || m[3]!.toLowerCase() !== 'udp') continue; // data channels: component 1, UDP only
    const t = m[7]! as PackedCandidate['type'];
    if (!(TYPES as readonly string[]).includes(t)) continue;
    const cand: PackedCandidate = { type: t, address: m[5]!, port: Number(m[6]), priority: Number(m[4]) >>> 0 };
    if (!all.some((c) => c.type === cand.type && c.address === cand.address && c.port === cand.port)) all.push(cand);
  }
  return { type, ufrag, pwd, fingerprint, setup, sctpPort, maxMessageSize, candidates: pickCandidates(all) };
}

/** Keep the QR small: the most useful candidates first, at most MAX_CANDIDATES. */
function pickCandidates(all: PackedCandidate[]): PackedCandidate[] {
  const rank = (c: PackedCandidate): number => {
    const v6 = c.address.includes(':');
    if (c.type === 'host') return v6 ? 3 : 0;
    if (c.type === 'srflx' || c.type === 'prflx') return v6 ? 4 : 1;
    return 2;
  };
  return all
    .map((c, i) => ({ c, i }))
    .sort((a, b) => rank(a.c) - rank(b.c) || b.c.priority - a.c.priority || a.i - b.i)
    .slice(0, MAX_CANDIDATES)
    .map((x) => x.c);
}

function parseIpv6(addr: string): Uint8Array | null {
  const a = addr.split('%')[0]!;
  if (!/^[0-9a-fA-F:]+$/.test(a) || !a.includes(':')) return null;
  const halves = a.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? head.length !== 8 : missing < 1) return null;
  const groups = [...head, ...new Array<string>(halves.length === 2 ? missing : 0).fill('0'), ...tail];
  const out = new Uint8Array(16);
  for (let i = 0; i < 8; i++) {
    const g = groups[i]!;
    if (g.length === 0 || g.length > 4) return null;
    const v = parseInt(g, 16);
    out[i * 2] = v >> 8;
    out[i * 2 + 1] = v & 0xff;
  }
  return out;
}

function formatIpv6(b: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < 8; i++) parts.push(((b[i * 2]! << 8) | b[i * 2 + 1]!).toString(16));
  return parts.join(':'); // uncompressed form is valid everywhere
}

function packCred(text: string): { packed: boolean; bytes: Uint8Array } {
  if (text.length % 4 === 0 && B64_PACKABLE.test(text)) {
    const bytes = base64ToBytes(text);
    if (bytesToBase64(bytes) === text) return { packed: true, bytes };
  }
  return { packed: false, bytes: utf8(text) };
}

export function encodeEssence(e: SdpEssence): Uint8Array {
  const ufrag = packCred(e.ufrag);
  const pwd = packCred(e.pwd);
  const parts: number[] = [];
  parts.push(SETUPS.indexOf(e.setup) | (ufrag.packed ? 4 : 0) | (pwd.packed ? 8 : 0));
  parts.push(ufrag.bytes.length, ...ufrag.bytes);
  parts.push(pwd.bytes.length, ...pwd.bytes);
  parts.push(...e.fingerprint);
  parts.push(e.sctpPort >> 8, e.sctpPort & 0xff);
  const mms = e.maxMessageSize >>> 0;
  parts.push((mms >>> 24) & 0xff, (mms >>> 16) & 0xff, (mms >>> 8) & 0xff, mms & 0xff);
  parts.push(e.candidates.length);
  for (const c of e.candidates) {
    const type = TYPES.indexOf(c.type);
    let kind: number;
    let addr: Uint8Array;
    const v4 = IPV4.exec(c.address);
    const uuid = UUID_LOCAL.exec(c.address);
    const v6 = v4 || uuid ? null : parseIpv6(c.address);
    if (v4) {
      kind = 0;
      addr = new Uint8Array([Number(v4[1]), Number(v4[2]), Number(v4[3]), Number(v4[4])]);
    } else if (v6) {
      kind = 1;
      addr = v6;
    } else if (uuid) {
      kind = 2; // mDNS name "<uuid>.local" (Safari / Chrome privacy candidates) → 16 raw bytes
      addr = hexToBytes(uuid.slice(1).join(''));
    } else {
      kind = 3;
      const raw = utf8(c.address).subarray(0, 255);
      addr = concatBytes(new Uint8Array([raw.length]), raw);
    }
    parts.push(type | (kind << 2), ...addr, c.port >> 8, c.port & 0xff);
    const p = c.priority >>> 0;
    parts.push((p >>> 24) & 0xff, (p >>> 16) & 0xff, (p >>> 8) & 0xff, p & 0xff);
  }
  return new Uint8Array(parts);
}

export function decodeEssence(type: 'offer' | 'answer', b: Uint8Array): SdpEssence {
  let o = 0;
  const need = (n: number): void => {
    if (o + n > b.length) throw new Error('truncated handshake data');
  };
  const take = (n: number): Uint8Array => {
    need(n);
    const out = b.subarray(o, o + n);
    o += n;
    return out;
  };
  const u8 = (): number => take(1)[0]!;
  const u16 = (): number => {
    const t = take(2);
    return (t[0]! << 8) | t[1]!;
  };
  const u32 = (): number => {
    const t = take(4);
    return ((t[0]! << 24) | (t[1]! << 16) | (t[2]! << 8) | t[3]!) >>> 0;
  };
  const flags = u8();
  const setup = SETUPS[flags & 3];
  if (!setup) throw new Error('invalid setup role');
  const cred = (packed: boolean): string => {
    const bytes = take(u8());
    return packed ? bytesToBase64(bytes) : fromUtf8(bytes);
  };
  const ufrag = cred((flags & 4) !== 0);
  const pwd = cred((flags & 8) !== 0);
  const fingerprint = take(32).slice();
  const sctpPort = u16();
  const maxMessageSize = u32();
  const count = u8();
  const candidates: PackedCandidate[] = [];
  for (let i = 0; i < count; i++) {
    const head = u8();
    const t = TYPES[head & 3]!;
    const kind = (head >> 2) & 3;
    let address: string;
    if (kind === 0) address = Array.from(take(4)).join('.');
    else if (kind === 1) address = formatIpv6(take(16));
    else if (kind === 2) {
      const h = bytesToHex(take(16));
      address = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}.local`;
    } else address = fromUtf8(take(u8()));
    const port = u16();
    const priority = u32();
    candidates.push({ type: t, address, port, priority });
  }
  if (!/^[A-Za-z0-9+/]{4,256}$/.test(ufrag) || !/^[A-Za-z0-9+/]{22,256}$/.test(pwd)) throw new Error('invalid ICE credentials');
  for (const c of candidates) if (!/^[A-Za-z0-9.:\-]+$/.test(c.address)) throw new Error('invalid candidate address');
  return { type, ufrag, pwd, fingerprint, setup, sctpPort, maxMessageSize, candidates };
}

/** Rebuild a complete SDP for setRemoteDescription. */
export function buildSdp(e: SdpEssence): string {
  const fp = bytesToHex(e.fingerprint)
    .toUpperCase()
    .replace(/(..)(?=.)/g, '$1:');
  const lines = [
    'v=0',
    'o=- 4611731400430051336 2 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    'a=group:BUNDLE 0',
    'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
  ];
  e.candidates.forEach((c, i) => {
    let l = `a=candidate:${i + 1} 1 udp ${c.priority} ${c.address} ${c.port} typ ${c.type}`;
    if (c.type !== 'host') l += c.address.includes(':') && !c.address.endsWith('.local') ? ' raddr :: rport 0' : ' raddr 0.0.0.0 rport 0';
    lines.push(l);
  });
  lines.push(
    'a=end-of-candidates',
    `a=ice-ufrag:${e.ufrag}`,
    `a=ice-pwd:${e.pwd}`,
    'a=ice-options:trickle',
    `a=fingerprint:sha-256 ${fp}`,
    `a=setup:${e.setup}`,
    'a=mid:0',
    `a=sctp-port:${e.sctpPort}`,
    `a=max-message-size:${e.maxMessageSize}`,
  );
  return lines.join('\r\n') + '\r\n';
}

const MAX_RECORD_BYTES = 8192;

type ByteTransform = { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array> };

async function pipe(bytes: Uint8Array, stream: ByteTransform): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();
  // a typed array works everywhere (Node's implementation rejects a bare ArrayBuffer)
  const written = writer.write(new Uint8Array(toArrayBuffer(bytes))).then(() => writer.close());
  const read = (async (): Promise<Uint8Array> => {
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      // a handshake record is a few hundred bytes; anything huge is a decompression bomb
      if (total > MAX_RECORD_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new Error('handshake data too large');
      }
      chunks.push(value);
    }
    return concatBytes(...chunks);
  })();
  // a failed write must not leave the reader waiting forever
  written.catch(() => reader.cancel().catch(() => undefined));
  const [, out] = await Promise.all([written, read]);
  return out;
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'function') throw new Error('Dieser Browser kann komprimierte Verbindungs-Codes nicht lesen.');
  return pipe(bytes, new DecompressionStream('deflate-raw') as unknown as ByteTransform);
}

const VERSION = 1;
const PREFIX = { offer: 'RDO1.', answer: 'RDA1.' } as const;

/**
 * Pack a local description into the QR / copy-paste string.
 *
 * The record is never compressed: it consists almost entirely of random data (fingerprint, ICE credentials,
 * mDNS uuids), so deflate gains nothing — but a compressed blob could not be read by a browser without
 * DecompressionStream (Safari before 16.4), and the two phones need not run the same engine. Reading blobs with
 * the "deflated" header bit stays supported.
 */
export async function packSdp(type: 'offer' | 'answer', sdp: string): Promise<string> {
  const raw = encodeEssence(extractSdp(type, sdp));
  return PREFIX[type] + bytesToBase64Url(concatBytes(new Uint8Array([VERSION]), raw));
}

/** Which kind of handshake blob a scanned / pasted text is (null = not one). */
export function manualBlobKind(text: string): 'offer' | 'answer' | null {
  const t = text.trim();
  if (t.startsWith(PREFIX.offer)) return 'offer';
  if (t.startsWith(PREFIX.answer)) return 'answer';
  return null;
}

/** Unpack a blob into an SDP. Throws on malformed input or when the kind does not match `expect`. */
export async function unpackSdp(blob: string, expect: 'offer' | 'answer'): Promise<{ type: 'offer' | 'answer'; sdp: string; essence: SdpEssence }> {
  const t = blob.trim();
  const kind = manualBlobKind(t);
  if (!kind) throw new Error('not a handshake code');
  if (kind !== expect) throw new Error(expect === 'offer' ? 'expected an offer code but got an answer code' : 'expected an answer code but got an offer code');
  const bytes = base64ToBytes(t.slice(PREFIX[kind].length));
  if (bytes.length < 2 || (bytes[0]! & 0x0f) !== VERSION) throw new Error('unsupported handshake code version');
  const body = (bytes[0]! & 0x10) !== 0 ? await inflateRaw(bytes.subarray(1)) : bytes.subarray(1);
  const essence = decodeEssence(kind, body);
  return { type: kind, sdp: buildSdp(essence), essence };
}
