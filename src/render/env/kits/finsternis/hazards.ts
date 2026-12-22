/**
 * Hazards of the region, one mesh and one draw call: pools of corruption that breathe, grow and shrink, the cold draught
 * of the soul drain, the line of the waiting. The pulse of the black sun belongs to the whole room (environment.ts), the
 * fracture of the seal is announced and drawn by the shared telegraphs.
 */
import { BufferAttribute, BufferGeometry, Mesh, Vector4 } from 'three';
import type { RoomLayout } from '../../../../sim/api';
import { WATER_COMMON, liquidMaterial } from './liquid';
import type { WaterLight } from './liquid';

const MAX = 16;
const POOL = 0;
const DRAIN = 1;
const QUEUE = 2;
/** Largest radius of a pool (HazardDef maxRadius) with its hem. */
const POOL_MAX = 5.6;

const HEAD = /* glsl */ `
attribute vec4 aLocal;
attribute float aSlot;
varying vec4 vLocal;
varying vec4 vState;
uniform vec4 uSlots[ ${MAX} ];
`;
const FRAG = /* glsl */ `
${WATER_COMMON}
varying vec4 vLocal; // u, v metres, half length, seed
varying vec4 vState; // radius (or half length), active, warn, kind
void main() {
  vec2 q = vLocal.xy;
  float n = texture2D( tInkNoise, vWorld.xz * 0.12 + vLocal.w ).b - 0.5;
  float n2 = texture2D( tInkNoise, vWorld.xz * 0.31 - uTime * 0.006 ).r - 0.5;
  vec3 col = vec3( 0.0 );
  float a = 0.0;
  if ( vState.w < 0.5 ) {
    float R = vState.x;
    if ( R < 0.05 ) discard;
    float r = length( q );
    float ang = atan( q.y, q.x );
    // blistered rim that breathes
    float hem = R + n * 0.75 + 0.05 * sin( ang * 9.0 + uTime * 1.1 ) + 0.06 * sin( uTime * 1.7 + ang * 3.0 );
    float d = hem - r;
    float body = smoothstep( 0.0, 0.05, d );
    if ( d < - 0.7 ) discard;
    vec3 deep = vec3( 0.026, 0.012, 0.05 );
    vec3 mid = vec3( 0.075, 0.03, 0.15 );
    float lvl = d + n2 * 0.5;
    col = mix( mid, deep, smoothstep( 0.5, 0.56, lvl ) );
    // veins: drawn light that creeps inwards
    float v = texture2D( tInkNoise, q * 0.16 + n * 0.3 + vec2( uTime * 0.008, - uTime * 0.005 ) ).b;
    float vein = 1.0 - smoothstep( 0.008, 0.026, abs( v - 0.5 ) );
    col += uGlowA * vein * ( 0.45 + 0.5 * ( 1.0 - smoothstep( 0.2, R, d ) ) );
    // blisters that swell and burst
    vec2 g = q * 1.15 + 5.0;
    vec2 c = floor( g );
    float h = hash21( c + vLocal.w );
    float ph = fract( uTime * ( 0.16 + h * 0.2 ) + h * 7.0 );
    vec2 o = vec2( hash21( c + 1.7 ), hash21( c + 4.1 ) ) * 0.5 + 0.25;
    float b = length( g - c - o );
    float br = 0.24 * smoothstep( 0.0, 0.7, ph ) * step( ph, 0.86 );
    float bub = ( 1.0 - smoothstep( br - 0.03, br, b ) ) * step( 0.45, h ) * step( 0.02, br );
    float bubRim = ( 1.0 - smoothstep( 0.012, 0.03, abs( b - br ) ) ) * step( 0.45, h ) * step( 0.02, br );
    col = mix( col, mid * 1.5, bub );
    col += uGlowA * bubRim * 0.8 + uAmb * 0.7 * bub * ( 1.0 - smoothstep( 0.02, 0.045, length( g - c - o + vec2( 0.07, 0.07 ) * br * 3.0 ) ) );
    // rim: violet line, ink outside of it, a stain that eats into the stone
    float line = 1.0 - smoothstep( 0.03, 0.08, abs( d - 0.1 ) );
    col = mix( col, uGlowA * 1.15 + 0.03, line );
    float inkl = ( 1.0 - smoothstep( 0.0, 0.055, - d ) ) * ( 1.0 - body );
    float stain = ( 1.0 - smoothstep( 0.0, 0.6, - d + n2 * 0.5 ) ) * ( 1.0 - body );
    col = mix( vec3( 0.05, 0.022, 0.09 ), col, body );
    a = max( body * 0.97, max( inkl * 0.95, stain * 0.5 ) );
  } else if ( vState.w < 1.5 ) {
    // the draught: strokes of soul light that spiral inwards, cold and thin
    float R = vState.x;
    float r = length( q ) / R;
    if ( r > 1.04 ) discard;
    float act = vState.y;
    float ang = atan( q.y, q.x ) / 6.2832;
    float tw = ang + 0.16 * log( r + 0.08 );
    float w = tw * 22.0;
    float s = abs( fract( w ) - 0.5 ) * 2.0;
    float id = mod( floor( w ), 22.0 );
    float h = hash21( vec2( id, 2.0 ) );
    float run = fract( - log( r + 0.05 ) * 0.42 - uTime * ( 0.14 + 0.22 * act ) + h );
    float st = cover( s, 0.34 * smoothstep( 0.0, 0.35, run ) * ( 1.0 - smoothstep( 0.55, 0.95, run ) ), fwidth( w ) * 1.6 + 1e-4 ) * smoothstep( 1.0, 0.8, r ) * smoothstep( 0.05, 0.2, r );
    float rim = 1.0 - smoothstep( 0.006, 0.016, abs( r - 0.965 + n * 0.02 ) );
    float dash = step( 0.4, fract( ang * 28.0 + uTime * 0.03 ) );
    float core = 1.0 - smoothstep( 0.06, 0.1, r + n * 0.03 );
    vec3 soul = vec3( 0.3, 0.86, 0.82 );
    float dim = 1.0 - smoothstep( 0.2, 1.0, r );
    col = mix( vec3( 0.04, 0.05, 0.1 ), soul * ( 0.75 + 0.5 * act ), max( st, max( rim * dash, core ) ) );
    a = max( 0.24 + 0.3 * dim, max( st * 0.85, max( rim * dash * 0.9, core ) ) ) * ( 0.75 + 0.25 * act );
  } else {
    // where they wait: a worn line in the stone with a mark for every one of them
    vec2 hs = vec2( vState.x, 0.62 );
    vec2 e = hs - abs( q );
    if ( min( e.x, e.y ) < 0.0 ) discard;
    float d = min( e.x, e.y );
    float rope = ( 1.0 - smoothstep( 0.02, 0.045, abs( e.y - 0.12 ) ) ) * step( 0.32, fract( q.x * 1.4 ) );
    float u = q.x / 1.1;
    vec2 c = vec2( ( fract( u ) - 0.5 ) * 1.1, q.y );
    float foot = 1.0 - smoothstep( 0.25, 0.28, length( c * vec2( 1.0, 1.25 ) ) + n * 0.06 );
    float warn = vState.z * ( 0.6 + 0.4 * sin( uTime * 12.0 ) );
    col = mix( uAmb * 0.16, mix( uAmb * 0.9 + uKey * 0.1, vec3( 0.95, 0.14, 0.22 ), warn ), rope );
    a = max( rope * 0.75, foot * 0.4 ) * smoothstep( 0.0, 0.2, e.x );
  }
  gl_FragColor = vec4( col, a );
  #include <fog_fragment>
}`;

