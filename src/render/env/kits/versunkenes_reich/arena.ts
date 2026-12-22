/**
 * Dressing of the three arenas and what their phases do to it. The light of a phase comes from moods.ts, the water
 * level from environment.ts; here live the things that break, open, go out or stay lit.
 *
 *   gezeiten  gauge with three marks (the lit one is the current level), lane outlets, steam from the pipes
 *   hofdame   rose window that turns from gold to moonlight, mirrored columns
 *   koenig    throne, small chair in its bubble of air, four lock gates that burst in the third phase
 */
import { BackSide, BufferAttribute, BufferGeometry, Color, FrontSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, ShaderMaterial, SphereGeometry } from 'three';
import type { RoomLayout } from '../../../../sim/api';
import { Tile } from '../../../../sim/api';
import { inkShared } from '../../../ink/shared';
import type { LightSource } from '../../../lighting/rig';
import { getPropMaterial } from '../../../models/material';
import { kingStance } from '../../../models/recipes/versunkenes_reich/kingStance';
import type { EnvContext } from '../../environment';
import type { ChunkedMesh } from '../../ink/chunks';
import { propVisuals } from '../../props';
import { SET } from './arenaProps';
import type { ArenaDressing } from './environment';
import { WATER_COMMON, liquidMaterial } from './liquid';
import type { WaterLight } from './liquid';
import type { VrArena } from './palette';

type Trash = { dispose(): void }[];

function solo(id: string, group: Group, x: number, y: number, z: number, yaw: number, scale = 1): Mesh | null {
  const geo = propVisuals.geometry(id, 0);
  if (!geo) return null;
  const m = new Mesh(geo, getPropMaterial());
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  m.scale.setScalar(scale);
  m.receiveShadow = true;
  m.name = id;
  group.add(m);
  return m;
}
function fixed(out: ChunkedMesh, id: string, x: number, y: number, z: number, yaw: number, scale = 1, tall = false): void {
  const geo = propVisuals.geometry(id, 0);
  if (geo) out.add(geo, x, y, z, yaw, scale, scale, 1, tall);
}
/** First wall cell north of the open floor in a column. */
function northWall(l: RoomLayout, x: number): number {
  for (let y = 0; y < l.h; y++) if (l.tiles[y * l.w + Math.floor(x)] !== Tile.Wall) return y;
  return 2;
}

// ── mirrored columns ───────────────────────────────────────────────────────────────────────────────────────

const MIRROR_FRAG = /* glsl */ `
${WATER_COMMON}
varying vec4 vLocal; // across -1..1, along 0..1, height in metres, tone
void main() {
  float n = texture2D( tInkNoise, vWorld.xz * vec2( 0.05, 0.21 ) + vec2( 0.0, uTime * 0.022 ) ).b - 0.5;
  float x = vLocal.x + n * ( 0.35 + 0.9 * vLocal.y );
  float w = 0.62 + 0.3 * smoothstep( 0.86, 0.9, vLocal.y ) + 0.3 * ( 1.0 - smoothstep( 0.05, 0.09, vLocal.y ) );
  float body = 1.0 - smoothstep( w - 0.05, w, abs( x ) );
  // the picture is cut into waves: slices that thin out with the distance from the foot
  float u = vLocal.y * vLocal.z * 2.6 + n * 1.2 - uTime * 0.12;
  float slice = smoothstep( 0.05, 0.3, abs( fract( u ) - 0.5 ) * 2.0 + 0.45 * ( 1.0 - vLocal.y ) );
  float flute = step( 0.5, fract( x * 3.1 ) );
  float rim = smoothstep( w - 0.2, w - 0.1, abs( x ) );
  vec3 pale = uAmb * 1.05 + uKey * 0.1;
  vec3 col = mix( pale * vec3( 0.74, 0.76, 0.74 ) * vLocal.w, pale * 0.45, flute * 0.5 );
  col = mix( col, uInk, rim * 0.6 );
  float a = body * slice * ( 0.8 - 0.55 * vLocal.y );
  if ( a < 0.01 ) discard;
  gl_FragColor = vec4( col, a );
  #include <fog_fragment>
}`;

