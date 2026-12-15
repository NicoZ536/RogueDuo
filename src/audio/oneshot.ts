/**
 * One-shot playback (sfx + ui): pooled voice slots, per-event and global polyphony limits, stereo panning and
 * distance attenuation relative to the listener, file variation and pitch variance.
 *
 * Voice stealing:
 *  - per event: more than `maxVoices` instances -> the oldest instance of that event is replaced
 *  - globally:  no free slot -> the lowest-priority, then quietest, then oldest voice is replaced; if the new
 *               sound would itself be the quietest of all, it is dropped instead.
 */
import type { PlayOptions } from './api';
import { pickFile, safeDisconnect, safeStop, type EngineEnv } from './engine';
import type { ManifestEvent } from './manifest';

export interface OneShotOptions {
  maxVoices: number;
  /** Sounds whose buffer arrives later than this (first play, decode on demand) are dropped, seconds. */
  lateTolerance: number;
  /** Distance (m) up to which positional sounds play at full volume. */
  refDistance: number;
  /** Default audible distance (m). */
  maxDistance: number;
  /** Horizontal offset (m) that maps to full left / right. */
  panWidth: number;
  /** 0..1 — how far a sound is panned at most. */
  panStrength: number;
}

interface Slot {
  gain: GainNode;
  pan: StereoPannerNode | null;
  /** Last node of the slot chain. */
  out: AudioNode;
  dest: AudioNode | null;
  src: AudioBufferSourceNode | null;
  def: ManifestEvent | null;
  url: string;
  startedAt: number;
  endsAt: number;
  vol: number;
  priority: number;
}

export interface OneShotStats {
  active: number;
  slots: number;
  played: number;
  stolen: number;
  dropped: number;
  late: number;
}

const STEAL_FADE = 0.01;

export class OneShotEngine {
  private slots: Slot[] = [];
  private lastStart = new Map<string, number>();
  private played = 0;
  private stolen = 0;
  private dropped = 0;
  private late = 0;

  constructor(
    private readonly env: EngineEnv,
    private readonly o: OneShotOptions,
  ) {}

