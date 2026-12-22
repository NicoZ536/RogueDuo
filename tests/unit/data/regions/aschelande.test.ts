/**
 * Self-check of the Aschelande region content (imports only the region's own modules + the registry).
 * Verifies the contract described in docs/REGION_BRIEFS.md §2 and docs/regions/aschelande.md.
 */
import { describe, expect, it } from 'vitest';
import { DB, isBossDef } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type { BossDef, EffectOp, EnemyAttackDef, EnemyDef, ModBundle } from '../../../../src/data/types';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';
import { ICON_GLYPHS, ICON_TINTS } from '../../../../src/shared/icons';
import { AL_BOSSES, AL_ENEMIES, AL_PROJECTILES, AL_ZONES, BOSS_MALGRATH } from '../../../../src/data/content/enemies/aschelande';
import { AL_BOONS, AL_HAZARDS, AL_INTERACTABLES, AL_MODIFIERS, AL_PROPS, AL_REGION, AL_WORLD_ZONES } from '../../../../src/data/content/world/aschelande';

const EXPECTED_ENEMIES = [
  'al_aschling',
  'al_glutsoldat',
  'al_schlackenschild',
  'al_funkenschleuderer',
  'al_aschenseherin',
  'al_glutrufer',
  'al_russklinge',
  'al_magmakoloss',
  'al_zundertraeger',
];
const EXPECTED_CATEGORY: Record<string, string> = {
  al_aschling: 'swarmer',
  al_glutsoldat: 'melee',
  al_schlackenschild: 'armored',
  al_funkenschleuderer: 'ranged',
  al_aschenseherin: 'caster',
  al_glutrufer: 'summoner',
  al_russklinge: 'assassin',
  al_magmakoloss: 'brute',
  al_zundertraeger: 'bomber',
};
const EXPECTED_ARCHETYPE: Record<string, string> = {
  al_aschling: 'chaser',
  al_glutsoldat: 'chaser',
  al_schlackenschild: 'guardian',
  al_funkenschleuderer: 'kiter',
  al_aschenseherin: 'caster',
  al_glutrufer: 'summoner',
  al_russklinge: 'assassin',
  al_magmakoloss: 'charger',
  al_zundertraeger: 'bomber',
};
const EXPECTED_MIN_STAGE: Record<string, number> = {
  al_aschling: 1,
  al_glutsoldat: 1,
  al_schlackenschild: 1,
  al_funkenschleuderer: 1,
  al_aschenseherin: 2,
  al_glutrufer: 2,
  al_russklinge: 2,
  al_magmakoloss: 2,
  al_zundertraeger: 1,
};
const EXPECTED_WARDENS = ['al_mb_schlackenbestie', 'al_mb_aschepriester'];
const EXPECTED_HAZARDS = ['hz_lava', 'hz_geyser', 'hz_collapsing_bridge', 'hz_fire_field', 'hz_ember_rain'];
const EXPECTED_PROPS = [
  'al_obsidian_spire',
  'al_basalt_column',
  'al_basalt_column_broken',
  'al_ash_dune',
  'al_sword_hilt',
  'al_sword_row',
  'al_anvil',
  'al_forge_furnace',
  'al_chain_mold',
  'al_chain_link',
  'al_slag_heap',
  'al_ember_brazier',
  'al_war_banner',
  'al_siege_wreck',
  'al_powder_keg',
  'al_charred_tree',
  'al_pyre',
  'al_cooling_trough',
  'al_tally_stone',
  'al_hollow_rank',
  'al_lava_crust',
];
const EXPECTED_THEMES = ['al_aschefeld', 'al_lavastrom', 'al_glutwerke', 'al_kettenschmiede', 'al_scheiterfeste'];

const LIBRARY_PATTERNS = new Set([
  'melee_arc', 'thrust', 'slam', 'ground_aoe', 'charge', 'leap', 'shot', 'spread', 'burst', 'ring', 'spiral', 'mortar',
  'beam', 'breath', 'wave', 'trail', 'pull', 'push', 'teleport_strike', 'summon', 'heal_allies', 'buff_allies',
  'shield_allies', 'mine', 'tether', 'mark_target', 'sweep', 'enrage', 'line', 'cross',
]);
const LIBRARY_MECHANICS = new Set(['rune_channel', 'soul_tether', 'split_soak', 'add_waves', 'arena_hazard_cycle', 'weak_point']);
/** Custom attack patterns / mechanics documented in docs/regions/aschelande.md. */
const CUSTOM_PATTERNS = new Set([
  'al_asche_wecken', 'al_sprengfass', 'al_feuersaeule', 'al_streuwurf', 'al_letzte_oelung', 'al_marschallsturm', 'al_kettenzug', 'al_salve', 'al_brandmal',
  'al_appell', 'al_appell_scheiterhaufen', 'al_scheiterhaufen', 'al_becken_loeschen', 'al_zehntausend',
]);
const CUSTOM_MECHANICS = new Set(['al_geysir_zyklus', 'al_geysir_panzerbruch', 'al_mal_anker', 'al_kasernenhof', 'al_loeschketten', 'al_glutbecken', 'al_schrumpfender_hof']);
const LIBRARY_HAZARD_SCRIPTS = new Set([
  'periodic_zone', 'eruption', 'current', 'quicksand', 'snare', 'darkness', 'cloud', 'tile_toggle', 'collapse', 'teleporter',
  'gravity_well', 'electrified_water', 'random_strike', 'slippery', 'freezing',
]);
const CUSTOM_HAZARD_SCRIPTS = new Set(['al_lava', 'al_geysir', 'al_brechende_bruecke', 'al_fire_spread']);

