import type {Camera, Flight} from './stages.ts';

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
  // The same moment framed for a portrait film, where the picture is a third as wide for its height.
  tall?: Camera;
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
const wellTall: Camera = {from: [0.2, 2.1, -51.5], at: [4.3, 2, -61], fov: 62};
const water: Camera = {from: [-49, 1.8, -136], at: [-43, 3.5, -155], fov: 46};
const waterTall: Camera = {from: [-49, 1.8, -136], at: [-41.5, 3.5, -155], fov: 56};
export const RELEASE = 43.7;
export const shots: Shot[] = [
  {place: 'home', from: 0, to: 8, tick: 0, on: 0, camera: 'farm'},
  {place: 'home', from: 8, to: leave(0), tick: -180, on: 0, camera: 'gate'},

  {place: 'caravan', from: arrive(0), to: beat(-8), tick: 163, on: beat(-3), camera: {from: [-3, 1.7, -86], at: [4, 2.6, -108], fov: 42}, tall: {from: [-3, 1.7, -86], at: [3, 2.6, -108], fov: 44}},
  {place: 'caravan', from: beat(-8), to: leave(1), tick: 163, on: beat(-3)},

  {place: 'mountain-gates', from: arrive(1), to: beat(34), tick: -96, on: arrive(1), camera: {from: [0, 30, -10], at: [4, 0, -88], fov: 36}, tall: {from: [0, 30, -10], at: [3, 0, -88], fov: 46}},
  {place: 'mountain-gates', from: beat(34), to: beat(39), tick: 157, on: beat(48), camera: well, tall: wellTall},
  {place: 'mountain-gates', from: beat(39), to: beat(48), tick: 157, on: beat(48)},
  {place: 'mountain-gates', from: beat(48), to: leave(2), tick: 157, on: beat(48), camera: well, tall: wellTall},

  {place: 'ship', from: arrive(2), to: beat(66), tick: 170, on: beat(80), camera: {from: [20, 22, -100], at: [-34, 0, -150], fov: 42}, tall: {from: [20, 22, -100], at: [-30, 0, -152], fov: 54}},
  // One take: an archer on his boat, then across the water to the fire ship.
  {place: 'ship', from: beat(66), to: beat(80), tick: 170, on: beat(80)},
  {place: 'ship', from: beat(80), to: leave(3), tick: 170, on: beat(80), camera: water, tall: waterTall},

  {place: 'arena', from: arrive(3), to: beat(107), tick: 131, on: beat(116), camera: 'eagle'},
  {place: 'arena', from: beat(107), to: beat(118), tick: 131, on: beat(116)},
  {place: 'arena', from: beat(118), to: beat(122), tick: -52, on: beat(118), camera: {from: [20.5, 0.8, 12], at: [25, 1.6, -3], fov: 45}, tall: {from: [20.5, 0.8, 12], at: [30, 1.9, -1], fov: 60}},
  {place: 'arena', from: beat(122), to: leave(4), tick: 240, on: beat(128)},

  // The whole ending in one still frame: the house, the gatepost and the bolt.
  {place: 'home', from: arrive(4), to: LENGTH, tick: 600, on: RELEASE, camera: {from: [0.2, 3.75, 40.9], at: [2.45, 4.1, 34], fov: 46}, tall: {from: [-0.3, 3.75, 42], at: [3.5, 4.1, 32], fov: 56}}
];

// Where the camera of a shot stands at this second of the film. Null is the player's own view.
export function view(s: Shot, t: number, tall = false): Camera | Flight | null {
  const since = t - s.from;
  if (s.camera === 'eagle') return {flight: since, fov: tall ? 68 : 56};
  if (s.camera === 'gate') {
    // At the entrance the camera drifts a hand's breadth or two to the left, at one slow speed.
    const x = 0.3 - (0.6 * since) / (s.to - s.from);
    // A portrait picture holds both gateposts only from farther back.
    return tall ? {from: [x, 4.26, 46.2], at: [x - 2.5, 1.6, -23.5], fov: 62} : {from: [x, 4.26, 42.6], at: [5.5 + x, -1.83, -23.5], fov: 53};
  }
  if (s.camera === 'farm') {
    // One slow, straight pull back over the farm. It has all but settled when the cut comes.
    const u = Math.min(1, t / 7.9),
      // It starts far enough away to show the whole house.
      pull = 0.323 + 0.677 * u * u * (3 - 2 * u),
      r = 26.5 * (76 / 26.5) ** pull,
      a = Math.atan2(9, 67.05),
      eye = [9 - r * Math.sin(a), 18.66 + 22 * pull, -23.5 + r * Math.cos(a)],
      k = 0.36 * pull;
    return {
      from: eye as Camera['from'],
      at: [9 + (eye[0] - 9) * k, 3.8 - 1.6 * pull, -23.5 + (eye[2] + 23.5) * k],
      fov: tall ? 62 - 4 * pull : 32 + 10 * pull
    };
  }
  return (tall && s.tall) || s.camera || null;
}
