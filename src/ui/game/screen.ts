/**
 * The 'game' screen: hosts the renderer canvas full-screen, owns the input system and the HUD and drives the
 * in-game overlays (dialog, cutscene, boon choice, event room, results, onboarding hints).
 *
 * The app loop calls, once per rendered frame and in this order:
 *
 *   const frame = client.update(dt);
 *   renderer.render(frame, dt);
 *   gameUi.update(dt, client, frame);        // samples input → client.setInput(), patches the HUD
 *
 * and forwards every SimEvent with `gameUi.handleEvent(e)` (see index.ts). update() is allocation free: it only
 * compares values and patches changed DOM nodes; everything derived from RunState runs when `run.rev` changed.
 */
import type { GameClient } from '@/app/api';
import { DB } from '@/data/registry';
import { createInput, hudScale, type InputSystem } from '@/input';
import type { FrameView } from '@/render/api';
import type { GameplaySettings } from '@/save/schema';
import type { PlayerCommand, PlayerInput, RunState, SimEvent } from '@/sim/api';
import { button } from '../core/components';
import { h } from '../core/dom';
import { dutiesOf } from './duties';
import { hasPanel } from '../core/registry';
import { openWorldPanel } from '../core/ui';
import { handshakeOf } from '../screens/lobby/common';
import { Screen } from '../core/view';
import { Hud } from '../hud/hud';
import { findEntity } from '../hud/world';
import { CutsceneController } from './cutscene';
import { CutscenePlayer } from './cutsceneView';
import { DialogBox, DialogController, openChoices } from './dialog';
import { HintMachine, Hints, type HintId, type HintSituation } from './hints';
import { BoonChoice, EventRoom, ResultsOverlay } from './overlays';
import { ReconnectQr } from './reconnectQr';

/** Interactable kinds that open the merchant panel when used. */
const SHOP_KINDS = new Set(['merchant', 'shop']);
/** Toasts that only make sense in the hub (portal panel / app). */
const HUB_TOASTS = ['portal-proposal', 'portal-ready'] as const;
const ATTENTION_TOAST = 'game-attention';
/** Something under an open panel wants the player: message and button of the banner above the panel. */
const ATTENTION = {
  link: ['Dein Partner ist gerade nicht erreichbar.', 'Ansehen'],
  vote: ['Eine Entscheidung steht an. Stimme mit ab!', 'Abstimmen'],
  event: ['Ein Ereignis braucht deine Aufmerksamkeit.', 'Ansehen'],
  boon: ['Ein Segen wartet auf deine Wahl.', 'Wählen'],
  talk: ['Ein Gespräch hat begonnen.', 'Ansehen'],
  scene: ['Eine Szene hat begonnen.', 'Ansehen'],
  results: ['Die Expedition ist beendet.', 'Ansehen'],
} as const satisfies Record<string, readonly [string, string]>;
type Attention = keyof typeof ATTENTION;
/** Seconds after a hit during which coach marks and ability names stay away. */
const PRESSURE_SECONDS = 3;
/** Seconds the net layer keeps a session open while the players exchange codes (tuning.manualAnswerWaitMs). */
const CODE_EXCHANGE_SECONDS = 180;
/** Moments after a viewport change at which it is measured again: iOS reports the final size late. */
const SETTLE_MS = [80, 250, 600] as const;

/**
 * Px at the top / bottom of `el` that are covered by browser chrome (visual viewport smaller than the layout
 * viewport). An on-screen keyboard or a zoomed page is not chrome: those are ignored.
 */
export function visibleCut(el: HTMLElement): { top: number; bottom: number } {
  const vv = window.visualViewport;
  const none = { top: 0, bottom: 0 };
  if (!vv || Math.abs(vv.scale - 1) > 0.02) return none;
  const full = el.clientHeight;
  if (full <= 0 || vv.height <= 0) return none;
  const top = Math.max(0, Math.round(vv.offsetTop));
  const bottom = Math.max(0, Math.round(full - vv.offsetTop - vv.height));
  return top + bottom > full * 0.35 ? none : { top, bottom };
}

