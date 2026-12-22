import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import type { AchievementDef, QuestDef, QuestObjective } from '@/data/types';
import { achievementViews, applyProgress, claimAchievement, claimQuest, objectiveTarget, objectiveText, questClaimable, questJournal, refreshQuests } from '@/meta/quests';
import { mergeCampaigns } from '@/meta/campaign';
import type { Profile } from '@/save/schema';
import type { ProgressEvent } from '@/sim/api';
import { Rng } from '@/shared/rng';
import { makeProfile, registerFixtures } from './fixtures';

function quest(id: string, objectives: QuestObjective[], extra: Partial<QuestDef> = {}): QuestDef {
  return { id, name: `Quest ${id}`, kind: 'side', desc: '', objectives, rewards: { gold: 10 }, ...extra };
}

const KILL: ProgressEvent = { p: 'kill', enemy: 'fw_dornling', category: 'swarmer', region: 'fluesterwald', elite: false, boss: false };
const EXPEDITION: ProgressEvent = { p: 'expedition', region: 'fluesterwald', expedition: 'fw_exp1', difficulty: 1, modifiers: 2, downs: 0, minutes: 12, success: true, ngPlus: false };

/** One quest per objective kind (ids q_<kind>) plus chain / repeatable / gated quests. */
const QUESTS: QuestDef[] = [
  quest('q_kill', [{ t: 'kill', enemy: 'fw_dornling', count: 3 }]),
  quest('q_kill_filtered', [{ t: 'kill', category: 'swarmer', region: 'fluesterwald', elite: true, count: 2 }]),
  quest('q_boss', [{ t: 'boss', boss: 'boss_waldhueter' }]),
  quest('q_expedition', [{ t: 'expedition', region: 'fluesterwald', minDifficulty: 1, minModifiers: 2, noDowns: true, underMinutes: 15, count: 2 }]),
  quest('q_room', [{ t: 'room', roomType: 'shrine', region: 'fluesterwald', count: 2 }]),
  quest('q_lore_count', [{ t: 'lore', count: 2 }]),
  quest('q_lore_ids', [{ t: 'lore', ids: ['lore_a', 'lore_b'] }]),
  quest('q_talk', [{ t: 'talk', npc: 'npc_brannok' }]),
  quest('q_synergy', [{ t: 'synergy', synergy: 'syn_dampf', count: 2 }]),
  quest('q_synergy_any', [{ t: 'synergy', count: 3 }]),
  quest('q_revive', [{ t: 'revive', count: 2 }]),
  quest('q_craft', [{ t: 'craft', count: 2 }]),
  quest('q_hub', [{ t: 'hub', building: 'smith', level: 2 }]),
  quest('q_flag', [{ t: 'flag', flag: 'decision_wald_retten', text: 'Entscheide über den Wald' }]),
  quest('q_loot', [{ t: 'loot', rarity: 'rare', count: 2 }]),
  quest('q_event', [{ t: 'event', event: 'ev_altar' }]),
  quest('q_soulact', [{ t: 'soulAct', count: 2 }]),
  quest('q_multi', [{ t: 'kill', count: 2 }, { t: 'talk', npc: 'npc_selma' }], { rewards: { gold: 50, xp: 100, materials: { mat_runenstaub: 3 }, talentPoints: 1, flags: ['multi_done'] }, completeFlags: ['chain_open'] }),
  quest('q_chain_2', [{ t: 'revive', count: 1 }], { requiresQuest: 'q_multi' }),
  quest('q_gated', [{ t: 'craft', count: 1 }], { requiresFlag: 'seal_1_restored' }),
  quest('q_ngplus', [{ t: 'revive', count: 1 }], { ngPlus: true }),
  quest('bq_dornlinge', [{ t: 'kill', enemy: 'fw_dornling', count: 2 }], { kind: 'bounty', repeatable: true, rewards: { gold: 25 } }),
];
const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'ach_kills', name: 'Dornenschneider', desc: '', icon: 'thorn', objective: { t: 'kill', enemy: 'fw_dornling', count: 5 }, reward: { gold: 200, cosmetics: ['title_dornenschneider'] } },
  { id: 'ach_smith', name: 'Esse entfacht', desc: '', icon: 'anvil', objective: { t: 'hub', building: 'smith', level: 2 }, trophy: true },
  { id: 'ach_hidden', name: 'Geheim', desc: '', icon: 'eye', objective: { t: 'event', event: 'ev_altar' }, hidden: true },
];

