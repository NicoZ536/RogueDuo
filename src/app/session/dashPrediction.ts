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
  /** A dash asked for as a command since the last tick, with its aim (0, 0 = no manual aim). */
  private asked = false;
  private readonly aim = { x: 0, y: 0 };
  private runT = 0;
  private reserved = 0;
  private reservedT = 0;
  private chargesSeen = 0;
  private readonly end = { x: 0, y: 0 };

  constructor(private readonly predictor: MovePredictor) {}

  reset(): void {
    this.facing = NaN;
    this.held = this.asked = false;
    this.runT = 0;
    this.reserved = 0;
  }

  /** The dash was requested as a command (that is how every input device does it): predict it with the next tick. */
  press(ax: number, ay: number): void {
    this.asked = true;
    this.aim.x = ax;
    this.aim.y = ay;
  }

  /** Nothing is predicted right now (pause, new room): a press must not come to life later. */
  dropPress(): void {
    this.asked = false;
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
    if (this.asked) {
      this.asked = false;
      this.start(this.aim.x, this.aim.y, input, hud, layout, facing);
    } else if (pressed) this.start(input.ax, input.ay, input, hud, layout, facing);
  }

  private start(ax: number, ay: number, input: PlayerInput, hud: PlayerHud, layout: RoomLayout | null, facing: number): void {
    const slot = hud.slots[Slot.Dash];
    const dash = hud.dash;
    if (!layout || !dash || dash.dist <= 0 || !slot || !slot.usable || this.runT > 0) return;
    if (slot.charges - this.reserved < 1 || hud.moveSpeed <= 0 || hud.downedT >= 0 || hud.moveFlags.inverted) return;
    const dir = ax !== 0 || ay !== 0 ? Math.atan2(ay, ax) : input.mx !== 0 || input.my !== 0 ? Math.atan2(input.my, input.mx) : facing;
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
