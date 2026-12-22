/**
 * 'portal' panel — Expeditionsportal. Step flow Gebiet → Expedition → Schwierigkeit → Modifikatoren → Aufbruch,
 * the co-op proposal handshake (RunState.proposal + ready flags) and the portal's building upgrade view.
 *
 * Params: { step?: PortalStep, regionId?: RegionId, view?: 'upgrade' }.
 */
import { DB } from '@/data/registry';
import { buildingLevel, regionUnlocked } from '@/meta';
import type { ExpeditionSetup } from '@/sim/api';
import type { RegionId } from '@/shared/ids';
import { button } from '../../../core/components';
import { clear, h } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { Panel } from '../../../core/view';
import { headerRow, pendingProposal, randomSeed, roman, sessionInfo, type SessionInfo } from '../shared';
import { PORTAL_STEPS, STEP_LABELS, firstOpenStep, initialSelection, makeSetup, proposalView, stepError, type PortalSelection, type PortalStep, type ProposalView } from './model';
import { renderDifficultyStep, renderExpeditionStep, renderModifierStep, renderRegionStep, type StepHost } from './steps';
import { renderSummaryStep, type SummaryHost } from './summary';
import { buildingUpgradeView } from './upgrade';

/** Seconds a solo request may stay unanswered before the panel gives the controls back. */
const DEPART_TIMEOUT_MS = 10000;

export class PortalPanel extends Panel {
  override title = 'Expeditionsportal';
  override layout = 'full' as const;

  private step: PortalStep = 'region';
  private view: 'flow' | 'upgrade' = 'flow';
  private sel: PortalSelection = { regionId: null, expeditionId: null, difficultyId: null, modifiers: [] };
  private customSeed: number | null = null;
  /** Setup this device requested and that has not started yet. */
  private ownPending: ExpeditionSetup | null = null;
  /** The host published our proposal at least once (so its disappearance means "declined"). */
  private sawOwnProposal = false;
  private cancelDepartTimer: (() => void) | null = null;
  private renderScope: Scope | null = null;
  private runKey = '';
  private readonly headEl = h('div.rdx-headslot');
  private readonly mainEl = h('div.rdx-main');

  mount(): void {
    this.el.classList.add('rdx-body', 'rdx-portal');
    this.el.append(this.headEl, this.mainEl);
    const campaign = this.ctx.profile.profile.campaign;
    this.sel = initialSelection(campaign);
    const regionId = this.param<RegionId | null>('regionId', null);
    if (regionId && DB.regions.has(regionId) && regionUnlocked(campaign, regionId)) {
      this.sel.regionId = regionId;
      this.sel.expeditionId = null;
    }
    const step = this.param<PortalStep | null>('step', null);
    if (step && PORTAL_STEPS.includes(step)) this.step = this.reachable(step);
    if (this.param<string>('view', 'flow') === 'upgrade') this.view = 'upgrade';
    if (this.proposal().mode === 'theirs') this.step = 'summary';
    this.runKey = this.computeRunKey();

    this.sub(this.ctx.profile.on('change', (e) => e.what !== 'settings' && this.render()));
    const game = this.ctx.game;
    if (game) {
      this.sub(game.on('run', () => this.onRun()));
      this.sub(game.on('proposal', () => this.onRun()));
      this.sub(game.on('link', () => this.render()));
    }
    this.render();
  }

  override onBack(): boolean {
    if (this.view === 'upgrade') {
      this.view = 'flow';
      this.render();
      return true;
    }
    if (this.proposal().mode !== 'none') return false; // a pending start keeps its step; back closes the panel
    const i = PORTAL_STEPS.indexOf(this.step);
    if (i > 0) {
      this.step = PORTAL_STEPS[i - 1]!;
      this.render();
      return true;
    }
    return false;
  }

  // ── state ──────────────────────────────────────────────────────────────────
  private info(): SessionInfo {
    return sessionInfo(this.ctx);
  }

  private proposal(): ProposalView {
    const info = this.info();
    return proposalView({ serverProposal: pendingProposal(info.game), ownPending: this.ownPending, localIndex: info.localIndex, coop: info.coop, ready: info.run?.ready ?? null });
  }

  /** The furthest step that may be shown when asked for `step` (earlier steps must be complete). */
  private reachable(step: PortalStep): PortalStep {
    const campaign = this.ctx.profile.profile.campaign;
    for (const s of PORTAL_STEPS) {
      if (s === step) return s;
      if (stepError(campaign, this.sel, s)) return s;
    }
    return step;
  }

