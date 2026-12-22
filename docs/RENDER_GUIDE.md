# Render Guide

Leitfaden für alle, die auf dem Renderer-Kern aufbauen (Modelle, Umgebungen, VFX, Performance-Tooling).
Vertrag: `src/render/api.ts`. Einstieg: `createGameRenderer(canvas, { quality })` aus `src/render/index.ts` — dort
ist auch die komplette Erweiterungs-API re-exportiert. Art Direction: `docs/ART_DIRECTION.md` (verbindlich).
**Stil und Gestaltungsregeln (Formen, Farben, Licht, Rezepte je Gebiet): `docs/lookdev/A/LOOK.md`.** Dieses Dokument beschreibt
nur die Schnittstellen.

## 1. Architektur

```
src/render/
  index.ts            createGameRenderer + Re-Exports der Erweiterungs-API
  quality.ts          QUALITY_PRESETS (low/medium/high/ultra), sanitizeQuality, dynamicScaleRange
  visualIds.ts        Visual-id-Grammatik (parse*, VisualRegistry, ELEMENT_COLORS, ART)
  core/renderer.ts    GameRenderer-Implementierung, Frame-Ablauf, Event-Routing
  ink/                Tusche-Shader (glsl.ts: Figur, Requisite, hohe Requisite, Boden) + geteilte Uniforms (shared.ts)
  core/post.ts        HDR-Ziel + Tiefe → Bloom (Dual-Filter) → EIN Composite-Pass (FXAA, Tonemap, Grading, Tuschekontur, Vignette)
  core/dynres.ts      Dynamische Auflösung (reine Logik, getestet)
  core/stats.ts       RenderStats (Frame-Zeiten, CPU, GPU-Timer-Query, Draw Calls)
  lighting/           LightProfile je Szene/Theme/Variante, LightRig (Key + Schatten, Hemi, Rim, Punktlicht-Pool)
  camera/cameraRig.ts CameraControl (Follow, Partner-Framing, Cutscene, Shake, Projektion)
  models/             ModelKit: Typen, Rig, Primitive, sculpt (rbox/loft/shell), anatomy (arm/leg/tufts…), Builder, Material, Registry, Waffen, Rezepte
  anim/               Clips als Daten, Sampler, Clip-Sets, Animator
  entities/           Entity-Layer (Aktoren, Projektile, Zonen, Pickups, Statics), Batches, Overlays
  env/                Umgebungs-Registry, Default-Kit, Prop-/Interactable-Visuals, Atmosphäre
  env/ink/            InkEnvironment (RegionLook), Böschung, Bepflanzung, räumliche Chunks
  env/ground/         Boden-Maler: Striche, Pflaster, Sonderkacheln; Einstieg env/inkGround.ts
  env/kits/           ein Ordner je Gebiet (fluesterwald = Referenz), hub, training, shared; generic (Szenen ohne eigenen Look)
  vfx/                VFX-Registry, VFX-Layer, Telegraphs (system.ts), gezeichnete Pulse (inkPulses.ts)
  portrait/studio.ts  createPortrait (geteiltes Offscreen-Ziel, kein zweiter Kontext)
  harness/            Dev-Harness (render-harness.html)
```

**Koordinaten:** Sim `(x, y, z=Höhe)` → Three `(x, z, y)`. Kamera steht südlich des Fokus, Bildschirm-oben = Sim −y,
`camera.yaw` = 0. Sim-Blickwinkel `facing` (0 = +x) → Three-Yaw `π/2 − facing`.
**Modellraum:** +Y oben, +Z vorn (Blickrichtung), +X = LINKS der Figur.

**Frame (`render(frame, dt)`):** dynamische Auflösung → Kamera → Entity-Layer (Visuals schieben Instanzen in die
geteilten Batches) → VFX (Layer, Telegraphs, Pulse) → Batches schließen → Umgebung → Licht (Schatten-Fit,
Punktlicht-Pool) → Szene ins HDR-Ziel → Bloom + Composite auf den Canvas.

**Pipeline:** HDR-Ziel `RGBA16F` (Fallback `SRGB8_ALPHA8`, wenn Float-Rendertargets fehlen). Dynamische Auflösung
ändert nur den Viewport im fest allokierten Ziel (keine Reallokation, kein Flackern), Schritte 0,05, schnelles
Absenken / langsames Anheben mit Sperrfrist. Der Composite-Pass macht Tonemapping (ACES-Fit) und sRGB selbst —
`renderer.outputColorSpace` ist linear, `toneMapping` aus, damit es von jedem Material nur EINE Programmvariante gibt.
Kontextverlust: Rendern pausiert, nach `webglcontextrestored` werden Größen/Qualität neu angewendet (im Smoke-Test
geprüft).

