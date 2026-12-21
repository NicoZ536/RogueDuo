/**
 * Render harness (dev only, entry: /render-harness.html).
 *
 * Query parameters:
 *   scene    arena (default) | gallery | portraits
 *   quality  low | medium | high (default) | ultra
 *   region   scene id for layout / light profile (default fluesterwald)
 *   count    number of enemies in the arena (default 9; try 30 for the budget check)
 *   model    gallery: show a single model id close-up
 *   anim     gallery: animation id (default idle)        phase  0..1 freeze position in the clip
 *   spin     gallery: 1 = turntable                      facing sim facing in degrees (default 90 = to camera)
 *   zoom     camera zoom override                        dynres 1 = enable dynamic resolution (60 fps target)
 *   ui       0 = hide the panel                          env    environment change event to fire after 1 s
 *   flags    gallery: EntFlag bits for every entity       status gallery: status bit mask
 *   speed    time scale of the fake sim (default 1)      lose   1 = simulate a context loss / restore after 2 s
 *
 * Automation hooks: window.__harness = { ready, errors, stats(), frames, renderer }.
 */
import { ANIM_IDS } from '../../data/types';
import type { AnimId } from '../../data/types';
import { CLASS_WEAPONS } from '../../shared/ids';
import type { SimEvent } from '../../sim/api';
import type { FrameView, QualitySettings, RenderStats } from '../api';
import { QUALITY_PRESETS, createGameRendererWithInternals } from '../index';
import type { GameRendererInternals } from '../index';
import { FakeSim } from './fakeSim';
import { registerHarnessFixtures } from './fixtures';
import { Gallery, galleryModelIds } from './gallery';

interface HarnessApi {
  ready: Promise<void>;
  errors: string[];
  frames: number;
  stats(): RenderStats | null;
  renderer: GameRendererInternals | null;
  glError(): number;
}

const errors: string[] = [];
window.addEventListener('error', (e) => errors.push(String(e.error instanceof Error && e.error.stack ? e.error.stack : e.message)));
window.addEventListener('unhandledrejection', (e) => errors.push('unhandled: ' + String((e as PromiseRejectionEvent).reason)));

const params = new URLSearchParams(location.search);
const sceneParam = params.get('scene') ?? 'arena';
const qualityParam = (params.get('quality') ?? 'high') as QualitySettings['preset'];
const region = params.get('region') ?? 'fluesterwald';
const anim = (ANIM_IDS.includes(params.get('anim') as AnimId) ? params.get('anim') : 'idle') as AnimId;
const phase = params.has('phase') ? Math.min(1, Math.max(0, Number(params.get('phase')))) : null;
const speed = params.has('speed') ? Number(params.get('speed')) : 1;

const canvas = document.getElementById('view') as HTMLCanvasElement;
const panel = document.getElementById('panel') as HTMLDivElement;
const portraitBox = document.getElementById('portraits') as HTMLDivElement;

const api: HarnessApi = { ready: Promise.resolve(), errors, frames: 0, stats: () => null, renderer: null, glError: () => 0 };
(window as unknown as { __harness: HarnessApi }).__harness = api;

function buildPanel(renderer: GameRendererInternals): HTMLPreElement {
  const select = (label: string, key: string, values: string[], current: string): void => {
    const l = document.createElement('label');
    l.textContent = label + ' ';
    const s = document.createElement('select');
    for (const v of values) {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = v || '(alle)';
      o.selected = v === current;
      s.appendChild(o);
    }
    s.addEventListener('change', () => {
      const p = new URLSearchParams(location.search);
      if (s.value) p.set(key, s.value);
      else p.delete(key);
      location.search = p.toString();
    });
    l.appendChild(s);
    panel.appendChild(l);
  };
  select('Szene', 'scene', ['arena', 'gallery', 'portraits'], sceneParam);
  select('Qualität', 'quality', ['low', 'medium', 'high', 'ultra'], qualityParam);
  if (sceneParam === 'gallery') {
    select('Modell', 'model', ['', ...galleryModelIds()], params.get('model') ?? '');
    select('Animation', 'anim', [...ANIM_IDS], anim);
  }
  const stats = document.createElement('pre');
  stats.id = 'stats';
  panel.appendChild(stats);
  if (params.get('ui') === '0') panel.style.display = 'none';
  void renderer;
  return stats;
}

