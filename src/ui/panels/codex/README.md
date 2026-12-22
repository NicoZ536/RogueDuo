# Codex panels: Bibliothek, Trophäenhalle, Trainingshalle

`import '@/ui/panels/codex'` registers three panels (open with `ui.openPanel(id, { tab })`):

| Panel | Tabs (`tab` param) | NPC |
|---|---|---|
| `library` | `chronik` · `bestiarium` · `zustaende` · `gebiete` · `sequenzen` · `statistik` · `ausbau` | Archivarin Selma |
| `trophy` | `trophaeen` · `erfolge` · `zierwerk` · `kopfgelder` · `chronik` · `ausbau` | Chronist Fenn |
| `training` | `halle` · `gegner` · `ausbau` | Reva |

Without a `tab` the first content tab opens (the `ausbau` tab if the building is not built yet).

## App hooks

- **Cutscene replay** — `AppContext` has no entry for it. The app installs one after `createUi()`:
  `setCutsceneReplayHook((ctx, id) => cutscenePlayer.play(id))`. Without it the library shows the transcript only.
- **Training hall** — entering / leaving goes through `ctx.game.requestScene('training' | 'hub')`; the panel
  waits up to 2.5 s for `RunState.scene` to change and otherwise shows an honest error toast. Hall controls send
  `ctx.game.command({ c: 'training', action, arg })` (`spawn` with `'dummy'` or an enemy id, `clear`, `reset`,
  `toggleAi`, `godmode`); the meter reads `RunState.training`.
- **Cosmetics** — no meta function equips cosmetics yet; `equipCosmetic` / `unequipCosmetic` (exported here) write
  `Profile.cosmetics.equipped` and are called inside `ctx.profile.update('character', …)`.

## Files

- `shared/` — `BuildingPanel` base (title with NPC, level chip, tab rail, `Ausbau` tab), building view model and
  upgrade action (`upgradeBuilding` + `reportHubUpgrade` + `updateLoadout`), small widgets (split view, accordion,
  portraits, empty states — kept here instead of `src/ui/core`).
- `library/`, `trophy/`, `training/` — pure view models (`model.ts`, unit-tested) and one file per tab.
- Tests: `tests/unit/ui/panels/codex/`, e2e/screenshots: `node tests/e2e/ui/panels/codex.mjs`, harness:
  `harness-panels-codex.html` (see `src/ui/harness/panels/codex.ts` for the query parameters).
