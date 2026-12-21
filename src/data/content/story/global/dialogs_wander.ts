/**
 * Wandering characters (global package) and the dialogs used inside the global cutscenes.
 *
 * Owned ids per docs/STORY_BIBLE.md §16.2: dlg_quendel_erstkontakt / _default / _nach_e1 / _nach_e2 / _ng,
 * dlg_emmerich_default, dlg_laternenkind_default, dlg_liora_default, dlg_maren_default, dlg_epilog.
 * Additional global ids (branch continuations, all prefixed so they cannot collide with region packages):
 * dlg_emmerich_default_leise, dlg_epilog_<ending>, dlg_schluss_<ending>_<topic>[_a|_b].
 *
 * Branch dialogs („Weichen“, §0.4) whose only purpose is to pick a continuation carry no lines: if no choice is
 * visible the dialog simply ends; one visible choice acts as a „continue“ button with mood text.
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import { branch, dialog, leave } from './helpers';

const list: DialogDef[] = [];
const add = (d: DialogDef): void => {
  list.push(d);
};

// ─────────────────────────────────────────────────────────────────────────────
// Meister Quendel, Krämer der Krone
// ─────────────────────────────────────────────────────────────────────────────

add(
  dialog(
    'dlg_quendel_erstkontakt',
    [
      ['quendel', 'Ah. Kundschaft. Tretet näher, werte Kundschaft – die Ware beißt nicht, und ich auch nicht.'],
      ['quendel', 'Meister Quendel, Krämer der Krone. Hoflieferant, wenn man so will. Die Krone hat lange nichts bestellt.'],
      ['p1', 'Du bist einer von ihnen. Ein Hohler.'],
      ['quendel', 'Auf Treu und Waage: ja. Aber ich habe ein Buch, und das Buch ist nicht ausgeglichen.'],
      ['quendel', 'Wer Schulden hat, darf nicht gehen. Also stehe ich und handle.'],
      ['quendel', 'Wie ich herkomme, weiß ich nicht. Ich bin einfach da, wo gehandelt wird.'],
      ['quendel', 'Ihr zahlt in Scherben, ich in Ware. Macht zusammen … ein gutes Geschäft. Für einen von uns.'],
    ],
    { choices: [leave('„Zeig, was du hast.“')] },
  ),
);

add(
  dialog(
    'dlg_quendel_default',
    [
      ['quendel', 'Auf Treu und Waage, werte Kundschaft. Was darf es sein?'],
      ['quendel', 'Ich wiege alles zweimal. Einmal für euch, einmal fürs Buch.'],
    ],
    { choices: [leave('„Zeig, was du hast.“')] },
  ),
);

add(
  dialog(
    'dlg_quendel_nach_e1',
    [
      ['quendel', 'Ihr wart bei Hofe. Man sieht es. Man geht anders, wenn man einem König in die Augen gesehen hat.'],
      ['quendel', 'Ich habe das Sonnenglas geliefert, für die große Nacht. Dreihundertzwölf Kisten, im Voraus bezahlt.'],
      ['quendel', 'Gefragt habe ich nicht, wofür. Ein Krämer fragt nach dem Preis, nicht nach dem Zweck. Auch das steht im Buch.'],
      ['quendel', 'Was darf es sein? Die Waage ist dieselbe. Nur ich bin heute ein wenig schwerer.'],
    ],
    { choices: [leave('„Zeig, was du hast.“')] },
  ),
);

add(
  dialog(
    'dlg_quendel_nach_e2',
    [
      ['quendel', 'Werte Kundschaft. Ihr tragt die Ringe noch.'],
      ['quendel', 'Gute Arbeit, nicht wahr? Eisen, schlicht, gleiches Maß.'],
      ['quendel', 'Vierzehn Paar habe ich davon verkauft. An einen Herrn I., über sechzig Jahre verteilt. Er zahlte immer bar.'],
      ['quendel', 'Ich hielt ihn für einen Sammler. Ein Krämer glaubt, was ihm am wenigsten wiegt.'],
      ['p2', 'Und jetzt?'],
      ['quendel', 'Jetzt steht es im Buch, und das Buch ist ehrlicher als ich. Was darf es sein?'],
    ],
    { choices: [leave('„Zeig, was du hast.“')] },
  ),
);

add(
  dialog(
    'dlg_quendel_ng',
    [
      ['quendel', 'Auf Treu und Waage – ah. Ihr.'],
      ['quendel', 'Mein Buch hat eine Seite, auf der ihr schon steht. Bezahlt. Ausgeglichen. In meiner Hand.'],
      ['quendel', 'Merkwürdig. Ich habe noch nie etwas ausgeglichen. Es wiegt so wenig, dass mir schwindlig wird.'],
      ['quendel', 'Kauft trotzdem etwas, werte Kundschaft. Sonst weiß ich nicht, was ich hier tue.'],
    ],
    { choices: [leave('„Zeig, was du hast.“')] },
  ),
);

// ─────────────────────────────────────────────────────────────────────────────
// Emmerich, Herold der Krone (fallback in the wild; hub crier dialog belongs to versunkenes_reich)
// ─────────────────────────────────────────────────────────────────────────────

add(
  dialog(
    'dlg_emmerich_default',
    [
      ['emmerich', 'Höret! Im Namen Oswins des Vierten, König von Elarion, Herr des Kronsees und der Sonnenstadt!'],
      ['emmerich', 'Es ergeht folgender Erlass: Die Wege sind frei zu halten für die Boten der Krone. Wer säumt, wird vermerkt.'],
      ['emmerich', 'Gegeben zu Tiefenhall, am heutigen Tage!'],
    ],
    { choices: [branch('seal_3_restored', '„In wessen Namen, Herold?“', 'dlg_emmerich_default_leise')] },
  ),
);
add(
  dialog('dlg_emmerich_default_leise', [
    ['emmerich', 'Höret.'],
    ['emmerich', '– Ich weiß nicht mehr, was. Der Stab ist schwer, wenn kein Name mehr darin steckt.', 'sad'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Fallbacks outside story beats
// ─────────────────────────────────────────────────────────────────────────────

add(
  dialog('dlg_laternenkind_default', [
    ['laternenkind', 'Du und du. Noch hier. Gut.'],
    ['laternenkind', 'Der Weg ist da vorn. Ich gehe voraus und warte.'],
    ['laternenkind', 'Fragt nicht. Nicht jetzt. Das Tor hört zu.'],
  ]),
);

add(
  dialog('dlg_liora_default', [
    ['liora', 'Du und du.'],
    ['liora', 'Ich bin müde. Das ist nicht schlimm. Müde heißt, dass etwas bald aufhören darf.'],
    ['liora', 'Geht weiter. Ich komme nach.'],
  ]),
);

add(
  dialog('dlg_maren_default', [
    ['maren', 'Hört zu. Ich hab nichts für euch. Kein Wasser, keine Antworten.'],
    ['maren', 'Geht weiter. Solange ihr noch zu zweit seid.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Epilogue: Fenn's last page (step 1 of cs_epilog), branch by ending
// ─────────────────────────────────────────────────────────────────────────────

add(
  dialog(
    'dlg_epilog',
    [
      ['fenn', 'Die letzte Seite. Ich habe lange überlegt, was daraufkommt.'],
      ['fenn', 'Selma sagt, ein Schlusssatz muss nicht schön sein. Er muss stimmen.'],
    ],
    {
      choices: [
        branch('ending_siegel', 'Die Feder setzt an.', 'dlg_epilog_siegel'),
        branch('ending_morgengrauen', 'Die Feder setzt an.', 'dlg_epilog_morgengrauen'),
        branch('ending_durchlass', 'Die Feder setzt an.', 'dlg_epilog_durchlass'),
        branch('ending_eins', 'Die Feder setzt an.', 'dlg_epilog_eins'),
      ],
    },
  ),
);
add(dialog('dlg_epilog_siegel', [['fenn', 'Sie tragen es. Noch.', 'solemn']]));
add(dialog('dlg_epilog_morgengrauen', [['fenn', 'Am ersten Morgen wusste niemand, wohin mit den Händen.', 'solemn']]));
add(dialog('dlg_epilog_durchlass', [['fenn', 'Es ist Morgen. Es fehlen viele.', 'sad']]));
add(
  dialog('dlg_epilog_eins', [
    ['fenn', 'Am Ende gingen sie hinein, und wir alle –'],
    ['chor', 'Wir schreiben nicht mehr. Wir wissen es schon.'],
  ]),
);

// ─────────────────────────────────────────────────────────────────────────────
// Branches inside the ending cutscenes (cs_ending_*)
// ─────────────────────────────────────────────────────────────────────────────

// I – Das achte Siegel
add(
  dialog('dlg_schluss_siegel_ilm', [], {
    choices: [
      branch('decision_ilm_vergeben', 'Am Tor der Zuflucht steht einer, der nichts mehr verschweigt.', 'dlg_schluss_siegel_ilm_a'),
      branch('decision_ilm_verstossen', 'Das Tor der Zuflucht ist leer.', 'dlg_schluss_siegel_ilm_b'),
    ],
  }),
);
add(
  dialog('dlg_schluss_siegel_ilm_a', [
    ['ilm', 'Hört zu. Alle. Ich sage es nur einmal, und dann bleibe ich hier und halte, was ich halten kann.'],
    ['narrator', 'Er sagte der Zuflucht alles. Dann blieb er am Tor wie immer – nur nicht mehr allein mit dem, was er wusste.'],
  ]),
);
add(
  dialog('dlg_schluss_siegel_ilm_b', [
    ['narrator', 'Ilm ging in die Finsternis hinaus, so weit, bis er den Sonnenhof sehen konnte. Dort setzte er sich.'],
    ['narrator', 'Er sieht seitdem hin. Niemand hat es ihm befohlen.'],
  ]),
);
add(
  dialog('dlg_schluss_siegel_eis', [], {
    choices: [branch('decision_eis_bewahren', 'Weit im Norden brennt ein kleines Feuer vor dem Eis.', 'dlg_schluss_siegel_eis_a')],
  }),
);
add(
  dialog('dlg_schluss_siegel_eis_a', [
    ['narrator', 'In der Stillen Halle sitzt Maren vor Joss’ Eis und hält zwei Ringe in der Hand.'],
    ['maren', 'Hört zu. Ich bleib. Einer muss ja wissen, wie lang es dauert.'],
    ['narrator', 'Zwei Paare, die warten. Eines im Süden, eines im Norden.'],
  ]),
);

// II a – Morgengrauen
add(
  dialog('dlg_schluss_morgengrauen_ilm', [], {
    choices: [
      branch('decision_ilm_vergeben', 'Neben Liora geht einer, der siebenhundert Jahre gewartet hat.', 'dlg_schluss_morgengrauen_ilm_a'),
      branch('decision_ilm_verstossen', 'Am Tor der Zuflucht bleibt einer zurück.', 'dlg_schluss_morgengrauen_ilm_b'),
    ],
  }),
);
add(
  dialog('dlg_schluss_morgengrauen_ilm_a', [
    ['ilm', 'Diesmal halte ich bis zum Ende.'],
    ['liora', 'Diesmal musst du nicht.'],
    ['narrator', 'Er nahm ihre Hand. Sie gingen zusammen, und keiner von beiden sah sich um.'],
  ]),
);
add(
  dialog('dlg_schluss_morgengrauen_ilm_b', [
    ['narrator', 'Ilm blieb. In einem einzigen Atemzug alterte er um alles, was ihm zustand.'],
    ['ilm', 'So fühlt sich das an.'],
    ['narrator', 'Dann lebte er weiter. Ein alter Mann an einem offenen Tor, der morgens die Augen zusammenkneift.'],
  ]),
);
add(
  dialog('dlg_schluss_morgengrauen_herold', [], {
    choices: [branch('decision_herold_dienst', 'Im Torhof hebt jemand einen Stab.', 'dlg_schluss_morgengrauen_herold_a')],
  }),
);
add(
  dialog('dlg_schluss_morgengrauen_herold_a', [
    ['emmerich', 'Höret! Im Namen von niemandem und für alle: Es ist Morgen!'],
    ['emmerich', 'Gegeben zu Hohenwacht. – Am heutigen Tage. Endlich am heutigen Tage.', 'triumphant'],
  ]),
);
add(
  dialog('dlg_schluss_morgengrauen_wald', [], {
    choices: [branch('decision_wald_welken', 'Im Torhof steht ein junger Baum im Licht.', 'dlg_schluss_morgengrauen_wald_a')],
  }),
);
add(
  dialog('dlg_schluss_morgengrauen_wald_a', [
    ['narrator', 'Der Schössling warf zum ersten Mal einen Schatten. Er bewegte sich, ganz langsam, mit der Sonne.'],
    ['schoessling', 'Licht. – Das alte Holz hat davon erzählt.'],
  ]),
);

// II b – Der Preis
// D11: forgiven, Ilm held the chain end beside Liora and goes with the flood; cast out, he survives as an old man.
add(
  dialog('dlg_schluss_durchlass_ilm', [], {
    choices: [
      branch('decision_ilm_vergeben', 'Am Tor der Zuflucht steht niemand.', 'dlg_schluss_durchlass_ilm_a'),
      branch('decision_ilm_verstossen', 'Am Tor der Zuflucht kniet einer.', 'dlg_schluss_durchlass_ilm_b'),
    ],
  }),
);
add(
  dialog('dlg_schluss_durchlass_ilm_a', [
    ['narrator', 'Ilm hielt das Kettenende im Sonnenhof noch, als es nichts mehr hielt. Dann zerfiel er, die Hand an ihrer.'],
    ['ilm', 'Hoheit. – Ich komme mit.', 'whisper'],
    ['narrator', 'In der Zuflucht ging das Torfeuer aus.'],
  ]),
);
add(
  dialog('dlg_schluss_durchlass_ilm_b', [
    ['narrator', 'Am Tor der Zuflucht fiel ein Mann auf die Knie. Als er aufstand, war er alt.'],
    ['ilm', 'Endlich.'],
    ['narrator', 'Er lebte. Das Torfeuer ging aus, und er zündete es nicht wieder an.'],
  ]),
);
add(
  dialog(
    'dlg_schluss_durchlass_fieber',
    [['narrator', 'In der Zuflucht starb in derselben Stunde jeder, der das Saumfieber trug.']],
    {
      choices: [
        branch('decision_tauherz_ysolde', 'Fast jeder.', 'dlg_schluss_durchlass_fieber_a'),
        branch('decision_tauherz_behalten', 'Auch sie.', 'dlg_schluss_durchlass_fieber_b'),
      ],
    },
  ),
);
add(
  dialog('dlg_schluss_durchlass_fieber_a', [
    ['ysolde', 'Puls. Atem. Kein Husten.'],
    ['ysolde', 'Ich lebe. Notiert. – Ich weiß nicht, wem ich das sagen soll.'],
  ]),
);
add(
  dialog('dlg_schluss_durchlass_fieber_b', [
    ['narrator', 'Ysolde starb über ihrem Buch. Der letzte Eintrag ist ein Befund.'],
    ['narrator', 'Er ist vollständig, sauber geschrieben, und er stimmt.'],
  ]),
);
add(
  dialog('dlg_schluss_durchlass_maren', [], {
    choices: [branch('decision_eis_bewahren', 'Im Norden zerspringt ein Eis, das nie tauen sollte.', 'dlg_schluss_durchlass_maren_a')],
  }),
);
add(
  dialog('dlg_schluss_durchlass_maren_a', [
    ['narrator', 'Maren hatte nie losgelassen. Als Joss ging, ging sie mit.'],
    ['narrator', 'Zwei Ringe fielen nebeneinander in den Schnee und blieben liegen.'],
  ]),
);

DB.dialogs.addAll(list);
