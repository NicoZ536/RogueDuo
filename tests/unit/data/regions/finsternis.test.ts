/**
 * Self-check of the Finsternis (fi) region content — data contract only, no simulation involved.
 * Imports the two content modules of the region (which self-register) plus the registry and shared vocabularies.
 */
import { describe, expect, it } from 'vitest';
import {
  BOSS_NHAROS,
  FI_BOSSES,
  FI_CUSTOM_PATTERNS,
  FI_ENEMIES,
  FI_LIBRARY_PATTERNS,
  FI_MECHANICS,
  FI_PHASE_SCRIPTS,
  FI_PROJECTILES,
  FI_ZONES,
  NHAROS_ANCHORS,
} from '../../../../src/data/content/enemies/finsternis';
import {
  FI_ARENAS,
  FI_BOONS,
  FI_EXPEDITIONS,
  FI_HAZARDS,
  FI_MODIFIERS,
  FI_PROPS,
  FI_REGION,
  FI_THEMES_BY_STAGE,
} from '../../../../src/data/content/world/finsternis';
import { DB } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type { BossDef, EffectOp, EnemyAttackDef, EnemyDef } from '../../../../src/data/types';
import { DAMAGE_TYPES, RARITIES, STATUS_IDS } from '../../../../src/shared/ids';
import {
  AI_ARCHETYPES,
  ALL_ENEMIES,
  AUDIO_RE,
  BOSS_ID,
  CATEGORY_BY_ID,
  ENEMY_IDS,
  HAZARD_IDS,
  ID_RE,
  PROJ_IDS,
  PROJ_VISUAL_RE,
  PROP_IDS,
  REGULAR_IDS,
  SHARED_HAZARD_SCRIPTS,
  SHARED_MECHANICS,
  TELEGRAPHS,
  THEME_IDS,
  WARDEN_IDS,
  ZONE_IDS,
  ZONE_VISUAL_RE,
  checkBundle,
  checkEffects,
  iconValid,
  inRange,
  isGerman,
  vfxValid,
} from './finsternis.testkit';

describe('finsternis: ids and registration', () => {
  it('registers every definition exactly once under its own id', () => {
    for (const e of ALL_ENEMIES) expect(DB.enemies.get(e.id)).toBe(e);
    for (const p of FI_PROJECTILES) expect(DB.projectiles.get(p.id)).toBe(p);
    for (const z of FI_ZONES) expect(DB.zones.get(z.id)).toBe(z);
    for (const h of FI_HAZARDS) expect(DB.hazards.get(h.id)).toBe(h);
    for (const p of FI_PROPS) expect(DB.props.get(p.id)).toBe(p);
    for (const b of FI_BOONS) expect(DB.boons.get(b.id)).toBe(b);
    for (const m of FI_MODIFIERS) expect(DB.modifiers.get(m.id)).toBe(m);
    expect(DB.regions.get('finsternis')).toBe(FI_REGION);
  });

  it('uses unique, correctly prefixed ASCII ids', () => {
    const groups: [string, { id: string }[], RegExp][] = [
      ['enemies', FI_ENEMIES, /^fi_(?!mb_)/],
      ['bosses', FI_BOSSES, /^(fi_mb_|boss_)/],
      ['projectiles', FI_PROJECTILES, /^fi_/],
      ['zones', FI_ZONES, /^fi_/],
      ['hazards', FI_HAZARDS, /^hz_/],
      ['props', FI_PROPS, /^fi_/],
      ['boons', FI_BOONS, /^boon_fi_/],
      ['modifiers', FI_MODIFIERS, /^mod_fi_/],
      ['expeditions', FI_EXPEDITIONS, /^fi_exp[123]$/],
    ];
    for (const [name, defs, prefix] of groups) {
      const ids = defs.map((d) => d.id);
      expect(new Set(ids).size, `${name}: duplicate ids`).toBe(ids.length);
      for (const id of ids) {
        expect(id, name).toMatch(ID_RE);
        expect(id, name).toMatch(prefix);
      }
    }
    // projectile and zone ids share the 'fi_' prefix with enemies and props: keep them globally distinct
    const all = [...FI_PROJECTILES, ...FI_ZONES, ...ALL_ENEMIES, ...FI_PROPS].map((d) => d.id);
    expect(new Set(all).size).toBe(all.length);
  });

  it('matches the roster of REGION_BRIEFS exactly', () => {
    expect(FI_ENEMIES.map((e) => e.id).sort()).toEqual([...REGULAR_IDS].sort());
    expect(FI_BOSSES.map((e) => e.id)).toEqual([...WARDEN_IDS, BOSS_ID]);
    for (const e of FI_ENEMIES) expect(e.category, e.id).toBe(CATEGORY_BY_ID[e.id]);
    expect(FI_HAZARDS.map((h) => h.id)).toEqual(HAZARD_IDS);
    expect(FI_PROPS.map((p) => p.id).sort()).toEqual([...PROP_IDS].sort());
  });
});

