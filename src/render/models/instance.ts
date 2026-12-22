/**
 * A renderable character: SkinnedMesh sharing the template geometry, its own tiny bone texture, its own material
 * object (uniform carrier, shared program) and an Animator. Cheap to create; pooled by the entity layer.
 */
import { DataTexture, DetachedBindMode, FloatType, Matrix4, RGBAFormat, Skeleton, SkinnedMesh } from 'three';
import type { Color, ShaderMaterial } from 'three';
import { Animator } from '../anim/animator';
import type { AnimInput } from '../anim/animator';
import type { ModelTemplate } from './builder';
import { characterUniforms, createCharacterMaterial, getCharacterDepthMaterial } from './material';
import type { CharacterUniforms } from './material';

const IDENTITY = new Matrix4();

/** Skeleton whose matrices are written directly by the Animator (no THREE.Bone hierarchy). */
export class RigSkeleton extends Skeleton {
  dirty = true;

  constructor(boneCount: number) {
    super([], []);
    let size = Math.sqrt(boneCount * 4);
    size = Math.max(4, Math.ceil(size / 4) * 4);
    this.boneMatrices = new Float32Array(size * size * 4);
    for (let i = 0; i < boneCount; i++) {
      const o = i * 16;
      this.boneMatrices[o] = 1;
      this.boneMatrices[o + 5] = 1;
      this.boneMatrices[o + 10] = 1;
      this.boneMatrices[o + 15] = 1;
    }
    const tex = new DataTexture(this.boneMatrices, size, size, RGBAFormat, FloatType);
    tex.needsUpdate = true;
    this.boneTexture = tex;
  }

  /** Called by the renderer once per frame per skeleton: upload only when the animator changed the pose. */
  override update(): void {
    if (this.dirty && this.boneTexture) {
      this.boneTexture.needsUpdate = true;
      this.dirty = false;
    }
  }
  override calculateInverses(): void {
    /* no THREE bones */
  }
  override pose(): void {
    /* no THREE bones */
  }
  override computeBoneTexture(): this {
    return this;
  }
}

export class ModelInstance {
  readonly mesh: SkinnedMesh;
  readonly material: ShaderMaterial;
  readonly fx: CharacterUniforms;
  readonly skeleton: RigSkeleton;
  readonly animator: Animator;

  constructor(readonly template: ModelTemplate) {
    this.material = createCharacterMaterial();
    this.fx = characterUniforms(this.material);
    this.skeleton = new RigSkeleton(template.rig.count);
    const mesh = new SkinnedMesh(template.geometry, this.material);
    mesh.bindMode = DetachedBindMode;
    mesh.bind(this.skeleton, IDENTITY);
    mesh.frustumCulled = false; // the entity layer culls (it needs visibility for animation LOD anyway)
    // three would otherwise skin every vertex on the CPU to derive the sphere (used for depth sorting)
    if (template.geometry.boundingSphere) mesh.boundingSphere = template.geometry.boundingSphere;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.customDepthMaterial = getCharacterDepthMaterial();
    mesh.matrixAutoUpdate = false;
    this.mesh = mesh;
    this.animator = new Animator(template);
    this.resetFx();
  }

  /** Restore default uniform values (pool reuse). */
  resetFx(): void {
    const t = this.template;
    this.fx.uFxA.value.set(t.accent.r, t.accent.g, t.accent.b, t.glow);
    this.fx.uFxB.value.set(0, 0, 1, 0);
    this.fx.uFxC.value.set(1, 1, 1, 0);
    this.fx.uFxD.value.set(1, 1, 1, 0);
    this.fx.uFxE.value.set(1, 1, 1, 0);
    this.fx.uFxF.value.set(1, 1, 1, 0);
  }

  setAccent(color: Color, intensity: number): void {
    this.fx.uFxA.value.set(color.r, color.g, color.b, intensity);
  }

  /** Advance the animation and mark the bone texture for upload. */
  animate(dt: number, input: AnimInput): void {
    this.animator.update(dt, input, this.skeleton.boneMatrices as Float32Array);
    this.skeleton.dirty = true;
  }

  /** Place the instance in the scene: three-space position, yaw (radians about +Y) and uniform scale. */
  setTransform(x: number, y: number, z: number, yaw: number, scale: number): void {
    const s = Math.sin(yaw) * scale;
    const c = Math.cos(yaw) * scale;
    const e = this.mesh.matrix.elements;
    e[0] = c;
    e[1] = 0;
    e[2] = -s;
    e[3] = 0;
    e[4] = 0;
    e[5] = scale;
    e[6] = 0;
    e[7] = 0;
    e[8] = s;
    e[9] = 0;
    e[10] = c;
    e[11] = 0;
    e[12] = x;
    e[13] = y;
    e[14] = z;
    e[15] = 1;
    this.mesh.matrixWorldNeedsUpdate = true;
  }

  /**
   * Lean the placed figure over its feet towards the ground direction (dirX, dirZ) by `angle` radians. Call after
   * setTransform.
   */
  tilt(dirX: number, dirZ: number, angle: number): void {
    const e = this.mesh.matrix.elements;
    // rotation about the horizontal axis (dirZ, 0, -dirX)
    const s = Math.sin(angle);
    const k = 1 - Math.cos(angle);
    const c = 1 - k;
    for (let i = 0; i < 12; i += 4) {
      const x = e[i] as number;
      const y = e[i + 1] as number;
      const z = e[i + 2] as number;
      const along = x * dirX + z * dirZ;
      e[i] = x - dirX * along * k + dirX * y * s;
      e[i + 2] = z - dirZ * along * k + dirZ * y * s;
      e[i + 1] = y * c - along * s;
    }
  }

  dispose(): void {
    this.skeleton.boneTexture?.dispose();
    this.material.dispose();
  }
}
