/**
 * World: entity storage (pooled), id allocation (1..65535), spatial hash, sim time, per-system Rng forks,
 * the event queue, the shared RunState and co-op state. Systems are free functions operating on a World.
 */
import { DB } from '../../data/registry';
import type { SceneId } from '../../shared/ids';
import { Rng } from '../../shared/rng';
import {
  EntKind,
  Tile,
  type CampaignView,
  type EntKindId,
  type LootService,
  type RoomLayout,
  type RunState,
  type RunSummary,
  type SimEvent,
  type TelegraphShape,
} from '../api';
import { tileAt, tileBlocksShot, type PropRadiusFn } from '../movement';
import { Actor, AiState, Delayed, Interactable, Pickup, Projectile, PropEnt, TEAM_ENEMY, TEAM_PLAYER, Zone, type DelayedFn } from './entities';
import { stepKnockback } from './collision';
import { FeelState } from './feel';
import { keepRoomState } from './room_state';
import { SpatialHash } from './spatial';
import { S } from './stats';
import { Nav } from './nav';
import { propHpMul } from '../enemies/scaling';
import type { DamageWatcher } from '../combat/hitHooks';
import type { PlayerState } from '../players/player';
import type { Scene } from '../scenes/scene';
import type { HazardRuntime } from '../world/hazards';
import type { ModifierScript } from '../enemies/modifiers';
import type { ExpeditionModifierDef } from '../../data/types';

export const MAX_ENTITY_ID = 65535;
export const SOUL_ENERGY_MAX = 100;
/** `soul_overflow_to_ult`: share of the soul energy overflow that becomes ultimate charge. */
export const SOUL_OVERFLOW_RATIO = 0.5;
/** Cosmetic events are dropped while the undrained queue is longer than this. */
const EVENT_SOFT_CAP = 4096;

export interface SimRules {
  /** 'coop': downed / revive / failure rules (GAME_DESIGN §3). 'auto': players get up again after a moment (hub, training). */
  downed: 'coop' | 'auto';
  /** Enemy brains run. */
  aiEnabled: boolean;
  /** Players may use abilities. */
  combat: boolean;
  /** Players take no damage (training god mode). */
  godmode: boolean;
  /** Loadouts may be changed right now. */
  loadoutChange: boolean;
}

export interface RunCounters {
  kills: number;
  elites: number;
  synergies: number;
  rooms: number;
  gold: number;
  xp: number;
  soulShards: number;
  materials: Record<string, number>;
  bossKilled: string | null;
}

export function createRunState(): RunState {
  return {
    rev: 1,
    scene: 'hub',
    phase: 'idle',
    paused: false,
    pauseReason: '',
    expedition: null,
    objective: '',
    wave: 0,
    waves: 0,
    enemiesLeft: 0,
    soulEnergy: 0,
    soulEnergyMax: SOUL_ENERGY_MAX,
    boss: null,
    votes: [-1, -1],
    ready: [false, false],
    dialog: null,
    cutscene: null,
    event: null,
    shop: null,
    boonChoice: [null, null],
    challenge: null,
    summary: null,
    players: [null, null],
    training: null,
  };
}

export function emptyLayout(scene: SceneId = 'hub'): RoomLayout {
  const w = 8;
  const h = 8;
  const tiles = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const y = (i / w) | 0;
    tiles[i] = x === 0 || y === 0 || x === w - 1 || y === h - 1 ? Tile.Wall : Tile.Floor;
  }
  return {
    roomId: 0,
    scene,
    roomType: 'start',
    theme: 'empty',
    seed: 0,
    w,
    h,
    tiles,
    props: [],
    hazards: [],
    lights: [],
    spawns: [
      { x: 3.5, y: 4 },
      { x: 4.5, y: 4 },
    ],
    weather: 'none',
    darkness: 0,
    tags: { center: { x: 4, y: 4 } },
  };
}

export class World {
  readonly seed: number;
  /** Independent random streams per system so that e.g. AI changes do not shift loot rolls. */
  readonly rng: { combat: Rng; ai: Rng; spawn: Rng; loot: Rng; world: Rng; misc: Rng };
  tick = 0;
  /** Seconds since the current scene started. */
  time = 0;
  layout: RoomLayout = emptyLayout();
  scene!: Scene;
  loot: LootService;
  campaign: CampaignView;
  /** See GameSimOptions.hubStory. */
  hubStory = false;

