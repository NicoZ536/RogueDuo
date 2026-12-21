/**
 * Serverless ("two-way QR") handshake driver: the SDP of each side travels as a compact blob (see
 * signaling/sdpPack.ts) that the players show to each other as QR codes — no signaling service involved.
 *
 *   host.createOffer()  ──blob──►  client.acceptOffer(blob)  ──blob──►  host.acceptAnswer(blob)  ──► ICE connects
 *
 * Candidates are not trickled (there is no channel for that): each side waits for ICE gathering before its blob
 * is produced. The same sessions can repeat the exchange after a loss; 'hello' then carries the resume token.
 */
import type { ManualHandshake } from './api';
import { LobbyFailure } from './errors';
import { LinkClosedError, type LinkLike } from './peerLink';
import type { Phase } from './session';
import { packSdp, unpackSdp } from './signaling/sdpPack';

export interface ManualContext {
  role: 'host' | 'client';
  /** Maximum wait for ICE gathering before a blob is produced. */
  gatherMs: number;
  phase(): Phase;
  /** Enter the handshake (state 'signaling') and return a fresh link. */
  beginHandshake(): LinkLike;
  currentLink(): LinkLike | null;
  /** Both descriptions are applied on this side: state 'connecting', start the ICE timeout. */
  exchanged(): void;
  /** Append a line to the diagnostics log and publish the state. */
  log(line: string): void;
}

export function createManualDriver(ctx: ManualContext): ManualHandshake {
  const fail = (err: unknown, what: string): never => {
    const detail = err instanceof Error ? err.message : String(err);
    ctx.log(`${what}: ${detail}`);
    // superseded by a new attempt (code scanned again) or the session was closed: not the fault of the code
    if (err instanceof LinkClosedError) throw new LobbyFailure('unknown', detail);
    throw err instanceof LobbyFailure ? err : new LobbyFailure('invalid_code', detail);
  };
  const gather = async (link: LinkLike): Promise<void> => {
    ctx.log('ICE: Kandidaten werden gesammelt …');
    await link.waitIceComplete(ctx.gatherMs);
  };
  const alive = (): void => {
    if (ctx.phase() === 'closed') throw new LobbyFailure('unknown', 'Sitzung ist beendet.');
  };
  return {
    async createOffer(): Promise<string> {
      if (ctx.role !== 'host') throw new LobbyFailure('unknown', 'Nur der Host erzeugt den ersten Code.');
      alive();
      if (ctx.phase() === 'up') throw new LobbyFailure('lobby_full');
      try {
        const link = ctx.beginHandshake();
        await link.createOffer(false);
        await gather(link);
        const blob = await packSdp('offer', link.localSdp());
        ctx.log(`Schritt 1: Verbindungs-Code erzeugt (${blob.length} Zeichen). Zeige ihn dem Partner.`);
        return blob;
      } catch (err) {
        return fail(err, 'Verbindungs-Code konnte nicht erzeugt werden');
      }
    },
    async acceptOffer(blob: string): Promise<string> {
      if (ctx.role !== 'client') throw new LobbyFailure('unknown', 'Nur der beitretende Spieler liest den ersten Code.');
      alive();
      try {
        const offer = await unpackSdp(blob, 'offer');
        const link = ctx.beginHandshake();
        await link.acceptOffer(offer.sdp);
        await gather(link);
        const answer = await packSdp('answer', link.localSdp());
        ctx.exchanged();
        ctx.log(`Schritt 2: Antwort-Code erzeugt (${answer.length} Zeichen). Zeige ihn dem Host.`);
        return answer;
      } catch (err) {
        return fail(err, 'Der Code des Hosts konnte nicht verarbeitet werden');
      }
    },
    async acceptAnswer(blob: string): Promise<void> {
      if (ctx.role !== 'host') throw new LobbyFailure('unknown', 'Nur der Host liest den Antwort-Code.');
      const link = ctx.currentLink();
      if (ctx.phase() === 'closed' || !link) throw new LobbyFailure('unknown', 'Erzeuge zuerst einen Verbindungs-Code.');
      try {
        const answer = await unpackSdp(blob, 'answer');
        await link.acceptAnswer(answer.sdp);
        ctx.exchanged();
        ctx.log('Schritt 3: Antwort-Code übernommen – Verbindung wird aufgebaut …');
      } catch (err) {
        fail(err, 'Der Antwort-Code konnte nicht verarbeitet werden');
      }
    },
  };
}