  /** Shared `onended` handler (no closure per sound). */
  private readonly onEnded = (ev: Event): void => {
    const src = ev.target as AudioBufferSourceNode | null;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i] as Slot;
      if (s.src === src) {
        this.release(s);
        return;
      }
    }
    safeDisconnect(src);
  };

  private release(s: Slot): void {
    const src = s.src;
    if (src) {
      src.onended = null;
      safeDisconnect(src);
    }
    s.src = null;
    s.def = null;
  }

  play(def: ManifestEvent, opts: PlayOptions | undefined, listenerX: number, listenerY: number): void {
    const env = this.env;
    const now = env.ctx.currentTime;

    // retrigger guard: identical events inside a few milliseconds only add phasing and loudness
    const cooldown = def.cooldown ?? 0.03;
    const last = this.lastStart.get(def.id);
    if (last !== undefined && now - last < cooldown && now >= last) {
      this.dropped++;
      return;
    }

    let vol = (def.volume ?? 1) * (opts?.volume ?? 1);
    let pan = 0;
    if (opts && opts.x !== undefined && opts.y !== undefined) {
      const dx = opts.x - listenerX;
      const dy = opts.y - listenerY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const max = def.range ?? this.o.maxDistance;
      const ref = this.o.refDistance < max ? this.o.refDistance : max * 0.5;
      if (dist > ref) {
        const t = (dist - ref) / (max - ref);
        if (t >= 1) return; // out of earshot
        vol *= (1 - t) * (1 - t);
      }
      pan = dx / this.o.panWidth;
      pan = (pan < -1 ? -1 : pan > 1 ? 1 : pan) * this.o.panStrength;
    }
    if (!(vol > 0.004)) return;

    const pitchVar = opts?.pitchVar ?? def.pitchVar ?? (def.category === 'sfx' ? 0.04 : 0);
    const rate = pitchVar > 0 ? 1 + (env.random() * 2 - 1) * pitchVar : 1;
    const url = env.url(pickFile(def, env.random));
    this.lastStart.set(def.id, now);

    const cached = env.cache.get(url);
    if (cached) {
      this.start(def, url, cached, vol, pan, rate);
      return;
    }
    // decode on demand: play only if the buffer shows up almost immediately, otherwise it would be out of sync
    void env.cache.load(url, 'other').then((buffer) => {
      if (!buffer || !env.running()) return;
      if (env.ctx.currentTime - now > this.o.lateTolerance) {
        this.late++;
        return;
      }
      try {
        this.start(def, url, buffer, vol, pan, rate);
      } catch (err) {
        env.warn(`play ${def.id}`, err);
      }
    });
  }

  /** Decode the files of an event ahead of time. */
  preload(def: ManifestEvent): Promise<unknown> {
    const jobs: Promise<unknown>[] = [];
    for (const f of def.files) jobs.push(this.env.cache.load(this.env.url(f), def.category === 'music' ? 'music' : 'other'));
    return Promise.all(jobs);
  }

  private start(def: ManifestEvent, url: string, buffer: AudioBuffer, vol: number, pan: number, rate: number): void {
    const ctx = this.env.ctx;
    const now = ctx.currentTime;
    const priority = def.priority ?? (def.category === 'ui' ? 1 : 0);
    const slot = this.acquire(def, vol, priority, now);
    if (!slot) {
      this.dropped++;
      return;
    }
    let when = now;
    if (slot.src) {
      // steal: short fade of the old sound on the shared slot gain, then start the new one right after it
      const old = slot.src;
      old.onended = null;
      try {
        slot.gain.gain.cancelScheduledValues(now);
        slot.gain.gain.setValueAtTime(slot.gain.gain.value, now);
        slot.gain.gain.linearRampToValueAtTime(0, now + STEAL_FADE * 0.8);
      } catch {
        // ignore automation errors
      }
      safeStop(old, now + STEAL_FADE);
      when = now + STEAL_FADE;
      this.stolen++;
    } else {
      try {
        slot.gain.gain.cancelScheduledValues(now);
      } catch {
        // ignore
      }
    }
    slot.gain.gain.setValueAtTime(vol, when);
    if (slot.pan) slot.pan.pan.setValueAtTime(pan, when);

    const dest = this.env.graph.cat[def.category] ?? this.env.graph.cat.sfx;
    if (slot.dest !== dest) {
      if (slot.dest) safeDisconnect(slot.out);
      slot.out.connect(dest);
      slot.dest = dest;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    if (rate !== 1) src.playbackRate.value = rate;
    src.connect(slot.gain);
    src.onended = this.onEnded;
    src.start(when);

    slot.src = src;
    slot.def = def;
    slot.url = url;
    slot.startedAt = when;
    slot.endsAt = when + buffer.duration / rate + 0.25;
    slot.vol = vol;
    slot.priority = priority;
    this.played++;
  }

  /** Find the slot for a new voice. A returned slot with `src !== null` must be stolen by the caller. */
  private acquire(def: ManifestEvent, vol: number, priority: number, now: number): Slot | null {
    const slots = this.slots;
    const maxPerEvent = def.maxVoices ?? (def.category === 'ui' ? 2 : 4);
    let same = 0;
    let oldestSame: Slot | null = null;
    let free: Slot | null = null;
    let victim: Slot | null = null;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i] as Slot;
      if (s.src && now > s.endsAt) this.release(s); // lost `ended` event (interruption): reclaim
      if (!s.src) {
        if (!free) free = s;
        continue;
      }
      if (s.def === def) {
        same++;
        if (!oldestSame || s.startedAt < oldestSame.startedAt) oldestSame = s;
      }
      if (
        !victim ||
        s.priority < victim.priority ||
        (s.priority === victim.priority && (s.vol < victim.vol || (s.vol === victim.vol && s.startedAt < victim.startedAt)))
      ) {
        victim = s;
      }
    }
    if (same >= maxPerEvent && oldestSame) return oldestSame;
    if (free) return free;
    if (slots.length < this.o.maxVoices) return this.createSlot();
    if (!victim) return null;
    // the new sound must be at least as important as the voice it replaces
    if (victim.priority > priority || (victim.priority === priority && victim.vol > vol)) return null;
    return victim;
  }

  private createSlot(): Slot {
    const ctx = this.env.ctx;
    const gain = ctx.createGain();
    let pan: StereoPannerNode | null = null;
    let out: AudioNode = gain;
    if (typeof ctx.createStereoPanner === 'function') {
      try {
        pan = ctx.createStereoPanner();
        gain.connect(pan);
        out = pan;
      } catch {
        pan = null;
        out = gain;
      }
    }
    const slot: Slot = { gain, pan, out, dest: null, src: null, def: null, url: '', startedAt: 0, endsAt: 0, vol: 0, priority: 0 };
    this.slots.push(slot);
    return slot;
  }

  /** Number of voices currently sounding. */
  activeCount(): number {
    let n = 0;
    for (let i = 0; i < this.slots.length; i++) if ((this.slots[i] as Slot).src) n++;
    return n;
  }

  /** Number of sounding voices of one event. */
  activeOf(id: string): number {
    let n = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i] as Slot;
      if (s.src && s.def && s.def.id === id) n++;
    }
    return n;
  }

  stopAll(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i] as Slot;
      if (!s.src) continue;
      const src = s.src;
      this.release(s);
      safeStop(src);
    }
  }

  stats(): OneShotStats {
    return { active: this.activeCount(), slots: this.slots.length, played: this.played, stolen: this.stolen, dropped: this.dropped, late: this.late };
  }
}
