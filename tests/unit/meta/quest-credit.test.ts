/** Deeds from before a quest opened count when they happen only once per campaign (real content). */
import '@/data';
import { describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import type { QuestObjective } from '@/data/types';
import { createProfile } from '@/meta';
import { applyProgress, claimQuest, objectiveTarget, objectiveText, refreshQuests } from '@/meta/quests';
import type { Profile } from '@/save/schema';
import { Rng } from '@/shared/rng';
import type { RegionId } from '@/shared/ids';

const start = (): Profile => {
  const p = createProfile('Test');
  refreshQuests(p);
  return p;
};
const state = (p: Profile, id: string): string | undefined => p.campaign.quests[id]?.state;
const kill = (p: Profile, enemy: string, region: RegionId): void => {
  const def = DB.enemies.get(enemy);
  applyProgress(p, { p: 'kill', enemy, category: def.category, region, elite: false, boss: false });
};
const expedition = (p: Profile, region: RegionId, id: string): void => {
  const def = DB.regions.get(region).expeditions.find((e) => e.id === id)!;
  for (const beat of def.storyBeats) for (const l of DB.storyBeats.get(beat).lore ?? []) applyProgress(p, { p: 'lore', id: l });
  applyProgress(p, { p: 'expedition', region, expedition: id, difficulty: 0, modifiers: 0, downs: 0, minutes: 20, success: true, ngPlus: false });
  applyProgress(p, { p: 'flag', flag: def.completeFlag });
};
const talkTo = (p: Profile, id: string): void => {
  for (const o of DB.quests.get(id).objectives) if (o.t === 'talk') applyProgress(p, { p: 'talk', npc: o.npc });
};

describe('one-time deeds before the quest', () => {
  it('finishes "mq_fw_2" when its expedition was played before the talk of "mq_fw_1"', () => {
    const p = start();
    kill(p, 'fw_mb_dornenkoenigin', 'fluesterwald');
    expedition(p, 'fluesterwald', 'fw_exp1');
    expect(state(p, 'mq_fw_1')).toBe('active');
    kill(p, 'fw_mb_hohler_ritter', 'fluesterwald');
    expedition(p, 'fluesterwald', 'fw_exp2');
    talkTo(p, 'mq_fw_1');
    expect(state(p, 'mq_fw_1')).toBe('ready');
    expect(claimQuest(p, 'mq_fw_1', new Rng(1)).ok).toBe(true);
    talkTo(p, 'mq_fw_2');
    expect(state(p, 'mq_fw_2')).toBe('ready');
  });

  it('heals a save whose quest is already open without the credit', () => {
    const p = start();
    p.campaign.flags.push('exp_fw_exp1_done');
    p.campaign.bestiary.fw_mb_dornenkoenigin = 1;
    expect(state(p, 'mq_fw_1')).toBe('active');
    refreshQuests(p);
    talkTo(p, 'mq_fw_1');
    expect(state(p, 'mq_fw_1')).toBe('ready');
  });

  it('counts bosses and one-time events of the past, in every quest that asks for them', () => {
    let events = 0;
    for (const q of DB.quests.all()) {
      if (q.repeatable) continue;
      q.objectives.forEach((o, i) => {
        if (o.t !== 'boss' && !(o.t === 'event' && DB.events.get(o.event).once)) return;
        const p = start();
        if (o.t === 'boss') p.campaign.bossKills[o.boss] = 0;
        else p.campaign.seenEvents.push(o.event);
        p.campaign.quests[q.id] = { state: 'active', progress: q.objectives.map(() => 0) } as Profile['campaign']['quests'][string];
        refreshQuests(p);
        expect(p.campaign.quests[q.id]!.progress[i], `${q.id} #${i + 1}`).toBe(1);
        if (o.t === 'event') events++;
      });
    }
    expect(events).toBeGreaterThan(0);
  });

  it('gives no credit for ordinary prey, for conditions and for bounties', () => {
    const open = (id: string, prepare: (p: Profile) => void): number[] => {
      const p = start();
      prepare(p);
      p.campaign.quests[id] = { state: 'active', progress: DB.quests.get(id).objectives.map(() => 0) } as Profile['campaign']['quests'][string];
      refreshQuests(p);
      return p.campaign.quests[id]!.progress;
    };
    const everything = (p: Profile): void => {
      for (const e of DB.enemies.all()) p.campaign.bestiary[e.id] = 99;
      for (const r of DB.regions.all()) for (const x of r.expeditions) p.campaign.expeditions.push(x.id);
    };
    for (const q of DB.quests.all())
      q.objectives.forEach((o: QuestObjective, i) => {
        const hard = o.t === 'expedition' && (o.minDifficulty !== undefined || o.minModifiers !== undefined || o.noDowns || o.underMinutes !== undefined || !o.expedition);
        const prey = o.t === 'kill' && (!o.enemy || o.count > 1 || DB.enemies.get(o.enemy).category !== 'miniboss');
        if (hard || prey || (q.repeatable && (o.t === 'kill' || o.t === 'expedition'))) expect(open(q.id, everything)[i], `${q.id} #${i + 1}`).toBe(0);
      });
  });
});

describe('lore objectives', () => {
  it('ask for `count` of the listed entries: eight of the desert are enough on either branch', () => {
    const o = DB.quests.get('sq_vw_leere_seiten').objectives.find((x) => x.t === 'lore')!;
    if (o.t !== 'lore') throw new Error('no lore objective');
    expect(o.ids!.length).toBeGreaterThan(8);
    expect(objectiveTarget(o)).toBe(8);
    expect(objectiveTarget({ t: 'lore', ids: ['a', 'b'] })).toBe(2);
    expect(objectiveText({ t: 'lore', ids: ['a', 'b', 'c'], count: 2 })).toContain('2');
    const p = start();
    p.campaign.quests.sq_vw_leere_seiten = { state: 'active', progress: DB.quests.get('sq_vw_leere_seiten').objectives.map(() => 0) } as Profile['campaign']['quests'][string];
    for (const id of o.ids!.filter((x) => x !== 'lore_vw_14').slice(0, 8)) applyProgress(p, { p: 'lore', id });
    expect(state(p, 'sq_vw_leere_seiten')).toBe('ready');
  });

  it('count entries that came as a reward too', () => {
    const p = start();
    p.campaign.quests.sq_bibliothek_luecken = { state: 'active', progress: [0] } as Profile['campaign']['quests'][string];
    p.campaign.lore.push(...DB.lore.all().slice(0, 39).map((l) => l.id));
    applyProgress(p, { p: 'lore', id: DB.lore.all()[39]!.id });
    expect(state(p, 'sq_bibliothek_luecken')).toBe('ready');
  });
});
