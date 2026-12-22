/**
 * Harness scene 'arena': a hand-made room plus a tiny scripted stand-in for the simulation that produces a
 * FrameView and SimEvents — heroes patrolling and fighting, a swarm, pouncing wolves, a casting witch,
 * projectiles, zones, telegraphs, pickups, deaths and respawns. Presentation test data only; no game rules.
 */
import { DB } from '../../data/registry';
import { ANIM_IDS } from '../../data/types';
import type { AnimId } from '../../data/types';
import { statusBit } from '../../shared/ids';
import { angleDiff } from '../../shared/math';
import { Rng } from '../../shared/rng';
import { EntFlag, EntKind, PickupKind, Tile, createSnapEntity } from '../../sim/api';
import type { RoomLayout, SimEvent } from '../../sim/api';
import type { FrameView, ViewEntity } from '../api';
import { buildShowcaseLayout } from './showcaseLayout';

export function createViewEntity(): ViewEntity {
  return { ...createSnapEntity(), animTime: 0, vx: 0, vy: 0, isNew: false };
}
export function createFrame(): FrameView {
  return { time: 0, roomId: 1, count: 0, ents: [], localEnt: 0, partnerEnt: 0, removed: [], soulEnergy: 0, bossHp: -1 };
}
const A = (id: AnimId): number => ANIM_IDS.indexOf(id);

