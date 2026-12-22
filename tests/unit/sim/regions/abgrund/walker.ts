/** The expedition bots with one more habit: they walk round teleport fields instead of through them. */
import { walkMask } from '../../../../../src/sim/world/validate';
import { Bots } from '../../expedition/kit';

export class RiftBots extends Bots {
  private readonly round = [-1, -1];
  private readonly side = [1, 1];

  /** Free eighths of a half circle round a field, starting at `from`; side 1 = clockwise on screen. */
  private arc(x: number, y: number, r: number, from: number, side: number): number {
    const l = this.sim.world.layout;
    const mask = walkMask(l);
    let n = 0;
    for (let k = 1; k <= 8; k++) {
      const a = from - side * k * 0.3927;
      if (!mask[Math.floor(y + Math.sin(a) * r) * l.w + Math.floor(x + Math.cos(a) * r)]) break;
      n++;
    }
    return n;
  }

  protected override input(i: number, mx: number, my: number, buttons: number): void {
    const w = this.sim.world;
    const a = w.players[i]!.actor;
    const m = Math.hypot(mx, my);
    if (m > 0.1) {
      for (const h of w.hazards) {
        if (h.def.script !== 'teleporter') continue;
        const dx = h.inst.x - a.x;
        const dy = h.inst.y - a.y;
        const d = Math.hypot(dx, dy);
        const keep = (h.def.params.radius ?? h.inst.r) + 0.9;
        if (d > keep + 1.5 && this.round[i] === h.inst.id) this.round[i] = -1;
        if (d > keep || mx * dx + my * dy <= 0) continue;
        // along the edge, on the side that leads round (the nearer one if both do)
        if (this.round[i] !== h.inst.id) {
          this.round[i] = h.inst.id;
          const lean = mx * -dy + my * dx >= 0 ? 1 : -1;
          this.side[i] = this.arc(h.inst.x, h.inst.y, keep, Math.atan2(-dy, -dx), lean) >= 7 ? lean : -lean;
        }
        const side = this.side[i];
        const out = d < keep - 0.4 ? 0.5 : 0;
        const nx = (-dy / d) * side - (dx / d) * out;
        const ny = (dx / d) * side - (dy / d) * out;
        const n = Math.hypot(nx, ny);
        mx = (nx / n) * m;
        my = (ny / n) * m;
        break;
      }
    }
    super.input(i, mx, my, buttons);
  }
}
