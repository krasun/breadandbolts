// Pieces that fly off and come to rest: shards, planks and shields.
import * as T from 'three';
import {Kit, V, lerp, rnd, tinted} from '../core.ts';
import {height} from '../world.ts';
import {G} from './rules.ts';
import {cb, scene} from './stage.ts';
import type {Geometry, Husk, Shard, Vec} from '../types.ts';

export const SHARD: Shard[] = [];
let shardG: Geometry;
export const popShards = (p: Vec, c: number, imp: Vec) => {
  shardG ??= (() => {
    const k = new Kit(),
      g = new T.SphereGeometry(0.3, 5, 3, 0, 0.75, 1.1, 0.7);
    g.translate(-0.27, -0.05, -0.09);
    k.add(g, {c: 0xffffff, m: 0, ro: 0.85, w: 0.1});
    return k.done();
  })();
  for (let i = 0; i < 10; i++) {
    const m = new T.Mesh(shardG, tinted(c));
    m.position.copy(p).add(cb.set(rnd(-0.2, 0.2), rnd(-0.25, 0.25), rnd(-0.2, 0.2)));
    m.rotation.set(rnd(6), rnd(6), rnd(6));
    m.scale.setScalar(rnd(0.6, 1.2));
    m.castShadow = true;
    scene.add(m);
    SHARD.push({m, v: V(rnd(-3, 3), rnd(-0.5, 3.4), rnd(-2, 2)).add(imp), a: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), t: 9});
  }
};
// Split planks and the iron boss fly off where the shield stood.
let plankG: T.BufferGeometry;
let bossG: Geometry;
export const plank = () => (plankG ??= new Kit().box(0.17, 0.58, 0.035, {c: 0xffffff, m: 0, ro: 0.9, w: 0.17, b: 0.01}).done());
export function popShield(h: Husk, imp: Vec) {
  bossG ??= new Kit().ball(0.12, {c: 0x6b6058, m: 0.8, ro: 0.5, w: 0.7}, 14).done();
  const c = Math.cos(h.yaw),
    s = Math.sin(h.yaw);
  const add = (g: Geometry, color: number, x: number, y: number) => {
    const m = new T.Mesh(g, tinted(color));
    m.position.copy(h.shP!).add(cb.set(c * x, y, -s * x));
    m.rotation.y = h.yaw;
    m.castShadow = true;
    scene.add(m);
    SHARD.push({
      m,
      v: V(c * x * 5 + rnd(-1, 1), y * 2 + rnd(0.5, 2.6), -s * x * 5 + rnd(-1, 1)).addScaledVector(imp, 0.5),
      a: V(rnd(-8, 8), rnd(-8, 8), rnd(-4, 4)),
      t: 9,
      flat: g === plankG
    });
  };
  for (let i = 0; i < 5; i++) for (const y of [-0.3, 0.3]) add(plank(), i % 2 ? 0x86603d : 0x7a5334, -0.37 + i * 0.185, y);
  add(bossG, 0xffffff, 0, 0);
  h.shP = null;
  h.broken = true;
}
export function clearDebris() {
  SHARD.forEach(q => scene.remove(q.m));
  SHARD.length = 0;
}
export function shards(dt: number) {
  for (let i = SHARD.length; i--;) {
    const s = SHARD[i];
    if ((s.t -= dt) < 0) {
      scene.remove(s.m);
      SHARD.splice(i, 1);
      continue;
    }
    if (s.rest) continue;
    s.v.y -= G * dt;
    s.m.position.addScaledVector(s.v, dt);
    s.m.rotation.x += s.a.x * dt;
    s.m.rotation.y += s.a.y * dt;
    if (s.flat) {
      // Planks tip over once they land instead of resting on end.
      const q = s.m.rotation,
        k = 1 - Math.exp(-dt * 9);
      if (s.down) {
        q.x = lerp(q.x, (Math.floor(q.x / Math.PI) + 0.5) * Math.PI, k);
        q.y = lerp(q.y, Math.round(q.y / Math.PI) * Math.PI, k);
        s.settle = (s.settle || 0) + dt;
      } else q.z += s.a.z * dt;
    }
    const g = height(s.m.position.x, s.m.position.z) + 0.05;
    if (s.m.position.y < g) {
      if (s.flat) {
        s.down = 1;
        s.a.set(0, 0, 0);
      }
      s.m.position.y = g;
      s.v.multiplyScalar(0.4);
      s.v.y = Math.abs(s.v.y) * 0.5;
      s.a.multiplyScalar(0.4);
      if (s.v.length() < 0.35 && (!s.flat || s.settle! > 0.7)) s.rest = 1;
    }
  }
}
