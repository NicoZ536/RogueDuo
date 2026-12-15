/**
 * Minimal 'game' screen used until the HUD registers the real one through UiRoot.onGameScreen(): transparent,
 * with a menu button that reaches the in-game settings and lets the player leave the session.
 */
import { iconButton } from '../core/components';
import { h } from '../core/dom';
import { Screen } from '../core/view';

export class FallbackGameScreen extends Screen {
  override backTarget = null;
  override clear = true;

  mount(): void {
    const { ctx } = this;
    this.el.classList.add('rd-fallbackgame');
    this.el.append(
      h(
        'div.rd-fallbackgame__bar',
        iconButton({ icon: 'gear', label: 'Einstellungen', onClick: () => this.ui.openPanel('settings') }),
        iconButton({ icon: 'door', label: 'Sitzung verlassen', variant: 'danger', onClick: () => void this.leave() }),
      ),
    );
    this.sub(ctx.game?.on('closed', () => ctx.navigate('main')) ?? (() => undefined));
  }

  override onBack(): boolean {
    void this.leave();
    return true;
  }

  private async leave(): Promise<void> {
    const ok = await this.ctx.confirm({ title: 'Sitzung verlassen?', text: 'Du kehrst ins Hauptmenü zurück. Nicht gesicherter Expeditionsfortschritt geht verloren.', ok: 'Verlassen', cancel: 'Weiterspielen', danger: true });
    if (!ok) return;
    if (this.ctx.game) this.ctx.game.leave('menu');
    else this.ctx.navigate('main');
  }
}
