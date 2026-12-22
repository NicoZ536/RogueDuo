/**
 * Shared collectors for the story validation tests (docs/STORY_BIBLE.md is the specification).
 *
 * Importing this module registers the story content, the progression content (achievements / cosmetics), the items
 * content (reward targets), the hub content and every region module that registers itself (enemies + world). The
 * Flüsterwald enemies are not written yet and world/fluesterwald has no registering index; for them (and for every
 * story field a region def does not carry yet) the convention of STORY_BIBLE §16.3 / docs/STORY_INDEX.md
 * ("Für den Lead") applies.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import '../../../../src/data/content/items';
import '../../../../src/data/content/hub';
import '../../../../src/data/content/enemies/aschelande';
import '../../../../src/data/content/enemies/versunkenes_reich';
import '../../../../src/data/content/enemies/frostkrone';
import '../../../../src/data/content/enemies/vergessene_wueste';
import '../../../../src/data/content/enemies/abgrund';
import '../../../../src/data/content/enemies/finsternis';
import '../../../../src/data/content/world/aschelande';
import '../../../../src/data/content/world/versunkenes_reich';
import '../../../../src/data/content/world/frostkrone';
import '../../../../src/data/content/world/vergessene_wueste';
import '../../../../src/data/content/world/abgrund';
import '../../../../src/data/content/world/finsternis';
import '../../../../src/data/content/story';
import '../../../../src/data/content/progression';
import { DB, isBossDef } from '../../../../src/data/registry';
import type { CutsceneDef, DialogChoice, DialogDef, QuestDef, QuestObjective, RewardDef } from '../../../../src/data/types';
import { REGION_IDS } from '../../../../src/shared/ids';
import type { RegionId } from '../../../../src/shared/ids';
import { HUB_VISITORS } from '../../../../src/sim/world/hub_layout';

export { DB };

// ─────────────────────────────────────────────────────────────────────────────
// Fixed vocabulary of the bible
// ─────────────────────────────────────────────────────────────────────────────

/** Region short codes in play order (STORY_BIBLE §5). */
export const CHAPTERS: readonly { k: string; region: RegionId; boss: string; wardens: [string, string]; seal: number }[] = [
  { k: 'fw', region: 'fluesterwald', boss: 'boss_waldhueter', wardens: ['fw_mb_dornenkoenigin', 'fw_mb_hohler_ritter'], seal: 1 },
  { k: 'al', region: 'aschelande', boss: 'boss_malgrath', wardens: ['al_mb_schlackenbestie', 'al_mb_aschepriester'], seal: 2 },
  { k: 'vr', region: 'versunkenes_reich', boss: 'boss_letzter_koenig', wardens: ['vr_mb_gezeitenwaechter', 'vr_mb_ertrunkene_hofdame'], seal: 3 },
  { k: 'fk', region: 'frostkrone', boss: 'boss_ylvara', wardens: ['fk_mb_frostwyrm', 'fk_mb_eisgardist'], seal: 4 },
  { k: 'vw', region: 'vergessene_wueste', boss: 'boss_sandverschlinger', wardens: ['vw_mb_grabwaechter', 'vw_mb_skarabaeenmutter'], seal: 5 },
  { k: 'ab', region: 'abgrund', boss: 'boss_stimme_der_leere', wardens: ['ab_mb_risswandler', 'ab_mb_spiegelzwilling'], seal: 6 },
  { k: 'fi', region: 'finsternis', boss: 'boss_nharos', wardens: ['fi_mb_seelenrichter', 'fi_mb_knochenkoloss'], seal: 7 },
];

/** `sprecherKurz` of the two bosses whose short name differs from the id (STORY_BIBLE §0.3). */
const BOSS_SHORT: Record<string, string> = { boss_letzter_koenig: 'koenig', boss_stimme_der_leere: 'stimme' };

