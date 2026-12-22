/**
 * Application bootstrap: creates the services (profile, audio, net, renderer, UI), the AppContext every screen
 * uses, the frame loop, and the session lifecycle (solo / host / client).
 */
import '../data'; // registers all content
import { DB, contentFingerprint } from '../data/registry';
import { randomId } from '../shared/rng';
import type { ClassId } from '../shared/ids';
import { EntKind, type RoomLayout, type SimEvent } from '../sim/api';
import { createGameRenderer, QUALITY_PRESETS, cloneQuality } from '../render';
import type { FrameView, GameRenderer, QualitySettings } from '../render/api';
import { createAudioBus, createAudioDirector, type AudioDirector } from '../audio';
import { createNetFactory, loadNetConfig, offlineGuestWindowMs, type NetFactoryEx } from '../net';
import type { NetConfig, NetSession } from '../net/api';
import { createProfileStore } from '../save';
import type { Settings } from '../save/schema';
import { refreshQuests, setActiveClass } from '../meta';
import { attachJoinAssist, type JoinAssist } from '../ui/screens/lobby/joinAssist';
import { handshakeOf } from '../ui/screens/lobby/common';
import { forgetRejoin, touchRejoin } from '../ui/screens/rejoin';
import { setAppReload, updateInstalled } from '../ui/screens/reload';
import { ReconnectQr } from '../ui/game/reconnectQr';
import { BenchmarkNotice, benchmarkNotice, openBenchScreen } from './benchScreen';
import { AppearanceSync } from './session/appearance';
import { setCutsceneReplayHook } from '../ui/panels/codex';
import { replayCutscene } from '../ui/game/replay';
import { createUi, getLobbySession, hasPanel, openWorldPanel, setClassSelector, type UiRoot } from '../ui';
import { installGameUi, type GameUi } from '../ui/game';
import { initPwa } from '../pwa';
import { createDynamicQuality, createPerfMonitor, presetFromReport, runBenchmark, type DynamicQuality, type PerfMonitor } from '../perf';
import type { AppContext, GameClient, ProfileStore, ScreenId } from './api';
import { GameLoop } from './loop';
import { HostGame } from './session/hostGame';
import { ClientGame } from './session/clientGame';
import { watchMainQuests } from './session/turnIn';
import { claimQuestReward } from '../ui/panels/expedition/quests/actions';

// Optional packages: bundled when present (panels register themselves on import).
const panelModules = import.meta.glob('../ui/panels/*/index.ts', { eager: true }) as Record<string, Record<string, unknown>>;

type SessionGame = (HostGame | ClientGame) & GameClient;

/** Hub building interactable id → panel id. */
const HUB_PANELS: Record<string, string> = {
  hub_smith: 'smith',
  hub_alchemist: 'alchemist',
  hub_artifact: 'artifact',
  hub_library: 'library',
  hub_training: 'training',
  hub_portal: 'portal',
  hub_trophy: 'trophy',
  training_console: 'training',
};

function qualityFor(settings: Settings): QualitySettings {
  const g = settings.graphics;
  const preset = g.preset === 'auto' ? (g.autoPreset ?? 'medium') : g.preset;
  return cloneQuality(QUALITY_PRESETS[preset]);
}

class App {
  ui!: UiRoot;
  gameUi!: GameUi;
  loop!: GameLoop;
  director!: AudioDirector;
  game: SessionGame | null = null;
  ctx!: AppContext;
  private netConfig!: NetConfig;
  private lastFrame: FrameView | null = null;
  private sessionUnsubs: (() => void)[] = [];
  private readonly monitor: PerfMonitor;
  private readonly quality: DynamicQuality;
  private lastGraphicsJson = '';
  private benchmarking = false;
  /** Seconds until the hub is checked for a portal object (-1 = no check pending). */
  private portalCheck = -1;

