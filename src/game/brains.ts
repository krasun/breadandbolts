// What each raider does from one moment to the next. One function for each thing he can be busy with.
import {free, seek} from '../bodies.ts';
import {V, clamp, lerp, rnd} from '../core.ts';
import {hunt} from './hunt.ts';
import {fight, freshAngle} from './arena.ts';
import {ARENA, GATES, HOME, SAY} from '../place.ts';
import {depthAt} from '../water.ts';
import {chooseTarget} from '../tactics.ts';
import {BEARER, steadiness} from '../waves.ts';
import {STATION, height} from '../world.ts';
import {afloat} from './boats.ts';
import {lob, loose} from './bolts.ts';
import {assault, damageConvoy} from './caravan.ts';
import {hurtTower, towers} from './garrison.ts';
import {allies, duel} from './guards.ts';
import {feed} from './notices.ts';
import {husks, pace, turn} from './people.ts';
import {eyeP} from './player.ts';
import {angry, blocks, hazards, plan, relocate, stand, weave} from './raiders.ts';
import {team} from './roster.ts';
import {RAIDER_ERROR, RAIDER_SHOT, ROAM, TALL, TOWER_HIT, WRECKERS, WRECKING} from './rules.ts';
import {snd} from './sound.ts';
import {O, cb, cc, cd, fx} from './stage.ts';
import {aimPoint, victim} from './villagers.ts';
import {S} from './state.ts';
import type {Circle, Flag, Husk, Vec} from '../types.ts';

