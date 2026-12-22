/**
 * Corona light on and around the floor, all of it in one mesh and one draw call: the burning edge of the last isles,
 * the seams of the seals, the plates of the judge, the strip of light through the palace gate, the ring of the last
 * phase. What an arena turns on lives in a slot of a small uniform table and fades by itself.
 */
import { BufferAttribute, BufferGeometry, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, Vector4, ZeroFactor } from 'three';
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import { WATER_COMMON, liquidMaterial } from './liquid';
import type { WaterLight } from './liquid';
import { plateOutlines } from '../../ink/terrain';

const MAX = 16;
export const enum GlowKind { Edge = 0, Plate = 1, Strip = 2, Ring = 3, Seam = 4 }

const HEAD = /* glsl */ `
attribute vec4 aLocal;
attribute float aSlot;
varying vec4 vLocal;
varying vec4 vState;
uniform vec4 uSlots[ ${MAX} ];
`;
const FRAG = /* glsl */ `
${WATER_COMMON}
varying vec4 vLocal; // u, v, size, kind
varying vec4 vState; // strength, hue (0 gold .. 1 crimson), progress, -
uniform vec2 uMood;
void main() {
  float on = vState.x;
  if ( on < 0.004 ) discard;
  float kind = vLocal.w;
  vec2 q = vLocal.xy;
  float a = 0.0;
  float white = 0.0;
  if ( kind < 0.5 ) {
    // u = metres along the edge, v = metres outwards from the edge (negative on the floor)
    float ray = texture2D( tInkNoise, vec2( q.x * 0.083, 0.37 ) ).r;
    float slow = texture2D( tInkNoise, vec2( q.x * 0.021 + uTime * 0.004, 0.6 - uTime * 0.003 ) ).b;
    float w = q.x * 2.7 + slow * 1.4;
    float s = abs( fract( w ) - 0.5 ) * 2.0;
    float h = hash21( vec2( floor( w ), 7.0 ) );
    float len = ( 0.1 + 0.85 * ray * ray * h + 0.5 * h * h * h * smoothstep( 0.4, 0.65, slow ) ) * vLocal.z * ( 1.0 + uMood.x * 0.8 + uMood.y * 0.1 );
    float t = clamp( q.y / len, 0.0, 1.0 );
    float stroke = cover( s, 0.55 * ( 1.0 - t ), fwidth( w ) * 2.0 + 1e-4 ) * step( 0.0, q.y ) * step( q.y, len );
    float rim = 1.0 - smoothstep( 0.02, 0.085, abs( q.y + 0.03 ) );
    float inner = ( 1.0 - smoothstep( 0.0, 0.42, - q.y ) ) * step( q.y, 0.0 );
    a = rim * 0.6 + stroke * ( 0.5 - 0.3 * t ) + inner * 0.1 * ( 0.7 + 0.6 * slow ) + ( 1.0 - smoothstep( 0.0, 0.7, q.y ) ) * step( 0.0, q.y ) * 0.1;
    white = rim * 0.12;
  } else if ( kind < 1.5 ) {
    // plate of the judge: q in metres, vLocal.z radius, vState.z how much is decided
    float r = length( q ) / vLocal.z;
    float ang = atan( q.x, q.y ) / 6.2832 + 0.5;
    float px = fwidth( r );
    float ring = 1.0 - smoothstep( 0.02, 0.02 + px * 1.6, abs( r - 0.94 ) );
    float ring2 = 1.0 - smoothstep( 0.008, 0.008 + px * 1.6, abs( r - 0.62 ) );
    float u = fract( ang * 24.0 ) - 0.5;
    float tooth = cover( abs( u ), 0.3 * ( 1.0 - smoothstep( 0.64, 0.92, r ) ), fwidth( ang * 24.0 ) * 1.5 ) * step( 0.64, r ) * step( r, 0.92 );
    float lit = step( ang, vState.z + 0.001 );
    float disc = 1.0 - smoothstep( 0.38, 0.38 + px * 1.6, r );
    a = ring + ring2 * 0.8 + tooth * ( 0.2 + 0.7 * lit ) + ( 1.0 - smoothstep( 0.4, 1.0, r ) ) * 0.14 + disc * 0.2 * vState.z;
    white = ring * 0.3;
  } else if ( kind < 2.5 ) {
    // strip: u along 0..len, v across -1..1; reaches as far as vState.z
    float n = texture2D( tInkNoise, vec2( q.x * 0.07, q.y * 0.12 ) ).b;
    float len = vLocal.z * vState.z;
    float spread = 0.16 + 0.84 * q.x / vLocal.z;
    float e = 1.0 - smoothstep( spread * 0.8, spread * 0.84, abs( q.y ) + ( n - 0.5 ) * 0.16 );
    float core = 1.0 - smoothstep( spread * 0.18, spread * 0.24, abs( q.y ) + ( n - 0.5 ) * 0.1 );
    float reach = 1.0 - smoothstep( len - 1.4, len, q.x );
    float ln = cover( abs( fract( q.y * 7.0 / spread ) - 0.5 ) * 2.0, 0.14, fwidth( q.y * 7.0 / spread ) * 2.0 + 1e-4 );
    a = reach * ( e * 0.2 + core * 0.5 + ln * e * 0.18 ) * ( 1.0 - 0.6 * q.x / vLocal.z );
    white = core * 0.3;
  } else if ( kind < 3.5 ) {
    // the walkable ring of the last phase: q polar (turns, metres), vLocal.z width
    float r = q.y / vLocal.z;
    float w = q.x * 160.0;
    float h = hash21( vec2( floor( w ), 5.0 ) );
    float s = abs( fract( w ) - 0.5 ) * 2.0;
    float run = fract( r * 0.6 + h - uTime * 0.05 );
    float stroke = cover( s, 0.42 * smoothstep( 0.0, 0.3, run ) * ( 1.0 - smoothstep( 0.5, 1.0, run ) ), fwidth( w ) * 2.0 + 1e-4 );
    float rim = max( 1.0 - smoothstep( 0.02, 0.05, r ), smoothstep( 0.95, 0.98, r ) );
    a = 0.2 + stroke * 0.26 + rim * 0.9;
    white = rim * 0.3;
  } else {
    // seam in the floor: u along, v across in metres
    float n = texture2D( tInkNoise, vec2( q.x * 0.21, 0.13 + vLocal.z ) ).b - 0.5;
    float d = abs( q.y + n * 0.6 );
    float line = 1.0 - smoothstep( 0.02, 0.07, d );
    a = line * 1.1 + ( 1.0 - smoothstep( 0.0, 0.5, d ) ) * 0.24;
    white = line * 0.4;
  }
  vec3 gold = mix( vec3( 1.0, 0.6, 0.2 ), vec3( 0.95, 0.12, 0.2 ), vState.y );
  // lays itself over the pale stone instead of only adding: gold stays gold on a light floor
  float k = a * on;
  gl_FragColor = vec4( ( gold + white * vec3( 0.5, 0.42, 0.3 ) ) * k, min( k * 0.85, 0.92 ) );
}`;

