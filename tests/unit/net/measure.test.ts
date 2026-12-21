/**
 * Measurements quoted in docs/NETWORKING.md (run with `--reporter verbose` to see the printed numbers), each
 * guarded by a budget so a regression fails the build:
 *   • bandwidth of a 60-entity scene: 20 Hz snapshots + 30 Hz inputs
 *   • encode / decode time per snapshot
 *   • QR payload sizes: join link and offline handshake blobs
 * The scene is the synthetic one from src/net/harnessScene.ts (the same the Chromium e2e test streams over a real
 * data channel), not the game simulation.
 */
import { describe, expect, it } from 'vitest';
import { SyntheticScene } from '../../../src/net/harnessScene';
import { qrMatrix } from '../../../src/net/qr';
import { InputDecoder, InputEncoder, quantizeInput } from '../../../src/net/replication/inputCodec';
import { SnapshotDecoder, SnapshotEncoder } from '../../../src/net/replication/snapshotCodec';
import { packSdp } from '../../../src/net/signaling/sdpPack';
import { buildJoinUrl, generateTicket } from '../../../src/net/ticket';
import { createSnapshot, type PlayerInput } from '../../../src/sim/api';

const SNAPSHOT_HZ = 20;
const INPUT_HZ = 30;
/** IPv4 20 + UDP 8 + DTLS 1.2 AES-GCM record 29 + SCTP common header 12 + DATA chunk header 16. */
const WIRE_OVERHEAD = 85;

describe('measurements: 60-entity scene', () => {
  it('bandwidth at 20 Hz snapshots + 30 Hz inputs stays within budget', () => {
    const scene = new SyntheticScene();
    expect(scene.entityCount).toBe(60);
    const enc = new SnapshotEncoder();
    const snap = createSnapshot();
    const seconds = 60;
    let maxSnapshot = 0;
    let maxDatagram = 0;
    for (let s = 0; s < seconds * SNAPSHOT_HZ; s++) {
      for (let i = 0; i < 60 / SNAPSHOT_HZ; i++) scene.step();
      scene.write(snap);
      let bytes = 0;
      enc.encode(snap, (d) => {
        bytes += d.length;
        if (d.length > maxDatagram) maxDatagram = d.length;
      });
      if (bytes > maxSnapshot) maxSnapshot = bytes;
    }
    const st = enc.stats;
    const snapBps = st.bytes / seconds;
    const dgramsPerSec = st.datagrams / seconds;

    const inEnc = new InputEncoder();
    const input: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
    let inBytes = 0;
    for (let tick = 1; tick <= seconds * 60; tick++) {
      input.seq = tick;
      input.mx = Math.cos(tick / 40);
      input.my = Math.sin(tick / 40);
      input.buttons = tick % 50 < 5 ? 1 : 0;
      input.ax = tick % 100 < 20 ? Math.cos(tick / 10) : 0;
      input.ay = tick % 100 < 20 ? Math.sin(tick / 10) : 0;
      quantizeInput(input);
      if (tick % (60 / INPUT_HZ) === 0) inBytes += inEnc.encode(input).length;
    }
    const inBps = inBytes / seconds;
    const wireDown = snapBps + dgramsPerSec * WIRE_OVERHEAD;
    const wireUp = inBps + INPUT_HZ * WIRE_OVERHEAD;
    console.info(
      `[measure] 60 entities @ ${SNAPSHOT_HZ} Hz: ${(st.bytes / st.snapshots).toFixed(0)} B/snapshot avg, ${maxSnapshot} B max, ${(st.datagrams / st.snapshots).toFixed(2)} datagrams/snapshot, largest datagram ${maxDatagram} B ` +
        `→ snapshots ${(snapBps / 1000).toFixed(1)} kB/s payload (≈ ${(wireDown / 1000).toFixed(1)} kB/s on the wire); ` +
        `inputs @ ${INPUT_HZ} Hz: ${(inBytes / (seconds * INPUT_HZ)).toFixed(0)} B/packet → ${(inBps / 1000).toFixed(2)} kB/s payload (≈ ${(wireUp / 1000).toFixed(1)} kB/s on the wire); ` +
        `sleeping entries ${((st.sleeping / (st.snapshots * 60)) * 100).toFixed(0)} %`,
    );
    expect(maxDatagram).toBeLessThanOrEqual(1100);
    expect(st.datagrams / st.snapshots).toBeLessThan(1.2); // normally one datagram per snapshot
    expect(snapBps).toBeLessThan(14000);
    expect(inBps).toBeLessThan(800);
    expect(wireDown + wireUp).toBeLessThan(20000); // < 160 kbit/s in total
    expect(st.clampedPositions).toBe(0);
    expect(st.truncated).toBe(0);
  });

  it('encode and decode cost per snapshot is far below a frame budget', () => {
    const scene = new SyntheticScene();
    const enc = new SnapshotEncoder();
    const dec = new SnapshotDecoder();
    const snap = createSnapshot();
    const out = createSnapshot();
    const datagrams: Uint8Array[][] = [];
    const rounds = 3000;
    // warm-up (JIT), not measured
    for (let s = 0; s < 300; s++) {
      for (let i = 0; i < 3; i++) scene.step();
      scene.write(snap);
      enc.encode(snap, (d) => dec.decode(d, out));
    }
    let encMs = 0;
    const sink = (d: Uint8Array): void => {
      current.push(d.slice());
    };
    let current: Uint8Array[] = [];
    for (let s = 0; s < rounds; s++) {
      for (let i = 0; i < 3; i++) scene.step();
      scene.write(snap);
      current = [];
      const t0 = performance.now();
      enc.encode(snap, sink);
      encMs += performance.now() - t0;
      datagrams.push(current);
    }
    const t1 = performance.now();
    let decoded = 0;
    for (const ds of datagrams) for (const d of ds) if (dec.decode(d, out)) decoded++;
    const decMs = performance.now() - t1;
    const encUs = (encMs / rounds) * 1000;
    const decUs = (decMs / rounds) * 1000;
    console.info(`[measure] 60 entities: encode ${encUs.toFixed(1)} µs/snapshot (incl. copying the datagram), decode ${decUs.toFixed(1)} µs/snapshot — Node ${process.version}, this machine`);
    expect(decoded).toBe(datagrams.reduce((n, ds) => n + ds.length, 0));
    // generous: CI machines are slow and noisy; a phone has ~16.7 ms per frame and decodes 20 snapshots per second
    expect(encUs).toBeLessThan(1500);
    expect(decUs).toBeLessThan(1500);
  });

  it('input packets: 30 Hz with two redundant records survive two consecutive losses', () => {
    const enc = new InputEncoder();
    const dec = new InputDecoder();
    const input: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
    let delivered = 0;
    let packets = 0;
    for (let tick = 2; tick <= 6000; tick += 2) {
      input.seq = tick;
      const p = enc.encode(input);
      packets++;
      const phase = packets % 10;
      if (phase === 3 || phase === 4) continue; // 20 % loss in pairs
      delivered += dec.decode(p, () => undefined);
    }
    expect(packets).toBe(3000);
    expect(delivered).toBe(packets); // every input arrived although every fifth pair of packets was lost
    expect(dec.stats.lost).toBe(0);
    expect(dec.stats.recovered).toBeGreaterThan(packets * 0.15);
  });
});

