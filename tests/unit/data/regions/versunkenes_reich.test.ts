/**
 * Self-check of the region content "Das versunkene Königreich" (vr): ids, roster, references, attack fairness,
 * stat ballparks, story wiring and the completeness of the hand-over document docs/regions/versunkenes_reich.md.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BOSS_LETZTER_KOENIG, VR_BOSSES, VR_ENEMIES, VR_PROJECTILES, VR_WARDENS, VR_ZONES } from '../../../../src/data/content/enemies/versunkenes_reich';
import {
  VR_BOONS,
  VR_BOON_PROJECTILES,
  VR_BOON_ZONES,
  VR_EXPEDITIONS,
  VR_HAZARDS,
  VR_MODIFIERS,
  VR_PROPS,
  VR_REGION,
} from '../../../../src/data/content/world/versunkenes_reich';
import { DB } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type { BossDef, EffectOp, EnemyAttackDef, EnemyDef, ModBundle } from '../../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { DAMAGE_TYPES, RARITIES, STATUS_IDS } from '../../../../src/shared/ids';

// ── Expected ids (docs/REGION_BRIEFS.md §3, docs/STORY_BIBLE.md §5 / §16.3) ──────────────────────────────────

const ROSTER: Record<string, { category: string; archetype: string; minStage: number }> = {
  vr_schlickkriecher: { category: 'swarmer', archetype: 'chaser', minStage: 1 },
  vr_ertrunkener_gardist: { category: 'melee', archetype: 'chaser', minStage: 1 },
  vr_muschelritter: { category: 'armored', archetype: 'guardian', minStage: 1 },
  vr_harpunier: { category: 'ranged', archetype: 'kiter', minStage: 1 },
  vr_gezeitenweberin: { category: 'caster', archetype: 'caster', minStage: 2 },
  vr_glockenlaeuter: { category: 'summoner', archetype: 'summoner', minStage: 2 },
  vr_aalschatten: { category: 'assassin', archetype: 'burrower', minStage: 2 },
  vr_korallenkoloss: { category: 'brute', archetype: 'charger', minStage: 2 },
  vr_laternenqualle: { category: 'support', archetype: 'support', minStage: 1 },
};
const WARDEN_IDS = ['vr_mb_gezeitenwaechter', 'vr_mb_ertrunkene_hofdame'];
const BOSS_ID = 'boss_letzter_koenig';
const THEMES = ['vr_kronschleusen', 'vr_ertrunkene_gassen', 'vr_hofgaerten', 'vr_kanalwerk', 'vr_thronhalle'];
const HAZARD_IDS = ['hz_current', 'hz_flood', 'hz_moving_platform', 'hz_electrified_water', 'hz_deep_water'];
const PROP_IDS = [
  'vr_bronze_statue', 'vr_statue_coral', 'vr_column_verdigris', 'vr_column_broken', 'vr_sunglass_lamp', 'vr_sluice_wheel',
  'vr_pipe_conduit', 'vr_boat_wreck', 'vr_fountain_dry', 'vr_bell', 'vr_kelp', 'vr_coral_cluster', 'vr_amphora',
  'vr_treasure_coffer', 'vr_bench_court', 'vr_banner_elar', 'vr_bridge_rail', 'vr_hollow_courtier', 'vr_chandelier_fallen',
  'vr_sunglass_capacitor', 'vr_shell_heap',
];
const KING_BRIEF_ATTACKS = ['zepterstrahl', 'hofknicks', 'erlass', 'kronenklingen', 'flutwelle', 'strudel', 'blitzleitung', 'gnadenstoss', 'ruf', 'ewige_audienz'];

// ── Vocabulary ───────────────────────────────────────────────────────────────────────────────────────────────

const PATTERN_LIBRARY = new Set([
  'melee_arc', 'thrust', 'slam', 'ground_aoe', 'charge', 'leap', 'shot', 'spread', 'burst', 'ring', 'spiral', 'mortar', 'beam', 'breath',
  'wave', 'trail', 'pull', 'push', 'teleport_strike', 'summon', 'heal_allies', 'buff_allies', 'shield_allies', 'mine', 'tether',
  'mark_target', 'sweep', 'enrage', 'line', 'cross',
]);
const NON_DAMAGING_PATTERNS = new Set(['summon', 'heal_allies', 'buff_allies', 'shield_allies', 'enrage', 'vr_open_currents', 'vr_summon']);
const MECHANIC_LIBRARY = new Set(['rune_channel', 'soul_tether', 'split_soak', 'add_waves', 'arena_hazard_cycle', 'weak_point']);
const GENERIC_HAZARD_SCRIPTS = new Set([
  'periodic_zone', 'eruption', 'current', 'quicksand', 'snare', 'darkness', 'cloud', 'tile_toggle', 'collapse', 'teleporter', 'gravity_well',
  'electrified_water', 'random_strike', 'slippery', 'freezing',
]);
const AI_ARCHETYPES = new Set(['chaser', 'charger', 'kiter', 'caster', 'summoner', 'assassin', 'guardian', 'leaper', 'bomber', 'turret', 'burrower', 'support', 'boss']);
const BASE_STATS = [
  'maxHp', 'hpRegen', 'armor', 'resAll', 'power', 'dmgMelee', 'dmgRanged', 'dmgSpell', 'dmgAoe', 'dmgDot', 'dmgBasic', 'dmgSkill',
  'dmgUltimate', 'dmgVsElite', 'dmgVsBoss', 'dmgVsStatus', 'weaponDamage', 'attackSpeed', 'castSpeed', 'critChance', 'critDamage',
  'moveSpeed', 'cdr', 'resourceMax', 'resourceRegen', 'resourceOnHit', 'dashCharges', 'dashCdr', 'lifesteal', 'healPower', 'healTaken',
  'shieldPower', 'statusChance', 'statusDuration', 'areaSize', 'projSpeed', 'projCount', 'range', 'duration', 'minionDamage', 'minionHp',
  'minionCount', 'thorns', 'dodge', 'damageTaken', 'ccResist', 'xpGain', 'goldFind', 'magicFind', 'soulGain', 'ultCharge',
  'potionCharges', 'potionPower', 'reviveSpeed', 'pickupRadius',
];
const STAT_IDS = new Set<string>([...BASE_STATS, ...DAMAGE_TYPES.map((d) => `res_${d}`), ...DAMAGE_TYPES.map((d) => `dmg_${d}`)]);
const TRIGGER_EVENTS = new Set([
  'onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onKill', 'onEliteKill', 'onDamaged', 'onDodge', 'onBlock', 'onShieldBreak', 'onDash',
  'onCast', 'onUltimate', 'onHeal', 'onStatusApplied', 'onLowHp', 'onRoomStart', 'onRoomClear', 'onRevive', 'onAllyDowned', 'onSynergy',
  'onSoulAct', 'onInterval', 'onPotion', 'onSummon', 'onMinionDeath', 'onPickup',
]);
const TELEGRAPHS = new Set(['circle', 'cone', 'line', 'ring', 'rect', 'none']);
const ID_RE = /^[a-z][a-z0-9_]*$/;

const ALL_ENEMIES: (EnemyDef | BossDef)[] = [...VR_ENEMIES, ...VR_BOSSES];
const ALL_PROJECTILES = [...VR_PROJECTILES, ...VR_BOON_PROJECTILES];
const ALL_ZONES = [...VR_ZONES, ...VR_BOON_ZONES];
const PROJ_IDS = new Set(ALL_PROJECTILES.map((p) => p.id));
const ZONE_IDS = new Set(ALL_ZONES.map((z) => z.id));
const ENEMY_IDS = new Set(ALL_ENEMIES.map((e) => e.id));
const DOC = readFileSync(fileURLToPath(new URL('../../../../docs/regions/versunkenes_reich.md', import.meta.url)), 'utf8');

function isBoss(e: EnemyDef | BossDef): e is BossDef {
  return 'phases' in e;
}
function expectUnique(ids: string[], what: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    expect(seen.has(id), `duplicate ${what} id ${id}`).toBe(false);
    expect(id, `${what} id ${id} must be lower_snake ASCII`).toMatch(ID_RE);
    seen.add(id);
  }
}
function expectText(text: string | undefined, where: string, min = 3): void {
  expect(typeof text, `${where} must be a string`).toBe('string');
  expect((text ?? '').trim().length, `${where} must not be empty`).toBeGreaterThanOrEqual(min);
}
function expectIcon(icon: string, where: string): void {
  const [glyph, tint] = icon.split(':');
  expect((ICON_GLYPHS as readonly string[]).includes(glyph ?? ''), `${where}: unknown icon glyph "${glyph}"`).toBe(true);
  if (tint !== undefined) {
    expect(tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint), `${where}: unknown icon tint "${tint}"`).toBe(true);
  }
}
function isDamaging(a: EnemyAttackDef): boolean {
  return a.dmg > 0;
}
/**
 * Walks effect ops and checks every id they reference. Zone ticks may omit the damage amount: the zone then
 * uses the per-tick damage of whoever spawned it (attack `dmg` / `params.zoneDmg`).
 */
