/** World generation entry: importing this module registers the hazard script library, generators and arenas. */
import './hazards';
import './hazard_scripts';
import './regiongen';
import './gen_fluesterwald';
import './arenas';

export * from './roomgen';
export { validateRoom, walkMask, reach, keyPoints, cellOf, PLAYER_R, ENEMY_SPAWN_MIN_DIST } from './validate';
export { makeRegionGen, buildRoom, carveShape, isCalm, type ThemeSpec, type ShapeKind } from './regiongen';
export { stageRoom, preStage, DEFAULT_STYLE, type StageStyle } from './staging';
export { FW_THEMES } from './gen_fluesterwald';
export { hazardStrike, cloudCentre, strikeAt } from './hazard_scripts';
export { buildHubLayout, HUB_BUILDINGS, HUB_NPCS, type HubSpot } from './hub_layout';
