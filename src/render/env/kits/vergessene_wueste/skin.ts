/**
 * What lies on the floor of the desert, as one transparent sheet over the painted ground: wind ripples, quicksand
 * that turns, mirror glass, fields of shards, the sundial of the black sun, the shadows of the dunes, and in the
 * rotunda the glass dome under the sand and the vortex of the last phase. One draw call for all of it.
 *
 * A small field texture (two texels per metre) says what is where; it follows the tiles of the simulation.
 */
import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, DataTexture, LinearFilter, Mesh, RGBAFormat, UnsignedByteType, Vector4 } from 'three';
import type { ShaderMaterial } from 'three';
import { Tile } from '../../../../sim/api';
import type { RoomLayout } from '../../../../sim/api';
import { WATER_COMMON, liquidMaterial } from '../versunkenes_reich/liquid';
import type { WaterLight } from '../versunkenes_reich/liquid';

export const POOLS = 8;
const SHARDS = 10;
const FRAG = /* glsl */ `
${WATER_COMMON}
uniform sampler2D tField;
uniform vec4 uRoom;            // 1/w, 1/h, wind cos, wind sin
uniform vec4 uPool[ ${POOLS} ];  // centre of a quicksand basin, radius, -
uniform vec4 uShard[ ${SHARDS} ]; // centre of a field of splinters, radius, -
uniform vec4 uDial;            // centre, radius (0 = none), -
uniform vec4 uDome;            // centre, radius now, -
uniform vec4 uVortex;          // centre, strength, radius
uniform vec3 uSand;
uniform vec4 uIsle[ 6 ];       // calm ground in the vortex
float inkL( vec3 c ) { return dot( c, vec3( 0.299, 0.587, 0.114 ) ); }
vec4 over( vec4 dst, vec3 c, float a ) { return vec4( mix( dst.rgb * dst.a, c, a ) / max( dst.a + a - dst.a * a, 1e-4 ) * 1.0, dst.a + a - dst.a * a ); }
float lines( float u, float v, float w, float gap ) {
  float id = floor( u );
  float s = abs( fract( u ) - 0.5 ) * 2.0;
  float br = texture2D( tInkNoise, vec2( v * 0.09 + id * 0.37, id * 0.173 ) ).r;
  float fw = max( fwidth( u ), 1e-4 ) * 1.6;
  float ww = w * ( 0.5 + br );
  return ( 1.0 - smoothstep( ww, ww + fw, s ) ) * smoothstep( gap - 0.06, gap + 0.06, br ) * ( 1.0 - smoothstep( 0.6, 1.1, fw ) );
}
/** Nearest and second nearest seed of a jittered grid: xy = distance to the border, id of the cell. */
vec3 cells( vec2 q ) {
  vec2 c = floor( q );
  float d1 = 9.0;
  float d2 = 9.0;
  float id = 0.0;
  for ( int j = - 1; j <= 1; j ++ ) for ( int i = - 1; i <= 1; i ++ ) {
    vec2 g = c + vec2( float( i ), float( j ) );
    vec2 s = g + 0.5 + ( vec2( hash21( g ), hash21( g + 17.3 ) ) - 0.5 ) * 0.86;
    float d = max( abs( q.x - s.x ) * 0.9 + abs( q.y - s.y ) * 0.5, abs( q.y - s.y ) );
    if ( d < d1 ) { d2 = d1; d1 = d; id = hash21( g + 5.1 ); } else d2 = min( d2, d );
  }
  return vec3( d2 - d1, id, d1 );
}
void main() {
  vec2 p = vWorld.xz;
  vec2 uv = p * uRoom.xy;
  vec4 f = texture2D( tField, uv );
  vec4 lm = texture2D( tLightMap, uv );
  float n = texture2D( tInkNoise, p * 0.17 ).b;
  float n2 = texture2D( tInkNoise, p * 0.06 ).r;
  float lit = smoothstep( 0.41, 0.53, lm.r );
  vec3 glow = uGlowA * lm.g * lm.g + uGlowB * lm.b * lm.b;
  vec3 day = uAmb * 1.02 + uKey * 0.92 * lit;
  // and the same lamps: a drift in a pool of cold light is as cold as the floor around it
  day += glow * 1.3;
  // the same lifted shade as the painted ground (ink/glsl.ts, uTone.z): what lies on it never looks like cut paper
  float ref = inkL( uAmb + uKey );
  float tone = clamp( inkL( day ) / ref, 0.0, 1.0 );
  day *= mix( 0.8, 1.0, tone ) / max( tone, 0.06 );
  vec3 pen = mix( uInk, uAmb * 0.22, 0.3 );
  vec4 o = vec4( pen, 0.0 );
  // ── ripples of the wind on loose sand ──
  float calm = 1.0;
  float sand = smoothstep( 0.3, 0.62, f.a + ( n - 0.5 ) * 0.3 );
  // ── dune shadow: an edge, then parallel lines ──
  float sh = smoothstep( 0.47, 0.53, f.b + ( n - 0.5 ) * 0.1 );
  if ( uDial.z > 0.0 ) calm *= smoothstep( uDial.z, uDial.z + 0.6, distance( p, uDial.xy ) );
  float vort = 0.0;
  vec2 vq = p - uVortex.xy;
  float vl = length( vq );
  if ( uVortex.z > 0.01 ) {
    vort = uVortex.z * ( 1.0 - smoothstep( uVortex.w - 1.5, uVortex.w, vl ) );
    for ( int i = 0; i < 6; i ++ ) vort *= mix( 1.0, smoothstep( 2.6, 3.7, distance( p, uIsle[ i ].xy ) ), uIsle[ i ].w );
    calm *= 1.0 - vort;
  }
  if ( f.a > 0.25 && calm > 0.01 ) {
    // the wind has carried sand over the slabs: closed patches with a drawn rim
    float hill = texture2D( tInkNoise, p * 0.028 + 0.13 ).a * 0.62 + texture2D( tInkNoise, p * 0.09 ).b * 0.38 + ( n - 0.5 ) * 0.07;
    float at = 0.56 - 0.2 * smoothstep( 0.45, 0.7, f.a );
    float hw = fwidth( hill ) + 1e-5;
    float body = smoothstep( at - hw, at + hw, hill );
    float only = calm * ( 1.0 - smoothstep( 0.62, 0.8, f.a ) );
    o = over( o, day * uSand, body * only * 0.96 );
    o = over( o, pen, ( 1.0 - smoothstep( hw * 0.9, hw * 1.9, abs( hill - at ) ) ) * only * 0.26 );
    o = over( o, day * uSand * 1.08, ( 1.0 - smoothstep( hw * 1.0, hw * 2.2, abs( hill - at - hw * 4.0 ) ) ) * only * 0.4 );
    sand = max( sand * 0.4, max( smoothstep( 0.62, 0.8, f.a ), body ) );
  }
  if ( sand * calm > 0.01 ) {
    float bend = ( texture2D( tInkNoise, p * 0.043 ).b - 0.5 ) * 3.2 + ( n - 0.5 ) * 0.5;
    float a = dot( p, uRoom.zw );
    float b = dot( p, vec2( - uRoom.w, uRoom.z ) );
    // the wind draws along the feet of the dunes; the middle, where people fight, stays smooth
    float rim = smoothstep( 0.86, 0.98, f.a );
    float patches = smoothstep( 0.4, 0.62, texture2D( tInkNoise, p * 0.021 + 0.4 ).a - ( 1.0 - rim ) * 0.13 );
    patches *= 0.36 + 0.64 * rim;
    float rp = lines( a * 2.4 + bend, b, 0.14, 0.4 ) * patches;
    float rl = lines( a * 2.4 + bend + 0.2, b, 0.08, 0.44 ) * patches;
    o = over( o, day * vec3( 0.9, 0.78, 0.58 ), rl * sand * calm * 0.22 );
    o = over( o, pen, rp * sand * calm * 0.32 );
  }
  // ── mirror glass: sand that lightning or the black sun has melted ──
  float g = smoothstep( 0.44, 0.5, f.g + ( n - 0.5 ) * 0.2 );
  if ( g > 0.01 ) {
    vec3 c = cells( p * 0.52 + ( n2 - 0.5 ) * 0.4 );
    float crack = 1.0 - smoothstep( 0.012, 0.03, c.x );
    vec3 col = ( uAmb * 0.55 + uKey * 0.1 ) * mix( vec3( 0.62, 0.52, 0.34 ), vec3( 0.36, 0.46, 0.46 ), c.y );
    col *= 0.7 + 0.5 * c.y;
    // drawn reflexes: slanted strokes that slide with the eye
    vec3 V = normalize( cameraPosition - vWorld );
    float sl = lines( ( p.x + p.y * 0.55 ) * 1.9 + V.x * 5.0 + c.y * 4.0, p.y - p.x, 0.12, 0.62 );
    col += day * vec3( 0.9, 0.86, 0.68 ) * sl * 0.42;
    vec2 m = eclipseMirror( vWorld, 0.012 );
    col = mix( col, uInk * 0.5, m.x );
    col += uCorona.rgb * m.y * 0.9;
    // whoever stands on it stands on his head below
    for ( int i = 0; i < 2; i ++ ) if ( uHero[ i ].w > 0.0 ) {
      vec2 h = p - uHero[ i ].xy;
      h.x += ( n - 0.5 ) * 0.12;
      float body = max( 1.0 - smoothstep( 0.3, 0.36, length( vec2( h.x, ( h.y - 0.75 ) * 0.42 ) ) ), 1.0 - smoothstep( 0.2, 0.25, length( vec2( h.x, h.y - 1.62 ) ) ) );
      col = mix( col, uInk * 0.8, body * 0.62 * step( 0.12, c.x + 0.09 ) );
    }
    col += uGlowA * crack * 0.42;
    float edge = edgeLine( f.g + ( n - 0.5 ) * 0.2, 0.47, 1.6 );
    o = over( o, col + glow * 0.3, g * 0.93 );
    o = over( o, day * vec3( 1.0, 0.92, 0.7 ), edgeLine( f.g + ( n - 0.5 ) * 0.2, 0.55, 1.4 ) * 0.8 );
    o = over( o, pen, edge * 0.9 );
  }
  // ── shards ──
  float k = 0.0;
  for ( int i = 0; i < ${SHARDS}; i ++ ) if ( uShard[ i ].z > 0.0 ) k = max( k, 1.25 * ( 1.0 - distance( p, uShard[ i ].xy ) / ( uShard[ i ].z + 0.4 ) ) );
  k = min( 1.0, k * 1.6 );
  if ( k > 0.02 ) {
    vec3 c = cells( p * 2.3 + n * 0.4 );
    float there = step( 1.0 - k * 1.1 + ( n2 - 0.5 ) * 0.4, c.y * 0.9 + 0.1 );
    float bodyS = smoothstep( 0.1, 0.13, c.x ) * there;
    float rimS = smoothstep( 0.03, 0.06, c.x ) * there * ( 1.0 - bodyS );
    vec3 V = normalize( cameraPosition - vWorld );
    float ang = fract( c.y * 7.3 + V.x * 0.8 + V.z * 0.5 + p.x * 0.05 );
    float tw = smoothstep( 0.86, 0.93, fract( ang + uTime * 0.04 * ( 0.5 + c.y ) ) );
    vec3 col = day * mix( vec3( 0.46, 0.38, 0.24 ), vec3( 0.98, 0.86, 0.56 ), step( 0.45, fract( c.y * 5.7 ) ) * 0.7 + 0.2 * fract( c.y * 11.0 ) );
    col += ( uKey * 0.9 + uGlowA * 0.5 ) * tw;
    o = over( o, day * vec3( 0.32, 0.3, 0.26 ), smoothstep( 0.0, 0.25, k ) * 0.3 );
    o = over( o, col, bodyS * 0.95 );
    o = over( o, pen, rimS * 0.9 );
  }
  // ── quicksand ──
  float q = f.r;
  float qs = q + ( n - 0.5 ) * 0.2;
  float body = smoothstep( 0.42, 0.47, qs );
  if ( qs > 0.3 ) {
    vec2 c = p;
    float best = 1e3;
    float R = 1.0;
    for ( int i = 0; i < ${POOLS}; i ++ ) if ( uPool[ i ].z > 0.0 ) {
      float d = distance( p, uPool[ i ].xy ) / uPool[ i ].z;
      if ( d < best ) { best = d; c = uPool[ i ].xy; R = uPool[ i ].z; }
    }
    vec2 r = p - c;
    float l = length( r ) / R + ( n - 0.5 ) * 0.12;
    float a = atan( r.y, r.x ) / 6.2832;
    float t = uTime * 0.05;
    // terraces that sink towards the middle, each one a tone darker
    float turn = a + log( l + 0.12 ) * 0.55 + t;
    float terr = fract( turn * 3.0 );
    float step3 = floor( clamp( l, 0.0, 0.999 ) * 4.0 + terr * 0.8 ) / 4.8;
    vec3 col = day * mix( vec3( 0.2, 0.13, 0.08 ), vec3( 0.54, 0.4, 0.22 ), smoothstep( 0.0, 0.9, step3 ) );
    float sp = 1.0 - smoothstep( 0.05, 0.12, abs( terr - 0.5 ) * smoothstep( 0.0, 0.2, l ) );
    float fine = lines( turn * 14.0, l * 9.0 - t * 30.0, 0.24, 0.42 );
    col = mix( col, pen, max( sp * 0.8, fine * 0.5 ) );
    float hi = 1.0 - smoothstep( 0.02, 0.06, abs( fract( turn * 3.0 + 0.09 ) - 0.5 ) );
    col = mix( col, day * vec3( 0.86, 0.68, 0.42 ), hi * 0.7 * smoothstep( 0.12, 0.3, l ) );
    float hole = 1.0 - smoothstep( 0.1, 0.13, l );
    col = mix( col, day * vec3( 0.13, 0.08, 0.06 ), hole );
    o = over( o, col, body * 0.95 );
    o = over( o, day * vec3( 0.95, 0.8, 0.54 ), edgeLine( qs, 0.53, 1.8 ) * 0.8 * body );
    o = over( o, pen, edgeLine( qs, 0.44, 1.8 ) * 0.8 );
  }
  // ── the glass dome under the rotunda ──
  if ( uDome.z > 0.05 ) {
    vec2 r = p - uDome.xy;
    float l = length( r );
    float edge = uDome.z + ( n - 0.5 ) * 0.9 + ( n2 - 0.5 ) * 0.8;
    float in1 = 1.0 - smoothstep( - 0.04, 0.04, l - edge );
    if ( in1 > 0.0 ) {
      vec3 V = normalize( cameraPosition - vWorld );
      // two storeys below: galleries of the archive, seen through the panes
      vec2 deepP = r - V.xz / V.y * 5.0;
      float dl = length( deepP );
      float da = atan( deepP.y, deepP.x );
      float shelves = step( 0.5, fract( da * 7.64 ) ) * smoothstep( 0.2, 0.26, fract( dl * 0.42 ) );
      vec3 deep = uGlowA * ( 0.12 + 0.3 * shelves * smoothstep( 7.0, 1.0, dl ) + 0.8 * exp( - dl * dl * 0.18 ) );
      float a = atan( r.y, r.x );
      float rib = min( abs( fract( a * 1.90986 ) - 0.5 ) * l * 0.52, 9.0 );
      float hoop = abs( fract( l * 0.42 + 0.2 ) - 0.5 ) / 0.42;
      float metal = 1.0 - smoothstep( 0.05, 0.07, min( rib, hoop ) );
      float metalInk = 1.0 - smoothstep( 0.08, 0.1, min( rib, hoop ) );
      vec3 col = deep + uAmb * 0.08;
      float gl = lines( ( p.x + p.y * 0.6 ) * 1.1 + V.x * 6.0, p.y, 0.12, 0.55 );
      col += ( uAmb * 0.5 + uKey * 0.2 ) * gl * 0.4;
      vec2 m = eclipseMirror( vWorld, 0.01 );
      col = mix( col, uInk * 0.4, m.x * 0.8 );
      col += uCorona.rgb * m.y * 0.7;
      col = mix( col, uInk, metalInk * 0.9 );
      col = mix( col, day * vec3( 0.52, 0.37, 0.17 ), metal );
      o = over( o, col, in1 );
    }
    float rimd = abs( l - edge );
    float fall = lines( atan( r.y, r.x ) * 26.0, l * 2.0 - uTime * 0.8, 0.5, 0.4 ) * step( l, edge ) * ( 1.0 - smoothstep( 0.0, 0.9, edge - l ) );
    o = over( o, day * vec3( 0.86, 0.7, 0.44 ), fall * 0.8 );
    o = over( o, pen, 1.0 - smoothstep( 0.04, 0.08, rimd ) );
  }
  // ── the vortex ──
  if ( vort > 0.01 ) {
    float a = atan( vq.y, vq.x ) / 6.2832;
    float turn = a + log( vl + 0.6 ) * 0.62 + uTime * 0.09;
    float arm = fract( turn * 5.0 );
    float dark = smoothstep( 0.32, 0.4, arm + ( n - 0.5 ) * 0.16 ) * ( 1.0 - smoothstep( 0.72, 0.76, arm + ( n - 0.5 ) * 0.1 ) );
    float fine = lines( turn * 40.0, vl * 2.2 + uTime * 1.2, 0.26, 0.4 );
    float ridge = 1.0 - smoothstep( 0.012, 0.035, abs( arm - 0.74 ) );
    float light1 = 1.0 - smoothstep( 0.02, 0.05, abs( arm - 0.8 ) );
    o = over( o, day * vec3( 0.4, 0.27, 0.15 ), dark * vort * 0.62 );
    o = over( o, day * vec3( 0.98, 0.8, 0.52 ), light1 * vort * 0.7 );
    o = over( o, pen, max( fine * 0.5, ridge * 0.85 ) * vort );
    float maw = 1.0 - smoothstep( 3.2, 5.2, vl + ( n - 0.5 ) * 0.8 );
    o = over( o, day * vec3( 0.16, 0.09, 0.06 ), maw * vort * 0.8 );
  }
  // ── the sundial: the black sun as a clock that has only one hour left ──
  if ( uDial.z > 0.0 ) {
    vec2 r = p - uDial.xy;
    float l = length( r ) / uDial.z;
    if ( l < 1.12 ) {
      float worn = smoothstep( 0.3, 0.44, texture2D( tInkNoise, p * 0.11 + 0.7 ).r );
      float a = atan( r.y, r.x );
      float px = fwidth( l ) * 1.2;
      float ring = 0.0;
      ring = max( ring, 1.0 - smoothstep( 0.010, 0.010 + px, abs( l - 1.0 ) ) );
      ring = max( ring, 1.0 - smoothstep( 0.006, 0.006 + px, abs( l - 0.93 ) ) );
      ring = max( ring, 1.0 - smoothstep( 0.008, 0.008 + px, abs( l - 0.62 ) ) );
      float hour = abs( fract( a * 1.90986 + 0.5 ) - 0.5 ) * 0.5236 * l;
      float quarter = abs( fract( a * 7.63944 + 0.5 ) - 0.5 ) * 0.1309 * l;
      ring = max( ring, ( 1.0 - smoothstep( 0.012 * ( 1.5 - l ), 0.012 * ( 1.5 - l ) + px, hour ) ) * step( 0.62, l ) * step( l, 0.93 ) );
      ring = max( ring, ( 1.0 - smoothstep( 0.004, 0.004 + px, quarter ) ) * step( 0.93, l ) * step( l, 1.0 ) );
      o = over( o, pen, ring * 0.75 * worn );
      // hour gems: inlaid brass, most of them lost
      float hid = floor( a * 1.90986 + 0.5 );
      vec2 gc = vec2( cos( hid / 1.90986 ), sin( hid / 1.90986 ) ) * 0.78 * uDial.z;
      float gd = length( r - gc ) / uDial.z;
      o = over( o, day * vec3( 0.74, 0.52, 0.22 ), ( 1.0 - smoothstep( 0.05, 0.05 + px, gd ) ) * step( 0.36, hash21( vec2( hid, 3.0 ) ) ) );
      o = over( o, pen, ( 1.0 - smoothstep( 0.008, 0.008 + px, abs( gd - 0.052 ) ) ) * 0.9 );
      // disc and corona, the gnomon's shadow points away from the light
      float ray = texture2D( tInkNoise, vec2( a * 0.955, 0.37 ) ).r;
      float cor = ( 1.0 - smoothstep( 0.3, 0.3 + 0.26 * ray * ray + 0.02, l ) );
      o = over( o, uCorona.rgb * ( 0.5 + 0.4 * lit ), cor * 0.9 * worn );
      vec2 sd = normalize( - uEclipseDirW.xz ); // away from the light
      float along = dot( r, sd ) / uDial.z;
      float side = abs( dot( r, vec2( - sd.y, sd.x ) ) ) / uDial.z;
      float hand = ( 1.0 - smoothstep( 0.0, px * 1.4, side - 0.05 * ( 1.02 - along ) ) ) * step( 0.0, along ) * step( along, 1.02 );
      o = over( o, pen, hand * 0.55 );
      // a disc of dark bronze let into the floor, never a hole: turned grooves, a lit crescent, sand blown over it
      float disc = 1.0 - smoothstep( 0.27, 0.27 + px, l );
      vec3 bronze = day * mix( vec3( 0.34, 0.25, 0.22 ), vec3( 0.45, 0.33, 0.24 ), step( 0.5, fract( l * 26.0 ) ) );
      float cres = smoothstep( 0.0, px * 1.5, length( r / uDial.z - sd * 0.075 ) - 0.225 );
      bronze = mix( bronze, day * vec3( 0.88, 0.66, 0.34 ), cres );
      o = over( o, bronze, disc );
      o = over( o, pen, 1.0 - smoothstep( 0.008, 0.008 + px, abs( l - 0.272 ) ) );
      float blown = smoothstep( 0.5, 0.53, texture2D( tInkNoise, p * 0.055 + 0.31 ).a + ( n - 0.5 ) * 0.12 );
      o = over( o, day * uSand, blown * ( 1.0 - smoothstep( 0.8, 1.1, l ) ) * 0.8 );
    }
  }
  // ── shade of the dunes on everything ──
  if ( sh > 0.01 ) {
    float hs = lines( ( p.x * 0.86 - p.y * 0.5 ) * 5.4 + ( n - 0.5 ) * 0.5, p.y, 0.26, 0.36 );
    o = over( o, uInk * 1.6 + uAmb * 0.09, sh * 0.34 );
    o = over( o, pen, hs * sh * 0.4 );
    o = over( o, pen, edgeLine( f.b + ( n - 0.5 ) * 0.1, 0.5, 1.3 ) * 0.4 );
  }
  if ( o.a < 0.004 ) discard;
  gl_FragColor = vec4( o.rgb, o.a );
  #include <fog_fragment>
}`;

