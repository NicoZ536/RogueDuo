/**
 * Journal, map and co-op view models on real content and a profile seeded through the meta layer.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import { questJournal } from '@/meta';
import type { Profile } from '@/save/schema';
import type { ClassId } from '@/shared/ids';
import { generateMap, walkMap } from '@/ui/harness/panels/expedition/mockGame';
import { linkQualityText, pactView, soulActOptions, synergyCodex } from '@/ui/panels/expedition/coop/model';
import { layoutMap, legendTypes, reachableFrom } from '@/ui/panels/expedition/map/model';
import { achievementList, currentMainObjective, defaultTab, emptyText, journalList, tabCounts } from '@/ui/panels/expedition/quests/model';
import { seededProfile } from './fixtures';

let rich: Profile;
let fresh: Profile;

beforeAll(async () => {
  rich = await seededProfile('rich');
  fresh = await seededProfile('fresh');
});

describe('journal', () => {
  it('splits every quest kind into open (claimable first) and archive', () => {
    for (const kind of ['main', 'side', 'coop', 'bounty'] as const) {
      const { open, archive } = journalList(rich, kind);
      const all = questJournal(rich).filter((q) => q.def.kind === kind);
      expect(open.length + archive.length).toBe(all.length);
      for (const e of archive) expect(e.status).toBe('done');
      if (kind !== 'main') {
        const firstActive = open.findIndex((e) => e.status === 'active');
        if (firstActive >= 0) expect(open.slice(firstActive).some((e) => e.status === 'claim')).toBe(false);
      }
      for (const e of open) expect(e.progress).toBeGreaterThanOrEqual(0);
    }
  });

  it('shows the current main objective prominently', () => {
    const cur = currentMainObjective(rich);
    expect(cur).not.toBeNull();
    expect(cur!.entry.view.def.kind).toBe('main');
    expect(cur!.text.length).toBeGreaterThan(3);
    const freshCur = currentMainObjective(fresh);
    expect(freshCur?.entry.status).toBe('active');
  });

  it('counts claimable and new quests per tab and opens the tab with a waiting reward', () => {
    const counts = tabCounts(rich);
    const claimMain = journalList(rich, 'main').open.filter((e) => e.status === 'claim').length;
    expect(counts.main.claim).toBe(claimMain);
    const tab = defaultTab(rich);
    if (tab !== 'main') expect(counts[tab].claim).toBeGreaterThan(0);
  });

  it('lists achievements with progress and claim state', () => {
    const list = achievementList(rich);
    expect(list.entries.length + list.hidden).toBe(list.total);
    expect(list.total).toBe(DB.achievements.size);
    expect(list.done).toBe(list.entries.filter((e) => e.status !== 'progress').length);
    const rank = { claim: 0, progress: 1, done: 2 } as const;
    for (let i = 1; i < list.entries.length; i++) expect(rank[list.entries[i]!.status]).toBeGreaterThanOrEqual(rank[list.entries[i - 1]!.status]);
  });

  it('has a friendly German empty text for every tab', () => {
    for (const tab of ['main', 'side', 'coop', 'bounty', 'achievements'] as const) {
      const t = emptyText(fresh, tab);
      expect(t.title.length).toBeGreaterThan(3);
      expect(t.text.length).toBeGreaterThan(10);
    }
  });
});

describe('map', () => {
  it('lays out a generated map with visited, current and choice nodes', () => {
    const map = generateMap(4242, 9, 'boss');
    walkMap(map, 3);
    const layout = layoutMap(map, [map.choices.length ? 0 : -1, -1]);
    const byId = new Map(layout.nodes.map((n) => [n.node.id, n]));
    expect(byId.get(map.current)!.state).toBe('current');
    for (const id of map.visited.slice(0, -1)) expect(byId.get(id)!.state).toBe('visited');
    for (const id of map.choices) expect(byId.get(id)!.state).toBe('choice');
    if (map.choices[0] !== undefined) expect(byId.get(map.choices[0])!.voters).toEqual([0]);
    // unreachable, unvisited nodes are 'missed'; everything reachable stays open
    const reach = reachableFrom(map, map.current);
    for (const n of layout.nodes) if (!map.visited.includes(n.node.id) && !reach.has(n.node.id)) expect(n.state).toBe('missed');
    // hidden rooms are concealed until visited
    for (const n of layout.nodes) if (n.node.hidden && !map.visited.includes(n.node.id)) expect(n.concealed).toBe(true);
    expect(layout.width).toBeGreaterThan(0);
    expect(layout.height).toBeGreaterThan(0);
  });

  it('conceals room types beyond the known layers; what was visited stays known', () => {
    const map = generateMap(4242, 9, 'boss');
    walkMap(map, 3);
    const cur = map.nodes.find((n) => n.id === map.current)!.layer;
    for (const n of layoutMap(map, null, 2).nodes) {
      const walked = map.visited.includes(n.node.id) || n.node.id === map.current;
      expect(n.concealed, String(n.node.id)).toBe(!walked && (n.node.layer > cur + 2 || !!n.node.hidden));
      if (n.concealed) expect(n.name).toBe('Unbekannter Raum');
    }
    // one more layer from the talent shows more, and an old host without the field hides nothing
    const open = (layers?: number): number => layoutMap(map, null, layers).nodes.filter((n) => !n.concealed).length;
    expect(open(3)).toBeGreaterThan(open(2));
    expect(open()).toBeGreaterThan(open(3));
    // the legend does not give away what the map hides
    expect(legendTypes(map, 2)).not.toContain('boss');
    expect(legendTypes(map)).toContain('boss');
  });

  it('builds the legend from the room types on the map (hidden rooms excluded)', () => {
    const map = generateMap(77, 10, 'boss');
    const legend = legendTypes(map);
    expect(legend).toContain('combat');
    expect(legend).toContain('boss');
    expect(new Set(legend).size).toBe(legend.length);
  });
});

describe('co-op', () => {
  const classes = (DB.classes.all().map((c) => c.id) as ClassId[]).slice(0, 2);

  it('lists every synergy, the ones the current duo can trigger first', () => {
    const codex = synergyCodex([classes[0] ?? null, classes[1] ?? null]);
    expect(codex.length).toBe(DB.synergies.size);
    const rank = { duo: 0, solo: 1, none: 2 } as const;
    for (let i = 1; i < codex.length; i++) expect(rank[codex[i]!.availability]).toBeGreaterThanOrEqual(rank[codex[i - 1]!.availability]);
    for (const e of codex) {
      if (e.availability === 'duo') expect(new Set(e.roles.map((r) => r.player)).size).toBe(2);
      if (e.availability === 'none') expect(e.roles).toEqual([]);
      if (e.def.requiresTwoPlayers) expect(e.availability).not.toBe('solo');
    }
  });

  it('alone, no two-player synergy is possible', () => {
    const codex = synergyCodex([classes[0] ?? null, null]);
    for (const e of codex) expect(e.availability).not.toBe('duo');
  });

  it('reads the pact progress and soul acts from the campaign', () => {
    const pact = pactView(rich);
    expect(pact.level).toBe(rich.campaign.pact.level);
    expect(pact.synergies).toBe(rich.campaign.stats.synergies);
    expect(pact.progress).toBeGreaterThanOrEqual(0);
    expect(pact.progress).toBeLessThanOrEqual(1);
    const acts = soulActOptions(rich, rich.characters[rich.activeClass!]!.soulAct);
    expect(acts.length).toBe(DB.soulActs.size);
    expect(acts.filter((a) => a.equipped).length).toBeLessThanOrEqual(1);
    for (const a of acts) if (!a.unlocked) expect(a.def.unlockNode).toBeTruthy();
    expect(linkQualityText(4)).toBe('Ausgezeichnet');
    expect(linkQualityText(-3)).toBe('Keine Verbindung');
  });
});
