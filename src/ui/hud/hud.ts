/**
 * HUD root: owns every HUD widget and patches them from PlayerHud / RunState / FrameView once per frame.
 *
 * Performance contract (see docs/UI_GUIDE.md §13):
 *  - update() only compares numbers / strings against per-widget caches and writes changed nodes;
 *  - everything derived from RunState runs only when `run.rev` changed (setRun on the widgets);
 *  - no layout reads (viewport size is cached by setViewport), no innerHTML, no allocations;
 *  - cooldown sweeps refresh at 20 Hz, link statistics at 2 Hz.
 */
import type { AppContext, GameClient } from '@/app/api';
import type { AimSpec, InputContext, InputSystem } from '@/input/types';
import type { LinkStats } from '@/net/api';
import type { FrameView, ViewEntity } from '@/render/api';
import { SLOT_COUNT, type PlayerHud, type RunState, type SimEvent } from '@/sim/api';
import { iconButton } from '../core/components';
import { h } from '../core/dom';
import { hasPanel } from '../core/registry';
import { ActionBar, type InteractView, type TipStore } from './actions';
import { abilityName, affixAdvice, affixIcon, aimSpecFor, boonInfo, classColor, soulActName } from './content';
import { EliteLabel } from './elites';
import { EmoteMenu, EmoteSigns, emoteCommands } from './emotes';
import { Announcer, Callouts, LootFeed } from './feed';
import { PartnerFrame, PlayerFrame } from './frames';
import { FloatTexts } from './floats';
import { ConnectionIndicator, RunChips, TopInfo } from './info';
import { LESSONS, LessonNote } from './lessons';
import { EdgeMarks } from './markers';
import { BossBar, SoulMeter } from './meters';
import { ClassCell, ShowCell } from './patch';
import { DownedOverlay, PauseNote, Prompt, ReconnectOverlay, Vignette, type Absence } from './states';
import { ThreatChip } from './threats';
import { AimIndicator, DoorLabels, PartnerArrow, findEntity } from './world';

/** Colour of everything an enemy takes away from a player. */
const DENY_COLOR = 'var(--rd-deny)';
const DENY_SECONDS = 2.4;
/** The float of the simulation that names the same loss is skipped for this long: the call-out says it already. */
const DENY_ECHO = 0.3;

export interface HudOptions {
  ctx: AppContext;
  input: InputSystem;
  onPause(): void;
  onOpenPanel(id: string): void;
  onLeave(): void;
  /** Session without a signaling service: the players can repeat the QR exchange. */
  canRejoinByCode?(): boolean;
  onRejoinByCode?(): void;
  /** Seconds a dropped partner may reconnect (NetConfig.reconnectWindowMs / 1000; default 60). */
  reconnectWindow?: number;
  /** Remembers introduced ability names; missing = names are never shown. */
  tips?: TipStore;
}

interface LinkInfo {
  connected: boolean;
  reconnecting: boolean;
  stats: LinkStats | null;
}

export class Hud {
  /** Layer above the touch controls: frames, bars, feeds, buttons. */
  readonly el: HTMLElement;
  /** Layer below the touch controls: vignette and world-anchored labels. */
  readonly worldEl: HTMLElement;

  readonly player = new PlayerFrame();
  readonly partner = new PartnerFrame();
  readonly soul = new SoulMeter();
  readonly boss = new BossBar();
  readonly info = new TopInfo();
  readonly chips = new RunChips();
  readonly conn = new ConnectionIndicator();
  readonly announcer = new Announcer();
  readonly callouts = new Callouts();
  readonly loot = new LootFeed();
  readonly vignette = new Vignette();
  readonly prompt = new Prompt();
  readonly downed = new DownedOverlay();
  readonly reconnect: ReconnectOverlay;
  readonly pauseNote = new PauseNote();
  readonly arrow = new PartnerArrow();
  readonly doors = new DoorLabels();
  readonly aim = new AimIndicator();
  readonly floats = new FloatTexts();
  readonly threat = new ThreatChip();
  readonly elite = new EliteLabel();
  readonly marks = new EdgeMarks();
  readonly signs = new EmoteSigns();
  readonly emotes: EmoteMenu;
  readonly lessons: LessonNote;
  readonly actions: ActionBar;

