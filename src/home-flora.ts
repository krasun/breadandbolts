// The narrow ears need grain and whiskers even at arm's length. Paint one backlit
// spike for all the plants, and keep the stems and curling leaves in geometry.
import * as T from 'three';
import {noise} from './core.ts';
import {VINES, road, soil, wheat} from './farm.ts';
import {LIGHT} from './light.ts';
import {sprigMat} from './foliage.ts';
import {plant} from './pula-coast.ts';
import {leafMat, Leaves, lr} from './world.ts';

function seedHead() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#bfa16c';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(64, 512);
  ctx.lineTo(64, 108);
  ctx.stroke();
  for (let j = 0; j < 26; j++) {
    const y = 131 + j * 14.2,
      s = j % 2 ? 1 : -1;
    const r = (0.44 + 0.56 * Math.sin((Math.PI * (j + 1)) / 27) ** 0.55) * (1 + 0.09 * Math.sin(j * 2.7));
    // A single awn catches a thread of light above each kernel.
    ctx.beginPath();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = j % 3 ? '#fce6b2' : '#ffecca';
    ctx.moveTo(64 + s * 13 * r, y - 12);
    ctx.quadraticCurveTo(64 + s * 34 * r, y - 40, 64 + s * (37 + 14 * Math.cos(4 * j)) * r, y - 89 + 17 * Math.cos(j));
    ctx.stroke();
    const g = ctx.createLinearGradient(64, y + 8, 64 + s * 18 * r, y - 24);
    g.addColorStop(0, '#89662e');
    g.addColorStop(0.5, j % 3 ? '#ecca8a' : '#f4dca2');
    g.addColorStop(0.78, '#fff7de');
    g.addColorStop(1, '#cca76b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(64, y + 12);
    ctx.quadraticCurveTo(64 + 31 * r * s, y - 7, 64 + 21 * r * s, y - 39);
    ctx.quadraticCurveTo(64 - 8 * r * s, y - 16, 64, y + 12);
    ctx.fill();
  }
  return picture(ctx, 255, 225, 176);
}
function picture(ctx: CanvasRenderingContext2D, r: number, g: number, b: number) {
  const {width, height} = ctx.canvas,
    pixels = ctx.getImageData(0, 0, width, height).data;
  // A similar colour behind clear pixels keeps the border soft in the small mips.
  for (let i = 0; i < pixels.length; i += 4)
    if (!pixels[i + 3]) {
      pixels[i] = r;
      pixels[i + 1] = g;
      pixels[i + 2] = b;
    }
  const t = new T.DataTexture(new Uint8Array(pixels.buffer), width, height);
  t.colorSpace = T.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// Long feathery seed stems behind the geometry of the shorter grass.
let plume: T.DataTexture | undefined;
function grassHead() {
  if (plume) return plume;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.lineCap = 'round';
  for (let i = 0; i < 89; i++) {
    const q = noise(i, 71),
      x = 34 + 188 * noise(i, 19),
      dir = x - 128,
      v = 104 + 114 * noise(i, 37) - Math.abs(dir) * 0.55,
      w = x + dir * 0.29 + 19 * Math.cos(i);
    const grey = Math.floor(138 + 102 * q);
    c.strokeStyle = 'rgb(' + grey + ',' + grey + ',' + grey + ')';
    c.lineWidth = 1.4 + 2 * q;
    c.beginPath();
    c.moveTo(x, 256);
    c.quadraticCurveTo(x + dir * 0.08, 256 - v * 0.65, w, 256 - v);
    c.stroke();
    if (i % 5 === 0) {
      c.lineWidth = 1.35;
      for (let k = 0; k < 10; k++) {
        const u = w + dir * 0.009 * k,
          y = 256 - v - k * 1.86;
        c.beginPath();
        c.moveTo(u, y);
        c.lineTo(u + (k % 2 ? 1 : -1) * 4, y - 7);
        c.stroke();
      }
    }
  }
  return (plume = picture(c, 162, 162, 162));
}

export function grainMat(meadow = false) {
  // Convert the prevailing wind into each clump's local frame. Short gusts
  // ride on a slower wave travelling across the whole field.
  const m = leafMat(`
    vec2 across=normalize(instanceMatrix[0].xz);
    float drift=dot(instanceMatrix[3].xz,vec2(.86,.34));
    float gust=sin(drift-time*1.7+.48*sin(ph*.58));
    float flick=sin(3.1*drift-3.5*time+position.z*2.8);
    transformed.xz+=aW*(vec2(across.x,-across.y)*(.058*gust+.018*flick+.035)+across.yx*.014*gust);`);
  if (LIGHT) return m;
  const ears = m as T.MeshStandardMaterial,
    base = ears.onBeforeCompile;
  ears.map = meadow ? grassHead() : seedHead();
  ears.alphaTest = 0.35;
  ears.alphaToCoverage = true;
  ears.onBeforeCompile = (s, r) => {
    base.call(ears, s, r);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec4 grain=texture2D(map,vMapUv,-.7);
      if(vMapUv.x>=0.){
        grain.a*=1.+.55*smoothstep(5.,28.,length(vViewPosition));
        diffuseColor*=grain;
      }`
    );
  };
  ears.customProgramCacheKey = () => 'wheat';
  return ears;
}

const colors = (...values: number[]) => values.map(hex => new T.Color(hex));

export function corn() {
  const l = new Leaves(),
    uv: number[] = [];
  const straw = colors(0xb18235, 0xac8039, 0xc69847, 0xaa883a),
    heads = colors(0xffdd92, 0xfaca6c, 0xfce4b0);
  for (let i = 0; i < (LIGHT ? 13 : 24); i++) {
    const t = i * 2.4,
      dx = Math.cos(t),
      dz = Math.sin(t);
    const x = lr(-0.46, 0.46),
      z = lr(-0.46, 0.46),
      h = lr(1.27, 1.53),
      lean = lr(0.025, 0.155),
      tone = lr(0.84, 1.12);
    const c = straw[i % 4],
      ear = heads[i % 3];
    // A ribbon that curves out and down towards its tip.
    const strip = (
      y: number,
      reach: number,
      width: number,
      bend: number,
      col: T.Color,
      shade: number,
      along = false,
      u = -1,
      v = 0
    ) => {
      const wx = along ? dx : dz,
        wz = along ? dz : -dx;
      const p = l.v(
        [x + dx * reach + wx * width, y * h, z + dz * reach + wz * width],
        [dx * 0.32 + wx * bend, 0.94, dz * 0.32 + wz * bend],
        col,
        tone * shade,
        y * y
      );
      uv.push(u, v);
      return p;
    };
    const quad = (a: number, b: number, d: number, e: number) => l.I.push(a, b, d, d, b, e);
    const w = LIGHT ? 0.012 : 0.0085;
    quad(
      strip(-0.025, 0, -w, -0.65, c, 0.25),
      strip(-0.025, 0, w, 0.65, c, 0.34),
      strip(0.89, lean, -w * 0.64, -0.62, c, 0.88),
      strip(0.89, lean, w * 0.64, 0.62, c, 1.1)
    );
    for (const side of [-1, 1]) {
      const y = side > 0 ? 0.53 : 0.33,
        root = (lean * y) / 0.89,
        height = y + lr(0.16, 0.28),
        d = side * lr(0.14, 0.235);
      const p = strip(y, root, 0, 0, c, 0.46),
        u = strip(height, root + d * 0.64, -0.019, -0.25, c, 0.78),
        v = strip(height, root + d * 0.64, 0.019, 0.37, c, 0.91);
      l.I.push(p, u, v, u, v, strip(height - lr(0.01, 0.13), root + d * 1.4, 0, 0.17, c, 1));
    }
    const droop = lr(0.04, 0.16),
      end = 1.06 - droop * 0.3;
    if (LIGHT) {
      const p = strip(0.86, lean, 0, 0, ear, 0.55),
        u = strip(0.95, lean + droop * 0.42, -0.025, -0.55, ear, 0.94),
        v = strip(0.95, lean + droop * 0.42, 0.025, 0.5, ear, 0.8);
      l.I.push(p, u, v, u, v, strip(end, lean + droop, 0, 0, ear, 1.12));
    } else {
      for (const along of [false, true]) {
        const corner = (side: number, tip: number) =>
          strip(
            0.865 + (end - 0.865) * tip,
            lean + droop * tip,
            side * 0.036,
            side * 0.43,
            ear,
            0.96 + 0.44 * tip,
            along,
            (side + 1) / 2,
            1 - tip
          );
        quad(corner(-1, 0), corner(1, 0), corner(-1, 1), corner(1, 1));
      }
    }
  }
  const g = l.geometry();
  if (!LIGHT) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return g;
}

// Loose bunches of short grass. Spread the roots within each bunch so the
// strips of bare soil have frayed edges, particularly against the worn road.
function grasses(dry: boolean) {
  const a = new Leaves(),
    [base, tip] = dry ? colors(0x736031, 0xe1b963) : colors(0x485022, 0x9eab50);
  for (let i = 0; i < (LIGHT ? 8 : 10); i++) {
    const angle = i * 2.399,
      m = Math.cos(angle),
      n = Math.sin(angle);
    const radius = lr(0.02, 0.29),
      x = m * radius,
      z = n * radius,
      h = lr(0.115, 0.47) * (1 - 0.79 * radius);
    const d = radius * 0.91 + 0.023,
      w = LIGHT ? 0.017 : 0.008,
      hue = lr(0.57, 1.06);
    const at = (u: number, off: number, c: T.Color, s: number) =>
      a.v([x + d * m * u * u + n * off, h * u, z + d * n * u * u - m * off], [m * 0.36, 0.94, n * 0.36], c, s * hue, h * u * u);
    const p = at(-0.05, -w, base, 0.25),
      q = at(-0.05, w, base, 0.33),
      tipIndex = at(1, 0, tip, 1.08);
    if (LIGHT || i % 3) a.I.push(p, q, tipIndex);
    else {
      const u = at(0.6, -w * 0.73, tip, 0.57),
        v = at(0.6, w * 0.73, tip, 0.68);
      a.I.push(p, q, u, u, q, v, u, v, tipIndex);
    }
  }
  if (LIGHT) return a.geometry();
  const uv = Array<number>((a.P.length / 3) * 2).fill(-1);
  // Pair crossed patches with nearby curling blades. Keep the base below
  // the soil on slopes by extending each patch below the clump centre.
  for (let i = 0; i < 2; i++) {
    const corner = (u: number, v: number) => {
      const p = (u - 0.5) * 0.69;
      uv.push(u, 1 - v);
      return a.v(
        [i ? p : 0.09 * v, v * 0.54 - 0.066, i ? 0.085 * v : p],
        [i ? 0.09 : 0.17, 1, i ? 0.17 : -0.06],
        v ? tip : base,
        v ? 1.04 : 0.61,
        v * 0.22
      );
    };
    const p = corner(0, 0),
      q = corner(1, 0),
      u = corner(0, 1),
      v = corner(1, 1);
    a.I.push(p, q, u, u, v, q);
  }
  return a.geometry().setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
}

function flowers(poppy: boolean) {
  const l = new Leaves(),
    [dark, stem, red, bright] = poppy
      ? colors(0x250a1b, 0x717534, 0xc62312, 0xff4722)
      : colors(0xffaf18, 0x696730, 0xfff2c7, 0xfffcda);
  for (let j = 0; j < (LIGHT ? 3 : 4); j++) {
    const x = lr(-0.26, 0.26),
      z = lr(-0.26, 0.26),
      y = lr(0.29, 0.69),
      lean = lr(-0.075, 0.075),
      r = lr(0.037, 0.055) * (poppy ? 1 : 0.58);
    const p = l.v([x + lean - 0.007, -0.045, z], [1, 0.3, 0], stem, 0.38);
    l.v([x + lean + 0.007, -0.045, z], [1, 0.3, 0], stem, 0.38);
    l.v([x - 0.003, y, z], [1, 0.7, 0], stem, 0.81, 0.33);
    l.v([x + 0.003, y, z], [1, 0.7, 0], stem, 0.91, 0.33);
    l.I.push(p, p + 1, p + 2, p + 2, p + 1, p + 3);
    if (!LIGHT)
      for (const side of [-1, 1]) {
        const h = y * (side > 0 ? 0.32 : 0.57),
          u = x + lean * (1 - h / y);
        const b = l.v([u, h, z], [0, 1, 0], stem, 0.48, h * 0.5);
        l.v([u + side * 0.035, h + 0.061, z - 0.028], [0.4, 1, 0], stem, 0.83, h * 0.5);
        l.v([u + side * 0.059, h + 0.045, z + 0.018], [-0.4, 1, 0], stem, 0.57, h * 0.5);
        l.v([u + side * 0.126, h + 0.069, z + 0.015], [0, 1, 0], stem, 1.15, h * 0.5);
        l.I.push(b, b + 1, b + 2, b + 1, b + 2, b + 3);
      }
    const mid = l.v([x, y + 0.013, z], [0, 1, 0], dark, 1, 0.33);
    const count = LIGHT ? 6 : 12;
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count,
        u = Math.cos(a),
        v = Math.sin(a),
        tip = i % 3 !== 0;
      l.v([x + r * 0.3 * u, y + 0.004, z + r * 0.3 * v], [u * 0.5, 1, v * 0.5], dark, 0.62, 0.33);
      const edge = r * (tip ? 1 : 0.72);
      l.v(
        [x + edge * u, y + edge * ((poppy ? 0.84 : 0.13) + 0.44 * u), z + edge * v],
        [u * 0.64, 1, v * 0.64],
        tip ? bright : red,
        lr(0.78, 1.1),
        0.33
      );
      const b = mid + 1 + 2 * i,
        next = mid + 1 + 2 * ((i + 1) % count);
      l.I.push(mid, b, next, b, next, b + 1, b + 1, next, next + 1);
    }
  }
  return l.geometry();
}

export function meadow(scene: T.Scene) {
  const grass: number[][] = [],
    dry: number[][] = [],
    red: number[][] = [],
    white: number[][] = [],
    herbs: number[][] = [];
  const sow = (x: number, z: number, thick = false) => {
    const edge = Math.abs(x - road(z));
    if (
      edge < lr(1.48, 2.25) ||
      wheat(x, z) ||
      (x > 0 && x < 19 && z < -15 && z > -32) ||
      (x > -31 && x < -15 && z < -5 && z > -21)
    )
      return;
    const cover = noise(x * 0.27, z * 0.27);
    const wet = noise(x * 0.11, z * 0.11 + 12) + 0.19 * cover;
    if (!thick && cover < 0.2) return;
    const scale = lr(0.56, 1.65) * (0.38 + cover) * (edge < 2.2 ? 0.72 : 1);
    const pos = [x, z, scale, soil(x, z) - 0.016];
    (wet > 0.53 ? grass : dry).push(pos);
    if (scale > 1.62 && lr() < 0.27) herbs.push([x, z, lr(0.45, 0.9), pos[3]]);
  };
  for (let i = 0; i < (LIGHT ? 9350 : 21000); i++) sow(lr(-56, 56), lr(-52, 52));
  // Closer to the rows the weeds stay long, and a few follow each side of the track.
  for (let j = 0; j < (LIGHT ? 48 : 116); j++) {
    for (const x of VINES) for (const z of [-9, 8]) sow(x + lr(-0.46, 0.46), z + lr(-6.3, 6.3), true);
    for (const side of [-1, 1])
      for (let i = 0; i < 12; i++) {
        const z = lr(-10, 39);
        sow(road(z) + side * lr(1.65, 2.93), z, true);
      }
  }
  // Wildflowers are found where there is already some grass, in irregular groups.
  for (let i = 0; i < (LIGHT ? 165 : 330); i++) {
    const z = lr(-12, 39),
      x = road(z) + (i % 2 ? 1 : -1) * lr(1.93, 5.25),
      blossoms = i % 4 === 0 ? white : red;
    for (let j = 0; j < (LIGHT ? 7 : 13); j++) {
      const u = x + lr(-0.71, 0.71),
        v = z + lr(-0.76, 0.76);
      sow(u, v, true);
      if (j < 3 && !wheat(u, v) && Math.abs(u - road(v)) > 1.95) blossoms.push([u, v, lr(0.45, 1.13), soil(u, v)]);
    }
  }
  // Short, wind-combed growth fills in the hilltop and the sunlit gaps
  // between the olive trees, leaving the upper layer of grass well spaced.
  for (let j = 0; j < (LIGHT ? 1600 : 5300); j++) {
    const x = j % 2 ? lr(-51, -29) : lr(20, 48),
      z = j % 2 ? lr(-1, 21) : lr(-41, -18);
    const density = noise(x * 0.43, z * 0.43);
    if (density < 0.18) continue;
    const pos = [x, z, lr(0.28, 0.71) * (0.62 + density), soil(x, z) - 0.017];
    (density > 0.62 ? grass : dry).push(pos);
  }
  const patchSkin = (g: T.BufferGeometry) => (g.attributes.uv ? 'meadow' : 'tussock');
  for (const [g, places] of [
    [grasses(true), dry],
    [grasses(false), grass],
    [flowers(true), red],
    [flowers(false), white]
  ] as const) {
    const mesh = plant(scene, g, patchSkin(g), places, false);
    mesh.receiveShadow = true;
  }
  return herbs;
}

// A thick twisted base and splayed roots under the fork in each old olive.
// Side ridges turn into the shoulders of the roots near the soil.
export function bole() {
  const a = new Leaves(),
    [ash, bark] = colors(0x847466, 0x655444),
    sides = LIGHT ? 10 : 48;
  for (let j = 0; j <= 11; j++) {
    const t = j / 11,
      y = t * 1.34 - 0.1;
    for (let k = 0; k < sides; k++) {
      const turn = (k * 2 * Math.PI) / sides + t * 0.7;
      const dx = Math.cos(turn),
        dz = Math.sin(turn),
        rib = Math.sin(k * 1.8 + t * 4) * 0.38 + Math.cos(k * 0.98 - t) * 0.62;
      const r =
        (0.282 + 0.49 * Math.pow(1 - t, 9) + 0.075 * t) *
        (1 + 0.27 * rib + 0.08 * Math.cos(3 * turn - 5 * t)) *
        (1 - 0.91 * t ** 5);
      const i = a.v(
        [r * dx, y, r * dz],
        [dx - rib * 0.3 * dz, 0.12 + 0.68 * (1 - t) ** 5, dz + rib * 0.3 * dx],
        k % 3 ? ash : bark,
        (0.73 + 0.34 * rib) * lr(0.73, 1.22)
      );
      if (!j) continue;
      const b = k === sides - 1 ? i + 1 - sides : i + 1;
      a.I.push(i, i - sides, b, b, b - sides, i - sides);
    }
  }
  const g = a.geometry();
  if (!LIGHT) {
    const uv = a.W.flatMap((_, i) => [-0.02 - (i % sides) / sides, Math.floor(i / sides) * 0.21]);
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  }
  return g;
}

// Warp all the rings in a limb together, including the root collar, to
// keep the bark continuous around the old, bent trunks.
export function twist(g: T.BufferGeometry) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      x = p.getX(i),
      z = p.getZ(i);
    const taper = Math.min(1, Math.max(0, y)) * Math.min(1, Math.max(0, 2.37 - y));
    const k = 0.48 * taper * Math.sin(2.85 * y);
    p.setX(i, x * Math.cos(k) - z * Math.sin(k) + 0.115 * taper * Math.sin(y * 4));
    p.setZ(i, x * Math.sin(k) + z * Math.cos(k) + 0.102 * taper * Math.cos(y * 4));
  }
  return g;
}

// Young silver leaves sit above deeply furrowed grey bark. Work in the
// branch's coordinates so the grooves follow a branch when it forks.
export function oliveMat(sway: string) {
  const m = sprigMat(sway),
    base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      if(vMapUv.x<0.) {
        vec2 bark=vec2(vMapUv.x*4.1,vMapUv.y*.37);
        bark.x+=.19*texture2D(tN,bark*.43).r;
        vec4 grain=texture2D(tN,bark);
        vec4 knots=texture2D(tN,bark*vec2(2.3,6.));
        float rib=smoothstep(.22,.68,grain.r*.64+grain.b*.36);
        diffuseColor.rgb*=vec3(.98,1.05,1.1)*(.41+rib)*(.51+1.13*knots.g);
      }`
    );
  };
  m.customProgramCacheKey = () => 'olive';
  return m;
}

