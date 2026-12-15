/** HARNESS ONLY — AppContext assembled from mocks. Also used by the unit tests. */
import type { AppContext, GameClient, ScreenId } from '@/app/api';
import type { AudioBus } from '@/audio/api';
import type { NetSession } from '@/net/api';
import type { ClassId } from '@/shared/ids';
import { createMockNet, type MockNet, type MockNetOptions } from './mockNet';
import { MockProfileStore, mockProfile } from './mockProfile';
import { createMockRenderer } from './mockRenderer';

export interface MockAudio extends AudioBus {
  /** Event ids requested through play() / music(). */
  played: string[];
}

export function createMockAudio(): MockAudio {
  const played: string[] = [];
  let unlocked = false;
  return {
    played,
    unlock: async () => void (unlocked = true),
    get unlocked() {
      return unlocked;
    },
    init: async () => undefined,
    has: () => false,
    play: (id) => void played.push(id),
    music: (id) => void (id && played.push(id)),
    musicOverlay: () => undefined,
    ambient: () => undefined,
    voice: async () => undefined,
    stopVoice: () => undefined,
    setVolumes: () => undefined,
    setListener: () => undefined,
    setDucking: () => undefined,
    suspend: () => undefined,
    resume: () => undefined,
    missingEvents: () => [],
  };
}

export interface MockContext extends AppContext {
  profile: MockProfileStore;
  net: MockNet;
  audio: MockAudio;
  /** Calls recorded for assertions: 'startSolo:arkanistin', 'navigate:main' … */
  calls: string[];
}

export interface MockContextOptions {
  net?: Partial<MockNetOptions>;
  fresh?: boolean;
  /** Delay of startSolo / runBenchmark in ms (0 in tests). */
  delay?: number;
  realRenderer?: boolean;
}

export function createMockContext(opts: MockContextOptions = {}): MockContext {
  const delay = opts.delay ?? 900;
  const wait = (ms: number): Promise<void> => (ms <= 0 ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));
  const calls: string[] = [];
  const profile = new MockProfileStore(mockProfile(opts.fresh));
  const ctx: MockContext = {
    profile,
    audio: createMockAudio(),
    net: createMockNet(opts.net),
    renderer: createMockRenderer(),
    game: null,
    calls,
    // the harness wires these three to the UiRoot after createUi()
    navigate: (screen: ScreenId) => void calls.push(`navigate:${screen}`),
    toast: (text) => void calls.push(`toast:${text}`),
    confirm: async () => true,
    async startSolo(classId: ClassId) {
      calls.push(`startSolo:${classId}`);
      await wait(delay);
      ctx.game = mockGame();
      ctx.navigate('game');
    },
    async startHost(session: NetSession, classId: ClassId) {
      calls.push(`startHost:${classId}`);
      await wait(delay);
      session.send({ m: 'scene', scene: 'hub' });
      ctx.game = mockGame();
      ctx.navigate('game');
    },
    async startClient(_session: NetSession, classId: ClassId) {
      calls.push(`startClient:${classId}`);
      await wait(delay);
      ctx.game = mockGame();
      ctx.navigate('game');
    },
    async runBenchmark() {
      calls.push('runBenchmark');
      await wait(delay * 2.5);
      const result = { score: 8420, preset: 'high' };
      profile.updateSettings((s) => {
        s.graphics.benchmarkScore = result.score;
        s.graphics.autoPreset = 'high';
      });
      return result;
    },
    lobby: null,
    version: '0.1.0',
  };
  const mockGame = (): GameClient => {
    const listeners = new Set<(p: { reason: string }) => void>();
    return {
      on: (event: string, fn: (p: never) => void) => {
        if (event === 'closed') listeners.add(fn as (p: { reason: string }) => void);
        return () => listeners.delete(fn as (p: { reason: string }) => void);
      },
      leave: (reason?: string) => {
        calls.push(`leave:${reason ?? ''}`);
        ctx.game = null;
        for (const fn of Array.from(listeners)) fn({ reason: reason ?? '' });
      },
    } as unknown as GameClient;
  };
  return ctx;
}
