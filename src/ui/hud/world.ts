/**
 * World-anchored HUD: off-screen partner arrow, door choice labels and the manual-aim indicator. Positions come
 * from CameraControl.worldToScreen and are written as transforms (no layout), only when they moved ≥ 0.5 px.
 */
import { DB } from '@/data/registry';
import type { AimState } from '@/input/types';
import { screenToWorld } from '@/input/stick';
import type { CameraControl, FrameView, ViewEntity } from '@/render/api';
import type { ClassId } from '@/shared/ids';
import { EntKind, type MapNode, type RunState } from '@/sim/api';
import { h } from '../core/dom';
import { icon } from '../core/icon';
import { ROOM_ICONS, classColor, classGlyph, hintText, hintWarns, roomName } from './content';
import { ClassCell, PosCell, ShowCell, StyleVarCell, VarCell, domStats } from './patch';

const pt = { x: 0, y: 0 };
const pt2 = { x: 0, y: 0 };
const edge = { x: 0, y: 0, rot: 0 };

export function findEntity(frame: FrameView, id: number): ViewEntity | null {
  if (id === 0) return null;
  const ents = frame.ents;
  for (let i = 0; i < frame.count; i++) {
    const e = ents[i] as ViewEntity;
    if (e.id === id) return e;
  }
  return null;
}

/**
 * Project a world point. True = in view (`out` is its place), false = outside (`out` is the point on the inner
 * rectangle in its direction, `out.rot` the direction). `mx`/`my` = distance of that rectangle from the screen edge.
 */
export function edgePoint(camera: CameraControl, x: number, y: number, z: number, vw: number, vh: number, mx: number, my: number, out: { x: number; y: number; rot: number }): boolean {
  const front = camera.worldToScreen(x, y, z, out);
  if (front && out.x >= mx * 0.5 && out.x <= vw - mx * 0.5 && out.y >= my * 0.5 && out.y <= vh - my * 0.5) return true;
  const cx = vw / 2;
  const cy = vh / 2;
  let dx = out.x - cx;
  let dy = out.y - cy;
  if (!front) {
    dx = -dx;
    dy = -dy;
  }
  if (dx === 0 && dy === 0) dy = -1;
  const k = Math.min((cx - mx) / Math.max(1e-3, Math.abs(dx)), (cy - my) / Math.max(1e-3, Math.abs(dy)));
  out.x = cx + dx * k;
  out.y = cy + dy * k;
  out.rot = Math.atan2(dy, dx);
  return false;
}

/** Arrow at the screen edge pointing to the partner while they are outside the view. */
export class PartnerArrow {
  readonly el: HTMLElement;
  private readonly iconHost = h('div.rdh-parrow__icon');
  private readonly tip = h('div.rdh-parrow__tip');
  private readonly cShow: ShowCell;
  private readonly cPos: PosCell;
  private readonly cRot: VarCell;
  private readonly cDowned: ClassCell;
  private readonly cColor: StyleVarCell;
  private classId: ClassId | null | undefined = undefined;

  constructor() {
    this.el = h('div.rdh-parrow', { hidden: true, aria: { label: 'Richtung zum Partner' } }, this.tip, this.iconHost);
    this.cShow = new ShowCell(this.el);
    this.cPos = new PosCell(this.el);
    this.cRot = new VarCell(this.el, '--rot', 40);
    this.cDowned = new ClassCell(this.el, 'is-downed');
    this.cColor = new StyleVarCell(this.el, '--rdh-class');
  }

  setClass(classId: ClassId | null): void {
    if (classId === this.classId) return;
    this.classId = classId;
    this.iconHost.replaceChildren(icon(classGlyph(classId), 13));
    this.cColor.set(classColor(classId));
    domStats.writes++;
  }

  update(frame: FrameView | null, camera: CameraControl, vw: number, vh: number, downed: boolean, scale = 1): void {
    const partner = frame ? findEntity(frame, frame.partnerEnt) : null;
    if (!partner || vw <= 0) {
      this.cShow.set(false);
      return;
    }
    if (edgePoint(camera, partner.x, partner.y, 1, vw, vh, 64 * scale, 72 * scale, edge)) {
      this.cShow.set(false);
      return;
    }
    this.cShow.set(true);
    this.cPos.set(edge.x, edge.y);
    this.cRot.set(edge.rot);
    this.cDowned.set(downed);
  }
}

