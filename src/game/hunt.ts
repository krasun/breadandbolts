// The Last Duel. After the gate shot Tacfarinas knows only what he has seen or heard.
// A memory is a copy of a place, never a reference to the player's position.
import * as T from 'three';
import {V, clamp, lerp, rnd, sstep} from '../core.ts';
import {DOOR, GATE, START, TABLE_Z, floorAt, wheat} from '../farm.ts';
import {resetMotion} from '../feel.ts';
import {add} from '../pula.ts';
import {prepareRoutes, route, visibleFrom} from '../stalk.ts';
import {frontDoor} from '../tuscany.ts';
import {BEAT} from '../weapons.ts';
import {lob, loose} from './bolts.ts';
import {cut} from './graphics.ts';
import {say} from './notices.ts';
import {husks, pace, turn} from './people.ts';
import {eyeP} from './player.ts';
import {boss, spawnAt} from './raiders.ts';
import {RELOAD, SPEED} from './rules.ts';
import {snd} from './sound.ts';
import {R, cam, scene, sun} from './stage.ts';
import {lightTable} from '../home-table.ts';
import {farmAir} from '../home-air.ts';
import {S, reduced} from './state.ts';
import type {Husk, Vec, XZ} from '../types.ts';

// prettier-ignore
const posts:XZ[]=[
  [-13,-1],[-17,2],[-21,-9],[-25,-17],[-33,-4],[-40,11],[-29,17],[-29,27],
  [-7,11],[-14,24],[-8,29],[-18,35],[3,28],[12,28],[17,9],[9,7],[20,15],
  [26,7],[31,17],[38,-13],[22,-21],[31,-27],[43,-32],[17,-26],[9,-22],
  [-3,-12],[-9,-24],[-24,-25],[3,-37],[20,-34],[39,28]
];
const at = (x: number, z: number) => V(x, floorAt(x, z), z);
type Clue = 'bow' | 'jar' | 'steps' | 'sight';
let memory: {p: Vec; kind: Clue; age: number} | null;
let active = false,
  opening = true,
  wait = 0,
  settle = 0,
  reload = 0,
  aim = 0,
  flee = 0,
  listen = 0,
  after = 0;
let door: T.Mesh, glint: T.Sprite, grain: T.InstancedMesh;
const target = V();

