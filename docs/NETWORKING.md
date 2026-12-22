# Netzwerk

Zwei Geräte, ein Host, kein eigener Server. Dieses Dokument beschreibt, wie sich zwei Smartphones finden und
verbinden, welche fremden Dienste dabei berührt werden, wie der Spielzustand übertragen wird und — am Ende —
**was davon wo tatsächlich getestet wurde und was noch einen Test mit zwei echten Handys braucht**.

Code: `src/net/**` · Vertrag: `src/net/api.ts` · Testseite: `net-harness.html` (nur Entwicklung).

## 1. Überblick

```
        Gerät A (Host, Spieler 1)                               Gerät B (Client, Spieler 2)
 ┌───────────────────────────────────┐                    ┌───────────────────────────────────┐
 │ GameSim (autoritativ, 60 Hz)      │                    │ Renderer                          │
 │   │ Snapshot (20 Hz)              │                    │   ▲ FrameView                     │
 │   ▼                               │   Kanal "u"        │   │                               │
 │ SnapshotEncoder ──────────────────┼──(unzuverlässig)──►│ SnapshotDecoder → Interpolator    │
 │ InputDecoder ◄────────────────────┼────────────────────┤ InputEncoder ◄ Eingabe            │
 │                                   │                    │ MovePredictor (eigene Figur)      │
 │ NetSession ◄──── Kanal "r" (zuverlässig, JSON: Lobby, Kommandos, Events, Layouts) ────►    │
 │   │                               │                    │   │                               │
 │ PeerLink (RTCPeerConnection) ◄════╪═══ WebRTC / DTLS ══╪═► PeerLink                        │
 │   │ nur für den Verbindungsaufbau │                    │   │                               │
 │ Signalisierung ◄──────────────────┼── MQTT / QR / lokal┼─► Signalisierung                  │
 └───────────────────────────────────┘                    └───────────────────────────────────┘
```

| Baustein | Datei | Aufgabe |
|---|---|---|
| `createNetFactory` | `factory.ts` | Lobby erstellen, beitreten, Offline-Handshake starten, Tickets parsen |
| `HostSession` / `ClientSession` | `sessionCore.ts`, `session.ts`, `sessionHost.ts`, `sessionClient.ts` | Lobby-Zustand, Handshake, Heartbeats, Reconnect, Verbindungstest |
| `PeerLink` | `peerLink.ts` | `RTCPeerConnection` mit zwei ausgehandelten Datenkanälen, ICE, Statistik |
| `ReliableLayer` | `reliable.ts` | Sequenznummern, Bestätigungen, Fragmentierung, Wiederholung nach Reconnect |
| `MqttSignaling` / `LocalSignaling` | `signaling/` | Rendezvous über Lobby-Code |
| `sdpPack` / `manualDriver` | `signaling/sdpPack.ts`, `manualDriver.ts` | Offline-Handshake per QR |
| Replikation | `replication/` | Snapshot-Codec, Eingabe-Codec, Layout-Codec, Interpolator, Prediction |
| QR | `qr.ts` | `qrSvg()` und `QrScanner` |

Die beiden Datenkanäle sind **negotiated** (feste ids, kein In-Band-Handshake):

| id | Label | Eigenschaften | Inhalt |
|---|---|---|---|
| 0 | `r` | geordnet, zuverlässig, Text | JSON-`NetMessage` in Rahmen der Zuverlässigkeitsschicht |
| 1 | `u` | ungeordnet, `maxRetransmits: 0`, binär | Snapshots, Eingaben, Heartbeats (erstes Byte = `BinTag`) |

## 2. Signalisierung — drei Wege

WebRTC braucht vor der Direktverbindung einen Kanal, über den beide Seiten ihre Verbindungsdaten (SDP, ICE-Kandidaten)
austauschen. GitHub Pages liefert nur statische Dateien, deshalb gibt es keinen eigenen Signalisierungsserver.

| Modus | Wann | Braucht |
|---|---|---|
| **`mqtt`** (Standard, `auto`) | Normalfall: beide Geräte haben Internet | Erreichbarkeit mindestens eines öffentlichen MQTT-Brokers über WSS |
| **`manual`** (Offline-QR) | Kein Internet, Broker blockiert, Hotspot ohne Daten, misstrauische Netze | Nur die beiden Kameras (oder Kopieren/Einfügen) |
| **`local`** | Entwicklung und automatisierte Tests | Zwei Tabs desselben Browsers (BroadcastChannel) — **nie** für zwei Geräte |

`auto` bedeutet `mqtt`. Schlägt MQTT fehl, wird `signaling_unreachable` gemeldet — es wird nichts vorgetäuscht;
die Oberfläche bietet dann den Offline-QR-Modus an.

### 2.1 MQTT

```
Host                                   Broker (1–3, parallel)                          Client
 │ CONNECT (Will: Präsenz löschen)  ──►│                                                 │
 │ SUBSCRIBE  rde1/<rid>/c          ──►│                                                 │
 │ PUBLISH retained rde1/<rid>/p {exp}►│                                                 │
 │                                     │◄── CONNECT, SUBSCRIBE rde1/<rid>/h + /p ────────│  QR gescannt / Code getippt
 │                                     │──── retained Präsenz {exp} ────────────────────►│  fehlt → invalid_code
 │                                     │                                                 │  abgelaufen → expired
 │◄──────────── join (verschlüsselt) ──│◄── PUBLISH rde1/<rid>/c ────────────────────────│
 │  (Code ohne Geheimnis → pendingJoin, Host bestätigt)                                  │
 │── offer ───────────────────────────►│──── rde1/<rid>/h ──────────────────────────────►│
 │◄─────────────────────────── answer ─│◄────────────────────────────────────────────────│
 │◄──────────── ice … ────────────────►│◄──────────────── ice … ────────────────────────►│
 │◄═══════════════ WebRTC steht: hello → welcome | reject (über Kanal "r") ═════════════►│
```

- **Eigener MQTT-3.1.1-Client** (`mqttPacket.ts`, `mqttClient.ts`, keine Bibliothek): CONNECT mit zufälliger
  Client-id, Keep-alive-Pings, SUBSCRIBE, PUBLISH QoS 0 (auch retained), Will, automatischer Reconnect mit Backoff.
- **Alle Broker parallel:** Jeder, der antwortet, wird benutzt; jede Nachricht geht an alle; der Empfänger
  verwirft Duplikate anhand der Nachrichten-id (dem IV). Fällt ein Broker aus, läuft es über die übrigen weiter.
- **Thema:** `rid` = erste 24 Hex-Zeichen von `SHA-256('rde1:' + Code)`. Der Code selbst steht nirgends im Klartext.
- **Präsenz:** `{"v":1,"exp":<Unix ms>}` als retained Message. Der Host löscht sie beim Schließen; stirbt der Host
  ohne Abmeldung, löscht sie der Broker über die MQTT-Will-Nachricht. So unterscheidet der Client
  `invalid_code` (keine Präsenz), `expired` und `signaling_unreachable` (kein Broker erreichbar).
  Die Ablaufprüfung macht verbindlich der Host (seine Uhr, sein Ablaufdatum); der Client lehnt nur grob abgelaufene
  Lobbys selbst ab (Toleranz 2 Minuten für falsch gestellte Uhren).
- **Präsenz überlebt tote Sockets:** Jede Broker-Verbindung behält ihre MQTT-Client-id über Reconnects hinweg, und
  der Host abonniert seine eigene Präsenz. Hintergrund: Friert iOS die Seite ein, stirbt der WebSocket oft
  lautlos; der Broker bemerkt das erst nach bis zu 90 s und veröffentlicht dann die Will-Nachricht der *alten*
  Verbindung — die die inzwischen neu veröffentlichte Präsenz gelöscht hätte („Code ungültig“, obwohl der Host
  wartet). Mit gleicher Client-id räumt der Broker die alte Verbindung schon beim Wiederverbinden ab; wird die
  Präsenz trotzdem geleert (später Will, Broker-Neustart, fremder Störer), veröffentlicht der Host sie nach
  250 ms erneut.
