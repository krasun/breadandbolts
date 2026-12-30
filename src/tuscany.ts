// The last stretch of white road. Above the farm, alternating strips of stubble and olives
// follow the folds of the hills. The high ridges at the back fade into blue haze.
import * as T from 'three';
import {grown} from './coast.ts';
import {sstep, V} from './core.ts';
import {CYPRESS, OLIVES, VINES, WHEAT} from './farm.ts';
import {bush} from './foliage.ts';
import {bole, corn, meadow, twist, vineSpray} from './home-flora.ts';
import {fields, hamlets, hills} from './home-land.ts';
export {fields, fieldsMaterial} from './home-land.ts';
import {buildings} from './home-buildings.ts';
export {frontDoor} from './home-buildings.ts';
import {LIGHT, simplify} from './light.ts';
import {plant} from './pula-coast.ts';
import {add} from './pula.ts';
import {Timber} from './wagons.ts';
import {Leaves, aside, halfway, lr, mark} from './world.ts';
import type {Built, Part} from './world.ts';

const wood = {c: 0x725039, m: 0, ro: 0.84, w: 0.16};
// A solid tapered silhouette instead of the leaf cards on the light path.
function spire(near: boolean) {
  const a = new Leaves(),
    green = new T.Color(0x344628);
  const rows = near ? 18 : 9,
    sides = near ? 10 : 6;
  for (let j = 0; j <= rows; j++) {
    const t = j / rows,
      r = (0.15 + 0.71 * Math.sin(t * Math.PI) ** 0.52) * (1.2 - 0.64 * t);
    for (let i = 0; i < sides; i++) {
      const u = ((i + j * 0.16) * Math.PI * 2) / sides,
        x = Math.cos(u),
        z = Math.sin(u),
        f = r * lr(0.84, 1.16);
      const v = a.v([x * f, t * 7.8, z * f], [x, t * 0.8, z], green, lr(0.62, 1.2) * (0.62 + t * 0.52), t * 0.35);
      if (!j) continue;
      const next = i === sides - 1 ? v + 1 - sides : v + 1;
      a.I.push(v, v - sides, next, next, next - sides, v - sides);
    }
  }
  // Tufts lift away from the dark body of the tree and catch the sun.
  if (near)
    for (let i = 0; i < 645; i++) {
      const t = lr(0.04, 0.96),
        angle = i * 2.399,
        x = Math.cos(angle),
        z = Math.sin(angle),
        r = (0.15 + 0.71 * Math.sin(t * Math.PI) ** 0.52) * (1.2 - 0.64 * t),
        y = t * 7.8;
      const tip = (q: number, h: number, w: number, s: number) =>
        a.v([x * q + z * w, y + h, z * q - x * w], [x + w, 0.57, z - w], green, s, t * 0.35);
      const length = lr(0.24, 0.72),
        w = lr(0.06, 0.13),
        tone = lr(0.72, 1.51);
      const p = tip(r * 0.79, 0, 0, 0.34),
        u = tip(r * 1.12, length * 0.36, -w, tone * 0.72),
        v = tip(r * 1.12, length * 0.36, w, tone * 0.83);
      a.I.push(p, u, v, u, v, tip(r * lr(1.12, 1.33), length, 0, tone * 1.5));
    }
  return a.geometry();
}
export function orchard(scene: T.Scene) {
  aside(475, () => {
    const trees = (kind: 'cypress' | 'olive' | 'pine', list: number[][], far = false) => {
      const positions = list.map(([x, z, s]) => [x, z, s, hills(x, z) - (far ? 0.48 : 0.06)]);
      const g = LIGHT && kind === 'cypress' ? spire(!far) : grown(kind, !far, 2);
      if (kind === 'olive' && !far) twist(g);
      if (!LIGHT) {
        // Silvery highlights on olives, deep bottle greens in the cypresses.
        const {color, uv, position} = g.attributes;
        g.computeBoundingBox();
        const top = g.boundingBox!.max.y;
        if (kind === 'cypress') {
          // The width of a whole spray is too much at the tip of the spire.
          for (let i = 0; i < position.count; i++) {
            const t = position.getY(i) / top,
              taper = 1 - 0.97 * sstep(0.74, 1.06, t);
            position.setX(i, position.getX(i) * taper);
            position.setZ(i, position.getZ(i) * taper);
          }
        }
        for (let i = 0; i < color.count; i++)
          if (uv.getX(i) >= 0) {
            const k = kind === 'cypress' ? 1.97 : kind === 'pine' ? 1.29 : 1.16;
            color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k * 1.23);
          }
      }
      const skin = LIGHT ? 'palm' : kind === 'olive' && !far ? 'olive' : 'sprig';
      // Keep the fine silhouette near eye level. Merge the smaller
      // leaves in the upper crown on the Light renderer.
      const crown = LIGHT && kind === 'olive' && !far ? simplify(g, (x, y) => (y > 1.7 ? 0.13 : 0.04)) : g;
      plant(scene, crown, skin, positions, !far);
      if (kind === 'olive' && !far) plant(scene, twist(bole()), skin, positions);
    };
    trees(
      'olive',
      OLIVES.map(([x, z]) => [x, z, lr(1.17, 1.6)])
    );
    trees(
      'cypress',
      CYPRESS.map(([x, z]) => [x, z, lr(1.12, 1.74)])
    );
    const far: number[][] = [];
    // Cypresses in pairs along the winding roads leading up to neighbouring farms.
    for (let i = 0; i < 28; i++) {
      const z = -58 - i * 3.7,
        x = 9 + 17 * Math.sin((z + 45) * 0.045) - i * 0.98;
      for (const s of [-1, 1]) if (lr() > 0.24) far.push([x + s * 3.4, z, lr(0.86, 1.56)]);
    }
    for (let i = 0; i < 36; i++) {
      const a = lr(0, 6.28),
        r = lr(82, 265);
      for (let j = 0; j < 4; j++) far.push([Math.cos(a) * r + j * 4, Math.sin(a) * r + j, lr(0.85, 1.85)]);
    }
    trees('cypress', far, true);
    // Lines of olives following the contour below the distant hilltop houses.
    const slopes: number[][] = [];
    for (const [x, z] of [
      [65, -102],
      [-129, -93],
      [94, 77],
      [-74, 126]
    ]) {
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 9; i++) slopes.push([x + i * 7, z + j * 7 + Math.sin(i * 0.43) * 4, lr(1.18, 1.76)]);
    }
    trees('olive', slopes, true);
    trees(
      'pine',
      Array.from({length: LIGHT ? 22 : 46}, (_, i) => {
        const a = i * 2.4,
          r = lr(72, 178);
        return [r * Math.cos(a), r * Math.sin(a), lr(1.3, 2.55)];
      }),
      true
    );
    const clumps: number[][] = [];
    for (const [l, r, n, s] of WHEAT)
      for (let x = l; x < r; x += 0.8)
        for (let z = n; z < s; z += 0.8) clumps.push([x + lr(0.18, 0.62), z + lr(0.18, 0.62), lr(0.92, 1.08), 0]);
    const crop = plant(scene, corn(), 'wheat', clumps, false);
    crop.receiveShadow = true;
    crop.userData.wheat = true;
    const herbs = meadow(scene);
    if (!LIGHT && herbs.length) plant(scene, bush('thyme'), 'sprig', herbs);
    const k = new Timber(),
      vine: number[][] = [];
    for (const x of VINES)
      for (const z of [-9, 8]) {
        for (let i = -6; i <= 6; i += 3) k.bar([x, 0, z + i], [x + lr(-0.076, 0.076), lr(1.74, 1.91), z + i], 0.064, wood, 7);
        for (const y of [0.85, 1.4]) k.bar([x, y, z - 6.1], [x, y, z + 6.1], 0.024, wood, 5);
        for (let i = -5.8; i <= 6; i += 0.75) {
          const u = x + lr(-0.1, 0.1),
            v = z + i,
            lean = lr(-0.11, 0.11);
          const bark = {...wood, c: 0x553d2d};
          k.bar([u, -0.07, v], [x, 0.57, v + lean], 0.054, {...bark, r2: 0.041}, 5);
          k.bar([x, 0.54, v + lean], [u, 1.17, v + 0.12], 0.042, {...bark, r2: 0.023}, 5);
          for (const dir of [-1, 1])
            k.bar([u, 1.11, v + 0.12], [x + dir * 0.16, 1.49, v + dir * 0.29], 0.022, {...bark, r2: 0.012}, 4);
          vine.push([u, v, lr(0.91, 1.11), 0.72]);
        }
      }
    add(scene, k.done(), 'timber');
    if (!LIGHT) plant(scene, bush('mastic').scale(0.66, 1.44, 0.66), 'sprig', vine);
    plant(scene, vineSpray(), 'palm', vine);
    hamlets(scene);
  });
}
export function buildHome(scene: T.Scene, part?: Part): Built {
  if (part) mark(scene, 'ground');
  const land = part ? {ground: [], rim: new T.DataTexture()} : fields(scene);
  if (part) mark(scene, 'batch');
  else orchard(scene);
  halfway.run();
  aside(32, () => buildings(scene));
  return {...land, cover: [], solid: [], mine: V(), brazier: V()};
}
