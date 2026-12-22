/** Host a lobby: online (QR + code via signaling) or offline (two-way QR without any service). */
import type { LobbyError, LobbyState, ManualHandshake, NetSession } from '@/net/api';
import { button, panelFrame, progressBar, spinner, topBar } from '../../core/components';
import { clear, h, setText } from '../../core/dom';
import { fmtClock, fmtLobbyCode } from '../../core/format';
import { icon } from '../../core/icon';
import { Scope } from '../../core/lifecycle';
import { Screen } from '../../core/view';
import { SIGNALING_TEXT, copyText, linkText, localName, pasteText, toLobbyError } from '../shared';
import { errorPanel, qrCard, retryButton, setLobbySession, stepper, rememberHandshake } from './common';
import { joinFailedText, joinRequestCard } from './joinAssist';
import { ScannerView } from './scanner';

type Mode = 'creating' | 'online' | 'error' | 'offline_offer' | 'offline_scan' | 'offline_wait';

const OFFLINE_STEPS = ['Angebot zeigen', 'Antwort scannen', 'Verbinden'];

export class LobbyHostScreen extends Screen {
  private body = h('div.rd-screen__body.rd-lobby');
  private status = h('div.rd-topbar__sub');
  private view = new Scope();
  private session: NetSession | null = null;
  private handshake: ManualHandshake | null = null;
  private sessionScope = new Scope();
  private handedOver = false;
  private attempt = 0;
  private mode: Mode = 'creating';
  private offer = '';
  // online view parts updated in place
  private ttlTotal = 0;
  private parts: { code: HTMLElement; qr: HTMLElement; countdown: HTMLElement; bar: ReturnType<typeof progressBar>; line: HTMLElement; log: HTMLElement; pending: HTMLElement; failed: HTMLElement; qrText: string } | null = null;

  mount(): void {
    this.el.append(topBar({ title: 'Lobby erstellen', onBack: () => this.cancel(), backLabel: 'Abbrechen' }), this.body);
    this.el.querySelector('.rd-topbar__spacer')?.before(this.status);
    this.scope.add(this.view);
    this.scope.add(this.sessionScope);
    this.scope.interval(() => this.tick(), 500);
    const pref = this.ctx.profile.profile.settings.gameplay.network.signaling;
    if (this.param('offline', false) || pref === 'manual') void this.startOffline();
    else void this.startOnline();
  }

  override unmount(): void {
    if (!this.handedOver) this.dropSession('cancelled');
  }

  override onBack(): boolean {
    if (this.mode === 'offline_scan') {
      this.showOffer();
      return true;
    }
    this.cancel();
    return true;
  }

  private cancel(): void {
    this.dropSession('cancelled');
    this.ctx.navigate('main');
  }

  private dropSession(reason: string): void {
    this.attempt++;
    this.sessionScope.dispose();
    this.sessionScope = this.scope.child();
    const s = this.session;
    this.session = null;
    this.handshake = null;
    if (s) {
      setLobbySession(null);
      try {
        s.close(reason);
      } catch (err) {
        console.warn('[lobby] close failed', err);
      }
    }
  }

  private freshView(mode: Mode): Scope {
    this.mode = mode;
    this.view.dispose();
    this.view = this.scope.child();
    this.parts = null;
    clear(this.body);
    this.body.dataset.mode = mode;
    return this.view;
  }

  // ── online ─────────────────────────────────────────────────────────────────
  private async startOnline(): Promise<void> {
    this.dropSession('restart');
    const attempt = this.attempt;
    this.freshView('creating');
    setText(this.status, 'Online-Vermittlung');
    this.body.append(h('div.rd-lobby__busy', spinner(true), h('div.rd-h2', 'Lobby wird erstellt …'), h('p.rd-text-sm.rd-dim', 'Verbinde mit dem Vermittlungsdienst.')));
    const pref = this.ctx.profile.profile.settings.gameplay.network.signaling;
    try {
      const session = await this.ctx.net.host({ name: localName(this.ctx), signaling: pref === 'mqtt' ? 'mqtt' : 'auto' });
      if (this.scope.disposed || attempt !== this.attempt) {
        session.close('cancelled');
        return;
      }
      this.adopt(session);
      this.showOnline();
      this.onState(session.state);
    } catch (err) {
      if (this.scope.disposed || attempt !== this.attempt) return;
      const e = toLobbyError(err);
      this.showError(e.code, e.detail);
    }
  }

  private adopt(session: NetSession): void {
    this.session = session;
    setLobbySession(session);
    this.sessionScope.add(session.on('state', (s) => this.onState(s)));
  }

  private onState(state: LobbyState): void {
    if (state.link === 'connected' && state.players[1]) {
      this.handedOver = true;
      this.ctx.audio.play('ui_confirm');
      this.ctx.navigate('lobby_room', { session: this.session });
      return;
    }
    // A guest who cancelled or could not connect leaves the lobby open: code and QR stay valid for the next attempt.
    // Without a signaling service there is no lobby to return to – the code exchange has to start over.
    const open = state.link === 'signaling' && state.signaling !== 'manual';
    if (state.error && !open) {
      this.showError(state.error, state.errorDetail);
      return;
    }
    if (this.mode === 'online') this.paintOnline(state);
    else if (this.mode === 'offline_wait') this.paintOfflineWait(state);
  }

