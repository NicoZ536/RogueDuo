// @vitest-environment happy-dom
/**
 * Decisions inside cutscenes with the REAL story data and the REAL host logic (StoryRunner): the presentation
 * (cutscene controller + dialog box) hands over at the decision, shows it, and plays the rest afterwards.
 */
import '@/data/content/story';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DB } from '@/data/registry';
import type { PlayerCommand, RunState } from '@/sim/api';
import { StoryRunner, VOTE_TIMEOUT, type StoryHost } from '@/sim/expedition/story';
import { CutsceneController, CutscenePlayer, DialogBox, DialogController, SKIP_HOLD, VOTE_SECONDS, openChoices } from '@/ui/game';

const DT = 0.05;

/** Host + n clients, wired like GameScreen does it. */
class Table {
  readonly flags: string[] = [];
  readonly decisions: Record<string, string> = {};
  readonly run = { rev: 0, phase: 'idle', dialog: null, cutscene: null, votes: [-1, -1], voteResult: null, players: [] } as unknown as RunState;
  readonly runner: StoryRunner;
  readonly clients: Client[] = [];
  readonly shown: string[] = [];
  finished = 0;
  phaseAfter: RunState['phase'] = 'idle';

  constructor(n: number) {
    const { run } = this;
    for (let i = 0; i < n; i++) (run.players as unknown[]).push({ name: `P${i}`, classId: i ? 'arkanistin' : 'vernichter', connected: true });
    const w = {
      run,
      players: run.players,
      rules: { aiEnabled: true, godmode: false },
      setPhase: (p: RunState['phase']) => {
        run.phase = p;
        run.rev++;
      },
      touchRun: () => run.rev++,
      emit: () => undefined,
      campaign: { decisions: this.decisions },
    };
    const host = {
      w,
      hasFlag: (f: string) => this.flags.includes(f),
      setFlag: (f: string) => void (this.flags.includes(f) || this.flags.push(f)),
      grantReward: () => undefined,
      die: { chance: () => true },
    } as unknown as StoryHost;
    this.runner = new StoryRunner(host);
    for (let i = 0; i < n; i++) this.clients.push(new Client(this, i));
  }

  play(id: string): void {
    this.runner.play([{ k: 'cutscene', id }], () => {
      this.finished++;
      this.run.phase = this.phaseAfter;
      this.run.rev++;
    });
  }

  /** Advance everything; `act` runs per client and step (taps, votes). */
  step(seconds: number, act?: (c: Client) => void): void {
    for (let t = 0; t < seconds; t += DT) {
      this.runner.step(DT);
      for (const c of this.clients) {
        c.update();
        act?.(c);
      }
    }
  }

  until(cond: () => boolean, act?: (c: Client) => void, limit = 200): void {
    let t = 0;
    while (!cond()) {
      this.step(DT, act);
      t += DT;
      if (t > limit) throw new Error(`timeout: cutscene ${this.clients[0]!.cut.ctl.mode} step ${this.clients[0]!.cut.ctl.step}, dialog ${JSON.stringify(this.run.dialog)}`);
    }
  }
}

class Client {
  readonly cut: CutscenePlayer;
  readonly box: DialogBox;
  readonly sent: PlayerCommand[] = [];
  /** Every distinct "id:line" / "id:choice" the player saw, in order. */
  readonly seen: string[] = [];
  readonly steps: string[] = [];
  voteAge = 0;
  constructor(
    readonly t: Table,
    readonly index: number,
  ) {
    const send = (c: PlayerCommand): void => {
      this.sent.push(c);
      t.runner.command(index, c);
    };
    this.cut = new CutscenePlayer(
      new CutsceneController({
        find: (id) => DB.cutscenes.find(id),
        findDialog: (id) => DB.dialogs.find(id),
        send,
        cameraMove: () => void this.steps.push('camera'),
        cameraRelease: () => void this.steps.push('release'),
        cameraShake: () => undefined,
        tag: () => ({ x: 0, y: 0 }),
        music: () => undefined,
        sfx: () => undefined,
        voice: () => undefined,
        stopVoice: () => undefined,
        world: (e) => void (e.t === 'vfx' && this.steps.push(e.fx)),
        openChoices: (d) => openChoices(d, t.flags, t.decisions),
      }),
    );
    this.box = new DialogBox(
      new DialogController({
        find: (id) => DB.dialogs.find(id),
        send: (c) => (c.c === 'dialogNext' && this.cut.playing ? this.cut.ctl.dialogNext() : send(c)),
        voice: () => Promise.resolve(),
        stopVoice: () => undefined,
        textSpeed: () => 1,
        autoAdvance: () => false,
        flags: () => t.flags,
        decisions: () => t.decisions,
      }),
    );
  }
  get choosing(): boolean {
    return this.box.ctl.mode === 'choice';
  }
  update(): void {
    const { run } = this.t;
    this.cut.sync(run);
    this.box.sync(run, this.cut.dialogOf(run));
    this.voteAge = run.dialog?.choosing ? this.voteAge + DT : 0;
    this.box.ctl.voteAge = this.voteAge;
    this.box.update(DT);
    this.cut.update(DT);
    const d = this.box.ctl;
    if (d.mode === 'hidden') return;
    const key = d.mode === 'choice' ? `${d.id}:choice` : `${d.id}:${d.lineIndex}`;
    if (this.seen[this.seen.length - 1] !== key) this.seen.push(key);
  }
  rows(): HTMLButtonElement[] {
    return Array.from(this.box.el.querySelectorAll<HTMLButtonElement>('.rdg-choice')).filter((e) => !e.hidden);
  }
}

