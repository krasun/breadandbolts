// The farm in Tuscany. The same plan drives the builders, footsteps, sight and bolts.
// North is -z. All dimensions are in metres.
import type {Vec, XZ} from './types.ts';

export const GATE = 40,
  START = 43,
  DOOR = {x: 9, z: -21},
  LOFT = 3.2,
  TABLE_Z = DOOR.z - 2.98;
export const WHEAT = [
  [-24, -3, 3, 31],
  [5, 19, 11, 32]
];
export const VINES = [24, 28, 32, 36, 40, 44];
export const JARS: XZ[] = [
  [-11, -4],
  [11, 5],
  [-29, 25],
  [21, -18],
  [-7, -26],
  [33, 23]
];
export const OLIVES: XZ[] = [];
for (let i = 0; i < 5; i++)
  for (let j = 0; j < 4; j++) OLIVES.push([22 + i * 5.7 + Math.sin(i + j * 4), -38 + j * 5.5 + Math.sin(i * 5 + j)]);
export const CYPRESS: XZ[] = [
  [-5.35, 36],
  [5.35, 36],
  [-5, 22],
  [7, 17],
  [-6, 6],
  [-3, -22],
  [20, -29],
  [20, -32],
  [-32, -16],
  [-36, -27],
  [39, 21]
];
export const wheat = (x: number, z: number) => WHEAT.some(([l, r, n, s]) => x >= l && x <= r && z >= n && z <= s);
const ramp = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export function soil(x: number, z: number) {
  const hill = 1 - ((x + 40) / 15) ** 2 - ((z - 10) / 15) ** 2;
  return 2.6 * ramp((z - 31) / 10) + 5.8 * ramp(hill);
}
export const road = (z: number) => 9 * ramp((10 - z) / 30) + 0.9 * Math.sin(z * 0.16);
export interface Block {
  x: number;
  z: number;
  w: number;
  d: number;
  base: number;
  top: number;
  kind: 'stone' | 'plaster' | 'boards' | 'post' | 'crate' | 'tree' | 'vine' | 'step' | 'door' | 'roof' | 'floor';
}
export const BLOCKS: Block[] = [];
function block(kind: Block['kind'], x: number, z: number, w: number, d: number, top: number, base = 0) {
  BLOCKS.push({kind, x, z, w, d, base, top});
}
// Open gate and the broken runs of dry stone through the fields.
for (const s of [-1, 1]) {
  block('post', s * 1.45, GATE, 0.39, 0.42, 4.78, 2.45);
  block('stone', s * 9, GATE, 14.7, 0.68, 3.84, 2.45);
}
for (const [x, z, w, d, h] of [
  [-9, 1, 11, 0.68, 1.46],
  [-14, -1, 0.68, 4, 1.45],
  [12, 8, 12, 0.68, 1.48],
  [19, 4, 0.65, 7, 1.4],
  [-31, 29, 13, 0.68, 1.65],
  [-31, -1, 9, 0.68, 1.55],
  [27, -19, 10, 0.74, 1.55],
  [35, 26, 16, 0.7, 1.45],
  [-12, -23, 12, 0.7, 1.5],
  [-5, -31, 0.7, 8, 1.6],
  [5, -36, 16, 0.7, 1.36],
  [32, 32, 0.7, 7, 1.56],
  [-38, -25, 8, 0.7, 1.45],
  [-26, 15, 0.7, 10, 1.6]
])
  block('stone', x, z, w, d, h);
for (const [x, z, w, d, h] of [
  [-26, -11, 3, 2, 2.3],
  [-19, -15, 2, 2, 1.4],
  [-17, -4, 2.4, 1.6, 1.75],
  [2, -16, 2, 2, 1.65],
  [20, 17, 2, 2, 1.7],
  [-16, 33, 2, 1.6, 1.7],
  [-2, -9, 2, 2, 1.35],
  [4, 30, 1.6, 1.6, 1.66]
])
  block('crate', x, z, w, d, h + soil(x, z), soil(x, z) - 0.12);
for (const [x, z] of [...CYPRESS, ...OLIVES]) block('tree', x, z, 0.49, 0.49, 2.5 + soil(x, z), soil(x, z));
for (const x of VINES) for (const z of [-9, 8]) block('vine', x, z, 0.8, 13, 1.75);
for (const [x, z] of JARS) block('post', x - 0.72, z, 0.14, 0.16, 2.72);

