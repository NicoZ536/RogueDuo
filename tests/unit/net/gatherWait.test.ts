/** Offline codes: how long a side waits for ICE candidates before it produces its code (PeerLink.waitIceComplete). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PeerLink } from '@/net/peerLink';

class FakePC {
  iceGatheringState = 'gathering';
  onicecandidate: ((ev: { candidate: unknown }) => void) | null = null;
  localDescription = null;
  createDataChannel(): object {
    return { readyState: 'connecting', close: () => undefined };
  }
  close(): void {
    // nothing to release
  }
}
const candidate = { candidate: 'candidate:1 1 udp 2122260223 abc.local 50000 typ host', type: 'host', toJSON: () => ({}) };

function gathering(iceServers: RTCIceServer[] = []): { pc: FakePC; done(): boolean } {
  const link = new PeerLink(iceServers, { onOpen() {}, onLost() {}, onIce() {}, onReliable() {}, onBinary() {}, onLog() {} } as unknown as ConstructorParameters<typeof PeerLink>[1]);
  let done = false;
  void link.waitIceComplete(2500).then(() => (done = true));
  return { pc: link.pc as unknown as FakePC, done: () => done };
}

describe('waiting for ICE candidates', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('RTCPeerConnection', FakePC);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('a slow device gets more time for its first candidate: a code without one can never connect', async () => {
    const g = gathering();
    await vi.advanceTimersByTimeAsync(6000);
    expect(g.done()).toBe(false);
    g.pc.onicecandidate!({ candidate });
    await vi.advanceTimersByTimeAsync(200);
    expect(g.done()).toBe(false); // the other interfaces follow within moments
    await vi.advanceTimersByTimeAsync(400);
    expect(g.done()).toBe(true);
  });

  it('the normal limit still applies once there is a candidate, and nobody waits forever', async () => {
    const g = gathering([{ urls: 'stun:stun.invalid:3478' }]); // no answer: only the local candidate
    g.pc.onicecandidate!({ candidate });
    await vi.advanceTimersByTimeAsync(2300);
    expect(g.done()).toBe(false);
    await vi.advanceTimersByTimeAsync(300);
    expect(g.done()).toBe(true);

    const none = gathering();
    await vi.advanceTimersByTimeAsync(15_100);
    expect(none.done()).toBe(true);
  });
});
