/**
 * Hostile / damaged input for everything that parses bytes or text from the other device:
 * snapshot datagrams, reliable frames, signaling messages, QR handshake blobs, layouts.
 * Nothing here may throw past the decoder, hang, or leave a decoder unusable for the valid data that follows.
 */
import { describe, expect, it } from 'vitest';
import { BinTag } from '../../../src/net/api';
import { SyntheticScene } from '../../../src/net/harnessScene';
import { ReliableLayer } from '../../../src/net/reliable';
import { SnapshotInterpolator, createFrameView } from '../../../src/net/replication/interpolator';
import { decodeLayout } from '../../../src/net/replication/layoutCodec';
import { SnapshotDecoder, SnapshotEncoder, type SnapshotPart } from '../../../src/net/replication/snapshotCodec';
import { packSdp, unpackSdp } from '../../../src/net/signaling/sdpPack';
import { isSignalMsg } from '../../../src/net/signaling/types';
import { parseTicket } from '../../../src/net/ticket';
import { createSnapshot, type SnapEntity, type Snapshot } from '../../../src/sim/api';
import { Rng } from '../../../src/shared/rng';

function encodeAll(enc: SnapshotEncoder, snap: Snapshot): Uint8Array[] {
  const out: Uint8Array[] = [];
  enc.encode(snap, (d) => out.push(d.slice()));
  return out;
}

/** Reference client: applies datagrams with the range semantics of the wire format. */
class World {
  readonly ents = new Map<number, SnapEntity>();
  readonly dec = new SnapshotDecoder();
  readonly scratch = createSnapshot();
  apply(d: Uint8Array): SnapshotPart | null {
    const info = this.dec.decode(d, this.scratch);
    if (!info) return null;
    const alive = new Set<number>();
    for (let i = 0; i < this.scratch.count; i++) {
      const e = this.scratch.ents[i]!;
      alive.add(e.id);
      this.ents.set(e.id, { ...e });
    }
    for (let i = 0; i < (info.keepCount ?? 0); i++) alive.add(info.keep![i]!);
    for (const id of Array.from(this.ents.keys())) if (id >= info.idLo && id <= info.idHi && !alive.has(id)) this.ents.delete(id);
    return info;
  }
}

function expectMatchesScene(world: World, snap: Snapshot): void {
  expect(world.ents.size).toBe(snap.count);
  for (let i = 0; i < snap.count; i++) {
    const want = snap.ents[i]!;
    const got = world.ents.get(want.id);
    expect(got, `entity ${want.id}`).toBeDefined();
    expect(got!.kind).toBe(want.kind);
    expect(got!.def).toBe(want.def);
    expect(Math.abs(got!.x - want.x)).toBeLessThanOrEqual(1 / 128 + 1e-9);
    expect(Math.abs(got!.y - want.y)).toBeLessThanOrEqual(1 / 128 + 1e-9);
    expect(got!.animSeq).toBe(want.animSeq & 255);
    if (want.maxHp > 0 && got!.maxHp > 0) expect(Math.abs(got!.hp - want.hp)).toBeLessThanOrEqual(want.maxHp / 255 + 1e-6);
  }
}

function finiteEntity(e: SnapEntity): boolean {
  return (
    Number.isInteger(e.id) &&
    e.id >= 1 &&
    e.id <= 65535 &&
    e.kind >= 0 &&
    e.kind <= 8 &&
    [e.x, e.y, e.z, e.facing, e.hp, e.maxHp, e.shield, e.animDur, e.scale, e.extra, e.flags, e.status, e.owner, e.def].every((v) => Number.isFinite(v))
  );
}

