/**
 * Self-check of the shared co-op talent tree (src/data/content/progression/coop_tree.ts) and its engine contract
 * (flags, effect scripts, soul-act unlock nodes, docs/classes/coop-tree.md).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { COOP_EFFECT_SCRIPTS, COOP_ENGINE_FLAGS, COOP_SOUL_ACT_UNLOCKS, COOP_TREE } from '../../../src/data/content/progression/coop_tree';
import { DB } from '../../../src/data/registry';
import type { EffectOp, ModBundle, StatId, TalentNode, TriggerDef, TriggerEvent } from '../../../src/data/types';
import { ICON_GLYPHS, ICON_TINTS } from '../../../src/shared/icons';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../src/shared/ids';

/** Pact points available at the maximum pact level. */
const BUDGET = 49;
const DOC = readFileSync(fileURLToPath(new URL('../../../docs/classes/coop-tree.md', import.meta.url)), 'utf8');

const nodes = COOP_TREE.nodes;
const byId = new Map(nodes.map((n) => [n.id, n]));
const get = (id: string): TalentNode => {
  const n = byId.get(id);
  if (!n) throw new Error(`unknown node ${id}`);
  return n;
};
const costOf = (n: TalentNode): number => n.cost ?? 1;

const STAT_IDS = new Set<string>([
  ...([
    'maxHp', 'hpRegen', 'armor', 'resAll', 'power', 'dmgMelee', 'dmgRanged', 'dmgSpell', 'dmgAoe', 'dmgDot', 'dmgBasic', 'dmgSkill',
    'dmgUltimate', 'dmgVsElite', 'dmgVsBoss', 'dmgVsStatus', 'weaponDamage', 'attackSpeed', 'castSpeed', 'critChance', 'critDamage',
    'moveSpeed', 'cdr', 'resourceMax', 'resourceRegen', 'resourceOnHit', 'dashCharges', 'dashCdr', 'lifesteal', 'healPower', 'healTaken',
    'shieldPower', 'statusChance', 'statusDuration', 'areaSize', 'projSpeed', 'projCount', 'range', 'duration', 'minionDamage', 'minionHp',
    'minionCount', 'thorns', 'dodge', 'damageTaken', 'ccResist', 'xpGain', 'goldFind', 'magicFind', 'soulGain', 'ultCharge', 'potionCharges',
    'potionPower', 'reviveSpeed', 'pickupRadius',
  ] satisfies StatId[]),
  ...DAMAGE_TYPES.map((t) => `res_${t}`),
  ...DAMAGE_TYPES.map((t) => `dmg_${t}`),
]);

// ── bundle walkers ───────────────────────────────────────────────────────────
type BundleKey = 'perRank' | 'atRank1' | 'atMax';
const BUNDLE_KEYS: readonly BundleKey[] = ['perRank', 'atRank1', 'atMax'];
const bundlesOf = (n: TalentNode): ModBundle[] => BUNDLE_KEYS.map((k) => n[k]).filter((b): b is ModBundle => !!b);
const triggersOf = (n: TalentNode): TriggerDef[] => bundlesOf(n).flatMap((b) => b.triggers ?? []);
const effectsOf = (n: TalentNode): EffectOp[] => triggersOf(n).flatMap((t) => t.effects);
const flagsOf = (n: TalentNode): string[] => bundlesOf(n).flatMap((b) => b.flags ?? []);
const allTriggers = nodes.flatMap(triggersOf);
const allEffects = nodes.flatMap(effectsOf);
const allFlags = nodes.flatMap(flagsOf);

/** Effect fields the effect executor multiplies by the trigger scale (= rank for perRank bundles). */
const SCALED: Record<string, readonly string[]> = {
  damage: ['coeff', 'flat', 'pctTargetMaxHp'],
  heal: ['pctMaxHp', 'coeff', 'flat'],
  shield: ['pctMaxHp', 'coeff', 'flat'],
  resource: ['amount', 'pct'],
  soulEnergy: ['amount'],
  ultCharge: ['amount'],
  cooldown: ['seconds', 'pct'],
  projectile: ['coeff'],
};

