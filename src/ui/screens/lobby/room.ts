/** Lobby room: both players, class / ready state, connection quality, start of the session. */
import type { LinkStats, LobbyPlayer, LobbyState, NetMessage, NetSession } from '@/net/api';
import { LOBBY_ERROR_TEXT } from '@/net/api';
import type { ClassId } from '@/shared/ids';
import { badge, button, panelFrame, setButtonLabel, signalBars, spinner, topBar } from '../../core/components';
import { clear, h, setText } from '../../core/dom';
import { fmtInt, fmtMs, fmtPercent } from '../../core/format';
import { icon } from '../../core/icon';
import { Scope } from '../../core/lifecycle';
import { Screen } from '../../core/view';
import { selectClass } from '../classes/character';
import { ROUTE_TEXT, classDef, classIcon, linkText, localName } from '../shared';
import { forgetRejoin, touchRejoin } from '../rejoin';
import { getLobbySession, lobbyStartHooks, setLobbySession } from './common';
import { attachJoinAssist, type JoinAssist } from './joinAssist';

export class LobbyRoomScreen extends Screen {
  private session: NetSession | null = null;
  private classId: ClassId | null = null;
  private ready = false;
  private starting = false;
  private handedOver = false;
  private partnerGone: string | null = null;
  private testing = false;
  private lastTest: LinkStats | null = null;
  /** The host's start signal arrived before this device had a class (it is sent only once). */
  private pendingStart: NetMessage | null = null;
  private assist: JoinAssist | null = null;

  private cards: [HTMLElement, HTMLElement] = [h('div.rd-pcard'), h('div.rd-pcard')];
  private cardScopes: [Scope, Scope] = [new Scope(), new Scope()];
  private cardKeys: [string, string] = ['', ''];
  private portraits: ({ update(dt: number): void; dispose(): void } | null)[] = [null, null];
  private bars = signalBars(0);
  private linkLine = h('div.rd-link__line');
  private linkStats = h('div.rd-link__stats.rd-note');
  private banner = h('div.rd-room__banner');
  private bannerKey = '';
  private readyBtn!: HTMLButtonElement;
  private startBtn: HTMLButtonElement | null = null;
  private testBtn!: HTMLButtonElement;
  private hint = h('div.rd-note.rd-room__hint');

  mount(): void {
    const { ctx } = this;
    this.session = this.param<NetSession | null>('session', null) ?? getLobbySession();
    this.el.classList.add('rd-room');
    this.el.append(topBar({ title: 'Seelenbund', sub: this.session ? (this.session.role === 'host' ? 'Du bist Host' : 'Du bist Gast') : '', onBack: () => void this.leave(), backLabel: 'Lobby verlassen' }));

    const session = this.session;
    if (!session) {
      this.el.append(
        h(
          'div.rd-lobby__center',
          panelFrame({ ornate: true }, h('div.rd-h2', 'Keine aktive Lobby'), h('p.rd-text-sm.rd-dim', 'Die Verbindung zu dieser Lobby besteht nicht mehr.'), button({ label: 'Zum Hauptmenü', variant: 'primary', onClick: () => ctx.navigate('main') })),
        ),
      );
      return;
    }
    setLobbySession(session);

    const p = ctx.profile.profile;
    const preferred = p.activeClass ?? p.settings.gameplay.lastClass;
    this.classId = preferred && classDef(preferred) ? preferred : null;

    const isHost = session.role === 'host';
    this.readyBtn = button({ label: 'Bereit', icon: 'check', onClick: () => this.toggleReady() });
    this.testBtn = button({ label: 'Verbindung testen', variant: 'ghost', size: 'sm', class: 'rd-link__test', onClick: () => void this.testConnection() });
    const actions = h('div.rd-room__actions', button({ label: 'Klasse wählen', icon: 'swap', onClick: () => this.pickClass() }), this.readyBtn);
    if (isHost) {
      this.startBtn = button({ label: 'Zur Letzten Zuflucht aufbrechen', icon: 'gate', variant: 'primary', disabled: true, onClick: () => void this.start() });
      actions.appendChild(this.startBtn);
    }

    this.el.append(
      this.banner,
      h('div.rd-room__stage', this.cards[0], h('div.rd-link', h('div.rd-link__chain', icon('link:soul', 30)), this.bars.el, this.linkLine, this.linkStats, this.testBtn), this.cards[1]),
      h('div.rd-room__bottom', this.hint, actions),
    );

    this.scope.add(this.cardScopes[0]);
    this.scope.add(this.cardScopes[1]);
    this.scope.add(() => this.disposePortraits());
    this.scope.raf((dt) => {
      this.portraits[0]?.update(dt);
      this.portraits[1]?.update(dt);
    });

    this.sub(
      session.on('state', (s) => {
        if (s.role === 'client' && s.link === 'connected') touchRejoin(s.ticket);
        this.render(s);
      }),
    );
    // a partner who had to restart the app comes back while this screen is open: by code (to be confirmed) or QR
    if (isHost) this.assist = this.sub(attachJoinAssist(this.ui, session));
    this.sub(
      session.on('disconnected', (e) => {
        this.pendingStart = null;
        if (e.final) {
          this.partnerGone = e.reason || 'left';
          this.ready = false;
          this.render(session.state);
        }
      }),
    );
    this.sub(
      session.on('connected', (e) => {
        this.partnerGone = null;
        if (e.resumed) ctx.toast('Verbindung wiederhergestellt.', 'good');
        this.announce();
        this.render(session.state);
      }),
    );
    this.sub(
      session.on('message', (msg) => {
        if (session.role !== 'client' || this.starting || !lobbyStartHooks().isHostStart(msg)) return;
        if (this.classId) {
          this.startClient(session, this.classId, msg);
          return;
        }
        this.pendingStart = msg;
        this.render(session.state);
      }),
    );
    this.sub(ctx.profile.on('change', (e) => (e.what === 'settings' || e.what === 'character' || e.what === 'all') && this.announce()));

    this.announce();
    this.render(session.state);
  }