function mirrors(l: RoomLayout, light: WaterLight, trash: Trash): Mesh | null {
  const pos: number[] = [];
  const loc: number[] = [];
  const put = (x: number, y: number, half: number, h: number, tone: number): void => {
    const len = h * 0.68;
    for (const [u, v] of [[-1, 0], [-1, 1], [1, 1], [-1, 0], [1, 1], [1, 0]] as const) {
      pos.push(x + u * half * 1.6, 0, y + v * len);
      loc.push(u * 1.6, v, h, tone);
    }
  };
  for (const p of l.props) {
    const tall = p.def === 'vr_column_verdigris' ? 4.9 : p.def === 'vr_bronze_statue' ? 3.0 : 0;
    if (tall === 0) continue;
    // only what stands at the water is mirrored in it
    const south = l.tiles[Math.min(l.h - 1, Math.floor(p.y + 1.6)) * l.w + Math.floor(p.x)];
    if (south !== Tile.Water) continue;
    const s = p.scale > 0 ? p.scale : 1;
    put(p.x, p.y + 0.35 * s, 0.6 * s, tall * s, 1);
  }
  if (pos.length === 0) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aLocal', new BufferAttribute(new Float32Array(loc), 4));
  const m = liquidMaterial(MIRROR_FRAG, light, {}, true);
  m.vertexShader = 'attribute vec4 aLocal;\nvarying vec4 vLocal;\n' + m.vertexShader.replace('void main() {', 'void main() {\n  vLocal = aLocal;');
  const mesh = new Mesh(g, m);
  mesh.position.y = 0.1;
  mesh.renderOrder = 0.4;
  mesh.frustumCulled = false;
  mesh.name = 'vr.mirrors';
  trash.push(g, m);
  return mesh;
}

// ── falls of water behind broken gates ─────────────────────────────────────────────────────────────────────

const FALL_FRAG = /* glsl */ `
${WATER_COMMON}
varying vec4 vLocal; // across -1..1, down 0..1
uniform float uPour;
void main() {
  float t = uTime * 1.5;
  float n = texture2D( tInkNoise, vec2( vLocal.x * 0.21 + vWorld.x * 0.13, vLocal.y * 0.24 - t * 0.21 ) ).r;
  float m = texture2D( tInkNoise, vec2( vLocal.x * 0.7 + vWorld.x * 0.3, vLocal.y * 0.1 - t * 0.13 ) ).b;
  float w = mix( 0.16, 1.0, uPour );
  float edge = 1.0 - smoothstep( w - 0.12, w, abs( vLocal.x ) + ( m - 0.5 ) * 0.3 );
  if ( edge < 0.02 || uPour < 0.02 ) discard;
  float strand = smoothstep( 0.52, 0.6, n );
  float inkl = smoothstep( 0.4, 0.44, n ) * ( 1.0 - smoothstep( 0.44, 0.5, n ) );
  vec3 pale = uAmb * 1.25 + uKey * 0.14;
  vec3 col = mix( uAmb * vec3( 0.32, 0.5, 0.56 ), pale, max( strand, smoothstep( 0.8, 1.0, vLocal.y + ( m - 0.5 ) * 0.5 ) ) );
  col = mix( col, uInk, inkl * 0.55 );
  gl_FragColor = vec4( col, edge * ( 0.72 + 0.28 * strand ) );
  #include <fog_fragment>
}`;

