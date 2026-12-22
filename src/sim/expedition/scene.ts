/**
 * ExpeditionScene — the run: map, room state machine, doors, story, loot and the results / failure flow.
 *
 * Per room:  'intro' (1.2 s) → room logic of the room type (./rooms*.ts) → 'cleared' → 'choice' (doors)
 *            → both players stand in the same door for 1 s → next room.
 * RunState.phase follows: intro → combat | cleared | event | dialog | cutscene | boss_intro → choice … →
 * results | failed. Details and the extension points: docs/WORLD_GUIDE.md.
 *
 * Parts with their own file: ./setup.ts (start of a run), ./entry.ts (entering a room), ./doors.ts (exits),
 * ./finale.ts (results), ../scenes/consent.ts (giving up, back to the hub).
 */
import { optionOf, type Decision } from '../../data/decisions';
import { DB, isBossDef } from '../../data/registry';
import type { BossDef, DifficultyDef, EnemyDef, EventRoomDef, RegionDef, RewardDef, StoryExpeditionDef } from '../../data/types';
import type { RoomType } from '../../shared/ids';
import { Rng } from '../../shared/rng';
import type { ExpeditionSetup, MapNode, PlayerCommand, RoomLayout } from '../api';
import { CAST_IDLE } from '../abilities/types';
import { TE, fireTriggersAll } from '../combat/triggers';
import type { Actor, Interactable, PropEnt } from '../core/entities';
import type { World } from '../core/world';
import { rerollBoonChoice } from '../coop/runflags';
import type { PlayerState } from '../players/player';
import { modifierRisk } from '../rewards';
import { RunConsent } from '../scenes/consent';
import type { Scene, SceneHost } from '../scenes/scene';
import type { RoomMeta } from '../world/roomgen';
import { DOOR_HOLD, DOOR_RADIUS, closeDoors, openDoors, stepDoors } from './doors';
import { buildNodeRoom } from './entry';
import { finishRun } from './finale';
import { closeGate, openGate, openSecret, stepSecrets, struckBy, useFind } from './passages';
import { RoomRt } from './runtime';
import { Encounter, encounterBudget, type EncounterKind, type EnemyPool } from './encounter';
import { dropLoot, dropSpoils, grantReward, type LootCtx } from './loot';
import type { GeneratedMap } from './map';
import { modNumber, modProduct, modSum, onEnemyKilled } from './modifiers';
import { ROOM_LOGIC, type RoomLogic } from './rooms';
import { pickBoonWithDuo } from './services';
import { setUpRun } from './setup';
import { StoryRunner, type StoryHost } from './story';

export const INTRO_TIME = 0.9;
export const CLEAR_DELAY = 0.8;
/** Story expeditions per region. */
export const LAST_STAGE = 3;

type Stage = 'intro' | 'active' | 'cleared' | 'choice' | 'done';

export { RoomRt, DOOR_HOLD, DOOR_RADIUS };

export class ExpeditionScene implements Scene, StoryHost {
  readonly id = 'expedition';
  readonly w: World;
  readonly rng: Rng;
  /** Host soul die (vote ties). */
  readonly die: Rng;
  readonly story: StoryRunner;
  readonly enc: Encounter;
  readonly flags = new Set<string>();
  /** Flags set and lore found during this run. */
  readonly newFlags: string[] = [];
  readonly newLore: string[] = [];
  readonly usedEvents: string[] = [];
  /** Event chosen for the room being built (event rooms). */
  pendingEvent: EventRoomDef | null = null;
  /** Non-fatal content problems (missing defs, fallbacks). */
  readonly warnings: string[] = [];
  region: RegionDef | null = null;
  expedition: StoryExpeditionDef | null = null;
  diff: DifficultyDef | null = null;
  gen!: GeneratedMap;
  pool: EnemyPool = { entries: [], warnings: [] };
  rt!: RoomRt;
  logic: RoomLogic = ROOM_LOGIC.start;
  layer = 0;
  /** Enemy level of the current room. */
  level = 1;
  finaleEnemy = '';
  /** StoryBeatDef staged after the boss fight (sb_<k>_6 convention), '' = none. */
  afterBeat = '';
  done = false;
  /** Room machine: only this scene and its parts (./doors.ts) move it. */
  stage: Stage = 'intro';
  private t = 0;
  /** Enemy level of the first room (./setup.ts). */
  baseLevel = 1;
  /** Story stage of the region (1..3) this expedition belongs to; free expeditions count as the last one. */
  stageNo = LAST_STAGE;
  private readonly consent: RunConsent;
  private readonly castSeen: [number, number] = [CAST_IDLE, CAST_IDLE];
  finaleCleared = false;

