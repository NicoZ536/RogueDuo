import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudioBus } from '@/audio/bus';
import { flush } from './helpers/fakeAudio';
import { createRig, ev, SETTINGS } from './helpers/setup';

describe('audio bus: context lifecycle and unlock', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates the AudioContext lazily and unlocks inside unlock()', async () => {
    const rig = createRig();
    await rig.bus.init('./');
    rig.bus.play('ui_select');
    rig.bus.music('music_hub');
    expect(rig.created).toBe(0);
    expect(rig.bus.unlocked).toBe(false);
    expect(rig.bus.stats().state).toBe('none');

    const p = rig.bus.unlock();
    // resume() must have been called synchronously (inside the user gesture)
    expect(rig.created).toBe(1);
    expect(rig.ctx.resumeCalls).toBe(1);
    // the classic iOS silent-buffer kick was started as well
    expect(rig.ctx.sources.length).toBe(1);
    await p;
    expect(rig.bus.unlocked).toBe(true);
    expect(rig.ctx.state).toBe('running');

    // safe to call repeatedly: no second context, no further resume
    await rig.bus.unlock();
    await rig.bus.unlock();
    expect(rig.created).toBe(1);
    expect(rig.ctx.resumeCalls).toBe(1);
  });

  it('never blocks when the browser keeps resume() pending (no gesture)', async () => {
    const rig = createRig({ onContext: (ctx) => (ctx.resumeMode = 'pending') });
    let resolved = false;
    void rig.bus.unlock().then(() => (resolved = true));
    await flush();
    expect(resolved).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(resolved).toBe(true);
    expect(rig.bus.unlocked).toBe(false);

    // a later real gesture succeeds
    rig.ctx.resumeMode = 'ok';
    rig.doc.dispatch('pointerup');
    await flush();
    expect(rig.bus.unlocked).toBe(true);
  });

  it('resolves when resume() rejects and when no AudioContext can be created', async () => {
    const rejecting = createRig({ onContext: (ctx) => (ctx.resumeMode = 'reject') });
    await expect(rejecting.bus.unlock()).resolves.toBeUndefined();
    expect(rejecting.bus.unlocked).toBe(false);

    let attempts = 0;
    const broken = createAudioBus({
      createContext: () => {
        attempts++;
        throw new Error('no web audio');
      },
      fetch: null,
      doc: null,
    });
    await expect(broken.unlock()).resolves.toBeUndefined();
    expect(broken.unlocked).toBe(false);
    // everything stays a silent no-op
    broken.play('sfx_hit');
    broken.music('music_hub');
    broken.musicOverlay('music_combat');
    broken.ambient('ambient_hub');
    broken.setVolumes(SETTINGS);
    broken.suspend();
    broken.resume();
    await expect(broken.voice('voice_x', 0)).resolves.toBeUndefined();
    for (let i = 0; i < 5; i++) await broken.unlock();
    expect(attempts).toBe(3); // gives up after three failed attempts
  });

  it('the built-in gesture listener unlocks without an explicit unlock() call', async () => {
    const rig = createRig();
    expect(rig.doc.listenerCount('touchend')).toBe(1);
    expect(rig.doc.listenerCount('click')).toBe(1);
    rig.doc.dispatch('touchend');
    await flush();
    expect(rig.created).toBe(1);
    expect(rig.bus.unlocked).toBe(true);
    // further gestures are cheap no-ops while running
    rig.doc.dispatch('click');
    rig.doc.dispatch('keydown');
    expect(rig.ctx.resumeCalls).toBe(1);
  });

  it("recovers from the iOS 'interrupted' state: auto-resume, then on the next gesture", async () => {
    const rig = createRig();
    await rig.start();
    expect(rig.ctx.resumeCalls).toBe(1);

    // phone call: the context is interrupted; the bus tries to resume on its own
    rig.ctx.setState('interrupted');
    await flush();
    expect(rig.ctx.resumeCalls).toBe(2);
    expect(rig.ctx.state).toBe('running');

    // iOS refuses the automatic resume: the next touch brings audio back
    rig.clock.t += 5;
    rig.ctx.resumeMode = 'reject';
    rig.ctx.setState('interrupted');
    await flush();
    expect(rig.ctx.state).toBe('interrupted');
    rig.ctx.resumeMode = 'ok';
    rig.doc.dispatch('touchend');
    await flush();
    expect(rig.ctx.state).toBe('running');
  });

  it('suspends in the background when muteInBackground is set and resumes on return', async () => {
    const rig = createRig();
    await rig.start();
    rig.bus.setVolumes({ ...SETTINGS, muteInBackground: true });

    rig.doc.setVisibility('hidden');
    expect(rig.ctx.state).toBe('suspended');
    expect(rig.ctx.suspendCalls).toBe(1);

    rig.doc.setVisibility('visible');
    await flush();
    expect(rig.ctx.state).toBe('running');

    // without the setting the bus leaves the context alone
    rig.bus.setVolumes({ ...SETTINGS, muteInBackground: false });
    rig.doc.setVisibility('hidden');
    expect(rig.ctx.state).toBe('running');
    expect(rig.ctx.suspendCalls).toBe(1);
    rig.doc.setVisibility('visible');
  });

  it('re-resumes on visibilitychange when the OS suspended the context meanwhile', async () => {
    const rig = createRig();
    await rig.start();
    rig.bus.setVolumes({ ...SETTINGS, muteInBackground: false });
    rig.doc.setVisibility('hidden');
    // the OS interrupts audio while we are hidden; nothing happens until we are visible again
    const before = rig.ctx.resumeCalls;
    rig.ctx.setState('interrupted');
    expect(rig.ctx.resumeCalls).toBe(before);
    rig.doc.setVisibility('visible');
    await flush();
    expect(rig.ctx.state).toBe('running');
  });

  it('suspend() / resume() control the context and one-shots are dropped while suspended', async () => {
    const rig = createRig({ manifest: [ev('sfx_hit', 'sfx/hit.ogg')], files: { './audio/sfx/hit.ogg': 0.2 } });
    await rig.start();
    rig.bus.suspend();
    expect(rig.ctx.state).toBe('suspended');
    rig.bus.play('sfx_hit');
    await flush();
    expect(rig.ctx.playing().length).toBe(0);
    // a gesture must not override an explicit suspend
    rig.doc.dispatch('touchend');
    await flush();
    expect(rig.ctx.state).toBe('suspended');

    rig.bus.resume();
    await flush();
    expect(rig.ctx.state).toBe('running');
    rig.bus.play('sfx_hit');
    await flush();
    expect(rig.ctx.playing().length).toBe(1);
  });

  it('dispose() removes listeners and closes the context', async () => {
    const rig = createRig();
    await rig.start();
    rig.bus.dispose();
    expect(rig.ctx.closed).toBe(true);
    expect(rig.doc.listenerCount('visibilitychange')).toBe(0);
    expect(rig.doc.listenerCount('touchend')).toBe(0);
    // calls after dispose are harmless
    rig.bus.play('sfx_hit');
    await expect(rig.bus.unlock()).resolves.toBeUndefined();
  });
});
