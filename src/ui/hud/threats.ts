/**
 * What the whole room is about to do or doing right now (eclipse pulse, tilting gravity, sandstorm, sleeping traps,
 * rising water, current in the water, the bond turned against the two): one small chip with symbol, seconds and direction. The simulation announces a state with an 'env' event; seconds
 * and direction come with the events around it ('telegraph', 'vfx', 'hazard'), so an unknown time shows no number.
 */
import type { CameraControl, ViewEntity } from '@/render/api';
import { simAdvance } from '@/shared/math';
import type { RoomLayout, SimEvent } from '@/sim/api';
import { h } from '../core/dom';
import { icon } from '../core/icon';
import { ClassCell, IntCell, ShowCell, TextCell, VarCell, domStats } from './patch';

export type ThreatKind = 'eclipse' | 'gravity' | 'storm' | 'traps' | 'tide' | 'charge' | 'bond';
type Phase = 0 | 1 | 2 | 3;
const NONE = 0;
const WARN = 1;
const ON = 2;
/** The good time is over (traps awake again): said for a moment. */
const OVER = 3;

const KINDS: readonly ThreatKind[] = ['eclipse', 'gravity', 'storm', 'traps', 'tide', 'charge', 'bond'];
const INFO: Record<ThreatKind, { icon: string; warn: string; on: string; over: string }> = {
  eclipse: { icon: 'eclipse', warn: 'Finsternispuls', on: 'Finsternispuls', over: '' },
  gravity: { icon: 'spiral', warn: 'Schwerkraft kippt', on: 'Schwerkraft', over: '' },
  storm: { icon: 'wind', warn: 'Sandsturm', on: 'Sandsturm', over: '' },
  traps: { icon: 'trap', warn: 'Fallen', on: 'Fallen schlafen', over: 'Fallen wieder scharf' },
  tide: { icon: 'wave', warn: 'Wasser steigt', on: 'Hochwasser', over: '' },
  charge: { icon: 'bolt', warn: 'Blitz ins Wasser', on: 'Wasser unter Strom', over: '' },
  bond: { icon: 'link', warn: 'Seelenband', on: 'Seelenband', over: '' },
};
/** Water that is falling again: still high, but no longer a threat to run from. */
const EBB = 'Wasser fällt';
/** 'env' change → state, with its own words where a kind has several rules. */
const ENV: Record<string, [ThreatKind, Phase, string?]> = {
  eclipse_warn: ['eclipse', WARN],
  eclipse_strike: ['eclipse', NONE],
  ab_gravity_warn: ['gravity', WARN],
  ab_gravity_on: ['gravity', ON],
  ab_gravity_off: ['gravity', NONE],
  vw_storm_on: ['storm', ON],
  vw_storm_off: ['storm', NONE],
  vw_traps_off: ['traps', ON],
  vw_traps_on: ['traps', OVER],
  vr_flood_high: ['tide', ON],
  vr_flood_low: ['tide', NONE],
  gw_hochwasser: ['tide', ON],
  gw_niedrigwasser: ['tide', NONE],
  gw_abgelassen: ['tide', NONE],
  lk_flut: ['tide', ON],
  lk_knietief: ['tide', NONE],
  lk_abgelassen: ['tide', NONE],
  lk_vater: ['tide', NONE],
  lk_blitz_warn: ['charge', WARN],
  lk_blitz_an: ['charge', ON],
  lk_blitz_aus: ['charge', NONE],
  bond_far_warn: ['bond', WARN, 'Band strafft sich'],
  bond_far: ['bond', ON, 'Nah beieinander'],
  bond_near_warn: ['bond', WARN, 'Band verknotet sich'],
  bond_near: ['bond', ON, 'Abstand halten'],
  bond_knot: ['bond', WARN, 'Vertauschung'],
  soul_overfill: ['bond', WARN, 'Band entladen'],
  bond_crimson: ['bond', NONE],
  bond_normal: ['bond', NONE],
};
/** The fight is over: what it did to the room ends with it. */
const ALL_CLEAR: ReadonlySet<string> = new Set(['normal', 'seal_restored']);
/** Kinds whose warning gets its seconds (and direction) from the telegraph that follows it. */
const BY_TELEGRAPH: ReadonlySet<ThreatKind> = new Set<ThreatKind>(['eclipse', 'gravity']);
/** Effects that carry direction and duration of a state. */
const FX: Record<string, [ThreatKind, Phase]> = {
  ab_gravity_arrow: ['gravity', WARN],
  ab_gravity_pull: ['gravity', ON],
  wind_warn_sand: ['storm', WARN],
};
/** Room hazards (HazardDef id) that are such a state themselves. */
const HAZARDS: Record<string, ThreatKind> = { hz_sandstorm: 'storm', hz_eclipse_pulse: 'eclipse', hz_flood: 'tide' };

