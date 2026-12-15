import { describe, expect, it } from 'vitest';
import { DB, campaign, item, loadout, mkSim } from './helpers';
import { abilityTooltip, compileBuild, computeStatSheet } from '../../../src/sim';
import { resolveAbility } from '../../../src/sim/build/ability';
import { S, STAT_COUNT, finalizeStats } from '../../../src/sim/core/stats';
import type { CompiledBuild } from '../../../src/sim/build/compile';

// ── test content ───────────────────────────────────────────────────────────────
DB.itemBases.addAll([
  { id: 't_sword', name: 'Testschwert', kind: 'weapon', weaponFamily: 'grossschwert', implicit: [], icon: 'greatsword' },
  { id: 't_hammer', name: 'Testhammer', kind: 'weapon', weaponFamily: 'kriegshammer', implicit: [], icon: 'warhammer' },
  { id: 't_wand', name: 'Teststab', kind: 'weapon', weaponFamily: 'zauberstab', implicit: [], icon: 'wand' },
  { id: 't_helm', name: 'Testhelm', kind: 'helm', implicit: [], icon: 'helm' },
  { id: 't_ring', name: 'Testring', kind: 'ring', implicit: [], icon: 'ring' },
  { id: 't_art', name: 'Testartefakt', kind: 'artifact', implicit: [], icon: 'relic' },
]);
DB.legendaryPowers.add({ id: 't_power', name: 'Testkraft', desc: '', bundle: { stats: [{ stat: 'power', op: 'add', value: 0.2 }], flags: ['t_flag_power'] } });
DB.sets.add({
  id: 't_set',
  name: 'Testset',
  pieces: [],
  bonuses: [
    { count: 2, desc: '', bundle: { stats: [{ stat: 'armor', op: 'add', value: 50 }] } },
    { count: 4, desc: '', bundle: { stats: [{ stat: 'armor', op: 'add', value: 500 }] } },
  ],
});
DB.enchants.add({ id: 't_enchant', name: 'Testzauber', desc: '', kinds: ['helm'], bundle: { stats: [{ stat: 'hpRegen', op: 'add', value: 5 }] }, cost: { gold: 0, materials: {} } });
DB.weaponMods.add({ id: 't_wmod', name: 'Testmod', desc: '', bundle: { stats: [{ stat: 'critChance', op: 'add', value: 0.1 }] }, cost: { gold: 0, materials: {} } });
DB.artifacts.addAll([
  {
    id: 't_art_a',
    name: 'A',
    desc: '',
    rarity: 'rare',
    icon: 'relic',
    bundle: { stats: [{ stat: 'lifesteal', op: 'add', value: 0.02 }] },
    perLevel: { stats: [{ stat: 'lifesteal', op: 'add', value: 0.01 }] },
    maxLevel: 5,
    lore: '',
    resonance: { with: 't_art_b', desc: '', bundle: { stats: [{ stat: 'thorns', op: 'add', value: 1 }] } },
  },
  { id: 't_art_b', name: 'B', desc: '', rarity: 'rare', icon: 'relic', bundle: { stats: [{ stat: 'dodge', op: 'add', value: 0.05 }] }, maxLevel: 5, lore: '' },
  { id: 't_art_hidden', name: 'C', desc: '', rarity: 'rare', icon: 'relic', bundle: { stats: [{ stat: 'dodge', op: 'add', value: 0.3 }] }, maxLevel: 5, lore: '', needsIdentify: true },
]);
DB.boons.add({ id: 't_boon', name: 'Testsegen', desc: '', icon: 'star', rarity: 'rare', bundle: { stats: [{ stat: 'moveSpeed', op: 'add', value: 0.05 }] }, maxStacks: 3 });
DB.consumables.add({ id: 't_elixir', name: 'Testelixier', desc: '', kind: 'elixir', icon: 'elixir', rarity: 'rare', bundle: { stats: [{ stat: 'xpGain', op: 'add', value: 0.25 }] } });
DB.hubBuildings.add({
  id: 'smith',
  name: 'Schmied',
  npc: 'npc_brannok',
  desc: '',
  icon: 'anvil',
  levels: [
    { level: 1, name: '', desc: '', cost: { gold: 0, materials: {} }, unlocks: [], bundle: { stats: [{ stat: 'goldFind', op: 'add', value: 0.1 }] } },
    { level: 2, name: '', desc: '', cost: { gold: 0, materials: {} }, unlocks: [], bundle: { stats: [{ stat: 'goldFind', op: 'add', value: 0.1 }] } },
    { level: 3, name: '', desc: '', cost: { gold: 0, materials: {} }, unlocks: [], bundle: { stats: [{ stat: 'goldFind', op: 'add', value: 0.1 }] } },
  ],
});
DB.modifiers.add({ id: 't_modifier', name: 'Testfluch', desc: '', icon: 'curse', risk: 0.2, playerBundle: { stats: [{ stat: 'damageTaken', op: 'more', value: 0.5 }] }, enemyHpMul: 2 });
DB.talentTrees.addAll([
  {
    id: 't_tree',
    name: 'Testbaum',
    desc: '',
    kind: 'class',
    classId: 'vernichter',
    pool: 'class',
    nodes: [
      {
        id: 't_node_stats',
        name: 'Stat',
        desc: '',
        icon: 'power',
        kind: 'passive',
        maxRank: 3,
        pos: { x: 0, y: 0 },
        perRank: { stats: [{ stat: 'maxHp', op: 'inc', value: 0.1 }], abilityMods: [{ ability: 'vn_zerschmetterer', param: 'coeff', op: 'add', value: 0.5 }] },
        atRank1: { flags: ['t_flag_r1'], grantAbilities: ['vn_blutrausch'] },
        atMax: { stats: [{ stat: 'power', op: 'more', value: 0.5 }], flags: ['t_flag_max'] },
      },
      { id: 't_node_cdr', name: 'CDR', desc: '', icon: 'time', kind: 'passive', maxRank: 10, pos: { x: 1, y: 0 }, perRank: { stats: [{ stat: 'cdr', op: 'add', value: 0.1 }, { stat: 'dodge', op: 'add', value: 0.1 }, { stat: 'res_fire', op: 'add', value: 0.2 }, { stat: 'resAll', op: 'add', value: 0.05 }] } },
      {
        id: 't_node_mods',
        name: 'Mods',
        desc: '',
        icon: 'gear',
        kind: 'mod',
        maxRank: 1,
        pos: { x: 2, y: 0 },
        atRank1: {
          abilityMods: [
            { ability: 'tag:melee', param: 'cooldown', op: 'inc', value: -0.5 },
            { ability: 'slot:dash', param: 'charges', op: 'add', value: 2 },
            { ability: 'vn_zerschmetterer', param: 'cost', op: 'more', value: -1 },
            { ability: 'vn_zerschmetterer', param: 'range', op: 'add', value: 2 },
            { ability: 'vn_zerschmetterer', flag: 't_abflag' },
            { ability: 'vn_zerschmetterer', flag: 'tag:fire' },
            { ability: 'vn_zerschmetterer', flag: 'dtype:fire' },
            { ability: 'vn_zerschmetterer', param: 'st_burn', op: 'add', value: 0.5 },
          ],
        },
      },
    ],
  },
  { id: 't_tree_other', name: 'Fremd', desc: '', kind: 'class', classId: 'arkanistin', pool: 'class', nodes: [{ id: 't_node_other', name: 'X', desc: '', icon: 'power', kind: 'passive', maxRank: 1, pos: { x: 0, y: 0 }, perRank: { stats: [{ stat: 'maxHp', op: 'add', value: 9999 }] } }] },
  { id: 't_coop', name: 'Pakt', desc: '', kind: 'coop', pool: 'coop', nodes: [{ id: 't_node_coop', name: 'Band', desc: '', icon: 'duo', kind: 'coop', maxRank: 5, pos: { x: 0, y: 0 }, perRank: { stats: [{ stat: 'soulGain', op: 'add', value: 0.1 }] } }] },
]);

