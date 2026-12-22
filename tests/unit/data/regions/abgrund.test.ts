/**
 * Self-check of the region content "Der Abgrund" (data contract only — no simulation involved).
 * Imports the two region modules (which self-register), the registry and the shared id vocabularies.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  AB_ALL_ENEMY_DEFS,
  AB_ARENAS,
  AB_AUX_ENEMIES,
  AB_BOSSES,
  AB_CUSTOM_MECHANICS,
  AB_CUSTOM_PATTERNS,
  AB_CUSTOM_VFX,
  AB_ENEMIES,
  AB_ENEMY_EFFECT_SCRIPTS,
  AB_ENEMY_PROJECTILES,
  AB_ENEMY_ZONES,
  AB_LIBRARY_PATTERNS,
  AB_PHASE_SCRIPTS,
  AB_REUSED_MECHANICS,
  AB_WARDENS,
  BOSS_STIMME_DER_LEERE,
} from '../../../../src/data/content/enemies/abgrund';
import {
  AB_BOON_PROJECTILES,
  AB_BOONS,
  AB_BUNDLE_FLAGS,
  AB_EXPEDITIONS,
  AB_HAZARD_SCRIPTS,
  AB_HAZARDS,
  AB_MODIFIERS,
  AB_PROP_TRAITS,
  AB_PROPS,
  AB_REGION,
  AB_WORLD_SCRIPTS,
} from '../../../../src/data/content/world/abgrund';
import { DB } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type { BossDef, EnemyAttackDef, EnemyDef } from '../../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';

// ── expected ids (hard-coded from docs/REGION_BRIEFS.md §6 and docs/CONTENT_IDS.md) ──────────────────────────
const ROSTER = [
  'ab_splitterling', 'ab_leerenklinge', 'ab_kristallhueter', 'ab_echoschuetze', 'ab_schwerkraftweber',
  'ab_spaltrufer', 'ab_nachbild', 'ab_kettenschlepper', 'ab_implosionskeim',
];
const WARDENS = ['ab_mb_risswandler', 'ab_mb_spiegelzwilling'];
const BOSS = 'boss_stimme_der_leere';
const CATEGORY: Record<string, string> = {
  ab_splitterling: 'swarmer', ab_leerenklinge: 'melee', ab_kristallhueter: 'armored', ab_echoschuetze: 'ranged',
  ab_schwerkraftweber: 'caster', ab_spaltrufer: 'summoner', ab_nachbild: 'assassin', ab_kettenschlepper: 'brute',
  ab_implosionskeim: 'bomber',
};
const ARCHETYPE: Record<string, string> = {
  ab_splitterling: 'chaser', ab_leerenklinge: 'chaser', ab_kristallhueter: 'guardian', ab_echoschuetze: 'kiter',
  ab_schwerkraftweber: 'caster', ab_spaltrufer: 'summoner', ab_nachbild: 'assassin', ab_kettenschlepper: 'charger',
  ab_implosionskeim: 'bomber',
};
const MIN_STAGE: Record<string, number> = {
  ab_splitterling: 1, ab_leerenklinge: 1, ab_kristallhueter: 1, ab_echoschuetze: 1, ab_implosionskeim: 1,
  ab_schwerkraftweber: 2, ab_spaltrufer: 2, ab_nachbild: 2, ab_kettenschlepper: 2,
};
const HAZARDS = ['hz_distortion', 'hz_gravity_shift', 'hz_teleport_field', 'hz_shifting_arena', 'hz_void_edge', 'hz_echo_zone'];
const PROPS = [
  'ab_crystal_spire', 'ab_crystal_cluster', 'ab_chain_link_giant', 'ab_chain_bridge', 'ab_ruin_arch_floating',
  'ab_ruin_wall_tilted', 'ab_mirror_slab', 'ab_mirror_broken', 'ab_rift_tear', 'ab_void_lantern', 'ab_anchor_ring',
  'ab_floating_rock', 'ab_pulpit_rail', 'ab_song_pipes', 'ab_statue_inverted', 'ab_stair_fragment', 'ab_bundring_pile',
  'ab_gravity_pylon', 'ab_echo_bell', 'ab_debris_drift',
];
const BOSS_ATTACKS_FROM_BRIEF = [
  'versstrahl', 'klangring', 'widerhall', 'zitat_wurzel', 'zitat_glut', 'zitat_flut', 'zitat_frost', 'zitat_sand',
  'schweigen', 'leerensturz', 'schwerkraftwechsel', 'schlussvers', 'stimmen_der_spieler',
];

// ── vocabularies ─────────────────────────────────────────────────────────────────────────────────────────────
const ID_RE = /^[a-z][a-z0-9_]*$/;
const ELEMENTS = 'physical|fire|frost|lightning|poison|shadow|holy|soul|arcane|nature|blood|void|sand|water|lava';
const VFX_RE = new RegExp(`^(hit|explosion|cast|burst|nova|slash|pillar|beam|chain|aura|spawn|death|heal|shield|levelup|pickup|teleport|shatter|ground_crack)(_(${ELEMENTS}))?(_[a-z0-9]+)?$`);
const PROJ_VISUAL_RE = new RegExp(`^(bolt|orb|arrow|shard|skull|wave|lob|blade|spear|seed|beam)(_(${ELEMENTS}))?(_[a-z0-9]+)?$`);
const ZONE_VISUAL_RE = new RegExp(`^(field|circle|cloud|storm|trap|aura|wall|rune|pool)(_(${ELEMENTS}))?(_[a-z0-9]+)?$`);
const TELEGRAPHS = ['circle', 'cone', 'line', 'ring', 'rect', 'none'];
const AI_ARCHETYPES = ['chaser', 'charger', 'kiter', 'caster', 'summoner', 'assassin', 'guardian', 'leaper', 'bomber', 'turret', 'burrower', 'support', 'boss'];
const REUSABLE_MECHANICS = ['rune_channel', 'soul_tether', 'split_soak', 'add_waves', 'arena_hazard_cycle', 'weak_point'];
const GENERIC_HAZARD_SCRIPTS = [
  'periodic_zone', 'eruption', 'current', 'quicksand', 'snare', 'darkness', 'cloud', 'tile_toggle', 'collapse', 'teleporter',
  'gravity_well', 'electrified_water', 'random_strike', 'slippery', 'freezing',
];

const isBoss = (e: EnemyDef | BossDef): e is BossDef => 'phases' in e;
const allAttacks = (): { owner: EnemyDef | BossDef; atk: EnemyAttackDef }[] =>
  AB_ALL_ENEMY_DEFS.flatMap((owner) => owner.attacks.map((atk) => ({ owner, atk })));
const text = (s: unknown): boolean => typeof s === 'string' && s.trim().length >= 3;
/** Typical ASCII transliterations of ä/ö/ü/ß that must not appear in player-facing German text. */
const TRANSLIT_RE = /(fuer|ueber|zurueck|waehrend|koenn|moegl|muess|haelft|waecht|hueter|schuetz|stoess|stuerz|faehig|gegenue|naeh|hoeh|grösse|groesse|schliess|heisst|weiss\b|laeuft|zuege|kaempf|schlaeg|zerstoer|loes|rueck|kuerz|laeng|staerk|schwaech|anfaell|verstaerk|wuerd|truemm|gebaer|oeffn)/i;

