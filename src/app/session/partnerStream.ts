/**
 * Everything the host sends to the partner while the game runs: snapshots (unreliable) and, on the reliable
 * channel, events (≤ 20 Hz batches), run state, HUD and the merged campaign.
 *
 * One rule keeps both devices equal: a message that describes a state never overtakes the events that led to it.
 * The guest would book such an event a second time on top of a campaign that already contains it.
 */
import { SIM_HZ, SNAPSHOT_HZ } from '../../shared/ids';
import type { NetMessage, NetSession, PartnerHud } from '../../net/api';
import { SnapshotEncoder } from '../../net/replication';
import type { CampaignState } from '../../save/schema';
import type { GameSim, SimEvent, Snapshot } from '../../sim/api';

const SNAP_EVERY = Math.round(SIM_HZ / SNAPSHOT_HZ);
const EVENT_FLUSH_S = 0.05;
const RUN_SEND_S = 0.1;
const HUD_SEND_S = 0.1;
const CAMPAIGN_SYNC_S = 2;

export class PartnerStream {
  /** Partner present in the sim and link up. */
  active = false;
  /** Simulation steps so far (set by the host with every step). */
  tick = 0;

  private readonly encoder = new SnapshotEncoder();
  private readonly partner: PartnerHud = { hp: 0, maxHp: 1, shield: 0, downedT: -1, reviveProgress: 0, ultCharge: 0 };
  private readonly events: SimEvent[] = [];
  private now = 0;
  private lastEvents = 0;
  private runDirty = false;
  private lastRun = 0;
  private lastHud = 0;
  private campaignDirty = false;
  private lastCampaign = 0;
  private campaignJson: string;
  private readonly sendDatagram = (d: Uint8Array): void => {
    this.session?.sendBinary(d);
  };

  constructor(
    private readonly session: NetSession | null,
    private readonly sim: GameSim,
    private readonly campaign: () => CampaignState,
  ) {
    this.campaignJson = JSON.stringify(campaign());
  }

  begin(): void {
    this.active = true;
    this.events.length = 0;
    this.encoder.reset();
  }

  /** The link is gone. What was not sent yet joins the session's queue, which is delivered after a reconnect. */
  end(): void {
    this.flush();
    this.active = false;
  }

  /** Send a message about a state: the events before it go first. Dropped while nobody listens. */
  send(m: NetMessage): void {
    if (!this.active) return;
    this.flush();
    this.session!.send(m);
  }

  event(e: SimEvent): void {
    if (this.active) this.events.push(e);
  }

  snapshot(snap: Snapshot): void {
    if (this.active && this.tick % SNAP_EVERY === 0 && this.session!.canSendBinary()) this.encoder.encode(snap, this.sendDatagram);
  }

  /** A new room: the next snapshots do not refer to the old one. */
  roomChanged(): void {
    this.encoder.reset();
  }

  runChanged(): void {
    this.runDirty = true;
  }

  campaignChanged(): void {
    this.campaignDirty = true;
  }

  /** Right away instead of with the next frame (there may be none: the app goes to the background). */
  sendRun(): void {
    this.runDirty = false;
    this.lastRun = this.now;
    this.send({ m: 'run', run: this.sim.run });
  }

  /** Works before the partner has joined, too: the campaigns are merged first. */
  sendCampaign(): void {
    this.flush();
    const campaign = this.campaign();
    this.campaignJson = JSON.stringify(campaign);
    this.session?.send({ m: 'campaignMerged', campaign });
  }

  /** Once per frame. */
  update(now: number): void {
    this.now = now;
    if (!this.active) return;
    if (this.events.length > 0 && now - this.lastEvents >= EVENT_FLUSH_S) {
      this.lastEvents = now;
      this.flush();
    }
    if (this.runDirty && now - this.lastRun >= RUN_SEND_S) this.sendRun();
    if (now - this.lastHud >= HUD_SEND_S) {
      this.lastHud = now;
      const own = this.sim.hud(0);
      const p = this.partner;
      p.hp = own.hp;
      p.maxHp = own.maxHp;
      p.shield = own.shield;
      p.downedT = own.downedT;
      p.reviveProgress = own.reviveProgress;
      p.ultCharge = own.ultCharge;
      this.session!.send({ m: 'hud', hud: this.sim.hud(1), partner: p });
    }
    if (this.campaignDirty && now - this.lastCampaign >= CAMPAIGN_SYNC_S) {
      this.campaignDirty = false;
      this.lastCampaign = now;
      if (JSON.stringify(this.campaign()) !== this.campaignJson) this.sendCampaign();
    }
  }

  private flush(): void {
    if (this.events.length === 0) return;
    if (this.active) this.session!.send({ m: 'events', tick: this.tick, events: this.events });
    this.events.length = 0; // the session has serialised them
  }
}
