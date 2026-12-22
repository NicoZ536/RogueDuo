/**
 * Aschelande — props of the region kit (REGION_BRIEFS §2.6). PropDef.id = visual id.
 * radius 0 = decoration only; `tall` blocks projectiles and line of sight.
 */
import type { InteractableDef, PropDef } from '../../../types';

const REGION = 'aschelande' as const;

function prop(id: string, radius: number, extra: Partial<PropDef> = {}): PropDef {
  return { id, visual: id, radius, region: REGION, ...extra };
}

export const AL_PROPS: PropDef[] = [
  // ── rock & ash ──
  prop('al_obsidian_spire', 0.9, { tall: true }),
  prop('al_basalt_column', 0.8, { tall: true }),
  prop('al_basalt_column_broken', 0.8),
  prop('al_ash_dune', 0),
  prop('al_lava_crust', 0),
  prop('al_charred_tree', 0.5, { tall: true }),
  // ── the field of the ten thousand ──
  prop('al_sword_hilt', 0),
  prop('al_sword_row', 0.9),
  prop('al_tally_stone', 0.5),
  prop('al_hollow_rank', 1.5),
  prop('al_war_banner', 0),
  prop('al_siege_wreck', 2, { tall: true }),
  // ── forges ──
  prop('al_anvil', 0.6),
  prop('al_forge_furnace', 1.6, { tall: true }),
  prop('al_chain_mold', 4, { tall: true }),
  prop('al_chain_link', 1.2),
  prop('al_ember_brazier', 0.6),
  prop('al_pyre', 1.4),
  // ── destructibles ──
  prop('al_slag_heap', 1, {
    // Aschlinge can be woken from it (pattern al_asche_wecken); smashing it removes the source.
    destructible: { hp: 60, loot: 'loot_prop', onDestroy: [{ op: 'vfx', fx: 'al_death_ash', at: 'self', scale: 1.4 }] },
  }),
  prop('al_powder_keg', 0.5, {
    destructible: {
      hp: 12,
      explodes: true,
      onDestroy: [
        { op: 'damage', dtype: 'fire', pctTargetMaxHp: 0.3, target: 'aoeSelf', radius: 3, tags: ['aoe', 'fire', 'explosive'], canCrit: false, vfx: 'explosion_fire_big' },
        { op: 'status', status: 'burn', target: 'aoeSelf', radius: 3, duration: 3 },
        { op: 'knockback', force: 4, target: 'aoeSelf', radius: 3 },
        { op: 'zone', zone: 'al_fassbrand', at: 'self', duration: 5, radius: 2.5 },
      ],
    },
  }),
  prop('al_cooling_trough', 1, {
    destructible: {
      hp: 40,
      onDestroy: [
        { op: 'zone', zone: 'al_loeschwasser', at: 'self', duration: 10, radius: 3.5 },
        { op: 'vfx', fx: 'burst_water', at: 'self', scale: 1.5 },
      ],
    },
  }),
];

/** Interactables of the boss yard (arena_malgrath). */
export const AL_INTERACTABLES: InteractableDef[] = [
  { id: 'al_winde', kind: 'lever', name: 'Kettenwinde', prompt: 'Kette ziehen', visual: 'lever', radius: 0.4, range: 1.6, holdTime: 1 },
  { id: 'al_glutbecken', kind: 'rune', name: 'Erloschenes Glutbecken', prompt: 'Entzünden', visual: 'al_ember_brazier', radius: 0.6, range: 1.6, holdTime: 2 },
];
