/**
 * Item sets: one armour set per class (helm, armour, gloves, boots; 2 / 4 piece bonuses) plus two generic sets
 * (a five-piece co-op set with 2 / 3 / 5 bonuses and a three-piece jewellery set with 2 / 3 bonuses).
 * Set pieces are legendary uniques; all pieces of a set share one small "signet" power.
 */
import type { ClassId } from '../../../shared/ids';
import { DB } from '../../registry';
import type { ModBundle, SetDef } from '../../types';
import { add, inc, more, trig } from './helpers';
import { unique } from './unique_builder';

interface PieceSpec {
  id: string;
  name: string;
  base: string;
  lore: string;
  fixedAffixes?: string[];
}
interface SetSpec {
  id: string;
  name: string;
  classes?: ClassId[];
  lore: string;
  signet: { name: string; desc: string; bundle: ModBundle };
  pieces: PieceSpec[];
  bonuses: SetDef['bonuses'];
}

function defineSet(spec: SetSpec): void {
  const powerId = `pw_${spec.id}`;
  DB.legendaryPowers.add({ id: powerId, name: spec.signet.name, desc: spec.signet.desc, bundle: spec.signet.bundle });
  const pieceIds: string[] = [];
  for (const p of spec.pieces) {
    const u = unique({ id: p.id, name: p.name, base: p.base, lore: p.lore, classes: spec.classes, set: spec.id, sharedPower: powerId, fixedAffixes: p.fixedAffixes });
    pieceIds.push(u.id);
  }
  const def: SetDef = { id: spec.id, name: spec.name, pieces: pieceIds, bonuses: spec.bonuses, lore: spec.lore };
  if (spec.classes) def.classes = spec.classes;
  DB.sets.add(def);
}

// ── Vernichter ───────────────────────────────────────────────────────────────
defineSet({
  id: 'set_blutschwur', name: 'Blutschwur des Berserkers', classes: ['vernichter'],
  lore: 'Vier Teile, ein Eid: nicht fallen, bevor der Feind gefallen ist.',
  signet: { name: 'Zeichen des Blutschwurs', desc: '+3 Wut pro Kill.', bundle: { triggers: [trig('blutschwur_signet', 'onKill', [{ op: 'resource', amount: 3, target: 'self' }])] } },
  pieces: [
    { id: 'blutschwur_helm', name: 'Blutschwur-Visier', base: 'base_helm_heavy_t2', lore: 'Durch den Sehschlitz wirkt alles rot.' },
    { id: 'blutschwur_ruestung', name: 'Blutschwur-Harnisch', base: 'base_armor_heavy_t2', lore: 'Die Dellen wurden nie ausgebeult. Sie zählen als Orden.' },
    { id: 'blutschwur_handschuhe', name: 'Blutschwur-Fäuste', base: 'base_gloves_heavy_t2', lore: 'Sie lassen nicht los.' },
    { id: 'blutschwur_stiefel', name: 'Blutschwur-Tritte', base: 'base_boots_heavy_t2', lore: 'Vorwärts ist die einzige Richtung.' },
  ],
  bonuses: [
    { count: 2, desc: '(2) +3 % Lebensraub und +10 % Nahkampfschaden.', bundle: { stats: [add('lifesteal', 0.03), add('dmgMelee', 0.1)] } },
    {
      count: 4,
      desc: '(4) Fällt dein Leben unter 40 %, verfällst du 8 s in Raserei: +30 % Schaden, +20 % Angriffstempo und unaufhaltsam (25 s Abklingzeit). Kills während der Raserei heilen dich um 4 %.',
      bundle: {
        triggers: [
          trig('blutschwur_frenzy', 'onLowHp', [
            { op: 'status', status: 'enrage', duration: 8, target: 'self' },
            { op: 'status', status: 'unstoppable', duration: 8, target: 'self' },
            { op: 'buff', id: 'blutschwur_raserei', name: 'Raserei', stats: [add('power', 0.3), add('attackSpeed', 0.2)], duration: 8, target: 'self', icon: 'rage:blood' },
          ], { cond: { hpBelow: 0.4 }, icd: 25 }),
          trig('blutschwur_feed', 'onKill', [{ op: 'heal', pctMaxHp: 0.04, target: 'self' }], { cond: { selfStatus: 'enrage' } }),
        ],
      },
    },
  ],
});

