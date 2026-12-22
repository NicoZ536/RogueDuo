/**
 * Quest and achievement tracking. One objective engine serves both.
 *
 * Flow: the simulation (or hub UI) reports ProgressEvents → applyProgress() updates campaign bookkeeping
 * (bestiary, flags, lore, hub levels, statistics …), advances all active quests and achievements, activates
 * quests whose requirements are now met and marks finished ones 'ready'. The player claims rewards in the hub
 * with claimQuest() → 'done' (repeatables return to 'active').
 *
 * Objectives are either event-driven (counted when a matching event arrives) or state-derived (recomputed
 * from the campaign: 'hub', 'flag' and 'lore' with explicit ids) — the latter also complete when the state was
 * reached before the quest became active or arrived through a campaign merge. Event-driven objectives about something
 * that happens once per campaign (a story expedition, a boss, a warden, a one-time event) get the same treatment:
 * creditValue() reads them from the campaign record, so nobody has to repeat what was done before the quest opened.
 *
 * Rewards are per profile: `Profile.questClaims` counts local claims, so a quest that is already 'done' in a
 * merged campaign can still be claimed once on this device.
 */
import { HUB_BUILDING_IDS, RARITIES, RARITY_NAMES, ROOM_TYPE_NAMES } from '../shared/ids';
import type { ClassId, HubBuildingId, Rarity } from '../shared/ids';
import type { Rng } from '../shared/rng';
import { DB, isBossDef } from '../data/registry';
import type { AchievementDef, QuestDef, QuestObjective } from '../data/types';
import { FEATURE } from '../data/content/hub/config';
import type { CampaignState, Profile, QuestState } from '../save/schema';
import type { ProgressEvent } from '../sim/api';
import { addToList, hasFlag, refreshDifficulties, setFlag } from './campaign';
import { hasFeature } from './features';
import { fail, ok } from './result';
import type { Result } from './result';
import { applyReward, emptyRewardResult } from './rewards';
import type { RewardOptions, RewardResult } from './rewards';

// ── Objective engine ─────────────────────────────────────────────────────────

/** Progress value at which the objective is complete. */
export function objectiveTarget(o: QuestObjective): number {
  switch (o.t) {
    case 'kill':
    case 'room':
    case 'synergy':
    case 'revive':
    case 'craft':
    case 'loot':
    case 'soulAct':
      return Math.max(1, o.count);
    case 'expedition':
      return Math.max(1, o.count ?? 1);
    case 'lore':
      // `count` next to `ids`: that many of the listed entries are enough
      return Math.max(1, o.ids ? Math.min(o.ids.length, o.count ?? o.ids.length) : (o.count ?? 1));
    default:
      return 1;
  }
}

/** Value of a state-derived objective, or null when the objective is event-driven. */
function derivedValue(o: QuestObjective, c: CampaignState): number | null {
  switch (o.t) {
    case 'hub':
      return (c.hubLevels[o.building] ?? 0) >= o.level ? 1 : 0;
    case 'flag':
      return c.flags.includes(o.flag) ? 1 : 0;
    case 'lore': {
      if (!o.ids) return null;
      let n = 0;
      for (const id of o.ids) if (c.lore.includes(id)) n++;
      return n;
    }
    default:
      return null;
  }
}

function storyExpeditionDone(c: CampaignState, id: string): boolean {
  if (c.expeditions.includes(id)) return true;
  for (const r of DB.regions.all()) for (const e of r.expeditions) if (e.id === id) return c.flags.includes(e.completeFlag);
  return false;
}

/**
 * Progress the campaign record already proves for an event-driven objective (0 = nothing). Only for one-time deeds without
 * extra conditions: how hard or how fast an expedition was is not recorded, and "slay ten" means ten from now on.
 */