const lines = (id: string): string[] => DB.dialogs.get(id).lines.map((_, i) => `${id}:${i}`);
/** Reads along: taps through lines the host waits for. */
const read = (c: Client): void => {
  if (c.box.ctl.mode === 'line' && !c.cut.playing) c.box.ctl.tap();
};

describe('decision inside a cutscene (cs_boss_waldhueter_death → dlg_dec_wald)', () => {
  const CS = 'cs_boss_waldhueter_death';
  beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => undefined));

  it('mirrors the vote time limit of the host', () => {
    expect(VOTE_SECONDS).toBe(VOTE_TIMEOUT);
  });

  it('shows lines, choices with consequences, the follow-up and the branch, then plays the rest', () => {
    const t = new Table(1);
    const c = t.clients[0]!;
    t.play(CS);
    t.until(() => c.choosing);
    expect(c.seen).toEqual([...lines('dlg_dec_wald'), 'dlg_dec_wald:choice']);
    expect(c.sent).toEqual([{ c: 'cutsceneDone', id: CS }]);
    expect(c.cut.ctl.mode).toBe('deciding');
    expect(c.cut.ctl.letterbox).toBe(true); // still inside the scene
    expect(c.steps).not.toContain('fx_fw_leaf_fall');
    const rows = c.rows();
    expect(rows.map((r) => r.querySelector('.rdg-choice__text')!.textContent)).toEqual(['Der Wald darf gehen.', 'Wir bewahren ihn.']);
    expect(rows[0]!.querySelector('.rdg-choice__hint')!.textContent).toBe('Der Wald wird welken. Etwas Neues darf wachsen.');
    t.step(5);
    expect(t.flags).not.toContain('decision_wald_bewahren'); // nobody decides for the player
    rows[1]!.click();
    expect(t.run.votes[0]).toBe(1);
    t.until(() => t.finished === 1, read);
    expect(t.flags).toContain('decision_wald_bewahren');
    expect(c.seen).toEqual([...lines('dlg_dec_wald'), 'dlg_dec_wald:choice', ...lines('dlg_dec_wald_bewahren'), ...lines('dlg_sb_fw_6'), 'dlg_sb_fw_6:choice', ...lines('dlg_sb_fw_6_b')]);
    // the steps after the decision were played (in between and at the end)
    t.until(() => c.cut.ctl.mode === 'idle');
    expect(c.steps).toContain('fx_fw_leaf_fall');
    expect(c.steps[c.steps.length - 1]).toBe('release');
    expect(c.sent.filter((x) => x.c === 'cutsceneDone')).toHaveLength(1);
    expect(c.box.ctl.mode).toBe('hidden');
  });

  it('a skipped cutscene still presents its decision', () => {
    const t = new Table(1);
    const c = t.clients[0]!;
    t.play(CS);
    t.step(1);
    c.cut.ctl.holdSkip(true);
    t.step(SKIP_HOLD + 0.2);
    expect(c.sent.map((x) => x.c)).toEqual(['skipCutscene', 'cutsceneDone']);
    t.until(() => c.choosing, undefined, 2);
    expect(c.box.ctl.id).toBe('dlg_dec_wald');
    expect(c.rows()).toHaveLength(2);
    c.rows()[0]!.click();
    t.until(() => t.finished === 1, read);
    expect(t.flags).toContain('decision_wald_welken');
    expect(t.flags).toContain('key_geleit');
  });

  it('co-op: the faster player waits, both votes are shown, a disagreement goes to the soul die', () => {
    const t = new Table(2);
    const [a, b] = t.clients as [Client, Client];
    t.play(CS);
    t.until(() => a.cut.ctl.dialog !== null);
    // A taps through the lines
    t.until(
      () => a.cut.ctl.mode === 'deciding',
      (c) => c === a && c.box.ctl.tap(),
    );
    expect(b.cut.ctl.mode).toBe('playing');
    expect(a.choosing).toBe(false);
    a.cut.update(0);
    expect((a.cut.el.querySelector('.rdg-cut__wait') as HTMLElement).hidden).toBe(false);
    t.until(() => a.choosing && b.choosing);
    a.rows()[0]!.click();
    t.step(0.2);
    expect(b.rows()[0]!.querySelectorAll('.rdg-vote.is-on')).toHaveLength(1);
    b.rows()[1]!.click();
    t.step(0.2);
    expect((b.box.el.querySelector('.rdg-dialog__die') as HTMLElement).hidden).toBe(false);
    t.until(() => t.finished === 1, read);
    expect(t.flags).toContain('decision_wald_welken'); // the die picked player 1's vote
    expect(b.seen).toContain('dlg_sb_fw_6_a:0');
  });

  it('a decision that was already taken is not asked again: its branch follows and the rest of the scene plays', () => {
    const t = new Table(1);
    const c = t.clients[0]!;
    t.flags.push('decision_wald_bewahren');
    t.play(CS);
    t.until(() => t.finished === 1 && c.cut.ctl.mode === 'idle', read);
    expect(c.seen).not.toContain('dlg_dec_wald:choice');
    expect(c.seen).toContain('dlg_dec_wald_bewahren:0');
    expect(t.flags).not.toContain('decision_wald_welken');
    expect(c.steps[c.steps.length - 1]).toBe('release');
  });

  it('a campaign with the flags of two endings follows one branch: the option on record, else the first', () => {
    for (const [record, ending] of [[undefined, 'ending_siegel'], ['decision_schwelle_aufreissen', 'ending_durchlass']] as const) {
      const t = new Table(1);
      const c = t.clients[0]!;
      t.flags.push('decision_schwelle_tragen', 'ending_siegel', 'decision_schwelle_aufreissen', 'ending_durchlass');
      if (record) t.decisions.dlg_dec_schwelle = record;
      const def = DB.dialogs.get('dlg_epilog');
      expect(openChoices(def, t.flags, t.decisions)).toBe(1);
      t.play('cs_epilog');
      t.until(() => t.finished === 1, read);
      expect(c.seen.filter((x) => x.startsWith('dlg_epilog_') && x.endsWith(':0'))).toEqual([`${def.choices!.find((x) => x.requiresFlag === ending)!.next}:0`]);
    }
  });

  it('warns when the vote is about to close', () => {
    const t = new Table(1);
    const c = t.clients[0]!;
    t.play(CS);
    t.until(() => c.choosing);
    const note = c.box.el.querySelector('.rdg-dialog__hurry') as HTMLElement;
    t.step(20);
    expect(note.hidden).toBe(true);
    t.step(10);
    expect(note.hidden).toBe(false);
    expect(note.textContent).toMatch(/noch \d+ s/);
    c.rows()[0]!.click();
    t.step(0.2);
    expect(note.hidden).toBe(true);
  });

  it('the fight starting again ends the rest of the scene immediately', () => {
    const t = new Table(1);
    const c = t.clients[0]!;
    t.phaseAfter = 'combat';
    t.play('cs_vw_mb_grabwaechter_intro');
    t.until(() => c.choosing);
    expect(c.rows()).toHaveLength(3);
    c.rows()[2]!.click();
    t.until(() => t.finished === 1, read);
    t.step(DT * 2);
    expect(c.cut.ctl.mode).toBe('idle');
    expect(c.steps[c.steps.length - 1]).toBe('release');
  });
});