  private goto(step: PortalStep): void {
    if (this.proposal().mode !== 'none') return;
    const target = this.reachable(step);
    if (target !== step) {
      const err = stepError(this.ctx.profile.profile.campaign, this.sel, target);
      if (err) this.ctx.toast(err, 'info');
    }
    this.step = target;
    this.view = 'flow';
    this.render();
  }

  private next(): void {
    const campaign = this.ctx.profile.profile.campaign;
    const err = stepError(campaign, this.sel, this.step);
    if (err) {
      this.ctx.toast(err, 'bad');
      return;
    }
    const i = PORTAL_STEPS.indexOf(this.step);
    if (i < PORTAL_STEPS.length - 1) this.step = PORTAL_STEPS[i + 1]!;
    this.render();
  }

  // ── session ────────────────────────────────────────────────────────────────
  private computeRunKey(): string {
    const game = this.ctx.game;
    const run = game?.run;
    if (!game || !run) return '';
    const p = pendingProposal(game);
    return [run.scene, p ? `${p.ready[0]}/${p.ready[1]}` : '-', p ? `${p.by}:${p.setup.seed}:${p.setup.expeditionId}:${p.setup.difficulty}:${p.setup.modifiers.join(',')}` : '-', run.players.map((x) => (x ? `${x.name}/${x.level}/${x.connected}` : '-')).join('|'), run.startSparks?.coop ?? '-'].join(';');
  }

  private onRun(): void {
    const key = this.computeRunKey();
    if (key === this.runKey) return;
    this.runKey = key;
    const info = this.info();
    if (!info.inHub) {
      // the expedition (or another scene) started: the portal has done its job
      this.clearPending();
      this.close();
      return;
    }
    const server = pendingProposal(info.game);
    if (server && server.by === info.localIndex) this.sawOwnProposal = true;
    if (!server && this.ownPending && this.sawOwnProposal) {
      // our published proposal vanished while still in the hub: the partner declined (or the host dropped it)
      this.clearPending();
      this.ctx.toast(`${info.partner?.name ?? 'Dein Partner'} hat den Vorschlag abgelehnt.`, 'info');
    }
    if (server && server.by !== info.localIndex) {
      if (this.ownPending) this.clearPending(); // the partner's newer proposal replaces ours
      if (this.step !== 'summary' || this.view !== 'flow') this.ctx.toast(`${info.partner?.name ?? 'Dein Partner'} schlägt eine Expedition vor.`, 'info');
      this.step = 'summary';
      this.view = 'flow';
    }
    this.render();
  }

  private clearPending(): void {
    this.ownPending = null;
    this.sawOwnProposal = false;
    this.cancelDepartTimer?.();
    this.cancelDepartTimer = null;
  }

  private depart(): void {
    const campaign = this.ctx.profile.profile.campaign;
    const open = firstOpenStep(campaign, this.sel);
    if (open) {
      this.ctx.toast(stepError(campaign, this.sel, open) ?? 'Die Auswahl ist unvollständig.', 'bad');
      this.step = open;
      this.render();
      return;
    }
    const info = this.info();
    const game = info.game;
    if (!game || !info.inHub || this.ownPending) return;
    const setup = makeSetup(this.sel, this.customSeed ?? randomSeed());
    this.ownPending = setup;
    this.sawOwnProposal = false;
    game.requestExpedition(setup);
    if (!info.coop) {
      this.cancelDepartTimer = this.scope.timeout(() => {
        if (!this.ownPending) return;
        this.clearPending();
        this.ctx.toast('Das Portal hat nicht reagiert. Bitte versucht es erneut.', 'bad');
        this.render();
      }, DEPART_TIMEOUT_MS);
    }
    this.render();
  }

  private confirm(): void {
    this.ctx.game?.command({ c: 'ready', ready: true });
    this.render();
  }

  /** Withdraw the own proposal or decline the partner's (the proposal is gone for both). */
  private withdraw(): void {
    const mode = this.proposal().mode;
    this.ctx.game?.cancelProposal();
    this.clearPending();
    if (mode === 'theirs') this.ctx.toast('Vorschlag abgelehnt.', 'info');
    this.render();
  }

  /** Take back the own confirmation of the partner's proposal (the proposal stays open). */
  private unready(): void {
    this.ctx.game?.command({ c: 'ready', ready: false });
    this.render();
  }

