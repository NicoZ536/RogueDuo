/** The seven buildings of the refuge as interactable visuals; the geometry variant is the building level (0..5). */
import { getTallPropMaterial } from '../../../../models/material';
import { registerInteractableVisual } from '../../../props';
import type { PartDef } from '../../../../models/types';
import { hash } from '../../fluesterwald/growth';
import { RK } from '../../shared/build';
import { alchemist } from './alchemist';
import { artifact } from './artifact';
import { library } from './library';
import { portal } from './portal';
import { smith } from './smith';
import { training } from './training';
import { trophy } from './trophy';

export const BUILDINGS: Readonly<Record<string, { build: (level: number) => PartDef[]; glow: number }>> = {
  hub_smith: { build: smith, glow: RK.ember },
  hub_alchemist: { build: alchemist, glow: RK.cyan },
  hub_artifact: { build: artifact, glow: RK.gold },
  hub_library: { build: library, glow: RK.gold },
  hub_training: { build: training, glow: RK.gold },
  hub_portal: { build: portal, glow: RK.cyan },
  hub_trophy: { build: trophy, glow: RK.gold },
};
/** An inhabited house is scrubbed: moss (stone with gloss < 0.05) only survives on some stones of the first levels. */
function tidy(parts: PartDef[], level: number): PartDef[] {
  parts.forEach((p, i) => {
    if (p.mat === 'stone' && (p.gloss ?? 0) < 0.05 && hash(i * 7 + level) > [0.4, 0.14, 0.06, 0, 0, 0][level]!) p.gloss = 0.055;
  });
  return parts;
}
/** Buildings are never held, so `extra` always carries the level the simulation put into the interactable's state. */
const byLevel = (_flags: number, extra: number): number => (extra > 5 ? 5 : extra);

export function registerHubBuildings(): void {
  const material = getTallPropMaterial();
  for (const id of Object.keys(BUILDINGS)) {
    const b = BUILDINGS[id]!;
    registerInteractableVisual(id, { parts: (v: number) => tidy(b.build(v), v), variants: 6, stateVariant: byLevel, castShadow: true, height: 3.4, glow: b.glow, material });
  }
}
