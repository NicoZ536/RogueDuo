/**
 * ExpeditionScene — the run: map, room state machine, doors, story, loot and the results / failure flow.
 *
 * Per room:  'intro' (1.2 s) → room logic of the room type (./rooms*.ts) → 'cleared' → 'choice' (doors)
 *            → both players stand in the same door for 1 s → next room.
 * RunState.phase follows: intro → combat | cleared | event | dialog | cutscene | boss_intro → choice … →
 * results | failed. Details and the extension points: docs/WORLD_GUIDE.md.
 */
import { DB, isBossDef } from '../../data/registry';
import type { BossDef, DifficultyDef, EnemyDef, EventRoomDef, RegionDef, RewardDef, StoryExpeditionDef } from '../../data/types';
import { ROOM_TYPE_NAMES, type RoomType } from '../../shared/ids';
import { Rng } from '../../shared/rng';
import type { ExpeditionSetup, MapNode, PlayerCommand, RoomLayout } from '../api';
import { CAST_IDLE } from '../abilities/types';
import { TE, fireTriggersAll } from '../combat/triggers';
import type { Actor, Interactable, PropEnt } from '../core/entities';
import type { World } from '../core/world';
import { START_REVIVE_TOKENS, revivePlayer } from '../coop/revive';
import { ensureRunInit, rerollBoonChoice } from '../coop/runflags';
import { collectRemaining, lootLog, spawnInteractable } from '../interact';
import type { PlayerState } from '../players/player';
import { beginScene, loadRoom, resetPlayersForRun, rewardMultiplier, setModifiers } from '../scenes/common';
import type { Scene, SceneHost } from '../scenes/scene';
import { generateRoom, roomMeta, type RoomMeta, type RoomRequest } from '../world/roomgen';
import { finishFinale, finishRun } from './finale';
import { closeGate, enableFinds, openGate, openSecret, spawnExit, stepSecrets, struckBy, useFind } from './passages';
import { RoomRt } from './runtime';
import { Encounter, buildEnemyPool, encounterBudget, type EncounterKind, type EnemyPool } from './encounter';
import { dropLoot, enemyLootTable, grantReward, type LootCtx } from './loot';
import { FREE_EXPEDITION_LAYERS, generateExpeditionMap, type GeneratedMap } from './map';
import { modNumber, modProduct, modSum, onEnemyKilled } from './modifiers';
import { ROOM_LOGIC, type RoomLogic } from './rooms';
import { pickBoonWithDuo } from './services';
import { StoryRunner, type StoryHost } from './story';

export const INTRO_TIME = 0.9;
export const CLEAR_DELAY = 0.8;
export const DOOR_RADIUS = 1.7;
export const DOOR_HOLD = 1;
export const DEAD_REVIVE_HP = 0.4;
/** A run is split into this many equal stretches; enemies gain one level with each (+2 at the finale). */
export const RUN_LEVEL_STEPS = 3;

const REGION_SHORT: Record<string, string> = { fluesterwald: 'fw', aschelande: 'al', versunkenes_reich: 'vr', frostkrone: 'fk', vergessene_wueste: 'vw', abgrund: 'ab', finsternis: 'fi' };
const REGIONAL_MOD = /^mod_(fw|al|vr|fk|vw|ab|fi)_/;

type Stage = 'intro' | 'active' | 'cleared' | 'choice' | 'done';