/** Collects every string stored under one of `keys` anywhere inside `root`. */
function collect(root: unknown, keys: readonly string[], out: string[] = []): string[] {
  if (Array.isArray(root)) for (const v of root) collect(v, keys, out);
  else if (root && typeof root === 'object') {
    for (const [k, v] of Object.entries(root)) {
      if (keys.includes(k) && typeof v === 'string') out.push(v);
      else collect(v, keys, out);
    }
  }
  return out;
}
function iconOk(icon: string): boolean {
  const [glyph, tint] = icon.split(':');
  if (!(ICON_GLYPHS as readonly string[]).includes(glyph ?? '')) return false;
  return tint === undefined || tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint);
}
const EVERYTHING = [AB_ALL_ENEMY_DEFS, AB_ENEMY_PROJECTILES, AB_ENEMY_ZONES, AB_HAZARDS, AB_PROPS, AB_BOONS, AB_MODIFIERS, AB_BOON_PROJECTILES, AB_REGION];

describe('abgrund: ids and registration', () => {
  it('roster matches REGION_BRIEFS exactly', () => {
    expect(AB_ENEMIES.map((e) => e.id).sort()).toEqual([...ROSTER].sort());
    expect(AB_WARDENS.map((e) => e.id)).toEqual(WARDENS);
    expect(BOSS_STIMME_DER_LEERE.id).toBe(BOSS);
    expect(AB_BOSSES.map((b) => b.id)).toEqual([...WARDENS, BOSS]);
    for (const e of AB_ENEMIES) {
      expect(e.category, e.id).toBe(CATEGORY[e.id]);
      expect(e.ai.archetype, e.id).toBe(ARCHETYPE[e.id]);
      expect(e.minStage, e.id).toBe(MIN_STAGE[e.id]);
    }
  });

  it('ids are unique, ASCII lower_snake and correctly prefixed', () => {
    const groups: [string, { id: string }[], RegExp][] = [
      ['enemies', AB_ENEMIES, /^ab_(?!mb_)/],
      ['aux enemies', AB_AUX_ENEMIES, /^ab_(?!mb_)/],
      ['wardens', AB_WARDENS, /^ab_mb_/],
      ['boss', [BOSS_STIMME_DER_LEERE], /^boss_/],
      ['projectiles', [...AB_ENEMY_PROJECTILES, ...AB_BOON_PROJECTILES], /^ab_/],
      ['zones', AB_ENEMY_ZONES, /^ab_/],
      ['hazards', AB_HAZARDS, /^hz_/],
      ['props', AB_PROPS, /^ab_/],
      ['boons', AB_BOONS, /^boon_ab_/],
      ['modifiers', AB_MODIFIERS, /^mod_ab_/],
      ['expeditions', AB_EXPEDITIONS, /^ab_exp[123]$/],
    ];
    for (const [name, defs, prefix] of groups) {
      const ids = defs.map((d) => d.id);
      expect(new Set(ids).size, `${name} unique`).toBe(ids.length);
      for (const id of ids) {
        expect(id, name).toMatch(ID_RE);
        expect(id, name).toMatch(prefix);
      }
    }
    for (const e of AB_ALL_ENEMY_DEFS) {
      expect(e.model, e.id).toBe(e.id);
      expect(e.region, e.id).toBe('abgrund');
      const atkIds = e.attacks.map((a) => a.id);
      expect(new Set(atkIds).size, `${e.id} attack ids unique`).toBe(atkIds.length);
      for (const id of atkIds) expect(id, e.id).toMatch(ID_RE);
    }
  });

  it('everything is registered in the DB by importing the two index modules', () => {
    for (const e of AB_ALL_ENEMY_DEFS) expect(DB.enemies.get(e.id)).toBe(e);
    for (const p of [...AB_ENEMY_PROJECTILES, ...AB_BOON_PROJECTILES]) expect(DB.projectiles.get(p.id)).toBe(p);
    for (const z of AB_ENEMY_ZONES) expect(DB.zones.get(z.id)).toBe(z);
    for (const h of AB_HAZARDS) expect(DB.hazards.get(h.id)).toBe(h);
    for (const p of AB_PROPS) expect(DB.props.get(p.id)).toBe(p);
    for (const b of AB_BOONS) expect(DB.boons.get(b.id)).toBe(b);
    for (const m of AB_MODIFIERS) expect(DB.modifiers.get(m.id)).toBe(m);
    expect(DB.regions.get('abgrund')).toBe(AB_REGION);
  });
});

