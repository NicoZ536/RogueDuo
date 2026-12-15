/**
 * Small authoring helpers for the 'vergessene_wueste' story package.
 *
 * Voice ids follow docs/STORY_BIBLE.md §0.3: voice_<speakerShort>_<dialogOrCutsceneId>_<nn>, where <nn> is the
 * two-digit position of the line inside its dialog / cutscene (all speakers counted, starting at 01). For cutscenes
 * only `line` steps are counted.
 */
import type { CutsceneDef, CutsceneStep, DialogChoice, DialogDef, DialogLine } from '../../../types';

type Emotion = NonNullable<DialogLine['emotion']>;

/** [speaker, text] or [speaker, text, emotion]. */
export type L = readonly [string, string] | readonly [string, string, Emotion];

/** Speaker id → short name used in voice ids. */
export function speakerShort(speaker: string): string {
  if (speaker === 'boss_letzter_koenig') return 'koenig';
  if (speaker === 'boss_stimme_der_leere') return 'stimme';
  if (speaker.startsWith('npc_')) return speaker.slice(4);
  if (speaker.startsWith('boss_')) return speaker.slice(5);
  const mb = speaker.indexOf('_mb_');
  if (mb >= 0) return speaker.slice(mb + 4);
  return speaker; // p1, p2, narrator
}

function nn(i: number): string {
  return i < 9 ? `0${i + 1}` : `${i + 1}`;
}

/** Builds a DialogDef and assigns voice ids by position. */
export function dialog(id: string, lines: readonly L[], extra?: { choices?: DialogChoice[]; setFlags?: string[] }): DialogDef {
  const out: DialogLine[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i] as L;
    const line: DialogLine = { speaker: l[0], text: l[1], voice: `voice_${speakerShort(l[0])}_${id}_${nn(i)}` };
    if (l.length === 3) line.emotion = l[2];
    out.push(line);
  }
  const def: DialogDef = { id, lines: out };
  if (extra?.choices) def.choices = extra.choices;
  if (extra?.setFlags) def.setFlags = extra.setFlags;
  return def;
}

/** Builds a CutsceneDef and assigns voice ids to every `line` step that has none. */
export function cutscene(id: string, name: string, steps: CutsceneStep[], codex = true): CutsceneDef {
  let n = 0;
  for (const s of steps) {
    if (s.t === 'line') {
      if (!s.voice) s.voice = `voice_${speakerShort(s.speaker)}_${id}_${nn(n)}`;
      n++;
    }
  }
  return { id, name, steps, skippable: true, codex };
}

/** All regular lore ids of the region (used by D5 'nennen' and by quest objectives). */
export const VW_LORE_IDS: readonly string[] = [
  'lore_vw_01',
  'lore_vw_02',
  'lore_vw_03',
  'lore_vw_04',
  'lore_vw_05',
  'lore_vw_06',
  'lore_vw_07',
  'lore_vw_08',
  'lore_vw_09',
  'lore_vw_10',
  'lore_vw_11',
  'lore_vw_12',
  'lore_vw_13',
  'lore_vw_14',
];
