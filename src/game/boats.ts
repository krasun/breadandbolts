// Everything afloat at the Crossing: the ship you protect, the boats the raiders row out in, their fire ships and the
// galley of Tacfarinas. People aboard keep a place of their own on the deck, [u, w] in metres from the middle of the
// vessel, and are carried along with it. On land they fight as everywhere else, see brains.ts.
import * as T from 'three';
import {U, V, clamp, hullMat, lerp, rnd, sstep, upload} from '../core.ts';
import {BUILT as MADE} from '../built.ts';
import {indexed} from '../weld.ts';
import {PERCHES, ROCK, SAY, SHIP} from '../place.ts';
import {BEACHES, COVES, SOULS, STACKS, shore, ship as wayOf, swell} from '../strait.ts';
import {CABIN, CLUTTER, HULL, MODELS, beam, rail} from '../vessels.ts';
import type {Hull, Kind} from '../vessels.ts';
import {MOORED} from '../monuments.ts';
import {faceId} from '../team.ts';
import {STATION, height} from '../world.ts';
import {capsule} from '../physics.ts';
import {shake} from '../feel.ts';
import {dropStuck, lob, loose} from './bolts.ts';
import {damageConvoy} from './caravan.ts';
import {allies, duel} from './guards.ts';
import {towers} from './garrison.ts';
import {feed, sayNext} from './notices.ts';
import {husks, pace, turn} from './people.ts';
import {killHusk, plan, spawnAt} from './raiders.ts';
import {foam, makeFoam, makeRims, rimAt, clearFoam, spray} from './foam.ts';
import {BALLISTA, BOAT, DECK, KNIFE} from './rules.ts';
import {snd} from './sound.ts';
import {fx, scene} from './stage.ts';
import {S} from './state.ts';
import {burst} from './strikes.ts';
import type {HitExtras, Husk, RaiderType, Side, Vec, WaveType, XZ} from '../types.ts';

export type Duty = 'helm' | 'row' | 'fight' | 'board' | 'climb' | 'raid' | 'crew' | 'gun' | 'sail' | 'guest' | 'quay';
// What a boat is out for: to board, to shoot from afar, to circle with javelins, to land men, or to burn.
export type Errand = 'board' | 'bows' | 'darts' | 'land' | 'burn' | 'galley' | 'ship';
interface Hook {
  // On the ship's rail, [u, w], and how far the throw has come, 0 to 1.
  u: number;
  w: number;
  fly: number;
  from: Vec;
  at: Vec;
  cut: number;
}
export interface Vessel {
  kind: Kind;
  errand: Errand;
  hull: Hull;
  p: Vec;
  yaw: number;
  v: number;
  roll: number;
  pitch: number;
  m: T.Matrix4;
  inv: T.Matrix4;
  st: 'row' | 'loose' | 'tied' | 'adrift' | 'beached' | 'sinking' | 'gone';
  t: number;
  // The side of the ship it goes for, and which place along it.
  side: number;
  slot: number;
  // It rows round her to the side of the village.
  round: boolean;
  hook: Hook | null;
  throws: number;
  wild: number;
  stroke: number;
  oars: XZ[];
  aim: XZ;
  trail: number;
  low: number;
  next: number;
  fire?: Vec;
  gun: number;
  spin: number;
}
export let vessels: Vessel[] = [];
export let ship: Vessel | null = null;
interface Blaze {
  u: number;
  w: number;
  life: number;
  o: Vec;
  f: {t: number};
}
let blazes: Blaze[] = [];
let sailors: Husk[] = [];
let guests: Husk[] = [];
let alarm = 0;
// Boarding boats sent so far, and whether the player has been told about the far side.
let boarders = 0;
let told = false;
const own = () => Math.random();
const UP = V(0, 1, 0);
const a1 = V();
const a2 = V();
const Q = new T.Quaternion();
const E = new T.Euler();
const ONE = V(1, 1, 1);
const M = new T.Matrix4();

// ---------- places aboard ----------
export const deckAt = (v: Vessel, u: number, w: number, out = V()) => out.set(u, v.hull.deck, w).applyMatrix4(v.m);
export function local(v: Vessel, p: Vec, out = V()) {
  return out.copy(p).applyMatrix4(v.inv);
}
const inside = (v: Vessel, u: number, w: number, margin = 0) => Math.abs(w) < v.hull.l - margin && Math.abs(u) < beam(v.hull, w) - margin;
// The floor a falling body meets out there: a deck, or nothing until the sea bed.
export function deckUnder(x: number, z: number, y: number): number | null {
  for (const v of vessels) {
    if (v.st === 'gone' || Math.abs(x - v.p.x) > v.hull.l || Math.abs(z - v.p.z) > v.hull.l) continue;
    local(v, a1.set(x, v.p.y + v.hull.deck, z), a1);
    if (!inside(v, a1.x, a1.z)) continue;
    const top = deckAt(v, a1.x, a1.z, a1).y;
    if (y > top - 0.55) return top;
  }
  return null;
}
// Move someone, body and feet, by as much as the vessel has carried his place.
const shift = V();
function carry(h: Husk) {
  const v = h.boat!;
  if (h.st === 'dead') return;
  deckAt(v, h.u!, h.w!, a1);
  a1.y += h.rise || 0;
  shift.subVectors(a1, h.p);
  h.p.copy(a1);
  if (h.f) for (const f of h.f) for (const q of [f.p, f.a, f.to]) q.add(shift);
  if (h.hy) h.hy += shift.y;
}
// The dead on a deck go where it goes.
function haul(v: Vessel, dx: number, dy: number, dz: number) {
  for (const list of [husks.L, husks.G])
    for (const h of list) {
      if (h.st !== 'dead' || h.gone || Math.abs(h.pts[0].x - v.p.x) > v.hull.l || Math.abs(h.pts[0].z - v.p.z) > v.hull.l) continue;
      local(v, h.pts[0], a1);
      if (!inside(v, a1.x, a1.z) || a1.y < v.hull.deck - 0.4 || a1.y > v.hull.deck + 2.4) continue;
      for (const q of h.pts) q.set(q.x + dx, q.y + dy, q.z + dz);
      if (h.old) for (const q of h.old) q.set(q.x + dx, q.y + dy, q.z + dz);
      h.gun.set(h.gun.x + dx, h.gun.y + dy, h.gun.z + dz);
    }
}
function settle(v: Vessel, dt: number) {
  const {l, b} = v.hull,
    t = U.time.value,
    s = Math.sin(v.yaw),
    c = Math.cos(v.yaw),
    k = v.st === 'beached' ? 0 : 1,
    x = v.p.x,
    y = v.p.y,
    z = v.p.z;
  const at = (u: number, w: number) => swell(x + c * u + s * w, z - s * u + c * w, t);
  const bow = at(0, l * 0.7),
    stern = at(0, -l * 0.7),
    left = at(b, 0),
    right = at(-b, 0),
    q = 1 - Math.exp(-dt * 6);
  const list = v.low * (v.kind === 'ship' ? 0.35 : 0.8) * v.side;
  v.pitch = lerp(v.pitch, k * -Math.atan((bow - stern) / (1.4 * l)) - v.low * 0.16, q);
  v.roll = lerp(v.roll, k * Math.atan((left - right) / (2 * b)) * (v.kind === 'skiff' ? 0.6 : 1) + list, q);
  const rest = v.st === 'beached' ? height(x, z) + v.hull.deep * 0.72 : (bow + stern + left + right) / 4 - v.low * (v.hull.rail + 3);
  v.p.y = lerp(y, rest, q);
  matrix(v);
}
function matrix(v: Vessel) {
  v.m.compose(v.p, Q.setFromEuler(E.set(v.pitch, v.yaw, v.roll, 'YXZ')), ONE);
  v.inv.copy(v.m).invert();
}
function launch(kind: Kind, errand: Errand, x: number, z: number, yaw: number): Vessel {
  const v: Vessel = {
    kind, errand, hull: HULL[kind], p: V(x, swell(x, z, U.time.value), z), yaw, v: 0, roll: 0, pitch: 0, m: new T.Matrix4(), inv: new T.Matrix4(),
    st: 'row', t: 0, side: 1, slot: 0, round: false, hook: null, throws: 0, wild: 0, stroke: rnd(6), oars: [], aim: [0, 0], trail: 0, low: 0, next: 0, gun: 4, spin: 0
  };
  matrix(v);
  vessels.push(v);
  return v;
}
function board(v: Vessel, type: RaiderType, duty: Duty, u: number, w: number): Husk {
  const h = spawnAt(type, deckAt(v, u, w));
  seat(h, v, duty, u, w);
  return h;
}
function seat(h: Husk, v: Vessel, duty: Duty, u: number, w: number) {
  Object.assign(h, {boat: v, duty, u, w, st: duty === 'row' ? 'crew' : 'sea', yaw: v.yaw + (duty === 'row' ? Math.PI : 0), v: 0, f: null, rise: duty === 'row' ? -0.3 : 0, route: [], gate: false, tgt: null, foe: null, roam: 99});
  h.p.copy(deckAt(v, u, w, a1));
  if (duty === 'helm') h.name = 'Steersman';
}
export const aboard = (v: Vessel) => husks.L.filter(h => h.boat === v && h.st !== 'dead');

