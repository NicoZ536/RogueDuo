import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flush, type FakeGain, type FakeSource } from './helpers/fakeAudio';
import { createRig, ev, type Rig } from './helpers/setup';

const MB = 1024 * 1024;

const manifest = [
  ev('music_hub', 'music/hub.ogg', { volume: 0.8 }),
  ev('music_region', 'music/region.ogg', { loopStart: 4, loopEnd: 58 }),
  ev('music_combat', 'music/combat.ogg', { baseLevel: 0.2 }),
  ev('music_boss', 'music/boss.ogg'),
  ev('music_victory', 'music/victory.ogg', { loop: false }),
  ev('ambient_hub', 'ambient/hub.ogg'),
  ev('ambient_region', 'ambient/region.ogg'),
  ev('voice_line', 'voices/line.ogg'),
  ev('voice_other', 'voices/other.ogg'),
  ev('voice_broken', 'voices/broken.ogg'),
];
const files = {
  './audio/music/hub.ogg': 60,
  './audio/music/region.ogg': 60,
  './audio/music/combat.ogg': 40,
  './audio/music/boss.ogg': 50,
  './audio/music/victory.ogg': 6,
  './audio/ambient/hub.ogg': 30,
  './audio/ambient/region.ogg': 30,
  './audio/voices/line.ogg': 3,
  './audio/voices/other.ogg': 2,
};

function src(rig: Rig, file: string): FakeSource {
  const s = rig.ctx.playing().find((p) => p.buffer?.url === `./audio/${file}`);
  if (!s) throw new Error(`${file} is not playing (playing: ${rig.ctx.playingUrls().join(', ')})`);
  return s;
}
function gainOf(s: FakeSource): FakeGain {
  return s.outputs[0] as FakeGain;
}
/** Mixer nodes in creation order: master, music, sfx, voice, ambient, ui, musicDuck, musicBase, musicOverlay, ambientDuck. */
function node(rig: Rig, name: 'musicDuck' | 'musicBase' | 'musicOverlay' | 'ambientDuck'): FakeGain {
  return rig.ctx.gains[{ musicDuck: 6, musicBase: 7, musicOverlay: 8, ambientDuck: 9 }[name]] as FakeGain;
}