const PUFF_VERT = /* glsl */ `
attribute vec4 aBase; // xyz, phase
uniform float uTime;
varying vec2 vUv;
varying float vAge;
void main() {
  float f = fract( uTime * 0.16 + aBase.w );
  vAge = f;
  vec3 right = vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] );
  vec3 up = vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] );
  float s = 0.3 + f * 1.25;
  float a = aBase.w * 40.0 + f * 1.4;
  vec2 q = vec2( position.x * cos( a ) - position.y * sin( a ), position.x * sin( a ) + position.y * cos( a ) );
  vec3 p = aBase.xyz + vec3( f * 0.8 + sin( aBase.w * 50.0 ) * 0.2, f * 2.5, 0.0 ) + ( right * q.x + up * q.y ) * s;
  vUv = position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`;
const PUFF_FRAG = /* glsl */ `
uniform sampler2D tInkNoise;
uniform vec3 uAmb;
uniform vec3 uKey;
uniform vec3 uInk;
varying vec2 vUv;
varying float vAge;
void main() {
  // an engraved puff: scalloped disc, light above, three strokes of shade below
  float ang = atan( vUv.y, vUv.x );
  float r = length( vUv ) + 0.1 * cos( ang * 7.0 );
  float n = texture2D( tInkNoise, vUv * 0.13 + vAge * 0.1 ).b;
  float body = 1.0 - smoothstep( 0.72, 0.8, r + ( n - 0.5 ) * 0.5 + vAge * 0.5 );
  if ( body < 0.02 ) discard;
  float shade = step( 0.5, fract( ( vUv.y + n * 0.4 ) * 5.0 ) ) * step( vUv.y, -0.1 );
  vec3 col = mix( uAmb * 1.25 + uKey * 0.12, uAmb * 0.6, shade * 0.6 );
  float a = body * ( 1.0 - vAge ) * smoothstep( 0.0, 0.12, vAge ) * 0.55;
  gl_FragColor = vec4( col, a );
}`;

