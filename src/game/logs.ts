// Logs stacked on the slopes of the Mountain Gates. A bolt of yours knocks out the wedges and the whole pile rolls
// down onto whoever stands below. The villagers stack it again before the next wave.
import * as T from 'three';
import {Kit, V, hullMat, rnd, upload} from '../core.ts';
import {shake} from '../feel.ts';
import {capsule} from '../physics.ts';
import {GATES, PILES} from '../place.ts';
import {height} from '../world.ts';
import {husks} from './people.ts';
import {killHusk} from './raiders.ts';
import {snd} from './sound.ts';
import {fx, scene} from './stage.ts';
import {S} from './state.ts';
import type {Vec} from '../types.ts';

const HALF = 1.7;
const R = 0.24;
const STACK = [4, 3, 2]; // Logs in each layer, from the ground up.
const EACH = STACK.reduce((a, b) => a + b);
interface Log {
  p: Vec;
  yaw: number; // Which way it rolls.
  turn: number;
  v: number;
  vy: number;
  spin: number;
  wait: number;
  moving: boolean;
  t: number;
}
export interface Pile {
  p: Vec;
  yaw: number;
  logs: Log[];
  loose: boolean;
}
export let piles: Pile[] = [];
let mesh: T.InstancedMesh;
function stack(pile: Pile) {
  pile.loose = false;
  pile.logs = [];
  const c = Math.cos(pile.yaw),
    s = Math.sin(pile.yaw);
  STACK.forEach((n, j) => {
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 2.04 * R,
        x = pile.p.x + s * u,
        z = pile.p.z + c * u;
      pile.logs.push({p: V(x, height(x, z) + R + j * 1.76 * R, z), yaw: pile.yaw, turn: rnd(6), v: 0, vy: 0, spin: 0, wait: 0, moving: false, t: 0});
    }
  });
}
export function stackLogs() {
  if (!GATES) return;
  if (!mesh) {
    const k = new Kit();
    k.cyl(R, R * 0.9, 2 * HALF, {r: [0, 0, 1.5708], c: 0x5d4531, m: 0, ro: 0.95, w: 0.16}, 11);
    for (const e of [-1, 1]) k.cyl(R * 0.88, R * 0.88, 0.02, {p: [e * HALF, 0, 0], r: [0, 0, 1.5708], c: 0xb58f60, m: 0, ro: 0.9, w: 0.02}, 11);
    for (let i = 0; i < 3; i++) k.bar([-0.9 + i * 0.8, 0, 0], [-0.86 + i * 0.8, Math.cos(i * 2.4) * R * 1.5, Math.sin(i * 2.4) * R * 1.5], 0.04, {c: 0x4a3626, m: 0, w: 0.16}, 5);
    mesh = new T.InstancedMesh(k.done(), hullMat(), PILES.length * EACH);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    piles = PILES.map(([x, z, yaw]) => ({p: V(x, height(x, z), z), yaw, logs: [], loose: false}));
  }
  piles.forEach(stack);
}
// Where a shot meets a pile that still stands.
export function meetPile(o: Vec, d: Vec): {t: number; pile: Pile} | null {
  let best: {t: number; pile: Pile} | null = null;
  for (const pile of piles) {
    if (pile.loose) continue;
    const c = Math.cos(pile.yaw) * (HALF - 0.3),
      s = Math.sin(pile.yaw) * (HALF - 0.3),
      at = pile.p,
      t = capsule(o, d, V(at.x + c, at.y + 0.5, at.z - s), V(at.x - c, at.y + 0.5, at.z + s), 0.85);
    if (t !== null && t > 0 && (!best || t < best.t)) best = {t, pile};
  }
  return best;
}
export function release(pile: Pile) {
  if (pile.loose) return;
  pile.loose = true;
  snd('wood', pile.p, {g: 2.6, rank: 'key'});
  snd('thud', pile.p, {g: 1.6, rank: 'near'});
  fx.dust(pile.p, 14, 1.4);
  shake(S, 0.12);
  // The front of the pile goes first and the top tumbles after it.
  pile.logs.forEach((l, i) => {
    const row = i < 4 ? 0 : i < 7 ? 1 : 2;
    Object.assign(l, {moving: true, wait: Math.max(0, 0.42 - (i % 4) * 0.12 + row * 0.16), v: rnd(4.5, 7), yaw: pile.yaw + rnd(-0.2, 0.2), t: 0});
  });
}
export function rollLogs(dt: number) {
  if (!mesh) return;
  for (const pile of piles)
    for (const l of pile.logs) {
      if (!l.moving || (l.wait -= dt) > 0) continue;
      const sx = Math.sin(l.yaw),
        sz = Math.cos(l.yaw),
        g0 = height(l.p.x, l.p.z),
        slope = height(l.p.x + sx, l.p.z + sz) - g0;
      l.t += dt;
      l.v += (-slope * 6.5 - 0.75) * dt;
      if (slope > 0.5 || l.v < 0.4) {
        l.v = 0;
        if (l.p.y <= g0 + R + 0.02) l.moving = false;
      }
      l.v = Math.min(l.v, 15);
      l.p.x += sx * l.v * dt;
      l.p.z += sz * l.v * dt;
      l.turn += (l.v / R) * dt;
      // It leaves the ground over an edge and bounces a little where it lands.
      const g = height(l.p.x, l.p.z) + R;
      l.vy -= 9.8 * dt;
      l.p.y += l.vy * dt;
      if (l.p.y < g) {
        if (l.vy < -3) {
          snd('dirt', l.p, {g: 0.8, rank: 'far'});
          fx.dust(l.p, 3, 0.8);
        }
        l.p.y = g;
        l.vy = l.vy < -2 ? -l.vy * 0.28 : 0;
      }
      if (l.v > 2.5 && rnd() < dt * 5) fx.dust(l.p, 1, 0.8);
      if (l.v < 1.6) continue;
      for (const h of husks.L) {
        if (h.st === 'dead' || h.gone || Math.abs(h.p.y - l.p.y) > 1.6) continue;
        const dx = h.p.x - l.p.x,
          dz = h.p.z - l.p.z;
        if (Math.abs(dx * sx + dz * sz) > 0.55 || Math.abs(dx * sz - dz * sx) > HALF + 0.25) continue;
        snd('thud', h.p, {g: 1.2, rank: 'near'});
        killHusk(h, V(sx * l.v * 0.5, 1.4, sz * l.v * 0.5), 'body', 'x', true);
        l.v *= 0.9;
      }
    }
}
const M = new T.Matrix4();
const Q = new T.Quaternion();
const E = new T.Euler();
const ONE = V(1, 1, 1);
export function drawLogs() {
  if (!mesh) return;
  mesh.count = 0;
  for (const pile of piles) for (const l of pile.logs) mesh.setMatrixAt(mesh.count++, M.compose(l.p, Q.setFromEuler(E.set(l.turn, l.yaw, 0, 'YXZ')), ONE));
  upload(mesh);
}