export function speakerShort(speaker: string): string {
  if (speaker.startsWith('npc_')) return speaker.slice(4);
  if (speaker.startsWith('boss_')) return BOSS_SHORT[speaker] ?? speaker.slice(5);
  const mb = speaker.indexOf('_mb_');
  if (mb >= 0) return speaker.slice(mb + 4);
  return speaker;
}

/** The seven hub NPCs are always present; the others are met in the field or need a decision flag in the hub. */
export const HUB_NPCS = ['npc_brannok', 'npc_ysolde', 'npc_orrin', 'npc_selma', 'npc_reva', 'npc_ilm', 'npc_fenn'];
/** Flag an NPC needs before the players can talk to it at all (STORY_BIBLE §17.6). */
export const NPC_PRESENCE_FLAG: Readonly<Record<string, string>> = Object.fromEntries(HUB_VISITORS.map((v) => [v.npc, v.flag]));
/** Merchant rooms count as a talk with the travelling merchant (src/sim/expedition/services.ts). */
const MERCHANT_NPC = 'npc_quendel';
/** Flags the hub scene sets after its own scenes (src/sim/scenes/hub.ts HUB_STORY). */
export const HUB_STORY_FLAGS: Readonly<Record<string, string>> = { cs_prolog: 'story_prolog_seen', cs_ngplus_intro: 'story_ngplus_intro_seen' };

/**
 * Cutscenes the app starts itself, without a data reference (documented in docs/STORY_INDEX.md, "Für den Lead"):
 * new game, after an ending cutscene, first hub visit in NG+.
 */
export const ENGINE_CUTSCENES = ['cs_prolog', 'cs_epilog', 'cs_ngplus_intro'];

/** Warden intro cutscene by convention; the region enemy defs point to it through EnemyDef.introCutscene. */
export const wardenIntroCutscene = (enemyId: string): string => `cs_${enemyId}_intro`;

/** Decision-dependent ending scenes of fi_exp3 (StoryExpeditionDef.outroVariants; the region def is wired by the lead). */
export const ENDING_VARIANTS: readonly { flag: string; cutscene: string }[] = [
  { flag: 'ending_morgengrauen', cutscene: 'cs_ending_morgengrauen' },
  { flag: 'ending_durchlass', cutscene: 'cs_ending_durchlass' },
  { flag: 'ending_eins', cutscene: 'cs_ending_eins' },
  { flag: 'ending_siegel', cutscene: 'cs_ending_siegel' },
];

// ─────────────────────────────────────────────────────────────────────────────
// Region data (registered modules, with the documented fallback for regions not written yet)
// ─────────────────────────────────────────────────────────────────────────────

export interface ExpeditionModel {
  id: string;
  k: string;
  n: number;
  region: RegionId;
  requiresFlag?: string;
  completeFlag: string;
  introCutscene?: string;
  outroCutscene?: string;
  outroVariants: { flag: string; cutscene: string }[];
  storyBeats: string[];
  mainQuest: string;
  finaleEnemy: string;
  /** false = derived from the bible because the region module does not exist yet. */
  registered: boolean;
}

function docText(name: string): string {
  return readFileSync(fileURLToPath(new URL(`../../../../docs/${name}`, import.meta.url)), 'utf8');
}

/** Every backticked id in the two id documents that looks like an enemy id (`<k>_<name>` or `boss_<name>`). */
function documentedEnemyIds(): Set<string> {
  const out = new Set<string>();
  const text = docText('CONTENT_IDS.md') + '\n' + docText('REGION_BRIEFS.md');
  for (const m of text.matchAll(/`((?:fw|al|vr|fk|vw|ab|fi)_[a-z0-9_]+|boss_[a-z0-9_]+)`/g)) out.add(m[1] as string);
  return out;
}

const DOC_ENEMY_IDS = documentedEnemyIds();

