// Builds the scene behind the loading screen, in the order the player would notice it, then starts the round.
import {halfway, height} from './world.ts';
import {raiseBanners} from './banners.ts';
import {helped, running} from './helpers.ts';
import * as T from 'three';
import {makeSky, bake} from './core.ts';
import {early} from './game/early.ts';
import {bakePlumage} from './eagle.ts';
import {crewWork} from './crew.ts';
import {LIGHT, groundFor, paintGround, split, stillSky} from './light.ts';
import {camera} from './game/cameras.ts';
import {hangRange} from './game/targets.ts';
import {makeBolts} from './game/bolts.ts';
import {makeFootprints} from './game/footprints.ts';
import {layFoundations, towers} from './game/garrison.ts';
import {compile, draw, fenceShadows, prime, requestResize, resize, shadows, warm} from './game/graphics.ts';
import {gunPose, takeGun} from './game/gun.ts';
import {showFinished} from './game/finished.ts';
import {away, offerPlaces} from './game/input.ts';
import {LATE, STAND, faces, late, ld, standIn, texture, tick, use} from './game/loading.ts';
import {startLoop, wake} from './game/loop.ts';
import {husks, raisePeople} from './game/people.ts';
import {callRoster} from './game/roster.ts';
import {begin, pause, reset} from './game/round.ts';
import {R, W, cam, fx, gc, gs, openWorld, scene, sun} from './game/stage.ts';
import {$, S, TEST} from './game/state.ts';
import {expose} from './game/testing.ts';
import {markCrags} from './game/command.ts';
import {loadScans} from './scans.ts';
import {ARENA, GATES, GREEN, HOME, SAY, SPOT, STORY} from './place.ts';
import {dressFarm} from './game/hunt.ts';
import wayHome from './way-home.svg';

// The light of the sky on everything, from a small copy of it.
function skylight() {
  const model = new T.Scene(),
    ground = new T.Mesh(new T.CircleGeometry(2000, 24).rotateX(-1.5708), new T.MeshBasicMaterial({color: HOME ? 0xad9471 : 0xd2a57b}));
  ground.position.y = -60;
  model.add(makeSky(true));
  model.add(ground);
  let lit: T.WebGLRenderTarget | null = null;
  return () => {
    const generator = new T.PMREMGenerator(R),
      env = generator.fromScene(model, 0.02, 1, 4000);
    generator.dispose();
    lit?.dispose();
    lit = env;
    scene.environment = gs.environment = env.texture;
  };
}
// Browsers may take the graphics card away, for example while the computer sleeps.
function survive(lighting: () => void) {
  R.domElement.addEventListener('webglcontextlost', () => pause());
  R.domElement.addEventListener('webglcontextrestored', () => {
    bake(R);
    if (!LIGHT) bakePlumage(R);
    fx?.bake(R);
    lighting();
    if (LIGHT) return location.reload();
    requestResize();
    S.dirty = 1;
    wake();
  });
}
// The light renderer has no moving shadows. What stands still casts its own into the ground once.
function paint(sky: T.Mesh<T.SphereGeometry, T.ShaderMaterial>) {
  // Towers and people come and go, so their shadows are not painted.
  const live = towers.map(t => t.m);
  live.forEach(m => (m.visible = false));
  shadows();
  paintGround(R, scene, sun, W.ground);
  live.forEach(m => (m.visible = true));
  const plain = groundFor();
  for (const m of W.ground) {
    m.material.dispose();
    split(scene, m, plain);
  }
  stillSky(R, sky);
  scene.add(sky);
  R.shadowMap.enabled = false;
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  scene.remove(sun);
  scene.environment = gs.environment = null;
}

