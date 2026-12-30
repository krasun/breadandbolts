// The road through the fields, from the white gravel at your feet to the villages on the skyline.
import * as T from 'three';
import {PH, SUN, U, fbm, noise, sstep} from './core.ts';
import {BLOCKS, WHEAT, road, soil} from './farm.ts';
import {bush} from './foliage.ts';
import {LIGHT} from './light.ts';
import {add} from './pula.ts';
import {plant} from './pula-coast.ts';
import {Masonry, Leaves, aside, lr} from './world.ts';

export function hills(x: number, z: number) {
  const r = Math.max(Math.abs(x), Math.abs(z));
  if (r <= 54) return soil(x, z);
  const crest = 12 * Math.exp(-(((x + 45) / 66) ** 2 + ((z + 150) / 55) ** 2));
  const folds = 6 + 9 * Math.sin(x * 0.022 + z * 0.019) + 6 * Math.sin(z * 0.046 - x * 0.013) + 13 * noise(x * 0.019, z * 0.016);
  const knolls = 4 * (fbm(x * 0.033, z * 0.026, 3) - 0.5);
  const ridges = 20 + 104 * fbm(x * 0.006 + 26, z * 0.006, 6) + 17 * Math.sin(x * 0.012);
  return (
    soil(x, z) +
    sstep(54, 136, r) * (folds + crest + knolls) +
    sstep(215, 370, r) * 22 * fbm(x * 0.02, z * 0.02) +
    sstep(340, 640, r) * ridges
  );
}

// Project the silhouette of each ridge down the sun's slope. The air samples this same map beyond the farm.
function skyline() {
  const n = 256,
    stride = 1500 / n,
    height = new Float32Array(n * n),
    edge = new Uint16Array(n * n);
  if (!LIGHT) {
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) height[j * n + i] = hills((i + 0.5) * stride - 750, (j + 0.5) * stride - 900);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        let h = -14;
        for (let t = stride; t < 430; t *= 1.13) {
          const u = Math.round(i + (t * SUN.x) / stride),
            v = Math.round(j + (t * SUN.z) / stride);
          if (u < 0 || v < 0 || u >= n || v >= n) break;
          h = Math.max(h, height[v * n + u] - t * SUN.y);
        }
        edge[j * n + i] = T.DataUtils.toHalfFloat(h);
      }
  }
  const rim = new T.DataTexture(edge, n, n, T.RedFormat, T.HalfFloatType);
  rim.minFilter = rim.magFilter = T.LinearFilter;
  rim.needsUpdate = true;
  return rim;
}

