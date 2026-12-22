/**
 * Things that are lost in a fight: after the event of its loss a figure is drawn without what it held (HeldSet of its
 * recipe). The body keeps its rig and clips; the geometry without the held part is a slice of the same buffers.
 */
import { BufferAttribute, BufferGeometry } from 'three';
import type { ModelTemplate } from '../models/builder';

/** 'vfx' events that take away what `ent` holds. */
const LOSSES: ReadonlySet<string> = new Set(['fk_shield_melt']);
export const losesHeld = (fx: string): boolean => LOSSES.has(fx);

const bare = new WeakMap<BufferGeometry, BufferGeometry>();
/** Geometry of a template without its held part (null when it holds nothing). Built once per template. */
export function bareGeometry(tpl: ModelTemplate): BufferGeometry | null {
  const n = tpl.heldFrom ?? 0;
  const src = tpl.geometry;
  if (n <= 0 || src.index || n >= src.getAttribute('position').count) return null;
  let g = bare.get(src);
  if (!g) {
    g = new BufferGeometry();
    for (const name of Object.keys(src.attributes)) {
      const a = src.getAttribute(name) as BufferAttribute;
      g.setAttribute(name, new BufferAttribute(a.array.slice(0, n * a.itemSize), a.itemSize, a.normalized));
    }
    g.boundingSphere = src.boundingSphere?.clone() ?? null;
    bare.set(src, g);
    // the copy lives as long as the template it was taken from
    const copy = g;
    src.addEventListener('dispose', () => copy.dispose());
  }
  return g;
}
