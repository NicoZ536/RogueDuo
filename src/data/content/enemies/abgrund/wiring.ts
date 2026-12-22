/**
 * Der Abgrund — wiring manifest for the engine and art teams.
 * Every script-like id the region's enemy data references, in one place. The self-check test asserts that the
 * data uses exactly these ids; docs/regions/abgrund.md specifies each of them.
 */

/** Library attack patterns the roster relies on (param vocabulary: docs → Engine-Anforderungen (b)). */
export const AB_LIBRARY_PATTERNS = [
  'melee_arc', 'thrust', 'slam', 'ground_aoe', 'charge', 'leap', 'shot', 'spread', 'burst', 'ring', 'spiral', 'mortar',
  'beam', 'breath', 'wave', 'pull', 'teleport_strike', 'summon', 'shield_allies', 'sweep', 'enrage', 'cross',
] as const;

/** Bespoke attack patterns (behavioural spec: docs → Engine-Anforderungen (a)). */
export const AB_CUSTOM_PATTERNS = [
  'ab_blink_slash', // Leerenklinge: blink step, then arc
  'ab_echo_shot', // Echoschütze: every shot repeats on the same lane
  'ab_rift_step', // Spaltrufer: defensive blink leaving an erupting rift scar
  'ab_trail_strike', // Nachbild: strikes from where the partner stood 2 s ago
  'ab_fading_slam', // Kettenschlepper: slam that makes the floor segment fade
  'ab_implosion', // Implosionskeim: pull, then explosion, chain reaction
  'ab_gravity_well', // Schwerkraftweber, quoted sand: pull towards a point on the ground, then a blow in its middle
  'ab_reversal', // Schwerkraftweber: shock ring that throws back friend and foe
  'ab_rift_brood', // Risswandler: shards crawl out of the arena's teleport fields
  'ab_riftfield_jump', // Risswandler: travels through the arena's teleport fields
  'ab_bond_line', // Risswandler P2: damaging bond between the two halves
  'ab_mirror_dash', // Spiegelzwilling: copies the mirrored player's dash
  'ab_cross_cut', // Spiegelzwilling: both twins swap places on crossing lanes
  'ab_mirror_resonance', // Spiegelzwilling P2: hall-wide resonance, countered by resonance or cover
  'ab_widerhall', // Sereth: her previous attack returns as an echo
  'ab_quote_roots', // Sereth quoting Urdan: root lines
  'ab_leerensturz', // Sereth P3: platform segments fall for good
  'ab_gravity_flip', // Sereth P3: telegraphed gravity shift
  'ab_schlussvers', // Sereth: 7 s arena spell (10 s alone), broken by the co-op crystal mechanic
  'ab_double_quote', // Sereth (Verdammnis+): two quotes at once
  'ab_player_quotes', // Sereth (NG+): copies of the players' soul acts
] as const;

/** Reusable boss mechanics referenced by phases (none: the shared `arena_hazard_cycle` works with blasts, not with floor panels). */
export const AB_REUSED_MECHANICS: readonly string[] = [];

/** Custom boss mechanics referenced by phases (rules: docs → Engine-Anforderungen (c)). */
export const AB_CUSTOM_MECHANICS = [
  'ab_zwei_stimmen', // Risswandler P1: only the facing half fights
  'ab_gemeinsam_loesen', // Risswandler P2: both halves must fall within `splitWindow` s (solo: damage share)
  'ab_ueber_kreuz', // Spiegelzwilling: damage to your own mirror image is reflected (solo: twin + echo)
  'ab_plattenbruch', // Spiegelzwilling P2: floor panels of the hall fade on a cycle
  'ab_zweistimmig', // Sereth: two crystals, two players, 2 s (solo: Seelenecho; NG+: true resonance)
  'ab_zitate', // Sereth P2+: rotation and staging of the five quotes
  'ab_kanzel_kippt', // Sereth P3: falling segments, permanent gravity shifts
] as const;

/** Phase-entry scripts (BossPhaseDef.onEnter.script). */
export const AB_PHASE_SCRIPTS = ['ab_teilung', 'ab_ketten_reissen'] as const;

/** Effect scripts used in EffectOp { op: 'script' } of enemy data. */
export const AB_ENEMY_EFFECT_SCRIPTS = ['ab_split', 'ab_implosion_fizzle'] as const;

/** Arena generator ids and their arena states. */
export const AB_ARENAS = {
  arena_risswandler: ['ab_riss_ganz', 'ab_riss_geteilt'],
  arena_spiegelzwilling: ['ab_spiegel_heil', 'ab_spiegel_bruch'],
  arena_stimme_der_leere: ['ab_kanzel_vers', 'ab_kanzel_stimmen', 'ab_kanzel_schweigen'],
} as const;

/** VFX ids beyond the renderer's `<archetype>_<element>[_<variant>]` grammar (briefs: docs → Art-Anforderungen). */
export const AB_CUSTOM_VFX = [
  'ab_split', 'ab_blink', 'ab_echo_ghost', 'ab_implosion_pull', 'ab_gravity_well', 'ab_rift_open', 'ab_rift_close',
  'ab_trail_step', 'ab_tear', 'ab_bond_beam', 'ab_mirror_resonance', 'ab_mirror_shatter', 'ab_segment_fall',
  'ab_gravity_arrow', 'ab_verse_charge', 'ab_voices_gather', 'ab_chain_snap',
] as const;