// ---------- the ship ----------
// Where her guards stand, and where her two sailors work.
const STANDS: XZ[] = [[-2.3, 5.6], [2.3, 4.6], [-2.5, -1.4], [2.5, -1.2], [0, 10]];
export function callShip() {
  if (!SHIP) return;
  if (!models) makeModels();
  vessels = [];
  blazes = [];
  boarders = 0;
  told = false;
  clearFoam();
  const {p, yaw} = wayOf(0);
  ship = launch('ship', 'ship', p[0], p[2], yaw);
  STATION.set(p[0], 0.2, p[2]);
  husks.V = [];
  sailors = ([[-1.4, -7.4, 'staff'], [1.9, -4.4, 'wash']] as [number, number, string][]).map(([u, w, job], i) => {
    const h = husks.villager(deckAt(ship!, u, w));
    Object.assign(h, {boat: ship, f: null, duty: 'sail', u, w, job, name: 'Sailor', id: 3 + i * 7, set: i, home: [], spot: V(u, 0, w), yaw: ship!.yaw + 1});
    return h;
  });
  alarm = 0;
  guests = GUESTS.map(([name, woman, face, u, w, look, job], i) => {
    const h = husks.villager(deckAt(ship!, u, w));
    Object.assign(h, {boat: ship, f: null, duty: 'guest', u, w, job, name, woman, id: faceId(face, 1700 + i * 40), set: face >> 2, home: [], spot: V(u, look, w), yaw: ship!.yaw + look});
    if (woman) h.scale *= 0.95;
    return h;
  });
}
// The passengers: name, woman, face, where they stand, which way they look and what they do.
const GUESTS: [string, boolean, number, number, number, number, string][] = [
  ['Merchant', false, 5, 2.35, -6.5, -0.7, 'talk'],
  ['Merchant\u2019s wife', true, 2, 1.35, -5.6, 2.3, 'talk'],
  ['Old man', false, 9, -2.6, -3.6, -1.2, 'staff'],
  ['Widow', true, 6, -0.3, -5.5, -2.4, 'talk'],
  ['Potter', false, 1, 2.75, -2.7, 1.3, 'talk'],
  ['Young woman', true, 10, -2.75, -5.1, -1.5, 'talk']
];
// How many of those you protect are alive. They share one fate: the ship arrives with all of them or not at all.
export const souls = () => ({alive: S.st > 0 ? SOULS : 0, all: SOULS});
// Guards at their posts. Those who come later climb out of the hold.
export function standGuard(h: Husk, i: number, fresh: boolean) {
  const [u, w] = fresh ? [0, -2] : STANDS[i];
  Object.assign(h, {boat: ship, f: null, duty: 'crew', u, w, rise: 0, st: 'post', yaw: ship!.yaw + (u < 0 ? -1.57 : 1.57)});
  h.p.copy(deckAt(ship!, u, w, a1));
}

// ---------- setting out ----------
// Out from behind whichever rock lies ahead of the ship on the side the wave asks for, and not right beside you.
function cove(side: number): XZ {
  const soon = wayOf(Math.min(300, S.clock + 26)).p,
    all = COVES.slice(0, 4).map((c, i) => ({c, i, d: Math.hypot(c[0] - soon[0], c[1] - soon[2]) + (side && Math.sign(STACKS[i][0] - soon[0]) !== side ? 55 : 0) + rnd(18) + (onRock() && Math.hypot(c[0] - S.p.x, c[1] - S.p.z) < 55 ? 70 : 0) + 26 * vessels.filter(v => v.st === 'row' && v.t < 8 && Math.hypot(v.p.x - c[0], v.p.z - c[1]) < 12).length}));
  return all.sort((a, b) => a.d - b.d)[0].c;
}
const CREWS: Record<'board' | 'bows' | 'darts' | 'land', (wave: number) => RaiderType[]> = {
  board: w => (w > 2 ? ['husk', 'husk', 'shield'] : ['husk', 'husk']),
  bows: w => (w > 2 ? ['glint', 'husk'] : ['husk', 'husk']),
  darts: () => ['husk', 'husk'],
  land: w => (w < 1 ? ['husk', 'husk'] : w === 1 ? ['husk', 'sling', 'husk'] : w === 2 ? ['lob', 'sapper', 'lob'] : ['sapper', 'glint', 'lob'])
};
export function setOut(type: WaveType, side: number, wave = S.wave): Husk | undefined {
  if (type === 'galley') return void galley();
  // The last landing party makes for the beach below the harbour post.
  const ambush = type === 'landing' && wave === 3,
    [x0, z0] = ambush ? COVES[3] : cove(side),
    x = x0 + rnd(-3, 3),
    z = z0 + rnd(-2, 2),
    yaw = Math.atan2(-x, 100);
  if (type === 'fireship') {
    const v = launch('fire', 'burn', x, z, yaw);
    v.fire = V();
    fx.fire(v.fire, 0.55, 1e3);
    if (wave === 2) sayNext('Fire ships', 'Shoot the oil jars on board before they reach the ship.', () => vessels.some(q => q.kind === 'fire' && q.st === 'row'));
    return;
  }
  const errand: Errand = type === 'landing' ? 'land' : type === 'javelins' ? 'darts' : type === 'bowmen' || type === 'standard' ? 'bows' : 'board',
    v = launch('skiff', errand, x, z, yaw);
  v.oars = [[0, -1.2], [0, 0.25]];
  // Every other one goes round, so both sides need watching. While you stand on the Rock it is three out of four.
  // At the very end there is no time for it.
  if (errand === 'board') v.round = boarders++ % (onRock() ? 4 : 2) > 0 && S.clock < 250;
  board(v, 'husk', 'helm', 0, -2.75);
  for (const [u, w] of v.oars) board(v, 'husk', 'row', u, w);
  const crew = type === 'standard' ? (['husk', 'standard'] as RaiderType[]) : CREWS[errand as keyof typeof CREWS](Math.max(0, wave));
  let last: Husk | undefined;
  crew.forEach((kind, i) => {
    const h = board(v, kind, errand === 'board' ? 'board' : 'fight', [0.3, -0.34, 0.1][i], [1.5, 2.35, 3.0][i]);
    if (errand === 'board') {
      h.blade = 1;
      h.swg = -1;
      if (kind === 'husk' && wave > 0 && i === 0) Object.assign(h, {knife: true, hp: KNIFE.life, maxHP: KNIFE.life});
    }
    if (errand === 'darts') h.hill = true;
    if (ambush && kind !== 'sapper') h.ambush = kind === 'glint' ? V(94, 0, -86) : V(99, 0, -90);
    if (kind === 'sapper') {
      h.blade = 1;
      h.swg = -1;
    }
    if (kind === 'standard') h.st = 'sign';
    last = h;
  });
  if (type === 'standard') feed(SAY.signal);
  if (errand === 'land') {
    const free = BEACHES.filter(b => !vessels.some(q => q !== v && q.errand === 'land' && q.st !== 'gone' && Math.abs(q.aim[0] - b) < 6)),
      best = ambush ? BEACHES.at(-1)! : (free.length ? free : BEACHES).slice().sort((a, b) => Math.abs(a - x) - Math.abs(b - x) + rnd(-40, 40))[0];
    v.aim = [best, shore(best) + 0.4];
  }
  return last;
}
// Four scouts row in while you practise.
export function scouts() {
  for (const i of [1, 2]) {
    const [x, z] = COVES[i],
      v = launch('skiff', 'land', x * 0.8, z + 52 + i * 6, 0);
    v.oars = [[0, 0]];
    board(v, 'husk', 'helm', 0, -2.75);
    board(v, 'husk', 'row', 0, 0);
    if (i === 1) board(v, 'husk', 'fight', 0.2, 2.1);
    const b = BEACHES[i === 1 ? 1 : 3];
    v.aim = [b, shore(b) + 0.4];
    v.yaw = Math.atan2(b - v.p.x, v.aim[1] - v.p.z);
  }
}
function galley() {
  const [x, z] = COVES[4],
    v = launch('galley', 'galley', x, z, -1.9);
  board(v, 'husk', 'helm', 0, -12);
  for (const [i, u] of [-0.6, 0.6].entries()) board(v, 'husk', 'gun', u, 7.2 - i * 0.3);
  const chief = board(v, 'chief', 'fight', 0, 4.8);
  chief.duty = 'board';
  for (const [k, u, w] of [['shield', 0.9, 6], ['shield', -0.9, 6], ['husk', 0.8, 1.6], ['husk', -0.8, 1.2]] as [RaiderType, number, number][]) {
    const h = board(v, k, 'board', u, w);
    h.blade = 1;
    h.swg = -1;
  }
  for (const [k, u, w] of [['glint', 0.9, -4.4], ['lob', -0.9, -5], ['husk', 0.7, -7.4]] as [RaiderType, number, number][]) board(v, k, 'fight', u, w);
  drum = 0;
}
let drum = 0;

