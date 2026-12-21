/**
 * A decent (not perfect) boss-fight player: walks out of announced shapes, dashes when it gets tight, holds the
 * runes, shares the soak circle, otherwise stays at its weapon range and uses everything it has. It plays only
 * through inputs and commands, and it only knows what a player sees: positions and telegraph events.
 */
import { Btn, EntFlag } from '../../../../src/sim/api';
import type { GameSimImpl } from '../../../../src/sim';
import type { Actor } from '../../../../src/sim/core/entities';
import { circleBlocked } from '../../../../src/sim/movement';
import { shapeContains, type Recorder, type TeleRec } from './kit';

const REACTION = 0.25;

export class BossBot {
  private seq = 0;
  /** Telegraphs that are still running (indices into Recorder.teles are append-only). */
  private live: TeleRec[] = [];
  private seen = 0;
  downs = 0;
  private wasDown = false;

  constructor(
    private readonly sim: GameSimImpl,
    private readonly rec: Recorder,
    private readonly player: number,
  ) {}

  private danger(tl: TeleRec, x: number, y: number): boolean {
    const now = this.sim.time;
    if (!tl.hostile || tl.style === 'soul' || now < tl.t + REACTION) return false;
    const f = tl.follow ? this.sim.world.getActor(tl.follow) : null;
    if (f && f.player) return false; // a circle that follows somebody cannot be left, only its final position
    return shapeContains(tl.shape, f ? f.x : tl.x, f ? f.y : tl.y, tl.dir, x, y, 0.6);
  }

  tick(boss: Actor): void {
    const sim = this.sim;
    const w = sim.world;
    const p = w.players[this.player]!;
    const a = p.actor;
    const now = sim.time;
    for (; this.seen < this.rec.teles.length; this.seen++) this.live.push(this.rec.teles[this.seen]);
    this.live = this.live.filter((t) => now < t.end && now < t.t + t.dur + 0.15);
    if (a.downed && !this.wasDown) this.downs++;
    this.wasDown = a.downed;

    let mx = 0;
    let my = 0;
    let buttons = 0;
    const melee = p.slots[0]!.ab!.tags.includes('melee');
    // what to hit: adds close by first, otherwise the boss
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
    const want = melee ? 1.3 : 7;
    const dx = (foe.x - a.x) / (fd + foe.radius || 1);
    const dy = (foe.y - a.y) / (fd + foe.radius || 1);
    if (fd > want) {
      mx = dx;
      my = dy;
    } else if (!melee && fd < 5) {
      mx = -dx;
      my = -dy;
    }
    if (fd < (melee ? 2.6 : 9)) buttons |= Btn.Attack;
    if (fd < (melee ? 3 : 9)) for (let s = 1; s <= 5; s++) if (s !== 4 && sim.hud(this.player).slots[s]!.usable) sim.command(this.player, { c: 'cast', slot: s });

    // co-op / solo mechanics
    if ((boss.flags & EntFlag.Shielded) !== 0) {
      const runes = this.live.filter((t) => !t.hostile && t.style === 'soul' && t.shape.k === 'circle');
      const r = runes[Math.min(this.player, runes.length - 1)];
      if (r) {
        const d = Math.hypot(r.x - a.x, r.y - a.y);
        mx = d > 0.6 ? (r.x - a.x) / d : 0;
        my = d > 0.6 ? (r.y - a.y) / d : 0;
        buttons = 0;
      }
    } else {
      const soak = this.live.find((t) => t.hostile && t.style === 'soul' && t.follow > 0);
      const marked = soak ? w.getActor(soak.follow) : null;
      if (marked && marked !== a && Math.hypot(marked.x - a.x, marked.y - a.y) > 1.5) {
        const d = Math.hypot(marked.x - a.x, marked.y - a.y);
        mx = (marked.x - a.x) / d;
        my = (marked.y - a.y) / d;
      }
    }

    // leave announced shapes: the direction with the shortest way out
    const hot = this.live.filter((t) => this.danger(t, a.x, a.y));
    if (hot.length > 0) {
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
          if (circleBlocked(w.layout, x, y, a.radius, false)) break;
          if (this.live.some((t) => this.danger(t, x, y))) continue;
          if (d < best) {
            best = d;
            ox = cx;
            oy = cy;
          }
          break;
        }
      }
      let left = Infinity;
      for (const t of hot) left = Math.min(left, t.t + t.dur - now);
      // keeps fighting until it is time to go; attacking on the move is allowed
      if (left < best / 4.5 + 0.35) {
        mx = ox;
        my = oy;
        if (best > left * 5) buttons |= Btn.Dash;
      }
    }
    if (a.hp < a.maxHp * 0.4) buttons |= Btn.Potion;
    sim.setInput(this.player, { seq: ++this.seq, mx, my, buttons, ax: 0, ay: 0 });
  }
}
