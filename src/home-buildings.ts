// The two houses, the gate and the walls follow the same footprints as the duel.
import * as T from 'three';
import {noise, sstep} from './core.ts';
import {BLOCKS, GATE, JARS, TABLE_Z, soil} from './farm.ts';
import type {Block} from './farm.ts';
import {tiledRoof, strings, basket, sack, barrel, vine} from './houses.ts';
import {LIGHT} from './light.ts';
import {add} from './pula.ts';
import {Timber, amphora, wheel, cord, coil, crate, nail, paint} from './wagons.ts';
import {Masonry, lr} from './world.ts';

const wood = {c: 0x725039, m: 0, ro: 0.84, w: 0.16};
const dark = {...wood, c: 0x45301f};
const iron = {m: 0.72, ro: 0.52, c: 0x413b35, w: 0.46};
const bronze = {m: 0.86, ro: 0.48, c: 0xb37a38, w: 0.48};
const lime = {c: 0xf0d9ac, m: 0, ro: 0.95, w: 0.022};
const pigment = {...lime, c: 0xa34c2e};
const cream = new T.Color(0xe2cfab);
const stones = [0x928770, 0x958972, 0xb7a68d, 0x9f8f7c, 0x8c806d].map(c => new T.Color(c));
const pick = <A>(list: A[]) => list[Math.floor(lr(0, list.length))];

// Roughly level courses. Where a large stone would not fit, two small ones were used.
// A dark rubble core closes the gaps between them.
function wall(m: Masonry, b: Block) {
  const {x, z, w, d, base, top} = b,
    along = w > d,
    span = Math.max(w, d);
  const rows = Math.max(1, Math.round((top - base) / (LIGHT ? 0.34 : 0.235))),
    h = (top - base) / rows;
  m.slab(x - w / 2 + 0.06, base - 0.05, z - d / 2 + 0.06, x + w / 2 - 0.06, top - 0.06, z + d / 2 - 0.06, {
    b: 0,
    out: 0,
    tint: stones[0],
    shade: 0.37
  });
  for (let j = 0; j < rows; j++) {
    for (let a = -span / 2; a < span / 2 - 0.01;) {
      let len = lr(0.31, 0.78) * (LIGHT ? 1.5 : 1);
      if (span / 2 - a - len < 0.19) len = span / 2 - a;
      const u = a + len / 2,
        split = !LIGHT && j < rows - 1 && lr() < 0.14 ? 2 : 1;
      for (let t = 0; t < split; t++) {
        const cap = j === rows - 1 ? 0.045 : 0.0,
          swell = lr(-0.035, 0.036) + cap;
        m.box(along ? len - 0.007 : w + swell, h / split - 0.003, along ? d + swell : len - 0.007, {
          p: [x + (along ? u : 0), base + (j + (t + 0.5) / split) * h, z + (along ? 0 : u)],
          tint: pick(stones),
          shade: lr(0.78, 1.12),
          stain: lr(0.15, 0.75),
          b: 0.022,
          out: 0.01,
          rough: 0.019,
          vis:
            (along ? 48 : 3) |
            (j === rows - 1 ? 8 : 0) |
            (a === -span / 2 ? (along ? 1 : 16) : 0) |
            (a + len >= span / 2 - 0.01 ? (along ? 2 : 32) : 0)
        });
      }
      a += len;
    }
  }
}

function roof(m: Masonry, k: Timber, b: Block) {
  const {x, z, w, d, top} = b;
  tiledRoof(k, x, top, z, w, d);
  for (const side of [-1, 1]) {
    const ends = Array.from({length: 8}, (_, q) => {
      const out = q & 4 ? d / 2 : 0;
      return [x + side * (w / 2 - (q & 1 ? 0.24 : 0)), q & 2 ? top + 0.36 * (d / 2 - out) + 0.05 : top - 0.1, z + out];
    });
    m.hexa(ends, {tint: cream, b: 0, out: 0});
    m.hexa(
      ends.map(([u, v, t]) => [u, v, 2 * z - t]),
      {tint: cream, b: 0, out: 0}
    );
    // The gable's short beams show between the plaster and the tiled soffit.
    for (const sign of [-1, 1]) {
      k.bar(
        [x + side * (w / 2 + 0.04), top + (0.36 * d) / 2, z],
        [x + side * (w / 2 + 0.04), top, z + (sign * d) / 2],
        0.1,
        dark,
        4
      );
    }
    k.box(w + 0.38, 0.24, 0.28, {...dark, p: [x, top - 0.1, z + (side * d) / 2]});
  }
}

