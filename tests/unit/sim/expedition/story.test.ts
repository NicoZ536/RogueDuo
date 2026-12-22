/** StoryRunner: dialog lines, votes (agreement, tie → soul die, timeout), cutscenes (done, skip, timeout). */
import { describe, expect, it } from 'vitest';
import type { GameSimImpl } from '../../../../src/sim';
import { CUTSCENE_GRACE, VOTE_TIMEOUT, cutsceneLength, lineTimeout } from '../../../../src/sim/expedition/story';
import { DB, begin, drain, loadout, mkSim, stepN, stepSec } from './kit';

if (!DB.dialogs.has('tk_dlg')) {
  DB.dialogs.addAll([
    {
      id: 'tk_dlg',
      lines: [
        { speaker: 'narrator', text: 'Erste Zeile.' },
        { speaker: 'p1', text: 'Zweite Zeile.' },
      ],
      setFlags: ['tk_dlg_done'],
      choices: [
        { text: 'Links.', setFlags: ['tk_left'], next: 'tk_dlg_left' },
        { text: 'Rechts.', setFlags: ['tk_right'], reward: { soulShards: 15 } },
        { text: 'Verschlossen.', requiresFlag: 'tk_never' },
      ],
    },
    { id: 'tk_dlg_left', lines: [{ speaker: 'narrator', text: 'Ihr geht nach links.' }], setFlags: ['tk_left_done'] },
    { id: 'tk_dlg_plain', lines: [{ speaker: 'narrator', text: 'Nur eine Zeile.' }], setFlags: ['tk_plain'] },
  ]);
  DB.cutscenes.addAll([
    {
      id: 'tk_cs',
      name: 'Testszene',
      skippable: true,
      steps: [
        { t: 'letterbox', on: true },
        { t: 'camera', to: { tag: 'center' }, dur: 2 },
        { t: 'line', speaker: 'narrator', text: 'Eine Zeile in der Szene.', dur: 3 },
        { t: 'dialog', id: 'tk_dlg_plain' },
        { t: 'dialog', id: 'tk_dlg' },
        { t: 'wait', dur: 1 },
      ],
    },
    { id: 'tk_cs_fixed', name: 'Nicht überspringbar', skippable: false, steps: [{ t: 'wait', dur: 4 }] },
  ]);
}

