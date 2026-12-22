/**
 * Shared kit: every interactable of docs/CONTENT_IDS.md in the "Kupferstich" look with readable states, plus the
 * generic props. Regions may register their own version of an id later; the kit is registered once at start-up.
 */
import { EntFlag } from '../../../../sim/api';
import { registerInteractableVisual, registerPropVisual } from '../../props';
import type { StaticVisualDef } from '../../props';
import { registerFluesterwaldProps } from '../fluesterwald/props';
import { RK } from './build';
import { fireBowl, lanternPost, processionLantern } from './lamps';
import { banner, bones, campfire, crate, tent, urn } from './goods';
import { cage, chest, gate, lever, merchant, plate, secretWall } from './mechanics';
import { altar, exitDoor, exitPortal, fountain, loreTablet, memoryEcho, runeStone, shrine, soulCrystal, trainingConsole } from './sacred';

/** Two states behind the Active flag: 0 at rest, 1 open / lit / used. */
const byActive = (flags: number): number => (flags & EntFlag.Active ? 1 : 0);
/** Things that are used up: no affordance ring and no light once Active is set. */
const SPENT: Partial<StaticVisualDef> = { variants: 2, stateVariant: byActive, quietActive: true, lightByVariant: [1, 0], castShadow: true };
/** Things that come alive: light only in the active state. */
const AWAKE: Partial<StaticVisualDef> = { variants: 2, stateVariant: byActive, lightByVariant: [0.25, 1], castShadow: true };