// The gate is the one detail seen from arm's length on each arrival.
function gate(k: Timber, m: Masonry) {
  for (const s of [-1, 1]) {
    const x = s * 1.45;
    m.slab(x - 0.255, 2.4, GATE - 0.26, x + 0.255, 2.92, GATE + 0.26, {tint: stones[2], b: 0.04, chip: 0.5});
    k.box(0.395, 2.05, 0.429, {...wood, p: [x, 3.79, GATE], c: 0x6b4225, b: 0.027});
    // Old vertical splits start at the end grain and run behind the iron straps.
    if (!LIGHT)
      for (const [u, v, w] of [
        [-0.113, 4.723, 0.43],
        [0.065, 4.723, 0.29],
        [0.142, 3.764, 0.32],
        [-0.09, 3.852, 0.15],
        [0.04, 4.393, 0.37]
      ]) {
        const data = [x + u - 0.006, v, 40.215, x + u + 0.006, v - w, 40.215, x + u + 0.004, v, 40.215];
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(data, 3));
        g.computeVertexNormals();
        k.add(g, {...lime, c: 0x392718});
      }
    for (const y of [3, 4.43]) {
      k.box(0.44, 0.122, 0.47, {...iron, p: [x, y, GATE]});
      for (const dz of [-1, 1]) {
        // Rose-headed rivets in the wrought straps.
        for (const dx of [-0.137, 0.137]) nail(k, [x + dx, y, GATE + dz * 0.236], [0, 0, dz], 0.027);
        nail(k, [x, y, GATE + dz * 0.236], [0, 0, dz], 0.036);
      }
    }
    for (const y of [2.94, 3.743]) {
      k.cyl(0.045, 0.053, 0.245, {...iron, p: [x + 0.24 * s, y, GATE + 0.245]}, 9);
      k.bar([x + s * 0.24, y, 40.27], [x + s * 0.33, y, 40.57], 0.051, iron, 6);
      k.box(0.255, 0.083, 0.076, {...iron, p: [x + s * 0.172, y, GATE + 0.223]});
      nail(k, [x + s * 0.087, y, GATE + 0.261], [0, 0, 1], 0.026);
    }
    // A cap in three courses protects the sawn end from rain.
    k.box(0.47, 0.068, 0.51, {...dark, p: [x, 4.737, GATE]});
    k.box(0.525, 0.08, 0.55, {...wood, p: [x, 4.801, GATE]});
    k.cyl(0.12, 0.352, 0.12, {...wood, p: [x, 4.89, GATE], r: [0, 0.785, 0]}, 4);
    k.cyl(0.035, 0.046, 0.047, {...iron, p: [x, 4.967, GATE]}, 8);
    for (let j = 0; j < 6; j++) {
      const h = 1.21 + lr(-0.04, 0.055) + 0.115 * Math.cos(j * 0.63);
      k.box(0.303, h, 0.095, {
        ...wood,
        p: [s * (1.88 + j * 0.32), 2.72 + h / 2, 40.433],
        c: pick([0x7b4932, 0x815438, 0x794d31]),
        b: 0.012
      });
    }
    for (const y of [2.94, 3.743]) {
      k.box(1.97, 0.132, 0.093, {...dark, p: [s * 2.68, y, 40.51]});
      k.box(0.59, 0.082, 0.036, {...iron, p: [s * 1.98, y, 40.569]});
      for (let j = 0; j < 6; j++) nail(k, [s * (1.88 + j * 0.32), y, j < 2 ? 40.59 : 40.56], [0, 0, 1], 0.021);
    }
    k.bar([s * 1.79, 2.93, 40.576], [s * 3.55, 3.73, 40.576], 0.086, dark, 4);

    // A tethering ring and a loop of hemp left hanging from one post.
    k.box(0.082, 0.108, 0.041, {...iron, p: [x, 3.6, 40.219]});
    k.tor(0.044, 0.014, {...iron, p: [x, 3.6, 40.262], r: [0, 1.57, 0]}, 10);
    k.tor(0.093, 0.017, {...iron, p: [x, 3.5, 40.305], r: [-0.11, 0, 0]}, 16);
    if (s < 0) {
      for (let j = 0; j < (LIGHT ? 1 : 4); j++) {
        const y = 3.041 - 0.026 * j,
          z = 40.334 + 0.025 * j;
        cord(
          k,
          [
            [x - 0.044, 3.45, z],
            [x - 0.096, y + 0.18, z],
            [x - 0.063, y, z],
            [x + 0.065, y, z],
            [x + 0.135, y + 0.157, z],
            [x + 0.032, 3.42, z],
            [x, 3.44, z],
            [x - 0.044, 3.432, z]
          ],
          0.015,
          {},
          36,
          5
        );
      }
      coil(k, [x, 3.33, 40.364], [x, 3.41, 40.364], 0.071, 0.012, 4);
    }
    vine(
      k,
      [
        [s * 3.84, 2.54, 40.35],
        [s * 3.96, 3.23, 40.39],
        [s * 3.71, 3.93, 40.42],
        [s * 3.05, 3.96, 40.45],
        [s * 2.65, 3.76, 40.5]
      ],
      220,
      0.16,
      [0x586625, 0x7a822b, 0x3d5427]
    );
  }
}

function renderLime(k: Timber, b: Block) {
  const {x, z, w, d, base, top} = b;
  const span = LIGHT ? 0.85 : 0.32;
  const mesh = new T.BoxGeometry(w, top - base, d, Math.ceil(w / span), Math.ceil((top - base) / span), Math.ceil(d / span));
  k.add(mesh, {...lime, p: [x, (top + base) / 2, z]});
  // Lime darkens under the eaves and below the sills. A rough lower edge meets exposed fieldstone.
  paint(k, (c, u, y, v) => {
    const broad = noise(u * 0.84 + v * 0.61, y * 0.53),
      fine = noise(u * 4.1 + v * 3.7, y * 3.6);
    c.multiplyScalar(0.82 + 0.27 * broad + 0.12 * fine);
    c.lerp(stones[0], sstep(1.07, 0.72, y + (broad - 0.5) * 0.64));
    c.lerp(stones[3], sstep(0.52, 0.83, noise((u + v) * 3.5, y * 0.34)) * 0.3);
    c.multiplyScalar(0.7 + 0.3 * sstep(6.65, 5.87, y));
  });
}

