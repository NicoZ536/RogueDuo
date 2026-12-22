/** Player state feedback: low-hp vignette, interact / revive prompt, downed overlay, pause note, reconnect overlay. */
import type { PlayerHud } from '@/sim/api';
import { button, spinner } from '../core/components';
import { h } from '../core/dom';
import { fmtClock } from '../core/format';
import { icon } from '../core/icon';
import { BarCell, ClassCell, IntCell, ShowCell, TextCell, VarCell, domStats } from './patch';

/** Screen-edge pulse: grows below 35 % hp, beats below 20 %, flashes on every hit taken. */
export class Vignette {
  readonly el = h('div.rdh-vignette');
  private readonly cLow = new VarCell(this.el, '--low', 20);
  private readonly cCritical = new ClassCell(this.el, 'is-critical');
  private readonly cDowned = new ClassCell(this.el, 'is-downed');
  private readonly cHitA = new ClassCell(this.el, 'is-hit-a');
  private readonly cHitB = new ClassCell(this.el, 'is-hit-b');
  private flip = false;
  private hitT = 0;

  /** Hook: the local player took a hit (amount relative to max hp scales nothing visually — one clear flash). */
  hit(): void {
    if (this.hitT > 0.12) return; // do not strobe on multi-hits
    this.hitT = 0.3;
    this.flip = !this.flip;
    this.cHitA.set(this.flip);
    this.cHitB.set(!this.flip);
  }

  update(dt: number, hud: PlayerHud): void {
    if (this.hitT > 0) this.hitT -= dt;
    const f = hud.maxHp > 0 ? hud.hp / hud.maxHp : 1;
    const downed = hud.downedT >= 0;
    this.cLow.set(downed ? 1 : f < 0.35 ? 1 - f / 0.35 : 0);
    this.cCritical.set(!downed && f < 0.2);
    this.cDowned.set(downed);
  }
}

/** Contextual prompt above the soul meter: what the interact button does right now, or the running revive. */
export class Prompt {
  readonly el: HTMLElement;
  private readonly iconHost = h('span.rdh-prompt__icon');
  private readonly textEl = h('span.rdh-prompt__text');
  private readonly hintEl = h('span.rdh-prompt__hint');
  private readonly fill = h('div.rdh-bar__fill');
  private readonly barEl = h('div.rdh-bar.rdh-bar--prompt', this.fill);
  private readonly cShow: ShowCell;
  private readonly cText: TextCell;
  private readonly cHint: TextCell;
  private readonly cHintShow: ShowCell;
  private readonly cBar: BarCell;
  private readonly cBarShow: ShowCell;
  private readonly cBlocked: ClassCell;
  private readonly cRevive: ClassCell;
  private iconKey = '';

  constructor() {
    this.el = h('div.rdh-prompt', { hidden: true }, this.iconHost, h('div.rdh-prompt__body', h('div.rdh-prompt__line', this.textEl, this.hintEl), this.barEl));
    this.cShow = new ShowCell(this.el);
    this.cText = new TextCell(this.textEl);
    this.cHint = new TextCell(this.hintEl);
    this.cHintShow = new ShowCell(this.hintEl);
    this.cBar = new BarCell(this.fill);
    this.cBarShow = new ShowCell(this.barEl);
    this.cBlocked = new ClassCell(this.el, 'is-blocked');
    this.cRevive = new ClassCell(this.el, 'is-revive');
  }

  private setIcon(id: string): void {
    if (id === this.iconKey) return;
    this.iconKey = id;
    this.iconHost.replaceChildren(icon(id, 14));
    domStats.writes++;
  }

  /** `keyHint` = desktop key name shown instead of "halten / tippen" wording for touch. */
  update(hud: PlayerHud, revive: boolean, keyboard: boolean): void {
    const it = hud.interact;
    const reviving = hud.downedT < 0 && hud.reviveProgress > 0;
    if (!it && !reviving) {
      this.cShow.set(false);
      return;
    }
    this.cShow.set(true);
    this.cRevive.set(revive || reviving);
    this.setIcon(revive || reviving ? 'revive:soul' : 'hand:gold');
    if (it) {
      const blocked = !!it.blocked;
      this.cBlocked.set(blocked);
      this.cText.set(it.prompt);
      const hold = it.hold > 0;
      this.cHintShow.set(true);
      if (blocked) this.cHint.set(it.blocked as string);
      else if (keyboard) this.cHint.set(hold ? 'F halten' : 'F');
      else this.cHint.set(hold ? 'Halten' : 'Tippen');
      const progress = hold ? it.progress : 0;
      this.cBarShow.set(hold);
      if (hold) this.cBar.set(progress);
    } else {
      this.cBlocked.set(false);
      this.cText.set('Wiederbelebung …');
      this.cHintShow.set(false);
      this.cBarShow.set(true);
      this.cBar.set(hud.reviveProgress);
    }
  }
}

