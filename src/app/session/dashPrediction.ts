/**
 * Predicts the dash of the joining device, so that it starts under the thumb instead of one round trip later.
 * Only the movement is predicted: damage, invulnerability and cooldown stay with the host, and a wrong guess is
 * corrected by the MovePredictor like any other deviation.
 */
import { SIM_DT } from '../../shared/ids';
import type { MovePredictor } from '../../net/replication';
import { Btn, Slot, type PlayerHud, type PlayerInput, type RoomLayout } from '../../sim/api';
import { sweepPath } from '../../sim/movement';

/** After this time the host has answered even on a bad connection: stop reserving charges. */
const ANSWER_S = 0.6;

export class DashPrediction {
  /** Direction while a predicted dash is running, NaN otherwise. */
  facing = NaN;

  private held = false;
  private runT = 0;
  private reserved = 0;
  private reservedT = 0;
  private chargesSeen = 0;
  private readonly end = { x: 0, y: 0 };

  constructor(private readonly predictor: MovePredictor) {}

  reset(): void {
    this.facing = NaN;
    this.held = false;
    this.runT = 0;
    this.reserved = 0;
  }

  /** Call before every predicted tick with the input of that tick. `facing` is the direction the player looks. */
  tick(input: PlayerInput, hud: PlayerHud, layout: RoomLayout | null, facing: number): void {
    const down = (input.buttons & Btn.Dash) !== 0;
    const pressed = down && !this.held;
    this.held = down;
    if (this.runT > 0) {
      this.runT -= SIM_DT;
      if (this.runT <= 1e-6) {
        this.runT = 0;
        this.facing = NaN;
      }
    }
    const charges = hud.slots[Slot.Dash]?.charges ?? 0;
    if (this.reserved > 0) {
      this.reservedT -= SIM_DT;
      if (this.reservedT <= 0) this.reserved = 0;
      else if (charges < this.chargesSeen) this.reserved = Math.max(0, this.reserved - (this.chargesSeen - charges));
    }
    this.chargesSeen = charges;
    if (pressed) this.start(input, hud, layout, facing);
  }

  private start(input: PlayerInput, hud: PlayerHud, layout: RoomLayout | null, facing: number): void {
    const slot = hud.slots[Slot.Dash];
    const dash = hud.dash;
    if (!layout || !dash || dash.dist <= 0 || !slot || !slot.usable || this.runT > 0) return;
    if (slot.charges - this.reserved < 1 || hud.moveSpeed <= 0 || hud.downedT >= 0 || hud.moveFlags.inverted) return;
    const dir = input.ax !== 0 || input.ay !== 0 ? Math.atan2(input.ay, input.ax) : input.mx !== 0 || input.my !== 0 ? Math.atan2(input.my, input.mx) : facing;
    const p = this.predictor;
    const end = sweepPath(layout, p.predictedX, p.predictedY, dir, dash.dist, hud.radius, false, this.end);
    // whole ticks, the exact distance: the host shortens the way at walls, not the time
    const ticks = Math.max(1, Math.ceil(dash.dur / SIM_DT - 1e-6));
    const time = ticks * SIM_DT;
    p.forceMove((end.x - p.predictedX) / time, (end.y - p.predictedY) / time, time, true);
    this.facing = dir;
    this.runT = time;
    this.reserved++;
    this.reservedT = ANSWER_S;
  }
}
