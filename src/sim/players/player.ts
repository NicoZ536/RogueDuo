/** Per-player simulation state (one per player slot) and build application. */
import { DB } from '../../data/registry';
import type { ConsumableDef, SoulActDef } from '../../data/types';
import { EntKind, SLOT_COUNT, Slot, type PlayerHud, type PlayerInput, type PlayerLoadout } from '../api';
import { getAbilityScript } from '../abilities/registry';
import { CastCtx, CastState, type AbilityScript } from '../abilities/types';
import type { ResolvedAbility } from '../build/ability';
import { compileBuild, type CompiledBuild } from '../build/compile';
import { classGuard, type ClassGuard } from '../combat/guards';
import { clearStatuses, refreshStats } from '../combat/status';
import { buildTriggers, type TrigRt } from '../combat/triggers';
import { TEAM_PLAYER, type Actor } from '../core/entities';
import { S } from '../core/stats';
import type { World } from '../core/world';
import { createHud } from '../hud';
import { syncTeamState } from '../coop/teamflags';

export const PLAYER_RADIUS = 0.45;
export const PLAYER_BASE_SPEED = 6;
export const BASE_POTION_COOLDOWN = 8;
/** `vn_heal_cap`: fraction of max hp that heals can reach at most. */
export const HEAL_CAP = 0.6;
/** Bundle flag prefix: all stacks of the named buff are removed after the next damaging attack. */
export const CONSUME_BUFF_PREFIX = 'consume_buff_on_attack:';

export class AbilitySlot {
  ab: ResolvedAbility | null = null;
  script: AbilityScript | null = null;
  /** Seconds until the next charge is ready (0 when all charges are available). */
  cd = 0;
  cdMax = 0;
  charges = 1;
  maxCharges = 1;
}

export class PlayerState {
  loadout: PlayerLoadout;
  build!: CompiledBuild;
  actor!: Actor;
  connected = true;
  readonly input: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
  prevButtons = 0;
  ackSeq = 0;
  readonly slots: AbilitySlot[] = [];
  readonly cast = new CastState();
  readonly ctx = new CastCtx();

  // input buffer (one pending cast)
  bufSlot = -1;
  bufT = 0;
  bufAx = 0;
  bufAy = 0;
  bufManual = false;
  bufGround = false;

  /** Gold of the profile, followed through every grant; below zero = unknown (loadout without `gold`). */
  gold = -1;
  resource = 0;
  /** 0..100 */
  ultCharge = 0;
  /** Ultimate charge that hits may still grant right now (refills over time, see combat/damage `chargeUltimate`). */
  ultRoom = 0;
  ultRoomT = 0;
  potions = 0;
  potionsMax = 0;
  potionCd = 0;
  potionDef: ConsumableDef | null = null;
  soulAct: SoulActDef | null = null;
  soulActCd = 0;
  /** Sim time until which the soul act / each ability slot is taken away by an enemy (players/denials). */
  soulActLock = 0;
  readonly lockUntil = new Float64Array(SLOT_COUNT);
  /** Run boon struck out of the build until `struckUntil` ('' = none). */
  struckBoon = '';
  struckUntil = 0;
  /** Sim time of the last soul act activation (resonance window). */
  lastSoulActT = -100;
  /** Time of the last soul resonance this player took part in (boss mechanics that are answered by one). */
  lastResonanceT = -100;

  /** >= 0 while downed: seconds until death. */
  downedT = -1;
  /** Bled out: stays dead until the scene revives the player (next room / hub). */
  dead = false;
  reviveProgress = 0;
  /** Player index currently being revived by this player (-1 = none). */
  reviveTarget = -1;
  /** Seconds until an automatic stand-up (auto rules / Letzter Funke); < 0 = none. */
  autoReviveT = -1;

  /** Remaining seconds of a forced movement (dash / leap); the player is airborne ("flying") meanwhile. */
  dashT = 0;
  dashDur = 0;
  dashVx = 0;
  dashVy = 0;
  /** The forced movement is a leap (z arc in the snapshot). */
  dashLeap = false;
  /** Slot of the ability that started the forced movement: a dash cuts any other one short. */
  dashSlot = -1;
  /** Ground under the feet, set by region hazards every tick and reset per room: grip (see MoveParams.slip) and dash reach. */
  slip = 0;
  dashDistMul = 1;
  comboStep = 0;
  /** Seconds left to continue the basic attack chain. */
  comboT = 0;
  /** Sim time of the last damage dealt / taken (in-combat detection). */
  combatT = -100;