// Two scales of shade. The red channel spans the yard, the green reaches the orchards beyond the shadow map.
// Stamp the actual plants after the workers have put the terrain and the trees back together.
function groundShade(scene: T.Scene) {
  const n = 1024,
    data = new Uint8Array(n * n * 2);
  function stamp(far: boolean, x: number, z: number, rx: number, rz: number, soft: number, value: number) {
    const k = far ? n / 576 : n / 128,
      u = n / 2 + x * k,
      v = n / 2 + z * k;
    const w = rx * k,
      h = rz * k,
      d = soft * k;
    const left = Math.max(0, Math.floor(u - w - d)),
      right = Math.min(n, u + w + d),
      low = Math.max(0, Math.floor(v - h - d)),
      high = Math.min(n, v + h + d);
    for (let j = low; j < high; j++)
      for (let i = left; i < right; i++) {
        const dx = Math.max(0, Math.abs(i + 0.5 - u) - w),
          dz = Math.max(0, Math.abs(j + 0.5 - v) - h);
        const a = Math.max(0, 1 - (dx * dx + dz * dz) / (d * d)),
          id = (j * n + i) * 2 + Number(far);
        data[id] = Math.max(data[id], Math.round(255 * value * a * a));
      }
  }
  for (const b of BLOCKS) {
    if (b.base > soil(b.x, b.z) + 0.3 || b.kind === 'step') continue;
    stamp(false, b.x, b.z, b.w / 2, b.d / 2, 0.4, 0.74);
    stamp(false, b.x, b.z, b.w / 2, b.d / 2, 1.24, 0.34);
  }
  for (const [l, r, n, s] of WHEAT) stamp(false, (l + r) / 2, (n + s) / 2, (r - l) / 2, (s - n) / 2, 0.9, 0.7);
  for (const o of scene.children) {
    if (!o.userData.scatter && !o.userData.gravel) continue;
    const mesh = o as T.InstancedMesh,
      a = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count * 16; i += 16) {
      const x = a[i + 12],
        z = a[i + 14],
        s = a[i + 5];
      if (o.userData.gravel) {
        stamp(false, x - SUN.x * s * 0.52, z - SUN.z * s * 0.52, 0, 0, 0.055 + s * 1.95, Math.min(0.96, 18 * s));
      } else if (!o.userData.hedge && Math.max(Math.abs(x), Math.abs(z)) < 55) {
        stamp(false, x, z, 0, 0, Math.min(0.77, s * 0.42), 0.36);
      } else {
        const size = o.userData.hedge ? 1.08 : 1.83;
        stamp(true, x, z, 0, 0, s * size * 1.4, 0.88);
        for (let j = 1; j <= 5; j++)
          stamp(true, x - SUN.x * j * s * size, z - SUN.z * j * s * size, 0, 0, s * size * 1.25, 0.62 - j * 0.056);
      }
    }
  }
  const t = new T.DataTexture(data, n, n, T.RGFormat);
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export function fieldsMaterial() {
  const m = new T.MeshStandardMaterial({roughness: 0.95, envMapIntensity: 0.81});
  const shade: {value: T.DataTexture | null} = {value: null};
  m.onBeforeRender = (_, scene) => {
    shade.value ??= groundShade(scene);
  };
  m.addEventListener('dispose', () => shade.value?.dispose());
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {tN: U.tN, tR: U.tR, pS: PH.pS, pR: PH.pR, nS: PH.nS, nR: PH.nR, shade});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 site;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nsite=position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      uniform sampler2D tN,tR,pS,pR,nS,nR,shade; varying vec3 site;`
      )
      .replace(
        '#include <color_fragment>',
        `
      vec2 p=site.xz;
      float extent=max(abs(p.x),abs(p.y)),distant=smoothstep(52.,81.,extent);
      vec4 a=texture2D(tN,p*.016),b=texture2D(tN,p*.103),c=texture2D(tN,p*.5);
      vec2 q=mat2(.8,-.6,.6,.8)*p;
      // The path opens out into a gravel yard in front of each door. Cart wheels wear down the tracks.
      float road=9.*smoothstep(-10.,20.,-p.y)+.9*sin(p.y*.16);
      float dx=p.x-road,verge=abs(dx)+1.3*(b.r-.5)+1.35*(a.r-.5)+.68*(c.r-.5)+.37*(c.a-.5);
      float track=1.-smoothstep(1.55,2.35,verge);
      float yard=1.-smoothstep(.74,1.,length((p-vec2(9.,-21.))/vec2(14.,10.))+.26*(b.r-.5));
      float barn=1.-smoothstep(.78,1.,length((p-vec2(-23.,-12.))/vec2(13.,14.))+.19*(b.r-.5));
      float lane=track*(1.-max(yard,barn));
      float rut=abs(dx+.11*(a.r-.5)+.10*(b.r-.5)+.044*(c.r-.5))-.84;
      float cut=exp(-rut*rut*46.)*lane;
      float lip=exp(-pow(abs(abs(rut)-.2)*10.,2.))*lane;
      float gravel=clamp(.3+1.2*(b.r-.38)+.53*(c.r-.5)+.3*lip-.62*cut,0.,1.);
      vec3 grass=mix(vec3(.025,.052,.014),vec3(.29,.25,.066),smoothstep(.28,.72,.46*a.r+.35*b.r+.19*c.r));
      vec3 earth=mix(vec3(.27,.205,.166),vec3(.61,.565,.495),smoothstep(.28,.68,.4*a.r+.47*b.r+.13*c.r));
      earth*=1.-.34*cut+.145*lip-.12*lane*(1.-smoothstep(.25,.52,abs(dx)));
      vec3 base=mix(grass,earth,max(track,max(yard,barn)));
      // Separate the fractured lime, coarse shale and fine grit, each with its own relief.
      vec3 sand=texture2D(pS,p*.42).rgb;
      vec3 chip=texture2D(pR,q*.38).rgb;
      vec4 grit=texture2D(tR,q*.33);
      float dust=texture2D(pS,q.yx*1.5).r;
      vec3 relief=mix(.31+sand*4.6,.26+chip*4.65,gravel);
      base*=relief*(.49+.68*c.r+.62*dust+.24*(b.a-.5));
      base=mix(base,vec3(.47,.39,.26)*(.5+grit.b),grit.b*(.32+.66*gravel));
      float shadow=texture2D(shade,p/128.+.5,-.45).r;
      base*=mix(vec3(1.),vec3(.52,.388,.32),shadow);
      // Farm boundaries meander around the contours. A strip of green separates neighbouring plots.
      vec2 row=q+vec2(7.*sin(q.y*.034),4.*sin(q.x*.048))+.53*site.y+3.*(a.r-.5);
      vec2 grid=row/vec2(39.,63.);
      vec2 cell=floor(grid);
      float seed=fract(sin(dot(cell,vec2(15.41,7.87)))*4721.7);
      vec3 plot=mix(vec3(.034,.075,.028),vec3(.35,.28,.061),smoothstep(.04,.77,seed));
      plot=mix(plot,vec3(.285,.151,.083),smoothstep(.73,.98,seed));
      vec2 edge=abs(fract(grid)-.5);
      float border=1.-smoothstep(.452,.50,max(edge.x,edge.y));
      float furrow=mix(row.x,row.y,step(.53,seed))*2.42;
      float striation=(.48+.39*sin(furrow)+.13*sin(furrow*3.))*(1.-smoothstep(1.,4.,fwidth(furrow)));
      plot*=.30+.24*striation+.95*a.r+.55*(b.r-.5)+.56*(c.a-.5);
      plot=mix(vec3(.045,.068,.015)*(.13+1.6*b.r),plot,border);
      // Scattered grazing and a second spur running south from the gate.
      vec3 heath=mix(vec3(.036,.052,.014),vec3(.30,.235,.064),smoothstep(.35,.6,a.r*.54+b.r*.46));
      plot=mix(plot,heath,.67*smoothstep(.43,.63,.56*texture2D(tN,p*.0046).r+.44*a.r));
      float south=abs(p.x-4.*sin((p.y-37.)*.05)+max(0.,p.y-58.)*.34);
      vec4 grain=textureLod(tN,p*.038,3.25);
      float stubble=clamp(.12+.75*grain.r+.88*grain.a,.43,1.42);
      float grooves=1.-smoothstep(.08,.30,abs(south-.88));
      float roadshade=stubble*(.82-.14*grooves+.45*(b.r-.5));
      plot=mix(plot,vec3(.42,.325,.196)*roadshade,(1.-smoothstep(1.5,2.7,south+1.3*(grain.r-.5)))*smoothstep(50.,65.,p.y)*(1.-smoothstep(101.,136.,p.y)));
      float dirtRoad=abs(p.x-(9.+17.*sin((p.y+45.)*.045)+(p.y+58.)*.265));
      plot=mix(plot,vec3(.49,.38,.235),(1.-smoothstep(1.,2.6,dirtRoad+1.3*(b.r-.5)))*smoothstep(55.,65.,-p.y)*(1.-smoothstep(145.,160.,-p.y)));
      vec3 woods=mix(vec3(.035,.050,.026),vec3(.13,.16,.085),smoothstep(.29,.72,.71*a.r+.29*b.r));
      plot=mix(plot,woods,smoothstep(190.,345.,extent+67.*a.r));
      plot*=mix(.56+.54*stubble,1.,smoothstep(90.,205.,extent));
      float canopy=texture2D(shade,p/576.+.5,-.65).g;
      float grove=smoothstep(49.,55.,extent)*(1.-smoothstep(262.,280.,extent));
      diffuseColor.rgb=mix(base,plot,distant)*(1.-canopy*grove);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
      vec2 gn=(texture2D(nS,p*.42).xy-.5)*vec2(1.,-1.);
      vec2 cn=(texture2D(nR,q*.38).xy-.5)*vec2(1.,-1.);
      vec2 dn=mix(gn*1.85,mat2(.8,.6,-.6,.8)*cn*1.12,gravel);
      dn+=.75*(texture2D(nS,q.yx*1.5).yx-.5);
      dn.x-=sign(dx)*rut*cut*2.8;
      normal=normalize(normal+mat3(viewMatrix)*vec3(dn.x,0.,dn.y)*(1.-distant));`
      );
  };
  return m;
}
export function fields(scene: T.Scene) {
  // One metre squares under your feet, widening progressively past the boundary wall.
  const axis = (i: number) => (Math.abs(i) <= 54 ? i : Math.sign(i) * (54 + (Math.abs(i) - 54) ** 1.54));
  const n = 136,
    g = new T.PlaneGeometry(n * 2, n * 2, n * 2, n * 2).rotateX(-Math.PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = axis(p.getX(i)),
      z = axis(p.getZ(i));
    p.setXYZ(i, x, hills(x, z), z);
  }
  g.computeVertexNormals();
  g.setAttribute('aOcc', new T.BufferAttribute(new Float32Array(p.count), 1));
  g.setAttribute('aCl', new T.BufferAttribute(new Float32Array(p.count * 3), 3));
  const mesh = add(scene, g, 'rock') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  mesh.castShadow = false;
  const rim = skyline();
  return {ground: [mesh], rim};
}

// The higher dwellings look over the roofs of the lower terrace. Each cluster has
// its own angle to the valley, with an open loggia on the tallest watchtower.
function settlement(m: Masonry, x: number, z: number, rows: number, height: number) {
  const plaster = [0xe6c597, 0xf0cfa1, 0xc88d59, 0xe7d6b6, 0xb18962].map(c => new T.Color(c));
  const roof = new T.Color(0x9c4327),
    shade = new T.Color(0x39251c),
    rock = new T.Color(0xa8926f);
  const yaw = Math.atan2(-x, -z) + lr(-0.42, 0.42);
  m.m.makeRotationY(yaw).setPosition(x, 0, z);
  for (let r = 0; r < rows; r++)
    for (let j = -2; j <= 2; j++) {
      const tower = height > 10 && r === 0 && j === 0;
      if (!tower && lr() < 0.15) continue;
      const u = tower ? 0 : j * 7.9 + lr(-1, 1) - (r % 2) * 3.2,
        v = r * 5.9 + lr(-1, 1);
      const ground = hills(x + u * Math.cos(yaw) + v * Math.sin(yaw), z + v * Math.cos(yaw) - u * Math.sin(yaw));
      const h = tower ? height : lr(4.8, 8.5),
        w = tower ? 5 : lr(6.1, 9),
        d = tower ? 5 : lr(5, 7);
      const top = ground + h,
        front = v + d * 0.5,
        c = tower ? plaster[4] : plaster[Math.floor(lr(0, plaster.length))];
      m.box(w, h + 5, d, {p: [u, top - (h + 5) / 2, v], tint: c, shade: lr(0.68, 0.99)});
      m.box(w + 0.5, 5, d + 0.4, {p: [u, ground - 1, v], tint: rock, shade: 0.67});
      m.box(w + 0.2, 0.36, d + 0.15, {p: [u, top - 0.18, v], tint: shade, shade: 0.77});
      for (const s of [-1, 1]) {
        m.box(w + 0.86, 0.4, d * 0.59, {
          p: [u, top + d * 0.089, v + s * d * 0.26],
          r: [s * 0.34, 0, 0],
          tint: roof,
          shade: lr(0.74, 1.15)
        });
        for (let i = 0; i < 2; i++) {
          if (tower) continue;
          m.box(0.78, 1.44, 0.17, {p: [u + w * s * 0.24, top - 1.77 - i * 3, front], tint: shade, rough: 0.012});
          m.box(0.16, 1.4, 0.75, {p: [u + w * s * 0.5, top - 1.77 - i * 3, v], tint: shade, rough: 0.01});
        }
      }
      m.box(w + 0.88, 0.27, 0.38, {p: [u, top + d * 0.19, v], tint: roof, shade: 1.23});
      if (tower) {
        m.box(w + 0.45, 0.53, d + 0.45, {p: [u, top - 3.36, v], tint: rock});
        for (let j = -1; j <= 1; j++)
          for (const side of [-1, 1]) {
            m.box(1.06, 2.17, 0.34, {p: [u + j * 1.48, top - 1.75, v + side * d * 0.5], tint: shade, shade: 0.38});
            m.box(0.32, 2.17, 1.06, {p: [u + side * w * 0.5, top - 1.75, v + j * 1.48], tint: shade, shade: 0.38});
          }
        for (let i = 0; i < 2; i++) m.box(0.46, 1.04, 0.2, {p: [u, top - 6.5 - i * 3, front], tint: shade});
      } else if (lr() < 0.52) m.box(0.84, 1.65, 0.85, {p: [u + w * 0.26, top + 1, v - 0.4], tint: rock});
    }
}

// A single batch of irregular crowns follows the old field divisions. Scrub sits in
// the hollows where the distant hill mesh is too coarse to support separate trunks.
function hedges(scene: T.Scene) {
  const canopy = new Leaves(),
    dark = new T.Color(0x304029),
    sun = new T.Color(0x84934b);
  if (LIGHT)
    for (let b = 0; b < 2; b++) {
      const x = b ? Math.cos(b * 2.1) * 0.53 : 0,
        z = b ? Math.sin(b * 2.1) * 0.53 : 0;
      const top = canopy.v([x, lr(0.82, 1.3), z], [0, 1, 0], sun, lr(0.5, 0.82), 0);
      for (let j = 0; j < 6; j++) {
        const a = j * 1.0472,
          dx = Math.cos(a) * lr(0.56, 0.82),
          dz = Math.sin(a) * lr(0.56, 0.82);
        const l = canopy.v([x + dx, lr(0.31, 0.81), z + dz], [dx, 0.5, dz], dark, lr(0.81, 1.82), 0);
        const base = canopy.v([x + dx * 0.72, -0.61, z + dz * 0.71], [dx, 0.1, dz], dark, 0.32, 0);
        const q = j === 5 ? top + 1 : l + 2;
        canopy.I.push(top, q, l, l, q, base, q, q + 1, base);
      }
    }
  const places: number[][] = [];
  // Hedgerows beside spurs and along the edges of the ploughed lands.
  for (let run = 0; run < 54; run++) {
    const a = run * 2.3999,
      dist = lr(82, 257),
      slope = lr(-0.45, 0.45),
      phase = lr(0, 6.28);
    for (let j = -12; j <= 12; j++) {
      if (lr() < 0.17) continue;
      const t = j * 2.14 + lr(-0.6, 0.6),
        r = dist + Math.sin(j * 0.24 + phase) * 4 + t * slope + lr(-0.9, 0.9);
      const x = r * Math.cos(a) - t * Math.sin(a),
        z = r * Math.sin(a) + t * Math.cos(a),
        size = lr(0.51, 1.8) + (j % 7 === 0 ? 0.8 : 0);
      if (Math.max(Math.abs(x), Math.abs(z)) > 55) places.push([x, z, size, hills(x, z) - 0.23]);
    }
  }
  for (let i = 0; i < 46; i++) {
    const a = lr(0, 6.28),
      x = Math.cos(a) * lr(135, 325),
      z = Math.sin(a) * lr(135, 325);
    for (let j = 0; j < 18; j++) {
      const u = x + lr(-16, 16),
        v = z + lr(-11, 11);
      places.push([u, v, lr(1.8, 4.4), hills(u, v) - 0.57]);
    }
  }
  // A ragged lower belt of low bushes catches the light between the fence and the first slope.
  for (let i = 0; i < (LIGHT ? 180 : 360); i++) {
    const angle = lr(0, 6.28),
      r = lr(55, 86) / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    const x = r * Math.cos(angle),
      z = r * Math.sin(angle);
    if (Math.abs(x) < 6 && z > 0) continue;
    for (let k = 0, count = lr(0.4, 2.5); k < count; k++) {
      const u = x + lr(-1.2, 1.2),
        v = z + lr(-1.2, 1.2),
        size = lr(0.25, 0.85);
      places.push([u, v, size, hills(u, v) - 0.24 * size]);
    }
  }
  const leaf = LIGHT ? canopy.geometry() : bush('mastic', 5).scale(1.93, 2.24, 1.95);
  const verges = places.filter(([x, z, size]) => {
    if (z > 52 && z < 138) return Math.abs(x - 4 * Math.sin((z - 37) * 0.05) + Math.max(0, z - 58) * 0.34) > 2 + size;
    if (z < -52 && z > -160) return Math.abs(x - 9 - 17 * Math.sin((z + 45) * 0.045) - (z + 58) * 0.265) > 1.75 + size;
    return true;
  });
  const mesh = plant(scene, leaf, LIGHT ? 'palm' : 'sprig', verges, false);
  mesh.userData.hedge = true;
}

// Half-buried chalk fragments collect near the verge, clear of the cart tracks.
function gravel(scene: T.Scene) {
  const shape = new Leaves(),
    chalk = new T.Color(0xd8c39d),
    umber = new T.Color(0x624832);
  const top = shape.v([0.12, 0.43, 0.1], [0.1, 1, 0.1], chalk, 1, 0);
  for (let j = 0; j < 6; j++) {
    const x = Math.cos(j * 1.0472) * lr(0.82, 1.13),
      z = Math.sin(j * 1.0472) * lr(0.55, 0.87);
    const l = shape.v([x * 0.78, lr(0.15, 0.35), z * 0.74], [x, 0.67, z], chalk, lr(0.48, 0.88), 0);
    const base = shape.v([x, -0.19, z], [x, 0.08, z], umber, 0.26, 0);
    const q = j === 5 ? top + 1 : l + 2;
    shape.I.push(top, q, l, l, q, base, q, q + 1, base);
  }
  const places: number[][] = [];
  for (let run = 0; run < (LIGHT ? 500 : 1020); run++) {
    const z = lr(-20, 49),
      x = road(z) + lr(-2.5, 2.5);
    const count = lr(2, 6);
    for (let j = 0; j < count; j++) {
      const u = x + lr(-0.45, 0.45),
        v = z + lr(-0.34, 0.34),
        wide = Math.abs(u - road(v));
      const size = (0.011 + 0.042 * lr() ** 3) * (wide > 1.55 ? 1.64 : 1);
      if (Math.abs(wide - 0.84) < 0.18 && lr() < 0.72) continue;
      const f = Math.floor(v),
        y = soil(u, f) + (soil(u, f + 1) - soil(u, f)) * (v - f);
      places.push([u, v, size, y]);
    }
  }
  const stones = plant(scene, shape.geometry(), 'palm', places, true);
  stones.userData.scatter = false;
  stones.userData.gravel = true;
}

export function hamlets(scene: T.Scene) {
  aside(418, () => {
    const m = new Masonry();
    m.plain = true;
    for (const [x, z, rows, height] of [
      [-49, -130, 3, 15],
      [132, -87, 2, 13],
      [143, 55, 2, 17],
      [-175, 72, 2, 11],
      [67, 141, 1, 9],
      [16, -171, 2, 13]
    ])
      settlement(m, x, z, rows, height);
    add(scene, m.geometry(), 'ruin').castShadow = false;
    hedges(scene);
    gravel(scene);
  });
}
