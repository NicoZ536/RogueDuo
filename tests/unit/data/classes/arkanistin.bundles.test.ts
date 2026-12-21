/**
 * Self-check of the Arkanistin talent trees, part 2 of 3: every ModBundle of the authored trees — stats, ability
 * mods, triggers and effect ops — against the vocabulary of the data contract AND the semantics of the simulation
 * (which event carries which context, which script reads which param), plus the real build compiler
 * (sim/build/compile): no node may be a silent no-op.
 */
import { describe, expect, it } from 'vitest';
import {
  ARKANISTIN_BUFF_IDS,
  ARKANISTIN_BUNDLE_FLAGS,
  ARKANISTIN_EFFECT_SCRIPTS,
  ARKANISTIN_EXTERNAL_DEFS,
  ARKANISTIN_GENERIC_ABILITY_FLAGS,
  ARKANISTIN_NEW_ABILITY_FLAGS,
} from '../../../../src/data/content/classes/arkanistin_trees';
import { DB } from '../../../../src/data/registry';
import type { AbilityDef, AbilityMod } from '../../../../src/data/types';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';
import type { CampaignView, PlayerLoadout } from '../../../../src/sim/api';
import { compileBuild } from '../../../../src/sim/build/compile';
import {
  ABILITIES,
  ABILITY_CORE_FIELDS,
  ABILITY_CTX_EVENTS,
  abilityById,
  abilityTags,
  ACTOR_TARGET_EVENTS,
  authored,
  bundlesOf,
  CLASS,
  COND_KEYS,
  coreBase,
  EFFECT_TARGETS,
  ENEMY_TARGET_EVENTS,
  exampleBuilds,
  EXPECTED_BUNDLE_FLAGS,
  EXPECTED_EFFECT_SCRIPTS,
  EXPECTED_GENERIC_ABILITY_FLAGS,
  EXPECTED_NEW_ABILITY_FLAGS,
  GENERIC_HIT_PARAMS,
  iconValid,
  ID_RE,
  INC_STATS,
  MODS_TREE,
  ownBundles,
  ownEffects,
  ownNodes,
  ownTriggers,
  paramKnown,
  POSITION_EVENTS,
  STAT_IDS,
  STAT_OPS,
  statusParam,
  targetsOf,
  TRIGGER_EVENTS,
  VFX_RE,
} from './arkanistin.testkit';

