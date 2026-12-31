// The people of the village and their animals. They work, carry and talk around the houses. Raiders shoot at them and
// cut them down, and your own bolts hurt them too. The life of the village is all of theirs together: when the last
// of them is dead, the round is lost. Two hunters among them shoot back.
import * as T from 'three';
import {free, near as solids, seek} from '../bodies.ts';
import {Kit, U as U_, V, clamp, hullMat, lerp, rnd, upload} from '../core.ts';
import {smokeAt} from '../houses.ts';
import {GATES, HOUSES, SAY, at, doorstep} from '../place.ts';
import {faceId} from '../team.ts';
import {STATION, height} from '../world.ts';
import {husks, pace, turn} from './people.ts';
import {flight, lob, loose} from './bolts.ts';
import {feed} from './notices.ts';
import {ARCHER, RAIDER_SHOT} from './rules.ts';
import {cry, snd} from './sound.ts';
import {fx, scene} from './stage.ts';
import {$, S, set} from './state.ts';
import type {Husk, Vec, XZ} from '../types.ts';

export type Job = 'hunt' | 'knead' | 'sweep' | 'chop' | 'hoe' | 'jar' | 'sack' | 'talk' | 'wash' | 'staff';
// Where someone goes, what he does there and for how long. face: what he looks at meanwhile.
interface Stop {
  p: XZ;
  job?: Job;
  t: number;
  face: XZ;
  // Carried on the way to the next stop.
  load?: Job;
}
interface Villager {
  h: Husk;
  stops: Stop[];
  i: number;
  t: number;
  pace: number;
  scare: number;
  fire: number;
}
let folk: Villager[] = [];
const [bakery, store, crew, east, barn, west] = HOUSES;
const LIFE = 3;
const s = (x: number, z: number): XZ => [STATION.x + x, STATION.z + z];

// [name and trade, woman, face, pace, stops]
const cast = (): [string, boolean, number, number, Stop[]][] => {
  const oven = s(-10.6, 9.2),
    board = s(-8.5, 9.1),
    well = s(-0.2, 6.2),
    stall = s(6.8, 5.2),
    pile = s(-8.6, 11.1);
  return [
    // The baker, between the oven and the board of loaves.
    ['Theon, baker', false, 1, 1.2, [{p: oven, job: 'knead', t: 11, face: s(-10.7, 7.7)}, {p: board, job: 'knead', t: 14, face: s(-8.6, 8)}]],
    // Water from the well to the storehouse and back.
    ['Nysa, water carrier', true, 8, 1.35, [{p: well, job: 'wash', t: 5, face: s(-0.2, 4.6), load: 'jar'}, {p: doorstep(store, 0.9), t: 2.5, face: [store.x, store.z]}]],
    ['Ammia, water carrier', true, 10, 1.3, [{p: s(1.2, 5.3), job: 'wash', t: 6, face: s(-0.2, 4.6), load: 'jar'}, {p: doorstep(crew, 1), t: 3, face: [crew.x, crew.z]}]],
    // Someone sweeps the step of the bakery.
    ['Lale, from the bakery', true, 11, 0.7, [{p: doorstep(bakery, 1.2), job: 'sweep', t: 9, face: doorstep(bakery, 3)}, {p: at(bakery, bakery.door - 1.6, bakery.d / 2 + 1.5), job: 'sweep', t: 8, face: doorstep(bakery, 3)}]],
    // The woodcutter at his block.
    ['Kybos, woodcutter', false, 5, 1.2, [{p: s(-8.8, 11.15), job: 'chop', t: 26, face: s(-8.8, 9.9), load: 'sack'}, {p: pile, t: 2, face: s(-6.4, 8.9)}]],
    // The stall keeper and a customer.
    ['Papas, stall keeper', false, 2, 1, [{p: stall, job: 'talk', t: 30, face: s(6.8, 8)}]],
    ['Tatis, weaver', true, 9, 1.25, [{p: s(6.2, 7.9), job: 'talk', t: 16, face: stall}, {p: doorstep(east, 1), t: 4, face: [east.x, east.z], load: 'jar'}]],
    // The kitchen garden.
    ['Rhodon, gardener', false, 4, 1, [{p: [11.6, -49.1], job: 'hoe', t: 12, face: [11.7, -51]}, {p: [14.6, -49], job: 'hoe', t: 12, face: [14.4, -51]}]],
    // Sacks from the cart to the barn.
    ['Moas, carter', false, 7, 1.15, [{p: s(2.6, -0.4), job: 'knead', t: 4, face: s(0.2, -1.3), load: 'sack'}, {p: doorstep(barn, 1), t: 3.5, face: [barn.x, barn.z]}]],
    ['Zeno, elder', false, 0, 1.2, [{p: at(east, -2, east.d / 2 + 1.4), job: 'talk', t: 22, face: at(east, -0.6, east.d / 2 + 2)}]],
    ['Doris, his wife', true, 8, 1.2, [{p: at(east, -0.6, east.d / 2 + 2), job: 'talk', t: 22, face: at(east, -2, east.d / 2 + 1.4)}]],
    // The goatherd on the west meadow.
    ['Attis, goatherd', false, 6, 1, [{p: [-39, -74.5], job: 'staff', t: 15, face: [-42, -77]}, {p: [-36.5, -77.5], job: 'staff', t: 18, face: [-42, -77]}]],
    // Two hunters keep watch where the houses end, and shoot at raiders in reach.
    ['Trokondas, hunter', false, 3, 1.4, [{p: [-9.5, -70.5], job: 'hunt', t: 30, face: [-9, -110]}, {p: [-17.5, -63.5], job: 'hunt', t: 24, face: [-20, -110]}]],
    ['Rhoxane, hunter', true, 11, 1.4, [{p: [19.5, -69], job: 'hunt', t: 30, face: [22, -110]}, {p: [28, -66], job: 'hunt', t: 24, face: [36, -110]}]],
    // Someone gathers herbs on the open meadow.
    ['Iris, herb gatherer', true, 9, 1.1, [{p: [21.5, -80.5], job: 'wash', t: 9, face: [22, -82]}, {p: [30, -84], job: 'wash', t: 9, face: [31, -85]}, {p: [24, -88.5], job: 'wash', t: 8, face: [24, -90]}]]
  ];
};

