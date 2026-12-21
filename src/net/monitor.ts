/**
 * Link quality measurement from heartbeats: smoothed RTT, jitter, loss on the unreliable channel and the 0–4
 * quality bars shown in the UI. Pure bookkeeping (no timers, no I/O) so it is unit-testable.
 */
import type { LinkStats } from './api';
import type { PcStats } from './peerLink';

const LOSS_WINDOW = 32;

/** 0 = no link, 1 = poor … 4 = excellent. */
export function qualityBars(rttMs: number, jitterMs: number, loss: number, connected: boolean): number {
  if (!connected) return 0;
  if (rttMs <= 60 && jitterMs <= 15 && loss <= 0.02) return 4;
  if (rttMs <= 120 && jitterMs <= 30 && loss <= 0.05) return 3;
  if (rttMs <= 250 && jitterMs <= 60 && loss <= 0.12) return 2;
  return 1;
}

export class LinkMonitor {
  /** Smoothed round trip time in ms (0 until the first sample). */
  rtt = 0;
  /** Last raw sample. */
  lastRtt = 0;
  rttSamples = 0;
  /** Timestamp (ms, caller's clock) of the last inbound traffic on any channel. */
  lastHeard = 0;

  private rttJitter = 0;
  private arrivalJitter = 0;
  private arrivalMean = 0;
  private lastArrival = 0;
  private arrivals = 0;

  // loss window over the peer's unreliable ping sequence numbers
  private readonly slots = new Uint8Array(LOSS_WINDOW);
  private highest = -1;
  private seen = 0;

  reset(now: number): void {
    this.resetRtt();
    this.lastHeard = now;
    this.arrivalJitter = 0;
    this.arrivalMean = 0;
    this.lastArrival = 0;
    this.arrivals = 0;
    this.resetLoss();
  }

  /** Start the round trip measurement over (the samples taken so far were falsified by a freeze of this page). */
  resetRtt(): void {
    this.rtt = 0;
    this.lastRtt = 0;
    this.rttSamples = 0;
    this.rttJitter = 0;
  }

  /** Start the loss estimate over (the link was interrupted and is back, possibly as a new connection). */
  resetLoss(): void {
    this.slots.fill(0);
    this.highest = -1;
    this.seen = 0;
  }

  heard(now: number): void {
    this.lastHeard = now;
  }

  /** A pong came back: `sample` = now − send time in ms. */
  noteRtt(sample: number): void {
    if (!(sample >= 0) || sample > 60000) return;
    if (this.rttSamples === 0) {
      this.rtt = sample;
    } else {
      // Plain average over the first samples, then exponential smoothing: the very first round trip happens while
      // the connection is still settling and would otherwise dominate the display for many seconds.
      const weight = 1 / Math.min(8, this.rttSamples + 1);
      this.rttJitter += (Math.abs(sample - this.lastRtt) / 2 - this.rttJitter) * weight;
      this.rtt += (sample - this.rtt) * weight;
    }
    this.lastRtt = sample;
    this.rttSamples++;
  }

  /** A ping with sequence number `seq` (0..65535, wrapping) arrived on the unreliable channel. */
  notePeerPing(seq: number): void {
    if (this.highest < 0) {
      this.highest = seq;
      this.slots[seq % LOSS_WINDOW] = 1;
      this.seen = 1;
      return;
    }
    const ahead = (seq - this.highest) & 0xffff;
    if (ahead === 0) return; // duplicate
    if (ahead < 0x8000) {
      if (ahead >= LOSS_WINDOW) this.slots.fill(0);
      else for (let i = 1; i < ahead; i++) this.slots[(this.highest + i) % LOSS_WINDOW] = 0;
      this.highest = seq;
      this.slots[seq % LOSS_WINDOW] = 1;
      this.seen = Math.min(0xffff, this.seen + ahead);
    } else {
      // late (reordered) ping inside the window
      const behind = (this.highest - seq) & 0xffff;
      if (behind < LOSS_WINDOW) this.slots[seq % LOSS_WINDOW] = 1;
    }
  }

  /** A data datagram (snapshot / input) arrived at `now` ms. */
  noteArrival(now: number): void {
    if (this.lastArrival > 0) {
      const delta = now - this.lastArrival;
      if (delta >= 0 && delta < 500) {
        if (this.arrivals < 4) this.arrivalMean = this.arrivalMean === 0 ? delta : (this.arrivalMean + delta) / 2;
        else this.arrivalMean += (delta - this.arrivalMean) / 16;
        this.arrivalJitter += (Math.abs(delta - this.arrivalMean) - this.arrivalJitter) / 16;
        this.arrivals++;
      } else {
        this.arrivals = 0; // pause in the stream: start over
      }
    }
    this.lastArrival = now;
  }

  /** Loss estimate 0..1 over the last (up to) 32 unreliable pings from the peer. */
  get loss(): number {
    if (this.highest < 0) return 0;
    const window = Math.min(LOSS_WINDOW, this.seen);
    if (window <= 0) return 0;
    let got = 0;
    for (let i = 0; i < window; i++) got += this.slots[(((this.highest - i) % LOSS_WINDOW) + LOSS_WINDOW) % LOSS_WINDOW]!;
    return 1 - got / window;
  }

  jitter(now: number): number {
    // prefer the jitter of the real data stream while it is flowing
    if (this.arrivals >= 8 && now - this.lastArrival < 2000) return this.arrivalJitter;
    return this.rttJitter;
  }

  fill(out: LinkStats, pc: PcStats | null, connected: boolean, now: number): void {
    const rtt = this.rttSamples > 0 ? this.rtt : pc && pc.rtt >= 0 ? pc.rtt : 0;
    out.rtt = Math.round(rtt * 10) / 10;
    out.jitter = Math.round(this.jitter(now) * 10) / 10;
    out.loss = Math.round(this.loss * 1000) / 1000;
    if (pc) {
      out.route = pc.route;
      out.bytesIn = pc.bytesIn;
      out.bytesOut = pc.bytesOut;
    }
    out.quality = qualityBars(out.rtt, out.jitter, out.loss, connected && (this.rttSamples > 0 || !!pc));
  }
}
