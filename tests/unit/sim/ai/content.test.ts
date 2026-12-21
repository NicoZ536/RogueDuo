/** Data self-test of the Flüsterwald enemy content: references, scripts, coverage and text hygiene. */
import { describe, expect, it } from 'vitest';
import { isBossDef } from '../../../../src/data/registry';
import type { BossDef, EffectOp, EnemyDef } from '../../../../src/data/types';
import { BOSS_WALDHUETER, FW_BOSSES, FW_ENEMIES, FW_PROJECTILES, FW_WARDENS, FW_ZONES } from '../../../../src/data/content/enemies/fluesterwald';
import { ELITE_AFFIXES } from '../../../../src/data/content/enemies/affixes';
import { ANIM_IDS } from '../../../../src/data/types';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';
import { getAiArchetype, getAttackPattern } from '../../../../src/sim/enemies/ai';
import { getBossMechanic } from '../../../../src/sim/enemies/boss';
import { getEliteAffixScript } from '../../../../src/sim/enemies/elite';
import { DB } from './kit';

const ALL: (EnemyDef | BossDef)[] = [...FW_ENEMIES, ...FW_BOSSES];
const ROSTER = ['fw_dornling', 'fw_moderwolf', 'fw_borkenwaechter', 'fw_sporenschuetze', 'fw_nebelhexe', 'fw_wurzelmutter', 'fw_schattenpirscher', 'fw_alter_hirsch', 'fw_irrlicht'];

function ops(def: EnemyDef | BossDef): EffectOp[] {
  const out: EffectOp[] = [...(def.onDeath ?? [])];
  if (isBossDef(def)) for (const ph of def.phases) out.push(...(ph.onEnter?.effects ?? []));
  return out;
}