  private showOnline(): void {
    const v = this.freshView('online');
    const state = this.session!.state;
    setText(this.status, SIGNALING_TEXT[state.signaling]);
    this.ttlTotal = 0;
    const qr = h('div.rd-lobby__qr');
    const code = h('div.rd-lobby__code.rd-num', { aria: { label: 'Lobbycode' } });
    const countdown = h('span.rd-num');
    const bar = progressBar({ value: 1, max: 1 });
    const line = h('span');
    const log = h('ul.rd-lobby__log');
    const pending = h('div.rd-lobby__pending');
    const failed = h('p.rd-text-sm.rd-bad', { hidden: true, role: 'status' });
    this.parts = { code, qr, countdown, bar, line, log, pending, failed, qrText: '' };
    const share = button({ label: 'Link teilen', icon: 'link', size: 'sm', onClick: () => void this.share() });
    v.add(() => undefined);
    this.body.append(
      panelFrame({ ornate: true, tight: true, class: 'rd-lobby__qrpanel' }, qr),
      h(
        'div.rd-lobby__side',
        h('div.rd-eyebrow', 'Lobbycode'),
        code,
        h('div.rd-lobby__ttl', h('div.rd-row', icon('hourglass', 16), h('span.rd-text-sm.rd-dim', 'Gültig noch '), countdown), bar.el),
        h('div.rd-lobby__status', spinner(), line),
        failed,
        log,
        pending,
        h('div.rd-grow'),
        h('div.rd-row.rd-wrap.rd-lobby__extras', share, button({ label: 'Offline-Modus (ohne Internetdienst)', icon: 'wifi', variant: 'ghost', size: 'sm', onClick: () => void this.startOffline() })),
      ),
    );
    this.paintOnline(state);
  }

  private paintOnline(state: LobbyState): void {
    const p = this.parts;
    if (!p) return;
    if (state.ticket) setText(p.code, fmtLobbyCode(state.ticket.code));
    if (state.joinUrl && state.joinUrl !== p.qrText) {
      p.qrText = state.joinUrl;
      clear(p.qr);
      p.qr.appendChild(qrCard(state.joinUrl, 'Mit der Kamera oder in „Lobby beitreten“ scannen'));
    }
    setText(p.line, linkText(state));
    p.failed.hidden = !state.error;
    if (state.error) setText(p.failed, joinFailedText(state));
    clear(p.log);
    for (const entry of state.log.slice(-3)) p.log.appendChild(h('li', entry));
    clear(p.pending);
    if (state.pendingJoin) {
      p.pending.appendChild(joinRequestCard(state.pendingJoin.name, (accept) => this.session?.confirmJoin(accept)));
    }
    p.pending.parentElement?.classList.toggle('has-pending', !!state.pendingJoin);
    this.tick();
  }

  private tick(): void {
    const p = this.parts;
    const expires = this.session?.state.ticket?.expires;
    if (!p || this.mode !== 'online' || !expires) return;
    const left = (expires - Date.now()) / 1000;
    if (this.ttlTotal <= 0) this.ttlTotal = Math.max(left, 1);
    setText(p.countdown, fmtClock(left));
    p.bar.set(Math.max(0, left), this.ttlTotal);
    p.countdown.classList.toggle('rd-bad', left < 60);
    if (left <= 0 && this.session?.state.link !== 'connecting') {
      this.dropSession('expired');
      this.showError('expired', undefined);
    }
  }

