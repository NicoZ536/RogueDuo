/**
 * Expedition runtime entry: importing this module registers the world generators, the modifier scripts and the
 * ExpeditionScene as the 'expedition' scene.
 *
 * Without a registered RegionDef for the requested region (engine-only builds and tests that load no world
 * content) the single-room BasicArenaScene of src/sim/scenes/arena.ts is used instead.
 */
import { DB } from '../../data/registry';
import type { ExpeditionSetup } from '../api';
import { BasicArenaScene } from '../scenes/arena';
import { registerScene } from '../scenes/scene';
import '../world';
import './modifiers';
import { ExpeditionScene } from './scene';

registerScene('expedition', (host, arg) => {
  const setup = arg as ExpeditionSetup;
  return DB.regions.has(setup.regionId) ? new ExpeditionScene(host, setup) : new BasicArenaScene(host, setup);
});

export { ExpeditionScene, RoomRt, DOOR_HOLD, DOOR_RADIUS, INTRO_TIME } from './scene';
export { ROOM_LOGIC, registerRoomLogic, type RoomLogic } from './rooms';
export { generateExpeditionMap, validateMap, everyPathHas, FREE_EXPEDITION_LAYERS, type MapGenOptions, type GeneratedMap, type NodeInfo } from './map';
export { Encounter, buildEnemyPool, encounterBudget, type EncounterKind } from './encounter';
export { StoryRunner, pickNpcDialog, type StoryHost, type StoryItem } from './story';
export { dropLoot, dropSharedItem, lootTable, lootWarnings, grantReward, rollItemsPerPlayer, type LootCtx } from './loot';
export { buildShop, shopBuy, pickEvent, applyOutcome, refreshDuoBoons, grantRandomBoon, findLore } from './services';
export { modNumber, modProduct, modSum, modActive } from './modifiers';