  constructor(
    readonly host: SceneHost,
    readonly setup: ExpeditionSetup,
  ) {
    this.w = host.w;
    this.rng = new Rng((setup.seed ^ 0xe7037ed1) >>> 0);
    this.die = this.rng.fork(77);
    this.story = new StoryRunner(this);
    this.enc = new Encounter(this.w, this.rng.fork(3));
    this.consent = new RunConsent(this.w, host, this);
  }

  // ── flags / story host ─────────────────────────────────────────────────────
  hasFlag(flag: string): boolean {
    return this.flags.has(flag);
  }
  setFlag(flag: string): void {
    if (!flag || this.flags.has(flag)) return;
    this.flags.add(flag);
    this.newFlags.push(flag);
    this.syncAmbience();
    this.w.emit({ t: 'progress', ev: { p: 'flag', flag } });
  }
  /**
   * Decisions that are asked again: the one the ending of this expedition depends on (every ending can be reached),
   * and in Ewige Finsternis those whose answers still bar the way to an ending — nobody is locked out for good.
   */
  reopens(d: Decision): boolean {
    const variants = this.expedition?.outroVariants;
    if (variants) for (const v of variants) if (optionOf(v.flag)?.decision === d) return true;
    if (this.setup.ngPlus) for (const k of d.keys) if (!this.flags.has(k)) return true;
    return false;
  }
  /** A restored seal changes what the region sounds like (RegionDef.ambienceAfter), from the very moment it is set. */
  syncAmbience(): void {
    const ex = this.w.run.expedition;
    const after = this.region?.ambienceAfter;
    if (!ex || !after || !this.flags.has(after.flag) || ex.ambience === after.id) return;
    ex.ambience = after.id;
    this.w.run.rev++;
  }
  grantReward(reward: RewardDef, decision?: string): void {
    if (reward.flags) for (const f of reward.flags) this.setFlag(f);
    if (reward.lore) for (const l of reward.lore) this.foundLore(l);
    grantReward(this.w, reward, 'event', this.level, decision);
  }
  foundLore(id: string): void {
    if (this.newLore.includes(id)) return;
    this.newLore.push(id);
    this.w.emit({ t: 'progress', ev: { p: 'lore', id } });
  }
  warn(msg: string): void {
    if (!this.warnings.includes(msg)) this.warnings.push(msg);
  }

  // ── enter ──────────────────────────────────────────────────────────────────
  enter(): void {
    this.consent.reset();
    setUpRun(this);
    this.enterRoom(0);
  }

  leave(): void {
    this.story.reset();
    this.enc.stop();
    this.w.run.shop = null;
    this.w.run.event = null;
    this.w.run.challenge = null;
    this.w.run.boonChoice[0] = this.w.run.boonChoice[1] = null;
  }

  // ── rooms ──────────────────────────────────────────────────────────────────
  get node(): MapNode {
    return this.rt.node;
  }
  get meta(): RoomMeta {
    return this.rt.meta;
  }
  get layout(): RoomLayout {
    return this.w.layout;
  }
  /** Interactable of the current room by its staging tag. */
  it(tag: string): Interactable | null {
    const it = this.rt.its.get(tag);
    return it && it.active ? it : null;
  }
  get isFinale(): boolean {
    return this.rt.node.layer === this.gen.layers.length - 1;
  }

