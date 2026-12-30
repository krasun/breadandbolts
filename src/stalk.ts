// What the hunter can actually see, and how to reach a new position on foot.
import {Vector3} from 'three';
import {floorAt, obstruction, passable, soil, wheat} from './farm.ts';
import type {Vec} from './types.ts';

export function visibleFrom(from: Vec, to: Vec) {
  const d = to.clone().sub(from),
    distance = d.length();
  if (!distance) return true;
  d.divideScalar(distance);
  if (obstruction(from, d, distance)) return false;
  for (let i = 0.4; i < distance; i += 0.65) {
    const x = from.x + d.x * i,
      z = from.z + d.z * i,
      y = from.y + d.y * i;
    if (y < soil(x, z) || (distance > 3 && y < 1.41 && wheat(x, z))) return false;
  }
  return true;
}

// A metre grid, joined only where he can walk. Compute it once, on the first hunt.
const W = 101,
  N = W * 91;
const point = (i: number) => {
  const x = (i % W) - 50,
    z = Math.floor(i / W) - 45;
  return new Vector3(x, floorAt(x, z), z);
};
function clear(a: Vec, b: Vec) {
  const n = Math.ceil(a.distanceTo(b) * 7);
  let y = a.y;
  for (let i = 1; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n,
      z = a.z + ((b.z - a.z) * i) / n;
    if (!passable(x, z, y, 0.37)) return false;
    y = floorAt(x, z);
  }
  return true;
}
function link() {
  const cells = Array.from({length: N}, (_, i) => point(i)).map(p => (passable(p.x, p.z, p.y, 0.37) ? p : null));
  return cells.map((p, i) => {
    const edges: number[] = [];
    if (p)
      for (const j of [i - 1, i + 1, i + W, i - W, i + W + 1, i + W - 1, i - W + 1, i - W - 1]) {
        const q = cells[j];
        if (!q || Math.abs(p.x - q.x) > 1 || Math.abs(p.y - q.y) > 0.56) continue;
        // Every tree and wall has a footprint wider than a cell with the
        // shoulder margin. A diagonal also needs both neighbouring cells.
        if (p.x !== q.x && p.z !== q.z && (!cells[i + q.x - p.x] || !cells[j + p.x - q.x])) continue;
        if (passable((p.x + q.x) / 2, (p.z + q.z) / 2, p.y, 0.37)) edges.push(j);
      }
    return edges;
  });
}
let edges: number[][] | undefined;
export const prepareRoutes = () => (edges ??= link());
export function route(from: Vec, to: Vec) {
  const edges = prepareRoutes();
  // He can start between grid points, even beside a corner. Find a reachable first step.
  let start = -1,
    dist = Infinity;
  for (let z = Math.round(from.z) - 2; z <= Math.round(from.z) + 2; z++)
    for (let x = Math.round(from.x) - 2; x <= Math.round(from.x) + 2; x++) {
      const i = (z + 45) * W + x + 50;
      if (!edges[i]?.length) continue;
      const p = point(i),
        d = p.distanceTo(from);
      if (d < dist && clear(from, p)) {
        start = i;
        dist = d;
      }
    }
  if (start < 0) return [];
  const parent = new Int16Array(N).fill(-1),
    queue = [start];
  parent[start] = start;
  let best = start;
  dist = Infinity;
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k],
      d = point(i).distanceToSquared(to);
    if (d < dist) {
      best = i;
      dist = d;
    }
    if (d <= 0.51) break;
    for (const j of edges[i])
      if (parent[j] < 0) {
        parent[j] = i;
        queue.push(j);
      }
  }
  const path = [point(best)];
  for (let i = best; i !== start;) path.push(point((i = parent[i])));
  // Remove redundant waypoints while leaving enough room for his shoulders.
  const steps: Vec[] = [];
  let here = from;
  for (let i = path.length - 1; i >= 0; i--) {
    while (i > 0 && clear(here, path[i - 1])) i--;
    here = path[i];
    steps.push(here);
  }
  return steps;
}
