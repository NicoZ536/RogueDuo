/**
 * Small builders for the frostkrone story package.
 *
 * Voice ids follow docs/STORY_BIBLE.md §0.3: voice_<speakerShort>_<dialogOrCutsceneId>_<nn>, where <nn> is the
 * two-digit position of the line inside the dialog (all speakers counted) or among the `line` steps of a cutscene.
 * The builders assign them automatically so that ids stay unique and consistent with the line order.
 */
import type { CutsceneDef, CutsceneStep, DialogChoice, DialogDef, DialogLine } from '../../../types';

/** Speaker ids used in this package. */
export const S = {
  laternenkind: 'npc_laternenkind',
  liora: 'npc_liora',
  maren: 'npc_maren',
  joss: 'npc_joss',
  chor: 'npc_chor',
  ilm: 'npc_ilm',
  brannok: 'npc_brannok',
  ysolde: 'npc_ysolde',
  orrin: 'npc_orrin',
  selma: 'npc_selma',
  reva: 'npc_reva',
  fenn: 'npc_fenn',
  ylvara: 'boss_ylvara',
  koenig: 'boss_letzter_koenig',
  tjark: 'fk_mb_eisgardist',
  p1: 'p1',
  p2: 'p2',
  narrator: 'narrator',
} as const;

/** speaker id -> `sprecherKurz` (STORY_BIBLE §0.3). */
export function speakerShort(speaker: string): string {
  if (speaker.startsWith('npc_')) return speaker.slice(4);
  if (speaker === 'boss_letzter_koenig') return 'koenig';
  if (speaker === 'boss_stimme_der_leere') return 'stimme';
  if (speaker.startsWith('boss_')) return speaker.slice(5);
  const mb = speaker.indexOf('_mb_');
  if (mb >= 0) return speaker.slice(mb + 4);
  return speaker;
}

export function voiceId(speaker: string, containerId: string, position: number): string {
  return `voice_${speakerShort(speaker)}_${containerId}_${String(position).padStart(2, '0')}`;
}

/** [speaker, text, emotion?] */
export type Line = readonly [speaker: string, text: string, emotion?: DialogLine['emotion']];

export function dialog(
  id: string,
  lines: readonly Line[],
  extra: { choices?: DialogChoice[]; setFlags?: string[] } = {},
): DialogDef {
  const out: DialogLine[] = lines.map(([speaker, text, emotion], i) => {
    const l: DialogLine = { speaker, text, voice: voiceId(speaker, id, i + 1) };
    if (emotion) l.emotion = emotion;
    return l;
  });
  const def: DialogDef = { id, lines: out };
  if (extra.choices) def.choices = extra.choices;
  if (extra.setFlags) def.setFlags = extra.setFlags;
  return def;
}

/** Voiced cutscene line; the voice id is filled in by `cutscene()`. */
export function say(speaker: string, text: string, dur?: number): CutsceneStep {
  const step: CutsceneStep = { t: 'line', speaker, text };
  if (dur !== undefined) step.dur = dur;
  return step;
}

export function cutscene(id: string, name: string, steps: CutsceneStep[], codex = true): CutsceneDef {
  let n = 0;
  const out = steps.map((s): CutsceneStep => {
    if (s.t !== 'line') return s;
    n++;
    return { ...s, voice: s.voice ?? voiceId(s.speaker, id, n) };
  });
  return { id, name, steps: out, skippable: true, codex };
}
