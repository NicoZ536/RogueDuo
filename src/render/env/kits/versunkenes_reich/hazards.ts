/**
 * What the water does to people: currents with a visible direction, basins under current, rafts on their rails.
 *
 * All strips and basins of a room are one mesh and one draw call; their state (idle, announced, active) lives in a
 * small uniform table. Rafts are single meshes; their place follows the hazard events and is corrected by the tiles
 * the simulation lays under them, so a client that joins late sees them where they are.
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, Vector4 } from 'three';
import { Tile } from '../../../../sim/api';
import type { HazardInst, RoomLayout } from '../../../../sim/api';
import { getPropMaterial } from '../../../models/material';
import { propVisuals } from '../../props';
import type { HazardLayer } from './environment';
import { WATER_COMMON, liquidMaterial } from './liquid';
import type { WaterLight } from './liquid';
import { RAFT, SLAB } from './masonry';
import type { VrArena } from './palette';

const MAX = 24;
const CURRENT = 0;
const LIVE = 1;

/** The strip mesh is its own small vertex shader: local coordinates in metres travel along with the corner. */
const SHEET_VERT_HEAD = /* glsl */ `
attribute vec4 aLocal; // u, v in metres from the centre, half length, half width
attribute float aSlot; // slot, plus 0.25 over ground that never is wet
varying float vDry;
varying vec4 vLocal;
varying vec4 vState;
varying float vHead;
uniform vec4 uSlots[ ${MAX} ];
`;
const FRAG = /* glsl */ `
${WATER_COMMON}
varying vec4 vLocal;
varying float vDry;
varying float vHead;
varying vec4 vState; // active, announced, scroll, kind (0 current, 1 basin)
/** Jagged branch of light: distance to a noisy line. */
float bolt( vec2 q, float seed, float t ) {
  float n = texture2D( tInkNoise, vec2( q.x * 0.11 + seed, seed * 0.37 + t ) ).b - 0.5;
  float m = texture2D( tInkNoise, vec2( q.x * 0.43 + seed * 1.7, t * 1.7 ) ).r - 0.5;
  return abs( q.y + n * 2.6 + m * 0.7 );
}
void main() {
  vec2 q = vLocal.xy;
  vec2 hs = vLocal.zw;
  vec2 rim2 = hs - abs( q );
  float rim = min( rim2.x, rim2.y );
  float n = texture2D( tInkNoise, vWorld.xz * 0.13 ).b;
  float on = vState.x;
  float warn = vState.y;
  vec3 light = uAmb * 1.0 + uKey * 0.1;
  vec3 col = light;
  float a = 0.0;
  if ( vState.w < 0.5 ) {
    float amt = max( on, warn * ( 0.45 + 0.35 * sin( uTime * 9.0 ) ) );
    if ( amt < 0.01 ) discard;
    float u = q.x - vState.z;
    float edge = smoothstep( 0.0, 0.5, rim2.y + ( n - 0.5 ) * 0.4 ) * smoothstep( 0.0, 1.2, rim2.x );
    // foam streaks: long open strokes that run with the water, faster in the middle
    float lane = q.y * 2.6 + ( n - 0.5 ) * 1.1;
    float id = floor( lane );
    float s = abs( fract( lane ) - 0.5 ) * 2.0;
    float br = texture2D( tInkNoise, vec2( u * 0.045 + id * 0.37, id * 0.171 ) ).r;
    float stroke = cover( s, 0.12 + 0.2 * br, fwidth( lane ) * 2.0 + 1e-4 ) * smoothstep( 0.5, 0.6, br );
    // open chevrons: the arrow of the current, one every 2.6 m
    float vv = abs( q.y ) * vHead;
    float w = min( hs.y * 0.62, 0.95 );
    float ch = mod( u + vv * 0.85, 2.6 ) - 1.3;
    float arrow = ( 1.0 - smoothstep( 0.055, 0.095, abs( ch ) ) ) * step( abs( vv ), w ) + ( 1.0 - smoothstep( 0.03, 0.055, abs( ch + 0.3 * vHead ) ) ) * step( abs( vv ), w * 0.72 );
    float inkEdge = ( 1.0 - smoothstep( 0.1, 0.15, abs( ch ) ) ) * step( abs( vv ), w + 0.05 ) * ( 1.0 - arrow );
    float draw = max( stroke * 0.62, arrow );
    a = ( draw * 0.9 + 0.16 ) * edge * amt;
    col = mix( uGlowA * 0.35 + uAmb * 0.35, light * 1.15, draw );
    col = mix( col, uInk, inkEdge * 0.6 );
    a = max( a, inkEdge * 0.45 * edge * amt );
  } else {
    // the basin has round corners and a drawn, slightly unsteady edge
    vec2 cr = max( vec2( 0.7 ) - rim2, 0.0 );
    float in2 = min( rim, 0.7 - length( cr ) ) + ( n - 0.5 ) * 0.07;
    float edge = smoothstep( 0.0, 0.18, in2 + ( n - 0.5 ) * 0.1 );
    float frame = 1.0 - smoothstep( 0.02, 0.065, abs( in2 - 0.12 ) );
    // asleep: bronze contacts along the rim, a clasp in every corner
    float run = rim2.x < rim2.y ? q.y : q.x;
    float stud = 1.0 - smoothstep( 0.075, 0.1, max( abs( fract( run ) - 0.5 ) * 0.55, abs( in2 - 0.14 ) ) );
    float studInk = 1.0 - smoothstep( 0.12, 0.145, max( abs( fract( run ) - 0.5 ) * 0.62, abs( in2 - 0.14 ) ) );
    float far = max( rim2.x, rim2.y );
    float clasp = ( 1.0 - smoothstep( 0.05, 0.075, abs( in2 - 0.14 ) ) ) * ( 1.0 - smoothstep( 1.0, 1.06, far ) );
    float claspInk = ( 1.0 - smoothstep( 0.095, 0.12, abs( in2 - 0.14 ) ) ) * ( 1.0 - smoothstep( 1.05, 1.1, far ) );
    stud *= step( 1.25, far );
    studInk *= step( 1.25, far );
    float t = floor( uTime * 14.0 ) * 0.137;
    float web = 0.0;
    float glow = 0.0;
    if ( on > 0.01 || warn > 0.01 ) {
      float d1 = bolt( q, 0.13, t );
      float d2 = bolt( q.yx, 0.57, t * 1.3 );
      float d3 = bolt( q + vec2( 0.0, 1.2 ), 0.83, t * 0.7 );
      float d = min( d1, min( d2, d3 ) );
      web = 1.0 - smoothstep( 0.03, 0.085, d );
      glow = 1.0 - smoothstep( 0.0, 0.9, d );
    }
    float beat = 0.5 + 0.5 * sin( uTime * ( 9.0 + 10.0 * warn ) );
    float live = on;
    vec3 blue = uGlowA * 1.3 + vec3( 0.05, 0.12, 0.16 );
    float fill = live * ( 0.5 + 0.18 * step( 0.5, fract( t * 7.7 ) ) ) + warn * ( 0.1 + 0.22 * beat );
    float line = web * ( live + warn * step( 0.62, fract( t * 3.1 ) ) );
    col = blue * ( 0.55 + 0.9 * glow * ( live + warn * 0.4 ) );
    col = mix( col, vec3( 0.86, 1.0, 1.08 ) * 1.5, line );
    a = max( fill * edge, line * edge );
    float f = frame * clamp( warn * ( 0.5 + 0.5 * beat ) + live, 0.0, 1.0 );
    col = mix( col, mix( blue * 0.9, vec3( 1.0 ), live * 0.5 ), step( a, f ) );
    a = max( a, f );
    // the contacts lie on top: a basin is known before it wakes, and they glow when it does
    // they belong to the pool: none on the quay beside it (the current itself still shows its whole reach)
    float laid = step( vDry, 0.5 );
    float metalInk = max( studInk, claspInk ) * 0.85 * laid;
    float metal = max( stud, clasp ) * laid;
    vec3 bronze = mix( light * vec3( 0.95, 0.72, 0.46 ), blue * 1.5, max( warn * beat, live ) );
    col = mix( col, uInk, step( a, metalInk ) );
    a = max( a, metalInk );
    col = mix( col, bronze, metal );
    a = max( a, metal );
  }
  gl_FragColor = vec4( col, a );
  #include <fog_fragment>
}`;

