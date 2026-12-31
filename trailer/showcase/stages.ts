import type {Husk, Vec, WaveType} from '../../src/types.ts';
import type {Vessel} from '../../src/game/boats.ts';

// One continuous battle per place. Every camera of a place films the same battle, tick by tick, so a cut from the
// arbalest to the explosion joins two views of the same instant.
export interface Stage {
  // Play the battle up to this tick, sixty a second.
  run: (tick: number) => void;
  // A camera on a tripod, or the player's own eyes when there is none.
  film: (camera: Camera | Flight | null) => void;
  info: () => unknown;
}
export interface Camera {
  from: [number, number, number];
  at: [number, number, number];
  fov: number;
}
// On the back of an eagle, this many seconds into its pass over the arena.
export interface Flight {
  flight: number;
  fov: number;
}
declare global {
  interface Window {
    STAGE: Stage;
    advanceTo: (tick: number) => Promise<void>;
  }
}

export function stages({place, lead, tall = false}: {place: string; lead: number; tall?: boolean}) {
  const {S, V, cam, husks, height} = G;
  const track = document.querySelector('audio')!;
  track.pause();
  track.removeAttribute('src');
  // At Home the shooter may stand in four places. This one sends the bolt to the right-hand gatepost.
  const chance = Math.random;
  if (place === 'home') Math.random = () => (new Error().stack!.includes('pursue') ? 0.6 : chance());
  G.begin(place === 'arena');
  Math.random = chance;
  S.manual = 1;
  G.god(true);
  document.head.append(
    Object.assign(document.createElement('style'), {
      textContent: '#menu,#mobile,#walk,#tut,#raise,#msg,#modes,#help,#speaker{display:none!important}body.clean #hud{display:none!important}' +
        // The aim is the game's own dot and muted ring. The second circle, which predicts where a bolt will land, stays out.
        // Both are drawn larger, because a hairline a player sees on a screen is lost in a film.
        '#landing,#fuse,#chain{display:none!important}#dot{width:7px;height:7px;margin:-3.5px}#ring{width:34px;height:34px;border-width:2px;opacity:.6;box-shadow:0 0 3px #0008,inset 0 0 3px #0008}' +
        // YouTube Shorts lays its own title and buttons over the edges of a portrait film.
        (tall ? '#hud{--top:96px!important}#chart{bottom:310px!important}#br{bottom:316px!important;right:104px!important}' : '')
    })
  );
  document.getElementById('hud')!.style.transition = 'none';
  Object.assign(S, {tut: 0, walk: 0, raise: false, rise: 0});
  const arena = place === 'arena',
    sea = place === 'ship',
    home = place === 'home';
  if (!home)
    Object.assign(S, {phase: 'war', wave: arena ? 4 : 2, clock: arena ? 253 : sea ? 132 : 128, rest: 0, sent: 9, q: [], reinforce: 999, lastCam: 9999});
  const world = (x: number, z: number) => V(x, height(x, z), z);
  const run = (x: number, z: number, type: 'lob' | 'husk' | 'shield' = 'husk', o: Partial<Husk> = {}) =>
    husks.spawn(type, world(x, z), {sp: 3.2, v: 3.2, tgt: world(x, -59), yaw: 0, gate: false, stage: 1, fire: 9, ...o});
  // They start farther back by the way they cover before the script begins.
  const back = (lead / 60) * 3;
  const crowd = (x: number, z: number, n: number, wide = 7) => {
    z -= back;
    for (let i = 0; i < n; i++)
      run(x + ((i % wide) - (wide - 1) / 2) * 2.6 + ((i * 37) % 10) * 0.1, z - Math.floor(i / wide) * 4.6 - (i % 3) * 1.5, i % 4 === 2 ? 'shield' : 'husk', {
        sp: 3.2 + (i % 4) * 0.14
      });
  };
  const hold = () => {
    for (const w of G.towers) for (const h of w.men) h.fire = Math.max(h.fire, 3);
    // Nobody shoots across the lens at sea.
    if (sea) for (const h of husks.L) h.fire = Math.max(h.fire, 3);
  };
  // Hold the dot on the target itself, until the bolt is in it.
  const mark = {at: V(), vx: 0, vz: 0};
  const aim = (q: Vec, vx = 0, vz = 0) => {
    mark.at.copy(q);
    mark.vx = vx;
    mark.vz = vz;
    // The camera takes its place one step later.
    const d = V(q.x + vx / 60, q.y, q.z + vz / 60)
      .sub(S.p)
      .add(V(0, -1.66, 0))
      .normalize();
    S.yaw = Math.atan2(-d.x, -d.z);
    S.pitch = Math.asin(d.y);
  };
  // The film's one liberty: the bolt finds what is under the dot. It still flies and still has to hit.
  const fire = () => {
    const before = G.arrows.length;
    G.press();
    if (G.arrows.length === before) throw Error(place + ' could not shoot');
    const a = G.arrows.at(-1)!,
      dt = mark.at.distanceTo(a.p) / G.SPEED;
    const d = G.lob(a.p, V(mark.at.x + mark.vx * dt, mark.at.y, mark.at.z + mark.vz * dt), G.SPEED);
    a.d.copy(d);
    a.v.copy(d).multiplyScalar(G.SPEED);
  };
  const chest = (h: Husk) => h.pts[2].clone().lerp(h.pts[3], 0.48);
  const shootAt = (h: Husk, q = chest(h)) => aim(q, Math.sin(h.yaw) * h.v, Math.cos(h.yaw) * h.v);
  // A man hit in full run usually folds onto his knees. The ones the film looks at are knocked off their feet instead:
  // the bolt takes the chest back while the legs run on, and he lands on his back.
  const falls = new Set<Husk>();
  const drop = husks.kill.bind(husks);
  husks.kill = (h, push, head) => {
    const alive = h.st !== 'dead';
    drop(h, push, head);
    if (!alive || !falls.has(h)) return;
    const back = h.p.clone().sub(S.p).setY(0).normalize();
    const side = V(-back.z, 0, back.x);
    h.pts.forEach((q, n) => {
      const up = Math.max(0, Math.min(1, (q.y - h.p.y) / (1.65 * h.scale)));
      const v = back
        .clone()
        .multiplyScalar(6.4 * up - 1.7)
        .addScaledVector(side, 1.1 * up)
        .add(V(0, up < 0.2 ? 1.5 : 0.7, 0));
      h.old![n].copy(q).addScaledVector(v, -1 / 60);
    });
  };
  const script: ((i: number) => void)[] = [];
  let info: () => unknown = () => ({kills: S.kills, shots: S.shots});

  if (place === 'caravan') {
    husks.L = [];
    G.enter(G.pads[1].tw!);
    // Two raiders fall one after the other, seen from the tower in a single take. Nothing explodes here.
    const HITS = [163, 283];
    const men = [[12, -90], [16.5, -91]].map(([x, z], n) => ({x, z, h: run(x, z - (HITS[n] + lead) * 0.062)}));
    for (const {h} of men) falls.add(h);
    crowd(4, -108, 42, 9);
    for (const [x, z] of [[-3, -100], [1, -103], [16, -104], [18, -100], [-6, -104]]) run(x, z - back);
    let k = 0,
      from = V();
    script.push((i) => {
      hold();
      S.want = true;
      S.foc = 0.5;
      // They run ahead of the crowd, each on a line of his own, so it is plain who is hit.
      men.forEach(({h, x, z}, n) => {
        if (h.st === 'dead') return;
        h.p.copy(world(x + 0.5 * Math.sin(i / 40 + n), z - (HITS[n] - i) * 0.062));
        Object.assign(h, {st: 'run', foe: null, haul: null, route: [], gate: false, fire: 9, yaw: 0, v: 3.7, tgt: world(x, -60), hp: i > HITS[n] - 14 ? 0.5 : 9});
      });
      // Let the man fall, then move on to the next in one smooth turn.
      if (k < 1 && i === HITS[k] + 14) {
        from = mark.at.clone();
        k++;
      }
      const {h} = men[k];
      if (h.st === 'dead') return;
      const u = k ? Math.min(1, (i - HITS[k - 1] - 14) / 40) : 1;
      if (u < 1) aim(from.clone().lerp(chest(h), u * u * (3 - 2 * u)));
      else shootAt(h);
      if (i === HITS[k] - 11) fire();
    });
    info = () => ({kills: S.kills, men: men.map(({h}) => [h.st, ...h.p.toArray().map((v) => +v.toFixed(1))])});
  }
  if (place === 'mountain-gates') {
    husks.L = [];
    G.takeLedge();
    // Three have slipped past the fence and run for the women at the well.
    const men = [[9.2, -67], [-0.2, -68], [10.6, -68.5]].map(([x, z]) => Object.assign(run(x, z), {knife: true, blade: 1, sap: 1, hp: 0.5, maxHP: 0.5, stage: 9}));
    const homes = men.map((h) => h.p.clone());
    falls.add(men[1]);
    crowd(2, -78, 14);
    crowd(3, -92, 42, 9);
    script.push((i) => {
      hold();
      S.want = true;
      S.foc = 0.6;
      for (const g of G.allies) if (men.includes(g.foe as (typeof men)[number])) g.foe = null;
      men.forEach((h, k) => {
        if (h.st === 'dead') return;
        const go = Math.max(0, i + 15 - k * 8) * 0.05;
        const to = world([5.2, 2.4, 6.6][k], -57);
        Object.assign(h, {st: 'run', foe: null, prey: null, haul: null, tgt: to, gate: false, route: [], fire: 9, swg: -1, hp: i > 128 ? 0.5 : 9, v: go ? 3 : 0});
        h.yaw = Math.atan2(to.x - homes[k].x, to.z - homes[k].z);
        h.p.copy(homes[k]).addScaledVector(to.clone().sub(homes[k]).normalize(), go);
        h.p.y = height(h.p.x, h.p.z);
      });
      if (men[1].st !== 'dead') shootAt(men[1]);
      if (i === 130) fire();
    });
    const where = (h: Husk) => [h.st, ...h.p.toArray().map((v) => +v.toFixed(1))].join();
    info = () => ({kills: S.kills, men: men.map(where)});
  }
  if (sea) {
    G.takeMound(1);
    const put = (type: WaveType, x: number, z: number, yaw: number) => {
      G.fleet.setOut(type, 1);
      const v = G.fleet.vessels.at(-1)! as Vessel;
      const way = (lead / 60) * (type === 'fireship' ? 2.3 : 1.8);
      v.p.set(x - way * Math.sin(yaw), 0, z - way * Math.cos(yaw));
      v.yaw = yaw;
      return v;
    };
    // She lies in the middle. Fire ships close in from the west with boarders around them, and the galley waits behind.
    G.step(1 / 60);
    G.fleet.vessels.length = 1;
    // Whoever rowed the boats that were taken away goes with them, or he is left standing on the water.
    husks.L = husks.L.filter((h) => !h.boat || h.boat === G.fleet.vessels[0]);
    const fireship = put('fireship', -48, -160, 0.95);
    // The archers' boat keeps well away from it, on the other side of the player's view.
    const archers = put('bowmen', -65, -143, 1.5);
    for (const [type, x, z, yaw] of [
      ['skiff', -12, -162, -0.6],
      ['skiff', -4, -150, -1],
      ['bowmen', -6, -176, -0.4]
    ] as [WaveType, number, number, number][])
      put(type, x, z, yaw);
    put('galley', -8, -192, 0.05).gun = 99;
    for (const v of G.fleet.vessels.slice(1)) v.v = 2.5;
    // In the game an archers' boat keeps its distance by swinging its bow from side to side. Here each rows a straight
    // course at one speed, and only the waves move it.
    const rowers = G.fleet.vessels.filter((v) => v.errand === 'bows');
    for (const v of rowers) {
      v.errand = 'land';
      v.aim = [v.p.x + 400 * Math.sin(v.yaw), v.p.z + 400 * Math.cos(v.yaw)];
    }
    const archer = husks.L.find((h) => h.boat === archers && h.duty === 'fight')!;
    let left = V();
    script.push((i) => {
      hold();
      S.want = true;
      S.foc = 0.58;
      archer.hp = i > 45 ? 0.5 : 9;
      for (const v of rowers) if (v.st === 'row') v.v = 2.2;
      const drift = (v: Vessel) => [v.v * Math.sin(v.yaw), v.v * Math.cos(v.yaw)] as const;
      // First one of the archers. Then across the water to the fire ship, alone out there.
      if (i < 76) {
        if (archer.st !== 'dead') aim(chest(archer), ...drift(archers));
        if (i === 45) fire();
        left = mark.at.clone();
        return;
      }
      if (fireship.st !== 'row') return;
      const u = Math.min(1, (i - 76) / 42),
        q = V(0, 0.78, 0).applyMatrix4(fireship.m);
      if (u < 1) aim(left.clone().lerp(q, u * u * (3 - 2 * u)));
      else aim(q, ...drift(fireship));
      if (i === 148) fire();
    });
    info = () => ({me: S.p, archer: archer.st, ships: G.fleet.vessels.map((v) => [v.kind, v.st, +v.p.x.toFixed(1), +v.p.z.toFixed(1), +v.yaw.toFixed(2)])});
  }
  if (arena) {
    husks.L = [];
    S.q.push({at: 0, wave: 4, type: 'chief', side: 0, from: 'west', group: null});
    for (let i = 0; i < 120; i++) G.step(1 / 30);
    G.begin();
    S.manual = 1;
    G.god(true);
    S.p.set(0, 0, 16);
    const charge = (x: number, z: number, shield = false) => {
      const h = husks.spawn(shield ? 'shield' : 'husk', V(x, 0, z), {
        yaw: Math.atan2(-x, 12 - z), knife: !shield, blade: 1, swg: -1, tgt: V(0, 0, 12), v: shield ? 3.2 : 5.9, cd: 0.1, fire: 1, tall: true
      });
      h.hp = h.maxHP = shield ? 3 : 2;
      return h;
    };
    const men = [[-1.5, -14], [3.5, -26], [-6, -26], [7, -28], [-11, -30], [12, -33], [0, -38], [-15, -22], [17, -24], [-4, -42], [8, -41], [-20, -12], [22, -14], [24, 4], [-24, 6]].map(([x, z]) => charge(x, z));
    for (const [x, z] of [[-7, -4], [7, -5], [13, 6], [-14, 8]]) charge(x, z, true);
    const foes: Husk[] = [];
    const was = V();
    const duels: [Husk, Husk, number, number][] = [];
    // A second wave from every side keeps the sand in motion under the eagle.
    for (let k = 0; k < 26; k++) {
      const a = k * 2.4;
      if (Math.abs(Math.sin(a)) > 0.28 || Math.cos(a) < 0) charge(Math.sin(a) * (27 - (k % 3) * 4), -Math.cos(a) * (36 - (k % 4) * 4));
    }
    // Duels on both sides of the line of fire, from sword's length to the far columns.
    for (const [i, [x, z]] of [[-4.5, 7], [5, 5.5], [-2.6, 0], [8.5, 0], [-9, 2], [3, -6], [12, 8], [-12, 9], [-6, -4], [6, -11], [-2, -10], [10, -6], [-13, 0], [15, 1], [0.5, -16]].entries()) {
      const g = G.allies.filter((h) => h.ally)[i] ?? husks.guard(V(x, 0, z));
      if (!G.allies.includes(g)) {
        Object.assign(g, {ally: 1, blade: 1, blk: 0, post: i % 5, sp: 2.3, f: null});
        G.allies.push(g);
      }
      g.p.set(x, 0, z);
      const r = charge(x + 0.9, z - 1.1, i % 3 === 1);
      duels.push([g, r, x, z]);
      r.p.set(x + 0.9, 0, z - 1.1);
      Object.assign(g, {foe: r, swg: -1, cd: 0.2 + ((i * 0.37) % 0.6), hp: 9, maxHP: 9, yaw: Math.atan2(0.9, -1.1)});
      Object.assign(r, {foe: g, hp: 9, maxHP: 9, cd: 0.1 + ((i * 0.53) % 0.6), yaw: Math.atan2(-0.9, 1.1)});
    }
    script.push((i) => {
      for (const h of G.allies) if (!h.ally) h.fire = Math.max(h.fire, 0.5);
      S.want = true;
      S.foc = 0.6;
      // Nobody stands and waits. The duels wheel about and drive each other over the sand.
      duels.forEach(([g, r, a, b], k) => {
        if (g.st === 'dead' || r.st === 'dead') return;
        const t = i / 60,
          turn = (k % 2 ? -1 : 1) * 0.55 * t + k,
          x = a + 2.6 * Math.sin(0.5 * t + k * 1.7),
          z = b + 2 * Math.cos(0.43 * t + k * 2.3);
        g.p.set(x + 0.7 * Math.sin(turn), 0, z + 0.7 * Math.cos(turn));
        r.p.set(x - 0.7 * Math.sin(turn), 0, z - 0.7 * Math.cos(turn));
        g.foe = r;
        r.foe = g;
        g.v = r.v = 1.6;
      });
      // The commander on his chariot, from another place on the sand. He sees the player, raises his arbalest and
      // takes aim. The player's bolt gets there a moment before his is loosed.
      const chief = G.boss!;
      if (i === 160) S.p.set(4.5, 0, 25.5);
      if (i >= 160 && chief.st !== 'dead') {
        const left = 240 - i;
        Object.assign(chief, {aimAt: 'p', prey: null, foe: null, hp: left < 8 ? 0.5 : 5, fire: Math.max(0.12, left / 62)});
        aim(chest(chief), (chief.p.x - was.x) * 60, (chief.p.z - was.z) * 60);
        if (left === 6) fire();
      }
      was.copy(chief.p);
      // One of them breaks out of the melee and comes straight for the player.
      for (const [k, at, x, z, early] of [[0, 122, 0.5, -10.9, 106]]) {
        // He is in the sights before the film cuts to them, so the view never jumps to find him.
        if (i === at - early) {
          foes[k] = charge(x, z);
          foes[k].hp = 0.5;
          falls.add(foes[k]);
        }
        const h = foes[k];
        if (!h || h.st === 'dead') continue;
        h.foe = null;
        h.st = 'run';
        h.swg = -1;
        h.p.x = x * (1 - Math.min(1, (i - at + early) / 200));
        h.p.z = z + (i - at + early) * 0.07;
        h.yaw = Math.atan2(S.p.x - h.p.x, S.p.z - h.p.z);
        h.v = 4.2;
        // He comes from the far side of the arena. The melee leaves the line between him and the player open.
        if (i >= at - early)
          for (const q of [...husks.L, ...G.allies])
            if (q !== h && q.st !== 'dead' && Math.abs(q.p.x) < 2.6 && q.p.z > h.p.z - 9 && q.p.z < 15) q.p.x = 2.6 * (q.p.x < 0 ? -1 : 1);
        shootAt(h);
        if (i === at) fire();
      }
    });
    info = () => ({kills: S.kills, chief: G.boss?.st, boss: G.boss?.p.toArray().map((v) => +v.toFixed(1)), men: foes.map((h) => [h.st, ...h.p.toArray().map((v) => +v.toFixed(1))])});
  }
  if (home) {
    // The shooter is never seen. He fires once, 1.5 seconds into the round, when the script lets the clock run.
    const drawActor = husks.drawOne.bind(husks);
    husks.drawOne = (h) => {
      if (h !== G.boss) drawActor(h);
    };
    husks.draw();
    // The bolt comes from out of the picture, across the lane, into the inner side of the right-hand gatepost.
    // Seen from the road, its whole shaft stands out against the house.
    script.push((i) => {
      S.clock = i < 598 ? -9 : Math.max(S.clock, 1.49);
      // Only the sound of the shooter's own shot is wanted. This bolt takes the place of his.
      for (let k = G.arrows.length; k--; ) if (G.arrows[k].p.x > 3) G.arrows.splice(k, 1);
      if (i !== 600) return;
      const o = V(-11, 3.4, 31),
        q = V(1.3, 4.12, 39.62);
      G.loose(o, G.lob(o, q, 80), 80, {o: o.clone(), who: 'e'});
    });
    info = () => ({clock: S.clock, boss: G.boss?.p, bolt: G.arrows[0]?.p, stuck: G.stuck.at(-1)?.p});
  }
  // Tripod shots keep everything sharp. The soft foreground belongs to the player's eyes.
  const soften = G.post.blur.bind(G.post);
  let tripod = false;
  G.post.blur = (c, lens) => soften(c, tripod ? false : lens);
  // The game's own eagle, seen only from just behind its head and wings. It glides on one smooth curve.
  let eagle: ReturnType<typeof G.eagles> | undefined;
  let roll = 0;
  const FLIGHT = {time: 4.6, way: [[-14, 25, 50], [-9, 18, 26], [0, 11, 10], [8, 9, -4]], ahead: [[4, 0, 2], [3, 0, -2], [5, 0, -12], [10, 1, -24]]};
  const curve = (p: number[][], u: number) => {
    const w = 1 - u;
    return V(...([0, 1, 2].map((k) => w * w * w * p[0][k] + 3 * w * w * u * p[1][k] + 3 * w * u * u * p[2][k] + u * u * u * p[3][k]) as [number, number, number]));
  };
  function ride({flight: t, fov}: Flight): Camera {
    const {time, way, ahead} = FLIGHT,
      u = t / time,
      at = curve(way, u),
      look = curve(ahead, u);
    if (!eagle) {
      eagle = G.eagles(1, 2);
      G.scene.add(eagle);
    }
    const bird = new G.T.Object3D();
    bird.rotation.order = 'YXZ';
    bird.position.copy(at);
    const way2 = curve(way, u + 0.02).sub(at),
      d = look.clone().sub(at).normalize();
    // It banks a little into the turn, and the view leans with it.
    const bank = 0.16 * Math.sin(u * 2.6);
    bird.rotation.set(Math.asin(way2.clone().normalize().y) * 0.55, Math.atan2(-way2.x, -way2.z), bank);
    bird.updateMatrix();
    eagle.set(0, bird.matrix, t * 6.5, t < 1.9 ? 0.32 : 0.1, t, 0.05);
    roll = bank * 0.4;
    const from = at.clone().addScaledVector(d, -1.75).add(V(0, 0.62, 0));
    return {from: from.toArray() as Camera['from'], at: look.toArray() as Camera['at'], fov};
  }
  // Another camera may film the same tick first, so remember what the player saw.
  const eyes = {position: cam.position.clone(), quaternion: cam.quaternion.clone(), fov: cam.fov, gun: true};
  let next = 0;
  // Pause the sound with the picture, so that finished sounds make room for new ones as in live play.
  let reached = 0;
  window.advanceTo = async (tick) => {
    while (reached < tick) {
      reached = Math.min(tick, reached + 2);
      if (window.offline) {
        const pause = window.offline.suspend(reached / 60);
        if (!window.recording) window.recording = window.offline.startRendering();
        else await window.offline.resume();
        await pause;
      }
      window.STAGE.run(reached);
    }
  };
  window.STAGE = {
    run(tick) {
      while (next <= tick) {
        Object.assign(S, {rest: 0, sent: 9, q: [], reinforce: 999, lastCam: 9999, nextBuild: 0, tut: 0});
        for (const f of script) f(next - lead);
        window.shotTime = Math.max(0, next / 60);
        // The game holds its breath on a hit and then runs slowly. At sea the boats would visibly jerk.
        if (sea) S.stop = S.slow = 0;
        G.step(1 / 60);
        // The film cuts away on the hit, so the arbalest stays up. No hand crosses the picture to span it again.
        if (!home) S.rel = 0;
        eyes.position.copy(cam.position);
        eyes.quaternion.copy(cam.quaternion);
        eyes.fov = cam.fov;
        eyes.gun = G.gun.visible;
        next++;
      }
    },
    film(view) {
      roll = 0;
      const c = view && 'flight' in view ? ride(view) : view;
      if (eagle) eagle.visible = !!view && 'flight' in view;
      // From the air the pale trail behind a bolt looks like a scratch on the picture.
      if (view && 'flight' in view) {
        G.trails.clear();
        G.trails.draw([], 0, false);
      }
      tripod = !!c;
      document.body.classList.toggle('clean', !!c || home);
      if (c) {
        G.gun.visible = false;
        cam.position.set(...c.from);
        cam.lookAt(...c.at);
        if (roll) cam.rotateZ(roll);
        cam.fov = c.fov;
        G.post.fin.uniforms.blur.value = 0;
      } else {
        cam.position.copy(eyes.position);
        cam.quaternion.copy(eyes.quaternion);
        cam.fov = eyes.fov;
        G.gun.visible = eyes.gun;
      }
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      G.draw();
    },
    info
  };
}
