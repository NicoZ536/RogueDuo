/**
 * Validation of the whole story data against docs/STORY_BIBLE.md: ids, references, flags and reachability, the main
 * quest chain, quest objectives and rewards, cutscene steps, voice ids, text hygiene, the decisions and the hard
 * style rules of the bible (p1/p2 grammar, the guide's vocabulary, the speaker switch to Liora). The editorial
 * reading (reveal order, voice, consistency) is documented in docs/STORY_INDEX.md.
 */
import { describe, expect, it } from 'vitest';
import { ANIM_IDS } from '../../../../src/data/types';
import type { QuestObjective, RewardDef } from '../../../../src/data/types';
import { HUB_BUILDING_IDS, RARITIES, ROOM_TYPE_NAMES } from '../../../../src/shared/ids';
import {
  ALL_REGION_IDS,
  CHAPTERS,
  DB,
  ENDING_VARIANTS,
  ENGINE_CUTSCENES,
  allRewards,
  allTexts,
  buildExpeditions,
  computeReach,
  cutsceneDialogs,
  dialogClosure,
  enemyExists,
  flagReaders,
  flagSetters,
  speakerKnown,
  speakerShort,
  voicedLines,
  wardenIntroCutscene,
} from './story.testkit';

const expeditions = buildExpeditions();
const reach = computeReach();
const setters = flagSetters();
const readers = flagReaders();
const setFlags = new Set(setters.map((s) => s.flag));

const ITEM_KINDS = ['weapon', 'helm', 'armor', 'gloves', 'boots', 'amulet', 'ring', 'artifact'];
const ENEMY_CATEGORIES = ['swarmer', 'melee', 'armored', 'ranged', 'caster', 'summoner', 'assassin', 'brute', 'support', 'bomber', 'turret', 'miniboss', 'boss'];
const LORE_CATEGORIES = ['dokument', 'erinnerung', 'chronik', 'bossakte', 'tagebuch', 'legende'];
const EMOTIONS = ['neutral', 'angry', 'sad', 'afraid', 'whisper', 'triumphant', 'mocking', 'solemn'];

