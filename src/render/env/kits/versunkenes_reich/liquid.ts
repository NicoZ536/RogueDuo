/**
 * Water of the drowned kingdom. Two surfaces, two draw calls:
 *
 *   deep     opaque: the crown lake around the room and every basin; dark petrol, a pale gradient along the masonry
 *   shallow  transparent film over the flooded floor; the paving shows through, the level can rise
 *
 * Shorelines come from a small field texture (one texel per tile, animated on the CPU while the tide moves) that is
 * read with a cubic filter, so floods creep in soft curves. Everything drawn on the water is engraving: double
 * shore rings, caustic net, open ripple lines, rain rings, the eclipse with its corona, rings around the heroes.
 */
import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, DataTexture, Group, LinearFilter, Mesh, RGBAFormat, ShaderMaterial, UniformsLib, UniformsUtils, UnsignedByteType, Vector2, Vector4 } from 'three';
import type { IUniform } from 'three';
import { inkShared } from '../../../ink/shared';

export const DEEP_Y = -0.34;

const VERT = /* glsl */ `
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

/** Shared by all liquid shaders of the region. */
export const WATER_COMMON = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D tInkNoise;
uniform sampler2D tLightMap;
uniform vec4 uLightMapXf;
uniform vec3 uGlowA;
uniform vec3 uGlowB;
uniform vec3 uInk;
uniform vec4 uCorona;
uniform vec3 uEclipseDirW;
uniform vec4 uHero[ 2 ];
uniform vec4 uDetail;
uniform float uTime;
uniform vec3 uAmb;
uniform vec3 uKey;
varying vec3 vWorld;
float cover( float s, float w, float aa ) { return clamp( ( w - s ) / aa + 0.5, 0.0, 1.0 ) - clamp( ( - w - s ) / aa + 0.5, 0.0, 1.0 ); }
float edgeLine( float v, float at, float px ) { float w = fwidth( v ) * px + 0.0015; return 1.0 - smoothstep( w * 0.45, w * 1.35, abs( v - at ) ); }
/** Open horizontal burin lines that bend with the swell. */
float ripples( vec2 p, float dens, float t, float amount ) {
  float bend = texture2D( tInkNoise, p * 0.05 + t * 0.006 ).b;
  float u = ( p.y + ( bend - 0.5 ) * 1.7 ) * dens;
  float s = abs( fract( u ) - 0.5 ) * 2.0;
  float br = texture2D( tInkNoise, vec2( p.x * 0.07 + floor( u ) * 0.31 + t * 0.009, floor( u ) * 0.17 ) ).r;
  float w = 0.07 + 0.1 * br;
  return cover( s, w, fwidth( u ) * 2.0 + 1e-4 ) * smoothstep( 0.62 - amount * 0.24, 0.76 - amount * 0.2, br );
}
/** Net of light: thin bright seams between slowly moving cells. */
float caustic( vec2 p, float t ) {
  vec2 q = p + ( texture2D( tInkNoise, p * 0.11 + t * 0.004 ).rb - 0.5 ) * 0.7;
  float a = texture2D( tInkNoise, q * 0.27 + vec2( t * 0.013, - t * 0.009 ) ).b;
  float b = texture2D( tInkNoise, q.yx * 0.23 + vec2( - t * 0.01, t * 0.014 ) ).b;
  float c = a - b;
  float br = texture2D( tInkNoise, p * 0.05 ).r;
  float w = fwidth( c ) * ( 0.7 + 0.8 * br ) + 0.002;
  return ( 1.0 - smoothstep( w * 0.5, w * 1.5, abs( c ) ) ) * smoothstep( 0.36, 0.5, br );
}
/** The eclipse in the mirror: x = black disc, y = drawn corona. */
vec2 eclipseMirror( vec3 w, float rough ) {
  vec3 V = normalize( cameraPosition - w );
  vec2 rip = ( texture2D( tInkNoise, w.xz * 0.11 + vec2( uTime * 0.013, - uTime * 0.009 ) ).rb - 0.5 ) * rough;
  vec3 R = normalize( vec3( - V.x + rip.x, V.y, - V.z + rip.y ) );
  float ad = acos( clamp( dot( R, uEclipseDirW ), - 1.0, 1.0 ) );
  vec3 er = normalize( cross( vec3( 0.0, 1.0, 0.0 ), uEclipseDirW ) );
  vec3 eu = cross( uEclipseDirW, er );
  float ang = atan( dot( R, er ), dot( R, eu ) );
  float rad = 0.055;
  float disc = 1.0 - smoothstep( rad * 0.97, rad * 1.03, ad );
  float ray = uDetail.x > 0.5 ? texture2D( tInkNoise, vec2( ang * 0.955, 0.37 ) ).r : 0.5;
  float st = 1.0 - smoothstep( rad, rad * ( 1.3 + 2.8 * ray * ray ), ad );
  float halo = 1.0 - smoothstep( rad, 0.34, ad );
  float ring = ( 1.0 - smoothstep( rad * 1.03, rad * 1.22, ad ) ) * ( 1.0 - disc );
  return vec2( disc, ( halo * halo * halo * 0.1 + st * st * 0.6 + ring * 2.4 ) * ( 1.0 - disc ) );
}
float hash21( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1137 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
/** Rings of falling drops. */
float rainRings( vec2 p, float t ) {
  float o = 0.0;
  for ( int i = 0; i < 2; i ++ ) {
    vec2 q = p * ( i == 0 ? 0.9 : 1.37 ) + float( i ) * 7.3;
    vec2 c = floor( q );
    float h = hash21( c );
    float ph = fract( t * ( 0.7 + h * 0.5 ) + h * 9.0 );
    vec2 o2 = vec2( hash21( c + 3.7 ), hash21( c + 9.1 ) ) * 0.5 + 0.25;
    float d = length( q - c - o2 );
    float r = ph * 0.24;
    o = max( o, ( 1.0 - smoothstep( 0.012, 0.03, abs( d - r ) ) ) * ( 1.0 - ph ) * step( h, 0.75 ) );
  }
  return o;
}
`;