describe('audio bus: music', () => {
  it('starts a looping track, ignores repeated ids and crossfades to the next track', async () => {
    const rig = createRig({ manifest, files });
    await rig.start();
    rig.bus.music('music_hub', 2);
    await flush();
    const hub = src(rig, 'music/hub.ogg');
    expect(hub.loop).toBe(true);
    // faded in from 0 to the event volume
    expect(gainOf(hub).gain.history.map((h) => [h.fn, h.value])).toEqual([
      ['set', 0],
      ['linear', 0.8],
    ]);
    expect(hub.reaches(node(rig, 'musicBase'))).toBe(true);

    // same id again: nothing happens
    const count = rig.ctx.sources.length;
    rig.bus.music('music_hub', 2);
    rig.bus.music('music_hub');
    await flush();
    expect(rig.ctx.sources.length).toBe(count);

    // crossfade: the old track keeps playing until the new one is decoded, then fades out and stops
    rig.bus.music('music_region', 2);
    expect(rig.ctx.playingUrls()).toEqual(['./audio/music/hub.ogg']);
    await flush();
    expect(rig.ctx.playingUrls().sort()).toEqual(['./audio/music/hub.ogg', './audio/music/region.ogg']);
    expect(gainOf(hub).gain.value).toBe(0);
    const region = src(rig, 'music/region.ogg');
    expect(gainOf(region).gain.value).toBe(1);
    rig.ctx.advance(2.1);
    expect(rig.ctx.playingUrls()).toEqual(['./audio/music/region.ogg']);

    // loop region from the manifest
    expect(region.loopStart).toBe(4);
    expect(region.loopEnd).toBe(58);

    // null fades out
    rig.bus.music(null, 1);
    expect(gainOf(region).gain.value).toBe(0);
    rig.ctx.advance(1.1);
    expect(rig.ctx.playing().length).toBe(0);
  });

  it('remembers music requested before unlock / before the manifest arrived', async () => {
    const rig = createRig({ manifest, files });
    rig.bus.music('music_hub');
    rig.bus.ambient('ambient_hub');
    expect(rig.bus.missingEvents()).toEqual(['ambient_hub', 'music_hub']); // manifest not loaded yet
    await rig.bus.unlock(); // context exists, still no manifest
    await flush();
    expect(rig.ctx.playing().length).toBe(0);
    await rig.bus.init('./');
    await flush();
    expect(rig.ctx.playingUrls().sort()).toEqual(['./audio/ambient/hub.ogg', './audio/music/hub.ogg']);
    expect(rig.bus.missingEvents()).toEqual([]);
  });

  it('a stale load never overrides a newer request; a missing track fades the old one out', async () => {
    const rig = createRig({ manifest, files });
    await rig.start();
    rig.bus.music('music_hub', 0);
    rig.bus.music('music_region', 0);
    rig.bus.music('music_boss', 0);
    await flush();
    expect(rig.ctx.playingUrls()).toEqual(['./audio/music/boss.ogg']);

    rig.bus.music('music_unknown', 1);
    await flush();
    rig.ctx.advance(1.1);
    expect(rig.ctx.playing().length).toBe(0);
    expect(rig.bus.missingEvents()).toContain('music_unknown');
  });

  it('overlay ducks the base track and pops back with null', async () => {
    const rig = createRig({ manifest, files });
    await rig.start();
    rig.bus.music('music_region', 0);
    await flush();
    const base = node(rig, 'musicBase');
    expect(base.gain.value).toBe(1);

    rig.bus.musicOverlay('music_combat', 0.5);
    await flush();
    const combat = src(rig, 'music/combat.ogg');
    expect(combat.reaches(node(rig, 'musicOverlay'))).toBe(true);
    expect(combat.reaches(base)).toBe(false);
    expect(base.gain.value).toBe(0.2); // ManifestEvent.baseLevel
    // the exploration track keeps running underneath
    expect(rig.ctx.playingUrls().sort()).toEqual(['./audio/music/combat.ogg', './audio/music/region.ogg']);

    rig.bus.musicOverlay(null, 2);
    expect(base.gain.value).toBe(1);
    rig.ctx.advance(2.1);
    expect(rig.ctx.playingUrls()).toEqual(['./audio/music/region.ogg']);

    // an overlay without a file does not duck anything
    rig.bus.musicOverlay('music_combat_unknown', 0.5);
    await flush();
    expect(base.gain.value).toBe(1);
  });

  it('non-looping music plays once and releases the channel', async () => {
    const rig = createRig({ manifest, files });
    await rig.start();
    rig.bus.music('music_victory', 0);
    await flush();
    const s = src(rig, 'music/victory.ogg');
    expect(s.loop).toBe(false);
    rig.ctx.advance(7);
    expect(rig.ctx.playing().length).toBe(0);
    rig.bus.music('music_hub', 0);
    await flush();
    expect(rig.ctx.playingUrls()).toEqual(['./audio/music/hub.ogg']);
  });

  it('ambient bed crossfades independently of music', async () => {
    const rig = createRig({ manifest, files });
    await rig.start();
    rig.bus.music('music_hub', 0);
    rig.bus.ambient('ambient_hub', 1);
    await flush();
    expect(src(rig, 'ambient/hub.ogg').reaches(node(rig, 'ambientDuck'))).toBe(true);
    rig.bus.ambient('ambient_region', 1);
    await flush();
    rig.ctx.advance(1.1);
    expect(rig.ctx.playingUrls().sort()).toEqual(['./audio/ambient/region.ogg', './audio/music/hub.ogg']);
    rig.bus.ambient(null, 1);
    rig.ctx.advance(1.1);
    expect(rig.ctx.playingUrls()).toEqual(['./audio/music/hub.ogg']);
  });

  it('keeps at most two decoded music buffers (current + next) and evicts least recently used sfx buffers', async () => {
    const sfx = Array.from({ length: 6 }, (_, i) => ev(`sfx_${i}`, `sfx/${i}.ogg`, { cooldown: 0 }));
    const sfxFiles = Object.fromEntries(sfx.map((_, i) => [`./audio/sfx/${i}.ogg`, { duration: 2, channels: 2 }]));
    // one 2 s stereo buffer at 48 kHz = 768 000 bytes; budget for two of them
    const rig = createRig({ manifest: [...manifest, ...sfx], files: { ...files, ...sfxFiles }, bus: { bufferBudgetBytes: 1.6 * MB } });
    await rig.start();

    for (const id of ['music_hub', 'music_region', 'music_boss', 'music_combat']) {
      rig.bus.music(id, 0.1);
      await flush();
      rig.ctx.advance(0.3);
    }
    let stats = rig.bus.stats().buffers;
    expect(stats?.musicEntries).toBe(2);
    // 2 tracks * seconds * 48000 Hz * 2 channels * 4 bytes
    expect(stats?.musicBytes).toBe((50 + 40) * 48000 * 2 * 4);

    // going back to a track that was evicted decodes it again
    const decodes = rig.ctx.decodeCalls;
    rig.bus.music('music_hub', 0.1);
    await flush();
    expect(rig.ctx.decodeCalls).toBe(decodes + 1);
    // going back to one that is still cached does not
    rig.ctx.advance(0.3);
    rig.bus.music('music_combat', 0.1);
    await flush();
    expect(rig.ctx.decodeCalls).toBe(decodes + 1);

    for (let i = 0; i < 6; i++) {
      rig.bus.play(`sfx_${i}`);
      await flush();
      rig.ctx.advance(2.5);
    }
    stats = rig.bus.stats().buffers;
    expect(stats?.entries).toBe(2 + 2); // two music + two sfx buffers fit the budget
    expect(stats?.evictions).toBeGreaterThanOrEqual(4);
    // the most recently used sfx is still cached (plays instantly), an evicted one is fetched again
    const fetches = rig.fetch.calls.length;
    rig.bus.play('sfx_5');
    expect(rig.fetch.calls.length).toBe(fetches);
    rig.bus.play('sfx_0');
    expect(rig.fetch.calls.length).toBe(fetches + 1);
  });
});

