// The shapes that several files share: people, towers, engines, shots and the state of the round.
// Only types live here, so nothing of this file reaches the game itself.
import type * as T from 'three';
import type {Tower} from './towers.ts';
import type {Pile} from './game/logs.ts';
import type {Duty,Vessel} from './game/boats.ts';

export type Vec = T.Vector3;
// A point on the ground, [x, z], or a point in space, [x, y, z].
export type XZ = [number, number];
export type XYZ = [number, number, number];
export type Range2 = [number, number];
// Switches are set to 0 and 1 as often as to true and false.
export type Flag = boolean | number;
export interface Point {
  x: number;
  y: number;
  z: number;
}
export type Height = (x: number, z: number) => number;
export type Uniforms = Record<string, T.IUniform>;
export type Geometry = T.BufferGeometry;
export type LitMesh = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;

// ---------- solid things ----------
// A circle {x,z,r}, or a box {x,z,hx,hz,ry} whose r, c and s are worked out from it.
export interface Solid {
  x: number;
  z: number;
  r: number;
  hx?: number;
  hz?: number;
  ry?: number;
  c?: number;
  s?: number;
  top?: number;
  rock?: Flag;
  hood?: Flag;
  pad?: Flag;
  mound?: Flag;
}
export type SolidShape = Omit<Solid, 'r'> & {r?: number};
export interface Circle {
  x: number;
  z: number;
  r: number;
  rock?: Flag;
}
export interface Obstacle extends Circle {
  tw?: Flag;
}
// Upright cylinders that stop bolts.
export interface Collider extends Circle {
  y0: number;
  y1: number;
  convoy?: Flag;
  stone?: Flag;
}

// ---------- people ----------
export type RaiderType =
  | 'husk'
  | 'lob'
  | 'shield'
  | 'sapper'
  | 'smoke'
  | 'glint'
  | 'sling'
  | 'chief'
  | 'standard';
export type EngineType = 'onager' | 'ballista' | 'ram';
export type WaveType = RaiderType | EngineType | 'wall' | 'hill' | 'knife' | 'stands' | BoatType;
// What rows out at the Crossing, see game/boats.ts.
export type BoatType = 'skiff' | 'bowmen' | 'javelins' | 'landing' | 'fireship' | 'galley';
export type Activity = 'run' | 'cover' | 'sap' | 'crew' | 'rank' | 'sign' | 'post' | 'sea' | 'dead';
// Who shot: the player, a guard or an enemy. Kills also come from the player's own bolt (x) and by hand (m).
export type Side = 'p' | 'g' | 'e';
export type Killer = Side | 'x' | 'm' | 'hunter' | 'arbalester';
export type BodyPart = 'head' | 'body' | 'arm' | 'leg';
export type HitPart =
  | BodyPart
  | 'shield'
  | 'cell'
  | 'bal'
  | 'cover'
  | 'player'
  | 'wall'
  | 'board'
  | 'wood'
  | 'ground'
  | 'water';
