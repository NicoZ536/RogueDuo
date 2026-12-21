/**
 * Action bar: decorates the touch buttons of the input system with ability icons, cooldown sweeps + seconds,
 * charge pips, the ultimate charge ring, potion count and the interact progress ring.
 *
 * Cheap by construction: state classes are compare-and-patch every frame; the cooldown sweep (a CSS custom
 * property feeding a conic-gradient) and the seconds are refreshed at most 20 times per second.
 */
import type { ControlId, InputSystem } from '@/input/types';
import { Slot, type PlayerHud, type SlotHud } from '@/sim/api';
import { h } from '../core/dom';
import { icon } from '../core/icon';
import { abilityIcon, abilityName } from './content';
import { ClassCell, IntCell, ShowCell, VarCell, domStats } from './patch';

const CD_INTERVAL = 0.05; // 20 Hz

class ActView {
  readonly el = h('div.rdh-act');
  private readonly iconHost = h('div.rdh-act__icon');
  private readonly sweep = h('div.rdh-act__cd');
  private readonly numEl = h('span.rdh-act__num.rd-num', { hidden: true });
  private readonly pipsEl = h('div.rdh-act__pips', { hidden: true });
  private readonly countEl = h('span.rdh-act__count.rd-num', { hidden: true });
  readonly ring = h('div.rdh-act__ring');

  private readonly cCd: VarCell;
  private readonly cNum: IntCell;
  private readonly cNumShow: ShowCell;
  private readonly cOnCd: ClassCell;
  private readonly cUnusable: ClassCell;
  private readonly cActive: ClassCell;
  private readonly cFlashA: ClassCell;
  private readonly cFlashB: ClassCell;
  readonly cRing: VarCell;
  readonly cRingOn: ClassCell;
  readonly cGlow: ClassCell;
  private readonly cCountShow: ShowCell;
  private readonly cCount: IntCell;
  private readonly cPipsShow: ShowCell;
  private pips: ClassCell[] = [];
  private iconKey: string | null = null;
  private wasOnCd = false;
  private flip = false;
  /** Largest cooldown seen since the last ready state (for sources that report no total: potion, soul act). */
  private seenMax = 0;

  constructor(
    readonly host: HTMLElement,
    readonly control: HTMLElement | null,
  ) {
    this.el.append(this.iconHost, this.sweep, this.ring, this.numEl, this.pipsEl, this.countEl);
    host.appendChild(this.el);
    this.cCd = new VarCell(this.el, '--cd', 100);
    this.cNum = new IntCell(this.numEl, String);
    this.cNumShow = new ShowCell(this.numEl);
    this.cOnCd = new ClassCell(this.el, 'is-cd');
    this.cUnusable = new ClassCell(this.el, 'is-unusable');
    this.cActive = new ClassCell(this.el, 'is-active');
    this.cFlashA = new ClassCell(this.el, 'is-ready-a');
    this.cFlashB = new ClassCell(this.el, 'is-ready-b');
    this.cRing = new VarCell(this.el, '--ring', 100);
    this.cRingOn = new ClassCell(this.el, 'has-ring');
    this.cGlow = new ClassCell(this.el, 'is-glow');
    this.cCountShow = new ShowCell(this.countEl);
    this.cCount = new IntCell(this.countEl, String);
    this.cPipsShow = new ShowCell(this.pipsEl);
  }

  setIcon(id: string, label?: string): void {
    if (id === this.iconKey) return;
    this.iconKey = id;
    this.iconHost.replaceChildren(icon(id, 32));
    if (label && this.control) this.control.setAttribute('aria-label', label);
    domStats.writes++;
  }

  /** Every frame: cheap state classes. */
  setState(usable: boolean, active: boolean, onCd: boolean): void {
    this.cOnCd.set(onCd);
    this.cUnusable.set(!usable && !onCd);
    this.cActive.set(active);
    if (this.wasOnCd && !onCd) {
      // cooldown finished: restart the "ready" shine by alternating between two identical animations
      this.flip = !this.flip;
      this.cFlashA.set(this.flip);
      this.cFlashB.set(!this.flip);
    }
    this.wasOnCd = onCd;
  }

