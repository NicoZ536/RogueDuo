/**
 * Getting a partner back whose app had to be restarted, and the serverless reconnect window (net layer).
 * Scaffolding: tests/multiplayer/helpers/sessionWorld.ts (in-memory links and signaling).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chat, internals, sessionWorlds, sleep, texts, waitFor } from '../../multiplayer/helpers/sessionWorld';
import type { ManualHandshake } from '../../../src/net/api';
import type { SessionBase } from '../../../src/net/session';

// the in-memory link has no real SDP: let the code blobs carry the fake one
vi.mock('../../../src/net/signaling/sdpPack', () => ({
  packSdp: async (type: string, sdp: string) => JSON.stringify({ type, sdp }),
  unpackSdp: async (blob: string) => JSON.parse(blob) as { type: string; sdp: string },
}));

const serverless = (...sessions: SessionBase[]): void => {
  for (const s of sessions as unknown as { signaling: unknown; offSignal: (() => void) | null }[]) {
    s.offSignal?.();
    s.signaling = null;
  }
};
async function exchange(host: ManualHandshake, client: ManualHandshake): Promise<void> {
  await host.acceptAnswer(await client.acceptOffer(await host.createOffer()));
}

describe('partner had to restart the app', () => {
  const { world, connected, cleanup } = sessionWorlds();
  afterEach(cleanup);

  it('a guest who cancels while connecting leaves the lobby open, and the host is not told that it declined', async () => {
    const w = world();
    const rejects = w.wire.sent('host', 'reject').length;
    let cancelled = false;
    const c = w.join();
    // 'connecting' only lasts a moment: react to the event instead of polling for it
    w.host.session.on('state', (st) => {
      if (st.link !== 'connecting' || cancelled) return;
      cancelled = true;
      c.session.close();
    });
    await waitFor(() => cancelled, 2000);
    await waitFor(() => w.host.session.state.link === 'signaling', 1000);
    expect(w.host.session.state.error).toBe('unknown');
    expect(w.host.session.state.errorDetail).toContain('abgebrochen');
    expect(w.wire.sent('host', 'reject').length).toBe(rejects);
    const again = w.join('Mira');
    await waitFor(() => again.session.state.link === 'connected', 2000, 'the same ticket still works');
  });

  it('typed code during a running session: the request waits for the host and then takes the seat', async () => {
    const w = await connected({ cfg: { reconnectWindowMs: 5000 }, tuning: { confirmTimeoutMs: 5000 } });
    w.client.session.debugAbortLink();
    (w.client.session as unknown as { shutdown(l: string): void }).shutdown('closed'); // the page is gone, no goodbye
    await waitFor(() => w.host.session.state.link === 'reconnecting', 1500);
    const back = w.join('Mira', false);
    await waitFor(() => w.host.session.state.pendingJoin?.name === 'Mira', 1500);
    w.host.session.confirmJoin(true);
    await waitFor(() => back.session.state.link === 'connected' && w.host.session.state.link === 'connected', 2000);
    expect(w.host.connected).toEqual([false, false]);
    expect(w.host.disconnected.at(-1)).toMatchObject({ final: true, reason: 'replaced' });
  });

  it('the ticket stays valid while both play, however long the session runs', async () => {
    const w = await connected({ cfg: { lobbyTtl: 0.4 } });
    await sleep(900);
    expect(w.host.session.state.link).toBe('connected');
    expect(w.host.session.state.ticket!.expires!).toBeGreaterThan(Date.now());
  });

  it('serverless: the guest keeps the session while it still looks for the new code of the host', async () => {
    const w = await connected({ cfg: { reconnectWindowMs: 300 }, tuning: { manualAnswerWaitMs: 1500 } });
    serverless(w.host.session, w.client.session);
    w.client.session.debugAbortLink();
    await waitFor(() => w.client.session.state.link === 'reconnecting', 1500);
    w.client.session.send(chat('hin'));
    const offer = w.host.session.manualDriver().createOffer(); // the host shows its code at once
    await sleep(700); // the guest opens the camera and aims: longer than the normal window
    expect(w.client.session.state.link).toBe('reconnecting');
    await w.host.session.manualDriver().acceptAnswer(await w.client.session.manualDriver().acceptOffer(await offer));
    await waitFor(() => w.host.session.state.link === 'connected' && w.client.session.state.link === 'connected', 2000);
    expect(w.client.connected).toEqual([false, true]);
    await waitFor(() => texts(w.host).includes('hin'), 1000);
  });

  it('serverless: an exchange the guest begins late in its window still gets its full time', async () => {
    const wait = 700;
    const w = await connected({ cfg: { reconnectWindowMs: 200 }, tuning: { manualAnswerWaitMs: wait } });
    serverless(w.host.session, w.client.session);
    w.client.session.debugAbortLink();
    await waitFor(() => w.client.session.state.link === 'reconnecting', 1500);
    const offer = w.host.session.manualDriver().createOffer();
    await sleep(200 + wait - 100); // the camera opens now, the display promises `wait` from here
    await sleep(wait - 300);
    expect(w.client.session.state.link).toBe('reconnecting');
    await w.host.session.manualDriver().acceptAnswer(await w.client.session.manualDriver().acceptOffer(await offer));
    await waitFor(() => w.client.session.state.link === 'connected', 2000);
    expect(w.client.connected).toEqual([false, true]);
  });

  it('serverless: the guest does not wait forever', async () => {
    const w = await connected({ cfg: { reconnectWindowMs: 200 }, tuning: { manualAnswerWaitMs: 400 } });
    serverless(w.host.session, w.client.session);
    w.client.session.debugAbortLink();
    await waitFor(() => w.client.disconnected.some((d) => d.final), 2500);
    expect(w.client.session.state.error).toBe('timeout');
  });

  it('serverless: after its window the host plays alone, a later exchange still resumes the same session', async () => {
    const w = await connected({ cfg: { reconnectWindowMs: 200 }, tuning: { manualAnswerWaitMs: 3000 } });
    serverless(w.host.session, w.client.session);
    w.client.session.debugAbortLink();
    await waitFor(() => w.host.disconnected.some((d) => d.final), 2500);
    expect(w.host.session.state.link).toBe('idle');
    expect(w.host.session.state.players[1]).toBeNull();
    await sleep(300);
    expect(w.host.disconnected.filter((d) => d.final)).toHaveLength(1);
    await exchange(w.host.session.manualDriver(), w.client.session.manualDriver());
    await waitFor(() => w.host.session.state.link === 'connected' && w.client.session.state.link === 'connected', 2000);
    expect(w.host.connected).toEqual([false, true]);
    expect(w.host.session.state.players[1]).toMatchObject({ name: 'Mira', connected: true });
  });

  it('serverless: a finished exchange does not lengthen the window of the next loss', async () => {
    const w = await connected({ cfg: { reconnectWindowMs: 400 }, tuning: { manualAnswerWaitMs: 60_000 } });
    serverless(w.host.session, w.client.session);
    w.client.session.debugAbortLink();
    await waitFor(() => w.host.session.state.link === 'reconnecting', 1500);
    await exchange(w.host.session.manualDriver(), w.client.session.manualDriver());
    await waitFor(() => w.host.session.state.link === 'connected' && w.client.session.state.link === 'connected', 2000);
    w.client.session.debugAbortLink();
    await waitFor(() => w.host.session.state.link === 'reconnecting', 1500);
    await waitFor(() => w.host.session.state.link === 'idle', 2500, 'the host goes on after its normal window');
  });

  it('serverless: a restarted app (no resume token) takes the seat through a new exchange', async () => {
    for (const windowMs of [5000, 150]) {
      const w = await connected({ cfg: { reconnectWindowMs: windowMs } });
      serverless(w.host.session, w.client.session);
      w.client.session.debugAbortLink();
      await waitFor(() => w.host.session.state.link === (windowMs > 1000 ? 'reconnecting' : 'idle'), 2000);
      const fresh = w.join('Neu');
      serverless(fresh.session);
      (fresh.session as unknown as { stopJoinTimers(): void }).stopJoinTimers();
      await exchange(w.host.session.manualDriver(), fresh.session.manualDriver());
      await waitFor(() => fresh.session.state.link === 'connected' && w.host.session.state.link === 'connected', 2000);
      expect(w.host.connected).toEqual([false, false]);
      expect(w.host.disconnected.filter((d) => d.final)).toHaveLength(1);
      expect(w.host.session.state.players[1]?.name).toBe('Neu');
      expect(internals(w.host.session).phase).toBe('up');
    }
  });
});
