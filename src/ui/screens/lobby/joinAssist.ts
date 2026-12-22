/**
 * The host's side of "my partner had to restart the app", for every screen after the lobby-create screen (lobby room,
 * running game). Floats above the screen and everything opened on it:
 *  - somebody asks to join with a typed code → card with name, "Ablehnen" / "Annehmen"
 *  - while the seat is empty and `offer()` allows it → button with the lobby code that opens QR code + code
 * The rest of the screen stays usable (the host may be fighting alone meanwhile); only while the session waits for the
 * partner anyway, the card takes the centre.
 */
import './joinAssist.css';
import type { LobbyState, NetSession } from '@/net/api';
import { LOBBY_ERROR_TEXT } from '@/net/api';
import { button, panelFrame } from '../../core/components';
import { clear, h, setText } from '../../core/dom';
import { fmtLobbyCode } from '../../core/format';
import { icon } from '../../core/icon';
import type { ModalHandle, UiRoot } from '../../core/types';
import { qrCard } from './common';

export interface JoinAssistOptions {
  /** May the "bring the partner back" button be shown right now? Default: never. */
  offer?(state: LobbyState): boolean;
  /** Does everything stand still for the partner, so that a request may cover the screen? Default: while reconnecting. */
  waiting?(state: LobbyState): boolean;
  /** Sessions without a signaling service: start the two-way code exchange (no button without it). */
  exchange?(): void;
}

export interface JoinAssist {
  /** Show QR code and code of the open lobby (no-op without one). Closes itself when the partner is back. */
  invite(): void;
  /** Conditions behind `offer` or `waiting` changed. */
  refresh(): void;
  dispose(): void;
}

/** "Mira möchte beitreten" with both answers. */
export function joinRequestCard(name: string, answer: (accept: boolean) => void): HTMLElement {
  return panelFrame(
    { variant: 'gold', tight: true, class: 'rd-lobby__pendingcard' },
    h('div.rd-row.rd-gap-3', icon('user:gold', 32, { frame: 'round' }), h('div.rd-grow', h('div.rd-text', h('b', name), ' möchte beitreten'), h('div.rd-note', 'Per Code ohne QR – nur bestätigen, wenn ihr euch kennt.'))),
    h(
      'div.rd-row.rd-lobby__confirm',
      button({ label: 'Ablehnen', variant: 'ghost', size: 'sm', onClick: () => answer(false) }),
      button({ label: 'Annehmen', variant: 'primary', size: 'sm', onClick: () => answer(true) }),
    ),
  );
}

/** Text for a join that failed while the lobby itself stays open. */
export function joinFailedText(state: LobbyState): string {
  const why = state.error === 'version_mismatch' ? LOBBY_ERROR_TEXT.version_mismatch : (state.errorDetail ?? (state.error ? LOBBY_ERROR_TEXT[state.error] : ''));
  const next = state.signaling === 'manual' ? 'Bitte zeigt euch die Codes noch einmal.' : 'Die Lobby bleibt offen.';
  return `Der Beitritt hat nicht geklappt: ${why}${/[.!?]$/.test(why) ? '' : '.'} ${next}`;
}

export function attachJoinAssist(ui: UiRoot, session: NetSession, opts: JoinAssistOptions = {}): JoinAssist {
  const requestEl = h('div.rd-joinassist__request', { hidden: true, role: 'alertdialog', aria: { label: 'Beitrittsanfrage' } });
  const codeEl = h('b.rd-num');
  const offerLabel = h('span');
  const offerBtn = h('button.rd-joinassist__offer', { type: 'button', hidden: true }, icon('qr:gold', 22), h('span.rd-joinassist__label', offerLabel, codeEl));
  const el = h('div.rd-joinassist', offerBtn, requestEl);
  ui.root.appendChild(el);

  let request = '';
  let failed: string | null = null;
  let invite: ModalHandle | null = null;

  const closeInvite = (): void => {
    invite?.close();
    invite = null;
  };
  const openInvite = (): void => {
    const { joinUrl, ticket } = session.state;
    if (!joinUrl || !ticket || invite?.open) return;
    invite = ui.modal({
      title: 'Partner zurückholen',
      bare: true,
      actions: [],
      body: h(
        'div.rd-joinassist__invite',
        panelFrame({ ornate: true, tight: true, class: 'rd-lobby__qrpanel' }, h('div.rd-lobby__qr', qrCard(joinUrl, 'Mit der Kamera oder in „Lobby beitreten“ scannen'))),
        h(
          'div.rd-joinassist__side',
          h('div.rd-eyebrow', 'Lobbycode'),
          h('div.rd-lobby__code.rd-num', { aria: { label: 'Lobbycode' } }, fmtLobbyCode(ticket.code)),
          h('p.rd-text-sm', 'Dein Partner öffnet Rogue Duo, wählt „Lobby beitreten“ und scannt den QR-Code oder tippt den Code ein. Danach spielt er hier mit.'),
          button({ label: 'Schließen', icon: 'close', onClick: closeInvite }),
        ),
      ),
    });
    update(session.state);
  };

  const update = (state: LobbyState): void => {
    // request
    const name = state.pendingJoin?.name ?? '';
    if (name !== request) {
      request = name;
      clear(requestEl);
      requestEl.hidden = name === '';
      if (name) {
        requestEl.appendChild(joinRequestCard(name, (accept) => session.confirmJoin(accept)));
        ui.ctx.audio.play('ui_confirm');
      }
    }
    const waiting = state.link === 'reconnecting' && (opts.waiting?.(state) ?? true);
    requestEl.classList.toggle('is-center', waiting || invite?.open === true);

    // way back for the partner: only while the lobby can take somebody in
    const seatFree = state.link === 'reconnecting' || state.link === 'signaling' || state.link === 'idle';
    const online = state.signaling !== 'manual';
    const show = seatFree && opts.offer?.(state) === true && (online ? !!state.joinUrl && !!state.ticket : !!opts.exchange);
    offerBtn.hidden = !show;
    if (show) {
      setText(offerLabel, online ? 'Partner zurückholen – Code ' : 'Partner per QR zurückholen');
      setText(codeEl, online && state.ticket ? fmtLobbyCode(state.ticket.code) : '');
    }
    if (!seatFree) closeInvite();

    // an attempt failed, the lobby is open again (a session that waits has its own display)
    const error = state.error && (state.link === 'signaling' || state.link === 'idle') ? `${state.error}|${state.errorDetail ?? ''}` : null;
    if (error && error !== failed) ui.toast(joinFailedText(state), 'bad', { key: 'join-failed' });
    failed = error;
  };

  offerBtn.addEventListener('click', () => {
    if (session.state.signaling === 'manual') opts.exchange?.();
    else openInvite();
  });
  const off = session.on('state', update);
  update(session.state);

  return {
    invite: openInvite,
    refresh: () => update(session.state),
    dispose: () => {
      off();
      closeInvite();
      el.remove();
    },
  };
}
