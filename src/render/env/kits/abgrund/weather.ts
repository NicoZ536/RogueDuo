/**
 * Air of the abyss, one instanced draw call: dust and splinters that rise, drops that fall upwards with a late
 * double, streaks that run where things are pulled. Everything moves in the vertex shader; the CPU only blends the
 * amounts and turns the pull.
 */
import { AddEquation, BufferAttribute, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector2, Vector4 } from 'three';
import type { IUniform } from 'three';
import { inkShared } from '../../../ink/shared';
import { Rand } from '../../ground/strokes';

const VERT = /* glsl */ `
attribute vec4 aSeed;    // place in the box, w random
attribute vec2 aKind;    // x kind: 0 dust, 1 splinter, 2 drop, 3 streak; y rank within its kind 0..1
uniform float uRise;     // way upwards
uniform vec2 uRun;       // way along the pull
uniform vec2 uPull;      // direction of the pull
uniform vec2 uFocus;
uniform vec4 uAmount;    // share of every kind that is in the air
varying vec2 vUv;
varying vec4 vTone;      // kind, fade, random, facet
const vec3 BOX = vec3( 34.0, 7.5, 25.0 );
void main() {
  float k = aKind.x;
  float share = k < 0.5 ? uAmount.x : k < 1.5 ? uAmount.y : k < 2.5 ? uAmount.z : uAmount.w;
  vUv = position.xy;
  vTone = vec4( k, 0.0, aSeed.w, 0.0 );
  if ( share <= aKind.y ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
  float r = aSeed.w;
  vec3 p = aSeed.xyz * BOX;
  float speed = k < 0.5 ? 0.35 + 0.4 * r : k < 1.5 ? 0.22 + 0.3 * r : k < 2.5 ? 2.6 + 1.2 * r : 0.0;
  // the late double of every drop comes a moment behind it
  float late = k > 1.5 && k < 2.5 ? step( 0.5, fract( aSeed.x * 511.0 ) ) : 0.0;
  float life = fract( aSeed.y + uRise * speed / BOX.y );
  p.y = 0.05 + life * BOX.y;
  p.xz += uRun * ( k < 2.5 ? 0.45 + 0.4 * r : 1.0 + 0.5 * r );
  if ( k < 1.5 ) p.xz += vec2( sin( uRise * 0.5 + r * 40.0 ), cos( uRise * 0.4 + r * 23.0 ) ) * 0.4;
  if ( k > 2.5 ) p.y = 0.1 + aSeed.y * 2.6;
  vec2 c = uFocus - BOX.xz * 0.5;
  p.xz = mod( p.xz - c, BOX.xz ) + c;
  vec2 e = min( p.xz - c, BOX.xz - ( p.xz - c ) );
  float fade = smoothstep( 0.0, 2.5, min( e.x, e.y ) ) * smoothstep( 0.0, 0.12, share - aKind.y );
  if ( k < 2.5 ) fade *= smoothstep( 0.0, 0.12, life ) * ( 1.0 - smoothstep( 0.7, 1.0, life ) );
  vTone.y = fade * ( late > 0.5 ? 0.35 : 1.0 );
  vec4 mv = viewMatrix * vec4( p, 1.0 );
  vec2 q = position.xy;
  if ( k > 2.5 ) {
    vec2 along = normalize( ( viewMatrix * vec4( uPull.x, 0.0, uPull.y, 0.0 ) ).xy + 1e-4 );
    mv.xy += along * q.x * ( 0.45 + 0.7 * r ) + vec2( - along.y, along.x ) * q.y * ( 0.013 + 0.014 * r );
  } else if ( k > 1.5 ) {
    mv.xy += vec2( q.x * 0.014, q.y * ( 0.16 + 0.1 * r ) );
  } else {
    float a = r * 30.0 + uRise * ( k < 0.5 ? 0.2 : 0.7 * ( r - 0.5 ) );
    // splinters turn: their width swings and the lit side changes
    float turn = k < 0.5 ? 1.0 : cos( uRise * ( 0.5 + r ) + r * 17.0 );
    vTone.w = turn;
    q *= k < 0.5 ? vec2( 0.022 + 0.022 * r ) : vec2( ( 0.05 + 0.05 * r ) * max( 0.25, abs( turn ) ), 0.13 + 0.12 * r );
    mv.xy += vec2( q.x * cos( a ) - q.y * sin( a ), q.x * sin( a ) + q.y * cos( a ) );
  }
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform vec3 uInk;
varying vec2 vUv;
varying vec4 vTone;
void main() {
  float a = 0.0;
  vec3 c = vec3( 0.95, 0.72, 0.36 );
  float k = vTone.x;
  if ( k < 0.5 ) {
    float d = length( vUv );
    if ( d > 1.0 ) discard;
    c = mix( c, vec3( 0.75, 0.42, 0.9 ), step( 0.6, vTone.z ) );
    a = 0.75 * ( 1.0 - smoothstep( 0.6, 1.0, d ) );
  } else if ( k < 1.5 ) {
    // a splinter: long kite, two flat faces, ink around it
    float d = abs( vUv.x ) + abs( vUv.y );
    if ( d > 1.0 ) discard;
    c = mix( vec3( 0.075, 0.055, 0.14 ), vec3( 0.36, 0.29, 0.52 ), step( 0.0, vUv.x * sign( vTone.w ) ) );
    c = mix( c, uInk, smoothstep( 0.72, 0.8, d ) );
    a = 0.95;
  } else if ( k < 2.5 ) {
    a = ( 1.0 - abs( vUv.x ) ) * smoothstep( 1.0, 0.0, abs( vUv.y - 0.2 ) ) * 0.85;
    c = vec3( 0.72, 0.62, 1.0 );
  } else {
    a = ( 1.0 - abs( vUv.y ) ) * ( 1.0 - vUv.x * vUv.x ) * 0.42;
    c = vec3( 0.86, 0.62, 0.98 );
  }
  a *= vTone.y;
  gl_FragColor = vec4( c * a, a );
}`;

