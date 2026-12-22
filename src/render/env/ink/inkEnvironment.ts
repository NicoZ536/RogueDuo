/**
 * The ink environment ("Kupferstich" look, docs/lookdev/A/LOOK.md): one engine for every region, configured by a
 * RegionLook — light profile, ground style, bank colours, the species that grow on the walls, moss, atmosphere.
 *
 * A room is assembled from: a painted ground plate + baked light cookie (inkGround.ts), a smooth bank
 * (terrain.ts), layout props and the planted wall (planting.ts) merged into spatial chunks so off-screen parts are
 * culled, and the atmosphere layers. Static props do not render into the shadow map: their shadows are part of the
 * baked cookie (the shader hatches them like every other shade).
 */
import { CanvasTexture, ClampToEdgeWrapping, Color, DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three';
import type { Texture } from 'three';
import { DB } from '../../../data/registry';
import type { RoomLayout } from '../../../sim/api';
import { inkShared, setInkLightMap } from '../../ink/shared';
import type { LightProfile } from '../../lighting/profile';
import type { LightSource } from '../../lighting/rig';
import { Atmosphere } from '../atmosphere';
import type { EnvContext, EnvironmentInstance } from '../environment';
import { TileField, isMass } from '../ground/field';
import { Rand } from '../ground/strokes';
import { paintGround } from '../inkGround';
import type { GroundProp, GroundStyle, LightPool } from '../inkGround';
import { propVisuals } from '../props';
import { ChunkedMesh } from './chunks';
import { plantWall } from './planting';
import type { Species } from './planting';
import { Bank, buildBank, buildGroundPlate, buildPits } from './terrain';
import type { BankStyle } from './terrain';

/** What the painter needs to know about a prop: contact, cast shadow, roots, baked glow (first match wins). */
export type GroundInfo = readonly [RegExp, Omit<GroundProp, 'x' | 'y'>];

export interface RegionLook {
  profile: LightProfile;
  ground: GroundStyle;
  bank: BankStyle;
  species: readonly Species[];
  groundInfo: readonly GroundInfo[];
  /** Moss / snow / ash that settles on old stone and bark: colour and amount 0..1. */
  growth: { color: number; amount: number };
  /** Main light pool at the room centre and the smaller ones (count per 100 m², strength). */
  pools: { radius: number; strength: number; per100: number; small: number };
  atmosphere: { mist: number; mistColor: number; shafts: number; shaftStrength: number; motes: number; moteColor: number; blink: number; leaves: number; leafColor: number };
  /** Visuals a hero can stand behind (they get the see-through window of getTallPropMaterial). */
  tall: RegExp;
  /** Swap a prop visual for this mood (e.g. the dark variant of a tree). */
  remap?: (visual: string) => string;
  /** Stand-in for tall layout props on the wall mass between the camera and the open ground (null = leave out). */
  lowStandIn?: (visual: string) => string | null;
}

function hash2(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class InkEnvironment implements EnvironmentInstance {
  readonly group = new Group();
  readonly lightProfile: LightProfile;
  private readonly tiles: Uint8Array;
  private readonly disposables: { dispose(): void }[] = [];
  private readonly lightSources: LightSource[] = [];
  private atmosphere: Atmosphere | null = null;
  private dirty = false;

  constructor(
    private readonly layout: RoomLayout,
    private readonly ctx: EnvContext,
    private readonly look: RegionLook,
  ) {
    this.tiles = new Uint8Array(layout.tiles);
    this.lightProfile = look.profile;
    this.group.name = 'env.' + layout.scene;
    this.build();
  }

  private build(): void {
    const layout: RoomLayout = { ...this.layout, tiles: this.tiles };
    const { ctx, look } = this;
    const W = layout.w;
    const H = layout.h;
    const q = ctx.quality;
    const low = q.preset === 'low';
    const wall = new TileField(this.tiles, W, H, isMass, 1);
    const pools = this.lightPools(layout, wall);

    // ── painted ground + light cookie ─────────────────────────────────────────────────────────────────────
    const az = (look.profile.key.azimuth * Math.PI) / 180;
    const ppm = Math.max(18, Math.min(low ? 30 : 56, Math.floor((low ? 1100 : 2560) / Math.max(W, H))));
    const art = paintGround(layout, look.ground, this.groundProps(layout), {
      ppm,
      lightPpm: low ? 10 : 16,
      shadowDir: [-Math.cos(az), -Math.sin(az)],
      shadowLen: 1 / Math.tan((look.profile.key.elevation * Math.PI) / 180),
      pools,
    });
    let colorTex: Texture;
    let lightTex: Texture | null = null;
    if (art) {
      const ct = new CanvasTexture(art.color as HTMLCanvasElement);
      ct.colorSpace = SRGBColorSpace;
      ct.wrapS = ClampToEdgeWrapping;
      ct.wrapT = ClampToEdgeWrapping;
      ct.minFilter = LinearMipmapLinearFilter;
      ct.magFilter = LinearFilter;
      ct.generateMipmaps = true;
      ct.anisotropy = low ? 1 : 4;
      ct.flipY = false;
      colorTex = ct;
      const lt = new DataTexture(art.light, art.lightW, art.lightH, RGBAFormat, UnsignedByteType);
      lt.minFilter = LinearFilter;
      lt.magFilter = LinearFilter;
      lt.wrapS = ClampToEdgeWrapping;
      lt.wrapT = ClampToEdgeWrapping;
      lt.needsUpdate = true;
      lt.name = 'rde.env.cookie';
      lightTex = lt;
      this.disposables.push(lt);
    } else {
      // no canvas (tests / exotic hosts): flat tone, neutral cookie
      const c = new Color(look.ground.earth);
      const dt = new DataTexture(new Uint8Array([Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255), 255]), 1, 1, RGBAFormat, UnsignedByteType);
      dt.colorSpace = SRGBColorSpace;
      dt.needsUpdate = true;
      colorTex = dt;
    }
    colorTex.name = 'rde.env.ground';
    this.disposables.push(colorTex);
    setInkLightMap(lightTex, W, H);
    const moss = new Color(look.growth.color);
    inkShared.uMoss.value.set(moss.r, moss.g, moss.b, look.growth.amount);

    // ── geometry ──────────────────────────────────────────────────────────────────────────────────────────
    const plate = buildGroundPlate(layout, colorTex);
    this.group.add(plate.mesh);
    this.disposables.push(...plate.disposables);
    const pits = buildPits(layout);
    if (pits) {
      this.group.add(pits.mesh);
      this.disposables.push(...pits.disposables);
    }
    const chunks = new ChunkedMesh(8);
    buildBank(chunks, layout, look.bank);
    this.placeProps(chunks, layout, q.envDetail);
    plantWall(chunks, layout, look.species, q.envDetail);
    chunks.build(this.group);
    this.disposables.push(chunks);

    // ── lights: only flickering sources stay dynamic, the rest is baked into the cookie ───────────────────
    for (const l of layout.lights) this.addLight(l.x, l.y, l.z, l.color, l.intensity, l.radius, l.flicker ?? 0, 1);

    // ── atmosphere ────────────────────────────────────────────────────────────────────────────────────────
    const at = look.atmosphere;
    const shafts = pools
      .filter((p) => p.r > 1.7)
      .sort((a, b) => b.r - a.r)
      .slice(0, at.shafts)
      .map((p) => ({ x: p.x, y: p.y, r: Math.min(2.4, p.r * 0.5) }));
    this.atmosphere = new Atmosphere({
      w: W,
      h: H,
      seed: layout.seed,
      mist: q.fog === 'off' ? 0 : at.mist,
      mistColor: at.mistColor,
      shafts: low || ctx.reducedEffects ? [] : shafts,
      shaftStrength: at.shaftStrength,
      motes: Math.round(at.motes * q.particles),
      moteColor: at.moteColor,
      blink: at.blink,
      leaves: q.weather ? Math.round(at.leaves * q.particles) : 0,
      leafColor: at.leafColor,
    });
    this.group.add(this.atmosphere.group);
  }

  /** Where the eclipse breaks through the canopy: the centre, plus a few pools leading away from it. */
  private lightPools(layout: RoomLayout, wall: TileField): LightPool[] {
    const W = layout.w;
    const H = layout.h;
    const centre = layout.tags.center ?? { x: W / 2, y: H / 2 };
    const rnd = new Rand(layout.seed * 2654 + 435);
    const pools: LightPool[] = [{ x: centre.x, y: centre.y, r: this.look.pools.radius, strength: this.look.pools.strength }];
    const want = Math.round(((W * H) / 100) * this.look.pools.per100);
    for (let i = 0, guard = 0; i < want && guard < 500; guard++) {
      const x = 1.5 + rnd.n() * (W - 3);
      const y = 1.5 + rnd.n() * (H - 3);
      if (wall.at(x, y) > 0.2) continue;
      const r = 1.5 + rnd.n() * 1.6;
      // pools never merge into one flat lit floor
      if (pools.some((p) => Math.hypot(p.x - x, p.y - y) < (p.r + r) * 0.85)) continue;
      pools.push({ x, y, r, strength: this.look.pools.small * (0.7 + rnd.n() * 0.4) });
      i++;
    }
    return pools;
  }

  private groundProps(layout: RoomLayout): GroundProp[] {
    const out: GroundProp[] = [];
    for (const pr of layout.props) {
      if (pr.ent !== 0) continue;
      const visual = DB.props.find(pr.def)?.visual ?? pr.def;
      const s = pr.scale > 0 ? pr.scale : 1;
      if (/arch/.test(visual)) {
        const c = Math.cos(pr.rot + Math.PI / 2);
        const sn = Math.sin(pr.rot + Math.PI / 2);
        for (const k of [-1, 1]) out.push({ x: pr.x + c * 1.45 * k * s, y: pr.y + sn * 1.45 * k * s, radius: 0.62, height: 3.4, shadowWidth: 0.6, roots: 0 });
        continue;
      }
      for (const [re, info] of this.look.groundInfo) {
        if (!re.test(visual)) continue;
        out.push({ ...info, x: pr.x, y: pr.y, radius: info.radius * s, height: info.height * s, shadowWidth: info.shadowWidth * s });
        break;
      }
    }
    return out;
  }

  private placeProps(chunks: ChunkedMesh, layout: RoomLayout, detail: number): void {
    const props = layout.props;
    const bank = new Bank(layout);
    for (let i = 0; i < props.length; i++) {
      const pr = props[i]!;
      if (pr.ent !== 0) continue;
      const def = DB.props.find(pr.def);
      const visual = def?.visual ?? pr.def;
      if (def && def.radius === 0 && detail < 1 && !/arch/.test(visual) && hash2(i * 31, pr.variant) > detail) continue;
      const s = pr.scale > 0 ? pr.scale : 1;
      let id = this.look.remap ? this.look.remap(visual) : visual;
      if (this.look.lowStandIn && this.look.tall.test(id) && bank.inside(pr.x, pr.y) > 0.45 && bank.lowness(pr.x, pr.y) > 0.4) {
        const swap = this.look.lowStandIn(id);
        if (swap === null) continue;
        id = swap;
      }
      const sv = propVisuals.resolve(id);
      if (sv.hidden) continue;
      const geo = propVisuals.geometry(id, propVisuals.variantOf(sv, pr.variant));
      if (geo) chunks.add(geo, pr.x, Math.max(0, bank.height(pr.x, pr.y) - 0.2), pr.y, Math.PI / 2 - pr.rot, s, s, 1, this.look.tall.test(id));
      if (sv.light && (sv.light.flicker ?? 0) > 0) this.addLight(pr.x, pr.y, sv.light.z * s, sv.light.color, sv.light.intensity, sv.light.radius, sv.light.flicker ?? 0, 0.8);
    }
  }

  private addLight(x: number, y: number, z: number, color: number, intensity: number, radius: number, flicker: number, priority: number): void {
    const s = this.ctx.lights.acquireLight();
    if (!s) return;
    s.x = x;
    s.y = y;
    s.z = z;
    s.color.setHex(color);
    s.intensity = intensity;
    s.radius = radius;
    s.flicker = flicker;
    s.priority = priority;
    this.lightSources.push(s);
  }

  update(_dt: number, time: number): void {
    this.atmosphere?.update(time);
    if (this.dirty) {
      this.dirty = false;
      this.teardown();
      this.build();
    }
  }

  setTile(index: number, tile: number): void {
    if (index < 0 || index >= this.tiles.length || this.tiles[index] === tile) return;
    this.tiles[index] = tile;
    this.dirty = true; // repainted once in the next update (rare event)
  }

  handleEnv(): boolean {
    return false;
  }

  private teardown(): void {
    for (const s of this.lightSources) this.ctx.lights.releaseLight(s);
    this.lightSources.length = 0;
    this.atmosphere?.dispose();
    this.atmosphere = null;
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.group.clear();
  }

  dispose(): void {
    this.teardown();
    setInkLightMap(null);
    inkShared.uMoss.value.w = 0;
  }
}