## 2. ModelKit — Rezepte schreiben

Ein `ModelRecipe` (`models/types.ts`) ist reine Daten: Archetyp (Skelett) + Proportionen + Teile + Palette.
Der Builder erzeugt daraus **ein** `SkinnedMesh` (starre Ein-Knochen-Bindung, Normalen nach Kantenwinkel, Vertexfarben;
`aFx` = Emissive, Glanz, Material-id, Grat/Vertiefung). Templates werden pro Rezept (+ Waffenvariante) gecacht, Instanzen teilen die Geometrie.

Registrieren: `registerModelRecipe('fw_borkenwaechter', recipe)` in einer Datei unter `models/recipes/` und diese in
`models/index.ts` importieren. Modell-id = `EnemyDef.model` / `ClassDef.model` / `SummonDef.model` / `NpcDef.model`.
Unbekannte ids stürzen nie ab: `inferArchetype` (Schlüsselwörter wie wolf/geist/spinne/golem …, sonst
Kategorie-Hinweis) + Gebietspalette aus dem Präfix (`REGION_PALETTES`) ergeben ein Stand-in.

### Archetypen und Knochen

| Archetyp | Knochen (Basis) |
|---|---|
| `humanoid`, `heavy`, `construct` | root hips spine chest neck head · upperarm/forearm/hand `_L/_R` · thigh/shin/foot `_L/_R` |
| `floater` | root hips chest neck head · Arme wie humanoid · tail_0..2 (Federkette) |
| `quadruped` | root body hips chest neck head jaw · leg_F{L,R}_{0,1,2} · leg_B{L,R}_{0,1,2} · tail_0..2 |
| `serpent` | root body spine_0 spine_1 neck head jaw · tail_0..3 |
| `insectoid` | root body abdomen head mandible_L/R · leg_{L,R}{0,1,2}_{0,1} |
| `plant` | root stem_0..2 head jaw · vine_{L,R}_{0,1} |
| `blob` | root body core lobe_0..3 |
| `winged` | root body head · wing_{L,R}_{0,1} · leg_L/R · tail_0..1 |

Alle Ruhe-Rotationen sind Identität: die lokalen Achsen eines Teils sind in der Bindepose die Modellachsen.
Arme/Beine hängen entlang −Y. `proportions` verschiebt Gelenke (Schlüssel und Standardwerte: `models/rig.ts`,
z. B. `shoulderW`, `hipY`, `upperArm`). `scale` skaliert die Instanz (zusätzlich zu `EnemyDef.scale` und `SnapEntity.scale`).

### Teile (`PartDef`)

Gemeinsam: `bone`, `pos`, `rot` (Euler-Grad, X dann Y dann Z), `scale`, `color` (Palettenname `base | secondary |
metal | skin | accent | dark | bone` oder Hex), `shade`, `emissive` (0..1, leuchtet in der Akzentfarbe der Instanz),
`gloss`, `mat` (Oberfläche, siehe unten), `smooth` (Kantenwinkel, Standard 62°, 0 = facettiert), `noise` (organische
Unregelmäßigkeit), `mirror` (zweite Kopie gespiegelt am `_L/_R`-Gegenknochen), `onlyWeapons`.

| shape | Parameter | Hinweis |
|---|---|---|
| `box` | `size`, `taper` (Oberseite), `bevel` | facettierter Quader |
| `cyl` | `r`, `r2`, `h`, `sides` | konischer Zylinder entlang +Y |
| `sphere` | `r`, `detail` 0–2, `squash` | Ikosaeder |
| `crystal` | `r`, `h`, `sides`, `mid` | Doppelpyramide |
| `cone` | `r`, `h`, `sides` | Basis im Ursprung |
| `horn` | `r`, `len`, `curve`, `segs`, `tip` | startet entlang +Y, krümmt nach +Z |
| `lathe` | `profile [[r, y]…]`, `sides` | Rotationskörper (Roben, Vasen, Hüte) |
| `extrude` | `outline [[x, y]…]`, `depth`, `bevel` | Klingen, Schilde, Blätter (konkav erlaubt) |
| `torus` | `r`, `tube`, `arc` | Reife, Heiligenschein |
| `ribbon` | `chain`, `width`, `width2`, `jag` | Stoffbahn an einer Federkette (Umhang, Haar, Schal) |
| `chain` | `chain`, `link`, `shrink` | ein Teil pro Kettenknochen (Schwanz, Robenstufen) |
| `rbox` | `size`, `round`, `taper`, `bulge`, `segs` | gerundeter Quader; `segs: 0` = Fasenquader mit 44 Dreiecken (Mauerwerk) |
| `loft` | `path [[x, y, z, rx, rz?, twist?]…]`, `sides`, `subdiv`, `power`, `bones` | durchgehender Schlauch: Rümpfe, Glieder, Schnauzen, Stämme; `bones` bindet jede Station an einen Knochen |
| `shell` | `r`, `az`, `pol`, `thickness`, `segs`, `flare` | Teil-Ellipsoid: Pauldrons, Helme, Masken |
| `tris` | `tris`, `normals`, `tint` | rohe Dreiecke aus einem Generator (`env/kits/fluesterwald/growth.ts`) |

