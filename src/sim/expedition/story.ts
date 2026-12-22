/**
 * StoryRunner — dialogs and cutscenes as shared RunState (used by the expedition and the hub).
 *
 * A scene queues story items (`play([{ k: 'cutscene', id }, { k: 'dialog', id }], onDone)`); the runner plays
 * them one after another and calls `onDone` when the queue is empty. While it is active the scene must not
 * advance its own state machine (`runner.active`); players are input-locked by the phase ('cutscene' / 'dialog').
 *
 * Dialog (RunState.dialog = { id, line, choosing }, event 'dialog'):
 *   - a line advances when every connected player sent `dialogNext`, 4 s after the first confirmation, or after
 *     the line's timeout (a missing client never blocks the run)
 *   - after the last line the available choices (requiresFlag / notFlag) are voted on with `vote`; RunState.votes
 *     mirrors the votes. When all connected players voted (or, with a partner, 40 s passed) the choice is resolved: different
 *     votes → the host's soul die picks one of them at random (RunState.voteResult.tie, 'announce' event)
 *   - setFlags of the dialog and of the chosen option are applied through the host, rewards granted, `next`
 *     continues with another dialog
 *   - a decision (src/data/decisions.ts) that was taken before is not asked again: the runner goes on with the branch
 *     of the option that counts, without flags or reward. StoryHost.reopens lists the exceptions; even then the
 *     reward of an option is paid only the first time. Branches follow exactly one option per decision
 *
 * Cutscene (RunState.cutscene = id, event 'cutscene'): the presentation runs on the clients, which report
 * `cutsceneDone` (or `skipCutscene` for skippable ones). The runner continues when all connected players
 * reported, or after the estimated length + grace. Dialog steps inside a cutscene are shown by the cutscene
 * player; afterwards the runner applies their flags and — if such a dialog has choices — opens the vote, so
 * decisions placed in cutscenes cannot be skipped.
 */
import { choiceOpen, countingOption, decisionOf, decisionsIn, flagCounts, optionOf, type Decision } from '../../data/decisions';
import { DB } from '../../data/registry';
import type { CutsceneDef, DialogChoice, DialogDef, RewardDef } from '../../data/types';
import type { Rng } from '../../shared/rng';
import type { PlayerCommand, RunState } from '../api';
import type { World } from '../core/world';

export interface StoryItem {
  k: 'cutscene' | 'dialog';
  id: string;
  /** Dialog only: skip the lines and open the vote at once (lines were shown inside a cutscene). */
  choiceOnly?: boolean;
}

export interface StoryHost {
  readonly w: World;
  hasFlag(flag: string): boolean;
  setFlag(flag: string): void;
  /** `decision`: dialog id of the decision that is being paid. */
  grantReward(reward: RewardDef, decision?: string): void;
  /** May a decision that was already taken be asked again? Missing = never. */
  reopens?(d: Decision): boolean;
  /** Rng of the host's soul die. */
  readonly die: Rng;
}

export const LINE_GRACE = 4; // seconds after the first 'dialogNext' until the line advances anyway
export const VOTE_TIMEOUT = 40;
export const VOTE_SHOW = 1.6; // seconds the result stays visible
export const CUTSCENE_GRACE = 12;

export function lineTimeout(text: string): number {
  return Math.max(1.6, Math.min(12, text.length / 15 + 0.6)) + 8;
}

/** Estimated running time of a cutscene in seconds. */
export function cutsceneLength(def: CutsceneDef): number {
  let t = 0;
  for (const s of def.steps) {
    switch (s.t) {
      case 'camera':
      case 'fade':
      case 'wait':
        t += Math.max(0, s.dur);
        break;
      case 'title':
        t += Math.max(0.5, s.dur);
        break;
      case 'line':
        t += s.dur ?? Math.max(1.6, Math.min(12, s.text.length / 15 + 0.6));
        break;
      case 'dialog': {
        const d = DB.dialogs.find(s.id);
        if (d) for (const l of d.lines) t += Math.max(1.6, Math.min(12, l.text.length / 15 + 0.6));
        break;
      }
      default:
        break;
    }
  }
  return t;
}

export class StoryRunner {
  private readonly queue: StoryItem[] = [];
  private onDone: (() => void) | null = null;
  private prevPhase: RunState['phase'] = 'idle';
  private running = false;
  private prevAi = true;
  private prevGod = false;

