import type * as T from 'three';
// Sounds with a place in the world, shouts and the eagles.
import {play} from '../audio.ts';
import {clamp, rnd} from '../core.ts';
import {STATION} from '../world.ts';
import {husks} from './people.ts';
import {ca, cam, cb, flock} from './stage.ts';
import {S, later} from './state.ts';
import type {Hit, Husk, SoundOptions} from '../types.ts';

// Not rnd: that one is seeded and lays out the scenery.
const eagleWait = () => 30 + 20 * Math.random();
let eagleIn = eagleWait();
// Every 30 to 50 seconds one of the circling eagles is heard, from where it flies.
export function eagles(rdt: number) {
  if ((eagleIn -= rdt) > 0) return;
  eagleIn = eagleWait();
  snd('eagle', flock.at[(Math.random() * flock.at.length) | 0], {wet: 0.3});
}
export const snd = (n: string, p: T.Vector3, o: SoundOptions = {}) => {
  ca.copy(p).sub(cam.position);
  const d = ca.length();
  play(n, {d, pan: clamp(ca.dot(cb.set(1, 0, 0).applyQuaternion(cam.quaternion)) / (d + 1), -1, 1), ...o});
};
// Cries of pain answer a hit the player sees: the bolt camera's impact, now and then another
// of his own hits, and his own wounds. Everyone else falls without one.
let cryAt = 0;
let orderAt = 0;
// Not rnd: a sound must not change the battle's dice.
export function cry(h: Husk, chance = 1) {
  if (chance < 1 && (S.t < cryAt || Math.random() > chance)) return;
  cryAt = S.t + 3 + 2 * Math.random();
  snd(Math.random() < 0.5 ? 'ow' : 'ugh', h.p, {g: 1.1, pitch: h.woman ? 1.22 : 1});
}
// The player's own voice when he is wounded, not at every hit of a volley.
let ownAt = 0;
export function groan() {
  if (S.t < ownAt) return;
  ownAt = S.t + 2.5;
  play('ow', {g: 0.9});
}
// Orders stay occasional, with quiet between.
export function order(name: string, p: T.Vector3, chance = 1) {
  if ((chance < 1 && S.t < orderAt) || rnd() > chance) return;
  orderAt = S.t + rnd(16, 26);
  snd(name, p, {g: 1.1});
}
// A man near the one you hit calls it out, just after the thud and any cry of pain.
export function protest(h: Husk) {
  later(0.45, () => {
    if (S.over) return;
    let by = h.st === 'dead' ? null : h,
      near = 1e9;
    for (const o of husks.G)
      if (o !== h && o.st !== 'dead') {
        const d = o.p.distanceTo(h.p);
        if (d < near) {
          near = d;
          by = o;
        }
      }
    order('friendly', by ? by.p : STATION);
  });
}
