/**
 * Two complete game sessions (HostGame + ClientGame) over an in-memory link that behaves like the real NetSession:
 * reliable messages are serialised, ordered and queued while the link is down, datagrams are dropped, 'connected' /
 * 'disconnected' / 'state' come in the same order. Time only passes in `play()`.
 */
import '../../../../src/data/content';
import type { ProfileStore } from '../../../../src/app/api';
import { ClientGame } from '../../../../src/app/session/clientGame';
import { HostGame } from '../../../../src/app/session/hostGame';
import { finalizeRegistry } from '../../../../src/data/registry';
import { buildLoadout, createProfile } from '../../../../src/meta';
import type { NetMessage, NetSession, NetSessionEvents } from '../../../../src/net/api';
import type { Profile } from '../../../../src/save/schema';
import { Emitter } from '../../../../src/shared/emitter';
import type { ClassId } from '../../../../src/shared/ids';
import type { ExpeditionSetup, SimEvent } from '../../../../src/sim/api';
import type { GameSimImpl } from '../../../../src/sim';
import type { World } from '../../../../src/sim/core/world';

finalizeRegistry();

export const FRAME = 1 / 60;
export const SETUP: ExpeditionSetup = { regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'normal', modifiers: [], seed: 5, ngPlus: false };

export function memoryStore(name: string): ProfileStore & { readonly profile: Profile } {
  const profile = createProfile(name);
  const em = new Emitter<{ change: { profile: Profile; what: string } }>();
  return {
    profile,
    on: (ev: string, fn: (p: never) => void) => (ev === 'change' ? em.on('change', fn as never) : () => {}),
    update: (what: string, fn: (p: Profile) => void) => {
      fn(profile);
      em.emit('change', { profile, what });
    },
    flush: async () => {},
    buildLoadout: (c: ClassId) => buildLoadout(profile, c),
  } as unknown as ProfileStore & { readonly profile: Profile };
}

type Phase = 'up' | 'down' | 'closed';

class End {
  readonly emitter = new Emitter<NetSessionEvents>();
  readonly state = { link: 'connected' as string, stats: null, pendingJoin: null };
  readonly sent: NetMessage[] = [];
  /** Reliable messages that have not arrived at the other end. */
  queue: { at: number; json: string }[] = [];
  datagrams: { at: number; data: Uint8Array }[] = [];
  phase: Phase = 'up';
}

export class TestLink {
  readonly ends: [End, End] = [new End(), new End()];
  readonly host: NetSession;
  readonly guest: NetSession;
  now = 0;

  /** `delay` = one-way latency in seconds (0 = messages arrive inside the call). */
  constructor(readonly delay = 0) {
    this.host = this.session(0);
    this.guest = this.session(1);
  }

  private session(me: 0 | 1): NetSession {
    const end = this.ends[me];
    return {
      role: me === 0 ? 'host' : 'client',
      state: end.state,
      on: (ev: keyof NetSessionEvents, fn: never) => end.emitter.on(ev, fn),
      send: (m: NetMessage) => {
        if (end.phase === 'closed') return;
        const json = JSON.stringify(m);
        end.sent.push(JSON.parse(json) as NetMessage);
        end.queue.push({ at: this.now + this.delay, json });
        if (this.delay === 0) this.deliver();
      },
      sendBinary: (d: Uint8Array) => {
        if (end.phase !== 'up') return;
        end.datagrams.push({ at: this.now + this.delay, data: d.slice() });
        if (this.delay === 0) this.deliver();
      },
      canSendBinary: () => end.phase === 'up',
      close: () => this.leave(me),
    } as unknown as NetSession;
  }

  advance(dt: number): void {
    this.now += dt;
    this.deliver();
  }

  private busy = false;
  private deliver(): void {
    if (this.busy) return; // an answer to a message is delivered after it, never inside its handler
    this.busy = true;
    for (let again = true; again; ) {
      again = false;
      for (const me of [0, 1] as const) {
        const from = this.ends[me];
        const to = this.ends[1 - me]!;
        if (from.phase !== 'up' || to.phase !== 'up') continue;
        const m = from.queue[0];
        if (m && m.at <= this.now + 1e-9) {
          from.queue.shift();
          to.emitter.emit('message', JSON.parse(m.json) as NetMessage);
          again = true;
        }
        const d = from.datagrams[0];
        if (d && d.at <= this.now + 1e-9) {
          from.datagrams.shift();
          to.emitter.emit('binary', d.data as unknown as ArrayBuffer);
          again = true;
        }
      }
    }
    this.busy = false;
  }

  /** The heartbeat notices that the other side is gone; it may come back. */
  drop(): void {
    for (const e of this.ends) {
      if (e.phase !== 'up') continue;
      e.phase = 'down';
      e.datagrams.length = 0;
      e.state.link = 'reconnecting';
      e.emitter.emit('state', e.state as never);
      e.emitter.emit('disconnected', { final: false, reason: 'keine Antwort vom Partner' });
    }
  }

