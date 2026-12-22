/**
 * DATA CONTRACT — definition types for all data-driven game content.
 *
 * Content modules (src/data/content/**) create plain objects of these types and register them in the
 * registry (src/data/registry.ts). The simulation, meta-progression, renderer and UI only ever read
 * definitions through the registry. Adding an enemy / item / talent / region must not require engine changes:
 * if a definition needs new behaviour, add a script (ability script, attack pattern, effect script) and
 * reference it by id.
 *
 * Conventions
 *  - ids: lower_snake ASCII, globally unique per registry category.
 *  - name/desc/text: German, player facing. `desc` may contain {param} placeholders resolved from `params`.
 *  - numbers: seconds, metres, fractions (0.25 = 25 %).
 */
import type {
  ClassId,
  DamageType,
  HubBuildingId,
  ItemKind,
  Rarity,
  RegionId,
  RoomType,
  StatusId,
  WeaponFamilyId,
} from '../shared/ids';

// ─────────────────────────────────────────────────────────────────────────────
// Stats & modifiers
// ─────────────────────────────────────────────────────────────────────────────

export type StatId =
  | 'maxHp'
  | 'hpRegen' // hp per second
  | 'armor' // reduces physical damage: taken = dmg * 100 / (100 + armor)
  | 'resAll' // fraction, added to every elemental resistance
  | `res_${DamageType}` // fraction 0..0.75 (negative = weakness)
  | 'power' // generic damage increase (fraction)
  | `dmg_${DamageType}` // damage increase for one damage type (fraction)
  | 'dmgMelee'
  | 'dmgRanged'
  | 'dmgSpell'
  | 'dmgAoe'
  | 'dmgDot'
  | 'dmgBasic'
  | 'dmgSkill'
  | 'dmgUltimate'
  | 'dmgVsElite'
  | 'dmgVsBoss'
  | 'dmgVsStatus' // vs. targets with at least one debuff
  | 'weaponDamage' // flat base damage (mostly from the weapon)
  | 'attackSpeed' // fraction, speeds up basic attacks
  | 'castSpeed' // fraction, speeds up skill wind-ups
  | 'critChance' // fraction
  | 'critDamage' // fraction on top of 1.5x base (0.5 = 2.0x)
  | 'moveSpeed' // fraction
  | 'cdr' // cooldown reduction, fraction, capped at 0.6
  | 'resourceMax'
  | 'resourceRegen' // per second
  | 'resourceOnHit'
  | 'dashCharges'
  | 'dashCdr'
  | 'lifesteal' // fraction of damage dealt
  | 'healPower' // outgoing healing increase
  | 'healTaken' // incoming healing increase
  | 'shieldPower'
  | 'statusChance'
  | 'statusDuration'
  | 'areaSize'
  | 'projSpeed'
  | 'projCount' // additional projectiles (integer add)
  | 'range'
  | 'duration' // zone / buff / summon duration increase
  | 'minionDamage'
  | 'minionHp'
  | 'minionCount' // additional max minions (integer add)
  | 'thorns' // flat damage reflected to melee attackers (scaled by weaponDamage)
  | 'dodge' // chance to fully avoid a hit, capped at 0.5
  | 'damageTaken' // use op 'more' with negative values for damage reduction
  | 'ccResist'
  | 'xpGain'
  | 'goldFind'
  | 'magicFind'
  | 'soulGain' // shared soul-energy gain
  | 'ultCharge' // ultimate charge rate
  | 'potionCharges'
  | 'potionPower'
  | 'reviveSpeed'
  | 'pickupRadius';

/**
 * final = (base + Σ add) * (1 + Σ inc) * Π (1 + more)
 * 'add' for flat values, 'inc' for additive percentages, 'more' for multiplicative percentages.
 */
export type StatOp = 'add' | 'inc' | 'more';

export interface StatMod {
  stat: StatId;
  op: StatOp;
  value: number;
}

/** Modifies one numeric parameter or toggles a behaviour flag of an ability. */
export interface AbilityMod {
  /** Ability id, or `tag:<tag>` to hit every ability carrying the tag, or `slot:basic|skill|dash|ultimate`. */
  ability: string;
  /** Name of the entry in AbilityDef.params (or one of: cooldown, cost, windup, recover, range, charges). */
  param?: string;
  op?: StatOp;
  value?: number;
  /** Behaviour flag the ability script checks, e.g. 'meteor', 'homing', 'leaves_fire'. */
  flag?: string;
}

export type TriggerEvent =
  | 'onHit' // owner damaged an enemy (direct hits, not DoT ticks)
  | 'onBasicHit'
  | 'onSkillHit'
  | 'onCrit'
  | 'onKill'
  | 'onEliteKill'
  | 'onDamaged' // owner took damage
  | 'onDodge'
  | 'onBlock' // damage fully absorbed by a shield
  | 'onShieldBreak'
  | 'onDash'
  | 'onCast' // any skill cast (not basic)
  | 'onUltimate'
  | 'onHeal' // owner healed someone
  | 'onStatusApplied' // owner applied a status to an enemy
  | 'onLowHp' // owner dropped below cond.hpBelow (default 0.3)
  | 'onRoomStart'
  | 'onRoomClear'
  | 'onRevive' // owner revived partner or was revived
  | 'onAllyDowned'
  | 'onSynergy' // a co-op synergy involving the owner fired
  | 'onSoulAct'
  | 'onInterval' // every `interval` seconds while in combat
  | 'onPotion'
  | 'onSummon'
  | 'onMinionDeath'
  | 'onPickup'; // health / soul orb collected

export interface TriggerCond {
  abilityId?: string;
  abilityTag?: string;
  dtype?: DamageType;
  /** Target (for hit-like events) currently has this status. */
  targetStatus?: StatusId;
  /** Owner currently has this status. */
  selfStatus?: StatusId;
  hpBelow?: number;
  hpAbove?: number;
  targetHpBelow?: number;
  targetHpAbove?: number;
  targetIsElite?: boolean;
  targetIsBoss?: boolean;
  /** Partner is alive and within this many metres. */
  partnerWithin?: number;
  /** Partner is farther away than this many metres (or absent). */
  partnerBeyond?: number;
  partnerDowned?: boolean;
  /** Fires only on every Nth qualifying event. */
  everyNth?: number;
  resourceAbove?: number;
  resourceBelow?: number;
  /** For onStatusApplied: which status. */
  status?: StatusId;
  /** For onSynergy: which synergy (omit = any). */
  synergyId?: string;
  /** Requires that at least this many enemies are within 6 m. */
  enemiesNear?: number;
}

