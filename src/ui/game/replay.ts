/**
 * Watching a cutscene again from the library ("Ansehen"). The scene plays on a drawn black stage: title cards,
 * lines, pauses and fades of the original, but without its camera moves and world effects (the room it was set in
 * no longer exists), without decisions and without telling the host anything.
 */
import type { AppContext } from '@/app/api';
import { DB } from '@/data/registry';
import type { CutsceneDef, CutsceneStep, DialogDef } from '@/data/types';
import type { RunState } from '@/sim/api';
import { h } from '../core/dom';
import { CutsceneController } from './cutscene';
import { CutscenePlayer } from './cutsceneView';

/** Longest pause that is kept: without pictures a long wait only looks like a hang. */
const MAX_PAUSE = 1.2;

/** The steps that make sense without the original room; dialogs are spelled out as spoken lines. */
export function replaySteps(def: CutsceneDef, findDialog: (id: string) => DialogDef | undefined): CutsceneStep[] {
  const out: CutsceneStep[] = [];
  for (const s of def.steps) {
    if (s.t === 'title' || s.t === 'line' || s.t === 'sfx') out.push(s);
    else if (s.t === 'wait') out.push({ t: 'wait', dur: Math.min(MAX_PAUSE, s.dur) });
    else if (s.t === 'dialog') {
      for (const l of findDialog(s.id)?.lines ?? []) out.push({ t: 'line', speaker: l.speaker, text: l.text, voice: l.voice });
    }
  }
  return out;
}

let running = false;

/** Play a cutscene over everything else; resolves when it is over or skipped. */
export function replayCutscene(ctx: AppContext, id: string): Promise<void> {
  const def = DB.cutscenes.find(id);
  if (!def || running) return Promise.resolve();
  running = true;
  const staged: CutsceneDef = { ...def, skippable: true, steps: replaySteps(def, (d) => DB.dialogs.find(d)) };
  return new Promise((resolve) => {
    let done = false;
    const player = new CutscenePlayer(
      new CutsceneController({
        find: () => staged,
        findDialog: () => undefined,
        send: () => {
          done = true;
        },
        cameraMove: () => undefined,
        cameraRelease: () => undefined,
        cameraShake: () => undefined,
        tag: () => null,
        music: () => undefined,
        sfx: (sfx) => ctx.audio.play(sfx),
        voice: (voice, s) => void ctx.audio.voice(voice, s).catch(() => undefined),
        stopVoice: () => ctx.audio.stopVoice(),
        world: () => undefined,
      }),
    );
    player.setPlayers(speakers(ctx));
    const stage = h('div.rdg-replay', { role: 'dialog', aria: { label: `Zwischensequenz: ${def.name}` } }, player.el);
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      player.ctl.skip();
    };
    let last = performance.now();
    const frame = (now: number): void => {
      player.update(Math.min(0.1, (now - last) / 1000));
      last = now;
      if (!done) {
        requestAnimationFrame(frame);
        return;
      }
      window.removeEventListener('keydown', onKey, true);
      stage.remove();
      running = false;
      resolve();
    };
    document.body.append(stage);
    window.addEventListener('keydown', onKey, true);
    player.ctl.start(id);
    requestAnimationFrame(frame);
  });
}

function speakers(ctx: AppContext): RunState['players'] {
  const p = ctx.profile.profile;
  return p.activeClass ? ([{ name: p.name, classId: p.activeClass }, null] as unknown as RunState['players']) : [];
}
