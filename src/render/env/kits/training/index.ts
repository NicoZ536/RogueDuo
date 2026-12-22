/**
 * Training hall of the refuge: the old drill hall, roofless now. Swept ashlar, a raked sand ring, a colonnade of pilasters
 * and banners along the walls, gallery openings behind them. Same sun and palette as the hub, a little cooler and
 * calmer — the ground has to stay readable for ranges and telegraphs.
 */
import type { PropInst, RoomLayout } from '../../../../sim/api';
import { deriveLightProfile } from '../../../lighting/profile';
import { registerEnvironmentKit } from '../../environment';
import { InkEnvironment } from '../../ink/inkEnvironment';
import type { GroundInfo, RegionLook } from '../../ink/inkEnvironment';
import { registerPropVisual } from '../../props';
import { hash } from '../fluesterwald/growth';
import { HUB_GROUND_INFO, refugeLook, REFUGE } from '../hub/look';
import '../hub';
import { hallBay, hallGate, HALL_VARIANTS, sandRake } from './hall';

export const DRILL = deriveLightProfile('training', 'hub', {
  key: { ...REFUGE.key, color: 0xfff0dc },
  ambient: { ...REFUGE.ambient, sky: 0x7e7e9e },
});

const FRONT = Math.PI / 2;
/** Wall bays along the four sides, stores in the corners. Everything stands on the wall mass. */
function dressHall(layout: RoomLayout): RoomLayout {
  const props: PropInst[] = layout.props.filter((p) => p.def !== 'fw_roots');
  const add = (def: string, x: number, y: number, rot: number, scale = 1, variant = 0): void => void props.push({ def, x, y, rot, scale, variant, ent: 0 });
  const W = layout.w;
  const H = layout.h;
  const B = 3.05;
  const nx = Math.round(W / B);
  for (let i = 0; i < nx; i++) {
    const x = ((i + 0.5) / nx) * W;
    if (i === Math.floor(nx / 2)) add('trainingk_gate', x, 0.1, FRONT);
    else add('trainingk_bay', x, 0.1, FRONT, 1, i % 4);
  }
  const ny = Math.round((H - 1) / B);
  for (let i = 0; i < ny; i++) {
    const y = 1.4 + ((i + 0.5) / ny) * (H - 2);
    add('trainingk_bay', 0.1, y, 0, 1, (i + 1) % 4);
    add('trainingk_bay', W - 0.1, y, Math.PI, 1, (i + 2) % 4);
  }
  for (const [x, y] of [[2.1, 3.6], [W - 2.2, 4.1]] as const) add('hubk_stores', x, y, FRONT, 1, Math.floor(hash(x * 7) * 3));
  add('trainingk_rack', 7.0, 1.55, FRONT);
  add('trainingk_rack', W - 7.0, 1.55, FRONT);
  add('hubk_bench', 1.8, 9.4, 0);
  add('hubk_bench', W - 1.8, 9.4, Math.PI, 1, 1);
  for (const [x, y, s] of [[13, 8.4, 1.6], [7.5, 6.2, 1], [18.5, 6.2, 1], [8, 13, 0.9], [18, 13, 0.9]] as const) add('hubk_lit', x, y, FRONT, s);
  return { ...layout, props };
}

const INFO: readonly GroundInfo[] = [
  [/trainingk_(bay|gate)/, { radius: 1.3, height: 2.8, shadowWidth: 1.5, roots: 0 }],
  [/trainingk_/, { radius: 0.5, height: 0.8, shadowWidth: 0.5, roots: 0 }],
  ...HUB_GROUND_INFO,
];

export function drillLook(layout: RoomLayout): RegionLook {
  const base = refugeLook(layout);
  return {
    ...base,
    profile: DRILL,
    ground: { ...base.ground, paving: 'ashlar', earth: '#8d7d66', earthDark: '#6b5e52', earthLight: '#ae9c7c', stone: '#908a88', stoneLight: '#b8b0a2', mossiness: 0.04, tufts: 0.25, leaves: 0.25, pebbles: 0.5, puddles: 0, sigil: true, dapples: 1.4 },
    bank: { ...base.bank, soft: false, top: 0x5a5560, topDark: 0x3a3542 },
    species: [],
    groundInfo: INFO,
    growth: { color: 0x66684c, amount: 1.25 },
    pools: { radius: 6.4, strength: 0.7, per100: 0.5, small: 0.3 },
    atmosphere: { ...base.atmosphere, mist: 0.3, shafts: 5, leaves: 6, motes: 80 },
    tall: /banner|pillar|_bay|_gate/,
  };
}

let registered = false;
function registerHallProps(): void {
  if (registered) return;
  registered = true;
  registerPropVisual('trainingk_bay', { parts: hallBay, variants: HALL_VARIANTS, height: 3.4, castShadow: false });
  registerPropVisual('trainingk_gate', { parts: hallGate, height: 4, castShadow: false });
  registerPropVisual('trainingk_rack', { parts: sandRake, height: 1.4, castShadow: false });
}
registerHallProps();
registerEnvironmentKit('training', (layout, ctx) => new InkEnvironment(dressHall(layout), ctx, drillLook(layout)));