function checkEffects(effects: EffectOp[] | undefined, where: string, zoneTick = false): void {
  for (const op of effects ?? []) {
    if ('target' in op && op.target !== undefined) {
      expect(['target', 'self', 'partner', 'allies', 'aoeTarget', 'aoeSelf', 'nearest', 'random', 'lowestAlly', 'allEnemies']).toContain(op.target);
    }
    switch (op.op) {
      case 'damage':
        expect(DAMAGE_TYPES, `${where}: damage type`).toContain(op.dtype);
        if (!zoneTick) {
          expect(op.coeff !== undefined || op.flat !== undefined || op.pctTargetMaxHp !== undefined, `${where}: damage needs an amount`).toBe(true);
        }
        break;
      case 'status':
        expect(STATUS_IDS, `${where}: status`).toContain(op.status);
        break;
      case 'projectile':
        expect(PROJ_IDS.has(op.proj), `${where}: projectile ${op.proj} must be defined in the vr modules`).toBe(true);
        expect(DAMAGE_TYPES).toContain(op.dtype);
        break;
      case 'zone':
        expect(ZONE_IDS.has(op.zone), `${where}: zone ${op.zone} must be defined in the vr modules`).toBe(true);
        break;
      case 'buff':
        expectText(op.id, `${where}: buff id`);
        for (const s of op.stats) expect(STAT_IDS.has(s.stat), `${where}: buff stat ${s.stat}`).toBe(true);
        expect(op.duration).toBeGreaterThan(0);
        break;
      case 'summon':
        throw new Error(`${where}: summon ops are not used by this region`);
      case 'script':
        expect(op.id.startsWith('vr_'), `${where}: script ${op.id} must be vr_ prefixed`).toBe(true);
        expect(DOC.includes(`\`${op.id}\``), `${where}: script ${op.id} must be specified in the region document`).toBe(true);
        if (typeof op.args?.zone === 'string') expect(ZONE_IDS.has(op.args.zone)).toBe(true);
        break;
      default:
        break;
    }
  }
}
function checkBundle(b: ModBundle, where: string): void {
  for (const s of b.stats ?? []) {
    expect(STAT_IDS.has(s.stat), `${where}: stat ${s.stat}`).toBe(true);
    expect(['add', 'inc', 'more']).toContain(s.op);
    expect(Number.isFinite(s.value) && s.value !== 0).toBe(true);
  }
  for (const m of b.abilityMods ?? []) {
    expect(m.ability, `${where}: ability mods of a region boon must target a tag or slot`).toMatch(/^(tag:[a-z_]+|slot:(basic|skill|dash|ultimate))$/);
    expect(m.param !== undefined || m.flag !== undefined).toBe(true);
    if (m.param !== undefined) {
      expect(['cooldown', 'cost', 'windup', 'recover', 'range', 'charges']).toContain(m.param);
      expect(['add', 'inc', 'more']).toContain(m.op);
      expect(Number.isFinite(m.value)).toBe(true);
    }
  }
  const triggerIds = new Set<string>();
  for (const t of b.triggers ?? []) {
    expect(TRIGGER_EVENTS.has(t.on), `${where}: trigger event ${t.on}`).toBe(true);
    expectText(t.id, `${where}: trigger id`);
    expect(triggerIds.has(t.id ?? ''), `${where}: duplicate trigger id ${t.id}`).toBe(false);
    triggerIds.add(t.id ?? '');
    expect(t.effects.length).toBeGreaterThan(0);
    if (t.cond?.targetStatus) expect(STATUS_IDS).toContain(t.cond.targetStatus);
    checkEffects(t.effects, `${where}/${t.id}`);
  }
}

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────

