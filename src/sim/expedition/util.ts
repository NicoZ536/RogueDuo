/** Small helpers shared by the room logic modules. */
import type { Interactable } from '../core/entities';

/** Use an interactable once: it shows as activated and cannot be used again. */
export function consume(it: Interactable): void {
  it.usable = false;
  it.on = true;
  it.highlight = false;
}

export function enable(it: Interactable | null, highlight = true): void {
  if (!it) return;
  it.usable = true;
  it.highlight = highlight;
}