  constructor(
    readonly profile: ProfileStore,
    readonly renderer: GameRenderer,
    readonly audio: ReturnType<typeof createAudioBus>,
    readonly net: NetFactoryEx,
    readonly canvasPark: HTMLElement,
  ) {
    this.monitor = createPerfMonitor(renderer);
    this.quality = createDynamicQuality(renderer, this.monitor, { targetFps: 0, preset: qualityFor(profile.profile.settings) });
  }

  // ── session lifecycle ──────────────────────────────────────────────────────

  private ensureCharacter(classId: ClassId): void {
    this.profile.update('character', (p) => {
      setActiveClass(p, classId);
    });
  }

  async startSolo(classId: ClassId): Promise<void> {
    this.endSession('restart');
    this.ensureCharacter(classId);
    const game = new HostGame({ profile: this.profile, classId, session: null, sessionId: randomId(), seed: (Math.random() * 0xffffffff) >>> 0, roomGate: true });
    this.attach(game);
  }

  async startHost(session: NetSession, classId: ClassId): Promise<void> {
    this.endSession('restart');
    this.ensureCharacter(classId);
    const game = new HostGame({ profile: this.profile, classId, session, sessionId: randomId(), seed: (Math.random() * 0xffffffff) >>> 0, roomGate: true });
    this.attach(game);
  }

  async startClient(session: NetSession, classId: ClassId): Promise<void> {
    this.endSession('restart');
    this.ensureCharacter(classId);
    const game = new ClientGame({ profile: this.profile, classId, session, sessionId: randomId() });
    this.attach(game);
  }

  private attach(game: SessionGame): void {
    this.game = game;
    const { renderer, director, ui } = this;
    const looks = new AppearanceSync(renderer);
    director.setLocalPlayer(game.localPlayer);
    this.sessionUnsubs.push(
      game.on('event', (e) => this.onSimEvent(e, game)),
      game.on('layout', (layout) => this.onLayout(layout)),
      game.on('run', (run) => {
        director.handleRun(run);
        looks.sync(run);
      }),
      game.on('notice', (n) => {
        // in the refuge the message leads to the place where the player can act on it
        const panel = game.run.scene !== 'hub' ? '' : n.kind === 'quest' ? 'quests' : n.kind === 'levelup' ? 'skilltree' : '';
        ui.toast(n.text, n.kind === 'info' ? 'info' : 'good', panel && hasPanel(panel) ? { action: { label: 'Öffnen', run: () => void ui.openPanel(panel) } } : undefined);
      }),
      watchMainQuests(this.ctx, game, claimQuestReward),
      game.on('closed', (c) => this.onClosed(game, c.reason)),
    );
    if (game.layout) this.onLayout(game.layout);
    director.handleRun(game.run);
    looks.sync(game.run);
    // optional: proposal toasts from the expedition panel package
    for (const mod of Object.values(panelModules)) {
      const watch = mod['watchExpeditionProposals'];
      if (typeof watch === 'function') this.sessionUnsubs.push((watch as (g: GameClient, u: UiRoot) => () => void)(game, ui));
    }
    renderer.setActive(true);
    this.monitor.reset();
    this.loop.notifySession(game);
    // offline the guest waits longer than the host: only a new code exchange can bring it back
    const offlineGuest = game.role === 'client' && handshakeOf(game.session) !== null;
    ui.show('game', { reconnectWindow: (offlineGuest ? offlineGuestWindowMs(this.netConfig) : this.netConfig.reconnectWindowMs) / 1000 });
    if (game.session) this.attachRejoin(game, game.session);
  }

