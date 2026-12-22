/** Join a lobby: in-app QR scanner, manual code entry, offline (two-way QR) flow. */
import { installState } from '@/pwa/install';
import type { LobbyError, LobbyState, LobbyTicket, ManualHandshake, NetSession } from '@/net/api';
import { button, panelFrame, spinner, topBar } from '../../core/components';
import { clear, h, setText } from '../../core/dom';
import { fmtLobbyCode } from '../../core/format';
import { Scope } from '../../core/lifecycle';
import { Screen } from '../../core/view';
import { hasProgress } from '../settings/backup';
import { SIGNALING_TEXT, copyText, linkText, localName, pasteText, toLobbyError } from '../shared';
import { dropJoinLink, keepJoinLink } from '../joinLink';
import { reloadApp } from '../reload';
import { forgetRejoin, rememberRejoin, ticketText } from '../rejoin';
import { errorPanel, qrCard, retryButton, setLobbySession, stepper, rememberHandshake } from './common';
import { ScannerView } from './scanner';

type Mode = 'scan' | 'connecting' | 'error' | 'offline_scan' | 'offline_answer';

const CODE_HINT = 'Sechs Zeichen, wie auf dem Gerät des Hosts angezeigt. Der Host bestätigt deinen Beitritt.';
const OFFLINE_STEPS = ['Angebot scannen', 'Antwort zeigen', 'Verbinden'];

/** This lobby does not exist (for us) any more: trying the same ticket again is pointless. */
const GONE: ReadonlySet<LobbyError> = new Set(['invalid_code', 'expired', 'rejected', 'closed_by_host']);

export class LobbyJoinScreen extends Screen {
  private body = h('div.rd-screen__body.rd-lobby');
  private status = h('div.rd-topbar__sub');
  private view = new Scope();
  private sessionScope = new Scope();
  private session: NetSession | null = null;
  private handshake: ManualHandshake | null = null;
  private handedOver = false;
  private attempt = 0;
  private mode: Mode = 'scan';
  private lastHint = 0;
  private code = '';
  /** Ticket of the online join that is running or just failed. */
  private ticket: LobbyTicket | null = null;
  /** The next version of the app is needed for this ticket: a reload continues the join. */
  private keepTicket = false;

  mount(): void {
    this.el.append(topBar({ title: 'Lobby beitreten', onBack: () => this.onBack(), backLabel: 'Zurück' }), this.body);
    this.el.querySelector('.rd-topbar__spacer')?.before(this.status);
    this.scope.add(this.view);
    this.scope.add(this.sessionScope);
    const text = this.param<string | null>('ticketText', null);
    if (text) {
      const ticket = this.ctx.net.parseTicket(text);
      if (ticket) {
        void this.join(ticket);
        return;
      }
      this.ctx.toast('Der Beitrittslink ist ungültig oder beschädigt.', 'bad');
    }
    if (this.param('offline', false) || this.ctx.profile.profile.settings.gameplay.network.signaling === 'manual') this.showOfflineScan();
    else this.showScan();
  }

  override unmount(): void {
    if (!this.handedOver) this.dropSession('cancelled');
    if (!this.keepTicket) dropJoinLink();
  }

  override onBack(): boolean {
    if (this.mode === 'scan') {
      this.ctx.navigate('main');
    } else {
      // given up on purpose: neither a reload nor the main menu brings this lobby up again
      if (this.mode === 'connecting') {
        dropJoinLink();
        forgetRejoin();
      }
      this.dropSession('cancelled');
      this.showScan();
    }
    return true;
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
    clear(this.body);
    this.body.dataset.mode = mode;
    return this.view;
  }

