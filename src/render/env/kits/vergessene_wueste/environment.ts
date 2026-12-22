/**
 * One room of the forgotten desert. The ink engine paints the floor, bakes the light and places the layout props;
 * around it stand the sand sea (dunes.ts), built walls (masonry.ts), the living skin of the floor (skin.ts: ripples,
 * quicksand, glass, vortex), the storm and the arenas.
 */
import { Color, Group, Mesh } from 'three';
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { QualitySettings } from '../../../api';
import { StepsCancelled, drainSteps } from '../../../core/steps';
import type { Steps } from '../../../core/steps';
import type { LightProfile } from '../../../lighting/profile';
import { getLightProfile, hasLightProfile } from '../../../lighting/profile';
import type { EnvContext, EnvironmentInstance } from '../../environment';
import { ChunkedMesh } from '../../ink/chunks';
import { InkEnvironment } from '../../ink/inkEnvironment';
import type { RegionLook } from '../../ink/inkEnvironment';
import { propVisuals } from '../../props';
import type { WaterLight } from '../versunkenes_reich/liquid';
import { readSite, shade } from '../versunkenes_reich/site';
import type { Site } from '../versunkenes_reich/site';
import { Arena, solo } from './arena';
import { Dunes } from './dunes';
import type { DuneLook } from './dunes';
import { floorPlan, groundStyle } from './floors';
import { buildStanding, isBuilt } from './masonry';
import { profileOf, stormProfile } from './moods';
import { VW, isHall, vwArena, vwTheme } from './palette';
import type { VwArena, VwTheme } from './palette';
import { hash } from './pieces';
import { GROUND_INFO } from './props';
import { Signals } from './signals';
import { Skin } from './skin';
import { GEAR, WALL_HEIGHT, placeBay } from './walls';
import { Sandstorm } from './weather';

const WIND = 0.42;
const SUN: readonly [number, number, number] = [Math.cos((-112 * Math.PI) / 180), Math.sin((-112 * Math.PI) / 180), Math.tan((50 * Math.PI) / 180)];

function duneLook(l: RoomLayout, theme: VwTheme, s: Site): DuneLook | null {
  if (theme === 'archiv') return null;
  const free = new Uint8Array(s.w * s.h);
  for (let i = 0; i < free.length; i++) free[i] = s.lake[i] || s.terrace[i] ? 0 : 1;
  const inner = new Float32Array(free.length);
  if (theme === 'gruft' || theme === 'stadt') for (let i = 0; i < inner.length; i++) if (s.terrace[i]) inner[i] = WALL_HEIGHT[theme][(['low', 'low', 'mid', 'full'] as const)[Math.min(3, shade(l, i % s.w, Math.floor(i / s.w)))] as 'low'] - 0.12;
  const base = { wind: WIND, inner, knee: isBuilt(theme) ? WALL_HEIGHT[theme].low - 0.12 : 0.6, glass: 0, color: 0x9b8870, dark: 0x826f59 };
  if (theme === 'gruft') return { ...base, amp: 0.7, wave: 5.4, shoulder: 0, brim: WALL_HEIGHT.gruft.full - 0.3, free, color: 0x73644f, dark: 0x5e5142 };
  if (theme === 'stadt') return { ...base, amp: 1.0, wave: 6.2, shoulder: 0, brim: WALL_HEIGHT.stadt.full - 1.0, free };
  if (theme === 'glas') return { ...base, amp: 1.5, wave: 5.2, shoulder: 0.9, glass: 1, color: 0x7d7669, dark: 0x64645c };
  return { ...base, amp: 1.7, wave: 6.4, shoulder: 0.85 };
}

