// Everything in flight, what it meets on the way and where it stays.
import * as T from 'three';
import {Kit, V, clamp, hullMat, rnd, upload} from '../core.ts';
import {miss} from '../feel.ts';
import {ballistics, capsule, terrainEntry} from '../physics.ts';
import {createSight} from '../sight.ts';
import {makeTrails} from '../trails.ts';
import {form} from '../waves.ts';
import {arrowGeo} from '../weapons.ts';
import {indexed} from '../weld.ts';
import {COL, height} from '../world.ts';
import {meetVessels} from './boats.ts';
import type {Vessel} from './boats.ts';
import {assault} from './caravan.ts';
import {obstruction} from '../farm.ts';
import {meetArena} from './rigging.ts';
import {ARENA, HOME, SHIP} from '../place.ts';
import {towers} from './garrison.ts';
import {meetPile} from './logs.ts';
import {husks} from './people.ts';
import {eyeP} from './player.ts';
import {alarm} from './raiders.ts';
import {G} from './rules.ts';
import {snd} from './sound.ts';
import {M4, Q4, cam, cb, cc, cd, fx, scene} from './stage.ts';
import {S} from './state.ts';
import {strike} from './strikes.ts';
import {range} from './targets.ts';
import type {Hit, HitExtras, HitPart, Shot, ShotOptions, Side, Stuck, Vec} from '../types.ts';
import type {Tower} from '../towers.ts';
import type {Query} from '../physics.ts';

