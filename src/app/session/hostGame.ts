/**
 * HostGame — GameClient for the device that runs the simulation (solo or co-op host).
 *
 * Per frame: fixed-step the sim, feed its snapshots into the same interpolator the client uses, hand events to
 * the presentation layer and (in co-op) replicate everything to the partner (partnerStream.ts).
 *
 * The partner is either part of the game (`joined`: a player in the sim) or not. Joining always starts with their
 * hello (campaign, loadout); a lost link keeps them in the game, paused, until they are back, the session gives up
 * or the host plays on alone.
 */
import { Emitter, type Unsubscribe } from '../../shared/emitter';
import { SIM_DT, type ClassId, type HubBuildingId } from '../../shared/ids';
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
import { InputDecoder, SnapshotInterpolator, createFrameView, encodeLayout } from '../../net/replication';
import { consumeExpeditionSupplies, createLootService, mergeCampaigns, toCampaignView } from '../../meta';
import type { CampaignState } from '../../save/schema';
import type { ExpeditionProposal, GameClient, GameClientEvents, GameRole, ProfileStore } from '../api';
import { MetaApplier } from './meta';
import { PartnerStream } from './partnerStream';
import { createPartnerView, fillPartnerView } from './partnerView';
import { PauseState } from './pause';
import { RoomGate } from './roomGate';
import { RoomProps } from './roomProps';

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
  private readonly stream: PartnerStream;
  private readonly inputDecoder = new InputDecoder();
  private readonly unsubs: Unsubscribe[] = [];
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
  private readonly pause = new PauseState();
  private readonly props = new RoomProps();
  private clock = 0;
  private acc = 0;
  private closed = false;
  private partnerJoined = false;
  private linkUp = false;
  private lastRunRev = -1;
  private lastLayout: RoomLayout | null = null;
  /** Counts the expeditions of this session (see NetMessage 'scene'). */
  private runNo = 0;
  private applyingRemoteCampaign = false;
  private readonly partnerView = createPartnerView();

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
    this.stream = new PartnerStream(opts.session, this.sim, () => opts.profile.profile.campaign);

    this.unsubs.push(
      opts.profile.on('change', (c) => {
        if (c.what !== 'campaign' && c.what !== 'all') return;
        this.pushCampaignToSim();
        if (!this.applyingRemoteCampaign) this.stream.campaignChanged();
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
      this.askHello();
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
    return fillPartnerView(this.partnerView, this.sim.hud(1));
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
    // sold gear and claimed quests change the gold during a run: a paid option is checked against the current sum
    if (cmd.c === 'eventPick') this.updateLoadout(this.profile.buildLoadout(this.classId));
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
      this.stream.tick++;
      this.checkLayout();
      sim.writeSnapshot(this.snap);
      this.interp.push(this.snap);
      this.stream.snapshot(this.snap);
      this.drainEvents();
      if (this.gate.closed) this.acc = 0; // a new room began in this step
    }

    this.checkProposal();
    this.checkRun();
    this.stream.update(this.clock);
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
    this.sim.setLoadout(0, this.profile.buildLoadout(this.classId)); // level and supplies may have changed in the last run
    if (scene === 'training') this.sim.enterTraining();
    else this.sim.enterHub();
    this.announceScene();
  }

  updateLoadout(loadout: PlayerLoadout): void {
    this.sim.setLoadout(0, loadout);
    this.meta.announceWeaponTiers(); // a reward claimed in a panel may have raised the level
  }

  reportProgress(ev: ProgressEvent): void {
    this.meta.handle({ t: 'progress', ev });
    this.stream.send({ m: 'metaEvent', ev });
  }

  reportHubUpgrade(building: HubBuildingId, level: number): void {
    // the panel already upgraded the local campaign through the meta layer
    this.pushCampaignToSim();
    this.stream.send({ m: 'hubUpgrade', building, level });
  }

  setPaused(on: boolean): void {
    this.pause.localMenu = on;
    this.applyPause();
  }

  /** App goes to the background / returns (host device). */
  setBackground(hidden: boolean): void {
    this.pause.localHidden = hidden;
    this.applyPause();
    this.stream.sendRun(); // the frame loop stands still: nobody else would tell the partner
    if (hidden) void this.profile.flush();
  }

  roomShown(): void {
    this.gate.shownLocal();
    if (this.gateOn && !this.gate.closed) this.openGate();
  }

  continueSolo(): void {
    // the reconnect window is still open: they may come back
    if (!this.partnerJoined || (this.linkUp && !this.pause.partnerHidden)) return;
    this.removePartner();
  }

  leave(reason = 'left'): void {
    if (this.closed) return;
    this.closed = true;
    this.stream.end();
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
    this.pause.partnerLost = this.partnerJoined && !this.linkUp;
    const why = this.pause.reason;
    this.sim.setPaused(why !== '', why);
  }

  private handleCommand(player: number, cmd: PlayerCommand): void {
    if (cmd.c === 'pause') {
      if (player === 0) this.pause.localMenu = cmd.on;
      else this.pause.partnerMenu = cmd.on;
      this.applyPause();
      return;
    }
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
    if (!this.partnerJoined) {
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
    this.stream.send(p ? { m: 'proposal', setup: p.setup, by: p.by, ready: [p.ready[0], p.ready[1]] } : { m: 'proposal', setup: null, by: 0 });
  }

  private checkProposal(): void {
    const p = this.proposal;
    if (!p || !p.ready[0]) return;
    // a partner who is only disconnected still has to agree: the proposal waits until they are back or gone for good
    if (this.partnerJoined && !(p.ready[1] && this.linkUp)) return;
    this.setProposal(null);
    this.startExpedition(p.setup);
  }

  private startExpedition(setup: ExpeditionSetup): void {
    // loadout first (it carries the queued elixirs), then consume the supplies locally
    this.sim.setLoadout(0, this.profile.buildLoadout(this.classId));
    this.profile.update('resources', (p) => {
      consumeExpeditionSupplies(p, this.classId);
    });
    this.sim.startExpedition(setup);
    this.runNo++;
    this.announceScene();
  }

  /** Also when the partner comes (back) in the middle of a run: they fight with their supplies, so they pay them. */
  private announceScene(): void {
    const run = this.sim.run;
    const ex = run.phase !== 'results' && run.phase !== 'failed' ? run.expedition : null;
    this.stream.send(ex ? { m: 'scene', scene: run.scene, setup: ex.setup, run: this.runNo } : { m: 'scene', scene: run.scene });
  }

  /** Whoever is at the other end is not in the game yet: the answer is their campaign and loadout. */
  private askHello(): void {
    this.session!.send({ m: 'scene', scene: this.sim.run.scene, needHello: true });
  }

  private checkLayout(): void {
    const layout = this.sim.layout;
    if (layout === this.lastLayout) return;
    this.lastLayout = layout;
    this.interp.reset();
    this.props.setLayout(layout);
    this.stream.roomChanged();
    if (this.gateOn) this.gate.close(true, this.stream.active); // before 'layout': a renderer may answer at once
    this.emitter.emit('layout', layout);
    this.sendLayout();
  }

  private sendLayout(): void {
    const dead = this.props.dead;
    this.stream.send({
      m: 'layout',
      layout: encodeLayout(this.sim.layout),
      room: this.gateOn ? this.gate.room : undefined,
      dead: dead.size > 0 ? Array.from(dead) : undefined,
    });
  }

  private openGate(): void {
    this.stream.send({ m: 'roomGo', room: this.gate.room });
  }

  private drainEvents(): void {
    const buf = this.eventBuf;
    this.sim.drainEvents(buf);
    for (let i = 0; i < buf.length; i++) {
      const e = buf[i]!;
      this.meta.handle(e);
      this.props.handle(e);
      this.emitter.emit('event', e);
      this.stream.event(e);
    }
    buf.length = 0;
  }

  private checkRun(): void {
    const run = this.sim.run;
    if (run.rev === this.lastRunRev) return;
    this.lastRunRev = run.rev;
    this.stream.runChanged();
    this.emitter.emit('run', run);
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
    this.stream.sendCampaign();
  }

  /** The partner is in the game and reachable: bring them up to date. */
  private beginStreaming(): void {
    this.stream.begin();
    this.inputDecoder.reset();
    if (this.gateOn) this.gate.joinRemote(); // they have to build the room first, like after every room change
    this.announceScene();
    this.sendLayout();
    this.stream.sendRun();
    this.session!.send({ m: 'hud', hud: this.sim.hud(1) });
    this.broadcastProposal();
  }

  private stopPartnerInput(): void {
    this.remoteInput.mx = 0;
    this.remoteInput.my = 0;
    this.remoteInput.buttons = 0;
  }

  /** Take the partner out of the game: everything that waits for them goes on without them. */
  private removePartner(): void {
    this.stream.end();
    this.gate.dropRemote();
    this.stopPartnerInput();
    this.pause.clearPartner();
    if (this.partnerJoined) this.sim.setPlayer(1, null);
    this.partnerJoined = false;
    if (this.proposal) this.setProposal(null);
    this.applyPause();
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
        if (this.partnerJoined) this.propose(m.setup, 1);
        break;
      case 'proposalCancel':
        if (this.partnerJoined) this.setProposal(null);
        break;
      case 'sceneRequest':
        if (this.partnerJoined) this.requestScene(m.scene);
        break;
      case 'metaEvent':
        this.meta.handle({ t: 'progress', ev: m.ev });
        break;
      case 'hubUpgrade':
        this.meta.handle({ t: 'progress', ev: { p: 'hub', building: m.building, level: m.level } });
        this.pushCampaignToSim();
        break;
      case 'pause':
        if (!this.partnerJoined) {
          // we went on without them while their app was away
          if (m.reason === 'background' && !m.on) this.askHello();
          break;
        }
        if (m.reason === 'background') {
          // partner's phone went to the background: hold the world for them
          this.pause.partnerHidden = m.on;
          this.stopPartnerInput();
        } else this.pause.partnerMenu = m.on;
        this.applyPause();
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
    this.pause.partnerHidden = false;
    if (resumed && this.partnerJoined) {
      this.sim.setConnected(1, true);
      this.beginStreaming();
    } else {
      // a fresh partner (first join after the lobby, or a reloaded page), or one we went on without
      if (this.partnerJoined) this.removePartner();
      this.askHello();
    }
    this.applyPause();
    this.emitter.emit('link', { connected: true, reconnecting: false, stats: this.session!.state.stats });
  }

  private onDisconnected(final: boolean, reason: string): void {
    this.linkUp = false;
    if (final) {
      this.removePartner();
      this.emitter.emit('notice', { kind: 'info', text: reason === 'bye' ? 'Dein Partner hat die Sitzung verlassen.' : 'Die Verbindung zum Partner ist verloren. Du spielst allein weiter.' });
    } else {
      this.stream.end();
      this.gate.dropRemote();
      this.stopPartnerInput();
      if (this.partnerJoined) this.sim.setConnected(1, false);
      this.applyPause();
    }
    this.emitter.emit('link', { connected: false, reconnecting: !final, stats: null });
  }
}