describe('abgrund: enemies', () => {
  it('stats sit inside the ballparks', () => {
    const between = (v: number, lo: number, hi: number, what: string) => {
      expect(v, what).toBeGreaterThanOrEqual(lo);
      expect(v, what).toBeLessThanOrEqual(hi);
    };
    for (const e of AB_ENEMIES) {
      const w = (s: string) => `${e.id}.${s}`;
      switch (e.category) {
        case 'swarmer':
          between(e.hp, 45, 70, w('hp')); between(e.damage, 8, 12, w('damage')); between(e.speed, 4.5, 5.5, w('speed')); expect(e.threat).toBe(1);
          break;
        case 'melee':
          between(e.hp, 110, 150, w('hp')); between(e.damage, 14, 18, w('damage')); expect(e.threat).toBe(2);
          break;
        case 'ranged':
        case 'caster':
          between(e.hp, 80, 110, w('hp')); between(e.damage, 14, 20, w('damage')); between(e.threat, 2, 3, w('threat'));
          break;
        case 'armored':
          between(e.hp, 220, 300, w('hp')); between(e.armor, 60, 120, w('armor')); expect(e.threat).toBe(4);
          break;
        case 'assassin':
          between(e.hp, 100, 130, w('hp')); between(e.damage, 22, 28, w('damage')); expect(e.threat).toBe(3);
          break;
        case 'summoner':
        case 'support':
          between(e.hp, 120, 170, w('hp')); between(e.threat, 3, 4, w('threat'));
          break;
        case 'brute':
          between(e.hp, 420, 560, w('hp')); between(e.damage, 26, 34, w('damage')); expect(e.threat).toBe(6);
          break;
        case 'bomber':
          between(e.hp, 45, 110, w('hp')); between(e.threat, 1, 3, w('threat'));
          break;
        default:
          throw new Error(`unexpected category ${e.category}`);
      }
      expect(e.xp, w('xp')).toBe(e.threat * 12);
    }
    for (const b of AB_WARDENS) {
      // measured in complete bot fights (tests/unit/sim/regions/abgrund/bosses.test.ts): the first draft fell in about a minute
      between(b.hp, 4000, 5200, `${b.id}.hp`);
      expect(b.category).toBe('miniboss');
    }
    between(BOSS_STIMME_DER_LEERE.hp, 7000, 9500, 'boss hp');
    expect(BOSS_STIMME_DER_LEERE.category).toBe('boss');
    for (const b of AB_BOSSES) expect(b.xp, b.id).toBe(b.threat * 12);
    for (const e of AB_ALL_ENEMY_DEFS) {
      expect(AI_ARCHETYPES, e.id).toContain(e.ai.archetype);
      expect(e.radius, e.id).toBeGreaterThan(0.2);
      expect(e.radius, e.id).toBeLessThanOrEqual(2);
      expect(e.scale, e.id).toBeGreaterThan(0.4);
      expect(e.scale, e.id).toBeLessThanOrEqual(4);
      expect(e.speed, e.id).toBeLessThan(6);
      for (const [dtype, v] of Object.entries(e.resist ?? {})) {
        expect(DAMAGE_TYPES, e.id).toContain(dtype);
        // Region enemyMods add up to +0.3 on top; the total must stay below the 0.75 cap.
        expect(v, `${e.id}.resist.${dtype}`).toBeLessThanOrEqual(0.5);
        expect(v, `${e.id}.resist.${dtype}`).toBeGreaterThanOrEqual(-0.5);
      }
      for (const s of e.statusImmune ?? []) expect(STATUS_IDS, e.id).toContain(s);
      for (const v of Object.values(e.ai.params ?? {})) expect(Number.isFinite(v), e.id).toBe(true);
    }
  });

  it('attacks are complete, valid and fair', () => {
    const patterns = new Set<string>([...AB_LIBRARY_PATTERNS, ...AB_CUSTOM_PATTERNS]);
    for (const { owner, atk } of allAttacks()) {
      const w = `${owner.id}.${atk.id}`;
      expect(patterns.has(atk.pattern), `${w} pattern ${atk.pattern}`).toBe(true);
      expect(ANIM_IDS as readonly string[], w).toContain(atk.anim);
      expect(DAMAGE_TYPES, w).toContain(atk.dtype);
      expect(atk.cooldown, w).toBeGreaterThan(0);
      expect(atk.range[0], w).toBeLessThanOrEqual(atk.range[1]);
      expect(atk.range[0], w).toBeGreaterThanOrEqual(0);
      expect(atk.recover, w).toBeGreaterThanOrEqual(0);
      expect(atk.dmg, w).toBeGreaterThanOrEqual(0);
      expect(atk.dmg, w).toBeLessThanOrEqual(3);
      // every attack that hurts is telegraphed long enough to dash
      if (atk.dmg > 0) expect(atk.windup, `${w} windup`).toBeGreaterThanOrEqual(0.45);
      else expect(atk.windup, `${w} windup`).toBeGreaterThan(0);
      expect(TELEGRAPHS, w).toContain(atk.telegraph);
      if (atk.dmg > 0 && atk.telegraph === 'none') {
        // only bespoke patterns may draw their own telegraph
        expect(atk.pattern.startsWith('ab_'), `${w} needs a telegraph`).toBe(true);
      }
      expect(Object.keys(atk.params).length, `${w} params`).toBeGreaterThan(0);
      for (const [k, v] of Object.entries(atk.params)) expect(Number.isFinite(v), `${w}.${k}`).toBe(true);
      if (atk.status) {
        expect(STATUS_IDS, w).toContain(atk.status.id);
        expect(atk.status.chance, w).toBeGreaterThan(0);
        expect(atk.status.chance, w).toBeLessThanOrEqual(1);
      }
      expect(atk.vfx, w).toBeTruthy();
      expect(atk.audio, w).toMatch(/^sfx_(ab|boss)_[a-z0-9_]+$/);
      expect(text(atk.name), `${w} name`).toBe(true);
      if (atk.minDifficulty !== undefined) expect([1, 2, 3, 4], w).toContain(atk.minDifficulty);
    }
    // bosses' big hits get 0.9–1.6 s (or longer for arena spells)
    for (const b of AB_BOSSES) {
      for (const atk of b.attacks) if (atk.dmg >= 1.2) expect(atk.windup + (atk.params.delay ?? 0), `${b.id}.${atk.id}`).toBeGreaterThanOrEqual(0.9);
    }
  });

  it('declared pattern / script lists match what the data uses', () => {
    const used = new Set(allAttacks().map((a) => a.atk.pattern));
    for (const p of AB_CUSTOM_PATTERNS) {
      expect(p).toMatch(/^ab_/);
      expect(used.has(p), `custom pattern ${p} unused`).toBe(true);
    }
    for (const p of AB_LIBRARY_PATTERNS) expect(used.has(p), `library pattern ${p} unused`).toBe(true);
    expect(used.size).toBe(AB_LIBRARY_PATTERNS.length + AB_CUSTOM_PATTERNS.length);

    const scripts = new Set<string>();
    const walk = (v: unknown): void => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') {
        const o = v as Record<string, unknown>;
        if (o.op === 'script' && typeof o.id === 'string') scripts.add(o.id);
        Object.values(o).forEach(walk);
      }
    };
    walk(AB_ALL_ENEMY_DEFS);
    expect([...scripts].sort()).toEqual([...AB_ENEMY_EFFECT_SCRIPTS].sort());
    const worldScripts = new Set<string>();
    scripts.clear();
    walk([AB_PROPS, AB_BOONS]);
    scripts.forEach((s) => worldScripts.add(s));
    for (const m of AB_MODIFIERS) if (m.script) worldScripts.add(m.script);
    expect([...worldScripts].sort()).toEqual([...AB_WORLD_SCRIPTS].sort());
  });

  it('no two enemies share the same attack set', () => {
    const sigs = AB_ALL_ENEMY_DEFS.map((e) => e.attacks.map((a) => a.pattern).sort().join('+'));
    expect(new Set(sigs).size).toBe(sigs.length);
    for (const e of AB_ENEMIES) expect(e.attacks.length, e.id).toBeGreaterThanOrEqual(1);
    // at least one bespoke or signature trait per roster member keeps the roster varied
    const firstPatterns = AB_ENEMIES.map((e) => `${e.category}:${e.attacks[0]?.pattern}`);
    expect(new Set(firstPatterns).size).toBe(firstPatterns.length);
  });

  it('projectile / zone / summon references resolve inside the region modules', () => {
    const projIds = new Set([...AB_ENEMY_PROJECTILES, ...AB_BOON_PROJECTILES].map((p) => p.id));
    const zoneIds = new Set(AB_ENEMY_ZONES.map((z) => z.id));
    const enemyIds = new Set(AB_ALL_ENEMY_DEFS.map((e) => e.id));
    const usedProj = new Set<string>();
    const usedZones = new Set<string>();
    for (const { owner, atk } of allAttacks()) {
      const w = `${owner.id}.${atk.id}`;
      if (atk.proj) { expect(projIds.has(atk.proj), `${w} proj ${atk.proj}`).toBe(true); usedProj.add(atk.proj); }
      if (atk.zone) { expect(zoneIds.has(atk.zone), `${w} zone ${atk.zone}`).toBe(true); usedZones.add(atk.zone); }
      if (atk.summon) expect(enemyIds.has(atk.summon), `${w} summon ${atk.summon}`).toBe(true);
      if (atk.chain) expect(owner.attacks.some((a) => a.id === atk.chain && a.id !== atk.id), `${w} chain ${atk.chain}`).toBe(true);
      if (atk.pattern === 'summon') expect(atk.summon, w).toBeTruthy();
      if (['shot', 'spread', 'burst', 'spiral', 'mortar'].includes(atk.pattern)) expect(atk.proj, w).toBeTruthy();
    }
    for (const p of collect([AB_BOONS, AB_PROPS, AB_ALL_ENEMY_DEFS], ['proj'])) { expect(projIds.has(p), p).toBe(true); usedProj.add(p); }
    for (const z of collect([AB_BOONS, AB_PROPS], ['zone'])) expect(zoneIds.has(z), z).toBe(true);
    for (const id of projIds) expect(usedProj.has(id), `projectile ${id} unused`).toBe(true);
    for (const id of zoneIds) expect(usedZones.has(id), `zone ${id} unused`).toBe(true);
    for (const p of [...AB_ENEMY_PROJECTILES, ...AB_BOON_PROJECTILES]) {
      expect(p.visual, p.id).toMatch(PROJ_VISUAL_RE);
      expect(p.speed * p.lifetime, `${p.id} reach`).toBeGreaterThan(3);
    }
    for (const z of AB_ENEMY_ZONES) {
      expect(z.visual, z.id).toMatch(ZONE_VISUAL_RE);
      expect(z.tickInterval, z.id).toBeGreaterThan(0);
      expect(text(z.name), z.id).toBe(true);
    }
    for (const s of collect(EVERYTHING, ['status'])) expect(STATUS_IDS as readonly string[], s).toContain(s);
    // aux defs never enter the spawn budget
    for (const a of AB_AUX_ENEMIES) {
      expect(a.tags, a.id).toContain('aux');
      expect(AB_REGION.enemies.map((e) => e.id)).not.toContain(a.id);
    }
  });

  it('vfx ids follow the grammar or are declared as custom', () => {
    const custom = new Set<string>(AB_CUSTOM_VFX);
    const used = collect(EVERYTHING, ['vfx', 'fx']);
    expect(used.length).toBeGreaterThan(50);
    for (const id of used) expect(custom.has(id) || VFX_RE.test(id), `vfx ${id}`).toBe(true);
    for (const id of custom) expect(used.includes(id), `custom vfx ${id} unused`).toBe(true);
  });
});

