/** Start of a run: level, modifiers, story beats, map and enemy pool, and the RunState the players see. */
import { decisionOf } from '../../data/decisions';
import { modifierAtHome, modifierFitsRegion, runRewardMul } from '../../data/modifiers';
import { DB } from '../../data/registry';
import { ensureRunInit } from '../coop/runflags';
import { portalSparks } from '../coop/teamflags';
import { lootLog } from '../interact';
import { modifierRisk } from '../rewards';
import { beginScene, resetPlayersForRun, setModifiers } from '../scenes/common';
import { buildEnemyPool } from './encounter';
import { FREE_EXPEDITION_LAYERS, generateExpeditionMap } from './map';
import type { ExpeditionScene } from './scene';

export function setUpRun(s: ExpeditionScene): void {
  const w = s.w;
  const setup = s.setup;
  beginScene(w, { downed: 'coop', aiEnabled: true, combat: true, loadoutChange: false });
  lootLog(w).length = 0;
  w.difficultyId = setup.difficulty;
  w.ngPlus = setup.ngPlus;
  const region = (s.region = DB.regions.find(setup.regionId) ?? null);
  const exp = (s.expedition = region ? (region.expeditions.find((e) => e.id === setup.expeditionId) ?? null) : null);
  s.diff = DB.difficulties.find(setup.difficulty) ?? null;
  if (!region) s.warn(`region "${setup.regionId}" is not registered — generic rooms and fallback enemies`);
  if (!exp && setup.expeditionId !== 'free') s.warn(`expedition "${setup.expeditionId}" is unknown — running a free expedition`);
  for (const f of w.campaign.flags) s.flags.add(f);

  let level = exp ? exp.enemyLevel : 0;
  if (!level) {
    let sum = 0;
    let n = 0;
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (p) {
        sum += p.loadout.level;
        n++;
      }
    }
    level = n > 0 ? Math.round(sum / n) : 1;
    if (region) level = Math.max(region.levels[0], level);
  }
  s.baseLevel = s.level = w.enemyLevel = Math.max(1, level);
  w.reviveTokens = portalSparks(w);
  w.soloSparks = w.reviveTokens - 1;

  // modifiers: unknown ids, NG+-only ones outside NG+ and those of another region are dropped (they would pay for a
  // danger that never comes); the difficulty adds forced ones
  const mods: string[] = [];
  for (const id of setup.modifiers) {
    const def = DB.modifiers.find(id);
    if (!def) continue;
    if (def.ngPlus && !setup.ngPlus) {
      s.warn(`modifier "${id}" needs Ewige Finsternis`);
      continue;
    }
    if (!modifierFitsRegion(def, setup.regionId)) {
      s.warn(`modifier "${id}" belongs to another region than "${setup.regionId}"`);
      continue;
    }
    if (!mods.includes(id)) mods.push(id);
  }
  const forced = s.diff ? s.diff.forcedModifiers : 0;
  if (forced > 0) {
    // generic modifiers and those of this region only; none takes a Seelenfunke the portal has promised
    const cand = DB.modifiers.all().filter((m) => (!m.ngPlus || setup.ngPlus) && !mods.includes(m.id) && modifierAtHome(m, setup.regionId) && m.script !== 'mod_fewer_sparks' && modifierFits(m.id, mods));
    s.rng.shuffle(cand as unknown[]);
    for (let i = 0; i < cand.length && i < forced; i++) if (modifierFits(cand[i].id, mods)) mods.push(cand[i].id);
  }
  resetPlayersForRun(w, true);
  setModifiers(w, mods);
  resetPlayersForRun(w, false);

  // story beats that still have to be staged; a finished one returns only with a question the run asks again
  const beats: string[] = [];
  s.afterBeat = '';
  if (exp) {
    const told = s.flags.has(exp.completeFlag);
    const list = exp.storyBeats.slice();
    const after = exp.finale === 'boss' && list.length >= 2 ? (list.pop() as string) : '';
    if (!told && DB.storyBeats.has(after)) s.afterBeat = after;
    for (const id of list) {
      const def = DB.storyBeats.find(id);
      if (!def) {
        if (!told) s.warn(`story beat "${id}" is not registered — no story room`);
        continue;
      }
      const question = def.dialog ? decisionOf(def.dialog) : undefined;
      if ((told || w.campaign.seenEvents.includes(id)) && !(question && s.reopens(question))) continue;
      beats.push(id);
    }
  }
  const order = s.diff ? s.diff.order : 0;
  s.gen = generateExpeditionMap({
    seed: setup.seed,
    // StoryExpeditionDef.layers counts the layers BETWEEN start and finale
    layers: exp ? exp.layers + 2 : FREE_EXPEDITION_LAYERS,
    finale: exp ? exp.finale : 'miniboss',
    elites: 1 + order,
    storyBeats: beats,
  });
  s.finaleEnemy = exp ? exp.finaleEnemy : region && region.minibosses.length > 0 ? s.rng.pick(region.minibosses) : '';
  s.stageNo = exp && region ? region.expeditions.indexOf(exp) + 1 : 3;
  s.pool = buildEnemyPool(region, s.stageNo);
  for (const m of s.pool.warnings) s.warn(m);

  w.run.expedition = {
    setup,
    name: exp ? exp.name : region ? `Freie Expedition: ${region.name}` : 'Freie Expedition',
    map: s.gen.map,
    roomIndex: 0,
    roomType: 'start',
    time: 0,
    shards: 0,
    keys: 0,
    rewardMul: runRewardMul(modifierRisk(w), s.diff),
    modifiers: w.modifiers.map((m) => m.def.id),
  };
  s.syncAmbience();
  w.run.voteResult = null;
  ensureRunInit(w);
  s.done = false;
  s.finaleCleared = false;
  w.emit({ t: 'announce', text: w.run.expedition.name, sub: region ? region.subtitle : undefined, style: 'region' });
  if (region) w.emit({ t: 'music', id: region.music.explore });
}

function modifierFits(id: string, active: readonly string[]): boolean {
  const def = DB.modifiers.find(id);
  if (!def) return false;
  for (const a of active) {
    const o = DB.modifiers.find(a);
    if ((def.excludes && def.excludes.includes(a)) || (o && o.excludes && o.excludes.includes(id))) return false;
  }
  return true;
}
