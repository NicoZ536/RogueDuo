/**
 * Minimal fake Web Audio environment for unit tests (node, no DOM).
 *
 *  - FakeAudioContext: manual clock (`advance(seconds)`), state machine with configurable resume behaviour
 *  - AudioParams resolve automation immediately to the scheduled end value (`value`) and keep a history
 *  - buffer sources fire `onended` when the clock passes their end (or stop time)
 *  - fakeFetch: URL -> duration table; decodeAudioData reads the duration back from the ArrayBuffer
 *  - FakeDocument: visibility + gesture events
 */
import type { AudioDocumentLike } from '@/audio/bus';
import type { FetchLike } from '@/audio/buffers';

export class FakeParam {
  history: { fn: string; value: number; time: number }[] = [];
  constructor(public value: number) {}
  setValueAtTime(v: number, t: number): this {
    this.value = v;
    this.history.push({ fn: 'set', value: v, time: t });
    return this;
  }
  linearRampToValueAtTime(v: number, t: number): this {
    this.value = v;
    this.history.push({ fn: 'linear', value: v, time: t });
    return this;
  }
  exponentialRampToValueAtTime(v: number, t: number): this {
    this.value = v;
    this.history.push({ fn: 'exp', value: v, time: t });
    return this;
  }
  setTargetAtTime(v: number, t: number): this {
    this.value = v;
    this.history.push({ fn: 'target', value: v, time: t });
    return this;
  }
  cancelScheduledValues(t: number): this {
    this.history.push({ fn: 'cancel', value: this.value, time: t });
    return this;
  }
}

export class FakeNode {
  outputs: FakeNode[] = [];
  constructor(
    readonly ctx: FakeAudioContext,
    readonly kind: string,
  ) {}
  connect(dest: FakeNode): FakeNode {
    this.outputs.push(dest);
    return dest;
  }
  disconnect(): void {
    this.outputs.length = 0;
  }
  /** True if a path of connections leads from this node to `target`. */
  reaches(target: FakeNode, depth = 0): boolean {
    if (this === target) return true;
    if (depth > 16) return false;
    return this.outputs.some((o) => o.reaches(target, depth + 1));
  }
}

export class FakeGain extends FakeNode {
  gain = new FakeParam(1);
  constructor(ctx: FakeAudioContext) {
    super(ctx, 'gain');
  }
}

export class FakePanner extends FakeNode {
  pan = new FakeParam(0);
  constructor(ctx: FakeAudioContext) {
    super(ctx, 'panner');
  }
}

export class FakeCompressor extends FakeNode {
  threshold = new FakeParam(-24);
  knee = new FakeParam(30);
  ratio = new FakeParam(12);
  attack = new FakeParam(0.003);
  release = new FakeParam(0.25);
  constructor(ctx: FakeAudioContext) {
    super(ctx, 'compressor');
  }
}

export class FakeBuffer {
  readonly length: number;
  /** URL the buffer was decoded from ('' for created buffers). */
  url = '';
  constructor(
    readonly numberOfChannels: number,
    readonly duration: number,
    readonly sampleRate: number,
  ) {
    this.length = Math.max(1, Math.round(duration * sampleRate));
  }
  getChannelData(): Float32Array {
    return new Float32Array(1);
  }
}

export class FakeSource extends FakeNode {
  buffer: FakeBuffer | null = null;
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  playbackRate = new FakeParam(1);
  onended: ((ev: { target: FakeSource }) => void) | null = null;
  startedAt = -1;
  stopAt = Infinity;
  ended = false;
  constructor(ctx: FakeAudioContext) {
    super(ctx, 'source');
  }
  start(when = 0): void {
    if (this.startedAt >= 0) throw new Error('InvalidStateError: already started');
    this.startedAt = Math.max(when, this.ctx.currentTime);
    this.ctx.sources.push(this);
  }
  stop(when = 0): void {
    if (this.startedAt < 0) throw new Error('InvalidStateError: not started');
    this.stopAt = Math.min(this.stopAt, Math.max(when, this.ctx.currentTime));
    this.ctx.settle();
  }
  get endTime(): number {
    const natural = this.loop || !this.buffer ? Infinity : this.startedAt + this.buffer.duration / this.playbackRate.value;
    return Math.min(natural, this.stopAt);
  }
  /** Started, not yet ended. */
  get playing(): boolean {
    return this.startedAt >= 0 && !this.ended;
  }
}

export class FakeOscillator extends FakeNode {
  type = 'sine';
  frequency = new FakeParam(440);
  onended: (() => void) | null = null;
  started = false;
  constructor(ctx: FakeAudioContext) {
    super(ctx, 'oscillator');
  }
  start(): void {
    this.started = true;
    this.ctx.oscillators.push(this);
  }
  stop(): void {
    // ends are not simulated for oscillators
  }
}

export type ResumeMode = 'ok' | 'reject' | 'pending';

export class FakeAudioContext {
  currentTime = 0;
  sampleRate = 48000;
  state: string = 'suspended';
  destination: FakeNode;
  onstatechange: (() => void) | null = null;
  resumeMode: ResumeMode = 'ok';
  resumeCalls = 0;
  suspendCalls = 0;
  closed = false;
  sources: FakeSource[] = [];
  oscillators: FakeOscillator[] = [];
  gains: FakeGain[] = [];
  decodeCalls = 0;
  private listeners = new Set<() => void>();

  constructor() {
    this.destination = new FakeNode(this, 'destination');
  }

