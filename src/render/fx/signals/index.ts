/**
 * The signs of a room that belong to no entity: permanent hazards, forces with a direction, weather, limited sight, the
 * bond of the two souls, ghosts that stay. One object per renderer, owned by the VfxSystem; looks and vocabulary are in
 * ./data.ts, what a region kit does itself is told by EnvironmentInstance.owns.
 */
import type { Object3D } from 'three';
import { simAdvance } from '../../../shared/math';
import type { RoomLayout, SimEvent } from '../../../sim/api';
import type { VisualContext } from '../../entities/registries';
import type { FrameView } from '../../api';
import type { EnvironmentInstance } from '../../env/environment';
import { inkShared } from '../../ink/shared';
import { Bond } from './bond';
import { ECLIPSE, SEALED, STANDERS, STANDERS_LEAVE, TRAPS_ASLEEP, bondState, darknessChange, flowCue, poolChange, weatherChange } from './data';
import { Flow } from './flow';
import { Gloom } from './gloom';
import { HazardLayer } from './hazards';
import { sightOf } from './lasting';
import { Omens, omenElement } from './omens';
import { Standing } from './standing';
import { Weather } from './weather';

export { registerBondState, registerFlow, registerHazardLook, registerWeather } from './data';
export type { BondLook, FlowLook, HazardLook, WeatherLook } from './data';
export { lastingEvents } from './lasting';

const ALL = (): boolean => true;
const NOTHING = (): boolean => false;

export class RoomSignals {
  readonly hazards = new HazardLayer();
  readonly flow = new Flow();
  readonly weather = new Weather();
  readonly gloom = new Gloom();
  readonly bond = new Bond();
  readonly standing = new Standing();
  readonly omens = new Omens();
  private layout: RoomLayout | null = null;
  private env: EnvironmentInstance | null = null;
  /** Mood of the room and the share of it that limits the sight; sight limited as a rule. */
  private mood = 0;
  private share = 1;
  private rule = 0;
  /** Simulation time of the frame before, -1 = none in this room. */
  private simT = -1;
  /** The ring of an eclipse: -1 its telegraph comes next (place, reach, seconds), > 0 that telegraph, 0 none. */
  private ringTele = 0;
  private ownAir = false;
  private ownWind = false;

  get object(): Object3D {
    return this.weather.mesh;
  }

  /** A new room is ready. A kit with a hazard handler is taken to draw its hazards and its weather unless it says more. */
  begin(layout: RoomLayout, env: EnvironmentInstance | null): void {
    this.clear();
    this.layout = layout;
    const own = env?.owns;
    const self = env?.handleHazard !== undefined;
    const h = own?.hazards ?? self;
    this.ownAir = own?.weather ?? self;
    this.ownWind = own?.wind ?? self;
    this.env = env;
    this.hazards.begin(layout, h === true ? ALL : h === false ? NOTHING : h);
    this.flow.begin(layout);
    this.weather.set(this.ownAir ? '' : layout.weather, true);
    for (const z of layout.hazards) if (z.dir !== undefined && z.r * 2 >= layout.w * 0.8) this.weather.turn(z.dir);
    this.mood = layout.darkness;
    this.share = own?.sight ?? 1;
    this.rule = layout.limitedSight ?? 0;
    const c = layout.tags.center;
    this.gloom.begin(sightOf(this.mood, this.share, this.rule), c?.x ?? layout.w / 2, c?.y ?? layout.h / 2, Math.hypot(layout.w, layout.h) / 2);
  }

  clear(): void {
    this.layout = null;
    this.env = null;
    this.simT = -1;
    this.hazards.list.length = 0;
    this.flow.look = null;
    this.flow.stop();
    this.bond.clear();
    this.standing.clear();
    this.omens.clear();
    this.weather.set('', true);
    this.ringTele = 0;
  }

