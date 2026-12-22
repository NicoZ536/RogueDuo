/**
 * Portal view models: everything the expedition portal shows, derived from the campaign and the registry.
 * Pure functions (no DOM) so the step flow can be tested without a browser.
 */
import { modifierFitsRegion, runRewardMul } from '@/data/modifiers';
import { DB } from '@/data/registry';
import type { DifficultyDef, ExpeditionModifierDef, RegionDef, StoryExpeditionDef } from '@/data/types';
import { FEATURE, difficultyUnlocked, elixirSlots, expeditionAvailable, featureLevel, hasFeature, hasFlag, regionCompleted, regionUnlocked } from '@/meta';
import type { CampaignState, Profile } from '@/save/schema';
import type { ExpeditionSetup, RunState } from '@/sim/api';
import type { RegionId } from '@/shared/ids';

export const FREE_EXPEDITION = 'free';
/** Seelenfunken per expedition before portal upgrades (GAME_DESIGN §3). */
export const BASE_REVIVE_TOKENS = 2;

// ── regions ──────────────────────────────────────────────────────────────────

export type SealState = 'locked' | 'broken' | 'restored';

export interface RegionCard {
  def: RegionDef;
  unlocked: boolean;
  /** German reason while locked. */
  lockedReason?: string;
  seal: SealState;
  sealText: string;
  /** Completed story expeditions / total. */
  done: number;
  total: number;
}

export function expeditionDone(c: CampaignState, exp: StoryExpeditionDef): boolean {
  return c.expeditions.includes(exp.id) || hasFlag(c, exp.completeFlag);
}

/** Regions in campaign order (RegionDef.order). */
export function regionsInOrder(): RegionDef[] {
  return DB.regions.all().slice().sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
}

function regionLockReason(def: RegionDef, ordered: readonly RegionDef[]): string {
  const i = ordered.indexOf(def);
  const prev = i > 0 ? ordered[i - 1] : undefined;
  const last = prev?.expeditions[prev.expeditions.length - 1];
  if (prev && last) return `Noch versiegelt. Schließt zuerst „${last.name}“ (${prev.name}) ab.`;
  if (prev) return `Noch versiegelt. Stellt zuerst das Siegel in ${prev.name} wieder her.`;
  return 'Noch versiegelt. Der Weg öffnet sich im Verlauf der Geschichte.';
}

export function regionCards(c: CampaignState): RegionCard[] {
  const ordered = regionsInOrder();
  return ordered.map((def) => {
    const unlocked = regionUnlocked(c, def.id);
    const done = def.expeditions.filter((e) => expeditionDone(c, e)).length;
    const total = def.expeditions.length;
    const restored = unlocked && (hasFlag(c, `seal_${def.order}_restored`) || regionCompleted(c, def.id));
    const seal: SealState = !unlocked ? 'locked' : restored ? 'restored' : 'broken';
    const card: RegionCard = {
      def,
      unlocked,
      seal,
      sealText: seal === 'locked' ? 'Versiegelt' : seal === 'restored' ? 'Siegel wiederhergestellt' : 'Siegel noch gebrochen',
      done,
      total,
    };
    if (!unlocked) card.lockedReason = regionLockReason(def, ordered);
    return card;
  });
}

// ── expeditions ──────────────────────────────────────────────────────────────

export interface ExpeditionOption {
  /** StoryExpeditionDef id or 'free'. */
  id: string;
  free: boolean;
  /** 1-based position within the region (story expeditions). */
  index: number;
  story: StoryExpeditionDef | null;
  name: string;
  /** Erkundung / Tiefe / Siegel / Freie Expedition. */
  kind: string;
  desc: string;
  available: boolean;
  lockedReason?: string;
  done: boolean;
  /** Enemy level before the difficulty bonus; free expeditions scale with the region's level range. */
  enemyLevel: number;
  /** Upper end of the recommended level range (free expeditions), else equal to enemyLevel. */
  enemyLevelMax: number;
  layers: number | null;
  /** Finale enemy name when the definition is registered. */
  finale: string | null;
  finaleKind: 'miniboss' | 'boss' | null;
  /** Name of the main quest tied to the expedition. */
  questName: string | null;
}