  private startClient(session: NetSession, classId: ClassId, trigger: NetMessage): void {
    this.pendingStart = null;
    this.starting = true;
    this.handedOver = true;
    this.render(session.state);
    lobbyStartHooks()
      .clientStart(this.ctx, session, classId, trigger)
      .catch((err) => {
        console.error('[lobby] client start failed', err);
        this.starting = false;
        this.handedOver = false;
        this.ctx.toast('Der Start ist fehlgeschlagen. Bitte versucht es erneut.', 'bad');
        if (!this.scope.disposed) this.render(session.state);
      });
  }

  override unmount(): void {
    if (!this.handedOver && this.session) {
      // left on purpose or the host is gone; after a mere timeout the way back stays open (main menu)
      if (this.session.role === 'client' && this.partnerGone !== 'timeout') forgetRejoin();
      setLobbySession(null);
      try {
        this.session.close('left');
      } catch (err) {
        console.warn('[lobby] close failed', err);
      }
    }
  }

  override onBack(): boolean {
    void this.leave();
    return true;
  }

  private async leave(): Promise<void> {
    if (this.session && !this.partnerGone && this.session.state.link !== 'closed' && this.session.state.link !== 'failed') {
      const ok = await this.ctx.confirm({ title: 'Lobby verlassen?', text: 'Die Verbindung zu deinem Partner wird getrennt.', ok: 'Verlassen', cancel: 'Bleiben', danger: true });
      if (!ok || this.scope.disposed) return;
    }
    this.ctx.navigate('main');
  }

  private level(): number {
    const c = this.classId ? this.ctx.profile.profile.characters[this.classId] : undefined;
    return c?.level ?? 1;
  }

  /** Tell the partner (and the host's lobby state) who we are. */
  private announce(): void {
    const s = this.session;
    if (!s || s.state.link !== 'connected') return;
    s.send({ m: 'lobbySet', classId: this.classId, level: this.level(), ready: this.ready, name: localName(this.ctx) });
  }

  private pickClass(): void {
    this.ui.openPanel('class_overview', {
      pick: true,
      classId: this.classId,
      onPick: (id: ClassId) => {
        this.classId = id;
        const { session, pendingStart } = this;
        const def = classDef(id);
        if (session && pendingStart && def && !this.starting) {
          // the host is already playing and waits for nothing but this choice
          selectClass(this.ctx, def);
          this.announce();
          this.startClient(session, id, pendingStart);
          return;
        }
        this.announce();
        if (session) this.render(session.state);
      },
    });
  }

  private toggleReady(): void {
    if (!this.classId) {
      this.ctx.toast('Wähle zuerst eine Klasse.', 'info');
      this.pickClass();
      return;
    }
    if (!this.ready) selectClass(this.ctx, classDef(this.classId)!);
    this.ready = !this.ready;
    this.ctx.audio.play(this.ready ? 'ui_confirm' : 'ui_back');
    this.announce();
    if (this.session) this.render(this.session.state);
  }

  private async start(): Promise<void> {
    const s = this.session;
    if (!s || !this.classId || this.starting) return;
    this.starting = true;
    this.handedOver = true;
    this.render(s.state);
    try {
      await lobbyStartHooks().hostStart(this.ctx, s, this.classId);
    } catch (err) {
      console.error('[lobby] host start failed', err);
      this.starting = false;
      this.handedOver = false;
      this.ctx.toast('Der Aufbruch ist fehlgeschlagen. Bitte versucht es erneut.', 'bad');
      if (!this.scope.disposed) this.render(s.state);
    }
  }

