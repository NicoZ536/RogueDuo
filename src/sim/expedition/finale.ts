/** End of an expedition: outro, summary, results / failure. */
import { DB } from '../../data/registry';
import { ANIM_IDS } from '../../data/types';
import { interruptCast } from '../abilities/cast';
import { CAST_IDLE } from '../abilities/types';
import { convertibleShards } from '../coop/runflags';
import { collectRemaining, lootLog } from '../interact';
import { buildSummary } from '../scenes/common';
import { lootWarnings } from './loot';
import type { ExpeditionScene } from './scene';

const ANIM_VICTORY = ANIM_IDS.indexOf('victory');
const ANIM_DEFEAT = ANIM_IDS.indexOf('defeat');
/** Seconds of the cheer until the arm is up / until it is over (render/anim/clips/humanoid.ts). */
const VICTORY_PEAK = 0.4;
const VICTORY_TIME = 1.6;

/**
 * The finale room is cleared: outro cutscenes (decision dependent), then the results. Repeated runs of a finished
 * expedition go straight to the results — unless this run reached an ending nobody has seen yet, or the outro asks
 * something this campaign never answered.
 */
export function finishFinale(s: ExpeditionScene): void {
  if (s.finaleCleared) return;
  s.finaleCleared = true;
  const exp = s.expedition;
  const first = !!exp && !s.flags.has(exp.completeFlag);
  const cutscene = (play: boolean, id: string | undefined): { k: 'cutscene' | 'dialog'; id: string }[] => (play && id ? [{ k: 'cutscene', id }] : []);
  const outro = DB.cutscenes.find(exp?.outroCutscene);
  s.halt(false);
  s.story.play(cutscene(first || (!!outro && s.story.questions(outro).length > 0), exp?.outroCutscene), () => {
    // the ending of this run's choice; without one the ending that counts (decisions may have been taken in the outro)
    const variant = exp?.outroVariants?.find((v) => s.story.counts(v.flag));
    const tell = first || (!!variant && s.story.choseNow(variant.flag) && !endingSeen(s, variant));
    s.story.play([...cutscene(tell, variant?.cutscene), ...cutscene(tell, exp?.epilogueCutscene)], () => s.finish(true));
  });
}

/** Was this ending shown before this run? (Its flag alone does not say so: older saves got it without the scene.) */
function endingSeen(s: ExpeditionScene, v: { flag: string; cutscene: string }): boolean {
  const seen = s.w.campaign.seenCutscenes;
  return seen ? seen.includes(v.cutscene) : !s.newFlags.includes(v.flag);
}

/** Heroes who still stand cheer; after a failure everybody sinks to their knees and stays there. */
function poseHeroes(s: ExpeditionScene, success: boolean): void {
  for (let i = 0; i < 2; i++) {
    const p = s.w.players[i];
    if (!p || (success && !p.up)) continue;
    if (p.cast.state !== CAST_IDLE) interruptCast(s.w, p);
    const a = p.actor;
    a.anim = success ? ANIM_VICTORY : ANIM_DEFEAT;
    a.animSeq = (a.animSeq + 1) & 0xffff;
    a.animDur = success ? VICTORY_PEAK : 0;
    a.animT = success ? VICTORY_TIME : 1e9;
  }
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
  poseHeroes(s, success);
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