describe('versunkenes_reich: ids and registration', () => {
  it('has unique, correctly prefixed ids', () => {
    expectUnique(ALL_ENEMIES.map((e) => e.id), 'enemy');
    expectUnique(ALL_PROJECTILES.map((p) => p.id), 'projectile');
    expectUnique(ALL_ZONES.map((z) => z.id), 'zone');
    expectUnique(VR_HAZARDS.map((h) => h.id), 'hazard');
    expectUnique(VR_PROPS.map((p) => p.id), 'prop');
    expectUnique(VR_BOONS.map((b) => b.id), 'boon');
    expectUnique(VR_MODIFIERS.map((m) => m.id), 'modifier');
    expectUnique(VR_EXPEDITIONS.map((e) => e.id), 'expedition');

    for (const e of VR_ENEMIES) expect(e.id).toMatch(/^vr_(?!mb_)/);
    for (const w of VR_WARDENS) expect(w.id).toMatch(/^vr_mb_/);
    expect(BOSS_LETZTER_KOENIG.id).toBe(BOSS_ID);
    for (const p of ALL_PROJECTILES) expect(p.id.startsWith('vr_'), p.id).toBe(true);
    for (const z of ALL_ZONES) expect(z.id.startsWith('vr_'), z.id).toBe(true);
    for (const h of VR_HAZARDS) expect(h.id.startsWith('hz_'), h.id).toBe(true);
    for (const p of VR_PROPS) expect(p.id.startsWith('vr_'), p.id).toBe(true);
    for (const b of VR_BOONS) expect(b.id.startsWith('boon_vr_'), b.id).toBe(true);
    for (const m of VR_MODIFIERS) expect(m.id.startsWith('mod_vr_'), m.id).toBe(true);
    for (const e of VR_EXPEDITIONS) expect(e.id).toMatch(/^vr_exp[123]$/);
  });

  it('registers everything in the DB with one import per folder', () => {
    for (const e of ALL_ENEMIES) expect(DB.enemies.get(e.id)).toBe(e);
    for (const p of ALL_PROJECTILES) expect(DB.projectiles.get(p.id)).toBe(p);
    for (const z of ALL_ZONES) expect(DB.zones.get(z.id)).toBe(z);
    for (const h of VR_HAZARDS) expect(DB.hazards.get(h.id)).toBe(h);
    for (const p of VR_PROPS) expect(DB.props.get(p.id)).toBe(p);
    for (const b of VR_BOONS) expect(DB.boons.get(b.id)).toBe(b);
    for (const m of VR_MODIFIERS) expect(DB.modifiers.get(m.id)).toBe(m);
    expect(DB.regions.get('versunkenes_reich')).toBe(VR_REGION);
  });
});

