/** Prologue on a fresh campaign, start of Ewige Finsternis, and the cycle counter. */
import { describe, expect, it } from 'vitest';
import '@/data';
import { DB } from '@/data/registry';
import { createGameSim } from '@/sim';
import type { SimEvent } from '@/sim/api';
import { applyProgress, createCampaign, createLootService, createProfile, setActiveClass, buildLoadout, toCampaignView } from '@/meta';
import { setFlag } from '@/meta/campaign';

function run(flags: string[], hubStory = true): { events: SimEvent[]; cutscene: string | null } {
  const p = createProfile('Test');
  setActiveClass(p, 'vernichter');
  p.campaign.flags.push(...flags);
  const sim = createGameSim({ seed: 1, players: [buildLoadout(p, 'vernichter')], campaign: toCampaignView(p.campaign), loot: createLootService(), hubStory });
  const events: SimEvent[] = [];
  for (let i = 0; i < 10; i++) sim.step();
  const cutscene = sim.run.cutscene;
  // skip whatever plays; decisions are not part of these scenes
  for (let i = 0; i < 60 * 30; i++) {
    if (sim.run.cutscene) sim.command(0, { c: 'cutsceneDone', id: sim.run.cutscene });
    else if (sim.run.dialog) sim.command(0, { c: 'dialogNext' });
    sim.step();
    sim.drainEvents(events);
  }
  expect(sim.run.phase).toBe('idle');
  return { events, cutscene };
}
const setFlags = (ev: SimEvent[]): string[] => ev.flatMap((e) => (e.t === 'progress' && e.ev.p === 'flag' ? [e.ev.flag] : []));

describe('hub story', () => {
  it('plays the prologue once on a fresh campaign', () => {
    const first = run([]);
    expect(first.cutscene).toBe('cs_prolog');
    expect(setFlags(first.events)).toContain('story_prolog_seen');
    expect(run(['story_prolog_seen']).cutscene).toBeNull();
  });
  it('opens Ewige Finsternis after the finale, once', () => {
    expect(run(['story_prolog_seen', 'ngplus_unlocked']).cutscene).toBe('cs_ngplus_intro');
    expect(run(['story_prolog_seen', 'ngplus_unlocked', 'story_ngplus_intro_seen']).cutscene).toBeNull();
  });
  it('stays silent for tools and tests', () => {
    expect(run([], false).cutscene).toBeNull();
  });
});

describe('Ewige Finsternis cycles', () => {
  it('starts with the unlock flag and advances with every final boss kill inside it', () => {
    const c = createCampaign('a');
    setFlag(c, 'ngplus_unlocked');
    expect(c.ngPlusLevel).toBe(1);
    const p = createProfile('Test');
    p.campaign = c;
    const last = [...DB.regions.all()].sort((a, b) => b.order - a.order)[0]!;
    applyProgress(p, { p: 'boss', boss: last.boss, difficulty: 4, ngPlus: true });
    expect(p.campaign.ngPlusLevel).toBe(2);
    applyProgress(p, { p: 'boss', boss: 'boss_malgrath', difficulty: 4, ngPlus: true });
    expect(p.campaign.ngPlusLevel).toBe(2);
  });
});
