/**
 * Account-wide progression trees.
 *
 *  - 'character' (pool 'character'): the general tree every class shares, paid with soul-rank points
 *    (1 per soul rank, ≈ 99 at rank 100). Four wings — Körper (x 0–1), Geist (x 2–3), Jagd (x 5–6), Seele (x 7–8) —
 *    branch off the centre column (x 4) and meet again in the capstone. Only generic stats, `slot:` / `tag:`
 *    ability mods and class-agnostic triggers: every node works for all six classes.
 *  - 'permanent' (pool 'permanent'): permanent unlocks bought with Seelenscherben. `cost` = shards per rank;
 *    it never drops along a prerequisite chain.
 *
 * Conventions used by both trees (details + exact engine behaviour: docs/classes/character-trees.md)
 *  - Triggers of multi-rank nodes live in `perRank`: the build compiler scales their effect magnitudes
 *    (coeff, flat, pct*, amount, seconds, buff stat values) by the rank. Chance, icd, interval, durations,
 *    radii and conditions never scale. `descValues` list the scaled number for every rank.
 *  - Flags ending in `_+<n>` are counters: every source (× rank) adds <n>; read them with `flagCount`.
 *  - Every flag / script id used here is declared in PROGRESSION_FLAGS / PROGRESSION_SCRIPTS (checked by
 *    tests/unit/data/progression-trees.test.ts).
 */
import { DB } from '../../registry';
import type { EffectOp, StatId, StatMod, TalentKind, TalentNode, TalentTreeDef, TriggerDef, TriggerEvent } from '../../types';

// ── builders ─────────────────────────────────────────────────────────────────
const add = (stat: StatId, value: number): StatMod => ({ stat, op: 'add', value });
const inc = (stat: StatId, value: number): StatMod => ({ stat, op: 'inc', value });
const more = (stat: StatId, value: number): StatMod => ({ stat, op: 'more', value });

/** descValues of a value that grows linearly with the rank: [per, 2·per, …, n·per]. */
const ranks = (n: number, per: number): number[] => Array.from({ length: n }, (_, i) => Math.round(per * (i + 1) * 1000) / 1000);
/** descValues of a value that is the same on every rank. */
const same = (n: number, value: number): number[] => Array.from({ length: n }, () => value);

type TrigOpts = Pick<TriggerDef, 'cond' | 'chance' | 'icd' | 'interval'>;
/** Trigger with a stable id (internal cooldowns and everyNth counters need one). */
const trig = (id: string, on: TriggerEvent, effects: EffectOp[], opts: TrigOpts = {}): TriggerDef => ({ id, on, ...opts, effects });

function node(
  id: string,
  name: string,
  kind: TalentKind,
  maxRank: number,
  x: number,
  y: number,
  icon: string,
  desc: string,
  descValues: Record<string, number[]>,
  rest: Partial<TalentNode> = {},
): TalentNode {
  return { id, name, desc, descValues, icon, kind, maxRank, pos: { x, y }, ...rest };
}

// ─────────────────────────────────────────────────────────────────────────────
// Engine requirements (machine-readable; prose in docs/classes/character-trees.md)
// ─────────────────────────────────────────────────────────────────────────────

export interface ProgressionFlagSpec {
  /** Which layer implements the flag. */
  reader: 'sim' | 'meta' | 'sim+ui' | 'meta+ui';
  /**
   * How the two players' flag counts combine in co-op: 'player' = only the owner is affected,
   * 'team_sum' = counts of both players add up, 'team_max' = the higher count applies to the shared run.
   */
  scope: 'player' | 'team_sum' | 'team_max';
  /** Numbers the implementation needs (per flag count where the flag is a `_+<n>` counter). */
  params?: Record<string, number>;
}

export const PROGRESSION_FLAGS: Record<string, ProgressionFlagSpec> = {
  // character tree
  'bleedout_time_+5': { reader: 'sim', scope: 'player', params: { seconds: 5 } },
  cheat_death_per_room: { reader: 'sim', scope: 'player', params: { hp: 1, invulnerable: 2 } },
  reveal_room_secrets: { reader: 'sim+ui', scope: 'team_max' },
  soul_overflow_to_ult: { reader: 'sim', scope: 'player', params: { ratio: 0.5 } },
  // permanent tree
  'inventory_capacity_+20': { reader: 'meta', scope: 'player', params: { slots: 20 } },
  'elixir_slot_+1': { reader: 'meta+ui', scope: 'player', params: { slots: 1 } },
  potion_refill_on_elite: { reader: 'sim', scope: 'player', params: { charges: 1, perRoom: 1 } },
  // team_sum: both players' unlocks add up; the co-op tree's share of this flag is counted once (sim: coop/teamflags)
  'revive_token_+1': { reader: 'sim', scope: 'team_sum', params: { tokens: 1 } },
  'revive_hp_+10': { reader: 'sim', scope: 'player', params: { pctMaxHp: 0.1 } },
  'rest_heal_+15': { reader: 'sim', scope: 'player', params: { pctMaxHp: 0.15 } },
  'start_shards_+25': { reader: 'sim', scope: 'team_sum', params: { shards: 25 } },
  'map_reveal_layers_+1': { reader: 'sim+ui', scope: 'team_max', params: { layers: 1 } },
  'merchant_discount_+5': { reader: 'sim', scope: 'player', params: { pct: 0.05 } },
  'merchant_offers_+1': { reader: 'sim', scope: 'team_max', params: { offers: 1 } },
  'shrine_reroll_+1': { reader: 'sim+ui', scope: 'player', params: { rerolls: 1 } },
  'start_boon_+1': { reader: 'sim', scope: 'player', params: { boons: 1 } },
  'boon_options_+1': { reader: 'sim+ui', scope: 'player', params: { options: 1 } },
  'shard_conversion_+10': { reader: 'meta', scope: 'player', params: { pct: 0.1 } },
  cosmetic_title_scherbensammler: { reader: 'meta', scope: 'player' },
  cosmetic_aura_seelenflamme: { reader: 'meta', scope: 'player' },
  cosmetic_trail_sternenspur: { reader: 'meta', scope: 'player' },
  cosmetic_banner_ewiger_pakt: { reader: 'meta', scope: 'player' },
};

/** Effect scripts (`{ op: 'script', id }`) the sim's effect-script registry must provide, with their arg names. */
export const PROGRESSION_SCRIPTS: Record<string, { args: string[] }> = {
  char_momentum: { args: ['buff', 'maxStacks', 'power', 'moveSpeed', 'minSpeed', 'idleReset'] },
};