export type EffectTarget =
  | 'target' // the event's target (hit enemy, healed ally …)
  | 'self'
  | 'partner'
  | 'allies' // both players (+ summons when sensible)
  | 'aoeTarget' // enemies within `radius` of the event target
  | 'aoeSelf' // enemies within `radius` of the owner
  | 'nearest' // nearest enemy to the owner
  | 'random' // random enemy within `radius` (default 12 m)
  | 'lowestAlly'
  | 'allEnemies'; // every enemy in the room

/** One atomic gameplay effect. Used by triggers, consumables, synergies, events and scripts. */
export type EffectOp =
  | {
      op: 'damage';
      /** Multiplier of the owner's attack damage (weaponDamage * power …). */
      coeff?: number;
      flat?: number;
      /** Fraction of the target's max hp (bosses take 1/10 of it). */
      pctTargetMaxHp?: number;
      dtype: DamageType;
      target: EffectTarget;
      radius?: number;
      /** Jump to up to N further enemies (chain lightning style). */
      chains?: number;
      tags?: string[];
      canCrit?: boolean;
      vfx?: string;
    }
  | { op: 'status'; status: StatusId; stacks?: number; duration?: number; target: EffectTarget; radius?: number; chance?: number }
  | { op: 'cleanse'; target: EffectTarget; count?: number }
  | { op: 'heal'; pctMaxHp?: number; coeff?: number; flat?: number; target: EffectTarget; radius?: number; vfx?: string }
  | { op: 'shield'; pctMaxHp?: number; coeff?: number; flat?: number; duration: number; target: EffectTarget }
  | {
      op: 'buff';
      /** Buff id (unique per source); re-applying refreshes / stacks. */
      id: string;
      name?: string;
      stats: StatMod[];
      duration: number;
      maxStacks?: number;
      target: EffectTarget;
      icon?: string;
    }
  | { op: 'resource'; amount?: number; pct?: number; target?: EffectTarget }
  | { op: 'soulEnergy'; amount: number }
  | { op: 'ultCharge'; amount: number; target?: EffectTarget }
  | { op: 'cooldown'; ability?: string; seconds?: number; pct?: number }
  | {
      op: 'projectile';
      proj: string; // ProjectileDef id
      count?: number;
      spreadDeg?: number;
      coeff: number;
      dtype: DamageType;
      aim: 'target' | 'nearest' | 'facing' | 'random' | 'ring';
      tags?: string[];
    }
  | {
      op: 'zone';
      zone: string; // ZoneDef id
      at: 'target' | 'self' | 'partner';
      duration?: number;
      radius?: number;
      coeff?: number;
      dtype?: DamageType;
    }
  | { op: 'summon'; summon: string; count?: number; duration?: number; at?: 'self' | 'target' }
  | { op: 'knockback'; force: number; target: EffectTarget; radius?: number }
  | { op: 'vfx'; fx: string; at: 'target' | 'self'; scale?: number }
  | { op: 'script'; id: string; args?: Record<string, number | string | boolean> };

export interface TriggerDef {
  /** Optional stable id (needed for icd / counters; auto-derived from the source when omitted). */
  id?: string;
  on: TriggerEvent;
  cond?: TriggerCond;
  /** Probability 0..1 (default 1). */
  chance?: number;
  /** Internal cooldown in seconds. */
  icd?: number;
  /** For onInterval. */
  interval?: number;
  effects: EffectOp[];
}

/**
 * Everything a talent, item, artifact, boon, set bonus, hub bonus … can contribute to a character.
 * The simulation compiles all bundles of a player into one CompiledBuild.
 */