describe('versunkenes_reich: roster', () => {
  it('matches REGION_BRIEFS exactly', () => {
    expect(VR_ENEMIES.map((e) => e.id).sort()).toEqual(Object.keys(ROSTER).sort());
    expect(VR_WARDENS.map((e) => e.id)).toEqual(WARDEN_IDS);
    expect(VR_BOSSES.map((e) => e.id)).toEqual([...WARDEN_IDS, BOSS_ID]);
    for (const e of VR_ENEMIES) {
      const want = ROSTER[e.id];
      expect(want, e.id).toBeDefined();
      expect(e.category, `${e.id} category`).toBe(want?.category);
      expect(e.ai.archetype, `${e.id} archetype`).toBe(want?.archetype);
      expect(e.minStage, `${e.id} minStage`).toBe(want?.minStage);
    }
    for (const w of VR_WARDENS) expect(w.category).toBe('miniboss');
    expect(BOSS_LETZTER_KOENIG.category).toBe('boss');
    // every roster slot of the common rules is covered
    expect(new Set(VR_ENEMIES.map((e) => e.category))).toEqual(
      new Set(['swarmer', 'melee', 'armored', 'ranged', 'caster', 'summoner', 'assassin', 'brute', 'support']),
    );
  });

  it('has complete German texts and sane basics', () => {
    for (const e of ALL_ENEMIES) {
      expectText(e.name, `${e.id}.name`);
      expectText(e.desc, `${e.id}.desc`, 40);
      expectText(e.weakness, `${e.id}.weakness`, 20);
      expect(e.region).toBe('versunkenes_reich');
      expect(e.model).toBe(e.id);
      expect(AI_ARCHETYPES.has(e.ai.archetype)).toBe(true);
      expect(Object.keys(e.ai.params ?? {}).length, `${e.id} ai params`).toBeGreaterThan(0);
      expect(e.scale).toBeGreaterThan(0.5);
      expect(e.scale).toBeLessThanOrEqual(4);
      expect(e.radius).toBeGreaterThan(0.3);
      expect(e.radius).toBeLessThanOrEqual(2.5);
      expect(e.speed).toBeGreaterThan(1.5);
      expect(e.speed).toBeLessThan(6);
      for (const [dtype, v] of Object.entries(e.resist ?? {})) {
        expect(DAMAGE_TYPES as readonly string[]).toContain(dtype);
        expect(v).toBeGreaterThanOrEqual(-0.5);
        expect(v).toBeLessThanOrEqual(0.75);
      }
      for (const s of e.statusImmune ?? []) expect(STATUS_IDS).toContain(s);
      expect(Math.abs(e.xp - e.threat * 12), `${e.id} xp ≈ threat × 12`).toBeLessThanOrEqual(e.threat * 2);
      checkEffects(e.onDeath, `${e.id}.onDeath`);
      // the hollow rule of the briefs (heuristic): every text about a hollow speaks of repeating / carrying on
      if (e.tags?.includes('hollow')) expect(e.desc, `${e.id}: hollow texts mention repetition`).toMatch(/wiederhol|noch|weiter|geblieben|seit/i);
    }
  });

  it('keeps level-1 stats inside the agreed ballparks', () => {
    const within = (v: number, lo: number, hi: number, what: string) => {
      expect(v, what).toBeGreaterThanOrEqual(lo);
      expect(v, what).toBeLessThanOrEqual(hi);
    };
    for (const e of VR_ENEMIES) {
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
    }
    // measured fights: docs/regions/versunkenes_reich.md, "Bosskämpfe – gemessen"
    for (const w of VR_WARDENS) within(w.hp, 4000, 5000, `${w.id} hp`);
    within(BOSS_LETZTER_KOENIG.hp, 9000, 11000, 'boss hp');
  });
});

describe('versunkenes_reich: attacks', () => {
  it('gives every attack complete, valid numbers and references', () => {
    for (const e of ALL_ENEMIES) {
      expect(e.attacks.length, `${e.id} needs at least two attacks`).toBeGreaterThanOrEqual(2);
      expectUnique(e.attacks.map((a) => a.id), `${e.id} attack`);
      for (const a of e.attacks) {
        const where = `${e.id}.${a.id}`;
        expectText(a.name, `${where}.name`);
        expect(PATTERN_LIBRARY.has(a.pattern) || a.pattern.startsWith('vr_'), `${where}: pattern ${a.pattern}`).toBe(true);
        expect(ANIM_IDS as readonly string[], `${where}: anim`).toContain(a.anim);
        expect(DAMAGE_TYPES, `${where}: dtype`).toContain(a.dtype);
        expect(a.cooldown).toBeGreaterThanOrEqual(0);
        expect(a.range[0]).toBeGreaterThanOrEqual(0);
        expect(a.range[1]).toBeGreaterThan(a.range[0]);
        expect(a.windup).toBeGreaterThan(0);
        expect(a.recover).toBeGreaterThan(0);
        expect(a.dmg).toBeGreaterThanOrEqual(0);
        expect(a.dmg).toBeLessThanOrEqual(2);
        expect(Object.keys(a.params).length, `${where}: params`).toBeGreaterThan(0);
        for (const [k, v] of Object.entries(a.params)) expect(Number.isFinite(v), `${where}.params.${k}`).toBe(true);
        expect(a.telegraph !== undefined && TELEGRAPHS.has(a.telegraph), `${where}: telegraph`).toBe(true);
        expectText(a.vfx, `${where}.vfx`);
        expect(a.audio, `${where}.audio`).toMatch(/^sfx_vr_/);
        if (a.status) {
          expect(STATUS_IDS, `${where}: status`).toContain(a.status.id);
          expect(a.status.chance).toBeGreaterThan(0);
          expect(a.status.chance).toBeLessThanOrEqual(1);
        }
        if (a.proj !== undefined) expect(PROJ_IDS.has(a.proj), `${where}: projectile ${a.proj}`).toBe(true);
        if (a.zone !== undefined) expect(ZONE_IDS.has(a.zone), `${where}: zone ${a.zone}`).toBe(true);
        if (a.summon !== undefined) {
          expect(ENEMY_IDS.has(a.summon), `${where}: summons ${a.summon}`).toBe(true);
          expect(Object.keys(ROSTER), `${where}: only regular enemies are summoned`).toContain(a.summon);
        }
        if (a.pattern === 'summon') expect(a.summon, `${where}: summon pattern needs a summon id`).toBeDefined();
        if (['shot', 'spread', 'burst', 'spiral', 'mortar', 'pull'].includes(a.pattern)) expect(a.proj, `${where}: needs a projectile`).toBeDefined();
        if (a.minDifficulty !== undefined) {
          expect(a.minDifficulty).toBeGreaterThanOrEqual(1);
          expect(a.minDifficulty).toBeLessThanOrEqual(3);
        }
      }
    }
  });

  it('telegraphs every damaging attack with a windup of at least 0.45 s', () => {
    for (const e of ALL_ENEMIES) {
      for (const a of e.attacks) {
        const where = `${e.id}.${a.id}`;
        if (isDamaging(a)) {
          expect(a.windup, `${where}: windup`).toBeGreaterThanOrEqual(0.45);
          expect(a.telegraph, `${where}: damaging attacks need a telegraph`).not.toBe('none');
        } else {
          expect(NON_DAMAGING_PATTERNS.has(a.pattern), `${where}: dmg 0 only for utility patterns`).toBe(true);
        }
        // bosses: heavy hits are slow enough to read
        if (isBoss(e) && a.dmg >= 1.4) expect(a.windup, `${where}: big boss hits need 0.9–1.6 s`).toBeGreaterThanOrEqual(0.9);
        // the arena lightning is announced longer: the platforms have to be reachable through high water
        if (isBoss(e)) expect(a.windup).toBeLessThanOrEqual(a.pattern === 'vr_arena_lightning' ? 2.5 : 2);
      }
    }
  });

  it('gives no two enemies the same attack set', () => {
    const signatures = new Map<string, string>();
    for (const e of ALL_ENEMIES) {
      const sig = e.attacks.map((a) => a.pattern).sort().join('+');
      expect(signatures.has(sig), `${e.id} shares its attack set with ${signatures.get(sig)}`).toBe(false);
      signatures.set(sig, e.id);
    }
    // the regular roster uses a wide part of the pattern library
    expect(new Set(VR_ENEMIES.flatMap((e) => e.attacks.map((a) => a.pattern))).size).toBeGreaterThanOrEqual(10);
  });

  it('only references projectiles and zones that are defined, and uses every definition', () => {
    const used = new Set<string>();
    for (const e of ALL_ENEMIES) {
      for (const a of e.attacks) {
        if (a.proj) used.add(a.proj);
        if (a.zone) used.add(a.zone);
      }
      for (const op of e.onDeath ?? []) if (op.op === 'script' && typeof op.args?.zone === 'string') used.add(op.args.zone);
    }
    for (const b of VR_BOONS) {
      for (const t of b.bundle.triggers ?? []) {
        for (const op of t.effects) {
          if (op.op === 'projectile') used.add(op.proj);
          if (op.op === 'zone') used.add(op.zone);
        }
      }
    }
    for (const p of ALL_PROJECTILES) {
      expect(used.has(p.id), `projectile ${p.id} is unused`).toBe(true);
      expect(p.speed).toBeGreaterThan(0);
      expect(p.radius).toBeGreaterThan(0);
      expect(p.lifetime).toBeGreaterThan(0);
      expectText(p.visual, `${p.id}.visual`);
      // dodgeable by dash: nothing faster than 24 m/s
      expect(p.speed).toBeLessThanOrEqual(24);
    }
    for (const z of ALL_ZONES) {
      expect(used.has(z.id), `zone ${z.id} is unused`).toBe(true);
      expect(z.radius).toBeGreaterThan(0);
      expect(z.duration).toBeGreaterThan(0);
      expect(z.tickInterval).toBeGreaterThan(0);
      expect(z.tags.length).toBeGreaterThan(0);
      if (z.shape === 'rect') expect(z.width).toBeGreaterThan(0);
      expectText(z.visual, `${z.id}.visual`);
      checkEffects(z.enemyTick, `${z.id}.enemyTick`, true);
    }
  });
});

