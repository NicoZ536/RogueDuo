/**
 * Game UI entry (see docs/UI_GUIDE.md §12–14): registers the real 'game' screen, the pause menu and the merchant
 * panel, and gives the app loop one object to drive.
 *
 *   const ui = createUi(ctx, root);
 *   const gameUi = installGameUi(ui);
 *   client.on('event', (e) => { renderer.handleEvent(e); gameUi.handleEvent(e); });
 *   // per frame:
 *   const frame = client.update(dt); renderer.render(frame, dt); gameUi.update(dt, client, frame);
 */
import './game.css';
import './dialog.css';
import './results.css';
import '../hud';
import type { GameClient } from '@/app/api';
import { setLayoutEditorHost } from '@/input/layoutEditor';
import type { FrameView } from '@/render/api';
import type { SimEvent } from '@/sim/api';
import { registerPanel } from '../core/registry';
import type { UiRoot } from '../core/types';
import { HudOptionsPanel, PausePanel, ShopPanel } from './panels';
import { GameScreen } from './screen';

export { GameScreen } from './screen';
export { HudOptionsPanel, PausePanel, ShopPanel } from './panels';
export { DialogBox, DialogController, TYPE_SPEED, AUTO_DELAY, VOTE_SECONDS, VOTE_WARNING, lineSeconds, openChoices, type DialogDeps, type DialogMode } from './dialog';
export { CutsceneController, SKIP_HOLD, HOLD_LIMIT, HOLD_LIMIT_BRANCH, type CutsceneDeps, type CutsceneMode } from './cutscene';
export { CutscenePlayer } from './cutsceneView';
export { BoonChoice, EventRoom, ResultsOverlay } from './overlays';
export { HINTS, HINT_TIMEOUT, HintMachine, Hints, type HintDef, type HintId, type HintSituation } from './hints';

export interface GameUi {
  /** The mounted game screen, or null while another screen is shown. */
  readonly screen: GameScreen | null;
  /**
   * Once per rendered frame, after `client.update(dt)`: samples the input into `client.setInput()`, patches the
   * HUD and advances the overlays. `frame` (the FrameView just rendered) anchors world-space HUD elements; without
   * it they fall back to screen-space. No-op while the game screen is not mounted.
   */
  update(dt: number, client: GameClient, frame?: FrameView | null): void;
  /** Forward every SimEvent (GameClient 'event'). No-op while the game screen is not mounted. */
  handleEvent(e: SimEvent): void;
}

/** Register the game screen and its panels on a UI root. Call once after createUi(). */
export function installGameUi(ui: UiRoot): GameUi {
  let screen: GameScreen | null = null;
  registerPanel('pause', (ctx, params) => new PausePanel(ctx, params));
  registerPanel('shop', (ctx, params) => new ShopPanel(ctx, params));
  registerPanel('hud_options', (ctx, params) => new HudOptionsPanel(ctx, params));
  // the layout editor joins the modal stack, so Android back / Escape close it like any other dialog
  setLayoutEditorHost({
    open(el, requestClose) {
      const modal = ui.modal({
        title: 'Steuerung anpassen',
        bare: true,
        body: el,
        actions: [],
        onDismiss: () => {
          requestClose();
          return false;
        },
      });
      return { close: () => modal.close() };
    },
  });
  ui.onGameScreen((ctx, params) => {
    const s = new GameScreen(ctx, params);
    screen = s;
    s.onUnmount = () => {
      if (screen === s) screen = null;
    };
    return s;
  });
  return {
    get screen() {
      return screen;
    },
    update(dt, client, frame) {
      screen?.update(dt, client, frame ?? null);
    },
    handleEvent(e) {
      screen?.handleEvent(e);
    },
  };
}