describe('abgrund: bosses', () => {
  it('phases reference existing attacks, mechanics, music and arena states', () => {
    const mechanics = new Set<string>([...AB_CUSTOM_MECHANICS, ...AB_REUSED_MECHANICS]);
    const usedMechanics = new Set<string>();
    const usedScripts = new Set<string>();
    for (const b of AB_BOSSES) {
      const ids = new Set(b.attacks.map((a) => a.id));
      const short = b.id.replace(/^boss_|^ab_mb_/, '');
      const arenaStates: readonly string[] = AB_ARENAS[b.arena as keyof typeof AB_ARENAS];
      expect(b.arena, b.id).toBe(`arena_${short}`);
      expect(arenaStates, b.id).toBeDefined();
      expect(b.trophy, b.id).toBe(`trophy_${short}`);
      expect(b.phases[0]?.hpBelow, b.id).toBe(1);
      expect(b.enrageAfter, b.id).toBeGreaterThanOrEqual(180);
      expect(b.attacks.filter((a) => a.pattern === 'enrage').length, `${b.id} enrage attack`).toBe(1);
      expect(text(b.title) && text(b.lore) && text(b.voiceProfile), b.id).toBe(true);
      const inPhases = new Set<string>();
      b.phases.forEach((ph, i) => {
        const w = `${b.id} phase ${i + 1}`;
        expect(text(ph.name), w).toBe(true);
        if (i > 0) expect(ph.hpBelow, w).toBeLessThan(b.phases[i - 1]!.hpBelow);
        expect(ph.attacks.length, w).toBeGreaterThanOrEqual(4);
        for (const a of ph.attacks) { expect(ids.has(a), `${w} attack ${a}`).toBe(true); inPhases.add(a); }
        expect(new Set(ph.attacks).size, w).toBe(ph.attacks.length);
        expect(ph.mechanics?.length, w).toBeGreaterThanOrEqual(1);
        for (const m of ph.mechanics ?? []) {
          expect(mechanics.has(m), `${w} mechanic ${m}`).toBe(true);
          usedMechanics.add(m);
          // every mechanic carries its tunables in this phase
          const mp = ph.mechanicParams?.[m];
          expect(mp && Object.keys(mp).length, `${w} mechanicParams.${m}`).toBeGreaterThan(0);
          for (const v of Object.values(mp ?? {})) expect(Number.isFinite(v), `${w} ${m}`).toBe(true);
        }
        for (const m of Object.keys(ph.mechanicParams ?? {})) expect(ph.mechanics, `${w} params for inactive mechanic ${m}`).toContain(m);
        expect(ph.music, w).toBe(`music_boss_${short}_p${i + 1}`);
        expect(arenaStates, w).toContain(ph.arenaState);
        if (ph.onEnter?.announce !== undefined) expect(text(ph.onEnter.announce), w).toBe(true);
        if (ph.onEnter?.script) usedScripts.add(ph.onEnter.script);
        // a phase must have something to do on the base difficulty
        const base = ph.attacks.map((a) => b.attacks.find((x) => x.id === a)!).filter((a) => !a.minDifficulty && !a.ngPlus);
        expect(base.length, `${w} base attacks`).toBeGreaterThanOrEqual(4);
      });
      // every non-enrage attack is used by at least one phase
      for (const a of b.attacks) if (a.pattern !== 'enrage') expect(inPhases.has(a.id), `${b.id}.${a.id} unused`).toBe(true);
      expect(b.attacks.some((a) => a.minDifficulty === 2), `${b.id} order-2 attack`).toBe(true);
      expect(b.attacks.some((a) => a.minDifficulty === 3), `${b.id} order-3 attack`).toBe(true);
      expect(b.attacks.some((a) => a.ngPlus), `${b.id} ng+ attack`).toBe(true);
    }
    expect([...usedMechanics].sort()).toEqual([...mechanics].sort());
    for (const m of AB_REUSED_MECHANICS) expect(REUSABLE_MECHANICS).toContain(m);
    for (const m of AB_CUSTOM_MECHANICS) expect(m).toMatch(/^ab_/);
    expect([...usedScripts].sort()).toEqual([...AB_PHASE_SCRIPTS].sort());
  });

  it('seal wardens have two phases each', () => {
    // the pre-fight dialog plays inside the intro cutscene, a separate introDialog would repeat it
    expect(AB_WARDENS.map((b) => b.introCutscene)).toEqual(AB_WARDENS.map((b) => `cs_${b.id}_intro`));
    expect(AB_WARDENS.every((b) => b.introDialog === undefined)).toBe(true);
    // co-op mechanics with a solo fallback
    expect(AB_WARDENS[0]!.phases[1]!.mechanicParams?.ab_gemeinsam_loesen?.splitSoloSharePct).toBe(0.5);
    expect(AB_WARDENS[1]!.phases[0]!.mechanicParams?.ab_ueber_kreuz?.soloEchoDmgPct).toBe(0.5);
    for (const b of AB_WARDENS) {
      expect(b.phases.length, b.id).toBe(2);
      expect(b.phases[1]?.hpBelow, b.id).toBe(0.5);
      expect(b.attacks.length, b.id).toBeGreaterThanOrEqual(8);
    }
  });

  it('the main boss fulfils the brief', () => {
    const b = BOSS_STIMME_DER_LEERE;
    expect(b.phases.length).toBeGreaterThanOrEqual(3);
    expect(b.phases.map((p) => p.hpBelow)).toEqual([1, 0.65, 0.3]);
    expect(b.phases.map((p) => p.name)).toEqual(['Der Vers', 'Stimmen', 'Das Schweigen']);
    const ids = b.attacks.map((a) => a.id);
    for (const id of BOSS_ATTACKS_FROM_BRIEF) expect(ids, id).toContain(id);
    expect(new Set(b.attacks.map((a) => a.pattern)).size).toBeGreaterThanOrEqual(8);
    // mandatory co-op mechanic in every phase, triggered at 80 / 50 / 20 %
    for (const p of b.phases) {
      expect(p.mechanics).toContain('ab_zweistimmig');
      expect(p.attacks).toContain('schlussvers');
    }
    const vers = b.attacks.find((a) => a.id === 'schlussvers')!;
    expect([vers.params.t1, vers.params.t2, vers.params.t3]).toEqual([0.8, 0.5, 0.2]);
    expect(vers.windup).toBe(7);
    for (const p of b.phases) {
      const zs = p.mechanicParams?.ab_zweistimmig;
      expect(zs?.crystalWindow).toBe(2);
      expect(zs?.muteDuration).toBe(6);
      expect(zs?.soloEchoHold).toBe(20); // solo fallback: Seelenecho
    }
    expect(b.introDialog).toBeUndefined(); // plays inside cs_boss_stimme_der_leere_intro
    // phase gating of the brief's table
    const quotes = ['zitat_wurzel', 'zitat_glut', 'zitat_flut', 'zitat_frost', 'zitat_sand'];
    for (const q of quotes) {
      expect(b.phases[0]!.attacks).not.toContain(q);
      expect(b.phases[1]!.attacks).toContain(q);
      expect(b.phases[2]!.attacks).toContain(q);
    }
    for (const a of ['schweigen', 'leerensturz', 'schwerkraftwechsel']) {
      expect(b.phases[0]!.attacks).not.toContain(a);
      expect(b.phases[1]!.attacks).not.toContain(a);
      expect(b.phases[2]!.attacks).toContain(a);
    }
    expect(b.attacks.find((a) => a.id === 'stimmen_der_spieler')?.ngPlus).toBe(true);
    // narrative rule: phase III has no words
    expect(b.phases[2]!.onEnter?.announce).toBeUndefined();
    expect(text(b.phases[1]!.onEnter?.announce)).toBe(true);
    expect(b.introCutscene).toBe('cs_boss_stimme_der_leere_intro');
    expect(b.deathCutscene).toBe('cs_boss_stimme_der_leere_death');
    expect(b.trophy).toBe('trophy_stimme_der_leere');
    expect(b.arena).toBe('arena_stimme_der_leere');
  });
});