- **Taube Broker:** Lehnt ein Broker das Abonnement ab oder antwortet er 5 s lang nicht darauf, gilt er als nicht
  nutzbar; die Verbindung wird mit wachsendem Abstand neu aufgebaut, die übrigen Broker laufen weiter.
- **Verschlüsselung:** Jede Signalnachricht ist AES-256-GCM-verschlüsselt (WebCrypto), Aufbau
  `[Schlüssel-id][IV 12 Byte][Chiffrat + Tag]`:
  - Schlüssel 1 (QR/Link): `HKDF-SHA256(Geheimnis, salt = 'rde1:' + Code)` — das 128-Bit-Geheimnis steht nur im QR-Code/Link.
  - Schlüssel 2 (getippter Code): `PBKDF2-SHA256(Code, 100 000 Runden)` — der Host muss den Beitritt bestätigen
    (`LobbyState.pendingJoin` → `confirmJoin`).
  - Wer sich einmal mit Schlüssel 1 ausgewiesen hat, wird mit Schlüssel 2 nicht mehr akzeptiert: Ein erratener Code
    genügt nicht, um im Namen des Partners zu sprechen.

### 2.2 Offline-QR (`manual`)

```
Host: createOffer() ──► QR „RDO1.…" ──► Client scannt: acceptOffer() ──► QR „RDA1.…" ──► Host scannt: acceptAnswer()
                                                                                          └─► ICE verbindet direkt
```

Jede Seite wartet, bis die ICE-Kandidaten gesammelt sind (höchstens 2,5 s; früher, sobald nichts Besseres mehr zu
erwarten ist), und packt aus dem SDP nur das Nötige in einen Binärsatz: ICE-Zugangsdaten, DTLS-Fingerabdruck,
DTLS-Rolle, SCTP-Port, bis zu 6 UDP-Kandidaten (mDNS-Namen als 16 Byte), dann base64url. Nicht komprimiert: der
Inhalt ist fast reiner Zufall, und ein komprimierter Code wäre für Browser ohne `DecompressionStream`
(Safari vor 16.4) unlesbar. Die Gegenseite baut daraus ein vollständiges SDP; beschädigte Codes werden abgelehnt
oder ergeben ein sauberes SDP (keine eingeschleusten Zeilen, per Fuzz-Test belegt).

Gemessene Größen (`tests/unit/net/measure.test.ts`, QR-Fehlerkorrektur M bis 160 Zeichen, darüber L):

| Inhalt | Zeichen | QR-Code |
|---|---|---|
| Beitritts-Link `https://<name>.github.io/RogueDuo/?j=CODE.GEHEIMNIS` | 72 | 37×37 (Version 5) |
| Beitritts-Link mit langer eigener Domain + Pfad | 93 | 41×41 (Version 6) |
| Offline-Code, 1 mDNS-Kandidat — real von Chromium 158 erzeugt (e2e) und typisch für iOS Safari | 121 | 45×45 (Version 7) |
| Offline-Code, mDNS + STUN-Kandidat (WLAN mit Internet) | 136 | 49×49 (Version 8) |
| Offline-Code, 4 Kandidaten (mDNS, STUN, TURN, IPv6) | 181 | 49×49 (Version 8) |
| Offline-Code, 6 Kandidaten (Maximum) | 227 | 53×53 (Version 9) |

Nach einem Verbindungsabbruch können dieselben Sitzungen den Austausch wiederholen (`createOffer()` erneut);
die Sitzung wird dann fortgesetzt, nicht neu begonnen. Der Austausch muss innerhalb von `reconnectWindowMs` begonnen
werden; solange er läuft, bleibt das Fenster bis zu 3 min offen (`manualAnswerWaitMs`). Offline gilt für den Gast ein
längeres Fenster, weil nur ein neuer Austausch ihn zurückbringt: angezeigt werden 240 s (`offlineGuestWindowMs`), gehalten
wird die Sitzung bis zu 420 s, damit ein spät begonnener Austausch seine volle Zeit bekommt. Der Host spielt nach seinen
60 s allein weiter; seine Sitzung bleibt fortsetzbar, ein später Austausch bringt den Partner zurück.

**Neu verbinden im Spiel:** Reißt eine Offline-Sitzung ab, kann kein Vermittlungsdienst helfen. Das Abbruch-Fenster zeigt dann
„Per QR neu verbinden“ (`src/ui/game/reconnectQr.ts`): beide wiederholen den Code-Tausch, die laufende Sitzung geht weiter. Geprüft mit
`tests/e2e/app/offline-rejoin.cjs` (zwei Seiten, echte `RTCPeerConnection`, Codes per Kopieren/Einfügen).

### 2.3 Lokal

`BroadcastChannel('rde1-local-<Code>')`, unverschlüsselt (verlässt den Browser nicht). Dient `net-harness.html`
und den Tests.

## 3. Lobby, Ticket, Handshake

