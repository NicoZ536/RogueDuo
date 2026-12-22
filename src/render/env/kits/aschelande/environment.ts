/**
 * One Aschelande room: the ink environment plus what moves here — lava, cracks and embers, the weather, the bell of
 * the marshal's yard. Light phases of the fights are registered as profile variants (moods.ts); `handleEnv` leaves
 * them to the renderer and only moves the scenery.
 */
import { Group, Mesh } from 'three';
import { Tile } from '../../../../sim/api';
import type { HazardInst, RoomLayout } from '../../../../sim/api';
import type { QualitySettings } from '../../../api';
import type { LightProfile } from '../../../lighting/profile';
import { getTallPropMaterial } from '../../../models/material';
import type { EnvContext, EnvironmentInstance } from '../../environment';
import { InkEnvironment } from '../../ink/inkEnvironment';
import { armForms } from '../../../models/recipes/aschelande/forms';
import { propVisuals } from '../../props';
import { CRACK, LAVA, LavaLayer, NEST } from './lava';
import { aschelandeLook } from './look';
import { alTheme, isHall } from './palette';
import { registerAschelandeProps } from './props';
import { stageLayout } from './stage';
import { AshWeather, weatherMix } from './weather';

/** Height of the bell's suspension: drawn up under the gallows, let down over the fire. */
export const BELL_HIGH = 8.6;
export const BELL_LOW = 6;
/** Out of the picture: where the drawn-up bell goes while the fight is right behind it (seen from the camera). */
export const BELL_AWAY = 16;

export class AschelandeEnvironment implements EnvironmentInstance {
  readonly group = new Group();
  readonly lightProfile: LightProfile;
  readonly lava: LavaLayer;
  /** Bell height now and where it is going (tests read them). */
  bellY = BELL_HIGH;
  bellTo = BELL_HIGH;
  private readonly base: InkEnvironment;
  private weather: AshWeather | null = null;
  private quality: QualitySettings;
  private readonly tiles: Uint8Array;
  private readonly bell: Mesh | null = null;
  private bellV = 0;
  /** 0 hangs in view … 1 drawn out of the picture. */
  private bellAway = 0;
  private armed = false;
  /** Segments per bridge that have been announced and not fallen yet. */
  private readonly due = new Map<number, number>();

  constructor(private readonly layout: RoomLayout, private readonly ctx: EnvContext) {
    registerAschelandeProps();
    this.quality = { ...ctx.quality };
    this.tiles = new Uint8Array(layout.tiles);
    this.base = new InkEnvironment(stageLayout(layout), ctx, aschelandeLook(layout));
    this.lightProfile = this.base.lightProfile;
    this.group.name = 'env.aschelande';
    this.group.add(this.base.group);

    this.lava = new LavaLayer(layout.w, layout.h);
    for (let i = 0; i < this.tiles.length; i++) this.paint(i, this.tiles[i] as number, true);
    for (const h of layout.hazards) if (h.def === 'hz_fire_field') this.lava.disc(h.x, h.y, h.r + 0.9, NEST, 0.75, true);
    this.lava.update(0);
    this.group.add(this.lava.mesh);
    this.installWeather();

    const pyre = layout.tags.pyre;
    if (pyre && layout.tags.channel1) {
      const geo = propVisuals.geometry('al_bell', 0);
      if (geo) {
        this.bell = new Mesh(geo, getTallPropMaterial());
        this.bell.position.set(pyre.x, this.bellY, pyre.y);
        this.bell.scale.setScalar(1.25);
        this.bell.name = 'al.bell';
        this.group.add(this.bell);
      }
    }
  }

  private paint(i: number, t: number, atOnce: boolean): void {
    this.lava.set(i, LAVA, t === Tile.Lava ? 1 : 0, atOnce);
    this.lava.set(i, CRACK, t === Tile.Cracked ? 0.8 : 0, atOnce);
  }

