import { beforeAll, describe, expect, it } from 'vitest';
import { canonicalCampaign, createCampaign, difficultyUnlocked, expeditionAvailable, mergeCampaigns, refreshDifficulties, regionCompleted, regionUnlocked, setFlag, toCampaignView } from '@/meta/campaign';
import { DB } from '@/data/registry';
import type { CampaignState, QuestState } from '@/save/schema';
import { HUB_BUILDING_IDS } from '@/shared/ids';
import { Rng } from '@/shared/rng';
import { registerFixtures } from './fixtures';

const POOL = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function subset(rng: Rng, prefix: string): string[] {
  return rng.shuffle(POOL.filter(() => rng.chance(0.5)).map((x) => prefix + x));
}
function numbers(rng: Rng, prefix: string, max: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of POOL) if (rng.chance(0.5)) out[prefix + k] = rng.int(0, max);
  return out;
}

/** Random but plausible campaign (unsorted lists, overlapping keys, conflicting decisions). */
function randomCampaign(rng: Rng): CampaignState {
  const c = createCampaign('camp-' + rng.int(0, 5));
  c.flags = subset(rng, 'flag_');
  c.lore = subset(rng, 'lore_');
  c.seenEvents = subset(rng, 'ev_');
  c.seenCutscenes = subset(rng, 'cs_');
  c.expeditions = subset(rng, 'exp_');
  c.difficulties = subset(rng, 'diff_');
  c.trophies = subset(rng, 'trophy_');
  for (const b of HUB_BUILDING_IDS) c.hubLevels[b] = rng.int(0, 5);
  c.bestiary = numbers(rng, 'enemy_', 500);
  c.bossKills = numbers(rng, 'boss_', 4);
  c.ngPlusLevel = rng.int(0, 2);
  for (const k of POOL) {
    if (!rng.chance(0.4)) continue;
    c.decisions['decision_' + k] = rng.pick(['spare', 'kill', 'flee']);
    if (rng.chance(0.7)) (c.decisionRevs ??= {})['decision_' + k] = rng.int(1, 3);
  }
  const pactTalents: Record<string, number> = {};
  for (const k of POOL.slice(0, 4)) if (rng.chance(0.5)) pactTalents['co_' + k] = rng.int(1, 3);
  c.pact = { level: rng.int(1, 6), xp: rng.int(0, 300), talents: pactTalents, bonusPoints: rng.int(0, 2), rev: rng.int(0, 3) };
  for (const k of POOL) {
    if (!rng.chance(0.6)) continue;
    const q: QuestState = { progress: [rng.int(0, 5), rng.int(0, 5)], state: rng.pick(['active', 'ready', 'done']) };
    if (rng.chance(0.4)) q.times = rng.int(0, 3);
    c.quests['q_' + k] = q;
  }
  c.stats = { expeditions: rng.int(0, 50), successes: rng.int(0, 50), synergies: rng.int(0, 500), revives: rng.int(0, 50), fastestBoss: numbers(rng, 'boss_', 900) };
  return c;
}

beforeAll(() => registerFixtures());

describe('mergeCampaigns laws', () => {
  it('is commutative, associative and idempotent (300 random triples)', () => {
    const rng = new Rng(4242);
    for (let i = 0; i < 300; i++) {
      const a = randomCampaign(rng);
      const b = randomCampaign(rng);
      const c = randomCampaign(rng);
      const ab = mergeCampaigns(a, b);
      expect(mergeCampaigns(b, a), 'commutative').toEqual(ab);
      expect(mergeCampaigns(mergeCampaigns(a, b), c), 'associative').toEqual(mergeCampaigns(a, mergeCampaigns(b, c)));
      expect(mergeCampaigns(ab, ab), 'idempotent').toEqual(ab);
      expect(mergeCampaigns(a, a), 'idempotent on raw input').toEqual(canonicalCampaign(a));
      // merging again with either input changes nothing (absorption)
      expect(mergeCampaigns(ab, a)).toEqual(ab);
      expect(mergeCampaigns(ab, b)).toEqual(ab);
    }
  });

  it('produces the same JSON regardless of merge order (stable for checksums)', () => {
    const rng = new Rng(7);
    for (let i = 0; i < 50; i++) {
      const a = randomCampaign(rng);
      const b = randomCampaign(rng);
      const c = randomCampaign(rng);
      const x = mergeCampaigns(mergeCampaigns(a, b), c);
      const y = mergeCampaigns(mergeCampaigns(c, b), a);
      expect(x.flags).toEqual(y.flags);
      expect(JSON.stringify(x.flags)).toBe(JSON.stringify(y.flags));
      expect(JSON.stringify(x.lore)).toBe(JSON.stringify(y.lore));
    }
  });

  it('does not modify its inputs', () => {
    const rng = new Rng(9);
    const a = randomCampaign(rng);
    const b = randomCampaign(rng);
    const a0 = JSON.stringify(a);
    const b0 = JSON.stringify(b);
    const m = mergeCampaigns(a, b);
    m.flags.push('x');
    m.pact.talents.zzz = 1;
    m.quests.q_new = { progress: [], state: 'active' };
    expect(JSON.stringify(a)).toBe(a0);
    expect(JSON.stringify(b)).toBe(b0);
  });
});

