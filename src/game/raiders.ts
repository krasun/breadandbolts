// Raiders: how they arrive, choose where to go, take fright, turn on you and fall. Their every step is in brains.js.
import {free, near} from '../bodies.ts';
import {V, clamp, rnd} from '../core.ts';
import {ARENA, GATES, HOME, PERCHES, SHIP} from '../place.ts';
import {PACE, arrival, entry, flank, hideout, openGround, origin, takeCover, wallLane} from '../tactics.ts';
import {BEARER} from '../waves.ts';
import {OBST, STATION, height} from '../world.ts';
import {shy} from './arena.ts';
import {flight, lob} from './bolts.ts';
import {setOut} from './boats.ts';
import {assault, bulk} from './caravan.ts';
import {popShield} from './debris.ts';
import {towers} from './garrison.ts';
import {feed, say, saying} from './notices.ts';
import {husks} from './people.ts';
import {eyeP} from './player.ts';
import {ENGINES, KNIFE, NEAR, RAIDER_SHOT, REACH, ROAM, SCARE, SHOOTERS, TALL} from './rules.ts';
import {order, snd} from './sound.ts';
import {W, fx} from './stage.ts';
import {S} from './state.ts';
import {vantage, victim} from './villagers.ts';
import type {EngineType, HitPart, Husk, Killer, Origin, RaiderType, Shot, Vec, WaveType} from '../types.ts';