describe('finsternis: enemies', () => {
  it('has complete German texts, model = id and sensible bodies', () => {
    for (const e of ALL_ENEMIES) {
      expect(isGerman(e.name), `${e.id}: name`).toBe(true);
      expect(isGerman(e.desc, 40), `${e.id}: desc`).toBe(true);
      expect(isGerman(e.weakness, 20), `${e.id}: weakness`).toBe(true);
      expect(e.model, e.id).toBe(e.id);
      expect(e.region, e.id).toBe('finsternis');
      expect(AI_ARCHETYPES, e.id).toContain(e.ai.archetype);
      expect(e.ai.params && Object.keys(e.ai.params).length, `${e.id}: ai params`).toBeGreaterThan(0);
      expect(inRange(e.radius, 0.3, 3.5), `${e.id}: radius`).toBe(true);
      expect(inRange(e.scale, 0.8, 5), `${e.id}: scale`).toBe(true);
      expect(inRange(e.minStage ?? 0, 1, 3), `${e.id}: minStage`).toBe(true);
      expect(Math.abs(e.xp - e.threat * 12), `${e.id}: xp ≈ threat × 12`).toBeLessThanOrEqual(e.threat * 2);
      for (const [dt, v] of Object.entries(e.resist ?? {})) {
        expect(DAMAGE_TYPES, e.id).toContain(dt);
        expect(inRange(v as number, -0.5, 0.75), `${e.id}: resist ${dt}`).toBe(true);
      }
      for (const s of e.statusImmune ?? []) expect(STATUS_IDS, e.id).toContain(s);
      for (const a of Object.values(e.audio ?? {})) expect(a, e.id).toMatch(AUDIO_RE);
      checkEffects(e.onDeath, e.id);
    }
  });

  it('keeps base stats inside the ballparks', () => {
    const by = (id: string): EnemyDef => DB.enemies.get(id);
    const sw = by('fi_schemen');
    expect(inRange(sw.hp, 45, 70) && inRange(sw.damage, 8, 12) && inRange(sw.speed, 4.5, 5.5) && sw.threat === 1).toBe(true);
    const me = by('fi_stadtwache');
    expect(inRange(me.hp, 110, 150) && inRange(me.damage, 14, 18) && me.threat === 2).toBe(true);
    for (const id of ['fi_rippenschuetze', 'fi_finsternispriester']) {
      const e = by(id);
      expect(inRange(e.hp, 80, 110) && inRange(e.damage, 14, 20) && inRange(e.threat, 2, 3), id).toBe(true);
    }
    const ar = by('fi_beinpanzer');
    expect(inRange(ar.hp, 220, 300) && inRange(ar.armor, 60, 120) && ar.threat === 4).toBe(true);
    const as = by('fi_seelenhaescher');
    expect(inRange(as.hp, 100, 130) && inRange(as.damage, 22, 28) && as.threat === 3).toBe(true);
    for (const id of ['fi_totenrufer', 'fi_klageglocke']) {
      const e = by(id);
      expect(inRange(e.hp, 120, 170) && inRange(e.threat, 3, 4), id).toBe(true);
    }
    const br = by('fi_gebeinriese');
    expect(inRange(br.hp, 420, 560) && inRange(br.damage, 26, 34) && br.threat === 6).toBe(true);
    // measured in bot fights (docs/regions/finsternis.md, "Bosskämpfe – gemessen"), not the first draft of the brief
    for (const id of WARDEN_IDS) expect(inRange(by(id).hp, 3600, 4600), id).toBe(true);
    expect(by(BOSS_ID).hp).toBe(12500);
  });

  it('covers the minStage plan of the brief (four enemies from stage 1, five from stage 2)', () => {
    const stage1 = FI_ENEMIES.filter((e) => e.minStage === 1).map((e) => e.id).sort();
    expect(stage1).toEqual(['fi_beinpanzer', 'fi_rippenschuetze', 'fi_schemen', 'fi_stadtwache']);
    expect(FI_ENEMIES.filter((e) => e.minStage === 2).length).toBe(5);
  });
});