const ALL: (EnemyDef | BossDef)[] = [...AL_ENEMIES, ...AL_BOSSES];
const ID_RE = /^[a-z0-9_]+$/;
const anims = new Set<string>(ANIM_IDS);
const projIds = new Set(AL_PROJECTILES.map((p) => p.id));
const zoneIds = new Set([...AL_ZONES, ...AL_WORLD_ZONES].map((z) => z.id));
const enemyIds = new Set(ALL.map((e) => e.id));

function isCarrier(a: EnemyAttackDef): boolean {
  return LIBRARY_MECHANICS.has(a.pattern) || CUSTOM_MECHANICS.has(a.pattern);
}
function validIcon(icon: string): boolean {
  const [glyph, tint] = icon.split(':');
  if (!(ICON_GLYPHS as readonly string[]).includes(glyph ?? '')) return false;
  return tint === undefined || tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint);
}
function germanText(s: string | undefined, min = 3): boolean {
  return typeof s === 'string' && s.trim().length >= min;
}
function inRange(v: number, lo: number, hi: number): boolean {
  return v >= lo && v <= hi;
}
function zoneRefs(ops: EffectOp[] | undefined): string[] {
  return (ops ?? []).flatMap((op) => (op.op === 'zone' ? [op.zone] : []));
}
function bundleEffects(b: ModBundle): EffectOp[] {
  return (b.triggers ?? []).flatMap((t) => t.effects);
}

describe('aschelande: ids and registration', () => {
  it('registers everything in the registry exactly once', () => {
    for (const e of ALL) expect(DB.enemies.get(e.id)).toBe(e);
    for (const p of AL_PROJECTILES) expect(DB.projectiles.get(p.id)).toBe(p);
    for (const z of [...AL_ZONES, ...AL_WORLD_ZONES]) expect(DB.zones.get(z.id)).toBe(z);
    for (const h of AL_HAZARDS) expect(DB.hazards.get(h.id)).toBe(h);
    for (const p of AL_PROPS) expect(DB.props.get(p.id)).toBe(p);
    for (const b of AL_BOONS) expect(DB.boons.get(b.id)).toBe(b);
    for (const m of AL_MODIFIERS) expect(DB.modifiers.get(m.id)).toBe(m);
    expect(DB.regions.get('aschelande')).toBe(AL_REGION);
  });

  it('uses unique, ASCII, correctly prefixed ids', () => {
    const groups: [string, string[], RegExp][] = [
      ['enemies', AL_ENEMIES.map((e) => e.id), /^al_(?!mb_)/],
      ['wardens', AL_BOSSES.filter((b) => b.category === 'miniboss').map((e) => e.id), /^al_mb_/],
      ['boss', [BOSS_MALGRATH.id], /^boss_malgrath$/],
      ['projectiles', AL_PROJECTILES.map((p) => p.id), /^al_/],
      ['zones', [...zoneIds], /^al_/],
      ['hazards', AL_HAZARDS.map((h) => h.id), /^hz_/],
      ['props', AL_PROPS.map((p) => p.id), /^al_/],
      ['boons', AL_BOONS.map((b) => b.id), /^boon_al_/],
      ['modifiers', AL_MODIFIERS.map((m) => m.id), /^mod_al_/],
    ];
    for (const [name, ids, prefix] of groups) {
      expect(new Set(ids).size, `${name}: duplicate ids`).toBe(ids.length);
      for (const id of ids) {
        expect(id, `${name}: ${id}`).toMatch(ID_RE);
        expect(id, `${name}: ${id}`).toMatch(prefix);
      }
    }
    const attackIds = ALL.flatMap((e) => e.attacks.map((a) => a.id));
    expect(new Set(attackIds).size).toBe(attackIds.length);
    for (const e of ALL) for (const a of e.attacks) expect(a.id.startsWith(`${e.id}_`), a.id).toBe(true);
  });
});

