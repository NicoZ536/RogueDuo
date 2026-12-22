/**
 * Marks at the edge of the screen for things the player should find: chests, secret walls and orbs of the room while
 * RunState.revealSecrets is set ("Beutegespür"), and the partner's pings. What is in view needs no mark, except a
 * secret wall (it looks like any other wall) and a ping.
 */
import { DB } from '@/data/registry';
import type { CameraControl, FrameView, ViewEntity } from '@/render/api';
import { EntFlag, EntKind, PickupKind } from '@/sim/api';
import { h } from '../core/dom';
import { icon } from '../core/icon';
import { AttrCell, ClassCell, PosCell, ShowCell, StyleVarCell, VarCell, domStats } from './patch';
import { edgePoint } from './world';

const SCAN_SECONDS = 0.25;
const MAX_FINDS = 6;
const PING_SECONDS = 3.5;
/** Marks closer together than this (px at scale 1) are drawn once. */
const CROWD_PX = 24;

const pt = { x: 0, y: 0, rot: 0 };

type FindKind = 'chest' | 'secret' | 'health' | 'soul' | 'ping';
const ICONS: Record<FindKind, string> = { chest: 'chest:gold', secret: 'eye:arcane', health: 'heart:blood', soul: 'essence:soul', ping: 'target' };
const LABELS: Record<FindKind, string> = { chest: 'Truhe', secret: 'Verborgener Durchgang', health: 'Heilkugel', soul: 'Seelenkugel', ping: 'Markierung' };

const finds = new Map<number, FindKind | null>();
function findKind(def: number): FindKind | null {
  let k = finds.get(def);
  if (k === undefined) {
    const kind = DB.interactables.byIndex(def)?.kind;
    k = kind === 'chest' ? 'chest' : kind === 'secret_wall' ? 'secret' : null;
    finds.set(def, k);
  }
  return k;
}

/** What `e` is for the talent, or null. */
export function revealed(e: ViewEntity, localEnt: number): FindKind | null {
  if (e.kind === EntKind.Interactable) {
    const k = findKind(e.def);
    // opened ones are done; the chest behind a closed secret wall is found through the wall
    if (k === null || (e.flags & EntFlag.Active) !== 0 || (k === 'chest' && (e.flags & EntFlag.Hidden) !== 0)) return null;
    return k;
  }
  if (e.kind !== EntKind.Pickup || (e.owner !== 0 && e.owner !== localEnt)) return null;
  return e.def === PickupKind.HealthOrb ? 'health' : e.def === PickupKind.SoulOrb ? 'soul' : null;
}

class Mark {
  private readonly iconHost = h('div.rdh-mark__icon');
  readonly el = h('div.rdh-mark', { hidden: true }, h('div.rdh-mark__tip'), this.iconHost);
  private readonly cShow = new ShowCell(this.el);
  private readonly cPos = new PosCell(this.el);
  private readonly cRot = new VarCell(this.el, '--rot', 40);
  private readonly cHere = new ClassCell(this.el, 'is-here');
  private readonly cKind = new AttrCell(this.el, 'data-kind');
  readonly cColor = new StyleVarCell(this.el, '--rdh-class');
  private kind: FindKind | null = null;
  sx = 0;
  sy = 0;

  setKind(k: FindKind): void {
    if (k === this.kind) return;
    this.kind = k;
    this.iconHost.replaceChildren(icon(ICONS[k], 13));
    this.el.setAttribute('aria-label', LABELS[k]);
    this.cKind.set(k);
    domStats.writes++;
  }
  hide(): void {
    this.cShow.set(false);
  }
  place(x: number, y: number, rot: number, here: boolean): void {
    this.sx = x;
    this.sy = y;
    this.cShow.set(true);
    this.cHere.set(here);
    this.cPos.set(x, y);
    if (!here) this.cRot.set(rot);
  }
}