  private readonly cCinematic: ClassCell;
  private readonly cWorldCinematic: ClassCell;
  private readonly cBossMode: ClassCell;
  private readonly cHub: ClassCell;
  private readonly cThreat: ClassCell;
  private readonly cAlert: ClassCell;
  private readonly cDowned: ClassCell;
  private readonly cPhaseFlashA: ClassCell;
  private readonly cPhaseFlashB: ClassCell;
  private readonly inputCtx: InputContext;
  private readonly aimSpecs: (AimSpec | null)[] = [];
  private readonly aimKeys: string[] = [];
  private readonly interactView: InteractView = { prompt: null, hold: 0, progress: 0, blocked: false, revive: false };
  private readonly link: LinkInfo = { connected: true, reconnecting: false, stats: null };
  private client: GameClient | null = null;
  private unbind: (() => void) | null = null;
  private runRef: RunState | null = null;
  private rev = -1;
  private vw = 0;
  private vh = 0;
  private scale = 1;
  private linkAcc = 1;
  private phaseFlip = false;
  private wasDowned = false;
  private readonly cCallShow: ShowCell;
  /** Last frame and the own figure in it (events arrive between two frames). */
  private frame: FrameView | null = null;
  private me: ViewEntity | null = null;
  private echoText = '';
  private echoT = 0;

  private readonly journalBtn: HTMLElement | null;
  private readonly talentBtn: HTMLElement | null;

  /** Dots on the journal and the talents: something waits there. */
  setDuties(rewards: number, points: number): void {
    this.journalBtn?.classList.toggle('rdg-due', rewards > 0);
    this.talentBtn?.classList.toggle('rdg-due', points > 0);
  }

  constructor(private readonly o: HudOptions) {
    const buttons = h('div.rdh-buttons');
    // the refuge is where rewards are collected and points are spent; on the road the map takes their place
    const place = (id: string, glyph: string, label: string, where: string): HTMLElement | null => {
      if (!hasPanel(id)) return null;
      const b = iconButton({ icon: glyph, label, onClick: () => o.onOpenPanel(id) });
      b.classList.add(where);
      buttons.appendChild(b);
      return b;
    };
    this.journalBtn = place('quests', 'quest', 'Journal', 'rdh-athome');
    this.talentBtn = place('skilltree', 'talent', 'Talente', 'rdh-athome');
    place('map', 'map', 'Karte', 'rdh-onroad');
    if (hasPanel('inventory')) buttons.appendChild(iconButton({ icon: 'backpack', label: 'Inventar', onClick: () => o.onOpenPanel('inventory') }));
    const call = iconButton({ icon: 'horn', label: 'Zurufen', onClick: () => this.emotes.toggle() });
    this.cCallShow = new ShowCell(call);
    this.cCallShow.set(false);
    buttons.appendChild(call);
    buttons.appendChild(iconButton({ icon: 'pause', label: 'Pause', onClick: () => o.onPause() }));

    this.reconnect = new ReconnectOverlay({
      continueAlone: () => {
        const c = this.client;
        if (c?.continueSolo) c.continueSolo();
        else c?.setPaused(false);
      },
      leave: () => o.onLeave(),
      canRejoinByCode: () => o.canRejoinByCode?.() === true,
      rejoinByCode: () => o.onRejoinByCode?.(),
    });
    this.actions = new ActionBar(o.input, o.tips ?? null);
    this.lessons = new LessonNote(o.tips ?? null);
    this.emotes = new EmoteMenu(
      (e) => emoteCommands(e, this.frame, this.me, (c) => this.client?.command(c)),
      (open) => o.input.setPicker(open ? this.emotes : null),
    );
    this.elite.onAffix = (id) => this.lessons.offer({ key: `lesson:affix_${id}`, icon: affixIcon(id), text: affixAdvice(id) });
    this.player.cold.onShow = () => this.lessons.offer(this.client?.role === 'solo' ? LESSONS.coldSolo : LESSONS.cold);
    // what the room and the elite in front are up to belongs to the lines at the top centre
    this.info.el.append(h('div.rdh-alerts', this.threat.el, this.elite.el));

    this.el = h(
      'div.rdh',
      h('div.rdh-tl', this.player.el, this.partner.el, this.loot.el),
      h('div.rdh-tc', this.boss.el, this.info.el),
      h('div.rdh-tr', h('div.rdh-tr__row', this.conn.el, buttons), this.chips.el, this.emotes.el),
      h('div.rdh-bc', this.lessons.el, this.prompt.el, this.soul.el),
      // door labels sit above the touch controls: they are only up between fights and must stay readable
      this.doors.el,
      this.announcer.el,
      this.callouts.el,
      this.downed.el,
      this.pauseNote.el,
      this.reconnect.el,
    );
    this.worldEl = h('div.rdh-world', this.vignette.el, this.marks.el, this.floats.el, this.arrow.el, this.signs.el, this.aim.el);
    this.cCinematic = new ClassCell(this.el, 'is-cinematic');
    this.cWorldCinematic = new ClassCell(this.worldEl, 'is-cinematic');
    this.cBossMode = new ClassCell(this.el, 'is-boss');
    this.cHub = new ClassCell(this.el, 'is-hub');
    this.cThreat = new ClassCell(this.el, 'has-threat');
    this.cAlert = new ClassCell(this.el, 'has-alert');
    this.cDowned = new ClassCell(this.el, 'is-downed');
    this.cPhaseFlashA = new ClassCell(this.boss.el, 'is-shift-a');
    this.cPhaseFlashB = new ClassCell(this.boss.el, 'is-shift-b');
    for (let i = 0; i < SLOT_COUNT; i++) {
      this.aimSpecs.push(null);
      this.aimKeys.push('');
    }
    this.inputCtx = { interactPrompt: null, slots: [], interactHold: 0, aim: this.aimSpecs, downed: false, soulHidden: false, potionHidden: false };
    // audio for drops is played by the app's event → audio mapping; the HUD only adds the haptic sting
    this.loot.onRare = () => o.input.haptic([14, 40, 30]);
  }

