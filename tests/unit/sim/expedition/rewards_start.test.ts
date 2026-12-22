/**
 * Risk against reward on the real difficulties, modifiers and loot tables: a higher difficulty and every modifier make
 * better loot, and the portal tells the truth — loot factor, Seelenfunken, regional modifiers, consumables.
 */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content/progression';
import { DB, campaign, drain, gotoRoom, loadout, lootService, place, scene, SETUP, stepSec } from './kit';
import { FEATURE } from '../../../../src/data/content/hub/config';
import { ECONOMY } from '../../../../src/data/content/items/economy';
import { EVENTS } from '../../../../src/data/content/world/shared/events';
import { createCampaign } from '../../../../src/meta/campaign';
import { createLootService, shiftRarityWeights } from '../../../../src/meta/loot';
import { REGION_IDS, type Rarity } from '../../../../src/shared/ids';
import { Rng } from '../../../../src/shared/rng';
import { GameSimImpl } from '../../../../src/sim';
import { PickupKind, type CampaignView, type ExpeditionSetup, type LootRollOptions, type LootService, type PlayerLoadout } from '../../../../src/sim/api';
import { DTYPE_INDEX } from '../../../../src/sim/core/stats';
import { dealDamage } from '../../../../src/sim/combat/damage';
import { HF } from '../../../../src/sim/combat/flags';
import { LAST_SPARK_DELAY } from '../../../../src/sim/coop/revive';
import { REGIONAL_CONSUMABLE_WEIGHT, lootTable, rollConsumable, rollItemsPerPlayer } from '../../../../src/sim/expedition/loot';
import { collectRemaining } from '../../../../src/sim/interact';
import { applyOutcome } from '../../../../src/sim/expedition/services';
import { rewardPreview, summarize } from '../../../../src/ui/panels/expedition/portal/model';

const LADDER = DB.difficulties.all().slice().sort((a, b) => a.order - b.order);
const FREE: ExpeditionSetup = { ...SETUP, expeditionId: 'free', modifiers: [] };

function sim(players: PlayerLoadout[], camp: CampaignView = campaign(), loot: LootService = lootService()): GameSimImpl {
  return new GameSimImpl({ seed: 99, players, campaign: camp, loot });
}
/** Start a run and drop one boss table; what the loot service was asked for. */
function asked(setup: Partial<ExpeditionSetup>, prepare?: (s: GameSimImpl) => void): { items: LootRollOptions[]; artifactFind: number[] } {
  const base = lootService();
  const items: LootRollOptions[] = [];
  const artifactFind: number[] = [];
  const g = sim([loadout()], campaign(), {
    ...base,
    rollItem: (rng, o) => (items.push(o), base.rollItem(rng, o)),
    rollArtifact: (rng, o) => (artifactFind.push(o.magicFind), base.rollArtifact(rng, o)),
  });
  g.startExpedition({ ...FREE, ...setup });
  prepare?.(g);
  items.length = 0;
  for (let i = 0; i < 12; i++) scene(g).dropLoot('loot_boss', 8, 8, { items: 1 });
  expect(artifactFind.length).toBeGreaterThan(0);
  return { items, artifactFind };
}
function share(table: string, rarity: Rarity, o: LootRollOptions): number {
  const weights = shiftRarityWeights(lootTable(table).rarityWeights, o.magicFind, o.lootQuality);
  let sum = 0;
  for (const v of Object.values(weights)) sum += v;
  return weights[rarity] / sum;
}