function creditValue(o: QuestObjective, c: CampaignState): number {
  switch (o.t) {
    case 'expedition':
      if (!o.expedition || (o.count ?? 1) > 1 || o.minDifficulty !== undefined || o.minModifiers !== undefined || o.noDowns || o.underMinutes !== undefined) return 0;
      return storyExpeditionDone(c, o.expedition) ? 1 : 0;
    case 'boss':
      return c.bossKills[o.boss] !== undefined ? 1 : 0;
    case 'kill':
      if (!o.enemy || o.elite || o.count > 1 || DB.enemies.find(o.enemy)?.category !== 'miniboss') return 0;
      return (c.bestiary[o.enemy] ?? 0) > 0 ? 1 : 0;
    case 'event':
      // a one-time event never comes back, the others can still be met
      return DB.events.find(o.event)?.once && c.seenEvents.includes(o.event) ? 1 : 0;
    case 'lore':
      // the library holds each entry once, wherever it came from (rewards report no find)
      return o.ids ? 0 : Math.min(objectiveTarget(o), c.lore.length);
    default:
      return 0;
  }
}

interface EventCtx {
  /** The lore id of a 'lore' event was not known before. */
  loreIsNew: boolean;
}

/** How much an event advances an event-driven objective. */
function eventDelta(o: QuestObjective, ev: ProgressEvent, ctx: EventCtx): number {
  switch (o.t) {
    case 'kill':
      if (ev.p !== 'kill') return 0;
      if (o.enemy && ev.enemy !== o.enemy) return 0;
      if (o.category && ev.category !== o.category) return 0;
      if (o.region && ev.region !== o.region) return 0;
      if (o.elite && !ev.elite) return 0;
      return 1;
    case 'boss':
      return ev.p === 'boss' && ev.boss === o.boss ? 1 : 0;
    case 'expedition':
      if (ev.p !== 'expedition' || !ev.success) return 0;
      if (o.region && ev.region !== o.region) return 0;
      if (o.expedition && ev.expedition !== o.expedition) return 0;
      if (o.minDifficulty !== undefined && ev.difficulty < o.minDifficulty) return 0;
      if (o.minModifiers !== undefined && ev.modifiers < o.minModifiers) return 0;
      if (o.noDowns && ev.downs > 0) return 0;
      if (o.underMinutes !== undefined && ev.minutes >= o.underMinutes) return 0;
      return 1;
    case 'room':
      return ev.p === 'room' && ev.roomType === o.roomType && (!o.region || ev.region === o.region) ? 1 : 0;
    case 'lore':
      return !o.ids && ev.p === 'lore' && ctx.loreIsNew ? 1 : 0;
    case 'talk':
      return ev.p === 'talk' && ev.npc === o.npc ? 1 : 0;
    case 'synergy':
      return ev.p === 'synergy' && (!o.synergy || ev.id === o.synergy) ? 1 : 0;
    case 'revive':
      return ev.p === 'revive' ? 1 : 0;
    case 'craft':
      return ev.p === 'craft' ? 1 : 0;
    case 'loot':
      return ev.p === 'loot' && RARITIES.indexOf(ev.rarity as Rarity) >= RARITIES.indexOf(o.rarity) ? 1 : 0;
    case 'event':
      return ev.p === 'event' && ev.id === o.event ? 1 : 0;
    case 'soulAct':
      return ev.p === 'soulAct' ? 1 : 0;
    default:
      return 0; // 'hub' and 'flag' are state-derived
  }
}

const CATEGORY_NAMES: Record<string, string> = {
  swarmer: 'Schwarmgegner',
  melee: 'Nahkämpfer',
  armored: 'gepanzerte Gegner',
  ranged: 'Fernkämpfer',
  caster: 'Magier',
  summoner: 'Beschwörer',
  assassin: 'Assassinen',
  brute: 'große Kreaturen',
  support: 'Unterstützer',
  bomber: 'Bomber',
  turret: 'Geschütze',
  miniboss: 'Siegelwächter',
  boss: 'Bosse',
};