/** Is this a known enemy id? Registered defs win; regions without a module fall back to the id documents. */
export function enemyExists(id: string): boolean {
  if (DB.enemies.has(id)) return true;
  const prefix = id.startsWith('boss_') ? 'boss' : id.split('_')[0];
  const regionHasModule = DB.enemies.all().some((e) => e.id.startsWith(prefix + '_') && prefix !== 'boss');
  if (prefix === 'boss') return DOC_ENEMY_IDS.has(id);
  return !regionHasModule && DOC_ENEMY_IDS.has(id);
}

export function regionOfEnemy(id: string): RegionId | undefined {
  const boss = CHAPTERS.find((c) => c.boss === id);
  if (boss) return boss.region;
  const k = id.split('_')[0];
  return CHAPTERS.find((c) => c.k === k)?.region;
}

export function buildExpeditions(): ExpeditionModel[] {
  const out: ExpeditionModel[] = [];
  CHAPTERS.forEach((c, ci) => {
    const region = DB.regions.find(c.region);
    for (let n = 1; n <= 3; n++) {
      const id = `${c.k}_exp${n}`;
      const reg = region?.expeditions.find((e) => e.id === id);
      const prev = CHAPTERS[ci - 1];
      const conventionRequires =
        n > 1 ? `exp_${c.k}_exp${n - 1}_done` : c.k === 'fi' ? 'story_ilm_gestanden' : prev ? `region_${c.region}_unlocked` : undefined;
      out.push({
        id,
        k: c.k,
        n,
        region: c.region,
        requiresFlag: reg ? reg.requiresFlag : conventionRequires,
        completeFlag: reg?.completeFlag ?? `exp_${id}_done`,
        introCutscene: reg ? reg.introCutscene : `cs_${id}_intro`,
        outroCutscene: reg ? reg.outroCutscene : `cs_${id}_outro`,
        outroVariants: reg?.outroVariants ?? [],
        storyBeats: reg?.storyBeats ?? [`sb_${c.k}_${2 * n - 1}`, `sb_${c.k}_${2 * n}`],
        mainQuest: reg?.mainQuest ?? `mq_${c.k}_${n}`,
        finaleEnemy: reg?.finaleEnemy ?? (n === 3 ? c.boss : (c.wardens[n - 1] as string)),
        registered: !!reg,
      });
    }
  });
  return out;
}

/**
 * Cutscenes that still have to be wired into enemy data owned by the region engineers (docs/STORY_INDEX.md,
 * "Für den Lead"): the optional phase scenes of Nharos (BossDef.phases[n].onEnter.cutscene).
 */
export const PENDING_ENEMY_CUTSCENES: Readonly<Record<string, readonly string[]>> = {
  boss_nharos: ['cs_boss_nharos_phase2', 'cs_boss_nharos_phase3', 'cs_boss_nharos_phase4'],
};

/** Cutscenes an enemy brings along: registered fields plus the warden convention and the pending wiring. */
export function enemyCutscenes(enemyId: string): string[] {
  const out = new Set<string>();
  const def = DB.enemies.find(enemyId);
  if (def?.introCutscene) out.add(def.introCutscene);
  if (def && isBossDef(def)) {
    if (def.deathCutscene) out.add(def.deathCutscene);
    for (const p of def.phases) if (p.onEnter?.cutscene) out.add(p.onEnter.cutscene);
  }
  if (enemyId.includes('_mb_')) out.add(wardenIntroCutscene(enemyId));
  for (const id of PENDING_ENEMY_CUTSCENES[enemyId] ?? []) out.add(id);
  if (enemyId.startsWith('boss_')) {
    out.add(`cs_${enemyId}_intro`);
    out.add(`cs_${enemyId}_death`);
  }
  for (const id of [...out]) {
    const repeat = DB.cutscenes.find(id)?.repeatWith;
    if (repeat) out.add(repeat);
  }
  return [...out];
}

// ─────────────────────────────────────────────────────────────────────────────
// Flag bookkeeping
// ─────────────────────────────────────────────────────────────────────────────

