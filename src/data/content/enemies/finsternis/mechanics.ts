/**
 * Finsternis (fi) — numbers for boss mechanic scripts and the vocabulary of pattern ids used by the region.
 *
 * BossPhaseDef.mechanics only carries script ids. Mechanics that are driven by an attack read that attack's
 * `params` (noted in `attack`); everything else a mechanic script needs is listed here so the wiring engineers do
 * not have to copy numbers out of prose. Behavioural rules: docs/regions/finsternis.md ("Engine-Anforderungen" c).
 * This table is plain data and is NOT registered in the DB (the contract has no registry for mechanics).
 */
export interface FiMechanicSpec {
  /** Boss the entry applies to (the same mechanic id may be configured differently per boss). */
  boss: string;
  /** Script id as referenced in BossPhaseDef.mechanics. */
  mechanic: string;
  /** true = id from the shared mechanic library (rune_channel, soul_tether, split_soak, add_waves, arena_hazard_cycle, weak_point). */
  reused: boolean;
  /** Attack of the boss whose params belong to this mechanic (if any). */
  attack?: string;
  params: Record<string, number>;
  /** Content ids the script needs (hazards, zones, props, interactables, attacks, flags). */
  refs?: Record<string, string>;
}

export const FI_MECHANICS: FiMechanicSpec[] = [
  // ── fi_mb_seelenrichter ────────────────────────────────────────────────────
  {
    boss: 'fi_mb_seelenrichter',
    mechanic: 'fi_fuersprache',
    reused: false,
    attack: 'fuersprache',
    params: { soloEchoDuration: 20, failDowns: 1, successCleansesMark: 1, minInterval: 30 },
    refs: { zone: 'fi_richtkreis' },
  },
  {
    boss: 'fi_mb_seelenrichter',
    mechanic: 'fi_waagschalen',
    reused: false,
    params: { plates: 2, plateRadius: 1.6, hpTolerance: 0.15, holdTime: 1.5, silenceDuration: 10, rearmDelay: 12, soloEchoDuration: 20 },
    refs: { interactable: 'plate', silencedAttack: 'urteilsstrahl', tagA: 'plate1', tagB: 'plate2' },
  },
  // ── fi_mb_knochenkoloss ────────────────────────────────────────────────────
  {
    boss: 'fi_mb_knochenkoloss',
    // own id: the shared weak_point opens through crashes into walls, these cores through his own arm sweep
    mechanic: 'fi_laternenkerne',
    reused: false,
    attack: 'armfeger',
    params: { damageTakenClosed: 0.2, damageTakenOpen: 1.5, points: 2, pointRadius: 1.4, reach: 6 },
  },
  {
    boss: 'fi_mb_knochenkoloss',
    // own id: the shared cycle strikes places, this one asks for company or light
    mechanic: 'fi_finsterniszyklus',
    reused: false,
    params: { period: 28, warn: 3, firstDelay: 16 },
    refs: { hazard: 'hz_eclipse_pulse', safeProp: 'fi_lantern_post' },
  },
  {
    boss: 'fi_mb_knochenkoloss',
    mechanic: 'fi_koloss_split',
    reused: false,
    params: {
      halves: 2,
      halfScale: 0.62,
      halfRadius: 1.4,
      killWindowCoop: 6,
      killWindowSolo: 12,
      reassembleHpPct: 0.25,
      reassembleTime: 2.5,
      reassembleKnockback: 9,
      spawnDistance: 7,
    },
    refs: { zoneOnSplit: 'fi_verderbnis_gross', zoneOnReassemble: 'fi_verderbnis_gross' },
  },
  // ── boss_nharos ────────────────────────────────────────────────────────────
  {
    boss: 'boss_nharos',
    mechanic: 'fi_legende',
    reused: false,
    params: { suppressRoarInNgPlus: 1 },
    refs: { roarAttack: 'bruellen' },
  },
  {
    boss: 'boss_nharos',
    mechanic: 'fi_draengen',
    reused: false,
    attack: 'draengen',
    params: { after: 600, lastPhase: 4, pauseInTransitions: 1 },
  },
  {
    boss: 'boss_nharos',
    mechanic: 'fi_becken_zyklus',
    reused: false,
    params: { period: 14, warn: 1.5, count: 2, firstDelay: 6, maxActive: 4, minDistanceToAnchor: 7 },
    refs: { zone: 'fi_verderbnis_gross' },
  },
  {
    boss: 'boss_nharos',
    mechanic: 'fi_kettenanker',
    reused: false,
    params: { anchors: 6, anchorHpPct: 0.035, bossHpLossPct: 0.03, anchorRadius: 1.2, safeRadius: 6, emptyAnchor: 7, preFreedCountsAsBroken: 1 },
    refs: { prop: 'fi_chain_anchor', anchorTable: 'NHAROS_ANCHORS' },
  },
  {
    boss: 'boss_nharos',
    mechanic: 'fi_seelenband',
    reused: false,
    attack: 'bandriss',
    params: { betweenPlayers: 1, crimson: 1, soloEcho: 1 },
  },
  {
    boss: 'boss_nharos',
    mechanic: 'fi_geliehener_funke',
    reused: false,
    params: { sparkCost: 0, healBossPct: 0.03, healCapPct: 0.35, soloLastSpark: 1 },
  },
  {
    boss: 'boss_nharos',
    mechanic: 'fi_schwellensteine',
    reused: false,
    params: { stones: 2, needsBoth: 1, rooted: 1, damageInterrupts: 0, soloEchoDuration: 20 },
    refs: { interactable: 'rune_stone', tagA: 'rune1', tagB: 'rune2' },
  },
  {
    boss: 'boss_nharos',
    mechanic: 'fi_tuer_halten',
    reused: false,
    params: {
      holdTime: 30,
      latches: 4,
      decayPerSec: 0.004,
      decayPerSecAlbtraum: 0.01,
      lossPerHit: 0.005,
      maxLossPerSec: 0.01,
      stoneLightRadius: 3,
      bossInvulnerable: 1,
      ngPlusResonance: 1,
      resonanceWindow: 2,
    },
    refs: { endCutscene: 'cs_boss_nharos_death', interruptAttack: 'heimruf' },
  },
];