function ready(players = 2): { sim: GameSimImpl; s: ReturnType<typeof begin> } {
  const sim = mkSim(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')]);
  const s = begin(sim, { expeditionId: 'free' });
  drain(sim);
  return { sim, s };
}

describe('dialogs', () => {
  it('lines advance when both confirm; choices are voted; flags, rewards and follow-ups apply', () => {
    const { sim, s } = ready();
    const run = sim.run;
    let done = 0;
    s.story.play([{ k: 'dialog', id: 'tk_dlg' }], () => void done++);
    expect(run.phase).toBe('dialog');
    expect(run.dialog).toEqual({ id: 'tk_dlg', line: 0, choosing: false });
    expect(drain(sim).some((e) => e.t === 'dialog' && e.id === 'tk_dlg')).toBe(true);
    // players cannot move or act meanwhile
    const x = sim.world.players[0]!.actor.x;
    sim.setInput(0, { seq: 1, mx: 1, my: 0, buttons: 1, ax: 0, ay: 0 });
    stepSec(sim, 0.5);
    expect(sim.world.players[0]!.actor.x).toBe(x);
    sim.command(0, { c: 'dialogNext' });
    stepSec(sim, 1);
    expect(run.dialog!.line).toBe(0); // waits for the partner …
    sim.command(1, { c: 'dialogNext' });
    stepN(sim, 2);
    expect(run.dialog!.line).toBe(1);
    sim.command(1, { c: 'dialogNext' });
    stepSec(sim, 4.2); // … but only for a few seconds
    expect(run.dialog).toEqual({ id: 'tk_dlg', line: 1, choosing: true });
    expect(s.hasFlag('tk_dlg_done')).toBe(true);
    expect(run.votes).toEqual([-1, -1]);
    sim.command(0, { c: 'vote', choice: 2 }); // locked option
    sim.command(0, { c: 'vote', choice: 9 });
    expect(run.votes[0]).toBe(-1);
    sim.command(0, { c: 'vote', choice: 0 });
    sim.command(1, { c: 'vote', choice: 0 });
    stepN(sim, 2);
    expect(run.voteResult).toEqual({ choice: 0, tie: false });
    stepSec(sim, 2);
    expect(run.dialog).toEqual({ id: 'tk_dlg_left', line: 0, choosing: false });
    expect(s.hasFlag('tk_left')).toBe(true);
    expect(s.hasFlag('tk_right')).toBe(false);
    sim.command(0, { c: 'dialogNext' });
    sim.command(1, { c: 'dialogNext' });
    stepN(sim, 2);
    expect(run.dialog).toBeNull();
    expect(run.phase).toBe('choice'); // back where the scene was
    expect(done).toBe(1);
    expect(s.hasFlag('tk_left_done')).toBe(true);
    const flags = drain(sim).flatMap((e) => (e.t === 'progress' && e.ev.p === 'flag' ? [e.ev.flag] : []));
    expect(flags).toEqual(['tk_dlg_done', 'tk_left', 'tk_left_done']);
    expect(s.newFlags).toEqual(expect.arrayContaining(flags));
  });

  it('different votes are decided by the host soul die, visibly', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 10; seed++) {
      const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
      const s = begin(sim, { expeditionId: 'free', seed });
      drain(sim);
      s.story.play([{ k: 'dialog', id: 'tk_dlg', choiceOnly: true }]);
      expect(sim.run.dialog).toEqual({ id: 'tk_dlg', line: 1, choosing: true });
      sim.command(0, { c: 'vote', choice: 0 });
      sim.command(1, { c: 'vote', choice: 1 });
      stepN(sim, 2);
      const r = sim.run.voteResult!;
      expect(r.tie).toBe(true);
      expect([0, 1]).toContain(r.choice);
      seen.add(r.choice);
      const ev = drain(sim);
      expect(ev.some((e) => e.t === 'announce' && e.text === 'Der Seelenwürfel entscheidet' && e.sub === (r.choice === 0 ? 'Links.' : 'Rechts.'))).toBe(true);
      stepSec(sim, 2);
      expect(s.hasFlag(r.choice === 0 ? 'tk_left' : 'tk_right')).toBe(true);
      expect(s.hasFlag(r.choice === 0 ? 'tk_right' : 'tk_left')).toBe(false);
      if (r.choice === 1) expect(sim.run.expedition!.shards).toBe(15);
    }
    expect(seen.size).toBe(2);
  });

  it('a decision is taken once; where the host asks again, an option pays only the first time', () => {
    const { sim, s } = ready();
    const vote = (choice: number): void => {
      s.story.play([{ k: 'dialog', id: 'tk_dlg', choiceOnly: true }]);
      if (!sim.run.dialog?.choosing) return;
      for (const i of [0, 1]) sim.command(i, { c: 'vote', choice });
      stepSec(sim, 2);
    };
    vote(1);
    expect(sim.run.expedition!.shards).toBe(15);
    vote(0); // not asked: the answer stands
    expect(s.hasFlag('tk_left')).toBe(false);
    s.reopens = () => true;
    vote(1);
    expect(s.newFlags.filter((f) => f === 'tk_right')).toHaveLength(1);
    expect(sim.run.expedition!.shards).toBe(15);
    expect(s.story.counts('tk_right')).toBe(true);
    vote(0);
    expect(s.hasFlag('tk_right')).toBe(true); // nothing is taken away …
    expect([s.story.counts('tk_left'), s.story.counts('tk_right')]).toEqual([true, false]); // … but this run's answer counts
  });

  it('never deadlocks: silent clients are timed out for lines and votes', () => {
    const { sim, s } = ready();
    let done = false;
    s.story.play([{ k: 'dialog', id: 'tk_dlg' }], () => void (done = true));
    stepSec(sim, lineTimeout('Erste Zeile.') + 0.1);
    expect(sim.run.dialog!.line).toBe(1);
    stepSec(sim, lineTimeout('Zweite Zeile.') + 0.1);
    expect(sim.run.dialog!.choosing).toBe(true);
    stepSec(sim, VOTE_TIMEOUT - 1);
    expect(sim.run.dialog!.choosing).toBe(true);
    stepSec(sim, 1.2);
    expect(sim.run.voteResult).toEqual({ choice: 0, tie: false }); // nobody voted: the first open option
    stepSec(sim, 2 + lineTimeout('Ihr geht nach links.') + 0.2);
    expect(done).toBe(true);
    expect(sim.run.dialog).toBeNull();
    // alone there is no time limit for a decision
    const solo = ready();
    solo.sim.setConnected(1, false);
    solo.s.story.play([{ k: 'dialog', id: 'tk_dlg' }]);
    for (let i = 0; i < 4 && !solo.sim.run.dialog!.choosing; i++) {
      solo.sim.command(0, { c: 'dialogNext' });
      stepN(solo.sim, 2);
    }
    stepSec(solo.sim, VOTE_TIMEOUT * 2);
    expect(solo.sim.run.dialog!.choosing).toBe(true);
    expect(solo.sim.run.voteResult ?? null).toBeNull();
    // a disconnected partner is not waited for
    const t = ready();
    t.sim.setConnected(1, false);
    t.s.story.play([{ k: 'dialog', id: 'tk_dlg_plain' }]);
    t.sim.command(0, { c: 'dialogNext' });
    stepN(t.sim, 2);
    expect(t.sim.run.dialog).toBeNull();
    expect(t.s.hasFlag('tk_plain')).toBe(true);
  });

  it('skips unknown ids without stalling', () => {
    const { sim, s } = ready(1);
    let done = false;
    s.story.play([{ k: 'cutscene', id: 'cs_does_not_exist' }, { k: 'dialog', id: 'dlg_does_not_exist' }], () => void (done = true));
    expect(done).toBe(true);
    expect(s.story.active).toBe(false);
    expect(s.story.missing).toEqual(['cs_does_not_exist', 'dlg_does_not_exist']);
    expect(sim.run.phase).toBe('choice');
  });
});

