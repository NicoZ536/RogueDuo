/**
 * Registration of every Aschelande piece. Ids of docs/regions/aschelande.md first, then the kit's own dressing
 * (walls, gates, backdrop) that only stage.ts and look.ts place. Shadows of static pieces are baked into the light
 * cookie; only things that can be destroyed or operated render into the shadow map.
 */
import { EntFlag } from '../../../../sim/api';
import { registerInteractableVisual, registerPropVisual } from '../../props';
import type { StaticVisualDef } from '../../props';
import { gravesFar, hollowFar, hollowRank, powderKeg, siegeWreck, swordHilt, swordRow, tallyStone, warBanner } from './field';
import { anvil, brazier, chainLink, chainMold, chainPile, coolingTrough, crane, furnace, furnaceFar, hallBlock, hallCurb, hallPillar, hallWall, linkBuried, pitBed, pitRim, pyre, rails, tub } from './forge';
import { bell, fortBlock, fresco, gateHouse, lectern, parapet, rampart, winch, winchChain } from './fortress';
import { AK } from './palette';
import { ashGrass, basaltBlock, basaltBroken, basaltColumn, basaltCurb, basaltWall, charredTree, cliff, dune, emberNest, lavaCrust, slagHeap, soot, spire, stones, vent } from './rocks';

const FIRE = (intensity: number, radius: number, z: number, flicker = 0.25): StaticVisualDef['light'] => ({ color: 0xffa26a, intensity: intensity * 0.85, radius, z, flicker });

/** Every piece this kit registered (tests, gallery). */
export const AL_PROP_IDS: string[] = [];
let registered = false;
/** Register the kit pieces (idempotent). */
export function registerAschelandeProps(): void {
  if (registered) return;
  registered = true;
  const prop = (id: string, parts: StaticVisualDef['parts'], height: number, variants = 1, more: Partial<StaticVisualDef> = {}): void => {
    AL_PROP_IDS.push(id);
    registerPropVisual(id, { parts, variants, height, castShadow: false, ...more });
  };
  const solid = { castShadow: true };

  // ── the ids of the region ──────────────────────────────────────────────────────────────────────────────
  prop('al_obsidian_spire', spire, 5, 4);
  prop('al_basalt_column', basaltColumn, 3.5, 4);
  prop('al_basalt_column_broken', basaltBroken, 1.2, 4);
  prop('al_ash_dune', dune, 0.3, 4);
  prop('al_sword_hilt', swordHilt, 0.7, 6);
  prop('al_sword_row', swordRow, 1.2, 4);
  prop('al_anvil', anvil, 1, 2);
  prop('al_forge_furnace', furnace, 3.8, 2, { light: FIRE(1.5, 9, 1.2) });
  prop('al_chain_mold', chainMold, 4, 1);
  prop('al_chain_link', chainLink, 0.9, 2);
  prop('al_slag_heap', slagHeap, 1.2, 3, solid);
  prop('al_ember_brazier', brazier(true), 1.9, 1, { light: FIRE(1.1, 7, 1.7) });
  prop('al_war_banner', warBanner, 3.3, 4);
  prop('al_siege_wreck', siegeWreck, 3, 2);
  prop('al_powder_keg', powderKeg, 0.95, 3, solid);
  prop('al_charred_tree', charredTree, 4.2, 4);
  prop('al_pyre', pyre, 1.8, 2, { light: FIRE(1.6, 11, 1.6, 0.35) });
  prop('al_cooling_trough', coolingTrough, 0.9, 2, solid);
  prop('al_tally_stone', tallyStone, 2, 4);
  prop('al_hollow_rank', hollowRank, 1.85, 3);
  prop('al_lava_crust', lavaCrust, 0.15, 4);

  // operated by the heroes: the basin wakes, everything else keeps the shared visuals
  registerInteractableVisual('al_ember_brazier', {
    parts: (v) => brazier(v === 1),
    variants: 2,
    stateVariant: (flags) => (flags & EntFlag.Active ? 1 : 0),
    lightByVariant: [0, 1],
    castShadow: true,
    height: 1.9,
    glow: AK.ember,
    light: FIRE(1.3, 8, 1.8),
  });

  // ── the kit's own dressing ─────────────────────────────────────────────────────────────────────────────
  prop('al_soot_drift', soot, 0.2, 4);
  prop('al_pit_rim', pitRim, 0.15, 5);
  prop('al_pit_bed', pitBed, 0.1, 5);
  prop('al_vent', vent, 0.2, 3);
  prop('al_ember_nest', emberNest, 0.5, 4);
  prop('al_link_buried', linkBuried, 1.7, 2);
  prop('al_ash_grass', ashGrass, 0.35, 5);
  prop('al_stones', stones, 0.25, 5);
  prop('al_cliff', cliff, 1, 5);
  prop('al_graves_far', gravesFar, 0.8, 5);
  prop('al_hollow_far', hollowFar, 1.8, 5);
  prop('al_furnace_far', furnaceFar, 4, 4);
  prop('al_rails', rails, 0.15, 5);
  prop('al_tub', tub, 1.2, 2);
  prop('al_chain_pile', chainPile, 0.6, 3);
  prop('al_crane', crane, 5.5, 1);
  prop('al_lectern', lectern, 1.5, 1);
  prop('al_winch_drum', winch, 1.5, 2);
  prop('al_winch_chain', winchChain, 5, 1);
  prop('al_bell', bell, 2, 1);
  prop('al_gate_house', gateHouse, 4.4, 2);
  // walls: `_wall` = full height, `_curb` = towards the camera
  prop('al_basalt_wall', basaltWall, 3.2, 6);
  prop('al_basalt_curb', basaltCurb, 0.5, 5);
  prop('al_hall_wall', hallWall, 3.2, 8);
  prop('al_hall_curb', hallCurb, 0.45, 4);
  prop('al_basalt_block', basaltBlock, 1, 6);
  prop('al_hall_block', hallBlock, 0.9, 6);
  prop('al_fort_block', fortBlock, 0.9, 6);
  prop('al_hall_pillar', hallPillar, 4, 4);
  prop('al_fort_wall', rampart, 3.4, 8);
  prop('al_fort_curb', parapet, 0.45, 6);
  prop('al_fresco_wall', fresco, 3.4, 3);
}
