/** Player frame (top left) and partner frame: hp + shield, class resource, level, buffs, potions, sparks. */
import type { ClassId } from '@/shared/ids';
import type { BuffHud, PlayerHud } from '@/sim/api';
import { h } from '../core/dom';
import { fmtClock } from '../core/format';
import { icon } from '../core/icon';
import { classColor, classGlyph, resourceInfo } from './content';
import { BarCell, ClassCell, IntCell, ShowCell, StyleVarCell, TextCell, domStats } from './patch';

export const MAX_BUFFS = 8;

function buffTime(n: number): string {
  return n >= 60 ? `${Math.floor(n / 60)}m` : String(n);
}

class BuffChip {
  readonly el = h('div.rdh-buff', { hidden: true });
  private readonly iconHost = h('div.rdh-buff__icon');
  private readonly stacksEl = h('span.rdh-buff__stacks.rd-num', { hidden: true });
  private readonly timeEl = h('span.rdh-buff__time.rd-num');
  private readonly show = new ShowCell(this.el);
  private readonly debuff = new ClassCell(this.el, 'is-debuff');
  private readonly full = new ClassCell(this.el, 'is-full');
  private readonly stacksShow = new ShowCell(this.stacksEl);
  private readonly stacks = new IntCell(this.stacksEl, String);
  private readonly time = new IntCell(this.timeEl, buffTime);
  private readonly timeShow = new ShowCell(this.timeEl);
  private readonly expiring = new ClassCell(this.el, 'is-expiring');
  private key = '';

  constructor() {
    this.el.append(this.iconHost, this.stacksEl, this.timeEl);
  }

  set(b: BuffHud | null): void {
    if (!b) {
      this.show.set(false);
      return;
    }
    this.show.set(true);
    if (b.id !== this.key) {
      this.key = b.id;
      this.iconHost.replaceChildren(icon(b.icon || 'rune1', 14));
      this.el.setAttribute('aria-label', b.name);
      domStats.writes++;
    }
    this.debuff.set(b.debuff);
    this.full.set(b.full === true);
    this.stacksShow.set(b.stacks > 1);
    if (b.stacks > 1) this.stacks.set(b.stacks);
    const timed = b.t >= 0;
    this.timeShow.set(timed);
    if (timed) this.time.set(Math.ceil(b.t));
    this.expiring.set(timed && b.t < 3);
  }
}

export class PlayerFrame {
  readonly el: HTMLElement;
  private readonly crestIcon = h('div.rdh-crest__icon');
  private readonly levelEl = h('span.rdh-crest__level.rd-num');
  private readonly hpFill = h('div.rdh-bar__fill');
  private readonly hpLag = h('div.rdh-bar__lag');
  private readonly shieldFill = h('div.rdh-bar__shield');
  /** Everything right of the notch cannot be healed (PlayerHud.healCap). */
  private readonly capEl = h('div.rdh-bar__cap', { hidden: true });
  private readonly hpCur = h('span');
  private readonly hpMax = h('span');
  private readonly resFill = h('div.rdh-bar__fill');
  private readonly potionEl = h('span.rdh-stat', { aria: { label: 'Tränke' } });
  private readonly potionNum = h('span.rd-num');
  private readonly sparkEl = h('span.rdh-stat.rdh-stat--soul', { aria: { label: 'Seelenfunken' } });
  private readonly sparkNum = h('span.rd-num');
  private readonly buffRow = h('div.rdh-buffs');

  private readonly cHp: BarCell;
  private readonly cLag: BarCell;
  private readonly cShield: BarCell;
  private readonly cRes: BarCell;
  private readonly cHpCur: IntCell;
  private readonly cHpMax: IntCell;
  private readonly cLevel: IntCell;
  private readonly cPotions: IntCell;
  private readonly cSparks: IntCell;
  private readonly cLow: ClassCell;
  private readonly cShielded: ClassCell;
  private readonly cCapShow = new ShowCell(this.capEl);
  private readonly cCap = new StyleVarCell(this.capEl, '--cap');
  private readonly cResShow: ShowCell;
  private readonly cPotionShow: ShowCell;
  private readonly cSparkShow: ShowCell;
  private readonly cNoPotion: ClassCell;
  private readonly cColor: StyleVarCell;
  private readonly cResColor: StyleVarCell;
  private readonly buffs: BuffChip[] = [];
  private classId: ClassId | null | undefined = undefined;

