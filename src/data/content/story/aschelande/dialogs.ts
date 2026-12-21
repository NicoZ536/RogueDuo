/**
 * Chapter II – Aschelande: story-beat dialogs (dlg_sb_al_*), seal-warden exchange, Malgrath before the fight,
 * decision D2 (dlg_dec_glut) and decision D7 (inside dlg_sb_al_3). Branches follow the "Weiche" pattern
 * (docs/STORY_BIBLE.md §0.4): one choice per flag, each leading into its continuation dialog.
 */
import { DB } from '../../../registry';
import { NB, dialog } from './helpers';

const LK = 'npc_laternenkind';
const MG = 'boss_malgrath';

// ── sb_al_1 – Die Zählung ───────────────────────────────────────────────────
const sb1 = dialog('dlg_sb_al_1', [
  ['narrator', 'Jeder Griff trägt eine Marke aus Blech. Eine Nummer, ein Name, eingeschlagen mit demselben Meißel.'],
  [LK, 'Lies nicht alle. Wer alle liest, kommt nicht weiter.'],
  ['p2', 'Die hier ist neu.'],
  [LK, `9${NB}411. Gerhart Lomm, Lanzenträger. Die Asche darauf ist noch warm.`],
  [MG, `9${NB}412.`],
  [LK, 'Er ruft den Nächsten.'],
  ['p1', 'Wer ruft?'],
  [LK, 'Einer, der nicht aufhört zu zählen. Bleibt dicht beieinander, du und du. Hier gerät man leicht in die falsche Reihe.'],
]);

// ── sb_al_2 – Quendels Waage (S6) ───────────────────────────────────────────
const sb2 = dialog('dlg_sb_al_2', [
  ['npc_quendel', 'Ah. Kundschaft. Tretet näher, die Asche beißt nicht. Nur in die Augen.'],
  ['npc_quendel', 'Meister Quendel, Krämer der Krone. Bevor wir handeln: Erlaubt ihr? Ein Kaufmann wiegt, bevor er grüßt.'],
  ['npc_quendel', 'Echt. Alle echt. Saubere Prägung.'],
  ['npc_quendel', 'Nur leichter, als sie sollten.'],
  ['p1', 'Leichter?'],
  ['npc_quendel', 'Ein Gran hier, ein Gran da. Das kommt vor bei Münzen, die weit gereist sind.'],
  ['npc_quendel', 'Ich nehme sie trotzdem. Ich bin nicht in der Lage, wählerisch zu sein.'],
  ['npc_quendel', 'Unter Kaufleuten: Ich schulde der Krone noch eine Lieferung. Sonnenglas, auf Bestellung des Hofes, im Voraus bezahlt.'],
  ['npc_quendel', 'Nur den Hof finde ich nicht mehr. Solange die Rechnung offen steht, stehe ich da, wo gehandelt wird.'],
  ['npc_quendel', 'Und das hier – ein Brief. Ohne Empfänger, ohne Porto. Nehmt ihn. Mit Ware, die keiner bestellt hat, handle ich nicht.'],
]);

// ── sb_al_3 – Die Halbe (S7, decision D7) ────────────────────────────────────
const sb3 = dialog(
  'dlg_sb_al_3',
  [
    ['npc_maren', 'Stehen bleiben. Hände, wo ich sie sehe.', 'angry'],
    ['p1', 'Wir wollen nichts.'],
    ['npc_maren', 'Das sagt jeder, der was will.'],
    ['npc_maren', 'Die Hand. Zeigt her. – Eisen. Schlicht. Kein Zeichen drin.'],
    ['npc_maren', 'Er hat also wieder zwei gefunden.'],
    ['p2', 'Wer bist du?'],
    ['npc_maren', 'Eine, die ihr nicht gesehen habt. Hört zu.'],
    ['npc_maren', 'Er hat euch gesagt, ihr seid die Ersten. Hat er? – Natürlich hat er.'],
    ['npc_maren', 'Fragt Ilm, wie viele vor euch waren.'],
    ['npc_maren', 'Und sagt ihm nicht, dass ich lebe.'],
  ],
  {
    choices: [
      {
        text: '„Von uns erfährt er nichts.“',
        setFlags: ['decision_maren_verschweigen'],
        next: 'dlg_sb_al_3_a',
        consequence: 'Maren wird sich daran erinnern.',
      },
      {
        text: '„Er muss es wissen.“',
        setFlags: ['decision_maren_verraten'],
        next: 'dlg_sb_al_3_b',
        consequence: 'Ilm wird es erfahren. Und jemand wird sie suchen.',
      },
    ],
  },
);