export function buildArenaLayout(scene = 'fluesterwald', seed = 7, theme = 'clearing'): RoomLayout {
  const w = 34;
  const h = 22;
  const tiles = new Uint8Array(w * h).fill(Tile.Floor);
  const set = (x: number, y: number, t: number): void => {
    if (x >= 0 && y >= 0 && x < w && y < h) tiles[y * w + x] = t;
  };
  const rng = new Rng(seed);
  for (let x = 0; x < w; x++) {
    set(x, 0, Tile.Wall);
    set(x, h - 1, Tile.Wall);
  }
  for (let y = 0; y < h; y++) {
    set(0, y, Tile.Wall);
    set(w - 1, y, Tile.Wall);
  }
  // ragged edges and corners
  for (let x = 1; x < w - 1; x++) {
    if (rng.chance(0.45)) set(x, 1, Tile.Wall);
    if (rng.chance(0.25)) set(x, h - 2, Tile.Wall);
  }
  for (let y = 1; y < h - 1; y++) {
    if (rng.chance(0.4)) set(1, y, Tile.Wall);
    if (rng.chance(0.4)) set(w - 2, y, Tile.Wall);
  }
  for (const [cx, cy, r] of [[2, 2, 3], [w - 3, 2, 3], [2, h - 3, 2], [w - 3, h - 3, 2]] as const) {
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (Math.hypot(x - cx, y - cy) < r + 0.3) set(x, y, Tile.Wall);
  }
  // rock clumps inside
  for (const [cx, cy] of [[9, 6], [10, 6], [9, 7], [24, 14], [25, 14], [25, 15], [24, 15], [17, 4]] as const) set(cx, cy, Tile.Wall);
  // a worn path through the middle
  for (let x = 2; x < w - 2; x++) {
    const y = Math.round(11 + Math.sin(x * 0.35) * 1.6);
    set(x, y, Tile.FloorAlt);
    set(x, y + 1, Tile.FloorAlt);
  }
  // pond and a pit
  for (let y = 3; y <= 7; y++) for (let x = 24; x <= 29; x++) if (Math.hypot((x - 26.5) / 3, (y - 5) / 2.2) < 1) set(x, y, Tile.Water);
  for (let y = 15; y <= 17; y++) for (let x = 6; x <= 8; x++) set(x, y, Tile.Pit);

  const props: RoomLayout['props'] = [];
  const prop = (def: string, x: number, y: number, scale = 1, rot = rng.range(0, 6.28)): void => {
    props.push({ def, x, y, rot, scale, variant: rng.int(0, 255), ent: 0 });
  };
  // trees ring the clearing on the far side and the flanks — nothing tall between the camera and the fight
  for (const [x, y, big] of [[4.5, 5.5, 1], [6.5, 3.2, 0], [10, 2.6, 0], [13, 2.8, 1], [20.5, 2.6, 1], [23.5, 2.8, 0], [30.5, 8.5, 0], [31, 12, 1], [3.4, 9.5, 0], [3.6, 13, 0]] as const) {
    prop(big ? 'fw_tree_giant' : 'fw_tree', x, y, 0.8 + rng.next() * 0.25);
  }
  prop('fw_tree_dead', 27.5, 9.2, 1.1);
  prop('fw_stump', 28.5, 17.6, 1);
  prop('fw_stump', 5.2, 18.4, 1.2);
  prop('fw_ruin_pillar', 12, 8.5);
  prop('fw_ruin_pillar_broken', 21.5, 8);
  prop('fw_ruin_pillar_broken', 21.5, 15.5);
  prop('fw_ruin_pillar_broken', 12.2, 15.2);
  prop('fw_ruin_arch', 17, 4.4, 1, Math.PI / 2);
  prop('fw_ruin_wall', 6.5, 9.5, 1, 0.3);
  prop('fw_statue', 11.5, 5.2, 1, Math.PI / 2);
  prop('fw_lantern', 14.2, 12.6, 1, 0.6);
  prop('fw_lantern', 22.8, 10.4, 1, 3.6);
  prop('campfire', 8.5, 12.8, 1);
  prop('fw_log', 7.2, 13.9, 1, 0.5);
  prop('banner', 19.8, 5.4, 1, 1.2);
  prop('bones', 15.5, 14.6);
  for (let i = 0; i < 10; i++) prop('fw_rock', rng.range(3, w - 3), rng.range(3, h - 3), 0.6 + rng.next() * 0.6);
  for (let i = 0; i < 4; i++) prop('fw_rock_mossy', rng.range(3, w - 3), rng.range(3, h - 3), 0.7 + rng.next() * 0.5);
  for (let i = 0; i < 16; i++) prop('fw_glowshroom', rng.range(2.5, w - 2.5), rng.range(2.5, h - 2.5), 0.8 + rng.next() * 0.8);
  for (let i = 0; i < 34; i++) prop('fw_fern', rng.range(2.5, w - 2.5), rng.range(2.5, h - 2.5), 0.7 + rng.next() * 0.6);
  for (let i = 0; i < 8; i++) prop('fw_bush', rng.range(2.5, w - 2.5), rng.range(2.5, h - 2.5), 0.6 + rng.next() * 0.5);
  // nothing solid in the pond / pit / on the path
  const keep = props.filter((p) => {
    const t = tiles[Math.floor(p.y) * w + Math.floor(p.x)];
    if (t === Tile.Wall || t === Tile.Pit || t === Tile.Water) return false;
    return !(t === Tile.FloorAlt && /rock|bush|shroom/.test(p.def));
  });

  return {
    roomId: 1,
    scene: scene as RoomLayout['scene'],
    roomType: 'combat',
    theme,
    seed,
    w,
    h,
    tiles,
    props: keep,
    hazards: [],
    lights: [
      { x: 26.5, y: 5, z: 1.2, color: 0x35e8cc, intensity: 0.7, radius: 8 },
      { x: 17, y: 4.6, z: 2.4, color: 0xd9b36a, intensity: 0.8, radius: 7, flicker: 0.1 },
    ],
    spawns: [{ x: 15, y: 11.5 }, { x: 16.5, y: 12.5 }],
    weather: 'none',
    darkness: 0,
    tags: { center: { x: 17, y: 11 } },
  };
}

type Mode = 'move' | 'act' | 'dead' | 'gone';

interface Agent {
  ent: ViewEntity;
  mode: Mode;
  timer: number;
  /** Seconds until the action's effect; < 0 once it happened. */
  impactIn: number;
  speed: number;
  tx: number;
  ty: number;
  hp: number;
  role: 'hero' | 'mage' | 'imp' | 'wolf' | 'witch' | 'brute';
  cooldown: number;
  combo: number;
  jump: number;
  jumpDur: number;
  home: number;
}

interface Shot {
  ent: ViewEntity;
  life: number;
  hostile: boolean;
  lob: number;
  lobDur: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
}

interface ZoneInst {
  ent: ViewEntity;
  life: number;
  max: number;
}

export class FakeSim {
  readonly frame: FrameView = createFrame();
  readonly events: SimEvent[] = [];
  readonly layout: RoomLayout;
  private readonly rng = new Rng(1234);
  private readonly agents: Agent[] = [];
  private readonly shots: Shot[] = [];
  private readonly zones: ZoneInst[] = [];
  private readonly statics: ViewEntity[] = [];
  private readonly fresh = new Set<number>();
  private nextId = 1;
  private telegraphId = 1;
  private time = 0;
  private statusT = 0;
  /** Offset of the fight from the coordinates of the plain arena. */
  private readonly ox: number;
  private readonly oy: number;
  private readonly hero: Agent;
  private readonly mage: Agent;

