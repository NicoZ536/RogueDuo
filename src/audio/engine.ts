/** Shared environment handed to the playback engines once the AudioContext exists. */
import type { BufferCache } from './buffers';
import type { MixGraph } from './graph';
import type { ManifestEvent } from './manifest';

export type TimerHandle = unknown;

export interface EngineEnv {
  readonly ctx: AudioContext;
  readonly graph: MixGraph;
  readonly cache: BufferCache;
  /** Uniform [0, 1). */
  random(): number;
  setTimer(fn: () => void, ms: number): TimerHandle;
  clearTimer(handle: TimerHandle): void;
  /** True while the context is actually producing sound. */
  running(): boolean;
  /** Absolute URL of a manifest file path. */
  url(path: string): string;
  /** Report a non-fatal problem (never throws). */
  warn(what: string, err?: unknown): void;
}

/** Per-event memory of the last chosen file, so variations do not repeat back to back. */
const lastVariant = new WeakMap<ManifestEvent, number>();

/** Pick a random file of the event (avoids repeating the previous variation when there are several). */
export function pickFile(def: ManifestEvent, rng: { random(): number }): string {
  const n = def.files.length;
  if (n <= 1) return def.files[0] ?? '';
  const last = lastVariant.get(def);
  let i = Math.floor(rng.random() * n);
  if (i >= n) i = n - 1;
  if (i === last) i = (i + 1 + Math.floor(rng.random() * (n - 1))) % n;
  lastVariant.set(def, i);
  return def.files[i] as string;
}

export function safeStop(src: AudioScheduledSourceNode | null, when?: number): void {
  if (!src) return;
  try {
    src.stop(when);
  } catch {
    // already stopped / never started
  }
}

export function safeDisconnect(node: AudioNode | null): void {
  if (!node) return;
  try {
    node.disconnect();
  } catch {
    // not connected
  }
}
