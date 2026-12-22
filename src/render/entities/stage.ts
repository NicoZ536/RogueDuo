/**
 * Scene acting: plays the 'anim' steps of a cutscene on the figures of the room (GameRenderer.stage).
 *
 * The simulation keeps still during a scene, so everything here is presentation: a staged figure is drawn from a
 * copy of its entity with another pose, position and direction. When the scene ends the pose is dropped and the
 * figure returns to the spot the simulation has it on.
 *
 * Marks: 'p1' / 'p2' (heroes by player index), 'boss' (boss or warden) and 'npc'.
 *  - A boss that has just fallen stays on the stage: its body neither dissolves nor vanishes before the scene is over,
 *    it may kneel, speak and die once more. One that dissolved long ago (outros) is put back where it fell.
 *  - An 'npc' nobody stands on is played by a stand-in (StageCue.who), which leaves again at the end.
 *  - 'walk' really walks: to StageCue.to, else heroes towards the boss (or the middle), a boss one step towards the
 *    heroes, a stand-in in from the exit to its mark. Walls, holes and large props end the way early.
 * No allocations per frame; without a scene the layer only pays one comparison per actor.
 */
import { DB } from '../../data/registry';
import { ANIM_IDS } from '../../data/types';
import { EntFlag, EntKind, Tile } from '../../sim/api';
import type { RoomLayout } from '../../sim/api';
import type { FrameView, SceneStage, StageCue, ViewEntity } from '../api';

const A_IDLE = ANIM_IDS.indexOf('idle');
const A_RUN = ANIM_IDS.indexOf('run');
const A_WALK = ANIM_IDS.indexOf('walk');
const A_DEATH = ANIM_IDS.indexOf('death');
const A_DOWNED = ANIM_IDS.indexOf('downed');
const A_REVIVE = ANIM_IDS.indexOf('revive');
const A_STUNNED = ANIM_IDS.indexOf('stunned');
const A_INTERACT = ANIM_IDS.indexOf('interact');

const BIG = EntFlag.Boss | EntFlag.Miniboss;
const UNREAL = EntFlag.Illusion | EntFlag.Ghost | EntFlag.Hidden;
const GONE = EntFlag.Dead | EntFlag.Downed;
/** Ids of stand-ins: outside the range of the simulation (1..65535). */
const STAND_IN_ID = 100_000;
/** animSeq of staged poses: outside the 16 bits of the simulation, so every cue restarts its clip. */
const STAGE_SEQ = 0x20000;
/** Metres a figure walks when the step names no destination. */
export const HERO_STEP = 2.2;
export const BOSS_STEP = 1.2;
export const ENTRANCE = 4;
/** … and stops this far from the exit, unless the 'npc' mark is about as near. */
const DOORWAY = 2.5;
const BY_THE_EXIT = 7;
/** Distance kept to whoever is walked up to. */
const RESPECT = 2.4;
const WALK_SPEED = 1.5;
const RETURN_SPEED = 5;
/** 'interact' keeps working on its object as long as it is told to; a scene means one errand. */
const ERRAND = 2.4;
/** Longest pose of a scene that runs beside the fight. */
const AMBIENT_POSE = 3;

const OFF = 0;
const ON = 1;
const RETURN = 2;

interface Point {
  x: number;
  y: number;
}

/** What the stage needs from the entity layer. */
export interface StageHost {
  /** Hand the visual (or dissolving ghost) of an entity over to a stand-in id. False = there is none any more. */
  adopt(oldId: number, id: number): boolean;
  /** The scene is over: a body dissolves, a living stand-in fades away. */
  dismiss(id: number, body: boolean): void;
}

class Part {
  state = OFF;
  /** Entity of the simulation that is overridden, 0 = stand-in. */
  ent = 0;
  /** What is drawn. For stand-ins also the spot they stand on. */
  readonly view: ViewEntity = blank();
  /** Staged pose, −1 = as the simulation has it. */
  anim = -1;
  seq = 0;
  t = 0;
  limit = Infinity;
  /** Offset from the spot of the entity, and where it is going (world). */
  ox = 0;
  oy = 0;
  walking = false;
  goalX = 0;
  goalY = 0;
  face = NaN;
  /** Beside the fight: gives way to the first action of the simulation. */
  ambient = false;
  simSeq = 0;
  constructor(readonly tag: string, readonly id: number) {}

