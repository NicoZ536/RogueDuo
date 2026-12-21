/** Content sanity for the areas owned by the sim core: statuses, interactions, shared defs, Vernichter, Arkanistin, co-op. */
import { describe, expect, it } from 'vitest';
import '../../../src/data/content/core';
import '../../../src/data/content/classes';
import '../../../src/data/content/coop';
import { DB, finalizeRegistry } from '../../../src/data/registry';
import { ANIM_IDS, type AbilityDef, type EffectOp } from '../../../src/data/types';
import { CLASS_WEAPONS, DAMAGE_TYPES, STATUS_IDS } from '../../../src/shared/ids';
import { ICON_GLYPHS } from '../../../src/shared/icons';
import { getAbilityScript } from '../../../src/sim/abilities/registry';
import { getSoulActScript } from '../../../src/sim/coop/soul';
import { statIndex } from '../../../src/sim/core/stats';
import '../../../src/sim';

finalizeRegistry();

const OWN_CLASSES = ['vernichter', 'arkanistin'] as const;
const iconOk = (icon: string): boolean => (ICON_GLYPHS as readonly string[]).includes(icon.split(':')[0]);

function checkOps(ops: EffectOp[] | undefined, where: string): void {
  for (const op of ops ?? []) {
    if (op.op === 'status') expect(STATUS_IDS, where).toContain(op.status);
    if (op.op === 'damage') expect(DAMAGE_TYPES, where).toContain(op.dtype);
    if (op.op === 'zone') expect(DB.zones.has(op.zone), `${where}: zone ${op.zone}`).toBe(true);
    if (op.op === 'projectile') expect(DB.projectiles.has(op.proj), `${where}: proj ${op.proj}`).toBe(true);
    if (op.op === 'summon') expect(DB.summons.has(op.summon), `${where}: summon ${op.summon}`).toBe(true);
    if (op.op === 'buff') for (const s of op.stats) expect(statIndex(s.stat), `${where}: stat ${s.stat}`).toBeGreaterThanOrEqual(0);
  }
}