describe('every cutscene of the story with choices', () => {
  const ids = DB.cutscenes
    .all()
    .filter((c) => c.steps.some((s) => s.t === 'dialog' && (DB.dialogs.find(s.id)?.choices?.length ?? 0) > 0))
    .map((c) => c.id);

  it('exists in the story data', () => {
    expect(ids.length).toBeGreaterThan(15);
  });

  it.each(ids)('%s: each real decision is seen with at least 15 s to choose, branches run by themselves', (id) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const t = new Table(1);
    // flags as after a full campaign (one side of every decision)
    t.flags.push('ngplus_unlocked', 'decision_ilm_vergeben', 'decision_tauherz_ysolde', 'ending_siegel');
    if (id !== 'cs_vr_exp3_outro') t.flags.push('decision_herold_dienst'); // asked in this very scene
    for (const f of ['decision_eis_bewahren', 'decision_wald_welken']) if (!/ylvara|waldhueter/.test(id)) t.flags.push(f);
    const c = t.clients[0]!;
    const decided: string[] = [];
    t.play(id);
    t.until(
      () => t.finished === 1 && c.cut.ctl.mode === 'idle',
      (cl) => {
        read(cl);
        if (!cl.choosing || t.run.votes[0] >= 0) return;
        const open = cl.box.ctl.choices.filter((_, i) => cl.box.ctl.shown(i) && cl.box.ctl.available(i)).length;
        if (open < 2) return;
        expect(VOTE_TIMEOUT - cl.voteAge, `${cl.box.ctl.id} shown too late`).toBeGreaterThanOrEqual(15);
        decided.push(cl.box.ctl.id);
        // the last open answer (leaves the echo menu of the finale instead of circling in it)
        cl.rows()
          .filter((r) => !r.disabled)
          .pop()!
          .click();
      },
    );
    // everything with an open answer was presented
    for (const s of DB.cutscenes.get(id).steps) {
      if (s.t !== 'dialog') continue;
      const d = DB.dialogs.get(s.id);
      if (d.choices?.length && openChoices(d, t.flags, t.decisions) > 0) expect(c.seen, s.id).toContain(`${s.id}:choice`);
    }
    if (/_dec_/.test(JSON.stringify(DB.cutscenes.get(id)))) expect(decided.length).toBeGreaterThan(0);
    expect(c.sent.filter((x) => x.c === 'cutsceneDone')).toHaveLength(1);
  });
});
