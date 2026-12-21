# Audio-System (Event-Bus, Director, Katalog)

Stand: Systeme fertig, **keine Audiodateien** (bewusst — Musik, Stimmen und SFX entstehen erst in der letzten
Projektphase). `public/audio/manifest.json` ist ein leeres Array; jeder Aufruf ist ein stiller No-op, der in
`missingEvents()` protokolliert wird. Mit `AudioSettings.placeholderTones` erklingt stattdessen ein kurzer
synthetischer Ton pro Kategorie (Tonhöhe/Klangfarbe aus dem Hash der Event-id).

Gameplay-, UI- und Sim-Code kennen **nur Event-ids**, nie Dateien. Vertrag: `src/audio/api.ts`.

## Module (`src/audio/`)

| Datei | Inhalt |
|---|---|
| `index.ts` | Öffentlicher Einstieg (Re-Exports) |
| `bus.ts` | `createAudioBus(options?)` → `WebAudioBus` (implementiert `AudioBus` + `register`, `preload`, `stats`, `dispose` …) |
| `graph.ts` | Mischpult: master → music / sfx / voice / ambient / ui; music → musicDuck → (musicBase, musicOverlay); ambient → ambientDuck; optionaler Limiter |
| `buffers.ts` | Buffer-Cache: Laden + Dekodieren bei Bedarf, In-flight-Deduplizierung, LRU, Byte-Budget (Standard 32 MB), Musik max. 2 dekodiert (aktuell + nächster), Fehl-URLs 30 s gesperrt |
| `oneshot.ts` | One-Shots: Dateivariation ohne direkte Wiederholung, Pitch-Varianz, Stereo-Panning + Distanzdämpfung relativ zu `setListener`, Polyphonie pro Event (älteste ersetzt) und global (leiseste fliegt / neue wird verworfen, wenn sie die leiseste ist) |
| `loops.ts` | Loop-Kanäle (Musik-Basis, Overlay, Ambience): Crossfades, `loopStart`/`loopEnd`, `loop: false` für Stinger |
| `speech.ts` | Sprachzeilen: Ducking von Musik/Ambience, Pacing-Promise über `fallbackSeconds`, Sicherheits-Timer |
| `placeholder.ts` | Entwicklungs-Platzhaltertöne |
| `manifest.ts` | Manifest-Parser (tolerant), URL-Auflösung |
| `conventions.ts` | **Einzige Stelle**, an der Event-ids aus Spieldaten abgeleitet werden (Director und Katalog nutzen dieselben Funktionen) |
| `director.ts`, `director_music.ts` | `createAudioDirector(bus)`: SimEvents / RunState → Event-ids, Fallback-Ketten, Rate-Limiting |
| `limiter.ts`, `fallbacks.ts` | Rate-Limiter (pro id + Token-Bucket pro Gruppe), Rückwärtsindex Content-id → generischer Fallback |
| `ui.ts` | `uiSound('confirm')` für UI-Module, `bindUiSounds(bus)` |
| `catalog.ts`, `catalog_content.ts`, `briefs.ts` | `collectAudioEvents()` / `collectAudioCatalog()` / `catalogCoverage()` — Asset-Plan aus den Registries |

## Verdrahtung (App)

```ts
import { createAudioBus, createAudioDirector, uiSound } from './audio';

const bus = createAudioBus({ log: (m, d) => console.debug(m, d) });
void bus.init(import.meta.env.BASE_URL);      // lädt <base>audio/manifest.json, 404 = still
bus.register(DB.audio.all());                 // optional: AudioEventDefs aus dem Content
bus.setVolumes(profile.settings.audio);       // auch vor dem Unlock erlaubt
const director = createAudioDirector(bus);    // bindet uiSound() an diesen Bus

// im ersten Tap (z. B. „Spielen“): optional, der Bus hört selbst auf Gesten
void bus.unlock();

director.setScene('main_menu');               // Menüs ohne RunState
// pro Frame im Spiel:
for (const e of frameEvents) director.handleEvent(e);
director.handleRun(client.run);               // Early-out bei unverändertem run.rev
director.update(dt, localPlayer.x, localPlayer.y);
director.setLocalPlayer(localIndex, localEnt, partnerEnt);
director.cue('level_up');                     // Dinge außerhalb des SimEvent-Stroms
```