- **Ticket:** 6 Zeichen aus `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (kein 0/O, 1/I), Anzeige `ABC-DEF`; Geheimnis 128 Bit;
  Gültigkeit `lobbyTtl` (15 min). Link: `<origin+pfad>?j=<Code>.<Geheimnis>`.
- **`parseTicket`** akzeptiert gescannte Links, eingefügte Links, `CODE.GEHEIMNIS` und getippte Codes in beliebiger
  Schreibweise (`abc-def`, `ABC DEF`). Ein beschädigtes Geheimnis wird abgelehnt statt still einen falschen
  Schlüssel zu erzeugen.
- **Handshake auf Kanal `r`:** Client `hello {proto, build, content, name, resume?}` → Host `welcome {player, session,
  resumeToken}` oder `reject {reason}`. Unterschiedliche Protokoll-, Build- oder Inhaltsversion → `version_mismatch`;
  besetzte Lobby → `lobby_full`. Ein abweichender Build wird zusätzlich schon bei der Signalisierung abgewiesen.
- **Lobby-Daten:** Jeder sendet `lobbySet {classId, level, ready, name}`; der Host verteilt die ganze Liste als `lobby`.
  Vor dem Verbindungsaufbau gesetzte Werte werden nach dem Handshake automatisch ausgetauscht.
- **Diagnose:** `LobbyState.log` enthält deutschsprachige Fortschrittszeilen (Broker, ICE-Kandidaten,
  Verbindungsweg, Reconnect-Schritte, Verbindungstest).
- **Abgebrochene WebRTC-Schritte:** Wird eine `RTCPeerConnection` geschlossen, während `createOffer`,
  `setLocalDescription` usw. noch laufen, bleiben deren Promises laut Spezifikation für immer offen (in Chromium
  nachgeprüft). `PeerLink` beendet sie beim Schließen selbst mit `LinkClosedError`; Host und Client binden laufende
  Angebote zusätzlich an die jeweilige Verbindung. Ein Gast, der mitten im Aufbau abbricht, blockiert die Lobby
  daher nicht.
- **Nichts wartet ewig:** Jeder Schritt hat eine Frist — Broker erreichen 9 s, Präsenz 1,5 s, Angebot des Hosts
  20 s (Code-Beitritt: Bestätigung 90 s), ICE 20 s, `hello`/`welcome` 8 s, Offline-Antwort einscannen 3 min,
  Reconnect-Fenster 60 s. Eine unbestätigte Code-Anfrage verfällt beim Host, sobald das anfragende Gerät sich
  12 s lang nicht mehr meldet (App beendet, Netz weg) — die Frage bleibt nicht stehen und blockiert den Platz
  nicht. Eine ungenutzte Lobby meldet nach Ablauf `expired`.
- **Fehlerhafte ICE-Server-Einträge** (TURN ohne Benutzername/Passwort, Tippfehler in der Adresse) würden im
  Browser jede Verbindung schon beim Erzeugen scheitern lassen. Sie werden ausgelassen und im Protokoll genannt
  („ICE: Server-Eintrag … ist ungültig und wird ignoriert“); die übrigen Server und das lokale Netz bleiben nutzbar.

Fehlerzuordnung (`LobbyError`):

| Fehler | Auslöser |
|---|---|
| `invalid_code` | Eingabe kein Code; keine Lobby-Präsenz gefunden; ungültiger Offline-Code |
| `expired` | Lobby abgelaufen (Host lehnt ab oder Präsenz grob abgelaufen) |
| `lobby_full` | Zweiter Platz belegt oder gerade im Aufbau |
| `version_mismatch` | Protokoll, Build oder Inhalte verschieden |
| `signaling_unreachable` | Kein MQTT-Broker erreichbar |
| `ice_failed` | SDP ausgetauscht, aber kein Verbindungsweg (Client-Isolation, strenge NATs ohne TURN) |
| `timeout` | Host antwortet nicht; Partner zu lange weg (Reconnect-Fenster abgelaufen) |
| `rejected` | Host hat den Code-Beitritt abgelehnt |
| `closed_by_host` | Host hat die Sitzung beendet |
| `camera_denied` / `camera_unavailable` | Kamera verweigert / nicht vorhanden / unsichere Seite (kein HTTPS) |

## 4. Verbindung halten

- **Heartbeat:** jede Sekunde ein `ping` auf beiden Kanälen. Daraus: geglättete Laufzeit (RTT), Jitter,
  Verlustschätzung auf dem unzuverlässigen Kanal (Lücken in den Ping-Nummern), 0–4 Qualitätsbalken.
  `getStats()` liefert alle 2 s den Verbindungsweg (`host` = direkt im WLAN, `srflx` = über STUN, `relay` = TURN) und Bytezähler.
- **Verlust erkannt**, wenn 6 s nichts ankommt, ICE `failed` meldet, ein Datenkanal schließt oder ICE `disconnected`
  meldet und 2,5 s Funkstille herrscht → Zustand `reconnecting`, Ereignis `disconnected {final:false}`.
- **Reconnect-Leiter:**
  1. Kommt auf der alten Verbindung wieder Verkehr an, ist die Sitzung sofort zurück (kurzer Funkschatten).
  2. Host: ICE-Neustart auf der bestehenden Verbindung (neues Angebot über die Signalisierung).
  3. Nach 5 s, danach alle 12 s — oder sofort, wenn der Client meldet, dass seine Verbindung weg ist —: neue
     `RTCPeerConnection`, `hello {resume}` → `welcome` → `connected {resumed:true}`. Der Client wiederholt seine
     Anfrage alle 4 s; eine neue Verbindung, die gerade noch verhandelt wird, wird dadurch **nicht** ersetzt
     (ICE über TURN oder Mobilfunk braucht unter Umständen länger).
  4. Nach `reconnectWindowMs` (60 s): `disconnected {final:true}`. Der Host öffnet die Lobby wieder
     (derselbe Code, Gültigkeit verlängert), der Client schließt mit `timeout`.
- **Zurück nach einem Neustart der App:** Solange beide spielen, verlängert der Host den Lobby-Code laufend. Der Partner kommt
  über das Hauptmenü („Zurück zu deinem Partner“, 15 min lang), den Code, den QR-Code oder den Link zurück. Beim Host
  erscheint die Beitrittsfrage im Spiel (`src/ui/screens/lobby/joinAssist.ts`): groß in der Mitte, wenn das Spiel auf den
  Partner wartet, sonst am Rand. Wer mit demselben Namen und derselben Klasse zurückkommt, findet Segen, Lebenspunkte,
  Tränke und Ultimate-Ladung wieder (`src/sim/players/seat.ts`). Ist der Partner endgültig weg, schließt die Lobby nach
  15 min (`lobbyTtl`). Geprüft mit `tests/e2e/net/ingame-rejoin.cjs`.
- **Zuverlässige Nachrichten überleben Reconnects:** Jede Nachricht trägt eine Sequenznummer je Sender; unbestätigte
  Nachrichten werden nach der Wiederverbindung erneut gesendet, der Empfänger verwirft Doppelte. Während
  `reconnecting` wird gepuffert (Grenze 4000 Nachrichten / 8 Mio. Zeichen, danach endet die Sitzung).
  Nachrichten über ~5000 Zeichen werden fragmentiert. Nimmt der Kanal einen Rahmen nicht an (Sendepuffer voll,
  Kanal schließt gerade), wird der unbestätigte Rest beim nächsten Heartbeat in Reihenfolge erneut gesendet; bleibt
  der Kanal länger als `timeoutMs` blockiert, wird die Verbindung verworfen und neu aufgebaut (dieselbe Sitzung).
- **Robust gegen die App:** Wirft ein Listener (`state`, `message`, …) eine Ausnahme, wird sie protokolliert
  (`console.error`) und der Zustandsautomat läuft weiter — ein UI-Fehler kann keinen Reconnect verhindern.
- **Hintergrund / eingefrorene Seite:** Bei `visibilitychange → hidden` geht `pause {reason:'background'}` an den
  Partner (auch als `message`-Ereignis an die App). Dass die Seite eingefroren war, erkennt die Sitzung auch ohne
  dieses Ereignis an der Lücke zwischen zwei Heartbeat-Ticks (Wanduhr). Danach gilt: Die Funkstille der
  Pausenzeit wird nicht gewertet; die Verbindung bekommt 2 s (`probeMs`), um sich mit irgendeinem Paket als
  lebendig zu erweisen, erst dann beginnt der Reconnect; das Reconnect-Fenster läuft auf dem eingefrorenen Gerät
  nicht ab; die Broker-Sockets werden sofort mit einem Ping geprüft (nur die Ping-Antwort binnen 2,5 s zählt, nicht noch gepufferte Nachrichten) und ersetzt. Laufzeiten, die eine
  eigene Pause enthalten (auch lange Ladevorgänge), fließen nicht in die Anzeige ein. Das *aktive* Gerät zählt sein
  Fenster dagegen weiter: bleibt der Partner länger als `reconnectWindowMs` weg, endet die Sitzung.
- **Partner im Hintergrund:** Hat sich der Partner abgemeldet (`pause`), reißt der Host nichts ab, solange ICE die
  alte Verbindung nicht aufgegeben hat: Eine eingefrorene Seite kann kein Angebot beantworten, ihr erstes Paket nach
  der Rückkehr stellt die Sitzung aber sofort wieder her. Meldet sich der Client mit einer toten Verbindung zurück,
  wird wie oben neu aufgebaut.
- **Seite ohne Abschied beendet** (iOS räumt sie ab, App weggewischt): Kommt derselbe Mensch mit dem Link zurück, bevor
  der Host den Ausfall bemerkt hat, wird er nicht mit `lobby_full` abgewiesen. Ist der alte Partner seit mehr als
  zwei Heartbeats still, prüft der Host erst dessen Verbindung und beantwortet den nächsten Beitrittsversuch
  (alle 3 s).
- **Seitenneuladen** auf dem Client beendet dessen Sitzung; tritt er mit demselben Ticket wieder bei, ersetzt er den
  Platz, auf den der Host noch wartet (`disconnected {final:true, reason:'replaced'}`, dann neue Sitzung).

### 4.1 Der Host fällt aus

**Es gibt keine Übergabe des Hosts.** Simulation, Karte, Segen und Gegner leben nur im Arbeitsspeicher des Host-Geräts und werden
nirgends gespeichert. Endet die App des Hosts, ist die laufende Expedition für beide verloren. Dasselbe gilt im Solospiel. Der Gast
kann das Spiel nicht übernehmen, und auch der Host kann es nach einem Neustart nicht fortsetzen.

| Was passiert | Was der Gast erlebt |
|---|---|
| Host verlässt das Spiel, lädt neu oder schließt die Seite | Die Seite schickt beim Schließen noch ein `bye`. Kommt es an, endet die Sitzung sofort: „Der Host hat die Sitzung beendet.“ |
| Das System verwirft die App des Hosts, Absturz, Akku leer | Kein `bye`. Nach höchstens 6 s Funkstille beginnt die Wiederverbindung, sie läuft bis zum Ende des Fensters (60 s, offline länger). Dann: „Die Verbindung zum Host ist verloren.“ |
| App des Hosts nur im Hintergrund | Das Spiel pausiert. Kommt der Host innerhalb des Fensters zurück, geht es weiter. Später ist der Gast fort, und der Host spielt allein weiter |

In den ersten beiden Fällen landet der Gast im Hauptmenü. Nach einem Ausfall ohne `bye` steht dort noch bis zu 15 min
„Zurück zu deinem Partner“. Das führt nur zurück, wenn dieselbe Sitzung des Hosts noch läuft; nach einem Neustart der App
hat der Host eine neue Lobby mit neuem Code.

| Bleibt (auf beiden Geräten im eigenen Profil) | Geht verloren |
|---|---|
| jede schon gutgeschriebene Belohnung (`grant`): Gegenstände, Gold, Material, Tränke, Erfahrung aus Ereignissen und Quests | Raum, Karte, Segen, Lebenspunkte |
| Fortschritt (`progress`): Kills für Quests, besiegte Bosse, Story-Flags, Lore, Ausbau der Zuflucht | alles, was erst `finishRun` vergibt: Erfahrung aus Kämpfen, Seelenscherben, Abschluss der Expedition und das Siegel des Gebiets |
| die bisher erreichten Klassen-, Seelen- und Paktstufen | Beute am Boden, die zu Beginn verbrauchten Elixiere und Tränke |

Wer eine Expedition aufgibt oder scheitert, bekommt dagegen die Hälfte der Kampferfahrung und der Scherben. Gespeichert wird
spätestens etwa eine Sekunde nach jeder Änderung, bei Boss- und Questbelohnungen, beim Wechsel in den Hintergrund und beim
Schließen sofort. Was in der letzten Sekunde vor einem Absturz passiert, kann fehlen, und ein Ereignis, das den Gast nicht mehr
erreicht hat, fehlt nur bei ihm.

Danach kann jeder der beiden eine neue Lobby erstellen: Jedes Gerät hat den vollständigen Kampagnenstand, beim Verbinden werden
beide zusammengeführt. Geprüft mit `tests/unit/docs/host-loss.test.ts` (Spielsitzung im Speicher), nicht mit echten Geräten.

## 5. Replikation

### 5.1 Snapshots (Host → Client, 20 Hz, Kanal `u`)

Quantisiert: Position 1/64 m (int16, außerhalb wird begrenzt und gezählt), Blickrichtung 1/256 Umdrehung, Höhe
1/8 m, LP als 8-Bit-Anteil von `maxHp`, Skalierung 1/256, Animationsdauer 1/40 s; kleine Ganzzahlen als Varints.
Projektile, Zonen, Pickups, Interaktionsobjekte und NPCs übertragen nie LP/Schild/Status (dekodiert als 0).

**Verlusttoleranz ohne Bestätigungen:**

- Ein Snapshot wird in Datagramme ≤ 1100 Byte geteilt. Die Entitäten sind nach id sortiert; jedes Datagramm deckt
  einen zusammenhängenden **id-Bereich** ab, alle Bereiche zusammen 1…65535. Fehlt eine id im Bereich ihres
  Datagramms, existiert die Entität nicht mehr — Entfernen braucht keine eigene Nachricht.
- Geht ein Datagramm verloren, passiert für diesen id-Bereich in diesem Tick einfach nichts; alle anderen
  Datagramme wirken normal.
- **Schlafende Entitäten:** Was sich drei Sendungen lang nicht ändert, wird nur noch mit einem Markierungsbyte
  geführt. Spätestens alle 20 Snapshots (versetzt nach id) kommt wieder der volle Zustand, sodass ein Empfänger,
  der alle drei Kopien verpasst hat, sich binnen ~1 s erholt. `maxHp` kommt beim ersten Auftreten, bei Änderung
  (dreimal) und bei jeder Auffrischung.
- In den ersten 12 Snapshots (0,6 s) nach `reset()` oder Raumwechsel schläft nichts: Der Client verwirft Datagramme,
  bis das (zuverlässig übertragene) Layout da ist, und sähe sonst Requisiten erst nach der nächsten Auffrischung.
- Nach einem Reconnect `encoder.reset()` bzw. `resetSnapshotCodec()` aufrufen — dann ist sofort alles wieder voll.

Gemessen — Testszene mit **60 Entitäten** (2 Spieler, 20 Gegner in Bewegung mit Angriffen, 15 Projektile mit
ständigem Kommen und Gehen, 10 Pickups, 8 Props, 3 Zonen, 2 NPCs; `src/net/harnessScene.ts`, nicht die echte
Simulation):

| Größe | Wert | Quelle |
|---|---|---|
| Snapshot | Ø 578 Byte, max. 749 Byte, 1,00 Datagramme | Unit-Test und Chromium-e2e (identisch) |
| Snapshots bei 20 Hz | **11,6 kB/s** Nutzdaten | beide |
| Eingaben bei 30 Hz | 24 Byte je Paket = **0,72 kB/s** Nutzdaten | beide |
| Auf der Leitung (inkl. DTLS/SCTP/UDP/IP und Heartbeats) | Host → Client 13,8 kB/s, Client → Host 3,1 kB/s (zusammen ≈ 135 kbit/s) | Chromium-e2e, `getStats()` über 8 s |
| Kodieren | 0,04–0,22 ms je Snapshot (Node 22, freie / stark belastete Maschine); 0,4–1,4 ms im belasteten Headless-Chromium inkl. `send()` | Unit-Test / e2e |
| Dekodieren | 0,03–0,06 ms je Snapshot (Node 22); 0,02–0,03 ms je Datagramm in Chromium | Unit-Test / e2e |

Zum Vergleich ein voller Raum mit 121 Entitäten (56 ständig bewegt): Ø 941 Byte je Snapshot, 1,01 Datagramme,
18,4 kB/s bei 20 Hz. Zeiten auf einem iPhone wurden nicht gemessen.

### 5.2 Eingaben (Client → Host)

12–24 Byte je Paket: neueste Eingabe plus die zwei davor (Redundanz), Stick 1/127, Tasten 15 Bit, Zielrichtung
1/256 Umdrehung. Der Empfänger liefert jede Sequenznummer genau einmal und in Reihenfolge; bis zu zwei
aufeinanderfolgende Paketverluste bleiben folgenlos. Der Client erzeugt Eingaben mit 60 Hz und sendet jede zweite
(30 Hz); die Verluststatistik des Dekoders (`stats.lost`) zählt nur echte Lücken, nicht die absichtlich
ausgelassenen Sequenznummern.

### 5.3 Raum-Layouts

`WireRoomLayout`: Kachelfeld lauflängenkodiert (`[Anzahl][Kachel]`) und base64, der Rest als JSON über Kanal `r`.

### 5.4 Interpolation und Prediction

- **`SnapshotInterpolator`** — derselbe für Host und Client. Jede Entität hat eine eigene kurze Historie; daher können
  Teil-Snapshots direkt eingespeist werden. Lineare Interpolation, Winkel über den kürzeren Bogen, Teleports
  (> 4 m bzw. > 60 m/s) springen, Geschwindigkeitsschätzung, `animSeq → animTime`, `isNew`, `removed`, gepoolte
  `ViewEntity`-Objekte. Host: Verzögerung ein Sim-Tick. Client: Verzögerung ≈ 2 Snapshot-Intervalle + 2 × Jitter
  (höchstens 350 ms; bei Verlust wächst das gemessene Intervall und damit der Puffer).
- **Abspieluhr des Clients:** Die angezeigte Simulationszeit läuft mit der Bildzeit mit und wird zur Sollzeit
  hingesteuert, indem sie höchstens 1,5× schneller oder bis zum Stillstand langsamer läuft — **sie läuft nie
  rückwärts** (Ausnahme: Raumwechsel oder neu gestartete Simulation). Sie läuft höchstens 100 ms über den
  neuesten Snapshot hinaus: stockt der Strom (WLAN-Aussetzer, Host hängt, Partner im Hintergrund), bleibt das
  Bild kurz stehen und setzt ohne Sprung fort. Ein einzelnes verspätetes Datagramm oder ein Stau, der auf
  einmal ankommt, verschiebt die Uhrenschätzung nicht; erst eine Verschiebung, die 0,4 s anhält (Host war
  pausiert, anderer Verbindungsweg), wird übernommen. Uhrendrift zwischen den Geräten (getestet ± 500 ppm über
  3 min) wird stetig ausgeglichen. Überholte (ältere) Datagramme werden verworfen, nie nachträglich angewendet.
  Beginnt die Szenenzeit bei laufendem Tick-Zähler von vorn (Szenenwechsel mit gleicher Raumnummer), startet die
  Wiedergabe neu.
- **Falsch geraten:** Während einer Lücke laufen Objekte bis zu 100 ms mit ihrer letzten Geschwindigkeit weiter. Hat
  ein Gegner in der Zeit angehalten oder die Richtung gewechselt, gleitet er mit abklingender Korrektur (Rate 10/s)
  auf die echte Position, statt in einem Bild zurückzuspringen (vorher im Test 60–92 cm in einem Bild).
- **Gemessene Glätte** (20-Hz-Snapshots, Anzeige mit 60 und 120 Hz, Objekt mit konstanter Geschwindigkeit;
  deterministischer Test `interpolator.adversarial.test.ts`, dieselben Fälle mit echten Datagrammen in
  `tests/e2e/net/smoothness.mjs`): sauberes Netz, ±10 ms und 0–40 ms Jitter, 10 % Verlust, verdoppelte und
  überholte Datagramme → 0 stehende Bilder, Geschwindigkeitsfehler ≤ 3 %. 30 % Verlust + 30 ms Jitter →
  längster Stillstand 75 ms. WLAN-Aussetzer von 300 ms → Bild steht 100–145 ms, danach wieder glatt. In keinem
  Fall läuft die Zeit rückwärts, und gleichmäßig bewegte Objekte laufen nie zurück. Bei langsamen Objekten kommt Quantisierungsrauschen dazu
  (Position in 1/64 m: Lagefehler < 8 mm, bei 3 m/s ≈ ± 4 % Geschwindigkeit zwischen zwei Bildern).
- **`MovePredictor`** — die eigene Figur reagiert sofort (`stepMovement` wie auf dem Host, mit den quantisierten
  Eingaben). Bei jedem Snapshot Abgleich über `ackSeq`: unter 2 cm nichts, bis 25 cm sanftes Nachziehen, darüber
  Zurückspulen und erneutes Anwenden der offenen Eingaben, Darstellung über ~100 ms überblendet, ab 3 m Sprung.
- **Ausweichen des Gasts:** Der Tastendruck kommt als Befehl (`cast`, Slot `Dash`). `ClientGame.command` sagt ihn mit dem
  nächsten Tick voraus (`DashPrediction`) und schickt den Befehl zusammen mit der Eingabe dieses Ticks.
- **Objekte im Raum:** `src/app/session/roomProps.ts` führt zerstörte und mitten im Raum aufgestellte Objekte nach, damit
  die Vorhersage gegen dieselben Hindernisse rechnet wie der Host.

### 5.5 Einbindung (Skizze)

```ts
// Host, je Sim-Tick (60 Hz) – eigener Bildschirm:
sim.step(); sim.writeSnapshot(snap); interp.push(snap, null, presentTime - accumulator);
// Host, alle 3 Ticks (20 Hz) – Netz:
if (session.canSendBinary()) encoder.encode(snap, (d) => session.sendBinary(d));

