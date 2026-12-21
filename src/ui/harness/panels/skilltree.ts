/**
 * Panel harness (dev only) for 'skilltree' on the REAL ProfileStore (memory backend, seeded through meta
 * functions — see skilltree_seed.ts) and the real content registry (plus the class folders that are not yet in
 * the content manifest, see skilltree_content.ts).
 *
 *   /harness-panels-skilltree.html?classId=paladin&tree=paladin_licht&node=…
 *
 * Parameters: classId, tree (tree id or pool id: class | character | permanent | coop), node (node id to open),
 * game (none | hub | training | combat), role (solo | host | client), fresh=1 (level-1 character, nothing spent),
 * nochar=1 (no character), safe=1 (notch insets).
 */
import '@/data';
import type { AppContext, ScreenId } from '@/app/api';
import { refreshQuests, setActiveClass } from '@/meta';
import { MemoryBackend, createProfileStore } from '@/save';
import type { ClassId } from '@/shared/ids';
import { registerScreen } from '../../core/registry';
import { Screen } from '../../core/view';
import { createUi } from '../../index';
import '../../panels/skilltree';
import { setSkilltreeHooks } from '../../panels/skilltree';
import { createMockAudio } from '../mockContext';
import { createMockNet } from '../mockNet';
import { createMockRenderer } from '../mockRenderer';
import { availableClassIds, createMockGame, type MockScene } from './inventorySeed';
import { registerExtraClassContent } from './skilltree_content';
import { seedSkilltreeProfile } from './skilltree_seed';

class BackdropScreen extends Screen {
  override backTarget = null;
  mount(): void {
    this.el.dataset.harness = 'backdrop';
  }
}

async function main(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const root = document.getElementById('app')!;
  document.body.style.background = 'radial-gradient(ellipse at 50% 120%, #3a2a1c 0%, #16131f 55%, #0b0a10 100%)';
  if (q.get('safe') === '1') {
    const s = document.documentElement.style;
    s.setProperty('--rd-safe-l', '59px');
    s.setProperty('--rd-safe-r', '59px');
    s.setProperty('--rd-safe-b', '21px');
  }
  const missing = await registerExtraClassContent();

  const store = await createProfileStore({ backend: new MemoryBackend(), lifecycle: false, requestPersistence: false, debounceMs: 50, defaultName: 'Lyra' });
  const classId = (q.get('classId') as ClassId | null) ?? undefined;
  store.update('all', (p) => {
    if (q.get('nochar') === '1') return;
    if (q.get('fresh') === '1') {
      const first = classId && availableClassIds().includes(classId) ? classId : availableClassIds()[0];
      if (first) setActiveClass(p, first);
      refreshQuests(p);
      return;
    }
    seedSkilltreeProfile(p, classId ? { classId } : {});
  });

  const scene = q.get('game');
  const game = scene && scene !== 'none' ? createMockGame(scene as MockScene) : null;
  const role = q.get('role');
  if (game && (role === 'host' || role === 'client')) Object.assign(game, { role, localPlayer: role === 'client' ? 1 : 0 });
  const pactSync: unknown[] = [];
  setSkilltreeHooks({ pactChanged: (pact) => void pactSync.push(pact) });

  const ctx: AppContext = {
    profile: store,
    audio: createMockAudio(),
    net: createMockNet(),
    renderer: createMockRenderer(),
    game,
    navigate: () => undefined,
    toast: () => undefined,
    confirm: async () => false,
    startSolo: async () => undefined,
    startHost: async () => undefined,
    startClient: async () => undefined,
    runBenchmark: async () => ({ score: 0, preset: 'medium' }),
    lobby: null,
    version: 'harness',
  };
  registerScreen('game', (c, p) => new BackdropScreen(c, p));
  const ui = createUi(ctx, root);
  ctx.navigate = (screen: ScreenId, params) => {
    if (screen === 'game') ui.show(screen, params);
    else ui.toast(`Navigation: ${screen}`, 'info');
  };
  ctx.toast = (text, style) => ui.toast(text, style);
  ctx.confirm = (opts) => ui.confirm(opts);
  store.on('error', ({ message }) => ui.toast(message, 'bad'));
  Object.assign(window, { __ui: ui, __ctx: ctx, __store: store, __game: game, __pactSync: pactSync, __missingClasses: missing });

  ui.show('game');
  const params: Record<string, unknown> = {};
  for (const k of ['classId', 'tree', 'node']) if (q.has(k)) params[k] = q.get(k);
  ui.openPanel('skilltree', params);
  document.documentElement.dataset.ready = '1';
}

void main();