// Red ochre bands over pale lime, as on a Roman villa.
function villa(k: Timber, m: Masonry) {
  for (const s of [-1, 1]) {
    const z = -26 + s * 5.22;
    for (const [y, h] of [
      [0.894, 0.12],
      [3.16, 0.195],
      [3.37, 0.035],
      [6.21, 0.105]
    ]) {
      if (y > 1 || s < 0) k.add(new T.BoxGeometry(14.405, h, 0.017), {...pigment, p: [9, y, z]});
      else for (const j of [-1, 1]) k.add(new T.BoxGeometry(5.86, h, 0.017), {...pigment, p: [9 + j * 4.28, y, z]});
      if (s < 0 || y < 3.2 || y > 6) k.add(new T.BoxGeometry(0.017, h, 10.38), {...pigment, p: [9 + s * 7.22, y, -26]});
    }
    for (const t of [-1, 1]) {
      k.add(new T.BoxGeometry(0.15, 5.54, 0.027), {...pigment, p: [9 + t * 6.87, 3.54, z]});
      k.add(new T.BoxGeometry(0.027, 5.54, 0.15), {...pigment, p: [9 + s * 7.22, 3.54, -26 + t * 4.83]});
    }
    const footing = {kind: 'stone' as const, base: -0.04, top: 0.74};
    wall(m, {...footing, x: 9 + s * 7.07, z: -26, w: 0.51, d: 10.54});
    wall(m, {...footing, x: 9 + s * 4.26, z: -21, w: 5.94, d: 0.595});
    // Windows closed with faded green shutters where the outer wall is solid.
    for (const [x, y] of [
      [4.7, 1.87],
      [9, 1.87],
      [13.3, 1.87],
      [4.7, 5],
      [9, 5],
      [13.3, 5]
    ]) {
      const p = s < 0 ? [x, y, -31.26] : [1.73, y, -26 + (x - 9) * 0.73];
      const r: [number, number, number] = [0, s < 0 ? 0 : 1.57, 0];
      k.box(1.5, 1.74, 0.135, {...dark, p, r});
      for (let j = -3; j <= 3; j++)
        k.add(new T.BoxGeometry(0.187, 1.61, 0.056), {
          ...lime,
          c: j % 2 ? 0x38573d : 0x49664a,
          p: [p[0] + (s < 0 ? j * 0.199 : -0.084), y, p[2] + (s < 0 ? -0.084 : j * 0.199)],
          r
        });
      k.box(1.76, 0.11, 0.38, {...lime, p: [p[0], y - 0.854, p[2]], r});
    }
  }
  wall(m, {kind: 'stone', base: -0.04, top: 0.74, x: 9, z: -31, w: 14.36, d: 0.597});
  for (const x of [5, 9, 13]) {
    m.slab(x - 1.14, 4.15, -21.34, x + 1.14, 4.26, -20.53, {tint: cream, b: 0.018});
    k.box(2.38, 0.154, 0.54, {...dark, p: [x, 5.8, -21]});
    for (const s of [-1, 1]) {
      const u = x + s * 1.5;
      for (let i = -2; i <= 2; i++)
        k.add(new T.BoxGeometry(0.167, 1.47, 0.074), {
          ...lime,
          p: [u + i * 0.172, 4.99, -20.72],
          c: pick([0x34523b, 0x486a49, 0x3d623d])
        });
      for (const y of [4.49, 5.49]) {
        k.box(0.92, 0.073, 0.048, {...iron, p: [u, y, -20.669]});
        nail(k, [u + s * 0.35, y, -20.64], [0, 0, 1], 0.017);
      }
    }
  }
  for (const x of [4.9, 13.1]) {
    k.box(1.48, 1.38, 0.11, {...lime, p: [x, 1.74, -20.74], c: 0x1b130d});
    for (let i = -3; i <= 3; i++) k.bar([x + i * 0.19, 1, -20.61], [x + i * 0.19, 2.42, -20.61], 0.027, iron, 5);
    for (const y of [1.41, 2.01]) k.box(1.44, 0.043, 0.058, {...iron, p: [x, y, -20.6]});
    for (const s of [-1, 1]) {
      k.box(0.73, 1.4, 0.108, {...lime, p: [x + s * 1.114, 1.75, -20.71], c: 0x395537});
      for (const y of [1.31, 2.17]) k.add(new T.BoxGeometry(0.72, 0.07, 0.05), {...iron, p: [x + s * 1.114, y, -20.64]});
    }
    m.slab(x - 0.92, 1, -21, x + 0.92, 1.14, -20.48, {tint: cream});
    k.box(1.9, 0.146, 0.354, {...dark, p: [x, 2.469, -20.72]});
  }
  // Cut stone in the door surround, with a narrow canopy and a lamp.
  for (const x of [7.75, 10.25])
    for (let j = 0; j < 6; j++)
      m.slab(x - 0.165, j * 0.425, -21.33, x + 0.165, (j + 1) * 0.425, -20.53, {tint: cream, b: 0.019, chip: 0.5, out: 0.009});
  m.slab(7.52, 2.55, -21.29, 10.48, 2.82, -20.45, {tint: cream, b: 0.024});
  m.slab(7.52, 0, -21.44, 10.48, 0.078, -20.29, {tint: cream, b: 0.024});
  k.box(3.52, 0.096, 0.83, {...wood, p: [9, 2.88, -20.425], r: [0.18, 0, 0]});
  for (let i = -7; i <= 7; i++)
    k.bar(
      [9 + i * 0.23, 2.992, -20.814],
      [9 + i * 0.23, 2.867, -20.02],
      0.089,
      {c: pick([0xad5038, 0x9d4830, 0xc36d45]), m: 0, w: 0.135},
      7
    );
  for (const x of [7.398, 10.602]) k.bar([x, 2.38, -20.74], [x, 2.79, -20.19], 0.067, dark, 5);
  // Bronze door bell hanging from the lintel.
  k.bar([10.423, 2.78, -20.167], [10.423, 2.626, -20.167], 0.011, iron);
  k.lathe(
    [
      [0.071, 0],
      [0.084, 0.019],
      [0.057, 0.046],
      [0.042, 0.101],
      [0, 0.133]
    ],
    {...bronze, p: [10.423, 2.504, -20.167]},
    13
  );
  k.ball(0.021, {...iron, p: [10.423, 2.496, -20.167]}, 8);
  for (const x of [6.86, 11.12]) {
    amphora(k, x, 0, -20.29, lr(0.86, 1.12));
    k.lathe(
      [
        [0, 0],
        [0.12, 0],
        [0.148, 0.11],
        [0.139, 0.152],
        [0.124, 0.155],
        [0.088, 0.063],
        [0, 0.06]
      ],
      {p: [x, 0, -20.29], m: 0, w: 0.135, c: 0x744429},
      12
    );
  }
  // Low, flowering herbs in pots under the kitchen windows.
  for (const [x, z, h] of [
    [3.08, -20.325, 0.486],
    [3.58, -20.275, 0.307],
    [12.65, -20.302, 0.411],
    [14.78, -20.327, 0.55]
  ]) {
    k.lathe(
      [
        [0, 0],
        [0.127, 0],
        [0.214, h * 0.85],
        [0.23, h * 0.92],
        [0.23, h],
        [0.21, h],
        [0.199, h * 0.84],
        [0, h * 0.83]
      ],
      {p: [x, 0, z], c: 0x9e512e, m: 0, ro: 0.86, w: 0.135},
      16
    );
    vine(
      k,
      [
        [x, h * 0.79, z],
        [x - 0.09, h + 0.15, z],
        [x + 0.068, h + 0.23, z + 0.055],
        [x, h + 0.337, z]
      ],
      91,
      0.21,
      [0x617d34, 0x455d28, 0x7b8236]
    );
    if (!LIGHT)
      for (let j = 0; j < 14; j++)
        k.ball(
          lr(0.014, 0.027),
          {...lime, c: j % 3 ? 0x8e4968 : 0xb57b86, p: [x + lr(-0.16, 0.16), h + lr(0.271, 0.381), z + lr(-0.14, 0.14)]},
          5
        );
  }
  basket(k, 6.39, 0.015, -20.23, 0.277, 0.38, 0x8d3940);
  vine(
    k,
    [
      [6.34, 0, -20.54],
      [6.36, 1.9, -20.5],
      [6.74, 2.8, -20.56],
      [5.7, 3.06, -20.66],
      [3.2, 2.75, -20.54],
      [2.28, 2.38, -20.61]
    ],
    660,
    0.33,
    [0x51662e, 0x69853c, 0x868939],
    0x553746
  );
  vine(
    k,
    [
      [14.94, 0, -20.39],
      [15.52, 1.25, -20.55],
      [15.54, 3.18, -20.52],
      [15.64, 4.29, -20.51],
      [15.4, 5.81, -20.52],
      [14.1, 5.92, -20.53]
    ],
    480,
    0.32,
    [0x797e2e, 0x737a34, 0x4f572b]
  );
  for (let j = 0; j < 9; j++) m.slab(11.25, 8 + j * 0.21, -27, 12.18, 8.206 + j * 0.21, -26.11, {tint: stones[j % 4], b: 0.017});
  m.slab(11.15, 9.88, -27.13, 12.32, 10.12, -25.96, {tint: stones[1]});
  for (const z of [-29, -26, -23]) k.box(13.6, 0.27, 0.23, {...dark, p: [9, 6.37, z]});
  for (const x of [4.6, 5.4, 6.2, 12.5, 13.4]) amphora(k, x, 3.2, -29.8, lr(0.8, 1.18));
}

