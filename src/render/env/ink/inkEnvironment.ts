/**
 * The ink environment ("Kupferstich" look, docs/lookdev/A/LOOK.md): one engine for every region, configured by a
 * RegionLook — light profile, ground style, bank colours, the species that grow on the walls, moss, atmosphere.
 *
 * A room is assembled from: a painted ground plate + baked light cookie (inkGround.ts), a smooth bank
 * (terrain.ts), layout props and the planted wall (planting.ts) merged into spatial chunks so off-screen parts are
 * culled, and the atmosphere layers. Static props do not render into the shadow map: their shadows are part of the
 * baked cookie (the shader hatches them like every other shade).
 *
 * Building takes a few hundred milliseconds of work, so all of it is written as resumable steps. With `ctx.steps`
 * (the renderer's room build) they are spread over frames; without it the constructor builds in one go. Ground,
 * planted geometry and atmosphere are separate parts: a quality change or a changed tile rebuilds only what it
 * touches, in the background, and swaps it in when it is complete.
 */
import { Color, Group } from 'three';
import { DB } from '../../../data/registry';
import { Tile } from '../../../sim/api';
import type { RoomLayout } from '../../../sim/api';
import type { QualitySettings } from '../../api';
import { StepsCancelled, drainSteps } from '../../core/steps';
import type { Steps } from '../../core/steps';
import { inkShared, setInkLightMap } from '../../ink/shared';
import type { LightProfile } from '../../lighting/profile';
import type { LightSource } from '../../lighting/rig';
import { Atmosphere } from '../atmosphere';
import type { EnvContext, EnvironmentInstance, EnvOwned } from '../environment';
import { TileField, isFloor, isMass } from '../ground/field';
import { Rand } from '../ground/strokes';
import type { GroundProp, GroundStyle, LightPool, PaintOptions } from '../inkGround';
import { propVisuals } from '../props';
import { ChunkedMesh } from './chunks';
import { plantWallSteps } from './planting';
import type { Species } from './planting';
import { requestGround } from './groundWorker';
import type { GroundTicket } from './groundWorker';
import { RoomGround } from './roomGround';
import { Bank, buildBankSteps } from './terrain';
import type { BankStyle } from './terrain';

/** What the painter needs to know about a prop: contact, cast shadow, roots, baked glow (first match wins). */
export type GroundInfo = readonly [RegExp, Omit<GroundProp, 'x' | 'y'>];

export interface RegionLook {
  profile: LightProfile;
  ground: GroundStyle;
  bank: BankStyle;
  species: readonly Species[];
  groundInfo: readonly GroundInfo[];
  /** Brightness of the open ground in the shade, 0..1 of the lit tone (default: the common shade tone 0.6). */
  groundShade?: number;
  /** Share of RoomLayout.darkness that is still drawn as limited sight (default 1), see EnvOwned.sight. */
  sight?: number;
  /** Moss / snow / ash that settles on old stone and bark: colour and amount 0..1. */
  growth: { color: number; amount: number };
  /** Main light pool at the room centre and the smaller ones (count per 100 m², strength). */
  pools: { radius: number; strength: number; per100: number; small: number;
    /** 0..1: how strongly the small pools keep to the paved way, so that light leads through the room (default 0). */
    onPath?: number };
  atmosphere: { mist: number; mistColor: number; shafts: number; shaftStrength: number; motes: number; moteColor: number; blink: number; leaves: number; leafColor: number };
  /** Visuals a hero can stand behind (they get the see-through window of getTallPropMaterial). */
  tall: RegExp;
  /** Swap a prop visual for this mood (e.g. the dark variant of a tree). */
  remap?: (visual: string) => string;
  /** Brightness of a layout prop (default 1): what would shout louder than the figures. `at` = where it stands. */
  propTint?: (visual: string, at: { x: number; y: number }) => number;
  /** Stand-in for tall layout props on the wall mass between the camera and the open ground (null = leave out). */
  lowStandIn?: (visual: string) => string | null;
}

