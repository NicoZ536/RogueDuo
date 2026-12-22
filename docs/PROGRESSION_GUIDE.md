# Progression Guide – Meta-Schicht, Loot, Hub, Save

Referenz für UI-, App- und Sim-Agenten. Code: `src/meta/**`, `src/save/**`, Inhalte: `src/data/content/items/**`,
`src/data/content/hub/**`. Tests: `tests/unit/meta`, `tests/unit/save`.

```ts
import { equip, compareWithEquipped, allocate, craft, … } from '@/meta';      // alles aus src/meta
import { createProfileStore } from '@/save';                                   // ProfileStore
```

## 1. Grundmuster

- **Reine Funktionen auf `Profile`.** Alle Operationen verändern das übergebene Profil direkt und geben ein
  `Result` zurück: `{ ok: true, …daten }` oder `{ ok: false, error: '<deutscher Satz für den Spieler>' }`.
  `error` kann unverändert als Toast gezeigt werden.
- **Zufall nur über `Rng`.** Funktionen, die würfeln (`craft`, `claimQuest`, `useScroll`, `applyReward`), bekommen
  ein `Rng`. Die UI erzeugt es z. B. mit `new Rng(hashString(randomId()))` (`src/shared/rng.ts`).
- **Speichern über den Store.** UI ruft Meta-Funktionen innerhalb von `store.update(...)` auf:

```ts
let res!: ReturnType<typeof equip>;
ctx.profile.update('inventory', (p) => { res = equip(p, classId, uid); });
if (!res.ok) ctx.toast(res.error, 'bad');
```

- **Inhalte kommen aus der Registry** (`DB` aus `src/data/registry.ts`). `src/meta` importiert nie `@/data`
  (das würde alle Inhalte laden), nur die Registry und zwei reine Konstantenmodule
  (`items/economy.ts`, `hub/config.ts`). Die App importiert `@/data` einmal beim Start.

### Verdrahtung in der App (Session-Controller)

| Zeitpunkt | Aufruf |
|---|---|
| App-Start (nach `import '@/data'`) | `store = await createProfileStore()`; danach `refreshQuests(p)` in einem `update` |
| Klasse wählen | `setActiveClass(p, classId)` (legt den Charakter mit Startausrüstung an) |
| Sitzungsstart Koop | `p.campaign = mergeCampaigns(p.campaign, partnerCampaign)`, dann `validateTalents(p)`, `refreshQuests(p)` |
| Loadout für die Sim | `store.buildLoadout(classId)`; Kampagne: `toCampaignView(p.campaign)`; Loot: `createLootService()` |
| Expeditionsstart | nach dem Loadout: `consumeExpeditionSupplies(p, classId)` (Elixiere + Trankvorrat verbrauchen) |
| `SimEvent` `grant` | `applyGrant(p, ev, sessionId, { localPlayer, coop })` — idempotent pro `gid` |
| `SimEvent` `progress` | `applyProgress(p, ev.ev)` → `QuestNotice[]` für Toasts |
| Hub: herstellen / ausbauen | `craft` / `upgradeBuilding` liefern ein `progress`-Objekt → `game.reportProgress(...)` bzw. `reportHubUpgrade` |
| Partner baut aus | `applyHubLevel(p, building, level)` |
| Vor Hintergrund / nach Belohnungen | `store.flush()` (visibilitychange / pagehide macht der Store selbst) |

## 2. Funktionsreferenz

### 2.1 Items & Loot — `loot.ts`, `items.ts`, `stat_text.ts`

| Funktion | Zweck |
|---|---|
| `createLootService(): LootService` | `rollItem`, `rollArtifact`, `price` für die Sim (zustandslos, ohne `this`) |
| `generateItem(rng, { classId, ilvl, rarity, kind?, base?, unique?, region?, boss?, difficulty?, ngPlus? })` | Gegenstand exakter Seltenheit (Crafting, Belohnungen, Startausrüstung) |
| `generateArtifact(rng, { rarity, region?, ilvl, id? })` | Artefakt-Item |
| `shiftRarityWeights` / `rollRarity` | Gewichte nach Magiefund / Beutequalität |
| `uniqueCandidates(rarity, filter)` / `affixPool(kind, classId, rarity)` | was in einem Kontext fallen / rollen kann |
| `itemName(item)` | deutscher Name: Unique-/Artefaktname oder „Präfix + Basis + Suffix“ (Präfix wird nach Genus der Basis dekliniert) |
| `itemKind(item)` · `itemIcon(item)` | Slot-Art · Icon (`glyph[:tint]`) |
| `itemStatsLines(item, setCounts?)` | Tooltip-Zeilen `{ kind, text, title?, active? }` in Anzeigereihenfolge (implizit, Affixe, Verzauberung, Mods, Kraft, Set + Boni, Lore). `setCounts` = `equippedSetCounts(character)` markiert aktive Set-Boni |
| `itemStatTotals(item)` | Summe aller numerischen Stat-Mods eines Items (für Vergleiche) |
| `implicitValue(item, mod)` | impliziter Wert inkl. Aufwertung: ×(1 + 0,08 × `upgrade`) |
| `itemPower(item)` | grober Gegenstandswert zum Sortieren (kein Balancing-Wert) |
| `sellValue(item)` · `salvageYield(item, bonus?)` · `shopPrice(item)` | Gold beim Verkauf · Materialien beim Zerlegen (deterministisch) · Händlerpreis in Run-Scherben |
| `statName`, `formatStatMod`, `formatStatValue`, `formatNumber` | deutsche Stat-Namen und Zahlformat („+3,5 % kritische Trefferchance“) |