// Host, Empfang:
session.on('binary', (b) => inputDecoder.decode(b, (input) => sim.setInput(1, input)));

// Client, Empfang:
session.on('binary', (b) => {
  const part = decoder.decode(b, snap);
  if (part) { interp.push(snap, part); predictor.reconcile(snap, 1); }
});
// Client, je Sim-Tick:
quantizeInput(input); predictor.tick(input, hud); session.sendBinary(inputEncoder.encode(input));
// Client, je Bild:
predictor.present(dt, alpha); interp.setLocalOverride(predictor.x, predictor.y, predictor.vx, predictor.vy);
interp.sample(presentTime, frame);
```

## 6. Fremde Dienste — was wird kontaktiert?

| Dienst | Adresse | Wofür | Konto nötig? |
|---|---|---|---|
| MQTT-Broker EMQX (öffentlich) | `wss://broker.emqx.io:8084/mqtt` | Signalisierung | nein |
| MQTT-Broker HiveMQ (öffentlich) | `wss://broker.hivemq.com:8884/mqtt` | Signalisierung | nein |
| MQTT-Broker Mosquitto (Testserver) | `wss://test.mosquitto.org:8081/mqtt` | Signalisierung | nein |
| STUN Google | `stun:stun.l.google.com:19302` | eigene öffentliche Adresse ermitteln | nein |
| STUN Cloudflare | `stun:stun.cloudflare.com:3478` | wie oben | nein |