async function load() {
  for (const k in STAND) standIn(k as TextureKey);
  const parts = crewWork(!LIGHT);
  let skyReady = false;
  const opening = Promise.all(
    (Object.keys(TEX) as TextureKey[])
      .filter(k => !LATE.includes(k) && !(LIGHT && k === 'pQuill'))
      .map(async k => {
        use(k, await texture(k));
        if (k === 'sky') skyReady = true;
      })
  );
  // A failure is reported where the start waits for these below.
  opening.then(
    () => LATE.forEach(late),
    () => {}
  );
  const sky = makeSky(),
    lighting = skylight();
  sky.renderOrder = 1;
  sky.frustumCulled = false;
  scene.add(sky);
  resize();
  camera(0);
  await loadScans();
  const bakes = () => {
    bake(R);
    if (!LIGHT) bakePlumage(R);
    lighting();
  };
  early(bakes);
  await tick(0.16, 'Raising the sky');
  const litBySky = skyReady;
  bakes();
  survive(lighting);
  scene.environmentIntensity = HOME ? 0.57 : 0.5;
  gs.environmentIntensity = 0.62;
  await tick(0.22, SAY.laying);
  const made = await parts;
  if (!made) await running();
  openWorld(made);
  if (!ARENA && !HOME) raiseBanners(scene, height);
  if (HOME) dressFarm();
  // Made here, the world took long enough for the shaders to be ready.
  if (!made) halfway.run();
  if (!LIGHT) fenceShadows();
  if (!made) compile(scene, cam);
  await tick(0.45, HOME ? 'Opening the gate' : 'Waking the raiders');
  await helped;
  halfway.run();
  // Only now: next to the stand-in lamps, the lamps of the world would ask for shaders nobody uses.
  if (made) compile(scene, cam);
  raisePeople();
  compile(scene, cam);
  await tick(0.65, 'Preparing the arbalest');
  takeGun();
  compile(gs, gc);
  makeBolts();
  makeFootprints();
  if (!ARENA && !HOME) hangRange();
  layFoundations();
  callRoster(() => faces);
  // How many people you protect are alive, on the circle of the village or the ship.
  if (GREEN) $('caravan').insertAdjacentHTML('beforeend', '<span id="alive" class="tag"></span>');
  reset();
  resize();
  if (GREEN || ARENA || HOME) {
    // Its own story, in the same menu.
    $('story').replaceChildren(...STORY.map(text => Object.assign(document.createElement('p'), {textContent: text})));
    if (GREEN) markCrags();
    if (ARENA) $('touchHelp').textContent = 'Drag to aim. Tap Shoot to fire and Focus to zoom. Move with your left thumb. Tap Gallery or Sand to change position.';
    if (HOME) {
      $('touchHelp').textContent = 'Move with your left thumb. Tap Cover to hide in the wheat. Drag to aim, tap Focus to zoom and Shoot to fire.';
      $('tut').children[1].innerHTML = '<kbd>C</kbd>Crouch';
      $('cover').innerHTML = '<kbd>C</kbd> Crouch in the wheat';
    }
  }
  $('story').insertAdjacentHTML('afterend', wayHome);
  $(SPOT).classList.add('here');
  showFinished();
  offerPlaces();
  S.mode = 'menu';
  camera(0);
  husks.draw();
  gunPose(0);
  prime();
  await tick(0.85, 'Counting the bolts');
  await opening;
  if (!litBySky) lighting();
  if (LIGHT) {
    await tick(0.9, HOME ? 'Painting the fields' : 'Painting the sand');
    paint(sky);
  }
  camera(0);
  husks.draw();
  gunPose(0);
  warm();
  draw();
  if (TEST) expose();
  await tick(1, 'Ready');
  if (!TEST) {
    begin(true);
    if (away) pause();
  }
  // Without an opening after all, its frame goes too.
  if (!S.intro) document.body.classList.remove('cine', 'intro');
  ld.classList.add('go');
  setTimeout(() => ld.remove(), ld.classList.contains('tale') ? 480 : 180);
  startLoop();
}
load().catch(error => {
  loadFailure();
  console.error(error);
});
