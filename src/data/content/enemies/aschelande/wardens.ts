/**
 * Aschelande — the two seal wardens (mini-bosses, finales of al_exp1 / al_exp2).
 *
 *  al_mb_schlackenbestie  "Erstarrt" → "Aufgebrochen"; armour break by luring it into an erupting geyser.
 *  al_mb_aschepriester    "Litanei" → "Letzte Ölung"; co-op mark "Geteiltes Mal" (split_soak) with solo fallback.
 *
 * Mechanic tunables live on the `mechanic(...)` carriers (pattern === mechanic id, weight 0).
 */
import type { BossDef } from '../../../types';
import { DIFF_VERDAMMNIS, REGION, T, atk, mechanic } from './shared';

const BESTIE = 'al_mb_schlackenbestie';
const PRIESTER = 'al_mb_aschepriester';

export const AL_SCHLACKENBESTIE: BossDef = {
  id: BESTIE,
  introCutscene: 'cs_al_mb_schlackenbestie_intro',
  name: 'Die Schlackenbestie',
  title: 'Abraum der Sieben Ketten',
  region: REGION,
  category: 'miniboss',
  desc: 'Die Schlacke vom Guss der Sieben Ketten: erstarrt, aufgehäuft und irgendwann aufgestanden. In ihren Flanken stecken Kettenglieder, die niemand haben wollte.',
  weakness: 'Der Panzer hält fast alles ab. Lockt sie beim Sturmlauf über einen ausbrechenden Geysir: Die Kruste platzt, sie ist betäubt und für kurze Zeit ungepanzert.',
  lore: 'Im Schlackenprotokoll der Glutwerke steht dazu nur ein Satz: „Der Abraum bewegt sich.“ Sie bewacht nichts. Sie ist das, was vom Plan übrig blieb, und sie zieht noch immer an den Ketten, von denen sie abgeschlagen wurde.',
  model: BESTIE,
  scale: 2.4,
  radius: 1.5,
  hp: 3000,
  damage: 26,
  speed: 3.4,
  armor: 150,
  resist: { fire: 0.35, frost: -0.1 },
  ccResist: 0.8,
  statusImmune: ['burn', 'bleed', 'poison', 'fear', 'confuse'],
  xp: 240,
  threat: 20,
  ai: { archetype: 'boss', params: { turnRate: 120, preferFarTarget: 0.35 } },
  attacks: [
    atk(BESTIE, 'prankenhieb', 'Prankenhieb', 'melee_arc', T(2.4, 0, 2.8, 0.6, 0.6), 1, 'physical', 'attack1', { radius: 3.2, arc: 110, knockback: 1.5 }, { telegraph: 'cone' }),
    atk(BESTIE, 'sturmlauf', 'Sturmlauf', 'charge', T(8, 5, 16, 1.1, 1.3), 1.6, 'physical', 'special1', { length: 14, width: 2.8, speed: 16, knockback: 4, wallStun: 1.2, breaksProps: 1 }, {
      telegraph: 'line',
      vfx: 'ground_crack_lava',
    }),
    atk(BESTIE, 'schlackespucken', 'Schlackespucken', 'mortar', T(10, 4, 16, 0.9, 0.8), 1.1, 'fire', 'special2', { count: 3, radius: 2.2, delay: 1.2, stagger: 0.35, spread: 3.5, zoneDuration: 6, zoneDmg: 0.2 }, {
      telegraph: 'circle',
      proj: 'al_schlackebrocken',
      zone: 'al_lavalache',
      status: { id: 'burn', chance: 0.6, duration: 3 },
      vfx: 'explosion_lava',
    }),
    atk(BESTIE, 'stampfen', 'Stampfen', 'ring', T(7, 0, 6, 1, 0.8), 1.2, 'physical', 'attack_heavy', { inner: 1.5, radius: 9, speed: 9, width: 1.2, knockback: 2 }, {
      telegraph: 'ring',
      vfx: 'nova_physical',
    }),
    atk(BESTIE, 'kettenpeitsche', 'Kettenpeitsche', 'melee_arc', T(5, 0, 4.5, 0.9, 0.8), 1.3, 'physical', 'attack2', { radius: 5, arc: 160, knockback: 2 }, {
      telegraph: 'cone',
      status: { id: 'bleed', chance: 0.5, duration: 4 },
      vfx: 'al_chain_whip',
    }),
    atk(BESTIE, 'glutspur', 'Glutspur', 'trail', T(13, 4, 20, 0.6, 0.3), 0.4, 'fire', 'roar', { duration: 5, interval: 1.2, speedMul: 1.35, zoneDuration: 5, zoneRadius: 1.3, zoneDmg: 0.2, armTime: 0.5 }, {
      telegraph: 'circle',
      zone: 'al_glutspur',
      vfx: 'aura_fire',
      weight: 0.7,
    }),
    atk(BESTIE, 'kettenwurf', 'Kettenwurf', 'pull', T(14, 5, 13, 0.9, 0.7), 0.8, 'physical', 'special3', { length: 13, width: 1.2, speed: 22, pullTo: 2.5, stun: 0.4 }, {
      telegraph: 'line',
      vfx: 'al_chain_pull',
      minDifficulty: DIFF_VERDAMMNIS,
    }),
    // ── mechanic carriers ──
    mechanic(BESTIE, 'al_geysir_zyklus', 'Geysire der Halde', { interval: 4, interval_p2: 3, simultaneous: 1, simultaneous_p2: 2, clockwise: 1, clockwise_p2: 0, preGlow: 1 }),
    mechanic(BESTIE, 'al_geysir_panzerbruch', 'Panzerbruch', { armorBreak: 6, stun: 2, stun_p2: 1, hitRadius: 2.2, bossDamagePct: 0.02, icd: 8 }, { vfx: 'al_armor_shatter', audio: 'sfx_al_mb_schlackenbestie_panzerbruch' }),
    atk(BESTIE, 'schlackenkreuz', 'Schlackenkreuz', 'cross', T(14, 0, 10, 1.1, 0.9), 1.2, 'fire', 'attack_heavy', { atSelf: 1, length: 11, width: 1.6, delay: 0.9, waves: 2, waveInterval: 1.2, rotateEach: 45, firstDelay: 6 }, {
      telegraph: 'line',
      vfx: 'ground_crack_lava',
      audio: 'sfx_al_mb_schlackenbestie_stampfen',
      ngPlus: true,
    }),
  ],
  phases: [
    {
      name: 'Erstarrt',
      hpBelow: 1,
      attacks: [`${BESTIE}_prankenhieb`, `${BESTIE}_sturmlauf`, `${BESTIE}_schlackespucken`, `${BESTIE}_stampfen`, `${BESTIE}_schlackenkreuz`],
      mechanics: ['al_geysir_zyklus', 'al_geysir_panzerbruch'],
      music: 'music_boss_schlackenbestie_p1',
      arenaState: 'al_halde_ruhig',
    },
    {
      name: 'Aufgebrochen',
      hpBelow: 0.5,
      attacks: [`${BESTIE}_prankenhieb`, `${BESTIE}_sturmlauf`, `${BESTIE}_schlackespucken`, `${BESTIE}_stampfen`, `${BESTIE}_schlackenkreuz`, `${BESTIE}_kettenpeitsche`, `${BESTIE}_glutspur`, `${BESTIE}_kettenwurf`],
      mechanics: ['al_geysir_zyklus', 'al_geysir_panzerbruch'],
      onEnter: {
        announce: 'Die Kruste bricht auf.',
        duration: 2.5,
        script: 'al_halde_aufbruch',
        effects: [
          { op: 'buff', id: 'al_bestie_aufgebrochen', name: 'Aufgebrochen', stats: [{ stat: 'armor', op: 'more', value: -1 }], duration: 3600, target: 'self', icon: 'armor_down:fire' },
          { op: 'knockback', force: 6, target: 'aoeSelf', radius: 6 },
          { op: 'vfx', fx: 'al_armor_shatter', at: 'self', scale: 2.4 },
        ],
      },
      speedMul: 1.3,
      dmgMul: 1.1,
      music: 'music_boss_schlackenbestie_p2',
      arenaState: 'al_halde_aufgewuehlt',
    },
  ],
  arena: 'arena_schlackenbestie',
  enrageAfter: 360,
  trophy: 'trophy_schlackenbestie',
  voiceProfile: 'Keine Stimme. Schleifender Stein, Kettenrasseln, ein tiefes Zischen wie Wasser auf Glut; beim Aufbrechen ein langes metallisches Reißen.',
  loot: 'loot_miniboss',
  tags: ['construct', 'slag', 'fireproof', 'heavy'],
  audio: { aggro: 'sfx_al_mb_schlackenbestie_aggro', hit: 'sfx_al_mb_schlackenbestie_hit', death: 'sfx_al_mb_schlackenbestie_death' },
};

