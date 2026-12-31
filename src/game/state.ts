// What the whole game shares: the state of the round (S), the keys held down (K), timers and small page helpers.
import {V} from '../core.ts';
import {mobile} from '../light.ts';
import type {Flag, GameState} from '../types.ts';
import {BOLTS} from './rules.ts';

export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// Elements of index.html that are more than plain boxes.
interface Elements {
  c: HTMLCanvasElement;
  map: HTMLCanvasElement;
  gfx: HTMLSelectElement;
  sens: HTMLInputElement;
  vol: HTMLInputElement;
  music: HTMLInputElement;
  full: HTMLInputElement;
  buzz: HTMLInputElement;
  shoot: HTMLButtonElement;
  soundtrack: HTMLAudioElement;
  contributions: HTMLTableElement;
}
export const $ = <I extends string>(i: I) => document.getElementById(i) as I extends keyof Elements ? Elements[I] : HTMLElement;
export const TEST = location.hash.includes('test');
export {mobile};
export let touching = mobile;
document.body.classList.toggle('touch', touching);
addEventListener(
  'pointerdown',
  e => {
    touching = e.pointerType !== 'mouse';
    document.body.classList.toggle('touch', touching);
  },
  true
);
export const remaining = () => Math.max(0, BOLTS - S.shots);
export const S: GameState = {
  mode: 'load',
  view: 'archer',
  ts: 1,
  t: 0,
  clock: 0,
  yaw: 0,
  pitch: -0.2,
  p: V(),
  vy: 0,
  air: 0,
  pose: 0,
  cr: 0,
  at: null,
  intro: 0,
  rise: 0,
  mound: false
} as Partial<GameState> as GameState;
export const K: Record<string, Flag> = {};
export const LT: {t: number; f: () => void}[] = [];
export const later = (t: number, f: () => void) => LT.push({t, f});
export function runTimers(dt: number) {
  for (let i = LT.length; i--;)
    if ((LT[i].t -= dt) <= 0) {
      const f = LT[i].f;
      LT.splice(i, 1);
      f();
    }
}
export function releaseKeys() {
  for (const k in K) K[k] = 0;
}
export const hc: Record<string, unknown> = {};
export const set = <V>(k: string, v: V, f: (v: V) => void) => {
  if (hc[k] !== v) {
    hc[k] = v;
    f(v);
  }
};