const DEEP_FRAG = /* glsl */ `
${WATER_COMMON}
uniform sampler2D tField;
uniform vec4 uRoom;     // 1/w, 1/h, w, h
uniform vec4 uTint;     // rgb deep colour, a = mirror strength
uniform vec4 uWeather;  // x rain, y mist
void main() {
  vec2 p = vWorld.xz;
  vec2 uv = p * uRoom.xy;
  vec4 fld = texture2D( tField, uv );
  // outside of the grid the lake is open water
  vec2 out2 = max( max( - p, p - uRoom.zw ), 0.0 );
  float away = clamp( length( out2 ) * 0.35, 0.0, 1.0 );
  float near = fld.g * ( 1.0 - away );
  float n = texture2D( tInkNoise, p * 0.031 + uTime * 0.0021 ).a;
  vec4 lm = texture2D( tLightMap, clamp( uv, 0.0, 1.0 ) ) * ( 1.0 - away );
  // three flat depths instead of a gradient: shelf, slope, abyss
  float shelf = smoothstep( 0.4, 0.43, near + ( n - 0.5 ) * 0.22 );
  float slope = smoothstep( 0.16, 0.19, near + ( n - 0.5 ) * 0.26 );
  vec3 deep = uTint.rgb * ( 0.86 + 0.2 * n );
  vec3 col = mix( deep, uTint.rgb * 1.2, slope );
  col = mix( col, uTint.rgb * 1.6, shelf * 0.8 );
  // the water has a colour of its own already: half of the coloured sky light is enough, or it turns to dark enamel
  vec3 sky = mix( uAmb, vec3( dot( uAmb, vec3( 0.3, 0.5, 0.2 ) ) ), 0.55 );
  col *= sky * 2.9;
  // the surface: open burin lines everywhere, denser towards the shore, so that it never reads as a hole
  float lines = ripples( p, 1.9, uTime, 0.5 + 0.3 * slope );
  col += ( uAmb * 0.42 + uKey * 0.04 ) * lines * ( 0.5 + 0.5 * slope );
  float ln2 = 0.8 * edgeLine( near + ( n - 0.5 ) * 0.22, 0.415, 1.1 ) + 0.5 * edgeLine( near + ( n - 0.5 ) * 0.26, 0.175, 1.0 );
  col += uAmb * 0.42 * ln2 * smoothstep( 0.05, 0.12, near );
  if ( uTint.a > 0.0 ) {
    vec2 m = eclipseMirror( vWorld, 0.026 );
    col = mix( col, uTint.rgb * sky * 1.5, m.x * 0.8 );
    col += uCorona.rgb * m.y * uTint.a;
  }
  if ( uWeather.x > 0.0 ) col += uAmb * 0.5 * rainRings( p, uTime ) * uWeather.x;
  col += ( uGlowA * lm.g * lm.g + uGlowB * lm.b * lm.b ) * 0.55 * ( 0.45 + lines );
  gl_FragColor = vec4( col, 1.0 );
  #include <fog_fragment>
}`;