function effectNumbers(op: EffectOp, scale: number, out: number[]): void {
  const scaled = SCALED[op.op] ?? [];
  for (const [k, v] of Object.entries(op)) {
    if (typeof v === 'number') out.push(scaled.includes(k) ? v * scale : v);
  }
  if (op.op === 'buff') for (const s of op.stats) out.push(s.value * scale);
  if (op.op === 'script') for (const v of Object.values(op.args ?? {})) if (typeof v === 'number') out.push(v);
}

function bundleNumbers(b: ModBundle | undefined, scale: number, out: number[]): void {
  if (!b) return;
  for (const s of b.stats ?? []) out.push(s.value * scale);
  for (const t of b.triggers ?? []) {
    for (const v of [t.interval, t.icd, t.chance]) if (v !== undefined) out.push(v);
    for (const v of Object.values(t.cond ?? {})) if (typeof v === 'number') out.push(v);
    for (const e of t.effects) effectNumbers(e, scale, out);
  }
  const flags = b.flags ?? [];
  for (const f of new Set(flags)) {
    const count = flags.filter((x) => x === f).length * scale;
    for (const v of Object.values(COOP_ENGINE_FLAGS[f]?.params ?? {})) out.push(v, v * count);
  }
}

/** Every number a node really produces at `rank` (fractions also as percentages). */
function numbersAt(n: TalentNode, rank: number): number[] {
  const raw: number[] = [];
  bundleNumbers(n.perRank, rank, raw);
  bundleNumbers(n.atRank1, 1, raw);
  if (rank >= n.maxRank) bundleNumbers(n.atMax, 1, raw);
  return raw.flatMap((v) => [Math.abs(v), Math.abs(v) * 100]);
}
const has = (pool: number[], v: number): boolean => pool.some((c) => Math.abs(c - v) < 1e-6);

// ── purchase rules (mirror of the talent rules in GAME_DESIGN §2) ────────────
class Pact {
  ranks = new Map<string, number>();
  spent = 0;
  rank(id: string): number {
    return this.ranks.get(id) ?? 0;
  }
  why(n: TalentNode): string | null {
    if (this.rank(n.id) >= n.maxRank) return 'maxed';
    if (this.spent < (n.requiredPoints ?? 0)) return `needs ${n.requiredPoints} points spent (has ${this.spent})`;
    const req = n.requires ?? [];
    if (req.length > 0) {
      const ok = n.requiresAny ? req.some((r) => this.rank(r) > 0) : req.every((r) => this.rank(r) > 0);
      if (!ok) return `missing prerequisite (${req.join(n.requiresAny ? ' | ' : ' & ')})`;
    }
    if (n.exclusiveGroup && nodes.some((o) => o !== n && o.exclusiveGroup === n.exclusiveGroup && this.rank(o.id) > 0)) return `exclusive group ${n.exclusiveGroup} already taken`;
    if (this.spent + costOf(n) > BUDGET) return 'over budget';
    return null;
  }
  buy(n: TalentNode): void {
    const why = this.why(n);
    if (why) throw new Error(`cannot buy ${n.id}: ${why}`);
    this.ranks.set(n.id, this.rank(n.id) + 1);
    this.spent += costOf(n);
  }
}

/** Cheapest prerequisite chain of a node (itself included), topologically ordered. */
function chain(id: string, seen: string[] = []): string[] {
  if (seen.includes(id)) return seen;
  const n = get(id);
  const req = n.requires ?? [];
  const cost = (ids: string[]): number => ids.reduce((s, x) => s + costOf(get(x)), 0);
  if (n.requiresAny && req.length > 0) {
    let best: string[] | null = null;
    for (const r of req) {
      const c = chain(r, [...seen]);
      if (!best || cost(c) < cost(best)) best = c;
    }
    seen = best ?? seen;
  } else {
    for (const r of req) seen = chain(r, seen);
  }
  return [...seen, id];
}