// ---------- rowing ----------
const slotU = (v: Vessel) => v.side * (beam(HULL.ship, slotW(v)) + v.hull.b + 0.28);
const slotW = (v: Vessel) => (v.kind === 'galley' ? 1.5 : [-5.2, 1.6, 8][v.slot]);
// Which side of her, as the sign of u, looks at a point.
const facingSide = (x: number, z: number) => (local(ship!, a1.set(x, 0, z), a1).x < 0 ? -1 : 1);
// A place along the ship that nobody else is after: on the side he comes from, or on the village's if he goes round.
function choose(v: Vessel) {
  v.side = v.round ? facingSide(ship!.p.x, 0) : facingSide(v.p.x, v.p.z);
  const busy = (n: number) => vessels.some(q => q !== v && (q.errand === 'board' || q.errand === 'galley') && ['row', 'tied'].includes(q.st) && q.side === v.side && (q.kind === 'galley' || q.slot === n) && q.t > 2);
  v.slot = [1, 0, 2].find(n => !busy(n)) ?? 1;
}
const deep = (x: number, z: number) => -height(x, z);
function steer(v: Vessel, x: number, z: number, most: number, dt: number) {
  let dx = x - v.p.x,
    dz = z - v.p.z;
  const l = Math.hypot(dx, dz) || 1;
  dx /= l;
  dz /= l;
  // Around rocks and shallows, unless he means to land.
  const s = Math.sin(v.yaw),
    c = Math.cos(v.yaw),
    ahead = v.hull.l + 7,
    bed = (a: number) => deep(v.p.x + Math.sin(a) * ahead, v.p.z + Math.cos(a) * ahead);
  if (!(v.errand === 'land' && l < 26) && bed(v.yaw) < 1.1) {
    const e = bed(v.yaw + 0.8) > bed(v.yaw - 0.8) ? 1 : -1;
    dx = Math.sin(v.yaw + e * 1.1);
    dz = Math.cos(v.yaw + e * 1.1);
  }
  // Off each other, and off the ship unless she is the goal.
  for (const q of vessels) {
    if (q === v || q.st === 'gone' || q.st === 'sinking') continue;
    const u = v.p.x - q.p.x,
      w = v.p.z - q.p.z,
      d = Math.hypot(u, w) || 1,
      room = q.kind === 'ship' ? (v.errand === 'board' || v.errand === 'burn' || v.errand === 'galley' ? 0 : 15) : v.hull.b + q.hull.b + (q.kind === 'galley' ? 7 : 3.4);
    if (d < room) {
      dx += (u / d) * (1.6 * (1 - d / room) + 0.4);
      dz += (w / d) * (1.6 * (1 - d / room) + 0.4);
    }
  }
  let want = Math.atan2(dx, dz) - v.yaw;
  want = Math.atan2(Math.sin(want), Math.cos(want));
  if (v.wild > 0) want = v.spin;
  v.yaw += clamp(want * 1.6, -0.75, 0.75) * dt * (v.kind === 'galley' ? 0.45 : 1) * clamp(v.v / 1.4, 0.35, 1);
  const goal = most * clamp(1.25 - Math.abs(want) * 0.7, 0.3, 1) * clamp(l / 4, 0.12, 1);
  v.v = lerp(v.v, goal, 1 - Math.exp(-dt * 0.9));
  v.p.x += s * v.v * dt;
  v.p.z += c * v.v * dt;
  return l;
}
function drift(v: Vessel, dt: number) {
  const grounded = deep(v.p.x, v.p.z) < v.hull.deep * 0.8;
  v.v *= Math.exp(-dt * 0.7);
  if (grounded) return;
  v.p.x += (Math.sin(v.yaw) * v.v + 0.75) * dt;
  v.p.z += (Math.cos(v.yaw) * v.v + 0.1 * Math.sin(v.t * 0.2 + v.slot)) * dt;
  v.yaw += 0.09 * Math.sin(v.stroke + v.t * 0.13) * dt;
  // Along the ship's side, not through it.
  local(ship!, v.p, a1);
  const over = beam(HULL.ship, clamp(a1.z, -HULL.ship.l, HULL.ship.l)) + v.hull.b - Math.abs(a1.x);
  if (Math.abs(a1.z) > HULL.ship.l || over <= 0) return;
  const push = Math.min(over, 1.5 * dt) * (a1.x < 0 ? -1 : 1);
  v.p.x += Math.cos(ship!.yaw) * push;
  v.p.z -= Math.sin(ship!.yaw) * push;
}
// Whoever is left takes the steering oar, then the oars.
function relieve(v: Vessel, men: Husk[]) {
  if (v.kind !== 'skiff') return;
  const hand = () => men.find(h => h.duty === 'fight' || h.duty === 'board') || null;
  if (!men.some(h => h.duty === 'helm')) {
    const h = hand() || (men.filter(q => q.duty === 'row').length > 1 ? men.find(q => q.duty === 'row')! : null);
    if (h) seat(Object.assign(h, {blade: 0, hill: false}), v, 'helm', 0, -2.75);
  } else if (!men.some(h => h.duty === 'row')) {
    const h = hand();
    if (h) seat(Object.assign(h, {blade: 0, hill: false}), v, 'row', v.oars[0][0], v.oars[0][1]);
  }
}
// Leave the ship's side: the rope is cut, or nobody is left to pull on it.
export function letGo(v: Vessel, by: Side | 'm' = 'e') {
  if (!v.hook) return;
  const p = v.hook.at.clone();
  v.hook = null;
  snd('metal', p, {g: 1.1, rank: by === 'p' ? 'key' : 'near'});
  fx.sparks(p, 7, [5, 3.8, 1.6], 0.35);
  for (const h of husks.L)
    if (h.duty === 'climb' && h.st !== 'dead' && h.rope === v) {
      h.boat = null;
      killHusk(h, V(Math.sin(ship!.yaw + (v.side * Math.PI) / 2) * 1.6, 0.4, Math.cos(ship!.yaw + (v.side * Math.PI) / 2) * 1.6), 'body', by);
    }
  v.st = 'loose';
  v.t = 0;
  v.throws++;
}
const onRock = () => !!S.mound && !S.dead && S.perch === ROCK;
// Tied up where the ship hides it from you, but not from the Rock.
function behind(v: Vessel) {
  const {x, z} = PERCHES[ROCK];
  return v.st === 'tied' && !onRock() && facingSide(S.p.x, S.p.z) !== v.side && facingSide(x, z) === v.side;
}
function throwHook(v: Vessel) {
  const man = aboard(v).find(h => h.duty === 'board' || h.duty === 'fight');
  if (!man) return;
  const w = slotW(v) + 0.4;
  v.hook = {u: v.side * (beam(HULL.ship, w) - 0.05), w, fly: 0, from: man.p.clone().setY(man.p.y + 1.4), at: man.p.clone(), cut: 0};
  snd('swish', man.p, {g: 1.2, rank: 'near'});
}
function moveHook(v: Vessel, dt: number) {
  const k = v.hook!;
  a1.set(k.u, rail(HULL.ship, k.w) + 0.12, k.w).applyMatrix4(ship!.m);
  if (k.fly < 1) {
    k.fly = Math.min(1, k.fly + dt / 0.75);
    k.at.lerpVectors(k.from, a1, k.fly);
    k.at.y += Math.sin(k.fly * Math.PI) * 1.9;
    if (k.fly === 1) {
      snd('metal', a1, {g: 0.9, rank: 'near'});
      snd('wood', a1, {g: 1.1, rank: 'near'});
      v.st = 'tied';
      v.t = 0;
      v.next = v.kind === 'galley' ? 2.6 : 1.6;
      if (!told && behind(v)) sayNext('They are boarding from the far side', 'Open the tower view and move to the Rock. From there you see that side.', () => (told = behind(v)));
    }
  } else k.at.copy(a1);
}
// Over the side by the rope, one after the other.
function climbOver(v: Vessel, dt: number) {
  const s = ship!,
    k = 1 - Math.exp(-dt * 1.5);
  a1.set(slotU(v), 0, slotW(v)).applyMatrix4(s.m);
  const x = v.p.x,
    z = v.p.z;
  v.p.x = lerp(x, a1.x, k);
  v.p.z = lerp(z, a1.z, k);
  const flip = Math.cos(v.yaw - s.yaw) < 0 ? Math.PI : 0,
    off = s.yaw + flip - v.yaw;
  v.yaw += Math.atan2(Math.sin(off), Math.cos(off)) * k;
  v.v = 0;
  if ((v.next -= dt) > 0 || Math.hypot(v.p.x - a1.x, v.p.z - a1.z) > 1.4) return;
  const men = aboard(v),
    h = men.find(q => q.duty === 'board') || (v.kind === 'skiff' ? men.find(q => q.duty === 'fight') || men.find(q => q.duty === 'row') || men[0] : null);
  if (!h) {
    if (v.kind === 'galley') return;
    letGo(v);
    v.st = 'adrift';
    v.t = 0;
    return;
  }
  v.next = BOAT.climb;
  Object.assign(h, {duty: 'climb', st: 'sea', climb: 0, rope: v, blade: 1, swg: -1, hill: false});
  local(s, h.p, a2);
  h.spot = a2.clone();
  h.boat = s;
  snd('wood', h.p, {g: 0.6, rank: 'far'});
}
function row(v: Vessel, dt: number) {
  const men = aboard(v),
    oars = men.filter(h => h.duty === 'row').length,
    power = v.kind === 'galley' ? 1 : v.kind === 'fire' ? 1 : oars / v.oars.length,
    helm = v.kind === 'fire' || men.some(h => h.duty === 'helm');
  if (v.kind !== 'fire' && !men.length) {
    letGo(v); // The last man may fall while the hook he threw is in the air.
    v.st = 'adrift';
    v.t = 0;
    return;
  }
  // Without a steersman she veers off until someone else takes the oar.
  if (!helm && v.wild <= 0) {
    v.wild = BOAT.veer;
    v.spin = (rnd() < 0.5 ? -1 : 1) * rnd(0.5, 0.9);
  }
  if (v.wild > 0 && (v.wild -= dt) <= 0) relieve(v, men);
  if (helm && !oars && v.kind === 'skiff') {
    if ((v.next -= dt) <= 0) {
      relieve(v, men);
      v.next = 3;
    }
  }
  const s = ship!,
    top = (v.kind === 'galley' ? BOAT.galley : v.kind === 'fire' ? BOAT.fire : BOAT.pace) * (0.25 + 0.75 * power);
  v.stroke += dt * (2.1 + 0.5 * power) * (oars || v.kind === 'galley' ? 1 : 0);
  if (S.over) {
    // It is decided: they turn away, and a hook in the air drops.
    v.hook = null;
    steer(v, v.p.x + (v.p.x - s.p.x), -300, top, dt);
    return;
  }
  if (v.errand === 'board' || v.errand === 'galley') {
    if (v.t < 0.1 || (!v.hook && Math.floor(v.t) % 6 === 0 && v.t % 1 < dt)) choose(v);
    // Alongside first, then in. A way round her bow or stern if she lies between.
    local(s, v.p, a1);
    const out = v.side * a1.x < HULL.ship.b * 0.6,
      end = a1.z < 0 ? -1 : 1,
      clear = Math.abs(a1.z) > HULL.ship.l + 3.5,
      near = Math.hypot(a1.x - slotU(v), a1.z - slotW(v));
    // First past her end on his own side, then across.
    if (out) deckAt(s, clear ? v.side * 12 : -v.side * Math.max(8, Math.abs(a1.x) * 0.5), end * (clear ? 20 : 23), a2);
    else deckAt(s, slotU(v) * (near > 16 ? 1.7 : 1), slotW(v), a2);
    steer(v, a2.x, a2.z, top, dt);
    if (v.hook) moveHook(v, dt);
    else if (near < (v.kind === 'galley' ? 11 : 9) && v.wild <= 0 && !out) throwHook(v);
  } else if (v.errand === 'burn') {
    // Straight at where she will be.
    const far = Math.hypot(s.p.x - v.p.x, s.p.z - v.p.z),
      then = wayOf(Math.min(300, S.clock + far / top)).p;
    steer(v, then[0], then[2], top, dt);
    local(s, v.p, a1);
    if (inside(s, a1.x * 0.72, a1.z * 0.9)) blow(v, 'e');
  } else if (v.errand === 'land') {
    if (steer(v, v.aim[0], v.aim[1], top, dt) < 3 || (Math.hypot(v.aim[0] - v.p.x, v.aim[1] - v.p.z) < 14 && deep(v.p.x + Math.sin(v.yaw) * v.hull.l, v.p.z + Math.cos(v.yaw) * v.hull.l) < -0.12)) ashore(v, men);
  } else {
    // Bows stay off, javelins circle close by. While you stand on the Rock, bows row round and keep the ship between you.
    const hide = v.errand === 'bows' && onRock(),
      ring = v.errand === 'darts' ? 15 : hide ? 22 : 30,
      b = Math.atan2(v.p.x - s.p.x, v.p.z - s.p.z),
      a = hide ? b - clamp(b, -0.5, 0.5) : b + (v.errand === 'darts' ? 0.42 : 0.06) * (v.stroke % 2 < 1 || v.errand === 'darts' ? 1 : -1);
    steer(v, s.p.x + Math.sin(a) * ring, s.p.z + Math.cos(a) * ring, v.errand === 'bows' && Math.hypot(v.p.x - s.p.x, v.p.z - s.p.z) < ring + 5 ? 1.2 : top, dt);
  }
}
// Everyone out, up the beach.
function ashore(v: Vessel, men: Husk[]) {
  v.st = 'beached';
  v.t = v.v = 0;
  snd('wood', v.p, {g: 1.2, rank: 'near'});
  snd('dirt', v.p, {g: 1.2, rank: 'near'});
  const archers = men.filter(h => h.ambush);
  if (archers.length) sayNext('Ambush at the harbour', 'Stop the archers on the eastern beach before they sink the ship.', () => archers.some(h => h.st !== 'dead'));
  men.forEach((h, i) => {
    const x = v.aim[0] + (i - men.length / 2) * 0.9,
      z = shore(x) + 1.6 + rnd(1.2);
    Object.assign(h, {boat: null, duty: undefined, name: undefined, st: 'run', f: null, rise: 0, gate: false, route: [], stage: 0, roam: 0});
    h.p.set(x, height(x, z), z);
    plan(h);
  });
}

