/**
 * A bot that plays the region's fights with what a player sees (telegraphs, glowing plates, wind shadows, islands) and
 * through inputs and commands only, and `fight`: a complete boss fight in the real arena under the real rules.
 */
import type { BossDef } from '../../../../../src/data/types';
import { Btn, type PlayerLoadout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { mechState } from '../../../../../src/sim/bosses/framework';
import { statusStacks } from '../../../../../src/sim/combat/status';
import { S } from '../../../../../src/sim/core/stats';
import { TEAM_ENEMY, type Actor, type Interactable } from '../../../../../src/sim/core/entities';
import { chewing, inBelly } from '../../../../../src/sim/regions/vergessene_wueste/devourer';
import { swarmOn } from '../../../../../src/sim/regions/vergessene_wueste/mother';
import { stormRaging } from '../../../../../src/sim/regions/vergessene_wueste/state';
import { walkMask } from '../../../../../src/sim/world/validate';
import { DB, Recorder, arenaOf, mkRoom, setInput, shapeContains, spawn, type RoomOpts, type TeleRec } from './kit';

const REACTION = 0.25;
const SPEED = 5;

/** Plays through inputs and commands only; knows positions, telegraphs and the shown state of the arena. */
export class VwBot {
  private seq = 0;
  private live: TeleRec[] = [];
  private seen = 0;
  /** Announcements that took the place of a mark which already followed this player: no surprise any more. */
  private readonly expected = new Set<number>();
  private markedT = -9;
  private evSeen = 0;
  private shy = false;
  private dashed = false;
  private dusty = false;
  private dist = new Int32Array(0);
  private goalCell = -1;
  private built = -99;
  private tick0 = 0;
  downs = 0;
  why = '';
  /** Damage taken (health only). */
  taken = 0;
  private wasDown = false;
  private lastHp = -1;

  constructor(
    private readonly sim: GameSimImpl,
    private readonly rec: Recorder,
    private readonly player: number,
    /** false: never touches a key or syllable plate. */
    private readonly plates = true,
  ) {}

  private danger(tl: TeleRec, x: number, y: number): boolean {
    const now = this.sim.time;
    if (!tl.hostile || tl.style === 'soul' || now < tl.t + (this.expected.has(tl.id) ? 0.1 : REACTION)) return false;
    if (this.shock(tl)) return false;
    const f = tl.follow ? this.sim.world.getActor(tl.follow) : null;
    if (f && f.player) return false;
    return shapeContains(tl.shape, f ? f.x : tl.x, f ? f.y : tl.y, tl.dir, x, y, tl.dur > 60 ? 0.3 : 0.6);
  }
  /** Shock rings race outwards after their announcement: speed of the ring, 0 for everything else. */
  private shock(tl: TeleRec): number {
    if (tl.shape.k !== 'ring' || tl.shape.r - tl.shape.inner < 4 || tl.style === 'hazard') return 0;
    for (const e of this.sim.world.actors) {
      if (!e.enemyDef) continue;
      for (const k of e.enemyDef.attacks) {
        const r = k.params.ringRadius ?? k.params.radius;
        const v = k.params.ringSpeed ?? k.params.speed;
        if (r !== undefined && v !== undefined && Math.abs(r - tl.shape.r) < 0.01) return v;
      }
    }
    return 0;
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
  /** Direction towards the goal around walls, props and lava. */
  private steer(a: Actor, gx: number, gy: number, mask: Uint8Array): [number, number] {
    const l = this.sim.world.layout;
    const d = Math.hypot(gx - a.x, gy - a.y) || 1;
    // straight line free?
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

  /** Alone: does the soul echo already stand on this plate (0 / 1 of the wanted pair)? */
  private echoed(boss: Actor, id: string, k: number): boolean {
    return mechState(boss, id === 'boss_sandverschlinger' ? 'vw_name_syllables' : 'vw_key_plates').n[k * 2 + 1] > this.sim.time + 0.05;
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
    const mask = walkMask(l);
    // nobody walks through burning ground on purpose
    for (const z of w.zones) {
      if (!z.active || z.team !== TEAM_ENEMY || z.def.shape !== 'circle' || !z.def.enemyTick) continue;
      const r = z.radius + 0.3;
      for (let cy = Math.max(0, Math.floor(z.y - r)); cy <= Math.min(l.h - 1, z.y + r); cy++) for (let cx = Math.max(0, Math.floor(z.x - r)); cx <= Math.min(l.w - 1, z.x + r); cx++) if ((cx + 0.5 - z.x) ** 2 + (cy + 0.5 - z.y) ** 2 < r * r) mask[cy * l.w + cx] = 0;
    }
    const solo = w.playerCount() < 2;
    const mate = w.players[1 - this.player];
    let mx = 0;
    this.why = '';
    let my = 0;
    let buttons = 0;
    const go = (x: number, y: number, stop: number): boolean => {
      const d = Math.hypot(x - a.x, y - a.y);
      if (d <= stop) {
        mx = my = 0;
        return true;
      }
      [mx, my] = this.steer(a, x, y, mask);
      return false;
    };

    // ── fight ──
    const melee = p.slots[0]!.ab!.tags.includes('melee');
    let foe = boss;
    let fd = Math.hypot(boss.x - a.x, boss.y - a.y) - boss.radius;
    for (const e of w.actors) {
      if (!e.alive || e.team !== TEAM_ENEMY || e === boss || !e.targetable) continue;
      const d = Math.hypot(e.x - a.x, e.y - a.y);
      if (d < 3 && d < fd) {
        foe = e;
        fd = d;
      }
    }
    // badly hurt: out of his reach until the next potion
    this.shy = a.hp < a.maxHp * (this.shy ? 0.6 : 0.4);
    const want = this.shy ? 10 : melee ? 1.3 : 7;
    if (fd > want) go(foe.x, foe.y, 0.5);
    else if ((!melee || this.shy) && fd < (this.shy ? 8.5 : 5)) {
      // give ground towards the side with the most room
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
    if (fd < (melee ? 3 : 9)) for (let s = 1; s <= 5; s++) if (s !== 4 && sim.hud(this.player).slots[s]!.usable) sim.command(this.player, { c: 'cast', slot: s });

    // ── a partner on the ground ──
    if (mate && mate.actor.downed && !mate.dead && !this.inFire(mate.actor.x, mate.actor.y)) {
      if (go(mate.actor.x, mate.actor.y, 1.3)) buttons = Btn.Interact;
    }

    // ── the desert's own rules ──
    let ax = 0;
    let ay = 0;
    const id = boss.enemyDef!.id;
    const mateUp = !!mate && mate.up;
    if (chewing(w)) {
      if (!inBelly(w, this.player)) {
        // the partner is inside: into the glowing throat
        const r = boss.radius + (melee ? 1.2 : 5);
        go(boss.x + Math.cos(boss.facing) * r, boss.y + Math.sin(boss.facing) * r, 0.6);
        buttons |= Btn.Attack;
      } else {
        let bd = Infinity;
        for (const e of w.actors) {
          if (!e.alive || e.team !== TEAM_ENEMY || e === boss) continue;
          const d = Math.hypot(e.x - a.x, e.y - a.y);
          if (d < bd) {
            bd = d;
            if (melee && d > 1.4) go(e.x, e.y, 1.2);
          }
        }
        buttons |= Btn.Attack;
      }
    }
    // Beschrieben: the partner strikes the swarm off, alone it burns in the torch lane
    const marked = swarmOn(w);
    if (marked === this.player && !mateUp && l.tags.torch1) {
      const t1 = l.tags.torch1;
      const t5 = l.tags.torch5;
      const y = Math.min(Math.max(a.y, Math.min(t1.y, t5.y) + 1), Math.max(t1.y, t5.y) - 1);
      const side = a.x < t1.x ? -1 : 1;
      if (Math.abs(a.x - t1.x) < 2 && Math.abs(y - a.y) < 0.6) {
        mx = -side;
        my = 0;
        if (Math.abs(a.x - t1.x) < 1.6) buttons |= Btn.Dash;
      } else go(t1.x + side * 1.3, y, 0.2);
    } else if (marked === this.player && mateUp) {
      if (Math.hypot(mate!.actor.x - a.x, mate!.actor.y - a.y) > 3) go(mate!.actor.x, mate!.actor.y, 2);
    } else if (marked >= 0 && mateUp && marked !== this.player) {
      const m = mate!.actor;
      if (go(m.x, m.y, melee ? 1.9 : 6)) {
        ax = (m.x - a.x) / (Math.hypot(m.x - a.x, m.y - a.y) || 1);
        ay = (m.y - a.y) / (Math.hypot(m.x - a.x, m.y - a.y) || 1);
        buttons |= Btn.Attack;
      }
    }
    // the vortex: near the islands, the melee fighter goes back when the sand gets heavy
    const isles = this.rec.teles.filter((t) => !t.hostile && t.style === 'soul' && t.shape.k === 'circle' && now < t.end && now < t.t + t.dur);
    if (isles.length > 0) {
      const sand = statusStacks(a, 'sanded');
      this.dusty = sand >= (this.dusty ? 1 : 3);
      if (!melee || this.dusty || this.shy) {
        let best = isles[0];
        for (const t of isles) if (Math.hypot(t.x - a.x, t.y - a.y) < Math.hypot(best.x - a.x, best.y - a.y)) best = t;
        go(best.x, best.y, 1.8);
      }
    }
    // plates: key plates and syllables look the same to the feet
    if (this.plates && !chewing(w)) {
      const want: Interactable[] = [];
      if (id === 'boss_sandverschlinger') {
        const st = mechState(boss, 'vw_name_syllables');
        if (st.step === 1) for (let k = 0; k < 2; k++) for (const it of w.interactables) if (it.highlight && it.state === (st.n[5] < 1 ? 1 : 3) + k) want.push(it);
      } else for (const it of w.interactables) if (it.active && it.highlight && it.tag.startsWith('key')) want.push(it);
      if (want.length === 2) {
        let mine = want[this.player];
        if (!mateUp) {
          // alone: the echo takes the nearer one first
          const free = want.filter((it) => !it.on || Math.hypot(it.x - a.x, it.y - a.y) < 1.4);
          const held = want.find((it) => it.on && Math.hypot(it.x - a.x, it.y - a.y) >= 1.4);
          const here = want.find((it) => Math.hypot(it.x - a.x, it.y - a.y) < 1.4);
          const other = here ? want[1 - want.indexOf(here)] : null;
          if (held) mine = want[1 - want.indexOf(held)];
          else if (here && other && this.echoed(boss, id, want.indexOf(here))) mine = other;
          else mine = here ?? free.sort((p1, p2) => Math.hypot(p1.x - a.x, p1.y - a.y) - Math.hypot(p2.x - a.x, p2.y - a.y))[0] ?? want[0];
        } else if (Math.hypot(want[0].x - a.x, want[0].y - a.y) + Math.hypot(want[1].x - mate!.actor.x, want[1].y - mate!.actor.y) > Math.hypot(want[1].x - a.x, want[1].y - a.y) + Math.hypot(want[0].x - mate!.actor.x, want[0].y - mate!.actor.y) + 0.01) mine = want[1];
        else if (Math.hypot(want[0].x - a.x, want[0].y - a.y) + Math.hypot(want[1].x - mate!.actor.x, want[1].y - mate!.actor.y) < Math.hypot(want[1].x - a.x, want[1].y - a.y) + Math.hypot(want[0].x - mate!.actor.x, want[0].y - mate!.actor.y) - 0.01) mine = want[0];
        go(mine.x, mine.y, 0.5);
        this.why = `plate steer ${mx.toFixed(1)},${my.toFixed(1)} v${Math.hypot(a.vx ?? 0, a.vy ?? 0).toFixed(1)} sp${a.stats[S.moveSpeed].toFixed(1)} cc${a.cc} cell${this.blocked(mask, a.x, a.y)} dist${this.dist[Math.floor(a.y) * l.w + Math.floor(a.x)]} ${want.indexOf(mine)} ${want.map((q) => Math.hypot(q.x - a.x, q.y - a.y).toFixed(1) + q.on)}`;
      }
    }
    // a storm: into the lee
    if (stormRaging(w) && !inBelly(w, this.player)) {
      const lee = this.rec.teles.filter((t) => !t.hostile && t.shape.k === 'rect' && now < t.end && now < t.t + t.dur);
      let bd = Infinity;
      let bx = a.x;
      let by = a.y;
      for (const t of lee) {
        if (t.shape.k !== 'rect') continue;
        for (let k = 1; k <= 3; k++) {
          const x = t.x + Math.cos(t.dir) * ((t.shape.len * k) / 4);
          const y = t.y + Math.sin(t.dir) * ((t.shape.len * k) / 4);
          const d = Math.hypot(x - a.x, y - a.y);
          if (d < bd && !this.blocked(mask, x, y)) {
            bd = d;
            bx = x;
            by = y;
          }
        }
      }
      if (bd < Infinity) go(bx, by, 0.3);
    }

    // ── leave announced shapes ──
    const hot = this.live.filter((t) => this.danger(t, a.x, a.y));
    const burning = this.inFire(a.x, a.y);
    if (chewing(w) && inBelly(w, this.player)) {
      // nothing to dodge in there
    } else if (hot.length > 0 || burning) {
      let best = Infinity;
      let ox = 0;
      let oy = 0;
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2;
        const cx = Math.cos(ang);
        const cy = Math.sin(ang);
        for (let d = 0.5; d <= 7; d += 0.5) {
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
      // long marks stay dangerous all the time (the maw): out of them at once
      for (const t of hot) left = Math.min(left, (t.shape.k === 'cone' && t.dur > 2.2) || t.dur > 60 ? 0 : t.t + t.dur - now);
      this.why += ` hot ${hot.map((t) => t.shape.k + (t.t + t.dur - now).toFixed(1))} b${burning} best${best} left${left.toFixed(1)}`;
      if (left < best / SPEED + 0.35 && best < Infinity) {
        mx = ox;
        my = oy;
        if (best > left * 5) buttons |= Btn.Dash;
      }
    }
    // ── through the shock rings ──
    for (const t of this.rec.teles.slice(-24)) {
      const v = this.shock(t);
      const t0 = Math.min(t.end, t.t + t.dur);
      if (v <= 0 || now < t0 || t.shape.k !== 'ring') continue;
      const front = t.shape.inner + v * (now - t0);
      const d = Math.hypot(a.x - t.x, a.y - t.y);
      if (front > t.shape.r || front > d || d - front > v * 0.16 + 0.6) continue;
      mx = (t.x - a.x) / (d || 1);
      my = (t.y - a.y) / (d || 1);
      buttons |= Btn.Dash;
    }
    // potion and dash react to the press, not to the held button
    if (a.hp < a.maxHp * 0.5 && this.tick0 % 10 === 0) buttons |= Btn.Potion;
    // a dash through broken glass draws blood
    if (w.zones.some((z) => z.active && z.tags.includes('glass_shards') && Math.hypot(z.x - a.x, z.y - a.y) < z.radius + 2)) buttons &= ~Btn.Dash;
    if (this.dashed) buttons &= ~Btn.Dash;
    this.dashed = (buttons & Btn.Dash) !== 0;
    sim.setInput(this.player, { seq: ++this.seq, mx, my, buttons, ax, ay });
  }
}

export interface Fight {
  won: boolean;
  time: number;
  phases: number[];
  /** Seconds in which the boss could be hit. */
  open: number;
  /** Time at which each phase began. */
  phaseAt: number[];
  downs: number;
  /** Damage taken per player in multiples of their maximum health. */
  taken: number[];
  attacks: Map<string, number>;
  announces: Map<string, number>;
  /** Hits of the boss nobody announced. */
  unannounced: string[];
  /** Largest single hit as share of the victim's maximum health. */
  worst: number;
  /** Damage by source, in multiples of the victim's maximum health. */
  sources: Map<string, number>;
  boss: Actor;
  sim: GameSimImpl;
  rec: Recorder;
}
export interface FightOpts extends RoomOpts {
  limit?: number;
  plates?: boolean;
  arenaSeed?: number;
}
/**
 * A complete fight in the real arena under the real rules: alone there is one 'Letzter Funke' (the second down ends the
 * fight), in co-op somebody has to revive.
 */
export function fight(bossId: string, team: PlayerLoadout[], o: FightOpts = {}): Fight {
  const layout = arenaOf(bossId, o.arenaSeed ?? 3);
  const sim = mkRoom(team, layout, { downed: 'coop', seed: 11, ...o });
  const w = sim.world;
  const at = layout.tags.boss;
  const boss = spawn(w, bossId, at.x, at.y);
  const rec = new Recorder(sim);
  const bots = team.map((_, i) => new VwBot(sim, rec, i, o.plates ?? true));
  const def = boss.enemyDef as BossDef;
  const attacks = new Map<string, number>();
  const unannounced: string[] = [];
  const phaseAt: number[] = [];
  const sources = new Map<string, number>();
  const belly = layout.tags.belly;
  let worst = 0;
  let last = -1;
  let checked = 0;
  let time = 0;
  let evs = 0;
  let open = 0;
  while (boss.alive && time < (o.limit ?? 600) && w.players.some((q) => q && (q.up || q.autoReviveT > 0))) {
    rec.run(1 / 60, () => {
      for (const b of bots) b.tick(boss);
      const ai = boss.ai!;
      if (ai.state === 1 && ai.atkIdx >= 0) {
        if (ai.atkIdx !== last) attacks.set(def.attacks[ai.atkIdx].id, (attacks.get(def.attacks[ai.atkIdx].id) ?? 0) + 1);
        last = ai.atkIdx;
      } else if (ai.state !== 1) last = -1;
    });
    for (; checked < rec.damage.length; checked++) {
      const d = rec.damage[checked];
      const v = w.players.find((q) => q && q.actor.id === d.target);
      if (!v) continue;
      worst = Math.max(worst, d.amount / v.actor.maxHp);
      const from = w.getActor(d.source);
      const kind = `${from === boss ? 'boss' : from?.enemyDef ? from.enemyDef.id : 'world'}:${d.dot ? 'dot' : d.inZone ? `zone ${belly && Math.hypot(d.x - belly.x, d.y - belly.y) < 6 ? 'belly' : w.zones.filter((z) => z.active && z.team === TEAM_ENEMY && Math.hypot(z.x - d.x, z.y - d.y) <= z.radius + 0.6).map((z) => z.def.id.replace('vw_zone_', '')).slice(0, 2).join('+')}` : belly && Math.hypot(d.x - belly.x, d.y - belly.y) < 6 ? 'belly' : stormRaging(w) ? 'storm' : from === boss ? (boss.ai!.state !== 0 && boss.ai!.atkIdx >= 0 ? def.attacks[boss.ai!.atkIdx].id : 'late') : 'hit'}`;
      if (process.env.AMT) { const k2 = `P${boss.ai!.phase + 1} ${(d.amount / v.actor.maxHp).toFixed(3)} ${d.dot ? 'dot' : ''}`; (globalThis as any).AMT ??= new Map(); (globalThis as any).AMT.set(k2, ((globalThis as any).AMT.get(k2) ?? 0) + 1); }
      if (process.env.DBG && d.inZone && from === boss) console.log('#d', d.t.toFixed(2), d.target, d.amount.toFixed(0), d.x.toFixed(1), d.y.toFixed(1), kind.slice(5), 'st', boss.ai!.state, def.attacks[boss.ai!.atkIdx]?.id, boss.ai!.stateT?.toFixed(2));
      sources.set(kind, (sources.get(kind) ?? 0) + d.amount / v.actor.maxHp);
      if (d.source === boss.id && !d.dot && !d.inZone && !stormRaging(w) && !(belly && Math.hypot(d.x - belly.x, d.y - belly.y) < 6) && !rec.announced(d, 1.3, 0.15, 4)) unannounced.push(`${d.amount.toFixed(0)}@${d.t.toFixed(1)}:${boss.ai!.atkIdx >= 0 ? def.attacks[boss.ai!.atkIdx].id : ''}/${boss.ai!.state} ${(Math.hypot(d.x - boss.x, d.y - boss.y) - boss.radius).toFixed(1)}`);
    }
    for (; evs < rec.events.length; evs++) if (rec.events[evs].t === 'bossPhase') phaseAt.push(Math.round(time));
    if (process.env.TRACE && Math.floor(time * 2) !== Math.floor((time - 1 / 60) * 2) && time > Number(process.env.TRACE) && time < Number(process.env.TRACE) + 60) { const q = w.players[0]!; console.log('#t', time.toFixed(1), def.attacks[boss.ai!.atkIdx]?.id, boss.ai!.state, boss.targetable, 'd', (Math.hypot(q.actor.x - boss.x, q.actor.y - boss.y) - boss.radius).toFixed(1), 'hp', (boss.hp / boss.maxHp).toFixed(3), q.actor.x.toFixed(1), q.actor.y.toFixed(1), bots[0].why, w.props.filter((k) => k.active && Math.hypot(k.x - q.actor.x, k.y - q.actor.y) < k.radius + 1).map((k) => k.def.id + k.x.toFixed(1) + ',' + k.y.toFixed(1) + 'r' + k.radius).join(), w.layout.props.filter((k) => Math.hypot(k.x - q.actor.x, k.y - q.actor.y) < DB.props.get(k.def).radius * k.scale + 0.6).map((k) => k.def + k.x.toFixed(1) + ',' + k.y.toFixed(1)).join(), 'kx', q.actor.kx.toFixed(1), 'cast', q.cast.state, JSON.stringify(sim.world.layout.tiles.slice(33 * 52 + 24, 33 * 52 + 31)), [...q.actor.buffs ?? []].map((k: { id?: string }) => k.id).join()); }
    if (boss.targetable) open += 1 / 60;
    time += 1 / 60;
  }
  const announces = new Map<string, number>();
  for (const e of rec.events) {
    if (e.t === 'announce') announces.set(e.text, (announces.get(e.text) ?? 0) + 1);
  }
  return {
    won: !boss.alive,
    time,
    phases: rec.events.flatMap((e) => (e.t === 'bossPhase' ? [e.phase] : [])),
    phaseAt,
    open,
    downs: w.players.reduce((n, q) => n + (q ? q.downs : 0), 0),
    taken: bots.map((b, i) => b.taken / w.players[i]!.actor.maxHp),
    attacks,
    announces,
    unannounced,
    worst,
    sources,
    boss,
    sim,
    rec,
  };
}
