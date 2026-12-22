/**
 * One Frostkrone room: the ink environment plus what lives here — chasms, ice, cracks and rime (layer.ts) and the
 * air (weather.ts). Light phases of the fights are registered as profile variants (moods.ts); `handleEnv` leaves them
 * to the renderer and only moves the scenery.
 */
import { Group } from 'three';
import { Tile } from '../../../../sim/api';
import type { HazardInst, RoomLayout } from '../../../../sim/api';
import type { QualitySettings } from '../../../api';
import type { LightProfile } from '../../../lighting/profile';
import type { EnvContext, EnvironmentInstance, EnvOwned } from '../../environment';
import { isFloor, isMass } from '../../ground/field';
import { InkEnvironment } from '../../ink/inkEnvironment';
import { CHASM, CRACKS, FrostLayer, ICE, RIME } from './layer';
import type { Chasm } from './layer';
import { frostkroneLook } from './look';
import { fkTheme } from './palette';
import type { FkTheme } from './palette';
import { registerFrostkroneProps } from './props';
import { abyssOf, isOpenAir, stageLayout } from './stage';
import { FrostWeather } from './weather';

const CHASMS: Record<FkTheme, Chasm> = {
  fk_nordpass: { depth: 9, glacier: false, mist: 1, mistLight: 1 },
  fk_gefrorener_zug: { depth: 9, glacier: false, mist: 0.95, mistLight: 0.85 },
  fk_gletscherspalte: { depth: 7, glacier: true, mist: 0, mistLight: 0 },
  fk_hochfirn: { depth: 6, glacier: true, mist: 0, mistLight: 0 },
  fk_stille_halle: { depth: 7, glacier: true, mist: 0.35, mistLight: 0.3 },
};
/** Weather and rime of the arena states ('env' changes of the fights). `rime` covers every sheet of ice. */
const STATES: Record<string, { air?: string; gust?: number; rime?: number }> = {
  grat_ruhe: { air: 'snow_still', gust: 3 },
  grat_sturm: { air: 'blizzard' },
  galerie_wache: { air: 'diamond_dust', rime: 0 },
  galerie_eis: { air: 'diamond_dust', gust: 2.5, rime: 0.55 },
  halle_still: { air: 'snow_still', rime: 0 },
  halle_wiegenlied: { air: 'snow_still', rime: 0 },
  halle_sturm: { air: 'blizzard', rime: 0.4 },
  halle_nachklang: { air: 'diamond_dust', rime: 0 },
  halle_ring_outer_broken: { gust: 2.5 },
  halle_ring_middle_broken: { gust: 2.5 },
  snow_still: { air: 'snow_still' },
  clear_cold: { air: 'clear_cold' },
  diamond_dust: { air: 'diamond_dust' },
  frost_spread: { gust: 2, rime: 0.6 },
};

export class FrostkroneEnvironment implements EnvironmentInstance {
  readonly group = new Group();
  readonly lightProfile: LightProfile;
  readonly layer: FrostLayer;
  readonly owns: EnvOwned;
  /** Weather that is in the air (tests read it). */
  air: string;
  private readonly base: InkEnvironment;
  private weather: FrostWeather | null = null;
  private quality: QualitySettings;
  private readonly tiles: Uint8Array;
  private readonly isIce = (i: number): boolean => this.tiles[i] === Tile.Ice;
  private readonly isGround = (i: number): boolean => isFloor(this.tiles[i] as number);

  constructor(private readonly layout: RoomLayout, private readonly ctx: EnvContext) {
    registerFrostkroneProps();
    this.quality = { ...ctx.quality };
    this.tiles = new Uint8Array(layout.tiles);
    this.air = layout.weather ?? '';
    const abyss = abyssOf(layout);
    const open = isOpenAir(layout, abyss);
    const staged = stageLayout(layout, abyss);
    const look = frostkroneLook(staged, open);
    this.base = new InkEnvironment(staged, ctx, look);
    this.lightProfile = this.base.lightProfile;
    // ice, cracks and the air are drawn here; the rim of a freezing floor stays with the shared signals
    this.owns = { hazards: (def) => def !== 'hz_freeze_zone', weather: true, wind: true, sight: look.sight };
    this.group.name = 'env.frostkrone';
    this.group.add(this.base.group);

    this.layer = new FrostLayer(layout.w, layout.h, CHASMS[fkTheme(layout.theme)]);
    if (open) this.layer.surround();
    for (let i = 0; i < this.tiles.length; i++) this.paint(i, abyss[i] ? Tile.Pit : (this.tiles[i] as number), true);
    for (const h of layout.hazards) if (h.def === 'hz_ice_floor') this.layer.disc(h.x, h.y, h.r + 0.35, ICE, 1, true, this.isGround);
    this.layer.update(0);
    this.layer.addLid((i) => staged.tiles[i] === Tile.Pit, open);
    this.group.add(this.layer.mesh);
    if (this.layer.lid) this.group.add(this.layer.lid);
    this.installWeather();
  }

