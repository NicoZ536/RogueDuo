/**
 * PeerLink against a scripted stand-in for RTCPeerConnection: verifies the parts of the WebRTC choreography that
 * real browsers only exercise under unlucky timing — candidates arriving before their description, candidates of
 * the next ICE generation overtaking the restart offer, stale end-of-candidates markers, glare, hostile input and
 * complete clean-up. Real RTCPeerConnection behaviour is covered by tests/e2e/net in Chromium.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkClosedError, PeerLink, ufragOf, type LinkHandlers } from '../../../src/net/peerLink';

class FakeChannel {
  readyState = 'connecting';
  binaryType = '';
  bufferedAmount = 0;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  sent: unknown[] = [];
  constructor(
    readonly label: string,
    readonly init: RTCDataChannelInit,
  ) {}
  send(data: unknown): void {
    if (this.readyState !== 'open') throw new Error('InvalidStateError');
    this.sent.push(data);
  }
  close(): void {
    this.readyState = 'closed';
  }
  open(): void {
    this.readyState = 'open';
    this.onopen?.();
  }
}

const sdp = (ufrag: string): string => `v=0\r\na=ice-ufrag:${ufrag}\r\na=ice-pwd:${'p'.repeat(24)}\r\n`;

class FakePC {
  static last: FakePC | null = null;
  signalingState = 'stable';
  connectionState = 'new';
  iceConnectionState = 'new';
  iceGatheringState = 'new';
  localDescription: { type: string; sdp: string } | null = null;
  remoteDescription: { type: string; sdp: string } | null = null;
  channels: FakeChannel[] = [];
  added: RTCIceCandidateInit[] = [];
  calls: string[] = [];
  closed = false;
  localUfrag = 'L1';
  /** Throw / reject for candidates containing this text. */
  failOn = '';
  onicecandidate: ((ev: { candidate: unknown }) => void) | null = null;
  onicecandidateerror: ((ev: unknown) => void) | null = null;
  onicegatheringstatechange: (() => void) | null = null;
  oniceconnectionstatechange: (() => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  constructor(readonly config: RTCConfiguration) {
    // like browsers: one unusable ICE server entry rejects the whole configuration
    for (const s of config.iceServers ?? []) {
      for (const url of Array.isArray(s.urls) ? s.urls : [s.urls]) {
        if (!/^(stuns?|turns?):[^\s]+$/.test(url)) throw new SyntaxError(`invalid ICE server url ${url}`);
        if (/^turns?:/.test(url) && (!s.username || !s.credential)) throw new Error('InvalidAccessError: TURN needs username and credential');
      }
    }
    FakePC.last = this;
  }
  createDataChannel(label: string, init: RTCDataChannelInit): FakeChannel {
    const ch = new FakeChannel(label, init);
    this.channels.push(ch);
    return ch;
  }
  async createOffer(opts?: { iceRestart?: boolean }): Promise<{ type: string; sdp: string }> {
    if (opts?.iceRestart) this.localUfrag = `L${Number(this.localUfrag.slice(1)) + 1}`;
    return { type: 'offer', sdp: sdp(this.localUfrag) };
  }
  async createAnswer(): Promise<{ type: string; sdp: string }> {
    return { type: 'answer', sdp: sdp(this.localUfrag) };
  }
  async setLocalDescription(d: { type: string; sdp?: string }): Promise<void> {
    this.calls.push(`local:${d.type}`);
    if (d.type === 'rollback') {
      this.signalingState = 'stable';
      return;
    }
    this.localDescription = { type: d.type, sdp: d.sdp ?? '' };
    this.signalingState = d.type === 'offer' ? 'have-local-offer' : 'stable';
  }
  async setRemoteDescription(d: { type: string; sdp: string }): Promise<void> {
    this.calls.push(`remote:${d.type}`);
    if (d.type === 'offer' && this.signalingState === 'have-local-offer') throw new Error('InvalidStateError: glare');
    this.remoteDescription = d;
    this.signalingState = d.type === 'offer' ? 'have-remote-offer' : 'stable';
  }
  addIceCandidate(c: RTCIceCandidateInit): Promise<void> {
    if (this.failOn && String(c.candidate).includes(this.failOn)) {
      if (this.failOn === 'SYNC') throw new TypeError('sync failure');
      return Promise.reject(new Error('OperationError'));
    }
    this.added.push(c);
    return Promise.resolve();
  }
  async getStats(): Promise<Map<string, unknown>> {
    return new Map();
  }
  close(): void {
    this.closed = true;
    this.connectionState = 'closed';
  }
}