const STAGE_KINDS = ['Erkundung', 'Tiefe', 'Siegel'];

function featureUnlockLevel(building: 'portal' | 'trophy', key: string): number | null {
  const def = DB.hubBuildings.find(building);
  if (!def) return null;
  for (const l of def.levels) if (l.unlocks.includes(key)) return l.level;
  return null;
}

export function expeditionOptions(c: CampaignState, regionId: RegionId): ExpeditionOption[] {
  const region = DB.regions.find(regionId);
  if (!region) return [];
  const out: ExpeditionOption[] = region.expeditions.map((story, i) => {
    const available = expeditionAvailable(c, regionId, story.id);
    const prev = i > 0 ? region.expeditions[i - 1] : undefined;
    const opt: ExpeditionOption = {
      id: story.id,
      free: false,
      index: i + 1,
      story,
      name: story.name,
      kind: STAGE_KINDS[i] ?? (story.finale === 'boss' ? 'Siegel' : 'Etappe'),
      desc: story.desc,
      available,
      done: expeditionDone(c, story),
      enemyLevel: story.enemyLevel,
      enemyLevelMax: story.enemyLevel,
      layers: story.layers,
      finale: DB.enemies.find(story.finaleEnemy)?.name ?? null,
      finaleKind: story.finale,
      questName: DB.quests.find(story.mainQuest)?.name ?? null,
    };
    if (!available) opt.lockedReason = prev ? `Schließt zuerst „${prev.name}“ ab.` : 'Diese Etappe öffnet sich im Verlauf der Geschichte.';
    return opt;
  });
  const freeOk = expeditionAvailable(c, regionId, FREE_EXPEDITION);
  const free: ExpeditionOption = {
    id: FREE_EXPEDITION,
    free: true,
    index: out.length + 1,
    story: null,
    name: 'Freie Expedition',
    kind: 'Endlos · Beutezug',
    desc: `Ein frei gewürfelter Weg durch ${region.name}: keine Story-Räume, dafür jedes Mal eine neue Karte. Ideal, um Ausrüstung und Materialien zu sammeln.`,
    available: freeOk,
    done: false,
    enemyLevel: region.levels[0],
    enemyLevelMax: region.levels[1],
    layers: null,
    finale: null,
    finaleKind: null,
    questName: null,
  };
  if (!freeOk) {
    if (!hasFeature(c, FEATURE.PORTAL_FREE)) {
      const lvl = featureUnlockLevel('portal', FEATURE.PORTAL_FREE);
      free.lockedReason = lvl ? `Erfordert das Expeditionsportal auf Stufe ${lvl}.` : 'Erfordert ein weiter ausgebautes Expeditionsportal.';
    } else free.lockedReason = `Schließt zuerst alle Story-Expeditionen in ${region.name} ab.`;
  }
  out.push(free);
  return out;
}

// ── difficulties ─────────────────────────────────────────────────────────────

export interface DifficultyOption {
  def: DifficultyDef;
  unlocked: boolean;
  lockedReason?: string;
}

export function difficultyOptions(c: CampaignState): DifficultyOption[] {
  return DB.difficulties
    .all()
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((def) => {
      const unlocked = difficultyUnlocked(c, def.id);
      const opt: DifficultyOption = { def, unlocked };
      if (!unlocked) opt.lockedReason = def.ngPlus ? 'Erst nach dem Finale der Geschichte verfügbar.' : 'Wird im Verlauf der Geschichte freigeschaltet.';
      return opt;
    });
}

/** Easiest unlocked difficulty (default selection). */
export function defaultDifficulty(c: CampaignState): string | null {
  return difficultyOptions(c).find((d) => d.unlocked)?.def.id ?? null;
}

// ── modifiers ────────────────────────────────────────────────────────────────

