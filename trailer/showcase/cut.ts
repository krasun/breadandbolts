import type {Camera} from './stages.ts';

// The edit of prototype 6. The music waits for a second of countryside, and its quiet part is drawn out a little, so the drums enter at 14.97 s and fall on a grid of 0.2 s, in phrases of 3.2 s with hits on
// 0, 4, 7, 10 and 12. Cuts, explosions and bolts sit on those hits.
export const beat = (n: number) => 14.97 + 0.2 * n;
export const LENGTH = 45.4;
export interface Shot {
  place: 'home' | 'caravan' | 'mountain-gates' | 'ship' | 'arena';
  from: number;
  to: number;
  // The tick of the script in stages.ts that must fall on this second of the film.
  tick: number;
  on: number;
  // Without a camera the player looks down his arbalest, with the whole interface.
  camera?: Camera | 'farm' | 'gate' | 'eagle';
}
// Each map fades in over the last shot of a place and out over the first one of the next.
export const maps = [10.97, beat(14), beat(55), beat(87), beat(132)];
export const BLEND = [0.5, 1.1] as const;
export const MAP = 1.7;
// Over the first shot: a faint map with only Home lit, while the camera pulls back from the house.
export const INTRO = [0.3, 4.3] as const;
// Two lines of the old legionary, from the recordings in trailer/sound: the seconds to use of each and when it is heard.
export const voices = [
  // "Raiders are coming", over the quiet desert before the first shot.
  {file: 'story.f32', from: 13.6, to: 15.6, at: 12.25, gain: 3.2},
  // "Hold the line!", from the air over the arena.
  {file: 'orders.f32', from: 2.78, to: 3.95, at: 34.5, gain: 3.4}
];
// Every battle is already under way when its map clears: this many ticks run before the script starts to count.
export const LEAD = {home: 0, caravan: 60, 'mountain-gates': 100, ship: 110, arena: 195};
const leave = (i: number) => maps[i] + BLEND[1],
  arrive = (i: number) => maps[i] + BLEND[0];

const well: Camera = {from: [0.2, 2.1, -51.5], at: [5.4, 1.5, -61], fov: 48};
const water: Camera = {from: [-49, 1.8, -136], at: [-43, 3.5, -155], fov: 46};
export const RELEASE = 43.7;
export const shots: Shot[] = [
  {place: 'home', from: 0, to: 8, tick: 0, on: 0, camera: 'farm'},
  {place: 'home', from: 8, to: leave(0), tick: -180, on: 0, camera: 'gate'},

  {place: 'caravan', from: arrive(0), to: beat(-8), tick: 163, on: beat(-3), camera: {from: [-3, 1.7, -86], at: [4, 2.6, -108], fov: 42}},
  {place: 'caravan', from: beat(-8), to: leave(1), tick: 163, on: beat(-3)},

  {place: 'mountain-gates', from: arrive(1), to: beat(34), tick: -96, on: arrive(1), camera: {from: [0, 30, -10], at: [4, 0, -88], fov: 36}},
  {place: 'mountain-gates', from: beat(34), to: beat(39), tick: 157, on: beat(48), camera: well},
  {place: 'mountain-gates', from: beat(39), to: beat(48), tick: 157, on: beat(48)},
  {place: 'mountain-gates', from: beat(48), to: leave(2), tick: 157, on: beat(48), camera: well},

  {place: 'ship', from: arrive(2), to: beat(66), tick: 170, on: beat(80), camera: {from: [20, 22, -100], at: [-34, 0, -150], fov: 42}},
  // One take: an archer on his boat, then across the water to the fire ship.
  {place: 'ship', from: beat(66), to: beat(80), tick: 170, on: beat(80)},
  {place: 'ship', from: beat(80), to: leave(3), tick: 170, on: beat(80), camera: water},

  {place: 'arena', from: arrive(3), to: beat(107), tick: 131, on: beat(116), camera: 'eagle'},
  {place: 'arena', from: beat(107), to: beat(118), tick: 131, on: beat(116)},
  {place: 'arena', from: beat(118), to: beat(122), tick: -52, on: beat(118), camera: {from: [20.5, 0.8, 12], at: [25, 1.6, -3], fov: 45}},
  {place: 'arena', from: beat(122), to: leave(4), tick: 240, on: beat(128)},

  // The whole ending in one still frame: the house, the gatepost and the bolt.
  {place: 'home', from: arrive(4), to: LENGTH, tick: 600, on: RELEASE, camera: {from: [0.2, 3.75, 40.9], at: [2.45, 4.1, 34], fov: 46}}
];
