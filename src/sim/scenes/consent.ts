/**
 * What both players have to agree on in a run: leaving it early ("Aufgeben") and returning to the hub from the
 * results. Shared by every scene with a run frame (ExpeditionScene, BasicArenaScene).
 *
 * Votes live in RunState.abandon / RunState.ready. They are counted when a command arrives and when a player is
 * taken out of the run: a partner who is gone for good no longer blocks what the other one agreed to.
 */
import type { PlayerCommand } from '../api';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';
import type { SceneHost } from './scene';

/** The part of a scene the consent needs. */
export interface RunFrame {
  /** The run is over, only the results are left. */
  readonly done: boolean;
  /** End the run as failed. */
  finish(success: boolean): void;
}

export class RunConsent {
  /** Who was in the run at the last tick. */
  private readonly crew: (PlayerState | null)[] = [null, null];

  constructor(
    private readonly w: World,
    private readonly host: SceneHost,
    private readonly frame: RunFrame,
  ) {}

  /** A new run starts: nobody has agreed to anything. */
  reset(): void {
    this.w.run.abandon = [false, false];
  }

  /** Handles 'ready' and 'abandon'. False = another command. */
  command(player: number, cmd: PlayerCommand): boolean {
    const w = this.w;
    if (cmd.c === 'ready') {
      if (!this.frame.done) return true;
      w.run.ready[player] = cmd.ready;
      w.touchRun();
      if (this.all(w.run.ready)) this.toHub();
      return true;
    }
    if (cmd.c === 'abandon') {
      const ab = this.votes();
      ab[player] = true;
      w.touchRun();
      this.tryAbandon(ab);
      return true;
    }
    return false;
  }

  /**
   * Once per tick, first thing: a player who was taken out of the run gives no consent any more (a later partner has
   * to give their own), and what the other one already agreed to no longer waits for it. True = the scene is over.
   */
  step(): boolean {
    const w = this.w;
    const ab = this.votes();
    const ready = w.run.ready;
    let left = false;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i] ?? null;
      if (p === this.crew[i]) continue;
      if (this.crew[i]) {
        left = true;
        ab[i] = ready[i] = false;
      }
      this.crew[i] = p;
    }
    if (!left) return false;
    w.touchRun();
    if (this.tryAbandon(ab)) return true;
    if (!this.frame.done || !this.all(ready)) return false;
    this.toHub();
    return true;
  }

  private votes(): boolean[] {
    return this.w.run.abandon ?? (this.w.run.abandon = [false, false]);
  }

  private tryAbandon(ab: readonly boolean[]): boolean {
    if (!this.all(ab)) return false;
    if (!this.frame.done) this.frame.finish(false);
    this.toHub();
    return true;
  }

  /** Every connected player agreed (and there is one). */
  private all(votes: readonly boolean[]): boolean {
    let any = false;
    for (let i = 0; i < 2; i++) {
      const p = this.w.players[i];
      if (!p || !p.connected) continue;
      any = true;
      if (!votes[i]) return false;
    }
    return any;
  }

  private toHub(): void {
    this.w.emit({ t: 'toHub' });
    this.host.enterHub();
  }
}
