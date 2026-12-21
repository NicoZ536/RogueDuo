/**
 * Shared fixtures for the codex panel tests (library, trophy hall, training hall): the REAL content registry, a
 * real ProfileStore on the memory backend seeded through meta functions (the same deterministic seed the visual
 * harness uses) and a minimal AppContext + GameClient that record toasts, confirms and session calls.
 */
import '@/data';
import type { AppContext, GameClient } from '@/app/api';
import { applyHubLevel, createProfile } from '@/meta';
import type { Profile } from '@/save/schema';
import { MemoryBackend, createProfileStore } from '@/save';
import type { HubBuildingId } from '@/shared/ids';
import type { PlayerCommand, PlayerHud, RunState } from '@/sim/api';
import { Emitter } from '@/shared/emitter';
import type { GameClientEvents } from '@/app/api';
import { createMockAudio } from '@/ui/harness/mockContext';
import { createMockNet } from '@/ui/harness/mockNet';
import { createMockRenderer } from '@/ui/harness/mockRenderer';
import { seedCodexProfile, type CodexSeed } from '@/ui/harness/panels/codexSeed';

// Region packages the content manifest does not import yet (the lead wires them in later); the harness loads
// them the same way. Already imported packages are no-ops.
import.meta.glob(['/src/data/content/enemies/*/index.ts', '/src/data/content/world/*/index.ts'], { eager: true });

export type ConfirmOptions = Parameters<AppContext['confirm']>[0];

/** A plain profile (not in a store) seeded like the harness. */
export async function seededProfile(kind: CodexSeed): Promise<Profile> {
  const store = await createProfileStore({ backend: new MemoryBackend(), lifecycle: false, requestPersistence: false, debounceMs: 10, defaultName: 'Lyra' });
  seedCodexProfile(store, kind);
  return store.profile;
}

export function freshProfile(): Profile {
  return createProfile('Lyra', { id: 'p-test', campaignId: 'c-test', now: 1000 });
}

export function setHub(p: Profile, id: HubBuildingId, level: number): void {
  applyHubLevel(p, id, level);
}

export interface TestGame extends GameClient {
  calls: string[];
  commands: PlayerCommand[];
  runState: RunState;
  emitRun(): void;
}

export function makeRun(scene: RunState['scene']): RunState {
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
    enemiesLeft: 2,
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
    training: scene === 'training' ? { dps: 412, total: 8240, time: 20, ai: true, god: false } : null,
  };
}

/** GameClient stand-in: records every call; requestScene switches the scene unless `stuck` is set. */
export function makeGame(scene: RunState['scene'], o: { stuck?: boolean } = {}): TestGame {
  const events = new Emitter<GameClientEvents>();
  const game: TestGame = {
    calls: [],
    commands: [],
    runState: makeRun(scene),
    emitRun: () => events.emit('run', game.runState),
    role: 'solo',
    localPlayer: 0,
    get run() {
      return game.runState;
    },
    hud: {} as PlayerHud,
    partnerHud: null,
    layout: null,
    session: null,
    on: (event, fn) => events.on(event, fn),
    update: () => ({}) as ReturnType<GameClient['update']>,
    setInput: () => undefined,
    command: (cmd) => {
      game.commands.push(cmd);
      game.calls.push(`command:${cmd.c}`);
    },
    requestExpedition: () => undefined,
    updateLoadout: (l) => void game.calls.push(`updateLoadout:${l.classId}`),
    reportProgress: (ev) => void game.calls.push(`reportProgress:${ev.p}`),
    reportHubUpgrade: (b, level) => void game.calls.push(`reportHubUpgrade:${b}:${level}`),
    setPaused: () => undefined,
    leave: () => undefined,
    proposal: null,
    cancelProposal: () => undefined,
    requestScene: (s) => {
      game.calls.push(`requestScene:${s}`);
      if (o.stuck) return;
      game.runState = makeRun(s);
      game.emitRun();
    },
  } as TestGame;
  return game;
}

export interface TestCtx extends AppContext {
  toasts: { text: string; style?: string }[];
  confirms: ConfirmOptions[];
  confirmAnswer: boolean;
  game: TestGame | null;
}

export async function makeCtx(o: { seed?: CodexSeed; scene?: RunState['scene'] | null; stuck?: boolean } = {}): Promise<TestCtx> {
  const store = await createProfileStore({ backend: new MemoryBackend(), lifecycle: false, requestPersistence: false, debounceMs: 10, defaultName: 'Lyra' });
  seedCodexProfile(store, o.seed ?? 'rich');
  const ctx = {
    profile: store,
    audio: createMockAudio(),
    net: createMockNet(),
    renderer: createMockRenderer(),
    game: o.scene === null ? null : makeGame(o.scene ?? 'hub', { stuck: o.stuck }),
    toasts: [] as { text: string; style?: string }[],
    confirms: [] as ConfirmOptions[],
    confirmAnswer: true,
    navigate: () => undefined,
    toast(text: string, style?: string) {
      ctx.toasts.push({ text, style });
    },
    async confirm(opts: ConfirmOptions) {
      ctx.confirms.push(opts);
      return ctx.confirmAnswer;
    },
    startSolo: async () => undefined,
    startHost: async () => undefined,
    startClient: async () => undefined,
    runBenchmark: async () => ({ score: 0, preset: 'medium' }),
    lobby: null,
    version: 'test',
  } as unknown as TestCtx;
  return ctx;
}
