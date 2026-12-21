/**
 * Dev harness for the expedition panels ('portal', 'map', 'quests', 'coop'): the real UI root with a context
 * built from the REAL profile store (memory backend, seeded through the meta functions) and a small scripted
 * GameClient stand-in (./expedition/mockGame.ts — no network is simulated, the partner is a script).
 *
 *   /harness-panels-expedition.html?panel=portal&step=summary&role=host
 *
 * Parameters:
 *   panel      portal | map | quests | coop                     (default portal)
 *   state      rich | fresh                                     (profile seed, default rich)
 *   role       solo | host | client | none                      (none = no session, default host)
 *   partner    accept | decline | idle                          (scripted partner reaction, default accept)
 *   delay      ms of scripted reactions                         (default 900)
 *   proposal   theirs                                           (the partner has proposed an expedition)
 *   scene      hub | expedition                                 (expedition = running map, default hub)
 *   rooms      rooms walked in the running expedition           (default 4)
 *   link       good | poor | none | offline                     (link stats / partner disconnected)
 *   step, tab, view, regionId                                   (panel params)
 *   safe=1     notch insets as on the iPhone 15 Pro
 */
import type { AppContext, ScreenId } from '@/app/api';
import { DB } from '@/data/registry';
import type { ExpeditionSetup } from '@/sim/api';
import { MemoryBackend, createProfileStore } from '@/save';
import type { ClassId } from '@/shared/ids';
import { createUi } from '../../index';
import { createMockAudio } from '../mockContext';
import { createMockNet } from '../mockNet';
import { createMockRenderer } from '../mockRenderer';
import { loadHarnessContent } from './expedition/content';
import { createMockGame, type MockGame, type PartnerScript } from './expedition/mockGame';
import { seedProfile, type SeedVariant } from './expedition/seed';

/** Other agents' panel folders (skill tree for the co-op shortcut) — loaded when they build. */
async function loadOtherPanels(): Promise<void> {
  const packs = import.meta.glob(['/src/ui/panels/*/index.ts']);
  for (const path of Object.keys(packs)) {
    try {
      await packs[path]!();
    } catch (err) {
      console.warn(`[harness] panel package ${path} failed to load`, err);
    }
  }
}

/** A setup through the furthest open region with a few modifiers (map / proposal states). */
function sampleSetup(seed: number): ExpeditionSetup {
  const regions = DB.regions.all().slice().sort((a, b) => a.order - b.order);
  const region = regions[1] ?? regions[0]!;
  const mods = DB.modifiers.all().slice(0, 2).map((m) => m.id);
  const diff = DB.difficulties.all().slice().sort((a, b) => a.order - b.order)[1] ?? DB.difficulties.all()[0]!;
  return { regionId: region.id, expeditionId: region.expeditions[1]?.id ?? region.expeditions[0]?.id ?? 'free', difficulty: diff.id, modifiers: mods, seed, ngPlus: false };
}

async function main(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const root = document.getElementById('app')!;
  const report = await loadHarnessContent();
  if (report.failed.length) console.warn('[harness] content packages failed', report.failed);
  if (report.fixtures.length) console.info('[harness] registered by the harness:', report.fixtures.join(', '));
  await loadOtherPanels();
  await import('@/ui/panels/expedition');

  if (q.get('safe') === '1') {
    const s = document.documentElement.style;
    s.setProperty('--rd-safe-l', '59px');
    s.setProperty('--rd-safe-r', '59px');
    s.setProperty('--rd-safe-b', '21px');
  }

  const store = await createProfileStore({ backend: new MemoryBackend(), lifecycle: false, requestPersistence: false, defaultName: 'Lyra' });
  store.update('all', (p) => {
    seedProfile(p, (q.get('state') ?? 'rich') as SeedVariant);
  });

  const calls: string[] = [];
  const ctx: AppContext = {
    profile: store,
    audio: createMockAudio(),
    net: createMockNet(),
    renderer: createMockRenderer(),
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

  const role = q.get('role') ?? 'host';
  const profile = store.profile;
  const local = profile.activeClass ? profile.characters[profile.activeClass] : undefined;
  let game: MockGame | null = null;
  if (role !== 'none' && local) {
    const partnerClass = (['lichtwaechterin', 'vernichter', 'schattenlaeufer', 'arkanistin'] as ClassId[]).find((c) => c !== local.classId && DB.classes.has(c)) ?? local.classId;
    const partnerAct = DB.soulActs.all().find((a) => a.id !== local.soulAct)?.id;
    const link = q.get('link') ?? 'good';
    game = createMockGame({
      role: role as 'solo' | 'host' | 'client',
      local: { name: profile.settings.gameplay.playerName || profile.name, classId: local.classId, level: local.level, soulAct: local.soulAct },
      partner: role === 'solo' ? undefined : { name: 'Kael', classId: partnerClass, level: Math.max(1, local.level - 2), soulAct: partnerAct, connected: link !== 'offline', title: 'Siegelbrecher' },
      partnerScript: (q.get('partner') ?? 'accept') as PartnerScript,
      delay: Number(q.get('delay') ?? 900),
      link: link === 'poor' ? { rtt: 212, jitter: 38, loss: 0.06, route: 'relay', quality: 1 } : link === 'none' ? null : {},
    });
    if (q.get('scene') === 'expedition') game.startExpedition(sampleSetup(424242), { rooms: Number(q.get('rooms') ?? 4), phase: 'choice', votes: [-1, -1] });
    if (q.get('proposal') === 'theirs') game.partnerPropose(sampleSetup(97531));
    ctx.game = game;
  }

  const ui = createUi(ctx, root);
  ctx.navigate = (screen, params) => ui.show(screen, params);
  ctx.toast = (text, style) => ui.toast(text, style);
  ctx.confirm = (opts) => ui.confirm(opts);
  Object.assign(window, { __ui: ui, __ctx: ctx, __game: game, __calls: calls, __db: DB });

  ui.show('game');
  const panel = q.get('panel') ?? 'portal';
  const params: Record<string, unknown> = {};
  for (const key of ['step', 'tab', 'view', 'regionId']) if (q.has(key)) params[key] = q.get(key);
  ui.openPanel(panel, params);
  document.documentElement.dataset.ready = '1';
}

void main().catch((err) => {
  console.error('[harness] expedition harness failed to start', err);
  document.documentElement.dataset.ready = 'error';
});