  /** Cached viewport size in CSS px and the global HUD scale (on mount / resize; update() never reads layout). */
  setViewport(w: number, h: number, scale = 1): void {
    this.vw = w;
    this.vh = h;
    this.scale = scale;
  }

  /** Keyboard / gamepad: open or close the signs for the partner (co-op only, like the horn). */
  toggleEmotes(): void {
    if (this.cCallShow.visible && !this.reconnect.visible) this.emotes.toggle(this.o.input.device);
  }

  /** Hide the HUD and its labels in the world during cutscenes / dialogs (the overlays draw above them). */
  setCinematic(on: boolean): void {
    this.cCinematic.set(on);
    this.cWorldCinematic.set(on);
    if (on) this.emotes.close();
  }

  private bind(client: GameClient): void {
    this.unbind?.();
    this.client = client;
    this.rev = -1;
    this.runRef = null;
    this.frame = null;
    this.me = null;
    this.clearWorld();
    const session = client.session;
    this.link.connected = session ? session.state.link === 'connected' : true;
    this.link.reconnecting = session ? session.state.link === 'reconnecting' : false;
    this.link.stats = session ? session.state.stats : null;
    this.linkAcc = 1;
    const offLink = client.on('link', (l) => {
      this.link.connected = l.connected;
      this.link.reconnecting = l.reconnecting;
      this.link.stats = l.stats;
      this.linkAcc = 1; // refresh the indicator on the next frame
    });
    // a room that is entered late already has its lasting dangers
    const offLayout = client.on('layout', (l) => this.threat.enter(l));
    if (client.layout) this.threat.enter(client.layout);
    this.unbind = () => {
      offLink();
      offLayout();
    };
  }

  /** Another room: nothing that hung in the old one stays. */
  private clearWorld(): void {
    this.floats.clear();
    this.threat.clear();
    this.marks.clear();
  }

  /** Everything that only changes with RunState.rev. */
  private slow(client: GameClient, run: RunState): void {
    const local = client.localPlayer;
    const me = run.players[local] ?? null;
    this.player.setIdentity(me ? me.classId : null, me ? me.level : 1);
    const other = client.role === 'solo' ? null : (run.players[local === 0 ? 1 : 0] ?? null);
    this.partner.setIdentity(other);
    this.arrow.setClass(other ? other.classId : null);
    this.boss.setBoss(run.boss);
    this.cBossMode.set(run.boss !== null);
    this.cHub.set(run.scene === 'hub');
    this.cCallShow.set(other !== null && other.connected);
    this.info.setRun(run);
    this.doors.setRun(run);
    this.inputCtx.soulHidden = !!me && me.soulAct === '';
  }