function boards(k: Timber, b: Block) {
  const {x, z, w, d, top, base} = b;
  const h = top - base,
    along = w > d,
    n = Math.ceil(Math.max(w, d) / 0.264),
    len = Math.max(w, d) / n;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5 - n / 2) * len,
      t = lr(-0.01, 0.01);
    k.add(new T.BoxGeometry(along ? len - 0.008 : w + t, h, along ? d + t : len - 0.008), {
      ...wood,
      p: [x + (along ? a : 0), base + 0.5 * h, z + (along ? 0 : a)],
      c: pick([0x85573a, 0x75432c, 0x74482c, 0x936341, 0x72452a])
    });
    paint(k, (c, _x, y) => c.multiplyScalar(0.52 + 0.48 * sstep(0, 2, y)));
  }
  for (const dy of [0.108, 0.892]) k.box(w + 0.075, 0.119, d + 0.077, {...dark, p: [x, base + dy * h, z]});
}

// The inside has a narrow painted dado, a half-packed woven basket and drying herbs.
function loft(k: Timber) {
  for (const z of [-21.23, -30.77])
    for (const [y, h] of [
      [3.45, 0.45],
      [3.748, 0.031],
      [6.04, 0.075]
    ])
      k.add(new T.BoxGeometry(13.62, h, 0.027), {...pigment, c: 0x803720, p: [9, y, z]});
  for (const x of [5, 9, 13]) {
    for (const dx of [-1, 1]) {
      k.box(0.127, 1.574, 0.535, {...dark, p: [x + dx * 1.044, 5, -21.038]});
      k.box(0.139, 0.283, 0.139, {...wood, p: [x + dx * 0.806, 4.064, -21.281]});
    }
  }
  for (const [x, y] of [
    [3.66, 4.18],
    [7.29, 4.18],
    [12.06, 4.18],
    [14.45, 4.18]
  ]) {
    k.tor(0.061, 0.011, {...bronze, p: [x, y, -21.375], r: [0.12, 0, 0]}, 9);
    k.bar([x, y + 0.055, -21.2], [x, y + 0.055, -21.4], 0.014, iron);
  }
  // Hanging bundles between the windows with the cord tied to iron dogs.
  for (const u of [7, 11]) {
    cord(
      k,
      [
        [u - 0.491, 5.706, -21.286],
        [u, 5.625, -21.417],
        [u + 0.492, 5.702, -21.286]
      ],
      0.008
    );
    for (const t of [-1, 1]) {
      nail(k, [u + t * 0.491, 5.706, -21.236], [0, 0, -1], 0.018);
      k.bar([u + t * 0.491, 5.706, -21.236], [u + t * 0.491, 5.706, -21.324], 0.015, iron);
    }
    for (let i = -1; i <= 1; i++)
      strings(k, [u + i * 0.262, 5.628 + 0.025 * i * i, -21.412 + i * i * 0.055], u === 7 ? 1 + (i & 1) : 2);
  }
  for (const x of [2.64, 15.38]) {
    barrel(k, x, 3.2, -21.77, 0.343, 0.83);
    sack(k, [x, 3.2, -22.39], [0, 0.5, 0.012], 0.84);
  }
  basket(k, 6.712, 3.2, -21.628, 0.272, 0.306, 0xb27642);
  amphora(k, 7.31, 3.2, -21.483, 0.79, [0, 0.5, 0], 0xa35a37);
  for (let i = 0; i < 21; i++)
    k.add(new T.BoxGeometry(13.64, 0.052, 0.446), {
      ...wood,
      c: pick([0x59422e, 0x5c432c, 0x725133]),
      p: [9, 3.18, -21.5 - i * 0.451]
    });
}

