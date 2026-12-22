/**
 * "Kupferstich" shading model — GLSL sources shared by the character, prop and ground programs.
 *
 * One fragment template, three variants (defines):
 *   INK_CHARACTER  skinned figures: per-instance fx uniforms (flash, dissolve, stealth dither, status tint, elite)
 *   INK_PROP       static props / kit pieces: emissive colour = vertex colour
 *   INK_GROUND     ground plane: albedo + wetness from the room's baked canvas drawing, eclipse in the puddles
 * Options of INK_PROP: INK_TALL (see-through window, for buildings), INK_CUT (foreground pieces draw back into a stump)
 *
 * Shading: three flat light bands (light / half tone / shade) per light family instead of smooth diffuse;
 * darkness is drawn as engraved hatching (scale-invariant, anchored in object / world space, so it never swims),
 * cross-hatching once it gets darker; a fresnel ink contour that swells on the unlit side; a thin pale-gold rim
 * on every contour that faces the eclipse; material responses selected by the per-vertex material id (aFx.z).
 */

/** Material ids written by the ModelKit builder into aFx.z. */
export const InkMat = { Cloth: 0, Leather: 1, Metal: 2, Bone: 3, Skin: 4, Crystal: 5, Stone: 6, Foliage: 7, Fur: 8, Wood: 9, Bark: 10 } as const;
export type InkMatId = (typeof InkMat)[keyof typeof InkMat];