// ---------- what they hold ----------
let props: Record<string, T.InstancedMesh>;
function makeProps() {
  const wood = {c: 0x86603d, m: 0, ro: 0.9, w: 0.16},
    iron = {c: 0x6f6a63, m: 0.7, ro: 0.5, w: 0.3},
    make = (f: (k: Kit) => void, most = 16) => {
      const k = new Kit();
      f(k);
      const q = new T.InstancedMesh(k.done(), hullMat({side: T.DoubleSide}), most);
      q.frustumCulled = false;
      q.castShadow = q.receiveShadow = true;
      q.count = 0;
      scene.add(q);
      return q;
    };
  // Long tools stand along y, with the hand at the origin.
  props = {
    sweep: make(k => {
      k.bar([0, -0.95, 0], [0, 0.6, 0], 0.014, wood);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          r = 0.02 * Math.sqrt(i);
        k.bar([Math.cos(a) * r * 0.4, -0.8, Math.sin(a) * r * 0.4], [Math.cos(a) * r * 1.7, -1.24, Math.sin(a) * r * 1.7], 0.007, {...wood, c: 0xa58c55}, 4);
      }
    }),
    hoe: make(k => {
      k.bar([0, -0.95, 0], [0, 0.55, 0], 0.016, wood);
      k.box(0.17, 0.025, 0.2, {p: [0, -0.98, 0.09], r: [0.5, 0, 0], ...iron});
    }),
    chop: make(k => {
      k.bar([0, -0.18, 0], [0, 0.62, 0], 0.017, wood);
      k.box(0.035, 0.13, 0.21, {p: [0, 0.57, 0.06], ...iron});
    }),
    staff: make(k => {
      k.bar([0, -1.02, 0], [0, 0.62, 0], 0.017, wood);
      k.tor(0.075, 0.015, {p: [0.07, 0.62, 0], ...wood}, 12, 3.6);
    }),
    jar: make(k =>
      k.lathe([[0, -0.02], [0.09, 0], [0.17, 0.13], [0.185, 0.27], [0.13, 0.4], [0.062, 0.47], [0.06, 0.53], [0.085, 0.56], [0.07, 0.56], [0, 0.5]], {c: 0xb0603a, m: 0, ro: 0.85, w: 0.02}, 18)
    ),
    javelin: make(k => {
      k.bar([0, -0.75, 0], [0, 0.72, 0], 0.012, wood, 7);
      k.lathe([[0, 0], [0.022, 0.05], [0.014, 0.16], [0, 0.24]], {p: [0, 0.7, 0], ...iron}, 6);
    }, 40),
    sack: make(k => k.ball(0.25, {p: [0, 0.14, 0], s: [0.8, 0.62, 1.35], c: 0xc2ab7e, m: 0, ro: 1, w: 0.12}, 14))
  };
}