export let arrows: Shot[] = [];
let AM: T.InstancedMesh;
let SM: T.InstancedMesh;
export const trails = makeTrails(scene, G);
// low firing angle that lands on a target; returns a unit direction
export function lob(o: T.Vector3, t: T.Vector3, v: number, out = V()) {
  const x = Math.hypot(t.x - o.x, t.z - o.z),
    y = t.y - o.y;
  if (x < 1e-5) return out.set(0, y < 0 ? -1 : 1, 0);
  const q = v ** 4 - G * (G * x * x + 2 * y * v * v),
    a = q < 0 ? 0.75 : Math.atan((v * v - Math.sqrt(q)) / (G * x));
  return out.set(((t.x - o.x) / x) * Math.cos(a), Math.sin(a), ((t.z - o.z) / x) * Math.cos(a));
}
export function loose(p: Vec, d: Vec, v: number, o: ShotOptions) {
  const a: Shot = {p: p.clone(), v: d.clone().multiplyScalar(v), d: d.clone(), t: 0, pow: 1, from: o.who === 'p' ? S.at : null, ...o};
  arrows.push(a);
  return a;
}
const bottom = V();
const top = V();
const body = V();
const eyePos = V();
export function trace(o: Vec, d: Vec, max: number, who: Side, from = S.at) {
  let best: Hit | null = null;
  const accept = (t: number | null, part: HitPart, other?: HitExtras | null) => {
    if (t === null || t < 0 || t > max) return;
    max = t;
    best = {t, part, ...other};
  };
  best = husks.hit(o, d, max, who);
  if (best) max = best.t;
  if (who !== 'e') {
    assault.intercept(o, d, max, accept);
    // Targets stay up all round, so allied bolts pass them by.
    if (who === 'p')
      for (const b of S.bal)
        if (!b.dead) {
          const t = capsule(o, d, b.p, b.p, b.r);
          if (t !== null) accept(t, 'bal', {bal: b});
        }
  } else if (!S.over && !S.dead && !(HOME && S.kills)) {
    const eye = eyeP(eyePos);
    if (S.at && S.pose === 2) accept(capsule(o, d, eye, eye, 1.4), 'cover');
    else {
      accept(capsule(o, d, eye, eye, 0.42), 'player');
      if (S.pose !== 2) accept(capsule(o, d, eye, body.copy(eye).setY(eye.y - 0.55), 0.36), 'player');
    }
  }
  if (HOME) {
    const q = obstruction(o, d, max);
    if (q) accept(q.t, ['stone','step','plaster'].includes(q.block.kind) ? 'wall' : 'wood');
  } else if (ARENA) meetArena(o, d, max, who, accept);
  else if (who !== 'g') {
    accept(wallHit(o, d, max), 'wall');
    const l = who === 'p' && meetPile(o, d);
    if (l) accept(l.t, 'wood', {pile: l.pile});
    const b = range.trace(o, d, max);
    if (b) accept(b.t, 'board', {board: true, aim: b.aim});
  }
  // Reject distant static colliders before testing their curved surfaces.
  const x = o.x + d.x * max,
    z = o.z + d.z * max;
  const x0 = Math.min(o.x, x),
    x1 = Math.max(o.x, x),
    z0 = Math.min(o.z, z),
    z1 = Math.max(o.z, z);
  for (const c of COL) {
    if (c.x + c.r < x0 || c.x - c.r > x1 || c.z + c.r < z0 || c.z - c.r > z1) continue;
    const t = capsule(o, d, bottom.set(c.x, c.y0, c.z), top.set(c.x, c.y1 - c.r * 0.4, c.z), c.r);
    if (t! > 0) accept(t, 'wood', c.convoy ? {convoy: true} : c.stone ? {stone: true} : null);
  }
  for (const w of towers) {
    if (who === 'g' || (from === w && who === 'p')) continue;
    const t = capsule(o, d, bottom.set(w.x, w.y + 1, w.z), top.set(w.x, w.y + w.deck - 0.55, w.z), 1.25);
    if (t! > 0) accept(t, 'wood', {tw: w});
  }
  if (SHIP) {
    meetVessels(o, d, max, who, accept);
    const t = d.y < 0 ? -o.y / d.y : -1;
    if (t >= 0 && t <= max && height(o.x + d.x * t, o.z + d.z * t) < 0) accept(t, 'water');
  }
  accept(terrainEntry(o, d, max, height), 'ground');
  return best;
}
export const flight = ballistics(G, (o: Vec, d: Vec, len: number, a: Query) => trace(o, d, len, a.who, a.from));
export const sight = createSight(cam, trace, flight);
// Bolts stay in whatever they hit. In a body the head stops inside the part it struck, and the
// shaft is fixed to that part, so it moves and falls with it. DEEP: how far from the middle of
// the part the head may come to rest, which draws a grazing bolt in. TIP: the length of a bolt.
export const stuck: Stuck[] = [];
export const TIP = 0.874;
const DEEP: Partial<Record<HitPart, number>> = {head: 0.05, body: 0.09, leg: 0.03, arm: 0.02};
const pinP = V();
const pinA = V();
const pinB = V();
const pinQ = new T.Quaternion();
const pinM = new T.Line3();
export function stick(a: Shot, hit?: Hit) {
  if (a.stone) return null;
  const s: Stuck = {p: a.p.clone(), d: a.d.clone()},
    h = hit?.h;
  if (h) {
    const {part, seg} = hit;
    husks.core(h, part, seg, pinM.start, pinM.end);
    // Where the path comes closest to the middle of the part.
    let near = Infinity;
    for (let t = 0; t < 0.36; t += 0.02) {
      pinP.copy(a.p).addScaledVector(a.d, t);
      pinM.closestPointToPoint(pinP, true, pinA);
      const l = pinA.distanceTo(pinP);
      if (l < near) {
        near = l;
        s.p.copy(pinP);
        pinB.copy(pinA);
      }
    }
    if (near > DEEP[part]!) s.p.lerpVectors(pinB, s.p, DEEP[part]! / near);
    s.p.addScaledVector(a.d, 0.02);
    husks.frame(h, part, seg, pinP, pinQ);
    pinQ.invert();
    Object.assign(s, {h, part, seg, o: s.p.clone().sub(pinP).applyQuaternion(pinQ), n: a.d.clone().applyQuaternion(pinQ)});
  } else {
    s.m = arrowAt(s.p, s.d, 0.66).clone();
    if (hit?.vessel) {
      s.on = hit.vessel;
      s.m.premultiply(s.on.inv);
    }
  }
  stuck.push(s);
  if (stuck.length > 170) stuck.shift();
  return s;
}
// Bring the head (p) and direction (d) of a bolt in a body up to date.
export function pinned(s: Stuck) {
  husks.frame(s.h!, s.part!, s.seg, pinP, pinQ);
  s.p.copy(s.o!).applyQuaternion(pinQ).add(pinP);
  s.d.copy(s.n!).applyQuaternion(pinQ);
  return s;
}
// Whether a shot in flight is going to hit the player where he is now. Most shots
// pass well clear, so only the close ones are checked against cover and ground.
function willHit(a: Shot) {
  if (S.dead || S.over) return false;
  const e = eyeP(cd),
    x = e.x - a.p.x,
    z = e.z - a.p.z,
    vv = a.v.x * a.v.x + a.v.z * a.v.z,
    t = (x * a.v.x + z * a.v.z) / (vv || 1);
  if (t < 0 || Math.hypot(x - a.v.x * t, z - a.v.z * t) > 0.6 || Math.abs(a.p.y + a.v.y * t - (G * t * t) / 2 - e.y + 0.3) > 1.6)
    return false;
  return flight.predict(a.p, a.v, a, t + 0.1)?.hit.part === 'player';
}
export function flyArrows(dt: number) {
  trails.step(dt);
  for (const a of arrows) {
    a.t += dt;
    if (a.who === 'e' && !a.w && !S.dead) {
      const dist = a.p.distanceTo(eyeP(cd));
      if (dist < 6) {
        a.w = 1;
        snd('whiz', a.p, {g: clamp(a.v.length() / 60) * clamp(1.4 - dist / 9), rank: a.hits ? 'key' : 'near'});
      }
    }
    const from = !HOME && a.who === 'p' && a.p.clone();
    flight.step(a, dt, strike);
    if (from) alarm(a, from);
    if (a.who === 'p' && !S.ac?.fly) (a.path ??= [a.o!.clone()]).push(a.p.clone());
    if (a.dead) continue;
    if (!HOME && a.who === 'e') a.hits = willHit(a);
    if (a.fire) {
      fx.torch(a.p, a.v);
      if (rnd() < dt * 40)
        fx.p(2, a.p.x, a.p.y, a.p.z, a.v.x * 0.6, a.v.y * 0.6, a.v.z * 0.6, 0.16, 0.1, 0.03, 3.6, 0.8, 0.08, 1);
    }
    if (a.t > 7 || a.p.y < -20) a.dead = 1;
  }
  arrows = arrows.filter((a: Shot) => {
    if (a.dead) {
      if (a.who === 'p' && !a.scored && S.phase === 'war') S.form = form(S.form, false);
      miss(S, a);
      if (!HOME) trails.linger(a);
    }
    return !a.dead;
  });
}
// An arrow with its shaft along d, drawn a little larger than life.
function arrowAt(p: Vec, d: Vec, back: number) {
  const s = 1.12;
  Q4.setFromUnitVectors(cb.set(0, 0, 1), d);
  return M4.compose(cc.copy(p).addScaledVector(d, -back * s), Q4, cb.set(s, s, s));
}
// Bolts go with the tower they are stuck in.
export function dropBolts(w: Tower) {
  for (let i = stuck.length; i--;) if (stuck[i].tw === w) stuck.splice(i, 1);
}
export function dropStuck(v: Vessel) {
  for (let i = stuck.length; i--;) if (stuck[i].on === v) stuck.splice(i, 1);
}
export function clearFlights() {
  arrows = [];
  trails.clear();
}
export function clearBolts() {
  clearFlights();
  stuck.length = 0;
}
const JAVELIN = V(1.7, 1.7, 1.75);
export function drawArrows() {
  const fly = S.ac?.fly;
  let i = 0,
    j = 0;
  const put = (m: T.Matrix4) => {
    if (i < 400) AM.setMatrixAt(i++, m);
  };
  for (const a of arrows) {
    if (a.spear) put(arrowAt(a.p, a.d, 0.8).scale(JAVELIN));
    else if (!a.stone) put(arrowAt(a.p, a.d, 0.8));
    else if (j < 60) SM.setMatrixAt(j++, M4.makeTranslation(a.p));
  }
  if (fly) put(arrowAt(S.ac!.p, S.ac!.d, 0.8));
  for (const q of stuck) {
    if (q.on) put(M4.multiplyMatrices(q.on.m, q.m!));
    else if (q.m) put(q.m);
    else if (!q.h!.gone && !(fly && q === S.ac!.pin)) {
      pinned(q);
      put(arrowAt(q.p, q.d, TIP));
    }
  }
  AM.count = i;
  SM.count = j;
  upload(AM);
  upload(SM);
}
// Two courses of stone: low enough to shoot over while seated.
const wallTop = (x: number) => height(x, -14.2 + Math.abs(x) * 0.12) + 0.68;
// where a flight segment meets the ledge wall, or -1
function wallHit(p: Vec, d: Vec, st: number) {
  // Solve both sloping halves of the parapet, including diagonal shots.
  for (const side of [-1, 1]) {
    const slope = 0.12 * side,
      den = d.z - d.x * slope;
    if (Math.abs(den) < 1e-7) continue;
    const t = (-14.2 + slope * p.x - p.z) / den,
      x = p.x + d.x * t;
    if (t >= 0 && t <= st && x * side >= 0 && Math.abs(x) < 12.3 && p.y + d.y * t < wallTop(x)) return t;
  }
  return null;
}
export function makeBolts() {
  AM = new T.InstancedMesh(indexed(arrowGeo()), hullMat({side: T.DoubleSide}), 400);
  AM.frustumCulled = false;
  AM.castShadow = true;
  AM.count = 0;
  scene.add(AM);
  SM = new T.InstancedMesh(
    (() => {
      const k = new Kit();
      k.ball(0.045, {p: [0, 0, 0], c: 0x8a8178, m: 0, ro: 0.9, w: 0.1}, 8);
      return k.done();
    })(),
    hullMat({side: T.DoubleSide}),
    60
  );
  SM.frustumCulled = false;
  SM.castShadow = true;
  SM.count = 0;
  scene.add(SM);
}