// ── Arkanistin ───────────────────────────────────────────────────────────────
defineSet({
  id: 'set_sternenweberin', name: 'Gewand der Sternenweberin', classes: ['arkanistin'],
  lore: 'Gewebt aus dem Licht von Sternen, die es nicht mehr gibt.',
  signet: { name: 'Zeichen der Sternenweberin', desc: '+0,5 Manaregeneration pro Sekunde.', bundle: { stats: [add('resourceRegen', 0.5)] } },
  pieces: [
    { id: 'sternenweberin_helm', name: 'Sternenweberin-Diadem', base: 'base_helm_light_t2', lore: 'Ein Sternbild, das nur noch hier existiert.' },
    { id: 'sternenweberin_ruestung', name: 'Sternenweberin-Robe', base: 'base_armor_light_t2', lore: 'Im Dunkeln sieht man durch sie den Nachthimmel.' },
    { id: 'sternenweberin_handschuhe', name: 'Sternenweberin-Fingerlinge', base: 'base_gloves_light_t2', lore: 'Jeder Finger zieht einen Faden aus Licht.' },
    { id: 'sternenweberin_stiefel', name: 'Sternenweberin-Schuhe', base: 'base_boots_light_t2', lore: 'Sie berühren den Boden nur aus Höflichkeit.' },
  ],
  bonuses: [
    { count: 2, desc: '(2) +8 % Abklingzeitreduktion und +10 % Zauberschaden.', bundle: { stats: [add('cdr', 0.08), add('dmgSpell', 0.1)] } },
    {
      count: 4,
      desc: '(4) Jede vierte gewirkte Fähigkeit entfesselt 6 zielsuchende Arkangeschosse (je 50 % Waffenschaden). Treffen sie, erhältst du 2 Mana.',
      bundle: {
        triggers: [
          trig('sternenweberin_barrage', 'onCast', [{ op: 'projectile', proj: 'item_arcane_missile', count: 6, spreadDeg: 360, coeff: 0.5, dtype: 'arcane', aim: 'nearest', tags: ['spell', 'projectile'] }, { op: 'resource', amount: 2, target: 'self' }], { cond: { everyNth: 4 } }),
        ],
      },
    },
  ],
});

// ── Schatten ─────────────────────────────────────────────────────────────────
defineSet({
  id: 'set_nachtgespinst', name: 'Nachtgespinst', classes: ['schatten'],
  lore: 'Gesponnen von etwas, das im Dunkeln acht Augen offen hält.',
  signet: { name: 'Zeichen des Nachtgespinsts', desc: '+10 % Ausweich-Abklingzeitreduktion.', bundle: { stats: [add('dashCdr', 0.1)] } },
  pieces: [
    { id: 'nachtgespinst_helm', name: 'Nachtgespinst-Kapuze', base: 'base_helm_medium_t2', lore: 'Darunter ist kein Gesicht zu erkennen. Auch nicht bei Licht.' },
    { id: 'nachtgespinst_ruestung', name: 'Nachtgespinst-Wams', base: 'base_armor_medium_t2', lore: 'Leichter als Stoff, zäher als Stahl.' },
    { id: 'nachtgespinst_handschuhe', name: 'Nachtgespinst-Griffe', base: 'base_gloves_medium_t2', lore: 'Sie hinterlassen keine Abdrücke.' },
    { id: 'nachtgespinst_stiefel', name: 'Nachtgespinst-Sohlen', base: 'base_boots_medium_t2', lore: 'Lautlos, selbst auf Glas.' },
  ],
  bonuses: [
    { count: 2, desc: '(2) +5 % kritische Trefferchance und +5 % Ausweichchance.', bundle: { stats: [add('critChance', 0.05), add('dodge', 0.05)] } },
    {
      count: 4,
      desc: '(4) Weichst du einem Treffer aus oder benutzt dein Ausweichen, tarnst du dich 1,5 s. Dein nächster Treffer aus der Tarnung ist ein garantierter kritischer Treffer und markiert das Ziel (4 s Abklingzeit).',
      bundle: {
        triggers: [
          trig('nachtgespinst_fade_dodge', 'onDodge', [{ op: 'status', status: 'stealth', duration: 1.5, target: 'self' }, { op: 'buff', id: 'nachtgespinst_hinterhalt', name: 'Hinterhalt', stats: [add('critChance', 1)], duration: 1.5, target: 'self', icon: 'stealth:shadow' }], { icd: 4 }),
          trig('nachtgespinst_fade_dash', 'onDash', [{ op: 'status', status: 'stealth', duration: 1.5, target: 'self' }, { op: 'buff', id: 'nachtgespinst_hinterhalt', name: 'Hinterhalt', stats: [add('critChance', 1)], duration: 1.5, target: 'self', icon: 'stealth:shadow' }], { icd: 4 }),
          trig('nachtgespinst_mark', 'onCrit', [{ op: 'status', status: 'mark', duration: 6, target: 'target' }], { cond: { selfStatus: 'stealth' } }),
        ],
        flags: ['consume_buff_on_attack:nachtgespinst_hinterhalt'],
      },
    },
  ],
});

