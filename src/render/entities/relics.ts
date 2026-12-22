/**
 * Pickups as small designed objects in the look of the world (inked, metal / glass / wood material responses)
 * instead of plain solids. One InstancedMesh per kind with the shared prop material: a kind costs one draw call,
 * and only while something of that kind lies in the room. The instance colour tints the whole object, so relics
 * can carry their rarity.
 */
import { BufferAttribute, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { tine } from '../models/anatomy';
import { buildStaticGeometry } from '../models/builder';
import { radial } from '../models/compose';
import { getInstancedPropMaterial } from '../models/material';
import type { Palette, PartDef } from '../models/types';

export const Relic = { Coin: 0, Shards: 1, Heart: 2, Soul: 3, Relic: 4, Bundle: 5, Flask: 6, Key: 7 } as const;
const COUNT = 8;
const CAP = 48;
const PAL: Palette = { base: 0x8a6c4c, secondary: 0x66764c, metal: 0x98917f, skin: 0xd9b48c, accent: 0xffc45e };
const B = 'root';
const GOLD = 0xe0ac4c;
const DISC = 0x120d1a;

/** Object models, about 0.5 m, centred on the origin. */
const MODELS: PartDef[][] = [
  // a coin of the old kingdom: thick, milled edge, the eclipse struck on both faces
  [
    { shape: 'cyl', bone: B, r: 0.21, h: 0.065, sides: 20, rot: [90, 0, 0], color: GOLD, mat: 'metal', gloss: 0.8 },
    { shape: 'torus', bone: B, r: 0.205, tube: 0.032, segs: 20, sides: 6, rot: [90, 0, 0], color: GOLD, shade: 0.85, mat: 'metal', gloss: 0.8 },
    { shape: 'cyl', bone: B, r: 0.085, h: 0.09, sides: 16, rot: [90, 0, 0], color: DISC, mat: 'metal' },
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): PartDef => ({ shape: 'extrude', bone: B, outline: [[-0.02, 0.1], [0.02, 0.1], [0, 0.165]], depth: 0.088, rot: [0, 0, i * 45], color: 0xffd98a, mat: 'metal', gloss: 0.9 })),
  ],
  // soul splinters: three crystals grown from one root
  [
    { shape: 'loft', bone: B, path: [[0, -0.22, 0, 0.05], [0, 0.0, 0, 0.1], [0.02, 0.2, 0, 0.07], [0.04, 0.34, 0, 0.004]], sides: 5, color: 0xb79bff, emissive: 0.35, mat: 'crystal', gloss: 0.9, smooth: 10 },
    { shape: 'loft', bone: B, path: [[0, -0.2, 0, 0.04], [0.12, -0.02, 0.03, 0.07], [0.2, 0.12, 0.05, 0.004]], sides: 5, color: 0x8f6cf0, emissive: 0.3, mat: 'crystal', gloss: 0.9, smooth: 10 },
    { shape: 'loft', bone: B, path: [[0, -0.2, 0, 0.04], [-0.11, 0.0, -0.02, 0.065], [-0.2, 0.18, -0.02, 0.004]], sides: 5, color: 0x8f6cf0, emissive: 0.3, mat: 'crystal', gloss: 0.9, smooth: 10 },
  ],
  // life: a glowing seed heart held by two leaves
  [
    { shape: 'lathe', bone: B, profile: [[0.01, -0.22], [0.13, -0.08], [0.17, 0.06], [0.12, 0.17], [0.03, 0.2]], sides: 12, subdiv: 1, lobes: 3, lobeDepth: 0.1, color: 0x8ff06a, emissive: 0.8, mat: 'crystal' },
    { shape: 'loft', bone: B, path: [[0, -0.24, 0, 0.03, 0.02], [0.17, -0.14, 0, 0.1, 0.02], [0.27, 0.06, 0, 0.08, 0.015], [0.28, 0.25, 0, 0.004]], side: [0, 0, 1], sides: 5, subdiv: 1, color: 0x5d8a4a, mat: 'foliage', mirror: true },
    { shape: 'cone', bone: B, r: 0.05, h: 0.12, sides: 5, pos: [0, 0.18, 0], color: 0x5d8a4a, mat: 'foliage' },
  ],
  // soul energy: a tiny eclipse
  [
    { shape: 'sphere', bone: B, r: 0.15, detail: 2, color: DISC, mat: 'crystal', gloss: 0.9 },
    { shape: 'torus', bone: B, r: 0.215, tube: 0.026, segs: 24, sides: 5, rot: [90, 0, 0], color: 0x6ff0ea, emissive: 1 },
    ...[0, 1, 2, 3, 4, 5].map((i): PartDef => ({ shape: 'extrude', bone: B, outline: [[-0.026, 0.25], [0.026, 0.25], [0, i % 2 === 0 ? 0.37 : 0.32]], depth: 0.02, rot: [0, 0, i * 60], color: 0x6ff0ea, emissive: 1 })),
  ],
  // relic: a cut stone in a setting of claws (tinted by rarity)
  [
    { shape: 'crystal', bone: B, r: 0.17, h: 0.46, sides: 6, mid: 0.6, color: 0xffffff, emissive: 0.55, gloss: 0.9 },
    { shape: 'torus', bone: B, r: 0.2, tube: 0.032, segs: 18, sides: 5, pos: [0, 0.03, 0], color: 0xf0dcb4, mat: 'metal', gloss: 0.9 },
    ...radial({ ...tine(B, [[0, -0.26, -0.12], [0, -0.16, 0.05], [0, 0.03, 0.045], [0, 0.17, -0.03]], 0.036, { color: 0xf0dcb4, mat: 'metal', sides: 5 }) } as PartDef, 4, 0.16),
  ],
  // material: a corded bundle
  [
    { shape: 'loft', bone: B, path: [[0, -0.2, 0, 0.16], [0, -0.04, 0, 0.22], [0, 0.1, 0, 0.12], [0, 0.17, 0, 0.07], [0, 0.27, 0, 0.13]], sides: 10, subdiv: 1, color: 0xb08a5c, mat: 'cloth', capEnd: 'flat' },
    { shape: 'torus', bone: B, r: 0.085, tube: 0.025, segs: 12, sides: 5, pos: [0, 0.15, 0], color: 0x7a3030, mat: 'cloth' },
  ],
  // flask
  [
    { shape: 'lathe', bone: B, profile: [[0.02, -0.23], [0.16, -0.17], [0.185, -0.04], [0.09, 0.09], [0.06, 0.13], [0.06, 0.2]], sides: 14, subdiv: 1, color: 0x6fcfff, emissive: 0.6, mat: 'crystal', gloss: 0.9 },
    { shape: 'torus', bone: B, r: 0.068, tube: 0.02, segs: 12, sides: 5, pos: [0, 0.2, 0], color: GOLD, mat: 'metal', gloss: 0.8 },
    { shape: 'cyl', bone: B, r: 0.05, h: 0.1, sides: 8, pos: [0, 0.25, 0], color: 0x8a5c3a, mat: 'wood' },
  ],
  // key with the ring of the eclipse as its bow
  [
    { shape: 'torus', bone: B, r: 0.12, tube: 0.034, segs: 18, sides: 6, pos: [0, 0.17, 0], rot: [90, 0, 0], color: GOLD, mat: 'metal', gloss: 0.9 },
    { shape: 'sphere', bone: B, r: 0.06, detail: 1, pos: [0, 0.17, 0], color: DISC, mat: 'crystal' },
    { shape: 'cyl', bone: B, r: 0.03, h: 0.36, sides: 7, pos: [0, -0.13, 0], color: GOLD, mat: 'metal', gloss: 0.9 },
    { shape: 'box', bone: B, size: [0.14, 0.05, 0.05], pos: [0.08, -0.27, 0], color: GOLD, mat: 'metal', gloss: 0.9 },
    { shape: 'box', bone: B, size: [0.1, 0.05, 0.05], pos: [0.06, -0.17, 0], color: GOLD, mat: 'metal', gloss: 0.9 },
  ],
];