export class DownedOverlay {
  readonly el: HTMLElement;
  private readonly timeEl = h('span.rdh-downed__time.rd-num');
  private readonly textEl = h('p.rdh-downed__text');
  private readonly reviveEl = h('div.rdh-downed__revive', { hidden: true });
  private readonly fill = h('div.rdh-bar__fill');
  private readonly cShow: ShowCell;
  private readonly cTime: IntCell;
  private readonly cRing: VarCell;
  private readonly cText: TextCell;
  private readonly cReviveShow: ShowCell;
  private readonly cRevive: BarCell;
  private readonly cUrgent: ClassCell;
  private max = 0;

  constructor() {
    this.reviveEl.append(h('span', 'Du wirst wiederbelebt …'), h('div.rdh-bar.rdh-bar--prompt', this.fill));
    this.el = h(
      'div.rdh-downed',
      { hidden: true, role: 'alert' },
      h('div.rdh-downed__ring', icon('heart_broken:blood', 22), this.timeEl),
      h('h2.rdh-downed__title', 'Kampfunfähig'),
      this.textEl,
      this.reviveEl,
    );
    this.cShow = new ShowCell(this.el);
    this.cTime = new IntCell(this.timeEl, fmtClock);
    this.cRing = new VarCell(this.el, '--t', 100);
    this.cText = new TextCell(this.textEl);
    this.cReviveShow = new ShowCell(this.reviveEl);
    this.cRevive = new BarCell(this.fill);
    this.cUrgent = new ClassCell(this.el, 'is-urgent');
  }

  get visible(): boolean {
    return this.cShow.visible;
  }

  update(hud: PlayerHud, solo: boolean, partnerDowned: boolean): void {
    const downed = hud.downedT >= 0;
    this.cShow.set(downed);
    if (!downed) {
      this.max = 0;
      return;
    }
    if (hud.downedT > this.max) this.max = hud.downedT;
    this.cTime.set(Math.ceil(hud.downedT));
    this.cRing.set(this.max > 0 ? hud.downedT / this.max : 0);
    this.cUrgent.set(hud.downedT < 8);
    if (hud.lastStand) this.cText.set('Letzter Atemzug: Besiege einen Gegner mit deinem Grundangriff, um wieder aufzustehen.');
    else if (solo) this.cText.set('Dein letzter Funke flackert – halte durch.');
    else if (partnerDowned) this.cText.set('Ihr seid beide gefallen. Die Finsternis schließt sich.');
    else if (hud.reviveTokens <= 0) this.cText.set('Kein Seelenfunke mehr übrig – nur ein Seelenakt kann dich noch retten.');
    else this.cText.set('Dein Partner kann dich wiederbeleben. Krieche zu ihm!');
    const reviving = hud.reviveProgress > 0;
    this.cReviveShow.set(reviving);
    if (reviving) this.cRevive.set(hud.reviveProgress);
  }
}

/**
 * Co-op: somebody has the pause menu open. The game only goes on when neither has, so whoever closes theirs first
 * has to know what the world is waiting for.
 */
export class PauseNote {
  readonly el = h('div.rdh-paused', { hidden: true, role: 'status' }, h('span.rdh-paused__title', 'Pausiert'), h('span.rdh-paused__text', 'Es geht weiter, sobald niemand mehr im Menü ist.'));
  private readonly cShow = new ShowCell(this.el);

  set(on: boolean): void {
    this.cShow.set(on);
  }
}

/** Why the game waits for the partner: link lost, or their app is in the background while the link is up. */
export type Absence = 'lost' | 'away' | null;

export interface ReconnectActions {
  /** Host only: continue without the partner. */
  continueAlone(): void;
  leave(): void;
  /** Sessions without a signaling service: repeat the QR exchange. */
  rejoinByCode?(): void;
  canRejoinByCode?(): boolean;
}

/**
 * 'Verbindung verloren – warte auf Partner …' with the remaining reconnect window, or the partner is away for a moment.
 * Blocks the HUD underneath.
 */