describe('aschelande: roster', () => {
  it('matches REGION_BRIEFS exactly (nine regulars, two wardens, one boss)', () => {
    expect(AL_ENEMIES.map((e) => e.id).sort()).toEqual([...EXPECTED_ENEMIES].sort());
    expect(AL_BOSSES.map((e) => e.id)).toEqual([...EXPECTED_WARDENS, 'boss_malgrath']);
    for (const e of AL_ENEMIES) {
      expect(isBossDef(e), e.id).toBe(false);
      expect(e.category, e.id).toBe(EXPECTED_CATEGORY[e.id]);
      expect(e.ai.archetype, e.id).toBe(EXPECTED_ARCHETYPE[e.id]);
      expect(e.minStage, e.id).toBe(EXPECTED_MIN_STAGE[e.id]);
    }
    // roster coverage rule of the briefs: one of each category
    expect(new Set(AL_ENEMIES.map((e) => e.category)).size).toBe(9);
  });

  it('gives every enemy the common fields', () => {
    for (const e of ALL) {
      expect(e.region, e.id).toBe('aschelande');
      expect(e.model, e.id).toBe(e.id);
      expect(germanText(e.name), e.id).toBe(true);
      expect(germanText(e.desc, 60), `${e.id} desc`).toBe(true);
      expect(germanText(e.weakness, 30), `${e.id} weakness`).toBe(true);
      expect(e.radius, e.id).toBeGreaterThan(0.2);
      expect(e.radius, e.id).toBeLessThanOrEqual(2);
      expect(e.scale, e.id).toBeGreaterThan(0.4);
      expect(e.scale, e.id).toBeLessThanOrEqual(4);
      expect(e.xp, `${e.id} xp ≈ threat × 12`).toBeCloseTo(e.threat * 12, 0);
      expect(e.attacks.length, e.id).toBeGreaterThan(0);
      expect(Object.keys(e.ai.params ?? {}).length, `${e.id} ai params`).toBeGreaterThan(0);
      for (const s of e.statusImmune ?? []) expect(STATUS_IDS, e.id).toContain(s);
      for (const [dt, v] of Object.entries(e.resist ?? {})) {
        expect(DAMAGE_TYPES, e.id).toContain(dt);
        expect(Math.abs(v), e.id).toBeLessThanOrEqual(0.75);
      }
      expect(e.audio?.aggro && e.audio.hit && e.audio.death, `${e.id} audio`).toBeTruthy();
    }
  });

  it('keeps base stats inside the ballparks', () => {
    const by = (id: string): EnemyDef => {
      const e = AL_ENEMIES.find((x) => x.id === id);
      if (!e) throw new Error(id);
      return e;
    };
    const swarmer = by('al_aschling');
    expect(inRange(swarmer.hp, 45, 70) && inRange(swarmer.damage, 8, 12) && inRange(swarmer.speed, 4.5, 5.5) && swarmer.threat === 1).toBe(true);
    const melee = by('al_glutsoldat');
    expect(inRange(melee.hp, 110, 150) && inRange(melee.damage, 14, 18) && melee.threat === 2).toBe(true);
    for (const id of ['al_funkenschleuderer', 'al_aschenseherin']) {
      const e = by(id);
      expect(inRange(e.hp, 80, 110) && inRange(e.damage, 14, 20) && inRange(e.threat, 2, 3), id).toBe(true);
    }
    const armored = by('al_schlackenschild');
    expect(inRange(armored.hp, 220, 300) && inRange(armored.armor, 60, 120) && armored.threat === 4).toBe(true);
    const assassin = by('al_russklinge');
    expect(inRange(assassin.hp, 100, 130) && inRange(assassin.damage, 22, 28) && assassin.threat === 3).toBe(true);
    for (const id of ['al_glutrufer', 'al_zundertraeger']) {
      const e = by(id);
      expect(inRange(e.hp, 120, 170) && inRange(e.threat, 3, 4), id).toBe(true);
    }
    const brute = by('al_magmakoloss');
    expect(inRange(brute.hp, 420, 560) && inRange(brute.damage, 26, 34) && brute.threat === 6).toBe(true);
    for (const w of AL_BOSSES.filter((b) => b.category === 'miniboss')) expect(inRange(w.hp, 2600, 3400), w.id).toBe(true);
    expect(inRange(BOSS_MALGRATH.hp, 7000, 9500)).toBe(true);
  });

  it('has a resist map consistent with the region (fire-proof, never frost-proof)', () => {
    const regionFire = AL_REGION.enemyMods?.find((m) => m.stat === 'res_fire')?.value ?? 0;
    const regionFrost = AL_REGION.enemyMods?.find((m) => m.stat === 'res_frost')?.value ?? 0;
    expect(regionFire).toBeCloseTo(0.4);
    expect(regionFrost).toBeCloseTo(-0.25);
    for (const e of ALL) {
      expect((e.resist?.fire ?? 0) + regionFire, `${e.id} total fire resist`).toBeGreaterThanOrEqual(-1e-9);
      expect((e.resist?.fire ?? 0) + regionFire, `${e.id} total fire resist`).toBeLessThanOrEqual(0.75 + 1e-9);
      expect(e.resist?.frost ?? 0, `${e.id} frost`).toBeLessThanOrEqual(0);
    }
  });

  it('has no two regular enemies with the same attack set', () => {
    const sets = AL_ENEMIES.map((e) => e.attacks.map((a) => a.pattern).sort().join('+'));
    expect(new Set(sets).size).toBe(sets.length);
  });
});