  private async testConnection(): Promise<void> {
    const s = this.session;
    if (!s || this.testing) return;
    this.testing = true;
    this.testBtn.disabled = true;
    setButtonLabel(this.testBtn, 'Teste …');
    try {
      this.lastTest = await s.testConnection();
      this.ctx.toast(`Verbindungstest: ${fmtMs(this.lastTest.rtt)} Ping · ${ROUTE_TEXT[this.lastTest.route]}`, this.lastTest.quality >= 3 ? 'good' : 'info');
    } catch (err) {
      console.warn('[lobby] connection test failed', err);
      this.ctx.toast('Der Verbindungstest ist fehlgeschlagen.', 'bad');
    } finally {
      this.testing = false;
      if (!this.scope.disposed) {
        setButtonLabel(this.testBtn, 'Verbindung testen');
        this.render(s.state);
      }
    }
  }

  // ── rendering ──────────────────────────────────────────────────────────────
  private render(state: LobbyState): void {
    const local = state.role === 'host' ? 0 : 1;
    const remote = 1 - local;
    const me: LobbyPlayer = { name: localName(this.ctx), classId: this.classId, level: this.level(), ready: this.ready, connected: true, isHost: local === 0 };
    const partner = this.partnerGone ? null : state.players[remote];
    this.renderCard(local, me, true, state);
    this.renderCard(remote, partner, false, state);

    // link
    const stats = this.lastTest && state.stats ? { ...state.stats } : (state.stats ?? this.lastTest);
    const connected = state.link === 'connected' && !this.partnerGone;
    this.bars.set(connected && stats ? stats.quality : 0);
    setText(this.linkLine, this.partnerGone ? 'Getrennt' : connected && stats ? ROUTE_TEXT[stats.route] : state.link === 'reconnecting' ? 'Neu verbinden …' : state.link === 'connected' ? 'Verbunden' : linkText(state));
    setText(this.linkStats, connected && stats ? `${fmtMs(stats.rtt)} Ping · ${fmtMs(stats.jitter)} Jitter · ${fmtPercent(stats.loss)} Verlust` : '');
    this.testBtn.disabled = !connected || this.testing;

    this.renderBanner(state);

    // actions
    const bothReady = connected && this.ready && !!partner && partner.ready && partner.connected && !!partner.classId;
    this.readyBtn.classList.toggle('is-on', this.ready);
    this.readyBtn.setAttribute('aria-pressed', String(this.ready));
    this.readyBtn.disabled = !connected || this.starting;
    if (this.startBtn) {
      this.startBtn.disabled = !bothReady || this.starting;
      setButtonLabel(this.startBtn, this.starting ? 'Aufbruch …' : 'Zur Letzten Zuflucht aufbrechen');
    }
    let hint = '';
    if (this.starting) hint = 'Die Letzte Zuflucht wird vorbereitet …';
    else if (!connected) hint = '';
    else if (this.pendingStart) hint = 'Dein Partner spielt schon. Nach der Klassenwahl geht es sofort los.';
    else if (!this.classId) hint = 'Wähle eine Klasse, um dich bereit zu melden.';
    else if (!this.ready) hint = 'Melde dich bereit, sobald deine Klasse passt.';
    else if (!bothReady) hint = 'Warte auf deinen Partner …';
    else hint = state.role === 'host' ? 'Beide sind bereit – ihr könnt aufbrechen.' : 'Beide sind bereit – der Host startet den Aufbruch.';
    setText(this.hint, hint);
  }

  private renderBanner(state: LobbyState): void {
    const gone = this.partnerGone || state.link === 'closed' || state.link === 'failed';
    const kind = gone ? 'gone' : state.link === 'reconnecting' ? 'reconnecting' : this.pendingStart ? 'running' : '';
    const invite = this.canInvite(state);
    // link statistics arrive all the time: a rebuilt button would vanish under the finger
    const key = `${kind}|${invite}|${state.error}`;
    if (key === this.bannerKey) return;
    this.bannerKey = key;
    clear(this.banner);
    if (kind === 'gone') {
      const text = invite ? 'Dein Partner ist nicht mehr da. Mit demselben Code kommt er wieder herein.' : state.error ? LOBBY_ERROR_TEXT[state.error] : state.role === 'client' ? LOBBY_ERROR_TEXT.closed_by_host : 'Dein Partner hat die Lobby verlassen.';
      this.banner.append(
        h('div.rd-room__notice.rd-room__notice--bad', icon('warning:blood', 22), h('span.rd-grow', text), invite ? this.inviteButton() : null, button({ label: state.role === 'host' ? 'Neue Lobby' : 'Zum Hauptmenü', size: 'sm', onClick: () => this.ctx.navigate(state.role === 'host' ? 'lobby_host' : 'main') })),
      );
    } else if (kind === 'reconnecting') {
      this.banner.append(h('div.rd-room__notice', spinner(), h('span.rd-grow', 'Verbindung unterbrochen – versuche, deinen Partner wieder zu erreichen …'), invite ? this.inviteButton() : null));
    } else if (kind === 'running') {
      this.banner.append(h('div.rd-room__notice', icon('gate', 22), h('span.rd-grow', 'Das Spiel läuft bereits – wähle eine Klasse, um einzusteigen.'), button({ label: 'Klasse wählen', size: 'sm', variant: 'primary', onClick: () => this.pickClass() })));
    }
  }

