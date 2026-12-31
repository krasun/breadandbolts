// You: moving, shooting, reloading and being hurt.
import {play} from '../audio.ts';
import {clamp, lerp, rnd} from '../core.ts';
import {move, resetMotion, shake, spread} from '../feel.ts';
import {BEAT} from '../weapons.ts';
import {floorAt, passable} from '../farm.ts';
import {heard} from './hunt.ts';
import {GALLERY, walkable} from '../arena.ts';
import {ARENA, HOME, PERCHES} from '../place.ts';
import {MOUND, STATION, height, mound} from '../world.ts';
import {loose} from './bolts.ts';
import {view} from './command.ts';
import {die} from './death.ts';
import {select} from './garrison.ts';
import {buzz} from './phone.ts';
import {RELOAD, SPEED} from './rules.ts';
import {groan} from './sound.ts';
import {DIR, O, W, cam, cb} from './stage.ts';
import {K, S, remaining} from './state.ts';
import type {Vec} from '../types.ts';
import type {Tower} from '../towers.ts';

export function enter(w: Tower) {
  S.air = S.vy = 0;
  resetMotion(S);
  S.at = w;
  S.mound = false;
  S.pose = 0;
  S.cr = 0;
  // The ship passes the two islands on opposite sides. Start at the rail facing her.
  S.yaw = w.island ? Math.atan2(w.x - STATION.x, w.z - STATION.z) : 0;
  S.p.set(w.x - 0.94 * Math.sin(S.yaw), w.y + w.deck + 0.05, w.z - 0.94 * Math.cos(S.yaw));
  S.pitch = -0.15;
  select(null);
  view('archer');
}
export function leave() {
  if (!S.at) return;
  resetMotion(S);
  S.air = S.vy = 0;
  S.at.men.forEach(h => (h.gone = 0));
  S.at = null;
  S.p.set(0, height(0, -12.8), -12.8);
  S.pose = S.cr = S.yaw = 0;
  S.pitch = -0.2;
}
// ---------- the player's shot ----------
export const eye = () => (S.cr < 1 ? lerp(1.66, 1.26, S.cr) : lerp(1.26, 0.95, S.cr - 1));
export const eyeP = (o: Vec) => o.set(S.p.x, S.p.y + eye(), S.p.z);
function aim() {
  cam.getWorldPosition(O);
  return DIR.set(0, 0, -1).applyQuaternion(cam.quaternion);
}
export function press() {
  if (S.mode !== 'play' || HOME && S.kills || S.over || S.dead || S.ac || S.view !== 'archer') return;
  if (!remaining()) {
    play('click', {g: 0.35});
    return;
  }
  if (S.rel > 0) {
    if (S.rel <= 0.13) S.buffer = 0.14;
    else play('click', {g: 0.18});
    return;
  }
  aim();
  const d = DIR.clone(),
    sp = spread(S);
  d.x += rnd(-sp, sp);
  d.y += rnd(-sp, sp);
  d.normalize();
  const p = O.clone().addScaledVector(d, 0.5);
  S.shots++;
  if (HOME) heard(S.p, 'bow');
  S.last = loose(p, d, SPEED, {who: 'p', x: true, o: p.clone(), unaided: !S.want && S.foc < 0.05});
  const recoil = (SPEED / 80) * 1.25;
  S.kv += 0.86 * recoil;
  S.gk = recoil;
  shake(S, 0.073 * recoil, rnd(-0.6, 0.6));
  play('xbow', {g: 0.92, wet: 0.24});
  buzz(18);
  if (remaining()) {
    S.rel = RELOAD;
  }
}
export let god = false;
// Only the tests turn damage off.
export const setGod = (v: boolean) => (god = v);
export function damage(n: number, dir: Vec, cause?: string) {
  if (S.over || S.dead || god || S.ac) return;
  S.hp = Math.max(0, S.hp - n);
  const force = clamp(n / 22);
  S.hurt = 0.35 + 0.65 * force;
  S.heat = clamp(S.heat + 0.38);
  shake(S, 0.62 * force, dir.x * Math.cos(S.yaw) - dir.z * Math.sin(S.yaw));
  play('hurt', {g: force, rank: 'key'});
  buzz(30 + 60 * force);
  play('stick', {rank: 'key'});
  if (S.hp <= 0) {
    if (ARENA) S.defeat = cause;
    die(dir);
  }
  else groan();
}
// ---------- death and return: the battle goes on while the player is down ----------
// The mound by the entrance of the salt mine: nothing can destroy it, but it stands low and close to the raiders.
export const mine = (o = cb, i = -1) =>
  i >= 0 ? o.set(PERCHES[i].x, height(PERCHES[i].x, PERCHES[i].z), PERCHES[i].z) : o.set(MOUND.x, mound(MOUND.x, MOUND.z - 0.9), MOUND.z - 0.9);