function regionLook(l: RoomLayout, theme: VwTheme, arena: VwArena): RegionLook {
  const plan = floorPlan(l, theme, arena);
  const hall = isHall(theme);
  return {
    profile: profileOf(theme, arena),
    ground: groundStyle(theme, plan),
    bank: { top: VW.sand, topDark: VW.sandDark, rock: VW.stone, rockDark: VW.stoneDark, soft: false, flat: true },
    species: [],
    groundInfo: GROUND_INFO,
    groundShade: theme === 'archiv' ? 0.82 : 0.8,
    // sand on old stone, a tone below the floor: tops must not shine like cut paper
    growth: { color: theme === 'glas' ? 0x948b7a : hall ? 0x9a8668 : 0xad9673, amount: isBuilt(theme) ? 0.72 : 1.0 },
    pools: arena === 'rotunde' ? { radius: 10, strength: 1, per100: 0.4, small: 0.8 } : arena ? { radius: 9.5, strength: 1, per100: 0.3, small: 0.7 } : hall ? { radius: 5.6, strength: 0.95, per100: 0.8, small: 0.85, onPath: 0.4 } : { radius: 11, strength: 1, per100: 2.4, small: 1 },
    atmosphere: {
      mist: theme === 'gruft' ? 0.12 : hall ? 0.35 : 0.22,
      mistColor: hall ? 0x9a8264 : 0xd0b684,
      shafts: hall ? (arena === 'rotunde' ? 5 : 8) : 0,
      shaftStrength: theme === 'gruft' ? 0.06 : 0.09,
      motes: hall ? 60 : 16,
      moteColor: theme === 'archiv' ? 0x8fe8dc : 0xffdf9c,
      blink: 0,
      leaves: 0,
      leafColor: 0xffffff,
    },
    tall: /^vw_(sandstone_pillar$|obelisk|tower|bookshelf|hourglass|glass_spire|statue|rib_arch|awning)/,
  };
}

/** Share of the cool back light that reaches level ground (ink/glsl.ts, fill): loose sand has to have the hue of the floor. */
const FILL = 0.55;
const fill = new Color();

export class VwEnvironment implements EnvironmentInstance {
  readonly group = new Group();
  readonly lightProfile: LightProfile;
  readonly skin: Skin;
  readonly storm: Sandstorm | null = null;
  readonly dunes: Dunes | null = null;
  readonly arena: Arena | null = null;
  readonly theme: VwTheme;
  private readonly ink: InkEnvironment;
  private readonly light: WaterLight = { uAmb: { value: new Color() }, uKey: { value: new Color() } };
  private readonly signals: Signals;
  private readonly gears: Mesh[] = [];
  private readonly site: Site;
  private chunks: ChunkedMesh | null = null;
  private disposed = false;
  /** Mood of the current phase and the same under a storm. */
  private calm: LightProfile;
  private readonly onMass: { def: string; x: number; y: number; rot: number; scale: number; variant: number }[] = [];

