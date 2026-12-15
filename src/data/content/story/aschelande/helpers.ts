/**
 * Small builders for the Aschelande story package. They only shape data: voice ids are derived by the bible
 * convention (docs/STORY_BIBLE.md §0.3): voice_<speakerShort>_<dialogOrCutsceneId>_<nn>, nn = 1-based position of
 * the line inside its dialog / cutscene (all speakers counted).
 */
import type { CutsceneDef, CutsceneStep, DialogChoice, DialogDef, DialogLine } from '../../../types';

export type Emotion = NonNullable<DialogLine['emotion']>;
/** [speaker, text, emotion?] */
export type LineSpec = readonly [speaker: string, text: string, emotion?: Emotion];

/** Narrow no-break space used in Malgrath's numbers ("9 412"). */
export const NB = ' ';

/** Speaker id → short form used in voice ids (bible §0.3). */
export function speakerShort(speaker: string): string {
  if (speaker === 'boss_letzter_koenig') return 'koenig';
  if (speaker === 'boss_stimme_der_leere') return 'stimme';
  if (speaker.startsWith('npc_')) return speaker.slice(4);
  if (speaker.startsWith('boss_')) return speaker.slice(5);
  const mb = speaker.indexOf('_mb_');
  if (mb >= 0) return speaker.slice(mb + 4);
  return speaker;
}

export function voiceId(speaker: string, containerId: string, position: number): string {
  return `voice_${speakerShort(speaker)}_${containerId}_${String(position).padStart(2, '0')}`;
}

export function dialog(
  id: string,
  lines: readonly LineSpec[],
  extra: { choices?: DialogChoice[]; setFlags?: string[] } = {},
): DialogDef {
  const out: DialogLine[] = lines.map(([speaker, text, emotion], i) => {
    const line: DialogLine = { speaker, text, voice: voiceId(speaker, id, i + 1) };
    if (emotion) line.emotion = emotion;
    return line;
  });
  const def: DialogDef = { id, lines: out };
  if (extra.choices) def.choices = extra.choices;
  if (extra.setFlags) def.setFlags = extra.setFlags;
  return def;
}

/** Cutscene 'line' step without voice; `cutscene()` assigns the voice id by position. */
export function line(speaker: string, text: string, dur?: number): CutsceneStep {
  const s: CutsceneStep = { t: 'line', speaker, text };
  if (dur !== undefined) s.dur = dur;
  return s;
}

export function cutscene(id: string, name: string, steps: readonly CutsceneStep[], codex = true): CutsceneDef {
  let n = 0;
  const out: CutsceneStep[] = steps.map((s) => {
    if (s.t !== 'line') return s;
    n++;
    return { ...s, voice: voiceId(s.speaker, id, n) };
  });
  return { id, name, steps: out, skippable: true, codex };
}