const SHALLOW_FRAG = /* glsl */ `
${WATER_COMMON}
uniform sampler2D tField;
uniform vec4 uRoom;
uniform vec4 uTint;     // rgb, a = mirror strength
uniform vec4 uWeather;  // x rain, y caustics
uniform float uDepth;   // 0 ankle .. 1 high
uniform vec2 uCharge;   // current in the whole surface: x announced, y live
vec4 cubic( float v ) {
  vec4 n = vec4( 1.0, 2.0, 3.0, 4.0 ) - v;
  vec4 s = n * n * n;
  float x = s.x;
  float y = s.y - 4.0 * s.x;
  float z = s.z - 4.0 * s.y + 6.0 * s.x;
  return vec4( x, y, z, 6.0 - x - y - z ) / 6.0;
}
float fieldAt( vec2 uv ) {
  vec2 st = uv * uRoom.zw - 0.5;
  vec2 fr = fract( st );
  st -= fr;
  vec4 xc = cubic( fr.x );
  vec4 yc = cubic( fr.y );
  vec4 c = st.xxyy + vec4( - 0.5, 1.5, - 0.5, 1.5 );
  vec4 s = vec4( xc.xz + xc.yw, yc.xz + yc.yw );
  vec4 o = ( c + vec4( xc.yw, yc.yw ) / s ) * uRoom.xxyy;
  float a = texture2D( tField, o.xz ).r;
  float b = texture2D( tField, o.yz ).r;
  float d = texture2D( tField, o.xw ).r;
  float e = texture2D( tField, o.yw ).r;
  float sx = s.x / ( s.x + s.y );
  float sy = s.z / ( s.z + s.w );
  return mix( mix( e, d, sx ), mix( b, a, sx ), sy );
}
void main() {
  vec2 p = vWorld.xz;
  vec2 uv = p * uRoom.xy;
  float n = texture2D( tInkNoise, p * 0.19 ).b;
  float w = fieldAt( uv ) + ( n - 0.5 ) * 0.14 + sin( uTime * 0.6 + n * 9.0 ) * 0.008;
  float body = smoothstep( 0.42, 0.44, w );
  if ( w < 0.36 ) discard;
  vec4 lm = texture2D( tLightMap, uv );
  float lit = smoothstep( 0.41, 0.53, lm.r );
  float inner = smoothstep( 0.5, 0.95, w );
  vec3 wash = uTint.rgb * ( uAmb * 1.5 + uKey * 0.08 ) * mix( 1.1, 0.82, inner );
  float a = body * mix( 0.34, 0.46, inner );
  a = mix( a, body * 0.72, uDepth * 0.8 );
  // sunlight that falls through the film takes its colour: pale blue, not the warm grey of dry stone (a sandbank)
  wash += uTint.rgb * ( uKey * 0.42 + uAmb * 0.3 ) * lit;
  a = mix( a, max( a, body * 0.66 ), lit );
  // light on the water: net and ripples, both drawn
  float net = uDetail.x > 0.5 ? caustic( p, uTime ) : 0.0;
  float ln = ripples( p, 2.7, uTime, 0.36 + 0.3 * uDepth );
  vec3 light = uAmb * 0.62 + uKey * 0.22 * lit;
  float draw = clamp( net * ( 0.06 + 0.26 * lit + uWeather.y * 0.14 ) * inner + ln * 0.62 * inner, 0.0, 1.0 );
  // the double ring of the shore: ink, a wet light line, and its echo further in that breathes
  float ink = edgeLine( w, 0.43, 1.7 );
  float r1 = edgeLine( w, 0.5, 1.5 );
  float r2 = edgeLine( w, 0.62 + 0.035 * sin( uTime * 0.7 + p.x * 0.3 ), 1.1 ) * smoothstep( 0.42, 0.56, texture2D( tInkNoise, p * 0.06 + 0.3 ).r );
  draw = max( draw, max( r1 * 0.85, r2 * 0.6 ) * body );
  // whoever wades leaves rings
  for ( int i = 0; i < 2; i ++ ) if ( uHero[ i ].w > 0.0 ) {
    float d = length( ( p - uHero[ i ].xy ) * vec2( 1.0, 1.15 ) );
    if ( d < 1.7 ) for ( int k = 0; k < 2; k ++ ) {
      float ph = fract( uTime * 0.55 + float( k ) * 0.5 + float( i ) * 0.23 );
      draw = max( draw, edgeLine( d, 0.34 + ph * 1.2, 1.3 ) * ( 1.0 - ph ) * 0.8 * smoothstep( 0.3, 0.5, n + 0.12 ) );
    }
  }
  if ( uWeather.x > 0.0 ) draw = max( draw, rainRings( p, uTime ) * uWeather.x * 0.8 );
  vec3 col = wash;
  vec2 m = eclipseMirror( vWorld, 0.022 );
  m *= inner * uTint.a;
  // (one fights in this water: the disc is a tone of the wash, never a hole)
  col = mix( col, wash * 0.42, m.x * 0.7 );
  a = mix( a, 0.9, max( m.x * 0.5, min( 1.0, m.y ) * 0.7 ) );
  col += uCorona.rgb * m.y;
  col = mix( col, light, draw );
  a = max( a, draw * 0.9 * step( 0.42, w ) );
  vec3 glow = ( uGlowA * lm.g * lm.g + uGlowB * lm.b * lm.b );
  col += glow * ( 0.16 + draw * 0.8 );
  if ( uCharge.x + uCharge.y > 0.01 ) {
    // the whole hall under current: branches of light in every direction, only where water stands
    float t = floor( uTime * 14.0 ) * 0.137;
    float k1 = texture2D( tInkNoise, p * 0.047 + vec2( t, 0.3 ) ).b;
    float k2 = texture2D( tInkNoise, p.yx * 0.061 + vec2( 0.7, t * 1.3 ) ).b;
    float k3 = texture2D( tInkNoise, p * 0.21 + t ).r;
    float d = min( abs( k1 - 0.5 + ( k3 - 0.5 ) * 0.09 ), abs( k2 - 0.5 - ( k3 - 0.5 ) * 0.09 ) );
    float web = 1.0 - smoothstep( 0.008, 0.024, d );
    float halo = 1.0 - smoothstep( 0.0, 0.12, d );
    float beat = 0.5 + 0.5 * sin( uTime * 14.0 );
    float on = uCharge.y + uCharge.x * step( 0.55, fract( t * 3.1 ) ) * 0.8;
    vec3 blue = uGlowA * 1.3 + vec3( 0.05, 0.12, 0.16 );
    float fill = ( uCharge.y * 0.62 + uCharge.x * ( 0.12 + 0.2 * beat ) ) * body;
    col = mix( col, blue * ( 0.6 + halo ), fill );
    col = mix( col, vec3( 1.3, 1.5, 1.6 ), web * on * body );
    a = max( a, max( fill, web * on * body ) );
  }
  col = mix( col, uInk, ink * 0.9 );
  a = max( a, ink * 0.8 );
  gl_FragColor = vec4( col, a );
  #include <fog_fragment>
}`;