function fresh(): Profile {
  const p = makeProfile(5, 0);
  refreshQuests(p);
  return p;
}
function state(p: Profile, id: string): string | undefined {
  return p.campaign.quests[id]?.state;
}
function progress(p: Profile, id: string): number[] | undefined {
  return p.campaign.quests[id]?.progress;
}
function fire(p: Profile, ev: ProgressEvent, times = 1): void {
  for (let i = 0; i < times; i++) applyProgress(p, ev);
}

beforeAll(() => {
  registerFixtures();
  DB.quests.addAll(QUESTS);
  DB.achievements.addAll(ACHIEVEMENTS);
});

describe('activation', () => {
  it('auto-activates quests whose requirements are met and keeps gated ones hidden', () => {
    const p = makeProfile(5, 0);
    const notices = refreshQuests(p);
    expect(notices.filter((n) => n.kind === 'activated').length).toBe(QUESTS.length - 4);
    for (const id of ['q_chain_2', 'q_gated', 'q_ngplus', 'bq_dornlinge']) expect(p.campaign.quests[id], id).toBeUndefined();
    expect(state(p, 'q_kill')).toBe('active');
    expect(progress(p, 'q_multi')).toEqual([0, 0]);
    expect(refreshQuests(p)).toEqual([]); // idempotent

    applyProgress(p, { p: 'flag', flag: 'seal_1_restored' });
    expect(state(p, 'q_gated')).toBe('active');
    p.campaign.ngPlusLevel = 1;
    p.campaign.hubLevels.trophy = 3; // bounty board
    const later = refreshQuests(p);
    expect(later.map((n) => n.id).sort()).toEqual(['bq_dornlinge', 'q_ngplus']);
  });
});

