// (f) INTERPOLATION SMOOTHNESS under an artificially bad network, with real WebRTC datagrams.
//
// Host page: synthetic 60-entity scene → SnapshotEncoder → unreliable channel at 20 Hz.
// Guest page: SnapshotDecoder → SnapshotInterpolator, sampled on every animation frame; a probe entity moves
// on a straight line with constant speed, so every deviation of the displayed motion is an artefact.
// The guest's INBOUND datagrams (snapshots and heartbeats) run through the session's debug hook
// (`debugImpairInbound`): random loss, delay + jitter (re-ordering) and periodic stalls released as a burst.
// Also measured here: bytes per second on the wire, encode / decode time, input redundancy under loss.
//
// Usage: node tests/e2e/net/smoothness.mjs [--no-mdns]
import { assert, createReport, launchBrowser, openHarness, sleep, startBroker, startVite, waitState } from './lib.mjs';

async function device(browser, baseUrl, broker, config = {}) {
  const context = await browser.newContext();
  const page = await openHarness(context, baseUrl);
  await page.evaluate(([url, cfg]) => window.__net.configure({ mqttBrokers: [url], ...cfg }), [broker.url, config]);
  return { context, page, close: () => context.close() };
}

const PROBE_SPEED = 6;
const pct = (v) => `${(v * 100).toFixed(1)} %`;
const line = (r) =>
  `${r.frames} frames @ ${r.fps.toFixed(0)} fps (longest gap ${r.longestFrameGapMs.toFixed(0)} ms) · time backwards ${r.timeBackwards} · position backwards ${r.backwards} · stalled ${r.stalledFrames} (longest ${r.longestStallMs.toFixed(0)} ms) · ` +
  `speed error rms ${pct(r.speedErrorRms)} max ${pct(r.speedErrorMax)} · rough ${r.roughFrames} · delay ${r.delayMs.toFixed(0)} ms · jitter ${r.jitterMs.toFixed(1)} ms · clock jumps ${r.clockJumps}`;

