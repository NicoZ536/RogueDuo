/** The five themes of the region as data (E-f2 … E-f8): compositions, props, light, weather, hazards, shares. */
import type { Cluster } from '../../../world/dressing';
import type { StageStyle } from '../../../world/staging';
import * as K from './clusters';
import { achse, kabinett, vierung } from './halle';
import { aufgang, chor, gegenchor } from './kanzel';
import { doppelkette, kreuzung, schlaufe } from './kette';
import { abbruch, landzunge, terrassen } from './rand';
import { archipel, prunksaal, wendel } from './ruinen';
import type { AbSite } from './site';

export type SizeRange = readonly [number, number, number, number];
export interface Fight {
  id: string;
  draw: (s: AbSite) => void;
  size: SizeRange;
  w: number;
}
export interface AbTheme {
  id: string;
  /** Closed hall: walls, no rim, no weather from outside. */
  hall: boolean;
  darkness: number;
  fights: readonly Fight[];
  landmarks: readonly Cluster[];
  scenes: readonly Cluster[];
  cover: readonly Cluster[];
  /** Cover groups per m². */
  coverArea: number;
  breakables: readonly string[];
  smash: readonly [number, number];
  lamps: number;
  /** Loose things on the ground. */
  soft: readonly string[];
  /** What hangs in the void around the room. */
  drift: readonly string[];
  /** Brittle rim cells. */
  crumble: number;
  /** Chance of a gravity shift: always, from stage 2 on, never. */
  gravity: 'always' | 'late' | 'never';
  slowShare: number;
  bubbles: readonly [number, number];
}
export const STYLE: StageStyle = { light: K.MAGENTA, accent: K.CYAN, pillar: 'ab_crystal_spire', statue: 'ab_statue_inverted', lantern: 'ab_void_lantern', clutter: ['urn', 'crate'], decor: ['ab_debris_drift', 'bones'] };