Bausteine in `models/anatomy.ts`: `torso()`, `arm()`, `leg()`, `boot()`, `tine()` (Horn, Dorn, Klaue entlang von
Punkten), `tufts()` (Reihen aus Fell-, Feder- oder Blattbüscheln), `arcPoints()`. Neue Figuren beginnen damit.

**Oberflächen (`mat`):** `cloth | leather | metal | bone | skin | crystal | stone | foliage | fur | wood | bark`. Ohne Angabe
aus dem Farbnamen abgeleitet (metal → metal, skin → skin, bone → bone, dark → leather, sonst cloth; Requisiten: metal →
stone, base/dark → wood, secondary → foliage). Wirkung je Oberfläche: LOOK.md §6. `bark` und matter `stone` bemoosen
im Shader, `foliage` an Requisiten wiegt im Wind.

`chains` fügt Federketten hinzu (Knochen `<name>_0…`, automatisch simuliert), `spinners` rotierende Zusatzknochen
(Runen, Seelenlichter). Helfer in `models/compose.ts`: `place()` (Gruppe mit gemeinsamer Transformation),
`radial()` (n Kopien im Kreis), `bladeOutline()`, `leafOutline()`.

### Waffen

`models/weapons.ts`: Waffen werden im „Waffenraum" (Griff im Ursprung, Waffe entlang +Y) gebaut und mit `inHand()` in
die Hand gesetzt (Hammergriff: Waffe zeigt bei hängendem Arm nach vorn; Clips drehen `hand_R`, +90° rx = Waffe in
Armverlängerung). `registerWeapon(family, () => HeldSet)`; Klassenrezepte nutzen `weapons: weaponSets(CLASS_WEAPONS.x)`.
`HeldSet.grip` wählt die Arm-Grundhaltung (`registerGripPose`): `onehand | twohand | staff | book | dual | polearm |
shield | crossbow | orb`. Stäbe stehen bewusst senkrecht — das ist die einzige Richtung, die nie in die Kameraachse fällt.
Die Waffenfamilie eines Spielers steht nicht im Snapshot: die App ruft `renderer.setPlayerAppearance(player, { weapon, tint })`.

### Durchgerechnetes Beispiel

```ts
import { radial } from '../compose';
import { registerModelRecipe } from '../registry';
import type { ModelRecipe } from '../types';

const borkenwaechter: ModelRecipe = {
  archetype: 'heavy',                                   // breites Skelett, erbt die Humanoid-Clips
  proportions: { shoulderW: 0.56 },
  palette: { base: 0x4a3a2a, secondary: 0x4c6b34, metal: 0x77705e, skin: 0x8b7450, accent: 0x35e8cc },
  scale: 1.1,
  anim: { tempo: 0.85, walkSpeed: 1.2, runSpeed: 3 },   // schwer: langsamere Clips, kürzere Schritte
  chains: [{ name: 'moss', bone: 'chest', pos: [0, 0.2, -0.3], dir: [0, -1, -0.2], segments: 2, segLen: 0.3 }],
  parts: [
    { shape: 'box', bone: 'chest', size: [0.8, 0.6, 0.5], pos: [0, 0.1, 0], taper: 1.2, bevel: 0.2 },
    { shape: 'crystal', bone: 'chest', r: 0.1, h: 0.24, pos: [0, 0.1, 0.27], color: 'accent', emissive: 1 },
    { shape: 'box', bone: 'head', size: [0.3, 0.28, 0.3], pos: [0, 0.1, 0], color: 'skin', bevel: 0.2 },
    { shape: 'box', bone: 'upperarm_L', size: [0.24, 0.46, 0.26], pos: [0, -0.2, 0], mirror: true },   // beide Arme
    { shape: 'box', bone: 'forearm_L', size: [0.28, 0.46, 0.3], pos: [0, -0.2, 0], color: 'secondary', mirror: true },
    { shape: 'box', bone: 'thigh_L', size: [0.26, 0.4, 0.28], pos: [0, -0.19, 0], mirror: true },
    { shape: 'box', bone: 'shin_L', size: [0.24, 0.34, 0.26], pos: [0, -0.17, 0], color: 'dark', mirror: true },
    ...radial({ shape: 'horn', bone: 'chest', r: 0.06, len: 0.4, curve: 40, color: 'dark' }, 5, 0.3,
              { y: 0.38, startDeg: 110, arcDeg: 140, tiltDeg: -50 }),                                 // Dornenkranz hinten
    { shape: 'ribbon', bone: '', chain: 'moss', width: 0.7, width2: 0.5, color: 'secondary', jag: 0.5 },
  ],
};
registerModelRecipe('fw_borkenwaechter', borkenwaechter);
```