// ─────────────────────────────────────────────────────────────────────────────
// Character tree — 53 nodes
// ─────────────────────────────────────────────────────────────────────────────

const characterNodes: TalentNode[] = [
  // ── Zentrum (x 4): shared spine, gated by points spent anywhere in the tree ──
  node('chr_erwachte_seele', 'Erwachte Seele', 'passive', 1, 4, 0, 'soul:soul',
    'Deine Seele erwacht: +{v} % maximales Leben und +{v2} % Erfahrung.', { v: [3], v2: [3] },
    { perRank: { stats: [inc('maxHp', 0.03), add('xpGain', 0.03)] } }),
  node('chr_gefestigtes_band', 'Gefestigtes Band', 'coop', 1, 4, 3, 'link:soul',
    'Im Kampf heilt dich das Seelenband alle 5 s um {v} % deines maximalen Lebens. Steht dein Partner höchstens 8 m entfernt, wird auch er geheilt und ihr erhaltet {v2} Seelenenergie.',
    { v: [1.5], v2: [1] },
    {
      requires: ['chr_erwachte_seele'], requiredPoints: 6,
      atRank1: {
        triggers: [
          trig('chr_t_band_nah', 'onInterval', [{ op: 'heal', pctMaxHp: 0.015, target: 'allies' }, { op: 'soulEnergy', amount: 1 }], { interval: 5, cond: { partnerWithin: 8 } }),
          trig('chr_t_band_fern', 'onInterval', [{ op: 'heal', pctMaxHp: 0.015, target: 'self' }], { interval: 5, cond: { partnerBeyond: 8 } }),
        ],
      },
    }),
  node('chr_seelenecho', 'Seelenecho', 'mechanic', 2, 4, 5, 'spiral:soul',
    'Dein Ultimate gewährt euch {v} Seelenenergie. Löst du einen Seelenakt aus, erhältst du {v2} Ultimate-Ladung.', { v: ranks(2, 6), v2: ranks(2, 6) },
    {
      requires: ['chr_gefestigtes_band'], requiredPoints: 15,
      perRank: {
        triggers: [
          trig('chr_t_echo_ult', 'onUltimate', [{ op: 'soulEnergy', amount: 6 }]),
          trig('chr_t_echo_akt', 'onSoulAct', [{ op: 'ultCharge', amount: 6, target: 'self' }]),
        ],
      },
    }),
  node('chr_taenzelnde_seele', 'Tänzelnde Seele', 'mechanic', 2, 4, 7, 'footsteps:soul',
    '+{v} % Ausweichchance. Weichst du einem Treffer aus, bewegst du dich 2 s lang {v2} % schneller.', { v: ranks(2, 2), v2: same(2, 12) },
    {
      requires: ['chr_seelenecho'], requiredPoints: 25,
      perRank: { stats: [add('dodge', 0.02)] },
      atRank1: { triggers: [trig('chr_t_taenzelnd', 'onDodge', [{ op: 'buff', id: 'chr_taenzelnd', name: 'Tänzelnde Seele', stats: [add('moveSpeed', 0.12)], duration: 2, target: 'self', icon: 'footsteps:soul' }])] },
    }),
  node('chr_ewige_seele', 'Ewige Seele', 'mastery', 10, 4, 9, 'eclipse:soul',
    'Die Flügel deiner Seele vereinen sich: +{v} % Schaden und +{v2} % maximales Leben.', { v: ranks(10, 1), v2: ranks(10, 1) },
    {
      requires: ['chr_herz_des_kolosses', 'chr_zeitschuld', 'chr_rastloser_jaeger', 'chr_ueberstroemende_seele'], requiresAny: true, requiredPoints: 45,
      perRank: { stats: [add('power', 0.01), inc('maxHp', 0.01)] },
    }),

  // ── Körper (x 0–1): survival, potions, revive resilience ──
  node('chr_zaehigkeit', 'Zähigkeit', 'passive', 5, 1, 1, 'heart:blood',
    '+{v} % maximales Leben.', { v: ranks(5, 2) },
    { requires: ['chr_erwachte_seele'], perRank: { stats: [inc('maxHp', 0.02)] } }),
  node('chr_dicke_haut', 'Dicke Haut', 'passive', 3, 0, 2, 'armor_up:physical',
    '+{v} Rüstung und +{v2} % auf alle Resistenzen.', { v: ranks(3, 4), v2: ranks(3, 1) },
    { requires: ['chr_zaehigkeit'], perRank: { stats: [add('armor', 4), add('resAll', 0.01)] } }),
  node('chr_trankkunde', 'Trankkunde', 'passive', 3, 1, 2, 'potion:blood',
    'Tränke wirken {v} % stärker. Auf Rang 3 entfernt ein Trank außerdem {v2} negative Effekte.', { v: ranks(3, 8), v2: same(3, 2) },
    {
      requires: ['chr_zaehigkeit'],
      perRank: { stats: [add('potionPower', 0.08)] },
      atMax: { triggers: [trig('chr_t_trankkunde', 'onPotion', [{ op: 'cleanse', target: 'self', count: 2 }])] },
    }),
  node('chr_splitterhaut', 'Splitterhaut', 'mechanic', 3, 0, 3, 'shard:soul',
    'Sammelst du eine Lebens- oder Seelenkugel ein, erhältst du 6 s lang einen Schild in Höhe von {v} % deines maximalen Lebens.', { v: ranks(3, 2) },
    { requires: ['chr_dicke_haut'], perRank: { triggers: [trig('chr_t_splitterhaut', 'onPickup', [{ op: 'shield', pctMaxHp: 0.02, duration: 6, target: 'self' }])] } }),
  node('chr_zweiter_atem', 'Zweiter Atem', 'mechanic', 3, 1, 3, 'regen:blood',
    'Fällst du unter 30 % Leben, heilst du dich sofort um {v} % deines maximalen Lebens (Abklingzeit {v2} s).', { v: ranks(3, 6), v2: same(3, 45) },
    { requires: ['chr_trankkunde'], perRank: { triggers: [trig('chr_t_zweiter_atem', 'onLowHp', [{ op: 'heal', pctMaxHp: 0.06, target: 'self' }], { cond: { hpBelow: 0.3 }, icd: 45 })] } }),
  node('chr_standhaft', 'Standhaft', 'branch', 1, 0, 4, 'barrier:physical',
    'Erleidest du Schaden, verringert sich dein erlittener Schaden 4 s lang um {v} % (Abklingzeit 10 s). Zusätzlich +{v2} % maximales Leben.', { v: [10], v2: [3] },
    {
      requires: ['chr_splitterhaut', 'chr_zweiter_atem'], requiresAny: true, exclusiveGroup: 'chr_x_haltung',
      atRank1: {
        stats: [inc('maxHp', 0.03)],
        triggers: [trig('chr_t_standhaft', 'onDamaged', [{ op: 'buff', id: 'chr_standhaft', name: 'Standhaft', stats: [more('damageTaken', -0.1)], duration: 4, target: 'self', icon: 'barrier:physical' }], { icd: 10 })],
      },
    }),
  node('chr_blutzoll', 'Blutzoll', 'branch', 1, 1, 4, 'blood:blood',
    '+{v} % Lebensraub. Besiegst du einen Gegner, heilst du dich um {v2} % deines maximalen Lebens.', { v: [1.5], v2: [1.5] },
    {
      requires: ['chr_splitterhaut', 'chr_zweiter_atem'], requiresAny: true, exclusiveGroup: 'chr_x_haltung',
      atRank1: { stats: [add('lifesteal', 0.015)], triggers: [trig('chr_t_blutzoll', 'onKill', [{ op: 'heal', pctMaxHp: 0.015, target: 'self' }])] },
    }),
  node('chr_eiserner_wille', 'Eiserner Wille', 'passive', 3, 0, 5, 'rock:physical',
    '+{v} % Widerstand gegen Kontrolleffekte. Auf Rang 3 wirst du unter 30 % Leben 4 s lang unaufhaltsam (Abklingzeit {v2} s).', { v: ranks(3, 8), v2: same(3, 30) },
    {
      requires: ['chr_standhaft', 'chr_blutzoll'], requiresAny: true,
      perRank: { stats: [add('ccResist', 0.08)] },
      atMax: { triggers: [trig('chr_t_eiserner_wille', 'onLowHp', [{ op: 'status', status: 'unstoppable', duration: 4, target: 'self' }], { cond: { hpBelow: 0.3 }, icd: 30 })] },
    }),
  node('chr_geteilter_schluck', 'Geteilter Schluck', 'coop', 2, 1, 5, 'chalice:blood',
    'Trinkst du einen Trank, wird dein Partner in 10 m Umkreis um {v} % seines maximalen Lebens geheilt. Ist er weiter entfernt oder kämpfst du allein, erhältst du stattdessen 6 s lang einen Schild in Höhe von {v2} % deines maximalen Lebens.',
    { v: ranks(2, 8), v2: ranks(2, 5) },
    {
      requires: ['chr_standhaft', 'chr_blutzoll', 'chr_wogen_der_macht'], requiresAny: true,
      perRank: {
        triggers: [
          trig('chr_t_schluck_partner', 'onPotion', [{ op: 'heal', pctMaxHp: 0.08, target: 'partner' }], { cond: { partnerWithin: 10 } }),
          trig('chr_t_schluck_solo', 'onPotion', [{ op: 'shield', pctMaxHp: 0.05, duration: 6, target: 'self' }], { cond: { partnerBeyond: 10 } }),
        ],
      },
    }),
  node('chr_rettende_hand', 'Rettende Hand', 'coop', 3, 1, 6, 'revive:holy',
    'Du belebst {v} % schneller wieder, und dein eigenes Ausbluten dauert {v2} s länger. Nach jeder Wiederbelebung erhaltet ihr beide 5 s lang einen Schild in Höhe von 10 % des maximalen Lebens.',
    { v: ranks(3, 10), v2: ranks(3, 5) },
    {
      requires: ['chr_eiserner_wille', 'chr_geteilter_schluck'], requiresAny: true,
      perRank: { stats: [add('reviveSpeed', 0.1)], flags: ['bleedout_time_+5'] },
      atRank1: { triggers: [trig('chr_t_rettende_hand', 'onRevive', [{ op: 'shield', pctMaxHp: 0.1, duration: 5, target: 'allies' }])] },
    }),
  node('chr_lebensquell', 'Lebensquell', 'mastery', 5, 1, 7, 'heal:blood',
    '+{v} % erhaltene Heilung und +{v2} % maximales Leben.', { v: ranks(5, 2), v2: ranks(5, 1) },
    { requires: ['chr_rettende_hand'], requiredPoints: 20, perRank: { stats: [add('healTaken', 0.02), inc('maxHp', 0.01)] } }),
  node('chr_herz_des_kolosses', 'Herz des Kolosses', 'keystone', 1, 1, 8, 'golem:blood',
    'Einmal pro Raum überlebst du einen tödlichen Treffer mit 1 Leben und bist danach 2 s lang unverwundbar. Dafür ist jede Heilung, die du erhältst, um {v} % verringert.', { v: [20] },
    { requires: ['chr_lebensquell'], requiredPoints: 30, cost: 3, atRank1: { flags: ['cheat_death_per_room'], stats: [more('healTaken', -0.2)] } }),

  // ── Geist (x 2–3): cooldowns, resources, ultimate ──
  node('chr_klarer_geist', 'Klarer Geist', 'passive', 5, 3, 1, 'hourglass:arcane',
    '+{v} % Abklingzeitverringerung.', { v: ranks(5, 1.5) },
    { requires: ['chr_erwachte_seele'], perRank: { stats: [add('cdr', 0.015)] } }),
  node('chr_innere_quelle', 'Innere Quelle', 'passive', 3, 2, 2, 'drop:arcane',
    '+{v} % maximale Ressource und +{v2} % Ressourcenregeneration.', { v: ranks(3, 5), v2: ranks(3, 5) },
    { requires: ['chr_klarer_geist'], perRank: { stats: [inc('resourceMax', 0.05), inc('resourceRegen', 0.05)] } }),
  node('chr_flinke_finger', 'Flinke Finger', 'passive', 3, 3, 2, 'hand:arcane',
    '+{v} % Wirktempo und +{v2} % Angriffstempo.', { v: ranks(3, 3), v2: ranks(3, 2) },
    { requires: ['chr_klarer_geist'], perRank: { stats: [add('castSpeed', 0.03), add('attackSpeed', 0.02)] } }),
  node('chr_ruhe_vor_dem_sturm', 'Ruhe vor dem Sturm', 'mechanic', 2, 2, 3, 'storm:arcane',
    'Zu Beginn jedes Raums erhältst du {v} % deiner maximalen Ressource und {v2} Ultimate-Ladung.', { v: ranks(2, 15), v2: ranks(2, 4) },
    {
      requires: ['chr_innere_quelle', 'chr_trankkunde'], requiresAny: true,
      perRank: { triggers: [trig('chr_t_ruhe', 'onRoomStart', [{ op: 'resource', pct: 0.15, target: 'self' }, { op: 'ultCharge', amount: 4, target: 'self' }])] },
    }),
  node('chr_widerhall', 'Widerhall', 'mod', 3, 3, 3, 'bell:arcane',
    'Jede 4. Fähigkeit, die du wirkst, verkürzt die laufenden Abklingzeiten deiner Fähigkeiten um {v} s.', { v: ranks(3, 0.5) },
    { requires: ['chr_flinke_finger'], perRank: { triggers: [trig('chr_t_widerhall', 'onCast', [{ op: 'cooldown', seconds: 0.5 }], { cond: { everyNth: 4 } })] } }),
  node('chr_wogen_der_macht', 'Wogen der Macht', 'branch', 1, 2, 4, 'wave:arcane',
    'Die Abklingzeiten deiner Fähigkeiten sind um {v} % kürzer, dafür kosten sie {v2} % mehr Ressource.', { v: [10], v2: [15] },
    {
      requires: ['chr_ruhe_vor_dem_sturm', 'chr_widerhall'], requiresAny: true, exclusiveGroup: 'chr_x_fokus',
      atRank1: { abilityMods: [{ ability: 'slot:skill', param: 'cooldown', op: 'more', value: -0.1 }, { ability: 'slot:skill', param: 'cost', op: 'more', value: 0.15 }] },
    }),
  node('chr_geistige_disziplin', 'Geistige Disziplin', 'branch', 1, 3, 4, 'focus:arcane',
    'Deine Fähigkeiten kosten {v} % weniger Ressource, und Grundangriffe erzeugen pro Treffer {v2} zusätzliche Ressource.', { v: [15], v2: [1] },
    {
      requires: ['chr_ruhe_vor_dem_sturm', 'chr_widerhall'], requiresAny: true, exclusiveGroup: 'chr_x_fokus',
      atRank1: { abilityMods: [{ ability: 'slot:skill', param: 'cost', op: 'more', value: -0.15 }], stats: [add('resourceOnHit', 1)] },
    }),
  node('chr_ueberladung', 'Überladung', 'branch', 1, 2, 5, 'energy:arcane',
    'Nach deinem Ultimate erhältst du 8 s lang +{v} % Angriffs- und Wirktempo und sofort {v2} % deiner maximalen Ressource.', { v: [20], v2: [50] },
    {
      requires: ['chr_wogen_der_macht', 'chr_geistige_disziplin'], requiresAny: true, exclusiveGroup: 'chr_x_ultimate',
      atRank1: {
        triggers: [trig('chr_t_ueberladung', 'onUltimate', [
          { op: 'buff', id: 'chr_ueberladung', name: 'Überladung', stats: [add('attackSpeed', 0.2), add('castSpeed', 0.2)], duration: 8, target: 'self', icon: 'energy:arcane' },
          { op: 'resource', pct: 0.5, target: 'self' },
        ])],
      },
    }),
  node('chr_sternenstunde', 'Sternenstunde', 'branch', 1, 3, 5, 'star:arcane',
    'Dein Ultimate lädt {v} % schneller. Besiegst du einen Elitegegner, erhältst du {v2} Ultimate-Ladung.', { v: [12], v2: [8] },
    {
      requires: ['chr_wogen_der_macht', 'chr_geistige_disziplin'], requiresAny: true, exclusiveGroup: 'chr_x_ultimate',
      atRank1: { stats: [add('ultCharge', 0.12)], triggers: [trig('chr_t_sternenstunde', 'onEliteKill', [{ op: 'ultCharge', amount: 8, target: 'self' }])] },
    }),
  node('chr_zeitdehnung', 'Zeitdehnung', 'mechanic', 2, 3, 6, 'time:arcane',
    'Dein Ultimate verkürzt die laufenden Abklingzeiten deiner Fähigkeiten um {v} %.', { v: ranks(2, 25) },
    {
      requires: ['chr_ueberladung', 'chr_sternenstunde', 'chr_seelenecho'], requiresAny: true,
      perRank: { triggers: [trig('chr_t_zeitdehnung', 'onUltimate', [{ op: 'cooldown', pct: 0.25 }])] },
    }),
  node('chr_arkane_schaerfe', 'Arkane Schärfe', 'mastery', 5, 3, 7, 'rune3:arcane',
    '+{v} % Fähigkeitsschaden und +{v2} % Ultimate-Schaden.', { v: ranks(5, 1.5), v2: ranks(5, 3) },
    { requires: ['chr_zeitdehnung'], requiredPoints: 20, perRank: { stats: [add('dmgSkill', 0.015), add('dmgUltimate', 0.03)] } }),
  node('chr_zeitschuld', 'Zeitschuld', 'keystone', 1, 3, 8, 'eclipse:arcane',
    'Jede deiner Fähigkeiten erhält {v} zusätzliche Aufladung, ihre Abklingzeiten sind dafür {v2} % länger.', { v: [1], v2: [30] },
    {
      requires: ['chr_arkane_schaerfe'], requiredPoints: 30, cost: 3,
      atRank1: { abilityMods: [{ ability: 'slot:skill', param: 'charges', op: 'add', value: 1 }, { ability: 'slot:skill', param: 'cooldown', op: 'more', value: 0.3 }] },
    }),

  // ── Jagd (x 5–6): movement, crit, loot / exploration ──
  node('chr_leichtfuss', 'Leichtfuß', 'passive', 5, 5, 1, 'boots:gold',
    '+{v} % Bewegungstempo.', { v: ranks(5, 1.2) },
    { requires: ['chr_erwachte_seele'], perRank: { stats: [add('moveSpeed', 0.012)] } }),
  node('chr_scharfes_auge', 'Scharfes Auge', 'passive', 3, 5, 2, 'eye:gold',
    '+{v} % kritische Trefferchance und +{v2} % kritischer Schaden.', { v: ranks(3, 1), v2: ranks(3, 3) },
    { requires: ['chr_leichtfuss'], perRank: { stats: [add('critChance', 0.01), add('critDamage', 0.03)] } }),
  node('chr_schatzsucher', 'Schatzsucher', 'passive', 3, 6, 2, 'coins:gold',
    '+{v} % Goldfund und +{v2} % Fundglück.', { v: ranks(3, 6), v2: ranks(3, 3) },
    { requires: ['chr_leichtfuss'], perRank: { stats: [add('goldFind', 0.06), add('magicFind', 0.03)] } }),
  node('chr_jagdrausch', 'Jagdrausch', 'mechanic', 3, 5, 3, 'speed:gold',
    'Besiegst du einen Gegner, erhältst du 4 s lang +{v} % Bewegungstempo und +{v2} % Angriffstempo.', { v: ranks(3, 3), v2: ranks(3, 2) },
    {
      requires: ['chr_scharfes_auge'],
      perRank: { triggers: [trig('chr_t_jagdrausch', 'onKill', [{ op: 'buff', id: 'chr_jagdrausch', name: 'Jagdrausch', stats: [add('moveSpeed', 0.03), add('attackSpeed', 0.02)], duration: 4, target: 'self', icon: 'speed:gold' }])] },
    }),
  node('chr_seelenmagnet', 'Seelenmagnet', 'mechanic', 2, 6, 3, 'orb:soul',
    '+{v} % Aufsammelradius. Jede eingesammelte Lebens- oder Seelenkugel stellt {v2} % deiner maximalen Ressource wieder her.', { v: ranks(2, 25), v2: same(2, 6) },
    {
      requires: ['chr_schatzsucher', 'chr_plagenkunde'], requiresAny: true,
      perRank: { stats: [add('pickupRadius', 0.25)] },
      atRank1: { triggers: [trig('chr_t_seelenmagnet', 'onPickup', [{ op: 'resource', pct: 0.06, target: 'self' }])] },
    }),
  node('chr_hetzjaeger', 'Hetzjäger', 'branch', 1, 5, 4, 'dash:gold',
    'Dein Dash erhält {v} zusätzliche Aufladung, seine Abklingzeit ist dafür {v2} % länger.', { v: [1], v2: [20] },
    {
      requires: ['chr_jagdrausch', 'chr_seelenmagnet'], requiresAny: true, exclusiveGroup: 'chr_x_jagdstil',
      atRank1: { stats: [add('dashCharges', 1)], abilityMods: [{ ability: 'slot:dash', param: 'cooldown', op: 'more', value: 0.2 }] },
    }),
  node('chr_lauerjaeger', 'Lauerjäger', 'branch', 1, 6, 4, 'crosshair:gold',
    'Nach einem Dash hast du 3 s lang +{v} % kritische Trefferchance.', { v: [10] },
    {
      requires: ['chr_jagdrausch', 'chr_seelenmagnet'], requiresAny: true, exclusiveGroup: 'chr_x_jagdstil',
      atRank1: { triggers: [trig('chr_t_lauerjaeger', 'onDash', [{ op: 'buff', id: 'chr_lauerjaeger', name: 'Lauerjäger', stats: [add('critChance', 0.1)], duration: 3, target: 'self', icon: 'crosshair:gold' }])] },
    }),
  node('chr_gnadenstoss', 'Gnadenstoß', 'mechanic', 3, 5, 5, 'stab:soul',
    'Kritische Treffer gegen Gegner unter 35 % Leben verursachen zusätzlich {v} % deines Angriffsschadens als Seelenschaden (höchstens einmal pro Sekunde).', { v: ranks(3, 20) },
    {
      requires: ['chr_hetzjaeger', 'chr_lauerjaeger'], requiresAny: true,
      perRank: { triggers: [trig('chr_t_gnadenstoss', 'onCrit', [{ op: 'damage', coeff: 0.2, dtype: 'soul', target: 'target', canCrit: false, tags: ['proc'] }], { cond: { targetHpBelow: 0.35 }, icd: 1 })] },
    }),
  node('chr_beutegespuer', 'Beutegespür', 'mechanic', 1, 6, 5, 'compass:gold',
    'Truhen, Geheimwände und Kugeln des aktuellen Raums werden auf der Minikarte markiert. Zusätzlich +{v} % Fundglück.', { v: [4] },
    { requires: ['chr_hetzjaeger', 'chr_lauerjaeger'], requiresAny: true, atRank1: { flags: ['reveal_room_secrets'], stats: [add('magicFind', 0.04)] } }),
  node('chr_trophaeenjagd', 'Trophäenjagd', 'mechanic', 2, 5, 6, 'trophy:gold',
    'Besiegst du einen Elitegegner, erhältst du 30 s lang +{v} % Schaden und +{v2} % Fundglück (bis zu 3-fach stapelbar).', { v: ranks(2, 2), v2: ranks(2, 8) },
    {
      requires: ['chr_gnadenstoss', 'chr_beutegespuer', 'chr_seelenecho'], requiresAny: true,
      perRank: { triggers: [trig('chr_t_trophaee', 'onEliteKill', [{ op: 'buff', id: 'chr_trophaee', name: 'Trophäenjagd', stats: [add('power', 0.02), add('magicFind', 0.08)], duration: 30, maxStacks: 3, target: 'self', icon: 'trophy:gold' }])] },
    }),
  node('chr_meisterjaeger', 'Meisterjäger', 'mastery', 5, 5, 7, 'crit:gold',
    '+{v} % kritischer Schaden und +{v2} % Schaden gegen Elitegegner.', { v: ranks(5, 3), v2: ranks(5, 1.5) },
    { requires: ['chr_trophaeenjagd'], requiredPoints: 20, perRank: { stats: [add('critDamage', 0.03), add('dmgVsElite', 0.015)] } }),
  node('chr_rastloser_jaeger', 'Rastloser Jäger', 'keystone', 1, 5, 8, 'wind:gold',
    'Solange du im Kampf in Bewegung bleibst, baust du alle 0,5 s eine Stufe Schwung auf (bis zu 6): je Stufe +{v} % Schaden und +1 % Bewegungstempo. Stehst du länger als 1,5 s still, verfällt der Schwung. Dafür erleidest du {v2} % mehr Schaden.',
    { v: [2], v2: [8] },
    {
      requires: ['chr_meisterjaeger'], requiredPoints: 30, cost: 3,
      atRank1: {
        stats: [more('damageTaken', 0.08)],
        triggers: [trig('chr_t_rastlos', 'onInterval', [{ op: 'script', id: 'char_momentum', args: { buff: 'chr_schwung', maxStacks: 6, power: 0.02, moveSpeed: 0.01, minSpeed: 1, idleReset: 1.5 } }], { interval: 0.5 })],
      },
    }),

  // ── Seele (x 7–8): soul energy, status mastery ──
  node('chr_seelendurst', 'Seelendurst', 'passive', 5, 7, 1, 'soul:soul',
    '+{v} % erhaltene Seelenenergie.', { v: ranks(5, 3) },
    { requires: ['chr_erwachte_seele'], perRank: { stats: [add('soulGain', 0.03)] } }),
  node('chr_plagenkunde', 'Plagenkunde', 'passive', 3, 7, 2, 'curse:soul',
    '+{v} % Statuschance und +{v2} % Statusdauer.', { v: ranks(3, 3), v2: ranks(3, 4) },
    { requires: ['chr_seelendurst'], perRank: { stats: [add('statusChance', 0.03), add('statusDuration', 0.04)] } }),
  node('chr_seelenlese', 'Seelenlese', 'mechanic', 3, 8, 2, 'scythe:soul',
    'Besiegst du einen Elitegegner, erhaltet ihr {v} Seelenenergie.', { v: ranks(3, 4) },
    { requires: ['chr_seelendurst'], perRank: { triggers: [trig('chr_t_seelenlese', 'onEliteKill', [{ op: 'soulEnergy', amount: 4 }])] } }),
  node('chr_peiniger', 'Peiniger', 'passive', 3, 7, 3, 'skull:soul',
    '+{v} % Schaden gegen Gegner mit negativen Effekten. Auf Rang 3 werden Gegner, die du mit einem Statuseffekt belegst, zusätzlich 3 s lang verwundbar (Abklingzeit {v2} s).', { v: ranks(3, 2), v2: same(3, 8) },
    {
      requires: ['chr_plagenkunde'],
      perRank: { stats: [add('dmgVsStatus', 0.02)] },
      atMax: { triggers: [trig('chr_t_peiniger', 'onStatusApplied', [{ op: 'status', status: 'vulnerable', duration: 3, target: 'target' }], { icd: 8 })] },
    }),
  node('chr_resonanzgespuer', 'Resonanzgespür', 'coop', 2, 8, 3, 'duo:soul',
    'Löst du eine Synergie aus, erhaltet ihr beide {v} Ultimate-Ladung und du gewinnst {v2} % deiner maximalen Ressource zurück.', { v: ranks(2, 3), v2: ranks(2, 8) },
    {
      requires: ['chr_seelenlese'],
      perRank: { triggers: [trig('chr_t_resonanz', 'onSynergy', [{ op: 'ultCharge', amount: 3, target: 'allies' }, { op: 'resource', pct: 0.08, target: 'self' }])] },
    }),
  node('chr_seelenbrand', 'Seelenbrand', 'branch', 1, 7, 4, 'flame:soul',
    'Belegst du einen Gegner mit einem Statuseffekt, entlädt sich Seelenfeuer: {v} % deines Angriffsschadens als Seelenschaden an allen Gegnern in 2,5 m Umkreis (Abklingzeit {v2} s).', { v: [35], v2: [1.5] },
    {
      requires: ['chr_peiniger', 'chr_resonanzgespuer'], requiresAny: true, exclusiveGroup: 'chr_x_seelenpfad',
      atRank1: { triggers: [trig('chr_t_seelenbrand', 'onStatusApplied', [{ op: 'damage', coeff: 0.35, dtype: 'soul', target: 'aoeTarget', radius: 2.5, canCrit: false, tags: ['proc', 'aoe'] }], { icd: 1.5 })] },
    }),
  node('chr_seelenmantel', 'Seelenmantel', 'branch', 1, 8, 4, 'cloak:soul',
    'Löst du einen Seelenakt aus, erhaltet ihr beide 6 s lang einen Schild in Höhe von {v} % des maximalen Lebens und verliert je {v2} negativen Effekt.', { v: [12], v2: [1] },
    {
      requires: ['chr_peiniger', 'chr_resonanzgespuer'], requiresAny: true, exclusiveGroup: 'chr_x_seelenpfad',
      atRank1: { triggers: [trig('chr_t_seelenmantel', 'onSoulAct', [{ op: 'shield', pctMaxHp: 0.12, duration: 6, target: 'allies' }, { op: 'cleanse', target: 'allies', count: 1 }])] },
    }),
  node('chr_zermuerben', 'Zermürben', 'mod', 3, 7, 5, 'armor_down:soul',
    'Treffer deiner Fähigkeiten haben eine Chance von {v} %, den Gegner {v2} s lang zu schwächen.', { v: ranks(3, 5), v2: same(3, 4) },
    {
      requires: ['chr_seelenbrand', 'chr_seelenmantel', 'chr_lauerjaeger'], requiresAny: true,
      perRank: { abilityMods: [{ ability: 'slot:skill', param: 'st_weaken', op: 'add', value: 0.05 }] },
      atRank1: { abilityMods: [{ ability: 'slot:skill', param: 'st_weaken_dur', op: 'add', value: 4 }] },
    }),
  node('chr_seelenstrom', 'Seelenstrom', 'mechanic', 2, 8, 5, 'wave:soul',
    'Ein Seelenakt verkürzt die laufenden Abklingzeiten deiner Fähigkeiten um {v} % und stellt {v2} % deiner maximalen Ressource wieder her.', { v: ranks(2, 15), v2: ranks(2, 20) },
    {
      requires: ['chr_seelenbrand', 'chr_seelenmantel'], requiresAny: true,
      perRank: { triggers: [trig('chr_t_seelenstrom', 'onSoulAct', [{ op: 'cooldown', pct: 0.15 }, { op: 'resource', pct: 0.2, target: 'self' }])] },
    }),
  node('chr_letzter_wille', 'Letzter Wille', 'coop', 1, 7, 6, 'heart_broken:soul',
    'Geht dein Partner zu Boden, erhaltet ihr {v} Seelenenergie und du bewegst dich 8 s lang 20 % schneller und erleidest {v2} % weniger Schaden. Jede Wiederbelebung gewährt euch 10 Seelenenergie.', { v: [15], v2: [15] },
    {
      requires: ['chr_zermuerben', 'chr_seelenstrom'], requiresAny: true,
      atRank1: {
        triggers: [
          trig('chr_t_wille_down', 'onAllyDowned', [
            { op: 'soulEnergy', amount: 15 },
            { op: 'buff', id: 'chr_letzter_wille', name: 'Letzter Wille', stats: [add('moveSpeed', 0.2), more('damageTaken', -0.15)], duration: 8, target: 'self', icon: 'heart_broken:soul' },
          ]),
          trig('chr_t_wille_revive', 'onRevive', [{ op: 'soulEnergy', amount: 10 }]),
        ],
      },
    }),
  node('chr_seelenmeister', 'Seelenmeister', 'mastery', 5, 7, 7, 'rune5:soul',
    '+{v} % Schaden gegen Gegner mit negativen Effekten und +{v2} % erhaltene Seelenenergie.', { v: ranks(5, 1), v2: ranks(5, 2) },
    { requires: ['chr_letzter_wille'], requiredPoints: 20, perRank: { stats: [add('dmgVsStatus', 0.01), add('soulGain', 0.02)] } }),
  node('chr_ueberstroemende_seele', 'Überströmende Seele', 'keystone', 1, 7, 8, 'eclipse:soul',
    'Seelenenergie über dem Maximum verfällt nicht mehr: Der Überschuss wird zu 50 % in Ultimate-Ladung für dich umgewandelt. Dafür ist dein maximales Leben um {v} % verringert.', { v: [6] },
    { requires: ['chr_seelenmeister'], requiredPoints: 30, cost: 3, atRank1: { flags: ['soul_overflow_to_ult'], stats: [more('maxHp', -0.06)] } }),
];