  addEventListener(type: string, fn: () => void): void {
    if (type === 'statechange') this.listeners.add(fn);
  }
  removeEventListener(type: string, fn: () => void): void {
    if (type === 'statechange') this.listeners.delete(fn);
  }
  /** Change the state like the browser would (interruptions, background). */
  setState(state: string): void {
    if (this.state === state) return;
    this.state = state;
    this.onstatechange?.();
    for (const fn of Array.from(this.listeners)) fn();
  }

  resume(): Promise<void> {
    this.resumeCalls++;
    if (this.resumeMode === 'reject') return Promise.reject(new Error('NotAllowedError'));
    if (this.resumeMode === 'pending') return new Promise<void>(() => undefined);
    this.setState('running');
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.suspendCalls++;
    this.setState('suspended');
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.closed = true;
    this.setState('closed');
    return Promise.resolve();
  }

  createGain(): FakeGain {
    const g = new FakeGain(this);
    this.gains.push(g);
    return g;
  }
  createStereoPanner(): FakePanner {
    return new FakePanner(this);
  }
  createDynamicsCompressor(): FakeCompressor {
    return new FakeCompressor(this);
  }
  createBufferSource(): FakeSource {
    return new FakeSource(this);
  }
  createOscillator(): FakeOscillator {
    return new FakeOscillator(this);
  }
  createBuffer(channels: number, length: number, sampleRate: number): FakeBuffer {
    return new FakeBuffer(channels, length / sampleRate, sampleRate);
  }
  decodeAudioData(data: ArrayBuffer): Promise<FakeBuffer> {
    this.decodeCalls++;
    const view = new Float64Array(data);
    const duration = view[0] as number;
    const channels = view[1] as number;
    if (!(duration > 0)) return Promise.reject(new Error('EncodingError'));
    const buffer = new FakeBuffer(channels, duration, this.sampleRate);
    buffer.url = urlOfBuffer.get(data) ?? '';
    return Promise.resolve(buffer);
  }

  /** Advance the audio clock (only while running) and fire `onended` for finished sources. */
  advance(seconds: number): void {
    if (this.state === 'running') this.currentTime += seconds;
    this.settle();
  }
  settle(): void {
    for (const s of this.sources) {
      if (!s.ended && s.startedAt >= 0 && s.endTime <= this.currentTime) {
        s.ended = true;
        s.onended?.({ target: s });
      }
    }
  }

  /** Sources that are sounding right now (excludes the 1-sample unlock buffer). */
  playing(): FakeSource[] {
    return this.sources.filter((s) => s.playing && s.buffer !== null && s.buffer.url !== '');
  }
  playingUrls(): string[] {
    return this.playing().map((s) => (s.buffer as FakeBuffer).url);
  }
}

const urlOfBuffer = new WeakMap<ArrayBuffer, string>();

export interface FakeFile {
  /** Seconds; 0 = undecodable. */
  duration: number;
  channels?: number;
}

export interface FakeFetch extends FetchLike {
  calls: string[];
  files: Map<string, FakeFile>;
  manifest: unknown;
  /** Delay (ms, fake-timer aware via setTimeout) before a file response resolves. */
  delayMs: number;
}

/** Fetch stub: `…/manifest.json` returns `manifest` (404 when undefined); other URLs come from `files`. */
export function createFakeFetch(files: Record<string, number | FakeFile> = {}, manifest?: unknown): FakeFetch {
  const table = new Map<string, FakeFile>();
  for (const [url, f] of Object.entries(files)) table.set(url, typeof f === 'number' ? { duration: f } : f);
  const fn = ((url: string) => {
    fn.calls.push(url);
    if (url.endsWith('manifest.json')) {
      const m = fn.manifest;
      return Promise.resolve({
        ok: m !== undefined,
        status: m !== undefined ? 200 : 404,
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
        json: () => (m === 'invalid' ? Promise.reject(new SyntaxError('Unexpected token <')) : Promise.resolve(m)),
      });
    }
    const file = fn.files.get(url);
    const respond = (): { ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer>; json(): Promise<unknown> } => ({
      ok: file !== undefined,
      status: file !== undefined ? 200 : 404,
      arrayBuffer: () => {
        const data = new Float64Array([file ? file.duration : 0, file?.channels ?? 2]).buffer;
        urlOfBuffer.set(data, url);
        return Promise.resolve(data);
      },
      json: () => Promise.reject(new Error('not json')),
    });
    if (fn.delayMs > 0) return new Promise((resolve) => setTimeout(() => resolve(respond()), fn.delayMs));
    return Promise.resolve(respond());
  }) as FakeFetch;
  fn.calls = [];
  fn.files = table;
  fn.manifest = manifest;
  fn.delayMs = 0;
  return fn;
}

export class FakeDocument implements AudioDocumentLike {
  visibilityState = 'visible';
  private listeners = new Map<string, Set<(ev: Event) => void>>();
  addEventListener(type: string, fn: (ev: Event) => void): void {
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, (set = new Set()));
    set.add(fn);
  }
  removeEventListener(type: string, fn: (ev: Event) => void): void {
    this.listeners.get(type)?.delete(fn);
  }
  dispatch(type: string): void {
    for (const fn of Array.from(this.listeners.get(type) ?? [])) fn({ type } as Event);
  }
  setVisibility(state: 'visible' | 'hidden'): void {
    this.visibilityState = state;
    this.dispatch('visibilitychange');
  }
  listenerCount(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
}

/** Let pending promise chains (fetch -> decode -> start) run. */
export async function flush(times = 8): Promise<void> {
  for (let i = 0; i < times; i++) await Promise.resolve();
}
