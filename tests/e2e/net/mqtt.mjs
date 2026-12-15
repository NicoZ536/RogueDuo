// (b) MQTT signaling through a LOCAL aedes broker (ws://127.0.0.1): two separate browser contexts
// (= two "devices": no shared storage, no BroadcastChannel), real RTCPeerConnection.
// Covers: join by link, encrypted signaling, data flow, reconnect after a forcibly closed peer connection on
// either side, version mismatch, expired ticket, wrong code, typed code with host confirmation.
// Usage: node tests/e2e/net/mqtt.mjs [--no-mdns]
import { assert, createReport, launchBrowser, openHarness, sleep, startBroker, startVite, waitState } from './lib.mjs';

async function device(browser, baseUrl, broker, config = {}) {
  const context = await browser.newContext();
  const page = await openHarness(context, baseUrl);
  await page.evaluate(([url, cfg]) => window.__net.configure({ mqttBrokers: [url], ...cfg }), [broker.url, config]);
  return { context, page, close: () => context.close() };
}

const chats = (page) => page.evaluate(() => window.__net.received().messages.filter((m) => m.m === 'chat').map((m) => m.text));

export async function runMqtt({ baseUrl, browser }) {
  const report = createReport('MQTT signaling (local broker)');
  const broker = await startBroker();
  const fast = { heartbeatMs: 250, timeoutMs: 1500, reconnectWindowMs: 20000 };
  const host = await device(browser, baseUrl, broker, fast);
  const guest = await device(browser, baseUrl, broker, fast);
  let lobby;

  await report.step('host opens a lobby via MQTT; presence is retained; topic hides the code', async () => {
    lobby = await host.page.evaluate(() => window.__net.host({ name: 'Host', signaling: 'mqtt' }));
    assert(lobby.ok, JSON.stringify(lobby));
    const presence = broker.published.find((p) => p.topic.endsWith('/p'));
    assert(presence && presence.retain, 'retained presence published');
    assert(/^rde1\/[0-9a-f]{24}\/p$/.test(presence.topic), 'topic ' + presence.topic);
    assert(!presence.topic.toUpperCase().includes(lobby.code), 'code not in topic');
    const log = await host.page.evaluate(() => window.__net.state().log.join(' | '));
    assert(/MQTT – 1 von 1 Brokern verbunden/.test(log), log);
    return presence.topic;
  });

  await report.step('second device joins by link; WebRTC connects; signaling payloads are encrypted', async () => {
    const res = await guest.page.evaluate((url) => window.__net.join({ name: 'Gast', text: url, signaling: 'mqtt' }), lobby.joinUrl);
    assert(res.ok, JSON.stringify(res));
    await Promise.all([waitState(host.page, (s) => s.link === 'connected'), waitState(guest.page, (s) => s.link === 'connected')]);
    const signal = broker.published.filter((p) => !p.topic.endsWith('/p'));
    assert(signal.length >= 3, `signal messages: ${signal.length}`);
    for (const p of signal) {
      assert(!/"s":|candidate|a=fingerprint|Gast/.test(p.text), 'plaintext leaked: ' + p.text.slice(0, 80));
      assert(p.text.charCodeAt(0) === 1, 'sealed with the secret key');
    }
    const hlog = await host.page.evaluate(() => window.__net.state().log);
    const cand = hlog.find((l) => l.startsWith('ICE: lokaler Kandidat')) ?? '(kein Kandidaten-Log)';
    return `${signal.length} sealed signaling messages, sizes ${Math.min(...signal.map((p) => p.bytes))}–${Math.max(...signal.map((p) => p.bytes))} B; ${cand}`;
  });

  await report.step('data flows on both channels; RTT is measured', async () => {
    await host.page.evaluate(() => window.__net.sendChat('vom Host'));
    await guest.page.evaluate(() => window.__net.sendChat('vom Gast'));
    for (let i = 0; i < 3; i++) {
      await host.page.evaluate(() => window.__net.sendBinary(20, 1000));
      await guest.page.evaluate(() => window.__net.sendBinary(20, 24));
      await sleep(50);
    }
    await waitState(guest.page, (_s, r) => r.messages.some((m) => m.text === 'vom Host') && r.binaryCount >= 55);
    await waitState(host.page, (_s, r) => r.messages.some((m) => m.text === 'vom Gast') && r.binaryCount >= 55);
    const stats = await host.page.evaluate(() => window.__net.testConnection());
    assert(stats.rtt >= 0 && stats.rtt < 200 && stats.quality >= 3, JSON.stringify(stats));
    return `rtt ${stats.rtt} ms, route ${stats.route}, quality ${stats.quality}/4, loss ${stats.loss}`;
  });

  await report.step('reconnect ladder step 1: ICE restart renegotiated through signaling on the SAME connection', async () => {
    const h0 = await host.page.evaluate(() => window.__net.debug());
    const g0 = await guest.page.evaluate(() => window.__net.debug());
    // the host believes the link is gone (as after a heartbeat timeout) while the RTCPeerConnection is alive
    await host.page.evaluate(() => window.__net.simulateLoss());
    await waitState(host.page, (s, r) => s.link === 'connected' && r.connected.includes(true), 15000);
    // wait until the new ICE credentials are in place on both sides
    await host.page.waitForFunction((old) => window.__net.debug().iceUfrag !== old, h0.iceUfrag, { timeout: 10000 });
    await guest.page.waitForFunction((old) => window.__net.debug().iceUfrag !== old, g0.iceUfrag, { timeout: 10000 });
    await sleep(1500); // let the restarted ICE settle, then prove the connection still carries data
    const h1 = await host.page.evaluate(() => window.__net.debug());
    const g1 = await guest.page.evaluate(() => window.__net.debug());
    assert(h1.linkGen === h0.linkGen && g1.linkGen === g0.linkGen, 'same RTCPeerConnection (no new link generation)');
    await host.page.evaluate(() => window.__net.sendChat('nach-ice-neustart'));
    const before = await host.page.evaluate(() => window.__net.received().binaryCount);
    await guest.page.evaluate(() => window.__net.sendBinary(10, 200));
    await waitState(guest.page, (_s, r) => r.messages.some((m) => m.text === 'nach-ice-neustart'));
    await waitState(host.page, (_s, r, n) => r.binaryCount >= n + 8, 5000, before);
    const hlog = await host.page.evaluate(() => window.__net.state().log.join(' | '));
    const glog = await guest.page.evaluate(() => window.__net.state().log.join(' | '));
    assert(hlog.includes('Wiederverbindung: ICE-Neustart'), 'host log');
    assert(glog.includes('ICE-Neustart vom Host erhalten'), 'guest log');
    const gs = await guest.page.evaluate(() => window.__net.state());
    assert(gs.link === 'connected', 'guest never dropped');
    return `ufrag host ${h0.iceUfrag} → ${h1.iceUfrag}, guest ${g0.iceUfrag} → ${g1.iceUfrag}`;
  });

  await report.step('reconnect: peer connection forcibly closed on the GUEST → resumed, queued messages delivered once', async () => {
    const before = await host.page.evaluate(() => window.__net.debug().linkGen);
    await guest.page.evaluate(() => window.__net.abortLink());
    await waitState(host.page, (s) => s.link === 'reconnecting', 10000);
    // queue while down (the guest may not have noticed yet — both orders must work)
    await host.page.evaluate(() => {
      for (let i = 0; i < 5; i++) window.__net.sendChat('host-queued-' + i);
    });
    await guest.page.evaluate(() => {
      for (let i = 0; i < 5; i++) window.__net.sendChat('guest-queued-' + i);
    });
    const t0 = Date.now();
    await Promise.all([
      waitState(host.page, (s, r) => s.link === 'connected' && r.connected.filter(Boolean).length >= 2, 25000),
      waitState(guest.page, (s, r) => s.link === 'connected' && r.connected.includes(true), 25000),
    ]);
    const took = Date.now() - t0;
    await waitState(guest.page, (_s, r) => r.messages.filter((m) => m.text?.startsWith('host-queued-')).length === 5);
    await waitState(host.page, (_s, r) => r.messages.filter((m) => m.text?.startsWith('guest-queued-')).length === 5);
    await sleep(600);
    const g = (await chats(guest.page)).filter((t) => t.startsWith('host-queued-'));
    const h = (await chats(host.page)).filter((t) => t.startsWith('guest-queued-'));
    assert(g.join() === [0, 1, 2, 3, 4].map((i) => 'host-queued-' + i).join(), 'guest got ' + g.join());
    assert(h.join() === [0, 1, 2, 3, 4].map((i) => 'guest-queued-' + i).join(), 'host got ' + h.join());
    const after = await host.page.evaluate(() => window.__net.debug().linkGen);
    assert(after > before, 'a new RTCPeerConnection was negotiated');
    const hs = await host.page.evaluate(() => window.__net.state());
    assert(hs.players[1].connected && hs.players[1].name === 'Gast', 'same partner');
    const rec = await host.page.evaluate(() => window.__net.received());
    assert(rec.disconnected.length >= 1 && rec.disconnected.every((d) => !d.final), 'non-final disconnect reported');
    return `back after ${took} ms, link generation ${before} → ${after}`;
  });

  await report.step('reconnect: peer connection forcibly closed on the HOST → resumed', async () => {
    const before = await host.page.evaluate(() => window.__net.debug().linkGen);
    const resumedBefore = await guest.page.evaluate(() => window.__net.received().connected.filter(Boolean).length);
    await host.page.evaluate(() => window.__net.abortLink());
    await waitState(guest.page, (s) => s.link === 'reconnecting', 10000);
    await guest.page.evaluate(() => window.__net.sendChat('nach-host-abbruch'));
    const t0 = Date.now();
    await waitState(guest.page, (s, r, n) => s.link === 'connected' && r.connected.filter(Boolean).length > n, 25000, resumedBefore);
    await waitState(host.page, (s) => s.link === 'connected', 25000);
    await waitState(host.page, (_s, r) => r.messages.some((m) => m.text === 'nach-host-abbruch'));
    const after = await host.page.evaluate(() => window.__net.debug().linkGen);
    // binary works again as well
    await host.page.evaluate(() => window.__net.sendBinary(10, 500));
    const base = await guest.page.evaluate(() => window.__net.received().binaryCount);
    await sleep(300);
    await guest.page.evaluate(() => window.__net.sendBinary(10, 500));
    await waitState(host.page, (_s, r) => r.binaryCount > 60, 5000);
    return `back after ${Date.now() - t0} ms, link generation ${before} → ${after}, guest binary count ${base}`;
  });

  await report.step('wrong code → invalid_code (no lobby presence on the broker)', async () => {
    const d = await device(browser, baseUrl, broker, { tuning: { presenceWaitMs: 600 } });
    const wrong = lobby.code === 'ZZZZZZ' ? 'YYYYYY' : 'ZZZZZZ';
    const res = await d.page.evaluate((c) => window.__net.join({ name: 'X', text: c, signaling: 'mqtt' }), wrong);
    assert(!res.ok && res.error === 'invalid_code', JSON.stringify(res));
    const res2 = await d.page.evaluate(() => window.__net.join({ name: 'X', text: 'kein-code', signaling: 'mqtt' }));
    assert(!res2.ok && res2.error === 'invalid_code', JSON.stringify(res2));
    await d.close();
  });

  await report.step('third device while the lobby is full → lobby_full', async () => {
    const d = await device(browser, baseUrl, broker);
    const res = await d.page.evaluate((url) => window.__net.join({ name: 'Dritter', text: url, signaling: 'mqtt' }), lobby.joinUrl);
    assert(res.ok, JSON.stringify(res));
    await waitState(d.page, (s) => s.link === 'failed');
    assert((await d.page.evaluate(() => window.__net.state().error)) === 'lobby_full', 'lobby_full');
    await d.close();
  });

  await report.step('host closes → guest sees closed_by_host; presence is cleared', async () => {
    await host.page.evaluate(() => window.__net.close());
    await waitState(guest.page, (s) => s.link === 'closed');
    assert((await guest.page.evaluate(() => window.__net.state().error)) === 'closed_by_host', 'closed_by_host');
    await sleep(300);
    const cleared = broker.published.filter((p) => p.topic.endsWith('/p') && p.bytes === 0);
    assert(cleared.length >= 1, 'empty retained presence published');
    const d = await device(browser, baseUrl, broker, { tuning: { presenceWaitMs: 600 } });
    const res = await d.page.evaluate((url) => window.__net.join({ name: 'Spät', text: url, signaling: 'mqtt' }), lobby.joinUrl);
    assert(!res.ok && res.error === 'invalid_code', JSON.stringify(res));
    await d.close();
  });
  await host.close();
  await guest.close();

  await report.step('version mismatch: different build is rejected on both sides', async () => {
    const h = await device(browser, baseUrl, broker, { build: 'build-A' });
    const g = await device(browser, baseUrl, broker, { build: 'build-B' });
    const l = await h.page.evaluate(() => window.__net.host({ name: 'Host', signaling: 'mqtt' }));
    const res = await g.page.evaluate((url) => window.__net.join({ name: 'Alt', text: url, signaling: 'mqtt' }), l.joinUrl);
    assert(res.ok, JSON.stringify(res));
    await waitState(g.page, (s) => s.link === 'failed');
    assert((await g.page.evaluate(() => window.__net.state().error)) === 'version_mismatch', 'guest error');
    const hs = await h.page.evaluate(() => window.__net.state());
    assert(hs.link === 'signaling' && hs.players[1] === null, 'host stays in the lobby');
    assert(hs.log.some((x) => x.includes('abgewiesen')), 'host log mentions the rejection');
    await g.close();

    // same build, different content version → rejected by 'hello' over the data channel
    const g2 = await device(browser, baseUrl, broker, { build: 'build-A', content: 'anderer-inhalt' });
    const res2 = await g2.page.evaluate((url) => window.__net.join({ name: 'Mod', text: url, signaling: 'mqtt' }), l.joinUrl);
    assert(res2.ok, JSON.stringify(res2));
    await waitState(g2.page, (s) => s.link === 'failed');
    assert((await g2.page.evaluate(() => window.__net.state().error)) === 'version_mismatch', 'guest error (content)');
    await waitState(h.page, (s) => s.link === 'signaling' && s.error === 'version_mismatch');
    await g2.close();
    await h.close();
  });

  await report.step('expired ticket: host rejects with expired; a grossly expired presence is refused by the client itself', async () => {
    const h = await device(browser, baseUrl, broker, { lobbyTtl: 1 });
    const l = await h.page.evaluate(() => window.__net.host({ name: 'Host', signaling: 'mqtt' }));
    await sleep(1600);
    // default clock tolerance (2 min): the client asks, the host says "expired"
    const g = await device(browser, baseUrl, broker);
    const res = await g.page.evaluate((url) => window.__net.join({ name: 'Spät', text: url, signaling: 'mqtt' }), l.joinUrl);
    assert(res.ok, JSON.stringify(res));
    await waitState(g.page, (s) => s.link === 'failed');
    assert((await g.page.evaluate(() => window.__net.state().error)) === 'expired', 'expired from host');
    await g.close();
    // no clock tolerance: rejected right at the presence check
    const g2 = await device(browser, baseUrl, broker, { tuning: { clockSkewMs: 0 } });
    const res2 = await g2.page.evaluate((url) => window.__net.join({ name: 'Spät', text: url, signaling: 'mqtt' }), l.joinUrl);
    assert(!res2.ok && res2.error === 'expired', JSON.stringify(res2));
    await g2.close();
    await h.close();
  });

  await report.step('typed code (no secret): host must confirm; decline → rejected; accept → connected', async () => {
    const h = await device(browser, baseUrl, broker);
    const l = await h.page.evaluate(() => window.__net.host({ name: 'Host', signaling: 'mqtt' }));
    const typed = `${l.code.slice(0, 3).toLowerCase()}-${l.code.slice(3).toLowerCase()}`;
    const g = await device(browser, baseUrl, broker);
    const res = await g.page.evaluate((c) => window.__net.join({ name: 'Tipper', text: c, signaling: 'mqtt' }), typed);
    assert(res.ok && res.hasSecret === false, JSON.stringify(res));
    await waitState(h.page, (s) => s.pendingJoin && s.pendingJoin.name === 'Tipper');
    await h.page.evaluate(() => window.__net.confirmJoin(false));
    await waitState(g.page, (s) => s.link === 'failed');
    assert((await g.page.evaluate(() => window.__net.state().error)) === 'rejected', 'rejected');
    await g.close();
    const g2 = await device(browser, baseUrl, broker);
    await g2.page.evaluate((c) => window.__net.join({ name: 'Tipper2', text: c, signaling: 'mqtt' }), typed);
    await waitState(h.page, (s) => s.pendingJoin && s.pendingJoin.name === 'Tipper2');
    await h.page.evaluate(() => window.__net.confirmJoin(true));
    await Promise.all([waitState(h.page, (s) => s.link === 'connected'), waitState(g2.page, (s) => s.link === 'connected')]);
    // code-only traffic was sealed with the code key (key id 2)
    assert(broker.published.some((p) => p.topic.endsWith('/c') && p.text.charCodeAt(0) === 2), 'code-key messages seen');
    await g2.close();
    await h.close();
  });

  await report.step('unreachable broker → signaling_unreachable (host and join)', async () => {
    const context = await browser.newContext();
    const page = await openHarness(context, baseUrl);
    await page.evaluate(() => window.__net.configure({ mqttBrokers: ['ws://127.0.0.1:9/mqtt'], tuning: { signalOpenMs: 3000 } }));
    const res = await page.evaluate(() => window.__net.host({ name: 'H', signaling: 'mqtt' }));
    assert(!res.ok && res.error === 'signaling_unreachable', JSON.stringify(res));
    const res2 = await page.evaluate(() => window.__net.join({ name: 'G', text: 'ABCDEF', signaling: 'mqtt' }));
    assert(!res2.ok && res2.error === 'signaling_unreachable', JSON.stringify(res2));
    await context.close();
    return res.detail;
  });

  await broker.close();
  return report.summary();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const vite = await startVite();
  const browser = await launchBrowser({ mdns: !process.argv.includes('--no-mdns') });
  let failed = 1;
  try {
    ({ failed } = await runMqtt({ baseUrl: vite.url, browser }));
  } finally {
    await browser.close();
    await vite.stop();
  }
  process.exit(failed ? 1 : 0);
}
