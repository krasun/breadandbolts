// The stage: renderer, scenes, cameras, the sun and the world itself. Also scratch vectors, which any call may overwrite.
import {auras} from '../aura.ts';
import {contactShadows} from '../contacts.ts';
import * as T from 'three';
import {Post, SUN, V} from '../core.ts';
import {birds} from '../flock.ts';
import {FX} from '../fx.ts';
import {GATES, SHIP} from '../place.ts';
import {LIGHT, SHARP, SUPPORTED} from '../light.ts';
import {STATION, buildWorld, height} from '../world.ts';
import {$, TEST, mobile} from './state.ts';
import {openParts} from '../crew.ts';
import type {Parts} from '../crew.ts';
import type {World} from '../world.ts';
import type {LitMesh} from '../types.ts';

if (!SUPPORTED) {
  noGraphics();
  throw new Error('WebGL 2 is not available');
}
export const R = new T.WebGLRenderer({canvas: $('c'), antialias: false, powerPreference: 'high-performance'});
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
R.info.autoReset = false;
// Reading back shader logs stalls the main thread, so only the tests do it.
R.debug.checkShaderErrors = TEST;
export const scene = new T.Scene();
export const cam = new T.PerspectiveCamera(58, 1, 0.12, 3200);
export const gs = new T.Scene();
export const gc = new T.PerspectiveCamera(50, 1, 0.01, 10);
scene.fog = new T.FogExp2(0, 0.0013);
scene.fog.color.setRGB(SUN.x, SUN.y, SUN.z);
export const flock = birds(scene);
export const contacts = contactShadows(scene);
export const aura = auras(scene);
export const post = new Post(R);
export const F = post.fin.uniforms;
export const sun = new T.DirectionalLight(SHIP ? 0xfff0da : GATES ? 0xffc296 : 0xffdcb0, SHIP ? 5.4 : GATES ? 3.1 : 5.6);
sun.castShadow = true;
sun.shadow.autoUpdate = false;
sun.shadow.mapSize.setScalar(LIGHT ? 2048 : mobile && !SHARP ? 1536 : 4096);
scene.add(sun, sun.target);
export const gsun = new T.DirectionalLight(SHIP ? 0xfff0dc : GATES ? 0xffbd86 : 0xffdfba, GATES ? 2.4 : 4);
gs.add(gsun, gsun.target);
export let W: World;
export let fx: FX;
export const ca = V();
export const cb = V();
export const cc = V();
export const cd = V();
export const O = V();
export const DIR = V();
export const UP = V(0, 1, 0);
export const M4 = new T.Matrix4();
export const Q4 = new T.Quaternion();
export function clearEffects() {
  fx.l.length = 0;
  fx.fires = [];
  fx.frags = [];
  fx.scorch.count = fx.sc = 0;
}
export const dOf2 = (p: T.Vector3) => p.distanceTo(cam.position);
export const scr = (p: T.Vector3, o = V()) => {
  o.copy(p).project(cam);
  o.x = (o.x * 0.5 + 0.5) * innerWidth;
  o.y = (-o.y * 0.5 + 0.5) * innerHeight;
  return o;
};
// Keep the presentation surface stable. Only the offscreen passes scale under load.
export const safe = {l: 0, r: 0, b: 0};
export function openWorld(parts: Parts | null) {
  W = parts ? openParts(parts, scene, contacts) : buildWorld(scene, contacts);
  // Cast from the lit faces. The far side of a half-buried stone lies under the sand and casts nothing.
  // Cloth is a single layer and casts from either side.
  scene.traverse(((m: LitMesh) => {
    if (m.material && m.castShadow && !m.userData.sheer) m.material.shadowSide = T.FrontSide;
  }) as (o: T.Object3D) => void);
  STATION.y = height(STATION.x, STATION.z);
  fx = new FX(scene, R);
}
