/** Expedition modifiers of the region. The numbers the hazards read themselves: `modParam` in ./hazards.ts, ./collapse.ts. */
import { Tile } from '../../api';
import { registerModifierScript } from '../../enemies/modifiers';
import type { World } from '../../core/world';
import { addRuntimeHazard } from '../versunkenes_reich/effects';
import { MOD_THIN_ICE, MOD_WINTER, underSky } from './hazards';
import { FK, setWeather } from './util';

const has = (w: World, def: string): boolean => w.layout.hazards.some((h) => h.def === def);
function isFight(w: World): boolean {
  const t = w.layout.roomType;
  return w.layout.scene === FK && (t === 'combat' || t === 'elite' || t === 'challenge');
}

// "Ewiger Winter": every open room lies in the storm
registerModifierScript(MOD_WINTER, {
  onRoomStart(w, def) {
    if ((def.params?.forceBlizzard ?? 1) <= 0 || !isFight(w) || !underSky(w) || !has(w, 'hz_frost_aura')) return;
    setWeather(w, 'blizzard');
    if (!has(w, 'hz_blizzard_gust')) addRuntimeHazard(w, { def: 'hz_blizzard_gust', shape: 'rect', x: w.layout.w / 2, y: w.layout.h / 2, r: 0, h: 0, dir: 0 });
  },
});

// "Dünnes Eis": single thin plates all over the sheets of ice — always a way round
registerModifierScript(MOD_THIN_ICE, {
  onRoomStart(w, def) {
    const share = def.params?.crackedShare ?? 0.2;
    if (share <= 0 || !isFight(w)) return;
    const every = Math.max(3, Math.round(1 / share));
    const l = w.layout;
    let n = 0;
    for (let y = 2; y < l.h - 2; y++) {
      for (let x = 2; x < l.w - 2; x++) {
        if (l.tiles[y * l.w + x] !== Tile.Ice || (x + 2 * y) % every !== 0) continue;
        let near = false;
        for (const s of l.spawns) near ||= (s.x - x - 0.5) ** 2 + (s.y - y - 0.5) ** 2 < 25;
        if (near) continue;
        w.setTile(x, y, Tile.Cracked);
        n++;
      }
    }
    if (n > 0) addRuntimeHazard(w, { def: 'hz_collapsing_ice', shape: 'rect', x: l.w / 2, y: l.h / 2, r: l.w / 2, h: l.h / 2 });
  },
});
