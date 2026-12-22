/**
 * Calling out to the partner: a small row of signs (opened from the quick buttons, co-op only) and the sign above
 * the figure of whoever sent one. "Hierher" and "Ziel" also mark a place in the world (`ping`).
 */
import type { InputDevice, PickTarget } from '@/input';
import type { CameraControl, FrameView, ViewEntity } from '@/render/api';
import { EntFlag, EntKind, type PlayerCommand } from '@/sim/api';
import { h } from '../core/dom';
import { icon } from '../core/icon';
import { ClassCell, PosCell, ShowCell, StyleVarCell, domStats } from './patch';
import { edgePoint } from './world';

export interface EmoteDef {
  /** `{ c: 'emote', id }`. Never renumber: both devices look the sign up by this number. */
  id: number;
  text: string;
  icon: string;
  ping?: 'self' | 'enemy';
}

export const EMOTES: readonly EmoteDef[] = [
  { id: 0, text: 'Hierher', icon: 'users', ping: 'self' },
  { id: 1, text: 'Ziel', icon: 'target', ping: 'enemy' },
  { id: 2, text: 'Hilfe', icon: 'heal' },
  { id: 3, text: 'Achtung', icon: 'warning' },
  { id: 4, text: 'Warte', icon: 'hourglass' },
  { id: 5, text: 'Danke', icon: 'heart' },
];

export const EMOTE_SECONDS = 2.2;
/** The row closes by itself, and calls cannot be fired like a drum roll. */
const MENU_SECONDS = 5;
const COOLDOWN = 0.8;
const PING_RANGE = 16;

/** The enemy the player most likely means: bosses and elites first, then the nearest. */
export function pingTarget(frame: FrameView, me: ViewEntity): ViewEntity | null {
  let best: ViewEntity | null = null;
  let score = PING_RANGE * PING_RANGE;
  for (let i = 0; i < frame.count; i++) {
    const e = frame.ents[i] as ViewEntity;
    if (e.kind !== EntKind.Enemy || (e.flags & (EntFlag.Dead | EntFlag.Hidden | EntFlag.Burrowed)) !== 0) continue;
    const dx = e.x - me.x;
    const dy = e.y - me.y;
    const d = dx * dx + dy * dy;
    if (d > PING_RANGE * PING_RANGE) continue;
    const s = (e.flags & (EntFlag.Boss | EntFlag.Miniboss | EntFlag.Elite)) !== 0 ? d - 1e4 : d;
    if (s < score) {
      score = s;
      best = e;
    }
  }
  return best;
}

export class EmoteMenu implements PickTarget {
  readonly el = h('div.rdh-emotes', { hidden: true, role: 'menu', aria: { label: 'Zurufen' } });
  private readonly cKeys = new ClassCell(this.el, 'is-keys');
  private readonly marks: ClassCell[] = [];
  /** Sign the gamepad points at (-1 = none: touch and keyboard pick directly). */
  private at = -1;
  private readonly cShow = new ShowCell(this.el);
  private t = 0;
  private cd = 0;

  /** `onOpen` = opened / closed: number keys and D-pad belong to the row while it is up (InputSystem.setPicker). */
  constructor(
    private readonly send: (e: EmoteDef) => void,
    private readonly onOpen?: (open: boolean) => void,
  ) {
    for (const e of EMOTES) {
      const b = h('button.rdh-emotes__btn', { type: 'button', role: 'menuitem', data: { emote: String(e.id) } }, icon(e.icon, 18), h('span', e.text), h('kbd.rdh-emotes__key', { aria: { hidden: true } }, String(e.id + 1)));
      this.marks.push(new ClassCell(b, 'is-focus'));
      b.addEventListener('click', () => this.choose(e));
      this.el.appendChild(b);
    }
  }

  get open(): boolean {
    return this.cShow.visible;
  }

