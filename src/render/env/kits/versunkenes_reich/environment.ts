/**
 * The drowned kingdom as one environment. The ink engine (InkEnvironment) paints the floor, bakes the light and
 * places the layout props; everything that makes this region stands on top of it: masonry with a face per theme,
 * two water surfaces whose level follows the simulation, currents, live basins, rafts, the town in the lake, the
 * dressing and the phases of the three arenas.
 *
 * Water never touches the painted floor: a flooded tile only changes the water field, so a tide costs no rebuild.
 */
import { Color, Group } from 'three';
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { QualitySettings } from '../../../api';
import { StepsCancelled, drainSteps } from '../../../core/steps';
import type { Steps } from '../../../core/steps';
import type { LightProfile } from '../../../lighting/profile';
import type { EnvContext, EnvironmentInstance, EnvOwned } from '../../environment';
import { ChunkedMesh } from '../../ink/chunks';
import { InkEnvironment } from '../../ink/inkEnvironment';
import type { RegionLook } from '../../ink/inkEnvironment';
import { floorPlan, groundStyle } from './floors';
import { Liquid } from './liquid';
import type { LiquidLook, WaterLight } from './liquid';
import { buildMasonry } from './masonry';
import { profileOf } from './moods';
import { vrArena, vrTheme } from './palette';
import type { VrArena, VrTheme } from './palette';
import { GROUND_INFO } from './props';
import { plateTiles, readSite } from './site';
import type { Site } from './site';
import { RAIN, Rain } from './weather';

/** Water colours: [deep, shallow, mirror, caustics]. Deep water is a clear step darker and bluer than anything one can wade through. */
const WATER: Record<VrTheme, readonly [number, number, number, number]> = {
  schleusen: [0x4a7a84, 0x8fb8b8, 0.7, 0.2],
  gassen: [0x58798a, 0xa6c2d0, 0.8, 0.1],
  gaerten: [0x4a8076, 0x94bca6, 0.6, 0.4],
  kanal: [0x457683, 0x86b0b4, 0.35, 0.2],
  thron: [0x4d8090, 0x8cb4c6, 0.8, 0.5],
};
/** Tone of the walkable ground in the shade: always the lightest calm area of the picture (LOOK.md, groundShade). */
const SHADE: Record<VrTheme, number> = { schleusen: 0.8, gassen: 0.86, gaerten: 0.82, kanal: 0.9, thron: 0.82 };
/** The coral lamps of the gardens: on light stone their red reads as a fading warning area, so they burn pale gold. */
const CORAL_LIGHT = 0xff9d8a;
/** Height of the film in metres by water level. */
export const LEVEL = { drained: 0.03, ankle: 0.085, knee: 0.2, high: 0.3 } as const;

/** What the arenas do on top of the shared room (arena.ts). */
export interface ArenaDressing {
  readonly group: Group;
  build(out: ChunkedMesh): void;
  handleEnv(change: string): void;
  update(dt: number, time: number): void;
  dispose(): void;
}
export interface HazardLayer {
  readonly group: Group;
  handle(id: number, state: 'warn' | 'on' | 'off', dur: number, dir?: number): void;
  setTile(index: number, tile: number): void;
  update(dt: number, level: number): void;
  dispose(): void;
}
export interface Extras {
  hazards(layout: RoomLayout, light: WaterLight, arena: VrArena): HazardLayer | null;
  arena(kind: VrArena, layout: RoomLayout, ctx: EnvContext, light: WaterLight): ArenaDressing | null;
}