// Barn doors at either end. Daylight comes through gaps between the boards.
for (const x of [-30, -16])
  for (const [base, top] of [
    [0, 1.12],
    [1.84, 4.6]
  ])
    block('boards', x, -13, 0.24, 14, top, base);
for (const z of [-20, -6]) {
  for (const x of [-27.5, -18.5]) block('boards', x, z, 5, 0.24, 4.6);
  block('boards', -23, z, 4, 0.24, 4.6, 3.4);
}
block('roof', -23, -13, 14, 14, 4.8, 4.6);

// House. The family door stays shut through the duel. An outside stair leads up to the windows.
block('door', 9, -21, 2.2, 0.32, 2.55);
for (const x of [4.95, 13.05]) block('plaster', x, -21, 5.9, 0.44, LOFT);
block('plaster', 9, -21, 2.2, 0.44, LOFT, 2.55);
block('plaster', 9, -31, 14, 0.44, 6.5);
block('plaster', 2, -26, 0.44, 10, 6.5);
block('plaster', 16, -26, 0.44, 10, LOFT);
block('plaster', 16, -29.5, 0.44, 3, 6.5, LOFT);
block('plaster', 16, -23.5, 0.44, 5, 6.5, LOFT);
block('plaster', 16, -27, 0.44, 2, 6.5, 5.8);
block('floor', 9, -26, 14, 10, LOFT, LOFT - 0.25);
block('roof', 9, -26, 14, 10, 6.7, 6.5);
block('plaster', 9, -21, 14, 0.44, LOFT + 1.06, LOFT);
block('plaster', 9, -21, 14, 0.44, 6.5, LOFT + 2.52);
for (const [x, w] of [
  [3.25, 2.5],
  [7, 2],
  [11, 2],
  [14.75, 2.5]
])
  block('plaster', x, -21, w, 0.44, LOFT + 2.52, LOFT + 1.06);
for (let i = 0; i < 16; i++) block('step', 17.3, -17.25 - i * 0.5, 2.15, 0.5, (i + 1) * 0.2);
block('step', 17.3, -27, 2.15, 4, LOFT);

const inside = (x: number, z: number, b: Block, r = 0) => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r;
export function floorAt(x: number, z: number) {
  if (x >= 2 && x <= 16.23 && z <= -21 && z >= -31) return LOFT;
  if (x >= 16.22 && x <= 18.38 && z <= -17 && z >= -29) return Math.min(LOFT, (-17 - z) * 0.4 + 0.1);
  return soil(x, z);
}
export function passable(x: number, z: number, y: number, radius = 0.29) {
  const floor = floorAt(x, z);
  if (Math.abs(x) > 50 || Math.abs(z) > 45 || Math.abs(floor - y) > 0.55) return false;
  return !BLOCKS.some(b => b.kind !== 'step' && b.top > floor + 0.22 && b.base < floor + 1.95 && inside(x, z, b, radius));
}
// Slab intersections work for both short flight segments and long sight lines.
export function obstruction(p: Vec, d: Vec, limit: number) {
  let hit: Block | undefined;
  const ix = 1 / (d.x || 1e-12),
    iy = 1 / (d.y || 1e-12),
    iz = 1 / (d.z || 1e-12);
  for (const b of BLOCKS) {
    const l = (b.x - b.w / 2 - p.x) * ix,
      r = (b.x + b.w / 2 - p.x) * ix;
    let near = Math.max(0, Math.min(l, r)),
      far = Math.min(limit, Math.max(l, r));
    if (near > far) continue;
    const n = (b.z - b.d / 2 - p.z) * iz,
      s = (b.z + b.d / 2 - p.z) * iz;
    near = Math.max(near, Math.min(n, s));
    far = Math.min(far, Math.max(n, s));
    if (near > far) continue;
    const u = (b.base - p.y) * iy,
      v = (b.top - p.y) * iy;
    near = Math.max(near, Math.min(u, v));
    if (near <= Math.min(far, Math.max(u, v))) {
      hit = b;
      limit = near;
    }
  }
  return hit && {block: hit, t: limit};
}
