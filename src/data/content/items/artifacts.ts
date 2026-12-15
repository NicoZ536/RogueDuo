/**
 * Artifacts (slots artifact1 / artifact2). `bundle` is always active while equipped and identified, `perLevel`
 * is added once per upgrade level (Artefaktmeister). A resonance is declared on ONE artifact of a pair only and
 * becomes active while both artifacts are equipped.
 */
import type { Rarity, RegionId } from '../../../shared/ids';
import { DB } from '../../registry';
import type { ArtifactDef, ModBundle } from '../../types';
import { add, inc, more, trig } from './helpers';

interface Extra {
  perLevel?: ModBundle;
  maxLevel?: number;
  needsIdentify?: boolean;
  region?: RegionId;
  resonance?: ArtifactDef['resonance'];
}
const list: ArtifactDef[] = [];
function art(id: string, name: string, rarity: Rarity, icon: string, desc: string, lore: string, bundle: ModBundle, extra: Extra = {}): void {
  const def: ArtifactDef = { id: `art_${id}`, name, desc, rarity, icon, bundle, maxLevel: extra.maxLevel ?? 5, lore };
  if (extra.perLevel) def.perLevel = extra.perLevel;
  if (extra.needsIdentify) def.needsIdentify = true;
  if (extra.region) def.region = extra.region;
  if (extra.resonance) def.resonance = extra.resonance;
  list.push(def);
}

// ── Named in the design brief ────────────────────────────────────────────────

art('blutkristall', 'Blutkristall', 'epic', 'crystal:blood',
  '+4 % Lebensraub. Heilung verursacht Schaden: Jedes Mal, wenn du jemanden heilst, erleiden Gegner im Umkreis von 4 m um dich 40 % Waffenschaden als Schattenschaden. Pro Stufe: +0,5 % Lebensraub.',
  'Er wächst, wenn er trinkt. Er trinkt, wenn du blutest – oder andere.',
  {
    stats: [add('lifesteal', 0.04)],
    triggers: [trig('blutkristall_pulse', 'onHeal', [{ op: 'damage', coeff: 0.4, dtype: 'shadow', target: 'aoeSelf', radius: 4, tags: ['aoe'], vfx: 'fx_blood_pulse' }], { icd: 0.7 })],
  },
  { perLevel: { stats: [add('lifesteal', 0.005)] }, resonance: { with: 'art_hungerndes_idol', desc: 'Blutopfer: Kills heilen dich um 2 % und erzeugen 1 Seelenenergie.', bundle: { triggers: [trig('res_blutopfer', 'onKill', [{ op: 'heal', pctMaxHp: 0.02, target: 'self' }, { op: 'soulEnergy', amount: 1 }], { icd: 0.5 })] } } },
);

art('zeitlinse', 'Zeitlinse', 'legendary', 'lens:arcane',
  '+8 % Abklingzeitreduktion. Ausweichen verkürzt alle laufenden Abklingzeiten um 0,8 s. Deine Ultimate gewährt beiden Spielern 5 s lang Hast. Pro Stufe: +1 % Abklingzeitreduktion.',
  'Wer hindurchsieht, erblickt den Augenblick kurz bevor er geschieht.',
  {
    stats: [add('cdr', 0.08)],
    triggers: [
      trig('zeitlinse_skip', 'onDash', [{ op: 'cooldown', seconds: 0.8 }]),
      trig('zeitlinse_rush', 'onUltimate', [{ op: 'status', status: 'haste', duration: 5, target: 'allies' }]),
    ],
  },
  { perLevel: { stats: [add('cdr', 0.01)] }, needsIdentify: true, resonance: { with: 'art_sanduhr_des_vergessenen', desc: 'Zeitriss: Jede fünfte gewirkte Fähigkeit setzt die Abklingzeit deines Ausweichens zurück.', bundle: { triggers: [trig('res_zeitriss', 'onCast', [{ op: 'cooldown', ability: 'slot:dash', pct: 1 }], { cond: { everyNth: 5 } })] } } },
);

