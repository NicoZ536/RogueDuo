/** Composed groups of props of the Abgrund: landmarks, small scenes, cover. */
import { FRONT, circle, type Cluster } from '../../../world/dressing';

export const MAGENTA = 0xc04fd0;
export const VIOLET = 0x7a4fd0;
export const CYAN = 0x6fe3e1;
export const PALE_GOLD = 0xe8c98a;

const lantern = (x: number, y: number, p?: number): Cluster['parts'][number] => ({ def: 'ab_void_lantern', x, y, rot: 0, p });

// ── landmarks ────────────────────────────────────────────────────────────────
/** The door frame that kept standing when the wall around it fell. */
export const LAST_ARCH: Cluster = { r: 3.4, parts: [{ def: 'ab_ruin_arch_floating', x: 0, y: -0.6, scale: 1.35, rot: FRONT }, lantern(-2.6, 0.6), lantern(2.6, 0.6), { def: 'ab_debris_drift', x: 0.6, y: 1.8 }], light: { color: MAGENTA, intensity: 1.1, radius: 9, z: 2.6 } };
/** Two who were buried together: the rings of everybody who came after them. */
export const RING_HEAP: Cluster = { r: 3, parts: [{ def: 'ab_bundring_pile', x: 0, y: 0, scale: 1.5 }, { def: 'ab_statue_inverted', x: -2, y: -1.4, rot: 0.5, scale: 1.1 }, { def: 'ab_statue_inverted', x: 2, y: -1.4, rot: Math.PI - 0.5, scale: 1.1 }, lantern(0, -2.2)], light: { color: PALE_GOLD, intensity: 1, radius: 8, z: 1 } };
/** A crystal that grew through the floor of the throne room. */
export const CRYSTAL_CROWN: Cluster = { r: 3.2, parts: [{ def: 'ab_crystal_spire', x: 0, y: -0.4, scale: 1.7 }, { def: 'ab_crystal_spire', x: -1.9, y: 0.5, scale: 0.9 }, { def: 'ab_crystal_spire', x: 1.8, y: 0.3, scale: 1.1 }, { def: 'ab_crystal_cluster', x: 0.6, y: 2 }, { def: 'ab_debris_drift', x: -0.8, y: 1.6 }], light: { color: VIOLET, intensity: 1.4, radius: 10, z: 2.2 } };
/** The ring that takes the pull of the chain. */
export const ANCHOR: Cluster = { r: 2.4, parts: [{ def: 'ab_anchor_ring', x: 0, y: 0, scale: 1.4, rot: 0 }, lantern(-2, 1.4), lantern(2, 1.4)], light: { color: MAGENTA, intensity: 1, radius: 8, z: 1.4 } };
/** Where the choir master stood. */
export const LECTERN: Cluster = { r: 3, parts: [{ def: 'ab_song_pipes', x: 0, y: -1.6, scale: 1.3, rot: FRONT }, { def: 'ab_pulpit_rail', x: -1.8, y: 0.2, rot: 0 }, { def: 'ab_pulpit_rail', x: 1.8, y: 0.2, rot: 0 }, { def: 'ab_statue_inverted', x: -2.6, y: -1.4, rot: FRONT }, { def: 'ab_statue_inverted', x: 2.6, y: -1.4, rot: FRONT }], light: { color: PALE_GOLD, intensity: 1.2, radius: 9, z: 2.4 } };
/** Broken mirrors, everybody in them looks away. */
export const SHARDS: Cluster = { r: 2.6, parts: [{ def: 'ab_mirror_broken', x: -1.3, y: -0.6, rot: 0.6 }, { def: 'ab_mirror_broken', x: 1.4, y: -0.3, rot: 2.2 }, { def: 'ab_crystal_cluster', x: 0.2, y: 1.6 }], light: { color: CYAN, intensity: 1.2, radius: 9, z: 1.8 } };

