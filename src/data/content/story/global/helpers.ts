/**
 * Authoring helpers for the global story package.
 *
 * Voice ids follow docs/STORY_BIBLE.md §0.3: voice_<speakerShort>_<dialogOrCutsceneId>_<nn>, where <nn> is the
 * two-digit position of the line inside its dialog / cutscene (all speakers counted, starting at 01). The helpers
 * compute them so that hand-written ids can never drift out of sync with the line order.
 */
import type { CutsceneDef, CutsceneStep, DialogChoice, DialogDef, DialogLine } from '../../../types';

/** Short speaker name → speaker id (NpcDef id, boss id, 'p1', 'p2', 'narrator'). */
const SPEAKERS: Record<string, string> = {
  brannok: 'npc_brannok',
  ysolde: 'npc_ysolde',
  orrin: 'npc_orrin',
  selma: 'npc_selma',
  reva: 'npc_reva',
  ilm: 'npc_ilm',
  fenn: 'npc_fenn',
  laternenkind: 'npc_laternenkind',
  liora: 'npc_liora',
  maren: 'npc_maren',
  joss: 'npc_joss',
  quendel: 'npc_quendel',
  chor: 'npc_chor',
  emmerich: 'npc_emmerich',
  schoessling: 'npc_schoessling',
  nharos: 'boss_nharos',
  p1: 'p1',
  p2: 'p2',
  narrator: 'narrator',
};

export type Emotion = NonNullable<DialogLine['emotion']>;
/** [short speaker, text, emotion?] */
export type L = readonly [speaker: string, text: string, emotion?: Emotion];

function speakerId(short: string): string {
  const id = SPEAKERS[short];
  if (!id) throw new Error(`[story/global] unknown speaker "${short}"`);
  return id;
}

function voiceId(short: string, owner: string, n: number): string {
  return `voice_${short}_${owner}_${n < 10 ? '0' + n : String(n)}`;
}

/** Builds a DialogDef with computed voice ids. */
export function dialog(id: string, lines: readonly L[], opts?: { choices?: DialogChoice[]; setFlags?: string[] }): DialogDef {
  const out: DialogLine[] = [];
  lines.forEach(([short, text, emotion], i) => {
    const line: DialogLine = { speaker: speakerId(short), text, voice: voiceId(short, id, i + 1) };
    if (emotion) line.emotion = emotion;
    out.push(line);
  });
  const def: DialogDef = { id, lines: out };
  if (opts?.choices) def.choices = opts.choices;
  if (opts?.setFlags) def.setFlags = opts.setFlags;
  return def;
}

/** A 'line' step whose voice id is filled in by cutscene(). `short` is the short speaker name. */
export function line(short: string, text: string, dur?: number): CutsceneStep {
  const step: CutsceneStep = { t: 'line', speaker: speakerId(short), text };
  if (dur !== undefined) step.dur = dur;
  return step;
}

const SHORT_OF: Record<string, string> = Object.fromEntries(Object.entries(SPEAKERS).map(([k, v]) => [v, k]));

/** Builds a skippable CutsceneDef and numbers the voice ids of all 'line' steps in order. */
export function cutscene(id: string, name: string, steps: CutsceneStep[]): CutsceneDef {
  let n = 0;
  for (const s of steps) {
    if (s.t === 'line') {
      n++;
      s.voice = voiceId(SHORT_OF[s.speaker] ?? s.speaker, id, n);
    }
  }
  return { id, name, steps, skippable: true, codex: true };
}

/** A branch choice: visible only with `flag`, continues in `next`. */
export function branch(flag: string, text: string, next: string): DialogChoice {
  return { text, requiresFlag: flag, next };
}

/** Choice that leads into a topic dialog. */
export function topic(text: string, next: string, requiresFlag?: string): DialogChoice {
  const c: DialogChoice = { text, next };
  if (requiresFlag) c.requiresFlag = requiresFlag;
  return c;
}

/** Plain closing choice. */
export function leave(text: string): DialogChoice {
  return { text };
}