describe('better loot for more risk', () => {
  it('every difficulty beats the one below it, exactly by the factor the portal shows', () => {
    expect(LADDER.length).toBeGreaterThanOrEqual(5);
    let before = { legendary: 0, epic: 0, find: -1 };
    for (const d of LADDER) {
      const { items, artifactFind } = asked({ difficulty: d.id, ngPlus: !!d.ngPlus }, (g) => (g.world.modifiers = []));
      const o = items[0]!;
      expect(o.lootQuality, d.id).toBeCloseTo(rewardPreview(d, []).loot, 6);
      const now = { legendary: share('loot_boss', 'legendary', o), epic: share('loot_elite', 'epic', o), find: artifactFind[0]! };
      expect(now.legendary, d.id).toBeGreaterThan(before.legendary);
      expect(now.epic, d.id).toBeGreaterThan(before.epic);
      expect(now.find, d.id).toBeGreaterThan(before.find);
      before = now;
    }
  });

  it('chosen modifiers and curses picked up on the way raise it, too', () => {
    const veteran = DB.difficulties.get('veteran');
    const plain = asked({ difficulty: 'veteran' });
    const mods = ['mod_blutdurst', 'mod_elitejagd'];
    const risky = asked({ difficulty: 'veteran', modifiers: mods });
    expect(risky.items[0]!.lootQuality).toBeCloseTo(rewardPreview(veteran, mods).loot, 6);
    expect(share('loot_boss', 'legendary', risky.items[0]!)).toBeGreaterThan(share('loot_boss', 'legendary', plain.items[0]!));
    expect(risky.artifactFind[0]).toBeGreaterThan(plain.artifactFind[0]!);
    const cursed = asked({ difficulty: 'veteran' }, (g) => applyOutcome(scene(g), { weight: 1, text: '', curse: 'mod_blutdurst' }));
    expect(cursed.items[0]!.lootQuality).toBeCloseTo(rewardPreview(veteran, ['mod_blutdurst']).loot, 6);
  });

  it('gold and experience: the run pays what the portal shows, on every difficulty', () => {
    for (const d of LADDER) {
      const g = sim([loadout()]);
      g.startExpedition({ ...FREE, difficulty: d.id, ngPlus: !!d.ngPlus, modifiers: ['mod_blutdurst'] });
      const ex = g.run.expedition!;
      expect(ex.modifiers.length, d.id).toBe(1 + d.forcedModifiers);
      expect(ex.rewardMul, d.id).toBeCloseTo(rewardPreview(d, ex.modifiers).rewardMul, 6);
    }
  });

  it('the real generator hands out more legendary items on Verdammnis than on Wanderer', () => {
    const count = (difficulty: string): number => {
      const g = sim([loadout()], campaign(), createLootService());
      g.startExpedition({ ...FREE, difficulty });
      g.world.modifiers = [];
      let n = 0;
      const ctx = scene(g).lootCtx({ level: 40 });
      for (let i = 0; i < 6000; i++) {
        const item = rollItemsPerPlayer(g.world, lootTable('loot_boss'), ctx)[0]!;
        if (item.rarity === 'legendary' || item.rarity === 'mythic') n++;
      }
      return n;
    };
    const low = count('wanderer');
    const high = count('verdammnis');
    expect(low).toBeGreaterThan(600);
    expect(high).toBeGreaterThan(low * 1.1);
  });
});