// One group of a wave: how many, what, how many seconds into the wave, and on which side.
export type Group = [count: number, type: WaveType, delay: number, side?: number];
export type Origin = 'west' | 'northwest' | 'northeast' | 'east';
// What a raider aims at: you, the caravan or a tower.
export type Aim = 'p' | 'c' | Tower;
export interface Foot {
  p: Vec;
  a: Vec;
  to: Vec;
  sw: number;
  q: number;
  pt: number;
}
export interface Nav {
  x: number;
  z: number;
  best: number;
  idle: number;
  way: XZ[] | null;
  tries: number;
  left: number;
}
export interface Husk {
  type: RaiderType;
  st: Activity;
  p: Vec;
  yaw: number;
  v: number;
  ph: number;
  hp: number;
  maxHP: number;
  cr: number;
  aim: number;
  t: number;
  tgt: Vec | null;
  // Thirteen joints, and where they were a step ago once he falls.
  pts: Vec[];
  old: Vec[] | null;
  stag: number;
  scale: number;
  fire: number;
  sp: number;
  lean: number;
  cell: boolean;
  wd: number;
  sk: number;
  id?: number;
  set?: number;
  gone?: Flag;
  // Pose
  f?: Foot[] | null;
  hy?: number;
  yr?: number;
  acc_?: number;
  ln?: number;
  look?: number;
  flinch?: number;
  sideHit?: number;
  lunge?: number;
  aimP?: number;
  draw?: number;
  bp?: number;
  hl?: number[];
  hr?: number[];
  rl?: number[];
  cellP?: Vec;
  shP?: Vec | null;
  muz?: Vec;
  // He fell on the mound by the mine.
  mound?: boolean;
  dt: number;
  fw: Vec;
  side: number;
  acc: number;
  still: number;
  gun: Vec;
  gv: Vec;
  gr: number;
  hit0: number;
  thump: number[];
  skid: number;
  ps?: number;
  // Hand to hand
  blade?: Flag;
  swg: number;
  blk?: number;
  cd: number;
  done?: Flag;
  foe?: Husk | null;
  // Finding the way
  route: Vec[];
  gate?: Flag;
  site?: Tower | null;
  sap?: Flag;
  stage?: number;
  stuck?: number;
  last?: Vec | null;
  av?: Map<Circle, number> | null;
  sx?: number;
  sz?: number;
  nav?: Nav;
  lane?: number;
  breakZ: number;
  spot: Vec;
  home: Vec[];
  fled?: boolean;
  spent?: boolean;
  won?: boolean;
  // Shooting back
  aimAt?: Aim | null;
  grudge?: boolean;
  scare: number;
  hide: number;
  dodge: number;
  slip?: boolean;
  stand?: boolean;
  tall?: boolean;
  roam: number;
  // On a wall of the arena: the bay, how far along it he is and wants to be, and how far behind its face.
  ledge?: {bay: number; u: number; to: number; out: number};
  wait: number;
  broken?: boolean;
  bow?: boolean;
  // Engine crews
  machine?: EngineType;
  dx: number;
  dz: number;
  haul?: Engine | null;
  place: number;
  // Romans
  yours?: boolean; // You killed him.
  guard?: Flag;
  ally?: Flag;
  post: number;
  tower?: Tower | null;
  slot?: number;
  way?: XZ[] | null;
  left?: Tower | null;
  seat?: Seat;
  hp0?: number;
  woman?: boolean;
  // A villager at the Mountain Gates: what his hands are busy with, and whether he is passing through a door.
  job?: string;
  name?: string;
  // A hillman throws javelins. prey: the villager a raider is after.
  hill?: boolean;
  // Fast and light, with nothing but a knife.
  knife?: boolean;
  prey?: Husk | null;
  // An archer who stands where he has a clear shot at the villagers.
  keen?: boolean;
  // Aboard a vessel at the Crossing: which, where on its deck, how high above it and as what.
  boat?: Vessel | null;
  u?: number;
  w?: number;
  rise?: number;
  duty?: Duty;
  ambush?: Vec;
  climb?: number;
  rope?: Vessel;
  oar?: number;
  busy?: Vessel | null;
  wet?: boolean;
}
// Everyone on the field: raiders and Romans.
export interface Actors {
  L: Husk[];
  G: Husk[];
  V?: Husk[];
}
export interface SeatInfo {
  name: string;
  face: number;
}
// One place in the defenders' roster, with its picture on the screen.
export interface Seat {
  r: HTMLElement;
  pic: HTMLCanvasElement;
  i: number;
  seat: SeatInfo;
  tint: number[];
  human: boolean;
  test: boolean;
  h: Husk | null;
  st: string;
  label: string;
  w: number;
  raw?: number;
  hurt?: number;
  dead?: Flag;
  painted?: boolean;
}