  /** `device` decides how the row is operated: digits on a keyboard, a marked sign on a gamepad. */
  toggle(device: InputDevice = 'touch'): void {
    if (this.open) return this.close();
    this.t = MENU_SECONDS;
    this.cKeys.set(device === 'keyboard');
    this.focus(device === 'gamepad' ? 0 : -1);
    this.cShow.set(true);
    this.onOpen?.(true);
  }

  close(): void {
    this.t = 0;
    if (!this.open) return;
    this.cShow.set(false);
    this.onOpen?.(false);
  }

  pick(index: number): void {
    const e = EMOTES[index];
    if (e) this.choose(e);
  }

  move(step: 1 | -1): void {
    this.t = MENU_SECONDS;
    this.focus(this.at < 0 ? 0 : (this.at + step + EMOTES.length) % EMOTES.length);
  }

  confirm(): void {
    if (this.at < 0) this.focus(0);
    else this.pick(this.at);
  }

  cancel(): void {
    this.close();
  }

  private focus(index: number): void {
    this.at = index;
    for (let i = 0; i < this.marks.length; i++) (this.marks[i] as ClassCell).set(i === index);
  }

  private choose(e: EmoteDef): void {
    if (this.cd <= 0) {
      this.cd = COOLDOWN;
      this.send(e);
    }
    this.close();
  }

  update(dt: number, available: boolean): void {
    if (this.cd > 0) this.cd -= dt;
    if (this.t > 0) this.t -= dt;
    if (this.open && (this.t <= 0 || !available)) this.close();
  }
}

/** Commands one sign sends. */
export function emoteCommands(e: EmoteDef, frame: FrameView | null, me: ViewEntity | null, send: (c: PlayerCommand) => void): void {
  send({ c: 'emote', id: e.id });
  if (!e.ping || !frame || !me) return;
  const at = e.ping === 'self' ? me : pingTarget(frame, me);
  if (at) send({ c: 'ping', x: at.x, y: at.y });
}

interface SignView {
  el: HTMLElement;
  icon: HTMLElement;
  text: HTMLElement;
  show: ShowCell;
  pos: PosCell;
  color: StyleVarCell;
  away: ClassCell;
  t: number;
}
const pt = { x: 0, y: 0, rot: 0 };

export class EmoteSigns {
  readonly el = h('div.rdh-signs');
  private readonly signs: SignView[] = [];

  constructor() {
    for (let i = 0; i < 2; i++) {
      const iconHost = h('span.rdh-sign__icon');
      const text = h('span.rdh-sign__text');
      const el = h('div.rdh-sign', { hidden: true, role: 'status' }, h('div.rdh-sign__card', iconHost, text));
      this.signs.push({ el, icon: iconHost, text, show: new ShowCell(el), pos: new PosCell(el), color: new StyleVarCell(el, '--rdh-class'), away: new ClassCell(el, 'is-away'), t: 0 });
      this.el.appendChild(el);
    }
  }

  show(player: number, id: number, color: string): void {
    const s = this.signs[player];
    const e = EMOTES.find((x) => x.id === id);
    if (!s || !e) return;
    s.icon.replaceChildren(icon(e.icon, 15));
    s.text.textContent = e.text;
    s.color.set(color);
    s.t = EMOTE_SECONDS;
    domStats.writes++;
  }

  /** `ents` = entity of each player index in the current frame. */
  update(dt: number, p0: ViewEntity | null, p1: ViewEntity | null, camera: CameraControl, vw: number, vh: number, scale = 1): void {
    for (let i = 0; i < 2; i++) {
      const s = this.signs[i] as SignView;
      if (s.t > 0) s.t -= dt;
      const ent = i === 0 ? p0 : p1;
      if (s.t <= 0 || !ent || vw <= 0) {
        s.show.set(false);
        continue;
      }
      const here = edgePoint(camera, ent.x, ent.y, 2.7, vw, vh, 110 * scale, 100 * scale, pt);
      s.show.set(true);
      s.away.set(!here);
      s.pos.set(pt.x, pt.y);
    }
  }
}
