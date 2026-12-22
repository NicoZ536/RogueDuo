/**
 * Actor struct (players, enemies, summons, NPC-like actors) and its sub-structures. Pooled by the World;
 * `reset()` restores a pristine state. Fields are public and mutated directly by systems.
 */
import type { BossDef, ClassDef, EnemyDef, StatMod, SummonDef } from '../../data/types';
import { EntKind, type EntKindId } from '../api';
import { STAT_COUNT, StatBlock } from './stats';
import type { PlayerState } from '../players/player';
import type { World } from './world';
import type { AiArchetypeImpl, AttackPatternImpl } from '../enemies/types';
import type { EliteAffixImpl } from '../enemies/elite';
import type { SummonHooks } from '../abilities/summons';

export const TEAM_PLAYER = 0;
export const TEAM_ENEMY = 1;

/** Metres (to the edge of a target) a blinded player still sees: hits land and the automatic aim works. */
export const BLIND_SIGHT = 4;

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
  /** `consume_buff_on_attack:<id>`: the buff empowered a damaging attack and is removed at the next player step. */
  spent = false;
}

export class ShieldInst {
  amount = 0;
  t = 0;
  /** Set by scripts that need to find "their" shield again ('' = anonymous); reset when the slot is reused. */
  key = '';
  /** Player index that granted a keyed shield (-1 = nobody). */
  by = -1;
  /** Used up by damage in the running hit; consumed by combat/guards.reportBrokenShields. */
  broke = false;
}

/** Scratch state of an enemy brain (see src/sim/enemies). */
export class AiState {
  arch: AiArchetypeImpl | null = null;
  targetId = 0;
  retargetT = 0;
  /** Taunt (enemies/ai.tauntEnemy): forced target entity id (0 = none) until the given sim time. */
  tauntId = 0;
  tauntUntil = 0;
  /** Silenced: only the quickest attack of the list (the basic one) may start. */
  silenced = false;
  /** 0 idle, 1 windup, 2 active (pattern.active), 3 recover. */
  state = 0;
  atkIdx = -1;
  pattern: AttackPatternImpl | null = null;
  atkT = 0;
  atkDur = 0;
  /** Remaining cooldown per attack index. */
  cds = new Float32Array(24);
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
  /** Bosses: sim time at which the fight began, -1 = not yet. */
  fightSince = -1;
  age = 0;
  /** Current boss phase index (-1 = not a boss / not started). */
  phase = -1;
  /** Free scratch numbers for archetypes and patterns. */
  n = new Float64Array(8);
  /** Free scratch reference for archetype specific data. */
  data: unknown = null;
  /** Multiplier on the engine's idle turn rate (slow-turning guardians, turrets, large bosses). */
  turnMul = 1;
  /**
   * Frontal guard: direct hits whose source lies within `guardHalf` radians of the facing are multiplied by
   * `guardMul` (0 = off). Set by archetypes / patterns; see combat/damage.ts.
   */
  guardHalf = 0;
  guardMul = 1;
  /** Additional critical hit chance of everybody who hits this enemy (helpless poses; set by patterns). */
  critTaken = 0;
  /**
   * Weak arc: direct hits whose source lies within `weakHalf` radians of (facing + `weakDir`) are multiplied by
   * `weakMul` (0 = off). Set by enemy scripts / boss mechanics; see combat/damage.ts.
   */
  weakHalf = 0;
  weakDir = 0;
  weakMul = 1;
  /** Set by a pattern to suppress the follow-up attack (EnemyAttackDef.chain) of the running attack. */
  noChain = false;