// Loose straw sweeps into the corners. A single batch for the fallen stalks and the bound sheaves.
function straw(k: Timber) {
  const p: number[] = [];
  const stalk = (x: number, y: number, z: number, a: number, l: number, r: number, h: number) => {
    const dx = Math.sin(a),
      dz = Math.cos(a);
    p.push(x - r * dx, y, z - r * dz, x + dz * l, y + h, z - dx * l, x + r * dx, y, z + r * dz);
  };
  for (let i = 0; i < (LIGHT ? 630 : 2700); i++) {
    const x = lr(-29.8, -16.2),
      z = lr(-19.8, -6.2);
    if (lr() < sstep(6.6, 4.9, Math.max(Math.abs(x + 23), Math.abs(z + 13))) * 0.88) continue;
    stalk(x, lr(0.006, 0.02), z, lr(0, 6.283), lr(0.073, 0.378), lr(0.004, 0.015), lr(-0.015, 0.034));
  }
  for (const x of [-26.16, -26.61, -26.99, -19.01, -19.36]) {
    const z = -6.5,
      h = lr(0.86, 1.27);
    k.cyl(0.105, 0.189, h * 0.531, {p: [x, h * 0.256, z], c: 0x9f7636, m: 0, w: 0.09}, 9);
    k.cyl(0.235, 0.113, h * 0.377, {p: [x, h * 0.686, z], c: 0xc3984f, m: 0, w: 0.09}, 10);
    for (let i = 0; i < (LIGHT ? 36 : 122); i++) {
      const a = lr(0, 6.283),
        u = Math.cos(a),
        v = Math.sin(a),
        y = h * 0.482;
      stalk(x + 0.103 * u, y, z + 0.103 * v, -a, lr(0.09, 0.23), 0.02, h * lr(0.31, 0.603));
      stalk(x + 0.222 * u, 0.015, z + 0.222 * v, Math.PI - a, 0.121, 0.02, y);
    }
    coil(k, [x, h * 0.452, z], [x, h * 0.55, z], 0.134, 0.014, 4);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  k.add(g, {c: 0xd1aa63, m: 0, ro: 0.93, w: 0.028});
  paint(k, (c, x, y, z) => c.multiplyScalar(0.45 + 0.75 * noise(x * 1.9, z * 3.63) + y * 0.24));
}

function barn(k: Timber) {
  for (const x of [-30, -16]) {
    for (const z of [-20, -16, -10, -6]) k.box(0.32, 4.6, 0.32, {...dark, p: [x, 2.3, z]});
    wheel(k, x === -30 ? x + 0.33 : x - 0.33, 0.63, -18.8, {R: 0.58});
  }
  // Doors are folded flat against the outside wall.
  for (const sign of [-1, 1]) {
    const face = -13 + sign * 7.24;
    for (const s of [-1, 1]) {
      const x = -23 + s * 4.11;
      k.box(0.282, 4.68, 0.47, {...dark, p: [-23 + 2.095 * s, 2.34, face - 0.24 * sign]});
      for (let i = -7; i <= 7; i++)
        k.add(new T.BoxGeometry(0.25, 3.24, 0.123), {
          ...wood,
          p: [x + i * 0.255, 1.68, face],
          c: pick([0x54361e, 0x723e27, 0x653c25])
        });
      for (const y of [0.32, 3.032]) {
        k.box(3.87, 0.179, 0.101, {...dark, p: [x, y, face + sign * 0.103]});
        k.box(1.1, 0.075, 0.06, {...iron, p: [x - 1.48 * s, y, face + sign * 0.17]});
        for (const u of [-1.78, -1.36, -1.08, 1.79])
          nail(k, [x + u * s, y, face + sign * (u < 0 ? 0.203 : 0.156)], [0, 0, sign], 0.027);
      }
      k.bar([x - 1.8 * s, 0.381, face + sign * 0.139], [x + 1.8 * s, 2.971, face + sign * 0.139], 0.107, dark, 4);
      for (const n of [1, -1]) k.box(0.182, 3.2, 0.12, {...dark, p: [x + 1.8 * n, 1.66, face + sign * 0.128]});
    }
    k.box(6, 0.311, 0.585, {...dark, p: [-23, 3.56, face - 0.21 * sign]});
    for (const x of [-28, -18.16]) {
      for (const u of [-0.31, 0.31]) sack(k, [x + u, 0.002, face - sign * 0.8], [0, lr(-1, 1), lr(-0.14, 0.14)], lr(1.1, 1.3));
      for (let i = -2; i <= 2; i++) strings(k, [x + i * 0.224, 4.24, face - sign * 0.432], 2);
    }
  }
  // The exposed tie beams and corner braces leave both firing slits clear.
  for (const z of [-18.8, -15.8, -10.2, -7.2]) {
    k.box(14, 0.26, 0.255, {...dark, p: [-23, 4.396, z]});
    for (const x of [-29.82, -16.18]) k.bar([x, 2.41, z], [x + (x < -23 ? 1.62 : -1.62), 4.36, z], 0.122, wood, 4);
  }
  for (const x of [-29.52, -16.48]) for (const z of [-17.52, -8.08]) barrel(k, x, 0, z, 0.376, 0.89);
  for (const x of [-25.76, -26.5, -27.28]) strings(k, [x, 4.29, -7.22], 2);
  for (const x of [-16.29, -29.7]) for (const z of [-8, -14.3]) coil(k, [x, 2.62, z], [x, 2.62, z + 0.063], 0.27, 0.019, 3);
}

// A risen loaf. The three diagonal cuts have opened into pale ridges of crumb.
// Darken the toasted underside and dust the curved shoulders with flour.
function bread(k: Timber, x: number, y: number, z: number) {
  const g = new T.SphereGeometry(1, LIGHT ? 60 : 128, LIGHT ? 24 : 52),
    p = g.attributes.position;
  const cut = (u: number, v: number) => {
    const s = u - v * 0.35 + 0.05 * Math.sin(4 * v) + 0.024 * (noise(u * 7, v * 9) - 0.5);
    const a = Math.min(Math.abs(s + 0.54), Math.abs(s), Math.abs(s - 0.54));
    return sstep(0.103, 0.023, a) * sstep(0.935, 0.51, Math.hypot(u * 0.81, v));
  };
  const w = 0.37,
    d = 0.269;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = p.getZ(i),
      h = p.getY(i),
      score = cut(u, v) * sstep(0.23, 0.58, h);
    const grain = noise(u * 11, v * 15) - 0.5;
    const rise = h < 0 ? Math.max(-0.038, 0.14 * h) : 0.235 * h ** 0.81;
    const shape = 1 + 0.042 * (noise(u * 4 + 8, v * 4) - 0.5) + 0.014 * grain;
    p.setXYZ(i, w * u * shape, 0.034 + rise + 0.013 * grain + (0.055 * grain - 0.043) * score, d * v * shape);
  }
  g.computeVertexNormals();
  k.add(g, {...lime, c: 0x99410d, w: 0.048, p: [x, y, z]});
  const flour = new T.Color(0xffe5b4),
    base = new T.Color(0x643018),
    crumb = new T.Color(0xf4b043);
  paint(k, (c, X, Y, Z) => {
    const u = (X - x) / w,
      v = (Z - z) / d,
      h = Y - y;
    const score = cut(u, v) * sstep(0.087, 0.126, h);
    const dust = sstep(0.32, 0.76, noise(X * 22, Z * 29 + Y * 16)) * (0.019 + 0.21 * sstep(0.085, 0.28, h));
    c.lerp(crumb, score * 0.92).lerp(flour, dust * (1 - score));
    c.lerp(base, 0.83 * sstep(0.097, 0.015, h));
    c.multiplyScalar(0.68 + 0.59 * noise(X * 33, Z * 42 + Y * 18));
  });
  for (let i = 0; i < 29; i++) {
    const a = lr(0, 6.283),
      r = lr(0.368, 0.41);
    k.ball(lr(0.002, 0.006), {...lime, c: 0xd4955a, p: [x + Math.cos(a) * r, y + 0.002, z + Math.sin(a) * r * 0.86]}, 4);
  }
}
const ochre = {m: 0, ro: 0.365, w: 0.03, c: 0x9c4526};
const blackSlip = {...ochre, c: 0x38231d, ro: 0.23};
const glaze = {...ochre, c: 0xdeb379};
function band(k: Timber, x: number, y: number, z: number, r: number, t: number, c: number) {
  k.tor(r, t, {...ochre, c, p: [x, y, z], r: [Math.PI / 2, 0, 0]}, LIGHT ? 12 : 36);
}
function wine(k: Timber) {
  // A black-and-red ewer with a flared spout and a single high strap handle.
  const x = 9.87,
    z = -23.425;
  k.lathe(
    [
      [0, 0],
      [0.138, 0],
      [0.145, 0.019],
      [0.121, 0.041],
      [0.155, 0.078],
      [0.194, 0.136],
      [0.216, 0.213],
      [0.21, 0.281],
      [0.182, 0.35],
      [0.124, 0.412],
      [0.086, 0.442],
      [0.072, 0.506],
      [0.079, 0.56],
      [0.105, 0.594],
      [0.115, 0.616],
      [0.109, 0.637],
      [0.093, 0.636],
      [0.086, 0.613],
      [0.059, 0.563],
      [0.05, 0.446],
      [0, 0.413]
    ],
    {...ochre, p: [x, 0.896, z]},
    42
  );
  paint(k, (c, _x, Y) => {
    const h = Y - 0.896;
    if (h < 0.048 || h > 0.401 || (h > 0.121 && h < 0.33)) c.setHex(blackSlip.c);
    else if (h > 0.07 && h < 0.093) c.setHex(glaze.c);
  });
  k.tube(
    [
      [x + 0.172, 1.228, z],
      [x + 0.243, 1.291, z],
      [x + 0.279, 1.45, z],
      [x + 0.237, 1.542, z],
      [x + 0.158, 1.548, z],
      [x + 0.09, 1.479, z]
    ],
    0.027,
    blackSlip,
    24
  );
  for (const [y, r] of [
    [0.944, 0.13],
    [1.025, 0.19],
    [1.231, 0.189],
    [1.308, 0.122],
    [1.51, 0.113]
  ])
    band(k, x, y, z, r, 0.007, glaze.c);
  // A garland of slip-painted leaves on the widest part of the vessel.
  if (!LIGHT)
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      k.ball(
        0.016,
        {...glaze, p: [x + 0.218 * Math.sin(a), 1.135, z + 0.218 * Math.cos(a)], s: [0.875, 2, 0.42], r: [0, a, 0.46]},
        6
      );
    }
  // A shallow footed cup of red wine. The meniscus is just below the lip.
  const u = 9.596,
    v = -22.948;
  k.lathe(
    [
      [0, 0],
      [0.098, 0],
      [0.11, 0.014],
      [0.101, 0.026],
      [0.042, 0.04],
      [0.028, 0.081],
      [0.029, 0.13],
      [0.066, 0.145],
      [0.11, 0.153],
      [0.139, 0.179],
      [0.154, 0.213],
      [0.158, 0.242],
      [0.154, 0.253],
      [0.141, 0.253],
      [0.136, 0.213],
      [0.117, 0.18],
      [0, 0.16]
    ],
    {...ochre, p: [u, 0.896, v]},
    34
  );
  band(k, u, 1.145, v, 0.151, 0.006, glaze.c);
  band(k, u, 1.106, v, 0.154, 0.006, blackSlip.c);
  band(k, u, 1.09, v, 0.148, 0.004, glaze.c);
  band(k, u, 1.003, v, 0.028, 0.006, blackSlip.c);
  k.cyl(0.144, 0.14, 0.02, {p: [u, 1.129, v], c: 0x4a0311, ro: 0.12, m: 0.08, w: 0.047}, 36);
  // The narrow reflection on the far edge of the wine.
  const reflection = new T.RingGeometry(0.128, 0.132, 28, 1, 0.92, 1.35).rotateX(-Math.PI / 2);
  k.add(reflection, {p: [u, 1.142, v], c: 0xe5957b, m: 0.24, ro: 0.1, w: 0});
  k.lathe(
    [
      [0.117, 0],
      [0.136, 0.001],
      [0.144, 0.004]
    ],
    {p: [u, 1.139, v], c: 0x660f1c, ro: 0.08, m: 0.07, w: 0.047},
    32
  );
}
function fruit(k: Timber) {
  const x = 8.282,
    z = -23.355;
  k.lathe(
    [
      [0, 0],
      [0.168, 0],
      [0.186, 0.032],
      [0.274, 0.089],
      [0.298, 0.109],
      [0.304, 0.125],
      [0.287, 0.125],
      [0.263, 0.103],
      [0.168, 0.051],
      [0, 0.031]
    ],
    {...glaze, p: [x, 0.896, z]},
    28
  );
  band(k, x, 1.003, z, 0.291, 0.007, blackSlip.c);
  // Two conical bunches lying in the bowl.
  for (const side of [-1, 1]) {
    const stem = x + side * 0.084;
    for (let j = 0; j < 15; j++) {
      const a = j * 2.4,
        r = 0.029 * Math.sqrt(j);
      k.ball(
        0.045,
        {
          m: 0,
          w: 0.02,
          ro: 0.39,
          c: side < 0 ? 0x829132 : 0x58294b,
          p: [stem + r * Math.cos(a), 0.992 - r * 0.22, z + r * Math.sin(a)]
        },
        7
      );
    }
    for (let j = 0; j < 6; j++) {
      const n = 6 - j,
        radius = 0.013 * n;
      for (let i = 0; i <= n; i++) {
        const a = (i * 6.283) / (n + 1) + j;
        k.ball(
          lr(0.031, 0.043),
          {
            m: 0,
            w: 0.021,
            ro: 0.49,
            c: side > 0 ? pick([0x331f31, 0x542c46, 0x32203b]) : pick([0x7e9538, 0x71742a, 0x939843]),
            p: [stem + Math.cos(a) * radius + j * 0.009 * side, 1.091 + Math.sin(a) * radius - j * 0.006, z - 0.092 + j * 0.055],
            s: [1, 1.11, 1]
          },
          LIGHT ? 4 : 8
        );
      }
    }
    k.tube(
      [
        [stem, 1.072, z],
        [stem, 1.177, z - 0.074],
        [stem - side * 0.074, 1.222, z - 0.085]
      ],
      0.009,
      wood,
      7
    );
    for (let j = 0; j < 4; j++)
      k.ball(
        0.04,
        {
          ...lime,
          c: j % 2 ? 0x4c642c : 0x7c8934,
          p: [stem + side * j * 0.034, 1.184 - j * 0.007, z - 0.05 + j * 0.028],
          s: [1.98, 0.131, 0.73],
          r: [-0.58, side * 0.58, side * 0.063]
        },
        7
      );
  }
  const u = 8.368,
    v = -22.953;
  k.lathe(
    [
      [0, 0],
      [0.086, 0],
      [0.141, 0.031],
      [0.152, 0.074],
      [0.14, 0.073],
      [0.12, 0.056],
      [0.081, 0.034],
      [0, 0.024]
    ],
    {...ochre, p: [u, 0.896, v]},
    22
  );
  band(k, u, 0.967, v, 0.148, 0.005, glaze.c);
  for (let i = 0; i < 15; i++) {
    const a = 2.4 * i,
      r = Math.sqrt(i) * 0.032;
    k.ball(
      0.027,
      {
        m: 0,
        w: 0.02,
        ro: 0.33,
        c: i % 3 ? 0x68632c : 0x402434,
        p: [u + r * Math.cos(a), 1.013 - r * 0.41, v + r * Math.sin(a)],
        s: [1.24, 1, 0.92],
        r: [0.1, a, 0.05]
      },
      7
    );
  }
}

