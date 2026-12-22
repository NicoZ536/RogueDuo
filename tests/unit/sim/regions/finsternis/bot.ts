/**
 * A bot that plays the rules of the Finsternis (company or light, the condemned one, scales, cores, stones) with what
 * a player sees: positions, telegraphs, zones, announcements, highlighted pieces. Inputs and commands only.
 */
import { Btn } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { mechState } from '../../../../../src/sim/bosses/framework';
import { hasLos } from '../../../../../src/sim/core/collision';
import { TEAM_ENEMY, type Actor, type Interactable } from '../../../../../src/sim/core/entities';
import { segmentOf } from '../../../../../src/sim/regions/finsternis/nharos_gate';
import { nharosOf } from '../../../../../src/sim/regions/finsternis/nharos_state';
import { LIGHT_R, fiRoom, inCompany, inLight } from '../../../../../src/sim/regions/finsternis/room';
import { walkMask } from '../../../../../src/sim/world/validate';
import { NHAROS, RICHTER, setInput, shapeContains, type Recorder, type TeleRec } from './kit';

const REACTION = 0.25;
const SPEED = 4.5;
const PASSIVE_GOALS = new Set(['fi_laternenkern', 'fi_kettenanker']);

/** Plays through inputs and commands only. */
export class DuskBot {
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
  private pressed = 0;
  private boss: Actor | null = null;
  downs = 0;
  taken = 0;
  /** What it is busy with (debugging). */
  why = '';

  constructor(
    private readonly sim: GameSimImpl,
    private readonly rec: Recorder,
    readonly player: number,
    /** false: does not touch plates (the fight has to be winnable without them). */
    private readonly helps = true,
  ) {}

