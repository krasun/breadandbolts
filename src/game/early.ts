// The driver compiles shaders on threads of its own, so all of them go to it before the world goes
// up. Nothing exists yet: a box stands in for everything that will use each material. Whatever is
// missed here is picked up later, only with a wait.
import * as T from 'three';
import {PH, hullMat, pass} from '../core.ts';
import {LIGHT} from '../light.ts';
import {FX} from '../fx.ts';
import {crowd} from '../body.ts';
import {gunMat} from '../weapons.ts';
import {GRASS, halfway, leafMat, rockMat, stoneMat} from '../world.ts';
import {prime, rehearse, spare, warm} from './graphics.ts';
import {R, cam, gs, post, scene} from './stage.ts';

const LAMPS = 2;
export function early(bakes: () => void) {
  if (LIGHT) return;
  rehearse(() => {
    bakes();
    FX.cloud(R, spare);
    pass(R, post.air, spare);
    pass(R, post.calm, spare);
  });
  const box = new T.BoxGeometry().toNonIndexed(),
    n = box.attributes.position.count,
    extra = (g: T.BufferGeometry, o: Record<string, number>) => {
      const h = g.clone();
      for (const k in o) h.setAttribute(k, new T.BufferAttribute(new Float32Array(n * o[k]), o[k]));
      return h;
    },
    // The driver also wants to know how the numbers lie in memory, so each box has the right ones.
    kit = extra(box, {color: 3, aMat: 4}),
    all: T.Object3D[] = [];
  const put = (o: T.Mesh, to: T.Scene = scene) => {
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = true;
    // openWorld() may still find the boxes here and must leave their materials alone.
    o.userData.sheer = true;
    to.add(o);
    all.push(o);
    return o;
  };
  // The world casts its shadows from the lit side, see openWorld().
  const still = (m: T.Material) => {
    m.shadowSide = T.FrontSide;
    return m;
  };
  const one = (m: T.Material, g = kit) => put(new T.Mesh(g, m)),
    many = (m: T.Material, g = kit) => put(new T.InstancedMesh(g, m, 1));
  const both = {side: T.DoubleSide};
  one(still(hullMat(both)));
  one(hullMat(both));
  one(hullMat());
  many(hullMat(both));
  many(hullMat());
  one(still(stoneMat()), extra(box, {color: 3, aSt: 3}));
  const rock = still(rockMat());
  one(rock, extra(box, {aOcc: 1}));
  one(rock, extra(box, {aOcc: 1, aCl: 3}));
  many(rock, box);
  many(still(leafMat(GRASS)), extra(box, {color: 3, aW: 1}));
  // Shaders count the lamps. The world has two, the braziers.
  for (let i = 0; i < LAMPS; i++) {
    const lamp = new T.PointLight(0, 0);
    scene.add(lamp);
    all.push(lamp);
  }
  const batch = new T.BatchedMesh(1, box.attributes.position.count, 0, still(hullMat()));
  batch.addInstance(batch.addGeometry(kit));
  put(batch);
  const people = crowd(scene);
  many(people.m, extra(kit, {aSk: 4, aSw: 4, aTn: 1})).customDepthMaterial = people.dm;
  // The weapon: plain parts, the stock that flexes and the hands with five poses.
  const metal = gunMat().mat,
    p = box.attributes.position;
  for (const [poses, normals] of [[0, 0], [1, 1], [5, 1]]) {
    const g = extra(kit, {aQ: 4});
    if (poses) g.morphAttributes.position = Array(poses).fill(p);
    if (poses && normals) g.morphAttributes.normal = Array(poses).fill(p);
    put(new T.Mesh(g, metal), gs);
  }
  const alone = new Set(scene.children);
  prime(false);
  const gone = () => {
    for (const o of all) o.removeFromParent();
  };
  // Half a second later the shaders are ready. Drawing them once now makes the driver finish its own
  // part, on its own thread, while the rest of the world is built here.
  halfway.run = () => {
    halfway.run = () => {};
    const rest = scene.children.filter(o => !alone.has(o));
    scene.remove(...rest);
    // Ask for all of them first. Asked for one by one between draws, each would wait for the draws before it.
    for (const p of R.info.programs!) (p as unknown as {getUniforms: () => void}).getUniforms();
    for (const p of R.info.programs!) (p as unknown as {getAttributes: () => void}).getAttributes();
    // Pictures go first too: behind a queue of draws, a large one waits for room.
    for (const k in PH) R.initTexture(PH[k as TextureKey].value);
    warm(false);
    const mirror = new T.WebGLRenderTarget(2, 2, {type: T.HalfFloatType, samples: 2});
    R.setRenderTarget(mirror);
    R.render(scene, cam);
    R.setRenderTarget(null);
    mirror.dispose();
    gone();
    scene.add(...rest);
    R.getContext().flush();
  };
}