  // ── rendering ──────────────────────────────────────────────────────────────
  private render(): void {
    if (this.scope.disposed) return;
    this.renderScope?.dispose();
    const scope = (this.renderScope = this.scope.child());
    const profile = this.ctx.profile.profile;
    const campaign = profile.campaign;
    const proposal = this.proposal();
    if (proposal.mode !== 'none' && this.view === 'flow') this.step = 'summary';

    this.renderHead(proposal);
    clear(this.mainEl);
    this.mainEl.className = `rdx-main rdx-main--${this.view === 'upgrade' ? 'upgrade' : this.step}`;

    if (this.view === 'upgrade') {
      this.mainEl.appendChild(buildingUpgradeView(this.ctx, scope, 'portal').el);
      return;
    }

    const list = h('div.rdx-listcol');
    const side = h('div.rdx-side');
    this.mainEl.append(list, side);
    const base = {
      campaign,
      sel: this.sel,
      scope,
      list,
      side,
      toast: (text: string, style?: 'info' | 'good' | 'bad') => this.ctx.toast(text, style),
      next: () => this.next(),
      openUpgrade: () => {
        this.view = 'upgrade';
        this.render();
      },
    } satisfies StepHost;

    switch (this.step) {
      case 'region':
        renderRegionStep(base);
        break;
      case 'expedition':
        renderExpeditionStep(base);
        break;
      case 'difficulty':
        renderDifficultyStep(base);
        break;
      case 'modifiers':
        renderModifierStep(base);
        break;
      case 'summary': {
        const host: SummaryHost = {
          campaign,
          profile,
          scope,
          list,
          side,
          info: this.info(),
          proposal,
          setup: proposal.setup ?? { regionId: this.sel.regionId as RegionId, expeditionId: this.sel.expeditionId ?? '', difficulty: this.sel.difficultyId ?? '', modifiers: this.sel.modifiers },
          customSeed: this.customSeed,
          setCustomSeed: (seed) => {
            this.customSeed = seed;
          },
          depart: () => this.depart(),
          confirm: () => this.confirm(),
          withdraw: () => this.withdraw(),
          unready: () => this.unready(),
          openUpgrade: base.openUpgrade,
        };
        renderSummaryStep(host);
        break;
      }
    }
  }

  private renderHead(proposal: ProposalView): void {
    clear(this.headEl);
    const campaign = this.ctx.profile.profile.campaign;
    const upgrade = this.view === 'upgrade';
    const firstStep = this.step === PORTAL_STEPS[0] || proposal.mode !== 'none';
    const backLabel = upgrade ? 'Zurück zur Auswahl' : firstStep ? 'Portal schließen' : 'Einen Schritt zurück';
    const head = headerRow({ backLabel, onBack: () => (this.onBack() ? undefined : this.close()) });

    if (upgrade) {
      head.el.appendChild(h('div.rdx-head__title', 'Ausbau des Portals'));
    } else {
      const stepper = h('div.rdx-steps', { role: 'tablist', aria: { label: 'Schritte' } });
      const locked = proposal.mode !== 'none';
      const current = PORTAL_STEPS.indexOf(this.step);
      PORTAL_STEPS.forEach((step, i) => {
        const done = i < current && !stepError(campaign, this.sel, step);
        const b = h(
          'button.rdx-step',
          { type: 'button', role: 'tab', class: [i === current && 'is-active', done && 'is-done'], aria: { selected: i === current, label: `Schritt ${i + 1}: ${STEP_LABELS[step]}` }, data: { step } },
          h('span.rdx-step__n', done ? icon('check', 14) : roman(i + 1)),
          h('span.rdx-step__label', STEP_LABELS[step]),
        );
        if (locked && i !== current) b.disabled = true;
        b.addEventListener('click', () => i !== current && this.goto(step));
        stepper.appendChild(b);
      });
      head.el.appendChild(stepper);
    }

    head.el.appendChild(h('div.rd-grow'));
    if (!upgrade) {
      const level = buildingLevel(campaign, 'portal');
      const b = button({ label: `Ausbau · Stufe ${fmtInt(level)}`, icon: 'upgrade', size: 'sm', onClick: () => {
        this.view = 'upgrade';
        this.render();
      } });
      b.dataset.role = 'open-upgrade';
      head.el.appendChild(b);
    }
    this.headEl.appendChild(head.el);
  }
}