// Soft contact under each of the settings, baked on the table and runner.
function table(k: Timber) {
  k.box(2.6, 0.13, 1.08, {...wood, p: [9, 0.83, -23.24], b: 0.012, c: 0x5d361f});
  // Saw cuts in the oak end board, a rubbed moulding and short splits running
  // back from each edge. The table is seen close enough to see the nail heads.
  const board = new T.PlaneGeometry(2.574, 0.109, 128, 12);
  k.add(board, {...lime, c: 0x956239, p: [9, 0.83, -22.699]});
  paint(k, (c, x, y) => {
    const warp = 0.85 * noise(x * 1.92, y * 12.7);
    const saw = noise(x * 1.88, y * 85 + warp);
    c.multiplyScalar((0.31 + 1.16 * saw) * (0.56 + 0.52 * sstep(0.78, 0.89, y)));
  });
  for (const y of [0.781, 0.792, 0.878]) k.box(2.57, 0.007, 0.009, {...dark, p: [9, y, -22.699]});
  for (const x of [7.73, 10.27]) {
    const dir = Math.sign(9 - x);
    for (const [y, len] of [
      [0.812, 0.141],
      [0.827, 0.206],
      [0.844, 0.083]
    ]) {
      k.bar([x, y, -22.697], [x + dir * len, y + 0.006, -22.697], 0.0041, {...lime, c: 0x452a18, r2: 0.0001}, 4);
    }
  }
  // The apron and the keys which hold the trestles below the slab.
  k.box(2.43, 0.143, 0.074, {...dark, p: [9, 0.716, -22.82]});
  for (const x of [7.85, 10.15]) {
    k.box(0.199, 0.211, 0.223, {...wood, p: [x, 0.71, -22.865]});
    for (const y of [0.806, 0.862]) nail(k, [x, y, -22.698], [0, 0, 1], 0.016);
  }
  for (const x of [7.85, 10.15]) for (const z of [-23.6, -22.88]) k.box(0.12, 0.8, 0.12, {...wood, p: [x, 0.4, z]});
  const shadow = (x: number, z: number, u: number, v: number, r: number) => {
    const d = Math.hypot(x - u, z - v);
    return 1 - 0.59 * sstep(r + 0.065, r - 0.023, d) - 0.25 * sstep(r + 0.211, r, d);
  };
  const oak = new T.PlaneGeometry(2.578, 1.057, 132, 60).rotateX(-Math.PI / 2);
  k.add(oak, {...lime, c: 0x996943, p: [9, 0.896, -23.24]});
  paint(k, (c, x, _y, z) => {
    const j = noise(x * 0.73, z * 8.5);
    const grain = noise(x * 1.21, z * 61 + j * 0.85);
    c.multiplyScalar(
      (0.337 + 0.45 * j + 0.82 * grain) *
        shadow(x, z, 8.282, -23.355, 0.184) *
        shadow(x, z, 8.368, -22.953, 0.106) *
        shadow(x, z, 9.87, -23.425, 0.159) *
        shadow(x, z, 9.596, -22.948, 0.111)
    );
  });
  const linen = new T.BoxGeometry(0.9, 0.036, 1.105, 32, 1, 34);
  k.add(linen, {p: [9, 0.916, -23.24], c: 0xcaa572, m: 0, ro: 1, w: 0.12});
  paint(k, (c, x, _y, z) => c.multiplyScalar(shadow(x, z, 9, -23.174, 0.419)));
  k.cyl(0.421, 0.414, 0.024, {...wood, c: 0x46311d, p: [9, 0.944, -23.174]}, 48);
  const top = new T.RingGeometry(0.012, 0.418, 48, 16).rotateX(-Math.PI / 2);
  k.add(top, {...lime, c: 0xa96531, p: [9, 0.957, -23.174]});
  paint(k, (c, x, _y, z) =>
    c.multiplyScalar((0.55 + 0.92 * noise(x * 1.71, z * 52)) * shadow(x, (z + 23.174) * 1.36, 9, 0, 0.335))
  );
  bread(k, 9, 0.957, -23.174);
  fruit(k);
  wine(k);
}

