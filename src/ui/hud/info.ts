/** Top-centre objective block, run chips (timer / shards / keys), challenge timer and the connection indicator. */
import type { LinkStats } from '@/net/api';
import type { RoomType } from '@/shared/ids';
import type { RunState } from '@/sim/api';
import { h } from '../core/dom';
import { fmtClock } from '../core/format';
import { icon } from '../core/icon';
import { ROOM_ICONS, roomName } from './content';
import { AttrCell, BarCell, ClassCell, IntCell, ShowCell, TextCell, domStats } from './patch';

const SCENE_NAMES: Record<string, string> = { hub: 'Die Letzte Zuflucht', training: 'Trainingshalle', benchmark: 'Leistungstest' };

/** Seconds the room title / objective stay after they changed; then the top of the picture is free again. */
export const INFO_SECONDS = 5;

export class TopInfo {
  readonly el: HTMLElement;
  private readonly badgeIcon = h('span.rdh-room__icon');
  private readonly badgeName = h('span.rdh-room__name');
  private readonly badgeIndex = h('span.rdh-room__index.rd-num');
  private readonly objectiveEl = h('div.rdh-objective');
  private readonly waveEl = h('span.rdh-wave', { hidden: true });
  private readonly waveCur = h('span.rd-num');
  private readonly waveMax = h('span.rd-num');
  private readonly leftEl = h('span.rdh-left', { hidden: true });
  private readonly leftNum = h('span.rd-num');
  private readonly challengeEl = h('div.rdh-challenge', { hidden: true });
  private readonly chText = h('span.rdh-challenge__text');
  private readonly chTime = h('span.rdh-challenge__time.rd-num');
  private readonly chFill = h('div.rdh-bar__fill');
  private readonly chCount = h('span.rdh-challenge__count.rd-num');

  private readonly cBadgeShow: ShowCell;
  private readonly cBadgeName: TextCell;
  private readonly cBadgeIndex: TextCell;
  private readonly cObjective: TextCell;
  private readonly cObjectiveShow: ShowCell;
  private readonly cWaveShow: ShowCell;
  private readonly cWaveCur: IntCell;
  private readonly cWaveMax: IntCell;
  private readonly cLeftShow: ShowCell;
  private readonly cLeft: IntCell;
  private readonly cChShow: ShowCell;
  private readonly cChText: TextCell;
  private readonly cChTime: IntCell;
  private readonly cChFill: BarCell;
  private readonly cChCount: TextCell;
  private readonly cChUrgent: ClassCell;
  private readonly cRoomType: AttrCell;
  private readonly badge: HTMLElement;
  private roomKey = '';
  private objective = '';
  /** Remaining seconds of the title and of the objective line. */
  private titleT = 0;
  private objectiveT = 0;
  private readonly cBadgeFade: ClassCell;
  private readonly cHasChallenge: ClassCell;
  private readonly cObjectiveFade: ClassCell;
  private chProgress = -1;
  private chGoal = -1;

  constructor() {
    this.badge = h('div.rdh-room', this.badgeIcon, this.badgeName, this.badgeIndex);
    this.waveEl.append('Welle ', this.waveCur, '/', this.waveMax);
    this.leftEl.append(icon('skull', 12), this.leftNum);
    this.challengeEl.append(
      h('div.rdh-challenge__head', icon('hourglass:gold', 13), this.chText, this.chTime),
      h('div.rdh-challenge__row', h('div.rdh-bar.rdh-bar--challenge', this.chFill), this.chCount),
    );
    this.el = h('div.rdh-info', this.badge, this.objectiveEl, h('div.rdh-info__row', this.waveEl, this.leftEl), this.challengeEl);
    this.cBadgeShow = new ShowCell(this.badge);
    this.cHasChallenge = new ClassCell(this.el, 'has-challenge');
    this.cBadgeFade = new ClassCell(this.badge, 'is-faded');
    this.cObjectiveFade = new ClassCell(this.objectiveEl, 'is-faded');
    this.cBadgeName = new TextCell(this.badgeName);
    this.cBadgeIndex = new TextCell(this.badgeIndex);
    this.cObjective = new TextCell(this.objectiveEl);
    this.cObjectiveShow = new ShowCell(this.objectiveEl);
    this.cWaveShow = new ShowCell(this.waveEl);
    this.cWaveCur = new IntCell(this.waveCur, String);
    this.cWaveMax = new IntCell(this.waveMax, String);
    this.cLeftShow = new ShowCell(this.leftEl);
    this.cLeft = new IntCell(this.leftNum, String);
    this.cChShow = new ShowCell(this.challengeEl);
    this.cChText = new TextCell(this.chText);
    this.cChTime = new IntCell(this.chTime, fmtClock);
    this.cChFill = new BarCell(this.chFill);
    this.cChCount = new TextCell(this.chCount);
    this.cChUrgent = new ClassCell(this.challengeEl, 'is-urgent');
    this.cRoomType = new AttrCell(this.badge, 'data-room');
  }