  /** The same session continues. */
  restore(): void {
    for (const e of this.ends) {
      e.phase = 'up';
      e.state.link = 'connected';
    }
    this.busy = true; // each side hears about the connection before anything arrives over it
    for (const e of this.ends) {
      e.emitter.emit('state', e.state as never);
      e.emitter.emit('connected', { resumed: true });
    }
    this.busy = false;
    this.deliver();
  }

  /** The reconnect window elapsed. */
  expire(): void {
    this.end('timeout');
  }

  private leave(me: 0 | 1): void {
    this.deliver();
    this.ends[me].phase = 'closed';
    this.end('bye');
  }

  private end(reason: string): void {
    for (const e of this.ends) {
      if (e.phase === 'closed') continue;
      e.phase = 'closed';
      e.queue.length = 0;
      e.state.link = 'signaling';
      e.emitter.emit('disconnected', { final: true, reason });
      e.emitter.emit('state', e.state as never);
    }
  }

  /** The app of one device goes to the background / returns: the net layer tells the other side (outside the queue). */
  hide(me: 0 | 1, on: boolean): void {
    const from = this.ends[me];
    const to = this.ends[1 - me]!;
    if (from.phase === 'up' && to.phase === 'up') to.emitter.emit('message', { m: 'pause', on, reason: 'background' });
  }

  sent(me: 0 | 1, m: NetMessage['m']): NetMessage[] {
    return this.ends[me].sent.filter((x) => x.m === m);
  }
}

/** Stand-in for a renderer: reports a room `build` seconds after its layout arrived (Infinity = never). */
class Screen {
  build: number;
  t: number;
  readonly layouts: unknown[] = [];
  constructor(
    private readonly game: HostGame | ClientGame,
    build: number,
  ) {
    this.build = build;
    this.t = game.layout ? 0 : -1;
    game.on('layout', (l) => {
      this.layouts.push(l);
      this.t = 0;
    });
  }
  tick(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    if (this.t < this.build) return;
    this.t = -1;
    this.game.roomShown();
  }
}

export interface DuoOptions {
  delay?: number;
  roomGate?: boolean;
  /** Seconds the two renderers need for a room. */
  build?: [number, number];
  guestClass?: ClassId;
  /** Called before the games are created. */
  prepare?: (host: Profile, guest: Profile) => void;
}

export class Duo {
  readonly link: TestLink;
  readonly hostStore = memoryStore('Anna');
  readonly guestStore = memoryStore('Ben');
  readonly host: HostGame;
  readonly guest: ClientGame;
  readonly screens: [Screen, Screen];
  /** Frame loops that stand still (app in the background). */
  readonly asleep: [boolean, boolean] = [false, false];
  readonly notices: string[] = [];

  constructor(o: DuoOptions = {}) {
    this.link = new TestLink(o.delay ?? 0);
    o.prepare?.(this.hostStore.profile, this.guestStore.profile);
    this.host = new HostGame({ profile: this.hostStore, classId: 'vernichter', session: this.link.host, sessionId: 'h', seed: 3, roomGate: o.roomGate });
    this.guest = new ClientGame({ profile: this.guestStore, classId: o.guestClass ?? 'arkanistin', session: this.link.guest, sessionId: 'g' });
    const build = o.build ?? [0, 0];
    this.screens = [new Screen(this.host, build[0]), new Screen(this.guest, build[1])];
    this.host.on('notice', (n) => this.notices.push(n.text));
    this.play(0.3);
  }

  get sim(): GameSimImpl {
    return this.host.simulation as GameSimImpl;
  }
  get world(): World {
    return this.sim.world;
  }

  play(seconds: number, each?: (frame: number) => void): void {
    const n = Math.round(seconds / FRAME);
    for (let i = 0; i < n; i++) {
      each?.(i);
      this.link.advance(FRAME);
      if (!this.asleep[0]) {
        this.host.update(FRAME);
        this.screens[0].tick(FRAME);
      }
      if (!this.asleep[1]) {
        this.guest.update(FRAME);
        this.screens[1].tick(FRAME);
      }
    }
  }

  /** Simulated seconds that pass while `seconds` are played. */
  simTime(seconds: number): number {
    const t = this.world.time;
    this.play(seconds);
    return this.world.time - t;
  }

  emit(e: SimEvent): void {
    this.world.emit(e);
  }

  /** One of the two apps goes to the background / returns. */
  background(me: 0 | 1, on: boolean): void {
    this.asleep[me] = on;
    (me === 0 ? this.host : this.guest).setBackground(on);
    this.link.hide(me, on);
  }

  /** Both agree on an expedition. */
  depart(setup: Partial<ExpeditionSetup> = {}): void {
    this.host.requestExpedition({ ...SETUP, ...setup });
    this.play(0.2);
    this.guest.command({ c: 'ready', ready: true });
    this.play(0.3);
  }

  dispose(): void {
    this.host.leave();
    this.guest.leave();
  }
}