interface Strip {
  inst: HazardInst;
  slot: number;
  kind: number;
  on: number;
  warn: number;
  onTo: number;
  warnTo: number;
  /** Direction the strip was drawn in (the layout entry turns with the water). */
  dir0: number;
  /** Heading of a current: +1 as laid out, -1 reversed. */
  sign: number;
  signTo: number;
}
interface RaftView {
  id: number;
  mesh: Mesh;
  x: number;
  y: number;
  cx: number;
  cy: number;
  half: number;
  len: number;
  s: number;
  head: number;
  speed: number;
  /** Lies on wadeable water: rises with the film. */
  hall: boolean;
  jolt: number;
}

/** Offsets from the middle `c` where a strip of half length `r` crosses the tile lines. */
function cuts(c: number, r: number): number[] {
  const out = [-r];
  for (let k = Math.ceil(c - r + 0.01); k < c + r - 0.01; k++) out.push(k - c);
  out.push(r);
  return out;
}

export class Hazards implements HazardLayer {
  readonly group = new Group();
  private readonly strips = new Map<number, Strip>();
  private readonly list: Strip[] = [];
  private readonly rafts: RaftView[] = [];
  private readonly slots: Vector4[] = Array.from({ length: MAX }, () => new Vector4());
  private readonly sheet: Mesh | null = null;
  private readonly trash: { dispose(): void }[] = [];
  private readonly tiles: Uint8Array;
  private readonly spare: { x: number; y: number }[] = [];
  private time = 0;

