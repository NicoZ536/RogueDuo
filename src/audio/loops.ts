/**
 * Loop channel: at most one current track with crossfades (music base, music overlay, ambient bed).
 *
 *  - set(id) with the id that is already wanted is a no-op
 *  - a new track starts only once its buffer is decoded; the old one keeps playing until then (no silence gap)
 *  - loopStart / loopEnd (seconds) give an intro + seamless loop region; `loop: false` plays once (stingers)
 *  - buffers are pinned in the cache while they sound
 */
import type { BufferPool } from './buffers';
import { pickFile, safeDisconnect, safeStop, type EngineEnv } from './engine';
import type { ManifestEvent } from './manifest';

interface Track {
  id: string;
  url: string;
  def: ManifestEvent;
  src: AudioBufferSourceNode;
  gain: GainNode;
  fading: boolean;
  done: boolean;
}

export class LoopChannel {
  /** The id most recently requested (may be silent if it has no file). */
  wanted: string | null = null;
  private current: Track | null = null;
  private token = 0;
  private fades = 0;

  /**
   * @param out   node the tracks are connected to
   * @param pool  cache pool of the buffers
   * @param onActive  called when the sounding track changes (overlay ducking)
   */
  constructor(
    private readonly env: EngineEnv,
    private readonly out: AudioNode,
    private readonly pool: BufferPool,
    private readonly onActive?: (def: ManifestEvent | null, fade: number) => void,
  ) {}

  /** Id of the track that is sounding right now (null while silent / loading). */
  get playing(): string | null {
    return this.current ? this.current.id : null;
  }

  /** Number of tracks currently fading out. */
  get fading(): number {
    return this.fades;
  }

  set(id: string | null, def: ManifestEvent | undefined, fade: number): void {
    if (id === this.wanted) return;
    this.force(id, def, fade);
  }

  /** Like set(), but re-evaluates even if the id is unchanged (manifest arrived, context was created). */
  force(id: string | null, def: ManifestEvent | undefined, fade: number): void {
    this.wanted = id;
    const token = ++this.token;
    if (id === null || !def || def.files.length === 0) {
      this.fadeOutCurrent(fade);
      return;
    }
    if (this.current && this.current.id === id) return;
    const env = this.env;
    const url = env.url(pickFile(def, env.random));
    const cached = env.cache.get(url);
    if (cached) {
      this.begin(id, def, url, cached, fade);
      return;
    }
    env.cache.pin(url);
    void env.cache.load(url, this.pool).then((buffer) => {
      try {
        if (token !== this.token) return;
        if (buffer) this.begin(id, def, url, buffer, fade);
        else this.fadeOutCurrent(fade);
      } catch (err) {
        env.warn(`loop ${id}`, err);
      } finally {
        env.cache.unpin(url);
      }
    });
  }

  private begin(id: string, def: ManifestEvent, url: string, buffer: AudioBuffer, fade: number): void {
    const ctx = this.env.ctx;
    const now = ctx.currentTime;
    const vol = def.volume ?? 1;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buffer;
    src.loop = def.loop !== false;
    if (src.loop && def.loopEnd !== undefined && def.loopEnd > (def.loopStart ?? 0)) {
      src.loopStart = def.loopStart ?? 0;
      src.loopEnd = Math.min(def.loopEnd, buffer.duration);
    } else if (src.loop && def.loopStart !== undefined && def.loopStart > 0 && def.loopStart < buffer.duration) {
      src.loopStart = def.loopStart;
      src.loopEnd = buffer.duration;
    }
    if (fade > 0) {
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(vol, now + fade);
    } else {
      gain.gain.setValueAtTime(vol, now);
    }
    src.connect(gain);
    gain.connect(this.out);

    this.fadeOutCurrent(fade, true);
    const track: Track = { id, url, def, src, gain, fading: false, done: false };
    this.env.cache.pin(url);
    src.onended = () => this.finish(track);
    this.current = track;
    src.start(now);
    this.onActive?.(def, fade);
  }

  private fadeOutCurrent(fade: number, replaced = false): void {
    const track = this.current;
    if (!track) return;
    this.current = null;
    const now = this.env.ctx.currentTime;
    const f = fade > 0 ? fade : 0.02;
    try {
      track.gain.gain.cancelScheduledValues(now);
      track.gain.gain.setValueAtTime(track.gain.gain.value, now);
      track.gain.gain.linearRampToValueAtTime(0, now + f);
    } catch {
      // ignore automation errors
    }
    track.fading = true;
    this.fades++;
    safeStop(track.src, now + f + 0.05);
    if (!replaced) this.onActive?.(null, fade);
  }

  /** A track ended (stopped after its fade, or a non-looping track ran out). */
  private finish(track: Track): void {
    if (track.done) return;
    track.done = true;
    track.src.onended = null;
    safeDisconnect(track.src);
    safeDisconnect(track.gain);
    this.env.cache.unpin(track.url);
    if (track.fading) {
      this.fades--;
    } else if (this.current === track) {
      // a non-looping track ran out
      this.current = null;
      this.onActive?.(null, 0.5);
    }
  }

  /** Hard stop (dispose). */
  stopAll(): void {
    this.token++;
    this.wanted = null;
    const track = this.current;
    if (track) {
      this.current = null;
      safeStop(track.src);
      this.finish(track);
    }
  }
}