/** A warning whose time ran out waits this long for the strike, then it is taken down. */
const GRACE = 1.5;
/** A pulse strikes at the end of its warning; the small one of the death bell says nothing afterwards. */
const PULSE_GRACE = 0.3;
const OVER_SECONDS = 2.5;

interface State {
  phase: Phase;
  /** Remaining seconds; meaningless unless `timed`. */
  t: number;
  timed: boolean;
  dir: number;
  hasDir: boolean;
  /** Words of this state instead of those of its kind ('' = none). */
  text: string;
  /** Telegraph that belongs to the warning (its end cancels it). */
  tele: number;
}

const a = { x: 0, y: 0 };
const b = { x: 0, y: 0 };

export class ThreatChip {
  readonly el: HTMLElement;
  private readonly iconHost = h('span.rdh-threat__icon');
  private readonly textEl = h('span.rdh-threat__text');
  private readonly timeEl = h('span.rdh-threat__time.rd-num');
  private readonly arrowEl = h('i.rdh-threat__arrow', { hidden: true });
  private readonly cShow: ShowCell;
  private readonly cText = new TextCell(this.textEl);
  private readonly cTime = new IntCell(this.timeEl, (n) => `${n} s`);
  private readonly cTimeShow = new ShowCell(this.timeEl);
  private readonly cArrowShow = new ShowCell(this.arrowEl);
  private readonly cRot = new VarCell(this.arrowEl, '--rot', 20);
  private readonly cWarn: ClassCell;
  private readonly cCalm: ClassCell;
  private readonly states: State[] = KINDS.map(() => ({ phase: NONE, t: 0, timed: false, dir: 0, hasDir: false, tele: 0, text: '' }));
  /** Kind whose warning still waits for a telegraph with its duration (-1 = none). */
  private pending = -1;
  private shownIcon = -1;
  private live = 0;
  /** Simulation time of the frame before, -1 = none. */
  private simT = -1;

  constructor() {
    this.el = h('div.rdh-threat', { hidden: true, role: 'status' }, this.iconHost, this.textEl, this.timeEl, this.arrowEl);
    this.cShow = new ShowCell(this.el);
    this.cWarn = new ClassCell(this.el, 'is-warn');
    this.cCalm = new ClassCell(this.el, 'is-calm');
  }

  get visible(): boolean {
    return this.cShow.visible;
  }

  private set(kind: ThreatKind, phase: Phase, dur?: number, dir?: number, text = ''): void {
    const s = this.states[KINDS.indexOf(kind)] as State;
    if (text !== s.text) {
      // another rule of the same kind: its clock starts anew
      s.text = text;
      s.timed = false;
    }
    if (phase !== s.phase) {
      s.phase = phase;
      s.timed = false;
      s.t = 0;
      s.tele = 0;
      if (phase === WARN || phase === NONE || phase === OVER) s.hasDir = false;
      if (phase === OVER) s.t = OVER_SECONDS;
    }
    if (dur !== undefined && dur > 0) {
      s.t = dur;
      s.timed = true;
    }
    if (dir !== undefined) {
      s.dir = dir;
      s.hasDir = true;
    }
    this.count();
  }

  private count(): void {
    let n = 0;
    for (let i = 0; i < this.states.length; i++) if ((this.states[i] as State).phase !== NONE) n++;
    this.live = n;
  }