// ---------- fire ----------
// A fire ship goes up, by your bolt or against the ship.
export function blow(v: Vessel, by: Side) {
  if (v.st === 'sinking' || v.st === 'gone') return;
  v.st = 'sinking';
  v.t = 0;
  if (v.fire) for (const f of fx.fires) if (f.o === v.fire) f.t = 0.3;
  const p = v.p.clone().setY(v.p.y + 0.8);
  burst(p, by);
  burst(p.clone().add(V(rnd(-1.2, 1.2), 0.5, rnd(-1.2, 1.2))), by);
  spray(p, 2.6);
  for (let i = 0; i < 6; i++) foam(p.x + (own() - 0.5) * 6, p.z + (own() - 0.5) * 6, 2 + own() * 2, 6, 1, 0.8);
  for (const q of vessels) {
    if (q === v || q.st === 'sinking' || q.st === 'gone') continue;
    const d = q.p.distanceTo(p);
    if (q.kind === 'fire' && d < 11) {
      q.t = 0;
      q.wild = 9;
      blow(q, by);
    } else if (q.kind === 'skiff' && d < 7.5) scuttle(q, by);
  }
  local(ship!, p, a1);
  const gap = Math.max(Math.abs(a1.x) - HULL.ship.b, Math.abs(a1.z) - HULL.ship.l);
  if (gap < 2.4) {
    damageConvoy(BOAT.blast, 'A fire ship exploded alongside. Shoot its oil jars while it is still offshore.');
    shake(S, 0.5);
    for (let i = 0; i < 3; i++) kindle(clamp(a1.x, -2.6, 2.6) * rnd(0.5, 1), clamp(a1.z + rnd(-3, 3), -7, 10));
    feed('A fire ship struck');
  }
}
// She fills and goes down, and everyone in her with her.
function scuttle(v: Vessel, by: Side) {
  if (v.hook) letGo(v, by);
  v.st = 'sinking';
  v.t = 0;
  for (const h of aboard(v)) killHusk(h, V(rnd(-3, 3), 3.4, rnd(-3, 3)), 'pot', by);
}
// The deck catches fire at [u, w].
export function kindle(u: number, w: number) {
  if (!ship || blazes.length >= 4 || blazes.some(b => Math.hypot(b.u - u, b.w - w) < 1.6)) return;
  const o = deckAt(ship, u, w).clone();
  fx.fire(o, 0.62, 60);
  blazes.push({u, w, life: 1, o, f: fx.fires.at(-1)!});
}
export function kindleAt(p: Vec) {
  if (!ship) return;
  local(ship, p, a1);
  if (inside(ship, a1.x * 0.9, a1.z * 0.95)) kindle(clamp(a1.x, -2.7, 2.7), clamp(a1.z, -7, 11));
}
function burning(dt: number) {
  for (const b of blazes) {
    deckAt(ship!, b.u, b.w, b.o);
    b.f.t = b.life > 0 ? 20 * b.life + 1.5 : 0;
    damageConvoy(DECK.fire * dt, 'The deck burned. Stop fire ships and fire archers before they get close.');
  }
  blazes = blazes.filter(b => b.life > 0);
}

