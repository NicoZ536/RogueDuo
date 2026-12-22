/**
 * Frostkrone — seal warden 2: fk_mb_eisgardist, Hauptmann Tjark (finale of fk_exp2, arena 'arena_eisgardist').
 *
 * Phase 1 "Wache": a disciplined duel — shield front ('weak_point' on his back), a three-beat halberd drill,
 * a shield charge that can be baited into pillars and a silencing shout.
 * Phase 2 "Eisgefängnis": co-op mechanic 'fk_ice_prison' (partner shatters the block; solo: break out for hp)
 * plus two thawed guards. Numbers of the prison live on the attack 'fk_eisgardist_eisgefaengnis'.
 */
import type { BossDef } from '../../../types';

export const FK_MB_EISGARDIST: BossDef = {
  id: 'fk_mb_eisgardist',
  introCutscene: 'cs_fk_mb_eisgardist_intro',
  name: 'Hauptmann Tjark',
  title: 'Eisgardist der Königin',
  region: 'frostkrone',
  category: 'miniboss',
  desc: 'Ein Hüne in dunklem Stahl, die Hellebarde aus Eis, das Visier zugefroren. Der Hohle hasst niemanden – er hält die Wache, die ihm keiner abgenommen hat.',
  weakness: 'Sein Schild deckt die Front: einer bindet, einer trifft den Rücken. Lockt den Schildsturm gegen eine Säule und zerschlagt den Eisblock um euren Partner sofort.',
  lore: '„Die Königin wünscht Ruhe.“ Tjark hat den Satz so oft gesagt, dass nichts anderes übrig ist. Er hat einen Verletzten festgehalten, bis das Eis kam, und hielt das für Hilfe.',
  voiceProfile:
    'Mann um 50, hohler Bariton hinter zugefrorenem Visier. Militärisch knapp, jedes Wort gleich laut, keine Betonung, keine Eile. Zwischen den Sätzen hört man das Eis in der Rüstung arbeiten.',
  model: 'fk_mb_eisgardist',
  scale: 1.7,
  radius: 0.9,
  hp: 3800,
  damage: 23,
  speed: 3.6,
  armor: 110,
  resist: { frost: 0.15, physical: 0.1, lightning: -0.15 },
  ccResist: 0.8,
  statusImmune: ['freeze', 'fear', 'confuse'],
  xp: 264,
  threat: 22,
  loot: 'loot_miniboss',
  ai: {
    archetype: 'boss',
    params: {
      stop: 1,
      comboGap: 1,
      turnRate: 149, // °/s; while winding up he does not turn → flank window
      weakPointArc: 120, // rear arc in degrees (mechanic fk_shield_front)
      weakPointMul: 1.5, // damage multiplier from behind
      frontArc: 120, // shield arc
      frontDamageMul: 0.5, // damage through the shield while he is not attacking; piercing shots end there
      salute: 1.2, // seconds of salute before his first attack (cannot be damaged during it, does not attack)
    },
  },
  arena: 'arena_eisgardist',
  trophy: 'trophy_eisgardist',
  enrageAfter: 270,
  attacks: [
    {
      id: 'fk_eisgardist_stoss',
      name: 'Hellebardenstoß',
      pattern: 'thrust',
      cooldown: 2.6,
      range: [0, 5],
      windup: 0.6,
      recover: 0.5,
      dmg: 1,
      dtype: 'physical',
      params: { length: 5.5, width: 1.2, lunge: 0.6 },
      anim: 'attack1',
      telegraph: 'line',
      vfx: 'slash_frost',
      audio: 'sfx_fk_halberd_thrust',
    },
    {
      id: 'fk_eisgardist_hellebardenfolge',
      name: 'Hellebardenfolge',
      pattern: 'fk_halberd_combo',
      cooldown: 7,
      range: [0, 4.5],
      windup: 0.9,
      recover: 1,
      dmg: 1,
      dtype: 'physical',
      params: {
        interval: 0.65, // seconds between the beats; every beat gets its own telegraph of this length
        radius: 4.2,
        arc1: 120, // beat 1: cone to the front
        arc2: 170, // beat 2: wide back-hand cone
        thrustLength: 7.5, // beat 3: line thrust
        thrustWidth: 1.4,
        thrustDmgMul: 1.3,
        step: 1.2, // metres he advances before each beat
        retarget: 1, // re-aims at the start of each beat, then locks
      },
      status: { id: 'chill', chance: 0.5 },
      anim: 'attack3',
      telegraph: 'cone',
      vfx: 'slash_frost',
      audio: 'sfx_fk_halberd_combo',
    },
    {
      id: 'fk_eisgardist_schildsturm',
      name: 'Schildsturm',
      pattern: 'charge',
      cooldown: 10,
      range: [5, 16],
      windup: 1,
      recover: 0.8,
      dmg: 1.5,
      dtype: 'physical',
      params: {
        distance: 14,
        speed: 17,
        width: 2.4,
        knockback: 16,
        wallStun: 2, // hitting a wall or a pillar stuns him — the reward for baiting
        breaksProps: 1, // shatters fk_ice_pillar_cracked on the path
      },
      anim: 'block',
      telegraph: 'line',
      weight: 0.8,
      vfx: 'hit_frost',
      audio: 'sfx_fk_shield_ram',
    },
    {
      id: 'fk_eisgardist_ruhe',
      name: '„Ruhe!“',
      pattern: 'ring',
      cooldown: 16,
      range: [0, 9],
      windup: 1.1,
      recover: 0.7,
      dmg: 0.6,
      dtype: 'frost',
      params: { radius: 9, ringWidth: 1.6, speed: 10 },
      status: { id: 'silence', chance: 1, duration: 2 },
      anim: 'roar',
      telegraph: 'ring',
      weight: 0.7,
      vfx: 'nova_frost',
      audio: 'sfx_fk_tjark_ruhe',
    },
    {
      id: 'fk_eisgardist_eisgefaengnis',
      name: 'Eisgefängnis',
      pattern: 'fk_ice_prison_cast',
      cooldown: 20,
      range: [0, 40],
      windup: 1,
      recover: 0.6,
      dmg: 2.2, // burst when the prison runs out unbroken
      dtype: 'frost',
      params: {
        needsLos: 0,
        radius: 1.6,
        trackUntil: 0.35, // the circle follows the target until 0.35 s before it closes — dash out late
        prisonDuration: 6,
        blockHpPctBossHp: 0.006, // block hp as a fraction of the caster's max hp
        fireDamageMul: 2, // fire melts the block twice as fast
        freeIframes: 0.6, // invulnerability of the freed player
        soloEscapePresses: 3, // solo / partner downed: dash presses to break out …
        soloEscapeHpCost: 0.2, // … for this fraction of max hp
        coldOnRelease: 30, // cold meter added when the timer runs out
      },
      anim: 'cast_ground',
      telegraph: 'circle',
      vfx: 'fk_ice_prison',
      audio: 'sfx_fk_ice_prison',
    },
    {
      id: 'fk_eisgardist_garde_wecken',
      name: 'Wachablösung',
      pattern: 'fk_thaw_frozen',
      cooldown: 30,
      range: [0, 99],
      windup: 1.6,
      recover: 0.8,
      dmg: 0,
      dtype: 'frost',
      params: { searchRadius: 40, count: 2, maxAlive: 2, xpMul: 0, nearestToCaster: 1, needsLos: 0 },
      anim: 'summon',
      summon: 'fk_reifklinge',
      telegraph: 'circle',
      vfx: 'fk_thaw',
      audio: 'sfx_fk_tjark_command',
    },
    {
      // Albtraum+: drags the halberd across the floor — a travelling ridge of ice spikes.
      id: 'fk_eisgardist_frostschneise',
      name: 'Frostschneise',
      pattern: 'fk_ice_wave',
      cooldown: 12,
      range: [4, 16],
      windup: 0.9,
      recover: 0.7,
      dmg: 1.1,
      dtype: 'frost',
      params: { count: 1, width: 3, speed: 11, travel: 16, iceSpacing: 4, iceDuration: 6 },
      status: { id: 'chill', chance: 1, stacks: 2 },
      anim: 'attack_heavy',
      zone: 'fk_zone_glatteis',
      telegraph: 'rect',
      weight: 0.6,
      vfx: 'pillar_frost',
      audio: 'sfx_fk_halberd_drag',
      minDifficulty: 2,
    },
    {
      // Ewige Finsternis: "Appell" — thawed guards gain might and cannot be staggered for 8 s.
      id: 'fk_eisgardist_appell',
      name: 'Appell',
      pattern: 'buff_allies',
      cooldown: 22,
      range: [0, 99],
      windup: 1,
      recover: 0.5,
      dmg: 0,
      dtype: 'physical',
      params: { radius: 30, duration: 8, unstoppable: 1 },
      status: { id: 'might', chance: 1, duration: 8 },
      anim: 'roar',
      telegraph: 'none',
      weight: 0.5,
      vfx: 'aura_frost',
      audio: 'sfx_fk_tjark_command',
      ngPlus: true,
    },
    {
      id: 'fk_eisgardist_letzte_wache',
      name: 'Letzte Wache',
      pattern: 'enrage',
      cooldown: 0,
      range: [0, 99],
      windup: 1.5,
      recover: 0.5,
      dmg: 0,
      dtype: 'frost',
      params: { dmgMul: 1.5, speedMul: 1.2, cooldownMul: 0.6 },
      weight: 0,
      status: { id: 'enrage', chance: 1 },
      anim: 'roar',
      telegraph: 'none',
      vfx: 'nova_frost_big',
      audio: 'sfx_fk_tjark_ruhe',
    },
  ],
  phases: [
    {
      name: 'Wache',
      hpBelow: 1,
      attacks: [
        'fk_eisgardist_stoss',
        'fk_eisgardist_hellebardenfolge',
        'fk_eisgardist_schildsturm',
        'fk_eisgardist_ruhe',
        'fk_eisgardist_frostschneise',
        'fk_eisgardist_letzte_wache',
      ],
      mechanics: ['fk_shield_front', 'fk_arena_state'],
      onEnter: { announce: 'Er salutiert. Dann senkt er die Hellebarde.', duration: 1.2 },
      music: 'music_boss_eisgardist_p1',
      arenaState: 'galerie_wache',
    },
    {
      name: 'Eisgefängnis',
      hpBelow: 0.4,
      attacks: [
        'fk_eisgardist_stoss',
        'fk_eisgardist_hellebardenfolge',
        'fk_eisgardist_schildsturm',
        'fk_eisgardist_ruhe',
        'fk_eisgardist_eisgefaengnis',
        'fk_eisgardist_garde_wecken',
        'fk_eisgardist_frostschneise',
        'fk_eisgardist_appell',
        'fk_eisgardist_letzte_wache',
      ],
      mechanics: ['fk_shield_front', 'fk_ice_prison', 'fk_arena_state'],
      onEnter: {
        announce: '„Die Königin wünscht Ruhe.“ Das Eis greift nach euch.',
        effects: [
          { op: 'knockback', force: 5, target: 'aoeSelf', radius: 6 },
          { op: 'status', status: 'chill', stacks: 2, target: 'aoeSelf', radius: 6 },
          { op: 'vfx', fx: 'nova_frost_big', at: 'self' },
        ],
        // Forces 'fk_eisgardist_garde_wecken' as the first action of the phase.
        script: 'fk_eisgardist_p2_enter',
        duration: 2,
      },
      speedMul: 1.1,
      dmgMul: 1.15,
      music: 'music_boss_eisgardist_p2',
      arenaState: 'galerie_eis',
    },
  ],
  minStage: 2,
  tags: ['hollow', 'iceguard', 'humanoid', 'frontal_shield', 'large', 'ice_sure'],
  audio: { aggro: 'sfx_fk_tjark_salute', hit: 'sfx_fk_steel_hit', death: 'sfx_fk_tjark_death' },
};