  reset(): void {
    this.state = OFF;
    this.ent = 0;
    this.anim = -1;
    this.limit = Infinity;
    this.ox = this.oy = 0;
    this.walking = false;
    this.face = NaN;
    this.ambient = false;
  }
  pose(anim: number): void {
    this.anim = anim;
    this.seq = (this.seq + 1) & 0xffff;
    this.t = 0;
    this.limit = anim === A_INTERACT ? ERRAND : Infinity;
  }
  get standIn(): boolean {
    return this.state === ON && this.ent === 0;
  }
}

function blank(): ViewEntity {
  return { id: 0, kind: EntKind.Enemy, def: 0, x: 0, y: 0, z: 0, facing: 0, hp: 1, maxHp: 1, shield: 0, anim: 0, animSeq: 0, animDur: 0, flags: 0, status: 0, owner: 0, scale: 1, extra: 0, animTime: 0, vx: 0, vy: 0, isNew: false };
}
function copy(d: ViewEntity, s: ViewEntity): void {
  d.id = s.id;
  d.kind = s.kind;
  d.def = s.def;
  d.x = s.x;
  d.y = s.y;
  d.z = s.z;
  d.facing = s.facing;
  d.hp = s.hp;
  d.maxHp = s.maxHp;
  d.shield = s.shield;
  d.anim = s.anim;
  d.animSeq = s.animSeq;
  d.animDur = s.animDur;
  d.flags = s.flags;
  d.status = s.status;
  d.owner = s.owner;
  d.scale = s.scale;
  d.extra = s.extra;
  d.animTime = s.animTime;
  d.vx = s.vx;
  d.vy = s.vy;
  d.isNew = s.isNew;
}

export class Stage implements SceneStage {
  /** Some figure is staged or still returning to its place. */
  active = false;
  readonly parts: readonly Part[] = ['p1', 'p2', 'boss', 'npc'].map((tag, i) => new Part(tag, STAND_IN_ID + i));
  private frame: FrameView | null = null;
  private layout: RoomLayout | null = null;
  /** Boss or warden of this room as it was last seen alive (id 0 = none yet). */
  private readonly fallen: ViewEntity = blank();

  /** Cues of the running scene; the figures are cast again when the room is (re)built under it. */
  private opening: readonly StageCue[] | null = null;
  private uncast = false;
  private ambient = false;

  constructor(private readonly host: StageHost) {}

  /** A new room is being built. */
  enter(layout: RoomLayout): void {
    this.layout = layout;
  }
  /** Every visual was dropped. */
  clear(): void {
    for (const p of this.parts) p.reset();
    this.active = false;
    this.fallen.id = 0;
    this.frame = null;
    this.uncast = this.opening !== null;
  }

  // ── cues ────────────────────────────────────────────────────────────────────────────────────────────
  begin(cues: readonly StageCue[], ambient = false): void {
    this.end();
    this.opening = cues;
    this.ambient = ambient;
    if (this.frame) this.castAll(cues);
    else this.uncast = true;
  }

  private castAll(cues: readonly StageCue[]): void {
    this.uncast = false;
    for (const c of cues) {
      const p = this.part(c.tag);
      // only the first cue of a figure matters here
      if (!p || p.state === ON || !this.cast(p, c)) continue;
      if (this.ambient) continue;
      const first = ANIM_IDS.indexOf(c.anim);
      if (p.standIn && p.tag === 'boss') {
        // the body is still there: it stays down until it is told otherwise. Else: swaying, one last time
        if (this.host.adopt(this.fallen.id, p.id)) p.view.flags |= EntFlag.Dead;
        else p.pose(A_STUNNED);
      } else if (first === A_REVIVE) p.pose(A_DOWNED);
    }
  }

  cue(c: StageCue): void {
    const p = this.part(c.tag);
    const anim = ANIM_IDS.indexOf(c.anim);
    if (!p || anim < 0) return;
    if (p.state !== ON && !this.cast(p, c)) return;
    const e = p.ent ? this.entity(p.ent) : p.view;
    // whoever is down or dead in the simulation cannot act; a body on the stage can
    if (p.ent && (!e || (e.kind === EntKind.Player && (e.flags & GONE) !== 0))) return;
    if (!e) return;
    const x = p.ent ? e.x + p.ox : e.x;
    const y = p.ent ? e.y + p.oy : e.y;
    p.walking = false;
    const to = c.to ? this.point(c.to) : null;
    if (anim === A_WALK) {
      p.pose(A_IDLE);
      this.walk(p, x, y, to);
    } else {
      p.pose(anim);
      if (to) p.face = Math.atan2(to.y - y, to.x - x);
    }
    if (!p.ent) p.view.flags = anim === A_DEATH ? p.view.flags | EntFlag.Dead : p.view.flags & ~EntFlag.Dead;
  }

