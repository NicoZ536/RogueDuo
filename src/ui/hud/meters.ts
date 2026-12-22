/** Shared soul-energy meter (the eclipse) and the boss bar. */
import type { BossBar as BossBarState, PlayerHud, RunState } from '@/sim/api';
import { h } from '../core/dom';
import { icon } from '../core/icon';
import { BarCell, ClassCell, IntCell, ShowCell, TextCell, VarCell, domStats } from './patch';

/** Seconds in which the second soul act still counts as resonance (GAME_DESIGN §3). */
export const RESONANCE_WINDOW = 2;
/** Seconds 'Seelenakt bereit' is spelled out; afterwards the breathing corona says it. */
const READY_LABEL_SECONDS = 4;

/**
 * Soul energy as a small solar eclipse at the bottom edge: a dark moon, and a corona that closes clockwise with
 * the shared energy. Affordable soul act = the corona breathes; partner triggered = a closing cyan ring for the
 * 2 s window. The number only appears while it matters (energy collected).
 */
export class SoulMeter {
  readonly el: HTMLElement;
  private readonly valueEl = h('span.rdh-soul__value.rd-num');
  private readonly labelEl = h('div.rdh-soul__label');
  private readonly labelText = h('span');
  private readonly labelTime = h('span.rd-num', { hidden: true });
  /** The soul act is taken away: a seal closes over the moon. */
  private readonly sealEl = h('div.rdh-soul__seal', { hidden: true }, icon('lock', 14));
  private readonly cFill: VarCell;
  private readonly cValue: IntCell;
  private readonly cReady: ClassCell;
  private readonly cEmpty: ClassCell;
  private readonly cFull: ClassCell;
  private readonly cResonance: ClassCell;
  private readonly cLabel: TextCell;
  private readonly cLabelShow: ShowCell;
  private readonly cLocked: ClassCell;
  private readonly cSeal = new ShowCell(this.sealEl);
  private readonly cLockTime = new IntCell(this.labelTime, (n) => `${n} s`);
  private readonly cLockTimeShow = new ShowCell(this.labelTime);
  private resonanceT = 0;
  private readyT = 0;
  private wasReady = false;

  constructor() {
    this.el = h(
      'div.rdh-soul',
      { role: 'img', aria: { label: 'Seelenenergie' } },
      h('div.rdh-soul__glow'),
      h('div.rdh-soul__corona'),
      h('div.rdh-soul__disc'),
      this.valueEl,
      this.sealEl,
      h('div.rdh-soul__window'),
      this.labelEl,
    );
    this.labelEl.append(this.labelText, this.labelTime);
    this.cFill = new VarCell(this.el, '--soul', 100);
    this.cValue = new IntCell(this.valueEl, String);
    this.cReady = new ClassCell(this.el, 'is-ready');
    this.cEmpty = new ClassCell(this.el, 'is-empty');
    this.cFull = new ClassCell(this.el, 'is-full');
    this.cResonance = new ClassCell(this.el, 'is-resonance');
    this.cLabel = new TextCell(this.labelText);
    this.cLocked = new ClassCell(this.el, 'is-locked');
    this.cLabelShow = new ShowCell(this.labelEl);
  }

  /** The partner triggered a soul act: show the resonance window. */
  openResonance(): void {
    this.resonanceT = RESONANCE_WINDOW;
    // restart the CSS animation
    this.el.classList.remove('is-resonance');
    this.cResonance.set(false);
    domStats.writes++;
  }

  closeResonance(): void {
    this.resonanceT = 0;
  }

