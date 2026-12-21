/**
 * Panel harness (dev only) for the hub building panels 'smith', 'alchemist' and 'artifact'.
 *
 *   /harness-panels-crafting.html?panel=smith&tab=aufwerten&state=rich
 *
 * Parameters: panel (smith | alchemist | artifact), tab, state (rich | early | max | poor | empty | many),
 * safe=1 (simulate the iPhone landscape notch), nopanel=1.
 *
 * Uses the REAL profile store (memory backend, so every reload starts from the same seeded profile), the real
 * content registry and a small recording GameClient.
 */
import '@/data';
import type { AppContext, GameClient } from '@/app/api';
import { MemoryBackend, createProfileStore } from '@/save';
import { createUi } from '../../index';
import '../../panels/crafting';
import { createMockContext } from '../mockContext';
import { seedCraftingProfile, SEED_STATES, type SeedState } from './crafting_seed';

async function main(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const root = document.getElementById('app')!;
  // stand-in for the hub scene behind the transparent game screen
  document.body.style.background = 'radial-gradient(ellipse at 50% 120%, #3a2a1c 0%, #16131f 55%, #0b0a10 100%)';

  if (q.get('safe') === '1') {
    const s = document.documentElement.style;
    s.setProperty('--rd-safe-l', '59px');
    s.setProperty('--rd-safe-r', '59px');
    s.setProperty('--rd-safe-b', '21px');
  }

  const store = await createProfileStore({ backend: new MemoryBackend(), lifecycle: false, requestPersistence: false, debounceMs: 50, defaultName: 'Lyra' });
  const state = (SEED_STATES as readonly string[]).includes(q.get('state') ?? '') ? (q.get('state') as SeedState) : 'rich';
  store.update('all', (p) => seedCraftingProfile(p, state));

  // recording GameClient: the panels only use updateLoadout / reportProgress / reportHubUpgrade
  const calls: unknown[][] = [];
  const game = {
    role: 'solo',
    localPlayer: 0,
    on: () => () => undefined,
    updateLoadout: (l: unknown) => void calls.push(['updateLoadout', l]),
    reportProgress: (ev: unknown) => void calls.push(['reportProgress', ev]),
    reportHubUpgrade: (b: unknown, l: unknown) => void calls.push(['reportHubUpgrade', b, l]),
    leave: () => undefined,
  } as unknown as GameClient;

  const base = createMockContext({ delay: 0 });
  const ctx: AppContext = { ...base, profile: store, game };
  const ui = createUi(ctx, root);
  ctx.navigate = (screen, params) => ui.show(screen, params);
  ctx.toast = (text, style) => ui.toast(text, style);
  ctx.confirm = (opts) => ui.confirm(opts);
  store.on('error', ({ message }) => ui.toast(message, 'bad'));
  Object.assign(window, { __ui: ui, __ctx: ctx, __calls: calls, __store: store });

  ui.show('game');
  if (q.get('nopanel') !== '1') {
    const params: Record<string, unknown> = {};
    if (q.has('tab')) params.tab = q.get('tab');
    ui.openPanel(q.get('panel') ?? 'smith', params);
  }
  document.documentElement.dataset.ready = '1';
}

void main().catch((err) => {
  console.error('[harness] crafting panels failed to start', err);
  document.body.textContent = String(err);
});
