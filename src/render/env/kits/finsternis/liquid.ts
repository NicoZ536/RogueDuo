/**
 * Everything the kit draws with light instead of stone. All surfaces share the uniform block and the little ink
 * library of the drowned kingdom (versunkenes_reich/liquid.ts); the pictures are the region's own.
 *
 *   Nothing  the void under and around every room, and the black mirror pools (opaque, one draw call)
 */
import { BufferAttribute, BufferGeometry, Mesh, ShapeUtils, Vector2, Vector4 } from 'three';
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import { plateOutlines } from '../../ink/terrain';
import { WATER_COMMON, liquidMaterial } from '../versunkenes_reich/liquid';
import type { WaterLight } from '../versunkenes_reich/liquid';
import type { FiArena, FiTheme } from './palette';

export { WATER_COMMON, liquidMaterial };
export type { WaterLight };

/** Depth of the nothing below the floor. */
export const depthOf = (theme: FiTheme, arena: FiArena): number => (theme === 'schwelle' || arena === 'nharos' ? 3.4 : 1.9);

const VOID_FRAG = /* glsl */ `
${WATER_COMMON}
varying float vKind;   // 0 the nothing, 1 mirror pool
uniform vec4 uRing;    // centre x, z, radius, strength
uniform vec2 uMood;    // flare of the corona 0..1, cycle of the black sun -1..1
void main() {
  vec2 p = vWorld.xz;
  float n = texture2D( tInkNoise, p * 0.021 + uTime * 0.0016 ).a;
  float m = texture2D( tInkNoise, p * 0.057 - uTime * 0.002 ).b;
  vec3 col;
  if ( vKind > 0.5 ) {
    // polished night: the sky in it is the black sun and nothing else
    col = vec3( 0.022, 0.022, 0.026 ) + uAmb * ( 0.02 + 0.03 * smoothstep( 0.5, 0.53, n ) );
    float still = ripples( p, 2.1, uTime * 0.35, 0.3 );
    col += uAmb * 0.2 * still;
    vec2 e = eclipseMirror( vWorld, 0.012 );
    col = mix( col, vec3( 0.008, 0.007, 0.010 ), e.x );
    col += uCorona.rgb * e.y * ( 0.9 + 0.25 * uMood.y + uMood.x );
    // two gold reflections of the kerb, drawn like contour lines
    col += uKey * 0.05 * edgeLine( n, 0.62, 1.2 );
  } else {
    // the nothing is a haze of ash, not black paint: three flat slate tones with a slow engraved contour between them
    float a = n * 0.7 + m * 0.3;
    col = vec3( 0.0200, 0.0196, 0.0226 );
    col = mix( col, vec3( 0.0290, 0.0284, 0.0320 ), smoothstep( 0.44, 0.46, a ) );
    col = mix( col, vec3( 0.0410, 0.0400, 0.0440 ), smoothstep( 0.56, 0.58, a ) * 0.8 );
    col += uAmb * 0.035 * ( edgeLine( a, 0.45, 1.1 ) + edgeLine( a, 0.57, 1.0 ) );
    if ( uRing.w > 0.0 ) {
      vec2 q = p - uRing.xy;
      float r = length( q );
      float ang = atan( q.y, q.x );
      float o = r - uRing.z;
      float ray = texture2D( tInkNoise, vec2( ang * 0.955 + 0.13, 0.37 ) ).r;
      float ray2 = texture2D( tInkNoise, vec2( ang * 0.318 + 0.7, 0.71 + uTime * 0.0012 ) ).b;
      float len = 1.6 + 9.0 * ray * ray + 5.0 * smoothstep( 0.5, 0.75, ray2 );
      float flare = 1.0 + uMood.x * 0.9 + uMood.y * 0.12;
      len *= flare;
      // rays are strokes: hard on their sides, tapering outwards
      float u = ang * 34.0;
      float s = abs( fract( u ) - 0.5 ) * 2.0;
      float id = floor( u );
      float h = hash21( vec2( id, 3.0 ) );
      float t = clamp( o / ( len * ( 0.5 + h * 0.8 ) ), 0.0, 1.0 );
      float stroke = cover( s, 0.5 * ( 1.0 - t ), fwidth( u ) * 2.0 + 1e-4 ) * step( 0.0, o ) * step( o, len * ( 0.5 + h * 0.8 ) );
      float halo = exp( - max( o, 0.0 ) * 0.42 ) * smoothstep( - 0.25, 0.1, o );
      float rim = 1.0 - smoothstep( 0.05, 0.32, abs( o - 0.12 ) );
      vec3 gold = vec3( 1.0, 0.62, 0.22 );
      col += gold * uRing.w * flare * ( stroke * ( 0.5 - 0.3 * t ) + halo * 0.3 + rim * 0.9 );
      // inside the ring: the disc itself, blacker than the rest
      col *= mix( 1.0, 0.62, smoothstep( 0.4, - 1.5, o ) );
    }
  }
  gl_FragColor = vec4( col, 1.0 );
}`;

