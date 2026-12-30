// Things to practise on: hanging kitchenware and the training board.
import * as T from 'three';
import {Kit, V, lerp, rnd, tinted, upload} from '../core.ts';
import {impact} from '../feel.ts';
import {Range} from '../range.ts';
import {RIG, amphora, mark as fired} from '../wagons.ts';
import {STATION} from '../world.ts';
import {JARS} from '../farm.ts';
import {HOME, SHIP} from '../place.ts';
import {swell} from '../strait.ts';
import {MODELS} from '../vessels.ts';
import {U} from '../core.ts';
import {foam} from './foam.ts';
import {SHARD, popShards} from './debris.ts';
import {mark, note, say} from './notices.ts';
import {RELOAD} from './rules.ts';
import {snd} from './sound.ts';
import {M4, Q4, UP, W, ca, fx, scene} from './stage.ts';
import {S, remaining} from './state.ts';
import type {Hit, Shot, Ware, XZ} from '../types.ts';

// The training board. You pull the bolt out again, so a hit there costs nothing and
// changes no record: not the bolts, accuracy or streak.
export let range: Range;
export function practise(a: Shot, h: Hit, force: number) {
  const off = range.hit(a.p, a.d, force, h.aim),
    mine = a.who === 'p' && !S.over,
    bull = off !== null && off <= 0.24;
  snd('stick', a.p, {g: 0.7 * force});
  snd('wood', a.p, {g: 0.45 * force});
  fx.debris(a.p, a.d, 0.7 * force, true);
  if (!mine) return 1;
  if (!a.scored) {
    a.scored = true;
    S.shots--;
    if (remaining() === 1 && !S.rel) S.rel = RELOAD; // The quiver was empty, so load the bolt you got back.
  }
  if (bull) {
    snd('pan', a.p, {g: 0.8});
    fx.sparks(a.p, 12, [5, 3.7, 1.3], 0.4);
  }
  if (bull) {
    note('bull');
    S.reward = 1.4;
  }
  impact(S, 0.4 * force, bull);
  mark(bull);
  return 1;
}
// ---------- hanging kitchenware: cooking pots, wine jugs and bronze pans ----------
const WARE = [
  () => {
    const k = new Kit();
    k.lathe(
      [
        [0, -0.36],
        [0.16, -0.35],
        [0.3, -0.24],
        [0.36, -0.05],
        [0.33, 0.14],
        [0.22, 0.27],
        [0.2, 0.31],
        [0.255, 0.36],
        [0.235, 0.375],
        [0.17, 0.32]
      ],
      {c: 0xb4623a, m: 0, ro: 0.8, w: 0.135},
      30
    );
    fired(k, UP, ca.set(0.3, 0.7, 0));
    k.tor(0.345, 0.013, {p: [0, 0.03, 0], r: [1.5708, 0, 0], c: 0x5b2a1c, m: 0, w: 0}, 30);
    k.tor(0.32, 0.01, {p: [0, 0.13, 0], r: [1.5708, 0, 0], c: 0x5b2a1c, m: 0, w: 0}, 30);
    for (const e of [-1, 1]) k.tor(0.085, 0.024, {p: [e * 0.31, 0.22, 0], c: 0xa35530, m: 0, w: 0.1}, 14);
    k.tube(
      [
        [-0.31, 0.28, 0],
        [-0.16, 0.58, 0],
        [0, 0.68, 0],
        [0.16, 0.58, 0],
        [0.31, 0.28, 0]
      ],
      0.013,
      {c: 0xc7a878, m: 0, ro: 1, w: 0},
      18
    );
    return k.done();
  },
  () => {
    const k = new Kit();
    amphora(k, 0, -0.62, 0, 1.12, [0, 0, 0], 0xc07a4c);
    k.tube(
      [
        [-0.1, 0.3, 0],
        [0, 0.62, 0],
        [0.1, 0.3, 0]
      ],
      0.012,
      {c: 0xc7a878, m: 0, ro: 1, w: 0},
      14
    );
    return k.done();
  },
  () => {
    const k = new Kit();
    k.add(
      new T.LatheGeometry(
        [
          [0, -0.05],
          [0.26, -0.045],
          [0.35, 0.02],
          [0.375, 0.07],
          [0.36, 0.075],
          [0.335, 0.03],
          [0.25, -0.02],
          [0, -0.025]
        ].map(a => new T.Vector2(...(a as XZ))),
        34
      ).rotateX(1.5708),
      {p: [0, -0.08, 0], c: 0xb9853c, m: 0.9, ro: 0.32, w: 0.35}
    );
    for (let i = 1; i < 4; i++) k.tor(0.07 * i, 0.006, {p: [0, -0.08, -0.018], c: 0x8a5f28, m: 0.9, w: 0.2}, 26);
    k.bar([0, 0.28, 0.02], [0, 0.6, 0.02], 0.022, {c: 0x9a6c30, m: 0.9, ro: 0.35, w: 0.3});
    k.tor(0.04, 0.012, {p: [0, 0.64, 0.02], c: 0x9a6c30, m: 0.9}, 14);
    return k.done();
  }
];
// The pots, jugs and pans are three batches, and their cords are one.
export let wares: T.InstancedMesh[];
let cords: T.LineSegments;
const E4 = new T.Euler();
// Where the barrels float at the Crossing, clear of the ship's way.
const BARRELS: XZ[] = [[-22, -98], [-12, -104], [2, -99], [12, -103], [22, -97], [-31, -103], [50, -100], [60, -105]];
const ONE = V(1, 1, 1);
const swing = (b: Ware) => E4.set(-b.c! * 0.5, b.k === 2 ? 0 : b.ph, b.a!);
export function targets() {
  if (!wares) {
    // Barrels adrift take the place of the pots at the Crossing.
    wares = WARE.map((pot, i) => {
      const make = SHIP && !i ? MODELS.barrel : pot;
      const m = new T.InstancedMesh(make(), tinted(), 8);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      return m;
    });
    cords = new T.LineSegments(
      new T.BufferGeometry().setAttribute(
        'position',
        new T.BufferAttribute(new Float32Array(48), 3).setUsage(T.DynamicDrawUsage)
      ),
      new T.LineBasicMaterial({color: 0x6b5236, fog: false})
    );
    cords.frustumCulled = false;
    scene.add(cords);
  }
  S.bal = [];
  const add = (x: number, y: number, z: number, len: number, k: number, amp: number, w: number) =>
    S.bal.push({
      k,
      o: V(STATION.x + x, STATION.y + y, STATION.z + z),
      len,
      amp,
      w,
      ph: S.bal.length * 1.9,
      r: [0.42, 0.42, 0.4][k],
      p: V(),
      up: [0.68, 0.62, 0.64][k]
    });
  if (HOME) {
    for (const [x,z] of JARS) add(x,2.56,z,1.13,0,.04,1.4);
    return balStep();
  }
  if (SHIP) {
    for (const [x, z] of BARRELS) S.bal.push({k: 0, o: V(x, 0, z), len: 1, amp: 1, w: 1, ph: S.bal.length * 1.9, r: 0.62, p: V(), up: 0});
    return balStep();
  }
  RIG.lines.forEach(([a, b, h], n) =>
    [0.2, 0.5, 0.8].forEach((u, i) =>
      add(
        lerp(a[0], b[0], u),
        h - 0.1 * Math.sin(u * 3.14),
        lerp(a[1], b[1], u),
        n ? 1.35 : 1.05,
        (i + n * 2) % 3,
        n ? 0.34 : 0.07,
        n ? 1.7 : 1.2
      )
    )
  );
  RIG.arms.forEach(([x, z, h, d], i) => add(x + d * 2.3, h + 0.12, z, 2.9, i, 0.62, 1.25));
  balStep();
}
export function balStep() {
  const q = cords.geometry.attributes.position;
  let n = 0;
  for (const w of wares) w.count = 0;
  for (const b of S.bal) {
    if (b.dead) continue;
    if (SHIP) {
      const t = U.time.value;
      b.p.set(b.o.x + Math.sin(t * 0.21 + b.ph) * 0.8, swell(b.o.x, b.o.z, t) + 0.12, b.o.z + Math.cos(t * 0.17 + b.ph) * 0.8);
      b.a = 0.3 * Math.sin(t * 1.3 + b.ph);
      b.c = 0.5 * Math.cos(t * 1.1 + b.ph);
      wares[0].setMatrixAt(wares[0].count++, M4.compose(b.p, Q4.setFromEuler(E4.set(1.2 + b.c, b.ph + t * 0.05, b.a)), ca.set(1.15, 1.15, 1.15)));
      if (Math.random() < 0.006) foam(b.p.x, b.p.z, 0.5, 2.5, 0.8, 1);
      continue;
    }
    const a = (b.a = b.amp * Math.sin(S.t * b.w + b.ph)),
      c = (b.c = b.amp * 0.35 * Math.cos(S.t * b.w * 0.8 + b.ph)),
      k = b.up / b.len,
      w = wares[b.k];
    b.p.set(b.o.x + Math.sin(a) * b.len, b.o.y - Math.cos(a) * b.len, b.o.z + Math.sin(c) * b.len * 0.5);
    w.setMatrixAt(w.count++, M4.compose(b.p, Q4.setFromEuler(swing(b)), ONE));
    q.setXYZ(n++, b.o.x, b.o.y, b.o.z);
    q.setXYZ(n++, lerp(b.p.x, b.o.x, k), lerp(b.p.y, b.o.y, k), lerp(b.p.z, b.o.z, k));
  }
  wares.forEach(upload);
  cords.visible = n > 0;
  cords.geometry.setDrawRange(0, n);
  q.needsUpdate = n > 0;
}
export function popBal(b: Ware, who: string, imp = V(0, 0, -2)) {
  if (b.dead) return;
  b.dead = 1;
  if (b.k == 2) {
    const m = new T.Mesh(wares[2].geometry, tinted());
    m.position.copy(b.p);
    m.rotation.copy(swing(b));
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    snd('pan', b.p, {g: 1.4});
    fx.sparks(b.p, 8, [4, 2.6, 1], 0.6);
    SHARD.push({m, v: V(rnd(-1.5, 1.5), 1.2, 0).add(imp), a: V(rnd(-7, 7), 0, rnd(-5, 5)), t: 14});
  } else {
    snd('crash', b.p, {g: 1.5});
    popShards(b.p, b.k ? 0xc07a4c : 0xb4623a, imp);
    for (let i = 0; i < 5; i++)
      fx.p(
        0,
        b.p.x,
        b.p.y,
        b.p.z,
        rnd(-0.8, 0.8),
        rnd(-0.2, 0.8),
        rnd(-0.8, 0.8),
        rnd(0.5, 1),
        0.12,
        0.55,
        0.72,
        0.45,
        0.32,
        0.45,
        {d: 2}
      );
  }
  if (S.phase === 'bal' && S.bal.every(q => q.dead)) say('All targets cleared', 3);
}
export function hangRange() {
  range = new Range(scene);
  W.solid.push(...range.solid);
}