describe('aschelande: attacks', () => {
  it('uses known patterns, valid anims, telegraphs and complete numbers', () => {
    for (const e of ALL) {
      for (const a of e.attacks) {
        const where = a.id;
        expect(LIBRARY_PATTERNS.has(a.pattern) || CUSTOM_PATTERNS.has(a.pattern) || isCarrier(a), `${where}: pattern ${a.pattern}`).toBe(true);
        if (a.pattern.startsWith('al_')) expect(CUSTOM_PATTERNS.has(a.pattern) || CUSTOM_MECHANICS.has(a.pattern), where).toBe(true);
        expect(anims.has(a.anim), `${where}: anim ${a.anim}`).toBe(true);
        expect(DAMAGE_TYPES, where).toContain(a.dtype);
        expect(germanText(a.name), `${where}: name`).toBe(true);
        expect(a.range[0], where).toBeLessThanOrEqual(a.range[1]);
        expect(a.cooldown, where).toBeGreaterThanOrEqual(0);
        expect(a.recover, where).toBeGreaterThanOrEqual(0);
        expect(a.dmg, where).toBeGreaterThanOrEqual(0);
        for (const [k, v] of Object.entries(a.params)) expect(Number.isFinite(v), `${where}.params.${k}`).toBe(true);
        if (a.status) {
          expect(STATUS_IDS, where).toContain(a.status.id);
          expect(a.status.chance, where).toBeGreaterThan(0);
          expect(a.status.chance, where).toBeLessThanOrEqual(1);
        }
        if (!isCarrier(a)) {
          expect(a.cooldown, `${where}: cooldown`).toBeGreaterThan(0);
          expect(Object.keys(a.params).length, `${where}: params`).toBeGreaterThan(0);
          expect(a.audio, `${where}: audio`).toMatch(/^sfx_/);
        }
      }
    }
  });

  it('telegraphs every damaging attack with a windup of at least 0.45 s (boss big hits 0.9–1.6 s)', () => {
    for (const e of ALL) {
      for (const a of e.attacks) {
        if (a.dmg <= 0) continue;
        expect(a.windup, `${a.id}: windup`).toBeGreaterThanOrEqual(0.45);
        expect(a.telegraph, `${a.id}: telegraph`).toBeDefined();
        expect(a.telegraph, `${a.id}: telegraph`).not.toBe('none');
        if (isBossDef(e) && !isCarrier(a) && a.dmg >= 1.5 && a.pattern !== 'al_scheiterhaufen') {
          expect(a.windup, `${a.id}: big hit windup`).toBeGreaterThanOrEqual(0.9);
          expect(a.windup, `${a.id}: big hit windup`).toBeLessThanOrEqual(1.6);
        }
      }
    }
  });

  it('resolves every projectile / zone / summon reference inside the region modules', () => {
    for (const e of ALL) {
      for (const a of e.attacks) {
        if (a.proj) expect(projIds.has(a.proj), `${a.id}: proj ${a.proj}`).toBe(true);
        if (a.zone) expect(zoneIds.has(a.zone), `${a.id}: zone ${a.zone}`).toBe(true);
        if (a.summon) {
          expect(enemyIds.has(a.summon), `${a.id}: summon ${a.summon}`).toBe(true);
          expect(EXPECTED_ENEMIES, a.id).toContain(a.summon);
        }
        if (['shot', 'spread', 'burst', 'spiral', 'mortar'].includes(a.pattern)) expect(a.proj, `${a.id}: needs proj`).toBeDefined();
        if (['summon', 'al_asche_wecken', 'al_appell_scheiterhaufen'].includes(a.pattern)) expect(a.summon, `${a.id}: needs summon`).toBeDefined();
        if (a.params.zoneDuration !== undefined) expect(a.zone, `${a.id}: zoneDuration without zone`).toBeDefined();
      }
      for (const z of zoneRefs(e.onDeath)) expect(zoneIds.has(z), `${e.id}.onDeath zone ${z}`).toBe(true);
    }
    for (const p of AL_PROJECTILES) {
      expect(p.speed).toBeGreaterThan(0);
      expect(p.lifetime).toBeGreaterThan(0);
      expect(germanText(p.visual)).toBe(true);
    }
    for (const z of [...AL_ZONES, ...AL_WORLD_ZONES]) {
      expect(z.duration).toBeGreaterThan(0);
      expect(z.tickInterval).toBeGreaterThan(0);
      expect(z.tags.length).toBeGreaterThan(0);
      expect(germanText(z.name), z.id).toBe(true);
    }
  });

  it('gates difficulty / NG+ extras', () => {
    const malgrath = BOSS_MALGRATH.attacks;
    expect(malgrath.some((a) => a.minDifficulty === 2)).toBe(true);
    expect(malgrath.some((a) => a.minDifficulty === 3)).toBe(true);
    expect(malgrath.some((a) => a.ngPlus === true)).toBe(true);
    expect(DB.enemies.get('al_glutsoldat').attacks.some((a) => a.minDifficulty === 3)).toBe(true);
    expect(DB.enemies.get('al_mb_schlackenbestie').attacks.some((a) => a.minDifficulty === 3)).toBe(true);
  });
});

