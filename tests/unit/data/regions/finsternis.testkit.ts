/**
 * Vocabularies and helpers for the Finsternis (fi) region self-check (finsternis.test.ts).
 * Expected ids are hard-coded from docs/REGION_BRIEFS.md §7 on purpose: the test must fail when the roster drifts.
 */
import { expect } from 'vitest';
import { FI_BOSSES, FI_CUSTOM_VFX, FI_ENEMIES, FI_PROJECTILES, FI_ZONES } from '../../../../src/data/content/enemies/finsternis';
import type { BossDef, EffectOp, EnemyDef, ModBundle } from '../../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';

export const REGULAR_IDS = [
  'fi_schemen',
  'fi_stadtwache',
  'fi_beinpanzer',
  'fi_rippenschuetze',
  'fi_finsternispriester',
  'fi_totenrufer',
  'fi_seelenhaescher',
  'fi_gebeinriese',
  'fi_klageglocke',
];
export const WARDEN_IDS = ['fi_mb_seelenrichter', 'fi_mb_knochenkoloss'];
export const BOSS_ID = 'boss_nharos';
export const HAZARD_IDS = ['hz_corruption_pool', 'hz_eclipse_pulse', 'hz_soul_drain', 'hz_hollow_queue', 'hz_seal_fracture'];
export const THEME_IDS = ['fi_auren_gassen', 'fi_richthof', 'fi_knochenfeld', 'fi_sonnenhof', 'fi_schwelle'];
export const PROP_IDS = [
  'fi_bone_pile', 'fi_bone_arch', 'fi_lantern_post', 'fi_market_stall', 'fi_statue_sun', 'fi_statue_headless',
  'fi_fountain_black', 'fi_house_front', 'fi_cart', 'fi_hollow_citizen', 'fi_judge_desk', 'fi_register_shelf',
  'fi_chain_anchor', 'fi_sun_dial', 'fi_banner_black_sun', 'fi_ritual_brazier', 'fi_cracked_bell', 'fi_corona_shard',
  'fi_bread_stall', 'fi_gate_palace', 'fi_void_growth', 'fi_candle_field',
];
export const CATEGORY_BY_ID: Record<string, string> = {
  fi_schemen: 'swarmer',
  fi_stadtwache: 'melee',
  fi_beinpanzer: 'armored',
  fi_rippenschuetze: 'ranged',
  fi_finsternispriester: 'caster',
  fi_totenrufer: 'summoner',
  fi_seelenhaescher: 'assassin',
  fi_gebeinriese: 'brute',
  fi_klageglocke: 'support',
};
export const AI_ARCHETYPES = ['chaser', 'charger', 'kiter', 'caster', 'summoner', 'assassin', 'guardian', 'leaper', 'bomber', 'turret', 'burrower', 'support', 'boss'];
export const SHARED_MECHANICS = ['rune_channel', 'soul_tether', 'split_soak', 'add_waves', 'arena_hazard_cycle', 'weak_point'];
export const SHARED_HAZARD_SCRIPTS = [
  'periodic_zone', 'eruption', 'current', 'quicksand', 'snare', 'darkness', 'cloud', 'tile_toggle', 'collapse',
  'teleporter', 'gravity_well', 'electrified_water', 'random_strike', 'slippery', 'freezing',
];
export const TELEGRAPHS = ['circle', 'cone', 'line', 'ring', 'rect', 'none'];
export const ID_RE = /^[a-z][a-z0-9_]*$/;
export const ELEMENTS = '(physical|fire|frost|lightning|poison|shadow|holy|soul|arcane|nature|blood|void|sand|water|lava)';
export const VFX_RE = new RegExp(
  `^(hit|explosion|cast|burst|nova|slash|pillar|beam|chain|aura|spawn|death|heal|shield|levelup|pickup|teleport|shatter|ground_crack)_${ELEMENTS}(_big|_small)?$`,
);
export const PROJ_VISUAL_RE = new RegExp(`^(bolt|orb|arrow|shard|skull|wave|lob|blade|spear|seed|beam)_${ELEMENTS}$`);
export const ZONE_VISUAL_RE = new RegExp(`^(field|circle|cloud|storm|trap|aura|wall|rune|pool)_${ELEMENTS}$`);
export const AUDIO_RE = /^(music|ambient|sfx|ui|voice)_[a-z0-9_]+$/;

export const ALL_ENEMIES: (EnemyDef | BossDef)[] = [...FI_ENEMIES, ...FI_BOSSES];
export const ZONE_IDS = new Set(FI_ZONES.map((z) => z.id));
export const PROJ_IDS = new Set(FI_PROJECTILES.map((p) => p.id));
export const ENEMY_IDS = new Set(ALL_ENEMIES.map((e) => e.id));

export function isGerman(text: string | undefined, min = 3): boolean {
  return typeof text === 'string' && text.trim().length >= min;
}
export function iconValid(icon: string): boolean {
  const [glyph, tint, ...rest] = icon.split(':');
  if (rest.length > 0) return false;
  if (!(ICON_GLYPHS as readonly string[]).includes(glyph as string)) return false;
  if (tint === undefined) return true;
  return tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint);
}
export function vfxValid(id: string): boolean {
  return VFX_RE.test(id) || FI_CUSTOM_VFX.includes(id);
}
export function inRange(v: number, lo: number, hi: number): boolean {
  return v >= lo && v <= hi;
}
/** Walks effect lists and checks every content reference against this region's own defs. */
export function checkEffects(effects: EffectOp[] | undefined, where: string): void {
  for (const e of effects ?? []) {
    if (e.op === 'zone') expect(ZONE_IDS.has(e.zone), `${where}: zone ${e.zone}`).toBe(true);
    if (e.op === 'projectile') expect(PROJ_IDS.has(e.proj), `${where}: proj ${e.proj}`).toBe(true);
    if (e.op === 'status') expect(STATUS_IDS, `${where}: status`).toContain(e.status);
    if (e.op === 'damage') expect(DAMAGE_TYPES, `${where}: dtype`).toContain(e.dtype);
    if (e.op === 'vfx') expect(vfxValid(e.fx), `${where}: vfx ${e.fx}`).toBe(true);
    if ((e.op === 'damage' || e.op === 'heal') && e.vfx) expect(vfxValid(e.vfx), `${where}: vfx ${e.vfx}`).toBe(true);
    if (e.op === 'summon') throw new Error(`${where}: SummonDef references are not part of this region`);
  }
}
export function checkBundle(b: ModBundle | undefined, where: string): void {
  if (!b) return;
  for (const t of b.triggers ?? []) {
    expect(t.effects.length, `${where}: trigger without effects`).toBeGreaterThan(0);
    if (t.on === 'onInterval') expect(t.interval, `${where}: onInterval needs interval`).toBeGreaterThan(0);
    checkEffects(t.effects, where);
  }
  for (const m of b.abilityMods ?? []) {
    expect(m.ability, where).toMatch(/^(tag:[a-z_]+|slot:(basic|skill|dash|ultimate)|[a-z][a-z0-9_]*)$/);
    expect(m.param !== undefined || m.flag !== undefined, `${where}: ability mod needs param or flag`).toBe(true);
  }
}