describe('audio bus: voice lines', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function track(p: Promise<void>): { done: boolean } {
    const state = { done: false };
    void p.then(() => (state.done = true));
    return state;
  }

  it('resolves after fallbackSeconds when no file exists (dialog pacing without voice-over)', async () => {
    const rig = createRig({ manifest, files });
    await rig.start();
    const line = track(rig.bus.voice('voice_not_recorded_yet', 2.5));
    await vi.advanceTimersByTimeAsync(2400);
    expect(line.done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(line.done).toBe(true);
    expect(rig.bus.missingEvents()).toEqual(['voice_not_recorded_yet']);
    expect(rig.ctx.playing().length).toBe(0);

    // undefined id (line without voice-over) paces the same way and is not recorded
    const silent = track(rig.bus.voice(undefined, 1));
    await vi.advanceTimersByTimeAsync(999);
    expect(silent.done).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(silent.done).toBe(true);
    expect(rig.bus.missingEvents()).toEqual(['voice_not_recorded_yet']);

    // zero fallback resolves right away
    const instant = track(rig.bus.voice('voice_not_recorded_yet', 0));
    await flush();
    expect(instant.done).toBe(true);
  });

  it('paces by fallbackSeconds before unlock and while the context is suspended', async () => {
    const rig = createRig({ manifest, files });
    await rig.bus.init('./');
    const before = track(rig.bus.voice('voice_line', 1.5)); // file exists, but audio is locked
    await vi.advanceTimersByTimeAsync(1499);
    expect(before.done).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(before.done).toBe(true);

    await rig.bus.unlock();
    rig.bus.suspend();
    const suspended = track(rig.bus.voice('voice_line', 1));
    await vi.advanceTimersByTimeAsync(1001);
    expect(suspended.done).toBe(true);
    expect(rig.ctx.playing().length).toBe(0);
  });

  it('plays the file, ducks music + ambience while it is audible and resolves when it ends', async () => {
    const rig = createRig({ manifest, files });
    await rig.start();
    rig.bus.setDucking(0.7);
    const line = track(rig.bus.voice('voice_line', 99));
    await flush();
    expect(rig.ctx.playingUrls()).toEqual(['./audio/voices/line.ogg']);
    expect(node(rig, 'musicDuck').gain.value).toBeCloseTo(0.3);
    expect(node(rig, 'ambientDuck').gain.value).toBeCloseTo(0.65);
    // changing the amount while a line plays applies immediately
    rig.bus.setDucking(0.5);
    expect(node(rig, 'musicDuck').gain.value).toBeCloseTo(0.5);

    rig.ctx.advance(2.9);
    await flush();
    expect(line.done).toBe(false);
    rig.ctx.advance(0.2); // the 3 s file ends
    await flush();
    expect(line.done).toBe(true);
    expect(node(rig, 'musicDuck').gain.value).toBe(1);
    expect(node(rig, 'ambientDuck').gain.value).toBe(1);
  });

  it('a new line stops the previous one; stopVoice() resolves the pending promise', async () => {
    const rig = createRig({ manifest, files });
    await rig.start();
    const first = track(rig.bus.voice('voice_line', 10));
    await flush();
    const second = track(rig.bus.voice('voice_other', 10));
    await flush();
    expect(first.done).toBe(true);
    expect(second.done).toBe(false);
    expect(rig.ctx.playingUrls()).toEqual(['./audio/voices/other.ogg']);
    expect(node(rig, 'musicDuck').gain.value).toBeCloseTo(0.4); // default ducking 0.6

    rig.bus.stopVoice();
    await flush();
    expect(second.done).toBe(true);
    expect(rig.ctx.playing().length).toBe(0);
    expect(node(rig, 'musicDuck').gain.value).toBe(1);

    // pure pacing is stoppable too
    const paced = track(rig.bus.voice(undefined, 30));
    rig.bus.stopVoice();
    await flush();
    expect(paced.done).toBe(true);
  });

  it('falls back to the pacing time when the voice file cannot be loaded', async () => {
    const rig = createRig({ manifest, files }); // voices/broken.ogg does not exist -> 404
    await rig.start();
    const line = track(rig.bus.voice('voice_broken', 2));
    await flush();
    expect(line.done).toBe(false);
    await vi.advanceTimersByTimeAsync(1900);
    expect(line.done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(line.done).toBe(true);
    expect(node(rig, 'musicDuck').gain.value).toBe(1);
  });

  it('resolves through the safety timer if the ended event never arrives (interruption)', async () => {
    const rig = createRig({ manifest, files });
    await rig.start();
    const line = track(rig.bus.voice('voice_line', 1));
    await flush();
    expect(rig.ctx.playing().length).toBe(1);
    rig.ctx.setState('interrupted'); // audio clock stops, `ended` never fires
    rig.ctx.resumeMode = 'reject';
    await vi.advanceTimersByTimeAsync(3000 + 800);
    expect(line.done).toBe(true);
  });
});