export class Glow {
  readonly mesh: Mesh;
  private readonly slots: Vector4[] = Array.from({ length: MAX }, () => new Vector4());
  private readonly goal: Vector4[] = Array.from({ length: MAX }, () => new Vector4());
  private readonly rate: number[] = new Array<number>(MAX).fill(2);
  private readonly pos: number[] = [];
  private readonly loc: number[] = [];
  private readonly slot: number[] = [];
  private used = 0;
  private readonly geo = new BufferGeometry();
  private readonly mat;

  constructor(light: WaterLight, mood: { x: number; y: number }) {
    this.mat = liquidMaterial(FRAG, light, { uSlots: { value: this.slots }, uMood: { value: mood } }, true);
    this.mat.fog = false;
    this.mat.blending = CustomBlending;
    this.mat.blendSrc = OneFactor;
    this.mat.blendDst = OneMinusSrcAlphaFactor;
    this.mat.blendSrcAlpha = ZeroFactor;
    this.mat.blendDstAlpha = OneFactor;
    this.mat.vertexShader = HEAD + this.mat.vertexShader.replace('void main() {', 'void main() {\n  vLocal = aLocal;\n  vState = uSlots[ int( aSlot + 0.5 ) ];');
    this.mesh = new Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    this.mesh.name = 'fi.glow';
  }

  get empty(): boolean {
    return this.pos.length === 0;
  }

  /** Reserve a state: strength, hue, progress it starts with. */
  open(on: number, hue = 0, progress = 1, rate = 2): number {
    const k = Math.min(MAX - 1, this.used++);
    this.slots[k]?.set(on, hue, progress, 0);
    this.goal[k]?.set(on, hue, progress, 0);
    this.rate[k] = rate;
    return k;
  }
  set(k: number, on: number, hue = 0, progress = 1, now = false): void {
    this.goal[k]?.set(on, hue, progress, 0);
    if (now) this.slots[k]?.set(on, hue, progress, 0);
  }