  readonly actors: Actor[] = [];
  readonly projectiles: Projectile[] = [];
  readonly zones: Zone[] = [];
  readonly pickups: Pickup[] = [];
  readonly interactables: Interactable[] = [];
  readonly props: PropEnt[] = [];
  readonly delayed: Delayed[] = [];
  hazards: HazardRuntime[] = [];
  readonly hash = new SpatialHash();
  readonly nav = new Nav();
  readonly players: (PlayerState | null)[] = [null, null];
  readonly events: SimEvent[] = [];
  readonly run: RunState = createRunState();
  readonly rules: SimRules = { downed: 'auto', aiEnabled: true, combat: true, godmode: false, loadoutChange: true };
  /** Hits of the running tick, turned into presentation events by combat/impact.flushFeel. */
  readonly feel = new FeelState();
  readonly counters: RunCounters = { kills: 0, elites: 0, synergies: 0, rooms: 0, gold: 0, xp: 0, soulShards: 0, materials: {}, bossKilled: null };
  /** Active expedition modifiers (defs + optional scripts). */
  modifiers: { def: ExpeditionModifierDef; script: ModifierScript | null }[] = [];
  /** Difficulty context for enemy scaling. */
  difficultyId = 'wanderer';
  enemyLevel = 1;
  ngPlus = false;

  soulEnergy = 0;
  /** Co-op runtime: synergy cooldowns (index = DB.synergies index), recent casts ring, zone-zone check timer. */
  readonly coop = {
    synReady: [] as number[],
    casts: [0, 1, 2, 3, 4, 5, 6, 7].map(() => ({ player: -1, time: -100, x: 0, y: 0, tags: null as readonly string[] | null })),
    castIdx: 0,
    zoneT: 0,
  };
  /** Current maximum of the shared soul energy (100 + 25 per `soul_energy_max_+25`; see coop/teamflags). */
  soulEnergyMax = SOUL_ENERGY_MAX;
  reviveTokens = 0;
  /** Solo self-rescues ("Letzter Funke") this run allows: 1 + portal levels + `revive_token_+1` counts. */
  soloSparks = 1;
  /** Solo self-rescues used this run. */
  lastSparksUsed = 0;
  /** Run shards granted at the start by `start_shards_+25` — excluded from the end-of-run conversion. */
  startShards = 0;
  /** True once coop/runflags.initRunState ran for the current expedition (GameSim.startExpedition resets it). */
  runInit = false;
  /** Sim time from which the shared life pledge (`coop_life_pledge`) is ready again. */
  pledgeReadyAt = 0;
  /** Per-room state, reset by setLayout. */
  /** `ownGround`: a region hazard has taken over the effects of Tile.Lava / Tile.Cracked in this room (world/tiles.ts skips them). */
  readonly room = { eliteRefillUsed: false, ownGround: false };
  /**
   * Team flags cached by coop/teamflags.syncTeamState (hot-path readers must not do map lookups per hit):
   * `coop_sync_kill`, `coop_tether` (+ range / root), resonance window bonus in seconds.
   */
  readonly team = { syncKill: false, tether: false, tetherRange: 0, tetherRoot: false, resonanceBonus: 0, tetherT: 0 };
  /** Entity ids of destroyed destructible props (for movement collision). */
  readonly deadProps = new Set<number>();
  /** Enemy-team actors that count for "enemies left". */
  enemiesAlive = 0;
  /** Incremented on room change so cached per-room data can be invalidated. */
  roomSerial = 0;
  /** Observer for every damage instance (training hall dps meter, tools). Set by scenes; cleared on leave. */
  damageHook: ((src: Actor | null, tgt: Actor, amount: number, hf: number) => void) | null = null;

  private readonly actorById: (Actor | null)[] = new Array(MAX_ENTITY_ID + 1).fill(null);
  private readonly idUsed = new Uint8Array(MAX_ENTITY_ID + 1);
  private nextId = 1;
  private nextTelegraph = 1;
  private nextGrant = 1;
  private readonly actorPool: Actor[] = [];
  private readonly projPool: Projectile[] = [];
  private readonly zonePool: Zone[] = [];
  private readonly pickupPool: Pickup[] = [];
  private readonly interPool: Interactable[] = [];
  private readonly propPool: PropEnt[] = [];
  private readonly delayedPool: Delayed[] = [];
  /** Cells blocked for shots (walls + tall props). */
  private shotGrid = new Uint8Array(0);
  private readonly propRadiusCache = new Map<string, number>();
  readonly propRadius: PropRadiusFn = (id: string): number => {
    let r = this.propRadiusCache.get(id);
    if (r === undefined) {
      r = DB.props.find(id)?.radius ?? 0;
      this.propRadiusCache.set(id, r);
    }
    return r;
  };

