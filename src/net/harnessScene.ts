/**
 * Synthetic, deterministic "busy room" for measuring and stress-testing the replication path WITHOUT the game
 * simulation (net-harness.html, tests/e2e/net, tests/unit/net). Development / test only — never part of the game.
 *
 * Default composition (60 entities, roughly a mid-game fight):
 *   2 players · 1 probe enemy on a straight line with constant speed (smoothness measurements) · 19 enemies
 *   circling and attacking · 15 projectiles with short lifetimes (constant id churn) · 10 pickups · 8 props ·
 *   3 zones · 2 NPCs
 */
import { EntKind, createSnapEntity, type SnapEntity, type Snapshot } from '../sim/api';

export interface SceneOptions {
  enemies?: number;
  projectiles?: number;
  pickups?: number;
  props?: number;
  zones?: number;
  npcs?: number;
  seed?: number;
  /** Speed of the probe entity in m/s (default 3). */
  probeSpeed?: number;
  roomId?: number;
}

/** Entity id of the probe: moves along +x with constant speed, y fixed. */
export const PROBE_ID = 3;
export const PROBE_START_X = -400;
export const PROBE_Y = 30;

const TAU = Math.PI * 2;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Mover {
  ent: SnapEntity;
  cx: number;
  cy: number;
  radius: number;
  /** Angular speed in rad/s. */
  w: number;
  phase: number;
  /** Seconds between action animations (0 = never). */
  actEvery: number;
  nextAct: number;
}

interface Shot {
  ent: SnapEntity;
  vx: number;
  vy: number;
  ttl: number;
}

export class SyntheticScene {
  readonly dt = 1 / 60;
  readonly probeSpeed: number;
  tick = 0;
  time = 0;
  /** Last input sequence acknowledged for player 2 (set by the harness from decoded inputs). */
  ackSeq1 = 0;

  private readonly rand: () => number;
  private readonly roomId: number;
  private readonly movers: Mover[] = [];
  private readonly shots: Shot[] = [];
  private readonly statics: SnapEntity[] = [];
  private readonly zones: SnapEntity[] = [];
  private readonly probe: SnapEntity;
  private nextShotId = 1000;

  constructor(opts: SceneOptions = {}) {
    this.rand = mulberry32(opts.seed ?? 12345);
    this.roomId = opts.roomId ?? 1;
    this.probeSpeed = opts.probeSpeed ?? 3;
    const r = this.rand;
    let id = 1;
    const make = (kind: SnapEntity['kind'], def: number): SnapEntity => {
      const e = createSnapEntity();
      e.id = id++;
      e.kind = kind;
      e.def = def;
      e.scale = 1;
      return e;
    };
    // players (ids 1, 2)
    for (let p = 0; p < 2; p++) {
      const e = make(EntKind.Player, p);
      e.maxHp = e.hp = 400 + p * 50;
      e.extra = p;
      this.movers.push({ ent: e, cx: p * 3 - 1.5, cy: 0, radius: 4, w: 5 / 4, phase: p * Math.PI, actEvery: 0.7, nextAct: 0.3 + p * 0.2 });
    }
    // probe (id 3)
    this.probe = make(EntKind.Enemy, 99);
    this.probe.maxHp = this.probe.hp = 100;
    this.probe.y = PROBE_Y;
    // enemies
    const enemies = opts.enemies ?? 19;
    for (let i = 0; i < enemies; i++) {
      const e = make(EntKind.Enemy, 10 + (i % 6));
      e.maxHp = e.hp = 80 + (i % 5) * 40;
      const radius = 2 + r() * 9;
      const speed = 1.5 + r() * 3;
      this.movers.push({ ent: e, cx: (r() - 0.5) * 16, cy: (r() - 0.5) * 12, radius, w: (r() < 0.5 ? -1 : 1) * (speed / radius), phase: r() * TAU, actEvery: 1 + r() * 1.5, nextAct: r() * 2 });
    }
    // statics
    const still = (kind: SnapEntity['kind'], n: number, def0: number, hp: number): void => {
      for (let i = 0; i < n; i++) {
        const e = make(kind, def0 + (i % 3));
        e.x = (r() - 0.5) * 30;
        e.y = (r() - 0.5) * 20;
        e.maxHp = e.hp = hp;
        e.extra = kind === EntKind.Pickup ? 1 + (i % 4) : 0;
        this.statics.push(e);
      }
    };
    still(EntKind.Pickup, opts.pickups ?? 10, 40, 0);
    still(EntKind.Prop, opts.props ?? 8, 50, 30);
    still(EntKind.Npc, opts.npcs ?? 2, 60, 0);
    const zones = opts.zones ?? 3;
    for (let i = 0; i < zones; i++) {
      const e = make(EntKind.Zone, 70 + i);
      e.x = (r() - 0.5) * 20;
      e.y = (r() - 0.5) * 14;
      e.scale = 2 + i;
      e.owner = 1 + (i % 2);
      e.extra = 255;
      this.zones.push(e);
    }
    const shots = opts.projectiles ?? 15;
    for (let i = 0; i < shots; i++) {
      const s: Shot = { ent: createSnapEntity(), vx: 0, vy: 0, ttl: 0 };
      s.ent.kind = EntKind.Projectile;
      s.ent.scale = 1;
      this.shots.push(s);
      this.respawn(s, (i / shots) * 0.8);
    }
    this.place();
  }