describe('statuses', () => {
  it('defines all 32 statuses with German texts and valid rules', () => {
    expect(STATUS_IDS.length).toBe(32);
    for (const id of STATUS_IDS) {
      const def = DB.statuses.find(id);
      expect(def, id).toBeTruthy();
      if (!def) continue;
      expect(def.name.length, id).toBeGreaterThan(2);
      expect(def.desc.length, id).toBeGreaterThan(10);
      expect(def.duration, id).toBeGreaterThan(0);
      expect(def.maxStacks, id).toBeGreaterThanOrEqual(1);
      expect(iconOk(def.icon), `${id} icon ${def.icon}`).toBe(true);
      expect(def.color).toMatch(/^#[0-9a-f]{6}$/);
      for (const s of def.stats ?? []) expect(statIndex(s.stat), `${id}: ${s.stat}`).toBeGreaterThanOrEqual(0);
      if (def.kind === 'dot') {
        expect(def.tickInterval, id).toBeGreaterThan(0);
        expect((def.tickCoeff ?? 0) + (def.tickPctMaxHp ?? 0), id).toBeGreaterThan(0);
        expect(def.dtype, id).toBeTruthy();
      }
      if (def.hardCc) expect(def.kind, id).toBe('cc');
    }
  });

  it('defines the required interactions with valid references', () => {
    const ids = DB.statusInteractions.all().map((d) => d.id);
    for (const need of ['chill_freeze', 'freeze_shatter', 'burn_thaws_chill', 'burn_thaws_freeze', 'wet_lightning', 'wet_chill', 'poison_fire', 'shock_arc', 'curse_burn', 'mark_crit', 'soulrot_regen']) {
      expect(ids).toContain(need);
    }
    for (const d of DB.statusInteractions.all()) {
      expect(STATUS_IDS).toContain(d.has);
      if (d.incomingStatus) expect(STATUS_IDS).toContain(d.incomingStatus);
      if (d.incomingDtype) expect(DAMAGE_TYPES).toContain(d.incomingDtype);
      expect(d.name.length).toBeGreaterThan(2);
      checkOps(d.effects, d.id);
    }
  });
});

describe('shared defs', () => {
  it('registers all summons from CONTENT_IDS covering every summon AI', () => {
    const ids = ['summon_skelettkrieger', 'summon_skelettmagier', 'summon_knochengolem', 'summon_geist', 'summon_wolf', 'summon_baer', 'summon_rabe', 'summon_naturgeist', 'summon_dornenranke', 'summon_doppelgaenger', 'summon_lichtwaechter', 'summon_knochenlaeufer'];
    const ais = new Set<string>();
    for (const id of ids) {
      const def = DB.summons.get(id);
      ais.add(def.ai);
      if (def.attack.proj) expect(DB.projectiles.has(def.attack.proj), id).toBe(true);
      checkOps(def.onDeath, id);
    }
    expect([...ais].sort()).toEqual(['decoy', 'healer', 'kamikaze', 'melee', 'ranged', 'tank', 'turret']);
  });

  it('zone defs use valid ops and carry synergy tags', () => {
    const tags = new Set<string>();
    for (const z of DB.zones.all()) {
      checkOps(z.enemyTick, z.id);
      checkOps(z.allyTick, z.id);
      checkOps(z.trap?.trigger, z.id);
      z.tags.forEach((t) => tags.add(t));
    }
    for (const t of ['wind', 'fire_field', 'ice_field', 'poison_cloud', 'heal_circle', 'shadow_trap']) expect(tags.has(t), t).toBe(true);
  });
});

describe.each(OWN_CLASSES)('class %s', (classId) => {
  const cls = DB.classes.get(classId);
  const abilities = DB.abilities.all().filter((a) => a.owner === classId);
  const byId = new Map(abilities.map((a) => [a.id, a] as const));

  it('has a complete ClassDef', () => {
    expect(cls.weapons).toEqual(CLASS_WEAPONS[classId]);
    for (const w of cls.weapons) {
      const basic = byId.get(cls.basicAttacks[w]);
      expect(basic, `basic for ${w}`).toBeTruthy();
      expect(basic?.slot).toBe('basic');
      expect(basic?.weapon).toBe(w);
    }
    expect(byId.get(cls.dash)?.slot).toBe('dash');
    for (const s of cls.starterSkills) expect(byId.get(s)?.slot).toBe('skill');
    expect(cls.specs.length).toBe(3);
    for (const spec of cls.specs) {
      expect(byId.get(spec.ultimate)?.slot).toBe('ultimate');
      expect(abilities.filter((a) => a.spec === spec.id && a.slot === 'skill').length, spec.id).toBe(2);
    }
    expect(cls.modsTree).toBe(`${classId}_mods`);
    expect(cls.resource.name.length).toBeGreaterThan(2);
    for (const k of Object.keys(cls.baseStats)) expect(statIndex(k), k).toBeGreaterThanOrEqual(0);
    for (const k of Object.keys(cls.perLevel)) expect(statIndex(k), k).toBeGreaterThanOrEqual(0);
  });

  it('has 3 basics, dash, 3 starters, 6 spec skills and 3 ultimates, all scripted', () => {
    const count = (f: (a: AbilityDef) => boolean): number => abilities.filter(f).length;
    expect(count((a) => a.slot === 'basic')).toBe(3);
    expect(count((a) => a.slot === 'dash')).toBe(1);
    expect(count((a) => a.slot === 'skill')).toBe(9);
    expect(count((a) => a.slot === 'ultimate')).toBe(3);
    for (const a of abilities) {
      expect(getAbilityScript(a.script ?? a.id), `script of ${a.id}`).toBeTruthy();
      // specialisation abilities come only from their talent nodes (GAME_DESIGN §2)
      if (a.spec) expect(a.unlockLevel, a.id).toBeUndefined();
      else expect(a.unlockLevel, a.id).toBeGreaterThanOrEqual(1);
      expect(ANIM_IDS).toContain(a.anim);
      expect(iconOk(a.icon), `${a.id} icon`).toBe(true);
      expect(a.name.length).toBeGreaterThan(2);
      expect(a.desc.length).toBeGreaterThan(15);
      if (a.dtype) expect(DAMAGE_TYPES).toContain(a.dtype);
      // every {placeholder} in the description resolves to a param or a core field
      for (const m of a.desc.matchAll(/\{(\w+)%?\}/g)) {
        const ok = m[1] in a.params || ['cooldown', 'cost', 'range', 'charges'].includes(m[1]);
        expect(ok, `${a.id}: placeholder {${m[1]}}`).toBe(true);
      }
      // pure-data projectile / zone abilities need a def with the ability id
      if (a.script === 'projectile') expect(DB.projectiles.has(a.id), a.id).toBe(true);
      if (a.script === 'zone') expect(DB.zones.has(a.id), a.id).toBe(true);
    }
  });

  it('has a mods tree with 8–12+ nodes that only reference real abilities', () => {
    const tree = DB.talentTrees.get(`${classId}_mods`);
    expect(tree.kind).toBe('mods');
    expect(tree.classId).toBe(classId);
    expect(tree.nodes.length).toBeGreaterThanOrEqual(8);
    expect(tree.nodes.length).toBeLessThanOrEqual(13);
    const ids = new Set(tree.nodes.map((n) => n.id));
    expect(ids.size).toBe(tree.nodes.length);
    for (const n of tree.nodes) {
      expect(iconOk(n.icon), `${n.id} icon`).toBe(true);
      for (const r of n.requires ?? []) expect(ids.has(r), `${n.id} requires ${r}`).toBe(true);
      for (const bundle of [n.perRank, n.atRank1, n.atMax]) {
        for (const m of bundle?.abilityMods ?? []) {
          if (m.ability.startsWith('tag:') || m.ability.startsWith('slot:')) continue;
          expect(byId.has(m.ability), `${n.id} → ${m.ability}`).toBe(true);
        }
      }
      if (n.descValues) for (const v of Object.values(n.descValues)) expect(v.length, n.id).toBe(n.maxRank);
      if (n.previewAbility) expect(byId.has(n.previewAbility)).toBe(true);
    }
  });
});

describe('arkanistin Feuerball variants', () => {
  it('has three mutually exclusive forms plus further directions', () => {
    const tree = DB.talentTrees.get('arkanistin_mods');
    const forms = tree.nodes.filter((n) => n.exclusiveGroup === 'ar_feuerball_form');
    expect(forms.map((n) => n.name).sort()).toEqual(['Flammenwirbel', 'Meteor', 'Seelenflamme']);
    const flags = new Set<string>();
    const params = new Set<string>();
    for (const n of tree.nodes) {
      for (const b of [n.perRank, n.atRank1, n.atMax]) {
        for (const m of b?.abilityMods ?? []) {
          if (m.ability !== 'ar_feuerball') continue;
          if (m.flag) flags.add(m.flag);
          if (m.param) params.add(m.param);
        }
      }
    }
    for (const f of ['meteor', 'homing', 'flame_vortex', 'leaves_fire', 'elemental']) expect(flags.has(f), f).toBe(true);
    for (const p of ['explodeRadius', 'count', 'st_burn', 'critBonus']) expect(params.has(p), p).toBe(true);
  });
});

describe('co-op content', () => {
  it('has the five named synergies plus at least ten more, covering all trigger kinds', () => {
    const all = DB.synergies.all();
    expect(all.length).toBeGreaterThanOrEqual(15);
    const ids = all.map((s) => s.id);
    for (const need of ['feuersturm', 'kettenblitz', 'schattenexplosion', 'goettliche_nova', 'giftbrand']) expect(ids).toContain(need);
    const kinds = new Set(all.map((s) => s.trigger.kind));
    expect([...kinds].sort()).toEqual(['ability_ability', 'status_hit', 'status_status', 'zone_ability', 'zone_zone']);
    for (const s of all) {
      expect(s.name.length).toBeGreaterThan(2);
      expect(s.hint.length).toBeGreaterThan(10);
      expect(s.icd).toBeGreaterThan(0);
      expect(s.effects.length).toBeGreaterThan(0);
      checkOps(s.effects, s.id);
      if (!s.requiresTwoPlayers) expect(s.soloPower, s.id).toBeGreaterThan(0);
      // position-only synergies need area ops
      if (s.trigger.kind !== 'status_hit' && s.trigger.kind !== 'status_status') {
        for (const op of s.effects) if (op.op === 'damage') expect(op.target, s.id).not.toBe('target');
      }
    }
  });

  it('has the six soul acts with scripts', () => {
    for (const id of ['seelenstoss', 'seelenbarriere', 'synchronschlag', 'seelenuebertragung', 'doppelte_explosion', 'vereinte_macht']) {
      const def = DB.soulActs.get(id);
      expect(getSoulActScript(def.script), id).toBeTruthy();
      expect(def.cost).toBeGreaterThan(0);
      expect(def.cost).toBeLessThanOrEqual(100);
      expect(def.resonanceDesc.length).toBeGreaterThan(10);
      expect(iconOk(def.icon)).toBe(true);
    }
  });
});
