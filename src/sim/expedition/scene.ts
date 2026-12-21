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
import { PickupKind, Slot, Tile, type ExpeditionSetup, type MapNode, type PlayerCommand, type RoomLayout } from '../api';
import { CAST_IDLE } from '../abilities/types';
import { TE, fireTriggersAll } from '../combat/triggers';
import type { Actor, Interactable, PropEnt } from '../core/entities';
import type { World } from '../core/world';
import { START_REVIVE_TOKENS, revivePlayer } from '../coop/revive';
import { convertibleShards, ensureRunInit, rerollBoonChoice } from '../coop/runflags';
import { dropPickup, lootLog, spawnInteractable } from '../interact';
import type { PlayerState } from '../players/player';
import { beginScene, buildSummary, loadRoom, resetPlayersForRun, rewardMultiplier, setModifiers } from '../scenes/common';
import type { Scene, SceneHost } from '../scenes/scene';
import { generateRoom, roomMeta, type MetaSecret, type RoomMeta, type RoomRequest } from '../world/roomgen';
import { Encounter, buildEnemyPool, encounterBudget, type EncounterKind, type EnemyPool } from './encounter';
import { dropLoot, enemyLootTable, grantReward, lootWarnings, type LootCtx } from './loot';
import { FREE_EXPEDITION_LAYERS, generateExpeditionMap, type GeneratedMap, type NodeInfo } from './map';
import { modNumber, modProduct, modSum, onEnemyKilled } from './modifiers';
import { ROOM_LOGIC, readLore, type RoomLogic } from './rooms';
import { pickBoonWithDuo } from './services';
import { StoryRunner, type StoryHost } from './story';
import { consume } from './util';

export const INTRO_TIME = 1.2;
export const CLEAR_DELAY = 0.8;
export const DOOR_RADIUS = 1.7;
export const DOOR_HOLD = 1;
export const DEAD_REVIVE_HP = 0.4;

const REGION_SHORT: Record<string, string> = { fluesterwald: 'fw', aschelande: 'al', versunkenes_reich: 'vr', frostkrone: 'fk', vergessene_wueste: 'vw', abgrund: 'ab', finsternis: 'fi' };
const REGIONAL_MOD = /^mod_(fw|al|vr|fk|vw|ab|fi)_/;

type Stage = 'intro' | 'active' | 'cleared' | 'choice' | 'done';

