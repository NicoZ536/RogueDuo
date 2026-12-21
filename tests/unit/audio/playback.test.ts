import { describe, expect, it } from 'vitest';
import { flush, type FakeGain, type FakeNode, type FakePanner, type FakeSource } from './helpers/fakeAudio';
import { createRig, ev, SETTINGS } from './helpers/setup';

/** Walk source -> slot gain -> panner. */
function chainOf(src: FakeSource): { gain: FakeGain; pan: FakePanner; dest: FakeNode } {
  const gain = src.outputs[0] as FakeGain;
  const pan = gain.outputs[0] as FakePanner;
  return { gain, pan, dest: pan.outputs[0] as FakeNode };
}

describe('audio bus: manifest and missing events', () => {
  it('tolerates a missing manifest (404) and records requested ids as missing', async () => {
    const rig = createRig(); // manifest undefined -> 404
    await expect(rig.bus.init('./')).resolves.toBeUndefined();
    expect(rig.fetch.calls).toEqual(['./audio/manifest.json']);
    await rig.bus.unlock();

    expect(rig.bus.has('sfx_hit_fire')).toBe(false);
    rig.bus.play('sfx_hit_fire', { x: 3, y: 4, volume: 0.5, pitchVar: 0.1 });
    rig.bus.play('ui_confirm');
    rig.bus.music('music_hub', 1);
    rig.bus.musicOverlay('music_combat_aschelande');
    rig.bus.ambient('ambient_hub');
    rig.bus.music(null);
    rig.bus.musicOverlay(null);
    rig.bus.ambient(null);
    void rig.bus.voice('voice_nharos_intro_01', 0);
    await flush();

    expect(rig.bus.missingEvents()).toEqual(['ambient_hub', 'music_combat_aschelande', 'music_hub', 'sfx_hit_fire', 'ui_confirm', 'voice_nharos_intro_01']);
    // nothing but the unlock kick was ever started, no oscillators, no file requests
    expect(rig.ctx.playing().length).toBe(0);
    expect(rig.ctx.oscillators.length).toBe(0);
    expect(rig.fetch.calls.length).toBe(1);
  });

  it('tolerates invalid JSON, an empty array and broken entries', async () => {
    const invalid = createRig({ manifest: 'invalid' });
    await expect(invalid.bus.init('./')).resolves.toBeUndefined();
    expect(invalid.bus.events().length).toBe(0);

    const empty = createRig({ manifest: [] });
    await empty.bus.init('./');
    expect(empty.bus.events().length).toBe(0);

    const messy = createRig({
      manifest: { version: 1, events: [null, 42, { category: 'sfx' }, { id: 'sfx_ok', files: 'sfx/ok.ogg' }, { id: 'ui_tick', category: 'nonsense', files: ['a.ogg', 7, ''] }, { id: 'sfx_nofile', category: 'sfx', files: [] }] },
    });
    await messy.bus.init('./');
    expect(messy.bus.events().map((e) => e.id).sort()).toEqual(['sfx_nofile', 'sfx_ok', 'ui_tick']);
    expect(messy.bus.has('sfx_ok')).toBe(true);
    expect(messy.bus.has('ui_tick')).toBe(true);
    expect(messy.bus.events().find((e) => e.id === 'ui_tick')?.category).toBe('ui');
    // an entry without files is known but not playable
    expect(messy.bus.has('sfx_nofile')).toBe(false);
    messy.bus.play('sfx_nofile');
    expect(messy.bus.missingEvents()).toEqual(['sfx_nofile']);
    expect(messy.bus.manifestProblems().length).toBeGreaterThan(0);
  });

  it('accepts the app base, the audio directory or the manifest URL in init()', async () => {
    for (const [base, manifestUrl, fileUrl] of [
      ['./', './audio/manifest.json', './audio/sfx/hit.ogg'],
      ['/RogueDuo/', '/RogueDuo/audio/manifest.json', '/RogueDuo/audio/sfx/hit.ogg'],
      ['./audio', './audio/manifest.json', './audio/sfx/hit.ogg'],
      ['https://cdn.example/a/audio/manifest.json', 'https://cdn.example/a/audio/manifest.json', 'https://cdn.example/a/audio/sfx/hit.ogg'],
    ] as const) {
      const rig = createRig({ manifest: [ev('sfx_hit', 'sfx/hit.ogg')], files: { [fileUrl]: 0.2 } });
      await rig.bus.init(base);
      await rig.bus.unlock();
      rig.bus.play('sfx_hit');
      await flush();
      expect(rig.fetch.calls[0]).toBe(manifestUrl);
      expect(rig.ctx.playingUrls()).toEqual([fileUrl]);
    }
  });

  it('a file that fails to load is a silent no-op and is not requested again right away', async () => {
    const rig = createRig({ manifest: [ev('sfx_gone', 'sfx/gone.ogg'), ev('sfx_bad', 'sfx/bad.ogg')], files: { './audio/sfx/bad.ogg': 0 } });
    await rig.start();
    for (let i = 0; i < 5; i++) {
      rig.bus.play('sfx_gone');
      rig.bus.play('sfx_bad');
      await flush();
      rig.ctx.advance(0.1);
    }
    expect(rig.ctx.playing().length).toBe(0);
    expect(rig.fetch.calls.filter((u) => u.endsWith('gone.ogg')).length).toBe(1);
    expect(rig.fetch.calls.filter((u) => u.endsWith('bad.ogg')).length).toBe(1);
    expect(rig.bus.failedFiles()).toEqual(['./audio/sfx/bad.ogg', './audio/sfx/gone.ogg']);
    // retried after the cool-down
    rig.clock.t += 31;
    rig.bus.play('sfx_gone');
    await flush();
    expect(rig.fetch.calls.filter((u) => u.endsWith('gone.ogg')).length).toBe(2);
  });

  it('placeholderTones: one synthesised blip per missing event, distinct per category and id', async () => {
    const rig = createRig();
    await rig.start();
    rig.bus.setVolumes({ ...SETTINGS, placeholderTones: true });
    rig.bus.play('ui_confirm');
    rig.bus.play('ui_back');
    rig.bus.play('sfx_hit_fire');
    rig.bus.music('music_hub');
    rig.bus.ambient('ambient_hub');
    void rig.bus.voice('voice_ilm_01', 0);
    const osc = rig.ctx.oscillators;
    expect(osc.length).toBe(6);
    expect(osc.every((o) => o.started)).toBe(true);
    // different events of one category differ in pitch; categories sit in different registers
    expect(osc[0]?.frequency.history[0]?.value).not.toBe(osc[1]?.frequency.history[0]?.value);
    expect(osc[0]?.frequency.history[0]?.value).toBeGreaterThan(600);
    expect(osc[3]?.frequency.history[0]?.value).toBeLessThan(250);
    // blips are routed through their category gain (volume sliders apply)
    expect((osc[0]?.outputs[0] as FakeGain).outputs[0]).toBe(rig.ctx.gains[5]); // ui
    expect((osc[2]?.outputs[0] as FakeGain).outputs[0]).toBe(rig.ctx.gains[2]); // sfx
    expect((osc[3]?.outputs[0] as FakeGain).outputs[0]).toBe(rig.ctx.gains[1]); // music
    expect(rig.bus.stats().placeholderBlips).toBe(6);
    // still recorded as missing
    expect(rig.bus.missingEvents().length).toBe(6);
  });
});

