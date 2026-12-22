/**
 * Shader of the frost layer (layer.ts): chasms with real depth, sheets of clear ice, webs of cracks, growing rime.
 *
 * A chasm is not a hole in a mesh: the view ray is followed below the ground through the same field that shapes the
 * edge, so its walls lean, step and turn with the outline and shift against each other when the picture moves. The
 * drawing stays a plate — two flat bands of light, inked strata, snow on every ledge, one contour at the rim.
 */
export const LAYER_VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4( position, 1.0 );
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

export const LAYER_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D tInkNoise;
uniform sampler2D tLightMap;
uniform sampler2D tField;   // r chasm, g ice, b cracks, a rime
uniform vec4 uLightMapXf;
uniform vec4 uRoom;         // 1/w, 1/h, w, h
uniform vec4 uDepth;        // depth (m), 1 = glacier walls / 0 = rock, 1 = mist at the bottom, light of the mist
uniform vec4 uDetail;
uniform vec3 uInk;
uniform vec3 uGlowB;
uniform vec3 uEclipseDirW;
uniform float uTime;
varying vec3 vWorld;

const vec3 SNOW = vec3( 0.62, 0.74, 0.84 );
const vec3 ICE_TOP = vec3( 0.34, 0.60, 0.74 );
const vec3 ICE_MID = vec3( 0.075, 0.205, 0.33 );
const vec3 ICE_DEEP = vec3( 0.026, 0.052, 0.108 );
const vec3 ROCK = vec3( 0.092, 0.115, 0.155 );
const vec3 ROCK_DARK = vec3( 0.038, 0.05, 0.076 );
// (violet, not blue: blue is ice and can be walked on)
const vec3 MIST = vec3( 0.15, 0.172, 0.262 );
const vec3 GLOW = vec3( 0.42, 0.74, 1.0 );

vec4 noise( vec2 p ) { return texture2D( tInkNoise, p ); }
vec4 field( vec2 p ) { return texture2D( tField, p * uRoom.xy ); }
float inkEdge( float v, float at, float px ) { float w = fwidth( v ) * px + 0.0015; return 1.0 - smoothstep( w * 0.45, w * 1.35, abs( v - at ) ); }
float lineOf( float u, float width ) { float f = abs( fract( u ) - 0.5 ) * 2.0; float w = fwidth( u ) * 2.0; return 1.0 - smoothstep( width, width + w, f ); }

/** Openness at a point below the ground: > 0 = air. The wall steps back and forth in ledges. */
float air( vec2 q, float d ) {
  float edge = field( q ).r;
  vec4 n = noise( q * 0.17 );
  float ragged = ( n.b - 0.5 ) * 0.34 + ( noise( q * 0.43 + d * 0.03 ).r - 0.5 ) * 0.12;
  float ledge = ( fract( d * 0.62 + n.r * 0.7 ) - 0.5 ) * 0.075 * step( 0.05, d );
  return edge + ragged * smoothstep( 0.0, 0.5, edge ) * 0.8 - 0.5 - d * 0.03 + ledge;
}
/** Net of cracks: thin where two noises cross. */
float web( vec2 p, float s ) {
  float a = abs( noise( p * 0.13 * s + 0.13 ).b - noise( p.yx * 0.117 * s + 0.57 ).b );
  float b = abs( noise( p * 0.23 * s + 0.41 ).b - noise( p.yx * 0.21 * s + 0.21 ).b );
  return min( a, b * 1.35 );
}