describe('mergeCampaigns rules', () => {
  const base = (id: string): CampaignState => createCampaign(id);

  it('unions lists, takes maxima and the smaller id', () => {
    const a = base('bbb');
    const b = base('aaa');
    a.flags = ['x', 'y'];
    b.flags = ['y', 'z'];
    a.lore = ['l1'];
    b.seenCutscenes = ['cs1'];
    a.expeditions = ['fw_exp1'];
    b.expeditions = ['fw_exp2'];
    a.difficulties = ['veteran'];
    b.trophies = ['t1'];
    a.hubLevels.smith = 3;
    b.hubLevels.smith = 2;
    b.hubLevels.trophy = 4;
    a.bestiary = { wolf: 10, hexe: 1 };
    b.bestiary = { wolf: 4, hirsch: 2 };
    a.bossKills = { boss_x: 1 };
    b.bossKills = { boss_x: 3 };
    a.ngPlusLevel = 1;
    a.stats = { expeditions: 5, successes: 2, synergies: 30, revives: 1, fastestBoss: { boss_x: 200, boss_y: 90 } };
    b.stats = { expeditions: 3, successes: 3, synergies: 10, revives: 4, fastestBoss: { boss_x: 150 } };
    const m = mergeCampaigns(a, b);
    expect(m.id).toBe('aaa');
    expect(m.flags).toEqual(['x', 'y', 'z']);
    expect(m.lore).toEqual(['l1']);
    expect(m.seenCutscenes).toEqual(['cs1']);
    expect(m.expeditions).toEqual(['fw_exp1', 'fw_exp2']);
    expect(m.difficulties).toEqual(['veteran']);
    expect(m.trophies).toEqual(['t1']);
    expect(m.hubLevels).toMatchObject({ smith: 3, trophy: 4, portal: 1 });
    expect(m.bestiary).toEqual({ wolf: 10, hexe: 1, hirsch: 2 });
    expect(m.bossKills).toEqual({ boss_x: 3 });
    expect(m.ngPlusLevel).toBe(1);
    expect(m.stats).toEqual({ expeditions: 5, successes: 3, synergies: 30, revives: 4, fastestBoss: { boss_x: 150, boss_y: 90 } });
  });

  it('keeps all decisions and resolves conflicts deterministically', () => {
    const a = base('a');
    const b = base('b');
    a.decisions = { wald: 'retten', koenig: 'verschonen' };
    b.decisions = { koenig: 'richten', hexe: 'bannen' };
    expect(mergeCampaigns(a, b).decisions).toEqual({ wald: 'retten', koenig: 'richten', hexe: 'bannen' });
  });

  it('merges the pact: highest level/xp, max bonus points, newest talent allocation', () => {
    const a = base('a');
    const b = base('b');
    a.pact = { level: 4, xp: 10, talents: { co_a: 3 }, bonusPoints: 0, rev: 2 };
    b.pact = { level: 4, xp: 80, talents: { co_b: 1 }, bonusPoints: 2, rev: 5 };
    expect(mergeCampaigns(a, b).pact).toEqual({ level: 4, xp: 80, talents: { co_b: 1 }, bonusPoints: 2, rev: 5 });
    // same revision: the allocation with more ranks wins
    b.pact.rev = 2;
    expect(mergeCampaigns(a, b).pact.talents).toEqual({ co_a: 3 });
    // a higher level wins even with less xp
    a.pact.level = 5;
    expect(mergeCampaigns(a, b).pact).toMatchObject({ level: 5, xp: 10 });
    // a respec (higher rev, fewer ranks) survives the merge
    b.pact = { level: 4, xp: 0, talents: {}, bonusPoints: 0, rev: 9 };
    expect(mergeCampaigns(a, b).pact.talents).toEqual({});
  });

  it('merges quest states by furthest progress', () => {
    const a = base('a');
    const b = base('b');
    a.quests = {
      q1: { progress: [3, 0], state: 'active' },
      q2: { progress: [5], state: 'ready' },
      q3: { progress: [1], state: 'active', times: 2 },
      q4: { progress: [9], state: 'active' },
    };
    b.quests = {
      q1: { progress: [1, 2], state: 'active' },
      q2: { progress: [5], state: 'done', times: 1 },
      q3: { progress: [2], state: 'ready', times: 1 },
      q5: { progress: [0], state: 'active' },
    };
    const m = mergeCampaigns(a, b).quests;
    expect(m.q1).toEqual({ progress: [3, 2], state: 'active' }); // per-objective maximum
    expect(m.q2).toEqual({ progress: [5], state: 'done', times: 1 }); // more completions / further state
    expect(m.q3).toEqual({ progress: [1], state: 'active', times: 2 }); // completion count beats state
    expect(m.q4).toEqual({ progress: [9], state: 'active' });
    expect(m.q5).toEqual({ progress: [0], state: 'active' });
  });
});

