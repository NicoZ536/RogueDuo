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
| `HostSession` / `ClientSession` | `session*.ts` | Lobby-Zustand, Handshake, Heartbeats, Reconnect, Verbindungstest |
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
- **Verschlüsselung:** Jede Signalnachricht ist AES-256-GCM-verschlüsselt (WebCrypto), Aufbau
  `[Schlüssel-id][IV 12 Byte][Chiffrat + Tag]`:
  - Schlüssel 1 (QR/Link): `HKDF-SHA256(Geheimnis, salt = 'rde1:' + Code)` — das 128-Bit-Geheimnis steht nur im QR-Code/Link.
  - Schlüssel 2 (getippter Code): `PBKDF2-SHA256(Code, 100 000 Runden)` — der Host muss den Beitritt bestätigen
    (`LobbyState.pendingJoin` → `confirmJoin`).

### 2.2 Offline-QR (`manual`)

```
Host: createOffer() ──► QR „RDO1.…" ──► Client scannt: acceptOffer() ──► QR „RDA1.…" ──► Host scannt: acceptAnswer()
                                                                                          └─► ICE verbindet direkt
```

Jede Seite wartet, bis die ICE-Kandidaten gesammelt sind (höchstens 2,5 s; früher, sobald nichts Besseres mehr zu
erwarten ist), und packt aus dem SDP nur das Nötige in einen Binärsatz: ICE-Zugangsdaten, DTLS-Fingerabdruck,
DTLS-Rolle, SCTP-Port, bis zu 6 UDP-Kandidaten (mDNS-Namen als 16 Byte). Optional `deflate-raw`
(nur wenn es wirklich kleiner wird — bei den fast zufälligen Daten selten), dann base64url. Die Gegenseite baut
daraus ein vollständiges SDP.

Gemessene Größen:

| Fall | Zeichen | QR-Code |
|---|---|---|
| Chromium 158, 1 mDNS-Host-Kandidat (e2e-Test, real erzeugt) | 121 | 45×45 Module |
| Angebot mit 4 Kandidaten (mDNS, srflx, relay, IPv6; Unit-Test mit realistischem SDP) | 161 | 49×49 Module |
| Antwort mit 1 Kandidaten (Safari-artiges SDP, Unit-Test) | 104 | 41×41 Module |
| zum Vergleich: Beitritts-Link `https://…/?j=CODE.GEHEIMNIS` (ca. 65 Zeichen) | ~65 | 37×37 Module |

Nach einem Verbindungsabbruch können dieselben Sitzungen den Austausch wiederholen (`createOffer()` erneut);
die Sitzung wird dann fortgesetzt, nicht neu begonnen.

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
  3. Nach 5 s, danach alle 12 s — oder sofort, wenn der Client mit seinem `resume`-Token anfragt —: neue
     `RTCPeerConnection`, `hello {resume}` → `welcome` → `connected {resumed:true}`.
  4. Nach `reconnectWindowMs` (60 s): `disconnected {final:true}`. Der Host öffnet die Lobby wieder
     (derselbe Code, Gültigkeit verlängert), der Client schließt mit `timeout`.
- **Zuverlässige Nachrichten überleben Reconnects:** Jede Nachricht trägt eine Sequenznummer je Sender; unbestätigte
  Nachrichten werden nach der Wiederverbindung erneut gesendet, der Empfänger verwirft Doppelte. Während
  `reconnecting` wird gepuffert (Grenze 4000 Nachrichten / 8 Mio. Zeichen, danach endet die Sitzung).
  Nachrichten über ~5000 Zeichen werden fragmentiert.
- **Hintergrund:** Bei `visibilitychange → hidden` geht `pause {reason:'background'}` an den Partner (auch als
  `message`-Ereignis an die App). Bei der Rückkehr wird die Funkstille der Pausenzeit nicht gewertet und sofort
  geprüft bzw. neu verbunden.
- **Seitenneuladen** auf dem Client beendet dessen Sitzung; tritt er mit demselben Ticket wieder bei, ersetzt er den
  Platz, auf den der Host noch wartet (`disconnected {final:true, reason:'replaced'}`, dann neue Sitzung).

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
- Nach einem Reconnect `encoder.reset()` bzw. `resetSnapshotCodec()` aufrufen — dann ist sofort alles wieder voll.

Gemessen (Unit-Test, 121 Entitäten, davon 56 ständig bewegt): Ø 941 Byte je Snapshot, 1,01 Datagramme je Snapshot,
**18,4 kB/s bei 20 Hz**.

### 5.2 Eingaben (Client → Host)

12–24 Byte je Paket: neueste Eingabe plus die zwei davor (Redundanz), Stick 1/127, Tasten 15 Bit, Zielrichtung
1/256 Umdrehung. Der Empfänger liefert jede Sequenznummer genau einmal und in Reihenfolge; bis zu zwei
aufeinanderfolgende Paketverluste bleiben folgenlos.

### 5.3 Raum-Layouts

`WireRoomLayout`: Kachelfeld lauflängenkodiert (`[Anzahl][Kachel]`) und base64, der Rest als JSON über Kanal `r`.

### 5.4 Interpolation und Prediction

- **`SnapshotInterpolator`** — derselbe für Host und Client. Jede Entität hat eine eigene kurze Historie; daher können
  Teil-Snapshots direkt eingespeist werden. Lineare Interpolation, Winkel über den kürzeren Bogen, Teleports
  (> 4 m bzw. > 60 m/s) springen, Geschwindigkeitsschätzung, `animSeq → animTime`, `isNew`, `removed`, gepoolte
  `ViewEntity`-Objekte. Host: Verzögerung ein Sim-Tick. Client: Verzögerung ≈ 2 Snapshot-Intervalle + 2 × Jitter
  (höchstens 350 ms), Uhrenabgleich gegen die Host-Zeit, höchstens 100 ms Extrapolation, danach Stillstand.
