/**
 * Placeholder hub: a flat 28×20 plaza where both players walk freely. Hub building interactables are spawned
 * for every registered `hub_*` InteractableDef; using one only emits the 'interact' event (menus are UI).
 * The world agent replaces this scene with the real "Letzte Zuflucht" via registerScene('hub', …).
 */
import { Tile } from '../api';
import type { World } from '../core/world';
import { spawnInteractable } from '../interact';
import { fillRect, simpleRoom } from '../world/grid';
import { beginScene, loadRoom, resetPlayersForRun } from './common';
import { registerScene, type Scene, type SceneHost } from './scene';

const BUILDINGS: readonly (readonly [string, number, number])[] = [
  ['hub_smith', 5, 5],
  ['hub_alchemist', 10, 4],
  ['hub_artifact', 18, 4],
  ['hub_library', 23, 5],
  ['hub_training', 5, 14],
  ['hub_trophy', 23, 14],
  ['hub_portal', 14, 3.5],
];

export class HubScene implements Scene {
  readonly id = 'hub';
  private readonly w: World;
  constructor(host: SceneHost) {
    this.w = host.w;
  }

  enter(): void {
    const w = this.w;
    beginScene(w, { downed: 'auto', aiEnabled: true, combat: true, loadoutChange: true });
    const layout = simpleRoom(28, 20, 'hub', 'start', { theme: 'plaza' });
    fillRect(layout, 12, 2, 4, 16, Tile.FloorAlt);
    fillRect(layout, 2, 9, 24, 2, Tile.FloorAlt);
    layout.spawns = [
      { x: 13.2, y: 12 },
      { x: 14.8, y: 12 },
    ];
    layout.hubLevels = { ...w.campaign.hubLevels };
    layout.tags.portal = { x: 14, y: 3.5 };
    loadRoom(w, layout, false);
    resetPlayersForRun(w, true);
    for (const [id, x, y] of BUILDINGS) spawnInteractable(w, id, x, y, null, id);
    w.setObjective('Die Letzte Zuflucht');
    w.touchRun();
  }

  step(): void {}
}

registerScene('hub', (host) => new HubScene(host));