  update(dt: number, client: GameClient, frame: FrameView | null): void {
    if (client !== this.client) this.bind(client);
    const hud: PlayerHud = client.hud;
    const run = client.run;
    if (run.rev !== this.rev || run !== this.runRef) {
      this.rev = run.rev;
      this.runRef = run;
      this.slow(client, run);
    }
    const partnerHud = client.partnerHud;
    const camera = this.o.ctx.renderer.camera;
    const downed = hud.downedT >= 0;
    const me = frame ? findEntity(frame, frame.localEnt) : null;
    this.frame = frame;
    this.me = me;
    // the world stands still while the game is paused: its texts and countdowns do, too
    const wdt = run.paused ? 0 : dt;
    const partnerDowned = partnerHud !== null && partnerHud.downedT >= 0;

    this.player.update(hud, !this.o.ctx.profile.profile.settings.controls.showPotionButton, wdt);
    this.partner.update(partnerHud, dt);
    this.soul.update(dt, frame ? frame.soulEnergy : run.soulEnergy, run.soulEnergyMax, hud);
    this.boss.update(wdt, run, frame ? frame.bossHp : -1);
    this.info.update(dt, run);
    this.chips.update(dt, run);

    // interact button + prompt
    const it = hud.interact;
    const iv = this.interactView;
    const revive = it !== null && partnerDowned && it.hold > 0 && (frame ? it.ent === frame.partnerEnt : true);
    iv.prompt = it ? it.prompt : null;
    iv.hold = it ? it.hold : 0;
    iv.progress = it ? it.progress : 0;
    iv.blocked = it ? !!it.blocked : false;
    iv.revive = revive;
    this.actions.update(dt, hud, iv);
    this.prompt.update(hud, revive, this.o.input.device === 'keyboard');

    // input context (aim specs are resolved only when a slot's ability changed)
    const slots = hud.slots;
    for (let i = 0; i < SLOT_COUNT && i < slots.length; i++) {
      const id = (slots[i] as (typeof slots)[number]).ability;
      if (id !== this.aimKeys[i]) {
        this.aimKeys[i] = id;
        this.aimSpecs[i] = id ? aimSpecFor(id) : null;
      }
    }
    const ic = this.inputCtx;
    ic.interactPrompt = iv.prompt;
    ic.interactHold = iv.hold;
    ic.slots = slots;
    ic.downed = downed;
    ic.potionHidden = hud.potionsMax <= 0;
    this.o.input.setContext(ic);

    this.cDowned.set(downed);
    this.vignette.update(dt, hud);
    this.downed.update(hud, client.role === 'solo', partnerDowned);
    if (downed && !this.wasDowned) this.o.input.haptic([60, 60, 120]);
    this.wasDowned = downed;

    this.arrow.update(frame, camera, this.vw, this.vh, partnerDowned, this.scale);
    this.doors.update(frame, camera, this.vw, this.vh, this.scale);
    this.floats.update(wdt, me, camera, this.vw, this.vh, this.scale);
    this.threat.update(wdt, me, camera, frame?.simTime);
    this.cThreat.set(this.threat.visible);
    this.elite.update(dt, frame, me);
    this.cAlert.set(this.threat.visible || this.elite.visible);
    this.marks.update(dt, run.revealSecrets === true, frame, me, camera, this.vw, this.vh, this.scale);
    const partnerEnt = frame && client.role !== 'solo' ? findEntity(frame, frame.partnerEnt) : null;
    const first = client.localPlayer === 0;
    this.signs.update(dt, first ? me : partnerEnt, first ? partnerEnt : me, camera, this.vw, this.vh, this.scale);
    this.emotes.update(dt, this.cCallShow.visible && !this.reconnect.visible);
    this.lessons.update(dt, downed || iv.prompt !== null);
    if (this.echoT > 0) this.echoT -= dt;
    this.aim.update(this.o.input.aim, frame, camera, this.vw, this.vh);

    this.announcer.update(dt);
    this.callouts.update(dt);
    this.loot.update(dt);

    // link: 2 Hz
    this.linkAcc += dt;
    if (this.linkAcc >= 0.5) {
      this.linkAcc = 0;
      const coop = client.role !== 'solo';
      const session = client.session;
      const stats = session ? (session.state.stats ?? this.link.stats) : this.link.stats;
      this.conn.set(coop, this.link.connected, stats);
      this.partner.setQuality(!coop ? -1 : !this.link.connected ? 0 : stats ? Math.max(0, Math.min(4, Math.round(stats.quality))) : -1);
    }
    this.reconnect.set(this.absence(client, run), client.role, this.o.reconnectWindow ?? 60, run.expedition !== null);
    this.reconnect.update(dt);
    this.pauseNote.set(client.role !== 'solo' && run.paused && run.pauseReason === 'menu');
  }