describe('snapshot decoder: hostile and damaged datagrams', () => {
  it('random bytes of any length never throw and never yield non-finite entity data', () => {
    const rng = new Rng(1234);
    const dec = new SnapshotDecoder();
    const out = createSnapshot();
    let accepted = 0;
    for (let k = 0; k < 20000; k++) {
      const len = rng.int(0, 1400);
      const b = new Uint8Array(len);
      for (let i = 0; i < len; i++) b[i] = rng.int(0, 255);
      if (len > 1 && rng.chance(0.9)) {
        b[0] = BinTag.Snapshot;
        b[1] = 1;
      }
      if (len > 32 && rng.chance(0.7)) {
        // plausible header: part < parts, sane id range, small entry count
        b[10] = 0;
        b[11] = 1;
        b[27] = 1;
        b[28] = 0;
        b[29] = 255;
        b[30] = 255;
        b[31] = rng.int(0, 40);
        b[32] = 0;
      }
      let part: SnapshotPart | null = null;
      expect(() => {
        part = dec.decode(b, out);
      }).not.toThrow();
      if (part) {
        accepted++;
        expect(out.count).toBeLessThanOrEqual(65535);
        for (let i = 0; i < out.count; i++) expect(finiteEntity(out.ents[i]!)).toBe(true);
        expect(Number.isFinite(out.time)).toBe(true);
      } else {
        expect(out.count).toBe(0);
      }
    }
    expect(accepted).toBeGreaterThan(0); // some random bodies do parse — and are harmless
    expect(dec.stats.malformed).toBeGreaterThan(1000);
  });

  it('every truncation and bit flip of real datagrams is survived, and the valid stream decodes correctly afterwards', () => {
    const rng = new Rng(77);
    const scene = new SyntheticScene({ seed: 5 });
    const enc = new SnapshotEncoder();
    const world = new World();
    const snap = createSnapshot();
    const next = (): Uint8Array[] => {
      for (let i = 0; i < 3; i++) scene.step();
      scene.write(snap);
      return encodeAll(enc, snap);
    };
    for (let i = 0; i < 5; i++) for (const d of next()) world.apply(d);
    const scratch = createSnapshot();
    for (let round = 0; round < 60; round++) {
      const good = next();
      for (const d of good) {
        // truncated at every length
        if (round < 3) for (let len = 0; len < d.length; len++) expect(() => world.dec.decode(d.subarray(0, len), scratch)).not.toThrow();
        // damaged copies (1–6 flipped bits anywhere, header included)
        for (let m = 0; m < 25; m++) {
          const bad = d.slice();
          const flips = rng.int(1, 6);
          for (let f = 0; f < flips; f++) bad[rng.int(0, bad.length - 1)]! ^= 1 << rng.int(0, 7);
          expect(() => world.apply(bad)).not.toThrow();
        }
        // an oversized datagram with a valid prefix
        const big = new Uint8Array(5000);
        big.set(d);
        expect(() => world.dec.decode(big, scratch)).not.toThrow();
        world.apply(d);
      }
    }
    // the garbage may have confused the picture (forged ticks, ranges, room ids) — the clean stream heals it:
    // every entity is refreshed at least every 20 snapshots
    for (let i = 0; i < 45; i++) for (const d of next()) world.apply(d);
    expectMatchesScene(world, snap);
  });
});

describe('snapshot stream: split snapshots with loss, re-ordering and duplicates', () => {
  it('30 % datagram loss on multi-datagram snapshots: nobody alive is ever reported removed, the picture converges', () => {
    const rng = new Rng(2024);
    // 200 entities and small datagrams → 6+ datagrams per snapshot
    const scene = new SyntheticScene({ seed: 9, enemies: 120, projectiles: 30, pickups: 30, props: 12, zones: 3, npcs: 2 });
    const enc = new SnapshotEncoder({ maxDatagram: 400 });
    const dec = new SnapshotDecoder();
    let wall = 0;
    const interp = new SnapshotInterpolator({ mode: 'client', localPlayer: 1, now: () => wall });
    const frame = createFrameView();
    const snap = createSnapshot();
    const decoded = createSnapshot();
    const persistent = new Set<number>();
    const everRemoved = new Set<number>();
    const shownOnce = new Set<number>();
    let datagrams = 0;
    let lost = 0;
    let parts = 0;
    const late: { at: number; d: Uint8Array }[] = [];
    const feed = (d: Uint8Array): void => {
      const part = dec.decode(d, decoded);
      if (part) interp.push(decoded, part);
    };
    const run = (snapshots: number, lossy: boolean): void => {
      for (let s = 0; s < snapshots; s++) {
        for (let i = 0; i < 3; i++) scene.step();
        scene.write(snap);
        if (persistent.size === 0) for (let i = 0; i < snap.count; i++) if (snap.ents[i]!.id < 1000) persistent.add(snap.ents[i]!.id);
        wall = scene.time + 0.02;
        const ds = encodeAll(enc, snap);
        parts += ds.length;
        // datagrams delayed from earlier snapshots arrive now (re-ordering across snapshots)
        for (let i = late.length - 1; i >= 0; i--) {
          if (late[i]!.at <= s) {
            feed(late[i]!.d);
            late.splice(i, 1);
          }
        }
        // within a snapshot the parts arrive in random order
        for (let i = ds.length - 1; i > 0; i--) {
          const j = rng.int(0, i);
          [ds[i], ds[j]] = [ds[j]!, ds[i]!];
        }
        for (const d of ds) {
          datagrams++;
          if (lossy && rng.chance(0.3)) {
            lost++;
            continue;
          }
          if (lossy && rng.chance(0.1)) {
            late.push({ at: s + rng.int(1, 3), d });
            continue;
          }
          feed(d);
          if (lossy && rng.chance(0.1)) feed(d); // duplicate
        }
        // two frames per snapshot
        for (let f = 0; f < 2; f++) {
          wall = scene.time + 0.02 + f * 0.025;
          interp.sample(wall, frame);
          for (let i = 0; i < frame.count; i++) shownOnce.add(frame.ents[i]!.id);
          for (const id of frame.removed) everRemoved.add(id);
        }
      }
    };
    run(200, true);
    expect(parts / 200).toBeGreaterThan(5);
    expect(lost).toBeGreaterThan(datagrams * 0.2);
    // entities that exist for the whole session were shown and never reported as removed
    for (const id of persistent) {
      expect(shownOnce.has(id), `persistent entity ${id} shown`).toBe(true);
      expect(everRemoved.has(id), `persistent entity ${id} removed`).toBe(false);
    }
    expect(dec.stats.malformed).toBe(0);
    // clean network again: within the refresh period (+ interpolation delay) the view equals the host state
    late.length = 0;
    run(40, false);
    const shown = new Map<number, number>();
    for (let i = 0; i < frame.count; i++) shown.set(frame.ents[i]!.id, frame.ents[i]!.x);
    for (const id of persistent) expect(shown.has(id), `persistent entity ${id} visible at the end`).toBe(true);
    // no ghosts: everything shown exists on the host now or did within the last half second (projectiles)
    const hostIds = new Set<number>();
    for (let i = 0; i < snap.count; i++) hostIds.add(snap.ents[i]!.id);
    let ghosts = 0;
    for (const id of shown.keys()) if (!hostIds.has(id) && id < 1000) ghosts++;
    expect(ghosts).toBe(0);
    expect(shown.size).toBeGreaterThanOrEqual(persistent.size);
    expect(shown.size).toBeLessThanOrEqual(snap.count + 30); // + projectiles that are still inside the display delay
  });
});