// A five-lobed leaf, cupped about the vein. A dark cluster hangs under each
// second spray, where the leaves shade the ripening grapes.
export function vineSpray() {
  const l = new Leaves(),
    leaf = colors(0x69832f, 0x7d902b, 0x466525, 0x5f7822, 0xa7a13c),
    [stem, plum] = colors(0x5a521b, 0x694d66);
  const count = LIGHT ? 24 : 55;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4,
      dx = Math.cos(a),
      dz = Math.sin(a),
      r = lr(0.19, 0.37),
      x = dx * r,
      z = dz * r,
      y = lr(0.245, 0.82) + 0.15 - r * 0.35,
      w = lr(0.056, 0.104) * (LIGHT ? 1.42 : 1),
      tilt = lr(0.26, 0.96),
      tone = 0.28 + 0.84 * y + lr(-0.13, 0.18),
      c = leaf[i % leaf.length],
      sway = 0.08 + y * 0.08;
    const at = (side: number, tip: number, f: number, lit: number) =>
      l.v(
        [x - dz * side + (tip * tilt + f) * dx, y - tip + f, z + dx * side + (tip * tilt + f) * dz],
        [dx - side * 4, tilt + 0.23 - tip * 4, dz + side * 4],
        c,
        tone * lit,
        sway
      );
    const root = l.v([-0.006, 0.49, 0], [0, 1, 0], stem, 0.42, 0.07);
    l.v([0.006, 0.49, 0.009], [0, 1, 0], stem, 0.42, 0.07);
    const p = at(0, 0, 0, 0.68),
      sides = LIGHT ? 5 : 10;
    l.I.push(root, root + 1, p);
    for (let j = 0; j < sides; j++) {
      const angle = (2 * Math.PI * j) / sides,
        radius = (LIGHT || j % 2 === 0 ? w : w * 0.77) * (0.92 + 0.17 * Math.cos(angle)) * lr(0.86, 1.11);
      at(Math.sin(angle) * radius, Math.cos(angle) * radius * 0.91, radius * 0.3, j % 2 ? 0.59 : 1.23);
      l.I.push(p, p + j + 1, p + ((j + 1) % sides) + 1);
    }
    if (!LIGHT) {
      // A light midrib along the folded centre of each leaf.
      const u = at(-0.0024, -0.022, 0.006, 1.66),
        v = at(0.0024, -0.022, 0.006, 1.89);
      l.I.push(u, v, p + 1);
    }
  }
  const bunches = LIGHT ? 1 : 2;
  for (let i = 0; i < bunches; i++) {
    const a = i * 3.35,
      x = 0.341 * Math.cos(a),
      z = 0.341 * Math.sin(a),
      y = 0.21 + i * 0.057;
    const stemStart = l.v([x * 0.56, y + 0.18, z * 0.56], [0, 1, 0], stem, 0.8, 0.09);
    l.v([x * 0.56, y + 0.18, z * 0.56 + 0.017], [0, 1, 0], stem, 0.8, 0.09);
    l.v([x, y - 0.08, z], [0, 1, 0], stem, 0.7, 0.09);
    l.I.push(stemStart, stemStart + 1, stemStart + 2);
    const grapes = LIGHT ? 8 : 21;
    for (let j = 0; j < grapes; j++) {
      const q = j / grapes,
        v = 2.4 * j,
        u = x + 0.057 * Math.cos(v) * (1 - q * q),
        h = y - 0.215 * q,
        b = z + 0.057 * Math.sin(v) * (1 - q * q),
        r = lr(0.026, 0.037) * (LIGHT ? 1.43 : 1);
      const tone = lr(0.55, 1.33);
      const berry = (dx: number, dy: number, dz: number) =>
        l.v([u + dx * r, h + dy * r * 1.15, b + dz * r], [dx, dy, dz], plum, (1 + 0.48 * dy) * tone, 0.09);
      const north = berry(0, 1, 0),
        south = berry(0, -1, 0);
      for (let k = 0; k < 4; k++) {
        const m = k * Math.PI * 0.5;
        const p = berry(Math.cos(m), 0, Math.sin(m)),
          n = k === 3 ? p - 3 : p + 1;
        l.I.push(p, n, north, n, p, south);
      }
    }
  }
  return l.geometry();
}