export const AL_ASCHEPRIESTER: BossDef = {
  id: PRIESTER,
  introCutscene: 'cs_al_mb_aschepriester_intro',
  name: 'Aschepriester Vorn',
  title: 'Feldkaplan der Glutmark',
  region: REGION,
  category: 'miniboss',
  desc: 'Feldkaplan Vorn, hochgewachsen in Aschegewändern, das Weihrauchfass an langer Kette; das Buch in seiner Hand brennt seit siebenhundert Jahren. Er spricht jedem verbrannten Hohlen das Totengebet – dasselbe Gebet, Wort für Wort, neuntausendmal.',
  weakness: 'Zerschlagt die Aschehaufen, bevor er daraus Aschlinge weckt. Beim Geteilten Mal gehört ihr zusammen in den Kreis: Zu zweit getragen, erlischt es. Allein: in die Asche eines Haufens treten.',
  lore: '„Asche zu Asche. Und nichts dazwischen.“ Vorn glaubt nicht an Erlösung, nur an Ordnung: Wer verbrannt ist, bekommt sein Gebet. Den Segen des Feuers bietet er jedem an, der müde aussieht.',
  model: PRIESTER,
  scale: 1.7,
  radius: 1.05,
  hp: 2800,
  damage: 24,
  speed: 3,
  armor: 30,
  resist: { fire: 0.3, shadow: 0.3, holy: -0.2 },
  ccResist: 0.8,
  statusImmune: ['burn', 'fear', 'confuse', 'blind'],
  xp: 240,
  threat: 20,
  ai: { archetype: 'boss', params: { style: 1, min: 4.5, max: 7.5, turnRate: 160 } },
  attacks: [
    atk(PRIESTER, 'feuersaeulen', 'Feuersäulen', 'al_feuersaeule', T(6, 0, 30, 1.2, 0.6), 1.2, 'fire', 'cast_ground', { radius: 2.4, perTarget: 1, track: 0.5 }, {
      telegraph: 'circle',
      status: { id: 'burn', chance: 0.5, duration: 3 },
      vfx: 'pillar_fire',
    }),
    atk(PRIESTER, 'fassschwung', 'Fassschwung', 'melee_arc', T(3.5, 0, 4, 0.8, 0.7), 1.3, 'physical', 'attack_heavy', { radius: 4.5, arc: 150, knockback: 3 }, {
      telegraph: 'cone',
      status: { id: 'burn', chance: 0.3, duration: 2 },
      vfx: 'al_censer_swing',
    }),
    atk(PRIESTER, 'aschlinge', 'Aus der Asche', 'al_asche_wecken', T(16, 0, 30, 1.3, 0.7), 0, 'fire', 'summon', { count: 4, searchRadius: 30, cap: 6, spawnDelay: 0.8, perSource: 1, needsSource: 1 }, {
      telegraph: 'none',
      summon: 'al_aschling',
      vfx: 'spawn_fire',
      weight: 0.8,
    }),
    atk(PRIESTER, 'weihrauch', 'Weihrauchwurf', 'mortar', T(11, 3, 16, 0.9, 0.6), 0.6, 'shadow', 'cast1', { count: 1, radius: 3, delay: 1, lead: 0.2, zoneDuration: 7, zoneDmg: 0.15 }, {
      telegraph: 'circle',
      proj: 'al_weihrauchfass',
      zone: 'al_weihrauchwolke',
      status: { id: 'blind', chance: 1, duration: 1.5 },
      vfx: 'cloud_shadow',
      weight: 0.7,
    }),
    atk(PRIESTER, 'feuerstrahlen', 'Letzte Ölung', 'al_letzte_oelung', T(18, 0, 30, 1.4, 1), 0.45, 'fire', 'channel', { count: 2, length: 22, width: 1.2, duration: 7, tick: 0.25, sweepDeg: 224, moveTime: 3, moveSpeed: 2, unstoppable: 1 }, {
      telegraph: 'line',
      status: { id: 'burn', chance: 0.25, duration: 2 },
      vfx: 'beam_fire',
    }),
    atk(PRIESTER, 'letzte_seite', 'Die letzte Seite', 'spiral', T(20, 0, 30, 1, 0.8), 0.7, 'fire', 'special3', { arms: 3, count: 10, interval: 0.18, turnDeg: 14 }, {
      telegraph: 'ring',
      proj: 'al_buchglut',
      vfx: 'cast_fire',
      minDifficulty: DIFF_VERDAMMNIS,
    }),
    // ── mechanic carrier: Geteiltes Mal ──
    mechanic(PRIESTER, 'split_soak', 'Geteiltes Mal', { interval: 16, firstDelay: 5, radius: 3, sharedMul: 0.5, soloMul: 0.5 }, {
      windup: 4,
      dmg: 2.6,
      telegraph: 'circle',
      status: { id: 'burn', chance: 1, duration: 4 },
      vfx: 'al_split_mark',
      audio: 'sfx_al_mb_aschepriester_geteiltes_mal',
      anim: 'special1',
    }),
    // solo form of the mark: step into the ash of a heap
    mechanic(PRIESTER, 'al_mal_anker', 'Asche der Haufen', { anchors: 4, radius: 1.6 }),
    atk(PRIESTER, 'kehrvers', 'Kehrvers', 'wave', T(16, 0, 12, 1.2, 0.8), 1.1, 'fire', 'roar', { radius: 12, speed: 6, count: 2, interval: 1.6, gaps: 2, gapDeg: 55, rotateEach: 60, firstDelay: 6 }, {
      telegraph: 'ring',
      vfx: 'wave_ash',
      audio: 'sfx_al_mb_aschepriester_letzte_seite',
      ngPlus: true,
    }),
  ],
  phases: [
    {
      name: 'Litanei',
      hpBelow: 1,
      attacks: [`${PRIESTER}_feuersaeulen`, `${PRIESTER}_fassschwung`, `${PRIESTER}_aschlinge`, `${PRIESTER}_weihrauch`, `${PRIESTER}_kehrvers`],
      music: 'music_boss_aschepriester_p1',
      arenaState: 'al_kapelle_litanei',
    },
    {
      name: 'Letzte Ölung',
      hpBelow: 0.5,
      attacks: [`${PRIESTER}_feuersaeulen`, `${PRIESTER}_fassschwung`, `${PRIESTER}_weihrauch`, `${PRIESTER}_feuerstrahlen`, `${PRIESTER}_letzte_seite`, `${PRIESTER}_kehrvers`],
      mechanics: ['al_mal_anker', 'split_soak'],
      onEnter: {
        announce: 'Asche zu Asche. Und nichts dazwischen.',
        duration: 3,
        script: 'al_kapelle_ueberlauf',
        effects: [
          { op: 'knockback', force: 5, target: 'aoeSelf', radius: 5 },
          { op: 'vfx', fx: 'nova_fire_big', at: 'self', scale: 2 },
        ],
      },
      speedMul: 1.1,
      dmgMul: 1.1,
      music: 'music_boss_aschepriester_p2',
      arenaState: 'al_kapelle_oelung',
    },
  ],
  arena: 'arena_aschepriester',
  enrageAfter: 360,
  trophy: 'trophy_aschepriester',
  voiceProfile: 'Mann um 50, heiser vom Rauch, liturgischer Singsang ohne Wärme; gleichmäßiges Tempo, jede Zeile endet auf demselben Ton. Hustet nie, obwohl man es erwartet.',
  loot: 'loot_miniboss',
  tags: ['hollow', 'caster', 'fireproof'],
  audio: { aggro: 'sfx_al_mb_aschepriester_aggro', hit: 'sfx_al_mb_aschepriester_hit', death: 'sfx_al_mb_aschepriester_death' },
};

export const AL_WARDENS: BossDef[] = [AL_SCHLACKENBESTIE, AL_ASCHEPRIESTER];
