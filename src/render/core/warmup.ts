/**
 * Program keeper and warm-up. Owns one tiny, invisible specimen of every material that rooms and fights create and
 * throw away again (ground, props, tall props, instanced props, atmosphere layers, a skinned figure). Two effects:
 *
 *  - all shader programs are compiled during the loading screen, including the shadow pass, and
 *  - they stay alive between rooms: three deletes a program with its last material, so without the keeper every room
 *    change would throw the ground and atmosphere programs away and compile them again.
 */
import { BufferAttribute, BufferGeometry, DataTexture, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, RGBAFormat } from 'three';
import type { Material } from 'three';
import { DB } from '../../data/registry';
import { Atmosphere } from '../env/atmosphere';
import { ModelInstance } from '../models/instance';
import { createGroundMaterial, getCutPropMaterial, getInstancedPropMaterial, getPropMaterial, getTallPropMaterial } from '../models/material';
import { getModel } from '../models/registry';

/** One triangle without area, with the attributes of the static kit geometry. */
function specimen(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(9).fill(1), 3));
  g.setAttribute('aFx', new BufferAttribute(new Float32Array(12), 4));
  return g;
}

export class Warmup {
  readonly group = new Group();
  private readonly geometry = specimen();
  private readonly map = new DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, RGBAFormat);
  private readonly ground: Material;
  private readonly atmosphere: Atmosphere;
  private readonly instanced: InstancedMesh;
  private readonly figure: ModelInstance;

  constructor() {
    this.group.name = 'warmup';
    this.map.needsUpdate = true;
    this.ground = createGroundMaterial({ map: this.map, w: 1, h: 1 });
    const add = (m: Material): void => {
      const mesh = new Mesh(this.geometry, m);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    };
    add(this.ground);
    add(getTallPropMaterial());
    add(getCutPropMaterial());
    const prop = new Mesh(this.geometry, getPropMaterial());
    prop.receiveShadow = true;
    prop.castShadow = true; // static depth program
    this.group.add(prop);
    this.instanced = new InstancedMesh(this.geometry, getInstancedPropMaterial(), 1);
    this.instanced.setMatrixAt(0, new Matrix4());
    this.instanced.instanceColor = new InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3);
    this.instanced.castShadow = true;
    this.group.add(this.instanced);
    this.atmosphere = new Atmosphere({
      w: 0.01, h: 0.01, seed: 1, mist: 1e-4, mistColor: 0, shafts: [{ x: 0, y: 0, r: 1e-3 }], shaftStrength: 1e-4, motes: 1, moteColor: 0, blink: 0, leaves: 1, leafColor: 0,
    });
    this.group.add(this.atmosphere.group);
    this.figure = new ModelInstance(getModel(DB.classes.all()[0]?.model ?? 'unknown', null, { kind: 'class' }));
    this.figure.setTransform(0, 0, 0, 0, 1e-4);
    this.group.add(this.figure.mesh);
    this.group.traverse((o) => {
      o.frustumCulled = false;
    });
  }

  dispose(): void {
    this.group.clear();
    this.ground.dispose();
    this.atmosphere.dispose();
    this.instanced.dispose();
    this.figure.dispose();
    this.geometry.dispose();
    this.map.dispose();
  }
}