describe('versunkenes_reich: bosses', () => {
  it('wires phases to existing attacks and valid mechanics', () => {
    for (const b of VR_BOSSES) {
      const attackIds = new Set(b.attacks.map((a) => a.id));
      const usedAttacks = new Set<string>();
      expect(b.phases[0]?.hpBelow).toBe(1);
      for (let i = 0; i < b.phases.length; i++) {
        const p = b.phases[i]!;
        expectText(p.name, `${b.id} phase ${i} name`);
        if (i > 0) {
          expect(p.hpBelow).toBeLessThan(b.phases[i - 1]!.hpBelow);
          expect(p.hpBelow).toBeGreaterThan(0);
          expectText(p.onEnter?.announce, `${b.id} phase ${i} announce`);
          expect(p.onEnter?.script, `${b.id} phase ${i} script`).toMatch(/^vr_/);
          expect(p.onEnter?.duration).toBeGreaterThan(0);
          checkEffects(p.onEnter?.effects, `${b.id} phase ${i} onEnter`);
        }
        expect(p.attacks.length).toBeGreaterThanOrEqual(4);
        expect(new Set(p.attacks).size, `${b.id} phase ${i}: duplicate attack ids`).toBe(p.attacks.length);
        for (const id of p.attacks) {
          expect(attackIds.has(id), `${b.id} phase ${i} references unknown attack ${id}`).toBe(true);
          usedAttacks.add(id);
        }
        // at least two attacks of every phase are available on the lowest difficulty
        const baseline = p.attacks.map((id) => b.attacks.find((a) => a.id === id)!).filter((a) => !a.minDifficulty && !a.ngPlus && a.weight !== 0);
        expect(baseline.length, `${b.id} phase ${i}: baseline attacks`).toBeGreaterThanOrEqual(3);
        for (const m of p.mechanics ?? []) {
          expect(MECHANIC_LIBRARY.has(m) || m.startsWith('vr_'), `${b.id}: mechanic ${m}`).toBe(true);
          expect(DOC.includes(`\`${m}\``), `mechanic ${m} must be specified in the region document`).toBe(true);
        }
        expect(p.music, `${b.id} phase ${i} music`).toBe(`music_boss_${b.id.replace(/^boss_|^vr_mb_/, '')}_p${i + 1}`);
        expectText(p.arenaState, `${b.id} phase ${i} arenaState`);
        expect(DOC.includes(`\`${p.arenaState}\``), `arena state ${p.arenaState} must be documented`).toBe(true);
        if (p.onEnter?.script) expect(DOC.includes(`\`${p.onEnter.script}\``), `phase script ${p.onEnter.script} must be documented`).toBe(true);
      }
      for (const a of b.attacks) expect(usedAttacks.has(a.id), `${b.id}: attack ${a.id} is not used by any phase`).toBe(true);

      // enrage: exactly one weight-0 enrage attack, present in every phase
      const enrage = b.attacks.filter((a) => a.pattern === 'enrage');
      expect(enrage.length).toBe(1);
      expect(enrage[0]?.weight).toBe(0);
      for (const p of b.phases) expect(p.attacks).toContain(enrage[0]?.id);
      expect(b.enrageAfter).toBeGreaterThanOrEqual(180);

      expectText(b.title, `${b.id}.title`);
      expectText(b.voiceProfile, `${b.id}.voiceProfile`, 20);
      expectText(b.lore, `${b.id}.lore`, 80);
      expect(b.arena).toBe(`arena_${b.id.replace(/^boss_|^vr_mb_/, '')}`);
      expect(DOC.includes(`\`${b.arena}\``), `arena ${b.arena} must be specified in the region document`).toBe(true);
      expect(b.trophy).toBe(`trophy_${b.id.replace(/^boss_|^vr_mb_/, '')}`);
      expect(b.ccResist).toBeGreaterThanOrEqual(0.5);
      expect(b.ai.archetype).toBe('boss');
    }
  });

  it('gives each seal warden two phases and a co-op mechanic', () => {
    for (const w of VR_WARDENS) {
      expect(w.phases.length).toBe(2);
      expect(w.phases[1]?.hpBelow).toBe(0.5);
      expect(w.phases.flatMap((p) => p.mechanics ?? []).some((m) => m.startsWith('vr_')), `${w.id}: co-op mechanic`).toBe(true);
      expect(new Set(w.attacks.map((a) => a.pattern)).size).toBeGreaterThanOrEqual(6);
      expect(w.introCutscene).toBe(`cs_${w.id}_intro`);
    }
  });

  it('builds the main boss as specified', () => {
    const k = BOSS_LETZTER_KOENIG;
    expect(k.phases.map((p) => p.name)).toEqual(['Audienz', 'Der König erhebt sich', 'Flut', 'Der Vater']);
    expect(k.phases.map((p) => p.hpBelow)).toEqual([1, 0.75, 0.45, 0.15]);
    expect(k.attacks.length).toBeGreaterThanOrEqual(8);
    expect(new Set(k.attacks.map((a) => a.pattern)).size, 'distinct attack patterns').toBeGreaterThanOrEqual(8);
    for (const id of KING_BRIEF_ATTACKS) expect(k.attacks.some((a) => a.id === id), `brief attack ${id}`).toBe(true);
    // difficulty gates
    expect(k.attacks.some((a) => a.minDifficulty === 2)).toBe(true);
    expect(k.attacks.some((a) => a.minDifficulty === 3)).toBe(true);
    expect(k.attacks.some((a) => a.ngPlus === true)).toBe(true);
    // mandatory co-op mechanics with solo fallback parameters
    expect(k.phases[0]?.mechanics).toContain('vr_bittstellermarken');
    expect(k.phases[2]?.mechanics).toContain('vr_schleusenraeder');
    const params = k.ai.params ?? {};
    for (const key of ['siegel_holdTime', 'siegel_openTime', 'siegel_echoTime', 'raeder_window', 'raeder_drainTime', 'raeder_echoTime', 'chair_avoidRadius']) {
      expect(params[key], `ai.params.${key}`).toBeGreaterThan(0);
    }
    // phase gating of the brief
    const inPhase = (attack: string) => k.phases.map((p) => p.attacks.includes(attack));
    expect(inPhase('zepterstrahl')).toEqual([true, true, true, false]);
    expect(inPhase('hofknicks')).toEqual([true, true, false, false]);
    expect(inPhase('erlass')).toEqual([true, true, true, true]);
    expect(inPhase('kronenklingen')).toEqual([false, true, true, false]);
    expect(inPhase('flutwelle')).toEqual([false, true, true, true]);
    expect(inPhase('strudel')).toEqual([false, true, true, true]);
    expect(inPhase('gnadenstoss')).toEqual([false, true, true, true]);
    expect(inPhase('blitzleitung')).toEqual([false, false, true, false]);
    expect(inPhase('ruf')).toEqual([false, false, false, true]);
    // no summons in the last two phases
    for (const p of k.phases.slice(2)) {
      for (const id of p.attacks) expect(k.attacks.find((a) => a.id === id)?.pattern).not.toMatch(/summon/);
    }
    expect(k.introCutscene).toBe('cs_boss_letzter_koenig_intro');
    expect(k.deathCutscene).toBe('cs_boss_letzter_koenig_death');
    expect(k.trophy).toBe('trophy_letzter_koenig');
    expect(k.arena).toBe('arena_letzter_koenig');
  });
});

