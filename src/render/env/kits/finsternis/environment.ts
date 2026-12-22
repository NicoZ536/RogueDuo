/**
 * The realm of darkness as one environment. The ink engine (InkEnvironment) paints the floor, bakes the light and
 * places the layout props; on top of it stand the walls of Auren, the broken edge of the ground, the nothing below
 * with its corona, light and corruption on the floor, rising ash and the dressing of the three arenas.
 */
import { Color, Group } from 'three';
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import type { QualitySettings } from '../../../api';
import { StepsCancelled, drainSteps } from '../../../core/steps';
import type { Steps } from '../../../core/steps';
import type { LightProfile } from '../../../lighting/profile';
import { armForms } from '../../../models/recipes/finsternis/forms';
import type { EnvContext, EnvOwned, EnvironmentInstance } from '../../environment';
import { ChunkedMesh } from '../../ink/chunks';
import { InkEnvironment } from '../../ink/inkEnvironment';
import type { RegionLook } from '../../ink/inkEnvironment';
import { makeArena } from './arena';
import type { Dressing } from './arena';
import { SET } from './arenaProps';
import { floorPlan, groundStyle } from './floors';
import { Glow } from './glow';
import { Hazards } from './hazards';
import { Nothing } from './liquid';
import type { WaterLight } from './liquid';
import { WAY, buildMasonry, inlays } from './masonry';
import { profileOf } from './moods';
import { FI, fiArena, fiTheme } from './palette';
import type { FiArena, FiTheme } from './palette';
import { GROUND_INFO } from './props';
import { forecourt, plateTiles, readSite } from './site';
import type { Site } from './site';
import { Ash } from './weather';

/** Tone of the walkable ground in the shade (LOOK.md, groundShade). */
const SHADE: Record<FiTheme, number> = { gassen: 0.84, richthof: 0.82, knochenfeld: 0.86, sonnenhof: 0.82, schwelle: 0.84 };
/** Seconds of one breath of the black sun. */
const CYCLE = 28;

function regionLook(l: RoomLayout, s: Site, theme: FiTheme, arena: FiArena): RegionLook {
  return {
    profile: profileOf(theme, arena),
    ground: groundStyle(theme, floorPlan(l, s, theme, arena)),
    bank: { top: 0x7a756c, topDark: 0x5c5852, rock: 0x8d877c, rockDark: 0x625e59, soft: false, flat: true },
    species: [],
    groundInfo: GROUND_INFO,
    groundShade: SHADE[theme],
    sight: 0.35,
    // ash lies on everything that is old (a higher amount means barer stone)
    growth: { color: theme === 'knochenfeld' ? 0xaea698 : 0xa39c90, amount: theme === 'knochenfeld' ? 1.15 : 1.35 },
    pools: arena ? { radius: 6.4, strength: 0.95, per100: 0.2, small: 0.7 } : { radius: 6, strength: 0.95, per100: 0.34, small: 0.75, onPath: 0.85 },
    atmosphere: {
      mist: theme === 'knochenfeld' ? 0.5 : theme === 'schwelle' || arena === 'nharos' ? 0 : 0.45, mistColor: theme === 'knochenfeld' ? 0x9a968e : 0x84807a,
      shafts: theme === 'schwelle' || arena === 'nharos' ? 0 : theme === 'richthof' || theme === 'sonnenhof' ? 7 : 4, shaftStrength: 0.17,
      motes: 44, moteColor: 0xffce86, blink: 0.3, leaves: 0, leafColor: 0xffffff,
    },
    tall: /^fi_(statue_sun|statue_headless|house_front|register_shelf|gate_palace)/,
    remap: (v) => (v === 'bones' ? WAY.bones : v === 'fi_chain_anchor' && arena === 'nharos' ? SET.none : v),
    lowStandIn: (v) => (v === 'fi_bone_arch' || v === 'fi_bone_pile' ? 'fi_bone_pile' : null),
  };
}

/**
 * Lamps of a room as they are drawn. Red on the floor is a warning and nothing else, so the fires of the court burn pale;
 * the light in the middle of the last arena hangs where Nharos wears his face and would bleach it: it shines up from the
 * floor instead.
 */
function lampsOf(l: RoomLayout, arena: FiArena): RoomLayout['lights'] {
  const c = arena === 'nharos' ? l.tags.center : undefined;
  return l.lights.map((s) => {
    if (c && Math.hypot(s.x - c.x, s.y - c.y) < 2) return { ...s, color: FI.linen, z: 0.8, intensity: s.intensity * 0.4 };
    const red = s.color >> 16 > ((s.color >> 8) & 255) * 2.5;
    return red ? { ...s, color: arena === 'richter' && s.radius > 6 ? FI.corona : FI.ash, intensity: s.intensity * 0.65 } : s;
  });
}

export class FiEnvironment implements EnvironmentInstance {
  readonly group = new Group();
  readonly lightProfile: LightProfile;
  // the crack of the seal is announced by the shared telegraph and struck by its effect
  readonly owns: EnvOwned = { hazards: (id) => id !== 'hz_seal_fracture', weather: true, wind: false, sight: 0.35 };
  private readonly ink: InkEnvironment;
  private readonly light: WaterLight = { uAmb: { value: new Color() }, uKey: { value: new Color() } };
  private readonly nothing: Nothing;
  private readonly glow: Glow;
  private readonly hazards: Hazards;
  private readonly ash: Ash | null = null;
  private readonly arena: Dressing | null;
  private readonly theme: FiTheme;
  private readonly kind: FiArena;
  private readonly layout: RoomLayout;
  private readonly site: Site;
  private readonly tiles: Uint8Array;
  private readonly seals: readonly { x: number; y: number; r: number }[];
  private chunks: ChunkedMesh | null = null;
  private sun: boolean;
  private flare = 0;
  private pulse = 0;
  private pulseTo = 0;
  private disposed = false;

