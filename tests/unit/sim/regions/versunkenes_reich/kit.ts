/**
 * Test kit of the Versunkenes Königreich: the AI kit plus the region's world content, arenas of the real generator,
 * level-fit characters and a bot that plays the region's fights (wheels, plates, platforms, the grab) with what a
 * player sees: positions, telegraphs, zones, highlighted levers.
 */
import '../../../../../src/data/content/world';
import { finalizeRegistry } from '../../../../../src/data/registry';
import type { BossDef } from '../../../../../src/data/types';
import { Btn, Tile, type PlayerLoadout, type RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { CC, TEAM_ENEMY, type Actor, type Interactable } from '../../../../../src/sim/core/entities';
import { generateRoom, type RoomRequest } from '../../../../../src/sim/world/roomgen';
import { walkMask } from '../../../../../src/sim/world/validate';
import { item } from '../../helpers';
import { DB, Recorder, loadout, mkRoom, setInput, shapeContains, spawn, type RoomOpts, type TeleRec } from '../../ai/kit';

finalizeRegistry();

export * from '../../ai/kit';

export const LEVEL: Record<string, number> = { vr_mb_gezeitenwaechter: 18, vr_mb_ertrunkene_hofdame: 22, boss_letzter_koenig: 26 };

export function room(over: Partial<RoomRequest> = {}): RoomLayout {
  return generateRoom({ scene: 'versunkenes_reich', region: DB.regions.get('versunkenes_reich'), roomType: 'combat', roomId: 1, exits: 2, seed: 1, ...over });
}
export function arenaOf(bossId: string, seed = 3): RoomLayout {
  const def = DB.enemies.get(bossId) as BossDef;
  return room({ roomType: def.category === 'boss' ? 'boss' : 'miniboss', arena: def.arena, exits: 1, seed });
}

/** Level-fit character after docs/BALANCE.md §3.2: weapon, damage growth, health and armour. No talents, no boons. */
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
const SPEED = 4.5;

/** Plays through inputs and commands only. */
export class TideBot {
  private seq = 0;
  private live: TeleRec[] = [];
  private seen = 0;
  private dist = new Int32Array(0);
  private goalCell = -1;
  private built = -99;
  private n = 0;
  private shy = false;
  private wasDown = false;
  private lastHp = -1;
  private stood = 0;
  private boss: Actor | null = null;
  private pressed = 0;
  downs = 0;
  taken = 0;

  constructor(
    private readonly sim: GameSimImpl,
    private readonly rec: Recorder,
    private readonly player: number,
    /** false: ignores wheels (the fight has to be winnable without them). */
    private readonly wheels = true,
  ) {}

  private danger(tl: TeleRec, x: number, y: number): boolean {
    const now = this.sim.time;
    if (!tl.hostile || tl.style === 'soul' || now < tl.t + REACTION) return false;
    if ((tl.shape.k === 'circle' || tl.shape.k === 'ring') && tl.shape.r > 12) return false; // shock rings: dashed through
    const f = tl.follow ? this.sim.world.getActor(tl.follow) : null;
    if (f && f.player) return false;
    return shapeContains(tl.shape, f ? f.x : tl.x, f ? f.y : tl.y, tl.dir, x, y, tl.style === 'hazard' ? 0.3 : 0.6);
  }
  private inField(x: number, y: number): boolean {
    for (const z of this.sim.world.zones) {
      if (!z.active || z.team !== TEAM_ENEMY || z.def.id === 'vr_whirlpool') continue;
      if (z.def.shape === 'circle' ? Math.hypot(z.x - x, z.y - y) < z.radius + 0.4 : Math.abs(z.x - x) < z.radius + 0.4 && Math.abs(z.y - y) < z.width + 0.4) return true;
    }
    return false;
  }
  /** A sweeping beam: the line itself and the ground it turns over next (visible to everybody in the room). */
  private inBeam(x: number, y: number): boolean {
    const b = this.boss;
    const ai = b?.ai;
    if (!b || !ai || ai.state !== 2 || ai.atkIdx < 0) return false;
    const atk = b.enemyDef!.attacks[ai.atkIdx];
    if (atk.pattern !== 'beam') return false;
    const d = Math.hypot(x - b.x, y - b.y);
    if (d > (atk.params.length ?? 12) + 1) return false;
    const half = Math.asin(Math.min(1, ((atk.params.width ?? 1.2) / 2 + 0.55) / Math.max(0.6, d)));
    const rot = (atk.params.sweep ?? 0) !== 0 ? ai.n[4] : 0;
    const beams = Math.max(1, atk.params.beams ?? 1);
    for (let k = 0; k < beams; k++) {
      let rel = Math.atan2(y - b.y, x - b.x) - ai.n[2] - (k * Math.PI * 2) / beams;
      rel = ((((rel + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
      if (rel > -half - (rot < 0 ? 0.35 : 0) && rel < half + (rot > 0 ? 0.35 : 0)) return true;
    }
    return false;
  }
  private bad(x: number, y: number): boolean {
    if (this.inField(x, y) || this.inBeam(x, y)) return true;
    for (const t of this.live) if (this.danger(t, x, y)) return true;
    return false;
  }
  private field(gx: number, gy: number, mask: Uint8Array): void {
    const l = this.sim.world.layout;
    let goal = Math.floor(gy) * l.w + Math.floor(gx);
    if (!mask[goal]) {
      let bd = Infinity;
      for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        const d = ((i % l.w) + 0.5 - gx) ** 2 + (Math.floor(i / l.w) + 0.5 - gy) ** 2;
        if (d < bd) (bd = d), (goal = i);
      }
    }
    if (goal === this.goalCell && this.n - this.built < 20) return;
    this.goalCell = goal;
    this.built = this.n;
    if (this.dist.length !== mask.length) this.dist = new Int32Array(mask.length);
    this.dist.fill(-1);
    this.dist[goal] = 0;
    const q = [goal];
    for (let h = 0; h < q.length; h++) {
      for (const o of [-1, 1, -l.w, l.w]) {
        const m = q[h] + o;
        if (m < 0 || m >= mask.length || !mask[m] || this.dist[m] >= 0) continue;
        this.dist[m] = this.dist[q[h]] + 1;
        q.push(m);
      }
    }
  }
  private steer(a: Actor, gx: number, gy: number, mask: Uint8Array): [number, number] {
    const l = this.sim.world.layout;
    const d = Math.hypot(gx - a.x, gy - a.y) || 1;
    const ok = (x: number, y: number): boolean => mask[Math.floor(y) * l.w + Math.floor(x)] === 1;
    let free = true;
    for (let s = 0.5; free && s < d; s += 0.5) free = ok(a.x + ((gx - a.x) / d) * s, a.y + ((gy - a.y) / d) * s);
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
  private lever(tag: string): Interactable | null {
    return this.sim.world.interactables.find((i) => i.active && i.tag === tag) ?? null;
  }

  tick(boss: Actor): void {
    const sim = this.sim;
    const w = sim.world;
    const l = w.layout;
    const p = w.players[this.player]!;
    const a = p.actor;
    const now = sim.time;
    this.n++;
    this.boss = boss;
    for (; this.seen < this.rec.teles.length; this.seen++) this.live.push(this.rec.teles[this.seen]);
    this.live = this.live.filter((t) => now < t.end && now < t.t + t.dur + 0.1);
    if (a.downed && !this.wasDown) this.downs++;
    this.wasDown = a.downed;
    if (this.lastHp >= 0 && a.hp < this.lastHp) this.taken += this.lastHp - a.hp;
    this.lastHp = a.hp;
    if (!p.up) return setInput(sim, this.player, 0, 0, 0);
    const alone = w.playerCount() < 2 || !w.players[1 - this.player]?.up;
    // held under water: tear loose (alone), otherwise the partner has to help
    if ((a.cc & CC.Root) !== 0 && (a.cc & CC.Stun) !== 0) return void sim.setInput(this.player, { seq: ++this.seq, mx: 0, my: 0, buttons: this.n % 24 < 12 ? Btn.Dash : 0, ax: 0, ay: 0 });
    const mask = walkMask(l);
    const mate = w.players[1 - this.player];
    // nobody walks across a forbidden field: around it
    if (!this.inField(a.x, a.y)) {
      for (const z of w.zones) {
        if (!z.active || z.team !== TEAM_ENEMY || z.def.id === 'vr_whirlpool') continue;
        const rx = z.radius + 0.4;
        const ry = (z.def.shape === 'circle' ? z.radius : z.width) + 0.4;
        for (let cy = Math.max(0, Math.floor(z.y - ry)); cy <= Math.min(l.h - 1, z.y + ry); cy++) for (let cx = Math.max(0, Math.floor(z.x - rx)); cx <= Math.min(l.w - 1, z.x + rx); cx++) if (this.inField(cx + 0.5, cy + 0.5)) mask[cy * l.w + cx] = 0;
      }
    }
    let mx = 0;
    let my = 0;
    let buttons = 0;
    let busy = false;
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
    let foe = boss;
    let fd = Math.hypot(boss.x - a.x, boss.y - a.y) - boss.radius;
    const sealed = boss.invulnT > 0;
    let near = sealed ? 12 : 3.5;
    for (const e of w.actors) {
      if (!e.alive || e.team !== TEAM_ENEMY || e === boss || !e.targetable || e.passive) continue;
      const d = Math.hypot(e.x - a.x, e.y - a.y);
      if (d < near) {
        near = d;
        foe = e;
        fd = d - e.radius;
      }
    }
    const caught = mate && mate.up && (mate.actor.cc & CC.Root) !== 0 && (mate.actor.cc & CC.Stun) !== 0;
    if (caught) {
      foe = boss;
      fd = Math.hypot(boss.x - a.x, boss.y - a.y) - boss.radius;
    }
    this.shy = !caught && a.hp < a.maxHp * (this.shy ? 0.55 : 0.35);
    const want = this.shy ? 9 : melee ? 1.3 : 7;
    if (fd > want) go(foe.x, foe.y, 0.5);
    else if ((!melee || this.shy) && fd < (this.shy ? 7.5 : 4.5)) {
      let best = -9;
      const back = Math.atan2(a.y - foe.y, a.x - foe.x);
      for (let k = -3; k <= 3; k++) {
        const ang = back + k * 0.4;
        let r = 0;
        while (r < 6 && mask[Math.floor(a.y + Math.sin(ang) * (r + 0.5)) * l.w + Math.floor(a.x + Math.cos(ang) * (r + 0.5))]) r += 0.5;
        if (r - Math.abs(k) * 0.4 <= best) continue;
        best = r - Math.abs(k) * 0.4;
        mx = Math.cos(ang);
        my = Math.sin(ang);
      }
    }
    if (fd < (melee ? 2.6 : 9)) buttons |= Btn.Attack;
    if (fd < (melee ? 3 : 9) && !(sealed && foe === boss)) for (let s = 1; s <= 5; s++) if (s !== 4 && sim.hud(this.player).slots[s]!.usable) sim.command(this.player, { c: 'cast', slot: s });
    if (mate && mate.actor.downed && !mate.dead && go(mate.actor.x, mate.actor.y, 1.3)) buttons = Btn.Interact;

    // ── wheels: highlighted levers are to be pulled together (alone one after the other) ──
    if (this.wheels) {
      for (const [ta, tb] of [
        ['wheel1', 'wheel2'],
        ['wheelN', 'wheelS'],
      ]) {
        const two = [this.lever(ta), this.lever(tb)];
        if (!two[0] || !two[1]) continue;
        let mine: Interactable | null = null;
        const storm = boss.enemyDef!.attacks.findIndex((k) => k.pattern === 'vr_arena_lightning');
        // the storm comes like clockwork: wait for it on the dry quay of a wheel
        const due = ta === 'wheelN' && boss.ai!.phase === 2 && boss.s0 < now && boss.ai!.cds[storm] < 4;
        if (due && boss.ai!.atkIdx !== storm) {
          const post = !alone ? two[this.player]! : two[0]!.on ? two[1]! : two[1]!.on ? two[0]! : null;
          if (post) {
            busy = true;
            go(post.x, post.y, 1);
            continue;
          }
        }
        if (!alone) mine = two[this.player]!.usable && two[this.player]!.highlight ? two[this.player] : null;
        else {
          const open = (two as Interactable[]).filter((i) => i.usable && (i.highlight || boss.ai!.cds[boss.enemyDef!.attacks.findIndex((k) => k.pattern === 'vr_arena_lightning')] < 9));
          mine = open.sort((i, k) => Math.hypot(i.x - a.x, i.y - a.y) - Math.hypot(k.x - a.x, k.y - a.y))[0] ?? null;
        }
        if (!mine) continue;
        // through live water only for the last few steps
        const charge = this.live.reduce((t, q) => (q.style === 'hazard' && q.shape.k === 'rect' ? Math.min(t, q.t + q.dur - now) : t), 99);
        const way = Math.max(0, Math.hypot(mine.x - a.x, mine.y - a.y) - 1.4) / SPEED;
        if (ta === 'wheelN' && charge < 99 && way > (charge > 2.3 ? 0.7 : charge + 0.7)) continue;
        busy = true;
        buttons &= ~Btn.Attack;
        if (go(mine.x, mine.y, 1.3)) {
          const other = two[0] === mine ? two[1] : two[0];
          const ready = alone || other.on || Math.hypot(mate!.actor.x - other.x, mate!.actor.y - other.y) < 2.6;
          if (ready) buttons = this.n % 90 < 88 ? Btn.Interact : 0;
        }
      }
    }
    // ── plates of the throne seal ──
    const p1 = this.lever('plate1');
    const p2 = this.lever('plate2');
    if (p1 && p2 && p1.highlight) {
      busy = true;
      const two = [p1, p2];
      let mine = two[this.player];
      if (alone) {
        // a second on the first plate leaves the echo, then over to the other one
        const d1 = Math.hypot(p1.x - a.x, p1.y - a.y);
        const d2 = Math.hypot(p2.x - a.x, p2.y - a.y);
        const near = d1 < d2 ? p1 : p2;
        this.stood = Math.min(d1, d2) < 1.3 ? this.stood + 1 / 60 : 0;
        const other = near === p1 ? p2 : p1;
        mine = other.on || this.stood < 1.2 ? near : other;
        if (near.on && !other.on && this.stood < 1.2 && Math.min(d1, d2) > 1.3) mine = other;
      }
      go(mine.x, mine.y, 0.5);
    }

    // ── leave announced shapes and forbidden fields ──
    let hot = Infinity;
    if (this.inField(a.x, a.y) || this.inBeam(a.x, a.y)) hot = 0;
    for (const t of this.live) if (this.danger(t, a.x, a.y)) hot = Math.min(hot, Math.max(0, t.t + t.dur - now));
    // charged water hurts now, not when the marking ends; whoever stands dry stays dry
    const atk = boss.ai && boss.ai.atkIdx >= 0 ? boss.enemyDef!.attacks[boss.ai.atkIdx] : null;
    const storming = atk?.pattern === 'vr_arena_lightning' && (boss.ai!.state === 1 || boss.ai!.state === 2);
    if (storming && !busy) {
      if (w.tile(a.x, a.y) === Tile.Water) hot = 0;
      else if (w.tile(a.x + mx * 0.8, a.y + my * 0.8) === Tile.Water) mx = my = 0;
    }
    if (hot < Infinity) {
      let best = Infinity;
      let ox = 0;
      let oy = 0;
      for (let k = 0; k < 16; k++) {
        const cx = Math.cos((k / 16) * Math.PI * 2);
        const cy = Math.sin((k / 16) * Math.PI * 2);
        for (let d = 0.5; d <= 9 && d < best; d += 0.5) {
          const x = a.x + cx * d;
          const y = a.y + cy * d;
          if (!mask[Math.floor(y) * l.w + Math.floor(x)]) break;
          if (this.bad(x, y)) continue;
          best = d;
          ox = cx;
          oy = cy;
        }
      }
      if (best < Infinity && hot < best / SPEED + 0.35) {
        // someone on his way to a wheel does not turn back for a scratch, he runs on
        const water = this.live.some((t) => t.style === 'hazard' && this.danger(t, a.x, a.y));
        if (!(busy && water)) {
          mx = ox;
          my = oy;
          if (best > hot * SPEED && best > 1) buttons |= Btn.Dash;
        }
      }
    } else if ((mx !== 0 || my !== 0) && (!busy || this.inBeam(a.x + mx, a.y + my)) && this.bad(a.x + mx * 0.7, a.y + my * 0.7)) mx = my = 0; // wait at the edge
    // ── through the shock rings ──
    for (let i = Math.max(0, this.rec.teles.length - 20); i < this.rec.teles.length; i++) {
      const t = this.rec.teles[i];
      if (t.shape.k !== 'ring' || !t.hostile || t.shape.r < 9) continue;
      const v = boss.enemyDef!.attacks.find((k) => k.pattern === 'ring' && k.params.radius === (t.shape as { r: number }).r)?.params.speed ?? 0;
      const t0 = Math.min(t.end, t.t + t.dur);
      if (v <= 0 || now < t0) continue;
      const front = t.shape.inner + v * (now - t0);
      const d = Math.hypot(a.x - t.x, a.y - t.y);
      if (front > t.shape.r || front > d || d - front > v * 0.14 + 0.6) continue;
      mx = (t.x - a.x) / (d || 1);
      my = (t.y - a.y) / (d || 1);
      buttons |= Btn.Dash;
    }
    if (a.hp < a.maxHp * 0.5) buttons |= Btn.Potion;
    // dash and potion react to the press, not to the held button
    const edge = buttons & (Btn.Dash | Btn.Potion);
    buttons &= ~(edge & this.pressed);
    this.pressed = buttons & (Btn.Dash | Btn.Potion);
    sim.setInput(this.player, { seq: ++this.seq, mx, my, buttons, ax: 0, ay: 0 });
  }
}

export interface FightResult {
  won: boolean;
  time: number;
  phases: number[];
  downs: number;
  /** Health lost per second and per 100 health points, averaged over the team. */
  pressure: number;
  attacks: Set<string>;
  rec: Recorder;
  sim: GameSimImpl;
  boss: Actor;
  said: (text: string) => number;
  hpLeft: number;
  /** Damage to players in percent of their health, by source (attack of the boss, add, hazard). */
  by: Map<string, number>;
}
export type ClassKey = 'vernichter' | 'arkanistin';

/**
 * A complete fight in the real arena under the real rules: alone there is one 'Letzter Funke', in co-op somebody has to
 * revive; when nobody is left standing the fight is lost.
 */
export function fight(bossId: string, team: ClassKey[], o: RoomOpts & { limit?: number; wheels?: boolean; each?: (sim: GameSimImpl, boss: Actor, bots: TideBot[]) => void } = {}): FightResult {
  const level = o.level ?? LEVEL[bossId];
  const layout = arenaOf(bossId, o.seed ?? 3);
  const sim = mkRoom(team.map((t) => fighter(t, level)), layout, { downed: 'coop', seed: 11, ...o, level });
  const w = sim.world;
  const boss = spawn(w, bossId, layout.tags.boss.x, layout.tags.boss.y);
  const id = boss.id;
  const def = boss.enemyDef as BossDef;
  const rec = new Recorder(sim);
  const bots = team.map((_, i) => new TideBot(sim, rec, i, o.wheels ?? true));
  const attacks = new Set<string>();
  const by = new Map<string, number>();
  const mine = w.players.flatMap((p) => (p ? [p.actor] : []));
  let seen = 0;
  const limit = o.limit ?? 700;
  let time = 0;
  while (boss.alive && boss.id === id && time < limit && w.players.some((q) => q && (q.up || q.autoReviveT > 0))) {
    rec.run(1 / 60, () => {
      for (const b of bots) b.tick(boss);
      o.each?.(sim, boss, bots);
      const ai = boss.ai!;
      if (ai.state === 1 && ai.atkIdx >= 0) attacks.add(def.attacks[ai.atkIdx].id);
    });
    time += 1 / 60;
    for (; seen < rec.damage.length; seen++) {
      const d = rec.damage[seen];
      const t = mine.find((a) => a.id === d.target);
      if (!t) continue;
      const src = w.getActor(d.source);
      const at = boss.ai ? boss.ai.atkIdx : -1;
      const k = src === boss ? `${at >= 0 ? def.attacks[at].id : '-'}${d.dot ? '/dot' : ''}${d.inZone ? '/zone' : ''}` : (src?.enemyDef?.id ?? (d.source ? 'gone' : 'hazard'));
      by.set(k, (by.get(k) ?? 0) + (d.amount / t.maxHp) * 100);
    }
  }
  let taken = 0;
  bots.forEach((b, i) => (taken += (b.taken / w.players[i]!.actor.maxHp) * 100));
  return {
    won: !boss.alive,
    time,
    phases: rec.events.flatMap((e) => (e.t === 'bossPhase' ? [e.phase] : [])),
    downs: bots.reduce((n, b) => n + b.downs, 0),
    pressure: taken / team.length / time,
    attacks,
    rec,
    sim,
    boss,
    said: (text) => rec.events.filter((e) => e.t === 'announce' && e.text === text).length,
    by,
    hpLeft: boss.alive ? boss.hp / boss.maxHp : 0,
  };
}
/** Tiles around a point for debugging messages. */
export function tileName(t: number): string {
  return Object.entries(Tile).find(([, v]) => v === t)?.[0] ?? String(t);
}
