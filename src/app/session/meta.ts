/**
 * Applies simulation events that concern persistent progress (grants, progress events) to the local profile.
 * Used identically by solo, host and client sessions: every device books its own share.
 */
import type { ProfileStore } from '../api';
import type { ClassId } from '../../shared/ids';
import type { SimEvent } from '../../sim/api';
import { applyGrant, applyProgress, refreshQuests, weaponTierUnlocks, type QuestNotice } from '../../meta';

export interface MetaNotice {
  kind: 'quest' | 'achievement' | 'levelup' | 'info';
  text: string;
  id?: string;
}

export interface MetaApplierOptions {
  profile: ProfileStore;
  /** Stable id of this session (grant de-duplication is tracked per session). */
  sessionId: string;
  localPlayer: number;
  classId: ClassId;
  /** True while two players are in the session. */
  isCoop: () => boolean;
  notify: (n: MetaNotice) => void;
  /** Called after the campaign part of the profile changed (hub levels, flags …). */
  onCampaignChanged: () => void;
}

function noticeText(n: QuestNotice): MetaNotice | null {
  switch (n.kind) {
    case 'activated':
      return { kind: 'quest', id: n.id, text: `Neue Aufgabe: ${n.name}` };
    case 'ready':
      return { kind: 'quest', id: n.id, text: `Aufgabe erfüllt: ${n.name}` };
    case 'done':
      return { kind: 'quest', id: n.id, text: `Abgeschlossen: ${n.name}` };
    case 'achievement':
      return { kind: 'achievement', id: n.id, text: `Erfolg: ${n.name}` };
    default:
      return null; // plain progress ticks are shown in the journal only
  }
}

export class MetaApplier {
  private readonly o: MetaApplierOptions;
  /** Highest grant id seen (acknowledged to the host by the client). */
  lastGid = 0;
  /** Class level up to which new weapon tiers were announced. */
  private weaponLevel: number;

  constructor(opts: MetaApplierOptions) {
    this.o = opts;
    this.weaponLevel = this.levels().cls;
  }

  /** Returns true when the event was a meta event (and was handled). */
  handle(e: SimEvent): boolean {
    if (e.t === 'grant') {
      const { profile, sessionId, localPlayer, classId } = this.o;
      const before = this.levels();
      let notices: QuestNotice[] = [];
      profile.update(e.items && e.items.length ? 'inventory' : 'resources', (p) => {
        const res = applyGrant(p, e, sessionId, { localPlayer, classId, coop: this.o.isCoop() });
        notices = res.notices;
      });
      if (e.gid > this.lastGid) this.lastGid = e.gid;
      this.emitNotices(notices);
      this.emitLevelUps(before);
      this.announceWeaponTiers();
      // important rewards should hit the disk quickly
      if (e.source === 'boss' || e.source === 'run_end' || e.source === 'quest') void profile.flush();
      return true;
    }
    if (e.t === 'progress') {
      const { profile, classId } = this.o;
      let notices: QuestNotice[] = [];
      const ev = e.ev;
      profile.update('campaign', (p) => {
        notices = applyProgress(p, ev, { classId });
      });
      this.emitNotices(notices);
      this.announceWeaponTiers();
      if (ev.p === 'flag' || ev.p === 'hub' || ev.p === 'lore' || ev.p === 'boss' || ev.p === 'expedition') this.o.onCampaignChanged();
      return true;
    }
    if (e.t === 'runEnd') {
      void this.o.profile.flush();
      return false; // UI still wants it
    }
    return false;
  }

  /** Re-evaluate quest availability after direct campaign changes (merge, hub upgrade). */
  refresh(): void {
    this.o.profile.update('campaign', (p) => {
      refreshQuests(p);
    });
  }

  private levels(): { cls: number; soul: number; pact: number } {
    const p = this.o.profile.profile;
    return { cls: p.characters[this.o.classId]?.level ?? 1, soul: p.soulRank, pact: p.campaign.pact.level };
  }

  private emitLevelUps(before: { cls: number; soul: number; pact: number }): void {
    const now = this.levels();
    if (now.cls > before.cls) this.o.notify({ kind: 'levelup', text: `Stufe ${now.cls} erreicht – neuer Talentpunkt` });
    if (now.soul > before.soul) this.o.notify({ kind: 'levelup', text: `Seelenrang ${now.soul} erreicht` });
    if (now.pact > before.pact) this.o.notify({ kind: 'levelup', text: `Paktstufe ${now.pact} erreicht` });
  }

  /** New weapon tiers open with the class level: say so once, with their names, however the level was reached. */
  announceWeaponTiers(): void {
    const level = this.levels().cls;
    if (level <= this.weaponLevel) return;
    const bases = weaponTierUnlocks(this.o.classId, this.weaponLevel, level);
    this.weaponLevel = level;
    if (bases.length === 0) return;
    const names = bases.map((b) => b.name).join(', ');
    this.o.notify({ kind: 'info', id: 'weapon_tier', text: `Neue Waffen freigeschaltet: ${names} – an der Schmiede und in Beute ab Stufe ${bases[0]!.minIlvl}` });
  }

  private emitNotices(notices: QuestNotice[]): void {
    for (const n of notices) {
      const m = noticeText(n);
      if (m) this.o.notify(m);
    }
  }
}
