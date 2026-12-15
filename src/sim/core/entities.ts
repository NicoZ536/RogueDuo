/**
 * Entity structs of the simulation. All of them are pooled by the World; `reset()` restores a pristine state.
 * Fields are public and mutated directly by systems (plain data, no behaviour).
 */
import type {
  AbilityDef,
  EffectOp,
  EnemyDef,
  BossDef,
  InteractableDef,
  ItemInstance,
  ProjectileDef,
  PropDef,
  StatMod,
  SummonDef,
  ZoneDef,
  ClassDef,
} from '../../data/types';
import type { DamageType, StatusId } from '../../shared/ids';
import { EntKind, type EntKindId } from '../api';
import { STAT_COUNT, StatBlock } from './stats';
import type { World } from './world';
import type { PlayerState } from '../players/player';
import type { AiArchetypeImpl, AttackPatternImpl } from '../enemies/types';
import type { EliteAffixImpl } from '../enemies/elite';

export const TEAM_PLAYER = 0;
export const TEAM_ENEMY = 1;

/** Crowd-control / state flags aggregated from active statuses (Actor.cc). */
export const CC = {
  Stun: 1,
  Root: 2,
  Freeze: 4,
  Silence: 8,
  Confuse: 16,
  Fear: 32,
  Blind: 64,
  Stealth: 128,
  Invulnerable: 256,
  Unstoppable: 512,
} as const;
/** Flags that prevent any action. */
export const CC_NO_ACT = CC.Stun | CC.Freeze | CC.Fear;
/** Flags that prevent voluntary movement. */
export const CC_NO_MOVE = CC.Stun | CC.Freeze | CC.Root;

export const STATUS_SLOTS = 32;

export class StatusInst {
  active = false;
  stacks = 0;
  /** Remaining seconds (for 'independent' stacking: the longest stack). */
  t = 0;
  dur = 0;
  tickT = 0;
  /** Applier entity id / player index (-1 = none) — used for DoT damage attribution and co-op synergies. */
  srcId = 0;
  srcPlayer = -1;
  /** Bit mask of player indices that contributed stacks / refreshes while the status has been active. */
  srcMask = 0;
  /** Applier attack damage snapshot (weaponDamage at application time). */
  snap = 0;
  /** Per-stack timers for 'independent' stacking. */
  stackT: number[] = [];
}

export class BuffInst {
  id = '';
  name = '';
  icon = '';
  stats: readonly StatMod[] = [];
  scale = 1;
  stacks = 0;
  maxStacks = 1;
  /** Remaining seconds; < 0 = permanent. */
  t = 0;
  dur = 0;
  debuff = false;
}

export class ShieldInst {
  amount = 0;
  t = 0;
}

/** Scratch state of an enemy brain (see src/sim/enemies). */
export class AiState {
  arch: AiArchetypeImpl | null = null;
  targetId = 0;
  retargetT = 0;
  /** 0 idle, 1 windup, 2 active (pattern.active), 3 recover. */
  state = 0;
  atkIdx = -1;
  pattern: AttackPatternImpl | null = null;
  atkT = 0;
  atkDur = 0;
  /** Remaining cooldown per attack index. */
  cds = new Float32Array(12);
  /** Global delay before the next attack may start. */
  gcd = 0;
  aimX = 0;
  aimY = 0;
  aimDir = 0;
  teleId = 0;
  /** Desired movement direction (unit or shorter) and speed factor for this tick. */
  moveX = 0;
  moveY = 0;
  moveMul = 1;
  strafe = 1;
  /** Seconds since spawn / remaining spawn delay (no acting while > 0). */
  spawnT = 0;
  age = 0;
  /** Current boss phase index (-1 = not a boss / not started). */
  phase = -1;
  /** Free scratch numbers for archetypes and patterns. */
  n = new Float64Array(8);
  /** Free scratch reference for archetype specific data. */
  data: unknown = null;