**Generator-Regeln** (GAME_DESIGN §7): Affixzahl Gewöhnlich 0 · Ungewöhnlich 1–2 · Selten 3–4 · Episch 4–5 ·
Legendär 4 · Mythisch 5 (inkl. fester Unique-Affixe). Nie zwei Affixe mit demselben Stat; Präfixe/Suffixe
ausgeglichen (höchstens ⌈n/2⌉ einer Art). Werte: linear zwischen `lo` (ilvl 1) und `hi` (ilvl 60); Episch würfelt
im oberen 65 %-Band, Legendär in der oberen Hälfte, Mythisch im oberen 35 %-Band. Waffen nur aus den drei
Familien der Klasse, Rüstung/Schmuck für alle; Basis-Stufen über `ItemBaseDef.minIlvl` (beste erlaubte Stufe
6 : 2 : 1 gewichtet). Legendär/Mythisch = `UniqueItemDef`, gültig für Klasse, Gebiet, Boss, Schwierigkeit, NG+;
Mythisch ohne Kandidat → Legendär, Legendär ohne Kandidat → Episch.

**Seltenheitsverschiebung:** `bonus = (1 + magicFind) × lootQuality − 1`; Gewicht × `max(0,05; 1 + bonus × k)` mit
k = −0,4 / 0,2 / 0,6 / 1,0 / 1,3 / 1,5 (Gewöhnlich … Mythisch). **`lootQuality` ist ein Multiplikator, 1 = neutral**
(Werte ≤ 0 werden wie 1 behandelt); `magicFind` ist der Stat-Anteil (0,5 = +50 %). Die Sim übergibt
`(1 + DifficultyDef.lootQuality) × (1 + Σ risk der aktiven Modifikatoren)` (`sim/rewards.lootQualityOf`) – dieselbe
Zahl zeigt das Portal als „Beute“. In den Daten steht nur der Bonus (Wanderer 0, Veteran 0,25 …).

### 2.2 Inventar — `inventory.ts`

| Funktion | Zweck |
|---|---|
| `addItem(p, item)` → `'inventory' \| 'mailbox'` · `addItems` | hinzufügen; bei vollem Lager ins Postfach |
| `claimMailbox(p, max?)` | Postfach in freie Plätze räumen |
| `inventorySpace(p)` · `inventoryCapacity(p)` (`flags.ts`) | freie Plätze · Kapazität inkl. permanenter Freischaltungen |
| `findItem(p, uid)` | Fundort: Inventar / ausgerüstet (Klasse, Slot) / Postfach |
| `canEquip(p, classId, item)` · `equip(p, classId, uid, slot?)` | Klassenregeln · ausrüsten (ersetztes Item kommt an dieselbe Inventarposition) |
| `unequip(p, classId, slot)` · `swapSlots(p, classId, a, b)` | ablegen · Ring 1↔2 / Artefakt 1↔2 tauschen |
| `setLocked(p, uid, on)` · `markSeen(p, uid?)` | sperren · „neu“-Marker löschen |
| `sortItems(items, mode)` · `sortInventory(p, mode)` | `'rarity' \| 'ilvl' \| 'kind' \| 'new' \| 'power'` (stabil, deterministisch) |
| `filterItems(items, { kinds, rarities, minRarity, usableBy, onlyNew, locked, onlySet, onlyUnique, text })` | Filter |
| `compareItems(a, b \| null)` · `compareWithEquipped(p, classId, item)` | Stat-Differenzen `{ stat, op, a, b, delta, text, better }`, `powerDelta`, `gains` / `losses` (Kraft, Set, Verzauberung, Mods); Ringe/Artefakte liefern zwei Vergleiche |
| `salvagePreview(p, item)` · `salvage(p, uid)` · `salvageMany(p, uids)` · `sellItem(p, uid)` | zerlegen / verkaufen (gesperrte Items werden abgelehnt) |
| `equippedItems(character)` · `equippedSetCounts(character)` · `slotsForKind(kind)` · `SLOT_NAMES` · `KIND_NAMES` | Hilfen |

**Überlaufregel (entschieden):** Ein Item geht nie stillschweigend verloren. Ist das gemeinsame Lager voll, landet
es in `Profile.mailbox` (unbegrenzt, optionales Feld). `RewardResult.overflow` / `GrantResult.overflow` nennt die
betroffenen Items – die UI sollte „Postfach (n)“ anzeigen. Regeln beim Ausrüsten: Ring/Artefakt ohne Slot-Angabe
→ erster freier Slot, sonst Slot 1; dasselbe Artefakt bzw. dasselbe Unique nicht doppelt; unidentifizierte
Artefakte nicht ausrüstbar.