  end(): void {
    this.opening = null;
    this.uncast = false;
    let active = false;
    for (const p of this.parts) {
      if (p.state !== ON) {
        active ||= p.state === RETURN;
        continue;
      }
      if (p.ent === 0) {
        this.host.dismiss(p.id, p.tag === 'boss');
        p.reset();
        continue;
      }
      p.anim = -1;
      p.walking = false;
      p.face = NaN;
      p.state = p.ox !== 0 || p.oy !== 0 ? RETURN : OFF;
      active ||= p.state === RETURN;
    }
    this.active = active;
  }

  find(tag: string, out: Point): boolean {
    const p = this.part(tag);
    if (!p) return false;
    if (p.state === ON) {
      if (p.walking) {
        // cameras aim at where the figure is going
        out.x = p.goalX;
        out.y = p.goalY;
        return true;
      }
      const e = p.ent ? this.entity(p.ent) : null;
      out.x = e ? e.x + p.ox : p.view.x;
      out.y = e ? e.y + p.oy : p.view.y;
      return true;
    }
    if (tag !== 'boss') return false;
    const e = this.boss() ?? (this.fallen.id ? this.fallen : null);
    if (!e) return false;
    out.x = e.x;
    out.y = e.y;
    return true;
  }

  // ── per frame ───────────────────────────────────────────────────────────────────────────────────────
  /** Start of a layer update. */
  frameStart(frame: FrameView, dt: number): void {
    this.frame = frame;
    if (this.uncast && this.opening && frame.count > 0) this.castAll(this.opening);
    if (!this.active) return;
    for (const p of this.parts) if (p.standIn) this.step(p, dt);
  }