  // ── scan + manual code ─────────────────────────────────────────────────────
  private showScan(): void {
    const v = this.freshView('scan');
    setText(this.status, '');
    const scanner = new ScannerView(v, { onResult: (text) => this.onScan(text, scanner) });

    const input = h('input.rd-input.rd-codeinput', {
      type: 'text',
      inputMode: 'text',
      placeholder: 'ABC-DEF',
      autocomplete: 'off',
      autocapitalize: 'characters',
      spellcheck: false,
      enterKeyHint: 'go',
      value: fmtLobbyCode(this.code),
      aria: { label: 'Lobbycode mit sechs Zeichen' },
    });
    input.setAttribute('autocorrect', 'off');
    const hint = h('p.rd-note', CODE_HINT);
    const go = button({ label: 'Beitreten', icon: 'check', variant: 'primary', block: true, disabled: true, onClick: () => submit() });
    const refresh = (): void => {
      go.disabled = this.code.length !== 6;
    };
    const submit = (): void => {
      const ticket = this.ctx.net.parseTicket(this.code);
      if (!ticket) {
        setText(hint, 'Diesen Code gibt es nicht. Erlaubt sind die Buchstaben A–Z ohne I und O sowie die Ziffern 2–9.');
        hint.classList.add('rd-bad');
        this.ctx.audio.play('ui_error');
        return;
      }
      input.blur();
      void this.join(ticket);
    };
    input.addEventListener('input', () => {
      const raw = input.value;
      hint.classList.remove('rd-bad');
      setText(hint, CODE_HINT);
      // longer than "ABC-DEF" = pasted: a link or "code.secret" joins at once, a bare code only fills the field
      const pasted = raw.length > 7 ? this.ctx.net.parseTicket(raw.trim()) : null;
      if (pasted?.secret) {
        input.blur();
        void this.join(pasted);
        return;
      }
      if (!pasted && raw.includes('://')) {
        this.code = '';
        setText(hint, 'Das ist kein gültiger Beitrittslink. Bitte kopiere den Link des Hosts vollständig.');
        hint.classList.add('rd-bad');
      } else {
        this.code = pasted ? pasted.code : raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      }
      input.value = fmtLobbyCode(this.code);
      refresh();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && this.code.length === 6) submit();
    });
    refresh();