  /** Go to a map node (./entry.ts builds the room); its logic takes over after the intro. */
  enterRoom(nodeId: number): void {
    buildNodeRoom(this, nodeId);
    this.castSeen[0] = this.castSeen[1] = CAST_IDLE;
    this.stage = 'intro';
    this.t = INTRO_TIME;
    this.w.setPhase('intro');
    this.w.touchRun();
  }

  /** Loot context of the current room. */
  lootCtx(extra?: Partial<LootCtx>): LootCtx {
    const ex = this.w.run.expedition;
    return { level: this.level, rewardMul: ex ? ex.rewardMul : 1, quality: modifierRisk(this.w), noHealthOrbs: modSum(this.w, 'mod_no_orbs', 'on', 1) > 0, ...extra };
  }
  dropLoot(table: string, x: number, y: number, extra?: Partial<LootCtx>): void {
    dropLoot(this.w, table, x, y, this.lootCtx(extra));
  }

  /** Start an encounter; `done` runs when the last wave is dead. Doors close, phase becomes 'combat'. */
  startFight(kind: EncounterKind, opts: { waves?: number; elites?: number; mul?: number; eliteChance?: number; music?: string } | null, done: (s: ExpeditionScene) => void): void {
    const w = this.w;
    this.closeDoors();
    this.rt.fightDone = done;
    const budget = encounterBudget(w, kind, this.layer, (opts?.mul ?? 1) * modProduct(w, 'mod_budget', 'budgetMul'));
    const baseChance = kind === 'combat' || kind === 'challenge' ? (this.diff ? this.diff.eliteChance : 0) : 0;
    const early = this.region?.earlyRooms;
    this.enc.start({
      budget,
      waves: opts?.waves ?? 2,
      elites: opts?.elites ?? 0,
      extraAffixes: modSum(w, 'mod_elite_rate', 'extraAffixes', 0),
      eliteChance: (opts?.eliteChance ?? baseChance) * modProduct(w, 'mod_elite_rate', 'eliteChanceMul'),
      pool: this.pool.entries,
      level: this.level,
      points: this.rt.meta.enemySpawns,
      kinds: early && this.layer <= early.layers ? early.kinds : undefined,
      lateChallenge: kind === 'challenge' && this.stageNo >= LAST_STAGE,
    });
    this.stage = 'active';
    w.setPhase('combat');
    w.setObjective('Besiegt alle Gegner');
    const music = opts?.music ?? (this.region ? this.region.music.combat : '');
    if (music) w.emit({ t: 'music', id: music });
  }

  /** The room's main task is done: clear event, triggers, then doors (or the finale flow). */
  clearRoom(): void {
    const w = this.w;
    if (this.rt.once.has('cleared')) {
      this.openDoors();
      return;
    }
    this.rt.once.add('cleared');
    w.emit({ t: 'roomClear', roomId: w.layout.roomId });
    fireTriggersAll(w, TE.onRoomClear);
    if (this.region) w.emit({ t: 'music', id: this.region.music.explore });
    this.stage = 'cleared';
    this.t = CLEAR_DELAY;
    w.setPhase('cleared');
    w.setObjective('Raum gesäubert');
  }

  /** Doors away, room logic in charge again (events, challenges): `openDoors` / `clearRoom` ends it. */
  suspendDoors(): void {
    this.closeDoors();
    this.stage = 'active';
  }

  // ── doors (./doors.ts) ─────────────────────────────────────────────────────
  closeDoors(): void {
    closeDoors(this);
  }
  openDoors(): void {
    openDoors(this);
  }
  openGate(tag: string): void {
    openGate(this, tag);
  }
  closeGate(tag: string): boolean {
    return closeGate(this, tag);
  }
  /** True on the tick a player starts an attack aimed at (x, y) within reach. */
  struckBy(p: PlayerState, x: number, y: number, radius: number): boolean {
    return struckBy(p, this.castSeen[p.index], x, y, radius);
  }

