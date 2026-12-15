import { describe, expect, it } from 'vitest';
import { buildSdp, decodeEssence, encodeEssence, extractSdp, manualBlobKind, packSdp, unpackSdp } from '../../../src/net/signaling/sdpPack';
import { qrMatrix } from '../../../src/net/qr';

// Shape of a real Chromium data-channel offer after ICE gathering (values shortened where irrelevant).
const CHROME_OFFER = [
  'v=0',
  'o=- 5489204729365927104 2 IN IP4 127.0.0.1',
  's=-',
  't=0 0',
  'a=group:BUNDLE 0',
  'a=extmap-allow-mixed',
  'a=msid-semantic: WMS',
  'm=application 53123 UDP/DTLS/SCTP webrtc-datachannel',
  'c=IN IP4 203.0.113.7',
  'a=candidate:1467250027 1 udp 2113937151 6f1c7e0c-9a2b-4c3d-8e4f-0123456789ab.local 53123 typ host generation 0 network-cost 999',
  'a=candidate:842163049 1 udp 1677729535 203.0.113.7 53123 typ srflx raddr 0.0.0.0 rport 0 generation 0 network-cost 999',
  'a=candidate:3344556677 1 udp 2113939711 2001:db8::1:2 53124 typ host generation 0 network-cost 999',
  'a=candidate:1234 1 tcp 1518280447 192.168.178.20 9 typ host tcptype active generation 0',
  'a=candidate:99 1 udp 41885695 198.51.100.9 61000 typ relay raddr 203.0.113.7 rport 53123 generation 0',
  'a=ice-ufrag:Xy3+',
  'a=ice-pwd:abcdEFGHijklMNOPqrst+/12',
  'a=ice-options:trickle',
  'a=fingerprint:sha-256 8A:1B:2C:3D:4E:5F:60:71:82:93:A4:B5:C6:D7:E8:F9:0A:1B:2C:3D:4E:5F:60:71:82:93:A4:B5:C6:D7:E8:F9',
  'a=setup:actpass',
  'a=mid:0',
  'a=sctp-port:5000',
  'a=max-message-size:262144',
  '',
].join('\r\n');

// Safari-like answer: only an mDNS host candidate, setup:active
const SAFARI_ANSWER = [
  'v=0',
  'o=- 1 2 IN IP4 127.0.0.1',
  's=-',
  't=0 0',
  'a=group:BUNDLE 0',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
  'c=IN IP4 0.0.0.0',
  'a=candidate:1 1 UDP 2122260223 0d7a3b11-22cc-4dde-9f00-aabbccddeeff.local 50001 typ host',
  'a=ice-ufrag:abcd',
  'a=ice-pwd:0123456789abcdefghijklmn',
  'a=fingerprint:sha-256 00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF',
  'a=setup:active',
  'a=mid:0',
  'a=sctp-port:5000',
  '',
].join('\r\n');