export const INK_VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 aFx;
uniform float uTime;
#ifdef INK_CHARACTER
varying float vBulk;
#endif
#ifdef INK_PROP
attribute float aLift;
uniform vec4 uDetail;
varying float vCoarse;
#endif
#ifdef INK_CUT
attribute vec4 aBase;
uniform vec4 uHero[ 2 ];
/** 0..1: how far a piece with its foot at aBase.xy has to make room for a point of interest north of it. */
float inkStepAside( vec2 at, vec2 south, float from, float to ) {
	vec2 d = aBase.xy - at;
	float side = abs( d.x * south.y - d.y * south.x );
	float reach = mod( abs( aBase.z ), 30.0 );
	return smoothstep( from, to, dot( d, south ) ) * ( 1.0 - smoothstep( reach, reach + 1.0, side ) );
}
#endif
varying vec3 vViewPosition;
varying vec3 vNormalV;
varying vec3 vWorldPos;
varying vec3 vObjPos;
varying vec3 vInkColor;
varying vec4 vFx;
void main() {
	vec3 transformed = position;
	vec3 objectNormal = normal;
	vObjPos = position;
	vFx = aFx;
	vInkColor = vec3( 1.0 );
	#ifdef USE_COLOR
		vInkColor = color.rgb;
	#endif
	#ifdef USE_SKINNING
		mat4 boneMatX = getBoneMatrix( skinIndex.x );
		if ( skinIndex.z > 0.5 ) boneMatX += ( getBoneMatrix( skinIndex.y ) - boneMatX ) * ( skinIndex.z / 255.0 );
		transformed = ( boneMatX * vec4( transformed, 1.0 ) ).xyz;
		objectNormal = mat3( boneMatX ) * objectNormal;
	#endif
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
		objectNormal = mat3( instanceMatrix ) * objectNormal;
		vObjPos = worldPosition.xyz;
	#endif
	#ifdef USE_INSTANCING_COLOR
		vInkColor *= instanceColor.rgb;
	#endif
	worldPosition = modelMatrix * worldPosition;
	#ifdef INK_CHARACTER
		vBulk = length( modelMatrix[ 1 ].xyz ); // size of the figure: bosses are built at more than twice the common one
	#endif
	#ifdef INK_PROP
		// leaves, ferns and grass breathe in the wind (roots of the plants stay put)
		if ( aFx.z > 6.5 && aFx.z < 7.5 ) {
			float sway = sin( uTime * 1.1 + worldPosition.x * 0.55 + worldPosition.z * 0.7 ) + 0.5 * sin( uTime * 2.3 + worldPosition.x * 1.9 );
			worldPosition.xz += vec2( 0.03, 0.014 ) * sway * clamp( worldPosition.y, 0.0, 2.5 );
		}
	#endif
	#ifdef INK_CUT
		// The room is a stage with an open front: a tree, column or arch between the camera and a hero (or the middle of
		// the picture) draws back into its foot and leaves a stump. The whole piece moves, so there is no raster and no
		// half a crown, and the contour stays clean.
		if ( aBase.z != 0.0 && worldPosition.y > aBase.w ) {
			vec3 fwd = - vec3( viewMatrix[ 0 ].z, viewMatrix[ 1 ].z, viewMatrix[ 2 ].z );
			vec2 south = - normalize( fwd.xz + vec2( 0.0, - 1e-4 ) );
			vec2 focus = cameraPosition.xz + fwd.xz * ( ( cameraPosition.y - 0.7 ) / max( 0.2, - fwd.y ) );
			// the lower third belongs to the fight and the thumbs: over its whole width
			float gone = smoothstep( 1.4, 3.2, dot( aBase.xy - focus, south ) );
			// an arch (29.5, see chunks.ts) is walked through: it opens while the hero comes up to it
			vec2 span = aBase.z > 29.2 ? vec2( - 1.1, 0.1 ) : vec2( 0.5, 1.7 );
			gone = max( gone, uHero[ 0 ].w * inkStepAside( uHero[ 0 ].xy, south, span.x, span.y ) );
			gone = max( gone, uHero[ 1 ].w * inkStepAside( uHero[ 1 ].xy, south, span.x, span.y ) );
			if ( aBase.z < 0.0 ) {
				// walls and columns are as wide below as above: they only sink (a rest of height keeps their layers apart)
				float above = worldPosition.y - aBase.w;
				worldPosition.y = aBase.w + above * ( 1.0 - 0.96 * gone );
				if ( aBase.z > - 30.0 ) {
					// a column: the shaft closes into its broken face; its capital must not land on it as a slab
					float shut = gone * smoothstep( 0.35, 1.3, above );
					worldPosition.xz = aBase.xy + ( worldPosition.xz - aBase.xy ) * ( 1.0 - 0.98 * shut );
					objectNormal = mix( objectNormal, vec3( 0.0, 1.0, 0.0 ), 0.5 * shut );
				}
			} else {
				vec3 foot = vec3( aBase.x, aBase.w, aBase.y );
				worldPosition.xyz = foot + ( worldPosition.xyz - foot ) * ( 1.0 - gone );
				// what is left closes into a low mound: it looks at the sky, so moss and light settle on it
				objectNormal = mix( objectNormal, vec3( 0.0, 1.0, 0.0 ), smoothstep( 0.5, 1.0, gone ) );
			}
			vFx.x *= 1.0 - gone;
		}
	#endif
	vWorldPos = worldPosition.xyz;
	vec4 mvPosition = viewMatrix * worldPosition;
	gl_Position = projectionMatrix * mvPosition;
	#ifdef INK_PROP
		// The contour is drawn from depth steps (core/postShaders.ts). Little plants are all edges: when a pixel covers
		// more than a leaf they would turn into black scribbles. Their depth sinks towards the ground they grow on as the
		// picture gets coarser, and the line gets thinner with it.
		vCoarse = 0.0;
		if ( aLift > 0.0 ) {
			float metresPerPixel = - 2.0 * mvPosition.z / ( projectionMatrix[ 1 ].y * max( uDetail.y, 1.0 ) );
			// (how much further away the ground is that this pixel would show without the plant)
			float above = max( 0.5, cameraPosition.y - worldPosition.y );
			float d = - mvPosition.z * ( 1.0 + aLift * 8.0 / above * 0.95 * smoothstep( 0.006, 0.028, metresPerPixel ) );
			// twigs thinner than a pixel are nothing but edge and hatching: both step back with the scale
			vCoarse = smoothstep( 0.018, 0.036, metresPerPixel ) * min( 1.0, aLift * 30.0 );
			gl_Position.z = ( projectionMatrix[ 3 ].z - projectionMatrix[ 2 ].z * d ) / d * gl_Position.w;
		}
	#endif
	vViewPosition = - mvPosition.xyz;
	vec3 transformedNormal = normalize( normalMatrix * objectNormal );
	vNormalV = transformedNormal;
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`;

export const INK_FRAGMENT = /* glsl */ `
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>

uniform vec3 uInk;
uniform vec4 uCorona;
uniform vec4 uHatch;
uniform vec4 uTone;
uniform vec4 uLightMapXf;
uniform vec3 uGlowA;
uniform vec3 uGlowB;
uniform vec3 uEclipseDirW;
uniform float uTime;
uniform vec4 uHero[ 2 ];
uniform vec4 uMoss;
uniform vec4 uGloom;
uniform vec4 uGloomRing;
uniform sampler2D tInkNoise;
uniform sampler2D tLightMap;
#ifdef INK_CHARACTER
uniform vec4 uFxA;
uniform vec4 uFxB;
uniform vec4 uFxC;
uniform vec4 uFxD;
uniform vec4 uFxE;
uniform vec4 uFxF;
#endif
#ifdef INK_GROUND
uniform sampler2D tGround;
uniform vec4 uGroundXf;
uniform vec4 uWater;
uniform vec4 uDetail;
#endif

varying vec3 vViewPosition;
varying vec3 vNormalV;
varying vec3 vWorldPos;
varying vec3 vObjPos;
varying vec3 vInkColor;
varying vec4 vFx;
#ifdef INK_CHARACTER
varying float vBulk;
#endif
#ifdef INK_PROP
varying float vCoarse;
#endif

float inkLum( vec3 c ) { return dot( c, vec3( 0.299, 0.587, 0.114 ) ); }
float inkHash3( vec3 p ) {
	p = fract( p * 0.3183099 + 0.1 );
	p *= 17.0;
	return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float inkIgn( vec2 p ) {
	return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) );
}
/** Crisp but anti-aliased threshold: the edge of a flat tone. */
float inkBand( float x, float edge ) {
	float w = max( fwidth( x ) * 0.9, 0.004 );
	return smoothstep( edge - w, edge + w, x );
}
/** Box-filtered coverage of a line of half width w at distance s (same units), pixel size aa. */
float inkCover( float s, float w, float aa ) {
	return clamp( ( w - s ) / aa + 0.5, 0.0, 1.0 ) - clamp( ( - w - s ) / aa + 0.5, 0.0, 1.0 );
}
/**
 * Engraved hatching. p = anchored position (object or world space), axis = unit direction across the lines,
 * along = unit direction along them, width = 0..1 tone (0 none … 1 solid), fp = pixel footprint of p.
 * Line spacing stays ~uHatch.x pixels at any zoom: octaves of lines cross-fade (new lines grow in between the
 * old ones), every stroke swells and breaks along its length like a burin line.
 */