  private danger(tl: TeleRec, x: number, y: number): boolean {
    const now = this.sim.time;
    if (!tl.hostile || tl.style === 'soul' || now < tl.t + REACTION) return false;
    if (tl.shape.k === 'cone' && this.breathing()) return false; // the fan: only the flame in it burns
    if ((tl.shape.k === 'circle' || tl.shape.k === 'ring') && tl.shape.r > 12) return false; // rings: dashed through
    const f = tl.follow ? this.sim.world.getActor(tl.follow) : null;
    if (f && f.player) return false;
    // the whirl drags, only its middle hurts: stay well clear of that
    if (this.running() === 'fi_soul_pull' && tl.shape.k === 'circle' && tl.style !== 'hazard') return Math.hypot(x - tl.x, y - tl.y) < 5.5;
    return shapeContains(tl.shape, f ? f.x : tl.x, f ? f.y : tl.y, tl.dir, x, y, tl.style === 'hazard' ? 0.3 : 0.6);
  }
  private inField(x: number, y: number): boolean {
    for (const z of this.sim.world.zones) {
      if (!z.active || z.team !== TEAM_ENEMY || z.def.id === 'fi_richtkreis') continue;
      if (z.def.shape === 'circle') {
        if (Math.hypot(z.x - x, z.y - y) < z.radius + 0.4) return true;
      } else {
        const c = Math.cos(z.dir);
        const s = Math.sin(z.dir);
        if (Math.abs((x - z.x) * c + (y - z.y) * s) < z.radius + 0.4 && Math.abs((y - z.y) * c - (x - z.x) * s) < z.width + 0.4) return true;
      }
    }
    return false;
  }
  private running(): string {
    const ai = this.boss?.ai;
    return ai && ai.atkIdx >= 0 && (ai.state === 1 || ai.state === 2) ? this.boss!.enemyDef!.attacks[ai.atkIdx].pattern : '';
  }
  private breathing(): boolean {
    return this.boss?.ai?.state === 2 && this.running() === 'breath';
  }
  /** A turning beam: the line and the ground it sweeps next. */
  private inBeam(x: number, y: number): boolean {
    const b = this.boss;
    const ai = b?.ai;
    if (!b || !ai || ai.state !== 2 || ai.atkIdx < 0) return false;
    const atk = b.enemyDef!.attacks[ai.atkIdx];
    if (atk.pattern === 'breath') {
      if (Math.hypot(x - b.x, y - b.y) > (atk.params.radius ?? 7) + b.radius + 0.6) return false;
      const rel = (((Math.atan2(y - b.y, x - b.x) - b.facing + Math.PI * 5) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      const half = ((atk.params.angle ?? 60) / 2) * (Math.PI / 180) + 0.12;
      return rel > -half - (ai.n[4] < 0 ? 0.5 : 0) && rel < half + (ai.n[4] > 0 ? 0.5 : 0);
    }
    if (atk.pattern !== 'fi_judgement_beam' && atk.pattern !== 'fi_cross_beam') return false;
    const d = Math.hypot(x - b.x, y - b.y);
    if (d > (atk.params.length ?? 12) + 1) return false;
    const half = Math.asin(Math.min(1, ((atk.params.width ?? 1.2) / 2 + 0.6) / Math.max(0.6, d)));
    for (let k = 0; k < (atk.pattern === 'fi_cross_beam' ? 2 : 1); k++) {
      const rel = Math.abs((((Math.atan2(y - b.y, x - b.x) - b.facing - k * Math.PI + Math.PI * 5) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI);
      if (rel < half + 0.12) return true;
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
    const px = -(gy - a.y) / d;
    const py = (gx - a.x) / d;
    for (let s = 0.5; free && s < d; s += 0.5) {
      const x = a.x + ((gx - a.x) / d) * s;
      const y = a.y + ((gy - a.y) / d) * s;
      free = ok(x, y) && (s > d - 1 || (ok(x + px * 0.35, y + py * 0.35) && ok(x - px * 0.35, y - py * 0.35)));
    }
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
  private piece(tag: string): Interactable | null {
    return this.sim.world.interactables.find((i) => i.active && i.tag === tag) ?? null;
  }
  /** The announced eclipse pulse, if one is on its way: seconds left, else −1. */
  private pulse(): number {
    const now = this.sim.time;
    for (const t of this.live) if (t.shape.k === 'ring' && t.shape.r > 12 && t.shape.r - t.shape.inner < 1.3 && t.style !== 'soul' && now >= t.t + REACTION && now < t.t + t.dur) return t.t + t.dur - now;
    return -1;
  }
  /** Where to stand when the sun strikes: nearest of company, lit lantern, anchor (null = already safe). */
  private shelter(a: Actor): { x: number; y: number; r: number } | null {
    const w = this.sim.world;
    const s = this.boss?.enemyDef?.id === NHAROS ? nharosOf(w) : undefined;
    const pr = 6;
    if (inCompany(w, a, pr - 0.6) || inLight(w, a.x, a.y, LIGHT_R - 0.5)) return null;
    const list: { x: number; y: number; r: number }[] = [];
    const mate = w.players[1 - this.player];
    const f = fiRoom(w);
    // both walk: whoever follows meets the other one half way
    if (mate?.up) list.push({ x: mate.actor.x, y: mate.actor.y, r: pr - 1 });
    else if (w.playerCount() < 2 && f.echoUntil > w.time) list.push({ x: f.echoX, y: f.echoY, r: pr - 1 });
    for (const q of f.lanterns) if (q.it.on) list.push({ x: q.it.x, y: q.it.y, r: LIGHT_R - 0.8 });
    if (s) {
      for (const q of s.anchors) if (!q.broken && s.phase < 4) list.push({ x: q.x, y: q.y, r: 5.2 });
      const seven = w.layout.tags.anchor7;
      if (seven) list.push({ x: seven.x, y: seven.y, r: 5.2 });
    }
    let best = null;
    let bd = Infinity;
    for (const q of list) {
      const d = Math.hypot(q.x - a.x, q.y - a.y) - q.r;
      if (d <= 0) return null;
      if (d < bd) (bd = d), (best = q);
    }
    return best;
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
    this.why = '';
    for (; this.seen < this.rec.teles.length; this.seen++) this.live.push(this.rec.teles[this.seen]);
    this.live = this.live.filter((t) => now < t.end && now < t.t + t.dur + 0.1);
    if (a.downed && !this.wasDown) this.downs++;
    this.wasDown = a.downed;
    if (this.lastHp >= 0 && a.hp < this.lastHp) this.taken += this.lastHp - a.hp;
    this.lastHp = a.hp;
    if (!p.up) return setInput(sim, this.player, 0, 0, 0);
    const mask = walkMask(l);
    const mate = w.players[1 - this.player];
    const alone = w.playerCount() < 2;
    if (!this.inField(a.x, a.y)) {
      for (const z of w.zones) {
        if (!z.active || z.team !== TEAM_ENEMY || z.def.id === 'fi_richtkreis') continue;
        const r = Math.max(z.radius, z.width) + 0.6;
        for (let cy = Math.max(0, Math.floor(z.y - r)); cy <= Math.min(l.h - 1, z.y + r); cy++) for (let cx = Math.max(0, Math.floor(z.x - r)); cx <= Math.min(l.w - 1, z.x + r); cx++) if (this.inField(cx + 0.5, cy + 0.5)) mask[cy * l.w + cx] = 0;
      }
    }
    let mx = 0;
    let my = 0;
    let buttons = 0;
    let busy = false;
    let kneels = false;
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
    let fd = boss.targetable ? Math.hypot(boss.x - a.x, boss.y - a.y) - boss.radius : 99;
    const sealed = boss.invulnT > 0 || !boss.targetable;
    let near = sealed ? 40 : 3.5;
    let sum = -1;
    for (const e of w.actors) {
      if (!e.alive || e.team !== TEAM_ENEMY || e === boss || !e.targetable) continue;
      const def = e.enemyDef!.id;
      const d = Math.hypot(e.x - a.x, e.y - a.y);
      // the two halves: always strike the fuller one, so they fall together
      if (def === 'fi_koloss_haelfte') {
        // together one each; whoever is nearly through helps the other instead of striking his down too early
        const mine = !alone && e.s2 === this.player && e.hp > e.maxHp * 0.12 ? e.hp + e.maxHp : e.hp;
        if (mine <= sum) continue;
        sum = mine;
        near = 0;
      } else if (def === 'fi_laternenkern') {
        if (near <= 0.2 && d > Math.hypot(foe.x - a.x, foe.y - a.y)) continue;
        near = 0.1;
      } else if (e.passive || PASSIVE_GOALS.has(def)) continue;
      else if (d >= near || (def === 'fi_partnerschatten' && e.s2 === this.player && !alone && d > 3)) continue;
      else near = d;
      foe = e;
      fd = d - e.radius;
    }
    // back off for a while when it gets tight, but nobody wins by running
    this.shy = a.hp < a.maxHp * (this.shy ? 0.55 : 0.35) && now % 16 < 6;
    const want = this.shy ? 9 : melee ? 1.3 : 7;
    const sees = melee || hasLos(w, a.x, a.y, foe.x, foe.y);
    if (fd < 90) {
      if (fd > want || !sees) go(foe.x, foe.y, 0.5);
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
    }
    const s = boss.enemyDef?.id === NHAROS ? nharosOf(w) : undefined;

    // ── the bond ──
    if (s && s.phase === 3) {
      if (s.strain !== 0) {
        const other = mate?.up ? mate.actor : { x: 2 * l.tags.center.x - a.x, y: 2 * l.tags.center.y - a.y };
        const d = Math.hypot(other.x - a.x, other.y - a.y) || 1;
        if (s.far && d > 9.5) {
          busy = true;
          this.why = 'close up';
          go((other.x + a.x) / 2, (other.y + a.y) / 2, 0.5);
        } else if (!s.far && d < 5.2) {
          busy = true;
          this.why = 'spread';
          const x = a.x + ((a.x - other.x) / d) * 3;
          const y = a.y + ((a.y - other.y) / d) * 3;
          if (mask[Math.floor(y) * l.w + Math.floor(x)]) go(x, y, 0.2);
          else go(a.x - ((a.y - other.y) / d) * 3, a.y + ((a.x - other.x) / d) * 3, 0.2);
        }
      }
      if ((s.fillT > 0 || s.fillWarn > 0) && w.soulEnergy > 50 && (this.player === 0 || !w.players[0]?.up || w.soulEnergy > 80)) buttons |= Btn.Soul;
    }
    // ── the condemned one ──
    if (boss.enemyDef?.id === RICHTER) {
      const m = mechState(boss, 'fi_fuersprache');
      if (m.step === 1) {
        busy = true;
        this.why = 'plea';
        const f = fiRoom(w);
        if (alone) go(f.echoX, f.echoY, 1);
        else go(mate!.actor.x, mate!.actor.y, 1.6);
      } else if (this.helps) this.scales(a, alone, go, () => (busy = true));
    }
    // ── the stones ──
    if (s && s.phase === 4) {
      busy = true;
      const b = this.gate(a, alone, go);
      buttons = b;
    }
    // ── the partner on the ground ──
    if (mate && mate.actor.downed && !mate.dead && w.reviveTokens > 0) {
      busy = true;
      this.why = 'revive';
      if (go(mate.actor.x, mate.actor.y, 1.3)) {
        buttons = Btn.Interact;
        kneels = a.hp > a.maxHp * 0.45;
      }
    }
    // ── the eclipse ──
    const strike = s?.phase === 4 && s.callT <= 0 ? -1 : this.pulse(); // a held stone is light enough
    if (strike > 0 && !kneels) {
      const q = this.shelter(a);
      if (q) {
        const need = (Math.hypot(q.x - a.x, q.y - a.y) - q.r) / SPEED;
        if (strike < need + 1.6) {
          busy = true;
          this.why = 'shelter';
          buttons = 0;
          go(q.x, q.y, 0.3);
          if (strike < need) buttons |= Btn.Dash;
        }
      } else if (this.why === '' && this.shelter({ ...a, x: a.x + mx, y: a.y + my, ownerPlayer: a.ownerPlayer } as Actor)) mx = my = 0;
    }

    if (kneels) {
      // whoever kneels by his partner takes a blow rather than leave him
      this.pressed = 0;
      return void sim.setInput(this.player, { seq: ++this.seq, mx: 0, my: 0, buttons: Btn.Interact, ax: 0, ay: 0 });
    }

    // ── leave announced shapes and forbidden fields ──
    let hot = Infinity;
    if (this.inField(a.x, a.y) || this.inBeam(a.x, a.y)) hot = 0;
    for (const t of this.live) if (this.danger(t, a.x, a.y)) hot = Math.min(hot, Math.max(0, t.t + t.dur - now));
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
          if (!mask[Math.floor(y) * l.w + Math.floor(x)] && !this.inField(x, y)) break;
          if (this.bad(x, y)) continue;
          best = d;
          ox = cx;
          oy = cy;
        }
      }
      if (best === Infinity) {
        // nowhere good within reach: away from the worst of it
        for (const t of this.live) if (this.danger(t, a.x, a.y)) {
          const d = Math.hypot(a.x - t.x, a.y - t.y) || 1;
          ox += (a.x - t.x) / d;
          oy += (a.y - t.y) / d;
        }
        const d = Math.hypot(ox, oy) || 1;
        mx = ox / d;
        my = oy / d;
      } else if (hot < best / SPEED + 0.35) {
        mx = ox;
        my = oy;
        buttons &= ~Btn.Interact;
        if (best > hot * SPEED && best > 1) buttons |= Btn.Dash;
      }
    } else if ((mx !== 0 || my !== 0) && !busy && this.bad(a.x + mx * 0.7, a.y + my * 0.7)) mx = my = 0; // wait at the edge
    // a bullet on its way: one step to the side
    if (hot > 0.4) {
      let soon = 0.55;
      for (const q of w.projectiles) {
        if (!q.active || q.lobbed || q.team !== TEAM_ENEMY) continue;
        const v2 = q.vx * q.vx + q.vy * q.vy;
        if (v2 < 1) continue;
        const t = ((a.x - q.x) * q.vx + (a.y - q.y) * q.vy) / v2;
        if (t <= 0 || t >= soon) continue;
        const ox = a.x - q.x - q.vx * t;
        const oy = a.y - q.y - q.vy * t;
        if (Math.hypot(ox, oy) > q.radius + a.radius + 0.25) continue;
        soon = t;
        const v = Math.sqrt(v2);
        const side = (-q.vy * ox + q.vx * oy) / v >= 0 ? 1 : -1;
        const sx = (-q.vy / v) * side;
        const sy = (q.vx / v) * side;
        if (!mask[Math.floor(a.y + sy) * l.w + Math.floor(a.x + sx)] || this.bad(a.x + sx, a.y + sy)) continue;
        mx = sx;
        my = sy;
      }
    }
    // a mark that clings to him: step out of it in the last moment
    for (const t of this.live) {
      const left = t.t + t.dur - now;
      if (!t.hostile || t.shape.k !== 'circle' || t.follow !== a.id || t.dur > 3.5 || t.dur < 0.5 || left > 0.45 || left < 0 || s?.fillT) continue;
      const side = boss.id === 0 ? 0 : Math.atan2(a.y - boss.y, a.x - boss.x) + Math.PI / 2;
      let dir = side;
      for (const q of [side, side + Math.PI, side - Math.PI / 2]) {
        dir = q;
        if (mask[Math.floor(a.y + Math.sin(q) * 4) * l.w + Math.floor(a.x + Math.cos(q) * 4)] && !this.bad(a.x + Math.cos(q) * 4, a.y + Math.sin(q) * 4)) break;
      }
      mx = Math.cos(dir);
      my = Math.sin(dir);
      buttons |= Btn.Dash;
    }
    if (s?.phase !== 4) this.rings(a, boss, (x, y, dash) => {
      if (this.inField(a.x + x * (dash ? 3 : 0.8), a.y + y * (dash ? 3 : 0.8)) && !this.inField(a.x, a.y)) return;
      mx = x;
      my = y;
      if (dash) buttons |= Btn.Dash;
    });
    if (a.hp < a.maxHp * 0.5) buttons |= Btn.Potion;
    // dash, soul and potion react to the press, not to the held button
    const keys = Btn.Dash | Btn.Potion | Btn.Soul;
    const edge = buttons & keys;
    buttons &= ~(edge & this.pressed);
    this.pressed = buttons & keys;
    sim.setInput(this.player, { seq: ++this.seq, mx, my, buttons, ax: 0, ay: 0 });
  }
  /** Rings of shock: into the gap if there is one within reach, otherwise a dash towards their centre. */
  private rings(a: Actor, boss: Actor, move: (x: number, y: number, dash: boolean) => void): void {
    const now = this.sim.time;
    let soon = Infinity;
    for (let i = Math.max(0, this.rec.teles.length - 30); i < this.rec.teles.length; i++) {
      const t = this.rec.teles[i];
      if (t.shape.k !== 'ring' || !t.hostile || t.shape.r < 9) continue;
      // the echo of the seventh seal: a short mark at its anchor, the wave crosses the whole arena
      const song = t.shape.r === 10 && t.shape.inner === 0.5;
      const r = song ? 44 : t.shape.r;
      const atk = boss.enemyDef!.attacks.find((k) => (song || k.pattern === 'ring' || k.params.speed > 0) && k.params.radius === r);
      const v = atk?.params.speed ?? 0;
      const t0 = Math.min(t.end, t.t + t.dur);
      if (!atk || v <= 0) continue;
      const front = t.shape.inner + v * (now - t0);
      const d = Math.hypot(a.x - t.x, a.y - t.y);
      if (front > r || front > d || d > r + 0.5) continue;
      const eta = (d - front) / v;
      if (eta >= soon || eta > 1.8) continue;
      soon = eta;
      const inX = (t.x - a.x) / (d || 1);
      const inY = (t.y - a.y) / (d || 1);
      const gaps = atk.params.gaps ?? 0;
      if (gaps > 0) {
        // the first telegraph shows the gap itself, the later ones the gap of the ring before
        const first = Math.abs(t.dur - atk.windup) < 0.02;
        const g0 = t.dir + (first ? 0 : ((atk.params.rotateEach ?? 0) * Math.PI) / 180);
        const seg = (Math.PI * 2) / gaps;
        let rel = (Math.atan2(a.y - t.y, a.x - t.x) - g0) % seg;
        if (rel > seg / 2) rel -= seg;
        if (rel < -seg / 2) rel += seg;
        const slack = ((atk.params.gapDeg ?? 40) / 2) * (Math.PI / 180) - 0.45 / Math.max(1, d);
        const way = Math.abs(rel) - slack * 0.8;
        if (way <= 0) {
          move(0, 0, false);
          continue;
        }
        if ((way * d) / SPEED < eta + 0.1) {
          const q = rel > 0 ? 1 : -1;
          move(inY * q, -inX * q, false);
          continue;
        }
      }
      if (d - front <= v * 0.14 + 0.6) move(inX, inY, true);
    }
  }
  /** The scales: one plate each with the same share of health; alone a second on the first, then the other. */
  private scales(a: Actor, alone: boolean, go: (x: number, y: number, stop: number) => boolean, claim: () => void): void {
    const p1 = this.piece('plate1');
    const p2 = this.piece('plate2');
    if (!p1 || !p2 || !p1.highlight) return;
    const w = this.sim.world;
    const mate = w.players[1 - this.player];
    if (!alone && (!mate?.up || Math.abs(mate.actor.hp / mate.actor.maxHp - a.hp / a.maxHp) > 0.14)) return;
    claim();
    this.why = 'scales';
    const two = [p1, p2];
    let mine = two[this.player];
    if (alone) {
      const d1 = Math.hypot(p1.x - a.x, p1.y - a.y);
      const d2 = Math.hypot(p2.x - a.x, p2.y - a.y);
      const near = d1 < d2 ? p1 : p2;
      const other = near === p1 ? p2 : p1;
      this.stood = Math.min(d1, d2) < 1.2 ? this.stood + 1 / 60 : 0;
      mine = near.on && !other.on && Math.min(d1, d2) > 1.6 ? other : this.stood > 1.2 && !other.on ? other : near;
    }
    go(mine.x, mine.y, 0.5);
  }
  /** Phase V: one stone each, let go for the call, run against the pull, fight off who comes too close. */
  private gate(a: Actor, alone: boolean, go: (x: number, y: number, stop: number) => boolean): number {
    const w = this.sim.world;
    const s = nharosOf(w)!;
    const c = w.layout.tags.center;
    const out = Math.atan2(a.y - c.y, a.x - c.x);
    if (w.ngPlus && s.bar >= 1) return Btn.Soul;
    if (s.callT > 0 || (s.callWarn > 0 && s.callWarn < 0.8)) {
      this.why = 'call';
      go(c.x + Math.cos(out) * 24, c.y + Math.sin(out) * 24, 0.2);
      return 0;
    }
    const k = alone ? (s.echoUntil[0] > w.time ? 1 : s.echoUntil[1] > w.time ? 0 : this.nearer(a)) : this.player;
    // alone: the echo tires, a fresh one is called by going over to its stone
    const it = this.piece(k === 0 ? 'rune1' : 'rune2');
    if (!it) return 0;
    this.why = `stone${k}`;
    // around the ring on the way that is not gone
    const goal = Math.atan2(it.y - c.y, it.x - c.x);
    let turn = goal - out;
    turn = ((((turn + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    if (Math.abs(turn) > 0.35) {
      const blocked = (dir: number): boolean => {
        for (let q = 0.2; q < Math.abs(dir > 0 ? (turn > 0 ? turn : turn + Math.PI * 2) : turn < 0 ? turn : turn - Math.PI * 2); q += 0.2) if (s.deadSegments.includes(segmentOf(out + Math.sign(dir) * q))) return true;
        return false;
      };
      let dir = Math.sign(turn) || 1;
      if (blocked(dir) && !blocked(-dir)) dir = -dir;
      go(c.x + Math.cos(out + dir * 0.3) * 19.6, c.y + Math.sin(out + dir * 0.3) * 19.6, 0.2);
      return 0;
    }
    if (!go(it.x + Math.cos(goal) * 0, it.y, it.def.range + it.def.radius)) return 0;
    let foes = 0;
    for (const e of w.actors) if (e.alive && e.team === TEAM_ENEMY && !e.boss && e.targetable && Math.hypot(e.x - a.x, e.y - a.y) < 4) foes++;
    if (foes >= 2) {
      this.why = 'clear';
      for (let q = 1; q <= 5; q++) if (q !== 4 && this.sim.hud(this.player).slots[q]!.usable) this.sim.command(this.player, { c: 'cast', slot: q });
      return Btn.Attack;
    }
    return Btn.Interact;
  }
  private nearer(a: Actor): number {
    const p = this.piece('rune1');
    const q = this.piece('rune2');
    return p && q && Math.hypot(p.x - a.x, p.y - a.y) < Math.hypot(q.x - a.x, q.y - a.y) ? 0 : 1;
  }
}
