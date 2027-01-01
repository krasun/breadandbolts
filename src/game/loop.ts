// One step of the world, and the clock that asks for it.
import {ambience} from '../audio.ts';
import {U, V, clamp, lerp, rnd} from '../core.ts';
import {advance, pace as worldPace} from '../feel.ts';
import {flames} from '../monuments.ts';
import {ARENA, GREEN, HOME, SHIP} from '../place.ts';
import {height} from '../world.ts';
import {drawArrows, flyArrows, trails} from './bolts.ts';
import {boats, drawBoats} from './boats.ts';
import {brains} from './brains.ts';
import {arrowCam, camera, cmdCam, fallCam, lens, trailed} from './cameras.ts';
import {moveEngines} from './caravan.ts';
import {dying} from './death.ts';
import {shards} from './debris.ts';
import {towerStep, towers} from './garrison.ts';
import {adapt, draw, needsResize, probing, resize} from './graphics.ts';
import {guards} from './guards.ts';
import {gunPose} from './gun.ts';
import {countryside, homecoming} from './hunt.ts';
import {hud} from './hud.ts';
import {drawLogs, rollLogs} from './logs.ts';
import {husks} from './people.ts';
import {idleSelf, player} from './player.ts';
import {alive} from './raiders.ts';
import {disembark} from './rescue.ts';
import {team} from './roster.ts';
import {moveRigging} from './rigging.ts';
import {flow} from './round.ts';
import {introCam, lossCam} from './mission.ts';
import {LOSS, TRAINING} from './rules.ts';
import {eagles} from './sound.ts';
import {TRACK, cue, track} from './soundtrack.ts';
import {R, W, aura, cam, contacts, flock, fx} from './stage.ts';
import {S, runTimers} from './state.ts';
import {balStep, range} from './targets.ts';
import {drawProps, villagers} from './villagers.ts';