describe('SDP packing for the QR handshake', () => {
  it('extracts what a data-channel session needs and drops TCP candidates', () => {
    const e = extractSdp('offer', CHROME_OFFER);
    expect(e.ufrag).toBe('Xy3+');
    expect(e.pwd).toBe('abcdEFGHijklMNOPqrst+/12');
    expect(e.setup).toBe('actpass');
    expect(e.sctpPort).toBe(5000);
    expect(e.maxMessageSize).toBe(262144);
    expect(e.fingerprint).toHaveLength(32);
    expect(e.candidates.map((c) => c.type)).toEqual(['host', 'srflx', 'relay', 'host']); // LAN first, IPv6 last
    expect(e.candidates.every((c) => !c.address.startsWith('192.168.178.20'))).toBe(true);
  });

  it('round trips the binary essence exactly', () => {
    for (const [type, sdp] of [
      ['offer', CHROME_OFFER],
      ['answer', SAFARI_ANSWER],
    ] as const) {
      const e = extractSdp(type, sdp);
      const back = decodeEssence(type, encodeEssence(e));
      expect(back.ufrag).toBe(e.ufrag);
      expect(back.pwd).toBe(e.pwd);
      expect(Array.from(back.fingerprint)).toEqual(Array.from(e.fingerprint));
      expect(back.setup).toBe(e.setup);
      expect(back.sctpPort).toBe(e.sctpPort);
      expect(back.maxMessageSize).toBe(e.maxMessageSize);
      expect(back.candidates.map((c) => ({ ...c, address: c.address.toLowerCase() }))).toEqual(
        e.candidates.map((c) => ({ ...c, address: c.address.includes(':') ? '2001:db8:0:0:0:0:1:2' : c.address.toLowerCase() })),
      );
    }
  });

  it('packs to a short string and rebuilds a valid SDP', async () => {
    const blob = await packSdp('offer', CHROME_OFFER);
    expect(blob.startsWith('RDO1.')).toBe(true);
    expect(blob).toMatch(/^RDO1\.[A-Za-z0-9_-]+$/);
    expect(manualBlobKind(blob)).toBe('offer');
    expect(blob.length).toBeLessThan(260);
    expect(blob.length).toBeLessThan(CHROME_OFFER.length / 4);
    const { sdp, type } = await unpackSdp(blob, 'offer');
    expect(type).toBe('offer');
    expect(sdp).toContain('m=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n');
    expect(sdp).toContain('a=ice-ufrag:Xy3+\r\n');
    expect(sdp).toContain('a=ice-pwd:abcdEFGHijklMNOPqrst+/12\r\n');
    expect(sdp).toContain('a=fingerprint:sha-256 8A:1B:2C:3D:4E:5F:60:71:82:93:A4:B5:C6:D7:E8:F9:0A:1B:2C:3D:4E:5F:60:71:82:93:A4:B5:C6:D7:E8:F9\r\n');
    expect(sdp).toContain('a=setup:actpass\r\n');
    expect(sdp).toContain('a=sctp-port:5000\r\n');
    expect(sdp).toContain(' 6f1c7e0c-9a2b-4c3d-8e4f-0123456789ab.local 53123 typ host\r\n');
    expect(sdp).toContain(' 203.0.113.7 53123 typ srflx raddr 0.0.0.0 rport 0\r\n');
    expect(sdp).toContain(' 198.51.100.9 61000 typ relay raddr 0.0.0.0 rport 0\r\n');
    expect(sdp).toContain(' 2001:db8:0:0:0:0:1:2 53124 typ host\r\n');
    expect(sdp).not.toContain('tcp');
    expect(sdp.endsWith('\r\n')).toBe(true);
    // re-extracting the rebuilt SDP gives the same essence (idempotent)
    expect(await packSdp('offer', sdp)).toBe(blob);

    const answer = await packSdp('answer', SAFARI_ANSWER);
    expect(manualBlobKind(answer)).toBe('answer');
    expect(answer.length).toBeLessThan(130);
    expect((await unpackSdp(answer, 'answer')).sdp).toContain('a=setup:active\r\n');
  });

  it('fits a QR code comfortably (measured sizes)', async () => {
    const offer = await packSdp('offer', CHROME_OFFER);
    const answer = await packSdp('answer', SAFARI_ANSWER);
    const offerModules = qrMatrix(offer).length;
    const answerModules = qrMatrix(answer).length;
    // printed by `npx vitest run tests/unit/net/sdpPack.test.ts --reporter verbose` for docs/NETWORKING.md
    console.info(`[sdpPack] offer with 4 candidates: ${offer.length} chars → QR ${offerModules}×${offerModules}; answer with 1 candidate: ${answer.length} chars → QR ${answerModules}×${answerModules}`);
    expect(offerModules).toBeLessThanOrEqual(65); // version 12 or smaller
    expect(answerModules).toBeLessThanOrEqual(49);
  });

  it('rejects wrong kinds, garbage and unsupported versions', async () => {
    const offer = await packSdp('offer', CHROME_OFFER);
    await expect(unpackSdp(offer, 'answer')).rejects.toThrow(/answer/);
    await expect(unpackSdp('hello', 'offer')).rejects.toThrow();
    await expect(unpackSdp('RDO1.', 'offer')).rejects.toThrow();
    await expect(unpackSdp('RDO1.AAAA', 'offer')).rejects.toThrow();
    await expect(unpackSdp(offer.slice(0, 60), 'offer')).rejects.toThrow();
    await expect(unpackSdp('RDO1.' + 'Ag' + offer.slice(7), 'offer')).rejects.toThrow(/version/);
    expect(manualBlobKind('https://x.test/?j=ABCDEF.s')).toBeNull();
    expect(() => extractSdp('offer', 'v=0\r\n')).toThrow();
    expect(() => buildSdp(decodeEssence('offer', new Uint8Array(3)))).toThrow();
  });
});
