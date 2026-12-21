/**
 * App hook of the codex panels. `AppContext` has no entry for replaying a cutscene, so the app layer installs
 * one after createUi():
 *
 *   import { setCutsceneReplayHook } from '@/ui/panels/codex';
 *   setCutsceneReplayHook((ctx, id) => cutscenePlayer.play(id));   // library: "Ansehen"
 *
 * Without the hook the library shows the transcript of a cutscene only (no replay button).
 */
import type { AppContext } from '@/app/api';

export type CutsceneReplayHook = (ctx: AppContext, cutsceneId: string) => void | Promise<void>;

let cutsceneReplay: CutsceneReplayHook | null = null;

export function setCutsceneReplayHook(hook: CutsceneReplayHook | null): void {
  cutsceneReplay = hook;
}
export function getCutsceneReplayHook(): CutsceneReplayHook | null {
  return cutsceneReplay;
}
