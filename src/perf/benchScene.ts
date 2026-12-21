/**
 * Deterministic synthetic test scene for the benchmark: a FrameView generator plus scripted SimEvents on a
 * synthetic RoomLayout. Presentation load only — there are no game rules in here.
 *
 * Determinism: every position, animation state and event is a pure function of (seed, content, actor count,
 * burst rate, scene time). Motion is parametrised by time, not integrated, so the load on screen at scene time t
 * is the same on a 30 fps and a 120 fps device. Only `isNew` / `removed` and the event list depend on how the
 * time line is cut into steps (the same dt sequence always produces identical frames and events).
 *
 * Content is addressed through numeric registry indices handed in as a BenchContent (see ./benchContent.ts for
 * the default derived from the registry), so this file contains no content ids.
 */
import { ANIM_IDS } from '../data/types';
import type { AnimId } from '../data/types';
import type { DamageType, SceneId } from '../shared/ids';
import { Rng } from '../shared/rng';
import { EntFlag, EntKind, Tile, createSnapEntity } from '../sim/api';
import type { RoomLayout, SimEvent, TelegraphShape } from '../sim/api';
import type { FrameView, ViewEntity } from '../render/api';

export interface BenchContent {
  /** Registry indices (SnapEntity.def) to draw from, per entity kind. Empty lists disable that kind. */
  classDefs: number[];
  enemyDefs: number[];
  projectileDefs: number[];
  zoneDefs: number[];
  /** Scene / theme of the synthetic room (selects environment kit and light profile). */
  scene: SceneId;
  theme: string;
  /** PropDef ids scattered around the arena (unknown ids fall back to generic shapes in the renderer). */
  props: string[];
}

export const BENCH_SEED = 0xec11;
export const BENCH_MAX_ACTORS = 96;
/** Room size in cells (1 m each) and the centre of the fight. */
export const BENCH_ROOM = { w: 40, h: 26, cx: 20, cy: 13 } as const;

const MAX_SHOTS = 48;
const MAX_ZONES = 8;
const SHOT_ID_BASE = 1000;
const ZONE_ID_BASE = 4000;
const ID_CYCLE = 32;
const TELEGRAPH_ID_BASE = 20000;
const MAX_BURST_PER_STEP = 32;
const WINDUP = 0.35;
const ATTACK_DUR = 0.7;
const TWO_PI = Math.PI * 2;

const A = (id: AnimId): number => Math.max(0, ANIM_IDS.indexOf(id));
const ANIM_IDLE = A('idle');
const ATTACK_ANIMS = [A('attack1'), A('attack2'), A('cast1'), A('shoot'), A('attack_heavy'), A('attack3')];

const ELEMENTS: DamageType[] = ['physical', 'fire', 'frost', 'lightning', 'poison', 'shadow', 'holy', 'arcane'];
const BURST_ARCHETYPES = ['explosion', 'nova', 'pillar', 'burst', 'slash', 'chain', 'shatter', 'ground_crack'];
/** Precomputed vfx ids so stepping never concatenates strings. */
const HIT_FX: string[] = ELEMENTS.map((e) => 'hit_' + e);
const BURST_FX: string[][] = BURST_ARCHETYPES.map((a) => ELEMENTS.map((e) => a + '_' + e));
const TELEGRAPH_SHAPES: TelegraphShape[] = [
  { k: 'circle', r: 1.6 },
  { k: 'cone', r: 3.2, half: 0.6 },
  { k: 'rect', len: 5, width: 1.2 },
  { k: 'ring', r: 2.6, inner: 1.3 },
  { k: 'circle', r: 2.4 },
];

