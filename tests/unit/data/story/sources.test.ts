/**
 * Every quest objective, achievement and lore entry has a source the players can really reach. The fixpoint of
 * story.testkit knows which flags, regions and people a campaign opens; what an expedition hands out is asked from
 * the engine itself (findLore, pickEvent rules, generated maps), not assumed.
 */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content';
import { REGION_IDS, type RegionId, type RoomType } from '../../../../src/shared/ids';
import type { QuestObjective } from '../../../../src/data/types';
import type { ExpeditionScene } from '../../../../src/sim/expedition/scene';
import { findLore } from '../../../../src/sim/expedition/services';
import { FREE_EXPEDITION_LAYERS, generateExpeditionMap } from '../../../../src/sim/expedition/map';
import { CHAPTERS, DB, HUB_NPCS, NPC_PRESENCE_FLAG, computeReach, handedOutLore, regionOfEnemy } from './story.testkit';

const reach = computeReach();
const open = (r: RegionId | undefined): boolean => !r || [...reach.expeditions].some((id) => id.startsWith(`${CHAPTERS.find((c) => c.region === r)?.k}_`));

/** Everything the rooms of a region give away one after the other. */
function finds(regionId: RegionId, ngPlus: boolean): string[] {
  const s = { setup: { regionId, ngPlus }, w: { campaign: { lore: [] as string[] } }, newLore: [] as string[], hasFlag: (f: string) => reach.flags.has(f) };
  for (let id = findLore(s as unknown as ExpeditionScene); id; id = findLore(s as unknown as ExpeditionScene)) s.newLore.push(id);
  return s.newLore;
}
const found = new Set(REGION_IDS.filter(open).flatMap((r) => [...finds(r, false), ...(reach.flags.has('ngplus_unlocked') ? finds(r, true) : [])]));

/** Room types that every region offers again and again (free expeditions stage no story rooms). */
const rooms = new Set<RoomType>();
for (let seed = 1; seed <= 40; seed++)
  for (const n of generateExpeditionMap({ seed, layers: FREE_EXPEDITION_LAYERS, finale: 'miniboss', elites: 2, storyBeats: [] }).map.nodes) rooms.add(n.type);

const handed = handedOutLore();
const loreSource = (id: string): boolean => {
  const flag = DB.lore.get(id).unlockFlag;
  return found.has(id) || (flag ? reach.flags.has(flag) : handed.has(id) && reach.lore.has(id));
};
/** Quests count what lies in CampaignState.lore. An entry that a flag merely opens in the library never gets there. */
const collected = (id: string): boolean => found.has(id) || (handed.has(id) && reach.lore.has(id));

/** Why an objective cannot be fulfilled, or '' when it can. */
function missing(o: QuestObjective): string {
  switch (o.t) {
    case 'kill': {
      if (!o.enemy) return open(o.region) ? '' : `region ${o.region} never opens`;
      const e = DB.enemies.find(o.enemy);
      const region = DB.regions.find(regionOfEnemy(o.enemy) ?? '');
      if (!e || !region || !open(region.id)) return `${o.enemy} lives nowhere`;
      if (o.region && o.region !== region.id) return `${o.enemy} does not live in ${o.region}`;
      return region.enemies.some((x) => x.id === o.enemy) || region.minibosses.includes(o.enemy) || region.boss === o.enemy ? '' : `${o.enemy} is in no roster`;
    }
    case 'boss':
      return CHAPTERS.some((c) => c.boss === o.boss && reach.expeditions.has(`${c.k}_exp3`)) ? '' : `${o.boss} cannot be met`;
    case 'expedition':
      return o.expedition ? (reach.expeditions.has(o.expedition) ? '' : `${o.expedition} never opens`) : open(o.region) ? '' : `region ${o.region} never opens`;
    case 'room':
      return rooms.has(o.roomType) && open(o.region) ? '' : `rooms of type ${o.roomType} run out`;
    case 'lore': {
      const pool = (o.ids ?? DB.lore.all().map((l) => l.id)).filter(collected).length;
      const need = o.ids ? Math.min(o.ids.length, o.count ?? o.ids.length) : (o.count ?? 1);
      return pool >= need ? '' : `${need} lore entries needed, ${pool} exist`;
    }
    case 'talk':
      if (HUB_NPCS.includes(o.npc) || o.npc === 'npc_quendel') return '';
      return NPC_PRESENCE_FLAG[o.npc] && reach.flags.has(NPC_PRESENCE_FLAG[o.npc] as string) ? '' : `${o.npc} stands nowhere`;
    case 'hub':
      return DB.hubBuildings.get(o.building).levels.some((l) => l.level >= o.level) ? '' : `${o.building} has no level ${o.level}`;
    case 'flag':
      return reach.flags.has(o.flag) ? '' : `flag ${o.flag} is never set`;
    case 'event':
      return reach.events.has(o.event) ? '' : `event ${o.event} never comes`;
    case 'synergy':
      return !o.synergy || DB.synergies.has(o.synergy) ? '' : `synergy ${o.synergy} does not exist`;
    case 'revive':
    case 'craft':
    case 'loot':
    case 'soulAct':
      return '';
  }
}

