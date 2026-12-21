/**
 * Schatten — projectiles, zones and summons used by the class abilities and talents.
 *
 * Numbers in here are the *baseline* (they mirror the base params of the owning ability and are what a talent
 * trigger gets when it spawns the def through an EffectOp). When an ability script spawns a def, the ability's
 * (modded) params take precedence — see docs/classes/schatten.md, "Engine-Anforderungen".
 */
import type { ProjectileDef, SummonDef, ZoneDef } from '../../../types';
import {
  PROJ_BLAST_BOLT,
  PROJ_BOLT,
  PROJ_BOLT_EXPLOSIVE,
  PROJ_KNIFE,
  PROJ_POISON_FLASK,
  PROJ_SMOKE_BOMB,
  SUMMON_CLONE,
  SUMMON_DECOY,
  ZONE_PLAGUE_STORM,
  ZONE_POISON_CLOUD,
  ZONE_POISON_TRAP,
  ZONE_SHADOW_FIELD,
  ZONE_SMOKE,
  ZONE_TRAP,
  add,
} from './helpers';

export const SCHATTEN_PROJECTILES: ProjectileDef[] = [
  // Crossbow basic attack: fast, pierces one enemy.
  { id: PROJ_BOLT, speed: 30, radius: 0.2, lifetime: 0.45, pierce: 1, visual: 'arrow_physical', tags: ['bolt'] },
  // Every Nth crossbow shot: explodes in shadow — carries the 'explosive' synergy tag.
  {
    id: PROJ_BOLT_EXPLOSIVE,
    speed: 28,
    radius: 0.25,
    lifetime: 0.5,
    pierce: 0,
    explodeRadius: 2.2,
    visual: 'arrow_shadow',
    tags: ['bolt', 'explosive'],
  },
  // Skill "Sprengbolzen" (hand crossbow, any weapon).
  {
    id: PROJ_BLAST_BOLT,
    speed: 24,
    radius: 0.3,
    lifetime: 0.55,
    pierce: 0,
    explodeRadius: 2.8,
    visual: 'bolt_shadow_heavy',
    tags: ['bolt', 'explosive'],
  },
  // Throwing knife (Klingenfächer, talent procs): short range, pierces one enemy.
  { id: PROJ_KNIFE, speed: 26, radius: 0.2, lifetime: 0.38, pierce: 1, visual: 'blade_physical', tags: ['knife'] },
  // Lobbed poison flask of "Giftwolke" (only hits at the landing point).
  {
    id: PROJ_POISON_FLASK,
    speed: 14,
    radius: 0.3,
    lifetime: 0.7,
    pierce: 0,
    lobbed: true,
    explodeRadius: 3.2,
    hitsWalls: false,
    visual: 'lob_poison',
    tags: ['flask', 'poison'],
  },
  // Lobbed smoke bomb of "Rauchbombe".
  {
    id: PROJ_SMOKE_BOMB,
    speed: 14,
    radius: 0.3,
    lifetime: 0.6,
    pierce: 0,
    lobbed: true,
    explodeRadius: 3.5,
    hitsWalls: false,
    visual: 'lob_shadow',
    tags: ['flask', 'smoke'],
  },
];