/** Triangles of all cells with one tile, along their built outline. */
export function area(l: RoomLayout, inside: (i: number) => boolean): number[] {
  const tiles = new Uint8Array(l.tiles.length);
  for (let i = 0; i < tiles.length; i++) tiles[i] = inside(i) ? Tile.Floor : Tile.Pit;
  const out: number[] = [];
  const rims = plateOutlines({ ...l, tiles });
  const wind = (p: number[]): number => { let a = 0; for (let i = 0; i < p.length; i += 2) a += (p[i] as number) * (p[(i + 3) % p.length] as number) - (p[(i + 2) % p.length] as number) * (p[i + 1] as number); return a; };
  for (const p of rims) {
    // pools have no islands: holes are left out
    if (wind(p) < 0) continue;
    const pts = Array.from({ length: p.length / 2 }, (_, i) => new Vector2(p[i * 2], p[i * 2 + 1]));
    for (const t of ShapeUtils.triangulateShape(pts, [])) {
      const [a, b, c] = t.map((i) => pts[i] as Vector2) as [Vector2, Vector2, Vector2];
      const up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0;
      for (const v of up ? [a, b, c] : [a, c, b]) out.push(v.x, v.y);
    }
  }
  return out;
}

export class Nothing {
  readonly mesh: Mesh;
  /** x = flare of the corona (0 calm .. 1 pulse), y = cycle of the black sun. */
  readonly mood = new Vector2();
  readonly ring = new Vector4();
  private readonly trash: { dispose(): void }[] = [];

  constructor(l: RoomLayout, theme: FiTheme, arena: FiArena, light: WaterLight) {
    const y = -depthOf(theme, arena);
    const pos: number[] = [];
    const kind: number[] = [];
    const put = (x0: number, z0: number, x1: number, z1: number, h: number, k: number): void => {
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]] as const) {
        pos.push(x, h, z);
        kind.push(k);
      }
    };
    put(-46, -46, l.w + 46, l.h + 40, y, 0);
    const pools = area(l, (i) => l.tiles[i] === Tile.Water);
    for (let i = 0; i < pools.length; i += 2) {
      pos.push(pools[i] as number, 0.03, pools[i + 1] as number);
      kind.push(1);
    }
    const c = l.tags.center ?? { x: l.w / 2, y: l.h / 2 };
    // the arena itself is the disc; elsewhere the sun lies far below and only looks through the gaps
    if (arena === 'nharos') this.ring.set(c.x, c.y, 22.6, 1.15);
    else if (theme === 'schwelle') this.ring.set(l.w / 2, l.h / 2 + 1, l.h * 0.46, 1);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aKind', new BufferAttribute(new Float32Array(kind), 1));
    const m = liquidMaterial(VOID_FRAG, light, { uRing: { value: this.ring }, uMood: { value: this.mood } }, false);
    m.fog = false;
    m.vertexShader = 'attribute float aKind;\nvarying float vKind;\n' + m.vertexShader.replace('void main() {', 'void main() {\n  vKind = aKind;');
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11;
    this.mesh.name = 'fi.nothing';
    this.trash.push(g, m);
  }
  dispose(): void {
    for (const t of this.trash) t.dispose();
  }
}