  constructor(
    scene: string,
    private readonly enemyCount = 9,
    private readonly opts: { calm?: boolean; theme?: string; boss?: string } = {},
  ) {
    // the forest fights in the composed showcase room, other regions in the plain arena
    const wood = scene === 'fluesterwald';
    this.layout = wood ? buildShowcaseLayout(opts.theme ?? 'lichtung') : buildArenaLayout(scene, 7, opts.theme ?? 'clearing');
    this.ox = wood ? 5.8 : 0;
    this.oy = wood ? 2.4 : 0;
    const cls = (id: string): number => (DB.classes.has(id) ? DB.classes.index(id) : 0);
    this.hero = this.spawnAgent('hero', EntKind.Player, cls('vernichter'), 15, 11.5, 4.4, 9999);
    this.hero.ent.extra = 0;
    this.mage = this.spawnAgent('mage', EntKind.Player, cls('arkanistin'), 16.5, 12.5, 4.2, 9999);
    this.mage.ent.extra = 1;
    this.frame.localEnt = this.hero.ent.id;
    this.frame.partnerEnt = this.mage.ent.id;
    if (!opts.calm) {
      const wolves = Math.max(1, Math.round(enemyCount * 0.2));
      const imps = Math.max(2, enemyCount - wolves - Math.min(3, Math.max(1, Math.round(enemyCount * 0.12))) - 1);
      for (let i = 0; i < imps; i++) this.spawnEnemy('imp', i === 0);
      for (let i = 0; i < wolves; i++) this.spawnEnemy('wolf', false);
      for (let i = 0; i < Math.max(1, Math.min(3, enemyCount - imps - wolves - 1)); i++) this.spawnEnemy('witch', false);
      if (!DB.enemies.has('boss_waldhueter') || !opts.boss) this.spawnEnemy('brute', false);
    }
    if (opts.boss && DB.enemies.has(opts.boss)) {
      const b = this.spawnAgent('brute', EntKind.Enemy, DB.enemies.index(opts.boss), 17, 7.4, 0, 99999);
      b.ent.flags |= EntFlag.Boss;
      b.cooldown = 1e9;
      b.mode = 'act';
      b.timer = 1e9;
    }
    this.addStatics();
  }

  private enemyDef(id: string): number {
    return DB.enemies.has(id) ? DB.enemies.index(id) : 0;
  }

  private spawnAgent(role: Agent['role'], kind: number, def: number, x: number, y: number, speed: number, hp: number): Agent {
    const ent = createViewEntity();
    ent.id = this.nextId++;
    ent.kind = kind as ViewEntity['kind'];
    ent.def = def;
    ent.x = x + this.ox;
    ent.y = y + this.oy;
    ent.hp = hp;
    ent.maxHp = hp;
    ent.facing = Math.PI / 2;
    const a: Agent = { ent, mode: 'move', timer: 0, impactIn: -1, speed, tx: ent.x, ty: ent.y, hp, role, cooldown: this.rng.range(0.5, 2.5), combo: 0, jump: 0, jumpDur: 0, home: this.rng.range(0, 6.28) };
    this.agents.push(a);
    this.fresh.add(ent.id);
    return a;
  }

  private spawnEnemy(role: 'imp' | 'wolf' | 'witch' | 'brute', elite: boolean): Agent {
    const ang = this.rng.range(0, 6.28);
    const cx = 17 + Math.cos(ang) * this.rng.range(7, 11);
    const cy = 11 + Math.sin(ang) * this.rng.range(4, 7);
    const table = { imp: ['fw_dornling', 3.4, 30], wolf: ['fw_moderwolf', 4.6, 80], witch: ['fw_nebelhexe', 2.6, 60], brute: ['fk_oger', 2.2, 300] } as const;
    const [id, speed, hp] = table[role];
    const a = this.spawnAgent(role, EntKind.Enemy, this.enemyDef(id), cx, cy, speed, hp);
    if (elite) {
      a.ent.flags |= EntFlag.Elite;
      a.ent.scale = 1.3;
      a.ent.extra = 1;
      a.hp = a.ent.hp = a.ent.maxHp = hp * 4;
    }
    a.ent.flags |= EntFlag.Spawning;
    a.timer = 0.5;
    this.events.push({ t: 'spawn', ent: a.ent.id, how: role === 'imp' ? 'burrow' : 'fade' });
    return a;
  }