art('fluch_des_koenigs', 'Fluch des Königs', 'legendary', 'crown:shadow',
  '+25 % Schaden und +30 % Goldfund, aber du erleidest 15 % mehr Schaden. Kills verfluchen Gegner im Umkreis von 4 m. Pro Stufe: +2 % Schaden.',
  'Der letzte König versprach seinem Volk ewigen Reichtum. Er hat Wort gehalten. Es hat nur niemand überlebt, um ihn auszugeben.',
  {
    stats: [add('power', 0.25), add('goldFind', 0.3), more('damageTaken', 0.15)],
    triggers: [trig('koenigsfluch_spread', 'onKill', [{ op: 'status', status: 'curse', duration: 6, target: 'aoeTarget', radius: 4 }], { icd: 1 })],
  },
  { perLevel: { stats: [add('power', 0.02)] }, region: 'versunkenes_reich', resonance: { with: 'art_leere_krone', desc: 'Thron der Leere: Verfluchte Gegner sind zusätzlich leerenberührt; deine Ultimate verursacht 20 % mehr Schaden.', bundle: { stats: [add('dmgUltimate', 0.2)], triggers: [trig('res_thron', 'onStatusApplied', [{ op: 'status', status: 'voidtouched', target: 'target' }], { cond: { status: 'curse' } })] } } },
);

art('spiegel_der_seelen', 'Spiegel der Seelen', 'legendary', 'mirror:soul',
  'Seelenenergie lädt 25 % schneller. Löst du einen Seelenakt aus, erscheint 10 s lang dein Doppelgänger und kämpft an deiner Seite. Pro Stufe: +3 % Seelenenergie-Gewinn.',
  'Er zeigt nicht, wie du aussiehst. Er zeigt, wer du mit einem anderen zusammen bist.',
  {
    stats: [add('soulGain', 0.25)],
    triggers: [trig('seelenspiegel_twin', 'onSoulAct', [{ op: 'summon', summon: 'summon_doppelgaenger', count: 1, duration: 10, at: 'self' }])],
  },
  { perLevel: { stats: [add('soulGain', 0.03)] }, needsIdentify: true },
);

art('leere_krone', 'Leere Krone', 'mythic', 'crown:void',
  '+20 % Ultimate-Aufladung, aber −10 % maximales Leben. Deine Ultimate reißt an deiner Position einen Leerenriss auf und macht alle Gegner im Umkreis von 6 m leerenberührt. Pro Stufe: +2 % Ultimate-Aufladung.',
  'Eine Krone ohne Reich, ohne Träger, ohne Gewicht. Sie sucht noch.',
  {
    stats: [add('ultCharge', 0.2), inc('maxHp', -0.1)],
    triggers: [trig('leere_krone_rift', 'onUltimate', [
      { op: 'zone', zone: 'item_void_rift', at: 'self', duration: 6 },
      { op: 'status', status: 'voidtouched', duration: 8, target: 'aoeSelf', radius: 6 },
    ])],
  },
  { perLevel: { stats: [add('ultCharge', 0.02)] }, region: 'abgrund', needsIdentify: true },
);

// ── Unusual mechanics ────────────────────────────────────────────────────────

art('sturmkern', 'Sturmkern', 'rare', 'orb:lightning',
  'Dein Ausweichen explodiert: Gegner im Umkreis von 3 m erleiden 70 % Waffenschaden als Blitzschaden. Pro Stufe: +5 % Blitzschaden.',
  'Ein Gewitter, zusammengepresst auf die Größe einer Faust. Es will raus.',
  {
    triggers: [trig('sturmkern_blast', 'onDash', [{ op: 'damage', coeff: 0.7, dtype: 'lightning', target: 'aoeSelf', radius: 3, tags: ['aoe', 'explosive'], vfx: 'fx_lightning_burst' }])],
  },
  { perLevel: { stats: [add('dmg_lightning', 0.05)] }, resonance: { with: 'art_donnerhorn', desc: 'Gewitterfront: Die Explosion deines Ausweichens betäubt Gegner 0,8 s lang.', bundle: { triggers: [trig('res_gewitterfront', 'onDash', [{ op: 'status', status: 'stun', duration: 0.8, target: 'aoeSelf', radius: 3 }], { icd: 3 })] } } },
);

