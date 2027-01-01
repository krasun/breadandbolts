// The rules of the game, as numbers. How hard a round is, who does how much damage and how long
// everything takes is set here. The attack itself, wave by wave, is in ../waves.js.
// Distances are metres, times seconds, speeds metres a second, angles radians.
import type {Group, RaiderType, WaveType, XZ} from '../types.ts';
import {ARENA, GATES, HOME, ISLANDS, SHIP} from '../place.ts';
import {WAVES} from '../waves.ts';

// ---------- the round ----------
// Keep the convoy, village or ship alive until ROUND. In Arena you must be alive yourself.
export const ROUND = 300;
// Practice lasts until the first wave. Four scouts are already running in meanwhile.
export const TRAINING = WAVES[0]?.[0] ?? 0;
// After this many rounds that lasted past practice, a player's rounds open with the first wave.
export const TRAINED = 2;
// When a wave starts. Without practice the first comes at once, and the rest spread out to fill the round.
export const startOf = (wave: number, trained?: boolean) =>
  trained ? ((WAVES[wave][0] - TRAINING) * ROUND) / (ROUND - TRAINING) : WAVES[wave][0];
// A wave sets out this long before its start, so that everyone reaches the aqueduct on time.
export const NOTICE = 55;
// The prompt to build a tower comes this long into practice, and leaves with the second wave.
export const PROMPT = 12;
// Between waves the caravan and the towers left standing recover a little.
export const RELIEF = {caravan: 28, tower: 15};

// ---------- you ----------
export const G = 9.8;
export const BOLTS = 100; // For the whole round.
export const SPEED = 112; // A bolt as it leaves the arbalest.
export const RELOAD = 1.8;
export const OWN_BOLT = SHIP ? 4 : 8; // What the caravan loses when you hit a wagon.
export const OWN_SOUL = 10; // What the ship loses when you hit one of the people on her.
// The opening of a round in seconds: close to what you protect, back to your place, and the arbalest coming up.
// Time spent reading the mission on the loading screen counts towards the first, down to a short look.
export const INTRO = {hold: 3.4, look: 1.3, fly: SHIP ? 3.4 : 2.8, rise: 0.75};
// A lost round's last look in real seconds, and how fast the world runs meanwhile.
export const LOSS = {look: 2.8, pace: 0.3};
export const RESPAWN = 5; // Down for this long, then you choose a post.

// ---------- towers ----------
// Foundations. The first two start with old watchtowers.
// The Mountain Gates have fewer.
export const PADS: XZ[] = ARENA || HOME ? [] : SHIP
  ? [[-3, -74], [24, -75], [-32, -71], [54, -72], [-58, -73], [82, -79], [104, -93], ...ISLANDS]
  : GATES
  ? [[-13, -75], [15, -74], [-27, -67], [-13, -98], [18, -101]]
  : [
      [-13, -75],
      [15, -74],
      [10, -91],
      [-27, -67],
      [27, -71],
      [-13, -98],
      [18, -101]
    ];
// Towers you may build during practice, and the wait between new ones after it.
export const EARLY = 1;
export const BUILD_GAP = 7;
// A foundation is free again this long after its tower fell.
export const REBUILD = 32;
// What each hit takes off a tower's life. A fire arrow also sets it alight.
export const TOWER_HIT = {bolt: 7, stone: 4, fire: 14, heavy: 20, sapper: 24};
export const CRITICAL = 0.35;
export const BURN = {time: 5, rate: 3};
// What repairs can bring a tall tower back to, which is also what a new one starts with.
export const REPAIRED = 100;
// Crews: bolt speed, how far off they may aim, and the least time between shots.
export const CREW_HIT = 0.45;
export const CREW = {men: 2, speed: 92, error: 0.016, reload: 5.4, extra: 1, range: 60, power: 1, life: REPAIRED};
// Left to themselves, crews shoot at an onager's operators first, unless a raider is this close to the tower.
export const CLOSE = 25;
// The low tower and its archers: three of them, who shoot more often than arbalesters, not as far, and a hit does
// this share of what a bolt does (power). life: what the tower can take.
export const ARCHER = {men: 3, speed: 58, error: 0.02, reload: 3.45, extra: 0.9, power: 0.5, range: 40, life: 150};
// What an archer's hit does to a raider's stride: the stumble in seconds, and the pace he keeps after it.
export const ARROW = {stag: 0.3, slow: 0.94};

// A massed garrison draws this party from wave III on. In Caravan wave III the specialists
// come later with an onager. Each entry gives [count, type, delay, side].
export const GARRISON: {towers: number; party: Group[]} = {
  towers: GATES ? 4 : 5,
  party: [
    [4, 'sapper', 10, 1],
    [4, 'lob', 13, -1],
    [2, 'glint', 16, 1],
    [4, 'husk', 20, -1],
    [3, 'husk', 5, 1]
  ]
};

