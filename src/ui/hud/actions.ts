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
/** Seconds a button stays at full opacity after its cooldown ended. */
const FRESH_SECONDS = 0.9;
/** Seconds an ability name stays next to its button the first time the ability is ready. */
export const LABEL_SECONDS = 3.2;

/** Seconds a button stays at full opacity after an enemy gave its ability back. */
const BACK_SECONDS = 1.6;
const SHAKE_SECONDS = 0.45;

/** Remembers what was already explained (settings.gameplay.hints, entries `ability:<id>` and `lesson:<id>`). */
export interface TipStore {
  seen(key: string): boolean;
  mark(key: string): void;
  /** Setting "Tipps" (missing = on). */
  enabled?(): boolean;
}

class ActView {
  readonly el = h('div.rdh-act');
  private readonly iconHost = h('div.rdh-act__icon');
  private readonly sweep = h('div.rdh-act__cd');
  /** Taken away by an enemy: hatching that closes, and a stroke through the icon. */
  private readonly lockEl = h('div.rdh-act__lock', { hidden: true }, h('i.rdh-act__strike'));
  private readonly numEl = h('span.rdh-act__num.rd-num', { hidden: true });
  private readonly pipsEl = h('div.rdh-act__pips', { hidden: true });
  private readonly countEl = h('span.rdh-act__count.rd-num', { hidden: true });
  readonly ring = h('div.rdh-act__ring');
  private readonly labelEl = h('span.rdh-act__label', { hidden: true });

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
  private readonly cGlow: ClassCell;
  private readonly cLit: ClassCell;
  private readonly cFresh: ClassCell;
  private readonly cLabelShow: ShowCell;
  private readonly cLocked: ClassCell;
  private readonly cLockShow: ShowCell;
  private readonly cLock: VarCell;
  private readonly cBackA: ClassCell;
  private readonly cBackB: ClassCell;
  private readonly cShake: ClassCell;
  private wasLocked = false;
  private lockMax = 0;
  private shakeT = 0;
  private freshT = 0;
  private glowing = false;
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
    this.el.append(this.iconHost, this.sweep, this.lockEl, this.ring, this.numEl, this.pipsEl, this.countEl, this.labelEl);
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
    this.cLit = new ClassCell(control ?? host, 'is-lit');
    this.cFresh = new ClassCell(control ?? host, 'is-fresh');
    this.cLabelShow = new ShowCell(this.labelEl);
    this.cCountShow = new ShowCell(this.countEl);
    this.cCount = new IntCell(this.countEl, String);
    this.cPipsShow = new ShowCell(this.pipsEl);
    this.cLocked = new ClassCell(this.el, 'is-locked');
    this.cLockShow = new ShowCell(this.lockEl);
    this.cLock = new VarCell(this.lockEl, '--lock', 100);
    this.cBackA = new ClassCell(this.el, 'is-back-a');
    this.cBackB = new ClassCell(this.el, 'is-back-b');
    this.cShake = new ClassCell(this.el, 'is-shaking');
  }

  setIcon(id: string, label?: string): void {
    if (id === this.iconKey) return;
    this.iconKey = id;
    this.iconHost.replaceChildren(icon(id, 32));
    if (label && this.control) this.control.setAttribute('aria-label', label);
    domStats.writes++;
  }

  /** Every frame: cheap state classes. `locked` (taken away by an enemy) wins over the cooldown. */
  setState(usable: boolean, active: boolean, cooling: boolean, locked = false): void {
    const onCd = cooling && !locked;
    this.cOnCd.set(onCd);
    this.cUnusable.set(!usable && !onCd && !locked);
    this.cActive.set(active);
    this.cLocked.set(locked);
    this.cLockShow.set(locked);
    if (this.wasLocked && !locked) {
      this.lockMax = 0;
      this.flip = !this.flip;
      this.cFlashA.set(false);
      this.cFlashB.set(false);
      this.cBackA.set(this.flip);
      this.cBackB.set(!this.flip);
      this.freshT = BACK_SECONDS;
    } else if (this.wasOnCd && !onCd && !locked) {
      this.cBackA.set(false);
      this.cBackB.set(false);
      // cooldown finished: restart the "ready" shine by alternating between two identical animations
      this.flip = !this.flip;
      this.cFlashA.set(this.flip);
      this.cFlashB.set(!this.flip);
      this.freshT = FRESH_SECONDS;
    }
    this.wasOnCd = onCd;
    this.wasLocked = locked;
  }

  /** An enemy just took this ability away. */
  shake(): void {
    this.shakeT = SHAKE_SECONDS;
  }

  /** Every frame: the short full-opacity moment after a cooldown; a locked button stays visible, too. */
  tick(dt: number): void {
    if (this.freshT > 0) this.freshT -= dt;
    if (this.shakeT > 0) this.shakeT -= dt;
    this.cShake.set(this.shakeT > 0);
    this.cFresh.set(this.freshT > 0 || this.wasLocked);
  }

  /** Ultimate charged / soul act affordable: the button asks for attention. */
  setGlow(on: boolean): void {
    this.glowing = on;
    this.cGlow.set(on);
    this.cLit.set(on || this.cLabelShow.visible);
  }

  /** Name next to the button ('' hides it). */
  setLabel(text: string): void {
    if (text !== '') this.labelEl.textContent = text;
    this.cLabelShow.set(text !== '');
    this.cLit.set(this.glowing || text !== '');
    domStats.writes++;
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

  /** ≤ 20 Hz: remaining seconds of a lock (its length is the longest value seen). */
  setLock(left: number): void {
    if (left > this.lockMax) this.lockMax = left;
    this.seenMax = 0;
    this.cLock.set(this.lockMax > 0 ? left / this.lockMax : 1);
    this.cNumShow.set(true);
    this.cNum.set(Math.ceil(left));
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
  /** Ability-name introduction: one label at a time, only while `labelsOn` (GameScreen: no coach mark, no overlay). */
  labelsOn = false;
  private labelT = 0;
  private labelView: ActView | null = null;
  /** Per slot entry: ability whose name was already handled (avoids building keys every frame). */
  private readonly named: string[] = [];

  constructor(
    input: InputSystem,
    private readonly tips: TipStore | null = null,
  ) {
    const make = (id: ControlId): ActView | null => {
      const face = input.face(id);
      return face ? new ActView(face, input.control(id)) : null;
    };
    for (const [id, slot] of SLOT_CONTROLS) {
      const view = make(id);
      if (view) {
        this.slots.push({ view, slot });
        this.named.push('');
      }
    }
    this.potion = make('potion');
    this.soul = make('soul');
    this.interact = make('interact');
    this.potion?.setIcon('potion:#ff8389', 'Trank'); // the blood red of the panels sinks into the dark disc
    this.soul?.setIcon('eclipse:soul', 'Seelenakt');
    this.interact?.setIcon('hand:gold', 'Interagieren');
  }

  /** True while an ability name is shown (coach marks wait). */
  get labelling(): boolean {
    return this.labelT > 0;
  }

  /** An enemy took an ability slot or the soul act (`slot` undefined) away. */
  denied(slot: number | undefined): void {
    if (slot === undefined) this.soul?.shake();
    else for (let i = 0; i < this.slots.length; i++) if (this.slots[i]!.slot === slot) this.slots[i]!.view.shake();
  }

  /** Tips were reset: names may be introduced again. */
  forgetLabels(): void {
    for (let i = 0; i < this.named.length; i++) this.named[i] = '';
  }

  /** Introduce ability names once: the first time a skill is ready, its name shows next to the button. */
  private updateLabels(dt: number, hud: PlayerHud): void {
    if (this.labelT > 0) {
      this.labelT = this.labelsOn ? this.labelT - dt : 0;
      if (this.labelT <= 0) {
        this.labelView?.setLabel('');
        this.labelView = null;
      }
      return;
    }
    const tips = this.tips;
    if (!tips || !this.labelsOn || hud.downedT >= 0) return;
    for (let i = 0; i < this.slots.length; i++) {
      const entry = this.slots[i] as { view: ActView; slot: number };
      if (entry.slot === Slot.Basic || entry.slot === Slot.Dash) continue;
      const s = hud.slots[entry.slot] as SlotHud | undefined;
      if (!s || s.ability === '' || !s.usable || s.cd > 0 || s.ability === this.named[i]) continue;
      this.named[i] = s.ability;
      const key = `ability:${s.ability}`;
      if (tips.seen(key)) continue;
      tips.mark(key);
      this.labelView = entry.view;
      this.labelT = LABEL_SECONDS;
      entry.view.setLabel(abilityName(s.ability));
      return;
    }
  }

  update(dt: number, hud: PlayerHud, interact: InteractView): void {
    this.updateLabels(dt, hud);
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
      const lock = s.locked ?? 0;
      v.setState(s.usable, s.active, onCd, lock > 0);
      v.tick(dt);
      v.setCharges(s.charges, s.maxCharges);
      if (entry.slot === Slot.Ultimate) {
        v.cRingOn.set(true);
        v.cRing.set(hud.ultCharge);
        v.setGlow(hud.ultCharge >= 1 && s.usable);
      }
      if (tick) {
        if (lock > 0) v.setLock(lock);
        else v.setCooldown(s.cd, s.cdMax, onCd);
      }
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
      const lock = hud.soulActLock ?? 0;
      soul.setState(hud.soulActUsable, false, hud.soulActCd > 0, lock > 0);
      soul.tick(dt);
      soul.setGlow(hud.soulActUsable);
      if (tick) {
        if (lock > 0) soul.setLock(lock);
        else soul.setCooldown(hud.soulActCd, 0);
      }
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