/** Voluntary modifier slots: the difficulty's own plus the portal ladder 'portal.modifiers.<n>'. */
export function modifierSlots(c: CampaignState, difficulty: DifficultyDef | undefined): number {
  if (!difficulty) return 0;
  return Math.max(0, difficulty.modifierSlots) + Math.max(0, featureLevel(c, FEATURE.PORTAL_MODIFIERS, 0));
}

export interface ModifierOption {
  def: ExpeditionModifierDef;
  selected: boolean;
  /** Can be toggled on right now. */
  selectable: boolean;
  /** German reason when it cannot be added. */
  blocked?: string;
}

function conflicts(a: ExpeditionModifierDef, b: ExpeditionModifierDef): boolean {
  return a.id !== b.id && (!!a.excludes?.includes(b.id) || !!b.excludes?.includes(a.id));
}

/**
 * Modifiers offered for a difficulty in a region, sorted by risk then name: NG+ exclusives only on NG+ difficulties,
 * regional ones only where they work (the simulation drops all others).
 */
export function modifierPool(difficulty: DifficultyDef | undefined, regionId: string | null): ExpeditionModifierDef[] {
  const ngPlus = !!difficulty?.ngPlus;
  return DB.modifiers
    .all()
    .filter((m) => (ngPlus || !m.ngPlus) && modifierFitsRegion(m, regionId))
    .slice()
    .sort((a, b) => a.risk - b.risk || a.name.localeCompare(b.name, 'de'));
}

export function modifierOptions(c: CampaignState, difficulty: DifficultyDef | undefined, regionId: string | null, selected: readonly string[]): ModifierOption[] {
  const slots = modifierSlots(c, difficulty);
  const chosen = selected.map((id) => DB.modifiers.find(id)).filter((m): m is ExpeditionModifierDef => !!m);
  return modifierPool(difficulty, regionId).map((def) => {
    const isSelected = selected.includes(def.id);
    const opt: ModifierOption = { def, selected: isSelected, selectable: true };
    if (isSelected) return opt;
    const clash = chosen.find((m) => conflicts(m, def));
    if (clash) {
      opt.selectable = false;
      opt.blocked = `Nicht kombinierbar mit „${clash.name}“.`;
    } else if (chosen.length >= slots) {
      opt.selectable = false;
      opt.blocked = slots === 0 ? 'Auf dieser Schwierigkeit sind keine freiwilligen Modifikatoren möglich.' : 'Alle Modifikator-Plätze sind belegt.';
    }
    return opt;
  });
}

/** Toggle a modifier respecting slots and exclusions. Returns the new selection or a German error. */
export function toggleModifier(c: CampaignState, difficulty: DifficultyDef | undefined, regionId: string | null, selected: readonly string[], id: string): { ok: true; selected: string[] } | { ok: false; error: string } {
  if (selected.includes(id)) return { ok: true, selected: selected.filter((x) => x !== id) };
  const opt = modifierOptions(c, difficulty, regionId, selected).find((o) => o.def.id === id);
  if (!opt) return { ok: false, error: 'Dieser Modifikator steht hier nicht zur Wahl.' };
  if (!opt.selectable) return { ok: false, error: opt.blocked ?? 'Dieser Modifikator kann nicht hinzugefügt werden.' };
  return { ok: true, selected: [...selected, id] };
}

/** Drop selections that are no longer valid after the region or difficulty changed (pool, slots, exclusions). */
export function sanitizeModifiers(c: CampaignState, difficulty: DifficultyDef | undefined, regionId: string | null, selected: readonly string[]): string[] {
  const pool = new Set(modifierPool(difficulty, regionId).map((m) => m.id));
  const slots = modifierSlots(c, difficulty);
  const out: string[] = [];
  for (const id of selected) {
    if (!pool.has(id) || out.length >= slots) continue;
    const def = DB.modifiers.get(id);
    if (out.some((o) => conflicts(DB.modifiers.get(o), def))) continue;
    out.push(id);
  }
  return out;
}

