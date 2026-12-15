/**
 * Die vergessene Wüste (vw) — projectiles used by the region's enemy attacks.
 * Damage, damage type and status come from the EnemyAttackDef that fires the projectile; `onHit` only carries
 * secondary effects. Visual ids follow the grammar in src/render/api.ts.
 */
import type { ProjectileDef } from '../../../types';

export const VW_PROJECTILES: ProjectileDef[] = [
  {
    // Glasschütze: Scherbenfächer.
    id: 'vw_proj_glass_shard',
    speed: 14,
    radius: 0.25,
    lifetime: 0.9,
    pierce: 0,
    visual: 'shard_physical_glass',
    tags: ['glass'],
  },
  {
    // Urnenhüterin: Urnenwurf — lobbed urn, breaks on landing (the mortar pattern spawns the beetles).
    id: 'vw_proj_urn',
    speed: 9,
    radius: 0.4,
    lifetime: 1.6,
    pierce: 0,
    lobbed: true,
    explodeRadius: 1.8,
    hitsWalls: false,
    visual: 'lob_sand_urn',
    tags: ['urn'],
  },
  {
    // Namenloser: Leere Seite — a blank page that cuts.
    id: 'vw_proj_blank_page',
    speed: 11,
    radius: 0.3,
    lifetime: 1.4,
    pierce: 0,
    visual: 'blade_arcane_page',
    tags: ['page'],
  },
  {
    // Grabwächter: bolts of the visible trap lanes (vw_trap_lanes).
    id: 'vw_proj_trap_bolt',
    speed: 20,
    radius: 0.3,
    lifetime: 1.4,
    pierce: -1,
    visual: 'arrow_physical_brass',
    tags: ['trap'],
  },
  {
    // Skarabäenmutter (NG+): Papiersturm ring.
    id: 'vw_proj_page_blade',
    speed: 8,
    radius: 0.35,
    lifetime: 3.2,
    pierce: -1,
    visual: 'blade_physical_page',
    tags: ['page'],
  },
  {
    // Sandverschlinger: Glasregen — molten glass, leaves a shard field (zone on the attack).
    id: 'vw_proj_glass_rain',
    speed: 10,
    radius: 0.5,
    lifetime: 1.4,
    pierce: 0,
    lobbed: true,
    explodeRadius: 2.2,
    hitsWalls: false,
    visual: 'lob_fire_glass',
    tags: ['glass'],
  },
  {
    // Sandverschlinger (Verdammnis): Scherbenspirale.
    id: 'vw_proj_shard_spiral',
    speed: 7.5,
    radius: 0.4,
    lifetime: 3.4,
    pierce: -1,
    visual: 'shard_physical_glass_big',
    tags: ['glass'],
  },
  {
    // Sandverschlinger phase II: Tafelwurf — thrown gold tablets.
    id: 'vw_proj_gold_tablet',
    speed: 13,
    radius: 0.45,
    lifetime: 1.8,
    pierce: 0,
    explodeRadius: 1.2,
    visual: 'blade_physical_gold',
    tags: ['tablet'],
  },
];