export class RelicBatch {
  private readonly meshes: (InstancedMesh | null)[] = [];
  private readonly counts = new Int32Array(COUNT);
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly q2 = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private readonly c = new Color();
  private readonly up = new Vector3(0, 1, 0);
  private readonly side = new Vector3(1, 0, 0);

  constructor(private readonly parent: Object3D) {
    for (let i = 0; i < COUNT; i++) this.meshes.push(null);
  }

  private mesh(kind: number): InstancedMesh {
    let m = this.meshes[kind];
    if (!m) {
      const geo: BufferGeometry = buildStaticGeometry(MODELS[kind] as PartDef[], PAL);
      m = new InstancedMesh(geo, getInstancedPropMaterial(), CAP);
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.instanceColor = new InstancedBufferAttribute(new Float32Array(CAP * 3).fill(1), 3);
      m.instanceColor.setUsage(DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = false;
      m.matrixAutoUpdate = false;
      m.count = 0;
      this.meshes[kind] = m;
      this.parent.add(m);
    }
    return m;
  }

  begin(): void {
    this.counts.fill(0);
  }

  /** Sim position (z = height of the centre), yaw in radians, forward lean, uniform scale, tint. */
  push(kind: number, x: number, y: number, z: number, yaw: number, lean: number, scale: number, tint = 0xffffff): void {
    const n = this.counts[kind] as number;
    if (n >= CAP) return;
    const mesh = this.mesh(kind);
    this.counts[kind] = n + 1;
    this.q.setFromAxisAngle(this.up, yaw).multiply(this.q2.setFromAxisAngle(this.side, lean));
    mesh.setMatrixAt(n, this.m.compose(this.p.set(x, z, y), this.q, this.s.setScalar(scale)));
    mesh.setColorAt(n, this.c.setHex(tint));
  }

  end(): void {
    for (let i = 0; i < COUNT; i++) {
      const m = this.meshes[i];
      if (!m) continue;
      const n = this.counts[i] as number;
      m.count = n;
      m.visible = n > 0;
      if (n > 0) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) (m.instanceColor as BufferAttribute).needsUpdate = true;
      }
    }
  }

  dispose(): void {
    for (const m of this.meshes) {
      if (!m) continue;
      this.parent.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
  }
}
