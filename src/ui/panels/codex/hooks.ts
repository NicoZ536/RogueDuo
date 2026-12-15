/**
 * App hooks of the codex panels. `AppContext` has no entry for these two actions, so the app layer installs
 * them once after createUi():
 *
 *   import { setCutsceneReplayHook, setTrainingSceneHooks } from '@/ui/panels/codex';
 *   setCutsceneReplayHook((ctx, id) => cutscenePlayer.play(id));          // library: "Erneut ansehen"
 *   setTrainingSceneHooks({ enter: (ctx) => controller.enterTraining(),   // training: hub -> training hall
 *                           leave: (ctx) => controller.enterHub() });     // training hall -> hub
 *
 * Without the hooks the library shows the transcript of a cutscene only, and the training panel falls back to
 * sending a training command (see training/panel.ts).
 */
import type { AppContext } from '@/app/api';

export type CutsceneReplayHook = (ctx: AppContext, cutsceneId: string) => void | Promise<void>;

export interface TrainingSceneHooks {
  /** Switch the running session from the hub to the training hall. */
  enter?(ctx: AppContext): void | Promise<void>;
  /** Return from the training hall to the hub. */
  leave?(ctx: AppContext): void | Promise<void>;
}

let cutsceneReplay: CutsceneReplayHook | null = null;
let trainingHooks: TrainingSceneHooks = {};

export function setCutsceneReplayHook(hook: CutsceneReplayHook | null): void {
  cutsceneReplay = hook;
}
export function getCutsceneReplayHook(): CutsceneReplayHook | null {
  return cutsceneReplay;
}

export function setTrainingSceneHooks(hooks: TrainingSceneHooks | null): void {
  trainingHooks = hooks ?? {};
}
export function getTrainingSceneHooks(): TrainingSceneHooks {
  return trainingHooks;
}