let flameList: ReturnType<typeof flames> | undefined;
const lit: (typeof fx.fires)[number][] = [];
// Sand on the wind and the brazier in the camp.
function weather(dt: number) {
  if (ARENA || HOME) return;
  if (!GREEN && rnd() < dt * 5) {
    const x = rnd(-80, 60),
      z = -rnd(32, 171),
      wind = 3.5 + 1.4 * Math.sin(0.43 * S.t + z * 0.08);
    fx.p(0, x, height(x, z) + 0.32, z, wind, rnd(0.04, 0.16), wind * 0.17, rnd(4, 7), 0.55, rnd(3, 6), 0.83, 0.64, 0.44, 0.145, {
      d: 0.035
    });
    fx.gust(x, z, wind);
  }
  // The lighthouse and the beacons burn all day.
  if (SHIP)
    for (const [i, [x, y, z, size]] of (flameList ??= flames()).entries())
      if (!(lit[i] && fx.fires.includes(lit[i]))) {
        fx.fire(V(x, y, z), size, 1e9, size > 1 ? 2 : 1);
        lit[i] = fx.fires.at(-1)!;
      }
  if (rnd() < dt * 14) {
    const b = W.brazier;
    fx.p(1, b.x + rnd(-0.15, 0.15), b.y, b.z + rnd(-0.15, 0.15), 0.1, rnd(0.7, 1.4), 0, rnd(0.3, 0.6), 0.16, 0.05, 1, 1, 1, 0.8);
  }
}
// How tense it sounds, from the crowd, the damage and your own streak.
function mood(rdt: number) {
  const pressure = clamp((100 - S.hp) * 0.004 + (100 - S.st) * 0.003 + S.heat * 0.34 + Math.min(5, S.chain) * 0.042);
  const danger = S.over
    ? 0.1
    : S.phase == 'bal'
      ? 0.15 + 0.28 * (1 - S.rest / TRAINING) + S.heat * 0.24
      : S.rest > 0
        ? 0.25
        : clamp(0.34 + alive() * 0.028 + pressure);
  S.danger = lerp(S.danger, danger, 1 - Math.exp(-rdt * (danger > S.danger ? 3 : 0.8)));
  ambience(HOME ? 0 : S.danger, S.rush, S.hurt, S.ac?.fly ? 0.45 : 0);
}
const homeWon = () => HOME && S.over && S.kills && S.hp > 0;
const atHome = () => homeWon() && S.mode === 'end';
export function step(rdt: number, elapsed = rdt) {
  if (atHome()) return;
  // Keep mouse look and the HUD live throughout the pause, freeze world physics only.
  const hold = Math.min(S.stop, rdt);
  S.stop -= hold;
  const dt = (rdt - hold) * (S.ac ? S.ts : worldPace(S)) * (S.lost ? LOSS.pace : 1) * (S.foc > 0.6 && S.view == 'archer' && !S.ac ? 0.72 : 1);
  advance(S, rdt, dt);
  S.t += dt;
  U.time.value += dt;
  S.hurt = Math.max(0, S.hurt - rdt * 1.6);
  S.dark = S.dead === 1 ? Math.min(1, S.dark + rdt * 1.8) : Math.max(0, S.dark - rdt * 2.5);
  S.rise = Math.max(0, S.rise - rdt);
  dying(elapsed);
  runTimers(dt);
  if (S.dead || S.winT || S.lost || HOME && S.over) {}
  else if (S.intro) idleSelf(rdt);
  else if (S.view == 'archer' && !S.ac) player(rdt);
  else if (!S.ac) idleSelf(rdt);
  if (dt > 0 && !S.winT) {
    if (!ARENA) {
      balStep();
      if (!HOME) range.step(dt);
    }
    if (HOME) countryside(dt);
    shards(dt);
    moveEngines(dt, towers);
    boats(dt);
    if (ARENA) moveRigging(dt);
    brains(dt);
    guards(dt);
    villagers(dt);
    rollLogs(dt);
    towerStep(dt);
    flyArrows(dt);
    weather(dt);
  }
  flow(dt, elapsed);
  if (homeWon()) homecoming(dt);
  else if (S.winT) disembark(dt);
  else if (S.lost) lossCam(rdt);
  else if (S.intro) introCam(rdt);
  else if (S.ac) arrowCam(rdt - hold);
  else if (S.dead === 1) {
    if (ARENA || HOME) S.deadT = Math.max(0, S.deadT - rdt);
    fallCam();
  }
  else if (S.view == 'cmd') cmdCam(rdt);
  else camera(rdt);
  lens(rdt);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  flock(S.t);
  eagles(rdt);
  contacts.update(husks, towers);
  team.step(husks.G, rdt);
  aura.update(team.friends, S.t);
  husks.draw();
  drawProps();
  drawBoats();
  drawLogs();
  drawArrows();
  trails.draw(HOME ? [] : trailed(), S.chain, !S.ac);
  fx.step(dt, cam);
  gunPose(rdt);
  hud(rdt);
  mood(rdt);
}
// Displays faster than 95 Hz skip frames down to 60-80. The loop stops while paused.
let lt = 0;
let raf = 0;
// Textures may arrive before the game is ready. They must not start it.
let started = false;
export const wake = () => {
  if (started) raf ||= requestAnimationFrame(frame);
};
// Start again from now, so the time spent in a menu is not played.
export function startLoop() {
  lt = performance.now();
  started = true;
  wake();
}
function frame(t: number) {
  raf = 0;
  const still = S.mode === 'pause' || atHome();
  if (!still || S.dirty || needsResize) wake();
  const raw = t - lt;
  if (raw < (S.mode === 'end' ? 30 : 10.5)) return;
  lt = t;
  if (S.mode === 'load' || S.manual || document.hidden || R.getContext().isContextLost()) return;
  const rdt = clamp(raw / 1000, 0, 0.05);
  adapt(raw);
  if (needsResize) {
    resize();
    if (atHome()) homecoming(0);
    S.dirty = 1;
  }
  if (S.mode === 'play') {
    // Focus, hit-stop and bolt cameras slow the simulation only.
    // A slow frame is played in several short steps, so the fight never drops into slow motion.
    // After a longer stall, such as the computer waking up, the round goes on from where it was.
    const elapsed = clamp(raw / 1000, 0, 1),
      n = clamp(Math.ceil(raw / 50), 1, 5);
    for (let i = 0; i < n && S.mode === 'play'; i++) step(Math.min(0.05, elapsed / n), elapsed / n);
    const at = cue(),
      drift = Math.abs(track.currentTime - at);
    // Around the loop point, the end and the start are next to each other.
    if (!track.paused && track.readyState >= 3 && !track.seeking && Math.min(drift, TRACK - drift) > 0.35) track.currentTime = at;
  } else if (S.mode === 'end' && !still) {
    U.time.value += rdt;
    fx.step(rdt, cam);
  }
  if ((!still && !probing()) || S.dirty) {
    draw();
    S.dirty = 0;
  }
}
