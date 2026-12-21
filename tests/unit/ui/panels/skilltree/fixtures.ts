/**
 * Shared fixtures for the skill-tree panel tests: the REAL content registry (plus the class folders that are not in
 * the content manifest yet), a profile seeded through meta functions (the same deterministic seed the visual
 * harness uses) and a real ProfileStore on the memory backend wrapped in a minimal AppContext that records
 * toasts / confirms / loadout pushes.
 */
import '@/data';
import type { AppContext } from '@/app/api';
import { MemoryBackend, createProfileStore } from '@/save';
import type { ClassId } from '@/shared/ids';
import { createMockGame, type MockGame, type MockScene } from '@/ui/harness/panels/inventorySeed';
import { createMockAudio } from '@/ui/harness/mockContext';
import { createMockNet } from '@/ui/harness/mockNet';
import { createMockRenderer } from '@/ui/harness/mockRenderer';
import { registerExtraClassContent } from '@/ui/harness/panels/skilltree_content';
import { seedSkilltreeProfile } from '@/ui/harness/panels/skilltree_seed';

export type ConfirmOptions = Parameters<AppContext['confirm']>[0];

export interface TestCtx extends AppContext {
  toasts: { text: string; style?: string }[];
  confirms: ConfirmOptions[];
  confirmAnswer: boolean;
  game: MockGame | null;
}

let extraLoaded: Promise<string[]> | null = null;
/** Registers the class folders that are not in the content manifest yet (once per test file). */
export function loadClasses(): Promise<string[]> {
  extraLoaded ??= registerExtraClassContent();
  return extraLoaded;
}

export async function makeCtx(o: { scene?: MockScene | null; role?: 'solo' | 'host' | 'client'; classId?: ClassId; seed?: 'rich' | 'light' | false } = {}): Promise<TestCtx> {
  await loadClasses();
  const store = await createProfileStore({ backend: new MemoryBackend(), lifecycle: false, requestPersistence: false, debounceMs: 10, defaultName: 'Lyra' });
  if (o.seed !== false) store.update('all', (p) => void seedSkilltreeProfile(p, { classId: o.classId ?? 'paladin', light: o.seed === 'light' }));
  const game = o.scene ? createMockGame(o.scene) : null;
  if (game && o.role) Object.assign(game, { role: o.role });
  const ctx = {
    profile: store,
    audio: createMockAudio(),
    net: createMockNet(),
    renderer: createMockRenderer(),
    game,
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
