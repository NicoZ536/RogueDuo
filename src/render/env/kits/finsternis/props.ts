/**
 * Props of the realm of darkness (docs/regions/finsternis.md, "Props"). Ids are the PropDef visuals. Auren stopped in
 * the middle of a market day: everything is in its place, clean and empty; bone grew where care was missing.
 */
import '../shared';
import { leanParts } from '../../../models/recipes/versunkenes_reich/lean';
import type { GroundInfo } from '../../ink/inkEnvironment';
import { registerPropVisual } from '../../props';
import type { StaticVisualDef } from '../../props';
import { citizen } from './citizens';
import { FI } from './palette';
import { boneArch, bonePile, coronaShard, crackedBell, voidGrowth } from './propsBone';
import { breadStall, candleField, cart, fountain, houseFront, marketStall, statueHeadless, statueSun } from './propsCity';
import { banner, chainAnchor, gatePalace, judgeDesk, registerShelf, ritualBrazier, sunDial } from './propsCourt';

type Info = GroundInfo[1];
const info = (radius: number, height: number, shadowWidth: number, more: Partial<Info> = {}): Info => ({ radius, height, shadowWidth, roots: 0, ...more });

interface Entry extends StaticVisualDef { info: Info }
const PROPS: Record<string, Entry> = {
  fi_bone_pile: { parts: (v) => leanParts(bonePile(v)), variants: 3, castShadow: true, height: 1.2, info: info(1.15, 1.1, 1.6) },
  fi_bone_arch: { parts: (v) => boneArch(v), variants: 3, height: 4.4, info: info(0.7, 3.8, 0.5) },
  fi_market_stall: { parts: (v) => leanParts(marketStall(v)), variants: 3, castShadow: true, height: 2.4, info: info(1.2, 2.2, 2.4) },
  fi_statue_sun: { parts: (v) => statueSun(v), variants: 2, height: 4.3, info: info(0.95, 3.6, 1.2) },
  fi_statue_headless: { parts: (v) => statueHeadless(v), variants: 3, height: 2.6, info: info(0.8, 2.4, 0.9) },
  fi_fountain_black: { parts: () => fountain(), height: 2.7, info: info(2.35, 1.0, 3.6) },
  fi_house_front: { parts: (v) => leanParts(houseFront(v)), variants: 3, height: 7.6, info: info(2.6, 5, 5.4) },
  fi_cart: { parts: (v) => leanParts(cart(v)), variants: 2, castShadow: true, height: 1.3, info: info(0.95, 1.0, 1.4) },
  fi_hollow_citizen: { parts: citizen, variants: 6, castShadow: true, height: 1.7, info: info(0.34, 1.5, 0.45) },
  fi_judge_desk: { parts: () => leanParts(judgeDesk()), height: 3.2, info: info(1.7, 1.9, 2.8, { pool: { radius: 3.4, strength: 0.6 } }) },
  fi_register_shelf: { parts: (v) => registerShelf(v), variants: 3, height: 3.9, info: info(1.3, 3.2, 2.8) },
  fi_chain_anchor: { parts: chainAnchor, variants: 3, height: 3.0, info: info(1.25, 1.2, 1.9) },
  fi_sun_dial: { parts: () => sunDial(), castShadow: false, height: 2.1, info: info(1.45, 0, 0) },
  fi_banner_black_sun: { parts: banner, variants: 2, castShadow: false, height: 3.7, info: info(0, 0, 0) },
  fi_ritual_brazier: { parts: () => ritualBrazier(), castShadow: true, height: 1.9, light: { color: FI.crimson, intensity: 0.85, radius: 5, z: 1.5, flicker: 0.22 }, info: info(0.55, 1.2, 0.8) },
  fi_cracked_bell: { parts: () => crackedBell(), castShadow: true, height: 1.7, info: info(1.35, 1.2, 1.9) },
  fi_corona_shard: { parts: coronaShard, variants: 2, castShadow: true, height: 1.6, light: { color: FI.corona, intensity: 0.8, radius: 4.5, z: 1, flicker: 0.06 }, info: info(0.45, 0.6, 0.4, { glow: { ch: 'b', radius: 1.9, strength: 0.6 } }) },
  fi_bread_stall: { parts: () => leanParts(breadStall()), castShadow: true, height: 1.3, info: info(0.95, 0.9, 2.0) },
  fi_gate_palace: { parts: () => leanParts(gatePalace()), height: 8.2, info: info(1.2, 0, 0) },
  fi_void_growth: { parts: voidGrowth, variants: 2, castShadow: true, height: 1.0, info: info(0.95, 0.6, 1.2, { glow: { ch: 'a', radius: 1.8, strength: 0.55 } }) },
  fi_candle_field: { parts: (v) => leanParts(candleField(v)), variants: 6, castShadow: false, height: 0.4, info: info(0, 0, 0, { glow: { ch: 'b', radius: 1.7, strength: 0.42 } }) },
};
export const PROP_IDS = Object.keys(PROPS);

export const GROUND_INFO: readonly GroundInfo[] = [
  ...Object.entries(PROPS).map(([id, p]): GroundInfo => [new RegExp('^' + id + '$'), p.info]),
  [/^fi_lantern_post$/, info(0.35, 2.4, 0.3)],
  [/^(crate|urn)$/, info(0.42, 0.8, 0.6)],
];

let done = false;
export function registerFinsternisProps(): void {
  if (done) return;
  done = true;
  for (const [id, { info: _info, ...def }] of Object.entries(PROPS)) registerPropVisual(id, def);
}