/** Per-room runtime, replaced on every room change. Room logic keeps its state in the scratch fields. */
export class RoomRt {
  readonly its = new Map<string, Interactable>();
  readonly secrets: { def: MetaSecret; open: boolean; tag: string }[] = [];
  readonly gates = new Map<string, { cells: number[]; open: boolean }>();
  readonly exits: Interactable[] = [];
  /** Called once when the running encounter is defeated. */
  fightDone: ((s: ExpeditionScene) => void) | null = null;
  /** Free scratch for the room logic. */
  readonly n = new Float64Array(12);
  state = 0;
  flag = false;
  /** Entity id of the boss / warden of this room. */
  bossId = 0;
  /** Things that should happen only once per room (keys chosen by the room logic). */
  readonly once = new Set<string>();
  constructor(
    readonly node: MapNode,
    readonly info: NodeInfo,
    readonly meta: RoomMeta,
    readonly variant: string,
  ) {}
}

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
  private readonly castSeen: [number, number] = [CAST_IDLE, CAST_IDLE];
  private finaleCleared = false;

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
      layers: exp ? exp.layers : FREE_EXPEDITION_LAYERS,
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
    };
    const logic = ROOM_LOGIC[node.type] ?? ROOM_LOGIC.combat;
    if (info.variant) req.variant = info.variant;
    if (info.theme) req.theme = info.theme;
    if (logic.request) logic.request(this, node, info, req);
    const layout = generateRoom(req);
    const meta = roomMeta(layout);
    for (const m of meta.warnings) if (m.startsWith('unreachable')) this.warn(`room ${ex.roomIndex} (${node.type}): ${m}`);
    this.layer = node.layer;
    this.level = w.enemyLevel = this.baseLevel + Math.floor(node.layer / 3);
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
      this.finishFinale();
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
      this.spawnExit(id, at.x, at.y);
      choices.push(id);
    }
    for (const s of this.rt.secrets) {
      if (!s.open || s.def.kind !== 'exit') continue;
      const id = node.next.find((x) => map.nodes[x].type === 'secret');
      if (id === undefined || choices.includes(id)) continue;
      this.spawnExit(id, s.def.inside.x, s.def.inside.y);
      choices.push(id);
    }
    map.choices = choices;
    this.enableFinds();
    this.stage = 'choice';
    w.setPhase('choice');
    w.setObjective('Wählt euren Weg');
    w.touchRun();
  }

  /** The finds in the nooks (tags 'nook_*') wake up once the room is quiet. */
  private enableFinds(): void {
    for (const it of this.rt.its.values()) {
      if (!it.tag.startsWith('nook_') || it.on || !it.active) continue;
      it.usable = true;
      it.highlight = it.def.kind !== 'lore';
    }
  }
  private useFind(it: Interactable): void {
    const w = this.w;
    if (it.def.kind === 'lore') {
      readLore(this, it, null);
      return;
    }
    consume(it);
    if (it.def.kind === 'cage') {
      // the freed soul shares its strength: soul energy, a breath of life, a few shards
      w.vfx('burst_soul', it.x, it.y);
      w.emit({ t: 'sfx', id: 'sfx_cage_open', x: it.x, y: it.y });
      w.emit({ t: 'float', text: 'Seele befreit', x: it.x, y: it.y - 1, style: 'synergy' });
      for (let i = 0; i < 3; i++) dropPickup(w, PickupKind.SoulOrb, 0, it.x, it.y);
      dropPickup(w, PickupKind.HealthOrb, 0, it.x, it.y);
      dropPickup(w, PickupKind.Shards, 6 + this.layer, it.x, it.y);
      return;
    }
    w.vfx('chest_open', it.x, it.y);
    w.emit({ t: 'sfx', id: 'sfx_chest_open', x: it.x, y: it.y });
    // small caches: mostly gold and shards, every third one holds equipment
    if (w.rng.loot.next() < 0.33) this.dropLoot('loot_chest', it.x, it.y, { items: 1, shards: 6 });
    else this.dropLoot('loot_prop', it.x, it.y, { shards: 10 + this.layer });
  }

  private spawnExit(nodeId: number, x: number, y: number): void {
    const w = this.w;
    const target = w.run.expedition!.map.nodes[nodeId];
    const last = target.layer === this.gen.layers.length - 1;
    const it = spawnInteractable(w, last ? 'exit_portal' : 'exit_door', x, y, null, `exit:${nodeId}`) ?? spawnInteractable(w, 'exit_door', x, y, null, `exit:${nodeId}`);
    if (!it) {
      // no interactable defs loaded: doors still work by position
      this.warn('interactable "exit_door" is not registered — doors are invisible');
      const stub = w.spawnInteractable();
      stub.def = { id: 'exit_door', kind: 'exit', name: 'Durchgang', prompt: '', visual: 'exit_door', radius: 1.2, range: 0.6 };
      stub.x = x;
      stub.y = y;
      stub.tag = `exit:${nodeId}`;
      stub.usable = false;
      stub.prompt = ROOM_TYPE_NAMES[target.type];
      stub.n0 = nodeId;
      this.rt.exits.push(stub);
      return;
    }
    it.usable = false;
    it.highlight = true;
    it.on = true;
    it.prompt = target.hidden ? 'Verborgener Pfad' : ROOM_TYPE_NAMES[target.type];
    it.n0 = nodeId;
    this.rt.exits.push(it);
  }

  /** Open a gate (cells become floor). */
  openGate(tag: string): void {
    const g = this.rt.gates.get(tag);
    if (!g || g.open) return;
    g.open = true;
    const l = this.w.layout;
    for (const c of g.cells) this.w.setTile(c % l.w, (c / l.w) | 0, Tile.Floor);
    const it = this.rt.its.get(tag);
    if (it) it.on = true;
    this.w.vfx('gate_open', g.cells.length > 0 ? (g.cells[0] % l.w) + 0.5 : 0, g.cells.length > 0 ? ((g.cells[0] / l.w) | 0) + 0.5 : 0);
  }
  /** Close a gate again; returns false (and stays open) while an actor stands in it. */
  closeGate(tag: string): boolean {
    const g = this.rt.gates.get(tag);
    if (!g || !g.open) return true;
    const w = this.w;
    const l = w.layout;
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (!a.alive) continue;
      for (const c of g.cells) {
        const cx = (c % l.w) + 0.5;
        const cy = ((c / l.w) | 0) + 0.5;
        if (Math.abs(a.x - cx) < 0.5 + a.radius && Math.abs(a.y - cy) < 0.5 + a.radius) return false;
      }
    }
    g.open = false;
    for (const c of g.cells) w.setTile(c % l.w, (c / l.w) | 0, Tile.Wall);
    const it = this.rt.its.get(tag);
    if (it) it.on = false;
    return true;
  }

  private openSecret(i: number): void {
    const w = this.w;
    const s = this.rt.secrets[i];
    if (!s || s.open) return;
    s.open = true;
    const l = w.layout;
    for (const c of s.def.cells) w.setTile(c % l.w, (c / l.w) | 0, Tile.Floor);
    const it = this.rt.its.get(s.tag);
    if (it) it.active = false;
    w.vfx('secret_reveal', s.def.x, s.def.y);
    w.emit({ t: 'sfx', id: 'sfx_secret_found', x: s.def.x, y: s.def.y });
    w.emit({ t: 'announce', text: 'Ein verborgener Pfad', style: 'objective' });
    if (s.def.kind === 'alcove') {
      const chest = this.rt.its.get('secret_chest');
      if (chest) {
        chest.hidden = false;
        chest.usable = true;
      }
    } else {
      const map = w.run.expedition!.map;
      for (const id of this.rt.node.next) if (map.nodes[id].hidden) map.nodes[id].hidden = false;
      w.touchRun();
      if (this.stage === 'choice') this.openDoors();
    }
  }

  /** True on the tick a player starts an attack aimed at (x, y) within reach. */
  struckBy(p: PlayerState, x: number, y: number, radius: number): boolean {
    const c = p.cast;
    if (c.state === CAST_IDLE || !c.ab || c.slot === Slot.Dash || this.castSeen[p.index] !== CAST_IDLE) return false;
    const a = p.actor;
    const dx = x - a.x;
    const dy = y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > Math.max(2.6, c.ab.range) + radius) return false;
    if (d < 0.6) return true;
    let diff = Math.atan2(dy, dx) - a.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff) < 1.2;
  }

  private stepSecrets(): void {
    const w = this.w;
    for (let i = 0; i < this.rt.secrets.length; i++) {
      const s = this.rt.secrets[i];
      if (s.open) continue;
      const it = this.rt.its.get(s.tag);
      for (let k = 0; k < 2; k++) {
        const p = w.players[k];
        if (!p || !p.up) continue;
        const dx = p.actor.x - s.def.x;
        const dy = p.actor.y - s.def.y;
        const d2 = dx * dx + dy * dy;
        // noticed from close by; in deep darkness the hidden path gives way as soon as someone follows it to its end
        if (it && it.hidden && d2 < 16) it.hidden = false;
        if ((w.layout.darkness >= 1 && d2 < 2.6 * 2.6) || this.struckBy(p, s.def.x, s.def.y, 1)) {
          this.openSecret(i);
          break;
        }
      }
    }
  }

  // ── tick ───────────────────────────────────────────────────────────────────
  step(dt: number): void {
    const w = this.w;
    const ex = w.run.expedition;
    if (!ex || this.done) return;
    ex.time += dt;
    this.story.step(dt);
    if (this.story.active) return;
    if (this.rt.secrets.length > 0) this.stepSecrets();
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
    this.enterRoom(next);
  }

  // ── finale / results ───────────────────────────────────────────────────────
  private finishFinale(): void {
    if (this.finaleCleared) return;
    this.finaleCleared = true;
    const exp = this.expedition;
    const items: { k: 'cutscene' | 'dialog'; id: string }[] = [];
    if (exp && !this.flags.has(exp.completeFlag)) {
      if (exp.outroCutscene) items.push({ k: 'cutscene', id: exp.outroCutscene });
    }
    this.stage = 'done';
    this.story.play(items, () => {
      // decision dependent ending: the first variant whose flag is set (flags may have been set by the outro)
      const variant = exp && exp.outroVariants ? exp.outroVariants.find((v) => this.flags.has(v.flag)) : undefined;
      if (variant) this.story.play([{ k: 'cutscene', id: variant.cutscene }], () => this.finish(true));
      else this.finish(true);
    });
  }

  finish(success: boolean): void {
    const w = this.w;
    const ex = w.run.expedition;
    if (this.done || !ex) return;
    this.done = true;
    this.stage = 'done';
    this.story.reset();
    this.enc.stop();
    this.closeDoors();
    const exp = this.expedition;
    if (success) {
      if (exp) this.setFlag(exp.completeFlag);
      const boss = w.counters.bossKilled;
      if (boss && exp && exp.finale === 'boss') {
        this.setFlag(`${boss}_dead`);
        if (this.region) this.setFlag(`seal_${this.region.order}_restored`);
      }
    }
    w.counters.xp = Math.round(w.counters.xp * ex.rewardMul * (success ? 1 : 0.5));
    w.counters.soulShards = Math.round(convertibleShards(w) * (success ? 1 : 0.5));
    const summary = buildSummary(w, this.setup, success, ex.time);
    summary.loot = lootLog(w).slice();
    summary.quests = this.newFlags.slice();
    summary.newLore = this.newLore.slice();
    w.rules.combat = false;
    w.rules.loadoutChange = true;
    w.run.ready[0] = w.run.ready[1] = false;
    w.run.shop = null;
    w.run.event = null;
    w.run.challenge = null;
    w.run.boonChoice[0] = w.run.boonChoice[1] = null;
    for (const id of lootWarnings) this.warn(`loot table "${id}" is not registered — built-in default used`);
    w.setSummary(summary);
    w.setPhase(success ? 'results' : 'failed');
    w.setObjective(success ? 'Expedition abgeschlossen' : 'Expedition gescheitert');
    let downs = 0;
    for (const p of summary.players) downs += p.downs;
    w.emit({ t: 'grant', gid: w.nextGrantId(), player: -1, xp: summary.xp, soulShards: summary.soulShards, source: 'run_end' });
    w.emit({
      t: 'progress',
      ev: { p: 'expedition', region: this.setup.regionId, expedition: this.setup.expeditionId, difficulty: this.diff ? this.diff.order : 0, modifiers: ex.modifiers.length, downs, minutes: ex.time / 60, success, ngPlus: this.setup.ngPlus },
    });
    w.emit({ t: 'announce', text: success ? 'Expedition abgeschlossen' : 'Gescheitert', style: success ? 'success' : 'warning' });
    w.emit({ t: 'music', id: success ? 'music_victory' : 'music_defeat' });
    w.emit({ t: 'runEnd', summary });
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
      this.openSecret(Number(it.tag.slice(11)) || 0);
      return;
    }
    if (it.tag === 'secret_chest') {
      it.usable = false;
      it.on = true;
      this.dropLoot('loot_secret', it.x, it.y, { items: 1, shards: 20 });
      return;
    }
    if (it.tag.startsWith('nook_')) {
      this.useFind(it);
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
      if (this.allConnected((i) => ab[i])) {
        if (!this.done) this.finish(false);
        this.toHub();
      }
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
