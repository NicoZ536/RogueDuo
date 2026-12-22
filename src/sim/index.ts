/**
 * Simulation entry point. Importing this module registers the built-in ability primitives, AI archetypes,
 * attack patterns, hazard scripts, scenes and all content scripts (src/sim/scripts).
 *
 * Public facade: createGameSim (GameSim from ./api), computeStatSheet, abilityTooltip.
 * Everything else exported here is the extension surface for other sim / content agents — see docs/SIM_GUIDE.md.
 */
import './abilities/lib';
import './enemies/archetypes';
import './enemies/patterns';
import './ai';
import './bosses';
import './world/hazards';
import './scenes/hub';
import './scenes/training';
import './scenes/benchmark';
import './scenes/arena';
import './world';
import './expedition';
import './scripts';
import './regions/aschelande';
import './regions/versunkenes_reich';
import './regions/vergessene_wueste';
import './regions/frostkrone';
import './regions/abgrund';
import './regions/finsternis';

export { createGameSim, GameSimImpl } from './sim';
export { computeStatSheet, abilityTooltip, sheetFromBuild, tooltipFromBuild, expectedDamage } from './build/sheet';
export { compileBuild, CompiledBuild, talentNode, type BuildExtras, type CompiledTrigger } from './build/compile';
export { resolveAbility, type ResolvedAbility } from './build/ability';

// extension registries
export { registerAbilityScript, getAbilityScript } from './abilities/registry';
export { registerEffectScript, runEffects, type EffectCtx, type EffectScript } from './combat/effects';
export { registerAiArchetype, registerAttackPattern, aiApproach, aiKeepDistance, aiMoveTo, aiStrafe, aiStop, aiTryAttack, aiStartAttack, aiCancelAttack, aiPickTarget } from './enemies/ai';
export type { AiArchetypeImpl, AiCtx, AttackCtx, AttackPatternImpl } from './enemies/types';
export { registerEliteAffixScript, type EliteAffixImpl } from './enemies/elite';
export { registerBossMechanic, registerBossPhaseScript, type BossMechanicCtx, type BossMechanicImpl } from './enemies/boss';
export * as ai from './ai';
export * as bosses from './bosses';
export { rollEliteAffixes } from './ai/affixes';
export { registerHazardScript, type HazardRuntime, type HazardScript } from './world/hazards';
export { registerSoulActScript, type SoulActCtx, type SoulActScript } from './coop/soul';
export { registerModifierScript, type ModifierScript } from './enemies/modifiers';
export { registerScene, registerArena, getArena, type Scene, type SceneHost, type SceneFactory } from './scenes/scene';

// frequently used building blocks
export { World } from './core/world';
export { Actor, Projectile, Zone, Pickup, Interactable, PropEnt, TEAM_ENEMY, TEAM_PLAYER, CC } from './core/entities';
export { S, STAT_IDS, StatBlock } from './core/stats';
export { HF, KNOWN_FLAGS, KNOWN_ABILITY_FLAGS, registerKnownFlags, registerAbilityFlags, isKnownFlag, isKnownAbilityFlag } from './combat/flags';
export { dealDamage, healActor, addShield, killActor, lastHit, lastHeal, hitOpt } from './combat/damage';
export { applyStatus, applyStatusId, removeStatusId, hasStatus, statusStacks, cleanse } from './combat/status';
export { spawnEnemy, type SpawnOpts } from './enemies/spawn';
export * as scaling from './enemies/scaling';
export { spawnInteractable, dropPickup, useInteractable } from './interact';
export { loadRoom, beginScene, setModifiers, resetPlayersForRun, buildSummary, rewardMultiplier, basicDrops } from './scenes/common';
export { spawnProjectile, aimLobbed } from './abilities/projectiles';
export { spawnZone, zoneContains, actorsInZone, removeZone } from './abilities/zones';
export { spawnSummon, notifySummoned } from './abilities/summons';
export { applyZoneParams, zoneTicksAsHits, castAnim } from './abilities/prims';
export { conventionId } from './abilities/lib';
export { addBoon, recompilePlayer, type PlayerState } from './players/player';
export { revivePlayer, reviveBy } from './coop/revive';
// shared-flag queries and run helpers for the expedition runtime (docs/SIM_GUIDE.md "Für die Expeditions-Laufzeit")
export { accountFlagCount, playerFlagCount, teamFlagMax, teamFlagSum, teamHasFlag, syncTeamState } from './coop/teamflags';
export {
  ensureRunInit,
  convertibleShards,
  mapRevealLayers,
  merchantPrice,
  merchantOfferCount,
  restHeal,
  soulEchoDuration,
  boonOptionCount,
  rollBoons,
  openBoonChoice,
  rerollBoonChoice,
  pickBoon,
} from './coop/runflags';
export { xpFor, goldFor, magicFindOf, grantXp, grantGold, lootQualityOf, lootRollOptions, modifierRisk } from './rewards';
export { tetherActive } from './coop/tether';
export { fireTriggers, fireTriggersAll, TE } from './combat/triggers';
export { addBuff, removeBuff, buffStacks } from './combat/buffs';
export * as grid from './world/grid';
