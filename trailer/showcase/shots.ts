declare global {
  interface Window {
    frameAt: (t: number) => Promise<void>;
    offline: OfflineAudioContext;
    recording?: Promise<AudioBuffer>;
    shotTime: number;
  }
}
import type {Husk, Vec} from '../../src/types.ts';
import type {Vessel} from '../../src/game/boats.ts';

// Keep the game's synthesizer. Give it the playhead time instead of the time a screenshot takes.
// Music lives in a separate HTML audio element which is never connected to this graph.
export function sound(seconds: number) {
  let seed = 17;
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  window.shotTime = 0;
  window.AudioContext = class extends OfflineAudioContext {
    constructor() {
      super(2, 48000 * seconds, 48000);
      window.offline = this;
      Object.defineProperties(this, {currentTime: {get: () => window.shotTime}, state: {value: 'running'}});
      // The game decodes only its recorded voices. All action sounds are synthesized.
      this.decodeAudioData = () => Promise.reject(new Error('Effects only'));
    }
  } as unknown as typeof AudioContext;
}
export async function mixdown() {
  if (window.recording) await window.offline.resume();
  const b = await (window.recording ?? window.offline.startRendering()),
    left = b.getChannelData(0),
    right = b.getChannelData(1);
  const audio = new Float32Array(b.length * 2);
  for (let i = 0; i < b.length; i++) {
    const gain = Math.min(1, i / 400, (b.length - 1 - i) / 1200);
    audio[i * 2] = left[i] * gain;
    audio[i * 2 + 1] = right[i] * gain;
  }
  const bytes = new Uint8Array(audio.buffer);
  let result = '';
  for (let i = 0; i < bytes.length; i += 16384) result += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(result);
}