  /** The way back into the running session for a partner who had to restart the app. */
  private attachRejoin(game: SessionGame, session: NetSession): void {
    const { ui } = this;
    if (session.role === 'client') {
      // this device may be the one that gets restarted: keep the ticket for the main menu
      this.sessionUnsubs.push(session.on('state', (s) => s.link === 'connected' && touchRejoin(s.ticket)));
      return;
    }
    // host: confirm typed codes inside the game; show the code over the reconnect overlay and the pause menu
    const handshake = handshakeOf(session);
    let codes: ReconnectQr | null = null;
    const assist: JoinAssist = attachJoinAssist(ui, session, {
      // over a running fight the button would sit on the controls; offline the overlay has its own button
      offer: (s) => codes === null && (ui.topPanel === 'pause' || (!handshake && s.link === 'reconnecting' && game.run.paused)),
      // a host who went on alone is fighting although the link still tries to come back
      waiting: () => game.run.paused,
      exchange: handshake
        ? () => {
            codes = new ReconnectQr(this.ctx, session, handshake, 'host', () => {
              codes = null;
              assist.refresh();
            });
            codes.el.style.zIndex = 'var(--rd-z-modal)'; // above the pause menu, below the messages about the exchange
            ui.root.appendChild(codes.el);
          }
        : undefined,
    });
    this.sessionUnsubs.push(
      ui.on('panel', () => assist.refresh()),
      game.on('run', () => assist.refresh()),
      () => codes?.close(),
      () => assist.dispose(),
    );
  }

  private onLayout(layout: RoomLayout): void {
    // steps that would rebuild the environment are only applied here, right before the new room is built
    this.quality.roomChanged();
    const game = this.game;
    void this.renderer
      .setLayout(layout)
      .catch((err) => console.error('[app] setLayout failed', err))
      .then(() => {
        // a superseded build resolves as well: only the room that is on screen counts
        if (this.game === game && game?.layout === layout) game.roomShown?.();
      });
    this.portalCheck = layout.scene === 'hub' ? 1.5 : -1;
  }

  /**
   * Safety net: if the hub has no portal object to walk to (reduced hub layouts), offer the portal panel
   * directly so an expedition can always be started.
   */
  private checkHubPortal(frame: FrameView): void {
    if (!hasPanel('portal')) return;
    for (let i = 0; i < frame.count; i++) {
      const v = frame.ents[i]!;
      if (v.kind === EntKind.Interactable && DB.interactables.byIndex(v.def)?.id === 'hub_portal') return;
    }
    this.ui.toast('Das Expeditionsportal ist bereit.', 'info', {
      duration: 15000,
      key: 'portal-ready',
      action: { label: 'Öffnen', run: () => void this.ui.openPanel('portal') },
    });
  }

  private onSimEvent(e: SimEvent, game: SessionGame): void {
    this.renderer.handleEvent(e);
    this.loop.dispatchEvent(e, game);
    if (e.t === 'interact' && e.player === game.localPlayer) this.openPanelFor(e.ent);
  }

  /** Interacting with a hub building opens its panel. */
  private openPanelFor(ent: number): void {
    const frame = this.lastFrame;
    if (!frame) return;
    for (let i = 0; i < frame.count; i++) {
      const v = frame.ents[i]!;
      if (v.id !== ent) continue;
      const def = DB.interactables.byIndex(v.def);
      const panel = def ? HUB_PANELS[def.id] : undefined;
      if (panel && hasPanel(panel)) openWorldPanel(this.ui, panel);
      return;
    }
  }

  private onClosed(game: SessionGame, reason: string): void {
    if (this.game !== game) return;
    // left on purpose (by either side): there is nothing to return to
    if (game.role === 'client' && (reason === 'menu' || reason === 'left' || reason === 'bye')) forgetRejoin();
    this.detach();
    this.ui.closeAllPanels();
    this.ui.show('main');
    if (reason !== 'left' && reason !== 'restart') this.ui.toast('Die Sitzung wurde beendet.', 'info');
  }

  private detach(): void {
    for (const u of this.sessionUnsubs) u();
    this.sessionUnsubs.length = 0;
    this.game = null;
    this.lastFrame = null;
    this.director.setScene('main_menu');
    this.loop.notifySession(null);
  }

  endSession(reason: string): void {
    const game = this.game;
    if (!game) return;
    this.detach();
    game.leave(reason);
  }

  // ── frame hooks ────────────────────────────────────────────────────────────