export { RoomRt };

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
  private stage: Stage = 'intro';
  private t = 0;
  private doorT = 0;
  private baseLevel = 1;
  /** Who was in the run at the last tick. */
  private readonly crew: (PlayerState | null)[] = [null, null];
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
  }

  // ── flags / story host ─────────────────────────────────────────────────────
  hasFlag(flag: string): boolean {
    return this.flags.has(flag);
  }
  setFlag(flag: string): void {
    if (!flag || this.flags.has(flag)) return;
    this.flags.add(flag);
    this.newFlags.push(flag);
    this.w.emit({ t: 'progress', ev: { p: 'flag', flag } });
  }
  grantReward(reward: RewardDef): void {
    if (reward.flags) for (const f of reward.flags) this.setFlag(f);
    if (reward.lore) for (const l of reward.lore) this.foundLore(l);
    grantReward(this.w, reward, 'event', this.level);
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
    const w = this.w;
    const setup = this.setup;
    beginScene(w, { downed: 'coop', aiEnabled: true, combat: true, loadoutChange: false });
    lootLog(w).length = 0;
    w.difficultyId = setup.difficulty;
    w.ngPlus = setup.ngPlus;
    const region = (this.region = DB.regions.find(setup.regionId) ?? null);
    const exp = (this.expedition = region ? (region.expeditions.find((e) => e.id === setup.expeditionId) ?? null) : null);
    this.diff = DB.difficulties.find(setup.difficulty) ?? null;
    if (!region) this.warn(`region "${setup.regionId}" is not registered — generic rooms and fallback enemies`);
    if (!exp && setup.expeditionId !== 'free') this.warn(`expedition "${setup.expeditionId}" is unknown — running a free expedition`);
    for (const f of w.campaign.flags) this.flags.add(f);

    let level = exp ? exp.enemyLevel : 0;
    if (!level) {
      let sum = 0;
      let n = 0;
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (p) {
          sum += p.loadout.level;
          n++;
        }
      }
      level = n > 0 ? Math.round(sum / n) : 1;
      if (region) level = Math.max(region.levels[0], level);
    }
    this.baseLevel = this.level = w.enemyLevel = Math.max(1, level);
    w.reviveTokens = START_REVIVE_TOKENS;

    // modifiers: unknown ids and NG+-only ones outside NG+ are dropped; the difficulty adds forced ones
    const mods: string[] = [];
    for (const id of setup.modifiers) {
      const def = DB.modifiers.find(id);
      if (!def) continue;
      if (def.ngPlus && !setup.ngPlus) {
        this.warn(`modifier "${id}" needs Ewige Finsternis`);
        continue;
      }
      if (!mods.includes(id)) mods.push(id);
    }
    const forced = this.diff ? this.diff.forcedModifiers : 0;
    if (forced > 0) {
      // generic modifiers and those of this region only (`mod_<kürzel>_*` belong to their region)
      const own = REGION_SHORT[setup.regionId] ?? '';
      const cand = DB.modifiers.all().filter((m) => (!m.ngPlus || setup.ngPlus) && !mods.includes(m.id) && (!REGIONAL_MOD.test(m.id) || m.id.startsWith(`mod_${own}_`)) && this.modifierFits(m.id, mods));
      this.rng.shuffle(cand as unknown[]);
      for (let i = 0; i < cand.length && i < forced; i++) if (this.modifierFits(cand[i].id, mods)) mods.push(cand[i].id);
    }
    resetPlayersForRun(w, true);
    setModifiers(w, mods);
    resetPlayersForRun(w, false);

    // story beats that still have to be staged
    const beats: string[] = [];
    this.afterBeat = '';
    if (exp && !this.flags.has(exp.completeFlag)) {
      const list = exp.storyBeats.slice();
      if (exp.finale === 'boss' && list.length >= 2) this.afterBeat = list.pop() as string;
      for (const id of list) {
        const def = DB.storyBeats.find(id);
        if (!def) {
          this.warn(`story beat "${id}" is not registered — no story room`);
          continue;
        }
        if (w.campaign.seenEvents.includes(id)) continue;
        beats.push(id);
      }
      if (this.afterBeat && !DB.storyBeats.has(this.afterBeat)) this.afterBeat = '';
    }
    const order = this.diff ? this.diff.order : 0;
    this.gen = generateExpeditionMap({
      seed: setup.seed,
      // StoryExpeditionDef.layers counts the layers BETWEEN start and finale
      layers: exp ? exp.layers + 2 : FREE_EXPEDITION_LAYERS,
      finale: exp ? exp.finale : 'miniboss',
      elites: 1 + order,
      storyBeats: beats,
    });
    this.finaleEnemy = exp ? exp.finaleEnemy : region && region.minibosses.length > 0 ? this.rng.pick(region.minibosses) : '';
    const stage = exp && region ? region.expeditions.indexOf(exp) + 1 : 3;
    this.pool = buildEnemyPool(region, stage);
    for (const m of this.pool.warnings) this.warn(m);

    w.run.expedition = {
      setup,
      name: exp ? exp.name : region ? `Freie Expedition: ${region.name}` : 'Freie Expedition',
      map: this.gen.map,
      roomIndex: 0,
      roomType: 'start',
      time: 0,
      shards: 0,
      keys: 0,
      rewardMul: rewardMultiplier(mods) + (this.diff ? this.diff.lootQuality * 0.2 : 0),
      modifiers: w.modifiers.map((m) => m.def.id),
    };
    w.run.abandon = [false, false];
    w.run.voteResult = null;
    ensureRunInit(w);
    this.done = false;
    this.finaleCleared = false;
    w.emit({ t: 'announce', text: w.run.expedition.name, sub: region ? region.subtitle : undefined, style: 'region' });
    if (region) w.emit({ t: 'music', id: region.music.explore });
    this.enterRoom(0);
  }

  private modifierFits(id: string, active: readonly string[]): boolean {
    const def = DB.modifiers.find(id);
    if (!def) return false;
    for (const a of active) {
      const o = DB.modifiers.find(a);
      if ((def.excludes && def.excludes.includes(a)) || (o && o.excludes && o.excludes.includes(id))) return false;
    }
    return true;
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

  private enterRoom(nodeId: number): void {
    const w = this.w;
    const ex = w.run.expedition!;
    const map = ex.map;
    const node = map.nodes[nodeId];
    const info = this.gen.info[nodeId];
    this.enc.stop();
    const req: RoomRequest = {
      scene: this.setup.regionId,
      region: this.region,
      roomType: node.type,
      seed: info.seed,
      roomId: ex.roomIndex,
      // secret rooms are only ever entered through a secret exit
      exits: Math.max(1, node.next.filter((id) => map.nodes[id].type !== 'secret').length),
      secretExit: node.next.some((id) => map.nodes[id].type === 'secret'),
      expeditionId: this.setup.expeditionId,
      layer: node.layer,
      layers: this.gen.layers.length,
    };
    const logic = ROOM_LOGIC[node.type] ?? ROOM_LOGIC.combat;
    if (info.variant) req.variant = info.variant;
    if (info.theme) req.theme = info.theme;
    if (logic.request) logic.request(this, node, info, req);
    const layout = generateRoom(req);
    const meta = roomMeta(layout);
    for (const m of meta.warnings) if (m.startsWith('unreachable')) this.warn(`room ${ex.roomIndex} (${node.type}): ${m}`);
    this.layer = node.layer;
    this.level = w.enemyLevel = this.baseLevel + Math.floor((node.layer * RUN_LEVEL_STEPS) / this.gen.layers.length);
    loadRoom(w, layout);
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p && p.dead) revivePlayer(w, p, DEAD_REVIVE_HP, -1);
    }
    this.rt = new RoomRt(node, info, meta, meta.variant);
    this.logic = logic;
    for (const m of meta.interactables) {
      const it = spawnInteractable(w, m.def, m.x, m.y, null, m.tag);
      if (!it) {
        this.warn(`interactable "${m.def}" is not registered`);
        continue;
      }
      it.usable = false;
      this.rt.its.set(m.tag, it);
    }
    meta.secretWalls.forEach((def, i) => {
      const tag = `secret_wall${i}`;
      this.rt.secrets.push({ def, open: false, tag });
      const it = this.rt.its.get(tag);
      if (it) {
        it.usable = true;
        it.hidden = !w.run.revealSecrets;
      }
    });
    const chest = this.rt.its.get('secret_chest');
    if (chest) chest.hidden = true;
    for (const g of meta.gates) this.rt.gates.set(g.tag, { cells: g.cells, open: false });
    ex.roomType = node.type;
    w.counters.rooms++;
    w.run.votes[0] = w.run.votes[1] = -1;
    w.run.voteResult = null;
    w.run.shop = null;
    w.run.event = null;
    w.run.challenge = null;
    w.run.boonChoice[0] = w.run.boonChoice[1] = null;
    w.rules.combat = true;
    this.castSeen[0] = this.castSeen[1] = CAST_IDLE;
    this.stage = 'intro';
    this.t = INTRO_TIME;
    w.setPhase('intro');
    w.setWave(0, 0);
    w.setObjective(ROOM_TYPE_NAMES[node.type]);
    w.touchRun();
    w.emit({ t: 'progress', ev: { p: 'room', roomType: node.type, region: this.setup.regionId } });
  }

  /** Loot context of the current room. */
  lootCtx(extra?: Partial<LootCtx>): LootCtx {
    const ex = this.w.run.expedition;
    return { level: this.level, rewardMul: ex ? ex.rewardMul : 1, quality: 0, noHealthOrbs: modSum(this.w, 'mod_no_orbs', 'on', 1) > 0, ...extra };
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
    this.enc.start({
      budget,
      waves: opts?.waves ?? 2,
      elites: opts?.elites ?? 0,
      extraAffixes: modSum(w, 'mod_elite_rate', 'extraAffixes', 0),
      eliteChance: (opts?.eliteChance ?? baseChance) * modProduct(w, 'mod_elite_rate', 'eliteChanceMul'),
      pool: this.pool.entries,
      level: this.level,
      points: this.rt.meta.enemySpawns,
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

  /** Remove the exits (a fight starts). */
  closeDoors(): void {
    const w = this.w;
    for (const e of this.rt.exits) e.active = false;
    this.rt.exits.length = 0;
    const map = w.run.expedition!.map;
    if (map.choices.length > 0) {
      map.choices = [];
      w.touchRun();
    }
    w.run.votes[0] = w.run.votes[1] = -1;
    this.doorT = 0;
  }

  /** Show the exits for the reachable map nodes; phase 'choice'. In the finale room this ends the expedition. */
  openDoors(): void {
    const w = this.w;
    if (this.done) return;
    if (this.isFinale) {
      finishFinale(this);
      return;
    }
    const ex = w.run.expedition!;
    const map = ex.map;
    this.closeDoors();
    const node = this.rt.node;
    const meta = this.rt.meta;
    const choices: number[] = [];
    let k = 0;
    for (const id of node.next) {
      const n = map.nodes[id];
      if (n.hidden || n.type === 'secret') continue;
      const at = meta.exits[k++] ?? meta.exits[0] ?? w.layout.tags.center;
      spawnExit(this, id, at.x, at.y);
      choices.push(id);
    }
    for (const s of this.rt.secrets) {
      if (!s.open || s.def.kind !== 'exit') continue;
      const id = node.next.find((x) => map.nodes[x].type === 'secret');
      if (id === undefined || choices.includes(id)) continue;
      spawnExit(this, id, s.def.inside.x, s.def.inside.y);
      choices.push(id);
    }
    map.choices = choices;
    enableFinds(this);
    this.stage = 'choice';
    w.setPhase('choice');
    w.setObjective('Wählt euren Weg');
    w.touchRun();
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
    if (this.partnerLeft()) return;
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
        if (this.stage === 'choice') this.stepDoors(dt);
        break;
      default:
        break;
    }
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      this.castSeen[i] = p ? p.cast.state : CAST_IDLE;
    }
  }

  /** Room logic without an encounter keeps the stage 'active' until it calls clearRoom / openDoors. */
  private stepDoors(dt: number): void {
    const w = this.w;
    const exits = this.rt.exits;
    let target = -2;
    let any = false;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      let v = -1;
      if (p && p.up) {
        for (let k = 0; k < exits.length; k++) {
          const e = exits[k];
          const dx = p.actor.x - e.x;
          const dy = p.actor.y - e.y;
          if (dx * dx + dy * dy <= DOOR_RADIUS * DOOR_RADIUS) {
            v = k;
            break;
          }
        }
      }
      if (w.run.votes[i] !== v) {
        w.run.votes[i] = v;
        w.touchRun();
      }
      // every connected player who can still walk has to stand in the door
      if (!p || !p.connected || p.dead) continue;
      any = true;
      if (target === -2) target = v;
      else if (target !== v) target = -1;
    }
    if (!any || target < 0) {
      this.doorT = 0;
      return;
    }
    this.doorT += dt;
    if (this.doorT < DOOR_HOLD) return;
    const ex = w.run.expedition!;
    const next = exits[target].n0;
    ex.map.current = next;
    ex.map.visited.push(next);
    ex.map.choices = [];
    ex.roomIndex++;
    if (this.logic.leave) this.logic.leave(this);
    collectRemaining(w);
    this.enterRoom(next);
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
    const w = this.w;
    const table = enemyLootTable(a);
    const rng = w.rng.loot;
    let shards = 0;
    if (a.boss) shards = 60;
    else if (a.miniboss) shards = 35;
    else if (a.elite) shards = rng.int(6, 10);
    else if (rng.next() < 0.14) shards = rng.int(1, 3);
    this.dropLoot(table, a.x, a.y, { shards, items: a.boss ? 2 : a.miniboss ? 1 : 0, minRarity: a.boss ? 'rare' : undefined, boss: a.boss || a.miniboss ? a.enemyDef.id : undefined });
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
    if (cmd.c === 'ready') {
      if (!this.done) return true;
      w.run.ready[player] = cmd.ready;
      w.touchRun();
      if (this.allConnected((i) => w.run.ready[i])) this.toHub();
      return true;
    }
    if (cmd.c === 'abandon') {
      const ab = w.run.abandon ?? (w.run.abandon = [false, false]);
      ab[player] = true;
      w.touchRun();
      this.tryAbandon(ab);
      return true;
    }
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

  private tryAbandon(ab: boolean[]): boolean {
    if (!this.allConnected((i) => ab[i])) return false;
    if (!this.done) this.finish(false);
    this.toHub();
    return true;
  }

  /**
   * A player was taken out of the run: their consent is void (a later partner has to give their own), and what the
   * other one already agreed to no longer waits for it. True = the scene is over.
   */
  private partnerLeft(): boolean {
    const w = this.w;
    const ab = w.run.abandon ?? (w.run.abandon = [false, false]);
    const ready = w.run.ready;
    let left = false;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i] ?? null;
      if (p === this.crew[i]) continue;
      if (this.crew[i]) {
        left = true;
        ab[i] = ready[i] = false;
      }
      this.crew[i] = p;
    }
    if (!left) return false;
    w.touchRun();
    if (this.tryAbandon(ab)) return true;
    if (!this.done || !this.allConnected((i) => ready[i])) return false;
    this.toHub();
    return true;
  }

  private allConnected(test: (i: number) => boolean): boolean {
    let any = false;
    for (let i = 0; i < 2; i++) {
      const p = this.w.players[i];
      if (!p || !p.connected) continue;
      any = true;
      if (!test(i)) return false;
    }
    return any;
  }

  private toHub(): void {
    this.w.emit({ t: 'toHub' });
    this.host.enterHub();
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