function final(build: CompiledBuild): Float64Array {
  const out = new Float64Array(STAT_COUNT);
  finalizeStats(build.stats, null, out, new Float64Array(STAT_COUNT), new Float64Array(STAT_COUNT));
  return out;
}
const camp = campaign();

describe('build compilation', () => {
  it('applies class base stats and per-level growth', () => {
    const cls = DB.classes.get('vernichter');
    const s1 = final(compileBuild(loadout('vernichter', { level: 1 }), camp));
    const s20 = final(compileBuild(loadout('vernichter', { level: 20 }), camp));
    expect(s1[S.maxHp]).toBeCloseTo(cls.baseStats.maxHp!);
    expect(s20[S.maxHp]).toBeCloseTo(cls.baseStats.maxHp! + 19 * cls.perLevel.maxHp!);
    expect(s20[S.weaponDamage]).toBeCloseTo(cls.baseStats.weaponDamage! + 19 * cls.perLevel.weaponDamage!);
    expect(s1[S.resourceMax]).toBe(cls.resource.max);
  });

  it('multiplies perRank by the rank and applies atRank1 / atMax once', () => {
    const base = final(compileBuild(loadout('vernichter'), camp))[S.maxHp];
    const b2 = compileBuild(loadout('vernichter', { talents: { t_node_stats: 2 } }), camp);
    const b3 = compileBuild(loadout('vernichter', { talents: { t_node_stats: 3 } }), camp);
    const b9 = compileBuild(loadout('vernichter', { talents: { t_node_stats: 9 } }), camp); // clamped to maxRank
    expect(final(b2)[S.maxHp]).toBeCloseTo(base * 1.2);
    expect(final(b3)[S.maxHp]).toBeCloseTo(base * 1.3);
    expect(final(b9)[S.maxHp]).toBeCloseTo(base * 1.3);
    expect(b2.hasFlag('t_flag_r1')).toBe(true);
    expect(b2.hasFlag('t_flag_max')).toBe(false);
    expect(b3.hasFlag('t_flag_max')).toBe(true);
    expect(b2.granted.has('vn_blutrausch')).toBe(true);
    expect(final(b2)[S.power]).toBeCloseTo(0);
    expect(final(b3)[S.power]).toBeCloseTo(0.5);
    // ability mod × rank
    const baseCoeff = DB.abilities.get('vn_zerschmetterer').params.coeff;
    expect(b2.ability('vn_zerschmetterer')!.params.coeff).toBeCloseTo(baseCoeff + 1);
    expect(b3.ability('vn_zerschmetterer')!.params.coeff).toBeCloseTo(baseCoeff + 1.5);
  });

  it('skips unknown / foreign talents with a warning and never throws', () => {
    const b = compileBuild(loadout('vernichter', { talents: { nope: 3, t_node_other: 1, t_node_coop: 2 } }), camp);
    expect(b.warnings.length).toBe(3);
    expect(final(b)[S.maxHp]).toBeLessThan(5000);
    expect(final(b)[S.soulGain]).toBe(0);
  });

  it('applies co-op talents from the campaign', () => {
    const b = compileBuild(loadout('vernichter'), campaign({ coopTalents: { t_node_coop: 3 } }));
    expect(final(b)[S.soulGain]).toBeCloseTo(0.3);
    expect(b.warnings).toEqual([]);
  });

  it('aggregates items: scaled implicit, affixes, power, enchant, weapon mods, set bonuses', () => {
    const naked = final(compileBuild(loadout('vernichter'), camp));
    const items = [
      item('t_hammer', {
        implicit: [{ stat: 'weaponDamage', op: 'add', value: 100 }],
        upgrade: 5,
        affixes: [{ id: 'x', stat: 'critChance', op: 'add', value: 0.05 }],
        power: 't_power',
        weaponMods: ['t_wmod'],
        set: 't_set',
      }),
      item('t_helm', { implicit: [{ stat: 'armor', op: 'add', value: 40 }], upgrade: 10, enchant: 't_enchant', set: 't_set' }),
    ];
    const b = compileBuild(loadout('vernichter', { items }), camp);
    const s = final(b);
    expect(s[S.weaponDamage]).toBeCloseTo(naked[S.weaponDamage] + 100 * 1.4);
    expect(s[S.armor]).toBeCloseTo(naked[S.armor] + 40 * 1.8 + 50); // 2-piece bonus, not the 4-piece one
    expect(s[S.critChance]).toBeCloseTo(naked[S.critChance] + 0.05 + 0.1);
    expect(s[S.power]).toBeCloseTo(0.2);
    expect(s[S.hpRegen]).toBeCloseTo(naked[S.hpRegen] + 5);
    expect(b.hasFlag('t_flag_power')).toBe(true);
    // weapon family selects the basic attack
    expect(b.weaponFamily).toBe('kriegshammer');
    expect(b.basicId).toBe('vn_basic_kriegshammer');
    expect(compileBuild(loadout('vernichter'), camp).basicId).toBe('vn_basic_grossschwert');
    // four set pieces unlock both bonuses
    const four = [0, 1, 2, 3].map(() => item('t_ring', { set: 't_set' }));
    expect(final(compileBuild(loadout('vernichter', { items: four }), camp))[S.armor]).toBeCloseTo(naked[S.armor] + 550);
  });

  it('handles artifacts: per level, resonance, unidentified', () => {
    const a = item('t_art', { artifact: 't_art_a', artifactLevel: 3 });
    const b = item('t_art', { artifact: 't_art_b' });
    const hidden = item('t_art', { artifact: 't_art_hidden', identified: false });
    const solo = final(compileBuild(loadout('vernichter', { items: [a] }), camp));
    expect(solo[S.lifesteal]).toBeCloseTo(0.02 + 3 * 0.01);
    expect(solo[S.thorns]).toBe(0);
    const both = compileBuild(loadout('vernichter', { items: [a, b, hidden] }), camp);
    expect(final(both)[S.thorns]).toBe(1);
    expect(final(both)[S.dodge]).toBeCloseTo(0.05);
    expect(both.warnings.some((w) => w.includes('not identified'))).toBe(true);
  });

  it('collects warnings for unknown item data and wrong-class weapons', () => {
    const items = [
      item('does_not_exist', { implicit: [{ stat: 'maxHp', op: 'add', value: 9999 }] }),
      item('t_wand', { implicit: [{ stat: 'weaponDamage', op: 'add', value: 9999 }] }),
      item('t_helm', { power: 'nope', enchant: 'nope', set: 'nope', weaponMods: ['nope'], artifact: 'nope' }),
    ];
    const b = compileBuild(loadout('vernichter', { items, elixirs: ['nope'], skills: ['vn_zerschmetterer', 'ar_feuerball', 'nope'] }), camp, { boons: { nope: 1 }, modifiers: ['nope'] });
    expect(b.warnings.length).toBe(12);
    const s = final(b);
    expect(s[S.maxHp]).toBeLessThan(5000);
    expect(s[S.weaponDamage]).toBeLessThan(500);
    expect(b.skillIds).toEqual(['vn_zerschmetterer', '', '']);
  });

  it('applies boons, elixirs, hub levels and modifier bundles', () => {
    const b = compileBuild(loadout('vernichter', { elixirs: ['t_elixir'] }), campaign({ hubLevels: { smith: 2 } }), { boons: { t_boon: 5 }, modifiers: ['t_modifier'] });
    const s = final(b);
    expect(s[S.moveSpeed]).toBeCloseTo(0.15); // capped at maxStacks 3
    expect(s[S.xpGain]).toBeCloseTo(0.25);
    expect(s[S.goldFind]).toBeCloseTo(0.2);
    expect(s[S.damageTaken]).toBeCloseTo(0.5);
  });

  it('caps cdr, dodge and resistances', () => {
    const s = final(compileBuild(loadout('vernichter', { talents: { t_node_cdr: 10 } }), camp));
    expect(s[S.cdr]).toBe(0.6);
    expect(s[S.dodge]).toBe(0.5);
    expect(s[S.res_fire]).toBe(0.75);
    expect(s[S.res_frost]).toBeCloseTo(0.5); // resAll only
  });

  it('throws a clear error for an unknown class', () => {
    expect(() => compileBuild(loadout('vernichter', { classId: 'schatten_x' as never }), camp)).toThrow(/unknown class/);
    expect(() => mkSim([loadout('vernichter', { classId: 'nope' as never })])).toThrow(/unknown class/);
  });
});

