import { describe, expect, it } from 'vitest';
import {
  MqttParser,
  encodeConnect,
  encodeDisconnect,
  encodePingReq,
  encodePubAck,
  encodePublish,
  encodeRemainingLength,
  encodeSubscribe,
  encodeUnsubscribe,
} from '../../../src/net/signaling/mqttPacket';
import { concatBytes, utf8 } from '../../../src/net/util/bytes';

describe('MQTT 3.1.1 packets', () => {
  it('encodes the remaining length like the spec examples', () => {
    expect(encodeRemainingLength(0)).toEqual([0x00]);
    expect(encodeRemainingLength(127)).toEqual([0x7f]);
    expect(encodeRemainingLength(128)).toEqual([0x80, 0x01]);
    expect(encodeRemainingLength(16383)).toEqual([0xff, 0x7f]);
    expect(encodeRemainingLength(16384)).toEqual([0x80, 0x80, 0x01]);
    expect(encodeRemainingLength(2097152)).toEqual([0x80, 0x80, 0x80, 0x01]);
    expect(encodeRemainingLength(268435455)).toEqual([0xff, 0xff, 0xff, 0x7f]);
    expect(() => encodeRemainingLength(268435456)).toThrow();
  });

  it('encodes CONNECT with clean session, keep-alive and client id', () => {
    const p = encodeConnect({ clientId: 'abc', keepAlive: 60 });
    expect(Array.from(p)).toEqual([0x10, 15, 0, 4, 0x4d, 0x51, 0x54, 0x54, 4, 0x02, 0, 60, 0, 3, 0x61, 0x62, 0x63]);
  });

  it('encodes CONNECT with a retained will', () => {
    const p = encodeConnect({ clientId: 'c', keepAlive: 30, will: { topic: 't/p', payload: new Uint8Array(0), retain: true } });
    // flags: clean session | will | will retain
    expect(p[9]).toBe(0x02 | 0x04 | 0x20);
    expect(Array.from(p.subarray(12))).toEqual([0, 1, 0x63, 0, 3, 0x74, 0x2f, 0x70, 0, 0]);
  });

  it('encodes SUBSCRIBE / UNSUBSCRIBE / PUBLISH / PINGREQ / DISCONNECT / PUBACK', () => {
    expect(Array.from(encodeSubscribe(7, ['a/b']))).toEqual([0x82, 8, 0, 7, 0, 3, 0x61, 0x2f, 0x62, 0]);
    expect(Array.from(encodeUnsubscribe(8, ['a']))).toEqual([0xa2, 5, 0, 8, 0, 1, 0x61]);
    expect(Array.from(encodePublish('a', new Uint8Array([1, 2]), false))).toEqual([0x30, 5, 0, 1, 0x61, 1, 2]);
    expect(encodePublish('a', new Uint8Array(0), true)[0]).toBe(0x31);
    expect(Array.from(encodePingReq())).toEqual([0xc0, 0]);
    expect(Array.from(encodeDisconnect())).toEqual([0xe0, 0]);
    expect(Array.from(encodePubAck(0x1234))).toEqual([0x40, 2, 0x12, 0x34]);
  });

  it('parses CONNACK, SUBACK, PINGRESP and PUBLISH (QoS 0 and 1, retained)', () => {
    const parser = new MqttParser();
    expect(parser.push(new Uint8Array([0x20, 2, 1, 0]))).toEqual([{ type: 'connack', sessionPresent: true, returnCode: 0 }]);
    expect(parser.push(new Uint8Array([0x90, 4, 0, 7, 0, 0x80]))).toEqual([{ type: 'suback', packetId: 7, granted: [0, 0x80] }]);
    expect(parser.push(new Uint8Array([0xd0, 0]))).toEqual([{ type: 'pingresp' }]);
    const pub = parser.push(encodePublish('topic/ä', utf8('héllo'), true));
    expect(pub).toHaveLength(1);
    expect(pub[0]).toMatchObject({ type: 'publish', topic: 'topic/ä', retain: true, qos: 0, dup: false });
    expect(new TextDecoder().decode((pub[0] as { payload: Uint8Array }).payload)).toBe('héllo');
    // QoS 1 with packet id
    const q1 = parser.push(new Uint8Array([0x32, 6, 0, 1, 0x61, 0, 9, 0x42]));
    expect(q1[0]).toMatchObject({ type: 'publish', topic: 'a', qos: 1, packetId: 9 });
    expect(Array.from((q1[0] as { payload: Uint8Array }).payload)).toEqual([0x42]);
  });

  it('reassembles packets split across frames and several packets in one frame', () => {
    const big = new Uint8Array(1000).map((_, i) => i & 255);
    const stream = concatBytes(encodePublish('x/y', big), new Uint8Array([0xd0, 0]), encodePublish('z', new Uint8Array([9])));
    const parser = new MqttParser();
    const got = [];
    // feed in awkward chunk sizes (splits the 2 byte remaining length as well)
    for (let o = 0; o < stream.length; ) {
      const n = Math.min(stream.length - o, o === 0 ? 2 : 333);
      got.push(...parser.push(stream.subarray(o, o + n)));
      o += n;
    }
    expect(got.map((p) => p.type)).toEqual(['publish', 'pingresp', 'publish']);
    expect(Array.from((got[0] as { payload: Uint8Array }).payload)).toEqual(Array.from(big));
    expect((got[2] as { topic: string }).topic).toBe('z');
    // payload must be a copy, not a view into the parser buffer
    parser.push(encodePublish('q', new Uint8Array(1200).fill(7)));
    expect(Array.from((got[0] as { payload: Uint8Array }).payload)).toEqual(Array.from(big));
  });

  it('rejects malformed input', () => {
    expect(() => new MqttParser().push(new Uint8Array([0x30, 0xff, 0xff, 0xff, 0xff, 0x01]))).toThrow();
    expect(() => new MqttParser(100).push(new Uint8Array([0x30, 0xc8, 0x01]))).toThrow(/too large/);
    expect(() => new MqttParser().push(new Uint8Array([0x20, 1, 0]))).toThrow();
  });
});
