/**
 * Small builders for the chapter III story package. They only assemble plain definition objects; the voice ids
 * follow docs/STORY_BIBLE.md §0.3: voice_<speakerShort>_<dialogOrCutsceneId>_<nn>, nn = 1-based position of the
 * line within the dialog / cutscene (all speakers counted).
 */
import type { CutsceneDef, CutsceneStep, DialogChoice, DialogDef, DialogLine } from '../../../types';

/** Speaker id → short form used in voice ids. */
export function speakerShort(speaker: string): string {
  if (speaker === 'p1' || speaker === 'p2' || speaker === 'narrator') return speaker;
  if (speaker === 'boss_letzter_koenig') return 'koenig';
  if (speaker === 'boss_stimme_der_leere') return 'stimme';
  if (speaker.startsWith('npc_')) return speaker.slice(4);
  if (speaker.startsWith('boss_')) return speaker.slice(5);
  const mb = speaker.indexOf('_mb_');
  if (mb >= 0) return speaker.slice(mb + 4);
  return speaker;
}

function nn(i: number): string {
  return i < 10 ? `0${i}` : String(i);
}

/** [speaker, text, emotion?] */
export type L = [string, string, DialogLine['emotion']?];

export interface DialogExtra {
  choices?: DialogChoice[];
  setFlags?: string[];
}

/** Builds a DialogDef and numbers every line's voice id. */
export function dialog(id: string, lines: L[], extra: DialogExtra = {}): DialogDef {
  const out: DialogLine[] = lines.map(([speaker, text, emotion], i) => {
    const line: DialogLine = { speaker, text, voice: `voice_${speakerShort(speaker)}_${id}_${nn(i + 1)}` };
    if (emotion) line.emotion = emotion;
    return line;
  });
  const def: DialogDef = { id, lines: out };
  if (extra.choices) def.choices = extra.choices;
  if (extra.setFlags) def.setFlags = extra.setFlags;
  return def;
}

/** Cutscene step input: 'line' steps may omit the voice id, it is filled in by position. */
export type StepIn = Exclude<CutsceneStep, { t: 'line' }> | { t: 'line'; speaker: string; text: string; dur?: number };

/** Builds a CutsceneDef (skippable, recorded in the library) and numbers the voice ids of its 'line' steps. */
export function cutscene(id: string, name: string, steps: StepIn[]): CutsceneDef {
  let n = 0;
  const out: CutsceneStep[] = steps.map((s) => {
    if (s.t !== 'line') return s;
    n++;
    return { t: 'line', speaker: s.speaker, text: s.text, voice: `voice_${speakerShort(s.speaker)}_${id}_${nn(n)}`, dur: s.dur };
  });
  return { id, name, steps: out, skippable: true, codex: true };
}

/** Shorthand for a cutscene 'line' step. */
export function line(speaker: string, text: string, dur = 3.5): StepIn {
  return { t: 'line', speaker, text, dur };
}

/** Joins lore paragraphs. */
export function paras(...p: string[]): string {
  return p.join('\n\n');
}