// ---------- firelight ----------
// Torches, and the light that falls out of the doors and the oven. Lamps would make every shader dearer, so the
// light is painted: a soft patch that lies on the ground and adds to it.
const TORCHES: XZ[] = [s(2.6, 2.2), s(-5.6, -3.4), s(12.6, -2.2), s(-1.9, -8.7), s(4.4, -8.6), ...(GATES ? [doorstep(west, 2.4)] : [])];
function makeFires() {
  const k = new Kit();
  for (const [x, z] of TORCHES) {
    const y = height(x, z);
    k.bar([x, y - 0.3, z], [x, y + 1.75, z], 0.035, {c: 0x4a3222, m: 0, w: 0.16}, 7);
    k.cyl(0.085, 0.045, 0.24, {p: [x, y + 1.82, z], c: 0x2c2a29, m: 0.7, ro: 0.6, w: 0.3}, 9);
    k.ball(0.07, {p: [x, y + 1.94, z], c: 0xff8a36, e: 3.2, m: 0, ro: 1, w: 0}, 8);
  }
  scene.add(k.mesh(hullMat()));
  const patches: [number, number, number, number, number, number][] = [
    ...TORCHES.map(([x, z]): [number, number, number, number, number, number] => [x, z, 0, 3.4, 3.4, 0.5]),
    ...HOUSES.filter(o => o.kind !== 'barn').map((o): [number, number, number, number, number, number] => [...doorstep(o, 1.5), o.ry, 1.5, 2.5, 0.75]),
    [...s(-10.6, 9.6), 0, 1.5, 2, 0.7]
  ];
  const P: number[] = [],
    U: number[] = [],
    I: number[] = [],
    N = 6;
  for (const [x, z, ry, a, b, force] of patches)
    for (let j = 0, o = P.length / 3; j <= N; j++)
      for (let i = 0; i <= N; i++) {
        const u = (i / N) * 2 - 1,
          v = (j / N) * 2 - 1,
          X = x + u * a * Math.cos(ry) + v * b * Math.sin(ry),
          Z = z + v * b * Math.cos(ry) - u * a * Math.sin(ry);
        P.push(X, height(X, Z) + 0.05, Z);
        U.push(u, v, force);
        if (i < N && j < N) {
          const q = o + j * (N + 1) + i;
          I.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2);
        }
      }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('spot', new T.Float32BufferAttribute(U, 3));
  g.setIndex(I);
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {time: U_.time},
      vertexShader:
        'attribute vec3 spot;varying vec3 s;varying float f;uniform float time;void main(){s=spot;float n=position.x*3.1+position.z;f=.86+.09*sin(time*9.+n)+.07*sin(time*17.3+n*2.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 s;varying float f;void main(){float k=max(0.,1.-dot(s.xy,s.xy));gl_FragColor=vec4(vec3(1.,.42,.13)*k*k*s.z*f*.42,1.);}'
    })
  );
  m.renderOrder = -1;
  scene.add(m);
}
function burn(dt: number) {
  for (const [x, z] of TORCHES)
    if (rnd() < dt * 9)
      fx.p(1, x + rnd(-0.03, 0.03), height(x, z) + 1.98, z + rnd(-0.03, 0.03), 0.08, rnd(0.5, 1), 0.03, rnd(0.25, 0.45), 0.2, 0.05, 1, 1, 1, 0.9);
}