interface DoorView {
  el: HTMLElement;
  pos: PosCell;
  show: ShowCell;
  votes: [ClassCell, ClassCell];
  picked: ClassCell;
}

const MAX_DOORS = 4;
/** Anchor limits of a door label at HUD scale 1 (its card sits ~32 px above): clear of the frames, left and right. */
const DOOR_TOP = 130;
const DOOR_BOTTOM = 96;
const DOOR_SIDE = 80;
const exitDefs = new Map<number, boolean>();

function isExit(def: number): boolean {
  let v = exitDefs.get(def);
  if (v === undefined) {
    v = DB.interactables.byIndex(def)?.kind === 'exit';
    exitDefs.set(def, v);
  }
  return v;
}

/**
 * Labels for the open doors while RunState.phase === 'choice': room type icon, name, risk hint and both players'
 * votes. Anchoring convention: the i-th exit interactable (ascending entity id) leads to map.choices[i]. When the
 * frame holds fewer exits than choices the labels are docked in a row under the objective instead.
 */
export class DoorLabels {
  readonly el = h('div.rdh-doors', { hidden: true });
  private readonly cShow = new ShowCell(this.el);
  private readonly cDocked = new ClassCell(this.el, 'is-docked');
  private doors: DoorView[] = [];
  private key = '';
  private readonly ex: number[] = [0, 0, 0, 0];
  private readonly ey: number[] = [0, 0, 0, 0];
  private readonly eid: number[] = [0, 0, 0, 0];

  get count(): number {
    return this.cShow.visible ? this.doors.length : 0;
  }

  /** Slow path (RunState.rev changed). */
  setRun(run: RunState): void {
    const map = run.expedition?.map;
    const active = run.phase === 'choice' && !!map && map.choices.length > 0;
    this.cShow.set(active);
    if (!active || !map) return;
    const choices = map.choices;
    let key = '';
    for (let i = 0; i < choices.length && i < MAX_DOORS; i++) key += `${choices[i]},`;
    key += `${run.players[0]?.classId ?? ''}|${run.players[1]?.classId ?? ''}`;
    if (key !== this.key) {
      this.key = key;
      this.doors = [];
      this.el.replaceChildren();
      for (let i = 0; i < choices.length && i < MAX_DOORS; i++) {
        const node = map.nodes.find((n) => n.id === choices[i]);
        if (node) this.doors.push(this.build(node, run));
      }
      domStats.writes++;
    }
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i] as DoorView;
      d.votes[0].set(run.votes[0] === i);
      d.votes[1].set(run.votes[1] === i);
      d.picked.set(run.voteResult != null && run.voteResult.choice === i);
    }
  }

  private build(node: MapNode, run: RunState): DoorView {
    const hint = hintText(node.hint);
    const warns = hintWarns(node.hint);
    const pip = (p: number): HTMLElement => {
      const info = run.players[p];
      const el = h('i.rdh-door__vote', { style: { '--rdh-class': classColor(info?.classId) }, aria: { label: info ? `Stimme von ${info.name}` : 'Stimme' } });
      // alone there is nothing to compare
      if (!info || !run.players[1 - p]) el.hidden = true;
      return el;
    };
    const v0 = pip(0);
    const v1 = pip(1);
    const el = h(
      'div.rdh-door',
      { data: { room: node.type } },
      h(
        'div.rdh-door__card',
        h('div.rdh-door__icon', icon(ROOM_ICONS[node.type] ?? 'door', 15)),
        h('div.rdh-door__text', h('div.rdh-door__name', roomName(node.type)), hint ? h('div.rdh-door__hint', { class: warns ? 'is-warning' : undefined }, warns ? icon('warning', 11) : null, hint) : null),
        h('div.rdh-door__votes', v0, v1),
      ),
    );
    this.el.appendChild(el);
    return { el, pos: new PosCell(el), show: new ShowCell(el), votes: [new ClassCell(v0, 'is-on'), new ClassCell(v1, 'is-on')], picked: new ClassCell(el, 'is-picked') };
  }

  update(frame: FrameView | null, camera: CameraControl, vw: number, vh: number, scale = 1): void {
    if (!this.cShow.visible) return;
    const n = this.doors.length;
    let found = 0;
    if (frame) {
      const ents = frame.ents;
      for (let i = 0; i < frame.count && found < MAX_DOORS; i++) {
        const e = ents[i] as ViewEntity;
        if (e.kind !== EntKind.Interactable || !isExit(e.def)) continue;
        // insertion sort by entity id
        let j = found;
        while (j > 0 && (this.eid[j - 1] as number) > e.id) {
          this.eid[j] = this.eid[j - 1] as number;
          this.ex[j] = this.ex[j - 1] as number;
          this.ey[j] = this.ey[j - 1] as number;
          j--;
        }
        this.eid[j] = e.id;
        this.ex[j] = e.x;
        this.ey[j] = e.y;
        found++;
      }
    }
    const docked = found < n;
    this.cDocked.set(docked);
    if (docked) return; // CSS lays the labels out in a row
    for (let i = 0; i < n; i++) {
      const d = this.doors[i] as DoorView;
      const ok = camera.worldToScreen(this.ex[i] as number, this.ey[i] as number, 2.6, pt);
      d.show.set(ok);
      if (!ok) continue;
      // keep the label on screen (doors at the room edge are often half outside the view)
      // …and below the top HUD row (frames, objective, chips), above the action cluster
      const side = DOOR_SIDE * scale;
      const top = DOOR_TOP * scale;
      const bottom = vh - DOOR_BOTTOM * scale;
      const x = pt.x < side ? side : pt.x > vw - side ? vw - side : pt.x;
      const y = pt.y < top ? top : pt.y > bottom ? bottom : pt.y;
      d.pos.set(x, y);
    }
  }
}