describe('arkanistin: mod bundles (stats, ability mods, triggers, effects)', () => {
  it('uses only valid stat ids and ops with the engine semantics of each stat kind', () => {
    const checkStat = (where: string, s: { stat: string; op: string; value: number }): void => {
      expect(STAT_IDS.has(s.stat), `${where}: stat ${s.stat}`).toBe(true);
      expect(STAT_OPS.has(s.op), `${where}: op ${s.op}`).toBe(true);
      expect(Number.isFinite(s.value) && s.value !== 0, `${where}: value`).toBe(true);
      if (s.stat === 'damageTaken') expect(s.op, `${where}: damageTaken uses more`).toBe('more');
      if (s.op === 'inc') expect(INC_STATS.has(s.stat), `${where}: inc on ${s.stat} (no base value)`).toBe(true);
      // `more` is clamped at ×0.05 per source: keep single multipliers sane
      if (s.op === 'more') expect(s.value > -0.9 && s.value <= 0.5, `${where}: more ${s.value}`).toBe(true);
    };
    for (const { where, bundle } of ownBundles()) for (const s of bundle.stats ?? []) checkStat(where, s);
    for (const { where, fx } of ownEffects()) {
      if (fx.op !== 'buff') continue;
      expect(fx.stats.length, `${where}: buff ${fx.id}`).toBeGreaterThan(0);
      for (const s of fx.stats) checkStat(`${where}: buff ${fx.id}`, s);
    }
    // per-rank stat steps stay small
    for (const { node } of ownNodes) {
      for (const s of node.perRank?.stats ?? []) {
        if (['resourceMax', 'resourceRegen', 'resourceOnHit', 'hpRegen', 'thorns'].includes(s.stat)) continue;
        expect(Math.abs(s.value), `${node.id}: ${s.stat} per rank`).toBeLessThanOrEqual(0.08);
      }
    }
  });
  it('resolves every AbilityMod (ability / tag: / slot:, real param or flag)', () => {
    const newFlags = new Set<string>();
    const genericFlags = new Set<string>();
    for (const { where, bundle } of ownBundles()) {
      for (const m of bundle.abilityMods ?? []) {
        const selector = m.ability.includes(':');
        if (m.ability.startsWith('tag:')) expect(abilityTags.has(m.ability.slice(4)), `${where}: ${m.ability}`).toBe(true);
        else if (m.ability.startsWith('slot:')) expect(['basic', 'skill', 'dash', 'ultimate'], `${where}: ${m.ability}`).toContain(m.ability.slice(5));
        else expect(abilityById.has(m.ability), `${where}: ability ${m.ability}`).toBe(true);
        const targets = targetsOf(m.ability);
        expect(targets.length, `${where}: ${m.ability} addresses an ability`).toBeGreaterThan(0);
        expect((m.param !== undefined) !== (m.flag !== undefined), `${where}: exactly one of param / flag`).toBe(true);
        if (m.param !== undefined) {
          const param = m.param;
          expect(m.op !== undefined && STAT_OPS.has(m.op), `${where}: op of ${param}`).toBe(true);
          expect(typeof m.value === 'number' && m.value !== 0, `${where}: value of ${param}`).toBe(true);
          for (const a of targets) {
            // a group selector only needs the param on the abilities where it can matter (crit params are generic)
            if (selector && !paramKnown(a, param)) expect(GENERIC_HIT_PARAMS.has(param) || ABILITY_CORE_FIELDS.has(param), `${where}: ${m.ability} → ${a.id} has no param ${param}`).toBe(true);
            if (!selector) expect(paramKnown(a, param), `${where}: ${a.id} does not read param ${param}`).toBe(true);
            const inDef = param in a.params;
            const base = ABILITY_CORE_FIELDS.has(param) ? coreBase(a, param) : inDef ? (a.params[param] as number) : 0;
            // inc / more on a zero base would silently do nothing (params missing in the def start at 0)
            if (m.op !== 'add' && !selector) expect(base, `${where}: ${m.op} on zero ${a.id}.${param}`).not.toBe(0);
          }
          // status params: chance in (0, 1], durations / stacks positive
          const sp = statusParam(param);
          if (sp && sp.prefix === 'st' && sp.suffix === '') expect((m.value as number) > 0 && (m.value as number) <= 1, `${where}: ${param} is a chance`).toBe(true);
        } else {
          const flag = m.flag as string;
          if (flag.startsWith('dtype:') || flag.startsWith('tag:')) {
            if (flag.startsWith('dtype:')) expect((DAMAGE_TYPES as readonly string[]).includes(flag.slice(6)), `${where}: ${flag}`).toBe(true);
            else expect(flag.slice(4), `${where}: ${flag}`).toMatch(ID_RE);
            genericFlags.add(`${m.ability}|${flag}`);
          } else {
            expect(flag, `${where}: flag name`).toMatch(ID_RE);
            expect(selector, `${where}: script flags address one ability`).toBe(false);
            newFlags.add(`${m.ability}:${flag}`);
          }
        }
      }
    }
    expect([...newFlags].sort()).toEqual(EXPECTED_NEW_ABILITY_FLAGS);
    expect([...genericFlags].sort()).toEqual(EXPECTED_GENERIC_ABILITY_FLAGS);
    expect([...ARKANISTIN_NEW_ABILITY_FLAGS].sort()).toEqual(EXPECTED_NEW_ABILITY_FLAGS);
    expect([...ARKANISTIN_GENERIC_ABILITY_FLAGS].sort()).toEqual(EXPECTED_GENERIC_ABILITY_FLAGS);
    // none of the new flags duplicates a flag the Feuerball script already owns
    const existing = new Set(MODS_TREE.nodes.flatMap((n) => bundlesOf(n).flatMap((b) => b.abilityMods ?? [])).filter((m) => m.flag).map((m) => `${m.ability}:${m.flag}`));
    for (const f of newFlags) expect(existing.has(f), `${f} already exists`).toBe(false);
  });
  it('keeps resolved core values of the abilities sane when every mod of a tree applies', () => {
    // worst case per ability: all `add` mods on cooldown / cost / charges from the authored trees together
    const sums = new Map<string, number>();
    for (const { node } of ownNodes) {
      for (const [bundle, mult] of [[node.perRank, node.maxRank], [node.atRank1, 1], [node.atMax, 1]] as const) {
        for (const m of bundle?.abilityMods ?? []) {
          if (m.ability.includes(':') || m.op !== 'add' || !m.param || m.value === undefined || m.value >= 0) continue;
          if (!['cooldown', 'cost', 'charges', 'duration', 'radius', 'delay'].includes(m.param)) continue;
          const key = `${m.ability}.${m.param}`;
          sums.set(key, (sums.get(key) ?? 0) + m.value * mult);
        }
      }
    }
    for (const [key, sum] of sums) {
      const [id, param] = key.split('.') as [string, string];
      const a = abilityById.get(id) as AbilityDef;
      const base = ABILITY_CORE_FIELDS.has(param) ? coreBase(a, param) : (a.params[param] ?? 0);
      // even with every reduction stacked, at least 35 % of the base value remains (charges: at least 1)
      if (param === 'charges') expect(base + sum, key).toBeGreaterThanOrEqual(1);
      else expect(base + sum, `${key}: ${base} ${sum}`).toBeGreaterThanOrEqual(base * 0.35);
    }
  });
  it('declares exactly the documented bundle flags and effect scripts', () => {
    const flags = new Set<string>();
    for (const { bundle } of ownBundles()) for (const f of bundle.flags ?? []) flags.add(f);
    for (const f of flags) expect(f).toMatch(/^ar_[a-z0-9_]+$/);
    expect([...flags].sort()).toEqual(EXPECTED_BUNDLE_FLAGS);
    expect([...ARKANISTIN_BUNDLE_FLAGS].sort()).toEqual(EXPECTED_BUNDLE_FLAGS);
    const scripts = new Set<string>();
    for (const { fx } of ownEffects()) if (fx.op === 'script') scripts.add(fx.id);
    expect([...scripts].sort()).toEqual(EXPECTED_EFFECT_SCRIPTS);
    expect([...ARKANISTIN_EFFECT_SCRIPTS].sort()).toEqual(EXPECTED_EFFECT_SCRIPTS);
  });
  it('has well-formed triggers with unique ids that respect what each event really carries', () => {
    const ids: string[] = [];
    for (const { where, t } of ownTriggers()) {
      expect(t.id, `${where}: trigger id`).toMatch(ID_RE);
      expect((t.id as string).startsWith(`${where.split('_')[0]}_`), `${where}: trigger id ${t.id} carries the tree prefix`).toBe(true);
      ids.push(t.id as string);
      expect(TRIGGER_EVENTS.has(t.on), `${where}: event ${t.on}`).toBe(true);
      expect(t.effects.length, `${where}: effects`).toBeGreaterThan(0);
      const c = t.cond ?? {};
      for (const k of Object.keys(c)) expect(COND_KEYS.has(k), `${where}: cond ${k}`).toBe(true);
      if (t.on === 'onInterval') expect(t.interval, `${where}: interval`).toBeGreaterThan(0);
      else expect(t.interval).toBeUndefined();
      if (t.chance !== undefined) expect(t.chance > 0 && t.chance < 1, `${where}: chance`).toBe(true);
      if (t.icd !== undefined) expect(t.icd).toBeGreaterThan(0);
      // hp and resource conditions are fractions (resource: share of the current maximum)
      for (const frac of [c.hpBelow, c.hpAbove, c.targetHpBelow, c.targetHpAbove, c.resourceAbove, c.resourceBelow]) {
        if (frac !== undefined) expect(frac > 0 && frac <= 1, `${where}: fraction cond`).toBe(true);
      }
      if (c.abilityId) expect(abilityById.has(c.abilityId), `${where}: cond.abilityId`).toBe(true);
      if (c.abilityTag) expect(abilityTags.has(c.abilityTag), `${where}: cond.abilityTag ${c.abilityTag}`).toBe(true);
      if (c.dtype) expect((DAMAGE_TYPES as readonly string[]).includes(c.dtype)).toBe(true);
      for (const st of [c.targetStatus, c.selfStatus, c.status]) if (st) expect((STATUS_IDS as readonly string[]).includes(st)).toBe(true);
      if (c.everyNth !== undefined) expect(Number.isInteger(c.everyNth) && c.everyNth >= 2).toBe(true);
      // conditions only make sense on events that provide the matching context
      if (c.abilityId !== undefined || c.abilityTag !== undefined) expect(ABILITY_CTX_EVENTS.has(t.on), `${where}: ${t.on} has no ability context`).toBe(true);
      if (c.dtype !== undefined) expect(ABILITY_CTX_EVENTS.has(t.on) && t.on !== 'onCast' && t.on !== 'onUltimate' && t.on !== 'onDash', `${where}: ${t.on} has no damage type`).toBe(true);
      if (c.status !== undefined) expect(t.on, `${where}: cond.status`).toBe('onStatusApplied');
      if (c.synergyId !== undefined) expect(t.on, `${where}: cond.synergyId`).toBe('onSynergy');
      // a killed enemy has lost its statuses before onKill fires
      if (c.targetStatus !== undefined) expect(ENEMY_TARGET_EVENTS.has(t.on), `${where}: targetStatus on ${t.on}`).toBe(true);
      if (c.targetHpBelow !== undefined || c.targetHpAbove !== undefined || c.targetIsElite !== undefined || c.targetIsBoss !== undefined) {
        expect(ENEMY_TARGET_EVENTS.has(t.on) || t.on === 'onKill', `${where}: target cond on ${t.on}`).toBe(true);
      }
      // events that can fire many times per second need a limiter or cheap, idempotent effects
      if (t.on === 'onHit' || t.on === 'onSkillHit' || t.on === 'onCrit' || t.on === 'onStatusApplied') {
        const heavy = t.effects.some((fx) => fx.op === 'damage' || fx.op === 'zone' || fx.op === 'projectile' || fx.op === 'cooldown' || fx.op === 'resource' || fx.op === 'script');
        if (heavy) expect(t.icd !== undefined || c.everyNth !== undefined || t.chance !== undefined, `${where}/${t.id}: unlimited heavy effect`).toBe(true);
      }
    }
    expect(new Set(ids).size, 'trigger ids unique').toBe(ids.length);
    const passiveIds = (CLASS.passive.bundle.triggers ?? []).map((t) => t.id);
    for (const id of ids) expect(passiveIds.includes(id), `${id} collides with the class passive`).toBe(false);
    // perRank never holds triggers / flags / grants (rank scaling is only used for stats and ability mods)
    for (const { node } of ownNodes) {
      expect(node.perRank?.triggers, `${node.id}: perRank triggers`).toBeUndefined();
      expect(node.perRank?.flags, `${node.id}: perRank flags`).toBeUndefined();
      expect(node.perRank?.grantAbilities, `${node.id}: perRank grants`).toBeUndefined();
      expect(node.atMax?.grantAbilities, `${node.id}: atMax grants`).toBeUndefined();
      if (node.maxRank === 1) expect(node.perRank ?? node.atMax, `${node.id}: single-rank nodes use atRank1`).toBeUndefined();
    }
  });
  it('resolves every reference inside effect ops and never aims at a target the event does not have', () => {
    const buffIds = new Map<string, string>();
    for (const { where, on, fx } of ownEffects()) {
      if ('target' in fx && fx.target !== undefined) {
        expect(EFFECT_TARGETS.has(fx.target), `${where}: target ${fx.target}`).toBe(true);
        if (fx.target === 'target') expect(ACTOR_TARGET_EVENTS.has(on), `${where}: 'target' on ${on}`).toBe(true);
        if (fx.target === 'aoeTarget') expect(POSITION_EVENTS.has(on), `${where}: 'aoeTarget' on ${on}`).toBe(true);
      }
      switch (fx.op) {
        case 'damage':
          expect((DAMAGE_TYPES as readonly string[]).includes(fx.dtype), where).toBe(true);
          expect((fx.coeff ?? 0) + (fx.flat ?? 0) + (fx.pctTargetMaxHp ?? 0), `${where}: damage magnitude`).toBeGreaterThan(0);
          if (fx.target === 'aoeTarget' || fx.target === 'aoeSelf') expect(fx.radius, `${where}: aoe radius`).toBeGreaterThan(0);
          expect(fx.tags, `${where}: damage tags`).toBeDefined();
          expect(fx.tags, `${where}: element tag`).toContain(fx.dtype);
          expect(fx.tags, `${where}: trigger damage is spell damage`).toContain('spell');
          if (fx.target === 'aoeTarget' || fx.target === 'aoeSelf') expect(fx.tags).toContain('aoe');
          if (fx.vfx) expect(fx.vfx, where).toMatch(VFX_RE);
          break;
        case 'status':
          expect((STATUS_IDS as readonly string[]).includes(fx.status), `${where}: status ${fx.status}`).toBe(true);
          if (fx.target === 'aoeTarget' || fx.target === 'aoeSelf') expect(fx.radius, `${where}: aoe radius`).toBeGreaterThan(0);
          if (fx.stacks !== undefined) expect(Number.isInteger(fx.stacks) && fx.stacks >= 1 && fx.stacks <= 5, `${where}: stacks`).toBe(true);
          break;
        case 'heal':
          expect((fx.pctMaxHp ?? 0) + (fx.coeff ?? 0) + (fx.flat ?? 0), `${where}: heal magnitude`).toBeGreaterThan(0);
          if (fx.vfx) expect(fx.vfx, where).toMatch(VFX_RE);
          break;
        case 'shield':
          expect((fx.pctMaxHp ?? 0) + (fx.coeff ?? 0) + (fx.flat ?? 0), `${where}: shield magnitude`).toBeGreaterThan(0);
          expect(fx.duration).toBeGreaterThan(0);
          break;
        case 'buff': {
          expect(fx.id, where).toMatch(/^ar[a-z]{1,2}_[a-z0-9_]+$/);
          expect(fx.duration).toBeGreaterThan(0);
          expect(fx.name?.length ?? 0, `${where}: buff name`).toBeGreaterThan(2);
          expect(fx.icon && iconValid(fx.icon), `${where}: buff icon`).toBe(true);
          // one buff id = one source (re-applying the same id from two triggers would overwrite its stats)
          expect(buffIds.has(fx.id), `${where}: buff ${fx.id} also applied by ${buffIds.get(fx.id)}`).toBe(false);
          buffIds.set(fx.id, where);
          // short interval buffs must outlive their interval
          break;
        }
        case 'resource':
          expect(Math.abs(fx.amount ?? 0) + Math.abs(fx.pct ?? 0), `${where}: resource magnitude`).toBeGreaterThan(0);
          if (fx.pct !== undefined) expect(Math.abs(fx.pct)).toBeLessThanOrEqual(1);
          break;
        case 'ultCharge':
        case 'soulEnergy':
          expect(fx.amount).toBeGreaterThan(0);
          break;
        case 'projectile':
          expect(DB.projectiles.has(fx.proj), `${where}: projectile ${fx.proj}`).toBe(true);
          expect(fx.coeff).toBeGreaterThan(0);
          if (fx.aim === 'target') expect(POSITION_EVENTS.has(on), `${where}: aim 'target' on ${on}`).toBe(true);
          break;
        case 'zone':
          expect(DB.zones.has(fx.zone), `${where}: zone ${fx.zone}`).toBe(true);
          if (fx.at === 'target') expect(POSITION_EVENTS.has(on), `${where}: zone at 'target' on ${on}`).toBe(true);
          break;
        case 'summon':
          expect(DB.summons.has(fx.summon), `${where}: summon ${fx.summon}`).toBe(true);
          break;
        case 'cooldown':
          if (fx.ability) {
            const targets = targetsOf(fx.ability);
            expect(targets.length, `${where}: cooldown ability ${fx.ability}`).toBeGreaterThan(0);
          }
          expect((fx.seconds ?? 0) + (fx.pct ?? 0)).toBeGreaterThan(0);
          break;
        case 'knockback':
          expect(fx.force).toBeGreaterThan(0);
          break;
        case 'vfx':
          expect(fx.fx, where).toMatch(VFX_RE);
          break;
        case 'script':
          expect(fx.id).toMatch(/^ar_[a-z0-9_]+$/);
          break;
        default:
          break;
      }
    }
    expect([...buffIds.keys()].sort()).toEqual([...ARKANISTIN_BUFF_IDS].sort());
    // referenced defs of other content areas are exactly the declared ones
    const zones = new Set<string>();
    const projs = new Set<string>();
    for (const { fx } of ownEffects()) {
      if (fx.op === 'zone') zones.add(fx.zone);
      if (fx.op === 'projectile') projs.add(fx.proj);
    }
    expect([...zones].sort()).toEqual([...ARKANISTIN_EXTERNAL_DEFS.zones].sort());
    expect([...projs].sort()).toEqual([...ARKANISTIN_EXTERNAL_DEFS.projectiles].sort());
  });
  it('keeps condition-bound interval buffs alive between two ticks', () => {
    for (const { where, t } of ownTriggers()) {
      if (t.on !== 'onInterval') continue;
      for (const fx of t.effects) if (fx.op === 'buff') expect(fx.duration, `${where}: buff outlives the interval`).toBeGreaterThan(t.interval as number);
    }
  });
});

