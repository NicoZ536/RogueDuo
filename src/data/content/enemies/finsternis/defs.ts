/**
 * Finsternis (fi) — projectiles and zones referenced by the region's enemy and boss attacks.
 * Visual ids follow the grammar in src/render/api.ts (`<archetype>_<element>`); custom looks are listed in
 * docs/regions/finsternis.md ("Art-Anforderungen").
 *
 * Zone tags with engine meaning (see docs/regions/finsternis.md, "Engine-Anforderungen"):
 *  - 'corruption'  behaves like hz_corruption_pool (shrinks in lantern light, grows when an enemy dies inside)
 *  - 'obstacle'    blocks movement of players and enemies while it exists (projectiles pass unless 'blocks_projectiles')
 *  - 'quicksand'   pulls everything inside towards the centre like Tile.Sand
 *  - 'coop_soak'   geometry marker for soak mechanics (no tick effects of its own)
 */
import type { ProjectileDef, ZoneDef } from '../../../types';

export const FI_PROJECTILES: ProjectileDef[] = [
  // regular enemies
  { id: 'fi_knochenpfeil', speed: 17, radius: 0.22, lifetime: 1.3, pierce: 0, visual: 'arrow_physical', tags: ['ranged', 'projectile', 'bone'] },
  { id: 'fi_fingerknochen', speed: 9, radius: 0.35, lifetime: 1.4, pierce: 0, lobbed: true, explodeRadius: 1.8, hitsWalls: false, visual: 'lob_physical', tags: ['ranged', 'projectile', 'aoe', 'bone'] },
  { id: 'fi_knochensplitter', speed: 11, radius: 0.2, lifetime: 1.6, pierce: 0, visual: 'shard_physical', tags: ['ranged', 'projectile', 'bone'] },
  { id: 'fi_schattenlanze', speed: 13, radius: 0.28, lifetime: 1.5, pierce: 0, visual: 'spear_shadow', tags: ['ranged', 'projectile', 'spell'] },
  { id: 'fi_hakenklinge', speed: 16, radius: 0.3, lifetime: 0.7, pierce: 0, returns: true, visual: 'blade_shadow', tags: ['ranged', 'projectile', 'hook'] },
  { id: 'fi_schaedelwurf', speed: 8, radius: 0.6, lifetime: 1.6, pierce: 0, lobbed: true, explodeRadius: 2.8, hitsWalls: false, visual: 'skull_physical', tags: ['ranged', 'projectile', 'aoe', 'bone'] },
  // seal wardens
  { id: 'fi_urteilsfeder', speed: 13, radius: 0.25, lifetime: 1.8, pierce: 0, visual: 'blade_soul', tags: ['ranged', 'projectile', 'spell'] },
  { id: 'fi_aktenblatt', speed: 8, radius: 0.3, lifetime: 3.2, pierce: 0, visual: 'shard_soul', tags: ['ranged', 'projectile', 'spell'] },
  { id: 'fi_knochenregen', speed: 8, radius: 0.5, lifetime: 1.7, pierce: 0, lobbed: true, explodeRadius: 2.4, hitsWalls: false, visual: 'lob_physical', tags: ['ranged', 'projectile', 'aoe', 'bone'] },
  // boss_nharos
  { id: 'fi_stimmenfunke', speed: 6.5, radius: 0.35, lifetime: 4.2, pierce: 0, hitsWalls: false, visual: 'orb_soul', tags: ['ranged', 'projectile', 'spell'] },
];

export const FI_ZONES: ZoneDef[] = [
  {
    id: 'fi_verderbnis',
    name: 'Verderbnis',
    shape: 'circle',
    radius: 2.2,
    duration: 12,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.15, dtype: 'shadow', target: 'target', tags: ['dot', 'corruption'], canCrit: false },
      { op: 'status', status: 'soulrot', stacks: 1, duration: 4, target: 'target', chance: 0.5 },
    ],
    tags: ['corruption', 'shadow_pool'],
    visual: 'pool_void',
  },
  {
    id: 'fi_verderbnis_gross',
    name: 'Verderbnisbecken',
    shape: 'circle',
    radius: 3.2,
    duration: 16,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.18, dtype: 'shadow', target: 'target', tags: ['dot', 'corruption'], canCrit: false },
      { op: 'status', status: 'soulrot', stacks: 1, duration: 4, target: 'target', chance: 0.6 },
    ],
    tags: ['corruption', 'shadow_pool'],
    visual: 'pool_void',
  },
  {
    id: 'fi_verderbnis_rest',
    name: 'Verderbnisrest',
    shape: 'circle',
    radius: 2,
    duration: 8,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.12, dtype: 'shadow', target: 'target', tags: ['dot', 'corruption'], canCrit: false },
      { op: 'status', status: 'soulrot', stacks: 1, duration: 3, target: 'target', chance: 0.5 },
    ],
    tags: ['corruption', 'shadow_pool'],
    visual: 'pool_void',
  },
  {
    // Verdict circle of the Seelenrichter ("Fürsprache"); pure geometry for the fi_fuersprache mechanic.
    id: 'fi_richtkreis',
    name: 'Richtkreis',
    shape: 'circle',
    radius: 3,
    duration: 8,
    tickInterval: 1,
    tags: ['coop_soak', 'verdict'],
    visual: 'rune_soul',
  },
  {
    // A chain that stays on the floor after `kettenpeitsche`: obstacle for players and enemies.
    id: 'fi_kette',
    name: 'Liegende Kette',
    shape: 'rect',
    radius: 22,
    width: 0.9,
    duration: 4,
    tickInterval: 1,
    tags: ['obstacle', 'chain'],
    visual: 'wall_physical',
  },
  {
    // Wall of darkness that splits arena_nharos in phase IV (`falsches_echo`).
    id: 'fi_finsterniswand',
    name: 'Wand aus Finsternis',
    shape: 'rect',
    radius: 22,
    width: 1,
    duration: 15,
    tickInterval: 1,
    tags: ['obstacle', 'blocks_projectiles', 'darkness_wall'],
    visual: 'wall_shadow',
  },
  {
    // siegelecho_malgrath
    id: 'fi_echo_feuersaeule',
    name: 'Feuersäule',
    shape: 'circle',
    radius: 1.8,
    duration: 3,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.35, dtype: 'fire', target: 'target', tags: ['dot'], canCrit: false },
      { op: 'status', status: 'burn', stacks: 1, duration: 3, target: 'target' },
    ],
    tags: ['fire_field'],
    visual: 'field_fire',
  },
  {
    // siegelecho_merek
    id: 'fi_echo_treibsand',
    name: 'Treibsand',
    shape: 'circle',
    radius: 4,
    duration: 8,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'status', status: 'sanded', stacks: 1, duration: 2, target: 'target' },
      { op: 'status', status: 'slow', duration: 1, target: 'target' },
    ],
    tags: ['quicksand'],
    visual: 'pool_sand',
  },
];
