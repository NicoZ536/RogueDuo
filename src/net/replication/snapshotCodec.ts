/**
 * Binary snapshot codec for the unreliable channel — public entry point.
 * Wire format and loss model: snapshotFormat.ts. Implementation: snapshotEncoder.ts / snapshotDecoder.ts.
 */
import type { Snapshot } from '../../sim/api';
import { SnapshotDecoder } from './snapshotDecoder';
import { SnapshotEncoder } from './snapshotEncoder';
import type { DatagramSink, SnapshotPart } from './snapshotFormat';

export { MAX_DATAGRAM, POS_MAX, POS_MIN, POS_SCALE, SNAPSHOT_VERSION, UNKNOWN_MAX_HP } from './snapshotFormat';
export type { DatagramSink, SnapshotPart } from './snapshotFormat';
export { SnapshotEncoder } from './snapshotEncoder';
export type { EncoderOptions } from './snapshotEncoder';
export { SnapshotDecoder } from './snapshotDecoder';

let defaultEncoder: SnapshotEncoder | null = null;
let defaultDecoder: SnapshotDecoder | null = null;

/**
 * Encode with a module-level encoder (one stream). `target` receives every datagram (≤ 1100 bytes) synchronously,
 * e.g. `(d) => session.sendBinary(d)`. Use your own SnapshotEncoder for several independent streams and call
 * `resetSnapshotCodec()` when the partner (re)connects.
 */
export function encodeSnapshot(snap: Snapshot, target: DatagramSink): number {
  if (!defaultEncoder) defaultEncoder = new SnapshotEncoder();
  return defaultEncoder.encode(snap, target);
}

/** Decode one datagram with a module-level decoder. See SnapshotDecoder.decode. */
export function decodeSnapshot(buffer: ArrayBuffer | Uint8Array, outSnapshot: Snapshot): SnapshotPart | null {
  if (!defaultDecoder) defaultDecoder = new SnapshotDecoder();
  return defaultDecoder.decode(buffer, outSnapshot);
}

/** Reset the module-level encoder and decoder (new session / reconnect). */
export function resetSnapshotCodec(): void {
  defaultEncoder?.reset();
  defaultDecoder?.reset();
}