art('hand_des_puppenspielers', 'Hand des Puppenspielers', 'epic', 'hand:shadow',
  'Deine Diener erben deine Fähigkeiten: Ihre Angriffe lösen deine „Bei Treffer“-Effekte aus (Statuseffekte, Zusatzschaden, Geschosse). +10 % Dienerschaden. Pro Stufe: +4 % Dienerschaden.',
  'An jedem Finger ein Faden. Am Ende jedes Fadens etwas, das einmal eigene Pläne hatte.',
  { stats: [add('minionDamage', 0.1)], flags: ['minions_inherit_onhit'] },
  { perLevel: { stats: [add('minionDamage', 0.04)] }, resonance: { with: 'art_totenmaske', desc: 'Letzter Akt: Stirbt ein Diener, werden beide Spieler und ihre Diener um 5 % geheilt.', bundle: { triggers: [trig('res_letzter_akt', 'onMinionDeath', [{ op: 'heal', pctMaxHp: 0.05, target: 'allies' }], { icd: 1 })] } } },
);

art('splitterherz', 'Splitterherz', 'epic', 'heart_broken:soul',
  'Kritische Treffer lassen 2 zielsuchende Seelengeschosse entstehen (je 35 % Waffenschaden, 0,5 s Abklingzeit). Pro Stufe: +3 % kritischer Schaden.',
  'Es ist einmal zerbrochen. Seitdem teilt es aus.',
  { triggers: [trig('splitterherz_missiles', 'onCrit', [{ op: 'projectile', proj: 'item_soul_missile', count: 2, spreadDeg: 40, coeff: 0.35, dtype: 'soul', aim: 'nearest', tags: ['projectile'] }], { icd: 0.5 })] },
  { perLevel: { stats: [add('critDamage', 0.03)] } },
);

art('gluthauch', 'Gluthauch', 'rare', 'ember:fire',
  'Treffer setzen Gegner mit 15 % Chance in Brand. Brennende Gegner explodieren beim Tod (60 % Waffenschaden als Feuer, 2,5 m). Pro Stufe: +2 % Brandchance.',
  'Ein Atemzug des Flammenfürsten, in Glas gefangen.',
  {
    triggers: [
      trig('gluthauch_ignite', 'onHit', [{ op: 'status', status: 'burn', stacks: 1, target: 'target' }], { chance: 0.15 }),
      trig('gluthauch_pop', 'onKill', [{ op: 'damage', coeff: 0.6, dtype: 'fire', target: 'aoeTarget', radius: 2.5, tags: ['aoe', 'explosive'], vfx: 'fx_fire_burst' }], { cond: { targetStatus: 'burn' } }),
    ],
  },
  { perLevel: { stats: [add('statusChance', 0.02)] }, region: 'aschelande', resonance: { with: 'art_ewiger_frostsplitter', desc: 'Dampfexplosion: Treffen Brand und Unterkühlung auf demselben Ziel zusammen, erleiden Gegner im Umkreis von 3 m 90 % Waffenschaden und werden durchnässt.', bundle: { triggers: [trig('res_dampf', 'onStatusApplied', [{ op: 'damage', coeff: 0.9, dtype: 'fire', target: 'aoeTarget', radius: 3, tags: ['aoe'], vfx: 'fx_steam_burst' }, { op: 'status', status: 'wet', target: 'aoeTarget', radius: 3 }], { cond: { status: 'chill', targetStatus: 'burn' }, icd: 1.5 })] } } },
);

