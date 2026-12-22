/**
 * Data self-check for the general character tree and the permanent unlock tree
 * (src/data/content/progression/trees.ts). Pure data validation — no simulation involved.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import '../../../src/data/content/progression/story';
import { CHARACTER_TREE, PERMANENT_TREE, PROGRESSION_FLAGS, PROGRESSION_SCRIPTS } from '../../../src/data/content/progression/trees';
import { DB } from '../../../src/data/registry';
import type { EffectOp, ModBundle, StatId, StatMod, TalentNode, TalentTreeDef, TriggerDef, TriggerEvent } from '../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../src/shared/icons';
import { DAMAGE_TYPES, STATUS_IDS, type DamageType } from '../../../src/shared/ids';

const TREES: TalentTreeDef[] = [CHARACTER_TREE, PERMANENT_TREE];
/** Soul-rank points available at soul rank 100. */
const CHARACTER_POINTS = 99;

// ── reference vocabularies (compile-time exhaustive against the data contract) ──
type ElementStat = `res_${DamageType}` | `dmg_${DamageType}`;
const BASE_STATS: Record<Exclude<StatId, ElementStat>, true> = {
  maxHp: true, hpRegen: true, armor: true, resAll: true, power: true, dmgMelee: true, dmgRanged: true, dmgSpell: true,
  dmgAoe: true, dmgDot: true, dmgBasic: true, dmgSkill: true, dmgUltimate: true, dmgVsElite: true, dmgVsBoss: true,
  dmgVsStatus: true, weaponDamage: true, attackSpeed: true, castSpeed: true, critChance: true, critDamage: true,
  moveSpeed: true, cdr: true, resourceMax: true, resourceRegen: true, resourceOnHit: true, dashCharges: true, dashCdr: true,
  lifesteal: true, healPower: true, healTaken: true, shieldPower: true, statusChance: true, statusDuration: true,
  areaSize: true, projSpeed: true, projCount: true, range: true, duration: true, minionDamage: true, minionHp: true,
  minionCount: true, thorns: true, dodge: true, damageTaken: true, ccResist: true, xpGain: true, goldFind: true,
  magicFind: true, soulGain: true, ultCharge: true, potionCharges: true, potionPower: true, reviveSpeed: true, pickupRadius: true,
};
const STAT_IDS = new Set<string>([...Object.keys(BASE_STATS), ...DAMAGE_TYPES.flatMap((t) => [`res_${t}`, `dmg_${t}`])]);

const EVENTS: Record<TriggerEvent, true> = {
  onHit: true, onBasicHit: true, onSkillHit: true, onCrit: true, onKill: true, onEliteKill: true, onDamaged: true, onDodge: true,
  onBlock: true, onShieldBreak: true, onDash: true, onCast: true, onUltimate: true, onHeal: true, onStatusApplied: true,
  onLowHp: true, onRoomStart: true, onRoomClear: true, onRevive: true, onAllyDowned: true, onSynergy: true, onSoulAct: true,
  onInterval: true, onPotion: true, onSummon: true, onMinionDeath: true, onPickup: true,
};
const SLOTS = ['basic', 'skill', 'dash', 'ultimate'];
const CORE_PARAMS = ['cooldown', 'cost', 'windup', 'recover', 'range', 'charges'];
const COSMETIC_KINDS = ['aura', 'trail', 'tint', 'title', 'banner', 'weapon_glow'];

// ── helpers ──────────────────────────────────────────────────────────────────
const bundlesOf = (n: TalentNode): ModBundle[] => [n.perRank, n.atRank1, n.atMax].filter((b): b is ModBundle => !!b);
const triggersOf = (n: TalentNode): TriggerDef[] => bundlesOf(n).flatMap((b) => b.triggers ?? []);
const effectsOf = (n: TalentNode): EffectOp[] => triggersOf(n).flatMap((t) => t.effects);
const statsOf = (n: TalentNode): StatMod[] => [
  ...bundlesOf(n).flatMap((b) => b.stats ?? []),
  ...effectsOf(n).flatMap((e) => (e.op === 'buff' ? e.stats : [])),
];
const flagsOf = (n: TalentNode): string[] => bundlesOf(n).flatMap((b) => b.flags ?? []);
const allNodes = (): { tree: TalentTreeDef; node: TalentNode }[] => TREES.flatMap((tree) => tree.nodes.map((node) => ({ tree, node })));
const costOf = (n: TalentNode): number => n.cost ?? 1;