  /** ≤ 20 Hz: sweep fraction and seconds. `max` <= 0 = unknown total (tracked from the largest value seen). */
  setCooldown(cd: number, max: number, showSeconds = true): void {
    if (cd <= 0) {
      this.seenMax = 0;
      this.cCd.set(0);
      this.cNumShow.set(false);
      return;
    }
    if (cd > this.seenMax) this.seenMax = cd;
    const total = max > 0 ? max : this.seenMax;
    this.cCd.set(total > 0 ? Math.min(1, cd / total) : 1);
    // while charges are left the button stays readable: sweep only, no number over the icon
    const num = showSeconds && cd >= 0.5;
    this.cNumShow.set(num);
    if (num) this.cNum.set(Math.ceil(cd));
  }

  setCharges(charges: number, max: number): void {
    const show = max > 1;
    this.cPipsShow.set(show);
    if (!show) return;
    if (this.pips.length !== max) {
      this.pips = [];
      this.pipsEl.replaceChildren();
      for (let i = 0; i < max; i++) {
        const pip = h('i');
        this.pipsEl.appendChild(pip);
        this.pips.push(new ClassCell(pip, 'is-on'));
      }
      domStats.writes++;
    }
    for (let i = 0; i < this.pips.length; i++) (this.pips[i] as ClassCell).set(i < charges);
  }

  setCount(n: number, show: boolean): void {
    this.cCountShow.set(show);
    if (show) this.cCount.set(n);
  }
}

const SLOT_CONTROLS: [ControlId, number][] = [
  ['attack', Slot.Basic],
  ['skill1', Slot.Skill1],
  ['skill2', Slot.Skill2],
  ['skill3', Slot.Skill3],
  ['dash', Slot.Dash],
  ['ultimate', Slot.Ultimate],
];

export interface InteractView {
  prompt: string | null;
  hold: number;
  progress: number;
  blocked: boolean;
  revive: boolean;
}

export class ActionBar {
  private readonly slots: { view: ActView; slot: number }[] = [];
  private readonly potion: ActView | null;
  private readonly soul: ActView | null;
  private readonly interact: ActView | null;
  private acc = CD_INTERVAL;

  constructor(input: InputSystem) {
    const make = (id: ControlId): ActView | null => {
      const face = input.face(id);
      return face ? new ActView(face, input.control(id)) : null;
    };
    for (const [id, slot] of SLOT_CONTROLS) {
      const view = make(id);
      if (view) this.slots.push({ view, slot });
    }
    this.potion = make('potion');
    this.soul = make('soul');
    this.interact = make('interact');
    this.potion?.setIcon('potion:blood', 'Trank');
    this.soul?.setIcon('eclipse:soul', 'Seelenakt');
    this.interact?.setIcon('hand:gold', 'Interagieren');
  }

  update(dt: number, hud: PlayerHud, interact: InteractView): void {
    this.acc += dt;
    const tick = this.acc >= CD_INTERVAL;
    if (tick) this.acc = 0;

    const slots = hud.slots;
    for (let i = 0; i < this.slots.length; i++) {
      const entry = this.slots[i] as { view: ActView; slot: number };
      const s = slots[entry.slot] as SlotHud | undefined;
      if (!s) continue;
      const v = entry.view;
      if (s.ability !== '') v.setIcon(abilityIcon(s.ability, entry.slot), abilityName(s.ability));
      // with charges left the button stays usable while the next charge recharges
      const recharging = s.cd > 0;
      const onCd = recharging && !(s.maxCharges > 1 && s.charges > 0);
      v.setState(s.usable, s.active, onCd);
      v.setCharges(s.charges, s.maxCharges);
      if (entry.slot === Slot.Ultimate) {
        v.cRingOn.set(true);
        v.cRing.set(hud.ultCharge);
        v.cGlow.set(hud.ultCharge >= 1 && s.usable);
      }
      if (tick) v.setCooldown(s.cd, s.cdMax, onCd);
    }

    const potion = this.potion;
    if (potion) {
      const has = hud.potions > 0;
      potion.setState(has, false, hud.potionCd > 0 && has);
      potion.setCount(hud.potions, hud.potionsMax > 0);
      if (tick) potion.setCooldown(has ? hud.potionCd : 0, 0);
    }
    const soul = this.soul;
    if (soul) {
      soul.setState(hud.soulActUsable, false, hud.soulActCd > 0);
      soul.cGlow.set(hud.soulActUsable);
      if (tick) soul.setCooldown(hud.soulActCd, 0);
    }
    const it = this.interact;
    if (it && interact.prompt !== null) {
      it.setIcon(interact.revive ? 'revive:soul' : 'hand:gold', interact.prompt);
      it.setState(!interact.blocked, interact.progress > 0, false);
      const ring = interact.hold > 0;
      it.cRingOn.set(ring);
      if (ring) it.cRing.set(interact.progress);
    }
  }
}
