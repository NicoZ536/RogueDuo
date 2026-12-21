/** World generation entry: importing this module registers the hazard script library, generators and arenas. */
import './hazards';
import './hazard_scripts';
import './hazard_tiles';
import './gen_generic';
import './gen_fluesterwald';
import './arenas';

export * from './roomgen';
export { validateRoom, walkMask, reach, keyPoints, cellOf, PLAYER_R, ENEMY_SPAWN_MIN_DIST } from './validate';
export { makeRegionGen, buildRoom, composeRoom, isCalm, type ThemeLook } from './regiongen';
export { circle, placeCluster, type Cluster, type ClusterPart, type HazardRule } from './dressing';
export { makePlan, FIGHT_BLUEPRINTS, CALM_BLUEPRINTS, type BlueprintId } from './blueprints';
export { stageRoom, preStage, DEFAULT_STYLE, type StageStyle } from './staging';
export { FW_THEMES } from './gen_fluesterwald';
export { hazardStrike, cloudCentre, strikeAt } from './hazard_scripts';
export { buildHubLayout, HUB_BUILDINGS, HUB_NPCS, type HubSpot } from './hub_layout';
