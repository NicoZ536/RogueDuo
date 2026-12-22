/**
 * Finsternis (fi) — props (docs/REGION_BRIEFS.md §7.6). PropDef.id = visual id of the region's asset kit.
 * radius 0 = decoration without collision; `tall` = blocks projectiles and line of sight.
 * Special roles (engine): fi_lantern_post (safe light, extinguishable, relightable), fi_bone_pile (summon source),
 * fi_hollow_citizen (member of hz_hollow_queue), fi_chain_anchor (Nharos phase III) — see docs/regions/finsternis.md.
 */
import type { InteractableDef, PropDef } from '../../../types';

export const FI_PROPS: PropDef[] = [
  {
    id: 'fi_bone_pile',
    visual: 'fi_bone_pile',
    radius: 1.1,
    destructible: { hp: 90, loot: 'loot_prop', onDestroy: [{ op: 'vfx', fx: 'burst_physical', at: 'self' }] },
    region: 'finsternis',
  },
  { id: 'fi_bone_arch', visual: 'fi_bone_arch', radius: 1.3, tall: true, region: 'finsternis' },
  { id: 'fi_lantern_post', visual: 'fi_lantern_post', radius: 0.4, region: 'finsternis' },
  {
    id: 'fi_market_stall',
    visual: 'fi_market_stall',
    radius: 1.4,
    destructible: { hp: 60, loot: 'loot_prop', onDestroy: [{ op: 'vfx', fx: 'burst_physical', at: 'self' }] },
    region: 'finsternis',
  },
  { id: 'fi_statue_sun', visual: 'fi_statue_sun', radius: 1.2, tall: true, region: 'finsternis' },
  { id: 'fi_statue_headless', visual: 'fi_statue_headless', radius: 0.9, tall: true, region: 'finsternis' },
  { id: 'fi_fountain_black', visual: 'fi_fountain_black', radius: 2.2, region: 'finsternis' },
  { id: 'fi_house_front', visual: 'fi_house_front', radius: 3, tall: true, region: 'finsternis' },
  {
    id: 'fi_cart',
    visual: 'fi_cart',
    radius: 1.2,
    destructible: { hp: 50, loot: 'loot_prop', onDestroy: [{ op: 'vfx', fx: 'burst_physical', at: 'self' }] },
    region: 'finsternis',
  },
  { id: 'fi_hollow_citizen', visual: 'fi_hollow_citizen', radius: 0.4, region: 'finsternis' },
  { id: 'fi_judge_desk', visual: 'fi_judge_desk', radius: 1.5, region: 'finsternis' },
  { id: 'fi_register_shelf', visual: 'fi_register_shelf', radius: 1.6, tall: true, region: 'finsternis' },
  { id: 'fi_chain_anchor', visual: 'fi_chain_anchor', radius: 1.2, tall: true, region: 'finsternis' },
  { id: 'fi_sun_dial', visual: 'fi_sun_dial', radius: 1.3, region: 'finsternis' },
  { id: 'fi_banner_black_sun', visual: 'fi_banner_black_sun', radius: 0, region: 'finsternis' },
  { id: 'fi_ritual_brazier', visual: 'fi_ritual_brazier', radius: 0.6, region: 'finsternis' },
  { id: 'fi_cracked_bell', visual: 'fi_cracked_bell', radius: 1.1, region: 'finsternis' },
  {
    // Shattering it releases what it held: +10 shared soul energy.
    id: 'fi_corona_shard',
    visual: 'fi_corona_shard',
    radius: 0.6,
    destructible: {
      hp: 40,
      onDestroy: [
        { op: 'soulEnergy', amount: 10 },
        { op: 'vfx', fx: 'shatter_holy', at: 'self' },
      ],
    },
    region: 'finsternis',
  },
  { id: 'fi_bread_stall', visual: 'fi_bread_stall', radius: 0, region: 'finsternis' },
  { id: 'fi_gate_palace', visual: 'fi_gate_palace', radius: 3.5, tall: true, region: 'finsternis' },
  {
    // Bursts and leaves corruption (r 2 m, 8 s) — do not break it next to your partner.
    id: 'fi_void_growth',
    visual: 'fi_void_growth',
    radius: 0.8,
    destructible: {
      hp: 45,
      explodes: true,
      onDestroy: [
        { op: 'zone', zone: 'fi_verderbnis_rest', at: 'self', radius: 2, duration: 8, coeff: 0.12, dtype: 'shadow' },
        { op: 'vfx', fx: 'burst_void', at: 'self' },
      ],
    },
    region: 'finsternis',
  },
  { id: 'fi_candle_field', visual: 'fi_candle_field', radius: 0, region: 'finsternis' },
];

/** Numbers of prop roles the hazard / AI scripts rely on (plain data, not registered). */
export const FI_PROP_RULES = {
  /** fi_lantern_post: safe corona-gold light. */
  lantern: { lightRadius: 6, relightHoldTime: 1.5, relightRange: 2, startsLit: 1 },
  /** fi_bone_pile as summon source of fi_totenrufer: each call costs this fraction of the pile's hp. */
  bonePile: { callDamagePct: 0.34 },
} as const;

/** Interactables of the region. A lantern post is one: `on` = burning, so its state travels with every snapshot. */
export const FI_INTERACTABLES: InteractableDef[] = [
  {
    id: 'fi_lantern',
    kind: 'lever',
    name: 'Laternenpfahl',
    prompt: 'Entzünden',
    visual: 'fi_lantern_post',
    radius: 0.4,
    range: FI_PROP_RULES.lantern.relightRange - 0.4,
    holdTime: FI_PROP_RULES.lantern.relightHoldTime,
  },
];