float inkHatch( vec3 p, vec3 axis, vec3 along, float width, float fp ) {
	if ( width <= 0.002 ) return 0.0;
	float lf = - log2( max( uHatch.x * fp, 1e-5 ) );
	float o = floor( lf );
	float t = lf - o;
	float f0 = exp2( o );
	float wob = texture2D( tInkNoise, vec2( dot( p, along ), dot( p, axis ) ) * 0.045 ).b - 0.5;
	float u = ( dot( p, axis ) + wob * 0.05 ) * f0 + wob * 0.5;
	vec3 dpx = dFdx( p );
	vec3 dpy = dFdy( p );
	float aa = length( vec2( dot( dpx, axis ), dot( dpy, axis ) ) ) * f0 * 4.0 + 1e-4;
	float se = abs( u - floor( u + 0.5 ) ) * 4.0;
	float so = 2.0 - se;
	float line = floor( u * 2.0 + 0.5 ) / ( 2.0 * f0 );
	float n = texture2D( tInkNoise, vec2( dot( p, along ) * 0.085 + line * 0.37, line * 5.37 ) ).r;
	float swell = 0.45 + n * 1.15;
	float gaps = smoothstep( 0.0, 0.2, n - ( 0.72 - width * 1.5 ) );
	float w = width * swell * gaps;
	float c = max( inkCover( se, w * ( 2.0 - t ), aa ), inkCover( so, w * t, aa ) );
	// lines too dense to resolve dissolve into their average tone instead of shimmering
	return mix( c, min( 1.0, width * 0.8 ), smoothstep( 1.2, 2.6, aa ) );
}
/** Stipple: dots that multiply with darkness (moss, foliage, stone, skin shadow). q in metres. */
float inkStipple( vec2 q, float dark, float fp ) {
	float n = texture2D( tInkNoise, q * 0.36 ).g;
	float n2 = texture2D( tInkNoise, q * 0.09 + 0.31 ).r;
	float th = dark * ( 0.34 + 0.3 * n2 );
	float aa = clamp( fp * 24.0, 0.04, 0.5 );
	return ( 1.0 - smoothstep( th - aa, th + aa, n ) ) * smoothstep( 0.02, 0.12, dark );
}