// ---------- one step ----------
export function boats(dt: number) {
  if (!ship) return;
  const s = ship,
    lost = S.over && S.st <= 0;
  const x = s.p.x,
    y = s.p.y,
    z = s.p.z,
    to = wayOf(S.clock);
  if (!lost) s.p.set(to.p[0], y, to.p[2]);
  s.v = Math.hypot(s.p.x - x, s.p.z - z) / dt;
  s.yaw = to.yaw;
  s.low = lost ? Math.min(1, s.low + dt * 0.09) : lerp(s.low, 0.05 * (1 - S.st / 100), 1 - Math.exp(-dt));
  settle(s, dt);
  haul(s, s.p.x - x, s.p.y - y, s.p.z - z);
  wake(s, dt);
  STATION.set(s.p.x, s.p.y + 0.2, s.p.z);
  for (const v of vessels) {
    if (v === s) continue;
    v.t += dt;
    const [a, b, c] = [v.p.x, v.p.y, v.p.z];
    if (v.st === 'row') row(v, dt);
    else if (v.st === 'tied') {
      moveHook(v, dt);
      if (v.hook) climbOver(v, dt);
    } else if (v.st === 'loose') {
      // Pushed off and falling behind. Those still aboard try again, twice.
      const a = s.yaw + (v.side * Math.PI) / 2;
      v.p.x += Math.sin(a) * Math.max(0, 1.9 - v.t * 0.4) * dt;
      v.p.z += Math.cos(a) * Math.max(0, 1.9 - v.t * 0.4) * dt;
      if (v.t > BOAT.again) {
        const men = aboard(v);
        v.st = men.length > 1 && v.throws < 3 ? 'row' : 'adrift';
        v.t = 0.2;
        if (v.st === 'row') relieve(v, men);
      }
    } else if (v.st === 'adrift') {
      drift(v, dt);
      if (v.t > 38 + v.stroke) v.st = 'sinking';
    } else if (v.st === 'beached') {
      if (v.t > 40) v.st = 'gone';
    } else if (v.st === 'sinking') {
      v.low = Math.min(1, v.low + dt * (v.kind === 'fire' ? 0.42 : 0.24));
      if (v.low === 1) v.st = 'gone';
    }
    settle(v, dt);
    haul(v, v.p.x - a, v.p.y - b, v.p.z - c);
    wake(v, dt);
    if (v.fire) v.fire.set(0, 2.9, 2.2).applyMatrix4(v.m);
    if (v.kind === 'galley' && v.st !== 'gone') command(v, dt);
  }
  for (const v of vessels) if (v.st === 'gone') {
    dropStuck(v);
    for (const h of husks.L) if (h.boat === v) h.gone = 1;
  }
  vessels = vessels.filter(v => v.st !== 'gone');
  for (const list of [husks.L, husks.G, husks.V]) for (const h of list) if (h.boat && !h.gone) carry(h);
  burning(dt);
  sail(dt);
  shelter(dt);
}
// The drums and the ballista of the galley.
function command(v: Vessel, dt: number) {
  if (v.st === 'row' && Math.floor(v.stroke / 3.1416) !== drum) {
    drum = Math.floor(v.stroke / 3.1416);
    snd('thud', v.p, {g: 2.6, rank: 'near', d: Math.min(70, v.p.distanceTo(S.p))});
  }
  const men = aboard(v).filter(h => h.duty === 'gun');
  if (S.over || !men.length || (v.gun -= dt * (0.5 + 0.25 * men.length)) > 0) return;
  v.gun = BALLISTA.reload;
  const o = a1.set(0, v.hull.deck + 1.35, 9.8).applyMatrix4(v.m).clone(),
    near = towers.filter(w => w.grow >= 1 && Math.hypot(w.x - o.x, w.z - o.z) < BALLISTA.reach).sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0],
    aim = near && rnd() < 0.55 ? V(near.x, near.y + near.deck + 0.9, near.z) : !S.dead && rnd() < 0.5 ? S.p.clone().setY(S.p.y + 1.3) : V(STATION.x + rnd(-4, 4), STATION.y + 1.6, STATION.z);
  const d = lob(o, aim, 95);
  d.x += rnd(-0.014, 0.014);
  d.y += rnd(-0.01, 0.01);
  loose(o, d.normalize(), 95, {who: 'e', heavy: true, dmg: BALLISTA.damage, at: 'c'});
  snd('xbow', o, {g: 1.6, rank: 'near'});
}
// Foam at the bow, along the sides and behind.
function wake(v: Vessel, dt: number) {
  if (v.st === 'beached' || v.st === 'gone') return;
  if (v.st === 'sinking' && own() < dt * 9) foam(v.p.x + (own() - 0.5) * 3, v.p.z + (own() - 0.5) * v.hull.l, 0.8, 3, 1, 1);
  const {l, b} = v.hull;
  v.trail += (v.v + (v === ship ? 0.5 : 0)) * dt;
  const every = v.kind === 'skiff' || v.kind === 'fire' ? 0.75 : 1.1;
  while (v.trail > every) {
    v.trail -= every;
    const k = clamp(v.v / 3.6, 0.25, 1);
    for (const e of [-1, 1]) {
      a1.set(e * b * 0.75, 0, -l * 0.72).applyMatrix4(v.m);
      foam(a1.x, a1.z, 0.22 + b * 0.16, 3.2 + 2.4 * k, 0.42 + 0.34 * k, 1.9);
    }
    a1.set(0, 0, l * 0.9).applyMatrix4(v.m);
    foam(a1.x, a1.z, 0.3 + b * 0.25, 1.8, 0.5 + 0.5 * k, 1.1);
    a1.set(0, 0, -l * 1.05).applyMatrix4(v.m);
    if (own() < 0.6) foam(a1.x + (own() - 0.5) * b, a1.z + (own() - 0.5) * b, 0.3 + b * 0.26, 3.5 + 3 * k, 0.4 + 0.3 * k, 1.1);
  }
}
// Inside the beacons. Only the merchant ship and her surviving guards arrive at the quay.
export function moor(x: number, z: number) {
  const s = ship!;
  vessels = [s];
  blazes = [];
  clearFoam();
  s.p.set(x, 0, z);
  s.yaw = Math.PI / 2;
  s.roll = s.pitch = s.v = s.low = 0;
  matrix(s);
  STATION.copy(s.p);
  for (const h of allies) if (h.st !== 'dead') {
    standGuard(h, h.post, false);
    Object.assign(h, {foe: null, swg: -1, v: 0, cr: 0, aim: 0});
    husks.pose(h, 0);
  }
  return [...guests, ...sailors];
}

