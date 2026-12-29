// What the pages of the trailer share: the filmed game, the map with the captions and the sound room.
type Vec3 = import('three').Vector3;
type Eagle = import('three').Object3D & {fly: (phase: number, strength: number, t: number) => void};
// A game sound: when, which, and how loud, where and how far off.
interface Heard {
  t: number;
  n: string;
  o: {g?: number; pan?: number; d?: number; wet?: number; power?: number; pitch?: number};
}
// One shot of the film. b holds its first and last beat; the rest is what a shot keeps for itself.
interface Scene {
  b: number[];
  pov?: number;
  hud?: number;
  i: number;
  setup(): void;
  tick?(t: number, i: number): void;
  ts?(t: number): number;
  cam(u: number, t: number): void;
  post?(u: number, t: number, length: number): void;
  at(k?: number, n?: number): void;
  veer(n: number): void;
  w: import('../src/towers.ts').Tower;
  pot: import('../src/types.ts').Ware;
  h: import('../src/types.ts').Husk;
  v: import('../src/types.ts').Husk[];
  r: import('../src/types.ts').Husk[];
  m: import('../src/types.ts').Engine;
  e: Eagle;
  l: [number, Vec3][];
  say: number;
  from: number;
  hit: number;
  dur: number;
  stone: Vec3;
  c: HTMLElement;
  x: number;
  y: number;
  px?: number;
  py: number;
  ring?: number;
  go: [number, () => number[], () => void][];
  k: number;
  t0: number;
}
interface Window {
  BEAT: number;
  MORE: number;
  VT: number;
  EV: Heard[];
  D: Record<string, Scene>;
  CUR: Scene;
  EAGLE?: Eagle;
  WORDS: [word: string, start: number, end: number, caption: number][];
  s: Float32Array[];
  reseed: () => void;
  CHECK: (name: string) => void;
  FILM: () => void;
  startShot: (name: string) => void;
  nextFrame: (draw: number | boolean) => Promise<void>;
  makeEagle: () => Eagle;
  paint: (t: number) => void;
  go: (heard: Heard[]) => Promise<Float32Array[]>;
}
declare let VT: number;
declare const EV: Window['EV'], D: Window['D'], CUR: Window['CUR'], WORDS: Window['WORDS'], s: Window['s'];
declare const reseed: Window['reseed'], CHECK: Window['CHECK'], FILM: Window['FILM'], startShot: Window['startShot'];
declare const nextFrame: Window['nextFrame'], makeEagle: Window['makeEagle'], paint: Window['paint'], go: Window['go'];
