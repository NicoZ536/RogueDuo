/**
 * Small builders for the 'abgrund' story package.
 *
 * Voice ids follow docs/STORY_BIBLE.md §0.3: voice_<speakerShort>_<dialogOrCutsceneId>_<nn>, where <nn> is the
 * two-digit position of the line inside its dialog / cutscene (all speakers counted, starting at 01). The builders
 * assign them automatically so ids never drift when lines are reordered.
 */
import type { CutsceneDef, CutsceneStep, DialogChoice, DialogDef, DialogLine } from '../../../types';

type Emotion = NonNullable<DialogLine['emotion']>;

const BOSS_SHORT: Record<string, string> = {
  boss_waldhueter: 'waldhueter',
  boss_malgrath: 'malgrath',
  boss_letzter_koenig: 'koenig',
  boss_ylvara: 'ylvara',
  boss_sandverschlinger: 'sandverschlinger',
  boss_stimme_der_leere: 'stimme',
  boss_nharos: 'nharos',
};

/** Speaker id → short form used in voice ids (§0.3). */
export function speakerShort(speaker: string): string {
  const boss = BOSS_SHORT[speaker];
  if (boss) return boss;
  if (speaker.startsWith('npc_')) return speaker.slice(4);
  const mb = /^[a-z]{2}_mb_(.+)$/.exec(speaker);
  if (mb && mb[1]) return mb[1];
  return speaker; // p1, p2, narrator
}

function nn(i: number): string {
  return i < 10 ? `0${i}` : String(i);
}

/** Unvoiced line draft; `dlg()` adds the voice id. */
export interface LineDraft {
  speaker: string;
  text: string;
  emotion?: Emotion;
}

export function l(speaker: string, text: string, emotion?: Emotion): LineDraft {
  return emotion ? { speaker, text, emotion } : { speaker, text };
}

export function dlg(id: string, lines: LineDraft[], extra: { choices?: DialogChoice[]; setFlags?: string[] } = {}): DialogDef {
  const out: DialogLine[] = lines.map((d, i) => {
    const line: DialogLine = { speaker: d.speaker, text: d.text, voice: `voice_${speakerShort(d.speaker)}_${id}_${nn(i + 1)}` };
    if (d.emotion) line.emotion = d.emotion;
    return line;
  });
  const def: DialogDef = { id, lines: out };
  if (extra.choices) def.choices = extra.choices;
  if (extra.setFlags) def.setFlags = extra.setFlags;
  return def;
}

/** Cutscene 'line' step without voice; `cs()` numbers it. */
export function say(speaker: string, text: string, dur?: number): CutsceneStep {
  return dur === undefined ? { t: 'line', speaker, text } : { t: 'line', speaker, text, dur };
}

export function cs(id: string, name: string, steps: CutsceneStep[], codex = true): CutsceneDef {
  let n = 0;
  const out = steps.map((s): CutsceneStep => {
    if (s.t !== 'line') return s;
    n++;
    return { ...s, voice: `voice_${speakerShort(s.speaker)}_${id}_${nn(n)}` };
  });
  return { id, name, steps: out, skippable: true, codex };
}

/** Camera helper: tag target. */
export function cam(tag: string, dur: number, zoom?: number, ease: 'linear' | 'inout' | 'out' = 'inout'): CutsceneStep {
  return zoom === undefined ? { t: 'camera', to: { tag }, dur, ease } : { t: 'camera', to: { tag }, zoom, dur, ease };
}
