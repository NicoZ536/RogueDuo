/**
 * Boss endings with the real story content: a decision is taken once per campaign, repeats neither ask nor pay again,
 * the threshold of Nharos asks every time and tells the ending chosen in THIS run, bosses remember the players in
 * Ewige Finsternis, heroes cheer or sink down. The rules: docs/STORY_INDEX.md §4.6.
 */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content/enemies';
import { decisionsIn } from '../../../../src/data/decisions';
import { ANIM_IDS, type BossDef, type StoryExpeditionDef } from '../../../../src/data/types';
import type { CampaignView, ExpeditionSetup, SimEvent } from '../../../../src/sim/api';
import { killActor } from '../../../../src/sim/combat/damage';
import { playerDowned } from '../../../../src/sim/coop/revive';
import { VOTE_TIMEOUT } from '../../../../src/sim/expedition/story';
import { Bots, DB, begin, campaign, drain, loadout, mkSim, scene, stepN, stepSec } from './kit';

const BOSSES = DB.regions.all().map((r) => {
  const exp = r.expeditions.find((e) => e.finale === 'boss') as StoryExpeditionDef;
  return { region: r.id, exp, boss: DB.enemies.get(exp.finaleEnemy) as BossDef };
});
const OTHERS = BOSSES.filter((b) => b.region !== 'finsternis');
const FI = BOSSES.find((b) => b.region === 'finsternis')!;

interface Opts {
  camp?: Partial<CampaignView>;
  setup?: Partial<ExpeditionSetup>;
  /** Votes of the two players (option index); default: option 0. */
  votes?: [number, number];
  players?: number;
}
/** Straight into the boss room, defeat the boss, watch everything, stop at the results. */
function finish(b: (typeof BOSSES)[number], o: Opts = {}) {
  const team = o.players === 1 ? [loadout('vernichter')] : [loadout('vernichter'), loadout('arkanistin')];
  const sim = mkSim(team, 99, campaign(o.camp));
  const s = begin(sim, { regionId: b.region, expeditionId: b.exp.id, ...o.setup });
  drain(sim);
  const last = s.gen.layers[s.gen.layers.length - 1]![0]!;
  s.enterRoom(last);
  const bots = new Bots(sim, { fight: false });
  const asked: string[] = [];
  const watch = (until: () => boolean, limit: number, what: string): void => {
    let open = '';
    while (!until()) {
      const d = sim.run.dialog;
      const id = d?.choosing ? d.id : '';
      if (id && id !== open) asked.push(id);
      open = id;
      if (d?.choosing && DB.dialogs.get(d.id).choices!.some((c) => c.setFlags)) for (let i = 0; i < team.length; i++) if (sim.run.votes[i]! < 0) sim.command(i, { c: 'vote', choice: o.votes?.[i] ?? 0 });
      bots.step();
      if (bots.tick > limit * 60) throw new Error(`${what}: phase ${sim.run.phase}, dialog ${JSON.stringify(d)}, cutscene ${sim.run.cutscene}`);
    }
  };
  watch(() => s.rt.state === 2, 300, 'the fight');
  const before = { asked: asked.splice(0), played: s.story.played.slice() };
  killActor(sim.world, sim.world.getAlive(s.rt.bossId)!, null);
  watch(() => sim.run.phase === 'results', 900, 'results');
  const ev = bots.events;
  return {
    sim,
    s,
    asked,
    before,
    cutscenes: ev.flatMap((e) => (e.t === 'cutscene' ? [e.id] : [])),
    played: s.story.played,
    flags: ev.flatMap((e) => (e.t === 'progress' && e.ev.p === 'flag' ? [e.ev.flag] : [])),
    events: ev.flatMap((e) => (e.t === 'progress' && e.ev.p === 'event' ? [e.ev.id] : [])),
    rewards: ev.filter((e) => e.t === 'grant' && e.source === 'event') as Extract<SimEvent, { t: 'grant' }>[],
    announced: ev.flatMap((e) => (e.t === 'announce' ? [e.text] : [])),
  };
}
const optionFlags = (dialogId: string): string[] => DB.dialogs.get(dialogId).choices!.flatMap((c) => c.setFlags?.slice(0, 1) ?? []);
const questions = (b: (typeof BOSSES)[number]) => decisionsIn(DB.cutscenes.get(b.boss.deathCutscene!));

