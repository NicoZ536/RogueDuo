/**
 * The sand sea: where the tile grid says "wall", dunes rise with sharp crests, and they run on beyond the room until
 * the haze takes them. One height field, meshed in chunks, with a shader of its own that engraves what sand does:
 * wind ripples on the lit side, lines of falling grains on the slip face, a drawn crest between the two.
 *
 * Buried places (tombs, town) use the same field: the sand stands level with the crown of their walls.
 */
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, Vector4 } from 'three';
import type { RoomLayout } from '../../../../sim/api';
import type { Steps } from '../../../core/steps';
import { Bank } from '../../ink/terrain';
import { liquidMaterial } from '../versunkenes_reich/liquid';
import type { WaterLight } from '../versunkenes_reich/liquid';

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function lattice(x: number, y: number): number {
  let k = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  k = Math.imul(k ^ (k >>> 13), 1274126177);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
}
/** Smooth value noise 0..1. */
export function vnoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = lattice(xi, yi) + (lattice(xi + 1, yi) - lattice(xi, yi)) * sx;
  const b = lattice(xi, yi + 1) + (lattice(xi + 1, yi + 1) - lattice(xi, yi + 1)) * sx;
  return a + (b - a) * sy;
}

export interface DuneLook {
  /** Crest height above the shoulder, distance between crests (m), wind (rad, sim plane). */
  amp: number;
  wave: number;
  wind: number;
  /** Height the sand reaches right behind its edge. */
  shoulder: number;
  /** 0 = sand, 1 = fused to glass (facets instead of ripples). */
  glass: number;
  color: number;
  dark: number;
  /** Height the sand sinks to where it stands between the camera and a hero. */
  knee: number;
  /** Buried architecture: cells that carry masonry stay free, the sand behind stands at this height. */
  brim?: number;
  /** Lattice cells kept free (masonry, wall cells); 1 = nothing grows here. */
  free?: Uint8Array;
  /** Height of the fill per cell inside closed blocks (0 = none). */
  inner?: Float32Array;
}

/** Where the slip face begins in the profile of a crest. */
const CREST = 0.72;

export class DuneField {
  private readonly bank: Bank;
  private readonly wx: number;
  private readonly wy: number;
  constructor(private readonly l: RoomLayout, readonly look: DuneLook) {
    this.bank = new Bank(l, false, 1);
    this.wx = Math.cos(look.wind);
    this.wy = Math.sin(look.wind);
  }
  /** Phase 0..1 across a crest and its strength at a point. */
  crest(x: number, y: number, out: { f: number; k: number }): void {
    const { wave } = this.look;
    const s = this.l.seed % 97;
    const bend = (vnoise(x * 0.085 + s, y * 0.085) - 0.5) * 2.6 + (vnoise(x * 0.23, y * 0.23 + s) - 0.5) * 0.5;
    const u = (x * this.wx + y * this.wy) / wave + bend;
    out.f = u - Math.floor(u);
    out.k = smooth(0.24, 0.6, vnoise(Math.floor(u) * 3.7 + s, (-x * this.wy + y * this.wx) * 0.09 + s));
  }
  /** Height of the sand inside a closed block of masonry: as high as the walls around it may be (0 = open country). */
  private level(x: number, y: number): number {
    const { l, look } = this;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (!look.inner || cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) return 0;
    return look.inner[cy * l.w + cx] as number;
  }
  height(x: number, y: number): number {
    const { l, look, bank } = this;
    const inside = bank.inside(x, y);
    const brim = look.brim;
    if (brim !== undefined) {
      const cx = Math.floor(x);
      const cy = Math.floor(y);
      if (cx >= 0 && cy >= 0 && cx < l.w && cy < l.h && look.free && look.free[cy * l.w + cx]) return -1;
    } else if (inside <= 0.42) return -1;
    this.crest(x, y, tmp);
    const f = tmp.f;
    const rise = f < CREST ? smooth(0, CREST, f) * (0.7 + 0.3 * (f / CREST)) : 1 - smooth(CREST, 1, f);
    const low = Math.min(1, bank.lowness(x, y) * 1.1);
    if (brim !== undefined) {
      const c = this.level(x, y);
      if (c > 0) return c + (rise * tmp.k * 0.3 + (vnoise(x * 0.7, y * 0.7) - 0.4) * 0.24) * Math.min(1, c);
      const north = brim + rise * tmp.k * look.amp + (vnoise(x * 0.4, y * 0.4) - 0.5) * 0.3;
      return north * (1 - low) + (0.34 + (vnoise(x * 0.5, y * 0.5) - 0.5) * 0.4) * low;
    }
    const foot = smooth(0.42, 0.78, inside);
    const deep = bank.depth(x, y);
    const n = vnoise(x * 0.16 + 9, y * 0.16 + 4);
    const high = look.shoulder * (0.75 + n * 0.5) + deep * (0.7 + n * 0.8) + rise * tmp.k * look.amp * (0.35 + 0.65 * deep);
    const flat = 0.13 + n * 0.1 + rise * (0.35 + 0.65 * tmp.k) * 0.42;
    return foot * (high * (1 - low) + flat * low);
  }
}
const tmp = { f: 0, k: 0 };

