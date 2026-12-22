/**
 * Registration of every piece of the abyss. Ids of docs/regions/abgrund.md (A-14 … A-33) first, then the kit's own
 * dressing that only stage.ts, arena.ts and look.ts place. Shadows of static pieces are baked into the light cookie;
 * only things that can be destroyed render into the shadow map.
 */
import { registerPropVisual } from '../../props';
import type { StaticVisualDef } from '../../props';
import { chainFar, domeFar, isleFar, towerFar } from './beyond';
import { cluster, crystalCurb, crystalRim, mirrorBroken, mirrorSlab, rail, riftTear, songPipes, spire } from './crystals';
import { crystalWall, mirrorCurb, mirrorPillar, mirrorWall, starCrack } from './halls';
import { anchorRing, chainBridge, chainCurb, echoBell, gravityPylon, linkGiant, ringPile, voidLantern } from './iron';
import { AB } from './palette';
import { archFloating, debrisDrift, floatingRock, stairFragment, statueInverted, stoneCurb, wallTilted } from './ruins';

/** Every piece this kit registered (tests, gallery). */
export const AB_PROP_IDS: string[] = [];
let registered = false;
/** Register the kit pieces (idempotent). */
export function registerAbgrundProps(): void {
  if (registered) return;
  registered = true;
  const prop = (id: string, parts: StaticVisualDef['parts'], height: number, variants = 1, more: Partial<StaticVisualDef> = {}): void => {
    AB_PROP_IDS.push(id);
    registerPropVisual(id, { parts, variants, height, castShadow: false, ...more });
  };
  const solid = { castShadow: true };

  // ── the ids of the region ──────────────────────────────────────────────────────────────────────────────
  prop('ab_crystal_spire', spire, 5, 5);
  prop('ab_crystal_cluster', cluster, 1.4, 4, { ...solid, light: { color: AB.magenta, intensity: 0.4, radius: 3.6, z: 0.7, flicker: 0.12 } });
  prop('ab_chain_link_giant', linkGiant, 5.2, 3);
  prop('ab_chain_bridge', chainBridge, 0.2, 3);
  prop('ab_ruin_arch_floating', archFloating, 5.4, 2);
  prop('ab_ruin_wall_tilted', wallTilted, 4, 4);
  prop('ab_mirror_slab', mirrorSlab, 3, 4, solid);
  prop('ab_mirror_broken', mirrorBroken, 1.1, 3);
  prop('ab_rift_tear', riftTear, 2.1, 3, { light: { color: AB.magenta, intensity: 0.85, radius: 5.5, z: 1.2, flicker: 0.2 } });
  prop('ab_void_lantern', voidLantern, 2.2, 2, { light: { color: 0xb8a6d6, intensity: 0.6, radius: 5, z: 1.4, flicker: 0.25 } });
  prop('ab_anchor_ring', anchorRing, 0.8, 3);
  prop('ab_floating_rock', floatingRock, 2.1, 3);
  prop('ab_pulpit_rail', rail, 1, 4);
  prop('ab_song_pipes', songPipes, 4, 3, { ...solid, light: { color: AB.gold, intensity: 0.6, radius: 4.5, z: 3, flicker: 0.15 } });
  prop('ab_statue_inverted', statueInverted, 4.2, 2);
  prop('ab_stair_fragment', stairFragment, 1.5, 3);
  prop('ab_bundring_pile', ringPile, 0.3, 2);
  prop('ab_gravity_pylon', gravityPylon, 2.3, 1, { ...solid, light: { color: AB.magenta, intensity: 0.38, radius: 3.5, z: 1.3, flicker: 0.1 } });
  prop('ab_echo_bell', echoBell, 2.5, 1);
  prop('ab_debris_drift', debrisDrift, 2.9, 3);

  // stands in for everything the drifters draw (keeps the contact shadow)
  registerPropVisual('ab_nothing', { parts: [], hidden: true });

  // ── the kit's own dressing ─────────────────────────────────────────────────────────────────────────────
  prop('ab_crystal_rim', crystalRim, 0.7, 6);
  prop('ab_crystal_curb', crystalCurb, 0.6, 4);
  prop('ab_chain_curb', chainCurb, 0.4, 3);
  prop('ab_stone_curb', stoneCurb, 0.6, 3);
  prop('ab_isle_far', isleFar, 7, 4);
  prop('ab_tower_far', towerFar, 8, 2);
  prop('ab_dome_far', domeFar, 6, 1);
  prop('ab_chain_far', chainFar, 9, 1);
  prop('ab_mirror_wall', mirrorWall, 4, 8);
  prop('ab_mirror_pillar', mirrorPillar, 5, 3);
  prop('ab_mirror_curb', mirrorCurb, 0.9, 4);
  prop('ab_crystal_wall', crystalWall, 3.6, 6);
  prop('ab_star_crack', starCrack, 3.4, 4);
}