describe('arkanistin: real build compiler (sim/build)', () => {
  const CAMPAIGN: CampaignView = { flags: [], hubLevels: {}, coopTalents: {}, lore: [], seenEvents: [], ngPlusLevel: 0 };
  const build = (talents: Record<string, number>, level = 60): ReturnType<typeof compileBuild> => {
    const loadout: PlayerLoadout = {
      name: 'Testerin',
      classId: 'arkanistin',
      level,
      soulRank: 1,
      talents,
      skills: [...CLASS.starterSkills] as [string, string, string],
      ultimate: null,
      items: [],
      soulAct: '',
      potion: 'none',
      elixirs: [],
      cosmetics: {},
    };
    return compileBuild(loadout, CAMPAIGN);
  };
  it('makes every ability mod of every node change the resolved ability (no silent no-ops)', () => {
    const base = build({});
    for (const { node } of ownNodes) {
      const b = build({ [node.id]: node.maxRank });
      expect(b.warnings, `${node.id}: compile warnings`).toEqual([]);
      for (const m of bundlesOf(node).flatMap((x) => x.abilityMods ?? [])) {
        const changed = targetsOf(m.ability).some((a) => {
          const before = base.ability(a.id);
          const after = b.ability(a.id);
          if (!before || !after) return false;
          if (m.flag) return after.flags.has(m.flag) && (m.flag.startsWith('dtype:') ? after.dtype === m.flag.slice(6) : m.flag.startsWith('tag:') ? after.tags.includes(m.flag.slice(4)) : true);
          const param = m.param as string;
          const read = (r: typeof after): number | undefined => (ABILITY_CORE_FIELDS.has(param) ? (r as unknown as Record<string, number>)[param] : r.params[param]);
          return read(after) !== read(before);
        });
        expect(changed, `${node.id}: ${m.ability} ${m.param ?? m.flag} changes nothing`).toBe(true);
      }
      // triggers, flags and grants arrive in the compiled build
      const triggers = bundlesOf(node).flatMap((x) => x.triggers ?? []);
      for (const t of triggers) expect(b.triggers.some((ct) => ct.id === t.id && ct.scale === 1), `${node.id}: trigger ${t.id}`).toBe(true);
      for (const f of bundlesOf(node).flatMap((x) => x.flags ?? [])) expect(b.hasFlag(f), `${node.id}: flag ${f}`).toBe(true);
      for (const g of bundlesOf(node).flatMap((x) => x.grantAbilities ?? [])) expect(b.granted.has(g), `${node.id}: grant ${g}`).toBe(true);
    }
  });
  it('compiles the three example builds without warnings and with the resolved values the doc describes', () => {
    const [feuer, frost, arkan] = exampleBuilds().map((x) => build(x.ranks));
    for (const b of [feuer, frost, arkan]) {
      expect(b?.warnings).toEqual([]);
      expect(b?.triggers.length).toBeGreaterThan(12);
    }
    if (!feuer || !frost || !arkan) return;
    // Feuer: Weltenbrand converts every spell, Feuerring, Komet
    for (const id of ['ar_frostnova', 'ar_arkaner_strahl', 'ar_basic_magierstab', 'ar_feuerball']) {
      expect(feuer.ability(id)?.dtype, id).toBe('fire');
      expect(feuer.ability(id)?.tags, id).toContain('fire');
    }
    expect(feuer.ability('ar_flammenwand')?.flags.has('ring')).toBe(true);
    expect(feuer.ability('ar_flammenwand')?.statuses.map((s) => s.status).sort()).toEqual(['burn', 'slow']);
    expect(feuer.ability('ar_meteor')?.params.coeff).toBeCloseTo(4.5);
    expect(feuer.ability('ar_meteor')?.params.radius).toBeCloseTo(5.7);
    expect(feuer.ability('ar_inferno')?.params.count).toBe(11);
    expect(feuer.hasFlag('ar_burn_spread')).toBe(true);
    // Frost: Gletscherspeer, Auge des Sturms
    const lanze = frost.ability('ar_eislanze');
    expect(lanze?.cooldown).toBeCloseTo(6.1);
    expect(lanze?.cost).toBe(25);
    expect(lanze?.statuses.find((s) => s.status === 'freeze')).toMatchObject({ chance: 1, duration: 1.5 });
    expect(frost.ability('ar_dash')?.charges).toBe(1);
    expect(frost.ability('ar_blizzard')?.flags.has('follow')).toBe(true);
    expect(frost.ability('ar_blizzard')?.params.duration).toBe(12);
    expect(frost.ability('ar_frostnova')?.selfStatuses).toMatchObject([{ status: 'fortify', duration: 4, stacks: 2 }]);
    // Arkan: Beschleunigungsfeld, Raumkrümmer, Phasensprung, Arkane Entladung
    const barriere = arkan.ability('ar_magische_barriere');
    expect(barriere?.allyStatuses.map((s) => `${s.status}:${s.duration}:${s.stacks}`).sort()).toEqual(['barrier:6:1', 'haste:5:1']);
    expect(barriere?.params.shieldPct).toBeCloseTo(0.37);
    expect(arkan.ability('ar_dimensionsriss')?.params.duration).toBe(4);
    expect(arkan.ability('ar_dash')?.selfStatuses).toMatchObject([{ status: 'barrier', duration: 2.5 }]);
    expect(arkan.hasFlag('ar_surge')).toBe(true);
    // the granted spec abilities of each build
    for (const [b, spec] of [[feuer, 'ar_feuer'], [frost, 'ar_frost'], [arkan, 'ar_arkan']] as const) {
      for (const a of ABILITIES) if (a.spec === spec) expect(b.granted.has(a.id), `${spec}: ${a.id}`).toBe(true);
    }
  });
  it('resolves the two replaced-default params to the numbers the descriptions promise', () => {
    expect(build({ arfr_lanze_faecher: 1 }).ability('ar_eislanze')?.params.count).toBe(3);
    expect(build({ ara_barriere_prisma: 1 }).ability('ar_magische_barriere')?.allyStatuses).toMatchObject([{ status: 'barrier', stacks: 2 }]);
    expect(build({ arc_frostpanzer: 1 }).ability('ar_frostnova')?.selfStatuses).toMatchObject([{ status: 'fortify', duration: 2, stacks: 1 }]);
    expect(build({ arf_meteor_schauer: 1 }).ability('ar_meteor')?.charges).toBe(2);
  });
});
