/**
 * Test kit for vergessene_wueste.test.ts: the expected roster of the region (hard-coded from
 * docs/REGION_BRIEFS.md §5) and the vocabulary of the data contract the self-check validates against.
 */
// ── Expected roster (docs/REGION_BRIEFS.md §5) ───────────────────────────────

export const ROSTER: Record<string, { category: string; archetype: string; minStage: number }> = {
  vw_buchkaefer: { category: 'swarmer', archetype: 'chaser', minStage: 1 },
  vw_sandlaeufer: { category: 'melee', archetype: 'leaper', minStage: 1 },
  vw_stundenwaechter: { category: 'armored', archetype: 'guardian', minStage: 1 },
  vw_glasschuetze: { category: 'ranged', archetype: 'kiter', minStage: 1 },
  vw_sandschreiber: { category: 'caster', archetype: 'caster', minStage: 2 },
  vw_urnenhueterin: { category: 'summoner', archetype: 'summoner', minStage: 2 },
  vw_truggestalt: { category: 'assassin', archetype: 'assassin', minStage: 2 },
  vw_duenenbrecher: { category: 'brute', archetype: 'chaser', minStage: 2 },
  vw_namenloser: { category: 'support', archetype: 'support', minStage: 2 },
};
export const WARDENS = ['vw_mb_grabwaechter', 'vw_mb_skarabaeenmutter'];
export const BOSS = 'boss_sandverschlinger';
export const BRIEF_PROPS = [
  'vw_sandstone_pillar', 'vw_sandstone_pillar_broken', 'vw_obelisk_blank', 'vw_signpost_blank', 'vw_dune_ridge', 'vw_roof_buried',
  'vw_tower_top', 'vw_bookshelf', 'vw_bookshelf_rail', 'vw_scroll_heap', 'vw_urn_scroll', 'vw_hourglass_large', 'vw_clockwork_servant',
  'vw_gear_pile', 'vw_glass_spire', 'vw_sunglass_lens', 'vw_statue_scribe', 'vw_blank_gravestone', 'vw_awning_tattered', 'vw_rib_arch',
  'vw_gold_tablet', 'vw_lectern',
];
export const BRIEF_HAZARDS = ['hz_quicksand', 'hz_sandstorm', 'hz_hidden_trap', 'hz_shifting_room', 'hz_glass_shards'];
export const BRIEF_THEMES = ['vw_duenenmeer', 'vw_begrabene_stadt', 'vw_grabkammern', 'vw_stundenarchiv', 'vw_glaswueste'];
export const BRIEF_BOSS_ATTACKS = [
  'auftauchen', 'schlund', 'duenenwalze', 'sandwoge', 'glasregen', 'vergessen', 'stundenglas', 'treibsandfeld', 'sturm', 'verschlingen',
  'alles_vergessen',
];

// ── Vocabulary ───────────────────────────────────────────────────────────────

export const LIBRARY_PATTERNS = new Set([
  'melee_arc', 'thrust', 'slam', 'ground_aoe', 'charge', 'leap', 'shot', 'spread', 'burst', 'ring', 'spiral', 'mortar', 'beam', 'breath',
  'wave', 'trail', 'pull', 'push', 'teleport_strike', 'summon', 'heal_allies', 'buff_allies', 'shield_allies', 'mine', 'tether',
  'mark_target', 'sweep', 'enrage', 'line', 'cross',
]);
export const REUSABLE_MECHANICS = new Set(['rune_channel', 'soul_tether', 'split_soak', 'add_waves', 'arena_hazard_cycle', 'weak_point']);
export const GENERIC_HAZARD_SCRIPTS = new Set([
  'periodic_zone', 'eruption', 'current', 'quicksand', 'snare', 'darkness', 'cloud', 'tile_toggle', 'collapse', 'teleporter', 'gravity_well',
  'electrified_water', 'random_strike', 'slippery', 'freezing',
]);
export const ARCHETYPES = new Set([
  'chaser', 'charger', 'kiter', 'caster', 'summoner', 'assassin', 'guardian', 'leaper', 'bomber', 'turret', 'burrower', 'support', 'boss',
]);
export const TELEGRAPHS = new Set(['circle', 'cone', 'line', 'ring', 'rect', 'none']);
export const TRIGGER_EVENTS = new Set([
  'onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onKill', 'onEliteKill', 'onDamaged', 'onDodge', 'onBlock', 'onShieldBreak', 'onDash',
  'onCast', 'onUltimate', 'onHeal', 'onStatusApplied', 'onLowHp', 'onRoomStart', 'onRoomClear', 'onRevive', 'onAllyDowned', 'onSynergy',
  'onSoulAct', 'onInterval', 'onPotion', 'onSummon', 'onMinionDeath', 'onPickup',
]);
export const ELEMENTS = '(physical|fire|frost|lightning|poison|shadow|holy|soul|arcane|nature|blood|void|sand|water|lava)';
export const VFX_RE = new RegExp(
  `^(hit|explosion|cast|burst|nova|slash|pillar|beam|chain|aura|spawn|death|heal|shield|levelup|pickup|teleport|shatter|ground_crack)_${ELEMENTS}(_[a-z0-9]+)*$`,
);
export const PROJ_VISUAL_RE = new RegExp(`^(bolt|orb|arrow|shard|skull|wave|lob|blade|spear|seed|beam)_${ELEMENTS}(_[a-z0-9]+)*$`);
export const ZONE_VISUAL_RE = new RegExp(`^(field|circle|cloud|storm|trap|aura|wall|rune|pool)_${ELEMENTS}(_[a-z0-9]+)*$`);
export const ID_RE = /^[a-z][a-z0-9_]*$/;
export const HEX_RE = /^#[0-9a-f]{6}$/;