/** onEnter.script ids used by the three bosses (one-shot transition scripts, specified in the region document). */
export const FI_PHASE_SCRIPTS: readonly string[] = [
  'fi_koloss_split_enter',
  'fi_nharos_mask_falls',
  'fi_nharos_chains_taut',
  'fi_nharos_take_shapes',
  'fi_nharos_floor_falls',
];

/** Attack patterns from the shared library that this region uses. */
export const FI_LIBRARY_PATTERNS: readonly string[] = [
  'melee_arc',
  'thrust',
  'slam',
  'ground_aoe',
  'charge',
  'shot',
  'spread',
  'burst',
  'line',
  'ring',
  'spiral',
  'mortar',
  'breath',
  'trail',
  'pull',
  'push',
  'teleport_strike',
  'buff_allies',
  'shield_allies',
  'mark_target',
  'enrage',
];

/** Bespoke attack patterns of this region (src/sim/regions/finsternis; specs in the region document). */
export const FI_CUSTOM_PATTERNS: readonly string[] = [
  'fi_salute',
  'fi_roll_call',
  'fi_mark',
  'fi_cloak',
  'fi_toll_pulse',
  'fi_judgement_beam',
  'fi_name_mark',
  'fi_cross_beam',
  'fi_verdict',
  'fi_arm_sweep',
  'fi_snuff_lantern',
  'fi_summon',
  'fi_devour',
  'fi_eclipse_pulse',
  'fi_thousand_hands',
  'fi_soul_pull',
  'fi_chain_lash',
  'fi_seal_echo',
  'fi_double_echo',
  'fi_twin_strike',
  'fi_bond_strain',
  'fi_swap',
  'fi_overfill',
  'fi_false_echo',
  'fi_bond_knot',
  'fi_heimruf',
  'fi_ring_collapse',
];

/** VFX ids beyond the `<archetype>_<element>` grammar (briefs in the region document, "Art-Anforderungen"). */
export const FI_CUSTOM_VFX: readonly string[] = [
  'fi_roll_call_thread',
  'fi_bell_toll',
  'fi_corona_ring_close',
  'fi_verdict_seal',
  'fi_lantern_snuff',
  'fi_devour_maw',
  'fi_hands_field',
  'fi_chain_lash',
  'fi_chains_taut',
  'fi_bond_crimson',
  'fi_swap_flash',
  'fi_overfill_burst',
  'fi_darkness_wall',
  'fi_heimruf',
  'fi_ring_collapse',
];