  reset(): void {
    this.arch = null;
    this.targetId = 0;
    this.retargetT = 0;
    this.state = 0;
    this.atkIdx = -1;
    this.pattern = null;
    this.atkT = 0;
    this.atkDur = 0;
    this.cds.fill(0);
    this.gcd = 0;
    this.aimX = 0;
    this.aimY = 0;
    this.aimDir = 0;
    this.teleId = 0;
    this.moveX = 0;
    this.moveY = 0;
    this.moveMul = 1;
    this.strafe = 1;
    this.spawnT = 0;
    this.age = 0;
    this.phase = -1;
    this.n.fill(0);
    this.data = null;
  }
}

/** Players, enemies, summons and NPC-like actors. */
export class Actor {
  id = 0;
  kind: EntKindId = EntKind.Enemy;
  team = TEAM_ENEMY;
  /** In the world's actor list. */
  active = false;
  alive = false;
  /** Valid target for the opposing team (alive, not downed, not burrowed / hidden). */
  targetable = false;
  /** Seconds until a dead actor is removed from the world. */
  removeT = 0;
  defIndex = 0;

  // MoveState
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  z = 0;
  facing = 0;
  radius = 0.45;
  flying = false;
  /** Knockback velocity (decays quickly). */
  kx = 0;
  ky = 0;
  /** Base movement speed in m/s before the moveSpeed stat. */
  baseSpeed = 6;
  /** Mass factor for knockbacks (0 = immovable). */
  kbFactor = 1;

  hp = 0;
  maxHp = 1;
  shield = 0;
  readonly shields: ShieldInst[] = [new ShieldInst(), new ShieldInst(), new ShieldInst(), new ShieldInst()];

  /** Persistent EntFlag bits (Elite, Boss, Miniboss, Hidden, Burrowed, Spawning …). Dynamic bits are added in the snapshot. */
  flags = 0;
  anim = 0;
  animSeq = 0;
  animDur = 0;
  /** Remaining seconds of the current action animation (then back to idle). */
  animT = 0;
  scale = 1;
  extra = 0;

  /** Static stat layer (compiled build / enemy definition). */
  readonly base = new StatBlock();
  readonly stats = new Float64Array(STAT_COUNT);
  readonly statAdd = new Float64Array(STAT_COUNT);
  readonly statMul = new Float64Array(STAT_COUNT);
  statsDirty = true;

  statusMask = 0;
  /** Bit mask of active statuses that are debuffs (kind != 'buff'). */
  debuffMask = 0;
  readonly st: StatusInst[] = [];
  readonly immuneUntil = new Float32Array(STATUS_SLOTS);
  /** Bit mask of statuses this actor can never receive. */
  statusImmuneMask = 0;
  /** Aggregated CC flags. */
  cc = 0;
  /** Per status-interaction internal cooldown end times (lazy). */
  ixReady: Float32Array | null = null;
  readonly buffs: BuffInst[] = [];
  buffCount = 0;
  /** Position the actor flees from while feared. */
  fearX = 0;
  fearY = 0;

  /** Extra invulnerability window in seconds (dash i-frames, revive protection). */
  invulnT = 0;
  godmode = false;

  ownerId = 0;
  /** Player index this actor belongs to (the player itself or its summons), -1 otherwise. */
  ownerPlayer = -1;
  player: PlayerState | null = null;
  classDef: ClassDef | null = null;
  enemyDef: EnemyDef | BossDef | null = null;
  summonDef: SummonDef | null = null;
  level = 1;
  elite = false;
  boss = false;
  miniboss = false;
  downed = false;
  /** Taunt weight for enemy targeting (decoys, tanks). */
  taunt = 0;
  affixMask = 0;
  affixes: EliteAffixImpl[] = [];
  ai: AiState | null = null;
  /** Summons: remaining lifetime, attack timers. */
  life = 0;
  atkCd = 0;
  atkT = 0;
  atkTargetId = 0;
  /** Player index that hit this actor last (-1 none) and when. */
  lastHitBy = -1;
  lastDamagedT = -100;
  /** XP / threat value granted on kill. */
  xp = 0;
  /** Does not count for "enemies left" (dummies, hazards spawned things). */
  passive = false;
  /** Disabled brain (training dummies / toggled AI). */
  noAi = false;
  /** Hp never drops below 1 (training dummies). */
  immortal = false;
  /** Enemy damage dealt / hp multipliers already folded into stats; kept for scripts. */
  spawnedBy = 0;

  constructor() {
    for (let i = 0; i < STATUS_SLOTS; i++) this.st.push(new StatusInst());
  }

