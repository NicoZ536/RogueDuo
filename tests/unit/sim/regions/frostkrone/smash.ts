/**
 * The common expedition bots, who also know what an ice wall is for (whatever is walled in gets smashed open) and
 * how to walk on ice: slowly, and against their own drift.
 */
import { Btn, Tile } from '../../../../../src/sim/api';
import { Bots } from '../../expedition/kit';

/** Pace on and beside ice, m/s. */
const PACE = 2.6;

export class SmashBots extends Bots {
  private walking = false;
  private vx = 0;
  private vy = 0;
  /** What was smashed no longer stands in the way of the path finding. */
  protected override moveTo(i: number, gx: number, gy: number, buttons: number, stopAt?: number): boolean {
    const w = this.sim.world;
    const l = w.layout;
    const all = l.props;
    if (w.deadProps.size > 0) l.props = all.filter((p) => p.ent === 0 || !w.deadProps.has(p.ent));
    // the base steers by one tile and by its drift; here it only names the direction (see input)
    const a = w.players[i]!.actor;
    const vx = (this.vx = a.vx);
    const vy = (this.vy = a.vy);
    a.vx = a.vy = 0;
    this.walking = this.sim.run.phase !== 'combat';
    const there = super.moveTo(i, gx, gy, buttons, stopAt);
    this.walking = false;
    a.vx = vx;
    a.vy = vy;
    l.props = all;
    return there;
  }
  protected override input(i: number, mx: number, my: number, buttons: number): void {
    const w = this.sim.world;
    const { x, y } = w.players[i]!.actor;
    const m = Math.hypot(mx, my);
    let near = false;
    if (this.walking && m > 0) for (let k = 0; k < 9; k++) near ||= w.tile(x + (k % 3) - 1, y + Math.floor(k / 3) - 1) === Tile.Ice;
    if (near) {
      const on = w.tile(x, y) === Tile.Ice ? 2 : 0;
      const wx = (mx / m) * PACE;
      const wy = (my / m) * PACE;
      mx = (wx + on * (wx - this.vx)) / 7.5;
      my = (wy + on * (wy - this.vy)) / 7.5;
      const n = Math.max(1, Math.hypot(mx, my));
      mx /= n;
      my /= n;
    }
    super.input(i, mx, my, buttons);
  }
  protected override think(i: number): void {
    const w = this.sim.world;
    const p = w.players[i]!;
    const a = p.actor;
    const run = this.sim.run;
    const free = p.up && !run.cutscene && !run.dialog && !run.event && (run.phase === 'cleared' || run.phase === 'choice') && !w.players[1 - i]?.actor.downed && !this.nearestEnemy(a);
    if (free) {
      let q = null;
      let bd = Infinity;
      for (const o of w.props) {
        if (!o.active || o.def.id !== 'fk_ice_wall') continue;
        const d = Math.hypot(o.x - a.x, o.y - a.y);
        if (d >= bd) continue;
        bd = d;
        q = o;
      }
      if (q) {
        if (bd > 1.9) this.moveTo(i, q.x, q.y, 0, 1.8);
        else this.input(i, (q.x - a.x) / bd, (q.y - a.y) / bd, Btn.Attack);
        return;
      }
    }
    super.think(i);
  }
}