describe('sources', () => {
  it('gives every objective of every quest a source', () => {
    const bad: string[] = [];
    for (const q of DB.quests.all()) q.objectives.forEach((o, i) => missing(o) && bad.push(`${q.id} #${i + 1}: ${missing(o)}`));
    expect(bad).toEqual([]);
  });
  it('gives the objective of every achievement a source', () => {
    expect(DB.achievements.all().filter((a) => missing(a.objective)).map((a) => `${a.id}: ${missing(a.objective)}`)).toEqual([]);
  });
  it('gives every lore entry a source', () => {
    expect(DB.lore.all().map((l) => l.id).filter((id) => !loreSource(id))).toEqual([]);
  });
  it('lets lore quests succeed whatever the campaign decided', () => {
    // entries behind a decision exclude each other: a quest may not need the entry of one particular branch
    const bad = DB.quests.all().flatMap((q) =>
      q.objectives.flatMap((o) => {
        if (o.t !== 'lore' || !o.ids) return [];
        const always = o.ids.filter((id) => !DB.lore.get(id).unlockFlag?.startsWith('decision_') || q.requiresFlag === DB.lore.get(id).unlockFlag);
        return always.length >= Math.min(o.ids.length, o.count ?? o.ids.length) ? [] : [q.id];
      }),
    );
    expect(bad).toEqual([]);
  });
});

describe('the library tells things in their time', () => {
  it('opens no file of a warden before the expedition that ends with this warden', () => {
    const files = CHAPTERS.flatMap((c) => c.wardens.map((w, i) => ({ id: `lore_akte_${w.split('_mb_')[1]}`, exp: `${c.k}_exp${i + 1}`, quest: `mq_${c.k}_${i + 1}` })));
    expect(files.filter((x) => !DB.lore.has(x.id))).toEqual([]);
    // some are handed out by the main quest of the expedition instead
    const early = files.filter((x) => DB.lore.get(x.id).unlockFlag !== `exp_${x.exp}_done` && !DB.quests.get(x.quest).rewards.lore?.includes(x.id));
    expect(early).toEqual([]);
  });
  it('offers the chronicle from the arrival in the refuge on', () => {
    const first = DB.lore.all().filter((l) => /^lore_chronik_(0\d|10)$/.test(l.id));
    expect(first).toHaveLength(10);
    expect(first.map((l) => l.unlockFlag)).toEqual(first.map(() => 'story_prolog_seen'));
  });
});

describe('memories of the Ewige Finsternis', () => {
  const world = DB.lore.all().filter((l) => l.ngPlus && !l.region).map((l) => l.id);
  it('can be found in every region, after its own entries, and only there', () => {
    expect(world.length).toBeGreaterThan(0);
    for (const r of REGION_IDS) {
      const ng = finds(r, true);
      expect(world.filter((id) => !ng.includes(id)), r).toEqual([]);
      const firstWorld = ng.findIndex((id) => world.includes(id));
      expect(ng.slice(firstWorld).filter((id) => !world.includes(id)), r).toEqual([]);
      expect(finds(r, false).filter((id) => world.includes(id)), r).toEqual([]);
    }
  });
});
