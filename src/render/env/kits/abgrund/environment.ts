/**
 * One room of the abyss: the ink environment plus what lives here — the drop with everything in it (layer.ts), the
 * things that hang in the air (drifters.ts), the air itself (weather.ts) and the stage of a fight (arena.ts). Light
 * phases are registered as profile variants (moods.ts); `handleEnv` leaves them to the renderer and moves the scenery.
 */
import { Group } from 'three';
import { Tile } from '../../../../sim/api';
import type { HazardInst, RoomLayout } from '../../../../sim/api';
import type { QualitySettings } from '../../../api';
import type { LightProfile } from '../../../lighting/profile';
import type { EnvContext, EnvironmentInstance, EnvOwned } from '../../environment';
import { TileField, isFloor, isMass } from '../../ground/field';
import { InkEnvironment } from '../../ink/inkEnvironment';
import { ArenaDressing } from './arena';
import { Drifters, FLOATS } from './drifters';
import { AIR, CRACKS, DECK, GLASS, VoidLayer } from './layer';
import type { VoidLook } from './layer';
import { abgrundLook } from './look';
import { QUOTES } from './moods';
import { abTheme } from './palette';
import type { AbTheme } from './palette';
import { registerAbgrundProps } from './props';
import { abyssOf, bridgeRuns, isOpenAir, outsideOf, stageLayout } from './stage';
import { VoidWeather } from './weather';

const VOIDS: Record<AbTheme, Omit<VoidLook, 'sun'>> = {
  ab_rand: { depth: 8, masonry: 0, light: 1 },
  ab_schwebende_ruinen: { depth: 7, masonry: 1, light: 1 },
  ab_kettengrube: { depth: 7.5, masonry: 0.5, light: 0.9 },
  ab_spiegelhalle: { depth: 7, masonry: 0, light: 0.85 },
  ab_kanzel: { depth: 8, masonry: 0.55, light: 1.7 },
};
/** Depth and radius of the black sun under the rooms. */
const SUN = { depth: 30, r: 8.5 };
/** Arena states ('env' changes of the fights): air, light from below, what the stage does. */
const STATES: Record<string, { light?: number; split?: boolean; shatter?: boolean; slack?: boolean }> = {
  ab_riss_ganz: { split: false },
  ab_riss_geteilt: { split: true, light: 1.25 },
  ab_spiegel_heil: { shatter: false },
  ab_spiegel_bruch: { shatter: true, light: 1.2 },
  ab_kanzel_vers: { light: 1.7, slack: false },
  ab_kanzel_stimmen: { light: 1.8, slack: false },
  ab_kanzel_schweigen: { light: 2.6, slack: true },
};
/** Order of the bearers in the events of the fight (1-based). */
const VOICES = ['urdan', 'malgrath', 'oswin', 'ylvara', 'merek'] as const;
const QUOTE_TIME = 5;
/** Share of wall around a point at which the ground under the walls of a hall breaks off. */
const LIP = 0.86;

export class AbgrundEnvironment implements EnvironmentInstance {
  readonly group = new Group();
  readonly lightProfile: LightProfile;
  readonly layer: VoidLayer;
  readonly drifters: Drifters;
  readonly arena: ArenaDressing;
  readonly owns: EnvOwned;
  /** Weather that is in the air (tests read it). */
  air: string;
  private readonly base: InkEnvironment;
  private weather: VoidWeather | null = null;
  private quality: QualitySettings;
  private readonly tiles: Uint8Array;
  private readonly runs: Uint8Array;
  private readonly light: number;
  private steady: number;
  private quoteLeft = 0;
  /** Direction of the pull; unknown until the room says so (then only the shared arrow speaks). */
  private pullDir: number | null = null;
  private readonly isGround = (i: number): boolean => isFloor(this.tiles[i] as number);

