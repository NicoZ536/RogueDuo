/** Small helpers for preallocated, partially uploaded dynamic vertex buffers. */
import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute } from 'three';
import type { BufferGeometry, InstancedBufferGeometry } from 'three';

export function dynamicInstanced(geo: InstancedBufferGeometry, name: string, itemSize: number, capacity: number): InstancedBufferAttribute {
  const a = new InstancedBufferAttribute(new Float32Array(capacity * itemSize), itemSize);
  a.setUsage(DynamicDrawUsage);
  geo.setAttribute(name, a);
  return a;
}

export function dynamicVertex(geo: BufferGeometry, name: string, itemSize: number, capacity: number): BufferAttribute {
  const a = new BufferAttribute(new Float32Array(capacity * itemSize), itemSize);
  a.setUsage(DynamicDrawUsage);
  geo.setAttribute(name, a);
  return a;
}

/** Mark only the used part for upload. */
export function commitInstanced(attr: BufferAttribute | InstancedBufferAttribute, count: number): void {
  attr.clearUpdateRanges();
  if (count > 0) {
    attr.addUpdateRange(0, count * attr.itemSize);
    attr.needsUpdate = true;
  }
}
