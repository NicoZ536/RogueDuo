/**
 * Shared fixtures for the inventory / character panel tests: the REAL content registry, a profile seeded through
 * meta functions (the same deterministic seed the visual harness uses) and a real ProfileStore on the memory
 * backend wrapped in a minimal AppContext that records toasts / confirms / loadout pushes.
 */
import '@/data';
import type { AppContext } from '@/app/api';
import { createProfile } from '@/meta';
import type { Profile } from '@/save/schema';
import { MemoryBackend, createProfileStore } from '@/save';
import { createMockGame, seedInventoryProfile, type MockGame, type MockScene, type SeedOptions } from '@/ui/harness/panels/inventorySeed';
import { createMockAudio } from '@/ui/harness/mockContext';
import { createMockNet } from '@/ui/harness/mockNet';
import { createMockRenderer } from '@/ui/harness/mockRenderer';

export type ConfirmOptions = Parameters<AppContext['confirm']>[0];

export function seededProfile(opts: SeedOptions = {}): Profile {
  const p = createProfile('Lyra', { id: 'p-test', campaignId: 'c-test', now: 1000 });
  seedInventoryProfile(p, opts);
  return p;
}

export interface TestCtx extends AppContext {
  toasts: { text: string; style?: string }[];
  confirms: ConfirmOptions[];
  /** Answer of the next confirm dialogs. */
  confirmAnswer: boolean;
  game: MockGame | null;
}

export async function makeCtx(o: { scene?: MockScene | null; seed?: SeedOptions | false } = {}): Promise<TestCtx> {
  const store = await createProfileStore({ backend: new MemoryBackend(), lifecycle: false, requestPersistence: false, debounceMs: 10, defaultName: 'Lyra' });
  if (o.seed !== false) store.update('all', (p) => void seedInventoryProfile(p, o.seed || {}));
  const ctx = {
    profile: store,
    audio: createMockAudio(),
    net: createMockNet(),
    renderer: createMockRenderer(),
    game: o.scene ? createMockGame(o.scene) : null,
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
