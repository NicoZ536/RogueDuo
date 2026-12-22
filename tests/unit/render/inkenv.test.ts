import { describe, expect, it } from 'vitest';
import { Tile } from '../../../src/sim/api';
import { TileField, isFloor, isMass } from '../../../src/render/env/ground/field';
import { medallionFits, paintGround } from '../../../src/render/env/inkGround';
import { CLEARING_GROUND } from '../../../src/render/env/kits/fw/moods';
import { registerFluesterwaldProps } from '../../../src/render/env/kits/fluesterwaldProps';
import { crownParts, ivyParts } from '../../../src/render/env/kits/fw/growth';
import { fluesterwaldLook } from '../../../src/render/env/kits/fw/look';
import { genericLook } from '../../../src/render/env/kits/generic';
import { Bank, lowTiles } from '../../../src/render/env/ink/terrain';
import { propVisuals } from '../../../src/render/env/props';
import { buildShowcaseLayout } from '../../../src/render/harness/showcaseLayout';
import { tufts } from '../../../src/render/models/anatomy';
import { rbox } from '../../../src/render/models/sculpt';
import type { PartDef } from '../../../src/render/models';

const layout = buildShowcaseLayout();

function outwardShare(p: PartDef): number {
  if (p.shape !== 'tris' || !p.normals) throw new Error('expected raw triangles with normals');
  const T = p.tris;
  let ok = 0;
  for (let t = 0; t < T.length; t += 9) {
    const u = [0, 1, 2].map((k) => (T[t + 3 + k] as number) - (T[t + k] as number)) as [number, number, number];
    const v = [0, 1, 2].map((k) => (T[t + 6 + k] as number) - (T[t + k] as number)) as [number, number, number];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if ((n[0] as number) * (p.normals[t] as number) + (n[1] as number) * (p.normals[t + 1] as number) + (n[2] as number) * (p.normals[t + 2] as number) > 0) ok++;
  }
  return ok / (T.length / 9);
}

describe('ink environment', () => {
  it('blurs the tile grid without moving the outline by more than a quarter metre', () => {
    const w = 12;
    const tiles = new Uint8Array(w * w).fill(Tile.Wall);
    for (let y = 3; y < 9; y++) for (let x = 3; x < 9; x++) tiles[y * w + x] = Tile.Floor;
    const f = new TileField(tiles, w, w, isMass, 1);
    expect(f.at(6, 6)).toBeCloseTo(0, 5);
    expect(f.at(1, 1)).toBeCloseTo(1, 5);
    expect(f.at(2.75, 6)).toBeGreaterThan(0.5);
    expect(f.at(3.25, 6)).toBeLessThan(0.5);
    expect(isFloor(Tile.Pit)).toBe(false);
  });

  it('keeps walkable ground flat and the camera side of a room low', () => {
    const bank = new Bank(layout);
    const low = lowTiles(layout);
    let checked = 0;
    for (let y = 2; y < layout.h - 2; y++) for (let x = 2; x < layout.w - 2; x++) {
      const t = layout.tiles[y * layout.w + x] as number;
      if (isFloor(t) && bank.inside(x + 0.5, y + 0.5) < 0.3) {
        expect(bank.height(x + 0.5, y + 0.5)).toBe(0);
        checked++;
      }
      if (low[y * layout.w + x] && bank.lowness(x + 0.5, y + 0.5) >= 1) expect(bank.height(x + 0.5, y + 0.5)).toBeLessThan(0.45);
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('only lays the medallion where it fits and degrades without a canvas', () => {
    expect(medallionFits(layout, 23.6, 13.8)).toBe(true);
    expect(medallionFits(layout, 4, 4)).toBe(false);
    expect(paintGround(layout, CLEARING_GROUND, [], { ppm: 8, lightPpm: 4, shadowDir: [0, 1], shadowLen: 0.8, pools: [] })).toBeNull();
  });

  it('has a geometry for every species and stand-in of the Flüsterwald look', () => {
    registerFluesterwaldProps();
    for (const theme of ['lichtung', 'tempelruine', 'dunkelhain', 'wurzelpfad', 'sumpf']) {
      const look = fluesterwaldLook({ ...layout, theme });
      for (const s of look.species) {
        const g = propVisuals.geometry(s.id, 1);
        expect(g, s.id).not.toBeNull();
        const tris = g!.getAttribute('position').count / 3;
        expect(tris).toBeGreaterThan(10);
        expect(tris).toBeLessThan(3000);
      }
      expect(look.profile.key.elevation).toBeGreaterThan(20);
    }
    expect(fluesterwaldLook({ ...layout, theme: 'dunkelhain' }).ground.sigil).toBe(false);
    expect(fluesterwaldLook({ ...layout, theme: 'tempelruine' }).ground.sigil).toBe(true);
  });

  it('derives a generic look for every other scene', () => {
    for (const scene of ['hub', 'training', 'aschelande', 'versunkenes_reich', 'frostkrone', 'vergessene_wueste', 'abgrund', 'finsternis'] as const) {
      const look = genericLook({ ...layout, scene });
      for (const v of [look.ground.earth, look.ground.stone, look.ground.moss]) expect(v).toMatch(/^#[0-9a-f]{6}$/);
      expect(look.species.length).toBeGreaterThan(0);
    }
  });
});

describe('ink geometry', () => {
  it('orients leaf cards, ivy and tufts outwards', () => {
    expect(outwardShare(crownParts({ seed: 1, c: [0, 0, 0], r: [1, 0.7, 1], leaves: 50, size: 0.4 }, 1, 1)[1]!)).toBeGreaterThan(0.95);
    expect(outwardShare(ivyParts(1, 0.4, 0, 2, 1)[0]!)).toBe(1);
    expect(outwardShare(tufts('chest', [0, 0, 0], 0.3, 0.25, [{ y: 0, n: 20, len: 0.2, droop: 50 }]))).toBeGreaterThan(0.95);
  });

  it('builds a closed 44 triangle chamfer block for segs = 0', () => {
    const t: number[] = [];
    rbox(t, 1, 0.6, 0.8, 0.2, [1.2, 1], 0, 0);
    expect(t.length / 9).toBe(44);
    // every edge is shared by exactly two triangles
    const edges = new Map<string, number>();
    const key = (i: number): string => [0, 1, 2].map((k) => (t[i + k] as number).toFixed(5)).join(',');
    for (let i = 0; i < t.length; i += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]] as const) {
      const e = [key(i + a), key(i + b)].sort().join('|');
      edges.set(e, (edges.get(e) ?? 0) + 1);
    }
    for (const n of edges.values()) expect(n).toBe(2);
  });
});
