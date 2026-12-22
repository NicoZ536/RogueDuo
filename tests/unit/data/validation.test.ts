/**
 * Cross-reference validation of ALL registered content: every id, script, glyph, animation, stat and flag that a
 * definition names must exist. A typo in data otherwise only shows up as an effect that silently never happens.
 *
 * Content of regions whose enemy package is not registered yet (they are wired one after another) is skipped —
 * the last test lists which regions that are, so a region can never silently drop out again once it is wired.
 */
import { describe, expect, it } from 'vitest';
import '@/data';
import '@/sim';
import { DB, isBossDef, type DbCategory } from '@/data/registry';
import { ANIM_IDS, type EffectOp, type ModBundle } from '@/data/types';
import { CLASS_IDS, DAMAGE_TYPES, RARITIES, STATUS_IDS } from '@/shared/ids';
import { ICON_GLYPHS, ICON_TINTS } from '@/shared/icons';
import { getAbilityScript } from '@/sim/abilities/registry';
import { getEffectScript } from '@/sim/combat/effects';
import { isKnownFlag } from '@/sim/combat/flags';
import { getSoulActScript } from '@/sim/coop/soul';
import { statIndex } from '@/sim/core/stats';
import { getAiArchetype, getAttackPattern } from '@/sim/enemies/ai';
import { getBossMechanic, getBossPhaseScript } from '@/sim/enemies/boss';
import { getEliteAffixScript } from '@/sim/enemies/elite';
import { getModifierScript } from '@/sim/enemies/modifiers';
import { getHazardScript } from '@/sim/world/hazards';
import { getArena, getRoomGen } from '@/sim/world/roomgen';

const SHORT: Record<string, string> = { fluesterwald: 'fw', aschelande: 'al', versunkenes_reich: 'vr', frostkrone: 'fk', vergessene_wueste: 'vw', abgrund: 'ab', finsternis: 'fi' };
/** Regions that are playable in the simulation: their boss is registered. */
const wired = DB.regions.all().filter((r) => DB.enemies.has(r.boss));
const OPEN = new Set(DB.regions.all().filter((r) => !wired.includes(r)).map((r) => SHORT[r.id]));
/** Does this id belong to a region that is not wired yet (`fk_…`, `mod_fk_…`, `boss_…` of the region)? */
const pending = (id: string): boolean => {
  for (const part of id.split('_').slice(0, 3)) if (OPEN.has(part)) return true;
  return DB.regions.all().some((r) => OPEN.has(SHORT[r.id]) && (r.boss === id || r.minibosses.includes(id)));
};

const CATEGORIES = Object.keys(DB) as DbCategory[];
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Visit every object of every definition with its path. */
function walk(visit: (o: Obj, path: string, key: string, category: DbCategory) => void): void {
  const rec = (v: unknown, path: string, key: string, cat: DbCategory): void => {
    if (Array.isArray(v)) v.forEach((x, i) => rec(x, `${path}[${i}]`, key, cat));
    else if (isObj(v)) {
      visit(v, path, key, cat);
      for (const k of Object.keys(v)) rec(v[k], `${path}.${k}`, k, cat);
    }
  };
  for (const cat of CATEGORIES) for (const def of DB[cat].all()) rec(def, `${cat}:${def.id}`, '', cat);
}

const EFFECT_OPS = new Set<EffectOp['op']>(['damage', 'status', 'cleanse', 'heal', 'shield', 'buff', 'resource', 'soulEnergy', 'ultCharge', 'cooldown', 'projectile', 'zone', 'summon', 'knockback', 'vfx', 'script']);
const STAT_OPS = new Set(['add', 'inc', 'more']);
const BUNDLES = new Set(['bundle', 'perRank', 'atRank1', 'atMax', 'perLevel', 'playerBundle']);

