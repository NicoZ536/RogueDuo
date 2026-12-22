/**
 * Frostkrone — region-flavoured run boons (shrines / events of the region) and expedition modifiers.
 *
 * Ability parameter conventions used by the mods: `st_<status>` = application chance, `coeff`, `duration`,
 * `cooldown` (see the class ability data). Engine flags introduced here (docs/regions/frostkrone.md):
 *  - 'fk_cold_slow_30'  the cold meter of hz_frost_aura rises 30 % slower for the owner
 *  - 'fk_ice_sure'      the owner ignores the inertia of hz_ice_floor / 'slippery' zones (dash bonus stays)
 */
import type { BoonDef, ExpeditionModifierDef } from '../../../types';

export const FK_BOONS: BoonDef[] = [
  {
    id: 'boon_fk_feuerschalenglut',
    name: 'Glut der Feuerschale',
    desc: 'Du trägst die Wärme mit: +20 % Frostresistenz, die Kälte steigt 30 % langsamer. Alle 5 s heilst du dich um 1,5 % deiner maximalen LP – und deinen Partner, wenn er höchstens 5 m entfernt steht.',
    icon: 'flame:fire',
    rarity: 'rare',
    bundle: {
      stats: [{ stat: 'res_frost', op: 'add', value: 0.2 }],
      flags: ['fk_cold_slow_30'],
      triggers: [
        { id: 'boon_fk_feuerschalenglut_self', on: 'onInterval', interval: 5, effects: [{ op: 'heal', pctMaxHp: 0.015, target: 'self', vfx: 'heal_fire' }] },
        {
          id: 'boon_fk_feuerschalenglut_partner',
          on: 'onInterval',
          interval: 5,
          cond: { partnerWithin: 5 },
          effects: [{ op: 'heal', pctMaxHp: 0.015, target: 'partner', vfx: 'heal_fire' }],
        },
      ],
    },
    tags: ['frost', 'fire', 'heal', 'coop'],
    duoWith: 'boon_fk_zweisam',
  },
  {
    id: 'boon_fk_reifschneide',
    name: 'Reifschneide',
    desc: 'Deine Nahkampffähigkeiten unterkühlen mit 35 % Chance. Treffer gegen eingefrorene Gegner lassen das Eis splittern: 60 % Frostschaden im Umkreis von 2,5 m.',
    icon: 'sword:frost',
    rarity: 'uncommon',
    bundle: {
      abilityMods: [{ ability: 'tag:melee', param: 'st_chill', op: 'add', value: 0.35 }],
      triggers: [
        {
          id: 'boon_fk_reifschneide_shatter',
          on: 'onHit',
          cond: { targetStatus: 'freeze' },
          icd: 0.5,
          effects: [{ op: 'damage', coeff: 0.6, dtype: 'frost', target: 'aoeTarget', radius: 2.5, tags: ['aoe', 'frost'], vfx: 'shatter_frost' }],
        },
      ],
    },
    maxStacks: 2,
    tags: ['frost', 'melee'],
  },
  {
    id: 'boon_fk_splitterhagel',
    name: 'Splitterhagel',
    desc: 'Kritische Treffer schleudern drei Eissplitter auf das Ziel (je 35 % Frostschaden, höchstens alle 1,5 s). Deine Geschossfähigkeiten unterkühlen mit 15 % Chance.',
    icon: 'icicle:frost',
    rarity: 'rare',
    bundle: {
      abilityMods: [{ ability: 'tag:projectile', param: 'st_chill', op: 'add', value: 0.15 }],
      triggers: [
        {
          id: 'boon_fk_splitterhagel_crit',
          on: 'onCrit',
          icd: 1.5,
          effects: [{ op: 'projectile', proj: 'fk_proj_segenssplitter', count: 3, spreadDeg: 30, coeff: 0.35, dtype: 'frost', aim: 'target', tags: ['projectile', 'frost'] }],
        },
      ],
    },
    maxStacks: 2,
    tags: ['frost', 'projectile', 'crit'],
  },
  {
    id: 'boon_fk_wiegenlied',
    name: 'Summen des Wiegenlieds',
    desc: 'Fällst du unter 35 % LP, erstarren alle Gegner im Umkreis von 6 m für 2,5 s, und du erhältst einen Schild über 15 % deiner maximalen LP (einmal alle 45 s). Kontrollfähigkeiten wirken 20 % länger.',
    icon: 'music:frost',
    rarity: 'epic',
    bundle: {
      abilityMods: [{ ability: 'tag:control', param: 'duration', op: 'inc', value: 0.2 }],
      triggers: [
        {
          id: 'boon_fk_wiegenlied_hush',
          on: 'onLowHp',
          cond: { hpBelow: 0.35 },
          icd: 45,
          effects: [
            { op: 'status', status: 'freeze', duration: 2.5, target: 'aoeSelf', radius: 6 },
            { op: 'shield', pctMaxHp: 0.15, duration: 5, target: 'self' },
            { op: 'vfx', fx: 'nova_frost', at: 'self', scale: 1.5 },
          ],
        },
      ],
    },
    tags: ['frost', 'control', 'defense'],
  },
  {
    id: 'boon_fk_tauwetter',
    name: 'Tauwetter',
    desc: 'Feuerfähigkeiten verursachen 15 % mehr Schaden, dazu +10 % Feuerschaden. Feuertreffer gegen unterkühlte Gegner machen sie 4 s lang nass und verwundbar.',
    icon: 'drop:fire',
    rarity: 'rare',
    bundle: {
      stats: [{ stat: 'dmg_fire', op: 'inc', value: 0.1 }],
      abilityMods: [{ ability: 'tag:fire', param: 'coeff', op: 'inc', value: 0.15 }],
      triggers: [
        {
          id: 'boon_fk_tauwetter_thaw',
          on: 'onHit',
          cond: { dtype: 'fire', targetStatus: 'chill' },
          icd: 1,
          effects: [
            { op: 'status', status: 'wet', duration: 4, target: 'target' },
            { op: 'status', status: 'vulnerable', duration: 4, target: 'target' },
          ],
        },
      ],
    },
    maxStacks: 2,
    tags: ['fire', 'frost'],
  },
  {
    id: 'boon_fk_wyrmschuppen',
    name: 'Wyrmschuppen',
    desc: '+15 % Rüstung. Wirst du getroffen, bildet sich ein Schild über 8 % deiner maximalen LP (4 s), und Gegner im Umkreis von 3 m werden zweifach unterkühlt (höchstens alle 10 s).',
    icon: 'scale:frost',
    rarity: 'uncommon',
    bundle: {
      stats: [{ stat: 'armor', op: 'inc', value: 0.15 }],
      triggers: [
        {
          id: 'boon_fk_wyrmschuppen_guard',
          on: 'onDamaged',
          icd: 10,
          effects: [
            { op: 'shield', pctMaxHp: 0.08, duration: 4, target: 'self' },
            { op: 'status', status: 'chill', stacks: 2, target: 'aoeSelf', radius: 3 },
          ],
        },
      ],
    },
    maxStacks: 3,
    tags: ['frost', 'defense', 'shield'],
  },
  {
    id: 'boon_fk_atem_der_stille',
    name: 'Atem der Stille',
    desc: 'Dein Ausweichschritt hinterlässt ein Reiffeld (4 s, unterkühlt und schadet; höchstens alle 4 s) und lädt 10 % schneller auf. Auf Glatteis rutschst du nicht mehr.',
    icon: 'dash:frost',
    rarity: 'epic',
    bundle: {
      abilityMods: [{ ability: 'slot:dash', param: 'cooldown', op: 'more', value: -0.1 }],
      flags: ['fk_ice_sure'],
      triggers: [
        {
          id: 'boon_fk_atem_der_stille_trail',
          on: 'onDash',
          icd: 4,
          effects: [{ op: 'zone', zone: 'fk_zone_segen_reif', at: 'self', coeff: 0.25, dtype: 'frost' }],
        },
      ],
    },
    tags: ['frost', 'movement', 'zone'],
  },
  {
    id: 'boon_fk_zweisam',
    name: 'Zweisam im Schnee',
    desc: 'Steht dein Partner höchstens 5 m entfernt, verursacht ihr beide 8 % mehr Schaden, erleidet 6 % weniger, und das Seelenband lädt sich langsam auf. Allein bleibt dir +10 % Seelenenergie-Gewinn.',
    icon: 'duo:soul',
    rarity: 'rare',
    bundle: {
      stats: [{ stat: 'soulGain', op: 'inc', value: 0.1 }],
      triggers: [
        {
          id: 'boon_fk_zweisam_warmth',
          on: 'onInterval',
          interval: 4,
          cond: { partnerWithin: 5 },
          effects: [
            {
              op: 'buff',
              id: 'boon_fk_zweisam',
              name: 'Zweisam',
              stats: [
                { stat: 'power', op: 'inc', value: 0.08 },
                { stat: 'damageTaken', op: 'more', value: -0.06 },
              ],
              duration: 4.5,
              target: 'allies',
              icon: 'duo:soul',
            },
            { op: 'soulEnergy', amount: 1 },
          ],
        },
      ],
    },
    tags: ['coop', 'soul'],
    needsPartner: true,
    duoWith: 'boon_fk_feuerschalenglut',
  },
];

export const FK_MODIFIERS: ExpeditionModifierDef[] = [
  {
    id: 'mod_fk_ewiger_winter',
    name: 'Ewiger Winter',
    desc: 'Der Schneesturm legt sich nie: Sturmböen in jedem offenen Raum, die Kälte steigt 50 % schneller. Gegner erleiden dafür 10 % mehr Feuerschaden.',
    icon: 'storm:frost',
    risk: 0.2,
    enemyStats: [{ stat: 'res_fire', op: 'add', value: -0.1 }],
    script: 'fk_mod_ewiger_winter',
    params: { forceBlizzard: 1, coldRiseMul: 1.5, gustIntervalMul: 0.8 },
  },
  {
    id: 'mod_fk_duennes_eis',
    name: 'Dünnes Eis',
    desc: 'Mehr brüchige Eisplatten, doppelt so viele fallende Zapfen, und Glatteis trägt Ausweichschritte noch weiter. Gegner sind 10 % schneller.',
    icon: 'icicle:frost',
    risk: 0.15,
    enemySpeedMul: 1.1,
    script: 'fk_mod_duennes_eis',
    params: { crackedShare: 0.2, icicleIntervalMul: 0.5, dashDistanceMul: 1.6 },
  },
];
