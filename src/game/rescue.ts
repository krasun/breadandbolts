// Inside the beacons the fight is over. Cut to the ship made fast to the village quay.
import {V, clamp, lerp, sstep, tinted} from '../core.ts';
import {SAY} from '../place.ts';
import {Timber} from '../wagons.ts';
import type {Husk} from '../types.ts';
import {moor} from './boats.ts';
import {clearBolts} from './bolts.ts';
import {cut} from './graphics.ts';
import {say} from './notices.ts';
import {husks} from './people.ts';
import {clearRaiders} from './raiders.ts';
import {snd} from './sound.ts';
import {cam, clearEffects, scene} from './stage.ts';
import {S, later, reduced} from './state.ts';

const X = 144, Y = 2.1, GATE = -108, END = -112;
const RAIL = -114.9, DECK = -118.5, TOP = 2.78;
const CLOSE = 6.6, SHUT = CLOSE + 1.1;
export const RESCUE = SHUT + 1.6;

// A wooden pier between the two traders at anchor. The leaves open towards the village.
function landing() {
  const k = new Timber(), dark = {c: 0x513522, m: 0}, brass = {c: 0xc89c54, m: 0.65}, iron = {c: 0x433934, m: 0.5};
  for (let i = 0; i < 88; i++)
    k.box(4.4, 0.19, 0.245, {p: [X, Y - 0.095, END + (i + 0.5) / 4], c: [0x936942, 0x865c39, 0x996f49][i % 3], m: 0});
  const doors = [-1, 1].map(side => {
    const x = X + side * 2;
    k.box(0.26, 0.32, 22, {p: [x, Y - 0.35, -101], ...dark});
    for (let i = 0; i < 8; i++) {
      const z = END + 0.5 + i * 3;
      k.cyl(0.16, 0.2, 5, {p: [x, Y - 2, z], ...dark}, 8);
      k.cyl(0.17, 0.17, 0.09, {p: [x, Y + 0.37, z], ...iron}, 8);
    }
    k.box(0.39, 3.1, 0.42, {p: [X + side * 1.4, Y + 1.49, GATE], ...dark, b: 0.03});
    k.box(0.5, 0.12, 0.54, {p: [X + side * 1.4, Y + 3, GATE], ...brass});
    for (let j = 0; j < 3; j++)
      k.box(0.2, 2.35, 0.18, {p: [X + side * (1.7 + j * 0.21), Y + 1.14, GATE], ...dark});
    const door = new Timber();
    for (let j = 0; j < 6; j++)
      door.box(0.196, 2.42, 0.12, {p: [-side * (j + 0.5) * 0.2, 1.25, 0], c: j % 2 ? 0x85432b : 0x904c2e, m: 0, b: 0.012});
    for (const y of [0.3, 1.25, 2.2]) {
      door.box(1.18, 0.14, 0.18, {p: [-side * 0.6, y, 0], ...iron});
      for (const d of [0.12, 0.6, 1.08]) door.ball(0.042, {p: [-side * d, y, -0.09], ...brass}, 6);
    }
    const leaf = door.mesh(tinted());
    leaf.position.set(X + side * 1.2, Y, GATE);
    scene.add(leaf);
    return {leaf, side};
  });
  scene.add(k.mesh(tinted()));
  // Two slopes meet above the rail. The same profile carries the passengers' feet.
  const plank = new Timber();
  for (const [z, y, end, top] of [[DECK, 1.75, RAIL, TOP], [RAIL, TOP, END + 0.4, Y]]) {
    const angle = -Math.atan2(top - y, end - z);
    for (let i = -3; i <= 3; i++)
      plank.box(0.275, 0.13, Math.hypot(end - z, top - y), {
        p: [X + i * 0.28, (top + y) / 2 - 0.065, (end + z) / 2], r: [angle, 0, 0], c: i % 2 ? 0xaf8051 : 0x996b41, m: 0
      });
  }
  const ramp = plank.mesh(tinted());
  scene.add(ramp);
  return {doors, ramp};
}

let pier: ReturnType<typeof landing> | undefined;
let people: Husk[] = [], guards: Husk[] = [];
let ashore = 0;
export function resetQuay() {
  pier ??= landing();
  pier.ramp.visible = false;
  for (const {side, leaf} of pier.doors) leaf.rotation.y = side * Math.PI / 2;
  if (S.winT) document.body.classList.remove('cine', 'intro');
  people = [];
  guards = [];
}

export function rescue() {
  clearRaiders();
  clearBolts();
  clearEffects();
  people = moor(X + 5, DECK);
  pier!.ramp.visible = true;
  for (const h of people) Object.assign(h, {boat: null, duty: 'quay', job: '', cr: 0, f: null, yaw: 0});
  guards = pier!.doors.map(({side}) => {
    const h = husks.guard(V(X + side * 1.65, Y, GATE + 1.25));
    Object.assign(h, {ally: 1, duty: 'quay', f: null});
    return h;
  });
  S.winT = S.t;
  S.foc = S.shake = S.hurt = S.dark = S.slow = S.rush = S.jolt = S.reward = 0;
  document.body.classList.add('cine', 'intro');
  cut();
  ashore = 0;
  say('At the village quay', RESCUE);
  later(SHUT, () => {
    snd('wood', V(X, Y + 1, GATE), {rank: 'key', g: 1.5});
    say(SAY.safe, RESCUE, '', 'All eight are ashore.');
  });
}

export function disembark(dt: number) {
  const t = S.t - S.winT, shut = sstep(CLOSE, SHUT, t);
  // Two staggered files. The sailors come last. Leave room beyond the doors for them to swing shut.
  people.forEach((h, i) => {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
    const start = RAIL - 0.5 - row * 1.35 - (i % 2) * 0.35;
    const z = Math.min(start + t * 2.25, GATE + 10 - row * 1.55);
    const y = z < RAIL ? lerp(1.75, TOP, clamp((z - DECK) / (RAIL - DECK))) : lerp(TOP, Y, clamp((z - RAIL) / (END + 0.4 - RAIL)));
    h.p.set(X + side * (0.44 + 0.28 * sstep(GATE + 2, GATE + 5, z)), y, z);
    h.v = 2.25 * clamp((GATE + 10 - row * 1.55 - z) * 2);
    h.t += dt;
    husks.pose(h, dt);
  });
  const through = people.reduce((n, h) => n + Number(h.p.z > GATE + 0.3), 0);
  if (through > ashore) {
    ashore = through;
    say('At the village quay', RESCUE, '', ashore + ' of ' + people.length + ' ashore');
  }
  pier!.doors.forEach(({leaf, side}, i) => {
    const h = guards[i], angle = (1 - shut) * Math.PI / 2;
    leaf.rotation.y = side * angle;
    h.p.set(X + side * (1.2 - 0.7 * Math.cos(angle) + 0.48 * Math.sin(angle)), Y, GATE + 0.7 * Math.sin(angle) + 0.48 * Math.cos(angle));
    h.yaw = Math.PI + side * angle;
    h.v = 1.6 * Math.sin(Math.PI * shut);
    h.t += dt;
    husks.pose(h, dt);
  });
  const k = reduced.matches ? 0.5 : sstep(0, SHUT, t);
  const narrow = clamp(1.4 - cam.aspect);
  cam.position.set(X + 12 - k * 3 + narrow * 3, 8.5 - k * 2.5 + narrow * 3, -106 - k * 8);
  cam.lookAt(X, Y + 1, -113 + k * 7 + narrow * (4 * k - 1.5));
  cam.fov = 44 + 32 * narrow;
}