// The fallen: they tumble, lie still, then sink into the sand.
function fallen(h: Husk, dt: number) {
  if (h.dt < 7) husks.rag(h, dt);
  else if ((h.dt += dt) > 18) h.gone = 1;
  else if (h.dt > 14) {
    h.pts.forEach(p => (p.y -= dt * 0.25));
    h.gun.y -= dt * 0.25;
  }
}
// The standard-bearer shows himself on open ground, then flees.
function sign(h: Husk, dt: number) {
  turn(h, Math.atan2(S.p.x - h.p.x, S.p.z - h.p.z), dt);
  pace(h, 0, dt);
  h.look = 0;
  if (rnd() < dt * 4) {
    const p = h.pts[12];
    fx.p(2, p.x + rnd(-0.1, 0.1), p.y + rnd(0.4, 1.5), p.z, 0, 0, 0, 0.14, 0.34, 0.1, 6, 4.5, 1.6, 0.8);
  }
  if ((h.wait -= dt) <= 0) {
    h.fled = true;
    plan(h);
    feed('The standard-bearer flees');
  }
}
// A shield wall marches in formation until it reaches its line.
function march(h: Husk, dt: number) {
  const next = h.route[0];
  if (next) {
    // The wall keeps its shape on the way in: every man walks the same line, offset.
    const dx = next.x - h.p.x,
      dz = next.z - h.p.z,
      d = Math.hypot(dx, dz) || 1;
    turn(h, Math.atan2(dx, dz), dt);
    pace(h, h.stag ? 0 : h.sp, dt);
    h.p.x += (dx / d) * h.v * dt;
    h.p.z += (dz / d) * h.v * dt;
    if (d < 0.5) {
      h.route.shift();
      if (!h.route.length) {
        h.sp = 2.7;
        h.lane = next.x;
      }
    }
    h.p.y = height(h.p.x, h.p.z);
    return;
  }
  turn(h, 0, dt);
  pace(h, h.stag ? 0 : h.sp, dt);
  h.p.z += dt * h.v;
  // Step back into line after passing something.
  h.p.x += clamp((h.lane ??= h.p.x) - h.p.x, -0.8 * dt, 0.8 * dt);
  h.p.y = height(h.p.x, h.p.z);
  h.ph = (h.ph + dt * h.v * 0.53) % 1;
  if (h.p.z >= h.breakZ) plan(h);
}
// A sapper at the foot of a tower.
function hack(h: Husk, dt: number) {
  h.v = 0;
  h.blade = 1;
  h.yaw = Math.atan2(h.site!.x - h.p.x, h.site!.z - h.p.z);
  h.swg = Math.max(0, h.swg || 0) + dt * 0.75;
  if (h.swg >= 1) {
    h.swg = 0;
    snd('wood', h.p, {g: 0.9, rank: 'far'});
    fx.dust(h.p);
    hurtTower(h.site!, TOWER_HIT.sapper);
  }
}
// Near the wagons, take on the closest guard, and let go of one who fell or ran.
function matchFoe(h: Husk, hiding: Flag | undefined) {
  const villager = h.foe?.job !== undefined;
  // He leaves a villager for a guard who comes at him.
  if (villager && allies.some(q => q.st !== 'dead' && q.foe === h && q.p.distanceTo(h.p) < 2.4)) h.foe = null;
  if (h.foe && (h.foe.st == 'dead' || (!villager && h.foe.p.distanceTo(h.p) > 9))) {
    h.foe = null;
    h.blade = h.knife ? 1 : 0;
    h.swg = -1;
    h.st = 'run';
    h.sap = 1;
    const a = rnd(-2.7, -0.45);
    h.tgt = V(STATION.x + Math.cos(a) * 9.2, 0, STATION.z + Math.sin(a) * 9.2);
  }
  if (!h.foe && !h.stand && !hiding && (h.sap || h.p.distanceTo(STATION) < 15)) {
    let b: Husk | null = null,
      bd = 5.5;
    for (const q of allies)
      if (q.st != 'dead') {
        const d = q.p.distanceTo(h.p);
        if (d < bd) {
          bd = d;
          b = q;
        }
      }
    if (b) {
      h.foe = b;
      h.haul = null;
      h.swg = -1;
      h.cd = rnd(0.2, 0.8);
    }
  }
}
// What he does on reaching his target, l metres away. Returns false while there is ground to cover.
function arrive(h: Husk, l: number) {
  if (h.gate && l < (h.route?.length ? 5 : 0.9)) {
    if (h.route?.length) h.tgt = h.route.shift()!;
    else plan(h);
  } else if (h.type === 'standard' && l < (h.fled ? 2 : 0.9)) {
    if (!h.fled) {
      h.st = 'sign';
      h.wait = BEARER.stand;
      feed(SAY.signal);
    } else if (h.home.length > 1) {
      h.home.shift();
      plan(h);
    } else h.gone = 1; // Back behind the rocks, out of sight.
  } else if (l < 0.9 && h.type === 'smoke' && !h.spent && !h.slip) {
    h.spent = true;
    h.cell = false;
    assault.screen(h.p);
    plan(h);
  } else if (l < 0.9 && !h.haul && !h.site) {
    h.st = h.sap && !h.slip ? 'sap' : 'cover';
    h.tall = rnd() < TALL;
    h.roam = rnd(...ROAM);
    h.wait = h.slip
      ? Math.max(h.wait || 0, 2.5)
      : h.type === 'shield'
        ? rnd(1.2, 2.4)
        : h.type === 'glint'
          ? rnd(9, 14)
          : rnd(4.2, 7);
    if (h.ambush && !h.slip) h.wait = Infinity;
    h.slip = false;
    h.fire = rnd(2.05, 3.35);
    h.draw = 0;
  } else return false;
  return true;
}
// Bend the direction d around ruins, towers, boulders and engines, always past the same side.
function steer(h: Husk, d: Vec, l: number) {
  for (const o of hazards(h)) {
    const far = o.rock ? 1.2 : 3,
      x = h.p.x - o.x,
      z = h.p.z - o.z,
      r = o.r + (o.rock ? 0.5 : 0.9);
    if (Math.abs(x) >= r + far || Math.abs(z) >= r + far) continue;
    const q = Math.hypot(x, z) || 0.01;
    if (q < r + far && Math.hypot(h.tgt!.x - o.x, h.tgt!.z - o.z) > r - 0.3) {
      const k = clamp((r + far - q) / far) * 1.5 * clamp((l - 0.6) / 2);
      const sides = (h.av ??= new Map<Circle, number>());
      if (!sides.has(o)) sides.set(o, Math.sign(x * d.z - z * d.x) || 1);
      const s = sides.get(o)!;
      d.x += (x / q) * k * 0.8 + (z / q) * s * k * 0.7;
      d.z += (z / q) * k * 0.8 - (x / q) * s * k * 0.7;
    }
  }
}
// Keep a little apart from the others.
function spread(h: Husk, d: Vec) {
  for (const o of husks.L)
    if (o != h && o.st != 'dead') {
      const x = h.p.x - o.p.x,
        z = h.p.z - o.p.z,
        q = x * x + z * z;
      if (q < 2 && q > 0.001) {
        d.x += (x / q) * 0.45;
        d.z += (z / q) * 0.45;
      }
    }
}
function run(h: Husk, dt: number) {
  const d = cc.copy(h.tgt!).sub(h.p).setY(0),
    l = d.length();
  if (!arrive(h, l)) walk(h, d, l, dt);
  h.cr = lerp(h.cr, 0, 1 - Math.exp(-dt * 2.6));
  h.aim = lerp(h.aim, 0, 1 - Math.exp(-dt * 4));
  h.draw = 0;
  // Keep the gaze independent of the stride cycle.
  const glance = 0.043 * Math.sin(h.t * 0.87 + (h.id || 0) * 2.4);
  h.look = lerp(h.look || 0, glance, 1 - Math.exp(-dt * 4));
}
// One step towards the target. d: the way there, l: how far.
function walk(h: Husk, d: Vec, l: number, dt: number) {
  d.divideScalar(l || 1);
  // A volunteer's place moves along with the ram, so a way around is soon out of date: he waits longer.
  const by = seek(h, h.tgt!.x, h.tgt!.z, dt, blocks, h.haul ? 2 : undefined);
  if (by) d.set(by[0] - h.p.x, 0, by[1] - h.p.z).normalize();
  else steer(h, d, l);
  spread(h, d);
  if (GATES && rnd() < dt * (h.knife ? 2.4 : 1.2)) weave(h);
  const flee = h.dodge > 0 && !by;
  if (flee) {
    const x = d.x,
      z = d.z;
    d.x += z * h.side * 1.3;
    d.z -= x * h.side * 1.3;
  }
  const k3 = 1 - Math.exp(-dt * (flee ? 8 : 3.5));
  h.sx = lerp(h.sx ?? d.x, d.x, k3);
  h.sz = lerp(h.sz ?? d.z, d.z, k3);
  if (by) {
    h.sx = d.x;
    h.sz = d.z;
  }
  const off = turn(h, Math.atan2(h.sx, h.sz), dt, by || flee ? 4 : 2.2);
  pace(
    h,
    (GATES && depthAt(h.p.x, h.p.z) > 0.15 ? 0.6 : 1) * // The river slows everyone who wades through it.
    (h.stag > 0 ? h.sp * 0.35 : flee ? h.sp * 1.25 : h.sp) *
      (by ? clamp(1.2 - off * 1.3, 0.06, 0.8) : clamp(1.15 - off * 0.7, 0.2, 1)) *
      clamp(l / 1.3, 0.35, 1),
    dt
  );
  h.p.x += Math.sin(h.yaw) * h.v * dt;
  h.p.z += Math.cos(h.yaw) * h.v * dt;
  h.last || (h.last = h.p.clone());
  h.stuck = h.v > 0.3 && h.last.distanceTo(h.p) < 0.6 ? (h.stuck || 0) + dt : 0;
  if (!h.stuck) h.last.copy(h.p);
  // Hemmed in, no way around has brought him closer, or his goal is inside something solid: go
  // somewhere else. A sapper's goal is the foot of a tower, which counts as solid, and a volunteer's
  // is his place at the ram, which may move clear of it.
  const lost = h.nav!.tries > (h.site || h.haul || free(h.tgt!.x, h.tgt!.z, 0.3) ? 2 : 0);
  if (h.stuck > 7 || lost) {
    if (h.route?.length) h.tgt = h.route.shift()!;
    else plan(h, !!h.stage);
    h.stuck = h.nav!.tries = 0;
    // Never move the goal into something solid, where he could not arrive.
    const x = h.tgt!.x + rnd(-2, 2);
    if (free(x, h.tgt!.z, 0.5)) h.tgt!.x = x;
  }
}
// At the wagons, tearing them apart. place: how many are already at it.
function wreck(h: Husk, dt: number, place: number) {
  turn(h, Math.atan2(STATION.x - h.p.x, STATION.z - h.p.z), dt);
  pace(h, 0, dt);
  h.look = 0;
  h.cr = lerp(h.cr, 0.12, 1 - Math.exp(-dt * 2.6));
  if (!S.over) {
    if (place < WRECKERS) damageConvoy(dt * (WRECKING.base + S.wave * WRECKING.wave),
      'Raiders overran the wagons. Cover the approach with an archer tower.');
    if (rnd() < dt * 3) snd('wood', h.p, {g: 0.5, rank: 'far'});
  }
}
// The point he aims at: you, a tower or the caravan. He leads you a little when you move.
function mark(h: Husk) {
  const e = eyeP(cd);
  const T0 =
    h.aimAt === 'p'
      ? cb.copy(e).setY(e.y - 0.2)
      : h.aimAt === 'c'
        ? ARENA && h.prey
          ? cb.copy(h.prey.pts[2]).add(h.prey.pts[3]).multiplyScalar(0.5)
          : GATES
          ? aimPoint(h, cb)
          : cb.set(STATION.x, STATION.y + 1.6, STATION.z)
        : cb.set(h.aimAt!.x, h.aimAt!.y + (h.type !== 'lob' ? h.aimAt!.deck + 0.6 : h.aimAt!.low ? 1.5 : 3), h.aimAt!.z);
  if (h.aimAt === 'p' && S.view === 'archer') {
    const lead = Math.min(0.6, T0.distanceTo(h.p) / 65) * (h.type === 'glint' ? 0.85 : h.type === 'sling' ? 0.6 : 0.4);
    T0.x += S.vx * lead;
    T0.z += S.vz * lead;
  }
  return T0;
}
// Nock, draw, hold and loose.
function shoot(h: Husk, dt: number, mad: boolean) {
  if (mad) h.aimAt = 'p';
  else if (h.ambush && !h.boat) h.aimAt = 'c';
  else if (!h.aimAt || (typeof h.aimAt === 'object' && !towers.includes(h.aimAt))) h.aimAt = chooseTarget(h, towers, S);
  const T0 = mark(h);
  const off = turn(h, Math.atan2(T0.x - h.p.x, T0.z - h.p.z), dt);
  pace(h, 0, dt);
  h.look = lerp(h.look || 0, 0, dt * 4);
  if (!(h.fire < 1.2 && off > 0.35)) h.fire -= h.stag > 0 ? 0 : dt;
  const up = h.fire < 1.5,
    bow = h.type !== 'shield' || h.bow,
    mine = h.aimAt === 'p';
  if (mine || ARENA) h.roam -= dt;
  h.cr = lerp(h.cr, !bow ? 0.1 : up || (mine && h.tall) ? 0 : 1, 1 - Math.exp(-dt * 3));
  h.aim = lerp(h.aim, up && bow ? 1 : 0, 1 - Math.exp(-dt * 5));
  h.draw = clamp(1.15 - h.fire);
  const v = RAIDER_SHOT[h.type]!.speed,
    o = cc.copy(h.p).setY(h.p.y + 1.5),
    d = lob(o, T0, v, O);
  h.aimP = clamp(d.y * 1.5, -0.6, 0.9);
  if (h.fire <= 0 && bow) release(h, h.muz || o, T0, d);
  if (h.st === 'cover' && !mad && !ARENA && (h.wait -= dt) < 0 && (!bow || h.fire > (h.type === 'sling' ? 0.9 : 1.6))) plan(h);
}
// Let the shot go from the muzzle towards T0, then get ready for the next one.
function release(h: Husk, muzzle: Vec, T0: Vec, d: Vec) {
  const shot = RAIDER_SHOT[h.type]!,
    mine = h.aimAt === 'p';
  const v = shot.speed;
  lob(muzzle, T0, v, d);
  const er =
    (h.aimAt == 'p' ? lerp(RAIDER_ERROR.first, RAIDER_ERROR.last, S.wave / 4) * steadiness(team.humans) : GATES && h.aimAt === 'c' ? RAIDER_ERROR.villager : RAIDER_ERROR.other) *
    (h.type == 'glint' ? 0.55 : h.type == 'chief' ? 0.7 : 1) *
    (h.aimAt != 'p' ? 1 : h.type == 'sling' ? [0.5, 1.4, 2.2][S.pose] : S.pose ? 1.35 : 1);
  d.x += rnd(-er, er);
  d.y += rnd(-er, er);
  d.z += rnd(-er, er);
  d.normalize();
  loose(muzzle, d, v, {who: 'e', fire: h.type == 'lob', at: h.aimAt, stone: h.type == 'sling', dmg: ARENA ? Math.ceil(shot.damage * 0.3) : shot.damage, ...(h.hill && {spear: true})});
  if (GATES) h.prey = null;
  snd(h.type == 'glint' ? 'xbow' : h.type == 'sling' ? 'swish' : 'twang', h.p, {g: 0.75, rank: 'far'});
  h.aimAt = null;
  h.fire = rnd(...shot.reload) * (ARENA ? (h.type === 'sling' ? 1.7 : h.type === 'chief' ? 1.6 : 1.4) : 1);
  if (mine || ARENA) {
    h.tall = rnd() < TALL;
    if (h.roam <= 0) ARENA ? freshAngle(h) : relocate(h);
  }
}
// Whatever he is busy with this moment. Returns true if he stood at the wagons, tearing.
function act(h: Husk, dt: number, wrecking: number) {
  if (HOME) return hunt(h, dt);
  if (ARENA) return fight(h,dt,shoot);
  if (h.boat) {
    afloat(h, dt, shoot);
    return;
  }
  const mad = angry(h),
    hiding = h.slip && h.hide > 0 && h.st === 'run';
  if (mad && !h.stand && !hiding) stand(h);
  if (h.st === 'crew') return; // His engine moves him.
  if (h.st === 'sign') sign(h, dt);
  else if (h.st === 'rank') return march(h, dt);
  else {
    if (h.site && !towers.includes(h.site)) {
      h.site = null;
      h.blade = 0;
      plan(h);
    }
    if (h.site && !(h.dodge > 0) && h.p.distanceTo(h.site.m.position) < 3.6) return hack(h, dt);
    matchFoe(h, hiding);
    if (h.foe) duel(h, h.foe, dt);
    else if (h.st === 'run') run(h, dt);
    else if (GATES && h.st === 'sap') {
      // Among the houses he goes for the nearest villager.
      h.foe = victim(h);
      h.swg = -1;
      h.cd = rnd(0.2, 0.8);
    } else if (h.st === 'sap') {
      wreck(h, dt, wrecking);
      h.p.y = height(h.p.x, h.p.z);
      return !S.over;
    } else shoot(h, dt, mad);
  }
  h.p.y = height(h.p.x, h.p.z);
}
export function brains(dt: number) {
  let wrecking = 0;
  for (const h of husks.L) {
    if (h.st === 'dead') {
      fallen(h, dt);
      continue;
    }
    h.t += dt;
    h.stag = Math.max(0, h.stag - dt);
    if (h.scare > 0) h.scare -= dt;
    if (h.hide > 0) h.hide -= dt;
    if (h.dodge > 0) h.dodge -= dt;
    if (act(h, dt, wrecking)) wrecking++;
    husks.pose(h, dt);
  }
  // Clear the oldest bodies when there are too many people to draw.
  let extra = husks.L.length - 90;
  for (const h of husks.L)
    if (extra > 0 && h.st === 'dead' && !h.gone) {
      h.gone = 1;
      extra--;
    }
  husks.L = husks.L.filter((h: Husk) => !h.gone);
}