  // dialog
  private dlg: DialogDef | null = null;
  private line = 0;
  private t = 0;
  private firstNextT = -1;
  private readonly next: [boolean, boolean] = [false, false];
  private choosing = false;
  private resolved = -1;
  private readonly avail: number[] = [];
  /** Decisions taken since the runner was created: decision id -> option flag. */
  private readonly taken = new Map<string, string>();
  private readonly has = (flag: string): boolean => this.host.hasFlag(flag);
  private readonly chosen = (id: string): string | undefined => this.taken.get(id) ?? this.host.w.campaign.decisions?.[id];

  // cutscene
  private cs: string | null = null;
  private csDef: CutsceneDef | null = null;
  private csLimit = 0;
  private readonly csDone: [boolean, boolean] = [false, false];

  /** Ids of everything played since the runner was created (tests, summaries). */
  readonly played: string[] = [];
  /** Unknown ids that were skipped. */
  readonly missing: string[] = [];

  constructor(private readonly host: StoryHost) {}

  get active(): boolean {
    return this.running;
  }

  // ── decisions ──────────────────────────────────────────────────────────────
  /** Is the flag set and, when it belongs to a decision, the option that counts (this run's choice first)? */
  counts(flag: string): boolean {
    return flagCounts(flag, this.has, this.chosen);
  }
  /** Was the option this flag belongs to chosen in this run? */
  choseNow(flag: string): boolean {
    const o = optionOf(flag);
    return !!o && this.taken.get(o.decision.id) === o.option;
  }
  /** Would this decision be put to the players? */
  asks(d: Decision): boolean {
    return countingOption(d, this.has, this.chosen) === null || (!!this.host.reopens && this.host.reopens(d));
  }
  /** Decisions of a cutscene that would be put to the players. */
  questions(def: CutsceneDef): Decision[] {
    return decisionsIn(def).filter((d) => this.asks(d));
  }

  /** Queue story items. `onDone` replaces a pending callback (callers chain themselves). */
  play(items: readonly StoryItem[], onDone?: () => void): void {
    for (const it of items) this.queue.push(it);
    if (onDone) this.onDone = onDone;
    if (!this.running) {
      const w = this.host.w;
      this.running = true;
      this.prevPhase = w.run.phase;
      this.prevAi = w.rules.aiEnabled;
      this.prevGod = w.rules.godmode;
      w.rules.aiEnabled = false;
      w.rules.godmode = true;
      this.advance();
    }
  }

  /** Drop everything (scene change). */
  reset(): void {
    const w = this.host.w;
    if (this.running) {
      w.rules.aiEnabled = this.prevAi;
      w.rules.godmode = this.prevGod;
    }
    this.queue.length = 0;
    this.onDone = null;
    this.running = false;
    this.dlg = null;
    this.cs = null;
    this.csDef = null;
    w.run.dialog = null;
    w.run.cutscene = null;
  }

  private connected(i: number): boolean {
    const p = this.host.w.players[i];
    return !!p && p.connected;
  }

  private advance(): void {
    const w = this.host.w;
    for (;;) {
      const it = this.queue.shift();
      if (!it) break;
      if (it.k === 'cutscene') {
        if (this.startCutscene(it.id)) return;
      } else if (this.startDialog(it.id, !!it.choiceOnly)) return;
    }
    // queue empty
    this.running = false;
    w.rules.aiEnabled = this.prevAi;
    w.rules.godmode = this.prevGod;
    w.run.dialog = null;
    w.run.cutscene = null;
    if (w.run.phase === 'dialog' || w.run.phase === 'cutscene') w.setPhase(this.prevPhase);
    w.touchRun();
    const cb = this.onDone;
    this.onDone = null;
    if (cb) cb();
  }

  // ── cutscenes ──────────────────────────────────────────────────────────────
  private startCutscene(id: string): boolean {
    const w = this.host.w;
    const def = DB.cutscenes.find(id);
    if (!def) {
      if (!this.missing.includes(id)) this.missing.push(id);
      return false;
    }
    this.cs = id;
    this.csDef = def;
    this.csLimit = cutsceneLength(def) + CUTSCENE_GRACE;
    this.t = 0;
    this.csDone[0] = this.csDone[1] = false;
    this.played.push(id);
    w.run.cutscene = id;
    w.run.dialog = null;
    w.setPhase('cutscene');
    w.touchRun();
    w.emit({ t: 'cutscene', id });
    w.emit({ t: 'progress', ev: { p: 'cutscene', id } });
    return true;
  }