describe('aschelande: bosses', () => {
  it('defines phases whose attacks and mechanics exist on the boss', () => {
    for (const b of AL_BOSSES) {
      expect(isBossDef(b), b.id).toBe(true);
      const ids = new Set(b.attacks.map((a) => a.id));
      const carriers = new Set(b.attacks.filter(isCarrier).map((a) => a.pattern));
      const used = new Set<string>();
      expect(b.phases[0]?.hpBelow, b.id).toBe(1);
      let prev = 1.0001;
      b.phases.forEach((ph, i) => {
        expect(germanText(ph.name), `${b.id} phase ${i}`).toBe(true);
        expect(ph.hpBelow, `${b.id} phase ${i} hpBelow`).toBeLessThan(prev);
        prev = ph.hpBelow;
        expect(ph.attacks.length, `${b.id} phase ${i}`).toBeGreaterThanOrEqual(4);
        for (const id of ph.attacks) {
          expect(ids.has(id), `${b.id} phase ${i}: unknown attack ${id}`).toBe(true);
          used.add(id);
        }
        for (const m of ph.mechanics ?? []) {
          expect(LIBRARY_MECHANICS.has(m) || CUSTOM_MECHANICS.has(m), `${b.id}: mechanic ${m}`).toBe(true);
          expect(carriers.has(m), `${b.id}: mechanic ${m} has no parameter carrier`).toBe(true);
        }
        expect(ph.music, `${b.id} phase ${i} music`).toBe(`music_boss_${b.id.replace(/^boss_|^al_mb_/, '')}_p${i + 1}`);
        expect(germanText(ph.arenaState), `${b.id} phase ${i} arenaState`).toBe(true);
        if (i > 0) expect(germanText(ph.onEnter?.announce), `${b.id} phase ${i} announce`).toBe(true);
      });
      // every non-carrier attack is used by at least one phase; carriers are never in a phase list
      for (const a of b.attacks) {
        if (isCarrier(a)) {
          expect(used.has(a.id), `${a.id}: carrier in phase list`).toBe(false);
          expect(a.weight, a.id).toBe(0);
          expect((b.phases.flatMap((p) => p.mechanics ?? [])).includes(a.pattern), `${a.id}: unused carrier`).toBe(true);
        } else {
          expect(used.has(a.id), `${a.id}: not used by any phase`).toBe(true);
        }
      }
      expect(b.arena, b.id).toBe(`arena_${b.id.replace(/^boss_|^al_mb_/, '')}`);
      expect(b.trophy, b.id).toBe(`trophy_${b.id.replace(/^boss_|^al_mb_/, '')}`);
      expect(germanText(b.title), b.id).toBe(true);
      expect(germanText(b.lore, 60), b.id).toBe(true);
      expect(germanText(b.voiceProfile, 20), b.id).toBe(true);
      expect(b.enrageAfter, b.id).toBeGreaterThan(0);
      expect(b.ai.archetype, b.id).toBe('boss');
    }
  });

  it('gives the wardens two phases each', () => {
    for (const id of EXPECTED_WARDENS) {
      const w = DB.enemies.get(id);
      expect(isBossDef(w) && w.phases.length, id).toBe(2);
      expect(w.category, id).toBe('miniboss');
      expect(w.loot, id).toBe('loot_miniboss');
    }
  });

  it('builds Malgrath per the brief', () => {
    const b = BOSS_MALGRATH;
    expect(b.category).toBe('boss');
    expect(b.phases.length).toBeGreaterThanOrEqual(3);
    expect(b.phases.map((p) => p.hpBelow)).toEqual([1, 0.65, 0.3]);
    expect(b.phases.map((p) => p.arenaState)).toContain('channels_open');
    const real = b.attacks.filter((a) => !isCarrier(a));
    expect(real.length).toBeGreaterThanOrEqual(8);
    expect(new Set(real.map((a) => a.pattern)).size, 'distinct patterns').toBeGreaterThanOrEqual(8);
    for (const key of ['hieb', 'sturmangriff', 'befehl_feuer', 'glutwelle', 'kettenwurf', 'appell', 'feuersaeulen', 'brandmal', 'scheiterhaufen', 'letzter_befehl', 'die_zehntausend']) {
      expect(b.attacks.some((a) => a.id === `boss_malgrath_${key}`), key).toBe(true);
    }
    expect(b.introCutscene).toBe('cs_boss_malgrath_intro');
    expect(b.deathCutscene).toBe('cs_boss_malgrath_death');
    expect(b.trophy).toBe('trophy_malgrath');
    expect(b.enrageAfter).toBe(480);
    expect(b.loot).toBe('loot_boss');
    // mandatory co-op mechanic with solo fallback (Seelenecho holds one winch)
    const last = b.phases[b.phases.length - 1];
    expect(last?.mechanics).toContain('al_loeschketten');
    const ketten = b.attacks.find((a) => a.pattern === 'al_loeschketten');
    expect(ketten?.params.window).toBe(3);
    expect(ketten?.params.echoHold).toBe(20);
    expect(b.attacks.find((a) => a.pattern === 'enrage')?.id).toBe('boss_malgrath_letzter_befehl');
    // the chain throw is followed by a hew, from Veteran on also by a volley; follow-ups are never picked on their own
    const wurf = b.attacks.find((a) => a.id === 'boss_malgrath_kettenwurf');
    const hieb = b.attacks.find((a) => a.id === wurf?.chain);
    const salve = b.attacks.find((a) => a.id === hieb?.chain);
    expect(hieb?.id).toBe('boss_malgrath_kettenhieb');
    expect(salve?.id).toBe('boss_malgrath_kettensalve');
    expect([hieb?.weight, salve?.weight]).toEqual([0, 0]);
    expect(salve?.minDifficulty).toBe(1);
    expect(b.attacks.find((a) => a.id === 'boss_malgrath_die_zehntausend')?.ngPlus).toBe(true);
    expect(b.attacks.find((a) => a.id === 'boss_malgrath_appell')?.summon).toBe('al_glutsoldat');
  });

  it('gives the priest the split-soak co-op mark with a solo fallback', () => {
    const p = DB.enemies.get('al_mb_aschepriester');
    const mark = p.attacks.find((a) => a.pattern === 'split_soak');
    expect(mark?.params.sharedMul).toBe(0.5);
    expect(p.attacks.find((a) => a.pattern === 'al_mal_anker')?.params.anchors).toBe(4);
    // the companion decides the solo share before the library mechanic resolves the mark
    expect(isBossDef(p) && p.phases[1].mechanics).toEqual(['al_mal_anker', 'split_soak']);
    expect(mark?.windup).toBe(4);
  });
});

