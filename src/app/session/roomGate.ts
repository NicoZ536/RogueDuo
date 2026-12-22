/**
 * Holds the simulation while a new room is being built on the screens: nobody gets hit in the dark. The host waits
 * for its own renderer and for the partner's ('roomShown'), at most MAX_HOLD_S so that a stuck device never blocks
 * the run. Rooms are counted, so a late answer for the previous room is ignored. A partner who comes (back) in the
 * middle of a room gets the same grace.
 */
export const MAX_HOLD_S = 12;

export class RoomGate {
  /** Number of the current room (sent along with the layout). */
  room = 0;
  private waitLocal = false;
  private waitRemote = false;
  private held = 0;

  get closed(): boolean {
    return this.waitLocal || this.waitRemote;
  }

  /** A new room was sent to the renderer(s). */
  close(local: boolean, remote: boolean): void {
    this.room++;
    this.waitLocal = local;
    this.waitRemote = remote;
    this.held = 0;
  }

  /** The partner has to build the running room (joined or came back): the count goes on, an own wait stays. */
  joinRemote(): void {
    this.room++;
    this.waitRemote = true;
    this.held = 0;
  }

  shownLocal(): void {
    this.waitLocal = false;
  }

  shownRemote(room: number): void {
    if (room === this.room) this.waitRemote = false;
  }

  /** The partner left or lost the link: nobody to wait for. */
  dropRemote(): void {
    this.waitRemote = false;
  }

  /** Advance the time limit. Returns true while the simulation has to wait. */
  tick(dt: number): boolean {
    if (!this.closed) return false;
    this.held += dt;
    if (this.held >= MAX_HOLD_S) {
      this.waitLocal = false;
      this.waitRemote = false;
    }
    return this.closed;
  }
}