  onFrame(dt: number, frame: FrameView, game: GameClient): void {
    this.lastFrame = frame;
    this.gameUi.update(dt, game, frame);
    if (this.portalCheck >= 0) {
      this.portalCheck -= dt;
      if (this.portalCheck < 0) this.checkHubPortal(frame);
    }
    let lx = 0;
    let ly = 0;
    const local = frame.localEnt;
    if (local) {
      for (let i = 0; i < frame.count; i++) {
        const v = frame.ents[i]!;
        if (v.id === local) {
          lx = v.x;
          ly = v.y;
          break;
        }
      }
    }
    this.director.update(dt, lx, ly);
  }

  onIdle(dt: number): void {
    // menus do not render the scene: only frames of a running session may steer the quality
    if (!this.game) return;
    this.monitor.sample(dt);
    this.quality.update(dt);
  }

  // ── settings ───────────────────────────────────────────────────────────────

  applySettings(force = false): void {
    const s = this.profile.profile.settings;
    const g = s.graphics;
    const { renderer } = this;
    this.audio.setVolumes(s.audio);
    const json = JSON.stringify(g);
    if (!force && json === this.lastGraphicsJson) return;
    this.lastGraphicsJson = json;
    // all quality changes go through the controller, otherwise it and the settings would overwrite each other
    this.quality.setPreset(qualityFor(s), g.dynamicResolution ? 'always' : 'never');
    this.quality.setTargetFps(g.fpsCap);
    this.quality.setEnabled(g.dynamicResolution || g.preset === 'auto');
    this.monitor.setTargetFps(g.fpsCap > 0 ? g.fpsCap : 60);
    renderer.setOptions({ damageNumbers: g.damageNumbers, screenShake: g.screenShake, reducedEffects: g.reducedEffects, showHealthBars: true });
    renderer.camera.setZoom(g.cameraZoom);
    this.loop.setFpsCap(g.fpsCap);
    this.monitor.setOverlay(g.showPerfOverlay ? 'detail' : g.showFps ? 'fps' : 'off');
  }

  async runBenchmark(): Promise<{ score: number; preset: string }> {
    if (this.game) throw new BenchmarkNotice('Der Leistungstest geht nur im Hauptmenü, nicht während einer Sitzung.');
    if (this.benchmarking) throw new BenchmarkNotice('Der Leistungstest läuft bereits.');
    this.benchmarking = true;
    this.loop.stop();
    this.quality.setEnabled(false);
    const abort = new AbortController();
    const screen = openBenchScreen(this.canvasPark, () => abort.abort());
    try {
      const report = await runBenchmark(this.renderer, { signal: abort.signal, onProgress: (fraction, label) => screen.progress(fraction, label) });
      const preset = presetFromReport(report);
      if (!preset) throw benchmarkNotice(report.invalidReason);
      this.profile.updateSettings((s) => {
        s.graphics.autoPreset = preset;
        s.graphics.benchmarkScore = report.score;
      });
      return { score: report.score, preset };
    } catch (err) {
      if (abort.signal.aborted) throw new BenchmarkNotice('Leistungstest abgebrochen.');
      throw err;
    } finally {
      screen.close();
      this.benchmarking = false;
      this.applySettings(true);
      this.loop.start();
    }
  }
}