/** Journal text of an objective: its own `text` or a generated German sentence. */
export function objectiveText(o: QuestObjective): string {
  if (o.text) return o.text;
  const regionName = (id: string | undefined): string => (id ? ` (${DB.regions.find(id)?.name ?? id})` : '');
  switch (o.t) {
    case 'kill': {
      const who = o.enemy ? (DB.enemies.find(o.enemy)?.name ?? o.enemy) : o.category ? (CATEGORY_NAMES[o.category] ?? 'Gegner') : o.elite ? 'Elitegegner' : 'Gegner';
      return `Besiege ${o.count} × ${who}${o.elite && (o.enemy || o.category) ? ' (Elite)' : ''}${regionName(o.region)}`;
    }
    case 'boss':
      return `Besiege ${DB.enemies.find(o.boss)?.name ?? o.boss}`;
    case 'expedition': {
      const n = o.count ?? 1;
      const parts: string[] = [];
      if (o.minDifficulty !== undefined) {
        const d = DB.difficulties.all().find((x) => x.order === o.minDifficulty);
        parts.push(`mindestens ${d?.name ?? 'Schwierigkeit ' + o.minDifficulty}`);
      }
      if (o.minModifiers) parts.push(`mit ${o.minModifiers} Modifikatoren`);
      if (o.noDowns) parts.push('ohne kampfunfähig zu werden');
      if (o.underMinutes !== undefined) parts.push(`in unter ${o.underMinutes} Minuten`);
      const what = n > 1 ? `${n} Expeditionen` : 'eine Expedition';
      return `Schließe ${what}${regionName(o.region)} ab${parts.length ? ' – ' + parts.join(', ') : ''}`;
    }
    case 'room':
      return `Schließe ${o.count} × ${ROOM_TYPE_NAMES[o.roomType]}${regionName(o.region)} ab`;
    case 'lore':
      return o.ids ? `Finde ${objectiveTarget(o)} bestimmte Aufzeichnungen` : `Finde ${o.count ?? 1} neue Aufzeichnungen`;
    case 'talk':
      return `Sprich mit ${DB.npcs.find(o.npc)?.name ?? o.npc}`;
    case 'synergy':
      return o.synergy ? `Löse ${o.count}-mal die Synergie „${DB.synergies.find(o.synergy)?.name ?? o.synergy}“ aus` : `Löse ${o.count} Koop-Synergien aus`;
    case 'revive':
      return `Belebe deinen Partner ${o.count}-mal wieder`;
    case 'craft':
      return `Stelle ${o.count} Gegenstände her`;
    case 'hub':
      return `Baue ${DB.hubBuildings.find(o.building)?.name ?? o.building} auf Stufe ${o.level} aus`;
    case 'flag':
      return o.text;
    case 'loot':
      return `Finde ${o.count} Gegenstände der Seltenheit ${RARITY_NAMES[o.rarity]} oder besser`;
    case 'event':
      return `Erlebe das Ereignis „${DB.events.find(o.event)?.name ?? o.event}“`;
    case 'soulAct':
      return `Löse ${o.count} Seelenakte aus`;
  }
}

/** The main boss of the last region ends a campaign cycle. */
function isFinalBoss(boss: string): boolean {
  let last = -1;
  let id = '';
  for (const r of DB.regions.all()) if (r.order > last) {
    last = r.order;
    id = r.boss;
  }
  return id === boss;
}

// ── Notices ──────────────────────────────────────────────────────────────────

export interface QuestNotice {
  kind: 'activated' | 'progress' | 'ready' | 'done' | 'achievement';
  /** Quest or achievement id. */
  id: string;
  name: string;
}

// ── Quests ───────────────────────────────────────────────────────────────────

function questAvailable(c: CampaignState, q: QuestDef): boolean {
  if (q.requiresFlag && !hasFlag(c, q.requiresFlag)) return false;
  if (q.requiresQuest) {
    const pre = c.quests[q.requiresQuest];
    if (!pre || (pre.state !== 'done' && (pre.times ?? 0) < 1)) return false;
  }
  if (q.ngPlus && c.ngPlusLevel < 1) return false;
  if (q.kind === 'bounty' && !hasFeature(c, FEATURE.TROPHY_BOUNTIES)) return false;
  return true;
}

function objectivesComplete(q: QuestDef, st: QuestState): boolean {
  for (let i = 0; i < q.objectives.length; i++) {
    if ((st.progress[i] ?? 0) < objectiveTarget(q.objectives[i] as QuestObjective)) return false;
  }
  return true;
}