const BUBBLE_VERT = /* glsl */ `
varying vec3 vN;
varying vec3 vW;
uniform float uTime;
void main() {
  vec3 p = position * ( 1.0 + 0.012 * sin( uTime * 1.3 + position.y * 5.0 + position.x * 3.0 ) );
  vec4 w = modelMatrix * vec4( p, 1.0 );
  vN = normalize( position );
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BUBBLE_FRAG = /* glsl */ `
uniform sampler2D tInkNoise;
uniform float uTime;
uniform vec3 uAmb;
uniform vec3 uTintB;
varying vec3 vN;
varying vec3 vW;
void main() {
  vec3 V = normalize( cameraPosition - vW );
  float f = 1.0 - abs( dot( vN, V ) );
  float n = texture2D( tInkNoise, vN.xz * 0.2 + vec2( vN.y * 0.3, uTime * 0.01 ) ).b;
  float rim = smoothstep( 0.72, 0.8, f + ( n - 0.5 ) * 0.12 );
  float line = smoothstep( 0.86, 0.9, f ) ;
  // drawn window of light high on the skin and a thin counter arc
  float hl = smoothstep( 0.9, 0.93, dot( vN, normalize( vec3( -0.55, 0.72, 0.42 ) ) ) ) * step( 0.4, fract( vN.y * 9.0 + n ) );
  float arc = 1.0 - smoothstep( 0.0, 0.02, abs( f - 0.62 + ( n - 0.5 ) * 0.1 ) );
  float a = rim * 0.18 + line * 0.6 + hl * 0.6 + arc * 0.22 + 0.05;
  vec3 col = mix( uTintB, uAmb * 1.7, max( line, hl ) );
  gl_FragColor = vec4( col, a );
}`;

/** Common part: owns its meshes, lights and materials. */
abstract class Dressing implements ArenaDressing {
  readonly group = new Group();
  protected readonly trash: Trash = [];
  private readonly lamps: LightSource[] = [];
  constructor(protected readonly l: RoomLayout, private readonly ctx: EnvContext) {
    this.group.name = 'vr.arena';
  }
  abstract build(out: ChunkedMesh): void;
  handleEnv(_change: string): void {}
  update(_dt: number, _time: number): void {}
  protected lamp(x: number, y: number, z: number, color: number, intensity: number, radius: number, priority = 1): LightSource | null {
    const s = this.ctx.lights.acquireLight();
    if (!s) return null;
    s.x = x;
    s.y = y;
    s.z = z;
    s.color.setHex(color);
    s.intensity = intensity;
    s.radius = radius;
    s.flicker = 0.04;
    s.priority = priority;
    this.lamps.push(s);
    return s;
  }
  dispose(): void {
    for (const s of this.lamps) this.ctx.lights.releaseLight(s);
    for (const t of this.trash) t.dispose();
    this.group.clear();
  }
}

// ── the gauge warden's lock chamber ────────────────────────────────────────────────────────────────────────

class LockChamber extends Dressing {
  private readonly lamp3: Mesh | null;
  private level = 1;
  private y = 1.85;
  constructor(l: RoomLayout, ctx: EnvContext, light: WaterLight) {
    super(l, ctx);
    const wall = northWall(l, 14);
    this.lamp3 = solo(SET.lamp, this.group, 14, this.y, wall + 0.05, 0);
    // steam from the pipes of the room
    const spots = l.props.filter((p) => p.def === 'vr_pipe_conduit' || p.def === 'vr_sluice_wheel').slice(0, 9);
    if (spots.length > 0 && !ctx.reducedEffects) {
      const g = new InstancedBufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      const base = new Float32Array(spots.length * 3 * 4);
      spots.forEach((p, i) => {
        for (let k = 0; k < 3; k++) base.set([p.x, 0.7, p.y, (i * 0.37 + k / 3) % 1], (i * 3 + k) * 4);
      });
      g.setAttribute('aBase', new InstancedBufferAttribute(base, 4));
      g.instanceCount = spots.length * 3;
      const m = new ShaderMaterial({ vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, uniforms: { tInkNoise: inkShared.tInkNoise, uTime: inkShared.uTime, uInk: inkShared.uInk, uAmb: light.uAmb, uKey: light.uKey }, transparent: true, depthWrite: false, blending: NormalBlending });
      m.toneMapped = false;
      const mesh = new Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = 8;
      mesh.name = 'vr.steam';
      this.group.add(mesh);
      this.trash.push(g, m);
    }
  }
  build(out: ChunkedMesh): void {
    fixed(out, SET.gauge, 14, 0, northWall(this.l, 14) + 0.05, 0);
    for (const hz of this.l.hazards) {
      if (hz.def !== 'hz_current') continue;
      const c = Math.cos(hz.dir ?? 0);
      const d = Math.sin(hz.dir ?? 0);
      // a mouth in the wall where a lane begins or ends
      for (const k of [-1, 1]) {
        const x = hz.x + c * k * (hz.r + 0.8);
        const y = hz.y + d * k * (hz.r + 0.8);
        if (this.l.tiles[Math.floor(y) * this.l.w + Math.floor(x)] !== Tile.Wall || Math.abs(c) < 0.5) continue;
        fixed(out, SET.outlet, x - c * k * 0.55, 0, y, k * c > 0 ? -Math.PI / 2 : Math.PI / 2, 1.05);
      }
    }
  }
  override handleEnv(change: string): void {
    if (change === 'gw_hochwasser') this.level = 2;
    else if (change === 'gw_abgelassen') this.level = 0;
    else if (change === 'gw_niedrigwasser' || change === 'reset') this.level = 1;
  }
  override update(dt: number): void {
    // the light climbs from mark to mark with the water
    this.y += (0.75 + this.level * 1.1 - this.y) * (1 - Math.exp(-dt * 2));
    if (this.lamp3) this.lamp3.position.y = this.y;
  }
}

// ── the lady's ball room ───────────────────────────────────────────────────────────────────────────────────

class BallRoom extends Dressing {
  private readonly gold: Mesh | null;
  private readonly blue: Mesh | null;
  private readonly glow: LightSource | null;
  private readonly tone = new Color(0xffd690);
  private readonly to = new Color(0xffd690);
  constructor(l: RoomLayout, ctx: EnvContext, light: WaterLight) {
    super(l, ctx);
    this.gold = solo(SET.roseLit, this.group, 16, 0.2, 1.7, 0);
    this.blue = solo(SET.roseBlue, this.group, 16, 0.2, 1.7, 0);
    if (this.blue) this.blue.visible = false;
    this.glow = this.lamp(16, 5.4, 2.6, 0xffd690, 7, 10, 1.2);
    const m = mirrors(l, light, this.trash);
    if (m) this.group.add(m);
  }
  build(out: ChunkedMesh): void {
    fixed(out, SET.rose, 16, 0.2, 1.7, 0);
  }
  override handleEnv(change: string): void {
    const night = change === 'hd_schlaflied';
    if (!night && change !== 'hd_spiegelwasser' && change !== 'reset') return;
    if (this.gold) this.gold.visible = !night;
    if (this.blue) this.blue.visible = night;
    this.to.setHex(night ? 0x6fb4e8 : 0xffd690);
  }
  override update(dt: number): void {
    this.tone.lerp(this.to, 1 - Math.exp(-dt * 1.5));
    this.glow?.color.copy(this.tone);
  }
}

// ── the throne hall ────────────────────────────────────────────────────────────────────────────────────────

const GATES = [9.5, 15.5, 25, 32] as const;
class ThroneHall extends Dressing {
  private readonly gates: Mesh[] = [];
  private readonly pour = { value: 0 };
  private pourTo = 0;
  private broken = false;
  private fallen = 0;
  private readonly crown: Mesh | null;
  private readonly chairLight: LightSource | null;
  constructor(l: RoomLayout, ctx: EnvContext, light: WaterLight) {
    super(l, ctx);
    kingStance.reset(true);
    const c = l.tags.chair ?? { x: 33, y: 23 };
    this.crown = solo(SET.crown, this.group, c.x + 0.06, 0.6, c.y - 0.12, 0.5, 0.42);
    if (this.crown) {
      this.crown.rotation.z = 0.14;
      this.crown.visible = false;
    }
    this.chairLight = this.lamp(c.x, c.y + 0.3, 1.6, 0xffb866, 9, 7, 2);
    const geo = new SphereGeometry(2.25, 30, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
    for (const side of [BackSide, FrontSide]) {
      const m = new ShaderMaterial({ vertexShader: BUBBLE_VERT, fragmentShader: BUBBLE_FRAG, uniforms: { tInkNoise: inkShared.tInkNoise, uTime: inkShared.uTime, uAmb: light.uAmb, uTintB: { value: new Color(0x9fd0d8).multiplyScalar(0.5) } }, transparent: true, depthWrite: false, side });
      m.toneMapped = false;
      const b = new Mesh(geo, m);
      b.position.set(c.x, 0.0, c.y);
      b.renderOrder = side === BackSide ? 3 : 9;
      b.name = 'vr.bubble';
      this.group.add(b);
      this.trash.push(m);
    }
    this.trash.push(geo);
    // four gates in the northern wall, the lake behind them
    const pos: number[] = [];
    const loc: number[] = [];
    for (const x of GATES) {
      const y = northWall(l, x);
      const g = solo(SET.gate, this.group, x, 0, y + 0.05, 0);
      if (g) this.gates.push(g);
      const rows = [[3.0, 0.42, 0], [2.4, 0.8, 0.3], [1.0, 1.25, 0.7], [0.02, 1.5, 1]] as const;
      for (let r = 0; r < 3; r++) {
        const a = rows[r] as readonly [number, number, number];
        const b = rows[r + 1] as readonly [number, number, number];
        for (const [u, q] of [[-1, a], [-1, b], [1, b], [-1, a], [1, b], [1, a]] as const) {
          pos.push(x + u * 1.35, q[0], y + q[1]);
          loc.push(u, q[2], 0, 0);
        }
      }
    }
    const fg = new BufferGeometry();
    fg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    fg.setAttribute('aLocal', new BufferAttribute(new Float32Array(loc), 4));
    const fm = liquidMaterial(FALL_FRAG, light, { uPour: this.pour }, true);
    fm.vertexShader = 'attribute vec4 aLocal;\nvarying vec4 vLocal;\n' + fm.vertexShader.replace('void main() {', 'void main() {\n  vLocal = aLocal;');
    const falls = new Mesh(fg, fm);
    falls.renderOrder = 3;
    falls.frustumCulled = false;
    falls.name = 'vr.falls';
    this.group.add(falls);
    this.trash.push(fg, fm);
    const m = mirrors(l, light, this.trash);
    if (m) this.group.add(m);
  }
  build(out: ChunkedMesh): void {
    const b = this.l.tags.boss ?? { x: 33, y: 16 };
    fixed(out, SET.throne, b.x + 2.3, 0, b.y, -Math.PI / 2, 1.06);
    const c = this.l.tags.chair ?? { x: 33, y: 23 };
    fixed(out, SET.chair, c.x, 0, c.y, -0.5);
    for (const x of GATES) fixed(out, SET.frame, x, 0, northWall(this.l, x) + 0.05, 0);
  }
  override handleEnv(change: string): void {
    switch (change) {
      case 'lk_audienz':
      case 'reset':
        this.broken = false;
        this.fallen = 0;
        this.pourTo = 0;
        kingStance.seat(true);
        kingStance.crowned(true);
        if (this.crown) this.crown.visible = false;
        break;
      case 'lk_knietief':
        this.pourTo = 0.3;
        kingStance.seat(false);
        break;
      case 'lk_flut':
        this.broken = true;
        this.pourTo = 1;
        kingStance.seat(false);
        break;
      case 'lk_abgelassen':
        // the hall is only ever drained after the gates have burst: whoever joins now never saw the flood
        this.broken = true;
        kingStance.seat(false);
        this.pourTo = 0.12;
        break;
      case 'lk_vater':
        this.broken = true;
        this.pourTo = 0.22;
        kingStance.seat(false);
        kingStance.crowned(false);
        if (this.crown) this.crown.visible = true;
        break;
      default:
        break;
    }
  }
  override update(dt: number, time: number): void {
    kingStance.update(dt);
    this.pour.value += (this.pourTo - this.pour.value) * (1 - Math.exp(-dt * 1.6));
    // burst gates lean, slide and stay lying in the water
    if (this.broken && this.fallen < 1) this.fallen = Math.min(1, this.fallen + dt * 0.8);
    const f = this.fallen;
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i];
      if (!g) continue;
      const k = Math.max(0, Math.min(1, f * 1.5 - i * 0.14));
      const fall = k * k;
      g.rotation.x = fall * 1.36;
      g.rotation.z = fall * (i % 2 === 0 ? 0.12 : -0.16);
      g.rotation.y = fall * (i % 2 === 0 ? 0.2 : -0.14);
      g.position.y = fall * 0.06 + (this.pourTo > 0 && !this.broken ? Math.sin(time * 40 + i) * 0.012 : 0);
    }
    if (this.chairLight) this.chairLight.intensity = 9 + Math.sin(time * 1.7) * 0.5;
  }
  override dispose(): void {
    kingStance.reset(false);
    super.dispose();
  }
}

export function makeArena(kind: VrArena, l: RoomLayout, ctx: EnvContext, light: WaterLight): ArenaDressing | null {
  if (kind === 'gezeiten') return new LockChamber(l, ctx, light);
  if (kind === 'hofdame') return new BallRoom(l, ctx, light);
  if (kind === 'koenig') return new ThroneHall(l, ctx, light);
  return null;
}