export class ReconnectOverlay {
  readonly el: HTMLElement;
  private readonly titleEl = h('h2.rdh-reconnect__title');
  private readonly textEl = h('p.rdh-reconnect__text');
  private readonly countEl = h('span.rd-num');
  private readonly countRow = h('div.rdh-reconnect__count', 'Noch ', this.countEl);
  private readonly stakeEl = h('p.rdh-reconnect__stake');
  private readonly aloneBtn: HTMLButtonElement;
  private readonly codeBtn: HTMLButtonElement;
  private readonly cShow: ShowCell;
  private readonly cCount: IntCell;
  private readonly cCountShow: ShowCell;
  private readonly cTitle: TextCell;
  private readonly cText: TextCell;
  private readonly cStake: ShowCell;
  private readonly cStakeText: TextCell;
  private readonly cAlone: ShowCell;
  private readonly cCode: ShowCell;
  private remaining = 0;
  private state: Absence = null;

  constructor(private readonly actions: ReconnectActions) {
    this.codeBtn = button({ label: 'Per QR neu verbinden', icon: 'qr', variant: 'primary', onClick: () => actions.rejoinByCode?.() });
    this.aloneBtn = button({ label: 'Allein fortsetzen', variant: 'primary', onClick: () => actions.continueAlone() });
    this.el = h(
      'div.rdh-reconnect',
      { hidden: true, role: 'alertdialog', aria: { label: 'Warten auf den Partner' } },
      h(
        'div.rd-panel.rd-panel--ornate.rdh-reconnect__box',
        h('div.rdh-reconnect__head', spinner(true), this.titleEl),
        this.textEl,
        this.stakeEl,
        this.countRow,
        h('div.rdh-reconnect__actions', button({ label: 'Sitzung verlassen', variant: 'ghost', onClick: () => actions.leave() }), this.aloneBtn, this.codeBtn),
      ),
    );
    this.cShow = new ShowCell(this.el);
    this.cCount = new IntCell(this.countEl, fmtClock);
    this.cCountShow = new ShowCell(this.countRow);
    this.cTitle = new TextCell(this.titleEl);
    this.cText = new TextCell(this.textEl);
    this.cStake = new ShowCell(this.stakeEl);
    this.cStakeText = new TextCell(this.stakeEl);
    this.cAlone = new ShowCell(this.aloneBtn);
    this.cCode = new ShowCell(this.codeBtn);
  }

  get visible(): boolean {
    return this.cShow.visible;
  }

  /** `windowSeconds` = how long a lost partner may still come back (0 = unknown, no countdown); `run` = an expedition is under way. */
  set(state: Absence, role: 'solo' | 'host' | 'client', windowSeconds: number, run = false): void {
    if (state === this.state) return;
    this.state = state;
    this.cShow.set(state !== null);
    if (state === null) return;
    const lost = state === 'lost';
    this.remaining = lost ? windowSeconds : 0;
    this.cCountShow.set(this.remaining > 0);
    this.cAlone.set(role === 'host');
    this.cTitle.set(lost ? 'Verbindung verloren' : 'Pausiert');
    const byCode = lost && this.actions.canRejoinByCode?.() === true;
    this.cCode.set(byCode);
    if (!lost) this.cText.set('Dein Partner hat die App verlassen. Es geht weiter, sobald er zurück ist.');
    else if (byCode) this.cText.set('Ihr seid ohne Internetdienst verbunden. Bleibt die Verbindung weg, zeigt euch noch einmal zwei Codes.');
    else this.cText.set(role === 'host' ? 'Warte auf Partner … Das Spiel ist pausiert, bis dein Partner zurück ist.' : 'Die Verbindung zum Host ist abgerissen. Wiederverbindung läuft\u00a0…');
    // the world lives on the host's device alone: a guest has to know what is at stake (docs/NETWORKING.md §4.1)
    this.cStake.set(role === 'client');
    if (role === 'client') this.cStakeText.set(run ? 'Kommt der Host nicht zurück, endet die Expedition. Beute, die du schon erhalten hast, behältst du.' : 'Kommt der Host nicht zurück, endet die Sitzung. Dein Fortschritt bleibt gespeichert.');
  }

  /** The players are exchanging codes: the net layer keeps the session open meanwhile. */
  extend(windowSeconds: number): void {
    this.remaining = Math.max(this.remaining, windowSeconds);
  }

  update(dt: number): void {
    if (!this.cShow.visible || this.remaining <= 0) return;
    this.remaining = Math.max(0, this.remaining - dt);
    this.cCount.set(Math.ceil(this.remaining));
  }
}