// ---------- people aboard ----------
// A step across the deck towards [u, w]. True once there.
function walk(h: Husk, u: number, w: number, most: number, dt: number) {
  const v = h.boat!,
    l = Math.hypot(u - h.u!, w - h.w!);
  if (l < 0.18) {
    pace(h, 0, dt);
    return true;
  }
  const way = Math.atan2(u - h.u!, w - h.w!);
  turn(h, way + v.yaw, dt, 4.5);
  pace(h, Math.min(most, l * 2 + 0.4), dt);
  const go = Math.min(l, h.v * dt);
  h.u! += Math.sin(way) * go;
  h.w! += Math.cos(way) * go;
  keepOn(h);
  return false;
}
// Stay on the deck, off what stands on it and off each other.
function keepOn(h: Husk) {
  const v = h.boat!;
  if (v.kind === 'ship') {
    for (const [a, b, r] of CLUTTER) {
      const x = h.u! - a,
        z = h.w! - b,
        d = Math.hypot(x, z) || 0.01,
        need = r + 0.32;
      if (d < need) {
        // Around, not just out.
        h.u! += (x / d + (z / d) * 0.6) * (need - d);
        h.w! += (z / d - (x / d) * 0.6) * (need - d);
      }
    }
    h.w = clamp(h.w!, CABIN + 0.35, 11.2);
  }
  for (const list of [husks.L, husks.G])
    for (const o of list) {
      if (o === h || o.boat !== v || o.st === 'dead' || o.gone || o.duty === 'climb') continue;
      const x = h.u! - o.u!,
        z = h.w! - o.w!,
        d = Math.hypot(x, z) || 0.01;
      if (d < 0.68) {
        h.u! += (x / d) * (0.68 - d) * 0.5;
        h.w! += (z / d) * (0.68 - d) * 0.5;
      }
    }
  const most = Math.max(0.05, beam(v.hull, h.w!) - 0.5);
  h.u = clamp(h.u!, -most, most);
}
// Close in and fight. The sword work is the one from the land.
function fight(h: Husk, foe: Husk, dt: number) {
  const d = Math.hypot(h.u! - foe.u!, h.w! - foe.w!);
  if (d > 1.5) {
    h.swg = -1;
    walk(h, foe.u!, foe.w!, h.knife ? KNIFE.pace * 0.7 : 3.1, dt);
    return;
  }
  duel(h, foe, dt);
  local(h.boat!, h.p, a1);
  h.u = a1.x;
  h.w = a1.z;
  keepOn(h);
}
const raiding = () => husks.L.filter(h => h.boat === ship && h.duty === 'raid' && h.st !== 'dead');
// A raider on the water, or on the ship's deck. shoot: how archers do it on land.
export function afloat(h: Husk, dt: number, shoot: (h: Husk, dt: number, mad: boolean) => void) {
  const v = h.boat!;
  if (h.duty === 'climb') {
    // Up the rope and over the rail.
    h.climb = (h.climb || 0) + dt / BOAT.climb;
    const k = Math.min(1, h.climb),
      side = Math.sign(h.spot.x) || 1,
      over = beam(HULL.ship, h.spot.z) - 0.1,
      e = k < 0.65 ? k / 0.65 : 1,
      f = sstep(0.65, 1, k);
    h.u = lerp(lerp(h.spot.x, side * over, e), side * (over - 1), f);
    h.w = h.spot.z;
    h.rise = lerp(lerp(h.spot.y - HULL.ship.deck, 0.85, e), 0, f);
    h.cr = Math.sin(k * Math.PI) * 0.8;
    turn(h, v.yaw - (side * Math.PI) / 2, dt, 6);
    pace(h, 0, dt);
    if (k === 1) {
      // A place at the cabin door that nobody else has.
      const taken = raiding().map(q => q.post);
      h.post = [0, 1, 2, 3, 4, 5].find(n => !taken.includes(n)) ?? 0;
      h.duty = 'raid';
      h.rise = 0;
      if (!S.over) feed(raiding().length < 2 ? 'Raiders on the ship' : 'Another raider on board');
    }
    return;
  }
  if (h.duty === 'raid') {
    if (S.over) return void pace(h, 0, dt);
    if (!h.foe || h.foe.st === 'dead' || h.foe.gone) {
      h.foe = null;
      let best = 1e9;
      for (const q of allies) {
        if (q.st === 'dead' || q.boat !== v) continue;
        const d = Math.hypot(q.u! - h.u!, q.w! - h.w!) + 6 * raiding().filter(o => o !== h && o.foe === q).length;
        if (d < best) {
          best = d;
          h.foe = q;
        }
      }
      // With everyone busy he makes for the cabin, where the passengers hide.
      if (best > 9) h.foe = null;
    }
    if (h.foe) {
      h.st = 'sea';
      h.blade = 1;
      fight(h, h.foe, dt);
      return;
    }
    const i = raiding().indexOf(h);
    if (walk(h, [0.9, 1.75, 0][h.post % 3], CABIN + 0.6 + 0.9 * Math.floor(h.post / 3), 3, dt)) {
      if (i === 0 && h.st !== 'sap') sayNext('Raiders at the cabin door', 'The passengers are inside. Shoot the raiders before they break in.', () => raiding().some(q => q.st === 'sap'));
      h.st = 'sap';
      h.blade = 0;
      turn(h, v.yaw + Math.PI, dt);
      if (i < DECK.looters) damageConvoy(dt * (DECK.loot + S.wave * DECK.wave),
        'Boarders broke into the cabin. Shoot the hooks before they climb aboard.');
      if (rnd() < dt * 2) snd('wood', h.p, {g: 0.6, rank: 'far'});
    } else h.st = 'sea';
    return;
  }
  pace(h, 0, dt);
  if (h.duty === 'row') {
    h.cr = 1.25;
    h.yaw = v.yaw + Math.PI;
    h.oar = v.st === 'row' ? v.stroke : 1.2;
    return;
  }
  h.look = 0;
  if (h.duty === 'fight' && h.type !== 'sapper' && h.type !== 'standard' && !S.over && v.st !== 'sinking' && Math.hypot(v.p.x - ship!.p.x, v.p.z - ship!.p.z) < 95) {
    h.roam = 99;
    h.tall = true;
    shoot(h, dt, false);
    return;
  }
  h.cr = lerp(h.cr, h.duty === 'helm' ? 0 : 0.55, 1 - Math.exp(-dt * 3));
  h.aim = lerp(h.aim, 0, 1 - Math.exp(-dt * 4));
  h.draw = 0;
  turn(h, v.yaw, dt, 4);
}
// The five guards of the ship: they meet whoever climbs aboard and hack at the ropes when nobody does.
export function deckhands(dt: number) {
  const on = raiding();
  for (const h of allies) {
    if (h.st === 'dead' || h.boat !== ship) continue;
    h.t += dt;
    h.stag = Math.max(0, h.stag - dt);
    if (h.foe && (h.foe.st === 'dead' || h.foe.gone)) h.foe = null;
    if (!h.foe) {
      let best = 14;
      for (const q of on) {
        const d = Math.hypot(q.u! - h.u!, q.w! - h.w!) + 5 * allies.filter(o => o.foe === q).length;
        if (d < best) {
          best = d;
          h.foe = q;
        }
      }
    }
    if (h.foe) fight(h, h.foe, dt);
    else {
      h.swg = Math.max(-1, h.swg);
      const [u, w] = STANDS[h.post],
        tied = vessels.filter(v => v.hook && v.st === 'tied').sort((a, b) => Math.hypot(a.hook!.u - h.u!, a.hook!.w - h.w!) - Math.hypot(b.hook!.u - h.u!, b.hook!.w - h.w!))[0];
      if (tied && !allies.some(o => o !== h && o.busy === tied && o.st !== 'dead') && !on.length) {
        h.busy = tied;
        if (walk(h, tied.hook!.u - tied.side * 0.75, tied.hook!.w, 2.8, dt)) {
          turn(h, ship!.yaw + (tied.side * Math.PI) / 2, dt, 5);
          h.swg = h.swg >= 0 ? h.swg + dt / 0.8 : 0;
          if (h.swg >= 1) {
            h.swg = 0;
            snd('wood', h.p, {g: 0.7, rank: 'far'});
          }
          if ((tied.hook!.cut += dt) > DECK.cut) {
            letGo(tied, 'm');
            h.swg = -1;
          }
        }
      } else {
        h.busy = null;
        h.swg = -1;
        if (walk(h, u, w, 1.8, dt)) turn(h, ship!.yaw + (u < 0 ? -1.57 : u > 0 ? 1.57 : 0) + Math.sin(h.t * 0.2 + h.post) * 0.4, dt);
      }
      h.cr = lerp(h.cr, 0, dt * 3);
      h.look = Math.sin(h.t * 0.5 + h.post * 2) * 0.4;
    }
    deckAt(ship!, h.u!, h.w!, h.p);
    husks.pose(h, dt);
  }
}
// Two sailors put out fires, and mend and bail when there are none.
function sail(dt: number) {
  sailors.forEach((h, i) => {
    h.t += dt;
    h.stag = Math.max(0, h.stag - dt);
    const b = blazes[i % Math.max(1, blazes.length)];
    if (b) {
      h.job = 'jar';
      const side = Math.sign(h.u! - b.u) || 1;
      // Beside the fire, but not inside the hatch or the mast, where he could never stand.
      let u = clamp(b.u + side * 1.05, -2.8, 2.8),
        w = b.w + 0.3 * i;
      for (const [x, z, r] of CLUTTER) {
        const d = Math.hypot(u - x, w - z) || 0.01,
          need = r + 0.45;
        if (d < need) {
          u = clamp(x + ((u - x) / d) * need, -2.8, 2.8);
          w = z + ((w - z) / d) * need;
        }
      }
      if (walk(h, u, w, 3.6, dt) || Math.hypot(h.u! - u, h.w! - w) < 0.4) {
        h.job = 'wash';
        turn(h, ship!.yaw + Math.atan2(b.u - h.u!, b.w - h.w!), dt, 5);
        b.life -= dt / DECK.douse;
        if (rnd() < dt * 7) fx.p(0, b.o.x, b.o.y + 0.4, b.o.z, rnd(-0.4, 0.4), rnd(1, 2), rnd(-0.4, 0.4), rnd(1, 2), 0.3, 1.5, 0.85, 0.88, 0.9, 0.4, {d: 0.6});
        if (b.life <= 0) snd('fire', b.o, {g: 0.5, rank: 'far'});
      }
    } else if (walk(h, h.spot.x, h.spot.z, 1.6, dt)) {
      h.job = i ? 'wash' : 'staff';
      turn(h, ship!.yaw + (i ? 1.57 : -0.4), dt);
    } else h.job = '';
    h.cr = lerp(h.cr, h.job === 'wash' ? 0.4 : 0, 1 - Math.exp(-dt * 4));
    deckAt(ship!, h.u!, h.w!, h.p);
    husks.pose(h, dt);
  });
}

