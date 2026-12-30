// Every point of view: your eyes, the bolt camera, the tower view and the fall.
import {clamp, lerp, rnd, sstep} from '../core.ts';
import {shake} from '../feel.ts';
import {height} from '../world.ts';
import {TIP, arrows, pinned} from './bolts.ts';
import {SHIP} from '../place.ts';
import {cut} from './graphics.ts';
import {eye} from './player.ts';
import {G, RESPAWN} from './rules.ts';
import {cry, snd} from './sound.ts';
import {F, Q4, UP, cam, cb, cc, fx, post} from './stage.ts';
import {K, S, reduced} from './state.ts';
import type {HitPart, Husk, Replay, Shot} from '../types.ts';

// Only body-shot kills earn the bolt camera.
export function camReady(part: HitPart, distance: number) {
  const since = S.t - S.lastCam;
  return !reduced.matches && !S.ac && !S.over && !S.dead && S.view === 'archer' && part === 'body' && since > 15 && distance > 32;
}
// The bolt camera is a replay. It only starts once a bolt has already killed,
// so it never follows a miss. The world holds still while the bolt flies again.
export function follow(a: Shot, h: Husk) {
  const path = (a.path || [a.o]).map(p => p!.clone());
  path.push(a.contact!.clone());
  const len = [0];
  for (let i = 1; i < path.length; i++) len.push(len[i - 1] + path[i].distanceTo(path[i - 1]));
  const L = len.at(-1)!;
  S.ac = {
    h,
    pin: a.pin,
    t: 0,
    s: rnd() < 0.5 ? 1 : -1,
    last: S.lastCam,
    path,
    len,
    L,
    dur: clamp(1.5 + L! / 40, 1.8, 3.4),
    fly: 1,
    p: path[0].clone(),
    d: a.d.clone(),
    v: a.v.clone()
  } as Replay;
  S.ac!.ghost = {who: a.who, x: a.x, p: S.ac!.p, v: a.v.clone(), t: 0};
  S.lastCam = S.t;
  S.ts = 0.003;
  cut();
  document.body.classList.add('cine');
}
function along(c: Replay, x: number) {
  const {path, len} = c;
  let i = 1;
  while (i < len.length - 1 && len[i] < x) i++;
  const k = clamp((x - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]));
  c.p.lerpVectors(path[i - 1], path[i], k);
  c.d.subVectors(path[i], path[i - 1]).normalize();
}
// The real bolt is already in the body. During the replay the trail belongs to the
// bolt on screen instead.
export function trailed() {
  const c = S.ac;
  if (!c) return arrows;
  const g = c.ghost;
  if (!c.fly && c.t > 0.3) return arrows;
  const end = c.path.at(-1),
    from = c.path[0],
    h = Math.max(1, Math.hypot(c.v.x, c.v.z));
  g.v.copy(c.v);
  g.v.y += (G * Math.hypot(end!.x - c.p.x, end!.z - c.p.z)) / h;
  g.t = Math.hypot(c.p.x - from.x, c.p.z - from.z) / h;
  // The bolt has stopped in the body, so let its trail run in after it.
  if (!c.fly) g.t = Math.min(g.t, 0.16) * (1 - c.t / 0.3);
  return [...arrows, g];
}
// Pull back and up from the eyes until the body and the field are both in frame.
export function fallCam() {
  const f = S.fall,
    u = reduced.matches ? 1 : clamp((RESPAWN - S.deadT) / 3.5),
    e = 1 - (1 - u) ** 3;
  // Stay under the roof when the player fell on a tower.
  const back = 0.5 + (f!.w ? 4.5 : 3.4) * e,
    up = (f!.w ? 0.3 : 1.5) * e;
  cam.position.set(f!.eye.x + Math.sin(f!.yaw) * back, f!.eye.y + up, f!.eye.z + Math.cos(f!.yaw) * back);
  // Follow him down when the tower itself fell.
  if (f!.w?.hp! <= 0) {
    cam.position.x += Math.sin(f!.yaw) * 3 * e;
    cam.position.z += Math.cos(f!.yaw) * 3 * e;
    cam.position.y = lerp(f!.eye.y, f!.w!.y + 3.2, e);
  }
  cam.position.y = Math.max(cam.position.y, height(cam.position.x, cam.position.z) + 0.5);
  cam.lookAt(cc.copy(f!.h.pts[0]).add(f!.h.pts[3]).multiplyScalar(0.5));
  cam.quaternion.slerpQuaternions(f!.q, Q4.copy(cam.quaternion), 0.72 * e);
  cam.fov = 58;
}
export function camera(rdt: number) {
  const t = S.t,
    f = sstep(0, 1, S.foc),
    sw = (S.air ? 3 : [1, 0.7, 0.55][S.pose]) * lerp(0.003, 0.0011, f),
    m = reduced.matches ? 0 : 1;
  cam.position.set(S.p.x, S.p.y + eye() + m * (Math.sin(S.bob * 2) * 0.022 * S.mv - S.dip), S.p.z);
  cam.rotation.set(
    S.pitch + Math.sin(t * 1.13) * sw + Math.sin(t * 2.7) * sw * 0.3 + S.kick * 0.04,
    S.yaw + Math.cos(t * 0.83) * sw + Math.sin(t * 2.1) * sw * 0.25,
    m * (S.mv * Math.sin(S.bob) * 0.004 - S.lean * 0.024) * (1 - f),
    'YXZ'
  );
  cam.fov = lerp(58 + m * 5 * S.rush * S.rush, 24, f);
}
export function lens(dt: number) {
  const cmd = S.view === 'cmd',
    speed = cmd ? Math.hypot(S.panX, S.panZ) : S.ac ? (S.ac.fly ? 0.45 : 0) : S.rush;
  const weight = reduced.matches ? 0 : cmd ? 0.22 : 1 - 0.74 * S.foc;
  const t = S.noise,
    k = S.shake * weight;
  cam.rotateX(0.012 * k * (Math.sin(87 * t) + 0.42 * Math.sin(123 * t)));
  cam.rotateY(0.009 * k * Math.cos(97 * t));
  cam.rotateZ(weight * 0.023 * S.jolt + 0.006 * k * Math.sin(67 * t));
  F.blur.value =
    reduced.matches || post.lean ? 0 : clamp(((0.19 + 0.46 * speed) * weight) / (60 * Math.max(dt, 1 / 144)), 0, 0.95);
}
export function returnToArcher() {
  cut();
  S.ac = null;
  S.ts = 1;
  document.body.classList.remove('cine');
}
export function arrowCam(rdt: number) {
  const c = S.ac;
  c!.t += rdt;
  if (c!.fly) {
    // Slow replay of the flight: the bolt eases in over the last stretch.
    S.ts = 0.003;
    const u = clamp(c!.t / c!.dur),
      e = u < 0.7 ? u * 1.1 : 0.77 + 0.23 * Math.sin((((u - 0.7) / 0.3) * Math.PI) / 2);
    along(c!, c!.L * e);
    // End exactly where the bolt sits in the body, so nothing jumps on impact.
    if (c!.pin) {
      const s = pinned(c!.pin);
      c!.p.addScaledVector(
        cc
          .copy(s.p)
          .addScaledVector(s.d, (0.8 - TIP) * 1.12)
          .sub(c!.path.at(-1)!),
        e
      );
    }
    const side = cb.crossVectors(c!.d, UP).normalize(),
      near = sstep(0.75, 1, u);
    cam.position
      .copy(c!.p)
      .addScaledVector(c!.d, -1.6 - near * 0.9)
      .addScaledVector(side, c!.s * (0.24 + near * 0.9));
    cam.position.y += 0.13 + near * 0.2;
    cam.lookAt(cc.copy(c!.p).addScaledVector(c!.d, 2.2 - near * 1.4));
    cam.fov = 32 + near * 8;
    if (u < 1) return;
    // Impact: a punch of debris, then the orbit around the falling body.
    c!.fly = 0;
    c!.t = 0;
    c!.to = c!.path.at(-1)!.clone();
    fx.debris(c!.to, c!.d, 1.3, false);
    snd('stick', c!.to, {g: 1, rank: 'key'});
    cry(c!.h);
    shake(S, 0.5);
    S.flash = Math.max(S.flash, 0.12);
    c!.ang = Math.atan2(-c!.d.x, -c!.d.z) + c!.s * 1.1;
    c!.r = 3.4;
    c!.look = c!.to.clone();
  }
  // Nearly frozen on impact, then easing up so the body crumples and lands.
  S.ts = lerp(0.05, 0.5, sstep(0.35, 3.2, c!.t));
  if (c!.h) cc.copy(c!.h.pts[0]).add(c!.h.pts[3]).multiplyScalar(0.5);
  else cc.copy(c!.to);
  c!.look.lerp(cc, 1 - Math.exp(-rdt * 4));
  c!.ang += rdt * c!.s * (0.55 - 0.3 * sstep(0, 3.6, c!.t));
  c!.r = lerp(3.4, 2.5, sstep(0, 3, c!.t));
  const x = c!.look.x + Math.sin(c!.ang) * c!.r,
    z = c!.look.z + Math.cos(c!.ang) * c!.r;
  cam.position.set(x, Math.max((SHIP ? Math.max(0.25, height(x, z)) : height(x, z)) + 0.45, c!.look.y + 0.55 - 0.25 * sstep(0.5, 3, c!.t)), z);
  cam.lookAt(c!.look);
  cam.fov = lerp(36, 46, sstep(0, 1.2, c!.t));
  if (c!.t > 3.8) {
    returnToArcher();
    camera(rdt);
  }
}
export function cmdCam(rdt: number) {
  const sp = rdt * S.cz * 0.8;
  const x = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0),
    z = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0);
  const l = Math.hypot(x, z) || 1,
    k = 1 - Math.exp(-rdt * 15);
  S.panX = lerp(S.panX, x / l, k);
  S.panZ = lerp(S.panZ, z / l, k);
  S.cx = clamp(S.cx + S.panX * sp, SHIP ? -115 : -50, SHIP ? 125 : 50);
  S.cy = clamp(S.cy + S.panZ * sp, SHIP ? -175 : -125, -45);
  S.czs = lerp(S.czs || S.cz, S.cz, 1 - Math.exp(-rdt * 8));
  const zoom = S.czs;
  cam.position.set(S.cx, Math.max(height(S.cx, S.cy + zoom * 0.72) + 4, zoom * 0.82), S.cy + zoom * 0.72);
  cam.lookAt(S.cx, 1, S.cy);
  cam.fov = 48;
}