export interface FlagUse {
  flag: string;
  /** Human readable location, e.g. "dialog dlg_x choice 2". */
  where: string;
}

function rewardFlags(r: RewardDef | undefined): string[] {
  return r?.flags ?? [];
}

/** Every place that sets a flag. */
export function flagSetters(): FlagUse[] {
  const out: FlagUse[] = [];
  const add = (flags: readonly string[] | undefined, where: string): void => {
    for (const flag of flags ?? []) out.push({ flag, where });
  };
  for (const d of DB.dialogs.all()) {
    add(d.setFlags, `dialog ${d.id}`);
    (d.choices ?? []).forEach((c, i) => {
      add(c.setFlags, `dialog ${d.id} choice ${i + 1}`);
      add(rewardFlags(c.reward), `dialog ${d.id} choice ${i + 1} reward`);
    });
  }
  for (const b of DB.storyBeats.all()) add(b.setFlags, `beat ${b.id}`);
  for (const q of DB.quests.all()) {
    add(q.completeFlags, `quest ${q.id}`);
    add(rewardFlags(q.rewards), `quest ${q.id} reward`);
  }
  for (const e of DB.events.all())
    e.options.forEach((o, oi) =>
      o.outcomes.forEach((oc, ci) => {
        add(oc.setFlags, `event ${e.id} option ${oi + 1} outcome ${ci + 1}`);
        add(rewardFlags(oc.reward), `event ${e.id} option ${oi + 1} outcome ${ci + 1} reward`);
      }),
    );
  for (const a of DB.achievements.all()) add(rewardFlags(a.reward), `achievement ${a.id} reward`);
  for (const x of buildExpeditions()) out.push({ flag: x.completeFlag, where: `expedition ${x.id}` });
  for (const [cs, flag] of Object.entries(HUB_STORY_FLAGS)) out.push({ flag, where: `hub scene ${cs}` });
  return out;
}

/** Every place that reads a flag (gates content on it). */
export function flagReaders(): FlagUse[] {
  const out: FlagUse[] = [];
  const add = (flag: string | undefined, where: string): void => {
    if (flag) out.push({ flag, where });
  };
  for (const d of DB.dialogs.all())
    (d.choices ?? []).forEach((c, i) => {
      add(c.requiresFlag, `dialog ${d.id} choice ${i + 1}`);
      add(c.notFlag, `dialog ${d.id} choice ${i + 1} (notFlag)`);
    });
  for (const n of DB.npcs.all())
    for (const ref of n.dialogs) {
      add(ref.requiresFlag, `npc ${n.id} → ${ref.id}`);
      add(ref.notFlag, `npc ${n.id} → ${ref.id} (notFlag)`);
    }
  for (const l of DB.lore.all()) add(l.unlockFlag, `lore ${l.id}`);
  for (const q of DB.quests.all()) {
    add(q.requiresFlag, `quest ${q.id}`);
    for (const o of q.objectives) if (o.t === 'flag') add(o.flag, `quest ${q.id} objective`);
  }
  for (const e of DB.events.all()) {
    add(e.requiresFlag, `event ${e.id}`);
    e.options.forEach((o, oi) => add(o.requiresFlag, `event ${e.id} option ${oi + 1}`));
  }
  for (const a of DB.achievements.all()) if (a.objective.t === 'flag') add(a.objective.flag, `achievement ${a.id}`);
  for (const b of DB.hubBuildings.all()) for (const lv of b.levels) add(lv.requiresFlag, `hub ${b.id} level ${lv.level}`);
  for (const x of buildExpeditions()) {
    add(x.requiresFlag, `expedition ${x.id}`);
    for (const v of x.outroVariants) add(v.flag, `expedition ${x.id} outro variant`);
  }
  for (const v of ENDING_VARIANTS) add(v.flag, `ending variant ${v.cutscene}`);
  for (const r of DB.regions.all()) add(r.unlockFlag, `region ${r.id}`);
  for (const [npc, flag] of Object.entries(NPC_PRESENCE_FLAG)) add(flag, `presence of ${npc}`);
  return out;
}