describe('aschelande: region', () => {
  it('is wired per CONTENT_IDS / REGION_BRIEFS', () => {
    const r = AL_REGION;
    expect(r.id).toBe('aschelande');
    expect(r.order).toBe(2);
    expect(r.roomGen).toBe('gen_aschelande');
    expect(r.themes).toEqual(EXPECTED_THEMES);
    expect(r.unlockFlag).toBe('region_aschelande_unlocked');
    expect(r.materials).toEqual(['mat_al_obsidiansplitter', 'mat_al_gluterz']);
    expect(r.minibosses).toEqual(EXPECTED_WARDENS);
    expect(r.boss).toBe('boss_malgrath');
    expect(r.color).toBe('#3a2a24');
    expect(validIcon(r.icon)).toBe(true);
    expect(r.music).toEqual({ explore: 'music_al_explore', combat: 'music_al_combat', elite: 'music_al_elite' });
    expect(r.ambience).toBe('ambient_al');
    expect(r.weather).toEqual(['ash_fall', 'ember_rain', 'heat_haze', 'smoke_wall']);
    expect(r.mechanics.length).toBe(4);
    for (const t of [r.name, r.subtitle, r.desc, ...r.mechanics]) expect(germanText(t)).toBe(true);
    expect(r.levels[0]).toBeLessThan(r.levels[1]);
  });

  it('covers all nine enemies with positive weights', () => {
    expect(AL_REGION.enemies.map((e) => e.id).sort()).toEqual([...EXPECTED_ENEMIES].sort());
    for (const e of AL_REGION.enemies) {
      expect(e.weight).toBeGreaterThan(0);
      expect(DB.enemies.has(e.id)).toBe(true);
    }
    for (const id of [...AL_REGION.minibosses, AL_REGION.boss]) expect(isBossDef(DB.enemies.get(id)), id).toBe(true);
  });

  it('has a consistent expedition chain', () => {
    const ex = AL_REGION.expeditions;
    expect(ex.map((e) => e.id)).toEqual(['al_exp1', 'al_exp2', 'al_exp3']);
    expect(ex.map((e) => e.layers)).toEqual([10, 10, 11]);
    expect(ex.map((e) => e.finale)).toEqual(['miniboss', 'miniboss', 'boss']);
    expect(ex.map((e) => e.finaleEnemy)).toEqual(['al_mb_schlackenbestie', 'al_mb_aschepriester', 'boss_malgrath']);
    expect(ex.map((e) => e.storyBeats)).toEqual([['sb_al_1', 'sb_al_2'], ['sb_al_3', 'sb_al_4'], ['sb_al_5', 'sb_al_6']]);
    let prevFlag = AL_REGION.unlockFlag;
    let prevLevel = 0;
    ex.forEach((e, i) => {
      const n = i + 1;
      expect(e.requiresFlag, e.id).toBe(prevFlag);
      expect(e.completeFlag, e.id).toBe(`exp_${e.id}_done`);
      expect(e.introCutscene, e.id).toBe(`cs_al_exp${n}_intro`);
      expect(e.outroCutscene, e.id).toBe(`cs_al_exp${n}_outro`);
      expect(e.mainQuest, e.id).toBe(`mq_al_${n}`);
      expect(e.enemyLevel, e.id).toBeGreaterThan(prevLevel);
      expect(inRange(e.enemyLevel, AL_REGION.levels[0], AL_REGION.levels[1]), e.id).toBe(true);
      expect(germanText(e.name) && germanText(e.desc, 30), e.id).toBe(true);
      expect(DB.enemies.has(e.finaleEnemy), e.id).toBe(true);
      prevFlag = e.completeFlag;
      prevLevel = e.enemyLevel;
    });
  });
});