/** Sum of the risk values of the chosen modifiers (0.2 = +20 %). */
export function riskSum(modifierIds: readonly string[]): number {
  let sum = 0;
  for (const id of modifierIds) sum += DB.modifiers.find(id)?.risk ?? 0;
  return sum;
}

export interface RewardPreview {
  /** RunState.expedition.rewardMul the run will start with (forced modifiers come on top). */
  rewardMul: number;
  /** Difficulty and modifiers combined. */
  loot: number;
  xp: number;
  gold: number;
}

/**
 * Loot quality factor of a difficulty. The difficulty content stores `lootQuality` as a bonus on top of the
 * base quality (Wanderer 0, Veteran 0.25 …), so the factor is 1 + bonus.
 */
export function lootFactor(difficulty: DifficultyDef | undefined): number {
  return 1 + Math.max(0, difficulty?.lootQuality ?? 0);
}

export function rewardPreview(difficulty: DifficultyDef | undefined, modifierIds: readonly string[]): RewardPreview {
  const risk = riskSum(modifierIds);
  const mul = runRewardMul(risk, difficulty);
  return { rewardMul: mul, loot: lootFactor(difficulty) * (1 + risk), xp: (difficulty?.xpMul ?? 1) * mul, gold: (difficulty?.goldMul ?? 1) * mul };
}

// ── selection & setup ────────────────────────────────────────────────────────

export interface PortalSelection {
  regionId: RegionId | null;
  expeditionId: string | null;
  difficultyId: string | null;
  modifiers: string[];
}

export const PORTAL_STEPS = ['region', 'expedition', 'difficulty', 'modifiers', 'summary'] as const;
export type PortalStep = (typeof PORTAL_STEPS)[number];
export const STEP_LABELS: Record<PortalStep, string> = { region: 'Gebiet', expedition: 'Expedition', difficulty: 'Schwierigkeit', modifiers: 'Modifikatoren', summary: 'Aufbruch' };

/** German reason why the selection cannot leave `step` yet, or null when the step is complete. */
export function stepError(c: CampaignState, sel: PortalSelection, step: PortalStep): string | null {
  if (step === 'region') {
    if (!sel.regionId) return 'Wählt zuerst ein Gebiet.';
    if (!regionUnlocked(c, sel.regionId)) return 'Dieses Gebiet ist noch versiegelt.';
    return null;
  }
  if (step === 'expedition') {
    if (!sel.regionId || !sel.expeditionId) return 'Wählt zuerst eine Expedition.';
    if (!expeditionAvailable(c, sel.regionId, sel.expeditionId)) return 'Diese Expedition ist noch nicht verfügbar.';
    return null;
  }
  if (step === 'difficulty') {
    if (!sel.difficultyId) return 'Wählt zuerst eine Schwierigkeit.';
    if (!difficultyUnlocked(c, sel.difficultyId)) return 'Diese Schwierigkeit ist noch nicht freigeschaltet.';
    return null;
  }
  if (step === 'modifiers') {
    const diff = DB.difficulties.find(sel.difficultyId);
    if (sel.modifiers.length > modifierSlots(c, diff)) return 'Es sind mehr Modifikatoren gewählt, als Plätze frei sind.';
    for (const id of sel.modifiers) {
      const def = DB.modifiers.find(id);
      if (!def) return 'Ein gewählter Modifikator ist unbekannt.';
      if (!modifierFitsRegion(def, sel.regionId)) return `„${def.name}“ wirkt in diesem Gebiet nicht.`;
    }
    return null;
  }
  return null;
}

/** First step (in flow order) that is not complete, or null when the setup may start. */
export function firstOpenStep(c: CampaignState, sel: PortalSelection): PortalStep | null {
  for (const step of PORTAL_STEPS) if (stepError(c, sel, step)) return step;
  return null;
}

