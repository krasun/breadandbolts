// Footprints pressed into the sand. The oldest are reused.
import * as T from 'three';
import {U, V} from '../core.ts';
import {depthAt} from '../water.ts';
import {height} from '../world.ts';
import {M4, Q4, UP, cb, cc, scene} from './stage.ts';

// ---- footprints pressed into the sand; the oldest are reused ----
let FP: T.InstancedMesh<T.PlaneGeometry, T.ShaderMaterial>;
let fpN = 0;
const FPM = 1800;
const N3 = V();
// Made while the game loads, so the first step does not wait for it.
export function makeFootprints() {
  const g = new T.PlaneGeometry(1, 1).rotateX(-1.5708);
  g.setAttribute('aB', new T.InstancedBufferAttribute(new Float32Array(FPM * 2), 2));
  FP = new T.InstancedMesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      blending: T.MultiplyBlending,
      premultipliedAlpha: true,
      uniforms: {time: U.time, tN: U.tN},
      vertexShader:
        'attribute vec2 aB;varying vec2 v,b;void main(){v=position.xz*2.;b=aB;vec4 p=viewMatrix*instanceMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;}',
      fragmentShader:
        'varying vec2 v,b;uniform float time;uniform sampler2D tN;float el(vec2 p,vec2 c,vec2 r){return length((p-c)/r)-1.;}float sh(vec2 p){float n=(texture2D(tN,p*.13+b.x).r-.5)*.5;return min(el(p,vec2(0.,.30),vec2(.52,.52)),min(el(p,vec2(0.,-.55),vec2(.40,.34)),el(p,vec2(0.,-.15),vec2(.34,.5))))+n;}void main(){float d=sh(v),e=sh(v+vec2(-.09,.055));float in_=smoothstep(.10,-.16,d),rim=smoothstep(.42,.10,d)*(1.-in_);float lit=clamp((e-d)*2.4,-1.,1.);float k=smoothstep(150.,90.,time-b.x)*b.y;vec3 c=vec3(1.)-in_*vec3(.50,.54,.58)*(1.-lit*.55)+rim*(lit*vec3(.20)+.05);gl_FragColor=vec4(mix(vec3(1.),c,k),1.);}'
    }),
    FPM
  );
  FP.frustumCulled = false;
  FP.renderOrder = 2;
  scene.add(FP);
}
export function clearFootprints() {
  fpN = 0;
  FP.count = 0;
}
export function footprint(p: T.Vector3, yaw: number, i: number, s: number, v: number) {
  if (depthAt(p.x, p.z)) return;
  const n = fpN++ % FPM,
    e = 0.25;
  N3.set(height(p.x - e, p.z) - height(p.x + e, p.z), 2 * e, height(p.x, p.z - e) - height(p.x, p.z + e)).normalize();
  Q4.setFromUnitVectors(UP, N3).multiply(new T.Quaternion().setFromAxisAngle(UP, yaw + (i ? -0.09 : 0.09)));
  M4.compose(
    cb.set(p.x + Math.sin(yaw) * 0.045, p.y + 0.012, p.z + Math.cos(yaw) * 0.045),
    Q4,
    cc.set(0.215 * s, 1, 0.42 * s * (1 + 0.06 * v))
  );
  FP.setMatrixAt(n, M4);
  FP.geometry.attributes.aB.setXY(n, U.time.value, v > 2.2 ? 1 : 0.85);
  FP.count = Math.min(fpN, FPM);
  FP.instanceMatrix.needsUpdate = true;
  FP.geometry.attributes.aB.needsUpdate = true;
}