art('ewiger_frostsplitter', 'Ewiger Frostsplitter', 'rare', 'icicle:frost',
  'Erleidest du Schaden, unterkühlst du Gegner im Umkreis von 3,5 m (2 s Abklingzeit). +10 % Frostschaden. Pro Stufe: +3 % Frostschaden.',
  'Aus dem Thronsaal der Eiskönigin. Er hat seit tausend Jahren keinen Tropfen verloren.',
  {
    stats: [add('dmg_frost', 0.1)],
    triggers: [trig('frostsplitter_aura', 'onDamaged', [{ op: 'status', status: 'chill', stacks: 2, target: 'aoeSelf', radius: 3.5 }], { icd: 2 })],
  },
  { perLevel: { stats: [add('dmg_frost', 0.03)] }, region: 'frostkrone' },
);

art('wurzelherz', 'Wurzelherz', 'uncommon', 'root:nature',
  '+1,5 Lebensregeneration pro Sekunde. Zu Beginn jedes Raums erhältst du 8 s lang Regeneration und Dornen. Pro Stufe: +0,4 Lebensregeneration.',
  'Es schlägt einmal pro Jahreszeit.',
  {
    stats: [add('hpRegen', 1.5)],
    triggers: [trig('wurzelherz_bloom', 'onRoomStart', [{ op: 'status', status: 'regen', duration: 8, target: 'self' }, { op: 'status', status: 'thorns', duration: 8, target: 'self' }])],
  },
  { perLevel: { stats: [add('hpRegen', 0.4)] }, region: 'fluesterwald' },
);

art('sanduhr_des_vergessenen', 'Sanduhr des Vergessenen', 'epic', 'hourglass:gold',
  'Fällt dein Leben unter 20 %, hält die Zeit den Atem an: Du wirst 1,5 s unverwundbar und alle Abklingzeiten werden zurückgesetzt (90 s Abklingzeit). Pro Stufe: +2 % Abklingzeitreduktion.',
  'Wessen Zeit darin rinnt, weiß niemand mehr. Das ist der Punkt.',
  {
    triggers: [trig('sanduhr_pause', 'onLowHp', [{ op: 'status', status: 'invulnerable', duration: 1.5, target: 'self' }, { op: 'cooldown', pct: 1 }, { op: 'vfx', fx: 'fx_time_stop', at: 'self' }], { cond: { hpBelow: 0.2 }, icd: 90 })],
  },
  { perLevel: { stats: [add('cdr', 0.02)] }, region: 'vergessene_wueste', needsIdentify: true },
);

art('auge_des_abgrunds', 'Auge des Abgrunds', 'epic', 'eye:void',
  '+6 % kritische Trefferchance, aber du erleidest 5 % mehr Schaden. Kritische Treffer machen Gegner leerenberührt. Pro Stufe: +1 % kritische Trefferchance.',
  'Du siehst hinein. Es sieht zurück. Es blinzelt nie zuerst.',
  {
    stats: [add('critChance', 0.06), more('damageTaken', 0.05)],
    triggers: [trig('abgrundauge_gaze', 'onCrit', [{ op: 'status', status: 'voidtouched', duration: 5, target: 'target' }], { icd: 0.5 })],
  },
  { perLevel: { stats: [add('critChance', 0.01)] }, region: 'abgrund', needsIdentify: true },
);

art('perle_der_tiefe', 'Perle der Tiefe', 'uncommon', 'drop:frost',
  'Fähigkeitstreffer durchnässen Gegner. +12 % Blitzschaden. Pro Stufe: +3 % Blitzschaden.',
  'Gewachsen in einer Muschel, die eine ganze Stadt verschluckt hat.',
  {
    stats: [add('dmg_lightning', 0.12)],
    triggers: [trig('tiefenperle_soak', 'onSkillHit', [{ op: 'status', status: 'wet', duration: 6, target: 'target' }], { icd: 0.5 })],
  },
  { perLevel: { stats: [add('dmg_lightning', 0.03)] }, region: 'versunkenes_reich' },
);