/** Build the ExpeditionSetup for a complete selection (throws on an incomplete one — check firstOpenStep). */
export function makeSetup(sel: PortalSelection, seed: number): ExpeditionSetup {
  if (!sel.regionId || !sel.expeditionId || !sel.difficultyId) throw new Error('incomplete portal selection');
  return {
    regionId: sel.regionId,
    expeditionId: sel.expeditionId,
    difficulty: sel.difficultyId,
    modifiers: sel.modifiers.slice(),
    seed: seed >>> 0,
    ngPlus: !!DB.difficulties.find(sel.difficultyId)?.ngPlus,
  };
}

/** Selection the portal opens with: the furthest unlocked region and its next open story expedition. */
export function initialSelection(c: CampaignState): PortalSelection {
  const cards = regionCards(c).filter((r) => r.unlocked);
  const region = cards.find((r) => r.seal === 'broken') ?? cards[cards.length - 1] ?? null;
  let expeditionId: string | null = null;
  if (region) {
    const opts = expeditionOptions(c, region.def.id);
    expeditionId = (opts.find((o) => o.available && !o.done && !o.free) ?? opts.find((o) => o.available))?.id ?? null;
  }
  return { regionId: region?.def.id ?? null, expeditionId, difficultyId: defaultDifficulty(c), modifiers: [] };
}

// ── summary ──────────────────────────────────────────────────────────────────

export type LevelVerdict = 'over' | 'ok' | 'risky' | 'under';

export interface SetupSummary {
  region: RegionDef | null;
  expedition: ExpeditionOption | null;
  difficulty: DifficultyDef | null;
  modifiers: ExpeditionModifierDef[];
  /** Recommended character level range after the difficulty's level bonus. */
  recommended: [number, number];
  reward: RewardPreview;
  forcedModifiers: number;
  /** Seelenfunken this expedition starts with (see startSparks). */
  reviveTokens: number;
}

/** Who sets out: decides how many Seelenfunken the run starts with. */
export interface Party {
  /** Two connected players. Alone there is one Seelenfunke less, but it works by itself ("Letzter Funke"). */
  coop: boolean;
  /** RunState.startSparks of the running session (counts the talents of both players). */
  sparks?: RunState['startSparks'];
}

/** Seelenfunken an expedition starts with — the number the simulation will use. */
export function startSparks(c: CampaignState, party: Party, modifierIds: readonly string[] = []): number {
  const portal = featureLevel(c, FEATURE.PORTAL_SPARKS, BASE_REVIVE_TOKENS);
  let n = party.sparks ? (party.coop ? party.sparks.coop : party.sparks.solo) : party.coop ? portal : portal - 1;
  for (const id of modifierIds) {
    const def = DB.modifiers.find(id);
    if (def?.script === 'mod_fewer_sparks') n -= def.params?.sparks ?? 1;
  }
  return Math.max(0, n);
}

export function summarize(c: CampaignState, setup: Pick<ExpeditionSetup, 'regionId' | 'expeditionId' | 'difficulty' | 'modifiers'>, party: Party): SetupSummary {
  const region = DB.regions.find(setup.regionId) ?? null;
  const expedition = region ? (expeditionOptions(c, region.id).find((o) => o.id === setup.expeditionId) ?? null) : null;
  const difficulty = DB.difficulties.find(setup.difficulty) ?? null;
  const bonus = difficulty?.enemyLevelBonus ?? 0;
  // what the host would drop does not count (a proposal of the partner may carry anything)
  const modifiers = setup.modifiers.map((id) => DB.modifiers.find(id)).filter((m): m is ExpeditionModifierDef => !!m && modifierFitsRegion(m, setup.regionId));
  const modifierIds = modifiers.map((m) => m.id);
  const lo = Math.max(1, Math.round((expedition?.enemyLevel ?? region?.levels[0] ?? 1) + bonus));
  const hi = Math.max(lo, Math.round((expedition?.enemyLevelMax ?? region?.levels[1] ?? lo) + bonus));
  return {
    region,
    expedition,
    difficulty,
    modifiers,
    recommended: [lo, hi],
    reward: rewardPreview(difficulty ?? undefined, modifierIds),
    forcedModifiers: difficulty?.forcedModifiers ?? 0,
    reviveTokens: startSparks(c, party, modifierIds),
  };
}