function harness() {
  const log: string[] = [];
  const ice: (RTCIceCandidateInit | null)[] = [];
  const lost: string[] = [];
  let opened = 0;
  const h: LinkHandlers = {
    onIce: (c) => ice.push(c),
    onOpen: () => opened++,
    onLost: (r) => lost.push(r),
    onState: () => undefined,
    onReliable: () => undefined,
    onBinary: () => undefined,
    onLog: (l) => log.push(l),
  };
  const link = new PeerLink([{ urls: 'stun:stun.example:3478' }], h);
  const pc = FakePC.last!;
  return { link, pc, log, ice, lost, opened: () => opened };
}

const cand = (n: number, ufrag?: string): RTCIceCandidateInit => ({
  candidate: `candidate:${n} 1 udp 2113937151 192.0.2.${n} 5000${n} typ host`,
  sdpMid: '0',
  sdpMLineIndex: 0,
  ...(ufrag ? { usernameFragment: ufrag } : {}),
});

describe('PeerLink (scripted RTCPeerConnection)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('RTCPeerConnection', FakePC);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('creates two negotiated channels with fixed ids: 0 reliable+ordered, 1 unordered without retransmits', () => {
    const { pc } = harness();
    expect(pc.channels.map((c) => [c.label, c.init])).toEqual([
      ['r', { negotiated: true, id: 0, ordered: true }],
      ['u', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }],
    ]);
    expect(pc.channels.every((c) => c.binaryType === 'arraybuffer')).toBe(true);
  });

  it('reports open only when BOTH channels are open, exactly once', () => {
    const { pc, opened } = harness();
    pc.channels[0]!.open();
    expect(opened()).toBe(0);
    pc.channels[1]!.open();
    pc.channels[1]!.onopen?.();
    expect(opened()).toBe(1);
  });

  it('queues candidates until the remote description is applied (offer side and answer side)', async () => {
    const a = harness();
    await a.link.createOffer();
    a.link.addIce(cand(1, 'R1'));
    a.link.addIce(cand(2, 'R1'));
    expect(a.pc.added).toEqual([]);
    await a.link.acceptAnswer(sdp('R1'));
    expect(a.pc.added.map((c) => c.candidate)).toEqual([cand(1).candidate, cand(2).candidate]);

    const b = harness();
    b.link.addIce(cand(3, 'H1'));
    expect(b.pc.added).toEqual([]);
    await b.link.acceptOffer(sdp('H1'));
    expect(b.pc.added.map((c) => c.candidate)).toEqual([cand(3).candidate]);
  });

  it('ICE restart: candidates of the NEW generation that overtake the restart description are held and applied after it', async () => {
    const { link, pc } = harness();
    await link.acceptOffer(sdp('H1'));
    link.addIce(cand(1, 'H1'));
    expect(pc.added).toHaveLength(1);
    // the host restarted ICE; its new candidates arrive before the restart offer
    link.addIce(cand(2, 'H2'));
    link.addIce(cand(3, 'H2'));
    expect(pc.added).toHaveLength(1); // not added to the old generation (the browser would reject and lose them)
    await link.acceptOffer(sdp('H2'));
    expect(pc.added.map((c) => c.usernameFragment)).toEqual(['H1', 'H2', 'H2']);
    // a straggler of the OLD generation after the restart is never applied to the new one
    link.addIce(cand(4, 'H1'));
    expect(pc.added).toHaveLength(3);
  });

  it('same on the offering side: the answerer\'s new candidates may arrive before its answer', async () => {
    const { link, pc } = harness();
    await link.createOffer();
    await link.acceptAnswer(sdp('C1'));
    await link.createOffer(true);
    link.addIce(cand(1, 'C2'));
    expect(pc.added).toEqual([]);
    await link.acceptAnswer(sdp('C2'));
    expect(pc.added.map((c) => c.usernameFragment)).toEqual(['C2']);
  });

  it('candidates without a username fragment (older engines) are applied directly', async () => {
    const { link, pc } = harness();
    await link.acceptOffer(sdp('H1'));
    link.addIce(cand(1));
    expect(pc.added).toHaveLength(1);
  });

  it('end-of-candidates: tagged with the own ufrag when sent, applied late, dropped when stale', async () => {
    const { link, pc, ice } = harness();
    await link.acceptOffer(sdp('H1'));
    // outgoing: the browser signals the end with a null candidate
    pc.onicecandidate?.({ candidate: null });
    expect(ice).toEqual([{ candidate: '', sdpMid: '0', sdpMLineIndex: 0, usernameFragment: 'L1' }]);
    // incoming marker of the current generation: not applied right away (a straggling candidate may follow) …
    link.addIce({ candidate: '', sdpMid: '0', sdpMLineIndex: 0, usernameFragment: 'H1' });
    link.addIce(cand(9, 'H1'));
    expect(pc.added.map((c) => c.candidate)).toEqual([cand(9).candidate]);
    vi.advanceTimersByTime(1600);
    expect(pc.added.map((c) => c.candidate)).toEqual([cand(9).candidate, '']);
    // … and a marker that belongs to a generation replaced meanwhile never ends the new one
    link.addIce(null);
    await link.acceptOffer(sdp('H2'));
    vi.advanceTimersByTime(5000);
    expect(pc.added.filter((c) => c.candidate === '')).toHaveLength(1);
    link.addIce({ candidate: '', sdpMid: '0', sdpMLineIndex: 0, usernameFragment: 'H1' });
    vi.advanceTimersByTime(5000);
    expect(pc.added.filter((c) => c.candidate === '')).toHaveLength(1);
  });

  it('glare: an incoming offer while a local offer is pending rolls the local offer back first', async () => {
    const { link, pc } = harness();
    await link.createOffer();
    expect(pc.signalingState).toBe('have-local-offer');
    const answer = await link.acceptOffer(sdp('H1'));
    expect(pc.calls).toEqual(['local:offer', 'local:rollback', 'remote:offer', 'local:answer']);
    expect(ufragOf(answer)).toBe('L1');
  });

  it('close() settles descriptions that are still being created — browsers leave those promises pending forever', async () => {
    const hang = (): Promise<never> => new Promise<never>(() => undefined);
    const steps: [string, (pc: FakePC) => void, (l: PeerLink) => Promise<unknown>][] = [
      ['createOffer', (pc) => (pc.createOffer = hang), (l) => l.createOffer()],
      ['setLocalDescription', (pc) => (pc.setLocalDescription = hang), (l) => l.createOffer()],
      ['setRemoteDescription', (pc) => (pc.setRemoteDescription = hang), (l) => l.acceptOffer(sdp('H1'))],
      ['createAnswer', (pc) => (pc.createAnswer = hang), (l) => l.acceptOffer(sdp('H1'))],
    ];
    for (const [name, breakIt, run] of steps) {
      const { link, pc } = harness();
      breakIt(pc);
      let outcome: unknown = 'pending';
      run(link).then(
        () => (outcome = 'resolved'),
        (err: unknown) => (outcome = err),
      );
      await vi.advanceTimersByTimeAsync(1000);
      expect(outcome, name).toBe('pending');
      link.close();
      await vi.advanceTimersByTimeAsync(0);
      expect(outcome, name).toBeInstanceOf(LinkClosedError);
      await expect(link.createOffer(), 'after close').rejects.toBeInstanceOf(LinkClosedError);
    }
  });

  it('ignores duplicate / stale answers', async () => {
    const { link, pc } = harness();
    await link.createOffer();
    await link.acceptAnswer(sdp('C1'));
    await link.acceptAnswer(sdp('C9'));
    expect(pc.calls.filter((c) => c === 'remote:answer')).toHaveLength(1);
  });

  it('hostile or broken candidates never throw (sync or async) and cannot grow the queues without bound', async () => {
    const { link, pc } = harness();
    for (let i = 0; i < 500; i++) link.addIce(cand(i % 200, 'X'));
    await link.acceptOffer(sdp('H1'));
    expect(pc.added).toEqual([]); // wrong generation: none applied …
    for (let i = 0; i < 500; i++) link.addIce(cand(i % 200, 'Y'));
    await link.acceptOffer(sdp('Y'));
    expect(pc.added.length).toBeLessThanOrEqual(32); // … and at most the bounded tail is kept
    pc.failOn = 'SYNC';
    expect(() => link.addIce({ candidate: 'SYNC', usernameFragment: 'Y' })).not.toThrow();
    pc.failOn = 'ASYNC';
    expect(() => link.addIce({ candidate: 'ASYNC', usernameFragment: 'Y' })).not.toThrow();
    expect(() => link.addIce('garbage' as unknown as RTCIceCandidateInit)).not.toThrow();
    expect(() => link.addIce({} as RTCIceCandidateInit)).not.toThrow();
    await vi.advanceTimersByTimeAsync(10);
  });

  it('logs STUN / TURN server problems in German, once per server', () => {
    const { pc, log } = harness();
    const err = (url: string, errorCode: number): void => pc.onicecandidateerror?.({ url, errorCode });
    err('stun:stun.example:3478', 701);
    err('stun:stun.example:3478', 701);
    err('turn:turn.example:3478?transport=udp', 401);
    err('turn:relay.example:3478', 701);
    expect(log).toEqual([
      'ICE: STUN-Server stun:stun.example:3478 antwortet nicht (Fehler 701) – ohne Internet ist nur das lokale Netz nutzbar.',
      'ICE: turn:turn.example:3478 lehnt die Zugangsdaten ab (Fehler 401) – TURN-Benutzername/Passwort prüfen.',
      'ICE: TURN-Server turn:relay.example:3478 antwortet nicht (Fehler 701).',
    ]);
  });

  it('reports the loss when a channel closes or the connection fails, and nothing after close()', () => {
    const { link, pc, lost } = harness();
    pc.channels[0]!.open();
    pc.channels[1]!.open();
    pc.connectionState = 'failed';
    pc.onconnectionstatechange?.();
    expect(lost).toEqual(['ICE fehlgeschlagen']);
    link.close();
    expect(pc.closed).toBe(true);
    // every callback is detached: late browser events cannot reach a closed link
    expect([pc.onicecandidate, pc.onicecandidateerror, pc.onicegatheringstatechange, pc.oniceconnectionstatechange, pc.onconnectionstatechange]).toEqual([null, null, null, null, null]);
    for (const ch of pc.channels) expect([ch.onopen, ch.onclose, ch.onmessage, ch.onerror, ch.readyState]).toEqual([null, null, null, null, 'closed']);
    expect(link.isOpen).toBe(false);
    expect(link.alive).toBe(false);
    expect(link.sendReliable('x')).toBe(false);
    expect(link.sendBinary(new Uint8Array(1))).toBe(false);
    expect(link.canSendBinary()).toBe(false);
    link.addIce(cand(1));
    expect(pc.added).toEqual([]);
    expect(vi.getTimerCount()).toBe(0); // no timer left behind
    link.close(); // idempotent
  });

  it('close() also releases a pending waitIceComplete and a pending end-of-candidates timer', async () => {
    const { link, pc } = harness();
    await link.acceptOffer(sdp('H1'));
    link.addIce(null);
    let done = false;
    void link.waitIceComplete(60000).then(() => (done = true));
    link.close();
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(pc.added).toEqual([]);
  });

  it('send functions report failure instead of throwing while the channels are not open; back-pressure at 64 kB', () => {
    const { link, pc } = harness();
    expect(link.sendReliable('x')).toBe(false);
    expect(link.sendBinary(new Uint8Array(4))).toBe(false);
    pc.channels[0]!.open();
    pc.channels[1]!.open();
    expect(link.sendReliable('x')).toBe(true);
    expect(link.canSendBinary()).toBe(true);
    pc.channels[1]!.bufferedAmount = 64 * 1024;
    expect(link.canSendBinary()).toBe(false);
  });
  it('an unusable ICE server entry (typo, TURN without credentials) is left out instead of breaking every connection', () => {
    const log: string[] = [];
    const h: LinkHandlers = { onIce: () => undefined, onOpen: () => undefined, onLost: () => undefined, onState: () => undefined, onReliable: () => undefined, onBinary: () => undefined, onLog: (l) => log.push(l) };
    const servers: RTCIceServer[] = [
      { urls: 'stun:stun.example:3478' },
      { urls: 'turn:relay.example:3478' }, // no user name / password
      { urls: 'turn:my relay:3478', username: 'u', credential: 'p' }, // space in the host name
      { urls: ['turn:ok.example:3478', 'turns:ok.example:5349'], username: 'u', credential: 'p' },
    ];
    const link = new PeerLink(servers, h);
    expect(FakePC.last!.config.iceServers).toEqual([servers[0], servers[3]]);
    expect(log.filter((l) => l.includes('ungültig'))).toHaveLength(2);
    expect(log.join('\n')).toContain('turn:relay.example:3478');
    link.close();
    // everything unusable → local network only, still no exception
    const local = new PeerLink([{ urls: 'turn:x' }], h);
    expect(FakePC.last!.config.iceServers).toEqual([]);
    local.close();
    // a valid list is passed through untouched (same array, no probing side effects on the result)
    const fine: RTCIceServer[] = [{ urls: 'stun:stun.example:3478' }];
    const ok = new PeerLink(fine, h);
    expect(FakePC.last!.config.iceServers).toBe(fine);
    ok.close();
  });
});