  private quad(k: number, kind: GlowKind, size: number, p: readonly (readonly [number, number, number])[], uv: readonly (readonly [number, number])[]): void {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const a = p[i] as readonly [number, number, number];
      const b = uv[i] as readonly [number, number];
      this.pos.push(a[0], a[1], a[2]);
      this.loc.push(b[0], b[1], size, kind);
      this.slot.push(k);
    }
  }

  /** Burning rim along every edge where the floor ends at nothing. */
  edges(l: RoomLayout, tiles: Uint8Array, k: number, reach: number, open: (i: number) => boolean): void {
    const { w, h } = l;
    const sea = (x: number, y: number): boolean => {
      const cx = Math.floor(x);
      const cy = Math.floor(y);
      return cx < 0 || cy < 0 || cx >= w || cy >= h ? false : tiles[cy * w + cx] === Tile.Pit && open(cy * w + cx);
    };
    for (const p of plateOutlines({ ...l, tiles })) {
      const n = p.length / 2;
      const P = (i: number): [number, number] => [p[((i + n) % n) * 2] as number, p[((i + n) % n) * 2 + 1] as number];
      const nor = (i: number): [number, number] => {
        const [ax, ay] = P(i);
        const [bx, by] = P(i + 1);
        const d = Math.hypot(bx - ax, by - ay) || 1;
        return [(by - ay) / d, -(bx - ax) / d];
      };
      const mit = (i: number): [number, number] => {
        const a = nor(i - 1);
        const b = nor(i);
        const x = a[0] + b[0];
        const y = a[1] + b[1];
        const d = Math.max(0.7, (x * x + y * y) / 2);
        return [x / d, y / d];
      };
      let u = 0;
      for (let i = 0; i < n; i++) {
        const [ax, ay] = P(i);
        const [bx, by] = P(i + 1);
        const [nx, ny] = nor(i);
        const d = Math.hypot(bx - ax, by - ay);
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        if (d > 0.02 && (sea(mx + nx * 0.25, my + ny * 0.25) || sea(mx + nx * 0.6, my + ny * 0.6))) {
          const m0 = mit(i);
          const m1 = mit(i + 1);
          for (const [v0, v1] of [[-0.45, 0], [0, reach]] as const) {
            this.quad(k, GlowKind.Edge, reach, [[ax + m0[0] * v0, 0.014, ay + m0[1] * v0], [bx + m1[0] * v0, 0.014, by + m1[1] * v0], [bx + m1[0] * v1, 0.014, by + m1[1] * v1], [ax + m0[0] * v1, 0.014, ay + m0[1] * v1]], [[u, v0], [u + d, v0], [u + d, v1], [u, v1]]);
          }
        }
        u += d;
      }
    }
  }
  plate(k: number, x: number, y: number, r: number): void {
    const q = r * 1.06;
    this.quad(k, GlowKind.Plate, r, [[x - q, 0.022, y - q], [x - q, 0.022, y + q], [x + q, 0.022, y + q], [x + q, 0.022, y - q]], [[-q, -q], [-q, q], [q, q], [q, -q]]);
  }
  strip(k: number, x: number, y0: number, y1: number, half: number): void {
    const len = y1 - y0;
    this.quad(k, GlowKind.Strip, len, [[x - half, 0.02, y0], [x - half, 0.02, y1], [x + half, 0.02, y1], [x + half, 0.02, y0]], [[0, -1], [len, -1], [len, 1], [0, 1]]);
  }
  ring(k: number, x: number, y: number, r0: number, r1: number): void {
    const n = 72;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const b = ((i + 1) / n) * Math.PI * 2;
      const at = (t: number, r: number): [number, number, number] => [x + Math.cos(t) * r, 0.02, y + Math.sin(t) * r];
      this.quad(k, GlowKind.Ring, r1 - r0, [at(a, r0), at(b, r0), at(b, r1), at(a, r1)], [[i / n, 0], [(i + 1) / n, 0], [(i + 1) / n, r1 - r0], [i / n, r1 - r0]]);
    }
  }
  seam(k: number, x0: number, y0: number, x1: number, y1: number, seed: number): void {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const nx = (-(y1 - y0) / d) * 0.6;
    const ny = ((x1 - x0) / d) * 0.6;
    this.quad(k, GlowKind.Seam, seed, [[x0 - nx, 0.02, y0 - ny], [x1 - nx, 0.02, y1 - ny], [x1 + nx, 0.02, y1 + ny], [x0 + nx, 0.02, y0 + ny]], [[0, -0.6], [d, -0.6], [d, 0.6], [0, 0.6]]);
  }

  seal(): void {
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    this.geo.setAttribute('aLocal', new BufferAttribute(new Float32Array(this.loc), 4));
    this.geo.setAttribute('aSlot', new BufferAttribute(new Float32Array(this.slot), 1));
    this.mesh.visible = this.pos.length > 0;
  }
  update(dt: number): void {
    for (let k = 0; k < this.used && k < MAX; k++) (this.slots[k] as Vector4).lerp(this.goal[k] as Vector4, 1 - Math.exp(-dt * (this.rate[k] as number)));
  }
  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