`init(baseUrl)` akzeptiert die App-Basis (`./`, `/RogueDuo/`), das Audio-Verzeichnis (`./audio/`) oder die
Manifest-URL selbst. Dateipfade im Manifest sind relativ zu `public/audio/`; absolute URLs und `/…` bleiben unverändert.

## Namenskonventionen

Alle ids ASCII, klein, `_`-getrennt; das Präfix bestimmt die Kategorie (`categoryOf`):
`music_`, `ambient_`, `sfx_`, `ui_`, `voice_`.

| Bereich | id (spezifisch → Fallback) |
|---|---|
| Menü-Szenen | `music_<scene>` → `music_main_menu` (z. B. `music_main_menu`, `music_credits`) |
| Hub / Training | `music_hub`, `ambient_hub`; `music_training` → `music_hub` |
| Gebiet erkunden | `RegionDef.music.explore` → `music_<regionId>` |
| Kampf-Overlay | `RegionDef.music.combat` → `music_combat_<regionId>` → `music_combat` |
| Elite-/Miniboss-Raum | `RegionDef.music.elite` → `music_elite` → Kampf-Kette |
| Boss | `BossPhaseDef.music` → `music_boss_<slug>_p<n>` → `music_boss_phase_<n>` → `music_boss` (`slug`: `boss_malgrath` → `malgrath`, `xx_mb_name` → `name`; n 1-basiert) |
| Storyraum | `music_story` → Erkundung |
| Ergebnis | `music_victory`, `music_defeat` |
| Ambience | `RegionDef.ambience` → `ambient_<regionId>` |
| Treffer | `AbilityDef.audio.impact` → `sfx_hit_<dtype>[_crit]` → `sfx_hit_crit` → `sfx_hit`; Schild: `sfx_hit_shield` |
| Wirken | `AbilityDef.audio.cast` (kommt als Sim-`sfx`-Event) → `sfx_cast_<abilityId>` → `sfx_dash` (Dash) / `sfx_cast_<dtype>` → `sfx_cast` |
| Gegner | `EnemyDef.audio.death` → `sfx_<enemyId>_death` → `sfx_enemy_death[_elite / _boss]`; Aggro analog `sfx_<enemyId>_aggro` → `sfx_enemy_aggro`; Angriffe `EnemyAttackDef.audio` → `sfx_enemy_attack` |
| Status | `StatusDef.audio` → `sfx_status_<statusId>` → `sfx_status_<dot|debuff|cc|buff>` |
| Koop | `SynergyDef.audio` → `sfx_synergy_<id>` → `sfx_synergy`; `sfx_soul_<id>` → `sfx_soul_act`; `sfx_soul_resonance`; `sfx_player_downed` / `sfx_partner_downed`, `sfx_revive`, `sfx_ping`, `sfx_emote` |
| Beute | `sfx_pickup_gold|shards|health|soul|item|material|consumable|key`, `sfx_loot_<rarity>` (nur für den lokalen Spieler) |
| Welt | `sfx_room_enter`, `sfx_room_clear`, `sfx_wave_start`, `sfx_boss_appear`, `sfx_boss_phase`, `sfx_door_open`, `sfx_chest_open`, `sfx_shrine_activate`, `sfx_interact_<kind>` → `sfx_interact`, `sfx_env_<change>` → `sfx_env_change`, `sfx_spawn_<how>`, `sfx_miss_<reason>`, `sfx_announce_<style>`, `sfx_telegraph_danger|boss`, `sfx_hazard_warn|on` |
| Cues | `director.cue(name)`: `sfx_level_up`, `sfx_soul_rank_up`, `sfx_potion_drink`, `sfx_low_health`, `sfx_boon_pick`, `sfx_hub_upgrade`, `sfx_seal_restore`, diverse `ui_*` |
| UI | `ui_select`, `ui_confirm`, `ui_back`, `ui_error`, `ui_open`, `ui_close`, `ui_tab`, `ui_equip`, `ui_craft`, `ui_talent`, `ui_toggle`, `ui_slider`, `ui_purchase`, `ui_notify`, `ui_ready`, `ui_unready`, `ui_vote`, `ui_countdown`, `ui_dialog_open`, `ui_dialog_next`, `ui_quest_complete`, `ui_achievement`, `ui_levelup`, `ui_ult_ready`, `ui_partner_joined`, `ui_partner_left` |
| Stimmen | `DialogLine.voice`, `CutsceneStep line.voice`, `LoreDef.voice` (z. B. `voice_nharos_intro_01`) |

