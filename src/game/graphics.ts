// Drawing a frame, and keeping frames fast enough.
import * as T from 'three';
import {SUN, V, clamp, lerp, sstep} from '../core.ts';
import {TABLE_Z} from '../farm.ts';
import {LIGHT, SHARP, SOFTWARE, choice, hands, tooSlow} from '../light.ts';
import {STATION, height} from '../world.ts';
import {ARENA, HOME, SHIP} from '../place.ts';
import {gun} from './gun.ts';
import {shadeHands} from '../weapons.ts';
import {say} from './notices.ts';
import {F, R, UP, W, ca, cam, gc, gs, gsun, post, safe, scene, sun} from './stage.ts';
import {INTRO} from './rules.ts';
import {assault} from './caravan.ts';
import {$, S, mobile, reduced} from './state.ts';

// Archer view keeps one box from the ledge to the aqueduct, so aiming never moves shadows.
export function shadows() {
  let r = HOME ? 74 : ARENA ? 66 : 112,
    x = 0,
    z = ARENA || HOME ? 0 : -98,
    y = 4;
  if (S.view == 'cmd') {
    r = clamp(S.cz * 1.05, 40, 95);
    x = S.cx;
    z = S.cy - 6;
  } else if (S.winT) {
    r = 24;
    x = STATION.x;
    z = STATION.z + 10;
  } else if (S.intro) {
    // The ship starts outside this box, so it follows the camera from her.
    const k = sstep(0, 1, 1 - S.intro / INTRO.fly);
    if (SHIP) {
      r = lerp(24, r, k);
      x = lerp(STATION.x, x, k);
      z = lerp(STATION.z, z, k);
    }
  } else if (S.ac) {
    const pos = S.ac.to || S.ac.p;
    r = 16;
    x = pos.x;
    z = pos.z;
    y = SHIP ? Math.max(0, height(x, z)) : height(x, z);
  }
  const c = sun.shadow.camera,
    tx = ((2 * r) / sun.shadow.mapSize.x) * 8;
  if (c.right !== r) {
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = 10;
    c.far = 700;
    c.updateProjectionMatrix();
  }
  sun.target.position.set(Math.round(x / tx) * tx, y, Math.round(z / tx) * tx);
  sun.position.copy(sun.target.position).addScaledVector(SUN, 330);
  sun.shadow.radius = (690 * 0.0085) / (2 * r);
  sun.shadow.bias = -0.022 / 690;
  sun.shadow.normalBias = clamp(r * 0.00025, 0.008, 0.025);
}
export let pr = SOFTWARE && LIGHT ? 0.7 : 1;
export let ema = LIGHT ? 30 : 16;
let qt = 0;
export let needsResize = true;
let headroom = 0;
// cap: the best resolution that held. slow: checks in a row that nothing left to drop could help.
let cap = 1;
let slow = 0;
// The last thing given back to the picture, and how many checks ago. If frames run late within
// TRIAL checks, about nine seconds, that was the reason. Later than that, something else was.
const TRIAL = 6;
let tried: '' | 'sharp' | 'extras' = '';
let since = 0;
// Easy checks in a row before a resolution that did not hold gets another chance. It doubles each time.
let wait = 20;
// Another program may have slowed a fast machine for a moment. After nine easy seconds at full
// resolution what was dropped comes back, until that has failed twice in a visit.
let returns = 2;
// Phones in Low Power Mode give a page 30 frames a second however little it draws.
// Before the picture loses anything at about that rate, a few frames go undrawn: if they come no
// sooner, the browser is holding the rate and a plainer picture would gain nothing.
let probe: number[] | null = null;
let probed = -1e9;
let capped = false;
export const probing = () => !!probe;
function judge(raw: number) {
  probe!.push(raw);
  // The first two still wait for frames drawn earlier.
  if (probe!.length < 5) return;
  capped = Math.min(...probe!.slice(2)) > 28;
  probe = null;
}
export function requestResize() {
  needsResize = true;
}
export function resize() {
  const width = Math.max(1, innerWidth),
    height = Math.max(1, innerHeight);
  // Adaptive phones start sharp and give it back if frames run late: at the least resolution they draw
  // about 800,000 pixels, as Light graphics do. Full graphics on a phone draw as many as a computer.
  const [most, budget] = SHARP ? [3, 2560000] : mobile && !LIGHT ? [2, 1400000] : mobile ? [1.5, 800000] : [1.5, 2560000];
  const density = Math.min(devicePixelRatio || 1, most, Math.sqrt(budget / (width * height)));
  const w = Math.max(2, Math.round(width * density)),
    h = Math.max(2, Math.round(height * density));
  if (LIGHT) {
    // No offscreen pass here: the canvas itself scales, from about 1280 by 720 down.
    const k = pr * Math.min(1, Math.sqrt((SOFTWARE ? 600000 : 1400000) / (w * h))),
      x = Math.max(2, Math.round(w * k)),
      y = Math.max(2, Math.round(h * k));
    if (R.domElement.width !== x || R.domElement.height !== y) R.setSize(x, y, false);
  } else {
    if (R.domElement.width !== w || R.domElement.height !== h) R.setSize(w, h, false);
    post.size(Math.max(2, Math.round(w * pr)), Math.max(2, Math.round(h * pr)));
  }
  cam.aspect = gc.aspect = width / height;
  const root = getComputedStyle(document.documentElement);
  for (const k in safe) safe[k as keyof typeof safe] = parseFloat(root.getPropertyValue('--s' + k)) || 0;
  gc.updateProjectionMatrix();
  // A phone shows the arbalest smaller, shrunk towards the bottom edge so the arms still end there.
  if (mobile) {
    const k = width < height ? 0.55 : 0.72;
    gc.projectionMatrix.premultiply(new T.Matrix4().set(k, 0, 0, 0, 0, k, 0, k - 1, 0, 0, 1, 0, 0, 0, 0, 1));
    gc.projectionMatrixInverse.copy(gc.projectionMatrix).invert();
  }
  hadVP = 0;
  needsResize = false;
}
export function adapt(raw: number) {
  // A long gap is a hidden tab, not a slow frame.
  if (raw <= 0 || raw > 1500 || S.mode !== 'play') {
    probe = null;
    return;
  }
  if (probe) return judge(raw);
  // Weigh by time, so a machine at five frames a second reacts as soon as one at sixty.
  ema += (Math.min(raw, 300) - ema) * Math.min(0.5, raw / 320);
  qt += raw;
  if (qt < 1500) return;
  qt = 0;
  // Full graphics on a phone were chosen over speed, so nothing is taken away.
  if (SHARP) return;
  // Drawn by the processor, half the display rate is the goal.
  if (ema < 26) capped = false;
  const late = SOFTWARE ? 36 : capped ? 40 : 21.5,
    easy = SOFTWARE ? 25 : 17.5,
    // Full graphics never get so coarse that edges turn into steps.
    least = SOFTWARE && LIGHT ? 0.6 : SOFTWARE || LIGHT ? 0.55 : 0.75;
  headroom = ema < easy ? headroom + 1 : 0;
  since++;
  const before = pr;
  if (mobile && !SOFTWARE && ema > late && ema > 28 && ema < 38 && performance.now() - probed > 30000) {
    probed = performance.now();
    probe = [];
    return;
  }
  if (ema > late) {
    const failed = since <= TRIAL ? tried : '';
    tried = '';
    if (failed === 'extras') returns--;
    // The mirror and the sun shafts are the first to go, before the picture loses any sharpness.
    if (!LIGHT && !post.thrift) post.thrift = true;
    else if (!LIGHT && !post.lean && pr <= 0.8) trim();
    else if (pr > least) {
      // A step up that did not hold is not tried again soon: every change rebuilds the buffers.
      if (failed === 'sharp') cap = Math.max(least, Math.min(cap, pr - 0.1));
      pr = Math.max(least, pr - (ema > late * 1.5 ? 0.2 : 0.1));
    } else if (!LIGHT && choice === 'auto' && ema > 40 && ++slow === 4) {
      tooSlow();
      say('Low frame rate', 6, '', 'Choose Light graphics in the menu. The next visit starts with it.');
    }
  } else if (headroom >= 3 && pr < cap - 0.01) {
    pr = Math.min(cap, pr + 0.1);
    headroom = 0;
    tried = 'sharp';
    since = 0;
  } else if (headroom >= wait && cap < 1) {
    // The next checks step up again, as far as it holds.
    cap = 1;
    wait *= 2;
  } else if (headroom >= 6 && pr > 0.99 && returns > 0 && (post.lean || post.thrift)) {
    headroom = 0;
    tried = 'extras';
    since = 0;
    if (post.lean) restore();
    else post.thrift = false;
  }
  if (ema <= 40) slow = 0;
  pr = Math.round(pr * 100) / 100;
  if (before !== pr) needsResize = true;
}
// First aid for a weak graphics card, in the middle of a round: no multisampling, ambient
// occlusion or motion blur, a smaller shadow map, and no shadows from grass and pebbles.
function trim() {
  post.lean = true;
  needsResize = true;
  sun.shadow.mapSize.setScalar(mobile ? 1024 : 2048);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  shadeKey = '';
  scene.traverse(m => {
    if (m.userData.small) m.castShadow = false;
  });
}
function restore() {
  post.lean = false;
  needsResize = true;
  sun.shadow.mapSize.setScalar(mobile ? 1536 : 4096);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  shadeKey = '';
  scene.traverse(m => {
    if (m.userData.small) m.castShadow = true;
  });
}
// Figures are far off except when a camera sits beside a body, so their shadows
// redraw about 30 times a second and every frame only up close.
// From the ledge, shadows always cover the same area. Boulders, pebbles and grass beyond it cannot
// cast into it, so they are sorted to the end and left out of the shadow pass there.
let fenced = false;
export function fenceShadows() {
  shadows();
  sun.updateMatrixWorld();
  sun.target.updateMatrixWorld();
  sun.shadow.updateMatrices(sun);
  const box = sun.shadow.camera,
    M = new T.Matrix4(),
    ball = new T.Sphere();
  scene.traverse(((m: T.InstancedMesh) => {
    if (m.userData.shade) {
      // Stands in for the ground in the shadow pass and draws nothing anywhere else.
      m.geometry.setDrawRange(0, 0);
      m.onBeforeShadow = () => m.geometry.setDrawRange(0, Infinity);
      m.onAfterShadow = () => m.geometry.setDrawRange(0, 0);
    }
    if (!m.userData.scatter) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    const inside: T.Matrix4[] = [],
      outside: T.Matrix4[] = [];
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, M);
      ball.copy(m.geometry.boundingSphere!).applyMatrix4(M);
      ball.center.applyMatrix4(box.matrixWorldInverse);
      const reach = box.right + ball.radius + 1;
      (Math.max(Math.abs(ball.center.x), Math.abs(ball.center.y)) < reach ? inside : outside).push(M.clone());
    }
    [...inside, ...outside].forEach((k, i) => m.setMatrixAt(i, k));
    m.instanceMatrix.needsUpdate = true;
    const all = m.count;
    m.onBeforeShadow = () => {
      if (fenced) m.count = inside.length;
    };
    m.onAfterShadow = () => {
      m.count = all;
    };
  }) as (o: T.Object3D) => void);
}
let shadeT = 0;
let shadeKey = '';
function shade() {
  shadows();
  const key = S.view + !!S.ac + S.dead + !!S.intro + !!S.winT,
    now = performance.now();
  if (!S.ac && !S.intro && !S.dead && S.view === 'archer' && key === shadeKey && now - shadeT < 30) return;
  shadeKey = key;
  shadeT = now;
  fenced = !S.winT && S.view === 'archer' && !S.ac && !S.intro && !S.dead;
  sun.shadow.needsUpdate = true;
}
const VPm = new T.Matrix4();
const pVPm = new T.Matrix4();
const lastC = V();
let hadVP = 0;
// The view jumps, so the last frame says nothing about motion.
export function cut() {
  hadVP = 0;
}
const veil = $('veil');
const Qi = new T.Quaternion();
function drawLight() {
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  R.info.reset();
  R.setRenderTarget(null);
  R.autoClear = true;
  R.render(scene, cam);
  if (gun.visible) {
    Qi.copy(cam.quaternion).invert();
    hands.key.value.copy(SUN).applyQuaternion(Qi);
    hands.up.value.copy(UP).applyQuaternion(Qi);
    R.autoClear = false;
    R.clearDepth();
    R.render(gs, gc);
    R.autoClear = true;
  }
  // Hits and death close in from the edges, as in the full path.
  const a = Math.max(S.hurt || 0, S.dark || 0);
  veil.hidden = a < 0.02;
  if (!veil.hidden) {
    veil.style.opacity = a.toFixed(2);
    veil.className = S.dark > 0 ? 'dark' : '';
  }
}
// Where the camera focuses: the bolt and then the body in the bolt camera, your own body after a fall.
// In Focus only the weapon and the ground at your feet go soft, so every raider stays sharp.
function lens() {
  const c = S.ac;
  if (HOME && S.over && S.kills && S.hp > 0) return [Math.hypot(cam.position.z - TABLE_Z, 0.54), 0.42, 0.2, 0];
  if (c) return [cam.position.distanceTo(c.fly ? c.p : c.look), c.fly ? 0.3 : 0.5, 0.6, 0];
  if (S.dead === 1) return [cam.position.distanceTo(S.fall!.h.pts[2]), 0.6, 0.6, 0];
  const f = S.view === 'archer' ? sstep(0.15, 1, S.foc) : 0;
  return f > 0.02 && [11, 0, 0.7 * f, 0.55 * f];
}
export function draw() {
  if (LIGHT) return drawLight();
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  shade();
  R.info.reset();
  // The weapon comes after the world. The mirror notes what to hide on its first use, so it waits for both.
  // It leaves out the ground, so it must not redraw the shadows: cliffs would lose theirs every time it is taken.
  const due = sun.shadow.needsUpdate;
  sun.shadow.needsUpdate = false;
  if (gun) W?.water?.reflect!(R, cam, post.w, post.h, !post.lean && !post.thrift && (!mobile || SHARP), ema < 14 || S.manual);
  sun.shadow.needsUpdate = due;
  R.setRenderTarget(post.rt);
  R.autoClear = true;
  R.render(scene, cam);
  post.occl(cam);
  post.shafts(cam, sun, W?.rim);
  R.setRenderTarget(post.rt);
  F.gunOn.value = gun?.visible ? 1 : 0;
  if (!gun || gun.visible) {
    gun?.updateMatrixWorld();
    const q = cam.quaternion.clone().invert();
    shadeHands(cam, sun);
    gsun.position.copy(SUN).applyQuaternion(q).multiplyScalar(5);
    gs.environmentRotation.setFromQuaternion(q);
    if (HOME) {
      // The arbalest uses a separate camera. Lower the reflected sky under a roof as well.
      const {x,z}=cam.position;
      const cover=Math.max(Math.min(7-Math.abs(x+23),7-Math.abs(z+13)),Math.min(7-Math.abs(x-9),5-Math.abs(z+26)));
      gs.environmentIntensity=lerp(.76,.36,sstep(-.2,2,cover));
    }
    R.autoClear = false;
    R.clearDepth();
    R.render(gs, gc);
    R.autoClear = true;
  }
  ca.copy(cam.position).addScaledVector(SUN, 1000).project(cam);
  const on = ca.z < 1 && Math.abs(ca.x) < 1.5 && Math.abs(ca.y) < 1.5;
  F.sunP.value.set(ca.x * 0.5 + 0.5, ca.y * 0.5 + 0.5);
  F.sunV.value = on ? 1 - sstep(1, 1.5, Math.max(Math.abs(ca.x), Math.abs(ca.y))) : 0;
  F.hurt.value = S.hurt || 0;
  F.dark.value = S.dark || 0;
  F.flash.value = reduced.matches ? 0 : S.flash;
  F.kick.value = reduced.matches ? 0 : S.impact * 0.32;
  VPm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  F.pVP.value.copy(hadVP && cam.position.distanceTo(lastC) < 6 ? pVPm : VPm);
  F.iVP.value.copy(VPm).invert();
  post.blur(cam, post.lens || lens());
  post.render();
  pVPm.copy(VPm);
  lastC.copy(cam.position);
  hadVP = 1;
}
// Draw every hidden or empty batch once behind the loading screen, so no shader
// compiles in the middle of a fight.
export function warm(full = true) {
  everything(draw, full);
}
function everything(run: () => void, full = true) {
  const hidden: T.Object3D[] = [],
    empty: T.InstancedMesh[] = [];
  scene.traverse(((m: T.InstancedMesh) => {
    if (!m.visible) {
      hidden.push(m);
      m.visible = true;
    }
    if (m.isInstancedMesh && !m.count) {
      empty.push(m);
      m.count = 1;
    }
  }) as (o: T.Object3D) => void);
  // Before the world there is no weapon and no engine to show.
  const strike = full ? assault.rehearse() : () => {};
  const held = gun?.visible;
  if (gun) gun.visible = true;
  shadeKey = '';
  run();
  if (gun) gun.visible = held;
  shadeKey = '';
  strike();
  for (const m of hidden) m.visible = false;
  for (const m of empty) m.count = 0;
}
// Go through the same frame without drawing, and hand every shader it needs to the driver at
// once. Drawing would wait for each in turn, while the driver compiles several side by side.
export function prime(full = true) {
  if (LIGHT) return;
  everything(() => rehearse(draw), full);

}
export const spare = new T.WebGLRenderTarget(1, 1);
export function rehearse(run: () => void) {
  interface Use {target: T.WebGLRenderTarget | null; camera: T.Camera; scene: T.Scene | null; object: T.Object3D; material: T.Material; side: T.Side}
  const uses: Use[] = [],
    real = R.renderBufferDirect;
  R.renderBufferDirect = (camera, from, _geometry, material, object) => {
    uses.push({target: R.getRenderTarget(), camera, scene: from as T.Scene | null, object, material, side: material.side});
  };
  try {
    run();
  } finally {
    R.renderBufferDirect = real;
  }
  const {fog, environment} = scene,
    sides = new Map(uses.map(u => [u.material, u.material.side]));
  for (const {target, camera, scene: from, object, material, side} of uses) {
    // All shadows are drawn with one material that keeps changing sides.
    material.side = side;
    // A shader depends on whether it draws to the screen, not on which buffer it fills.
    R.setRenderTarget(target && spare);
    // Shadows know nothing of the air.
    if (!from) scene.fog = scene.environment = null;
    // Only this object, dressed in this material. No copy with the object as its prototype: that would
    // slow down every later look at the object.
    const mesh = object as T.Mesh,
      worn = mesh.material;
    mesh.material = material;
    R.compile({traverse: (f: (o: T.Object3D) => void) => f(object), traverseVisible: () => {}} as unknown as T.Object3D, camera, from ?? scene);
    mesh.material = worn;
    scene.fog = fog;
    scene.environment = environment;
  }
  // Glass-like cloth is drawn in two passes, back and front. Leave it as it was found.
  for (const [m, side] of sides) m.side = side;
  R.setRenderTarget(null);
}
// Hand the shaders to the driver early. It compiles them while the next models are built.
export function compile(s: T.Scene, c: T.PerspectiveCamera) {
  if (LIGHT) return;
  R.setRenderTarget(post.rt);
  R.compile(s, c);
  R.setRenderTarget(null);
}