  /** What to draw for an actor of the frame; null = its body is on the stage already. */
  shown(e: ViewEntity, dt: number): ViewEntity | null {
    if ((e.flags & BIG) !== 0 && (e.flags & (EntFlag.Dead | UNREAL)) === 0) copy(this.fallen, e);
    else if (e.id === this.fallen.id && (e.flags & EntFlag.Dead) !== 0) {
      // the blow may have thrown the body
      this.fallen.x = e.x;
      this.fallen.y = e.y;
    }
    if (!this.active) return e;
    const parts = this.parts;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i] as Part;
      if (p.state === OFF) continue;
      if (p.ent === 0) {
        if (p.tag === 'boss' && e.id === this.fallen.id && (e.flags & EntFlag.Dead) !== 0) return null;
        continue;
      }
      if (p.ent !== e.id) continue;
      if (p.tag === 'boss' && (e.flags & EntFlag.Dead) !== 0 && !p.ambient) {
        this.takeBody(p, dt);
        return null;
      }
      return this.override(p, e, dt);
    }
    return e;
  }

  /** The boss died while the scene already had it (the picture runs a little behind the state of the run). */
  private takeBody(p: Part, dt: number): void {
    const f = this.fallen;
    const x = f.x + p.ox;
    const y = f.y + p.oy;
    this.host.adopt(f.id, p.id);
    p.ent = 0;
    this.stand(p, f, x, y);
    p.ox = p.oy = 0;
    if (p.anim < 0 || p.anim === A_DEATH) p.view.flags |= EntFlag.Dead;
    this.step(p, dt);
  }

  private override(p: Part, e: ViewEntity, dt: number): ViewEntity {
    const v = p.view;
    copy(v, e);
    if (p.state === RETURN || (e.kind === EntKind.Player && (e.flags & GONE) !== 0)) {
      this.home(p, dt);
      v.x += p.ox;
      v.y += p.oy;
      return v;
    }
    if (p.ambient && ((e.animSeq !== p.simSeq && e.anim > A_RUN) || p.t > AMBIENT_POSE)) {
      p.reset();
      this.refresh();
      return e;
    }
    v.x += p.ox;
    v.y += p.oy;
    this.step(p, dt);
    p.ox = v.x - e.x;
    p.oy = v.y - e.y;
    return v;
  }

  /** Advance pose and way; writes them into the view. */
  private step(p: Part, dt: number): void {
    const v = p.view;
    p.t += dt;
    if (p.t > p.limit) p.pose(A_IDLE);
    if (p.anim >= 0) {
      v.anim = p.anim;
      v.animSeq = STAGE_SEQ + p.seq;
      v.animDur = 0;
      v.animTime = p.t;
    }
    if (!p.ambient) v.vx = v.vy = 0;
    if (p.walking && dt > 0) {
      const dx = p.goalX - v.x;
      const dy = p.goalY - v.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const s = Math.min(d, WALK_SPEED * dt);
      if (d <= 0.02) p.walking = false;
      else {
        v.x += (dx / d) * s;
        v.y += (dy / d) * s;
        v.vx = (dx / d) * WALK_SPEED;
        v.vy = (dy / d) * WALK_SPEED;
      }
    }
    if (p.face === p.face) v.facing = p.face;
  }

  /** The scene is over: back to where the simulation has the figure, on its own feet. */
  private home(p: Part, dt: number): void {
    const d = Math.sqrt(p.ox * p.ox + p.oy * p.oy);
    const s = RETURN_SPEED * dt;
    if (d <= s || d < 0.02) {
      if (p.state === RETURN) p.reset();
      else p.ox = p.oy = 0;
      this.refresh();
      return;
    }
    const v = p.view;
    v.vx -= (p.ox / d) * RETURN_SPEED;
    v.vy -= (p.oy / d) * RETURN_SPEED;
    p.ox -= (p.ox / d) * s;
    p.oy -= (p.oy / d) * s;
  }

  private refresh(): void {
    this.active = this.parts.some(playing);
  }

  // ── casting ─────────────────────────────────────────────────────────────────────────────────────────
  private part(tag: string): Part | null {
    for (const p of this.parts) if (p.tag === tag) return p;
    return null;
  }

  private entity(id: number): ViewEntity | null {
    const f = this.frame;
    if (f) for (let i = 0; i < f.count; i++) if (f.ents[i]!.id === id) return f.ents[i]!;
    return null;
  }

  private boss(): ViewEntity | null {
    const f = this.frame;
    let best: ViewEntity | null = null;
    if (f) {
      for (let i = 0; i < f.count; i++) {
        const e = f.ents[i]!;
        if (e.kind !== EntKind.Enemy || (e.flags & BIG) === 0 || (e.flags & (EntFlag.Dead | UNREAL)) !== 0) continue;
        if (!best || (e.flags & EntFlag.Boss) !== 0) best = e;
      }
    }
    return best;
  }

  /** Nearest hero, or the other kind of figure a tag stands for. */
  private nearest(kind: number, x: number, y: number, range: number): ViewEntity | null {
    const f = this.frame;
    let best: ViewEntity | null = null;
    let bd = range * range;
    if (f) {
      for (let i = 0; i < f.count; i++) {
        const e = f.ents[i]!;
        if (e.kind !== kind) continue;
        const d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
    }
    return best;
  }

  /** Give the part to a figure. False = nobody can play it (a lone hero has no 'p2'). */
  private cast(p: Part, c: StageCue): boolean {
    let e: ViewEntity | null = null;
    if (p.tag === 'p1' || p.tag === 'p2') {
      const f = this.frame;
      const index = p.tag === 'p1' ? 0 : 1;
      if (f) for (let i = 0; i < f.count; i++) if (f.ents[i]!.kind === EntKind.Player && f.ents[i]!.extra === index) e = f.ents[i]!;
    } else if (p.tag === 'boss') e = this.boss();
    else {
      const at = this.mark('npc');
      e = this.nearest(EntKind.Npc, at.x, at.y, 8);
    }
    if (e) {
      const { ox, oy } = p;
      p.reset();
      p.ent = e.id;
      p.simSeq = e.animSeq;
      p.ox = ox;
      p.oy = oy;
    } else if (p.tag === 'boss' && this.fallen.id) {
      p.reset();
      this.stand(p, this.fallen, this.fallen.x, this.fallen.y);
    } else if (p.tag === 'npc' && c.who && DB.npcs.has(c.who)) {
      p.reset();
      const at = this.place(c.anim === 'walk');
      const from = c.anim === 'walk' ? this.reach(at.x, at.y, this.mark('exit'), ENTRANCE) : at;
      const v = blank();
      v.kind = EntKind.Npc;
      v.def = DB.npcs.index(c.who);
      const hero = this.nearest(EntKind.Player, from.x, from.y, 99);
      v.facing = hero ? Math.atan2(hero.y - from.y, hero.x - from.x) : Math.PI / 2;
      this.stand(p, v, from.x, from.y);
    } else return false;
    p.state = ON;
    p.ambient = this.ambient;
    this.active = true;
    return true;
  }

  private stand(p: Part, s: ViewEntity, x: number, y: number): void {
    const v = p.view;
    copy(v, s);
    v.id = p.id;
    v.x = x;
    v.y = y;
    v.z = 0;
    v.vx = v.vy = 0;
    v.status = v.shield = 0;
    // of its flags only the ones that belong to the figure itself remain
    v.flags = s.flags & (BIG | EntFlag.AltForm);
    // the last phase it was in, for figures that change their shape
    v.hp = Math.max(1, v.maxHp * 0.01);
    v.isNew = false;
  }

  // ── ways ────────────────────────────────────────────────────────────────────────────────────────────
  private mark(tag: string): Point {
    const l = this.layout;
    if (!l) return { x: 0, y: 0 };
    return l.tags[tag] ?? l.tags.center ?? { x: l.w / 2, y: l.h / 2 };
  }

  /**
   * Where the 'npc' of a scene stands. The mark is often by the entrance, for the scenes at the start of a room;
   * whoever comes in during a scene comes through the exit and stops a little inside of it.
   */
  private place(enters: boolean): Point {
    const l = this.layout;
    const door = l?.tags.exit;
    const at = this.mark('npc');
    if (!enters || !door || (l.tags.npc && Math.hypot(at.x - door.x, at.y - door.y) < BY_THE_EXIT)) return at;
    const mid = this.mark('center');
    return this.reach(mid.x, mid.y, door, Infinity, DOORWAY);
  }

  private point(to: NonNullable<StageCue['to']>): Point {
    if (!('tag' in to)) {
      const mid = this.mark('center');
      return { x: mid.x + to.x, y: mid.y + to.y };
    }
    const out = { x: 0, y: 0 };
    if (this.find(to.tag, out)) return out;
    if (to.tag === 'p1' || to.tag === 'p2') {
      const hero = this.nearest(EntKind.Player, 0, 0, 1e4);
      if (hero) return hero;
    }
    return this.mark(to.tag);
  }

  private walk(p: Part, x: number, y: number, to: Point | null): void {
    let goal: Point;
    if (to) goal = this.reach(x, y, to, Infinity);
    else if (p.tag === 'npc' && p.ent === 0) goal = this.reach(x, y, this.place(true), ENTRANCE);
    else if (p.tag === 'boss' || p.tag === 'npc') {
      const hero = this.nearest(EntKind.Player, x, y, 99);
      goal = hero ? this.reach(x, y, hero, BOSS_STEP, RESPECT) : { x, y };
    } else {
      const boss = { x: 0, y: 0 };
      goal = this.find('boss', boss) ? this.reach(x, y, boss, HERO_STEP, RESPECT) : this.reach(x, y, this.mark('center'), HERO_STEP, 0.8);
    }
    const dx = goal.x - x;
    const dy = goal.y - y;
    if (dx * dx + dy * dy < 0.01) return;
    p.goalX = goal.x;
    p.goalY = goal.y;
    p.face = Math.atan2(dy, dx);
    p.walking = true;
  }

  /** Point on the straight way to `to`, at most `max` metres away, `keep` metres short of it, on open ground. */
  private reach(x: number, y: number, to: Point, max: number, keep = 0): Point {
    const dx = to.x - x;
    const dy = to.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const want = Math.min(max, d - keep);
    if (want <= 0 || d < 1e-3) return { x, y };
    let got = 0;
    for (let s = Math.min(0.25, want); ; s = Math.min(want, s + 0.25)) {
      if (this.blocked(x + (dx / d) * s, y + (dy / d) * s)) break;
      got = s;
      if (s >= want) break;
    }
    return { x: x + (dx / d) * got, y: y + (dy / d) * got };
  }

  private blocked(x: number, y: number): boolean {
    const l = this.layout;
    if (!l) return false;
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= l.w || ty >= l.h) return true;
    const t = l.tiles[ty * l.w + tx];
    if (t === Tile.Wall || t === Tile.Pit || t === Tile.Void || t === Tile.Lava) return true;
    for (const q of l.props) {
      const r = (DB.props.find(q.def)?.radius ?? 0) * q.scale;
      if (r > 0 && (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y) < (r + 0.35) * (r + 0.35)) return true;
    }
    return false;
  }
}

function playing(p: Part): boolean {
  return p.state !== OFF;
}
