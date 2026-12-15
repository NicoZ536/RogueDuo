/**
 * Aschelande — main boss: boss_malgrath, Malgrath der Flammenfürst (finale of al_exp3, Siegel der Glut).
 *
 * Three phases ("Der Marschall" → "Appell" → "Der Scheiterhaufen"), arena `arena_malgrath`.
 * Mandatory co-op mechanic: "Löschketten" (al_loeschketten) during the arena cast `scheiterhaufen`;
 * solo fallback: Seelenecho holds one winch for 20 s. Full spec: docs/regions/aschelande.md.
 *
 * Mechanic tunables live on the `mechanic(...)` carriers (pattern === mechanic id, weight 0).
 */
import type { BossDef, EnemyAttackDef } from '../../../types';
import { DIFF_ALBTRAUM, DIFF_VERDAMMNIS, DIFF_VETERAN, REGION, T, atk, mechanic } from './shared';

const BOSS = 'boss_malgrath';
const id = (key: string): string => `${BOSS}_${key}`;

const ATTACKS: EnemyAttackDef[] = [
  // ── sword play (all phases) ────────────────────────────────────────────────
  atk(BOSS, 'hieb', 'Marschallshieb', 'melee_arc', T(3.2, 0, 4.2, 0.9, 0.8), 1, 'physical', 'attack1', { radius: 4.6, arc: 140, hits: 2, hitDelay: 0.7, lunge: 1, knockback: 1 }, {
    telegraph: 'cone',
    status: { id: 'burn', chance: 0.35, duration: 3 },
    vfx: 'slash_fire_big',
    weight: 1.4,
  }),
  atk(BOSS, 'zaehlstab', 'Zählstab', 'thrust', T(5, 2, 6, 0.7, 0.6), 0.9, 'physical', 'attack2', { length: 6.5, width: 1.4, knockback: 3 }, {
    telegraph: 'line',
    status: { id: 'weaken', chance: 1, duration: 4 },
  }),
  atk(BOSS, 'sturmangriff', 'Sturmangriff', 'charge', T(11, 7, 18, 1.2, 1.2), 1.5, 'physical', 'special1', {
    length: 16,
    width: 3.2,
    speed: 18,
    knockback: 4,
    endRing: 1,
    ringInner: 1.5,
    ringRadius: 7,
    ringSpeed: 10,
    ringWidth: 1.2,
    ringDmg: 0.8,
  }, {
    telegraph: 'line',
    vfx: 'ground_crack_fire',
  }),
  atk(BOSS, 'glutwelle', 'Glutwelle', 'ring', T(9, 0, 22, 1, 0.7), 1.2, 'fire', 'cast_ground', { inner: 2, radius: 20, speed: 8, width: 1.4 }, {
    telegraph: 'ring',
    status: { id: 'burn', chance: 0.5, duration: 3 },
    vfx: 'nova_fire_big',
  }),
  atk(BOSS, 'feuersaeulen', 'Feuersäulen', 'ground_aoe', T(8, 0, 30, 1.2, 0.6), 1.3, 'fire', 'cast_ground', { radius: 2.4, perTarget: 2, stagger: 0.5, lead: 0.6, track: 0.3 }, {
    telegraph: 'circle',
    status: { id: 'burn', chance: 0.6, duration: 3 },
    vfx: 'pillar_fire',
  }),
  // ── phase II+ ──────────────────────────────────────────────────────────────
  atk(BOSS, 'befehl_feuer', '„Feuer!“', 'al_salve', T(14, 0, 40, 1.4, 0.6), 1.1, 'fire', 'special2', {
    lanes: 4,
    lanes_p3: 5,
    laneWidth: 3,
    gapWidth: 3,
    length: 40,
    volleys: 3,
    volleyInterval: 1.1,
    shift: 3,
    moveFactor: 0.5,
  }, {
    telegraph: 'rect',
    proj: 'al_brandpfeil',
    status: { id: 'burn', chance: 0.4, duration: 3 },
    vfx: 'al_volley_rain',
  }),
  atk(BOSS, 'kettenwurf', 'Kettenwurf', 'pull', T(13, 6, 16, 0.9, 0.4), 0.6, 'physical', 'special3', {
    length: 16,
    width: 1.4,
    speed: 24,
    pullTo: 3,
    stun: 0.5,
    // chainAttack / chainAttack2 are filled in below with indices into ATTACKS (hieb / befehl_feuer).
    chainOnHitOnly: 1,
    chainDelay: 0.25,
    chain2MinDifficulty: DIFF_VETERAN,
  }, {
    telegraph: 'line',
    vfx: 'al_chain_pull',
  }),
  atk(BOSS, 'appell', 'Appell', 'summon', T(30, 0, 40, 1.5, 1), 0, 'physical', 'summon', { priority: 1, firstDelay: 3, count: 4, countCoop: 6, cap: 6, formation: 1, spacing: 2.2, spawnAtTag: 1, spawnDelay: 1 }, {
    telegraph: 'none',
    summon: 'al_glutsoldat',
    vfx: 'spawn_fire',
  }),
  atk(BOSS, 'brandmal', 'Brandmal', 'al_brandmal', T(18, 0, 40, 1.2, 0.5), 0.5, 'fire', 'cast1', {
    duration: 5,
    dropInterval: 0.25,
    burstRadius: 2.5,
    zoneRadius: 1.3,
    zoneDuration: 6,
    zoneDmg: 0.35,
    marks: 1,
    marksHard: 2,
    marksHardMinDifficulty: DIFF_ALBTRAUM,
  }, {
    telegraph: 'circle',
    zone: 'al_brandspur',
    status: { id: 'burn', chance: 1, duration: 2 },
    vfx: 'al_brandmal_mark',
  }),
  // ── phase III ──────────────────────────────────────────────────────────────
  atk(BOSS, 'scheiterhaufen', 'Der Scheiterhaufen', 'al_scheiterhaufen', T(40, 0, 60, 6, 1.5), 3, 'fire', 'channel', {
    priority: 1,
    firstDelay: 8,
    moveToTag: 1,
    moveTime: 2,
    killsSummons: 1,
  }, {
    telegraph: 'ring',
    status: { id: 'burn', chance: 1, duration: 5 },
    vfx: 'al_scheiterhaufen_blast',
  }),
  atk(BOSS, 'rundschlag', 'Glutrundschlag', 'sweep', T(12, 0, 7, 1.3, 1), 1.6, 'fire', 'spin', { radius: 7.5, arc: 240, sweepTime: 0.6, knockback: 3 }, {
    telegraph: 'cone',
    status: { id: 'burn', chance: 0.6, duration: 3 },
    vfx: 'slash_fire_big',
    minDifficulty: DIFF_ALBTRAUM,
  }),
  atk(BOSS, 'becken_loeschen', '„Becken löschen!“', 'al_becken_loeschen', T(26, 0, 60, 1, 0.5), 0, 'fire', 'roar', { count: 1, minLit: 2, relight: 20 }, {
    telegraph: 'none',
    vfx: 'al_brazier_out',
    minDifficulty: DIFF_VERDAMMNIS,
  }),
  atk(BOSS, 'appell_ef', 'Appell der Letzten', 'al_appell_scheiterhaufen', T(32, 0, 60, 1.5, 1), 0, 'fire', 'summon', { count: 4, cap: 4, marchSpeed: 2.2, castCutPerSoldier: 1, minCast: 3, spawnAtTag: 1 }, {
    telegraph: 'none',
    summon: 'al_glutsoldat',
    vfx: 'spawn_fire',
    ngPlus: true,
  }),
  atk(BOSS, 'die_zehntausend', 'Die Zehntausend', 'wave', T(24, 0, 60, 1.5, 0.8), 1.4, 'soul', 'roar', { count: 3, interval: 1.6, length: 44, width: 44, thickness: 2, speed: 7, gaps: 2, gapWidth: 3.5, acrossArena: 1 }, {
    telegraph: 'rect',
    status: { id: 'slow', chance: 1, duration: 1.5 },
    vfx: 'al_ghost_legion',
    ngPlus: true,
  }),
  // ── enrage (BossDef.enrageAfter) ───────────────────────────────────────────
  atk(BOSS, 'letzter_befehl', 'Letzter Befehl', 'enrage', T(999, 0, 99, 1.5, 0.5), 0, 'fire', 'roar', { dmgMul: 1.6, speedMul: 1.25, auraDmg: 0.25, auraTick: 1, auraRadius: 60, channelsAll: 1 }, {
    telegraph: 'none',
    vfx: 'nova_fire_big',
    weight: 0,
  }),
  // ── mechanic carriers ──────────────────────────────────────────────────────
  mechanic(BOSS, 'al_loeschketten', 'Löschketten', { window: 3, holdTime: 1, echoHold: 20, vulnerable: 5, vulnBonus: 0.5, levers: 2 }, {
    vfx: 'al_bell_drop',
    audio: 'sfx_boss_malgrath_loeschketten',
  }),
  mechanic(BOSS, 'al_glutbecken', 'Glutbecken', { braziers: 4, safeArc: 28, safeMinRadius: 11.5, selfRelight: 20, selfRelightNgPlus: 0, usedGoesOutNgPlus: 1 }, { vfx: 'al_brazier_lit' }),
  mechanic(BOSS, 'rune_channel', 'Glutbecken entzünden', { runes: 4, channel: 2, range: 2.2, both: 0, fireHitRelights: 1 }),
  mechanic(BOSS, 'al_schrumpfender_hof', 'Der Hof brennt', { startRadius: 20, endRadius: 14.5, duration: 100, step: 0.5, tick: 0.5, zoneDmg: 0.4 }, {
    windup: 2,
    dmg: 0.4,
    telegraph: 'ring',
    status: { id: 'burn', chance: 0.5, duration: 3 },
  }),
  mechanic(BOSS, 'arena_hazard_cycle', 'Der Scheiterhaufen bricht aus', { interval: 14, count: 5, countCoop: 7, minRadius: 5, maxRadius: 14, pauseDuringCast: 1 }),
];

