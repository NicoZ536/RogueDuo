/**
 * Finsternis (fi) — region-flavoured boons and expedition modifiers.
 * Flags / scripts that need engine support are specified in docs/regions/finsternis.md:
 *   bundle flag 'fi_own_light'; modifier scripts 'fi_mod_deep_sun', 'fi_mod_hungry_threshold'.
 */
import type { BoonDef, ExpeditionModifierDef } from '../../../types';

export const FI_BOONS: BoonDef[] = [
  {
    id: 'boon_fi_koronalicht',
    name: 'Koronalicht',
    desc: 'Heilige Fähigkeiten verursachen 20 % mehr Schaden und reichen 15 % weiter. Heilige Treffer blenden mit 25 % Chance für 2 Sekunden.',
    icon: 'eclipse:gold',
    rarity: 'rare',
    bundle: {
      stats: [{ stat: 'dmg_holy', op: 'inc', value: 0.2 }],
      abilityMods: [{ ability: 'tag:holy', param: 'radius', op: 'inc', value: 0.15 }],
      triggers: [
        {
          id: 'boon_fi_koronalicht_blind',
          on: 'onHit',
          cond: { dtype: 'holy' },
          chance: 0.25,
          icd: 1,
          effects: [{ op: 'status', status: 'blind', duration: 2, target: 'target' }],
        },
      ],
    },
    maxStacks: 2,
    tags: ['holy', 'finsternis'],
  },
  {
    id: 'boon_fi_eigenes_licht',
    name: 'Eigenes Licht',
    desc: 'Ihr tragt ein Licht mit 4 m Radius: Es schützt wie ein Laternenpfahl vor dem Finsternispuls und lässt Verderbnis schrumpfen. Alle 6 Sekunden erhaltet ihr – und der Partner, wenn er im Licht steht – einen Schild über 4 % der Lebenspunkte.',
    icon: 'lantern:gold',
    rarity: 'epic',
    bundle: {
      stats: [{ stat: 'res_shadow', op: 'add', value: 0.15 }],
      flags: ['fi_own_light'],
      triggers: [
        {
          id: 'boon_fi_eigenes_licht_paar',
          on: 'onInterval',
          interval: 6,
          cond: { partnerWithin: 4 },
          effects: [{ op: 'shield', pctMaxHp: 0.04, duration: 5, target: 'allies' }],
        },
        {
          id: 'boon_fi_eigenes_licht_allein',
          on: 'onInterval',
          interval: 6,
          cond: { partnerBeyond: 4 },
          effects: [{ op: 'shield', pctMaxHp: 0.04, duration: 5, target: 'self' }],
        },
      ],
    },
    maxStacks: 1,
    tags: ['light', 'coop', 'finsternis'],
    duoWith: 'boon_fi_geteilte_last',
  },
  {
    id: 'boon_fi_geteilte_last',
    name: 'Geteilte Last',
    desc: 'Steht ihr höchstens 6 m beim Partner, erleidet ihr beide 10 % weniger Schaden und heilt jede Sekunde 1 % der Lebenspunkte. Allein lauft ihr 12 % schneller – zurück zu ihm.',
    icon: 'link:soul',
    rarity: 'rare',
    bundle: {
      triggers: [
        {
          id: 'boon_fi_geteilte_last_paar',
          on: 'onInterval',
          interval: 1,
          cond: { partnerWithin: 6 },
          effects: [
            {
              op: 'buff',
              id: 'boon_fi_geteilte_last',
              name: 'Geteilte Last',
              stats: [{ stat: 'damageTaken', op: 'more', value: -0.1 }],
              duration: 1.5,
              target: 'allies',
              icon: 'link:soul',
            },
            { op: 'heal', pctMaxHp: 0.01, target: 'self' },
          ],
        },
        {
          id: 'boon_fi_geteilte_last_allein',
          on: 'onInterval',
          interval: 1,
          cond: { partnerBeyond: 6 },
          effects: [
            {
              op: 'buff',
              id: 'boon_fi_geteilte_last_allein',
              name: 'Zurück',
              stats: [{ stat: 'moveSpeed', op: 'inc', value: 0.12 }],
              duration: 1.5,
              target: 'self',
              icon: 'footsteps:soul',
            },
          ],
        },
      ],
    },
    maxStacks: 1,
    tags: ['coop', 'defense', 'finsternis'],
    duoWith: 'boon_fi_eigenes_licht',
  },
  {
    id: 'boon_fi_asche_der_seelen',
    name: 'Asche der Seelen',
    desc: 'Fertigkeitstreffer verursachen mit 20 % Chance Seelenfäule. Fällt ein Gegner mit Seelenfäule, zerfällt er: 60 % Seelenschaden im Umkreis von 3 m und +2 Seelenenergie. Seelenfähigkeiten treffen 10 % härter.',
    icon: 'dust:soul',
    rarity: 'rare',
    bundle: {
      abilityMods: [{ ability: 'tag:soul', param: 'coeff', op: 'inc', value: 0.1 }],
      triggers: [
        {
          id: 'boon_fi_asche_faeule',
          on: 'onSkillHit',
          chance: 0.2,
          icd: 0.5,
          effects: [{ op: 'status', status: 'soulrot', stacks: 1, target: 'target' }],
        },
        {
          id: 'boon_fi_asche_zerfall',
          on: 'onKill',
          cond: { targetStatus: 'soulrot' },
          effects: [
            { op: 'damage', coeff: 0.6, dtype: 'soul', target: 'aoeTarget', radius: 3, tags: ['aoe', 'soul'], vfx: 'burst_soul' },
            { op: 'soulEnergy', amount: 2 },
          ],
        },
      ],
    },
    maxStacks: 2,
    tags: ['soul', 'dot', 'finsternis'],
  },
  {
    id: 'boon_fi_richterspruch',
    name: 'Richterspruch',
    desc: 'Treffer gegen Gegner unter 15 % Lebenspunkten vollstrecken das Urteil: zusätzlicher Seelenschaden in Höhe von 20 % ihrer maximalen Lebenspunkte (nicht gegen Bosse). Eure ultimative Fähigkeit lädt 10 % schneller auf und versieht Gegner im Umkreis von 8 m mit einem Todesmal.',
    icon: 'scroll:soul',
    rarity: 'epic',
    bundle: {
      stats: [{ stat: 'ultCharge', op: 'inc', value: 0.1 }],
      triggers: [
        {
          id: 'boon_fi_richterspruch_vollstreckung',
          on: 'onHit',
          cond: { targetHpBelow: 0.15, targetIsBoss: false },
          icd: 0.3,
          effects: [{ op: 'damage', pctTargetMaxHp: 0.2, dtype: 'soul', target: 'target', canCrit: false, vfx: 'pillar_soul' }],
        },
        {
          id: 'boon_fi_richterspruch_mal',
          on: 'onUltimate',
          effects: [{ op: 'status', status: 'mark', duration: 8, target: 'aoeSelf', radius: 8 }],
        },
      ],
    },
    maxStacks: 1,
    tags: ['execute', 'soul', 'finsternis'],
  },
  {
    id: 'boon_fi_schattenseide',
    name: 'Schattenseide',
    desc: 'Schattenfähigkeiten kühlen 12 % schneller ab, euer Dash 10 % schneller. Nach einem Dash seid ihr 1,5 Sekunden verstohlen (höchstens alle 8 Sekunden).',
    icon: 'cloth:shadow',
    rarity: 'uncommon',
    bundle: {
      abilityMods: [
        { ability: 'tag:shadow', param: 'cooldown', op: 'inc', value: -0.12 },
        { ability: 'slot:dash', param: 'cooldown', op: 'inc', value: -0.1 },
      ],
      triggers: [
        {
          id: 'boon_fi_schattenseide_schleier',
          on: 'onDash',
          icd: 8,
          effects: [{ op: 'status', status: 'stealth', duration: 1.5, target: 'self' }],
        },
      ],
    },
    maxStacks: 2,
    tags: ['shadow', 'mobility', 'finsternis'],
  },
  {
    id: 'boon_fi_sauberer_schnitt',
    name: 'Sauberer Schnitt',
    desc: 'Eure Flächenfähigkeiten sind 15 % kleiner, treffen aber 20 % härter – niemand fällt aus der Reihe, der nicht gemeint war. Jeder vierte Grundangriffstreffer schlägt mit 60 % Waffenschaden nach.',
    icon: 'slash:bone',
    rarity: 'uncommon',
    bundle: {
      stats: [{ stat: 'dmgBasic', op: 'inc', value: 0.1 }],
      abilityMods: [
        { ability: 'tag:aoe', param: 'radius', op: 'inc', value: -0.15 },
        { ability: 'tag:aoe', param: 'coeff', op: 'more', value: 0.2 },
      ],
      triggers: [
        {
          id: 'boon_fi_sauberer_schnitt_nachschlag',
          on: 'onBasicHit',
          cond: { everyNth: 4 },
          effects: [{ op: 'damage', coeff: 0.6, dtype: 'physical', target: 'target', tags: ['single'], vfx: 'slash_physical' }],
        },
      ],
    },
    maxStacks: 1,
    tags: ['single', 'precision', 'finsternis'],
  },
  {
    id: 'boon_fi_geliehener_funke',
    name: 'Geliehener Funke',
    desc: 'Ihr belebt 50 % schneller wieder. Nach einer Wiederbelebung heilt ihr beide 25 % der Lebenspunkte, erhaltet 20 Seelenenergie und 6 Sekunden Macht. Fällt der Partner, schützen euch 4 Sekunden Bollwerk und ein Schild über 20 % der Lebenspunkte.',
    icon: 'revive:blood',
    rarity: 'legendary',
    bundle: {
      stats: [{ stat: 'reviveSpeed', op: 'inc', value: 0.5 }],
      triggers: [
        {
          id: 'boon_fi_geliehener_funke_rueckkehr',
          on: 'onRevive',
          icd: 10,
          effects: [
            { op: 'heal', pctMaxHp: 0.25, target: 'allies', vfx: 'heal_soul' },
            { op: 'soulEnergy', amount: 20 },
            { op: 'status', status: 'might', duration: 6, target: 'allies' },
          ],
        },
        {
          id: 'boon_fi_geliehener_funke_wache',
          on: 'onAllyDowned',
          effects: [
            { op: 'status', status: 'fortify', duration: 4, target: 'self' },
            { op: 'shield', pctMaxHp: 0.2, duration: 6, target: 'self' },
          ],
        },
      ],
    },
    maxStacks: 1,
    tags: ['coop', 'revive', 'finsternis'],
  },
];

