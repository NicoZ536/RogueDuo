/**
 * Run boons offered at shrines, by merchants and by events (`boon_<name>`; region packages add `boon_<kürzel>_*`).
 * Every boon is a ModBundle — stats, ability mods and triggers of the shared build machinery — and lasts for one
 * expedition. Stat operator conventions as in docs/SIM_GUIDE.md §2 (fraction stats `add`, maxHp / armor `inc`,
 * true multipliers `more`).
 *
 * Groups: generic (all classes), element-themed, class-flavoured (two per class, `classes`), duo boons.
 * Duo boons come in pairs (`duoWith`, tag 'duo', maxStacks 2): a player can pick one stack; the second stack is
 * granted by the expedition while the partner (or, solo, the same player) holds the other half.
 */
import type { ClassId, Rarity } from '../../../../shared/ids';
import type { BoonDef, EffectOp, ModBundle, StatMod, TriggerDef } from '../../../types';

type Extra = Partial<Pick<BoonDef, 'maxStacks' | 'classes' | 'tags' | 'duoWith' | 'needsPartner'>>;

function boon(id: string, name: string, desc: string, icon: string, rarity: Rarity, bundle: ModBundle, extra: Extra = {}): BoonDef {
  return { id: `boon_${id}`, name, desc, icon, rarity, bundle, ...extra };
}
const add = (stat: StatMod['stat'], value: number): StatMod => ({ stat, op: 'add', value });
const inc = (stat: StatMod['stat'], value: number): StatMod => ({ stat, op: 'inc', value });
const more = (stat: StatMod['stat'], value: number): StatMod => ({ stat, op: 'more', value });
function trig(id: string, on: TriggerDef['on'], effects: EffectOp[], rest: Partial<TriggerDef> = {}): TriggerDef {
  return { id: `boon_${id}`, on, effects, ...rest };
}
const cls = (c: ClassId, tags: string[] = []): Extra => ({ classes: [c], tags: ['class', ...tags] });