export const SCHATTEN_ZONES: ZoneDef[] = [
  // The armed trap itself. Synergy tag 'shadow_trap' (zone half of "Schattenexplosion").
  {
    id: ZONE_TRAP,
    name: 'Schattenfalle',
    shape: 'circle',
    radius: 2.5,
    duration: 20,
    tickInterval: 0.25,
    tags: ['shadow_trap', 'trap', 'shadow'],
    visual: 'trap_shadow',
    trap: {
      armTime: 0.6,
      trigger: [
        {
          op: 'damage',
          coeff: 1.2,
          dtype: 'shadow',
          target: 'aoeTarget',
          radius: 2.5,
          tags: ['trap', 'aoe', 'skill'],
          vfx: 'explosion_shadow',
        },
        { op: 'status', status: 'root', duration: 1.8, target: 'aoeTarget', radius: 2.5 },
        { op: 'zone', zone: ZONE_SHADOW_FIELD, at: 'target', duration: 4 },
      ],
    },
  },
  // Armed trap of the variant "Giftfalle": still a 'shadow_trap' while armed; leaves a poison cloud when sprung.
  {
    id: ZONE_POISON_TRAP,
    name: 'Giftfalle',
    shape: 'circle',
    radius: 2.5,
    duration: 20,
    tickInterval: 0.25,
    tags: ['shadow_trap', 'trap', 'poison'],
    visual: 'trap_poison',
    trap: {
      armTime: 0.6,
      trigger: [
        {
          op: 'damage',
          coeff: 1.2,
          dtype: 'poison',
          target: 'aoeTarget',
          radius: 2.5,
          tags: ['trap', 'aoe', 'skill'],
          vfx: 'explosion_poison',
        },
        { op: 'status', status: 'poison', stacks: 3, target: 'aoeTarget', radius: 2.5 },
        { op: 'zone', zone: ZONE_POISON_CLOUD, at: 'target', duration: 4 },
      ],
    },
  },
  // Lingering shadow field left by a sprung trap (and by some talents). Also counts as 'shadow_trap'.
  {
    id: ZONE_SHADOW_FIELD,
    name: 'Schattenfeld',
    shape: 'circle',
    radius: 2.5,
    duration: 4,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.15, dtype: 'shadow', target: 'target', tags: ['aoe', 'dot'], canCrit: false },
      { op: 'status', status: 'slow', duration: 0.75, target: 'target' },
    ],
    tags: ['shadow_trap', 'shadow'],
    visual: 'field_shadow',
  },
  // Poison cloud. Synergy tag 'poison_cloud' (zone half of "Giftbrand" with fire).
  {
    id: ZONE_POISON_CLOUD,
    name: 'Giftwolke',
    shape: 'circle',
    radius: 3.2,
    duration: 6,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.12, dtype: 'poison', target: 'target', tags: ['aoe', 'dot'], canCrit: false },
      { op: 'status', status: 'poison', stacks: 1, target: 'target' },
      { op: 'status', status: 'weaken', duration: 1, target: 'target' },
    ],
    tags: ['poison_cloud', 'poison'],
    visual: 'cloud_poison',
  },
  // Smoke of "Rauchbombe": blinds enemies, shelters allies.
  {
    id: ZONE_SMOKE,
    name: 'Rauchwolke',
    shape: 'circle',
    radius: 3.5,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.1, dtype: 'shadow', target: 'target', tags: ['aoe', 'dot'], canCrit: false },
      { op: 'status', status: 'blind', duration: 1, target: 'target' },
    ],
    allyTick: [
      {
        op: 'buff',
        id: 'sc_rauch_deckung',
        name: 'Rauchdeckung',
        stats: [add('dodge', 0.25)],
        duration: 0.75,
        maxStacks: 1,
        target: 'target',
        icon: 'cloud:shadow',
      },
    ],
    tags: ['smoke', 'shadow'],
    visual: 'cloud_shadow',
  },
  // Ultimate of the Giftmeister: storm attached to the caster. Also counts as 'poison_cloud'.
  {
    id: ZONE_PLAGUE_STORM,
    name: 'Seuchensturm',
    shape: 'circle',
    radius: 5.5,
    duration: 8,
    tickInterval: 0.5,
    attached: true,
    enemyTick: [
      { op: 'damage', coeff: 0.35, dtype: 'poison', target: 'target', tags: ['aoe', 'dot', 'ultimate'], canCrit: false },
      { op: 'status', status: 'poison', stacks: 1, target: 'target' },
      { op: 'status', status: 'weaken', duration: 1.5, target: 'target' },
    ],
    tags: ['poison_cloud', 'poison', 'storm'],
    visual: 'storm_poison',
  },
];

export const SCHATTEN_SUMMONS: SummonDef[] = [
  // Stationary decoy: taunts, barely fights, explodes when destroyed or expiring.
  {
    id: SUMMON_DECOY,
    name: 'Doppelgänger',
    model: 'summon_doppelgaenger',
    radius: 0.45,
    hpPct: 0.5,
    damageCoeff: 0.15,
    speed: 0,
    duration: 6,
    // Pool size for decoys raised by talents ("Seelentausch" raises two). The ability pool holds
    // `sc_doppelgaenger.params.cap` (1) + minionCount.
    cap: 2,
    ai: 'decoy',
    attack: { range: 1.8, cooldown: 1.4, windup: 0.3, dtype: 'shadow' },
    tags: ['decoy', 'shadow', 'doppelgaenger'],
    taunt: true,
    onDeath: [
      {
        op: 'damage',
        coeff: 1.4,
        dtype: 'shadow',
        target: 'aoeSelf',
        radius: 3,
        tags: ['aoe', 'summon'],
        vfx: 'explosion_shadow',
      },
    ],
  },
  // Fighting shadow clone of the Trickster ultimate "Maskenball".
  {
    id: SUMMON_CLONE,
    name: 'Schattenklon',
    model: 'summon_doppelgaenger',
    radius: 0.45,
    hpPct: 0.4,
    damageCoeff: 0.45,
    speed: 7,
    duration: 10,
    cap: 3,
    ai: 'melee',
    attack: { range: 2, cooldown: 0.8, windup: 0.2, dtype: 'shadow' },
    tags: ['clone', 'shadow', 'doppelgaenger'],
    taunt: false,
    onDeath: [
      {
        op: 'damage',
        coeff: 1.5,
        dtype: 'shadow',
        target: 'aoeSelf',
        radius: 3,
        tags: ['aoe', 'summon', 'ultimate'],
        vfx: 'explosion_shadow',
      },
    ],
  },
];