  private addStatics(): void {
    const mk = (kind: number, def: number, x: number, y: number, flags = 0, extra = 0, facing = Math.PI / 2): void => {
      const e = createViewEntity();
      e.id = this.nextId++;
      e.kind = kind as ViewEntity['kind'];
      e.def = def;
      e.x = x + this.ox;
      e.y = y + this.oy;
      e.flags = flags;
      e.extra = extra;
      e.facing = facing;
      e.hp = e.maxHp = 10;
      this.statics.push(e);
      this.fresh.add(e.id);
    };
    const inter = (id: string): number => (DB.interactables.has(id) ? DB.interactables.index(id) : 0);
    const prop = (id: string): number => (DB.props.has(id) ? DB.props.index(id) : 0);
    if (this.ox > 0) {
      // the showcase room brings its own places; only loot lies around
      mk(EntKind.Interactable, inter('exit_portal'), 16.2, 2.2, EntFlag.Highlight | EntFlag.Active);
      mk(EntKind.Interactable, inter('shrine'), 3.6, 5.8, EntFlag.Active);
      mk(EntKind.Interactable, inter('chest'), 29.4, 17.2, EntFlag.Active);
      mk(EntKind.Pickup, PickupKind.Gold, 14.5, 9);
      mk(EntKind.Pickup, PickupKind.Item, 20.5, 13, 0, 3);
      mk(EntKind.Pickup, PickupKind.Shards, 15.2, 13.2);
      return;
    }
    mk(EntKind.Interactable, inter('chest'), 19.5, 14.2, EntFlag.Active);
    mk(EntKind.Interactable, inter('exit_portal'), 17, 2.9, EntFlag.Highlight | EntFlag.Active);
    mk(EntKind.Interactable, inter('shrine'), 11, 11.2, EntFlag.Active);
    mk(EntKind.Interactable, inter('rune_stone'), 23, 12.4, 0);
    mk(EntKind.Prop, prop('crate'), 13, 10.2);
    mk(EntKind.Prop, prop('crate'), 13.9, 10.5, 0, 0, 0.4);
    mk(EntKind.Prop, prop('urn'), 20.4, 9.6);
    mk(EntKind.Prop, prop('fw_sporepod'), 18.8, 8.2);
    mk(EntKind.Pickup, PickupKind.Gold, 14.5, 9);
    mk(EntKind.Pickup, PickupKind.SoulOrb, 16, 14);
    mk(EntKind.Pickup, PickupKind.HealthOrb, 18.5, 12.8);
    mk(EntKind.Pickup, PickupKind.Item, 20.5, 13, 0, 3);
    mk(EntKind.Pickup, PickupKind.Item, 12.4, 13.4, 0, 4);
    mk(EntKind.Pickup, PickupKind.Shards, 15.2, 13.2);
  }

  private nearestEnemy(x: number, y: number, maxDist: number): Agent | null {
    let best: Agent | null = null;
    let bd = maxDist * maxDist;
    for (const a of this.agents) {
      if (a.ent.kind !== EntKind.Enemy || a.mode === 'dead' || a.mode === 'gone') continue;
      const d = (a.ent.x - x) ** 2 + (a.ent.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = a;
      }
    }
    return best;
  }

  private act(a: Agent, anim: AnimId, windup: number, total: number): void {
    a.mode = 'act';
    a.timer = total;
    a.impactIn = windup;
    a.ent.anim = A(anim);
    a.ent.animSeq = (a.ent.animSeq + 1) & 255;
    a.ent.animDur = windup;
    a.ent.animTime = 0;
  }