Prüfen: `render-harness.html?scene=gallery&model=fw_borkenwaechter&anim=attack1&phase=0.4` (siehe §8). Regeln:
Silhouette zuerst (von oben, Handygröße), **eine** Akzentfarbe, Emissive sparsam (Augen, Kern, Waffe), < ~1 500
Dreiecke für Kleingegner, ≤ 3 500 für große (Test-Obergrenze 6 000, `boss_*` 8 500), `glow` 1,2–1,9. Das Beispiel oben zeigt
nur die Schnittstelle; für die Optik sind `recipes/classes.ts` und `recipes/fluesterwald.ts` die Vorlage.

## 3. Animation

Clips sind Daten (`ClipSrc` in `anim/clip.ts`): Tracks je Knochen mit Keys `[t, a, b, c, ease?]`
(`<bone>` = Rotation in Euler-Grad, `<bone>.p` = Positionsoffset, `<bone>.s` = Skalierung; Ease `lin|in|out|io|step|back`).
Vorzeichen: Gliedmaßen hängen nach −Y → `rx < 0` schwingt nach vorn; linker Arm `rz > 0` hebt seitlich; Rumpf
`rx > 0` beugt vor, `ry > 0` dreht nach links. Helfer: `osc()` (Sinus-Loop), `mirrorClip()`, `retime()`, `withTracks()`.

- **Clip-Sets:** `registerClipSet(name, clips, { base, alias })`. Auflösung je AnimId: eigener Clip → Alias → Basis-Set
  → `GENERIC_ALIASES` → `idle`. Jede der 32 `ANIM_IDS` ist für jeden Archetyp auflösbar (Test). Vollständig von Hand:
  `humanoid` (Basis von `heavy`, `construct`, Oberkörper von `floater`) und `quadruped`; die übrigen Archetypen haben
  die Kern-Clips (idle, walk, attack, cast, hit, stunned, death, spawn, burrow, spin) + Aliase.
  Ein Rezept wählt ein anderes Set über `anim.set`. Fehlende Knochen werden übersprungen (Sets sind teilbar).
- **Lokomotion:** idle ⊕ walk ⊕ run nach Bodengeschwindigkeit; die Zyklusphase läuft mit der zurückgelegten Strecke
  (`stride` = Meter pro Zyklus), rückwärts läuft der Zyklus rückwärts.
- **Aktionen:** Clip für `ViewEntity.anim`, Neustart bei `animSeq`-Wechsel, Zeit aus `animTime`. Zeitverzerrung:
  der `impact`-Marker des Clips landet exakt bei `animDur` (Wind-up der Sim), danach läuft der Clip natürlich weiter und
  blendet am Ende aus. Beinspuren (`thigh/shin/foot/leg_*`) werden beim Laufen ausgeblendet → Oberkörper-Aktionen im Lauf.
- **Übergänge:** jeder diskrete Wechsel blendet von einem Schnappschuss der letzten Pose (60–160 ms).
- **Additiv/prozedural:** Atmen, Neigen in Bewegung/Drehung, Treffer-Feder (`flinch`), Schweben (`anim.hover/bob`),
  Federketten, Spinner, Drehglättung. Tod: `death` wird gehalten, danach Dissolve; verschwundene tote Entities laufen
  als „Ghost" zu Ende. `Downed`: `downed`-Loop (schneller beim Kriechen). `freeze` friert die Pose ein.
- **LOD:** außerhalb des Bilds jeder 6., weit weg jeder 2. Frame; `low` halbiert generell (Spieler/Bosse immer voll).

## 4. Entity-Layer und Registries