  /** Slow path (RunState.rev changed). */
  setRun(run: RunState): void {
    const ex = run.expedition;
    if (ex) {
      this.setBadge(ex.roomType, roomName(ex.roomType), `Raum ${ex.roomIndex + 1}`);
    } else {
      const name = SCENE_NAMES[run.scene];
      if (name) this.setBadge('start', name, '');
      else this.cBadgeShow.set(false);
    }
    // in the hub the objective repeats the place name: one line is enough
    // … and a running challenge says what to do itself
    const objective = run.challenge !== null || run.objective.toLowerCase() === this.title.toLowerCase() ? '' : run.objective;
    if (objective !== this.objective) {
      this.objective = objective;
      if (objective !== '') this.objectiveT = INFO_SECONDS;
    }
    this.cObjectiveShow.set(objective !== '');
    this.cObjective.set(objective);
    const waves = run.waves > 1 && (run.phase === 'combat' || run.phase === 'intro');
    this.cWaveShow.set(waves);
    if (waves) {
      this.cWaveCur.set(run.wave);
      this.cWaveMax.set(run.waves);
    }
    const left = run.enemiesLeft > 0 && run.phase === 'combat';
    this.cLeftShow.set(left);
    if (left) this.cLeft.set(run.enemiesLeft);
    const ch = run.challenge;
    this.cChShow.set(ch !== null);
    this.cHasChallenge.set(ch !== null);
    if (ch) this.cChText.set(ch.text);
  }

  /** What the badge currently says; a change shows it again for a few seconds. */
  private title = '';
  private index = '';

  private setBadge(type: RoomType, name: string, index: string): void {
    if (name !== this.title || index !== this.index) {
      this.title = name;
      this.index = index;
      this.titleT = INFO_SECONDS;
    }
    this.cBadgeShow.set(true);
    if (type !== this.roomKey) {
      this.roomKey = type;
      this.badgeIcon.replaceChildren(icon(ROOM_ICONS[type] ?? 'door', 13));
      domStats.writes++;
    }
    this.cRoomType.set(type);
    this.cBadgeName.set(name);
    this.cBadgeIndex.set(index);
  }

  /** Fast path: title / objective timers and the challenge clock run every frame without a rev bump. */
  update(dt: number, run: RunState): void {
    if (this.titleT > 0) this.titleT -= dt;
    if (this.objectiveT > 0) this.objectiveT -= dt;
    this.cBadgeFade.set(this.titleT <= 0);
    this.cObjectiveFade.set(this.objectiveT <= 0);
    const ch = run.challenge;
    if (!ch) return;
    const hasTime = ch.timeLeft >= 0;
    if (hasTime) this.cChTime.set(Math.ceil(ch.timeLeft));
    this.cChUrgent.set(hasTime && ch.timeLeft < 10);
    this.cChFill.set(ch.goal > 0 ? ch.progress / ch.goal : 0);
    const p = Math.floor(ch.progress);
    if (p !== this.chProgress || ch.goal !== this.chGoal) {
      this.chProgress = p;
      this.chGoal = ch.goal;
      this.cChCount.set(ch.goal > 0 ? `${p}/${ch.goal}` : '');
    }
  }
}