/** How a character level compares to the recommended range. */
export function levelVerdict(level: number, recommended: [number, number]): LevelVerdict {
  if (level >= recommended[1] + 3) return 'over';
  if (level >= recommended[0]) return 'ok';
  if (level >= recommended[0] - 2) return 'risky';
  return 'under';
}

export const VERDICT_TEXT: Record<LevelVerdict, string> = { over: 'Überlegen', ok: 'Gut gerüstet', risky: 'Riskant', under: 'Zu niedrig' };

export interface ElixirInfo {
  slots: number;
  active: { id: string; name: string; icon: string }[];
}

export function elixirInfo(profile: Profile): ElixirInfo {
  return {
    slots: elixirSlots(profile),
    active: profile.activeElixirs.map((id) => {
      const def = DB.consumables.find(id);
      return { id, name: def?.name ?? id, icon: def?.icon ?? 'elixir' };
    }),
  };
}

/** Same setup (ignoring the seed)? Used to tell whether a pending proposal still matches the local selection. */
export function sameSetup(a: ExpeditionSetup, b: ExpeditionSetup): boolean {
  return a.regionId === b.regionId && a.expeditionId === b.expeditionId && a.difficulty === b.difficulty && a.modifiers.length === b.modifiers.length && a.modifiers.every((m) => b.modifiers.includes(m));
}

// ── co-op proposal ───────────────────────────────────────────────────────────

export type ProposalMode = 'none' | 'mine' | 'theirs' | 'departing';

export interface ProposalView {
  mode: ProposalMode;
  setup: ExpeditionSetup | null;
  /** Ready flags as [local, partner]. */
  localReady: boolean;
  partnerReady: boolean;
}

/**
 * What the portal shows about a pending start. `serverProposal` is the session's pending proposal
 * (GameClient.proposal, which carries its own ready flags; older hosts mirror it in RunState.proposal + RunState.ready),
 * `ownPending` the setup this device requested and that has not started yet (covers the moment before the host
 * answers, and solo).
 */
export function proposalView(o: {
  serverProposal: { setup: ExpeditionSetup; by: number; ready?: readonly [boolean, boolean] } | null | undefined;
  ownPending: ExpeditionSetup | null;
  localIndex: number;
  coop: boolean;
  ready: readonly [boolean, boolean] | null;
}): ProposalView {
  const ready = o.serverProposal?.ready ?? o.ready;
  const localReady = !!ready?.[o.localIndex];
  const partnerReady = !!ready?.[1 - o.localIndex];
  if (o.serverProposal) {
    const mine = o.serverProposal.by === o.localIndex;
    return { mode: mine ? 'mine' : 'theirs', setup: o.serverProposal.setup, localReady: mine ? true : localReady, partnerReady: mine ? partnerReady : true };
  }
  if (o.ownPending) return { mode: o.coop ? 'mine' : 'departing', setup: o.ownPending, localReady: true, partnerReady: false };
  return { mode: 'none', setup: null, localReady: false, partnerReady: false };
}

/** Next portal level that raises the Seelenfunken count and by how many, for the summary hint. */
export function nextSparkUpgrade(c: CampaignState): { level: number; more: number } | null {
  const def = DB.hubBuildings.find('portal');
  if (!def) return null;
  const current = Math.max(BASE_REVIVE_TOKENS, featureLevel(c, FEATURE.PORTAL_SPARKS, BASE_REVIVE_TOKENS));
  const have = c.hubLevels.portal ?? 0;
  const prefix = FEATURE.PORTAL_SPARKS + '.';
  for (const l of def.levels.slice().sort((a, b) => a.level - b.level)) {
    if (l.level <= have) continue;
    for (const key of l.unlocks) {
      if (!key.startsWith(prefix)) continue;
      const n = Number(key.slice(prefix.length));
      if (Number.isFinite(n) && n > current) return { level: l.level, more: n - current };
    }
  }
  return null;
}