  constructor(private readonly l: RoomLayout, light: WaterLight, arena: VrArena) {
    this.group.name = 'vr.hazards';
    this.tiles = new Uint8Array(l.tiles);
    const pos: number[] = [];
    const loc: number[] = [];
    const slot: number[] = [];
    for (const hz of l.hazards) {
      // in the throne hall only slabs that broke loose are rafts: whoever joins later finds them in the layout
      const slab = arena === 'koenig';
      if (hz.def === 'hz_moving_platform') this.addRaft(hz.id, hz.x, hz.y, hz.r, hz.h ?? 4, hz.dir ?? 0, slab, slab ? 3 : 0);
      const kind = hz.def === 'hz_current' ? CURRENT : hz.def === 'hz_electrified_water' ? LIVE : -1;
      if (kind < 0 || this.list.length >= MAX) continue;
      const st: Strip = { inst: hz, slot: this.list.length, kind, on: 0, warn: 0, dir0: hz.dir ?? 0, onTo: kind === CURRENT && (hz.phase ?? 0) >= 0 ? 1 : 0, warnTo: 0, sign: 1, signTo: 1 };
      st.on = st.onTo;
      this.strips.set(hz.id, st);
      this.list.push(st);
      this.slots[st.slot]?.set(st.on, 0, 0, kind);
      const r = hz.r;
      const h = hz.h ?? hz.r;
      const c = Math.cos(kind === CURRENT ? (hz.dir ?? 0) : (hz.rot ?? 0));
      const s = Math.sin(kind === CURRENT ? (hz.dir ?? 0) : (hz.rot ?? 0));
      // a basin is cut along the tiles, so that every piece knows whether it lies in the pool
      const us = kind === LIVE ? cuts(hz.x, r) : [-r, r];
      const vs = kind === LIVE ? cuts(hz.y, h) : [-h, h];
      for (let i = 0; i + 1 < us.length; i++) for (let k = 0; k + 1 < vs.length; k++) {
        const u0 = us[i] as number;
        const u1 = us[i + 1] as number;
        const v0 = vs[k] as number;
        const v1 = vs[k + 1] as number;
        const t = l.tiles[Math.floor(hz.y + (v0 + v1) / 2) * l.w + Math.floor(hz.x + (u0 + u1) / 2)];
        const dry = kind === LIVE && t !== Tile.Water && t !== Tile.Bridge ? 0.25 : 0;
        for (const [u, v] of [[u0, v0], [u0, v1], [u1, v1], [u0, v0], [u1, v1], [u1, v0]] as const) {
          pos.push(hz.x + c * u - s * v, 0, hz.y + s * u + c * v);
          loc.push(u, v, r, h);
          slot.push(st.slot + dry);
        }
      }
    }
    if (pos.length > 0) {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('aLocal', new BufferAttribute(new Float32Array(loc), 4));
      g.setAttribute('aSlot', new BufferAttribute(new Float32Array(slot), 1));
      const m = liquidMaterial(FRAG, light, { uSlots: { value: this.slots } }, true);
      m.vertexShader = SHEET_VERT_HEAD + m.vertexShader.replace('void main() {', 'void main() {\n  vLocal = aLocal;\n  vState = uSlots[ int( aSlot + 0.5 ) ];\n  vDry = step( 0.1, fract( aSlot ) );\n  vHead = vState.w < 0.0 ? - 1.0 : 1.0;');
      this.sheet = new Mesh(g, m);
      this.sheet.frustumCulled = false;
      this.sheet.renderOrder = 0.5;
      this.sheet.name = 'vr.hazard.sheet';
      this.group.add(this.sheet);
      this.trash.push(g, m);
    }
    // two slabs of the throne hall break loose in the third phase; the layout does not announce them
    if (arena === 'koenig') for (const k of ['plat3', 'plat4']) {
      const p = l.tags[k];
      if (p && !this.rafts.some((r) => Math.abs(r.x + 3 - p.x) < 0.5 && Math.abs(r.y - p.y) < 0.5)) this.spare.push(p);
    }
    this.syncRafts();
  }