// ---------- raiders ----------
export const ENGINES: WaveType[] = ['onager', 'ballista', 'ram'];
// These come whatever the crowd. Raiders still on their way in do not count towards it.
// However many are on their way, no more than this many raiders are alive at once at the Mountain Gates, for the
// sake of slower computers. The rest wait behind the rocks.
export const MOST = 84;
export const FREE: WaveType[] = [...ENGINES, 'chief', 'standard', 'wall', 'smoke', 'sapper'];
// What a shot does to you, how fast it flies, and how long the next one takes.
export const RAIDER_SHOT: Partial<Record<RaiderType, {damage: number; speed: number; reload: [number, number]}>> = {
  husk: {damage: 13, speed: 46, reload: [3, 5.4]},
  lob: {damage: 13, speed: 46, reload: [3, 5.4]},
  shield: {damage: 13, speed: 46, reload: [3, 5.4]},
  sapper: {damage: 13, speed: 46, reload: [3, 5.4]},
  smoke: {damage: 13, speed: 46, reload: [3, 5.4]},
  glint: {damage: 24, speed: 66, reload: [3, 5.4]},
  sling: {damage: 9, speed: 55, reload: [1, 1.5]},
  chief: {damage: 22, speed: 46, reload: [1.6, 2.6]}
};
// How far off raiders may aim at you in the first and the last wave, and at anything else.
// villager: at the people of the Mountain Gates.
export const RAIDER_ERROR = {first: 0.021, last: 0.0115, other: 0.028, villager: 0.017};
// Only this many raiders can damage the wagons at once, so a crowd cannot finish them in seconds.
// Each takes this much a second, and a little more every wave.
export const WRECKERS = 3;
export const WRECKING = {base: 0.45, wave: 0.1};
// What the caravan loses to one shot: an arrow, a ballista bolt, a fire arrow, an onager stone.
export const CARAVAN_HIT = {arrow: 0.5, heavy: 4, fire: 3};

// The ram: its pace on the last stretch with a full crew. Once its pushers are gone, raiders within
// RALLY metres retake it with a chance of WILLING, each time.
export const RAM = {pace: 3.1, rally: 40, willing: 0.6};
// Onagers and ballistas: seconds to the first shot and between shots, and how far they reach.
export const ONAGER = {setup: 8, reload: 12, reach: 140, tower: 40, caravan: 6};
// Once in its life an onager in place gets a new crew: at least `least` raiders within `rally` metres
// run over, `delay` seconds or more after the last operator is lost. They then set up afresh.
export const RELIEVE = {rally: 40, least: 2, delay: [4, 6] as [number, number]};

export const BALLISTA = {setup: 5, reload: 8, reach: 125, damage: 42};

// Someone you wounded drops what he was doing and shoots at you until he dies, from one place
// after another. Beyond REACH he comes closer first, and while you are down he goes back to the attack.
export const REACH = 190;
// Whoever shoots at you may reload on his feet (a share TALL of the time), and after ROAM seconds in
// one place, or right after his next shot if you nearly hit him, he runs to another place with a
// clear shot at you.
export const TALL = 0.6;
export const ROAM: [number, number] = [5, 10];
// Your bolt striking or passing within NEAR metres scares people, every time. Those with a bow or
// sling hide behind a ruin close by, or else drop where they are, and shoot at you for SCARE
// seconds after the last near miss. Everyone else swerves. Engine crews flinch but keep working.
export const NEAR = 5;
export const SCARE = 20;
export const SHOOTERS: RaiderType[] = ['husk', 'glint', 'sling', 'lob', 'chief'];

// Knife runners, only at the Mountain Gates: health, metres a second, and what a cut takes off a guard and
// off a villager. Others take 0.5 and 1.
export const KNIFE = {life: 0.5, pace: 6.6, guard: 0.25, villager: 0.5};

// ---------- the Crossing ----------
// Boats: metres a second for a skiff with all its rowers, a fire ship and the galley. veer: how long a boat runs wild
// without a steersman. climb: seconds from one man over the rail to the next. again: how long a boat that was cut loose
// falls back before it tries again. hook: how close a bolt has to pass. blast: what a fire ship takes off the ship.
export const BOAT = {pace: 4.3, fire: 2.7, galley: 3.5, veer: 6, climb: 2.1, again: 9, hook: 0.6, blast: 10};
// On the ship's deck: what each raider with nobody to fight takes from her a second, up to `looters` of them, and how
// much more every wave; what each fire takes; seconds to douse one, and to hack through a rope.
export const DECK = {loot: 0.27, wave: 0.05, looters: 3, fire: 0.25, douse: 4, cut: 5};

// ---------- wagon guards ----------
// Where the five stand, around the caravan.
export const POSTS: XZ[] = ARENA || HOME ? [] : [
  [-7.5, -8.5],
  [-2.5, -9.6],
  [3, -9.6],
  [8, -8.2],
  [0, -7.6]
];