  update(dt: number, energy: number, max: number, hud: PlayerHud): void {
    const m = max > 0 ? max : 100;
    const f = energy / m;
    this.cFill.set(f < 0 ? 0 : f > 1 ? 1 : f);
    this.cValue.set(Math.floor(energy));
    this.cEmpty.set(energy < 1);
    this.cFull.set(f >= 0.999);
    const resonance = this.resonanceT > 0;
    if (resonance) this.resonanceT -= dt;
    this.cResonance.set(resonance);
    const lock = hud.soulActLock ?? 0;
    const locked = lock > 0;
    this.cLocked.set(locked);
    this.cSeal.set(locked);
    this.cLockTimeShow.set(locked);
    const ready = hud.soulActUsable && hud.downedT < 0 && !locked;
    this.cReady.set(ready);
    if (ready && !this.wasReady) this.readyT = READY_LABEL_SECONDS;
    else if (this.readyT > 0) this.readyT -= dt;
    this.wasReady = ready;
    this.cLabelShow.set((ready && this.readyT > 0) || resonance || locked);
    if (locked) {
      this.cLabel.set('Seelenakt gesperrt');
      this.cLockTime.set(Math.ceil(lock));
    } else if (resonance) this.cLabel.set('Resonanz – jetzt auslösen!');
    else if (ready) this.cLabel.set('Seelenakt bereit');
  }
}

/** Seconds the subtitle / phase name stay next to the boss bar after a change. */
const BOSS_TEXT_SECONDS = 6;
/** Length of the defenceless window when the event with the exact time did not arrive (sim: STAGGER_TIME). */
const OPEN_SECONDS = 1.5;

export class BossBar {
  readonly el: HTMLElement;
  private readonly nameEl = h('span.rdh-boss__name');
  private readonly titleEl = h('span.rdh-boss__title');
  private readonly fill = h('div.rdh-bar__fill');
  private readonly lag = h('div.rdh-bar__lag');
  private readonly pipsEl = h('div.rdh-boss__pips');
  private readonly phaseEl = h('span.rdh-boss__phase');
  private readonly foot = h('div.rdh-boss__foot', this.titleEl, this.phaseEl);
  /** Stagger bar: notched and hanging below the health; while the boss is defenceless it is bright and runs empty. */
  private readonly staggerFill = h('div.rdh-bar__fill');
  private readonly staggerEl = h('div.rdh-bar.rdh-bar--stagger', { hidden: true, aria: { label: 'Taumel' } }, this.staggerFill);
  private readonly openEl = h('div.rdh-boss__open', { hidden: true }, icon('stun', 13), 'Wehrlos');
  private readonly specialEl = h('div.rdh-boss__special', { hidden: true });
  private readonly specialLabel = h('span.rdh-boss__speciallabel');
  private readonly specialFill = h('div.rdh-bar__fill');

  private readonly cShow: ShowCell;
  private readonly cName: TextCell;
  private readonly cTitle: TextCell;
  private readonly cPhase: TextCell;
  private readonly cFill: BarCell;
  private readonly cLag: BarCell;
  private readonly cSpecialShow: ShowCell;
  private readonly cSpecial: BarCell;
  private readonly cSpecialLabel: TextCell;
  private readonly cEnrage: ClassCell;
  private pips: ClassCell[][] = [];
  private pipCount = -1;
  private phase = -1;
  private lastHp = 1;
  private name = '';
  /** The first phase shows the boss's title, later ones the phase name. */
  private textT = 0;
  private readonly cFoot: ClassCell;
  private readonly cIntro: ClassCell;
  private readonly cStaggerShow = new ShowCell(this.staggerEl);
  private readonly cStagger = new BarCell(this.staggerFill);
  private readonly cOpenShow = new ShowCell(this.openEl);
  private readonly cOpen: ClassCell;
  private isOpen = false;
  private openT = 0;
  private openDur = OPEN_SECONDS;

