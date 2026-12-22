import type { RoomLayout } from '../../../../sim/api';

/** The old ditch around the ritual circle holds water: broken crescents that catch the eclipse from anywhere. */
export function ritualDitch(layout: RoomLayout): { x: number; y: number; r: number }[] {
  const c = layout.tags.center ?? { x: layout.w / 2, y: layout.h / 2 };
  const out: { x: number; y: number; r: number }[] = [];
  // sectors between the ways in (degrees, 90 = towards the camera)
  for (const [from, to, d0] of [[112, 172, 6.3], [188, 252, 6.8], [292, 336, 6.5], [6, 58, 6.9]] as const) {
    const n = Math.ceil((to - from) / 6);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const a = ((from + (to - from) * u) * Math.PI) / 180;
      const d = d0 + Math.sin(u * 5 + from) * 0.35;
      out.push({ x: c.x + Math.cos(a) * d * 1.22, y: c.y + Math.sin(a) * d * 0.96, r: 0.3 + 0.72 * Math.sin(u * Math.PI) ** 0.7 });
    }
  }
  return out;
}
