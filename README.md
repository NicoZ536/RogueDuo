# ROGUE DUO – ECLIPSE

Ein Koop-Action-Roguelite für zwei Spieler im Browser, Dark Fantasy im Kupferstich-Stil. Sechs Klassen, sieben Gebiete,
eine durchgehende Kampagne, dazu Beute, Talentbäume und eine Zuflucht zum Ausbauen. Allein oder zu zweit, jeder auf seinem
eigenen Gerät. Ausgelegt ist es auf das iPhone 15 Pro im Querformat.

**Spielen: <https://nicoz536.github.io/RogueDuo/>** – ohne Konto, ohne App Store.

Das Spiel ist in Entwicklung. Musik, Stimmen und Klänge fehlen noch, und die Grafik ist nicht in allen Gebieten fertig
(siehe [Bekannte Grenzen](#bekannte-grenzen)).

## Als App installieren

**Erst installieren, dann spielen.** Auf dem iPhone hat die App auf dem Home-Bildschirm einen eigenen Speicher: Was du vorher
in Safari gespielt hast, ist dort nicht zu sehen. Mitnehmen kannst du es über *Hauptmenü → Spielstand*: in Safari „Exportieren“,
in der App „Importieren“.

**iPhone und iPad**

1. Die Adresse oben in **Safari** öffnen.
2. Auf **Teilen** tippen (Quadrat mit Pfeil nach oben).
3. **„Zum Home-Bildschirm“** wählen und hinzufügen.
4. Rogue Duo über das neue Symbol starten und das Gerät quer halten. Ist die Drehsperre an, vorher ausschalten.

**Android**

1. Die Adresse oben in **Chrome** öffnen.
2. Im Hauptmenü auf **„App installieren“** tippen. Fehlt der Knopf, im Chrome-Menü (⋮) „App installieren“ oder „Zum
   Startbildschirm hinzufügen“ wählen.
3. Über das neue Symbol starten.

Beim ersten Start mit Internet lädt sich das Spiel vollständig auf das Gerät. Erscheint die Meldung „Das Spiel startet
jetzt auch ohne Internet.“, läuft es auch offline. Neue Versionen lädt es von selbst, aber nur im Titelbild und im
Hauptmenü, nie während einer Sitzung oder in einer Lobby.

## Zu zweit spielen

Beide brauchen dieselbe Version. Am einfachsten öffnen beide kurz das Hauptmenü, solange Internet da ist. Am besten
funktioniert es im selben WLAN (kein Gastnetz).

1. **Gerät A:** *Lobby erstellen*. Es erscheinen ein QR-Code und ein Code aus sechs Zeichen, 15 Minuten gültig.
2. **Gerät B:** *Lobby beitreten* und den QR-Code scannen. Ohne Kamera den Code eintippen; dann muss A mit „Annehmen“
   bestätigen.
3. Beide wählen eine Klasse und tippen auf *Bereit*. A startet mit *Zur Letzten Zuflucht aufbrechen*.

Installierte App auf dem iPhone: den Code **in der App** scannen, nicht mit der Kamera-App. Die öffnet den Link in Safari, und
dort liegt ein anderer Spielstand.

**Ohne Internet:** A wählt in der Lobby *Offline-Modus*, B beim Beitreten ebenso. B scannt den Code von A, danach scannt A den
Antwort-Code von B. Beide Geräte müssen im selben WLAN sein, oder eines nutzt den Hotspot des anderen.

**Wenn die Verbindung abreißt:** Das Spiel hält an und verbindet sich bis zu 60 Sekunden lang von selbst neu. Danach spielt A
allein weiter, mit *Allein fortsetzen* auch sofort. B kommt noch 15 Minuten lang zurück: über *Zurück zu deinem Partner* im
Hauptmenü, den Link oder den Code.

**Gerät A trägt das Spiel.** Schließt A die App oder beendet das System sie, ist die laufende Expedition für beide verloren.
Eine Übergabe an Gerät B gibt es nicht.

| | Wenn Gerät A ausfällt |
|---|---|
| **Bleibt, auf beiden Geräten** | bereits erhaltene Gegenstände, Gold, Materialien und Tränke, Quest-Fortschritt, Lore, Entscheidungen, besiegte Bosse, Ausbau der Zuflucht |
| **Geht verloren** | die Expedition selbst mit Segen und Weg, ihr Abschluss, die Erfahrung aus Kämpfen und die Seelenscherben (beides gibt es erst am Ende), Beute, die noch am Boden liegt, die für sie verbrauchten Elixiere und Tränke |

Danach erstellt einer von beiden eine neue Lobby. Wer das ist, ist egal: Jedes Gerät hat seinen eigenen vollständigen Spielstand.
Auch allein gilt: Eine laufende Expedition übersteht keinen Neustart der App.

Wenn sich zwei Geräte nicht verbinden: [Fehlersuche](docs/NETWORKING.md#8-fehlersuche-signalisierung-klappt-verbindung-nicht).

## Bekannte Grenzen

- **Auf echten Geräten ist nichts systematisch geprüft.** Getestet wurde automatisiert in Node und in Chromium auf einem Rechner. Offen
  sind zwei echte Smartphones miteinander, Safari auf dem iPhone, die öffentlichen Vermittlungsdienste und TURN.
  Die Liste zum Abhaken steht in [NETWORKING.md](docs/NETWORKING.md#12-checkliste-erster-test-mit-zwei-handys).
- **Keine Übergabe des Hosts und kein Speichern mitten in der Expedition** (siehe oben).
- **Der Spielstand liegt nur auf dem Gerät.** Es gibt kein Konto und keinen Abgleich. Wer die Browserdaten löscht oder die App
  entfernt, kann ihn verlieren. Deshalb ab und zu unter *Spielstand* exportieren.
- **Getrennte Netze:** Zwischen WLAN und Mobilfunk, im Gast-WLAN oder in Firmennetzen kommt ohne eigenen TURN-Server oft keine
  Verbindung zustande.
- **Vermittlung über kostenlose öffentliche Dienste** ohne Zusage, dass sie laufen. Der Ausweg ist der Offline-Modus.
- **Ton:** Es gibt noch keine Musik, Stimmen oder Klänge, nur zuschaltbare Platzhaltertöne.
- **Grafik:** Einige Gebiete zeigen noch einfache Umgebungen und Ersatzfiguren. Den Stand je Gebiet nennt die
  [Entwicklungsübersicht](docs/DEVELOPMENT_ROADMAP.md#stand-der-gebiete).
- **Balance:** mit Bots gemessen, nicht mit Menschen. Die ersten beiden Expeditionen sind für Bots mit 7 bis 11 Minuten kürzer
  als geplant.
- **Bildrate:** 120 Bilder pro Sekunde sind auf keinem iPhone gemessen. Der Stromsparmodus begrenzt sie immer.
- **Vibration** gibt es nur unter Android, Browser auf dem iPhone unterstützen sie nicht.
- Genau zwei Spieler, nur auf Deutsch.

## Entwicklung

Voraussetzung: Node.js 22, wie in der CI.

```bash
npm ci               # Abhängigkeiten installieren
npm run dev          # Entwicklungsserver, auch im LAN erreichbar
npm run typecheck    # Typprüfung des ganzen Projekts
npm run typecheck:src # Typprüfung nur der Quellen, ohne Tests
npm test             # alle Vitest-Tests
npm run build        # Typprüfung der Quellen, dann Build nach dist/
npm run preview      # den Build lokal ansehen
```

Einzelne Tests: `npx vitest run tests/unit/net`. Die Browser-Skripte unter `tests/e2e` brauchen Playwright mit Chromium. Es steht
nicht in `package.json` und muss vorhanden sein, zum Beispiel über `npm i --no-save playwright`. Danach gegen einen laufenden
Build: `node tests/e2e/app/solo-smoke.cjs http://localhost:4173/`.

Kamera und Online-Lobby verlangen HTTPS oder `localhost`. Über `http://192.168.…` funktionieren beide auf dem Handy nicht; zum
Testen auf zwei Geräten die veröffentlichte Adresse nehmen.

Am Rechner: WASD bewegen, J oder Leertaste angreifen, 1/2/3 Fähigkeiten, Umschalt ausweichen, R Ultimate, F interagieren
(halten), Q Trank, G Seelenakt, Tab Karte, I Inventar, C Charakter, O Journal, T Talente, P Pause. Gamepads gehen auch.

Einstieg in den Code: [ARCHITECTURE.md](docs/ARCHITECTURE.md), Regeln für die Mitarbeit: [CLAUDE.md](CLAUDE.md), Stand:
[DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md).

## Veröffentlichen

### Branches

| Branch | Wofür |
|---|---|
| `claude/sweet-fermi-b0556z` | Arbeitsbranch. Hier liegt das Spiel, und **jeder Push veröffentlicht**. |
| `main` | Vorgesehen für freigegebene Stände. Enthält bisher nur den ersten Commit ohne Spiel. Wann das Spiel dorthin kommt, entscheidet der Besitzer. |
| `gh-pages` | Der fertige Build, den GitHub Pages ausliefert. Wird bei jeder Veröffentlichung komplett überschrieben, also nie von Hand ändern. Eine Historie gibt es dort nicht. |

Kommt das Spiel nach `main`, veröffentlichen beide Branches auf dieselbe Adresse, und der letzte Push gewinnt. Dann den
Arbeitsbranch in [deploy.yml](.github/workflows/deploy.yml) unter `branches` streichen.

### Ablauf

Zwei Workflows starten bei einem Push, unabhängig voneinander:

- [deploy.yml](.github/workflows/deploy.yml) prüft die Typen der Quellen, baut, spielt den Rauchtest im Browser (Titel bis zum
  ersten Expeditionsraum) und schreibt erst dann nach `gh-pages`. Schlägt ein Schritt fehl, bleibt die alte Version online.
  Er lässt sich auch von Hand starten: *Actions → Deploy to GitHub Pages → Run workflow*.
- [ci.yml](.github/workflows/ci.yml) läuft auf jedem Branch und führt alle Tests aus. **Eine rote CI hält die Veröffentlichung
  nicht auf**, also nach dem Push beide ansehen.

Einmalige Einstellung im Repository: *Settings → Pages → Source: „Deploy from a branch“ → `gh-pages`, `/ (root)`*.

Wenn mehrere gleichzeitig im Arbeitsverzeichnis arbeiten, statt `git add` und `git push`:

```bash
scripts/publish-snapshot.sh "Beschreibung der Änderung"
PUBLISH_PATHS="src/app docs" scripts/publish-snapshot.sh "Nur diese Pfade"
```

Das Skript kopiert den Stand, prüft Typen, Build und Rauchtest an der Kopie und **committet und pusht** genau diese Kopie auf den
aktuellen Branch. Mit `PUBLISH_PATHS` kommen nur die genannten Pfade auf den letzten Commit, `PUBLISH_SKIP` nimmt Teile davon
aus. Es führt die Vitest-Tests nicht aus.

Welcher Commit online ist: `curl -s https://nicoz536.github.io/RogueDuo/version.txt`. Offene Spiele suchen beim Start, bei der
Rückkehr in die App, im Hauptmenü und alle fünf Minuten nach einer neuen Version.

### Zurück auf eine ältere Version

- **Schnell:** *Actions → Deploy to GitHub Pages*, den letzten guten Lauf öffnen, *Re-run all jobs*. GitHub baut dann den Commit
  von damals neu (möglich bis 30 Tage nach dem Lauf). Der nächste Push ersetzt ihn wieder.
- **Dauerhaft:** `git revert <commit>` auf dem Arbeitsbranch und pushen.

Die Geräte holen sich die ältere Version wie jedes Update. Liegt dazwischen eine Änderung am Spielstandformat (`SAVE_VERSION` in
`src/shared/ids.ts`), kann die ältere Version neuere Spielstände nicht lesen. Sie lässt sie unverändert, speichert aber nichts,
bis wieder eine neuere Version läuft. In dem Fall lieber vorwärts reparieren.

### Vermittlungsdienst und TURN

Beides steht in [public/config/network.json](public/config/network.json) und gilt nach der nächsten Veröffentlichung:

- `mqttBrokers`: Dienste, über die sich die Geräte finden (nur `wss://`). Spieldaten laufen nicht darüber.
- `iceServers`: STUN- und TURN-Server. Ein TURN-Server leitet die Daten weiter, wenn kein direkter Weg existiert.

Eine eigene Liste ersetzt die eingebaute vollständig.

> **Achtung:** Diese Datei ist öffentlich. TURN-Zugangsdaten darin kann jeder lesen und auf deine Kosten benutzen, auch später
> noch über die Git-Historie. Besser trägt jeder seine Zugangsdaten im Spiel unter *Einstellungen → Netzwerk* ein. Dort bleiben
> sie auf dem Gerät.

Anleitung für einen eigenen TURN-Server: [NETWORKING.md](docs/NETWORKING.md#7-turn--wann-und-wie).
