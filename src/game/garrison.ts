// Towers: building, crews, damage and collapse.
import {seek} from '../bodies.ts';
import * as T from 'three';
import {Kit, V, clamp, hullMat, lerp, rnd, tinted, upload} from '../core.ts';
import {shake} from '../feel.ts';
import {keep} from '../light.ts';
import {SHIP} from '../place.ts';
import {BED, type Piece, TAIL, Tower} from '../towers.ts';
import {BEARER} from '../waves.ts';
import {OBST, height} from '../world.ts';
import {dropBolts, lob, loose} from './bolts.ts';
import {returnToArcher} from './cameras.ts';
import {assault} from './caravan.ts';
import {SHARD, plank} from './debris.ts';
import {feed} from './notices.ts';
import {husks, turn} from './people.ts';
import {damage, leave} from './player.ts';
import {blocks} from './raiders.ts';
import {ARCHER, BUILD_GAP, BURN, CLOSE, CREW, CRITICAL, EARLY, PADS, REBUILD, TRAINING} from './rules.ts';
import {order, snd} from './sound.ts';
import {M4, O, cb, cc, fx, scene} from './stage.ts';
import {$, S, hc} from './state.ts';
import type {Husk, Pad} from '../types.ts';

export let towers: Tower[] = [];
export let pads: Pad[] = [];
// Assigned crews count even while they are climbing the ladder.
export const fullTowers = () => towers.filter(w => w.men.length >= w.crew).length;
const NUM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
export const towerName = (w: Tower) => 'Tower ' + NUM[pads.findIndex(p => p.tw === w)];
let padM: T.InstancedMesh;
export let ringM: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
export let markM: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>;
export function hurtTower(w: Tower, n: number) {
  if (!towers.includes(w)) return; // Two stones may land in the same step, and the first can finish it.
  const safe = w.life >= CRITICAL;
  splinter(w, w.hurt(n), 6);
  if (n >= 1) w.hitAt = S.clock;
  if (safe && w.life < CRITICAL) w.warnedAt = S.clock;
  if (w === S.at || (S.view === 'cmd' && S.sel?.tw === w)) shake(S, n * 0.029);
  if (w.hp > 0) return;
  const p = V(w.x, w.y, w.z);
  fx.fire(p.clone().setY(w.y + 2), 1.4, 9);
  snd('fire', p, {g: 2});
  snd('wood', p, {g: 3});
  // The player goes down with it too, thrown the way it leans.
  if (S.at == w) {
    if (S.ac) returnToArcher();
    // It buckles to one side of his view, so the fire does not hide his body.
    const c = Math.cos(S.yaw),
      s = Math.sin(S.yaw),
      k = -Math.sin(w.way) * c - Math.cos(w.way) * s < 0 ? -1 : 1,
      x = k * c + 0.35 * s,
      z = 0.35 * c - k * s;
    w.way = Math.atan2(-x, z);
    damage(S.hp, V(x, 0, z));
    // Still there only if the round is over or a test has turned damage off.
    if (S.at == w) leave();
  }
  if (S.sel?.tw == w) select(null);
  // The crew goes down with the tower.
  // Only crews on the mainland can turn back home.
  for (const h of w.men.filter(h => h.way && !w.island)) {
    w.men.splice(w.men.indexOf(h), 1);
    h.left = w;
    h.tower = null;
    h.way = [
      [...TAIL],
      [...BED]
    ];
    strays.push(h);
  }
  if (w.grow >= 1)
    for (const h of w.men.splice(0)) {
      h.hp = 0;
      h.gone = 0;
      husks.kill(h, V(Math.sin(w.way) * -2.5, 1, Math.cos(w.way) * 2.5));
    }
  // Whoever already lay dead on the deck falls with it.
  for (const h of husks.G)
    if (h.st === 'dead' && h.tower === w) {
      h.still = 0;
      h.dt = Math.min(h.dt, 1);
      h.acc = 0;
    }
  dropBolts(w);
  w.retire();
  wrecks.push(w);
  towers = towers.filter(q => q != w);
  const pd = pads.find(q => q.tw == w);
  feed(towerName(w) + ' lost · Rebuild in ' + REBUILD + 's');
  pd!.tw = null;
  pd!.ready = S.t + REBUILD;
  hc.pn = null;
  syncObst();
}
// Broken pieces drop from where they were fixed. A few planks stand in for many.
function splinter(w: Tower, lost: Piece[], max: number) {
  if (!lost.length) return;
  const every = Math.max(1, lost.length / max);
  for (let i = 0; i < lost.length; i += every) {
    const q = lost[i | 0],
      p = w.m.localToWorld(q.p.clone()),
      out = V(p.x - w.x, 0, p.z - w.z).normalize();
    const m = new T.Mesh(plank(), tinted(q.c.getHex()));
    m.position.copy(p);
    m.rotation.set(rnd(6), rnd(6), rnd(6));
    m.scale.set(rnd(0.6, 1), rnd(1, 1.9), 1.3);
    m.castShadow = true;
    scene.add(m);
    SHARD.push({
      m,
      v: out.multiplyScalar(rnd(0.6, 2.6)).setY(rnd(-0.3, 1.6)),
      a: V(rnd(-6, 6), rnd(-6, 6), rnd(-4, 4)),
      t: rnd(9, 13),
      flat: true
    });
    fx.dust(p, 2, 0.7, 0.6);
  }
}
// Crews sent back to the wagon because their tower fell before they reached it.
let strays: Husk[] = [];
function strayStep(dt: number) {
  strays = strays.filter((h: Husk) => {
    if (h.st === 'dead') return false;
    const [x, z] = h.way![0],
      d = Math.hypot(x - h.p.x, z - h.p.z),
      by = seek(h, x, z, dt, blocks) || [x, z],
      dx = by[0] - h.p.x,
      dz = by[1] - h.p.z,
      l = Math.hypot(dx, dz),
      go = Math.min(l, 4.4 * dt);
    h.t += dt;
    h.v = 4.4;
    turn(h, Math.atan2(dx, dz), dt, 6);
    h.p.x += (dx / (l || 1)) * go;
    h.p.z += (dz / (l || 1)) * go;
    h.p.y = Math.max(height(h.p.x, h.p.z), h.p.y - dt * 5);
    husks.pose(h, dt);
    if (d > 0.3 || (h.way!.shift(), h.way!.length)) return true;
    h.gone = 1;
    husks.G = husks.G.filter((q: Husk | null) => q !== h);
    return false;
  });
}
// Fallen towers buckle to the ground before they leave the scene.
export let wrecks: Tower[] = [];
export function clearTowers() {
  towers.concat(wrecks).forEach((w: Tower) => w.dispose());
  towers = [];
  wrecks = [];
  strays = [];
  pads.forEach(p => {
    p.tw = null;
    p.ready = 0;
  });
  syncObst();
}
function wreckStep(dt: number) {
  wrecks = wrecks.filter((w: Tower) => {
    splinter(w, w.collapse(dt), 1);
    if (rnd() < dt * 14) fx.dust(V(w.x, w.y + 0.3, w.z), 4, 2, 1.2);
    if (w.down < 1) return true;
    const p = V(w.x, w.y, w.z);
    fx.fall(p, 1.8);
    fx.dust(p, 26, 2.6, 1.6);
    snd('wood', p, {g: 3, d: 14});
    shake(S, 0.5 * clamp(1 - S.p.distanceTo(p) / 90));
    w.dispose();
    return false;
  });
}
// Whom a crew shoots at: the one you picked, or else the nearest in range of the tower or of the
// ground you picked. Without orders, the crew of an onager goes before anyone who is not close. Nobody shoots through smoke, and the standard-bearer is left to you.
function quarry(w: Tower) {
  const inR = (h: Husk) =>
    h.st != 'dead' && h.type !== 'standard' && Math.hypot(h.p.x - w.x, h.p.z - w.z) < w.range && !assault.blocked(w, h);
  if (w.focus && inR(w.focus)) return w.focus;
  const from = w.pt || w;
  let base = null,
    crewman = null,
    nearest = Infinity,
    least = Infinity;
  for (const h of husks.L) {
    const d = Math.hypot(h.p.x - from.x, h.p.z - from.z),
      serves = !w.pt && h.st === 'crew' && h.machine === 'onager';
    if (d >= nearest && !(serves && d < least)) continue;
    if (!inR(h)) continue;
    if (serves && d < least) {
      least = d;
      crewman = h;
    }
    if (d < nearest) {
      nearest = d;
      base = h;
    }
  }
  return crewman && nearest > CLOSE ? crewman : base;
}
// One arbalester or archer on the deck. q: whom he shoots at, if anyone.
function manTower(w: Tower, h: Husk, q: Husk | null, dt: number) {
  h.gone = 0;
  h.stag = Math.max(0, h.stag - dt);
  if (h.stag > 0) h.fire = Math.max(h.fire, h.stag + 0.2);
  h.fire -= dt * (S.clock < S.rally ? BEARER.haste : 1);
  if (!q) {
    h.aim = lerp(h.aim, 0, dt * 3);
    h.draw = 0;
    if (h.fire < 0.9) h.fire = 0.9;
    turn(h, w.pt ? Math.atan2(w.pt.x - h.p.x, w.pt.z - h.p.z) : Math.PI, dt, 1.6);
  } else {
    if (shootAt(h, q, w.low, dt)) {
      const arm = w.low ? ARCHER : CREW;
      h.fire = arm.reload + rnd(arm.extra);
    }
  }
}
// Aim at q and shoot once h.fire runs out. True when the shot leaves: the caller then sets the next one.
export function shootAt(h: Husk, q: Husk, low: boolean | undefined, dt: number) {
  const arm = low ? ARCHER : CREW,
    v = arm.speed,
    o = cc.copy(h.p).setY(h.p.y + 1.5),
    D = (q.p.distanceTo(o) / v) * 1.05,
    t = cb.copy(q.pts[2]).add(q.pts[3]).multiplyScalar(0.5);
  t.y -= 0.12;
  // Aboard a boat he goes where it goes.
  const go = q.boat || q;
  t.x += Math.sin(go.yaw) * go.v * D;
  t.z += Math.cos(go.yaw) * go.v * D;
  if (turn(h, Math.atan2(t.x - h.p.x, t.z - h.p.z), dt, 2.6) > 0.4 && h.fire < 0.3) h.fire = 0.3;
  h.aim = lerp(h.aim, h.fire < 1.3 ? 1 : 0.2, 1 - Math.exp(-dt * 6));
  h.draw = clamp(1.1 - h.fire);
  const d = lob(o, t, v, O);
  h.aimP = clamp(d.y * 1.5, -0.9, 0.6);
  if (h.fire <= 0) {
    const er = arm.error;
    d.x += rnd(-er, er);
    d.y += rnd(-er, er);
    d.z += rnd(-er, er);
    d.normalize();
    loose(h.muz || o, d, v, low ? {who: 'g', pow: ARCHER.power} : {who: 'g', x: 1});
    snd(low ? 'twang' : 'xbow', h.p, {g: 0.5, rank: 'far'});
    order('loose', h.p, 0.15);
    return true;
  }
  return false;
}
export function towerStep(dt: number) {
  wreckStep(dt);
  strayStep(dt);
  for (const w of towers) {
    for (const h of w.men)
      if (h.way) {
        h.t += dt;
        w.climb(h, dt);
        husks.pose(h, dt);
      }
    if (w.burn! > 0) {
      hurtTower(w, Math.min(dt, w.burn!) * BURN.rate);
      w.burn = Math.max(0, w.burn! - dt);
      if (w.hp <= 0) continue;
    }
    const forming = w.grow < 1;
    w.step(dt);
    // A tower close to falling smoulders.
    if (w.life < CRITICAL && rnd() < dt * 5) smoulder(w);
    if (forming && w.grow >= 1) {
      const p = w.m.position;
      fx.dust(p, 9, 1.25, 0.9);
      snd('wood', p, {g: 0.95, d: 14});
      feed('Tower ready');
    }
    if (w.grow < 1) continue;
    if (w.focus && (w.focus.st == 'dead' || w.focus.gone)) w.focus = null;
    const q = quarry(w);
    w.men.forEach((h, i) => {
      if (h.way) return;
      h.t += dt;
      // The player takes the first crewman's place. In tower view that man is shown again, so the
      // post never looks empty.
      if (S.at == w && i == 0 && S.view !== 'cmd') {
        h.gone = 1;
        return;
      }
      manTower(w, h, q, dt);
      husks.pose(h, dt);
    });
  }
}
function smoulder(w: Tower) {
  fx.p(
    0,
    w.x + rnd(-1, 1),
    w.y + rnd(w.low ? 1 : 2, w.deck + 1),
    w.z + rnd(-1, 1),
    rnd(0.3, 0.9),
    rnd(0.8, 1.7),
    rnd(-0.2, 0.3),
    rnd(2.5, 4.5),
    0.35,
    rnd(1.4, 2.4),
    0.13,
    0.11,
    0.11,
    0.5,
    {d: 0.2}
  );
}
// Obstacles and bare foundations follow the towers.
function syncObst() {
  padM.count = 0;
  for (const p of pads) if (!p.tw) padM.setMatrixAt(padM.count++, M4.makeTranslation(p.p));
  upload(padM);
  for (let i = OBST.length; i--;) if (OBST[i].tw) OBST.splice(i, 1);
  pads.forEach(p => OBST.push({x: p.x, z: p.z, r: 2, tw: 1}));
}
// Set once a player has built a tower. From then on nothing prompts for one.
export const BUILT = 'bread-and-bolts-built';
export const buildWait = () => (S.phase === 'war' ? Math.max(0, S.nextBuild - S.t) : S.built < EARLY ? 0 : Math.max(0.01, TRAINING - S.clock));
export function build(pd: Pad, old = false, force = false, low = false) {
  if (pd.tw || pd.ready! > S.t) return;
  if (!old && !force && buildWait() > 0) return;
  const w = new Tower(scene, husks, pd.x, pd.z, old, low);
  towers.push(w);
  pd.tw = w;
  for (let i = 0; i < w.crew; i++) w.add();
  syncObst();
  if (old) {
    w.grow = 1;
    w.m.scale.y = 1;
    return w;
  }
  snd('hammer', pd.p, {g: 1.6, d: 10});
  fx.dust(pd.p, 16, 1.8, 1.5);
  S.built++;
  if (S.raise) {
    S.raise = false;
    keep(BUILT, '1');
  }
  S.nextBuild = S.t + BUILD_GAP;
  select(pd);
}
export function select(pd: Pad | null) {
  S.sel = pd;
  hc.pn = null;
  ringM.visible = false;
  if (pd?.tw) preview(pd, pd.tw.range);
}
export function preview(pd: Pad, range: number) {
  ringM.visible = true;
  ringM.position.set(pd.x, 0, pd.z);
  const p = ringM.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = ((i >> 1) / ((p.count >> 1) - 1)) * 6.2832,
      q = range + (i % 2 ? 0.35 : -0.35),
      x = Math.cos(a) * q,
      z = Math.sin(a) * q;
    const ground = height(pd.x + x, pd.z + z);
    p.setXYZ(i, x, (SHIP ? Math.max(0.2, ground) : ground) + 0.35, z);
  }
  p.needsUpdate = true;
}
export function layFoundations() {
  {
    const n = 130,
      g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 6), 3));
    const ix = [];
    for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    g.setIndex(ix);
    ringM = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color: 0x5fd8c6,
        transparent: true,
        opacity: 0.65,
        side: T.DoubleSide,
        fog: false,
        depthWrite: false
      })
    );
    ringM.frustumCulled = false;
    ringM.visible = false;
    scene.add(ringM);
    markM = new T.Mesh(
      new T.RingGeometry(0.8, 1.05, 4, 1).rotateX(-1.5708),
      new T.MeshBasicMaterial({color: 0xff8468, side: T.DoubleSide, fog: false, depthTest: false, transparent: true})
    );
    markM.visible = false;
    scene.add(markM);
  }
  const pm = hullMat(),
    pk = new Kit();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283;
    pk.box(0.52, 0.28, 0.34, {
      p: [Math.cos(a) * 1.9, 0.05, Math.sin(a) * 1.9],
      r: [0, -a + 1.57, 0],
      c: [0xc9a77c, 0xb08a63][i % 2],
      m: 0,
      ro: 0.95,
      w: 0.16,
      b: 0.07
    });
  }
  for (const a of [0.8, 2.4, 3.9, 5.5]) {
    pk.bar([Math.cos(a) * 1.5, -0.2, Math.sin(a) * 1.5], [Math.cos(a) * 1.5, 1.1, Math.sin(a) * 1.5], 0.05, {c: 0x6b482d, m: 0});
    pk.box(0.02, 0.2, 0.34, {p: [Math.cos(a) * 1.5, 0.98, Math.sin(a) * 1.5 + 0.18], c: 0x2b8a86, m: 0, w: 0.1, b: 0.004});
  }
  padM = new T.InstancedMesh(pk.done(), pm, PADS.length);
  padM.frustumCulled = false;
  padM.castShadow = padM.receiveShadow = true;
  if (PADS.length) scene.add(padM);
  pads = PADS.map(([x, z]) => {
    const p = V(x, height(x, z), z),
      e = document.createElement('div');
    e.className = 'pd';
    e.hidden = true;
    $('hud').append(e);
    return {x, z, p, e, tw: null};
  });
}
