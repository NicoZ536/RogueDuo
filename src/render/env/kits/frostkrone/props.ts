/**
 * Registration of every Frostkrone piece. Ids of docs/regions/frostkrone.md first, then the kit's own dressing
 * (walls, rims, backdrop) that only stage.ts and look.ts place. Shadows of static pieces are baked into the light
 * cookie; only things that can be destroyed or operated render into the shadow map.
 */
import { EntFlag } from '../../../../sim/api';
import { registerInteractableVisual, registerPropVisual } from '../../props';
import type { StaticVisualDef } from '../../props';
import { cornice, crag, domeRib, fortressFar, iceRim, peakFar, ribFar } from './beyond';
import { bedroll, bier, cairn, campfireOut, drift, frostRock, frozenFigure, lanternStaff, pine, processionFar, sled, stones, weaponRack, wyrmBones } from './field';
import { banner, brazier, sarcophagus, statueKing, steelCurb, steelGate, steelPillar, steelWall, tombCurb, tombPillar, tombWall } from './fortress';
import { cliffCurb, cliffWall, coffin, floeCurb, frostCrystal, glacierWall, iceBridge, iceWall, icicles, pillar, pillarCracked, serac } from './ice';
import { FK } from './palette';

const WARM = (intensity: number, radius: number, z: number, flicker = 0.22): StaticVisualDef['light'] => ({ color: 0xffbe78, intensity, radius, z, flicker });

/** Every piece this kit registered (tests, gallery). */
export const FK_PROP_IDS: string[] = [];
let registered = false;
/** Register the kit pieces (idempotent). */
export function registerFrostkroneProps(): void {
  if (registered) return;
  registered = true;
  const prop = (id: string, parts: StaticVisualDef['parts'], height: number, variants = 1, more: Partial<StaticVisualDef> = {}): void => {
    FK_PROP_IDS.push(id);
    registerPropVisual(id, { parts, variants, height, castShadow: false, ...more });
  };
  const solid = { castShadow: true };

  // ── the ids of the region ──────────────────────────────────────────────────────────────────────────────
  prop('fk_ice_pillar', pillar, 3.7, 4, solid);
  prop('fk_ice_pillar_cracked', pillarCracked(true), 3.5, 4, solid);
  prop('fk_frozen_figure', frozenFigure, 1.8, 6);
  prop('fk_snow_drift', drift, 0.35, 5);
  prop('fk_rock_frost', frostRock, 1.8, 5);
  prop('fk_pine_frozen', pine, 4.8, 4);
  prop('fk_brazier', brazier(1), 1.9, 1, { light: WARM(1.2, 7, 1.6) });
  prop('fk_steel_gate', steelGate, 4.9, 1);
  prop('fk_banner_hochfirn', banner, 3.4, 4);
  prop('fk_icicle_cluster', icicles, 4, 3, solid);
  prop('fk_bier_empty', bier, 0.9, 2);
  prop('fk_lantern_procession', lanternStaff(false), 1.85, 2);
  prop('fk_statue_king', statueKing, 4.1, 1);
  prop('fk_sarcophagus', sarcophagus, 1.25, 2);
  prop('fk_ice_wall', iceWall, 3, 3, solid);
  prop('fk_weapon_rack_frozen', weaponRack, 2.6, 2);
  prop('fk_wyrm_bones', wyrmBones, 2.8, 2);
  prop('fk_frost_crystal', frostCrystal, 1.25, 4, { ...solid, light: { color: FK.glow, intensity: 0.7, radius: 4.5, z: 0.8 } });
  prop('fk_sled_wreck', sled, 1.1, 2);
  prop('fk_ice_bridge', iceBridge, 0.2, 3);
  prop('fk_bedroll', bedroll, 0.3, 2);
  prop('fk_campfire_out', campfireOut, 0.3, 2);
  prop('fk_ice_coffin', coffin, 1.6, 1);

  // operated by the heroes: a lit bowl is shelter, Ylvara's song freezes it shut
  registerInteractableVisual('fk_brazier', {
    parts: (v) => brazier(v === 1 ? 1 : 0)(1),
    variants: 2,
    stateVariant: (flags) => (flags & EntFlag.Active ? 1 : 0),
    lightByVariant: [0, 1],
    castShadow: true,
    height: 1.9,
    glow: FK.hearth,
    light: WARM(1.5, 8, 1.7),
    shelter: { radius: 5, color: FK.hearth },
  });
  registerInteractableVisual('fk_lantern_procession', {
    parts: (v) => lanternStaff(v === 1)(1),
    variants: 2,
    stateVariant: (flags) => (flags & EntFlag.Active ? 1 : 0),
    lightByVariant: [0, 1],
    castShadow: true,
    height: 1.85,
    glow: FK.hearth,
    light: WARM(1.0, 5, 1.5, 0.12),
    shelter: { radius: 3, color: FK.hearth },
  });

  // ── the kit's own dressing ─────────────────────────────────────────────────────────────────────────────
  prop('fk_ice_pillar_empty', pillarCracked(false), 3.5, 4, solid);
  prop('fk_brazier_frozen', brazier(2), 1.6, 1);
  prop('fk_stones', stones, 0.3, 5);
  prop('fk_cairn', cairn, 1.2, 3);
  prop('fk_procession_far', processionFar, 1.7, 4);
  prop('fk_peak_far', peakFar, 5, 5);
  prop('fk_fortress_far', fortressFar, 7, 1);
  prop('fk_rib_far', ribFar, 4.6, 4);
  prop('fk_dome_rib', domeRib, 5.4, 4);
  prop('fk_serac', serac, 4, 5);
  prop('fk_crag', crag, 2.9, 5);
  prop('fk_cornice', cornice, 0.35, 6);
  prop('fk_ice_rim', iceRim, 0.4, 6);
  // walls: `_wall` = full height, `_curb` = towards the camera
  prop('fk_cliff_wall', cliffWall, 3.2, 6);
  prop('fk_cliff_curb', cliffCurb, 0.6, 5);
  prop('fk_glacier_wall', glacierWall, 3.4, 8);
  prop('fk_glacier_curb', floeCurb, 0.5, 5);
  prop('fk_steel_wall', steelWall, 3.3, 10);
  prop('fk_steel_curb', steelCurb, 0.5, 4);
  prop('fk_steel_pillar', steelPillar, 4.3, 2);
  prop('fk_tomb_wall', tombWall, 3.2, 8);
  prop('fk_tomb_curb', tombCurb, 0.45, 4);
  prop('fk_tomb_pillar', tombPillar, 5, 4);
}