/** The heroes cheer or sink to their knees this long before the summary covers them (sim/expedition/finale.ts). */
const POSE_SECONDS = 1.6;
const runEnded = (run: RunState): boolean => run.phase === 'results' || run.phase === 'failed';

export class GameScreen extends Screen {
  override backTarget = null;
  override clear = true;

  input!: InputSystem;
  hud!: Hud;
  dialog!: DialogBox;
  cutscene!: CutscenePlayer;
  boons!: BoonChoice;
  eventRoom!: EventRoom;
  results!: ResultsOverlay;
  hints!: Hints;

  /** Called when the screen is unmounted (index.ts clears its reference). */
  onUnmount: (() => void) | null = null;

  private readonly stage = h('div.rdg-game');
  private readonly canvasHost = h('div.rdg-canvas');
  private shopBtn!: HTMLButtonElement;
  private client: GameClient | null = null;
  private codeView: ReconnectQr | null = null;
  private unbind: (() => void) | null = null;
  private runRef: RunState | null = null;
  private rev = -1;
  private frame: FrameView | null = null;
  private readonly pi: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
  private readonly situation: HintSituation;
  private mounted = false;
  private panelDepth = 0;
  private attention: Attention | null = null;
  private inputOn = true;
  private cinematic = false;
  private boonRev = -1;
  private cutRev = -1;
  private scene = '';
  private vw = 0;
  private vh = 0;
  private scale = 0;
  private room = -1;
  private lastHp = -1;
  private pressureT = 0;
  private voteAge = 0;
  /** Seconds since the run ended (0 = it has not). */
  private endedT = 0;
  private readonly settle: ReturnType<typeof setTimeout>[] = [];
  private left = false;
  private canvasParent: Node | null = null;
  private canvasNext: Node | null = null;

  constructor(...args: ConstructorParameters<typeof Screen>) {
    super(...args);
    this.situation = { run: null as unknown as RunState, hud: null as unknown as HintSituation['hud'], input: this.pi, partnerDowned: false, blocked: false };
  }

