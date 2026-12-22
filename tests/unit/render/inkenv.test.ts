import { BoxGeometry, DataUtils, Group } from 'three';
import { describe, expect, it } from 'vitest';
import { Tile } from '../../../src/sim/api';
import { TileField, isFloor, isMass } from '../../../src/render/env/ground/field';
import { medallionFits, paintGround } from '../../../src/render/env/inkGround';
import { CLEARING_GROUND } from '../../../src/render/env/kits/fluesterwald/moods';
import { registerFluesterwaldProps } from '../../../src/render/env/kits/fluesterwald/props';
import { crownParts, ivyParts } from '../../../src/render/env/kits/fluesterwald/growth';
import { fluesterwaldLook } from '../../../src/render/env/kits/fluesterwald/look';
import { genericLook } from '../../../src/render/env/kits/generic';
import { ChunkedMesh, measureShape } from '../../../src/render/env/ink/chunks';
import { Bank, lowTiles } from '../../../src/render/env/ink/terrain';
import { stageLayout } from '../../../src/render/env/kits/fluesterwald/stage';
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

  it('keeps the foreground flat: nothing rises between the last walkable row and the camera', () => {
    const bank = new Bank(layout);
    const { w, h, tiles } = layout;
    let checked = 0;
    for (let x = 4; x < w - 4; x++) {
      let end = -1;
      for (let y = 0; y < h; y++) for (const o of [-1, 0, 1]) if (isFloor(tiles[y * w + x + o] as number)) end = y + 1;
      if (end < 0) continue;
      for (let d = 3; d < 9; d++) {
        expect(bank.foreground(x + 0.5, end + d)).toBeGreaterThan(0.5);
        expect(bank.height(x + 0.5, end + d)).toBeLessThan(1.3);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it('knows how a tall piece may draw back: one foot, two feet or none', () => {
    registerFluesterwaldProps();
    const tree = measureShape(propVisuals.geometry('fw_tree', 1)!);
    expect(tree.feet).toBeNull();
    expect(tree.over).toBeGreaterThan(1.1);
    expect(tree.straight).toBe(false);
    for (const id of ['fw_tree_giant', 'fw_tree_dead']) expect(measureShape(propVisuals.geometry(id, 1)!).straight, id).toBe(false);
    // a column only gets lower
    expect(measureShape(propVisuals.geometry('fw_ruin_pillar', 1)!).straight).toBe(true);
    expect(tree.fine).toBe(0);
    const wall = measureShape(new BoxGeometry(1, 3, 0.4).toNonIndexed().translate(0, 1.5, 0));
    expect(wall.straight).toBe(true);
    expect(wall.feet).toBeNull();
    const arch = measureShape(propVisuals.geometry('fw_root_arch', 1)!);
    expect(arch.feet![0]).toBeLessThan(-2);
    expect(arch.feet![2]).toBeGreaterThan(2);
    expect(measureShape(propVisuals.geometry('fw_fern', 1)!).fine).toBeGreaterThan(0.8);
    expect(measureShape(propVisuals.geometry('crate', 1) ?? propVisuals.geometry('fw_rock_mossy', 1)!).fine).toBeLessThan(0.3);
  });

  it('gives only tall pieces a foot and only fine plants a lift', () => {
    registerFluesterwaldProps();
    const chunks = new ChunkedMesh(8);
    const parent = new Group();
    chunks.add(propVisuals.geometry('fw_tree', 1)!, 10, 0.4, 12, 0.7, 1.2, 1.2, 1, true);
    chunks.add(propVisuals.geometry('fw_fern', 1)!, 10, 0.4, 12, 0.7, 1.2);
    chunks.build(parent);
    const [tall, low] = [chunks.meshes.find((m) => m.geometry.getAttribute('aBase'))!, chunks.meshes.find((m) => !m.geometry.getAttribute('aBase'))!];
    const b = tall.geometry.getAttribute('aBase');
    expect(DataUtils.fromHalfFloat(b.array[0] as number)).toBeCloseTo(10, 1);
    expect(DataUtils.fromHalfFloat(b.array[1] as number)).toBeCloseTo(12, 1);
    expect(DataUtils.fromHalfFloat(b.array[3] as number)).toBeCloseTo(1.25, 1);
    const lift = low.geometry.getAttribute('aLift');
    let top = 0;
    for (let i = 0; i < lift.count; i++) top = Math.max(top, lift.getX(i));
    expect(top).toBeGreaterThan(0.02);
    expect(top).toBeLessThan(0.2);
    chunks.dispose();
  });

  it('tells columns (they close into a stump) from walls (they only sink)', () => {
    registerFluesterwaldProps();
    const reach = (geo: Parameters<typeof measureShape>[0], scale: number): number => {
      const chunks = new ChunkedMesh(8);
      chunks.add(geo, 10, 0, 12, 0, scale, scale, 1, true);
      chunks.build(new Group());
      const z = DataUtils.fromHalfFloat(chunks.meshes[0]!.geometry.getAttribute('aBase').array[2] as number);
      chunks.dispose();
      return z;
    };
    for (const id of ['fw_ruin_pillar', 'fw_ruin_pillar_broken']) for (const scale of [1, 1.4]) {
      expect(reach(propVisuals.geometry(id, 1)!, scale), id).toBeLessThan(0);
      expect(reach(propVisuals.geometry(id, 1)!, scale), id).toBeGreaterThan(-30);
    }
    for (const scale of [1, 3]) expect(reach(propVisuals.geometry('fw_ruin_wall', 1)!, scale)).toBeLessThan(-30);
    expect(reach(propVisuals.geometry('fw_tree', 1)!, 1)).toBeCloseTo(29, 1);
    // arches are walked through: they carry their own mark and open early
    for (const id of ['fw_root_arch', 'fw_ruin_arch']) expect(reach(propVisuals.geometry(id, 1)!, 1), id).toBeCloseTo(29.5, 1);
  });

  it('draws stepping stones through the dark grove without touching the room of the simulation', () => {
    const src = { ...layout, theme: 'dunkelhain', tiles: new Uint8Array(layout.tiles) };
    for (let i = 0; i < src.tiles.length; i++) if (src.tiles[i] === Tile.FloorAlt) src.tiles[i] = Tile.Floor;
    const before = src.tiles.slice();
    const out = stageLayout(src);
    expect(src.tiles).toEqual(before);
    let stones = 0;
    for (let i = 0; i < out.tiles.length; i++) {
      if (out.tiles[i] === before[i]) continue;
      expect(before[i]).toBe(Tile.Floor);
      expect(out.tiles[i]).toBe(Tile.FloorAlt);
      stones++;
    }
    expect(stones).toBeGreaterThan(8);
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