  /** Returns true when a 'vfx' event is completely taken care of. */
  handleEvent(e: SimEvent): boolean {
    switch (e.t) {
      case 'hazard': {
        const h = this.hazards.handle(e);
        const id = h ? h.look.flow : '';
        if (id !== '') {
          this.flow.set(id, e.state === 'warn' ? 'warn' : e.state === 'on' ? 'run' : 'stop', e.dir, e.dur);
          this.turnAir(e.dir);
        }
        return false;
      }
      case 'env':
        this.change(e.change, e.dir, e.dur);
        return false;
      case 'telegraph':
        if (this.ringTele === -1 && e.shape.k === 'ring' && e.dur > 0) {
          this.ringTele = e.id;
          if (this.gloom.covers(e.shape.r)) this.gloom.aim(e.x, e.y, e.shape.r, e.dur);
          else this.gloom.open();
        }
        return false;
      case 'telegraphEnd':
        if (this.ringTele > 0 && this.ringTele === e.id) {
          this.ringTele = 0;
          this.gloom.open();
        }
        return false;
      case 'vfx': {
        const id = e.fx;
        const cue = flowCue(id);
        if (cue) {
          this.flow.set(cue.flow, cue.phase, e.dir, e.dur);
          this.turnAir(e.dir);
          return true;
        }
        const omen = omenElement(id);
        if (omen) {
          this.omens.add(omen, e);
          return true;
        }
        switch (STANDERS[id]) {
          case 'courtier':
            this.standing.courtier(e);
            return true;
          case 'echo':
            this.standing.echo(e);
            return true;
          case 'seal':
            this.standing.sealUp(e);
            return false;
          default:
            return false;
        }
      }
      default:
        return false;
    }
  }

  private turnAir(dir: number | undefined): void {
    if (dir === undefined) return;
    this.weather.turn(dir);
    this.env?.handleWind?.(dir);
  }

  private change(id: string, dir?: number, dur?: number): void {
    const pool = poolChange(id);
    if (pool) {
      this.hazards.resize(pool.id, pool.r);
      return;
    }
    const dark = darknessChange(id);
    if (dark >= 0) {
      this.mood = this.rule = dark;
      if (this.layout) this.layout.darkness = dark;
      this.gloom.room = sightOf(this.mood, this.share, this.rule);
      return;
    }
    const cue = flowCue(id);
    if (cue) {
      this.flow.set(cue.flow, cue.phase, dir, dur);
      this.turnAir(dir);
    }
    const sealed = SEALED[id];
    if (sealed !== undefined) this.standing.sealed = sealed;
    const bond = bondState(id);
    if (bond !== undefined) this.bond.set(bond);
    const sky = ECLIPSE[id];
    if (sky) {
      const closing = 'close' in sky;
      this.ringTele = closing ? -1 : 0;
      if (closing) this.gloom.close(sky.close);
      else this.gloom.hit();
    }
    if (STANDERS_LEAVE[id] === 'courtier') this.standing.dismissCourt();
    const asleep = TRAPS_ASLEEP[id];
    if (asleep !== undefined) this.hazards.asleep = asleep;
    const air = weatherChange(id);
    if (air !== undefined && !this.ownAir) this.weather.set(air);
  }

  /** `fx`, `fy` = middle of the picture. */
  update(dt: number, frame: FrameView, ctx: VisualContext, fx: number, fy: number): void {
    const l = this.layout;
    // the host shares its layout object with the simulation, which may change the sight without an event
    if (l && l.darkness !== this.mood) {
      this.mood = this.rule = l.darkness;
      this.gloom.room = sightOf(this.mood, this.share, this.rule);
    }
    const sdt = simAdvance(this.simT, frame.simTime, dt);
    this.simT = frame.simTime ?? -1;
    this.hazards.update(ctx, sdt, frame);
    this.flow.update(ctx, sdt, fx, fy, !this.ownWind);
    this.standing.update(ctx, frame);
    this.omens.update(ctx, sdt, frame);
    this.bond.update(ctx, frame, this.standing.activeEcho);
    this.gloom.update(dt, this.flow.gloom, inkShared.uGloom.value, inkShared.uGloomRing.value);
    const q = ctx.quality;
    this.weather.update(dt, fx, fy, q.weather ? Math.min(1.2, q.particles) * (ctx.reducedEffects ? 0.4 : 1) : 0);
  }

  dispose(): void {
    this.weather.dispose();
  }
}
