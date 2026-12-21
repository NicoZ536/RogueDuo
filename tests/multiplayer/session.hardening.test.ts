/**
 * Hardening tests for states in which a session could wait forever or silently lose data:
 * unanswered join requests, a reliable channel that refuses frames, listeners that throw, links that report
 * during construction. Scaffolding: helpers/sessionWorld.ts.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LinkFactory } from '../../src/net/peerLink';
import { baseCfg, chat, internals, sessionWorlds, sleep, texts, waitFor } from './helpers/sessionWorld';

describe('NetSession hardening', () => {
  const { world, connected, cleanup, skewClocks } = sessionWorlds();
  afterEach(cleanup);

  it('a code-only join request whose sender vanished does not stay on the host screen forever; a frozen host does not drop it early', async () => {
    const jump = skewClocks();
    const w = world({ tuning: { confirmTimeoutMs: 60000 } });
    const c = w.join('Tipper', false);
    await waitFor(() => w.host.session.state.pendingJoin?.name === 'Tipper', 1000, 'host is asked');
    // while the device keeps asking, the question stays (longer than the expiry time)
    await sleep(1300);
    expect(w.host.session.state.pendingJoin).toEqual({ name: 'Tipper' });
    // the asking device disappears without a goodbye (app killed, signaling gone)
    w.wire.rule = (from) => (from === 'client' ? 'drop' : 'pass');
    // … and the host page is frozen for a while: the deadline must not have "elapsed" during the freeze
    jump(30000);
    await sleep(3 * baseCfg.heartbeatMs);
    expect(w.host.session.state.pendingJoin).toEqual({ name: 'Tipper' });
    await waitFor(() => w.host.session.state.pendingJoin === null, 2500, 'pending join expired');
    expect(w.host.session.state.log.join('\n')).toContain('verfallen');
    expect(w.host.session.state.link).toBe('signaling');
    // a late tap on "confirm" is harmless
    w.host.session.confirmJoin(true);
    await sleep(30);
    expect(w.host.session.state.link).toBe('signaling');
    expect(w.wire.sent('host', 'offer')).toHaveLength(0);
    c.session.close();
  });

  // ───────────────────────────── reliable channel refuses frames (send buffer full) ─────────────────────────────

  /** Client links whose reliable channel can be made to refuse sequenced frames (like a full send buffer). */
  function refusing(): { wrap: (make: LinkFactory) => LinkFactory; refuse: (link: number, on: boolean) => void; refused: number[] } {
    const on = new Set<number>();
    const refused: number[] = [];
    let created = 0;
    return {
      refused,
      refuse: (link, v) => void (v ? on.add(link) : on.delete(link)),
      wrap: (make) => (ice, h) => {
        const link = make(ice, h);
        const index = ++created;
        const send = link.sendReliable.bind(link);
        link.sendReliable = (text) => {
          if (on.has(index) && text.charCodeAt(0) !== 67 /* C: heartbeats still pass */) {
            refused.push(index);
            return false;
          }
          return send(text);
        };
        return link;
      },
    };
  }

  it('frames the channel refused for a moment are sent again in order: nothing lost, nothing twice, no reconnect', async () => {
    const r = refusing();
    const { host, client } = await connected({ wrapClientLink: r.wrap });
    client.session.send(chat('vorher'));
    await waitFor(() => texts(host).includes('vorher'));
    r.refuse(1, true);
    for (let i = 0; i < 4; i++) client.session.send(chat('stau-' + i));
    await sleep(3 * baseCfg.heartbeatMs);
    expect(r.refused.length).toBeGreaterThan(0);
    expect(texts(host)).toEqual(['vorher']); // the gap holds everything back
    r.refuse(1, false);
    client.session.send(chat('danach'));
    await waitFor(() => texts(host).length === 6, 1500, 'retransmitted');
    expect(texts(host)).toEqual(['vorher', 'stau-0', 'stau-1', 'stau-2', 'stau-3', 'danach']);
    await sleep(150);
    expect(texts(host)).toHaveLength(6); // retransmissions were not delivered twice
    expect(client.disconnected).toEqual([]);
    expect(host.disconnected).toEqual([]);
    expect(internals(client.session).linkGen).toBe(1);
    // the other direction was never affected
    host.session.send(chat('vom-host'));
    await waitFor(() => texts(client).includes('vom-host'));
  });

  it('a reliable channel that keeps refusing is given up: fresh connection, same session, every message exactly once', async () => {
    const r = refusing();
    const { host, client } = await connected({ wrapClientLink: r.wrap });
    r.refuse(1, true); // the first connection object never accepts a sequenced frame again
    for (let i = 0; i < 5; i++) client.session.send(chat('c-' + i));
    await waitFor(() => client.disconnected.length === 1, 2500, 'client gives the link up');
    expect(client.disconnected[0]).toEqual({ final: false, reason: 'zuverlässiger Kanal blockiert' });
    host.session.send(chat('h-während'));
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected' && client.connected.includes(true), 4000, 'resumed on a new link');
    await waitFor(() => texts(host).length === 5 && texts(client).includes('h-während'), 1500, 'queues flushed');
    expect(texts(host)).toEqual(['c-0', 'c-1', 'c-2', 'c-3', 'c-4']);
    expect(texts(client)).toEqual(['h-während']);
    expect(internals(client.session).linkGen).toBeGreaterThan(1);
    expect(host.session.state.players[1]).toMatchObject({ name: 'Mira', connected: true });
    expect(host.disconnected.every((d) => !d.final)).toBe(true);
  });

  it('a listener that throws (UI bug) cannot stall the state machine: loss, reconnect and delivery still work', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { host, client, net } = await connected();
    for (const p of [host, client]) {
      p.session.on('state', () => {
        throw new Error('kaputter Zustands-Listener');
      });
      p.session.on('disconnected', () => {
        throw new Error('kaputter Listener');
      });
      p.session.on('message', () => {
        throw new Error('kaputter Nachrichten-Listener');
      });
    }
    net.blocked = true;
    await waitFor(() => host.session.state.link === 'reconnecting' && client.session.state.link === 'reconnecting', 2000, 'loss handled despite throwing listeners');
    client.session.send(chat('trotzdem'));
    net.blocked = false;
    await waitFor(() => host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000, 'reconnected');
    await waitFor(() => texts(host).includes('trotzdem'), 1500);
    host.session.send(chat('und zurück'));
    await waitFor(() => texts(client).includes('und zurück'), 1500);
    expect(errors).toHaveBeenCalled();
  });

  it('a link that reports something while it is still being constructed (ignored ICE server entry) does not break the session', async () => {
    const w = world({
      wrapClientLink: (make) => (ice, h) => {
        h.onLog('ICE: Server-Eintrag „turn:x“ ist ungültig und wird ignoriert.');
        return make(ice, h);
      },
    });
    const client = w.join();
    await waitFor(() => w.host.session.state.link === 'connected' && client.session.state.link === 'connected', 3000, 'connected');
    expect(client.session.state.log.join('\n')).toContain('ungültig und wird ignoriert');
    expect(client.session.state.error).toBeNull();
  });
});