  handleEvent(e: SimEvent, layout: RoomLayout | null): void {
    switch (e.t) {
      case 'env': {
        if (ALL_CLEAR.has(e.change)) {
          this.clear();
          return;
        }
        const c = ENV[e.change];
        if (!c) return;
        this.set(c[0], c[1], e.dur, e.dir, c[2]);
        this.pending = c[1] === WARN && BY_TELEGRAPH.has(c[0]) ? KINDS.indexOf(c[0]) : -1;
        return;
      }
      case 'vfx': {
        const c = FX[e.fx];
        if (c) this.set(c[0], c[1], e.dur, e.dir);
        return;
      }
      case 'telegraph': {
        if (this.pending < 0) return;
        const s = this.states[this.pending] as State;
        this.pending = -1;
        if (s.phase !== WARN) return;
        s.tele = e.id;
        if (!s.timed && e.dur > 0) {
          s.t = e.dur;
          s.timed = true;
        }
        if (!s.hasDir && e.shape.k === 'rect') {
          s.dir = e.dir;
          s.hasDir = true;
        }
        return;
      }
      case 'telegraphEnd':
        // only a pulse is called off this way (its boss fell or changed phase)
        for (let i = 0; i < this.states.length; i++) {
          const s = this.states[i] as State;
          if (s.phase === WARN && s.tele === e.id && KINDS[i] === 'eclipse') this.set('eclipse', NONE);
        }
        return;
      case 'hazard': {
        if (!layout) return;
        const hz = layout.hazards;
        for (let i = 0; i < hz.length; i++) {
          const inst = hz[i] as (typeof hz)[number];
          if (inst.id !== e.id) continue;
          const kind = HAZARDS[inst.def];
          if (!kind) return;
          // a warning while the water is high: it falls
          if (kind === 'tide' && e.state === 'warn' && (this.states[KINDS.indexOf('tide')] as State).phase === ON) {
            this.set('tide', ON, e.dur, undefined, EBB);
            return;
          }
          // the pulse strikes at once: only its warning is a state
          const phase = e.state === 'warn' ? WARN : e.state === 'on' && kind !== 'eclipse' ? ON : NONE;
          this.set(kind, phase, phase === NONE ? undefined : e.dur, phase === NONE ? undefined : e.dir);
          return;
        }
        return;
      }
      case 'room':
      case 'toHub':
        this.clear();
        return;
      default:
        return;
    }
  }

  clear(): void {
    this.pending = -1;
    for (let i = 0; i < KINDS.length; i++) this.set(KINDS[i] as ThreatKind, NONE);
  }

  /** A room somebody enters late: what lasts in it (RoomLayout.holds, HazardInst.state) counts as if it had just begun. */
  enter(layout: RoomLayout): void {
    this.clear();
    for (const h of layout.holds ?? []) if (ENV[h.change]?.[1] !== OVER) this.handleEvent({ t: 'env', change: h.change, dir: h.dir }, layout);
    for (const h of layout.hazards) if (h.state !== undefined) this.handleEvent({ t: 'hazard', id: h.id, state: h.state, dir: h.stateDir }, layout);
  }

  /** `frameDt` = 0 while the game is paused; `simTime` = FrameView.simTime: the seconds of the chip are seconds of the world. */
  update(frameDt: number, me: ViewEntity | null, camera: CameraControl, simTime?: number): void {
    const dt = simAdvance(this.simT, simTime, frameDt);
    this.simT = simTime ?? -1;
    if (this.live === 0) {
      this.cShow.set(false);
      return;
    }
    let best = -1;
    let rank = 0;
    for (let i = 0; i < this.states.length; i++) {
      const s = this.states[i] as State;
      if (s.phase === NONE) continue;
      if (s.timed || s.phase === OVER) {
        s.t -= dt;
        if (s.t < (s.phase === OVER ? 0 : KINDS[i] === 'eclipse' ? -PULSE_GRACE : -GRACE)) {
          s.phase = NONE;
          this.count();
          continue;
        }
      }
      const kind = KINDS[i] as ThreatKind;
      // the water of a whole phase of a fight gives way to whatever has a clock
      const r = s.phase === WARN ? 3 : kind === 'traps' ? 1 : kind === 'tide' && !s.timed ? 1.5 : 2;
      if (r > rank) {
        rank = r;
        best = i;
      }
    }
    this.cShow.set(best >= 0);
    if (best < 0) return;
    const s = this.states[best] as State;
    const info = INFO[KINDS[best] as ThreatKind];
    if (best !== this.shownIcon) {
      this.shownIcon = best;
      this.iconHost.replaceChildren(icon(info.icon, 14));
      domStats.writes++;
    }
    this.cText.set(s.text !== '' ? s.text : s.phase === WARN ? info.warn : s.phase === OVER ? info.over : info.on);
    this.cWarn.set(s.phase === WARN);
    this.cCalm.set((KINDS[best] === 'traps' || s.text === EBB) && s.phase === ON);
    const time = s.timed && s.t > 0;
    this.cTimeShow.set(time);
    if (time) this.cTime.set(Math.ceil(s.t));
    // the arrow shows the direction on the screen, not in the world
    let arrow = false;
    if (s.hasDir && me && camera.worldToScreen(me.x, me.y, 0, a) && camera.worldToScreen(me.x + Math.cos(s.dir) * 2, me.y + Math.sin(s.dir) * 2, 0, b)) {
      arrow = true;
      this.cRot.set(Math.atan2(b.y - a.y, b.x - a.x));
    }
    this.cArrowShow.set(arrow);
  }
}