describe('Seelenfunken: the portal shows what the run starts with', () => {
  const SPARK = { talents: { prm_seelenfunke: 1 } };
  /** Portal number before the start, HUD number after it. */
  function compare(portal: number, players: PlayerLoadout[], over: Partial<ExpeditionSetup> = {}, coopTalents: Record<string, number> = {}): { shown: number; real: number; g: GameSimImpl } {
    const g = sim(players, campaign({ hubLevels: { portal }, coopTalents }));
    g.enterHub();
    const c = createCampaign('t');
    c.hubLevels.portal = portal as never;
    const setup = { ...FREE, ...over };
    // what the guest gets over the wire is the run state, nothing else
    const run = JSON.parse(JSON.stringify(g.run)) as typeof g.run;
    const shown = summarize(c, setup, { coop: players.length > 1, sparks: run.startSparks }).reviveTokens;
    g.startExpedition(setup);
    for (let i = 0; i < players.length; i++) expect(g.hud(i).reviveTokens).toBe(shown);
    return { shown, real: g.hud(0).reviveTokens, g };
  }

  it('for every portal level, alone and for two', () => {
    const duo = [1, 2, 3, 4, 5].map((l) => compare(l, [loadout('vernichter'), loadout('arkanistin')]).real);
    expect(duo).toEqual([2, 2, 3, 3, 4]);
    const solo = [1, 2, 3, 4, 5].map((l) => compare(l, [loadout('vernichter')]).real);
    expect(solo).toEqual([1, 1, 2, 2, 3]);
  });

  it('with the talents of both players, the modifier that costs one, and forced modifiers', () => {
    const duo = [loadout('vernichter', SPARK), loadout('arkanistin', SPARK)];
    expect(compare(3, duo, {}, { coop_seelenfunke: 1 }).real).toBe(3 + 3);
    expect(compare(3, duo, { modifiers: ['mod_schwindende_funken'] }).real).toBe(3 + 2 - 1);
    expect(compare(1, [loadout('vernichter', SPARK)]).real).toBe(2);
    expect(compare(1, [loadout('vernichter')], { modifiers: ['mod_schwindende_funken'] }).real).toBe(0);
    // forced modifiers are only drawn at the start: none of them may break the promise
    for (let seed = 1; seed <= 25; seed++) expect(compare(1, [loadout('vernichter'), loadout('arkanistin')], { difficulty: 'verdammnis', seed }).real).toBe(2);
  });

  it('alone every spark really lifts the player up, and the number counts down', () => {
    const { g, real } = compare(3, [loadout('vernichter')]);
    const p = g.world.players[0]!;
    const fall = (): void => {
      p.actor.invulnT = 0;
      dealDamage(g.world, null, p.actor, 1e12, DTYPE_INDEX.physical, HF.True | HF.Unavoidable, null, null);
    };
    for (let left = real - 1; left >= 0; left--) {
      fall();
      expect(p.dead).toBe(false);
      expect(g.hud(0).reviveTokens).toBe(left);
      stepSec(g, LAST_SPARK_DELAY + 0.1);
      expect(p.actor.downed).toBe(false);
    }
    fall();
    expect(p.dead).toBe(true);
    expect(g.run.phase).toBe('failed');
  });

  it('sparks the two have spent do not come back when one of them leaves', () => {
    for (const [spent, alone] of [[0, 3], [2, 2], [4, 1]] as const) {
      const { g, real } = compare(5, [loadout('vernichter'), loadout('arkanistin')]);
      g.world.reviveTokens -= spent;
      expect(g.hud(0).reviveTokens).toBe(real - spent);
      g.setConnected(1, false);
      expect(g.hud(0).reviveTokens, `${spent} spent`).toBe(alone);
      g.setConnected(1, true);
      expect(g.hud(0).reviveTokens).toBe(real - spent);
    }
  });

  it('portal level 5 promises only what it unlocks; Ewige Finsternis opens with the story, not with the portal', () => {
    const levels = DB.hubBuildings.get('portal').levels;
    const known = Object.values(FEATURE) as string[];
    for (const l of levels) for (const key of l.unlocks) expect(known.some((k) => key === k || key.startsWith(k + '.')), key).toBe(true);
    const top = levels.find((l) => l.level === 5)!;
    expect(top.desc).toContain('Vierter Seelenfunke');
    expect(top.desc).not.toMatch(/Ewige/);
    expect(top.unlocks).toEqual(['portal.sparks.4']);
  });
});

describe('regional modifiers', () => {
  it('the host drops those of another region together with their reward', () => {
    const g = sim([loadout()]);
    g.startExpedition({ ...FREE, modifiers: ['mod_al_glutregen', 'mod_fk_ewiger_winter', 'mod_blutdurst'] });
    const ex = g.run.expedition!;
    expect(ex.modifiers).toEqual(['mod_blutdurst']);
    expect(ex.rewardMul).toBeCloseTo(1.2, 6);
    expect(scene(g).warnings.filter((m) => m.includes('another region')).length).toBe(2);
  });

  it('keeps them at home, and „Tiefe Sonne“ everywhere because it brings its pulse along', () => {
    const g = sim([loadout()]);
    g.startExpedition({ ...FREE, regionId: 'aschelande', modifiers: ['mod_al_glutregen'] });
    expect(g.run.expedition!.modifiers).toEqual(['mod_al_glutregen']);
    g.enterHub();
    g.startExpedition({ ...FREE, modifiers: ['mod_fi_tiefe_sonne'] });
    expect(g.run.expedition!.modifiers).toEqual(['mod_fi_tiefe_sonne']);
  });

  it('„Tiefe Sonne“ brings its danger into the forest, as its text says: whoever stands alone in the dark is hit', () => {
    const g = sim([loadout('vernichter'), loadout('arkanistin')]);
    g.startExpedition({ ...FREE, modifiers: ['mod_fi_tiefe_sonne'] });
    const w = g.world;
    const pulses = (): number => w.hazards.filter((h) => h.def.id === 'hz_eclipse_pulse').length;
    expect(pulses()).toBe(0); // the start room is no fight
    gotoRoom(g, 'combat');
    expect(pulses()).toBe(1);
    w.rules.aiEnabled = false; // what hurts now is the pulse
    const ids = [0, 1].map((i) => w.playerActor(i)!.id);
    let hits = 0;
    for (let t = 0; t < 200; t++) {
      place(g, 0, 2.5, 2.5);
      place(g, 1, w.layout.w - 2.5, w.layout.h - 2.5);
      stepSec(g, 0.1);
      for (const e of drain(g)) if (e.t === 'damage' && e.dtype === 'shadow' && ids.includes(e.target)) hits++;
    }
    expect(hits).toBeGreaterThan(0);
  });
});

