/**
 * Der Abgrund — props of the region kit (REGION_BRIEFS §6.6). PropDef.id = visual id.
 * radius 0 = decoration only; `tall` blocks projectiles and line of sight.
 * onDestroy effects of props with `explodes: true` hit every faction in range (players, enemies, summons).
 */
import type { PropDef } from '../../../types';

const REGION = 'abgrund' as const;

function prop(id: string, radius: number, extra: Partial<PropDef> = {}): PropDef {
  return { id, visual: id, radius, region: REGION, ...extra };
}

export const AB_PROPS: PropDef[] = [
  // ── crystal ──
  prop('ab_crystal_spire', 0.9, { tall: true }),
  prop('ab_crystal_cluster', 0.8, {
    // Shatters into splinters (circle r 2 m).
    destructible: {
      hp: 40,
      loot: 'loot_prop',
      explodes: true,
      onDestroy: [
        { op: 'damage', dtype: 'physical', pctTargetMaxHp: 0.1, target: 'aoeSelf', radius: 2, tags: ['aoe', 'explosive'], canCrit: false, vfx: 'shatter_arcane' },
        { op: 'status', status: 'bleed', stacks: 1, target: 'aoeSelf', radius: 2, duration: 4 },
      ],
    },
  }),
  prop('ab_mirror_slab', 1.1, { tall: true }),
  prop('ab_mirror_broken', 0.9),
  // ── chains ──
  prop('ab_chain_link_giant', 1.6, { tall: true }),
  prop('ab_chain_bridge', 0),
  prop('ab_anchor_ring', 1.3),
  // ── palace ruins ──
  prop('ab_ruin_arch_floating', 1.2, { tall: true }),
  prop('ab_ruin_wall_tilted', 1.4, { tall: true }),
  prop('ab_statue_inverted', 0.8, { tall: true }),
  prop('ab_stair_fragment', 1),
  prop('ab_floating_rock', 0.9),
  prop('ab_pulpit_rail', 0.6),
  // ── light & markers ──
  prop('ab_void_lantern', 0.4),
  prop('ab_echo_bell', 0.7),
  // ── decoration ──
  prop('ab_rift_tear', 0),
  prop('ab_bundring_pile', 0),
  prop('ab_debris_drift', 0),
  // ── destructibles with an effect ──
  prop('ab_song_pipes', 1, {
    tall: true,
    // Bursts into a sound shock: silences everyone within 3 m for 2 s.
    destructible: {
      hp: 60,
      loot: 'loot_prop',
      explodes: true,
      onDestroy: [
        { op: 'status', status: 'silence', duration: 2, target: 'aoeSelf', radius: 3 },
        { op: 'vfx', fx: 'nova_arcane', at: 'self', scale: 1.5 },
      ],
    },
  }),
  prop('ab_gravity_pylon', 0.6, {
    // Destroyed: no gravity shift in this room for 10 s (a running shift ends at once).
    destructible: {
      hp: 50,
      onDestroy: [
        { op: 'script', id: 'ab_pylon_suppress', args: { duration: 10 } },
        { op: 'vfx', fx: 'shatter_arcane', at: 'self', scale: 1.2 },
      ],
    },
  }),
];

/**
 * Behaviour traits of props that PropDef cannot express yet (proposed additive contract field `PropDef.tags`).
 * Until the contract has it, the wiring engineers read this table (docs → Engine-Anforderungen (d), "Props").
 */
export const AB_PROP_TRAITS: Record<string, readonly string[]> = {
  ab_mirror_slab: ['reflect_projectiles', 'resonance_cover'],
  ab_chain_bridge: ['walkable_deco'],
  ab_echo_bell: ['marks_echo_zone'],
  ab_gravity_pylon: ['gravity_anchor'],
  ab_void_lantern: ['light_source'],
  ab_rift_tear: ['light_source'],
  ab_crystal_spire: ['light_source_faint'],
};
