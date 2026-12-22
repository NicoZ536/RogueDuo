/**
 * Second half of the frostkrone self-check: region and expedition wiring, hazards, props, boons, modifiers,
 * German texts and the completeness of docs/regions/frostkrone.md. Registered by frostkrone.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { FK_PROJECTILES, FK_ZONES } from '../../../../src/data/content/enemies/frostkrone';
import { FK_BOONS, FK_EXPEDITIONS, FK_HAZARDS, FK_INTERACTABLES, FK_MODIFIERS, FK_PROPS, FK_REGION } from '../../../../src/data/content/world/frostkrone';
import { DB } from '../../../../src/data/registry';
import { RARITIES } from '../../../../src/shared/ids';
import {
  BOSS_ID, BRIEF_DECOR, BRIEF_DESTRUCTIBLE, BRIEF_PROPS, BRIEF_TALL, DOC, DTYPES, GENERIC_HAZARD_SCRIPTS, HAZARD_IDS,
  ROSTER, STATUSES, STAT_IDS, THEMES, WARDEN_IDS, all, bosses, collectEffects, iconOk, propIds, text, unique,
} from './frostkrone.testkit';

export function registerWorldSuites(): void {
  // ── region ───────────────────────────────────────────────────────────────────────────────────────────────────────
  describe('frostkrone: region and expeditions', () => {
    const r = FK_REGION;

    it('is wired as region 4', () => {
      expect(r.id).toBe('frostkrone');
      expect(r.order).toBe(4);
      expect(r.roomGen).toBe('gen_frostkrone');
      expect(r.themes).toEqual(THEMES);
      expect(r.unlockFlag).toBe('region_frostkrone_unlocked');
      expect(r.materials).toEqual(['mat_fk_ewigeis', 'mat_fk_wyrmschuppe']);
      expect(r.music).toEqual({ explore: 'music_fk_explore', combat: 'music_fk_combat', elite: 'music_fk_elite' });
      expect(r.ambience).toBe('ambient_fk');
      expect(r.weather).toEqual(['snow_still', 'blizzard', 'clear_cold', 'diamond_dust']);
      expect(r.color).toBe('#c8dbe6');
      expect(iconOk(r.icon)).toBe(true);
      expect(r.levels[0]).toBeLessThan(r.levels[1]);
      expect(r.mechanics).toHaveLength(4);
      expect(r.enemyMods).toEqual(
        expect.arrayContaining([
          { stat: 'res_frost', op: 'add', value: 0.5 },
          { stat: 'res_fire', op: 'add', value: -0.25 },
        ]),
      );
    });

    it('lists all nine enemies, both wardens, the boss and existing hazards', () => {
      expect(r.enemies.map((e) => e.id).sort()).toEqual(Object.keys(ROSTER).sort());
      for (const e of r.enemies) expect(e.weight, e.id).toBeGreaterThan(0);
      expect(r.minibosses).toEqual(WARDEN_IDS);
      expect(r.boss).toBe(BOSS_ID);
      expect(r.hazards).toEqual(HAZARD_IDS);
      const have = new Set(FK_HAZARDS.map((h) => h.id));
      for (const h of r.hazards) expect(have.has(h), h).toBe(true);
      // rarer enemies are the stronger ones
      const weightOf = (id: string): number => r.enemies.find((e) => e.id === id)?.weight ?? 0;
      expect(weightOf('fk_frostling')).toBeGreaterThan(weightOf('fk_gletscherhauer'));
    });

    it('has a consistent expedition chain', () => {
      expect(r.expeditions).toBe(FK_EXPEDITIONS);
      expect(FK_EXPEDITIONS.map((x) => x.id)).toEqual(['fk_exp1', 'fk_exp2', 'fk_exp3']);
      expect(FK_EXPEDITIONS.map((x) => x.layers)).toEqual([8, 10, 11]);
      expect(FK_EXPEDITIONS.map((x) => x.finale)).toEqual(['miniboss', 'miniboss', 'boss']);
      expect(FK_EXPEDITIONS.map((x) => x.finaleEnemy)).toEqual([...WARDEN_IDS, BOSS_ID]);
      expect(FK_EXPEDITIONS.map((x) => x.storyBeats)).toEqual([
        ['sb_fk_1', 'sb_fk_2'],
        ['sb_fk_3', 'sb_fk_4'],
        ['sb_fk_5', 'sb_fk_6'],
      ]);
      let prevFlag = r.unlockFlag;
      let prevLevel = r.levels[0] - 1;
      FK_EXPEDITIONS.forEach((x, i) => {
        const n = i + 1;
        expect(x.requiresFlag, x.id).toBe(prevFlag);
        expect(x.completeFlag, x.id).toBe(`exp_${x.id}_done`);
        expect(x.introCutscene, x.id).toBe(`cs_fk_exp${n}_intro`);
        expect(x.outroCutscene, x.id).toBe(`cs_fk_exp${n}_outro`);
        expect(x.mainQuest, x.id).toBe(`mq_fk_${n}`);
        expect(x.enemyLevel, x.id).toBeGreaterThan(prevLevel);
        expect(x.enemyLevel, x.id).toBeGreaterThanOrEqual(r.levels[0]);
        expect(x.enemyLevel, x.id).toBeLessThanOrEqual(r.levels[1]);
        expect(text(x.name) && text(x.desc), x.id).toBe(true);
        prevFlag = x.completeFlag;
        prevLevel = x.enemyLevel;
      });
      // an enemy's earliest stage never lies after the warden / boss stage it is summoned in
      for (const e of all) expect(e.minStage ?? 1, e.id).toBeLessThanOrEqual(3);
      expect(DB.enemies.get('fk_reifklinge').minStage).toBe(1);
    });
  });

  // ── hazards, props, boons ────────────────────────────────────────────────────────────────────────────────────────
  describe('frostkrone: hazards, props, boons, modifiers', () => {
    it('defines the five hazards with complete params', () => {
      expect(FK_HAZARDS.map((h) => h.id)).toEqual(HAZARD_IDS);
      for (const h of FK_HAZARDS) {
        expect(GENERIC_HAZARD_SCRIPTS.has(h.script) || /^fk_[a-z_]+$/.test(h.script), `${h.id} script ${h.script}`).toBe(true);
        expect(Object.keys(h.params).length, h.id).toBeGreaterThanOrEqual(5);
        for (const [k, v] of Object.entries(h.params)) expect(Number.isFinite(v), `${h.id}.${k}`).toBe(true);
        expect(text(h.name) && text(h.desc) && text(h.visual), h.id).toBe(true);
        if (h.dtype) expect(DTYPES.has(h.dtype), h.id).toBe(true);
        if (h.status) expect(STATUSES.has(h.status), h.id).toBe(true);
      }
      const byId = new Map(FK_HAZARDS.map((h) => [h.id, h]));
      expect(byId.get('hz_ice_floor')?.script).toBe('fk_ice_floor');
      expect(byId.get('hz_ice_floor')?.params.accelMul).toBeCloseTo(0.3);
      expect(byId.get('hz_ice_floor')?.params.dashDistanceMul).toBeCloseTo(1.4);
      expect(byId.get('hz_frost_aura')?.params.partnerRange).toBe(5);
      expect(byId.get('hz_frost_aura')?.params.partnerRiseMul).toBe(0.5);
      expect(byId.get('hz_frost_aura')?.params.freezeDuration).toBe(1.5);
      expect(byId.get('hz_frost_aura')?.params.soloRiseMul).toBeLessThan(1);
      expect(byId.get('hz_freeze_zone')?.params.warn).toBe(1.5);
      expect(byId.get('hz_freeze_zone')?.params.freezeDuration).toBe(2);
      expect(byId.get('hz_collapsing_ice')?.params.collapseDelay).toBe(1.2);
      expect(byId.get('hz_collapsing_ice')?.params.icicleWarn).toBe(1);
      expect(byId.get('hz_blizzard_gust')?.params.push).toBe(4);
      // every hazard warns at least a second before it hurts or moves a player
      for (const key of ['warn', 'collapseDelay', 'icicleWarn'] as const) {
        for (const h of FK_HAZARDS) {
          const v = h.params[key];
          if (v !== undefined) expect(v, `${h.id}.${key}`).toBeGreaterThanOrEqual(1);
        }
      }
    });

    it('defines the prop list of the brief', () => {
      expect(FK_PROPS.length).toBeGreaterThanOrEqual(16);
      for (const id of BRIEF_PROPS) expect(propIds.has(id), id).toBe(true);
      for (const p of FK_PROPS) {
        expect(p.visual, p.id).toBe(p.id);
        expect(p.region, p.id).toBe('frostkrone');
        expect(p.radius, p.id).toBeGreaterThanOrEqual(0);
        expect(p.tall === true, `${p.id} tall`).toBe(BRIEF_TALL.includes(p.id));
        expect(p.radius === 0, `${p.id} decoration`).toBe(BRIEF_DECOR.includes(p.id));
        expect(p.destructible !== undefined, `${p.id} destructible`).toBe(BRIEF_DESTRUCTIBLE.includes(p.id));
        if (p.destructible) {
          expect(p.destructible.hp, p.id).toBeGreaterThan(0);
          expect(p.radius, `${p.id} must be hittable`).toBeGreaterThan(0);
          if (p.destructible.loot) expect(p.destructible.loot, p.id).toMatch(/^loot_[a-z_]+$/);
        }
      }
      const destructible = FK_PROPS.filter((p) => p.destructible);
      expect(destructible.filter((p) => p.destructible?.loot).length, 'loot props').toBeGreaterThanOrEqual(2);
      expect(destructible.filter((p) => p.destructible?.explodes).length, 'exploding props').toBeGreaterThanOrEqual(1);
      // the frozen and the coffin can never be destroyed by players (narrative rule)
      expect(FK_PROPS.find((p) => p.id === 'fk_frozen_figure')?.destructible).toBeUndefined();
      expect(FK_PROPS.find((p) => p.id === 'fk_ice_coffin')?.destructible).toBeUndefined();
      expect(FK_PROPS.find((p) => p.id === 'fk_ice_coffin')?.tall).toBeUndefined();
    });

    it('defines the brazier interaction of the co-op mechanic', () => {
      const brazier = FK_INTERACTABLES.find((i) => i.id === 'fk_brazier');
      expect(brazier?.holdTime).toBe(1.5);
      expect(brazier?.needsBoth).toBeUndefined();
      for (const i of FK_INTERACTABLES) {
        expect(propIds.has(i.id), `${i.id} has a prop`).toBe(true);
        expect(i.visual, i.id).toBe(i.id);
        expect(text(i.name) && text(i.prompt), i.id).toBe(true);
        expect(i.range, i.id).toBeGreaterThan(i.radius);
      }
    });

    it('defines 6–8 boons with real bundles', () => {
      expect(FK_BOONS.length).toBeGreaterThanOrEqual(6);
      expect(FK_BOONS.length).toBeLessThanOrEqual(8);
      const ids = new Set(FK_BOONS.map((b) => b.id));
      let withAbilityMods = 0;
      for (const b of FK_BOONS) {
        expect(text(b.name) && text(b.desc), b.id).toBe(true);
        expect(iconOk(b.icon), `${b.id} icon ${b.icon}`).toBe(true);
        expect((RARITIES as readonly string[]).includes(b.rarity), b.id).toBe(true);
        const triggers = b.bundle.triggers ?? [];
        const mods = b.bundle.abilityMods ?? [];
        expect(triggers.length + mods.length, `${b.id} must be more than stats`).toBeGreaterThan(0);
        if (mods.length > 0) withAbilityMods++;
        for (const s of b.bundle.stats ?? []) expect(STAT_IDS.has(s.stat), `${b.id} stat ${s.stat}`).toBe(true);
        for (const m of mods) expect(m.ability, b.id).toMatch(/^(tag|slot):[a-z_]+$/);
        for (const t of triggers) {
          expect(t.id, `${b.id} trigger id`).toMatch(new RegExp(`^${b.id}_`));
          expect(t.effects.length, b.id).toBeGreaterThan(0);
          if (t.on === 'onInterval') expect(t.interval, b.id).toBeGreaterThan(0);
          if (t.cond?.targetStatus) expect(STATUSES.has(t.cond.targetStatus), b.id).toBe(true);
        }
        for (const f of b.bundle.flags ?? []) expect(f, b.id).toMatch(/^fk_[a-z0-9_]+$/);
        if (b.duoWith) {
          expect(ids.has(b.duoWith), `${b.id} duoWith`).toBe(true);
          expect(FK_BOONS.find((x) => x.id === b.duoWith)?.duoWith, `${b.id} duo is mutual`).toBe(b.id);
        }
      }
      expect(withAbilityMods, 'boons with ability mods by tag / slot').toBeGreaterThanOrEqual(4);
      expect(unique(FK_BOONS.flatMap((b) => (b.bundle.triggers ?? []).map((t) => t.id ?? '')))).toBe(true);
    });

    it('defines two expedition modifiers', () => {
      expect(FK_MODIFIERS).toHaveLength(2);
      for (const m of FK_MODIFIERS) {
        expect(text(m.name) && text(m.desc), m.id).toBe(true);
        expect(iconOk(m.icon), `${m.id} icon`).toBe(true);
        expect(m.risk, m.id).toBeGreaterThan(0);
        expect(m.risk, m.id).toBeLessThanOrEqual(0.3);
        expect(m.script, m.id).toMatch(/^fk_mod_[a-z_]+$/);
        expect(Object.keys(m.params ?? {}).length, m.id).toBeGreaterThan(0);
        for (const s of m.enemyStats ?? []) expect(STAT_IDS.has(s.stat), m.id).toBe(true);
      }
    });
  });

  // ── texts ────────────────────────────────────────────────────────────────────────────────────────────────────────
  describe('frostkrone: German texts', () => {
    it('are never empty', () => {
      for (const e of all) {
        expect(text(e.name), `${e.id} name`).toBe(true);
        expect(text(e.desc), `${e.id} desc`).toBe(true);
        expect(text(e.weakness), `${e.id} weakness`).toBe(true);
        // bestiary texts: at least two sentences
        expect((e.desc.match(/[.!?…]/g) ?? []).length, `${e.id} desc sentences`).toBeGreaterThanOrEqual(2);
      }
      const r = FK_REGION;
      expect(text(r.name) && text(r.subtitle) && text(r.desc)).toBe(true);
      for (const m of r.mechanics) expect(text(m)).toBe(true);
      for (const z of FK_ZONES) expect(text(z.name), z.id).toBe(true);
    });

    it('never use ASCII substitutes for umlauts in player-facing texts', () => {
      const texts: string[] = [];
      for (const e of all) {
        texts.push(e.name, e.desc, e.weakness, ...e.attacks.map((a) => a.name ?? ''));
      }
      for (const b of bosses) texts.push(b.title, b.lore, ...b.phases.flatMap((p) => [p.name, p.onEnter?.announce ?? '']));
      for (const b of FK_BOONS) texts.push(b.name, b.desc);
      for (const m of FK_MODIFIERS) texts.push(m.name, m.desc);
      for (const h of FK_HAZARDS) texts.push(h.name, h.desc);
      texts.push(FK_REGION.desc, ...FK_REGION.mechanics, ...FK_EXPEDITIONS.flatMap((x) => [x.name, x.desc]));
      for (const t of texts) {
        expect(/\b(fuer|ueber|koennen|waehrend|naechste|zurueck|groesse|schaedigt|Gegnern? erhaelt)\b/i.test(t), t).toBe(false);
      }
    });

    it('say of every hollow that it does not hate but repeats', () => {
      for (const e of all) {
        if (!(e.tags ?? []).includes('hollow')) continue;
        expect(e.desc, e.id).toMatch(/Hohle/);
        expect(e.desc, e.id).toMatch(/hasst|Hass|Groll|wiederholt/);
      }
    });
  });

  // ── documentation ────────────────────────────────────────────────────────────────────────────────────────────────
  describe('frostkrone: docs/regions/frostkrone.md', () => {
    /** Every identifier-like word that appears inside an inline code span of the document. */
    const CODE_WORDS = new Set<string>();
    for (const span of DOC.match(/`[^`\n]+`/g) ?? []) for (const word of span.match(/[A-Za-z0-9_]+/g) ?? []) CODE_WORDS.add(word);
    const mentions = (id: string): boolean => CODE_WORDS.has(id);

    it('has the three required sections', () => {
      for (const h of ['## Engine-Anforderungen', '## Art-Anforderungen', '## Begegnungsdesign']) expect(DOC.includes(h), h).toBe(true);
    });

    it('specifies every attack pattern, library or custom', () => {
      const patterns = new Set(all.flatMap((e) => e.attacks.map((a) => a.pattern)));
      for (const p of patterns) expect(mentions(p), `pattern ${p}`).toBe(true);
    });

    it('documents every attack parameter name of the custom patterns', () => {
      for (const e of all) {
        for (const a of e.attacks) {
          if (!a.pattern.startsWith('fk_')) continue;
          for (const k of Object.keys(a.params)) expect(mentions(k), `${a.id} param ${k}`).toBe(true);
        }
      }
    });

    it('documents every parameter of the library patterns', () => {
      for (const e of all) {
        for (const a of e.attacks) {
          if (a.pattern.startsWith('fk_')) continue;
          for (const k of Object.keys(a.params)) expect(mentions(k), `${a.id} (${a.pattern}) param ${k}`).toBe(true);
        }
      }
    });

    it('specifies every mechanic, phase script, effect script, hazard script and modifier script', () => {
      const ids = new Set<string>();
      for (const b of bosses) {
        for (const ph of b.phases) {
          for (const m of ph.mechanics ?? []) ids.add(m);
          if (ph.onEnter?.script) ids.add(ph.onEnter.script);
          if (ph.arenaState) ids.add(ph.arenaState);
        }
        ids.add(b.arena);
      }
      for (const { op } of collectEffects()) if (op.op === 'script') ids.add(op.id);
      for (const h of FK_HAZARDS) ids.add(h.script);
      for (const m of FK_MODIFIERS) if (m.script) ids.add(m.script);
      for (const b of FK_BOONS) for (const f of b.bundle.flags ?? []) ids.add(f);
      ids.add(FK_REGION.roomGen);
      for (const id of ids) expect(mentions(id), id).toBe(true);
    });

    it('documents every hazard, AI and script parameter', () => {
      for (const h of FK_HAZARDS) for (const k of Object.keys(h.params)) expect(mentions(k), `${h.id} param ${k}`).toBe(true);
      for (const e of all) for (const k of Object.keys(e.ai.params ?? {})) expect(mentions(k), `${e.id} ai param ${k}`).toBe(true);
      for (const m of FK_MODIFIERS) for (const k of Object.keys(m.params ?? {})) expect(mentions(k), `${m.id} param ${k}`).toBe(true);
      for (const { where, op } of collectEffects()) {
        if (op.op === 'script') for (const k of Object.keys(op.args ?? {})) expect(mentions(k), `${where} arg ${k}`).toBe(true);
      }
    });

    it('covers every enemy, prop, hazard, theme and engine tag', () => {
      for (const e of all) expect(mentions(e.id), e.id).toBe(true);
      for (const p of FK_PROPS) expect(mentions(p.id), p.id).toBe(true);
      for (const h of FK_HAZARDS) expect(mentions(h.id), h.id).toBe(true);
      for (const t of THEMES) expect(mentions(t), t).toBe(true);
      for (const w of FK_REGION.weather) expect(mentions(w), w).toBe(true);
      for (const t of ['ice_sure', 'slippery', 'no_cold']) expect(mentions(t), t).toBe(true);
      for (const z of FK_ZONES) for (const t of z.tags) if (t === 'slippery' || t === 'no_cold') expect(mentions(t)).toBe(true);
    });

    it('gives an art brief for every model, prop and bespoke vfx id', () => {
      const art = DOC.slice(DOC.indexOf('## Art-Anforderungen'), DOC.indexOf('## Begegnungsdesign'));
      for (const e of all) expect(art.includes(`\`${e.model}\``), `model ${e.model}`).toBe(true);
      for (const p of FK_PROPS) expect(art.includes(`\`${p.visual}\``), `prop ${p.visual}`).toBe(true);
      const vfx = new Set<string>();
      for (const e of all) for (const a of e.attacks) if (a.vfx) vfx.add(a.vfx);
      for (const b of bosses) for (const ph of b.phases) for (const op of ph.onEnter?.effects ?? []) if (op.op === 'vfx') vfx.add(op.fx);
      for (const { op } of collectEffects()) {
        if (op.op === 'vfx') vfx.add(op.fx);
        if ((op.op === 'damage' || op.op === 'heal') && op.vfx) vfx.add(op.vfx);
        if (op.op === 'script' && typeof op.args?.vfx === 'string') vfx.add(op.args.vfx);
      }
      for (const p of FK_PROJECTILES) vfx.add(p.visual);
      for (const z of FK_ZONES) vfx.add(z.visual);
      for (const h of FK_HAZARDS) vfx.add(h.visual);
      for (const id of vfx) expect(art.includes(`\`${id}\``), `vfx / visual ${id}`).toBe(true);
      // one emissive accent, never soul cyan
      expect(art.includes('#a8d8ff')).toBe(true);
    });

    it('walks through every boss fight in the encounter section', () => {
      const enc = DOC.slice(DOC.indexOf('## Begegnungsdesign'));
      for (const name of ['Frostwyrm', 'Tjark', 'Ylvara']) expect(enc.includes(name), name).toBe(true);
      for (const x of FK_EXPEDITIONS) expect(enc.includes(`\`${x.id}\``), x.id).toBe(true);
    });
  });
}