art('seelenlaterne', 'Seelenlaterne', 'rare', 'lantern:soul',
  '+60 % Aufheberadius. Eingesammelte Kugeln erzeugen 2 Seelenenergie und laden deine Ultimate um 2 auf. Pro Stufe: +10 % Aufheberadius.',
  'Ihr Licht lockt an, was sich verirrt hat. Nicht alles davon ist dankbar.',
  {
    stats: [add('pickupRadius', 0.6)],
    triggers: [trig('seelenlaterne_gather', 'onPickup', [{ op: 'soulEnergy', amount: 2 }, { op: 'ultCharge', amount: 2, target: 'self' }])],
  },
  { perLevel: { stats: [add('pickupRadius', 0.1)] }, resonance: { with: 'art_zwillingsglocke', desc: 'Seelengeläut: Eingesammelte Kugeln heilen beide Spieler um 2 %.', bundle: { triggers: [trig('res_gelaeut', 'onPickup', [{ op: 'heal', pctMaxHp: 0.02, target: 'allies' }])] } } },
);

art('zwillingsglocke', 'Zwillingsglocke', 'rare', 'bell:holy',
  'Ist dein Partner näher als 6 m, werdet ihr beide alle 5 s um 2 % geheilt. Nach einer Wiederbelebung erhaltet ihr beide 6 s lang Hast. Pro Stufe: +5 % Wiederbelebungstempo.',
  'Die eine läutet, wenn die andere schweigt.',
  {
    triggers: [
      trig('zwillingsglocke_chime', 'onInterval', [{ op: 'heal', pctMaxHp: 0.02, target: 'allies' }], { interval: 5, cond: { partnerWithin: 6 } }),
      trig('zwillingsglocke_wake', 'onRevive', [{ op: 'status', status: 'haste', duration: 6, target: 'allies' }]),
    ],
  },
  { perLevel: { stats: [add('reviveSpeed', 0.05)] } },
);

art('wuerfel_des_narren', 'Würfel des Narren', 'rare', 'dice:gold',
  'Zu Beginn jedes Raums würfelt das Schicksal: mit je 40 % Chance 15 s lang +25 % Schaden, Hast oder ein Schild (15 % Leben). +10 % Goldfund. Pro Stufe: +3 % Goldfund.',
  'Sechs Seiten. Sieben mögliche Ergebnisse.',
  {
    stats: [add('goldFind', 0.1)],
    triggers: [
      trig('narr_power', 'onRoomStart', [{ op: 'buff', id: 'narr_glueck', name: 'Glückswurf', stats: [add('power', 0.25)], duration: 15, target: 'self', icon: 'dice:gold' }], { chance: 0.4 }),
      trig('narr_haste', 'onRoomStart', [{ op: 'status', status: 'haste', duration: 15, target: 'self' }], { chance: 0.4 }),
      trig('narr_shield', 'onRoomStart', [{ op: 'shield', pctMaxHp: 0.15, duration: 15, target: 'self' }], { chance: 0.4 }),
    ],
  },
  { perLevel: { stats: [add('goldFind', 0.03)] }, needsIdentify: true },
);

art('hungerndes_idol', 'Hungerndes Idol', 'epic', 'idol:blood',
  'Kills gewähren 10 s lang +2 % Schaden (bis zu 20-fach). Du erhältst 20 % weniger Heilung. Pro Stufe: +1 % Schaden gegen Elitegegner.',
  'Es verlangt Opfer. Es ist nicht wählerisch, wessen.',
  {
    stats: [add('healTaken', -0.2)],
    triggers: [trig('idol_feed', 'onKill', [{ op: 'buff', id: 'idol_hunger', name: 'Hunger', stats: [add('power', 0.02)], duration: 10, maxStacks: 20, target: 'self', icon: 'idol:blood' }])],
  },
  { perLevel: { stats: [add('dmgVsElite', 0.01)] } },
);