/** Arrow (direction) or arrow + reticle (ground target) drawn from the player while a skill button is dragged. */
export class AimIndicator {
  readonly el: HTMLElement;
  private readonly cShow: ShowCell;
  private readonly cPos: PosCell;
  private readonly cLen: VarCell;
  private readonly cGround: ClassCell;

  constructor() {
    this.el = h('div.rdh-aim', { hidden: true }, h('div.rdh-aim__shaft'), h('div.rdh-aim__head'), h('div.rdh-aim__reticle'));
    this.cShow = new ShowCell(this.el);
    this.cPos = new PosCell(this.el);
    this.cLen = new VarCell(this.el, '--len', 1);
    this.cGround = new ClassCell(this.el, 'is-ground');
  }

  update(aim: AimState, frame: FrameView | null, camera: CameraControl, vw: number, vh: number): void {
    if (!aim.active) {
      this.cShow.set(false);
      return;
    }
    let px = vw / 2;
    let py = vh / 2;
    let len = aim.ground ? 40 + aim.power * 110 : 130;
    let rot = Math.atan2(aim.sy, aim.sx);
    const me = frame ? findEntity(frame, frame.localEnt) : null;
    if (me && camera.worldToScreen(me.x, me.y, 0.2, pt)) {
      px = pt.x;
      py = pt.y;
      screenToWorld(aim.sx, aim.sy, camera.yaw || 0, pt2);
      const reach = aim.ground ? aim.range * aim.power : Math.min(aim.range, 9);
      if (camera.worldToScreen(me.x + pt2.x * reach, me.y + pt2.y * reach, 0.2, pt2)) {
        const dx = pt2.x - px;
        const dy = pt2.y - py;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 6) {
          // a direction arrow only needs to show where, not how far: keep it on screen
          const cap = aim.ground ? d : Math.min(d, (vw < vh ? vw : vh) * 0.42);
          len = cap;
          rot = Math.atan2(dy, dx);
        } else if (aim.ground) {
          len = 0;
        }
      }
    }
    this.cShow.set(true);
    this.cGround.set(aim.ground);
    this.cPos.set(px, py, rot);
    this.cLen.set(Math.round(len));
  }
}