export class RunChips {
  readonly el: HTMLElement;
  private readonly timeNum = h('span.rd-num');
  private readonly shardNum = h('span.rd-num');
  private readonly keyNum = h('span.rd-num');
  private readonly keyEl: HTMLElement;
  private readonly cShow: ShowCell;
  private readonly cTime: IntCell;
  private readonly cShards: IntCell;
  private readonly cKeys: IntCell;
  private readonly cKeyShow: ShowCell;
  private readonly cShardBump: ClassCell;
  private lastShards = -1;
  private bumpT = 0;

  constructor() {
    this.keyEl = h('span.rdh-chip', { aria: { label: 'Schlüssel' } }, icon('key:gold', 12), this.keyNum);
    this.el = h(
      'div.rdh-chips',
      { hidden: true },
      h('span.rdh-chip', { aria: { label: 'Expeditionszeit' } }, icon('hourglass', 12), this.timeNum),
      h('span.rdh-chip.rdh-chip--soul', { aria: { label: 'Seelenscherben' } }, icon('shard:soul', 12), this.shardNum),
      this.keyEl,
    );
    this.cShow = new ShowCell(this.el);
    this.cTime = new IntCell(this.timeNum, fmtClock);
    this.cShards = new IntCell(this.shardNum);
    this.cKeys = new IntCell(this.keyNum, String);
    this.cKeyShow = new ShowCell(this.keyEl);
    this.cShardBump = new ClassCell(this.shardNum, 'is-bump');
  }

  update(dt: number, run: RunState): void {
    const ex = run.expedition;
    this.cShow.set(ex !== null);
    if (!ex) return;
    this.cTime.set(Math.floor(ex.time));
    this.cShards.set(ex.shards);
    if (ex.shards !== this.lastShards) {
      if (this.lastShards >= 0) this.bumpT = 0.35;
      this.lastShards = ex.shards;
    }
    if (this.bumpT > 0) this.bumpT -= dt;
    this.cShardBump.set(this.bumpT > 0);
    this.cKeyShow.set(ex.keys > 0);
    if (ex.keys > 0) this.cKeys.set(ex.keys);
  }
}

/** Minimal connection indicator: four bars + round trip time. Hidden in solo sessions. */
export class ConnectionIndicator {
  readonly el: HTMLElement;
  private readonly bars = h('span.rd-bars', { role: 'img' }, h('i'), h('i'), h('i'), h('i'));
  private readonly msEl = h('span.rdh-conn__ms.rd-num');
  private readonly cShow: ShowCell;
  private readonly cQuality: AttrCell;
  private readonly cMs: IntCell;
  private readonly cBad: ClassCell;
  private readonly cLost: ClassCell;
  private readonly cUnknown: ClassCell;

  constructor() {
    this.el = h('div.rdh-conn', { hidden: true, aria: { label: 'Verbindung' } }, this.bars, this.msEl);
    this.cShow = new ShowCell(this.el);
    this.cQuality = new AttrCell(this.bars, 'data-q');
    this.cMs = new IntCell(this.msEl, (n) => (n < 0 ? '– ms' : `${n} ms`));
    this.cBad = new ClassCell(this.el, 'is-bad');
    this.cLost = new ClassCell(this.el, 'is-lost');
    this.cUnknown = new ClassCell(this.el, 'is-unknown');
  }

  /** Called at ~2 Hz and on link events. `stats` null = no measurement yet. */
  set(visible: boolean, connected: boolean, stats: LinkStats | null): void {
    this.cShow.set(visible);
    if (!visible) return;
    this.cLost.set(!connected);
    const q = connected && stats ? Math.max(0, Math.min(4, Math.round(stats.quality))) : 0;
    this.cQuality.set(String(q));
    this.cBad.set(connected && stats !== null && q <= 1);
    this.cUnknown.set(connected && stats === null);
    this.cMs.set(connected && stats ? Math.round(stats.rtt) : -1);
  }
}
