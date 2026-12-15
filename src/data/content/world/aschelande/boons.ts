/**
 * Aschelande — region-flavoured run boons (`boon_al_*`) and expedition modifiers (`mod_al_*`).
 *
 * Operator conventions follow the item content: fraction stats with base 0 use `add`, flat base stats `inc`,
 * damageTaken `more`.
 */
import type { BoonDef, ExpeditionModifierDef } from '../../../types';

export const AL_BOONS: BoonDef[] = [
  {
    id: 'boon_al_glutschneide',
    name: 'Glutschneide',
    desc: 'Grundangriffe entzünden Gegner mit 25 % Chance. +8 % Feuerschaden.',
    icon: 'sword:fire',
    rarity: 'common',
    maxStacks: 3,
    tags: ['fire', 'basic'],
    bundle: {
      stats: [{ stat: 'dmg_fire', op: 'add', value: 0.08 }],
      triggers: [{ id: 'boon_al_glutschneide', on: 'onBasicHit', chance: 0.25, effects: [{ op: 'status', status: 'burn', target: 'target' }] }],
    },
  },
  {
    id: 'boon_al_zunder',
    name: 'Zunder',
    desc: 'Feuerfähigkeiten treffen 20 % größere Flächen. Treffer mit Feuerfähigkeiten hinterlassen alle 3 s ein Glutnest (4 s).',
    icon: 'ember:fire',
    rarity: 'uncommon',
    tags: ['fire', 'zone'],
    bundle: {
      abilityMods: [{ ability: 'tag:fire', param: 'radius', op: 'inc', value: 0.2 }],
      triggers: [
        {
          id: 'boon_al_zunder',
          on: 'onSkillHit',
          cond: { abilityTag: 'fire' },
          icd: 3,
          effects: [{ op: 'zone', zone: 'al_boon_glutnest', at: 'target', duration: 4, radius: 2, coeff: 0.2, dtype: 'fire' }],
        },
      ],
    },
  },
  {
    id: 'boon_al_schlackenhaut',
    name: 'Schlackenhaut',
    desc: '+20 % Rüstung und +25 % Feuerresistenz. Erlittener Feuerschaden gewährt einen Schild in Höhe von 8 % der Lebenspunkte für 5 s (höchstens alle 6 s).',
    icon: 'armor:fire',
    rarity: 'uncommon',
    tags: ['defense', 'fire'],
    bundle: {
      stats: [
        { stat: 'armor', op: 'inc', value: 0.2 },
        { stat: 'res_fire', op: 'add', value: 0.25 },
      ],
      triggers: [{ id: 'boon_al_schlackenhaut', on: 'onDamaged', cond: { dtype: 'fire' }, icd: 6, effects: [{ op: 'shield', pctMaxHp: 0.08, duration: 5, target: 'self' }] }],
    },
  },
  {
    id: 'boon_al_loeschkette',
    name: 'Löschkette',
    desc: 'Der Dash löscht eine negative Wirkung (alle 6 s) und hinterlässt eine Löschpfütze, die Gegner durchnässt. Dash-Abklingzeit −10 %.',
    icon: 'chain:frost',
    rarity: 'uncommon',
    tags: ['movement', 'water'],
    bundle: {
      abilityMods: [{ ability: 'slot:dash', param: 'cooldown', op: 'inc', value: -0.1 }],
      triggers: [
        {
          id: 'boon_al_loeschkette',
          on: 'onDash',
          icd: 6,
          effects: [
            { op: 'cleanse', target: 'self', count: 1 },
            { op: 'zone', zone: 'al_boon_loeschpfuetze', at: 'self', duration: 3, radius: 2.2 },
          ],
        },
      ],
    },
  },
  {
    id: 'boon_al_gleichschritt',
    name: 'Gleichschritt',
    desc: 'Solange der Partner höchstens 6 m entfernt ist, erhaltet ihr beide +10 % Schaden und 8 % weniger erlittenen Schaden. Allein unterwegs: die halbe Wirkung für dich.',
    icon: 'footsteps:gold',
    rarity: 'rare',
    tags: ['coop', 'aura'],
    duoWith: 'boon_al_appell',
    bundle: {
      triggers: [
        {
          id: 'boon_al_gleichschritt',
          on: 'onInterval',
          interval: 1,
          cond: { partnerWithin: 6 },
          effects: [
            {
              op: 'buff',
              id: 'boon_al_gleichschritt',
              name: 'Gleichschritt',
              stats: [
                { stat: 'power', op: 'add', value: 0.1 },
                { stat: 'damageTaken', op: 'more', value: -0.08 },
              ],
              duration: 1.5,
              target: 'allies',
              icon: 'footsteps:gold',
            },
          ],
        },
        {
          id: 'boon_al_gleichschritt_solo',
          on: 'onInterval',
          interval: 1,
          cond: { partnerBeyond: 9999 },
          effects: [
            {
              op: 'buff',
              id: 'boon_al_gleichschritt_solo',
              name: 'Gleichschritt',
              stats: [
                { stat: 'power', op: 'add', value: 0.05 },
                { stat: 'damageTaken', op: 'more', value: -0.04 },
              ],
              duration: 1.5,
              target: 'self',
              icon: 'footsteps:gold',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'boon_al_appell',
    name: 'Appell',
    desc: 'Zu Beginn jedes Raums erhaltet ihr beide 8 s lang +15 % Angriffs- und Wirktempo. Tötungen in Partnernähe (6 m) geben 2 Seelenenergie.',
    icon: 'horn:gold',
    rarity: 'rare',
    tags: ['coop', 'tempo'],
    duoWith: 'boon_al_gleichschritt',
    bundle: {
      triggers: [
        {
          id: 'boon_al_appell_start',
          on: 'onRoomStart',
          effects: [
            {
              op: 'buff',
              id: 'boon_al_appell',
              name: 'Appell',
              stats: [
                { stat: 'attackSpeed', op: 'add', value: 0.15 },
                { stat: 'castSpeed', op: 'add', value: 0.15 },
              ],
              duration: 8,
              target: 'allies',
              icon: 'horn:gold',
            },
          ],
        },
        { id: 'boon_al_appell_kill', on: 'onKill', cond: { partnerWithin: 6 }, icd: 1, effects: [{ op: 'soulEnergy', amount: 2 }] },
      ],
    },
  },
  {
    id: 'boon_al_scheiterhaufen',
    name: 'Scheiterhaufen',
    desc: 'Brennende Gegner explodieren beim Tod: 80 % Schaden als Feuer im Umkreis von 3 m, Getroffene brennen. +15 % Schaden über Zeit.',
    icon: 'explosion:fire',
    rarity: 'epic',
    tags: ['fire', 'aoe'],
    bundle: {
      stats: [{ stat: 'dmgDot', op: 'add', value: 0.15 }],
      abilityMods: [{ ability: 'tag:fire', param: 'st_burn', op: 'add', value: 0.15 }],
      triggers: [
        {
          id: 'boon_al_scheiterhaufen',
          on: 'onKill',
          cond: { targetStatus: 'burn' },
          effects: [
            { op: 'damage', coeff: 0.8, dtype: 'fire', target: 'aoeTarget', radius: 3, tags: ['aoe', 'fire'], vfx: 'explosion_fire' },
            { op: 'status', status: 'burn', target: 'aoeTarget', radius: 3 },
          ],
        },
      ],
    },
  },
  {
    id: 'boon_al_letzter_befehl',
    name: 'Letzter Befehl',
    desc: 'Fällst du unter 30 % Lebenspunkte (alle 60 s): 8 s lang +40 % Schaden, +25 % Angriffstempo und unaufhaltsam. Geht der Partner zu Boden: 10 s lang +30 % Schaden und +50 % Wiederbelebungstempo. Ultimative Fähigkeiten laden 10 % schneller.',
    icon: 'banner:fire',
    rarity: 'legendary',
    maxStacks: 1,
    tags: ['coop', 'survival'],
    bundle: {
      stats: [{ stat: 'ultCharge', op: 'add', value: 0.1 }],
      triggers: [
        {
          id: 'boon_al_letzter_befehl_low',
          on: 'onLowHp',
          cond: { hpBelow: 0.3 },
          icd: 60,
          effects: [
            {
              op: 'buff',
              id: 'boon_al_letzter_befehl',
              name: 'Letzter Befehl',
              stats: [
                { stat: 'power', op: 'add', value: 0.4 },
                { stat: 'attackSpeed', op: 'add', value: 0.25 },
              ],
              duration: 8,
              target: 'self',
              icon: 'banner:fire',
            },
            { op: 'status', status: 'unstoppable', duration: 8, target: 'self' },
          ],
        },
        {
          id: 'boon_al_letzter_befehl_downed',
          on: 'onAllyDowned',
          effects: [
            {
              op: 'buff',
              id: 'boon_al_befehl_ist_befehl',
              name: 'Befehl ist Befehl',
              stats: [
                { stat: 'power', op: 'add', value: 0.3 },
                { stat: 'reviveSpeed', op: 'add', value: 0.5 },
              ],
              duration: 10,
              target: 'self',
              icon: 'revive:fire',
            },
          ],
        },
      ],
    },
  },
];

export const AL_MODIFIERS: ExpeditionModifierDef[] = [
  {
    id: 'mod_al_glutregen',
    name: 'Glutregen',
    desc: 'In jedem Raum fällt Glutregen, und er fällt dichter. Feuerfelder breiten sich doppelt so schnell aus.',
    icon: 'meteor:fire',
    risk: 0.2,
    script: 'al_mod_glutregen',
    params: { forceEmberRain: 1, strikeIntervalMul: 0.75, fireSpreadMul: 2 },
  },
  {
    id: 'mod_al_die_zehntausend',
    name: 'Die Zehntausend',
    desc: 'Die Reihen rücken nach: In jedem Kampfraum tritt eine zusätzliche Welle Glutsoldaten in Formation an. Gegner bewegen sich 10 % schneller.',
    icon: 'banner:blood',
    risk: 0.25,
    enemySpeedMul: 1.1,
    script: 'al_mod_nachruecken',
    params: { extraWaves: 1, count: 3, countCoop: 5, shieldChance: 0.35, delay: 2 },
  },
];
