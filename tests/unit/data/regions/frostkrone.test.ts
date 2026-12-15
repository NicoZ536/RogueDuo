/**
 * Self-check of region 'frostkrone' (data only): roster, attacks, boss phases, references, ballparks, region wiring
 * and the completeness of docs/regions/frostkrone.md. Imports only the region's modules and the registry.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FK_ALL_ENEMIES, FK_BOSS, FK_ENEMIES, FK_PROJECTILES, FK_WARDENS, FK_ZONES } from '../../../../src/data/content/enemies/frostkrone';
import { FK_BOONS, FK_EXPEDITIONS, FK_HAZARDS, FK_INTERACTABLES, FK_MODIFIERS, FK_PROPS, FK_REGION } from '../../../../src/data/content/world/frostkrone';
import { DB } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type { BossDef, EffectOp, EnemyAttackDef, EnemyDef, ModBundle } from '../../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { DAMAGE_TYPES, RARITIES, STATUS_IDS } from '../../../../src/shared/ids';

const DOC = readFileSync(fileURLToPath(new URL('../../../../docs/regions/frostkrone.md', import.meta.url)), 'utf8');

// ── expectations hard-coded from docs/REGION_BRIEFS.md §4 and docs/STORY_BIBLE.md §16.3 ─────────────────────────
const ROSTER: Record<string, { category: string; archetype: string; minStage: number }> = {
  fk_frostling: { category: 'swarmer', archetype: 'chaser', minStage: 1 },
  fk_reifklinge: { category: 'melee', archetype: 'chaser', minStage: 1 },
  fk_gletscherschild: { category: 'armored', archetype: 'guardian', minStage: 1 },
  fk_zapfenschuetze: { category: 'ranged', archetype: 'kiter', minStage: 1 },
  fk_schneeweberin: { category: 'caster', archetype: 'caster', minStage: 2 },
  fk_klagefrau: { category: 'summoner', archetype: 'summoner', minStage: 2 },
  fk_firnschleicher: { category: 'assassin', archetype: 'assassin', minStage: 2 },
  fk_gletscherhauer: { category: 'brute', archetype: 'charger', minStage: 2 },
  fk_kaeltelicht: { category: 'support', archetype: 'support', minStage: 2 },
};
const WARDEN_IDS = ['fk_mb_frostwyrm', 'fk_mb_eisgardist'];
const BOSS_ID = 'boss_ylvara';
const THEMES = ['fk_nordpass', 'fk_gefrorener_zug', 'fk_gletscherspalte', 'fk_hochfirn', 'fk_stille_halle'];
const HAZARD_IDS = ['hz_ice_floor', 'hz_frost_aura', 'hz_freeze_zone', 'hz_collapsing_ice', 'hz_blizzard_gust'];
const BRIEF_PROPS = [
  'fk_ice_pillar', 'fk_ice_pillar_cracked', 'fk_frozen_figure', 'fk_snow_drift', 'fk_rock_frost', 'fk_pine_frozen', 'fk_brazier',
  'fk_steel_gate', 'fk_banner_hochfirn', 'fk_icicle_cluster', 'fk_bier_empty', 'fk_lantern_procession', 'fk_statue_king',
  'fk_sarcophagus', 'fk_ice_wall', 'fk_weapon_rack_frozen', 'fk_wyrm_bones', 'fk_frost_crystal', 'fk_sled_wreck', 'fk_ice_bridge',
];
const BRIEF_DESTRUCTIBLE = ['fk_ice_pillar_cracked', 'fk_icicle_cluster', 'fk_ice_wall', 'fk_weapon_rack_frozen', 'fk_frost_crystal', 'fk_sled_wreck'];
const BRIEF_TALL = ['fk_ice_pillar', 'fk_ice_pillar_cracked', 'fk_pine_frozen', 'fk_steel_gate', 'fk_statue_king', 'fk_ice_wall'];
const BRIEF_DECOR = ['fk_snow_drift', 'fk_banner_hochfirn', 'fk_ice_bridge'];

const LIBRARY_PATTERNS = new Set([
  'melee_arc', 'thrust', 'slam', 'ground_aoe', 'charge', 'leap', 'shot', 'spread', 'burst', 'ring', 'spiral', 'mortar', 'beam', 'breath',
  'wave', 'trail', 'pull', 'push', 'teleport_strike', 'summon', 'heal_allies', 'buff_allies', 'shield_allies', 'mine', 'tether',
  'mark_target', 'sweep', 'enrage',
]);
const LIBRARY_MECHANICS = new Set(['rune_channel', 'soul_tether', 'split_soak', 'add_waves', 'arena_hazard_cycle', 'weak_point']);
const GENERIC_HAZARD_SCRIPTS = new Set([
  'periodic_zone', 'eruption', 'current', 'quicksand', 'snare', 'darkness', 'cloud', 'tile_toggle', 'collapse', 'teleporter',
  'gravity_well', 'electrified_water', 'random_strike', 'slippery', 'freezing',
]);
const AI_ARCHETYPES = new Set(['chaser', 'charger', 'kiter', 'caster', 'summoner', 'assassin', 'guardian', 'leaper', 'bomber', 'turret', 'burrower', 'support', 'boss']);
const TELEGRAPHS = new Set(['circle', 'cone', 'line', 'ring', 'rect', 'none']);
const ANIMS = new Set<string>(ANIM_IDS);
const STATUSES = new Set<string>(STATUS_IDS);
const DTYPES = new Set<string>(DAMAGE_TYPES);

const STAT_IDS = new Set<string>([
  'maxHp', 'hpRegen', 'armor', 'resAll', 'power', 'dmgMelee', 'dmgRanged', 'dmgSpell', 'dmgAoe', 'dmgDot', 'dmgBasic', 'dmgSkill',
  'dmgUltimate', 'dmgVsElite', 'dmgVsBoss', 'dmgVsStatus', 'weaponDamage', 'attackSpeed', 'castSpeed', 'critChance', 'critDamage',
  'moveSpeed', 'cdr', 'resourceMax', 'resourceRegen', 'resourceOnHit', 'dashCharges', 'dashCdr', 'lifesteal', 'healPower', 'healTaken',
  'shieldPower', 'statusChance', 'statusDuration', 'areaSize', 'projSpeed', 'projCount', 'range', 'duration', 'minionDamage', 'minionHp',
  'minionCount', 'thorns', 'dodge', 'damageTaken', 'ccResist', 'xpGain', 'goldFind', 'magicFind', 'soulGain', 'ultCharge', 'potionCharges',
  'potionPower', 'reviveSpeed', 'pickupRadius',
  ...DAMAGE_TYPES.map((t) => `res_${t}`),
  ...DAMAGE_TYPES.map((t) => `dmg_${t}`),
]);

// ── helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────
const regulars = FK_ENEMIES as readonly EnemyDef[];
const bosses: readonly BossDef[] = [...FK_WARDENS, FK_BOSS];
const all = FK_ALL_ENEMIES;
const projIds = new Set(FK_PROJECTILES.map((p) => p.id));
const zoneIds = new Set(FK_ZONES.map((z) => z.id));
const enemyIds = new Set(all.map((e) => e.id));
const propIds = new Set(FK_PROPS.map((p) => p.id));

const text = (s: unknown): boolean => typeof s === 'string' && s.trim().length > 0;
const unique = (ids: readonly string[]): boolean => new Set(ids).size === ids.length;
const iconOk = (icon: string): boolean => {
  const [glyph, tint, ...rest] = icon.split(':');
  if (rest.length > 0 || !(ICON_GLYPHS as readonly string[]).includes(glyph ?? '')) return false;
  return tint === undefined || tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint);
};
/** Short prefix every attack id of an enemy must carry. */
const attackPrefix = (e: EnemyDef): string => (e.id === BOSS_ID ? 'ylvara_' : `${e.id.replace('_mb_', '_')}_`);
const isDamaging = (a: EnemyAttackDef): boolean => a.dmg > 0;