// Follow-ups of the chain throw are referenced by index into the attack list (params are numeric).
const kettenwurf = ATTACKS.find((a) => a.id === id('kettenwurf'));
if (kettenwurf) {
  kettenwurf.params.chainAttack = ATTACKS.findIndex((a) => a.id === id('hieb'));
  kettenwurf.params.chainAttack2 = ATTACKS.findIndex((a) => a.id === id('befehl_feuer'));
}

export const BOSS_MALGRATH: BossDef = {
  id: BOSS,
  name: 'Malgrath, der Flammenfürst',
  title: 'Marschall von Elarion, Träger des Siegels der Glut',
  region: REGION,
  category: 'boss',
  desc: 'Viermal mannshoch in einer Marschallsrüstung aus Obsidianplatten, der Umhang aus hängender Asche, in der Linken der Zählstab, in der Rechten das Glutgroßschwert. Sein Heer wurde in einer Stunde hohl; seither verbrennt er es, einen Mann nach dem anderen, mit Namen und Nummer.',
  weakness: 'Die Glutwelle lässt sich mit einem Dash durchqueren, die Salven haben wandernde Lücken. Ruft er den Scheiterhaufen: beide Löschketten innerhalb von drei Sekunden ziehen – oder hinter einem brennenden Glutbecken Deckung suchen.',
  lore: 'Sohn eines Schmieds, hochgedient, loyal bis zur Blindheit. Er ließ die sieben Ketten gießen und fragte nicht, wofür. Er ist bei Nummer 9 412 von zehntausend, und weil nie ein Gegenbefehl kam, wird er am Ende auch das Siegel verbrennen.',
  model: BOSS,
  scale: 3.2,
  radius: 1.7,
  hp: 8500,
  damage: 30,
  speed: 2.6,
  armor: 90,
  resist: { fire: 0.35, frost: -0.1 },
  ccResist: 1,
  statusImmune: ['burn', 'fear', 'confuse', 'freeze', 'stun', 'root', 'blind'],
  xp: 480,
  threat: 40,
  ai: { archetype: 'boss', params: { turnRate: 140, walkOnly: 1, comboGap: 1.2 } },
  attacks: ATTACKS,
  phases: [
    {
      name: 'Der Marschall',
      hpBelow: 1,
      attacks: [id('hieb'), id('zaehlstab'), id('sturmangriff'), id('glutwelle'), id('feuersaeulen')],
      onEnter: { announce: 'Stillgestanden. Ihr seid nicht auf meiner Liste.', duration: 0 },
      music: 'music_boss_malgrath_p1',
      arenaState: 'channels_closed',
    },
    {
      name: 'Appell',
      hpBelow: 0.65,
      attacks: [id('hieb'), id('zaehlstab'), id('sturmangriff'), id('glutwelle'), id('feuersaeulen'), id('befehl_feuer'), id('kettenwurf'), id('appell'), id('brandmal'), id('die_zehntausend')],
      onEnter: {
        announce: 'Antreten.',
        duration: 3,
        effects: [
          { op: 'knockback', force: 7, target: 'aoeSelf', radius: 7 },
          { op: 'vfx', fx: 'nova_fire_big', at: 'self', scale: 2.5 },
        ],
      },
      music: 'music_boss_malgrath_p2',
      arenaState: 'channels_open',
    },
    {
      name: 'Der Scheiterhaufen',
      hpBelow: 0.3,
      attacks: [
        id('hieb'),
        id('sturmangriff'),
        id('glutwelle'),
        id('feuersaeulen'),
        id('befehl_feuer'),
        id('kettenwurf'),
        id('brandmal'),
        id('scheiterhaufen'),
        id('rundschlag'),
        id('becken_loeschen'),
        id('appell_ef'),
        id('die_zehntausend'),
        id('letzter_befehl'),
      ],
      mechanics: ['al_loeschketten', 'al_glutbecken', 'rune_channel', 'al_schrumpfender_hof', 'arena_hazard_cycle'],
      onEnter: {
        announce: 'Ich bin der Letzte in der Reihe.',
        duration: 3.5,
        effects: [
          { op: 'buff', id: 'al_malgrath_entzuendet', name: 'Entzündet', stats: [{ stat: 'dmg_fire', op: 'add', value: 0.15 }], duration: 3600, target: 'self', icon: 'flame:fire' },
          { op: 'knockback', force: 8, target: 'aoeSelf', radius: 8 },
          { op: 'vfx', fx: 'al_malgrath_ignite', at: 'self', scale: 3 },
        ],
      },
      speedMul: 1.25,
      dmgMul: 1.1,
      music: 'music_boss_malgrath_p3',
      arenaState: 'pyre_ablaze',
    },
  ],
  arena: 'arena_malgrath',
  introCutscene: 'cs_boss_malgrath_intro',
  deathCutscene: 'cs_boss_malgrath_death',
  enrageAfter: 480,
  trophy: 'trophy_malgrath',
  voiceProfile: 'Mann um 60, rau, trocken, Kommandostimme ohne Lautstärke; kurzes, abgehacktes Tempo; leicht kehlige, norddeutsch-harte Konsonanten; im Tod bricht die Stimme auf, wird leiser, nicht weicher.',
  loot: 'loot_boss',
  tags: ['marshal', 'fireproof', 'seal_bearer'],
  audio: { aggro: 'sfx_boss_malgrath_aggro', hit: 'sfx_boss_malgrath_hit', death: 'sfx_boss_malgrath_death' },
};