## Wie der Director entscheidet

- **Fallback-Ketten:** Jede Anfrage ist eine Liste (spezifisch zuerst). Gespielt wird die erste id mit Datei
  (`bus.has`). Hat keine eine Datei, wird die erste (kanonische) id angefragt — sie landet in `missingEvents()`.
  Ein teilweise produziertes Sound-Set liefert so sofort vollständiges Feedback.
- **Musik** (`director_music.ts`, reine Funktion `planMusic`), Priorität für die Basisspur:
  1. `phase` `results` / `failed` → `music_victory` / `music_defeat` (kein Overlay, keine Ambience)
  2. geskriptete Musik (Sim-Event `music`, Cutscene-Schritt) — gilt bis Raum-, Bossphasen- oder Szenenwechsel
  3. Boss aktiv (`RunState.boss`) → Boss-Kette der aktuellen Phase (kein Kampf-Overlay)
  4. Storyraum → `music_story`
  5. Szene: Menü / Hub / Training / Gebiet
- **Overlay:** nur in Gebieten, solange `phase === 'combat'` plus 1,5 s Haltezeit nach dem Kampf; Elite-/Miniboss-Räume
  nutzen die Elite-Kette. Der Bus senkt die Basisspur währenddessen ab (`baseLevel`, Standard 0,1) und blendet
  sie beim Ende wieder hoch.
- **Ambience:** geskriptetes `ambient_*` (Musik-Event mit Präfix `ambient_`) → Gebiets-Ambience.
- Die Musik-Entscheidung wird alle 2 s erneut angewandt (der Bus ignoriert gleiche ids), damit ein spät geladenes
  Manifest übernommen wird.
- **SFX-Rate-Limiting** (`limiter.ts`): pro id eine Mindestpause, pro Gruppe ein Token-Bucket (z. B. Treffer: 5
  pro 0,25 s). Verworfene Anfragen machen den nächsten angenommenen Klang der Gruppe bis zu 35 % lauter —
  30 gleichzeitige Treffer sind ein satter Schlag statt Rauschen. DoT-Ticks sind stumm (der Status-Klang steht dafür).
- Content-Sounds, die die Sim selbst als `{ t: 'sfx', id }` meldet (`AbilityDef.audio.cast`, Angriffe), spielt der
  Director nicht doppelt; fehlt deren Datei, nimmt er den generischen Fallback (`fallbacks.ts`).
- Kein Aufruf des Directors wirft; alle Pfade sind in `try/catch`.

## Manifest-Format (`public/audio/manifest.json`)

Array von `AudioEventDef` (oder `{ "version": 1, "events": [...] }`). Pflicht: `id`, `files`. Unbekannte
Kategorien werden aus dem Präfix abgeleitet, kaputte Einträge übersprungen (`bus.manifestProblems()`).

```json
[
  { "id": "music_hub", "category": "music", "files": ["music/hub.ogg"], "brief": "", "volume": 0.8,
    "loop": true, "loopStart": 4.25, "loopEnd": 96.0 },
  { "id": "music_combat_abgrund", "category": "music", "files": ["music/combat_abgrund.ogg"], "brief": "",
    "loop": true, "baseLevel": 0.15 },
  { "id": "music_victory", "category": "music", "files": ["music/victory.ogg"], "brief": "", "loop": false },
  { "id": "sfx_hit_fire", "category": "sfx", "files": ["sfx/hit_fire_1.ogg", "sfx/hit_fire_2.ogg", "sfx/hit_fire_3.ogg"],
    "brief": "", "volume": 0.9, "pitchVar": 0.06, "maxVoices": 4, "range": 20 },
  { "id": "ui_confirm", "category": "ui", "files": ["sfx/ui_confirm.ogg"], "brief": "" },
  { "id": "voice_nharos_intro_01", "category": "voice", "files": ["voices/nharos_intro_01.m4a"], "brief": "",
    "text": "…", "voiceProfile": "nharos" }
]
```

Zusatzfelder nur für den Bus (`ManifestEvent`): `maxVoices` (1–16; Standard sfx 4, ui 2), `pitchVar` (0–0,5),
`cooldown` (s), `range` (m, Standard 24), `priority` (−10…10, ui 1), `baseLevel` (Overlays: Pegel der Basisspur).
`loopStart`/`loopEnd` in Sekunden: Intro einmal, danach Schleife zwischen den Marken; ohne `loopEnd` läuft die
Schleife bis zum Dateiende.