  reset(): void {
    this.id = 0;
    this.kind = EntKind.Enemy;
    this.team = TEAM_ENEMY;
    this.active = false;
    this.alive = false;
    this.targetable = false;
    this.removeT = 0;
    this.defIndex = 0;
    this.x = this.y = this.vx = this.vy = this.z = 0;
    this.facing = 0;
    this.radius = 0.45;
    this.flying = false;
    this.kx = this.ky = 0;
    this.baseSpeed = 6;
    this.kbFactor = 1;
    this.hp = 0;
    this.maxHp = 1;
    this.shield = 0;
    for (let i = 0; i < this.shields.length; i++) {
      this.shields[i].amount = 0;
      this.shields[i].t = 0;
    }
    this.flags = 0;
    this.anim = 0;
    this.animSeq = 0;
    this.animDur = 0;
    this.animT = 0;
    this.scale = 1;
    this.extra = 0;
    this.base.clear();
    this.stats.fill(0);
    this.statAdd.fill(0);
    this.statMul.fill(1);
    this.statsDirty = true;
    this.statusMask = 0;
    this.debuffMask = 0;
    for (let i = 0; i < STATUS_SLOTS; i++) {
      const s = this.st[i];
      s.active = false;
      s.stacks = 0;
      s.t = 0;
    }
    this.immuneUntil.fill(0);
    this.statusImmuneMask = 0;
    this.cc = 0;
    if (this.ixReady) this.ixReady.fill(0);
    this.buffCount = 0;
    this.fearX = this.fearY = 0;
    this.invulnT = 0;
    this.godmode = false;
    this.ownerId = 0;
    this.ownerPlayer = -1;
    this.player = null;
    this.classDef = null;
    this.enemyDef = null;
    this.summonDef = null;
    this.level = 1;
    this.elite = false;
    this.boss = false;
    this.miniboss = false;
    this.downed = false;
    this.taunt = 0;
    this.affixMask = 0;
    this.affixes.length = 0;
    if (this.ai) this.ai.reset();
    this.life = 0;
    this.atkCd = 0;
    this.atkT = 0;
    this.atkTargetId = 0;
    this.lastHitBy = -1;
    this.lastDamagedT = -100;
    this.xp = 0;
    this.passive = false;
    this.noAi = false;
    this.immortal = false;
    this.spawnedBy = 0;
  }
}

/** Status application request attached to hits (resolved from ability params `st_<status>`). */
export interface StatusOnHit {
  status: StatusId;
  idx: number;
  chance: number;
  /** 0 = StatusDef default. */
  duration: number;
  stacks: number;
}

export type ProjectileEndFn = (w: World, p: Projectile, hit: Actor | null) => void;
export type ProjectileHitFn = (w: World, p: Projectile, hit: Actor) => void;

export class Projectile {
  id = 0;
  active = false;
  def!: ProjectileDef;
  defIndex = 0;
  team = TEAM_PLAYER;
  ownerId = 0;
  ownerPlayer = -1;
  x = 0;
  y = 0;
  z = 0.9;
  vx = 0;
  vy = 0;
  dir = 0;
  speed = 0;
  radius = 0.2;
  life = 0;
  maxLife = 0;
  pierce = 0;
  homing = 0;
  homeId = 0;
  homeT = 0;
  explodeRadius = 0;
  /** Damage multiplier of the explosion relative to the direct hit. */
  explodeMul = 1;
  lobbed = false;
  sx = 0;
  sy = 0;
  tx = 0;
  ty = 0;
  flightT = 0;
  flightDur = 0;
  bounces = 0;
  returns = false;
  returning = false;
  hitsWalls = true;
  /** Base damage (attack damage × coeff) before the source's damage bonuses. */
  amount = 0;
  dtype: DamageType = 'physical';
  /** Hit flags (see combat/damage HF). */
  hf = 0;
  abilityId: string | null = null;
  tags: readonly string[] | null = null;
  statuses: readonly StatusOnHit[] | null = null;
  onHit: readonly EffectOp[] | null = null;
  critBonus = 0;
  critDmgBonus = 0;
  knockback = 0;
  /** Effect scale forwarded to onHit ops. */
  scale = 1;
  readonly hitIds = new Uint16Array(16);
  hitCount = 0;
  /** Script hooks (module-level functions, never per-spawn closures). */
  onEnd: ProjectileEndFn | null = null;
  onHitFn: ProjectileHitFn | null = null;
  /** Free scratch numbers for scripts. */
  n0 = 0;
  n1 = 0;
  n2 = 0;
  n3 = 0;
  /** Bit mask of synergy indices already triggered by this projectile. */
  synDone = 0;
  vfxImpact: string | null = null;