// ── Druidin ──────────────────────────────────────────────────────────────────
defineSet({
  id: 'set_wildes_herz', name: 'Tracht des Wilden Herzens', classes: ['druidin'],
  lore: 'Nicht genäht, sondern gewachsen.',
  signet: { name: 'Zeichen des Wilden Herzens', desc: '+0,8 Lebensregeneration pro Sekunde.', bundle: { stats: [add('hpRegen', 0.8)] } },
  pieces: [
    { id: 'wildes_herz_helm', name: 'Geweihkrone des Wilden Herzens', base: 'base_helm_medium_t2', lore: 'Im Frühling treibt sie Knospen.' },
    { id: 'wildes_herz_ruestung', name: 'Rindenkleid des Wilden Herzens', base: 'base_armor_medium_t2', lore: 'Es atmet mit dir.' },
    { id: 'wildes_herz_handschuhe', name: 'Rankengriffe des Wilden Herzens', base: 'base_gloves_medium_t2', lore: 'Sie halten fest, was wachsen soll.' },
    { id: 'wildes_herz_stiefel', name: 'Wurzelpfade des Wilden Herzens', base: 'base_boots_medium_t2', lore: 'Wo du gehst, folgt das Moos.' },
  ],
  bonuses: [
    { count: 2, desc: '(2) +12 % Heilkraft und +20 % Dienerleben.', bundle: { stats: [add('healPower', 0.12), add('minionHp', 0.2)] } },
    {
      count: 4,
      desc: '(4) Deine Heilungen gewähren dem Ziel 4 s lang Dornen und Regeneration. Beschwörst du einen Diener, wächst unter ihm geweihter Boden, der Verbündete heilt und Gegnern schadet (6 s Abklingzeit).',
      bundle: {
        triggers: [
          trig('wildes_herz_bark', 'onHeal', [{ op: 'status', status: 'thorns', duration: 4, target: 'target' }, { op: 'status', status: 'regen', duration: 4, target: 'target' }], { icd: 1 }),
          trig('wildes_herz_grove', 'onSummon', [{ op: 'zone', zone: 'item_holy_ground', at: 'self', duration: 5 }], { icd: 6 }),
        ],
      },
    },
  ],
});