// ---------- siege engines ----------
export interface EngineModel {
  group: T.Group;
  arm: T.Object3D;
  wheels: T.Object3D[];
  // Boxes on the ground, [x, z, half width, half depth].
  room: [number, number, number, number][];
  dispose: () => void;
}
export interface Engine extends EngineModel {
  p: Vec;
  crew: Husk[];
  type: EngineType;
  route: XZ[];
  goal: XZ[];
  round: Circle;
  boxes: Solid[];
  pace: number;
  slots: XZ[];
  helpers: Husk[];
  wait: number;
  kick: number;
  face?: number;
  passed?: Engine;
  abandoned?: boolean;
  relieved?: boolean; // An onager gets one new crew.
  struck?: boolean;
  disabled?: boolean;
  call: number;
}

// ---------- shots ----------
// What a shot meets. Which fields are set depends on the part.
export interface Hit {
  t: number;
  part: HitPart;
  h?: Husk;
  seg?: number[];
  bal?: Ware;
  aim?: number;
  board?: boolean;
  tw?: Tower;
  engine?: Engine;
  convoy?: boolean;
  stone?: boolean;
  pile?: Pile;
  latch?: number;
  // Afloat: the hull it struck, a hook on the ship's rail, or the jars of a fire ship.
  vessel?: Vessel;
  hook?: Vessel;
  jar?: Vessel;
}
export type HitExtras = Partial<Omit<Hit, 't' | 'part'>>;
export type Accept = (t: number | null, part: HitPart, other?: HitExtras | null) => void;
export interface Shot {
  who: Side;
  p: Vec;
  v: Vec;
  d: Vec;
  t: number;
  pow: number;
  from: Tower | null;
  // Where the player's bolt set out.
  o?: Vec;
  x?: Flag;
  w?: Flag;
  fire?: boolean;
  heavy?: boolean;
  stone?: boolean;
  spear?: boolean;
  hunter?: boolean;
  dmg?: number;
  at?: Aim | null;
  dead?: Flag;
  hits?: boolean;
  hurt?: boolean;
  scored?: boolean;
  perfect?: boolean;
  unaided?: boolean;
  path?: Vec[];
  near?: Set<Husk>;
  pin?: Stuck | null;
  contact?: Vec;
}
export type ShotOptions = Pick<Shot, 'who'> & Partial<Shot>;
// A bolt that stays where it struck. In a body it keeps its place on that part.
export interface Stuck {
  p: Vec;
  d: Vec;
  m?: T.Matrix4;
  // On a hull m is its place aboard.
  on?: Vessel;
  tw?: Tower;
  h?: Husk;
  part?: HitPart;
  seg?: number[];
  o?: Vec;
  n?: Vec;
}
// A practice target: hanging kitchenware.
export interface Ware {
  k: number;
  o: Vec;
  len: number;
  amp: number;
  w: number;
  ph: number;
  r: number;
  p: Vec;
  up: number;
  a?: number;
  c?: number;
  dead?: Flag;
}
export interface Shard {
  m: T.Mesh;
  v: Vec;
  a: Vec;
  t: number;
  flat?: boolean;
  rest?: Flag;
  down?: Flag;
  settle?: number;
}