/** All EffectOps reachable from the region's data, with a label for error messages. */
function collectEffects(): { where: string; op: EffectOp }[] {
  const out: { where: string; op: EffectOp }[] = [];
  const push = (where: string, ops: readonly EffectOp[] | undefined): void => {
    for (const op of ops ?? []) out.push({ where, op });
  };
  for (const e of all) push(`${e.id}.onDeath`, e.onDeath);
  for (const b of bosses) for (const ph of b.phases) push(`${b.id}.${ph.name}.onEnter`, ph.onEnter?.effects);
  for (const p of FK_PROJECTILES) push(`${p.id}.onHit`, p.onHit);
  for (const z of FK_ZONES) {
    push(`${z.id}.enemyTick`, z.enemyTick);
    push(`${z.id}.allyTick`, z.allyTick);
    push(`${z.id}.trap`, z.trap?.trigger);
  }
  for (const p of FK_PROPS) push(`${p.id}.onDestroy`, p.destructible?.onDestroy);
  const bundle = (where: string, b: ModBundle | undefined): void => {
    for (const t of b?.triggers ?? []) push(`${where}.${t.id ?? t.on}`, t.effects);
  };
  for (const b of FK_BOONS) bundle(b.id, b.bundle);
  for (const m of FK_MODIFIERS) bundle(m.id, m.playerBundle);
  return out;
}

// ── ids ──────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('frostkrone: ids', () => {
  it('uses unique, correctly prefixed ids in every category', () => {
    expect(unique(all.map((e) => e.id))).toBe(true);
    for (const e of regulars) expect(e.id).toMatch(/^fk_(?!mb_)[a-z_]+$/);
    for (const w of FK_WARDENS) expect(w.id).toMatch(/^fk_mb_[a-z_]+$/);
    expect(FK_BOSS.id).toBe(BOSS_ID);

    expect(unique(FK_PROJECTILES.map((p) => p.id))).toBe(true);
    for (const p of FK_PROJECTILES) expect(p.id).toMatch(/^fk_proj_[a-z_]+$/);
    expect(unique(FK_ZONES.map((z) => z.id))).toBe(true);
    for (const z of FK_ZONES) expect(z.id).toMatch(/^fk_zone_[a-z_]+$/);
    expect(unique(FK_HAZARDS.map((h) => h.id))).toBe(true);
    for (const h of FK_HAZARDS) expect(h.id).toMatch(/^hz_[a-z_]+$/);
    expect(unique(FK_PROPS.map((p) => p.id))).toBe(true);
    for (const p of FK_PROPS) expect(p.id).toMatch(/^fk_[a-z_]+$/);
    expect(unique(FK_BOONS.map((b) => b.id))).toBe(true);
    for (const b of FK_BOONS) expect(b.id).toMatch(/^boon_fk_[a-z_]+$/);
    expect(unique(FK_MODIFIERS.map((m) => m.id))).toBe(true);
    for (const m of FK_MODIFIERS) expect(m.id).toMatch(/^mod_fk_[a-z_]+$/);
    for (const x of FK_EXPEDITIONS) expect(x.id).toMatch(/^fk_exp[123]$/);
  });

  it('uses globally unique attack ids prefixed with their owner', () => {
    const ids: string[] = [];
    for (const e of all) {
      for (const a of e.attacks) {
        expect(a.id.startsWith(attackPrefix(e)), `${a.id} must start with ${attackPrefix(e)}`).toBe(true);
        ids.push(a.id);
      }
    }
    expect(unique(ids)).toBe(true);
  });

  it('registers everything in the registry', () => {
    for (const e of all) expect(DB.enemies.get(e.id)).toBe(e);
    for (const p of FK_PROJECTILES) expect(DB.projectiles.get(p.id)).toBe(p);
    for (const z of FK_ZONES) expect(DB.zones.get(z.id)).toBe(z);
    for (const h of FK_HAZARDS) expect(DB.hazards.get(h.id)).toBe(h);
    for (const p of FK_PROPS) expect(DB.props.get(p.id)).toBe(p);
    for (const i of FK_INTERACTABLES) expect(DB.interactables.get(i.id)).toBe(i);
    for (const b of FK_BOONS) expect(DB.boons.get(b.id)).toBe(b);
    for (const m of FK_MODIFIERS) expect(DB.modifiers.get(m.id)).toBe(m);
    expect(DB.regions.get('frostkrone')).toBe(FK_REGION);
  });
});

