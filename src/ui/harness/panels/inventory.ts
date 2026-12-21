/**
 * Panel harness (dev only) for 'inventory' and 'character' on the REAL ProfileStore (memory backend, seeded
 * through meta functions — see inventorySeed.ts).
 *
 *   /harness-panels-inventory.html?panel=inventory
 *   /harness-panels-inventory.html?panel=inventory&tab=supplies&game=hub
 *   /harness-panels-inventory.html?panel=character&tab=bonuses&game=cleared
 *
 * Parameters: panel (inventory | character), tab, classId, game (none | hub | training | combat | cleared),
 * mailbox=1 | partial, fresh=1 (empty profile with one character), nochar=1 (no character at all), safe=1 (notch insets),
 * open=<rarity | kind | set | artifact | locked | unusable | worn> (opens the first matching item).
 */
import '@/data';
import type { AppContext, ScreenId } from '@/app/api';
import { itemKind, refreshQuests, setActiveClass } from '@/meta';
import { MemoryBackend, createProfileStore } from '@/save';
import type { ClassId } from '@/shared/ids';
import { registerScreen } from '../../core/registry';
import { Screen } from '../../core/view';
import { createUi } from '../../index';
import '../../panels/inventory';
import { createMockAudio } from '../mockContext';
import { createMockNet } from '../mockNet';
import { createMockRenderer } from '../mockRenderer';
import { availableClassIds, createMockGame, seedInventoryProfile, type MockScene } from './inventorySeed';

/** Stand-in for the game screen: the panels open on top of it. */
class BackdropScreen extends Screen {
  override backTarget = null;
  mount(): void {
    this.el.dataset.harness = 'backdrop';
  }
}

async function main(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const root = document.getElementById('app')!;
  if (q.get('safe') === '1') {
    const s = document.documentElement.style;
    s.setProperty('--rd-safe-l', '59px');
    s.setProperty('--rd-safe-r', '59px');
    s.setProperty('--rd-safe-b', '21px');
  }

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
    seedInventoryProfile(p, { classId, mailbox: q.get('mailbox') === 'partial' ? 'partial' : q.get('mailbox') === '1' });
  });

  const scene = q.get('game');
  const ctx: AppContext = {
    profile: store,
    audio: createMockAudio(),
    net: createMockNet(),
    renderer: createMockRenderer(),
    game: scene && scene !== 'none' ? createMockGame(scene as MockScene) : null,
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
  Object.assign(window, { __ui: ui, __ctx: ctx, __store: store });

  ui.show('game');
  const params: Record<string, unknown> = {};
  if (q.has('tab')) params.tab = q.get('tab');
  const open = q.get('open');
  if (open) {
    const p = store.profile;
    const ch = p.activeClass ? p.characters[p.activeClass] : undefined;
    const worn = ch ? Object.values(ch.equipment) : [];
    const hit =
      open === 'worn'
        ? worn[0]
        : p.inventory.find((it) =>
            open === 'set' ? !!it.set : open === 'artifact' ? !!it.artifact && it.identified !== false : open === 'locked' ? !!it.locked : open === 'unidentified' ? it.identified === false : !it.locked && (it.rarity === open || (itemKind(it) === open && !it.unique)),
          );
    if (hit) params.uid = hit.uid;
  }
  ui.openPanel(q.get('panel') ?? 'inventory', params);
  document.documentElement.dataset.ready = '1';
}

void main();