describe('audio bus: volume routing', () => {
  const manifest = [ev('sfx_hit', 'sfx/hit.ogg'), ev('ui_select', 'ui/select.ogg'), ev('music_hub', 'music/hub.ogg'), ev('ambient_hub', 'ambient/hub.ogg'), ev('voice_a', 'voices/a.ogg')];
  const files = { './audio/sfx/hit.ogg': 0.3, './audio/ui/select.ogg': 0.1, './audio/music/hub.ogg': 60, './audio/ambient/hub.ogg': 30, './audio/voices/a.ogg': 2 };

  /** Category gain nodes in creation order of createMixGraph: master, music, sfx, voice, ambient, ui. */
  function mixer(rig: ReturnType<typeof createRig>): Record<'master' | 'music' | 'sfx' | 'voice' | 'ambient' | 'ui', FakeGain> {
    const g = rig.ctx.gains;
    return { master: g[0] as FakeGain, music: g[1] as FakeGain, sfx: g[2] as FakeGain, voice: g[3] as FakeGain, ambient: g[4] as FakeGain, ui: g[5] as FakeGain };
  }

  it('applies AudioSettings to the category gains (also when set before the context exists)', async () => {
    const rig = createRig({ manifest, files });
    rig.bus.setVolumes({ ...SETTINGS, master: 0.5, music: 0.25, sfx: 0.75, voice: 1, ambient: 0.1 });
    await rig.start();
    const m = mixer(rig);
    expect(m.master.gain.value).toBe(0.5);
    expect(m.music.gain.value).toBe(0.25);
    expect(m.sfx.gain.value).toBe(0.75);
    expect(m.ui.gain.value).toBe(0.75); // ui follows the sfx slider
    expect(m.voice.gain.value).toBe(1);
    expect(m.ambient.gain.value).toBe(0.1);

    rig.bus.setVolumes({ ...SETTINGS, master: 2, music: -1, sfx: 0.2, voice: 0.3, ambient: Number.NaN });
    expect(m.master.gain.value).toBe(1); // clamped
    expect(m.music.gain.value).toBe(0);
    expect(m.sfx.gain.value).toBe(0.2);
    expect(m.ui.gain.value).toBe(0.2);
    expect(m.voice.gain.value).toBe(0.3);
    expect(m.ambient.gain.value).toBe(0);
    // every category ends in master -> destination
    for (const key of ['music', 'sfx', 'voice', 'ambient', 'ui'] as const) expect(m[key].reaches(m.master)).toBe(true);
    expect(m.master.reaches(rig.ctx.destination)).toBe(true);
  });

  it('routes every kind of sound through its own category gain', async () => {
    const rig = createRig({ manifest, files });
    await rig.start();
    const m = mixer(rig);
    rig.bus.play('sfx_hit');
    rig.bus.play('ui_select');
    rig.bus.music('music_hub', 0);
    rig.bus.ambient('ambient_hub', 0);
    void rig.bus.voice('voice_a', 5);
    await flush();
    const byUrl = new Map(rig.ctx.playing().map((s) => [s.buffer?.url, s]));
    const reach = (url: string, node: FakeNode): boolean => (byUrl.get(url) as FakeSource).reaches(node);
    const cats = ['music', 'sfx', 'voice', 'ambient', 'ui'] as const;
    const expectOnly = (url: string, cat: (typeof cats)[number]): void => {
      for (const c of cats) expect(reach(url, m[c]), `${url} -> ${c}`).toBe(c === cat);
    };
    expectOnly('./audio/sfx/hit.ogg', 'sfx');
    expectOnly('./audio/ui/select.ogg', 'ui');
    expectOnly('./audio/music/hub.ogg', 'music');
    expectOnly('./audio/ambient/hub.ogg', 'ambient');
    expectOnly('./audio/voices/a.ogg', 'voice');
  });

  it('per-event volume, PlayOptions.volume, panning and distance attenuation', async () => {
    const rig = createRig({ manifest: [ev('sfx_hit', 'sfx/hit.ogg', { volume: 0.5, cooldown: 0 })], files });
    await rig.start();
    rig.bus.setListener(10, 10);
    rig.bus.play('sfx_hit'); // decode on demand
    await flush();
    const first = rig.ctx.playing()[0] as FakeSource;
    expect(chainOf(first).gain.gain.value).toBeCloseTo(0.5);
    expect(chainOf(first).pan.pan.value).toBe(0);

    const playAt = (x: number, y: number, volume = 1): FakeSource | undefined => {
      const before = rig.ctx.sources.length;
      rig.ctx.advance(0.01);
      rig.bus.play('sfx_hit', { x, y, volume });
      return rig.ctx.sources[before];
    };
    const near = playAt(12, 10, 0.5) as FakeSource; // 2 m to the right: full volume, slightly right
    expect(chainOf(near).gain.gain.value).toBeCloseTo(0.25);
    expect(chainOf(near).pan.pan.value).toBeGreaterThan(0);
    expect(chainOf(near).pan.pan.value).toBeLessThan(0.3);

    const left = playAt(-10, 10) as FakeSource; // 20 m to the left: attenuated, hard left
    expect(chainOf(left).gain.gain.value).toBeLessThan(0.1);
    expect(chainOf(left).gain.gain.value).toBeGreaterThan(0);
    expect(chainOf(left).pan.pan.value).toBeCloseTo(-0.8);

    const mid = playAt(10, 22) as FakeSource; // 12 m away straight ahead: quieter than near, centred
    expect(chainOf(mid).gain.gain.value).toBeLessThan(0.5);
    expect(chainOf(mid).gain.gain.value).toBeGreaterThan(chainOf(left).gain.gain.value);
    expect(chainOf(mid).pan.pan.value).toBe(0);

    expect(playAt(60, 10)).toBeUndefined(); // out of earshot: not even started
  });

  it('pitch variance and random file variation without immediate repeats', async () => {
    const rolls = [0.0, 0.99, 0.5, 0.0, 0.0, 0.0, 0.0, 0.0, 0.99, 0.99, 0.99, 0.99];
    let i = 0;
    const rig = createRig({
      manifest: [ev('sfx_swing', ['sfx/a.ogg', 'sfx/b.ogg', 'sfx/c.ogg'], { cooldown: 0 })],
      files: { './audio/sfx/a.ogg': 0.2, './audio/sfx/b.ogg': 0.2, './audio/sfx/c.ogg': 0.2 },
      random: () => rolls[i++ % rolls.length] as number,
    });
    await rig.start();
    const urls: string[] = [];
    const rates: number[] = [];
    for (let n = 0; n < 6; n++) {
      const before = rig.ctx.sources.length;
      rig.bus.play('sfx_swing', { pitchVar: 0.1 });
      await flush();
      const src = rig.ctx.sources[before] as FakeSource;
      urls.push(src.buffer?.url ?? '');
      rates.push(src.playbackRate.value);
      rig.ctx.advance(0.3);
    }
    for (let n = 1; n < urls.length; n++) expect(urls[n]).not.toBe(urls[n - 1]);
    expect(new Set(urls).size).toBeGreaterThan(1);
    for (const r of rates) {
      expect(r).toBeGreaterThanOrEqual(0.9);
      expect(r).toBeLessThanOrEqual(1.1);
    }
    expect(new Set(rates).size).toBeGreaterThan(1);
  });
});