function hash2(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

interface LightSpec {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  radius: number;
  flicker: number;
  priority: number;
}

/** Bank, layout props and planting: replaced as a whole. */
interface Growth {
  group: Group;
  chunks: ChunkedMesh;
  lights: LightSpec[];
}

/** Which parts a change invalidates. */
interface Dirty {
  ground: boolean;
  growth: boolean;
  tiles: number[];
}

export class InkEnvironment implements EnvironmentInstance {
  readonly group = new Group();
  readonly lightProfile: LightProfile;
  readonly owns: EnvOwned;
  private readonly tiles: Uint8Array;
  private readonly lightSources: LightSource[] = [];
  private readonly pools: LightPool[];
  private quality: QualitySettings;
  private ground: RoomGround | null = null;
  private growth: Growth | null = null;
  private atmosphere: Atmosphere | null = null;
  private dirty: Dirty | null = null;
  private working = false;
  private disposed = false;

  constructor(
    private readonly layout: RoomLayout,
    private readonly ctx: EnvContext,
    private readonly look: RegionLook,
  ) {
    this.tiles = new Uint8Array(layout.tiles);
    this.quality = { ...ctx.quality };
    this.lightProfile = look.profile;
    this.owns = { sight: look.sight };
    this.group.name = 'env.' + layout.scene;
    this.pools = this.lightPools(layout, new TileField(this.tiles, layout.w, layout.h, isMass, 1));
    this.start(this.buildAll());
  }

  /** Run a job now, or in the background when the renderer provides a step runner. */
  private start(job: Steps): void {
    if (!this.ctx.steps) {
      drainSteps(job);
      return;
    }
    this.working = true;
    this.ctx.steps.run(job).then(
      () => {
        this.working = false;
      },
      (err: unknown) => {
        this.working = false;
        // the first build is reported to the renderer (StepRunner.idle); a failed refresh keeps the old parts
        if (this.growth && !(err instanceof StepsCancelled)) console.warn('[render] room refresh failed', err);
      },
    );
  }

  private snapshot(): RoomLayout {
    return { ...this.layout, tiles: new Uint8Array(this.tiles) };
  }

  private *buildAll(): Steps {
    const layout = this.snapshot();
    // the worker paints while this thread plants
    const ticket = this.orderGround(layout);
    let growth: Growth | null = null;
    let ground: RoomGround | null = null;
    try {
      growth = yield* this.makeGrowth(layout);
      ground = yield* this.makeGround(layout, ticket);
      this.installGround(ground);
      this.installGrowth(growth);
      this.installAtmosphere();
    } finally {
      if (!ground) {
        ticket.abandon();
        growth?.chunks.dispose();
      }
    }
  }

  // ── painted ground + light cookie ───────────────────────────────────────────────────────────────────────

  private paintOptions(): PaintOptions {
    const { profile } = this.look;
    const low = this.quality.preset === 'low';
    const az = (profile.key.azimuth * Math.PI) / 180;
    return {
      ppm: Math.max(18, Math.min(low ? 30 : 56, Math.floor((low ? 1100 : 2560) / Math.max(this.layout.w, this.layout.h)))),
      lightPpm: low ? 10 : 16,
      shadowDir: [-Math.cos(az), -Math.sin(az)],
      shadowLen: 1 / Math.tan((profile.key.elevation * Math.PI) / 180),
      pools: this.pools,
    };
  }

  private orderGround(layout: RoomLayout): GroundTicket {
    return requestGround(layout, this.look.ground, this.groundProps(layout), this.paintOptions(), this.ctx.steps !== undefined);
  }

  private *makeGround(layout: RoomLayout, ticket: GroundTicket): Steps<RoomGround> {
    return yield* RoomGround.create(layout, this.look.ground, this.paintOptions(), ticket, this.quality.preset === 'low', this.ctx.gpu);
  }

  private installGround(next: RoomGround): void {
    this.ground?.dispose();
    if (this.ground) this.group.remove(this.ground.group);
    this.ground = next;
    this.group.add(next.group);
    setInkLightMap(next.lightTex, this.layout.w, this.layout.h);
    const { growth } = this.look;
    const moss = new Color(growth.color);
    inkShared.uMoss.value.set(moss.r, moss.g, moss.b, growth.amount);
    inkShared.uTone.value.z = this.look.groundShade ?? 0;
  }

  // ── geometry ────────────────────────────────────────────────────────────────────────────────────────────

  private *makeGrowth(layout: RoomLayout): Steps<Growth> {
    const { look, ctx } = this;
    const detail = this.quality.envDetail;
    const out: Growth = { group: new Group(), chunks: new ChunkedMesh(8), lights: [] };
    let done = false;
    try {
      yield* buildBankSteps(out.chunks, layout, look.bank);
      yield* this.placeProps(out, layout, detail);
      yield* plantWallSteps(out.chunks, layout, look.species, detail, look.bank.rise);
      yield* out.chunks.buildSteps(out.group);
      if (ctx.gpu) for (const m of out.chunks.meshes) {
        ctx.gpu.uploadGeometry(m.geometry);
        yield;
      }
      done = true;
      return out;
    } finally {
      if (!done) out.chunks.dispose();
    }
  }

  private installGrowth(next: Growth): void {
    if (this.growth) {
      this.group.remove(this.growth.group);
      this.growth.chunks.dispose();
    }
    this.growth = next;
    this.group.add(next.group);
    // lights: only flickering sources stay dynamic, the rest is baked into the cookie
    this.releaseLights();
    for (const l of next.lights) this.addLight(l);
    for (const l of this.layout.lights) this.addLight({ x: l.x, y: l.y, z: l.z, color: l.color, intensity: l.intensity, radius: l.radius, flicker: l.flicker ?? 0, priority: 1 });
  }

  // ── atmosphere ──────────────────────────────────────────────────────────────────────────────────────────

  private installAtmosphere(): void {
    const at = this.look.atmosphere;
    const q = this.quality;
    if (this.atmosphere) {
      this.group.remove(this.atmosphere.group);
      this.atmosphere.dispose();
    }
    const shafts = this.pools
      .filter((p) => p.r > 1.7)
      .sort((a, b) => b.r - a.r)
      // 'simple' fog keeps the strongest half of the light shafts
      .slice(0, q.fog === 'volumetric' ? at.shafts : Math.ceil(at.shafts / 2))
      .map((p) => ({ x: p.x, y: p.y, r: Math.min(2.4, p.r * 0.5) }));
    this.atmosphere = new Atmosphere({
      w: this.layout.w,
      h: this.layout.h,
      seed: this.layout.seed,
      mist: q.fog === 'off' ? 0 : at.mist,
      mistColor: at.mistColor,
      shafts: q.preset === 'low' || q.fog === 'off' || this.ctx.reducedEffects ? [] : shafts,
      shaftStrength: at.shaftStrength,
      motes: Math.round(at.motes * q.particles),
      moteColor: at.moteColor,
      blink: at.blink,
      leaves: q.weather ? Math.round(at.leaves * q.particles) : 0,
      leafColor: at.leafColor,
    });
    this.group.add(this.atmosphere.group);
  }

  /** Apply new settings to the living room: only the affected parts are rebuilt, the old ones stay until then. */
  setQuality(q: QualitySettings): void {
    const prev = this.quality;
    this.quality = { ...q };
    const lowChanged = (prev.preset === 'low') !== (q.preset === 'low');
    if (lowChanged || prev.fog !== q.fog || prev.weather !== q.weather || prev.particles !== q.particles) {
      if (this.atmosphere) this.installAtmosphere();
    }
    if (lowChanged) this.mark().ground = true;
    if (prev.envDetail !== q.envDetail) this.mark().growth = true;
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
      if (this.look.pools.onPath && layout.tiles[Math.floor(y) * W + Math.floor(x)] !== Tile.FloorAlt && rnd.n() < this.look.pools.onPath) continue;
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

  private *placeProps(out: Growth, layout: RoomLayout, detail: number): Steps {
    const props = layout.props;
    const bank = new Bank(layout, this.look.bank.flat, this.look.bank.rise);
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
      if (geo) out.chunks.add(geo, pr.x, Math.max(0, bank.height(pr.x, pr.y) - 0.2), pr.y, Math.PI / 2 - pr.rot, s, s, this.look.propTint ? this.look.propTint(id, pr) : 1, this.look.tall.test(id));
      if (sv.light && (sv.light.flicker ?? 0) > 0) {
        out.lights.push({ x: pr.x, y: pr.y, z: sv.light.z * s, color: sv.light.color, intensity: sv.light.intensity, radius: sv.light.radius, flicker: sv.light.flicker ?? 0, priority: 0.8 });
      }
      yield;
    }
  }

  private addLight(l: LightSpec): void {
    const s = this.ctx.lights.acquireLight();
    if (!s) return;
    s.x = l.x;
    s.y = l.y;
    s.z = l.z;
    s.color.setHex(l.color);
    s.intensity = l.intensity;
    s.radius = l.radius;
    s.flicker = l.flicker;
    s.priority = l.priority;
    this.lightSources.push(s);
  }

  private releaseLights(): void {
    for (const s of this.lightSources) this.ctx.lights.releaseLight(s);
    this.lightSources.length = 0;
  }

  // ── life of the room ────────────────────────────────────────────────────────────────────────────────────

  update(_dt: number, time: number): void {
    this.atmosphere?.update(time);
    if (this.platesDirty && this.ground) {
      this.platesDirty = false;
      this.ground.rebuildMeshes({ ...this.layout, tiles: this.tiles });
    }
    if (this.dirty && !this.working && !this.disposed) {
      const d = this.dirty;
      this.dirty = null;
      this.start(this.refresh(d));
    }
  }

  private mark(): Dirty {
    this.dirty ??= { ground: false, growth: false, tiles: [] };
    return this.dirty;
  }

  private *refresh(d: Dirty): Steps {
    const layout = this.snapshot();
    if (d.growth) this.installGrowth(yield* this.makeGrowth(layout));
    if (d.ground) {
      const ticket = this.orderGround(layout);
      let next: RoomGround | null = null;
      try {
        next = yield* this.makeGround(layout, ticket);
      } finally {
        if (!next) ticket.abandon();
      }
      this.installGround(next);
    } else if (d.tiles.length > 0 && this.ground) {
      yield* this.ground.patch(layout, this.look.ground, this.groundProps(layout), d.tiles, this.ctx.gpu, this.ctx.steps !== undefined);
    }
  }

  /**
   * A tile changed (collapsing floor, creeping water, a wall that opens). Holes appear at once; the drawing around
   * the tile follows within a few frames, without touching the rest of the floor.
   */
  setTile(index: number, tile: number): void {
    if (index < 0 || index >= this.tiles.length || this.tiles[index] === tile) return;
    const before = this.tiles[index] as number;
    this.tiles[index] = tile;
    const d = this.mark();
    if (!d.tiles.includes(index)) d.tiles.push(index);
    // the bank and what grows on it follow the walls and the open ground in front of them
    if (isMass(before) !== isMass(tile) || (isFloor(before) !== isFloor(tile) && this.nearMass(index))) d.growth = true;
    if (isFloor(before) !== isFloor(tile)) this.platesDirty = true;
  }
  private platesDirty = false;

  /** True when a tile lies within the reach of the "keep the bank low" rule (terrain.ts, lowTiles). */
  private nearMass(index: number): boolean {
    const { w, h } = this.layout;
    const x = index % w;
    const y = Math.floor(index / w);
    for (let k = 1; k <= 4; k++) for (let dx = -1; dx <= 1; dx++) {
      const tx = x + dx;
      const ty = y + k;
      if (tx >= 0 && tx < w && ty < h && isMass(this.tiles[ty * w + tx] as number)) return true;
    }
    return false;
  }

  handleEnv(): boolean {
    return false;
  }

  dispose(): void {
    this.disposed = true;
    this.releaseLights();
    this.atmosphere?.dispose();
    this.atmosphere = null;
    this.growth?.chunks.dispose();
    this.growth = null;
    this.ground?.dispose();
    this.ground = null;
    this.group.clear();
    setInkLightMap(null);
    inkShared.uMoss.value.w = 0;
    inkShared.uTone.value.z = 0;
  }
}