// ---------- animals ----------
interface Beast {
  p: Vec;
  yaw: number;
  to: XZ;
  t: number;
  v: number;
  ph: number;
  s: number;
  home: XZ;
  reach: number;
  hen: boolean;
}
let beasts: Beast[] = [];
let goatM: T.InstancedMesh;
let henM: T.InstancedMesh;
function makeBeasts() {
  const coat = {m: 0, ro: 1, w: 0.13},
    g = new Kit();
  g.ball(0.3, {p: [0, 0.62, 0], s: [0.72, 0.78, 1.45], c: 0xffffff, ...coat}, 14);
  g.ball(0.2, {p: [0, 0.68, 0.34], s: [0.75, 1, 0.9], c: 0xffffff, ...coat}, 12);
  g.bar([0, 0.72, 0.42], [0, 0.93, 0.6], 0.095, {c: 0xffffff, ...coat, r2: 0.07}, 9);
  g.ball(0.11, {p: [0, 0.96, 0.69], s: [0.72, 0.8, 1.45], r: [0.45, 0, 0], c: 0xe8dccb, ...coat}, 12);
  for (const e of [-1, 1]) {
    g.tube([[e * 0.035, 1.03, 0.62], [e * 0.06, 1.17, 0.56], [e * 0.1, 1.24, 0.44]], 0.014, {c: 0x6a5d4c, m: 0, ro: 0.7, w: 0.02}, 8);
    g.ball(0.05, {p: [e * 0.105, 0.98, 0.6], s: [1.3, 0.35, 0.6], c: 0xcdbfa9, ...coat}, 7);
    for (const z of [-0.27, 0.27]) {
      g.bar([e * 0.12, 0.55, z], [e * 0.125, 0.06, z + 0.01], 0.042, {c: 0xe0d2bd, ...coat, r2: 0.028}, 7);
      g.cyl(0.03, 0.036, 0.07, {p: [e * 0.125, 0.035, z + 0.012], c: 0x2c2520, m: 0, ro: 0.8, w: 0.02}, 7);
    }
  }
  g.bar([0, 0.78, -0.4], [0, 0.86, -0.52], 0.035, {c: 0xffffff, ...coat, r2: 0.012}, 6);
  const c = new Kit(),
    plume = {m: 0, ro: 1, w: 0.02};
  c.ball(0.12, {p: [0, 0.2, 0], s: [0.82, 0.85, 1.25], c: 0xffffff, ...plume}, 12);
  c.ball(0.07, {p: [0, 0.3, 0.11], s: [0.8, 1.3, 0.8], c: 0xffffff, ...plume}, 9);
  c.ball(0.042, {p: [0, 0.39, 0.14], c: 0xffffff, ...plume}, 8);
  c.add(new T.ConeGeometry(0.014, 0.045, 5), {p: [0, 0.385, 0.195], r: [1.57, 0, 0], c: 0xd69a35, ...plume});
  c.box(0.01, 0.045, 0.06, {p: [0, 0.44, 0.14], c: 0xb8281c, ...plume});
  c.box(0.03, 0.15, 0.1, {p: [0, 0.31, -0.15], r: [-0.5, 0, 0], c: 0x4a3a30, ...plume});
  for (const e of [-1, 1]) c.bar([e * 0.04, 0.12, 0], [e * 0.04, 0, 0.01], 0.008, {c: 0xd69a35, ...plume}, 4);
  const crowd = (k: Kit, n: number, tints: number[]) => {
    const q = new T.InstancedMesh(k.done(), hullMat(), n);
    q.castShadow = q.receiveShadow = true;
    q.frustumCulled = false;
    for (let i = 0; i < n; i++) q.setColorAt(i, new T.Color(tints[i % tints.length]));
    scene.add(q);
    return q;
  };
  goatM = crowd(g, 9, [0xcbbfae, 0x6b5140, 0xe4dccd, 0x8d6f54, 0x3f342c]);
  henM = crowd(c, 9, [0x9a5a30, 0xd9cdb8, 0x6d4428, 0xb97a42]);
  const put = (n: number, home: XZ, reach: number, hen: boolean) => {
    for (let i = 0; i < n; i++) {
      const a = rnd(6.28),
        r = reach * Math.sqrt(rnd());
      const x = home[0] + Math.cos(a) * r,
        z = home[1] + Math.sin(a) * r;
      beasts.push({p: V(x, height(x, z), z), yaw: rnd(6.28), to: [x, z], t: rnd(1, 8), v: 0, ph: rnd(6), s: rnd(0.85, 1.12), home, reach, hen});
    }
  };
  put(9, [-41, -76.4], 3.4, false);
  put(5, s(3.6, 8.6), 2.6, true);
  put(4, at(east, 1.5, east.d / 2 + 2.6), 1.9, true);
}
const M = new T.Matrix4();
const E = new T.Euler();
const Q = new T.Quaternion();
const SC = V();
function graze(dt: number) {
  let g = 0,
    c = 0;
  for (const b of beasts) {
    const dx = b.to[0] - b.p.x,
      dz = b.to[1] - b.p.z,
      d = Math.hypot(dx, dz);
    if (d > 0.15 && b.v > 0) {
      const a = Math.atan2(dx, dz) - b.yaw;
      b.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-dt * 4));
      const x = b.p.x + Math.sin(b.yaw) * b.v * dt,
        z = b.p.z + Math.cos(b.yaw) * b.v * dt;
      if (solids(x, z).every(o => Math.hypot(o.x - x, o.z - z) > Math.min(o.r, 1) + 0.25)) b.p.set(x, height(x, z), z);
      else b.v = 0;
    } else b.v = 0;
    if ((b.t -= dt) <= 0) {
      const a = rnd(6.28),
        r = b.reach * Math.sqrt(rnd());
      b.to = [b.home[0] + Math.cos(a) * r, b.home[1] + Math.sin(a) * r];
      b.v = b.hen ? rnd(0.4, 0.9) : rnd(0.35, 0.6);
      b.t = rnd(4, 13);
    }
    b.ph += dt * (b.v ? 9 : 1);
    // Heads go down to the grass, or to the grain in quick pecks.
    const tip = b.v ? 0.03 * Math.sin(b.ph) : b.hen ? 0.75 * clamp(Math.sin(b.ph * 5) * 3 - 1.6) : 0.05 * Math.sin(b.ph * 0.8);
    M.compose(b.p, Q.setFromEuler(E.set(tip, b.yaw, b.v ? 0.03 * Math.sin(b.ph) : 0, 'YXZ')), SC.setScalar(b.s));
    b.hen ? henM.setMatrixAt(c++, M) : goatM.setMatrixAt(g++, M);
  }
  upload(goatM);
  upload(henM);
}

