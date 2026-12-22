/**
 * Small registry fixtures for meta tests: a fake class with talent trees and abilities, character / permanent /
 * co-op trees, two regions, difficulties, soul acts and a boss. Tests never depend on the real class content
 * (other agents own it); item and hub content is imported directly from the content modules.
 */
import '@/data/content/items';
import '@/data/content/hub';
import { DB } from '@/data/registry';
import type { AbilityDef, BossDef, ClassDef, DifficultyDef, EnemyDef, RegionDef, SoulActDef, StoryExpeditionDef, TalentNode, TalentTreeDef } from '@/data/types';
import { createProfile, ensureCharacter, setActiveClass } from '@/meta/profile';
import type { Profile } from '@/save/schema';
import { Rng } from '@/shared/rng';

function node(id: string, extra: Partial<TalentNode> = {}): TalentNode {
  return { id, name: `Talent ${id}`, desc: 'Testtalent', icon: 'talent', kind: 'passive', maxRank: 1, pos: { x: 0, y: 0 }, ...extra };
}

function ability(id: string, slot: AbilityDef['slot'], extra: Partial<AbilityDef> = {}): AbilityDef {
  return {
    id, owner: 'vernichter', name: id, desc: '', icon: 'slash', slot, cooldown: 5, cost: 0, windup: 0.2, recover: 0.2, moveFactor: 0.5, range: 3,
    targeting: 'enemy', tags: ['melee'], anim: 'attack1', params: { coeff: 1 }, ...extra,
  };
}

const classDef: ClassDef = {
  id: 'vernichter', name: 'Vernichter', title: 'Testklasse', role: 'Nahkampf', desc: '', lore: '', color: '#aa3333', complexity: 1, model: 'vernichter',
  resource: { name: 'Wut', color: '#ff0000', max: 100, regen: 0, startPct: 0, onBasicHit: 8, decay: 2 },
  baseStats: { maxHp: 120 }, perLevel: { maxHp: 12 },
  weapons: ['grossschwert', 'kriegshammer', 'doppelaxt'],
  basicAttacks: { grossschwert: 'vn_basic_grossschwert', kriegshammer: 'vn_basic_kriegshammer', doppelaxt: 'vn_basic_doppelaxt' },
  dash: 'vn_dash',
  starterSkills: ['vn_a', 'vn_b', 'vn_c'],
  specs: [
    { id: 'vn_berserker', name: 'Berserker', desc: '', icon: 'rage', color: '#f00', tree: 'vn_berserker', ultimate: 'vn_ult' },
    { id: 'vn_waechter', name: 'Wächter', desc: '', icon: 'shield', color: '#0f0', tree: 'vn_waechter', ultimate: 'vn_ult' },
    { id: 'vn_seelenbrecher', name: 'Seelenbrecher', desc: '', icon: 'soul', color: '#00f', tree: 'vn_seelenbrecher', ultimate: 'vn_ult' },
  ],
  classTree: 'vernichter_class', modsTree: 'vernichter_mods', passivesTree: 'vernichter_passives',
  passive: { name: 'Blutrausch', desc: '', bundle: {} },
};

const classTree: TalentTreeDef = {
  id: 'vernichter_class', name: 'Vernichter', desc: '', kind: 'class', classId: 'vernichter', pool: 'class',
  nodes: [
    node('t_root', { maxRank: 3, perRank: { stats: [{ stat: 'power', op: 'add', value: 0.02 }] } }),
    node('t_mid', { maxRank: 2, requires: ['t_root'], requiredPoints: 2 }),
    node('t_branch_a', { kind: 'branch', requires: ['t_root'], exclusiveGroup: 'g1' }),
    node('t_branch_b', { kind: 'branch', requires: ['t_root'], exclusiveGroup: 'g1' }),
    node('t_any', { requires: ['t_branch_a', 't_branch_b'], requiresAny: true }),
    node('t_level', { requiredLevel: 10 }),
    node('t_cost2', { cost: 2 }),
    node('t_skill', { kind: 'active', requires: ['t_mid'], atRank1: { grantAbilities: ['vn_d'] } }),
    node('t_ult', { kind: 'ultimate', requiredPoints: 5, atRank1: { grantAbilities: ['vn_ult'] } }),
  ],
};
const specTree: TalentTreeDef = {
  id: 'vn_berserker', name: 'Berserker', desc: '', kind: 'spec', classId: 'vernichter', specId: 'vn_berserker', pool: 'class',
  nodes: [node('s_a', { maxRank: 5 }), node('s_b', { requires: ['s_a'], requiredPoints: 3 })],
};
const characterTree: TalentTreeDef = { id: 'character', name: 'Charakter', desc: '', kind: 'character', pool: 'character', nodes: [node('c_a', { maxRank: 5 }), node('c_b', { requires: ['c_a'], requiredLevel: 5 })] };
const permanentTree: TalentTreeDef = {
  id: 'permanent', name: 'Freischaltungen', desc: '', kind: 'permanent', pool: 'permanent',
  nodes: [
    node('p_a', { maxRank: 2, cost: 30, perRank: { flags: ['inventory_capacity_+20'] } }),
    node('p_b', { cost: 50, requires: ['p_a'], atRank1: { flags: ['elixir_slot_+1', 'cosmetic_title_testtitel'] } }),
    node('p_c', { maxRank: 3, cost: 10, perRank: { flags: ['shard_conversion_+10'] } }),
  ],
};
const coopTree: TalentTreeDef = { id: 'coop', name: 'Pakt', desc: '', kind: 'coop', pool: 'coop', nodes: [node('co_a', { maxRank: 3 }), node('co_b', { requires: ['co_a'] })] };