export const AB_LOOKS: readonly AbTheme[] = [
  {
    id: 'ab_rand', hall: false, darkness: 0,
    fights: [
      { id: 'abbruch', draw: abbruch, size: [40, 48, 27, 32], w: 2.2 },
      { id: 'landzunge', draw: landzunge, size: [42, 48, 29, 32], w: 2 },
      { id: 'terrassen', draw: terrassen, size: [42, 48, 28, 32], w: 2 },
    ],
    landmarks: [K.LAST_ARCH, K.CRYSTAL_CROWN], scenes: [K.WAITING, K.SHELF, K.RING_LOSS], cover: [K.WALL_PIECE, K.SPIRE, K.CLUSTER, K.STAIR, K.STATUE],
    coverArea: 85, breakables: ['ab_crystal_cluster', 'crate', 'urn'], smash: [3, 5], lamps: 5, soft: ['ab_debris_drift', 'ab_debris_drift', 'bones'],
    drift: ['ab_floating_rock', 'ab_floating_rock', 'ab_debris_drift', 'ab_chain_link_giant', 'ab_stair_fragment'], crumble: 0.06, gravity: 'never', slowShare: 1, bubbles: [0, 1],
  },
  {
    id: 'ab_schwebende_ruinen', hall: false, darkness: 0,
    fights: [
      { id: 'archipel', draw: archipel, size: [44, 51, 34, 39], w: 2.2 },
      { id: 'prunksaal', draw: prunksaal, size: [44, 50, 31, 36], w: 2.2 },
      { id: 'wendel', draw: wendel, size: [44, 50, 35, 39], w: 2 },
    ],
    landmarks: [K.LAST_ARCH, K.RING_HEAP, K.CRYSTAL_CROWN], scenes: [K.TEAR, K.SHELF, K.WAITING, K.RING_LOSS], cover: [K.WALL_PIECE, K.STAIR, K.CLUSTER, K.STATUE],
    coverArea: 95, breakables: ['ab_crystal_cluster', 'urn', 'crate'], smash: [3, 5], lamps: 5, soft: ['ab_debris_drift', 'bones'],
    drift: ['ab_floating_rock', 'ab_stair_fragment', 'ab_debris_drift', 'ab_statue_inverted', 'ab_chain_link_giant'], crumble: 0.03, gravity: 'late', slowShare: 0.6, bubbles: [1, 2],
  },
  {
    id: 'ab_kettengrube', hall: false, darkness: 0.25,
    fights: [
      { id: 'doppelkette', draw: doppelkette, size: [33, 36, 37, 40], w: 2.2 },
      { id: 'kreuzung', draw: kreuzung, size: [34, 36, 37, 40], w: 2 },
      { id: 'schlaufe', draw: schlaufe, size: [34, 36, 37, 40], w: 2 },
    ],
    landmarks: [K.ANCHOR], scenes: [K.WAITING, K.TEAR, K.RING_LOSS], cover: [K.LINK_STUMP, K.CLUSTER, K.SPIRE],
    coverArea: 150, breakables: ['ab_crystal_cluster', 'urn'], smash: [2, 4], lamps: 5, soft: ['ab_debris_drift', 'bones'],
    drift: ['ab_chain_link_giant', 'ab_floating_rock', 'ab_debris_drift'], crumble: 0, gravity: 'always', slowShare: 0.6, bubbles: [0, 1],
  },
  {
    id: 'ab_spiegelhalle', hall: true, darkness: 0,
    fights: [
      { id: 'achse', draw: achse, size: [37, 40, 26, 28], w: 2 },
      { id: 'vierung', draw: vierung, size: [38, 40, 26, 28], w: 2 },
      { id: 'kabinett', draw: kabinett, size: [36, 40, 26, 28], w: 1.8 },
    ],
    landmarks: [K.SHARDS], scenes: [K.VANITY, K.RING_LOSS, K.SHELF], cover: [K.LOW_MIRROR, K.STATUE],
    coverArea: 200, breakables: ['ab_crystal_cluster', 'urn'], smash: [2, 3], lamps: 4, soft: ['ab_debris_drift'],
    drift: [], crumble: 0, gravity: 'never', slowShare: 0.5, bubbles: [0, 0],
  },
  {
    id: 'ab_kanzel', hall: false, darkness: 0,
    fights: [
      { id: 'chor', draw: chor, size: [37, 40, 37, 40], w: 2 },
      { id: 'aufgang', draw: aufgang, size: [34, 38, 38, 40], w: 2 },
      { id: 'gegenchor', draw: gegenchor, size: [38, 40, 36, 40], w: 2 },
    ],
    landmarks: [K.LECTERN], scenes: [K.SMALL_CHOIR, K.WAITING], cover: [K.PIPES, K.STATUE, K.CLUSTER],
    coverArea: 110, breakables: ['ab_song_pipes', 'urn'], smash: [2, 3], lamps: 5, soft: ['ab_debris_drift'],
    drift: ['ab_floating_rock', 'ab_chain_link_giant', 'ab_debris_drift', 'ab_statue_inverted'], crumble: 0, gravity: 'always', slowShare: 0, bubbles: [0, 1],
  },
];
export function lookOf(id: string): AbTheme {
  return AB_LOOKS.find((t) => t.id === id) ?? AB_LOOKS[0];
}
/** Themes with weights per expedition (E-f2). */
export function themeMix(expedition: string | undefined, layer: number): readonly (readonly [string, number])[] {
  switch (expedition) {
    case 'ab_exp1':
      return [['ab_rand', 60], ['ab_schwebende_ruinen', 40]];
    case 'ab_exp2':
      return layer >= 4 ? [['ab_kettengrube', 45], ['ab_schwebende_ruinen', 25], ['ab_spiegelhalle', 30]] : [['ab_kettengrube', 65], ['ab_schwebende_ruinen', 35]];
    case 'ab_exp3':
      return [['ab_kanzel', 50], ['ab_spiegelhalle', 25], ['ab_kettengrube', 25]];
    default:
      return [['ab_rand', 22.5], ['ab_schwebende_ruinen', 22.5], ['ab_kettengrube', 22.5], ['ab_spiegelhalle', 22.5], ['ab_kanzel', 10]];
  }
}