export let boss: Husk | null = null;
export const alive = () => husks.L.reduce((n, h: Husk) => n + +(h.st != 'dead'), 0);
// Everyone sets out from hiding, far beyond the aqueduct. Tests can put them down near it.
// An engine or a shield wall is not one raider, so nothing comes back for those.
export function spawn(type: RaiderType, side?: number, near?: boolean, from?: Origin, wave?: number): Husk;
export function spawn(type: WaveType, side?: number, near?: boolean, from?: Origin, wave?: number): Husk | undefined;
export function spawn(type: WaveType, side = 0, near = false, from = origin(side), wave = S.wave) {
  if (SHIP) return setOut(type, side, wave);
  if (ENGINES.includes(type)) return assault.deploy(type as EngineType, side, near) as undefined;
  if (type === 'wall') {
    // Advance abreast through the open lane, with archers in the second rank.
    const x = wallLane(wave),
      way = arrival('wall', x),
      [u, v] = near ? [x, -167] : way.start;
    for (const [dx, dz] of [
      [-1, 0],
      [0, 0],
      [1, 0],
      [-0.55, -1.8],
      [0.55, -1.8]
    ]) {
      const h = husks.spawn(dz ? 'husk' : 'shield', V(u + dx, height(u + dx, v + dz), v + dz));
      h.st = 'rank';
      h.breakZ = -115 + dz;
      h.sp = near ? 2.7 : way.pace;
      h.route = near ? [] : way.route.map(([a, b]) => V(a + dx, 0, b + dz));
    }
    return;
  }
  const hill = type === 'hill',
    {start, route} = entry(side, husks.L, near ? null : from, hill),
    gate = route.shift();
  const knife = type === 'knife',
    h = husks.spawn((hill || knife ? 'husk' : type) as RaiderType, start);
  if (hill) h.hill = true;
  // Half the life of others, and never a bow.
  if (knife) Object.assign(h, {knife, blade: 1, swg: -1, hp: KNIFE.life, maxHP: KNIFE.life});
  if (type === 'smoke') h.cell = true;
  if (type === 'sapper') {
    h.blade = 1;
    h.swg = -1;
  }
  if (type === 'standard') {
    h.spot = openGround()!;
    h.home = [...route.map((p: Vec) => p.clone()).reverse(), gate!.clone(), start.clone()];
  }
  h.gate = true;
  h.route = route;
  h.tgt = gate!;
  h.yaw = Math.atan2(gate!.x - start.x, gate!.z - start.z);
  h.sp = route.length ? PACE : type === 'shield' ? 2.9 : rnd(3.4, 4.2);
  if (type === 'chief') {
    boss = h;
  }
  return h;
}
// Someone who is simply there, such as the crew of a boat.
export function spawnAt(type: RaiderType, p: Vec): Husk {
  const h = husks.spawn(type, p);
  if (type === 'chief') boss = h;
  return h;
}
// Put a newcomer this many metres further along his way in, but still short of his arch.
export function advance(h: Husk, metres: number) {
  for (;;) {
    const to = h.tgt!,
      x = to.x - h.p.x,
      z = to.z - h.p.z,
      d = Math.hypot(x, z);
    h.yaw = Math.atan2(x, z);
    if (h.route.length && metres >= d) {
      metres -= d;
      h.p.set(to.x, 0, to.z);
      h.tgt = h.route.shift()!;
      continue;
    }
    const k = Math.min(metres, Math.max(0, d - 1.5)) / (d || 1);
    h.p.x += x * k;
    h.p.z += z * k;
    h.p.y = height(h.p.x, h.p.z);
    return;
  }
}
// Which side a group comes from at the Mountain Gates: mostly the one you do not watch from your crag.
export function sly(side: number): number {
  if (!GATES || !side || !S.mound) return side;
  const away = PERCHES[S.perch || 0].x < 0 ? 1 : -1;
  return rnd() < 0.65 ? away : side;
}
// Someone who runs in the open and sees your arbalest on him does not run straight.
const gaze = V();
export function weave(h: Husk) {
  if (h.dodge > 0 || h.gate || S.dead || S.view !== 'archer' || !S.want || h.type === 'shield') return;
  gaze.set(h.p.x - S.p.x, h.p.y + 1 - eyeP(aside).y, h.p.z - S.p.z);
  const far = gaze.length();
  if (far > 170 || far < 12) return;
  gaze.divideScalar(far);
  const c = Math.cos(S.pitch),
    on = -Math.sin(S.yaw) * c * gaze.x + Math.sin(S.pitch) * gaze.y - Math.cos(S.yaw) * c * gaze.z;
  if (on < 0.9992) return; // About two degrees.
  h.side = rnd() < 0.5 ? 1 : -1;
  h.dodge = rnd(0.45, 0.8);
}
const aside = V();
// Decide where to go next: his task, then cover to cover, and finally the wagons.
export function plan(h: Husk, reroute = false) {
  h.st = 'run';
  h.stand = h.slip = false;
  h.av = null;
  h.aimAt = null;
  h.sx = h.sz = undefined;
  h.last = null;
  h.stuck = 0;
  h.gate = false;
  h.haul = null;
  h.draw = 0;
  if (h.ambush) {
    h.tgt = h.ambush.clone();
    h.sp = 3.8;
    return;
  }
  if (h.type === 'standard') {
    h.tgt = (h.fled ? h.home[0] : h.spot).clone();
    h.sp = h.fled ? PACE : 4.4;
    return;
  }
  if (h.type === 'sapper') {
    // Sappers come ashore on foot. Only ranged attacks can reach an island.
    const site = towers.filter(w => !w.island).sort((a, b) => a.m.position.distanceTo(h.p) - b.m.position.distanceTo(h.p))[0];
    if (site) {
      h.site = site;
      h.tgt = site.m.position.clone();
      h.tgt.z -= 2;
      h.sp = 4.25;
      return;
    }
    h.blade = 0;
  }
  if (h.type === 'smoke' && !h.spent) {
    h.tgt = V(h.p.x < 0 ? -11 : 18, 0, -116);
    h.sp = 4.4;
    return;
  }
  // Knife runners stop for nothing on their way to the houses.
  if (h.knife) h.sap = 1;
  // Hillmen run straight at the village and throw from close by.
  if (h.hill && !h.sap) {
    const prey = victim(h);
    h.prey = prey;
    if (prey && (h.stage || 0) < 3) {
      if (!reroute) h.stage = (h.stage || 0) + 1;
      const a = Math.atan2(h.p.x - prey.p.x, h.p.z - prey.p.z) + rnd(-0.5, 0.5);
      h.tgt = V(prey.p.x + Math.sin(a) * 17, 0, prey.p.z + Math.cos(a) * 17);
      h.sp = 4.9;
      if (free(h.tgt.x, h.tgt.z, 0.5)) return;
    }
  }
  if (!reroute) h.stage = (h.stage || 0) + 1;
  h.sp = h.type === 'shield' ? 2.65 : h.type === 'lob' ? 3.1 : rnd(3.35, 4.1);
  const stages = h.type === 'shield' ? 1 : h.type === 'glint' ? 4 : h.type === 'sling' ? 3 : 2;
  // At the Mountain Gates archers do not walk into the houses. They go from one clear shot to the next.
  if (GATES && !h.sap && !h.knife && h.stage! <= 7 && ['husk', 'glint', 'sling'].includes(h.type)) {
    const site = vantage(h, W.cover);
    h.keen = !!site;
    if (site) {
      h.tgt = site;
      return;
    }
  }
  if (h.stage! <= stages && !h.sap) {
    const site = takeCover(h, W.cover, husks.L, towers);
    if (site) {
      h.tgt = site;
      return;
    }
  }
  // Ashore at the Crossing nobody has wagons to run to: he shoots from one place after another.
  if (SHIP) {
    const site = takeCover(h, W.cover, husks.L, towers);
    h.tgt = site || h.p.clone().add(V(rnd(-7, 7), 0, rnd(-3, 3)));
    if (!site && !free(h.tgt.x, h.tgt.z, 0.5)) h.tgt.copy(h.p);
    return;
  }
  h.sap = 1;
  if (h.knife) h.sp = KNIFE.pace;
  const a = clamp(Math.atan2(h.p.z - STATION.z, h.p.x - STATION.x) + rnd(-0.4, 0.4), -2.85, -0.3);
  h.tgt = V(STATION.x + Math.cos(a) * 9.2, 0, STATION.z + Math.sin(a) * 9.2);
  for (let i = 1; i < 9 && !free(h.tgt.x, h.tgt.z, 0.5); i++) {
    const b = a + (i % 2 ? 0.08 : -0.08) * i;
    h.tgt.set(STATION.x + Math.cos(b) * 9.2, 0, STATION.z + Math.sin(b) * 9.2);
  }
}
export function clearRaiders() {
  husks.L = [];
  boss = null;
}
// Out for your blood: you wounded him or nearly did, and he can reach you.
export const angry = (h: Husk) => !h.boat && !h.knife && (h.grudge || h.scare > 0) && !S.dead && h.p.distanceTo(S.p) < REACH;
// Run to another place to shoot from, forgetting everything else.
function dash(h: Husk, site: Vec, sp: number) {
  Object.assign(h, {
    st: 'run',
    tgt: site,
    slip: true,
    hide: 6,
    sp,
    stand: false,
    route: [],
    gate: false,
    site: null,
    foe: null,
    haul: null,
    blade: 0,
    swg: -1,
    aimAt: null,
    draw: 0,
    av: null,
    stuck: 0,
    last: null,
    sx: undefined,
    sz: undefined
  });
}
// Look for another place with a clear shot at you.
export function relocate(h: Husk) {
  const at = eyeP(V());
  at.y -= 0.2;
  const site = flank(h, S.p, W.cover, husks.L, towers, (x, z) => {
    const o = V(x, height(x, z) + 1.5, z),
      v = RAIDER_SHOT[h.type]!.speed,
      end = flight.predict(o, lob(o, at, v).multiplyScalar(v), {who: 'e'});
    return !end || end.point.distanceTo(at) < 4; // Your own cover does not put him off.
  });
  if (site) dash(h, site, h.grudge ? 3.8 : 5);
  else h.roam = 2;
}
// Turn on you: drop everything and shoot from here.
export function stand(h: Husk) {
  if (h.type === 'shield') {
    if (h.shP) popShield(h, V());
    h.broken = h.bow = true;
  }
  Object.assign(h, {
    st: 'cover',
    stand: true,
    slip: false,
    tall: !(h.scare > 0) && rnd() < TALL,
    roam: rnd(...ROAM),
    tgt: h.p.clone(),
    route: [],
    gate: false,
    site: null,
    foe: null,
    haul: null,
    blade: 0,
    swg: -1,
    aimAt: 'p',
    draw: 0,
    fire: clamp(h.fire, 1.2, h.grudge ? 1.8 : 3),
    wait: rnd(2, 4)
  });
}
const armed = (h: Husk) =>
  !h.knife &&
  (SHOOTERS.includes(h.type) || h.bow || (h.type === 'sapper' && !h.site && !h.blade) || (h.type === 'smoke' && h.spent));
