/**
 * Training hall tab "Übungsplatz": live DPS meter (RunState.training), scene controls through
 * ctx.game.command({ c: 'training', … }), entering / leaving the hall through ctx.game.requestScene() and quick
 * links to the build panels.
 */
import type { PanelId } from '@/app/api';
import type { PlayerCommand } from '@/sim/api';
import { button, toggle } from '../../../core/components';
import { h, setText } from '../../../core/dom';
import { fmtClock, fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { hasPanel } from '../../../core/registry';
import { BUILD_TAB, TabView, type BuildingPanel } from '../shared/base';
import { scrollBox } from '../shared/widgets';
import { DUMMY_ARG, averageDps, trainingAccess, trainingPlace, type TrainingPlace } from './model';

type TrainingAction = Extract<PlayerCommand, { c: 'training' }>['action'];

/** How long the panel waits for the requested scene change before it reports a failure. */
const SCENE_TIMEOUT_MS = 2500;

export class ArenaTab extends TabView {
  private readonly meterEl = h('div.rd-cx-meter');
  private readonly sideEl: HTMLDivElement;
  private place: TrainingPlace | null = null;
  /** Scene change requested and not confirmed yet. */
  private pending: 'training' | 'hub' | null = null;
  // live nodes (updated in place on every run change)
  private dpsEl: HTMLElement | null = null;
  private totalEl: HTMLElement | null = null;
  private timeEl: HTMLElement | null = null;
  private avgEl: HTMLElement | null = null;
  private foesEl: HTMLElement | null = null;
  private aiToggle: ReturnType<typeof toggle> | null = null;
  private godToggle: ReturnType<typeof toggle> | null = null;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.el.classList.add('rd-cx-train');
    this.sideEl = scrollBox(scope, 'rd-cx-train__side');
    this.el.append(this.meterEl, this.sideEl);
  }

  render(): void {
    this.place = trainingPlace(this.ctx.game);
    this.renderMeter();
    this.renderSide();
    this.paintLive();
  }

  override onRun(): void {
    const place = trainingPlace(this.ctx.game);
    if (place !== this.place) {
      this.pending = null;
      this.render();
    } else this.paintLive();
  }

  // ── meter ──────────────────────────────────────────────────────────────────
  private renderMeter(): void {
    const access = trainingAccess(this.ctx.profile.profile.campaign);
    this.dpsEl = this.totalEl = this.timeEl = this.avgEl = this.foesEl = null;
    this.meterEl.replaceChildren();
    this.meterEl.append(h('div.rd-eyebrow', 'Schadensmesser'));
    if (!access.meter) {
      const btn = button({ label: 'Zum Ausbau', icon: 'upgrade', size: 'sm', onClick: () => this.host.showTab(BUILD_TAB) });
      this.meterEl.append(h('div.rd-cx-meter__locked', icon('lock:gold', 32), h('p.rd-text-sm.rd-dim', `Reva misst euren Schaden erst mit dem Übungsplatz: ${access.meterReq}.`), btn));
      return;
    }
    if (this.place !== 'training') {
      this.meterEl.append(h('div.rd-cx-meter__locked', icon('target:gold', 32), h('p.rd-text-sm.rd-dim', 'Der Schadensmesser läuft, sobald ihr in der Trainingshalle auf Puppen oder Gegner einschlagt.')));
      return;
    }
    this.dpsEl = h('div.rd-cx-meter__dps.rd-num', '0');
    this.totalEl = h('span.rd-num', '0');
    this.timeEl = h('span.rd-num', '0:00');
    this.avgEl = h('span.rd-num', '0');
    this.foesEl = h('span.rd-num', '0');
    this.meterEl.append(
      this.dpsEl,
      h('div.rd-cx-meter__unit', 'Schaden pro Sekunde · letzte 5 s'),
      h(
        'div.rd-cx-meter__grid',
        h('span', 'Gesamtschaden'),
        this.totalEl,
        h('span', 'Kampfzeit'),
        this.timeEl,
        h('span', 'Ø Schaden pro Sekunde'),
        this.avgEl,
        h('span', 'Aktive Gegner'),
        this.foesEl,
      ),
    );
  }

  /** Update numbers and switches from the current RunState without rebuilding anything. */
  private paintLive(): void {
    const game = this.ctx.game;
    const t = game?.run.training ?? null;
    if (!game || !t) return;
    if (this.dpsEl) setText(this.dpsEl, fmtInt(t.dps));
    if (this.totalEl) setText(this.totalEl, fmtInt(t.total));
    if (this.timeEl) setText(this.timeEl, fmtClock(t.time));
    if (this.avgEl) setText(this.avgEl, fmtInt(averageDps(t)));
    if (this.foesEl) setText(this.foesEl, fmtInt(game.run.enemiesLeft));
    this.aiToggle?.set(t.ai);
    this.godToggle?.set(t.god);
  }

  // ── controls ───────────────────────────────────────────────────────────────
  private send(action: TrainingAction, arg?: string): boolean {
    const game = this.ctx.game;
    if (!game || trainingPlace(game) !== 'training') {
      this.ctx.toast('Das geht nur in der Trainingshalle.', 'bad');
      return false;
    }
    game.command(arg === undefined ? { c: 'training', action } : { c: 'training', action, arg });
    return true;
  }

  private renderSide(): void {
    this.aiToggle = this.godToggle = null;
    const nodes: (Node | null)[] = [];
    const access = trainingAccess(this.ctx.profile.profile.campaign);
    if (this.place === 'training') {
      const t = this.ctx.game?.run.training;
      this.aiToggle = toggle({ label: 'Gegner-KI', value: t?.ai ?? true, onChange: () => this.send('toggleAi') });
      this.godToggle = toggle({ label: 'Unverwundbar', value: t?.god ?? false, onChange: () => this.send('godmode') });
      this.aiToggle.el.dataset.action = 'toggleAi';
      this.godToggle.el.dataset.action = 'godmode';
      nodes.push(
        h(
          'div.rd-cx-train__grid',
          this.action('Puppe aufstellen', 'target', 'spawn', () => {
            if (!access.dummy) return void this.ctx.toast('Übungspuppen stellt Reva erst auf, wenn die Halle steht.', 'bad');
            if (this.send('spawn', DUMMY_ARG)) this.ctx.toast('Reva stellt eine weitere Übungspuppe vor euch auf.', 'info');
          }),
          this.action('Gegner wählen', 'skull', 'pick', () => this.host.showTab('gegner')),
        ),
        h('div.rd-cx-train__switch', h('div', h('div.rd-cx-train__label', 'Gegner-KI'), h('div.rd-note', 'Aus: Gegner stehen still und greifen nicht an.')), this.aiToggle.el),
        h('div.rd-cx-train__switch', h('div', h('div.rd-cx-train__label', 'Unverwundbar'), h('div.rd-note', 'Ihr nehmt keinen Schaden.')), this.godToggle.el),
        h(
          'div.rd-cx-train__grid',
          this.action('Feld räumen', 'trash', 'clear', () => {
            if (this.send('clear')) this.ctx.toast('Alle Gegner und Puppen entfernt.', 'info');
          }),
          this.action('Zurücksetzen', 'swap', 'reset', () => {
            if (this.send('reset')) this.ctx.toast('Halle zurückgesetzt: Puppen, Messung und Abklingzeiten sind wie zu Beginn.', 'info');
          }),
        ),
      );
    } else {
      nodes.push(this.placeCard());
    }
    nodes.push(this.links());
    if (this.place === 'training') {
      const leaving = this.pending === 'hub';
      const btn = button({ label: leaving ? 'Kehre zurück …' : 'Zur Zuflucht zurückkehren', icon: 'home', variant: 'ghost', block: true, disabled: leaving, onClick: () => this.requestScene('hub') });
      btn.dataset.action = 'leave';
      nodes.push(btn);
    }
    const top = this.sideEl.scrollTop;
    this.sideEl.replaceChildren(...nodes.filter((n): n is Node => n !== null));
    this.sideEl.scrollTop = top;
  }

  private action(label: string, iconId: string, id: string, onClick: () => void): HTMLButtonElement {
    const btn = button({ label, icon: iconId, size: 'sm', block: true, onClick });
    btn.dataset.action = id;
    return btn;
  }

  private placeCard(): HTMLElement {
    if (this.place === 'hub') {
      const entering = this.pending === 'training';
      const btn = button({ label: entering ? 'Betrete die Halle …' : 'Trainingshalle betreten', icon: 'training', variant: 'primary', block: true, disabled: entering, onClick: () => this.requestScene('training') });
      btn.dataset.action = 'enter';
      return h('div.rd-cx-train__place', h('div.rd-h2', 'Ihr steht in der Zuflucht'), h('p.rd-text-sm.rd-dim', 'In Revas Halle könnt ihr Puppen und Gegner aufstellen, euren Schaden messen und Builds ohne Risiko ausprobieren.'), btn);
    }
    if (this.place === 'elsewhere') {
      return h('div.rd-cx-train__place', h('div.rd-h2', 'Die Halle ist weit weg'), h('p.rd-text-sm.rd-dim', 'Während einer Expedition bleibt die Trainingshalle geschlossen. Kehrt in die Zuflucht zurück, um zu trainieren.'));
    }
    return h('div.rd-cx-train__place', h('div.rd-h2', 'Kein laufendes Spiel'), h('p.rd-text-sm.rd-dim', 'Die Trainingshalle betretet ihr aus der Zuflucht. Startet ein Spiel, dann wartet Reva hier auf euch.'));
  }

  private links(): HTMLElement | null {
    const items: { id: PanelId; label: string; icon: string }[] = [
      { id: 'skilltree', label: 'Talentbaum', icon: 'talent' },
      { id: 'inventory', label: 'Inventar', icon: 'backpack' },
    ];
    const buttons = items
      .filter((i) => hasPanel(i.id))
      .map((i) => {
        const btn = button({ label: i.label, icon: i.icon, size: 'sm', variant: 'ghost', block: true, onClick: () => this.ui.openPanel(i.id) });
        btn.dataset.link = i.id;
        return btn;
      });
    if (buttons.length === 0) return null;
    return h('div.rd-cx-train__links', h('div.rd-eyebrow', 'Build anpassen'), h('div.rd-cx-train__grid', ...buttons));
  }

  /**
   * Hub ↔ training hall through GameClient.requestScene (the host decides). The panel waits for the RunState to
   * confirm the change and reports honestly when it does not happen.
   */
  private requestScene(scene: 'training' | 'hub'): void {
    const game = this.ctx.game;
    if (!game || this.pending) return;
    this.pending = scene;
    this.renderSide();
    try {
      game.requestScene(scene);
    } catch (err) {
      console.error(`[codex] requesting scene "${scene}" failed`, err);
    }
    if (trainingPlace(this.ctx.game) === scene) {
      this.pending = null;
      this.render();
      return;
    }
    this.scope.timeout(() => {
      if (this.pending !== scene) return;
      this.pending = null;
      if (trainingPlace(this.ctx.game) !== scene) {
        this.ctx.toast(scene === 'training' ? 'Die Trainingshalle lässt sich gerade nicht betreten. Im Koop entscheidet der Host.' : 'Der Rückweg in die Zuflucht ist gerade versperrt. Im Koop entscheidet der Host.', 'bad');
      }
      this.render();
    }, SCENE_TIMEOUT_MS);
  }
}