export const FI_MODIFIERS: ExpeditionModifierDef[] = [
  {
    id: 'mod_fi_tiefe_sonne',
    name: 'Tiefe Sonne',
    desc: 'Die schwarze Sonne hängt tiefer: Der Finsternispuls schlägt in jedem Kampfraum – auch außerhalb der Finsternis – und kommt ein Viertel schneller. Es brennen nur halb so viele Laternenpfähle, und jeder, der euch gerettet hat, erlischt für eine Weile. Wer allein geht, muss zu seinem Seelenecho laufen.',
    icon: 'eclipse:blood',
    risk: 0.25,
    enemyStats: [{ stat: 'res_shadow', op: 'add', value: 0.1 }],
    script: 'fi_mod_deep_sun',
    params: { periodMul: 0.75, lanternDensityMul: 0.5, allRegions: 1, guaranteedLanterns: 1, soloEchoDist: 9, spentLanternTime: 26 },
  },
  {
    id: 'mod_fi_hungrige_schwelle',
    name: 'Hungrige Schwelle',
    desc: 'Die Schwelle zehrt am Band: Im Kampf sinkt die Seelenenergie um 1 je Sekunde. Fällt sie auf 0, geraten alle Gegner im Raum in Raserei. Dafür füllt ihr sie 30 % schneller.',
    icon: 'soul:blood',
    risk: 0.2,
    enemyDmgMul: 1.05,
    playerBundle: { stats: [{ stat: 'soulGain', op: 'inc', value: 0.3 }] },
    script: 'fi_mod_hungry_threshold',
    params: { drainPerSec: 1, enrageAtZero: 1, enrageDuration: 4, recheckInterval: 4 },
  },
];
