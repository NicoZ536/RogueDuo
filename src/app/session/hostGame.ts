/**
 * HostGame — GameClient for the device that runs the simulation (solo or co-op host).
 *
 * Per frame: fixed-step the sim, feed its snapshots into the same interpolator the client uses, hand events to
 * the presentation layer and (in co-op) replicate everything to the partner:
 *   unreliable: snapshots at SNAPSHOT_HZ          reliable: events (≤ 20 Hz batches), run state, layout, hud
 */
import { Emitter, type Unsubscribe } from '../../shared/emitter';
import { SIM_DT, SIM_HZ, SNAPSHOT_HZ, type ClassId, type HubBuildingId } from '../../shared/ids';
import {
  createSnapshot,
  type ExpeditionSetup,
  type GameSim,
  type PlayerCommand,
  type PlayerHud,
  type PlayerInput,
  type PlayerLoadout,
  type ProgressEvent,
  type RoomLayout,
  type RunState,
  type SimEvent,
  type Snapshot,
} from '../../sim/api';
import { createGameSim } from '../../sim';
import type { FrameView } from '../../render/api';
import type { NetMessage, NetSession, PartnerHud } from '../../net/api';
import { InputDecoder, SnapshotEncoder, SnapshotInterpolator, createFrameView, encodeLayout } from '../../net/replication';
import { consumeExpeditionSupplies, createLootService, mergeCampaigns, toCampaignView } from '../../meta';
import type { CampaignState } from '../../save/schema';
import type { ExpeditionProposal, GameClient, GameClientEvents, GameRole, ProfileStore } from '../api';
import { MetaApplier } from './meta';
import { RoomGate } from './roomGate';

const SNAP_EVERY = Math.round(SIM_HZ / SNAPSHOT_HZ);
const EVENT_FLUSH_S = 0.05;
const RUN_SEND_S = 0.1;
const HUD_SEND_S = 0.1;
const CAMPAIGN_SYNC_S = 2;
const MAX_STEPS_PER_FRAME = 6;

export interface HostGameOptions {
  profile: ProfileStore;
  classId: ClassId;
  /** null = solo. */
  session: NetSession | null;
  /** Unique id for grant de-duplication. */
  sessionId: string;
  seed: number;
  /** Hold the simulation after a room change until roomShown() (and the partner's screen) reports the room as visible. */
  roomGate?: boolean;
}

