/** Test rig: an audio bus wired to the fake Web Audio environment. */
import { createAudioBus, type AudioBusOptions, type WebAudioBus } from '@/audio/bus';
import type { AudioSettings } from '@/save/schema';
import { createFakeFetch, FakeAudioContext, FakeDocument, flush, type FakeFetch, type FakeFile } from './fakeAudio';

export const SETTINGS: AudioSettings = { master: 0.8, music: 0.6, sfx: 0.7, voice: 0.9, ambient: 0.5, muteInBackground: true, placeholderTones: false };

export interface Rig {
  bus: WebAudioBus;
  /** The context (throws if the bus has not created it yet). */
  readonly ctx: FakeAudioContext;
  readonly created: number;
  fetch: FakeFetch;
  doc: FakeDocument;
  clock: { t: number };
  /** init + unlock + flush: a running bus with the manifest loaded. */
  start(): Promise<void>;
}

export interface RigOptions {
  manifest?: unknown;
  files?: Record<string, number | FakeFile>;
  bus?: Partial<AudioBusOptions>;
  /** Called with every new fake context before the bus sees it. */
  onContext?: (ctx: FakeAudioContext) => void;
  random?: () => number;
}

export function createRig(o: RigOptions = {}): Rig {
  const contexts: FakeAudioContext[] = [];
  const fetch = createFakeFetch(o.files ?? {}, o.manifest);
  const doc = new FakeDocument();
  const clock = { t: 100 };
  const bus = createAudioBus({
    createContext: () => {
      const ctx = new FakeAudioContext();
      o.onContext?.(ctx);
      contexts.push(ctx);
      return ctx as unknown as AudioContext;
    },
    fetch,
    doc,
    random: o.random ?? (() => 0.5),
    now: () => clock.t,
    ...o.bus,
  });
  return {
    bus,
    get ctx() {
      const ctx = contexts[contexts.length - 1];
      if (!ctx) throw new Error('no AudioContext created yet');
      return ctx;
    },
    get created() {
      return contexts.length;
    },
    fetch,
    doc,
    clock,
    async start() {
      await bus.init('./');
      await bus.unlock();
      await flush();
    },
  };
}

/** Shorthand for a manifest entry. */
export function ev(id: string, files: string | string[], extra: Record<string, unknown> = {}): Record<string, unknown> {
  const category = id.startsWith('music_') ? 'music' : id.startsWith('ambient_') ? 'ambient' : id.startsWith('ui_') ? 'ui' : id.startsWith('voice_') ? 'voice' : 'sfx';
  return { id, category, files: Array.isArray(files) ? files : [files], brief: '', ...extra };
}