describe('versunkenes_reich: region and expeditions', () => {
  it('describes the region as briefed', () => {
    const r = VR_REGION;
    expect(r.id).toBe('versunkenes_reich');
    expect(r.order).toBe(3);
    expect(r.roomGen).toBe('gen_versunkenes_reich');
    expect(r.themes).toEqual(THEMES);
    expect(r.levels[0]).toBeLessThan(r.levels[1]);
    expectText(r.name, 'region.name');
    expectText(r.subtitle, 'region.subtitle');
    expectText(r.desc, 'region.desc', 40);
    expect(r.enemies.map((e) => e.id).sort()).toEqual(Object.keys(ROSTER).sort());
    for (const e of r.enemies) expect(e.weight).toBeGreaterThan(0);
    expect(r.minibosses).toEqual(WARDEN_IDS);
    expect(r.boss).toBe(BOSS_ID);
    expect(r.hazards).toEqual(HAZARD_IDS);
    for (const h of r.hazards) expect(VR_HAZARDS.some((d) => d.id === h), `hazard ${h}`).toBe(true);
    expect(r.weather).toEqual(['still_rain', 'mist_lake', 'drizzle', 'caustics']);
    expect(r.mechanics.length).toBe(4);
    for (const m of r.mechanics) expectText(m, 'region.mechanics', 40);
    expect(r.music).toEqual({ explore: 'music_vr_explore', combat: 'music_vr_combat', elite: 'music_vr_elite' });
    expect(r.ambience).toBe('ambient_vr');
    expect(r.unlockFlag).toBe('region_versunkenes_reich_unlocked');
    expect(r.materials).toEqual(['mat_vr_tiefenperle', 'mat_vr_korallenstahl']);
    expect(r.enemyMods).toEqual([
      { stat: 'res_frost', op: 'add', value: 0.2 },
      { stat: 'res_lightning', op: 'add', value: -0.25 },
    ]);
    expect(r.color).toBe('#1f3d42');
    expectIcon(r.icon, 'region.icon');
    expect(r.expeditions).toBe(VR_EXPEDITIONS);
  });

  it('chains the three story expeditions', () => {
    const [e1, e2, e3] = VR_EXPEDITIONS;
    expect(VR_EXPEDITIONS.length).toBe(3);
    expect(VR_EXPEDITIONS.map((e) => e.layers)).toEqual([9, 10, 11]);
    expect(VR_EXPEDITIONS.map((e) => e.finale)).toEqual(['miniboss', 'miniboss', 'boss']);
    expect(VR_EXPEDITIONS.map((e) => e.finaleEnemy)).toEqual([...WARDEN_IDS, BOSS_ID]);
    expect(e1?.requiresFlag).toBe(VR_REGION.unlockFlag);
    expect(e2?.requiresFlag).toBe(e1?.completeFlag);
    expect(e3?.requiresFlag).toBe(e2?.completeFlag);
    VR_EXPEDITIONS.forEach((e, i) => {
      const n = i + 1;
      expectText(e.name, `${e.id}.name`);
      expectText(e.desc, `${e.id}.desc`, 40);
      expect(e.completeFlag).toBe(`exp_vr_exp${n}_done`);
      expect(e.introCutscene).toBe(`cs_vr_exp${n}_intro`);
      expect(e.outroCutscene).toBe(`cs_vr_exp${n}_outro`);
      expect(e.storyBeats).toEqual([`sb_vr_${2 * n - 1}`, `sb_vr_${2 * n}`]);
      expect(e.mainQuest).toBe(`mq_vr_${n}`);
      expect(ENEMY_IDS.has(e.finaleEnemy)).toBe(true);
      expect(e.enemyLevel).toBeGreaterThanOrEqual(VR_REGION.levels[0]);
      expect(e.enemyLevel).toBeLessThanOrEqual(VR_REGION.levels[1]);
      if (i > 0) expect(e.enemyLevel).toBeGreaterThan(VR_EXPEDITIONS[i - 1]!.enemyLevel);
    });
    // every enemy is available by the stage it is needed in; the first expedition has a full fight roster
    expect(VR_ENEMIES.filter((e) => (e.minStage ?? 1) === 1).length).toBeGreaterThanOrEqual(4);
    for (const e of VR_ENEMIES) expect(e.minStage).toBeLessThanOrEqual(2);
  });

  it('defines hazards with scripts and complete params', () => {
    expect(VR_HAZARDS.map((h) => h.id)).toEqual(HAZARD_IDS);
    for (const h of VR_HAZARDS) {
      expectText(h.name, `${h.id}.name`);
      expectText(h.desc, `${h.id}.desc`, 40);
      expect(GENERIC_HAZARD_SCRIPTS.has(h.script) || h.script.startsWith('vr_'), `${h.id}: script ${h.script}`).toBe(true);
      expect(DOC.includes(`\`${h.script}\``), `hazard script ${h.script} must be specified in the region document`).toBe(true);
      expect(Object.keys(h.params).length).toBeGreaterThanOrEqual(3);
      for (const v of Object.values(h.params)) expect(Number.isFinite(v)).toBe(true);
      if (h.dtype) expect(DAMAGE_TYPES).toContain(h.dtype);
      if (h.status) expect(STATUS_IDS).toContain(h.status);
      expectText(h.visual, `${h.id}.visual`);
    }
    // dangerous hazards announce themselves
    expect(VR_HAZARDS.find((h) => h.id === 'hz_electrified_water')?.params.warn).toBeGreaterThanOrEqual(1.5);
    expect(VR_HAZARDS.find((h) => h.id === 'hz_flood')?.params.warn).toBeGreaterThanOrEqual(3);
    expect(VR_HAZARDS.find((h) => h.id === 'hz_current')?.params.speed).toBe(3);
  });

  it('defines the prop kit of the brief', () => {
    expect(VR_PROPS.map((p) => p.id).sort()).toEqual([...PROP_IDS].sort());
    expect(VR_PROPS.length).toBeGreaterThanOrEqual(16);
    for (const p of VR_PROPS) {
      expect(p.visual).toBe(p.id);
      expect(p.region).toBe('versunkenes_reich');
      expect(p.radius).toBeGreaterThanOrEqual(0);
      expect(p.radius).toBeLessThanOrEqual(2);
      if (p.tall) expect(p.radius, `${p.id}: tall props must collide`).toBeGreaterThan(0);
      if (p.destructible) {
        expect(p.radius).toBeGreaterThan(0);
        expect(p.destructible.hp).toBeGreaterThan(0);
        checkEffects(p.destructible.onDestroy, `${p.id}.onDestroy`);
      }
    }
    const byId = new Map(VR_PROPS.map((p) => [p.id, p]));
    for (const id of ['vr_kelp', 'vr_banner_elar', 'vr_shell_heap']) expect(byId.get(id)?.radius, `${id} is decoration`).toBe(0);
    for (const id of ['vr_bronze_statue', 'vr_statue_coral', 'vr_column_verdigris', 'vr_bell']) expect(byId.get(id)?.tall, `${id} is tall`).toBe(true);
    expect(VR_PROPS.filter((p) => p.tall).length).toBe(4);
    const destructible = VR_PROPS.filter((p) => p.destructible).map((p) => p.id).sort();
    expect(destructible).toEqual(['vr_amphora', 'vr_coral_cluster', 'vr_sunglass_capacitor', 'vr_treasure_coffer']);
    expect(VR_PROPS.filter((p) => p.destructible?.loot || p.destructible?.explodes).length).toBeGreaterThanOrEqual(2);
    expect(byId.get('vr_sunglass_capacitor')?.destructible?.explodes).toBe(true);
    for (const p of VR_PROPS) if (p.destructible?.loot) expect(p.destructible.loot).toMatch(/^loot_(prop|chest)$/);
  });
});