  private async share(): Promise<void> {
    const url = this.session?.state.joinUrl;
    if (!url) return;
    const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
    if (typeof nav.share === 'function') {
      try {
        await nav.share({ title: 'ROGUE DUO – ECLIPSE', text: 'Tritt meiner Lobby bei:', url });
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }
    if (await copyText(url)) this.ctx.toast('Beitrittslink kopiert.', 'good');
    else this.ctx.toast('Der Link konnte nicht kopiert werden.', 'bad');
  }

  private showError(code: LobbyError, detail: string | undefined): void {
    const offline = this.mode.startsWith('offline');
    this.dropSession('error');
    this.freshView('error');
    setText(this.status, '');
    this.body.append(
      h(
        'div.rd-lobby__center',
        errorPanel(
          code,
          detail,
          retryButton(() => void (offline ? this.startOffline() : this.startOnline())),
          offline
            ? button({ label: 'Online-Lobby versuchen', icon: 'wifi', onClick: () => void this.startOnline() })
            : button({ label: 'Offline-Modus (ohne Internetdienst)', icon: 'qr', onClick: () => void this.startOffline() }),
          button({ label: 'Zurück', variant: 'ghost', onClick: () => this.cancel() }),
        ),
      ),
    );
  }

  // ── offline (two-way QR) ───────────────────────────────────────────────────
  private async startOffline(): Promise<void> {
    this.dropSession('restart');
    const attempt = this.attempt;
    this.freshView('creating');
    setText(this.status, SIGNALING_TEXT.manual);
    this.body.append(h('div.rd-lobby__busy', spinner(true), h('div.rd-h2', 'Offline-Angebot wird erzeugt …'), h('p.rd-text-sm.rd-dim', 'Dafür ist kein Internetdienst nötig – nur ein gemeinsames WLAN oder ein Hotspot.')));
    try {
      const { session, handshake } = this.ctx.net.manual({ name: localName(this.ctx), role: 'host' });
      this.adopt(session);
      this.handshake = handshake;
      rememberHandshake(session, handshake);
      const offer = await handshake.createOffer();
      if (this.scope.disposed || attempt !== this.attempt) return;
      this.offer = offer;
      this.showOffer();
    } catch (err) {
      if (this.scope.disposed || attempt !== this.attempt) return;
      this.mode = 'offline_offer';
      const e = toLobbyError(err);
      this.showError(e.code, e.detail);
    }
  }

  private showOffer(): void {
    this.freshView('offline_offer');
    this.body.append(
      panelFrame({ ornate: true, tight: true, class: 'rd-lobby__qrpanel rd-lobby__qrpanel--dense' }, qrCard(this.offer)),
      h(
        'div.rd-lobby__side',
        stepper(OFFLINE_STEPS, 0),
        h('div.rd-h2', 'Schritt 1: Angebot zeigen'),
        h('p.rd-text-sm', 'Dein Partner wählt ', h('b', 'Lobby beitreten → Offline-Modus'), ' und scannt diesen Code. Danach zeigt sein Gerät einen Antwort-Code an.'),
        h('p.rd-note', 'Beide Geräte müssen im selben WLAN sein (oder eines nutzt den Hotspot des anderen).'),
        h('div.rd-grow'),
        h(
          'div.rd-row.rd-wrap',
          button({ label: 'Antwort scannen', icon: 'camera', variant: 'primary', onClick: () => this.showAnswerScan() }),
          button({
            label: 'Code kopieren',
            icon: 'scroll',
            variant: 'ghost',
            size: 'sm',
            onClick: async () => this.ctx.toast((await copyText(this.offer)) ? 'Angebot kopiert.' : 'Kopieren nicht möglich.', 'info'),
          }),
        ),
      ),
    );
  }

  private showAnswerScan(): void {
    const v = this.freshView('offline_scan');
    const hint = h('p.rd-text-sm', 'Halte den Antwort-Code deines Partners in den Rahmen.');
    const scanner = new ScannerView(v, { onResult: (text) => void this.acceptAnswer(text, scanner, hint) });
    this.body.append(
      panelFrame({ ornate: true, flush: true, class: 'rd-lobby__scanpanel' }, scanner.el),
      h(
        'div.rd-lobby__side',
        stepper(OFFLINE_STEPS, 1),
        h('div.rd-h2', 'Schritt 2: Antwort scannen'),
        hint,
        h('div.rd-grow'),
        h(
          'div.rd-row.rd-wrap',
          button({ label: 'Zurück zum Angebot', icon: 'qr', size: 'sm', onClick: () => this.showOffer() }),
          button({
            label: 'Antwort einfügen',
            icon: 'scroll',
            variant: 'ghost',
            size: 'sm',
            onClick: async () => {
              const text = await pasteText();
              if (text) void this.acceptAnswer(text.trim(), scanner, hint);
              else this.ctx.toast('Die Zwischenablage ist leer oder nicht lesbar.', 'bad');
            },
          }),
        ),
      ),
    );
    void scanner.start();
  }

  private async acceptAnswer(text: string, scanner: ScannerView, hint: HTMLElement): Promise<void> {
    const hs = this.handshake;
    if (!hs) return;
    scanner.pause();
    const attempt = this.attempt;
    try {
      await hs.acceptAnswer(text);
      if (this.scope.disposed || attempt !== this.attempt) return;
      scanner.stop();
      this.showOfflineWait();
    } catch (err) {
      if (this.scope.disposed || attempt !== this.attempt) return;
      const e = toLobbyError(err);
      console.warn('[lobby] answer rejected', e);
      setText(hint, 'Das war kein gültiger Antwort-Code. Bitte den Code vom Gerät deines Partners scannen.');
      hint.classList.add('rd-bad');
      this.ctx.audio.play('ui_error');
      scanner.resume();
    }
  }

  private showOfflineWait(): void {
    this.freshView('offline_wait');
    const line = h('div.rd-h2');
    const log = h('ul.rd-lobby__log');
    this.body.append(h('div.rd-lobby__busy', stepper(OFFLINE_STEPS, 2), spinner(true), line, log, button({ label: 'Abbrechen', variant: 'ghost', size: 'sm', onClick: () => this.cancel() })));
    if (this.session) this.onState(this.session.state);
  }

  private paintOfflineWait(state: LobbyState): void {
    const line = this.body.querySelector('.rd-h2');
    const log = this.body.querySelector('.rd-lobby__log');
    if (line) setText(line, linkText(state));
    if (log) {
      clear(log);
      for (const entry of state.log.slice(-3)) log.appendChild(h('li', entry));
    }
  }
}
