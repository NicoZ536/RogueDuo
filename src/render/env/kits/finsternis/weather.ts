/**
 * Air of the realm: ash that rises instead of falling. One instanced draw call, moved entirely in the vertex shader.
 * `ash_of_souls` is dense and pale; under the black sun only a few flakes drift; `silence` has none.
 */
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, ShaderMaterial } from 'three';
import { inkShared } from '../../../ink/shared';
import { hash } from '../versunkenes_reich/stone';
import type { WaterLight } from './liquid';

const VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform vec3 uFocus;
varying vec2 vUv;
varying vec2 vTone; // fade, seed
void main() {
  vec3 box = vec3( 26.0, 8.0, 20.0 );
  vec2 g = aSeed.xy * box.xz;
  g = mod( g - uFocus.xz + box.xz * 0.5, box.xz ) + uFocus.xz - box.xz * 0.5;
  float f = fract( aSeed.z + uTime * ( 0.04 + 0.022 * aSeed.w ) );
  vec3 p = vec3( g.x, 0.1 + f * box.y, g.y );
  p.x += sin( uTime * 0.7 + aSeed.w * 40.0 ) * 0.35 + f * 0.8;
  p.z += cos( uTime * 0.55 + aSeed.z * 30.0 ) * 0.3;
  float a = uTime * ( 0.6 + aSeed.w ) + aSeed.w * 60.0;
  vec3 right = vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] );
  vec3 up = vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] );
  vec2 q = vec2( position.x * cos( a ) - position.y * sin( a ), position.x * sin( a ) + position.y * cos( a ) );
  // tumbling paper-thin flakes: they turn their edge to us from time to time
  q *= vec2( 0.35 + 0.65 * abs( sin( a * 1.7 ) ), 1.0 ) * ( 0.028 + 0.05 * aSeed.w * aSeed.w );
  p += right * q.x + up * q.y;
  vUv = position.xy;
  vTone = vec2( smoothstep( 0.0, 0.12, f ) * ( 1.0 - smoothstep( 0.7, 1.0, f ) ), aSeed.w );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`;
const FRAG = /* glsl */ `
uniform vec3 uAmb;
uniform vec3 uKey;
varying vec2 vUv;
varying vec2 vTone;
void main() {
  float r = max( abs( vUv.x ) + 0.35 * abs( vUv.y ), abs( vUv.y ) );
  if ( r > 0.9 ) discard;
  vec3 col = uAmb * 0.95 + uKey * 0.22;
  if ( vTone.y > 0.9 ) col = vec3( 1.1, 0.72, 0.3 );
  gl_FragColor = vec4( col, vTone.x * ( vTone.y > 0.9 ? 0.85 : 0.5 ) );
}`;

/** Flakes in the box around the camera, by `RoomLayout.weather`. */
export const ASH: Record<string, number> = { ash_of_souls: 260, black_sun: 60, silence: 0 };
const MOST = 260;

export class Ash {
  readonly mesh: Mesh;
  private readonly geo = new InstancedBufferGeometry();
  private readonly mat: ShaderMaterial;
  private readonly focus = { value: { x: 0, y: 0, z: 0 } };
  private n = 0;
  private to = 0;

  constructor(kind: string, private readonly share: number, light: WaterLight) {
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    const seed = new Float32Array(MOST * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = hash(i * 1.7 + 5);
    this.geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
    this.mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: inkShared.uTime, uFocus: this.focus, uAmb: light.uAmb, uKey: light.uKey }, transparent: true, depthWrite: false, side: DoubleSide, blending: NormalBlending });
    this.mat.toneMapped = false;
    this.mesh = new Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 13;
    this.mesh.name = 'fi.ash';
    this.set(kind);
    this.n = this.to;
    this.apply();
  }
  set(kind: string): void {
    this.to = Math.round((ASH[kind] ?? 0) * Math.min(1, this.share));
  }
  private apply(): void {
    this.geo.instanceCount = Math.round(this.n);
    this.mesh.visible = this.n >= 1;
  }
  update(dt: number, fx: number, fy: number): void {
    this.focus.value.x = fx;
    this.focus.value.z = fy;
    if (this.n === this.to) return;
    const d = this.to - this.n;
    this.n = Math.abs(d) < 1 ? this.to : this.n + Math.sign(d) * Math.min(Math.abs(d), dt * 60);
    this.apply();
  }
  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
