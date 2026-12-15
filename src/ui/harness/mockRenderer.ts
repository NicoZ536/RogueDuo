/**
 * HARNESS ONLY — stand-in for the Three.js renderer. Portraits are drawn as faceted 2D silhouettes so that the
 * layout around them can be judged; the real renderer draws the 3D model into the same canvas.
 */
import { DB } from '@/data/registry';
import type { CameraControl, GameRenderer, QualitySettings, RenderStats } from '@/render/api';

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number): number => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function drawFigure(g: CanvasRenderingContext2D, s: number, color: string, t: number, yaw: number, broad: number): void {
  g.clearRect(0, 0, s, s);
  const bob = Math.sin(t * 2) * s * 0.008;
  const cx = s / 2 + yaw * s * 0.04;
  const foot = s * 0.9;
  // ground shadow
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.ellipse(s / 2, foot, s * 0.2 * broad, s * 0.045, 0, 0, Math.PI * 2);
  g.fill();
  const poly = (pts: number[], fill: string): void => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(cx + pts[0]! * s, pts[1]! * s + bob);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(cx + pts[i]! * s, pts[i + 1]! * s + bob);
    g.closePath();
    g.fill();
  };
  const w = broad;
  // cloak, legs, torso facets, shoulders, head
  poly([-0.17 * w, 0.42, 0.17 * w, 0.42, 0.22 * w, 0.86, -0.22 * w, 0.86], shade(color, 0.22));
  poly([-0.09 * w, 0.6, 0, 0.58, -0.02, 0.9, -0.12 * w, 0.9], '#191522');
  poly([0.09 * w, 0.6, 0, 0.58, 0.02, 0.9, 0.12 * w, 0.9], '#221c2e');
  poly([-0.15 * w, 0.36, 0, 0.33, 0, 0.64, -0.11 * w, 0.62], '#2a2438');
  poly([0.15 * w, 0.36, 0, 0.33, 0, 0.64, 0.11 * w, 0.62], '#3a3250');
  poly([-0.24 * w, 0.33, -0.1 * w, 0.29, -0.09 * w, 0.42, -0.22 * w, 0.44], shade(color, 0.55));
  poly([0.24 * w, 0.33, 0.1 * w, 0.29, 0.09 * w, 0.42, 0.22 * w, 0.44], shade(color, 0.8));
  poly([-0.06, 0.18, 0.06, 0.18, 0.075, 0.28, 0, 0.32, -0.075, 0.28], '#d8c8a8');
  poly([-0.075, 0.2, 0, 0.13, 0.075, 0.2, 0.06, 0.24, -0.06, 0.24], shade(color, 0.5));
  // weapon + emissive accent
  g.strokeStyle = '#b9b2a2';
  g.lineWidth = s * 0.018;
  g.beginPath();
  g.moveTo(cx + 0.26 * w * s, 0.74 * s + bob);
  g.lineTo(cx + 0.33 * w * s, 0.12 * s + bob);
  g.stroke();
  const glow = 0.6 + Math.sin(t * 3) * 0.25;
  g.fillStyle = color;
  g.globalAlpha = glow;
  g.beginPath();
  g.arc(cx + 0.33 * w * s, 0.12 * s + bob, s * 0.028, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = glow * 0.3;
  g.beginPath();
  g.arc(cx + 0.33 * w * s, 0.12 * s + bob, s * 0.07, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  poly([-0.03, 0.44, 0.03, 0.44, 0, 0.5], color);
}

const BROAD: Record<string, number> = { vernichter: 1.3, paladin: 1.2, arkanistin: 0.85, schatten: 0.9, druidin: 0.95, nekromant: 1 };

export function createMockRenderer(): GameRenderer {
  const canvas = document.createElement('canvas');
  let quality = { preset: 'high' } as QualitySettings;
  const camera: CameraControl = {
    setZoom: () => undefined,
    moveTo: () => Promise.resolve(),
    release: () => undefined,
    shake: () => undefined,
    worldToScreen: () => false,
    screenToGround: () => false,
    yaw: 0,
  };
  return {
    canvas,
    camera,
    setQuality: (q) => void (quality = q),
    getQuality: () => quality,
    setDynamicResolution: () => undefined,
    setOptions: () => undefined,
    setLayout: () => Promise.resolve(),
    preload: () => Promise.resolve(),
    handleEvent: () => undefined,
    render: () => undefined,
    resize: () => undefined,
    stats: () => ({}) as RenderStats,
    setActive: () => undefined,
    createPortrait(_kind, id, target, opts) {
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      target.width = target.height = Math.round(opts.size * dpr);
      const g = target.getContext('2d');
      const color = DB.classes.find(id)?.color ?? '#d9b36a';
      let t = 0;
      const draw = (): void => {
        if (g) drawFigure(g, target.width, color, t, opts.yaw ?? 0, BROAD[id] ?? 1);
      };
      draw();
      return {
        update(dt) {
          t += dt;
          if (opts.animated) draw();
        },
        dispose() {
          g?.clearRect(0, 0, target.width, target.height);
        },
      };
    },
    dispose: () => undefined,
  };
}
