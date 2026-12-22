/**
 * Der Abgrund — region-flavoured boons (shrines / room rewards while in the region) and expedition modifiers.
 * Boons are real ModBundles: triggers, ability mods by tag / slot, stats and one script flag ('gravity_resist').
 * Conventions follow the existing content: fraction stats use op 'add', armor 'inc', ability params 'more'.
 */
import type { BoonDef, ExpeditionModifierDef, ProjectileDef } from '../../../types';

export const AB_BOON_PROJECTILES: ProjectileDef[] = [
  { id: 'ab_boon_splitter', speed: 16, radius: 0.25, lifetime: 0.45, pierce: 1, visual: 'shard_arcane', tags: ['projectile', 'physical'] },
];

export const AB_BOONS: BoonDef[] = [
  {
    id: 'boon_ab_widerhall',
    name: 'Widerhall',
    desc: 'Fähigkeitstreffer hallen nach: höchstens alle 2 s trifft ein Echo alle Gegner im Umkreis von 2,5 m um das Ziel mit 50 % deines Angriffsschadens als Arkanschaden. Deine Fähigkeiten erholen sich 10 % schneller.',
    icon: 'bell:arcane',
    rarity: 'rare',
    bundle: {
      abilityMods: [{ ability: 'slot:skill', param: 'recover', op: 'more', value: -0.1 }],
      triggers: [
        {
          id: 'boon_ab_widerhall_echo',
          on: 'onSkillHit',
          icd: 2,
          effects: [{ op: 'damage', coeff: 0.5, dtype: 'arcane', target: 'aoeTarget', radius: 2.5, tags: ['aoe', 'echo'], canCrit: false, vfx: 'ab_echo_ghost' }],
        },
      ],
    },
    maxStacks: 2,
    tags: ['abgrund', 'echo', 'aoe'],
  },
  {
    id: 'boon_ab_leerenschritt',
    name: 'Leerenschritt',
    desc: 'Dein Ausweichen reicht 20 % weiter und reißt am Startpunkt die Luft auf: Gegner im Umkreis von 3 m erhalten 2 Stapel Leerenberührt.',
    icon: 'teleport:void',
    rarity: 'uncommon',
    bundle: {
      abilityMods: [{ ability: 'slot:dash', param: 'range', op: 'more', value: 0.2 }],
      triggers: [
        {
          id: 'boon_ab_leerenschritt_riss',
          on: 'onDash',
          effects: [
            { op: 'status', status: 'voidtouched', stacks: 2, target: 'aoeSelf', radius: 3 },
            { op: 'vfx', fx: 'ab_rift_open', at: 'self', scale: 0.6 },
          ],
        },
      ],
    },
    tags: ['abgrund', 'dash', 'shadow'],
  },
  {
    id: 'boon_ab_schwerelos',
    name: 'Schwerelos',
    desc: 'Schwerewechsel, Sog und Zug wirken auf dich nur halb so stark. +6 % Bewegungstempo, Ausweichen lädt 10 % schneller.',
    icon: 'feather:arcane',
    rarity: 'common',
    bundle: {
      stats: [
        { stat: 'moveSpeed', op: 'add', value: 0.06 },
        { stat: 'dashCdr', op: 'add', value: 0.1 },
      ],
      // Read by the gravity / pull code paths: halves forced movement from hz_gravity_shift and pull patterns.
      flags: ['gravity_resist'],
    },
    tags: ['abgrund', 'movement'],
  },
  {
    id: 'boon_ab_splitterhaut',
    name: 'Splitterhaut',
    desc: 'Wirst du getroffen, zerspringt eine Kristallschicht: 6 Splitter fliegen ringförmig los und verursachen je 35 % Angriffsschaden (alle 3 s). +10 % Rüstung.',
    icon: 'shard:arcane',
    rarity: 'common',
    bundle: {
      stats: [{ stat: 'armor', op: 'inc', value: 0.1 }],
      triggers: [
        {
          id: 'boon_ab_splitterhaut_ring',
          on: 'onDamaged',
          icd: 3,
          effects: [{ op: 'projectile', proj: 'ab_boon_splitter', count: 6, coeff: 0.35, dtype: 'physical', aim: 'ring', tags: ['projectile', 'physical'] }],
        },
      ],
    },
    maxStacks: 3,
    tags: ['abgrund', 'defense', 'projectile'],
  },
  {
    id: 'boon_ab_zweistimmig',
    name: 'Zweistimmig',
    desc: 'Jede Synergie mit deinem Partner gibt 6 Seelenenergie und stärkt euch beide 6 s lang um 12 % Schaden (bis zu 3 Stapel). Nach einem Seelenakt sind deine Abklingzeiten um 20 % verkürzt.',
    icon: 'duo:soul',
    rarity: 'epic',
    bundle: {
      triggers: [
        {
          id: 'boon_ab_zweistimmig_synergie',
          on: 'onSynergy',
          icd: 1,
          effects: [
            { op: 'soulEnergy', amount: 6 },
            { op: 'buff', id: 'boon_ab_zweistimmig', name: 'Zweistimmig', stats: [{ stat: 'power', op: 'add', value: 0.12 }], duration: 6, maxStacks: 3, target: 'allies', icon: 'duo:soul' },
          ],
        },
        { id: 'boon_ab_zweistimmig_akt', on: 'onSoulAct', effects: [{ op: 'cooldown', pct: 0.2 }] },
      ],
    },
    tags: ['abgrund', 'coop', 'soul'],
    needsPartner: true,
    duoWith: 'boon_ab_kanon',
  },
  {
    id: 'boon_ab_kanon',
    name: 'Kanon',
    desc: 'Wirkst du eine Fähigkeit, während dein Partner höchstens 10 m entfernt ist, setzt er ein: 4 s lang +20 % Zaubertempo und +15 % Angriffstempo für ihn (alle 8 s). Zauber haben 8 % kürzere Abklingzeit.',
    icon: 'music:arcane',
    rarity: 'rare',
    bundle: {
      abilityMods: [{ ability: 'tag:spell', param: 'cooldown', op: 'more', value: -0.08 }],
      triggers: [
        {
          id: 'boon_ab_kanon_einsatz',
          on: 'onCast',
          cond: { partnerWithin: 10 },
          icd: 8,
          effects: [
            {
              op: 'buff', id: 'boon_ab_kanon', name: 'Kanon', duration: 4, target: 'partner', icon: 'music:arcane',
              stats: [{ stat: 'castSpeed', op: 'add', value: 0.2 }, { stat: 'attackSpeed', op: 'add', value: 0.15 }],
            },
          ],
        },
      ],
    },
    tags: ['abgrund', 'coop', 'spell'],
    needsPartner: true,
    duoWith: 'boon_ab_zweistimmig',
  },
  {
    id: 'boon_ab_implosion',
    name: 'Implosionskeim',
    desc: 'Getötete Gegner implodieren (alle 2,5 s): Gegner im Umkreis von 5 m werden herangezogen, dann trifft eine Explosion mit 90 % Angriffsschaden alles im Umkreis von 3 m. Explosive Fähigkeiten haben 10 % kürzere Abklingzeit.',
    icon: 'explosion:arcane',
    rarity: 'rare',
    bundle: {
      abilityMods: [{ ability: 'tag:explosive', param: 'cooldown', op: 'more', value: -0.1 }],
      triggers: [
        {
          id: 'boon_ab_implosion_kill',
          on: 'onKill',
          icd: 2.5,
          effects: [
            // Negative force pulls towards the event target (see docs → Engine-Anforderungen, "Segen").
            { op: 'knockback', force: -4, target: 'aoeTarget', radius: 5 },
            { op: 'damage', coeff: 0.9, dtype: 'arcane', target: 'aoeTarget', radius: 3, tags: ['aoe', 'explosive'], vfx: 'ab_implosion_pull' },
          ],
        },
      ],
    },
    tags: ['abgrund', 'aoe', 'explosive'],
  },
  {
    id: 'boon_ab_spiegelfacette',
    name: 'Spiegelfacette',
    desc: 'Erleidest du Schaden, legt sich alle 6 s eine Facette um dich (Schild in Höhe von 8 % deiner Lebenspunkte, 4 s). Bricht ein Schild, zerspringt er: 120 % Angriffsschaden im Umkreis von 4 m, getroffene Gegner werden verwundbar. Schildfähigkeiten haben 12 % kürzere Abklingzeit.',
    icon: 'mirror:arcane',
    rarity: 'epic',
    bundle: {
      abilityMods: [{ ability: 'tag:shield', param: 'cooldown', op: 'more', value: -0.12 }],
      triggers: [
        { id: 'boon_ab_spiegelfacette_schild', on: 'onDamaged', icd: 6, effects: [{ op: 'shield', pctMaxHp: 0.08, duration: 4, target: 'self' }] },
        {
          id: 'boon_ab_spiegelfacette_bruch',
          on: 'onShieldBreak',
          icd: 1.5,
          effects: [
            { op: 'damage', coeff: 1.2, dtype: 'arcane', target: 'aoeSelf', radius: 4, tags: ['aoe'], vfx: 'shatter_arcane' },
            { op: 'status', status: 'vulnerable', duration: 4, target: 'aoeSelf', radius: 4 },
          ],
        },
      ],
    },
    tags: ['abgrund', 'defense', 'shield'],
  },
];

export const AB_MODIFIERS: ExpeditionModifierDef[] = [
  {
    id: 'mod_ab_schwerkraftsturm',
    name: 'Schwerkraftsturm',
    desc: 'In jedem Kampfraum wechselt die Schwerkraft – doppelt so oft und 20 % stärker als im Abgrund üblich. Leerenkanten gibt es dort, wo das Gebiet welche hat.',
    icon: 'tornado:arcane',
    risk: 0.2,
    script: 'ab_mod_gravity_storm',
    params: { intervalMul: 0.5, pullSpeedMul: 1.2, everyCombatRoom: 1 },
  },
  {
    id: 'mod_ab_hallende_leere',
    name: 'Hallende Leere',
    desc: 'Jeder Gegnerangriff kehrt nach 1,5 s als Echo mit 35 % Schaden zurück. Eure Fähigkeiten hallen ebenfalls nach – mit 20 % Schaden.',
    icon: 'bell:void',
    risk: 0.25,
    script: 'ab_mod_echo',
    params: { echoDelay: 1.5, enemyEchoPct: 0.35, playerEchoPct: 0.2, bossAttacks: 1 },
  },
];
