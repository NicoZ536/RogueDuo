/**
 * Test kit of the Abgrund: the AI kit plus the region's world content, arenas from the real generator, level-fit
 * characters and a bot that plays the region's fights (rim of the void, two halves, crosswise attacks, slabs, crystals,
 * falling segments) with what a player sees: positions, telegraphs, shock fronts and announcements.
 */
import '../../../../../src/data/content/world';
import { finalizeRegistry } from '../../../../../src/data/registry';
import type { BossDef } from '../../../../../src/data/types';
import { Btn, Tile, type PlayerLoadout, type RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { TEAM_ENEMY, type Actor } from '../../../../../src/sim/core/entities';
import type { World } from '../../../../../src/sim/core/world';
import '../../../../../src/sim/regions/abgrund';
import { abRoom, slabsOf } from '../../../../../src/sim/regions/abgrund/room';
import { choir } from '../../../../../src/sim/regions/abgrund/sereth';
import { addHazard } from '../../../../../src/sim/world/grid';
import { generateRoom, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { walkMask } from '../../../../../src/sim/world/validate';
import { DB, Recorder, mkRoom, openRoom, setInput, shapeContains, spawn, type RoomOpts, type TeleRec } from '../../ai/kit';

finalizeRegistry();

export * from '../../ai/kit';
export { fighter } from './fighter';

export const AB_THEMES = ['ab_rand', 'ab_schwebende_ruinen', 'ab_kettengrube', 'ab_spiegelhalle', 'ab_kanzel'];
export function room(over: Partial<RoomRequest> = {}): RoomLayout {
  return generateRoom({ scene: 'abgrund', region: DB.regions.get('abgrund'), roomType: 'combat', roomId: 1, exits: 2, seed: 1, ...over });
}
const MAIN = new Set(['boss_stimme_der_leere']);
export function arenaOf(bossId: string, seed = 3): RoomLayout {
  const def = DB.enemies.get(bossId) as BossDef;
  return room({ roomType: MAIN.has(bossId) ? 'boss' : 'miniboss', arena: def.arena, exits: 1, seed });
}
/** Open test room with the void beyond `x >= edge` and the script that makes people fall. */
export function rimRoom(edge = 24, w = 40, h = 24): RoomLayout {
  const l = openRoom(w, h);
  for (let y = 0; y < h; y++) for (let x = edge; x < w; x++) l.tiles[y * w + x] = Tile.Pit;
  addHazard(l, 'hz_void_edge', 'rect', w / 2, h / 2, 0, { h: 0 });
  return l;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const SPEED = 5;
const REACTION = 0.25;

/** Plays through inputs and commands only. */
export class VoidBot {
  private seq = 0;
  private live: TeleRec[] = [];
  private seen = 0;
  private readonly expected = new Set<number>();
  private markedT = -9;
  private dist = new Int32Array(0);
  private goalCell = -1;
  private built = -99;
  private tick0 = 0;
  private shy = false;
  private dashed = false;
  private wasDown = false;
  private lastHp = -1;
  downs = 0;
  taken = 0;

  constructor(
    private readonly sim: GameSimImpl,
    private readonly rec: Recorder,
    private readonly player: number,
    /** false: ignores the mechanics of the bosses (still dodges). */
    private readonly smart = true,
  ) {}

  private beams: { x: number; y: number; dir: number; om: number; len: number; width: number; t: number }[] = [];
  /** A line that is drawn anew every quarter second is a beam: note how fast it turns. */
  private watchBeam(x: number, y: number, dir: number, len: number, width: number, now: number): void {
    for (const b of this.beams) {
      const d = wrap(dir - b.dir);
      if (Math.hypot(b.x - x, b.y - y) > 1 || Math.abs(d) > 0.4) continue;
      if (now - b.t > 0.05) b.om = d / (now - b.t);
      Object.assign(b, { x, y, dir, len, width, t: now });
      return;
    }
    this.beams.push({ x, y, dir, om: 0, len, width, t: now });
  }

  private danger(tl: TeleRec, x: number, y: number): boolean {
    const now = this.sim.time;
    if (!tl.hostile || tl.style === 'soul' || now < tl.t + (this.expected.has(tl.id) ? 0.1 : REACTION)) return false;
    // what covers the whole hall is answered otherwise, shock rings are dashed through
    if (tl.shape.k === 'circle' && tl.shape.r > 12) return false;
    if (tl.shape.k === 'ring') return false;
    const f = tl.follow ? this.sim.world.getActor(tl.follow) : null;
    if (f && f.player) return false;
    return shapeContains(tl.shape, f ? f.x : tl.x, f ? f.y : tl.y, tl.dir, x, y, 0.55);
  }
  private inFire(x: number, y: number): boolean {
    for (const z of this.sim.world.zones) if (z.active && z.team === TEAM_ENEMY && z.def.shape === 'circle' && z.def.enemyTick && Math.hypot(z.x - x, z.y - y) < z.radius + 0.4) return true;
    return false;
  }
  private blocked(mask: Uint8Array, x: number, y: number): boolean {
    const l = this.sim.world.layout;
    return !mask[Math.floor(y) * l.w + Math.floor(x)];
  }
  private field(gx: number, gy: number, mask: Uint8Array): void {
    const l = this.sim.world.layout;
    const n = l.w * l.h;
    let goal = Math.floor(gy) * l.w + Math.floor(gx);
    if (!mask[goal]) {
      let bd = Infinity;
      let best = -1;
      for (let i = 0; i < n; i++) {
        if (!mask[i]) continue;
        const d = ((i % l.w) + 0.5 - gx) ** 2 + (Math.floor(i / l.w) + 0.5 - gy) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      goal = best;
    }
    if (goal === this.goalCell && this.tick0 - this.built < 15) return;
    this.goalCell = goal;
    this.built = this.tick0;
    if (this.dist.length !== n) this.dist = new Int32Array(n);
    this.dist.fill(-1);
    this.dist[goal] = 0;
    const q = [goal];
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      for (const o of [-1, 1, -l.w, l.w]) {
        const m = c + o;
        if (m < 0 || m >= n || !mask[m] || this.dist[m] >= 0) continue;
        this.dist[m] = this.dist[c] + 1;
        q.push(m);
      }
    }
  }
  private steer(a: Actor, gx: number, gy: number, mask: Uint8Array): [number, number] {
    const l = this.sim.world.layout;
    const d = Math.hypot(gx - a.x, gy - a.y) || 1;
    let free = true;
    for (let s = 0.5; free && s < d; s += 0.5) free = !this.blocked(mask, a.x + ((gx - a.x) / d) * s, a.y + ((gy - a.y) / d) * s);
    if (free) return [(gx - a.x) / d, (gy - a.y) / d];
    this.field(gx, gy, mask);
    const cx = Math.floor(a.x);
    const cy = Math.floor(a.y);
    let best = this.dist[cy * l.w + cx];
    if (best < 0) best = 1e6;
    let tx = gx;
    let ty = gy;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const v = this.dist[(cy + oy) * l.w + cx + ox] ?? -1;
        if (v < 0 || v >= best) continue;
        if (ox !== 0 && oy !== 0 && (!mask[cy * l.w + cx + ox] || !mask[(cy + oy) * l.w + cx])) continue;
        best = v;
        tx = cx + ox + 0.5;
        ty = cy + oy + 0.5;
      }
    }
    const m = Math.hypot(tx - a.x, ty - a.y) || 1;
    return [(tx - a.x) / m, (ty - a.y) / m];
  }

  /** Whom to strike: the rules of the three fights. */
  private target(w: World, a: Actor, boss: Actor): Actor {
    const bodies = w.actors.filter((e) => e.alive && !e.passive && e.enemyDef === boss.enemyDef && e.targetable);
    if (!this.smart || bodies.length < 2) return bodies[0] ?? boss;
    if (boss.enemyDef!.id === 'ab_mb_spiegelzwilling') return bodies.find((e) => e.s0 !== this.player + 1) ?? boss;
    // the two halves have to go down together
    const [p, q] = bodies;
    const own = w.playerCount() > 1 ? bodies.find((e) => e.s0 === this.player + 1) : null;
    const gap = p.hp / p.maxHp - q.hp / q.maxHp;
    if (Math.abs(gap) > 0.06) return gap > 0 ? p : q;
    return own ?? (Math.hypot(p.x - a.x, p.y - a.y) < Math.hypot(q.x - a.x, q.y - a.y) ? p : q);
  }

  tick(boss: Actor): void {
    const sim = this.sim;
    const w = sim.world;
    const l = w.layout;
    const p = w.players[this.player]!;
    const a = p.actor;
    const now = sim.time;
    this.tick0++;
    for (; this.seen < this.rec.teles.length; this.seen++) {
      const t = this.rec.teles[this.seen];
      this.live.push(t);
      if (t.hostile && t.shape.k === 'rect' && t.shape.len > 5 && t.shape.width < 3 && t.dur < 0.6 && t.follow) this.watchBeam(t.x, t.y, t.dir, t.shape.len, t.shape.width, now);
      if (t.follow === a.id && t.hostile) this.markedT = now + t.dur;
      else if (now < this.markedT + 0.2 && Math.hypot(t.x - a.x, t.y - a.y) < 4) this.expected.add(t.id);
    }
    this.live = this.live.filter((t) => now < t.end && now < t.t + t.dur + 0.15);
    if (a.downed && !this.wasDown) this.downs++;
    this.wasDown = a.downed;
    if (this.lastHp >= 0 && a.hp < this.lastHp) this.taken += this.lastHp - a.hp;
    this.lastHp = a.hp;
    if (!p.up) {
      setInput(sim, this.player, 0, 0, 0);
      return;
    }
    const mask = walkMask({ ...l, props: l.props.filter((q) => q.ent === 0 || !w.deadProps.has(q.ent)) });
    for (const z of w.zones) {
      if (!z.active || z.team !== TEAM_ENEMY || z.def.shape !== 'circle' || !z.def.enemyTick) continue;
      const r = z.radius + 0.3;
      for (let cy = Math.max(0, Math.floor(z.y - r)); cy <= Math.min(l.h - 1, z.y + r); cy++) for (let cx = Math.max(0, Math.floor(z.x - r)); cx <= Math.min(l.w - 1, z.x + r); cx++) if ((cx + 0.5 - z.x) ** 2 + (cy + 0.5 - z.y) ** 2 < r * r) mask[cy * l.w + cx] = 0;
    }
    const mate = w.players[1 - this.player];
    const solo = w.playerCount() < 2;
    let mx = 0;
    let my = 0;
    let buttons = 0;
    const go = (x: number, y: number, stop: number): boolean => {
      if (Math.hypot(x - a.x, y - a.y) <= stop) {
        mx = my = 0;
        return true;
      }
      [mx, my] = this.steer(a, x, y, mask);
      return false;
    };

    // ── fight ──
    const melee = p.slots[0]!.ab!.tags.includes('melee');
    let foe = this.target(w, a, boss);
    let fd = Math.hypot(foe.x - a.x, foe.y - a.y) - foe.radius;
    for (const e of w.actors) {
      if (!e.alive || e.team !== TEAM_ENEMY || e.passive || e.enemyDef === boss.enemyDef || !e.targetable) continue;
      const d = Math.hypot(e.x - a.x, e.y - a.y);
      if (d < 3 && d < fd) {
        foe = e;
        fd = d;
      }
    }
    this.shy = p.potions > 0 && a.hp < a.maxHp * (this.shy ? 0.6 : 0.4);
    const want = this.shy ? 10 : melee ? 1.3 : 7;
    if (fd > want) go(foe.x, foe.y, 0.5);
    else if ((!melee || this.shy) && fd < (this.shy ? 8.5 : 5)) {
      let bestRoom = -9;
      const back = Math.atan2(a.y - foe.y, a.x - foe.x);
      for (let k = -3; k <= 3; k++) {
        const ang = back + k * 0.4;
        let r = 0;
        while (r < 6 && !this.blocked(mask, a.x + Math.cos(ang) * (r + 0.5), a.y + Math.sin(ang) * (r + 0.5))) r += 0.5;
        const v = r - Math.abs(k) * 0.4;
        if (v <= bestRoom) continue;
        bestRoom = v;
        mx = Math.cos(ang);
        my = Math.sin(ang);
      }
    }
    if (fd < (melee ? 2.6 : 9)) buttons |= Btn.Attack;
    if (fd < (melee ? 3 : 9)) for (const s of [1, 2, 3, 5]) if (sim.hud(this.player).slots[s]!.usable) sim.command(this.player, { c: 'cast', slot: s });
    if (mate && mate.actor.downed && !mate.dead && !this.inFire(mate.actor.x, mate.actor.y)) if (go(mate.actor.x, mate.actor.y, 1.3)) buttons = Btn.Interact;

    if (this.smart) {
      const atk = boss.ai && boss.ai.state === 1 && boss.ai.atkIdx >= 0 ? boss.enemyDef!.attacks[boss.ai.atkIdx] : null;
      // ── the mirrored resonance: behind the nearest whole slab ──
      if (atk?.pattern === 'ab_mirror_resonance') {
        const mid = l.tags.center;
        let bd = Infinity;
        let gx = 0;
        let gy = 0;
        slabsOf(w).forEach((s, i) => {
          if (s.brokenUntil > now) return;
          const d = Math.hypot(s.prop.x - mid.x, s.prop.y - mid.y) || 1;
          const x = s.prop.x + ((s.prop.x - mid.x) / d) * 2.2;
          const y = s.prop.y + ((s.prop.y - mid.y) / d) * 2.2;
          if (this.blocked(mask, x, y)) return;
          // each his own slab if possible
          const m = Math.hypot(x - a.x, y - a.y) + (mate?.up && (i + this.player) % 2 ? 3 : 0);
          if (m >= bd) return;
          bd = m;
          gx = x;
          gy = y;
        });
        if (bd < Infinity) {
          buttons = 0;
          go(gx, gy, 0.3);
        }
      }
      // ── the verse: both crystals at once ──
      if (boss.enemyDef!.id === 'boss_stimme_der_leere') {
        const c = choir(w);
        if (c.verseSince > 0) {
          const at = (i: number): Actor | null => w.getAlive(c.crystals[i].id);
          let i = this.player;
          const alone = solo || !mate?.up;
          if (alone) {
            const bound = c.crystals.findIndex((k) => k.echoUntil > now);
            const near = Math.hypot(at(0)!.x - a.x, at(0)!.y - a.y) < Math.hypot(at(1)!.x - a.x, at(1)!.y - a.y) ? 0 : 1;
            i = bound >= 0 ? 1 - bound : near;
            if (bound < 0) {
              buttons = 0;
              const k = at(i)!;
              if (go(k.x, k.y, 1.5)) buttons = this.tick0 % 6 < 3 ? Btn.Interact : 0;
            }
          }
          if (!alone || c.crystals[1 - i].echoUntil > now) {
            const k = at(i)!;
            const d = Math.hypot(k.x - a.x, k.y - a.y) - k.radius;
            if (d > (melee ? 1 : 5)) go(k.x, k.y, 0.4);
            else mx = my = 0;
            buttons = d < (melee ? 2.4 : 8) ? Btn.Attack : 0;
          }
        }
      }
    }

    // ── the pull of the platform and the rim: keep three steps away from the edge ──
    if (abRoom(w).gPhase > 0 || a.kx * a.kx + a.ky * a.ky > 1) {
      let ex = 0;
      let ey = 0;
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2;
        for (let d = 0.5; d <= 2.5; d += 0.5) {
          const x = a.x + Math.cos(ang) * d;
          const y = a.y + Math.sin(ang) * d;
          if (!this.blocked(mask, x, y)) continue;
          ex -= Math.cos(ang) * (3 - d);
          ey -= Math.sin(ang) * (3 - d);
          break;
        }
      }
      const m = Math.hypot(ex, ey);
      if (m > 2) {
        mx = ex / m;
        my = ey / m;
      }
    }

    // ── leave announced shapes ──
    const hot = this.live.filter((t) => this.danger(t, a.x, a.y));
    const burning = this.inFire(a.x, a.y);
    if (hot.length > 0 || burning) {
      let best = Infinity;
      let ox = 0;
      let oy = 0;
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2;
        const cx = Math.cos(ang);
        const cy = Math.sin(ang);
        for (let d = 0.5; d <= 8; d += 0.5) {
          const x = a.x + cx * d;
          const y = a.y + cy * d;
          if (this.blocked(mask, x, y)) break;
          if (this.live.some((t) => this.danger(t, x, y)) || this.inFire(x, y)) continue;
          if (d < best) {
            best = d;
            ox = cx;
            oy = cy;
          }
          break;
        }
      }
      let left = burning ? best / SPEED : Infinity;
      for (const t of hot) left = Math.min(left, t.t + t.dur - now);
      if (left < best / SPEED + 0.35 && best < Infinity) {
        buttons &= ~Btn.Interact;
        mx = ox;
        my = oy;
        if (best > left * 5) buttons |= Btn.Dash;
      }
    }
    // ── a step aside for what flies this way ──
    if (hot.length === 0) {
      let first = 0.7;
      for (const q of w.projectiles) {
        if (!q.active || q.team !== TEAM_ENEMY) continue;
        const v = Math.hypot(q.vx, q.vy);
        if (v < 1) continue;
        const ux = q.vx / v;
        const uy = q.vy / v;
        const along = (a.x - q.x) * ux + (a.y - q.y) * uy;
        const side = -(a.x - q.x) * uy + (a.y - q.y) * ux;
        if (along < 0 || Math.abs(side) > 1 || along / v > first || along / v < 0.12) continue;
        const s = side >= 0 ? 1 : -1;
        for (const k of [s, -s]) {
          const x = a.x - uy * k * 1.2;
          const y = a.y + ux * k * 1.2;
          if (this.blocked(mask, x, y) || this.live.some((t) => this.danger(t, x, y)) || this.inFire(x, y)) continue;
          first = along / v;
          mx = -uy * k;
          my = ux * k;
          break;
        }
      }
    }
    // ── turning beams: ahead of them, never through them ──
    this.beams = this.beams.filter((b) => now < b.t + 0.4);
    for (const b of this.beams) {
      const r = Math.hypot(a.x - b.x, a.y - b.y);
      if (r > b.len + 1) continue;
      const gap = wrap(Math.atan2(a.y - b.y, a.x - b.x) - b.dir);
      const need = (b.width / 2 + 1.3) / Math.max(1.5, r);
      if (Math.abs(gap) > need) continue;
      // away from it; if it is turning, ahead of it unless it has already passed
      const s = Math.abs(gap) < 0.06 && b.om !== 0 ? Math.sign(b.om) : gap >= 0 ? 1 : -1;
      const ang = Math.atan2(a.y - b.y, a.x - b.x) + (s * Math.PI) / 2 + s * (r > 6 ? 0.35 : 0);
      if (this.blocked(mask, a.x + Math.cos(ang) * 1.2, a.y + Math.sin(ang) * 1.2)) {
        // the rim: inwards along the beam's edge
        mx = (b.x - a.x) / r;
        my = (b.y - a.y) / r;
        continue;
      }
      mx = Math.cos(ang);
      my = Math.sin(ang);
      buttons &= ~Btn.Interact;
    }
    // ── shock fronts: into a gap if there is time, else through them ──
    let soon = Infinity;
    for (const d of w.delayed) {
      if (d.n1 <= 0 || d.n2 < 3 || d.fn?.name !== 'waveStep' || d.team !== a.team) continue;
      const r = Math.hypot(a.x - d.x, a.y - d.y);
      const gap = r - d.n0;
      if (r > d.n2 || gap < 0) continue;
      const eta = Math.max(0, d.t) + gap / d.n1;
      if (eta > 1.6 || eta >= soon) continue;
      soon = eta;
      const nx = (d.x - a.x) / (r || 1);
      const ny = (d.y - a.y) / (r || 1);
      if (d.scale > 0) {
        const step = (Math.PI * 2) / d.scale;
        let rel = (Math.atan2(a.y - d.y, a.x - d.x) - d.dir) % step;
        if (rel < 0) rel += step;
        if (rel > step / 2) rel -= step;
        const out = (Math.abs(rel) - d.n3 / 2 + 0.06) * r + 0.3;
        if (out <= 0) {
          // safe here: stay in the wedge
          if (gap < 3) {
            mx = my = 0;
          }
          continue;
        }
        const s = rel > 0 ? -1 : 1;
        const tx = -ny * -s;
        const ty = nx * -s;
        if (out / SPEED < eta - 0.05 && !this.blocked(mask, a.x + tx * Math.min(out, 1.5), a.y + ty * Math.min(out, 1.5))) {
          mx = tx;
          my = ty;
          buttons &= ~Btn.Interact;
          continue;
        }
      }
      if (gap > d.n1 * 0.14 + 0.5 || d.t > 0.05) continue;
      // never dash into the void: along the front if there is no floor behind it
      const free = !this.blocked(mask, a.x + nx * 2.5, a.y + ny * 2.5) && !this.blocked(mask, a.x + nx * 4, a.y + ny * 4);
      mx = free ? nx : -nx;
      my = free ? ny : -ny;
      if (!free && this.blocked(mask, a.x - nx * 3, a.y - ny * 3)) {
        mx = -ny;
        my = nx;
      }
      buttons = (buttons & ~Btn.Interact) | Btn.Dash;
    }
    if (a.hp < a.maxHp * 0.5 && this.tick0 % 10 === 0) buttons |= Btn.Potion;
    if (this.dashed) buttons &= ~Btn.Dash;
    this.dashed = (buttons & Btn.Dash) !== 0;
    sim.setInput(this.player, { seq: ++this.seq, mx, my, buttons, ax: 0, ay: 0 });
  }
}