  private damage(target: Agent, source: Agent, amount: number, crit: boolean, dtype: 'physical' | 'arcane' | 'poison' | 'nature'): void {
    target.hp -= amount;
    const kill = target.hp <= 0 && target.ent.kind === EntKind.Enemy;
    this.events.push({ t: 'damage', target: target.ent.id, source: source.ent.id, amount, dtype, crit, kill, x: target.ent.x, y: target.ent.y });
    this.events.push({ t: 'vfx', fx: 'hit_' + dtype, x: target.ent.x, y: target.ent.y, scale: crit ? 1.4 : 1 });
    if (target.ent.kind !== EntKind.Enemy) {
      target.hp = Math.max(target.hp, 4000);
      return;
    }
    target.ent.hp = Math.max(0, target.hp);
    if (kill) {
      target.mode = 'dead';
      target.timer = 2.6;
      target.ent.flags |= EntFlag.Dead;
      target.ent.flags &= ~EntFlag.Elite;
      this.events.push({ t: 'death', ent: target.ent.id, kind: target.ent.kind, def: target.ent.def, x: target.ent.x, y: target.ent.y, elite: false, boss: false });
      this.events.push({ t: 'vfx', fx: 'death_nature', x: target.ent.x, y: target.ent.y });
    }
  }

  private shoot(from: Agent, defId: string, tx: number, ty: number, hostile: boolean, lob: boolean): void {
    const ent = createViewEntity();
    ent.id = this.nextId++;
    ent.kind = EntKind.Projectile;
    ent.def = DB.projectiles.has(defId) ? DB.projectiles.index(defId) : 0;
    ent.x = from.ent.x + Math.cos(from.ent.facing) * 0.8;
    ent.y = from.ent.y + Math.sin(from.ent.facing) * 0.8;
    ent.owner = from.ent.id;
    if (hostile) ent.flags |= EntFlag.Hostile;
    const d = Math.atan2(ty - ent.y, tx - ent.x);
    const speed = lob ? 9 : 15;
    ent.facing = d;
    ent.vx = Math.cos(d) * speed;
    ent.vy = Math.sin(d) * speed;
    const dist = Math.hypot(tx - ent.x, ty - ent.y);
    this.shots.push({ ent, life: lob ? dist / speed : 1.4, hostile, lob: 0, lobDur: lob ? dist / speed : 0, sx: ent.x, sy: ent.y, tx, ty });
    this.fresh.add(ent.id);
  }

  private zone(defId: string, x: number, y: number, radius: number, life: number, hostile: boolean, owner: number): void {
    const ent = createViewEntity();
    ent.id = this.nextId++;
    ent.kind = EntKind.Zone;
    ent.def = DB.zones.has(defId) ? DB.zones.index(defId) : 0;
    ent.x = x;
    ent.y = y;
    ent.scale = radius;
    ent.owner = owner;
    ent.extra = 255;
    if (hostile) ent.flags |= EntFlag.Hostile;
    this.zones.push({ ent, life, max: life });
    this.fresh.add(ent.id);
  }