function kitchen(k: Timber, m: Masonry) {
  m.slab(3, -0.13, -31, 15, 0.04, -21.12, {tint: stones[1]});
  // A bench and a shelf of pots against the back wall.
  k.box(3.1, 0.12, 0.5, {...wood, p: [9, 0.51, -30.35]});
  for (const x of [7.7, 10.3]) k.box(0.14, 0.45, 0.4, {...wood, p: [x, 0.26, -30.35]});
  k.box(3.6, 0.09, 0.5, {...wood, p: [9, 1.73, -30.5]});
  for (const x of [7.6, 10.4]) k.bar([x, 1.32, -30.72], [x, 1.7, -30.32], 0.06, wood, 4);
  for (const [x, r] of [
    [7.8, 0.74],
    [8.26, 0.51],
    [9.74, 0.56],
    [10.12, 0.63]
  ])
    amphora(k, x, 1.77, -30.49, r);
  const start = k.g.length;
  table(k);
  // Embroidered linen drapes over the nearside edge of the table.
  const linen = {c: 0xe7d4a8, m: 0, ro: 0.92, w: 0.121};
  // Shallow vertical folds carry the woven border and fringe over the edge.
  const hem = (x: number, y: number) => -0.016 * Math.sin(32 * x + 1.24 * Math.sin(x * 14)) * sstep(0.93, 0.44, y);
  const drape = (height: number, depth: number, mid: number, col: number) => {
    const g = new T.BoxGeometry(0.9, height, 0.012, 46, 3, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + hem(p.getX(i), mid + p.getY(i)));
    g.computeVertexNormals();
    k.add(g, {...linen, p: [9, mid, depth], c: col});
  };
  drape(0.44, -22.685, 0.715, 0xcaa572);
  for (const y of [0.53, 0.557, 0.6]) drape(0.014, -22.682, y, 0x993924);
  for (let j = -13; j <= 13; j++) {
    const z = -22.684 + hem(j * 0.034, 0.498);
    k.bar([9 + j * 0.034, 0.498, z], [9 + j * 0.034 + lr(-0.004, 0.004), lr(0.455, 0.482), z], 0.004, linen, 3);
  }
  // Leave room for the full 2.2 m door to swing past the table and cloth.
  for (const piece of k.g.slice(start)) piece.translate(0, 0, TABLE_Z + 23.24);
  for (const x of [7.25, 10.74]) barrel(k, x, 0, -24.427, 0.34, 0.82);
  for (const z of [-22.94, -25, -27, -29]) {
    k.box(11, 0.195, 0.173, {...dark, p: [9, 2.856, z]});
    if (z === -25) for (const x of [8.18, 8.38, 8.58, 9.86, 10.04]) strings(k, [x, 2.795, z], pick([0, 1, 2]));
  }
  for (const x of [8.69, 8.912, 9.2]) strings(k, [x, 1.694, -30.33], 2);
  for (const x of [7.32, 10.74]) sack(k, [x, 0.046, -30.12], [0, 1.41, 0.1], 1.32);
}