  get entityCount(): number {
    return this.movers.length + 1 + this.statics.length + this.zones.length + this.shots.length;
  }

  /** Where the probe is at simulation time `time`. */
  probeX(time: number): number {
    return PROBE_START_X + this.probeSpeed * time;
  }

  private respawn(s: Shot, ttl: number): void {
    const r = this.rand;
    const from = this.movers[2 + Math.floor(r() * Math.max(1, this.movers.length - 2))] ?? this.movers[0]!;
    const a = r() * TAU;
    // a new projectile is a new entity: fresh id (ids of this pool cycle through 1000..60999)
    s.ent.id = this.nextShotId;
    this.nextShotId = this.nextShotId >= 60999 ? 1000 : this.nextShotId + 1;
    s.ent.def = 80 + Math.floor(r() * 4);
    s.ent.x = from.ent.x;
    s.ent.y = from.ent.y;
    s.ent.facing = a > Math.PI ? a - TAU : a;
    s.ent.owner = from.ent.id;
    s.vx = Math.cos(a) * 14;
    s.vy = Math.sin(a) * 14;
    s.ttl = ttl > 0 ? ttl : 0.8;
  }

  private place(): void {
    const t = this.time;
    for (let i = 0; i < this.movers.length; i++) {
      const m = this.movers[i]!;
      const a = m.phase + m.w * t;
      m.ent.x = m.cx + Math.cos(a) * m.radius;
      m.ent.y = m.cy + Math.sin(a) * m.radius;
      let f = (a + (m.w > 0 ? Math.PI / 2 : -Math.PI / 2)) % TAU;
      if (f > Math.PI) f -= TAU;
      else if (f < -Math.PI) f += TAU;
      m.ent.facing = f;
    }
    this.probe.x = this.probeX(t);
  }

  /** Advance the scene by one fixed step (1/60 s). */
  step(): void {
    this.tick++;
    this.time = this.tick * this.dt;
    const t = this.time;
    this.place();
    for (let i = 0; i < this.movers.length; i++) {
      const m = this.movers[i]!;
      if (m.actEvery > 0 && t >= m.nextAct) {
        m.nextAct = t + m.actEvery;
        const e = m.ent;
        e.anim = 1 + (e.animSeq % 4);
        e.animSeq++;
        e.animDur = 0.4;
        // every attack costs somebody some hp; nobody dies in this scene
        e.hp = e.hp > e.maxHp * 0.3 ? e.hp - e.maxHp * 0.07 : e.maxHp;
        e.status = e.animSeq % 5 === 0 ? 1 << e.animSeq % 12 : 0;
      }
    }
    for (let i = 0; i < this.shots.length; i++) {
      const s = this.shots[i]!;
      s.ttl -= this.dt;
      if (s.ttl <= 0) this.respawn(s, 0);
      else {
        s.ent.x += s.vx * this.dt;
        s.ent.y += s.vy * this.dt;
      }
    }
    if (this.tick % 6 === 0) {
      for (let i = 0; i < this.zones.length; i++) {
        const z = this.zones[i]!;
        z.extra = z.extra > 0 ? z.extra - 1 : 255;
      }
    }
  }

  /** Write the current state into a pooled snapshot. */
  write(snap: Snapshot): void {
    snap.tick = this.tick;
    snap.time = this.time;
    snap.roomId = this.roomId;
    snap.playerEnt[0] = 1;
    snap.playerEnt[1] = 2;
    snap.ackSeq[0] = this.tick;
    snap.ackSeq[1] = this.ackSeq1;
    snap.soulEnergy = (this.tick / 30) % 100;
    snap.bossHp = -1;
    const ents = snap.ents;
    let n = 0;
    const put = (e: SnapEntity): void => {
      ents[n++] = e;
    };
    for (let i = 0; i < this.movers.length; i++) put(this.movers[i]!.ent);
    put(this.probe);
    for (let i = 0; i < this.statics.length; i++) put(this.statics[i]!);
    for (let i = 0; i < this.zones.length; i++) put(this.zones[i]!);
    for (let i = 0; i < this.shots.length; i++) put(this.shots[i]!.ent);
    snap.count = n;
  }
}