**Sammlung** (`collection.ts`): `Profile.collection` merkt sich die ids aller Uniques, Set-Teile und Artefakte, die der
Spieler je besessen hat – auch nach dem Zerlegen. `addItem` trägt jeden Zugang ein, das Identifizieren ein bis dahin
unbekanntes Artefakt, und `sanitizeProfile` gleicht bei jedem Laden mit Truhe, Postfach und Ausrüstung ab
(`syncCollection`, füllt auch ältere Spielstände). Anzeige: Trophäenhalle, Reiter „Sammlung“.

**Waffenstufen:** `weaponTierUnlocks(classId, fromLevel, toLevel)` (`loot.ts`) nennt die Waffenbasen, die zwischen zwei
Klassenstufen dazukommen (`minIlvl` 20 und 40); die Sitzung meldet sie beim Stufenaufstieg, auch wenn eine im Panel
abgeholte Belohnung die Stufe gebracht hat (`MetaApplier.announceWeaponTiers`).

**Trainingshalle:** Siege dort melden keinen Fortschritt (`kill`, `boss`): Aufträge, Kopfgelder, Trophäen und
Bestzeiten zählen nur echte Kämpfe.

### 2.3 Talente — `talents.ts`, `talent_builds.ts`, `flags.ts`

| Funktion | Zweck |
|---|---|
| `poolPoints(p, pool, classId?)` → `{ total, spent, free }` | Pools `'class'` (Stufe − 1 + Bonus), `'character'` (Seelenrang − 1 + Bonus), `'coop'` (Paktstufe − 1 + Bonus), `'permanent'` (Einheit **Seelenscherben**: `free` = Besitz) |
| `canAllocate(p, treeId, nodeId)` / `allocate` | prüft `maxRank`, `requiredLevel`, `requiredPoints`, `requires` / `requiresAny`, `exclusiveGroup`, Kosten; `error` = Grund |
| `canRefund` / `refund` | einen Rang zurücknehmen, nur wenn kein anderes Talent dadurch ungültig wird. Kostet 25 Gold je Punkt (`refundCost(treeId, nodeId)`), `error` bei zu wenig Gold; `refund(…, { free: true })` erlässt den Preis – der Fähigkeitenbaum nutzt das nur für Ränge, die seit dem Öffnen des Panels gelernt wurden |
| `respecCost(p, treeId)` → `{ points, gold, free }` · `respecTree(p, treeId)` | 25 Gold × Punkte im Baum, **erste Rücksetzung je Baum gratis** (`Profile.respecs`) |
| `validateTalents(p)` | nach Inhaltsänderungen: unbekannte Knoten entfernen, Ränge kappen, inkonsistente / überzogene Bäume leeren |
| `treeView(p, treeId)` | pro Knoten `{ node, rank, state: 'maxed' \| 'allocated' \| 'available' \| 'locked', reason?, canRefund }` |
| `availableSkills` / `availableUltimates` · `setSkill(p, cls, 0..2, id)` · `setUltimate` · `setSoulAct` | Loadout; Fähigkeiten gelten als frei durch `unlockLevel`, Startskills oder `grantAbilities` allokierter Knoten |
| `sanitizeLoadout(p, cls)` · `sanitizeSoulActs(p)` | repariert Skills / Ultimate / Seelenakt nach Talentänderungen (läuft automatisch) |
| `buildSlots(p)` · `storeBuild` · `applyBuild` · `applyBuildCost` · `deleteBuild` | gespeicherte Builds (2 Plätze, Trainingshalle bis 6); Wechsel kostet 25 Gold je zurückgenommenem Punkt |
| `accountFlagCount` / `accountFlagBonus(p, family)` · `syncCosmeticFlags` · `shardConversionFactor` | Meta-Flags aus Charakter- und Freischaltungsbaum |

Details:
- Klassenbäume = alle `TalentTreeDef` mit `pool: 'class'` und `classId` (Klassenbaum, drei Spezialisierungen,
  Mods, Passive); Ränge in `CharacterSave.talents`. Charakter- **und** Freischaltungsbaum liegen in
  `Profile.characterTalents`, Koop-Baum in `campaign.pact.talents` (jede Änderung erhöht `pact.rev`).
- `permanent` wird mit Seelenscherben bezahlt (`TalentNode.cost` je Rang), verbraucht keine Charakterpunkte und ist
  weder einzeln rücknehmbar noch zurücksetzbar (übernommen aus `docs/classes/character-trees.md` §4.6).
- `requiredPoints`: beim Kauf „Punkte im selben Baum ≥ Schwelle“; beim Zurücknehmen gilt die strengere Stufenregel
  (die Schwelle eines Knotens muss durch Knoten mit **niedrigerer** Schwelle gedeckt bleiben) — verhindert, dass
  sich zwei tiefe Knoten gegenseitig stützen.
- Meta-gelesene Flags: `inventory_capacity_+<n>` (Lagerplätze), `elixir_slot_+<n>` (Elixierplätze, nur wenn die
  Alchemistin Elixiere anbietet), `shard_conversion_+<pct>` (wirkt in `applyGrant` auf `soulShards` von
  `run_end`-Grants), `cosmetic_<kind>_<name>` (trägt die `CosmeticDef` `cos_<kind>_<name>` in `cosmetics.owned` ein;
  `cosmeticOfFlag`; läuft beim Kauf und über `validateTalents` bei jedem Laden).

### 2.4 Fortschritt — `xp.ts`, `rewards.ts`, `progression.ts`