  reset(): void {
    this.id = 0;
    this.active = false;
    this.team = TEAM_PLAYER;
    this.ownerId = 0;
    this.ownerPlayer = -1;
    this.x = this.y = 0;
    this.z = 0.9;
    this.vx = this.vy = 0;
    this.dir = 0;
    this.speed = 0;
    this.radius = 0.2;
    this.life = this.maxLife = 0;
    this.pierce = 0;
    this.homing = 0;
    this.homeId = 0;
    this.homeT = 0;
    this.explodeRadius = 0;
    this.explodeMul = 1;
    this.lobbed = false;
    this.sx = this.sy = this.tx = this.ty = 0;
    this.flightT = this.flightDur = 0;
    this.bounces = 0;
    this.returns = false;
    this.returning = false;
    this.hitsWalls = true;
    this.amount = 0;
    this.dtype = 'physical';
    this.hf = 0;
    this.abilityId = null;
    this.tags = null;
    this.statuses = null;
    this.onHit = null;
    this.critBonus = 0;
    this.critDmgBonus = 0;
    this.knockback = 0;
    this.scale = 1;
    this.hitCount = 0;
    this.onEnd = null;
    this.onHitFn = null;
    this.n0 = this.n1 = this.n2 = this.n3 = 0;
    this.synDone = 0;
    this.vfxImpact = null;
  }
}

export type ZoneFn = (w: World, z: Zone) => void;

export class Zone {
  id = 0;
  active = false;
  def!: ZoneDef;
  defIndex = 0;
  team = TEAM_PLAYER;
  ownerId = 0;
  ownerPlayer = -1;
  x = 0;
  y = 0;
  dir = 0;
  radius = 1;
  width = 0;
  life = 0;
  dur = 0;
  tickT = 0;
  tickInterval = 0.5;
  /** Base damage per tick for damage ops without their own coeff (attack damage × coeff); -1 = none. */
  amount = -1;
  /** Attack damage snapshot of the owner (for ops with their own coeff when the owner is gone). */
  snap = 0;
  dtype: DamageType = 'physical';
  hf = 0;
  abilityId: string | null = null;
  tags: readonly string[] = [];
  statuses: readonly StatusOnHit[] | null = null;
  /** Follows this actor (0 = static). */
  attachId = 0;
  armT = 0;
  triggered = false;
  /** Rotation speed in rad/s (visual + cone/rect orientation). */
  spin = 0;
  /** Pull strength towards the centre in m/s (negative pushes). */
  pull = 0;
  scale = 1;
  onTick: ZoneFn | null = null;
  onEnd: ZoneFn | null = null;
  n0 = 0;
  n1 = 0;
  n2 = 0;
  n3 = 0;
  /** Zone-zone synergy check timer. */
  synT = 0;

  reset(): void {
    this.id = 0;
    this.active = false;
    this.team = TEAM_PLAYER;
    this.ownerId = 0;
    this.ownerPlayer = -1;
    this.x = this.y = 0;
    this.dir = 0;
    this.radius = 1;
    this.width = 0;
    this.life = this.dur = 0;
    this.tickT = 0;
    this.tickInterval = 0.5;
    this.amount = -1;
    this.snap = 0;
    this.dtype = 'physical';
    this.hf = 0;
    this.abilityId = null;
    this.tags = [];
    this.statuses = null;
    this.attachId = 0;
    this.armT = 0;
    this.triggered = false;
    this.spin = 0;
    this.pull = 0;
    this.scale = 1;
    this.onTick = null;
    this.onEnd = null;
    this.n0 = this.n1 = this.n2 = this.n3 = 0;
    this.synT = 0;
  }
}

