/**
 * Expedition panels: 'portal' (Expeditionsportal), 'map' (Karte), 'quests' (Journal), 'coop' (Koop-Übersicht).
 * Importing this module registers the four panels with the UI core:
 *
 *   import '@/ui/panels/expedition';
 *   ui.openPanel('portal');                       // { step?, regionId?, view?: 'upgrade' }
 *   ui.openPanel('quests', { tab: 'bounty' });    // 'main' | 'side' | 'coop' | 'bounty' | 'achievements'
 *   ui.openPanel('coop', { tab: 'synergies' });   // 'bond' | 'acts' | 'synergies'
 *   ui.openPanel('map');
 */
import './styles';
import type { GameClient } from '@/app/api';
import type { Unsubscribe } from '@/shared/emitter';
import { registerPanel } from '../../core/registry';
import type { UiRoot } from '../../core/types';
import { CoopPanel } from './coop/panel';
import { MapPanel } from './map/panel';
import { PortalPanel } from './portal/panel';
import { QuestsPanel } from './quests/panel';
import { pendingProposal } from './shared';

/** Register (or re-register) the four panels. Called once on import. */
export function registerExpeditionPanels(): void {
  registerPanel('portal', (ctx, params) => new PortalPanel(ctx, params));
  registerPanel('map', (ctx, params) => new MapPanel(ctx, params));
  registerPanel('quests', (ctx, params) => new QuestsPanel(ctx, params));
  registerPanel('coop', (ctx, params) => new CoopPanel(ctx, params));
}
registerExpeditionPanels();

const PROPOSAL_TOAST = 'portal-proposal';

/**
 * Co-op: tell the local player when the partner proposes an expedition while the portal panel is closed
 * (a sticky toast with "Ansehen" that opens the portal at the confirmation step). It stands while an answer is
 * missing and steps aside while the portal is open. The app / HUD calls this once per session; the returned
 * function stops watching.
 */
export function watchExpeditionProposals(game: GameClient, ui: UiRoot): Unsubscribe {
  let shownKey = '';
  const check = (): void => {
    const p = pendingProposal(game);
    const open = p !== null && p.by !== game.localPlayer && p.ready[game.localPlayer as 0 | 1] !== true && ui.topPanel !== 'portal';
    const key = open ? `${p.by}:${p.setup.seed}:${p.setup.expeditionId}` : '';
    if (key === shownKey) return;
    shownKey = key;
    if (!key) {
      ui.dismissToast(PROPOSAL_TOAST);
      return;
    }
    const name = game.run.players[1 - game.localPlayer]?.name ?? 'Dein Partner';
    ui.toast(`${name} schlägt eine Expedition vor.`, 'info', { key: PROPOSAL_TOAST, sticky: true, keep: true, action: { label: 'Ansehen', run: () => void ui.openPanel('portal') } });
  };
  const offRun = game.on('run', check);
  const offProposal = game.on('proposal', check);
  const offPanel = ui.on('panel', check);
  return () => {
    offRun();
    offProposal();
    offPanel();
    if (shownKey) ui.dismissToast(PROPOSAL_TOAST);
  };
}

export { PortalPanel, MapPanel, QuestsPanel, CoopPanel };
export * as portalModel from './portal/model';
export * as mapModel from './map/model';
export * as journalModel from './quests/model';
export * as coopModel from './coop/model';
export { claimQuestReward, claimAchievementReward } from './quests/actions';
export { buildingUpgradeView, runUpgrade, costLines } from './portal/upgrade';