// ── Paladin ──────────────────────────────────────────────────────────────────
defineSet({
  id: 'set_morgenwacht', name: 'Rüstzeug der Morgenwacht', classes: ['paladin'],
  lore: 'Der Orden wartet seit dem Erlöschen der Sonne auf den Morgen. Er wartet in Rüstung.',
  signet: { name: 'Zeichen der Morgenwacht', desc: '+6 % Schildstärke.', bundle: { stats: [add('shieldPower', 0.06)] } },
  pieces: [
    { id: 'morgenwacht_helm', name: 'Morgenwacht-Helm', base: 'base_helm_heavy_t2', lore: 'Das Visier zeigt nach Osten.' },
    { id: 'morgenwacht_ruestung', name: 'Morgenwacht-Brustplatte', base: 'base_armor_heavy_t2', lore: 'Auf dem Herzen: eine aufgehende Sonne.' },
    { id: 'morgenwacht_handschuhe', name: 'Morgenwacht-Stulpen', base: 'base_gloves_heavy_t2', lore: 'Zum Halten von Schild, Hammer und Linie.' },
    { id: 'morgenwacht_stiefel', name: 'Morgenwacht-Beinschienen', base: 'base_boots_heavy_t2', lore: 'Sie sind nie gewichen.' },
  ],
  bonuses: [
    { count: 2, desc: '(2) +15 % Schildstärke und +12 % Rüstung.', bundle: { stats: [add('shieldPower', 0.15), inc('armor', 0.12)] } },
    {
      count: 4,
      desc: '(4) Blockt dein Schild einen Treffer, wird dein Partner um 4 % geheilt und Gegner im Umkreis von 4 m erleiden 80 % Waffenschaden als Lichtschaden (1 s Abklingzeit). Zu Beginn jedes Raums erhaltet ihr beide einen Schild in Höhe von 12 % eures Lebens.',
      bundle: {
        triggers: [
          trig('morgenwacht_guard', 'onBlock', [{ op: 'heal', pctMaxHp: 0.04, target: 'partner' }, { op: 'damage', coeff: 0.8, dtype: 'holy', target: 'aoeSelf', radius: 4, tags: ['aoe'], vfx: 'fx_holy_burst' }], { icd: 1 }),
          trig('morgenwacht_dawn', 'onRoomStart', [{ op: 'shield', pctMaxHp: 0.12, duration: 12, target: 'allies' }]),
        ],
      },
    },
  ],
});

// ── Nekromant ────────────────────────────────────────────────────────────────
defineSet({
  id: 'set_grabesfuerst', name: 'Ornat des Grabesfürsten', classes: ['nekromant'],
  lore: 'Er herrschte über ein Reich ohne Lebende. Es gab nie einen Aufstand.',
  signet: { name: 'Zeichen des Grabesfürsten', desc: '+8 % Dienerschaden.', bundle: { stats: [add('minionDamage', 0.08)] } },
  pieces: [
    { id: 'grabesfuerst_helm', name: 'Grabesfürst-Schädelkrone', base: 'base_helm_light_t2', lore: 'Der Schädel darunter gehört nicht dem Träger.' },
    { id: 'grabesfuerst_ruestung', name: 'Grabesfürst-Leichentuch', base: 'base_armor_light_t2', lore: 'Bestickt mit Namen. Es ist noch Platz.' },
    { id: 'grabesfuerst_handschuhe', name: 'Grabesfürst-Knochenfinger', base: 'base_gloves_light_t2', lore: 'Ein Wink genügt.' },
    { id: 'grabesfuerst_stiefel', name: 'Grabesfürst-Gruftschritte', base: 'base_boots_light_t2', lore: 'Wo sie auftreten, wird es still.' },
  ],
  bonuses: [
    { count: 2, desc: '(2) +1 maximaler Diener und +15 % Dienerschaden.', bundle: { stats: [add('minionCount', 1), add('minionDamage', 0.15)] } },
    {
      count: 4,
      desc: '(4) Stirbt ein Diener, erhebt sich an seiner Stelle 8 s lang ein Geist (3 s Abklingzeit) und ihr erhaltet 2 Seelenenergie. Deine Diener erben deine Treffer-Effekte.',
      bundle: {
        triggers: [
          trig('grabesfuerst_rise', 'onMinionDeath', [{ op: 'summon', summon: 'summon_geist', count: 1, duration: 8, at: 'target' }, { op: 'soulEnergy', amount: 2 }], { icd: 3 }),
        ],
        flags: ['minions_inherit_onhit'],
      },
    },
  ],
});

