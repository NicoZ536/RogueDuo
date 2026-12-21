/** Flüsterwald — props of the region kit (ids fixed in docs/CONTENT_IDS.md; PropDef.id = visual). */
import type { PropDef } from '../../../types';

const REGION = 'fluesterwald' as const;

function prop(id: string, radius: number, extra: Partial<PropDef> = {}): PropDef {
  return { id, visual: id, radius, region: REGION, ...extra };
}

export const FW_PROPS: PropDef[] = [
  prop('fw_tree_giant', 1.3, { tall: true }),
  prop('fw_tree', 0.6, { tall: true }),
  prop('fw_tree_dead', 0.5, { tall: true }),
  prop('fw_stump', 0.5),
  prop('fw_rock', 0.8),
  prop('fw_rock_mossy', 0.8),
  prop('fw_ruin_pillar', 0.6, { tall: true }),
  prop('fw_ruin_pillar_broken', 0.6),
  prop('fw_ruin_wall', 1, { tall: true }),
  prop('fw_ruin_arch', 0),
  prop('fw_statue', 0.7, { tall: true }),
  prop('fw_glowshroom', 0),
  prop('fw_glowflower', 0),
  prop('fw_fern', 0),
  prop('fw_bush', 0),
  prop('fw_roots', 0),
  prop('fw_log', 0.7),
  prop('fw_lantern', 0.25),
  // Thorn thicket: blocks the way until somebody hacks it down.
  prop('fw_bramble', 0.6, { destructible: { hp: 14, onDestroy: [{ op: 'vfx', fx: 'burst_nature', at: 'self', scale: 0.8 }] } }),
  prop('fw_sporepod', 0.45, {
    // Bursts when struck: a poison blast that hurts everyone nearby (players and enemies alike).
    destructible: {
      hp: 8,
      explodes: true,
      onDestroy: [
        { op: 'damage', dtype: 'poison', coeff: 1.4, target: 'aoeSelf', radius: 2.6, tags: ['aoe', 'poison', 'explosive'], canCrit: false, vfx: 'explosion_poison' },
        { op: 'status', status: 'poison', stacks: 2, duration: 4, target: 'aoeSelf', radius: 2.6 },
      ],
    },
  }),
];
