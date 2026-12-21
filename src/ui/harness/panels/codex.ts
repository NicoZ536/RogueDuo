/**
 * Dev harness for the codex panels (library, trophy hall, training hall): the real UI root with a context built
 * from the REAL profile store (memory backend, seeded through the meta functions) and a solo GameClient that
 * runs the real simulation.
 *
 *   /harness-panels-codex.html?panel=library&tab=bestiarium&state=rich
 *
 * Parameters: panel (library | trophy | training), tab, state (fresh | mid | rich | ngplus), scene (hub |
 * training | expedition | none), attack=1 (scripted attacks in the training hall), hooks=1 (install the cutscene
 * replay hook), refuse=1 (the session ignores requestScene), renderer=real (Three.js portraits), sim=0 (static
 * run state), panels=1 (also register the other panel folders), links=stub (stand-in build panels), safe=1
 * (notch insets).
 */
import '@/data';
import type { AppContext, ScreenId } from '@/app/api';
import { DB } from '@/data/registry';
import { MemoryBackend, createProfileStore } from '@/save';
import type { GameRenderer } from '@/render/api';
import { createUi, registerPanel } from '../../index';
import { Panel } from '../../core/view';
import { h } from '../../core/dom';
import { hasPanel } from '../../core/registry';
import { setCutsceneReplayHook } from '../../panels/codex';
import { createMockAudio } from '../mockContext';
import { createMockNet } from '../mockNet';
import { createMockRenderer } from '../mockRenderer';
import { createHarnessGame, type HarnessGame } from './codexGame';
import { seedCodexProfile, type CodexSeed } from './codexSeed';

/** Region packages that the content manifest does not import yet (the lead wires them in later). */
async function loadRegionContent(): Promise<void> {
  const packs = import.meta.glob(['/src/data/content/enemies/*/index.ts', '/src/data/content/world/*/index.ts']);
  for (const path of Object.keys(packs)) {
    try {
      await packs[path]!();
    } catch (err) {
      console.warn(`[harness] content package ${path} failed to load`, err);
    }
  }
}

/** Panels of other agents (skill tree, inventory …) when their folders exist — for the quick links. */
async function loadOtherPanels(): Promise<void> {
  const packs = import.meta.glob(['/src/ui/panels/*/index.ts', '!/src/ui/panels/codex/index.ts']);
  for (const path of Object.keys(packs)) {
    try {
      await packs[path]!();
    } catch (err) {
      console.warn(`[harness] panel package ${path} failed to load`, err);
    }
  }
}

async function main(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const root = document.getElementById('app')!;
  await loadRegionContent();
  // other agents' panel folders may be mid-edit: load them only on request (quick links of the training hall)
  if (q.get('panels') === '1') await loadOtherPanels();

  if (q.get('safe') === '1') {
    const s = document.documentElement.style;
    s.setProperty('--rd-safe-l', '59px');
    s.setProperty('--rd-safe-r', '59px');
    s.setProperty('--rd-safe-b', '21px');
  }

  const store = await createProfileStore({ backend: new MemoryBackend(), lifecycle: false, requestPersistence: false, defaultName: 'Lyra' });
  const state = (q.get('state') ?? 'rich') as CodexSeed;
  seedCodexProfile(store, state);

  let renderer: GameRenderer = createMockRenderer();
  if (q.get('renderer') === 'real') {
    try {
      const { createGameRenderer } = await import('@/render');
      renderer = createGameRenderer(document.createElement('canvas'));
    } catch (err) {
      console.warn('[harness] real renderer unavailable, using the 2D stand-in', err);
    }
  }

  const calls: string[] = [];
  const ctx: AppContext = {
    profile: store,
    audio: createMockAudio(),
    net: createMockNet(),
    renderer,
    game: null,
    navigate: (screen: ScreenId) => void calls.push(`navigate:${screen}`),
    toast: () => undefined,
    confirm: async () => true,
    startSolo: async () => undefined,
    startHost: async () => undefined,
    startClient: async () => undefined,
    runBenchmark: async () => ({ score: 0, preset: 'high' }),
    lobby: null,
    version: '0.1.0',
  };

  const scene = q.get('scene') ?? (q.get('panel') === 'training' ? 'training' : 'hub');
  let game: HarnessGame | null = null;
  const classId = store.profile.activeClass;
  if (scene !== 'none' && classId) {
    game = await createHarnessGame(store, classId, { scene: scene as 'hub' | 'training' | 'expedition', autoAttack: q.get('attack') === '1', sim: q.get('sim') !== '0', refuseScene: q.get('refuse') === '1' });
    ctx.game = game;
  }
  if (q.get('hooks') === '1') {
    // the harness has no cutscene player: the hook only records the request and says so
    setCutsceneReplayHook((c, id) => {
      calls.push(`replay:${id}`);
      c.toast(`Harness: Wiedergabe von „${DB.cutscenes.find(id)?.name ?? id}“ angefordert.`, 'info');
    });
  }

  // stand-ins for the build panels when the real ones are not present in this checkout
  for (const id of ['skilltree', 'inventory']) {
    if (hasPanel(id) || q.get('links') !== 'stub') continue;
    registerPanel(
      id,
      (c, p) =>
        new (class extends Panel {
          override title = id;
          override layout = 'window' as const;
          mount(): void {
            this.el.append(h('p.rd-text', `Harness-Platzhalter für das Panel „${id}“.`));
          }
        })(c, p),
    );
  }

  const ui = createUi(ctx, root);
  ctx.navigate = (screen, params) => ui.show(screen, params);
  ctx.toast = (text, style) => ui.toast(text, style);
  ctx.confirm = (opts) => ui.confirm(opts);
  Object.assign(window, { __ui: ui, __ctx: ctx, __game: game, __calls: calls, __db: DB });

  ui.show('game');
  const panel = q.get('panel') ?? 'library';
  const params: Record<string, unknown> = {};
  if (q.has('tab')) params.tab = q.get('tab');
  ui.openPanel(panel, params);
  document.documentElement.dataset.ready = '1';
}

void main().catch((err) => {
  console.error('[harness] codex harness failed to start', err);
  document.documentElement.dataset.ready = 'error';
});