  boons: Record<string, number> = {};
  /** Shrine boon rerolls left in this expedition (`shrine_reroll_+1`; set by coop/runflags.ensureRunInit). */
  boonRerolls = 0;

  // ── shared-flag runtime (coop/pact, coop/revive, scripts/progression) ──────
  /** `cheat_death_per_room` already used in the current room. */
  cheatDeathUsed = false;
  /** `coop_last_stand` self-revive already used in the current room. */
  lastStandUsed = false;
  /** `coop_double_retaliation`: sim time until which the next direct hit is empowered (<= now = not ready). */
  retaliationUntil = -1;
  /** Buff ids named by `consume_buff_on_attack:<id>` flags of the build (rebuilt by applyBuild). */
  consumeBuffs: string[] = [];
  /** A consume-on-attack buff empowered a hit and has to be removed at the next step. */
  buffSpent = false;
  /** Resource-on-hit bookkeeping: granted at most once per ability and sim tick. */
  resHitTick = -1;
  resHitAbility: string | null = null;
  /** Class resource right before the running cast paid its cost (resourceAbove / resourceBelow of onCast triggers). */
  castResource = -1;
  /** Class guard (combat/guards) of the current class and its private state (owned by the class script). */
  guard: ClassGuard | null = null;
  guardState: unknown = null;
  /** Every `resourceAbove` trigger condition counts as met (set by class guards). */
  resourceAlways = false;
  /** Heals never lift the hp above this fraction of max hp (bundle flag `vn_heal_cap`; 1 = no cap). Set by applyBuild. */
  healCap = 1;
  /** Damage-over-time ticks of this player can crit (bundle flag `ne_dot_crit`). Set by applyBuild. */
  dotCrit = false;
  /** Basic attacks grant no class resource (bundle flag `ne_no_basic_resource`). Set by applyBuild. */
  noBasicResource = false;
  /** The class resource does not decay out of combat (bundle flag `vn_rage_no_decay`). Set by applyBuild. */
  noDecay = false;
  /** Effect script `coop_reunion`: start of the current separation (-1 = together), charged flag, icd end. */
  apartSince = -1;
  reunionCharged = false;
  reunionReadyAt = 0;
  /** Effect script `coop_combined_ultimate`: sim time of the last ultimate (-100 = none / consumed). */
  lastUltT = -100;
  /** `soulact_synchronschlag_mark`: kills of the running soul act activation. */
  soulActKills = 0;

  triggers: TrigRt[] = [];
  readonly trigByEvent: TrigRt[][] = [];

  dmgDone = 0;
  dmgTaken = 0;
  healDone = 0;
  kills = 0;
  downs = 0;
  revives = 0;
  readonly abilityDmg = new Map<string, number>();
  /** Rolling damage window (1 s buckets) for the HUD dps value. */
  readonly dpsBuckets = new Float64Array(5);
  dpsIdx = 0;
  dpsT = 0;

  /** Interactable in range (entity id) and hold progress in seconds. */
  interactId = 0;
  interactHold = 0;
  /** Pending discrete interact press. */
  interactPressed = false;

  readonly hud: PlayerHud;
  hudRev = 1;

  constructor(
    readonly index: number,
    loadout: PlayerLoadout,
  ) {
    this.loadout = loadout;
    for (let i = 0; i < SLOT_COUNT; i++) this.slots.push(new AbilitySlot());
    this.hud = createHud(index);
  }

  /** True while the player can be controlled (alive, not downed). */
  get up(): boolean {
    return this.actor.alive && !this.actor.downed && !this.dead;
  }
}

function slotAbilityId(build: CompiledBuild, slot: number): string {
  switch (slot) {
    case Slot.Basic:
      return build.basicId;
    case Slot.Dash:
      return build.dashId;
    case Slot.Ultimate:
      return build.ultimateId;
    default:
      return build.skillIds[slot - 1] ?? '';
  }
}

