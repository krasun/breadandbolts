// Falling and coming back. The battle goes on meanwhile.
import * as T from 'three';
import {V} from '../core.ts';
import {resetMotion, shake} from '../feel.ts';
import {GREEN, PERCHES, SHIP, facing, stand} from '../place.ts';
import {MOUND, height} from '../world.ts';
import {SEATS, faceId} from '../team.ts';
import {MAPY, MAPZ, PICKZ, view} from './command.ts';
import {cut} from './graphics.ts';
import {unsay} from './notices.ts';
import {husks} from './people.ts';
import {mine, enter, eyeP, leave, ledge} from './player.ts';
import {RESPAWN} from './rules.ts';
import {snd} from './sound.ts';
import {$, S, hc, reduced, releaseKeys, set} from './state.ts';
import type {Vec} from '../types.ts';
import type {Tower} from '../towers.ts';

export function setDead(n: number) {
  S.dead = n;
  hc.count = null;
  document.body.classList.toggle('down', n === 1);
  document.body.classList.toggle('pick', n === 2);
  $('down').hidden = !n;
  $('post').hidden = true;
  for (const e of document.querySelectorAll('.crag, #mine')) (e as HTMLElement).hidden = true;
  $('down').children[0].textContent = n === 2 ? 'Choose where to fight from' : '';
  $('down').children[1].textContent = '';
}
export function die(dir: Vec) {
  const w = S.at,
    h = husks.guard(S.p.clone());
  // The player has no body in first person, so one falls in his place.
  Object.assign(h, {type: 'glint', tower: w, yaw: S.yaw + Math.PI, cr: Math.min(1, S.cr), id: faceId(SEATS[0].face, 700)});
  h.mound = S.mound;
  husks.pose(h, 0);
  husks.kill(h, V(dir.x, 0, dir.z).normalize().multiplyScalar(2.6));
  snd('ugh', S.p, {g: 1.1});
  S.fall = {h, w, eye: eyeP(V()), yaw: S.yaw, q: new T.Quaternion().setFromEuler(new T.Euler(S.pitch, S.yaw, 0, 'YXZ'))};
  if (S.view === 'cmd') view('archer', false);
  leave();
  resetMotion(S);
  cut();
  Object.assign(S, {deadT: RESPAWN, want: false, foc: 0, rel: 0, air: 0, vy: 0, kick: 0, kv: 0, ttl: 0, chain: 0, slow: 0});
  releaseKeys();
  for (const q of husks.L) if (q.aimAt === 'p') q.aimAt = null;
  unsay();
  setDead(1);
  shake(S, 0.6);
}
export function dying(elapsed: number) {
  if (S.dead !== 1 || S.over) return;
  if ((S.deadT -= elapsed) > 0) {
    set('count', Math.ceil(S.deadT), v => {
      // Each number drops in large, settles, then fades as the next one lands.
      const b = $('down').children[1],
        still = reduced.matches;
      b.textContent = String(v);
      b.animate(
        [
          {opacity: 0, transform: still ? 'none' : 'scale(2.1)'},
          {opacity: 1, transform: 'none', offset: 0.24, easing: 'linear'},
          {opacity: 1, transform: 'none', offset: 0.68, easing: 'ease-in'},
          {opacity: 0, transform: still ? 'none' : 'scale(.7)'}
        ],
        {duration: 1000, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards'}
      );
    });
    return;
  }
  Object.assign(S, {cx: 0, cy: SHIP ? MAPY : -55, cz: PICKZ, czs: PICKZ});
  setDead(2);
  view('cmd');
}
export function respawn(w: Tower | null, mine: boolean | number = false) {
  setDead(0);
  Object.assign(S, {hp: 100, hurt: 0, rel: 0, cx: 2, cy: MAPY, cz: MAPZ, czs: 0});
  if (w) enter(w);
  else if (mine !== false) takeMound(Number(mine === true ? 0 : mine));
  else takeLedge();
}
// Back to the opening position above the wagons.
export function takeLedge() {
  Object.assign(S, {at: null, mound: false, yaw: -0.05, pitch: -0.16, pose: 0, cr: 0, air: 0, vy: 0});
  ledge(S.p);
  view('archer');
}
// Down to the mound by the salt mine, facing the arches.
// At the Mountain Gates: up to one of the crags, facing the middle of the field.
export function takeMound(perch = 0) {
  let yaw = -0.35,
    pitch = -0.02;
  if (GREEN) {
    const p = PERCHES[perch],
      {x, z} = p;
    Object.assign(MOUND, {x, z});
    yaw = facing(p);
    pitch = -0.24;
  }
  Object.assign(S, {at: null, mound: true, ...(GREEN && {perch}), yaw, pitch, pose: 0, cr: 0, air: 0, vy: 0});
  if (GREEN) {
    const [x, z] = stand(PERCHES[perch]);
    S.p.set(x, height(x, z), z);
  } else mine(S.p);
  view('archer');
}