| Entity | Quelle des Visuals | Erweiterung |
|---|---|---|
| Player / Enemy / Summon / Npc | `DB.*.byIndex(def).model` → ModelKit | `registerModelRecipe` |
| Projectile | `ProjectileDef.visual` | `registerProjectileVisual(idOderArchetyp, factory)` |
| Zone | `ZoneDef.visual` | `registerZoneVisual(idOderArchetyp, factory)` |
| Pickup | `PickupKind` | Default in `entities/defaults.ts` (`drawPickup`) |
| Interactable | `InteractableDef.visual` | `registerInteractableVisual(id, StaticVisualDef)` |
| Prop (zerstörbar + Layout) | `PropDef.visual` | `registerPropVisual(id, StaticVisualDef)` |

Auflösung nach Grammatik (`render/api.ts`): exakte id → `<archetyp>_<element>` → `<archetyp>` → eingebauter Default.
`EntityVisual` = `{ object?, spawn(e, ctx), update(e, ctx), despawn(ctx), outro?(ctx) }`, gepoolt pro id.
`VisualContext` liefert die geteilten Batches — **jede Batch ist ein Draw Call, egal wie viele Instanzen**:

- `ctx.decals` / `ctx.shadows` (`DecalBatch`): Bodenformen `DecalShape.Blob | Circle | Ring | Cone | Rect | Rune | Corona |
  Slash | Splat | Crack` mit Kante und Füllfortschritt (`push(shape, x, y, halfW, halfL, dir, color, intensity, alpha, fill,
  param, edge, height = 0.03, cover = 0, seed = -1)`). `cover` 0 = rein additiv, 1 = deckt den Boden mit Tusche ab (Gefahr 0,9,
  Verbündete 0,35). `seed` ≥ 0 hält eine Form über ihre Lebensdauer stabil.
- `ctx.glows` (`GlowBatch`): additive Sprites `push(x, y, z, radius, color, intensity)` und Lichtsäulen `pushBeam`.
- `ctx.shapes` (`ShapeBatch`): unbeleuchtete HDR-Körper `SolidShape.Octa | Sphere | Box | Arrow | Flame | Shard`.
- `ctx.relics` (`RelicBatch`): beleuchtete Beute-Körper `Relic.Coin | Shards | Heart | Soul | Relic | Bundle | Flask | Key`.
- `ctx.lights`: `acquireLight()/releaseLight()` (folgt z. B. einem Projektil), `addTransient(...)` (Explosion).

`StaticVisualDef` = Teileliste (dieselben Primitive wie Figuren, Knochen ignoriert) + Palette, optional `variants`,
`light`, `material`, `castShadow`, `glow`. Unbekannte Prop-/Interactable-ids fallen über Schlüsselwörter auf generische
Formen (Baum, Fels, Säule, Pilz, Laterne, Truhe, Portal …).

Flags: `Dead` (Tod + Dissolve), `Downed`, `Elite` (Rim-Glow + Bodenrune in Affixfarbe), `Boss/Miniboss`, `Stealthed`
(Dither-Alpha: Verbündete 0,42 / Gegner 0,1), `Spawning` (Fade + `spawn`-Clip), `Hidden`, `Burrowed` (versinken),
`Shielded/Invulnerable` (Cyan-Glow), `Channeling`, `Enraged`. Statusmaske → Tönung (burn, poison, curse, shock, bleed,
fear, enrage, holy), `chill/freeze` → Frost. Trefferblitz + Zucken kommen aus `damage`-Events.
Lebensbalken (Gegner unter 100 %, Elite immer, Boss nie) und Schadenszahlen sind instanzierte Overlays in der 3D-Szene.

## 5. VFX

- `registerVfx(idOderArchetyp, (event, parsed, sys) => …)` für `vfx`-Events. Default: kurze Pulse
  (`sys.pulse(PulseKind.Ring | Pillar | Slash | Line | Rune | Flames | Shards | Petals | Splat | Crack | Sparks | Star, …)`,
  gezeichnet in `vfx/inkPulses.ts`) + `sys.light(...)`.
- `registerVfxLayer((ctx) => VfxLayer)` für ganze Subsysteme (Partikel, Trails, Wetter): `update(dt, frame, ctx)` jedes
  Frame, `handleEvent(e, ctx)` für **jedes** SimEvent (true = `vfx`-Event verbraucht), `clear()`, `dispose()`, optional
  `object` (wird an die Szene gehängt). Layer müssen vor `createGameRenderer` registriert sein.