  // ── tick ───────────────────────────────────────────────────────────────────
  step(dt: number): void {
    const w = this.w;
    if (this.consent.step()) return;
    const ex = w.run.expedition;
    if (!ex || this.done) return;
    ex.time += dt;
    this.story.step(dt);
    if (this.story.active) return;
    if (this.rt.secrets.length > 0) stepSecrets(this);
    if (this.logic.always) this.logic.always(this, dt);
    switch (this.stage) {
      case 'intro':
        this.t -= dt;
        if (this.t <= 0) {
          this.stage = 'active';
          this.logic.start(this);
        }
        break;
      case 'active':
        if (this.enc.active) {
          if (this.enc.step(dt)) {
            const cb = this.rt.fightDone;
            this.rt.fightDone = null;
            if (cb) cb(this);
          }
        }
        if (this.logic.step) this.logic.step(this, dt);
        break;
      case 'cleared':
        this.t -= dt;
        if (this.t <= 0) this.openDoors();
        break;
      case 'choice':
        if (this.logic.step) this.logic.step(this, dt);
        if (this.stage === 'choice') stepDoors(this, dt);
        break;
      default:
        break;
    }
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      this.castSeen[i] = p ? p.cast.state : CAST_IDLE;
    }
  }

  // ── finale / results (./finale.ts) ─────────────────────────────────────────
  finish(success: boolean): void {
    finishRun(this, success);
  }
  /** Freeze the room machine: nothing advances anymore except story and the results. */
  halt(done: boolean): void {
    this.stage = 'done';
    if (done) this.done = true;
  }
  get choosing(): boolean {
    return this.stage === 'choice';
  }

  // ── hooks ──────────────────────────────────────────────────────────────────
  onActorDeath(a: Actor): void {
    if (this.done || !a.enemyDef || a.passive) return;
    if (a.spawnedBy === 0) dropSpoils(this, a); // summons leave nothing behind
    onEnemyKilled(this, a);
    if (this.logic.death) this.logic.death(this, a);
  }

  onPropDestroyed(prop: PropEnt): void {
    const d = prop.def.destructible;
    if (d && d.loot) this.dropLoot(d.loot, prop.x, prop.y);
  }

  onAllDown(): void {
    this.finish(false);
  }

  onInteract(it: Interactable, player: number): void {
    if (this.done) return;
    if (it.tag.startsWith('secret_wall')) {
      openSecret(this, Number(it.tag.slice(11)) || 0);
      return;
    }
    if (it.tag === 'secret_chest') {
      it.usable = false;
      it.on = true;
      this.dropLoot('loot_secret', it.x, it.y, { items: 1, shards: 20 });
      return;
    }
    if (it.tag.startsWith('nook_')) {
      useFind(this, it);
      return;
    }
    if (this.logic.interact) this.logic.interact(this, it, player);
  }

  onPlayerJoined(): void {
    // a (re)joining partner switches the downed rules back to co-op automatically (isSolo checks connections)
  }

  command(player: number, cmd: PlayerCommand): boolean {
    const w = this.w;
    if (this.consent.command(player, cmd)) return true;
    if (this.done) return false;
    if (this.story.command(player, cmd)) return true;
    if (this.logic.command && this.logic.command(this, player, cmd)) return true;
    switch (cmd.c) {
      case 'boonPick':
        pickBoonWithDuo(this, player, cmd.option | 0);
        return true;
      case 'boonReroll':
        rerollBoonChoice(w, player);
        return true;
      case 'vote':
      case 'dialogNext':
      case 'skipCutscene':
      case 'cutsceneDone':
      case 'shopBuy':
      case 'eventPick':
        return true; // nothing to do right now
      default:
        return false;
    }
  }

  // ── helpers for room logic ─────────────────────────────────────────────────
  /** EnemyDef of the finale (or null when it is not registered). */
  finaleDef(): EnemyDef | BossDef | null {
    return (this.finaleEnemy ? DB.enemies.find(this.finaleEnemy) : undefined) ?? null;
  }
  bossArena(): string | undefined {
    const d = this.finaleDef();
    return d && isBossDef(d) ? d.arena : undefined;
  }
  roomTypeOf(id: number): RoomType {
    return this.gen.map.nodes[id].type;
  }
  modNumber(script: string, param: string, fallback: number): number {
    return modNumber(this.w, script, param, fallback);
  }
}