  constructor(seed: number, loot: LootService, campaign: CampaignView) {
    this.seed = seed >>> 0;
    const root = new Rng(this.seed);
    this.rng = { combat: root.fork(1), ai: root.fork(2), spawn: root.fork(3), loot: root.fork(4), world: root.fork(5), misc: root.fork(6) };
    this.loot = loot;
    this.campaign = campaign;
  }

  // ── events ────────────────────────────────────────────────────────────────
  emit(ev: SimEvent): void {
    if (ev.t === 'shake') this.feel.shakeTick = this.tick;
    else if (ev.t === 'grant') this.countGold(ev.player, (ev.gold ?? 0) + (ev.reward?.gold ?? 0));
    else if (ev.t === 'hazard' || ev.t === 'env') keepRoomState(this.layout, ev);
    this.events.push(ev);
  }
  /** Follow the gold of the profiles, with their rule: never into debt (meta/progression `applyGrant`). */
  private countGold(player: number, gold: number): void {
    if (gold === 0) return;
    for (let i = 0; i < 2; i++) {
      const p = this.players[i];
      if (p && p.gold >= 0 && (player === -1 || player === i)) p.gold = Math.max(0, p.gold + gold);
    }
  }
  /** True when cosmetic high-volume events should be skipped (nobody drains the queue). */
  get eventsSaturated(): boolean {
    return this.events.length > EVENT_SOFT_CAP;
  }
  /** `scale` = radius in metres (or a factor), `dur` = seconds a lasting picture stands. */
  vfx(fx: string, x: number, y: number, dir?: number, scale?: number, ent?: number, dur?: number): void {
    if (this.events.length > EVENT_SOFT_CAP) return;
    this.events.push(dur === undefined ? { t: 'vfx', fx, x, y, dir, scale, ent } : { t: 'vfx', fx, x, y, dir, scale, ent, dur });
  }
  telegraph(shape: TelegraphShape, x: number, y: number, dir: number, dur: number, hostile: boolean, follow?: number, style?: 'danger' | 'boss' | 'heal' | 'soul' | 'hazard'): number {
    const id = this.nextTelegraph++;
    if (this.nextTelegraph > 0x3fffffff) this.nextTelegraph = 1;
    this.events.push({ t: 'telegraph', id, shape, x, y, dir, dur, hostile, follow, style });
    return id;
  }
  telegraphEnd(id: number): void {
    if (id > 0) this.events.push({ t: 'telegraphEnd', id });
  }
  nextGrantId(): number {
    return this.nextGrant++;
  }

  // ── run state ─────────────────────────────────────────────────────────────
  touchRun(): void {
    this.run.rev++;
  }
  setPhase(phase: RunState['phase']): void {
    if (this.run.phase !== phase) {
      this.run.phase = phase;
      this.run.rev++;
    }
  }
  setObjective(text: string): void {
    if (this.run.objective !== text) {
      this.run.objective = text;
      this.run.rev++;
    }
  }
  setWave(wave: number, waves: number): void {
    if (this.run.wave !== wave || this.run.waves !== waves) {
      this.run.wave = wave;
      this.run.waves = waves;
      this.run.rev++;
      this.emit({ t: 'wave', wave, waves });
    }
  }
  setSummary(summary: RunSummary | null): void {
    this.run.summary = summary;
    this.run.rev++;
  }
  /**
   * Solo self-rescue already used this run (legacy boolean view of `lastSparksUsed`; assigning false resets the
   * counter — scenes/common.beginScene does that at every scene start).
   */
  get lastSparkUsed(): boolean {
    return this.lastSparksUsed > 0;
  }
  set lastSparkUsed(v: boolean) {
    if (!v) this.lastSparksUsed = 0;
    else if (this.lastSparksUsed < 1) this.lastSparksUsed = 1;
  }
  /**
   * Change the shared soul energy by a raw amount (costs, refunds): clamped to [0, soulEnergyMax].
   * A positive overflow is converted into ultimate charge for players with `soul_overflow_to_ult` (50 %).
   */
  addSoulEnergy(amount: number): void {
    if (amount === 0) return;
    let v = this.soulEnergy + amount;
    const max = this.soulEnergyMax;
    if (v < 0) v = 0;
    else if (v > max) {
      const over = v - max;
      v = max;
      for (let i = 0; i < 2; i++) {
        const p = this.players[i];
        if (!p || !p.up || !p.build.hasFlag('soul_overflow_to_ult')) continue;
        p.ultCharge += over * SOUL_OVERFLOW_RATIO;
        if (p.ultCharge > 100) p.ultCharge = 100;
      }
    }
    this.soulEnergy = v;
  }
  /**
   * Soul energy *gain* (kills, synergies, proximity, orbs, `soulEnergy` effects): scaled by the team's soulGain —
   * the higher `soulGain` stat of the present players applies (it does not add up in co-op).
   */
  gainSoulEnergy(amount: number): void {
    if (!(amount > 0)) {
      this.addSoulEnergy(amount);
      return;
    }
    let m = 0;
    for (let i = 0; i < 2; i++) {
      const p = this.players[i];
      if (!p) continue;
      const g = p.actor.stats[S_SOUL_GAIN];
      if (g > m) m = g;
    }
    this.addSoulEnergy(amount * (1 + m));
  }
  playerCount(): number {
    return (this.players[0] ? 1 : 0) + (this.players[1] ? 1 : 0);
  }
  partnerOf(index: number): PlayerState | null {
    return this.players[index === 0 ? 1 : 0];
  }