export function dressFarm() {
  door = add(scene, frontDoor(), 'timber');
  door.position.set(DOOR.x - 1.1, 0, DOOR.z);
  grain = scene.children.find(m => m.userData.wheat) as T.InstancedMesh;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!,
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.22, '#fff5bf');
  g.addColorStop(0.4, '#ffc45888');
  g.addColorStop(1, '#ffbb4100');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  glint = new T.Sprite(
    new T.SpriteMaterial({map: new T.CanvasTexture(c), blending: T.AdditiveBlending, depthWrite: false, fog: false})
  );
  glint.visible = false;
  scene.add(glint);
  farmAir(scene, sun);
  lightTable(scene, R);
  birds();
  // Prepare the navigation grid behind the loading screen.
  prepareRoutes();
}
export function arrive() {
  resetMotion(S);
  S.p.copy(at(0, START));
  S.pitch = -0.035;
  S.yaw = -0.03;
  cut();
  door.rotation.y = 0;
  atDoor = 0;
  glint.visible = false;
  document.body.classList.remove('returning', 'arrived');
  memory = null;
  active = false;
  opening = true;
  wait = settle = reload = aim = flee = listen = after = 0;
  flight = 0;
  flock.visible = false;
  bend();
}
export function pursue() {
  // He has already taken aim at one of the gateposts. Nothing can kill you on this shot.
  const [x, z] = [
    [-11, -1],
    [-6, -1],
    [9, 6],
    [15, 6]
  ][Math.floor(Math.random() * 4)];
  const h = spawnAt('chief', at(x, z));
  target.set(Math.sign(x) * 1.45, 4.13, GATE);
  Object.assign(h, {hp: 1, maxHP: 1, aim: 1, route: [], st: 'cover', yaw: Math.atan2(target.x - x, GATE - z)});
  husks.pose(h, 0);
  say('The Last Duel', 3.8, '', 'Tacfarinas followed you home. Listen for his arbalest.');
}
export function heard(p: Vec, kind: Exclude<Clue, 'sight'>) {
  const h = boss;
  if (!h || h.st === 'dead' || opening || (memory?.kind === 'sight' && memory.age < (kind === 'jar' ? 0.04 : 0.5))) return;
  if (h.p.distanceTo(p) > {steps: 23, bow: 57, jar: 110}[kind]) return;
  if (kind === 'steps' && (listen > 0 || (memory?.kind === 'jar' && memory.age < 2))) return;
  const error = kind === 'bow' ? 5 : kind === 'steps' ? 2 : 0.6;
  const guess = at(p.x + rnd(-error, error), p.z + rnd(-error, error));
  memory = {p: guess, kind, age: 0};
  listen = 1.7;
  if (flee <= 0 || kind === 'jar') {
    flee = wait = 0;
    h.route = route(h.p, guess);
  }
}
// Find another firing position. Prefer somewhere off to one side, with cover on the way.
function moveAway(h: Husk) {
  const threat = memory?.p;
  let best = 0,
    goal = at(...posts[Math.floor(rnd(posts.length))]);
  for (const post of posts) {
    const p = at(...post),
      d = h.p.distanceTo(p);
    if (d < 7 || d > 34) continue;
    const lateral = threat
      ? Math.abs((p.x - h.p.x) * (threat.z - h.p.z) - (p.z - h.p.z) * (threat.x - h.p.x)) / (1 + threat.distanceTo(h.p))
      : 0;
    const score = rnd(0, 16) + lateral * 0.5 - Math.abs(d - 16) * 0.65 + (wheat(p.x, p.z) ? 3 : 0);
    if (score > best) {
      best = score;
      goal = p;
    }
  }
  h.route = route(h.p, goal);
  flee = rnd(2.5, 4.2);
  wait = rnd(1.1, 3.6);
  settle = aim = 0;
}
function shoot(h: Husk, warning = false) {
  const p = h.p.clone();
  p.y += 1.52 * h.scale;
  const d = lob(p, target, SPEED);
  if (!warning) {
    const error = rnd(0.0025, 0.012);
    d.x += rnd(-error, error);
    d.y += rnd(-error, error);
    d.z += rnd(-error, error);
    d.normalize();
  }
  loose(p, d, SPEED, {who: 'e', at: 'p', dmg: warning ? 0 : 100});
  snd('xbow', p, {g: 1.25, wet: 0.22, rank: 'key'});
  reload = RELOAD;
  moveAway(h);
}
function walk(h: Husk, dt: number) {
  const p = h.route[0];
  if (!p) {
    pace(h, 0, dt);
    if (memory) {
      turn(h, Math.atan2(memory.p.x - h.p.x, memory.p.z - h.p.z) + 0.54 * Math.sin(h.t * 1.7), dt);
    } else turn(h, h.yaw + 0.8, dt);
    if ((wait -= dt) <= 0) {
      // Check the last known spot before searching a different part of the farm.
      if (memory && h.p.distanceTo(memory.p) > 4) {
        h.route = route(h.p, memory.p);
        wait = rnd(1.5, 3);
      } else {
        const search = posts[Math.floor(rnd(posts.length))];
        h.route = route(h.p, at(...search));
        wait = rnd(2, 5);
      }
    }
    return;
  }
  const dx = p.x - h.p.x,
    dz = p.z - h.p.z,
    d = Math.hypot(dx, dz);
  const off = turn(h, Math.atan2(dx, dz), dt, 4.5);
  pace(h, flee > 0 ? 4.7 : 2.75, dt);
  if (off < 1.13 || d < 0.18) h.p.lerp(p, Math.min(1, (h.v * dt) / (d || 1)));
  h.p.y = floorAt(h.p.x, h.p.z);
  if (h.p.distanceTo(p) < 0.035) {
    h.p.copy(p);
    h.route.shift();
  }
}
export function hunt(h: Husk, dt: number) {
  glint.visible = false;
  if (S.dead || S.over) return;
  if (opening) {
    if (S.clock > 1.5 || S.shots || S.p.z < GATE + 0.6) {
      opening = false;
      memory = {kind: 'sight', age: 0, p: at(0, GATE)};
      shoot(h, true);
    }
    return;
  }
  if (memory && (memory.age += dt) > 13) memory = null;
  listen -= dt;
  flee -= dt;
  if (reload > 0) {
    const before = reload;
    reload -= dt;
    for (const [beat, sound] of [
      [BEAT.pull, 'lever'],
      [BEAT.latch, 'latch'],
      [BEAT.seat, 'boltU']
    ] as const)
      if (before > RELOAD * (1 - beat) && reload <= RELOAD * (1 - beat)) snd(sound, h.p, {g: 1.42, wet: 0.14});
  }
  // The first visitor may still be reading the controls. He ducks away after the warning,
  // but never takes a lethal shot until the player moves, aims or fires.
  active ||= !!(S.shots || Math.hypot(S.p.x, S.p.z - START) > 0.25 || S.want || S.pose || Math.abs(S.yaw + 0.03) > 0.08);
  const eye = eyeP(V()),
    head = h.pts[4],
    d = eye.distanceTo(head),
    yaw = Math.atan2(eye.x - head.x, eye.z - head.z);
  const seen = (d < 4 || Math.cos(yaw - h.yaw) > 0.33) && visibleFrom(head, eye);
  if (seen) {
    if (memory?.kind === 'sight') {
      memory.p.copy(S.p);
      memory.age = 0;
    } else memory = {p: S.p.clone(), kind: 'sight', age: 0};
  } else if (S.speed > 3.6) heard(S.p, 'steps');
  if (seen && active && flee <= 0 && reload <= 0) {
    pace(h, 0, dt);
    const off = turn(h, yaw, dt, 3.5);
    h.cr = lerp(h.cr, 0, dt * 6);
    h.aim = lerp(h.aim, 1, dt * 5);
    if (!aim) {
      aim = rnd(1.45, 2.65) + d * 0.008;
      // When he loses sight, he will check where he last saw you.
      h.route = [];
      wait = rnd(1.2, 3.5);
    }
    if (off < 0.18) settle += dt;
    const left = aim - settle;
    if (left > 0.26) target.copy(eye).setY(eye.y - 0.23);
    h.aimP = lob(head, target, SPEED).y;
    if (left < 1.22 && left > 0.72) {
      glint.visible = true;
      glint.position.copy(h.muz || head);
      glint.scale.setScalar((0.28 + d * 0.014) * Math.sin((left - 0.72) * Math.PI * 2));
    }
    if (left <= 0) shoot(h);
  } else {
    settle = aim = 0;
    h.aim = lerp(h.aim, 0, dt * 6);
    h.cr = lerp(h.cr, flee > 0 || (!h.route.length && wait > 1) ? 1 : 0, dt * 5);
    walk(h, dt);
  }
}