describe('abgrund: region and world', () => {
  it('RegionDef is consistent', () => {
    const r = AB_REGION;
    expect(r.id).toBe('abgrund');
    expect(r.order).toBe(6);
    expect(r.roomGen).toBe('gen_abgrund');
    expect(r.themes).toEqual(['ab_rand', 'ab_schwebende_ruinen', 'ab_kettengrube', 'ab_spiegelhalle', 'ab_kanzel']);
    expect(r.enemies.map((e) => e.id).sort()).toEqual([...ROSTER].sort());
    for (const e of r.enemies) expect(e.weight, e.id).toBeGreaterThan(0);
    expect(r.minibosses).toEqual(WARDENS);
    expect(r.boss).toBe(BOSS);
    expect([...r.hazards].sort()).toEqual([...HAZARDS].sort());
    for (const h of r.hazards) expect(AB_HAZARDS.some((d) => d.id === h), h).toBe(true);
    expect(r.materials).toEqual(['mat_ab_leerensplitter', 'mat_ab_rissgewebe']);
    expect(r.unlockFlag).toBe('region_abgrund_unlocked');
    expect(r.music).toEqual({ explore: 'music_ab_explore', combat: 'music_ab_combat', elite: 'music_ab_elite' });
    expect(r.ambience).toBe('ambient_ab');
    expect(r.color).toBe('#1a0f24');
    expect(iconOk(r.icon)).toBe(true);
    expect(r.weather).toContain('void_drift');
    expect(r.mechanics.length).toBe(4);
    expect(r.enemyMods).toEqual([
      { stat: 'res_shadow', op: 'add', value: 0.3 },
      { stat: 'res_arcane', op: 'add', value: 0.2 },
      { stat: 'res_holy', op: 'add', value: -0.25 },
    ]);
    expect(r.levels[0]).toBeLessThan(r.levels[1]);
  });

  it('story expeditions follow the flag chain of the story bible', () => {
    expect(AB_REGION.expeditions).toBe(AB_EXPEDITIONS);
    expect(AB_EXPEDITIONS.map((e) => e.id)).toEqual(['ab_exp1', 'ab_exp2', 'ab_exp3']);
    expect(AB_EXPEDITIONS.map((e) => e.layers)).toEqual([8, 10, 11]);
    expect(AB_EXPEDITIONS.map((e) => e.finale)).toEqual(['miniboss', 'miniboss', 'boss']);
    expect(AB_EXPEDITIONS.map((e) => e.finaleEnemy)).toEqual([...WARDENS, BOSS]);
    expect(AB_EXPEDITIONS.map((e) => e.storyBeats)).toEqual([['sb_ab_1', 'sb_ab_2'], ['sb_ab_3', 'sb_ab_4'], ['sb_ab_5', 'sb_ab_6']]);
    AB_EXPEDITIONS.forEach((e, i) => {
      const n = i + 1;
      expect(e.completeFlag).toBe(`exp_ab_exp${n}_done`);
      expect(e.requiresFlag).toBe(i === 0 ? AB_REGION.unlockFlag : AB_EXPEDITIONS[i - 1]!.completeFlag);
      expect(e.introCutscene).toBe(`cs_ab_exp${n}_intro`);
      expect(e.outroCutscene).toBe(`cs_ab_exp${n}_outro`);
      expect(e.mainQuest).toBe(`mq_ab_${n}`);
      expect(e.enemyLevel).toBeGreaterThanOrEqual(42);
      expect(e.enemyLevel).toBeLessThanOrEqual(50);
      expect(e.enemyLevel).toBeLessThanOrEqual(AB_REGION.levels[1]);
      if (i > 0) expect(e.enemyLevel).toBeGreaterThan(AB_EXPEDITIONS[i - 1]!.enemyLevel);
      expect(text(e.name) && text(e.desc), e.id).toBe(true);
      // the finale enemy may appear in this stage
      expect(DB.enemies.get(e.finaleEnemy).minStage ?? 1).toBeLessThanOrEqual(n);
    });
  });

  it('hazards are complete', () => {
    expect(AB_HAZARDS.map((h) => h.id).sort()).toEqual([...HAZARDS].sort());
    const scripts = new Set<string>([...AB_HAZARD_SCRIPTS.reused, ...AB_HAZARD_SCRIPTS.custom]);
    for (const h of AB_HAZARDS) {
      expect(scripts.has(h.script), `${h.id} script ${h.script}`).toBe(true);
      expect(Object.keys(h.params).length, h.id).toBeGreaterThanOrEqual(4);
      for (const v of Object.values(h.params)) expect(Number.isFinite(v), h.id).toBe(true);
      expect(h.visual, h.id).toBeTruthy();
      if (h.dtype) expect(DAMAGE_TYPES, h.id).toContain(h.dtype);
    }
    for (const s of AB_HAZARD_SCRIPTS.reused) expect(GENERIC_HAZARD_SCRIPTS).toContain(s);
    for (const s of AB_HAZARD_SCRIPTS.custom) expect(s).toMatch(/^ab_/);
    expect(new Set(AB_HAZARDS.map((h) => h.script)).size).toBe(scripts.size);
  });

  it('props match the region kit', () => {
    expect(AB_PROPS.map((p) => p.id).sort()).toEqual([...PROPS].sort());
    expect(AB_PROPS.length).toBeGreaterThanOrEqual(16);
    for (const p of AB_PROPS) {
      expect(p.visual, p.id).toBe(p.id);
      expect(p.region, p.id).toBe('abgrund');
      expect(p.radius, p.id).toBeGreaterThanOrEqual(0);
      expect(p.radius, p.id).toBeLessThanOrEqual(2);
      if (p.tall) expect(p.radius, `${p.id} tall props block`).toBeGreaterThan(0);
      if (p.destructible) {
        expect(p.destructible.hp, p.id).toBeGreaterThan(0);
        expect(p.destructible.onDestroy?.length, p.id).toBeGreaterThan(0);
        if (p.destructible.loot) expect(p.destructible.loot, p.id).toMatch(/^loot_/);
      }
    }
    const decoration = ['ab_chain_bridge', 'ab_rift_tear', 'ab_bundring_pile', 'ab_debris_drift'];
    for (const p of AB_PROPS) expect(p.radius === 0, p.id).toBe(decoration.includes(p.id));
    const destructibles = AB_PROPS.filter((p) => p.destructible).map((p) => p.id).sort();
    expect(destructibles).toEqual(['ab_crystal_cluster', 'ab_gravity_pylon', 'ab_song_pipes']);
    expect(AB_PROPS.filter((p) => p.destructible?.loot || p.destructible?.explodes).length).toBeGreaterThanOrEqual(2);
    expect(AB_PROPS.filter((p) => p.tall).length).toBeGreaterThanOrEqual(6);
    for (const id of Object.keys(AB_PROP_TRAITS)) expect(PROPS, id).toContain(id);
  });

  it('boons are real bundles and modifiers are complete', () => {
    expect(AB_BOONS.length).toBeGreaterThanOrEqual(6);
    expect(AB_BOONS.length).toBeLessThanOrEqual(8);
    const ids = new Set(AB_BOONS.map((b) => b.id));
    const flags = new Set<string>();
    for (const b of AB_BOONS) {
      expect(iconOk(b.icon), `${b.id} icon ${b.icon}`).toBe(true);
      expect(text(b.name) && text(b.desc), b.id).toBe(true);
      const behaviour = (b.bundle.triggers?.length ?? 0) + (b.bundle.abilityMods?.length ?? 0) + (b.bundle.flags?.length ?? 0);
      expect(behaviour, `${b.id} is more than stats`).toBeGreaterThan(0);
      if (b.duoWith) {
        expect(ids.has(b.duoWith), b.id).toBe(true);
        expect(AB_BOONS.find((x) => x.id === b.duoWith)?.duoWith, b.id).toBe(b.id);
      }
      for (const t of b.bundle.triggers ?? []) {
        expect(t.id, b.id).toMatch(/^boon_ab_/);
        expect(t.effects.length, b.id).toBeGreaterThan(0);
      }
      for (const f of b.bundle.flags ?? []) flags.add(f);
    }
    expect([...flags].sort()).toEqual([...AB_BUNDLE_FLAGS].sort());
    expect(AB_BOONS.filter((b) => b.bundle.triggers?.length).length).toBeGreaterThanOrEqual(6);
    const byTag = AB_BOONS.flatMap((b) => b.bundle.abilityMods ?? []).filter((m) => /^(tag|slot):/.test(m.ability));
    expect(byTag.length).toBeGreaterThanOrEqual(4);
    for (const m of byTag) expect(['cooldown', 'cost', 'windup', 'recover', 'range', 'charges']).toContain(m.param);
    const triggerIds = AB_BOONS.flatMap((b) => (b.bundle.triggers ?? []).map((t) => t.id));
    expect(new Set(triggerIds).size).toBe(triggerIds.length);

    expect(AB_MODIFIERS.length).toBe(2);
    for (const m of AB_MODIFIERS) {
      expect(iconOk(m.icon), `${m.id} icon`).toBe(true);
      expect(text(m.name) && text(m.desc), m.id).toBe(true);
      expect(m.risk, m.id).toBeGreaterThan(0);
      expect(m.risk, m.id).toBeLessThanOrEqual(0.5);
      expect(m.script, m.id).toMatch(/^ab_mod_/);
    }
  });
});

