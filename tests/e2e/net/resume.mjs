// (e) MID-SESSION DROP → AUTOMATIC RESUME, with exact accounting of the reliable stream.
//
// Two separate browser contexts ("devices") connected through a LOCAL aedes MQTT broker and real
// RTCPeerConnections. Both sides keep sending numbered reliable messages (one every 20 ms) the whole time —
// before, during and after every drop. The connection is then destroyed three times:
//   1. guest:  RTCPeerConnection.close()                         (plain close, nothing else is told)
//   2. host:   RTCPeerConnection.close()
//   3. guest:  transport killed without any local event           (only the heartbeat can notice)
// After each drop the sessions must come back by themselves ('connected' {resumed:true}, same seat, same lobby
// data), and at the end each side must have received the other's messages exactly once, in order, no gap.
//
// Usage: node tests/e2e/net/resume.mjs [--no-mdns]
import { assert, createReport, launchBrowser, openHarness, settledQuality, sleep, startBroker, startVite, waitState } from './lib.mjs';

async function device(browser, baseUrl, broker, config = {}) {
  const context = await browser.newContext();
  const page = await openHarness(context, baseUrl);
  await page.evaluate(([url, cfg]) => window.__net.configure({ mqttBrokers: [url], ...cfg }), [broker.url, config]);
  return { context, page, close: () => context.close() };
}

const counters = (page, prefix) =>
  page.evaluate(
    (p) =>
      window.__net
        .received()
        .messages.filter((m) => m.m === 'chat' && typeof m.text === 'string' && m.text.startsWith(p + ':'))
        .map((m) => Number(m.text.slice(p.length + 1))),
    prefix,
  );

/** Returns a description of the first deviation from 0,1,2,…,n-1 (or '' when the sequence is exact). */
function sequenceError(seq, n) {
  for (let i = 0; i < Math.max(seq.length, n); i++) {
    if (seq[i] !== i) {
      if (i >= seq.length) return `only ${seq.length} of ${n} arrived (lost from #${i})`;
      if (i >= n) return `${seq.length - n} more than were sent (duplicate tail, first extra #${seq[i]})`;
      return seq[i] < i ? `duplicate / reordered: #${seq[i]} at position ${i}` : `gap: #${i} missing (got #${seq[i]})`;
    }
  }
  return '';
}