  private endCutscene(): void {
    const def = this.csDef;
    const w = this.host.w;
    this.cs = null;
    this.csDef = null;
    w.run.cutscene = null;
    w.touchRun();
    if (def) {
      // dialog steps: flags now, decisions as a vote right after the cutscene (in step order)
      const follow: StoryItem[] = [];
      for (const s of def.steps) {
        if (s.t !== 'dialog') continue;
        const d = DB.dialogs.find(s.id);
        if (!d) continue;
        if (d.choices && d.choices.length > 0) follow.push({ k: 'dialog', id: d.id, choiceOnly: true });
        else if (d.setFlags) for (const f of d.setFlags) this.host.setFlag(f);
      }
      for (let i = follow.length - 1; i >= 0; i--) this.queue.unshift(follow[i]);
    }
    this.advance();
  }

  // ── dialogs ────────────────────────────────────────────────────────────────
  private startDialog(id: string, choiceOnly: boolean): boolean {
    const w = this.host.w;
    const def = DB.dialogs.find(id);
    if (!def || (def.lines.length === 0 && !(def.choices && def.choices.length > 0))) {
      if (!def && !this.missing.includes(id)) this.missing.push(id);
      if (def && def.setFlags) for (const f of def.setFlags) this.host.setFlag(f);
      return false;
    }
    this.dlg = def;
    this.choosing = false;
    this.resolved = -1;
    this.played.push(id);
    w.setPhase('dialog');
    w.emit({ t: 'dialog', id });
    if (choiceOnly || def.lines.length === 0) {
      this.line = Math.max(0, def.lines.length - 1);
      this.finishLines();
    } else this.showLine(0);
    return true;
  }

  private showLine(i: number): void {
    const w = this.host.w;
    const def = this.dlg as DialogDef;
    this.line = i;
    this.t = 0;
    this.firstNextT = -1;
    this.next[0] = this.next[1] = false;
    w.run.dialog = { id: def.id, line: i, choosing: false };
    w.touchRun();
  }

  private finishLines(): void {
    const w = this.host.w;
    const def = this.dlg as DialogDef;
    if (def.setFlags) for (const f of def.setFlags) this.host.setFlag(f);
    const decision = decisionOf(def.id);
    if (decision && !this.asks(decision)) {
      this.keepDecision(def, countingOption(decision, this.has, this.chosen));
      return;
    }
    this.avail.length = 0;
    if (def.choices) for (let i = 0; i < def.choices.length; i++) if (choiceOpen(def, i, this.has, this.chosen)) this.avail.push(i);
    if (this.avail.length === 0) {
      this.endDialog(null);
      return;
    }
    this.choosing = true;
    this.t = 0;
    w.run.votes[0] = w.run.votes[1] = -1;
    w.run.voteResult = null;
    w.run.dialog = { id: def.id, line: this.line, choosing: true };
    w.touchRun();
  }

  /** The question was answered in an earlier run: say so and go on with that branch. Nothing is set or paid again. */
  private keepDecision(def: DialogDef, option: string | null): void {
    const w = this.host.w;
    const choice = def.choices?.find((c) => c.setFlags?.[0] === option);
    this.dlg = null;
    w.run.dialog = null;
    if (choice) {
      w.emit({ t: 'announce', text: 'Eure Entscheidung steht', sub: choice.text, style: 'objective' });
      if (choice.next) this.queue.unshift({ k: 'dialog', id: choice.next });
    }
    w.touchRun();
    this.advance();
  }

  private resolveVote(): void {
    const w = this.host.w;
    const v0 = this.connected(0) ? w.run.votes[0] : -1;
    const v1 = this.connected(1) ? w.run.votes[1] : -1;
    let choice: number;
    let tie = false;
    if (v0 >= 0 && v1 >= 0 && v0 !== v1) {
      tie = true;
      choice = this.host.die.chance(0.5) ? v0 : v1;
    } else choice = v0 >= 0 ? v0 : v1 >= 0 ? v1 : this.avail[0];
    this.resolved = choice;
    this.t = 0;
    w.run.voteResult = { choice, tie };
    w.touchRun();
    if (tie) w.emit({ t: 'announce', text: 'Der Seelenwürfel entscheidet', sub: (this.dlg as DialogDef).choices?.[choice]?.text, style: 'objective' });
  }