async function start(): Promise<void> {
  registerHarnessFixtures();
  const quality = QUALITY_PRESETS[qualityParam] ?? QUALITY_PRESETS.high;
  const renderer = createGameRendererWithInternals(canvas, { quality });
  api.renderer = renderer;
  api.stats = () => renderer.stats();
  api.glError = () => renderer.debug.three.getContext().getError();
  const resize = (): void => renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  window.addEventListener('resize', resize);
  resize();
  renderer.setOptions({ damageNumbers: true, screenShake: 1, reducedEffects: false, showHealthBars: true });
  if (params.get('dynres') === '1') renderer.setDynamicResolution(true, 60);
  const statsEl = buildPanel(renderer);

  let frame: FrameView;
  let step: (dt: number) => void;
  let events: SimEvent[] = [];

  if (sceneParam === 'gallery' || sceneParam === 'portraits') {
    const gallery = new Gallery({
      model: params.get('model'),
      anim,
      phase,
      spin: params.get('spin') === '1',
      facing: params.has('facing') ? Number(params.get('facing')) : 90,
      scene: params.get('region') ?? 'training',
      flags: params.has('flags') ? Number(params.get('flags')) : 0,
      status: params.has('status') ? Number(params.get('status')) : 0,
    });
    await renderer.setLayout(gallery.layout);
    frame = gallery.frame;
    step = (dt) => gallery.step(dt);
    // frame the whole grid: zoom so that the extent fits the view
    const ext = gallery.extent;
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const fitW = (15.5 * 0.315 * aspect * 2) / ext.w;
    const fitH = ((15.5 * 0.315 * 2) / 0.82 / ext.h) * 0.92;
    const zoom = params.has('zoom') ? Number(params.get('zoom')) : Math.min(3.6, Math.max(0.45, Math.min(fitW, fitH)));
    void renderer.camera.moveTo(gallery.centerX, gallery.centerY + 0.2, zoom, 0);
    if (sceneParam === 'portraits') buildPortraits(renderer);
  } else {
    const sim = new FakeSim(region, params.has('count') ? Number(params.get('count')) : 9);
    await renderer.setLayout(sim.layout);
    renderer.setPlayerAppearance(0, { weapon: (params.get('weapon') as never) ?? CLASS_WEAPONS.vernichter[0] });
    renderer.setPlayerAppearance(1, { weapon: (params.get('weapon2') as never) ?? CLASS_WEAPONS.arkanistin[2] });
    frame = sim.frame;
    events = sim.events;
    step = (dt) => sim.step(dt);
    if (params.has('zoom')) renderer.camera.setZoom(Number(params.get('zoom')));
    // pre-roll so the first visible frame is already mid-fight
    for (let i = 0; i < 240; i++) {
      sim.step(1 / 60);
      events.length = 0;
    }
    const envChange = params.get('env');
    if (envChange) setTimeout(() => renderer.handleEvent({ t: 'env', change: envChange }), 1000);
  }

  if (params.get('lose') === '1') {
    const ext = renderer.debug.three.getContext().getExtension('WEBGL_lose_context');
    setTimeout(() => ext?.loseContext(), 2000);
    setTimeout(() => ext?.restoreContext(), 2600);
  }

  let last = performance.now();
  let statsT = 0;
  const loop = (now: number): void => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)) * speed;
    last = now;
    step(dt);
    for (let i = 0; i < events.length; i++) renderer.handleEvent(events[i] as SimEvent);
    events.length = 0;
    renderer.render(frame, dt);
    api.frames++;
    statsT += dt;
    if (statsT > 0.5) {
      statsT = 0;
      const s = renderer.stats();
      statsEl.textContent =
        `${s.fps.toFixed(0)} fps  ${s.frameMs.toFixed(1)} ms (p99 ${s.frameMsP99.toFixed(1)})  cpu ${s.cpuMs.toFixed(1)} gpu ${s.gpuMs.toFixed(1)}\n` +
        `draws ${s.drawCalls}  tris ${(s.triangles / 1000).toFixed(1)}k  prog ${s.programs}  geo ${s.geometries} tex ${s.textures}\n` +
        `ents ${s.visibleEnts}/${s.totalEnts}  fx ${s.particles}  lights ${s.lights}\n` +
        `${s.width}x${s.height} @ ${s.scale.toFixed(2)}  heap ${s.heapMb.toFixed(0)} MB`;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  // "ready" = a few frames have been presented
  await new Promise<void>((resolve) => {
    const check = (): void => {
      if (api.frames >= 3) resolve();
      else requestAnimationFrame(check);
    };
    check();
  });
}

function buildPortraits(renderer: GameRendererInternals): void {
  const list: { kind: 'class' | 'enemy'; id: string; weapon?: string }[] = [
    { kind: 'class', id: 'vernichter', weapon: 'grossschwert' },
    { kind: 'class', id: 'vernichter', weapon: 'kriegshammer' },
    { kind: 'class', id: 'arkanistin', weapon: 'magierstab' },
    { kind: 'class', id: 'arkanistin', weapon: 'runenbuch' },
    { kind: 'enemy', id: 'fw_dornling' },
    { kind: 'enemy', id: 'fw_moderwolf' },
    { kind: 'enemy', id: 'fw_nebelhexe' },
    { kind: 'enemy', id: 'ab_spinne' },
  ];
  const updaters: { update(dt: number): void }[] = [];
  for (const p of list) {
    const fig = document.createElement('figure');
    const c = document.createElement('canvas');
    c.style.width = '120px';
    c.style.height = '120px';
    const cap = document.createElement('figcaption');
    cap.textContent = p.weapon ? `${p.id} · ${p.weapon}` : p.id;
    fig.append(c, cap);
    portraitBox.appendChild(fig);
    updaters.push(renderer.createPortrait(p.kind, p.id, c, { size: 120, animated: true, weapon: p.weapon }));
  }
  let last = performance.now();
  const tick = (now: number): void => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const u of updaters) u.update(dt);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

api.ready = start().catch((err) => {
  errors.push('start failed: ' + (err instanceof Error ? err.stack || err.message : String(err)));
  throw err;
});