describe('finsternis: attacks', () => {
  const eachAttack = (fn: (a: EnemyAttackDef, owner: EnemyDef) => void): void => {
    for (const e of ALL_ENEMIES) for (const a of e.attacks) fn(a, e);
  };

  it('has unique attack ids per enemy and at least two attacks each', () => {
    for (const e of ALL_ENEMIES) {
      const ids = e.attacks.map((a) => a.id);
      expect(new Set(ids).size, e.id).toBe(ids.length);
      expect(ids.length, e.id).toBeGreaterThanOrEqual(2);
      for (const id of ids) expect(id, e.id).toMatch(ID_RE);
    }
  });

  it('uses only known pattern ids (library or documented fi_ customs)', () => {
    const used = new Set<string>();
    eachAttack((a, e) => {
      used.add(a.pattern);
      const known = FI_LIBRARY_PATTERNS.includes(a.pattern) || FI_CUSTOM_PATTERNS.includes(a.pattern);
      expect(known, `${e.id}.${a.id}: pattern ${a.pattern}`).toBe(true);
    });
    for (const p of FI_CUSTOM_PATTERNS) {
      expect(p).toMatch(/^fi_[a-z_]+$/);
      expect(used.has(p), `custom pattern ${p} is unused`).toBe(true);
    }
    for (const p of FI_LIBRARY_PATTERNS) expect(used.has(p), `library pattern ${p} is listed but unused`).toBe(true);
    expect(new Set(FI_CUSTOM_PATTERNS).size).toBe(FI_CUSTOM_PATTERNS.length);
  });

  it('has complete, valid numbers, anims, telegraphs, vfx and audio', () => {
    eachAttack((a, e) => {
      const w = `${e.id}.${a.id}`;
      expect(ANIM_IDS, w).toContain(a.anim);
      expect(DAMAGE_TYPES, w).toContain(a.dtype);
      expect(a.cooldown, w).toBeGreaterThan(0);
      expect(a.range[0], w).toBeGreaterThanOrEqual(0);
      expect(a.range[1], w).toBeGreaterThan(a.range[0]);
      expect(a.windup, w).toBeGreaterThan(0);
      expect(a.recover, w).toBeGreaterThanOrEqual(0);
      expect(a.dmg, w).toBeGreaterThanOrEqual(0);
      expect(Object.keys(a.params).length, `${w}: params`).toBeGreaterThan(0);
      for (const [k, v] of Object.entries(a.params)) expect(Number.isFinite(v), `${w}.${k}`).toBe(true);
      expect(a.telegraph, `${w}: telegraph`).toBeDefined();
      expect(TELEGRAPHS, w).toContain(a.telegraph);
      expect(a.audio, `${w}: audio`).toMatch(AUDIO_RE);
      if (a.vfx) expect(vfxValid(a.vfx), `${w}: vfx ${a.vfx}`).toBe(true);
      if (a.status) {
        expect(STATUS_IDS, w).toContain(a.status.id);
        expect(inRange(a.status.chance, 0.05, 1), w).toBe(true);
      }
      if (a.minDifficulty !== undefined) expect(inRange(a.minDifficulty, 1, 3), w).toBe(true);
    });
  });

  it('telegraphs every damaging attack with a windup of at least 0.45 s', () => {
    eachAttack((a, e) => {
      const w = `${e.id}.${a.id}`;
      if (a.dmg > 0) {
        expect(a.windup, w).toBeGreaterThanOrEqual(0.45);
        // background mechanics announce themselves on the soul bond / HUD instead of the floor
        if (a.telegraph === 'none') expect(a.params.background === 1 || a.pattern === 'fi_double_echo' || a.pattern === 'trail', w).toBe(true);
      }
    });
    // big boss hits: at least 0.9 s of warning (windup plus the pattern's own impact delay; arena spells take longer)
    for (const b of FI_BOSSES) {
      for (const a of b.attacks) {
        if (a.dmg >= 1.4) expect(a.windup + (a.params.delay ?? 0), `${b.id}.${a.id}`).toBeGreaterThanOrEqual(0.9);
      }
    }
  });

  it('resolves every proj / zone / summon reference inside the region modules', () => {
    eachAttack((a, e) => {
      const w = `${e.id}.${a.id}`;
      if (a.proj) expect(PROJ_IDS.has(a.proj), `${w}: proj ${a.proj}`).toBe(true);
      if (a.zone) expect(ZONE_IDS.has(a.zone), `${w}: zone ${a.zone}`).toBe(true);
      if (a.summon) {
        expect(ENEMY_IDS.has(a.summon), `${w}: summon ${a.summon}`).toBe(true);
        expect(REGULAR_IDS, `${w}: only regular enemies are summoned`).toContain(a.summon);
      }
      if (['shot', 'spread', 'spiral', 'mortar'].includes(a.pattern)) expect(a.proj, `${w}: needs proj`).toBeDefined();
      if (['summon', 'fi_roll_call'].includes(a.pattern)) expect(a.summon, `${w}: needs summon`).toBeDefined();
    });
    // every projectile and zone of the module is used somewhere (attack, phase effect or prop)
    const usedProj = new Set<string>();
    const usedZone = new Set<string>();
    eachAttack((a) => {
      if (a.proj) usedProj.add(a.proj);
      if (a.zone) usedZone.add(a.zone);
    });
    const collect = (effects: EffectOp[] | undefined): void => {
      for (const ef of effects ?? []) if (ef.op === 'zone') usedZone.add(ef.zone);
    };
    for (const b of FI_BOSSES) for (const ph of b.phases) collect(ph.onEnter?.effects);
    for (const p of FI_PROPS) collect(p.destructible?.onDestroy);
    for (const m of FI_MECHANICS) for (const ref of Object.values(m.refs ?? {})) usedZone.add(ref);
    for (const p of FI_PROJECTILES) expect(usedProj.has(p.id), `unused projectile ${p.id}`).toBe(true);
    for (const z of FI_ZONES) expect(usedZone.has(z.id), `unused zone ${z.id}`).toBe(true);
  });

  it('gives every enemy a distinct attack set', () => {
    const signatures = ALL_ENEMIES.map((e) => e.attacks.map((a) => `${a.pattern}/${a.dtype}`).sort().join('|'));
    expect(new Set(signatures).size).toBe(signatures.length);
    const patternSets = FI_ENEMIES.map((e) => [...new Set(e.attacks.map((a) => a.pattern))].sort().join('|'));
    expect(new Set(patternSets).size).toBe(patternSets.length);
  });

  it('defines valid projectiles and zones', () => {
    for (const p of FI_PROJECTILES) {
      expect(p.visual, p.id).toMatch(PROJ_VISUAL_RE);
      expect(p.speed > 0 && p.radius > 0 && p.lifetime > 0, p.id).toBe(true);
      if (p.lobbed) expect(p.explodeRadius, p.id).toBeGreaterThan(0);
      checkEffects(p.onHit, p.id);
    }
    for (const z of FI_ZONES) {
      expect(z.visual, z.id).toMatch(ZONE_VISUAL_RE);
      expect(isGerman(z.name), z.id).toBe(true);
      expect(z.radius > 0 && z.duration > 0 && z.tickInterval > 0, z.id).toBe(true);
      if (z.shape === 'rect' || z.shape === 'cone') expect(z.width, z.id).toBeGreaterThan(0);
      expect(z.tags.length, z.id).toBeGreaterThan(0);
      checkEffects(z.enemyTick, z.id);
      checkEffects(z.allyTick, z.id);
    }
  });
});