// ── Generic: co-op set ───────────────────────────────────────────────────────
defineSet({
  id: 'set_zwillingspakt', name: 'Pakt der Zwillingsseelen',
  lore: 'Zwei Garnituren wurden geschmiedet. Niemand hat je nur eine getragen und lange überlebt.',
  signet: { name: 'Zeichen des Pakts', desc: '+5 % Seelenenergie-Gewinn.', bundle: { stats: [add('soulGain', 0.05)] } },
  pieces: [
    { id: 'zwillingspakt_helm', name: 'Paktreif', base: 'base_helm_medium_t2', lore: 'Du hörst darin einen zweiten Herzschlag.' },
    { id: 'zwillingspakt_ruestung', name: 'Paktgewand', base: 'base_armor_medium_t2', lore: 'Die Naht in der Mitte ist Absicht.' },
    { id: 'zwillingspakt_handschuhe', name: 'Pakthände', base: 'base_gloves_medium_t2', lore: 'Gemacht, um eine andere Hand zu halten – oder hochzuziehen.' },
    { id: 'zwillingspakt_stiefel', name: 'Paktschritte', base: 'base_boots_medium_t2', lore: 'Nie mehr als zehn Schritte voneinander.' },
    { id: 'zwillingspakt_amulett', name: 'Paktsiegel', base: 'base_amulet_soul', lore: 'Das Gegenstück liegt um einen anderen Hals.' },
  ],
  bonuses: [
    { count: 2, desc: '(2) +15 % Seelenenergie-Gewinn und +30 % Wiederbelebungstempo.', bundle: { stats: [add('soulGain', 0.15), add('reviveSpeed', 0.3)] } },
    {
      count: 3,
      desc: '(3) Ist dein Partner näher als 8 m, erhaltet ihr beide +10 % Schaden und erleidet 6 % weniger Schaden.',
      bundle: {
        triggers: [
          trig('zwillingspakt_near', 'onInterval', [{ op: 'buff', id: 'zwillingspakt_naehe', name: 'Seite an Seite', stats: [add('power', 0.1), more('damageTaken', -0.06)], duration: 2.5, target: 'allies', icon: 'duo:soul' }], { interval: 2, cond: { partnerWithin: 8 } }),
        ],
      },
    },
    {
      count: 5,
      desc: '(5) Jede Koop-Synergie gewährt euch beiden einen Schild (10 % Leben, 5 s) und verkürzt eure Abklingzeiten um 1,5 s. Seelenakte kosten 15 % weniger Seelenenergie.',
      bundle: {
        triggers: [
          trig('zwillingspakt_synergy', 'onSynergy', [{ op: 'shield', pctMaxHp: 0.1, duration: 5, target: 'allies' }, { op: 'cooldown', seconds: 1.5 }], { icd: 2 }),
          trig('zwillingspakt_refund', 'onSoulAct', [{ op: 'soulEnergy', amount: 8 }]),
        ],
      },
    },
  ],
});

// ── Generic: jewellery set ───────────────────────────────────────────────────
defineSet({
  id: 'set_insignien_der_finsternis', name: 'Insignien der Finsternis',
  lore: 'Schmuck eines Hofes, der die Finsternis nicht fürchtete, sondern einlud.',
  signet: { name: 'Zeichen der Finsternis', desc: '+5 % Schattenschaden.', bundle: { stats: [add('dmg_shadow', 0.05)] } },
  pieces: [
    { id: 'insignien_amulett', name: 'Kette der Finsternis', base: 'base_amulet_sun', lore: 'Die Sonnenscheibe ist vollständig geschwärzt.' },
    { id: 'insignien_ring_nacht', name: 'Ring der Neumondnacht', base: 'base_ring_onyx', lore: 'Er glänzt nicht. Nie.' },
    { id: 'insignien_ring_daemmerung', name: 'Ring der letzten Dämmerung', base: 'base_ring_sapphire', lore: 'Das letzte Blau, bevor es dunkel wurde.' },
  ],
  bonuses: [
    {
      count: 2,
      desc: '(2) Elite-Kills gewähren 12 s lang +15 % Schaden und +10 % Lauftempo.',
      bundle: {
        triggers: [trig('insignien_hunt', 'onEliteKill', [{ op: 'buff', id: 'insignien_jagd', name: 'Jagdfieber', stats: [add('power', 0.15), add('moveSpeed', 0.1)], duration: 12, target: 'self', icon: 'eclipse:shadow' }])],
      },
    },
    {
      count: 3,
      desc: '(3) Zu Beginn jedes Raums hüllt dich Finsternis ein: 3 s Tarnung, und dein erster Treffer verursacht zusätzlich 250 % Waffenschaden als Schattenschaden im Umkreis von 4 m.',
      bundle: {
        triggers: [
          trig('insignien_veil', 'onRoomStart', [{ op: 'status', status: 'stealth', duration: 3, target: 'self' }]),
          trig('insignien_strike', 'onHit', [{ op: 'damage', coeff: 2.5, dtype: 'shadow', target: 'aoeTarget', radius: 4, tags: ['aoe'], vfx: 'fx_shadow_burst' }], { cond: { selfStatus: 'stealth' }, icd: 10 }),
        ],
      },
    },
  ],
});
