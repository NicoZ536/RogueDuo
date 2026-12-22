/**
 * Phone budget pass over an authored recipe. The parts are written with round numbers of sides; what a player can
 * see from the pitched camera needs fewer: rings with fewer segments, closed instead of domed ends where one part
 * disappears in another, tiny balls as octahedra. Silhouettes, proportions and materials stay untouched.
 *
 * Level 1 for figures that stand alone (wardens, king), level 2 for infantry that comes in groups.
 */
import type { ModelRecipe, PartDef } from '../../types';

const LIMB = /^(upperarm|forearm|thigh|shin|hand|foot|leg|tail|jaw|neck|head)/;

function slim(p: PartDef, level: 1 | 2): PartDef {
  switch (p.shape) {
    case 'loft': {
      const out = { ...p };
      const r = (i: number): number => Math.max(p.path[i]?.[3] ?? 0, p.path[i]?.[4] ?? 0);
      const end = (i: number): 'round' | 'flat' => (r(i) <= 0.06 || !LIMB.test(p.bone) ? 'flat' : 'round');
      // infantry: a limb starts inside the joint above it
      out.capStart ??= level === 2 && /^(upperarm|forearm|thigh|shin|foot)/.test(p.bone) ? 'flat' : end(0);
      out.capEnd ??= end(p.path.length - 1);
      const s = p.sides ?? 8;
      out.sides = s >= 12 ? s - 2 : s >= 9 ? s - 1 : level === 2 && s === 6 ? 5 : s;
      if ((p.subdiv ?? 0) > 0 && p.path.length >= (level === 2 ? 6 : 7)) out.subdiv = 0;
      return out;
    }
    case 'torus': {
      const n = p.segs ?? 12;
      return { ...p, segs: n >= 20 ? Math.round(n * 0.85) : n >= 11 ? Math.round(n * 0.78) : n, sides: Math.min(p.sides ?? 4, level === 2 ? 3 : 4) };
    }
    case 'lathe': {
      const n = p.sides ?? 10;
      const lobes = p.lobes ?? 0;
      return { ...p, sides: lobes > 0 ? Math.max(lobes * 2, Math.round(n * 0.85)) : n >= 14 ? Math.round(n * 0.8) : n >= 9 ? n - 1 : n };
    }
    case 'sphere':
      return p.r < 0.05 && (p.detail ?? 1) > 0 ? { ...p, detail: 0 } : p;
    case 'chain':
      return { ...p, link: slim(p.link, level) };
    default:
      return p;
  }
}

export const lean = (r: ModelRecipe, level: 1 | 2): ModelRecipe => ({ ...r, parts: r.parts.map((p) => slim(p, level)) });

/** The same pass for scenery: dozens of pieces stand in one picture. */
export const leanParts = (parts: readonly PartDef[]): PartDef[] => parts.map((p) => (p.shape === 'sphere' && p.r < 0.15 && !p.noise ? { ...p, detail: 0 } : slim(p, 2)));