// ── roster ───────────────────────────────────────────────────────────────────────────────────────────────────────
describe('frostkrone: roster', () => {
  it('matches REGION_BRIEFS exactly', () => {
    expect(regulars.map((e) => e.id).sort()).toEqual(Object.keys(ROSTER).sort());
    for (const e of regulars) {
      const want = ROSTER[e.id];
      expect(want, e.id).toBeDefined();
      expect(e.category, e.id).toBe(want?.category);
      expect(e.ai.archetype, e.id).toBe(want?.archetype);
      expect(e.minStage, e.id).toBe(want?.minStage);
    }
    expect(FK_WARDENS.map((w) => w.id)).toEqual(WARDEN_IDS);
    for (const w of FK_WARDENS) expect(w.category).toBe('miniboss');
    expect(FK_BOSS.category).toBe('boss');
    for (const b of bosses) expect(b.ai.archetype).toBe('boss');
  });

  it('covers every required category once', () => {
    const cats = regulars.map((e) => e.category);
    expect(unique(cats)).toBe(true);
    expect(cats.filter((c) => c === 'support' || c === 'bomber')).toHaveLength(1);
  });

  it('has complete basics on every enemy', () => {
    for (const e of all) {
      expect(e.region, e.id).toBe('frostkrone');
      expect(e.model, e.id).toBe(e.id);
      expect(AI_ARCHETYPES.has(e.ai.archetype), e.id).toBe(true);
      expect(Object.keys(e.ai.params ?? {}).length, `${e.id} ai params`).toBeGreaterThan(0);
      expect(e.xp, `${e.id} xp ≈ threat × 12`).toBe(e.threat * 12);
      expect(e.radius, e.id).toBeGreaterThan(0.2);
      expect(e.radius, e.id).toBeLessThanOrEqual(1.6);
      expect(e.scale, e.id).toBeGreaterThanOrEqual(0.6);
      expect(e.scale, e.id).toBeLessThanOrEqual(3.6);
      expect(e.attacks.length, e.id).toBeGreaterThanOrEqual(2);
      for (const [dt, v] of Object.entries(e.resist ?? {})) {
        expect(DTYPES.has(dt), `${e.id} resist ${dt}`).toBe(true);
        expect(v, `${e.id} resist ${dt}`).toBeGreaterThanOrEqual(-0.5);
        // RegionDef.enemyMods add +0.5 frost on top; individual values must leave the cap reachable, not exceeded twice.
        expect(v, `${e.id} resist ${dt}`).toBeLessThanOrEqual(0.25);
      }
      for (const s of e.statusImmune ?? []) expect(STATUSES.has(s), `${e.id} immune ${s}`).toBe(true);
      expect(e.audio?.aggro, e.id).toMatch(/^sfx_fk_/);
      expect(e.audio?.death, e.id).toMatch(/^sfx_fk_/);
    }
  });

  it('is consistent with the region: frost-resistant, never fire-resistant', () => {
    for (const e of all) {
      expect(e.resist?.frost ?? 0, e.id).toBeGreaterThan(0);
      expect(e.resist?.fire ?? 0, e.id).toBeLessThanOrEqual(0);
    }
    // beings of pure ice cannot be chilled or frozen
    for (const id of ['fk_frostling', 'fk_kaeltelicht', 'fk_gletscherhauer', 'fk_mb_frostwyrm', BOSS_ID]) {
      const e = all.find((x) => x.id === id);
      expect(e?.statusImmune, id).toEqual(expect.arrayContaining(['chill', 'freeze']));
    }
  });

  it('keeps base stats inside the ballparks', () => {
    const within = (v: number, lo: number, hi: number, what: string): void => {
      expect(v, what).toBeGreaterThanOrEqual(lo);
      expect(v, what).toBeLessThanOrEqual(hi);
    };
    for (const e of regulars) {
      switch (e.category) {
        case 'swarmer':
          within(e.hp, 45, 70, `${e.id} hp`);
          within(e.damage, 8, 12, `${e.id} damage`);
          within(e.speed, 4.5, 5.5, `${e.id} speed`);
          expect(e.threat).toBe(1);
          break;
        case 'melee':
          within(e.hp, 110, 150, `${e.id} hp`);
          within(e.damage, 14, 18, `${e.id} damage`);
          expect(e.threat).toBe(2);
          break;
        case 'ranged':
        case 'caster':
          within(e.hp, 80, 110, `${e.id} hp`);
          within(e.damage, 14, 20, `${e.id} damage`);
          within(e.threat, 2, 3, `${e.id} threat`);
          break;
        case 'armored':
          within(e.hp, 220, 300, `${e.id} hp`);
          within(e.armor, 60, 120, `${e.id} armor`);
          expect(e.threat).toBe(4);
          break;
        case 'assassin':
          within(e.hp, 100, 130, `${e.id} hp`);
          within(e.damage, 22, 28, `${e.id} damage`);
          expect(e.threat).toBe(3);
          break;
        case 'summoner':
        case 'support':
          within(e.hp, 120, 170, `${e.id} hp`);
          within(e.threat, 3, 4, `${e.id} threat`);
          break;
        case 'brute':
          within(e.hp, 420, 560, `${e.id} hp`);
          within(e.damage, 26, 34, `${e.id} damage`);
          expect(e.threat).toBe(6);
          break;
        default:
          throw new Error(`unexpected category ${e.category} on ${e.id}`);
      }
      within(e.speed, 2.5, 5.5, `${e.id} speed`);
    }
    for (const w of FK_WARDENS) within(w.hp, 2600, 3400, `${w.id} hp`);
    within(FK_BOSS.hp, 7000, 9500, 'boss hp');
  });

  it('gives no two enemies the same attack set', () => {
    const sigs = all.map((e) => e.attacks.map((a) => a.pattern).sort().join('+'));
    expect(unique(sigs)).toBe(true);
    const baseSigs = all.map((e) =>
      e.attacks
        .filter((a) => a.minDifficulty === undefined && !a.ngPlus)
        .map((a) => a.pattern)
        .sort()
        .join('+'),
    );
    expect(unique(baseSigs)).toBe(true);
  });
});