/** Install a compiled build: base stats, ability slots (cooldowns of unchanged abilities are kept), triggers. */
export function applyBuild(w: World, p: PlayerState, build: CompiledBuild): void {
  p.build = build;
  const a = p.actor;
  a.base.copyFrom(build.stats);
  a.classDef = build.classDef;
  a.level = build.level;
  p.healCap = build.hasFlag('vn_heal_cap') ? HEAL_CAP : 1;
  p.noDecay = build.hasFlag('vn_rage_no_decay');
  p.dotCrit = build.hasFlag('ne_dot_crit');
  p.noBasicResource = build.hasFlag('ne_no_basic_resource');
  a.kbFactor = build.hasFlag('vn_immovable') ? 0 : 1; // 0: no knockback, pull or current moves the player
  refreshStats(a);
  for (let i = 0; i < SLOT_COUNT; i++) {
    const s = p.slots[i];
    const ab = build.ability(slotAbilityId(build, i));
    const changed = (s.ab ? s.ab.id : '') !== (ab ? ab.id : '');
    s.ab = ab;
    s.script = ab ? (getAbilityScript(ab.script) ?? null) : null;
    if (ab && s.script && s.script.select) s.script = s.script.select(ab);
    if (ab && !s.script) build.warn(`ability "${ab.id}" has no script "${ab.script}"`);
    let max = ab ? ab.charges : 1;
    if (ab && i === Slot.Dash) max += Math.round(a.stats[S.dashCharges]);
    s.maxCharges = Math.max(1, max);
    s.cdMax = ab ? ab.cooldown : 0;
    if (changed) {
      s.cd = 0;
      s.charges = s.maxCharges;
    } else if (s.charges > s.maxCharges) s.charges = s.maxCharges;
  }
  buildTriggers(p);
  p.potionDef = DB.consumables.find(p.loadout.potion) ?? null;
  p.potionsMax = Math.max(0, Math.round(a.stats[S.potionCharges]));
  if (p.potions > p.potionsMax) p.potions = p.potionsMax;
  // soul act: a locked act (SoulActDef.unlockNode not allocated in the pact tree) falls back to the first free one
  let act = DB.soulActs.find(p.loadout.soulAct) ?? null;
  if (act && act.unlockNode && !((w.campaign.coopTalents?.[act.unlockNode] ?? 0) > 0)) {
    build.warn(`soul act "${act.id}" is locked (needs ${act.unlockNode})`);
    act = null;
    for (const d of DB.soulActs.all()) {
      if (!d.unlockNode) {
        act = d;
        break;
      }
    }
  }
  p.soulAct = act;
  const info = w.run.players[p.index];
  if (info && info.soulAct !== (act ? act.id : undefined)) {
    info.soulAct = act ? act.id : undefined;
    w.run.rev++;
  }
  const rmax = a.stats[S.resourceMax];
  if (p.resource > rmax) p.resource = rmax;
  p.consumeBuffs.length = 0;
  for (const f of build.flags.keys()) if (f.startsWith(CONSUME_BUFF_PREFIX)) p.consumeBuffs.push(f.slice(CONSUME_BUFF_PREFIX.length));
  a.taunt = 0;
  p.resourceAlways = false;
  p.guard = classGuard(build.classDef.id);
  if (p.guard && p.guard.applied) p.guard.applied(w, p);
  p.hudRev++;
  syncTeamState(w);
}

/** Take over the gold a loadout reports (the profile knows best); loadouts without the field leave the count alone. */
export function takeGold(p: PlayerState, loadout: PlayerLoadout): void {
  const g = loadout.gold;
  if (typeof g === 'number' && Number.isFinite(g)) p.gold = Math.max(0, Math.floor(g));
}

/** Recompile the build from the loadout, the campaign, run boons and active expedition modifiers. */
export function recompilePlayer(w: World, p: PlayerState): void {
  const mods: string[] = [];
  for (const m of w.modifiers) mods.push(m.def.id);
  let boons = p.boons;
  if (p.struckBoon !== '') {
    boons = { ...p.boons };
    delete boons[p.struckBoon];
  }
  applyBuild(w, p, compileBuild(p.loadout, w.campaign, { boons, modifiers: mods }));
}

export function createPlayer(w: World, index: number, loadout: PlayerLoadout): PlayerState {
  if (!DB.classes.has(loadout.classId)) throw new Error(`[sim] unknown class "${loadout.classId}" — no ClassDef registered`);
  const p = new PlayerState(index, loadout);
  takeGold(p, loadout);
  const a = w.spawnActor(EntKind.Player, TEAM_PLAYER);
  p.actor = a;
  a.player = p;
  a.ownerPlayer = index;
  a.extra = index;
  a.radius = PLAYER_RADIUS;
  a.baseSpeed = PLAYER_BASE_SPEED;
  a.defIndex = DB.classes.index(loadout.classId);
  recompilePlayer(w, p);
  resetPlayerForRun(w, p);
  const sp = w.layout.spawns[index] ?? w.layout.spawns[0];
  if (sp) {
    a.x = sp.x;
    a.y = sp.y;
  }
  return p;
}

