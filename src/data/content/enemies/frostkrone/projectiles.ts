/**
 * Frostkrone — ProjectileDefs referenced by the region's enemy attacks (and one boon).
 * Visual ids follow the renderer grammar `<archetype>_<element>[_<variant>]`.
 *
 * Fairness note: the fastest hostile projectile (fk_proj_eislanze, 22 m/s) is only fired after a ≥ 0.9 s
 * line telegraph; ordinary bolts stay at ≤ 17 m/s so that a 6 m/s player can side-step them at mid range.
 */
import type { ProjectileDef } from '../../../types';

export const FK_PROJECTILES: ProjectileDef[] = [
  // Zapfenschütze: heavy crossbow icicle. Breaks on walls and tall props (default hitsWalls).
  { id: 'fk_proj_zapfen', speed: 17, radius: 0.22, lifetime: 0.9, pierce: 0, visual: 'shard_frost', tags: ['ranged', 'projectile', 'frost'] },
  // Zapfenschütze (Albtraum+): lobbed icicle, only hits at the landing point.
  { id: 'fk_proj_zapfen_lob', speed: 10, radius: 0.4, lifetime: 1.2, pierce: 0, lobbed: true, explodeRadius: 2, visual: 'lob_frost', tags: ['ranged', 'projectile', 'aoe', 'frost'] },
  // Schneeweberin: slow, weakly homing thread of snow — can be out-run or broken on a pillar.
  { id: 'fk_proj_schneefaden', speed: 7.5, radius: 0.35, lifetime: 2.2, pierce: 0, homing: 1.2, visual: 'orb_frost', tags: ['ranged', 'projectile', 'spell', 'frost'] },
  // Frostwyrm (emerge burst, crest spiral): small radial shards.
  { id: 'fk_proj_eissplitter', speed: 12, radius: 0.25, lifetime: 1.4, pierce: 0, visual: 'shard_frost_small', tags: ['ranged', 'projectile', 'frost'] },
  // Ylvara: the ice lance pierces players and summons but shatters on walls, pillars and other tall props.
  { id: 'fk_proj_eislanze', speed: 22, radius: 0.45, lifetime: 1.8, pierce: -1, visual: 'spear_frost', tags: ['ranged', 'projectile', 'spell', 'frost'] },
  // Ylvara: fan / storm / crown splinters.
  { id: 'fk_proj_kronensplitter', speed: 10, radius: 0.3, lifetime: 3.2, pierce: 0, visual: 'shard_frost', tags: ['ranged', 'projectile', 'spell', 'frost'] },
  // Falling icicle of mortar-style attacks (visual carrier for the drop; damage is the ground circle).
  { id: 'fk_proj_fallzapfen', speed: 14, radius: 0.5, lifetime: 1.1, pierce: 0, lobbed: true, explodeRadius: 2.2, visual: 'lob_frost_big', tags: ['ranged', 'projectile', 'aoe', 'frost'] },
  // Player side — boon_fk_splitterhagel.
  {
    id: 'fk_proj_segenssplitter',
    speed: 18,
    radius: 0.25,
    lifetime: 0.7,
    pierce: 1,
    visual: 'shard_frost',
    tags: ['ranged', 'projectile', 'frost'],
    onHit: [{ op: 'status', status: 'chill', target: 'target', chance: 0.5 }],
  },
];