// ── attacks ──────────────────────────────────────────────────────────────────────────────────────────────────────
describe('frostkrone: attacks', () => {
  const attacks = all.flatMap((e) => e.attacks.map((a) => ({ e, a })));

  it('have complete, valid numbers', () => {
    for (const { e, a } of attacks) {
      const w = `${e.id}/${a.id}`;
      expect(text(a.name), `${w} name`).toBe(true);
      expect(LIBRARY_PATTERNS.has(a.pattern) || /^fk_[a-z0-9_]+$/.test(a.pattern), `${w} pattern ${a.pattern}`).toBe(true);
      expect(a.cooldown, w).toBeGreaterThanOrEqual(0);
      expect(a.range[0], w).toBeGreaterThanOrEqual(0);
      expect(a.range[1], w).toBeGreaterThan(a.range[0]);
      expect(a.recover, w).toBeGreaterThanOrEqual(0);
      expect(a.dmg, w).toBeGreaterThanOrEqual(0);
      expect(DTYPES.has(a.dtype), `${w} dtype`).toBe(true);
      expect(ANIMS.has(a.anim), `${w} anim ${a.anim}`).toBe(true);
      expect(Object.keys(a.params).length, `${w} params`).toBeGreaterThan(0);
      for (const [k, v] of Object.entries(a.params)) expect(Number.isFinite(v), `${w} param ${k}`).toBe(true);
      expect(a.telegraph !== undefined && TELEGRAPHS.has(a.telegraph), `${w} telegraph`).toBe(true);
      expect(text(a.vfx), `${w} vfx`).toBe(true);
      expect(a.audio, `${w} audio`).toMatch(/^sfx_fk_[a-z0-9_]+$/);
      if (a.status) {
        expect(STATUSES.has(a.status.id), `${w} status`).toBe(true);
        expect(a.status.chance, `${w} status chance`).toBeGreaterThan(0);
        expect(a.status.chance, `${w} status chance`).toBeLessThanOrEqual(1);
      }
      if (a.minDifficulty !== undefined) {
        expect(a.minDifficulty, w).toBeGreaterThanOrEqual(1);
        expect(a.minDifficulty, w).toBeLessThanOrEqual(3);
      }
    }
  });

  it('telegraph every damaging attack with a windup of at least 0.45 s', () => {
    for (const { e, a } of attacks) {
      if (!isDamaging(a)) continue;
      expect(a.windup, `${e.id}/${a.id} windup`).toBeGreaterThanOrEqual(0.45);
      // Carrier attacks announce their punishing end on their own (documented in the engine requirements).
      if (a.pattern !== 'fk_wiegenlied') expect(a.telegraph, `${e.id}/${a.id} must be telegraphed`).not.toBe('none');
    }
  });

  it("give bosses' big hits a long windup", () => {
    for (const b of bosses) {
      for (const a of b.attacks) {
        if (a.dmg >= 1.3) {
          expect(a.windup, `${b.id}/${a.id}`).toBeGreaterThanOrEqual(0.9);
        }
        if (isDamaging(a)) expect(a.windup, `${b.id}/${a.id}`).toBeGreaterThanOrEqual(0.6);
      }
    }
  });

  it('never apply a hard crowd control without a long telegraph', () => {
    for (const { e, a } of attacks) {
      if (a.status && ['freeze', 'stun', 'fear', 'silence'].includes(a.status.id)) {
        expect(a.windup, `${e.id}/${a.id}`).toBeGreaterThanOrEqual(0.8);
      }
    }
  });

  it('resolve projectile, zone and summon references inside the region modules', () => {
    for (const { e, a } of attacks) {
      const w = `${e.id}/${a.id}`;
      if (a.proj !== undefined) expect(projIds.has(a.proj), `${w} proj ${a.proj}`).toBe(true);
      if (a.zone !== undefined) expect(zoneIds.has(a.zone), `${w} zone ${a.zone}`).toBe(true);
      if (a.summon !== undefined) {
        expect(enemyIds.has(a.summon), `${w} summon ${a.summon}`).toBe(true);
        expect(regulars.some((r) => r.id === a.summon), `${w} summons a regular enemy`).toBe(true);
      }
      if (['shot', 'spread', 'burst', 'spiral'].includes(a.pattern)) expect(a.proj, `${w} needs a projectile`).toBeDefined();
      if (a.pattern === 'fk_thaw_frozen') expect(a.summon, `${w} needs a summon`).toBeDefined();
    }
  });

  it('resolve every reference inside effect lists', () => {
    for (const { where, op } of collectEffects()) {
      if (op.op === 'projectile') expect(projIds.has(op.proj), `${where} proj ${op.proj}`).toBe(true);
      if (op.op === 'zone') expect(zoneIds.has(op.zone), `${where} zone ${op.zone}`).toBe(true);
      if (op.op === 'summon') throw new Error(`${where}: player-side summons are not part of this region`);
      if (op.op === 'status') expect(STATUSES.has(op.status), `${where} status`).toBe(true);
      if (op.op === 'damage') expect(DTYPES.has(op.dtype), `${where} dtype`).toBe(true);
      if (op.op === 'buff') for (const s of op.stats) expect(STAT_IDS.has(s.stat), `${where} stat ${s.stat}`).toBe(true);
      if (op.op === 'script') {
        expect(op.id, where).toMatch(/^fk_[a-z_]+$/);
        const zone = op.args?.zone;
        if (zone !== undefined) expect(zoneIds.has(String(zone)), `${where} script zone ${String(zone)}`).toBe(true);
        const prop = op.args?.prop;
        if (prop !== undefined) expect(propIds.has(String(prop)), `${where} script prop ${String(prop)}`).toBe(true);
      }
    }
  });

  it('uses every projectile and zone it defines', () => {
    const usedProj = new Set<string>();
    const usedZone = new Set<string>();
    for (const { a } of attacks) {
      if (a.proj) usedProj.add(a.proj);
      if (a.zone) usedZone.add(a.zone);
    }
    for (const { op } of collectEffects()) {
      if (op.op === 'projectile') usedProj.add(op.proj);
      if (op.op === 'zone') usedZone.add(op.zone);
      if (op.op === 'script' && op.args?.zone !== undefined) usedZone.add(String(op.args.zone));
    }
    for (const p of FK_PROJECTILES) expect(usedProj.has(p.id), `${p.id} unused`).toBe(true);
    for (const z of FK_ZONES) expect(usedZone.has(z.id), `${z.id} unused`).toBe(true);
    for (const p of FK_PROJECTILES) {
      expect(p.speed, p.id).toBeGreaterThan(0);
      expect(p.speed, `${p.id} must stay dodgeable`).toBeLessThanOrEqual(22);
      expect(text(p.visual), p.id).toBe(true);
    }
    for (const z of FK_ZONES) {
      expect(z.duration, z.id).toBeGreaterThan(0);
      expect(z.tickInterval, z.id).toBeGreaterThan(0);
      expect(text(z.visual), z.id).toBe(true);
    }
  });
});