describe('repeating a boss', () => {
  it('every boss has a short repeat scene without the question — except the threshold, which asks again', () => {
    expect(BOSSES).toHaveLength(7);
    for (const b of BOSSES) {
      const full = DB.cutscenes.get(b.boss.deathCutscene!);
      const short = DB.cutscenes.get(full.repeatWith!);
      expect(short.steps.length, b.boss.id).toBeLessThan(full.steps.length);
      expect(decisionsIn(short).map((d) => d.id), b.boss.id).toEqual(b === FI ? ['dlg_dec_schwelle'] : []);
    }
  });

  for (const b of OTHERS) {
    it(`${b.boss.id}: the first victory asks, the second neither asks nor pays nor adds a flag`, () => {
      const first = finish(b, { votes: [1, 1] });
      const ids = questions(b).map((d) => d.id);
      for (const id of ids) {
        expect(first.asked).toContain(id);
        expect(first.flags).toContain(optionFlags(id)[1]);
      }
      const pays = ids.some((id) => DB.dialogs.get(id).choices![1]!.reward);
      if (pays) expect(first.rewards.length).toBeGreaterThan(0);
      const camp = { flags: [...first.s.flags] };
      const again = finish(b, { camp, votes: [0, 0] });
      expect(again.asked).toEqual([]);
      expect(again.cutscenes).toEqual([DB.cutscenes.get(b.boss.deathCutscene!).repeatWith]);
      expect(again.rewards).toEqual([]);
      expect([...again.s.flags].sort()).toEqual(camp.flags.sort());
    });
  }

  it('a finished campaign that was never asked gets the full scene with the question', () => {
    const b = OTHERS[0]!;
    const r = finish(b, { camp: { flags: [b.exp.completeFlag] } });
    expect(r.cutscenes).toContain(b.boss.deathCutscene);
    expect(r.asked).toContain(questions(b)[0]!.id);
  });

  it('a run lost after the vote keeps the answer: the full scene plays, the question is not put again', () => {
    const b = OTHERS[0]!;
    const q = questions(b)[0]!;
    const r = finish(b, { camp: { flags: [q.options[1]!] }, votes: [0, 0] });
    expect(r.cutscenes).toContain(b.boss.deathCutscene);
    expect(r.asked).not.toContain(q.id);
    expect(r.announced).toContain('Eure Entscheidung steht');
    expect(r.s.flags.has(q.options[0]!)).toBe(false);
    // … and the branch of the option on record is told
    const next = DB.dialogs.get(q.id).choices!.find((c) => c.setFlags?.[0] === q.options[1])!.next;
    if (next) expect(r.played).toContain(next);
  });

  it('Ewige Finsternis asks again as long as the answers so far withhold a key of the third way', () => {
    const b = OTHERS.find((x) => x.boss.id === 'boss_waldhueter')!;
    const q = questions(b)[0]!;
    const key = DB.dialogs.get(q.id).choices!.find((c) => c.setFlags!.includes('key_geleit'))!;
    const other = q.options.find((o) => o !== key.setFlags![0])!;
    const ng = { ngPlus: true };
    const locked = { flags: ['ngplus_unlocked', b.exp.completeFlag, other], ngPlusLevel: 1 };
    const pick = DB.dialogs.get(q.id).choices!.indexOf(key);
    const r = finish(b, { camp: locked, setup: ng, votes: [pick, pick] });
    expect(r.asked).toContain(q.id);
    expect(r.s.flags.has('key_geleit')).toBe(true);
    expect(r.s.flags.has(other)).toBe(true); // nothing is taken away
    expect(finish(b, { camp: { ...locked, flags: [...locked.flags, 'key_geleit'] }, setup: ng }).asked).not.toContain(q.id);
  });
});

describe('the question of the chorus', () => {
  const run = (flags: string[], ngPlus: boolean) => {
    const sim = mkSim([loadout('vernichter')], 99, campaign({ flags, seenEvents: ['sb_ab_1', 'sb_ab_2'], lore: ['lore_ab_01'], ngPlusLevel: 1 }));
    const s = begin(sim, { regionId: 'abgrund', expeditionId: 'ab_exp1', ngPlus });
    return { sim, s, beats: s.gen.info.flatMap((i) => (i.beat ? [i.beat] : [])) };
  };
  const silent = ['ngplus_unlocked', 'exp_ab_exp1_done', 'decision_chor_schweigen'];
  it('comes back in Ewige Finsternis while the answer bars the way to an ending', () => {
    expect(run(silent, false).beats).toEqual([]);
    expect(run([...silent, 'decision_chor_antworten', 'story_chor_vertraut'], true).beats).toEqual([]);
    const { sim, s, beats } = run(silent, true);
    expect(beats).toEqual(['sb_ab_1']);
    s.enterRoom(s.gen.info.findIndex((i) => i.beat === 'sb_ab_1'));
    for (let i = 0; i < 60 * 200 && !sim.run.dialog?.choosing; i++) {
      if (i % 30 === 0) sim.command(0, { c: 'dialogNext' });
      stepN(sim, 1);
    }
    expect(sim.run.dialog).toMatchObject({ id: 'dlg_sb_ab_1', choosing: true });
    sim.command(0, { c: 'vote', choice: 0 });
    stepSec(sim, 3);
    expect(s.flags.has('story_chor_vertraut')).toBe(true);
    expect(s.flags.has('decision_chor_schweigen')).toBe(true);
    for (let i = 0; i < 60 * 100 && s.story.active; i++) {
      if (i % 30 === 0) sim.command(0, { c: 'dialogNext' });
      stepN(sim, 1);
    }
    expect(s.newLore).toEqual([]); // the tablet of the first visit is no find
  });
});