| Funktion | Zweck |
|---|---|
| `classXpToNext(l)` = 80 + 45·l + 12·l² · `soulXpToNext(r)` = 400 + 220·r + 30·r² · `pactXpToNext(l)` = 300 + 200·l + 40·l² | XP bis zur nächsten Stufe (Klasse 1–60, Seelenrang 1–100, Pakt 1–50) |
| `addXp(p, amount, { classId?, coop? })` | Klasse + Seelenrang erhalten 100 %; Pakt 100 % im Koop, 25 % solo. Ergebnis mit `LevelGain` je Leiste |
| `levelProgress(level, xp, max, toNext)` | 0..1 für XP-Balken. `xp`-Felder halten den Fortschritt **innerhalb** der Stufe |
| `applyReward(p, RewardDef, rng, opts?)` → `RewardResult` | Gold, XP, Scherben, Materialien, Verbrauchsgüter, Items (für die aktive Klasse gewürfelt, ilvl = Klassenstufe), Punkte, Flags, Lore, Zier |
| `applyGrant(p, ev, sessionId, opts?)` → `GrantResult` | Grant der Sim genau einmal anwenden (`appliedGrants[sessionId]` = höchste gesehene `gid`; Grants für den anderen Spieler werden übersprungen, aber gemerkt) |
| `grantSeen(p, sessionId, gid)` | Vorabprüfung |

`talentPoints` aus Belohnungen gehen an **alle** Charaktere und werden in `Profile.classPointsGranted` gemerkt, damit
später angelegte Charaktere sie ebenfalls erhalten.

### 2.5 Quests & Erfolge — `quests.ts`

| Funktion | Zweck |
|---|---|
| `applyProgress(p, ev, { classId? })` → `QuestNotice[]` | Kampagnen-Buchführung (Bestiarium, Flags, Lore, Hub-Stufen, Bosskills + Trophäe, Statistik) + Quest-/Erfolgsfortschritt; Notices: `activated`, `progress`, `ready`, `done`, `achievement` |
| `refreshQuests(p)` | Quests aktivieren, deren `requiresFlag` / `requiresQuest` / `ngPlus` erfüllt sind (Kopfgelder brauchen `trophy.bounties`), zustandsbasierte Ziele neu berechnen, fertige auf `'ready'` setzen |
| `claimQuest(p, id, rng)` · `questClaimable(p, id)` | Belohnung abholen → `'done'` (wiederholbare zurück auf `'active'`, `times` + 1), setzt `completeFlags` |
| `questJournal(p)` | Journalansicht mit Zieltexten und Fortschritt |
| `objectiveText(o)` · `objectiveTarget(o)` | deutscher Zieltext (eigener `text` hat Vorrang) · Zielwert |
| `achievementViews(p)` · `claimAchievement(p, id, rng)` | Erfolge (gleiche Ziel-Engine; `trophy: true` landet in `campaign.trophies`) |

Ziele: ereignisbasiert `kill`, `boss`, `expedition` (nur Erfolg; Filter Gebiet, Expedition, `minDifficulty`,
`minModifiers`, `noDowns`, `underMinutes`), `room`, `lore` (Anzahl **neuer** Einträge), `talk`, `synergy`, `revive`,
`craft`, `loot` (Seltenheit oder besser), `event`, `soulAct`; zustandsbasiert `hub`, `flag`, `lore` mit `ids`.
Belohnungen sind pro Profil: `Profile.questClaims` zählt lokale Abholungen, sodass eine Quest, die durch einen
Kampagnen-Merge schon `'done'` ist, auf diesem Gerät noch einmal abgeholt werden kann.

### 2.6 Kampagne — `campaign.ts`

| Funktion | Zweck |
|---|---|
| `createCampaign(id)` | neue Kampagne (Hub-Startstufen aus `HUB_START_LEVELS`) |
| `mergeCampaigns(a, b)` | Vereinigung beider Kampagnen (neue Instanz); assoziativ, kommutativ, idempotent |
| `canonicalCampaign(c)` | kanonische Form (sortierte, eindeutige Listen) |
| `toCampaignView(c)` | Sicht für die Sim (`coopTalents` = `pact.talents`) |
| `regionUnlocked` · `regionCompleted` · `expeditionAvailable(c, region, expeditionId \| 'free')` · `difficultyUnlocked` · `refreshDifficulties` | Portal-Logik |
| `hasFlag` · `setFlag` | Flags |

Merge-Regeln: Listen (Flags, Lore, Events, Cutscenes, Expeditionen, Schwierigkeiten, Trophäen) = sortierte
Vereinigung; Hub-Stufen, Bosskills, Bestiarium, `ngPlusLevel`, Statistik = Maximum (`fastestBoss` = Minimum);
`id` = lexikografisch kleinere; Entscheidungen = Vereinigung, bei Konflikt die neuere Antwort (höchstes
`decisionRevs`), dann die lexikografisch kleinere Option;
Pakt = (Stufe, XP) lexikografisches Maximum, `bonusPoints` Maximum, Talente = neueste Verteilung (höchstes `rev`,
dann mehr Ränge, dann kanonischer Vergleich); Quests = mehr Abschlüsse, dann `done > ready > active`, dann
Maximum je Ziel. „Freie Expedition“ braucht `portal.free` und ein vollständig abgeschlossenes Gebiet.