export async function boot(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) throw new Error('#app missing');

  // the renderer's canvas is parked off-screen; the game screen adopts it while mounted
  const park = document.createElement('div');
  park.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100dvh;visibility:hidden;pointer-events:none;z-index:-1';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  park.appendChild(canvas);
  document.body.appendChild(park);

  const profile = await createProfileStore();
  profile.update('campaign', (p) => {
    refreshQuests(p);
  });

  const settings = profile.profile.settings;
  const renderer = createGameRenderer(canvas, { quality: qualityFor(settings) });
  const audio = createAudioBus();
  void audio.init(new URL('./audio/', document.baseURI).href);

  let netConfig = await loadNetConfig({ user: settings.gameplay.network });
  const net = createNetFactory(() => netConfig, { build: __BUILD_ID__, content: contentFingerprint(), baseUrl: new URL('./', document.baseURI).href });

  const app = new App(profile, renderer, audio, net, park);
  (app as unknown as { netConfig: NetConfig }).netConfig = netConfig;
  app.director = createAudioDirector(audio);

  const ctx: AppContext = {
    profile,
    audio,
    net,
    renderer,
    get game() {
      return app.game;
    },
    set game(_g: GameClient | null) {
      /* owned by the app */
    },
    navigate: (screen: ScreenId, params?: Record<string, unknown>) => app.ui.show(screen, params),
    startSolo: (classId) => app.startSolo(classId),
    startHost: (session, classId) => app.startHost(session, classId),
    startClient: (session, classId) => app.startClient(session, classId),
    toast: (text, style) => app.ui.toast(text, style),
    confirm: (opts) => app.ui.confirm(opts),
    runBenchmark: () => app.runBenchmark(),
    get lobby() {
      return getLobbySession()?.state ?? null;
    },
    version: `${__APP_VERSION__} (${__BUILD_ID__})`,
  };

  app.ctx = ctx;
  setClassSelector((p, def) => {
    setActiveClass(p, def.id);
  });

  app.ui = createUi(ctx, root);
  setCutsceneReplayHook(replayCutscene);
  app.gameUi = installGameUi(app.ui);
  app.loop = new GameLoop({ renderer, getGame: () => app.game });
  app.loop.add({
    frame: (dt, frame, game) => app.onFrame(dt, frame, game),
    idle: (dt) => app.onIdle(dt),
  });
  app.loop.add({ event: (e) => app.director.handleEvent(e) });
  app.loop.add({ event: (e) => app.gameUi.handleEvent(e) });

  // settings react immediately
  app.applySettings(true);
  profile.on('change', (c) => {
    if (c.what !== 'settings' && c.what !== 'all') return;
    app.applySettings();
    void loadNetConfig({ user: profile.profile.settings.gameplay.network }).then((cfg) => {
      netConfig = cfg;
      (app as unknown as { netConfig: NetConfig }).netConfig = cfg;
    });
  });
  profile.on('error', (e) => app.ui.toast(e.message, 'bad'));

  // viewport
  // Measure the canvas box itself: on iOS innerWidth/innerHeight lag behind after a rotation and ignore the
  // browser chrome, which stretched the picture. Late re-checks catch viewports that settle after the event.
  const resize = (): void => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.resize(w, h, window.devicePixelRatio || 1);
  };
  const resizeSettled = (): void => {
    resize();
    setTimeout(resize, 120);
    setTimeout(resize, 500);
  };
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resizeSettled);
  window.addEventListener('orientationchange', resizeSettled);
  window.visualViewport?.addEventListener('resize', resizeSettled);
  resize();

  // background handling: pause the loop, tell the session, save
  document.addEventListener('visibilitychange', () => {
    const hidden = document.visibilityState !== 'visible';
    app.loop.setVisible(!hidden);
    app.game?.setBackground(hidden);
    renderer.setActive(!hidden && app.game !== null);
    if (hidden) {
      audio.suspend();
      void profile.flush();
    } else {
      audio.resume();
    }
  });
  window.addEventListener('pagehide', () => {
    void profile.flush();
  });

  const pwa = initPwa(app.ui, { beforeReload: () => profile.flush() });
  // "App neu laden" after a version mismatch: look for the new version first, otherwise the old one starts again
  setAppReload(async () => {
    app.ui.toast('Neue Version wird geladen …', 'info', { key: 'pwa-update' });
    await Promise.race([pwa.checkForUpdate(), new Promise((r) => setTimeout(r, 3000))]);
    await updateInstalled();
    await pwa.applyUpdate();
  });
  app.director.setScene('main_menu');
  app.loop.start();
  app.ui.show('title');
  // heroes, models of the hub and shaders are prepared in small steps while the title is on screen: the first room
  // change then only has to build the room itself
  setTimeout(() => {
    if (!app.game) void renderer.preload('hub').catch((err) => console.warn('[app] preload failed', err));
  }, 600);

  // handle for automated end-to-end checks and debugging in the console
  (window as unknown as { __rde: unknown }).__rde = { app, ctx, panels: Object.keys(panelModules) };
}