export interface Fight {
  won: boolean;
  time: number;
  phases: number[];
  phaseAt: number[];
  downs: number;
  /** Damage taken per player in multiples of the maximum health. */
  taken: number[];
  attacks: Map<string, number>;
  announces: Map<string, number>;
  /** Hits of the boss nobody announced. */
  unannounced: string[];
  /** Largest single hit as share of the victim's maximum health. */
  worst: number;
  worstBy: string;
  sources: Map<string, number>;
  boss: Actor;
  /** Second body (half, twin), if there was one. */
  sim: GameSimImpl;
  rec: Recorder;
}
export interface FightOpts extends RoomOpts {
  limit?: number;
  smart?: boolean;
  arenaSeed?: number;
}
/** A complete fight in the real arena under the real rules (alone: one 'Letzter Funke'). */
export function fight(bossId: string, team: PlayerLoadout[], o: FightOpts = {}): Fight {
  const layout = arenaOf(bossId, o.arenaSeed ?? 3);
  const sim = mkRoom(team, layout, { downed: 'coop', seed: 11, ...o });
  const w = sim.world;
  const at = layout.tags.boss;
  const boss = spawn(w, bossId, at.x, at.y);
  const rec = new Recorder(sim);
  const bots = team.map((_, i) => new VoidBot(sim, rec, i, o.smart ?? true));
  const def = boss.enemyDef as BossDef;
  const attacks = new Map<string, number>();
  const unannounced: string[] = [];
  const phaseAt: number[] = [];
  const sources = new Map<string, number>();
  const last = new Map<number, number>();
  let worst = 0;
  let worstBy = '';
  let checked = 0;
  let evs = 0;
  let time = 0;
  while (boss.alive && time < (o.limit ?? 600) && w.players.some((q) => q && (q.up || q.autoReviveT > 0))) {
    rec.run(1 / 60, () => {
      for (const b of bots) b.tick(boss);
      for (const e of w.actors) {
        if (e.enemyDef !== def || !e.ai || e.passive) continue;
        const ai = e.ai;
        const cur = ai.state === 1 ? ai.atkIdx : -1;
        if (cur >= 0 && cur !== (last.get(e.id) ?? -1)) attacks.set(def.attacks[cur].id, (attacks.get(def.attacks[cur].id) ?? 0) + 1);
        last.set(e.id, cur);
      }
    });
    for (; evs < rec.events.length; evs++) if (rec.events[evs].t === 'bossPhase') phaseAt.push(time);
    for (; checked < rec.damage.length; checked++) {
      const d = rec.damage[checked];
      const v = w.players.find((q) => q && q.actor.id === d.target);
      if (!v) continue;
      const share = d.amount / v.actor.maxHp;
      const from = w.getActor(d.source);
      const name = from?.enemyDef ? (from.enemyDef === def ? 'boss' : from.enemyDef.id) : 'world';
      const doing = from?.ai && from.enemyDef === def ? (from.ai.state !== 0 && from.ai.atkIdx >= 0 ? def.attacks[from.ai.atkIdx].id : 'late') : 'hit';
      const kind = `${name}:${d.dot ? 'dot' : doing}`;
      if (share > worst) {
        worst = share;
        worstBy = kind;
      }
      sources.set(kind, (sources.get(kind) ?? 0) + share);
      if (from?.enemyDef === def && !d.dot && !d.inZone && !rec.announced(d, 1.3, 0.15, 4)) unannounced.push(`${doing}:${d.amount.toFixed(0)}@${d.t.toFixed(1)}`);
    }
    time += 1 / 60;
  }
  const announces = new Map<string, number>();
  for (const e of rec.events) if (e.t === 'announce') announces.set(e.text, (announces.get(e.text) ?? 0) + 1);
  return {
    won: !boss.alive,
    time,
    phases: rec.events.flatMap((e) => (e.t === 'bossPhase' ? [e.phase] : [])),
    phaseAt,
    downs: w.players.reduce((n, q) => n + (q ? q.downs : 0), 0),
    taken: bots.map((b, i) => b.taken / w.players[i]!.actor.maxHp),
    attacks,
    announces,
    unannounced,
    worst,
    worstBy,
    sources,
    boss,
    sim,
    rec,
  };
}