function regionLook(l: RoomLayout, s: Site, theme: VrTheme, arena: VrArena): RegionLook {
  const hall = theme === 'thron' || theme === 'kanal';
  return {
    profile: profileOf(theme, arena),
    ground: groundStyle(theme, floorPlan(l, s, theme, arena)),
    bank: { top: 0x6d7a74, topDark: 0x4a5a58, rock: 0x7c7f78, rockDark: 0x565e5e, soft: false, flat: true },
    species: [],
    groundInfo: GROUND_INFO,
    groundShade: SHADE[theme],
    // a higher amount means barer stone (glsl.ts)
    growth: { color: theme === 'thron' ? 0x5c7672 : theme === 'gaerten' ? 0x71805a : 0x5f7364, amount: theme === 'gaerten' ? 1.12 : theme === 'kanal' ? 1.45 : 1.3 },
    // few, wide pools: on a light floor many small ones read as stains
    pools: arena ? { radius: 6.4, strength: 0.95, per100: 0.2, small: 0.7 } : { radius: 6, strength: 0.95, per100: 0.36, small: 0.75, onPath: 0.8 },
    atmosphere: {
      mist: l.weather === 'mist_lake' ? 0.95 : hall ? 0.4 : 0.6,
      mistColor: theme === 'gaerten' ? 0x7f9f94 : theme === 'gassen' ? 0x6d86a4 : 0x6f939c,
      shafts: theme === 'kanal' ? 3 : theme === 'thron' ? 9 : 6,
      shaftStrength: theme === 'thron' ? 0.26 : theme === 'kanal' ? 0.2 : 0.17,
      motes: hall ? 60 : 40,
      moteColor: theme === 'thron' ? 0xffd890 : 0xa8dcea,
      blink: 0.2,
      leaves: 0,
      leafColor: 0xffffff,
    },
    tall: /^vr_(bronze_statue|statue_coral|column|banner|bell$|sluice_wheel)/,
  };
}

export class VrEnvironment implements EnvironmentInstance {
  readonly group = new Group();
  readonly lightProfile: LightProfile;
  /** Currents, basins and rafts are drawn here; where a tide will rise is marked by the shared layer. */
  readonly owns: EnvOwned = { hazards: (id) => id !== 'hz_flood' };
  private readonly ink: InkEnvironment;
  private readonly light: WaterLight = { uAmb: { value: new Color() }, uKey: { value: new Color() } };
  private readonly liquid: Liquid;
  private readonly rain: Rain | null = null;
  private readonly hazards: HazardLayer | null;
  private readonly arena: ArenaDressing | null;
  private readonly kind: VrArena;
  private chunks: ChunkedMesh | null = null;
  private readonly tiles: Uint8Array;
  private readonly site: Site;
  private readonly theme: VrTheme;
  private disposed = false;
  private baseLevel: number;
  private level: number;

  constructor(private readonly layout: RoomLayout, private readonly ctx: EnvContext, extras: Extras) {
    this.group.name = 'env.versunkenes_reich';
    const theme = (this.theme = vrTheme(layout.theme));
    const kind = (this.kind = vrArena(layout.tags));
    const site = (this.site = readSite(layout));
    this.tiles = new Uint8Array(layout.tiles);
    const look = regionLook(layout, site, theme, kind);
    this.lightProfile = look.profile;
    this.readLight(look.profile);
    this.ink = new InkEnvironment({ ...layout, tiles: plateTiles(layout, site), lights: layout.lights.map((k) => (k.color === CORAL_LIGHT ? { ...k, color: 0xf2d8ae } : k)) }, ctx, look);
    this.group.add(this.ink.group);

    const n = layout.tiles.length;
    const wet = new Uint8Array(n);
    const can = new Uint8Array(n);
    const deep = new Uint8Array(n);
    const walls = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const t = layout.tiles[i] as number;
      walls[i] = site.wall[i] || site.terrace[i] ? 1 : 0;
      deep[i] = site.lake[i] || site.raft[i] || t === Tile.Pit ? 1 : 0;
      if (walls[i] || deep[i]) continue;
      wet[i] = t === Tile.Water ? 1 : 0;
      can[i] = t === Tile.Water || t === Tile.FloorAlt || t === Tile.Bridge || kind !== null ? 1 : 0;
    }
    const w = WATER[theme];
    const rainy = RAIN[layout.weather ?? ''];
    const liquidLook: LiquidLook = { deep: w[0], shallow: w[1], mirror: w[2], caustics: layout.weather === 'caustics' ? 1 : w[3], rain: rainy ? 0.8 : 0 };
    this.baseLevel = LEVEL.ankle;
    this.level = this.baseLevel;
    this.liquid = new Liquid({ w: layout.w, h: layout.h, wet, can, deep }, this.light, liquidLook, this.baseLevel);
    this.liquid.setWalls(walls);
    this.group.add(this.liquid.group);