- **`MovePredictor`** — die eigene Figur reagiert sofort (`stepMovement` wie auf dem Host, mit den quantisierten
  Eingaben). Bei jedem Snapshot Abgleich über `ackSeq`: unter 2 cm nichts, bis 25 cm sanftes Nachziehen, darüber
  Zurückspulen und erneutes Anwenden der offenen Eingaben, Darstellung über ~100 ms überblendet, ab 3 m Sprung.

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

  Achtung: Die Datei ist öffentlich. Zugangsdaten darin kann jeder lesen und das Kontingent verbrauchen.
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

## 10. Tests

```bash
npx tsc --noEmit -p tsconfig.net.json          # Typprüfung des Bereichs
npx vitest run tests/unit/net tests/multiplayer # Unit- und Sitzungstests (Node)
node tests/e2e/net/run.mjs                      # echte WebRTC-Tests in Chromium (startet Vite + lokalen Broker selbst)
node tests/e2e/net/run.mjs --no-mdns            # dasselbe mit echten statt mDNS-Adressen
```

Einzelne e2e-Szenarien: `local.mjs`, `mqtt.mjs`, `manual.mjs`, `scanner.mjs`. Von Hand: `npm run dev`, dann
`/net-harness.html` in zwei Tabs (lokal) oder auf zwei Geräten (MQTT-Broker-Adresse eintragen).

## 11. Was ist geprüft — und was nicht

**Geprüft (automatisiert, nur lokal: Node 22 und Chromium 158 headless auf Linux, ohne Internetzugang):**

| Bereich | Wie |
|---|---|
| Ticket, Krypto, MQTT-Pakete, Codecs, RLE, Interpolator, Predictor, Zuverlässigkeitsschicht, Monitor, Konfiguration, SDP-Packen, QR-Erzeugung | Vitest |
| MQTT-Client und -Signalisierung gegen einen aedes-Broker im selben Prozess (WebSocket): Retained, Will, Reconnect, zwei Broker parallel mit Duplikat-Filter, Ausfall eines Brokers, falscher Code, abgelaufen, nicht erreichbar | Vitest |
| Sitzungslogik (Handshake, Lobby, Bestätigung, Versionskonflikt, voll, Reconnect-Leiter, Warteschlange, Zeitfenster, bye, Ersetzen nach Neuladen) mit echter lokaler Signalisierung und **Test-Attrappe statt WebRTC** | Vitest (`tests/multiplayer`) |
| Echte `RTCPeerConnection` zwischen zwei Seiten / zwei Browser-Kontexten: lokale Signalisierung, MQTT über lokalen Broker, Offline-Handshake mit zurückgebautem SDP; beide Kanäle, 240 000-Zeichen-Nachricht, Rückstau-Erkennung, gemessene RTT, ICE-Neustart über die Signalisierung, Wiederverbindung nach hart geschlossener Verbindung auf jeder Seite, Versionskonflikt, abgelaufenes Ticket, falscher Code, Code-Beitritt mit Bestätigung, volle Lobby, nicht erreichbarer Broker | Playwright (`tests/e2e/net`) |
| QR-Scanner mit Chromiums Kamera-Attrappe (Video mit QR-Code): Erkennung über jsQR, Freigabe der Kamera, fehlende Kamera | Playwright |

**Nicht geprüft — braucht echte Geräte bzw. Internet:**

- **Zwei echte Smartphones im selben WLAN** (das eigentliche Ziel) und überhaupt jede Verbindung über mehr als
  die Loopback-Schnittstelle eines Rechners.
- **iOS Safari / WebKit** insgesamt: Verbindungsaufbau, das zurückgebaute SDP des Offline-Modus, mDNS zwischen zwei
  Geräten, Verhalten im Hintergrund, Kamera-Scanner auf dem iPhone. Ebenso Firefox.
- **Die öffentlichen MQTT-Broker:** Erreichbarkeit, Retained- und Will-Verhalten, Drosselung, Verbindungsgrenzen.
  Die Umgebung hatte keinen Zugang; getestet wurde nur gegen aedes.
- **STUN** (Weg `srflx`), **TURN** (Weg `relay`) und die TURN-Anleitung.
- **Echter Netzausfall** (WLAN weg, Funkloch): Der Weg „ICE meldet `disconnected` → Neustart → wieder da" wurde nur
  in Teilen geprüft — der ICE-Neustart selbst (echt, in Chromium) und der Ausfall (mit Test-Attrappe), nicht beides
  zusammen auf echter Hardware.
- **Kamera verweigert:** Headless-Chromium kann die Ablehnung nicht erzeugen (es meldet „Not supported"); die
  Zuordnung `NotAllowedError → camera_denied` ist nur per Unit-Test mit nachgebildetem `getUserMedia` belegt.
  Der `BarcodeDetector`-Pfad (Chrome auf Android) lief nie.
- **Zusammenspiel mit der echten Simulation** (Prediction gegen `GameSim`, Bandbreite im echten Spiel), lange
  Sitzungen, schwaches WLAN.

Checkliste für den ersten Zwei-Handy-Test: (1) Lobby per QR, Weg `host`, 4 Balken; (2) Code tippen + bestätigen;
(3) Offline-QR im Flugmodus mit WLAN; (4) ein Handy 10 s in den Hintergrund → Wiederverbindung; (5) WLAN am Client
kurz aus/an; (6) Gast-WLAN → erwartetes `ice_failed`, danach mit TURN → `relay`; (7) Seite neu laden und wieder beitreten.