describe('the ending of this run', () => {
  const done = (...flags: string[]): string[] => [FI.exp.completeFlag, 'durchlass_bereit', ...flags];
  const SIEGEL = ['decision_schwelle_tragen', 'ending_siegel'];
  const OPEN = 1;

  it('an ending nobody has seen is told, with the epilogue; the first ending stays on record', () => {
    const r = finish(FI, { camp: { flags: done(...SIEGEL), seenCutscenes: ['cs_ending_siegel', 'cs_epilog'], decisions: { dlg_dec_schwelle: SIEGEL[0]! } }, votes: [OPEN, OPEN] });
    expect(r.asked).toContain('dlg_dec_schwelle');
    expect(r.cutscenes.slice(-2)).toEqual(['cs_ending_morgengrauen', 'cs_epilog']);
    expect(r.cutscenes).not.toContain('cs_ending_siegel');
    expect(r.flags).toEqual(expect.arrayContaining(['decision_schwelle_oeffnen', 'ending_morgengrauen']));
    expect(r.s.flags.has('ending_siegel')).toBe(true);
    // the epilogue follows the ending of this run although both flags are set
    const branch = DB.dialogs.get('dlg_epilog').choices!;
    const of = (flag: string): string => branch.find((c) => c.requiresFlag === flag)!.next!;
    expect(r.played).toContain(of('ending_morgengrauen'));
    expect(r.played).not.toContain(of('ending_siegel'));
  });

  it('the same ending once more goes straight to the results, but is reported as the one that counts', () => {
    const both = done(...SIEGEL, 'decision_schwelle_oeffnen', 'ending_morgengrauen');
    const seenCutscenes = ['cs_ending_siegel', 'cs_ending_morgengrauen', 'cs_epilog'];
    const r = finish(FI, { camp: { flags: [...both, 'boss_nharos_dead', 'seal_7_restored'], seenCutscenes, decisions: { dlg_dec_schwelle: 'decision_schwelle_tragen' } }, votes: [OPEN, OPEN] });
    expect(r.asked).toContain('dlg_dec_schwelle');
    expect(r.cutscenes).toEqual(['cs_boss_nharos_death_wieder']);
    expect(r.flags).toEqual(['decision_schwelle_oeffnen']);
    expect(r.rewards).toEqual([]);
  });

  it('a save holding the flag of an ending it never saw (the old bug) gets to see it', () => {
    const both = done(...SIEGEL, 'decision_schwelle_oeffnen', 'ending_morgengrauen');
    const r = finish(FI, { camp: { flags: both, seenCutscenes: ['cs_ending_siegel', 'cs_epilog'] }, votes: [OPEN, OPEN], players: 1 });
    expect(r.cutscenes.slice(-2)).toEqual(['cs_ending_morgengrauen', 'cs_epilog']);
  });

  it('first completion: the ending of the vote, also when a partner brought the flags of another one', () => {
    const r = finish(FI, { camp: { flags: ['durchlass_bereit', ...SIEGEL], seenCutscenes: ['cs_ending_siegel'] }, votes: [OPEN, OPEN] });
    expect(r.cutscenes.slice(-3)).toEqual(['cs_fi_exp3_outro', 'cs_ending_morgengrauen', 'cs_epilog']);
  });
});