/** A plain stat node contributes nothing but always-on stat modifiers. */
function isPlainStatNode(n: TalentNode): boolean {
  const bs = bundlesOf(n);
  return bs.length > 0 && bs.every((b) => !b.triggers?.length && !b.abilityMods?.length && !b.flags?.length && !b.grantAbilities?.length);
}

function iconProblem(icon: string): string | null {
  const [glyph, tint, ...rest] = icon.split(':');
  if (rest.length) return `too many ':' in "${icon}"`;
  if (!(ICON_GLYPHS as readonly string[]).includes(glyph)) return `unknown glyph "${glyph}"`;
  if (tint !== undefined && !(tint in ICON_TINTS) && !/^#[0-9a-f]{6}$/i.test(tint)) return `unknown tint "${tint}"`;
  return null;
}

/**
 * Numbers a bundle contributes when applied `mult` times. Mirrors the documented scaling convention:
 * stat values, ability-mod values, counter flags and effect magnitudes scale with the rank; everything else
 * (chance, icd, interval, conditions, durations, radii, counts, script args) is rank-independent.
 */
const SCALED_EFFECT_FIELDS = ['coeff', 'flat', 'pctMaxHp', 'pctTargetMaxHp', 'amount', 'pct', 'seconds'];
function bundleNumbers(b: ModBundle | undefined, mult: number, out: number[]): void {
  if (!b) return;
  for (const s of b.stats ?? []) out.push(Math.abs(s.value) * mult);
  for (const m of b.abilityMods ?? []) if (m.value !== undefined) out.push(Math.abs(m.value) * mult);
  for (const f of b.flags ?? []) {
    for (const m of f.match(/\d+(?:\.\d+)?/g) ?? []) out.push(Number(m) * mult);
    const params = PROGRESSION_FLAGS[f]?.params ?? {};
    for (const k of Object.keys(params)) out.push(params[k], params[k] * mult);
  }
  for (const t of b.triggers ?? []) {
    for (const v of [t.chance, t.icd, t.interval]) if (v !== undefined) out.push(v);
    for (const v of Object.values(t.cond ?? {})) if (typeof v === 'number') out.push(v);
    for (const e of t.effects) {
      for (const [k, v] of Object.entries(e)) {
        if (typeof v === 'number') out.push(SCALED_EFFECT_FIELDS.includes(k) ? Math.abs(v) * mult : Math.abs(v));
      }
      if (e.op === 'buff') for (const s of e.stats) out.push(Math.abs(s.value) * mult);
      if (e.op === 'script') for (const v of Object.values(e.args ?? {})) if (typeof v === 'number') out.push(v);
    }
  }
}
function numbersAtRank(n: TalentNode, rank: number): number[] {
  const out: number[] = [];
  bundleNumbers(n.perRank, rank, out);
  bundleNumbers(n.atRank1, 1, out);
  bundleNumbers(n.atMax, 1, out); // descriptions announce the max-rank bonus on every rank
  return out;
}
/** A displayed value is backed when it equals a data number, either raw or as a percentage. */
const backed = (shown: number, data: number[]): boolean => data.some((d) => Math.abs(d - shown) < 1e-6 || Math.abs(d * 100 - shown) < 1e-6);

/**
 * Minimal set of nodes that must be bought to own `id`, honouring requires / requiresAny / exclusive groups.
 * Returns null when no valid allocation exists.
 */
function findPlan(byId: Map<string, TalentNode>, id: string, chosen: ReadonlySet<string>): Set<string> | null {
  if (chosen.has(id)) return new Set(chosen);
  const n = byId.get(id);
  if (!n) return null;
  if (n.exclusiveGroup) for (const c of chosen) if (byId.get(c)?.exclusiveGroup === n.exclusiveGroup) return null;
  const base = new Set(chosen).add(id);
  const reqs = n.requires ?? [];
  if (reqs.length === 0) return base;
  if (n.requiresAny) {
    let best: Set<string> | null = null;
    for (const r of reqs) {
      const p = findPlan(byId, r, base);
      if (p && (!best || p.size < best.size)) best = p;
    }
    return best;
  }
  let cur: Set<string> | null = base;
  for (const r of reqs) {
    cur = findPlan(byId, r, cur);
    if (!cur) return null;
  }
  return cur;
}

/** Most points that can be spent in a tree without `skip` (one member per exclusive group). */
function maxSpendable(tree: TalentTreeDef, skip?: TalentNode): number {
  let sum = 0;
  const groups = new Map<string, number>();
  for (const n of tree.nodes) {
    if (n === skip) continue;
    const c = n.maxRank * costOf(n);
    if (n.exclusiveGroup) {
      if (skip?.exclusiveGroup === n.exclusiveGroup) continue;
      groups.set(n.exclusiveGroup, Math.max(groups.get(n.exclusiveGroup) ?? 0, c));
    } else sum += c;
  }
  for (const c of groups.values()) sum += c;
  return sum;
}

// ─────────────────────────────────────────────────────────────────────────────

describe('progression trees: registration and shape', () => {
  it('registers both trees with the expected ids, kinds and pools', () => {
    expect(DB.talentTrees.get('character')).toBe(CHARACTER_TREE);
    expect(DB.talentTrees.get('permanent')).toBe(PERMANENT_TREE);
    expect(CHARACTER_TREE).toMatchObject({ kind: 'character', pool: 'character' });
    expect(PERMANENT_TREE).toMatchObject({ kind: 'permanent', pool: 'permanent' });
    for (const t of TREES) {
      expect(t.classId, t.id).toBeUndefined();
      expect(t.name.length, t.id).toBeGreaterThan(2);
      expect(t.desc.length, t.id).toBeGreaterThan(10);
    }
  });

  it('is imported by the progression content index', () => {
    const src = readFileSync(new URL('../../../src/data/content/progression/index.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/^import '\.\/trees';$/m);
  });

  it('has the requested node counts', () => {
    expect(CHARACTER_TREE.nodes.length).toBeGreaterThanOrEqual(45);
    expect(CHARACTER_TREE.nodes.length).toBeLessThanOrEqual(55);
    expect(PERMANENT_TREE.nodes.length).toBeGreaterThanOrEqual(24);
    expect(PERMANENT_TREE.nodes.length).toBeLessThanOrEqual(30);
  });

  it('uses unique, prefixed ASCII ids and unique names', () => {
    const ids = new Set<string>();
    const prefix: Record<string, string> = { character: 'chr_', permanent: 'prm_' };
    for (const { tree, node } of allNodes()) {
      expect(node.id, node.id).toMatch(/^[a-z][a-z0-9_]*$/);
      expect(node.id.startsWith(prefix[tree.id]), `${node.id} prefix`).toBe(true);
      expect(ids.has(node.id), `duplicate id ${node.id}`).toBe(false);
      ids.add(node.id);
    }
    for (const tree of TREES) {
      const names = tree.nodes.map((n) => n.name);
      expect(new Set(names).size, `${tree.id} names`).toBe(names.length);
    }
  });

  it('has valid ranks, kinds of bundles and at least one effect per node', () => {
    for (const { node } of allNodes()) {
      expect(Number.isInteger(node.maxRank) && node.maxRank >= 1, `${node.id} maxRank`).toBe(true);
      expect(bundlesOf(node).length, `${node.id} has no bundle`).toBeGreaterThan(0);
      if (node.maxRank === 1) expect(node.atMax, `${node.id}: atMax on a 1-rank node`).toBeUndefined();
      expect(bundlesOf(node).some((b) => b.grantAbilities?.length), `${node.id} grants abilities`).toBe(false);
    }
  });
});

describe('progression trees: layout', () => {
  it('places nodes on a tidy grid without collisions', () => {
    for (const tree of TREES) {
      const seen = new Set<string>();
      for (const n of tree.nodes) {
        expect(Number.isInteger(n.pos.x) && n.pos.x >= 0 && n.pos.x <= 8, `${n.id} x`).toBe(true);
        expect(Number.isInteger(n.pos.y) && n.pos.y >= 0 && n.pos.y <= 10, `${n.id} y`).toBe(true);
        const key = `${n.pos.x},${n.pos.y}`;
        expect(seen.has(key), `${tree.id}: collision at ${key} (${n.id})`).toBe(false);
        seen.add(key);
      }
    }
  });

  it('resolves prerequisites inside the tree and lets them flow downward (acyclic)', () => {
    for (const tree of TREES) {
      const byId = new Map(tree.nodes.map((n) => [n.id, n]));
      const roots = tree.nodes.filter((n) => !n.requires?.length);
      expect(roots.length, `${tree.id} roots`).toBe(1);
      expect(roots[0].pos).toEqual({ x: 4, y: 0 });
      for (const n of tree.nodes) {
        if (n.requiresAny) expect(n.requires?.length ?? 0, `${n.id} requiresAny`).toBeGreaterThan(1);
        expect(new Set(n.requires).size, `${n.id} duplicate requires`).toBe(n.requires?.length ?? 0);
        for (const r of n.requires ?? []) {
          const req = byId.get(r);
          expect(req, `${n.id} requires unknown node ${r}`).toBeDefined();
          // a strictly smaller tier for every edge also proves the graph is acyclic
          expect(req!.pos.y, `${n.id} -> ${r} must point upward`).toBeLessThan(n.pos.y);
          expect(Math.abs(req!.pos.x - n.pos.x), `${n.id} -> ${r} spans too many columns`).toBeLessThanOrEqual(3);
        }
      }
    }
  });

  it('puts exclusive branches side by side', () => {
    for (const tree of TREES) {
      const groups = new Map<string, TalentNode[]>();
      for (const n of tree.nodes) if (n.exclusiveGroup) groups.set(n.exclusiveGroup, [...(groups.get(n.exclusiveGroup) ?? []), n]);
      for (const [g, members] of groups) {
        expect(members.length, `${g} size`).toBeGreaterThanOrEqual(2);
        expect(new Set(members.map((m) => m.pos.y)).size, `${g} same tier`).toBe(1);
        const xs = members.map((m) => m.pos.x).sort((a, b) => a - b);
        for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1], `${g} adjacent`).toBe(1);
        for (const m of members) {
          expect(m.kind, `${m.id} kind`).toBe('branch');
          expect(m.maxRank, `${m.id} maxRank`).toBe(1);
          expect([...(m.requires ?? [])].sort(), `${m.id} shares prerequisites with its group`).toEqual([...(members[0].requires ?? [])].sort());
        }
      }
      for (const n of tree.nodes) if (n.kind === 'branch') expect(n.exclusiveGroup, `${n.id} branch without group`).toBeDefined();
      if (tree === CHARACTER_TREE) expect(groups.size).toBeGreaterThanOrEqual(4);
    }
  });

  it('builds the character tree from four wings around a centre, each ending in a keystone', () => {
    const wings: Record<string, [number, number]> = { koerper: [0, 1], geist: [2, 3], jagd: [5, 6], seele: [7, 8] };
    const byId = new Map(CHARACTER_TREE.nodes.map((n) => [n.id, n]));
    const wingOf = (n: TalentNode): string => Object.keys(wings).find((w) => n.pos.x >= wings[w][0] && n.pos.x <= wings[w][1]) ?? 'centre';
    const centre = CHARACTER_TREE.nodes.filter((n) => n.pos.x === 4);
    expect(centre.length).toBeGreaterThanOrEqual(4);
    let crossLinks = 0;
    for (const n of CHARACTER_TREE.nodes) {
      const foreign = (n.requires ?? []).filter((r) => wingOf(byId.get(r)!) !== wingOf(n) && byId.get(r)!.pos.y > 0);
      if (wingOf(n) !== 'centre' && foreign.length) {
        crossLinks++;
        expect(n.requiresAny, `${n.id}: a cross-link must stay optional`).toBe(true);
      }
    }
    expect(crossLinks).toBeGreaterThanOrEqual(4);
    for (const w of Object.keys(wings)) {
      const nodes = CHARACTER_TREE.nodes.filter((n) => wingOf(n) === w);
      expect(nodes.length, `${w} size`).toBeGreaterThanOrEqual(10);
      const keystones = nodes.filter((n) => n.kind === 'keystone');
      expect(keystones.length, `${w} keystone`).toBe(1);
      expect(keystones[0].pos.y, `${w} keystone is the wing's last node`).toBe(Math.max(...nodes.map((n) => n.pos.y)));
      // a keystone changes how the build plays and carries a drawback
      const k = keystones[0];
      expect(isPlainStatNode(k), `${k.id} plain`).toBe(false);
      const drawback =
        statsOf(k).some((s) => (s.stat === 'damageTaken' ? s.value > 0 : s.value < 0)) ||
        bundlesOf(k).some((b) => (b.abilityMods ?? []).some((m) => (m.param === 'cooldown' || m.param === 'cost') && (m.value ?? 0) > 0));
      expect(drawback, `${k.id} drawback`).toBe(true);
    }
    // the capstone joins the wings again
    const capstone = centre.reduce((a, b) => (a.pos.y > b.pos.y ? a : b));
    expect(capstone.requiresAny).toBe(true);
    expect(new Set((capstone.requires ?? []).map((r) => wingOf(byId.get(r)!))).size).toBe(4);
  });
});

describe('progression trees: reachability and costs', () => {
  it('can reach every node with a valid allocation', () => {
    for (const tree of TREES) {
      const byId = new Map(tree.nodes.map((n) => [n.id, n]));
      for (const n of tree.nodes) {
        const plan = findPlan(byId, n.id, new Set());
        expect(plan, `${n.id} unreachable`).not.toBeNull();
        if (tree !== CHARACTER_TREE) continue;
        const planCost = [...plan!].reduce((s, id) => s + costOf(byId.get(id)!), 0);
        const gate = n.requiredPoints ?? 0;
        expect(Math.max(planCost, gate + costOf(n)), `${n.id} needs too many points`).toBeLessThanOrEqual(CHARACTER_POINTS);
        expect(gate, `${n.id} requiredPoints cannot be reached`).toBeLessThanOrEqual(maxSpendable(tree, n));
      }
    }
  });

  it('never lowers the point gate along a prerequisite chain', () => {
    const byId = new Map(CHARACTER_TREE.nodes.map((n) => [n.id, n]));
    for (const n of CHARACTER_TREE.nodes) {
      const reqs = (n.requires ?? []).map((r) => byId.get(r)!.requiredPoints ?? 0);
      const inherited = reqs.length ? (n.requiresAny ? Math.min(...reqs) : Math.max(...reqs)) : 0;
      expect(n.requiredPoints ?? 0, `${n.id} gate`).toBeGreaterThanOrEqual(inherited);
    }
  });

  it('offers more than a full account can buy, so the character tree forces choices', () => {
    const total = maxSpendable(CHARACTER_TREE);
    expect(total).toBeGreaterThan(CHARACTER_POINTS * 1.2);
    expect(total).toBeLessThan(CHARACTER_POINTS * 1.8);
    for (const n of CHARACTER_TREE.nodes) expect(costOf(n), `${n.id} cost`).toBe(n.kind === 'keystone' ? 3 : 1);
  });

  it('prices permanent unlocks in shards that rise along every chain', () => {
    const byId = new Map(PERMANENT_TREE.nodes.map((n) => [n.id, n]));
    for (const n of PERMANENT_TREE.nodes) {
      expect(n.cost, `${n.id} cost`).toBeDefined();
      expect(Number.isInteger(n.cost) && n.cost! >= 10, `${n.id} cost`).toBe(true);
      expect(n.requiredPoints, `${n.id}: shard trees are gated by prerequisites only`).toBeUndefined();
      expect(n.exclusiveGroup, `${n.id}: permanent unlocks are never exclusive`).toBeUndefined();
      for (const r of n.requires ?? []) expect(n.cost!, `${n.id} cheaper than ${r}`).toBeGreaterThanOrEqual(byId.get(r)!.cost!);
    }
  });
});

describe('progression trees: content references', () => {
  it('uses valid icons', () => {
    for (const { node } of allNodes()) {
      expect(iconProblem(node.icon), `${node.id}: ${node.icon}`).toBeNull();
      for (const e of effectsOf(node)) if (e.op === 'buff' && e.icon) expect(iconProblem(e.icon), `${node.id} buff ${e.id}`).toBeNull();
    }
  });

  it('uses valid stat ids and operators that fit the stat', () => {
    for (const { node } of allNodes()) {
      for (const s of statsOf(node)) {
        expect(STAT_IDS.has(s.stat), `${node.id}: unknown stat ${s.stat}`).toBe(true);
        expect(['add', 'inc', 'more'], `${node.id} op`).toContain(s.op);
        expect(Number.isFinite(s.value) && s.value !== 0, `${node.id} ${s.stat} value`).toBe(true);
        // percentages of class-dependent base values must not be flat adds, damage reduction must be multiplicative
        if (s.stat === 'maxHp' || s.stat === 'resourceMax' || s.stat === 'resourceRegen') expect(s.op, `${node.id} ${s.stat}`).not.toBe('add');
        if (s.stat === 'damageTaken') expect(s.op, `${node.id} damageTaken`).toBe('more');
      }
    }
  });

  it('only uses generic ability selectors (works for all six classes)', () => {
    for (const { node } of allNodes()) {
      expect(node.previewAbility, `${node.id} previewAbility`).toBeUndefined();
      for (const b of bundlesOf(node)) {
        for (const m of b.abilityMods ?? []) {
          const [kind, value] = m.ability.split(':');
          expect(['slot', 'tag'], `${node.id}: class-specific ability "${m.ability}"`).toContain(kind);
          if (kind === 'slot') expect(SLOTS, `${node.id} ${m.ability}`).toContain(value);
          expect(m.param ?? m.flag, `${node.id} empty ability mod`).toBeDefined();
          if (m.param) {
            const statusParam = /^st_([a-z]+)(_dur|_stacks)?$/.exec(m.param);
            if (statusParam) expect(STATUS_IDS, `${node.id} ${m.param}`).toContain(statusParam[1]);
            else expect(CORE_PARAMS, `${node.id}: "${m.param}" is not a param every ability has`).toContain(m.param);
            expect(m.value, `${node.id} ${m.param} value`).toBeDefined();
          }
        }
      }
      for (const t of triggersOf(node)) {
        expect(t.cond?.abilityId, `${node.id} abilityId condition`).toBeUndefined();
        expect(t.cond?.synergyId, `${node.id} synergyId condition`).toBeUndefined();
      }
    }
  });

  it('defines well-formed triggers with real effects', () => {
    const triggerIds = new Set<string>();
    const buffIds = new Map<string, string>();
    for (const { node } of allNodes()) {
      for (const t of triggersOf(node)) {
        expect(t.on in EVENTS, `${node.id}: unknown event ${t.on}`).toBe(true);
        expect(t.id, `${node.id}: trigger without id`).toMatch(/^(chr|prm)_t_[a-z0-9_]+$/);
        expect(triggerIds.has(t.id!), `duplicate trigger id ${t.id}`).toBe(false);
        triggerIds.add(t.id!);
        expect(t.effects.length, `${t.id} effects`).toBeGreaterThan(0);
        expect(t.on === 'onInterval', `${t.id} interval`).toBe(t.interval !== undefined);
        if (t.interval !== undefined) expect(t.interval).toBeGreaterThanOrEqual(0.5);
        if (t.chance !== undefined) expect(t.chance > 0 && t.chance <= 1, `${t.id} chance`).toBe(true);
        if (t.icd !== undefined) expect(t.icd, `${t.id} icd`).toBeGreaterThan(0);
        for (const e of t.effects) {
          expect(['projectile', 'zone', 'summon', 'vfx'], `${t.id}: ${e.op} would need content outside the trees`).not.toContain(e.op);
          if (e.op === 'status') expect(STATUS_IDS, `${t.id} status`).toContain(e.status);
          if (e.op === 'damage') {
            expect(DAMAGE_TYPES, `${t.id} dtype`).toContain(e.dtype);
            // trigger damage must never re-trigger itself
            expect(e.tags, `${t.id} damage needs the 'proc' tag`).toContain('proc');
            expect(e.canCrit, `${t.id} proc damage must not crit`).toBe(false);
            expect(t.icd, `${t.id} proc damage needs an icd`).toBeDefined();
          }
          if (e.op === 'cooldown') expect(e.ability, `${t.id}: class-specific cooldown target`).toBeUndefined();
          if (e.op === 'script') expect(e.id in PROGRESSION_SCRIPTS, `${t.id}: undeclared script ${e.id}`).toBe(true);
          if (e.op === 'buff') {
            expect(e.id, `${t.id} buff id`).toMatch(/^(chr|prm)_[a-z0-9_]+$/);
            expect(buffIds.get(e.id) ?? node.id, `buff ${e.id} reused`).toBe(node.id);
            buffIds.set(e.id, node.id);
            expect(e.duration, `${e.id} duration`).toBeGreaterThan(0);
            expect(e.stats.length, `${e.id} stats`).toBeGreaterThan(0);
            expect(e.name, `${e.id} name`).toBeDefined();
          }
        }
        // a status the trigger itself applies must not be able to feed the trigger without an icd
        if (t.on === 'onStatusApplied' && t.effects.some((e) => e.op === 'status')) expect(t.icd, `${t.id} loop guard`).toBeDefined();
      }
    }
  });

  it('declares every flag and script it uses (and nothing else)', () => {
    const usedFlags = new Set(allNodes().flatMap(({ node }) => flagsOf(node)));
    const usedScripts = new Set(allNodes().flatMap(({ node }) => effectsOf(node).flatMap((e) => (e.op === 'script' ? [e] : []))));
    expect([...usedFlags].sort()).toEqual(Object.keys(PROGRESSION_FLAGS).sort());
    expect([...new Set([...usedScripts].map((e) => e.id))].sort()).toEqual(Object.keys(PROGRESSION_SCRIPTS).sort());
    for (const e of usedScripts) expect(Object.keys(e.args ?? {}).sort(), `${e.id} args`).toEqual([...PROGRESSION_SCRIPTS[e.id].args].sort());
    for (const f of usedFlags) {
      expect(f, f).toMatch(/^[a-z][a-z0-9_]*(_\+\d+)?$/);
      const counter = /_\+(\d+)$/.exec(f);
      // counter flags name their step; the step must be one of the declared params (raw or as a percentage)
      if (counter) expect(backed(Number(counter[1]), Object.values(PROGRESSION_FLAGS[f].params ?? {})), `${f} step vs params`).toBe(true);
      const cosmetic = /^cosmetic_(.+)$/.exec(f);
      if (cosmetic) expect(COSMETIC_KINDS.some((k) => cosmetic[1].startsWith(`${k}_`)), `${f} cosmetic kind`).toBe(true);
      if (cosmetic) expect(DB.cosmetics.find(`cos_${cosmetic[1]}`)?.kind, `${f} unlocks a cosmetic`).toBe(COSMETIC_KINDS.find((k) => cosmetic[1].startsWith(`${k}_`)));
    }
  });

  it('documents every flag, script and buff id in docs/classes/character-trees.md', () => {
    const doc = readFileSync(new URL('../../../docs/classes/character-trees.md', import.meta.url), 'utf8');
    const ids = [
      ...Object.keys(PROGRESSION_FLAGS),
      ...Object.keys(PROGRESSION_SCRIPTS),
      ...allNodes().flatMap(({ node }) => effectsOf(node).flatMap((e) => (e.op === 'buff' ? [e.id] : []))),
    ];
    for (const id of ids) expect(doc.includes(`\`${id}\``), `docs miss \`${id}\``).toBe(true);
    for (const args of Object.values(PROGRESSION_SCRIPTS)) for (const a of args.args) expect(doc.includes(`\`${a}\``), `docs miss arg \`${a}\``).toBe(true);
    expect(doc).toContain(`${CHARACTER_TREE.nodes.length} Knoten`);
    expect(doc).toContain(`${PERMANENT_TREE.nodes.length} Knoten`);
  });
});

describe('progression trees: descriptions', () => {
  it('backs every placeholder value with the actual numbers of the node', () => {
    for (const { node } of allNodes()) {
      const placeholders = new Set([...node.desc.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
      const keys = Object.keys(node.descValues ?? {});
      expect([...placeholders].sort(), `${node.id} placeholders vs descValues`).toEqual([...keys].sort());
      for (const k of keys) {
        expect(['v', 'v2'], `${node.id} placeholder {${k}}`).toContain(k);
        const values = node.descValues![k];
        expect(values.length, `${node.id} {${k}} needs one value per rank`).toBe(node.maxRank);
        for (let rank = 1; rank <= node.maxRank; rank++) {
          expect(backed(values[rank - 1], numbersAtRank(node, rank)), `${node.id} {${k}} rank ${rank}: ${values[rank - 1]} is not in the data`).toBe(true);
        }
      }
      // multi-rank nodes must show progress: at least one value grows with the rank
      if (node.maxRank > 1) expect(keys.some((k) => node.descValues![k][node.maxRank - 1] > node.descValues![k][0]), `${node.id} shows no rank progress`).toBe(true);
    }
  });

  it('backs every literal number in a description with rank-independent data', () => {
    for (const { node } of allNodes()) {
      const text = node.desc.replace(/\{\w+\}/g, '').replace(/Rang \d+/g, '');
      for (const m of text.matchAll(/\d+(?:,\d+)?/g)) {
        const shown = Number(m[0].replace(',', '.'));
        for (const rank of [1, node.maxRank]) {
          expect(backed(shown, numbersAtRank(node, rank)), `${node.id}: literal ${m[0]} is not in the data (rank ${rank})`).toBe(true);
        }
      }
      const maxRankHint = /Auf Rang (\d+)/.exec(node.desc);
      expect(!!maxRankHint, `${node.id}: atMax bonus must be announced as "Auf Rang N"`).toBe(!!node.atMax);
      if (maxRankHint) expect(Number(maxRankHint[1]), `${node.id} max rank hint`).toBe(node.maxRank);
    }
  });

  it('writes player-facing text in German with real umlauts', () => {
    for (const { node } of allNodes()) {
      expect(node.name.length, `${node.id} name`).toBeGreaterThan(2);
      expect(node.desc.length, `${node.id} desc`).toBeGreaterThan(10);
      expect(node.desc.endsWith('.'), `${node.id} desc ends with a full stop`).toBe(true);
      expect(`${node.name} ${node.desc}`, `${node.id} leaks an id-like token`).not.toMatch(/[a-z]_[a-z]/);
      expect(`${node.name} ${node.desc}`, `${node.id} decimal point instead of comma`).not.toMatch(/\d\.\d/);
    }
  });
});

describe('progression trees: balance guard rails', () => {
  it('keeps plain stat nodes at or below 35 % per tree', () => {
    for (const tree of TREES) {
      const plain = tree.nodes.filter(isPlainStatNode).length;
      expect(plain / tree.nodes.length, `${tree.id}: ${plain}/${tree.nodes.length} plain`).toBeLessThanOrEqual(0.35);
    }
  });

  it('keeps always-on stat gains per rank in the 1–4 % band', () => {
    const pctStats: StatId[] = ['maxHp', 'power', 'critChance', 'cdr', 'moveSpeed', 'attackSpeed', 'castSpeed', 'dodge', 'lifesteal', 'dmgSkill', 'dmgVsElite', 'dmgVsStatus', 'resAll', 'soulGain', 'xpGain'];
    for (const { node } of allNodes()) {
      if (node.kind === 'keystone') continue;
      for (const b of bundlesOf(node)) {
        for (const s of b.stats ?? []) {
          if (!pctStats.includes(s.stat)) continue;
          expect(Math.abs(s.value), `${node.id} ${s.stat}`).toBeLessThanOrEqual(0.04);
          expect(Math.abs(s.value), `${node.id} ${s.stat}`).toBeGreaterThanOrEqual(0.01);
        }
      }
    }
  });

  it('keeps trigger magnitudes sane at max rank', () => {
    for (const { node } of allNodes()) {
      // rank multiplier minus a float epsilon, so 3 × 0.2 counts as 0.6
      const mult = (b: ModBundle | undefined): number => (b === node.perRank ? node.maxRank : 1) * (1 - 1e-9);
      for (const b of bundlesOf(node)) {
        for (const t of b.triggers ?? []) {
          for (const e of t.effects) {
            if (e.op === 'damage') expect((e.coeff ?? 0) * mult(b), `${t.id} coeff`).toBeLessThanOrEqual(0.6);
            if (e.op === 'heal' || e.op === 'shield') expect((e.pctMaxHp ?? 0) * mult(b), `${t.id} pctMaxHp`).toBeLessThanOrEqual(0.2);
            if (e.op === 'soulEnergy') expect(e.amount * mult(b), `${t.id} soul energy`).toBeLessThanOrEqual(15);
            if (e.op === 'ultCharge') expect(e.amount * mult(b), `${t.id} ult charge`).toBeLessThanOrEqual(12);
            if (e.op === 'cooldown') expect((e.pct ?? 0) * mult(b), `${t.id} cooldown pct`).toBeLessThanOrEqual(0.5);
            if (e.op === 'buff') for (const s of e.stats) expect(Math.abs(s.value) * mult(b), `${e.id} ${s.stat}`).toBeLessThanOrEqual(0.2);
          }
        }
      }
    }
  });

  it('gives every wing and pillar real mechanics, not only numbers', () => {
    const kinds = new Set(CHARACTER_TREE.nodes.map((n) => n.kind));
    for (const k of ['passive', 'mechanic', 'mod', 'branch', 'coop', 'mastery', 'keystone']) expect(kinds, `character tree lacks ${k}`).toContain(k);
    const triggerNodes = CHARACTER_TREE.nodes.filter((n) => triggersOf(n).length > 0).length;
    expect(triggerNodes / CHARACTER_TREE.nodes.length).toBeGreaterThanOrEqual(0.45);
    const permFlags = new Set(PERMANENT_TREE.nodes.flatMap(flagsOf));
    expect(permFlags.size).toBeGreaterThanOrEqual(12);
  });
});