Mehr nicht. Die Broker sind kostenlose Testdienste ohne Verfügbarkeitszusage — deshalb drei parallel und der
Offline-QR-Modus als Ausweg. Über sie laufen nur die wenigen verschlüsselten Nachrichten des Verbindungsaufbaus
(und später eines Reconnects); **Spieldaten fließen ausschließlich direkt zwischen den beiden Geräten**. STUN-Server
sehen die IP-Adresse des Geräts (wie jeder Webserver), sonst nichts. Im selben WLAN wird STUN in der Regel gar nicht
gebraucht (Weg `host`).

### Datenschutz

- Lobby-Codes leben 15 Minuten; die Präsenz wird beim Schließen gelöscht.
- Signalnachrichten sind Ende-zu-Ende verschlüsselt; mit QR/Link schützt ein 128-Bit-Geheimnis, das den Broker nie
  erreicht. Der WebRTC-Kanal selbst ist DTLS-verschlüsselt.
- **Ehrliche Einschränkung:** Beim getippten 6-Zeichen-Code (30 Bit) hängt der Schlüssel nur am Code. Wer den
  Broker-Verkehr mitschneidet, könnte den Code aus dem Themen-Hash durchprobieren. Deshalb muss der Host solche
  Beitritte bestätigen; wer das ausschließen will, nutzt QR/Link.
- Broker-Betreiber sehen IP-Adressen, Zeitpunkte und die (gehashten) Themen.
- **Stören ja, mitlesen nein:** Öffentliche Broker erlauben jedem, Themen zu abonnieren und zu beschreiben. Ein
  Fremder kann also den Verbindungsaufbau einer Lobby stören (Müll senden, die Präsenz löschen — der Host
  veröffentlicht sie erneut), aber mit QR/Link weder Nachrichten lesen noch fälschen. Eine stehende
  WebRTC-Verbindung berührt das nicht.

## 7. TURN — wann und wie

**Was TURN bringt:** Ein Relay, über das beide Geräte Daten schicken, wenn kein direkter Weg existiert —
Client-Isolation im WLAN, symmetrische NATs (viele Mobilfunknetze), Firmen- oder Hotelnetze. Im selben Heim-WLAN
ohne Isolation ist TURN unnötig. Ohne TURN endet so ein Fall mit `ice_failed`. Mit TURN zeigt die Diagnose den Weg
`relay`; die Latenz steigt um den Umweg über den Server.

**Eintragen:**

- Pro Gerät: *Einstellungen → Netzwerk* — Felder **TURN-Adresse** (`turn:host:3478`, auch `host:3478` wird
  akzeptiert; `turns:host:5349` für TLS), **Benutzername**, **Passwort**
  (`Settings.gameplay.network.turnUrl / turnUser / turnCredential`). Meist genügt es, wenn **ein** Gerät
  den Server einträgt (sein Relay-Kandidat ist für das andere erreichbar); in strengen Netzen auf beiden eintragen.