// Clumps bend away from both bodies. Restore their original bases once the men pass.
const bent = new Map<number, number>();
function distance(x: number, z: number, p: Vec) {
  return Math.abs(x - p.x) > 2 || Math.abs(z - p.z) > 2 ? 5 : Math.hypot(x - p.x, z - p.z);
}
function bend() {
  const m = grain.instanceMatrix.array;
  let dirty = false;
  for (let i = 0; i < grain.count; i++) {
    const j = i * 16,
      x = m[j + 12],
      z = m[j + 14];
    const d = Math.min(distance(x, z, S.p), boss ? distance(x, z, boss.p) : 5);
    if (d < 1.7 || bent.has(i)) {
      const original = bent.get(i) ?? m[j + 5];
      if (d < 1.7) bent.set(i, original);
      else bent.delete(i);
      m[j + 5] = original * (0.32 + 0.68 * clamp(d / 1.7));
      m[j + 4] = original * 0.4 * (1 - clamp(d / 1.7));
      dirty = true;
    }
  }
  if (dirty) grain.instanceMatrix.needsUpdate = true;
}
let flock: T.InstancedMesh,
  flight = 0;
const roost = V(),
  pose = new T.Object3D();
function birds() {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.19, 0.37, 0, 0.06, 0.26, 0, 0.12, 0, 0, 0.14], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  flock = new T.InstancedMesh(g, new T.MeshBasicMaterial({color: 0x312921, fog: false, side: T.DoubleSide}), 14);
  flock.frustumCulled = false;
  scene.add(flock);
}
function flush(dt: number) {
  if (flight <= 0 && boss && boss.st !== 'dead' && boss.v > 2 && (wheat(boss.p.x, boss.p.z) || (boss.p.x > 19 && boss.p.z < -17))) {
    roost.copy(boss.p);
    flight = 14;
    snd('flutter', roost, {g: 1.4});
  }
  const t = 14 - flight;
  flight = Math.max(0, flight - dt);
  flock.visible = t < 4;
  if (!flock.visible) return;
  for (let i = 0; i < 7; i++)
    for (const side of [-1, 1]) {
      pose.position.set(
        roost.x + (i - 3) * 0.49 + (i - 4) * t,
        roost.y + 1.22 + t * (4 + i * 0.47),
        roost.z + Math.sin(i * 3.4) * 1.7 - t * (5 + i)
      );
      pose.rotation.set(-0.37, -0.4 + i * 0.1, side * Math.sin(t * 17 + i * 2) * 0.92);
      pose.scale.set(side, 1, 1);
      pose.updateMatrix();
      flock.setMatrixAt(i * 2 + (side + 1) / 2, pose.matrix);
    }
  flock.instanceMatrix.needsUpdate = true;
}
export function countryside(dt: number) {
  bend();
  flush(dt);
  if (boss?.st === 'dead') glint.visible = false;
}

