/**
 * Story decisions, derived from the dialog data: a dialog whose choices set flags of their own is a decision
 * (`dlg_dec_*`, `dlg_sb_al_3`, `dlg_ilm_gestaendnis` …). The first flag of an option identifies it.
 *
 * Flags only ever accumulate (co-op merges campaigns as a union), so a campaign may hold the flags of several
 * options: two profiles that decided differently met, an old save repeated a boss, or another ending was reached.
 * Everything one of the options gives access to stays accessible then. Where the story has to take ONE branch,
 * exactly one option counts:
 *   1. the option chosen in the running expedition (StoryRunner),
 *   2. else the recorded one (CampaignState.decisions),
 *   3. else the first held option in the order of the dialog.
 * The rules for players: docs/STORY_INDEX.md §4.6.
 */
import { DB } from './registry';
import type { CutsceneDef, DialogDef } from './types';

/** Flag that opens Ewige Finsternis (New Game Plus). */
export const NGPLUS_FLAG = 'ngplus_unlocked';

export interface Decision {
  /** Id of the dialog that asks. */
  id: string;
  /** Identifying flags of the options, in the order of the choices. */
  options: string[];
  /**
   * Flags an option hands out on the way to an ending: another decision could give them as well (`key_*`), or an
   * option of a later decision needs them (`story_chor_vertraut`).
   */
  keys: string[];
}

export type HasFlag = (flag: string) => boolean;
/** Option flag on record for a decision id. */
export type ChosenOption = (decisionId: string) => string | undefined;

interface Index {
  size: number;
  byDialog: Map<string, Decision>;
  /** Flag set by exactly one option of one decision -> that option. */
  byFlag: Map<string, { decision: Decision; option: string }>;
}
let cached: Index | null = null;

function build(): Index {
  const index: Index = { size: DB.dialogs.size, byDialog: new Map(), byFlag: new Map() };
  /** flag -> options that set it. */
  const setters = new Map<string, { decision: Decision; option: string }[]>();
  const elsewhere = new Set<string>();
  /** Flags an option of a decision needs. */
  const needed = new Set<string>();
  for (const d of DB.dialogs.all()) {
    for (const f of d.setFlags ?? []) elsewhere.add(f);
    const deciding = (d.choices ?? []).filter((c) => (c.setFlags?.length ?? 0) > 0);
    const options = deciding.map((c) => (c.setFlags as string[])[0] as string);
    if (options.length < 2 || new Set(options).size !== options.length) {
      for (const c of deciding) for (const f of c.setFlags ?? []) elsewhere.add(f);
      continue;
    }
    const decision: Decision = { id: d.id, options, keys: [] };
    index.byDialog.set(d.id, decision);
    for (const c of deciding) {
      if (c.requiresFlag) needed.add(c.requiresFlag);
      const option = (c.setFlags as string[])[0] as string;
      for (const f of c.setFlags ?? []) {
        const list = setters.get(f);
        if (list) list.push({ decision, option });
        else setters.set(f, [{ decision, option }]);
      }
    }
  }
  for (const [flag, list] of setters) {
    if (list.length === 1 && !elsewhere.has(flag)) {
      const own = list[0] as { decision: Decision; option: string };
      index.byFlag.set(flag, own);
      if (needed.has(flag) && flag !== own.option) own.decision.keys.push(flag);
    }
    else if (list.some((x) => x.decision !== list[0]?.decision)) for (const x of list) x.decision.keys.push(flag);
  }
  return index;
}

function index(): Index {
  if (!cached || cached.size !== DB.dialogs.size) cached = build();
  return cached;
}

/** The decision a dialog asks for, undefined for plain dialogs and branches. */
export function decisionOf(dialogId: string): Decision | undefined {
  return index().byDialog.get(dialogId);
}

/** The option a flag belongs to (`ending_siegel` -> `decision_schwelle_tragen`), undefined for shared flags. */
export function optionOf(flag: string): { decision: Decision; option: string } | undefined {
  return index().byFlag.get(flag);
}

/** Decisions a cutscene asks for, in step order. */
export function decisionsIn(def: CutsceneDef): Decision[] {
  const out: Decision[] = [];
  for (const s of def.steps) {
    const d = s.t === 'dialog' ? decisionOf(s.id) : undefined;
    if (d) out.push(d);
  }
  return out;
}

/** The one option that counts; null = not decided yet. */
export function countingOption(d: Decision, has: HasFlag, chosen?: ChosenOption): string | null {
  const c = chosen?.(d.id);
  if (c !== undefined && d.options.includes(c) && has(c)) return c;
  for (const o of d.options) if (has(o)) return o;
  return null;
}

/** Is the flag set and — if it belongs to a decision — the option that counts? */
export function flagCounts(flag: string, has: HasFlag, chosen?: ChosenOption): boolean {
  if (!has(flag)) return false;
  const o = optionOf(flag);
  if (!o) return true;
  const counting = countingOption(o.decision, has, chosen);
  return counting === null || counting === o.option;
}

/**
 * Does another choice of the dialog stand for the option that counts? A branch then follows that one only, although
 * the campaign holds the flags of both.
 */
export function outranked(def: DialogDef, choice: number, has: HasFlag, chosen?: ChosenOption): boolean {
  const flag = def.choices?.[choice]?.requiresFlag;
  if (!flag || !has(flag)) return false;
  const own = optionOf(flag);
  if (!own) return false;
  for (const c of def.choices ?? []) {
    const other = c.requiresFlag && c.requiresFlag !== flag && has(c.requiresFlag) ? optionOf(c.requiresFlag) : undefined;
    if (other && other.decision === own.decision && other.option !== own.option && countingOption(own.decision, has, chosen) === other.option) return true;
  }
  return false;
}

/** Can the choice be taken (requiresFlag, notFlag, the branch that counts)? */
export function choiceOpen(def: DialogDef, choice: number, has: HasFlag, chosen?: ChosenOption): boolean {
  const c = def.choices?.[choice];
  if (!c) return false;
  if (c.requiresFlag && !has(c.requiresFlag)) return false;
  if (c.notFlag && has(c.notFlag)) return false;
  return !outranked(def, choice, has, chosen);
}