  private addRaft(id: number, x: number, y: number, half: number, len: number, dir: number, hall: boolean, start: number): RaftView | null {
    const geo = propVisuals.geometry(hall ? SLAB : RAFT, 0);
    if (!geo) return null;
    const mesh = new Mesh(geo, getPropMaterial());
    const scale = half / (hall ? 2.5 : 1.5);
    mesh.scale.set(scale, 1, scale);
    mesh.receiveShadow = true;
    mesh.name = 'vr.raft';
    const r: RaftView = { id, mesh, x, y, cx: Math.round(Math.cos(dir)), cy: Math.round(Math.sin(dir)), half, len, s: start, head: start > len / 2 ? -1 : 1, speed: 0, hall, jolt: 0 };
    this.rafts.push(r);
    this.group.add(mesh);
    return r;
  }

  /** Where do the planks lie? Centre of the cells the simulation has covered. */
  private syncRafts(): void {
    const { w, h } = this.l;
    for (const r of this.rafts) {
      let n = 0;
      let sum = 0;
      const steps = Math.ceil(r.len + r.half * 2);
      const wide = Math.round(r.half * 2);
      for (let a = 0; a < steps; a++) for (let b = 0; b < wide; b++) {
        const u = a - r.half + 0.5;
        const v = b - r.half + 0.5;
        const tx = Math.floor(r.x + r.cx * u - r.cy * v);
        const ty = Math.floor(r.y + r.cy * u + r.cx * v);
        if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
        const t = this.tiles[ty * w + tx];
        if (t !== Tile.Bridge && t !== Tile.FloorAlt) continue;
        n++;
        sum += u;
      }
      if (n < wide * wide - 1 || n > wide * (wide + 1.5)) continue;
      const s = Math.max(0, Math.min(r.len, sum / n));
      // a moving raft covers one more row: only correct what is clearly wrong
      if (Math.abs(s - r.s) > 0.8) r.s = s;
      if (r.speed === 0) r.head = r.s > r.len / 2 ? -1 : 1;
    }
  }