  constructor(private readonly layout: RoomLayout, private readonly ctx: EnvContext) {
    this.group.name = 'env.vergessene_wueste';
    const theme = (this.theme = vwTheme(layout.theme));
    const kind = vwArena(layout.tags);
    const site = (this.site = readSite(layout));
    const look = regionLook(layout, theme, kind);
    this.lightProfile = this.calm = look.profile;
    this.readLight(look.profile);

    // props that stand on the wall mass are set down on the dunes by this kit
    const props = layout.props.filter((p) => {
      if (Arena.replaces(kind, layout, p.def, p.x, p.y)) return false;
      // every second crescent is enough: the floor has to stay calm
      if (p.def === 'vw_dune_ridge' && hash(Math.round(p.x * 13 + p.y * 37)) < (isHall(theme) ? 0.62 : 0.86)) return false;
      if (layout.tiles[Math.floor(p.y) * layout.w + Math.floor(p.x)] !== Tile.Wall) return true;
      if (p.ent === 0) this.onMass.push(p);
      return p.ent !== 0;
    });
    // sand and glass are drawn by the skin; around the archive there is no ground at all
    const tiles = new Uint8Array(layout.tiles);
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] === Tile.Sand || tiles[i] === Tile.Ice) tiles[i] = Tile.Floor;
      else if (theme === 'archiv' && site.lake[i]) tiles[i] = Tile.Pit;
      // outside, the shade at the foot of a dune is drawn by the skin with an edge, not baked as a dark halo
      else if (!isHall(theme) && tiles[i] === Tile.Wall) tiles[i] = Tile.Floor;
    }
    this.ink = new InkEnvironment({ ...layout, tiles, props }, ctx, look);
    this.group.add(this.ink.group);

    const dl = duneLook(layout, theme, site);
    if (dl) {
      this.dunes = new Dunes(layout, dl, this.light);
      this.group.add(this.dunes.group);
    }
    const outside = !isHall(theme);
    const c = layout.tags.center;
    let dial: { x: number; y: number; r: number } | null = null;
    if (outside && c && !kind) for (const r of [3.3, 2.5]) if (!dial && this.level(c.x, c.y, r)) dial = { x: c.x, y: c.y, r };
    this.skin = new Skin(layout, this.light, {
      wind: WIND,
      sand: theme === 'glas' ? 0xa59c8a : 0xbfa886,
      dial,
      loose: (x, y, t) => (kind === 'rotunde' ? (t === Tile.FloorAlt ? 0.36 : t === Tile.Floor ? this.loose(x, y) : 0) : !outside ? 0 : t === Tile.Wall ? 1 : t === Tile.Floor ? this.loose(x, y) : t === Tile.FloorAlt ? (theme === 'stadt' ? 0.5 : 0.44) : 0),
      shade: outside ? (x, y) => this.shadeAt(x, y) : undefined,
    });
    this.group.add(this.skin.mesh);

    if (kind) {
      this.arena = new Arena(kind, layout, ctx, this.skin);
      this.group.add(this.arena.group);
    }
    this.signals = new Signals(layout, this.group);
    if (theme === 'archiv') this.placeGears();
    if (ctx.quality.weather && (outside || kind === 'rotunde')) {
      const n = Math.round(260 * Math.min(1, ctx.quality.particles) * (ctx.reducedEffects ? 0.5 : 1));
      if (n > 0) {
        this.storm = new Sandstorm(n, this.light, WIND);
        this.storm.set(this.rest());
        this.group.add(this.storm.mesh);
      }
    }
    this.start(this.stand());
  }

  /** Wind that always blows a little, by weather id. */
  private rest(): number {
    const w = this.layout.weather ?? '';
    return w === 'sandstorm' ? 0.16 : w === 'dust_devils' ? 0.1 : w === 'heat_shimmer' ? 0.05 : 0;
  }
  /** Loose sand of an open tile: 1 at the foot of a dune or wall, 0.82 where people fight (the skin draws no wind there). */
  private loose(x: number, y: number): number {
    const { w, h, tiles } = this.layout;
    for (let r = 1; r <= 2; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const cx = x + dx;
      const cy = y + dy;
      if (cx < 0 || cy < 0 || cx >= w || cy >= h || tiles[cy * w + cx] === Tile.Wall) return r === 1 ? 1 : 0.92;
    }
    return 0.82;
  }
  private level(x: number, y: number, r: number): boolean {
    for (let a = 0; a < 16; a++) for (const k of [0.5, 1]) {
      const t = this.layout.tiles[Math.floor(y + Math.sin(a * 0.3927) * r * k) * this.layout.w + Math.floor(x + Math.cos(a * 0.3927) * r * k)];
      if (t !== Tile.Floor && t !== Tile.FloorAlt) return false;
    }
    return true;
  }
  /** Shadow the dunes or house fronts throw on the floor, 0..1. */
  private shadeAt(x: number, y: number): number {
    const { layout: l, site, dunes } = this;
    const built = isBuilt(this.theme);
    let v = 0;
    for (let k = 0.3; k < 4.2; k += 0.3) {
      const px = x + SUN[0] * k;
      const py = y + SUN[1] * k;
      let h = 0;
      if (built) {
        const cx = Math.floor(px);
        const cy = Math.floor(py);
        if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) break;
        const i = cy * l.w + cx;
        const c = site.terrace[i] ? shade(l, cx, cy) : (site.wall[i] as number);
        h = c === 0 ? 0 : c <= 1 ? 0.7 : c === 2 ? 2 : 3.2;
      } else h = dunes ? dunes.field.height(px, py) : 0;
      v = Math.max(v, 0.5 + (h - k * SUN[2]) * 1.6);
    }
    return v;
  }
  private placeGears(): void {
    const { w, h, lake } = this.site;
    const spots: [number, number, number][] = [[w * 0.12, -1, 3.2], [w * 0.86, 0, 3.8]];
    for (const [x, y, r] of spots) {
      const cx = Math.floor(x);
      const cy = Math.floor(y);
      if (cx >= 0 && cy >= 0 && cx < w && cy < h && !lake[cy * w + cx]) continue;
      const m = solo(GEAR, this.group, x, -0.7, y, r);
      if (m) this.gears.push(m);
    }
  }

  private *stand(): Steps {
    // wide cells for the low pieces: fewer draw calls when thirty enemies are in the picture
    const out = new ChunkedMesh(8, 16);
    const group = new Group();
    let ok = false;
    try {
      yield* buildStanding(out, this.layout, this.site, this.theme, this.dunes?.field ?? null, this.ctx.quality.envDetail);
      this.placeOnMass(out);
      this.arena?.build(out);
      yield* out.buildSteps(group);
      if (this.ctx.gpu) for (const m of out.meshes) {
        this.ctx.gpu.uploadGeometry(m.geometry);
        yield;
      }
      if (this.dunes) yield* this.dunes.build();
      ok = true;
    } finally {
      if (!ok || this.disposed) out.dispose();
    }
    if (this.disposed) return;
    this.chunks = out;
    this.group.add(group);
  }
  private placeOnMass(out: ChunkedMesh): void {
    const field = this.dunes?.field;
    if (!field || isBuilt(this.theme)) return;
    for (const p of this.onMass) {
      const h = propVisuals.resolve(p.def).height ?? 1;
      const gap = shade(this.layout, Math.floor(p.x), Math.floor(p.y));
      if (h > 1.4 && gap < h * 0.8) continue;
      placeBay(out, p.def, p.variant, p.x, Math.max(0, field.height(p.x, p.y)) - (h > 2 ? 0.4 : 0.06), p.y, Math.PI / 2 - p.rot, p.scale > 0 ? p.scale : 1, 1, h > 1.4);
    }
  }
  private start(job: Steps): void {
    if (!this.ctx.steps) {
      drainSteps(job);
      return;
    }
    this.ctx.steps.run(job).catch((err: unknown) => {
      if (!(err instanceof StepsCancelled) && !this.disposed) console.warn('[render] desert failed', err);
    });
  }

  /** Light terms of the kit's own shaders, from the profile (first frame) or the living rig. */
  private readLight(p: LightProfile): void {
    this.light.uAmb.value.setHex(p.ambient.sky).multiplyScalar(p.ambient.intensity / Math.PI).add(fill.setHex(p.rim.color).multiplyScalar((p.rim.intensity * FILL) / Math.PI));
    this.light.uKey.value.setHex(p.key.color).multiplyScalar(p.key.intensity / Math.PI);
  }

  update(dt: number, time: number, fx: number, fy: number): void {
    const { lights } = this.ctx;
    if (lights.hemi && lights.key) {
      this.light.uAmb.value.copy(lights.hemi.color).multiplyScalar(lights.hemi.intensity / Math.PI);
      if (lights.rim) this.light.uAmb.value.add(fill.copy(lights.rim.color).multiplyScalar((lights.rim.intensity * FILL) / Math.PI));
      this.light.uKey.value.copy(lights.key.color).multiplyScalar(lights.key.intensity / Math.PI);
    }
    this.ink.update(dt, time);
    this.storm?.update(dt, fx, fy);
    this.arena?.update(dt, time);
    this.signals.update(dt);
    for (let i = 0; i < this.gears.length; i++) (this.gears[i] as Mesh).rotation.y += (i % 2 === 0 ? 0.07 : -0.05) * dt;
  }

  setTile(index: number, tile: number): void {
    this.skin.setTile(index, tile);
    // sand and glass live in the skin; only holes and walls touch the painted floor
    if (tile !== Tile.Sand && tile !== Tile.Ice) this.ink.setTile(index, tile);
  }

  handleEnv(change: string): boolean {
    this.arena?.handleEnv(change);
    if (change === 'vw_traps_off' || change === 'vw_traps_on') this.signals.sleep(change === 'vw_traps_off');
    if (change === 'vw_storm_on' || change === 'vw_storm_off') {
      const on = change === 'vw_storm_on';
      this.storm?.set(on ? 1 : this.rest());
      this.ctx.lights.setProfile(on ? stormProfile(this.calm) : this.calm, on ? 1.6 : 2.5);
      return true;
    }
    if (/^vw_(gw|sm|sv)_p\d/.test(change) && hasLightProfile(this.layout.scene + ':' + change)) this.calm = getLightProfile(this.layout.scene, undefined, change);
    else if (change === 'normal' || change === 'reset') this.calm = this.lightProfile;
    return false;
  }

  /** The storm blows the way the arrows on the ground point (fx/signals). */
  handleWind(dir: number): void {
    this.storm?.turn(dir);
  }

  handleHazard(id: number, state: 'warn' | 'on' | 'off', dur: number): void {
    this.signals.handle(id, state, dur);
    for (const h of this.layout.hazards) {
      if (h.id !== id) continue;
      if (h.def === 'hz_sandstorm') this.storm?.set(state === 'warn' ? 0.34 : state === 'on' ? 1 : this.rest());
      else if (h.def === 'hz_glass_shards') this.skin.setShards(id, state !== 'off');
    }
  }

  setQuality(q: QualitySettings): void {
    this.ink.setQuality(q);
  }

  dispose(): void {
    this.disposed = true;
    this.arena?.dispose();
    this.signals.dispose();
    this.storm?.dispose();
    this.dunes?.dispose();
    this.skin.dispose();
    this.chunks?.dispose();
    this.chunks = null;
    this.ink.dispose();
    this.group.clear();
  }
}