/** `credit`: also count one-time deeds from before the quest (never for repeatable quests, they start from zero). */
function syncDerived(objectives: readonly QuestObjective[], progress: number[], c: CampaignState, credit: boolean): boolean {
  let changed = false;
  for (let i = 0; i < objectives.length; i++) {
    const o = objectives[i] as QuestObjective;
    const v = derivedValue(o, c);
    if (v === null) {
      if (progress[i] === undefined) progress[i] = 0;
      const done = credit ? creditValue(o, c) : 0;
      if (done > (progress[i] as number)) {
        progress[i] = done;
        changed = true;
      }
      continue;
    }
    const clamped = Math.min(objectiveTarget(o), v);
    if (progress[i] !== clamped) {
      progress[i] = clamped;
      changed = true;
    }
  }
  return changed;
}

function achievementState(profile: Profile, id: string): { progress: number; done: boolean; claimed: boolean } {
  let st = profile.achievements[id];
  if (!st) {
    st = { progress: 0, done: false, claimed: false };
    profile.achievements[id] = st;
  }
  return st;
}

function completeAchievement(profile: Profile, def: AchievementDef, notices: QuestNotice[]): void {
  const st = achievementState(profile, def.id);
  if (st.done) return;
  st.done = true;
  if (!def.reward) st.claimed = true;
  if (def.trophy) addToList(profile.campaign.trophies, def.id);
  notices.push({ kind: 'achievement', id: def.id, name: def.name });
}

/**
 * Bring quests and achievements in line with the campaign state: activate quests whose requirements are met,
 * recompute state-derived objectives, mark completed quests 'ready', record unlocked difficulties.
 * Call after loading, after a campaign merge and after anything that sets flags or hub levels.
 */
export function refreshQuests(profile: Profile): QuestNotice[] {
  const c = profile.campaign;
  const notices: QuestNotice[] = [];
  refreshDifficulties(c);
  for (const q of DB.quests.all()) {
    let st = c.quests[q.id];
    if (!st) {
      if (!questAvailable(c, q)) continue;
      st = { progress: q.objectives.map(() => 0), state: 'active' };
      c.quests[q.id] = st;
      notices.push({ kind: 'activated', id: q.id, name: q.name });
    }
    if (st.state !== 'active') continue;
    syncDerived(q.objectives, st.progress, c, !q.repeatable);
    if (objectivesComplete(q, st)) {
      st.state = 'ready';
      notices.push({ kind: 'ready', id: q.id, name: q.name });
    }
  }
  for (const def of DB.achievements.all()) {
    const v = derivedValue(def.objective, c) ?? creditValue(def.objective, c);
    if (v <= 0) continue;
    const st = achievementState(profile, def.id);
    if (st.done) continue;
    st.progress = Math.min(objectiveTarget(def.objective), v);
    if (st.progress >= objectiveTarget(def.objective)) completeAchievement(profile, def, notices);
  }
  return notices;
}

/** Campaign bookkeeping for one event (bestiary, flags, lore, statistics …). */
function recordEvent(profile: Profile, ev: ProgressEvent, classId: ClassId | null | undefined): EventCtx {
  const c = profile.campaign;
  const ch = classId ? profile.characters[classId] : undefined;
  const ctx: EventCtx = { loreIsNew: false };
  switch (ev.p) {
    case 'kill':
      c.bestiary[ev.enemy] = (c.bestiary[ev.enemy] ?? 0) + 1;
      if (ch) {
        ch.stats.kills++;
        if (ev.boss) ch.stats.bossKills++;
      }
      break;
    case 'codex':
      if (c.bestiary[ev.enemy] === undefined) c.bestiary[ev.enemy] = 0;
      break;
    case 'boss': {
      c.bossKills[ev.boss] = Math.max(c.bossKills[ev.boss] ?? 0, ev.difficulty);
      const def = DB.enemies.find(ev.boss);
      if (def && isBossDef(def) && def.trophy) addToList(c.trophies, def.trophy);
      // every victory over the final boss inside Ewige Finsternis opens the next cycle
      if (ev.seconds !== undefined && ev.seconds > 0) {
        const best = c.stats.fastestBoss[ev.boss];
        const t = Math.round(ev.seconds * 10) / 10;
        if (best === undefined || t < best) c.stats.fastestBoss[ev.boss] = t;
      }
      if (ev.ngPlus && isFinalBoss(ev.boss)) c.ngPlusLevel = Math.max(1, c.ngPlusLevel) + 1;
      break;
    }
    case 'expedition':
      c.stats.expeditions++;
      if (ch) ch.stats.expeditions++;
      if (ev.success) {
        c.stats.successes++;
        if (ev.expedition && ev.expedition !== 'free') addToList(c.expeditions, ev.expedition);
      }
      break;
    case 'cutscene':
      addToList(c.seenCutscenes, ev.id);
      break;
    case 'lore':
      ctx.loreIsNew = addToList(c.lore, ev.id);
      break;
    case 'synergy':
      c.stats.synergies++;
      break;
    case 'revive':
      c.stats.revives++;
      break;
    case 'hub':
      if ((HUB_BUILDING_IDS as readonly string[]).includes(ev.building)) {
        const b = ev.building as HubBuildingId;
        c.hubLevels[b] = Math.max(c.hubLevels[b] ?? 0, ev.level);
      }
      break;
    case 'flag':
      setFlag(c, ev.flag);
      break;
    case 'event':
      addToList(c.seenEvents, ev.id);
      break;
    default:
      break;
  }
  return ctx;
}