describe('abgrund: German texts', () => {
  it('no player-facing text is empty and umlauts are real', () => {
    const texts: [string, string | undefined][] = [];
    for (const e of AB_ALL_ENEMY_DEFS) texts.push([`${e.id}.name`, e.name], [`${e.id}.desc`, e.desc], [`${e.id}.weakness`, e.weakness]);
    for (const b of AB_BOSSES) {
      texts.push([`${b.id}.title`, b.title], [`${b.id}.lore`, b.lore]);
      b.phases.forEach((p, i) => texts.push([`${b.id}.phase${i}`, p.name]));
    }
    for (const h of AB_HAZARDS) texts.push([`${h.id}.name`, h.name], [`${h.id}.desc`, h.desc]);
    for (const b of AB_BOONS) texts.push([`${b.id}.name`, b.name], [`${b.id}.desc`, b.desc]);
    for (const m of AB_MODIFIERS) texts.push([`${m.id}.name`, m.name], [`${m.id}.desc`, m.desc]);
    for (const e of AB_EXPEDITIONS) texts.push([`${e.id}.name`, e.name], [`${e.id}.desc`, e.desc]);
    texts.push(['region.name', AB_REGION.name], ['region.subtitle', AB_REGION.subtitle], ['region.desc', AB_REGION.desc]);
    AB_REGION.mechanics.forEach((m, i) => texts.push([`region.mechanics${i}`, m]));
    for (const [where, t] of texts) {
      expect(text(t), where).toBe(true);
      // no ASCII transliterations of umlauts in player-facing text
      expect(TRANSLIT_RE.test(t!), `${where}: "${t}"`).toBe(false);
    }
    // bestiary texts: every regular enemy has an atmospheric text and a practical hint of at least two sentences in total
    for (const e of AB_ENEMIES) {
      expect(e.desc.length, e.id).toBeGreaterThan(60);
      expect(e.weakness.length, e.id).toBeGreaterThan(40);
    }
  });
});

