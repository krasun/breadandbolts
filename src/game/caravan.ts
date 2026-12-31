import type * as T from 'three';
// What the round is about: the wagons, and the siege engines sent against them.
import {V} from '../core.ts';
import {GATES, SAY} from '../place.ts';
import {siege} from '../siege.ts';
import {STATION} from '../world.ts';
import {lob, loose} from './bolts.ts';
import {hurtTower} from './garrison.ts';
import {feed, sayNext} from './notices.ts';
import {husks} from './people.ts';
import {end} from './round.ts';
import {BALLISTA} from './rules.ts';
import {snd} from './sound.ts';
import {fx, scene} from './stage.ts';
import {S, later} from './state.ts';
import {burst} from './strikes.ts';
import type {RaiderType, Solid, Vec} from '../types.ts';
import type {Tower} from '../towers.ts';

export const assault = siege(scene, {
  recruit: (type: RaiderType, p: Vec) => husks.spawn(type, p),
  raiders: () => husks.L,
  breach,
  feed,
  snd,
  // Only onager stones come this way. The end screen names them if they brought towers down.
  hurtTower: (w: Tower, n: number) => {
    const stood = w.hp > 0;
    hurtTower(w, n);
    if (stood && w.hp <= 0) S.broken++;
  },
  alarm: (still: () => boolean) => sayNext('Onager in range', 'This catapult breaks towers. Shoot the men working it.', still),
  damageConvoy: n => damageConvoy(n, 'An onager hit the wagons. Shoot its crew before it reloads.'),
  // Two puffs come from turning wheels, two dozen from a stone landing.
  dust: (p: Vec, n?: number, s?: number) => {
    fx.dust(p, n, s);
    if (n === 2) fx.wheels(p, s!);
    else if (n === 24) fx.slam(p);
  },
  smoke: (p: Vec) => fx.bank(p),
  bolt: (o: T.Vector3, t: T.Vector3) => loose(o, lob(o, t, 95), 95, {who: 'e', heavy: true, dmg: BALLISTA.damage})
});
// The ground that engines take up. They move once a step, so it is worked out once a step.
let taken: Solid[] = [];
export const bulk = () => taken;
export function moveEngines(dt: number, towers: Tower[]) {
  assault.step(dt, towers);
  taken = assault.engines.flatMap(m => m.boxes);
}
export function clearEngines() {
  assault.reset();
  taken = [];
}
// The ram head reaches the wagons: oil and timber go up and the round is lost.
function breach(p: Vec) {
  if (S.over || S.st <= 0) return;
  damageConvoy(100, SAY.ram);
  const blast = (q: Vec) => burst(q, 'e');
  blast(p.clone().setY(p.y + 1.3));
  [
    [2, -1.8],
    [-4.6, 1.8],
    [5.2, 3.6]
  ].forEach(([x, z], i) => later(0.12 + i * 0.16, () => blast(V(STATION.x + x, STATION.y + 1.4, STATION.z + z))));
  fx.fire(STATION.clone(), 3.4, 40);
  end(false, SAY.ram);
}
export function damageConvoy(amount: number, cause: string) {
  // The life of the village is that of its people, see villagers.ts.
  if (GATES || S.over || S.st <= 0) return;
  S.st = Math.max(0, S.st - amount);
  if (!S.st) S.defeat = cause;
}
