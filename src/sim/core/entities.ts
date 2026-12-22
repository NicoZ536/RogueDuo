/**
 * Non-actor entity structs of the simulation (projectiles, zones, pickups, interactables, destructible props,
 * delayed effects). All of them are pooled by the World; `reset()` restores a pristine state.
 * Fields are public and mutated directly by systems (plain data, no behaviour).
 * The Actor struct lives in ./actor and is re-exported here.
 */
import type { AbilityDef, EffectOp, InteractableDef, ItemInstance, ProjectileDef, PropDef, ZoneDef } from '../../data/types';
import type { DamageType, StatusId } from '../../shared/ids';
import { EntKind, type EntKindId } from '../api';
import { TEAM_PLAYER, type Actor } from './actor';
import type { World } from './world';

export * from './actor';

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
/**
 * Runs for every actor the projectile reaches, also when the hit was `avoided` (dodge, parry, barrier stack, immune):
 * scripts keep count of their targets here. Effects on the target belong behind `!avoided`. `dealt` = damage dealt.
 */
export type ProjectileHitFn = (w: World, p: Projectile, hit: Actor, dealt: number, avoided: boolean) => void;
export type ProjectileTickFn = (w: World, p: Projectile, dt: number) => void;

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
  /** Weight class of its hits (combat/weight), -1 = derive from the ability. */
  weight = -1;
  /** Effect scale forwarded to onHit ops. */
  scale = 1;
  readonly hitIds = new Uint16Array(16);
  hitCount = 0;
  /** Script hooks (module-level functions, never per-spawn closures). */
  onEnd: ProjectileEndFn | null = null;
  onHitFn: ProjectileHitFn | null = null;
  /** Runs every tick after the movement, before collisions with props and actors. */
  onTickFn: ProjectileTickFn | null = null;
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
    this.weight = -1;
    this.scale = 1;
    this.hitCount = 0;
    this.onEnd = null;
    this.onHitFn = null;
    this.onTickFn = null;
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
  /** Traps: replaces ZoneDef.trap.trigger when the trap springs (the zone is removed right after). */
  onTrigger: ZoneFn | null = null;
  n0 = 0;
  n1 = 0;
  n2 = 0;
  n3 = 0;
  /** Zone-zone synergy check timer. */
  synT = 0;
  /** Overrides for the `pctMaxHp` / `coeff` of heal ops in allyTick (ability params healPct / healCoeff); -1 = def values. */
  healPct = -1;
  healCoeff = -1;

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
    this.onTrigger = null;
    this.n0 = this.n1 = this.n2 = this.n3 = 0;
    this.synT = 0;
    this.healPct = -1;
    this.healCoeff = -1;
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
  /**
   * Shared equipment drop: one item per player index (rolled for that player's class). Whoever collects the
   * pickup, each player is granted their own item. Null = plain `item` / `ownerPlayer` semantics.
   */
  perPlayer: (ItemInstance | null)[] | null = null;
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
    this.perPlayer = null;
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
  /** Set by the room logic: a mere touch does nothing while this is not empty; the prompt shows it as the reason. */
  lock = '';
  /** Prompt override. */
  prompt = '';
  /** Player who cannot use it (-1 = everybody can): rescues are the partner's job. */
  exceptPlayer = -1;
  onUse: InteractFn | null = null;
  /** Free tag for scenes (door index, building id …). */
  tag = '';
  /** Overrides the `kind` of the 'interact' event (default: InteractableDef.kind) — hub buildings and NPC spots report their id. */
  eventKind = '';
  n0 = 0;

  reset(): void {
    this.id = 0;
    this.active = false;
    this.kind = EntKind.Interactable;
    this.x = this.y = 0;
    this.facing = 0;
    this.usable = true;
    this.exceptPlayer = -1;
    this.on = false;
    this.highlight = false;
    this.hidden = false;
    this.state = 0;
    this.hold[0] = this.hold[1] = 0;
    this.blocked = '';
    this.lock = '';
    this.prompt = '';
    this.onUse = null;
    this.tag = '';
    this.eventKind = '';
    this.n0 = 0;
  }
}

export type PropDamageFn = (w: World, prop: PropEnt, amount: number, src: Actor | null, dtype: DamageType | undefined) => number;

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
  /** Orientation in the snapshot (0 = default; set by scripts that move props). */
  facing = 0;
  /** Solid but not a target: hits and projectiles pass over it (props that only scripts may remove). */
  passive = false;
  /** Replaces the damage of a hit (returned value is subtracted from hp): hit counters, element rules. */
  onDamage: PropDamageFn | null = null;

  reset(): void {
    this.id = 0;
    this.active = false;
    this.x = this.y = 0;
    this.radius = 0.5;
    this.hp = this.maxHp = 1;
    this.propIndex = -1;
    this.facing = 0;
    this.passive = false;
    this.onDamage = null;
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
  /** Weight class of the blast's hits (combat/weight), -1 = derive from the ability. */
  weight = -1;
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
    this.weight = -1;
    this.ability = null;
    this.n0 = this.n1 = this.n2 = this.n3 = 0;
    this.ref = null;
  }
}
