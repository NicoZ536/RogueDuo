/**
 * Shader of the void layer (layer.ts). The rooms of the abyss are plates of crystal that hang over nothing: the view
 * ray is followed below the ground, first past the broken edge, then between columns of crystal that taper into
 * hanging wedges, and finally down to what lies under everything — the black sun, held by six chains, engraved in
 * gold. Everything keeps the grammar of the plate: flat bands, inked contours, tone made of lines.
 *
 * The drop has to be told from the ground at a glance and in motion: it is one quiet, dusky tone, two steps darker than
 * any floor, and everything in it (rays, chains, broken plates) stays within a narrow range around that tone. The only
 * strong contrast is the lip, the bright broken edge where the ground ends.
 *
 * Cost: the march under the ground runs only where a plate lies behind the pixel (`aNear`, set per tile by layer.ts)
 * and stops at the depth at which the rock has faded into the haze anyway.
 */
export const LAYER_VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute float aNear;
varying vec3 vWorld;
varying float vNear;
void main() {
  vNear = aNear;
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
uniform sampler2D tField;   // r air, g chain deck, b cracks, a glass (on a deck: runs north-south)
uniform sampler2D tCells;   // plates of crystal (cells.ts)
uniform vec4 uLightMapXf;
uniform vec4 uRoom;         // 1/w, 1/h, w, h
uniform vec4 uVoid;         // depth of the crystal (m), palace masonry on top 0..1, depth of the sun, its radius
uniform vec4 uSun;          // x, y of the sun, strength of its light, how far the chains hold (1 = all)
uniform vec3 uGold;         // colour of the light from below
uniform vec4 uDetail;
uniform vec3 uInk;
uniform vec3 uGlowB;
uniform vec3 uEclipseDirW;
uniform float uTime;
varying vec3 vWorld;
varying float vNear;

const vec3 CRYSTAL = vec3( 0.088, 0.075, 0.118 );
const vec3 CRYSTAL_DARK = vec3( 0.036, 0.030, 0.050 );
const vec3 CRYSTAL_LIGHT = vec3( 0.20, 0.178, 0.245 );
const vec3 STONE = vec3( 0.300, 0.272, 0.268 );
const vec3 STONE_DARK = vec3( 0.075, 0.066, 0.085 );
const vec3 STEEL = vec3( 0.19, 0.188, 0.205 );
const vec3 LINE = vec3( 0.80, 0.73, 0.56 );
const vec3 NIGHT = vec3( 0.0235, 0.0205, 0.0315 );
const vec3 MAGENTA = vec3( 0.62, 0.11, 0.72 );
const float CELL = 1.75;

vec4 noise( vec2 p ) { return texture2D( tInkNoise, p ); }
vec4 field( vec2 p ) { return texture2D( tField, p * uRoom.xy ); }
vec4 cells( vec2 p ) { return texture2D( tCells, p / 14.0 ); }
float inkEdge( float v, float at, float px ) { float w = fwidth( v ) * px + 0.0015; return 1.0 - smoothstep( w * 0.45, w * 1.35, abs( v - at ) ); }
float lineOf( float u, float width ) { float f = abs( fract( u ) - 0.5 ) * 2.0; float w = fwidth( u ) * 2.0; return 1.0 - smoothstep( width, width + w, f ); }

/** Metres of crystal between a point and the air: x = broken edge, y = hanging column. Both > 0 = solid. */
vec2 solid( vec2 q, float d ) {
  float edge = field( q ).r;
  vec4 c = cells( q );
  float side = ( 0.5 - edge ) * 1.7 + ( c.b - 0.5 ) * 0.62 * smoothstep( 0.02, 0.4, edge );
  float len = 0.7 + 5.6 * c.g * c.g + 0.9 * c.b;
  // (columns end in a broken stump: nothing thinner than the march can hold)
  return vec2( side, min( c.r * CELL - ( d - len ) * 0.2, ( len + 1.7 - d ) * 0.6 ) );
}

/** What lies under everything. */
vec3 deep( vec2 p, vec2 slope ) {
  // the sun
  vec2 r = p + slope * uVoid.z - uSun.xy;
  float R = length( r );
  float an = atan( r.y, r.x );
  float S = uVoid.w;
  float ragged = noise( vec2( an * 0.16, 0.37 ) ).b * 0.6 + noise( vec2( an * 0.48, 0.11 + uTime * 0.0012 ) ).r * 0.4;
  float beam = smoothstep( 0.44, 0.60, ragged );
  float out1 = max( 0.0, R - S );
  float tone = exp( - out1 / 6.0 ) * 1.15 + exp( - out1 / 30.0 ) * ( 0.24 + 0.34 * beam );
  // engraved: rays whose width is the tone, finer ones where they part
  float oct = floor( log2( max( R, 1.0 ) / 7.0 ) );
  float fine = an / 6.2831853 * 72.0 * exp2( clamp( oct, 0.0, 3.0 ) );
  float ln = lineOf( fine + ( noise( r * 0.012 ).r - 0.5 ) * 0.5, clamp( tone * 0.72, 0.02, 0.8 ) );
  vec3 col = NIGHT + uGold * 0.013 * ( smoothstep( 0.1, 0.12, tone ) * 0.7 + smoothstep( 0.3, 0.33, tone ) );
  col += uGold * ln * ( 0.006 + 0.04 * tone ) * uSun.z;
  // wide rings, barely there
  col = mix( col, NIGHT * 0.7, 0.35 * lineOf( R * 0.115 + ragged * 0.5, 0.05 ) * step( S, R ) );
  // the crown and the black disc
  float crown = 1.0 - smoothstep( 0.0, 0.45 + 1.8 * beam, out1 );
  col += uGold * crown * 0.6 * uSun.z;
  float disc = 1.0 - smoothstep( S - 0.12, S, R );
  col = mix( col, NIGHT * 0.5, disc );
  col += uGold * 0.03 * lineOf( R * 0.8, 0.05 ) * disc * smoothstep( S * 0.3, S, R );

  // six chains hold it; higher up, so that they glide over it
  vec2 k = p + slope * uVoid.z * 0.74 - uSun.xy - vec2( 0.0, uVoid.z * 0.17 );
  float KR = length( k );
  float ka = atan( k.y, k.x ) / 6.2831853 * 6.0 + 0.27;
  float side = floor( ka + 0.5 );
  float v = ( ka - side ) * 1.0471975 * KR;
  float holds = step( S * 0.96, KR );
  // the last ones may have let go
  float slack = step( uSun.w * 6.0, mod( side + 6.0, 6.0 ) + 0.5 );
  holds *= 1.0 - slack * step( 24.0, KR );
  float u = KR / 4.6 + side * 0.31;
  float odd = mod( floor( u ), 2.0 );
  float lu = ( fract( u ) - 0.5 ) * 4.6;
  float ring = abs( length( vec2( max( abs( lu ) - 1.45, 0.0 ), v ) ) - 1.25 ) - 0.46;
  float bar = length( vec2( max( abs( lu ) - 2.5, 0.0 ), v ) ) - 0.5;
  // the neighbours reach through
  float nb = length( vec2( max( abs( abs( lu ) - 2.3 ) - 1.3, 0.0 ), v ) ) - 0.5;
  float s = mix( min( ring, max( nb, - 1.0 ) ), bar, odd );
  if ( holds > 0.5 && s < 0.3 ) {
    float face = step( 0.0, v * 0.8 - lu * 0.15 + ( odd - 0.5 ) * 0.2 );
    vec3 c = mix( NIGHT * 0.8, NIGHT * 1.55, face );
    float near = exp( - max( 0.0, KR - S ) / 13.0 );
    c += uGold * smoothstep( - 0.2, - 0.17, s ) * ( 0.03 + 0.16 * near ) * uSun.z;
    c = mix( c, NIGHT * 0.45, smoothstep( 0.0, 0.06, s ) );
    col = mix( col, c, ( 1.0 - smoothstep( 0.2, 0.3, s ) ) * smoothstep( 80.0, 42.0, KR ) );
  }
  return col;
}
/** A swarm of broken plates at one depth: cut like gems, lit from below. */
vec4 debris( vec2 q, vec2 away, float cut, float dim ) {
  vec4 c = cells( q );
  float body = c.r - 0.16 - 0.2 * c.b;
  if ( c.g < cut || body < - 0.02 ) return vec4( 0.0 );
  float a = c.a * 6.2831853;
  float face = dot( vec2( cos( a ), sin( a ) ), away );
  float top = smoothstep( 0.17, 0.18, body );
  vec3 col = mix( NIGHT * 0.9, NIGHT * 1.7, step( - 0.1, face ) );
  col = mix( col, NIGHT * 2.2, top );
  col += uGold * 0.07 * step( 0.55, - face ) * ( 1.0 - top ) * uSun.z;
  col = mix( col, NIGHT * 0.45, inkEdge( body, 0.0, 1.3 ) );
  return vec4( mix( col, NIGHT + uGold * 0.01, dim ), smoothstep( - 0.015, 0.0, body ) );
}
/** Chain decking: slabs in rows across the way. x > 0 = on a slab, y = tone, z = in a gap where a link runs. */
vec3 deck( vec2 p, float dir ) {
  float u = dir > 0.5 ? p.y : p.x;
  float v = dir > 0.5 ? p.x : p.y;
  float row = floor( u / 0.66 );
  float h = fract( sin( row * 91.7 + dir * 17.0 ) * 4375.85 );
  float w = 0.8 + 0.6 * h;
  float vv = v / w + h * 5.0;
  float n = floor( vv );
  float id = fract( sin( row * 12.9898 + n * 78.233 ) * 43758.5453 );
  float fu = ( abs( fract( u / 0.66 ) - 0.5 ) * 0.66 );
  float fv = ( abs( fract( vv ) - 0.5 ) * w );
  float m = min( 0.66 * 0.5 - 0.075 - fu, w * 0.5 - 0.06 - fv );
  // chipped corners
  m = min( m, ( 0.66 * 0.5 + w * 0.5 - 0.24 - fu - fv ) * 0.75 );
  float link = 0.07 - abs( abs( fract( v / 0.62 ) - 0.5 ) * 0.62 - 0.12 );
  return vec3( m, id, link );
}

void main() {
  vec2 p = vWorld.xz;
  vec4 f = field( p );
  vec4 lm = texture2D( tLightMap, clamp( p * uLightMapXf.xy + uLightMapXf.zw, 0.0, 1.0 ) );
  vec3 ray = normalize( vWorld - cameraPosition );
  vec2 slope = ray.xz / max( 0.2, - ray.y );   // ground metres per metre of depth
  float lit = mix( 0.6, 1.12, smoothstep( 0.2, 0.62, lm.r ) );
  vec3 warm = uGlowB * lm.b;
  vec3 col = vec3( 0.0 );
  float a = 0.0;
  vec4 nz = noise( p * 0.13 );
  float fine = noise( p * 0.37 ).r;
  float grain = noise( p * 0.9 ).r;

  vec2 top = solid( p, 0.0 );
  bool open = top.x < 0.0;

  // ── decking of chains over the gap ──
  bool onDeck = false;
  float dk = f.g + ( cells( p * 1.7 ).b - 0.5 ) * 0.2;
  if ( dk > 0.4 ) {
    float dir = step( 0.5, f.a / max( f.g, 0.01 ) );
    vec3 k = deck( p, dir );
    vec3 under = deck( p + slope * 0.26, dir );
    float body = smoothstep( 0.44, 0.47, dk );
    if ( k.x > 0.0 ) {
      onDeck = true;
      vec3 c = STONE * ( 0.84 + 0.2 * k.y );
      c *= 0.95 + 0.08 * step( 0.5, nz.r + ( fine - 0.5 ) * 0.5 );
      c = mix( c, LINE * 0.62, 0.3 * ( 1.0 - smoothstep( 0.025, 0.05, k.x ) ) );
      c = c * lit + c * warm * 0.8;
      col = mix( c, STONE_DARK, inkEdge( k.x, 0.0, 1.2 ) * 0.8 );
      a = 0.96 * body;
      open = false;
    } else if ( under.x > 0.0 || k.z > 0.0 ) {
      onDeck = true;
      // the thickness of a slab, or a link between two rows
      vec3 c = k.z > 0.0 ? STEEL * 0.95 : STONE_DARK * 1.9;
      col = mix( c * lit, STONE_DARK, k.z > 0.0 ? inkEdge( k.z, 0.0, 1.0 ) * 0.7 : 0.0 );
      a = body;
      open = false;
    } else open = top.x < 0.0 || dk > 0.46;
    // the chain that carries it runs along both sides
    float run = ( dk - 0.5 ) / max( fwidth( dk ), 0.002 ) * fwidth( p.x + p.y ) * 0.7;
    float along = ( dir > 0.5 ? p.y : p.x ) / 0.62;
    float lk = abs( fract( along ) - 0.5 );
    float hand = mod( floor( along ), 2.0 );
    float sd = mix( abs( length( vec2( max( lk - 0.22, 0.0 ) * 0.62, run ) ) - 0.09 ) - 0.045, abs( run ) - 0.055, hand );
    if ( sd < 0.0 ) {
      onDeck = true;
      open = false;
      col = mix( STEEL * ( 1.3 + 0.7 * step( run, 0.0 ) ) * lit + warm * 0.3, uInk, smoothstep( -0.022, -0.006, sd ) );
      a = 1.0;
    }
  }

  if ( open ) {
    // ── over the void ──
    // (below 5.4 m the rock has faded into the haze, see 'gone')
    float D = min( uVoid.x, 5.4 );
    int N = vNear < 0.5 ? 0 : uDetail.x > 0.5 ? 13 : 9;
    float lo = 0.0;
    float hi = D;
    bool hit = false;
    // stride by the distance to the next face: clean silhouettes with few samples
    float stride = 1.0 / ( length( slope ) + 0.25 );
    float gapTo = max( - max( top.x, - 0.9 ), 0.03 );
    for ( int i = 0; i < 13; i ++ ) {
      if ( i >= N ) break;
      float d = lo + max( gapTo * stride, 0.07 + 0.09 * lo );
      if ( d > D ) break;
      vec2 s = solid( p + slope * d, d );
      float m = min( s.x, s.y );
      if ( m > 0.0 ) { hi = d; hit = true; break; }
      gapTo = - m;
      lo = d;
    }
    vec2 toSun = normalize( uSun.xy + vec2( 0.0, uVoid.z * 0.7 ) - p + 0.01 );
    vec3 haze = NIGHT + uGold * 0.012;
    // far down the rock is engraved away: every line of depth thinner than the one above it
    float gone = hit ? smoothstep( 1.5, 5.2, hi ) : 1.0;
    vec3 back = vec3( 0.0 );
    if ( gone > 0.0 ) {
      back = deep( p, slope );
      float rise = uTime * 0.05;
      vec4 d3 = debris( ( p + slope * 22.0 ) * 0.42 + vec2( 3.1, 0.6 * rise ), - toSun, 0.8, 0.55 );
      back = mix( back, d3.rgb, d3.a );
      if ( uDetail.x > 0.5 ) {
        vec4 d2 = debris( ( p + slope * 13.0 ) * 0.68 + vec2( 9.4, rise ), - toSun, 0.84, 0.35 );
        back = mix( back, d2.rgb, d2.a );
      }
    }
    if ( hit ) {
      for ( int i = 0; i < 4; i ++ ) { float m = 0.5 * ( lo + hi ); vec2 s = solid( p + slope * m, m ); if ( min( s.x, s.y ) > 0.0 ) hi = m; else lo = m; }
      float d = hi;
      vec2 q = p + slope * d;
      vec4 c = cells( q );
      vec2 s = solid( q, d );
      float turn = c.a * 6.2831853;
      vec2 facet = vec2( cos( turn ), sin( turn ) );
      float e = 0.22;
      vec2 g = normalize( vec2( field( q + vec2( e, 0.0 ) ).r - field( q - vec2( e, 0.0 ) ).r, field( q + vec2( 0.0, e ) ).r - field( q - vec2( 0.0, e ) ).r ) + vec2( 1e-4, 2e-4 ) );
      bool column = s.y < s.x;
      vec2 n2 = column ? facet : normalize( g + facet * 0.75 );
      vec3 n = normalize( vec3( n2.x, column ? - 0.22 : 0.12, n2.y ) );
      // sun of the plate: only the upper part of what faces it
      float up = smoothstep( 0.12, 0.14, dot( n, uEclipseDirW ) ) * ( 1.0 - smoothstep( 1.5, 1.7, d + c.b * 0.8 ) );
      float half1 = step( - 0.2, dot( n, uEclipseDirW ) + ( c.g - 0.5 ) * 0.5 );
      vec3 w = mix( CRYSTAL_DARK, CRYSTAL * 0.8, half1 ) * ( 0.75 + 0.5 * c.g );
      w = mix( w, CRYSTAL_LIGHT * ( 0.75 + 0.4 * c.b ), up );
      // the palace still sits on some of them
      float course = d - 0.16 - 0.9 * uVoid.y * ( 0.55 + 0.45 * c.b );
      if ( uVoid.y > 0.0 && ! column && course < 0.0 ) {
        float t = dot( q, vec2( - g.y, g.x ) );
        float rowI = floor( d / 0.34 );
        w = mix( STONE_DARK, STONE * 0.85, max( up, half1 * 0.55 ) );
        w = mix( w, uInk, 0.8 * max( lineOf( d / 0.34 + 0.5, 0.1 ), lineOf( t / 0.95 + rowI * 0.5, 0.045 ) ) );
      }
      // light from below: flat, on the faces that look at it, more the further down
      float glow = smoothstep( 0.1, 0.12, dot( n2, toSun ) * 0.75 + ( c.b - 0.5 ) * 0.6 ) * smoothstep( 0.6, D * 0.75, d );
      w += uGold * glow * 0.055 * uSun.z;
      // fractures between the columns, a vein in some
      float seamW = c.r * CELL;
      w = mix( w, uInk, 0.8 * ( 1.0 - smoothstep( 0.03, 0.05, seamW ) ) * ( column ? 0.0 : 1.0 ) );
      w = mix( w, MAGENTA, ( 1.0 - smoothstep( 0.02, 0.045, seamW ) ) * step( 0.80, noise( q * 0.045 + 0.2 ).b + 0.22 ) * smoothstep( 0.2, 0.6, d ) * ( column ? 0.0 : 0.85 ) );
      // hatching in the shade
      w = mix( w, uInk, 0.25 * lineOf( ( d * 1.6 + dot( q, facet.yx ) * 1.1 ) * 1.7, 0.2 ) * ( 1.0 - up ) * ( 1.0 - glow ) * step( d, 2.4 ) );
      col = mix( w, haze, 0.8 * smoothstep( 1.6, D, d ) );
      // the lip: a bright broken edge that says "here it ends"
      float lip = 1.0 - smoothstep( 0.075, 0.095, d + ( c.b - 0.5 ) * 0.05 );
      col = mix( col, LINE * mix( 0.42, 0.78, max( up, half1 ) ), lip );
      col = mix( col, uInk, 0.8 * inkEdge( d, 0.12, 1.2 ) );
      col = col * lit + col * warm * 0.5;
      col = mix( col, back, max( lineOf( d * 1.5 + c.g * 0.5, gone * 1.04 ), smoothstep( 0.86, 0.98, gone ) ) );
    } else col = back;
    col = mix( col, uInk, 0.9 * inkEdge( top.x, 0.0, 2.0 ) * ( onDeck ? 0.0 : 1.0 ) );
    a = 1.0;
  } else if ( ! onDeck ) {
    // ── thin bright line along every drop ──
    float w = top.x + ( grain - 0.5 ) * 0.05;
    if ( f.r > 0.02 && w < 0.3 ) {
      float line = smoothstep( 0.035, 0.055, w ) * ( 1.0 - smoothstep( 0.13, 0.15, w ) );
      line *= step( 0.3, fine + ( cells( p * 2.3 ).g - 0.5 ) * 0.3 );
      float ink = 1.0 - smoothstep( 0.035, 0.055, w );
      col = mix( LINE * lit * 0.92 + warm * 0.2, uInk, ink );
      a = max( line * 0.7, ink );
      float second = inkEdge( w, 0.17, 1.1 ) * 0.5;
      col = mix( col, uInk, second );
      a = max( a, second );
    }
    // ── polished glass: the void looks through ──
    float gw = f.a * step( f.g, 0.05 ) + ( cells( p * 1.3 ).b - 0.5 ) * 0.12;
    if ( gw > 0.42 ) {
      vec3 c = deep( p, slope ) * 0.8 + vec3( 0.075, 0.06, 0.135 );
      vec4 d2 = debris( ( p + slope * 9.0 ) * 0.8 + vec2( 2.0, uTime * 0.04 ), vec2( 0.6, 0.8 ), 0.82, 0.35 );
      c = mix( c, d2.rgb + 0.05, d2.a * 0.8 );
      float sheen = noise( ( p + slope * 2.4 ).yx * vec2( 0.028, 0.10 ) + vec2( 0.0, ( p.x + slope.x * 2.4 ) * 0.03 ) ).b;
      c += vec3( 0.16, 0.14, 0.24 ) * smoothstep( 0.52, 0.535, sheen );
      c += vec3( 0.22, 0.2, 0.31 ) * smoothstep( 0.63, 0.64, sheen );
      vec4 cr = cells( p * 0.55 + 4.0 );
      c = mix( c, CRYSTAL_LIGHT * 1.4, 0.55 * ( 1.0 - smoothstep( 0.008, 0.016, cr.r ) ) * step( 0.45, nz.b ) );
      c = c * mix( 0.8, 1.05, lit ) + warm * 0.12;
      float frame = smoothstep( 0.44, 0.45, gw ) * ( 1.0 - smoothstep( 0.52, 0.53, gw ) );
      c = mix( c, mix( CRYSTAL_LIGHT * 1.6, MAGENTA, 0.3 ), frame * 0.7 );
      c = mix( c, uInk, inkEdge( gw, 0.44, 1.5 ) * 0.85 );
      float on = smoothstep( 0.42, 0.44, gw );
      col = mix( col, c, on );
      a = max( a, on * 0.93 );
    }
    // ── cracks: ink, light from below in the gap ──
    float cr = f.b * smoothstep( 0.1, 0.45, f.b + ( fine - 0.5 ) * 0.4 );
    if ( cr > 0.02 ) {
      vec4 c1 = cells( p * 1.15 + 2.0 );
      vec4 c2 = cells( p * 2.4 + 7.0 );
      float hot = smoothstep( 0.72, 1.0, f.b );
      float n = min( c1.r, c2.r * 1.9 + 0.045 * ( 1.0 - hot ) );
      float gap = 1.0 - smoothstep( 0.012 + 0.05 * cr, 0.026 + 0.055 * cr, n );
      float halo = 1.0 - smoothstep( 0.05 + 0.06 * cr, 0.12 + 0.12 * cr, n );
      float beat = 0.75 + 0.25 * sin( uTime * mix( 1.6, 9.0, hot ) + c1.g * 6.0 );
      float core = 1.0 - smoothstep( 0.0, 0.012 + 0.05 * cr * ( 0.35 + 0.65 * hot ), n );
      // a plate about to fall speaks the red of every other warning, whatever colour the light below has
      vec3 glow = mix( MAGENTA, vec3( 1.0, 0.20, 0.13 ), hot );
      vec3 c = mix( mix( CRYSTAL * lit, glow * 0.5, 0.35 + 0.4 * hot ), uInk * 0.7, gap );
      c = mix( c, glow * 1.25 * beat, core );
      float ca = max( gap, halo * ( 0.42 + 0.3 * hot ) ) * min( 1.0, cr * 1.7 );
      // single plates have already sunk a little
      float sunk = max( step( 0.62, c1.g ), 0.55 * hot ) * ( 0.22 + 0.3 * hot ) * min( 1.0, cr * 1.6 );
      col = mix( mix( col, uInk, sunk * ( 1.0 - a ) ), c, ca );
      a = max( max( a, ca ), sunk );
    }
  }
  if ( a < 0.01 ) discard;
  gl_FragColor = vec4( col, a );
  #include <fog_fragment>
}`;