export async function runResume({ baseUrl, browser }) {
  const report = createReport('mid-session drop → automatic resume');
  const broker = await startBroker();
  // production-like ratios, shortened: heartbeat 250 ms, loss after 1.5 s of silence
  const fast = { heartbeatMs: 250, timeoutMs: 1500, reconnectWindowMs: 30000 };
  const host = await device(browser, baseUrl, broker, fast);
  const guest = await device(browser, baseUrl, broker, fast);
  const resumed = (page) => page.evaluate(() => window.__net.received().connected.filter(Boolean).length);
  const bothBack = async (n, timeout = 30000) => {
    const t0 = Date.now();
    await Promise.all([
      waitState(host.page, (s, r, k) => s.link === 'connected' && r.connected.filter(Boolean).length >= k, timeout, n),
      waitState(guest.page, (s, r, k) => s.link === 'connected' && r.connected.filter(Boolean).length >= k, timeout, n),
    ]);
    return Date.now() - t0;
  };
  /** Datagrams must flow again in both directions (fresh RTCDataChannels). */
  const binaryWorks = async () => {
    const h0 = await host.page.evaluate(() => window.__net.received().binaryCount);
    const g0 = await guest.page.evaluate(() => window.__net.received().binaryCount);
    for (let i = 0; i < 3; i++) {
      await host.page.evaluate(() => window.__net.sendBinary(10, 300));
      await guest.page.evaluate(() => window.__net.sendBinary(10, 24));
      await sleep(40);
    }
    await waitState(guest.page, (_s, r, n) => r.binaryCount >= n + 20, 5000, g0);
    await waitState(host.page, (_s, r, n) => r.binaryCount >= n + 20, 5000, h0);
  };
  let gen0;

  await report.step('connect (MQTT signaling via local broker, real WebRTC); lobby data set; both start counting', async () => {
    const lobby = await host.page.evaluate(() => window.__net.host({ name: 'Brannok', signaling: 'mqtt' }));
    assert(lobby.ok, JSON.stringify(lobby));
    const res = await guest.page.evaluate((url) => window.__net.join({ name: 'Mira', text: url, signaling: 'mqtt' }), lobby.joinUrl);
    assert(res.ok, JSON.stringify(res));
    await Promise.all([waitState(host.page, (s) => s.link === 'connected'), waitState(guest.page, (s) => s.link === 'connected')]);
    await guest.page.evaluate(() => window.__net.send({ m: 'lobbySet', classId: 'schatten', level: 12, ready: true, name: 'Mira' }));
    await host.page.evaluate(() => window.__net.send({ m: 'lobbySet', classId: 'paladin', level: 9, ready: false, name: 'Brannok' }));
    await waitState(host.page, (s) => s.players[1]?.classId === 'schatten' && s.players[1].level === 12);
    await waitState(guest.page, (s) => s.players[0]?.classId === 'paladin');
    gen0 = await host.page.evaluate(() => window.__net.debug().linkGen);
    await host.page.evaluate(() => window.__net.counterStart('H', 20));
    await guest.page.evaluate(() => window.__net.counterStart('G', 20));
    await sleep(800);
    return `link generation ${gen0}`;
  });

  await report.step('drop 1: guest closes its RTCPeerConnection → both sides resume by themselves', async () => {
    assert(await guest.page.evaluate(() => window.__net.closePeerConnection()), 'peer connection closed');
    await waitState(host.page, (s, r) => s.link === 'reconnecting' || r.connected.filter(Boolean).length >= 1, 15000);
    const ms = await bothBack(1);
    await binaryWorks();
    await sleep(700);
    return `both connected again ${ms} ms after the host noticed`;
  });

  await report.step('drop 2: host closes its RTCPeerConnection → both sides resume by themselves', async () => {
    assert(await host.page.evaluate(() => window.__net.closePeerConnection()), 'peer connection closed');
    await waitState(guest.page, (s, r) => s.link === 'reconnecting' || r.connected.filter(Boolean).length >= 2, 15000);
    const ms = await bothBack(2);
    await binaryWorks();
    await sleep(700);
    return `both connected again ${ms} ms after the guest noticed`;
  });

  await report.step('drop 3: guest transport dies silently (no local event) → heartbeat notices, resume', async () => {
    await guest.page.evaluate(() => window.__net.abortLink());
    const ms = await bothBack(3);
    await binaryWorks();
    await sleep(700);
    return `both connected again after ${ms} ms`;
  });

  await report.step('reliable stream: every message exactly once, in order, in both directions', async () => {
    // timers run late on a busy machine: keep going until there is enough traffic to prove something
    for (const [page, prefix] of [
      [guest.page, 'H'],
      [host.page, 'G'],
    ]) {
      const t0 = Date.now();
      while ((await counters(page, prefix)).length <= 150 && Date.now() - t0 < 20000) await sleep(200);
    }
    const sentH = await host.page.evaluate(() => window.__net.counterStop());
    const sentG = await guest.page.evaluate(() => window.__net.counterStop());
    // everything queued must drain (acknowledged) on both sides
    await host.page.waitForFunction(() => window.__net.debug().pending === 0, null, { timeout: 10000 });
    await guest.page.waitForFunction(() => window.__net.debug().pending === 0, null, { timeout: 10000 });
    await sleep(500); // a duplicate, if any, would show up now
    const atGuest = await counters(guest.page, 'H');
    const atHost = await counters(host.page, 'G');
    const e1 = sequenceError(atGuest, sentH);
    const e2 = sequenceError(atHost, sentG);
    assert(!e1, `host → guest: ${e1}`);
    assert(!e2, `guest → host: ${e2}`);
    assert(sentH > 150 && sentG > 150, `enough traffic: ${sentH}/${sentG}`);
    return `host → guest ${atGuest.length}/${sentH}, guest → host ${atHost.length}/${sentG}, across 3 drops`;
  });

  await report.step('same session: seat, names and lobby data survived; every disconnect was non-final', async () => {
    const hs = await host.page.evaluate(() => window.__net.state());
    const gs = await guest.page.evaluate(() => window.__net.state());
    assert(hs.players[1] && hs.players[1].name === 'Mira' && hs.players[1].connected && !hs.players[1].isHost, 'host: partner in seat 2');
    assert(hs.players[1].classId === 'schatten' && hs.players[1].level === 12 && hs.players[1].ready === true, 'host: partner lobby data kept');
    assert(gs.players[1] && gs.players[1].name === 'Mira' && gs.players[0] && gs.players[0].name === 'Brannok' && gs.players[0].isHost, 'guest: still player 2');
    assert(gs.players[0].classId === 'paladin' && gs.players[0].connected, 'guest: host lobby data kept');
    assert(hs.error === null && gs.error === null, `no errors (${hs.error}/${gs.error})`);
    const hr = await host.page.evaluate(() => window.__net.received());
    const gr = await guest.page.evaluate(() => window.__net.received());
    assert(hr.disconnected.length >= 3 && hr.disconnected.every((d) => !d.final), 'host disconnects: ' + JSON.stringify(hr.disconnected));
    assert(gr.disconnected.length >= 3 && gr.disconnected.every((d) => !d.final), 'guest disconnects: ' + JSON.stringify(gr.disconnected));
    assert(hr.connected[0] === false && gr.connected[0] === false, 'first connect is not a resume');
    const hResumed = await resumed(host.page);
    const gResumed = await resumed(guest.page);
    assert(hResumed === 3 && gResumed === 3, `exactly three resumes each (${hResumed}/${gResumed})`);
    const gen = await host.page.evaluate(() => window.__net.debug().linkGen);
    assert(gen >= gen0 + 3, `three new RTCPeerConnections (${gen0} → ${gen})`);
    const stats = await settledQuality(host.page);
    return `link generation ${gen0} → ${gen}; reasons seen by host: ${hr.disconnected.map((d) => d.reason).join(' | ')}`;
  });

  await report.step('guest page killed without goodbye (renderer crash) → the same person rejoins at once with the same link', async () => {
    const url = await host.page.evaluate(() => window.__net.state().joinUrl);
    // a longer heartbeat timeout would only make the host notice later; the new page must not have to wait for it
    const again = await device(browser, baseUrl, broker, fast);
    await guest.page.goto('chrome://crash').catch(() => undefined);
    await sleep(3 * fast.heartbeatMs);
    const before = await host.page.evaluate(() => window.__net.state().link);
    const t0 = Date.now();
    const res = await again.page.evaluate((u) => window.__net.join({ name: 'Mira', text: u, signaling: 'mqtt' }), url);
    assert(res.ok, JSON.stringify(res));
    await waitState(again.page, (s) => s.link === 'connected' || s.link === 'failed', 25000);
    const st = await again.page.evaluate(() => window.__net.state());
    assert(st.link === 'connected' && st.error === null, `rejoin: ${st.link} / ${st.error}`);
    const ms = Date.now() - t0;
    const hs = await host.page.evaluate(() => window.__net.state());
    assert(hs.link === 'connected' && hs.players[1]?.name === 'Mira', 'host has the partner back in seat 2');
    await again.close();
    return `host state when the new page asked: ${before}; connected after ${ms} ms`;
  });

  await host.close();
  await guest.close();
  await broker.close();
  return report.summary();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const vite = await startVite();
  const browser = await launchBrowser({ mdns: !process.argv.includes('--no-mdns') });
  let failed = 1;
  try {
    ({ failed } = await runResume({ baseUrl: vite.url, browser }));
  } finally {
    await browser.close();
    await vite.stop();
  }
  process.exit(failed ? 1 : 0);
}
