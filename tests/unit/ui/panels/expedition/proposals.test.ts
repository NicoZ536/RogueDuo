// @vitest-environment happy-dom
/** The invitation toast stands exactly as long as the local player owes an answer. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ExpeditionProposal, GameClient, GameClientEvents } from '@/app/api';
import { Emitter } from '@/shared/emitter';
import type { RunState } from '@/sim/api';
import { registerPanel } from '@/ui/core/registry';
import type { UiRoot } from '@/ui/core/types';
import { createUi } from '@/ui/core/ui';
import { Panel } from '@/ui/core/view';
import { createMockContext } from '@/ui/harness/mockContext';
import { watchExpeditionProposals } from '@/ui/panels/expedition';

class Blank extends Panel {
  mount(): void {}
}

describe('watchExpeditionProposals', () => {
  let ui: UiRoot;
  let root: HTMLElement;
  let stop: () => void;
  const events = new Emitter<GameClientEvents>();
  const game = { localPlayer: 1, proposal: null as ExpeditionProposal | null, run: { scene: 'hub', players: [{ name: 'Tharok' }, { name: 'Lyra' }] } as unknown as RunState, on: events.on.bind(events) };
  const propose = (p: ExpeditionProposal | null): void => {
    game.proposal = p;
    events.emit('proposal', p);
  };
  const proposal = (seed: number, ready = false): ExpeditionProposal => ({ setup: { seed, expeditionId: 'e' } as ExpeditionProposal['setup'], by: 0, ready: [true, ready] });
  const toasts = (): number => root.querySelectorAll('.rd-toast').length;

  beforeEach(() => {
    root = document.createElement('div');
    document.body.appendChild(root);
    game.proposal = null;
    ui = createUi(createMockContext({ delay: 0 }), root, { transitions: false, backHandling: false, guards: false });
    registerPanel('portal', (c, p) => new Blank(c, p));
    registerPanel('t_other', (c, p) => new Blank(c, p));
    stop = watchExpeditionProposals(game as unknown as GameClient, ui);
  });
  afterEach(() => {
    stop();
    ui.dispose();
    root.remove();
  });

  it('steps aside while the portal is open and is back when it closes without an answer', () => {
    propose(proposal(1));
    expect(toasts()).toBe(1);
    ui.openPanel('t_other');
    expect(toasts()).toBe(1);
    ui.closePanel();
    ui.openPanel('portal');
    expect(toasts()).toBe(0);
    ui.closePanel();
    expect(toasts()).toBe(1);
    root.querySelector<HTMLButtonElement>('.rd-toast__action')!.click();
    expect(ui.topPanel).toBe('portal');
    expect(toasts()).toBe(0);
    propose(proposal(1, true));
    ui.closePanel();
    expect(toasts()).toBe(0);
  });

  it('goes when the proposal is withdrawn or the session ends', () => {
    propose(proposal(2));
    propose(null);
    expect(toasts()).toBe(0);
    propose(proposal(3));
    expect(toasts()).toBe(1);
    stop();
    expect(toasts()).toBe(0);
  });
});