- Telegraphs (`telegraph`/`telegraphEnd`) zeichnet der Default über `ctx.decals`: Gegner rot-orange mit heller Kante und
  Füllung bis zum Einschlag, verbündete dünner in Stilfarbe (`danger | boss | hazard | heal | soul`).
- Nicht vom Renderer behandelt: `float` (Text → HUD, Position über `camera.worldToScreen`), `sfx`, `announce`.

### Zeichen des Raums (`fx/signals`)

Alles Gefährliche oder Wirksame, das zu keiner Entity gehört, zeichnet `RoomSignals` (ein Objekt im `VfxSystem`, beginnt mit
`vfx.enterRoom(layout, env)` nach dem Raumaufbau). Bilder und Vokabular stehen als Daten in `fx/signals/data.ts`:

| Teil | Quelle in der Sim | Erweitern mit |
|---|---|---|
| `hazards` | `RoomLayout.hazards`, `hazard`-Events (`warn/on/off`, `dir`), `env pool_<id>_<Radius·10>` | `registerHazardLook(visual, look)` |
| `flow` | Schwerkraft- und Windansagen (`ab_gravity_arrow`, `wind_warn_sand` …): Pfeile in der Warnung, Striche solange es zieht | `registerFlow(look, when)` |
| `weather` | `RoomLayout.weather`, `env weather_<id>`; Qualitätsschalter `quality.weather` | `registerWeather(id, look)` |
| `gloom` | `RoomLayout.darkness` (Stimmung), `RoomLayout.limitedSight` und `env darkness_<0..100>` (Sicht als Regel), `eclipse_warn` / `eclipse_strike` (Ring von außen) | `ECLIPSE`, `EnvOwned.sight` |
| `bond` | `env bond_*`, `soul_overfill` | `registerBondState(change, look)` |
| `standing` | `vfx court_row`, `soul_echo` (Dauer in `dur`), `shield_holy_seal` | `STANDERS`, `STANDERS_LEAVE` |
| `omens` | `vfx omen_<element>` (Ort, Radius in `scale`, Sekunden in `dur`, Absender in `ent`): Spur vom Boss zur Markierung | Element der Sprache |

**Wer zeichnet?** `EnvironmentInstance.owns = { hazards, weather, wind, sight }`. Ohne Angabe gilt: Ein Kit mit `handleHazard`
zeichnet Gefahren, Wetter und Sturmmaterie selbst, eines ohne nichts davon. `hazards` darf eine Prüfung je `HazardDef.id` sein.
Richtungspfeile bleiben immer bei der gemeinsamen Schicht; `handleWind(dir)` sagt dem Kit, wohin sein Sturm zeigen muss.
`handleHazard` erhält als vierten Wert `dir`, `handlePropMove(index, x, y, rot)` meldet bewegte Requisiten (während des
Raumaufbaus gesammelt und danach nachgereicht).

**Stimmung oder Regel:** `EnvOwned.sight` mildert nur die Stimmung eines Raums (`darkness`). Sicht als Regel (`limitedSight`,
gesetzt durch `env darkness_<n>`) gilt immer voll, sonst spielten zwei Leute nach verschiedenen Regeln (`sightOf`).

**Wer später kommt:** Das Layout merkt sich, was bleibt (`sim/core/room_state.ts`): `HazardInst.state`, Poolgröße, Wetter, `limitedSight` und jede
`env`-Änderung mit `hold`. Der Renderer spielt das nach dem Raumaufbau einmal ab (`lastingEvents`), bevor er die während des
Aufbaus gesammelten Ereignisse nachholt. Ein Kit muss dafür nichts tun, außer dieselbe Änderung zweimal zu vertragen.

**Stimmungen:** `lighting/moods.ts`. Jede `env`-Änderung sucht zuerst ein Profil `'<scene>[/<theme>]:<change>'`, dann eine
`Mood` aus der Tabelle (`registerMood`), die auf das Grundprofil angewandt wird, ohne die Sonne zu bewegen. `seal_restored`
gilt wie `seal_restore`; Stimmungen mit `hold` geben nach ihrer Zeit an die vorige zurück.

**Gegner lesen** (`fx/condition.ts`): drei Rüstungen (`Shielded` = kreisende Schildblätter, `Invulnerable` = stiller Doppelring,
`Reflecting` = rot-weiße Scherben), offene Seite (`WeakBack` / `WeakFront` = goldene Klammer am Boden, `Exposed` = Riss),
höchstens drei Medaillen nach Wichtigkeit (`SIGNS`). `Ghost` = Schraffurkörper ohne Ring und Balken (kann nicht wehtun),
`AltForm` = zweites Gesicht. `Exposed` zählt verbreitete Status wie `vulnerable`, `mark`, `curse` nicht mit.