describe('Flüsterwald enemy content', () => {
  it('registers the nine roster ids, both wardens and the boss', () => {
    expect(FW_ENEMIES.map((e) => e.id).sort()).toEqual([...ROSTER].sort());
    expect(FW_WARDENS.map((e) => e.id)).toEqual(['fw_mb_dornenkoenigin', 'fw_mb_hohler_ritter']);
    expect(BOSS_WALDHUETER.id).toBe('boss_waldhueter');
    expect(BOSS_WALDHUETER.name).toBe('Der uralte Waldhüter');
    for (const def of ALL) {
      expect(DB.enemies.get(def.id)).toBe(def);
      expect(def.model, def.id).toBe(def.id);
      expect(def.region).toBe('fluesterwald');
    }
    // one enemy per role of the region roster
    const cats = FW_ENEMIES.map((e) => e.category).sort();
    expect(cats).toEqual(['armored', 'assassin', 'brute', 'caster', 'melee', 'ranged', 'summoner', 'support', 'swarmer']);
    expect(new Set(FW_ENEMIES.map((e) => e.ai.archetype)).size).toBeGreaterThanOrEqual(8);
  });

  it('every archetype, attack pattern, projectile, zone, summon, status and mechanic reference resolves', () => {
    const ids = new Set<string>();
    for (const def of ALL) {
      expect(getAiArchetype(def.ai.archetype), `${def.id} archetype`).toBeDefined();
      const carriers = new Set<string>();
      if (isBossDef(def)) for (const ph of def.phases) for (const m of ph.mechanics ?? []) carriers.add(m);
      for (const atk of def.attacks) {
        expect(ids.has(atk.id), `duplicate attack id ${atk.id}`).toBe(false);
        ids.add(atk.id);
        expect(atk.id.startsWith(def.id)).toBe(true);
        if (carriers.has(atk.pattern)) {
          // parameter carrier of a mechanic: never selectable
          expect(atk.weight, atk.id).toBe(0);
          expect(getBossMechanic(atk.pattern), atk.id).toBeDefined();
        } else {
          expect(getAttackPattern(atk.pattern), `${atk.id} pattern ${atk.pattern}`).toBeDefined();
          expect(atk.name && atk.name.length > 2, atk.id).toBe(true);
          expect(atk.range[1]).toBeGreaterThanOrEqual(atk.range[0]);
        }
        expect(ANIM_IDS.includes(atk.anim), atk.id).toBe(true);
        expect(DAMAGE_TYPES.includes(atk.dtype), atk.id).toBe(true);
        if (atk.proj) expect(DB.projectiles.has(atk.proj), `${atk.id} proj`).toBe(true);
        if (atk.zone) expect(DB.zones.has(atk.zone), `${atk.id} zone`).toBe(true);
        if (atk.summon) expect(DB.enemies.has(atk.summon), `${atk.id} summon`).toBe(true);
        if (atk.status) expect(STATUS_IDS.includes(atk.status.id), atk.id).toBe(true);
        if (atk.chain) expect(def.attacks.some((a) => a.id === atk.chain), `${atk.id} chain`).toBe(true);
        // damaging attacks are announced long enough to react
        const damaging = atk.dmg > 0 && !carriers.has(atk.pattern);
        if (damaging) expect(atk.windup, `${atk.id} windup`).toBeGreaterThanOrEqual(0.4);
        if (['shot', 'spread', 'burst', 'ring', 'spiral'].includes(atk.pattern) && atk.pattern !== 'ring') expect(atk.proj, atk.id).toBeDefined();
        if (['summon'].includes(atk.pattern)) expect(atk.summon, atk.id).toBeDefined();
        if (['mine', 'trail'].includes(atk.pattern)) expect(atk.zone, atk.id).toBeDefined();
      }
      for (const st of def.statusImmune ?? []) expect(STATUS_IDS.includes(st)).toBe(true);
      for (const op of ops(def)) {
        if (op.op === 'status') expect(STATUS_IDS.includes(op.status)).toBe(true);
        if (op.op === 'zone') expect(DB.zones.has(op.zone)).toBe(true);
      }
    }
    for (const p of FW_PROJECTILES) expect(DB.projectiles.get(p.id)).toBe(p);
    for (const z of FW_ZONES) expect(DB.zones.get(z.id)).toBe(z);
  });

  it('bosses: phases reference existing attacks, thresholds descend, mechanics are registered', () => {
    for (const def of FW_BOSSES) {
      expect(def.phases[0].hpBelow).toBe(1);
      for (let i = 1; i < def.phases.length; i++) expect(def.phases[i].hpBelow).toBeLessThan(def.phases[i - 1].hpBelow);
      const used = new Set<string>();
      for (const ph of def.phases) {
        expect(ph.name.length).toBeGreaterThan(2);
        for (const id of ph.attacks) {
          expect(def.attacks.some((a) => a.id === id), `${def.id} phase attack ${id}`).toBe(true);
          used.add(id);
        }
        for (const m of ph.mechanics ?? []) {
          expect(getBossMechanic(m), `${def.id} mechanic ${m}`).toBeDefined();
          expect(def.attacks.some((a) => a.pattern === m && a.weight === 0), `${def.id} carrier for ${m}`).toBe(true);
        }
        for (const m of Object.keys(ph.mechanicParams ?? {})) expect((ph.mechanics ?? []).includes(m)).toBe(true);
      }
      // every attack is used by some phase, is a mechanic carrier or the enrage carrier
      for (const atk of def.attacks) {
        const carrier = atk.weight === 0 && (getBossMechanic(atk.pattern) !== undefined || atk.pattern === 'enrage');
        expect(used.has(atk.id) || carrier, `${atk.id} unused`).toBe(true);
      }
      expect(def.title.length).toBeGreaterThan(3);
      expect(def.lore.length).toBeGreaterThan(40);
      expect(def.trophy.startsWith('trophy_')).toBe(true);
      expect(def.arena.startsWith('arena_')).toBe(true);
      expect(def.enrageAfter).toBeGreaterThan(60);
    }
    for (const w of FW_WARDENS) {
      expect(w.category).toBe('miniboss');
      expect(w.phases.length).toBe(2);
    }
    expect(FW_WARDENS[1].phases.every((p) => p.mechanics?.includes('weak_point'))).toBe(true);
    expect(FW_WARDENS[1].attacks.some((a) => a.pattern === 'charge' && (a.params.wallStun ?? 0) > 0)).toBe(true);
  });

  it('boss_waldhueter: ≥ 3 phases, ≥ 8 distinct attack patterns, rune mechanic, arena states, difficulty / NG+ extras', () => {
    const b = BOSS_WALDHUETER;
    expect(b.category).toBe('boss');
    expect(b.phases.length).toBeGreaterThanOrEqual(3);
    expect(b.arena).toBe('arena_waldhueter');
    expect(b.trophy).toBe('trophy_waldhueter');
    expect(b.introCutscene).toBe('cs_boss_waldhueter_intro');
    expect(b.deathCutscene).toBe('cs_boss_waldhueter_death');
    const real = b.attacks.filter((a) => (a.weight ?? 1) > 0 || (a.params.priority ?? 0) > 0);
    expect(real.length).toBeGreaterThanOrEqual(8);
    expect(new Set(real.map((a) => a.pattern)).size).toBeGreaterThanOrEqual(8);
    expect(b.phases.some((p) => p.mechanics?.includes('rune_channel'))).toBe(true);
    const states = b.phases.map((p) => p.arenaState);
    expect(new Set(states).size).toBe(b.phases.length);
    expect(states.every((s) => !!s)).toBe(true);
    expect(b.phases.every((p) => !!p.music)).toBe(true);
    expect(b.attacks.some((a) => (a.minDifficulty ?? 0) >= 2)).toBe(true);
    expect(b.attacks.some((a) => (a.minDifficulty ?? 0) >= 3)).toBe(true);
    expect(b.attacks.some((a) => a.ngPlus)).toBe(true);
    // gated attacks are listed in at least one phase (otherwise they could never be used)
    for (const a of b.attacks.filter((x) => x.minDifficulty !== undefined || x.ngPlus)) expect(b.phases.some((p) => p.attacks.includes(a.id)), a.id).toBe(true);
    // he never says "ich" (STORY_BIBLE §3.1)
    for (const ph of b.phases) expect(/\bich\b/i.test(ph.onEnter?.announce ?? '')).toBe(false);
  });

  it('texts: German bestiary entries with a weakness hint, typographic hygiene, values inside the balance bands', () => {
    for (const def of ALL) {
      expect(def.name.length, def.id).toBeGreaterThan(3);
      expect(def.desc.length, def.id).toBeGreaterThan(60);
      expect(def.weakness.length, def.id).toBeGreaterThan(40);
      for (const text of [def.name, def.desc, def.weakness, isBossDef(def) ? def.lore + def.title : '']) {
        expect(/["”»«]|\.\.\.| - /.test(text), `${def.id}: ${text}`).toBe(false);
        // umlauts are written out, never transliterated
        expect(/\b(fuer|ueber|koennen|waehrend|Koenig|Schoessling|Huter|Waechter|grosse?)\b/.test(text), `${def.id}: ${text}`).toBe(false);
      }
      // the Flüsterwald rule: nothing "dies" here
      expect(/\bstirbt\b|\bsterben\b/.test(def.desc + def.weakness), def.id).toBe(isBossDef(def) && def.id === 'boss_waldhueter' ? /sterben/.test(def.lore) && false : false);
      expect(def.xp).toBeGreaterThan(0);
      expect(def.threat).toBeGreaterThan(0);
      expect(def.audio?.aggro && def.audio.death, def.id).toBeTruthy();
    }
    const band: Record<string, [number, number, number, number]> = {
      swarmer: [30, 40, 6, 8],
      melee: [60, 80, 10, 12],
      ranged: [45, 55, 8, 10],
      caster: [50, 60, 12, 16],
      armored: [100, 120, 12, 14],
      assassin: [55, 65, 14, 18],
      brute: [150, 200, 18, 24],
      summoner: [60, 70, 6, 8],
      miniboss: [2800, 3500, 16, 28],
      boss: [8000, 10000, 20, 40],
    };
    for (const def of ALL) {
      const b = band[def.category];
      if (!b) continue;
      expect(def.hp, `${def.id} hp`).toBeGreaterThanOrEqual(b[0]);
      expect(def.hp, `${def.id} hp`).toBeLessThanOrEqual(b[1]);
      expect(def.damage, `${def.id} damage`).toBeGreaterThanOrEqual(b[2]);
      expect(def.damage, `${def.id} damage`).toBeLessThanOrEqual(b[3]);
    }
  });

  it('elite affixes: every script is registered', () => {
    for (const a of ELITE_AFFIXES) {
      if (a.script) expect(getEliteAffixScript(a.script), a.id).toBeDefined();
      expect(DB.eliteAffixes.get(a.id)).toBe(a);
    }
    expect(DB.zones.has('elite_fire_trail') && DB.zones.has('elite_poison_cloud') && DB.enemies.has('elite_totem')).toBe(true);
  });
});
