/**
 * HARNESS ONLY — a small solo GameClient for the codex panels. It runs the REAL simulation (hub / training
 * scene) so the training panel shows real RunState.training numbers; a scripted input walks the character to
 * the dummies and attacks. When the sim cannot be created (content of another area is broken) it falls back
 * to a static RunState without any damage numbers.
 */
import type { GameClient, GameClientEvents, ProfileStore } from '@/app/api';
import { createLootService, toCampaignView } from '@/meta';
import type { FrameView } from '@/render/api';
import type { ClassId } from '@/shared/ids';
import { Emitter } from '@/shared/emitter';
import { Btn, type GameSim, type PlayerCommand, type PlayerHud, type RunState } from '@/sim/api';

export interface HarnessGame extends GameClient {
  /** Calls recorded for assertions: 'command:training:spawn:dummy', 'reportHubUpgrade:library:4' … */
  calls: string[];
  /** 'sim' = real simulation, 'static' = fallback. */
  kind: 'sim' | 'static';
  dispose(): void;
}

export interface HarnessGameOptions {
  scene: 'hub' | 'training' | 'expedition';
  /** Walk to the dummies and attack (training scene only). */
  autoAttack?: boolean;
  /** Use the real simulation (default true). */
  sim?: boolean;
  /** Ignore requestScene (a host that does not answer) — to review the failure message. */
  refuseScene?: boolean;
}

function staticRun(scene: RunState['scene']): RunState {
  return {
    rev: 1,
    scene,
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
    training: scene === 'training' ? { dps: 0, total: 0, time: 0, ai: true, god: false } : null,
  };
}

export async function createHarnessGame(store: ProfileStore, classId: ClassId, opts: HarnessGameOptions): Promise<HarnessGame> {
  const events = new Emitter<GameClientEvents>();
  const calls: string[] = [];
  let sim: GameSim | null = null;
  // an expedition scene is only needed as "somewhere else": the static state is enough for that
  if (opts.sim !== false && opts.scene !== 'expedition') {
    try {
      const { createGameSim } = await import('@/sim');
      sim = createGameSim({ seed: 20261215, players: [store.buildLoadout(classId)], campaign: toCampaignView(store.profile.campaign), loot: createLootService() });
      if (opts.scene === 'training') sim.enterTraining();
    } catch (err) {
      console.warn('[harness] real simulation unavailable, using a static run state', err);
      sim = null;
    }
  }
  const fallback = staticRun(opts.scene === 'expedition' ? 'aschelande' : opts.scene);
  const run = (): RunState => (sim ? sim.run : fallback);
  let lastRev = run().rev;
  let seq = 0;
  let elapsed = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  const emitRun = (): void => {
    if (run().rev === lastRev) return;
    lastRev = run().rev;
    events.emit('run', run());
  };

  if (sim) {
    const s = sim;
    const drained: Parameters<GameSim['drainEvents']>[0] = [];
    timer = setInterval(() => {
      for (let i = 0; i < 3; i++) {
        elapsed += 1 / 60;
        const training = s.run.scene === 'training';
        // scripted player: walk up to the dummies for a moment, then keep attacking
        const walking = training && opts.autoAttack && elapsed < 1.1;
        const attacking = training && opts.autoAttack && !walking;
        s.setInput(0, { seq: ++seq, mx: 0, my: walking ? -1 : 0, buttons: attacking ? Btn.Attack | (Math.floor(elapsed) % 4 === 0 ? Btn.Skill1 : 0) : 0, ax: 0, ay: 0 });
        s.step();
      }
      drained.length = 0;
      s.drainEvents(drained);
      emitRun();
    }, 50);
  }

  const command = (cmd: PlayerCommand): void => {
    calls.push(`command:${cmd.c}${cmd.c === 'training' ? `:${cmd.action}${cmd.arg ? `:${cmd.arg}` : ''}` : ''}`);
    if (sim) sim.command(0, cmd);
    else if (cmd.c === 'training' && fallback.training) {
      if (cmd.action === 'toggleAi') fallback.training.ai = !fallback.training.ai;
      if (cmd.action === 'godmode') fallback.training.god = !fallback.training.god;
      fallback.rev++;
    }
    emitRun();
  };

  const game: HarnessGame = {
    calls,
    kind: sim ? 'sim' : 'static',
    role: 'solo',
    localPlayer: 0,
    get run() {
      return run();
    },
    get hud() {
      return sim ? sim.hud(0) : ({} as PlayerHud);
    },
    partnerHud: null,
    get layout() {
      return sim ? sim.layout : null;
    },
    session: null,
    on: (event, fn) => events.on(event, fn),
    update: () => ({}) as FrameView,
    setInput: () => undefined,
    command,
    requestExpedition: (setup) => void calls.push(`requestExpedition:${setup.regionId}`),
    updateLoadout: (loadout) => {
      calls.push(`updateLoadout:${loadout.classId}`);
      sim?.setLoadout(0, loadout);
    },
    reportProgress: (ev) => void calls.push(`reportProgress:${ev.p}`),
    reportHubUpgrade: (building, level) => {
      calls.push(`reportHubUpgrade:${building}:${level}`);
      sim?.setCampaign(toCampaignView(store.profile.campaign));
    },
    setPaused: (on) => void calls.push(`setPaused:${on}`),
    leave: (reason) => {
      calls.push(`leave:${reason ?? ''}`);
      game.dispose();
      events.emit('closed', { reason: reason ?? '' });
    },
    proposal: null,
    cancelProposal: () => void calls.push('cancelProposal'),
    requestScene: (scene) => {
      calls.push(`requestScene:${scene}`);
      if (opts.refuseScene) return;
      elapsed = 0;
      if (sim) {
        if (scene === 'training') sim.enterTraining();
        else sim.enterHub();
      } else {
        fallback.scene = scene;
        fallback.training = scene === 'training' ? { dps: 0, total: 0, time: 0, ai: true, god: false } : null;
        fallback.rev++;
      }
      emitRun();
    },
    dispose: () => {
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
  return game;
}
