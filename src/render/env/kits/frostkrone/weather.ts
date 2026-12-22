/**
 * Air of the Frostkrone, in one instanced draw call: flakes that hang where time left them and only fall around the
 * heroes, a storm that runs flat over the ground, glittering dust. Everything is computed in the vertex shader; the
 * CPU only blends the amounts when the weather turns.
 */
import { AddEquation, BufferAttribute, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector2, Vector4 } from 'three';
import type { IUniform } from 'three';
import { inkShared } from '../../../ink/shared';
import { Rand } from '../../ground/strokes';

const VERT = /* glsl */ `
attribute vec4 aSeed;    // place in the box, w random
attribute vec2 aKind;    // x kind: 0 flake, 1 stroke, 2 glint, 3 sheet; y rank within its kind 0..1
uniform float uTime;
uniform float uRun;      // way of the wind
uniform vec2 uFocus;
uniform vec4 uAmount;    // share of every kind that is in the air
uniform vec4 uHero[ 2 ];
varying vec2 vUv;
varying vec3 vTone;      // kind, fade, random
const vec3 BOX = vec3( 34.0, 8.0, 25.0 );
void main() {
  float k = aKind.x;
  float share = k < 0.5 ? uAmount.x : k < 1.5 ? uAmount.y : k < 2.5 ? uAmount.z : uAmount.w;
  vUv = position.xy;
  vTone = vec3( k, 0.0, aSeed.w );
  if ( share <= aKind.y ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
  float r = aSeed.w;
  bool storm = ( k > 0.5 && k < 1.5 ) || k > 2.5;
  vec3 p = aSeed.xyz * BOX;
  vec2 wind = vec2( 0.97, 0.24 );
  if ( storm ) {
    p.xz += wind * uRun * ( k > 2.5 ? 0.55 : 0.8 + 0.5 * r );
    p.y = k > 2.5 ? 2.5 + aSeed.y * 1.6 : // (a bank is a flat card: it must not dip into the ground)
      0.15 + aSeed.y * 5.0 + 0.35 * sin( uTime * 2.3 + r * 40.0 );
  }
  vec2 c = uFocus - BOX.xz * 0.5;
  p.xz = mod( p.xz - c, BOX.xz ) + c;
  vec2 e = min( p.xz - c, BOX.xz - ( p.xz - c ) );
  float fade = smoothstep( 0.0, 2.5, min( e.x, e.y ) );
  fade *= smoothstep( 0.0, 0.12, share - aKind.y );
  if ( k < 0.5 ) {
    // time stands still up here; where someone lives, the snow remembers how to fall
    vec2 h = vec2( length( p.xz - uHero[ 0 ].xy ) + 20.0 * step( uHero[ 0 ].w, 0.01 ), length( p.xz - uHero[ 1 ].xy ) + 20.0 * step( uHero[ 1 ].w, 0.01 ) );
    float near = 1.0 - smoothstep( 3.6, 6.4, min( h.x, h.y ) );
    float fall = fract( uTime * ( 0.16 + 0.1 * r ) + r * 7.0 );
    p.y = 0.25 + p.y * 0.8 - near * fall * ( 1.6 + r );
    p.x += near * 0.35 * sin( uTime * 0.9 + r * 50.0 );
    fade *= mix( 1.0, smoothstep( 0.0, 0.15, fall ) * ( 1.0 - smoothstep( 0.75, 1.0, fall ) ), near ) * smoothstep( 0.0, 0.2, p.y );
  } else if ( storm ) {
    // the storm opens around the heroes: strokes thin out, the banks stay outside
    vec2 h = vec2( length( p.xz - uHero[ 0 ].xy ) + 60.0 * step( uHero[ 0 ].w, 0.01 ), length( p.xz - uHero[ 1 ].xy ) + 60.0 * step( uHero[ 1 ].w, 0.01 ) );
    float d = min( min( h.x, h.y ), length( p.xz - uFocus ) + 1.5 );
    fade *= k > 2.5 ? smoothstep( 5.5, 10.0, d ) : mix( 0.45, 1.0, smoothstep( 3.0, 7.0, d ) );
  } else if ( k > 1.5 && k < 2.5 ) {
    p.y = 0.3 + 5.0 * fract( aSeed.y - uTime * 0.012 * ( 0.5 + r ) );
    float tw = sin( uTime * ( 1.2 + 2.0 * r ) + r * 90.0 );
    fade *= smoothstep( 0.82, 1.0, tw );
  }
  vTone.y = fade;
  vec4 mv = viewMatrix * vec4( p, 1.0 );
  vec2 q = position.xy;
  if ( storm ) {
    vec2 along = normalize( ( viewMatrix * vec4( wind.x, - 0.06, wind.y, 0.0 ) ).xy );
    vec2 size = k > 2.5 ? vec2( 5.5 + 3.0 * r, 0.75 + 0.6 * r ) : vec2( 0.34 + 0.5 * r, 0.014 + 0.012 * r );
    mv.xy += along * q.x * size.x + vec2( - along.y, along.x ) * q.y * size.y;
  } else {
    float a = r * 30.0 + ( k < 0.5 ? 0.0 : uTime * 0.4 );
    q *= k < 0.5 ? 0.03 + 0.035 * r * r : 0.09 + 0.09 * r;
    mv.xy += vec2( q.x * cos( a ) - q.y * sin( a ), q.x * sin( a ) + q.y * cos( a ) );
  }
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform sampler2D tInkNoise;
uniform vec3 uInk;
uniform float uTime;
varying vec2 vUv;
varying vec3 vTone;
void main() {
  float a = 0.0;
  vec3 c = vec3( 0.86, 0.95, 1.04 );
  float k = vTone.x;
  if ( k < 0.5 ) {
    // six-armed star cut out of paper, a hair of ink around it
    float r = length( vUv );
    float s = 0.62 + 0.38 * cos( atan( vUv.y, vUv.x ) * 6.0 );
    float d = r / mix( 0.5, 1.0, s );
    if ( d > 1.0 ) discard;
    a = 0.92;
    c = mix( c, uInk * 3.0, smoothstep( 0.72, 0.95, d ) * 0.55 );
  } else if ( k < 1.5 ) {
    a = ( 1.0 - abs( vUv.y ) ) * ( 1.0 - vUv.x * vUv.x ) * 0.85;
  } else if ( k < 2.5 ) {
    vec2 q = abs( vUv );
    a = max( 0.0, 1.0 - q.x - q.y * 9.0 ) + max( 0.0, 1.0 - q.y - q.x * 9.0 );
    c *= 1.5;
  } else {
    float n = texture2D( tInkNoise, vec2( vUv.x * 0.32 - uTime * 0.32 + vTone.z, vUv.y * 0.12 + vTone.z * 3.0 ) ).r;
    float body = ( 1.0 - vUv.x * vUv.x ) * ( 1.0 - vUv.y * vUv.y );
    a = smoothstep( 0.42, 0.66, n * ( 0.55 + 0.5 * body ) + 0.18 * body ) * body * 0.4;
    c = vec3( 0.5, 0.61, 0.76 );
  }
  a *= vTone.y;
  gl_FragColor = vec4( c * a, a );
}`;