/**
 * Apply one progress event: campaign bookkeeping, quest and achievement progress; events that can unlock
 * quests or change state-derived objectives ('flag', 'hub', 'lore') also run refreshQuests().
 * `classId` selects the character whose lifetime statistics are updated (default: active class).
 */
export function applyProgress(profile: Profile, ev: ProgressEvent, opts: { classId?: ClassId | null } = {}): QuestNotice[] {
  const c = profile.campaign;
  const ctx = recordEvent(profile, ev, opts.classId ?? profile.activeClass);
  const notices: QuestNotice[] = [];
  for (const id of Object.keys(c.quests)) {
    const st = c.quests[id] as QuestState;
    if (st.state !== 'active') continue;
    const q = DB.quests.find(id);
    if (!q) continue;
    let advanced = false;
    for (let i = 0; i < q.objectives.length; i++) {
      const o = q.objectives[i] as QuestObjective;
      const target = objectiveTarget(o);
      const cur = st.progress[i] ?? 0;
      if (cur >= target) continue;
      const delta = eventDelta(o, ev, ctx);
      if (delta > 0) {
        st.progress[i] = Math.min(target, cur + delta);
        advanced = true;
      }
    }
    if (!advanced) continue;
    if (objectivesComplete(q, st)) {
      st.state = 'ready';
      notices.push({ kind: 'ready', id: q.id, name: q.name });
    } else {
      notices.push({ kind: 'progress', id: q.id, name: q.name });
    }
  }
  for (const def of DB.achievements.all()) {
    const delta = eventDelta(def.objective, ev, ctx);
    if (delta <= 0) continue;
    const st = achievementState(profile, def.id);
    if (st.done) continue;
    const target = objectiveTarget(def.objective);
    st.progress = Math.min(target, st.progress + delta);
    if (st.progress >= target) completeAchievement(profile, def, notices);
  }
  // only these events can change quest availability or state-derived objectives (kills etc. stay cheap)
  if (ev.p === 'flag' || ev.p === 'hub' || ev.p === 'lore') for (const n of refreshQuests(profile)) notices.push(n);
  return notices;
}

function localClaims(profile: Profile, questId: string): number {
  return profile.questClaims?.[questId] ?? 0;
}
function completions(st: QuestState): number {
  return st.times ?? (st.state === 'done' ? 1 : 0);
}

/** A reward can be collected: the quest is 'ready', or it was completed in a merged campaign but never claimed here. */
export function questClaimable(profile: Profile, questId: string): boolean {
  const st = profile.campaign.quests[questId];
  if (!st) return false;
  return st.state === 'ready' || completions(st) > localClaims(profile, questId);
}

/**
 * Turn in a quest: grants the rewards, sets completeFlags, marks it 'done' (repeatables restart as 'active').
 * Also handles the catch-up claim after a merge (see module header).
 */
