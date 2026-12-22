# Architektur

## Leitidee

Eine **autoritative, reine Simulation** (`src/sim`) läuft auf dem Host-Gerät mit festem 60-Hz-Takt. Alles, was
gezeigt wird, entsteht aus drei Datenströmen der Simulation — unabhängig davon, ob das Gerät Solo, Host oder
Client ist:

```
Eingaben/Kommandos ─► GameSim.step() ─┬─► Snapshot (Entitäten, 60 Hz lokal / 20 Hz Netz) ─► Interpolator ─► FrameView ─► Renderer
                                      ├─► SimEvent[] (Treffer, VFX, Loot, Fortschritt)     ─► Renderer / Audio / HUD / Meta
                                      ├─► RunState (langsam, rev-gezählt)                  ─► HUD / Menüs
                                      └─► PlayerHud (pro Spieler)                          ─► HUD
```

Der Host speist seine eigenen Snapshots in **denselben** Interpolator wie der Client die dekodierten
Netz-Snapshots. Es gibt genau einen Darstellungsweg — was der Host sieht, sieht der Client.

## Module und Verträge

| Modul | Vertrag | Verantwortung |
|---|---|---|
| `shared` | – | ids, Mathe, seeded RNG, Emitter, Icon-Vokabular |
| `data` | `data/types.ts`, `data/registry.ts` | Definitionstypen + Registry; Inhalte in `data/content/**` |
| `sim` | `sim/api.ts` | Welt, Kollision, Stats/Build-Kompilierung, Schaden, Status, Trigger/Effekte, Fähigkeiten, KI, Bosse, Räume, Expedition, Koop-Systeme |
| `meta` | (Funktionen, siehe `docs/GAME_DESIGN.md`) | Loot-Generator, Inventar, Talente, Crafting, Hub, Quests, Erfolge, Kampagnen-Merge |
| `save` | `save/schema.ts`, `ProfileStore` in `app/api.ts` | IndexedDB, Versionierung, Migration, Backup |
| `net` | `net/api.ts` | Signalisierung (MQTT / manuell-QR / lokal), WebRTC, Lobby, Protokoll, Snapshot-Codec, Interpolation, Prediction, Reconnect |
| `render` | `render/api.ts` | Renderer-Pipeline, ModelKit (prozedurale Rigs), Umgebungen je Gebiet, Partikel/VFX, Telegraphs, Qualität |
| `audio` | `audio/api.ts` | Event-Bus mit Manifest; bis Phase 8 stumm/Platzhalter |
| `input` | `PlayerInput`/`PlayerCommand` | Touch, Tastatur, Gamepad → Eingaben |
| `ui` | `app/api.ts` (`AppContext`, `GameClient`) | Menüs, HUD, Lobby, Skilltree, Inventar … (Vanilla TS + CSS) |
| `perf` | `render/api.ts` (`RenderStats`) | Monitor, Benchmark, Auto-Profil, dynamische Qualität |
| `app` | `app/api.ts` | Bootstrap, Game Loop, Session-Controller, Verdrahtung |

## Zentrale Entscheidungen (ADR-Kurzform)

1. **Vanilla TS statt UI-Framework.** HUD-Updates müssen ohne Re-Render-Kaskaden laufen; Menüs sind klassische
   Screens. Spart Bundle-Größe und vermeidet Framework-Overhead im Kampf.
2. **Sim getrennt von Darstellung, ein Darstellungsweg.** Testbar in Node (Vitest), Host/Client-Parität per Konstruktion.
3. **Host-autoritatives P2P über WebRTC-DataChannels.** Kanal `r` (reliable/ordered, JSON) für Lobby, Kommandos,
   Events, Layouts, Grants; Kanal `u` (unreliable/unordered, binär) für Snapshots (20 Hz) und Eingaben (30 Hz).
   Client-Prediction nur für die eigene Bewegung/Dash, Reconciliation über `ackSeq`.
   Keine Übergabe des Hosts und keine gespeicherte Expedition: Fällt der Host aus, endet der Lauf (`NETWORKING.md`, 4.1).
4. **Raum-Layouts werden übertragen, nicht deterministisch nachgerechnet** (JS-Engines unterscheiden sich bei
   `Math.sin` & Co. → kein Lockstep, kein Determinismus-Zwang zwischen Geräten).
5. **Signalisierung ohne eigenen Server:** öffentlicher MQTT-Broker über WSS als Rendezvous (verschlüsselte
   SDP/ICE-Nachrichten, Schlüssel aus Lobby-Geheimnis), **Offline-Fallback per Zwei-Wege-QR** (SDP direkt im QR,
   kein Dienst nötig), `local` (BroadcastChannel) für Entwicklung und automatisierte Tests. Details: `NETWORKING.md`.
6. **Prozedurale Assets statt externer Modelle.** Charaktere/Gegner sind datengetriebene „ModelRecipes" (Archetyp +
   Teile + Palette), zu **einem SkinnedMesh pro Figur** gebacken (1 Draw Call), Animationen sind prozedurale
   Clip-Daten. Umgebungen entstehen aus instanzierten Gebiets-Kits. Kein Lizenzrisiko, winzige Downloadgröße,
   konsistenter Stil, beliebig erweiterbar. Details: `ART_DIRECTION.md`.
7. **Ein Modifikator-System für alles.** Talente, Items, Sets, Artefakte, Segen, Koop-Talente, Hub-Boni und
   Expeditions-Modifikatoren sind `ModBundle`s (Stats, Ability-Mods, Trigger, Flags). Die Sim kompiliert sie zu
   einem Build. Neue Mechaniken = neue Daten oder ein kleines Skript.
8. **Fortschritt:** Jedes Gerät besitzt sein Profil. Geteilter Kampagnenfortschritt wird beim Sitzungsstart
   gemergt (Vereinigung/Maximum) und während der Sitzung über `progress`-/`grant`-Events auf beiden Geräten
   fortgeschrieben. Grants tragen eine `gid` gegen Doppelvergabe (auch nach Reconnect).
9. **Loot:** Drops sind geteilte Weltobjekte; Gold/Material/Scherben erhalten beide, Ausrüstung wird pro Spieler
   für dessen Klasse gewürfelt (kein Loot-Streit, keine Duplikate).
10. **Audio erst am Ende:** Gameplay kennt nur Event-ids; das Manifest ist bis Phase 8 leer.

## Game Loop (App)

```
requestAnimationFrame(t):
  dt = clamp(t - last)
  input.sample() -> client.setInput()
  frame = client.update(dt)        # host/solo: Akkumulator -> sim.step()×n -> Snapshot -> Interpolator (+ Netz senden)
                                   # client: Netz-Snapshots -> Interpolator (+ Prediction der eigenen Figur)
  for e of events: renderer.handleEvent(e); audio…; hud…
  renderer.render(frame, dt)
  hud.update(client.hud, client.run)   # nur geänderte DOM-Knoten
  perf.sample()
```

## Verzeichnis-Eigentum bei paralleler Entwicklung

Agenten bearbeiten nur ihre Verzeichnisse (siehe `docs/AGENTS.md`); Verträge ändert nur der Lead. Inhalte werden
über `src/data/content/index.ts` registriert (eine Importzeile pro Modul).
