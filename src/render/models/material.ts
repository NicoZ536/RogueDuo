/**
 * Shared character material: MeshStandardMaterial patched through onBeforeCompile.
 *
 * Every character instance owns a light-weight material object (so it can carry its own uniform values), but all
 * of them compile to ONE WebGL program: the patch function and the cache key are identical.
 *
 * Per-instance uniforms (packed into four vec4):
 *   uFxA  rgb = accent / emissive colour, a = emissive intensity
 *   uFxB  x = hit flash 0..1, y = dissolve 0..1, z = opacity 0..1 (dithered: stealth, spawn fade), w = elite glow
 *   uFxC  rgb = status tint colour, a = tint amount
 *   uFxD  rgb = elite / outline colour, a = frost amount (desaturate + gloss)
 * Shared uniforms: uRimColor / uRimStrength (light rig), uTime.
 *
 * Skinning is single-bone rigid: only skinIndex.x is read (one bone matrix fetch per vertex).
 */
import { Color, FrontSide, MeshDepthMaterial, MeshStandardMaterial, Vector4 } from 'three';
import type { IUniform } from 'three';

export interface CharacterUniforms {
  uFxA: { value: Vector4 };
  uFxB: { value: Vector4 };
  uFxC: { value: Vector4 };
  uFxD: { value: Vector4 };
}

export interface SharedCharacterUniforms {
  uRimColor: { value: Color };
  uRimStrength: { value: number };
  uTime: { value: number };
}

/** Process-wide shared uniforms; the renderer points the rim entries at the light rig's values each frame. */
export const sharedCharacterUniforms: SharedCharacterUniforms = {
  uRimColor: { value: new Color(0x8f86ff) },
  uRimStrength: { value: 0.5 },
  uTime: { value: 0 },
};

const SKIN_BASE = /* glsl */ `
#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
#endif
`;
const SKIN_NORMAL = /* glsl */ `
#ifdef USE_SKINNING
	objectNormal = mat3( boneMatX ) * objectNormal;
#endif
`;
const SKIN_VERTEX = /* glsl */ `
#ifdef USE_SKINNING
	transformed = ( boneMatX * vec4( transformed, 1.0 ) ).xyz;
#endif
`;

function patchSkinning(vertex: string): string {
  return vertex
    .replace('#include <skinbase_vertex>', SKIN_BASE)
    .replace('#include <skinnormal_vertex>', SKIN_NORMAL)
    .replace('#include <skinning_vertex>', SKIN_VERTEX);
}

const FRAG_PARS = /* glsl */ `
uniform vec4 uFxA;
uniform vec4 uFxB;
uniform vec4 uFxC;
uniform vec4 uFxD;
uniform vec3 uRimColor;
uniform float uRimStrength;
uniform float uTime;
varying vec2 vFx;
varying vec3 vObjPos;
float rdeHash( vec3 p ) {
	p = fract( p * 0.3183099 + 0.1 );
	p *= 17.0;
	return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float rdeIgn( vec2 p ) {
	return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) );
}
`;

const FRAG_DISCARD = /* glsl */ `
	// dithered opacity (stealth, spawn fade) and noise dissolve (death) — stays in the opaque pass
	if ( uFxB.z < 0.995 && rdeIgn( gl_FragCoord.xy ) > uFxB.z ) discard;
	float rdeNoise = rdeHash( floor( vObjPos * 11.0 ) ) * 0.75 + rdeHash( floor( vObjPos * 23.0 ) ) * 0.25;
	if ( uFxB.y > 0.0 && rdeNoise < uFxB.y ) discard;
`;

const FRAG_ALBEDO = /* glsl */ `
	// status tint: wash the albedo towards the tint colour, keeping value contrast
	{
		float lum = dot( diffuseColor.rgb, vec3( 0.3333 ) );
		diffuseColor.rgb = mix( diffuseColor.rgb, uFxC.rgb * ( 0.18 + lum * 1.9 ), uFxC.a * 0.7 );
		// frost: pale, desaturated
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.66, 0.9 ) * ( 0.16 + lum * 1.3 ), uFxD.a * 0.75 );
	}
`;

const FRAG_SURFACE = /* glsl */ `
	{
		float gloss = max( vFx.y, uFxD.a * 0.8 );
		roughnessFactor = mix( roughnessFactor, 0.34, gloss );
		metalnessFactor = mix( metalnessFactor, 0.35, vFx.y );
	}
`;

const FRAG_EMISSIVE = /* glsl */ `
	// emissive parts keep a hint of facet shading so crystals do not turn into flat white shapes
	totalEmissiveRadiance += uFxA.rgb * ( uFxA.a * vFx.x * ( 0.55 + 0.45 * saturate( dot( normal, normalize( vViewPosition ) ) ) ) );
	totalEmissiveRadiance += uFxC.rgb * ( uFxC.a * 0.1 );
`;

