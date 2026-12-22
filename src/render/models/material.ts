/**
 * Materials of the "Kupferstich" look (see ../ink/glsl.ts for the shading model).
 *
 * Every character instance owns a light-weight ShaderMaterial (so it can carry its own uniform values), but all of
 * them compile to ONE WebGL program: identical sources + defines. Props share one material object, the ground of a
 * room has one more (same template, INK_GROUND variant). Program family: character, prop, ground (+ depth).
 *
 * Per-instance character uniforms (packed into vec4s):
 *   uFxA  rgb = accent / emissive colour, a = emissive intensity
 *   uFxB  x = hit flash 0..1, y = dissolve 0..1, z = opacity 0..1 (dithered: stealth, spawn fade), w = elite glow
 *   uFxC  rgb = status tint colour, a = tint amount
 *   uFxD  rgb = elite / outline colour, a = frost amount (desaturate + gloss)
 *   uFxE  rgb = glow colour of the held item, a = intensity (0 = same as uFxA)        — cosmetic
 *   uFxF  rgb = dye of the marked cloth, a = amount (0 = own colours)                  — cosmetic
 *
 * Skinning is rigid (skinIndex.x); cloth over the legs blends to a second bone (.y, weight .z / 255).
 */
import { FrontSide, MeshDepthMaterial, ShaderMaterial, UniformsLib, UniformsUtils, Vector4 } from 'three';
import type { IUniform, Texture } from 'three';
import { INK_FRAGMENT, INK_VERTEX } from '../ink/glsl';
import { inkShared } from '../ink/shared';

export interface CharacterUniforms {
  uFxA: { value: Vector4 };
  uFxB: { value: Vector4 };
  uFxC: { value: Vector4 };
  uFxD: { value: Vector4 };
  uFxE: { value: Vector4 };
  uFxF: { value: Vector4 };
}

/** Process-wide shared uniforms (the renderer writes them once per frame). Alias of the ink block. */
export const sharedCharacterUniforms = inkShared;