  step(dt: number): void {
    this.time += dt;
    const rng = this.rng;
    const hero = this.hero;
    const mage = this.mage;
    const removed = this.frame.removed;
    removed.length = 0;

    for (let i = this.agents.length - 1; i >= 0; i--) {
      const a = this.agents[i] as Agent;
      const e = a.ent;
      e.animTime += dt;
      a.cooldown -= dt;
      const px = e.x;
      const py = e.y;
      let moveX = 0;
      let moveY = 0;
      let face = e.facing;

      if (a.mode === 'dead') {
        a.timer -= dt;
        if (a.timer <= 0) {
          removed.push(e.id);
          this.agents.splice(i, 1);
          if (a.role !== 'brute') this.spawnEnemy(a.role as 'imp' | 'wolf' | 'witch', false);
          else this.spawnEnemy('brute', false);
        }
        e.vx = 0;
        e.vy = 0;
        continue;
      }
      if (e.flags & EntFlag.Spawning) {
        a.timer -= dt;
        if (a.timer <= 0) e.flags &= ~EntFlag.Spawning;
      }

      if (a.mode === 'act') {
        a.timer -= dt;
        if (a.impactIn >= 0) {
          a.impactIn -= dt;
          if (a.impactIn < 0) this.impact(a);
        }
        if (a.jumpDur > 0) {
          a.jump += dt;
          const u = Math.min(1, a.jump / a.jumpDur);
          e.z = Math.sin(u * Math.PI) * 1.3;
          moveX = (a.tx - e.x) * Math.min(1, dt * 6);
          moveY = (a.ty - e.y) * Math.min(1, dt * 6);
          if (u >= 1) {
            a.jumpDur = 0;
            e.z = 0;
          }
        }
        if (a.timer <= 0) {
          a.mode = 'move';
          e.anim = 0;
          e.animDur = 0;
        }
      } else {
        // steering per role
        if (a.role === 'hero') {
          const target = this.nearestEnemy(e.x, e.y, 30);
          const wx = this.ox + 17 + Math.cos(this.time * 0.22) * 6.5;
          const wy = this.oy + 11.5 + Math.sin(this.time * 0.31) * 3.6;
          let gx = wx;
          let gy = wy;
          if (target) {
            const d = Math.hypot(target.ent.x - e.x, target.ent.y - e.y);
            if (d < 6) {
              gx = target.ent.x;
              gy = target.ent.y;
            }
            if (d < 2.2 && a.cooldown <= 0) {
              face = Math.atan2(target.ent.y - e.y, target.ent.x - e.x);
              e.facing = face;
              a.combo = (a.combo + 1) % 5;
              if (a.combo === 4) this.act(a, 'attack_heavy', 0.5, 1.05);
              else if (a.combo === 3) this.act(a, 'spin', 0.3, 0.7);
              else this.act(a, (['attack1', 'attack2', 'attack3'] as const)[a.combo % 3] as AnimId, 0.24, 0.6);
              a.cooldown = 0.25;
            }
          }
          const d = Math.hypot(gx - e.x, gy - e.y);
          if (a.mode === 'move' && d > 1.4) {
            moveX = ((gx - e.x) / d) * a.speed * dt;
            moveY = ((gy - e.y) / d) * a.speed * dt;
            face = Math.atan2(gy - e.y, gx - e.x);
          }
        } else if (a.role === 'mage') {
          const gx = hero.ent.x - Math.cos(hero.ent.facing) * 3 + Math.cos(this.time * 0.5) * 1.5;
          const gy = hero.ent.y - Math.sin(hero.ent.facing) * 3 + Math.sin(this.time * 0.5) * 1.5;
          const d = Math.hypot(gx - e.x, gy - e.y);
          const target = this.nearestEnemy(e.x, e.y, 11);
          if (target && a.cooldown <= 0) {
            face = Math.atan2(target.ent.y - e.y, target.ent.x - e.x);
            e.facing = face;
            a.combo = (a.combo + 1) % 6;
            a.tx = target.ent.x;
            a.ty = target.ent.y;
            if (a.combo === 3) this.act(a, 'cast2', 0.34, 0.75);
            else if (a.combo === 5) this.act(a, 'cast_ground', 0.36, 0.8);
            else this.act(a, 'cast1', 0.25, 0.55);
            a.cooldown = 1.1;
          } else if (d > 1.2) {
            moveX = ((gx - e.x) / d) * a.speed * dt;
            moveY = ((gy - e.y) / d) * a.speed * dt;
            face = Math.atan2(gy - e.y, gx - e.x);
          }
        } else {
          const prey = (a.ent.id & 1) === 0 ? hero : mage;
          const dx = prey.ent.x - e.x;
          const dy = prey.ent.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          face = Math.atan2(dy, dx);
          if (a.role === 'imp' || a.role === 'brute') {
            const reach = a.role === 'brute' ? 2.2 : 1.3;
            if (d < reach && a.cooldown <= 0) {
              e.facing = face;
              if (a.role === 'brute') {
                this.act(a, 'attack_heavy', 0.9, 1.5);
                this.events.push({ t: 'telegraph', id: (a.home = this.telegraphId++), shape: { k: 'cone', r: 3.2, half: 0.7 }, x: e.x, y: e.y, dir: face, dur: 0.9, hostile: true });
              } else this.act(a, rng.chance(0.5) ? 'attack1' : 'attack2', 0.3, 0.7);
              a.cooldown = a.role === 'brute' ? 2.4 : 1.2;
            } else if (d > reach * 0.8) {
              // swarm: approach with a little orbiting
              const side = Math.sin(this.time * 1.3 + a.home) * 0.6;
              moveX = ((dx / d) * 1 - (dy / d) * side) * a.speed * dt;
              moveY = ((dy / d) * 1 + (dx / d) * side) * a.speed * dt;
            }
          } else if (a.role === 'wolf') {
            if (d < 6.5 && d > 2.5 && a.cooldown <= 0) {
              e.facing = face;
              a.tx = prey.ent.x;
              a.ty = prey.ent.y;
              this.act(a, 'leap', 0.55, 1.0);
              a.jump = -0.22;
              a.jumpDur = 0.34;
              a.cooldown = 3.2;
              this.events.push({ t: 'telegraph', id: this.telegraphId++, shape: { k: 'circle', r: 1.5 }, x: a.tx, y: a.ty, dir: 0, dur: 0.55, hostile: true });
            } else if (d < 1.7 && a.cooldown <= 1.8) {
              e.facing = face;
              this.act(a, rng.chance(0.5) ? 'attack1' : 'attack2', 0.24, 0.62);
              a.cooldown = 2.2;
            } else {
              const orbit = d < 5 ? 0.9 : 0.2;
              moveX = ((dx / d) * (d > 3 ? 1 : -0.2) - (dy / d) * orbit) * a.speed * dt;
              moveY = ((dy / d) * (d > 3 ? 1 : -0.2) + (dx / d) * orbit) * a.speed * dt;
              face = Math.atan2(moveY, moveX);
            }
          } else if (a.role === 'witch') {
            if (a.cooldown <= 0 && d < 13) {
              e.facing = face;
              a.tx = prey.ent.x;
              a.ty = prey.ent.y;
              a.combo = (a.combo + 1) % 3;
              if (a.combo === 2) {
                this.act(a, 'cast_ground', 0.9, 1.4);
                this.events.push({ t: 'telegraph', id: this.telegraphId++, shape: { k: 'circle', r: 2.4 }, x: a.tx, y: a.ty, dir: 0, dur: 0.9, hostile: true });
              } else this.act(a, 'cast1', 0.5, 0.9);
              a.cooldown = 2.6;
            } else {
              const want = d > 9 ? 1 : d < 6 ? -1 : 0;
              const orbit = 0.5;
              moveX = ((dx / d) * want - (dy / d) * orbit) * a.speed * dt;
              moveY = ((dy / d) * want + (dx / d) * orbit) * a.speed * dt;
            }
          }
        }
      }

      // integrate + keep inside the clearing
      e.x = Math.min(this.layout.w - 3, Math.max(3, e.x + moveX));
      e.y = Math.min(this.layout.h - 3, Math.max(3, e.y + moveY));
      e.vx = dt > 0 ? (e.x - px) / dt : 0;
      e.vy = dt > 0 ? (e.y - py) / dt : 0;
      if (a.mode === 'move') e.facing += angleDiff(e.facing, face) * Math.min(1, dt * 12);
    }

    // rotating status showcase on the wolves
    this.statusT += dt;
    const cycle = Math.floor(this.statusT / 3) % 6;
    const masks = [0, statusBit('burn'), 0, statusBit('poison'), statusBit('freeze'), statusBit('curse')];
    for (const a of this.agents) if (a.role === 'wolf') a.ent.status = a.mode === 'dead' ? 0 : (masks[cycle] as number);

    // projectiles
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i] as Shot;
      const e = s.ent;
      s.life -= dt;
      if (s.lobDur > 0) {
        s.lob += dt;
        const u = Math.min(1, s.lob / s.lobDur);
        e.x = s.sx + (s.tx - s.sx) * u;
        e.y = s.sy + (s.ty - s.sy) * u;
        e.z = Math.sin(u * Math.PI) * 2.6;
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
      let hit = s.life <= 0;
      const victim = s.hostile ? (Math.hypot(hero.ent.x - e.x, hero.ent.y - e.y) < 0.8 ? hero : Math.hypot(mage.ent.x - e.x, mage.ent.y - e.y) < 0.8 ? mage : null) : this.nearestEnemy(e.x, e.y, 0.9);
      if (victim && s.lobDur === 0) {
        this.damage(victim, s.hostile ? victim : mage, s.hostile ? 14 : rng.int(18, 44), !s.hostile && rng.chance(0.2), s.hostile ? 'poison' : 'arcane');
        hit = true;
      }
      if (hit) {
        this.events.push({ t: 'vfx', fx: s.hostile ? 'explosion_poison_small' : 'explosion_arcane_small', x: e.x, y: e.y });
        removed.push(e.id);
        this.shots.splice(i, 1);
      }
    }
    // zones
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i] as ZoneInst;
      z.life -= dt;
      z.ent.extra = Math.max(0, Math.round((z.life / z.max) * 255));
      if (z.life <= 0) {
        removed.push(z.ent.id);
        this.zones.splice(i, 1);
      }
    }

    this.writeFrame();
  }

  private impact(a: Agent): void {
    const e = a.ent;
    const rng = this.rng;
    if (a.role === 'hero') {
      const heavy = e.anim === A('attack_heavy');
      const reach = heavy ? 3.2 : 2.6;
      for (const o of this.agents) {
        if (o.ent.kind !== EntKind.Enemy || o.mode === 'dead') continue;
        const dx = o.ent.x - e.x;
        const dy = o.ent.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d > reach) continue;
        if (!heavy && e.anim !== A('spin') && Math.abs(angleDiff(e.facing, Math.atan2(dy, dx))) > 1.2) continue;
        this.damage(o, a, heavy ? rng.int(60, 110) : rng.int(22, 40), rng.chance(heavy ? 0.5 : 0.15), 'physical');
      }
      this.events.push({ t: 'vfx', fx: heavy ? 'ground_crack_fire' : 'slash_fire', x: e.x + Math.cos(e.facing) * (heavy ? 1.6 : 0.4), y: e.y + Math.sin(e.facing) * (heavy ? 1.6 : 0.4), dir: e.facing, scale: heavy ? 1.3 : 1 });
      if (heavy) {
        this.events.push({ t: 'shake', amount: 0.45, dur: 0.3 });
        this.events.push({ t: 'hitstop', ms: 60 });
        this.events.push({ t: 'vfx', fx: 'explosion_fire', x: e.x + Math.cos(e.facing) * 1.6, y: e.y + Math.sin(e.facing) * 1.6, scale: 0.9 });
      }
    } else if (a.role === 'mage') {
      if (e.anim === A('cast2')) {
        this.zone('z_rune', a.tx, a.ty, 1.8, 2.5, false, e.id);
        this.events.push({ t: 'vfx', fx: 'nova_arcane', x: a.tx, y: a.ty });
      } else if (e.anim === A('cast_ground')) {
        this.zone('z_heal', this.hero.ent.x, this.hero.ent.y, 2.6, 3, false, e.id);
        this.events.push({ t: 'vfx', fx: 'heal', x: this.hero.ent.x, y: this.hero.ent.y });
        this.events.push({ t: 'heal', target: this.hero.ent.id, amount: rng.int(30, 60), x: this.hero.ent.x, y: this.hero.ent.y });
      } else {
        this.shoot(a, a.combo % 2 === 0 ? 'ar_orb' : 'ar_shard', a.tx, a.ty, false, false);
        this.events.push({ t: 'vfx', fx: 'cast_arcane', x: e.x, y: e.y });
      }
    } else if (a.role === 'witch') {
      if (e.anim === A('cast_ground')) {
        this.zone('z_poison', a.tx, a.ty, 2.4, 3, true, e.id);
        this.events.push({ t: 'vfx', fx: 'burst_poison', x: a.tx, y: a.ty });
      } else this.shoot(a, 'hx_bolt', a.tx, a.ty, true, false);
    } else {
      const prey = (e.id & 1) === 0 ? this.hero : this.mage;
      const reach = a.role === 'brute' ? 3.2 : a.role === 'wolf' ? 2.0 : 1.7;
      if (Math.hypot(prey.ent.x - e.x, prey.ent.y - e.y) < reach) this.damage(prey, a, a.role === 'brute' ? 40 : 9, false, 'physical');
      if (a.role === 'brute') {
        this.events.push({ t: 'shake', amount: 0.3, dur: 0.25 });
        this.events.push({ t: 'vfx', fx: 'ground_crack', x: e.x + Math.cos(e.facing) * 1.6, y: e.y + Math.sin(e.facing) * 1.6 });
      }
      if (a.role === 'wolf' && e.anim === A('leap')) this.events.push({ t: 'vfx', fx: 'burst_nature', x: e.x, y: e.y, scale: 0.7 });
    }
  }

  private writeFrame(): void {
    const f = this.frame;
    f.time = this.time;
    const ents = f.ents;
    let n = 0;
    const put = (e: ViewEntity): void => {
      e.isNew = this.fresh.has(e.id);
      ents[n++] = e;
    };
    for (const a of this.agents) put(a.ent);
    for (const s of this.shots) put(s.ent);
    for (const z of this.zones) put(z.ent);
    for (const s of this.statics) put(s);
    f.count = n;
    this.fresh.clear();
  }
}