// The floor under your feet, wherever you stand.
const ground = () =>
  HOME ? floorAt(S.p.x,S.p.z) : ARENA ? (S.mound ? GALLERY.y : 0) : S.at ? S.at.y + S.at.deck + 0.05 : S.mound ? mound(S.p.x, S.p.z) : height(S.p.x, S.p.z);
export const ledge = (o = cb) => o.set(0, height(0, -12.8), -12.8);
export function jump() {
  S.air = 1;
  S.vy = 5.2;
  S.jumpBuffer = 0;
  play('step', {g: 1.5, wet: 0});
}
// Reload clock. Sounds follow the animation, whatever speed time runs at.
function span(dt: number) {
  if (!S.rel) return;
  const was = 1 - S.rel / RELOAD;
  S.rel = Math.max(0, S.rel - dt);
  const now = 1 - S.rel / RELOAD,
    past = (x: number) => was < x && now >= x;
  if (past(BEAT.pull)) play('lever', {d: (BEAT.latch - BEAT.pull) * RELOAD});
  if (past(BEAT.latch)) play('latch');
  if (past(BEAT.seat)) play('boltU', {g: 0.58});
}
export function player(dt: number) {
  const c = Math.cos(S.yaw),
    n = Math.sin(S.yaw);
  let x = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0),
    z = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0);
  const sp = (S.foc > 0.4 ? 1 : S.pose == 2 ? 0.7 : S.pose ? 2 : K.ShiftLeft || K.ShiftRight ? 6 : 4.1) / (Math.hypot(x, z) || 1),
    w = S.at;
  const ok = HOME ? (x: number,z: number) => passable(x,z,floorAt(S.p.x,S.p.z)) : ARENA ? (x: number, z: number) => walkable(x,z,S.mound) : w
    ? (a: number, b: number) => Math.abs(a - w.x) < 1 && Math.abs(b - w.z) < 1
    : S.mound
    ? (a: number, b: number) => Math.hypot(a - MOUND.x, b - MOUND.z) < MOUND.half
    : (a: number, b: number) => {
        if (Math.hypot(a, b - 2) > 19 || b < -13.45 + Math.abs(a) * 0.12) return false;
        const h = height(a, b);
        return h > 12 && h - S.p.y < 1 && S.p.y - h < 2.4 && !W.solid.some(o => Math.hypot(a - o.x, b - o.z) < o.r + 0.3);
      };
  move(S, dt, (x * c + z * n) * sp, (-x * n + z * c) * sp, ok);
  if (!S.air && S.speed > 0.05) {
    const prev = S.bob;
    S.bob += dt * S.speed * (S.pose ? 3.1 : 2.18);
    if (Math.floor(S.bob / Math.PI) > Math.floor(prev / Math.PI))
      play(w || ARENA && S.mound ? 'wood' : 'step', {
        pan: Math.cos(S.bob) * 0.14,
        g: (w ? 0.38 : 1) * (0.25 + S.speed * 0.16),
        wet: 0.05,
        power: S.speed / 6
      });
  }
  S.jumpBuffer = Math.max(0, S.jumpBuffer - dt);
  const gy = ground();
  if (S.air) {
    S.vy -= 14 * dt;
    S.p.y += S.vy * dt;
    if (S.p.y <= gy && S.vy < 0) {
      S.p.y = gy;
      S.air = 0;
      const force = clamp(-S.vy / 6, 0.2, 1.4);
      S.vy = 0;
      S.dipV = 3.6 * force;
      shake(S, 0.18 * force);
      play(w || ARENA && S.mound ? 'wood' : 'step', {g: (w ? 1 : 2) * force, wet: 0.08});
      play('thud', {g: 0.25 * force});
      if (S.jumpBuffer > 0) jump();
    }
  } else S.p.y = lerp(S.p.y, gy, 1 - Math.exp(-dt * 14));
  S.cr = lerp(S.cr, S.pose, 1 - Math.exp(-dt * 9));
  // Only the player's toggle changes S.want.
  const f0 = S.foc;
  S.foc = clamp(S.foc + (S.want ? dt / 0.2 : -dt / 0.2));
  if (!f0 && S.foc) play('scope');
  span(dt);
  if (S.buffer > 0) {
    if (!S.rel) {
      S.buffer = 0;
      press();
    } else S.buffer = Math.max(0, S.buffer - dt);
  }
  S.kick += S.kv * dt * 3;
  S.kv *= Math.exp(-dt * 11);
  S.kick *= Math.exp(-dt * 6);
}
export function idleSelf(dt: number) {
  span(dt);
  S.mv = 0;
  const g = ground();
  if (S.air) {
    S.vy -= 14 * dt;
    S.p.y += S.vy * dt;
    if (S.p.y <= g) {
      S.p.y = g;
      S.air = 0;
    }
  }
}