  // ── ids ───────────────────────────────────────────────────────────────────
  allocId(): number {
    for (let tries = 0; tries < MAX_ENTITY_ID; tries++) {
      const id = this.nextId;
      this.nextId = id >= MAX_ENTITY_ID ? 1 : id + 1;
      if (!this.idUsed[id]) {
        this.idUsed[id] = 1;
        return id;
      }
    }
    throw new Error('[sim] entity ids exhausted');
  }
  private freeId(id: number): void {
    this.idUsed[id] = 0;
    this.actorById[id] = null;
  }

  // ── actors ────────────────────────────────────────────────────────────────
  spawnActor(kind: EntKindId, team: number): Actor {
    const a = this.actorPool.pop() ?? new Actor();
    a.reset();
    a.id = this.allocId();
    a.kind = kind;
    a.team = team;
    a.active = true;
    a.alive = true;
    a.targetable = true;
    if (kind === EntKind.Enemy && !a.ai) a.ai = new AiState();
    this.actorById[a.id] = a;
    this.actors.push(a);
    return a;
  }
  /** Active actor by id (dead-but-not-yet-removed actors included), or null. */
  getActor(id: number): Actor | null {
    return id > 0 && id <= MAX_ENTITY_ID ? this.actorById[id] : null;
  }
  /** Alive actor by id, or null. */
  getAlive(id: number): Actor | null {
    const a = id > 0 && id <= MAX_ENTITY_ID ? this.actorById[id] : null;
    return a && a.alive ? a : null;
  }
  private releaseActorAt(i: number): void {
    const a = this.actors[i];
    const last = this.actors.pop() as Actor;
    if (last !== a) this.actors[i] = last;
    this.freeId(a.id);
    a.active = false;
    a.alive = false;
    a.player = null;
    this.actorPool.push(a);
  }
  /** Remove an actor immediately (no death handling). */
  despawnActor(a: Actor): void {
    const i = this.actors.indexOf(a);
    if (i >= 0) this.releaseActorAt(i);
  }
  /** Advance removal timers of dead actors and release expired ones (players are never released here). */
  sweepActors(dt: number): void {
    let alive = 0;
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i];
      if (a.alive) {
        if (a.team === TEAM_ENEMY && !a.passive) alive++;
        continue;
      }
      if (a.kind === EntKind.Player) continue;
      if (a.kx !== 0 || a.ky !== 0) stepKnockback(this, a, dt); // the corpse is thrown in hit direction
      a.removeT -= dt;
      if (a.removeT <= 0) this.releaseActorAt(i);
    }
    if (alive !== this.enemiesAlive) {
      this.enemiesAlive = alive;
      if (this.run.enemiesLeft !== alive) {
        this.run.enemiesLeft = alive;
        this.run.rev++;
      }
    }
  }

  // ── projectiles / zones / pickups / interactables / props / timers ───────
  spawnProjectile(): Projectile {
    const p = this.projPool.pop() ?? new Projectile();
    p.reset();
    p.id = this.allocId();
    p.active = true;
    this.projectiles.push(p);
    return p;
  }
  spawnZone(): Zone {
    const z = this.zonePool.pop() ?? new Zone();
    z.reset();
    z.id = this.allocId();
    z.active = true;
    this.zones.push(z);
    return z;
  }
  spawnPickup(): Pickup {
    const p = this.pickupPool.pop() ?? new Pickup();
    p.reset();
    p.id = this.allocId();
    p.active = true;
    this.pickups.push(p);
    return p;
  }
  spawnInteractable(): Interactable {
    const it = this.interPool.pop() ?? new Interactable();
    it.reset();
    it.id = this.allocId();
    it.active = true;
    this.interactables.push(it);
    return it;
  }
  spawnProp(): PropEnt {
    const p = this.propPool.pop() ?? new PropEnt();
    p.reset();
    p.id = this.allocId();
    p.active = true;
    this.props.push(p);
    return p;
  }
  /** Scripts that currently watch damage instances (combat/hitHooks.DamageWatcher). Emptied on room changes. */
  readonly damageWatchers: DamageWatcher[] = [];
  schedule(delay: number, fn: DelayedFn): Delayed {
    const d = this.delayedPool.pop() ?? new Delayed();
    d.reset();
    d.t = delay;
    d.fn = fn;
    this.delayed.push(d);
    return d;
  }
  /** Compact the non-actor entity lists (entities flagged inactive during the tick). */
  sweepEntities(): void {
    sweep(this.projectiles, this.projPool, this.idUsed);
    sweep(this.zones, this.zonePool, this.idUsed);
    sweep(this.pickups, this.pickupPool, this.idUsed);
    sweep(this.interactables, this.interPool, this.idUsed);
    sweep(this.props, this.propPool, this.idUsed);
  }
  stepDelayed(dt: number): void {
    const list = this.delayed;
    // iterate by index: callbacks may schedule new timers (appended, handled next tick at the earliest)
    const n = list.length;
    for (let i = 0; i < n; i++) {
      const d = list[i];
      if (!d.fn) continue;
      d.t -= dt;
      if (d.t <= 0) {
        const fn = d.fn;
        d.fn = null;
        fn(this, d);
      }
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      if (d.fn) continue;
      const last = list.pop() as Delayed;
      if (last !== d) list[i] = last;
      this.delayedPool.push(d);
    }
  }

  // ── rooms ─────────────────────────────────────────────────────────────────
  /** Remove every entity except player actors. */
  clearEntities(): void {
    for (let i = this.actors.length - 1; i >= 0; i--) {
      if (this.actors[i].kind !== EntKind.Player) this.releaseActorAt(i);
    }
    for (const p of this.projectiles) p.active = false;
    for (const z of this.zones) z.active = false;
    for (const p of this.pickups) p.active = false;
    for (const it of this.interactables) it.active = false;
    for (const p of this.props) p.active = false;
    this.sweepEntities();
    for (const d of this.delayed) {
      d.fn = null;
      this.delayedPool.push(d);
    }
    this.delayed.length = 0;
    this.damageWatchers.length = 0;
    this.hazards.length = 0;
    this.deadProps.clear();
    this.enemiesAlive = 0;
  }
  /**
   * Install a new room layout: clears all non-player entities, creates destructible prop entities,
   * rebuilds collision helpers and announces the room. Players are moved to the spawn points.
   */
  setLayout(layout: RoomLayout): void {
    this.clearEntities();
    this.layout = layout;
    this.roomSerial++;
    this.room.eliteRefillUsed = false;
    this.room.ownGround = false;
    for (let i = 0; i < 2; i++) {
      const pl = this.players[i];
      if (!pl) continue;
      // once-per-room talents (cheat_death_per_room, coop_last_stand)
      pl.cheatDeathUsed = false;
      pl.lastStandUsed = false;
      pl.slip = 0;
      pl.dashDistMul = 1;
    }
    this.hash.resize(layout.w, layout.h);
    this.rebuildShotGrid();
    for (let i = 0; i < layout.props.length; i++) {
      const inst = layout.props[i];
      const def = DB.props.find(inst.def);
      if (!def || !def.destructible) {
        inst.ent = 0;
        continue;
      }
      const p = this.spawnProp();
      p.def = def;
      p.defIndex = DB.props.index(def.id);
      p.x = inst.x;
      p.y = inst.y;
      p.radius = Math.max(0.3, def.radius * inst.scale);
      p.hp = p.maxHp = Math.max(1, Math.round(def.destructible.hp * propHpMul(def, this.enemyLevel)));
      p.propIndex = i;
      p.facing = inst.rot;
      inst.ent = p.id;
    }
    for (let i = 0; i < 2; i++) {
      const pl = this.players[i];
      if (!pl) continue;
      const sp = layout.spawns[i] ?? layout.spawns[0] ?? { x: layout.w / 2, y: layout.h / 2 };
      const a = pl.actor;
      a.x = sp.x;
      a.y = sp.y;
      a.vx = a.vy = a.kx = a.ky = 0;
    }
    if (this.run.scene !== layout.scene) {
      this.run.scene = layout.scene;
      this.run.rev++;
    }
    this.emit({ t: 'room', roomId: layout.roomId, roomType: layout.roomType });
  }
  /** Recompute the shot blocker grid (call after changing wall tiles at runtime). */
  rebuildShotGrid(): void {
    const l = this.layout;
    const n = l.w * l.h;
    if (this.shotGrid.length < n) this.shotGrid = new Uint8Array(n);
    const g = this.shotGrid;
    for (let i = 0; i < n; i++) g[i] = tileBlocksShot(l.tiles[i]) ? 1 : 0;
    for (let i = 0; i < l.props.length; i++) {
      const inst = l.props[i];
      const def = DB.props.find(inst.def);
      if (!def || !def.tall || def.radius <= 0 || def.destructible) continue;
      const r = def.radius * inst.scale;
      const x0 = Math.max(0, Math.floor(inst.x - r));
      const x1 = Math.min(l.w - 1, Math.floor(inst.x + r));
      const y0 = Math.max(0, Math.floor(inst.y - r));
      const y1 = Math.min(l.h - 1, Math.floor(inst.y + r));
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          const dx = cx + 0.5 - inst.x;
          const dy = cy + 0.5 - inst.y;
          if (dx * dx + dy * dy <= (r + 0.2) * (r + 0.2)) g[cy * l.w + cx] = 1;
        }
      }
    }
  }
  /** True if a shot at (x, y) is blocked by a wall, the room border or a tall prop. */
  shotBlocked(x: number, y: number): boolean {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const l = this.layout;
    if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) return true;
    return this.shotGrid[cy * l.w + cx] === 1;
  }
  /** Change a tile at runtime (collapsing floors, shifting walls); announces it to clients. */
  setTile(cx: number, cy: number, tile: number): void {
    const l = this.layout;
    if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) return;
    const index = cy * l.w + cx;
    if (l.tiles[index] === tile) return;
    l.tiles[index] = tile;
    this.shotGrid[index] = tileBlocksShot(tile) ? 1 : 0;
    this.roomSerial++;
    this.emit({ t: 'tile', index, tile });
  }
  tile(x: number, y: number): number {
    return tileAt(this.layout, x, y);
  }

  // ── queries ───────────────────────────────────────────────────────────────
  /** Targetable actors of `team` overlapping the circle. Returns count; `out` is overwritten. */
  queryTargets(x: number, y: number, r: number, team: number, out: Actor[]): number {
    const n = this.hash.query(x, y, r, team, out);
    let k = 0;
    for (let i = 0; i < n; i++) {
      const a = out[i];
      if (a.targetable) out[k++] = a;
    }
    out.length = k;
    return k;
  }
  /** Nearest targetable actor of `team` within `r` (centre distance), optionally excluding one id. */
  nearestTarget(x: number, y: number, r: number, team: number, exceptId = 0): Actor | null {
    const n = this.hash.query(x, y, r, team, scratchNearest);
    let best: Actor | null = null;
    let bd = Infinity;
    for (let i = 0; i < n; i++) {
      const a = scratchNearest[i];
      if (!a.targetable || a.id === exceptId) continue;
      const dx = a.x - x;
      const dy = a.y - y;
      const d = dx * dx + dy * dy;
      if (d < bd || (d === bd && best !== null && a.id < best.id)) {
        bd = d;
        best = a;
      }
    }
    return best;
  }
  playerActor(index: number): Actor | null {
    const p = this.players[index];
    return p ? p.actor : null;
  }
  /** The opposing team of `team`. */
  static enemyTeam(team: number): number {
    return team === TEAM_PLAYER ? TEAM_ENEMY : TEAM_PLAYER;
  }
}

const scratchNearest: Actor[] = [];
const S_SOUL_GAIN = S.soulGain;

function sweep<T extends { active: boolean; id: number }>(list: T[], pool: T[], idUsed: Uint8Array): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    if (e.active) continue;
    const last = list.pop() as T;
    if (last !== e) list[i] = last;
    idUsed[e.id] = 0;
    pool.push(e);
  }
}