describe('cutscenes', () => {
  it('wait for every connected client; decisions inside a cutscene are voted afterwards', () => {
    const { sim, s } = ready();
    const run = sim.run;
    let done = false;
    s.story.play([{ k: 'cutscene', id: 'tk_cs' }], () => void (done = true));
    expect(run.phase).toBe('cutscene');
    expect(run.cutscene).toBe('tk_cs');
    expect(drain(sim).some((e) => e.t === 'cutscene' && e.id === 'tk_cs')).toBe(true);
    sim.command(0, { c: 'cutsceneDone', id: 'tk_other' }); // stale id
    sim.command(0, { c: 'cutsceneDone', id: 'tk_cs' });
    stepSec(sim, 1);
    expect(run.cutscene).toBe('tk_cs');
    sim.command(1, { c: 'skipCutscene' });
    stepN(sim, 2);
    expect(run.cutscene).toBeNull();
    // the plain dialog step only sets its flag, the one with choices opens the vote
    expect(s.hasFlag('tk_plain')).toBe(true);
    expect(run.phase).toBe('dialog');
    expect(run.dialog).toEqual({ id: 'tk_dlg', line: 1, choosing: true });
    sim.command(0, { c: 'vote', choice: 1 });
    sim.command(1, { c: 'vote', choice: 1 });
    stepSec(sim, 2);
    expect(done).toBe(true);
    expect(s.hasFlag('tk_right')).toBe(true);
    expect(run.phase).toBe('choice');
  });

  it('end by themselves after their length plus grace; unskippable ones ignore skip', () => {
    const { sim, s } = ready();
    const def = DB.cutscenes.get('tk_cs_fixed');
    expect(cutsceneLength(def)).toBe(4);
    expect(cutsceneLength(DB.cutscenes.get('tk_cs'))).toBeGreaterThan(6);
    s.story.play([{ k: 'cutscene', id: 'tk_cs_fixed' }]);
    sim.command(0, { c: 'skipCutscene' });
    sim.command(1, { c: 'skipCutscene' });
    stepSec(sim, 4 + CUTSCENE_GRACE - 0.5);
    expect(sim.run.cutscene).toBe('tk_cs_fixed');
    stepSec(sim, 1);
    expect(sim.run.cutscene).toBeNull();
    expect(sim.run.phase).toBe('choice');
  });

  it('enemies hold still and players are safe while the story runs', () => {
    const { sim, s } = ready(1);
    const w = sim.world;
    s.startFight('combat', { waves: 1 }, () => undefined);
    stepSec(sim, 2);
    const e = w.actors.find((a) => a.alive && a.enemyDef)!;
    s.story.play([{ k: 'cutscene', id: 'tk_cs_fixed' }]);
    const pos = [e.x, e.y];
    const hp = w.players[0]!.actor.hp;
    stepSec(sim, 3);
    expect([e.x, e.y]).toEqual(pos);
    expect(w.players[0]!.actor.hp).toBeGreaterThanOrEqual(hp);
    sim.command(0, { c: 'cutsceneDone', id: 'tk_cs_fixed' });
    stepSec(sim, 1.5);
    expect(w.rules.aiEnabled).toBe(true);
    expect(w.rules.godmode).toBe(false);
    expect([e.x, e.y]).not.toEqual(pos);
  });
});