### 2.7 Hub — `hub.ts`, `features.ts`

| Funktion | Zweck |
|---|---|
| `canUpgradeBuilding(p, id)` / `upgradeBuilding(p, id)` | Story-Flag + Kosten prüfen, bezahlen, Stufe setzen; liefert `progress` zum Weiterreichen |
| `applyHubLevel(p, id, level)` | Stufe vom Partner übernehmen (ohne Kosten, senkt nie) |
| `hasFeature(c, key)` · `featureLevel(c, ladder, fallback)` · `unlockedFeatures(c)` | Feature-Keys |
| `buildingViews(p)` · `nextBuildingLevel` · `buildingLevel` | Ansichten |
| `activeHubBundles(c)` | passive Bundles aller erreichten Stufen (**kumulativ**) |
| `costError` / `missingForCost` / `formatCost` (`costs.ts`) | „Es fehlen: 500 Gold, 25 × Eisenschrott.“ / „500 Gold · 25 × Eisenschrott“ |

### 2.8 Crafting — `crafting.ts`

| Funktion | Zweck |
|---|---|
| `recipeList(p, building)` · `canCraft(p, recipeId)` · `craft(p, recipeId, rng)` | Rezepte; Gates: Gebäudestufe, Feature-Key (`recipeFeature`), Story-Flag, Kosten. Ausrüstung für die aktive Klasse, ilvl = Klassenstufe |
| `maxUpgradeLevel(c)` · `upgradeCost(item)` · `canUpgradeItem` / `upgradeItem(p, uid)` | Aufwerten +1…+10 (Obergrenze durch `smith.upgrade.<n>`), Kostenkurve aus `ECONOMY.upgrade` |
| `enchantsFor(p, item)` · `enchantItem(p, uid, enchantId)` | Verzauberung (ersetzt die alte) |
| `weaponModSlots(c)` · `weaponModsFor(p, item)` · `applyWeaponMod` · `removeWeaponMod` | Waffenmods (1 Platz, 2 mit `smith.weaponmods.2`; Entfernen kostet 100 Gold, der Mod ist weg) |
| `identifyCost(item)` · `identifyArtifact(p, uid, { useScroll? })` | Identifizieren (Gold am Gebäude oder Schriftrolle ohne Gebäude) |
| `maxArtifactLevel(c, def)` · `artifactUpgradeCost(item)` · `upgradeArtifact(p, uid)` | Artefaktstufen (Gold + Reliktsplitter + Seelenscherben) |
| `resonancesOf(artifactId)` · `equippedResonances(character)` | Resonanzen (symmetrisch aufbereitet, `active` wenn beide getragen) |
| `elixirSlots(p)` · `queueElixir` · `unqueueElixir` | Elixiere für die nächste Expedition (die Einheit wird sofort reserviert) |
| `availablePotions(p)` · `setPotion(p, cls, id)` | Trank ausrüsten |
| `consumeExpeditionSupplies(p, cls)` | bei Expeditionsstart: Elixier-Warteschlange leeren, Nicht-Standardtrank kostet 1 Einheit (fällt bei 0 auf `potion_heal` zurück) |
| `useScroll(p, scrollId, { uid?, treeId?, classId? }, rng)` | Schriftrollen (`meta_*`-Skripte); wird nur bei Erfolg verbraucht |

Die Smith-Funktionen arbeiten auf Items im Inventar **und** auf ausgerüsteten Items (nicht im Postfach).

### 2.9 Profil — `profile.ts`

`createProfile(name, { id?, campaignId?, now? })`, `createCharacter(classId, rng?)` (Stufe 1, gewöhnliche Waffe der
ersten Waffenfamilie + Rüstung + Stiefel, Startskills der `ClassDef`, `potion_heal`, erster freier Seelenakt),
`ensureCharacter`, `setActiveClass`, `defaultSettings`, `buildLoadout(p, classId)` (verändert das Profil nicht),
`sanitizeProfile` (füllt fehlende Felder, entfernt nichts), `profileShapeError`.

## 3. Feature-Keys der Hub-Gebäude

Konstanten: `FEATURE` in `src/data/content/hub/config.ts` (re-exportiert von `@/meta`). Keys mit Zahl am Ende bilden
eine Leiter: `featureLevel(c, 'smith.upgrade')` liefert die höchste freigeschaltete Zahl.