/**
 * The stage has an open front: sand between the camera and a hero (or the middle of the picture) sinks to knee height,
 * point by point, together with the walls that hold it (INK_CUT in ink/glsl.ts, `stump` in env/ink/chunks.ts).
 */
const SINK = /* glsl */ `
uniform vec4 uHero[ 2 ];
uniform float uKnee;
float roomFor( vec2 at, vec2 p, vec2 south, vec2 span ) {
  vec2 d = p - at;
  return smoothstep( span.x, span.y, dot( d, south ) ) * ( 1.0 - smoothstep( 29.0, 30.0, abs( d.x * south.y - d.y * south.x ) ) );
}
vec4 sink( vec4 wp ) {
  if ( wp.y <= uKnee ) return wp;
  vec3 fwd = - vec3( viewMatrix[ 0 ].z, viewMatrix[ 1 ].z, viewMatrix[ 2 ].z );
  vec2 south = - normalize( fwd.xz + vec2( 0.0, - 1e-4 ) );
  vec2 focus = cameraPosition.xz + fwd.xz * ( ( cameraPosition.y - 0.7 ) / max( 0.2, - fwd.y ) );
  float gone = smoothstep( 1.4, 3.2, dot( wp.xz - focus, south ) );
  for ( int i = 0; i < 2; i ++ ) gone = max( gone, uHero[ i ].w * roomFor( uHero[ i ].xy, wp.xz, south, vec2( 0.5, 1.7 ) ) );
  wp.y = uKnee + ( wp.y - uKnee ) * ( 1.0 - 0.96 * gone );
  return wp;
}
`;
const FRAG_HEAD = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D tInkNoise;
uniform sampler2D tLightMap;
uniform vec4 uLightMapXf;
uniform vec3 uGlowA;
uniform vec3 uGlowB;
uniform vec3 uInk;
uniform vec4 uCorona;
uniform vec3 uEclipseDirW;
uniform vec4 uHero[ 2 ];
uniform vec4 uDetail;
uniform float uTime;
uniform vec3 uAmb;
uniform vec3 uKey;
varying vec3 vWorld;
`;
const FRAG = /* glsl */ `
${FRAG_HEAD}
uniform vec4 uRoom;  // 1/w, 1/h, w, h
uniform vec3 uSand;
uniform vec3 uDark;
uniform vec4 uWind;  // cos, sin, glass, storm
varying vec3 vNrm;
varying vec4 vDune;  // sun 0..1, nearness of the crest line, crest strength, height
float band( float v, float at ) { float w = max( fwidth( v ), 0.002 ); return smoothstep( at - w, at + w, v ); }
/** Burin line set: u counts lines, w = half width 0..1, broken by noise along v. */
float strokes( float u, float v, float w, float gap ) {
  float id = floor( u );
  float s = abs( fract( u ) - 0.5 ) * 2.0;
  float br = texture2D( tInkNoise, vec2( v * 0.09 + id * 0.37, id * 0.173 ) ).r;
  float fw = max( fwidth( u ), 1e-4 ) * 1.6;
  float fade = 1.0 - smoothstep( 0.5, 1.0, fw );
  float ww = w * ( 0.55 + 0.9 * br );
  return ( 1.0 - smoothstep( ww, ww + fw, s ) ) * smoothstep( gap - 0.06, gap + 0.06, br ) * fade;
}
void main() {
  vec3 N = normalize( vNrm );
  vec2 p = vWorld.xz;
  float glass = uWind.z;
  float n1 = texture2D( tInkNoise, p * 0.031 ).a;
  float n2 = texture2D( tInkNoise, p * 0.13 ).b;
  if ( glass > 0.5 ) {
    // fused sand breaks in planes: the normal of a facet, not of a dune
    vec2 q = p * 0.62 + ( n2 - 0.5 ) * 0.3;
    vec2 c = floor( q );
    float tri = step( fract( q.x ) + fract( q.y ), 1.0 );
    vec2 r = texture2D( tInkNoise, ( c + tri * 0.5 ) * 0.219 ).rb - 0.5;
    N = normalize( N + vec3( r.x, 0.0, r.y ) * 0.6 );
  }
  float ndl = dot( N, uEclipseDirW ) * 0.5 + 0.5;
  vec2 uv = p * uRoom.xy;
  vec2 o2 = max( max( - p, p - uRoom.zw ), 0.0 );
  float away = clamp( length( o2 ) * 0.4, 0.0, 1.0 );
  vec4 lm = texture2D( tLightMap, clamp( uv, 0.0, 1.0 ) );
  float sun = band( vDune.x + ( n2 - 0.5 ) * 0.24, 0.5 );
  float mid = band( ndl, 0.72 ) * sun;
  float lit = band( ndl, 0.86 ) * sun;
  // fused sand lies outside the fighting ground: its planes stay below the brightness of the floor
  float level = ( mid * 0.45 + lit * 0.55 ) * ( glass > 0.5 ? 0.42 : 1.0 );
  vec3 alb = mix( uSand, uDark, 0.34 * smoothstep( 0.45, 0.6, n1 ) );
  alb *= 0.94 + 0.12 * texture2D( tInkNoise, p * 0.41 ).g;
  float up = N.y;
  vec3 light = uAmb * mix( 0.8, 1.0, up ) + uKey * level;
  float ref = dot( uAmb + uKey, vec3( 0.3, 0.59, 0.11 ) );
  float tone = clamp( dot( light, vec3( 0.3, 0.59, 0.11 ) ) / ref, 0.0, 1.0 );
  vec3 col = alb * light * ( mix( 0.62, 1.0, tone ) / max( tone, 0.06 ) );
  vec2 w = uWind.xy;
  float a = dot( p, w );
  float b = dot( p, vec2( - w.y, w.x ) );
  float slip = smoothstep( 0.06, 0.2, dot( N.xz, w ) );
  vec3 pen = mix( uInk, uDark * uAmb, 0.35 );
  if ( glass < 0.5 ) {
    // ripples of the wind, bent by the ground; they thin out on the bright crests
    float bend = ( texture2D( tInkNoise, p * 0.043 ).b - 0.5 ) * 3.2 + ( n2 - 0.5 ) * 0.7;
    float rp = strokes( a * 3.1 + bend, b, 0.2, 0.36 ) * ( 1.0 - slip ) * smoothstep( 0.7, 0.9, up );
    col = mix( col, alb * light * vec3( 0.52, 0.44, 0.42 ), rp * 0.42 );
    float rl = strokes( a * 3.1 + bend + 0.2, b, 0.1, 0.4 ) * ( 1.0 - slip ) * level;
    col = mix( col, alb * light * 1.14, rl * 0.45 );
    // slip face and shaded flanks: grains run down the slope, so do the lines
    float along = abs( N.x ) > abs( N.z ) ? p.y : p.x;
    float fall = strokes( along * 6.5 + ( n2 - 0.5 ) * 0.8, vDune.w * 3.0 + along * 0.2, 0.34, 0.3 );
    float shade = ( 1.0 - level ) * smoothstep( 0.98, 0.86, up );
    col = mix( col, pen, fall * shade * 0.34 );
    float flat1 = strokes( a * 4.2 + bend * 1.2, b, 0.24, 0.46 ) * ( 1.0 - sun ) * smoothstep( 0.86, 0.96, up );
    col = mix( col, pen, flat1 * 0.28 );
    float cr = smoothstep( 0.93, 0.97, vDune.y ) * smoothstep( 0.35, 0.6, vDune.z ) * smoothstep( 0.3, 0.7, vDune.w );
    col = mix( col, pen, cr * 0.5 * step( 0.3, texture2D( tInkNoise, vec2( b * 0.06, 0.3 ) ).r ) );
    float hi = smoothstep( 0.82, 0.9, vDune.y ) * vDune.z * sun * ( 1.0 - slip );
    col += uKey * alb * hi * 0.22;
  } else {
    vec3 V = normalize( cameraPosition - vWorld );
    float gl = pow( max( 0.0, dot( N, normalize( V + uEclipseDirW ) ) ), 26.0 ) * sun;
    col += uKey * smoothstep( 0.42, 0.48, gl ) * 0.16;
    float fall = strokes( ( p.x + p.y * 0.4 ) * 5.0, p.y, 0.3, 0.36 ) * ( 1.0 - level );
    col = mix( col, pen, fall * 0.32 );
    float rim = 1.0 - max( 0.0, dot( N, V ) );
    col += uGlowA * smoothstep( 0.62, 0.8, rim ) * 0.18;
  }
  vec3 glow = ( uGlowA * lm.g * lm.g + uGlowB * lm.b * lm.b ) * ( 1.0 - away );
  col += alb * glow * 1.2 * exp( - max( 0.0, vWorld.y ) );
  gl_FragColor = vec4( col, 1.0 );
  #include <fog_fragment>
}`;

/** Room size around the grid that is still modelled. */
const REACH = 16;

export class Dunes {
  readonly group = new Group();
  readonly field: DuneField;
  readonly storm = new Vector4();
  private readonly trash: { dispose(): void }[] = [];
  constructor(private readonly l: RoomLayout, look: DuneLook, light: WaterLight) {
    this.group.name = 'vw.dunes';
    this.field = new DuneField(l, look);
    this.storm.set(Math.cos(look.wind), Math.sin(look.wind), look.glass, 0);
    const s = new Color(look.color);
    const d = new Color(look.dark);
    this.mat = liquidMaterial(FRAG, light, { uRoom: { value: new Vector4(1 / l.w, 1 / l.h, l.w, l.h) }, uSand: { value: s }, uDark: { value: d }, uWind: { value: this.storm }, uKnee: { value: look.knee } }, false);
    this.mat.vertexShader = 'attribute vec4 aDune;\nvarying vec4 vDune;\nvarying vec3 vNrm;\n' + SINK + this.mat.vertexShader.replace('void main() {', 'void main() {\n  vDune = aDune;\n  vNrm = normal;').replace('vec4( position, 1.0 );', 'vec4( position, 1.0 );\n  wp = sink( wp );');
    this.trash.push(this.mat);
  }
  private readonly mat;

  *build(): Steps {
    const { l, field } = this;
    const S = 0.5;
    const nx = Math.round((l.w + REACH * 2) / S) + 1;
    const ny = Math.round((l.h + REACH * 2) / S) + 1;
    const H = new Float32Array(nx * ny);
    const at = (i: number): number => -REACH + i * S;
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) H[j * nx + i] = field.height(at(i), at(j));
      if ((j & 3) === 3) yield;
    }
    const h = (i: number, j: number): number => Math.max(-0.05, H[Math.max(0, Math.min(ny - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))] as number);
    // sun seen from every lattice point: march towards the light over the field
    const sx = Math.cos((-112 * Math.PI) / 180);
    const sy = Math.sin((-112 * Math.PI) / 180);
    const tan = Math.tan((50 * Math.PI) / 180);
    const sun = (i: number, j: number): number => {
      const y0 = h(i, j);
      let v = 1;
      for (let k = 1; k <= 8; k++) {
        const o = h(Math.round(i + (sx * k * 0.5) / S), Math.round(j + (sy * k * 0.5) / S)) - (y0 + k * 0.5 * tan);
        v = Math.min(v, 0.5 - o * 3);
      }
      return Math.max(0, Math.min(1, v));
    };
    const CH = 32; // cells per chunk (16 m)
    const vert = new Int32Array(nx * ny);
    for (let cj = 0; cj < ny - 1; cj += CH) for (let ci = 0; ci < nx - 1; ci += CH) {
      const pos: number[] = [];
      const nrm: number[] = [];
      const dun: number[] = [];
      const idx: number[] = [];
      vert.fill(-1);
      const put = (i: number, j: number): number => {
        const k = j * nx + i;
        let v = vert[k] as number;
        if (v >= 0) return v;
        v = pos.length / 3;
        vert[k] = v;
        const x = at(i);
        const y = at(j);
        pos.push(x, h(i, j), y);
        const dx = (h(i + 1, j) - h(i - 1, j)) / (2 * S);
        const dz = (h(i, j + 1) - h(i, j - 1)) / (2 * S);
        const len = Math.hypot(dx, 1, dz);
        nrm.push(-dx / len, 1 / len, -dz / len);
        field.crest(x, y, tmp);
        dun.push(sun(i, j), tmp.f < CREST ? tmp.f / CREST : 1 - (tmp.f - CREST) / (1 - CREST), tmp.k, h(i, j));
        return v;
      };
      for (let j = cj; j < Math.min(ny - 1, cj + CH); j++) for (let i = ci; i < Math.min(nx - 1, ci + CH); i++) {
        const a = H[j * nx + i] as number;
        const b = H[j * nx + i + 1] as number;
        const c = H[(j + 1) * nx + i + 1] as number;
        const d = H[(j + 1) * nx + i] as number;
        if (a < 0 && b < 0 && c < 0 && d < 0) continue;
        const [A, B, C, D] = [put(i, j), put(i, j + 1), put(i + 1, j + 1), put(i + 1, j)];
        if (Math.abs(a - c) < Math.abs(b - d)) idx.push(A, B, C, A, C, D);
        else idx.push(A, B, D, B, C, D);
      }
      yield;
      if (idx.length === 0) continue;
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
      g.setAttribute('aDune', new BufferAttribute(new Float32Array(dun), 4));
      g.setIndex(idx);
      g.computeBoundingSphere();
      const m = new Mesh(g, this.mat);
      m.matrixAutoUpdate = false;
      m.renderOrder = 11;
      m.name = 'vw.dune';
      this.group.add(m);
      this.trash.push(g);
    }
  }
  dispose(): void {
    for (const t of this.trash) t.dispose();
    this.group.clear();
  }
}