// The passengers stand on deck while it is quiet. They shelter in the cabin while a boat is close.
function shelter(dt: number) {
  const s = ship!,
    near = !S.over && (raiding().length > 0 || blazes.length > 0 || vessels.some(v => v !== s && (v.st === 'row' || v.st === 'tied') && Math.hypot(v.p.x - s.p.x, v.p.z - s.p.z) < 48));
  alarm = near ? 5 : Math.max(0, alarm - (S.over ? 9 : 1) * dt);
  guests.forEach((h, i) => {
    h.t += dt;
    h.stag = Math.max(0, h.stag - dt);
    const [u, w] = alarm > 0 ? DOOR : [h.spot.x, h.spot.z],
      within = h.w! < CABIN;
    h.job = '';
    if (alarm > 0 && (within || Math.hypot(h.u! - u, h.w! - w) < 0.7)) {
      // Through the door and to a place of his own inside, where the walls hide him.
      const l = Math.hypot(h.u! - INSIDE[i], h.w! + 10.2);
      if (l > 0.1) {
        const go = Math.min(1, (2.4 * dt) / l);
        h.u = lerp(h.u!, INSIDE[i], go);
        h.w = lerp(h.w!, -10.2, go);
        turn(h, s.yaw + Math.PI, dt, 6);
      }
      pace(h, l > 0.1 ? 2 : 0, dt);
    } else if (within) {
      const go = Math.min(1, (1.8 * dt) / Math.max(0.01, Math.hypot(h.u! - DOOR[0], h.w! - DOOR[1])));
      h.u = lerp(h.u!, DOOR[0], go);
      h.w = lerp(h.w!, DOOR[1], go);
      turn(h, s.yaw, dt, 6);
      pace(h, 1.6, dt);
    } else if (walk(h, u, w, alarm > 0 ? 3.4 : 1.4, dt)) {
      h.job = GUESTS[i][6];
      turn(h, s.yaw + h.spot.y, dt, 3);
    }
    h.cr = lerp(h.cr, alarm > 0 ? 0.35 : 0, 1 - Math.exp(-dt * 4));
    deckAt(s, h.u!, h.w!, h.p);
    husks.pose(h, dt);
  });
}
const DOOR: XZ = [0.9, CABIN + 0.4];
const INSIDE = [-1.4, -0.9, -0.4, 0.1, 0.6, 1.1];

// ---------- what a bolt meets ----------
const o2 = V();
const d2 = V();
// Into the frame of a hull: its sides stop a bolt, and so does the deck for one that comes from above.
function meetHull(v: Vessel, o: Vec, d: Vec, max: number): number | null {
  const {l, b, deck, rail: top, deep: low} = v.hull;
  o2.copy(o).applyMatrix4(v.inv);
  d2.copy(d).transformDirection(v.inv);
  const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): [number, number, number] | null => {
    let a = 0,
      e = max,
      axis = -1;
    for (const [i, lo, hi] of [[0, x0, x1], [1, y0, y1], [2, z0, z1]]) {
      const p = o2.getComponent(i),
        q = d2.getComponent(i);
      if (Math.abs(q) < 1e-9) {
        if (p < lo || p > hi) return null;
        continue;
      }
      const s = (lo - p) / q,
        t = (hi - p) / q,
        n = Math.min(s, t);
      if (n > a) {
        a = n;
        axis = i;
      }
      e = Math.min(e, Math.max(s, t));
    }
    return a <= e ? [a, e, axis] : null;
  };
  let best: number | null = null;
  const take = (t: number) => {
    if (t >= 0 && t <= max && (best === null || t < best)) best = t;
  };
  // Three lengths, narrower towards the ends.
  for (const [z0, z1] of [[-l * 0.94, -l * 0.62], [-l * 0.62, l * 0.62], [l * 0.62, l * 0.94]]) {
    const wide = Math.max(b * 0.3, beam(v.hull, (Math.abs(z0) > Math.abs(z1) ? z0 : z1) * 0.93)),
      q = slab(-wide, wide, -low, top, z0, z1);
    if (!q) continue;
    if (q[2] === 1 || q[2] === -1) {
      const t = (deck - o2.y) / d2.y;
      take(d2.y < 0 && t >= q[0] && t <= q[1] ? t : q[1]);
    } else take(q[0]);
  }
  if (v.kind === 'ship') {
    const q = slab(-2.2, 2.2, deck, deck + 2, -11.9, CABIN + 0.1);
    if (q) take(q[0]);
    const m = slab(-0.25, 0.25, deck, deck + 2.7, 0.95, 1.45);
    if (m) take(m[0]);
  }
  return best;
}
export function meetVessels(o: Vec, d: Vec, max: number, who: Side, accept: (t: number | null, part: 'wood', other: HitExtras) => void) {
  if (!ship) return;
  for (const v of vessels) {
    // A crew's own boat does not stop its arrows, and nobody else's does either.
    if (who === 'e' && v !== ship) continue;
    if (v.hook && who === 'p') accept(capsule(o, d, v.hook.at, v.hook.at, BOAT.hook), 'wood', {hook: v});
    a1.subVectors(v.p, o);
    const t = a1.dot(d);
    if (t < -v.hull.l || t > max + v.hull.l || a1.addScaledVector(d, -t).lengthSq() > (v.hull.l + 2) ** 2) continue;
    if (v.kind === 'fire' && v.st === 'row') {
      const j = capsule(o, d, a1.set(0, 0.75, -1.5).applyMatrix4(v.m), a2.set(0, 0.75, 1.1).applyMatrix4(v.m), 0.62);
      if (j !== null) accept(j, 'wood', {jar: v});
    }
    const q = meetHull(v, o, d, max);
    if (q !== null) accept(q, 'wood', {vessel: v, ...(v === ship && {convoy: true})});
  }
}