describe('ability resolution', () => {
  it('applies mods by id, tag and slot to params, core fields and flags', () => {
    const b = compileBuild(loadout('vernichter', { talents: { t_node_mods: 1 } }), camp);
    const def = DB.abilities.get('vn_zerschmetterer');
    const zs = b.ability('vn_zerschmetterer')!;
    expect(zs.cooldown).toBeCloseTo(def.cooldown * 0.5); // tag:melee
    expect(zs.cost).toBe(0); // more -1
    expect(zs.range).toBeCloseTo(def.range + 2);
    expect(zs.flags.has('t_abflag')).toBe(true);
    expect(zs.tags).toContain('fire');
    expect(zs.dtype).toBe('fire');
    expect(zs.statuses.find((s) => s.status === 'burn')?.chance).toBe(0.5);
    const dash = b.ability('vn_dash')!;
    expect(dash.charges).toBe((DB.abilities.get('vn_dash').charges ?? 1) + 2); // slot:dash
    // unaffected ability
    const cry = b.ability('vn_kriegsschrei')!;
    expect(cry.cooldown).toBe(DB.abilities.get('vn_kriegsschrei').cooldown);
    expect(b.ability('nope')).toBeNull();
  });

  it('derives on-hit / self / ally statuses from params', () => {
    const r = resolveAbility(DB.abilities.get('ar_frostnova'), []);
    expect(r.statuses).toEqual([{ status: 'chill', idx: 3, chance: 1, duration: 0, stacks: 3 }]);
    const u = resolveAbility(DB.abilities.get('vn_unaufhaltsam'), []);
    expect(u.selfStatuses.map((s) => s.status).sort()).toEqual(['fortify', 'unstoppable']);
    const k = resolveAbility(DB.abilities.get('vn_kriegsschrei'), []);
    expect(k.allyStatuses[0]).toMatchObject({ status: 'might', duration: 8 });
  });
});