describe('content validation', () => {
  it('no number in any definition is NaN or infinite', () => {
    const bad: string[] = [];
    walk((o, path) => {
      for (const k of Object.keys(o)) if (typeof o[k] === 'number' && !Number.isFinite(o[k])) bad.push(`${path}.${k}`);
    });
    expect(bad).toEqual([]);
  });

  it('icons, animations, damage types, stats and rarities exist', () => {
    const glyphs = new Set<string>(ICON_GLYPHS);
    const bad: string[] = [];
    walk((o, path) => {
      if (typeof o.icon === 'string') {
        const [glyph, tint, rest] = o.icon.split(':');
        if (!glyphs.has(glyph) || rest !== undefined || (tint !== undefined && !(tint in ICON_TINTS) && !/^#[0-9a-f]{6}$/i.test(tint))) bad.push(`${path}.icon "${o.icon}"`);
      }
      if (typeof o.anim === 'string' && !(ANIM_IDS as readonly string[]).includes(o.anim)) bad.push(`${path}.anim "${o.anim}"`);
      if (typeof o.dtype === 'string' && !(DAMAGE_TYPES as readonly string[]).includes(o.dtype)) bad.push(`${path}.dtype "${o.dtype}"`);
      if (typeof o.rarity === 'string' && !(RARITIES as readonly string[]).includes(o.rarity)) bad.push(`${path}.rarity "${o.rarity}"`);
      if (typeof o.stat === 'string') {
        if (statIndex(o.stat) < 0) bad.push(`${path}.stat "${o.stat}"`);
        if (!STAT_OPS.has(o.op as string)) bad.push(`${path}.op "${String(o.op)}"`);
      }
      if (Array.isArray(o.classes)) for (const c of o.classes) if (!(CLASS_IDS as readonly unknown[]).includes(c)) bad.push(`${path}.classes "${String(c)}"`);
    });
    expect(bad).toEqual([]);
  });

  it('effect ops name existing statuses, zones, projectiles, summons, abilities and scripts', () => {
    const bad: string[] = [];
    walk((o, path, key) => {
      if (key !== 'effects' && key !== 'onHit' && key !== 'enemyTick' && key !== 'allyTick' && key !== 'trigger' && key !== 'onDeath' && key !== 'onDestroy') return;
      if (typeof o.op !== 'string' || pending(path.split(':')[1])) return;
      const op = o as unknown as EffectOp;
      if (!EFFECT_OPS.has(op.op)) bad.push(`${path}: unknown op "${op.op}"`);
      if (op.op === 'status' && !STATUS_IDS.includes(op.status)) bad.push(`${path}: status "${op.status}"`);
      if (op.op === 'status' && !DB.statuses.has(op.status)) bad.push(`${path}: status "${op.status}" has no StatusDef`);
      if (op.op === 'zone' && !DB.zones.has(op.zone)) bad.push(`${path}: zone "${op.zone}"`);
      if (op.op === 'projectile' && !DB.projectiles.has(op.proj)) bad.push(`${path}: projectile "${op.proj}"`);
      if (op.op === 'summon' && !DB.summons.has(op.summon)) bad.push(`${path}: summon "${op.summon}"`);
      // scrolls are used in the hub: `meta_*` effects are implemented by src/meta/crafting.useScroll
      if (op.op === 'script' && !(op.id.startsWith('meta_') && path.startsWith('consumables:')) && !getEffectScript(op.id)) bad.push(`${path}: effect script "${op.id}"`);
      if (op.op === 'cooldown' && op.ability && !op.ability.includes(':') && !DB.abilities.has(op.ability)) bad.push(`${path}: cooldown of "${op.ability}"`);
    });
    expect(bad).toEqual([]);
  });

  it('every bundle flag has a reader; granted abilities and ability selectors resolve', () => {
    const bad: string[] = [];
    walk((o, path, key) => {
      if (!BUNDLES.has(key) || pending(path.split(':')[1])) return;
      const b = o as ModBundle;
      for (const f of b.flags ?? []) if (!isKnownFlag(f)) bad.push(`${path}: flag "${f}" has no reader`);
      for (const a of b.grantAbilities ?? []) if (!DB.abilities.has(a)) bad.push(`${path}: grants "${a}"`);
      for (const m of b.abilityMods ?? []) {
        const [sel, val] = m.ability.split(':');
        const hit =
          val === undefined
            ? DB.abilities.has(m.ability)
            : sel === 'slot'
              ? ['basic', 'skill', 'dash', 'ultimate'].includes(val)
              : sel === 'tag' && DB.abilities.all().some((x) => x.tags.includes(val));
        if (!hit) bad.push(`${path}: ability selector "${m.ability}" reaches nothing`);
      }
      for (const t of b.triggers ?? []) {
        if (t.on === 'onInterval' && !(t.interval && t.interval > 0)) bad.push(`${path}: onInterval without interval`);
        if (t.cond?.abilityId && !DB.abilities.has(t.cond.abilityId)) bad.push(`${path}: cond.abilityId "${t.cond.abilityId}"`);
        if (t.cond?.synergyId && !DB.synergies.has(t.cond.synergyId)) bad.push(`${path}: cond.synergyId "${t.cond.synergyId}"`);
        for (const s of [t.cond?.status, t.cond?.targetStatus, t.cond?.selfStatus]) if (s && !DB.statuses.has(s)) bad.push(`${path}: cond status "${s}"`);
      }
    });
    expect(bad).toEqual([]);
  });

  it('abilities, summons, synergies, soul acts, hazards, affixes and modifiers have their scripts', () => {
    const bad: string[] = [];
    for (const a of DB.abilities.all()) {
      if (!getAbilityScript(a.script ?? a.id)) bad.push(`ability ${a.id}: script "${a.script ?? a.id}"`);
      if (a.owner !== 'enemy' && a.owner !== 'shared' && !DB.classes.has(a.owner)) bad.push(`ability ${a.id}: owner ${a.owner}`);
    }
    for (const s of DB.summons.all()) {
      if (s.attack.proj && !DB.projectiles.has(s.attack.proj)) bad.push(`summon ${s.id}: projectile "${s.attack.proj}"`);
      if (s.attack.status && !DB.statuses.has(s.attack.status)) bad.push(`summon ${s.id}: status "${s.attack.status}"`);
    }
    for (const s of DB.soulActs.all()) if (!getSoulActScript(s.script)) bad.push(`soul act ${s.id}: script "${s.script}"`);
    const coopNodes = new Set(DB.talentTrees.all().filter((t) => t.kind === 'coop').flatMap((t) => t.nodes.map((n) => n.id)));
    for (const s of DB.soulActs.all()) if (s.unlockNode && !coopNodes.has(s.unlockNode)) bad.push(`soul act ${s.id}: unlock node "${s.unlockNode}"`);
    for (const h of DB.hazards.all()) {
      if (pending(h.id.slice(3)) || pending(h.id)) continue;
      if (h.id.startsWith('hz_') && !getHazardScript(h.script)) {
        const usedBy = wired.filter((r) => r.hazards.includes(h.id)).map((r) => r.id);
        if (usedBy.length > 0) bad.push(`hazard ${h.id} (${usedBy.join(', ')}): script "${h.script}"`);
      }
    }
    for (const x of DB.eliteAffixes.all()) {
      if (x.script && !getEliteAffixScript(x.script)) bad.push(`affix ${x.id}: script "${x.script}"`);
      for (const e of x.excludes ?? []) if (!DB.eliteAffixes.has(e)) bad.push(`affix ${x.id}: excludes "${e}"`);
    }
    for (const m of DB.modifiers.all()) {
      if (pending(m.id)) continue;
      if (m.script && !getModifierScript(m.script)) bad.push(`modifier ${m.id}: script "${m.script}"`);
      for (const e of m.excludes ?? []) if (!DB.modifiers.has(e)) bad.push(`modifier ${m.id}: excludes "${e}"`);
    }
    expect(bad).toEqual([]);
  });

  it('classes: abilities, trees and weapons are complete', () => {
    const bad: string[] = [];
    const ability = (id: string, where: string): void => {
      if (!DB.abilities.has(id)) bad.push(`${where}: ability "${id}"`);
    };
    for (const c of DB.classes.all()) {
      for (const w of c.weapons) {
        const id = c.basicAttacks[w];
        if (!id) bad.push(`${c.id}: no basic attack for ${w}`);
        else ability(id, `${c.id} basic ${w}`);
        if (!DB.itemBases.all().some((b) => b.weaponFamily === w)) bad.push(`${c.id}: no item base for ${w}`);
      }
      ability(c.dash, `${c.id} dash`);
      for (const s of c.starterSkills) ability(s, `${c.id} starter`);
      for (const t of [c.classTree, c.modsTree, c.passivesTree, ...c.specs.map((s) => s.tree)]) if (!DB.talentTrees.has(t)) bad.push(`${c.id}: tree "${t}"`);
      for (const s of c.specs) ability(s.ultimate, `${c.id} spec ${s.id}`);
    }
    expect(bad).toEqual([]);
  });

  it('enemies and bosses: archetypes, patterns, projectiles, zones, summons, phases, mechanics, arenas, staging', () => {
    const bad: string[] = [];
    for (const e of DB.enemies.all()) {
      if (!getAiArchetype(e.ai.archetype)) bad.push(`${e.id}: archetype "${e.ai.archetype}"`);
      if (!(e.hp > 0) || !(e.damage >= 0) || !(e.speed >= 0) || !(e.radius > 0)) bad.push(`${e.id}: base stats`);
      if (e.loot && !DB.lootTables.has(e.loot)) bad.push(`${e.id}: loot "${e.loot}"`);
      if (e.introDialog && !DB.dialogs.has(e.introDialog)) bad.push(`${e.id}: introDialog "${e.introDialog}"`);
      if (e.introCutscene && !DB.cutscenes.has(e.introCutscene)) bad.push(`${e.id}: introCutscene "${e.introCutscene}"`);
      const ids = new Set(e.attacks.map((a) => a.id));
      if (ids.size !== e.attacks.length) bad.push(`${e.id}: duplicate attack ids`);
      for (const a of e.attacks) {
        const carrier = a.weight === 0 && (getBossMechanic(a.pattern) !== undefined || a.pattern === 'enrage');
        if (!carrier && !getAttackPattern(a.pattern)) bad.push(`${a.id}: pattern "${a.pattern}"`);
        if (a.proj && !DB.projectiles.has(a.proj)) bad.push(`${a.id}: projectile "${a.proj}"`);
        if (a.zone && !DB.zones.has(a.zone)) bad.push(`${a.id}: zone "${a.zone}"`);
        if (a.summon && !DB.enemies.has(a.summon)) bad.push(`${a.id}: summon "${a.summon}"`);
        if (a.status && !DB.statuses.has(a.status.id)) bad.push(`${a.id}: status "${a.status.id}"`);
        if (a.chain && !ids.has(a.chain)) bad.push(`${a.id}: chain "${a.chain}"`);
        if (a.range[1] < a.range[0]) bad.push(`${a.id}: range`);
      }
      if (!isBossDef(e)) continue;
      if (!e.phases.length || e.phases[0].hpBelow !== 1) bad.push(`${e.id}: first phase must start at 1`);
      // bosses fight in their own arena; wardens fall back to the region's generic boss room
      if (e.category === 'boss' && !getArena(e.arena)) bad.push(`${e.id}: arena "${e.arena}"`);
      if (e.deathCutscene && !DB.cutscenes.has(e.deathCutscene)) bad.push(`${e.id}: deathCutscene "${e.deathCutscene}"`);
      for (const p of e.phases) {
        if (p.attacks.length === 0) bad.push(`${e.id} "${p.name}": no attacks`);
        for (const a of p.attacks) if (!ids.has(a)) bad.push(`${e.id} "${p.name}": attack "${a}"`);
        for (const m of p.mechanics ?? []) if (!getBossMechanic(m)) bad.push(`${e.id} "${p.name}": mechanic "${m}"`);
        for (const m of Object.keys(p.mechanicParams ?? {})) if (!p.mechanics?.includes(m)) bad.push(`${e.id} "${p.name}": params of inactive mechanic "${m}"`);
        if (p.onEnter?.script && !getBossPhaseScript(p.onEnter.script)) bad.push(`${e.id} "${p.name}": phase script "${p.onEnter.script}"`);
        if (p.onEnter?.cutscene && !DB.cutscenes.has(p.onEnter.cutscene)) bad.push(`${e.id} "${p.name}": cutscene "${p.onEnter.cutscene}"`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('regions: generators, rosters, hazards, materials, expeditions', () => {
    const bad: string[] = [];
    const flags = new Set<string>(DB.regions.all().flatMap((r) => [...r.expeditions.map((x) => x.completeFlag), `seal_${r.order}_restored`, `${r.boss}_dead`]));
    walk((o) => {
      for (const list of [o.flags, o.setFlags, o.completeFlags]) if (Array.isArray(list)) for (const f of list) flags.add(String(f));
    });
    for (const r of DB.regions.all()) {
      const on = wired.includes(r);
      if (r.themes.length === 0) bad.push(`${r.id}: no themes`);
      for (const m of r.materials) if (!DB.materials.has(m)) bad.push(`${r.id}: material "${m}"`);
      for (const h of r.hazards) if (!DB.hazards.has(h)) bad.push(`${r.id}: hazard "${h}"`);
      if (r.unlockFlag && !flags.has(r.unlockFlag)) bad.push(`${r.id}: unlockFlag "${r.unlockFlag}" is never set`);
      if (on) {
        if (!getRoomGen(r.roomGen)) bad.push(`${r.id}: room generator "${r.roomGen}"`);
        for (const e of [...r.enemies.map((x) => x.id), ...r.minibosses, r.boss]) if (!DB.enemies.has(e)) bad.push(`${r.id}: enemy "${e}"`);
        // the pool of every stage has to contain enemies a small wave budget can pay for
        for (let stage = 1; stage <= 3; stage++) {
          const list = r.enemies.map((x) => DB.enemies.find(x.id)).filter((e) => e && (e.minStage ?? 1) <= stage);
          if (!list.some((e) => e && e.threat <= 3)) bad.push(`${r.id}: stage ${stage} has no cheap enemy`);
        }
      }
      for (const x of r.expeditions) {
        for (const id of [x.introCutscene, x.outroCutscene, x.epilogueCutscene, ...(x.outroVariants ?? []).map((v) => v.cutscene)]) if (id && !DB.cutscenes.has(id)) bad.push(`${x.id}: cutscene "${id}"`);
        for (const b of x.storyBeats) if (!DB.storyBeats.has(b)) bad.push(`${x.id}: beat "${b}"`);
        if (!DB.quests.has(x.mainQuest)) bad.push(`${x.id}: quest "${x.mainQuest}"`);
        if (x.requiresFlag && !flags.has(x.requiresFlag)) bad.push(`${x.id}: requiresFlag "${x.requiresFlag}" is never set`);
        if (on && !DB.enemies.has(x.finaleEnemy)) bad.push(`${x.id}: finale "${x.finaleEnemy}"`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('items, sets, artifacts, recipes, loot tables, props and events reference existing content', () => {
    const bad: string[] = [];
    const materials = (o: Record<string, number> | undefined, where: string): void => {
      for (const k of Object.keys(o ?? {})) if (!DB.materials.has(k)) bad.push(`${where}: material "${k}"`);
    };
    for (const u of DB.uniques.all()) {
      if (!DB.itemBases.has(u.base)) bad.push(`unique ${u.id}: base "${u.base}"`);
      if (!DB.legendaryPowers.has(u.power)) bad.push(`unique ${u.id}: power "${u.power}"`);
      if (u.set && !DB.sets.find(u.set)?.pieces.includes(u.id)) bad.push(`unique ${u.id}: set "${u.set}" does not list it`);
      for (const a of u.fixedAffixes ?? []) if (!DB.affixes.has(a)) bad.push(`unique ${u.id}: affix "${a}"`);
      if (u.boss && !DB.enemies.has(u.boss) && !DB.regions.all().some((r) => r.boss === u.boss || r.minibosses.includes(u.boss as string))) bad.push(`unique ${u.id}: boss "${u.boss}"`);
    }
    for (const s of DB.sets.all()) {
      for (const p of s.pieces) if (DB.uniques.find(p)?.set !== s.id) bad.push(`set ${s.id}: piece "${p}"`);
      for (const b of s.bonuses) if (b.count > s.pieces.length) bad.push(`set ${s.id}: bonus for ${b.count} of ${s.pieces.length} pieces`);
    }
    const powers = new Set(DB.uniques.all().map((u) => u.power));
    for (const p of DB.legendaryPowers.all()) if (!powers.has(p.id)) bad.push(`legendary power ${p.id} belongs to no item`);
    for (const a of DB.artifacts.all()) if (a.resonance && !DB.artifacts.has(a.resonance.with)) bad.push(`artifact ${a.id}: resonance "${a.resonance.with}"`);
    for (const r of DB.recipes.all()) {
      materials(r.cost.materials, `recipe ${r.id}`);
      const o = r.output;
      if (o.t === 'consumable' && !DB.consumables.has(o.id)) bad.push(`recipe ${r.id}: consumable "${o.id}"`);
      if (o.t === 'material' && !DB.materials.has(o.id)) bad.push(`recipe ${r.id}: material "${o.id}"`);
      if (o.t === 'artifact' && o.id && !DB.artifacts.has(o.id)) bad.push(`recipe ${r.id}: artifact "${o.id}"`);
      if (o.t === 'item' && o.base && !DB.itemBases.has(o.base)) bad.push(`recipe ${r.id}: base "${o.base}"`);
      if (o.t === 'item' && o.unique && !DB.uniques.has(o.unique)) bad.push(`recipe ${r.id}: unique "${o.unique}"`);
    }
    for (const e of DB.enchants.all()) materials(e.cost.materials, `enchant ${e.id}`);
    for (const e of DB.weaponMods.all()) materials(e.cost.materials, `weapon mod ${e.id}`);
    for (const b of DB.hubBuildings.all()) for (const l of b.levels) materials(l.cost.materials, `building ${b.id} ${l.level}`);
    for (const t of DB.lootTables.all()) for (const m of t.materials ?? []) if (!DB.materials.has(m.id)) bad.push(`loot table ${t.id}: material "${m.id}"`);
    for (const p of DB.props.all()) if (p.destructible?.loot && !DB.lootTables.has(p.destructible.loot)) bad.push(`prop ${p.id}: loot "${p.destructible.loot}"`);
    for (const e of DB.events.all())
      for (const o of e.options)
        for (const x of o.outcomes) {
          if (x.curse && !DB.modifiers.has(x.curse)) bad.push(`event ${e.id}: curse "${x.curse}"`);
          if (!(x.weight > 0)) bad.push(`event ${e.id}: outcome weight ${x.weight}`);
          materials(x.reward?.materials, `event ${e.id}`);
          for (const c of Object.keys(x.reward?.consumables ?? {})) if (!DB.consumables.has(c)) bad.push(`event ${e.id}: consumable "${c}"`);
          for (const l of x.reward?.lore ?? []) if (!DB.lore.has(l)) bad.push(`event ${e.id}: lore "${l}"`);
          for (const i of x.reward?.items ?? []) if ((i.unique && !DB.uniques.has(i.unique)) || (i.artifact && !DB.artifacts.has(i.artifact))) bad.push(`event ${e.id}: item ${i.unique ?? i.artifact}`);
        }
    for (const b of DB.boons.all()) if (b.duoWith && !DB.boons.has(b.duoWith)) bad.push(`boon ${b.id}: duoWith "${b.duoWith}"`);
    expect(bad).toEqual([]);
  });

  it('every loot table the engine asks for is registered', () => {
    const need = [...new Set(DB.enemies.all().map((e) => `loot_${e.category}`)), 'loot_elite', 'loot_miniboss', 'loot_boss', 'loot_chest', 'loot_chest_rich', 'loot_secret', 'loot_prop'];
    expect(need.filter((id) => !DB.lootTables.has(id))).toEqual([]);
  });

  it('wired regions stay wired', () => {
    expect(wired.map((r) => r.id)).toEqual(expect.arrayContaining(['fluesterwald', 'aschelande', 'versunkenes_reich']));
  });
});