| Gebäude (NPC) | Stufe 1 | Stufe 2 | Stufe 3 | Stufe 4 | Stufe 5 |
|---|---|---|---|---|---|
| `smith` (npc_brannok), Start 1 | `smith.salvage`, `smith.craft`, `smith.upgrade.3` | `smith.upgrade.5`, `smith.enchant` | `smith.upgrade.7`, `smith.weaponmods` | `smith.upgrade.9`, `smith.weaponmods.2`, `smith.salvage.bonus` | `smith.upgrade.10`, `smith.craft.legendary` |
| `alchemist` (npc_ysolde), Start 0 | `alchemist.potions` | `alchemist.elixirs`, `alchemist.elixirs.1` | `alchemist.scrolls`, `alchemist.elixirs.2` | `alchemist.transmute` | `alchemist.elixirs.3` |
| `artifact` (npc_orrin), Start 0 | `artifact.identify`, `artifact.upgrade.1` | `artifact.craft`, `artifact.upgrade.2` | `artifact.resonance`, `artifact.upgrade.3` | `artifact.upgrade.4` | `artifact.upgrade.5`, `artifact.craft.legendary` |
| `library` (npc_selma), Start 1 | `library.lore` | `library.bestiary` | `library.weaknesses`, `library.cutscenes` | `library.bossfiles` | `library.ngplus` |
| `training` (npc_reva), Start 1 | `training.dummy` | `training.dps_meter`, `training.builds.3` | `training.enemies`, `training.builds.4` | `training.elites` | `training.bosses`, `training.builds.6` |
| `portal` (npc_ilm), Start 1 | `portal.story` | `portal.free`, `portal.modifiers.1` | `portal.sparks.3`, `portal.modifiers.2` | `portal.seed`, `portal.modifiers.3` | `portal.sparks.4` |
| `trophy` (npc_fenn), Start 0 | `trophy.hall` | `trophy.stats`, `trophy.cosmetics` | `trophy.bounties` | `trophy.titles` | `trophy.ngplus` |

Wer liest was: `smith.*`, `alchemist.*`, `artifact.identify/upgrade/craft*`, `training.builds`, `portal.free`,
`trophy.bounties` prüft `src/meta`. `portal.sparks.<n>` (Seelenfunken pro Expedition, Basis 2; allein je einer weniger, als Letzte Funken), `portal.modifiers.<n>`
(zusätzliche freiwillige Modifikator-Plätze), `portal.seed`, `training.*`, `library.*`,
`artifact.resonance`, `trophy.hall/stats/cosmetics/titles/ngplus` sind Schalter für Sim bzw. UI.

Story-Gates der Stufen: `exp_fw_exp1_done`, `exp_fw_exp3_done`, `seal_<1..7>_restored`, `ngplus_unlocked`.
Kosten: Gold + Materialien (ab Stufe 2 Gebietsmaterial), ab Stufe 4 zusätzlich Seelenscherben. Die passiven
Bundles einer Stufe sind Zuwächse — alle erreichten Stufen zählen zusammen (Beschreibungstexte nennen die Summe).

## 4. Inhalte pflegen

### 4.1 Id-Schemata (dieser Bereich)

`base_<familie>_t<1..3>`, `base_<slot>_<light|medium|heavy>_t<1..2>`, `base_amulet_<name>`, `base_ring_<name>`,
`base_artifact` · `afx_<name>` · `uq_<name>` + `pw_<name>` (Set-Teile teilen sich `pw_<setId>`) · `set_<name>` ·
`art_<name>` · `ench_<name>` · `wm_<name>` · `potion_<name>`, `elixir_<name>`, `scroll_<name>` · `mat_<name>`,
Gebietsmaterial `mat_<kürzel>_<name>` · `rc_<gebäude>_<name>` · Loot-Tabellen exakt nach `CONTENT_IDS.md` ·
Projektile/Zonen für Item-Effekte `item_<name>`.

**Gebietsmaterialien** (für `RegionDef.materials`): fluesterwald `mat_fw_fluesterholz`, `mat_fw_gluehspore` ·
aschelande `mat_al_obsidiansplitter`, `mat_al_gluterz` · versunkenes_reich `mat_vr_tiefenperle`,
`mat_vr_korallenstahl` · frostkrone `mat_fk_ewigeis`, `mat_fk_wyrmschuppe` · vergessene_wueste `mat_vw_sonnenglas`,
`mat_vw_skarabaeenpanzer` · abgrund `mat_ab_leerensplitter`, `mat_ab_rissgewebe` · finsternis
`mat_fi_schattenseide`, `mat_fi_seelenasche`. Loot-Tabellen enthalten nur generische Materialien; Gebietsmaterial
vergibt die Sim aus `RegionDef.materials`.

### 4.2 Regeln für Stat-Mods

- Stats mit echtem Grundwert (`maxHp`, `armor`, `weaponDamage`, `hpRegen`, `resourceMax`, `resourceRegen`, `thorns`):
  `add` (flach) oder `inc` (Prozent).
- Anteil-Stats mit Grundwert 0 (`critChance`, `attackSpeed`, `moveSpeed`, `power`, `dmg_*`, `cdr`, …): **immer `add`**
  (ein `inc` auf 0 bliebe wirkungslos). `damageTaken`: `more` (negativ = Reduktion).
- Der Inhaltstest (`tests/unit/meta/content.test.ts`) prüft das, außerdem: Icons aus `ICON_GLYPHS` (+ Tint),
  Status-ids, Projektile/Zonen/Beschwörungen, eindeutige Trigger-ids, Materialien in Kosten, Rezept ↔ Feature-Key.

### 4.3 Neue Inhalte anlegen

- **Basis** (`bases.ts`): `minIlvl` (Stufe) und `gender` (`m`/`f`/`n`/`pl`) setzen – ohne `gender` wird das Präfix
  als „Name (Präfix)“ angehängt.