  constructor(raw: RoomLayout, private readonly ctx: EnvContext) {
    this.group.name = 'env.finsternis';
    const layout = (this.layout = forecourt(raw));
    const theme = (this.theme = fiTheme(layout.theme));
    const kind = (this.kind = fiArena(layout.tags));
    const site = (this.site = readSite(layout));
    this.tiles = new Uint8Array(layout.tiles);
    // the last two forms of Nharos stand on bones a clip file cannot reach
    if (kind === 'nharos') armForms();
    const look = regionLook(layout, site, theme, kind);
    this.lightProfile = look.profile;
    // (in the last arena the sun in the floor falls with the disc, see arena.ts)
    this.seals = kind === 'nharos' ? [] : (look.ground.plan?.seals ?? []);
    this.readLight(look.profile);
    const plate = plateTiles(layout, site);
    this.ink = new InkEnvironment({ ...layout, tiles: plate, lights: lampsOf(layout, kind) }, ctx, look);
    this.group.add(this.ink.group);
    this.nothing = new Nothing(layout, theme, kind, this.light);
    this.group.add(this.nothing.mesh);
    this.hazards = new Hazards(layout, this.light);
    this.group.add(this.hazards.mesh);
    this.glow = new Glow(this.light, this.nothing.mood);
    const isle = theme === 'schwelle';
    if (isle || kind === 'nharos') this.glow.edges(layout, plate, this.glow.open(1), isle ? 1.5 : 2.4, () => true);
    else if (theme === 'sonnenhof') this.glow.edges(layout, plate, this.glow.open(0.8), 0.7, (i) => layout.tiles[i] === Tile.Pit);
    this.arena = makeArena(kind, layout, ctx, this.glow);
    if (this.arena) this.group.add(this.arena.group);
    this.glow.seal();
    this.group.add(this.glow.mesh);
    this.sun = layout.weather === 'black_sun';
    if (ctx.quality.weather) {
      this.ash = new Ash(layout.weather ?? '', ctx.quality.particles, this.light);
      this.group.add(this.ash.mesh);
    }
    this.start(this.stand());
  }

  private *stand(): Steps {
    const out = new ChunkedMesh(8);
    const group = new Group();
    let ok = false;
    try {
      yield* buildMasonry(out, this.layout, this.site, this.theme, this.kind, this.ctx.quality.envDetail);
      inlays(out, this.seals);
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
  private readLight(p: LightProfile): void {
    this.light.uAmb.value.setHex(p.ambient.sky).multiplyScalar(p.ambient.intensity / Math.PI);
    this.light.uKey.value.setHex(p.key.color).multiplyScalar(p.key.intensity / Math.PI);
  }

  update(dt: number, time: number, fx: number, fy: number): void {
    const { lights } = this.ctx;
    this.light.uAmb.value.copy(lights.hemi.color).multiplyScalar(lights.hemi.intensity / Math.PI);
    this.light.uKey.value.copy(lights.key.color).multiplyScalar(lights.key.intensity / Math.PI);
    // the black sun breathes; before it strikes the corona draws in, then it flares
    this.pulse += (this.pulseTo - this.pulse) * (1 - Math.exp(-dt * (this.pulseTo > 0.5 ? 14 : 1.6)));
    if (this.pulseTo > 0.5 && this.pulse > 0.95) this.pulseTo = 0;
    this.flare += ((this.arena?.flare ?? 0) - this.flare) * (1 - Math.exp(-dt * 1.2));
    this.nothing.mood.set(this.flare + this.pulse, this.sun ? Math.sin((time / CYCLE) * Math.PI * 2) : 0);
    this.ink.update(dt, time);
    this.ash?.update(dt, fx, fy);
    this.hazards.update(dt);
    this.glow.update(dt);
    this.arena?.update(dt, time);
  }

  setTile(index: number, tile: number): void {
    const before = this.tiles[index];
    if (before === undefined || before === tile) return;
    this.tiles[index] = tile;
    const hole = (t: number): boolean => t === Tile.Pit || t === Tile.Void || t === Tile.Bridge;
    // only holes, broken slabs and walls change the drawing; a path tile more or less does not
    if (hole(before) !== hole(tile)) this.ink.setTile(index, hole(tile) ? Tile.Pit : tile === Tile.Wall ? Tile.Wall : Tile.Floor);
    else if (tile === Tile.Cracked) this.ink.setTile(index, Tile.Cracked);
  }

  handleEnv(change: string): boolean {
    if (change.startsWith('pool_')) {
      const cut = change.indexOf('_', 5);
      this.hazards.grow(Number(change.slice(5, cut)), Number(change.slice(cut + 1)) / 10);
      return true;
    }
    if (change.startsWith('weather_')) {
      const kind = change.slice(8);
      this.ash?.set(kind);
      this.sun = kind === 'black_sun';
      return false;
    }
    if (change === 'eclipse_warn') this.pulseTo = -0.55;
    else if (change === 'eclipse_strike') this.pulseTo = 1;
    this.arena?.handleEnv(change);
    return false;
  }

  handleHazard(id: number, state: 'warn' | 'on' | 'off'): void {
    this.hazards.handle(id, state);
  }

  setQuality(q: QualitySettings): void {
    this.ink.setQuality(q);
  }

  dispose(): void {
    this.disposed = true;
    this.arena?.dispose();
    this.ash?.dispose();
    this.hazards.dispose();
    this.glow.dispose();
    this.nothing.dispose();
    this.chunks?.dispose();
    this.chunks = null;
    this.ink.dispose();
    this.group.clear();
  }
}