export function setup({
  name,
  seconds,
  quick = false,
  steady = false,
  timing
}: {
  name: string;
  seconds: number;
  quick?: boolean;
  steady?: boolean;
  timing?: {gateCut?: number; release: number; impact: number};
}) {
  const {S, V, cam, husks, height} = G;
  const desert = name === 'caravan',
    village = name === 'village',
    sea = name === 'ship',
    arena = name === 'arena',
    farm = name === 'straight' || name === 'turn',
    glide = farm || name === 'glide',
    hook = name === 'hook' || glide,
    home = name === 'home' || name === 'walk' || hook;
  const track = document.querySelector('audio');
  track.pause();
  track.removeAttribute('src');
  G.begin(arena);
  S.manual = 1;
  // Join a round in progress with the normal game interface, after the tutorial.
  document.getElementById('hud').hidden = home;
  document.getElementById('hud').style.transition = 'none';
  document.getElementById('msg').style.opacity = '0';
  Object.assign(S, {tut: 0, walk: 0, raise: false});
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const ease = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
  const world = (x: number, z: number) => V(x, height(x, z), z);
  const run = (x: number, z: number, type: 'lob' | 'husk' | 'shield' = 'husk') =>
    husks.spawn(type, world(x, z), {sp: 3, v: 3, tgt: world(x, -59), yaw: 0, gate: false, stage: 1, fire: 9});
  const aim = (q: Vec, yaw: number, slope: number, u: number) => {
    const eye = S.p.clone().add(V(0, 1.66, 0)),
      d = G.lob(eye, q, G.SPEED);
    S.yaw = yaw * (1 - u) + Math.atan2(-d.x, -d.z) * u;
    S.pitch = slope * (1 - u) + Math.asin(d.y) * u;
  };
  const wide = (from: Vec, at: Vec, fov: number) => {
    G.gun.visible = false;
    cam.position.copy(from);
    cam.lookAt(at);
    cam.fov = fov;
  };
  // The shooter stays offscreen in both views of Home. Keep his warning shot in the simulation.
  if (home) {
    const drawActor = husks.drawOne.bind(husks);
    husks.drawOne = (h) => {
      if (h !== G.boss) drawActor(h);
    };
    husks.draw();
  }
  if (name === 'walk') {
    // Walk the playable stretch of road up to the gate. Use the game for the
    // weapon pose, heel strikes and footstep sounds, with a shorter walking stride.
    const tick = 1 / 60;
    S.clock = -4;
    const start = steady ? 42.95 : 44.96;
    S.p.set(0.02, height(0.02, start), start);
    if (steady) S.bob = 1.2;
    S.rise = 0;
    G.K.KeyW = 1;
    let i = 0;
    window.frameAt = async (t) => {
      while (i <= Math.round(t * 60)) {
        const at = i++ * tick;
        window.shotTime = at;
        const look = steady ? 0.8 : ease((at / seconds - 0.06) / 0.75);
        S.pitch = -0.245 + 0.181 * look;
        S.yaw = 0.012 - 0.113 * look;
        const before = S.p.clone();
        G.step(tick * (quick ? 1 : 0.66), tick);
        // Lengthen the stride for the faster approach without speeding up the recorded effects.
        const shorten = before.sub(S.p).multiplyScalar(quick ? 0.34 : 0.54);
        S.p.add(shorten);
        cam.position.add(shorten);
      }
      if (steady) {
        // Keep the horizon, lens and sight line fixed through both footsteps.
        // The game continues to animate the hands and stock independently.
        cam.position.set(0.02, 4.26, start - 1.16 * t);
        cam.rotation.set(-0.096, -0.08, 0, 'YXZ');
        cam.fov = 53;
        G.gun.position.y -= 0.032;
        G.gun.rotation.x -= 0.075;
        G.draw();
        return;
      }
      const step = Math.sin(S.bob);
      cam.position.x += 0.036 * step;
      cam.position.y += 0.012 * Math.sin(2 * S.bob);
      cam.fov = 61 - 10 * ease(t / seconds);
      G.gun.position.y -= 0.026 + 0.009 * Math.cos(2 * S.bob);
      G.gun.position.x += 0.013 * step;
      G.gun.rotation.x -= 0.075 - 0.017 * Math.cos(2 * S.bob);
      G.gun.rotation.z -= 0.027 * step;
      G.draw();
    };
    return;
  }
  if (hook) {
    const gateCut = timing?.gateCut;
    const release = timing?.release ?? (steady ? 2 : quick ? 2.4 : 3.4),
      impact = timing?.impact ?? (steady || quick ? 3.2 : 4.8);
    const start = G.boss!.p.clone();
    S.clock = 1.5 - release;
    // The legionnaire crosses the ridge about a hundred metres beyond the gate.
    // Match the slope of the two terrain triangles below this short walk.
    const ridge = (x: number, z: number) => 21.71 - 0.164 * (x + 11) + 0.123 * (z - 132.5);
    let soldier: Husk | undefined;
    if (!glide) {
      soldier = husks.guard(V(-10.85, ridge(-10.85, 136.7), 136.7));
      Object.assign(soldier, {type: 'glint', yaw: Math.PI + 0.085, scale: 1, v: 1.78, aim: 0.1});
      // Use the Roman guard and his arbalest as one backlit silhouette.
      for (const material of [husks.C.gT.S.m, husks.hm]) {
        material.onBeforeCompile = (program) => {
          program.fragmentShader = program.fragmentShader.replace('vec4(c,1.)', 'vec4(vec3(0.094,0.103,0.119)+c*0.074,1.)');
        };
        material.customProgramCacheKey = () => 'ridge';
        material.needsUpdate = true;
      }
    }
    let elapsed = 0,
      postImpactTicks = 0;
    function advance(dt: number) {
      if (soldier && elapsed >= 1.55 && elapsed < release) {
        soldier.t += dt;
        soldier.p.x += Math.sin(soldier.yaw) * soldier.v * dt;
        soldier.p.z += Math.cos(soldier.yaw) * soldier.v * dt;
        soldier.p.y = ridge(soldier.p.x, soldier.p.z);
        husks.pose(soldier, dt);
      }
      G.step(dt);
    }
    window.frameAt = async (t) => {
      while (elapsed < Math.min(release, t) - 1e-6) {
        elapsed += 1 / 60;
        window.shotTime = elapsed;
        advance(1 / 60);
      }
      if (gateCut !== undefined && t < gateCut) {
        // Rise above the farm. Stop the camera for the last six frames while
        // the world and the ambience keep running under the cut.
        const pull = ease(t / (gateCut - 0.4));
        const turn = name === 'turn' ? 0.47 * (1 - ease(t / 2.9)) : 0;
        const bearing = Math.atan2(9, 67.05) + turn;
        const radius = 26.5 * (92 / 26.5) ** pull;
        const eye = V(9 - radius * Math.sin(bearing), 18.66 + 29.34 * pull, -23.5 + radius * Math.cos(bearing));
        // Bring the near end of the lane into the wide shot so the viewer
        // can locate the gate before seeing it at eye level.
        const aim = V(9, 3.8, -23.5).lerp(eye, 0.415 * pull);
        aim.y = 3.8 - 2 * pull;
        wide(eye, aim, 32 + 12 * pull);
      } else if (gateCut !== undefined && t < release) {
        // Cut directly to a new camera already at eye height outside the gate.
        const travel = ease((t - gateCut) / (release - gateCut));
        wide(V(0, 4.26, 43.55 - 1.98 * travel), V(5.5, -1.83, -23.5), 53);
      } else if (farm && t < release) {
        // Keep the farmhouse in view above the lane. Both paths meet over
        // the road before the camera settles into the same eye-level glide.
        const pull = ease(t / 3.6);
        const turn = name === 'turn' ? 0.47 * (1 - ease(t / 2.9)) : 0;
        const bearing = Math.atan2(9, 67.05) + turn;
        const radius = 26.5 + (Math.hypot(9, 67.05) - 26.5) * pull;
        // Clear the gate before descending, so the posts rise gently into view.
        const drop = ease(t / 5.6);
        const y = 4.26 + 14.4 * (1 - drop) ** 1.65;
        const travel = ease((t - 3.6) / (release - 3.6));
        const eye = V(9 - radius * Math.sin(bearing), y, -23.5 + radius * Math.cos(bearing) - 1.98 * travel);
        wide(eye, V(9 - 3.5 * pull, 3.8 - 5.63 * pull, -23.5), 32 + 21 * pull);
      } else if (glide && t < release) {
        // One eye-level camera. Ease the focal length out to reveal the road,
        // then glide through the entrance without any movement from the player.
        const approach = t / release;
        const zoom = ease(approach / 0.47);
        const travel = ease((approach - 0.345) / 0.7);
        // Interpolate focal length geometrically for an even change in image scale.
        const halfAngle = (degrees: number) => Math.tan((degrees * Math.PI) / 360);
        const fov = (360 / Math.PI) * Math.atan(halfAngle(12.6) ** (1 - zoom) * halfAngle(53) ** zoom);
        const eye = V(-0.79 + 0.56 * zoom + 0.23 * travel, 4.26, 43.55 - 1.98 * travel);
        wide(eye, V(8.95 - 3.45 * zoom, 3.95 - 5.78 * zoom, -21), fov);
      } else if (steady && t < release) {
        // Track along the front of the house with a small pull away from the door.
        const u = clamp(t / 0.8);
        wide(V(1.15 + 2.1 * u, 4.65, 0.55 + 0.85 * u), V(8.45 + 0.4 * u, 3.32, -21), 35);
      } else if (t < 1.6) {
        const u = ease(t / (quick ? 0.825 : 1.65));
        const from = V(6.4 - 6.16 * u, 4.6 + 3.4 * Math.sin(Math.PI * u) + 0.6 * u, -4.75 + 42.4 * u);
        wide(from, V(9 - 3.6 * u, 3.78 - 1.52 * u, -21 + 6.4 * u), 38 + 6 * u);
      } else if (t < release) {
        const u = (t - 1.6) / (release - 1.6);
        wide(V(14.9 + 0.4 * u, 9.24, 79 + 0.52 * u), V(-10.5, 23.24, 135), 16.8 - 1.75 * u);
      } else if (t < impact) {
        if (soldier) soldier.gone = 1;
        window.shotTime = t;
        for (let i = 0; i < 6 && !G.arrows.length; i++) advance(1 / 240);
        const arrow = G.arrows[0];
        if (!arrow) throw Error('Missing shot at the gate at ' + S.clock + ' with ' + husks.L.length + ' actors');
        const u = clamp((t - release) / (impact - release));
        const goal = start.z + 2.25 + (39.65 - start.z - 2.25) * (1 - (1 - u) ** 2.1);
        while (goal - arrow.p.z > 0.0001) {
          advance(Math.min(1 / 240, (goal - arrow.p.z) / arrow.v.z));
          if (arrow.dead) throw Error('Lost the bolt before it reached the gate');
        }
        const d = arrow.v.clone().normalize();
        const right = V(d.z, 0, -d.x);
        const swing = steady ? ease((u - 0.27) / 0.73) : ease((u - 0.48) / 0.52);
        const from = arrow.p
          .clone()
          .addScaledVector(d, -1.28 + 0.19 * swing)
          .addScaledVector(right, -0.145 - 1.74 * swing);
        from.y += 0.18 + 0.17 * swing;
        wide(from, arrow.p.clone().addScaledVector(d, -0.51 + 0.39 * swing), 42 - 4 * swing);
      } else {
        const since = t - impact;
        window.shotTime = t;
        if (since < 1e-5) {
          for (let i = 0; i < 4; i++) advance(1 / 240);
          if (!G.light) G.post.fin.uniforms.blur.value = 0;
        }
        while (postImpactTicks < Math.round(since * 60)) {
          advance(1 / 60);
          postImpactTicks++;
        }
        if (!G.stuck.length) throw Error('Expected a bolt in the gate');
        const at = G.stuck[0].p;
        const drift = 0.25 * ease(since / 1.4);
        wide(V(0.18 - drift, 4.42 + drift * 0.2, 38.09 - drift), at.clone().add(V(0, 0, -0.12)), 38);
      }
      G.draw();
    };
    return;
  }
  let runner: Husk, boat: Vessel;
  const fighters: Husk[] = [];
  function trackFighter(h: Husk, yaw: number, pitch: number, u: number) {
    const q = h.pts[2].clone().lerp(h.pts[3], 0.48);
    const dt = q.distanceTo(S.p) / G.SPEED;
    q.x += h.v * Math.sin(h.yaw) * dt;
    q.z += h.v * Math.cos(h.yaw) * dt;
    aim(q, yaw, pitch, u);
  }
  if (!home) {
    Object.assign(S, {
      phase: 'war',
      wave: arena ? 4 : 2,
      clock: arena ? 253 : sea ? 132 : 128,
      rest: 0,
      sent: 9,
      q: [],
      reinforce: 999,
      lastCam: 9999
    });
    for (const w of G.towers) for (const h of w.men) h.fire = 99;
    for (const h of G.allies) h.fire = 99;
  }
  if (desert || village) {
    husks.L = [];
    G.takeLedge();
    const x = 12,
      z = -107;
    if (desert) runner = run(x, z, 'lob');
    if (village) {
      for (const [a, b] of [
        [1, -67],
        [7, -75],
        [-13, -70],
        [19, -72],
        [-19, -68]
      ]) {
        fighters.push(Object.assign(run(a, b), {knife: true, blade: 1, hp: 0.5, maxHP: 0.5, tgt: world(a, -48)}));
      }
    }
    for (let i = 0; i < 28; i++)
      run(x + ((i % 7) - 3) * 3 + (i % 4) * 0.29, z - 7 - Math.floor(i / 7) * 5 - (i % 3) * 1.3, i % 4 ? 'husk' : 'shield');
    for (const [dx, dz] of [
      [-3, -1],
      [3, -3],
      [6, -1],
      [9, -2]
    ])
      run(x + dx, z + dz);
  } else if (sea) {
    G.takeMound(1);
    G.fleet.setOut('fireship', 1);
    boat = G.fleet.vessels.at(-1)!;
    boat.p.set(-48, 0, -126);
    boat.yaw = 2.32;
    G.fleet.setOut('bowmen', 1);
    const skiff = G.fleet.vessels.at(-1)!;
    skiff.p.set(-19, 0, -154);
  } else if (arena) {
    // Start on the bend. The chariot reaches the east side as the swordsmen meet.
    husks.L = [];
    S.q.push({at: 0, wave: 4, type: 'chief', side: 0, from: 'west', group: null});
    for (let i = 0; i < 132; i++) G.step(1 / 30);
    G.begin();
    // The two rows enter at different speeds. Keep the track clear for the horses.
    const charge = (x: number, z: number, shield = false) => {
      const yaw = Math.atan2(7 - x, 8 - z);
      const h = husks.spawn(shield ? 'shield' : 'husk', V(x, 0, z), {
        yaw,
        knife: !shield,
        blade: 1,
        swg: -1,
        tgt: V(7, 0, 8),
        v: shield ? 3.2 : 5.9,
        cd: 0.1,
        fire: 1,
        tall: true
      });
      h.hp = h.maxHP = shield ? 3 : 0.5;
      fighters.push(h);
    };
    charge(7, 0, true);
    charge(-7, 1, true);
    charge(18, 11, true);
    for (const [x, z] of [
      [4, -4],
      [14, -6],
      [16, -9],
      [19, -10],
      [21, -7],
      [6, -16],
      [13, -17],
      [17, -19],
      [-4, -6],
      [-14, -4],
      [-1, -11],
      [-17, 9],
      [18, 17],
      [15, 24]
    ])
      charge(x, z);
    for (const h of G.allies) if (!h.ally) h.fire = 1.1 + h.post * 0.28;
  }
  const fire = desert ? 105 : 111;
  function arenaTick(i: number) {
    if (i < 76) {
      S.want = i > 17 && i < 63;
      if (i <= 42) trackFighter(fighters[3], -0.34, -0.04, ease(i / 35));
      if (i === 42) G.press();
    } else if (i < 127) {
      S.p.set(1.2, 0, 4.2 + (i - 76) * 0.022);
      S.want = false;
      aim(V(7, 1.1, 4.6), 0, 0, 1);
    } else if (i < 202) {
      S.p.set(0, 0, 16);
      S.want = i > 136 && i < 179;
      if (i <= 162) trackFighter(fighters[13], 0.19, -0.04, ease((i - 127) / 26));
      if (i === 162) G.press();
    } else if (i < 246) {
      S.p.set(9, 0, 22 + (i - 202) * 0.024);
      S.want = false;
      aim(G.boss!.p.clone().add(V(-1, 1, 0.9)), 0, 0, 1);
    } else {
      if (i === 246) window.dispatchEvent(new KeyboardEvent('keydown', {code: 'Tab', key: 'Tab', cancelable: true}));
      S.want = i > 253 && i < 330;
      const h = G.boss!;
      const q = h.pts[2].clone().lerp(h.pts[3], 0.58);
      const dt = q.distanceTo(S.p) / G.SPEED + 1 / 60;
      q.x -= h.p.z * (26 / 36) * 0.32 * dt;
      q.z += h.p.x * (36 / 26) * 0.32 * dt;
      aim(q, -0.55, -0.2, ease((i - 246) / 32));
      if (i === 287) G.press();
    }
  }
  function tick(i: number) {
    if (arena) arenaTick(i);
    if (village) {
      S.want = i > 40 && i < 268;
      if (i < 72) {
        S.yaw = 0.1 - 0.08 * ease(i / 72);
        S.pitch = -0.26;
      } else if (i <= 111) trackFighter(fighters[0], 0.02, -0.26, ease((i - 72) / 33));
      else if (i >= 148 && i <= 237) trackFighter(fighters[1], 0, -0.3, ease((i - 148) / 60));
      if (i === 111 || i === 237) G.press();
    }
    if (desert || sea) {
      if (desert && i === 60) G.enter(G.pads[1].tw!);
      S.want = i > 79 && i < fire + 51;
      if (desert && runner.st !== 'dead') {
        // Turn the thrower broadside to present the oil jar on his back.
        runner.st = 'run';
        runner.tgt = world(runner.p.x + 30, runner.p.z + 4);
      }
      if (desert && i < 60) {
        S.yaw = 0.02 - 0.12 * ease(i / 60);
        S.pitch = -0.27;
      } else if (i <= fire) {
        const q = sea ? V(0, 0.78, 0).applyMatrix4(boat.m) : runner.cellP!.clone();
        const target = sea ? boat : runner,
          dt = q.distanceTo(S.p) / G.SPEED;
        q.x += target.v * Math.sin(target.yaw) * dt;
        q.z += target.v * Math.cos(target.yaw) * dt;
        aim(q, sea ? -0.46 - 0.12 * ease(i / 66) : 0.03, sea ? -0.1 : -0.08, ease((i - 66) / (fire - 74)));
      }
      if (i === fire) G.press();
    }
    G.step(1 / 60);
    if ((arena && [68, 190, 332].includes(i)) || (village && [152, 282].includes(i)) || (!arena && !village && i === fire + 46))
      console.log(
        'take ' +
          name +
          ' ' +
          JSON.stringify({
            i,
            kills: S.kills,
            shots: S.shots,
            hit: document.getElementById('reward').ariaLabel,
            target: runner?.st,
            boat: boat?.st,
            chief: G.boss?.hp,
            stuck: G.stuck.at(-1)?.p,
            post: S.p
          })
      );
  }
  let next = 0;
  let closeUp = false;
  window.frameAt = async (time) => {
    // Ease into and out of the cross-dissolves. Outside them the game runs in real time.
    const ramp = (x: number) => 0.4 * (1 - (1 - clamp(x / 1.2)) ** 2);
    // Give the map time to clear before the first shot. During the overlap only,
    // play at one third speed, then accelerate smoothly to full speed.
    const lead = Math.min(0.8, time);
    const t = home ? time - ramp(time) : time - (2 / 3) * lead - (2 / 3) * ramp(time - lead) - (0.4 - ramp(seconds - time));
    // Let finished sounds disconnect as the melee unfolds. Otherwise the game's limit
    // on simultaneous background sounds cuts the swords out of the second half.
    if (arena && window.offline && time > 0) {
      const pause = window.offline.suspend(time - 1 / 60);
      if (!window.recording) window.recording = window.offline.startRendering();
      else await window.offline.resume();
      await pause;
    }
    const last = Math.round(t * 60);
    while (next <= last) {
      window.shotTime = Math.max(0, time - (last - next) / 60);
      tick(next++);
    }
    if (home) {
      const side = Math.sign(G.boss!.p.x);
      if (t < 1.6) wide(V(0, 4.35, 43 - t * 0.75), V(5, 2, -18), 44 - t * 2);
      else {
        // The two cameras are close enough that the game would blur across the cut.
        if (!closeUp && !G.light) G.post.fin.uniforms.blur.value = 0;
        closeUp = true;
        wide(V(0.1 * side, 4.31, 39.2 - t * 0.18), V(1.45 * side, 4.1, 39.55), 31);
      }
    }
    G.draw();
  };
}