/** Buy one rank of `id` the cheapest legal way: prerequisites first, then filler talents up to `requiredPoints`. */
function acquire(pact: Pact, id: string): void {
  if (pact.rank(id) > 0) return;
  const n = get(id);
  const req = n.requires ?? [];
  if (n.requiresAny) {
    if (req.length > 0 && !req.some((r) => pact.rank(r) > 0)) {
      const cheapest = req.map((r) => chain(r)).sort((a, b) => a.length - b.length)[0];
      acquire(pact, cheapest[cheapest.length - 1]);
    }
  } else {
    for (const r of req) acquire(pact, r);
  }
  let guard = 0;
  while (pact.spent < (n.requiredPoints ?? 0)) {
    const filler = nodes.filter((o) => o !== n && pact.why(o) === null).sort((a, b) => costOf(a) - costOf(b) || a.pos.y - b.pos.y)[0];
    if (!filler || guard++ > 200) throw new Error(`no filler talent left to reach ${n.requiredPoints} points for ${id}`);
    pact.buy(filler);
  }
  pact.buy(n);
}

describe('co-op talent tree: structure', () => {
  it('is registered as the shared pact tree', () => {
    expect(DB.talentTrees.get('coop')).toBe(COOP_TREE);
    expect(COOP_TREE.kind).toBe('coop');
    expect(COOP_TREE.pool).toBe('coop');
    expect(COOP_TREE.classId).toBeUndefined();
    expect(nodes.length).toBeGreaterThanOrEqual(32);
    expect(nodes.length).toBeLessThanOrEqual(40);
  });

  it('has unique, prefixed ASCII ids and unique German names', () => {
    expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
    expect(new Set(nodes.map((n) => n.name)).size).toBe(nodes.length);
    for (const n of nodes) {
      expect(n.id, n.id).toMatch(/^coop_[a-z0-9_]+$/);
      expect(n.name.length, n.id).toBeGreaterThan(2);
      expect(n.desc.length, n.id).toBeGreaterThan(20);
      expect(n.maxRank, n.id).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(costOf(n)) && costOf(n) >= 1, n.id).toBe(true);
    }
  });

  it('contains the mandated talents', () => {
    const names = new Set(nodes.map((n) => n.name));
    for (const name of ['Seelenresonanz', 'Letzter Atemzug', 'Gemeinsame Kraft', 'Seelenpakt', 'Synchronisierte Vernichtung', 'Geteilte Heilung', 'Doppelte Vergeltung', 'Seelenübertragung', 'Gemeinsame Barriere']) {
      expect(names.has(name), name).toBe(true);
    }
  });

  it('resolves prerequisites, which always sit on a higher tier (acyclic, flowing downward)', () => {
    for (const n of nodes) {
      for (const r of n.requires ?? []) {
        expect(byId.has(r), `${n.id} -> ${r}`).toBe(true);
        expect(get(r).pos.y, `${n.id} -> ${r}`).toBeLessThan(n.pos.y);
      }
      if (n.requiresAny) expect((n.requires ?? []).length, n.id).toBeGreaterThanOrEqual(2);
    }
    // explicit cycle check (independent of the layout)
    const state = new Map<string, number>();
    const visit = (id: string): void => {
      if (state.get(id) === 2) return;
      expect(state.get(id), `cycle through ${id}`).not.toBe(1);
      state.set(id, 1);
      for (const r of get(id).requires ?? []) visit(r);
      state.set(id, 2);
    };
    for (const n of nodes) visit(n.id);
  });

  it('has a tidy grid: integer positions, x 0–8, no collisions, three branches and a capstone row', () => {
    const seen = new Set<string>();
    for (const n of nodes) {
      expect(Number.isInteger(n.pos.x) && Number.isInteger(n.pos.y), n.id).toBe(true);
      expect(n.pos.x, n.id).toBeGreaterThanOrEqual(0);
      expect(n.pos.x, n.id).toBeLessThanOrEqual(8);
      expect(n.pos.y, n.id).toBeGreaterThanOrEqual(0);
      const key = `${n.pos.x}/${n.pos.y}`;
      expect(seen.has(key), `collision at ${key} (${n.id})`).toBe(false);
      seen.add(key);
    }
    const roots = nodes.filter((n) => n.pos.y === 0);
    expect(roots.map((n) => n.name)).toEqual(['Seelenpakt']);
    const branch = (lo: number, hi: number): TalentNode[] => nodes.filter((n) => n.pos.y >= 1 && n.pos.y <= 5 && n.pos.x >= lo && n.pos.x <= hi);
    for (const [lo, hi] of [[0, 2], [3, 5], [6, 8]]) {
      expect(branch(lo, hi).length, `branch x ${lo}–${hi}`).toBeGreaterThanOrEqual(9);
      // a branch never requires nodes of another branch
      for (const n of branch(lo, hi)) for (const r of n.requires ?? []) expect(get(r).pos.y === 0 || (get(r).pos.x >= lo && get(r).pos.x <= hi), `${n.id} -> ${r}`).toBe(true);
    }
    const capstones = nodes.filter((n) => n.pos.y === 6);
    expect(capstones.map((n) => n.pos.x).sort()).toEqual([1, 4, 7]);
    for (const c of capstones) {
      expect(['keystone', 'ultimate'], c.id).toContain(c.kind);
      expect(c.requiredPoints ?? 0, c.id).toBeGreaterThanOrEqual(10);
    }
    const final = nodes.filter((n) => n.pos.y > 6);
    expect(final.length).toBe(1);
    expect(final[0].requires?.slice().sort()).toEqual(capstones.map((c) => c.id).sort());
    expect(final[0].requiresAny).toBe(true);
  });

  it('places exclusive branches side by side', () => {
    const groups = new Map<string, TalentNode[]>();
    for (const n of nodes) if (n.exclusiveGroup) groups.set(n.exclusiveGroup, [...(groups.get(n.exclusiveGroup) ?? []), n]);
    expect(groups.size).toBeGreaterThanOrEqual(2);
    for (const [g, members] of groups) {
      expect(g, g).toMatch(/^coop_/);
      expect(members.length, g).toBeGreaterThanOrEqual(2);
      expect(new Set(members.map((m) => m.pos.y)).size, g).toBe(1);
      const xs = members.map((m) => m.pos.x).sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1], g).toBe(1);
      for (const m of members) {
        expect(m.kind, m.id).toBe('branch');
        // the text names the excluded alternative
        for (const o of members) if (o !== m) expect(m.desc, m.id).toContain(o.name);
      }
    }
  });

  it('makes every node reachable within the pact budget, but not everything at once', () => {
    for (const target of nodes) {
      const pact = new Pact();
      acquire(pact, target.id);
      expect(pact.rank(target.id), target.id).toBe(1);
      expect(pact.spent, target.id).toBeLessThanOrEqual(BUDGET);
    }
    // the deepest node is affordable long before the cap, a maxed tree is not
    const deepest = new Pact();
    acquire(deepest, nodes.filter((n) => n.pos.y > 6)[0].id);
    expect(deepest.spent).toBeLessThanOrEqual(36);
    const total = nodes.reduce((s, n) => s + costOf(n) * n.maxRank, 0);
    expect(total).toBeGreaterThan(BUDGET + 12);
  });
});