## Dateien später hinzufügen (Audiophase)

1. Asset-Plan erzeugen: `collectAudioEvents()` liefert alle ids mit deutschem Produktions-Brief (Stimmen mit
   Text und `voiceProfile`) und ist zugleich ein gültiges Manifest-Gerüst; `collectAudioCatalog()` ergänzt
   `tier` (`core` = generische Fallbacks, zuerst produzieren), `fallback` und `sources`. Mit dem aktuellen Content:
   2554 Einträge (Musik 62, Ambience 12, SFX 343, UI 26, Stimmen 2111). Zum Exportieren z. B. in der Dev-Konsole
   `JSON.stringify(collectAudioEvents(), null, 2)` oder in einem Vitest-Skript.
2. Dateien nach `public/audio/{music,ambient,sfx,voices}/` legen (Empfehlung: AAC `.m4a` für iOS-Kompatibilität;
   Ogg/Opus wird von älterem Safari nicht dekodiert — ggf. beide Formate und das passende ins Manifest).
3. Einträge mit `files` ins Manifest übernehmen. Kein Code ändert sich; Fallback-Ketten wählen die neue Datei
   automatisch.
4. Kontrolle: `catalogCoverage(id => bus.has(id), bus.missingEvents())` zeigt fehlende `core`-/`specific`-Events
   und ids, die zur Laufzeit angefragt, aber nicht katalogisiert wurden (hartkodierte Skript-ids).
5. Musik: alle Phasen eines Bosses in derselben Tonart; Overlays in Tonart/Tempo der Gebietsmusik; Loop-Marken setzen.
6. Speicher: dekodierte Musik ist groß (2 min Stereo ≈ 42 MB PCM); der Cache hält max. 2 Musikbuffer, SFX/Stimmen
   teilen sich 32 MB (Optionen `maxMusicBuffers`, `bufferBudgetBytes`).

## iOS-/Browser-Hinweise

- Der `AudioContext` wird erst in der ersten Geste erzeugt (`unlock()` oder der eingebaute Listener auf
  `pointerup`/`touchend`/`mousedown`/`keydown`/`click`, capture + passive). `resume()` wird synchron in der
  Geste aufgerufen, zusätzlich startet ein 1-Sample-Stillbuffer (klassischer iOS-Unlock).
- `unlock()` blockiert nie: lehnt der Browser ab oder bleibt `resume()` hängen, löst das Promise nach 800 ms auf.
- iOS-Zustand `interrupted` (Anruf, Siri, andere App) und vom System suspendierte Kontexte: automatischer
  `resume()`-Versuch bei `statechange`, sonst bei der nächsten Geste; bei `visibilitychange` (Rückkehr in den
  Vordergrund) erneut sofort und nach 300 ms.
- `muteInBackground`: im Hintergrund wird der Kontext suspendiert, bei Rückkehr fortgesetzt.
  `suspend()`/`resume()` sind davon unabhängig (App-Pause).
- Der Stummschalter des iPhones schaltet Web Audio stumm (Systemverhalten, nicht beeinflussbar ohne
  `navigator.audioSession`, das hier nicht genutzt wird).
- Musik, Overlay und Ambience, die vor dem Unlock oder vor dem Manifest angefragt werden, werden gemerkt und starten
  sobald möglich; One-Shots vor dem Unlock werden verworfen (kein Nachholen alter Klänge).
- Stimmen: `voice(id, fallbackSeconds)` löst nach Ende der Datei auf; ohne Datei, vor dem Unlock, bei Ladefehler
  oder suspendiertem Kontext nach `fallbackSeconds` (Dialog-Tempo ohne Vertonung). Eine neue Zeile beendet die vorige.

## Tests

`npx vitest run tests/unit/audio` — Fake-AudioContext unter `tests/unit/audio/helpers/fakeAudio.ts`:
Unlock/iOS-Zustände, Lautstärke-Routing, fehlende Events, Polyphonie, Buffer-Cache/LRU, Musik/Overlay/Ambience,
Stimmen-Pacing, Director-Zustandsfolge (Menü → Hub → Gebiet → Kampf → Clear → Elite → Bossphasen → Sieg),
Fallback-Ketten, Rate-Limiting, Katalog auf Fixture-Content und auf dem echten Content.