export interface LiquidLook {
  deep: number;
  shallow: number;
  mirror: number;
  rain: number;
  caustics: number;
}

/** Uniforms every liquid layer shares (own light terms, refreshed from the rig once per frame). */
export interface WaterLight {
  uAmb: { value: Color };
  uKey: { value: Color };
}
export function liquidMaterial(frag: string, light: WaterLight, extra: Record<string, IUniform>, transparent: boolean): ShaderMaterial {
  const u = UniformsUtils.merge([UniformsLib.fog]) as Record<string, IUniform>;
  for (const k of ['uInk', 'uCorona', 'uLightMapXf', 'uGlowA', 'uGlowB', 'uEclipseDirW', 'uTime', 'uHero', 'uDetail', 'tInkNoise', 'tLightMap'] as const) u[k] = inkShared[k] as IUniform;
  u.uAmb = light.uAmb;
  u.uKey = light.uKey;
  for (const k of Object.keys(extra)) u[k] = extra[k] as IUniform;
  const m = new ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: u, fog: true, transparent, depthWrite: !transparent });
  m.toneMapped = false;
  return m;
}

export interface LiquidInput {
  w: number;
  h: number;
  /** 1 = shallow water stands here now. */
  wet: Uint8Array;
  /** 1 = this cell can ever carry the film (its geometry). */
  can: Uint8Array;
  /** 1 = deep water (lake, basins). */
  deep: Uint8Array;
}