// After the duel, let the door swing clear before moving into the light.
// The camera moves independently of the player, including when crouched.
export const HOMECOMING = 4.15;
let atDoor = 0;
const from = V(),
  angle = new T.Quaternion();
const inside = V(9.12, 1.765, TABLE_Z + 2.46);
const towardTable = new T.Quaternion().setFromEuler(new T.Euler(-0.255, 0.048, 0, 'YXZ'));
let fromFov = 58;
export function homecoming(dt: number) {
  if (!atDoor) {
    snd('latch', door.position, {g: 0.7});
    document.body.classList.add('arrived');
    S.foc = 0;
    from.copy(cam.position);
    angle.copy(cam.quaternion);
    fromFov = cam.fov;
  }
  atDoor = Math.min(HOMECOMING, atDoor + dt);
  door.rotation.y = 1.83 * sstep(0.12, HOMECOMING, atDoor);
  // On a narrow screen there has to be room for the entire loaf and the wine.
  const halfHeight = Math.max(0.404, 0.66 / cam.aspect);
  if (reduced.matches) {
    // Keep one fixed view outside the swing of the door.
    cam.position.set(DOOR.x, 1.765, DOOR.z + 0.86);
    cam.rotation.set(-0.17, 0, 0);
    cam.fov = (2 * Math.atan(halfHeight * 0.67) * 180) / Math.PI;
    return;
  }
  const approach = sstep(1.15, HOMECOMING, atDoor);
  const straighten = sstep(0, 2.1, atDoor);
  cam.position.lerpVectors(from, inside, approach);
  cam.position.x = lerp(from.x, inside.x, straighten);
  cam.position.y = lerp(from.y, inside.y, straighten);
  cam.quaternion.slerpQuaternions(angle, towardTable, straighten);
  const fov = (2 * Math.atan(halfHeight) * 180) / Math.PI;
  cam.fov = lerp(fromFov, Math.min(fov, 95), approach);
}
// The duel ends in the field. The round ends only after you walk home.
export function walkHome(dt: number) {
  if (!S.kills || S.ac) return false;
  if (!after) {
    document.body.classList.add('returning');
    say('The farm falls quiet', 6, '', 'Walk to the front door of the house with green shutters.');
    S.want = false;
  }
  after += dt;
  return after > 1 && Math.abs(S.p.x - DOOR.x) < 1.44 && Math.abs(S.p.z - DOOR.z) < 2.1 && S.p.y < 1;
}
