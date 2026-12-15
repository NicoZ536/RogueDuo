/**
 * Chapter VI – hub dialogs owned by the 'abgrund' package (docs/STORY_BIBLE.md §4.1 arcs, §8, §16.1):
 * briefing, Ilm's confession (D11) and his post-confession loops, the six chapter reactions dlg_<npc>_nach_ab,
 * Orrin's chain link (sq_orrin_glied start / hand-over), Brannok's closing ring and Selma's public reading.
 *
 * Ordering/conditions live in ../npcs.ts. dlg_<npc>_nach_ab may be heard before OR after Ilm's confession, so those
 * texts do not depend on decision_ilm_*; Reva's D11 reaction is part of the confession branches instead.
 */
import { DB } from '../../../registry';
import type { DialogDef } from '../../../types';
import { dlg, l } from './helpers';

const ILM = 'npc_ilm';
const REVA = 'npc_reva';
const SELMA = 'npc_selma';
const ORRIN = 'npc_orrin';
const BRANNOK = 'npc_brannok';
const N = 'narrator';

const list: DialogDef[] = [
  // ── Briefing ──────────────────────────────────────────────────────────────
  dlg('dlg_ilm_auftrag_ab', [
    l(ILM, 'Hinter dem Tor beginnt jetzt der Abgrund. Der Boden zwischen Auren und dem, was darunter liegt. Er ist eingebrochen.'),
    l(ILM, 'Unten singt jemand. Seit sehr langer Zeit. Ihr hört es, bevor ihr sie seht.'),
    l('p1', 'Wer ist sie?'),
    l(ILM, 'Sie hat alles gehört, was je gesagt wurde. Auch das, was ich nicht gesagt habe.'),
    l(ILM, 'Hört ihr zu. Ganz.'),
    l(ILM, 'Und wenn ihr zurückkommt, fragt mich. Ich werde antworten. Diesmal.'),
    l(ILM, 'Zwei Funken aus dem Torfeuer, wie immer. Nehmt sie. Noch brennt es.'),
  ]),

  // ── D11 – the confession ──────────────────────────────────────────────────
  dlg(
    'dlg_ilm_gestaendnis',
    [
      l(ILM, 'Ihr habt sie gehört. Dann sage ich es jetzt selbst. Ohne Pause, sonst höre ich auf.'),
      l(ILM, 'Es gab keine einunddreißig Torwächter. Es gab einen. Mich.'),
      l(ILM, 'Ich war vierundzwanzig und brachte einer Prinzessin das Lesen bei. Dann stand ich an der siebten Kette.'),
      l(ILM, 'Sie sagte: Lass mich gehen. Ich habe nicht nachgedacht. Ich habe losgelassen.'),
      l(ILM, 'Alles danach folgt daraus: die Hohlen, der Nachmittag, der nicht endet, die sechs, die weiterhielten.'),
      l(ILM, 'Ich bin bis an den Saum gelaufen. Ich habe die Legende geschrieben und mich hineingesetzt: Ilmar, der Standhafte.'),
      l(ILM, 'Das Gesicht auf dem Wandbild habe ich selbst herausgekratzt. Ich konnte es nicht ansehen.'),
      l('p1', 'Und das Torfeuer?'),
      l(ILM, 'Das Ende meiner Kette, hier im Tor. Ich halte es, ohne zu tragen. Deshalb altere ich nicht.'),
      l(ILM, 'Vor zweiundsechzig Jahren wurden sie müde. Zuerst der Wald. Ich wusste, wer als Nächstes nachgibt.'),
      l(ILM, 'Also habe ich die Bindung erdacht. Zwei Seelen, die einander halten. Eine Zügelung im Kleinen.'),
      l(ILM, 'Vierzehn Paare. Jedem habe ich gesagt, es sei das erste. Nur Hedda und Corvin waren es wirklich.'),
      l(ILM, 'Ihr solltet die Lasten nehmen, eine nach der anderen. Zuletzt ihre. Damit sie gehen darf.'),
      l(ILM, 'Ich habe ihren Namen siebenhundert Jahre lang nicht ausgesprochen. Liora.', 'sad'),
      l('npc_chor', 'Einmal hast du losgelassen. Tu es noch einmal.'),
      l(ILM, 'Ihr habt das auch gehört. Gut. Dann muss ich es nicht wiederholen.'),
      l(ILM, 'Ich bitte um nichts. Nicht um Vergebung, nicht um Hilfe. Auf beides habe ich kein Recht.'),
      l('p2', 'Was sollen wir mit dir tun?'),
      l(ILM, 'Das entscheidet ihr. Ihr beide, nicht einer von euch. Ich nehme an, was ihr sagt.'),
    ],
    {
      choices: [
        {
          text: 'Du kommst mit bis ans Ende.',
          setFlags: ['decision_ilm_vergeben', 'story_ilm_gestanden'],
          reward: { coopPoints: 1 },
          next: 'dlg_ilm_gestaendnis_vergeben',
          consequence: 'Er wird nicht am Tor warten, wenn ihr die letzte Kette erreicht.',
        },
        {
          text: 'Du bleibst am Tor. Für immer.',
          setFlags: ['decision_ilm_verstossen', 'story_ilm_gestanden'],
          next: 'dlg_ilm_gestaendnis_verstossen',
          consequence: 'Er bleibt, wo er siebenhundert Jahre stand. Am Ende ruft ihn niemand.',
        },
      ],
    },
  ),
  dlg('dlg_ilm_gestaendnis_vergeben', [
    l(ILM, 'Ich habe einmal versprochen, bis zum Ende zu halten. Ich verspreche es nicht noch einmal. Ich komme einfach mit.'),
    l(REVA, 'Dann stell ich mich neben ihn. Damit er es diesmal nicht allein hält.'),
    l(ILM, 'Reva –'),
    l(REVA, 'Zweimal sag ich’s nicht. Geht schlafen, Paar. Ihr seht aus, als müsste man euch tragen.'),
  ]),
  dlg('dlg_ilm_gestaendnis_verstossen', [
    l(ILM, 'Am Tor. Ja. Das ist der Ort, den ich kenne.'),
    l(REVA, 'Dann übernehm ich die Wache. Ab jetzt halte ich das Tor. Er steht daneben.'),
    l(ILM, 'Du musst nicht –'),
    l(REVA, 'Doch. Einer hier muss wach bleiben, der nichts mehr verschweigt.'),
  ]),
  dlg('dlg_ilm_default_vergeben', [
    l(ILM, 'Noch steht das Tor, noch brennt das Feuer. Und ich bin noch hier – bis ihr geht. Dann mit euch.'),
    l(ILM, 'Fragt, wenn ihr etwas wissen wollt. Ich lasse nichts mehr aus.'),
    l(REVA, 'Er steht schon gerader. Fällt euch das auf? Mir schon.'),
  ]),
  dlg('dlg_ilm_default_verstossen', [
    l(ILM, 'Reva hält die Wache. Ich stehe nur hier.'),
    l(ILM, 'Das Tor ist offen, wenn ihr es braucht. Mehr habe ich euch nicht zu geben.'),
  ]),

  // ── Chapter reactions (seal_6_restored) ───────────────────────────────────
  dlg('dlg_brannok_nach_ab', [
    l(BRANNOK, 'Hm. Ihr seid zurück. Beide.'),
    l(BRANNOK, 'Sechs tragt ihr jetzt. Seh ich an euren Schultern. Die hängen anders.'),
    l(BRANNOK, 'Dreißig Jahre hab ich geschwiegen. Weil einer gesagt hat, es nähm euch den Mut.'),
    l(BRANNOK, 'Euch nimmt nichts mehr den Mut. Also schweig ich nicht mehr.'),
    l('p1', 'Was heißt das?'),
    l(BRANNOK, 'Heißt: Wer was von euch will, kommt erst an meinem Amboss vorbei. Auch der am Tor.'),
    l(BRANNOK, 'Zeigt her. – Die Schneide summt, das krieg ich raus. Das andere tragt ihr selber.'),
    l(BRANNOK, 'Stahl lügt nicht. Ich auch nicht mehr.'),
  ]),
  dlg('dlg_ysolde_nach_ab', [
    l('npc_ysolde', 'Hand her. Beide.'),
    l('npc_ysolde', 'Puls und Atem: derselbe. Und darunter, sehr leise, ein Ton. Hört ihr den auch?'),
    l('p2', 'Seit der Kanzel.'),
    l('npc_ysolde', 'Interessant. – Nein. Nicht interessant.'),
    l('npc_ysolde', 'Ihr heilt nicht. Ihr werdet nur wieder ganz. Das ist nicht dasselbe, und ich hätte es euch am ersten Tag sagen müssen.'),
    l('npc_ysolde', 'Ab heute steht auf jedem Fläschchen, was drin ist. Auch auf euren.'),
    l('npc_ysolde', 'Notiert.'),
  ]),
  dlg('dlg_orrin_nach_ab', [
    l(ORRIN, 'Kommt, kommt. Leise – die Kleinen schlafen.'),
    l(ORRIN, 'Unter uns: Ich hab heut Nacht ins Torfeuer gesehen. Es flackert anders, seit es da unten still ist.'),
    l(ORRIN, 'Das Glied. Ob ihr’s schon habt oder ob es noch bei mir liegt – es gehört nicht mir. Hat es nie.'),
    l(ORRIN, 'Sagen wir … es wird der beste Handel meines Lebens. Und ich krieg nichts dafür.'),
    l('p1', 'Warum dann?'),
    l(ORRIN, 'Weil man manches nur einmal hergeben kann. Und ich wollt’s einmal richtig machen.'),
    l(ORRIN, 'Erzählt das keinem. Mein Ruf.'),
  ]),
  dlg('dlg_selma_nach_ab', [
    l(SELMA, 'Man hat mir berichtet, dass es im Abgrund still ist. Laut Wachbuch seit gestern, zur neunten Stunde.'),
    l(SELMA, 'Ich habe ein Blatt vorbereitet. Überschrift: „Berichtigung III – Der Torwächter“. Darunter steht nichts.'),
    l(SELMA, 'Ich schreibe nicht, was ich vermute. Ich schreibe, was man mir sagt.'),
    l('p2', 'Wer soll es dir sagen?'),
    l(SELMA, 'Er. Und nicht „ungefähr“. Vollständig.'),
    l(SELMA, 'Einunddreißig Torwächter, eine Handschrift. Man hat lange genug so getan, als sei das eine Frage der Tinte.'),
  ]),
  dlg('dlg_reva_nach_ab', [
    l(REVA, 'Stellung.'),
    l(REVA, 'Nein. Lasst. Heute nicht.'),
    l(REVA, 'Drei Paare hab ich hier stehen sehen, bevor sie losgingen. Keins kam so weit wie ihr.'),
    l(REVA, 'Ihr seid müde. Das ist keine Müdigkeit, und das wisst ihr inzwischen.'),
    l(REVA, 'Geht zum Tor, hört ihn an. Was danach kommt – ich steh daneben. So oder so.'),
    l('p1', 'Zusammen.'),
    l(REVA, 'Ja. Und morgen nochmal. Wenn ihr wollt.'),
  ]),
  dlg('dlg_fenn_nach_ab', [
    l('npc_fenn', 'Ihr seid – also. Ihr seid da. Gut, sehr gut.'),
    l('npc_fenn', 'Ich wollte fragen – nein. Anders. Ich will um etwas bitten.'),
    l('npc_fenn', 'Das Ende, wenn es eins gibt. Darf ich es schreiben? Egal welches.'),
    l('p2', 'Auch wenn es schlecht ausgeht?'),
    l('npc_fenn', 'Gerade dann. Ein Lied, das nur gute Enden kennt, lügt. Das hab ich von euch gelernt.'),
    l('npc_fenn', '„Und sie stiegen hinab, und dort wurde es still.“ – Das schreib ich. Das stimmt.'),
  ]),

  // ── Orrin's link (sq_orrin_glied) ─────────────────────────────────────────
  dlg('dlg_orrin_kettenglied', [
    l(ORRIN, 'Ihr wart an den Ketten. Seh ich an euren Händen. Rost, der nicht von hier ist.'),
    l(ORRIN, 'Unter uns. Und nur unter uns. Kommt näher an den Tisch.'),
    l(N, 'Er schlägt ein Tuch zurück. Darunter liegt ein Kettenglied, groß wie ein Brotlaib, schwarz, an einer Seite aufgerissen.'),
    l(ORRIN, 'Hab’s vor vierzig Jahren am Saum aus dem Geröll gezogen. Dachte, sagen wir … zehn gute Winter.'),
    l(ORRIN, 'Dann hab ich’s neben das Torfeuer gehalten. Beide glommen im selben Takt. Seitdem verkauf ich’s nicht.'),
    l('p1', 'Es fehlt an der siebten Kette.'),
    l(ORRIN, 'Ich weiß. Seit dem ersten Abend. Manches hebt man auf, weil man’s nicht wegwerfen kann.'),
    l(ORRIN, 'Wenn es wandert, muss es leise sein. Das Tor hört, wenn sich sein Glied bewegt.'),
    l(ORRIN, 'Bringt mir Rissgewebe aus dem Abgrund. Zwei Gänge, mindestens. Darin schlag ich’s ein.'),
    l(ORRIN, 'Und dann geb ich’s her. Sagt nichts. Sonst überleg ich’s mir.'),
  ]),
  dlg('dlg_orrin_glied_uebergabe', [
    l(ORRIN, 'Habt ihr’s? Gebt her.'),
    l(N, 'Er schlägt das Glied in das Rissgewebe ein, Lage um Lage, bis das Glimmen nicht mehr durchdringt.'),
    l(ORRIN, 'So. Jetzt hört es keiner.'),
    l(ORRIN, 'Ich hab in meinem Leben alles verkauft, was nicht festgenagelt war. Und manches, was festgenagelt war.'),
    l(ORRIN, 'Das hier verschenk ich. Das erste Mal. Merkt euch das Gesicht, das ich dabei mach.'),
    l('p2', 'Danke, Orrin.'),
    l(ORRIN, 'Nicht danken, tragen. Zu Brannok damit. Ein Glied allein weiß nicht, wofür es da ist.'),
  ]),

  // ── Quest turn-in dialogs (completeDialog) ────────────────────────────────
  dlg('dlg_fenn_erstes_paar', [
    l('npc_fenn', 'Ich hab das Fach aufgemacht. Ganz hinten, das älteste. Zwei Messer, ein Kamm, ein Stück Seil.'),
    l('npc_fenn', 'Ich hab „Hedda und Corvin“ draufgeschrieben. Mit Tinte, nicht mit Kreide.'),
    l('npc_fenn', 'Corvin – schreibt man das mit C? Ich wollte es richtig machen.'),
    l('p1', 'Mit C.'),
    l('npc_fenn', 'Gut. Dann stimmt wenigstens das.'),
  ]),
  dlg('dlg_selma_geleitlied', [
    l(SELMA, 'Drei Strophen, drei Fundorte, eine Melodie. Man hat sie nebeneinandergelegt. Sie passen.'),
    l(SELMA, 'Laut keiner Quelle wurde es je ganz aufgeschrieben. Die Altwesen hatten es nicht nötig.'),
    l(SELMA, 'Man legt es zu den Berichtigungen, nicht zu den Liedern. Es ist keine Dichtung. Es ist eine Anleitung.'),
  ]),
  dlg('dlg_reva_spiegel', [
    l(REVA, 'Zweiundzwanzig Minuten. Nicht schlecht.'),
    l(REVA, 'Ihr habt euch kein einziges Mal umgedreht, um zu sehen, ob der andere noch da ist. Gut.'),
    l(REVA, 'Halten heißt nicht festkrallen. Wer das nicht lernt, endet im Spiegel. Nochmal.'),
  ]),

  // ── Brannok's closing ring ────────────────────────────────────────────────
  dlg(
    'dlg_brannok_glied',
    [
      l(BRANNOK, 'Hm. Legt’s hin.'),
      l(N, 'Brannok wickelt das Glied aus, dreht es ins Licht der Esse und hält still.'),
      l(BRANNOK, 'Das Zeichen, innen im Guss. Das ist meins – das auf meinem Amboss.'),
      l(BRANNOK, 'Nein. Älter: Meister Brann. Mein Vater hat gesagt, wir stammen von einem, der Formen gebaut hat.'),
      l(BRANNOK, 'Hm. Dann hat meine Familie die Ketten gegossen. Und ich mach jetzt den Ring zu.'),
      l('p1', 'Was wird daraus?'),
      l(BRANNOK, 'Ein Schlussring. Kein Glied mehr, das zieht – einer, der einen Kreis schließt. Andersrum.'),
      l(N, 'Die Esse brennt die Nacht durch. Am Morgen liegt auf dem Amboss ein schmaler Ring aus schwarzem Stahl. Er ist warm.'),
      l(BRANNOK, 'Stahl lügt nicht. Der hier hält, was ihr ihm sagt. Sagt ihm das Richtige.'),
    ],
    { setFlags: ['story_glied_geschmiedet'] },
  ),

  // ── Selma's public reading (Weichen krone, herold) ────────────────────────
  dlg(
    'dlg_selma_verlesung',
    [
      l(N, 'Der Torhof. Zweihundert Menschen, dicht an dicht. Selma steht auf der Treppe der Bibliothek, ein Blatt in beiden Händen. Ilm steht am Tor und sieht nicht weg.'),
      l(SELMA, 'Man bittet um Ruhe. Laut Ordnung der Saumwacht darf jeder verlangen, dass die Chronik verlesen wird. Man verlangt es hiermit selbst.'),
      l(SELMA, 'Berichtigung III – Der Torwächter. Niedergeschrieben nach seinen eigenen Worten. Vollständig.'),
      l(SELMA, 'Es gab keinen Ilmar. Es gab keine Heiligen. Es gab sieben, die an Ketten zogen, auf Befehl der Krone, um ein totes Kind zurückzuholen.'),
      l(SELMA, 'Der siebte ließ los. Er steht dort am Tor. Er ist siebenhundertsiebenundzwanzig Jahre alt.'),
    ],
    {
      choices: [
        { text: 'Die Zuflucht hört zu.', requiresFlag: 'decision_krone_wahrheit', next: 'dlg_selma_verlesung_wahrheit' },
        { text: 'Die Zuflucht hört es zum ersten Mal.', requiresFlag: 'decision_krone_legende', next: 'dlg_selma_verlesung_legende' },
      ],
    },
  ),
  dlg(
    'dlg_selma_verlesung_wahrheit',
    [
      l(SELMA, 'Berichtigung I liegt seit eurer Rückkehr aus Tiefenhall in der Bibliothek aus. Man hat sie gelesen. Man hat genickt.'),
      l(N, 'Es bleibt still. Jemand hustet. Ein Kind fragt, ob das Tor jetzt zugeht. Die Mutter sagt: Nein.'),
      l(SELMA, 'Man ist vorbereitet. Leichter wird es dadurch nicht. Es heißt nur, dass niemand fällt.'),
    ],
    {
      choices: [
        { text: 'Emmerich tritt vor.', requiresFlag: 'decision_herold_dienst', next: 'dlg_selma_verlesung_herold' },
        { text: 'Selma faltet das Blatt.', requiresFlag: 'decision_herold_entlassen', next: 'dlg_selma_verlesung_ende' },
      ],
    },
  ),
  dlg(
    'dlg_selma_verlesung_legende',
    [
      l(N, 'Ein Raunen, dann Rufe. Ein Becher fliegt gegen das Tor und zerspringt neben Ilm. Ilm rührt sich nicht.'),
      l(SELMA, 'Ruhe. – Ruhe! Man liest nicht gegen Geschrei an.'),
      l(SELMA, 'Auch diese beiden wussten es, seit Tiefenhall. Sie haben geschwiegen, weil man sie darum gebeten hat. Wie ich.'),
      l('p1', 'Wir hatten es versprochen.'),
      l(SELMA, 'Das ist vermerkt. Es steht jetzt daneben. Mehr kann eine Chronik nicht tun.'),
    ],
    {
      choices: [
        { text: 'Emmerich tritt vor.', requiresFlag: 'decision_herold_dienst', next: 'dlg_selma_verlesung_herold' },
        { text: 'Selma faltet das Blatt.', requiresFlag: 'decision_herold_entlassen', next: 'dlg_selma_verlesung_ende' },
      ],
    },
  ),
  dlg(
    'dlg_selma_verlesung_herold',
    [
      l('npc_emmerich', 'Höret! Im Namen von – niemandem.'),
      l('npc_emmerich', 'Höret: Wahr ist, was verlesen wurde. Gegeben im Torhof, im siebenhundertdritten Jahr. Gezeichnet: keiner.'),
    ],
    { choices: [{ text: 'Selma faltet das Blatt.', next: 'dlg_selma_verlesung_ende' }] },
  ),
  dlg('dlg_selma_verlesung_ende', [
    l(SELMA, 'Damit ist die Chronik berichtigt. Nicht geheilt. Berichtigt.'),
    l(SELMA, 'Und nun zu euch zwei. Es gibt einen Weg, der in keiner Abschrift steht. Man hat angefangen, ihn aufzuschreiben.'),
    l(SELMA, 'Ein Land, das zustimmt. Eine Zeugin, die gehen will.'),
    l(SELMA, 'Worte, die öffnen statt binden. Und ein Ring, der schließt.'),
    l(SELMA, 'Versucht hat es laut keiner Quelle je jemand. Man möchte es trotzdem notieren dürfen.'),
  ]),
];

DB.dialogs.addAll(list);