export function buildings(scene: T.Scene) {
  const k = new Timber(),
    m = new Masonry();
  for (const b of BLOCKS) {
    const {x, z, w, d, base, top} = b,
      h = top - base;
    switch (b.kind) {
      case 'stone':
        wall(m, b);
        break;
      case 'plaster':
        renderLime(k, b);
        break;
      case 'step':
        m.slab(x - w / 2, base, z - d / 2, x + w / 2, top, z + d / 2, {tint: stones[2], b: 0.016, out: 0.002, chip: 0.15});
        break;
      case 'post':
        if (z !== GATE) k.box(w, h, d, {...wood, p: [x, base + h / 2, z]});
        break;
      case 'roof':
      case 'floor':
        k.box(w, h, d, {...dark, p: [x, base + h / 2, z]});
        if (b.kind === 'roof') roof(m, k, b);
        break;
      case 'boards':
        boards(k, b);
        break;
      case 'crate':
        crate(k, w, h, d, [x, base + h / 2, z], 0, Math.floor(lr(0, 3)));
        break;
    }
  }
  gate(k, m);
  villa(k, m);
  const meal = new Timber();
  kitchen(meal, m);
  add(scene, meal.done(), 'timber').userData.supper = true;
  barn(k);
  straw(k);
  loft(k);
  for (const [x, z] of JARS) {
    k.box(1.15, 0.13, 0.14, {...wood, p: [x - 0.32, 2.64, z]});
    k.bar([x - 0.72, 2.24, z], [x - 0.29, 2.62, z], 0.046, dark, 4);
    coil(k, [x - 0.72, 2.56, z], [x - 0.72, 2.72, z], 0.103, 0.018, 5);
  }
  // A rail fence along the edge of the property, dipping with the ground.
  for (const side of [-1, 1])
    for (const along of [false, true]) {
      const count = along ? 34 : 30;
      for (let i = 0; i <= count; i++) {
        const point = (j: number, y: number) => {
          const k = (j / count - 0.5) * (along ? 102 : 92),
            x = along ? k : 51 * side,
            z = along ? 46 * side : k;
          return [x, soil(x, z) + y, z];
        };
        k.add(new T.BoxGeometry(0.17, 1.48, 0.17), {...wood, p: point(i, 0.69)});
        if (i) for (const y of [0.52, 1.12]) k.bar(point(i - 1, y), point(i, y), 0.08, wood, 5);
      }
    }
  add(scene, m.geometry(), 'stone');
  add(scene, k.done(), 'timber');
}
export function frontDoor() {
  const k = new Timber();
  for (let i = 0; i < 9; i++)
    k.box(0.239, 2.56, 0.138, {...wood, p: [((i + 0.5) * 2.2) / 9, 1.28, 0], c: i % 2 ? 0x60311d : 0x6c3820});
  for (const y of [0.36, 2.18]) {
    k.box(2.18, 0.107, 0.04, {...iron, p: [1.1, y, 0.085]});
    for (let i = 0; i < 9; i++) nail(k, [((i + 0.5) * 2.2) / 9, y, 0.106], [0, 0, 1], 0.026);
    for (const u of [0.24, 1.96]) k.cyl(0.107, 0.107, 0.026, {...iron, p: [u, y, 0.091], r: [Math.PI / 2, 0, 0]}, 10);
  }
  k.cyl(0.136, 0.136, 0.045, {...bronze, p: [1.91, 1.37, 0.091], r: [Math.PI / 2, 0, 0]}, 12);
  k.ball(0.066, {...bronze, p: [1.91, 1.37, 0.141]});
  k.tor(0.108, 0.021, {...bronze, p: [1.91, 1.269, 0.159]});
  k.add(new T.BoxGeometry(2.18, 2.54, 0.034), {...lime, c: 0x271913, p: [1.1, 1.28, 0]});
  return k.done();
}
