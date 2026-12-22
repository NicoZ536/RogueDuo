/**
 * Test kit of the Aschelande: the AI kit plus the region's world content, arenas from the real generator, level-fit
 * characters and a bot that plays the region's fights (winches, shelters, heaps, geysers) with what a player sees.
 */
import '../../../../../src/data/content/world';
import { finalizeRegistry } from '../../../../../src/data/registry';
import type { BossDef } from '../../../../../src/data/types';
import { Btn, Tile, type PlayerLoadout, type RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { TEAM_ENEMY, type Actor } from '../../../../../src/sim/core/entities';
import { BRAZIER_TAGS, WINCH_TAGS, shelterOf, yardOf } from '../../../../../src/sim/regions/aschelande/yard';
import { generateRoom, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { walkMask } from '../../../../../src/sim/world/validate';
import { item } from '../../helpers';
import { DB, Recorder, loadout, mkRoom, setInput, shapeContains, spawn, type RoomOpts, type TeleRec } from '../../ai/kit';

finalizeRegistry();

export * from '../../ai/kit';

export function room(over: Partial<RoomRequest> = {}): RoomLayout {
  return generateRoom({ scene: 'aschelande', region: DB.regions.get('aschelande'), roomType: 'combat', roomId: 1, exits: 2, seed: 1, ...over });
}
const MAIN = new Set(['boss_malgrath']);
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
export class AshBot {
  private seq = 0;
  private live: TeleRec[] = [];
  private seen = 0;
  /** Announcements that took the place of a mark which already followed this player: no surprise any more. */
  private readonly expected = new Set<number>();
  private markedT = -9;
  private evSeen = 0;
  private brandT = -9;
  private brandDir = 0;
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
    /** false: ignores the winches and only uses the shelters. */
    private readonly pulls = true,
  ) {}

  private danger(tl: TeleRec, x: number, y: number): boolean {
    const now = this.sim.time;
    if (!tl.hostile || tl.style === 'soul' || now < tl.t + (this.expected.has(tl.id) ? 0.1 : REACTION)) return false;
    // the pyre covers the yard: that is what winches and shelters are for; shock rings are dashed through
    if ((tl.shape.k === 'circle' || tl.shape.k === 'ring') && tl.shape.r > 12) return false;
    if (this.shock(tl)) return false;
    const f = tl.follow ? this.sim.world.getActor(tl.follow) : null;
    if (f && f.player) return false;
    return shapeContains(tl.shape, f ? f.x : tl.x, f ? f.y : tl.y, tl.dir, x, y, 0.6);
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
    const i = Math.floor(y) * l.w + Math.floor(x);
    return !mask[i] || l.tiles[i] === Tile.Lava;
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
    let my = 0;
    let buttons = 0;
    let urgent = false;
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

    // ── the split mark ──
    const mark = this.live.find((t) => t.hostile && t.style === 'soul' && t.follow > 0);
    if (mark) {
      const marked = w.getActor(mark.follow);
      if (marked && marked !== a) go(marked.x, marked.y, 1.2);
      else if (marked === a && solo) {
        let best: { x: number; y: number } | null = null;
        for (const k of ['heap1', 'heap2', 'heap3', 'heap4']) {
          const h = l.tags[k];
          if (h && (!best || Math.hypot(h.x - a.x, h.y - a.y) < Math.hypot(best.x - a.x, best.y - a.y))) best = h;
        }
        if (best) go(best.x, best.y, 1.4);
      } else if (marked === a && mate?.up) go(mate.actor.x, mate.actor.y, 1.2);
    }

    // ── Malgrath's pyre: winches first, shelter when it gets late ──
    if (boss.enemyDef?.id === 'boss_malgrath') {
      const y = yardOf(boss);
      const c = l.tags.center;
      if (y.casting) {
        urgent = true;
        let sx = a.x;
        let sy = a.y;
        let sd = Infinity;
        for (let i = 0; i < 4; i++) {
          if (!y.lit[i]) continue;
          const b = l.tags[BRAZIER_TAGS[i]];
          const br = Math.hypot(b.x - c.x, b.y - c.y);
          const k = Math.min(11.8, y.outer - 0.8) / br;
          const x = c.x + (b.x - c.x) * k;
          const yy = c.y + (b.y - c.y) * k;
          const d = Math.hypot(x - a.x, yy - a.y);
          if (d < sd) {
            sd = d;
            sx = x;
            sy = yy;
          }
        }
        const late = y.castLeft < sd / SPEED + 1.1;
        const up = [0, 1].filter((i) => y.pulled[i] < now);
        // together: everybody to an own winch, pulled when the partner stands ready; alone: the one the echo does not hold
        let mine = -1;
        if (this.pulls && up.length > 0) mine = solo ? (up.length === 1 ? up[0] : up.sort((i, k) => Math.hypot(l.tags[WINCH_TAGS[i]].x - a.x, l.tags[WINCH_TAGS[i]].y - a.y) - Math.hypot(l.tags[WINCH_TAGS[k]].x - a.x, l.tags[WINCH_TAGS[k]].y - a.y))[0]) : up.includes(this.player) ? this.player : -1;
        const lever = mine >= 0 ? l.tags[WINCH_TAGS[mine]] : null;
        const need = lever ? Math.max(0, Math.hypot(lever.x - a.x, lever.y - a.y) - 1.4) / SPEED + 1.1 : 99;
        buttons = 0;
        if (lever && need < y.castLeft && !(late && shelterOf(w, boss, y, a.x, a.y) >= 0 && need > y.castLeft - 0.3)) {
          if (go(lever.x, lever.y, 1.3)) {
            const other = mate ? l.tags[WINCH_TAGS[1 - mine]] : null;
            const ready = solo || !mate || y.pulled[1 - mine] >= now || (other && Math.hypot(mate.actor.x - other.x, mate.actor.y - other.y) < 2.2) || y.castLeft < 2.5;
            if (ready) buttons = Btn.Interact;
          }
        } else go(sx, sy, 0.4);
      } else if (solo && this.pulls && boss.ai && boss.ai.phase === 2 && y.pulled[0] < now && y.pulled[1] < now) {
        // alone: the echo has to be on a winch before he starts to count
        const def = boss.enemyDef as BossDef;
        const idx = def.attacks.findIndex((k) => k.pattern === 'al_scheiterhaufen');
        if (boss.ai.cds[idx] < 7) {
          const near = Math.hypot(l.tags.lever1.x - a.x, l.tags.lever1.y - a.y) < Math.hypot(l.tags.lever2.x - a.x, l.tags.lever2.y - a.y) ? 'lever1' : 'lever2';
          if (go(l.tags[near].x, l.tags[near].y, 1.3)) buttons = Btn.Interact;
        }
      }
    }

    // ── branded: keep running along the wall, away from everybody, so that the trail stays behind ──
    for (; this.evSeen < this.rec.events.length; this.evSeen++) {
      const e = this.rec.events[this.evSeen];
      if (e.t === 'vfx' && e.fx === 'al_brandmal_mark' && e.ent === a.id) this.brandT = now + 5;
    }
    if (now < this.brandT && !urgent) {
      const c = l.tags.center;
      const ang = Math.atan2(a.y - c.y, a.x - c.x);
      if (this.brandDir === 0) this.brandDir = this.player === 0 ? 1 : -1;
      go(c.x + Math.cos(ang + 0.45 * this.brandDir) * 11, c.y + Math.sin(ang + 0.45 * this.brandDir) * 11, 0.3);
    }

    // ── leave announced shapes ──
    const hot = this.live.filter((t) => this.danger(t, a.x, a.y));
    const burning = !urgent && now > this.brandT && this.inFire(a.x, a.y);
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
          if (this.live.some((t) => this.danger(t, x, y)) || (!urgent && this.inFire(x, y))) continue;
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
      if (left < best / SPEED + 0.35 && best < Infinity && !(urgent && (buttons & Btn.Interact) !== 0 && left > 1)) {
        mx = ox;
        my = oy;
        if (best > left * 5) buttons |= Btn.Dash;
      }
    } else if (l.tiles[Math.floor(a.y) * l.w + Math.floor(a.x)] === Tile.Lava) {
      // standing in fire: the nearest cold cell
      let bd = Infinity;
      for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        const dx = (i % l.w) + 0.5 - a.x;
        const dy = Math.floor(i / l.w) + 0.5 - a.y;
        const d = Math.hypot(dx, dy);
        if (d < bd) {
          bd = d;
          mx = dx / d;
          my = dy / d;
        }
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
  pulls?: boolean;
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
  const bots = team.map((_, i) => new AshBot(sim, rec, i, o.pulls ?? true));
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
        if (ai.atkIdx !== last) attacks.set(def.attacks[ai.atkIdx].id.slice(def.id.length + 1), (attacks.get(def.attacks[ai.atkIdx].id.slice(def.id.length + 1)) ?? 0) + 1);
        last = ai.atkIdx;
      } else if (ai.state !== 1) last = -1;
    });
    for (; checked < rec.damage.length; checked++) {
      const d = rec.damage[checked];
      const v = w.players.find((q) => q && q.actor.id === d.target);
      if (!v) continue;
      worst = Math.max(worst, d.amount / v.actor.maxHp);
      const from = w.getActor(d.source);
      const kind = `${from === boss ? 'boss' : from?.enemyDef ? from.enemyDef.id : 'world'}:${d.dot ? 'dot' : d.inZone ? 'zone' : from === boss ? (boss.ai!.state !== 0 && boss.ai!.atkIdx >= 0 ? def.attacks[boss.ai!.atkIdx].id.slice(def.id.length + 1) : 'late') : 'hit'}`;
      sources.set(kind, (sources.get(kind) ?? 0) + d.amount / v.actor.maxHp);
      if (d.source === boss.id && !d.dot && !d.inZone && !rec.announced(d, 1.3, 0.15, 4)) unannounced.push(`${d.amount.toFixed(0)}@${d.t.toFixed(1)}`);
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
