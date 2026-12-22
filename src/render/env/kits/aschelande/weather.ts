/**
 * Air of the Aschelande: ash that falls slantwise, sparks that rise, strokes of heat, and a wall of smoke that walks
 * across the room. Everything is computed in the vertex shader from one clock; no per-frame work on the CPU.
 */
import { BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, UniformsLib, UniformsUtils, Vector2 } from 'three';
import type { IUniform } from 'three';
import { inkShared } from '../../../ink/shared';
import { Rand } from '../../ground/strokes';

const AIR_VERT = /* glsl */ `
attribute vec4 aSeed;   // xyz position in the box, w random
attribute float aKind;  // 0 ash, 1 spark, 2 heat
uniform float uTime;
uniform vec2 uFocus;
varying vec2 vUv;
varying float vKind;
varying float vFade;
varying float vRnd;
const vec3 BOX = vec3( 34.0, 9.0, 24.0 );
void main() {
  float r = aSeed.w;
  vec3 vel = aKind < 0.5 ? vec3( - 0.75 - 0.5 * r, - 0.7 - 0.5 * r, 0.3 ) : aKind < 1.5 ? vec3( 0.35, 1.1 + 1.3 * r, - 0.2 ) : vec3( 0.05, 0.5 + 0.3 * r, 0.0 );
  vec3 p = aSeed.xyz * BOX + vel * uTime;
  float sway = sin( uTime * ( 1.1 + r ) + r * 40.0 );
  p.x += sway * ( aKind < 0.5 ? 0.35 : 0.22 );
  p.z += cos( uTime * 0.9 + r * 23.0 ) * 0.2;
  float top = aKind < 0.5 ? BOX.y : aKind < 1.5 ? 4.5 : 2.4;
  vec2 c = uFocus - BOX.xz * 0.5;
  p.xz = mod( p.xz - c, BOX.xz ) + c;
  p.y = mod( p.y, top );
  vFade = smoothstep( 0.0, 0.12, p.y / top ) * ( 1.0 - smoothstep( 0.7, 1.0, p.y / top ) );
  vec2 e = min( p.xz - c, BOX.xz - ( p.xz - c ) );
  vFade *= smoothstep( 0.0, 2.0, min( e.x, e.y ) );
  vUv = position.xy;
  vKind = aKind;
  vRnd = r;
  float spin = aKind < 0.5 ? uTime * ( r - 0.5 ) * 3.0 + r * 30.0 : 0.0;
  vec2 size = aKind < 0.5 ? vec2( 0.05 + 0.05 * r, 0.035 + 0.02 * r ) * ( 0.55 + 0.45 * abs( sin( uTime * 1.7 + r * 50.0 ) ) ) : aKind < 1.5 ? vec2( 0.018, 0.05 + 0.05 * r ) : vec2( 0.16, 0.5 + 0.35 * r );
  vec2 q = position.xy * size;
  q = vec2( q.x * cos( spin ) - q.y * sin( spin ), q.x * sin( spin ) + q.y * cos( spin ) );
  vec4 mv = viewMatrix * vec4( p, 1.0 );
  mv.xy += q;
  gl_Position = projectionMatrix * mv;
}`;
const AIR_FRAG = /* glsl */ `
uniform vec3 uInk;
uniform float uTime;
varying vec2 vUv;
varying float vKind;
varying float vFade;
varying float vRnd;
void main() {
  if ( vKind < 0.5 ) {
    // a torn flake: pale, inked on its lower side
    float d = length( vUv * vec2( 1.0, 1.15 ) ) + 0.18 * sin( atan( vUv.y, vUv.x ) * 3.0 + vRnd * 20.0 );
    if ( d > 1.0 ) discard;
    vec3 c = mix( vec3( 0.42, 0.38, 0.36 ), vec3( 0.2, 0.17, 0.17 ), step( vRnd, 0.35 ) );
    gl_FragColor = vec4( mix( c, uInk, smoothstep( 0.62, 0.9, d ) * 0.75 ), 0.85 * vFade );
  } else if ( vKind < 1.5 ) {
    float d = length( vUv );
    if ( d > 1.0 ) discard;
    float flick = 0.55 + 0.45 * sin( uTime * 9.0 + vRnd * 60.0 );
    gl_FragColor = vec4( mix( vec3( 1.7, 0.42, 0.12 ), vec3( 2.2, 1.1, 0.4 ), 1.0 - d ) * flick, vFade );
  } else {
    // a wavering vertical burin stroke
    float x = vUv.x - 0.45 * sin( vUv.y * 5.0 + uTime * 3.4 + vRnd * 30.0 );
    float l = 1.0 - smoothstep( 0.05, 0.16, abs( x ) );
    gl_FragColor = vec4( vec3( 0.62, 0.42, 0.34 ), l * ( 1.0 - vUv.y * vUv.y ) * 0.2 * vFade );
  }
}`;