  constructor() {
    this.el = h(
      'div.rdh-boss',
      { hidden: true },
      h('div.rdh-boss__head', this.nameEl, this.pipsEl),
      h('div.rdh-boss__bars', h('div.rdh-bar.rdh-bar--boss', this.lag, this.fill), this.staggerEl),
      this.foot,
      this.openEl,
      this.specialEl,
    );
    this.specialEl.append(this.specialLabel, h('div.rdh-bar.rdh-bar--special', this.specialFill));
    this.cShow = new ShowCell(this.el);
    this.cOpen = new ClassCell(this.el, 'is-open');
    this.cName = new TextCell(this.nameEl);
    this.cTitle = new TextCell(this.titleEl);
    this.cPhase = new TextCell(this.phaseEl);
    this.cFill = new BarCell(this.fill);
    this.cLag = new BarCell(this.lag);
    this.cSpecialShow = new ShowCell(this.specialEl);
    this.cSpecial = new BarCell(this.specialFill);
    this.cSpecialLabel = new TextCell(this.specialLabel);
    this.cEnrage = new ClassCell(this.el, 'is-final');
    this.cFoot = new ClassCell(this.foot, 'is-faded');
    this.cIntro = new ClassCell(this.foot, 'is-intro');
  }

  get visible(): boolean {
    return this.cShow.visible;
  }

  /** Slow path (RunState.rev changed). */
  setBoss(b: BossBarState | null): void {
    this.cShow.set(b !== null);
    if (!b) {
      this.lastHp = 1;
      this.name = '';
      this.setOpen(false);
      return;
    }
    if (b.name !== this.name) {
      this.name = b.name;
      this.textT = BOSS_TEXT_SECONDS;
    }
    this.cName.set(b.name);
    this.cTitle.set(b.title);
    this.cPhase.set(b.phaseName);
    if (b.phaseCount !== this.pipCount) {
      this.pipCount = b.phaseCount;
      this.phase = -1;
      this.pips = [];
      this.pipsEl.replaceChildren();
      for (let i = 0; i < b.phaseCount; i++) {
        const pip = h('i.rdh-boss__pip');
        this.pipsEl.appendChild(pip);
        this.pips.push([new ClassCell(pip, 'is-done'), new ClassCell(pip, 'is-now')]);
      }
      domStats.writes++;
    }
    this.cIntro.set(b.phase <= 0);
    if (b.phase !== this.phase) {
      this.phase = b.phase;
      this.textT = BOSS_TEXT_SECONDS;
      for (let i = 0; i < this.pips.length; i++) {
        const cells = this.pips[i] as ClassCell[];
        (cells[0] as ClassCell).set(i < b.phase);
        (cells[1] as ClassCell).set(i === b.phase);
      }
    }
    this.cEnrage.set(b.phaseCount > 1 && b.phase >= b.phaseCount - 1);
    const special = b.special >= 0;
    this.cSpecialShow.set(special);
    if (special) this.cSpecialLabel.set(b.specialLabel ?? 'Schild');
  }

  /** The boss's stagger bar broke: exact length of the defenceless window. */
  broke(ent: number, dur: number | undefined, run: RunState): void {
    if (!run.boss || run.boss.ent !== ent) return;
    this.openDur = dur !== undefined && dur > 0 ? dur : OPEN_SECONDS;
    if (this.isOpen) this.openT = this.openDur;
  }

  private setOpen(on: boolean): void {
    if (on && !this.isOpen) this.openT = this.openDur;
    this.isOpen = on;
    this.cOpen.set(on);
    this.cOpenShow.set(on);
  }

  /** Fast path: hp fraction from the frame (-1 = unknown → keep the last value). */
  update(dt: number, run: RunState, bossHp: number): void {
    const b = run.boss;
    if (!b) return;
    if (this.textT > 0) this.textT -= dt;
    this.cFoot.set(this.textT <= 0);
    if (bossHp >= 0) this.lastHp = bossHp;
    this.cFill.set(this.lastHp);
    this.cLag.set(this.lastHp);
    if (b.special >= 0) this.cSpecial.set(b.special);
    const open = b.open === true;
    if (open !== this.isOpen) this.setOpen(open);
    if (open) this.openT -= dt;
    this.cStaggerShow.set(b.stagger !== undefined);
    if (b.stagger !== undefined) this.cStagger.set(open ? this.openT / this.openDur : b.stagger);
  }
}