describe('consumables as loot', () => {
  const unlimited = ECONOMY.defaultPotion;
  const pool = DB.consumables.all().filter((c) => c.drop);

  it('everything but the unlimited healing potion can be found somewhere', () => {
    expect(DB.consumables.get(unlimited).drop).toBeUndefined();
    expect(DB.consumables.all().filter((c) => !c.drop).map((c) => c.id)).toEqual([unlimited]);
    for (const c of pool) {
      expect(c.drop!.weight, c.id).toBeGreaterThan(0);
      // found by the end of the story at the latest
      expect(c.drop!.minLevel, c.id).toBeLessThanOrEqual(50);
      for (const r of c.drop!.regions ?? []) expect(REGION_IDS).toContain(r);
    }
  });

  it('level and region decide what turns up', () => {
    const roll = (level: number, region: (typeof REGION_IDS)[number]): Map<string, number> => {
      const rng = new Rng(5);
      const n = new Map<string, number>();
      for (let i = 0; i < 3000; i++) {
        const c = rollConsumable(rng, level, region)!;
        expect(c.drop!.minLevel).toBeLessThanOrEqual(level);
        n.set(c.id, (n.get(c.id) ?? 0) + 1);
      }
      return n;
    };
    expect([...roll(1, 'fluesterwald').keys()].sort()).toEqual(['potion_laeuterung', 'potion_regen']);
    const late = roll(55, 'aschelande');
    expect(late.size).toBe(pool.length);
    const home = late.get('elixir_glut')! / roll(55, 'frostkrone').get('elixir_glut')!;
    expect(home).toBeGreaterThan(REGIONAL_CONSUMABLE_WEIGHT * 0.6);
  });

  it('a boss table drops them, and picking one up fills the stock', () => {
    const g = sim([loadout()]);
    g.startExpedition(FREE);
    const w = g.world;
    const found = new Set<string>();
    for (let i = 0; i < 60; i++) {
      w.pickups.length = 0;
      scene(g).dropLoot('loot_boss', 8, 8, { level: 20 });
      for (const pk of w.pickups) if (pk.kind === PickupKind.Consumable) found.add(pk.ref);
    }
    expect(found.size).toBeGreaterThan(4);
    expect(found.has(unlimited)).toBe(false);
    // picked up, it is granted to both players' stock under its own id
    w.pickups.length = 0;
    while (!w.pickups.some((pk) => pk.kind === PickupKind.Consumable)) scene(g).dropLoot('loot_boss', 8, 8, { level: 20 });
    const ref = w.pickups.find((pk) => pk.kind === PickupKind.Consumable)!.ref;
    drain(g);
    collectRemaining(w);
    expect(drain(g).some((e) => e.t === 'grant' && e.player === -1 && (e.consumables?.[ref] ?? 0) >= 1)).toBe(true);
  });

  it('the shared event rooms give nothing that everybody has anyway', () => {
    let rewards = 0;
    for (const e of EVENTS) {
      for (const o of e.options) {
        for (const out of o.outcomes) {
          const c = out.reward?.consumables;
          if (!c) continue;
          rewards++;
          for (const id of Object.keys(c)) expect(DB.consumables.has(id), `${e.id}: ${id}`).toBe(true);
          expect(Object.keys(c), e.id).not.toContain(unlimited);
        }
      }
    }
    expect(rewards).toBeGreaterThanOrEqual(3);
  });
});