describe('versunkenes_reich: boons and modifiers', () => {
  it('offers 6–8 boons with real bundles', () => {
    expect(VR_BOONS.length).toBeGreaterThanOrEqual(6);
    expect(VR_BOONS.length).toBeLessThanOrEqual(8);
    const ids = new Set(VR_BOONS.map((b) => b.id));
    for (const b of VR_BOONS) {
      expectText(b.name, `${b.id}.name`);
      expectText(b.desc, `${b.id}.desc`, 40);
      expectIcon(b.icon, `${b.id}.icon`);
      expect(RARITIES).toContain(b.rarity);
      expect((b.bundle.triggers?.length ?? 0) + (b.bundle.abilityMods?.length ?? 0), `${b.id}: more than stats`).toBeGreaterThan(0);
      expect(b.maxStacks).toBeGreaterThanOrEqual(1);
      expect((b.tags ?? []).length).toBeGreaterThan(0);
      checkBundle(b.bundle, b.id);
      if (b.duoWith) {
        expect(ids.has(b.duoWith), `${b.id}.duoWith`).toBe(true);
        expect(VR_BOONS.find((o) => o.id === b.duoWith)?.duoWith, 'duo links are mutual').toBe(b.id);
      }
    }
    expect(VR_BOONS.some((b) => (b.bundle.abilityMods ?? []).some((m) => m.ability.startsWith('tag:')))).toBe(true);
    expect(VR_BOONS.filter((b) => (b.bundle.triggers?.length ?? 0) > 0).length).toBeGreaterThanOrEqual(6);
    expect(new Set(VR_BOONS.map((b) => b.rarity)).size).toBeGreaterThanOrEqual(3);
  });

  it('offers two region expedition modifiers', () => {
    expect(VR_MODIFIERS.length).toBe(2);
    for (const m of VR_MODIFIERS) {
      expectText(m.name, `${m.id}.name`);
      expectText(m.desc, `${m.id}.desc`, 40);
      expectIcon(m.icon, `${m.id}.icon`);
      expect(m.risk).toBeGreaterThan(0);
      expect(m.risk).toBeLessThanOrEqual(0.5);
      expect(m.script, `${m.id}.script`).toMatch(/^vr_mod_/);
      expect(DOC.includes(`\`${m.script}\``), `modifier script ${m.script} must be specified in the region document`).toBe(true);
      expect(Object.keys(m.params ?? {}).length).toBeGreaterThan(0);
      for (const s of m.enemyStats ?? []) expect(STAT_IDS.has(s.stat)).toBe(true);
    }
  });
});