describe('UI helpers', () => {
  it('computeStatSheet reports stats, attack, ehp, flags and triggers', () => {
    const sheet = computeStatSheet(loadout('vernichter', { talents: { t_node_stats: 3 } }), camp);
    expect(sheet.stats.maxHp).toBeGreaterThan(400);
    expect(sheet.attack).toBeCloseTo(sheet.stats.weaponDamage * 1.5);
    expect(sheet.ehp).toBeGreaterThan(sheet.stats.maxHp);
    expect(sheet.flags).toContain('t_flag_max');
    expect(sheet.triggers).toBe(2); // class passive
  });

  it('abilityTooltip resolves params, flags, description placeholders and expected damage', () => {
    const plain = abilityTooltip('ar_feuerball', loadout('arkanistin'), camp);
    const modded = abilityTooltip('ar_feuerball', loadout('arkanistin', { talents: { arm_fb_meteor: 1, arm_fb_explosion: 3, arm_fb_krit: 3 } }), camp);
    expect(plain.name).toBe('Feuerball');
    expect(plain.desc).toContain('180 %');
    expect(plain.desc).not.toContain('{');
    expect(plain.flags).toEqual([]);
    expect(modded.flags).toContain('meteor');
    expect(modded.cooldown).toBeCloseTo(plain.cooldown + 3);
    expect(modded.cost).toBe(plain.cost + 10);
    expect(modded.params.explodeRadius).toBeCloseTo(plain.params.explodeRadius * 1.45);
    expect(modded.params.critBonus).toBeCloseTo(0.24);
    expect(plain.damage).toBeGreaterThan(0);
    expect(modded.damage).toBeGreaterThan(plain.damage); // crit bonus raises the expectation
    expect(abilityTooltip('nope', loadout('arkanistin'), camp).name).toBe('nope');
  });
});
