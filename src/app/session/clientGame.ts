/**
 * ClientGame — GameClient for the joining device. It never simulates the world: it sends inputs and commands,
 * decodes the host's snapshots into the shared interpolator, predicts only its own movement and books the
 * progress the host reports into its own profile.
 */
import { Emitter, type Unsubscribe } from '../../shared/emitter';
import { SIM_DT, type ClassId, type HubBuildingId } from '../../shared/ids';
import {
  SLOT_COUNT,
  Slot,
  createSnapshot,
  type ExpeditionSetup,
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
import type { FrameView } from '../../render/api';
import type { NetMessage, NetSession, PartnerHud, WireRoomLayout } from '../../net/api';
import { InputEncoder, MovePredictor, SnapshotDecoder, SnapshotInterpolator, createFrameView, decodeLayout, encodeLayout } from '../../net/replication';
import { DB } from '../../data/registry';
import { keepRoomState } from '../../sim/core/room_state';
import { consumeExpeditionSupplies, mergeCampaigns } from '../../meta';
import type { CampaignState } from '../../save/schema';
import type { ExpeditionProposal, GameClient, GameClientEvents, GameRole, ProfileStore } from '../api';
import { MAX_HOLD_S } from './roomGate';
import { DashPrediction } from './dashPrediction';
import { MetaApplier } from './meta';
import { RoomProps } from './roomProps';

const INPUT_EVERY = 2; // 30 Hz input packets (each carries the last three inputs)
const CAMPAIGN_SYNC_S = 2;
const MAX_STEPS_PER_FRAME = 6;

export interface ClientGameOptions {
  profile: ProfileStore;
  classId: ClassId;
  session: NetSession;
  sessionId: string;
}

export function createEmptyHud(player: number): PlayerHud {
  const slots = [];
  for (let i = 0; i < SLOT_COUNT; i++) slots.push({ ability: '', cd: 0, cdMax: 0, charges: 0, maxCharges: 0, usable: false, active: false });
  return {
    player,
    ent: 0,
    hp: 1,
    maxHp: 1,
    shield: 0,
    resource: 0,
    resourceMax: 1,
    moveSpeed: 0,
    radius: 0.45,
    moveFlags: { inverted: false, flying: false },
    slots,
    ultCharge: 0,
    potions: 0,
    potionsMax: 0,
    potionCd: 0,
    soulActCd: 0,
    soulActUsable: false,
    reviveTokens: 0,
    downedT: -1,
    reviveProgress: 0,
    buffs: [],
    interact: null,
    boons: {},
    stats: { dps: 0, damageDone: 0, damageTaken: 0, healingDone: 0, kills: 0, downs: 0, revives: 0 },
    rev: 0,
  };
}

export function createEmptyRun(): RunState {
  return {
    rev: 0,
    scene: 'hub',
    phase: 'idle',
    paused: false,
    pauseReason: '',
    expedition: null,
    objective: '',
    wave: 0,
    waves: 0,
    enemiesLeft: 0,
    soulEnergy: 0,
    soulEnergyMax: 100,
    boss: null,
    votes: [-1, -1],
    ready: [false, false],
    dialog: null,
    cutscene: null,
    event: null,
    shop: null,
    boonChoice: [null, null],
    challenge: null,
    summary: null,
    players: [null, null],
    training: null,
  };
}

function propRadius(def: string): number {
  return DB.props.find(def)?.radius ?? 0;
}

export class ClientGame implements GameClient {
  readonly role: GameRole = 'client';
  readonly localPlayer = 1;
  readonly session: NetSession;
  run: RunState = createEmptyRun();
  hud: PlayerHud = createEmptyHud(1);
  partnerHud: PartnerHud | null = null;
  layout: RoomLayout | null = null;
  proposal: ExpeditionProposal | null = null;

  private readonly emitter = new Emitter<GameClientEvents>();
  private readonly profile: ProfileStore;
  private readonly classId: ClassId;
  private readonly meta: MetaApplier;
  private readonly interp: SnapshotInterpolator;
  private readonly predictor = new MovePredictor({ propRadius });
  private readonly dash = new DashPrediction(this.predictor);
  /** A dash that leaves together with the input of the tick in which its prediction starts. */
  private dashCmd: PlayerCommand | null = null;
  private readonly props = new RoomProps();
  /** Last known direction of the own character (from the host's snapshots). */
  private ownFacing = 0;
  private readonly decoder = new SnapshotDecoder();
  private readonly inputEncoder = new InputEncoder();
  private readonly snapIn: Snapshot = createSnapshot();
  private readonly frame: FrameView = createFrameView();
  private readonly input: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
  private readonly unsubs: Unsubscribe[] = [];

  /** Current room number of the host's gate, and the one whose start is still awaited (0 = none): no prediction until then. */
  private room = 0;
  private waitRoom = 0;
  private waitT = 0;
  /** The renderer has finished the current layout. */
  private screenReady = false;
  private menuOpen = false;
  /** This app is in the background. */
  private hidden = false;
  /** The host was told so by us (after a reconnect; otherwise the net layer does it). */
  private awaySent = false;
  /** The host asked for our hello while the app was in the background. */
  private helloDue = false;
  /** Number of the expedition whose supplies are paid (see NetMessage 'scene'). */
  private paidRun = 0;
  private clock = 0;
  private acc = 0;
  private seq = 0;
  private tick = 0;
  private closed = false;
  private linkUp = true;
  private predictorPlaced = false;
  private campaignDirty = false;
  private lastCampaignSync = 0;
  private lastCampaignJson = '';
  private applyingRemoteCampaign = false;
  private lastGidAcked = 0;

  constructor(opts: ClientGameOptions) {
    this.profile = opts.profile;
    this.classId = opts.classId;
    this.session = opts.session;
    this.interp = new SnapshotInterpolator({ mode: 'client', localPlayer: 1 });
    this.meta = new MetaApplier({
      profile: opts.profile,
      sessionId: opts.sessionId,
      localPlayer: 1,
      classId: opts.classId,
      isCoop: () => true,
      notify: (n) => this.emitter.emit('notice', n),
      onCampaignChanged: () => {
        /* the host's sim owns the campaign view */
      },
    });

    const s = this.session;
    this.unsubs.push(
      s.on('message', (m) => this.onMessage(m)),
      s.on('binary', (b) => this.onBinary(b)),
      s.on('connected', () => this.onConnected()),
      s.on('disconnected', (d) => this.onDisconnected(d.final, d.reason)),
      s.on('state', (st) => this.emitter.emit('link', { connected: st.link === 'connected', reconnecting: st.link === 'reconnecting', stats: st.stats })),
      opts.profile.on('change', (c) => {
        if ((c.what === 'campaign' || c.what === 'all') && !this.applyingRemoteCampaign) this.campaignDirty = true;
      }),
    );
    this.sendHello();
  }

  // ── GameClient ─────────────────────────────────────────────────────────────

  on<K extends keyof GameClientEvents>(event: K, fn: (payload: GameClientEvents[K]) => void): Unsubscribe {
    return this.emitter.on(event, fn);
  }

  setInput(input: PlayerInput): void {
    const l = this.input;
    l.mx = input.mx;
    l.my = input.my;
    l.buttons = input.buttons;
    l.ax = input.ax;
    l.ay = input.ay;
  }

  command(cmd: PlayerCommand): void {
    if (this.closed) return;
    this.sendDash(); // keeps the order of the button presses
    if (cmd.c === 'cast' && cmd.slot === Slot.Dash && this.predicting) {
      this.dash.press(cmd.ax ?? 0, cmd.ay ?? 0);
      this.dashCmd = cmd;
      return;
    }
    // the host starts with what it knows: level, gear and queued elixirs have to be there first
    if (cmd.c === 'ready' && cmd.ready && this.proposal) this.sendLoadout();
    // sold gear and claimed quests change the gold during a run: a paid option is checked against the current sum
    if (cmd.c === 'eventPick') this.sendLoadout();
    this.session.send({ m: 'cmd', cmd });
  }

  update(dt: number): FrameView {
    if (this.closed) return this.frame;
    this.clock += dt;
    this.acc += dt;
    if (this.acc > MAX_STEPS_PER_FRAME * SIM_DT) this.acc = MAX_STEPS_PER_FRAME * SIM_DT;

    if (this.waitRoom > 0 && (this.waitT += dt) > MAX_HOLD_S + 1) this.waitRoom = 0;
    const predicting = this.predicting;
    if (!predicting) {
      this.dash.dropPress();
      this.sendDash();
    }
    while (this.acc >= SIM_DT) {
      this.acc -= SIM_DT;
      this.tick++;
      this.input.seq = ++this.seq;
      if (predicting) {
        this.dash.tick(this.input, this.hud, this.layout, this.ownFacing);
        this.predictor.tick(this.input, this.hud);
      }
      const dashes = this.dashCmd !== null;
      if (this.linkUp && (dashes || this.tick % INPUT_EVERY === 0)) this.session.sendBinary(this.inputEncoder.encode(this.input));
      if (dashes) this.sendDash();
    }

    if (this.predictor.ready && this.predictorPlaced && this.hud.downedT < 0) {
      this.predictor.present(dt, this.acc / SIM_DT);
      this.interp.setLocalOverride(this.predictor.x, this.predictor.y, this.predictor.vx, this.predictor.vy, this.dash.facing);
    } else {
      this.interp.clearLocalOverride();
    }
    this.interp.sample(this.clock, this.frame);
    this.syncCampaign();
    return this.frame;
  }

  requestExpedition(setup: ExpeditionSetup): void {
    this.sendLoadout();
    this.session.send({ m: 'startExpedition', setup });
  }

  cancelProposal(): void {
    this.session.send({ m: 'proposalCancel' });
  }

  requestScene(scene: 'hub' | 'training'): void {
    this.session.send({ m: 'sceneRequest', scene });
  }

  updateLoadout(loadout: PlayerLoadout): void {
    this.session.send({ m: 'loadout', loadout });
    this.meta.announceWeaponTiers(); // a reward claimed in a panel may have raised the level
  }

  reportProgress(ev: ProgressEvent): void {
    this.meta.handle({ t: 'progress', ev });
    this.session.send({ m: 'metaEvent', ev });
  }

  reportHubUpgrade(building: HubBuildingId, level: number): void {
    this.session.send({ m: 'hubUpgrade', building, level });
  }

  setPaused(on: boolean): void {
    this.menuOpen = on;
    this.session.send({ m: 'pause', on, reason: 'menu' });
  }

  setBackground(hidden: boolean): void {
    // the net layer already tells the host about visibility; the host's pause comes back with its run state
    this.hidden = hidden;
    if (hidden) {
      void this.profile.flush();
      return;
    }
    if (this.awaySent) this.session.send({ m: 'pause', on: false, reason: 'background' });
    this.awaySent = false;
    if (this.helloDue) this.sendHello();
  }

  roomShown(): void {
    this.screenReady = true;
    if (this.room > 0 && this.linkUp && !this.closed) this.session.send({ m: 'roomShown', room: this.room });
  }

  leave(reason = 'left'): void {
    if (this.closed) return;
    this.closed = true;
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
    this.session.close(reason);
    void this.profile.flush();
    this.emitter.emit('closed', { reason });
    this.emitter.clear();
  }

  // ── internals ──────────────────────────────────────────────────────────────

  /** The own movement runs ahead of the host. */
  private get predicting(): boolean {
    return !this.run.paused && this.linkUp && this.waitRoom === 0 && this.predictor.ready;
  }

  /** Introduce ourselves to the host's game: campaign for the merge, then the loadout. */
  private sendHello(): void {
    this.helloDue = false;
    this.session.send({ m: 'campaign', campaign: this.profile.profile.campaign });
    this.sendLoadout();
    if (this.menuOpen) this.session.send({ m: 'pause', on: true, reason: 'menu' });
  }

  private sendLoadout(): void {
    this.updateLoadout(this.profile.buildLoadout(this.classId));
  }

  private sendDash(): void {
    const cmd = this.dashCmd;
    this.dashCmd = null;
    if (cmd) this.session.send({ m: 'cmd', cmd });
  }

  private syncCampaign(): void {
    if (!this.campaignDirty || !this.linkUp || this.clock - this.lastCampaignSync < CAMPAIGN_SYNC_S) return;
    this.campaignDirty = false;
    this.lastCampaignSync = this.clock;
    const json = JSON.stringify(this.profile.profile.campaign);
    if (json === this.lastCampaignJson) return;
    this.lastCampaignJson = json;
    this.session.send({ m: 'campaign', campaign: JSON.parse(json) as CampaignState });
  }

  private applyRemoteCampaign(remote: CampaignState): void {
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
  }

  private setLayout(wire: WireRoomLayout, dead: readonly number[] | undefined): void {
    const cur = this.layout;
    // back in the same, unchanged room: what the renderer shows (or is building) stays
    const same = cur !== null && cur.seed === wire.seed && JSON.stringify(encodeLayout(cur)) === JSON.stringify(wire);
    const layout = same ? cur : decodeLayout(wire);
    this.layout = layout;
    this.interp.reset();
    this.decoder.reset();
    this.props.setLayout(layout, dead);
    this.predictor.setLayout(layout, this.props.dead);
    this.predictorPlaced = false;
    if (same) {
      if (this.screenReady) this.roomShown();
      return;
    }
    this.screenReady = false;
    this.emitter.emit('layout', layout);
  }

  private handleEvent(e: SimEvent): void {
    if (e.t === 'tile' && this.layout) {
      // keep the predicted collision world in sync with dynamic tile changes
      this.layout.tiles[e.index] = e.tile;
    } else if (e.t === 'propMove' && this.layout) {
      const p = this.layout.props[e.index];
      if (p) {
        p.x = e.x;
        p.y = e.y;
        p.rot = e.rot;
      }
    } else if ((e.t === 'hazard' || e.t === 'env') && this.layout) {
      // like the host's: a reconnect into this room finds the same layout, a restored renderer its state
      keepRoomState(this.layout, e);
    } else this.props.handle(e);
    this.meta.handle(e);
    this.emitter.emit('event', e);
  }

  private onMessage(m: NetMessage): void {
    if (this.closed) return;
    switch (m.m) {
      case 'layout':
        this.waitRoom = m.room ?? 0;
        this.waitT = 0;
        this.room = m.room ?? 0;
        this.setLayout(m.layout, m.dead);
        break;
      case 'roomGo':
        if (m.room === this.waitRoom) this.waitRoom = 0;
        break;
      case 'run': {
        const prevScene = this.run.scene;
        this.run = m.run;
        if (prevScene !== m.run.scene) {
          this.proposal = null;
          // back from a run: new level, used-up supplies
          if (m.run.scene === 'hub' || m.run.scene === 'training') this.sendLoadout();
        }
        this.emitter.emit('run', m.run);
        break;
      }
      case 'hud':
        this.hud = m.hud;
        if (m.partner !== undefined) this.partnerHud = m.partner;
        break;
      case 'events': {
        const evs = m.events;
        for (let i = 0; i < evs.length; i++) this.handleEvent(evs[i]!);
        if (this.meta.lastGid > this.lastGidAcked) {
          this.lastGidAcked = this.meta.lastGid;
          this.session.send({ m: 'grantAck', gid: this.lastGidAcked });
        }
        break;
      }
      case 'campaignMerged':
        this.applyRemoteCampaign(m.campaign);
        break;
      case 'proposal':
        this.proposal = m.setup ? { setup: m.setup, by: m.by, ready: m.ready ?? [false, false] } : null;
        this.emitter.emit('proposal', this.proposal);
        break;
      case 'scene':
        // nobody is looking at the screen: joining now would only hold up a host who went on alone
        if (m.needHello && this.hidden) this.helloDue = true;
        else if (m.needHello) this.sendHello();
        if (m.setup && (m.run === undefined || m.run !== this.paidRun)) {
          // an expedition starts (or we join a running one): spend queued elixirs / potion stock on this device as well
          this.paidRun = m.run ?? 0;
          this.profile.update('resources', (p) => {
            consumeExpeditionSupplies(p, this.classId);
          });
        }
        break;
      case 'metaEvent':
        this.meta.handle({ t: 'progress', ev: m.ev });
        break;
      case 'hubUpgrade':
        this.meta.handle({ t: 'progress', ev: { p: 'hub', building: m.building, level: m.level } });
        break;
      default:
        break;
    }
  }

  private onBinary(data: ArrayBuffer): void {
    if (this.closed) return;
    const snap = this.snapIn;
    const part = this.decoder.decode(data, snap);
    if (!part) return;
    // datagrams may overtake the reliable layout message at a room change: drop until the layout is here
    if (!this.layout || snap.roomId !== this.layout.roomId) return;
    this.interp.push(snap, part);
    this.props.adopt(snap);
    if (!this.predictorPlaced) this.placePredictor(snap);
    else this.predictor.reconcile(snap, 1);
    const own = snap.playerEnt[1];
    for (let i = 0; i < snap.count; i++) if (snap.ents[i]!.id === own) this.ownFacing = snap.ents[i]!.facing;
  }

  private placePredictor(snap: Snapshot): void {
    const ent = snap.playerEnt[1];
    if (!ent) return;
    for (let i = 0; i < snap.count; i++) {
      const e = snap.ents[i]!;
      if (e.id === ent) {
        this.predictor.reset(e.x, e.y);
        this.dash.reset();
        this.predictorPlaced = true;
        return;
      }
    }
  }

  private onConnected(): void {
    this.linkUp = true;
    this.decoder.reset();
    this.inputEncoder.reset();
    this.interp.reset();
    this.predictorPlaced = false;
    if (this.hidden) {
      // the connection came back by itself: for the host a new connection means that we are there again
      this.awaySent = true;
      this.session.send({ m: 'pause', on: true, reason: 'background' });
    }
    this.emitter.emit('link', { connected: true, reconnecting: false, stats: this.session.state.stats });
  }

  private onDisconnected(final: boolean, reason: string): void {
    this.linkUp = false;
    this.dashCmd = null;
    this.emitter.emit('link', { connected: false, reconnecting: !final, stats: null });
    if (final) {
      const text = reason === 'bye' ? 'Der Host hat die Sitzung beendet.' : 'Die Verbindung zum Host ist verloren.';
      this.emitter.emit('notice', { kind: 'info', text });
      this.leave(reason || 'disconnected');
    }
  }
}