// ── bosses ───────────────────────────────────────────────────────────────────────────────────────────────────────
describe('frostkrone: seal wardens and boss', () => {
  it('reference only attacks that exist on the boss, and use every attack', () => {
    for (const b of bosses) {
      const own = new Set(b.attacks.map((a) => a.id));
      const used = new Set<string>();
      for (const ph of b.phases) {
        expect(ph.attacks.length, `${b.id}/${ph.name}`).toBeGreaterThan(0);
        expect(unique(ph.attacks), `${b.id}/${ph.name} duplicates`).toBe(true);
        for (const id of ph.attacks) {
          expect(own.has(id), `${b.id}/${ph.name}: unknown attack ${id}`).toBe(true);
          used.add(id);
        }
      }
      for (const id of own) expect(used.has(id), `${b.id}: attack ${id} is in no phase`).toBe(true);
    }
  });

  it('have well-formed phases', () => {
    for (const b of bosses) {
      expect(b.phases[0]?.hpBelow, b.id).toBe(1);
      for (let i = 1; i < b.phases.length; i++) {
        const prev = b.phases[i - 1];
        const cur = b.phases[i];
        expect(cur && prev && cur.hpBelow < prev.hpBelow, `${b.id} phase ${i} threshold`).toBe(true);
        expect(cur?.hpBelow, b.id).toBeGreaterThan(0);
      }
      const short = b.id.replace(/^boss_|^fk_mb_/, '');
      b.phases.forEach((ph, i) => {
        const w = `${b.id}/${ph.name}`;
        expect(text(ph.name), w).toBe(true);
        expect(ph.music, w).toBe(`music_boss_${short}_p${i + 1}`);
        expect(text(ph.arenaState), `${w} arenaState`).toBe(true);
        expect(text(ph.onEnter?.announce), `${w} announce`).toBe(true);
        expect(ph.mechanics?.length ?? 0, `${w} mechanics`).toBeGreaterThan(0);
        for (const m of ph.mechanics ?? []) expect(LIBRARY_MECHANICS.has(m) || /^fk_[a-z_]+$/.test(m), `${w} mechanic ${m}`).toBe(true);
        expect(ph.speedMul ?? 1, w).toBeGreaterThanOrEqual(1);
        expect(ph.dmgMul ?? 1, w).toBeLessThanOrEqual(1.3);
      });
      expect(unique(b.phases.map((p) => p.arenaState ?? '')), `${b.id} arena states`).toBe(true);
      expect(b.trophy, b.id).toBe(`trophy_${short}`);
      expect(b.arena, b.id).toBe(`arena_${short}`);
      expect(text(b.title) && text(b.lore) && text(b.voiceProfile), `${b.id} texts`).toBe(true);
      expect(b.enrageAfter, b.id).toBeGreaterThanOrEqual(180);
      const enrage = b.attacks.filter((a) => a.pattern === 'enrage');
      expect(enrage, `${b.id} enrage attack`).toHaveLength(1);
      for (const ph of b.phases) expect(ph.attacks, `${b.id}/${ph.name} lists the enrage`).toContain(enrage[0]?.id);
      expect(b.ccResist ?? 0, b.id).toBeGreaterThanOrEqual(0.8);
    }
  });

  it('give the wardens two phases and gated extras', () => {
    for (const w of FK_WARDENS) {
      expect(w.phases).toHaveLength(2);
      expect(w.attacks.filter((a) => a.minDifficulty === undefined && !a.ngPlus && a.pattern !== 'enrage').length, w.id).toBeGreaterThanOrEqual(5);
      expect(w.attacks.some((a) => (a.minDifficulty ?? 0) >= 2), `${w.id} minDifficulty`).toBe(true);
      expect(w.attacks.some((a) => a.ngPlus), `${w.id} ngPlus`).toBe(true);
      expect(w.introCutscene).toBeUndefined();
    }
    const [wyrm, tjark] = FK_WARDENS;
    expect(wyrm?.phases.map((p) => p.hpBelow)).toEqual([1, 0.5]);
    expect(tjark?.phases.map((p) => p.hpBelow)).toEqual([1, 0.4]);
  });

  it('builds Ylvara as specified', () => {
    const b = FK_BOSS;
    expect(b.phases.length).toBeGreaterThanOrEqual(3);
    expect(b.phases.map((p) => p.hpBelow)).toEqual([1, 0.6, 0.25]);
    expect(b.phases.map((p) => p.name)).toEqual(['Die Königin', 'Wiegenlied', 'Die Mutter']);
    expect(b.introCutscene).toBe('cs_boss_ylvara_intro');
    expect(b.deathCutscene).toBe('cs_boss_ylvara_death');
    expect(b.flying).toBe(true);

    const base = b.attacks.filter((a) => a.minDifficulty === undefined && !a.ngPlus && a.pattern !== 'enrage');
    expect(base.length).toBeGreaterThanOrEqual(8);
    expect(new Set(base.map((a) => a.pattern)).size, 'distinct patterns').toBeGreaterThanOrEqual(8);
    // the attack table of the brief
    for (const id of [
      'eislanze', 'splitterfaecher', 'frostring', 'gefrierblick', 'eiswand', 'zapfenregen', 'wiegenlied', 'stille', 'erstarrte_garde',
      'eisgefaengnis', 'gletschersturz', 'letzter_winter',
    ]) {
      expect(b.attacks.some((a) => a.id === `ylvara_${id}`), `ylvara_${id}`).toBe(true);
    }
    expect(b.attacks.some((a) => a.minDifficulty === 1), 'Veteran gate').toBe(true);
    expect(b.attacks.some((a) => a.minDifficulty === 2), 'Albtraum gate (order 2+)').toBe(true);
    expect(b.attacks.some((a) => a.minDifficulty === 3), 'Verdammnis gate (order 3+)').toBe(true);
    expect(b.attacks.find((a) => a.id === 'ylvara_letzter_winter')?.ngPlus).toBe(true);

    const inPhase = (id: string): number[] => b.phases.map((p, i) => (p.attacks.includes(id) ? i + 1 : 0)).filter((n) => n > 0);
    expect(inPhase('ylvara_eislanze')).toEqual([1, 2, 3]);
    expect(inPhase('ylvara_gefrierblick')).toEqual([1, 2]);
    expect(inPhase('ylvara_wiegenlied')).toEqual([2]);
    expect(inPhase('ylvara_erstarrte_garde')).toEqual([2]);
    expect(inPhase('ylvara_stille')).toEqual([2, 3]);
    expect(inPhase('ylvara_eisgefaengnis')).toEqual([2, 3]);
    expect(inPhase('ylvara_gletschersturz')).toEqual([3]);
  });

  it('gives every co-op mechanic a solo fallback in data', () => {
    // twin braziers: carrier attacks hold the numbers and the Seelenecho switch
    const carriers = [
      FK_WARDENS[0]?.attacks.find((a) => a.pattern === 'fk_storm_circle'),
      FK_BOSS.attacks.find((a) => a.pattern === 'fk_wiegenlied'),
    ];
    for (const c of carriers) {
      expect(c, 'carrier attack').toBeDefined();
      expect(c?.params.soloEcho).toBe(1);
      expect(c?.params.igniteWindow).toBe(3);
      expect(c?.params.igniteHold).toBe(1.5);
    }
    expect(FK_WARDENS[0]?.phases[1]?.mechanics).toContain('fk_twin_braziers');
    expect(FK_BOSS.phases[1]?.mechanics).toContain('fk_twin_braziers');
    // ice prison: partner frees, solo breaks out for hp
    const prisons = bosses.flatMap((b) => b.attacks.filter((a) => a.pattern === 'fk_ice_prison_cast'));
    expect(prisons.length).toBeGreaterThanOrEqual(3);
    for (const p of prisons) {
      expect(p.params.soloEscapePresses).toBe(3);
      expect(p.params.soloEscapeHpCost).toBe(0.2);
      expect(p.params.prisonDuration).toBe(6);
      expect(p.params.blockHpPctBossHp).toBeGreaterThan(0);
    }
    for (const b of bosses) {
      for (const ph of b.phases) {
        const hasCast = ph.attacks.some((id) => b.attacks.find((a) => a.id === id)?.pattern === 'fk_ice_prison_cast');
        expect((ph.mechanics ?? []).includes('fk_ice_prison'), `${b.id}/${ph.name} prison mechanic`).toBe(hasCast);
      }
    }
  });
});