export function claimQuest(profile: Profile, questId: string, rng: Rng, opts: RewardOptions = {}): Result<{ reward: RewardResult; notices: QuestNotice[] }> {
  const q = DB.quests.find(questId);
  const st = profile.campaign.quests[questId];
  if (!q || !st) return fail('Diese Quest ist nicht aktiv.');
  if (!profile.questClaims) profile.questClaims = {};
  const notices: QuestNotice[] = [];
  let catchUp = false;
  if (st.state === 'ready') {
    st.times = completions(st) + 1;
    st.state = 'done';
    if (q.completeFlags) for (const f of q.completeFlags) setFlag(profile.campaign, f);
    if (q.repeatable) {
      st.state = 'active';
      st.progress = q.objectives.map(() => 0);
    }
    profile.questClaims[questId] = q.repeatable ? st.times : localClaims(profile, questId) + 1;
    notices.push({ kind: 'done', id: q.id, name: q.name });
  } else if (completions(st) > localClaims(profile, questId)) {
    // completed on the partner's device and merged: one catch-up reward. What the quest gives to the shared pact
    // was booked there and arrived with the merge.
    catchUp = true;
    profile.questClaims[questId] = completions(st);
  } else if (st.state === 'done') {
    return fail('Die Belohnung dieser Quest wurde bereits abgeholt.');
  } else {
    return fail('Diese Quest ist noch nicht abgeschlossen.');
  }
  const reward = applyReward(profile, q.rewards, rng, catchUp ? { ...opts, skipShared: true } : opts, emptyRewardResult());
  for (const n of refreshQuests(profile)) notices.push(n);
  return ok({ reward, notices });
}

export interface QuestView {
  def: QuestDef;
  state: QuestState['state'];
  times: number;
  claimable: boolean;
  objectives: { text: string; progress: number; target: number; done: boolean }[];
}

/** All known quests for the journal, main quests first, then by order. */
export function questJournal(profile: Profile): QuestView[] {
  const kindOrder = { main: 0, side: 1, coop: 2, bounty: 3 };
  const out: QuestView[] = [];
  for (const id of Object.keys(profile.campaign.quests)) {
    const def = DB.quests.find(id);
    const st = profile.campaign.quests[id] as QuestState;
    if (!def) continue;
    out.push({
      def,
      state: st.state,
      times: completions(st),
      claimable: questClaimable(profile, id),
      objectives: def.objectives.map((o, i) => {
        const target = objectiveTarget(o);
        const progress = st.state === 'active' ? Math.min(target, st.progress[i] ?? 0) : target;
        return { text: objectiveText(o), progress, target, done: progress >= target };
      }),
    });
  }
  out.sort((a, b) => kindOrder[a.def.kind] - kindOrder[b.def.kind] || (a.def.order ?? 0) - (b.def.order ?? 0) || (a.def.id < b.def.id ? -1 : 1));
  return out;
}

// ── Achievements ─────────────────────────────────────────────────────────────

export interface AchievementView {
  def: AchievementDef;
  progress: number;
  target: number;
  done: boolean;
  claimed: boolean;
  /** Hidden achievements stay hidden until done. */
  visible: boolean;
}

export function achievementViews(profile: Profile): AchievementView[] {
  return DB.achievements.all().map((def) => {
    const st = profile.achievements[def.id];
    return { def, progress: st?.progress ?? 0, target: objectiveTarget(def.objective), done: !!st?.done, claimed: !!st?.claimed, visible: !def.hidden || !!st?.done };
  });
}

export function claimAchievement(profile: Profile, id: string, rng: Rng, opts: RewardOptions = {}): Result<{ reward: RewardResult; notices: QuestNotice[] }> {
  const def = DB.achievements.find(id);
  const st = profile.achievements[id];
  if (!def || !st || !st.done) return fail('Dieser Erfolg ist noch nicht erreicht.');
  if (st.claimed) return fail('Die Belohnung dieses Erfolgs wurde bereits abgeholt.');
  st.claimed = true;
  const reward = def.reward ? applyReward(profile, def.reward, rng, opts, emptyRewardResult()) : emptyRewardResult();
  return ok({ reward, notices: refreshQuests(profile) });
}