describe('versunkenes_reich: hand-over document', () => {
  it('has the three required sections', () => {
    for (const heading of ['## Engine-Anforderungen', '## Art-Anforderungen', '## Begegnungsdesign']) {
      expect(DOC.includes(`\n${heading}\n`), `missing section ${heading}`).toBe(true);
    }
  });

  it('specifies every pattern, AI need, model, prop, visual and vfx id used by the data', () => {
    const mustMention = new Set<string>();
    for (const e of ALL_ENEMIES) {
      mustMention.add(e.id); // AI needs + model brief
      for (const a of e.attacks) {
        mustMention.add(a.pattern);
        if (a.vfx) mustMention.add(a.vfx);
      }
      for (const key of Object.keys(e.ai.params ?? {})) mustMention.add(key);
    }
    for (const p of VR_PROPS) mustMention.add(p.id);
    for (const p of ALL_PROJECTILES) mustMention.add(p.visual);
    for (const z of ALL_ZONES) mustMention.add(z.visual);
    for (const h of VR_HAZARDS) {
      mustMention.add(h.id);
      mustMention.add(h.visual);
      for (const key of Object.keys(h.params)) mustMention.add(key);
    }
    for (const t of THEMES) mustMention.add(t);
    for (const w of VR_REGION.weather) mustMention.add(w);
    mustMention.add(VR_REGION.roomGen);
    for (const id of mustMention) expect(DOC.includes(`\`${id}\``), `docs/regions/versunkenes_reich.md must mention \`${id}\``).toBe(true);
  });

  it('documents every attack param of the custom patterns', () => {
    for (const e of ALL_ENEMIES) {
      for (const a of e.attacks) {
        if (!a.pattern.startsWith('vr_')) continue;
        for (const key of Object.keys(a.params)) {
          expect(DOC.includes(`\`${key}\``), `param ${key} of ${e.id}.${a.id} (${a.pattern}) must be documented`).toBe(true);
        }
      }
    }
  });

  it('documents every param of the library patterns in use', () => {
    for (const e of ALL_ENEMIES) {
      for (const a of e.attacks) {
        if (a.pattern.startsWith('vr_')) continue;
        for (const key of Object.keys(a.params)) {
          expect(DOC.includes(`\`${key}\``), `param ${key} of ${e.id}.${a.id} (${a.pattern}) must be documented`).toBe(true);
        }
      }
    }
  });
});