// ── region ───────────────────────────────────────────────────────────────────────────────────────────────────────
describe('frostkrone: region and expeditions', () => {
  const r = FK_REGION;

  it('is wired as region 4', () => {
    expect(r.id).toBe('frostkrone');
    expect(r.order).toBe(4);
    expect(r.roomGen).toBe('gen_frostkrone');
    expect(r.themes).toEqual(THEMES);
    expect(r.unlockFlag).toBe('region_frostkrone_unlocked');
    expect(r.materials).toEqual(['mat_fk_ewigeis', 'mat_fk_wyrmschuppe']);
    expect(r.music).toEqual({ explore: 'music_fk_explore', combat: 'music_fk_combat', elite: 'music_fk_elite' });
    expect(r.ambience).toBe('ambient_fk');
    expect(r.weather).toEqual(['snow_still', 'blizzard', 'clear_cold', 'diamond_dust']);
    expect(r.color).toBe('#c8dbe6');
    expect(iconOk(r.icon)).toBe(true);
    expect(r.levels[0]).toBeLessThan(r.levels[1]);
    expect(r.mechanics).toHaveLength(4);
    expect(r.enemyMods).toEqual(
      expect.arrayContaining([
        { stat: 'res_frost', op: 'add', value: 0.5 },
        { stat: 'res_fire', op: 'add', value: -0.25 },
      ]),
    );
  });

  it('lists all nine enemies, both wardens, the boss and existing hazards', () => {
    expect(r.enemies.map((e) => e.id).sort()).toEqual(Object.keys(ROSTER).sort());
    for (const e of r.enemies) expect(e.weight, e.id).toBeGreaterThan(0);
    expect(r.minibosses).toEqual(WARDEN_IDS);
    expect(r.boss).toBe(BOSS_ID);
    expect(r.hazards).toEqual(HAZARD_IDS);
    const have = new Set(FK_HAZARDS.map((h) => h.id));
    for (const h of r.hazards) expect(have.has(h), h).toBe(true);
    // rarer enemies are the stronger ones
    const weightOf = (id: string): number => r.enemies.find((e) => e.id === id)?.weight ?? 0;
    expect(weightOf('fk_frostling')).toBeGreaterThan(weightOf('fk_gletscherhauer'));
  });

  it('has a consistent expedition chain', () => {
    expect(r.expeditions).toBe(FK_EXPEDITIONS);
    expect(FK_EXPEDITIONS.map((x) => x.id)).toEqual(['fk_exp1', 'fk_exp2', 'fk_exp3']);
    expect(FK_EXPEDITIONS.map((x) => x.layers)).toEqual([8, 10, 11]);
    expect(FK_EXPEDITIONS.map((x) => x.finale)).toEqual(['miniboss', 'miniboss', 'boss']);
    expect(FK_EXPEDITIONS.map((x) => x.finaleEnemy)).toEqual([...WARDEN_IDS, BOSS_ID]);
    expect(FK_EXPEDITIONS.map((x) => x.storyBeats)).toEqual([
      ['sb_fk_1', 'sb_fk_2'],
      ['sb_fk_3', 'sb_fk_4'],
      ['sb_fk_5', 'sb_fk_6'],
    ]);
    let prevFlag = r.unlockFlag;
    let prevLevel = r.levels[0] - 1;
    FK_EXPEDITIONS.forEach((x, i) => {
      const n = i + 1;
      expect(x.requiresFlag, x.id).toBe(prevFlag);
      expect(x.completeFlag, x.id).toBe(`exp_${x.id}_done`);
      expect(x.introCutscene, x.id).toBe(`cs_fk_exp${n}_intro`);
      expect(x.outroCutscene, x.id).toBe(`cs_fk_exp${n}_outro`);
      expect(x.mainQuest, x.id).toBe(`mq_fk_${n}`);
      expect(x.enemyLevel, x.id).toBeGreaterThan(prevLevel);
      expect(x.enemyLevel, x.id).toBeGreaterThanOrEqual(r.levels[0]);
      expect(x.enemyLevel, x.id).toBeLessThanOrEqual(r.levels[1]);
      expect(text(x.name) && text(x.desc), x.id).toBe(true);
      prevFlag = x.completeFlag;
      prevLevel = x.enemyLevel;
    });
    // an enemy's earliest stage never lies after the warden / boss stage it is summoned in
    for (const e of all) expect(e.minStage ?? 1, e.id).toBeLessThanOrEqual(3);
    expect(DB.enemies.get('fk_reifklinge').minStage).toBe(1);
  });
});

