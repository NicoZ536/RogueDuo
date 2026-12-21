/**
 * Shared fixtures for the expedition panel tests: the REAL content registry (plus the region / difficulty files
 * the content manifest does not register yet — see src/ui/harness/panels/expedition/content.ts), a profile seeded
 * through the meta functions (the same deterministic seed the visual harness uses), a real ProfileStore on the
 * memory backend and the scripted GameClient stand-in, wrapped in an AppContext that records toasts / confirms.
 */
import type { AppContext } from '@/app/api';
import { DB } from '@/data/registry';
import { createProfile } from '@/meta';
import type { Profile } from '@/save/schema';
import { MemoryBackend, createProfileStore } from '@/save';
import type { ClassId } from '@/shared/ids';
import { loadHarnessContent } from '@/ui/harness/panels/expedition/content';
import { createMockGame, type MockGame, type MockGameOptions } from '@/ui/harness/panels/expedition/mockGame';
import { seedProfile, type SeedVariant } from '@/ui/harness/panels/expedition/seed';
import { createMockAudio } from '@/ui/harness/mockContext';
import { createMockNet } from '@/ui/harness/mockNet';
import { createMockRenderer } from '@/ui/harness/mockRenderer';

export type ConfirmOptions = Parameters<AppContext['confirm']>[0];

export async function loadContent(): Promise<void> {
  await loadHarnessContent();
}

export async function seededProfile(variant: SeedVariant = 'rich'): Promise<Profile> {
  await loadContent();
  const p = createProfile('Lyra', { id: 'p-test', campaignId: 'c-test', now: 1000 });
  seedProfile(p, variant);
  return p;
}

export interface TestCtx extends AppContext {
  toasts: { text: string; style?: string }[];
  confirms: ConfirmOptions[];
  confirmAnswer: boolean;
  game: MockGame | null;
}

export interface CtxOptions {
  seed?: SeedVariant;
  /** No session (menus opened from the main menu). */
  noGame?: boolean;
  role?: MockGameOptions['role'];
  partnerScript?: MockGameOptions['partnerScript'];
  partnerConnected?: boolean;
}

export async function makeCtx(o: CtxOptions = {}): Promise<TestCtx> {
  await loadContent();
  const store = await createProfileStore({ backend: new MemoryBackend(), lifecycle: false, requestPersistence: false, debounceMs: 10, defaultName: 'Lyra' });
  store.update('all', (p) => void seedProfile(p, o.seed ?? 'rich'));
  const p = store.profile;
  const local = p.characters[p.activeClass!]!;
  const role = o.role ?? 'host';
  const partnerClass = (['lichtwaechterin', 'vernichter', 'schattenlaeufer'] as ClassId[]).find((c) => c !== local.classId && DB.classes.has(c)) ?? local.classId;
  const game = o.noGame
    ? null
    : createMockGame({
        role,
        local: { name: 'Lyra', classId: local.classId, level: local.level, soulAct: local.soulAct },
        partner: role === 'solo' ? undefined : { name: 'Kael', classId: partnerClass, level: local.level - 2, connected: o.partnerConnected !== false },
        partnerScript: o.partnerScript ?? 'idle',
        delay: 0,
      });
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