describe('campaign helpers', () => {
  it('creates a fresh campaign and a simulation view', () => {
    const c = createCampaign('c1');
    expect(c.pact).toEqual({ level: 1, xp: 0, talents: {}, bonusPoints: 0, rev: 0 });
    expect(Object.keys(c.hubLevels).sort()).toEqual([...HUB_BUILDING_IDS].sort());
    c.flags.push('f1');
    c.pact.talents.co_a = 2;
    c.lore.push('l1');
    c.seenEvents.push('e1');
    c.ngPlusLevel = 1;
    const view = toCampaignView(c);
    expect(view).toEqual({ flags: ['f1'], hubLevels: c.hubLevels, coopTalents: { co_a: 2 }, lore: ['l1'], seenEvents: ['e1'], ngPlusLevel: 1, seenCutscenes: [], decisions: {} });
    view.flags.push('x');
    view.coopTalents.co_a = 9;
    expect(c.flags).toEqual(['f1']); // the view is a copy
    expect(c.pact.talents.co_a).toBe(2);
    expect(setFlag(c, 'f1')).toBe(false);
    expect(setFlag(c, 'f2')).toBe(true);
  });

  it('answers region, expedition and difficulty availability from flags', () => {
    const c = createCampaign('c1');
    expect(regionUnlocked(c, 'fluesterwald')).toBe(true);
    expect(regionUnlocked(c, 'aschelande')).toBe(false);
    expect(regionUnlocked(c, 'frostkrone')).toBe(false); // not registered in the fixtures
    expect(expeditionAvailable(c, 'fluesterwald', 'fw_exp1')).toBe(true);
    expect(expeditionAvailable(c, 'fluesterwald', 'fw_exp2')).toBe(false);
    expect(expeditionAvailable(c, 'fluesterwald', 'nope')).toBe(false);
    expect(expeditionAvailable(c, 'aschelande', 'al_exp1')).toBe(false);
    setFlag(c, 'exp_fw_exp1_done');
    expect(expeditionAvailable(c, 'fluesterwald', 'fw_exp2')).toBe(true);
    setFlag(c, 'region_aschelande_unlocked');
    expect(expeditionAvailable(c, 'aschelande', 'al_exp1')).toBe(true);
    // free expeditions: portal feature + completed region
    expect(expeditionAvailable(c, 'fluesterwald', 'free')).toBe(false);
    setFlag(c, 'exp_fw_exp2_done');
    setFlag(c, 'exp_fw_exp3_done');
    expect(regionCompleted(c, 'fluesterwald')).toBe(true);
    expect(expeditionAvailable(c, 'fluesterwald', 'free')).toBe(false); // portal still level 1
    c.hubLevels.portal = 2;
    expect(expeditionAvailable(c, 'fluesterwald', 'free')).toBe(true);
    expect(expeditionAvailable(c, 'aschelande', 'free')).toBe(false);

    expect(difficultyUnlocked(c, 'wanderer')).toBe(true);
    expect(difficultyUnlocked(c, 'veteran')).toBe(false);
    expect(difficultyUnlocked(c, 'ewige_finsternis')).toBe(false);
    expect(difficultyUnlocked(c, 'unknown')).toBe(false);
    expect(refreshDifficulties(c)).toEqual(['wanderer']);
    setFlag(c, 'diff_veteran');
    setFlag(c, 'ngplus_unlocked');
    expect(refreshDifficulties(c).sort()).toEqual(['ewige_finsternis', 'veteran']);
    expect(c.difficulties.sort()).toEqual(['ewige_finsternis', 'veteran', 'wanderer']);
    expect(refreshDifficulties(c)).toEqual([]);
  });
});