  /** Is the game waiting for the partner? The host knows it from its own pause; the guest also sees its link. */
  private absence(client: GameClient, run: RunState): Absence {
    if (client.role === 'host') return run.pauseReason !== 'partner_disconnected' ? null : this.link.connected ? 'away' : 'lost';
    if (client.role === 'client') return this.link.reconnecting ? 'lost' : run.pauseReason === 'background' ? 'away' : null;
    return null;
  }

  /** True while an overlay of the HUD itself must block gameplay input. */
  get blocking(): boolean {
    return this.reconnect.visible;
  }

  /** An enemy took an ability, a boon or the soul act from a player for a while. */
  private denied(e: Extract<SimEvent, { t: 'denied' }>, client: GameClient): void {
    const local = e.player === client.localPlayer;
    const name = e.kind === 'skill' ? abilityName(e.id) : e.kind === 'boon' ? boonInfo(e.id).name : '';
    if (!local) {
      this.partner.denied();
      return;
    }
    this.echoText = name;
    this.echoT = name === '' ? 0 : DENY_ECHO;
    const secs = `${Math.ceil(e.dur)} s`;
    if (e.kind === 'soulAct') this.callouts.show('Seelenakt gesperrt', DENY_COLOR, secs, DENY_SECONDS);
    else this.callouts.show(`${e.kind === 'skill' ? 'Vergessen' : 'Gestrichen'}: ${name}`, DENY_COLOR, secs, DENY_SECONDS);
    if (e.kind !== 'boon') this.actions.denied(e.kind === 'skill' ? e.slot : undefined);
    this.o.input.haptic([18, 40, 18]);
    this.lessons.offer(LESSONS[e.kind]);
  }

  handleEvent(e: SimEvent, client: GameClient): void {
    this.threat.handleEvent(e, client.layout);
    switch (e.t) {
      case 'float':
        // the call-out names this loss already
        if (this.echoT > 0 && e.text.endsWith(this.echoText)) break;
        this.floats.push(e.text, e.style, e.x, e.y, this.me);
        break;
      case 'miss':
        this.floats.miss(e.target, e.reason, e.x, e.y, this.me);
        break;
      case 'denied':
        this.denied(e, client);
        break;
      case 'stagger':
        if (e.state === 'break') this.boss.broke(e.ent, e.dur, client.run);
        else if (e.state === 'fill' && client.run.boss?.ent === e.ent) this.lessons.offer(LESSONS.stagger);
        break;
      case 'emote':
        this.signs.show(e.player, e.id, classColor(client.run.players[e.player]?.classId));
        break;
      case 'ping':
        this.marks.point(e.x, e.y, classColor(client.run.players[e.player]?.classId));
        break;
      case 'announce':
        this.announcer.push(e.text, e.sub, e.style);
        break;
      case 'bossPhase':
        this.phaseFlip = !this.phaseFlip;
        this.cPhaseFlashA.set(this.phaseFlip);
        this.cPhaseFlashB.set(!this.phaseFlip);
        break;
      case 'synergy':
        this.callouts.synergy(e.id, e.players === 3);
        break;
      case 'soulAct':
        if (e.resonance) {
          this.soul.closeResonance();
          this.callouts.show('Resonanz!', '#6fe3e1', soulActName(e.id));
          this.o.input.haptic([20, 30, 40]);
        } else if (e.player !== client.localPlayer) {
          this.soul.openResonance();
        } else {
          this.callouts.show(soulActName(e.id), '#6fe3e1', 'Seelenakt');
        }
        break;
      case 'damage':
        if (e.target === client.hud.ent && e.amount > 0 && !e.dot) {
          this.vignette.hit();
          this.o.input.haptic(24);
        } else if (e.source === client.hud.ent) this.elite.hit(e.target);
        break;
      case 'grant':
        this.loot.grant(e, client.localPlayer);
        break;
      case 'pickup':
        if (e.player === client.localPlayer || e.player < 0) this.loot.pickup(e.kind, e.amount);
        break;
      case 'revived':
        if (e.player === client.localPlayer) this.callouts.show('Zurück im Kampf', '#6fe3e1');
        break;
      case 'room':
        this.clearWorld();
        if (client.layout) this.threat.enter(client.layout);
        this.announcer.clear();
        break;
      default:
        break;
    }
  }

  dispose(): void {
    this.unbind?.();
    this.unbind = null;
    this.client = null;
  }
}