// A bolt struck or passed him at p.
function startle(h: Husk, p: Vec) {
  h.stag = Math.max(h.stag, 0.25);
  if (ARENA) return shy(h);
  if (h.boat) return; // No retreat to the open field.
  if (h.st === 'crew') return;
  if (h.grudge || armed(h)) {
    h.scare = SCARE;
    if (h.fire >= 0.24) h.fire = Math.max(h.fire, rnd(2.2, 3)); // Too late to stop a shot about to leave.
    if (angry(h)) {
      const site = !h.grudge && !h.stand && h.st !== 'cover' && !(h.hide > 0) && hideout(h, W.cover, husks.L, towers);
      if (site) dash(h, site, 5);
      h.tall = false;
      h.roam = 0;
      return;
    }
  }
  if (h.st === 'rank') {
    h.stag = Math.max(h.stag, 0.7);
    return;
  } // The wall halts behind its shields.
  if (h.st === 'sign') {
    h.fled = true;
    feed('The standard-bearer flees');
  }
  if (h.st === 'sign' || h.st === 'cover' || h.st === 'sap') plan(h);
  h.dodge = rnd(0.8, 1.2);
  h.side = Math.sign((h.p.x - p.x) * Math.cos(h.yaw) - (h.p.z - p.z) * Math.sin(h.yaw)) || 1;
}
// The bolt has flown from o to a.p. People notice once it is past them or has struck.
export function alarm(a: Shot, o: Vec) {
  const dx = a.p.x - o.x,
    dy = a.p.y - o.y,
    dz = a.p.z - o.z,
    ll = dx * dx + dy * dy + dz * dz || 1;
  for (const h of husks.L) {
    if (h.st === 'dead' || h.gone || a.near?.has(h)) continue;
    const x = h.p.x - o.x,
      y = h.p.y + 1 - o.y,
      z = h.p.z - o.z,
      f = (x * dx + y * dy + z * dz) / ll,
      k = clamp(f);
    if ((f >= 1 && !a.dead) || Math.hypot(x - dx * k, y - dy * k, z - dz * k) > NEAR) continue;
    (a.near ??= new Set()).add(h);
    startle(h, a.p);
  }
}
// Someone looking for a way around also counts the people standing still close by.
export const blocks = (h: Husk) => [
  ...bulk(),
  ...[husks.L, husks.G]
    .flatMap(l =>
      l.filter(
        o =>
          o !== h &&
          o !== h.foe &&
          o.st !== 'dead' &&
          !o.gone &&
          !o.tower &&
          (o.v < 0.3 || o.st === 'crew') &&
          o.p.distanceTo(h.p) < 14
      )
    )
    .map(o => ({x: o.p.x, z: o.p.z, r: 0.3}))
];
// What a runner steers around: ruins and towers, boulders close by, and engines.
export const hazards = (h: Husk) => [
  ...OBST,
  ...near(h.p.x, h.p.z).filter(o => o.rock),
  ...assault.engines.filter(m => m !== h.haul).map(m => m.round)
];
// Count only health actually taken, including a wound finished by someone else.
const tally = () => ({kills: 0, damage: 0});
export const scores = {you: tally(), guards: tally(), crew: tally(), hunters: tally()};
export function resetScores() {
  for (const row of Object.values(scores)) row.damage = row.kills = 0;
}
// By default a hit finishes a regular raider. The chief has his own damage rules.
export function killHusk(h: Husk, imp: Vec, part: HitPart | 'pot', by: Killer, own = by === 'p', amount = h.hp) {
  if (h.st === 'dead') return;
  if (h.type === 'chief')
    amount = part === 'head' ? 2.5 : part === 'pot' ? 3 : by === 'g' || by === 'hunter' ? 0.35 : by === 'x' ? 1.8 : 1;
  const lost = Math.min(amount, h.hp);
  h.hp -= amount;
  if (!S.over && by !== 'e') {
    const row = own ? scores.you : by === 'm' ? scores.guards : by === 'hunter' ? scores.hunters : scores.crew;
    row.damage += lost;
    if (h.hp <= 0) row.kills++;
  }
  if (h.hp > 0) {
    if (h.type === 'chief') {
      h.stag = 0.8;
      snd('metal', h.p);
    }
    return;
  }
  husks.kill(h, imp, part === 'head');
  if (own && !S.over) S.kills++;
  h.yours = own;
  if (!HOME && h.type == 'chief') feed('Tacfarinas is down');
}
// Only your own bolt, or a jar you set off, wins the standard. The crews then reload faster for a while.
export function takeStandard(h: Husk) {
  if (h.type !== 'standard' || h.st !== 'dead' || h.won || S.over) return;
  h.won = true;
  S.rally = S.clock + BEARER.rally;
  if (saying()) feed('The tower crews rally');
  else say('The crews rally', 3);
  for (const w of towers) if (w.grow >= 1) fx.sparks(V(w.x, w.y + w.deck + 1.2, w.z), 8, [5, 3.8, 1.4], 0.4);
  order('hold', STATION);
}
export const onField = () => husks.L.reduce((n, h: Husk) => n + +(h.st !== 'dead' && h.p.z > -215), 0);
