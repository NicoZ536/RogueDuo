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
import { createInput, type InputSystem } from '@/input';
import type { FrameView } from '@/render/api';
import type { PlayerCommand, PlayerInput, RunState, SimEvent } from '@/sim/api';
import { button } from '../core/components';
import { h } from '../core/dom';
import { hasPanel } from '../core/registry';
import { Screen } from '../core/view';
import { Hud } from '../hud/hud';
import { findEntity } from '../hud/world';
import { CutsceneController, CutscenePlayer } from './cutscene';
import { DialogBox, DialogController } from './dialog';
import { HintMachine, Hints, type HintId, type HintSituation } from './hints';
import { BoonChoice, EventRoom, ResultsOverlay } from './overlays';

/** Interactable kinds that open the merchant panel when used. */
const SHOP_KINDS = new Set(['merchant', 'shop']);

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
  private unbind: (() => void) | null = null;
  private runRef: RunState | null = null;
  private rev = -1;
  private frame: FrameView | null = null;
  private readonly pi: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
  private readonly situation: HintSituation;
  private mounted = false;
  private panelDepth = 0;
  private inputOn = true;
  private cinematic = false;
  private boonRev = -1;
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
    this.hud = new Hud({
      ctx,
      input: this.input,
      onPause: () => this.openPause(),
      onOpenPanel: (id) => void this.ui.openPanel(id),
      onLeave: () => this.leave(),
      reconnectWindow: this.param<number>('reconnectWindow', 60),
    });

    const send = (cmd: PlayerCommand): void => this.client?.command(cmd);
    const profile = ctx.profile;
    this.dialog = new DialogBox(
      new DialogController({
        find: (id) => DB.dialogs.find(id),
        send,
        voice: (id, s) => ctx.audio.voice(id, s),
        stopVoice: () => ctx.audio.stopVoice(),
        textSpeed: () => profile.profile.settings.gameplay.textSpeed,
        autoAdvance: () => profile.profile.settings.gameplay.autoAdvanceDialog,
        flags: () => profile.profile.campaign.flags,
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
        music: (id) => ctx.audio.music(id),
        sfx: (id) => ctx.audio.play(id),
        voice: (id, s) => void ctx.audio.voice(id, s).catch(() => undefined),
        stopVoice: () => ctx.audio.stopVoice(),
        world: (e) => ctx.renderer.handleEvent(e),
      }),
    );
    this.boons = new BoonChoice(send);
    this.eventRoom = new EventRoom({ send, flags: () => profile.profile.campaign.flags, gold: () => profile.profile.gold });
    this.results = new ResultsOverlay(send, this.scope);
    this.hints = new Hints(
      new HintMachine({
        seen: () => profile.profile.settings.gameplay.hints,
        markSeen: (id: HintId) =>
          profile.updateSettings((s) => {
            if (s.gameplay.hints.indexOf(id) < 0) s.gameplay.hints.push(id);
          }),
      }),
      (id) => this.input.control(id),
      () => this.input.device === 'keyboard',
    );
    this.shopBtn = button({ label: 'Händler', icon: 'coins:gold', size: 'sm', onClick: () => this.openShop() });
    this.shopBtn.classList.add('rdg-shopbtn');
    this.shopBtn.hidden = true;

    this.stage.append(this.hud.worldEl, this.hud.el, h('div.rdg-overlays', this.shopBtn, this.hints.el, this.boons.el, this.eventRoom.el, this.dialog.el, this.cutscene.el, this.results.el));

    this.sub(
      this.input.onCommand((cmd) => {
        this.client?.command(cmd);
        this.hints.machine.command(cmd);
      }),
    );
    this.sub(
      this.input.onAction((a) => {
        if (a === 'pause') this.openPause();
        else if (this.panelDepth === 0 && hasPanel(a) && !this.overlayOpen()) this.ui.openPanel(a);
      }),
    );
    this.sub(this.ui.on('panel', (p) => (this.panelDepth = p.depth)));
    this.listen(window, 'resize', () => this.measure());
    this.listen(window, 'orientationchange' as keyof HTMLElementEventMap, () => this.measure());
    this.listen(window, 'keydown', (e) => this.onKey(e as KeyboardEvent));
    this.mounted = true;
    this.measure();
    if (ctx.game) this.bind(ctx.game);
  }

  override unmount(): void {
    this.mounted = false;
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

  /** Cache the viewport (the per-frame path never reads layout) and size the renderer. */
  private measure(): void {
    if (!this.mounted) return;
    const r = this.stage.getBoundingClientRect();
    const w = r.width || window.innerWidth;
    const hgt = r.height || window.innerHeight;
    this.hud.setViewport(w, hgt);
    this.ctx.renderer.resize(w, hgt, window.devicePixelRatio || 1);
  }

  private bind(client: GameClient): void {
    this.unbind?.();
    this.client = client;
    this.rev = -1;
    this.runRef = null;
    this.unbind = client.on('closed', () => this.ctx.navigate('main'));
  }

  private resolveTag(name: string): { x: number; y: number } | null {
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

  /** Everything that only changes with RunState.rev. */
  private slow(client: GameClient, run: RunState): void {
    const local = client.localPlayer;
    const coop = client.role !== 'solo';
    this.dialog.sync(run);
    this.cutscene.sync(run);
    this.boons.sync(run, local, client.hud, coop);
    this.eventRoom.sync(run);
    this.results.sync(run, local, coop);
    const cinematic = this.overlayOpen();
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
    if (run.rev !== this.rev || run !== this.runRef || hud.rev !== this.boonRev) {
      this.rev = run.rev;
      this.runRef = run;
      this.boonRev = hud.rev;
      this.slow(client, run);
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

    this.hud.update(dt, client, frame);
    this.dialog.update(dt);
    this.cutscene.update(dt);

    const s = this.situation;
    s.run = run;
    s.hud = hud;
    const partner = client.partnerHud;
    s.partnerDowned = partner !== null && partner.downedT >= 0;
    s.blocked = blocked;
    this.hints.update(dt, s);
  }

  handleEvent(e: SimEvent): void {
    const client = this.client;
    if (!this.mounted || !client) return;
    this.hud.handleEvent(e, client);
    switch (e.t) {
      case 'cutscene':
        // the event may arrive a moment before RunState carries the id
        this.cutscene.ctl.sync(e.id);
        break;
      case 'interact':
        if (e.player === client.localPlayer && SHOP_KINDS.has(e.kind)) this.openShop();
        break;
      default:
        break;
    }
  }

  private openShop(): void {
    if (this.client?.run.shop && this.ui.topPanel === null) this.ui.openPanel('shop');
  }

  private openPause(): void {
    if (this.ui.topPanel !== null || this.hud.blocking) return;
    if (hasPanel('pause')) this.ui.openPanel('pause');
  }

  private leave(): void {
    if (this.client) this.client.leave('menu');
    else this.ctx.navigate('main');
  }

  /** Keyboard shortcuts for the overlays (the gameplay keys are handled by the input system). */
  private onKey(e: KeyboardEvent): void {
    if (this.panelDepth > 0 || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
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
