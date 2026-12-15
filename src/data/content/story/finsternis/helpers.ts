/**
 * Small builders for the finsternis story package.
 *
 * Voice ids follow docs/STORY_BIBLE.md §0.3: voice_<speakerShort>_<dialogOrCutsceneId>_<nn>, where <nn> is the
 * two-digit position of the line inside the dialog / cutscene (all speakers counted, starting at 01). The builders
 * derive them automatically so that positions can never drift when lines are edited.
 */
import type { CutsceneDef, CutsceneStep, DialogChoice, DialogDef, DialogLine } from '../../../types';

// Speaker ids used in this package.
export const LIORA = 'npc_liora';
export const NHAROS = 'boss_nharos';
export const CHOR = 'npc_chor';
export const ILM = 'npc_ilm';
export const REVA = 'npc_reva';
export const MAREN = 'npc_maren';
export const EMMERICH = 'npc_emmerich';
export const BRANNOK = 'npc_brannok';
export const RICHTER = 'fi_mb_seelenrichter';
export const URDAN = 'boss_waldhueter';
export const MALGRATH = 'boss_malgrath';
export const OSWIN = 'boss_letzter_koenig';
export const YLVARA = 'boss_ylvara';
export const MEREK = 'boss_sandverschlinger';
export const N = 'narrator';
export const P1 = 'p1';
export const P2 = 'p2';

const BOSS_SHORT: Record<string, string> = {
  boss_waldhueter: 'waldhueter',
  boss_malgrath: 'malgrath',
  boss_letzter_koenig: 'koenig',
  boss_ylvara: 'ylvara',
  boss_sandverschlinger: 'sandverschlinger',
  boss_stimme_der_leere: 'stimme',
  boss_nharos: 'nharos',
};

/** `sprecherKurz` of a speaker id (bible §0.3). */
export function speakerShort(speaker: string): string {
  const boss = BOSS_SHORT[speaker];
  if (boss) return boss;
  if (speaker.startsWith('npc_')) return speaker.slice(4);
  const mb = speaker.indexOf('_mb_');
  if (mb >= 0) return speaker.slice(mb + 4);
  return speaker; // p1, p2, narrator
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function voiceId(speaker: string, ownerId: string, position: number): string {
  return `voice_${speakerShort(speaker)}_${ownerId}_${pad(position)}`;
}

/** [speaker, text, emotion?] */
export type Line = [string, string, DialogLine['emotion']?];

export function dialog(id: string, lines: Line[], opts: { choices?: DialogChoice[]; setFlags?: string[] } = {}): DialogDef {
  const def: DialogDef = {
    id,
    lines: lines.map(([speaker, text, emotion], i) => {
      const line: DialogLine = { speaker, text, voice: voiceId(speaker, id, i + 1) };
      if (emotion) line.emotion = emotion;
      return line;
    }),
  };
  if (opts.choices) def.choices = opts.choices;
  if (opts.setFlags) def.setFlags = opts.setFlags;
  return def;
}

/** Single continue-button choice used by flag switches (bible §0.4 "Weiche"). */
export function branch(text: string, requiresFlag: string, next: string): DialogChoice {
  return { text, requiresFlag, next };
}

/** Rough spoken duration: ~0.38 s per word plus a breath, rounded to half seconds. */
function spokenDur(text: string): number {
  const words = text.split(/\s+/).filter((w) => w.length > 0).length;
  return Math.max(2, Math.round((words * 0.38 + 1) * 2) / 2);
}

/** Cutscene 'line' step; the voice id is filled in by `cutscene()`. */
export function say(speaker: string, text: string, dur?: number): CutsceneStep {
  return { t: 'line', speaker, text, dur: dur ?? spokenDur(text) };
}

export function cutscene(id: string, name: string, steps: CutsceneStep[], codex = true): CutsceneDef {
  let n = 0;
  const out = steps.map((s): CutsceneStep => {
    if (s.t !== 'line') return s;
    n++;
    return { ...s, voice: voiceId(s.speaker, id, n) };
  });
  return { id, name, steps: out, skippable: true, codex };
}
