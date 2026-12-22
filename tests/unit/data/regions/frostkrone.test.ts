/**
 * Self-check of region 'frostkrone' (data only): ids, roster, attacks, boss phases and references here; region
 * wiring, hazards, props, boons, texts and the completeness of docs/regions/frostkrone.md in
 * ./frostkrone.world.testkit.ts. Imports only the region's modules and the registry.
 */
import { describe, expect, it } from 'vitest';
import { FK_BOSS, FK_PROJECTILES, FK_WARDENS, FK_ZONES } from '../../../../src/data/content/enemies/frostkrone';
import { FK_BOONS, FK_EXPEDITIONS, FK_HAZARDS, FK_INTERACTABLES, FK_MODIFIERS, FK_PROPS, FK_REGION } from '../../../../src/data/content/world/frostkrone';
import { DB } from '../../../../src/data/registry';
import type { EnemyAttackDef } from '../../../../src/data/types';
import {
  AI_ARCHETYPES, ANIMS, BOSS_ID, DTYPES, LIBRARY_MECHANICS, LIBRARY_PATTERNS, ROSTER, STATUSES, STAT_IDS, TELEGRAPHS,
  WARDEN_IDS, all, attackPrefix, bosses, collectEffects, enemyIds, isDamaging, projIds, propIds, regulars, text, unique,
  zoneIds,
} from './frostkrone.testkit';
import { registerWorldSuites } from './frostkrone.world.testkit';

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
    // tuned by the bot fights (tests/unit/sim/regions/frostkrone/bosses.test.ts)
    for (const w of FK_WARDENS) within(w.hp, 2600, 4000, `${w.id} hp`);
    within(FK_BOSS.hp, 6500, 8000, 'boss hp');
  });

  it('gives no two enemies the same attack set', () => {
    // compared as sets of patterns: once with every attack, once with the ungated base kit only
    const sig = (attacks: readonly EnemyAttackDef[]): string => [...new Set(attacks.map((a) => a.pattern))].sort().join('+');
    expect(unique(all.map((e) => sig(e.attacks)))).toBe(true);
    expect(unique(all.map((e) => sig(e.attacks.filter((a) => a.minDifficulty === undefined && !a.ngPlus))))).toBe(true);
    // and no enemy is a one-trick: at least two different patterns in the base kit (the swarmer has its death burst)
    for (const e of all) {
      const base = new Set(e.attacks.filter((a) => a.minDifficulty === undefined && !a.ngPlus).map((a) => a.pattern));
      if (e.category === 'swarmer') expect(e.onDeath?.length ?? 0, e.id).toBeGreaterThan(0);
      else expect(base.size, e.id).toBeGreaterThanOrEqual(2);
    }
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
      expect(w.introCutscene).toBe(`cs_${w.id}_intro`);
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

registerWorldSuites();
