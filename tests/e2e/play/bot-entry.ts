/**
 * Lets the scripted expedition bots of the unit tests play inside the real app (bundled by play.cjs, injected into
 * the page): the bot only presses inputs and sends commands, everything else is the shipped game.
 */
import { Bots } from '../../unit/sim/expedition/kit';
import type { GameSimImpl } from '../../../src/sim';
import type { PlayerCommand, PlayerInput } from '../../../src/sim/api';

interface HostInternals {
  sim: GameSimImpl;
  setInput(i: PlayerInput): void;
  command(c: PlayerCommand): void;
}

class PageBot extends Bots {
  tickOnce(): void {
    this.tick += 2; // one decision per rendered frame (about two sim ticks)
    this.think(0);
  }
}

function start(game: unknown, patient: boolean): { stop(): void; bot: PageBot } {
  const host = game as HostInternals;
  const press = host.setInput.bind(host);
  const real = host.sim;
  // the bot talks to a stand-in that routes inputs / commands through the app's own session interface
  const sim = Object.create(real, {
    setInput: { value: (_p: number, input: PlayerInput) => press(input) },
    command: { value: (_p: number, c: PlayerCommand) => host.command(c) },
    world: { get: () => real.world },
    run: { get: () => real.run },
    layout: { get: () => real.layout },
  }) as GameSimImpl;
  host.setInput = () => {}; // the touch layer must not overwrite the bot
  const bot = new PageBot(sim, { patient });
  let on = true;
  const loop = (): void => {
    if (!on) return;
    if (!real.run.paused || real.run.cutscene || real.run.dialog) bot.tickOnce();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return { stop: () => { on = false; host.setInput = press; }, bot };
}

(window as unknown as { __playBot: typeof start }).__playBot = start;