const sb3a = dialog('dlg_sb_al_3_a', [
  ['npc_maren', 'Gut.'],
  ['npc_maren', 'Mehr kriegt ihr nicht von mir. Nicht heute.'],
  ['npc_maren', 'Ich hab ein Lager bei den Kühltrögen, östlich der Glutwerke. Wenn ihr was übrig habt – Verbandszeug, Öl. Ich frag nicht zweimal.'],
  ['npc_maren', 'Und zählt eure Funken. Dann zählt nochmal.'],
]);

const sb3b = dialog('dlg_sb_al_3_b', [
  ['npc_maren', 'Dann lauft. Erzählt’s ihm.'],
  ['npc_maren', 'Bis er wen schickt, bin ich drei Täler weiter.'],
  ['npc_maren', 'Ihr seid nicht schlecht. Ihr seid nur neu. Das gibt sich.', 'sad'],
]);

// ── sb_al_4 – Sieben Gussformen (S5) ────────────────────────────────────────
const sb4 = dialog('dlg_sb_al_4', [
  ['p2', 'Ketten. In der Größe?'],
  [LK, 'Sieben Formen. Ich habe gezählt.'],
  [LK, 'Da liegt ein Blatt unter Glas. Soll ich es lesen?'],
  ['p1', 'Lies.'],
  [LK, '„Gegeben zu Auren, am neunten Tag des Lenzmonds, im Jahr zwölfhundertvierundachtzig.“'],
  [LK, 'Da war ich schon krank.'],
  ['narrator', 'Mehr sagt sie nicht. Sie geht zur nächsten Form und wartet dort, mit dem Rücken zu euch.'],
]);

// ── sb_al_5 – Appell ─────────────────────────────────────────────────────────
const sb5 = dialog('dlg_sb_al_5', [
  ['p2', 'Sie greifen nicht an.'],
  [LK, 'Nein. Sie stehen an.'],
  [LK, 'Sie warten, dass sie drankommen. Seit siebenhundert Jahren.'],
  ['p1', 'Worauf?'],
  [LK, 'Aufs Feuer. Das Feuer ist das Einzige, was sie gehen lässt.'],
  [LK, 'Geht außen herum, nicht zwischen ihnen durch. Wer sich vor sie stellt, ist dran.'],
  ['npc_chor', 'Ihr steht auch noch an.'],
  [LK, 'Hört nicht hin. Nicht hier.'],
]);

// ── sb_al_6 – Wegtreten (memory echo "Der Befehl", branch glut) ──────────────
const sb6 = dialog(
  'dlg_sb_al_6',
  [
    ['narrator', 'Wo der Marschall gestanden hat, flackert die Luft. Ein Echo, warm wie Ofenluft. Ein Zelt aus rotem Tuch.'],
    ['boss_letzter_koenig', 'Marschall. Wir brauchen sieben Ketten. Die Maße liegen bei.'],
    ['boss_letzter_koenig', 'Bis zum ersten Tag des Brachmonds. Über den Zweck schweigen Wir.'],
    [MG, 'Zu Befehl.'],
    ['boss_letzter_koenig', 'Du fragst nicht, wofür?'],
    [MG, 'Nein, Majestät.'],
    ['boss_letzter_koenig', 'Wir danken dir.', 'sad'],
    ['narrator', 'Das Echo verweht. Hinter euch knackt der Scheiterhaufen.'],
  ],
  {
    choices: [
      { text: 'Die Glut wird grau.', requiresFlag: 'decision_glut_loeschen', next: 'dlg_sb_al_6_a', reward: { lore: ['lore_al_11'] } },
      { text: 'Einer muss nachlegen.', requiresFlag: 'decision_glut_hueten', next: 'dlg_sb_al_6_b', reward: { lore: ['lore_al_11'] } },
    ],
  },
);

const sb6a = dialog('dlg_sb_al_6_a', [
  ['narrator', 'Zum ersten Mal seit siebenhundert Jahren fällt der Scheiterhaufen in sich zusammen. Niemand legt nach.'],
  [LK, 'Hört ihr? Keiner zählt.'],
  ['p2', 'Und die Reihe?'],
  [LK, 'Steht noch. Aber sie wartet nicht mehr.'],
  [LK, 'Das ist ein kleiner Unterschied. Er reicht.'],
]);

const sb6b = dialog('dlg_sb_al_6_b', [
  ['narrator', `Neben dem Haufen liegt Holz, sauber geschichtet. Obenauf ein Zettel mit einer Zahl: 9${NB}413.`],
  ['p1', 'Einer muss.'],
  [LK, 'Ja. Einer muss immer.'],
  [LK, 'So fängt es an. Mit einem Scheit.'],
]);