  constructor() {
    const hp = h('div.rdh-bar.rdh-bar--hp', this.hpLag, this.hpFill, this.shieldFill, this.capEl);
    const res = h('div.rdh-bar.rdh-bar--res', this.resFill);
    this.potionEl.append(icon('potion:blood', 12), this.potionNum);
    this.sparkEl.append(icon('revive:soul', 12), this.sparkNum);
    for (let i = 0; i < MAX_BUFFS; i++) {
      const chip = new BuffChip();
      this.buffs.push(chip);
      this.buffRow.appendChild(chip.el);
    }
    this.el = h(
      'div.rdh-frame.rdh-frame--self',
      h('div.rdh-crest', this.crestIcon, this.levelEl),
      h('div.rdh-frame__body', h('div.rdh-frame__row', hp, h('div.rdh-bar__text.rd-num', this.hpCur, h('i', '/'), this.hpMax)), h('div.rdh-frame__row', res, this.potionEl, this.sparkEl), this.buffRow),
    );
    this.cHp = new BarCell(this.hpFill);
    this.cLag = new BarCell(this.hpLag);
    this.cShield = new BarCell(this.shieldFill);
    this.cRes = new BarCell(this.resFill);
    this.cHpCur = new IntCell(this.hpCur);
    this.cHpMax = new IntCell(this.hpMax);
    this.cLevel = new IntCell(this.levelEl, String);
    this.cPotions = new IntCell(this.potionNum, String);
    this.cSparks = new IntCell(this.sparkNum, String);
    this.cLow = new ClassCell(this.el, 'is-low');
    this.cShielded = new ClassCell(this.el, 'is-shielded');
    this.cResShow = new ShowCell(res);
    this.cPotionShow = new ShowCell(this.potionEl);
    this.cSparkShow = new ShowCell(this.sparkEl);
    this.cNoPotion = new ClassCell(this.potionEl, 'is-empty');
    this.cColor = new StyleVarCell(this.el, '--rdh-class');
    this.cResColor = new StyleVarCell(this.el, '--rdh-res');
  }

  /** Slow path: class / level changed (called when RunState.rev changes). */
  setIdentity(classId: ClassId | null, level: number): void {
    if (classId !== this.classId) {
      this.classId = classId;
      this.crestIcon.replaceChildren(icon(classGlyph(classId), 17));
      this.cColor.set(classColor(classId));
      this.cResColor.set(resourceInfo(classId).color);
      domStats.writes++;
    }
    this.cLevel.set(level);
  }

  /** `potionStat`: show the potion count here (only needed while the potion button is hidden). */
  update(hud: PlayerHud, potionStat = false): void {
    const max = hud.maxHp > 0 ? hud.maxHp : 1;
    const f = hud.hp / max;
    this.cHp.set(f);
    this.cLag.set(f); // the CSS transition makes this bar trail behind as a damage ghost
    this.cShield.set(hud.shield > 0 ? Math.min(1, hud.shield / max) : 0);
    this.cShielded.set(hud.shield > 0);
    const capped = hud.healCap !== undefined && hud.healCap < 1;
    this.cCapShow.set(capped);
    if (capped) this.cCap.set(`${Math.round((hud.healCap as number) * 100)}%`);
    this.cHpCur.set(Math.max(0, Math.ceil(hud.hp + hud.shield)));
    this.cHpMax.set(Math.round(max));
    this.cLow.set(hud.downedT < 0 && f < 0.3);
    const hasRes = hud.resourceMax > 0;
    this.cResShow.set(hasRes);
    if (hasRes) this.cRes.set(hud.resource / hud.resourceMax);
    const hasPotion = potionStat && hud.potionsMax > 0;
    this.cPotionShow.set(hasPotion);
    if (hasPotion) {
      this.cPotions.set(hud.potions);
      this.cNoPotion.set(hud.potions <= 0);
    }
    this.cSparkShow.set(hud.reviveTokens > 0);
    if (hud.reviveTokens > 0) this.cSparks.set(hud.reviveTokens);
    const buffs = hud.buffs;
    const n = buffs.length < MAX_BUFFS ? buffs.length : MAX_BUFFS;
    for (let i = 0; i < MAX_BUFFS; i++) (this.buffs[i] as BuffChip).set(i < n ? (buffs[i] as BuffHud) : null);
  }
}

export type PartnerHud = Pick<PlayerHud, 'hp' | 'maxHp' | 'shield' | 'downedT' | 'reviveProgress' | 'ultCharge'>;