describe('finsternis: bosses', () => {
  it('references only existing attacks in phases and uses every attack', () => {
    for (const b of FI_BOSSES) {
      const ids = new Set(b.attacks.map((a) => a.id));
      const used = new Set<string>();
      for (const ph of b.phases) {
        expect(ph.attacks.length, `${b.id}/${ph.name}`).toBeGreaterThanOrEqual(4);
        expect(new Set(ph.attacks).size, `${b.id}/${ph.name}: duplicate attack`).toBe(ph.attacks.length);
        for (const id of ph.attacks) {
          expect(ids.has(id), `${b.id}/${ph.name}: attack ${id}`).toBe(true);
          used.add(id);
        }
      }
      for (const a of b.attacks) {
        if (a.pattern === 'enrage') continue; // fired by enrageAfter / fi_draengen, not by the rotation
        expect(used.has(a.id), `${b.id}: attack ${a.id} is in no phase`).toBe(true);
      }
    }
  });

  it('has well-formed phases (thresholds, names, music, arena states, announcements)', () => {
    for (const b of FI_BOSSES) {
      const short = b.id.replace(/^boss_/, '').replace(/^fi_mb_/, '');
      expect(b.phases[0]?.hpBelow, b.id).toBe(1);
      for (let i = 0; i < b.phases.length; i++) {
        const ph = b.phases[i]!;
        const w = `${b.id}/${ph.name}`;
        expect(isGerman(ph.name), w).toBe(true);
        if (i > 0) {
          expect(ph.hpBelow, w).toBeLessThan(b.phases[i - 1]!.hpBelow);
          expect(isGerman(ph.onEnter?.announce, 8), `${w}: announce`).toBe(true);
          expect(ph.onEnter?.duration, `${w}: transition duration`).toBeGreaterThan(0);
        }
        expect(ph.hpBelow, w).toBeGreaterThan(0);
        expect(ph.music, w).toBe(`music_boss_${short}_p${i + 1}`);
        expect(ph.arenaState, w).toMatch(ID_RE);
        if (ph.speedMul !== undefined) expect(inRange(ph.speedMul, 0.7, 1.5), w).toBe(true);
        // in the last phase nobody is struck down: his blows only shake the door
        if (ph.dmgMul !== undefined) expect(inRange(ph.dmgMul, ph.arenaState === 'corona' ? 0.1 : 0.7, 1.5), w).toBe(true);
        checkEffects(ph.onEnter?.effects, w);
        if (ph.onEnter?.script) expect(FI_PHASE_SCRIPTS, w).toContain(ph.onEnter.script);
        if (ph.onEnter?.cutscene) expect(ph.onEnter.cutscene, w).toMatch(/^cs_boss_nharos_/);
      }
      expect(new Set(b.phases.map((p) => p.arenaState)).size, `${b.id}: arena states`).toBe(b.phases.length);
      expect(isGerman(b.title), b.id).toBe(true);
      expect(b.trophy, b.id).toBe(`trophy_${short}`);
      expect(b.arena, b.id).toBe(`arena_${short}`);
      expect(FI_ARENAS[b.id as keyof typeof FI_ARENAS], b.id).toBe(b.arena);
      expect(b.ai.archetype, b.id).toBe('boss');
    }
  });

  it('configures the seal wardens with two phases, an enrage timer and their lore files', () => {
    for (const id of WARDEN_IDS) {
      const b = DB.enemies.get(id) as BossDef;
      expect(b.category).toBe('miniboss');
      expect(b.phases.length).toBe(2);
      expect(b.phases[1]?.hpBelow).toBe(0.5);
      expect(b.enrageAfter).toBeGreaterThan(0);
      expect(b.attacks.some((a) => a.pattern === 'enrage')).toBe(true);
      expect(b.lore).toBe(`lore_akte_${id.replace('fi_mb_', '')}`);
      expect(b.loot).toBe('loot_miniboss');
    }
  });

  it('configures Nharos as specified (five phases, cutscenes, no hard enrage, gated attacks)', () => {
    const b = BOSS_NHAROS;
    expect(b.category).toBe('boss');
    expect(b.phases.map((p) => p.hpBelow)).toEqual([1, 0.8, 0.6, 0.35, 0.12]);
    expect(b.phases.map((p) => p.arenaState)).toEqual(['court', 'faces', 'chains', 'split', 'corona']);
    expect(b.phases.map((p) => p.name)).toEqual(['Der Verschlinger', 'Der Chor', 'Sieben Ketten', 'Das zerrissene Band', 'Die Schwelle']);
    expect(b.phases.map((p) => p.onEnter?.announce)).toEqual([
      undefined,
      'Wir sind es.',
      'Sechs halten uns. Hört sie.',
      'Ihr haltet einander. Wir zeigen euch, was Halten ist.',
      'Macht auf.',
    ]);
    expect(b.introCutscene).toBe('cs_boss_nharos_intro');
    expect(b.deathCutscene).toBe('cs_boss_nharos_death');
    expect(b.phases[4]?.onEnter?.cutscene).toBeDefined();
    expect(b.enrageAfter, 'the last phase is a holding, not a race').toBeUndefined();
    expect(b.lore).toBe('lore_boss_nharos');
    expect(isGerman(b.voiceProfile, 20)).toBe(true);
    expect(b.attacks.filter((a) => a.pattern !== 'enrage').length).toBeGreaterThanOrEqual(8);
    expect(new Set(b.attacks.map((a) => a.pattern)).size).toBeGreaterThanOrEqual(8);
    expect(b.attacks.some((a) => (a.minDifficulty ?? 0) === 2)).toBe(true);
    expect(b.attacks.some((a) => (a.minDifficulty ?? 0) >= 3)).toBe(true);
    expect(b.attacks.some((a) => a.ngPlus === true)).toBe(true);
    // every attack named in the brief exists (siegelecho is split per carrier)
    const brief = [
      'schlundhieb', 'leerenatem', 'verschlingen', 'chorwelle', 'seelensog', 'tausend_haende', 'aus_der_reihe',
      'kettenpeitsche', 'bandriss', 'vertauschung', 'ueberfuellung', 'falsches_echo', 'finsternispuls', 'heimruf',
      'nachhall_der_vierzehn',
    ];
    const ids = b.attacks.map((a) => a.id);
    for (const id of brief) expect(ids, id).toContain(id);
    expect(b.attacks.find((a) => a.id === 'nachhall_der_vierzehn')?.ngPlus).toBe(true);
    // phase V: the mandatory co-op mechanic, and the eclipse pulse runs from phase II to V
    expect(b.phases[4]?.mechanics).toEqual(['fi_schwellensteine', 'fi_tuer_halten']);
    for (let i = 1; i <= 4; i++) expect(b.phases[i]?.attacks, `phase ${i + 1}`).toContain('finsternispuls');
    expect(b.phases[0]?.attacks).not.toContain('finsternispuls');
  });

  it('maps the six chain anchors to their siegelecho attack and decision flag', () => {
    expect(NHAROS_ANCHORS.map((a) => a.anchor)).toEqual([1, 2, 3, 4, 5, 6]);
    const phase3 = BOSS_NHAROS.phases[2]!.attacks;
    for (const a of NHAROS_ANCHORS) {
      const atk = BOSS_NHAROS.attacks.find((x) => x.id === a.attack);
      expect(atk, a.attack).toBeDefined();
      expect(atk?.params.anchor, a.attack).toBe(a.anchor);
      expect(phase3).toContain(a.attack);
      expect(a.freedByFlag).toMatch(/^decision_[a-z_]+$/);
      expect(a.carrier).toMatch(/^boss_/);
    }
    expect(new Set(NHAROS_ANCHORS.map((a) => a.freedByFlag)).size).toBe(6);
  });

  it('has a mechanic spec for every mechanic id used in a phase (and no orphans)', () => {
    const used = new Set<string>();
    for (const b of FI_BOSSES) {
      for (const ph of b.phases) {
        for (const m of ph.mechanics ?? []) {
          used.add(`${b.id}:${m}`);
          expect(m.startsWith('fi_') || SHARED_MECHANICS.includes(m), `${b.id}: mechanic ${m}`).toBe(true);
          const spec = FI_MECHANICS.find((s) => s.boss === b.id && s.mechanic === m);
          expect(spec, `${b.id}: missing spec for ${m}`).toBeDefined();
          expect(spec?.reused, m).toBe(SHARED_MECHANICS.includes(m));
          if (spec?.attack) expect(b.attacks.some((a) => a.id === spec.attack), `${m}: attack ${spec.attack}`).toBe(true);
        }
      }
    }
    for (const s of FI_MECHANICS) {
      expect(used.has(`${s.boss}:${s.mechanic}`), `orphan mechanic spec ${s.boss}:${s.mechanic}`).toBe(true);
      expect(Object.keys(s.params).length, s.mechanic).toBeGreaterThan(0);
    }
    // each boss has at least one co-op mechanic with a solo fallback parameter
    for (const b of FI_BOSSES) {
      const specs = FI_MECHANICS.filter((s) => s.boss === b.id);
      const hasSolo = specs.some((s) => Object.keys(s.params).some((k) => /solo/i.test(k)));
      expect(hasSolo, `${b.id}: solo fallback`).toBe(true);
    }
  });
});

