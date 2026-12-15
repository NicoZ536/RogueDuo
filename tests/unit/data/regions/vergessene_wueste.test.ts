/**
 * Self-check of the region package "Die vergessene Wüste" (vw): ids, roster, references, stat ballparks, boss
 * structure, expedition wiring, and the completeness of the requirement lists in docs/regions/vergessene_wueste.md.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  VW_BOSS,
  VW_BOSSES,
  VW_BOSS_MECHANICS,
  VW_ENEMIES,
  VW_MINIBOSSES,
  VW_PROJECTILES,
  VW_ZONES,
} from '../../../../src/data/content/enemies/vergessene_wueste';
import {
  VW_BOON_ZONES,
  VW_BOONS,
  VW_EXPEDITIONS,
  VW_HAZARDS,
  VW_MODIFIERS,
  VW_PROPS,
  VW_REGION,
} from '../../../../src/data/content/world/vergessene_wueste';
import { DB } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type { BossDef, EffectOp, EnemyAttackDef, EnemyDef } from '../../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { DAMAGE_TYPES, RARITIES, STATUS_IDS } from '../../../../src/shared/ids';

import {
  ARCHETYPES,
  BOSS,
  BRIEF_BOSS_ATTACKS,
  BRIEF_HAZARDS,
  BRIEF_PROPS,
  BRIEF_THEMES,
  ELEMENTS,
  GENERIC_HAZARD_SCRIPTS,
  HEX_RE,
  ID_RE,
  LIBRARY_PATTERNS,
  PROJ_VISUAL_RE,
  REUSABLE_MECHANICS,
  ROSTER,
  TELEGRAPHS,
  TRIGGER_EVENTS,
  VFX_RE,
  WARDENS,
  ZONE_VISUAL_RE,
} from './vergessene_wueste.testkit';

const ALL: (EnemyDef | BossDef)[] = [...VW_ENEMIES, ...VW_BOSSES];
const ALL_ZONES = [...VW_ZONES, ...VW_BOON_ZONES];
const enemyIds = new Set(ALL.map((e) => e.id));
const projIds = new Set(VW_PROJECTILES.map((p) => p.id));
const zoneIds = new Set(ALL_ZONES.map((z) => z.id));
const hazardIds = new Set(VW_HAZARDS.map((h) => h.id));
const propIds = new Set(VW_PROPS.map((p) => p.id));
const DOC = readFileSync(fileURLToPath(new URL('../../../../docs/regions/vergessene_wueste.md', import.meta.url)), 'utf8');

function docHas(text: string, what = text): void {
  expect(DOC.includes(text), `doc: ${what} (missing "${text}")`).toBe(true);
}
/** A parameter counts as documented when it appears in backticks, optionally with an example value (`name: 1`). */
function mentionsParam(text: string, name: string): boolean {
  return text.includes(`\`${name}\``) || text.includes(`\`${name}:`);
}
function iconOk(icon: string): boolean {
  const [glyph, tint] = icon.split(':');
  if (!(ICON_GLYPHS as readonly string[]).includes(glyph ?? '')) return false;
  return tint === undefined || tint in ICON_TINTS || HEX_RE.test(tint);
}
function unique(ids: string[]): boolean {
  return new Set(ids).size === ids.length;
}
function isDamaging(a: EnemyAttackDef): boolean {
  return a.dmg > 0;
}
/** Collects every EffectOp of a list (flat). */
function checkEffects(effects: EffectOp[] | undefined, where: string): void {
  for (const fx of effects ?? []) {
    if (fx.op === 'status') expect(STATUS_IDS, where).toContain(fx.status);
    if (fx.op === 'damage') {
      expect(DAMAGE_TYPES, where).toContain(fx.dtype);
      if (fx.vfx) expect(fx.vfx, where).toMatch(VFX_RE);
    }
    if (fx.op === 'zone') expect(zoneIds.has(fx.zone), `${where}: zone ${fx.zone}`).toBe(true);
    if (fx.op === 'projectile') expect(projIds.has(fx.proj), `${where}: proj ${fx.proj}`).toBe(true);
    if (fx.op === 'vfx') expect(fx.fx, where).toMatch(VFX_RE);
    if (fx.op === 'buff') {
      expect(fx.id, where).toMatch(ID_RE);
      expect(fx.stats.length, where).toBeGreaterThan(0);
      if (fx.icon) expect(iconOk(fx.icon), `${where}: icon ${fx.icon}`).toBe(true);
    }
    if (fx.op === 'script') {
      expect(fx.id, where).toMatch(/^vw_/);
      docHas(`\`${fx.id}\``, `${where}: effect script ${fx.id} documented`);
      const enemy = fx.args?.enemy;
      if (typeof enemy === 'string') expect(enemyIds.has(enemy), `${where}: enemy ${enemy}`).toBe(true);
      const hazard = fx.args?.hazard;
      if (typeof hazard === 'string') expect(hazardIds.has(hazard), `${where}: hazard ${hazard}`).toBe(true);
    }
  }
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('vw: ids and registration', () => {
  it('roster matches REGION_BRIEFS exactly', () => {
    expect(VW_ENEMIES.map((e) => e.id).sort()).toEqual(Object.keys(ROSTER).sort());
    expect(VW_MINIBOSSES.map((e) => e.id)).toEqual(WARDENS);
    expect(VW_BOSS.id).toBe(BOSS);
    expect(ALL).toHaveLength(12);
  });

  it('ids are unique, ASCII and correctly prefixed', () => {
    const groups: [string, string[], RegExp][] = [
      ['enemies', VW_ENEMIES.map((e) => e.id), /^vw_(?!mb_)/],
      ['wardens', VW_MINIBOSSES.map((e) => e.id), /^vw_mb_/],
      ['boss', [VW_BOSS.id], /^boss_/],
      ['projectiles', VW_PROJECTILES.map((p) => p.id), /^vw_proj_/],
      ['zones', ALL_ZONES.map((z) => z.id), /^vw_zone_/],
      ['hazards', VW_HAZARDS.map((h) => h.id), /^hz_/],
      ['props', VW_PROPS.map((p) => p.id), /^vw_/],
      ['boons', VW_BOONS.map((b) => b.id), /^boon_vw_/],
      ['modifiers', VW_MODIFIERS.map((m) => m.id), /^mod_vw_/],
      ['expeditions', VW_EXPEDITIONS.map((x) => x.id), /^vw_exp[123]$/],
    ];
    for (const [name, ids, prefix] of groups) {
      expect(unique(ids), `${name} unique`).toBe(true);
      for (const id of ids) {
        expect(id, name).toMatch(ID_RE);
        expect(id, name).toMatch(prefix);
      }
    }
  });

  it('everything is registered in DB by importing the two index modules', () => {
    for (const e of ALL) expect(DB.enemies.get(e.id)).toBe(e);
    for (const p of VW_PROJECTILES) expect(DB.projectiles.get(p.id)).toBe(p);
    for (const z of ALL_ZONES) expect(DB.zones.get(z.id)).toBe(z);
    for (const h of VW_HAZARDS) expect(DB.hazards.get(h.id)).toBe(h);
    for (const p of VW_PROPS) expect(DB.props.get(p.id)).toBe(p);
    for (const b of VW_BOONS) expect(DB.boons.get(b.id)).toBe(b);
    for (const m of VW_MODIFIERS) expect(DB.modifiers.get(m.id)).toBe(m);
    expect(DB.regions.get('vergessene_wueste')).toBe(VW_REGION);
  });
});

describe('vw: enemies', () => {
  it('basic fields, categories, archetypes and texts', () => {
    for (const e of ALL) {
      expect(e.region, e.id).toBe('vergessene_wueste');
      expect(e.model, e.id).toBe(e.id);
      expect(e.name.trim().length, e.id).toBeGreaterThan(2);
      expect(e.desc.trim().length, e.id).toBeGreaterThan(60);
      expect(e.weakness.trim().length, e.id).toBeGreaterThan(30);
      expect(ARCHETYPES.has(e.ai.archetype), e.id).toBe(true);
      expect(Object.keys(e.ai.params ?? {}).length, `${e.id} ai params`).toBeGreaterThan(0);
      expect(e.scale, e.id).toBeGreaterThan(0.3);
      expect(e.radius, e.id).toBeGreaterThan(0.2);
      expect(e.radius, e.id).toBeLessThanOrEqual(3);
      expect(e.xp, `${e.id} xp = threat × 12`).toBe(e.threat * 12);
      for (const [dt, v] of Object.entries(e.resist ?? {})) {
        expect(DAMAGE_TYPES as readonly string[], e.id).toContain(dt);
        expect(v, `${e.id} resist ${dt}`).toBeGreaterThanOrEqual(-0.75);
        expect(v, `${e.id} resist ${dt}`).toBeLessThanOrEqual(0.75);
      }
      for (const s of e.statusImmune ?? []) expect(STATUS_IDS, e.id).toContain(s);
      expect(e.audio?.aggro, e.id).toMatch(/^sfx_vw_/);
      checkEffects(e.onDeath, `${e.id}.onDeath`);
    }
    for (const e of VW_ENEMIES) {
      const want = ROSTER[e.id];
      expect(want, e.id).toBeDefined();
      expect(e.category, e.id).toBe(want?.category);
      expect(e.ai.archetype, e.id).toBe(want?.archetype);
      expect(e.minStage, e.id).toBe(want?.minStage);
    }
    for (const w of VW_MINIBOSSES) {
      expect(w.category).toBe('miniboss');
      expect(w.ai.archetype).toBe('boss');
    }
    expect(VW_BOSS.category).toBe('boss');
    expect(VW_BOSS.ai.archetype).toBe('boss');
  });

  it('base stats are within the category ballparks', () => {
    const between = (v: number, lo: number, hi: number, what: string) => {
      expect(v, what).toBeGreaterThanOrEqual(lo);
      expect(v, what).toBeLessThanOrEqual(hi);
    };
    for (const e of VW_ENEMIES) {
      switch (e.category) {
        case 'swarmer':
          between(e.hp, 45, 70, `${e.id} hp`);
          between(e.damage, 8, 12, `${e.id} dmg`);
          between(e.speed, 4.5, 5.5, `${e.id} speed`);
          expect(e.threat).toBe(1);
          break;
        case 'melee':
          between(e.hp, 110, 150, `${e.id} hp`);
          between(e.damage, 14, 18, `${e.id} dmg`);
          expect(e.threat).toBe(2);
          break;
        case 'ranged':
        case 'caster':
          between(e.hp, 80, 110, `${e.id} hp`);
          between(e.damage, 14, 20, `${e.id} dmg`);
          between(e.threat, 2, 3, `${e.id} threat`);
          break;
        case 'armored':
          between(e.hp, 220, 300, `${e.id} hp`);
          between(e.armor, 60, 120, `${e.id} armor`);
          expect(e.threat).toBe(4);
          break;
        case 'assassin':
          between(e.hp, 100, 130, `${e.id} hp`);
          between(e.damage, 22, 28, `${e.id} dmg`);
          expect(e.threat).toBe(3);
          break;
        case 'summoner':
        case 'support':
          between(e.hp, 120, 170, `${e.id} hp`);
          between(e.threat, 3, 4, `${e.id} threat`);
          break;
        case 'brute':
          between(e.hp, 420, 560, `${e.id} hp`);
          between(e.damage, 26, 34, `${e.id} dmg`);
          expect(e.threat).toBe(6);
          break;
        default:
          throw new Error(`unexpected category ${e.category} on ${e.id}`);
      }
      between(e.speed, 2, 5.5, `${e.id} speed`);
    }
    for (const w of VW_MINIBOSSES) between(w.hp, 2600, 3400, `${w.id} hp`);
    between(VW_BOSS.hp, 7000, 9500, 'boss hp');
  });

  it('attacks are complete, telegraphed and reference only own content', () => {
    for (const e of ALL) {
      expect(e.attacks.length, e.id).toBeGreaterThanOrEqual(2);
      expect(unique(e.attacks.map((a) => a.id)), `${e.id} attack ids unique`).toBe(true);
      for (const a of e.attacks) {
        const where = `${e.id}.${a.id}`;
        expect(a.id, where).toMatch(ID_RE);
        expect((a.name ?? '').trim().length, `${where} name`).toBeGreaterThan(2);
        expect(LIBRARY_PATTERNS.has(a.pattern) || /^vw_[a-z_]+$/.test(a.pattern), `${where} pattern ${a.pattern}`).toBe(true);
        expect(ANIM_IDS as readonly string[], where).toContain(a.anim);
        expect(DAMAGE_TYPES, where).toContain(a.dtype);
        expect(a.telegraph, `${where} telegraph set`).toBeDefined();
        expect(TELEGRAPHS.has(a.telegraph ?? ''), where).toBe(true);
        expect(a.cooldown, where).toBeGreaterThanOrEqual(0);
        expect(a.range[0], where).toBeLessThanOrEqual(a.range[1]);
        expect(a.range[0], where).toBeGreaterThanOrEqual(0);
        expect(a.windup, where).toBeGreaterThanOrEqual(0);
        expect(a.recover, where).toBeGreaterThanOrEqual(0);
        expect(a.dmg, where).toBeGreaterThanOrEqual(0);
        expect(Object.keys(a.params).length, `${where} params`).toBeGreaterThan(0);
        for (const [k, v] of Object.entries(a.params)) expect(Number.isFinite(v), `${where}.params.${k}`).toBe(true);
        expect(a.vfx ?? '', `${where} vfx`).toMatch(VFX_RE);
        expect(a.audio ?? '', `${where} audio`).toMatch(/^sfx_vw_[a-z0-9_]+$/);
        if (isDamaging(a)) {
          expect(a.windup, `${where}: damaging attacks need windup ≥ 0.45`).toBeGreaterThanOrEqual(0.45);
          expect(a.telegraph, `${where}: damaging attacks need a telegraph`).not.toBe('none');
        }
        if (a.status) {
          expect(STATUS_IDS, where).toContain(a.status.id);
          expect(a.status.chance, where).toBeGreaterThan(0);
          expect(a.status.chance, where).toBeLessThanOrEqual(1);
        }
        if (a.proj) expect(projIds.has(a.proj), `${where}: proj ${a.proj}`).toBe(true);
        if (a.zone) expect(zoneIds.has(a.zone), `${where}: zone ${a.zone}`).toBe(true);
        if (a.summon) expect(enemyIds.has(a.summon), `${where}: summon ${a.summon} must be an own EnemyDef`).toBe(true);
        if (['shot', 'spread', 'burst', 'ring', 'spiral', 'mortar'].includes(a.pattern)) expect(a.proj, `${where} needs proj`).toBeDefined();
        if (a.pattern === 'summon' || a.pattern === 'vw_brood_urn' || a.pattern === 'vw_mirage_split') {
          expect(a.summon, `${where} needs summon`).toBeDefined();
        }
        if (a.pattern === 'vw_glyph') expect(a.zone, `${where} needs zone`).toBeDefined();
        if (a.minDifficulty !== undefined) expect([1, 2, 3]).toContain(a.minDifficulty);
      }
    }
  });

  it("bosses' big hits are telegraphed for 0.9–1.6 s", () => {
    for (const b of VW_BOSSES) {
      for (const a of b.attacks.filter((x) => x.dmg >= 1.5)) {
        expect(a.windup, `${b.id}.${a.id}`).toBeGreaterThanOrEqual(0.9);
        expect(a.windup, `${b.id}.${a.id}`).toBeLessThanOrEqual(1.6);
      }
    }
  });

  it('no two enemies share the same attack set', () => {
    const sig = ALL.map((e) => e.attacks.map((a) => `${a.pattern}:${a.dtype}:${a.telegraph}`).sort().join('|'));
    expect(unique(sig)).toBe(true);
    const names = ALL.map((e) => e.attacks.map((a) => a.id).sort().join('|'));
    expect(unique(names)).toBe(true);
  });

  it('projectiles and zones are well-formed and all used', () => {
    for (const p of VW_PROJECTILES) {
      expect(p.visual, p.id).toMatch(PROJ_VISUAL_RE);
      expect(p.speed, p.id).toBeGreaterThan(0);
      expect(p.radius, p.id).toBeGreaterThan(0);
      expect(p.lifetime, p.id).toBeGreaterThan(0);
      checkEffects(p.onHit, `${p.id}.onHit`);
    }
    for (const z of ALL_ZONES) {
      expect(z.visual, z.id).toMatch(ZONE_VISUAL_RE);
      expect((z.name ?? '').trim().length, z.id).toBeGreaterThan(2);
      expect(z.radius, z.id).toBeGreaterThan(0);
      expect(z.duration, z.id).toBeGreaterThan(0);
      expect(z.tickInterval, z.id).toBeGreaterThan(0);
      expect(z.tags.length, z.id).toBeGreaterThan(0);
      checkEffects(z.enemyTick, `${z.id}.enemyTick`);
      checkEffects(z.allyTick, `${z.id}.allyTick`);
    }
    const usedProj = new Set(ALL.flatMap((e) => e.attacks.map((a) => a.proj)));
    for (const p of VW_PROJECTILES) expect(usedProj.has(p.id), `${p.id} unused`).toBe(true);
    const usedZones = new Set<string | undefined>([
      ...ALL.flatMap((e) => e.attacks.map((a) => a.zone)),
      ...VW_BOSS_MECHANICS.map((m) => m.refs.zone),
      ...VW_BOONS.flatMap((b) => (b.bundle.triggers ?? []).flatMap((t) => t.effects.map((fx) => (fx.op === 'zone' ? fx.zone : undefined)))),
    ]);
    for (const z of ALL_ZONES) expect(usedZones.has(z.id), `${z.id} unused`).toBe(true);
  });
});

describe('vw: bosses', () => {
  it('phases, attack references, music, arena states', () => {
    for (const b of VW_BOSSES) {
      const short = b.id.replace(/^boss_|^vw_mb_/, '');
      const attackIds = new Set(b.attacks.map((a) => a.id));
      expect(b.phases[0]?.hpBelow, b.id).toBe(1);
      const referenced = new Set<string>();
      b.phases.forEach((ph, i) => {
        const where = `${b.id} phase ${i + 1}`;
        expect(ph.name.trim().length, where).toBeGreaterThan(2);
        if (i > 0) expect(ph.hpBelow, where).toBeLessThan(b.phases[i - 1]?.hpBelow ?? 0);
        expect(ph.hpBelow, where).toBeGreaterThan(0);
        expect(ph.attacks.length, where).toBeGreaterThanOrEqual(4);
        expect(unique(ph.attacks), where).toBe(true);
        for (const id of ph.attacks) {
          expect(attackIds.has(id), `${where}: attack ${id} missing on boss`).toBe(true);
          referenced.add(id);
        }
        // Every phase must be playable on the lowest difficulty outside NG+.
        const base = ph.attacks.map((id) => b.attacks.find((a) => a.id === id)).filter((a) => a && !a.minDifficulty && !a.ngPlus && (a.weight ?? 1) > 0);
        expect(base.length, `${where}: base attacks`).toBeGreaterThanOrEqual(4);
        expect(ph.music, where).toBe(`music_boss_${short}_p${i + 1}`);
        expect(ph.arenaState ?? '', where).toMatch(/^vw_[a-z0-9_]+$/);
        docHas(`\`${ph.arenaState}\``, `${where}: arenaState documented`);
        expect((ph.onEnter?.announce ?? '').trim().length, `${where} announce`).toBeGreaterThan(3);
        checkEffects(ph.onEnter?.effects, `${where}.onEnter`);
        if (ph.onEnter?.script) docHas(`\`${ph.onEnter.script}\``, `${where}: onEnter script documented`);
        if (ph.onEnter?.cutscene) expect(ph.onEnter.cutscene).toMatch(/^cs_/);
        for (const m of ph.mechanics ?? []) {
          expect(REUSABLE_MECHANICS.has(m) || /^vw_[a-z_]+$/.test(m), `${where}: mechanic ${m}`).toBe(true);
          const spec = VW_BOSS_MECHANICS.find((s) => s.mechanic === m && s.boss === b.id && s.phases.includes(i + 1));
          expect(spec, `${where}: params for mechanic ${m}`).toBeDefined();
          docHas(`**\`${m}\`**`, `mechanic ${m} documented`);
        }
      });
      // Attacks not in any phase list must be rule-triggered (enrage or follow-up).
      for (const a of b.attacks) {
        if (!referenced.has(a.id)) expect(a.pattern === 'enrage' || a.params.followUp === 1, `${b.id}.${a.id} unreferenced`).toBe(true);
      }
      expect(b.enrageAfter ?? 0, b.id).toBeGreaterThan(120);
      expect(b.attacks.filter((a) => a.pattern === 'enrage'), b.id).toHaveLength(1);
      expect(b.trophy, b.id).toBe(`trophy_${short}`);
      expect(b.arena, b.id).toBe(`arena_${short}`);
      docHas(`\`${b.arena}\``, `${b.arena} documented`);
      expect(b.title.trim().length, b.id).toBeGreaterThan(5);
      expect(b.lore.trim().length, b.id).toBeGreaterThan(80);
      expect((b.voiceProfile ?? '').trim().length, b.id).toBeGreaterThan(30);
      expect(b.ccResist ?? 0, b.id).toBeGreaterThanOrEqual(0.8);
    }
  });

  it('seal wardens have two phases', () => {
    for (const w of VW_MINIBOSSES) {
      expect(w.introCutscene, w.id).toBe(`cs_${w.id}_intro`);
      expect(w.phases, w.id).toHaveLength(2);
      expect(w.phases[1]?.hpBelow, w.id).toBe(0.5);
      expect(w.loot).toBe('loot_miniboss');
    }
  });

  it('main boss: phases, attack variety, gating, co-op mechanic, cutscenes', () => {
    const b = VW_BOSS;
    expect(b.phases.length).toBeGreaterThanOrEqual(3);
    expect(b.phases.map((p) => p.hpBelow)).toEqual([1, 0.65, 0.3]);
    expect(b.phases.map((p) => p.name)).toEqual(['Der Hunger', 'Das Archiv', 'Der Name']);
    expect(new Set(b.attacks.map((a) => a.id)).size).toBeGreaterThanOrEqual(8);
    expect(new Set(b.attacks.map((a) => a.pattern)).size).toBeGreaterThanOrEqual(8);
    for (const id of BRIEF_BOSS_ATTACKS) expect(b.attacks.some((a) => a.id === id), `brief attack ${id}`).toBe(true);
    expect(b.attacks.some((a) => a.minDifficulty === 2)).toBe(true);
    expect(b.attacks.some((a) => a.minDifficulty === 3)).toBe(true);
    expect(b.attacks.some((a) => a.ngPlus)).toBe(true);
    expect(b.attacks.find((a) => a.id === 'alles_vergessen')?.ngPlus).toBe(true);
    expect(b.introCutscene).toBe('cs_boss_sandverschlinger_intro');
    expect(b.deathCutscene).toBe('cs_boss_sandverschlinger_death');
    expect(b.loot).toBe('loot_boss');
    // Mandatory co-op mechanic "Der Name" with solo fallback (Seelenecho) in phases II and III.
    expect(b.phases[1]?.mechanics).toContain('vw_name_syllables');
    expect(b.phases[2]?.mechanics).toContain('vw_name_syllables');
    const name = VW_BOSS_MECHANICS.find((m) => m.mechanic === 'vw_name_syllables');
    expect(name?.params.soloEcho).toBeGreaterThan(0);
    expect(name?.refs.order).toBe('ME+REK,THO+LEN');
    expect(name?.refs.syllables.split(',')).toHaveLength(name?.params.plates ?? 0);
    const devour = VW_BOSS_MECHANICS.find((m) => m.mechanic === 'vw_devour');
    expect(devour?.params.soloBellyHpPct).toBeGreaterThan(0);
    // schlund is in every phase (its follow-up carries the devour mechanic).
    for (const ph of b.phases) expect(ph.attacks).toContain('schlund');
  });

  it('mechanic table only references existing content', () => {
    for (const m of VW_BOSS_MECHANICS) {
      const boss = VW_BOSSES.find((b) => b.id === m.boss);
      expect(boss, m.mechanic).toBeDefined();
      for (const p of m.phases) {
        expect(boss?.phases[p - 1]?.mechanics ?? [], `${m.boss} phase ${p} lists ${m.mechanic}`).toContain(m.mechanic);
      }
      expect(Object.keys(m.params).length, m.mechanic).toBeGreaterThan(0);
      if (m.refs.enemy) expect(enemyIds.has(m.refs.enemy), m.mechanic).toBe(true);
      if (m.refs.zone) expect(zoneIds.has(m.refs.zone), m.mechanic).toBe(true);
      if (m.refs.prop) expect(propIds.has(m.refs.prop), m.mechanic).toBe(true);
      if (m.refs.hazard) expect(hazardIds.has(m.refs.hazard), m.mechanic).toBe(true);
      for (const key of ['attack', 'wrongAttack', 'afterAttack'] as const) {
        const id = m.refs[key];
        if (id) expect(boss?.attacks.some((a) => a.id === id), `${m.mechanic}.${key} ${id}`).toBe(true);
      }
    }
  });
});

describe('vw: region and expeditions', () => {
  it('region definition', () => {
    const r = VW_REGION;
    expect(r.id).toBe('vergessene_wueste');
    expect(r.order).toBe(5);
    expect(r.roomGen).toBe('gen_vergessene_wueste');
    expect(r.themes).toEqual(BRIEF_THEMES);
    expect(r.enemies.map((e) => e.id).sort()).toEqual(Object.keys(ROSTER).sort());
    for (const e of r.enemies) expect(e.weight, e.id).toBeGreaterThan(0);
    expect(r.minibosses).toEqual(WARDENS);
    expect(r.boss).toBe(BOSS);
    for (const h of r.hazards) expect(hazardIds.has(h), `hazard ${h}`).toBe(true);
    for (const h of BRIEF_HAZARDS) expect(r.hazards, h).toContain(h);
    expect(r.weather).toEqual(['still_noon', 'heat_shimmer', 'sandstorm', 'dust_devils']);
    expect(r.mechanics).toHaveLength(4);
    for (const m of r.mechanics) expect(m.trim().length).toBeGreaterThan(60);
    expect(r.music).toEqual({ explore: 'music_vw_explore', combat: 'music_vw_combat', elite: 'music_vw_elite' });
    expect(r.ambience).toBe('ambient_vw');
    expect(r.unlockFlag).toBe('region_vergessene_wueste_unlocked');
    expect(r.materials).toEqual(['mat_vw_sonnenglas', 'mat_vw_skarabaeenpanzer']);
    expect(r.enemyMods).toEqual([
      { stat: 'res_fire', op: 'add', value: 0.2 },
      { stat: 'res_nature', op: 'add', value: -0.2 },
    ]);
    expect(r.color).toBe('#b08a52');
    expect(iconOk(r.icon)).toBe(true);
    expect(r.levels[0]).toBeLessThan(r.levels[1]);
    expect(r.name.length).toBeGreaterThan(3);
    expect(r.subtitle.length).toBeGreaterThan(3);
    expect(r.desc.length).toBeGreaterThan(60);
    expect(r.expeditions).toBe(VW_EXPEDITIONS);
  });

  it('story expeditions: layers, finales, flag chain, story wiring', () => {
    const [e1, e2, e3] = VW_EXPEDITIONS;
    expect(VW_EXPEDITIONS).toHaveLength(3);
    expect(VW_EXPEDITIONS.map((x) => x.layers)).toEqual([8, 10, 11]);
    expect(VW_EXPEDITIONS.map((x) => x.finale)).toEqual(['miniboss', 'miniboss', 'boss']);
    expect(VW_EXPEDITIONS.map((x) => x.finaleEnemy)).toEqual([...WARDENS, BOSS]);
    expect(e1?.requiresFlag).toBe(VW_REGION.unlockFlag);
    expect(e2?.requiresFlag).toBe(e1?.completeFlag);
    expect(e3?.requiresFlag).toBe(e2?.completeFlag);
    VW_EXPEDITIONS.forEach((x, i) => {
      const n = i + 1;
      expect(x.completeFlag).toBe(`exp_vw_exp${n}_done`);
      expect(x.introCutscene).toBe(`cs_vw_exp${n}_intro`);
      expect(x.outroCutscene).toBe(`cs_vw_exp${n}_outro`);
      expect(x.storyBeats).toEqual([`sb_vw_${2 * n - 1}`, `sb_vw_${2 * n}`]);
      expect(x.mainQuest).toBe(`mq_vw_${n}`);
      expect(x.enemyLevel).toBeGreaterThanOrEqual(VW_REGION.levels[0]);
      expect(x.enemyLevel).toBeLessThanOrEqual(VW_REGION.levels[1]);
      if (i > 0) expect(x.enemyLevel).toBeGreaterThan(VW_EXPEDITIONS[i - 1]?.enemyLevel ?? 0);
      expect(x.name.trim().length).toBeGreaterThan(3);
      expect(x.desc.trim().length).toBeGreaterThan(40);
      expect(enemyIds.has(x.finaleEnemy)).toBe(true);
    });
    // Every stage has enough enemy variety.
    expect(VW_ENEMIES.filter((e) => (e.minStage ?? 1) <= 1).length).toBeGreaterThanOrEqual(4);
  });

  it('hazards', () => {
    for (const h of VW_HAZARDS) {
      expect(h.name.trim().length, h.id).toBeGreaterThan(3);
      expect(h.desc.trim().length, h.id).toBeGreaterThan(40);
      expect(GENERIC_HAZARD_SCRIPTS.has(h.script) || /^vw_[a-z_]+$/.test(h.script), `${h.id} script ${h.script}`).toBe(true);
      docHas(`\`${h.script}\``, `hazard script ${h.script} documented`);
      docHas(`\`${h.id}\``, `hazard ${h.id} documented`);
      expect(Object.keys(h.params).length, h.id).toBeGreaterThanOrEqual(4);
      const row = DOC.split('\n').find((l) => l.startsWith(`| \`${h.script}\``)) ?? '';
      expect(Object.keys(h.params).filter((k) => !mentionsParam(row, k)), `${h.id}: undocumented params of ${h.script}`).toEqual([]);
      if (h.status) expect(STATUS_IDS, h.id).toContain(h.status);
      if (h.dtype) expect(DAMAGE_TYPES, h.id).toContain(h.dtype);
      expect(h.visual, h.id).toMatch(ZONE_VISUAL_RE);
      expect(VW_REGION.hazards, h.id).toContain(h.id);
    }
    expect(VW_HAZARDS.some((h) => GENERIC_HAZARD_SCRIPTS.has(h.script))).toBe(true);
  });

  it('props', () => {
    expect(VW_PROPS.length).toBeGreaterThanOrEqual(16);
    for (const id of BRIEF_PROPS) expect(propIds.has(id), `brief prop ${id}`).toBe(true);
    for (const p of VW_PROPS) {
      expect(p.visual, p.id).toBe(p.id);
      expect(p.radius, p.id).toBeGreaterThanOrEqual(0);
      expect(p.radius, p.id).toBeLessThanOrEqual(3);
      expect(p.region, p.id).toBe('vergessene_wueste');
      if (p.tall) expect(p.radius, `${p.id}: tall props block`).toBeGreaterThan(0);
      if (p.destructible) {
        expect(p.destructible.hp, p.id).toBeGreaterThan(0);
        expect(p.radius, p.id).toBeGreaterThan(0);
        if (p.destructible.loot) expect(p.destructible.loot, p.id).toMatch(/^loot_/);
        checkEffects(p.destructible.onDestroy, `${p.id}.onDestroy`);
      }
      docHas(`| \`${p.id}\` |`, `prop ${p.id} has a visual brief`);
    }
    expect(VW_PROPS.filter((p) => p.radius === 0).map((p) => p.id).sort()).toEqual(['vw_awning_tattered', 'vw_dune_ridge', 'vw_gold_tablet']);
    expect(VW_PROPS.filter((p) => p.tall).length).toBeGreaterThanOrEqual(6);
    const destructible = VW_PROPS.filter((p) => p.destructible);
    expect(destructible.length).toBeGreaterThanOrEqual(3);
    expect(destructible.filter((p) => p.destructible?.loot).length).toBeGreaterThanOrEqual(2);
    expect(destructible.filter((p) => p.destructible?.explodes).length).toBeGreaterThanOrEqual(1);
  });

  it('boons and modifiers', () => {
    expect(VW_BOONS.length).toBeGreaterThanOrEqual(6);
    expect(VW_BOONS.length).toBeLessThanOrEqual(8);
    let tagMods = 0;
    for (const b of VW_BOONS) {
      expect(b.name.trim().length, b.id).toBeGreaterThan(3);
      expect(b.desc.trim().length, b.id).toBeGreaterThan(40);
      expect(iconOk(b.icon), `${b.id} icon ${b.icon}`).toBe(true);
      expect(RARITIES, b.id).toContain(b.rarity);
      const triggers = b.bundle.triggers ?? [];
      const mods = b.bundle.abilityMods ?? [];
      expect(triggers.length + mods.length, `${b.id}: more than plain stats`).toBeGreaterThan(0);
      for (const t of triggers) {
        expect(TRIGGER_EVENTS.has(t.on), `${b.id} trigger ${t.on}`).toBe(true);
        expect(t.id ?? '', b.id).toMatch(new RegExp(`^${b.id}_`));
        expect(t.effects.length, b.id).toBeGreaterThan(0);
        checkEffects(t.effects, `${b.id}.${t.id}`);
      }
      for (const m of mods) {
        expect(m.ability, b.id).toMatch(/^(tag|slot):[a-z_]+$/);
        tagMods++;
      }
      if (b.duoWith) expect(VW_BOONS.find((o) => o.id === b.duoWith)?.duoWith, `${b.id} duo is mutual`).toBe(b.id);
    }
    expect(tagMods).toBeGreaterThanOrEqual(3);
    expect(unique(VW_BOONS.flatMap((b) => (b.bundle.triggers ?? []).map((t) => t.id ?? '')))).toBe(true);

    expect(VW_MODIFIERS).toHaveLength(2);
    for (const m of VW_MODIFIERS) {
      expect(m.name.trim().length, m.id).toBeGreaterThan(3);
      expect(m.desc.trim().length, m.id).toBeGreaterThan(40);
      expect(iconOk(m.icon), `${m.id} icon`).toBe(true);
      expect(m.risk, m.id).toBeGreaterThan(0);
      expect(m.risk, m.id).toBeLessThanOrEqual(0.5);
      if (m.script) docHas(`\`${m.script}\``, `modifier script ${m.script} documented`);
    }
  });
});

describe('vw: requirement document', () => {
  it('has the three required sections', () => {
    for (const h of ['## Engine-Anforderungen', '## Art-Anforderungen', '## Begegnungsdesign']) docHas(`\n${h}\n`);
  });

  it('specifies every custom pattern and every library pattern with the params used', () => {
    const custom = new Set<string>();
    const missing: string[] = [];
    const sections = DOC.split('\n**`');
    for (const e of ALL) {
      for (const a of e.attacks) {
        const keys = Object.keys(a.params).filter((k) => k !== 'cdGroup' && k !== 'supersedes'); // shared conventions
        if (LIBRARY_PATTERNS.has(a.pattern)) {
          const row = DOC.split('\n').find((l) => l.startsWith(`| \`${a.pattern}\` |`));
          if (!row) missing.push(`row for library pattern ${a.pattern}`);
          else for (const k of keys) if (!mentionsParam(row, k)) missing.push(`${a.pattern}.${k} (${e.id}.${a.id})`);
        } else {
          custom.add(a.pattern);
          const spec = sections.filter((sec) => sec.startsWith(`${a.pattern}\`**`)).join('\n');
          if (!spec) missing.push(`spec for custom pattern ${a.pattern}`);
          else for (const k of keys) if (!mentionsParam(spec, k)) missing.push(`${a.pattern}.${k} (${e.id}.${a.id})`);
        }
      }
    }
    expect(missing).toEqual([]);
    docHas(`### (a) Eigene Angriffsmuster (${custom.size})`);
    // Reverse direction: the document must not demand scripts the data does not use.
    const usedLibrary = new Set(ALL.flatMap((e) => e.attacks.map((x) => x.pattern)).filter((x) => LIBRARY_PATTERNS.has(x)));
    const sectionB = DOC.slice(DOC.indexOf('### (b)'), DOC.indexOf('### (c)'));
    const rowIds = [...sectionB.matchAll(/^\| `([a-z_]+)` \|/gm)].map((m) => m[1] ?? '');
    expect(rowIds.sort()).toEqual([...usedLibrary].sort());
    docHas(`(${usedLibrary.size})\n\n| Muster |`);
    const specIds = new Set([...DOC.matchAll(/^\*\*`([a-z_]+)`\*\*/gm)].map((m) => m[1] ?? ''));
    const mechanicIds = new Set(VW_BOSS_MECHANICS.map((m) => m.mechanic));
    const arenaIds = new Set(VW_BOSSES.map((b) => b.arena));
    for (const id of specIds) expect(custom.has(id) || mechanicIds.has(id) || arenaIds.has(id), `doc specifies unused id ${id}`).toBe(true);
    docHas('`cdGroup`');
    docHas('`supersedes');
  });

  it('documents every mechanic param, ai param, enemy model, theme and zone tag', () => {
    const missing: string[] = [];
    const sections = DOC.split('\n**`');
    for (const m of VW_BOSS_MECHANICS) {
      const spec = sections.filter((sec) => sec.startsWith(`${m.mechanic}\`**`)).join('\n');
      for (const k of Object.keys(m.params)) if (!mentionsParam(spec, k)) missing.push(`${m.mechanic}.${k} (${m.boss})`);
    }
    const aiSection = DOC.slice(DOC.indexOf('### (e)'), DOC.indexOf('### (f)'));
    expect(aiSection.length).toBeGreaterThan(500);
    for (const e of ALL) {
      const rows = DOC.split('\n').filter((l) => l.startsWith(`| \`${e.id}\` |`));
      if (rows.length < 2) missing.push(`${e.id}: AI row and model brief`);
      for (const k of Object.keys(e.ai.params ?? {})) {
        if (!mentionsParam(aiSection, k)) missing.push(`${e.id}: ai param ${k}`);
      }
    }
    expect(missing).toEqual([]);
    for (const t of VW_REGION.themes) expect(DOC.split('\n').filter((l) => l.startsWith(`| \`${t}\` |`)).length, t).toBe(2);
    for (const tag of ['quicksand', 'glass_shards', 'smudgeable', 'time_slow', 'swarm']) {
      expect(ALL_ZONES.some((z) => z.tags.includes(tag)), `zone tag ${tag} used`).toBe(true);
      docHas(`\`${tag}\``, `zone tag ${tag}`);
    }
    docHas('gen_vergessene_wueste');
  });
});

describe('vw: German texts', () => {
  it('no empty player-facing text anywhere', () => {
    const TEXT_KEYS = new Set(['name', 'desc', 'weakness', 'title', 'lore', 'subtitle', 'announce', 'voiceProfile']);
    let seen = 0;
    const walk = (v: unknown, path: string): void => {
      if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
      else if (v && typeof v === 'object') {
        for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
          if (k === 'params' || k === 'args' || k === 'refs') continue;
          if (TEXT_KEYS.has(k)) {
            expect(typeof x, `${path}.${k}`).toBe('string');
            expect((x as string).trim().length, `${path}.${k} empty`).toBeGreaterThan(1);
            expect(x as string, `${path}.${k}: no ASCII umlaut substitutes`).not.toMatch(/\b(fuer|ueber|waehrend|koennen|naechste|Gegner erhaelt|Schluessel|Waechter|Wueste)\b/);
            seen++;
          } else walk(x, `${path}.${k}`);
        }
      }
    };
    walk({ ALL, VW_ZONES, VW_BOON_ZONES, VW_HAZARDS, VW_BOONS, VW_MODIFIERS, VW_REGION }, 'vw');
    expect(seen).toBeGreaterThan(150);
  });
});