**Dinge:** `SnapEntity.extra` ≥ 8 an Interactables = Fortschrittsring (kleinere Werte sind Zahlen mit eigener Bedeutung),
an Requisiten = Variante. `StaticVisualDef.shelter { radius, color }` zeichnet den Schutzkreis, solange `Active` steht;
`Locked` = Kreuz darüber. Fallen (`trap_*`-Zonen) sind dünn, bis `Active` sie scharf meldet.

## 6. Umgebung und Licht

`registerEnvironmentKit('fluesterwald' | 'fluesterwald/<theme>', (layout, ctx) => EnvironmentInstance)`.
`EnvironmentInstance` = `{ group, lightProfile?, update(dt, time, focusX, focusY), setTile(index, tile), handleEnv(change),
handleHazard?, setQuality?, dispose() }`. 
**Gebietslook:** Neue Gebiete schreiben kein eigenes Kit, sondern einen `RegionLook` und registrieren
`new InkEnvironment(layout, ctx, look)` (`env/ink/inkEnvironment.ts`). Der Look enthält Lichtprofil, `GroundStyle`,
`BankStyle`, `species` (Bepflanzung der Wandmasse), `groundInfo` (Kontakt, Schatten und Leuchten je Requisite), `growth`,
`pools`, `atmosphere`, `tall` (Regex: was vor den Helden zurückweicht), `groundShade` (Mindestton des begehbaren Bodens), `bank.rise` (Höhe der
Böschungen), `propTint`, `remap`, `lowStandIn`; Pflanzenarten mit `front: true` wachsen nur im Vordergrund unter dem Spielfeld. Vorlage: `env/kits/fluesterwald/look.ts`. Szenen ohne
eigenen Look bekommen `genericLook()` (`env/kits/generic.ts`). Statische Requisiten werden in 8-m-Chunks verschmolzen und werfen
keinen Echtzeitschatten: Ihr Schatten ist in die Lichtkarte des Raums gebacken.

**Eine Sonne:** Azimut −112°, Höhe 50° in jedem Profil. `deriveLightProfile` darf Farbe und Stärke ändern, nie den Stand.
Die Tusche-Werte stehen in `LightProfile.ink` (Tusche- und Koronafarbe, Schraffur, Kontur, `glowA`/`glowB`).

Das Default-Kit (`env/defaultKit.ts`) bleibt als letzter Fallback
(`getDefaultEnvironmentKit()`): Boden aus dem Tile-Raster, durchgehende Felsmasse für Wall/Void (südlich von
begehbarem Boden niedrig, damit nichts die Figuren verdeckt), Gruben, Flüssigkeiten über Gloss/Emissive, alle
Layout-Props in **zwei** gemergten Meshes. Farben: `registerTilePalette(scene, …)`.

Licht: `registerLightProfile(key, profile)` / `deriveLightProfile(key, from, patch)`; Schlüssel `'<scene>'`,
`'<scene>/<theme>'`, Varianten `'<scene>:<variant>'` (ein `env`-Event mit `change = <variant>` blendet in 2,5 s über,
`normal | eclipse_end | reset` zurück). Ein Profil enthält Key-Licht, Hemisphäre, Rim-Licht, Figuren-Rim, Nebel,
Hintergrund, Schattenstärke, Grading (Exposure, Lift/Gamma/Gain, Tint, Sättigung, Kontrast), Bloom, Vignette.
Punktlichter: beliebig viele Quellen (`LightSource`), der Pool schattiert die besten N (`quality.maxLights`, hart ≤ 6)
nach Nähe/Stärke mit Ein-/Ausblenden. Die Anzahl der THREE-Lichter ändert sich zur Laufzeit nie (sonst Recompile).

## 7. Performance-Regeln

- Budget `high` (iPhone 15 Pro): ≤ 150 Draw Calls, ≤ 300 k Dreiecke, 1 Schattenkarte, ≤ 4 Punktlichter.
  Gemessen im Harness mit 30 Gegnern (`count=30`): 115 Draw Calls, 277 k Dreiecke, 4 Lichter, 22 Programme.
- Keine Allokationen in `render()`: Visuals/Instanzen poolen, Batches benutzen, keine Closures/Arrays pro Frame.
- Ein Programm für alle Figuren (`createCharacterMaterial`: pro Instanz nur Uniform-Träger; `customProgramCacheKey`
  nicht verändern), eines für alle statischen Teile (`getPropMaterial`) plus die Varianten für Hohes (`getCutPropMaterial` weicht zurück, `getTallPropMaterial` rastert aus). Neue Materialien = neue Programme → begründen.