- **Affix** (`affixes.ts`): Präfixname = undeklinierter Adjektivstamm, der regelmäßig dekliniert („Lodernd“ →
  „Loderndes“); Suffix = vollständig („des Bären“). `lo` / `hi` je `[min, max]`; `minRarity`, `classes`, `kinds`.
  Jeder Slot braucht für jede Klasse ≥ 3 Präfix- und ≥ 3 Suffix-Stats.
- **Unique** (`unique(spec, powerName, powerDesc, bundle)` in `unique_builder.ts`): registriert `uq_<id>` und
  `pw_<id>`. `fixedAffixes` müssen zum Slot passen und verschiedene Stats haben. Drop-Beschränkungen: `classes`,
  `region`, `boss`, `minDifficulty` (= `DifficultyDef.order`, **Annahme: Wanderer = 0 … Ewige Finsternis = 4**),
  `ngPlus`. Mythische Kräfte nennen ihren „Zusatzeffekt:“ im Text.
- **Set** (`defineSet` in `sets.ts`): Teile sind legendäre Uniques mit gemeinsamer kleiner Kraft; Boni `(n) …`.
- **Artefakt** (`artifacts.ts`): `bundle` + `perLevel` (× Artefaktstufe); Resonanz **nur auf einer Seite** des
  Paares deklarieren (die Sim wendet `resonance.bundle` an, wenn beide Artefakte getragen werden).
- **Rezept** (`recipes.ts`): `requiresLevel` muss ≥ der Stufe sein, die den zugehörigen Feature-Key freischaltet.
- **Wirtschaft** (`economy.ts`): Zerlege-Erträge, Aufwertungskurve, Identifikations- und Artefaktkosten,
  Startausrüstung, Lagergröße – reine Konstanten, von `src/meta` gelesen.

### 4.4 Flags, Skripte und Visuals aus Item-Inhalten (Bedarf an Sim / Renderer)

Fast alles ist mit Standard-Triggern und `EffectOp`s ausgedrückt. Zusätzliche Unterstützung brauchen:

| Kennung | Art | Erwartetes Verhalten | Quelle |
|---|---|---|---|
| `item_spawn_soul_fragment` | Skript-Effekt (`args: count, lifetime`) | lässt am Ziel ein Seelenfragment fallen; Einsammeln zählt als Kugel (`onPickup`) | Seelenschneider |
| `item_pull` | Skript-Effekt (`args: radius, to`) | reißt Gegner bis auf `to` m (Rand zu Rand, Standard 0,4) zum Träger, nie an ihm vorbei; Elite und Bosse halten stand | Schlundpfad, Verschlungene Sonne |
| `consume_buff_on_attack:<buffId>` | Flag | nach dem nächsten schädigenden Angriff alle Stapel des Buffs entfernen („nächster Angriff“) | Seelenschneider, Nachtgespinst (4) |
| `minions_inherit_onhit` | Flag | Angriffe der Diener lösen die `onHit`-Trigger des Besitzers aus | Chor der Toten, Grabesfürst (4), Hand des Puppenspielers, Resonanz „Unendlicher Spiegel“ |
| `minions_root_on_hit` | Flag | Diener verwurzeln getroffene Gegner mit 20 % Chance | Rosenkönigin |
| `meteor` auf `tag:fire` | AbilityMod-Flag | Feuerfähigkeiten nutzen ihre Meteor-Variante | Sternenfall |
| `slot:basic` `range +0,5`, `slot:skill` `charges +1`, `cooldown` mit `ability: 'slot:dash'` | AbilityMod / Effekt | Standardparameter | Weltenspalter, Krone der Ewigen Finsternis, Duellant, Zeitlinsen-Resonanz |

Ohne diese Unterstützung funktionieren die Items weiter, nur der jeweilige Teil entfällt (z. B. bleibt die
Seelenladung dann 8 s statt bis zum nächsten Angriff).

- Projektile (`effects.ts`): `item_soul_missile`, `item_arcane_missile`, `item_bolt_shard`, `item_fire_orb`,
  `item_bone_shard`, `item_light_lance`, `item_thorn` (Visuals `proj_<name>`).
- Zonen: `item_fire_trail`, `item_frost_field`, `item_holy_ground`, `item_void_rift`, `item_poison_cloud`
  (Visuals `zone_<name>`, Synergie-Tags `fire_field`, `ice_field`, `heal_circle`, `shadow_trap`, `poison_cloud`).
- VFX-ids (`fx_*`): `fx_holy_burst`, `fx_fire_burst`, `fx_soul_explosion`, `fx_shadow_strike`, `fx_shadow_burst`,
  `fx_potion_heal`, `fx_lightning_strike`, `fx_lightning_burst`, `fx_frost_nova`, `fx_time_stop`, `fx_thorn_burst`,
  `fx_thorn_bloom`, `fx_steam_burst`, `fx_soul_absorb`, `fx_slash_echo`, `fx_reap`, `fx_quake`, `fx_phoenix`,
  `fx_meteor`, `fx_light_wave`, `fx_holy_heal`, `fx_eclipse`, `fx_devour`, `fx_chain_lightning`, `fx_blood_pulse`,
  `fx_arcane_spark`.