// ── hazards, props, boons ────────────────────────────────────────────────────────────────────────────────────────
describe('frostkrone: hazards, props, boons, modifiers', () => {
  it('defines the five hazards with complete params', () => {
    expect(FK_HAZARDS.map((h) => h.id)).toEqual(HAZARD_IDS);
    for (const h of FK_HAZARDS) {
      expect(GENERIC_HAZARD_SCRIPTS.has(h.script) || /^fk_[a-z_]+$/.test(h.script), `${h.id} script ${h.script}`).toBe(true);
      expect(Object.keys(h.params).length, h.id).toBeGreaterThanOrEqual(5);
      for (const [k, v] of Object.entries(h.params)) expect(Number.isFinite(v), `${h.id}.${k}`).toBe(true);
      expect(text(h.name) && text(h.desc) && text(h.visual), h.id).toBe(true);
      if (h.dtype) expect(DTYPES.has(h.dtype), h.id).toBe(true);
      if (h.status) expect(STATUSES.has(h.status), h.id).toBe(true);
    }
    const byId = new Map(FK_HAZARDS.map((h) => [h.id, h]));
    expect(byId.get('hz_ice_floor')?.script).toBe('slippery');
    expect(byId.get('hz_ice_floor')?.params.accelMul).toBeCloseTo(0.3);
    expect(byId.get('hz_ice_floor')?.params.dashDistanceMul).toBeCloseTo(1.4);
    expect(byId.get('hz_frost_aura')?.params.partnerRange).toBe(5);
    expect(byId.get('hz_frost_aura')?.params.partnerRiseMul).toBe(0.5);
    expect(byId.get('hz_frost_aura')?.params.freezeDuration).toBe(1.5);
    expect(byId.get('hz_frost_aura')?.params.soloRiseMul).toBeLessThan(1);
    expect(byId.get('hz_freeze_zone')?.params.warn).toBe(1.5);
    expect(byId.get('hz_freeze_zone')?.params.freezeDuration).toBe(2);
    expect(byId.get('hz_collapsing_ice')?.params.collapseDelay).toBe(1.2);
    expect(byId.get('hz_collapsing_ice')?.params.icicleWarn).toBe(1);
    expect(byId.get('hz_blizzard_gust')?.params.push).toBe(4);
    // every hazard warns at least a second before it hurts or moves a player
    for (const key of ['warn', 'collapseDelay', 'icicleWarn'] as const) {
      for (const h of FK_HAZARDS) {
        const v = h.params[key];
        if (v !== undefined) expect(v, `${h.id}.${key}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('defines the prop list of the brief', () => {
    expect(FK_PROPS.length).toBeGreaterThanOrEqual(16);
    for (const id of BRIEF_PROPS) expect(propIds.has(id), id).toBe(true);
    for (const p of FK_PROPS) {
      expect(p.visual, p.id).toBe(p.id);
      expect(p.region, p.id).toBe('frostkrone');
      expect(p.radius, p.id).toBeGreaterThanOrEqual(0);
      expect(p.tall === true, `${p.id} tall`).toBe(BRIEF_TALL.includes(p.id));
      expect(p.radius === 0, `${p.id} decoration`).toBe(BRIEF_DECOR.includes(p.id));
      expect(p.destructible !== undefined, `${p.id} destructible`).toBe(BRIEF_DESTRUCTIBLE.includes(p.id));
      if (p.destructible) {
        expect(p.destructible.hp, p.id).toBeGreaterThan(0);
        expect(p.radius, `${p.id} must be hittable`).toBeGreaterThan(0);
        if (p.destructible.loot) expect(p.destructible.loot, p.id).toMatch(/^loot_[a-z_]+$/);
      }
    }
    const destructible = FK_PROPS.filter((p) => p.destructible);
    expect(destructible.filter((p) => p.destructible?.loot).length, 'loot props').toBeGreaterThanOrEqual(2);
    expect(destructible.filter((p) => p.destructible?.explodes).length, 'exploding props').toBeGreaterThanOrEqual(1);
    // the frozen and the coffin can never be destroyed by players (narrative rule)
    expect(FK_PROPS.find((p) => p.id === 'fk_frozen_figure')?.destructible).toBeUndefined();
    expect(FK_PROPS.find((p) => p.id === 'fk_ice_coffin')?.destructible).toBeUndefined();
    expect(FK_PROPS.find((p) => p.id === 'fk_ice_coffin')?.tall).toBeUndefined();
  });

  it('defines the brazier interaction of the co-op mechanic', () => {
    const brazier = FK_INTERACTABLES.find((i) => i.id === 'fk_brazier');
    expect(brazier?.holdTime).toBe(1.5);
    expect(brazier?.needsBoth).toBeUndefined();
    for (const i of FK_INTERACTABLES) {
      expect(propIds.has(i.id), `${i.id} has a prop`).toBe(true);
      expect(i.visual, i.id).toBe(i.id);
      expect(text(i.name) && text(i.prompt), i.id).toBe(true);
      expect(i.range, i.id).toBeGreaterThan(i.radius);
    }
  });

  it('defines 6–8 boons with real bundles', () => {
    expect(FK_BOONS.length).toBeGreaterThanOrEqual(6);
    expect(FK_BOONS.length).toBeLessThanOrEqual(8);
    const ids = new Set(FK_BOONS.map((b) => b.id));
    let withAbilityMods = 0;
    for (const b of FK_BOONS) {
      expect(text(b.name) && text(b.desc), b.id).toBe(true);
      expect(iconOk(b.icon), `${b.id} icon ${b.icon}`).toBe(true);
      expect((RARITIES as readonly string[]).includes(b.rarity), b.id).toBe(true);
      const triggers = b.bundle.triggers ?? [];
      const mods = b.bundle.abilityMods ?? [];
      expect(triggers.length + mods.length, `${b.id} must be more than stats`).toBeGreaterThan(0);
      if (mods.length > 0) withAbilityMods++;
      for (const s of b.bundle.stats ?? []) expect(STAT_IDS.has(s.stat), `${b.id} stat ${s.stat}`).toBe(true);
      for (const m of mods) expect(m.ability, b.id).toMatch(/^(tag|slot):[a-z_]+$/);
      for (const t of triggers) {
        expect(t.id, `${b.id} trigger id`).toMatch(new RegExp(`^${b.id}_`));
        expect(t.effects.length, b.id).toBeGreaterThan(0);
        if (t.on === 'onInterval') expect(t.interval, b.id).toBeGreaterThan(0);
        if (t.cond?.targetStatus) expect(STATUSES.has(t.cond.targetStatus), b.id).toBe(true);
      }
      for (const f of b.bundle.flags ?? []) expect(f, b.id).toMatch(/^fk_[a-z0-9_]+$/);
      if (b.duoWith) {
        expect(ids.has(b.duoWith), `${b.id} duoWith`).toBe(true);
        expect(FK_BOONS.find((x) => x.id === b.duoWith)?.duoWith, `${b.id} duo is mutual`).toBe(b.id);
      }
    }
    expect(withAbilityMods, 'boons with ability mods by tag / slot').toBeGreaterThanOrEqual(4);
    expect(unique(FK_BOONS.flatMap((b) => (b.bundle.triggers ?? []).map((t) => t.id ?? '')))).toBe(true);
  });

  it('defines two expedition modifiers', () => {
    expect(FK_MODIFIERS).toHaveLength(2);
    for (const m of FK_MODIFIERS) {
      expect(text(m.name) && text(m.desc), m.id).toBe(true);
      expect(iconOk(m.icon), `${m.id} icon`).toBe(true);
      expect(m.risk, m.id).toBeGreaterThan(0);
      expect(m.risk, m.id).toBeLessThanOrEqual(0.3);
      expect(m.script, m.id).toMatch(/^fk_mod_[a-z_]+$/);
      expect(Object.keys(m.params ?? {}).length, m.id).toBeGreaterThan(0);
      for (const s of m.enemyStats ?? []) expect(STAT_IDS.has(s.stat), m.id).toBe(true);
    }
  });
});

// ── texts ────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('frostkrone: German texts', () => {
  it('are never empty', () => {
    for (const e of all) {
      expect(text(e.name), `${e.id} name`).toBe(true);
      expect(text(e.desc), `${e.id} desc`).toBe(true);
      expect(text(e.weakness), `${e.id} weakness`).toBe(true);
      // bestiary texts: at least two sentences
      expect((e.desc.match(/[.!?…]/g) ?? []).length, `${e.id} desc sentences`).toBeGreaterThanOrEqual(2);
    }
    const r = FK_REGION;
    expect(text(r.name) && text(r.subtitle) && text(r.desc)).toBe(true);
    for (const m of r.mechanics) expect(text(m)).toBe(true);
    for (const z of FK_ZONES) expect(text(z.name), z.id).toBe(true);
  });

  it('never use ASCII substitutes for umlauts in player-facing texts', () => {
    const texts: string[] = [];
    for (const e of all) {
      texts.push(e.name, e.desc, e.weakness, ...e.attacks.map((a) => a.name ?? ''));
    }
    for (const b of bosses) texts.push(b.title, b.lore, ...b.phases.flatMap((p) => [p.name, p.onEnter?.announce ?? '']));
    for (const b of FK_BOONS) texts.push(b.name, b.desc);
    for (const m of FK_MODIFIERS) texts.push(m.name, m.desc);
    for (const h of FK_HAZARDS) texts.push(h.name, h.desc);
    texts.push(FK_REGION.desc, ...FK_REGION.mechanics, ...FK_EXPEDITIONS.flatMap((x) => [x.name, x.desc]));
    for (const t of texts) {
      expect(/\b(fuer|ueber|koennen|waehrend|naechste|zurueck|groesse|schaedigt|Gegnern? erhaelt)\b/i.test(t), t).toBe(false);
    }
  });

  it('say of every hollow that it does not hate but repeats', () => {
    for (const e of all) {
      if (!(e.tags ?? []).includes('hollow')) continue;
      expect(e.desc, e.id).toMatch(/Hohle/);
      expect(e.desc, e.id).toMatch(/hasst|Hass|Groll|wiederholt/);
    }
  });
});

// ── documentation ────────────────────────────────────────────────────────────────────────────────────────────────
describe('frostkrone: docs/regions/frostkrone.md', () => {
  const mentions = (id: string): boolean => DOC.includes(`\`${id}\``);

  it('has the three required sections', () => {
    for (const h of ['## Engine-Anforderungen', '## Art-Anforderungen', '## Begegnungsdesign']) expect(DOC.includes(h), h).toBe(true);
  });

  it('specifies every attack pattern, library or custom', () => {
    const patterns = new Set(all.flatMap((e) => e.attacks.map((a) => a.pattern)));
    for (const p of patterns) expect(mentions(p), `pattern ${p}`).toBe(true);
  });

  it('documents every attack parameter name of the custom patterns', () => {
    for (const e of all) {
      for (const a of e.attacks) {
        if (!a.pattern.startsWith('fk_')) continue;
        for (const k of Object.keys(a.params)) expect(mentions(k), `${a.id} param ${k}`).toBe(true);
      }
    }
  });

  it('documents every parameter of the library patterns', () => {
    for (const e of all) {
      for (const a of e.attacks) {
        if (a.pattern.startsWith('fk_')) continue;
        for (const k of Object.keys(a.params)) expect(mentions(k), `${a.id} (${a.pattern}) param ${k}`).toBe(true);
      }
    }
  });

  it('specifies every mechanic, phase script, effect script, hazard script and modifier script', () => {
    const ids = new Set<string>();
    for (const b of bosses) {
      for (const ph of b.phases) {
        for (const m of ph.mechanics ?? []) ids.add(m);
        if (ph.onEnter?.script) ids.add(ph.onEnter.script);
        if (ph.arenaState) ids.add(ph.arenaState);
      }
      ids.add(b.arena);
    }
    for (const { op } of collectEffects()) if (op.op === 'script') ids.add(op.id);
    for (const h of FK_HAZARDS) ids.add(h.script);
    for (const m of FK_MODIFIERS) if (m.script) ids.add(m.script);
    for (const b of FK_BOONS) for (const f of b.bundle.flags ?? []) ids.add(f);
    ids.add(FK_REGION.roomGen);
    for (const id of ids) expect(mentions(id), id).toBe(true);
  });

  it('documents every hazard, AI and script parameter', () => {
    for (const h of FK_HAZARDS) for (const k of Object.keys(h.params)) expect(mentions(k), `${h.id} param ${k}`).toBe(true);
    for (const e of all) for (const k of Object.keys(e.ai.params ?? {})) expect(mentions(k), `${e.id} ai param ${k}`).toBe(true);
    for (const m of FK_MODIFIERS) for (const k of Object.keys(m.params ?? {})) expect(mentions(k), `${m.id} param ${k}`).toBe(true);
    for (const { where, op } of collectEffects()) {
      if (op.op === 'script') for (const k of Object.keys(op.args ?? {})) expect(mentions(k), `${where} arg ${k}`).toBe(true);
    }
  });

  it('covers every enemy, prop, hazard, theme and engine tag', () => {
    for (const e of all) expect(mentions(e.id), e.id).toBe(true);
    for (const p of FK_PROPS) expect(mentions(p.id), p.id).toBe(true);
    for (const h of FK_HAZARDS) expect(mentions(h.id), h.id).toBe(true);
    for (const t of THEMES) expect(mentions(t), t).toBe(true);
    for (const w of FK_REGION.weather) expect(mentions(w), w).toBe(true);
    for (const t of ['ice_sure', 'slippery', 'no_cold']) expect(mentions(t), t).toBe(true);
    for (const z of FK_ZONES) for (const t of z.tags) if (t === 'slippery' || t === 'no_cold') expect(mentions(t)).toBe(true);
  });

  it('gives an art brief for every model, prop and bespoke vfx id', () => {
    const art = DOC.slice(DOC.indexOf('## Art-Anforderungen'), DOC.indexOf('## Begegnungsdesign'));
    for (const e of all) expect(art.includes(`\`${e.model}\``), `model ${e.model}`).toBe(true);
    for (const p of FK_PROPS) expect(art.includes(`\`${p.visual}\``), `prop ${p.visual}`).toBe(true);
    const vfx = new Set<string>();
    for (const e of all) for (const a of e.attacks) if (a.vfx) vfx.add(a.vfx);
    for (const b of bosses) for (const ph of b.phases) for (const op of ph.onEnter?.effects ?? []) if (op.op === 'vfx') vfx.add(op.fx);
    for (const { op } of collectEffects()) {
      if (op.op === 'vfx') vfx.add(op.fx);
      if ((op.op === 'damage' || op.op === 'heal') && op.vfx) vfx.add(op.vfx);
      if (op.op === 'script' && typeof op.args?.vfx === 'string') vfx.add(op.args.vfx);
    }
    for (const p of FK_PROJECTILES) vfx.add(p.visual);
    for (const z of FK_ZONES) vfx.add(z.visual);
    for (const h of FK_HAZARDS) vfx.add(h.visual);
    for (const id of vfx) expect(art.includes(`\`${id}\``), `vfx / visual ${id}`).toBe(true);
    // one emissive accent, never soul cyan
    expect(art.includes('#a8d8ff')).toBe(true);
  });

  it('walks through every boss fight in the encounter section', () => {
    const enc = DOC.slice(DOC.indexOf('## Begegnungsdesign'));
    for (const name of ['Frostwyrm', 'Tjark', 'Ylvara']) expect(enc.includes(name), name).toBe(true);
    for (const x of FK_EXPEDITIONS) expect(enc.includes(`\`${x.id}\``), x.id).toBe(true);
  });
});