describe('reliable layer: hostile frames and arbitrary reconnect patterns', () => {
  it('random frames never throw; forged headers cannot deliver out of order or twice', () => {
    const rng = new Rng(5);
    const r = new ReliableLayer();
    const alphabet = 'CMF0123456789,|-{}":.eE+ xyz\u0000\n';
    let delivered = 0;
    for (let k = 0; k < 50000; k++) {
      let frame = '';
      const len = rng.int(0, 40);
      for (let i = 0; i < len; i++) frame += alphabet[rng.int(0, alphabet.length - 1)]!;
      let res: ReturnType<ReliableLayer['receive']> = null;
      expect(() => {
        res = r.receive(frame);
      }).not.toThrow();
      const got = res as ReturnType<ReliableLayer['receive']>;
      if (got && got.kind === 'message') {
        delivered++;
        expect(got.n).toBe(delivered); // strictly 1, 2, 3, … whatever the frames claim
      }
    }
    expect(r.ack).toBe(delivered);
    // absurd fragment announcements do not allocate or stall
    const fresh = new ReliableLayer({ maxQueuedChars: 1000 });
    expect(fresh.receive('F1,0,0,100000|' + 'x'.repeat(600))).toBeNull();
    expect(fresh.receive('F1,0,1,100000|' + 'x'.repeat(600))).toBeNull(); // over the limit → train dropped
    expect(fresh.receive('M1,0|{"m":"chat","text":"ok"}')).toMatchObject({ kind: 'message', n: 1 }); // still usable
    expect(fresh.receive('F2,0,5,3|zzz')).toBeNull(); // index ≥ count
    expect(fresh.receive('F2,0,0,0|zzz')).toBeNull();
    expect(fresh.receive('F2,0,-1,2|zzz')).toBeNull();
    expect(fresh.receive('M-5,0|x')).toBeNull();
    expect(fresh.receive('M1e99,0|x')).toBeNull();
    expect(fresh.receive('MNaN,NaN|x')).toBeNull();
    expect(fresh.ack).toBe(1);
  });

  it('property: any mix of drops, link changes with full resends and duplicated frames delivers every message exactly once, in order', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rng = new Rng(seed);
      const a = new ReliableLayer({ chunkChars: 40 });
      const b = new ReliableLayer({ chunkChars: 40 });
      const got: string[] = [];
      const sent: string[] = [];
      let wire: string[] = []; // frames a → b in flight on the current link
      let back: string[] = []; // frames b → a (acks ride on control frames)
      let linkUp = true;
      const deliverSome = (): void => {
        const n = rng.int(0, wire.length);
        for (const f of wire.splice(0, n)) {
          const r = b.receive(f);
          if (r && r.kind === 'message') got.push(r.json);
          if (rng.chance(0.2)) {
            const again = b.receive(f); // the very same frame once more
            expect(again === null || again.kind === 'control').toBe(true);
          }
        }
        if (rng.chance(0.5)) back.push(b.control('{}'));
        const m = rng.int(0, back.length);
        for (const f of back.splice(0, m)) a.receive(f);
      };
      for (let step = 0; step < 400; step++) {
        const roll = rng.next();
        if (roll < 0.5) {
          const text = `m${sent.length}:` + 'ä😀x'.repeat(rng.int(0, 40));
          sent.push(text);
          const n = a.push(text);
          if (linkUp) a.framesFor(n, (f) => wire.push(f));
        } else if (roll < 0.85) {
          if (linkUp) deliverSome();
        } else if (roll < 0.93) {
          // the link dies: everything in flight is gone (also half-sent fragment trains)
          linkUp = false;
          wire = [];
          back = [];
        } else if (!linkUp) {
          // new link: the whole unacknowledged tail is sent again
          linkUp = true;
          a.receive(b.control('{}')); // welcome/hello carry the ack
          a.resend((f) => wire.push(f));
        }
      }
      if (!linkUp) {
        a.receive(b.control('{}'));
        a.resend((f) => wire.push(f));
      }
      for (const f of wire) {
        const r = b.receive(f);
        if (r && r.kind === 'message') got.push(r.json);
      }
      a.receive(b.control('{}'));
      expect(got, `seed ${seed}`).toEqual(sent);
      expect(a.pending, `seed ${seed}`).toBe(0);
    }
  });
});