function emptyInput(): PlayerInput {
  return { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
}

export class HostGame implements GameClient {
  readonly localPlayer = 0;
  readonly session: NetSession | null;
  proposal: ExpeditionProposal | null = null;

  private readonly emitter = new Emitter<GameClientEvents>();
  private readonly sim: GameSim;
  private readonly profile: ProfileStore;
  private readonly classId: ClassId;
  private readonly meta: MetaApplier;
  private readonly interp: SnapshotInterpolator;
  private readonly snap: Snapshot = createSnapshot();
  private readonly frame: FrameView = createFrameView();
  private readonly eventBuf: SimEvent[] = [];
  private readonly localInput = emptyInput();
  private readonly remoteInput = emptyInput();
  private readonly encoder = new SnapshotEncoder();
  private readonly inputDecoder = new InputDecoder();
  private readonly unsubs: Unsubscribe[] = [];
  private readonly sendDatagram = (d: Uint8Array): void => {
    this.session?.sendBinary(d);
  };
  private readonly onRemoteInput = (input: PlayerInput): void => {
    const r = this.remoteInput;
    r.seq = input.seq;
    r.mx = input.mx;
    r.my = input.my;
    r.buttons = input.buttons;
    r.ax = input.ax;
    r.ay = input.ay;
  };

  /** Waits for the screens after a room change (only when the app has a renderer that reports back). */
  private readonly gate = new RoomGate();
  private readonly gateOn: boolean;
  private clock = 0;
  private acc = 0;
  private tick = 0;
  private closed = false;
  /** Partner present in the sim and link up: replicate to them. */
  private streaming = false;
  private partnerJoined = false;
  private linkUp = false;
  private outEvents: SimEvent[] = [];
  private lastEventFlush = 0;
  private lastRunRev = -1;
  private runDirty = false;
  private lastRunSend = 0;
  private lastHudSend = 0;
  private lastLayout: RoomLayout | null = null;
  private campaignDirty = false;
  private lastCampaignSync = 0;
  private lastCampaignJson = '';
  private applyingRemoteCampaign = false;
  private userPaused = false;
  private backgroundPaused = false;
  private partnerPartnerHud: PartnerHud = { hp: 0, maxHp: 1, shield: 0, downedT: -1, reviveProgress: 0, ultCharge: 0 };

  constructor(opts: HostGameOptions) {
    this.profile = opts.profile;
    this.classId = opts.classId;
    this.session = opts.session;
    this.gateOn = opts.roomGate === true;
    this.sim = createGameSim({
      seed: opts.seed,
      players: [opts.profile.buildLoadout(opts.classId)],
      campaign: toCampaignView(opts.profile.profile.campaign),
      loot: createLootService(),
      hubStory: true,
    });
    this.interp = new SnapshotInterpolator({ mode: 'host', localPlayer: 0 });
    this.meta = new MetaApplier({
      profile: opts.profile,
      sessionId: opts.sessionId,
      localPlayer: 0,
      classId: opts.classId,
      isCoop: () => this.partnerJoined,
      notify: (n) => this.emitter.emit('notice', n),
      onCampaignChanged: () => this.pushCampaignToSim(),
    });
    this.meta.refresh();
    this.lastCampaignJson = JSON.stringify(opts.profile.profile.campaign);

    this.unsubs.push(
      opts.profile.on('change', (c) => {
        if (c.what !== 'campaign' && c.what !== 'all') return;
        this.pushCampaignToSim();
        if (!this.applyingRemoteCampaign) this.campaignDirty = true;
      }),
    );

    const s = this.session;
    if (s) {
      this.linkUp = s.state.link === 'connected';
      this.unsubs.push(
        s.on('message', (m) => this.onMessage(m)),
        s.on('binary', (b) => this.onBinary(b)),
        s.on('connected', (c) => this.onConnected(c.resumed)),
        s.on('disconnected', (d) => this.onDisconnected(d.final, d.reason)),
        s.on('state', (st) => this.emitter.emit('link', { connected: st.link === 'connected', reconnecting: st.link === 'reconnecting', stats: st.stats })),
      );
      // tell the partner (still in the lobby screen) that the game starts
      s.send({ m: 'scene', scene: this.sim.run.scene });
    }
  }

  // ── GameClient ─────────────────────────────────────────────────────────────

  get role(): GameRole {
    return this.session ? 'host' : 'solo';
  }
  get run(): RunState {
    return this.sim.run;
  }
  get hud(): PlayerHud {
    return this.sim.hud(0);
  }
  get partnerHud(): PartnerHud | null {
    if (!this.partnerJoined) return null;
    const h = this.sim.hud(1);
    const p = this.partnerPartnerHud;
    p.hp = h.hp;
    p.maxHp = h.maxHp;
    p.shield = h.shield;
    p.downedT = h.downedT;
    p.reviveProgress = h.reviveProgress;
    p.ultCharge = h.ultCharge;
    return p;
  }
  get layout(): RoomLayout | null {
    return this.sim.layout;
  }

  on<K extends keyof GameClientEvents>(event: K, fn: (payload: GameClientEvents[K]) => void): Unsubscribe {
    return this.emitter.on(event, fn);
  }

  setInput(input: PlayerInput): void {
    const l = this.localInput;
    l.seq = input.seq;
    l.mx = input.mx;
    l.my = input.my;
    l.buttons = input.buttons;
    l.ax = input.ax;
    l.ay = input.ay;
  }

  command(cmd: PlayerCommand): void {
    this.handleCommand(0, cmd);
  }

  update(dt: number): FrameView {
    if (this.closed) return this.frame;
    this.clock += dt;
    this.acc += dt;
    if (this.acc > MAX_STEPS_PER_FRAME * SIM_DT) this.acc = MAX_STEPS_PER_FRAME * SIM_DT; // spiral-of-death guard

    const sim = this.sim;
    const wasClosed = this.gate.closed;
    if (this.gate.tick(dt)) {
      this.acc = 0;
      this.checkLayout(); // the scene can change again meanwhile (hub upgrade, training hall)
    } else if (wasClosed) this.openGate();
    while (this.acc >= SIM_DT) {
      this.acc -= SIM_DT;
      sim.setInput(0, this.localInput);
      if (this.partnerJoined && this.linkUp) sim.setInput(1, this.remoteInput);
      sim.step();
      this.tick++;
      this.checkLayout();
      sim.writeSnapshot(this.snap);
      this.interp.push(this.snap);
      if (this.streaming && this.tick % SNAP_EVERY === 0 && this.session!.canSendBinary()) {
        this.encoder.encode(this.snap, this.sendDatagram);
      }
      this.drainEvents();
      if (this.gate.closed) this.acc = 0; // a new room began in this step
    }

    this.checkProposal();
    this.replicateSlowState();
    this.interp.sample(this.clock, this.frame);
    return this.frame;
  }

  requestExpedition(setup: ExpeditionSetup): void {
    this.propose(setup, 0);
  }

  cancelProposal(): void {
    this.setProposal(null);
  }

  requestScene(scene: 'hub' | 'training'): void {
    const cur = this.sim.run.scene;
    if (cur !== 'hub' && cur !== 'training') return; // never yank players out of an expedition
    this.setProposal(null);
    if (scene === 'training') this.sim.enterTraining();
    else this.sim.enterHub();
    this.announceScene();
  }

  updateLoadout(loadout: PlayerLoadout): void {
    this.sim.setLoadout(0, loadout);
  }

  reportProgress(ev: ProgressEvent): void {
    this.meta.handle({ t: 'progress', ev });
    if (this.streaming) this.session!.send({ m: 'metaEvent', ev });
  }

  reportHubUpgrade(building: HubBuildingId, level: number): void {
    // the panel already upgraded the local campaign through the meta layer
    this.pushCampaignToSim();
    if (this.streaming) this.session!.send({ m: 'hubUpgrade', building, level });
  }

  setPaused(on: boolean): void {
    this.userPaused = on;
    this.applyPause();
    if (this.streaming) this.session!.send({ m: 'pause', on, reason: 'menu' });
  }

  /** App goes to the background / returns (host device). */
  setBackground(hidden: boolean): void {
    this.backgroundPaused = hidden;
    this.applyPause();
    if (hidden) void this.profile.flush();
  }

  roomShown(): void {
    this.gate.shownLocal();
    if (this.gateOn && !this.gate.closed) this.openGate();
  }

  leave(reason = 'left'): void {
    if (this.closed) return;
    this.closed = true;
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
    this.session?.close(reason);
    void this.profile.flush();
    this.emitter.emit('closed', { reason });
    this.emitter.clear();
  }

  /** Debug / tests. */
  get simulation(): GameSim {
    return this.sim;
  }

  // ── internals ──────────────────────────────────────────────────────────────

  private applyPause(): void {
    const partnerLost = this.partnerJoined && !this.linkUp;
    if (this.backgroundPaused) this.sim.setPaused(true, 'background');
    else if (partnerLost) this.sim.setPaused(true, 'partner_disconnected');
    else if (this.userPaused) this.sim.setPaused(true, 'menu');
    else this.sim.setPaused(false, '');
  }

  private handleCommand(player: number, cmd: PlayerCommand): void {
    if (cmd.c === 'ready' && this.proposal) {
      this.proposal.ready[player as 0 | 1] = cmd.ready;
      this.broadcastProposal();
      // fall through: scenes may mirror ready flags in RunState
    }
    this.sim.command(player, cmd);
  }

  private propose(setup: ExpeditionSetup, by: number): void {
    const scene = this.sim.run.scene;
    if (scene !== 'hub' && scene !== 'training') return;
    if (!this.partnerJoined || !this.linkUp) {
      this.startExpedition(setup);
      return;
    }
    const ready: [boolean, boolean] = [false, false];
    ready[by as 0 | 1] = true;
    this.setProposal({ setup, by, ready });
  }

  private setProposal(p: ExpeditionProposal | null): void {
    this.proposal = p;
    this.broadcastProposal();
  }

  private broadcastProposal(): void {
    const p = this.proposal;
    this.emitter.emit('proposal', p);
    if (this.streaming) {
      this.session!.send(p ? { m: 'proposal', setup: p.setup, by: p.by, ready: [p.ready[0], p.ready[1]] } : { m: 'proposal', setup: null, by: 0 });
    }
  }

  private checkProposal(): void {
    const p = this.proposal;
    if (!p) return;
    const partnerActive = this.partnerJoined && this.linkUp;
    if (p.ready[0] && (!partnerActive || p.ready[1])) {
      this.proposal = null;
      this.emitter.emit('proposal', null);
      if (this.streaming) this.session!.send({ m: 'proposal', setup: null, by: 0 });
      this.startExpedition(p.setup);
    }
  }

  private startExpedition(setup: ExpeditionSetup): void {
    // loadout first (it carries the queued elixirs), then consume the supplies locally
    this.sim.setLoadout(0, this.profile.buildLoadout(this.classId));
    this.profile.update('resources', (p) => {
      consumeExpeditionSupplies(p, this.classId);
    });
    this.sim.startExpedition(setup);
    this.announceScene(setup);
  }

  private announceScene(setup?: ExpeditionSetup): void {
    if (this.streaming) this.session!.send(setup ? { m: 'scene', scene: this.sim.run.scene, setup } : { m: 'scene', scene: this.sim.run.scene });
  }

  private checkLayout(): void {
    const layout = this.sim.layout;
    if (layout === this.lastLayout) return;
    this.lastLayout = layout;
    this.interp.reset();
    this.encoder.reset();
    if (this.gateOn) this.gate.close(true, this.streaming); // before 'layout': a renderer may answer at once
    this.emitter.emit('layout', layout);
    if (this.streaming) this.session!.send({ m: 'layout', layout: encodeLayout(layout), room: this.gateOn ? this.gate.room : undefined });
  }

  private openGate(): void {
    if (this.streaming) this.session!.send({ m: 'roomGo', room: this.gate.room });
  }

  private drainEvents(): void {
    const buf = this.eventBuf;
    this.sim.drainEvents(buf);
    for (let i = 0; i < buf.length; i++) {
      const e = buf[i]!;
      this.meta.handle(e);
      this.emitter.emit('event', e);
      if (this.streaming) this.outEvents.push(e);
    }
    buf.length = 0;
  }

  private replicateSlowState(): void {
    const sim = this.sim;
    const run = sim.run;
    if (run.rev !== this.lastRunRev) {
      this.lastRunRev = run.rev;
      this.runDirty = true;
      this.emitter.emit('run', run);
    }
    if (!this.streaming) {
      this.outEvents.length = 0;
      return;
    }
    const s = this.session!;
    const now = this.clock;
    if (this.outEvents.length > 0 && now - this.lastEventFlush >= EVENT_FLUSH_S) {
      this.lastEventFlush = now;
      s.send({ m: 'events', tick: this.tick, events: this.outEvents });
      this.outEvents = []; // the reliable layer may keep a reference while queued
    }
    if (this.runDirty && now - this.lastRunSend >= RUN_SEND_S) {
      this.runDirty = false;
      this.lastRunSend = now;
      s.send({ m: 'run', run });
    }
    if (now - this.lastHudSend >= HUD_SEND_S) {
      this.lastHudSend = now;
      const own = sim.hud(0);
      s.send({
        m: 'hud',
        hud: sim.hud(1),
        partner: { hp: own.hp, maxHp: own.maxHp, shield: own.shield, downedT: own.downedT, reviveProgress: own.reviveProgress, ultCharge: own.ultCharge },
      });
    }
    if (this.campaignDirty && now - this.lastCampaignSync >= CAMPAIGN_SYNC_S) {
      this.campaignDirty = false;
      this.lastCampaignSync = now;
      const json = JSON.stringify(this.profile.profile.campaign);
      if (json !== this.lastCampaignJson) {
        this.lastCampaignJson = json;
        s.send({ m: 'campaignMerged', campaign: JSON.parse(json) as CampaignState });
      }
    }
  }

  private pushCampaignToSim(): void {
    this.sim.setCampaign(toCampaignView(this.profile.profile.campaign));
  }

  private mergeRemoteCampaign(remote: CampaignState): void {
    const own = this.profile.profile.campaign;
    const merged = mergeCampaigns(own, remote);
    const json = JSON.stringify(merged);
    if (json !== JSON.stringify(own)) {
      this.applyingRemoteCampaign = true;
      this.profile.update('campaign', (p) => {
        p.campaign = merged;
      });
      this.applyingRemoteCampaign = false;
      this.meta.refresh();
    }
    this.lastCampaignJson = JSON.stringify(this.profile.profile.campaign);
    this.session?.send({ m: 'campaignMerged', campaign: JSON.parse(this.lastCampaignJson) as CampaignState });
  }

  private beginStreaming(): void {
    const s = this.session!;
    this.streaming = true;
    this.encoder.reset();
    this.inputDecoder.reset();
    s.send({ m: 'layout', layout: encodeLayout(this.sim.layout) });
    s.send({ m: 'run', run: this.sim.run });
    s.send({ m: 'hud', hud: this.sim.hud(1) });
    if (this.proposal) this.broadcastProposal();
  }

  private onMessage(m: NetMessage): void {
    if (this.closed) return;
    switch (m.m) {
      case 'roomShown':
        this.gate.shownRemote(m.room);
        if (!this.gate.closed) this.openGate();
        break;
      case 'campaign':
        this.mergeRemoteCampaign(m.campaign);
        break;
      case 'loadout':
        if (!this.partnerJoined) {
          this.sim.setPlayer(1, m.loadout);
          this.sim.setConnected(1, true);
          this.partnerJoined = true;
          this.linkUp = true;
          this.beginStreaming();
          this.applyPause();
        } else {
          this.sim.setLoadout(1, m.loadout);
        }
        break;
      case 'cmd':
        if (this.partnerJoined) this.handleCommand(1, m.cmd);
        break;
      case 'startExpedition':
        this.propose(m.setup, 1);
        break;
      case 'proposalCancel':
        this.setProposal(null);
        break;
      case 'sceneRequest':
        this.requestScene(m.scene);
        break;
      case 'metaEvent':
        this.meta.handle({ t: 'progress', ev: m.ev });
        break;
      case 'hubUpgrade':
        this.meta.handle({ t: 'progress', ev: { p: 'hub', building: m.building, level: m.level } });
        this.pushCampaignToSim();
        break;
      case 'pause':
        if (m.reason === 'background') {
          // partner's phone went to the background: hold the world for them
          this.sim.setPaused(m.on, 'partner_disconnected');
          if (!m.on) this.applyPause();
        } else {
          this.userPaused = m.on;
          this.applyPause();
        }
        break;
      default:
        break;
    }
  }

  private onBinary(data: ArrayBuffer): void {
    if (this.closed || !this.partnerJoined) return;
    this.inputDecoder.decode(data, this.onRemoteInput);
  }

  private onConnected(resumed: boolean): void {
    this.linkUp = true;
    if (resumed && this.partnerJoined) {
      this.sim.setConnected(1, true);
      this.beginStreaming();
    } else {
      // a fresh partner (first join after the lobby, or a reloaded page): they must send their loadout again
      if (this.partnerJoined) {
        this.sim.setPlayer(1, null);
        this.partnerJoined = false;
        this.streaming = false;
      }
      this.session!.send({ m: 'scene', scene: this.sim.run.scene });
    }
    this.applyPause();
    this.emitter.emit('link', { connected: true, reconnecting: false, stats: this.session!.state.stats });
  }

  private onDisconnected(final: boolean, reason: string): void {
    this.linkUp = false;
    this.streaming = false;
    this.gate.dropRemote();
    this.remoteInput.mx = 0;
    this.remoteInput.my = 0;
    this.remoteInput.buttons = 0;
    if (this.partnerJoined) this.sim.setConnected(1, false);
    if (final) {
      // partner is gone for good: continue solo
      if (this.partnerJoined) this.sim.setPlayer(1, null);
      this.partnerJoined = false;
      if (this.proposal) this.setProposal(null);
      this.emitter.emit('notice', { kind: 'info', text: reason === 'bye' ? 'Dein Partner hat die Sitzung verlassen.' : 'Die Verbindung zum Partner ist verloren. Du spielst allein weiter.' });
    }
    this.applyPause();
    this.emitter.emit('link', { connected: false, reconnecting: !final, stats: null });
  }

  /** Host chose "Allein fortsetzen" while the partner is reconnecting. */
  continueSolo(): void {
    if (!this.partnerJoined || this.linkUp) return;
    this.sim.setPlayer(1, null);
    this.partnerJoined = false;
    this.applyPause();
  }
}