  /** The host's lobby is open for a partner who had to restart the app. */
  private canInvite(state: LobbyState): boolean {
    return state.role === 'host' && state.signaling !== 'manual' && !!state.joinUrl && (state.link === 'signaling' || state.link === 'reconnecting');
  }

  private inviteButton(): HTMLElement {
    return button({ label: 'Code zeigen', icon: 'qr', size: 'sm', onClick: () => this.assist?.invite() });
  }

  private disposePortraits(): void {
    for (let i = 0; i < 2; i++) {
      try {
        this.portraits[i]?.dispose();
      } catch (err) {
        console.warn('[lobby] portrait dispose failed', err);
      }
      this.portraits[i] = null;
    }
  }

  private renderCard(index: number, player: LobbyPlayer | null, isLocal: boolean, state: LobbyState): void {
    const card = this.cards[index]!;
    const key = player ? [player.name, player.classId, player.level, player.ready, player.connected, player.isHost, isLocal].join('|') : `empty|${this.partnerGone}|${state.link}`;
    if (this.cardKeys[index] === key) return;
    const classChanged = !player || !this.cardKeys[index]!.startsWith(`${player.name}|${player.classId}|`);
    this.cardKeys[index] = key;

    card.className = 'rd-pcard rd-panel' + (isLocal ? ' rd-pcard--local' : '') + (player?.ready ? ' is-ready' : '') + (!player ? ' is-empty' : '');
    card.dataset.slot = isLocal ? 'local' : 'partner';

    if (!player) {
      try {
        this.portraits[index]?.dispose();
      } catch {
        // ignore
      }
      this.portraits[index] = null;
      clear(card);
      const waiting = !this.partnerGone && state.link !== 'closed' && state.link !== 'failed';
      card.append(h('div.rd-pcard__empty', waiting ? spinner(true) : icon('user:bone', 40, { dim: true }), h('div.rd-text-sm.rd-dim', waiting ? 'Warte auf deinen Partner …' : 'Platz frei')));
      return;
    }

    const def = classDef(player.classId);
    // keep the portrait canvas when only ready / level changed
    let figure = card.querySelector<HTMLElement>('.rd-pcard__figure');
    if (classChanged || !figure) {
      try {
        this.portraits[index]?.dispose();
      } catch {
        // ignore
      }
      this.portraits[index] = null;
      figure = h('div.rd-pcard__figure');
      if (def) {
        const canvas = h('canvas');
        const size = 120;
        canvas.style.width = canvas.style.height = `${size}px`;
        figure.appendChild(canvas);
        try {
          this.portraits[index] = this.ctx.renderer.createPortrait('class', def.id, canvas, { size, animated: true, yaw: index === 0 ? 0.4 : -0.4 });
        } catch (err) {
          console.warn('[lobby] portrait unavailable', err);
          canvas.remove();
          figure.appendChild(icon(classIcon(def), 84, { frame: 'round' }));
        }
      } else {
        figure.appendChild(icon('question:bone', 72, { frame: 'round', dim: true }));
      }
    }
    figure.style.setProperty('--rd-accent', def?.color ?? 'var(--rd-bronze)');

    const info = h(
      'div.rd-pcard__info',
      h('div.rd-row', player.isHost ? badge('Host', { tone: 'gold', icon: 'crown' }) : badge('Gast', { tone: 'soul' }), isLocal ? h('span.rd-note', 'Du') : null),
      h('div.rd-pcard__name.rd-ellipsis', player.name),
      h('div.rd-pcard__class', { style: def ? { color: def.color } : undefined }, def ? def.name : 'Noch keine Klasse'),
      h('div.rd-note.rd-pcard__role', def ? def.role : isLocal ? 'Tippe auf „Klasse wählen“' : 'wählt noch …'),
      def ? h('div.rd-note', `Stufe ${fmtInt(player.level)}`) : null,
      h('div.rd-pcard__ready', { class: player.ready ? 'is-ready' : undefined }, player.ready ? icon('check', 16) : null, player.ready ? 'Bereit' : !player.connected ? 'Getrennt' : 'Nicht bereit'),
    );
    clear(card);
    card.append(figure, info);
  }
}
