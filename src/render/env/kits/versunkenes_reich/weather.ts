/**
 * Weather of the drowned kingdom: fine slanting rain drawn as short ink-and-light strokes (one instanced draw call,
 * moved entirely in the vertex shader), and what drips from the vaults in the halls.
 */
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, ShaderMaterial } from 'three';
import { inkShared } from '../../../ink/shared';
import { hash } from '../fluesterwald/growth';
import type { WaterLight } from './liquid';

const VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform vec3 uFocus;     // centre of the box that follows the camera
uniform vec4 uRain;      // slant x, slant z, speed, length
varying vec2 vUv;
varying float vTone;
void main() {
  vec3 box = vec3( 26.0, 9.0, 20.0 );
  vec3 p = vec3( aSeed.x * box.x, 0.0, aSeed.y * box.z );
  p.xz = mod( p.xz - uFocus.xz + box.xz * 0.5, box.xz ) + uFocus.xz - box.xz * 0.5;
  float f = fract( aSeed.z + uTime * uRain.z * ( 0.8 + aSeed.w * 0.4 ) );
  p.y = box.y * ( 1.0 - f );
  p.xz += uRain.xy * ( p.y );
  vec3 dir = normalize( vec3( uRain.x, 1.0, uRain.y ) );
  vec3 side = normalize( cross( dir, normalize( cameraPosition - p ) ) );
  p += dir * position.y * uRain.w * ( 0.6 + aSeed.w * 0.8 ) + side * position.x * 0.011;
  vUv = position.xy;
  vTone = aSeed.w;
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`;
const FRAG = /* glsl */ `
uniform vec3 uAmb;
uniform vec3 uKey;
varying vec2 vUv;
varying float vTone;
void main() {
  float a = smoothstep( 0.0, 0.5, vUv.y ) * ( 1.0 - smoothstep( 0.75, 1.0, vUv.y ) );
  gl_FragColor = vec4( uAmb * 0.8 + uKey * 0.1, a * ( 0.2 + 0.34 * vTone ) );
}`;

export interface RainOptions {
  count: number;
  slant: readonly [number, number];
  speed: number;
  length: number;
}
/** Settings by `RoomLayout.weather`; 0 drops = dry. */
export const RAIN: Record<string, RainOptions> = {
  still_rain: { count: 420, slant: [0.05, 0.03], speed: 0.95, length: 0.5 },
  drizzle: { count: 260, slant: [0.12, 0.05], speed: 0.7, length: 0.26 },
};

export class Rain {
  readonly mesh: Mesh;
  private readonly geo = new InstancedBufferGeometry();
  private readonly mat: ShaderMaterial;
  private readonly focus = { value: { x: 0, y: 0, z: 0 } };

  constructor(o: RainOptions, count: number, light: WaterLight) {
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = hash(i * 1.7 + 3);
    this.geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
    this.geo.instanceCount = count;
    this.mat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTime: inkShared.uTime, uFocus: this.focus, uRain: { value: { x: o.slant[0], y: o.slant[1], z: o.speed, w: o.length } }, uAmb: light.uAmb, uKey: light.uKey },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: NormalBlending,
    });
    this.mat.toneMapped = false;
    this.mesh = new Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
    this.mesh.name = 'vr.rain';
  }
  update(fx: number, fy: number): void {
    this.focus.value.x = fx;
    this.focus.value.z = fy;
  }
  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