// ---------- the round ----------
export function callVillagers() {
  if (!GATES) return;
  if (!props) {
    makeProps();
    makeBeasts();
    makeFires();
  }
  husks.V = [];
  folk = cast().map(([name, woman, face, speed, stops], n) => {
    const [x, z] = stops[0].p,
      h = husks.villager(V(x, height(x, z), z));
    Object.assign(h, {name, woman, id: faceId(face, 1500 + n * 40), set: face >> 2, yaw: Math.atan2(stops[0].face[0] - x, stops[0].face[1] - z)});
    if (woman) {
      h.scale *= 0.95;
      h.wd = Math.min(h.wd, 1) * 0.94;
    }
    return {h, stops, i: 0, t: rnd(2, stops[0].t), pace: speed, scare: 0, fire: rnd(1, 3)};
  });
  count();
}
// ---------- their lives ----------
export const census = () => ({alive: folk.filter(o => o.h.st !== 'dead').length, all: folk.length});
// The life of the village: everyone's health together.
function count() {
  S.st = (100 * folk.reduce((n, o) => n + Math.max(0, o.h.hp), 0)) / (LIFE * folk.length);
  set('alive', census().alive, n => ($('alive') ? ($('alive').textContent = String(n)) : 0));
}
const living = () => folk.filter(o => o.h.st !== 'dead').map(o => o.h);
// Whom a raider with a blade or a javelin goes for: someone near whom nobody else is after yet and no guard protects.
export function victim(h: Husk): Husk | null {
  let best: Husk | null = null,
    cost = Infinity;
  for (const {h: q} of folk) {
    if (q.st === 'dead') continue;
    let c = q.p.distanceTo(h.p);
    for (const o of husks.L) if (o !== h && o.st !== 'dead' && (o.foe === q || o.prey === q)) c += 12;
    for (const g of husks.G) if (g.st !== 'dead' && !g.tower && g.p.distanceTo(q.p) < 7) c += 8;
    if (c < cost) {
      cost = c;
      best = q;
    }
  }
  return best;
}
// Whether an arrow from x,z would really reach a villager, and whom.
const from = V();
function reaches(x: number, z: number, q: Husk, v: number): Husk | null {
  from.set(x, height(x, z) + 1.5, z);
  // He aims at where the villager will be.
  const t = from.distanceTo(q.p) / v;
  chest.set(q.p.x + Math.sin(q.yaw) * q.v * t, q.p.y + 1.1, q.p.z + Math.cos(q.yaw) * q.v * t);
  const hit = flight.predict(from, lob(from, chest, v, way).multiplyScalar(v), {who: 'e'})?.hit.h;
  return hit?.job !== undefined ? hit : null;
}
// A place for an archer, 32 to 62 metres from the people, with a clear shot at one of them. Beside a wall if
// one serves. Null if a few tries find none.
export function vantage(h: Husk, sites: Vec[]): Vec | null {
  const all = living();
  if (!all.length) return null;
  const v = RAIDER_SHOT[h.type]!.speed,
    near = sites.filter(p => p.distanceTo(h.p) < 45).sort((a, b) => a.distanceTo(h.p) - b.distanceTo(h.p));
  for (let i = 0; i < 9; i++) {
    const q = all[Math.floor(rnd(all.length))],
      wall = i < 4 && near[i];
    let x: number, z: number;
    if (wall) {
      x = wall.x + (i % 2 ? 2.05 : -2.05);
      z = wall.z - 2.5;
    } else {
      const a = Math.atan2(h.p.x - q.p.x, h.p.z - q.p.z) + rnd(-0.7, 0.7),
        r = rnd(32, 58);
      x = q.p.x + Math.sin(a) * r;
      z = q.p.z + Math.cos(a) * r;
    }
    const d = Math.hypot(x - q.p.x, z - q.p.z);
    if (d < 26 || d > 66 || !free(x, z, 0.5) || height(x, z) > 9) continue;
    if (husks.L.some(o => o !== h && o.st !== 'dead' && o.tgt && Math.hypot(o.tgt.x - x, o.tgt.z - z) < 1.6)) continue;
    if (reaches(x, z, q, v)) return V(x, height(x, z), z);
  }
  return null;
}
export function nearest(p: Vec): Husk | null {
  let best: Husk | null = null,
    far = Infinity;
  for (const {h} of folk) {
    if (h.st === 'dead') continue;
    const d = Math.hypot(h.p.x - p.x, h.p.z - p.z);
    if (d < far) {
      far = d;
      best = h;
    }
  }
  return best;
}
const lastVillager = {
  own: SAY.own,
  knife: 'A knife runner reached the last villager. Stop the fast runners first.',
  blade: 'A raider cut down the last villager. Keep the paths to the houses covered.',
  spear: 'A javelin hit the last villager. Stop the hillmen before they get close.',
  fire: 'The last villager died in the fire. Pick off the fire archers.',
  shot: 'The last villager was shot. Look for archers with a clear view of the houses.'
};
export function hurtVillager(h: Husk, n: number, push: Vec, cause: keyof typeof lastVillager) {
  if (h.st === 'dead' || S.over) return;
  h.hp = Math.max(0, h.hp - n);
  h.stag = 0.5;
  for (const o of folk) if (o.h.p.distanceTo(h.p) < 9) o.scare = rnd(2, 3.5);
  if (h.hp > 0) return count();
  husks.kill(h, push);
  cry(h, 1);
  feed(h.name!.split(',')[0] + (cause === 'own' ? ' died by your bolt' : ' is dead'));
  count();
  if (!S.st) S.defeat = lastVillager[cause];
}
// Stones and fire hurt everyone they land beside.
export function crush(p: Vec, reach: number, n: number) {
  for (const {h} of folk) {
    const d = Math.hypot(h.p.x - p.x, h.p.z - p.z);
    if (d < reach) hurtVillager(h, n * (1 - (0.5 * d) / reach), V(h.p.x - p.x, 1.2, h.p.z - p.z).normalize().multiplyScalar(3), 'fire');
  }
}
// Between waves the wounded recover. The dead do not.
export function heal() {
  for (const {h} of folk) if (h.st !== 'dead') h.hp = LIFE;
  count();
}
// The villager a raider shoots at: one he can really hit from where he stands, or else the nearest.
const eye = V();
const way = V();
const chest = V();
function choose(h: Husk): Husk | null {
  const v = RAIDER_SHOT[h.type]!.speed;
  // The hunters shoot back, so they come first, then whoever is wounded, then whoever is close.
  const worth = (q: Husk) => q.p.distanceTo(h.p) - (q.job === 'hunt' ? 18 : 0) - 9 * (LIFE - q.hp),
    all = living().sort((a, b) => worth(a) - worth(b));
  for (const q of all.slice(0, 7)) {
    const hit = reaches(h.p.x, h.p.z, q, v);
    if (hit) return hit;
  }
  h.wait = Math.min(h.wait, 1.2); // Nothing to hit from here, so he soon moves on.
  return all[0] || null;
}
export function aimPoint(h: Husk, out: Vec): Vec {
  if (!h.prey || h.prey.st === 'dead') h.prey = choose(h);
  const q = h.prey;
  const t = q ? h.p.distanceTo(q.p) / RAIDER_SHOT[h.type]!.speed : 0;
  return q ? out.set(q.p.x + Math.sin(q.yaw) * q.v * t, q.p.y + 1.1, q.p.z + Math.cos(q.yaw) * q.v * t) : out.set(STATION.x, STATION.y + 1.6, STATION.z);
}
function go(o: Villager, [x, z]: XZ, v: number, dt: number) {
  const h = o.h,
    l = Math.hypot(x - h.p.x, z - h.p.z),
    by = (l > 1 && seek(h, x, z, dt, () => [])) || [x, z];
  turn(h, Math.atan2(by[0] - h.p.x, by[1] - h.p.z), dt, 4);
  pace(h, Math.min(v, l + 0.35), dt);
  h.p.x += Math.sin(h.yaw) * h.v * dt;
  h.p.z += Math.cos(h.yaw) * h.v * dt;
}
// A hunter with a raider in reach. Returns true while he is busy with him.
function hunt(o: Villager, dt: number) {
  const h = o.h;
  let foe: Husk | null = null,
    far = 52;
  for (const q of husks.L) {
    if (q.st === 'dead' || q.gone) continue;
    const d = q.p.distanceTo(h.p);
    if (d < far) {
      far = d;
      foe = q;
    }
  }
  if (!foe) {
    h.aim = lerp(h.aim, 0, 1 - Math.exp(-dt * 4));
    h.draw = 0;
    return false;
  }
  pace(h, 0, dt);
  const off = turn(h, Math.atan2(foe.p.x - h.p.x, foe.p.z - h.p.z), dt, 4);
  if (o.fire > 1.1 || off < 0.35) o.fire -= dt;
  h.aim = lerp(h.aim, o.fire < 1.4 ? 1 : 0, 1 - Math.exp(-dt * 5));
  h.draw = clamp(1.15 - o.fire);
  const at = chest.copy(foe.p).setY(foe.p.y + 1.1);
  at.x += Math.sin(foe.yaw) * foe.v * (far / ARCHER.speed);
  at.z += Math.cos(foe.yaw) * foe.v * (far / ARCHER.speed);
  const from = h.muz || eye.copy(h.p).setY(h.p.y + 1.5),
    d = lob(from, at, ARCHER.speed, way);
  h.aimP = clamp(d.y * 1.5, -0.6, 0.9);
  if (o.fire <= 0) {
    d.x += rnd(-0.02, 0.02);
    d.y += rnd(-0.02, 0.02);
    d.z += rnd(-0.02, 0.02);
    loose(from, d.normalize(), ARCHER.speed, {who: 'g', pow: ARCHER.power, hunter: true});
    snd('twang', h.p, {g: 0.7, rank: 'far'});
    o.fire = rnd(2.6, 3.6);
  }
  return true;
}
export function villagers(dt: number) {
  if (!folk.length) return;
  for (const o of folk) {
    const h = o.h;
    if (h.st === 'dead') {
      if (h.dt < 7) husks.rag(h, dt);
      continue;
    }
    h.t += dt;
    h.stag = Math.max(0, h.stag - dt);
    o.scare = Math.max(0, o.scare - dt);
    const stop = o.stops[o.i],
      hunter = o.stops[0].job === 'hunt';
    h.job = '';
    if (hunter && hunt(o, dt)) h.job = 'hunt';
    else if (o.scare > 0) pace(h, 0, dt);
    else {
      const before = o.stops[(o.i + o.stops.length - 1) % o.stops.length],
        off = Math.hypot(stop.p[0] - h.p.x, stop.p[1] - h.p.z);
      if (off > (h.v < 0.1 ? 0.7 : 0.45)) {
        h.job = hunter ? 'hunt' : before.load || '';
        go(o, stop.p, o.pace, dt);
      } else {
        pace(h, 0, dt);
        turn(h, Math.atan2(stop.face[0] - h.p.x, stop.face[1] - h.p.z), dt);
        h.job = stop.job || '';
        h.look = stop.job === 'talk' ? 0.25 * Math.sin(h.t * 0.7) : 0;
        if ((o.t -= dt) <= 0 && o.stops.length > 1) {
          o.i = (o.i + 1) % o.stops.length;
          o.t = o.stops[o.i].t * rnd(0.8, 1.3);
        }
      }
    }
    h.cr = lerp(h.cr, o.scare > 0 && !hunter ? 0.95 : h.job === 'wash' ? 0.55 : 0, 1 - Math.exp(-dt * 4));
    h.p.y = height(h.p.x, h.p.z);
    husks.pose(h, dt);
  }
  count();
  graze(dt);
  smoke(dt);
  burn(dt);
}
// Hearth smoke over the roofs and the oven, leaning with the wind.
function smoke(dt: number) {
  const puff = (x: number, y: number, z: number, k: number) =>
    fx.p(0, x + rnd(-0.06, 0.06), y, z + rnd(-0.06, 0.06), rnd(0.3, 0.6), rnd(0.9, 1.4), rnd(0, 0.2), rnd(5, 8), 0.16 * k, rnd(2.2, 3.4) * k, 0.42, 0.42, 0.45, 0.13, {d: 0.16, w: 0.5});
  if (S.st > 0)
    for (const o of HOUSES)
      if (o.kind !== 'barn' && rnd() < dt * 1.7) {
        const [x, z] = at(o, -o.door * 0.9, -0.25);
        puff(x, height(o.x, o.z) + smokeAt(o), z, 1);
      }
  if (rnd() < dt * 2.2) puff(STATION.x - 10.8, STATION.y + 1.8, STATION.z + 7.5, 0.8);
}