art('donnerhorn', 'Donnerhorn', 'uncommon', 'horn:lightning',
  'Deine Ultimate stößt Gegner im Umkreis von 5 m zurück und betäubt sie 1,5 s lang. Pro Stufe: +2 % Ultimate-Schaden.',
  'Geblasen wurde es nur einmal. Der Berg gegenüber fehlt seitdem.',
  {
    triggers: [trig('donnerhorn_blast', 'onUltimate', [{ op: 'knockback', force: 6, target: 'aoeSelf', radius: 5 }, { op: 'status', status: 'stun', duration: 1.5, target: 'aoeSelf', radius: 5 }])],
  },
  { perLevel: { stats: [add('dmgUltimate', 0.02)] } },
);

art('banner_der_standhaften', 'Banner der Standhaften', 'common', 'banner:holy',
  '+10 % Rüstung und +10 % Kontrollresistenz. Geht dein Partner zu Boden, wirst du 6 s lang gefestigt. Pro Stufe: +2 % Rüstung.',
  'Es fiel nie. Die es trugen, schon.',
  {
    stats: [inc('armor', 0.1), add('ccResist', 0.1)],
    triggers: [trig('banner_hold', 'onAllyDowned', [{ op: 'status', status: 'fortify', duration: 6, target: 'self' }])],
  },
  { perLevel: { stats: [inc('armor', 0.02)] } },
);

art('phoenixfeder', 'Phönixfeder', 'legendary', 'feather:fire',
  'Fällt dein Leben unter 15 %, wirst du um 50 % geheilt und eine Feuernova (200 % Waffenschaden, 5 m) setzt Gegner in Brand (180 s Abklingzeit). +20 % Wiederbelebungstempo. Pro Stufe: +4 % Wiederbelebungstempo.',
  'Asche ist kein Ende. Asche ist eine Pause.',
  {
    stats: [add('reviveSpeed', 0.2)],
    triggers: [trig('phoenix_rebirth', 'onLowHp', [
      { op: 'heal', pctMaxHp: 0.5, target: 'self', vfx: 'fx_phoenix' },
      { op: 'damage', coeff: 2, dtype: 'fire', target: 'aoeSelf', radius: 5, tags: ['aoe', 'explosive'] },
      { op: 'status', status: 'burn', stacks: 2, target: 'aoeSelf', radius: 5 },
    ], { cond: { hpBelow: 0.15 }, icd: 180 })],
  },
  { perLevel: { stats: [add('reviveSpeed', 0.04)] } },
);

art('goldener_skarabaeus', 'Goldener Skarabäus', 'uncommon', 'gem:gold',
  '+20 % Goldfund. Eingesammelte Kugeln gewähren 3 s lang +15 % Lauftempo. Pro Stufe: +4 % Goldfund.',
  'Er rollt alles, was glänzt, in deine Richtung.',
  {
    stats: [add('goldFind', 0.2)],
    triggers: [trig('skarabaeus_scurry', 'onPickup', [{ op: 'buff', id: 'skarabaeus_eile', name: 'Krabbeleile', stats: [add('moveSpeed', 0.15)], duration: 3, target: 'self', icon: 'speed:gold' }])],
  },
  { perLevel: { stats: [add('goldFind', 0.04)] }, region: 'vergessene_wueste' },
);

art('kelch_der_busse', 'Kelch der Buße', 'rare', 'chalice:holy',
  '+25 % Trankstärke. Trinkst du einen Trank, wird dein Partner um 15 % geheilt und ihr werdet beide von einem negativen Effekt befreit. Pro Stufe: +5 % Trankstärke.',
  'Wer daraus trinkt, trinkt nie allein.',
  {
    stats: [add('potionPower', 0.25)],
    triggers: [trig('kelch_share', 'onPotion', [{ op: 'heal', pctMaxHp: 0.15, target: 'partner' }, { op: 'cleanse', target: 'allies', count: 1 }])],
  },
  { perLevel: { stats: [add('potionPower', 0.05)] } },
);