describe('measurements: QR payloads', () => {
  const fingerprint = (seed: number): string => Array.from({ length: 32 }, (_, i) => ((i * 37 + seed * 11 + 5) & 255).toString(16).padStart(2, '0').toUpperCase()).join(':');
  const sdpWith = (candidates: string[], setup: string, seed: number): string =>
    [
      'v=0',
      'o=- 5489204729365927104 2 IN IP4 127.0.0.1',
      's=-',
      't=0 0',
      'a=group:BUNDLE 0',
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
      'c=IN IP4 0.0.0.0',
      ...candidates,
      'a=ice-ufrag:Xy3+',
      'a=ice-pwd:abcdEFGHijklMNOPqrst+/12',
      `a=fingerprint:sha-256 ${fingerprint(seed)}`,
      `a=setup:${setup}`,
      'a=mid:0',
      'a=sctp-port:5000',
      'a=max-message-size:262144',
      '',
    ].join('\r\n');
  const MDNS = 'a=candidate:1 1 udp 2113937151 6f1c7e0c-9a2b-4c3d-8e4f-0123456789ab.local 53123 typ host';
  const V4 = 'a=candidate:2 1 udp 2113937151 192.168.178.23 53124 typ host';
  const SRFLX = 'a=candidate:3 1 udp 1677729535 203.0.113.7 53123 typ srflx raddr 0.0.0.0 rport 0';
  const RELAY = 'a=candidate:4 1 udp 41885695 198.51.100.9 61000 typ relay raddr 203.0.113.7 rport 53123';
  const V6 = 'a=candidate:5 1 udp 2113939711 2001:db8::1:2 53125 typ host';
  const V6S = 'a=candidate:6 1 udp 1677732095 2001:db8:aa::77 53126 typ srflx raddr :: rport 0';

  it('join link and offline handshake codes fit QR versions a phone camera reads easily', async () => {
    const rows: string[] = [];
    const measure = (label: string, text: string): number => {
      const modules = qrMatrix(text).length;
      rows.push(`${label}: ${text.length} chars → QR ${modules}×${modules} (version ${(modules - 17) / 4})`);
      return modules;
    };
    const ticket = generateTicket(900);
    const join = measure('join link (GitHub Pages project URL)', buildJoinUrl('https://benutzername.github.io/RogueDuo/', ticket));
    const joinLong = measure('join link (long custom domain + path)', buildJoinUrl('https://spiele.beispiel-domain.example/rogue-duo-eclipse/app/', ticket));
    const code = measure('bare code (typed, shown for reference)', ticket.code);
    const safari = measure('offline code, 1 mDNS candidate (iOS Safari without camera permission)', await packSdp('offer', sdpWith([MDNS], 'actpass', 1)));
    const answer = measure('offline answer, 1 mDNS candidate', await packSdp('answer', sdpWith([MDNS], 'active', 2)));
    const two = measure('offline code, mDNS + srflx (Wi-Fi with internet)', await packSdp('offer', sdpWith([MDNS, SRFLX], 'actpass', 3)));
    const four = measure('offline code, 4 candidates (mDNS, srflx, relay, IPv6)', await packSdp('offer', sdpWith([MDNS, SRFLX, RELAY, V6], 'actpass', 4)));
    const six = measure('offline code, 6 candidates (maximum packed)', await packSdp('offer', sdpWith([MDNS, V4, SRFLX, RELAY, V6, V6S], 'actpass', 5)));
    for (const r of rows) console.info(`[measure] ${r}`);
    expect(code).toBe(21);
    expect(join).toBeLessThanOrEqual(37);
    expect(joinLong).toBeLessThanOrEqual(41);
    expect(safari).toBeLessThanOrEqual(45);
    expect(answer).toBeLessThanOrEqual(45);
    expect(two).toBeLessThanOrEqual(49);
    expect(four).toBeLessThanOrEqual(49);
    expect(six).toBeLessThanOrEqual(53);
  });
});