  private endDialog(choice: DialogChoice | null): void {
    const w = this.host.w;
    const decision = choice && this.dlg ? decisionOf(this.dlg.id) : undefined;
    this.dlg = null;
    this.choosing = false;
    w.run.dialog = null;
    w.run.votes[0] = w.run.votes[1] = -1;
    if (choice) {
      const option = choice.setFlags?.[0];
      let known = false;
      if (decision && option !== undefined && decision.options.includes(option)) {
        known = this.host.hasFlag(option);
        this.taken.set(decision.id, option);
        // the flag is on record, but the campaigns have to learn that this option counts now
        if (known) w.emit({ t: 'progress', ev: { p: 'flag', flag: option } });
      }
      if (choice.setFlags) for (const f of choice.setFlags) this.host.setFlag(f);
      if (choice.reward && !known) this.host.grantReward(choice.reward, decision?.id);
      if (choice.next) this.queue.unshift({ k: 'dialog', id: choice.next });
    }
    w.touchRun();
    this.advance();
  }

  // ── tick / commands ────────────────────────────────────────────────────────
  step(dt: number): void {
    if (!this.running) return;
    const w = this.host.w;
    this.t += dt;
    if (this.cs) {
      let all = true;
      let any = false;
      for (let i = 0; i < 2; i++) {
        if (!this.connected(i)) continue;
        any = true;
        if (!this.csDone[i]) all = false;
      }
      if ((any && all) || this.t >= this.csLimit) this.endCutscene();
      return;
    }
    const def = this.dlg;
    if (!def) return;
    if (!this.choosing) {
      let all = true;
      for (let i = 0; i < 2; i++) if (this.connected(i) && !this.next[i]) all = false;
      const line = def.lines[this.line];
      if (all || (this.firstNextT >= 0 && this.t - this.firstNextT >= LINE_GRACE) || this.t >= lineTimeout(line ? line.text : '')) {
        if (this.line + 1 < def.lines.length) this.showLine(this.line + 1);
        else this.finishLines();
      }
      return;
    }
    if (this.resolved >= 0) {
      if (this.t >= VOTE_SHOW) this.endDialog(def.choices ? (def.choices[this.resolved] ?? null) : null);
      return;
    }
    let all = true;
    for (let i = 0; i < 2; i++) if (this.connected(i) && w.run.votes[i] < 0) all = false;
    // the limit only protects a partner who is waiting: alone, a decision takes as long as it takes
    const waiting = this.connected(0) && this.connected(1);
    // … and it starts anew when the partner is back, or an undecided pair would lose the choice at that very moment
    if (!waiting) this.t = 0;
    if (all || (waiting && this.t >= VOTE_TIMEOUT)) this.resolveVote();
  }

  /** Returns true when the command was consumed. */
  command(player: number, cmd: PlayerCommand): boolean {
    if (!this.running) return false;
    const w = this.host.w;
    switch (cmd.c) {
      case 'dialogNext':
        if (this.dlg && !this.choosing && !this.next[player]) {
          this.next[player] = true;
          if (this.firstNextT < 0) this.firstNextT = this.t;
        }
        return true;
      case 'vote':
        if (this.dlg && this.choosing && this.resolved < 0 && this.avail.includes(cmd.choice)) {
          w.run.votes[player] = cmd.choice;
          w.touchRun();
        }
        return true;
      case 'cutsceneDone':
        if (this.cs && cmd.id === this.cs) this.csDone[player] = true;
        return true;
      case 'skipCutscene':
        if (this.cs && this.csDef && this.csDef.skippable) this.csDone[player] = true;
        return true;
      default:
        return false;
    }
  }
}

/**
 * First dialog of an NPC whose conditions match (NpcDef.dialogs order). `seen` lists dialogs already played
 * (CampaignView.seenEvents carries `once` dialogs; the caller records them with a 'progress' event).
 */
export function pickNpcDialog(npcId: string, hasFlag: (f: string) => boolean, seen: (id: string) => boolean): string | null {
  const npc = DB.npcs.find(npcId);
  if (!npc) return null;
  for (const d of npc.dialogs) {
    if (d.requiresFlag && !hasFlag(d.requiresFlag)) continue;
    if (d.notFlag && hasFlag(d.notFlag)) continue;
    if (d.once && seen(d.id)) continue;
    if (!DB.dialogs.has(d.id)) continue;
    return d.id;
  }
  return null;
}
