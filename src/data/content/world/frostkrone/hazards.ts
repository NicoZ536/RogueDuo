/**
 * Frostkrone — HazardDefs (ids from docs/REGION_BRIEFS.md §4.2).
 *
 * Scripts: 'slippery', 'freezing' and 'periodic_zone' are generic hazard scripts; 'fk_collapsing_ice'
 * (generic 'collapse' + 'random_strike' in one instance) and 'fk_blizzard_gust' are region scripts.
 * Hazard damage is expressed as a fraction of the victim's max hp (bosses take 1/10) so that it needs no
 * level scaling. Exact rules and parameter meanings: docs/regions/frostkrone.md ("Engine-Anforderungen", d).
 */
import type { HazardDef } from '../../../types';

export const FK_HAZARDS: HazardDef[] = [
  {
    id: 'hz_ice_floor',
    name: 'Glatteis',
    desc: 'Blankes Eis: Ihr beschleunigt und bremst träge, Ausweichschritte tragen weiter. Wer nicht aufpasst, rutscht in die nächste Gefahr.',
    script: 'fk_ice_floor',
    params: {
      tile: 4, // Tile.Ice; zones tagged 'slippery' apply the same rules
      accelMul: 0.3, // acceleration −70 %
      brakeMul: 0.3, // braking −70 %
      dashDistanceMul: 1.4, // dashes carry 40 % farther
      knockbackMul: 1.5, // knockbacks carry farther as well
    },
    visual: 'fk_ice_floor',
    affectsEnemies: true, // enemies without the tag 'ice_sure' slide too
  },
  {
    id: 'hz_frost_aura',
    name: 'Kälte',
    desc: 'In offenen Räumen steigt die Kälte. Feuerschalen und Rastfeuer senken sie; wer nah beim Partner bleibt, friert nur halb so schnell. Ist das Maß voll, erstarrt ihr.',
    script: 'fk_frost_aura',
    params: {
      max: 100,
      risePerSec: 3, // alone: full after ~33 s of combat
      partnerRange: 5,
      partnerRiseMul: 0.5, // partner within range: half the rise
      soloRiseMul: 0.5, // alone: as if a partner stood close by
      combatOnly: 1, // rises only while enemies are alive …
      idleFallPerSec: 2, // … and falls slowly otherwise
      heatRadius: 5, // lit fk_brazier / campfire / campfire_rest
      heatFallPerSec: 14,
      fireZoneFallPerSec: 6, // standing in a zone tagged 'fire_field'
      chillAt: 0.5, // from this fraction on: 1 stack of chill, refreshed
      chill2At: 0.8, // from this fraction on: 2 stacks
      freezeDuration: 1.5,
      freezeDmgPctMaxHp: 0.08,
      afterFreezeFactor: 0.5, // meter is halved after the freeze
      blizzardMul: 1.5, // weather 'blizzard'
      clearColdMul: 1.25, // weather 'clear_cold'
    },
    dtype: 'frost',
    status: 'freeze',
    visual: 'fk_frost_aura',
  },
  {
    id: 'hz_freeze_zone',
    name: 'Gefrierfeld',
    desc: 'Der Boden atmet aus, und was darauf steht, erstarrt. Das Feld kündigt sich anderthalb Sekunden lang an – auch den Hohlen.',
    script: 'fk_freeze_zone',
    params: {
      shape: 0, // 0 = circle (radius), 1 = rect (halfWidth × halfLength); set per instance by the generator
      radius: 2.5,
      halfWidth: 1.5,
      halfLength: 4,
      period: 7,
      phaseJitter: 1, // random phase offset per instance so that fields do not pulse in sync
      warn: 1.5,
      active: 0.3,
      dmgPctMaxHp: 0.1,
      freezeDuration: 2,
      leavesIce: 0, // 1 = converts its footprint to slippery ground for `period` seconds (used in boss arenas)
    },
    dtype: 'frost',
    status: 'freeze',
    visual: 'fk_freeze_zone',
    affectsEnemies: true,
  },
  {
    id: 'hz_collapsing_ice',
    name: 'Brechendes Eis',
    desc: 'Dünne Eisplatten reißen unter Last und stürzen in die Spalte. Von der Decke lösen sich Zapfen. Beides hört man, bevor man es sieht.',
    script: 'fk_collapsing_ice',
    params: {
      // collapse part (Tile.Cracked and Tile.Bridge inside the instance area)
      collapseDelay: 1.2,
      fallDmgPctMaxHp: 0.15,
      respawnIframes: 1,
      restoreAfter: 0, // 0 = stays a Pit for the rest of the room
      enemiesTrigger: 1, // non-flying enemies crack the ice as well
      largeInstant: 1, // enemies with radius ≥ 1 break it without delay
      enemyFallDmgPctMaxHp: 0.35,
      // falling icicles (random_strike part)
      icicleInterval: 8,
      icicleJitter: 3,
      icicleWarn: 1,
      icicleRadius: 1.5,
      icicleDmgPctMaxHp: 0.12,
      icicleAimAtPlayer: 0.6, // probability that a strike targets a player's position instead of a random cell
    },
    dtype: 'physical',
    visual: 'fk_collapsing_ice',
    affectsEnemies: true,
  },
  {
    id: 'hz_blizzard_gust',
    name: 'Sturmbö',
    desc: 'Der Sturm holt Luft, dann fegt er quer durch den Raum und schiebt alles vier Schritte mit. Hinter Säulen und Felsen steht man im Windschatten.',
    script: 'fk_blizzard_gust',
    params: {
      interval: 9,
      intervalJitter: 2,
      warn: 1.6,
      laneWidth: 6, // width of the gust lane across the whole room
      push: 4, // metres along the wind direction
      pushTime: 0.6,
      dirJitterDeg: 20, // deviation from the room's wind direction per gust
      leeDistance: 2.5, // within this distance leeward of a wall / tall prop the gust has no effect
      chillStacks: 1,
      coldAdd: 6, // added to the cold meter of hz_frost_aura
      flyingPushMul: 1.5, // flying enemies are carried farther
    },
    dtype: 'frost',
    status: 'chill',
    visual: 'fk_blizzard_gust',
    affectsEnemies: true,
  },
];