  handle(id: number, state: 'warn' | 'on' | 'off', dur: number, dir?: number): void {
    const st = this.strips.get(id);
    if (st) {
      if (st.kind === CURRENT) {
        // the simulation names the new heading when the water turns; without it, "announced while it runs" means a turn
        if (dir !== undefined) {
          if (state === 'on') st.signTo = Math.cos(dir - st.dir0) >= 0 ? 1 : -1;
        } else if (state === 'on' && st.warnTo > 0 && st.onTo > 0) st.signTo = -st.signTo;
        if (state !== 'warn') st.onTo = state === 'on' ? 1 : 0;
      } else st.onTo = state === 'on' ? 1 : 0;
      st.warnTo = state === 'warn' ? 1 : 0;
      return;
    }
    let r: RaftView | null | undefined = this.rafts.find((q) => q.id === id);
    if (!r && this.spare.length > 0) {
      const p = this.spare.shift();
      if (p) r = this.addRaft(id, p.x - 3, p.y, 2.5, 7, 0, true, 3);
    }
    if (!r) return;
    this.syncRafts();
    if (state === 'warn') r.jolt = Math.max(0.3, dur);
    else if (state === 'on') {
      if (dir !== undefined) r.head = Math.cos(dir) * r.cx + Math.sin(dir) * r.cy < 0 ? -1 : 1;
      r.speed = (dur > 0 ? r.len / dur : 2) * r.head;
    }
    else {
      r.speed = 0;
      r.jolt = 0;
      r.s = r.head > 0 ? r.len : 0;
      r.head = -r.head;
    }
  }

  setTile(index: number, tile: number): void {
    this.tiles[index] = tile;
  }

  update(dt: number, level: number): void {
    this.time += dt;
    const e = 1 - Math.exp(-dt * 9);
    for (const s of this.list) {
      s.on += (s.onTo - s.on) * e;
      s.warn += (s.warnTo - s.warn) * e;
      s.sign += (s.signTo - s.sign) * (1 - Math.exp(-dt * 3));
      const v = this.slots[s.slot];
      if (!v) continue;
      v.x = s.on;
      v.y = s.warn;
      // the pattern runs with the water; turning round, it slows down first
      if (s.kind === CURRENT) {
        v.z = (v.z + dt * 2.7 * s.sign) % 728;
        v.w = s.sign < 0 ? -1 : 0;
      }
    }
    if (this.sheet) this.sheet.position.y = level + 0.012;
    for (const r of this.rafts) {
      if (r.speed !== 0) r.s = Math.max(0, Math.min(r.len, r.s + r.speed * dt));
      if (r.jolt > 0) r.jolt -= dt;
      const shake = r.jolt > 0 ? Math.sin(this.time * 34) * 0.02 : 0;
      const bob = Math.sin(this.time * 1.1 + r.id) * 0.012;
      r.mesh.position.set(r.x + r.cx * r.s + shake * r.cx, r.hall ? Math.max(0, level * 0.4) + bob : bob, r.y + r.cy * r.s + shake * r.cy);
      r.mesh.rotation.z = Math.sin(this.time * 0.9 + r.id) * 0.006;
      r.mesh.rotation.x = Math.cos(this.time * 0.7 + r.id) * 0.006;
    }
  }

  dispose(): void {
    for (const t of this.trash) t.dispose();
    this.group.clear();
  }
}