    this.body.append(
      h(
        'div.rd-lobby__scancol',
        panelFrame({ ornate: true, flush: true, class: 'rd-lobby__scanpanel' }, scanner.el),
        h('p.rd-note.rd-lobby__scanhint', 'Halte den QR-Code des Hosts in den Rahmen. Bei wenig Licht hilft es, die Displayhelligkeit des anderen Geräts zu erhöhen.'),
      ),
      h(
        'div.rd-lobby__side',
        h('div.rd-eyebrow', 'Oder Code eingeben'),
        input,
        hint,
        go,
        h('div.rd-grow'),
        h(
          'div.rd-row.rd-wrap',
          button({
            label: 'Link einfügen',
            icon: 'link',
            variant: 'ghost',
            size: 'sm',
            onClick: async () => {
              const text = await pasteText();
              const ticket = text ? this.ctx.net.parseTicket(text.trim()) : null;
              if (ticket) void this.join(ticket);
              else this.ctx.toast('In der Zwischenablage liegt kein gültiger Beitrittslink.', 'bad');
            },
          }),
          button({ label: 'Offline-Modus (ohne Internetdienst)', icon: 'wifi', variant: 'ghost', size: 'sm', onClick: () => this.showOfflineScan() }),
        ),
      ),
    );
    void scanner.start();
  }

  private onScan(text: string, scanner: ScannerView): void {
    const ticket = this.ctx.net.parseTicket(text);
    if (ticket) {
      scanner.stop();
      this.ctx.audio.play('ui_confirm');
      void this.join(ticket);
      return;
    }
    // a long payload that is not a ticket is most likely an offline offer: switch flows automatically
    if (text.length > 120) {
      scanner.stop();
      this.showOfflineScan(text);
      return;
    }
    const now = Date.now();
    if (now - this.lastHint > 4000) {
      this.lastHint = now;
      this.ctx.toast('Das ist kein Lobbycode von Rogue Duo.', 'info');
    }
  }

  // ── online join ────────────────────────────────────────────────────────────
  private async join(ticket: LobbyTicket): Promise<void> {
    this.dropSession('restart');
    const attempt = this.attempt;
    this.ticket = ticket;
    this.keepTicket = false;
    this.freshView('connecting');
    const title = h('div.rd-h2', 'Suche die Lobby …');
    const sub = h('p.rd-text-sm.rd-dim', ticket.secret ? 'Verbinde über den Vermittlungsdienst.' : 'Ohne QR-Code muss der Host deinen Beitritt bestätigen.');
    const log = h('ul.rd-lobby__log');
    // the iPhone camera opens links in Safari, whose storage the installed app does not share
    const st = installState();
    const wrongPlace = st.ios && !st.standalone && !hasProgress(this.ctx.profile.profile);
    this.body.append(
      h(
        'div.rd-lobby__busy',
        h('div.rd-lobby__code.rd-lobby__code--sm.rd-num', fmtLobbyCode(ticket.code)),
        spinner(true),
        title,
        sub,
        wrongPlace ? h('p.rd-note.rd-lobby__appnote', 'App schon installiert? Scanne den Code dort unter „Lobby beitreten“ – hier im Browser beginnt ein eigener Spielstand.') : null,
        log,
        button({ label: 'Abbrechen', variant: 'ghost', size: 'sm', onClick: () => this.onBack() }),
      ),
    );
    const paint = (state: LobbyState): void => {
      if (this.mode !== 'connecting') return;
      setText(this.status, SIGNALING_TEXT[state.signaling]);
      setText(title, state.link === 'signaling' && !ticket.secret ? 'Warte auf die Bestätigung des Hosts …' : linkText(state));
      clear(log);
      for (const entry of state.log.slice(-3)) log.appendChild(h('li', entry));
    };
    const pref = this.ctx.profile.profile.settings.gameplay.network.signaling;
    try {
      const session = await this.ctx.net.join({ name: localName(this.ctx), ticket, signaling: pref === 'mqtt' ? 'mqtt' : 'auto' });
      if (this.scope.disposed || attempt !== this.attempt) {
        session.close('cancelled');
        return;
      }
      this.adopt(session, paint, () => void this.join(ticket));
    } catch (err) {
      if (this.scope.disposed || attempt !== this.attempt) return;
      const e = toLobbyError(err);
      this.showError(e.code, e.detail, () => void this.join(ticket));
    }
  }

  private adopt(session: NetSession, paint: (state: LobbyState) => void, retry?: () => void): void {
    this.session = session;
    setLobbySession(session);
    const onState = (state: LobbyState): void => {
      if (state.link === 'connected') {
        this.handedOver = true;
        // offline sessions have no ticket: they come back through the two-way code exchange
        if (state.signaling !== 'manual') rememberRejoin(this.ticket);
        this.ctx.audio.play('ui_confirm');
        this.ctx.navigate('lobby_room', { session });
        return;
      }
      if (state.error) {
        this.showError(state.error, state.errorDetail, retry);
        return;
      }
      paint(state);
    };
    this.sessionScope.add(session.on('state', onState));
    onState(session.state);
  }

  private showError(code: LobbyError, detail: string | undefined, retry?: () => void): void {
    const offline = this.mode.startsWith('offline');
    this.dropSession('error');
    this.freshView('error');
    if (!offline && this.ticket && code === 'version_mismatch') {
      // the ticket is still good – this app is only too old for it
      this.keepTicket = true;
      keepJoinLink(ticketText(this.ticket));
    }
    if (!offline && GONE.has(code)) {
      dropJoinLink();
      forgetRejoin();
    }
    // codes that cannot succeed on a retry go back to scanning instead
    const retryable = retry && code !== 'invalid_code' && code !== 'expired' && code !== 'lobby_full' && code !== 'rejected' && code !== 'closed_by_host' && code !== 'version_mismatch';
    this.body.append(
      h(
        'div.rd-lobby__center',
        errorPanel(
          code,
          detail,
          retryable ? retryButton(retry) : null,
          button({ label: offline ? 'Neu scannen' : 'Anderen Code scannen', icon: 'camera', variant: retryable ? 'secondary' : 'primary', onClick: () => (offline ? this.showOfflineScan() : this.showScan()) }),
          code === 'version_mismatch' ? button({ label: 'App neu laden', icon: 'swap', onClick: () => void reloadApp() }) : null,
          offline ? null : button({ label: 'Offline-Modus (ohne Internetdienst)', icon: 'qr', onClick: () => this.showOfflineScan() }),
        ),
      ),
    );
  }

  // ── offline (two-way QR) ───────────────────────────────────────────────────
  private showOfflineScan(prefilled?: string): void {
    this.dropSession('restart');
    const v = this.freshView('offline_scan');
    setText(this.status, SIGNALING_TEXT.manual);
    const hint = h('p.rd-text-sm', 'Der Host wählt ', h('b', 'Lobby erstellen → Offline-Modus'), '. Scanne den angezeigten Angebots-Code.');
    const scanner = new ScannerView(v, { onResult: (text) => void this.acceptOffer(text, scanner, hint) });
    this.body.append(
      panelFrame({ ornate: true, flush: true, class: 'rd-lobby__scanpanel' }, scanner.el),
      h(
        'div.rd-lobby__side',
        stepper(OFFLINE_STEPS, 0),
        h('div.rd-h2', 'Schritt 1: Angebot scannen'),
        hint,
        h('p.rd-note', 'Kein Internet nötig – beide Geräte müssen nur im selben WLAN sein (oder eines nutzt den Hotspot des anderen).'),
        h('div.rd-grow'),
        h(
          'div.rd-row.rd-wrap',
          button({ label: 'Online beitreten', icon: 'wifi', size: 'sm', onClick: () => this.showScan() }),
          button({
            label: 'Angebot einfügen',
            icon: 'scroll',
            variant: 'ghost',
            size: 'sm',
            onClick: async () => {
              const text = await pasteText();
              if (text) void this.acceptOffer(text.trim(), scanner, hint);
              else this.ctx.toast('Die Zwischenablage ist leer oder nicht lesbar.', 'bad');
            },
          }),
        ),
      ),
    );
    if (prefilled) void this.acceptOffer(prefilled, scanner, hint);
    else void scanner.start();
  }

  private async acceptOffer(text: string, scanner: ScannerView, hint: HTMLElement): Promise<void> {
    scanner.pause();
    this.dropSession('restart');
    const attempt = this.attempt;
    try {
      const { session, handshake } = this.ctx.net.manual({ name: localName(this.ctx), role: 'client' });
      this.session = session;
      this.handshake = handshake;
      rememberHandshake(session, handshake);
      const answer = await handshake.acceptOffer(text);
      if (this.scope.disposed || attempt !== this.attempt) return;
      scanner.stop();
      this.showAnswer(answer, session);
    } catch (err) {
      if (this.scope.disposed || attempt !== this.attempt) return;
      console.warn('[lobby] offer rejected', toLobbyError(err));
      this.dropSession('error');
      setText(hint, 'Das war kein gültiger Angebots-Code. Bitte den Code vom Gerät des Hosts scannen.');
      hint.classList.add('rd-bad');
      this.ctx.audio.play('ui_error');
      scanner.resume();
      if (scanner.current !== 'scanning') void scanner.start();
    }
  }

  private showAnswer(answer: string, session: NetSession): void {
    this.freshView('offline_answer');
    const line = h('span', 'Warte darauf, dass der Host den Code scannt …');
    const log = h('ul.rd-lobby__log');
    this.body.append(
      panelFrame({ ornate: true, tight: true, class: 'rd-lobby__qrpanel rd-lobby__qrpanel--dense' }, qrCard(answer)),
      h(
        'div.rd-lobby__side',
        stepper(OFFLINE_STEPS, 1),
        h('div.rd-h2', 'Schritt 2: Antwort zeigen'),
        h('p.rd-text-sm', 'Der Host tippt auf ', h('b', 'Antwort scannen'), ' und richtet seine Kamera auf diesen Code. Danach verbindet ihr euch automatisch.'),
        h('div.rd-lobby__status', spinner(), line),
        log,
        h('div.rd-grow'),
        h(
          'div.rd-row.rd-wrap',
          button({ label: 'Neu beginnen', icon: 'camera', size: 'sm', onClick: () => this.showOfflineScan() }),
          button({
            label: 'Code kopieren',
            icon: 'scroll',
            variant: 'ghost',
            size: 'sm',
            onClick: async () => this.ctx.toast((await copyText(answer)) ? 'Antwort kopiert.' : 'Kopieren nicht möglich.', 'info'),
          }),
        ),
      ),
    );
    this.adopt(
      session,
      (state) => {
        if (this.mode !== 'offline_answer') return;
        if (state.link === 'connecting' || state.link === 'reconnecting') setText(line, linkText(state));
        clear(log);
        for (const entry of state.log.slice(-3)) log.appendChild(h('li', entry));
      },
      undefined,
    );
  }
}