describe('the option of a story decision that counts', () => {
  beforeAll(() => {
    if (DB.dialogs.has('t_dec')) return;
    DB.dialogs.add({ id: 't_dec', lines: [], choices: [{ text: 'A', setFlags: ['decision_t_b', 'ending_t_b'] }, { text: 'B', setFlags: ['decision_t_a', 'ending_t_a'] }] });
  });
  it('is the one chosen last, also when its flag was held before; both flags stay', () => {
    const c = createCampaign('x');
    expect(setFlag(c, 'decision_t_b')).toBe(true);
    setFlag(c, 'ending_t_b');
    setFlag(c, 'decision_t_a');
    expect(c.decisions).toEqual({ t_dec: 'decision_t_a' });
    expect(setFlag(c, 'decision_t_b')).toBe(false);
    expect(c.decisions).toEqual({ t_dec: 'decision_t_b' });
    expect(c.flags).toEqual(expect.arrayContaining(['decision_t_a', 'decision_t_b']));
  });
  it('reaches the simulation together with the cutscenes seen, as copies', () => {
    const c = createCampaign('x');
    c.seenCutscenes.push('cs_a');
    setFlag(c, 'decision_t_a');
    const v = toCampaignView(c);
    expect(v.decisions).toEqual({ t_dec: 'decision_t_a' });
    expect(v.seenCutscenes).toEqual(['cs_a']);
    v.seenCutscenes!.push('cs_b');
    expect(c.seenCutscenes).toEqual(['cs_a']);
  });
  it('two profiles that decided differently keep both flags and agree on one option', () => {
    const a = createCampaign('a');
    const b = createCampaign('b');
    setFlag(a, 'decision_t_a');
    setFlag(b, 'decision_t_b');
    for (const m of [mergeCampaigns(a, b), mergeCampaigns(b, a)]) {
      expect(m.flags).toEqual(expect.arrayContaining(['decision_t_a', 'decision_t_b']));
      expect(m.decisions).toEqual({ t_dec: 'decision_t_a' });
    }
  });
  it('the answer given last survives a partner who still carries the old one', () => {
    const host = createCampaign('a');
    setFlag(host, 'decision_t_a');
    const guest = mergeCampaigns(host, createCampaign('b'));
    setFlag(host, 'decision_t_b'); // taken again while the guest was away
    setFlag(host, 'decision_t_b'); // reported twice: still one change
    for (const m of [mergeCampaigns(host, guest), mergeCampaigns(guest, host)]) expect(m.decisions).toEqual({ t_dec: 'decision_t_b' });
    // a save from before the counter counts as older than any answer given since
    const old = createCampaign('c');
    old.flags.push('decision_t_a');
    old.decisions = { t_dec: 'decision_t_a' };
    delete old.decisionRevs;
    expect(mergeCampaigns(old, host).decisions).toEqual({ t_dec: 'decision_t_b' });
  });
});
