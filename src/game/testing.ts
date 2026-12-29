// The handle the browser checks use, as window.G. Only pages opened with #test have it.
import {T, V} from '../core.ts';
import {eagles} from '../eagle.ts';
import {LIGHT} from '../light.ts';
import {height, STATION} from '../world.ts';
import {SOLIDS} from '../bodies.ts';
import {WAVES} from '../waves.ts';
import {arrows, clearFlights, lob, loose, pinned, stuck, trace, trails} from './bolts.ts';
import {assault} from './caravan.ts';
import {cmdClick, view} from './command.ts';
import {build, hurtTower, pads, select, towers, wrecks} from './garrison.ts';
import {adapt, draw, ema, pr, resize} from './graphics.ts';
import {allies, duel, muster} from './guards.ts';
import {gun} from './gun.ts';
import {step} from './loop.ts';
import {husks} from './people.ts';
import {damage, enter, leave, press, setGod} from './player.ts';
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
  T,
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
  SOLIDS,
  height,
  eagles,
  light: LIGHT,
  get allies() {
    return allies;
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
  send,
  wave,
  view,
  select,
  enter,
  leave,
  cmdClick,
  scr,
  press,
  // Raiders start near the aqueduct here, instead of out of sight.
  spawn: ((type: WaveType, side?: number) => spawn(type, side, true)) as typeof spawn,
  arrive: spawn,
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
  build: (p: Pad, old?: boolean) => build(p, old, true),
  tryBuild: build,
  arrowsClear: clearFlights,
  god: setGod
});
export type Handle = ReturnType<typeof handle>;
export function expose() {
  window.G = handle();
}