interface Spot { id: number; slot: number; kind: number; r: number; to: number; act: number; warn: number }

export class Hazards {
  readonly mesh: Mesh;
  private readonly spots: Spot[] = [];
  private readonly slots: Vector4[] = Array.from({ length: MAX }, () => new Vector4());
  private readonly geo = new BufferGeometry();
  private readonly mat;

  constructor(l: RoomLayout, light: WaterLight) {
    const pos: number[] = [];
    const loc: number[] = [];
    const slot: number[] = [];
    for (const hz of l.hazards) {
      const kind = hz.def === 'hz_corruption_pool' ? POOL : hz.def === 'hz_soul_drain' ? DRAIN : hz.def === 'hz_hollow_queue' ? QUEUE : -1;
      if (kind < 0 || this.spots.length >= MAX) continue;
      const s: Spot = { id: hz.id, slot: this.spots.length, kind, r: kind === POOL ? hz.r : hz.r, to: hz.r, act: 0, warn: 0 };
      this.spots.push(s);
      this.slots[s.slot]?.set(s.r, 0, 0, kind);
      const hu = kind === POOL ? POOL_MAX + 0.7 : hz.r * 1.05;
      const hv = kind === QUEUE ? 0.7 : hu;
      const c = Math.cos(hz.rot ?? 0);
      const d = Math.sin(hz.rot ?? 0);
      for (const [u, v] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]] as const) {
        const x = u * hu;
        const y = v * hv;
        pos.push(hz.x + (kind === QUEUE ? c * x - d * y : x), kind === POOL ? 0.018 : 0.014, hz.y + (kind === QUEUE ? d * x + c * y : y));
        loc.push(x, y, hz.r, (hz.id * 0.37) % 1);
        slot.push(s.slot);
      }
    }
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    this.geo.setAttribute('aLocal', new BufferAttribute(new Float32Array(loc), 4));
    this.geo.setAttribute('aSlot', new BufferAttribute(new Float32Array(slot), 1));
    this.mat = liquidMaterial(FRAG, light, { uSlots: { value: this.slots } }, true);
    this.mat.vertexShader = HEAD + this.mat.vertexShader.replace('void main() {', 'void main() {\n  vLocal = aLocal;\n  vState = uSlots[ int( aSlot + 0.5 ) ];');
    this.mesh = new Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11.5;
    this.mesh.visible = this.spots.length > 0;
    this.mesh.name = 'fi.hazards';
  }

  private find(id: number): Spot | undefined {
    for (const s of this.spots) if (s.id === id) return s;
    return undefined;
  }
  handle(id: number, state: 'warn' | 'on' | 'off'): void {
    const s = this.find(id);
    if (!s) return;
    if (s.kind === POOL && state === 'off') s.to = 0;
    s.act = state === 'on' ? 1 : 0;
    s.warn = state === 'warn' ? 1 : 0;
  }
  /** Radius of a pool in metres (env 'pool_<id>_<decimetres>'). */
  grow(id: number, r: number): void {
    const s = this.find(id);
    if (s && s.kind === POOL) s.to = Math.min(POOL_MAX, r);
  }
  update(dt: number): void {
    const k = 1 - Math.exp(-dt * 5);
    for (const s of this.spots) {
      const v = this.slots[s.slot] as Vector4;
      s.r += (s.to - s.r) * k;
      v.x = s.kind === POOL ? s.r : s.to;
      v.y += (s.act - v.y) * k;
      v.z += (s.warn - v.z) * k;
    }
  }
  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