art('feder_des_ungluecksraben', 'Feder des Unglücksraben', 'uncommon', 'feather:shadow',
  '+4 % Ausweichchance. Weichst du einem Treffer aus, trifft den nächsten Gegner ein Schattenstoß (90 % Waffenschaden). Pro Stufe: +0,5 % Ausweichchance.',
  'Pech für alle, die nach dir schlagen.',
  {
    stats: [add('dodge', 0.04)],
    triggers: [trig('rabenfeder_peck', 'onDodge', [{ op: 'damage', coeff: 0.9, dtype: 'shadow', target: 'nearest', tags: ['spell'], vfx: 'fx_shadow_strike' }])],
  },
  { perLevel: { stats: [add('dodge', 0.005)] } },
);

art('phiole_der_faeulnis', 'Phiole der Fäulnis', 'uncommon', 'flask:poison',
  'Vergiftest du einen Gegner, springt mit 30 % Chance ein Giftstapel auf einen weiteren Gegner im Umkreis von 4 m über. +10 % Schaden über Zeit. Pro Stufe: +3 % Schaden über Zeit.',
  'Fest verkorkt. Bitte so lassen.',
  {
    stats: [add('dmgDot', 0.1)],
    triggers: [trig('faeulnis_spread', 'onStatusApplied', [{ op: 'status', status: 'poison', stacks: 1, target: 'aoeTarget', radius: 4 }], { cond: { status: 'poison' }, chance: 0.3, icd: 0.5 })],
  },
  { perLevel: { stats: [add('dmgDot', 0.03)] } },
);

art('bannstein', 'Bannstein', 'common', 'rune_stone:arcane',
  '+4 % auf alle Resistenzen. Bricht dein Schild, werden Gegner im Umkreis von 4 m zurückgestoßen. Pro Stufe: +1 % auf alle Resistenzen.',
  'Ein Kiesel mit einer Meinung über Magie.',
  {
    stats: [add('resAll', 0.04)],
    triggers: [trig('bannstein_repel', 'onShieldBreak', [{ op: 'knockback', force: 5, target: 'aoeSelf', radius: 4 }])],
  },
  { perLevel: { stats: [add('resAll', 0.01)] } },
);

art('totenmaske', 'Totenmaske', 'rare', 'mask:bone',
  '+20 % Dienerleben. Stirbt ein Diener, wirst du um 3 % geheilt und er explodiert (50 % Waffenschaden als Schattenschaden, 2,5 m). Pro Stufe: +5 % Dienerleben.',
  'Sie passt jedem. Früher oder später.',
  {
    stats: [add('minionHp', 0.2)],
    triggers: [trig('totenmaske_wake', 'onMinionDeath', [{ op: 'heal', pctMaxHp: 0.03, target: 'self' }, { op: 'damage', coeff: 0.5, dtype: 'shadow', target: 'aoeTarget', radius: 2.5, tags: ['aoe', 'explosive'] }])],
  },
  { perLevel: { stats: [add('minionHp', 0.05)] } },
);

art('sternenkarte', 'Sternenkarte', 'common', 'map:arcane',
  '+5 % Erfahrung und +5 % Magiefund. Abgeschlossene Räume laden deine Ultimate um 4 auf. Pro Stufe: +1 % Erfahrung.',
  'Sie zeigt einen Himmel, den es nicht mehr gibt. Die Wege stimmen trotzdem.',
  {
    stats: [add('xpGain', 0.05), add('magicFind', 0.05)],
    triggers: [trig('sternenkarte_route', 'onRoomClear', [{ op: 'ultCharge', amount: 4, target: 'self' }])],
  },
  { perLevel: { stats: [add('xpGain', 0.01)] } },
);