/** Seconds a tile needs to flood or drain. */
const TIDE = 0.55;

export class Liquid {
  readonly group = new Group();
  readonly level = { value: 0 };
  private readonly field: DataTexture;
  private readonly now: Float32Array;
  private readonly target: Uint8Array;
  private readonly shown: Uint8Array;
  private readonly shallow: Mesh | null;
  private readonly depth = { value: 0 };
  private readonly tint: Vector4;
  private readonly tintDeep: Vector4;
  private readonly weather: Vector4;
  private readonly weatherDeep: Vector4;
  private readonly parts: { dispose(): void }[] = [];
  private readonly charge = new Vector2();
  private readonly chargeTo = new Vector2();
  private moving = false;
  private levelTo = 0;
  private mirrorTo: number;

  constructor(private readonly o: LiquidInput, light: WaterLight, look: LiquidLook, level: number) {
    const { w, h } = o;
    const n = w * h;
    this.now = new Float32Array(n);
    this.target = new Uint8Array(o.wet);
    this.shown = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) this.now[i] = o.wet[i] as number;
    this.nearField();
    this.field = new DataTexture(this.shown, w, h, RGBAFormat, UnsignedByteType);
    this.field.minFilter = LinearFilter;
    this.field.magFilter = LinearFilter;
    this.field.wrapS = ClampToEdgeWrapping;
    this.field.wrapT = ClampToEdgeWrapping;
    this.field.name = 'vr.water.field';
    this.parts.push(this.field);
    this.write();
    const room = { value: new Vector4(1 / w, 1 / h, w, h) };
    const cs = new Color(look.shallow);
    const cd = new Color(look.deep);
    this.tint = new Vector4(cs.r, cs.g, cs.b, look.mirror);
    this.tintDeep = new Vector4(cd.r, cd.g, cd.b, look.mirror);
    this.weather = new Vector4(look.rain, look.caustics, 0, 0);
    this.weatherDeep = new Vector4(look.rain, 0, 0, 0);
    this.mirrorTo = look.mirror;
    const field = { value: this.field };

    const R = 46;
    const deepGeo = new BufferGeometry();
    deepGeo.setAttribute('position', new BufferAttribute(new Float32Array([-R, 0, -R, -R, 0, h + R, w + R, 0, h + R, -R, 0, -R, w + R, 0, h + R, w + R, 0, -R]), 3));
    const deepMat = liquidMaterial(DEEP_FRAG, light, { tField: field, uRoom: room, uTint: { value: this.tintDeep }, uWeather: { value: this.weatherDeep } }, false);
    const deep = new Mesh(deepGeo, deepMat);
    deep.position.y = DEEP_Y;
    deep.renderOrder = 11;
    deep.frustumCulled = false;
    deep.name = 'vr.water.deep';
    this.group.add(deep);
    this.parts.push(deepGeo, deepMat);