export async function runSmoothness({ baseUrl, browser }) {
  const report = createReport('interpolation smoothness (real datagrams, impaired)');
  const broker = await startBroker();
  const host = await device(browser, baseUrl, broker);
  const guest = await device(browser, baseUrl, broker);
  const measurements = {};

  /** Apply `impair` on the guest, let the playout settle, measure for `seconds`. */
  const measure = async (impair, seconds, settle = 2500) => {
    await guest.page.evaluate((o) => window.__net.impair(o), impair);
    await sleep(settle);
    await guest.page.evaluate(() => window.__net.viewReset());
    await sleep(seconds * 1000);
    const r = await guest.page.evaluate(() => window.__net.viewReport());
    const st = await guest.page.evaluate(() => window.__net.state());
    assert(st.link === 'connected', `session stayed connected (link ${st.link})`);
    return { r, st, imp: await guest.page.evaluate(() => window.__net.impairStats()) };
  };
  /** Holds under every condition: displayed time and the probe never run backwards, nothing malformed. */
  const invariants = (r) => {
    assert(r.frames > 60, `frames measured: ${r.frames}`);
    // headless Chromium renders at 60 Hz; on a busy machine the rate drops — the invariants below hold regardless
    // Headless Chromium renders at 60 Hz. On a busy machine frames are skipped (see "longest frame gap"); the
    // invariants below hold regardless, so only a page that hardly renders at all is refused here.
    assert(r.fps > 20, `animation frames are running (${r.fps.toFixed(1)} fps, longest gap ${r.longestFrameGapMs.toFixed(0)} ms)`);
    assert(r.timeBackwards === 0, `displayed time ran backwards in ${r.timeBackwards} frames`);
    assert(r.backwards === 0, `probe moved backwards in ${r.backwards} frames (max ${(r.maxBackwardStepM * 100).toFixed(1)} cm)`);
    assert(r.malformed === 0, `malformed datagrams: ${r.malformed}`);
    assert(r.missingFrames === 0, `probe disappeared in ${r.missingFrames} frames`);
    assert(r.entitiesShown >= 55, `entities shown: ${r.entitiesShown}`);
  };

  await report.step('connect; host streams a 60-entity scene at 20 Hz; guest displays it', async () => {
    const lobby = await host.page.evaluate(() => window.__net.host({ name: 'Host', signaling: 'mqtt' }));
    assert(lobby.ok, JSON.stringify(lobby));
    const res = await guest.page.evaluate((url) => window.__net.join({ name: 'Gast', text: url, signaling: 'mqtt' }), lobby.joinUrl);
    assert(res.ok, JSON.stringify(res));
    await Promise.all([waitState(host.page, (s) => s.link === 'connected'), waitState(guest.page, (s) => s.link === 'connected')]);
    // probe speed 6 m/s: positions travel in 1/64 m steps, so the slower an entity the larger the share of
    // quantisation noise in its measured frame-to-frame speed (≈ ±2 % here; the position error stays < 8 mm)
    const n = await host.page.evaluate((v) => window.__net.simStart({ probeSpeed: v }), PROBE_SPEED);
    await guest.page.evaluate((v) => window.__net.viewStart({ probeSpeed: v }), PROBE_SPEED);
    assert(n === 60, `scene has ${n} entities`);
    await sleep(1500);
    return `${n} entities`;
  });

  await report.step('clean network: smooth, constant speed, no stalls', async () => {
    const { r } = await measure(null, 6, 1500);
    measurements.clean = r;
    invariants(r);
    assert(r.stalledFrames <= 2, `stalled frames: ${r.stalledFrames}`);
    assert(r.speedErrorRms < 0.08, `speed error rms ${pct(r.speedErrorRms)}`);
    assert(r.roughFrames <= r.frames * 0.03, `rough frames: ${r.roughFrames} of ${r.frames}`);
    assert(r.clockJumps === 0, `clock jumps: ${r.clockJumps}`);
    assert(r.delayMs >= 80 && r.delayMs <= 200, `interpolation delay ${r.delayMs.toFixed(0)} ms`);
    return line(r);
  });

  await report.step('bandwidth and codec cost (60 entities, 20 Hz snapshots + 30 Hz inputs), measured on the real link', async () => {
    // fresh 8 s window on both ends
    const pcBytes = () =>
      host.page.evaluate(async () => {
        const s = await window.__net.testConnection();
        return { bytesIn: s.bytesIn, bytesOut: s.bytesOut };
      });
    const b0 = await pcBytes();
    const tb0 = Date.now();
    const sim0 = await host.page.evaluate(() => window.__net.simReport());
    await guest.page.evaluate(() => window.__net.viewReset());
    await sleep(8000);
    const sim1 = await host.page.evaluate(() => window.__net.simReport());
    const view = await guest.page.evaluate(() => window.__net.viewReport());
    const b1 = await pcBytes();
    const wireSeconds = (Date.now() - tb0) / 1000;
    const seconds = sim1.seconds - sim0.seconds;
    const snaps = sim1.snapshots - sim0.snapshots;
    const snapBytes = sim1.snapshotBytes - sim0.snapshotBytes;
    const dgrams = sim1.datagrams - sim0.datagrams;
    const inBytes = sim1.inputBytes - sim0.inputBytes;
    const inPackets = sim1.inputPackets - sim0.inputPackets;
    const m = {
      snapshotHz: snaps / seconds,
      bytesPerSnapshot: snapBytes / snaps,
      datagramsPerSnapshot: dgrams / snaps,
      snapshotBytesPerSecond: snapBytes / seconds,
      inputHz: inPackets / seconds,
      inputBytesPerPacket: inBytes / inPackets,
      inputBytesPerSecond: inBytes / seconds,
      wireOutBytesPerSecond: (b1.bytesOut - b0.bytesOut) / wireSeconds,
      wireInBytesPerSecond: (b1.bytesIn - b0.bytesIn) / wireSeconds,
      encodeMsPerSnapshot: sim1.encodeMsPerSnapshot,
      decodeMsPerDatagram: view.decodeMsPerDatagram,
    };
    measurements.bandwidth = m;
    // the sending timer runs late on a busy machine; bytes per snapshot (what the codec is responsible for) do not change
    assert(m.snapshotHz > 10 && m.snapshotHz < 21, `snapshot rate ${m.snapshotHz.toFixed(1)} Hz`);
    assert(m.inputHz > 25 && m.inputHz < 31, `input rate ${m.inputHz.toFixed(1)} Hz`);
    assert(m.datagramsPerSnapshot < 1.5, `datagrams per snapshot ${m.datagramsPerSnapshot.toFixed(2)}`);
    assert(m.snapshotBytesPerSecond < 20000, `snapshot payload ${m.snapshotBytesPerSecond.toFixed(0)} B/s`);
    assert(m.inputBytesPerSecond < 1000, `input payload ${m.inputBytesPerSecond.toFixed(0)} B/s`);
    assert(sim1.skippedBackpressure === 0, `snapshots skipped for back-pressure: ${sim1.skippedBackpressure}`);
    return (
      `snapshots ${m.snapshotHz.toFixed(1)} Hz × ${m.bytesPerSnapshot.toFixed(0)} B = ${(m.snapshotBytesPerSecond / 1000).toFixed(1)} kB/s payload (${m.datagramsPerSnapshot.toFixed(2)} datagrams each); ` +
      `inputs ${m.inputHz.toFixed(1)} Hz × ${m.inputBytesPerPacket.toFixed(0)} B = ${(m.inputBytesPerSecond / 1000).toFixed(2)} kB/s; ` +
      `on the wire incl. DTLS/SCTP/heartbeats: host out ${(m.wireOutBytesPerSecond / 1000).toFixed(1)} kB/s, in ${(m.wireInBytesPerSecond / 1000).toFixed(1)} kB/s; ` +
      `encode ${m.encodeMsPerSnapshot.toFixed(3)} ms/snapshot, decode ${m.decodeMsPerDatagram.toFixed(3)} ms/datagram`
    );
  });

  await report.step('10 % loss + 0–30 ms jitter: still smooth', async () => {
    const { r, imp } = await measure({ drop: 0.1, jitterMs: 30, seed: 1 }, 6);
    measurements.loss10 = r;
    invariants(r);
    assert(imp.dropped > 5, `impairment active (dropped ${imp.dropped} of ${imp.seen})`);
    assert(r.longestStallMs <= 120, `longest stall ${r.longestStallMs.toFixed(0)} ms`);
    assert(r.speedErrorRms < 0.15, `speed error rms ${pct(r.speedErrorRms)}`);
    assert(r.roughFrames <= r.frames * 0.05, `rough frames: ${r.roughFrames} of ${r.frames}`);
    assert(r.clockJumps === 0, `clock jumps: ${r.clockJumps}`);
    return `${line(r)} · dropped ${imp.dropped}/${imp.seen}`;
  });

  await report.step('30 % loss + 40–120 ms delay (datagrams overtake each other): degraded but never backwards, no long freeze', async () => {
    const { r, imp, st } = await measure({ drop: 0.3, delayMs: 40, jitterMs: 80, seed: 2 }, 6, 4000);
    measurements.loss30 = r;
    invariants(r);
    assert(r.longestStallMs <= 300, `longest stall ${r.longestStallMs.toFixed(0)} ms`);
    assert(r.speedErrorRms < 0.4, `speed error rms ${pct(r.speedErrorRms)}`);
    assert(r.clockJumps === 0, `clock jumps: ${r.clockJumps}`);
    assert(r.stale > 0, `overtaken datagrams were refused (${r.stale})`);
    // The heartbeat monitor must see the bad link — and must not mistake it for a dead one. Its loss estimate
    // comes from one unreliable ping per second, so it needs a few seconds to show.
    assert(st.stats, 'stats present');
    await waitState(guest.page, (s) => s.link === 'connected' && s.stats && s.stats.loss > 0.08 && s.stats.quality <= 2, 30000);
    const stats = await guest.page.evaluate(() => window.__net.state().stats);
    return `${line(r)} · dropped ${imp.dropped}/${imp.seen} · stale datagrams ${r.stale} · LinkStats loss ${pct(stats.loss)}, ${stats.quality}/4 bars, rtt ${stats.rtt} ms`;
  });

  await report.step('Wi-Fi stalls (300 ms every 2.5 s, released as a burst): picture holds briefly, resumes without jumping back', async () => {
    const { r, imp } = await measure({ stallEveryMs: 2500, stallMs: 300, seed: 3 }, 8, 3000);
    measurements.stalls = r;
    invariants(r);
    assert(imp.stalled > 5, `stalls happened (${imp.stalled} datagrams held)`);
    assert(r.longestStallMs <= 350, `longest stall ${r.longestStallMs.toFixed(0)} ms`);
    assert(r.clockJumps === 0, `clock jumps: ${r.clockJumps}`);
    return `${line(r)} · held ${imp.stalled}/${imp.seen}`;
  });

  await report.step('back to a clean network: recovers to a smooth picture', async () => {
    const { r } = await measure(null, 5, 4000);
    measurements.recovered = r;
    invariants(r);
    assert(r.stalledFrames <= 2, `stalled frames: ${r.stalledFrames}`);
    assert(r.speedErrorRms < 0.08, `speed error rms ${pct(r.speedErrorRms)}`);
    return line(r);
  });

  await report.step('inputs under 25 % loss on the host side: redundancy recovers them, nothing delivered twice', async () => {
    const before = await host.page.evaluate(() => window.__net.simReport());
    await host.page.evaluate(() => window.__net.impair({ drop: 0.25, seed: 4 }));
    await sleep(5000);
    await host.page.evaluate(() => window.__net.impair(null));
    const after = await host.page.evaluate(() => window.__net.simReport());
    const delivered = after.inputsDelivered - before.inputsDelivered;
    const recovered = after.inputsRecovered - before.inputsRecovered;
    const lost = after.inputsLost - before.inputsLost;
    // 30 inputs per second are encoded and sent, each packet repeats the two before it: 5 s ≈ 150 inputs
    assert(delivered > 120 && delivered <= 160, `inputs delivered: ${delivered}`);
    assert(recovered > 10, `inputs recovered from redundancy: ${recovered}`);
    assert(lost <= delivered * 0.06, `inputs lost for good: ${lost} of ${delivered + lost}`);
    const hs = await host.page.evaluate(() => window.__net.state());
    assert(hs.link === 'connected', 'host stayed connected');
    return `delivered ${delivered}, of those recovered from redundant records ${recovered}, lost for good ${lost}`;
  });

  await host.close();
  await guest.close();
  await broker.close();
  const sum = report.summary();
  return { ...sum, measurements };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const vite = await startVite();
  const browser = await launchBrowser({ mdns: !process.argv.includes('--no-mdns') });
  let failed = 1;
  try {
    ({ failed } = await runSmoothness({ baseUrl: vite.url, browser }));
  } finally {
    await browser.close();
    await vite.stop();
  }
  process.exit(failed ? 1 : 0);
}