// ─────────────────────────────────────────────────────────────────────────────
describe('story ids', () => {
  it('registers every story category (importing all packages together does not throw on duplicates)', () => {
    expect(DB.npcs.size).toBe(15);
    expect(DB.storyBeats.size).toBe(42);
    expect(DB.dialogs.size).toBeGreaterThan(300);
    expect(DB.cutscenes.size).toBeGreaterThan(80);
    expect(DB.lore.size).toBeGreaterThanOrEqual(155);
    expect(DB.quests.size).toBeGreaterThan(80);
    expect(DB.events.size).toBeGreaterThanOrEqual(40);
  });

  it('uses the id prefixes of the bible (§0.2) in every category', () => {
    const bad: string[] = [];
    const check = (cat: string, ids: readonly { id: string }[], re: RegExp): void => {
      for (const d of ids) if (!re.test(d.id)) bad.push(`${cat}: ${d.id}`);
    };
    check('dialog', DB.dialogs.all(), /^dlg_[a-z0-9_]+$/);
    check('cutscene', DB.cutscenes.all(), /^cs_[a-z0-9_]+$/);
    check('lore', DB.lore.all(), /^lore_[a-z0-9_]+$/);
    check('beat', DB.storyBeats.all(), /^sb_(fw|al|vr|fk|vw|ab|fi)_[1-6]$/);
    check('quest', DB.quests.all(), /^(mq|sq|cq|bq)_[a-z0-9_]+$/);
    check('event', DB.events.all(), /^ev_(fw|al|vr|fk|vw|ab|fi|any)_[a-z0-9_]+$/);
    check('achievement', DB.achievements.all(), /^ach_[a-z0-9_]+$/);
    check('cosmetic', DB.cosmetics.all(), /^cos_[a-z0-9_]+$/);
    check('npc', DB.npcs.all(), /^npc_[a-z0-9_]+$/);
    expect(bad).toEqual([]);
  });

  it('has no achievement or cosmetic defined twice under different ids (same name)', () => {
    const dup: string[] = [];
    const seen = new Map<string, string>();
    for (const a of DB.achievements.all()) {
      const prev = seen.get('a:' + a.name);
      if (prev) dup.push(`achievement name "${a.name}": ${prev} / ${a.id}`);
      seen.set('a:' + a.name, a.id);
    }
    for (const c of DB.cosmetics.all()) {
      const prev = seen.get('c:' + c.kind + ':' + c.name);
      if (prev) dup.push(`cosmetic name "${c.name}": ${prev} / ${c.id}`);
      seen.set('c:' + c.kind + ':' + c.name, c.id);
    }
    expect(dup).toEqual([]);
  });

  it('contains everything the bible assigns to each region package (§16.1)', () => {
    const missing: string[] = [];
    const need = (ok: boolean, what: string): void => {
      if (!ok) missing.push(what);
    };
    for (const c of CHAPTERS) {
      const bossShort = c.boss.slice(5);
      for (let n = 1; n <= 3; n++) {
        need(DB.cutscenes.has(`cs_${c.k}_exp${n}_intro`), `cs_${c.k}_exp${n}_intro`);
        need(DB.cutscenes.has(`cs_${c.k}_exp${n}_outro`), `cs_${c.k}_exp${n}_outro`);
        need(DB.quests.has(`mq_${c.k}_${n}`), `mq_${c.k}_${n}`);
      }
      for (let n = 1; n <= 6; n++) {
        need(DB.storyBeats.has(`sb_${c.k}_${n}`), `sb_${c.k}_${n}`);
        need(DB.dialogs.has(`dlg_sb_${c.k}_${n}`), `dlg_sb_${c.k}_${n}`);
      }
      for (const id of [`cs_${c.boss}_intro`, `cs_${c.boss}_death`]) need(DB.cutscenes.has(id), id);
      for (const id of [`dlg_${c.boss}_pre`, `dlg_${c.boss}_pre_ng`]) need(DB.dialogs.has(id), id);
      need(DB.lore.has(`lore_boss_${bossShort}`), `lore_boss_${bossShort}`);
      for (const w of c.wardens) {
        need(DB.lore.has(`lore_akte_${speakerShort(w)}`), `lore_akte_${speakerShort(w)}`);
        need(DB.cutscenes.has(wardenIntroCutscene(w)), wardenIntroCutscene(w));
      }
      for (const n of ['01', '02']) need(DB.lore.has(`lore_ng_${c.k}_${n}`), `lore_ng_${c.k}_${n}`);
      need(DB.achievements.has(`ach_${c.k}_siegel`), `ach_${c.k}_siegel`);
      if (c.k !== 'fi') need(DB.dialogs.has(`dlg_ilm_auftrag_${c.k}`), `dlg_ilm_auftrag_${c.k}`);
    }
    const loreCount: Record<string, number> = { fw: 12, al: 12, vr: 13, fk: 13, vw: 13, ab: 12, fi: 13 };
    for (const [k, count] of Object.entries(loreCount))
      for (let i = 1; i <= count; i++) need(DB.lore.has(`lore_${k}_${String(i).padStart(2, '0')}`), `lore_${k}_${String(i).padStart(2, '0')}`);
    for (let i = 1; i <= 15; i++) need(DB.lore.has(`lore_chronik_${String(i).padStart(2, '0')}`), `lore_chronik_${i}`);
    for (let i = 1; i <= 6; i++) need(DB.lore.has(`lore_ng_welt_0${i}`), `lore_ng_welt_0${i}`);
    for (const x of ['11b']) need(DB.lore.has(`lore_chronik_${x}`), `lore_chronik_${x}`);
    for (const x of ['siegel', 'morgengrauen', 'durchlass', 'eins', 'wald', 'glut', 'krone', 'eis', 'name', 'lied']) need(DB.lore.has(`lore_epilog_${x}`), `lore_epilog_${x}`);
    for (const id of ['cs_prolog', 'cs_ending_siegel', 'cs_ending_morgengrauen', 'cs_ending_durchlass', 'cs_ending_eins', 'cs_epilog', 'cs_ngplus_intro']) need(DB.cutscenes.has(id), id);
    for (const id of ['dlg_dec_wald', 'dlg_dec_glut', 'dlg_dec_krone', 'dlg_dec_herold', 'dlg_dec_eis', 'dlg_dec_name', 'dlg_dec_lied', 'dlg_dec_schwelle', 'dlg_ending_siegel', 'dlg_ending_morgengrauen', 'dlg_ending_durchlass', 'dlg_ending_eins', 'dlg_epilog'])
      need(DB.dialogs.has(id), id);
    expect(missing).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('story references', () => {
  it('resolves every dialog, cutscene, lore, beat, quest, npc and event reference', () => {
    const bad: string[] = [];
    const need = (ok: boolean, what: string): void => {
      if (!ok) bad.push(what);
    };
    for (const d of DB.dialogs.all())
      for (const c of d.choices ?? []) if (c.next) need(DB.dialogs.has(c.next), `dialog ${d.id}: next ${c.next}`);
    for (const c of DB.cutscenes.all()) for (const id of cutsceneDialogs(c)) need(DB.dialogs.has(id), `cutscene ${c.id}: dialog ${id}`);
    for (const n of DB.npcs.all()) for (const ref of n.dialogs) need(DB.dialogs.has(ref.id), `npc ${n.id}: dialog ${ref.id}`);
    for (const b of DB.storyBeats.all()) {
      if (b.cutscene) need(DB.cutscenes.has(b.cutscene), `beat ${b.id}: cutscene ${b.cutscene}`);
      if (b.dialog) need(DB.dialogs.has(b.dialog), `beat ${b.id}: dialog ${b.dialog}`);
      if (b.npc) need(DB.npcs.has(b.npc), `beat ${b.id}: npc ${b.npc}`);
      for (const l of b.lore ?? []) need(DB.lore.has(l), `beat ${b.id}: lore ${l}`);
      need(ALL_REGION_IDS.includes(b.region), `beat ${b.id}: region ${b.region}`);
      need(b.staging.length > 0, `beat ${b.id}: staging`);
    }
    for (const q of DB.quests.all()) {
      if (q.giver) need(DB.npcs.has(q.giver), `quest ${q.id}: giver ${q.giver}`);
      if (q.completeDialog) need(DB.dialogs.has(q.completeDialog), `quest ${q.id}: completeDialog ${q.completeDialog}`);
      if (q.requiresQuest) need(DB.quests.has(q.requiresQuest), `quest ${q.id}: requiresQuest ${q.requiresQuest}`);
      if (q.region) need(ALL_REGION_IDS.includes(q.region), `quest ${q.id}: region ${q.region}`);
    }
    for (const e of DB.events.all()) if (e.region) need(ALL_REGION_IDS.includes(e.region), `event ${e.id}: region ${e.region}`);
    for (const l of DB.lore.all()) {
      if (l.region) need(ALL_REGION_IDS.includes(l.region), `lore ${l.id}: region ${l.region}`);
      need(LORE_CATEGORIES.includes(l.category), `lore ${l.id}: category ${l.category}`);
    }
    for (const x of expeditions) {
      need(DB.quests.has(x.mainQuest), `expedition ${x.id}: mainQuest ${x.mainQuest}`);
      for (const b of x.storyBeats) need(DB.storyBeats.has(b), `expedition ${x.id}: beat ${b}`);
      if (x.introCutscene) need(DB.cutscenes.has(x.introCutscene), `expedition ${x.id}: intro ${x.introCutscene}`);
      if (x.outroCutscene) need(DB.cutscenes.has(x.outroCutscene), `expedition ${x.id}: outro ${x.outroCutscene}`);
      for (const v of x.outroVariants) need(DB.cutscenes.has(v.cutscene), `expedition ${x.id}: outro variant ${v.cutscene}`);
    }
    for (const v of ENDING_VARIANTS) need(DB.cutscenes.has(v.cutscene), `ending variant ${v.cutscene}`);
    for (const id of ENGINE_CUTSCENES) need(DB.cutscenes.has(id), `engine cutscene ${id}`);
    for (const b of DB.hubBuildings.all()) need(DB.npcs.has(b.npc), `hub building ${b.id}: npc ${b.npc}`);
    expect(bad).toEqual([]);
  });

  it('wires the cutscenes and beats of registered enemies and regions to existing story ids', () => {
    const bad: string[] = [];
    for (const e of DB.enemies.all()) {
      if (e.introCutscene && !DB.cutscenes.has(e.introCutscene)) bad.push(`${e.id}: introCutscene ${e.introCutscene}`);
      if (e.introDialog && !DB.dialogs.has(e.introDialog)) bad.push(`${e.id}: introDialog ${e.introDialog}`);
      if (e.id.includes('_mb_') && e.introCutscene && e.introCutscene !== wardenIntroCutscene(e.id)) bad.push(`${e.id}: introCutscene ${e.introCutscene} breaks the convention`);
      if ('phases' in e) {
        if (e.deathCutscene && !DB.cutscenes.has(e.deathCutscene)) bad.push(`${e.id}: deathCutscene ${e.deathCutscene}`);
        for (const p of e.phases) if (p.onEnter?.cutscene && !DB.cutscenes.has(p.onEnter.cutscene)) bad.push(`${e.id}: phase cutscene ${p.onEnter.cutscene}`);
      }
    }
    for (const c of CHAPTERS) {
      const boss = DB.enemies.find(c.boss);
      if (!boss || !('phases' in boss)) continue;
      if (boss.introCutscene !== `cs_${c.boss}_intro`) bad.push(`${c.boss}: introCutscene`);
      if (boss.deathCutscene !== `cs_${c.boss}_death`) bad.push(`${c.boss}: deathCutscene`);
    }
    expect(bad).toEqual([]);
  });

  it('references every story beat from exactly one expedition, two per expedition in bible order', () => {
    const owners = new Map<string, string[]>();
    for (const x of expeditions) {
      expect(x.storyBeats, x.id).toEqual([`sb_${x.k}_${2 * x.n - 1}`, `sb_${x.k}_${2 * x.n}`]);
      for (const b of x.storyBeats) owners.set(b, [...(owners.get(b) ?? []), x.id]);
    }
    for (const b of DB.storyBeats.all()) {
      expect(owners.get(b.id), b.id).toHaveLength(1);
      expect(b.region, b.id).toBe(CHAPTERS.find((c) => b.id.startsWith(`sb_${c.k}_`))?.region);
    }
  });

  it('never plays a dialog twice: a dialog is owned by one beat or by cutscenes, not both', () => {
    const bad: string[] = [];
    const inCutscenes = new Map<string, string>();
    for (const c of DB.cutscenes.all()) for (const id of cutsceneDialogs(c)) for (const d of dialogClosure(id)) inCutscenes.set(d, c.id);
    const beatDialogs = new Map<string, string>();
    for (const b of DB.storyBeats.all()) {
      if (!b.dialog) continue;
      if (beatDialogs.has(b.dialog)) bad.push(`dialog ${b.dialog} is used by ${beatDialogs.get(b.dialog)} and ${b.id}`);
      beatDialogs.set(b.dialog, b.id);
      if (inCutscenes.has(b.dialog)) bad.push(`beat ${b.id}: dialog ${b.dialog} is also played by cutscene ${inCutscenes.get(b.dialog)}`);
    }
    // A cutscene never plays the same dialog in two steps, and no dialog is a step of two different cutscenes.
    const stepOwner = new Map<string, string>();
    for (const c of DB.cutscenes.all()) {
      const ids = cutsceneDialogs(c);
      if (new Set(ids).size !== ids.length) bad.push(`cutscene ${c.id} plays a dialog twice`);
      for (const id of new Set(ids)) {
        const owner = stepOwner.get(id);
        // (the short version of a death scene may ask the question of the full one again)
        if (owner && DB.cutscenes.get(owner).repeatWith !== c.id && c.repeatWith !== owner) bad.push(`dialog ${id} is a step of ${stepOwner.get(id)} and ${c.id}`);
        stepOwner.set(id, c.id);
      }
    }
    // A quest hand-in dialog is not at the same time a hub dialog of an NPC (it would play on talk and on hand-in).
    const npcDialogs = new Set(DB.npcs.all().flatMap((n) => n.dialogs.map((d) => d.id)));
    for (const q of DB.quests.all()) if (q.completeDialog && npcDialogs.has(q.completeDialog)) bad.push(`quest ${q.id}: completeDialog ${q.completeDialog} is also an NPC dialog`);
    expect(bad).toEqual([]);
  });

  it('keeps after-boss scenes out of story rooms: sb_<k>_6 is staging only, the boss death cutscene plays dlg_sb_<k>_6', () => {
    const bad: string[] = [];
    for (const c of CHAPTERS) {
      const beat = DB.storyBeats.get(`sb_${c.k}_6`);
      if (beat.dialog || beat.cutscene || beat.npc) bad.push(`${beat.id} must not stage a dialog, cutscene or NPC (beats cannot follow the boss)`);
      if ((beat.lore ?? []).length || (beat.setFlags ?? []).length) bad.push(`${beat.id} must not hand out lore or flags before the boss`);
      const death = DB.cutscenes.get(`cs_${c.boss}_death`);
      const played = new Set(cutsceneDialogs(death).flatMap((id) => [...dialogClosure(id)]));
      if (!played.has(`dlg_sb_${c.k}_6`)) bad.push(`cs_${c.boss}_death does not play dlg_sb_${c.k}_6`);
      // The decision must come first: the after-scene reacts to it.
      const steps = cutsceneDialogs(death);
      const dec = steps.findIndex((id) => id.startsWith('dlg_dec_'));
      if (dec >= 0 && steps.indexOf(`dlg_sb_${c.k}_6`) >= 0 && c.k !== 'fi' && steps.indexOf(`dlg_sb_${c.k}_6`) < dec) bad.push(`cs_${c.boss}_death plays dlg_sb_${c.k}_6 before the decision`);
    }
    expect(bad).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('story flags and reachability', () => {
  it('sets every flag that is required somewhere', () => {
    const missing = readers.filter((r) => !setFlags.has(r.flag)).map((r) => `${r.flag} ← ${r.where}`);
    expect(missing).toEqual([]);
  });

  it('can actually reach every required flag from a new game (no circular gates)', () => {
    const unreachable = [...new Set(readers.filter((r) => !reach.flags.has(r.flag)).map((r) => `${r.flag} ← ${r.where}`))];
    expect(unreachable).toEqual([]);
  });

  it('uses only flag names of the bible conventions (§15)', () => {
    const re = /^(exp_[a-z]{2}_exp[1-3]_done|boss_[a-z_]+_dead|seal_[1-7]_restored|region_[a-z_]+_unlocked|ngplus_unlocked|story_[a-z0-9_]+|key_(geleit|zeugin|vers)|decision_[a-z]+_[a-z]+|ending_(siegel|morgengrauen|durchlass|eins)|durchlass_bereit)$/;
    const bad = [...new Set([...setters, ...readers].filter((u) => !re.test(u.flag)).map((u) => `${u.flag} (${u.where})`))];
    expect(bad).toEqual([]);
  });

  it('reaches every dialog through an NPC, a beat, a cutscene, a choice or a quest hand-in', () => {
    const orphans = DB.dialogs.all().map((d) => d.id).filter((id) => !reach.dialogs.has(id));
    expect(orphans).toEqual([]);
  });

  it('reaches every cutscene through an expedition, a beat, an enemy or the documented engine hooks', () => {
    const orphans = DB.cutscenes.all().map((c) => c.id).filter((id) => !reach.cutscenes.has(id));
    expect(orphans).toEqual([]);
  });

  it('reaches every event room and every lore entry, and can complete every quest and achievement', () => {
    expect(DB.events.all().map((e) => e.id).filter((id) => !reach.events.has(id)), 'events').toEqual([]);
    expect(DB.lore.all().map((l) => l.id).filter((id) => !reach.lore.has(id)), 'lore').toEqual([]);
    expect(DB.quests.all().map((q) => q.id).filter((id) => !reach.questsDone.has(id)), 'quests').toEqual([]);
    expect(DB.achievements.all().map((a) => a.id).filter((id) => !reach.achievements.has(id)), 'achievements').toEqual([]);
  });

  // lore entries: sources.test.ts
  it('hands out every cosmetic somewhere', () => {
    const granted = new Set(allRewards().flatMap((r) => r.reward.cosmetics ?? []));
    const START_COSMETICS = ['cos_banner_saumwacht'];
    // bought in the legacy tree: flag cosmetic_<kind>_<name>
    for (const t of DB.talentTrees.all().filter((x) => x.pool === 'permanent')) {
      for (const n of t.nodes) for (const f of n.atRank1?.flags ?? []) if (f.startsWith('cosmetic_')) START_COSMETICS.push(`cos_${f.slice('cosmetic_'.length)}`);
    }
    const neverGranted = DB.cosmetics.all().map((c) => c.id).filter((id) => !granted.has(id) && !START_COSMETICS.includes(id));
    expect(neverGranted, 'cosmetics no reward grants').toEqual([]);
    expect(DB.cosmetics.all().map((c) => c.id).filter((id) => !reach.cosmetics.has(id) && !START_COSMETICS.includes(id)), 'cosmetics out of reach').toEqual([]);
  });

  it('resolves every hub dialog entry and keeps `once` reactions ahead of the repeatable loops', () => {
    for (const n of DB.npcs.all()) {
      let loopSeen = false;
      for (const ref of n.dialogs) {
        expect(DB.dialogs.has(ref.id), `${n.id} → ${ref.id}`).toBe(true);
        const unconditionalLoop = !ref.once && !ref.requiresFlag && !ref.notFlag;
        expect(loopSeen && true, `${n.id}: ${ref.id} is listed after an unconditional loop and can never play`).toBe(false);
        if (unconditionalLoop) loopSeen = true;
      }
    }
  });

  it('plays the intended dialog for the talk objective of every seal quest (gate: exp_<k>_exp3_done)', () => {
    for (const c of CHAPTERS) {
      const q = DB.quests.get(`mq_${c.k}_3`);
      const talk = q.objectives.find((o): o is Extract<QuestObjective, { t: 'talk' }> => o.t === 'talk');
      if (!talk) continue;
      // Flags that are certainly set when the seal expedition ends and the quest is not handed in yet.
      const state = new Set<string>();
      for (const p of CHAPTERS) {
        if (p.seal < c.seal) {
          state.add(`seal_${p.seal}_restored`);
          state.add(`region_${p.region}_unlocked`);
        }
        if (p.seal <= c.seal) {
          state.add(`region_${p.region}_unlocked`);
          for (let n = 1; n <= 3; n++) state.add(`exp_${p.k}_exp${n}_done`);
        }
      }
      const npc = DB.npcs.get(talk.npc);
      // Worst case: no optional `once` dialog was heard before, only the first-contact intro.
      const first = npc.dialogs.find((ref) => !ref.id.endsWith('_intro') && (!ref.requiresFlag || state.has(ref.requiresFlag)) && !(ref.notFlag && state.has(ref.notFlag)));
      expect(first?.requiresFlag, `${q.id}: talking to ${talk.npc} plays ${first?.id}`).toBe(`exp_${c.k}_exp3_done`);
      expect(q.completeDialog === first?.id, `${q.id}: completeDialog would repeat ${first?.id}`).toBe(false);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('main quest chain', () => {
  it('has one main quest per expedition, in order, each requiring its predecessor', () => {
    let lastOrder = -Infinity;
    let prevQuest: string | undefined;
    for (const x of expeditions) {
      const c = CHAPTERS.find((ch) => ch.k === x.k)!;
      const q = DB.quests.get(`mq_${x.k}_${x.n}`);
      expect(x.mainQuest, x.id).toBe(q.id);
      expect(q.kind, q.id).toBe('main');
      expect(q.region, q.id).toBe(c.region);
      expect(q.repeatable ?? false, q.id).toBe(false);
      expect(q.order, `${q.id} order`).toBeGreaterThan(lastOrder);
      lastOrder = q.order as number;
      const exp = q.objectives.find((o) => o.t === 'expedition');
      expect(exp && exp.t === 'expedition' ? exp.expedition : undefined, `${q.id} expedition objective`).toBe(x.id);
      if (x.n < 3) {
        const kill = q.objectives.find((o) => o.t === 'kill');
        expect(kill && kill.t === 'kill' ? kill.enemy : undefined, `${q.id} kill objective`).toBe(c.wardens[x.n - 1]);
      } else {
        const boss = q.objectives.find((o) => o.t === 'boss');
        expect(boss && boss.t === 'boss' ? boss.boss : undefined, `${q.id} boss objective`).toBe(c.boss);
      }
      if (prevQuest) {
        const gate = q.requiresQuest === prevQuest || (q.requiresFlag !== undefined && (DB.quests.get(prevQuest).completeFlags ?? []).concat(`exp_${prevQuest.slice(3, 5)}_exp${prevQuest.slice(-1)}_done`).includes(q.requiresFlag));
        expect(gate, `${q.id} must require ${prevQuest} (requiresQuest or a flag it sets)`).toBe(true);
      } else {
        expect(q.requiresFlag, q.id).toBeUndefined();
      }
      expect(x.completeFlag, x.id).toBe(`exp_${x.id}_done`);
      prevQuest = q.id;
    }
    expect(DB.quests.all().filter((q) => q.kind === 'main')).toHaveLength(21);
  });

  it('lets every seal quest set its seal, its boss flag and unlock the next region', () => {
    CHAPTERS.forEach((c, i) => {
      const q = DB.quests.get(`mq_${c.k}_3`);
      const flags = q.completeFlags ?? [];
      expect(flags, q.id).toContain(`seal_${c.seal}_restored`);
      expect(flags, q.id).toContain(`boss_${c.boss.slice(5)}_dead`);
      const next = CHAPTERS[i + 1];
      expect(flags, q.id).toContain(next ? `region_${next.region}_unlocked` : 'ngplus_unlocked');
      expect(q.rewards.lore ?? [], q.id).toContain(`lore_boss_${c.boss.slice(5)}`);
      expect(q.rewards.characterPoints, q.id).toBe(1);
      expect(q.rewards.coopPoints, q.id).toBe(1);
      const region = DB.regions.find(c.region);
      if (region && i > 0) expect(region.unlockFlag, c.region).toBe(`region_${c.region}_unlocked`);
    });
    expect(expeditions.find((x) => x.id === 'fi_exp1')?.requiresFlag).toBe('story_ilm_gestanden');
  });

  it('opens the whole campaign from a new game', () => {
    expect(expeditions.map((x) => x.id).filter((id) => !reach.expeditions.has(id))).toEqual([]);
    for (const e of ['ending_siegel', 'ending_morgengrauen', 'ending_durchlass', 'ending_eins', 'ngplus_unlocked', 'durchlass_bereit']) expect(reach.flags.has(e), e).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('quest objectives and rewards', () => {
  const objectiveProblems = (where: string, o: QuestObjective): string[] => {
    const bad: string[] = [];
    const count = (n: number | undefined): void => {
      if (n !== undefined && !(Number.isInteger(n) && n > 0)) bad.push(`${where}: count ${n}`);
    };
    const region = (r: string | undefined): void => {
      if (r !== undefined && !ALL_REGION_IDS.includes(r)) bad.push(`${where}: region ${r}`);
    };
    switch (o.t) {
      case 'kill':
        if (o.enemy && !enemyExists(o.enemy)) bad.push(`${where}: enemy ${o.enemy}`);
        if (o.category && !ENEMY_CATEGORIES.includes(o.category)) bad.push(`${where}: category ${o.category}`);
        if (!o.enemy && !o.category && !o.elite && !o.region) bad.push(`${where}: kill objective without target`);
        region(o.region);
        count(o.count);
        break;
      case 'boss':
        if (!CHAPTERS.some((c) => c.boss === o.boss)) bad.push(`${where}: boss ${o.boss}`);
        break;
      case 'expedition':
        if (o.expedition && !expeditions.some((x) => x.id === o.expedition)) bad.push(`${where}: expedition ${o.expedition}`);
        region(o.region);
        count(o.count);
        if (o.minDifficulty !== undefined && !(o.minDifficulty >= 1 && o.minDifficulty <= 4)) bad.push(`${where}: minDifficulty ${o.minDifficulty}`);
        if (o.underMinutes !== undefined && !(o.underMinutes > 0)) bad.push(`${where}: underMinutes`);
        break;
      case 'room':
        if (!(o.roomType in ROOM_TYPE_NAMES)) bad.push(`${where}: roomType ${o.roomType}`);
        region(o.region);
        count(o.count);
        break;
      case 'lore':
        for (const id of o.ids ?? []) if (!DB.lore.has(id)) bad.push(`${where}: lore ${id}`);
        if (!o.ids && o.count === undefined) bad.push(`${where}: lore objective without ids or count`);
        if (o.count !== undefined && o.count > DB.lore.size) bad.push(`${where}: lore count ${o.count} exceeds the catalogue`);
        count(o.count);
        break;
      case 'talk':
        if (!DB.npcs.has(o.npc)) bad.push(`${where}: npc ${o.npc}`);
        break;
      case 'synergy':
        if (o.synergy && DB.synergies.size > 0 && !DB.synergies.has(o.synergy)) bad.push(`${where}: synergy ${o.synergy}`);
        count(o.count);
        break;
      case 'hub': {
        if (!HUB_BUILDING_IDS.includes(o.building)) bad.push(`${where}: building ${o.building}`);
        const b = DB.hubBuildings.find(o.building);
        if (b && !b.levels.some((lv) => lv.level === o.level)) bad.push(`${where}: ${o.building} has no level ${o.level}`);
        break;
      }
      case 'flag':
        if (!setFlags.has(o.flag)) bad.push(`${where}: flag ${o.flag} is never set`);
        if (!o.text) bad.push(`${where}: flag objective needs a text`);
        break;
      case 'loot':
        if (!RARITIES.includes(o.rarity)) bad.push(`${where}: rarity ${o.rarity}`);
        count(o.count);
        break;
      case 'event':
        if (!DB.events.has(o.event)) bad.push(`${where}: event ${o.event}`);
        break;
      case 'revive':
      case 'craft':
      case 'soulAct':
        count(o.count);
        break;
      default:
        bad.push(`${where}: unknown objective kind ${(o as { t: string }).t}`);
    }
    return bad;
  };

  it('uses valid objective kinds and existing ids in every quest and achievement', () => {
    const bad: string[] = [];
    for (const q of DB.quests.all()) {
      if (q.objectives.length === 0) bad.push(`quest ${q.id}: no objectives`);
      if (!['main', 'side', 'coop', 'bounty'].includes(q.kind)) bad.push(`quest ${q.id}: kind ${q.kind}`);
      const prefix = { main: 'mq_', side: 'sq_', coop: 'cq_', bounty: 'bq_' }[q.kind];
      if (!q.id.startsWith(prefix)) bad.push(`quest ${q.id}: kind ${q.kind} does not match the id prefix`);
      if (q.kind === 'bounty' && !q.repeatable) bad.push(`quest ${q.id}: bounties are repeatable`);
      q.objectives.forEach((o, i) => bad.push(...objectiveProblems(`quest ${q.id} objective ${i + 1}`, o)));
    }
    for (const a of DB.achievements.all()) bad.push(...objectiveProblems(`achievement ${a.id}`, a.objective));
    expect(bad).toEqual([]);
  });

  it('rewards only existing materials, artifacts, uniques, consumables, cosmetics and lore', () => {
    const bad: string[] = [];
    const check = (where: string, r: RewardDef): void => {
      for (const [k, v] of Object.entries({ gold: r.gold, xp: r.xp, soulShards: r.soulShards, talentPoints: r.talentPoints, characterPoints: r.characterPoints, coopPoints: r.coopPoints }))
        if (v !== undefined && !(Number.isInteger(v) && v > 0)) bad.push(`${where}: ${k} ${v}`);
      for (const [id, n] of Object.entries(r.materials ?? {})) {
        if (!DB.materials.has(id)) bad.push(`${where}: material ${id}`);
        if (!(n > 0)) bad.push(`${where}: material ${id} amount ${n}`);
      }
      for (const [id, n] of Object.entries(r.consumables ?? {})) {
        if (!DB.consumables.has(id)) bad.push(`${where}: consumable ${id}`);
        if (!(n > 0)) bad.push(`${where}: consumable ${id} amount ${n}`);
      }
      for (const it of r.items ?? []) {
        if (!RARITIES.includes(it.rarity)) bad.push(`${where}: item rarity ${it.rarity}`);
        if (it.kind && !ITEM_KINDS.includes(it.kind)) bad.push(`${where}: item kind ${it.kind}`);
        if (it.unique && !DB.uniques.has(it.unique)) bad.push(`${where}: unique ${it.unique}`);
        if (it.artifact && !DB.artifacts.has(it.artifact)) bad.push(`${where}: artifact ${it.artifact}`);
        if (it.artifact && DB.artifacts.has(it.artifact) && DB.artifacts.get(it.artifact).rarity !== it.rarity) bad.push(`${where}: artifact ${it.artifact} is ${DB.artifacts.get(it.artifact).rarity}, reward says ${it.rarity}`);
      }
      for (const id of r.cosmetics ?? []) if (!DB.cosmetics.has(id)) bad.push(`${where}: cosmetic ${id}`);
      for (const id of r.lore ?? []) if (!DB.lore.has(id)) bad.push(`${where}: lore ${id}`);
    };
    for (const { where, reward } of allRewards()) check(where, reward);
    expect(bad).toEqual([]);
  });

  it('builds every event room from 2–4 options with weighted outcomes', () => {
    const bad: string[] = [];
    for (const e of DB.events.all()) {
      if (e.options.length < 2 || e.options.length > 4) bad.push(`${e.id}: ${e.options.length} options`);
      if (!e.staging) bad.push(`${e.id}: staging`);
      let unconditional = 0;
      e.options.forEach((o, i) => {
        if (!o.requiresFlag) unconditional++;
        if (o.outcomes.length < 1) bad.push(`${e.id} option ${i + 1}: no outcome`);
        for (const oc of o.outcomes) {
          if (!(oc.weight > 0)) bad.push(`${e.id} option ${i + 1}: weight ${oc.weight}`);
          if (oc.curse && !DB.modifiers.has(oc.curse)) bad.push(`${e.id} option ${i + 1}: curse ${oc.curse}`);
          if (oc.hpCostPct !== undefined && !(oc.hpCostPct > 0 && oc.hpCostPct < 1)) bad.push(`${e.id} option ${i + 1}: hpCostPct ${oc.hpCostPct}`);
          if (oc.goldCost !== undefined && !(oc.goldCost > 0)) bad.push(`${e.id} option ${i + 1}: goldCost`);
        }
      });
      if (unconditional < 2) bad.push(`${e.id}: fewer than two options without a flag`);
    }
    expect(bad).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('cutscenes', () => {
  const STEP_KINDS = ['letterbox', 'camera', 'dialog', 'line', 'title', 'vfx', 'shake', 'fade', 'wait', 'music', 'sfx', 'anim', 'env'];

  it('are built from well-formed steps', () => {
    const bad: string[] = [];
    for (const c of DB.cutscenes.all()) {
      if (!c.skippable) bad.push(`${c.id}: must be skippable`);
      if (c.steps.length === 0) bad.push(`${c.id}: no steps`);
      let box = false;
      c.steps.forEach((s, i) => {
        const at = `${c.id} step ${i + 1} (${s.t})`;
        if (!STEP_KINDS.includes(s.t)) bad.push(`${at}: unknown step type`);
        const pos = (p: { x: number; y: number } | { tag: string }): void => {
          if ('tag' in p ? !p.tag : !(Number.isFinite(p.x) && Number.isFinite(p.y))) bad.push(`${at}: target`);
        };
        switch (s.t) {
          case 'letterbox':
            box = s.on;
            break;
          case 'camera':
            pos(s.to);
            // dur 0 is a hard cut (used to frame the first shot); negative or missing is an error.
            if (!(s.dur >= 0)) bad.push(`${at}: dur ${s.dur}`);
            if (s.zoom !== undefined && !(s.zoom > 0)) bad.push(`${at}: zoom ${s.zoom}`);
            break;
          case 'dialog':
            if (!DB.dialogs.has(s.id)) bad.push(`${at}: dialog ${s.id}`);
            break;
          case 'line':
            if (!speakerKnown(s.speaker)) bad.push(`${at}: speaker ${s.speaker}`);
            if (s.dur !== undefined && !(s.dur > 0)) bad.push(`${at}: dur ${s.dur}`);
            break;
          case 'title':
          case 'wait':
            if (!(s.dur > 0)) bad.push(`${at}: dur ${s.dur}`);
            break;
          case 'fade':
            // fade with dur 0 = hard cut to black/white/clear (opening frames).
            if (!(s.dur >= 0)) bad.push(`${at}: dur ${s.dur}`);
            break;
          case 'shake':
            if (!(s.dur > 0) || !(s.amount > 0)) bad.push(`${at}: dur ${s.dur} amount ${s.amount}`);
            break;
          case 'vfx':
            pos(s.at);
            if (!/^fx_[a-z0-9_]+$/.test(s.fx)) bad.push(`${at}: fx ${s.fx} (convention fx_*)`);
            if (s.scale !== undefined && !(s.scale > 0)) bad.push(`${at}: scale`);
            break;
          case 'music':
            // The cutscene player routes by prefix (src/audio/conventions.ts categoryOf): ambient_* goes to the ambience bus.
            if (!/^(music|ambient)_[a-z0-9_]+$/.test(s.id)) bad.push(`${at}: id ${s.id}`);
            break;
          case 'sfx':
            if (!/^(sfx|ambient|ui)_[a-z0-9_]+$/.test(s.id)) bad.push(`${at}: id ${s.id}`);
            break;
          case 'anim':
            if (!s.tag) bad.push(`${at}: tag`);
            if (!(ANIM_IDS as readonly string[]).includes(s.anim)) bad.push(`${at}: anim ${s.anim}`);
            break;
          case 'env':
            if (!/^[a-z][a-z0-9_]*$/.test(s.change)) bad.push(`${at}: change ${s.change}`);
            break;
        }
      });
      if (box) bad.push(`${c.id}: letterbox is left on`);
      const last = [...c.steps].reverse().find((s) => s.t === 'fade');
      // Cutscenes that hand back to gameplay (expedition, boss and warden intros, beat stagings) must end clear;
      // outros, death scenes and the frame scenes hand over to a loading screen / the next scene and may end black.
      const handsOver = /(_outro|_death)$|^cs_(ending_|epilog|prolog|ngplus_intro)/.test(c.id);
      if (last && last.t === 'fade' && last.to !== 'clear' && !handsOver) bad.push(`${c.id}: ends faded to ${last.to}`);
    }
    expect(bad).toEqual([]);
  });

  it('keep to the length limits of the bible (§14.1): intro/outro ≤ 45 s, boss and warden intros ≤ 25 s', () => {
    const bad: string[] = [];
    for (const c of DB.cutscenes.all()) {
      let dur = 0;
      for (const s of c.steps) {
        if (s.t === 'wait' || s.t === 'title' || s.t === 'fade' || s.t === 'camera') dur += s.dur;
        if (s.t === 'line') dur += s.dur ?? Math.max(2, s.text.length / 14);
      }
      const limit = /^cs_[a-z]{2}_exp[1-3]_(intro|outro)$/.test(c.id) ? 45 : /_intro$/.test(c.id) && /^cs_(boss|[a-z]{2}_mb)_/.test(c.id) ? 25 : undefined;
      if (limit !== undefined && dur > limit + 0.01) bad.push(`${c.id}: ${dur.toFixed(1)} s > ${limit} s`);
    }
    expect(bad).toEqual([]);
  });

  it('show title cards only at chapter starts, for boss and warden names, in the prologue and the epilogue', () => {
    const allowed = /^cs_([a-z]{2}_exp1_intro|boss_[a-z_]+_intro|[a-z]{2}_mb_[a-z_]+_intro|prolog|epilog|ngplus_intro)$/;
    const bad = DB.cutscenes.all().filter((c) => c.steps.some((s) => s.t === 'title') && !allowed.test(c.id)).map((c) => c.id);
    expect(bad).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('voice ids', () => {
  const lines = voicedLines();

  it('gives every spoken line a unique voice id of the form voice_<speaker>_<owner>_<nn>', () => {
    const bad: string[] = [];
    const seen = new Map<string, string>();
    for (const l of lines) {
      const at = `${l.owner} line ${l.position}`;
      if (!speakerKnown(l.speaker)) bad.push(`${at}: unknown speaker ${l.speaker}`);
      if (l.position > 99) bad.push(`${at}: more than 99 lines`);
      const expected = `voice_${speakerShort(l.speaker)}_${l.owner}_${String(l.position).padStart(2, '0')}`;
      if (l.voice !== expected) bad.push(`${at}: voice ${l.voice} should be ${expected}`);
      if (l.voice) {
        if (seen.has(l.voice)) bad.push(`${at}: voice ${l.voice} already used by ${seen.get(l.voice)}`);
        seen.set(l.voice, at);
      }
    }
    expect(bad).toEqual([]);
  });

  it('uses only valid emotions and gives every dialog lines or choices', () => {
    const bad: string[] = [];
    for (const d of DB.dialogs.all()) {
      if (d.lines.length === 0 && (d.choices ?? []).length === 0) bad.push(`${d.id}: empty dialog`);
      for (const l of d.lines) if (l.emotion && !EMOTIONS.includes(l.emotion)) bad.push(`${d.id}: emotion ${l.emotion}`);
    }
    expect(bad).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('text hygiene', () => {
  const texts = allTexts();

  it('has no empty strings, placeholders or markup leftovers', () => {
    const bad: string[] = [];
    for (const t of texts) {
      if (t.text.trim().length === 0) bad.push(`${t.where}: empty`);
      if (t.text !== t.text.trim()) bad.push(`${t.where}: leading/trailing whitespace`);
      if (/\b(TODO|FIXME|XXX|TBD|Lorem|ipsum|Platzhalter|placeholder)\b/i.test(t.text)) bad.push(`${t.where}: placeholder`);
      if (/undefined|\[object|\{\{|\}\}|\$\{|<[a-z/]|\\n| {2,}|\t/.test(t.text)) bad.push(`${t.where}: markup/format leftover`);
    }
    expect(bad).toEqual([]);
  });

  it('writes German with umlauts and ß, not transliterated', () => {
    const stems =
      /(fuer|ueber|fuenf|muess|koenn|koenig|waechter|hueter|gruen|schoen|zurueck|frueh|spaet|naechst|maedchen|gefuehl|glueck|stueck|bruecke|muede|wuerd|haett|waere|moecht|moeglich|erzaehl|zaehl|traeg|oeffn|loesch|fluester|schoessling|wueste|duenn|truemmer|hoeren|gehoer|\btuer|strasse|draussen|ausser|heisst|weiss\b|\bgross|\bfuss\b|suess|schliess|aelter|aeltest|aehnlich|laeng|naemlich|voellig|goett|\bboese|hoehe|kuehl|saeule|traene|waehrend|spuer|fuehr|fuehl|ruecken|stuetz|schuetz|nuetz|kuenftig|natuerlich|jaehr|staerk|schwaech|\bhaelt|faellt|laesst|traeum|raeum|baeum|haeuser|maenner|vaeter|muetter|toechter|soehne|schluessel|tuerme|kaelte|waerme|naehe|spaeher)/i;
    const bad = texts.filter((t) => !/voiceProfile$/.test(t.where) && stems.test(t.text)).map((t) => `${t.where}: ${t.text.match(stems)?.[0]} in "${t.text.slice(0, 60)}"`);
    expect(bad).toEqual([]);
  });

  it('contains no English sentences', () => {
    const english = /\b(the|and|with|you|your|this|that|have|were|from|they|their|which|would|should|of|is|are|it|for|not)\b/g;
    const bad: string[] = [];
    for (const t of texts) {
      const hits = t.text.match(english) ?? [];
      if (hits.length >= 2) bad.push(`${t.where}: ${hits.join(' ')} in "${t.text.slice(0, 60)}"`);
    }
    expect(bad).toEqual([]);
  });

  it('uses typographic quotes, the ellipsis character and spaced en dashes (§14.1.8)', () => {
    const bad: string[] = [];
    for (const t of texts) {
      if (t.text.includes('"')) bad.push(`${t.where}: straight double quote`);
      if (/\.\.\./.test(t.text)) bad.push(`${t.where}: three dots instead of …`);
      if (/\s-\s/.test(t.text) || /\s--\s/.test(t.text)) bad.push(`${t.where}: hyphen used as dash`);
      if (/[„“]/.test(t.text)) {
        const open = (t.text.match(/„/g) ?? []).length;
        const close = (t.text.match(/“/g) ?? []).length;
        if (open !== close) bad.push(`${t.where}: unbalanced quotes (${open} „ / ${close} “)`);
      }
      if (/[”»«]/.test(t.text)) bad.push(`${t.where}: foreign quote character`);
    }
    expect(bad).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('decisions (bible §6, §7.1)', () => {
  interface Decision {
    nr: string;
    dialog: string;
    /** Where the decision is anchored so that it cannot be missed. */
    anchor: { cutscene?: string; beat?: string; npc?: string };
    options: string[][];
  }
  const DECISIONS: Decision[] = [
    { nr: 'D1', dialog: 'dlg_dec_wald', anchor: { cutscene: 'cs_boss_waldhueter_death' }, options: [['decision_wald_welken', 'key_geleit'], ['decision_wald_bewahren']] },
    { nr: 'D2', dialog: 'dlg_dec_glut', anchor: { cutscene: 'cs_boss_malgrath_death' }, options: [['decision_glut_loeschen', 'key_geleit'], ['decision_glut_hueten']] },
    { nr: 'D3', dialog: 'dlg_dec_krone', anchor: { cutscene: 'cs_boss_letzter_koenig_death' }, options: [['decision_krone_wahrheit', 'key_zeugin'], ['decision_krone_legende']] },
    { nr: 'D4', dialog: 'dlg_dec_eis', anchor: { cutscene: 'cs_boss_ylvara_death' }, options: [['decision_eis_tauen', 'key_zeugin', 'story_tauherz'], ['decision_eis_bewahren']] },
    { nr: 'D5', dialog: 'dlg_dec_name', anchor: { cutscene: 'cs_boss_sandverschlinger_death' }, options: [['decision_name_nennen', 'key_vers'], ['decision_name_verwehen']] },
    { nr: 'D6', dialog: 'dlg_dec_lied', anchor: { cutscene: 'cs_boss_stimme_der_leere_death' }, options: [['decision_lied_schweigen', 'key_vers'], ['decision_lied_weitersingen']] },
    { nr: 'D7', dialog: 'dlg_sb_al_3', anchor: { beat: 'sb_al_3' }, options: [['decision_maren_verschweigen'], ['decision_maren_verraten']] },
    { nr: 'D8', dialog: 'dlg_dec_herold', anchor: { cutscene: 'cs_vr_exp3_outro' }, options: [['decision_herold_entlassen'], ['decision_herold_dienst']] },
    { nr: 'D9', dialog: 'dlg_ysolde_tauherz', anchor: { npc: 'npc_ysolde' }, options: [['decision_tauherz_ysolde', 'story_tauherz_entschieden'], ['decision_tauherz_behalten', 'story_tauherz_entschieden']] },
    { nr: 'D10', dialog: 'dlg_sb_ab_1', anchor: { beat: 'sb_ab_1' }, options: [['decision_chor_antworten', 'story_chor_vertraut'], ['decision_chor_schweigen']] },
    { nr: 'D11', dialog: 'dlg_ilm_gestaendnis', anchor: { npc: 'npc_ilm' }, options: [['decision_ilm_vergeben', 'story_ilm_gestanden'], ['decision_ilm_verstossen', 'story_ilm_gestanden']] },
    {
      nr: 'D12',
      dialog: 'dlg_dec_schwelle',
      anchor: { cutscene: 'cs_boss_nharos_death' },
      options: [['decision_schwelle_tragen', 'ending_siegel'], ['decision_schwelle_oeffnen', 'ending_morgengrauen'], ['decision_schwelle_aufreissen', 'ending_durchlass'], ['decision_schwelle_eins', 'ending_eins']],
    },
  ];

  /** Flags one choice sets, including what the dialog it continues into sets unconditionally. */
  const choiceFlags = (dialogId: string, index: number): string[] => {
    const d = DB.dialogs.get(dialogId);
    const c = (d.choices ?? [])[index]!;
    return [...(d.setFlags ?? []), ...(c.setFlags ?? []), ...(c.reward?.flags ?? []), ...((c.next && DB.dialogs.find(c.next)?.setFlags) || [])];
  };

  /** The dialog inside the closure of `start` whose choices are the decision. */
  const findDecisionDialog = (dec: Decision): string | undefined =>
    [...dialogClosure(dec.dialog)].find((id) => {
      const choices = DB.dialogs.get(id).choices ?? [];
      return dec.options.every((flags) => choices.some((_, i) => flags.every((f) => choiceFlags(id, i).includes(f))));
    });

  it('exist, set one flag set per option and sit where they cannot be missed', () => {
    for (const dec of DECISIONS) {
      expect(DB.dialogs.has(dec.dialog), `${dec.nr} ${dec.dialog}`).toBe(true);
      const holder = findDecisionDialog(dec);
      expect(holder, `${dec.nr}: no dialog below ${dec.dialog} offers all options with their flags`).toBeDefined();
      const choices = DB.dialogs.get(holder as string).choices ?? [];
      // No option sets the decision flag of another option.
      dec.options.forEach((flags, oi) => {
        const idx = choices.findIndex((_, i) => flags.every((f) => choiceFlags(holder as string, i).includes(f)));
        const others = dec.options.filter((_, j) => j !== oi).map((o) => o[0] as string);
        for (const o of others) expect(choiceFlags(holder as string, idx), `${dec.nr} option ${flags[0]}`).not.toContain(o);
        expect(choices[idx]?.text.length, `${dec.nr} option ${flags[0]} text`).toBeGreaterThan(0);
      });
      if (dec.anchor.cutscene) {
        const played = new Set(cutsceneDialogs(DB.cutscenes.get(dec.anchor.cutscene)).flatMap((id) => [...dialogClosure(id)]));
        expect(played.has(holder as string), `${dec.nr}: ${dec.anchor.cutscene} must play ${holder}`).toBe(true);
      }
      if (dec.anchor.beat) expect(dialogClosure(DB.storyBeats.get(dec.anchor.beat).dialog ?? '').has(holder as string), `${dec.nr}: beat ${dec.anchor.beat}`).toBe(true);
      if (dec.anchor.npc) expect(DB.npcs.get(dec.anchor.npc).dialogs.some((ref) => dialogClosure(ref.id).has(holder as string)), `${dec.nr}: npc ${dec.anchor.npc}`).toBe(true);
    }
  });

  it('follow the bible for the last choice: gates and endings (§7.1)', () => {
    const choices = DB.dialogs.get('dlg_dec_schwelle').choices ?? [];
    const byFlag = (f: string) => choices.find((c) => (c.setFlags ?? []).includes(f));
    expect(choices).toHaveLength(4);
    expect(byFlag('ending_siegel')?.requiresFlag).toBeUndefined();
    expect(byFlag('ending_durchlass')?.requiresFlag).toBeUndefined();
    expect(byFlag('ending_morgengrauen')?.requiresFlag).toBe('durchlass_bereit');
    expect(byFlag('ending_eins')?.requiresFlag).toBe('story_chor_vertraut');
    for (const e of ['siegel', 'morgengrauen', 'durchlass', 'eins']) {
      expect(byFlag(`ending_${e}`)?.next, e).toBe(`dlg_ending_${e}`);
      expect(DB.lore.get(`lore_epilog_${e}`).unlockFlag, e).toBe(`ending_${e}`);
      expect(ENDING_VARIANTS.find((v) => v.flag === `ending_${e}`)?.cutscene).toBe(`cs_ending_${e}`);
    }
    const third = DB.quests.get('sq_dritter_weg');
    expect(third.completeFlags).toContain('durchlass_bereit');
    expect(third.requiresFlag).toBe('story_ilm_gestanden');
    expect(third.objectives.map((o) => (o.t === 'flag' ? o.flag : o.t)).sort()).toEqual(['key_geleit', 'key_vers', 'key_zeugin', 'story_glied_geschmiedet']);
  });

  it('have at least one later consequence for every option', () => {
    const bad: string[] = [];
    for (const dec of DECISIONS) {
      const holder = findDecisionDialog(dec);
      for (const flags of dec.options) {
        const flag = flags[0] as string;
        const later = readers.filter((r) => r.flag === flag && !r.where.startsWith(`dialog ${holder} `));
        // D12: every option is paired with its ending flag, which carries the consequences.
        const viaEnding = dec.nr === 'D12' && readers.some((r) => r.flag === flags[1] && !r.where.startsWith(`dialog ${holder} `));
        if (later.length === 0 && !viaEnding) bad.push(`${dec.nr}: nothing reads ${flag}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('give every key of the third way two sources (§6)', () => {
    for (const key of ['key_geleit', 'key_zeugin', 'key_vers']) expect(setters.filter((s) => s.flag === key), key).toHaveLength(2);
    expect(setters.filter((s) => s.flag === 'story_glied_geschmiedet').map((s) => s.where)).toEqual(['dialog dlg_brannok_glied']);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('style rules of the bible (§0.3, §4.2, §14)', () => {
  const lines = voicedLines();

  it('keeps p1/p2 to at most two lines of at most eight words per dialog or cutscene', () => {
    const bad: string[] = [];
    const perOwner = new Map<string, number>();
    for (const l of lines) {
      if (l.speaker !== 'p1' && l.speaker !== 'p2') continue;
      perOwner.set(l.owner, (perOwner.get(l.owner) ?? 0) + 1);
      if (l.text.split(/\s+/).length > 8) bad.push(`${l.owner}: "${l.text}"`);
    }
    for (const [owner, n] of perOwner) if (n > 2) bad.push(`${owner}: ${n} player lines`);
    expect(bad).toEqual([]);
  });

  it('lets the guide say „gehen“, never „tot“ or „sterben“', () => {
    const bad = lines
      .filter((l) => (l.speaker === 'npc_laternenkind' || l.speaker === 'npc_liora') && /\b(tot|tote[nm]?|sterben|stirbt|starb|gestorben)\b/i.test(l.text))
      .map((l) => `${l.owner}: ${l.text}`);
    expect(bad).toEqual([]);
  });

  it('switches the guide to npc_liora only from sb_fk_6 on (story_liora_erkannt)', () => {
    const early = ['fw', 'al', 'vr'];
    const bad = lines
      .filter((l) => l.speaker === 'npc_liora' && early.some((k) => l.owner.includes(`_${k}_`) || l.owner.endsWith(`_${k}`)))
      .map((l) => l.owner);
    expect([...new Set(bad)]).toEqual([]);
    const lk = lines.filter((l) => l.speaker === 'npc_laternenkind' && /_(vw|ab|fi)_/.test(l.owner)).map((l) => l.owner);
    expect([...new Set(lk)]).toEqual([]);
  });

  it('opens each chapter reaction when the seal expedition ends and closes it with the next chapter', () => {
    const order = CHAPTERS.map((c) => c.k);
    for (const n of DB.npcs.all())
      for (const ref of n.dialogs) {
        const m = /^dlg_[a-z]+_nach_([a-z]{2})$/.exec(ref.id);
        if (!m) continue;
        const k = m[1] as string;
        expect(ref.requiresFlag, ref.id).toBe(`exp_${k}_exp3_done`);
        const next = order[order.indexOf(k) + 1];
        expect(ref.notFlag, ref.id).toBe(next && next !== 'fi' ? `exp_${next}_exp1_done` : undefined);
        expect(ref.once, ref.id).toBe(true);
      }
  });
});