    const pos: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; ) {
      if (!this.canNear(x, y)) {
        x++;
        continue;
      }
      let e = x + 1;
      while (e < w && this.canNear(e, y)) e++;
      pos.push(x, 0, y, x, 0, y + 1, e, 0, y + 1, x, 0, y, e, 0, y + 1, e, 0, y);
      x = e;
    }
    if (pos.length > 0) {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.computeBoundingSphere();
      const m = liquidMaterial(SHALLOW_FRAG, light, { tField: field, uRoom: room, uTint: { value: this.tint }, uWeather: { value: this.weather }, uDepth: this.depth, uCharge: { value: this.charge } }, true);
      this.shallow = new Mesh(g, m);
      // under contact shadows, telegraphs and everything the effects draw
      this.shallow.renderOrder = 0;
      this.shallow.name = 'vr.water.shallow';
      this.group.add(this.shallow);
      this.parts.push(g, m);
    } else this.shallow = null;
    this.setLevel(level, true);
  }

  private canNear(x: number, y: number): boolean {
    const { w, h, can, deep } = this.o;
    if (deep[y * w + x]) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = x + dx;
      const cy = y + dy;
      if (cx >= 0 && cy >= 0 && cx < w && cy < h && can[cy * w + cx]) return true;
    }
    return false;
  }

  /** Green channel: how close the masonry is (three blurs of "not deep"). */
  private nearField(): void {
    const { w, h, deep } = this.o;
    let a = new Float32Array(w * h);
    for (let i = 0; i < a.length; i++) a[i] = deep[i] ? 0 : 1;
    for (let pass = 0; pass < 3; pass++) {
      const b = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const cx = x + dx;
          const cy = y + dy;
          if (cx >= 0 && cy >= 0 && cx < w && cy < h) s += (a[cy * w + cx] as number) * (dx === 0 ? 2 : 1) * (dy === 0 ? 2 : 1);
        }
        b[y * w + x] = s / 16;
      }
      a = b;
    }
    for (let i = 0; i < a.length; i++) this.shown[i * 4 + 1] = Math.min(255, (a[i] as number) * 255);
  }

  /** Water reaches under walls that stand in it, so the shore never shows along masonry. */
  private write(): void {
    const { w, h, can, deep } = this.o;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let v = this.now[i] as number;
      if (!can[i]) {
        // walls and deep cells take the wettest neighbour
        if (deep[i] || this.solid(i)) {
          v = 0;
          if (x > 0) v = Math.max(v, this.now[i - 1] as number);
          if (x < w - 1) v = Math.max(v, this.now[i + 1] as number);
          if (y > 0) v = Math.max(v, this.now[i - w] as number);
          if (y < h - 1) v = Math.max(v, this.now[i + w] as number);
        }
      }
      this.shown[i * 4] = Math.round(v * 255);
    }
    this.field.needsUpdate = true;
  }
  private solid(i: number): boolean {
    return this.walls ? this.walls[i] === 1 : false;
  }
  private walls: Uint8Array | null = null;
  setWalls(walls: Uint8Array): void {
    this.walls = walls;
    this.write();
  }

  /** A tile floods (1) or falls dry (0). */
  setWet(i: number, wet: boolean): void {
    this.target[i] = wet ? 1 : 0;
    this.moving = true;
  }
  isWet(i: number): boolean {
    return this.target[i] === 1;
  }

  /** Height of the film in metres: ankle 0.085, knee 0.2, high 0.3. */
  setLevel(y: number, now = false): void {
    this.levelTo = y;
    if (now) this.level.value = y;
  }
  setMirror(k: number): void {
    this.mirrorTo = k;
  }
  /** Current through all shallow water (0 / 1 each). */
  setCharge(warn: number, live: number): void {
    this.chargeTo.set(warn, live);
  }
  setRain(k: number): void {
    this.weather.x = k;
    this.weatherDeep.x = k;
  }

  update(dt: number): void {
    const step = Math.min(0.1, dt);
    if (this.moving) {
      let busy = false;
      const k = step / TIDE;
      const { now, target } = this;
      for (let i = 0; i < now.length; i++) {
        const d = (target[i] as number) - (now[i] as number);
        if (d === 0) continue;
        now[i] = Math.abs(d) <= k ? (target[i] as number) : (now[i] as number) + Math.sign(d) * k;
        busy = true;
      }
      this.write();
      this.moving = busy;
    }
    const e = 1 - Math.exp(-step * 1.3);
    this.level.value += (this.levelTo - this.level.value) * e;
    this.tint.w += (this.mirrorTo - this.tint.w) * e;
    this.charge.lerp(this.chargeTo, 1 - Math.exp(-step * 12));
    this.depth.value = Math.max(0, Math.min(1, (this.level.value - 0.12) / 0.5));
    if (this.shallow) this.shallow.position.y = this.level.value;
  }

  dispose(): void {
    for (const p of this.parts) p.dispose();
    this.group.clear();
  }
}