  private paint(i: number, t: number, atOnce: boolean): void {
    const { layer } = this;
    layer.set(i, CHASM, t === Tile.Pit ? 1 : 0, atOnce);
    layer.set(i, ICE, t === Tile.Ice || t === Tile.Bridge ? 1 : 0, atOnce);
    layer.set(i, CRACKS, t === Tile.Cracked ? 0.62 : t === Tile.Bridge ? 0.34 : 0, atOnce);
    if (t === Tile.Pit) layer.set(i, RIME, 0, atOnce);
  }

  private installWeather(): void {
    if (this.weather) {
      this.group.remove(this.weather.mesh);
      this.weather.dispose();
      this.weather = null;
    }
    const q = this.quality;
    if (!q.weather || q.particles <= 0) return;
    this.weather = new FrostWeather(this.air, this.layout.seed, q.particles * (this.ctx.reducedEffects ? 0.4 : 1));
    this.group.add(this.weather.mesh);
  }

  update(dt: number, time: number, focusX: number, focusY: number): void {
    this.base.update(dt, time);
    this.layer.update(dt);
    this.weather?.update(dt, focusX, focusY);
  }

  setTile(index: number, tile: number): void {
    if (index < 0 || index >= this.tiles.length) return;
    const before = this.tiles[index] as number;
    this.tiles[index] = tile;
    this.paint(index, tile, false);
    // drops, ice and cracks belong to the layer; the painted ground only follows walls that come and go
    if (isMass(before) !== isMass(tile)) this.base.setTile(index, isMass(tile) ? tile : Tile.Floor);
  }

  handleEnv(change: string): boolean {
    const s = STATES[change];
    const air = s?.air ?? (change.startsWith('weather_') ? change.slice(8) : undefined);
    if (air !== undefined) {
      this.air = air;
      this.weather?.set(air);
    }
    if (s?.gust) this.weather?.blow(s.gust);
    if (s?.rime !== undefined) for (let i = 0; i < this.tiles.length; i++) if (this.isIce(i)) this.layer.set(i, RIME, s.rime);
    return false;
  }

  handleWind(): void {
    this.weather?.blow(4);
  }

  handleHazard(id: number, state: 'warn' | 'on' | 'off', dur: number): void {
    let h: HazardInst | undefined;
    for (const x of this.layout.hazards) if (x.id === id) h = x;
    if (!h) return;
    if (h.def === 'hz_freeze_zone') {
      const v = state === 'warn' ? 0.42 : state === 'on' ? 1 : 0;
      if (h.shape === 'rect') this.layer.rect(h.x, h.y, h.r, h.h ?? h.r, RIME, v, false, this.isGround);
      else this.layer.disc(h.x, h.y, h.r + 0.4, RIME, v, false, this.isGround);
    } else if (h.def === 'hz_blizzard_gust') {
      if (state !== 'off') this.weather?.blow(Math.max(1.5, dur));
    } else if (h.def === 'hz_collapsing_ice' && state !== 'off') {
      const { w } = this.layout;
      const hh = h.shape === 'rect' ? (h.h ?? h.r) : h.r;
      for (let y = Math.floor(h.y - hh); y < h.y + hh; y++) for (let x = Math.floor(h.x - h.r); x < h.x + h.r; x++) if (this.tiles[y * w + x] === Tile.Cracked) this.layer.set(y * w + x, CRACKS, 1);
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
    this.layer.dispose();
    this.base.dispose();
    this.group.clear();
  }
}