  reset(): void {
    this.arch = null;
    this.targetId = 0;
    this.retargetT = 0;
    this.tauntId = 0;
    this.tauntUntil = 0;
    this.silenced = false;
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
    this.fightSince = -1;
    this.age = 0;
    this.phase = -1;
    this.n.fill(0);
    this.data = null;
    this.turnMul = 1;
    this.guardHalf = 0;
    this.guardMul = 1;
    this.critTaken = 0;
    this.weakHalf = 0;
    this.weakDir = 0;
    this.weakMul = 1;
    this.noChain = false;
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

  // ── game feel (combat/impact) ──────────────────────────────────────────────
  /** Enemies: seconds left of the running flinch, sim times from which it may flinch / lose a windup again. */
  flinchT = 0;
  flinchReadyAt = 0;
  interruptReadyAt = 0;
  /** Stagger bar of elites, wardens, bosses and guarding enemies; `staggerT` > 0 = broken open (seconds left). */
  stagger = 0;
  staggerHitT = -100;
  staggerT = 0;
  staggerCount = 0;
  /** Last announced fill in 1/20 (stagger events are only sent when it changes). */
  staggerShown = 0;
  /** Last direct hit: tick, unit direction of the blow, weight class (death throw). */
  hitTick = -1;
  hitDirX = 0;
  hitDirY = 0;
  hitWeight = 0;

  hp = 0;
  maxHp = 1;
  shield = 0;
  readonly shields: ShieldInst[] = [new ShieldInst(), new ShieldInst(), new ShieldInst(), new ShieldInst(), new ShieldInst(), new ShieldInst()];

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
  /** Incremented by every stat refresh (summons with live stats compare it with their owner's). */
  statsRev = 0;

  /** World time of the last "Verfehlt" shown for this blinded attacker (-1 = none). */
  blindTextT = -1;
  statusMask = 0;
  /** Status mask at the moment of death (statuses are cleared before the kill triggers run): `targetStatus` on kills. */
  deathStatusMask = 0;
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
  /** Experience already handed out to enemies this one summoned (enemies/spawn `summonSpoils`). */
  broodXp = 0;
  /** Does not count for "enemies left" (dummies, hazards spawned things). */
  passive = false;
  /** Disabled brain (training dummies / toggled AI). */
  noAi = false;
  /** Hp never drops below 1 (training dummies). */
  immortal = false;
  /** Bosses: hits cannot push the hp below this value (threshold of the next phase), so no phase is skipped. */
  hpFloor = 0;
  /** Entity id of the summoner, negative without a living one, 0 = came with the room. Summons leave no spoils. */
  spawnedBy = 0;
  /** Summons: multiplier on SummonDef.damageCoeff (ability param override), 1 = def value. */
  dmgCoeffMul = 1;
  /** coop_sync_kill bookkeeping: player index / time / ability of the last direct player hit, detonation cooldown. */
  syncBy = -1;
  syncT = -100;
  syncAbility: string | null = null;
  syncReadyAt = 0;
  /** coop_tether_root: sim time from which the tether may root this actor again. */
  tetherRootAt = 0;
  /** Summons: replaces SummonDef.onDeath for this unit (death and expiry). Module-level function, no closures. */
  onGone: ((w: World, a: Actor) => void) | null = null;
  /** Summons: created by a `summon` EffectOp (own pool per SummonDef, never displaces ability summons). */
  extraSummon = false;
  /** Summons: behaviour hooks registered for the SummonDef id (abilities/summons.registerSummonHooks). */
  summonHooks: SummonHooks | null = null;
  /** Summons with live stats: `statsRev` of the owner their stats were derived from. */
  ownerRev = -1;
  /** Summons: vfx id of area attacks (null = `explosion_<dtype>`). */
  areaVfx: string | null = null;
  /** Summons: free scratch numbers for hooks. */
  s0 = 0;
  s1 = 0;
  s2 = 0;
  s3 = 0;
  /** onHeal rate limit for zone ticks: sim time of the last zone-tick onHeal per healing player. */
  zoneHealAt0 = -100;
  zoneHealAt1 = -100;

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
    this.flinchT = 0;
    this.flinchReadyAt = 0;
    this.interruptReadyAt = 0;
    this.stagger = 0;
    this.staggerHitT = -100;
    this.staggerT = 0;
    this.staggerCount = 0;
    this.staggerShown = 0;
    this.hitTick = -1;
    this.hitDirX = this.hitDirY = 0;
    this.hitWeight = 0;
    this.hp = 0;
    this.maxHp = 1;
    this.shield = 0;
    for (let i = 0; i < this.shields.length; i++) {
      this.shields[i].amount = 0;
      this.shields[i].t = 0;
      this.shields[i].key = '';
      this.shields[i].by = -1;
      this.shields[i].broke = false;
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
    this.blindTextT = -1;
    this.statusMask = 0;
    this.deathStatusMask = 0;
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
    this.broodXp = 0;
    this.passive = false;
    this.noAi = false;
    this.immortal = false;
    this.hpFloor = 0;
    this.spawnedBy = 0;
    this.dmgCoeffMul = 1;
    this.syncBy = -1;
    this.syncT = -100;
    this.syncAbility = null;
    this.syncReadyAt = 0;
    this.tetherRootAt = 0;
    this.onGone = null;
    this.extraSummon = false;
    this.summonHooks = null;
    this.ownerRev = -1;
    this.areaVfx = null;
    this.s0 = this.s1 = this.s2 = this.s3 = 0;
    this.zoneHealAt0 = -100;
    this.zoneHealAt1 = -100;
  }
}