/** Stateless integer hash → [0, 1). */
export function hash01(a: number, b: number, seed: number): number {
  let h = (seed ^ Math.imul(a + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export function createViewEntity(): ViewEntity {
  const e = createSnapEntity() as ViewEntity;
  e.animTime = 0;
  e.vx = 0;
  e.vy = 0;
  e.isNew = false;
  return e;
}

export function createFrameView(): FrameView {
  return { time: 0, roomId: 0, count: 0, ents: [], localEnt: 0, partnerEnt: 0, removed: [], soulEnergy: 0, bossHp: -1 };
}

/** Synthetic arena: open floor, ragged rock border, a path, a pond and a pit, props in a ring around the fight. */
export function createBenchLayout(content: BenchContent, seed = BENCH_SEED): RoomLayout {
  const { w, h, cx, cy } = BENCH_ROOM;
  const rng = new Rng(seed);
  const tiles = new Uint8Array(w * h).fill(Tile.Floor);
  const set = (x: number, y: number, t: number): void => {
    if (x >= 0 && y >= 0 && x < w && y < h) tiles[y * w + x] = t;
  };
  for (let x = 0; x < w; x++) {
    set(x, 0, Tile.Wall);
    set(x, h - 1, Tile.Wall);
    if (rng.chance(0.5)) set(x, 1, Tile.Wall);
    if (rng.chance(0.3)) set(x, h - 2, Tile.Wall);
  }
  for (let y = 0; y < h; y++) {
    set(0, y, Tile.Wall);
    set(w - 1, y, Tile.Wall);
    if (rng.chance(0.4)) set(1, y, Tile.Wall);
    if (rng.chance(0.4)) set(w - 2, y, Tile.Wall);
  }
  for (let x = 2; x < w - 2; x++) {
    const y = Math.round(cy + Math.sin(x * 0.3) * 1.5);
    set(x, y, Tile.FloorAlt);
    set(x, y + 1, Tile.FloorAlt);
  }
  for (let y = 3; y <= 7; y++) for (let x = 30; x <= 36; x++) if (Math.hypot((x - 33) / 3.4, (y - 5) / 2.3) < 1) set(x, y, Tile.Water);
  for (let y = 19; y <= 21; y++) for (let x = 4; x <= 7; x++) set(x, y, Tile.Pit);

  const props: RoomLayout['props'] = [];
  if (content.props.length > 0) {
    for (let i = 0; i < 72; i++) {
      // a ring outside the fight ellipse so nothing tall hides the actors
      const ang = rng.range(0, TWO_PI);
      const rad = rng.range(1.05, 1.75);
      const x = cx + Math.cos(ang) * 10.5 * rad;
      const y = cy + Math.sin(ang) * 6.2 * rad;
      const def = content.props[i % content.props.length] as string;
      const scale = 0.8 + rng.next() * 0.5;
      const rot = rng.range(0, TWO_PI);
      const variant = rng.int(0, 255);
      if (x < 2.5 || y < 2.5 || x > w - 2.5 || y > h - 2.5) continue;
      const t = tiles[Math.floor(y) * w + Math.floor(x)];
      if (t !== Tile.Floor) continue;
      props.push({ def, x, y, rot, scale, variant, ent: 0 });
    }
  }

  return {
    roomId: 9000,
    scene: content.scene,
    roomType: 'combat',
    theme: content.theme,
    seed,
    w,
    h,
    tiles,
    props,
    hazards: [],
    lights: [
      { x: cx - 9, y: cy - 5, z: 2.2, color: 0xd9b36a, intensity: 0.8, radius: 8, flicker: 0.1 },
      { x: cx + 9, y: cy - 5, z: 2.2, color: 0x35e8cc, intensity: 0.8, radius: 8 },
      { x: cx - 9, y: cy + 5, z: 2.2, color: 0xc47bff, intensity: 0.7, radius: 7 },
      { x: cx + 9, y: cy + 5, z: 2.2, color: 0xff5a26, intensity: 0.7, radius: 7, flicker: 0.15 },
    ],
    spawns: [
      { x: cx, y: cy },
      { x: cx + 1.5, y: cy + 1 },
    ],
    weather: 'none',
    darkness: 0,
    tags: { center: { x: cx, y: cy } },
  };
}

export class BenchScene {
  readonly frame: FrameView = createFrameView();
  /** Events of the last step() — valid until the next step(). */
  readonly events: SimEvent[] = [];
  readonly layout: RoomLayout;
  readonly seed: number;
  readonly content: BenchContent;

  private time = 0;
  private actors = 0;
  private shots = 0;
  private zones = 0;
  private burstRate = 0;
  private started = false;
  private burstSerial = 0;

  // per-actor constants (derived from the seed once)
  private readonly rx = new Float32Array(BENCH_MAX_ACTORS);
  private readonly omega = new Float32Array(BENCH_MAX_ACTORS);
  private readonly phase = new Float32Array(BENCH_MAX_ACTORS);
  private readonly wobble = new Float32Array(BENCH_MAX_ACTORS);
  private readonly period = new Float32Array(BENCH_MAX_ACTORS);
  private readonly offset = new Float32Array(BENCH_MAX_ACTORS);
  private readonly seen = new Uint8Array(BENCH_MAX_ACTORS);
  private readonly lastAttack = new Int32Array(BENCH_MAX_ACTORS);
  private readonly lastImpact = new Int32Array(BENCH_MAX_ACTORS);
  private readonly shotId = new Int32Array(MAX_SHOTS);
  private readonly zoneId = new Int32Array(MAX_ZONES);
  /** Scratch result of actorPos(). */
  private px = 0;
  private py = 0;

  constructor(content: BenchContent, seed = BENCH_SEED) {
    this.content = content;
    this.seed = seed | 0;
    this.layout = createBenchLayout(content, seed);
    this.frame.roomId = this.layout.roomId;
    const total = BENCH_MAX_ACTORS + MAX_SHOTS + MAX_ZONES;
    for (let i = 0; i < total; i++) this.frame.ents.push(createViewEntity());
    for (let i = 0; i < BENCH_MAX_ACTORS; i++) {
      const s = this.seed;
      if (i < 2) {
        this.rx[i] = i === 0 ? 1.2 : 2.3;
        this.omega[i] = i === 0 ? 0.55 : -0.4;
        this.phase[i] = i === 0 ? 0 : Math.PI;
        this.wobble[i] = 0;
        this.period[i] = 1.15 + i * 0.2;
        this.offset[i] = i * 0.4;
      } else {
        this.rx[i] = 3 + 6.5 * hash01(i, 1, s);
        this.omega[i] = (hash01(i, 2, s) < 0.5 ? -1 : 1) * (0.2 + 0.4 * hash01(i, 3, s));
        this.phase[i] = TWO_PI * hash01(i, 4, s);
        this.wobble[i] = 0.5 + hash01(i, 5, s);
        this.period[i] = 1.6 + 2.4 * hash01(i, 6, s);
        this.offset[i] = this.period[i]! * hash01(i, 7, s);
      }
    }
    this.setActors(30);
  }

  get actorCount(): number {
    return this.actors;
  }
  get sceneTime(): number {
    return this.time;
  }

  /** Number of animated characters (2 players + enemies). Projectile and zone counts scale with it. */
  setActors(n: number): void {
    this.actors = Math.max(2, Math.min(BENCH_MAX_ACTORS, Math.floor(n)));
    this.shots = this.content.projectileDefs.length > 0 ? Math.min(MAX_SHOTS, Math.round(this.actors * 0.4)) : 0;
    this.zones = this.content.zoneDefs.length > 0 ? Math.min(MAX_ZONES, 1 + Math.floor(this.actors / 10)) : 0;
  }

  /** Extra scripted effect events per second of scene time (vfx bursts, damage numbers, telegraphs). */
  setBurst(eventsPerSecond: number): void {
    this.burstRate = Math.max(0, eventsPerSecond);
  }

  /** Back to scene time 0; the next step reports every entity as new. */
  reset(): void {
    this.time = 0;
    this.started = false;
    this.burstSerial = 0;
    this.seen.fill(0);
    this.shotId.fill(0);
    this.zoneId.fill(0);
    this.frame.count = 0;
    this.frame.removed.length = 0;
    this.events.length = 0;
  }

  private moveTime(i: number, t: number): number {
    const p = this.period[i] as number;
    const tau = t + (this.offset[i] as number);
    const k = Math.floor(tau / p);
    const ph = tau - k * p;
    return k * (p - ATTACK_DUR) + (ph > ATTACK_DUR ? ph - ATTACK_DUR : 0);
  }

  /** Position of actor i at move-time s → this.px / this.py. */
  private actorPos(i: number, s: number): void {
    const th = (this.phase[i] as number) + (this.omega[i] as number) * s;
    const r = (this.rx[i] as number) * (1 + 0.15 * Math.sin((this.wobble[i] as number) * s + (this.phase[i] as number)));
    this.px = BENCH_ROOM.cx + Math.cos(th) * r;
    this.py = BENCH_ROOM.cy + Math.sin(th) * r * 0.52;
  }

  /** Advance the scene and rebuild `frame` and `events`. Allocation-free except for the event objects. */
  step(dt: number): void {
    const prevTime = this.time;
    if (dt > 0 && Number.isFinite(dt)) this.time += dt;
    const t = this.time;
    const first = !this.started;
    this.started = true;
    const f = this.frame;
    const ev = this.events;
    const content = this.content;
    const seed = this.seed;
    ev.length = 0;
    f.removed.length = 0;
    f.time = t;
    let n = 0;

    // ── actors ────────────────────────────────────────────────────────────────────────────────────────
    const classCount = content.classDefs.length;
    const enemyCount = content.enemyDefs.length;
    const actors = classCount + enemyCount > 0 ? this.actors : 0;
    for (let i = 0; i < BENCH_MAX_ACTORS; i++) {
      if (i >= actors) {
        if (this.seen[i]) {
          this.seen[i] = 0;
          f.removed.push(i + 1);
        }
        continue;
      }
      const isPlayer = i < 2 && classCount > 0;
      if (!isPlayer && enemyCount === 0) continue;
      const e = f.ents[n++] as ViewEntity;
      const p = this.period[i] as number;
      const tau = t + (this.offset[i] as number);
      const k = Math.floor(tau / p);
      const ph = tau - k * p;
      const attacking = ph < ATTACK_DUR;
      const s = k * (p - ATTACK_DUR) + (attacking ? 0 : ph - ATTACK_DUR);
      this.actorPos(i, s);
      const x = this.px;
      const y = this.py;
      e.id = i + 1;
      e.x = x;
      e.y = y;
      e.z = 0;
      if (attacking) {
        e.vx = 0;
        e.vy = 0;
        // players face their current target, enemies face "their" player
        const facing = isPlayer ? this.targetOf(i, k) : i % 2;
        this.actorPos(facing, this.moveTime(facing, t));
        e.facing = Math.atan2(this.py - y, this.px - x);
        e.anim = ATTACK_ANIMS[(i + k) % ATTACK_ANIMS.length] as number;
        e.animDur = WINDUP;
      } else {
        this.actorPos(i, s + 0.02);
        e.vx = (this.px - x) / 0.02;
        e.vy = (this.py - y) / 0.02;
        e.facing = Math.atan2(e.vy, e.vx);
        e.anim = ANIM_IDLE;
        e.animDur = 0;
      }
      e.animSeq = (k + 1) & 255;
      e.animTime = ph;
      e.owner = 0;
      e.status = 0;
      e.shield = 0;
      if (isPlayer) {
        e.kind = EntKind.Player;
        e.def = content.classDefs[i % classCount] as number;
        e.maxHp = 1000;
        e.hp = 1000;
        e.flags = 0;
        e.scale = 1;
        e.extra = i;
      } else {
        const elite = i % 11 === 5;
        e.kind = EntKind.Enemy;
        e.def = content.enemyDefs[Math.floor(hash01(i, 8, seed) * enemyCount)] as number;
        e.maxHp = 100;
        e.hp = 35 + Math.floor(65 * hash01(i, 9, seed));
        e.flags = elite ? EntFlag.Elite : 0;
        e.scale = elite ? 1.25 : 1;
        e.extra = elite ? 1 : 0;
      }
      e.isNew = this.seen[i] === 0;
      if (e.isNew) {
        this.seen[i] = 1;
        if (!isPlayer) ev.push({ t: 'spawn', ent: e.id, how: 'fade' });
      }

      // scripted combat events when an attack starts / lands (at most one of each per step)
      const impact = Math.floor((tau - WINDUP) / p);
      if (first || e.isNew) {
        this.lastAttack[i] = k;
        this.lastImpact[i] = impact;
      } else {
        if (k !== this.lastAttack[i]) {
          this.lastAttack[i] = k;
          if (!isPlayer && i % 3 === 0) {
            ev.push({ t: 'telegraph', id: TELEGRAPH_ID_BASE + i * 256 + (k & 255), shape: TELEGRAPH_SHAPES[(i + k) % TELEGRAPH_SHAPES.length] as TelegraphShape, x, y, dir: e.facing, dur: WINDUP, hostile: true, style: i % 2 === 0 ? 'danger' : 'boss' });
          }
        }
        if (impact !== this.lastImpact[i]) {
          this.lastImpact[i] = impact;
          const target = isPlayer ? this.targetOf(i, impact) : i % 2;
          if (target < actors) {
            this.actorPos(target, this.moveTime(target, t));
            const el = (i + impact) % ELEMENTS.length;
            const crit = (i + impact) % 5 === 0;
            ev.push({ t: 'damage', target: target + 1, source: e.id, amount: 8 + ((i * 7 + impact * 13) % 90), dtype: ELEMENTS[el] as DamageType, crit, kill: false, x: this.px, y: this.py });
            ev.push({ t: 'vfx', fx: HIT_FX[el] as string, x: this.px, y: this.py, scale: crit ? 1.4 : 1 });
          }
          if (!isPlayer && i % 3 === 0) ev.push({ t: 'telegraphEnd', id: TELEGRAPH_ID_BASE + i * 256 + (impact & 255) });
        }
      }
    }

    // ── projectiles ───────────────────────────────────────────────────────────────────────────────────
    for (let j = 0; j < MAX_SHOTS; j++) {
      const prevId = this.shotId[j] as number;
      if (j >= this.shots || actors < 2) {
        if (prevId) {
          f.removed.push(prevId);
          this.shotId[j] = 0;
        }
        continue;
      }
      const life = 0.9 + 0.8 * hash01(j, 20, seed);
      const tau = t + life * hash01(j, 21, seed);
      const c = Math.floor(tau / life);
      const age = tau - c * life;
      const id = SHOT_ID_BASE + j * ID_CYCLE + (c % ID_CYCLE);
      const owner = Math.floor(hash01(j, c, seed) * actors);
      this.actorPos(owner, this.moveTime(owner, t - age));
      const ang = TWO_PI * hash01(j, c + 7919, seed);
      const speed = 8 + 7 * hash01(j, 22, seed);
      const lob = j % 5 === 4;
      const e = f.ents[n++] as ViewEntity;
      e.id = id;
      e.kind = EntKind.Projectile;
      e.def = content.projectileDefs[(j + c) % content.projectileDefs.length] as number;
      e.vx = Math.cos(ang) * speed;
      e.vy = Math.sin(ang) * speed;
      e.x = this.px + e.vx * age;
      e.y = this.py + e.vy * age;
      const u = age / life;
      e.z = lob ? 0.4 + 6 * u * (1 - u) : 1;
      e.facing = ang;
      e.hp = 1;
      e.maxHp = 1;
      e.shield = 0;
      e.anim = ANIM_IDLE;
      e.animSeq = 0;
      e.animDur = 0;
      e.animTime = age;
      e.flags = owner >= 2 ? EntFlag.Hostile : 0;
      e.status = 0;
      e.owner = owner + 1;
      e.scale = 1;
      e.extra = 0;
      e.isNew = id !== prevId;
      if (e.isNew) {
        this.shotId[j] = id;
        if (prevId) {
          f.removed.push(prevId);
          // the previous shot of this slot "lands": an impact effect where it ended
          if (!first) ev.push({ t: 'vfx', fx: HIT_FX[(j + c) % HIT_FX.length] as string, x: e.x, y: e.y });
        }
      }
    }

    // ── zones ─────────────────────────────────────────────────────────────────────────────────────────
    for (let j = 0; j < MAX_ZONES; j++) {
      const prevId = this.zoneId[j] as number;
      if (j >= this.zones) {
        if (prevId) {
          f.removed.push(prevId);
          this.zoneId[j] = 0;
        }
        continue;
      }
      const life = 3 + 2 * hash01(j, 30, seed);
      const tau = t + life * hash01(j, 31, seed);
      const c = Math.floor(tau / life);
      const age = tau - c * life;
      const id = ZONE_ID_BASE + j * ID_CYCLE + (c % ID_CYCLE);
      const ang = TWO_PI * hash01(j, c + 104729, seed);
      const rad = 1 + 7 * hash01(j, c + 1299709, seed);
      const e = f.ents[n++] as ViewEntity;
      e.id = id;
      e.kind = EntKind.Zone;
      e.def = content.zoneDefs[(j + c) % content.zoneDefs.length] as number;
      e.x = BENCH_ROOM.cx + Math.cos(ang) * rad;
      e.y = BENCH_ROOM.cy + Math.sin(ang) * rad * 0.52;
      e.z = 0;
      e.vx = 0;
      e.vy = 0;
      e.facing = ang;
      e.hp = 1;
      e.maxHp = 1;
      e.shield = 0;
      e.anim = ANIM_IDLE;
      e.animSeq = 0;
      e.animDur = 0;
      e.animTime = age;
      e.flags = j % 2 === 0 ? EntFlag.Hostile : 0;
      e.status = 0;
      e.owner = j % 2 === 0 ? 3 : 1;
      e.scale = 1.5 + 1.3 * hash01(j, 32, seed);
      e.extra = Math.max(0, Math.min(255, Math.round(255 * (1 - age / life))));
      e.isNew = id !== prevId;
      if (e.isNew) {
        this.zoneId[j] = id;
        if (prevId) f.removed.push(prevId);
      }
    }

    // ── effect burst ──────────────────────────────────────────────────────────────────────────────────
    if (this.burstRate > 0 && !first) {
      let due = Math.floor(t * this.burstRate) - Math.floor(prevTime * this.burstRate);
      if (due > MAX_BURST_PER_STEP) due = MAX_BURST_PER_STEP;
      for (let b = 0; b < due; b++) {
        const q = this.burstSerial++;
        const ang = TWO_PI * hash01(q, 40, seed);
        const rad = 9 * Math.sqrt(hash01(q, 41, seed));
        const x = BENCH_ROOM.cx + Math.cos(ang) * rad;
        const y = BENCH_ROOM.cy + Math.sin(ang) * rad * 0.52;
        const arch = q % BURST_FX.length;
        const el = (q * 3 + 1) % ELEMENTS.length;
        const fx = (BURST_FX[arch] as string[])[el] as string;
        if (BURST_ARCHETYPES[arch] === 'chain') ev.push({ t: 'vfx', fx, x, y, x2: BENCH_ROOM.cx, y2: BENCH_ROOM.cy, dur: 0.3 });
        else ev.push({ t: 'vfx', fx, x, y, dir: ang, scale: 0.8 + 0.8 * hash01(q, 42, seed) });
        if (q % 2 === 0 && actors > 0) {
          const target = q % actors;
          ev.push({ t: 'damage', target: target + 1, source: 1, amount: 20 + (q % 180), dtype: ELEMENTS[el] as DamageType, crit: q % 4 === 0, kill: false, x, y });
        }
        if (q % 5 === 0) ev.push({ t: 'telegraph', id: TELEGRAPH_ID_BASE + 30000 + (q % 20000), shape: TELEGRAPH_SHAPES[q % TELEGRAPH_SHAPES.length] as TelegraphShape, x, y, dir: ang, dur: 0.6, hostile: q % 10 !== 0, style: q % 10 === 0 ? 'heal' : 'danger' });
        if (q % 7 === 0) ev.push({ t: 'heal', target: 1, amount: 15 + (q % 40), x, y });
      }
    }

    f.count = n;
    f.localEnt = actors > 0 ? 1 : 0;
    f.partnerEnt = actors > 1 ? 2 : 0;
    f.soulEnergy = 50;
    f.bossHp = -1;
  }

  /** Enemy actor index a player attacks in cycle k. */
  private targetOf(i: number, k: number): number {
    const enemies = this.actors - 2;
    if (enemies <= 0) return i === 0 ? 1 : 0;
    return 2 + Math.floor(hash01(i, k + 5000, this.seed) * enemies);
  }
}