/** Shares of [dust, splinters, drops, streaks] a weather brings. */
export const WEATHER: Record<string, readonly [number, number, number, number]> = {
  void_drift: [1, 1, 0, 0],
  gravity_storm: [0.7, 1, 0, 1],
  echo_rain: [0.3, 0.25, 1, 0],
  stillness: [0, 0, 0, 0],
  none: [0.25, 0, 0, 0],
};
const COUNT = [90, 42, 170, 90] as const;

export class VoidWeather {
  readonly mesh: Mesh;
  private readonly focus = new Vector2();
  private readonly amount = new Vector4();
  private readonly want = new Vector4();
  private readonly run = new Vector2();
  private readonly pull = new Vector2(1, 0);
  private readonly rise: IUniform<number> = { value: 0 };
  private readonly geo = new InstancedBufferGeometry();
  private readonly mat: ShaderMaterial;
  /** How hard things are pulled, 0..1, and where to. */
  private force = 0;
  private forceTo = 0;
  private still = false;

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
      uniforms: { uInk: inkShared.uInk as IUniform, uRise: this.rise, uRun: { value: this.run }, uPull: { value: this.pull }, uFocus: { value: this.focus }, uAmount: { value: this.amount } },
    });
    this.mat.toneMapped = false;
    this.mesh = new Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.name = 'ab.weather';
    this.set(id);
    this.amount.copy(this.want);
  }
  set(id: string): void {
    const a = WEATHER[id] ?? (WEATHER.none as readonly [number, number, number, number]);
    this.want.set(a[0], a[1], a[2], a[3]);
    this.still = id === 'stillness';
    if (id === 'gravity_storm') this.forceTo = Math.max(this.forceTo, 0.45);
  }
  /** Target share of a kind (tests). */
  target(kind: number): number {
    return this.want.getComponent(kind);
  }
  /** Things are pulled along `dir` with `force` 0..1 from now on. */
  pullTo(dir: number, force: number): void {
    this.pull.set(Math.cos(dir), Math.sin(dir));
    this.forceTo = force;
  }
  update(dt: number, x: number, y: number): void {
    this.focus.set(x, y);
    const s = Math.min(1, dt * 0.9);
    const { amount: a, want: w } = this;
    this.force += (this.forceTo - this.force) * Math.min(1, dt * 2.2);
    a.x += (w.x - a.x) * s;
    a.y += (w.y - a.y) * s;
    a.z += (w.z - a.z) * s;
    a.w += (Math.max(w.w, this.force) - a.w) * s * 3;
    if (!this.still) this.rise.value = (this.rise.value + dt * (1 - 0.7 * this.force)) % 5000;
    const v = 7.5 * this.force * dt;
    this.run.x = (this.run.x + this.pull.x * v) % 3400;
    this.run.y = (this.run.y + this.pull.y * v) % 2500;
  }
  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