- Für alle Besucher einer eigenen Installation: `public/config/network.json`, Feld `iceServers`:

  ```json
  { "iceServers": [
      { "urls": "stun:stun.l.google.com:19302" },
      { "urls": ["turn:turn.example.org:3478", "turns:turn.example.org:5349"], "username": "rogueduo", "credential": "…" }
  ] }
  ```

  **Achtung: Die Datei ist öffentlich.** Zugangsdaten darin kann jeder lesen und das Kontingent verbrauchen, auch nach dem
  Löschen noch über die Git-Historie. Für zwei Spieler ist der Eintrag in den Einstellungen der bessere Weg: Er bleibt auf dem
  Gerät und wird auch nicht mit der Sicherung exportiert. Eine Liste in der Datei ersetzt die eingebaute vollständig,
  also die STUN-Server mit aufführen.
  In `network.json` lassen sich außerdem `mqttBrokers`, `topicPrefix`, `lobbyTtl`, `heartbeatMs`, `timeoutMs` und
  `reconnectWindowMs` überschreiben; fehlt die Datei, gelten die eingebauten Werte.

**Variante A — gehosteter Dienst (am einfachsten).** Anbieter mit Gratis-Kontingent sind z. B. Metered
(„Open Relay") oder Cloudflare Realtime TURN. Vorgehen: Konto anlegen → TURN-Zugangsdaten erzeugen → Adresse,
Benutzername und Passwort in *Einstellungen → Netzwerk* eintragen → Verbindungstest in der Lobby: als Weg muss
`relay` erscheinen können. Kontingente und Preise ändern sich — bitte beim Anbieter prüfen. Manche Anbieter
(Cloudflare) geben nur kurzlebige Zugangsdaten aus, die man regelmäßig neu erzeugen muss.

**Variante B — eigener coturn-Server (ein kleiner VPS für wenige Euro im Monat oder ein dauerhaft kostenloses Kontingent eines Cloud-Anbieters).**

1. Server mit öffentlicher IP, Ports **3478/udp+tcp** und **49152–65535/udp** freigeben (für `turns:` zusätzlich 5349/tcp).
2. `sudo apt install coturn`
3. `/etc/turnserver.conf`:
   ```
   listening-port=3478
   fingerprint
   lt-cred-mech
   user=rogueduo:EIN_LANGES_PASSWORT
   realm=turn.example.org
   external-ip=ÖFFENTLICHE_IP
   no-multicast-peers
   no-cli
   ```
4. `sudo systemctl enable --now coturn`
5. Im Spiel eintragen: `turn:turn.example.org:3478`, Benutzer `rogueduo`, Passwort wie oben.
6. Prüfen: Lobby öffnen, verbinden, **Verbindungstest**. Erscheint im Protokoll „ICE: Relay-Kandidat über TURN
   gefunden", ist der Server erreichbar.

Beide Varianten konnten in der Entwicklungsumgebung **nicht** ausprobiert werden (kein Zugang zu TURN-Servern).

## 8. Fehlersuche: „Signalisierung klappt, Verbindung nicht"

Typisches Bild: Lobby wird gefunden, im Protokoll steht „ICE: lokaler Kandidat gefunden", danach „kein
Verbindungsweg gefunden" → `ice_failed`.

1. **Client-Isolation / AP-Isolation / Gäste-WLAN.** Viele Router verbieten Geräten im WLAN, miteinander zu reden
   (Gastnetze fast immer). Im Router abschalten — bei der FRITZ!Box: *WLAN → Sicherheit → „Die unten angezeigten
   aktiven WLAN-Geräte dürfen untereinander kommunizieren"* — oder das normale Heimnetz statt des Gastnetzes benutzen.
2. **Beide wirklich im selben Netz?** Ein Gerät im WLAN, das andere im Mobilfunk funktioniert nur über STUN (oft)
   oder TURN (sicher).
3. **mDNS wird gefiltert.** Safari und Chrome nennen lokale Adressen nur als `….local`-Namen. Manche Router und
   Mesh-/Repeater-Systeme leiten die dafür nötigen Multicast-Pakete nicht weiter. Abhilfe: Multicast/mDNS im Router
   erlauben, beide Geräte am selben Zugangspunkt anmelden, oder TURN.
4. **Hotspot-Trick:** Ein Handy öffnet einen persönlichen Hotspot, das andere verbindet sich damit. Ohne mobile
   Daten ist dann kein Broker erreichbar → Offline-QR-Modus nehmen.
5. **VPN / Private Relay / Werbeblocker-DNS** auf einem der Geräte abschalten.
6. **Kein Broker erreichbar** (`signaling_unreachable`): manche Netze sperren die Ports 8084/8884/8081 → anderes
   Netz, eigener Broker in `network.json` (WSS auf Port 443) oder Offline-QR-Modus.
7. **TURN eintragen** (Abschnitt 7), wenn nichts davon geht.

## 9. iOS Safari

- Datenkanäle brauchen **kein** `getUserMedia`. Ohne Kamera-/Mikrofonfreigabe gibt Safari als lokale Kandidaten nur
  mDNS-Namen heraus; der Code geht damit um (auch im Offline-QR: 16 Byte je Name).
- Ausgehandelte Datenkanäle (`negotiated: true`) werden unterstützt; `binaryType = 'arraybuffer'` wird gesetzt.
- **Hintergrund:** Wechselt man die App oder sperrt den Bildschirm, friert iOS die Seite ein; WebRTC bricht nach
  einigen Sekunden ab, der MQTT-Socket ebenfalls. Bei der Rückkehr läuft der Reconnect (Abschnitt 4). Länger als
  `reconnectWindowMs` (60 s) weg → Sitzung beendet. Empfehlung an die App-Schicht: Bildschirm per Wake Lock wachhalten.
- **Kamera** nur über HTTPS (GitHub Pages erfüllt das); das Video braucht `playsinline`, `muted`, `autoplay` (wird
  gesetzt). Safari hat keinen `BarcodeDetector` → es dekodiert jsQR auf einem verkleinerten Bild (max. 480 px,
  alle ~120 ms). Als Home-Bildschirm-App fragt iOS die Kameraerlaubnis unter Umständen bei jedem Start neu ab.
- Andere iOS-Browser (Chrome, Firefox) nutzen dieselbe WebKit-Technik; dort kann zusätzlich die Systemabfrage
  „Geräte im lokalen Netzwerk finden" erscheinen — erlauben.
- Mixed Content: Von einer HTTPS-Seite sind nur `wss://`-Broker erlaubt.
- **Sicherer Kontext:** WebCrypto (`crypto.subtle`) und die Kamera gibt es nur über HTTPS oder `localhost`. Auf
  einer `http://192.168.…`-Entwicklungsseite scheitert die MQTT-Signalisierung daher mit einer klaren Meldung
  und der Scanner meldet `camera_unavailable`. Der Offline-Modus braucht kein WebCrypto und sollte dort per
  Kopieren/Einfügen der Codes weiter funktionieren (nicht geprüft).
- `performance.now()` bleibt auf iOS stehen, solange das Gerät schläft. Die Erkennung „Seite war eingefroren“
  benutzt deshalb die Wanduhr; Fristen in monotoner Zeit verstreichen im Schlaf nicht.
- Alles in diesem Abschnitt ist aus dokumentiertem Verhalten abgeleitet und defensiv programmiert — **auf einem
  iPhone ausgeführt wurde nichts davon** (siehe Abschnitt 11).

## 10. Tests

```bash
npx tsc --noEmit -p tsconfig.net.json           # Typprüfung des Bereichs
npx vitest run tests/unit/net tests/multiplayer  # 28 Dateien, 295 Tests (Node), 1–2 min
node tests/e2e/net/run.mjs                       # 50 Schritte mit echtem WebRTC in Chromium, ~2,5 min
node tests/e2e/net/run.mjs --no-mdns             # dasselbe mit echten statt mDNS-Adressen
npx vitest run tests/unit/net/measure.test.ts tests/unit/net/interpolator.adversarial.test.ts --reporter verbose   # Messwerte ausgeben
```

Die e2e-Skripte starten Vite, einen lokalen MQTT-Broker (aedes) und Headless-Chromium selbst; es wird **kein**
öffentlicher Broker, STUN- oder TURN-Server kontaktiert (`iceServers = []`).

| Skript | Inhalt |
|---|---|
| `local.mjs` | BroadcastChannel-Signalisierung, beide Kanäle, 240 000-Zeichen-Nachricht, Rückstau, RTT, volle Lobby, Gäste, die mitten im Aufbau abbrechen, ungültige ICE-Server-Einträge |
| `mqtt.mjs` | zwei Browser-Kontexte über lokalen Broker: Verschlüsselung, ICE-Neustart, Reconnect auf beiden Seiten, Versionskonflikt, abgelaufen, falscher Code, Code-Beitritt mit Bestätigung, Broker nicht erreichbar |
| `manual.mjs` | Offline-Handshake mit zurückgebautem SDP, echter QR-Rundlauf, Wiederaufnahme per zweitem Code-Tausch |
| `scanner.mjs` | QR-Scanner mit Chromiums Kamera-Attrappe (jsQR-Pfad), Kamera-Freigabe, fehlende Kamera |
| `resume.mjs` | **Abbruch mitten in der Sitzung:** `RTCPeerConnection.close()` auf dem Gast, dann auf dem Host, dann lautloser Transporttod; beide Seiten senden durchgehend nummerierte Nachrichten (alle 20 ms) → automatische Wiederaufnahme, jede Nachricht genau einmal und in Reihenfolge, Platz und Lobby-Daten bleiben; zum Schluss Absturz der Gast-Seite ohne Abschied und sofortiger Wiederbeitritt |
| `smoothness.mjs` | **Interpolation mit echten Datagrammen:** 60-Objekt-Szene bei 20 Hz, empfangsseitig künstlich Verlust / Verzögerung / Überholen / Aussetzer (Debug-Haken `debugImpairInbound`), Glätte je Bild gemessen; Bandbreite und Kodierzeiten; Eingabe-Redundanz unter 25 % Verlust |

Von Hand: `npm run dev -- --host`, dann `/net-harness.html` in zwei Tabs (lokal) oder auf zwei Geräten
(MQTT-Broker-Adresse eintragen; Offline-Codes per Kopieren/Einfügen oder QR). Die Seite hat einen Abschnitt
„Replikation“: Host sendet die Testszene, Gast zeigt Messwerte (stehende Bilder, Geschwindigkeitsfehler,
Verzögerung), „Schlechtes Netz“ schaltet 10 % Verlust + 30–60 ms Verzögerung zu.

Debug-Haken (nur Tests/Testseite, nie im Spiel benutzt): `debugAbortLink()`, `debugSimulateLoss()`,
`debugImpairInbound(fn)`, `debugPeerConnection`, `debugInfo` an den Sitzungsobjekten.

## 11. Was ist geprüft — und was nicht

Alles Geprüfte lief **nur lokal**: Node 22 und Headless-Chromium 158 auf einem Linux-Rechner, Verbindungen über die
Loopback-Schnittstelle, lokaler aedes-Broker. Kein echtes Handy, kein iOS Safari, kein öffentlicher Dienst.

Legende: ✔ automatisiert geprüft · ◐ teilweise / nur nachgebildet · ✘ nicht geprüft

| Bereich | Unit / Sitzungstests (Node, WebRTC-Attrappe) | Chromium, echtes WebRTC (Loopback) | Echte Geräte / iOS Safari / Internet |
|---|---|---|---|
| Ticket, Krypto, MQTT-Pakete, Konfiguration, Fehlertexte (jeder `LobbyError` wird erzeugt und hat einen Text) | ✔ | – | ✘ |
| MQTT-Client/-Signalisierung: Retained, Will, Reconnect, zwei Broker, Ausfall, toter Socket, Präsenz-Reparatur | ✔ (aedes) | ✔ (aedes) | ✘ öffentliche Broker (EMQX, HiveMQ, Mosquitto): Erreichbarkeit, Will-/Retained-Verhalten, Drosselung |
| Lobby: Beitritt per Link, Code + Bestätigung, voll, abgelaufen, falscher Code, Versionskonflikt, Host geht | ✔ | ✔ | ✘ |
| Fristen: Host antwortet nie, bestätigt nie, keine Antwort aufs Angebot, kein Weg (`ice_failed`), kein `hello`, verfallene Code-Anfrage, ungenutzte Lobby | ✔ | ◐ (Teilmenge) | ✘ |
| WebRTC-Ablauf: ausgehandelte Kanäle, Kandidaten vor der Beschreibung, Kandidaten der nächsten ICE-Generation, End-of-Candidates, Glare, Aufräumen | ✔ (nachgebildete `RTCPeerConnection`) | ✔ (Normalfall, ICE-Neustart) | ✘ |
| ICE-Neustart über die Signalisierung | ✔ | ✔ | ✘ nach echtem WLAN-Wechsel |
| Abbruch mitten in der Sitzung → automatische Wiederaufnahme, keine Nachricht verloren/doppelt, Platz bleibt | ✔ (3 Abbrüche in Folge, Rahmen-Wiederholung, blockierter Kanal) | ✔ (`resume.mjs`: 3 Abbrüche, ~200 Nachrichten je Richtung) | ✘ echter Funkabriss |
| Langsames ICE (Verbindung wird nicht vorzeitig ersetzt), Promises, die nie enden, Partner im Hintergrund, abgestürzte Seite | ✔ | ◐ (Abbruch im Aufbau, Absturz) | ✘ TURN / Mobilfunk |
| Eingefrorene Seite (30 s ohne Timer), Sichtbarkeitswechsel, `pagehide` | ✔ (Uhren verstellt, Ereignisse nachgebildet) | ✘ (Headless friert nicht ein) | ✘ **iOS-Hintergrund, Bildschirmsperre** |
| Feindliche/kaputte Daten: Datagramme, Rahmen, Signalnachrichten, QR-Codes, Layouts (Fuzzing) | ✔ | – | – |
| Snapshot-Codec: Teilverlust, Überholen, Duplikate, Schlafmarken, Heilung binnen 1 s | ✔ | ✔ (30 % Verlust, Überholen) | ✘ |
| Interpolation 60/120 Hz bei 20-Hz-Snapshots: Zeit nie rückwärts, Glätte unter Jitter/Verlust/Aussetzern/Uhrendrift, weiche Korrektur nach falscher Extrapolation | ✔ (60 und 120 Hz) | ✔ (nur 60 Hz Bildrate) | ✘ ProMotion-Display (120 Hz), echtes WLAN |
| Prediction: Wände, Ecken, Eis, Rückstoß, Verwurzeln, verlustbehaftete Snapshots | ✔ (gegen `stepMovement`) | – | ✘ gegen die laufende `GameSim` im Netz |
| Bandbreite, Kodierzeiten | ✔ | ✔ | ✘ Zeiten auf dem iPhone |
| Offline-QR: Packen/Entpacken, Rundlauf über echten QR, Wiederaufnahme | ✔ | ✔ (Chromium ↔ Chromium) | ✘ **Safari akzeptiert das zurückgebaute SDP?** Chromium ↔ Safari |
| QR-Scanner: jsQR-Pfad, Kamera-Freigabe, fehlende Kamera | ◐ (Fehlerzuordnung mit nachgebildetem `getUserMedia`) | ✔ (Kamera-Attrappe) | ✘ iPhone-Kamera, Erlaubnisdialog, `BarcodeDetector` (Android) |
| Verbindungswege `srflx` (STUN) und `relay` (TURN), TURN-Anleitung | ✘ | ✘ (kein Zugang) | ✘ |
| mDNS-Kandidaten zwischen zwei Geräten im WLAN, Client-Isolation | ✘ | ◐ (mDNS auf einem Rechner) | ✘ |
| Lange Sitzungen (> 30 min), schwaches WLAN, Mobilfunk | ✘ | ✘ | ✘ |

**Ohne echte Geräte nicht klärbar** (in dieser Reihenfolge prüfen — Checkliste unten):

1. Verbindet sich iOS Safari ↔ iOS Safari im selben WLAN überhaupt (mDNS-Kandidaten, Router leitet Multicast weiter)?
2. Nimmt Safari das zurückgebaute SDP des Offline-Modus an (in Chromium ja)?
3. Was passiert wirklich, wenn iOS die Seite einfriert: Überlebt die Verbindung kurze Pausen, wie schnell steht
   sie nach der Rückkehr wieder, feuert `pagehide` beim App-Wechsel (dann würde die Sitzung beendet)?
4. Halten die öffentlichen Broker die Präsenz 15 min, liefern sie die Will-Nachricht wie aedes, drosseln sie?
5. Liest die iPhone-Kamera die 45×45- bis 53×53-Codes vom zweiten Display zuverlässig (Helligkeit, Abstand)?

## 12. Checkliste: erster Test mit zwei Handys

Vorbereitung: beide Geräte im selben WLAN (kein Gastnetz), Spiel über HTTPS geöffnet, beide denselben Build
(Seite auf beiden neu laden). Bei jedem Schritt notieren: Ergebnis, Anzeige „Weg“ und Balken, bei Fehlern die
letzten Zeilen des Verbindungsprotokolls in der Lobby.

| # | Schritt | Erwartet |
|---|---|---|
| 1 | A erstellt eine Lobby, B scannt den QR-Code | beide „verbunden“ in < 5 s, Weg „direkt im lokalen Netz“, 4 Balken, Verbindungstest 5/5 + 5/5 |
| 2 | B verlässt die Lobby, tippt den 6-stelligen Code | A sieht „… möchte beitreten“, nach Bestätigen verbunden; Ablehnen → B: „Der Host hat den Beitritt abgelehnt.“ |
| 3 | A erstellt eine Lobby, wechselt 20 s in eine andere App (Link verschicken) und kommt zurück; erst dann tritt B bei | B findet die Lobby (kein „Code ungültig“), Verbindung steht |
| 4 | Im Spiel: B legt die App 5 s in den Hintergrund | A zeigt „Pausiert – Dein Partner hat die App verlassen“ mit „Allein fortsetzen“; nach der Rückkehr läuft es in < 3 s weiter, kein Fortschritt verloren |
| 5 | Wie 4, aber 30 s und Bildschirm sperren | Wiederaufnahme nach der Rückkehr (bis ~10 s); länger als 60 s weg → Sitzung beendet, mit Meldung |
| 6 | Im Spiel: WLAN an B für 5 s aus, dann an | „Verbindung unterbrochen – Wiederverbindung …“, danach weiter; keine doppelten Belohnungen |
| 7 | B lädt die Seite neu und tritt mit demselben Link wieder bei | B übernimmt wieder Platz 2 (neue Sitzung) |
| 8 | Offline-Modus: beide im Flugmodus mit WLAN an (oder Hotspot ohne mobile Daten); A zeigt Code 1, B scannt, B zeigt Code 2, A scannt | verbunden ohne Internet; Kamera liest die Codes aus ~20–30 cm |
| 9 | Kamera-Erlaubnis verweigern | Meldung „Kein Kamerazugriff …“, Code-Eingabe bleibt möglich |
| 10 | 20 min spielen, dabei auf Ruckeln der Partnerfigur und der Gegner achten (B = Client) | flüssig; Balken bleiben bei 3–4; kein Springen zurück |
| 11 | Gast-WLAN oder B im Mobilfunk | erwartet `ice_failed` mit Hinweis; mit eingetragenem TURN-Server Weg „über TURN-Relay“ |
| 12 | A schließt den Tab / beendet die App | in der Lobby bei B: „Der Host hat die Lobby geschlossen.“; im Spiel: „Der Host hat die Sitzung beendet.“ oder nach etwa 60 s „Die Verbindung zum Host ist verloren.“, dann Hauptmenü. Erhaltene Beute ist bei beiden noch da (Abschnitt 4.1) |

Wenn Schritt 1 scheitert, zuerst Abschnitt 8 (Client-Isolation, mDNS) durchgehen und Schritt 8 (Offline-Modus)
probieren — er umgeht die Broker, nicht aber ein Netz, das Geräte voneinander trennt.

## Raumwechsel: Warten auf beide Bildschirme

Ein neuer Raum wird auf jedem Gerät erst aufgebaut (auf dem Handy bis zu einigen Sekunden). Damit niemand im Dunkeln
getroffen wird, hält der Host die Simulation so lange an (`src/app/session/roomGate.ts`):

1. Host → Gast: `layout` mit laufender Raumnummer `room`. Beide Renderer bauen auf, die Simulation steht.
2. Gast → Host: `roomShown`, sobald sein Raum sichtbar ist. Der Host wartet zusätzlich auf den eigenen Renderer.
3. Host → Gast: `roomGo`. Die Simulation läuft, der Gast beginnt wieder mit der Bewegungsvorhersage.

Antworten für ältere Räume werden ignoriert. Bricht die Verbindung ab, wartet der Host nicht mehr auf den Gast; nach
höchstens 12 s geht es in jedem Fall weiter.

Dasselbe gilt, wenn der Gast mitten in einem Raum dazukommt oder zurückkehrt: Der Host schickt den Raum mit neuer Nummer
und wartet auf `roomShown`. Zeigt der Gast genau diesen Raum schon, baut er nichts neu auf und antwortet sofort. `dead`
in `layout` nennt die bereits zerstörten Objekte, damit sie in der Bewegungsvorhersage nicht mehr im Weg stehen.

## Spielsitzung: Pause, Abbruch, Rückkehr

**Reihenfolge.** Nachrichten, die einen Zustand beschreiben (`campaignMerged`, `run`, `layout`, `scene`, `proposal`),
überholen nie die Ereignisse davor: `src/app/session/partnerStream.ts` schickt offene `events` immer zuerst. Sonst würde
der Gast ein Ereignis auf eine Kampagne buchen, die es schon enthält. Bricht die Verbindung ab, wandern die noch offenen
Ereignisse in die Warteschlange der Sitzung und kommen nach der Rückkehr an.

**Pause.** Jeder Grund hat ein eigenes Flag (`src/app/session/pause.ts`): Menü und Hintergrund je Spieler, dazu die
abgerissene Verbindung. Das Spiel läuft, wenn keines gesetzt ist. Der Gast erfährt den Grund aus `run.pauseReason`:

| `pauseReason` | Bedeutung | Anzeige |
|---|---|---|
| `menu` | mindestens einer hat das Pausemenü offen | Hinweis „Pausiert“ |
| `partner_disconnected` | Gast ohne Verbindung oder seine App im Hintergrund | beim Host: Warten auf den Partner, „Allein fortsetzen“ |
| `background` | App des Hosts im Hintergrund (geht sofort raus, die Bildschleife steht ja) | beim Gast: „Pausiert“ |

**„Allein fortsetzen“** (`GameClient.continueSolo`) nimmt den Gast aus dem Spiel. Die Sitzung wartet weiter auf ihn. Kehrt
er zurück, schickt der Host `scene` mit `needHello`; der Gast stellt sich wie beim ersten Beitritt vor (`campaign`,
`loadout`) und ist wieder dabei. Liegt seine App noch im Hintergrund, antwortet er erst, wenn sie wieder zu sehen ist; ist er
noch im Spiel und nur die Verbindung kommt von selbst zurück, meldet er dem Host erneut, dass er weg ist (`pause`).

**Expedition.** `scene` trägt bei einer laufenden Expedition `setup` und ihre Nummer `run`. Der Gast bezahlt Elixiere und
Trankvorrat einmal je Nummer, auch bei späterem Beitritt. Sein `loadout` schickt er neu, wenn er ins Lager zurückkehrt, eine
Expedition vorschlägt oder zustimmt oder in einem Ereignis eine Wahl trifft (sein Gold kann sich geändert haben). Ein
Vorschlag wartet bei einem kurzen Abbruch auf den Partner; erst wenn dieser
endgültig weg ist, wird er verworfen. Hat ein Spieler dem Aufgeben zugestimmt und der andere verlässt das Spiel, endet die
Expedition.

Getestet mit echten `HostGame`/`ClientGame` über eine Verbindung im Speicher: `tests/unit/app/helpers/duo.ts`.