// ---------- drawing ----------
const X = V();
const Y = V();
const Z = V();
const A = V();
export function drawProps() {
  if (!props) return;
  for (const k in props) props[k].count = 0;
  for (const {h} of folk) {
    if (h.gone || h.st === 'dead' || !h.job) continue;
    const q = props[h.job];
    if (!q) continue;
    const l = h.pts[11],
      r = h.pts[12];
    if (h.job === 'jar' || h.job === 'sack') {
      // On the shoulder, or in both arms.
      Z.set(Math.sin(h.yaw), 0, Math.cos(h.yaw));
      X.set(Z.z, 0, -Z.x);
      if (h.job === 'jar') A.copy(h.pts[3]).addScaledVector(X, -0.06).addScaledVector(Z, 0.02).setY(h.pts[3].y + 0.05);
      else A.copy(h.pts[3]).addScaledVector(X, 0.03).addScaledVector(Z, -0.06).setY(h.pts[3].y + 0.03);
      Y.set(0, 1, 0);
    } else {
      // A shaft held in both hands runs from the upper hand to the lower one.
      A.copy(r);
      if (h.job === 'staff') Y.set(0.05, 1, 0.03).normalize();
      else if (h.job === 'chop') Y.subVectors(r, h.pts[3]).normalize();
      else Y.subVectors(r, l).normalize();
      Z.set(Math.sin(h.yaw), 0, Math.cos(h.yaw));
      X.crossVectors(Y, Z).normalize();
      Z.crossVectors(X, Y);
    }
    q.setMatrixAt(q.count++, M.makeBasis(X, Y, Z).setPosition(A));
  }
  // Hillmen carry a javelin level at the shoulder and tip it back to throw.
  for (const h of husks.L) {
    if (!h.hill || h.st === 'dead' || h.blade || props.javelin.count >= 40 || (h.fire > 2.1 && h.st === 'cover')) continue;
    Y.set(Math.sin(h.yaw), 0.12 + 0.35 * (h.draw || 0) * h.aim, Math.cos(h.yaw)).normalize();
    X.crossVectors(Y, Z.set(0, 1, 0)).normalize();
    Z.crossVectors(X, Y);
    props.javelin.setMatrixAt(props.javelin.count++, M.makeBasis(X, Y, Z).setPosition(h.pts[12]));
  }
  for (const k in props) upload(props[k]);
}