const GENERIC: BoonDef[] = [
  boon('eisenhaut', 'Eisenhaut', '+15 % Lebenspunkte.', 'armor:bone', 'common', { stats: [inc('maxHp', 0.15)] }, { maxStacks: 3, tags: ['defense'] }),
  boon('klingensturm', 'Klingensturm', '+10 % Schaden.', 'power:blood', 'common', { stats: [add('power', 0.1)] }, { maxStacks: 3, tags: ['offense'] }),
  boon('windlaeufer', 'Windläufer', '+8 % Bewegungstempo, Ausweichen lädt 10 % schneller auf.', 'footsteps:soul', 'common', { stats: [add('moveSpeed', 0.08), add('dashCdr', 0.1)] }, { maxStacks: 2, tags: ['mobility'] }),
  boon('scharfsinn', 'Scharfsinn', '+6 % kritische Trefferchance.', 'crit:gold', 'common', { stats: [add('critChance', 0.06)] }, { maxStacks: 3, tags: ['offense'] }),
  boon('henkersmal', 'Henkersmal', '+25 % kritischer Schaden.', 'skull:blood', 'uncommon', { stats: [add('critDamage', 0.25)] }, { maxStacks: 2, tags: ['offense'] }),
  boon('seelenhunger', 'Seelenhunger', '3 % eures Schadens heilen euch.', 'heart:blood', 'uncommon', { stats: [add('lifesteal', 0.03)] }, { maxStacks: 2, tags: ['sustain'] }),
  boon('zeitfluss', 'Zeitfluss', 'Fähigkeiten laden 8 % schneller auf.', 'hourglass:arcane', 'common', { stats: [add('cdr', 0.08)] }, { maxStacks: 3, tags: ['utility'] }),
  boon(
    'zweiter_atem',
    'Zweiter Atem',
    'Fallen eure Lebenspunkte unter 30 %, heilt ihr sofort 25 % (einmal pro Minute).',
    'regen:nature',
    'rare',
    { triggers: [trig('zweiter_atem', 'onLowHp', [{ op: 'heal', pctMaxHp: 0.25, target: 'self', vfx: 'heal_nature' }], { icd: 60 })] },
    { tags: ['sustain'] },
  ),
  boon(
    'schlachtrausch',
    'Schlachtrausch',
    'Jeder Sieg über einen Gegner gewährt 6 s lang +6 % Angriffstempo (bis zu 5-fach).',
    'rage:blood',
    'uncommon',
    { triggers: [trig('schlachtrausch', 'onKill', [{ op: 'buff', id: 'boon_schlachtrausch', name: 'Schlachtrausch', stats: [add('attackSpeed', 0.06)], duration: 6, maxStacks: 5, target: 'self', icon: 'rage:blood' }])] },
    { tags: ['offense'] },
  ),
  boon('dornenpanzer', 'Dornenpanzer', '+15 % Rüstung. Nahkampfangreifer erleiden Dornenschaden.', 'thorn:nature', 'uncommon', { stats: [inc('armor', 0.15), add('armor', 20), add('thorns', 0.5)] }, { maxStacks: 2, tags: ['defense'] }),
  boon(
    'kugelsammler',
    'Kugelsammler',
    'Ihr zieht Beute aus größerer Entfernung an. Lebens- und Seelenkugeln heilen zusätzlich 3 % eurer Lebenspunkte.',
    'orb:soul',
    'common',
    { stats: [add('pickupRadius', 0.6)], triggers: [trig('kugelsammler', 'onPickup', [{ op: 'heal', pctMaxHp: 0.03, target: 'self' }])] },
    { tags: ['utility'] },
  ),
  boon('trankmeister', 'Trankmeister', '+1 Trank, Tränke wirken 20 % stärker.', 'potion:blood', 'uncommon', { stats: [add('potionCharges', 1), add('potionPower', 0.2)] }, { tags: ['sustain'] }),
  boon('seelenquell', 'Seelenquell', '+25 % Seelenenergie-Gewinn.', 'soul:soul', 'uncommon', { stats: [add('soulGain', 0.25)] }, { maxStacks: 2, tags: ['coop'] }),
  boon('riesentoeter', 'Riesentöter', '+20 % Schaden gegen Elitegegner, +12 % gegen Bosse.', 'target:gold', 'rare', { stats: [add('dmgVsElite', 0.2), add('dmgVsBoss', 0.12)] }, { maxStacks: 2, tags: ['offense'] }),
  boon('letzte_wacht', 'Letzte Wacht', 'Ihr erleidet 8 % weniger Schaden.', 'shield:holy', 'uncommon', { stats: [more('damageTaken', -0.08)] }, { maxStacks: 2, tags: ['defense'] }),
  boon('goldrausch', 'Goldrausch', '+40 % Gold, +15 % Chance auf bessere Beute.', 'coins:gold', 'common', { stats: [add('goldFind', 0.4), add('magicFind', 0.15)] }, { maxStacks: 2, tags: ['utility'] }),
  boon(
    'sturmschritt',
    'Sturmschritt',
    'Nach dem Ausweichen seid ihr 2 s lang beschleunigt.',
    'dash:lightning',
    'common',
    { triggers: [trig('sturmschritt', 'onDash', [{ op: 'status', status: 'haste', duration: 2, target: 'self' }])] },
    { tags: ['mobility'] },
  ),
  boon('ueberladung', 'Überladung', 'Eure ultimative Fähigkeit lädt 25 % schneller auf.', 'star:arcane', 'rare', { stats: [add('ultCharge', 0.25)] }, { tags: ['utility'] }),
  boon('blutzoll', 'Blutzoll', '+25 % Schaden, aber ihr erleidet 12 % mehr Schaden.', 'blood:blood', 'epic', { stats: [more('power', 0.25), more('damageTaken', 0.12)] }, { tags: ['offense', 'risk'] }),
  boon(
    'unbeugsam',
    'Unbeugsam',
    '+30 % Widerstand gegen Kontrolleffekte. Erlittener Schaden gewährt alle 12 s einen Schild in Höhe von 8 % eurer Lebenspunkte.',
    'barrier:holy',
    'rare',
    { stats: [add('ccResist', 0.3)], triggers: [trig('unbeugsam', 'onDamaged', [{ op: 'shield', pctMaxHp: 0.08, duration: 4, target: 'self' }], { icd: 12 })] },
    { tags: ['defense'] },
  ),
  boon(
    'raumsieger',
    'Raumsieger',
    'Jeder geräumte Raum heilt euch um 8 % eurer Lebenspunkte.',
    'door:nature',
    'common',
    { triggers: [trig('raumsieger', 'onRoomClear', [{ op: 'heal', pctMaxHp: 0.08, target: 'self' }])] },
    { maxStacks: 2, tags: ['sustain'] },
  ),
];

