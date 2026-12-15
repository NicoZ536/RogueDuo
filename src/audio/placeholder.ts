/**
 * Development placeholder tones: a short synthesised blip for events that have no file yet
 * (AudioSettings.placeholderTones). Each category has its own register / envelope and every event id gets a
 * stable pitch + waveform from its hash, so different events are distinguishable by ear.
 *
 *   ui       very short, high, sine/triangle
 *   sfx      short, mid register, square/saw/triangle with a downward pitch drop
 *   voice    three "syllables" in a speech-like register
 *   music    soft two-note motif (root + fifth), low register
 *   ambient  long, very low, slow swell
 */
import { hashId, type AudioCategory } from './conventions';
import { safeDisconnect } from './engine';

const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16];
const SFX_WAVES: OscillatorType[] = ['square', 'sawtooth', 'triangle'];
const MAX_ACTIVE = 8;
const MIN_INTERVAL = 0.05;

function note(base: number, h: number): number {
  const semis = PENTATONIC[h % PENTATONIC.length] as number;
  return base * Math.pow(2, semis / 12);
}

export class PlaceholderSynth {
  /** End time per concurrent blip slot (a slot is free once the context time has passed it). */
  private ends: number[] = new Array<number>(MAX_ACTIVE).fill(-1);
  private last = new Map<string, number>();
  count = 0;

  blip(ctx: AudioContext, dest: AudioNode, category: AudioCategory, id: string): void {
    if (typeof ctx.createOscillator !== 'function') return;
    const now = ctx.currentTime;
    const prev = this.last.get(id);
    if (prev !== undefined && now - prev < MIN_INTERVAL && now >= prev) return;
    let slot = -1;
    for (let i = 0; i < MAX_ACTIVE; i++) {
      if ((this.ends[i] as number) <= now) {
        slot = i;
        break;
      }
    }
    if (slot < 0) return;
    this.last.set(id, now);

    const h = hashId(id);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    let dur: number;
    let peak: number;
    let attack = 0.004;
    switch (category) {
      case 'ui': {
        const f = note(660, h);
        osc.type = h & 8 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        dur = 0.055;
        peak = 0.1;
        break;
      }
      case 'voice': {
        const f = note(190, h % 5);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.setValueAtTime(f * 1.26, now + 0.08);
        osc.frequency.setValueAtTime(f * 0.89, now + 0.16);
        dur = 0.26;
        peak = 0.09;
        break;
      }
      case 'music': {
        const f = note(110, h % 5);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.setValueAtTime(f * 1.5, now + 0.28);
        dur = 0.62;
        peak = 0.09;
        attack = 0.03;
        break;
      }
      case 'ambient': {
        const f = note(65, h % 4);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        dur = 0.9;
        peak = 0.07;
        attack = 0.3;
        break;
      }
      default: {
        const f = note(196, h);
        osc.type = SFX_WAVES[(h >>> 4) % SFX_WAVES.length] as OscillatorType;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.linearRampToValueAtTime(f * 0.6, now + 0.09);
        dur = 0.095;
        peak = 0.06;
      }
    }
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.linearRampToValueAtTime(0, now + dur);
    osc.connect(gain);
    gain.connect(dest);
    this.ends[slot] = now + dur + 0.02;
    this.count++;
    osc.onended = () => {
      osc.onended = null;
      safeDisconnect(osc);
      safeDisconnect(gain);
    };
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
}
