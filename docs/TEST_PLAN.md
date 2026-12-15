# Testplan

## Ebenen

| Ebene | Werkzeug | Ort | Inhalt |
|---|---|---|---|
| Unit | Vitest (Node) | `tests/unit/<bereich>` | Schaden, Stats/Build, Status, Trigger, Fähigkeiten, Talente, Loot, Inventar, Crafting, Quests, Kampagnen-Merge, Save/Migration, Protokoll-Codec, Interpolation, Prediction, Generatoren, Karten, KI, Bossphasen |
| Daten | Vitest | `tests/unit/data` | Querverweise aller Registries, Skript-ids, Icons, Story-Flags, Texthygiene |
| Integration | Vitest | `tests/integration` | Bot-Durchläufe ganzer Expeditionen (solo/duo), Host↔Client über In-Memory-Link, Fortschritts-/Grant-Fluss in Profile |
| Multiplayer | Vitest + Playwright | `tests/multiplayer`, `tests/e2e/net` | MQTT-Client gegen lokalen Broker, echte WebRTC-Verbindung zwischen zwei Browser-Kontexten, Reconnect, Versionskonflikt, abgelaufene Codes |
| Performance | Vitest + Benchmark-Szene | `tests/performance`, In-App-Leistungstest | Sim-Schrittzeit, Encode/Decode-Zeit, Bandbreite; Renderlast über den Leistungstest |
| E2E | Playwright (Chromium, Touch-Emulation 852×393@3x) | `tests/e2e` | Menüfluss, Lobby, Solo-Expedition, Host+Client-Expedition, Screenshots |

## Was automatisiert NICHT prüfbar ist (Gerätetest durch den Nutzer)

Aus der Entwicklungsumgebung sind weder echte Smartphones noch iOS Safari noch öffentliche Signalisierungsdienste
erreichbar. Diese Punkte gelten bis zum Gerätetest als **ungeprüft**:

1. Verbindung zweier Smartphones im selben WLAN über QR-Code (MQTT-Signalisierung) und über den Offline-QR-Modus.
2. Kamera-Scanner in iOS Safari / Android Chrome (Berechtigungsdialog, Rückkamera, Stoppen der Kamera).
3. PWA-Installation („Zum Home-Bildschirm"), Vollbild, Offline-Start, Update-Hinweis.
4. Touch-Ergonomie, Multi-Touch, Haptik (Android), Safe-Area auf Geräten mit Notch.
5. Bildrate/Temperaturverhalten (Leistungstest in den Einstellungen), 120 Hz auf ProMotion-Geräten.
6. Verhalten bei App-Wechsel/Hintergrund, Sperrbildschirm, Verbindungsabbruch und Wiederverbindung.
7. Audio-Freischaltung per Tipp (iOS), Lautstärkeregler — relevant ab Phase 8.

Die Schritt-für-Schritt-Checkliste für den Zwei-Geräte-Test steht in `docs/NETWORKING.md`.

## Ergebnisse

(wird vom Lead nach jeder Phase ergänzt)
