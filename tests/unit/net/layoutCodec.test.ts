import { describe, expect, it } from 'vitest';
import { decodeLayout, encodeLayout, rleDecode, rleEncode } from '../../../src/net/replication/layoutCodec';
import { Tile, type RoomLayout } from '../../../src/sim/api';
import { Rng } from '../../../src/shared/rng';

function layout(w: number, h: number, fill: (x: number, y: number) => number): RoomLayout {
  const tiles = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles[y * w + x] = fill(x, y);
  return {
    roomId: 3,
    scene: 'fluesterwald',
    roomType: 'combat' as RoomLayout['roomType'],
    theme: 'lichtung',
    seed: 42,
    w,
    h,
    tiles,
    props: [{ def: 'fw_tree', x: 3.5, y: 4.25, rot: 1.5, scale: 1.2, variant: 9, ent: 0 }],
    hazards: [{ id: 1, def: 'hz_poison_plant', shape: 'circle', x: 5, y: 5, r: 2 }],
    lights: [{ x: 1, y: 2, z: 3, color: 0xffaa00, intensity: 1, radius: 6 }],
    spawns: [
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ],
    weather: 'fog',
    darkness: 0,
    tags: { center: { x: w / 2, y: h / 2 } },
  };
}

describe('RLE', () => {
  it('round trips runs, long runs and noise', () => {
    const rng = new Rng(8);
    const cases = [
      new Uint8Array(0),
      new Uint8Array([5]),
      new Uint8Array(1000).fill(1),
      new Uint8Array(255).fill(2),
      new Uint8Array(256).fill(3),
      Uint8Array.from({ length: 500 }, () => rng.int(0, 10)),
      Uint8Array.from({ length: 2080 }, (_, i) => (i % 52 < 2 ? 1 : 0)),
    ];
    for (const c of cases) expect(Array.from(rleDecode(rleEncode(c), c.length))).toEqual(Array.from(c));
    expect(Array.from(rleEncode(new Uint8Array(600).fill(7)))).toEqual([255, 7, 255, 7, 90, 7]);
  });

  it('rejects corrupt data', () => {
    expect(() => rleDecode(new Uint8Array([3, 1, 2]))).toThrow();
    expect(() => rleDecode(new Uint8Array([0, 1]))).toThrow();
    expect(() => rleDecode(new Uint8Array([3, 1]), 4)).toThrow(/mismatch/);
  });
});

describe('layout wire format', () => {
  it('round trips a full layout through JSON', () => {
    const l = layout(52, 40, (x, y) => (x === 0 || y === 0 || x === 51 || y === 39 ? Tile.Wall : (x + y) % 17 === 0 ? Tile.Water : Tile.Floor));
    const wire = encodeLayout(l);
    expect(typeof wire.tilesRle).toBe('string');
    expect('tiles' in wire).toBe(false);
    const json = JSON.stringify(wire);
    // the tile data shrinks a lot compared to a JSON number array
    expect(wire.tilesRle.length).toBeLessThan((52 * 40) / 2);
    const back = decodeLayout(JSON.parse(json));
    expect(back.tiles).toBeInstanceOf(Uint8Array);
    expect(Array.from(back.tiles)).toEqual(Array.from(l.tiles));
    expect({ ...back, tiles: null }).toEqual({ ...l, tiles: null });
    // the source layout is untouched
    expect(l.tiles.length).toBe(52 * 40);
  });

  it('rejects wrong sizes', () => {
    const wire = encodeLayout(layout(10, 10, () => 0));
    expect(() => decodeLayout({ ...wire, w: 11 })).toThrow();
    expect(() => decodeLayout({ ...wire, w: 0 })).toThrow();
    expect(() => decodeLayout({ ...wire, tilesRle: '!!!' })).toThrow();
  });
});