export const CHARACTER_TREE: TalentTreeDef = {
  id: 'character',
  name: 'Seelenpfad',
  desc: 'Der allgemeine Charakterbaum aller Klassen. Jeder Seelenrang gewährt einen Punkt für die Flügel Körper, Geist, Jagd und Seele.',
  kind: 'character',
  pool: 'character',
  color: '#6fe3e1',
  nodes: characterNodes,
};

// ─────────────────────────────────────────────────────────────────────────────
// Permanent unlock tree — 28 nodes, `cost` = Seelenscherben per rank
// ─────────────────────────────────────────────────────────────────────────────

/** Permanent unlock that only sets flags (one per rank when `maxRank` > 1). */
function unlock(id: string, name: string, maxRank: number, x: number, y: number, icon: string, cost: number, requires: string[], desc: string, flag: string, per = 0): TalentNode {
  const bundle = { flags: [flag] };
  return node(id, name, 'mechanic', maxRank, x, y, icon, desc, per ? { v: ranks(maxRank, per) } : {}, maxRank > 1 ? { cost, requires, perRank: bundle } : { cost, requires, atRank1: bundle });
}

const permanentNodes: TalentNode[] = [
  node('prm_seelenanker', 'Seelenanker', 'mechanic', 1, 4, 0, 'seal:soul',
    'Der erste Splitter bindet dich an die Letzte Zuflucht: +{v} % Erfahrung. Schaltet den Titel „Scherbensammler“ frei.', { v: [2] },
    { cost: 10, atRank1: { stats: [add('xpGain', 0.02)], flags: ['cosmetic_title_scherbensammler'] } }),

  // ── Vorrat (x 0–1): potions, elixirs, inventory ──
  node('prm_trankguertel_1', 'Trankgürtel I', 'passive', 1, 1, 1, 'belt:blood',
    '+{v} Trankladung.', { v: [1] }, { cost: 20, requires: ['prm_seelenanker'], atRank1: { stats: [add('potionCharges', 1)] } }),
  unlock('prm_rucksack_1', 'Geräumiger Rucksack I', 1, 0, 2, 'backpack:gold', 20, ['prm_trankguertel_1'], 'Dein Inventar fasst {v} Gegenstände mehr.', 'inventory_capacity_+20', 20),
  unlock('prm_elixierhalter', 'Elixierhalter', 1, 1, 2, 'elixir:arcane', 45, ['prm_trankguertel_1'], 'Du kannst {v} zusätzliches Elixier für die nächste Expedition vorbereiten.', 'elixir_slot_+1', 1),
  unlock('prm_rucksack_2', 'Geräumiger Rucksack II', 1, 0, 3, 'backpack:gold', 40, ['prm_rucksack_1'], 'Dein Inventar fasst weitere {v} Gegenstände.', 'inventory_capacity_+20', 20),
  node('prm_trankguertel_2', 'Trankgürtel II', 'passive', 1, 1, 3, 'belt:blood',
    '+{v} weitere Trankladung.', { v: [1] }, { cost: 90, requires: ['prm_elixierhalter'], atRank1: { stats: [add('potionCharges', 1)] } }),
  unlock('prm_rucksack_3', 'Geräumiger Rucksack III', 1, 0, 4, 'backpack:gold', 80, ['prm_rucksack_2'], 'Dein Inventar fasst weitere {v} Gegenstände.', 'inventory_capacity_+20', 20),
  unlock('prm_nachfuellung', 'Nachfüllung', 1, 1, 4, 'flask:blood', 120, ['prm_trankguertel_2'], 'Der erste Elitegegner, der in einem Raum fällt, füllt {v} deiner Trankladungen wieder auf.', 'potion_refill_on_elite', 1),

  // ── Überleben (x 2–3): revive tokens, shields, rest ──
  unlock('prm_seelenfunke', 'Zusätzlicher Seelenfunke', 1, 3, 1, 'revive:soul', 30, ['prm_seelenanker'], 'Ihr beginnt jede Expedition mit {v} zusätzlichen Seelenfunken.', 'revive_token_+1', 1),
  node('prm_schutz_der_schwelle', 'Schutz der Schwelle', 'mechanic', 3, 2, 2, 'barrier:soul',
    'Zu Beginn jedes Raums erhältst du 12 s lang einen Schild in Höhe von {v} % deines maximalen Lebens.', { v: ranks(3, 4) },
    { cost: 30, requires: ['prm_seelenfunke'], perRank: { triggers: [trig('prm_t_schwelle', 'onRoomStart', [{ op: 'shield', pctMaxHp: 0.04, duration: 12, target: 'self' }])] } }),
  unlock('prm_starke_rueckkehr', 'Starke Rückkehr', 2, 3, 2, 'heal:holy', 35, ['prm_seelenfunke'], 'Wirst du wiederbelebt, kehrst du mit zusätzlichen {v} % deines maximalen Lebens zurück.', 'revive_hp_+10', 10),
  unlock('prm_rastmeister', 'Rastmeister', 1, 2, 3, 'campfire:fire', 45, ['prm_schutz_der_schwelle'], 'Rasträume und Brunnen heilen dich um zusätzliche {v} % deines maximalen Lebens.', 'rest_heal_+15', 15),
  node('prm_seelenwacht', 'Seelenwacht', 'coop', 1, 3, 3, 'shield:soul',
    'Geht dein Partner zu Boden oder wird einer von euch wiederbelebt, erhältst du 8 s lang einen Schild in Höhe von {v} % deines maximalen Lebens.', { v: [20] },
    {
      cost: 80, requires: ['prm_starke_rueckkehr'],
      atRank1: {
        triggers: [
          trig('prm_t_wacht_down', 'onAllyDowned', [{ op: 'shield', pctMaxHp: 0.2, duration: 8, target: 'self' }]),
          trig('prm_t_wacht_revive', 'onRevive', [{ op: 'shield', pctMaxHp: 0.2, duration: 8, target: 'self' }]),
        ],
      },
    }),

  // ── Expedition (x 5–6): shards, map, merchants, shrines, boons ──
  unlock('prm_startkapital_1', 'Startkapital I', 1, 5, 1, 'shard:soul', 15, ['prm_seelenanker'], 'Ihr beginnt jede Expedition mit {v} zusätzlichen Seelenscherben.', 'start_shards_+25', 25),
  unlock('prm_startkapital_2', 'Startkapital II', 1, 5, 2, 'shard:soul', 40, ['prm_startkapital_1'], 'Ihr beginnt jede Expedition mit weiteren {v} Seelenscherben.', 'start_shards_+25', 25),
  unlock('prm_weitsicht_1', 'Weitsicht I', 1, 6, 2, 'map:gold', 30, ['prm_startkapital_1'], 'Die Expeditionskarte zeigt {v} zusätzliche Ebene im Voraus.', 'map_reveal_layers_+1', 1),
  unlock('prm_feilscher', 'Feilscher', 3, 5, 3, 'coins:gold', 45, ['prm_startkapital_2'], 'Händler verlangen von dir {v} % weniger Seelenscherben.', 'merchant_discount_+5', 5),
  unlock('prm_weitsicht_2', 'Weitsicht II', 1, 6, 3, 'lens:gold', 90, ['prm_weitsicht_1'], 'Die Expeditionskarte zeigt {v} weitere Ebene im Voraus.', 'map_reveal_layers_+1', 1),
  unlock('prm_erlesene_ware', 'Erlesene Ware', 1, 5, 4, 'bag:gold', 80, ['prm_feilscher'], 'Händler bieten {v} zusätzliche Ware an.', 'merchant_offers_+1', 1),
  unlock('prm_schreingunst', 'Gunst der Schreine', 2, 6, 4, 'dice:holy', 100, ['prm_weitsicht_2'], 'Du darfst die Segensauswahl an Schreinen {v}-mal pro Expedition neu auswürfeln.', 'shrine_reroll_+1', 1),
  unlock('prm_segen_des_aufbruchs', 'Segen des Aufbruchs', 1, 5, 5, 'sun:holy', 180, ['prm_erlesene_ware'], 'Du beginnst jede Expedition mit {v} zufälligen gewöhnlichen oder ungewöhnlichen Segen.', 'start_boon_+1', 1),
  unlock('prm_vierte_gabe', 'Vierte Gabe', 1, 6, 5, 'halo:holy', 250, ['prm_schreingunst'], 'Bei jeder Segenswahl steht dir {v} zusätzliche Option zur Auswahl.', 'boon_options_+1', 1),

  // ── Wissen (x 7–8): xp, gold, shard conversion, cosmetics ──
  node('prm_seelenstudium', 'Seelenstudium', 'passive', 5, 7, 1, 'book:arcane',
    '+{v} % Erfahrung.', { v: ranks(5, 3) }, { cost: 15, requires: ['prm_seelenanker'], perRank: { stats: [add('xpGain', 0.03)] } }),
  unlock('prm_scherbenlese', 'Scherbenlese', 3, 7, 2, 'shard:gold', 40, ['prm_seelenstudium'], 'Am Ende einer Expedition bleiben dir {v} % mehr Seelenscherben dauerhaft erhalten.', 'shard_conversion_+10', 10),
  unlock('prm_zier_seelenflamme', 'Zier: Seelenflamme', 1, 8, 2, 'aura:soul', 30, ['prm_seelenstudium'], 'Schaltet die Aura „Seelenflamme“ frei.', 'cosmetic_aura_seelenflamme'),
  node('prm_goldene_haende', 'Goldene Hände', 'passive', 3, 7, 3, 'coin:gold',
    '+{v} % Goldfund.', { v: ranks(3, 5) }, { cost: 45, requires: ['prm_scherbenlese'], perRank: { stats: [add('goldFind', 0.05)] } }),
  unlock('prm_zier_sternenspur', 'Zier: Sternenspur', 1, 8, 3, 'star:arcane', 60, ['prm_zier_seelenflamme'], 'Schaltet die Spur „Sternenspur“ frei.', 'cosmetic_trail_sternenspur'),

  // ── Zentrum: capstone ──
  node('prm_ewiger_pakt', 'Ewiger Pakt', 'mastery', 1, 4, 4, 'eclipse:legendary',
    'Vorrat, Überleben, Expedition und Wissen sind gemeistert: +{v} % maximales Leben und +{v2} % Schaden. Schaltet das „Banner des Ewigen Pakts“ für die Trophäenhalle frei.', { v: [3], v2: [3] },
    {
      cost: 300, requires: ['prm_trankguertel_2', 'prm_seelenwacht', 'prm_weitsicht_2', 'prm_goldene_haende'],
      atRank1: { stats: [inc('maxHp', 0.03), add('power', 0.03)], flags: ['cosmetic_banner_ewiger_pakt'] },
    }),
];

export const PERMANENT_TREE: TalentTreeDef = {
  id: 'permanent',
  name: 'Vermächtnis der Zuflucht',
  desc: 'Dauerhafte Freischaltungen für alle Charaktere, bezahlt mit Seelenscherben.',
  kind: 'permanent',
  pool: 'permanent',
  color: '#d9b36a',
  nodes: permanentNodes,
};

DB.talentTrees.add(CHARACTER_TREE);
DB.talentTrees.add(PERMANENT_TREE);