describe('audio bus: polyphony', () => {
  it('limits simultaneous instances per event (oldest instance is replaced)', async () => {
    const rig = createRig({ manifest: [ev('sfx_hit', 'sfx/hit.ogg', { maxVoices: 3, cooldown: 0 })], files: { './audio/sfx/hit.ogg': 1 } });
    await rig.start();
    rig.bus.play('sfx_hit');
    await flush();
    const started: FakeSource[] = [rig.ctx.playing()[0] as FakeSource];
    for (let n = 0; n < 7; n++) {
      rig.ctx.advance(0.02);
      const before = rig.ctx.sources.length;
      rig.bus.play('sfx_hit');
      started.push(rig.ctx.sources[before] as FakeSource);
      rig.ctx.advance(0.02); // lets the stolen voice reach its stop time
      expect(rig.ctx.playing().length).toBeLessThanOrEqual(3);
    }
    expect(rig.ctx.playing().length).toBe(3);
    // the three newest survive
    expect(rig.ctx.playing()).toEqual(started.slice(-3));
    expect(rig.bus.stats().oneShots?.stolen).toBe(5);
  });

  it('enforces the global limit: drops the quietest voice, or the new sound if it is the quietest', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const manifest = ids.map((n) => ev(`sfx_${n}`, `sfx/${n}.ogg`));
    const files = Object.fromEntries(ids.map((n) => [`./audio/sfx/${n}.ogg`, 2]));
    const rig = createRig({ manifest, files, bus: { maxVoices: 4 } });
    await rig.start();
    await rig.bus.preload(ids.map((n) => `sfx_${n}`));

    rig.bus.play('sfx_a', { volume: 0.9 });
    rig.bus.play('sfx_b', { volume: 0.2 });
    rig.bus.play('sfx_c', { volume: 0.6 });
    rig.bus.play('sfx_d', { volume: 0.7 });
    expect(rig.ctx.playingUrls().length).toBe(4);

    // quieter than everything that is playing: dropped
    rig.bus.play('sfx_e', { volume: 0.1 });
    rig.ctx.advance(0.05);
    expect(rig.ctx.playingUrls().sort()).toEqual(['./audio/sfx/a.ogg', './audio/sfx/b.ogg', './audio/sfx/c.ogg', './audio/sfx/d.ogg']);

    // louder: replaces the quietest voice (b)
    rig.bus.play('sfx_f', { volume: 0.8 });
    rig.ctx.advance(0.05);
    expect(rig.ctx.playingUrls().sort()).toEqual(['./audio/sfx/a.ogg', './audio/sfx/c.ogg', './audio/sfx/d.ogg', './audio/sfx/f.ogg']);
    expect(rig.bus.stats().oneShots).toMatchObject({ active: 4, slots: 4, stolen: 1 });

    // voices free their slot when they end
    rig.ctx.advance(3);
    expect(rig.ctx.playing().length).toBe(0);
    expect(rig.bus.stats().oneShots?.active).toBe(0);
  });

  it('collapses identical events inside the retrigger window and drops sounds that decode too late', async () => {
    const rig = createRig({ manifest: [ev('sfx_hit', 'sfx/hit.ogg'), ev('sfx_slow', 'sfx/slow.ogg')], files: { './audio/sfx/hit.ogg': 0.5, './audio/sfx/slow.ogg': 0.5 } });
    await rig.start();
    await rig.bus.preload(['sfx_hit']);
    for (let n = 0; n < 30; n++) rig.bus.play('sfx_hit'); // 30 hits in the same frame
    expect(rig.ctx.playing().length).toBe(1);
    rig.ctx.advance(0.05);
    rig.bus.play('sfx_hit');
    expect(rig.ctx.playing().length).toBe(2);

    // first play of an uncached sound: the buffer arrives 0.4 s later -> dropped, but cached for next time
    rig.bus.play('sfx_slow');
    rig.ctx.advance(0.4);
    await flush();
    expect(rig.ctx.playingUrls()).not.toContain('./audio/sfx/slow.ogg');
    rig.bus.play('sfx_slow');
    expect(rig.ctx.playingUrls()).toContain('./audio/sfx/slow.ogg');
    expect(rig.bus.stats().oneShots?.late).toBe(1);
  });
});
