/** Lobby building blocks shared by the host / join / room screens. */
import type { AppContext } from '@/app/api';
import { LOBBY_ERROR_TEXT, type LobbyError, type ManualHandshake, type NetMessage, type NetSession } from '@/net/api';
import { qrSvg } from '@/net/qr';
import type { ClassId } from '@/shared/ids';
import { button, panelFrame } from '../../core/components';
import { h, type Child } from '../../core/dom';
import { icon } from '../../core/icon';

/** The iPhone camera opens links in Safari: an installed app has to scan by itself to join with its own save. */
export const JOIN_QR_CAPTION = 'Installierte App: in „Lobby beitreten“ scannen – sonst mit der Kamera';

/** QR code on a bone-coloured card (dark-on-light, quiet zone included) so that any scanner reads it. */
export function qrCard(text: string, caption?: string): HTMLElement {
  return h(
    'div.rd-qr',
    h('div.rd-qr__code', { html: qrSvg(text, { margin: 2, dark: '#0b0a10', light: '#f2ead6' }), role: 'img', aria: { label: 'QR-Code' } }),
    caption ? h('div.rd-qr__caption', caption) : null,
  );
}

/** Error box with the German text for a LobbyError, optional technical detail and actions. */
export function errorPanel(code: LobbyError, detail: string | undefined, ...actions: Child[]): HTMLElement {
  return panelFrame(
    { variant: 'danger', ornate: true, class: 'rd-lobby__error' },
    h('div.rd-row.rd-gap-3', icon('warning:blood', 36), h('div.rd-grow', h('div.rd-h2.rd-bad', 'Verbindung nicht möglich'), h('p.rd-text-sm', LOBBY_ERROR_TEXT[code]))),
    detail ? h('p.rd-note.rd-lobby__detail', `Technische Angabe: ${detail}`) : null,
    h('div.rd-row.rd-wrap.rd-lobby__actions', ...actions),
  );
}

/** Numbered step indicator for the offline (two-way QR) flow. */
export function stepper(labels: string[], current: number): HTMLElement {
  const el = h('ol.rd-stepper');
  labels.forEach((label, i) => {
    el.appendChild(h('li', { class: i === current ? 'is-current' : i < current ? 'is-done' : undefined }, h('span.rd-stepper__n', i < current ? icon('check', 14) : h('b', String(i + 1))), h('span', label)));
  });
  return el;
}

export function retryButton(onClick: () => void): HTMLButtonElement {
  return button({ label: 'Erneut versuchen', icon: 'swap', variant: 'primary', onClick });
}

// ─────────────────────────────────────────────────────────────────────────────
// Hand-over to the app: how a lobby turns into a running session.
// ─────────────────────────────────────────────────────────────────────────────

export interface LobbyStartHooks {
  /** Host pressed "Zur Letzten Zuflucht aufbrechen" with both players ready. Default: ctx.startHost(). */
  hostStart(ctx: AppContext, session: NetSession, classId: ClassId): Promise<void>;
  /** Client: does this reliable message mean "the host started the game"? Default: the first `scene` message. */
  isHostStart(msg: NetMessage): boolean;
  /** Client: the host started (`trigger` is the message that said so). Default: ctx.startClient(). */
  clientStart(ctx: AppContext, session: NetSession, classId: ClassId, trigger: NetMessage): Promise<void>;
}

const defaultHooks: LobbyStartHooks = {
  hostStart: (ctx, session, classId) => ctx.startHost(session, classId),
  isHostStart: (msg) => msg.m === 'scene',
  clientStart: (ctx, session, classId) => ctx.startClient(session, classId),
};

let hooks: LobbyStartHooks = { ...defaultHooks };

/** App hook: override how the lobby room starts the session (all members optional). */
export function setLobbyStartHooks(partial: Partial<LobbyStartHooks>): void {
  hooks = { ...defaultHooks, ...partial };
}

export function lobbyStartHooks(): LobbyStartHooks {
  return hooks;
}

// Sessions that were connected by the serverless QR exchange can only be reconnected by repeating it.
const handshakes = new WeakMap<NetSession, ManualHandshake>();

export function rememberHandshake(session: NetSession, handshake: ManualHandshake): void {
  handshakes.set(session, handshake);
}

/** The QR exchange driver of a session, null when a signaling service reconnects it. */
export function handshakeOf(session: NetSession | null): ManualHandshake | null {
  return session ? (handshakes.get(session) ?? null) : null;
}

// The lobby session survives screen changes inside the lobby flow (host/join → room).
let activeSession: NetSession | null = null;

export function setLobbySession(session: NetSession | null): void {
  activeSession = session;
}

/** The session of the lobby currently shown (null outside the lobby flow). */
export function getLobbySession(): NetSession | null {
  return activeSession;
}
