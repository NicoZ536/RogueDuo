/**
 * The campaign must move on without a detour: fulfilled main quests are paid in the refuge by themselves and open the
 * next region. And every panel of the game needs a door in the shipped app, not only in the test pages.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AppContext, GameClient } from '../../../src/app/api';
import { readyMainQuests, watchMainQuests } from '../../../src/app/session/turnIn';
import { DB } from '../../../src/data/registry';
import { regionUnlocked, setFlag } from '../../../src/meta/campaign';
import { refreshQuests } from '../../../src/meta';
import type { Profile } from '../../../src/save/schema';
import { claimQuestReward } from '../../../src/ui/panels/expedition/quests/actions';
import { Duo } from './helpers/duo';

const flushMicrotasks = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

function contextOf(profile: AppContext['profile'], game: GameClient): AppContext {
  return { profile, game, toast: () => {} } as unknown as AppContext;
}

/** What playing the open main quests leaves behind. */
function fulfilMain(p: Profile): number {
  let n = 0;
  for (const [id, st] of Object.entries(p.campaign.quests)) {
    if (DB.quests.find(id)?.kind !== 'main' || st.state !== 'active') continue;
    st.state = 'ready';
    n++;
  }
  return n;
}

describe('main quests hand themselves in', () => {
  it('opens all seven regions without ever visiting the journal', async () => {
    const d = new Duo();
    d.host.run.scene = 'hub';
    const p = d.hostStore.profile;
    refreshQuests(p);
    const off = watchMainQuests(contextOf(d.hostStore, d.host), d.host, claimQuestReward);
    const emit = (d.host as unknown as { emitter: { emit(e: 'notice', n: unknown): void } }).emitter;
    for (let k = 0; k < 60; k++) {
      // seals and boss flags come from the expedition itself, not from a quest
      for (let i = 1; i <= 7; i++) setFlag(p.campaign, `seal_${i}_restored`);
      refreshQuests(p);
      if (fulfilMain(p) === 0) break;
      emit.emit('notice', { kind: 'quest', text: '' });
      await flushMicrotasks();
      expect(readyMainQuests(contextOf(d.hostStore, d.host))).toEqual([]);
    }
    const open = DB.regions.all().filter((r) => regionUnlocked(p.campaign, r.id)).map((r) => r.id);
    expect(open.sort()).toEqual(['abgrund', 'aschelande', 'finsternis', 'fluesterwald', 'frostkrone', 'vergessene_wueste', 'versunkenes_reich']);
    off();
    d.dispose();
  });

  it('waits for the refuge, leaves side quests alone and stops when the session is over', async () => {
    const d = new Duo();
    const p = d.hostStore.profile;
    refreshQuests(p);
    const main = Object.keys(p.campaign.quests).find((id) => DB.quests.find(id)?.kind === 'main')!;
    const side = DB.quests.all().find((q) => q.kind === 'side')!;
    p.campaign.quests[side.id] = { state: 'ready', progress: side.objectives.map(() => 1) } as Profile['campaign']['quests'][string];
    p.campaign.quests[main]!.state = 'ready';
    d.host.run.scene = 'fluesterwald';
    const emit = (d.host as unknown as { emitter: { emit(e: string, n: unknown): void } }).emitter;
    const off = watchMainQuests(contextOf(d.hostStore, d.host), d.host, claimQuestReward);
    await flushMicrotasks();
    expect(p.campaign.quests[main]!.state).toBe('ready');
    d.host.run.scene = 'hub';
    emit.emit('run', d.host.run);
    await flushMicrotasks();
    expect(p.campaign.quests[main]!.state).toBe('done');
    expect(p.campaign.quests[side.id]!.state).toBe('ready');
    off();
    d.dispose();
  });
});

describe('a partner who is further ahead', () => {
  it('brings the main quests of the other one forward at once, in the refuge', async () => {
    const d = new Duo();
    const p = d.guestStore.profile;
    refreshQuests(p);
    d.play(0.2);
    expect(d.guest.run.scene).toBe('hub');
    const off = watchMainQuests(contextOf(d.guestStore, d.guest), d.guest, claimQuestReward);
    d.host.command({ c: 'ready', ready: false }); // the arrival itself has been noticed: a shared state comes in
    d.play(0.5);
    await flushMicrotasks();
    expect(p.campaign.quests['mq_fw_1']!.state).toBe('active');
    // both reported to Ilm long ago; the partner has already played the expedition
    p.campaign.quests['mq_fw_1']!.progress[2] = 1;
    d.hostStore.update('campaign', (h) => {
      h.campaign.flags.push('exp_fw_exp1_done');
      h.campaign.bestiary['fw_mb_dornenkoenigin'] = 1;
    });
    d.play(3);
    await flushMicrotasks();
    expect(p.campaign.quests['mq_fw_1']!.state).toBe('done');
    expect(p.questClaims?.['mq_fw_1']).toBe(1);
    off();
    d.dispose();
  });
});

describe('every panel has a door', () => {
  it('each registered panel is opened somewhere in the shipped app', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name === 'harness' ? [] : e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []));
    // comments show how to open panels as well: they do not count
    const code = [...files('src/ui'), ...files('src/app')].map((f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')).join('\n');
    const ids = [...code.matchAll(/registerPanel\('(\w+)'/g)].map((m) => m[1]!);
    expect(ids.length).toBeGreaterThan(15);
    const opened = new Set<string>();
    // direct calls, the rows of the pause menu and the HUD, the buildings of the refuge
    for (const re of [/openPanel\('(\w+)'/g, /\blink\('(\w+)'/g, /\bplace\('(\w+)'/g, /\bopen\('(\w+)'\)/g, /hub_\w+: '(\w+)'/g, /openWorldPanel\([\w.]+, '(\w+)'/g]) for (const m of code.matchAll(re)) opened.add(m[1]!);
    expect(ids.filter((id) => !opened.has(id))).toEqual([]);
  });
});
