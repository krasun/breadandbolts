// The handle the browser checks use, as window.G. Only pages opened with #test have it.
import * as T from 'three';
import {V} from '../core.ts';
import {eagles} from '../eagle.ts';
import {LIGHT} from '../light.ts';
import {GATES, GREEN, PERCHES, SAY} from '../place.ts';
import {MOUND, height, mound, STATION} from '../world.ts';
import {SOLIDS} from '../bodies.ts';
import {chooseTarget} from '../tactics.ts';
import {WAVES} from '../waves.ts';
import {respawn, takeMound, takeLedge} from './death.ts';
import {arrows, clearFlights, lob, loose, pinned, stuck, trace, trails} from './bolts.ts';
import {assault} from './caravan.ts';
import * as fleet from './boats.ts';
import {cmdClick, view} from './command.ts';
import {build, hurtTower, pads, ringM, select, towers, wrecks} from './garrison.ts';
import {adapt, draw, ema, pr, resize} from './graphics.ts';
import {allies, duel, muster} from './guards.ts';
import {gun} from './gun.ts';
import {piles} from './logs.ts';
import {step} from './loop.ts';
import {present} from './mission.ts';
import {husks} from './people.ts';
import {damage, enter, leave, ledge, mine, press, setGod} from './player.ts';
import {alive, boss, killHusk, plan, spawn} from './raiders.ts';
import {team} from './roster.ts';
import {begin, send, wave} from './round.ts';
import {BOLTS, PADS, RELOAD, SPEED} from './rules.ts';
import {R, cam, fx, post, scene, scr} from './stage.ts';
import {K, S} from './state.ts';
import {burst, strike} from './strikes.ts';
import {popBal, range, wares} from './targets.ts';
import type {Pad, WaveType} from '../types.ts';

const handle = () => ({
  S,
  K,
  V,
  // Named one by one: handing out all of three.js would keep the unused half of it in the bundle.
  T: {Vector3: T.Vector3, Quaternion: T.Quaternion, Matrix4: T.Matrix4, Color: T.Color, Euler: T.Euler, Group: T.Group, Mesh: T.Mesh, Object3D: T.Object3D, SphereGeometry: T.SphereGeometry, CylinderGeometry: T.CylinderGeometry, BufferGeometry: T.BufferGeometry, WebGLRenderTarget: T.WebGLRenderTarget, InstancedBufferGeometry: T.InstancedBufferGeometry, Float32BufferAttribute: T.Float32BufferAttribute, CanvasTexture: T.CanvasTexture, MeshStandardMaterial: T.MeshStandardMaterial, DoubleSide: T.DoubleSide, SRGBColorSpace: T.SRGBColorSpace, LinearMipmapLinearFilter: T.LinearMipmapLinearFilter},
  R,
  cam,
  scene,
  post,
  fx,
  husks,
  gun,
  range,
  team,
  assault,
  trails,
  stuck,
  WAVES,
  PADS,
  BOLTS,
  RELOAD,
  SPEED,
  STATION,
  MOUND,
  mound,
  SOLIDS,
  height,
  eagles,
  light: LIGHT,
  gates: GATES,
  fleet,
  // Where the marker of each post belongs, by its name.
  get posts(): Record<string, number[]> {
    const up = (i?: number) => mine(V(), i).add(V(0, 1.6, 0)).toArray();
    return {Ledge: ledge(V()).toArray(), ...(GREEN ? Object.fromEntries(PERCHES.map((p, i) => [p.name, up(i)])) : {[SAY.mound]: up()})};
  },
  get allies() {
    return allies;
  },
  get ringM() {
    return ringM;
  },
  get towers() {
    return towers;
  },
  get wrecks() {
    return wrecks;
  },
  get pads() {
    return pads;
  },
  get piles() {
    return piles;
  },
  get wares() {
    return wares;
  },
  get arrows() {
    return arrows;
  },
  get boss() {
    return boss;
  },
  ema: () => ema,
  pr: () => pr,
  step,
  draw,
  adapt,
  resize,
  begin,
  present,
  send,
  wave,
  view,
  select,
  enter,
  leave,
  takeMound,
  takeLedge,
  respawn,
  cmdClick,
  scr,
  press,
  // Raiders start near the aqueduct here, instead of out of sight.
  spawn: ((type: WaveType, side?: number) => spawn(type, side, true)) as typeof spawn,
  arrive: spawn,
  chooseTarget,
  plan,
  killHusk,
  muster,
  duel,
  trace,
  loose,
  lob,
  pinned,
  strike,
  burst,
  popBal,
  alive,
  damage,
  hurtTower,
  build: (p: Pad, old?: boolean, low?: boolean) => build(p, old, true, low),
  tryBuild: build,
  arrowsClear: clearFlights,
  god: setGod
});
export type Handle = ReturnType<typeof handle>;
export function expose() {
  window.G = handle();
}
