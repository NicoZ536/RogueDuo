/**
 * The Last King rises from his throne between the first and the second phase and lays down his crown before the
 * fourth. Neither is part of an animation id: the arena tells this module (env events), and it blends the shared
 * idle clip of his clip set in place from the seated to the standing keys. There is one king per world, so the
 * clip can be shared; blending allocates nothing.
 */
export interface StanceTarget {
  /** 0 seated .. 1 standing. */
  blend(k: number): void;
  crown(on: boolean): void;
}

let target: StanceTarget | null = null;
let k = 1;
let to = 1;
let crown = true;
const smooth = (t: number): number => t * t * (3 - 2 * t);

export const kingStance = {
  bind(t: StanceTarget): void {
    target = t;
    // standing and crowned is how the clip set is compiled: nothing to do (and nothing to build) until an arena asks
    if (k === 1 && crown) return;
    t.crown(crown);
    t.blend(smooth(k));
  },
  /** At once: seated and crowned (the arena is built) or standing and crowned (everywhere else). */
  reset(seated: boolean): void {
    k = to = seated ? 0 : 1;
    crown = true;
    target?.crown(true);
    target?.blend(k);
  },
  seat(on: boolean): void {
    to = on ? 0 : 1;
  },
  crowned(on: boolean): void {
    crown = on;
    target?.crown(on);
  },
  isSeated(): boolean {
    return to === 0;
  },
  update(dt: number): void {
    if (k === to) return;
    const s = dt / 1.6;
    k = Math.abs(to - k) <= s ? to : k + Math.sign(to - k) * s;
    target?.blend(smooth(k));
  },
};