const SMOKE_VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying vec3 vWorld;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uRoomSize;
void main() {
  vUv = position.xz;
  float run = mod( uTime, 38.0 ) / 20.0;
  vec3 p = vec3( mix( uRoomSize.x + 9.0, - 9.0, run ) + position.x * 6.5, 0.35 + position.y, uRoomSize.y * 0.5 + position.z * ( uRoomSize.y * 0.5 + 6.0 ) );
  vec4 wp = modelMatrix * vec4( p, 1.0 );
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SMOKE_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D tInkNoise;
uniform vec3 uInk;
uniform float uTime;
uniform vec2 uFocus;
varying vec3 vWorld;
varying vec2 vUv;
void main() {
  vec2 p = vWorld.xz;
  float n = texture2D( tInkNoise, p * 0.045 + vec2( uTime * 0.02, 0.0 ) ).r * 0.65 + texture2D( tInkNoise, p * 0.12 + vec2( uTime * 0.03, uTime * 0.006 ) ).b * 0.35;
  float body = ( 1.0 - smoothstep( 0.55, 1.0, abs( vUv.x ) ) ) * 0.75 + n - 0.62;
  float a = smoothstep( 0.0, 0.05, body );
  float tone = smoothstep( 0.22, 0.25, body );
  float u = ( p.y + ( n - 0.5 ) * 4.0 ) * 2.6;
  float l = 1.0 - smoothstep( 0.1, 0.1 + fwidth( u ) * 2.0, abs( fract( u ) - 0.5 ) * 2.0 );
  float rim = 1.0 - smoothstep( 0.0, 0.02 + fwidth( body ) * 1.5, abs( body - 0.02 ) );
  vec3 c = mix( vec3( 0.16, 0.125, 0.12 ), vec3( 0.075, 0.058, 0.06 ), tone );
  c = mix( c, uInk, max( l * 0.4, rim * 0.8 ) );
  // the wall is seen, the fight in it as well: thin in the middle of the picture, thicker towards its edges
  float open = smoothstep( 3.0, 12.0, length( p - uFocus ) );
  gl_FragColor = vec4( c, a * mix( 0.13, 0.2, tone ) * mix( 0.55, 1.9, open ) );
  #include <fog_fragment>
}`;

export interface WeatherMix {
  ash: number;
  sparks: number;
  heat: number;
  smoke: boolean;
}
/** What a RoomLayout.weather id brings; halls always have a little of the heat of their furnaces. */
export function weatherMix(id: string, hall: boolean): WeatherMix {
  switch (id) {
    case 'ember_rain': return { ash: 120, sparks: 120, heat: 0, smoke: false };
    case 'heat_haze': return { ash: hall ? 20 : 40, sparks: 45, heat: 46, smoke: false };
    case 'smoke_wall': return { ash: 130, sparks: 20, heat: 0, smoke: true };
    case 'ash_fall': return { ash: 210, sparks: 14, heat: 0, smoke: false };
    default: return { ash: 60, sparks: 14, heat: 0, smoke: false };
  }
}

export class AshWeather {
  readonly group = new Group();
  private readonly focus = new Vector2();
  private readonly own: { dispose(): void }[] = [];

  constructor(mix: WeatherMix, w: number, h: number, seed: number, amount: number) {
    this.group.name = 'al.weather';
    const kinds: [number, number][] = [[0, mix.ash], [1, mix.sparks], [2, mix.heat]];
    const n = kinds.reduce((s, [, c]) => s + Math.round(c * amount), 0);
    if (n > 0) {
      const rnd = new Rand(seed * 91 + 7);
      const g = new InstancedBufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      const s = new Float32Array(n * 4);
      const k = new Float32Array(n);
      let i = 0;
      for (const [kind, c] of kinds) for (let q = Math.round(c * amount); q > 0; q--, i++) {
        for (let d = 0; d < 4; d++) s[i * 4 + d] = rnd.n();
        k[i] = kind;
      }
      g.setAttribute('aSeed', new InstancedBufferAttribute(s, 4));
      g.setAttribute('aKind', new InstancedBufferAttribute(k, 1));
      g.instanceCount = n;
      const m = new ShaderMaterial({ vertexShader: AIR_VERT, fragmentShader: AIR_FRAG, uniforms: { uTime: inkShared.uTime as IUniform, uInk: inkShared.uInk as IUniform, uFocus: { value: this.focus } }, transparent: true, depthWrite: false });
      this.add(g, m, 6);
    }
    if (mix.smoke && amount > 0) {
      const g = new BufferGeometry();
      const pos: number[] = [];
      for (const y of [0, 0.7]) pos.push(-1, y, -1, -1, y, 1, 1, y, 1, -1, y, -1, 1, y, 1, 1, y, -1);
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      const u = UniformsUtils.merge([UniformsLib.fog]) as Record<string, IUniform>;
      for (const k of ['uInk', 'uTime', 'tInkNoise'] as const) u[k] = inkShared[k] as IUniform;
      u.uFocus = { value: this.focus };
      u.uRoomSize = { value: new Vector2(w, h) };
      this.add(g, new ShaderMaterial({ vertexShader: SMOKE_VERT, fragmentShader: SMOKE_FRAG, uniforms: u, fog: true, transparent: true, depthWrite: false }), 5);
    }
  }
  private add(g: BufferGeometry, m: ShaderMaterial, order: number): void {
    m.toneMapped = false;
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    this.group.add(mesh);
    this.own.push(g, m);
  }
  update(x: number, y: number): void {
    this.focus.set(x, y);
  }
  dispose(): void {
    for (const o of this.own) o.dispose();
    this.group.clear();
  }
}
