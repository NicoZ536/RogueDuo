/**
 * HARNESS ONLY — a 2D stand-in for the Three.js renderer so the HUD can be developed and screenshotted over a
 * plausible scene: stone floor, light pools, players / enemies / doors as faceted tokens, telegraph circles.
 * Implements the camera projection the HUD needs (worldToScreen, yaw).
 */
import type { CameraControl, FrameView, GameRenderer, QualitySettings, RenderStats, ViewEntity } from '@/render/api';
import { EntFlag, EntKind, type SimEvent } from '@/sim/api';

export interface MockWorldRenderer extends GameRenderer {
  /** Colours per player index / boss tint, set by the mock game. */
  palette: { players: [string, string]; enemy: string; boss: string };
  /** Camera calls recorded for assertions ('moveTo:12,8', 'release', 'shake'). */
  cameraLog: string[];
  events: SimEvent[];
}

interface Telegraph {
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
}

export function createMockWorldRenderer(): MockWorldRenderer {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  let w = 852;
  let hgt = 393;
  let dpr = 1;
  let quality = { preset: 'high' } as QualitySettings;
  let camX = 12;
  let camY = 9;
  let override: { x: number; y: number; zoom: number } | null = null;
  let zoom = 1;
  let shake = 0;
  const telegraphs: Telegraph[] = [];
  const cameraLog: string[] = [];
  const events: SimEvent[] = [];
  const palette: MockWorldRenderer['palette'] = { players: ['#d06bff', '#c8384a'], enemy: '#7c2f3a', boss: '#b3373f' };

  const scale = (): number => (w / 852) * 38 * zoom;
  const camera: CameraControl = {
    setZoom: (z) => void (zoom = z),
    moveTo(x, y, z) {
      override = { x, y, zoom: z };
      cameraLog.push(`moveTo:${x.toFixed(1)},${y.toFixed(1)}`);
      return Promise.resolve();
    },
    release() {
      override = null;
      cameraLog.push('release');
    },
    shake(amount) {
      shake = amount;
      cameraLog.push('shake');
    },
    worldToScreen(x, y, z, out) {
      const s = scale() * (override ? override.zoom : 1);
      out.x = w / 2 + (x - camX) * s;
      out.y = hgt / 2 + (y - camY) * s * 0.78 - z * s * 0.5;
      return true;
    },
    screenToGround(sx, sy, out) {
      const s = scale();
      out.x = camX + (sx - w / 2) / s;
      out.y = camY + (sy - hgt / 2) / (s * 0.78);
      return true;
    },
    yaw: 0,
  };

  const pt = { x: 0, y: 0 };
  function token(e: ViewEntity, color: string, r: number, time: number): void {
    if (!g) return;
    camera.worldToScreen(e.x, e.y, 0, pt);
    const s = scale() * r;
    const downed = (e.flags & EntFlag.Downed) !== 0;
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.beginPath();
    g.ellipse(pt.x, pt.y + s * 0.2, s * 1.05, s * 0.5, 0, 0, Math.PI * 2);
    g.fill();
    const bob = downed ? 0 : Math.sin(time * 3 + e.id) * s * 0.04;
    const cy = pt.y - s * (downed ? 0.25 : 0.9) + bob;
    // faceted body: two halves in different shades
    g.fillStyle = color;
    g.globalAlpha = downed ? 0.55 : 1;
    g.beginPath();
    g.moveTo(pt.x, cy - s * 0.9);
    g.lineTo(pt.x + s * 0.7, cy);
    g.lineTo(pt.x, cy + s * 0.9);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fill();
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(pt.x, cy - s * 0.9);
    g.lineTo(pt.x - s * 0.7, cy);
    g.lineTo(pt.x, cy + s * 0.9);
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
    // facing tick
    g.strokeStyle = '#e8dfc8';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(pt.x, pt.y + s * 0.1);
    g.lineTo(pt.x + Math.cos(e.facing) * s * 1.1, pt.y + s * 0.1 + Math.sin(e.facing) * s * 0.8);
    g.stroke();
    if (e.kind === EntKind.Enemy && e.maxHp > 0 && !(e.flags & EntFlag.Boss)) {
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(pt.x - s, cy - s * 1.25, s * 2, 4);
      g.fillStyle = '#b3373f';
      g.fillRect(pt.x - s, cy - s * 1.25, s * 2 * Math.max(0, e.hp / e.maxHp), 4);
    }
  }

  return {
    canvas,
    camera,
    palette,
    cameraLog,
    events,
    setQuality: (q) => void (quality = q),
    getQuality: () => quality,
    setDynamicResolution: () => undefined,
    setOptions: () => undefined,
    setLayout: () => Promise.resolve(),
    preload: () => Promise.resolve(),
    handleEvent(e) {
      if (events.length < 200) events.push(e);
      if (e.t === 'telegraph' && e.shape.k === 'circle') telegraphs.push({ x: e.x, y: e.y, r: e.shape.r, t: 0, dur: e.dur });
    },
    render(frame: FrameView, dt: number) {
      if (!g) return;
      const me = frame.ents.find((e, i) => i < frame.count && e.id === frame.localEnt);
      const tx = override ? override.x : me ? me.x : camX;
      const ty = override ? override.y : me ? me.y : camY;
      const k = Math.min(1, dt * 6);
      camX += (tx - camX) * k;
      camY += (ty - camY) * k;
      shake = Math.max(0, shake - dt * 2);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      // floor
      g.fillStyle = '#100e17';
      g.fillRect(0, 0, w, hgt);
      const s = scale();
      const ox = (((w / 2 - camX * s) % (s * 2)) + s * 2) % (s * 2);
      const oy = (((hgt / 2 - camY * s * 0.78) % (s * 1.56)) + s * 1.56) % (s * 1.56);
      g.strokeStyle = 'rgba(122,79,208,0.09)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = ox - s * 2; x < w + s * 2; x += s * 2) {
        g.moveTo(x, 0);
        g.lineTo(x, hgt);
      }
      for (let y = oy - s * 1.56; y < hgt + s * 1.56; y += s * 1.56) {
        g.moveTo(0, y);
        g.lineTo(w, y);
      }
      g.stroke();
      // warm light pools
      for (const [lx, ly, lr, col] of [
        [6, 5, 5, 'rgba(255,106,60,0.16)'],
        [19, 12, 6, 'rgba(217,179,106,0.13)'],
        [12, 9, 9, 'rgba(111,227,225,0.05)'],
      ] as [number, number, number, string][]) {
        camera.worldToScreen(lx, ly, 0, pt);
        const grad = g.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, lr * s);
        grad.addColorStop(0, col);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(pt.x - lr * s, pt.y - lr * s, lr * s * 2, lr * s * 2);
      }
      // telegraphs
      for (let i = telegraphs.length - 1; i >= 0; i--) {
        const t = telegraphs[i] as Telegraph;
        t.t += dt;
        if (t.t >= t.dur) {
          telegraphs.splice(i, 1);
          continue;
        }
        camera.worldToScreen(t.x, t.y, 0, pt);
        g.fillStyle = 'rgba(255,106,60,0.16)';
        g.strokeStyle = 'rgba(255,150,110,0.9)';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(pt.x, pt.y, t.r * s, t.r * s * 0.78, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = 'rgba(255,106,60,0.3)';
        g.beginPath();
        g.ellipse(pt.x, pt.y, t.r * s * (t.t / t.dur), t.r * s * 0.78 * (t.t / t.dur), 0, 0, Math.PI * 2);
        g.fill();
      }
      // entities, far to near
      const order: ViewEntity[] = [];
      for (let i = 0; i < frame.count; i++) order.push(frame.ents[i] as ViewEntity);
      order.sort((a, b) => a.y - b.y);
      for (const e of order) {
        if (e.kind === EntKind.Interactable) {
          camera.worldToScreen(e.x, e.y, 0, pt);
          g.strokeStyle = 'rgba(217,179,106,0.9)';
          g.fillStyle = 'rgba(217,179,106,0.12)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(pt.x - s * 0.8, pt.y);
          g.lineTo(pt.x - s * 0.8, pt.y - s * 1.6);
          g.quadraticCurveTo(pt.x, pt.y - s * 2.5, pt.x + s * 0.8, pt.y - s * 1.6);
          g.lineTo(pt.x + s * 0.8, pt.y);
          g.closePath();
          g.fill();
          g.stroke();
        } else if (e.kind === EntKind.Player) {
          token(e, palette.players[e.extra === 1 ? 1 : 0], 0.55, frame.time);
        } else if (e.kind === EntKind.Enemy) {
          const boss = (e.flags & EntFlag.Boss) !== 0;
          token(e, boss ? palette.boss : palette.enemy, boss ? 1.7 : (e.flags & EntFlag.Elite) !== 0 ? 0.75 : 0.5, frame.time);
        }
      }
      // darkness towards the edges
      const vg = g.createRadialGradient(w / 2, hgt / 2, hgt * 0.35, w / 2, hgt / 2, w * 0.7);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(5,4,9,0.78)');
      g.fillStyle = vg;
      g.fillRect(0, 0, w, hgt);
    },
    resize(cssW, cssH, ratio) {
      w = cssW;
      hgt = cssH;
      dpr = Math.min(3, ratio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(hgt * dpr);
    },
    stats: () => ({}) as RenderStats,
    setActive: () => undefined,
    createPortrait: () => ({ update: () => undefined, dispose: () => undefined }),
    dispose: () => undefined,
  };
}