// ── little scenes ────────────────────────────────────────────────────────────
/** Somebody waited here with a light, for a long time. */
export const WAITING: Cluster = { r: 1.9, w: 2, parts: [{ def: 'ab_stair_fragment', x: 0, y: -0.8, rot: 0.2 }, lantern(1.4, -0.3), { def: 'bones', x: -1, y: 0.6 }, { def: 'urn', x: 1.2, y: 0.8, p: 0.7 }] };
export const RING_LOSS: Cluster = { r: 1.7, w: 1.5, parts: [{ def: 'ab_bundring_pile', x: 0, y: 0.2 }, { def: 'ab_statue_inverted', x: -1.2, y: -0.8, rot: 0.6 }, lantern(1.2, -0.7)] };
export const SHELF: Cluster = { r: 2, w: 1.7, parts: [{ def: 'ab_ruin_wall_tilted', x: 0, y: -1, rot: FRONT, scale: 0.9 }, { def: 'urn', x: -0.9, y: 0.3 }, { def: 'urn', x: 0.3, y: 0.5 }, { def: 'crate', x: 1.4, y: 0.4 }] };
export const TEAR: Cluster = { r: 1.8, w: 1.5, parts: [{ def: 'ab_rift_tear', x: 0, y: -0.4, rot: FRONT, scale: 1.1 }, { def: 'ab_crystal_cluster', x: 1.4, y: 0.6 }, { def: 'ab_debris_drift', x: -0.8, y: 0.7 }], light: { color: VIOLET, intensity: 0.8, radius: 4, z: 1.4 } };
export const SMALL_CHOIR: Cluster = { r: 2.1, w: 1.8, parts: [{ def: 'ab_song_pipes', x: 0, y: -1, rot: FRONT }, { def: 'ab_crystal_spire', x: 1.6, y: 0.2, scale: 0.7 }, { def: 'ab_statue_inverted', x: -1.6, y: -0.2, rot: 0.3 }] };
export const VANITY: Cluster = { r: 1.7, w: 1.6, parts: [{ def: 'ab_mirror_broken', x: 0, y: -0.7, rot: FRONT }, { def: 'urn', x: 1.2, y: 0.2 }, { def: 'bones', x: -0.7, y: 0.6 }] };

// ── cover ────────────────────────────────────────────────────────────────────
export const WALL_PIECE: Cluster = { r: 1.9, w: 3, spin: true, parts: [{ def: 'ab_ruin_wall_tilted', x: 0, y: 0 }, { def: 'ab_debris_drift', x: 1.2, y: 1 }, { def: 'ab_stair_fragment', x: 1.9, y: 0.4, p: 0.4, scale: 0.8 }] };
export const SPIRE: Cluster = { r: 1.6, w: 2.6, parts: [{ def: 'ab_crystal_spire', x: 0, y: 0 }, { def: 'ab_crystal_spire', x: 1.3, y: 0.5, scale: 0.65, p: 0.7 }, { def: 'ab_debris_drift', x: -0.8, y: 0.8 }] };
export const CLUSTER: Cluster = { r: 1.5, w: 2, parts: [{ def: 'ab_crystal_cluster', x: 0, y: 0 }, { def: 'ab_crystal_cluster', x: 1.4, y: 0.4, scale: 0.8, p: 0.35 }] };
export const STAIR: Cluster = { r: 1.7, w: 2, spin: true, parts: [{ def: 'ab_stair_fragment', x: 0, y: 0, scale: 1.15 }, { def: 'ab_debris_drift', x: 1, y: 1 }] };
export const STATUE: Cluster = { r: 1.5, w: 1.6, parts: [{ def: 'ab_statue_inverted', x: 0, y: 0, rot: FRONT, scale: 1.15 }, { def: 'urn', x: 1.3, y: 0.5, p: 0.5 }] };
export const LINK_STUMP: Cluster = { r: 1.9, w: 1.6, spin: true, parts: [{ def: 'ab_chain_link_giant', x: 0, y: 0, scale: 0.85 }, { def: 'ab_debris_drift', x: 1.4, y: 0.6 }] };
export const PIPES: Cluster = { r: 1.7, w: 2.4, parts: [{ def: 'ab_song_pipes', x: 0, y: 0, rot: FRONT }, { def: 'ab_debris_drift', x: 1, y: 0.9 }] };
export const LOW_MIRROR: Cluster = { r: 1.5, w: 2.2, spin: true, parts: [{ def: 'ab_mirror_broken', x: 0, y: 0 }, { def: 'ab_debris_drift', x: 0.8, y: 0.9, p: 0.6 }] };
export const LANTERN_RING = (n: number, r: number): Cluster => ({ r: r + 0.6, parts: circle('ab_void_lantern', n, r, { from: Math.PI / n }) });
