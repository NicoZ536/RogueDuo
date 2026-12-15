/**
 * RoomLayout wire format for the reliable JSON channel: the tile array (w·h bytes, mostly long runs of floor /
 * wall) is run-length encoded as [count 1..255][tile] pairs and base64 encoded; everything else stays JSON.
 */
import type { WireRoomLayout } from '../api';
import type { RoomLayout } from '../../sim/api';
import { base64ToBytes, bytesToBase64 } from '../util/bytes';

export function rleEncode(data: Uint8Array): Uint8Array {
  // worst case (no runs) doubles the size
  const out = new Uint8Array(data.length * 2);
  let o = 0;
  let i = 0;
  while (i < data.length) {
    const v = data[i]!;
    let run = 1;
    while (run < 255 && i + run < data.length && data[i + run] === v) run++;
    out[o++] = run;
    out[o++] = v;
    i += run;
  }
  return out.slice(0, o);
}

/** @param expectedLength when given, the decoded size must match exactly (throws otherwise). */
export function rleDecode(rle: Uint8Array, expectedLength?: number): Uint8Array {
  if (rle.length % 2 !== 0) throw new Error('RLE data has odd length');
  let total = 0;
  for (let i = 0; i < rle.length; i += 2) {
    if (rle[i] === 0) throw new Error('RLE run of length 0');
    total += rle[i]!;
  }
  if (expectedLength !== undefined && total !== expectedLength) throw new Error(`RLE length mismatch: ${total} instead of ${expectedLength}`);
  const out = new Uint8Array(total);
  let o = 0;
  for (let i = 0; i < rle.length; i += 2) {
    const run = rle[i]!;
    out.fill(rle[i + 1]!, o, o + run);
    o += run;
  }
  return out;
}

export function encodeLayout(layout: RoomLayout): WireRoomLayout {
  const { tiles, ...rest } = layout;
  return { ...rest, tilesRle: bytesToBase64(rleEncode(tiles)) };
}

/** Throws when the tile data does not match w·h (corrupt or hostile message). */
export function decodeLayout(wire: WireRoomLayout): RoomLayout {
  const { tilesRle, ...rest } = wire;
  const w = rest.w | 0;
  const h = rest.h | 0;
  if (w <= 0 || h <= 0 || w * h > 1_000_000) throw new Error('invalid room size');
  const tiles = rleDecode(base64ToBytes(tilesRle), w * h);
  return { ...rest, tiles };
}