function expedition(id: string, n: number, requiresFlag?: string): StoryExpeditionDef {
  return { id, name: `Etappe ${n}`, desc: '', layers: 8, finale: n === 3 ? 'boss' : 'miniboss', finaleEnemy: 'boss_waldhueter', requiresFlag, completeFlag: `exp_${id}_done`, storyBeats: [], mainQuest: `mq_fw_${n}`, enemyLevel: n * 3 };
}
function region(id: RegionDef['id'], order: number, short: string, unlockFlag?: string): RegionDef {
  return {
    id, order, name: id === 'fluesterwald' ? 'Flüsterwald' : 'Aschelande', subtitle: '', desc: '', levels: [1, 10], roomGen: 'test', themes: [], enemies: [], minibosses: [], boss: 'boss_waldhueter',
    hazards: [], weather: [], mechanics: [], music: { explore: '', combat: '', elite: '' }, ambience: '', unlockFlag,
    materials: DB.materials.all().filter((m) => m.region === id).map((m) => m.id),
    expeditions: [expedition(`${short}_exp1`, 1), expedition(`${short}_exp2`, 2, `exp_${short}_exp1_done`), expedition(`${short}_exp3`, 3, `exp_${short}_exp2_done`)],
    color: '#335533', icon: 'tree',
  };
}
function difficulty(id: string, order: number, extra: Partial<DifficultyDef> = {}): DifficultyDef {
  return { id, order, name: id, desc: '', enemyHp: 1, enemyDmg: 1, enemyLevelBonus: 0, lootQuality: 1, xpMul: 1, goldMul: 1, eliteAffixes: [1, 1], eliteChance: 0.1, modifierSlots: 1, forcedModifiers: 0, color: '#fff', ...extra };
}
const soulActs: SoulActDef[] = [
  { id: 'sa_default', name: 'Seelenstoß', desc: '', resonanceDesc: '', icon: 'soul', cost: 50, cooldown: 10, script: 'test', params: {} },
  { id: 'sa_locked', name: 'Seelenübertragung', desc: '', resonanceDesc: '', icon: 'soul', cost: 50, cooldown: 10, script: 'test', params: {}, unlockNode: 'co_a' },
];
const enemy: EnemyDef = {
  id: 'fw_dornling', name: 'Dornling', region: 'fluesterwald', category: 'swarmer', desc: '', weakness: '', model: 'fw_dornling', scale: 1, radius: 0.4, hp: 20, damage: 4, speed: 4, armor: 0,
  xp: 5, threat: 1, ai: { archetype: 'chaser' }, attacks: [],
};
const boss: BossDef = {
  ...enemy, id: 'boss_waldhueter', name: 'Der uralte Waldhüter', category: 'boss', title: 'Hüter', phases: [{ name: 'Phase 1', hpBelow: 1, attacks: [] }], arena: 'test', trophy: 'trophy_waldhueter', lore: '',
};

let registered = false;
/** Register the fixtures once per test file (vitest isolates the registry per file). */
export function registerFixtures(): void {
  if (registered) return;
  registered = true;
  DB.classes.add(classDef);
  DB.abilities.addAll([
    ability('vn_a', 'skill', { unlockLevel: 1 }),
    ability('vn_b', 'skill', { unlockLevel: 1 }),
    ability('vn_c', 'skill', { unlockLevel: 1 }),
    ability('vn_d', 'skill'),
    ability('vn_e', 'skill', { unlockLevel: 8 }),
    ability('vn_ult', 'ultimate'),
  ]);
  DB.talentTrees.addAll([classTree, specTree, characterTree, permanentTree, coopTree]);
  DB.regions.addAll([region('fluesterwald', 1, 'fw'), region('aschelande', 2, 'al', 'region_aschelande_unlocked')]);
  DB.difficulties.addAll([difficulty('wanderer', 0), difficulty('veteran', 1, { unlockFlag: 'diff_veteran' }), difficulty('ewige_finsternis', 4, { unlockFlag: 'ngplus_unlocked', ngPlus: true })]);
  DB.soulActs.addAll(soulActs);
  DB.cosmetics.add({ id: 'cos_title_testtitel', name: 'Testtitel', desc: '', kind: 'title', value: 'Testtitel', unlockDesc: '' });
  DB.enemies.addAll([enemy, boss]);
}

/** Profile with a level-`level` Vernichter as the active class and some resources. */
export function makeProfile(level = 1, gold = 100000): Profile {
  registerFixtures();
  const p = createProfile('Testheld', { id: 'profile-a', campaignId: 'campaign-a', now: 1000 });
  setActiveClass(p, 'vernichter', new Rng(1));
  const ch = ensureCharacter(p, 'vernichter');
  ch.level = level;
  p.gold = gold;
  return p;
}

/** Give a profile plenty of every material and soul shards (crafting tests). */
export function makeRich(p: Profile): Profile {
  for (const m of DB.materials.all()) p.materials[m.id] = 999;
  p.soulShards = 9999;
  p.gold = 1_000_000;
  return p;
}