// ── Seal warden 2: Aschepriester Vorn ───────────────────────────────────────
const mbAschepriester = dialog('dlg_mb_aschepriester', [
  ['al_mb_aschepriester', 'Wilm Asche, Trossknecht. Du hast getragen, was man dir gab. Leg es ab.', 'solemn'],
  ['al_mb_aschepriester', 'Asche zu Asche. Und nichts dazwischen.', 'solemn'],
  ['p2', 'Für wen betest du?'],
  ['al_mb_aschepriester', 'Für den, der gerade brennt. Morgen für den nächsten. Das Gebet ist kurz. Es muss oft reichen.'],
  ['al_mb_aschepriester', 'Ihr zwei steht in keiner Reihe. Trotzdem: Tretet näher. Der Segen des Feuers fragt nicht nach Nummern.'],
  ['al_mb_aschepriester', 'Ihr seht aus, als bräuchtet ihr ihn.'],
  ['p1', 'Wir gehen weiter.'],
  ['al_mb_aschepriester', 'Dann segne ich euch im Gehen. Das Feuer ist nicht wählerisch.'],
]);

// ── Malgrath before the fight (+ NG+ branch) ────────────────────────────────
const malgrathPre = dialog(
  'dlg_boss_malgrath_pre',
  [
    [MG, 'Neuntausendvierhundertzwölf. Stillgestanden.'],
    [MG, 'Name. Einheit. Nummer.'],
    ['p1', 'Wir haben keine.'],
    [MG, 'Ihr seid nicht auf meiner Liste.'],
    [MG, 'Ihr steht im Weg der Reihe. Tretet zur Seite.'],
    ['p2', 'Nein.'],
    [MG, 'Verweigerung. Vermerkt.'],
    [MG, 'Dann außer der Reihe.'],
  ],
  {
    choices: [{ text: '„Wir kennen dich.“', requiresFlag: 'ngplus_unlocked', next: 'dlg_boss_malgrath_pre_ng' }],
  },
);

const malgrathPreNg = dialog('dlg_boss_malgrath_pre_ng', [
  [MG, 'Neuntausendvierhundertdreizehn.'],
  [MG, 'Ihr steht doch auf der Liste.'],
  [MG, 'Ich habe nachgezählt. Zweimal. Es stimmt.'],
  [MG, 'Antreten.'],
]);

// ── D2 – dlg_dec_glut ───────────────────────────────────────────────────────
const decGlut = dialog(
  'dlg_dec_glut',
  [
    [MG, 'Rekruten.'],
    [MG, 'Fünfhundertneunundachtzig stehen noch an.'],
    [MG, 'Das Feuer darf nicht ausgehen. Sonst stehen sie für immer.'],
    [MG, 'Wer führt die Zählung zu Ende?'],
  ],
  {
    choices: [
      {
        text: '„Niemand. Wegtreten, Marschall.“',
        setFlags: ['decision_glut_loeschen', 'key_geleit'],
        next: 'dlg_dec_glut_loeschen',
        consequence: 'Niemand wird mehr verbrannt. Niemand wird mehr erlöst.',
        reward: {
          cosmetics: ['cos_title_abgeloest'],
          items: [{ rarity: 'uncommon', kind: 'artifact', artifact: 'art_aschenurne' }],
          lore: ['lore_epilog_glut'],
        },
      },
      {
        text: '„Wir hüten das Feuer.“',
        setFlags: ['decision_glut_hueten'],
        next: 'dlg_dec_glut_hueten',
        consequence: 'Das Feuer brennt weiter. Ab jetzt nährt ihr es.',
        reward: {
          items: [{ rarity: 'rare', kind: 'artifact', artifact: 'art_gluthauch' }],
          talentPoints: 1,
        },
      },
    ],
  },
);

const decGlutLoeschen = dialog('dlg_dec_glut_loeschen', [
  [MG, 'Wegtreten.'],
  [MG, 'Das ist ein Befehl. Ich erkenne ihn.'],
  [MG, 'Zu Befehl.', 'solemn'],
]);

const decGlutHueten = dialog('dlg_dec_glut_hueten', [
  [MG, 'Gut.'],
  [MG, `Die Liste liegt im Wachhaus. 9${NB}413 ist der Nächste.`],
  [MG, 'Einer pro Tag. Nicht schneller. Sonst reicht das Holz nicht.'],
  [MG, 'Weitermachen.'],
]);

DB.dialogs.addAll([
  sb1,
  sb2,
  sb3,
  sb3a,
  sb3b,
  sb4,
  sb5,
  sb6,
  sb6a,
  sb6b,
  mbAschepriester,
  malgrathPre,
  malgrathPreNg,
  decGlut,
  decGlutLoeschen,
  decGlutHueten,
]);
