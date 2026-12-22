/**
 * Frostkrone — seal warden 1: fk_mb_frostwyrm (finale of fk_exp1, arena 'arena_frostwyrm').
 *
 * Phase 1 "Am Grat" is a positional duel on the ridge (breath leaves black ice, tail covers the rear, burrow
 * re-positions). Phase 2 "Sturm": the wyrm circles the arena edge untargetable and rakes it with breath lanes;
 * co-op mechanic 'fk_twin_braziers' (light both braziers within 3 s) drops it blinded into the centre.
 * The mechanic reads its numbers from the carrier attack 'fk_frostwyrm_sturmkreisen'.
 */
import type { BossDef } from '../../../types';

export const FK_MB_FROSTWYRM: BossDef = {
  id: 'fk_mb_frostwyrm',
  introCutscene: 'cs_fk_mb_frostwyrm_intro',
  name: 'Der Frostwyrm',
  title: 'Altwesen der Nordgipfel',
  region: 'frostkrone',
  category: 'miniboss',
  desc: 'Ein Leib aus Eisschollen, ein Geweih aus Zapfen, im Rachen eisblaues Licht. Er liegt seit siebenhundert Wintern vor demselben Tor.',
  weakness: 'Schwach gegen Feuer. Im Sturm ist er unerreichbar – entzündet beide Feuerschalen zugleich, dann stürzt er geblendet in die Mitte.',
  lore: 'Die Bergfürsten von Hochfirn erzählten ihren Kindern von einem Wyrm, der ein Mädchen über den Pass trug. Das Mädchen wurde Königin. Der Wyrm ist dort geblieben, wo sie hineinging.',
  voiceProfile:
    'Keine Sprache. Langes, tiefes Ausatmen wie Wind in einer Gletscherspalte; knackendes Eis bei jeder Bewegung. Ein einzelner fragender, fast hündischer Laut, als er die Bundringe wittert.',
  model: 'fk_mb_frostwyrm',
  scale: 2.4,
  radius: 1.5,
  hp: 3900,
  damage: 26,
  speed: 4.2,
  armor: 40,
  resist: { frost: 0.25, fire: -0.15, physical: 0.1 },
  ccResist: 0.85,
  statusImmune: ['chill', 'freeze', 'fear', 'confuse', 'root', 'sanded'],
  xp: 264,
  threat: 22,
  loot: 'loot_miniboss',
  ai: {
    archetype: 'boss',
    params: {
      stop: 1.4,
      comboGap: 1.1, // minimum pause between two attacks
      turnRate: 137, // °/s
    },
  },
  arena: 'arena_frostwyrm',
  trophy: 'trophy_frostwyrm',
  enrageAfter: 240,
  attacks: [
    {
      id: 'fk_frostwyrm_biss',
      name: 'Biss',
      pattern: 'thrust',
      cooldown: 3,
      range: [0, 4.2],
      windup: 0.6,
      recover: 0.5,
      dmg: 1,
      dtype: 'physical',
      params: { length: 4.8, width: 1.6, lunge: 1.5, knockback: 6 },
      anim: 'attack1',
      telegraph: 'line',
      vfx: 'slash_frost',
      audio: 'sfx_fk_wyrm_bite',
    },
    {
      id: 'fk_frostwyrm_frostatem',
      name: 'Frostatem',
      pattern: 'breath',
      cooldown: 8,
      range: [0, 9],
      windup: 1,
      recover: 0.8,
      dmg: 0.5,
      dtype: 'frost',
      // Sweeps 40° towards the target's side; every 2.5 m along the cone a fk_zone_glatteis stays behind.
      params: { length: 9, arc: 50, duration: 1.6, tickInterval: 0.4, sweepDeg: 40, zoneSpacing: 2.5, zoneDmg: -1 }, // −1: black ice is slippery, it never hurts
      status: { id: 'chill', chance: 1 },
      anim: 'special1',
      zone: 'fk_zone_glatteis',
      telegraph: 'cone',
      vfx: 'fk_wyrm_breath',
      audio: 'sfx_fk_wyrm_breath',
    },
    {
      id: 'fk_frostwyrm_schwanzschlag',
      name: 'Schwanzschlag',
      pattern: 'fk_tail_sweep',
      cooldown: 5,
      range: [0, 4.6],
      windup: 0.9,
      recover: 0.7,
      dmg: 1.2,
      dtype: 'physical',
      params: { radius: 5, arc: 200, knockback: 14, rearArc: 200, priority: 1 },
      anim: 'spin',
      telegraph: 'cone',
      vfx: 'slash_physical_big',
      audio: 'sfx_fk_wyrm_tail',
    },
    {
      id: 'fk_frostwyrm_auftauchen',
      name: 'Aus dem Schnee',
      pattern: 'fk_burrow_emerge',
      cooldown: 13,
      range: [0, 30],
      windup: 1.2,
      recover: 0.9,
      dmg: 1.5,
      dtype: 'physical',
      params: {
        submergeTime: 0.8, // dives (untargetable) before the telegraph appears
        travelTime: 1.4, // underground travel; a snow ridge shows the path
        radius: 3,
        trackUntil: 0.5, // the emerge circle follows the target until 0.5 s before the hit
        knockback: 14,
        firstDelay: 9,
        needsLos: 0,
        shardCount: 8, // radial fk_proj_eissplitter on emerge
        shardDmgMul: 0.4,
      },
      anim: 'burrow',
      proj: 'fk_proj_eissplitter',
      telegraph: 'circle',
      weight: 0.8,
      vfx: 'ground_crack_frost',
      audio: 'sfx_fk_wyrm_emerge',
    },
    {
      // Phase 2 carrier: state attack that drives the circling flight; numbers of 'fk_twin_braziers' live here.
      id: 'fk_frostwyrm_sturmkreisen',
      name: 'Sturmkreisen',
      pattern: 'fk_storm_circle',
      cooldown: 0,
      range: [0, 99],
      windup: 1.5,
      recover: 0,
      dmg: 0,
      dtype: 'frost',
      params: {
        circleRadiusPct: 0.92, // flight ellipse as a fraction of the arena half extents
        circleSpeed: 7,
        maxCircleTime: 26, // lands on its own after this long without a successful ignition
        selfLandDuration: 5, // … and stays grounded (not stunned) this long
        igniteWindow: 3, // both braziers must burn within this window
        igniteHold: 1.5, // interaction hold time, interrupted by damage
        crashStun: 8, // blinded and vulnerable in the centre
        crashDamageTaken: 0.2, // bonus damage taken while blinded
        ngOrdered: 1, // Ewige Finsternis: the bowls carry the signs I and II
        soloEcho: 1, // solo: the first brazier leaves a Seelenecho that lights the second one after igniteHold
      },
      anim: 'special2',
      telegraph: 'none',
      weight: 0,
      vfx: 'fk_blizzard_front',
      audio: 'sfx_fk_wyrm_takeoff',
    },
    {
      id: 'fk_frostwyrm_atembahnen',
      name: 'Atembahnen',
      pattern: 'fk_breath_lanes',
      cooldown: 6,
      range: [0, 99],
      windup: 1.4,
      recover: 0.6,
      dmg: 1.3,
      dtype: 'frost',
      params: {
        air: 1, // usable only while circling
        needsLos: 0,
        iceSpacing: 5, // one patch of black ice every 5 m along a lane
        lanes: 3,
        laneWidth: 3,
        laneGap: 3.5, // safe strip between two lanes
        stagger: 0.5, // delay between consecutive lanes
        iceDuration: 8, // each lane leaves slippery ground for this long
      },
      status: { id: 'chill', chance: 1, stacks: 2 },
      anim: 'special1',
      zone: 'fk_zone_glatteis',
      telegraph: 'rect',
      vfx: 'fk_wyrm_breath',
      audio: 'sfx_fk_wyrm_strafe',
    },
    {
      // Albtraum+: three-armed spiral of crest shards while grounded.
      id: 'fk_frostwyrm_zapfenkamm',
      name: 'Zapfenkamm',
      pattern: 'spiral',
      cooldown: 14,
      range: [0, 12],
      windup: 0.9,
      recover: 0.8,
      dmg: 0.6,
      dtype: 'frost',
      params: { arms: 3, duration: 2.4, interval: 0.15, rotSpeed: 110 },
      status: { id: 'chill', chance: 0.5 },
      anim: 'roar',
      proj: 'fk_proj_eissplitter',
      telegraph: 'circle',
      weight: 0.6,
      vfx: 'nova_frost',
      audio: 'sfx_fk_wyrm_crest',
      minDifficulty: 2,
    },
    {
      // Ewige Finsternis: lanes along both axes at once — only the grid cells between them are safe.
      id: 'fk_frostwyrm_gitteratem',
      name: 'Gitteratem',
      pattern: 'fk_breath_lanes',
      cooldown: 16,
      range: [0, 99],
      windup: 1.6,
      recover: 0.8,
      dmg: 1.3,
      dtype: 'frost',
      params: { air: 1, needsLos: 0, iceSpacing: 5, lanes: 2, laneWidth: 3, laneGap: 5, stagger: 0.4, cross: 1, iceDuration: 8 },
      status: { id: 'chill', chance: 1, stacks: 2 },
      anim: 'special1',
      zone: 'fk_zone_glatteis',
      telegraph: 'rect',
      weight: 0.6,
      vfx: 'fk_wyrm_breath',
      audio: 'sfx_fk_wyrm_strafe',
      ngPlus: true,
    },
    {
      id: 'fk_frostwyrm_raserei',
      name: 'Wintergrimm',
      pattern: 'enrage',
      cooldown: 0,
      range: [0, 99],
      windup: 1.5,
      recover: 0.5,
      dmg: 0,
      dtype: 'frost',
      params: { dmgMul: 1.5, speedMul: 1.25, cooldownMul: 0.6 },
      weight: 0,
      status: { id: 'enrage', chance: 1 },
      anim: 'roar',
      telegraph: 'none',
      vfx: 'nova_frost_big',
      audio: 'sfx_fk_wyrm_roar',
    },
  ],
  phases: [
    {
      name: 'Am Grat',
      hpBelow: 1,
      attacks: ['fk_frostwyrm_biss', 'fk_frostwyrm_frostatem', 'fk_frostwyrm_schwanzschlag', 'fk_frostwyrm_auftauchen', 'fk_frostwyrm_zapfenkamm', 'fk_frostwyrm_raserei'],
      mechanics: ['fk_arena_state'],
      onEnter: { announce: 'Etwas hebt den Schnee vor dem Tor. Es hat lange gewartet.', duration: 1.5 },
      music: 'music_boss_frostwyrm_p1',
      arenaState: 'grat_ruhe',
    },
    {
      name: 'Sturm',
      hpBelow: 0.5,
      attacks: [
        'fk_frostwyrm_sturmkreisen',
        'fk_frostwyrm_atembahnen',
        'fk_frostwyrm_gitteratem',
        'fk_frostwyrm_biss',
        'fk_frostwyrm_schwanzschlag',
        'fk_frostwyrm_zapfenkamm',
        'fk_frostwyrm_raserei',
      ],
      mechanics: ['fk_twin_braziers', 'fk_arena_state'],
      onEnter: {
        announce: 'Der Wyrm steigt in den Sturm. Nur Feuer holt ihn herab.',
        effects: [
          { op: 'knockback', force: 6, target: 'aoeSelf', radius: 7 },
          { op: 'vfx', fx: 'nova_frost_big', at: 'self', scale: 1.5 },
        ],
        script: 'fk_braziers_extinguish',
        duration: 2.5,
      },
      speedMul: 1.1,
      dmgMul: 1.1,
      music: 'music_boss_frostwyrm_p2',
      arenaState: 'grat_sturm',
    },
  ],
  minStage: 1,
  tags: ['ancient', 'ice', 'serpent', 'large', 'ice_sure'],
  audio: { aggro: 'sfx_fk_wyrm_roar', hit: 'sfx_fk_ice_hit', death: 'sfx_fk_wyrm_death' },
};