describe('objective kinds', () => {
  it('kill: counts matching kills and respects enemy / category / region / elite filters', () => {
    const p = fresh();
    fire(p, KILL, 2);
    expect(progress(p, 'q_kill')).toEqual([2]);
    expect(progress(p, 'q_kill_filtered')).toEqual([0]); // not elite
    fire(p, { ...KILL, enemy: 'fw_moderwolf', category: 'melee' });
    expect(progress(p, 'q_kill')).toEqual([2]);
    fire(p, { ...KILL, elite: true, region: 'aschelande' });
    expect(progress(p, 'q_kill_filtered')).toEqual([0]); // wrong region
    fire(p, { ...KILL, elite: true }, 2);
    expect(state(p, 'q_kill')).toBe('ready');
    expect(state(p, 'q_kill_filtered')).toBe('ready');
    expect(p.campaign.bestiary.fw_dornling).toBe(5);
    expect(p.characters.vernichter!.stats.kills).toBe(6);
    fire(p, KILL, 5);
    expect(progress(p, 'q_kill')).toEqual([3]); // capped at the target, no longer counted once ready
  });

  it('boss: completes on the boss event and records kill, difficulty and trophy', () => {
    const p = fresh();
    fire(p, { p: 'boss', boss: 'boss_malgrath', difficulty: 2, ngPlus: false });
    expect(state(p, 'q_boss')).toBe('active');
    fire(p, { p: 'boss', boss: 'boss_waldhueter', difficulty: 1, ngPlus: false });
    expect(state(p, 'q_boss')).toBe('ready');
    fire(p, { p: 'boss', boss: 'boss_waldhueter', difficulty: 0, ngPlus: false });
    expect(p.campaign.bossKills).toEqual({ boss_malgrath: 2, boss_waldhueter: 1 });
    expect(p.campaign.trophies).toEqual(['trophy_waldhueter']);
  });

  it('remembers the fastest victory over a boss and every cutscene once', () => {
    const p = fresh();
    const boss = (seconds?: number) => fire(p, { p: 'boss', boss: 'boss_waldhueter', difficulty: 0, ngPlus: false, seconds });
    boss();
    expect(p.campaign.stats.fastestBoss).toEqual({});
    boss(91.24);
    boss(120);
    boss(80.06);
    expect(p.campaign.stats.fastestBoss).toEqual({ boss_waldhueter: 80.1 });
    fire(p, { p: 'cutscene', id: 'cs_prolog' });
    fire(p, { p: 'cutscene', id: 'cs_prolog' });
    expect(p.campaign.seenCutscenes).toEqual(['cs_prolog']);
  });

  it('expedition: needs success and every listed condition', () => {
    const p = fresh();
    fire(p, { ...EXPEDITION, success: false });
    fire(p, { ...EXPEDITION, region: 'aschelande' });
    fire(p, { ...EXPEDITION, difficulty: 0 });
    fire(p, { ...EXPEDITION, modifiers: 1 });
    fire(p, { ...EXPEDITION, downs: 1 });
    fire(p, { ...EXPEDITION, minutes: 15 });
    expect(progress(p, 'q_expedition')).toEqual([0]);
    fire(p, EXPEDITION);
    expect(progress(p, 'q_expedition')).toEqual([1]);
    fire(p, { ...EXPEDITION, expedition: 'free', difficulty: 3 });
    expect(state(p, 'q_expedition')).toBe('ready');
    expect(p.campaign.stats).toMatchObject({ expeditions: 8, successes: 7 });
    expect(p.campaign.expeditions).toEqual(['fw_exp1']); // 'free' is not a story expedition
    expect(p.characters.vernichter!.stats.expeditions).toBe(8);
  });

  it('room, talk, revive, craft, event, soulAct: simple counters', () => {
    const p = fresh();
    fire(p, { p: 'room', roomType: 'shrine', region: 'aschelande' });
    fire(p, { p: 'room', roomType: 'combat', region: 'fluesterwald' });
    expect(progress(p, 'q_room')).toEqual([0]);
    fire(p, { p: 'room', roomType: 'shrine', region: 'fluesterwald' }, 2);
    expect(state(p, 'q_room')).toBe('ready');

    fire(p, { p: 'talk', npc: 'npc_ysolde' });
    expect(state(p, 'q_talk')).toBe('active');
    fire(p, { p: 'talk', npc: 'npc_brannok' });
    expect(state(p, 'q_talk')).toBe('ready');

    fire(p, { p: 'revive' }, 2);
    expect(state(p, 'q_revive')).toBe('ready');
    expect(p.campaign.stats.revives).toBe(2);

    fire(p, { p: 'craft', recipe: 'rc_x' }, 2);
    expect(state(p, 'q_craft')).toBe('ready');

    fire(p, { p: 'event', id: 'ev_other' });
    expect(state(p, 'q_event')).toBe('active');
    fire(p, { p: 'event', id: 'ev_altar' });
    expect(state(p, 'q_event')).toBe('ready');
    expect(p.campaign.seenEvents).toEqual(['ev_other', 'ev_altar']);

    fire(p, { p: 'soulAct', id: 'sa_default', resonance: false });
    fire(p, { p: 'soulAct', id: 'sa_default', resonance: true });
    expect(state(p, 'q_soulact')).toBe('ready');
  });

  it('synergy: optional id filter', () => {
    const p = fresh();
    fire(p, { p: 'synergy', id: 'syn_other' }, 2);
    expect(progress(p, 'q_synergy')).toEqual([0]);
    expect(progress(p, 'q_synergy_any')).toEqual([2]);
    fire(p, { p: 'synergy', id: 'syn_dampf' }, 2);
    expect(state(p, 'q_synergy')).toBe('ready');
    expect(state(p, 'q_synergy_any')).toBe('ready');
    expect(p.campaign.stats.synergies).toBe(4);
  });

  it('lore: counts only newly found entries, or tracks explicit ids from the campaign', () => {
    const p = fresh();
    fire(p, { p: 'lore', id: 'lore_x' }, 3); // the same entry three times
    expect(progress(p, 'q_lore_count')).toEqual([1]);
    expect(progress(p, 'q_lore_ids')).toEqual([0]);
    fire(p, { p: 'lore', id: 'lore_a' });
    expect(state(p, 'q_lore_count')).toBe('ready');
    expect(progress(p, 'q_lore_ids')).toEqual([1]);
    fire(p, { p: 'lore', id: 'lore_b' });
    expect(state(p, 'q_lore_ids')).toBe('ready');
    expect(p.campaign.lore).toEqual(['lore_x', 'lore_a', 'lore_b']);
  });

  it('hub and flag: derived from the campaign state, also when reached before activation', () => {
    const p = fresh();
    expect(state(p, 'q_hub')).toBe('active');
    fire(p, { p: 'hub', building: 'smith', level: 2 });
    expect(state(p, 'q_hub')).toBe('ready');
    expect(p.campaign.hubLevels.smith).toBe(2);
    fire(p, { p: 'flag', flag: 'decision_wald_retten' });
    expect(state(p, 'q_flag')).toBe('ready');
    // already fulfilled before the quest exists
    const q = makeProfile(5, 0);
    q.campaign.hubLevels.smith = 3;
    q.campaign.flags.push('decision_wald_retten');
    const notices = refreshQuests(q);
    expect(state(q, 'q_hub')).toBe('ready');
    expect(state(q, 'q_flag')).toBe('ready');
    expect(notices.filter((n) => n.kind === 'ready').map((n) => n.id).sort()).toEqual(['q_flag', 'q_hub']);
  });

  it('loot: counts items of at least the given rarity', () => {
    const p = fresh();
    fire(p, { p: 'loot', rarity: 'uncommon' }, 3);
    expect(progress(p, 'q_loot')).toEqual([0]);
    fire(p, { p: 'loot', rarity: 'rare' });
    fire(p, { p: 'loot', rarity: 'legendary' });
    expect(state(p, 'q_loot')).toBe('ready');
  });

  it('has a target and a German text for every objective kind', () => {
    const kinds = new Set<string>();
    for (const q of QUESTS) {
      for (const o of q.objectives) {
        kinds.add(o.t);
        expect(objectiveTarget(o)).toBeGreaterThanOrEqual(1);
        expect(objectiveText(o).length).toBeGreaterThan(5);
      }
    }
    expect([...kinds].sort()).toEqual(['boss', 'craft', 'event', 'expedition', 'flag', 'hub', 'kill', 'loot', 'lore', 'revive', 'room', 'soulAct', 'synergy', 'talk']);
    expect(objectiveText({ t: 'kill', enemy: 'fw_dornling', count: 3 })).toBe('Besiege 3 × Dornling');
    expect(objectiveText({ t: 'boss', boss: 'boss_waldhueter' })).toBe('Besiege Der uralte Waldhüter');
    expect(objectiveText({ t: 'hub', building: 'smith', level: 2 })).toBe('Baue Schmiede auf Stufe 2 aus');
    expect(objectiveText({ t: 'room', roomType: 'shrine', region: 'fluesterwald', count: 2 })).toBe('Schließe 2 × Schrein (Flüsterwald) ab');
    expect(objectiveText({ t: 'flag', flag: 'x', text: 'Eigener Text' })).toBe('Eigener Text');
    expect(objectiveText({ t: 'loot', rarity: 'epic', count: 1 })).toBe('Finde 1 Gegenstände der Seltenheit Episch oder besser');
  });
});