describe('abgrund: documentation stays in sync with the data', () => {
  const doc = readFileSync(fileURLToPath(new URL('../../../../docs/regions/abgrund.md', import.meta.url)), 'utf8');
  const mentioned = (id: string): boolean => new RegExp(`(^|[^A-Za-z0-9_])${id}([^A-Za-z0-9_]|$)`, 'm').test(doc);

  it('has the three required sections', () => {
    for (const h of ['## Engine-Anforderungen', '## Art-Anforderungen', '## Begegnungsdesign']) expect(doc, h).toContain(`\n${h}\n`);
    expect(doc.match(/^## /gm)?.length).toBe(3);
  });

  it('specifies every script-like id the data references', () => {
    const ids = [
      ...AB_CUSTOM_PATTERNS, ...AB_LIBRARY_PATTERNS, ...AB_CUSTOM_MECHANICS, ...AB_REUSED_MECHANICS, ...AB_PHASE_SCRIPTS,
      ...AB_ENEMY_EFFECT_SCRIPTS, ...AB_WORLD_SCRIPTS, ...AB_HAZARD_SCRIPTS.reused, ...AB_HAZARD_SCRIPTS.custom, ...AB_BUNDLE_FLAGS,
      ...Object.keys(AB_ARENAS), ...Object.values(AB_ARENAS).flat(), ...AB_CUSTOM_VFX, 'gen_abgrund',
      ...AB_REGION.themes, ...AB_REGION.weather, ...AB_REGION.hazards,
      ...AB_ALL_ENEMY_DEFS.map((e) => e.id), ...AB_PROPS.map((p) => p.id), ...AB_MODIFIERS.map((m) => m.id),
    ];
    for (const id of ids) expect(mentioned(id), `doc misses ${id}`).toBe(true);
    // every boss attack is named in the doc (specs or encounter design)
    for (const b of AB_BOSSES) for (const a of b.attacks) expect(mentioned(a.id), `doc misses ${b.id}.${a.id}`).toBe(true);
  });

  it('explains every param key used by attacks, AI and hazards', () => {
    const keys = new Set<string>();
    for (const { atk } of allAttacks()) Object.keys(atk.params).forEach((k) => keys.add(k));
    for (const e of AB_ALL_ENEMY_DEFS) Object.keys(e.ai.params ?? {}).forEach((k) => keys.add(k));
    for (const b of AB_BOSSES) for (const ph of b.phases) for (const mp of Object.values(ph.mechanicParams ?? {})) Object.keys(mp).forEach((k) => keys.add(k));
    for (const h of AB_HAZARDS) Object.keys(h.params).forEach((k) => keys.add(k));
    for (const m of AB_MODIFIERS) Object.keys(m.params ?? {}).forEach((k) => keys.add(k));
    for (const k of keys) expect(mentioned(k), `doc misses param ${k}`).toBe(true);
  });
});