const SKIN_BASE = /* glsl */ `
#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	if ( skinIndex.z > 0.5 ) boneMatX += ( getBoneMatrix( skinIndex.y ) - boneMatX ) * ( skinIndex.z / 255.0 );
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

/** Lit uniforms every ink material needs: three's light + fog block (own containers) and the shared ink block. */
function inkUniforms(extra: Record<string, IUniform>): Record<string, IUniform> {
  const u = UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog]) as Record<string, IUniform>;
  u.uInk = inkShared.uInk;
  u.uCorona = inkShared.uCorona;
  u.uHatch = inkShared.uHatch;
  u.uTone = inkShared.uTone;
  u.uLightMapXf = inkShared.uLightMapXf;
  u.uGlowA = inkShared.uGlowA;
  u.uGlowB = inkShared.uGlowB;
  u.uEclipseDirW = inkShared.uEclipseDirW;
  u.uTime = inkShared.uTime;
  u.uHero = inkShared.uHero;
  u.uMoss = inkShared.uMoss;
  u.uDetail = inkShared.uDetail;
  u.uGloom = inkShared.uGloom;
  u.uGloomRing = inkShared.uGloomRing;
  u.tInkNoise = inkShared.tInkNoise;
  u.tLightMap = inkShared.tLightMap;
  for (const k of Object.keys(extra)) u[k] = extra[k] as IUniform;
  return u;
}

function inkMaterial(variant: 'INK_CHARACTER' | 'INK_PROP' | 'INK_GROUND', extra: Record<string, IUniform>, more: Record<string, string> = {}): ShaderMaterial {
  const m = new ShaderMaterial({
    vertexShader: INK_VERTEX,
    fragmentShader: INK_FRAGMENT,
    uniforms: inkUniforms(extra),
    defines: { [variant]: '', ...more },
    lights: true,
    fog: true,
    vertexColors: true,
    side: FrontSide,
  });
  m.toneMapped = false;
  m.name = 'rde.' + variant.toLowerCase();
  return m;
}

/** Create a per-instance character material (cheap; shares the compiled program with all others). */
export function createCharacterMaterial(): ShaderMaterial {
  const fx: CharacterUniforms = {
    uFxA: { value: new Vector4(1, 1, 1, 1.6) },
    uFxB: { value: new Vector4(0, 0, 1, 0) },
    uFxC: { value: new Vector4(1, 1, 1, 0) },
    uFxD: { value: new Vector4(1, 1, 1, 0) },
    uFxE: { value: new Vector4(1, 1, 1, 0) },
    uFxF: { value: new Vector4(1, 1, 1, 0) },
  };
  const m = inkMaterial('INK_CHARACTER', fx as unknown as Record<string, IUniform>);
  m.userData.fx = fx;
  return m;
}

export function characterUniforms(m: ShaderMaterial): CharacterUniforms {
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
    depthMaterial.customProgramCacheKey = () => 'rde-character-depth-v2';
  }
  return depthMaterial;
}

let propMaterial: ShaderMaterial | null = null;
/**
 * Shared material for static geometry built with buildStaticGeometry(): vertex colours, emissive mask (the
 * emissive colour is the vertex colour itself, so one batch can hold differently glowing props), gloss, material
 * id. Works with InstancedMesh (instanceColor tints the albedo).
 */
export function getPropMaterial(): ShaderMaterial {
  if (!propMaterial) propMaterial = inkMaterial('INK_PROP', {});
  return propMaterial;
}

let instancedMaterial: ShaderMaterial | null = null;
/**
 * The same look for InstancedMesh. A material object that serves instanced and plain meshes in one frame makes three
 * look up its program anew at every change (strings, garbage), so each kind has its own object.
 */
export function getInstancedPropMaterial(): ShaderMaterial {
  if (!instancedMaterial) instancedMaterial = inkMaterial('INK_PROP', {});
  return instancedMaterial;
}

let tallMaterial: ShaderMaterial | null = null;
/**
 * Prop material for tall set pieces (trees, columns, arches): the same look plus a dithered window wherever the
 * piece would hide a hero from the camera. Kept separate because `discard` costs early-z on tile based GPUs.
 */
export function getTallPropMaterial(): ShaderMaterial {
  if (!tallMaterial) tallMaterial = inkMaterial('INK_PROP', {}, { INK_TALL: '' });
  return tallMaterial;
}

let cutMaterial: ShaderMaterial | null = null;
/**
 * Prop material for the tall pieces of a room (trees, columns, arches; geometry with the `aBase` attribute of
 * env/ink/chunks.ts): a piece in the foreground draws back into a stump instead of standing in front of the fight.
 * Works in the vertex shader: no `discard`, no raster.
 */
export function getCutPropMaterial(): ShaderMaterial {
  if (!cutMaterial) cutMaterial = inkMaterial('INK_PROP', {}, { INK_CUT: '' });
  return cutMaterial;
}

export interface GroundMaterialOptions {
  /** Baked ground drawing: rgb = colour (sRGB), a = wetness (puddles / ponds). */
  map: Texture;
  /** Room size in metres: uv = world.xz / (w, h). */
  w: number;
  h: number;
}

/**
 * Ground material of one room (program shared by all rooms). uWater: x = angular radius of the reflected disc,
 * y = of its halo (radians), z = reflection intensity, w = ripple strength.
 */
export function createGroundMaterial(o: GroundMaterialOptions): ShaderMaterial {
  return inkMaterial('INK_GROUND', {
    tGround: { value: o.map },
    uGroundXf: { value: new Vector4(1 / Math.max(1e-3, o.w), 1 / Math.max(1e-3, o.h), 0, 0) },
    uWater: { value: new Vector4(0.05, 0.3, 1, 0.035) },
  });
}
