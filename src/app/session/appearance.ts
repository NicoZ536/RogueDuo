/** Hands what the players wear (weapon family, cosmetics) from the shared run state to the renderer. */
import { DB } from '../../data/registry';
import type { GameRenderer } from '../../render/api';
import type { PlayerLook, RunState } from '../../sim/api';

const value = (id: string | undefined): string | null => (id ? (DB.cosmetics.find(id)?.value ?? null) : null);

export class AppearanceSync {
  /** null = nothing sent yet: the first sync of a session always resets what the last one left behind. */
  private readonly keys: (string | null)[] = [null, null];

  constructor(private readonly renderer: Pick<GameRenderer, 'setPlayerAppearance'>) {}

  /** Call when RunState changed; only real changes reach the renderer. */
  sync(run: RunState): void {
    for (let i = 0; i < 2; i++) {
      const look: PlayerLook | undefined = run.players[i]?.look;
      const key = look ? `${look.weapon ?? ''}|${look.tint ?? ''}|${look.aura ?? ''}|${look.trail ?? ''}|${look.glow ?? ''}` : '';
      if (key === this.keys[i]) continue;
      this.keys[i] = key;
      this.renderer.setPlayerAppearance?.(i, {
        weapon: look?.weapon ?? null,
        tint: value(look?.tint),
        aura: value(look?.aura),
        trail: value(look?.trail),
        glow: value(look?.glow),
      });
    }
  }
}