const FRAG_FINAL = /* glsl */ `
	{
		float ndv = saturate( dot( normal, normalize( vViewPosition ) ) );
		float fres = pow( 1.0 - ndv, 3.2 );
		// coloured rim light: strongest on facets that face up (world space), fading towards the feet
		vec3 rdeWorldN = inverseTransformDirection( normal, viewMatrix );
		outgoingLight += uRimColor * ( uRimStrength * fres * ( 0.25 + 0.75 * saturate( rdeWorldN.y * 0.6 + 0.6 ) ) );
		// characters never sink into the dark ground: a little self-illumination of their own colours
		outgoingLight += diffuseColor.rgb * 0.11;
		// elite outline glow
		outgoingLight += uFxD.rgb * ( uFxB.w * ( 0.03 + fres * 1.7 ) );
		// dissolve edge burns in the accent colour
		float edge = ( 1.0 - smoothstep( uFxB.y, uFxB.y + 0.12, rdeNoise ) ) * step( 0.001, uFxB.y );
		outgoingLight += uFxA.rgb * ( edge * 2.5 );
		// hit flash
		outgoingLight = mix( outgoingLight, vec3( 1.7 ), uFxB.x * 0.9 );
	}
`;

function onBeforeCompileCharacter(this: MeshStandardMaterial, shader: { uniforms: Record<string, IUniform>; vertexShader: string; fragmentShader: string }): void {
  const own = this.userData.fx as CharacterUniforms;
  shader.uniforms.uFxA = own.uFxA;
  shader.uniforms.uFxB = own.uFxB;
  shader.uniforms.uFxC = own.uFxC;
  shader.uniforms.uFxD = own.uFxD;
  shader.uniforms.uRimColor = sharedCharacterUniforms.uRimColor;
  shader.uniforms.uRimStrength = sharedCharacterUniforms.uRimStrength;
  shader.uniforms.uTime = sharedCharacterUniforms.uTime;

  shader.vertexShader = patchSkinning(shader.vertexShader)
    .replace('#include <common>', '#include <common>\nattribute vec2 aFx;\nvarying vec2 vFx;\nvarying vec3 vObjPos;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFx = aFx;\n\tvObjPos = position;');

  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FRAG_DISCARD)
    .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_ALBEDO)
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + FRAG_SURFACE)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FRAG_EMISSIVE)
    .replace('#include <opaque_fragment>', FRAG_FINAL + '\n#include <opaque_fragment>');
}

function characterCacheKey(): string {
  return 'rde-character-v1';
}

/** Create a per-instance character material (cheap; shares the compiled program with all others). */
export function createCharacterMaterial(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0,
    vertexColors: true,
    side: FrontSide,
    flatShading: false,
    fog: true,
  });
  const fx: CharacterUniforms = {
    uFxA: { value: new Vector4(1, 1, 1, 1.6) },
    uFxB: { value: new Vector4(0, 0, 1, 0) },
    uFxC: { value: new Vector4(1, 1, 1, 0) },
    uFxD: { value: new Vector4(1, 1, 1, 0) },
  };
  m.userData.fx = fx;
  m.onBeforeCompile = onBeforeCompileCharacter as unknown as MeshStandardMaterial['onBeforeCompile'];
  m.customProgramCacheKey = characterCacheKey;
  return m;
}

export function characterUniforms(m: MeshStandardMaterial): CharacterUniforms {
  return m.userData.fx as CharacterUniforms;
}

let depthMaterial: MeshDepthMaterial | null = null;
/** Shadow-pass material for characters (single-bone skinning to match the colour pass). One shared instance. */
export function getCharacterDepthMaterial(): MeshDepthMaterial {
  if (!depthMaterial) {
    depthMaterial = new MeshDepthMaterial();
    depthMaterial.onBeforeCompile = (shader) => {
      shader.vertexShader = patchSkinning(shader.vertexShader);
    };
    depthMaterial.customProgramCacheKey = () => 'rde-character-depth-v1';
  }
  return depthMaterial;
}

// ── Static prop material (same vertex format without skinning) ─────────────────────────────────────────────

const PROP_FRAG_PARS = /* glsl */ `
uniform vec3 uRimColor;
uniform float uRimStrength;
varying vec2 vFx;
varying vec3 vPropColor;
`;

let propMaterial: MeshStandardMaterial | null = null;
/**
 * Shared material for static geometry built with buildStaticGeometry(): vertex colours, emissive mask (the
 * emissive colour is the vertex colour itself, so one batch can hold differently glowing props), gloss.
 * Works with InstancedMesh (instanceColor tints the albedo).
 */
export function getPropMaterial(): MeshStandardMaterial {
  if (propMaterial) return propMaterial;
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0, vertexColors: true, side: FrontSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = sharedCharacterUniforms.uRimColor;
    shader.uniforms.uRimStrength = sharedCharacterUniforms.uRimStrength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aFx;\nvarying vec2 vFx;\nvarying vec3 vPropColor;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFx = aFx;\n\tvPropColor = color;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + PROP_FRAG_PARS)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n\troughnessFactor = mix( roughnessFactor, 0.36, vFx.y );\n\tmetalnessFactor = mix( metalnessFactor, 0.3, vFx.y );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vPropColor * ( vFx.x * 2.4 );')
      .replace(
        '#include <opaque_fragment>',
        '\t{\n\t\tfloat fres = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );\n\t\tvec3 wn = inverseTransformDirection( normal, viewMatrix );\n\t\toutgoingLight += uRimColor * ( uRimStrength * 0.35 * fres * saturate( wn.y * 0.6 + 0.5 ) );\n\t}\n#include <opaque_fragment>',
      );
  };
  m.customProgramCacheKey = () => 'rde-prop-v1';
  propMaterial = m;
  return m;
}
