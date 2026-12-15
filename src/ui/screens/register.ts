/** Registers the menu screens and panels this package provides. Imported once by src/ui/index.ts. */
import { hasScreen, registerPanel, registerScreen } from '../core/registry';
import { ClassOverviewPanel, ClassSelectScreen } from './classes/screens';
import { CreditsScreen } from './credits';
import { FallbackGameScreen } from './fallbackGame';
import { LobbyHostScreen } from './lobby/host';
import { LobbyJoinScreen } from './lobby/join';
import { LobbyRoomScreen } from './lobby/room';
import { MainScreen } from './main';
import { SettingsPanel, SettingsScreen } from './settings/view';
import { BootScreen, TitleScreen } from './title';

let done = false;

export function registerCoreScreens(): void {
  if (done) return;
  done = true;
  registerScreen('boot', (ctx, p) => new BootScreen(ctx, p));
  registerScreen('title', (ctx, p) => new TitleScreen(ctx, p));
  registerScreen('main', (ctx, p) => new MainScreen(ctx, p));
  registerScreen('lobby_host', (ctx, p) => new LobbyHostScreen(ctx, p));
  registerScreen('lobby_join', (ctx, p) => new LobbyJoinScreen(ctx, p));
  registerScreen('lobby_room', (ctx, p) => new LobbyRoomScreen(ctx, p));
  registerScreen('class_select', (ctx, p) => new ClassSelectScreen(ctx, p));
  registerScreen('settings', (ctx, p) => new SettingsScreen(ctx, p));
  registerScreen('credits', (ctx, p) => new CreditsScreen(ctx, p));
  // the HUD agent replaces this through UiRoot.onGameScreen(); never override an already registered game screen
  if (!hasScreen('game')) registerScreen('game', (ctx, p) => new FallbackGameScreen(ctx, p));
  registerPanel('settings', (ctx, p) => new SettingsPanel(ctx, p));
  registerPanel('class_overview', (ctx, p) => new ClassOverviewPanel(ctx, p));
}