- Keine Lichter zur Laufzeit hinzufügen/entfernen, `visible` von Lichtern nicht umschalten (Intensität 0 setzen).
- Statisches mergen oder instanzieren; transparente Effekte nur additiv über die Batches (keine Sortierung nötig).
- Schatten: nur das Key-Licht; Figuren werfen nur innerhalb des Schatten-Frustums; `low` nutzt Blob-Schatten.

## 8. Harness, Tests

```bash
npx vite --port 5311 --strictPort          # dann http://localhost:5311/render-harness.html
npx vitest run tests/unit/render           # Builder, Clips/Sampler, Qualität/DynRes, Grammatik
node tests/e2e/render/smoke.mjs            # startet Vite selbst, Screenshots → tests/e2e/artifacts/render/
node tests/e2e/render/shot.mjs http://localhost:5311 "name|scene=gallery&model=fw_dornling&anim=run|2000"
```

Harness-Parameter: `scene=arena|gallery|portraits`, `quality=low|medium|high|ultra`, `count=<Gegner>`,
`model=<id[,id…]>`, `anim=<AnimId>`, `phase=0..1` (Pose einfrieren), `facing=<Grad>`, `spin=1`, `zoom=`, `region=`,
`env=<change>`, `dynres=1`, `lose=1` (Kontextverlust), `ui=0`, `pitch=<Grad>`, `focus=x,y`, `boss=<id>`, `weapon=`, `weapon2=`.
Standbilder für Look-Arbeit: `stage=calm|fight|boss|grove|lineup|solo` (feste Aufstellungen in `harness/stage.ts`),
`still=<Sekunden>` (hält deterministisch an diesem Zeitpunkt), `layout=<url>` (RoomLayout als JSON), `theme=`; für `solo`
zusätzlich `model=`, `anim=`, `at=t1,t2…`, `walk=`, `facing=`. Raumzeichen: `scene=signals&board=hazards|abgrund|wueste|gravity|
storm|dark|status|armour|phantoms|lamps|court|seal|bond|hits|plain`, dazu `weather=`, `darkness=`, `apart=`, `env=a,b`. Die Galerie zeigt jedes registrierte Rezept, alle
Waffenvarianten der Klassen und je ein Stand-in pro Archetyp. Fixtures (Klassen-/Gegner-/Projektil-Defs) registriert
der Harness selbst (`harness/fixtures.ts`), nicht `src/data/content`.

## 9. Bekannte Grenzen

- **Echte Hardware:** Gemessen wurde nur headless mit SwiftShader (0–2 Bilder/s bei DPR 2). Bildraten, GPU-Timer und der
  Half-Float-Pfad auf iOS sind unbestätigt; der RGBA8-Rückfall ist gebaut, aber nicht eigens getestet.
- **Reserve:** Der ungünstigste Fall (30 Gegner, alle Arten gemischt) liegt in einzelnen Räumen knapp unter 300k Dreiecken.
  Neue Requisiten oder schwerere Effekte dort zuerst mit `renderer.stats()` prüfen.
- **Stellvertreter statt Physik:** `fog: 'volumetric'` heißt mehr gezeichnete Lichtbahnen über `FogExp2`, `ao` heißt Falz- und
  Diagonalkonturen, `liquids: 'full'` schaltet Detailstriche der Flüssigkeiten. Es gibt keinen Raymarching- oder SSAO-Pass.
- **Vordergrund (`INK_CUT`):** Bäume und Bögen ziehen sich in ihren Fuß zurück, Säulen schließen zum Stumpf, Mauern sinken.
  Ein Bogen öffnet sich, sobald der Held näher als etwa einen Meter ist. Gegner hinter einem hohen Teil in der oberen
  Bildhälfte können verdeckt bleiben; ihr Bodenring hilft dort nur, wenn er frei liegt.
- **Wetterwechsel mitten im Raum:** Der Shader eines noch nie gezeigten Wetters wird erst dann übersetzt (kurzer Ruck möglich,
  nicht gemessen).
- **Zweihandwaffen:** Die linke Hand folgt per Pose, nicht per IK.
- **Porträts** lesen Pixel synchron zurück (`readPixels`, höchstens 512 px, animiert etwa 30 Hz) – für Menüs, nicht fürs HUD.
- Der Raumaufbau läuft in kleinen Schritten hinter der Blende, siehe PERFORMANCE.md §11.
