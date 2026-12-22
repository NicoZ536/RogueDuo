/**
 * Molten rock, glowing cracks and beds of embers: one mesh over the painted ground, one draw call. A field texture
 * (one texel per tile, moved on the CPU while something changes) is read with a cubic filter, so floods creep in soft
 * curves. The drawing is a plate: a lip of black crust, a hot contour, three flat tones, floes with engraved lines —
 * and the black sun, mirrored as a dark disc with a burning rim.
 */
import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, LinearFilter, Mesh, RGBAFormat, ShaderMaterial, UniformsLib, UniformsUtils, UnsignedByteType, Vector4 } from 'three';
import type { IUniform } from 'three';
import { inkShared } from '../../../ink/shared';

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4( position, 1.0 );
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D tInkNoise;
uniform sampler2D tField;
uniform vec4 uRoom;      // 1/w, 1/h, w, h
uniform vec3 uInk;
uniform vec3 uEclipseDirW;
uniform float uTime;
varying vec3 vWorld;
vec4 cubic( float v ) {
  vec4 n = vec4( 1.0, 2.0, 3.0, 4.0 ) - v;
  vec4 s = n * n * n;
  float x = s.x;
  float y = s.y - 4.0 * s.x;
  float z = s.z - 4.0 * s.y + 6.0 * s.x;
  return vec4( x, y, z, 6.0 - x - y - z ) / 6.0;
}
vec3 fieldAt( vec2 uv ) {
  vec2 st = uv * uRoom.zw - 0.5;
  vec2 fr = fract( st );
  st -= fr;
  vec4 xc = cubic( fr.x );
  vec4 yc = cubic( fr.y );
  vec4 c = st.xxyy + vec4( - 0.5, 1.5, - 0.5, 1.5 );
  vec4 s = vec4( xc.xz + xc.yw, yc.xz + yc.yw );
  vec4 o = ( c + vec4( xc.yw, yc.yw ) / s ) * uRoom.xxyy;
  float sx = s.x / ( s.x + s.y );
  float sy = s.z / ( s.z + s.w );
  return mix( mix( texture2D( tField, o.yw ).rgb, texture2D( tField, o.xw ).rgb, sx ), mix( texture2D( tField, o.yz ).rgb, texture2D( tField, o.xz ).rgb, sx ), sy );
}
float edgeLine( float v, float at, float px ) { float w = fwidth( v ) * px + 0.002; return 1.0 - smoothstep( w * 0.45, w * 1.35, abs( v - at ) ); }
const vec3 CRUST = vec3( 0.022, 0.013, 0.016 );
// amber and brown, never the pure red of a warning area
const vec3 DEEP = vec3( 0.2, 0.046, 0.014 );
const vec3 BODY = vec3( 0.42, 0.115, 0.022 );
const vec3 HOT = vec3( 0.95, 0.36, 0.06 );
void main() {
  vec2 p = vWorld.xz;
  vec3 f = fieldAt( p * uRoom.xy );
  if ( f.r + f.g + f.b < 0.02 ) discard;
  float nz = texture2D( tInkNoise, p * 0.13 ).b;
  float fine = texture2D( tInkNoise, p * 0.31 ).r;
  float w = f.r + ( nz - 0.5 ) * 0.2 + ( fine - 0.5 ) * 0.09;
  vec3 col = vec3( 0.0 );
  float a = 0.0;

  // ── embers in the ash, cracks in the rock ──
  float net = abs( texture2D( tInkNoise, p * 0.17 + 0.13 ).b - texture2D( tInkNoise, p.yx * 0.151 + 0.57 ).b );
  float net2 = abs( texture2D( tInkNoise, p * 0.29 + 0.41 ).b - texture2D( tInkNoise, p.yx * 0.27 + 0.21 ).b );
  float thin = min( net, net2 * 1.25 );
  float beat = 0.72 + 0.28 * sin( uTime * 1.7 + nz * 9.0 );
  float g = f.g * smoothstep( 0.1, 0.5, f.g + ( fine - 0.5 ) * 0.4 );
  float b = f.b * smoothstep( 0.12, 0.42, f.b + ( nz - 0.5 ) * 0.5 );
  if ( g > 0.01 ) {
    float seam = 1.0 - smoothstep( 0.006 + 0.008 * g, 0.012 + 0.014 * g, thin );
    float ink = 1.0 - smoothstep( 0.03 + 0.012 * g, 0.05 + 0.02 * g, thin );
    col = mix( CRUST, mix( BODY, HOT, g * seam * beat * 0.5 ), seam * ( 0.45 + 0.55 * beat ) );
    a = max( ink, seam ) * min( 1.0, g * 1.6 );
  }
  if ( b > 0.01 ) {
    // a burnt patch with a ragged rim, coals breathing in it
    float bed = smoothstep( 0.3, 0.36, b + ( fine - 0.5 ) * 0.5 );
    float coal = texture2D( tInkNoise, p * 0.62 ).r + ( texture2D( tInkNoise, p * 0.21 + uTime * 0.012 ).b - 0.5 ) * 0.5;
    float hot = smoothstep( 0.56, 0.585, coal ) * smoothstep( 0.36, 0.55, b + ( fine - 0.5 ) * 0.4 );
    vec3 c = mix( CRUST * 1.5, DEEP, smoothstep( 0.49, 0.51, coal ) * 0.8 );
    c = mix( c, mix( BODY * 0.8, HOT, smoothstep( 0.68, 0.7, coal ) ) * ( 0.6 + 0.4 * beat ), hot );
    col = mix( col, c, bed );
    a = max( a, bed * 0.88 );
  }

  // ── the melt ──
  if ( w > 0.4 ) {
    vec2 wob = ( texture2D( tInkNoise, p * 0.05 + vec2( uTime * 0.004, - uTime * 0.003 ) ).rb - 0.5 ) * 0.22;
    float flow = texture2D( tInkNoise, p * vec2( 0.06, 0.1 ) + wob + vec2( uTime * 0.007, uTime * 0.003 ) ).r;
    float vein = texture2D( tInkNoise, p * 0.17 - wob * 1.6 - vec2( uTime * 0.009, 0.0 ) ).b;
    float inner = smoothstep( 0.55, 0.85, w );
    float heat = flow * 0.62 + vein * 0.38 + ( 1.0 - inner ) * 0.1;
    // three flat tones with a drawn border
    vec3 melt = mix( BODY * 0.78, BODY, smoothstep( 0.4, 0.43, heat ) );
    melt = mix( melt, mix( BODY, HOT, 0.2 ), smoothstep( 0.7, 0.72, heat ) );
    melt = mix( melt, DEEP, 0.6 * edgeLine( heat, 0.415, 0.7 ) );
    // floes: black plates that ride the stream, broken by glowing seams
    vec2 q = p * 0.085 + wob * 0.8 + vec2( uTime * 0.0045, uTime * 0.002 );
    float fl = texture2D( tInkNoise, q ).r + ( texture2D( tInkNoise, q * 2.3 ).b - 0.5 ) * 0.22;
    float seams = smoothstep( 0.02, 0.035, abs( texture2D( tInkNoise, q * 1.9 + 0.3 ).b - texture2D( tInkNoise, q.yx * 1.7 ).b ) );
    float plate = smoothstep( 0.36, 0.38, fl ) * seams * smoothstep( 0.56, 0.6, w );
    float line = abs( fract( ( p.y + ( vein - 0.5 ) * 0.7 ) * 5.0 ) - 0.5 ) * 2.0;
    float burin = ( 1.0 - smoothstep( 0.12, 0.12 + fwidth( p.y * 5.0 ) * 2.2, line ) ) * smoothstep( 0.45, 0.6, fine );
    vec3 rock = vec3( 0.04, 0.03, 0.034 ) * ( 1.0 + 0.7 * smoothstep( 0.52, 0.7, fl ) ) + vec3( 0.05, 0.036, 0.036 ) * burin;
    melt = mix( melt, rock, plate );
    melt = mix( melt, HOT, edgeLine( fl, 0.355, 0.8 ) * smoothstep( 0.56, 0.62, w ) * 0.6 );
    // the black sun stands in it
    vec3 V = normalize( cameraPosition - vWorld );
    vec2 rip = ( texture2D( tInkNoise, p * 0.11 + uTime * 0.01 ).rb - 0.5 ) * 0.035;
    float ad = acos( clamp( dot( normalize( vec3( - V.x + rip.x, V.y, - V.z + rip.y ) ), uEclipseDirW ), - 1.0, 1.0 ) );
    melt = mix( melt, CRUST * 0.6, ( 1.0 - smoothstep( 0.058, 0.061, ad ) ) );
    melt = mix( melt, HOT * 1.3, ( 1.0 - smoothstep( 0.005, 0.009, abs( ad - 0.064 ) ) ) );
    // shore: ink, a lip of crust, the hot contour
    float lip = smoothstep( 0.43, 0.445, w ) * ( 1.0 - smoothstep( 0.505, 0.52, w ) );
    float body = smoothstep( 0.505, 0.52, w );
    vec3 m = mix( CRUST * 1.6 + vec3( 0.03, 0.02, 0.02 ) * burin, melt, body );
    m = mix( m, HOT * 1.15, ( smoothstep( 0.51, 0.52, w ) - smoothstep( 0.545, 0.56, w ) ) * 0.95 );
    float cover = max( lip, body );
    col = mix( col, m, cover );
    a = max( a, cover );
    col = mix( col, uInk * 0.6, edgeLine( w, 0.437, 1.6 ) * 0.9 );
    a = max( a, edgeLine( w, 0.437, 1.6 ) * 0.85 );
  }
  if ( a < 0.01 ) discard;
  gl_FragColor = vec4( col, a );
  #include <fog_fragment>
}`;

/** Channels of the field. */
export const LAVA = 0;
export const CRACK = 1;
export const NEST = 2;
/** Seconds a tile needs to flood, tear open or cool down. */
const SPEED = [1 / 0.6, 1 / 0.35, 1 / 1.2] as const;

export class LavaLayer {
  readonly mesh: Mesh;
  private readonly now: Float32Array;
  private readonly target: Float32Array;
  private readonly bytes: Uint8Array;
  private readonly field: DataTexture;
  private readonly covered: Uint8Array;
  private readonly pos: BufferAttribute;
  private readonly geo = new BufferGeometry();
  private readonly mat: ShaderMaterial;
  private quads = 0;
  private moving = false;

  constructor(private readonly w: number, private readonly h: number) {
    const n = w * h;
    this.now = new Float32Array(n * 3);
    this.target = new Float32Array(n * 3);
    this.bytes = new Uint8Array(n * 4);
    this.covered = new Uint8Array(n);
    this.field = new DataTexture(this.bytes, w, h, RGBAFormat, UnsignedByteType);
    this.field.minFilter = LinearFilter;
    this.field.magFilter = LinearFilter;
    this.field.wrapS = ClampToEdgeWrapping;
    this.field.wrapT = ClampToEdgeWrapping;
    this.field.name = 'al.lava.field';
    this.pos = new BufferAttribute(new Float32Array(n * 18), 3);
    this.geo.setAttribute('position', this.pos);
    this.geo.setDrawRange(0, 0);
    const u = UniformsUtils.merge([UniformsLib.fog]) as Record<string, IUniform>;
    for (const k of ['uInk', 'uEclipseDirW', 'uTime', 'tInkNoise'] as const) u[k] = inkShared[k] as IUniform;
    u.tField = { value: this.field };
    u.uRoom = { value: new Vector4(1 / w, 1 / h, w, h) };
    this.mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, fog: true, transparent: true, depthWrite: false });
    this.mat.toneMapped = false;
    this.mesh = new Mesh(this.geo, this.mat);
    this.mesh.position.y = 0.02;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    this.mesh.name = 'al.lava';
  }

  /** Number of tiles the mesh covers (tests, budgets). */
  get size(): number {
    return this.quads;
  }
  level(i: number, ch: number): number {
    return this.target[i * 3 + ch] as number;
  }

  /** Target of a tile; `at once` for the first frame of a room. Grows the mesh when the tile is new. */
  set(i: number, ch: number, v: number, atOnce = false): void {
    if (i < 0 || i >= this.w * this.h) return;
    const k = i * 3 + ch;
    if (this.target[k] === v) return;
    this.target[k] = v;
    if (v > 0) this.cover(i);
    if (atOnce) this.now[k] = v;
    this.moving = true;
  }
  /** The same for every tile within a circle, fading at its rim. */
  disc(x: number, y: number, r: number, ch: number, v: number, atOnce = false): void {
    for (let ty = Math.floor(y - r); ty <= y + r; ty++) for (let tx = Math.floor(x - r); tx <= x + r; tx++) {
      if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) continue;
      const d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y);
      if (d < r) this.set(ty * this.w + tx, ch, v * Math.min(1, (r - d) * 1.4 + 0.25), atOnce);
    }
  }

  private cover(i: number): void {
    const { w, h, covered } = this;
    const x = i % w;
    const y = (i - x) / w;
    for (let ty = Math.max(0, y - 1); ty <= Math.min(h - 1, y + 1); ty++) for (let tx = Math.max(0, x - 1); tx <= Math.min(w - 1, x + 1); tx++) {
      const j = ty * w + tx;
      if (covered[j]) continue;
      covered[j] = 1;
      let o = this.quads++ * 18;
      const a = this.pos.array as Float32Array;
      const put = (px: number, pz: number): void => {
        a[o] = px;
        a[o + 2] = pz;
        o += 3;
      };
      put(tx, ty);
      put(tx, ty + 1);
      put(tx + 1, ty + 1);
      put(tx, ty);
      put(tx + 1, ty + 1);
      put(tx + 1, ty);
    }
    this.geo.setDrawRange(0, this.quads * 6);
    this.pos.needsUpdate = true;
    this.mesh.visible = true;
  }

  update(dt: number): void {
    if (!this.moving) return;
    const { now, target, bytes } = this;
    const step = Math.min(0.1, dt);
    let busy = false;
    for (let i = 0, k = 0; i < now.length; i += 3, k += 4) for (let c = 0; c < 3; c++) {
      const to = target[i + c] as number;
      let v = now[i + c] as number;
      if (v !== to) {
        const s = step * (SPEED[c] as number);
        v = Math.abs(to - v) <= s ? to : v + Math.sign(to - v) * s;
        now[i + c] = v;
        busy = true;
      }
      bytes[k + c] = v * 255;
    }
    this.field.needsUpdate = true;
    this.moving = busy;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
    this.field.dispose();
  }
}
