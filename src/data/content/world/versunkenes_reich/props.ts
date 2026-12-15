/**
 * Das versunkene Königreich (vr) — props of the region asset kit (docs/REGION_BRIEFS.md §3.6).
 * PropDef.id = visual. radius 0 = decoration only; `tall` blocks projectiles and line of sight.
 *
 * Destructibles: vr_coral_cluster, vr_amphora (loot), vr_treasure_coffer (loot), vr_sunglass_capacitor
 * (explodes: lightning r 3 m, electrifies adjacent water for 4 s). Prop-owned effects hit players and enemies alike.
 */
import type { PropDef } from '../../../types';

const R = 'versunkenes_reich' as const;

export const VR_PROPS: PropDef[] = [
  // ── statues, columns (line-of-sight blockers) ──────────────────────────────
  { id: 'vr_bronze_statue', visual: 'vr_bronze_statue', radius: 0.8, tall: true, region: R },
  { id: 'vr_statue_coral', visual: 'vr_statue_coral', radius: 0.9, tall: true, region: R },
  { id: 'vr_column_verdigris', visual: 'vr_column_verdigris', radius: 0.7, tall: true, region: R },
  { id: 'vr_column_broken', visual: 'vr_column_broken', radius: 0.7, region: R },
  { id: 'vr_bell', visual: 'vr_bell', radius: 0.9, tall: true, region: R },
  // ── machinery and light ────────────────────────────────────────────────────
  { id: 'vr_sunglass_lamp', visual: 'vr_sunglass_lamp', radius: 0.35, region: R },
  { id: 'vr_sluice_wheel', visual: 'vr_sluice_wheel', radius: 1, region: R },
  { id: 'vr_pipe_conduit', visual: 'vr_pipe_conduit', radius: 0.6, region: R },
  {
    id: 'vr_sunglass_capacitor',
    visual: 'vr_sunglass_capacitor',
    radius: 0.6,
    region: R,
    destructible: {
      hp: 30,
      explodes: true,
      onDestroy: [
        { op: 'damage', pctTargetMaxHp: 0.12, dtype: 'lightning', target: 'aoeSelf', radius: 3, tags: ['aoe', 'lightning', 'explosive'], canCrit: false, vfx: 'explosion_lightning' },
        { op: 'status', status: 'shock', duration: 3, target: 'aoeSelf', radius: 3 },
        { op: 'zone', zone: 'vr_charged_water', at: 'self', duration: 4, radius: 3.5, coeff: 0.6, dtype: 'lightning' },
      ],
    },
  },
  // ── street and court furniture ─────────────────────────────────────────────
  { id: 'vr_boat_wreck', visual: 'vr_boat_wreck', radius: 1.4, region: R },
  { id: 'vr_fountain_dry', visual: 'vr_fountain_dry', radius: 1.5, region: R },
  { id: 'vr_bench_court', visual: 'vr_bench_court', radius: 0.8, region: R },
  { id: 'vr_bridge_rail', visual: 'vr_bridge_rail', radius: 0.5, region: R },
  { id: 'vr_hollow_courtier', visual: 'vr_hollow_courtier', radius: 0.45, region: R },
  { id: 'vr_chandelier_fallen', visual: 'vr_chandelier_fallen', radius: 1.2, region: R },
  // ── destructibles ──────────────────────────────────────────────────────────
  {
    id: 'vr_coral_cluster',
    visual: 'vr_coral_cluster',
    radius: 0.7,
    region: R,
    destructible: { hp: 60, onDestroy: [{ op: 'vfx', fx: 'shatter_nature_coral', at: 'self' }] },
  },
  { id: 'vr_amphora', visual: 'vr_amphora', radius: 0.4, region: R, destructible: { hp: 10, loot: 'loot_prop' } },
  { id: 'vr_treasure_coffer', visual: 'vr_treasure_coffer', radius: 0.6, region: R, destructible: { hp: 80, loot: 'loot_chest' } },
  // ── decoration (no collision) ──────────────────────────────────────────────
  { id: 'vr_kelp', visual: 'vr_kelp', radius: 0, region: R },
  { id: 'vr_banner_elar', visual: 'vr_banner_elar', radius: 0, region: R },
  { id: 'vr_shell_heap', visual: 'vr_shell_heap', radius: 0, region: R },
];