describe('claiming', () => {
  it('multi-objective quest: ready only when all objectives are done; claim grants rewards and opens the chain', () => {
    const p = fresh();
    const rng = new Rng(1);
    fire(p, KILL, 2);
    expect(progress(p, 'q_multi')).toEqual([2, 0]);
    expect(state(p, 'q_multi')).toBe('active');
    expect(claimQuest(p, 'q_multi', rng)).toEqual({ ok: false, error: 'Diese Quest ist noch nicht abgeschlossen.' });
    const notices = applyProgress(p, { p: 'talk', npc: 'npc_selma' });
    expect(notices).toContainEqual({ kind: 'ready', id: 'q_multi', name: 'Quest q_multi' });
    expect(questClaimable(p, 'q_multi')).toBe(true);
    const level = p.characters.vernichter!.level;
    const r = claimQuest(p, 'q_multi', rng);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.reward.gold).toBe(50);
    expect(r.reward.flags).toEqual(['multi_done']);
    expect(r.reward.talentPoints).toBe(1);
    expect(p.gold).toBe(50);
    expect(p.materials.mat_runenstaub).toBe(3);
    expect(p.characters.vernichter!.bonusTalentPoints).toBe(1);
    expect(p.classPointsGranted).toBe(1);
    expect(p.characters.vernichter!.level).toBeGreaterThanOrEqual(level);
    expect(p.campaign.flags).toEqual(expect.arrayContaining(['multi_done', 'chain_open']));
    expect(state(p, 'q_multi')).toBe('done');
    expect(r.notices).toContainEqual({ kind: 'done', id: 'q_multi', name: 'Quest q_multi' });
    expect(r.notices).toContainEqual({ kind: 'activated', id: 'q_chain_2', name: 'Quest q_chain_2' });
    expect(claimQuest(p, 'q_multi', rng)).toEqual({ ok: false, error: 'Die Belohnung dieser Quest wurde bereits abgeholt.' });
    expect(claimQuest(p, 'unknown', rng)).toEqual({ ok: false, error: 'Diese Quest ist nicht aktiv.' });
    expect(p.gold).toBe(50);
  });

  it('repeatable bounties restart after the claim and count completions', () => {
    const p = fresh();
    const rng = new Rng(1);
    p.campaign.hubLevels.trophy = 3;
    refreshQuests(p);
    for (let round = 1; round <= 3; round++) {
      fire(p, KILL, 2);
      expect(state(p, 'bq_dornlinge')).toBe('ready');
      expect(claimQuest(p, 'bq_dornlinge', rng).ok).toBe(true);
      expect(p.campaign.quests.bq_dornlinge).toEqual({ state: 'active', progress: [0], times: round });
    }
    expect(p.gold).toBe(75);
    expect(questClaimable(p, 'bq_dornlinge')).toBe(false);
  });

  it('lets a profile claim once what the partner completed before the campaigns were merged', () => {
    const rng = new Rng(1);
    const a = fresh();
    fire(a, { p: 'talk', npc: 'npc_brannok' });
    expect(claimQuest(a, 'q_talk', rng).ok).toBe(true);
    const b = fresh();
    b.campaign = mergeCampaigns(b.campaign, a.campaign);
    refreshQuests(b);
    expect(state(b, 'q_talk')).toBe('done');
    expect(questClaimable(b, 'q_talk')).toBe(true);
    expect(claimQuest(b, 'q_talk', rng).ok).toBe(true);
    expect(b.gold).toBe(10);
    expect(questClaimable(b, 'q_talk')).toBe(false);
    expect(claimQuest(b, 'q_talk', rng).ok).toBe(false);
    expect(b.gold).toBe(10);
  });

  it('books shared pact rewards once, no matter how the claims and the campaign sync interleave', () => {
    DB.quests.add(quest('q_pact', [{ t: 'talk', npc: 'npc_pakt' }], { rewards: { gold: 10, xp: 200, coopPoints: 1 } }));
    const opts = { coop: true };
    const run = (syncBetween: boolean): { a: Profile; b: Profile } => {
      const rng = new Rng(1);
      const a = fresh();
      const b = fresh();
      const sync = (): void => {
        const merged = mergeCampaigns(a.campaign, b.campaign);
        a.campaign = merged;
        b.campaign = mergeCampaigns(merged, merged);
      };
      for (const p of [a, b]) fire(p, { p: 'talk', npc: 'npc_pakt' });
      const first = claimQuest(a, 'q_pact', rng, opts);
      expect(first.ok && first.reward.coopPoints).toBe(1);
      if (syncBetween) sync();
      const second = claimQuest(b, 'q_pact', rng, opts);
      expect(second.ok && second.reward.coopPoints).toBe(syncBetween ? 0 : 1);
      sync();
      return { a, b };
    };
    for (const between of [true, false]) {
      const { a, b } = run(between);
      for (const p of [a, b]) {
        expect(p.campaign.pact).toMatchObject({ bonusPoints: 1, level: 1, xp: 200 });
        // personal rewards are still granted to both
        expect(p.gold).toBe(10);
        expect(p.soulXp).toBe(200);
      }
    }
  });

  it('builds a journal view', () => {
    const p = fresh();
    fire(p, KILL, 1);
    const journal = questJournal(p);
    const kill = journal.find((q) => q.def.id === 'q_kill')!;
    expect(kill.objectives).toEqual([{ text: 'Besiege 3 × Dornling', progress: 1, target: 3, done: false }]);
    expect(kill.claimable).toBe(false);
    expect(journal.length).toBe(Object.keys(p.campaign.quests).length);
  });
});