    const drops = rainy && ctx.quality.weather ? Math.round(rainy.count * Math.min(1, ctx.quality.particles)) : 0;
    if (rainy && drops > 0) {
      this.rain = new Rain(rainy, drops, this.light);
      this.group.add(this.rain.mesh);
    }
    this.hazards = extras.hazards(layout, this.light, kind);
    if (this.hazards) this.group.add(this.hazards.group);
    this.arena = extras.arena(kind, layout, ctx, this.light);
    if (this.arena) this.group.add(this.arena.group);
    this.start(this.stand());
  }

  private *stand(): Steps {
    const out = new ChunkedMesh(11, 16);
    const group = new Group();
    let ok = false;
    try {
      yield* buildMasonry(out, { ...this.layout, tiles: this.tiles }, this.site, this.theme, this.kind, this.ctx.quality.envDetail);
      this.arena?.build(out);
      yield* out.buildSteps(group);
      if (this.ctx.gpu) for (const m of out.meshes) {
        this.ctx.gpu.uploadGeometry(m.geometry);
        yield;
      }
      ok = true;
    } finally {
      if (!ok || this.disposed) out.dispose();
    }
    if (this.disposed) return;
    this.chunks?.dispose();
    this.chunks = out;
    this.group.add(group);
  }

  private start(job: Steps): void {
    if (!this.ctx.steps) {
      drainSteps(job);
      return;
    }
    this.ctx.steps.run(job).catch((err: unknown) => {
      if (!(err instanceof StepsCancelled) && !this.disposed) console.warn('[render] masonry failed', err);
    });
  }

  /** Light terms for the water shaders, from the profile (first frame) or the living rig. */
  private readLight(p: LightProfile): void {
    this.light.uAmb.value.setHex(p.ambient.sky).multiplyScalar(p.ambient.intensity / Math.PI);
    this.light.uKey.value.setHex(p.key.color).multiplyScalar(p.key.intensity / Math.PI);
  }

  update(dt: number, time: number, fx: number, fy: number): void {
    const { lights } = this.ctx;
    this.light.uAmb.value.copy(lights.hemi.color).multiplyScalar(lights.hemi.intensity / Math.PI);
    this.light.uKey.value.copy(lights.key.color).multiplyScalar(lights.key.intensity / Math.PI);
    this.ink.update(dt, time);
    this.liquid.update(dt);
    this.rain?.update(fx, fy);
    this.hazards?.update(dt, this.liquid.level.value);
    this.arena?.update(dt, time);
  }

  setTile(index: number, tile: number): void {
    const before = this.tiles[index];
    if (before === undefined || before === tile) return;
    this.tiles[index] = tile;
    const wet = tile === Tile.Water;
    if (wet !== this.liquid.isWet(index)) this.liquid.setWet(index, wet);
    this.hazards?.setTile(index, tile);
  }

  handleEnv(change: string): boolean {
    this.arena?.handleEnv(change);
    switch (change) {
      case 'vr_flood_high':
      case 'gw_hochwasser':
      case 'hd_schlaflied':
        this.level = change === 'hd_schlaflied' ? LEVEL.knee : LEVEL.high;
        break;
      case 'lk_knietief':
        this.level = LEVEL.knee;
        break;
      case 'lk_flut':
        this.level = LEVEL.high;
        break;
      case 'lk_blitz_warn':
      case 'lk_blitz_an':
      case 'lk_blitz_aus':
        this.liquid.setCharge(change === 'lk_blitz_warn' ? 1 : 0, change === 'lk_blitz_an' ? 1 : 0);
        break;
      case 'gw_abgelassen':
      case 'lk_abgelassen':
        this.level = LEVEL.drained;
        break;
      case 'vr_flood_low':
      case 'gw_niedrigwasser':
      case 'hd_spiegelwasser':
      case 'lk_audienz':
      case 'lk_vater':
      case 'reset':
        this.level = this.baseLevel;
        this.liquid.setCharge(0, 0);
        break;
      default:
        break;
    }
    this.liquid.setLevel(this.level);
    return false;
  }

  handleHazard(id: number, state: 'warn' | 'on' | 'off', dur: number, dir?: number): void {
    this.hazards?.handle(id, state, dur, dir);
  }

  setQuality(q: QualitySettings): void {
    this.ink.setQuality(q);
  }

  dispose(): void {
    this.disposed = true;
    this.arena?.dispose();
    this.hazards?.dispose();
    this.rain?.dispose();
    this.liquid.dispose();
    this.chunks?.dispose();
    this.chunks = null;
    this.ink.dispose();
    this.group.clear();
  }
}