void main() {
	vec3 albedo = vInkColor;
	float emissive = vFx.x;
	float gloss = vFx.y;
	float matId = floor( vFx.z + 0.5 );
	float cavity = min( vFx.w, 1.0 );
	float ridge = max( vFx.w - 1.0, 0.0 );

	#ifdef INK_CHARACTER
		// mask: 2 + e = glow of the held item, -1 = cloth that takes the dye
		float held = step( 1.5, emissive );
		emissive -= 2.0 * held;
		if ( emissive < -0.5 ) {
			emissive = 0.0;
			float clothLum = dot( albedo, vec3( 0.3333 ) );
			albedo = mix( albedo, uFxF.rgb * clamp( 0.45 + clothLum * 3.2, 0.5, 1.5 ), uFxF.a );
		}
		// dithered opacity (stealth, spawn fade) and noise dissolve (death) — stays in the opaque pass
		if ( uFxB.z < 0.995 && inkIgn( gl_FragCoord.xy ) > uFxB.z ) discard;
		float dissolveN = inkHash3( floor( vObjPos * 11.0 ) ) * 0.75 + inkHash3( floor( vObjPos * 23.0 ) ) * 0.25;
		if ( uFxC.a > 1.5 ) {
			// afterimage: straight engraver's lines in the picture plane, they dry out with the dissolve value
			if ( abs( fract( ( vViewPosition.x * 0.8 + vViewPosition.y ) * 6.5 ) - 0.5 ) * 2.0 < uFxB.y ) discard;
		} else if ( uFxB.y > 0.0 && dissolveN < uFxB.y ) discard;
		// A boss between the lens and a hero opens like a cut sheet of paper: a window with one torn edge, never a raster.
		// Common enemies and the heroes stay whole. Only for the steep view of the fight, not for close-ups.
		if ( vBulk > 1.9 && viewMatrix[ 1 ].z > 0.55 ) for ( int i = 0; i < 2; i ++ ) {
			if ( uHero[ i ].w <= 0.4 ) continue;
			vec3 hv = ( viewMatrix * vec4( uHero[ i ].x, 0.95, uHero[ i ].y, 1.0 ) ).xyz;
			if ( vViewPosition.z + hv.z > - 0.7 ) continue;
			// metres at the depth of the hero
			vec2 off = vViewPosition.xy * ( hv.z / vViewPosition.z ) - hv.xy;
			float torn = texture2D( tInkNoise, off * 0.11 + 0.37 ).b * 0.3;
			if ( length( off * vec2( 1.0, 0.9 ) ) < 1.15 + torn ) discard;
		}
		{
			float lum0 = dot( albedo, vec3( 0.3333 ) );
			albedo = mix( albedo, uFxC.rgb * ( 0.18 + lum0 * 1.9 ), uFxC.a * 0.7 );
			albedo = mix( albedo, vec3( 0.42, 0.66, 0.9 ) * ( 0.16 + lum0 * 1.3 ), uFxD.a * 0.75 );
			gloss = max( gloss, uFxD.a * 0.8 );
		}
	#endif

	#ifdef INK_TALL
		// a dithered window in everything tall that stands between the camera and a hero
		for ( int i = 0; i < 2; i ++ ) {
			if ( uHero[ i ].w <= 0.0 ) continue;
			vec3 hv = ( viewMatrix * vec4( uHero[ i ].x, 0.9, uHero[ i ].y, 1.0 ) ).xyz;
			float ahead = vViewPosition.z + hv.z;
			vec2 off = - vViewPosition.xy / vViewPosition.z - hv.xy / - hv.z;
			float hole = 1.0 - smoothstep( 0.085, 0.15, length( off * vec2( 1.0, 0.85 ) ) );
			if ( ahead < - 0.9 && hole * 0.86 > inkIgn( gl_FragCoord.xy ) ) discard;
			// crowns right in front of the lens (the camera moves in for dialogues, small rooms) would fill the picture
			float close = 1.0 - smoothstep( 0.52, 0.74, vViewPosition.z / max( 0.1, - hv.z ) );
			if ( close > inkIgn( gl_FragCoord.xy ) ) discard;
		}
	#endif

	vec3 N = normalize( vNormalV );
	#ifdef DOUBLE_SIDED
		N *= gl_FrontFacing ? 1.0 : - 1.0;
	#endif
	vec3 V = normalize( vViewPosition );
	float ndv = saturate( dot( N, V ) );
	vec3 Nw = normalize( ( vec4( N, 0.0 ) * viewMatrix ).xyz );
	float fres = 1.0 - ndv;

	// 0..1: a cushion of moss or leaves that looks at the sky (it keeps its drawn grain in full light)
	float nap = 0.0;
	#ifdef INK_PROP
		// moss settles on everything old that looks at the sky: weathered stone and bark, thinning out with height
		if ( matId > 9.5 || ( matId > 5.5 && matId < 6.5 && uMoss.a > 0.0 && gloss < 0.05 && vWorldPos.y > - 0.4 ) ) {
			vec2 mq = vWorldPos.xz + vWorldPos.y * vec2( 0.31, 0.57 );
			float mn = texture2D( tInkNoise, mq * 0.052 ).b * 0.62 + texture2D( tInkNoise, mq * 0.19 ).r * 0.38;
			float grow = Nw.y * 0.62 + mn * 0.9 - vWorldPos.y * 0.075 - ( matId > 9.5 ? 0.78 : 0.88 ) + ( 1.0 - uMoss.a );
			float mossy = inkBand( grow, 0.0 );
			float rim = mossy * ( 1.0 - inkBand( grow, 0.05 ) );
			albedo = mix( albedo, uMoss.rgb * ( 0.7 + 0.6 * mn ), mossy );
			albedo *= 1.0 - 0.45 * rim;
			if ( mossy > 0.5 ) matId = 7.0;
		}
		if ( matId > 6.5 && matId < 7.5 ) {
			nap = smoothstep( 0.55, 0.85, Nw.y );
			vec4 grain = texture2D( tInkNoise, vWorldPos.xz * 0.27 );
			albedo *= mix( 1.0, 0.74 + 0.44 * smoothstep( 0.3, 0.7, grain.b * 0.6 + grain.r * 0.4 ), nap );
		}
	#endif

	vec4 lm = texture2D( tLightMap, vWorldPos.xz * uLightMapXf.xy + uLightMapXf.zw );
	float wet = 0.0;
	#ifdef INK_GROUND
		vec4 gtex = texture2D( tGround, vWorldPos.xz * uGroundXf.xy + uGroundXf.zw );
		albedo *= gtex.rgb;
		// (dry ground needs no ragged shore; the margin keeps the derivatives of the drawn shoreline intact)
		float shore = lm.a > 0.12 ? lm.a + ( texture2D( tInkNoise, vWorldPos.xz * 0.23 ).b - 0.5 ) * 0.3 : lm.a;
		wet = smoothstep( 0.44, 0.52, shore );
	#endif

	// ── who gets the eclipse at all: canopy cookie + the corona that travels with the heroes ─────────────────
	float cookie = mix( smoothstep( 0.41, 0.53, lm.r ), 1.0, smoothstep( 1.6, 3.2, vWorldPos.y ) );
	// the corona never leaves the two heroes: a soft, ragged pool of light travels with each of them
	float nearHero = 0.0;
	{
		vec2 hd = vec2( length( vWorldPos.xz - uHero[ 0 ].xy ), length( vWorldPos.xz - uHero[ 1 ].xy ) );
		vec2 hr = vec2( uHero[ 0 ].z, uHero[ 1 ].z );
		if ( any( lessThan( hd, hr ) ) ) {
			hd += texture2D( tInkNoise, vWorldPos.xz * 0.13 ).b * 0.9;
			vec2 pool = ( 1.0 - smoothstep( hr * 0.45, hr, hd ) ) * vec2( uHero[ 0 ].w, uHero[ 1 ].w );
			nearHero = max( pool.x, pool.y );
		}
	}
	cookie = max( cookie, nearHero );
	#ifdef INK_CHARACTER
		cookie = max( cookie, 0.62 ); // actors always catch some of the corona: they must read in the deepest shade
	#endif

	// ── eclipse (key) light: two crisp bands, cut by the shadow map and the baked canopy cookie ──────────────
	vec3 keyCol = vec3( 0.0 );
	vec3 L = vec3( 0.0, 1.0, 0.0 );
	float ndl = 0.0;
	float sh = 1.0;
	#if NUM_DIR_LIGHTS > 0
		L = directionalLights[ 0 ].direction;
		keyCol = directionalLights[ 0 ].color * RECIPROCAL_PI;
		ndl = dot( N, L );
		#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
			// the shadow filter is the most expensive read: skip it where the canopy swallows the light anyway
			if ( receiveShadow && cookie > 0.0 ) sh = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
		#endif
	#endif
	float wrap = ndl * 0.5 + 0.5;
	float keyVis = inkBand( sh, 0.5 ) * cookie;
	float skinLike = step( 3.5, matId ) * step( matId, 4.5 );
	float lightBand = inkBand( wrap, 0.66 ) * keyVis;
	float midBand = inkBand( wrap, mix( 0.43, 0.5, skinLike ) ) * keyVis;
	float keyLevel = midBand * 0.42 + lightBand * 0.58;

	// ── ambient + cool fill (second directional light) so forms still turn inside the shade ─────────────────
	vec3 amb = ambientLightColor;
	#if NUM_HEMI_LIGHTS > 0
		amb += mix( hemisphereLights[ 0 ].groundColor, hemisphereLights[ 0 ].skyColor, dot( N, hemisphereLights[ 0 ].direction ) * 0.5 + 0.5 );
	#endif
	amb *= RECIPROCAL_PI;
	vec3 fill = vec3( 0.0 );
	#if NUM_DIR_LIGHTS > 1
		fill = directionalLights[ 1 ].color * RECIPROCAL_PI * inkBand( dot( N, directionalLights[ 1 ].direction ) * 0.5 + 0.5, 0.6 );
	#endif

	// ── pooled point lights: quantised too, so a torch draws a pool with an edge ────────────────────────────
	vec3 pointSum = vec3( 0.0 );
	#if NUM_POINT_LIGHTS > 0
		for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
			vec3 lv = pointLights[ i ].position + vViewPosition;
			float dist = length( lv );
			float att = getDistanceAttenuation( dist, pointLights[ i ].distance, pointLights[ i ].decay );
			float nl = dot( N, lv / max( dist, 1e-4 ) ) * 0.5 + 0.5;
			pointSum += pointLights[ i ].color * ( att * nl * nl );
		}
		pointSum *= RECIPROCAL_PI;
		float pl = inkLum( pointSum );
		float pq = inkBand( pl, 0.09 ) * 0.4 + inkBand( pl, 0.34 ) * 0.6;
		pointSum = pointSum / max( pl, 1e-4 ) * min( pl, 1.4 ) * ( 0.35 + 0.65 * pq );
	#endif

	// ── baked glow pools of the room (bioluminescence, lanterns): unlimited static lights from the cookie ───
	float upish = 0.6 + 0.4 * ( 1.0 - saturate( Nw.y ) );
	vec3 glow = ( uGlowA * lm.g * lm.g + uGlowB * lm.b * lm.b ) * 1.6;
	#ifndef INK_GROUND
		glow *= upish * exp( - max( vWorldPos.y, 0.0 ) * 0.95 );
	#endif
	#ifdef INK_CHARACTER
		glow *= 0.45;
	#endif

	vec3 light = amb + fill * 0.55 + keyCol * keyLevel + pointSum + glow;
	vec3 lightRef = amb + keyCol;
	float tone = saturate( inkLum( light ) / max( inkLum( lightRef ), 1e-3 ) );
	// the shade is a tinted wash, not black paint: lift it towards a mid tone and let the LINES carry the darkness
	float floorTone = uTone.x;
	#ifdef INK_CHARACTER
		floorTone = max( floorTone, 0.66 );
	#endif
	#ifdef INK_GROUND
		floorTone = max( floorTone, uTone.z );
	#endif
	// (uTone.z: rooms that ask for a comfortably light floor in the shade; the calm ground carries the figures)
	float lift = min( mix( floorTone, 1.0, tone ) / max( tone, 0.06 ), 4.0 + 6.0 * max( 0.0, floorTone - 0.66 ) );
	float depth = ( 1.0 - smoothstep( 0.04, 0.42, lm.r ) ) * ( 1.0 - smoothstep( 1.6, 3.2, vWorldPos.y ) ) * ( 1.0 - nearHero );
	float dark = saturate( ( 1.0 - tone ) * ( 0.72 + 0.28 * depth ) + depth * ( 1.0 - keyVis ) * uTone.y );
	dark = saturate( dark + ( 1.0 - cavity ) * 0.6 );

	vec3 col = albedo * light * lift;
	// worn edges catch the light: a thin pale line on ridges, strongest on metal, stone and bone
	col += albedo * keyCol * ridge * keyLevel * 1.1;

	// ── material responses ──────────────────────────────────────────────────────────────────────────────────
	vec3 H = normalize( L + V );
	float ndh = saturate( dot( N, H ) );
	float hatchAmt = 1.0;
	float stippleAmt = 0.0;
	if ( matId > 1.5 && matId < 2.5 ) {
		// metal: dark horizon stripe before the lit band, hard glint, bright grazing edge
		float stripe = inkBand( wrap, 0.5 ) * ( 1.0 - inkBand( wrap, 0.64 ) );
		col *= 1.0 - 0.5 * stripe;
		float glint = inkBand( pow( ndh, 48.0 ), 0.42 ) * keyVis;
		col += keyCol * glint * ( 0.9 + gloss );
		col += ( amb + keyCol * 0.3 ) * albedo * inkBand( fres, 0.7 ) * 1.3;
		hatchAmt = 0.8;
	} else if ( matId > 3.5 && matId < 4.5 ) {
		// skin: clean, warm terminator, shadows as stipple instead of lines
		float term = midBand * ( 1.0 - lightBand );
		col += albedo * vec3( 0.5, 0.12, 0.08 ) * term * inkLum( keyCol ) * 0.5;
		hatchAmt = 0.35;
		stippleAmt = 0.5;
	} else if ( matId > 4.5 && matId < 5.5 ) {
		hatchAmt = 0.0;
	} else if ( matId > 5.5 && matId < 6.5 ) {
		hatchAmt = 0.6;
		stippleAmt = 0.6;
	} else if ( matId > 6.5 && matId < 7.5 ) {
		hatchAmt = 0.3;
		stippleAmt = 1.0;
	} else if ( matId > 0.5 && matId < 1.5 ) {
		// leather: a soft, broad sheen band
		col += keyCol * albedo * inkBand( pow( ndh, 9.0 ), 0.55 ) * keyVis * 0.8;
		stippleAmt = 0.3;
	}
	if ( gloss > 0.05 && ( matId < 1.5 || matId > 2.5 ) ) {
		float glint = inkBand( pow( ndh, mix( 14.0, 70.0, gloss ) ), 0.5 ) * keyVis;
		col += keyCol * glint * gloss * 1.2;
	}

	// ── engraved shadows ────────────────────────────────────────────────────────────────────────────────────
	float fp = length( vec2( length( dFdx( vObjPos ) ), length( dFdy( vObjPos ) ) ) ) * 0.7071;
	#ifdef INK_GROUND
		vec3 ax1 = vec3( cos( uHatch.z ), 0.0, sin( uHatch.z ) );
		vec3 al1 = vec3( - ax1.z, 0.0, ax1.x );
		vec3 ax2 = vec3( cos( uHatch.z + 1.15 ), 0.0, sin( uHatch.z + 1.15 ) );
		vec3 al2 = vec3( - ax2.z, 0.0, ax2.x );
		vec3 hp = vWorldPos;
		hatchAmt = 1.0 - wet;
	#else
		vec3 ax1 = vec3( 0.6247, 0.6247, 0.4685 );
		vec3 al1 = vec3( - 0.7071, 0.7071, 0.0 );
		vec3 ax2 = vec3( - 0.5298, 0.7064, 0.4695 );
		vec3 al2 = vec3( 0.8, 0.6, 0.0 );
		vec3 hp = vObjPos;
		if ( vFx.z > 8.5 || ( matId > 2.5 && matId < 3.5 ) ) {
			// wood / bone grain: strokes follow the length of the part
			ax1 = vec3( 0.9363, 0.1404, 0.3220 );
			al1 = vec3( 0.0, 1.0, 0.0 );
		}
	#endif
	#ifdef INK_GROUND
		// the floor stays quiet: one set of open lines in the half shade, flat wash in the deep dark
		// — lines gather where light turns into shade (pool rims, cast shadows) and thin out into loose patches beyond
		float rimw = smoothstep( 0.31, 0.42, lm.r );
		float shade = smoothstep( 0.34, 0.6, dark );
		float loose = shade > 0.0 && rimw < 1.0 ? smoothstep( 0.5, 0.72, texture2D( tInkNoise, vWorldPos.xz * 0.034 ).a ) : 0.0;
		float w1 = shade * ( 1.0 - 0.6 * smoothstep( 0.66, 0.95, dark ) ) * mix( 0.62 * loose, 1.0, rimw ) * 0.4 * hatchAmt;
		float w2 = 0.0;
		col *= 1.0 - 0.28 * smoothstep( 0.6, 1.0, dark ) * ( 1.0 - wet ) * ( uTone.z > 0.0 ? 1.0 - smoothstep( 0.06, 0.24, lm.r ) : 1.0 );
	#else
		float w1 = smoothstep( 0.3, 1.0, dark ) * 0.55 * hatchAmt;
		float w2 = smoothstep( 0.82, 1.0, dark ) * 0.3 * hatchAmt;
	#endif
	float hatch = max( inkHatch( hp, ax1, al1, w1, fp ), inkHatch( hp, ax2, al2, w2, fp ) );
	float grainy = max( dark, nap * 0.5 );
	if ( grainy * stippleAmt > 0.02 ) {
		vec3 an = abs( Nw );
		vec2 sq = an.y > 0.6 ? vWorldPos.xz : ( an.x > an.z ? hp.zy : hp.xy );
		hatch = max( hatch, inkStipple( sq, grainy * stippleAmt, fp ) * uHatch.w );
	}
	float hatchStrength = uHatch.y;
	#ifdef INK_PROP
		hatchStrength *= 1.0 - 0.6 * vCoarse;
	#endif
	#ifdef INK_CHARACTER
		hatchStrength *= 0.72;
	#endif
	#ifdef INK_GROUND
		hatchStrength *= 0.82;
	#endif
	col = mix( col, uInk * ( 1.0 + inkLum( light ) * 1.5 ), hatch * hatchStrength );

	#ifdef INK_GROUND
		// ── puddles and ponds mirror the eclipse: black disc, pale-gold corona ──────────────────────────────
		if ( wet > 0.001 ) {
			vec3 Vw = normalize( cameraPosition - vWorldPos );
			vec2 rip = ( texture2D( tInkNoise, vWorldPos.xz * 0.11 + vec2( uTime * 0.013, - uTime * 0.009 ) ).rb - 0.5 ) * uWater.w * ( 0.4 + 0.6 * uDetail.x );
			vec3 R = normalize( vec3( - Vw.x + rip.x, Vw.y, - Vw.z + rip.y ) );
			float ca = dot( R, uEclipseDirW );
			// angular distance from the disc centre and direction around it: drawn corona streamers
			float ad = acos( clamp( ca, - 1.0, 1.0 ) );
			vec3 er = normalize( cross( vec3( 0.0, 1.0, 0.0 ), uEclipseDirW ) );
			vec3 eu = cross( uEclipseDirW, er );
			float ang = atan( dot( R, er ), dot( R, eu ) );
			float rad = uWater.x;
			float disc = 1.0 - smoothstep( rad * 0.97, rad * 1.03, ad );
			float ray = texture2D( tInkNoise, vec2( ang * 0.955, 0.37 ) ).r;
			// 'simple' liquids keep the drawn rays and lose their fine structure and the bend of the ripples
			float ray2 = 0.5;
			float bend = 0.5;
			if ( uDetail.x > 0.5 ) {
				ray2 = texture2D( tInkNoise, vec2( ang * 2.387, 0.81 ) ).r;
				bend = texture2D( tInkNoise, vWorldPos.xz * 0.05 + uTime * 0.006 ).b;
			}
			float reach = rad * ( 1.25 + 2.6 * ray * ray + 0.5 * ray2 );
			float streamer = ( 1.0 - smoothstep( rad, reach, ad ) );
			float halo = 1.0 - smoothstep( rad, uWater.y, ad );
			float ring = ( 1.0 - smoothstep( rad * 1.03, rad * 1.22, ad ) ) * ( 1.0 - disc );
			vec3 water = uInk * 0.9 + amb * vec3( 0.05, 0.075, 0.11 ) + albedo * amb * 0.25;
			water += uCorona.rgb * ( halo * halo * halo * 0.1 + streamer * streamer * 0.7 + ring * 2.6 ) * uWater.z * ( 1.0 - disc );
			water = mix( water, uInk * 0.35, disc );
			// engraved ripples: open horizontal lines that bend with the swell
			float wl = ( vWorldPos.z + ( bend - 0.5 ) * 1.6 ) * 3.2;
			float wlf = abs( fract( wl ) - 0.5 ) * 2.0;
			float wbreak = texture2D( tInkNoise, vec2( vWorldPos.x * 0.07 + floor( wl ) * 0.31 + uTime * 0.008, floor( wl ) * 0.17 ) ).r;
			float wline = inkCover( wlf, 0.11, fwidth( wl ) * 2.0 + 1e-4 ) * smoothstep( 0.5, 0.66, wbreak ) * ( 1.0 - disc );
			water += ( amb * 0.35 + uCorona.rgb * ( halo * 0.5 ) ) * wline;
			water += glow * 0.35 * ( 1.0 - disc );
			col = mix( col, water, wet );
		}
		if ( lm.a > 0.25 ) {
			// drawn shoreline: ink contour outside, a thin light line inside
			float sw = max( fwidth( shore ) * 1.5, 0.004 );
			col = mix( col, uInk, ( 1.0 - smoothstep( sw * 0.4, sw * 1.4, abs( shore - 0.44 ) ) ) * 0.9 );
			col += ( keyCol * keyVis + amb ) * 0.32 * ( 1.0 - smoothstep( sw * 0.3, sw * 1.2, abs( shore - 0.56 ) ) ) * wet;
		}
	#else
		// ── contours: ink swells on the unlit side, a pale-gold thread on every edge that faces the eclipse ─
		float toward = smoothstep( - 0.25, 0.45, ndl );
		float inkEdge = inkBand( fres + ( 1.0 - toward ) * 0.14, 0.87 );
		#ifdef INK_PROP
			inkEdge *= 1.0 - 0.8 * vCoarse;
		#endif
		col = mix( col, uInk, inkEdge * 0.9 );
		float corona = inkBand( fres * ( 0.55 + 0.45 * toward ), 0.6 ) * toward * ( 1.0 - inkEdge ) * ( 0.35 + 0.65 * cookie );
		if ( matId > 6.5 && matId < 8.5 ) corona *= 0.3; // fur and leaves are drawn by their edges, not gilded
		#ifdef INK_CHARACTER
			col += uCorona.rgb * ( uCorona.a * corona );
		#else
			col += uCorona.rgb * ( uCorona.a * corona * 0.3 );
		#endif
	#endif

	// ── limited sight: beyond the light of the heroes the plate is hatched shut ──────────────────────────────
	if ( uGloom.x + uGloomRing.w > 0.001 ) {
		float gn = texture2D( tInkNoise, vWorldPos.xz * 0.083 ).b - 0.5;
		float far = 1e3;
		if ( uHero[ 0 ].w > 0.01 ) far = min( far, length( vWorldPos.xz - uHero[ 0 ].xy ) );
		if ( uHero[ 1 ].w > 0.01 ) far = min( far, length( vWorldPos.xz - uHero[ 1 ].xy ) );
		if ( far > 999.0 ) far = 0.0;
		float gloom = uGloom.x * smoothstep( uGloom.y, uGloom.y * 1.3 + 2.4, far + gn * 2.2 );
		gloom = max( gloom, uGloomRing.w * smoothstep( - 1.4, 1.8, length( vWorldPos.xz - uGloomRing.xy ) + gn * 2.6 - uGloomRing.z ) );
		// lamps, fires and glowing plants cut their own hole into it
		gloom *= 1.0 - 0.75 * saturate( inkLum( glow ) * 1.3 + inkLum( pointSum ) * 1.6 );
		#ifdef INK_CHARACTER
			gloom *= 0.5; // whoever comes out of the dark is seen before he strikes
		#endif
		vec3 gx = vec3( 0.7986, 0.0, 0.6018 );
		float gl = inkHatch( vWorldPos + vWorldPos.y * vec3( 0.4, 0.0, 0.7 ), gx, vec3( - gx.z, 0.0, gx.x ), smoothstep( 0.08, 0.95, gloom ) * 0.62, fp );
		col *= 1.0 - gloom * 0.76;
		col = mix( col, uInk * ( 0.8 + inkLum( light ) * 0.4 ), max( gl * 0.9 * smoothstep( 0.05, 0.25, gloom ), gloom * 0.36 ) );
	}

	// ── luminous parts: burning gold leaf / glowing ink ─────────────────────────────────────────────────────
	#ifdef INK_CHARACTER
		{
			// a saturated body with a white-hot heart where the surface looks at us: glowing ink, not a lit plane
			vec4 src = held > 0.5 && uFxE.a > 0.0 ? uFxE : uFxA;
			vec3 hot = src.rgb * ( src.a * 0.62 ) + vec3( uFxA.a * 0.1 ) * pow( ndv, 6.0 );
			col = mix( col, hot, saturate( emissive ) );
		}
		// figures never sink into the dark ground
		col += albedo * 0.035;
		// elite / shield contour glow
		col += uFxD.rgb * ( uFxB.w * ( 0.02 + inkBand( fres, 0.62 ) * 1.3 ) );
		// dissolve edge burns in the accent colour
		float burn = ( 1.0 - smoothstep( uFxB.y, uFxB.y + 0.12, dissolveN ) ) * step( 0.001, uFxB.y );
		col += uFxA.rgb * ( burn * 2.5 );
		col += uFxC.rgb * ( uFxC.a * 0.08 );
		// hit flash: the figure turns to bare paper for a moment
		col = mix( col, vec3( 1.9, 1.75, 1.45 ), uFxB.x * 0.9 );
		// afterimage (tint amount 1..2): a flat silhouette cut out of coloured paper
		col = mix( col, uFxC.rgb * ( 0.62 + 0.8 * inkBand( fres, 0.5 ) ), saturate( uFxC.a - 1.0 ) );
	#else
		col = mix( col, vInkColor * 2.4 * ( 0.6 + 0.4 * ndv ), saturate( emissive ) );
	#endif

	gl_FragColor = vec4( col, 1.0 );
	#include <fog_fragment>
}`;