export class PartnerFrame {
  readonly el: HTMLElement;
  private readonly crestIcon = h('div.rdh-crest__icon');
  private readonly nameEl = h('span.rdh-partner__name.rd-ellipsis');
  private readonly dot = h('i.rdh-partner__dot');
  private readonly hpFill = h('div.rdh-bar__fill');
  private readonly shieldFill = h('div.rdh-bar__shield');
  private readonly downEl = h('div.rdh-partner__down', { hidden: true });
  private readonly downTime = h('span.rd-num');
  private readonly reviveFill = h('div.rdh-bar__fill');
  private readonly ultEl = h('i.rdh-partner__ult', { aria: { label: 'Ultimative Fähigkeit bereit' } });

  private readonly cShow: ShowCell;
  private readonly cHp: BarCell;
  private readonly cShield: BarCell;
  private readonly cDowned: ClassCell;
  private readonly cDownShow: ShowCell;
  private readonly cDownTime: IntCell;
  private readonly cRevive: BarCell;
  private readonly cReviving: ClassCell;
  private readonly cName: TextCell;
  private readonly cOffline: ClassCell;
  private readonly cUlt: ClassCell;
  private readonly cLow: ClassCell;
  private readonly cColor: StyleVarCell;
  private readonly cQuality: ClassCell[] = [];
  private classId: ClassId | null | undefined = undefined;
  private quality = -2;

  constructor() {
    const hp = h('div.rdh-bar.rdh-bar--hp.rdh-bar--sm', this.hpFill, this.shieldFill);
    const revive = h('div.rdh-bar.rdh-bar--revive', this.reviveFill);
    this.downEl.append(icon('heart_broken:blood', 12), h('span', 'Am Boden'), this.downTime, revive);
    this.el = h(
      'div.rdh-frame.rdh-frame--partner',
      { hidden: true },
      h('div.rdh-crest.rdh-crest--sm', this.crestIcon),
      h('div.rdh-frame__body', h('div.rdh-partner__head', this.dot, this.nameEl, this.ultEl), hp, this.downEl),
    );
    this.cShow = new ShowCell(this.el);
    this.cHp = new BarCell(this.hpFill);
    this.cShield = new BarCell(this.shieldFill);
    this.cDowned = new ClassCell(this.el, 'is-downed');
    this.cDownShow = new ShowCell(this.downEl);
    this.cDownTime = new IntCell(this.downTime, fmtClock);
    this.cRevive = new BarCell(this.reviveFill);
    this.cReviving = new ClassCell(this.el, 'is-reviving');
    this.cName = new TextCell(this.nameEl);
    this.cOffline = new ClassCell(this.el, 'is-offline');
    this.cUlt = new ClassCell(this.ultEl, 'is-on');
    this.cLow = new ClassCell(this.el, 'is-low');
    this.cColor = new StyleVarCell(this.el, '--rdh-class');
    for (const cls of ['is-q0', 'is-q1', 'is-q2', 'is-q3', 'is-q4']) this.cQuality.push(new ClassCell(this.dot, cls));
  }

  /** Slow path (RunState.rev changed). `info` null hides the frame (solo). */
  setIdentity(info: { name: string; classId: ClassId; connected: boolean } | null): void {
    this.cShow.set(info !== null);
    if (!info) return;
    this.cName.set(info.name);
    this.cOffline.set(!info.connected);
    if (info.classId !== this.classId) {
      this.classId = info.classId;
      this.crestIcon.replaceChildren(icon(classGlyph(info.classId), 13));
      this.cColor.set(classColor(info.classId));
      domStats.writes++;
    }
  }

  /** Link quality 0..4 (-1 = unknown / host-local). */
  setQuality(q: number): void {
    if (q === this.quality) return;
    this.quality = q;
    for (let i = 0; i < 5; i++) (this.cQuality[i] as ClassCell).set(i === q);
  }

  update(p: PartnerHud | null): void {
    if (!p || !this.cShow.visible) return;
    const max = p.maxHp > 0 ? p.maxHp : 1;
    const downed = p.downedT >= 0;
    this.cHp.set(downed ? 0 : p.hp / max);
    this.cShield.set(p.shield > 0 ? Math.min(1, p.shield / max) : 0);
    this.cDowned.set(downed);
    this.cDownShow.set(downed);
    if (downed) {
      this.cDownTime.set(Math.ceil(p.downedT));
      this.cRevive.set(p.reviveProgress);
      this.cReviving.set(p.reviveProgress > 0);
    }
    this.cLow.set(!downed && p.hp / max < 0.3);
    this.cUlt.set(p.ultCharge >= 1);
  }
}