const RES = 2;
export interface SkinInput {
  /** Loose sand 0..1 per tile (ripples). */
  loose(x: number, y: number, tile: number): number;
  /** Shadow of the dunes 0..1 at a point. */
  shade?: (x: number, y: number) => number;
  wind: number;
  sand: number;
  dial: { x: number; y: number; r: number } | null;
}

export class Skin {
  readonly mesh: Mesh;
  readonly dome = new Vector4(0, 0, 0, 0);
  readonly vortex = new Vector4(0, 0, 0, 18);
  readonly isles: Vector4[] = Array.from({ length: 6 }, () => new Vector4());
  private readonly pools: Vector4[] = Array.from({ length: POOLS }, () => new Vector4());
  private readonly data: Uint8Array;
  private readonly tex: DataTexture;
  private readonly mat: ShaderMaterial;
  private readonly tiles: Uint8Array;
  private readonly w: number;
  private readonly h: number;
  private readonly shards: Vector4[] = Array.from({ length: SHARDS }, () => new Vector4());
  private readonly shardOf = new Map<number, { v: Vector4; r: number }>();

  constructor(l: RoomLayout, light: WaterLight, private readonly input: SkinInput) {
    this.w = l.w * RES;
    this.h = l.h * RES;
    this.tiles = new Uint8Array(l.tiles);
    this.data = new Uint8Array(this.w * this.h * 4);
    this.tex = new DataTexture(this.data, this.w, this.h, RGBAFormat, UnsignedByteType);
    this.tex.minFilter = LinearFilter;
    this.tex.magFilter = LinearFilter;
    this.tex.wrapS = ClampToEdgeWrapping;
    this.tex.wrapT = ClampToEdgeWrapping;
    this.tex.name = 'vw.skin.field';
    let k = 0;
    let n = 0;
    for (const hz of l.hazards) {
      if (hz.def === 'hz_quicksand' && k < POOLS) this.pools[k++]?.set(hz.x, hz.y, Math.max(1, hz.r), 0);
      const v = this.shards[n];
      if (hz.def !== 'hz_glass_shards' || !v) continue;
      n++;
      const r = hz.shape === 'rect' ? Math.max(hz.r, hz.h ?? hz.r) : hz.r;
      v.set(hz.x, hz.y, r, 0);
      this.shardOf.set(hz.id, { v, r });
    }
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const px = (x + 0.5) / RES;
      const py = (y + 0.5) / RES;
      this.data[(y * this.w + x) * 4 + 2] = Math.round(255 * Math.max(0, Math.min(1, input.shade ? input.shade(px, py) : 0)));
    }
    this.write(0, 0, this.w, this.h);
    const pos: number[] = [];
    const solid = (x: number, y: number): boolean => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const cx = x + dx;
        const cy = y + dy;
        if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) continue;
        const t = l.tiles[cy * l.w + cx];
        if (t !== Tile.Wall && t !== Tile.Void && t !== Tile.Pit) return true;
      }
      return false;
    };
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; ) {
      const pit = l.tiles[y * l.w + x] === Tile.Pit;
      if (pit || !solid(x, y)) {
        x++;
        continue;
      }
      let e = x + 1;
      while (e < l.w && l.tiles[y * l.w + e] !== Tile.Pit && solid(e, y)) e++;
      pos.push(x, 0, y, x, 0, y + 1, e, 0, y + 1, x, 0, y, e, 0, y + 1, e, 0, y);
      x = e;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.computeBoundingSphere();
    const d = input.dial;
    this.mat = liquidMaterial(FRAG, light, {
      tField: { value: this.tex },
      uRoom: { value: new Vector4(1 / l.w, 1 / l.h, Math.cos(input.wind), Math.sin(input.wind)) },
      uPool: { value: this.pools },
      uShard: { value: this.shards },
      uDial: { value: new Vector4(d?.x ?? 0, d?.y ?? 0, d?.r ?? 0, 0) },
      uDome: { value: this.dome },
      uVortex: { value: this.vortex },
      uIsle: { value: this.isles },
      uSand: { value: new Color(input.sand) },
    }, true);
    this.mesh = new Mesh(g, this.mat);
    this.mesh.position.y = 0.012;
    this.mesh.renderOrder = -1;
    this.mesh.name = 'vw.skin';
  }

  private at(x: number, y: number): number {
    const W = this.w / RES;
    if (x < 0 || y < 0 || x >= W || y >= this.h / RES) return Tile.Wall;
    return this.tiles[y * W + x] as number;
  }
  /** Field values of a window: a tile class blurred over half a metre. */
  private write(x0: number, y0: number, x1: number, y1: number): void {
    const { data, w, h, input } = this;
    for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
      const px = (x + 0.5) / RES;
      const py = (y + 0.5) / RES;
      let q = 0;
      let g = 0;
      let a = 0;
      for (let k = 0; k < 9; k++) {
        const cx = Math.floor(px + ((k % 3) - 1) * 0.5);
        const cy = Math.floor(py + (Math.floor(k / 3) - 1) * 0.5);
        const t = this.at(cx, cy);
        const m = k === 4 ? 0.2 : 0.1;
        if (t === Tile.Sand) q += m;
        if (t === Tile.Ice) g += m;
        a += m * input.loose(cx, cy, t);
      }
      const o = (y * w + x) * 4;
      data[o] = Math.round(255 * q);
      data[o + 1] = Math.round(255 * g);
      data[o + 3] = Math.round(255 * a);
    }
    this.tex.needsUpdate = true;
  }
  setTile(index: number, tile: number): void {
    if (this.tiles[index] === tile) return;
    this.tiles[index] = tile;
    const W = this.w / RES;
    const x = index % W;
    const y = Math.floor(index / W);
    this.write(x * RES - 2, y * RES - 2, (x + 1) * RES + 2, (y + 1) * RES + 2);
  }
  /** A shard field breaks open or is trodden into the sand. */
  setShards(id: number, on: boolean): void {
    const s = this.shardOf.get(id);
    if (s) s.v.z = on ? s.r : 0;
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.tex.dispose();
  }
}