// ---------- the round ----------
// A foundation, with the tower on it, if any.
export interface Pad {
  x: number;
  z: number;
  p: Vec;
  e: HTMLElement & {k?: string};
  tw: Tower | null;
  ready?: number;
}
export interface Queued {
  at: number;
  wave: number;
  type: WaveType;
  side: number;
  from: Origin;
  group?: {shift: number | null} | null;
}
export type View = 'archer' | 'cmd';
export type Mode = 'load' | 'menu' | 'play' | 'pause' | 'end';
export type HitKind = '' | 'shield' | 'head' | 'pierced' | 'practice' | 'oil' | 'long' | 'down';
// The bolt that the bolt camera shows again.
export interface Ghost {
  who: Side;
  x?: Flag;
  p: Vec;
  v: Vec;
  t: number;
}
export interface Replay {
  h: Husk;
  pin?: Stuck | null;
  t: number;
  s: number;
  last: number;
  path: Vec[];
  len: number[];
  L: number;
  dur: number;
  fly: number;
  p: Vec;
  d: Vec;
  v: Vec;
  ghost: Ghost;
  to: Vec;
  look: Vec;
  ang: number;
  r: number;
}
export interface Fall {
  h: Husk;
  w: Tower | null;
  eye: Vec;
  yaw: number;
  q: T.Quaternion;
}
// How the player moves and how the camera answers.
export interface Motion {
  p: Vec;
  yaw: number;
  air: number;
  cr: number;
  foc: number;
  vx: number;
  vz: number;
  speed: number;
  lean: number;
  dip: number;
  dipV: number;
  mv: number;
  panX: number;
  panZ: number;
  rush: number;
  buffer: number;
  jumpBuffer: number;
  shake: number;
  jolt: number;
}
export interface Feel extends Motion {
  hits: number;
  chain: number;
  bestChain: number;
  ttl: number;
  reward: number;
  stop: number;
  slow: number;
  heat: number;
  danger: number;
  impact: number;
  noise: number;
  flash: number;
  wide: number;
  wideV: number;
}
export interface GameState extends Feel {
  mode: Mode;
  view: View;
  phase: 'bal' | 'war';
  ts: number;
  t: number;
  clock: number;
  pitch: number;
  vy: number;
  pose: number;
  at: Tower | null;
  // On the mound by the salt mine instead of the ledge.
  mound: boolean;
  perch?: number; // Which crag it is at the Mountain Gates.
  // Health: yours and the caravan's
  hp: number;
  st: number;
  dead: number;
  deadT: number;
  dark: number;
  hurt: number;
  fall: Fall | null;
  // The attack
  wave: number;
  rest: number;
  reinforce: number;
  tl: number;
  q: Queued[];
  sent: number;
  form: number;
  rally: number;
  trained?: boolean; // This round has no practice.
  broken: number; // Towers brought down by onagers.
  over: number;
  defeat?: string;
  bal: Ware[];
  // Your record
  kills: number;
  shots: number;
  heads: number;
  best: number;
  built: number;
  nextBuild: number;
  // The arbalest
  rel: number;
  want: boolean;
  kick: number;
  kv: number;
  gk: number;
  lx: number;
  ly: number;
  bob: number;
  last: Shot | null;
  onT: boolean;
  // Cameras
  ac: Replay | null;
  lastCam: number;
  sel: Pad | null;
  cx: number;
  cy: number;
  cz: number;
  czs: number;
  // Hints
  tut: number;
  coverUntil: number;
  // Seconds left of the opening, and of the arbalest coming up after it.
  intro: number;
  rise: number;
  raise: boolean;
  walk: number;
  winT: number;
  // Seconds left of the camera drawing back from what was lost, at the end of a lost round.
  lost: number;
  dirty?: Flag;
  manual?: Flag;
}

// ---------- modelling ----------
// How a part of a model is placed and painted. See Kit in core.ts.
export interface PartOptions {
  p?: number[];
  r?: number[];
  s?: number | number[];
  q?: T.Quaternion;
  c?: T.ColorRepresentation;
  ro?: number;
  m?: number;
  e?: number;
  w?: number;
  b?: number;
  r2?: number;
  open?: boolean;
  // Timber: which way the grain runs, where the shape does not tell.
  axis?: number[];
  // Pieces of the arbalest and the hands, see Fine in grip.ts: the stuff, and baked shade.
  id?: Stuff;
  ao?: number;
  edge?: number | boolean;
}
export type Stuff = 'wood' | 'steel' | 'brass' | 'bone' | 'cord' | 'leather' | 'skin' | 'nail' | 'feather' | 'wool';
export type Surface = (u: number, v: number) => number[];
export interface SoundOptions {
  g?: number;
  d?: number;
  pan?: number;
  wet?: number;
  power?: number;
  pitch?: number;
  rank?: 'far' | 'near' | 'key';
}
export type Snd = (name: string, p: Vec, o?: SoundOptions) => void;
