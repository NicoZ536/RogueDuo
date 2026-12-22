/**
 * Generic ink kit: every scene without an authored kit gets the full "Kupferstich" treatment — painted ground, baked
 * light with eclipse dapples, a rocky bank instead of square walls — in the colours of its tile palette. Region
 * artists replace it by registering their own RegionLook (see kits/fluesterwald/look.ts and docs/lookdev/A/LOOK.md).
 */
import { Color } from 'three';
import type { RoomLayout } from '../../../sim/api';
import { getLightProfile } from '../../lighting/profile';
import { registerEnvironmentKit } from '../environment';
import { InkEnvironment } from '../ink/inkEnvironment';
import type { GroundInfo, RegionLook } from '../ink/inkEnvironment';
import { tilePaletteFor } from '../tilePalettes';
import { registerFluesterwaldProps } from './fluesterwald/props';

const PREFIX: Record<string, string> = { aschelande: 'al', versunkenes_reich: 'vr', frostkrone: 'fk', vergessene_wueste: 'vw', abgrund: 'ab', finsternis: 'fi' };
/** What settles on old stone, and how much. */
const GROWTH: Record<string, [number, number]> = {
  aschelande: [0x3a3234, 0.6],
  versunkenes_reich: [0x4f7a68, 0.9],
  frostkrone: [0xe4eef6, 1],
  vergessene_wueste: [0xc4a066, 0.8],
  abgrund: [0x4a3a66, 0.5],
  hub: [0x67744c, 0.75],
  training: [0x67744c, 0.4],
};

const INFO: readonly GroundInfo[] = [
  [/tree|spire|pillar|column|obelisk|pylon/, { radius: 0.55, height: 3, shadowWidth: 0.6, roots: 0 }],
  [/statue|arch|gate|house|wall|furnace|stall/, { radius: 0.8, height: 2, shadowWidth: 0.8, roots: 0 }],
  [/lantern|brazier|campfire|candle|ember|forge/, { radius: 0.35, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'b', radius: 3.4, strength: 0.75 } }],
  [/crystal|glow|shroom|rune|rift/, { radius: 0.35, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'a', radius: 2.2, strength: 0.7 } }],
  [/./, { radius: 0.45, height: 0.5, shadowWidth: 0.4, roots: 0 }],
];

/** Same hue as `hex`, at a given lightness (palettes were authored for a darker shading model). */
function tone(hex: number, l: number, sat = 1): string {
  const c = new Color(hex);
  const h = { h: 0, s: 0, l: 0 };
  c.getHSL(h);
  c.setHSL(h.h, Math.min(0.6, h.s * sat), l);
  return '#' + c.getHexString();
}
const num = (css: string): number => new Color(css).getHex();

export function genericLook(layout: RoomLayout): RegionLook {
  const p = tilePaletteFor(layout.scene);
  const [growColor, growAmount] = GROWTH[layout.scene] ?? [0x555555, 0];
  const grow = '#' + new Color(growColor).getHexString();
  const bright = layout.scene === 'frostkrone' ? 0.12 : 0;
  const warm = layout.scene === 'aschelande' || layout.scene === 'hub';
  const profile = getLightProfile(layout.scene, layout.theme);
  return {
    profile,
    ground: {
      earth: tone(p.floor, 0.37 + bright, 0.8),
      earthDark: tone(p.floor, 0.27 + bright, 0.8),
      earthLight: tone(p.floor, 0.48 + bright, 0.7),
      moss: grow,
      mossDark: tone(growColor, 0.27 + bright),
      stone: tone(p.alt, 0.53 + bright, 0.6),
      stoneLight: tone(p.alt, 0.67 + bright * 0.6, 0.5),
      stoneDark: tone(p.alt, 0.42 + bright, 0.6),
      root: tone(p.wall, 0.3),
      leaf: [tone(p.floor, 0.45, 1.2), tone(p.alt, 0.5), tone(p.wallTop, 0.4)],
      waterBed: tone(p.water, 0.2),
      ink: '#1a1226',
      gold: '#c9a35a',
      baseLight: 0.34,
      tufts: layout.scene === 'hub' ? 2 : 0.4,
      leaves: layout.scene === 'hub' ? 0.8 : 0,
      pebbles: 1.1,
      puddles: layout.scene === 'versunkenes_reich' ? 0.03 : 0.004,
      sigil: layout.roomType === 'boss' || layout.scene === 'training' || layout.scene === 'hub',
      mossiness: 0.15 + growAmount * 0.2,
      dapples: 2,
      paving: layout.scene === 'vergessene_wueste' || layout.scene === 'finsternis' || layout.scene === 'training' ? 'ashlar' : 'crazy',
    },
    bank: { top: num(tone(p.wallTop, 0.36 + bright, 0.8)), topDark: num(tone(p.wallTop, 0.24 + bright, 0.8)), rock: num(tone(p.wall, 0.42 + bright, 0.7)), rockDark: num(tone(p.wall, 0.28 + bright, 0.7)), soft: false },
    species: [
      { id: (PREFIX[layout.scene] ?? 'neutral') + '_rock', from: 0.5, to: 1.01, spacing: 1.7, density: 0.5, scale: [1.0, 2.6], tint: 0.9, low: true, sink: 0.2, squash: 0.6 },
      { id: (PREFIX[layout.scene] ?? 'neutral') + '_rock_big', from: 0.75, to: 1.01, spacing: 3.2, density: 0.3, scale: [2.6, 4.4], tint: 0.75, tall: true, sink: 0.6, clear: 1.2 },
    ],
    groundInfo: INFO,
    growth: { color: growColor, amount: growAmount },
    pools: { radius: 5.8, strength: 0.72, per100: 1.0, small: 0.6 },
    atmosphere: { mist: 0.55, mistColor: num(tone(profile.fog.color, 0.6, 0.6)), shafts: 4, shaftStrength: 0.13, motes: 90, moteColor: warm ? 0xffa45a : profile.charRim.color, blink: 0.2, leaves: layout.scene === 'hub' ? 24 : 0, leafColor: 0x9a7a48 },
    tall: /tree|arch|pillar(?!_broken)|column(?!_broken)|statue|banner|spire|obelisk|pylon|house|gate|rock_big/,
  };
}

for (const scene of ['hub', 'training', ...Object.keys(PREFIX)]) {
  registerEnvironmentKit(scene, (layout, ctx) => {
    registerFluesterwaldProps(); // shared pieces: crates, urns, chests, shrines, portals
    return new InkEnvironment(layout, ctx, genericLook(layout));
  });
}