/** Shares of [hanging flakes, strokes, glints, sheets] a weather brings. */
export const AIR: Record<string, readonly [number, number, number, number]> = {
  snow_still: [1, 0, 0.15, 0],
  snow: [1, 0, 0.15, 0],
  blizzard: [0.25, 1, 0, 1],
  clear_cold: [0, 0, 0.3, 0],
  diamond_dust: [0.05, 0, 1, 0],
  none: [0, 0, 0.12, 0],
};
const COUNT = [260, 220, 130, 16] as const;

export class FrostWeather {
  readonly mesh: Mesh;
  private readonly focus = new Vector2();
  private readonly amount = new Vector4();
  private readonly want = new Vector4();
  private readonly run: IUniform<number> = { value: 0 };
  private readonly geo = new InstancedBufferGeometry();
  private readonly mat: ShaderMaterial;
  /** Seconds left of a gust (snow that is torn from the ground for a moment). */
  private gust = 0;

  constructor(id: string, seed: number, density: number) {
    const rnd = new Rand(seed * 71 + 5);
    const n = COUNT.reduce((s, c) => s + Math.round(c * density), 0);
    const g = this.geo;
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    const s = new Float32Array(n * 4);
    const k = new Float32Array(n * 2);
    let i = 0;
    COUNT.forEach((c, kind) => {
      const m = Math.round(c * density);
      for (let q = 0; q < m; q++, i++) {
        for (let d = 0; d < 4; d++) s[i * 4 + d] = rnd.n();
        k[i * 2] = kind;
        k[i * 2 + 1] = q / m;
      }
    });
    g.setAttribute('aSeed', new InstancedBufferAttribute(s, 4));
    g.setAttribute('aKind', new InstancedBufferAttribute(k, 2));
    g.instanceCount = n;
    this.mat = new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: DoubleSide,
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: { uTime: inkShared.uTime as IUniform, uInk: inkShared.uInk as IUniform, tInkNoise: inkShared.tInkNoise as IUniform, uHero: inkShared.uHero as IUniform, uRun: this.run, uFocus: { value: this.focus }, uAmount: { value: this.amount } },
    });
    this.mat.toneMapped = false;
    this.mesh = new Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.name = 'fk.weather';
    this.set(id);
    this.amount.copy(this.want);
  }
  set(id: string): void {
    const a = AIR[id] ?? (AIR.none as readonly [number, number, number, number]);
    this.want.set(a[0], a[1], a[2], a[3]);
  }
  /** Target share of a kind (tests). */
  target(kind: number): number {
    return this.want.getComponent(kind);
  }
  blow(seconds: number): void {
    this.gust = Math.max(this.gust, seconds);
  }
  update(dt: number, x: number, y: number): void {
    this.focus.set(x, y);
    const s = Math.min(1, dt * 0.9);
    this.gust = Math.max(0, this.gust - dt);
    const g = this.gust > 0 ? 0.7 : 0;
    const { amount: a, want: w } = this;
    a.x += (w.x - a.x) * s;
    a.y += (Math.max(w.y, g) - a.y) * s * (g > 0 ? 2.5 : 1);
    a.z += (w.z - a.z) * s;
    a.w += (Math.max(w.w, g * 0.8) - a.w) * s * (g > 0 ? 2.5 : 1);
    this.run.value = (this.run.value + dt * (9 + 5 * Math.max(a.y, 0))) % 3400;
  }
  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
