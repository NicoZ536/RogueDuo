/**
 * Fixtures for the crafting panel tests: the REAL content registry, a profile seeded through meta functions (the
 * same deterministic seed the visual harness uses) and a real ProfileStore on the memory backend, wrapped in a
 * minimal AppContext that records toasts / confirms and the GameClient calls of the panels.
 */
import '@/data';
import type { AppContext, GameClient } from '@/app/api';
import { createProfile } from '@/meta';
import type { Profile } from '@/save/schema';
import { MemoryBackend, createProfileStore } from '@/save';
import { createMockAudio } from '@/ui/harness/mockContext';
import { createMockNet } from '@/ui/harness/mockNet';
import { createMockRenderer } from '@/ui/harness/mockRenderer';
import { seedCraftingProfile, type SeedState } from '@/ui/harness/panels/crafting_seed';

export type ConfirmOptions = Parameters<AppContext['confirm']>[0];

export function seededProfile(state: SeedState = 'rich'): Profile {
  const p = createProfile('Lyra', { id: 'p-test', campaignId: 'c-test', now: 1000 });
  seedCraftingProfile(p, state);
  return p;
}

export interface GameCalls {
  loadouts: unknown[];
  progress: unknown[];
  hub: [string, number][];
}

export interface TestCtx extends AppContext {
  toasts: { text: string; style?: string }[];
  confirms: ConfirmOptions[];
  confirmAnswer: boolean;
  calls: GameCalls;
}

export async function makeCtx(state: SeedState = 'rich', withGame = true): Promise<TestCtx> {
  const store = await createProfileStore({ backend: new MemoryBackend(), lifecycle: false, requestPersistence: false, debounceMs: 10, defaultName: 'Lyra' });
  store.update('all', (p) => seedCraftingProfile(p, state));
  const calls: GameCalls = { loadouts: [], progress: [], hub: [] };
  const game = {
    role: 'solo',
    localPlayer: 0,
    on: () => () => undefined,
    updateLoadout: (l: unknown) => void calls.loadouts.push(l),
    reportProgress: (ev: unknown) => void calls.progress.push(ev),
    reportHubUpgrade: (b: string, l: number) => void calls.hub.push([b, l]),
    leave: () => undefined,
  } as unknown as GameClient;
  const ctx = {
    profile: store,
    audio: createMockAudio(),
    net: createMockNet(),
    renderer: createMockRenderer(),
    game: withGame ? game : null,
    toasts: [] as { text: string; style?: string }[],
    confirms: [] as ConfirmOptions[],
    confirmAnswer: true,
    calls,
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