  constructor(private readonly layout: RoomLayout, private readonly ctx: EnvContext) {
    registerAbgrundProps();
    this.quality = { ...ctx.quality };
    this.tiles = new Uint8Array(layout.tiles);
    this.runs = bridgeRuns(layout);
    this.air = layout.weather ?? '';
    const abyss = abyssOf(layout);
    const open = isOpenAir(layout, abyss);
    const outside = outsideOf(layout, abyss, open);
    const over = (x: number, y: number): boolean => {
      const tx = Math.floor(x);
      const ty = Math.floor(y);
      return tx < 0 || ty < 0 || tx >= layout.w || ty >= layout.h || abyss[ty * layout.w + tx] === 1 || outside[ty * layout.w + tx] === 1;
    };
    const staged = stageLayout(layout, abyss);
    const theme = abTheme(layout.theme);
    const look = abgrundLook(staged, true, layout, over);
    // what floats keeps its shadow on the plate, the piece itself is drawn by the drifters
    this.base = new InkEnvironment(staged, ctx, { ...look, remap: (id) => (FLOATS.test(id) ? 'ab_nothing' : id) });
    this.lightProfile = this.base.lightProfile;
    // the edge is drawn here; pull, bubbles, gates, echo rings and segments stay with the shared signals
    this.owns = { hazards: (def) => def === 'hz_void_edge' || def === 'hz_gravity_shift', weather: true, wind: true, sight: look.sight };
    this.group.name = 'env.abgrund';
    this.group.add(this.base.group);

    const c = layout.tags.center ?? { x: layout.w / 2, y: layout.h / 2 };
    this.light = this.steady = VOIDS[theme].light;
    this.layer = new VoidLayer(layout.w, layout.h, { ...VOIDS[theme], sun: { x: c.x, y: c.y - SUN.depth * 0.7, ...SUN } });
    this.layer.ground((i) => !abyss[i] && !outside[i] && this.tiles[i] !== Tile.Bridge);
    this.layer.surround();
    for (let i = 0; i < this.tiles.length; i++) this.paint(i, abyss[i] || outside[i] ? Tile.Pit : (this.tiles[i] as number), true);
    if (!open) this.lip(outside);
    this.layer.update(0);
    this.layer.addLid((i) => staged.tiles[i] === Tile.Pit, true);
    this.group.add(this.layer.mesh);
    if (this.layer.lid) this.group.add(this.layer.lid);

    this.drifters = new Drifters(staged.props, layout.seed, over);
    this.drifters.freeze(this.air === 'stillness');
    this.group.add(this.drifters.group);
    this.arena = new ArenaDressing(layout, staged.props);
    this.group.add(this.arena.group);
    this.installWeather();
  }

  private paint(i: number, t: number, atOnce: boolean): void {
    const { layer } = this;
    const deck = t === Tile.Bridge;
    layer.set(i, AIR, t === Tile.Pit || deck ? 1 : 0, atOnce);
    layer.set(i, DECK, deck ? 1 : 0, atOnce);
    layer.set(i, CRACKS, t === Tile.Cracked ? 0.6 : 0, atOnce);
    layer.set(i, GLASS, t === Tile.Ice || (deck && this.runs[i]) ? 1 : 0, atOnce);
  }

  /** Around a closed hall the drop begins where its slanted walls stand, not at the edges of the wall tiles. */
  private lip(outside: Uint8Array): void {
    const { w, h } = this.layout;
    const wall = new TileField(Uint8Array.from(outside, (v) => (v ? Tile.Wall : Tile.Floor)), w, h, isMass, 1);
    for (let i = 0; i < outside.length; i++) {
      if (!outside[i]) continue;
      const x = i % w;
      const air = 0.5 + (wall.at(x + 0.5, Math.floor(i / w) + 0.5) - LIP) * 2.6;
      this.layer.set(i, AIR, Math.min(1, Math.max(0, air)), true);
    }
  }

  private installWeather(): void {
    if (this.weather) {
      this.group.remove(this.weather.mesh);
      this.weather.dispose();
      this.weather = null;
    }
    const q = this.quality;
    if (!q.weather || q.particles <= 0) return;
    this.weather = new VoidWeather(this.air, this.layout.seed, q.particles * (this.ctx.reducedEffects ? 0.4 : 1));
    this.group.add(this.weather.mesh);
  }

  update(dt: number, time: number, focusX: number, focusY: number): void {
    this.base.update(dt, time);
    if (this.quoteLeft > 0) {
      this.quoteLeft -= dt;
      if (this.quoteLeft <= 0) this.layer.shine(this.steady);
    }
    this.layer.update(dt);
    this.drifters.update(dt);
    this.arena.update(dt);
    this.weather?.update(dt, focusX, focusY);
  }

  setTile(index: number, tile: number): void {
    if (index < 0 || index >= this.tiles.length) return;
    const before = this.tiles[index] as number;
    this.tiles[index] = tile;
    this.paint(index, tile, false);
    // drops, decks, glass and cracks belong to the layer; the painted ground only follows walls that come and go
    if (isMass(before) !== isMass(tile)) this.base.setTile(index, isMass(tile) ? tile : Tile.Floor);
  }