const ELEMENTAL: BoonDef[] = [
  boon(
    'glutklinge',
    'Glutklinge',
    'Grundangriffe entzünden Gegner mit 20 % Chance. +10 % Feuerschaden.',
    'sword:fire',
    'common',
    { stats: [add('dmg_fire', 0.1)], triggers: [trig('glutklinge', 'onBasicHit', [{ op: 'status', status: 'burn', target: 'target' }], { chance: 0.2 })] },
    { maxStacks: 2, tags: ['fire'] },
  ),
  boon(
    'feuerseele',
    'Feuerseele',
    '+15 % Feuerschaden. Brennende Gegner explodieren, wenn sie sterben.',
    'explosion:fire',
    'rare',
    { stats: [add('dmg_fire', 0.15)], triggers: [trig('feuerseele', 'onKill', [{ op: 'damage', coeff: 0.6, dtype: 'fire', target: 'aoeTarget', radius: 3, tags: ['aoe', 'fire'], vfx: 'explosion_fire' }], { cond: { targetStatus: 'burn' } })] },
    { tags: ['fire'] },
  ),
  boon(
    'frosthauch',
    'Frosthauch',
    'Fähigkeitstreffer unterkühlen Gegner mit 25 % Chance. +10 % Frostschaden.',
    'snowflake:frost',
    'common',
    { stats: [add('dmg_frost', 0.1)], triggers: [trig('frosthauch', 'onSkillHit', [{ op: 'status', status: 'chill', target: 'target' }], { chance: 0.25 })] },
    { maxStacks: 2, tags: ['frost'] },
  ),
  boon(
    'wintergriff',
    'Wintergriff',
    '+10 % Frostschaden. Unterkühlt ihr einen Gegner, gefriert er mit 15 % Chance für 1,2 s (höchstens alle 6 s).',
    'icicle:frost',
    'rare',
    { stats: [add('dmg_frost', 0.1)], triggers: [trig('wintergriff', 'onStatusApplied', [{ op: 'status', status: 'freeze', duration: 1.2, target: 'target' }], { cond: { status: 'chill' }, chance: 0.15, icd: 6 })] },
    { tags: ['frost'] },
  ),
  boon(
    'funkenschlag',
    'Funkenschlag',
    'Kritische Treffer entladen einen Kettenblitz, der bis zu zwei weitere Gegner trifft (alle 1,5 s).',
    'chain_lightning:lightning',
    'rare',
    { triggers: [trig('funkenschlag', 'onCrit', [{ op: 'damage', coeff: 0.5, dtype: 'lightning', target: 'target', chains: 2, tags: ['lightning'], vfx: 'chain_lightning' }], { icd: 1.5 })] },
    { tags: ['lightning'] },
  ),
  boon(
    'gewitterherz',
    'Gewitterherz',
    '+15 % Blitzschaden. Fähigkeitstreffer schocken Gegner mit 15 % Chance.',
    'bolt:lightning',
    'uncommon',
    { stats: [add('dmg_lightning', 0.15)], triggers: [trig('gewitterherz', 'onSkillHit', [{ op: 'status', status: 'shock', target: 'target' }], { chance: 0.15 })] },
    { maxStacks: 2, tags: ['lightning'] },
  ),
  boon(
    'giftzahn',
    'Giftzahn',
    'Grundangriffe vergiften Gegner mit 25 % Chance (2 Stapel).',
    'fang:poison',
    'common',
    { triggers: [trig('giftzahn', 'onBasicHit', [{ op: 'status', status: 'poison', stacks: 2, target: 'target' }], { chance: 0.25 })] },
    { maxStacks: 2, tags: ['poison'] },
  ),
  boon('seuchenherd', 'Seuchenherd', '+25 % Schaden über Zeit, Statuseffekte halten 20 % länger.', 'poison:poison', 'uncommon', { stats: [add('dmgDot', 0.25), add('statusDuration', 0.2)] }, { maxStacks: 2, tags: ['poison', 'dot'] }),
  boon(
    'schattenmantel',
    'Schattenmantel',
    '+10 % Schattenschaden. Nach dem Ausweichen seid ihr 1,5 s lang getarnt (alle 10 s).',
    'stealth:shadow',
    'rare',
    { stats: [add('dmg_shadow', 0.1)], triggers: [trig('schattenmantel', 'onDash', [{ op: 'status', status: 'stealth', duration: 1.5, target: 'self' }], { icd: 10 })] },
    { tags: ['shadow'] },
  ),
  boon(
    'heiliges_licht',
    'Heiliges Licht',
    '+15 % Heiligschaden und Heilung. Eure Heilungen gewähren dem Ziel alle 6 s einen kleinen Schild.',
    'halo:holy',
    'uncommon',
    { stats: [add('dmg_holy', 0.15), add('healPower', 0.15)], triggers: [trig('heiliges_licht', 'onHeal', [{ op: 'shield', pctMaxHp: 0.05, duration: 5, target: 'target' }], { icd: 6 })] },
    { tags: ['holy'] },
  ),
  boon('arkane_flut', 'Arkane Flut', '+15 % Arkanschaden, eure Klassenressource regeneriert 25 % schneller.', 'mana:arcane', 'uncommon', { stats: [add('dmg_arcane', 0.15), inc('resourceRegen', 0.25)] }, { maxStacks: 2, tags: ['arcane'] }),
  boon(
    'dornenblut',
    'Dornenblut',
    '+15 % Naturschaden. Erlittener Schaden verwurzelt nahe Gegner mit 50 % Chance für 1 s (alle 4 s).',
    'root:nature',
    'uncommon',
    { stats: [add('dmg_nature', 0.15)], triggers: [trig('dornenblut', 'onDamaged', [{ op: 'status', status: 'root', duration: 1, target: 'aoeSelf', radius: 3, chance: 0.5 }], { icd: 4 })] },
    { tags: ['nature'] },
  ),
  boon(
    'blutklinge',
    'Blutklinge',
    '+12 % physischer Schaden. Kritische Treffer lassen Gegner bluten.',
    'blood:physical',
    'common',
    { stats: [add('dmg_physical', 0.12)], triggers: [trig('blutklinge', 'onCrit', [{ op: 'status', status: 'bleed', target: 'target' }])] },
    { maxStacks: 2, tags: ['physical'] },
  ),
];

