/** The 'anim' steps of a cutscene as cues for the renderer's stage. */
import type { CutsceneDef, DialogDef } from '@/data/types';
import type { StageCue } from '@/render/api';

/** The next NPC to speak from this step on: the figure that stands on the 'npc' mark. */
function nextSpeaker(def: CutsceneDef, from: number, findDialog: (id: string) => DialogDef | undefined): string | undefined {
  for (let i = from; i < def.steps.length; i++) {
    const s = def.steps[i];
    if (!s) continue;
    if (s.t === 'line' && s.speaker.startsWith('npc_')) return s.speaker;
    if (s.t !== 'dialog') continue;
    const line = findDialog(s.id)?.lines.find((l) => l.speaker.startsWith('npc_'));
    if (line) return line.speaker;
  }
  return undefined;
}

/** One entry per step; null = not an 'anim' step. */
export function stageCues(def: CutsceneDef, findDialog: (id: string) => DialogDef | undefined): (StageCue | null)[] {
  return def.steps.map((s, i) => {
    if (s.t !== 'anim') return null;
    const cue: StageCue = { tag: s.tag, anim: s.anim };
    if (s.to) cue.to = s.to;
    const who = s.who ?? (s.tag === 'npc' ? nextSpeaker(def, i, findDialog) : undefined);
    if (who) cue.who = who;
    return cue;
  });
}