/** Full reset at the start of an expedition / scene: hp, resource, potions, cooldowns, ultimate, boons stay. */
export function resetPlayerForRun(w: World, p: PlayerState): void {
  const a = p.actor;
  clearStatuses(w, a);
  a.buffCount = 0;
  a.statsDirty = true;
  refreshStats(a);
  a.alive = true;
  a.downed = false;
  a.targetable = true;
  a.hp = a.maxHp * p.healCap;
  a.shield = 0;
  for (const s of a.shields) s.amount = 0;
  a.invulnT = 0;
  a.kx = a.ky = a.vx = a.vy = 0;
  a.anim = 0;
  a.animT = 0;
  // the clock restarts with the scene: stamps of the last run would lie in the future and block what they gate
  if (a.ixReady) a.ixReady.fill(0);
  a.lastDamagedT = -100;
  a.syncBy = -1;
  a.syncT = -100;
  a.syncReadyAt = 0;
  a.tetherRootAt = 0;
  a.zoneHealAt0 = a.zoneHealAt1 = -100;
  p.dead = false;
  p.downedT = -1;
  p.autoReviveT = -1;
  p.reviveProgress = 0;
  p.reviveTarget = -1;
  p.resource = (a.classDef ? a.classDef.resource.startPct : 0) * a.stats[S.resourceMax];
  p.ultCharge = 0;
  p.ultRoom = 0;
  p.ultRoomT = w.time;
  p.potionsMax = Math.max(0, Math.round(a.stats[S.potionCharges]));
  p.potions = p.potionsMax;
  p.potionCd = 0;
  p.soulActCd = 0;
  p.soulActLock = 0;
  p.lockUntil.fill(0);
  if (p.struckBoon !== '') p.struckUntil = 0; // stepPlayer hands it back
  p.lastSoulActT = -100;
  p.lastResonanceT = -100;
  stopDash(p);
  p.comboStep = 0;
  p.comboT = 0;
  p.combatT = -100;
  p.bufSlot = -1;
  p.cast.state = 0;
  p.cast.ab = null;
  p.cast.script = null;
  for (const s of p.slots) {
    s.cd = 0;
    s.charges = s.maxCharges;
  }
  for (const t of p.triggers) {
    t.readyAt = 0;
    t.count = 0;
    t.acc = 0;
  }
  p.dmgDone = p.dmgTaken = p.healDone = 0;
  p.kills = p.downs = p.revives = 0;
  p.abilityDmg.clear();
  p.dpsBuckets.fill(0);
  p.cheatDeathUsed = false;
  p.lastStandUsed = false;
  p.retaliationUntil = -1;
  p.buffSpent = false;
  p.resHitTick = -1;
  p.castResource = -1;
  p.apartSince = -1;
  p.reunionCharged = false;
  p.reunionReadyAt = 0;
  p.lastUltT = -100;
  if (p.guard && p.guard.reset) p.guard.reset(w, p, false);
  p.hudRev++;
}

/** End a running dash / leap at once (room change, going down): back on the ground, no leftover dash state. */
export function stopDash(p: PlayerState): void {
  p.dashT = 0;
  p.dashLeap = false;
  p.actor.z = 0;
}

/** Per-room reset: clears statuses / zones' leftovers on the player and applies the class resource start rule. */
export function resetPlayerForRoom(w: World, p: PlayerState): void {
  const a = p.actor;
  clearStatuses(w, a);
  a.kx = a.ky = a.vx = a.vy = 0;
  if (a.hp > a.maxHp * p.healCap) a.hp = a.maxHp * p.healCap;
  stopDash(p);
  p.cast.state = 0;
  if (p.guard && p.guard.reset) p.guard.reset(w, p, true);
  p.bufSlot = -1;
  p.reviveProgress = 0;
  p.reviveTarget = -1;
  if (a.classDef) {
    const start = a.classDef.resource.startPct * a.stats[S.resourceMax];
    if (p.resource < start) p.resource = start;
  }
  // companions stay behind in the old room (unless a talent marches them along): their calls are ready again
  for (const s of p.slots) {
    if (s.ab === null || !s.ab.tags.includes('summon') || s.ab.tags.includes('ultimate')) continue;
    s.charges = s.maxCharges;
    s.cd = 0;
  }
}

/** Grant a run boon (stacks up to BoonDef.maxStacks) and recompile the build. */
export function addBoon(w: World, p: PlayerState, boonId: string): boolean {
  const def = DB.boons.find(boonId);
  if (!def) return false;
  const cur = p.boons[boonId] ?? 0;
  if (cur >= (def.maxStacks ?? 1)) return false;
  p.boons[boonId] = cur + 1;
  recompilePlayer(w, p);
  return true;
}