let registered = false;
export function registerSharedVisuals(): void {
  if (registered) return;
  registered = true;
  registerFluesterwaldProps(); // first: the shared kit replaces its generic pieces
  const st = { castShadow: false };
  registerPropVisual('campfire', { parts: campfire(1, true, false), height: 0.9, light: { color: 0xff8a3c, intensity: 1.3, radius: 8, z: 0.8, flicker: 0.35 }, ...st });
  registerPropVisual('bones', { parts: bones, variants: 4, height: 0.25, ...st });
  registerPropVisual('banner', { parts: banner, variants: 4, height: 3.5, ...st });
  registerPropVisual('tent', { parts: tent, variants: 3, height: 1.9, ...st });
  registerPropVisual('crate', { parts: crate, variants: 3, castShadow: true, height: 0.9 });
  registerPropVisual('urn', { parts: urn, variants: 3, castShadow: true, height: 1.05 });

  registerInteractableVisual('exit_door', { ...AWAKE, quietActive: true, parts: exitDoor, height: 3.8, glow: RK.corona, light: { color: RK.corona, intensity: 1.0, radius: 6.5, z: 1.4 } });
  registerInteractableVisual('exit_portal', { ...AWAKE, quietActive: true, parts: exitPortal, height: 3.4, glow: RK.cyan, light: { color: RK.cyan, intensity: 1.1, radius: 7, z: 1.6 } });
  registerInteractableVisual('chest', { ...SPENT, parts: chest('common'), height: 0.95, glow: RK.gold });
  registerInteractableVisual('chest_rich', { ...SPENT, parts: chest('rich'), height: 1.05, glow: RK.gold, light: { color: RK.gold, intensity: 0.5, radius: 3.5, z: 0.7 } });
  registerInteractableVisual('chest_cursed', { ...SPENT, parts: chest('cursed'), height: 1.1, glow: RK.violet, light: { color: RK.violet, intensity: 0.6, radius: 3.5, z: 0.7 } });
  registerInteractableVisual('shrine', { ...SPENT, parts: shrine, height: 2.1, glow: RK.gold, light: { color: RK.gold, intensity: 0.9, radius: 6, z: 1.3 } });
  registerInteractableVisual('altar', { ...SPENT, parts: altar, lightByVariant: [0.8, 1.2], height: 2.4, glow: RK.gold, light: { color: 0xffb060, intensity: 0.8, radius: 6, z: 1.6 } });
  registerInteractableVisual('fountain', { ...SPENT, parts: fountain, height: 1.7, glow: RK.cyan, light: { color: RK.cyan, intensity: 0.8, radius: 6, z: 1.2 } });
  registerInteractableVisual('merchant', { parts: merchant, castShadow: true, height: 3.1, glow: RK.gold, light: { color: 0xffb45a, intensity: 1, radius: 6, z: 1.9, flicker: 0.1 } });
  registerInteractableVisual('plate', { ...AWAKE, quietActive: true, parts: plate, castShadow: false, height: 0.15, glow: RK.cyan });
  registerInteractableVisual('lever', { ...SPENT, lightByVariant: undefined, parts: lever, height: 1.4, glow: RK.gold });
  registerInteractableVisual('rune_stone', { ...AWAKE, parts: runeStone, height: 2, glow: RK.cyan });
  registerInteractableVisual('soul_crystal', { ...AWAKE, parts: soulCrystal, height: 1.8, glow: RK.cyan, light: { color: RK.cyan, intensity: 1, radius: 6, z: 1.2 } });
  registerInteractableVisual('gate', { ...SPENT, lightByVariant: undefined, parts: gate, height: 3.8, glow: RK.ember });
  registerInteractableVisual('lore_tablet', { ...SPENT, parts: loreTablet, lightByVariant: [1, 0.4], height: 1.6, glow: RK.gold, light: { color: 0xffb060, intensity: 0.45, radius: 3, z: 0.8 } });
  registerInteractableVisual('memory_echo', { ...SPENT, parts: memoryEcho, height: 1.9, glow: RK.cyan, light: { color: RK.cyan, intensity: 0.7, radius: 4.5, z: 1.1 } });
  registerInteractableVisual('cage', { ...SPENT, parts: cage, height: 2.2, glow: RK.cyan, light: { color: RK.cyan, intensity: 0.6, radius: 4, z: 0.9 } });
  registerInteractableVisual('secret_wall', { ...SPENT, parts: secretWall, height: 2.3, glow: RK.violet });
  registerInteractableVisual('campfire_rest', { ...SPENT, parts: (v) => campfire(1.1, v === 0, true), castShadow: false, lightByVariant: [1, 0.35], height: 1.5, glow: RK.ember, light: { color: 0xff8a3c, intensity: 1.4, radius: 8, z: 0.8, flicker: 0.35 } });
  // fires that protect: radius of the circle = the rule of the region (heat 5 m, light 6 m)
  const fire = { ...AWAKE, quietActive: true, lightByVariant: [0, 1] };
  const bowl = { ...fire, parts: fireBowl, height: 1.9, glow: RK.ember, light: { color: 0xff8a3c, intensity: 1.5, radius: 8, z: 1.3, flicker: 0.35 } };
  registerInteractableVisual('fk_brazier', { ...bowl, shelter: { radius: 5, color: 0xffa04a } });
  registerPropVisual('fk_brazier', { ...bowl, castShadow: true });
  const post = { ...fire, parts: lanternPost, height: 3, glow: RK.corona, light: { color: 0xffcf80, intensity: 1.5, radius: 9, z: 2.1, flicker: 0.12 } };
  registerInteractableVisual('fi_lantern_post', { ...post, shelter: { radius: 6, color: 0xffcf80 } });
  registerPropVisual('fi_lantern_post', { ...post, light: undefined });
  const carried = { ...fire, parts: processionLantern, height: 2.3, glow: RK.gold, light: { color: 0xffc264, intensity: 1.1, radius: 6.5, z: 1.6, flicker: 0.2 } };
  registerInteractableVisual('fk_lantern_procession', carried);
  registerPropVisual('fk_lantern_procession', { ...carried, variants: 1, parts: () => processionLantern(1) });
  registerInteractableVisual('training_console', { parts: trainingConsole, castShadow: true, height: 1.5, glow: RK.cyan, light: { color: RK.cyan, intensity: 0.6, radius: 4, z: 1.2 } });
}

registerSharedVisuals();