  private pull(force: number): void {
    if (this.pullDir === null) return;
    this.weather?.pullTo(this.pullDir, force);
    this.drifters.pullTo(this.pullDir, force);
  }

  handleEnv(change: string): boolean {
    if (change.startsWith('ab_quote_')) {
      const id = change.slice(9);
      const color = QUOTES[id] ?? QUOTES[VOICES[Number(id) - 1] ?? ''];
      if (color !== undefined) {
        this.arena.quote(color, QUOTE_TIME);
        this.layer.shine(this.steady * 1.15, color);
        this.quoteLeft = QUOTE_TIME;
      }
    } else if (change.startsWith('ab_segment_warn_seg_')) this.crackSegment(change.slice(20));
    else if (change.startsWith('ab_segment_fallen_seg_')) this.arena.gap(change.slice(22));
    else if (change.startsWith('ab_slab_broken_')) this.arena.slab(Number(change.slice(15)));
    else if (change.startsWith('ab_slab_whole_')) this.arena.slab(Number(change.slice(14)), false);
    else if (change === 'ab_gravity_warn') this.pull(0.3);
    else if (change === 'ab_gravity_on') this.pull(1);
    else if (change === 'ab_gravity_off') this.pull(this.air === 'gravity_storm' ? 0.45 : 0);
    else if (change.startsWith('weather_')) {
      this.air = change.slice(8);
      this.weather?.set(this.air);
      this.drifters.freeze(this.air === 'stillness');
    }
    const s = STATES[change];
    if (s) {
      if (s.split !== undefined) this.arena.split(s.split);
      if (s.shatter !== undefined) this.arena.shatter(s.shatter);
      if (s.slack !== undefined) {
        this.arena.letGo(s.slack);
        this.layer.holdBy(this.arena.chainsHolding);
      }
      this.steady = s.light ?? this.light;
      if (this.quoteLeft <= 0) this.layer.shine(this.steady);
    }
    return false;
  }

  /** Cracks run through the wedge that is about to fall (tags `seg_i0` … inner ring, `seg_o0` … outer ring). */
  private crackSegment(tag: string): void {
    const { tags, w } = this.layout;
    const c = tags.center;
    const t = tags['seg_' + tag];
    const inner = tags.seg_i0;
    const outer = tags.seg_o0;
    if (!c || !t || !inner || !outer) return;
    const split = (Math.hypot(inner.x - c.x, inner.y - c.y) + Math.hypot(outer.x - c.x, outer.y - c.y)) / 2;
    const want = Math.atan2(t.y - c.y, t.x - c.x);
    const out = tag.startsWith('o');
    // the seal in the middle never falls: the inner ring lies halfway between it and the split
    const core = 2 * Math.hypot(inner.x - c.x, inner.y - c.y) - split;
    for (let i = 0; i < this.tiles.length; i++) {
      if (!this.isGround(i)) continue;
      const x = (i % w) + 0.5 - c.x;
      const y = Math.floor(i / w) + 0.5 - c.y;
      const r = Math.hypot(x, y);
      if (r < core || r > split !== out) continue;
      let d = Math.atan2(y, x) - want;
      d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      if (Math.abs(d) < Math.PI / 8) this.layer.set(i, CRACKS, 1);
    }
  }

  /** The room tips (tilting gravity): everything that hangs follows. */
  handleWind(dir: number): void {
    this.pullDir = dir;
    this.pull(1);
  }

  handleHazard(id: number, state: 'warn' | 'on' | 'off', _dur: number, dir?: number): void {
    let h: HazardInst | undefined;
    for (const x of this.layout.hazards) if (x.id === id) h = x;
    if (!h) return;
    if (h.def === 'hz_gravity_shift') {
      if (dir !== undefined) this.pullDir = dir;
      this.pull(state === 'on' ? 1 : state === 'warn' ? 0.3 : 0);
    } else if (h.def === 'hz_shifting_arena' && h.shape === 'rect') {
      // cracks announce the fall; the tiles themselves come as 'tile' events
      this.layer.rect(h.x, h.y, h.r, h.h ?? h.r, CRACKS, state === 'warn' ? 1 : 0, false, this.isGround);
    }
  }

  setQuality(q: QualitySettings): void {
    const prev = this.quality;
    this.quality = { ...q };
    this.base.setQuality(q);
    if (prev.weather !== q.weather || prev.particles !== q.particles) this.installWeather();
  }

  dispose(): void {
    this.weather?.dispose();
    this.arena.dispose();
    this.drifters.dispose();
    this.layer.dispose();
    this.base.dispose();
    this.group.clear();
  }
}