export class EdgeMarks {
  readonly el = h('div.rdh-marks');
  private readonly marks: Mark[] = [];
  private readonly ping = new Mark();
  private readonly x = new Float64Array(MAX_FINDS);
  private readonly y = new Float64Array(MAX_FINDS);
  private readonly d = new Float64Array(MAX_FINDS);
  private readonly kind: FindKind[] = [];
  private n = 0;
  private acc = SCAN_SECONDS;
  private pingT = 0;
  private pingX = 0;
  private pingY = 0;

  constructor() {
    for (let i = 0; i < MAX_FINDS; i++) {
      const m = new Mark();
      this.marks.push(m);
      this.kind.push('chest');
      this.el.appendChild(m.el);
    }
    this.ping.setKind('ping');
    this.el.appendChild(this.ping.el);
  }

  /** Somebody pointed at a place. */
  point(x: number, y: number, color: string): void {
    this.pingX = x;
    this.pingY = y;
    this.pingT = PING_SECONDS;
    this.ping.cColor.set(color);
  }

  clear(): void {
    this.n = 0;
    this.pingT = 0;
    this.acc = SCAN_SECONDS;
  }

  private scan(frame: FrameView, me: ViewEntity): void {
    let n = 0;
    for (let i = 0; i < frame.count; i++) {
      const e = frame.ents[i] as ViewEntity;
      const k = revealed(e, frame.localEnt);
      if (k === null) continue;
      // chests and passages come before orbs, then the nearer one
      const dx = e.x - me.x;
      const dy = e.y - me.y;
      const d = dx * dx + dy * dy + (k === 'chest' || k === 'secret' ? 0 : 1e6);
      let j = n < MAX_FINDS ? n++ : MAX_FINDS;
      if (j === MAX_FINDS) {
        if ((this.d[MAX_FINDS - 1] as number) <= d) continue;
        j = MAX_FINDS - 1;
      }
      while (j > 0 && (this.d[j - 1] as number) > d) {
        this.d[j] = this.d[j - 1] as number;
        this.x[j] = this.x[j - 1] as number;
        this.y[j] = this.y[j - 1] as number;
        this.kind[j] = this.kind[j - 1] as FindKind;
        j--;
      }
      this.d[j] = d;
      this.x[j] = e.x;
      this.y[j] = e.y;
      this.kind[j] = k;
    }
    this.n = n;
  }

  update(dt: number, reveal: boolean, frame: FrameView | null, me: ViewEntity | null, camera: CameraControl, vw: number, vh: number, scale = 1): void {
    if (!reveal || !frame || !me) this.n = 0;
    else {
      this.acc += dt;
      if (this.acc >= SCAN_SECONDS) {
        this.acc = 0;
        this.scan(frame, me);
      }
    }
    const mx = 64 * scale;
    // clear of the lines at the top and of the soul meter with its label
    const my = 92 * scale;
    for (let i = 0; i < MAX_FINDS; i++) {
      const m = this.marks[i] as Mark;
      if (i >= this.n || vw <= 0) {
        m.hide();
        continue;
      }
      const k = this.kind[i] as FindKind;
      const here = edgePoint(camera, this.x[i] as number, this.y[i] as number, k === 'secret' ? 2 : 0.5, vw, vh, mx, my, pt);
      let show = !here || k === 'secret';
      for (let j = 0; j < i && show && !here; j++) {
        const o = this.marks[j] as Mark;
        if (!o.el.hidden && Math.abs(o.sx - pt.x) < CROWD_PX * scale && Math.abs(o.sy - pt.y) < CROWD_PX * scale) show = false;
      }
      if (!show) {
        m.hide();
        continue;
      }
      m.setKind(k);
      m.place(pt.x, pt.y, pt.rot, here);
    }
    if (this.pingT > 0 && vw > 0) {
      this.pingT -= dt;
      const here = edgePoint(camera, this.pingX, this.pingY, 1.6, vw, vh, mx, my, pt);
      this.ping.place(pt.x, pt.y, pt.rot, here);
    } else this.ping.hide();
  }
}