const CLASS: BoonDef[] = [
  boon(
    'vn_blutrausch',
    'Wut der Schlacht',
    '+10 % Angriffstempo. Siege über Gegner gewähren 10 Wut.',
    'rage:blood',
    'uncommon',
    { stats: [add('attackSpeed', 0.1)], triggers: [trig('vn_blutrausch', 'onKill', [{ op: 'resource', amount: 10, target: 'self' }])] },
    cls('vernichter'),
  ),
  boon(
    'vn_erdbrecher',
    'Erdbrecher',
    'Eure Flächenangriffe treffen 20 % größere Bereiche. Zerschmetterer lädt 15 % schneller auf.',
    'quake:physical',
    'rare',
    { abilityMods: [{ ability: 'tag:aoe', param: 'radius', op: 'inc', value: 0.2 }, { ability: 'vn_zerschmetterer', param: 'cooldown', op: 'inc', value: -0.15 }] },
    cls('vernichter', ['aoe']),
  ),
  boon(
    'ar_zauberecho',
    'Zauberecho',
    'Gewirkte Fähigkeiten verkürzen mit 20 % Chance alle Abklingzeiten um 1,5 s.',
    'spiral:arcane',
    'rare',
    { triggers: [trig('ar_zauberecho', 'onCast', [{ op: 'cooldown', seconds: 1.5 }], { chance: 0.2 })] },
    cls('arkanistin'),
  ),
  boon(
    'ar_runenschild',
    'Runenschild',
    'Wirkt ihr eine Fähigkeit, erhaltet ihr alle 8 s einen Schild in Höhe von 6 % eurer Lebenspunkte. +10 % Zaubertempo.',
    'barrier:arcane',
    'uncommon',
    { stats: [add('castSpeed', 0.1)], triggers: [trig('ar_runenschild', 'onCast', [{ op: 'shield', pctMaxHp: 0.06, duration: 6, target: 'self' }], { icd: 8 })] },
    cls('arkanistin', ['defense']),
  ),
  boon(
    'sc_meuchler',
    'Meuchlerinstinkt',
    '+8 % kritische Trefferchance. Kritische Treffer gewähren 8 Fokus (alle 1 s).',
    'dagger:shadow',
    'uncommon',
    { stats: [add('critChance', 0.08)], triggers: [trig('sc_meuchler', 'onCrit', [{ op: 'resource', amount: 8, target: 'self' }], { icd: 1 })] },
    cls('schatten'),
  ),
  boon(
    'sc_rauchschleier',
    'Rauchschleier',
    'Nach dem Ausweichen habt ihr 2 s lang +20 % Ausweichchance.',
    'cloud:shadow',
    'rare',
    { triggers: [trig('sc_rauchschleier', 'onDash', [{ op: 'buff', id: 'boon_sc_rauchschleier', name: 'Rauchschleier', stats: [add('dodge', 0.2)], duration: 2, target: 'self', icon: 'cloud:shadow' }])] },
    cls('schatten', ['defense']),
  ),
  boon('dr_rudelstaerke', 'Rudelstärke', 'Eure Begleiter verursachen 25 % mehr Schaden und haben 25 % mehr Lebenspunkte.', 'paw:nature', 'uncommon', { stats: [add('minionDamage', 0.25), add('minionHp', 0.25)] }, cls('druidin', ['summon'])),
  boon(
    'dr_bluetenregen',
    'Blütenregen',
    '+20 % Heilung. Eure Heilungen gewähren alle 6 s beiden Seelengebundenen Regeneration.',
    'flower:nature',
    'rare',
    { stats: [add('healPower', 0.2)], triggers: [trig('dr_bluetenregen', 'onHeal', [{ op: 'status', status: 'regen', duration: 4, target: 'allies' }], { icd: 6 })] },
    cls('druidin', ['heal']),
  ),
  boon('pa_bollwerk', 'Bollwerk', '+30 % Schildstärke, +15 % Rüstung.', 'shield:holy', 'uncommon', { stats: [add('shieldPower', 0.3), inc('armor', 0.15)] }, cls('paladin', ['defense'])),
  boon(
    'pa_richtschwert',
    'Richtschwert',
    'Zerbricht einer eurer Schilde, trifft heiliges Licht alle Gegner in 4 m Umkreis.',
    'light_ray:holy',
    'rare',
    { triggers: [trig('pa_richtschwert', 'onShieldBreak', [{ op: 'damage', coeff: 1.2, dtype: 'holy', target: 'aoeSelf', radius: 4, tags: ['aoe', 'holy'], vfx: 'nova_holy' }], { icd: 3 })] },
    cls('paladin'),
  ),
  boon('ne_knochenheer', 'Knochenheer', '+1 Diener, eure Diener haben 15 % mehr Lebenspunkte.', 'skeleton:bone', 'rare', { stats: [add('minionCount', 1), add('minionHp', 0.15)] }, cls('nekromant', ['summon'])),
  boon(
    'ne_seelenernte',
    'Seelenernte',
    'Siege über Gegner gewähren 6 Seelenkraft und 1 Seelenenergie. Stirbt ein Diener, heilt ihr 3 % eurer Lebenspunkte.',
    'scythe:soul',
    'uncommon',
    {
      triggers: [
        trig('ne_seelenernte', 'onKill', [{ op: 'resource', amount: 6, target: 'self' }, { op: 'soulEnergy', amount: 1 }]),
        trig('ne_seelenernte_diener', 'onMinionDeath', [{ op: 'heal', pctMaxHp: 0.03, target: 'self' }]),
      ],
    },
    cls('nekromant'),
  ),
];

