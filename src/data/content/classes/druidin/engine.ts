/**
 * Druidin — machine-readable engine requirement manifest (companion to docs/classes/druidin.md).
 *
 * Nothing here is registered in the DB. The wiring engineer uses it to map abilities to script primitives,
 * and the class self-check (tests/unit/data/classes/druidin.test.ts) verifies that every flag / script id used by
 * the class data is listed here (and vice versa), so the manifest cannot silently drift from the data.
 */

/** Script primitives from the shared palette used unchanged by this class (none: basics and dash wrap a primitive). */
export const DRUIDIN_PRIMITIVE_SCRIPTS = [] as const;

/** Custom ability script ids (bespoke logic; spec in docs/classes/druidin.md § Engine-Anforderungen a). */
export const DRUIDIN_ABILITY_SCRIPTS = [
  'dr_basic_naturstab',
  'dr_basic_sichel',
  'dr_basic_dornenzepter',
  'dr_dash',
  'dr_heilkreis',
  'dr_dornenwuchs',
  'dr_bestienruf',
  'dr_wurzelgefaengnis',
  'dr_sturmboee',
  'dr_zorn_des_waldes',
  'dr_naturgeist',
  'dr_jagdbefehl',
  'dr_wilde_jagd',
  'dr_lebensbluete',
  'dr_rindenhaut',
  'dr_weltenbaum',
] as const;

export interface AbilityVariant {
  proj?: string;
  zone?: string;
  summon?: string;
  /** VFX ids replacing AbilityDef.vfx while the flag is active. */
  vfx?: { cast?: string; impact?: string; trail?: string; zone?: string };
}

export interface AbilityWiring {
  /** ProjectileDef fired by the ability. */
  proj?: string;
  /** ZoneDef spawned by the ability (radius / duration / tick numbers come from the ability params). */
  zone?: string;
  /** SummonDef ids spawned by the ability. */
  summon?: string[];
  /** Per AbilityMod flag: which defs / vfx the flag swaps in (behaviour: see the doc). */
  flags?: Record<string, AbilityVariant>;
}

export const DRUIDIN_WIRING: Record<string, AbilityWiring> = {
  dr_basic_naturstab: { proj: 'dr_samenschuss' },
  dr_basic_sichel: {},
  dr_basic_dornenzepter: { proj: 'dr_dorn' },
  dr_dash: {
    flags: {
      bluetenspur: { zone: 'dr_bluetenspur', vfx: { trail: 'aura_nature_bloom' } },
      dornenspur: { zone: 'dr_dornenspur', vfx: { trail: 'aura_nature_thorns' } },
    },
  },
  dr_heilkreis: {
    zone: 'dr_heilkreis_zone',
    flags: {
      wanderhain: { zone: 'dr_heilkreis_wanderhain', vfx: { zone: 'aura_nature' } },
      dornenring: { zone: 'dr_heilkreis_dornenring', vfx: { zone: 'circle_nature_thorns', impact: 'hit_nature_thorns' } },
      bluetenregen: { zone: 'dr_heilkreis_zone', vfx: { cast: 'burst_nature_bloom', impact: 'heal_nature_big' } },
    },
  },
  dr_dornenwuchs: {
    zone: 'dr_dornenfeld',
    flags: {
      dornenranke: { summon: 'summon_dornenranke', vfx: { impact: 'spawn_nature' } },
      dornenwall: { zone: 'dr_dornenwall', vfx: { zone: 'wall_nature' } },
      giftsporen: { zone: 'dr_giftsporen', vfx: { impact: 'explosion_poison', zone: 'cloud_poison' } },
    },
  },
  dr_bestienruf: {
    summon: ['summon_wolf'],
    flags: {
      rudel: { summon: 'summon_wolf' },
      baer: { summon: 'summon_baer', vfx: { impact: 'spawn_nature_big' } },
      raben: { summon: 'summon_rabe', vfx: { impact: 'spawn_shadow' } },
    },
  },
  dr_wurzelgefaengnis: {},
  dr_sturmboee: {
    zone: 'dr_sturmboee_zone',
    flags: {
      sog: { zone: 'dr_sturmboee_sog', vfx: { zone: 'storm_nature_vortex' } },
      gewitter: { zone: 'dr_sturmboee_gewitter', vfx: { cast: 'burst_lightning_wind', impact: 'hit_lightning', zone: 'storm_lightning' } },
      // engine-generic flags (build/ability.ts): damage type and tag of the resolved ability
      'dtype:lightning': {},
      'tag:lightning': {},
    },
  },
  dr_zorn_des_waldes: { zone: 'dr_urwald' },
  dr_naturgeist: { summon: ['summon_naturgeist'] },
  dr_jagdbefehl: {},
  dr_wilde_jagd: { summon: ['summon_wolf', 'summon_baer', 'summon_rabe'] },
  dr_lebensbluete: {
    zone: 'dr_lebensbluete_zone',
    flags: { ewige_bluete: { zone: 'dr_lebensbluete_ewig', vfx: { trail: 'aura_nature_bloom_big' } } },
  },
  dr_rindenhaut: {},
  dr_weltenbaum: { zone: 'dr_weltenbaum_zone' },
};

/** ModBundle.flags used by the class (spec in the doc § Engine-Anforderungen c). */
export const DRUIDIN_BUNDLE_FLAGS = [
  'dr_overheal_shield',
  'dr_alpha',
  'dr_pack_shares_damage',
  'dr_heal_crit',
] as const;

/** EffectOp { op: 'script' } ids used by the class (spec in the doc § Engine-Anforderungen c). */
export const DRUIDIN_EFFECT_SCRIPTS = ['dr_einklang', 'dr_einklang_bonus', 'dr_fotosynthese', 'dr_geisterbund'] as const;

/** Buff ids applied through EffectOp 'buff' (for HUD icons / the dr_einklang script). */
export const DRUIDIN_BUFF_IDS = [
  'dr_lebenstau',
  'dr_dornensaft',
  'dr_einklang_bonus',
  'drc_rudelruf',
  'drc_ueberfluss',
  'drn_garten',
  'drb_schwarm',
  'drb_meutenrausch',
  'drh_letzter_fruehling',
  'drp_langer_atem',
] as const;