describe('signaling payloads, tickets, handshake blobs and layouts from untrusted sources', () => {
  it('isSignalMsg accepts only well-formed messages (fuzzed objects never throw)', () => {
    const rng = new Rng(9);
    const values: unknown[] = [null, undefined, 0, 1, -1, NaN, '', 'join', 'x'.repeat(30000), [], {}, [1, 2], { candidate: 5 }, true, { toString: null }];
    const keys = ['s', 'peer', 'name', 'build', 'resume', 'sdp', 'cand', 'reason', '__proto__', 'constructor'];
    const kinds = ['join', 'offer', 'answer', 'ice', 'reject', 'bye', 'evil'];
    let ok = 0;
    for (let k = 0; k < 20000; k++) {
      const o: Record<string, unknown> = {};
      if (rng.chance(0.8)) o.s = rng.pick(kinds);
      if (rng.chance(0.8)) o.peer = rng.chance(0.7) ? 'abc.1' : rng.pick(values);
      for (const key of keys.slice(2)) if (rng.chance(0.4)) o[key] = rng.pick(values);
      let res = false;
      expect(() => {
        res = isSignalMsg(o);
      }).not.toThrow();
      if (res) {
        ok++;
        expect(typeof o.s).toBe('string');
        expect(typeof o.peer).toBe('string');
        if (o.s === 'offer' || o.s === 'answer') expect(typeof o.sdp).toBe('string');
        if (o.s === 'join') expect(typeof o.name === 'string' && typeof o.build === 'string').toBe(true);
      }
    }
    expect(ok).toBeGreaterThan(0);
    for (const v of values) expect(isSignalMsg(v)).toBe(false);
    expect(isSignalMsg({ s: 'ice', peer: 'p.1', cand: { candidate: 'x'.repeat(5000) } })).toBe(false);
    expect(isSignalMsg({ s: 'offer', peer: 'p.1', sdp: 'x'.repeat(20000) })).toBe(false);
  });

  it('parseTicket never throws and never returns a malformed ticket', () => {
    const rng = new Rng(31);
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcxyz01OI-_ .?&#=j%/:\u00e4\u{1f600}';
    for (let k = 0; k < 20000; k++) {
      let text = '';
      const len = rng.int(0, 60);
      for (let i = 0; i < len; i++) text += chars[rng.int(0, chars.length - 1)]!;
      if (rng.chance(0.3)) text = 'https://x.test/?j=' + text;
      const t = parseTicket(text);
      if (t) {
        expect(t.code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
        if (t.secret !== undefined) expect(t.secret).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
      }
    }
    for (const bad of [null, undefined, 5, {}, []]) expect(parseTicket(bad as unknown as string)).toBeNull();
  });

  it('damaged QR handshake blobs are refused or rebuilt into a clean SDP — no line can be injected', async () => {
    const sdp = [
      'v=0',
      'o=- 46117 2 IN IP4 127.0.0.1',
      's=-',
      't=0 0',
      'a=group:BUNDLE 0',
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
      'c=IN IP4 0.0.0.0',
      'a=candidate:1 1 udp 2113937151 6ba7b810-9dad-11d1-80b4-00c04fd430c8.local 54321 typ host generation 0',
      'a=candidate:2 1 udp 1677729535 203.0.113.7 61000 typ srflx raddr 0.0.0.0 rport 0',
      'a=ice-ufrag:Ab3d',
      'a=ice-pwd:abcdefghijklmnopqrstuvwx',
      'a=fingerprint:sha-256 ' + Array.from({ length: 32 }, (_, i) => (i * 7 + 16).toString(16).padStart(2, '0').toUpperCase()).join(':'),
      'a=setup:actpass',
      'a=mid:0',
      'a=sctp-port:5000',
      'a=max-message-size:262144',
      '',
    ].join('\r\n');
    const blob = await packSdp('offer', sdp);
    const rng = new Rng(404);
    const b64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const allowed = /^(v=0|o=- \d+ \d+ IN IP4 127\.0\.0\.1|s=-|t=0 0|a=group:BUNDLE 0|a=msid-semantic: WMS|m=application 9 UDP\/DTLS\/SCTP webrtc-datachannel|c=IN IP4 0\.0\.0\.0|a=candidate:\d+ 1 udp \d+ [A-Za-z0-9.:-]+ \d+ typ (host|srflx|prflx|relay)( raddr (0\.0\.0\.0|::) rport 0)?|a=end-of-candidates|a=ice-ufrag:[A-Za-z0-9+/]+|a=ice-pwd:[A-Za-z0-9+/]+|a=ice-options:trickle|a=fingerprint:sha-256 [0-9A-F:]{95}|a=setup:(actpass|active|passive)|a=mid:0|a=sctp-port:\d+|a=max-message-size:\d+)$/;
    let accepted = 0;
    let refused = 0;
    for (let k = 0; k < 3000; k++) {
      const chars = blob.split('');
      const edits = rng.int(1, 5);
      for (let e = 0; e < edits; e++) {
        const pos = rng.int(5, chars.length - 1);
        const roll = rng.next();
        if (roll < 0.6) chars[pos] = b64[rng.int(0, 63)]!;
        else if (roll < 0.8) chars.splice(pos, 1);
        else chars.splice(pos, 0, b64[rng.int(0, 63)]!);
      }
      const mutated = chars.join('');
      try {
        const out = await unpackSdp(mutated, 'offer');
        accepted++;
        const lines = out.sdp.split('\r\n');
        expect(lines.pop()).toBe('');
        for (const l of lines) expect(l, `line from blob ${mutated}`).toMatch(allowed);
        expect(out.essence.candidates.length).toBeLessThanOrEqual(255);
      } catch (err) {
        refused++;
        expect(err).toBeInstanceOf(Error);
      }
    }
    expect(refused).toBeGreaterThan(100);
    expect(accepted).toBeGreaterThan(100); // e.g. a changed port or fingerprint byte: valid SDP, ICE/DTLS will simply fail
    for (const junk of ['', 'RDO1.', 'RDO1.!!!', 'RDO1.' + 'A'.repeat(20000), 'RDA1.AAAA', 'https://example.org/?j=ABCDEF']) {
      await expect(unpackSdp(junk, 'offer')).rejects.toBeInstanceOf(Error);
    }
  });

  it('hostile layouts throw a plain Error instead of allocating or looping', () => {
    const base = { roomId: 1, w: 4, h: 4 } as never as Parameters<typeof decodeLayout>[0];
    const cases: Record<string, unknown>[] = [
      { tilesRle: '' },
      { tilesRle: 'AAAA' },
      { tilesRle: '!!!not base64!!!' },
      { w: 1e9, h: 1e9, tilesRle: '' },
      { w: -3, h: 4, tilesRle: '' },
      { w: NaN, h: 4, tilesRle: '' },
      { w: 4, h: 4, tilesRle: 'DwE=' }, // one run of 15 for 16 tiles
      { w: 4, h: 4, tilesRle: 'EAEB' }, // odd number of RLE bytes
      { w: 4, h: 4, tilesRle: 'AAEQAQ==' }, // run of length 0
      { w: 4, h: 4, tilesRle: 12345 },
      { w: 100000, h: 100000, tilesRle: '/wA=' },
    ];
    for (const c of cases) expect(() => decodeLayout({ ...(base as object), ...c } as never)).toThrow(Error);
    // a correct one for comparison: 16 × tile 1
    const ok = decodeLayout({ ...(base as object), tilesRle: 'EAE=' } as never);
    expect(ok.tiles.length).toBe(16);
  });
});