describe('aschelande: hazards, props, boons, modifiers', () => {
  it('defines the five hazards of the brief with complete params', () => {
    expect(AL_HAZARDS.map((h) => h.id)).toEqual(EXPECTED_HAZARDS);
    expect(AL_REGION.hazards).toEqual(EXPECTED_HAZARDS);
    for (const h of AL_HAZARDS) {
      expect(LIBRARY_HAZARD_SCRIPTS.has(h.script) || CUSTOM_HAZARD_SCRIPTS.has(h.script), `${h.id}: script ${h.script}`).toBe(true);
      expect(germanText(h.name) && germanText(h.desc, 30), h.id).toBe(true);
      expect(Object.keys(h.params).length, h.id).toBeGreaterThanOrEqual(4);
      for (const v of Object.values(h.params)) expect(Number.isFinite(v), h.id).toBe(true);
      expect(h.dtype, h.id).toBe('fire');
      if (h.status) expect(STATUS_IDS, h.id).toContain(h.status);
      expect(germanText(h.visual), h.id).toBe(true);
    }
    // warnings long enough to react
    expect(DB.hazards.get('hz_geyser').params.warn).toBeGreaterThanOrEqual(1);
    expect(DB.hazards.get('hz_ember_rain').params.warn).toBeGreaterThanOrEqual(1);
    expect(DB.hazards.get('hz_collapsing_bridge').params.delay).toBeGreaterThanOrEqual(1.5);
  });

  it('defines the prop list of the brief', () => {
    expect(AL_PROPS.map((p) => p.id).sort()).toEqual([...EXPECTED_PROPS].sort());
    expect(AL_PROPS.length).toBeGreaterThanOrEqual(16);
    for (const p of AL_PROPS) {
      expect(p.visual, p.id).toBe(p.id);
      expect(p.region, p.id).toBe('aschelande');
      expect(p.radius, p.id).toBeGreaterThanOrEqual(0);
      if (p.tall) expect(p.radius, `${p.id}: tall props block`).toBeGreaterThan(0);
      for (const z of zoneRefs(p.destructible?.onDestroy)) expect(zoneIds.has(z), `${p.id}: zone ${z}`).toBe(true);
      if (p.destructible?.loot) expect(p.destructible.loot).toMatch(/^loot_/);
    }
    const flags = (id: string) => DB.props.get(id);
    for (const id of ['al_ash_dune', 'al_sword_hilt', 'al_war_banner', 'al_lava_crust']) expect(flags(id).radius, id).toBe(0);
    for (const id of ['al_obsidian_spire', 'al_basalt_column', 'al_forge_furnace', 'al_chain_mold', 'al_siege_wreck', 'al_charred_tree']) expect(flags(id).tall, id).toBe(true);
    for (const id of ['al_sword_row', 'al_chain_link', 'al_basalt_column_broken', 'al_hollow_rank']) expect(flags(id).tall ?? false, id).toBe(false);
    const destructibles = AL_PROPS.filter((p) => p.destructible).map((p) => p.id).sort();
    expect(destructibles).toEqual(['al_cooling_trough', 'al_powder_keg', 'al_slag_heap']);
    expect(flags('al_powder_keg').destructible?.explodes).toBe(true);
    expect(flags('al_chain_mold').radius).toBe(4);
  });

  it('defines 6–8 region boons with real bundles (not only stats)', () => {
    expect(AL_BOONS.length).toBeGreaterThanOrEqual(6);
    expect(AL_BOONS.length).toBeLessThanOrEqual(8);
    const boonIds = new Set(AL_BOONS.map((b) => b.id));
    let withTriggers = 0;
    let withTagMods = 0;
    for (const b of AL_BOONS) {
      expect(germanText(b.name) && germanText(b.desc, 20), b.id).toBe(true);
      expect(validIcon(b.icon), `${b.id}: icon ${b.icon}`).toBe(true);
      const triggers = b.bundle.triggers ?? [];
      const mods = b.bundle.abilityMods ?? [];
      expect(triggers.length + mods.length, `${b.id}: needs triggers or ability mods`).toBeGreaterThan(0);
      if (triggers.length) withTriggers++;
      if (mods.some((m) => m.ability.startsWith('tag:') || m.ability.startsWith('slot:'))) withTagMods++;
      for (const t of triggers) {
        expect(germanText(t.id), b.id).toBe(true);
        expect(t.effects.length, b.id).toBeGreaterThan(0);
        if (t.on === 'onInterval') expect(t.interval, b.id).toBeGreaterThan(0);
      }
      for (const z of zoneRefs(bundleEffects(b.bundle))) expect(zoneIds.has(z), `${b.id}: zone ${z}`).toBe(true);
      for (const op of bundleEffects(b.bundle)) {
        if (op.op === 'status') expect(STATUS_IDS, b.id).toContain(op.status);
        if (op.op === 'buff') expect(germanText(op.name) && (!op.icon || validIcon(op.icon)), b.id).toBe(true);
      }
      if (b.duoWith) {
        expect(boonIds.has(b.duoWith), `${b.id}: duoWith`).toBe(true);
        expect(AL_BOONS.find((o) => o.id === b.duoWith)?.duoWith, `${b.id}: duo is mutual`).toBe(b.id);
      }
    }
    const triggerIds = AL_BOONS.flatMap((b) => (b.bundle.triggers ?? []).map((t) => t.id));
    expect(new Set(triggerIds).size).toBe(triggerIds.length);
    expect(withTriggers).toBeGreaterThanOrEqual(6);
    expect(withTagMods).toBeGreaterThanOrEqual(3);
  });

  it('defines two region expedition modifiers', () => {
    expect(AL_MODIFIERS.length).toBe(2);
    for (const m of AL_MODIFIERS) {
      expect(germanText(m.name) && germanText(m.desc, 20), m.id).toBe(true);
      expect(validIcon(m.icon), `${m.id}: icon`).toBe(true);
      expect(m.risk, m.id).toBeGreaterThan(0);
      expect(m.risk, m.id).toBeLessThanOrEqual(0.5);
      expect(germanText(m.script), m.id).toBe(true);
    }
  });

  it('registers the interactables of the boss yard', () => {
    for (const it of AL_INTERACTABLES) {
      expect(DB.interactables.get(it.id)).toBe(it);
      expect(germanText(it.name) && germanText(it.prompt), it.id).toBe(true);
    }
    expect(DB.interactables.get('al_glutbecken').holdTime).toBe(2);
    expect(DB.interactables.get('al_winde').holdTime).toBe(1);
  });

  it('uses only valid icons in effect payloads of bosses', () => {
    for (const b of AL_BOSSES) {
      for (const ph of b.phases) {
        for (const op of ph.onEnter?.effects ?? []) {
          if (op.op === 'buff' && op.icon) expect(validIcon(op.icon), `${b.id}: ${op.icon}`).toBe(true);
        }
      }
    }
  });
});
