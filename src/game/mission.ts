// The opening of a round. The camera starts close to what you protect and says what to do, then draws back to your place, and
// the arbalest comes up from below. Any key or click skips it, and people who asked for less motion only get the words.
// The loading screen already shows the first frame with the same words, so the game takes over from it without a cut.
// Only newcomers see it: once practice is over for a player, so is this.
import * as T from 'three';
import {V, clamp, lerp, sstep} from '../core.ts';
import {GATES, SAY, SHIP} from '../place.ts';
import {STATION, height} from '../world.ts';
import {camera} from './cameras.ts';
import {cut} from './graphics.ts';
import {say} from './notices.ts';
import {INTRO, LOSS} from './rules.ts';
import {cam} from './stage.ts';
import {S, TEST, reduced} from './state.ts';

const {fly, rise} = INTRO;
let hold = INTRO.hold;
export function present(show = !TEST && !reduced.matches) {
  if (!show) {
    say(SAY.protect, 6, '', SAY.goal);
    return;
  }
  // Whoever read the mission while the game loaded waits less for the camera.
  const read = S.mode === 'menu' && TOLD ? (performance.now() - TOLD) / 1000 : 0;
  hold = Math.max(INTRO.look, INTRO.hold - read);
  S.intro = hold + fly;
  document.body.classList.add('cine', 'intro');
  cut();
  say(SAY.protect, hold + 0.5, '', SAY.goal);
}
export function endIntro(skipped = false) {
  if (!S.intro) return;
  S.intro = 0;
  S.rise = rise;
  document.body.classList.remove('cine', 'intro', 'back');
  if (skipped) {
    cut();
    say(SAY.protect, 3.5, '', SAY.goal);
  }
}
// How far from it the camera starts, how high, and what it looks at.
const [FAR, HIGH, AT] = SHIP ? [15, 8, V(0, 2, 0)] : GATES ? [17, 5.2, V(-5, 1.6, 3)] : [13, 4.2, V(-1, 1.3, 0)];
const eye = V();
const look = V();
const mine = V();
const turn = new T.Quaternion();
export function introCam(dt: number) {
  S.intro = Math.max(0, S.intro - dt);
  camera(dt);
  if (!S.intro) {
    S.intro = 1e-3;
    return endIntro();
  }
  const t = hold + fly - S.intro,
    k = sstep(0, 1, (t - hold) / fly);
  mine.copy(cam.position);
  turn.copy(cam.quaternion);
  const fov = cam.fov;
  // Slowly back while you read, always on the line to your own place.
  look.copy(STATION).add(AT);
  const x = mine.x - look.x,
    z = mine.z - look.z,
    d = Math.hypot(x, z),
    far = FAR * (1 + 0.09 * t);
  eye.set(look.x + (x / d) * far, look.y + HIGH * (1 + 0.05 * t), look.z + (z / d) * far);
  cam.position.copy(eye);
  cam.lookAt(look);
  if (k > 0) {
    document.body.classList.add('back'); // The words go as the camera leaves.
    // Up first, so that it comes in over the edge of the ledge.
    cam.position.lerpVectors(eye, mine, k).setY(lerp(eye.y, mine.y, sstep(0, 0.75, k)) + Math.sin(Math.PI * k) * (SHIP ? 9 : 3));
    cam.quaternion.slerp(turn, sstep(0.1, 1, k));
    const ground = height(cam.position.x, cam.position.z) + 1.4;
    if (cam.position.y < ground) cam.position.y = Math.min(ground, Math.max(cam.position.y, mine.y));
  }
  cam.fov = lerp(44, fov, k);
}
// A lost round ends the way it began: black bars, why it was lost under the words, and the camera on what you protected,
// drawing back from it while the world runs slow. Then the menu.
const from = V();
export function mourn(reason: string) {
  say(SAY.lost, LOSS.look + 1, '', reason);
  S.lost = LOSS.look;
  S.foc = S.shake = S.hurt = S.dark = S.slow = S.rush = S.jolt = S.stop = 0;
  from.copy(cam.position);
  document.body.classList.remove('back');
  document.body.classList.add('cine', 'intro');
  cut();
}
export function lossCam(dt: number) {
  S.lost = Math.max(1e-3, S.lost - dt);
  // On the line from where you stood, close at first, then out and up.
  const u = reduced.matches ? 0.4 : clamp((LOSS.look - S.lost) / LOSS.look),
    e = 1 - (1 - u) ** 2;
  look.copy(STATION).add(AT);
  const x = from.x - look.x,
    z = from.z - look.z,
    d = Math.hypot(x, z) || 1,
    far = FAR * lerp(0.8, 1.7, e);
  cam.position.set(look.x + (x / d) * far, look.y + HIGH * lerp(0.9, 2.1, e), look.z + (z / d) * far);
  cam.position.y = Math.max(cam.position.y, height(cam.position.x, cam.position.z) + 1.4);
  cam.lookAt(look);
  cam.fov = 44;
}
