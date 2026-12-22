/**
 * Release gate (lead-owned): classes that are wired and tested in the simulation and may be chosen by players.
 * Other classes can already be registered as data (so their wiring can be developed and tested) but stay hidden
 * from class selection until they are added here.
 */
import type { ClassId } from '../shared/ids';

const RELEASED: readonly ClassId[] = ['vernichter', 'arkanistin', 'schatten', 'druidin', 'paladin', 'nekromant'];

let playable: ReadonlySet<ClassId> = new Set<ClassId>(RELEASED);

export function isPlayableClass(id: ClassId): boolean {
  return playable.has(id);
}

/** Tests and dev harnesses may open the gate for other class sets; null restores the released set. */
export function setPlayableClasses(ids: readonly ClassId[] | null): void {
  playable = new Set<ClassId>(ids ?? RELEASED);
}