  private installWeather(): void {
    if (this.weather) {
      this.group.remove(this.weather.group);
      this.weather.dispose();
      this.weather = null;
    }
    const q = this.quality;
    if (!q.weather) return;
    this.weather = new AshWeather(weatherMix(this.layout.weather ?? '', isHall(alTheme(this.layout.theme))), this.layout.w, this.layout.h, this.layout.seed, q.particles * (this.ctx.reducedEffects ? 0.4 : 1));
    this.group.add(this.weather.group);
  }

  update(dt: number, time: number, focusX: number, focusY: number): void {
    if (!this.armed) {
      // the figures of the fights are built by now: teach them their later phases
      this.armed = true;
      if (this.layout.tags.mold_n) armForms('al_mb_aschepriester');
      if (this.layout.tags.geyser1) armForms('al_mb_schlackenbestie');
      if (this.layout.tags.pyre && this.layout.tags.channel1) armForms('boss_malgrath');
    }
    this.base.update(dt, time);
    this.lava.update(dt);
    this.weather?.update(focusX, focusY);
    if (this.bell && (this.bellY !== this.bellTo || this.bellV !== 0)) {
      // it falls, the chain catches it, it settles; pulled up it climbs steadily
      const s = Math.min(0.05, dt);
      if (this.bellTo < this.bellY || this.bellV < 0) {
        this.bellV -= 14 * s;
        this.bellY += this.bellV * s;
        if (this.bellY <= this.bellTo) {
          this.bellY = this.bellTo;
          this.bellV = this.bellV < -1.6 ? -this.bellV * 0.28 : 0;
        }
      } else if (this.bellV > 0) {
        this.bellV -= 14 * s;
        this.bellY += this.bellV * s;
      } else this.bellY = Math.min(this.bellTo, this.bellY + 1.5 * s);
    }
    if (this.bell) {
      // it hangs between the lens and the ground north of the fire: it must never cover the fight there
      const south = this.bell.position.z - this.bellY * 0.7;
      const covers = this.bellTo === BELL_HIGH && Math.hypot(focusX - this.bell.position.x, focusY - south) < 6 ? 1 : 0;
      const step = Math.min(1, dt * 1.4);
      this.bellAway += Math.max(-step, Math.min(step, covers - this.bellAway));
      this.bell.position.y = this.bellY + (BELL_AWAY - BELL_HIGH) * this.bellAway * this.bellAway;
      this.bell.visible = this.bellAway < 0.98;
    }
  }

  setTile(index: number, tile: number): void {
    if (index < 0 || index >= this.tiles.length) return;
    this.tiles[index] = tile;
    this.paint(index, tile, false);
    this.base.setTile(index, tile);
  }

  handleEnv(change: string): boolean {
    if (change === 'bell_down' || change === 'bell_up') {
      this.bellTo = change === 'bell_down' ? BELL_LOW : BELL_HIGH;
      this.bellV = 0;
      return true;
    }
    return false;
  }

  handleHazard(id: number, state: 'warn' | 'on' | 'off'): void {
    let h: HazardInst | undefined;
    for (const x of this.layout.hazards) if (x.id === id) h = x;
    if (!h) return;
    if (h.def === 'hz_geyser') this.lava.disc(h.x, h.y, h.r, CRACK, state === 'warn' ? 0.7 : state === 'on' ? 1 : 0);
    else if (h.def === 'hz_fire_field') this.lava.disc(h.x, h.y, h.r + 0.9, NEST, state === 'on' ? 1 : 0.75);
    else if (h.def === 'hz_collapsing_bridge') {
      const { w } = this.layout;
      const hh = h.shape === 'rect' ? (h.h ?? h.r) : h.r;
      // one bridge, several segments: it cracks as long as one of them is still about to go
      const due = Math.max(0, (this.due.get(id) ?? 0) + (state === 'warn' ? 1 : state === 'on' ? -1 : 0));
      this.due.set(id, due);
      for (let y = Math.floor(h.y - hh); y < h.y + hh; y++) for (let x = Math.floor(h.x - h.r); x < h.x + h.r; x++) if (this.tiles[y * w + x] === Tile.Bridge) this.lava.set(y * w + x, CRACK, due > 0 ? 0.9 : 0); // what did not fall holds again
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
    this.lava.dispose();
    this.base.dispose();
    this.group.clear();
  }
}
