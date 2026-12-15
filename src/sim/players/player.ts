/** Per-player simulation state (one per player slot) and build application. */
import { DB } from '../../data/registry';
import type { ConsumableDef, SoulActDef } from '../../data/types';
import { EntKind, SLOT_COUNT, Slot, type PlayerHud, type PlayerInput, type PlayerLoadout } from '../api';
import { getAbilityScript } from '../abilities/registry';
import { CastCtx, CastState, type AbilityScript } from '../abilities/types';
import type { ResolvedAbility } from '../build/ability';
import { compileBuild, type CompiledBuild } from '../build/compile';
import { clearStatuses, refreshStats } from '../combat/status';
import { buildTriggers, type TrigRt } from '../combat/triggers';
import { TEAM_PLAYER, type Actor } from '../core/entities';
import { S } from '../core/stats';
import type { World } from '../core/world';
import { createHud } from '../hud';

export const PLAYER_RADIUS = 0.45;
export const PLAYER_BASE_SPEED = 6;
export const BASE_POTION_COOLDOWN = 8;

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

  resource = 0;
  /** 0..100 */
  ultCharge = 0;
  potions = 0;
  potionsMax = 0;
  potionCd = 0;
  potionDef: ConsumableDef | null = null;
  soulAct: SoulActDef | null = null;
  soulActCd = 0;
  /** Sim time of the last soul act activation (resonance window). */
  lastSoulActT = -100;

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
  comboStep = 0;
  /** Seconds left to continue the basic attack chain. */
  comboT = 0;
  /** Sim time of the last damage dealt / taken (in-combat detection). */
  combatT = -100;

  boons: Record<string, number> = {};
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
  refreshStats(a);
  for (let i = 0; i < SLOT_COUNT; i++) {
    const s = p.slots[i];
    const ab = build.ability(slotAbilityId(build, i));
    const changed = (s.ab ? s.ab.id : '') !== (ab ? ab.id : '');
    s.ab = ab;
    s.script = ab ? (getAbilityScript(ab.script) ?? null) : null;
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
  p.soulAct = DB.soulActs.find(p.loadout.soulAct) ?? null;
  const rmax = a.stats[S.resourceMax];
  if (p.resource > rmax) p.resource = rmax;
  p.hudRev++;
  void w;
}

/** Recompile the build from the loadout, the campaign, run boons and active expedition modifiers. */
export function recompilePlayer(w: World, p: PlayerState): void {
  const mods: string[] = [];
  for (const m of w.modifiers) mods.push(m.def.id);
  applyBuild(w, p, compileBuild(p.loadout, w.campaign, { boons: p.boons, modifiers: mods }));
}

export function createPlayer(w: World, index: number, loadout: PlayerLoadout): PlayerState {
  if (!DB.classes.has(loadout.classId)) throw new Error(`[sim] unknown class "${loadout.classId}" — no ClassDef registered`);
  const p = new PlayerState(index, loadout);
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
  a.hp = a.maxHp;
  a.shield = 0;
  for (const s of a.shields) s.amount = 0;
  a.invulnT = 0;
  a.kx = a.ky = a.vx = a.vy = 0;
  a.anim = 0;
  a.animT = 0;
  p.dead = false;
  p.downedT = -1;
  p.autoReviveT = -1;
  p.reviveProgress = 0;
  p.reviveTarget = -1;
  p.resource = (a.classDef ? a.classDef.resource.startPct : 0) * a.stats[S.resourceMax];
  p.ultCharge = 0;
  p.potionsMax = Math.max(0, Math.round(a.stats[S.potionCharges]));
  p.potions = p.potionsMax;
  p.potionCd = 0;
  p.soulActCd = 0;
  p.lastSoulActT = -100;
  p.dashT = 0;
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
  p.hudRev++;
}

/** Per-room reset: clears statuses / zones' leftovers on the player and applies the class resource start rule. */
export function resetPlayerForRoom(w: World, p: PlayerState): void {
  const a = p.actor;
  clearStatuses(w, a);
  a.kx = a.ky = a.vx = a.vy = 0;
  p.dashT = 0;
  p.cast.state = 0;
  p.bufSlot = -1;
  p.reviveProgress = 0;
  p.reviveTarget = -1;
  if (a.classDef) {
    const start = a.classDef.resource.startPct * a.stats[S.resourceMax];
    if (p.resource < start) p.resource = start;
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