export class Pickup {
  id = 0;
  active = false;
  /** PickupKind */
  kind = 0;
  amount = 0;
  x = 0;
  y = 0;
  /** Player index the pickup is bound to (-1 = shared). */
  ownerPlayer = -1;
  item: ItemInstance | null = null;
  /** Material / consumable id for those kinds. */
  ref = '';
  life = 0;
  /** Seconds until it can be collected (spawn pop). */
  delay = 0;
  extra = 0;

  reset(): void {
    this.id = 0;
    this.active = false;
    this.kind = 0;
    this.amount = 0;
    this.x = this.y = 0;
    this.ownerPlayer = -1;
    this.item = null;
    this.ref = '';
    this.life = 0;
    this.delay = 0;
    this.extra = 0;
  }
}

export type InteractFn = (w: World, it: Interactable, player: number) => void;

export class Interactable {
  id = 0;
  active = false;
  def!: InteractableDef;
  defIndex = 0;
  kind: EntKindId = EntKind.Interactable;
  x = 0;
  y = 0;
  facing = 0;
  /** Usable right now. */
  usable = true;
  /** EntFlag.Active state shown by the renderer (plate pressed, lever pulled, chest opened …). */
  on = false;
  highlight = false;
  hidden = false;
  /** 0..255 state / progress for the snapshot. */
  state = 0;
  /** Hold progress per player in seconds. */
  readonly hold: [number, number] = [0, 0];
  /** Reason shown when the interaction is blocked (e.g. "Partner fehlt"). */
  blocked = '';
  /** Prompt override. */
  prompt = '';
  onUse: InteractFn | null = null;
  /** Free tag for scenes (door index, building id …). */
  tag = '';
  n0 = 0;

  reset(): void {
    this.id = 0;
    this.active = false;
    this.kind = EntKind.Interactable;
    this.x = this.y = 0;
    this.facing = 0;
    this.usable = true;
    this.on = false;
    this.highlight = false;
    this.hidden = false;
    this.state = 0;
    this.hold[0] = this.hold[1] = 0;
    this.blocked = '';
    this.prompt = '';
    this.onUse = null;
    this.tag = '';
    this.n0 = 0;
  }
}

/** Destructible prop. */
export class PropEnt {
  id = 0;
  active = false;
  def!: PropDef;
  defIndex = 0;
  x = 0;
  y = 0;
  radius = 0.5;
  hp = 1;
  maxHp = 1;
  /** Index into layout.props. */
  propIndex = -1;

  reset(): void {
    this.id = 0;
    this.active = false;
    this.x = this.y = 0;
    this.radius = 0.5;
    this.hp = this.maxHp = 1;
    this.propIndex = -1;
  }
}

export type DelayedFn = (w: World, d: Delayed) => void;

/** Pooled timer for delayed effects (meteor impacts, aftershocks, telegraphed blasts). */
export class Delayed {
  t = 0;
  fn: DelayedFn | null = null;
  srcId = 0;
  ownerPlayer = -1;
  team = TEAM_PLAYER;
  x = 0;
  y = 0;
  dir = 0;
  radius = 0;
  amount = 0;
  dtype: DamageType = 'physical';
  hf = 0;
  abilityId: string | null = null;
  tags: readonly string[] | null = null;
  statuses: readonly StatusOnHit[] | null = null;
  ops: readonly EffectOp[] | null = null;
  vfx: string | null = null;
  teleId = 0;
  scale = 1;
  knockback = 0;
  ability: AbilityDef | null = null;
  n0 = 0;
  n1 = 0;
  n2 = 0;
  n3 = 0;
  ref: unknown = null;

  reset(): void {
    this.t = 0;
    this.fn = null;
    this.srcId = 0;
    this.ownerPlayer = -1;
    this.team = TEAM_PLAYER;
    this.x = this.y = 0;
    this.dir = 0;
    this.radius = 0;
    this.amount = 0;
    this.dtype = 'physical';
    this.hf = 0;
    this.abilityId = null;
    this.tags = null;
    this.statuses = null;
    this.ops = null;
    this.vfx = null;
    this.teleId = 0;
    this.scale = 1;
    this.knockback = 0;
    this.ability = null;
    this.n0 = this.n1 = this.n2 = this.n3 = 0;
    this.ref = null;
  }
}