describe('a partner who drops out during the vote', () => {
  it('no time limit while alone, and the full time again after the return', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
    const s = begin(sim, {});
    s.story.play([{ k: 'dialog', id: 'dlg_dec_wald', choiceOnly: true }]);
    stepSec(sim, 5);
    sim.setConnected(1, false);
    stepSec(sim, VOTE_TIMEOUT + 10);
    expect(sim.run.dialog!.choosing).toBe(true);
    sim.setConnected(1, true);
    stepSec(sim, VOTE_TIMEOUT - 2);
    expect(sim.run.voteResult).toBeNull();
    sim.command(0, { c: 'vote', choice: 1 });
    sim.command(1, { c: 'vote', choice: 1 });
    stepN(sim, 2);
    expect(sim.run.voteResult).toEqual({ choice: 1, tie: false });
  });
  it('whoever stays decides', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
    const s = begin(sim, {});
    s.story.play([{ k: 'dialog', id: 'dlg_dec_wald', choiceOnly: true }]);
    sim.command(1, { c: 'vote', choice: 0 });
    sim.setConnected(1, false);
    sim.command(0, { c: 'vote', choice: 1 });
    stepSec(sim, 3);
    expect(s.flags.has(optionFlags('dlg_dec_wald')[1]!)).toBe(true);
    expect(s.flags.has(optionFlags('dlg_dec_wald')[0]!)).toBe(false);
  });
});

describe('bosses remember in Ewige Finsternis', () => {
  for (const b of BOSSES) {
    it(`${b.boss.id} speaks to the players once`, () => {
      const id = `${DB.cutscenes.get(b.boss.introCutscene!).steps.flatMap((x) => (x.t === 'dialog' ? [x.id] : [])).find((x) => x.endsWith('_pre'))}_ng`;
      expect(DB.dialogs.has(id)).toBe(true);
      const flags = ['ngplus_unlocked', b.exp.completeFlag, 'durchlass_bereit', 'key_geleit', 'key_zeugin', 'key_vers', ...questions(b).map((d) => d.options[0]!)];
      const setup = { ngPlus: true };
      const r = finish(b, { camp: { flags, ngPlusLevel: 1 }, setup });
      expect(r.before.played).toContain(id);
      expect(r.events).toContain(id);
      const again = finish(b, { camp: { flags, ngPlusLevel: 1, seenEvents: [id] }, setup });
      expect(again.before.played).toEqual([]);
    });
  }
  it('an ordinary repeat starts the fight without a word', () => {
    const b = OTHERS[0]!;
    expect(finish(b, { camp: { flags: ['ngplus_unlocked', b.exp.completeFlag, questions(b)[0]!.options[0]!] } }).before.played).toEqual([]);
  });
});

describe('the last pose', () => {
  const VICTORY = ANIM_IDS.indexOf('victory');
  const DEFEAT = ANIM_IDS.indexOf('defeat');
  const run = () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
    begin(sim, {});
    return { sim, a: sim.world.players[0]!, b: sim.world.players[1]! };
  };
  it('victory: whoever stands cheers once, the fallen stay down', () => {
    const { sim, a, b } = run();
    playerDowned(sim.world, b);
    const seq = a.actor.animSeq;
    const lying = b.actor.anim;
    scene(sim).finish(true);
    expect(a.actor.anim).toBe(VICTORY);
    expect(a.actor.animSeq).toBe(seq + 1);
    expect(b.actor.anim).toBe(lying);
    stepSec(sim, 1);
    expect(a.actor.anim).toBe(VICTORY);
    stepSec(sim, 1.5);
    expect(a.actor.anim).not.toBe(VICTORY);
  });
  it('defeat: both kneel and stay there; the next expedition starts upright', () => {
    const { sim, a, b } = run();
    playerDowned(sim.world, b);
    scene(sim).finish(false);
    for (const p of [a, b]) expect(p.actor.anim).toBe(DEFEAT);
    stepSec(sim, 5);
    for (const p of [a, b]) expect(p.actor.anim).toBe(DEFEAT);
    sim.enterHub();
    stepN(sim, 2);
    for (const p of [a, b]) expect(p.actor.anim).not.toBe(DEFEAT);
  });
  it('given up while down: no spark is spent and nobody stands up after the end', () => {
    const sim = mkSim([loadout('vernichter')]);
    begin(sim, {});
    const p = sim.world.players[0]!;
    p.actor.invulnT = 0;
    playerDowned(sim.world, p);
    const sparks = sim.world.lastSparksUsed;
    scene(sim).finish(false);
    stepSec(sim, 8);
    expect(p.actor.anim).toBe(DEFEAT);
    expect(p.actor.downed).toBe(true);
    expect(sim.world.lastSparksUsed).toBe(sparks);
  });
  it('defeat alone: the run fails with the fall, the hero kneels all the same', () => {
    const sim = mkSim([loadout('vernichter')]);
    begin(sim, {});
    const p = sim.world.players[0]!;
    for (let i = 0; i < 10 && sim.run.phase !== 'failed'; i++) {
      p.actor.invulnT = 0;
      playerDowned(sim.world, p);
      stepSec(sim, 4);
    }
    expect(sim.run.phase).toBe('failed');
    stepSec(sim, 5);
    expect(p.actor.anim).toBe(DEFEAT);
  });
});