describe('co-op talent tree: content', () => {
  it('uses valid icons, stats, statuses and damage types', () => {
    const glyphs = new Set<string>(ICON_GLYPHS);
    const iconOk = (icon: string): boolean => {
      const [glyph, tint, ...rest] = icon.split(':');
      return rest.length === 0 && glyphs.has(glyph) && (tint === undefined || tint in ICON_TINTS || /^#[0-9a-f]{6}$/i.test(tint));
    };
    for (const n of nodes) {
      expect(iconOk(n.icon), `${n.id} icon ${n.icon}`).toBe(true);
      expect(n.icon, `${n.id} icon needs a tint`).toContain(':');
      for (const b of bundlesOf(n)) {
        for (const s of b.stats ?? []) {
          expect(STAT_IDS.has(s.stat), `${n.id} stat ${s.stat}`).toBe(true);
          expect(['add', 'inc', 'more'], n.id).toContain(s.op);
        }
        expect(b.abilityMods ?? [], `${n.id}: no class ability ids in the shared tree`).toEqual([]);
        expect(b.grantAbilities ?? [], `${n.id}: soul acts unlock via SoulActDef.unlockNode`).toEqual([]);
      }
      for (const e of effectsOf(n)) {
        if (e.op === 'buff') {
          expect(e.id, n.id).toMatch(/^coop_/);
          expect(e.name && e.name.length > 0, `${n.id} buff name`).toBe(true);
          expect(e.icon !== undefined && iconOk(e.icon), `${n.id} buff icon ${e.icon}`).toBe(true);
          expect(e.duration, n.id).toBeGreaterThan(0);
          for (const s of e.stats) expect(STAT_IDS.has(s.stat), `${n.id} buff stat ${s.stat}`).toBe(true);
        }
        if (e.op === 'status') expect(STATUS_IDS, n.id).toContain(e.status);
        if (e.op === 'damage') expect(DAMAGE_TYPES, n.id).toContain(e.dtype);
        // nothing here may depend on content other agents own (zones, projectiles, summons)
        expect(['zone', 'projectile', 'summon'], `${n.id} uses ${e.op}`).not.toContain(e.op);
      }
    }
    // fraction stats with base 0 use 'add', damage reduction uses 'more' (stat conventions of src/sim/core/stats.ts)
    const mods = [...nodes.flatMap((n) => bundlesOf(n).flatMap((b) => b.stats ?? [])), ...allEffects.flatMap((e) => (e.op === 'buff' ? e.stats : []))];
    for (const m of mods) {
      if (m.stat === 'damageTaken') expect(m.op).toBe('more');
      else if (m.stat === 'maxHp') expect(m.op).toBe('inc');
      else expect(m.op, m.stat).toBe('add');
    }
  });

  it('gives every trigger a unique stable id and sane parameters', () => {
    const ids = allTriggers.map((t) => t.id);
    expect(ids.every((id) => typeof id === 'string' && /^coop_[a-z0-9_]+$/.test(id))).toBe(true);
    // the shared soul-wave effect list may be reused, trigger ids may not
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of allTriggers) {
      expect(t.effects.length, t.id).toBeGreaterThan(0);
      if (t.on === 'onInterval') expect(t.interval, t.id).toBeGreaterThan(0);
      else expect(t.interval, t.id).toBeUndefined();
      if (t.chance !== undefined) expect(t.chance > 0 && t.chance <= 1, t.id).toBe(true);
    }
  });

  it('keeps aura buffs alive between interval ticks', () => {
    for (const t of allTriggers) {
      if (t.on !== 'onInterval') continue;
      for (const e of t.effects) if (e.op === 'buff') expect(e.duration, t.id).toBeGreaterThan(t.interval ?? 1);
    }
  });

  it('never double-applies effects on events that fire for both players', () => {
    const symmetric: TriggerEvent[] = ['onRoomStart', 'onRoomClear', 'onSynergy', 'onRevive', 'onInterval', 'onSoulAct'];
    for (const t of allTriggers) {
      if (!symmetric.includes(t.on)) continue;
      for (const e of t.effects) {
        const target = 'target' in e ? e.target : undefined;
        expect(['allies', 'partner'], `${t.id}: ${e.op} must target the owner only`).not.toContain(target);
      }
    }
  });

  it('has descValues for every placeholder and rank, matching the real numbers', () => {
    for (const n of nodes) {
      const used = new Set([...n.desc.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
      const given = new Set(Object.keys(n.descValues ?? {}));
      expect([...used].sort(), `${n.id} placeholders`).toEqual([...given].sort());
      for (const key of used) expect(key, n.id).toMatch(/^v[23]?$/);
      for (const [key, values] of Object.entries(n.descValues ?? {})) {
        expect(values.length, `${n.id} {${key}}`).toBe(n.maxRank);
        for (let r = 1; r <= n.maxRank; r++) {
          expect(has(numbersAt(n, r), values[r - 1]), `${n.id} {${key}} rank ${r} = ${values[r - 1]} is not produced by the node`).toBe(true);
        }
        for (let r = 1; r < n.maxRank; r++) expect(values[r], `${n.id} {${key}} must grow with the rank`).toBeGreaterThanOrEqual(values[r - 1]);
      }
      if (n.maxRank > 1) expect(given.size, `${n.id}: multi-rank nodes need rank values`).toBeGreaterThan(0);
    }
  });

  it('backs every literal number in a description with data', () => {
    for (const n of nodes) {
      const pool = [...numbersAt(n, 1), ...numbersAt(n, n.maxRank)];
      const text = n.desc.replace(/\{\w+\}/g, '');
      for (const m of text.matchAll(/\d+(?:,\d+)?/g)) {
        const v = Number(m[0].replace(',', '.'));
        expect(has(pool, v), `${n.id}: "${m[0]}" in the text has no matching number in the node`).toBe(true);
      }
    }
  });

  it('is mostly mechanics: at most 35 % plain stat nodes', () => {
    const plain = nodes.filter((n) => {
      const bs = bundlesOf(n);
      const onlyStats = bs.every((b) => !(b.triggers?.length || b.flags?.length || b.abilityMods?.length || b.grantAbilities?.length));
      return onlyStats && !n.exclusiveGroup;
    });
    expect(plain.length / nodes.length).toBeLessThanOrEqual(0.35);
    // every node does something
    for (const n of nodes) expect(bundlesOf(n).some((b) => b.stats?.length || b.triggers?.length || b.flags?.length), n.id).toBe(true);
    // rank-1 stat lines stay small (≈ 2–4 % for damage / toughness, more only for revive speed and keystone drawbacks)
    for (const n of nodes) for (const s of n.perRank?.stats ?? []) expect(Math.abs(s.value), n.id).toBeLessThanOrEqual(s.stat === 'reviveSpeed' ? 0.15 : 0.04);
  });

  it('demands real team play: co-op events and partner conditions are used throughout', () => {
    const events = new Set(allTriggers.map((t) => t.on));
    for (const e of ['onSynergy', 'onSoulAct', 'onRevive', 'onAllyDowned'] as const) expect(events.has(e), e).toBe(true);
    const conds = allTriggers.map((t) => t.cond ?? {});
    expect(conds.some((c) => c.partnerWithin !== undefined)).toBe(true);
    expect(conds.some((c) => c.partnerBeyond !== undefined)).toBe(true);
    expect(conds.some((c) => c.partnerDowned !== undefined)).toBe(true);
    const coopEvents: TriggerEvent[] = ['onSynergy', 'onSoulAct', 'onRevive', 'onAllyDowned'];
    const teamNodes = nodes.filter(
      (n) =>
        triggersOf(n).some((t) => coopEvents.includes(t.on) || t.cond?.partnerWithin !== undefined || t.cond?.partnerDowned !== undefined || t.effects.some((e) => 'target' in e && (e.target === 'partner' || e.target === 'allies'))) ||
        flagsOf(n).some((f) => f.startsWith('coop_')),
    );
    expect(teamNodes.length).toBeGreaterThanOrEqual(18);
  });
});

describe('co-op talent tree: engine contract', () => {
  it('declares exactly the flags it sets, including the mandated ones', () => {
    expect([...new Set(allFlags)].sort()).toEqual(Object.keys(COOP_ENGINE_FLAGS).sort());
    for (const f of ['coop_shared_heal_30', 'coop_double_retaliation', 'coop_sync_kill', 'soul_energy_max_+25', 'revive_token_+1', 'soulact_seelenstoss_pull', 'resonance_window_+1']) {
      expect(allFlags, f).toContain(f);
    }
    for (const [flag, spec] of Object.entries(COOP_ENGINE_FLAGS)) {
      expect(flag, flag).toMatch(/^[a-z0-9_]+(_\+\d+)?$/);
      // a number in the flag name is the (single) parameter, as a value or as a percentage
      const m = /_\+?(\d+)$/.exec(flag);
      if (m) {
        const values = Object.values(spec.params ?? {});
        expect(values.some((v) => Math.abs(v - Number(m[1])) < 1e-9 || Math.abs(v * 100 - Number(m[1])) < 1e-9), flag).toBe(true);
      }
    }
  });

  it('declares exactly the effect scripts it calls, with matching arguments', () => {
    const used = new Map<string, string[]>();
    for (const e of allEffects) if (e.op === 'script') used.set(e.id, Object.keys(e.args ?? {}).sort());
    expect([...used.keys()].sort()).toEqual(Object.keys(COOP_EFFECT_SCRIPTS).sort());
    for (const [id, args] of used) expect(args, id).toEqual([...COOP_EFFECT_SCRIPTS[id].args].sort());
  });

  it('maps the five unlockable soul acts to "active" nodes', () => {
    expect(Object.keys(COOP_SOUL_ACT_UNLOCKS).sort()).toEqual(['doppelte_explosion', 'seelenbarriere', 'seelenuebertragung', 'synchronschlag', 'vereinte_macht']);
    for (const [act, nodeId] of Object.entries(COOP_SOUL_ACT_UNLOCKS)) {
      const n = get(nodeId);
      expect(nodeId).toBe(`coop_${act}`);
      expect(['active', 'ultimate'], nodeId).toContain(n.kind);
      expect(n.maxRank, nodeId).toBe(1);
      expect(n.atRank1?.flags, nodeId).toContain(`soulact_unlock_${act}`);
      // once the co-op content agent has registered the acts, the mapping must agree
      const def = DB.soulActs.find(act);
      if (def?.unlockNode) expect(def.unlockNode, act).toBe(nodeId);
    }
    expect(nodes.filter((n) => n.kind === 'active' || n.kind === 'ultimate').length).toBe(5);
    // upgrades of individual acts
    for (const act of ['seelenstoss', 'seelenbarriere', 'synchronschlag', 'seelenuebertragung']) {
      expect(allFlags.some((f) => f.startsWith(`soulact_${act}_`)), act).toBe(true);
    }
  });

  it('keeps the tether keystone consistent with the tether flags', () => {
    const tether = COOP_ENGINE_FLAGS.coop_tether.params?.range ?? 0;
    const extra = COOP_ENGINE_FLAGS['coop_tether_range_+6'].params?.metres ?? 0;
    const aura = triggersOf(get('coop_unzerbrechliches_band')).find((t) => t.on === 'onInterval');
    expect(aura?.cond?.partnerWithin).toBe(tether + extra);
  });

  it('documents every node, flag, script and unlock node in docs/classes/coop-tree.md', () => {
    for (const n of nodes) {
      expect(DOC.includes(n.name), `doc misses talent "${n.name}"`).toBe(true);
      expect(DOC.includes(`\`${n.id}\``), `doc misses node id ${n.id}`).toBe(true);
    }
    for (const f of Object.keys(COOP_ENGINE_FLAGS)) expect(DOC.includes(`\`${f}\``), `doc misses flag ${f}`).toBe(true);
    for (const s of Object.keys(COOP_EFFECT_SCRIPTS)) expect(DOC.includes(`\`${s}\``), `doc misses script ${s}`).toBe(true);
    for (const [act, nodeId] of Object.entries(COOP_SOUL_ACT_UNLOCKS)) {
      expect(new RegExp(`\`${act}\`[^\\n]*\`${nodeId}\``).test(DOC), `doc misses unlockNode mapping ${act} -> ${nodeId}`).toBe(true);
    }
    // numbers of the flag table appear in the prose of the flag (guards against stale docs)
    for (const [f, spec] of Object.entries(COOP_ENGINE_FLAGS)) {
      const line = DOC.split('\n').find((l) => l.startsWith(`| \`${f}\``));
      expect(line, `doc needs a table row for ${f}`).toBeDefined();
      // ids in backticks (the flag name itself may contain the number) do not count as prose
      const prose = (line ?? '').replace(/`[^`]*`/g, '');
      for (const [key, v] of Object.entries(spec.params ?? {})) {
        const forms = [String(v), String(v).replace('.', ','), String(Math.round(v * 1000) / 10), String(Math.round(v * 1000) / 10).replace('.', ',')];
        expect(forms.some((s) => new RegExp(`(^|[^\\d,.])${s.replace('.', '\\.')}([^\\d]|$)`).test(prose)), `doc row of ${f} misses ${key} = ${v}`).toBe(true);
      }
    }
  });

  it('lists example pact builds in the doc that are legal purchases', () => {
    const builds = [...DOC.matchAll(/^Kaufreihenfolge \((\d+) Punkte\): `([^`]+)`/gm)];
    expect(builds.length).toBeGreaterThanOrEqual(4);
    for (const [, points, list] of builds) {
      const pact = new Pact();
      for (const entry of list.split(',').map((s) => s.trim())) {
        const [id, rank] = entry.split(':');
        const n = get(id);
        const want = Number(rank ?? 1);
        expect(want >= 1 && want <= n.maxRank, entry).toBe(true);
        while (pact.rank(id) < want) pact.buy(n);
      }
      expect(pact.spent, list).toBe(Number(points));
      expect(pact.spent).toBeLessThanOrEqual(BUDGET);
    }
  });
});