art('glied_der_seelenkette', 'Glied der Seelenkette', 'epic', 'chain:soul',
  'Ist dein Partner näher als 8 m, erleidet ihr beide 10 % weniger Schaden. Geht einer von euch zu Boden, wird der andere 3 s unaufhaltsam. Pro Stufe: +2 % Seelenenergie-Gewinn.',
  'Ein einzelnes Glied. Die Kette entsteht erst zu zweit.',
  {
    triggers: [
      trig('seelenkette_guard', 'onInterval', [{ op: 'buff', id: 'seelenkette_schutz', name: 'Seelenkette', stats: [more('damageTaken', -0.1)], duration: 2.5, target: 'allies', icon: 'chain:soul' }], { interval: 2, cond: { partnerWithin: 8 } }),
      trig('seelenkette_resolve', 'onAllyDowned', [{ op: 'status', status: 'unstoppable', duration: 3, target: 'self' }]),
    ],
  },
  { perLevel: { stats: [add('soulGain', 0.02)] } },
);

art('scherbe_des_spiegelzwillings', 'Scherbe des Spiegelzwillings', 'legendary', 'shard:void',
  'Gewirkte Fähigkeiten haben 10 % Chance, 6 s lang einen Doppelgänger zu erschaffen (12 s Abklingzeit). +10 % Fähigkeitsschaden. Pro Stufe: +2 % Fähigkeitsschaden.',
  'In der Scherbe bewegt sich dein Spiegelbild einen Wimpernschlag zu früh.',
  {
    stats: [add('dmgSkill', 0.1)],
    triggers: [trig('spiegelscherbe_copy', 'onCast', [{ op: 'summon', summon: 'summon_doppelgaenger', count: 1, duration: 6, at: 'self' }], { chance: 0.1, icd: 12 })],
  },
  { perLevel: { stats: [add('dmgSkill', 0.02)] }, region: 'abgrund', needsIdentify: true, resonance: { with: 'art_spiegel_der_seelen', desc: 'Unendlicher Spiegel: Deine Doppelgänger erben deine Treffer-Effekte und halten 4 s länger.', bundle: { stats: [add('duration', 0.2)], flags: ['minions_inherit_onhit'] } } },
);

art('aschenurne', 'Urne der kalten Asche', 'uncommon', 'chalice:shadow',
  'Stirbt ein Gegner in deiner Nähe (6 m), erhältst du 4 s lang +3 % Angriffs- und Zaubertempo (bis zu 5-fach). Pro Stufe: +1 % Zaubertempo.',
  'Wessen Asche es ist, steht auf dem Boden der Urne. Niemand hat je nachgesehen.',
  {
    triggers: [trig('aschenurne_stir', 'onKill', [{ op: 'buff', id: 'aschenurne_glut', name: 'Kalte Glut', stats: [add('attackSpeed', 0.03), add('castSpeed', 0.03)], duration: 4, maxStacks: 5, target: 'self', icon: 'ember:shadow' }])],
  },
  { perLevel: { stats: [add('castSpeed', 0.01)] }, region: 'finsternis' },
);

art('siegelsplitter', 'Splitter des ersten Siegels', 'legendary', 'seal:holy',
  'Zu Beginn jedes Raums wird der Boden unter dir geweiht (heilt Verbündete, schadet Gegnern). Jede Koop-Synergie entlädt am Ziel zusätzlich 120 % Waffenschaden als Lichtschaden (3,5 m). Pro Stufe: +3 % Lichtschaden.',
  'Sieben Siegel hielten die Finsternis zurück. Dies ist ein Stück vom ersten – und es erinnert sich an seine Aufgabe.',
  {
    triggers: [
      trig('siegelsplitter_consecrate', 'onRoomStart', [{ op: 'zone', zone: 'item_holy_ground', at: 'self', duration: 8 }]),
      trig('siegelsplitter_echo', 'onSynergy', [{ op: 'damage', coeff: 1.2, dtype: 'holy', target: 'aoeTarget', radius: 3.5, tags: ['aoe'], vfx: 'fx_holy_burst' }], { icd: 1.5 }),
    ],
  },
  { perLevel: { stats: [add('dmg_holy', 0.03)] }, region: 'finsternis' },
);

DB.artifacts.addAll(list);