describe('finsternis: world', () => {
  it('defines the region as specified in the brief', () => {
    const r = FI_REGION;
    expect(r.order).toBe(7);
    expect(r.levels).toEqual([50, 60]);
    expect(r.roomGen).toBe('gen_finsternis');
    expect(r.themes).toEqual(THEME_IDS);
    expect(r.unlockFlag).toBe('region_finsternis_unlocked');
    expect(r.materials).toEqual(['mat_fi_schattenseide', 'mat_fi_seelenasche']);
    expect(r.color).toBe('#120a10');
    expect(r.weather).toEqual(['black_sun', 'ash_of_souls', 'silence']);
    expect(r.music).toEqual({ explore: 'music_fi_explore', combat: 'music_fi_combat', elite: 'music_fi_elite' });
    expect(r.ambience).toBe('ambient_fi');
    expect(iconValid(r.icon)).toBe(true);
    for (const t of [r.name, r.subtitle, r.desc]) expect(isGerman(t)).toBe(true);
    expect(r.mechanics.length).toBe(5);
    for (const m of r.mechanics) expect(isGerman(m, 40)).toBe(true);
    expect(r.enemyMods).toEqual([
      { stat: 'res_shadow', op: 'add', value: 0.4 },
      { stat: 'res_soul', op: 'add', value: 0.2 },
      { stat: 'res_holy', op: 'add', value: -0.25 },
    ]);
  });

  it('lists all nine enemies, both wardens, the boss and only existing hazards', () => {
    expect(FI_REGION.enemies.map((e) => e.id).sort()).toEqual([...REGULAR_IDS].sort());
    for (const e of FI_REGION.enemies) {
      expect(e.weight, e.id).toBeGreaterThan(0);
      expect(DB.enemies.has(e.id), e.id).toBe(true);
    }
    expect(FI_REGION.minibosses).toEqual(WARDEN_IDS);
    expect(FI_REGION.boss).toBe(BOSS_ID);
    for (const id of [...FI_REGION.minibosses, FI_REGION.boss]) expect(DB.enemies.has(id), id).toBe(true);
    expect(FI_REGION.hazards).toEqual(HAZARD_IDS);
    for (const h of FI_REGION.hazards) expect(DB.hazards.has(h), h).toBe(true);
    // per-stage theme plan only uses the region's themes and covers all of them
    const staged = new Set(FI_THEMES_BY_STAGE.flat());
    expect([...staged].sort()).toEqual([...THEME_IDS].sort());
    expect(FI_THEMES_BY_STAGE.length).toBe(3);
  });

  it('chains the three story expeditions consistently', () => {
    expect(FI_REGION.expeditions).toBe(FI_EXPEDITIONS);
    expect(FI_EXPEDITIONS.map((e) => e.id)).toEqual(['fi_exp1', 'fi_exp2', 'fi_exp3']);
    expect(FI_EXPEDITIONS.map((e) => e.layers)).toEqual([9, 10, 11]);
    expect(FI_EXPEDITIONS.map((e) => e.finale)).toEqual(['miniboss', 'miniboss', 'boss']);
    expect(FI_EXPEDITIONS.map((e) => e.finaleEnemy)).toEqual([...WARDEN_IDS, BOSS_ID]);
    expect(FI_EXPEDITIONS.map((e) => e.storyBeats)).toEqual([
      ['sb_fi_1', 'sb_fi_2'],
      ['sb_fi_3', 'sb_fi_4'],
      ['sb_fi_5', 'sb_fi_6'],
    ]);
    expect(FI_EXPEDITIONS[0]?.requiresFlag).toBe('story_ilm_gestanden');
    for (let i = 0; i < FI_EXPEDITIONS.length; i++) {
      const e = FI_EXPEDITIONS[i]!;
      expect(e.completeFlag).toBe(`exp_${e.id}_done`);
      expect(e.introCutscene).toBe(`cs_${e.id}_intro`);
      expect(e.outroCutscene).toBe(`cs_${e.id}_outro`);
      expect(e.mainQuest).toBe(`mq_fi_${i + 1}`);
      expect(isGerman(e.name) && isGerman(e.desc, 30), e.id).toBe(true);
      expect(inRange(e.enemyLevel, FI_REGION.levels[0], FI_REGION.levels[1]), e.id).toBe(true);
      if (i > 0) {
        expect(e.requiresFlag).toBe(FI_EXPEDITIONS[i - 1]!.completeFlag);
        expect(e.enemyLevel).toBeGreaterThan(FI_EXPEDITIONS[i - 1]!.enemyLevel);
      }
      // the finale enemy may appear in that stage
      expect((DB.enemies.get(e.finaleEnemy).minStage ?? 1) <= i + 1, e.id).toBe(true);
    }
  });

  it('defines complete hazards', () => {
    for (const h of FI_HAZARDS) {
      expect(isGerman(h.name) && isGerman(h.desc, 40), h.id).toBe(true);
      expect(h.script.startsWith('fi_') || SHARED_HAZARD_SCRIPTS.includes(h.script), `${h.id}: script ${h.script}`).toBe(true);
      expect(Object.keys(h.params).length, h.id).toBeGreaterThanOrEqual(4);
      for (const v of Object.values(h.params)) expect(Number.isFinite(v), h.id).toBe(true);
      if (h.dtype) expect(DAMAGE_TYPES, h.id).toContain(h.dtype);
      if (h.status) expect(STATUS_IDS, h.id).toContain(h.status);
      expect(h.visual.startsWith('fi_') || ZONE_VISUAL_RE.test(h.visual), `${h.id}: visual`).toBe(true);
    }
  });

  it('defines the prop list of the brief', () => {
    expect(FI_PROPS.length).toBeGreaterThanOrEqual(16);
    for (const p of FI_PROPS) {
      expect(p.visual, p.id).toBe(p.id);
      expect(p.region, p.id).toBe('finsternis');
      expect(p.radius, p.id).toBeGreaterThanOrEqual(0);
      if (p.tall) expect(p.radius, `${p.id}: tall props collide`).toBeGreaterThan(0);
      if (p.destructible) {
        expect(p.destructible.hp, p.id).toBeGreaterThan(0);
        if (p.destructible.loot) expect(p.destructible.loot, p.id).toMatch(/^loot_/);
        checkEffects(p.destructible.onDestroy, p.id);
      }
    }
    const byId = (id: string) => FI_PROPS.find((p) => p.id === id)!;
    const decoration = FI_PROPS.filter((p) => p.radius === 0).map((p) => p.id).sort();
    expect(decoration).toEqual(['fi_banner_black_sun', 'fi_bread_stall', 'fi_candle_field']);
    const tall = FI_PROPS.filter((p) => p.tall).map((p) => p.id).sort();
    expect(tall).toEqual(['fi_bone_arch', 'fi_chain_anchor', 'fi_gate_palace', 'fi_house_front', 'fi_register_shelf', 'fi_statue_headless', 'fi_statue_sun']);
    const destructible = FI_PROPS.filter((p) => p.destructible).map((p) => p.id).sort();
    expect(destructible).toEqual(['fi_bone_pile', 'fi_cart', 'fi_corona_shard', 'fi_market_stall', 'fi_void_growth']);
    expect(FI_PROPS.filter((p) => p.destructible?.loot).length).toBeGreaterThanOrEqual(2);
    expect(byId('fi_corona_shard').destructible?.onDestroy).toContainEqual({ op: 'soulEnergy', amount: 10 });
    expect(byId('fi_void_growth').destructible?.onDestroy?.some((e) => e.op === 'zone')).toBe(true);
    expect(byId('fi_lantern_post').destructible).toBeUndefined();
  });

  it('defines 6–8 boons with real bundles and two expedition modifiers', () => {
    expect(inRange(FI_BOONS.length, 6, 8)).toBe(true);
    let withTriggers = 0;
    let withAbilityMods = 0;
    for (const b of FI_BOONS) {
      expect(isGerman(b.name) && isGerman(b.desc, 40), b.id).toBe(true);
      expect(iconValid(b.icon), `${b.id}: icon ${b.icon}`).toBe(true);
      expect(RARITIES, b.id).toContain(b.rarity);
      checkBundle(b.bundle, b.id);
      if (b.bundle.triggers?.length) withTriggers++;
      if (b.bundle.abilityMods?.length) withAbilityMods++;
      const onlyStats = !b.bundle.triggers?.length && !b.bundle.abilityMods?.length && !b.bundle.flags?.length;
      expect(onlyStats, `${b.id}: stat-only boon`).toBe(false);
      if (b.duoWith) {
        const partner = FI_BOONS.find((x) => x.id === b.duoWith);
        expect(partner, `${b.id}: duoWith`).toBeDefined();
        expect(partner?.duoWith, `${b.id}: duo is mutual`).toBe(b.id);
      }
      const triggerIds = (b.bundle.triggers ?? []).map((t) => t.id);
      expect(new Set(triggerIds).size, `${b.id}: trigger ids`).toBe(triggerIds.length);
    }
    expect(withTriggers).toBeGreaterThanOrEqual(6);
    expect(withAbilityMods).toBeGreaterThanOrEqual(4);
    expect(FI_BOONS.some((b) => (b.bundle.abilityMods ?? []).some((m) => m.ability.startsWith('tag:')))).toBe(true);

    expect(FI_MODIFIERS.length).toBe(2);
    for (const m of FI_MODIFIERS) {
      expect(isGerman(m.name) && isGerman(m.desc, 40), m.id).toBe(true);
      expect(iconValid(m.icon), `${m.id}: icon ${m.icon}`).toBe(true);
      expect(inRange(m.risk, 0.05, 0.5), m.id).toBe(true);
      expect(m.script, m.id).toMatch(/^fi_mod_/);
      expect(Object.keys(m.params ?? {}).length, m.id).toBeGreaterThan(0);
      checkBundle(m.playerBundle, m.id);
    }
  });
});