/** Fractures: borders of a cracked plate. x = distance to the nearest one, y = random number of the piece. */
vec2 plates( vec2 p, float s ) {
  p = p * s + ( noise( p * 0.11 ).rb - 0.5 ) * 0.34;
  vec2 c = floor( p );
  vec2 f = p - c;
  float a = 9.0;
  float b = 9.0;
  float id = 0.0;
  for ( int j = - 1; j <= 1; j ++ ) for ( int i = - 1; i <= 1; i ++ ) {
    vec2 g = vec2( float( i ), float( j ) );
    vec3 h = fract( sin( vec3( dot( c + g, vec2( 127.1, 311.7 ) ), dot( c + g, vec2( 269.5, 183.3 ) ), dot( c + g, vec2( 419.2, 371.9 ) ) ) ) * 43758.5453 );
    vec2 q = g + h.xy - f;
    float d = dot( q, q );
    if ( d < a ) { b = a; a = d; id = h.z; } else if ( d < b ) b = d;
  }
  return vec2( ( sqrt( b ) - sqrt( a ) ) / s, id );
}

void main() {
  vec2 p = vWorld.xz;
  vec4 f = field( p );
  vec4 lm = texture2D( tLightMap, clamp( p * uLightMapXf.xy + uLightMapXf.zw, 0.0, 1.0 ) );
  vec3 ray = normalize( vWorld - cameraPosition );
  vec2 slope = ray.xz / max( 0.2, - ray.y );   // ground metres per metre of depth
  float lit = mix( 0.62, 1.12, smoothstep( 0.2, 0.62, lm.r ) );
  // the light map ends with the room: its last texels must not run out over the drop as stripes
  vec2 rim2 = min( p, uRoom.zw - p );
  lit = mix( 0.8, lit, smoothstep( - 0.2, 2.0, min( rim2.x, rim2.y ) ) );
  vec3 warm = uGlowB * lm.b;
  vec3 col = vec3( 0.0 );
  float a = 0.0;
  vec4 nz = noise( p * 0.13 );
  float fine = noise( p * 0.37 ).r;

  float open = air( p, 0.0 );
  if ( open > 0.0 ) {
    // ── the chasm ──
    float D = uDepth.x;
    int N = uDetail.x > 0.5 ? 13 : 8;
    float lo = 0.0;
    float hi = D;
    bool hit = false;
    for ( int i = 1; i <= 13; i ++ ) {
      if ( i > N ) break;
      float u = float( i ) / float( N );
      float d = D * u * ( 0.35 + 0.65 * u );
      if ( air( p + slope * d, d ) < 0.0 ) { hi = d; hit = true; break; }
      lo = d;
    }
    vec2 q = p + slope * D;
    float d = D;
    if ( hit ) {
      for ( int i = 0; i < 5; i ++ ) { float m = 0.5 * ( lo + hi ); if ( air( p + slope * m, m ) < 0.0 ) hi = m; else lo = m; }
      d = hi;
      q = p + slope * d;
      float e = 0.22;
      vec2 g = vec2( field( q + vec2( e, 0.0 ) ).r - field( q - vec2( e, 0.0 ) ).r, field( q + vec2( 0.0, e ) ).r - field( q - vec2( 0.0, e ) ).r );
      vec2 n2 = normalize( g + vec2( 1e-4, 2e-4 ) );
      vec2 t2 = vec2( - n2.y, n2.x );
      float u = dot( q, t2 );
      // facets: the wall is broken along steep planes
      vec4 fc = noise( vec2( u * 0.21, d * 0.045 ) );
      float turn = ( step( 0.5, fc.r ) - 0.5 ) * 1.1 + ( step( 0.46, fc.b ) - 0.5 ) * 0.7;
      vec3 n = normalize( vec3( n2 + t2 * turn, 0.3 ).xzy );
      float sun = dot( n, uEclipseDirW );
      // the sun stands low: only the upper part of the wall that faces it is lit, with a hard line of shadow
      vec2 up = uEclipseDirW.xz / uEclipseDirW.y;
      float clear = field( q + up * d ).r;
      float light = smoothstep( 0.18, 0.2, sun ) * smoothstep( 0.47, 0.5, clear + 0.06 * fc.g ) * ( 1.0 - smoothstep( 0.5, 0.8, d / D ) );
      float band = light * 0.62 + 0.38 * smoothstep( - 0.05, - 0.02, sun );
            float steps = d + ( fc.b - 0.5 ) * 1.1 + ( noise( vec2( u * 0.06, 0.3 ) ).r - 0.5 ) * 1.3;
      if ( uDepth.y > 0.5 ) {
        // glacier: light sinks into it — pale rim, blue heart, night below
        vec3 c = mix( ICE_TOP, ICE_MID, smoothstep( 0.15, 1.1, d + ( fc.r - 0.5 ) * 0.9 ) );
        c = mix( c, ICE_DEEP, smoothstep( 0.9, 3.2, d ) );
        c *= mix( 0.6, 1.35, band );
        // yearly layers, a few steep fractures
        c = mix( c, ICE_DEEP, 0.45 * lineOf( steps * 0.9, 0.035 ) * ( 1.0 - smoothstep( 1.4, 3.0, d ) ) );
        c = mix( c, ICE_TOP * 1.25, 0.8 * lineOf( u * 0.34 + fc.b * 0.9 + d * 0.07, 0.012 ) * ( 1.0 - smoothstep( 0.8, 2.2, d ) ) );
        col = c;
      } else {
        vec3 c = mix( ROCK_DARK, ROCK * 1.75, band ) * ( 0.8 + 0.4 * step( 0.5, fc.g ) );
        // strata: an inked joint, snow on the ledge above it
        float s = fract( steps * 0.78 );
        c = mix( c, uInk, 0.75 * lineOf( steps * 0.78 + 0.47, 0.05 ) );
        c = mix( c, uInk, 0.35 * lineOf( u * 1.9 + fc.r * 2.0 + d * 0.5, 0.12 ) * ( 1.0 - band ) );
        float ledge = smoothstep( 0.0, 0.03, s ) * ( 1.0 - smoothstep( 0.15, 0.19, s + ( fine - 0.5 ) * 0.22 ) ) * smoothstep( 0.4, 0.44, noise( vec2( u * 0.16, floor( steps * 0.78 ) * 0.37 ) ).r );
        c = mix( c, SNOW * mix( 0.5, 0.95, band ), ledge );
        // frozen seepage
        float seep = smoothstep( 0.63, 0.65, noise( vec2( u * 0.12, d * 0.012 + 0.7 ) ).b );
        c = mix( c, mix( ICE_MID, ICE_TOP, band ), seep * 0.85 );
        col = c * ( 1.0 - 0.62 * smoothstep( 0.8, 4.5, d ) );
      }
      // cornice: the snow of the ground hangs over the edge
      float lip = 1.0 - smoothstep( 0.16, 0.2, d + ( fc.r - 0.5 ) * 0.22 );
      col = mix( col, SNOW * mix( 0.72, 1.05, band ), lip );
      col = mix( col, uInk, 0.55 * inkEdge( d + ( fc.r - 0.5 ) * 0.22, 0.24, 1.2 ) );
    } else {
      col = uDepth.y > 0.5 ? ICE_DEEP * 0.92 : ROCK_DARK * 0.9;
    }
    // ── mist: two banks that drift against each other, drawn with long strokes ──
    if ( uDepth.z > 0.0 ) {
      vec2 m1 = p + slope * D * 0.62;
      vec2 m2 = p + slope * D * 0.95;
      float b1 = noise( m1 * 0.021 + vec2( uTime * 0.0022, uTime * 0.0008 ) ).r * 0.7 + noise( m1 * 0.063 - vec2( uTime * 0.003, 0.0 ) ).b * 0.3;
      float b2 = noise( m2 * 0.016 - vec2( uTime * 0.0014, 0.0 ) + 0.4 ).b * 0.7 + noise( m2 * 0.05 + vec2( uTime * 0.002, 0.0 ) ).r * 0.3;
      float h2 = smoothstep( 0.55, 1.0, d / D );
      vec3 floorMist = mix( MIST * 0.42, MIST * 0.72, smoothstep( 0.46, 0.5, b2 ) );
      floorMist = mix( floorMist, MIST * 1.02, smoothstep( 0.585, 0.615, b2 ) );
      floorMist = mix( floorMist, uInk * 1.6, 0.35 * inkEdge( b2, 0.48, 1.1 ) );
      col = mix( col, floorMist * uDepth.w, h2 * uDepth.z );
      float top = smoothstep( 0.565, 0.59, b1 ) * smoothstep( 0.3, 0.62, d / D ) * uDepth.z;
      vec3 bank = mix( MIST * 0.9, MIST * 1.22, smoothstep( 0.64, 0.66, b1 ) ) * uDepth.w;
      col = mix( col, bank, top * 0.8 );
      col = mix( col, uInk * 1.4, 0.3 * inkEdge( b1, 0.575, 1.2 ) * step( 0.55, d / D ) * uDepth.z );
    }
    col = col * lit + col * warm * 0.4;
    // the plate throws its shadow into the depth: a dark seam under the edge says "below", nothing else on the floor does
    col *= mix( 0.45, 1.0, smoothstep( 0.04, 0.42, open ) );
    // contour of the rim
    col = mix( col, uInk, 0.85 * inkEdge( open, 0.0, 2.2 ) );
    a = 1.0;
  } else {
    // ── sheet of clear ice ──
    float w = f.g + ( ( nz.b - 0.5 ) * 0.62 + ( noise( p * 0.055 ).r - 0.5 ) * 0.4 ) * smoothstep( 0.0, 0.3, f.g ) + ( fine - 0.5 ) * 0.1;
    if ( w > 0.42 ) {
      float body = smoothstep( 0.52, 0.54, w );
      vec2 q2 = p + slope * 0.95;
      float depth = noise( q2 * 0.045 ).r * 0.65 + noise( q2 * 0.11 ).b * 0.35;
      vec3 c = mix( vec3( 0.04, 0.135, 0.19 ), vec3( 0.075, 0.225, 0.3 ), smoothstep( 0.42, 0.46, depth ) );
      c = mix( c, vec3( 0.125, 0.315, 0.4 ), smoothstep( 0.585, 0.61, depth ) );
      // fractures: a deep dim net, a fine white one at the surface that only runs here and there
      vec2 low = plates( q2, 0.36 );
      vec2 top = plates( p + 17.0, 0.21 );
      c *= 0.88 + 0.24 * low.y;
      c = mix( c, vec3( 0.2, 0.43, 0.56 ), 0.6 * ( 1.0 - smoothstep( 0.05, 0.075, low.x ) ) );
      float run = noise( p * 0.047 + 0.3 ).b + ( fine - 0.5 ) * 0.25;
      float white = 1.0 - smoothstep( 0.02, 0.034, top.x + 0.05 * smoothstep( 0.5, 0.36, run ) );
      float shade = ( 1.0 - smoothstep( 0.035, 0.06, top.x + 0.06 * smoothstep( 0.5, 0.36, run ) ) );
      c = mix( c, ICE_MID * 0.8, shade * 0.6 );
      c = mix( c, SNOW * 0.9, white * 0.6 );
      // blown snow lies in tongues on it
      float drift = noise( vec2( p.x * 0.05 + p.y * 0.02, p.y * 0.16 ) + 0.2 ).r * 0.7 + fine * 0.3;
      c = mix( c, SNOW * 0.6, 0.4 * smoothstep( 0.6, 0.66, drift ) );
      // the black sun stands in it, its crown broken into rays
      vec3 V = - ray;
      float bend = ( noise( p * 0.09 ).r - 0.5 ) * 0.05;
      vec3 R = normalize( vec3( - V.x + bend, V.y, - V.z + bend ) );
      vec3 E = uEclipseDirW;
      float ad = acos( clamp( dot( R, E ), - 1.0, 1.0 ) );
      vec3 sx = normalize( cross( E, vec3( 0.0, 1.0, 0.0 ) ) );
      vec3 sy = cross( sx, E );
      float an = atan( dot( R, sy ), dot( R, sx ) );
      float rays = smoothstep( 0.86, 0.98, abs( cos( an * 3.5 + 0.7 ) ) + ( fine - 0.5 ) * 0.1 );
      float halo = ( 1.0 - smoothstep( 0.05, 0.05 + 0.16 * rays + 0.012, ad ) );
      c += vec3( 0.75, 0.9, 1.0 ) * halo * ( 0.1 + 0.3 * rays * ( 1.0 - smoothstep( 0.06, 0.2, ad ) ) );
      c = mix( c, c * 0.42, 1.0 - smoothstep( 0.05, 0.053, ad ) );
      c += vec3( 0.42, 0.5, 0.56 ) * ( 1.0 - smoothstep( 0.0015, 0.0045, abs( ad - 0.055 ) ) );
      // long glints run with the picture
      float gl = smoothstep( 0.68, 0.7, noise( ( p + slope * 2.6 ) * vec2( 0.035, 0.11 ) ).b );
      c += vec3( 0.1, 0.16, 0.2 ) * gl;
      c = c * lit + ( c + 0.12 ) * warm * 0.9;
      // shore: rim of white ice, inked
      float rim = body * ( 1.0 - smoothstep( 0.585, 0.605, w ) );
      c = mix( c, SNOW * 0.95 * lit, rim * 0.9 );
      col = mix( SNOW * 0.8 * lit, c, body );
      a = max( smoothstep( 0.42, 0.5, w ) * 0.25, body * 0.93 );
      float ink = inkEdge( w, 0.53, 1.6 );
      col = mix( col, uInk, ink * 0.8 );
      a = max( a, ink * 0.8 );
    }
    // ── cracks: ink first, light when it is about to give ──
    float cr = f.b * smoothstep( 0.12, 0.5, f.b + ( fine - 0.5 ) * 0.35 );
    if ( cr > 0.02 ) {
      float n = min( plates( p, 0.62 ).x, plates( p + 5.0, 1.15 ).x * 1.8 );
      float gap = 1.0 - smoothstep( 0.02 + 0.05 * cr, 0.035 + 0.06 * cr, n );
      float edge = 1.0 - smoothstep( 0.05 + 0.07 * cr, 0.07 + 0.09 * cr, n );
      float hot = smoothstep( 0.72, 1.0, f.b );
      vec3 c = mix( SNOW * 1.05 * lit, mix( ICE_DEEP, GLOW * 1.35, hot * ( 0.7 + 0.3 * sin( uTime * 9.0 ) ) ), gap );
      float ca = max( gap, edge * 0.75 ) * min( 1.0, cr * 1.8 );
      col = mix( col, c, ca );
      a = max( a, ca );
    }
    // ── rime: feathers that grow over the floor ──
    if ( f.a > 0.01 ) {
      float feather = noise( p * 0.21 ).b * 0.5 + noise( p * vec2( 0.5, 0.9 ) ).r * 0.3 + noise( p.yx * 0.8 ).b * 0.2;
      float g = f.a * 1.25 + feather - 0.92;
      float on = smoothstep( 0.0, 0.04, g );
      float vein = 1.0 - smoothstep( 0.01, 0.03, web( p, 2.1 ) );
      vec3 c = mix( vec3( 0.3, 0.5, 0.64 ), SNOW * 1.12, smoothstep( 0.1, 0.13, g ) );
      c = mix( c, vec3( 0.9, 1.0, 1.1 ), vein * 0.6 ) * lit;
      c = mix( c, uInk, 0.6 * inkEdge( g, 0.02, 1.3 ) );
      col = mix( col, c, on );
      a = max( a, on * 0.8 );
    }
  }
  if ( a < 0.01 ) discard;
  gl_FragColor = vec4( col, a );
  #include <fog_fragment>
}`;