// ---------- drawing ----------
let models: Record<string, T.InstancedMesh> | null = null;
function makeModels() {
  const mat = hullMat({side: T.DoubleSide});
  const many = (k: keyof typeof MODELS, n: number) => {
    const m = new T.InstancedMesh(MADE.vessels?.[k] ?? indexed(MODELS[k]()), mat, n);
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    // See Hewn in hull.ts: one run of triangles up close, a shorter one from afar and in the water's mirror, the shortest for shadows.
    const g = m.geometry,
      lod = g.userData.lod as number[] | undefined;
    if (lod) {
      const all = (g.index ?? g.attributes.position).count;
      m.onBeforeShadow = () => g.setDrawRange(lod[1], all - lod[1]);
      m.onBeforeRender = (_r, _s, eye) => {
        const at = eye.matrixWorld.elements,
          to = m.instanceMatrix.array;
        let near = Infinity;
        for (let i = 0; i < m.count; i++) near = Math.min(near, Math.hypot(at[12] - to[i * 16 + 12], at[13] - to[i * 16 + 13], at[14] - to[i * 16 + 14]));
        // The scope brings a ship nearer: what counts is how large it looks.
        const far = eye.userData.tall || near / eye.projectionMatrix.elements[5] > (k === 'ship' || k === 'galley' ? 32 : 18);
        far ? g.setDrawRange(lod[0], all - lod[0]) : g.setDrawRange(0, lod[2]);
      };
    }
    return m;
  };
  models = {
    ship: many('ship', 1), galley: many('galley', 1), skiff: many('skiff', 40), skiff2: many('skiff2', 40), load: many('load', 10),
    oar: many('oar', 160), hook: many('hook', 12), rope: many('rope', 40)
  };
  makeFoam();
  makeRims();
  // Boats at their moorings are part of the still world. Find them there, to let them rise and fall.
  const m = new T.Matrix4(),
    p = V();
  scene.traverse(o => {
    const batch = o as T.BatchedMesh;
    if (!batch.isBatchedMesh) return;
    for (let i = 0; i < batch.instanceCount; i++) {
      p.setFromMatrixPosition(batch.getMatrixAt(i, m));
      const at = MOORED.findIndex(([x, z]) => Math.abs(p.x - x) + Math.abs(p.z - z) < 0.001 && Math.abs(p.y) < 0.001);
      if (at >= 0) moored.push({batch, i, at});
    }
  });
}
const moored: {batch: T.BatchedMesh; i: number; at: number}[] = [];
// Where the waterline of each kind ends, and half its beam there.
const LINES: Record<Kind, [l: number, b: number, reach: number]> = {ship: [11.7, 3.25, 1.15], galley: [14.6, 2.25, 0.95], skiff: [3.45, 0.86, 0.5], fire: [3.45, 0.86, 0.5]};
const oarAt = (v: Vessel, side: number, w: number, y: number, sweep: number, dip: number) => {
  // Out over the rail: the blade swings along the hull and dips at the end of each pull.
  Q.setFromEuler(E.set(0, side > 0 ? -sweep : Math.PI + sweep, -dip, 'YXZ'));
  return M.compose(a1.set(side * beam(v.hull, w) * 0.98, y, w), Q, ONE).premultiply(v.m);
};
// Skiffs are painted in two ways, in turn.
const paints = new WeakMap<Vessel, number>();
let painted = 0;
const paintOf = (v: Vessel) => paints.get(v) ?? (paints.set(v, painted++ % 2), paints.get(v)!);
export function drawBoats() {
  if (!models || !ship) return;
  for (const k in models) models[k].count = 0;
  let rims = 0;
  MOORED.forEach(([x, z, ry, l]) => rimAt(rims++, x, z, ry, l * 0.97, l * 0.29, 0.45, 0.7));
  for (const {batch, i, at} of moored) {
    const [x, z, ry] = MOORED[at],
      t = U.time.value * 0.8 + at * 2.1;
    batch.setMatrixAt(i, M.compose(a1.set(x, swell(x, z, U.time.value) * 0.35, z), Q.setFromEuler(E.set(0.008 * Math.sin(t * 0.7), ry, 0.022 * Math.sin(t), 'YXZ')), ONE));
  }
  const put = (k: string, m: T.Matrix4) => {
    const q = models![k];
    if (q.count < q.instanceMatrix.count) q.setMatrixAt(q.count++, m);
  };
  for (const v of vessels) {
    if (v.st !== 'gone' && v.st !== 'beached') {
      const [l, b, reach] = LINES[v.kind];
      rimAt(rims++, v.p.x, v.p.z, v.yaw, l, b, reach, 0.85);
    }
    if (v.kind === 'fire') {
      put('skiff', v.m);
      if (v.st === 'row') put('load', v.m);
      continue;
    }
    put(v.kind === 'skiff' && paintOf(v) ? 'skiff2' : v.kind, v.m);
    if (v.kind === 'ship') continue;
    const pull = Math.cos(v.stroke),
      wet = Math.sin(v.stroke) > 0,
      idle = v.st !== 'row';
    const blade = (side: number, w: number, y: number, long: number, busy: boolean) => {
      const sweep = busy ? 0.52 * pull : 0.9,
        dip = busy ? 0.16 + (wet ? 0.13 : -0.1) * Math.abs(Math.sin(v.stroke)) : 0.05;
      const m = oarAt(v, side, w, y, sweep, dip);
      if (long !== 1) m.scale(a2.set(long, 1, 1));
      put('oar', m);
      if (busy && wet && own() < 0.05) {
        a2.set(2.9, 0, 0).applyMatrix4(m);
        foam(a2.x, a2.z, 0.28, 1.6, 0.9, 1.2);
      }
    };
    if (v.kind === 'galley') for (let i = 0; i < 13; i++) for (const e of [-1, 1]) blade(e, -9.5 + i * 1.5, 1.05, 1.35, !idle);
    else {
      const men = aboard(v);
      for (const [, w] of v.oars) for (const e of [-1, 1]) blade(e, w - 0.35, 0.6, 1, !idle && men.some(h => h.duty === 'row' && Math.abs(h.w! - w) < 0.1));
      put('oar', oarAt(v, 1, -3.2, 0.72, 1.15, 0.42));
    }
    if (v.hook) {
      const p = v.hook.at,
        from = a2.set(0, v.hull.rail + 0.3, v.kind === 'galley' ? 3 : 2).applyMatrix4(v.m),
        l = a1.subVectors(p, from).length();
      put('hook', M.compose(p, Q.setFromUnitVectors(o2.set(0, 0, 1), a1.divideScalar(l || 1)), ONE));
      // Slack in the air, tight once it holds.
      const sag = v.st === 'tied' ? 0.04 : 0.5,
        n = 3;
      let last = from.clone();
      for (let i = 1; i <= n; i++) {
        const q = from.clone().lerp(p, i / n);
        q.y -= Math.sin((i / n) * Math.PI) * sag;
        d2.subVectors(q, last);
        const len = d2.length();
        put('rope', M.compose(last, Q.setFromUnitVectors(UP, d2.divideScalar(len || 1)), o2.set(1, len, 1)));
        last = q;
      }
    }
  }
  for (const k in models) upload(models[k]);
}
// Boats for the tactical map.
export const chart = () => vessels.filter(v => v !== ship && v.st !== 'gone' && v.st !== 'beached' && (v.kind === 'fire' ? v.st === 'row' : aboard(v).length > 0));