const duo = (other: string): Extra => ({ maxStacks: 2, duoWith: `boon_${other}`, tags: ['duo', 'coop'], needsPartner: true });

const DUO: BoonDef[] = [
  boon(
    'duo_seelenflamme',
    'Seelenflamme',
    'Duo-Segen mit „Seelenzunder“. +10 % Feuerschaden, Grundangriffe entzünden mit 15 % Chance. Trägt euer Partner den Zunder, wirkt beides doppelt.',
    'flame:soul',
    'rare',
    { stats: [add('dmg_fire', 0.1)], triggers: [trig('duo_seelenflamme', 'onBasicHit', [{ op: 'status', status: 'burn', target: 'target' }], { chance: 0.15 })] },
    duo('duo_seelenzunder'),
  ),
  boon(
    'duo_seelenzunder',
    'Seelenzunder',
    'Duo-Segen mit „Seelenflamme“. Fähigkeitstreffer machen Gegner mit 20 % Chance verwundbar. Trägt euer Partner die Flamme, wirkt beides doppelt.',
    'ember:soul',
    'rare',
    { stats: [add('dmgVsStatus', 0.06)], triggers: [trig('duo_seelenzunder', 'onSkillHit', [{ op: 'status', status: 'vulnerable', duration: 4, target: 'target' }], { chance: 0.2 })] },
    duo('duo_seelenflamme'),
  ),
  boon(
    'duo_schild_des_bundes',
    'Schild des Bundes',
    'Duo-Segen mit „Schwert des Bundes“. Ihr erleidet 6 % weniger Schaden; nahe beim Partner erhaltet ihr alle 10 s einen Schild. Trägt euer Partner das Schwert, wirkt beides doppelt.',
    'shield:soul',
    'rare',
    { stats: [more('damageTaken', -0.06)], triggers: [trig('duo_schild_des_bundes', 'onDamaged', [{ op: 'shield', pctMaxHp: 0.05, duration: 5, target: 'self' }], { cond: { partnerWithin: 8 }, icd: 10 })] },
    duo('duo_schwert_des_bundes'),
  ),
  boon(
    'duo_schwert_des_bundes',
    'Schwert des Bundes',
    'Duo-Segen mit „Schild des Bundes“. +8 % Schaden; Synergien gewähren 8 s lang +10 % Schaden. Trägt euer Partner den Schild, wirkt beides doppelt.',
    'sword:soul',
    'rare',
    {
      stats: [add('power', 0.08)],
      triggers: [trig('duo_schwert_des_bundes', 'onSynergy', [{ op: 'buff', id: 'boon_duo_schwert', name: 'Schwert des Bundes', stats: [add('power', 0.1)], duration: 8, target: 'self', icon: 'sword:soul' }])],
    },
    duo('duo_schild_des_bundes'),
  ),
  boon(
    'duo_herzschlag',
    'Gemeinsamer Herzschlag',
    'Duo-Segen mit „Gemeinsamer Atem“. Siege über Gegner heilen euren Partner um 2 % seiner Lebenspunkte. Trägt euer Partner den Atem, wirkt beides doppelt.',
    'heart:soul',
    'uncommon',
    { triggers: [trig('duo_herzschlag', 'onKill', [{ op: 'heal', pctMaxHp: 0.02, target: 'partner' }])] },
    duo('duo_atem'),
  ),
  boon(
    'duo_atem',
    'Gemeinsamer Atem',
    'Duo-Segen mit „Gemeinsamer Herzschlag“. Wiederbeleben geht 25 % schneller; Seelenakte gewähren beiden 4 s Regeneration. Trägt euer Partner den Herzschlag, wirkt beides doppelt.',
    'revive:soul',
    'uncommon',
    { stats: [add('reviveSpeed', 0.25)], triggers: [trig('duo_atem', 'onSoulAct', [{ op: 'status', status: 'regen', duration: 4, target: 'allies' }])] },
    duo('duo_herzschlag'),
  ),
  boon(
    'duo_echo',
    'Echo der Seele',
    'Duo-Segen mit „Ruf der Seele“. +15 % Seelenenergie-Gewinn; Synergien laden eure ultimative Fähigkeit um 4 % auf. Trägt euer Partner den Ruf, wirkt beides doppelt.',
    'duo:soul',
    'epic',
    { stats: [add('soulGain', 0.15)], triggers: [trig('duo_echo', 'onSynergy', [{ op: 'ultCharge', amount: 4, target: 'self' }])] },
    duo('duo_ruf'),
  ),
  boon(
    'duo_ruf',
    'Ruf der Seele',
    'Duo-Segen mit „Echo der Seele“. Seelenakte verkürzen alle eure Abklingzeiten um 2 s. Trägt euer Partner das Echo, wirkt beides doppelt.',
    'link:soul',
    'epic',
    { triggers: [trig('duo_ruf', 'onSoulAct', [{ op: 'cooldown', seconds: 2 }])] },
    duo('duo_echo'),
  ),
];

export const BOONS: BoonDef[] = [...GENERIC, ...ELEMENTAL, ...CLASS, ...DUO];