  mount(): void {
    const { ctx } = this;
    this.el.classList.add('rdg-screen');
    this.el.appendChild(this.stage);

    // the renderer's canvas lives beneath everything else on this screen
    const canvas = ctx.renderer.canvas;
    this.canvasParent = canvas.parentNode;
    this.canvasNext = canvas.nextSibling;
    canvas.classList.add('rdg-canvas__el');
    this.canvasHost.appendChild(canvas);
    this.stage.appendChild(this.canvasHost);

    this.input = createInput({ root: this.stage, ctx });
    const gameplay = (): GameplaySettings => ctx.profile.profile.settings.gameplay;
    const markSeen = (id: string): void =>
      ctx.profile.updateSettings((s) => {
        if (s.gameplay.hints.indexOf(id) < 0) s.gameplay.hints.push(id);
      });
    this.hud = new Hud({
      ctx,
      input: this.input,
      tips: { seen: (key) => gameplay().hints.indexOf(key) >= 0, mark: markSeen, enabled: () => gameplay().hintsOff !== true },
      onPause: () => this.openPause(),
      onOpenPanel: (id) => void this.ui.openPanel(id),
      onLeave: () => this.leave(),
      canRejoinByCode: () => handshakeOf(this.client?.session ?? null) !== null,
      onRejoinByCode: () => this.rejoinByCode(),
      reconnectWindow: this.param<number>('reconnectWindow', 60),
    });

    const send = (cmd: PlayerCommand): void => this.client?.command(cmd);
    const profile = ctx.profile;
    this.dialog = new DialogBox(
      new DialogController({
        find: (id) => DB.dialogs.find(id),
        // lines of a cutscene are advanced by the cutscene, everything else by the host
        send: (cmd) => (cmd.c === 'dialogNext' && this.cutscene.playing ? this.cutscene.ctl.dialogNext() : send(cmd)),
        voice: (id, s) => ctx.audio.voice(id, s),
        stopVoice: () => ctx.audio.stopVoice(),
        textSpeed: () => profile.profile.settings.gameplay.textSpeed,
        autoAdvance: () => profile.profile.settings.gameplay.autoAdvanceDialog,
        flags: () => profile.profile.campaign.flags,
        decisions: () => profile.profile.campaign.decisions,
        timed: () => this.together(),
      }),
    );
    const camera = ctx.renderer.camera;
    this.cutscene = new CutscenePlayer(
      new CutsceneController({
        find: (id) => DB.cutscenes.find(id),
        findDialog: (id) => DB.dialogs.find(id),
        send,
        cameraMove: (x, y, zoom, dur, ease) => void camera.moveTo(x, y, zoom, dur, ease).catch(() => undefined),
        cameraRelease: (dur) => camera.release(dur),
        cameraShake: (amount, dur) => camera.shake(amount, dur),
        tag: (name) => this.resolveTag(name),
        room: () => this.client?.layout ?? null,
        music: (id) => ctx.audio.music(id),
        sfx: (id) => ctx.audio.play(id),
        voice: (id, s) => void ctx.audio.voice(id, s).catch(() => undefined),
        stopVoice: () => ctx.audio.stopVoice(),
        world: (e) => ctx.renderer.handleEvent(e),
        stage: ctx.renderer.stage,
        openChoices: (def) => openChoices(def, profile.profile.campaign.flags, profile.profile.campaign.decisions),
      }),
      () => this.dialog.ctl.tap(),
    );
    this.boons = new BoonChoice(send);
    this.eventRoom = new EventRoom({ send, flags: () => profile.profile.campaign.flags, gold: () => profile.profile.gold });
    this.results = new ResultsOverlay(send, this.scope);
    this.hints = new Hints(
      new HintMachine({ seen: () => gameplay().hints, markSeen, enabled: () => gameplay().hintsOff !== true }),
      { controls: this.input.el, control: (id) => this.input.control(id), keyboard: () => this.input.device === 'keyboard' },
    );
    this.shopBtn = button({ label: 'Händler', icon: 'coins:gold', size: 'sm', onClick: () => this.openShop() });
    this.shopBtn.classList.add('rdg-shopbtn');
    this.shopBtn.hidden = true;

    this.stage.append(this.hud.worldEl, this.hud.el, h('div.rdg-overlays', this.shopBtn, this.hints.el, this.boons.el, this.eventRoom.el, this.cutscene.el, this.dialog.el, this.results.el), h('div.rdg-linklayer', this.hud.reconnect.el));

    this.sub(
      this.input.onCommand((cmd) => {
        this.client?.command(cmd);
        this.hints.machine.command(cmd);
      }),
    );
    this.sub(
      this.input.onAction((a) => {
        if (a === 'pause') this.openPause();
        else if (a === 'emotes') {
          if (this.panelDepth === 0 && !this.overlayOpen()) this.hud.toggleEmotes();
        } else if (this.panelDepth === 0 && hasPanel(a) && !this.overlayOpen()) this.ui.openPanel(a);
      }),
    );
    this.sub(this.ui.on('panel', (p) => (this.panelDepth = p.depth)));
    const refit = (): void => this.refit();
    this.listen(window, 'resize', refit);
    this.listen(window, 'orientationchange' as keyof HTMLElementEventMap, refit);
    const vv = window.visualViewport;
    if (vv) {
      this.listen(vv, 'resize', refit);
      this.listen(vv, 'scroll', refit);
    }
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => this.measure());
      ro.observe(this.el);
      this.scope.add(() => ro.disconnect());
    }
    this.sub(
      profile.on('change', (c) => {
        if (c.what !== 'settings' && c.what !== 'all') return;
        if (gameplay().hints.length === 0) this.hud.actions.forgetLabels();
        this.measure();
      }),
    );
    this.listen(window, 'keydown', (e) => this.onKey(e as KeyboardEvent));
    this.mounted = true;
    this.refit();
    if (ctx.game) this.bind(ctx.game);
  }

  override unmount(): void {
    this.mounted = false;
    if (this.attention) this.ui.dismissToast(ATTENTION_TOAST);
    this.codeView?.close();
    for (const t of this.settle) clearTimeout(t);
    this.unbind?.();
    this.unbind = null;
    this.cutscene.ctl.dispose();
    this.dialog.ctl.close();
    this.hints.dispose();
    this.hud.dispose();
    this.input.dispose();
    // hand the canvas back to where it was
    const canvas = this.ctx.renderer.canvas;
    canvas.classList.remove('rdg-canvas__el');
    if (this.canvasParent) this.canvasParent.insertBefore(canvas, this.canvasNext && this.canvasNext.parentNode === this.canvasParent ? this.canvasNext : null);
    else canvas.remove();
    this.client = null;
    this.onUnmount?.();
  }

  /** The viewport changed: measure now and again while it settles (rotation, browser toolbar animation). */
  private refit(): void {
    this.measure();
    for (const t of this.settle) clearTimeout(t);
    this.settle.length = 0;
    for (const ms of SETTLE_MS) this.settle.push(setTimeout(() => this.measure(), ms));
  }

  /**
   * Fit the stage into the VISIBLE part of the page (browser chrome may cover the layout viewport), publish the
   * global HUD scale and cache the viewport — the per-frame path never reads layout.
   */
  private measure(): void {
    if (!this.mounted) return;
    // a rotated Safari sometimes leaves the page scrolled although nothing is scrollable
    if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0);
    const { stage, el } = this;
    const cut = visibleCut(el);
    stage.style.inset = `${cut.top}px 0 ${cut.bottom}px 0`;
    // layout sizes, not getBoundingClientRect(): the screen may still be scaled by its enter transition
    const w = stage.clientWidth || el.clientWidth || window.innerWidth;
    const hgt = stage.clientHeight || el.clientHeight || window.innerHeight;
    const scale = hudScale(w, hgt, this.ctx.profile.profile.settings.controls);
    if (w === this.vw && hgt === this.vh && scale === this.scale) return;
    this.vw = w;
    this.vh = hgt;
    this.scale = scale;
    stage.style.setProperty('--rd-hud', String(scale));
    this.hud.setViewport(w, hgt, scale);
    this.input.relayout();
    this.hints.place();
    this.ctx.renderer.resize(w, hgt, window.devicePixelRatio || 1);
  }

  private bind(client: GameClient): void {
    this.unbind?.();
    this.client = client;
    this.rev = -1;
    this.runRef = null;
    const offClosed = client.on('closed', () => this.ctx.navigate('main'));
    const offProposal = client.on('proposal', (p) => {
      if (p === null) this.dropHubToasts();
    });
    const mark = (): void => {
      const profile = this.ctx.profile.profile;
      const classId = client.run.players[client.localPlayer]?.classId ?? profile.activeClass;
      if (!classId) return;
      const due = dutiesOf(profile, classId);
      this.hud.setDuties(due.rewards, due.points);
    };
    const offProfile = this.ctx.profile.on('change', mark);
    mark();
    this.unbind = () => {
      offClosed();
      offProposal();
      offProfile();
    };
  }

  /** Invitations to an expedition are void once it starts or is withdrawn. */
  private dropHubToasts(): void {
    for (const key of HUB_TOASTS) this.ui.dismissToast(key);
  }

  private together(): boolean {
    return this.client?.run.players.every((p) => p?.connected === true) ?? false;
  }

  private resolveTag(name: string): { x: number; y: number } | null {
    // figures of a running scene stand where the stage has them, a boss where it really is or fell
    const at = { x: 0, y: 0 };
    if (this.ctx.renderer.stage?.find(name, at)) return at;
    const client = this.client;
    const frame = this.frame;
    if (frame && (name === 'p1' || name === 'p2' || name === 'player' || name === 'partner')) {
      const local = client ? client.localPlayer : 0;
      const wantLocal = name === 'player' || (name === 'p1') === (local === 0);
      const ent = findEntity(frame, name === 'partner' ? frame.partnerEnt : wantLocal ? frame.localEnt : frame.partnerEnt) ?? findEntity(frame, frame.localEnt);
      if (ent) return { x: ent.x, y: ent.y };
    }
    const layout = client?.layout;
    if (!layout) return null;
    const t = layout.tags[name] ?? layout.tags.center;
    if (t) return t;
    return { x: layout.w / 2, y: layout.h / 2 };
  }

  private overlayOpen(): boolean {
    return this.dialog.visible || this.cutscene.active || this.boons.visible || this.eventRoom.visible || this.results.visible;
  }

  /** What the open panel hides from the player right now (null = no panel open or nothing underneath). */
  private hidden(): Attention | null {
    if (this.panelDepth === 0) return null;
    if (this.hud.blocking) return 'link';
    if (this.dialog.visible) return this.dialog.ctl.mode === 'choice' ? 'vote' : 'talk';
    if (this.cutscene.active) return 'scene';
    if (this.boons.visible) return 'boon';
    if (this.eventRoom.visible) return 'event';
    return this.results.visible ? 'results' : null;
  }

  /**
   * The partner talks to somebody or a scene starts while this player is in a panel. The panel stays (it may be in
   * the middle of something), a banner above it leads to what is going on underneath.
   */
  private setAttention(a: Attention | null): void {
    this.attention = a;
    if (a === null) {
      this.ui.dismissToast(ATTENTION_TOAST);
      return;
    }
    const [text, label] = ATTENTION[a];
    this.ui.toast(text, a === 'link' ? 'bad' : 'info', { key: ATTENTION_TOAST, sticky: true, keep: true, action: { label, run: () => this.ui.closeAllPanels() } });
    this.input.haptic(24);
  }

  /** Everything that only changes with RunState.rev. */
  private slow(client: GameClient, run: RunState): void {
    const local = client.localPlayer;
    const coop = client.role !== 'solo';
    const room = run.expedition ? run.expedition.roomIndex : -1;
    if (run.scene !== this.scene || room !== this.room) {
      if (run.scene !== 'hub') this.dropHubToasts();
      // another place: the rest of a detached cutscene has nothing left to show
      if (this.cutscene.ctl.detached) this.cutscene.ctl.finish();
      this.scene = run.scene;
      this.room = room;
    }
    this.cutscene.sync(run);
    this.dialog.sync(run, this.cutscene.dialogOf(run));
    this.boons.sync(run, local, client.hud, coop);
    this.eventRoom.sync(run);
    // the last steps of a closing cutscene and the last pose of the heroes come before the summary, which covers all
    if (this.results.visible || (!this.cutscene.active && (!runEnded(run) || this.endedT >= POSE_SECONDS))) this.results.sync(run, local, coop);
    // a failed run is over: no countdown and no hint on how to get up beside the last pose
    const cinematic = this.overlayOpen() || run.phase === 'failed';
    if (cinematic !== this.cinematic) {
      this.cinematic = cinematic;
      this.hud.setCinematic(cinematic);
    }
    const shop = run.shop !== null && !this.overlayOpen();
    if (this.shopBtn.hidden === shop) this.shopBtn.hidden = !shop;
  }

  update(dt: number, client: GameClient, frame: FrameView | null = null): void {
    if (!this.mounted) return;
    if (client !== this.client) this.bind(client);
    this.frame = frame;
    const run = client.run;
    const hud = client.hud;
    const cutRev = this.cutscene.ctl.rev;
    if (!runEnded(run)) this.endedT = 0;
    else if (this.endedT < POSE_SECONDS) {
      this.endedT += dt;
      if (this.endedT >= POSE_SECONDS) this.rev = -1; // now the summary may come up
    }
    if (run.rev !== this.rev || run !== this.runRef || hud.rev !== this.boonRev || cutRev !== this.cutRev) {
      this.rev = run.rev;
      this.runRef = run;
      this.boonRev = hud.rev;
      this.slow(client, run);
      this.cutRev = this.cutscene.ctl.rev;
    }

    // left-handed layout: the HUD corners swap sides with the controls
    const left = this.ctx.profile.profile.settings.controls.leftHanded;
    if (left !== this.left) {
      this.left = left;
      this.stage.classList.toggle('is-left', left);
    }

    const phase = run.phase;
    const blocked = this.panelDepth > 0 || run.paused || this.hud.blocking || this.overlayOpen() || phase === 'dialog' || phase === 'cutscene' || phase === 'event' || phase === 'results' || phase === 'failed';
    if (blocked === this.inputOn) {
      this.inputOn = !blocked;
      this.input.setEnabled(!blocked);
    }
    this.input.sample(this.pi);
    client.setInput(this.pi);

    if (hud.hp < this.lastHp - 0.5) this.pressureT = PRESSURE_SECONDS;
    else if (this.pressureT > 0) this.pressureT -= dt;
    this.lastHp = hud.hp;
    const pressure = this.pressureT > 0 || run.boss !== null;
    const actions = this.hud.actions;
    actions.labelsOn = !blocked && !pressure && this.hints.machine.current === null && this.hints.machine.isSeen('move') && this.ctx.profile.profile.settings.gameplay.hintsOff !== true;

    this.hud.update(dt, client, frame);
    const attention = this.hidden();
    if (attention !== this.attention) this.setAttention(attention);
    this.voteAge = run.dialog !== null && run.dialog.choosing && this.together() ? this.voteAge + dt : 0;
    this.dialog.ctl.voteAge = this.voteAge;
    this.dialog.update(dt);
    this.cutscene.update(dt);

    const s = this.situation;
    s.run = run;
    s.hud = hud;
    const partner = client.partnerHud;
    s.partnerDowned = partner !== null && partner.downedT >= 0;
    s.blocked = blocked;
    s.pressure = pressure;
    s.busy = actions.labelling;
    this.hints.update(dt, s);
  }

  handleEvent(e: SimEvent): void {
    const client = this.client;
    if (!this.mounted || !client) return;
    this.hud.handleEvent(e, client);
    switch (e.t) {
      case 'cutscene':
        // story cutscenes come with RunState.cutscene (on a client the event may be a moment earlier: wait for
        // it). A boss phase only sends the event – its scene plays beside the fight.
        if (client.run.cutscene === e.id) this.cutscene.sync(client.run);
        else if (client.run.boss !== null && client.run.phase === 'combat' && this.cutscene.ctl.mode === 'idle') this.cutscene.ctl.start(e.id, true);
        break;
      case 'interact':
        if (e.player === client.localPlayer && SHOP_KINDS.has(e.kind)) this.openShop();
        break;
      default:
        break;
    }
  }

  private openShop(): void {
    if (this.client?.run.shop) openWorldPanel(this.ui, 'shop');
  }

  private openPause(): void {
    if (this.ui.topPanel !== null || this.hud.blocking) return;
    if (hasPanel('pause')) this.ui.openPanel('pause');
  }

  /** Sessions without a signaling service: the players show each other two codes again. */
  private rejoinByCode(): void {
    const client = this.client;
    const session = client?.session ?? null;
    const handshake = handshakeOf(session);
    if (!client || !session || !handshake || client.role === 'solo' || this.codeView) return;
    this.hud.reconnect.extend(CODE_EXCHANGE_SECONDS);
    this.codeView = new ReconnectQr(this.ctx, session, handshake, client.role, () => (this.codeView = null));
    this.stage.append(this.codeView.el);
  }

  private leave(): void {
    if (this.client) this.client.leave('menu');
    else this.ctx.navigate('main');
  }

  /** Keyboard shortcuts for the overlays (the gameplay keys are handled by the input system). */
  private onKey(e: KeyboardEvent): void {
    if (this.panelDepth > 0 || this.hud.blocking || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const confirm = e.code === 'Space' || e.code === 'Enter';
    const digit = e.code.startsWith('Digit') ? Number(e.code.slice(5)) - 1 : -1;
    if (this.dialog.visible) {
      if (this.dialog.ctl.mode === 'choice' && digit >= 0) this.dialog.ctl.choose(digit);
      else if (confirm) this.dialog.ctl.tap();
      else return;
      e.preventDefault();
    } else if (this.cutscene.playing && confirm) {
      this.cutscene.ctl.tap();
      e.preventDefault();
    }
  }

  /** Android back / Escape: the pause menu. */
  override onBack(): boolean {
    this.openPause();
    return true;
  }
}
