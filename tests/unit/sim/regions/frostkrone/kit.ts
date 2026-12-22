/**
 * Test kit of the Frostkrone: the AI kit plus the region's world content, arenas from the real generator, level-fit
 * characters and a bot that plays the region's fights (braziers, ice prisons, gaze, breaking floor) with what a player
 * sees: positions, telegraphs, announcements and the state of the bowls.
 */
import '../../../../../src/data/content/world';
import { finalizeRegistry } from '../../../../../src/data/registry';
import type { BossDef } from '../../../../../src/data/types';
import { Btn, type PlayerLoadout, type RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { TEAM_ENEMY, type Actor } from '../../../../../src/sim/core/entities';
import '../../../../../src/sim/regions/frostkrone';
import { fireTask } from '../../../../../src/sim/regions/frostkrone/fires';
import { BLOCK, imprisoned } from '../../../../../src/sim/regions/frostkrone/prison';
import { coldOf, coverRay, fkRoom, isLit, litBrazierNear, tallProps } from '../../../../../src/sim/regions/frostkrone/room';
import { generateRoom, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { walkMask } from '../../../../../src/sim/world/validate';
import { item } from '../../helpers';
import { DB, Recorder, loadout, mkRoom, setInput, shapeContains, spawn, type RoomOpts, type TeleRec } from '../../ai/kit';

finalizeRegistry();

export * from '../../ai/kit';

export function room(over: Partial<RoomRequest> = {}): RoomLayout {
  return generateRoom({ scene: 'frostkrone', region: DB.regions.get('frostkrone'), roomType: 'combat', roomId: 1, exits: 2, seed: 1, ...over });
}
const MAIN = new Set(['boss_ylvara']);
export function arenaOf(bossId: string, seed = 3): RoomLayout {
  const def = DB.enemies.get(bossId) as BossDef;
  return room({ roomType: MAIN.has(bossId) ? 'boss' : 'miniboss', arena: def.arena, exits: 1, seed });
}

/**
 * Level-fit character after docs/BALANCE.md §3.2: weapon, damage growth, +80 % health until level 60 and the armour of
 * its item slots. No talents, no resistances, no boons.
 */
export function fighter(classId: 'vernichter' | 'arkanistin', level: number): PlayerLoadout {
  const family = DB.classes.get(classId).weapons[0];
  const base = `t_weapon_${family}`;
  if (!DB.itemBases.has(base)) DB.itemBases.add({ id: base, name: base, kind: 'weapon', weaponFamily: family, implicit: [], icon: '' });
  return loadout(classId, {
    level,
    items: [
      item(base, {
        ilvl: level,
        implicit: [
          { stat: 'weaponDamage', op: 'add', value: 8 + 2.75 * (level - 1) },
          { stat: 'power', op: 'add', value: 0.022 * (level - 1) },
          { stat: 'maxHp', op: 'more', value: (0.8 / 59) * (level - 1) },
          { stat: 'armor', op: 'add', value: 2 * (level - 1) },
          { stat: 'potionCharges', op: 'add', value: 3 },
        ],
      }),
    ],
  });
}

const REACTION = 0.25;
const SPEED = 5;

/** Plays through inputs and commands only; knows positions, telegraphs and the shown state of the arena. */
export class FrostBot {
  private seq = 0;
  private live: TeleRec[] = [];
  private seen = 0;
  /** Announcements that took the place of a mark which already followed this player: no surprise any more. */
  private readonly expected = new Set<number>();
  private markedT = -9;
  private freezing = false;
  private gazeSide = 0;
  private shy = false;
  private dashed = false;
  private dist = new Int32Array(0);
  private goalCell = -1;
  private built = -99;
  private tick0 = 0;
  downs = 0;
  /** Damage taken (health only). */
  taken = 0;
  private wasDown = false;
  private lastHp = -1;

  constructor(
    private readonly sim: GameSimImpl,
    private readonly rec: Recorder,
    private readonly player: number,
    /** false: never touches a brazier. */
    private readonly fires = true,
  ) {}

  private danger(tl: TeleRec, x: number, y: number): boolean {
    const now = this.sim.time;
    if (!tl.hostile || tl.style === 'soul' || now < tl.t + (this.expected.has(tl.id) ? 0.1 : REACTION)) return false;
    // the storm covers the hall and shock rings are dashed through
    if (tl.shape.k === 'circle' && tl.shape.r > 12) return false;
    if (tl.shape.k === 'ring' && tl.shape.inner < 5 && tl.shape.r - tl.shape.inner > 4) return false;
    const f = tl.follow ? this.sim.world.getActor(tl.follow) : null;
    if (f && f.player) return false;
    return shapeContains(tl.shape, f ? f.x : tl.x, f ? f.y : tl.y, tl.dir, x, y, 0.6);
  }
  /** Rings that race through the room once their announcement is over: radius r0 + v · (time since t0). */
  private fronts: { x: number; y: number; r0: number; v: number; t0: number; max: number }[] = [];
  private watchFront(t: TeleRec): void {
    if (t.shape.k !== 'ring' || t.shape.inner >= 5 || t.shape.r - t.shape.inner <= 4) return;
    const add = (r0: number, v: number, t0: number, max: number): void => void this.fronts.push({ x: t.x, y: t.y, r0, v, t0, max });
    for (const e of this.sim.world.actors) {
      if (!e.enemyDef || Math.hypot(e.x - t.x, e.y - t.y) > 4) continue;
      for (const k of e.enemyDef.attacks) {
        const p = k.params;
        if (k.pattern === 'fk_twin_rings' && p.outerRadius === t.shape.r) {
          add(t.shape.inner, p.speedOut, t.t, t.shape.r);
          add(t.shape.r, -p.speedIn, t.t + (p.delayIn ?? 0.4), t.shape.r);
          return;
        }
        if (k.pattern === 'fk_icicle_slam' && p.radius === t.shape.r) return add(t.shape.inner, p.ringSpeed, t.t + t.dur, t.shape.r);
        if (k.pattern === 'fk_wiegenlied') return add(0, 12, t.t + t.dur, 36);
      }
    }
  }
  private inFire(x: number, y: number): boolean {
    for (const z of this.sim.world.zones) if (z.active && z.team === TEAM_ENEMY && z.def.shape === 'circle' && z.def.enemyTick && Math.hypot(z.x - x, z.y - y) < z.radius + 0.4) return true;
    return false;
  }
  private blocked(mask: Uint8Array, x: number, y: number): boolean {
    const l = this.sim.world.layout;
    const i = Math.floor(y) * l.w + Math.floor(x);
    return !mask[i];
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
  /** Direction towards the goal around walls and props. */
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
      this.watchFront(t);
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
    // what has been smashed no longer stands in the way
    const mask = walkMask({ ...l, props: l.props.filter((q) => q.ent === 0 || !w.deadProps.has(q.ent)) });
    // nobody walks through burning ground on purpose
    for (const z of w.zones) {
      if (!z.active || z.team !== TEAM_ENEMY || z.def.shape !== 'circle' || !z.def.enemyTick) continue;
      const r = z.radius + 0.3;
      for (let cy = Math.max(0, Math.floor(z.y - r)); cy <= Math.min(l.h - 1, z.y + r); cy++) for (let cx = Math.max(0, Math.floor(z.x - r)); cx <= Math.min(l.w - 1, z.x + r); cx++) if ((cx + 0.5 - z.x) ** 2 + (cy + 0.5 - z.y) ** 2 < r * r) mask[cy * l.w + cx] = 0;
    }
    const solo = w.playerCount() < 2;
    const mate = w.players[1 - this.player];
    let mx = 0;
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
      if (!e.alive || e.team !== 1 || e === boss || !e.targetable) continue;
      const d = Math.hypot(e.x - a.x, e.y - a.y);
      if (d < 3 && d < fd) {
        foe = e;
        fd = d;
      }
    }
    // badly hurt: out of his reach until the next potion (without one hiding only drags it out)
    this.shy = p.potions > 0 && a.hp < a.maxHp * (this.shy ? 0.6 : 0.4);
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

    // ── caught in the ice: the partner breaks the block, alone one struggles out ──
    if (imprisoned(w, a.id)) {
      setInput(sim, this.player, 0, 0, 0);
      sim.setInput(this.player, { seq: ++this.seq, mx: 0, my: 0, buttons: solo && this.tick0 % 12 < 3 ? Btn.Dash : 0, ax: 0, ay: 0 });
      return;
    }
    const block = w.actors.find((e) => e.alive && e.enemyDef?.id === BLOCK);
    if (block) {
      const d = Math.hypot(block.x - a.x, block.y - a.y) - block.radius;
      buttons = d < (melee ? 2.2 : 9) ? Btn.Attack : 0;
      if (d > (melee ? 1 : 6)) go(block.x, block.y, 0.4);
      else mx = my = 0;
    }

    // ── fires ──
    const r = fkRoom(w);
    const task = fireTask(w);
    if (task.on && this.fires && !block) {
      const free = (i: number): boolean => !!r.braziers[i] && r.relightAt[i] !== Infinity;
      const at = (i: number): Actor => r.braziers[i] as unknown as Actor;
      let mine = -1;
      if (solo || !mate?.up) {
        for (const p of task.pairs) if (free(p[0]) && free(p[1])) for (const i of p) if (mine < 0 || Math.hypot(at(i).x - a.x, at(i).y - a.y) < Math.hypot(at(mine).x - a.x, at(mine).y - a.y)) mine = i;
      } else {
        const m = mate.actor;
        let bd = Infinity;
        for (const p of task.pairs) {
          if (!free(p[0]) || !free(p[1])) continue;
          for (const [i, k] of [p, [p[1], p[0]]] as [number, number][]) {
            const first = this.player === 0 ? a : m;
            const second = this.player === 0 ? m : a;
            const d = Math.max(Math.hypot(at(i).x - first.x, at(i).y - first.y), Math.hypot(at(k).x - second.x, at(k).y - second.y));
            if (d < bd) {
              bd = d;
              mine = this.player === 0 ? i : k;
            }
          }
        }
      }
      if (task.first >= 0 && mine >= 0) mine = solo ? task.first : this.player === 0 ? task.first : task.second;
      if (mine >= 0) {
        buttons &= ~(Btn.Attack | Btn.Interact);
        if (go(at(mine).x, at(mine).y, 1.5)) {
          const other = task.pairs.find((p) => p.includes(mine))!;
          const o = at(other[0] === mine ? other[1] : other[0]);
          const ready = solo || !mate?.up || Math.hypot(mate.actor.x - o.x, mate.actor.y - o.y) < 2.4 || (o as unknown as { on: boolean }).on;
          if (ready && !isLit(r, mine)) buttons |= Btn.Interact;
        }
      }
    } else if (r.hasCold && this.fires && !block) {
      // warm up in time
      const cold = coldOf(w, this.player);
      this.freezing = cold > (this.freezing ? 25 : 60);
      if (this.freezing) {
        const k = litBrazierNear(w, a.x, a.y, 40);
        if (k >= 0 && Math.hypot(r.braziers[k]!.x - a.x, r.braziers[k]!.y - a.y) > 4) go(r.braziers[k]!.x, r.braziers[k]!.y, 3.6);
        else if (k < 0 && mate?.up && Math.hypot(mate.actor.x - a.x, mate.actor.y - a.y) > 4.2 && !r.braziers.some((q) => q?.usable)) {
          // no fire left: huddle together, the ranged one gives way
          if (!melee || !w.players[1 - this.player]!.slots[0]!.ab!.tags.includes('melee')) go(mate.actor.x, mate.actor.y, 3.5);
        } else if (k < 0) for (let i = 0; i < r.brazierCount; i++) if (r.braziers[i]?.usable && go(r.braziers[i]!.x, r.braziers[i]!.y, 1.5)) buttons = Btn.Interact;
      }
    }

    // ── the gaze and the ragged storm of shards: run round her faster than she turns ──
    const atk = boss.ai && boss.ai.state !== 0 && boss.ai.atkIdx >= 0 ? boss.enemyDef!.attacks[boss.ai.atkIdx] : null;
    if (atk?.pattern === 'fk_gefrierblick' || (atk?.pattern === 'burst' && boss.ai!.state < 3)) {
      const c = Math.cos(boss.ai!.aimDir);
      const n = Math.sin(boss.ai!.aimDir);
      const dx = a.x - boss.x;
      const dy = a.y - boss.y;
      const dist = Math.hypot(dx, dy);
      const covered = coverRay(w, boss.x, boss.y, Math.atan2(dy, dx), dist) < dist - 0.3;
      const lat = -dx * n + dy * c;
      // behind something tall if it is close, otherwise round her faster than she turns
      let gx = 0;
      let gy = 0;
      let gd = 7;
      for (const q of tallProps(w)) {
        const ang = Math.atan2(q.y - boss.y, q.x - boss.x);
        const off = w.propRadius(q.def) * q.scale + 0.8;
        const x = q.x + Math.cos(ang) * off;
        const y = q.y + Math.sin(ang) * off;
        const d = Math.hypot(x - a.x, y - a.y);
        if (d >= gd || this.blocked(mask, x, y)) continue;
        gd = d;
        gx = x;
        gy = y;
      }
      if (gd < 7 && dist > 5) go(gx, gy, 0.25);
      else if (!covered && dx * c + dy * n > -0.5 && Math.abs(lat) < 3.5) {
        if (this.gazeSide === 0) this.gazeSide = lat >= 0 ? 1 : -1;
        const r = dist > 5 ? Math.max(4, dist - 1) : Math.max(2, dist);
        const ang = Math.atan2(dy, dx) + this.gazeSide * 0.7;
        const x = boss.x + Math.cos(ang) * r;
        const y = boss.y + Math.sin(ang) * r;
        if (this.blocked(mask, x, y)) this.gazeSide = -this.gazeSide;
        else go(x, y, 0.2);
      }
    } else this.gazeSide = 0;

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
      for (const t of hot) left = Math.min(left, t.t + t.dur - now);
      if (left < best / SPEED + 0.35 && best < Infinity) {
        buttons &= ~Btn.Interact;
        mx = ox;
        my = oy;
        if (best > left * 5) buttons |= Btn.Dash;
      }
    }
    // ── through the shock rings ──
    this.fronts = this.fronts.filter((f) => now < f.t0 + f.max / Math.abs(f.v) + 0.2);
    for (const f of this.fronts) {
      if (now < f.t0) continue;
      const front = f.r0 + f.v * (now - f.t0);
      const d = Math.hypot(a.x - f.x, a.y - f.y);
      const gap = f.v > 0 ? d - front : front - d;
      if (front < 0 || front > f.max || gap < 0 || gap > Math.abs(f.v) * 0.16 + 0.6) continue;
      const s = f.v > 0 ? 1 : -1;
      mx = (s * (f.x - a.x)) / (d || 1);
      my = (s * (f.y - a.y)) / (d || 1);
      buttons = (buttons & ~Btn.Interact) | Btn.Dash;
    }
    // potion and dash react to the press, not to the held button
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
  fires?: boolean;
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
  const bots = team.map((_, i) => new FrostBot(sim, rec, i, o.fires ?? true));
  const def = boss.enemyDef as BossDef;
  const attacks = new Map<string, number>();
  const unannounced: string[] = [];
  const phaseAt: number[] = [];
  const sources = new Map<string, number>();
  let worst = 0;
  let last = -1;
  let checked = 0;
  let time = 0;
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
      const kind = `${from === boss ? 'boss' : from?.enemyDef ? from.enemyDef.id : 'world'}:${d.dot ? 'dot' : from === boss ? (boss.ai!.state !== 0 && boss.ai!.atkIdx >= 0 ? def.attacks[boss.ai!.atkIdx].id : 'late') : 'hit'}`;
      sources.set(kind, (sources.get(kind) ?? 0) + d.amount / v.actor.maxHp);
      if (d.source === boss.id && !d.dot && !d.inZone && !rec.announced(d, 1.3, 0.15, 4)) unannounced.push(`${kind.slice(5)}:${d.amount.toFixed(0)}@${d.t.toFixed(1)}`);
    }
    time += 1 / 60;
  }
  const announces = new Map<string, number>();
  for (const e of rec.events) {
    if (e.t === 'announce') announces.set(e.text, (announces.get(e.text) ?? 0) + 1);
    if (e.t === 'bossPhase') phaseAt.push(0);
  }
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
    sources,
    boss,
    sim,
    rec,
  };
}
