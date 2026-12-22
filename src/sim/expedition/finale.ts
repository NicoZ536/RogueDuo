/** End of an expedition: outro, summary, results / failure. */
import { convertibleShards } from '../coop/runflags';
import { collectRemaining, lootLog } from '../interact';
import { buildSummary } from '../scenes/common';
import { lootWarnings } from './loot';
import type { ExpeditionScene } from './scene';

/** The finale room is cleared: outro cutscenes (decision dependent), then the results. */
export function finishFinale(s: ExpeditionScene): void {
  if (s.finaleCleared) return;
  s.finaleCleared = true;
  const exp = s.expedition;
  // repeated runs of a finished expedition go straight to the results
  const first = !!exp && !s.flags.has(exp.completeFlag);
  const cutscene = (id: string | undefined): { k: 'cutscene' | 'dialog'; id: string }[] => (first && id ? [{ k: 'cutscene', id }] : []);
  s.halt(false);
  s.story.play(cutscene(exp?.outroCutscene), () => {
    // decision dependent ending: the first variant whose flag is set (flags may have been set by the outro)
    const variant = exp?.outroVariants?.find((v) => s.flags.has(v.flag));
    s.story.play([...cutscene(variant?.cutscene), ...cutscene(exp?.epilogueCutscene)], () => s.finish(true));
  });
}

/** End the run: flags, totals, summary, results / failed phase. Loot already granted stays. */
export function finishRun(s: ExpeditionScene, success: boolean): void {
  const w = s.w;
  const ex = w.run.expedition;
  if (s.done || !ex) return;
  s.halt(true);
  if (success) collectRemaining(w);
  s.story.reset();
  s.enc.stop();
  s.closeDoors();
  const exp = s.expedition;
  if (success) {
    if (exp) s.setFlag(exp.completeFlag);
    const boss = w.counters.bossKilled;
    if (boss && exp && exp.finale === 'boss') {
      s.setFlag(`${boss}_dead`);
      if (s.region) s.setFlag(`seal_${s.region.order}_restored`);
    }
  }
  w.counters.xp = Math.round(w.counters.xp * ex.rewardMul * (success ? 1 : 0.5));
  w.counters.soulShards = Math.round(convertibleShards(w) * (success ? 1 : 0.5));
  const summary = buildSummary(w, s.setup, success, ex.time);
  summary.loot = lootLog(w).slice();
  summary.quests = s.newFlags.slice();
  summary.newLore = s.newLore.slice();
  w.rules.combat = false;
  w.rules.loadoutChange = true;
  w.run.ready[0] = w.run.ready[1] = false;
  w.run.shop = null;
  w.run.event = null;
  w.run.challenge = null;
  w.run.boonChoice[0] = w.run.boonChoice[1] = null;
  for (const id of lootWarnings) s.warn(`loot table "${id}" is not registered — built-in default used`);
  w.setSummary(summary);
  w.setPhase(success ? 'results' : 'failed');
  w.setObjective(success ? 'Expedition abgeschlossen' : 'Expedition gescheitert');
  let downs = 0;
  for (const p of summary.players) downs += p.downs;
  w.emit({ t: 'grant', gid: w.nextGrantId(), player: -1, xp: summary.xp, soulShards: summary.soulShards, source: 'run_end' });
  w.emit({
    t: 'progress',
    ev: { p: 'expedition', region: s.setup.regionId, expedition: s.setup.expeditionId, difficulty: s.diff ? s.diff.order : 0, modifiers: ex.modifiers.length, downs, minutes: ex.time / 60, success, ngPlus: s.setup.ngPlus },
  });
  w.emit({ t: 'announce', text: success ? 'Expedition abgeschlossen' : 'Gescheitert', style: success ? 'success' : 'warning' });
  w.emit({ t: 'music', id: success ? 'music_victory' : 'music_defeat' });
  w.emit({ t: 'runEnd', summary });
}
