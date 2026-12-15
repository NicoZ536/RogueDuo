/**
 * Decoded-buffer cache: fetch + decode on demand, de-duplicated in-flight loads, LRU eviction.
 *
 * Two pools:
 *  - 'music'  — decoded music is huge (a 2 min stereo track is ~42 MB of float PCM). At most `maxMusic`
 *               buffers are kept (default 2 = current + next); the least recently used unpinned one goes first.
 *  - 'other'  — sfx / ui / voice / ambient share a byte budget; least recently used unpinned buffers are evicted.
 * Buffers that are playing in a loop channel are pinned and never evicted. Failed URLs are remembered for
 * `retrySeconds` so a missing file does not cause a request per play() call.
 */
export type BufferPool = 'music' | 'other';

export interface FetchResponseLike {
  ok: boolean;
  status: number;
  arrayBuffer(): Promise<ArrayBuffer>;
  json(): Promise<unknown>;
}
export type FetchLike = (url: string) => Promise<FetchResponseLike>;

export interface BufferCacheOptions {
  fetch: FetchLike | null;
  decode(data: ArrayBuffer): Promise<AudioBuffer>;
  /** Monotonic seconds (wall clock). */
  now(): number;
  budgetBytes: number;
  maxMusic: number;
  retrySeconds: number;
  onError?(url: string, err: unknown): void;
}

interface Entry {
  buffer: AudioBuffer;
  bytes: number;
  pool: BufferPool;
  pins: number;
}

export interface BufferStats {
  entries: number;
  bytes: number;
  musicEntries: number;
  musicBytes: number;
  loading: number;
  failed: number;
  evictions: number;
}

export function bufferBytes(b: AudioBuffer): number {
  return b.length * b.numberOfChannels * 4;
}

export class BufferCache {
  /** Insertion order = LRU order (oldest first); touching re-inserts. */
  private entries = new Map<string, Entry>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private failed = new Map<string, number>();
  private pendingPins = new Map<string, number>();
  private otherBytes = 0;
  private musicBytes = 0;
  private musicCount = 0;
  private evictions = 0;

  constructor(private readonly o: BufferCacheOptions) {}

  /** Cached buffer or null (marks it as recently used). */
  get(url: string): AudioBuffer | null {
    const e = this.entries.get(url);
    if (!e) return null;
    this.entries.delete(url);
    this.entries.set(url, e);
    return e.buffer;
  }

  has(url: string): boolean {
    return this.entries.has(url);
  }

  /** Resolve with the decoded buffer, or null if the file cannot be fetched / decoded. Never rejects. */
  load(url: string, pool: BufferPool): Promise<AudioBuffer | null> {
    const hit = this.get(url);
    if (hit) return Promise.resolve(hit);
    const pending = this.loading.get(url);
    if (pending) return pending;
    const failedAt = this.failed.get(url);
    if (failedAt !== undefined) {
      if (this.o.now() - failedAt < this.o.retrySeconds) return Promise.resolve(null);
      this.failed.delete(url);
    }
    const p = this.fetchAndDecode(url).then(
      (buffer) => {
        this.loading.delete(url);
        this.insert(url, buffer, pool);
        return buffer;
      },
      (err: unknown) => {
        this.loading.delete(url);
        this.failed.set(url, this.o.now());
        this.o.onError?.(url, err);
        return null;
      },
    );
    this.loading.set(url, p);
    return p;
  }

  private async fetchAndDecode(url: string): Promise<AudioBuffer> {
    if (!this.o.fetch) throw new Error('fetch unavailable');
    const res = await this.o.fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.arrayBuffer();
    return this.o.decode(data);
  }

  private insert(url: string, buffer: AudioBuffer, pool: BufferPool): void {
    if (this.entries.has(url)) return;
    const bytes = bufferBytes(buffer);
    this.entries.set(url, { buffer, bytes, pool, pins: this.pendingPins.get(url) ?? 0 });
    this.pendingPins.delete(url);
    if (pool === 'music') {
      this.musicBytes += bytes;
      this.musicCount++;
    } else {
      this.otherBytes += bytes;
    }
    this.evict(url);
  }

  /** Evict least recently used unpinned entries until both pools are within their limits. `keep` survives. */
  private evict(keep: string): void {
    if (this.musicCount <= this.o.maxMusic && this.otherBytes <= this.o.budgetBytes) return;
    for (const [url, e] of this.entries) {
      if (url === keep || e.pins > 0) continue;
      if (e.pool === 'music') {
        if (this.musicCount <= this.o.maxMusic) continue;
        this.musicCount--;
        this.musicBytes -= e.bytes;
      } else {
        if (this.otherBytes <= this.o.budgetBytes) continue;
        this.otherBytes -= e.bytes;
      }
      this.entries.delete(url); // deleting the current key during Map iteration is safe
      this.evictions++;
      if (this.musicCount <= this.o.maxMusic && this.otherBytes <= this.o.budgetBytes) return;
    }
  }

  /** Protect a buffer from eviction while it is playing (works before the buffer has arrived). */
  pin(url: string): void {
    const e = this.entries.get(url);
    if (e) e.pins++;
    else this.pendingPins.set(url, (this.pendingPins.get(url) ?? 0) + 1);
  }

  unpin(url: string): void {
    const e = this.entries.get(url);
    if (e) {
      if (e.pins > 0) e.pins--;
      if (e.pins === 0) this.evict('');
      return;
    }
    const n = this.pendingPins.get(url);
    if (n !== undefined) {
      if (n <= 1) this.pendingPins.delete(url);
      else this.pendingPins.set(url, n - 1);
    }
  }

  failedUrls(): string[] {
    return Array.from(this.failed.keys()).sort();
  }

  stats(): BufferStats {
    return {
      entries: this.entries.size,
      bytes: this.otherBytes + this.musicBytes,
      musicEntries: this.musicCount,
      musicBytes: this.musicBytes,
      loading: this.loading.size,
      failed: this.failed.size,
      evictions: this.evictions,
    };
  }

  clear(): void {
    this.entries.clear();
    this.failed.clear();
    this.pendingPins.clear();
    this.otherBytes = 0;
    this.musicBytes = 0;
    this.musicCount = 0;
  }
}
