/** After a hand-in the giver answers in the refuge: one report at a time, never over a panel or a conversation. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppContext, GameClient } from '../../../src/app/api';
import { REPORT_WAIT_MS, watchMainQuests, watchQuestReports } from '../../../src/app/session/turnIn';
import { DB } from '../../../src/data/registry';
import { applyProgress } from '../../../src/meta';
import type { Profile } from '../../../src/save/schema';
import { Emitter } from '../../../src/shared/emitter';
import type { PlayerCommand } from '../../../src/sim/api';
import { claimQuestReward } from '../../../src/ui/panels/expedition/quests/actions';
import { Duo } from './helpers/duo';

type Store = Duo['hostStore'];
const later = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const contextOf = (profile: Store, game: GameClient): AppContext => ({ profile, game, toast: () => {} }) as unknown as AppContext;

const plain = DB.quests.all().filter((q) => q.kind !== 'main' && !q.repeatable && q.completeDialog && !DB.dialogs.get(q.completeDialog).choices?.length);
const [A, B] = plain as [(typeof plain)[0], (typeof plain)[0]];

function ready(p: Profile, id: string): void {
  p.campaign.quests[id] = { state: 'ready', progress: DB.quests.get(id).objectives.map(() => 99) } as Profile['campaign']['quests'][string];
}
class FakeUi {
  topPanel: string | null = null;
  readonly em = new Emitter<{ panel: unknown }>();
  on = ((e: 'panel', fn: (p: unknown) => void) => this.em.on(e, fn)) as never;
  show(id: string | null): void {
    this.topPanel = id;
    this.em.emit('panel', { top: id });
  }
}
function reports(game: GameClient): string[] {
  const out: string[] = [];
  const send = game.command.bind(game);
  game.command = (c: PlayerCommand) => {
    if (c.c === 'questReport') out.push(c.quest);
    send(c);
  };
  return out;
}
/** Two players in the refuge who know the prologue. */
const arrived = (): Duo => new Duo({ prepare: (h, g) => void [h, g].forEach((p) => p.campaign.flags.push('story_prolog_seen')) });
/** Reads every dialog to its end and lists them in order. */
function listen(d: Duo, seconds = 40): string[] {
  const heard: string[] = [];
  let last = '';
  d.play(seconds, () => {
    const cur = d.host.run.dialog;
    if (cur && cur.id !== last) heard.push(cur.id);
    last = cur?.id ?? '';
    if (cur) for (const g of [d.host, d.guest]) g.command(cur.choosing ? { c: 'vote', choice: 0 } : { c: 'dialogNext' });
  });
  return heard;
}

describe('quest reports', () => {
  let duo: Duo | undefined;
  let off: (() => void) | undefined;
  afterEach(() => {
    off?.();
    duo?.dispose();
    off = duo = undefined;
    vi.useRealTimers();
  });

  it('follow a hand-in in the journal, one after the other, after the journal is closed', async () => {
    const d = (duo = arrived());
    const ui = new FakeUi();
    const ctx = contextOf(d.hostStore, d.host);
    ready(d.hostStore.profile, A.id);
    ready(d.hostStore.profile, B.id);
    const sent = reports(d.host);
    off = watchQuestReports(ctx, d.host, ui);
    ui.show('quests');
    claimQuestReward(ctx, A.id);
    claimQuestReward(ctx, B.id);
    await later();
    d.play(0.5);
    expect(sent).toEqual([]);
    ui.show(null);
    expect(sent).toEqual([A.id]);
    expect(listen(d)).toEqual([A.completeDialog, B.completeDialog]);
    expect(sent).toEqual([A.id, B.id]);
  });

  it('follow the automatic hand-in of a main quest', async () => {
    const d = (duo = arrived());
    const ctx = contextOf(d.hostStore, d.host);
    const main = DB.quests.get('mq_fw_1');
    ready(d.hostStore.profile, main.id);
    const sent = reports(d.host);
    off = watchMainQuests(ctx, d.host, claimQuestReward);
    await later();
    expect(d.hostStore.profile.questClaims?.[main.id]).toBe(1);
    expect(sent).toEqual([main.id]);
    expect(listen(d)).toEqual([main.completeDialog]);
  });

  it('play once when both players hand in the same quest', async () => {
    const d = (duo = arrived());
    const ui = new FakeUi();
    const offs = ([[d.hostStore, d.host], [d.guestStore, d.guest]] as [Store, GameClient][]).map(([store, game]) => {
      ready(store.profile, A.id);
      const stop = watchQuestReports(contextOf(store, game), game, ui);
      claimQuestReward(contextOf(store, game), A.id);
      return stop;
    });
    off = () => offs.forEach((f) => f());
    await later();
    expect(listen(d)).toEqual([A.completeDialog]);
  });

  it('wait in the training hall and through a running conversation', async () => {
    const d = (duo = arrived());
    const ctx = contextOf(d.hostStore, d.host);
    ready(d.hostStore.profile, A.id);
    const sent = reports(d.host);
    off = watchQuestReports(ctx, d.host, new FakeUi());
    d.host.requestScene('training');
    d.play(0.3);
    claimQuestReward(ctx, A.id);
    await later();
    d.play(0.5);
    expect(sent).toEqual([]);
    d.host.requestScene('hub');
    d.host.command({ c: 'questReport', quest: B.id });
    d.play(0.3);
    expect(listen(d)).toEqual([B.completeDialog, A.completeDialog]);
  });

  it('stay silent for old news: a report heard before, another save, a finished session', async () => {
    const d = (duo = arrived());
    const ctx = contextOf(d.hostStore, d.host);
    const p = d.hostStore.profile;
    const sent = reports(d.host);
    applyProgress(p, { p: 'event', id: A.completeDialog! });
    ready(p, A.id);
    off = watchQuestReports(ctx, d.host, new FakeUi());
    claimQuestReward(ctx, A.id);
    await later();
    expect(sent).toEqual([]);
    off();
    ready(p, B.id);
    claimQuestReward(ctx, B.id);
    await later();
    expect(sent).toEqual([]);
  });

  it('go on when the host has nothing to say', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const d = (duo = arrived());
    const ctx = contextOf(d.hostStore, d.host);
    ready(d.hostStore.profile, A.id);
    ready(d.hostStore.profile, B.id);
    const sent: string[] = [];
    d.host.command = (c: PlayerCommand) => void (c.c === 'questReport' && sent.push(c.quest));
    off = watchQuestReports(ctx, d.host, new FakeUi());
    claimQuestReward(ctx, A.id);
    claimQuestReward(ctx, B.id);
    await Promise.resolve();
    await Promise.resolve();
    expect(sent).toEqual([A.id]);
    vi.advanceTimersByTime(REPORT_WAIT_MS + 1);
    expect(sent).toEqual([A.id, B.id]);
  });
});