/** Every RewardDef of the story data with its location. */
export function allRewards(): { where: string; reward: RewardDef }[] {
  const out: { where: string; reward: RewardDef }[] = [];
  for (const d of DB.dialogs.all()) (d.choices ?? []).forEach((c, i) => c.reward && out.push({ where: `dialog ${d.id} choice ${i + 1}`, reward: c.reward }));
  for (const q of DB.quests.all()) out.push({ where: `quest ${q.id}`, reward: q.rewards });
  for (const e of DB.events.all())
    e.options.forEach((o, oi) => o.outcomes.forEach((oc, ci) => oc.reward && out.push({ where: `event ${e.id} option ${oi + 1} outcome ${ci + 1}`, reward: oc.reward })));
  for (const a of DB.achievements.all()) if (a.reward) out.push({ where: `achievement ${a.id}`, reward: a.reward });
  return out;
}

/** Lore ids that a story beat or a reward hands out (everything else is a random find or flag-unlocked). */
export function handedOutLore(): Set<string> {
  const out = new Set<string>();
  for (const b of DB.storyBeats.all()) for (const l of b.lore ?? []) out.add(l);
  for (const { reward } of allRewards()) for (const l of reward.lore ?? []) out.add(l);
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Reachability: what can a campaign actually reach, starting with no flags?
// ─────────────────────────────────────────────────────────────────────────────

export interface Reach {
  flags: Set<string>;
  dialogs: Set<string>;
  cutscenes: Set<string>;
  beats: Set<string>;
  events: Set<string>;
  lore: Set<string>;
  expeditions: Set<string>;
  questsAvailable: Set<string>;
  questsDone: Set<string>;
  cosmetics: Set<string>;
  achievements: Set<string>;
}

/**
 * Fixpoint over the whole story data. Deliberately optimistic about gameplay (every fight can be won, every random
 * find is found) and strict about data: content only counts as reached through a reference whose flags are set.
 */
export function computeReach(): Reach {
  const r: Reach = {
    flags: new Set(),
    dialogs: new Set(),
    cutscenes: new Set(),
    beats: new Set(),
    events: new Set(),
    lore: new Set(),
    expeditions: new Set(),
    questsAvailable: new Set(),
    questsDone: new Set(),
    cosmetics: new Set(),
    achievements: new Set(),
  };
  const expeditions = buildExpeditions();
  let changed = true;
  const mark = (set: Set<string>, id: string): boolean => {
    if (set.has(id)) return false;
    set.add(id);
    changed = true;
    return true;
  };
  const has = (flag: string | undefined): boolean => !flag || r.flags.has(flag);
  const setFlags = (flags: readonly string[] | undefined): void => {
    for (const f of flags ?? []) mark(r.flags, f);
  };
  const grant = (rw: RewardDef | undefined): void => {
    if (!rw) return;
    setFlags(rw.flags);
    for (const l of rw.lore ?? []) mark(r.lore, l);
    for (const c of rw.cosmetics ?? []) mark(r.cosmetics, c);
  };
  const regionOpen = (region: RegionId | undefined): boolean =>
    !region || expeditions.some((x) => x.region === region && r.expeditions.has(x.id));

  const playDialog = (id: string): void => {
    const d = DB.dialogs.find(id);
    if (!d) return;
    mark(r.dialogs, id);
    setFlags(d.setFlags);
    for (const c of d.choices ?? []) {
      if (!has(c.requiresFlag)) continue;
      setFlags(c.setFlags);
      grant(c.reward);
      if (c.next && !r.dialogs.has(c.next)) playDialog(c.next);
      else if (c.next) playDialogChoicesOnly(c.next);
    }
  };
  /** Re-evaluates choices of an already reached dialog (flags may have changed since). */
  const playDialogChoicesOnly = (id: string, seen = new Set<string>()): void => {
    if (seen.has(id)) return;
    seen.add(id);
    const d = DB.dialogs.find(id);
    if (!d) return;
    for (const c of d.choices ?? []) {
      if (!has(c.requiresFlag)) continue;
      setFlags(c.setFlags);
      grant(c.reward);
      if (c.next) {
        if (!r.dialogs.has(c.next)) playDialog(c.next);
        else playDialogChoicesOnly(c.next, seen);
      }
    }
  };
  const playCutscene = (id: string | undefined): void => {
    if (!id) return;
    const c = DB.cutscenes.find(id);
    if (!c) return;
    mark(r.cutscenes, id);
    for (const s of c.steps) if (s.t === 'dialog') playDialog(s.id);
  };
  const npcPresent = (npc: string): boolean => has(NPC_PRESENCE_FLAG[npc]);

  const objectiveOk = (o: QuestObjective): boolean => {
    switch (o.t) {
      case 'kill':
        return o.enemy ? regionOpen(regionOfEnemy(o.enemy)) : regionOpen(o.region);
      case 'boss': {
        const c = CHAPTERS.find((x) => x.boss === o.boss);
        return !!c && r.expeditions.has(`${c.k}_exp3`);
      }
      case 'expedition':
        return o.expedition ? r.expeditions.has(o.expedition) : regionOpen(o.region);
      case 'room':
        return regionOpen(o.region);
      case 'lore':
        return (o.ids ?? []).every((id) => r.lore.has(id)) && (o.count ?? 0) <= r.lore.size;
      case 'talk':
        // story beats are no 'talk': somebody has to stand in the refuge or behind a counter
        return (HUB_NPCS.includes(o.npc) || o.npc === MERCHANT_NPC || NPC_PRESENCE_FLAG[o.npc] !== undefined) && npcPresent(o.npc);
      case 'flag':
        return r.flags.has(o.flag);
      case 'event':
        return r.events.has(o.event);
      default:
        return true;
    }
  };

  const mainQuestIds = new Set(expeditions.map((x) => x.mainQuest));
  const questAvailable = (q: QuestDef): boolean => {
    if (!has(q.requiresFlag)) return false;
    if (q.requiresQuest && !r.questsDone.has(q.requiresQuest)) return false;
    if (q.ngPlus && !r.flags.has('ngplus_unlocked')) return false;
    if (q.giver && DB.npcs.has(q.giver) && !npcPresent(q.giver)) return false;
    if (mainQuestIds.has(q.id)) {
      const x = expeditions.find((e) => e.mainQuest === q.id);
      if (x && !r.expeditions.has(x.id)) return false;
    }
    return true;
  };

  const handedOut = handedOutLore();
  let guard = 0;
  while (changed && guard++ < 200) {
    changed = false;

    for (const id of ENGINE_CUTSCENES) {
      if (id === 'cs_ngplus_intro' && !r.flags.has('ngplus_unlocked')) continue;
      if (id === 'cs_epilog' && ![...r.flags].some((f) => f.startsWith('ending_'))) continue;
      playCutscene(id);
      if (HUB_STORY_FLAGS[id]) mark(r.flags, HUB_STORY_FLAGS[id] as string);
    }

    // Expeditions, their staging and their finale.
    for (const x of expeditions) {
      const region = DB.regions.find(x.region);
      const regionUnlocked = !region?.unlockFlag || r.flags.has(region.unlockFlag);
      if (!regionUnlocked || !has(x.requiresFlag)) continue;
      mark(r.expeditions, x.id);
      playCutscene(x.introCutscene);
      for (const bid of x.storyBeats) {
        const b = DB.storyBeats.find(bid);
        if (!b) continue;
        mark(r.beats, bid);
        playCutscene(b.cutscene);
        if (b.dialog) playDialog(b.dialog);
        for (const l of b.lore ?? []) mark(r.lore, l);
        setFlags(b.setFlags);
      }
      const finale = DB.enemies.find(x.finaleEnemy);
      for (const cs of enemyCutscenes(x.finaleEnemy)) playCutscene(cs);
      if (finale?.introDialog) playDialog(finale.introDialog);
      mark(r.flags, x.completeFlag);
      playCutscene(x.outroCutscene);
      for (const v of [...x.outroVariants, ...(x.id === 'fi_exp3' ? ENDING_VARIANTS : [])]) if (r.flags.has(v.flag)) playCutscene(v.cutscene);
    }

    // Talking to NPCs.
    for (const n of DB.npcs.all()) {
      if (!npcPresent(n.id)) continue;
      for (const ref of n.dialogs) if (has(ref.requiresFlag)) playDialog(ref.id);
    }

    // Lore: flag unlocks; entries nothing hands out are random finds (lore_tablet / memory_echo) of their region or,
    // in NG+, of any region. That each entry really has such a source is proven in sources.test.ts.
    for (const l of DB.lore.all()) {
      if (l.unlockFlag) {
        if (r.flags.has(l.unlockFlag)) mark(r.lore, l.id);
      } else if (handedOut.has(l.id)) {
        continue;
      } else if (l.ngPlus) {
        if (r.flags.has('ngplus_unlocked') && regionOpen(l.region)) mark(r.lore, l.id);
      } else if (regionOpen(l.region)) mark(r.lore, l.id);
    }

    // Event rooms.
    for (const e of DB.events.all()) {
      if (!has(e.requiresFlag) || !regionOpen(e.region)) continue;
      mark(r.events, e.id);
      for (const o of e.options) {
        if (!has(o.requiresFlag)) continue;
        for (const oc of o.outcomes) {
          setFlags(oc.setFlags);
          grant(oc.reward);
        }
      }
    }

    // Quests.
    for (const q of DB.quests.all()) {
      if (!questAvailable(q)) continue;
      mark(r.questsAvailable, q.id);
      if (r.questsDone.has(q.id) || !q.objectives.every(objectiveOk)) continue;
      mark(r.questsDone, q.id);
      setFlags(q.completeFlags);
      grant(q.rewards);
      if (q.completeDialog) playDialog(q.completeDialog);
    }

    // Achievements.
    for (const a of DB.achievements.all()) {
      if (r.achievements.has(a.id) || !objectiveOk(a.objective)) continue;
      mark(r.achievements, a.id);
      grant(a.reward);
    }

    // Dialog choices gated by flags that were set later in this pass.
    for (const id of [...r.dialogs]) playDialogChoicesOnly(id);
  }
  return r;
}

// ─────────────────────────────────────────────────────────────────────────────
// Text and voice collection
// ─────────────────────────────────────────────────────────────────────────────

export interface TextEntry {
  where: string;
  text: string;
}

/** Every player-visible German string of the story data. */
export function allTexts(): TextEntry[] {
  const out: TextEntry[] = [];
  const add = (where: string, text: string | undefined): void => {
    if (text !== undefined) out.push({ where, text });
  };
  const objectiveText = (where: string, o: QuestObjective): void => add(`${where} objective`, o.text);
  for (const d of DB.dialogs.all()) {
    d.lines.forEach((l, i) => add(`dialog ${d.id} line ${i + 1}`, l.text));
    (d.choices ?? []).forEach((c, i) => {
      add(`dialog ${d.id} choice ${i + 1}`, c.text);
      add(`dialog ${d.id} choice ${i + 1} consequence`, c.consequence);
    });
  }
  for (const c of DB.cutscenes.all()) {
    add(`cutscene ${c.id} name`, c.name);
    c.steps.forEach((s, i) => {
      if (s.t === 'line') add(`cutscene ${c.id} step ${i + 1}`, s.text);
      if (s.t === 'title') {
        add(`cutscene ${c.id} step ${i + 1} title`, s.text);
        add(`cutscene ${c.id} step ${i + 1} sub`, s.sub);
      }
    });
  }
  for (const n of DB.npcs.all()) {
    add(`npc ${n.id} name`, n.name);
    add(`npc ${n.id} title`, n.title);
    add(`npc ${n.id} desc`, n.desc);
    add(`npc ${n.id} voiceProfile`, n.voiceProfile);
    (n.barks ?? []).forEach((b, i) => add(`npc ${n.id} bark ${i + 1}`, b));
  }
  for (const l of DB.lore.all()) {
    add(`lore ${l.id} title`, l.title);
    add(`lore ${l.id} text`, l.text);
  }
  for (const b of DB.storyBeats.all()) add(`beat ${b.id} name`, b.name);
  for (const q of DB.quests.all()) {
    add(`quest ${q.id} name`, q.name);
    add(`quest ${q.id} desc`, q.desc);
    q.objectives.forEach((o) => objectiveText(`quest ${q.id}`, o));
  }
  for (const e of DB.events.all()) {
    add(`event ${e.id} name`, e.name);
    add(`event ${e.id} text`, e.text);
    e.options.forEach((o, oi) => {
      add(`event ${e.id} option ${oi + 1}`, o.text);
      o.outcomes.forEach((oc, ci) => add(`event ${e.id} option ${oi + 1} outcome ${ci + 1}`, oc.text));
    });
  }
  for (const a of DB.achievements.all()) {
    add(`achievement ${a.id} name`, a.name);
    add(`achievement ${a.id} desc`, a.desc);
    objectiveText(`achievement ${a.id}`, a.objective);
  }
  for (const c of DB.cosmetics.all()) {
    add(`cosmetic ${c.id} name`, c.name);
    add(`cosmetic ${c.id} desc`, c.desc);
    add(`cosmetic ${c.id} unlockDesc`, c.unlockDesc);
  }
  return out;
}

export interface VoicedLine {
  owner: string;
  /** 1-based position among the spoken lines of the dialog / cutscene. */
  position: number;
  speaker: string;
  text: string;
  voice: string | undefined;
}

/** Every spoken line: dialog lines and cutscene 'line' steps, in order. */
export function voicedLines(): VoicedLine[] {
  const out: VoicedLine[] = [];
  for (const d of DB.dialogs.all()) d.lines.forEach((l, i) => out.push({ owner: d.id, position: i + 1, speaker: l.speaker, text: l.text, voice: l.voice }));
  for (const c of DB.cutscenes.all()) {
    let n = 0;
    for (const s of c.steps) if (s.t === 'line') out.push({ owner: c.id, position: ++n, speaker: s.speaker, text: s.text, voice: s.voice });
  }
  return out;
}

export function speakerKnown(speaker: string): boolean {
  if (speaker === 'p1' || speaker === 'p2' || speaker === 'narrator') return true;
  if (DB.npcs.has(speaker)) return true;
  return CHAPTERS.some((c) => c.boss === speaker || c.wardens.includes(speaker));
}

/** Dialogs a cutscene plays through its 'dialog' steps. */
export function cutsceneDialogs(c: CutsceneDef): string[] {
  const out: string[] = [];
  for (const s of c.steps) if (s.t === 'dialog') out.push(s.id);
  return out;
}

/** All dialogs reachable from `start` through DialogChoice.next (including `start`). */
export function dialogClosure(start: string): Set<string> {
  const out = new Set<string>();
  const stack = [start];
  while (stack.length) {
    const id = stack.pop() as string;
    if (out.has(id)) continue;
    out.add(id);
    for (const c of DB.dialogs.find(id)?.choices ?? []) if (c.next) stack.push(c.next);
  }
  return out;
}

export function choicesOf(d: DialogDef): DialogChoice[] {
  return d.choices ?? [];
}

export const ALL_REGION_IDS: readonly string[] = REGION_IDS;