- Beschwörungen aus Items: `summon_geist`, `summon_dornenranke`, `summon_naturgeist`, `summon_doppelgaenger`.
- Trigger-Annahmen: `onKill` / `onMinionDeath` / `onHeal` liefern ein Ereignisziel (sterbende Einheit bzw. geheilter
  Verbündeter), damit `aoeTarget` und `at: 'target'` einen Ort haben.

## 5. Save-System (`src/save`)

```ts
const store = await createProfileStore();       // ProfileStoreHandle = ProfileStore + storage + dispose()
store.on('error', ({ message, fatal }) => ctx.toast(message, 'bad'));   // Startfehler werden nachgeliefert
store.storage; // { kind: 'indexeddb' | 'localstorage' | 'memory', persisted, loaded, readOnly }
```

- **Ablage:** Schlüssel `profile` (aktuell), `profile.prev` (vorheriger guter Stand, in derselben Transaktion
  geschrieben), `profile.corrupt` (unlesbare Rohdaten, nur aufbewahrt). Werte sind `SaveEnvelope`-JSON mit
  FNV-1a-Prüfsumme über `JSON.stringify(profile)`.
- **Speichern:** `update()` plant nach ≈ 1 s (`debounceMs`) einen Schreibvorgang, `flush()` schreibt sofort;
  automatisch bei `visibilitychange → hidden` und `pagehide`. Ereignis `saved` nach jedem Erfolg.
- **Laden:** Prüfsumme → Migration → `sanitizeProfile` → `validateTalents`. Ist `profile` unlesbar, wird
  `profile.prev` geladen und ein `error` (nicht fatal) mit Datum der Sicherung gemeldet; sind beide unlesbar,
  startet ein neues Profil mit fatalem Hinweis. Ein Stand aus einer **neueren** Spielversion wird nie überschrieben
  (`readOnly`, fataler Hinweis).
- **Fallback-Kette:** IndexedDB → localStorage → Arbeitsspeicher, jeweils mit deutschem Hinweis auf die Folge.
  Fällt IndexedDB mitten in der Sitzung aus, wird nach localStorage (sonst Arbeitsspeicher) gewechselt; beim
  nächsten Start gewinnt der neuere lesbare Stand und wandert zurück nach IndexedDB.
- **Backup:** `exportBackup()` liefert das Envelope-JSON; `importBackup(json)` prüft Format, Prüfsumme, Version
  (neuere Version wird abgelehnt), migriert, repariert fehlende Felder und speichert sofort – der ersetzte Stand
  liegt danach in `profile.prev`. Fehlertexte sind deutsch. `reset()` löscht alle Schlüssel.
- **Migrationen** (`migrations.ts`): `MIGRATIONS[N]` hebt Version N auf N + 1; `migrateProfile` kettet bis
  `SAVE_VERSION`. Rein additive optionale Felder brauchen keine Migration (Defaults über `sanitizeProfile`).
  Vorgehen und Testmuster stehen im Dateikopf bzw. in `tests/unit/save/migrations.test.ts`.
- `navigator.storage.persist()` wird beim Start angefragt; das Ergebnis steht in `storage.persisted`
  (kein Fehler, wenn der Browser ablehnt).

## 6. Entscheidungen, Annahmen, offene Punkte

- **Vertragsergänzungen (nur optionale Felder):** `ItemBaseDef.minIlvl`, `ItemBaseDef.gender`;
  `Profile.mailbox`, `Profile.respecs`, `Profile.questClaims`, `Profile.classPointsGranted`;
  `CampaignState.pact.rev`.
- `GAME_DESIGN.md` §2 nennt Charakterpunkte auch für permanente Freischaltungen; umgesetzt ist die Regel aus
  `docs/classes/character-trees.md` (Seelenscherben). Bitte §2 angleichen.
- `LootRollOptions.lootQuality` ist ein Multiplikator (1 = neutral), `DifficultyDef.lootQuality` der Bonus darauf
  (0 = neutral); `minDifficulty` ist die 0-basierte `DifficultyDef.order`.
- Hub-Bundles sind kumulativ über alle erreichten Stufen (die Sim muss sie so anwenden).
- `coopPoints` aus Belohnungen erhöhen `pact.bonusPoints`; beim Merge gilt das Maximum. Holen zwei Spieler
  **verschiedene** Koop-Punkt-Belohnungen getrennt voneinander ab, geht beim Merge einer der Punkte verloren.
- Grant-Deduplizierung merkt nur die höchste `gid` je Sitzung (setzt die geordnete, zuverlässige Zustellung voraus)
  und behält die letzten 16 Sitzungen.
- `campaign.ngPlusLevel` setzt bisher niemand: Es gibt kein `ProgressEvent` dafür. Die App (oder ein neues
  Ereignis) muss den Zähler erhöhen, wenn ein NG+-Durchlauf beginnt; danach `refreshQuests(p)` aufrufen.
- `applyProgress` führt `refreshQuests` nur bei `flag`-, `hub`- und `lore`-Ereignissen aus (Kills bleiben billig).
  Wer Kampagnendaten direkt ändert (Merge, `ngPlusLevel`, Hub-Stufen), ruft `refreshQuests(p)` selbst auf.
- Die Schreibvorgänge bei `pagehide` sind bei IndexedDB „best effort“ (der Browser kann die Seite vorher beenden);
  deshalb zusätzlich nach wichtigen Belohnungen `flush()` aufrufen.