export interface ModBundle {
  stats?: StatMod[];
  abilityMods?: AbilityMod[];
  triggers?: TriggerDef[];
  /** Unlocks abilities for the loadout. */
  grantAbilities?: string[];
  /** Free-form gameplay flags queried by scripts (e.g. 'dash_explodes', 'minions_inherit_burn'). */
  flags?: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Status effects
// ─────────────────────────────────────────────────────────────────────────────

export type StatusFlag =
  | 'stun' // cannot move or act
  | 'root' // cannot move
  | 'freeze' // stun + shatter interaction
  | 'silence' // cannot use skills
  | 'confuse' // enemies: attack random targets; players: inverted movement
  | 'fear' // runs away
  | 'blind' // enemies miss / reduced aggro range
  | 'stealth'
  | 'invulnerable'
  | 'unstoppable'; // immune to crowd control

export interface StatusDef {
  id: StatusId;
  name: string;
  desc: string;
  kind: 'dot' | 'debuff' | 'cc' | 'buff';
  /** Default duration in seconds. */
  duration: number;
  /** refresh: re-applying resets duration; stack: adds a stack and refreshes; independent: each stack has its own timer. */
  stacking: 'refresh' | 'stack' | 'independent';
  maxStacks: number;
  /** Damage over time: every `tickInterval` deal `tickCoeff` * applier attack damage per stack. */
  dtype?: DamageType;
  tickInterval?: number;
  tickCoeff?: number;
  /** Fraction of the victim's max hp per tick per stack (in addition to tickCoeff). Bosses take 1/10. */
  tickPctMaxHp?: number;
  /** Stat changes per stack while active. */
  stats?: StatMod[];
  flags?: StatusFlag[];
  /** Crowd control: bosses and enemies with ccResist shorten the duration; `hardCc` is blocked by 'unstoppable'. */
  hardCc?: boolean;
  /** After expiring, the victim is immune to this status for this many seconds (anti stun-lock). */
  immunityAfter?: number;
  icon: string;
  color: string;
  /** VFX id the renderer attaches while the status is active. */
  vfx?: string;
  audio?: string;
}

/** What happens when a status meets another status or a damage type on the same target. */
export interface StatusInteractionDef {
  id: string;
  name: string;
  desc: string;
  /** Present status on the target … */
  has: StatusId;
  /** … meets an incoming status … */
  incomingStatus?: StatusId;
  /** … or an incoming hit of this damage type. */
  incomingDtype?: DamageType;
  /** Minimum stacks of `has` required. */
  minStacks?: number;
  /** Hit interactions only: the incoming hit must deal at least this fraction of the target's max hp ("heavy hit"). */
  minHitPct?: number;
  /** Hit interactions only: the incoming hit must be a critical hit. */
  requiresCrit?: boolean;
  /** Remove `has` when the interaction fires. */
  consume?: boolean;
  /** Prevent the incoming status from being applied. */
  blockIncoming?: boolean;
  /** Multiplies the incoming hit. */
  damageMul?: number;
  effects?: EffectOp[];
  vfx?: string;
  icd?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Abilities, projectiles, zones, summons
// ─────────────────────────────────────────────────────────────────────────────

/** Animation ids understood by the renderer's character rigs. Order is the wire encoding (u8). */
export const ANIM_IDS = [
  'idle',
  'walk',
  'run',
  'attack1',
  'attack2',
  'attack3',
  'attack_heavy',
  'shoot',
  'cast1',
  'cast2',
  'cast_ground',
  'channel',
  'dash',
  'hit',
  'stunned',
  'death',
  'downed',
  'revive',
  'interact',
  'victory',
  'defeat',
  'spawn',
  'block',
  'roar',
  'special1',
  'special2',
  'special3',
  'special4',
  'leap',
  'spin',
  'summon',
  'burrow',
] as const;
export type AnimId = (typeof ANIM_IDS)[number];

export type AbilitySlotKind = 'basic' | 'skill' | 'dash' | 'ultimate';
export type Targeting =
  | 'enemy' // auto-aims at the best enemy in range (falls back to facing direction)
  | 'ally' // partner (falls back to self)
  | 'self'
  | 'dir' // facing / aimed direction
  | 'ground'; // ground point: best enemy cluster in range, or manual aim point

export interface AbilityDef {
  id: string;
  /** 'enemy' marks abilities owned by enemy defs (not selectable by players). */
  owner: ClassId | 'shared' | 'enemy';
  name: string;
  desc: string;
  icon: string;
  slot: AbilitySlotKind;
  /** Specialisation id this ability belongs to (class-general abilities omit it). */
  spec?: string;
  /** Basic attacks are bound to a weapon family. */
  weapon?: WeaponFamilyId;
  cooldown: number;
  charges?: number;
  /** Resource cost (negative = generates). */
  cost: number;
  /** Seconds from button press until the effect happens. */
  windup: number;
  /** Seconds after the effect during which no other ability can start (movement allowed per moveFactor). */
  recover: number;
  /** Movement speed factor while winding up / channeling (0 = rooted, 1 = free). */
  moveFactor: number;
  range: number;
  targeting: Targeting;
  dtype?: DamageType;
  /** e.g. 'melee','ranged','spell','aoe','projectile','summon','heal','movement','fire','frost','channel','shield','trap','wind','explosive'. */
  tags: string[];
  anim: AnimId;
  /** Tunable numbers read by the script, e.g. { coeff: 1.2, radius: 3, count: 3 }. */
  params: Record<string, number>;
  /** AbilityScript id (defaults to `id`). */
  script?: string;
  /** Character level at which the ability becomes available without a talent (omit when talent-granted). */
  unlockLevel?: number;
  /** VFX / audio ids (see docs/AUDIO_PLAN.md for the naming scheme). */
  vfx?: { cast?: string; impact?: string; trail?: string; zone?: string };
  audio?: { cast?: string; impact?: string };
  /** Ultimate charge needed (ultimates only; default 100). */
  ultCost?: number;
}

export interface ProjectileDef {
  id: string;
  speed: number;
  radius: number;
  lifetime: number;
  /** How many enemies it passes through before expiring (0 = stops at the first). -1 = infinite. */
  pierce: number;
  /** Turn rate in rad/s towards the nearest valid target (0 = straight). */
  homing?: number;
  /** Explodes on impact / expiry with this radius. */
  explodeRadius?: number;
  /** Flies in an arc and only hits at the landing point. */
  lobbed?: boolean;
  /** Bounces between targets. */
  bounces?: number;
  /** Returns to the owner at the end of its range (boomerang). */
  returns?: boolean;
  /** Collides with walls (default true). */
  hitsWalls?: boolean;
  visual: string;
  tags?: string[];
  onHit?: EffectOp[];
}

export interface ZoneDef {
  id: string;
  name?: string;
  shape: 'circle' | 'ring' | 'rect' | 'cone';
  radius: number;
  /** rect: half extents; cone: half angle (rad) in `width`. */
  width?: number;
  duration: number;
  tickInterval: number;
  /** Effects applied to enemies of the owner inside the zone each tick. */
  enemyTick?: EffectOp[];
  /** Effects applied to allies of the owner inside the zone each tick. */
  allyTick?: EffectOp[];
  /** Moves with its owner. */
  attached?: boolean;
  /** Used by co-op synergies (zone + ability), e.g. 'wind','poison_cloud','heal_circle','shadow_trap','fire_field','ice_field','water'. */
  tags: string[];
  visual: string;
  /** Trap behaviour: arms after `armTime`, triggers once when an enemy enters. */
  trap?: { armTime: number; trigger: EffectOp[] };
}

export interface SummonDef {
  id: string;
  name: string;
  model: string;
  scale?: number;
  radius: number;
  /** Fractions of the owner's stats. */
  hpPct: number;
  damageCoeff: number;
  speed: number;
  duration: number;
  /** Max simultaneously alive per owner (before minionCount). */
  cap: number;
  ai: 'melee' | 'ranged' | 'tank' | 'healer' | 'turret' | 'kamikaze' | 'decoy';
  attack: { range: number; cooldown: number; windup: number; dtype: DamageType; proj?: string; radius?: number; status?: StatusId };
  tags: string[];
  /** Taunts enemies. */
  taunt?: boolean;
  onDeath?: EffectOp[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Classes & talents
// ─────────────────────────────────────────────────────────────────────────────

export interface ResourceDef {
  /** e.g. Wut, Mana, Fokus, Essenz, Glaube, Seelenkraft */
  name: string;
  color: string;
  max: number;
  regen: number;
  /** Fraction of max at the start of a room. */
  startPct: number;
  /** Gained per basic attack hit. */
  onBasicHit: number;
  /** Lost per second out of combat (rage-like resources). */
  decay: number;
}

export interface SpecDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  color: string;
  /** Talent tree id of this specialisation. */
  tree: string;
  ultimate: string;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  role: string;
  desc: string;
  lore: string;
  color: string;
  /** Difficulty rating 1..3 shown in the class overview. */
  complexity: number;
  model: string;
  resource: ResourceDef;
  /** Stats at level 1 and growth per level. */
  baseStats: Partial<Record<StatId, number>>;
  perLevel: Partial<Record<StatId, number>>;
  weapons: readonly WeaponFamilyId[];
  /** Basic attack ability per weapon family. */
  basicAttacks: Record<string, string>;
  dash: string;
  /** Skills available from level 1 (default loadout). */
  starterSkills: [string, string, string];
  specs: [SpecDef, SpecDef, SpecDef];
  /** Tree ids. */
  classTree: string;
  modsTree: string;
  passivesTree: string;
  /** Always-on class mechanic (shown as class passive), e.g. Blutrausch stacks. */
  passive: { name: string; desc: string; bundle: ModBundle };
  voiceProfile?: string;
}

export type TalentKind =
  | 'passive'
  | 'active' // grants an ability
  | 'mod' // modifies an ability's behaviour
  | 'branch' // mutually exclusive choice (see exclusiveGroup)
  | 'synergy' // interacts with partner / other systems
  | 'ultimate'
  | 'mechanic' // class-specific mechanic change
  | 'coop'
  | 'mastery' // multi-rank sink at the end of a tree
  | 'keystone'; // build-defining, usually with a drawback

export interface TalentNode {
  id: string;
  name: string;
  /** May reference {v} (= value for the current / next rank) placeholders; see `descValues`. */
  desc: string;
  /** Values per rank for the {v}, {v2} placeholders: descValues[placeholder][rank-1]. */
  descValues?: Record<string, number[]>;
  icon: string;
  kind: TalentKind;
  maxRank: number;
  /** Layout position in abstract grid units (x: column, y: tier; UI scales it). */
  pos: { x: number; y: number };
  /** Node ids that must have at least 1 rank (all of them unless requiresAny). */
  requires?: string[];
  requiresAny?: boolean;
  /** Points that must already be spent in this tree. */
  requiredPoints?: number;
  /** Minimum character / class / pact level. */
  requiredLevel?: number;
  /** Nodes sharing a group are mutually exclusive. */
  exclusiveGroup?: string;
  /** Applied once per rank (numeric values are multiplied by the rank). */
  perRank?: ModBundle;
  /** Applied once as soon as rank >= 1 (flags, triggers, unlocks). */
  atRank1?: ModBundle;
  /** Applied when the node is maxed. */
  atMax?: ModBundle;
  /** Ability this node changes — the UI shows a before/after preview for it. */
  previewAbility?: string;
  /** Point cost per rank (default 1). */
  cost?: number;
}

export type TalentTreeKind = 'class' | 'spec' | 'mods' | 'passives' | 'character' | 'coop' | 'permanent';

export interface TalentTreeDef {
  id: string;
  name: string;
  desc: string;
  kind: TalentTreeKind;
  classId?: ClassId;
  specId?: string;
  /** Which point pool pays for this tree. */
  pool: 'class' | 'character' | 'coop' | 'permanent';
  nodes: TalentNode[];
  color?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Enemies & bosses
// ─────────────────────────────────────────────────────────────────────────────

export type EnemyCategory =
  | 'swarmer' // fast weak melee
  | 'melee'
  | 'armored'
  | 'ranged'
  | 'caster'
  | 'summoner'
  | 'assassin'
  | 'brute' // large creature
  | 'support'
  | 'bomber'
  | 'turret'
  | 'miniboss'
  | 'boss';

export type AiArchetype =
  | 'chaser' // run at target, melee
  | 'charger' // telegraphed line charges
  | 'kiter' // keeps distance, shoots
  | 'caster' // keeps distance, ground AoEs
  | 'summoner' // hides behind others, summons adds
  | 'assassin' // teleports / stealths behind the weaker target
  | 'guardian' // slow, frontal shield, protects others
  | 'leaper' // jumps onto targets
  | 'bomber' // runs in and explodes
  | 'turret' // stationary
  | 'burrower' // submerges and re-emerges
  | 'support' // heals / buffs allies, flees
  | 'boss'; // driven by BossDef phases

export interface EnemyAttackDef {
  id: string;
  name?: string;
  /** AttackPattern script id, e.g. 'melee_arc','slam','charge','shot','spread','ring','ground_aoe','beam','summon','teleport_strike','leap','breath','mortar','trail','pull','wave'. */
  pattern: string;
  cooldown: number;
  /** Usable when the target distance is within [min, max]. */
  range: [number, number];
  windup: number;
  recover: number;
  /** Multiplier of the enemy's damage stat. */
  dmg: number;
  dtype: DamageType;
  params: Record<string, number>;
  status?: { id: StatusId; chance: number; duration?: number; stacks?: number };
  anim: AnimId;
  /** Selection weight (default 1). */
  weight?: number;
  /** ProjectileDef / ZoneDef / EnemyDef id used by the pattern. */
  proj?: string;
  zone?: string;
  summon?: string;
  /** Telegraph visual style override. */
  telegraph?: 'circle' | 'cone' | 'line' | 'ring' | 'rect' | 'none';
  audio?: string;
  vfx?: string;
  /** Only on this difficulty order or above / only in New Game Plus. */
  minDifficulty?: number;
  ngPlus?: boolean;
  /** Attack id (same enemy) that is started immediately after this one finishes (combo chains). */
  chain?: string;
}

/** How many of its kind the spawn code may send into a fight (additive; summons and scripted spawns do not count). */
export interface SpawnLimit {
  /** In one wave, elites included. */
  perWave?: number;
  /** In one room, over all its waves and fights. */
  perRoom?: number;
  /** … in challenge rooms of the last story stage (default: `perRoom`). */
  perRoomLateChallenge?: number;
  /** Alive at the same time, also across overlapping waves. */
  alive?: number;
  /** … against a single player (default: `alive`). */
  aliveSolo?: number;
}

export interface EnemyDef {
  id: string;
  name: string;
  region: RegionId | 'any';
  category: EnemyCategory;
  /** Bestiary text. */
  desc: string;
  /** Short hint shown in the bestiary, e.g. "Schwach gegen Feuer. Weicht nach dem Sprung nicht aus." */
  weakness: string;
  model: string;
  scale: number;
  radius: number;
  /** Base values at enemy level 1; scaled by level, difficulty and player count in the sim. */
  hp: number;
  damage: number;
  speed: number;
  armor: number;
  resist?: Partial<Record<DamageType, number>>;
  ccResist?: number;
  statusImmune?: StatusId[];
  xp: number;
  /** Spawn budget cost. */
  threat: number;
  ai: { archetype: AiArchetype; params?: Record<string, number> };
  attacks: EnemyAttackDef[];
  /** Earliest story expedition stage of its region (1..3) in which it appears. */
  minStage?: number;
  spawnLimit?: SpawnLimit;
  flying?: boolean;
  /** Loot table id (defaults by category). */
  loot?: string;
  tags?: string[];
  onDeath?: EffectOp[];
  audio?: { aggro?: string; hit?: string; death?: string };
  /** Short staging cutscene played when the enemy's room starts (seal wardens). Bosses use BossDef.introCutscene. */
  introCutscene?: string;
  /** Dialog played right before the fight starts (after the intro cutscene, if any). */
  introDialog?: string;
}

export interface BossPhaseDef {
  name: string;
  /** Phase starts when hp fraction drops to this value (first phase = 1). */
  hpBelow: number;
  /** Attack ids (from EnemyDef.attacks) used in this phase. */
  attacks: string[];
  /** Mechanic script ids active in this phase (co-op runes, tethers, arena changes …). */
  mechanics?: string[];
  /** Numeric parameters per mechanic id (radius, duration, counts …). */
  mechanicParams?: Record<string, Record<string, number>>;
  /** Run on phase entry (invulnerable transition). */
  onEnter?: { cutscene?: string; announce?: string; effects?: EffectOp[]; script?: string; duration?: number };
  speedMul?: number;
  dmgMul?: number;
  /** Audio event for the phase music, e.g. music_boss_phase_2. */
  music?: string;
  /** Changes of the arena (hazards toggled) when the phase begins. */
  arenaState?: string;
}

export interface BossDef extends EnemyDef {
  title: string;
  phases: BossPhaseDef[];
  /** Arena generator id. */
  arena: string;
  introCutscene?: string;
  deathCutscene?: string;
  /** Extra attacks / mechanics on higher difficulties and in Ewige Finsternis are flagged on the attacks themselves. */
  enrageAfter?: number;
  trophy: string;
  lore: string;
  voiceProfile?: string;
}

export interface EliteAffixDef {
  id: string;
  name: string;
  desc: string;
  color: string;
  stats?: StatMod[];
  /** Enemy-side multipliers. */
  hpMul?: number;
  dmgMul?: number;
  speedMul?: number;
  /** Script id implementing the behaviour (burn trails, explosions on death, link to another elite …). */
  script?: string;
  /** Affixes that cannot be combined with this one. */
  excludes?: string[];
  minDifficulty?: number;
  ngPlus?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Items
// ─────────────────────────────────────────────────────────────────────────────

export interface StatRange {
  stat: StatId;
  op: StatOp;
  /** Value at item level 1 and at item level 60 (linear in between), each as [min, max] roll range. */
  lo: [number, number];
  hi: [number, number];
}

export interface ItemBaseDef {
  id: string;
  name: string;
  kind: ItemKind;
  weaponFamily?: WeaponFamilyId;
  /** Classes that can equip it (omit = all). Weapons derive it from the family. */
  classes?: ClassId[];
  /** Always present stats (weapon damage, armor …). */
  implicit: StatRange[];
  icon: string;
  /** Visual id for the equipped weapon model. */
  model?: string;
  /** Armour weight class for visuals / flavour. */
  weight?: 'light' | 'medium' | 'heavy';
  desc?: string;
  /** Lowest item level at which the loot generator picks this base (base tiers; default 1). */
  minIlvl?: number;
  /** Grammatical gender of `name` (m / f / n / plural) so prefix affixes can be declined: "Lodernd" -> "Loderndes Großschwert". */
  gender?: 'm' | 'f' | 'n' | 'pl';
}

export interface AffixDef {
  id: string;
  /** Name fragment: prefix e.g. "Lodernd", suffix e.g. "des Bären". */
  name: string;
  type: 'prefix' | 'suffix';
  kinds: ItemKind[];
  stat: StatId;
  op: StatOp;
  lo: [number, number];
  hi: [number, number];
  weight: number;
  classes?: ClassId[];
  /** Minimum rarity on which it can roll. */
  minRarity?: Rarity;
  tags?: string[];
}

/** Special mechanic of a legendary / mythic item. */
export interface LegendaryPowerDef {
  id: string;
  name: string;
  desc: string;
  bundle: ModBundle;
}

export interface UniqueItemDef {
  id: string;
  name: string;
  base: string;
  rarity: 'legendary' | 'mythic';
  power: string;
  /** Guaranteed affixes (the rest are rolled). */
  fixedAffixes?: string[];
  set?: string;
  lore: string;
  classes?: ClassId[];
  /** Drop restrictions. */
  region?: RegionId;
  boss?: string;
  minDifficulty?: number;
  ngPlus?: boolean;
}

export interface SetDef {
  id: string;
  name: string;
  classes?: ClassId[];
  pieces: string[]; // UniqueItemDef ids
  bonuses: { count: number; desc: string; bundle: ModBundle }[];
  lore?: string;
}

export interface ArtifactDef {
  id: string;
  name: string;
  desc: string;
  rarity: Rarity;
  icon: string;
  bundle: ModBundle;
  /** Added per artifact upgrade level (Artefaktmeister). */
  perLevel?: ModBundle;
  maxLevel: number;
  lore: string;
  /** Unidentified artifacts must be identified at the Artefaktmeister. */
  needsIdentify?: boolean;
  /** Artifact combination: owning both (equipped) unlocks a resonance bonus. */
  resonance?: { with: string; desc: string; bundle: ModBundle };
  region?: RegionId;
}

export interface EnchantDef {
  id: string;
  name: string;
  desc: string;
  kinds: ItemKind[];
  bundle: ModBundle;
  cost: { gold: number; materials: Record<string, number> };
  requiresSmithLevel?: number;
}

export interface WeaponModDef {
  id: string;
  name: string;
  desc: string;
  families?: WeaponFamilyId[];
  bundle: ModBundle;
  cost: { gold: number; materials: Record<string, number> };
  requiresSmithLevel?: number;
}

export interface ConsumableDef {
  id: string;
  name: string;
  desc: string;
  kind: 'potion' | 'elixir' | 'scroll';
  icon: string;
  /** Potions: effect on use. Elixirs: bundle active for the whole next expedition. */
  effects?: EffectOp[];
  bundle?: ModBundle;
  /** Potion cooldown. */
  cooldown?: number;
  rarity: Rarity;
  /** Found in chests and on strong enemies from this enemy level on; without it the consumable never drops. */
  drop?: { minLevel: number; weight: number; /** Regions where it turns up far more often. */ regions?: RegionId[] };
}

export interface MaterialDef {
  id: string;
  name: string;
  desc: string;
  rarity: Rarity;
  icon: string;
  region?: RegionId;
}

export interface RecipeDef {
  id: string;
  name: string;
  building: HubBuildingId;
  requiresLevel: number;
  requiresFlag?: string;
  cost: { gold: number; materials: Record<string, number> };
  output:
    | { t: 'item'; base?: string; kind?: ItemKind; rarity: Rarity; unique?: string }
    | { t: 'consumable'; id: string; count: number }
    | { t: 'material'; id: string; count: number }
    | { t: 'artifact'; id?: string; rarity?: Rarity };
  desc?: string;
}

export interface LootTableDef {
  id: string;
  /** Chance that an item drops at all. */
  itemChance: number;
  rarityWeights: Partial<Record<Rarity, number>>;
  gold: [number, number];
  materials?: { id: string; chance: number; count: [number, number] }[];
  /** Chance for health / soul orbs. */
  orbChance?: number;
  artifactChance?: number;
  consumableChance?: number;
}

/** A rolled item as stored in saves and sent over the network. */
export interface ItemInstance {
  uid: string;
  base: string;
  rarity: Rarity;
  ilvl: number;
  implicit: StatMod[];
  affixes: { id: string; stat: StatId; op: StatOp; value: number }[];
  unique?: string;
  power?: string;
  set?: string;
  /** Artifact id when kind === 'artifact'. */
  artifact?: string;
  artifactLevel?: number;
  identified?: boolean;
  enchant?: string;
  weaponMods?: string[];
  /** Smith upgrade level 0..10; each level scales implicit stats. */
  upgrade: number;
  locked?: boolean;
  isNew?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// World: regions, rooms, hazards, props, interactables
// ─────────────────────────────────────────────────────────────────────────────

export interface HazardDef {
  id: string;
  name: string;
  desc: string;
  /** Script id implementing the behaviour in the sim (see sim hazards). */
  script: string;
  /** e.g. damage per second coeff, period, radius, slow amount. */
  params: Record<string, number>;
  dtype?: DamageType;
  status?: StatusId;
  visual: string;
  /** Also hurts enemies. */
  affectsEnemies?: boolean;
}

export interface PropDef {
  id: string;
  /** Visual id for the renderer's region asset kit. */
  visual: string;
  /** Collision radius in metres (0 = decoration only). */
  radius: number;
  /** Blocks projectiles as well. */
  tall?: boolean;
  /**
   * Breakable. `hp` is the value at enemy level 1 and grows with the level of the room like the hp of its enemies, so a
   * prop takes about as many blows on every level. `scaling: 'fixed'` (additive, default 'level') keeps the number as
   * it is: one-hit things and props that count hits instead of damage.
   */
  destructible?: { hp: number; scaling?: 'level' | 'fixed'; loot?: string; onDestroy?: EffectOp[]; explodes?: boolean };
  region?: RegionId | 'hub';
}

export type InteractableKind =
  | 'exit' // door / portal to the next room
  | 'chest'
  | 'shrine'
  | 'merchant'
  | 'npc'
  | 'lore'
  | 'memory'
  | 'fountain'
  | 'plate' // pressure plate (co-op)
  | 'lever'
  | 'rune'
  | 'crystal'
  | 'gate'
  | 'secret_wall'
  | 'building' // hub building
  | 'portal' // hub expedition portal
  | 'altar' // event altar
  | 'cage' // rescue target
  | 'dummy_console'; // training hall controls

export interface InteractableDef {
  id: string;
  kind: InteractableKind;
  name: string;
  /** Prompt shown on the interact button, e.g. "Öffnen". */
  prompt: string;
  visual: string;
  radius: number;
  /** Interaction range. */
  range: number;
  /** Seconds the interact button must be held (0 = tap). */
  holdTime?: number;
  /** Both players must be in range. */
  needsBoth?: boolean;
}

export interface RegionDef {
  id: RegionId;
  order: number;
  name: string;
  subtitle: string;
  desc: string;
  /** Recommended character level range. */
  levels: [number, number];
  /** Room layout generator id (src/sim/world). */
  roomGen: string;
  /** Sub-biomes giving visual / layout variation. */
  themes: string[];
  enemies: { id: string; weight: number }[];
  /** Rooms up to this map layer introduce the region: fights there use at most `kinds` kinds of enemies (additive). */
  earlyRooms?: { layers: number; kinds: number };
  minibosses: string[];
  boss: string;
  hazards: string[];
  weather: string[];
  /** Region-specific environment mechanic description for the codex. */
  mechanics: string[];
  music: { explore: string; combat: string; elite: string };
  ambience: string;
  /** Another ambience once a story flag is set (additive). */
  ambienceAfter?: { flag: string; id: string };
  /** Boons carrying this tag weigh `mul` times as much at shrines of the region (additive). */
  shrineBoons?: { tag: string; mul: number };
  /** Story flag that unlocks the region (first region omits it). */
  unlockFlag?: string;
  materials: string[];
  /** Region-wide stat modifications for enemies (e.g. frost resist). */
  enemyMods?: StatMod[];
  expeditions: StoryExpeditionDef[];
  color: string;
  icon: string;
}

/** One of the story expeditions of a region (usually three: exploration, depth, seal). */
export interface StoryExpeditionDef {
  id: string;
  name: string;
  desc: string;
  /** Number of map layers between start and finale. */
  layers: number;
  finale: 'miniboss' | 'boss';
  finaleEnemy: string;
  requiresFlag?: string;
  completeFlag: string;
  introCutscene?: string;
  outroCutscene?: string;
  /** Played after the outro: the first entry whose flag is set (decision dependent endings). */
  outroVariants?: { flag: string; cutscene: string }[];
  /** Played last, after outro and outro variant (campaign epilogue). */
  epilogueCutscene?: string;
  /** Story room beats (StoryBeatDef ids) guaranteed on first completion. */
  storyBeats: string[];
  mainQuest: string;
  enemyLevel: number;
}

export interface DifficultyDef {
  id: string;
  order: number;
  name: string;
  desc: string;
  enemyHp: number;
  enemyDmg: number;
  enemyLevelBonus: number;
  /** Bonus on the loot quality: 0 = neutral, 0.25 = ×1.25 (rarer items, see sim/rewards.lootQualityOf). */
  lootQuality: number;
  xpMul: number;
  goldMul: number;
  eliteAffixes: [number, number];
  eliteChance: number;
  /** Bosses use attacks flagged with minDifficulty <= order. */
  unlockFlag?: string;
  /** Number of expedition modifiers players may add voluntarily. */
  modifierSlots: number;
  /** Mandatory random modifiers. */
  forcedModifiers: number;
  ngPlus?: boolean;
  color: string;
}

export interface ExpeditionModifierDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  /** Added to the reward multiplier (0.15 = +15 % loot quality, gold and xp). */
  risk: number;
  enemyStats?: StatMod[];
  enemyHpMul?: number;
  enemyDmgMul?: number;
  enemySpeedMul?: number;
  playerBundle?: ModBundle;
  /** Script for special behaviour (random hazards, extra boss abilities, elite frequency …). */
  script?: string;
  params?: Record<string, number>;
  ngPlus?: boolean;
  excludes?: string[];
}

/** Temporary blessing that lasts for one expedition (shrines, events, room rewards). */
export interface BoonDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  rarity: Rarity;
  bundle: ModBundle;
  maxStacks?: number;
  classes?: ClassId[];
  tags?: string[];
  /** Boons that become stronger together (shown as "Duo-Segen"). */
  duoWith?: string;
  /** Next to useless without a partner: never offered to a player who runs alone (additive). */
  needsPartner?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Co-op
// ─────────────────────────────────────────────────────────────────────────────

export interface SynergyDef {
  id: string;
  name: string;
  desc: string;
  /** Hint for the co-op overview: which class abilities typically trigger it. */
  hint: string;
  trigger:
    | { kind: 'status_hit'; status: StatusId; dtype?: DamageType; tag?: string } // target has status (from A), B hits with dtype / tag
    | { kind: 'zone_ability'; zoneTag: string; abilityTag: string } // B's ability passes through / lands in A's zone
    | { kind: 'status_status'; a: StatusId; b: StatusId } // both statuses (from different players) on one target
    | { kind: 'zone_zone'; a: string; b: string } // zones of both players overlap
    | { kind: 'ability_ability'; tagA: string; tagB: string; window: number }; // both cast within `window` s near each other
  /** True: the two halves must come from different players. False: also fires solo at `soloPower`. */
  requiresTwoPlayers: boolean;
  soloPower?: number;
  effects: EffectOp[];
  /** Remove the triggering status / zone. */
  consume?: boolean;
  icd: number;
  soulEnergy: number;
  color: string;
  vfx: string;
  audio?: string;
}

/** Shared soul-energy action bound to the soul button. */
export interface SoulActDef {
  id: string;
  name: string;
  desc: string;
  /** What happens when both players trigger it within the resonance window. */
  resonanceDesc: string;
  icon: string;
  cost: number;
  cooldown: number;
  script: string;
  params: Record<string, number>;
  /** Co-op talent node id that unlocks it (omit = available from the start). */
  unlockNode?: string;
  vfx?: string;
  audio?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Story, quests, hub
// ─────────────────────────────────────────────────────────────────────────────

export interface RewardDef {
  gold?: number;
  xp?: number;
  soulShards?: number;
  materials?: Record<string, number>;
  items?: { rarity: Rarity; kind?: ItemKind; unique?: string; artifact?: string }[];
  consumables?: Record<string, number>;
  talentPoints?: number;
  characterPoints?: number;
  coopPoints?: number;
  flags?: string[];
  cosmetics?: string[];
  lore?: string[];
}

export interface DialogLine {
  /** NpcDef id, 'p1', 'p2', 'narrator', or a boss id. */
  speaker: string;
  text: string;
  /** Audio event id for voice-over, e.g. voice_nharos_intro_01 (file may not exist yet). */
  voice?: string;
  emotion?: 'neutral' | 'angry' | 'sad' | 'afraid' | 'whisper' | 'triumphant' | 'mocking' | 'solemn';
}

export interface DialogChoice {
  text: string;
  requiresFlag?: string;
  /** Hidden when this flag is set. */
  notFlag?: string;
  setFlags?: string[];
  /** Continue with another dialog. */
  next?: string;
  reward?: RewardDef;
  /** Moral / story weight shown subtly ("Das wird Folgen haben"). */
  consequence?: string;
}

export interface DialogDef {
  id: string;
  lines: DialogLine[];
  /** Presented after the last line; in co-op both players vote, ties are resolved by the host's soul die. */
  choices?: DialogChoice[];
  setFlags?: string[];
}

/** Points `{ x, y }` are metres from the middle of the room (y grows towards the viewer), tags are marks of the room. */
export type CutsceneStep =
  | { t: 'letterbox'; on: boolean }
  | { t: 'camera'; to: { x: number; y: number } | { tag: string }; zoom?: number; dur: number; ease?: 'linear' | 'inout' | 'out' }
  | { t: 'dialog'; id: string }
  | { t: 'line'; speaker: string; text: string; voice?: string; dur?: number }
  | { t: 'title'; text: string; sub?: string; dur: number }
  | { t: 'vfx'; fx: string; at: { x: number; y: number } | { tag: string }; scale?: number }
  | { t: 'shake'; amount: number; dur: number }
  | { t: 'fade'; to: 'black' | 'white' | 'clear'; dur: number }
  | { t: 'wait'; dur: number }
  | { t: 'music'; id: string }
  | { t: 'sfx'; id: string }
  /**
   * Pose of the figure on a mark ('p1' | 'p2' | 'boss' | 'npc'), played by the renderer (render/entities/stage.ts).
   * `to` (additive): where 'walk' leads, or what any other pose turns to; `who` (additive): NpcDef id of the figure
   * that plays the 'npc' mark when nobody stands there (default: the next NPC of the scene to speak).
   */
  | { t: 'anim'; tag: string; anim: AnimId; to?: { x: number; y: number } | { tag: string }; who?: string }
  | { t: 'env'; change: string }; // e.g. 'eclipse_on', 'seal_break', 'dawn'

export interface CutsceneDef {
  id: string;
  name: string;
  steps: CutsceneStep[];
  skippable: boolean;
  /** Recorded in the library once seen. */
  codex?: boolean;
  /**
   * Boss death scenes: the short scene played instead once the expedition is finished and every decision of this
   * one is taken (additive). Decisions the repeat has to ask again are steps of both scenes.
   */
  repeatWith?: string;
}

export interface NpcDef {
  id: string;
  name: string;
  title: string;
  desc: string;
  model: string;
  color: string;
  voiceProfile: string;
  /** Hub building this NPC runs, if any. */
  building?: HubBuildingId;
  /** Dialogs offered when talked to; the first whose conditions match is used. */
  dialogs: { id: string; requiresFlag?: string; notFlag?: string; once?: boolean }[];
  /** Short ambient one-liners. */
  barks?: string[];
}

export interface LoreDef {
  id: string;
  title: string;
  category: 'dokument' | 'erinnerung' | 'chronik' | 'bossakte' | 'tagebuch' | 'legende';
  region?: RegionId;
  text: string;
  voice?: string;
  /** Hidden until found / unlocked by flag. */
  unlockFlag?: string;
  ngPlus?: boolean;
  order?: number;
}

/** Content of a story room: what is staged there. */
export interface StoryBeatDef {
  id: string;
  region: RegionId;
  name: string;
  /** Order when both are set: the cutscene plays first, then the dialog. */
  cutscene?: string;
  dialog?: string;
  npc?: string;
  lore?: string[];
  setFlags?: string[];
  /** Room staging hint for the generator, e.g. 'shrine_ruin', 'camp', 'vision', 'statue_hall'. */
  staging: string;
}

export type QuestObjective =
  | { t: 'kill'; enemy?: string; category?: EnemyCategory; region?: RegionId; elite?: boolean; count: number; text?: string }
  | { t: 'boss'; boss: string; text?: string }
  | {
      t: 'expedition';
      region?: RegionId;
      expedition?: string;
      minDifficulty?: number;
      minModifiers?: number;
      noDowns?: boolean;
      underMinutes?: number;
      count?: number;
      text?: string;
    }
  | { t: 'room'; roomType: RoomType; region?: RegionId; count: number; text?: string }
  | { t: 'lore'; count?: number; ids?: string[]; text?: string }
  | { t: 'talk'; npc: string; text?: string }
  | { t: 'synergy'; synergy?: string; count: number; text?: string }
  | { t: 'revive'; count: number; text?: string }
  | { t: 'craft'; count: number; text?: string }
  | { t: 'hub'; building: HubBuildingId; level: number; text?: string }
  | { t: 'flag'; flag: string; text: string }
  | { t: 'loot'; rarity: Rarity; count: number; text?: string }
  | { t: 'event'; event: string; text?: string }
  | { t: 'soulAct'; count: number; text?: string };

export interface QuestDef {
  id: string;
  name: string;
  kind: 'main' | 'side' | 'coop' | 'bounty';
  giver?: string;
  region?: RegionId;
  desc: string;
  objectives: QuestObjective[];
  requiresFlag?: string;
  requiresQuest?: string;
  rewards: RewardDef;
  /** Dialog played at the giver when turned in / flags set on completion. */
  completeDialog?: string;
  completeFlags?: string[];
  /** Order within its chain for the journal. */
  order?: number;
  repeatable?: boolean;
  ngPlus?: boolean;
}

export interface EventOutcome {
  weight: number;
  text: string;
  reward?: RewardDef;
  effects?: EffectOp[];
  /** Grants a random boon of at least this rarity. */
  boon?: Rarity;
  /** Lose a fraction of current hp. */
  hpCostPct?: number;
  goldCost?: number;
  /** Spawns an ambush: enemy budget multiplier. */
  ambush?: number;
  curse?: string; // ExpeditionModifierDef id added for the rest of the run
  setFlags?: string[];
}

export interface EventRoomDef {
  id: string;
  name: string;
  region?: RegionId;
  text: string;
  /** Staging hint for visuals. */
  staging: string;
  options: { text: string; requiresFlag?: string; requiresGold?: number; outcomes: EventOutcome[] }[];
  once?: boolean;
  requiresFlag?: string;
}

export interface HubBuildingLevel {
  level: number;
  name: string;
  desc: string;
  cost: { gold: number; materials: Record<string, number>; soulShards?: number };
  requiresFlag?: string;
  /** Feature keys the UI / meta layer checks, e.g. 'smith.upgrade.5', 'smith.weaponmods', 'alchemist.elixirs'. */
  unlocks: string[];
  /** Passive bonus for both players. */
  bundle?: ModBundle;
}

export interface HubBuildingDef {
  id: HubBuildingId;
  name: string;
  npc: string;
  desc: string;
  icon: string;
  levels: HubBuildingLevel[];
}

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  objective: QuestObjective;
  reward?: RewardDef;
  hidden?: boolean;
  trophy?: boolean;
}

export interface CosmeticDef {
  id: string;
  name: string;
  desc: string;
  kind: 'aura' | 'trail' | 'tint' | 'title' | 'banner' | 'weapon_glow';
  /** Aura, trail, tint and weapon_glow: colour '#rrggbb'; title: the text; banner: image id. */
  value: string;
  unlockDesc: string;
}

/** Entry of the audio manifest: maps an audio event id to files. Files are produced in the final audio phase. */
export interface AudioEventDef {
  id: string;
  category: 'music' | 'sfx' | 'voice' | 'ambient' | 'ui';
  /** Paths relative to public/audio (multiple = random variation). Empty until the audio phase. */
  files: string[];
  volume?: number;
  loop?: boolean;
  /** Music: loop region in seconds. */
  loopStart?: number;
  loopEnd?: number;
  /** Production notes: what this should sound like (used to generate the asset). */
  brief: string;
  /** For voice lines: the spoken text and voice profile. */
  text?: string;
  voiceProfile?: string;
}
