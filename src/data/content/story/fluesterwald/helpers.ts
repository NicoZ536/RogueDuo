/**
 * Builders for the Flüsterwald story package.
 *
 * Voice ids follow docs/STORY_BIBLE.md §0.3: voice_<speakerShort>_<dialogOrCutsceneId>_<nn>, where <nn> is the
 * two-digit position of the line inside its dialog / cutscene (all speakers counted, starting at 01; in cutscenes
 * only 'line' steps are counted). The builders assign them, so the content files never spell them out by hand.
 */
import type { CutsceneDef, CutsceneStep, DialogChoice, DialogDef, DialogLine } from '../../../types';

// Speaker ids used in this package.
export const LK = 'npc_laternenkind';
export const CHOR = 'npc_chor';
export const EMMERICH = 'npc_emmerich';
export const ILM = 'npc_ilm';
export const BRANNOK = 'npc_brannok';
export const YSOLDE = 'npc_ysolde';
export const ORRIN = 'npc_orrin';
export const SELMA = 'npc_selma';
export const REVA = 'npc_reva';
export const FENN = 'npc_fenn';
export const SCHOESSLING = 'npc_schoessling';
export const URDAN = 'boss_waldhueter';
export const DORNENKOENIGIN = 'fw_mb_dornenkoenigin';
export const RITTER = 'fw_mb_hohler_ritter';
export const P1 = 'p1';
export const P2 = 'p2';
export const NARRATOR = 'narrator';

const BOSS_SHORT: Record<string, string> = {
  boss_letzter_koenig: 'koenig',
  boss_stimme_der_leere: 'stimme',
};

/** `sprecherKurz` of a speaker id (STORY_BIBLE §0.3). */
export function speakerShort(speaker: string): string {
  if (speaker.startsWith('npc_')) return speaker.slice(4);
  if (speaker.startsWith('boss_')) return BOSS_SHORT[speaker] ?? speaker.slice(5);
  const mb = speaker.indexOf('_mb_');
  if (mb >= 0) return speaker.slice(mb + 4);
  return speaker;
}

function voiceId(speaker: string, ownerId: string, position: number): string {
  return `voice_${speakerShort(speaker)}_${ownerId}_${String(position).padStart(2, '0')}`;
}

type Emotion = NonNullable<DialogLine['emotion']>;

/** One dialog line (voice id is filled in by `dialog`). */
export function l(speaker: string, text: string, emotion?: Emotion): DialogLine {
  const line: DialogLine = { speaker, text };
  if (emotion) line.emotion = emotion;
  return line;
}

export interface DialogExtra {
  choices?: DialogChoice[];
  setFlags?: string[];
}

/** Builds a DialogDef and numbers the voice ids of its lines. */
export function dialog(id: string, lines: DialogLine[], extra: DialogExtra = {}): DialogDef {
  const def: DialogDef = {
    id,
    lines: lines.map((line, i) => ({ ...line, voice: voiceId(line.speaker, id, i + 1) })),
  };
  if (extra.choices) def.choices = extra.choices;
  if (extra.setFlags) def.setFlags = extra.setFlags;
  return def;
}

/** A spoken line inside a cutscene (voice id is filled in by `cutscene`). */
export function say(speaker: string, text: string, dur: number): CutsceneStep {
  return { t: 'line', speaker, text, dur };
}

/** Builds a CutsceneDef and numbers the voice ids of its 'line' steps. Always skippable (STORY_BIBLE §14.1). */
export function cutscene(id: string, name: string, steps: CutsceneStep[]): CutsceneDef {
  let n = 0;
  const numbered = steps.map((step): CutsceneStep => {
    if (step.t !== 'line') return step;
    n++;
    return { ...step, voice: voiceId(step.speaker, id, n) };
  });
  return { id, name, steps: numbered, skippable: true, codex: true };
}
