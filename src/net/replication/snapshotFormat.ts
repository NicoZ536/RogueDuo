/**
 * Binary snapshot codec for the unreliable channel.
 *
 * LOSS MODEL — every datagram is self-contained and at most MAX_DATAGRAM bytes:
 *   • A snapshot is split into `parts` datagrams. Entities are sorted by id; each part covers a contiguous id
 *     range [idLo, idHi] and the ranges of all parts tile 1..65535. An id inside a part's range that is not
 *     listed in that part does not exist any more → removal needs no extra message and no acknowledgement.
 *   • A lost part only means "no news for that id range in this tick"; all other parts are applied as usual.
 *     Nothing refers to earlier datagrams except the *sleep* marker below.
 *   • Sleep: an entity whose encoded state did not change for REPEAT consecutive sends is afterwards listed with
 *     a single marker byte ("still there, unchanged"). Every entity is sent in full again at least every
 *     REFRESH snapshots (staggered by id), so a receiver that missed all REPEAT copies heals within ~1 s.
 *   • maxHp is sent on first sight, when it changes (REPEAT times) and with every refresh; hp travels as an
 *     8 bit fraction of it.
 *
 * Datagram layout (little endian):
 *   0 tag u8 (BinTag.Snapshot) · 1 version u8 · 2 tick u32 · 6 time u32 (1/10000 s) · 10 part u8 · 11 parts u8 ·
 *   12 roomId u8 · 13 playerEnt[2] u16 · 17 ackSeq[2] u32 · 25 soulEnergy u8 (×2) · 26 bossHp u8 (255 = none) ·
 *   27 idLo u16 · 29 idHi u16 · 31 entry count u16 · 33 entries …
 * Entry: id delta (varuint, relative to the previous entry; first: relative to idLo − 1), then
 *   sleep:  1 byte  kind | 0x10
 *   full:   2 bytes kind | field bits, def varuint, x i16, y i16 (1/64 m), then the optional fields in bit order:
 *           z i8 (1/8 m) · facing u8 (1/256 turn) · hp u8 (fraction) · shield u8 (1/127 of maxHp) ·
 *           anim u8 + animSeq u8 + animDur u8 (1/40 s) · flags varuint · status varuint · owner u16 ·
 *           scale u16 (1/256) · extra varuint · maxHp f32
 * Field sets per kind: Player / Enemy / Summon / Prop carry everything; Projectile / Zone / Pickup /
 * Interactable / Npc never carry hp, maxHp, shield or status (decoded as 0).
 *
 * Neither encode nor decode allocate in steady state (buffers, views and entity objects are reused).
 * This file holds the shared wire constants; see snapshotEncoder.ts / snapshotDecoder.ts.
 */
import { EntKind } from '../../sim/api';

export const MAX_DATAGRAM = 1100;
export const SNAPSHOT_VERSION = 1;
export const HEADER = 33;
export const TAU = Math.PI * 2;

export const F_SLEEP = 1 << 4;
export const F_Z = 1 << 5;
export const F_FACING = 1 << 6;
export const F_HP = 1 << 7;
export const F_SHIELD = 1 << 8;
export const F_ANIM = 1 << 9;
export const F_FLAGS = 1 << 10;
export const F_STATUS = 1 << 11;
export const F_OWNER = 1 << 12;
export const F_SCALE = 1 << 13;
export const F_EXTRA = 1 << 14;
export const F_MAXHP = 1 << 15;
export const F_ALL = F_Z | F_FACING | F_HP | F_SHIELD | F_ANIM | F_FLAGS | F_STATUS | F_OWNER | F_SCALE | F_EXTRA | F_MAXHP;
export const F_NO_HEALTH = F_ALL & ~(F_HP | F_SHIELD | F_MAXHP | F_STATUS);

/** Allowed optional fields per entity kind (index = EntKind). */
export const KIND_MASK = new Int32Array(16).fill(F_ALL);
KIND_MASK[EntKind.Projectile] = F_NO_HEALTH;
KIND_MASK[EntKind.Zone] = F_NO_HEALTH;
KIND_MASK[EntKind.Pickup] = F_NO_HEALTH;
KIND_MASK[EntKind.Interactable] = F_NO_HEALTH;
KIND_MASK[EntKind.Npc] = F_NO_HEALTH;

/** maxHp assumed by the decoder while the real value has not arrived yet (keeps hp/maxHp ratios intact). */
export const UNKNOWN_MAX_HP = 100;

export const POS_SCALE = 64;
export const POS_MIN = -32768 / POS_SCALE;
export const POS_MAX = 32767 / POS_SCALE;

export type DatagramSink = (datagram: Uint8Array) => void;

export interface SnapshotPart {
  tick: number;
  /** 0-based index and total number of datagrams of this snapshot. */
  part: number;
  parts: number;
  /** Entity id range this datagram is authoritative for (inclusive). */
  idLo: number;
  idHi: number;
  /**
   * Ids (first `keepCount` entries of `keep`) that the datagram lists as alive-but-unchanged while the decoder
   * has never seen their full state (it was lost). They are not in the decoded entity list, but they must NOT be
   * treated as removed — the periodic refresh delivers them within a second.
   */
  keep?: Uint16Array;
  keepCount?: number;
}

/** Highest valid EntKind value on the wire. */
export const KIND_MAX = EntKind.Npc;