describe('achievements', () => {
  it('tracks achievements with the same objective engine and grants rewards once', () => {
    const p = fresh();
    const rng = new Rng(1);
    fire(p, KILL, 4);
    expect(p.achievements.ach_kills).toEqual({ progress: 4, done: false, claimed: false });
    expect(claimAchievement(p, 'ach_kills', rng)).toEqual({ ok: false, error: 'Dieser Erfolg ist noch nicht erreicht.' });
    const notices = applyProgress(p, KILL);
    expect(notices).toContainEqual({ kind: 'achievement', id: 'ach_kills', name: 'Dornenschneider' });
    fire(p, KILL, 3);
    expect(p.achievements.ach_kills).toEqual({ progress: 5, done: true, claimed: false });
    const r = claimAchievement(p, 'ach_kills', rng);
    expect(r.ok && r.reward.gold).toBe(200);
    expect(p.cosmetics.owned).toEqual(['title_dornenschneider']);
    expect(claimAchievement(p, 'ach_kills', rng).ok).toBe(false);
    expect(p.gold).toBe(200);
  });

  it('derives state achievements, marks trophies and hides hidden ones until done', () => {
    const p = fresh();
    expect(achievementViews(p).find((v) => v.def.id === 'ach_hidden')!.visible).toBe(false);
    fire(p, { p: 'hub', building: 'smith', level: 2 });
    expect(p.achievements.ach_smith).toEqual({ progress: 1, done: true, claimed: true }); // no reward: nothing to claim
    expect(p.campaign.trophies).toContain('ach_smith');
    fire(p, { p: 'event', id: 'ev_altar' });
    const hidden = achievementViews(p).find((v) => v.def.id === 'ach_hidden')!;
    expect(hidden).toMatchObject({ done: true, visible: true, progress: 1, target: 1 });
  });
});
