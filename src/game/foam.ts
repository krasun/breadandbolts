// White water: wakes, splashes, oars and whatever else stirs the sea at the Crossing. Flat patches that lie on the swell,
// spread and fade, all in one drawing.
import * as T from 'three';
import {U} from '../core.ts';
import {LIGHT} from '../light.ts';
import {SWELL} from '../strait.ts';
import {fx, scene} from './stage.ts';
import type {Vec} from '../types.ts';

const MOST = LIGHT ? 260 : 900;
let mesh: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial> | null = null;
let at: T.InstancedBufferAttribute;
let how: T.InstancedBufferAttribute;
let next = 0;
// Not rnd: how the foam lies must not change the battle.
const own = (a: number, b: number) => a + (b - a) * Math.random();
export function makeFoam() {
  const g = new T.InstancedBufferGeometry(),
    quad = new T.PlaneGeometry(2, 2).rotateX(-1.5708);
  g.setIndex(quad.index);
  g.setAttribute('position', quad.attributes.position);
  at = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  how = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  for (let i = 0; i < MOST; i++) at.setW(i, -999);
  g.setAttribute('at', at);
  g.setAttribute('how', how);
  g.instanceCount = MOST;
  mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {time: U.time, tN: U.tN},
      vertexShader: `attribute vec4 at,how;uniform float time;varying vec2 q,s;varying float k;${SWELL}
void main(){float age=(time-at.w)/max(how.y,.01);q=position.xz;s=at.xy+q*how.x;k=age<0.||age>1.?0.:how.z*(1.-age)*smoothstep(0.,.05,age);
 float r=how.x*(1.+how.w*sqrt(clamp(age,0.,1.))),c=cos(at.z),n=sin(at.z);vec2 p=at.xy+vec2(c*q.x+n*q.y,c*q.y-n*q.x)*r;
 gl_Position=k<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p.x,swell(p,time).x+.05,p.y,1.);}`,
      fragmentShader: `varying vec2 q,s;varying float k;uniform sampler2D tN;
void main(){// a net of threads that closes where the foam is fresh and thins out as it ages, like that of the sea in water.ts
 vec4 f1=texture2D(tN,s*.16),f2=texture2D(tN,s.yx*.52+.3);float net=(1.-f1.g)*.42+(1.-f2.g)*.40+(f1.r-.5)*.55+(f2.r-.5)*.75+f2.a*.22,much=min(k*1.05,.95)*smoothstep(1.,.15,length(q));
 float a=smoothstep(.0,.46,net-(.80-1.05*much))*smoothstep(.0,.22,much);
 if(a<.01)discard;gl_FragColor=vec4(vec3(.80,.87,.89)*(.62+.5*f2.r+.2*f2.a),a*.85);
 #include <colorspace_fragment>
}`
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  scene.add(mesh);
}
// The white line where a hull meets the sea: a ring round each waterline that rides the swell with it, all of them in one drawing.
let rim: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial> | null = null;
let who: T.InstancedBufferAttribute;
let size: T.InstancedBufferAttribute;
export function makeRims() {
  const n = LIGHT ? 24 : 56,
    most = 100,
    p: number[] = [],
    ix: number[] = [];
  for (let i = 0; i <= n; i++) for (const o of [-0.25, 0.25, 1]) p.push((i / n) * 6.28318, o, 0);
  for (let i = 0; i < n; i++) for (const j of [0, 1]) ix.push(i * 3 + j, i * 3 + j + 1, i * 3 + j + 3, i * 3 + j + 3, i * 3 + j + 1, i * 3 + j + 4);
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  who = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  size = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  g.setAttribute('who', who);
  g.setAttribute('size', size);
  g.instanceCount = 0;
  rim = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: {time: U.time, tN: U.tN},
      // who: where it floats, which way it points and how strong its foam is. size: half its length and beam, how far the foam reaches.
      vertexShader: `attribute vec4 who,size;uniform float time;varying vec2 s;varying float o,k;${SWELL}
void main(){float a=position.x,z=sin(a),x=sign(cos(a))*pow(max(0.,1.-pow(abs(z),2.6)),.5);if(abs(cos(a))<.001)x=0.;vec2 q=vec2(x*size.y,z*size.x),n=normalize(vec2(x/size.y,z*abs(z)/size.x)+1e-5);
 o=position.y;s=q+n*o*size.z;q+=n*o*size.z*(.8+.25*sin(time*1.1+a*3.)+.15*sin(time*1.9-a*7.));
 float c=cos(who.z),d=sin(who.z);vec2 p=who.xy+vec2(c*q.x+d*q.y,c*q.y-d*q.x);k=who.w;s+=vec2(0.,time*.10)+who.w*7.;
 gl_Position=projectionMatrix*viewMatrix*vec4(p.x,swell(p,time).x+.05,p.y,1.);}`,
      fragmentShader: `varying vec2 s;varying float o,k;uniform sampler2D tN;
void main(){float f=texture2D(tN,s*.31).r*.55+texture2D(tN,s*.93+.3).r*.45,e=max(o,0.);float b=texture2D(tN,s*.07+.6).r;float a=smoothstep(.36+.40*e,.62+.38*e,f+.34*(b-.5))*(1.-e*e)*k;
 if(a<.01)discard;gl_FragColor=vec4(vec3(.86,.93,.95)*(.70+.40*f),a*.72);
 #include <colorspace_fragment>
}`
    })
  );
  rim.frustumCulled = false;
  scene.add(rim);
}
// Lay the ring round a hull afloat. The first call of a frame starts over.
export function rimAt(i: number, x: number, z: number, yaw: number, l: number, b: number, reach: number, k: number) {
  if (!rim || i >= 100) return;
  who.setXYZW(i, x, z, yaw, k);
  size.setXYZW(i, l, b, reach, 0);
  rim.geometry.instanceCount = i + 1;
  who.needsUpdate = size.needsUpdate = true;
}
// A patch of foam: how wide, for how long, how thick, and how far it spreads.
export function foam(x: number, z: number, wide: number, life: number, thick = 1, spread = 1) {
  if (!mesh) return;
  const i = next++ % MOST;
  at.setXYZW(i, x, z, own(0, 6.28), U.time.value);
  how.setXYZW(i, wide, life, thick, spread);
  at.needsUpdate = how.needsUpdate = true;
}
// Water thrown up at p. k: how hard.
export function spray(p: Vec, k = 1) {
  foam(p.x, p.z, 0.45 * k, 1.6 + k, 1, 1.6);
  const n = Math.ceil((LIGHT ? 5 : 13) * Math.min(2.4, k));
  for (let i = 0; i < n; i++) {
    const a = own(0, 6.28),
      v = own(0.2, 1.5) * k,
      mist = i % 4 === 0;
    fx.p(0, p.x, 0.08, p.z, Math.cos(a) * v, own(1.6, 4.4) * Math.sqrt(k), Math.sin(a) * v, own(0.45, 0.95) * Math.sqrt(k), mist ? 0.16 * k : 0.05, mist ? 0.6 * k : 0.03, 0.86, 0.94, 0.97, mist ? 0.4 : 0.85, {g: 9.8, d: mist ? 1.6 : 0.3, own});
  }
}
export function clearFoam() {
  if (!mesh) return;
  for (let i = 0; i < MOST; i++) at.setW(i, -999);
  at.needsUpdate = true;
}
