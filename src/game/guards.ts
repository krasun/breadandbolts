// The wagon guards, and hand to hand fighting on both sides.
import {seek} from '../bodies.ts';
import {V, lerp, rnd} from '../core.ts';
import {STATION, height} from '../world.ts';
import {fallIn, holdSand} from './arena.ts';
import {deckhands, standGuard} from './boats.ts';
import {feed} from './notices.ts';
import {husks, pace, turn} from './people.ts';
import {blocks, killHusk} from './raiders.ts';
import {KNIFE, POSTS} from './rules.ts';
import {snd} from './sound.ts';
import {W, cb, fx} from './stage.ts';
import {hc} from './state.ts';
import {ARENA, GATES, SHIP, doorstep} from '../place.ts';
import {HOME, ROUND} from '../towers.ts';
import {hurtVillager} from './villagers.ts';
import type {Husk, Vec, XZ} from '../types.ts';

// ---------- hand to hand: caravan guards against raiders who reach the wagons ----------
export function clearGuards() {
  husks.G = [];
  allies = [];
}
export function fallGuard(h: Husk, impulse: Vec) {
  h.hp = 0;
  h.foe = null;
  husks.kill(h, impulse);
  if (h.tower) {
    const crew = h.tower.men;
    crew.splice(crew.indexOf(h), 1);
    hc.pn = null;
  }
  feed('Guard down');
}
// Fallen men remain in the render list, separate from the active garrison.
function fallenGuards(dt: number) {
  let expired = false;
  for (const h of husks.G)
    if (h.st === 'dead') {
      if (h.dt < 7) husks.rag(h, dt);
      else if ((h.dt += dt) > 16) {
        h.gone = 1;
        expired = true;
      }
    }
  if (expired) {
    husks.G = husks.G.filter((h: Husk) => h.st !== 'dead' || !h.gone);
    allies = allies.filter((h: Husk) => !h.gone);
  }
}
export let allies: Husk[] = [];
// The first guards stand at their posts. Replacements run out of the salt mine.
export function muster(fresh = false) {
  if (ARENA) {
    allies = fallIn();
    return;
  }
  allies = allies.filter((h: Husk) => h.st != 'dead');
  POSTS.forEach((q, i) => {
    if (allies.some((h: Husk) => h.post == i)) return;
    const m = W.mine,
      // At the Mountain Gates they stand one behind the other inside their house, in line with its door.
      inside = GATES && doorstep(HOME, -0.9 - 0.34 * i),
      x = fresh ? (inside ? inside[0] : m.x - i * 0.5) : STATION.x + q[0],
      z = fresh ? (inside ? inside[1] : m.z + (i % 2 ? 0.5 : -0.5)) : STATION.z + q[1],
      h = husks.guard(V(x, fresh ? m.y : height(x, z), z));
    Object.assign(h, {
      way: fresh
        ? [
            ...(GATES ? ROUND.map(p => [...p] as XZ) : ([[m.x + 5, -55.6], [-24, -55.3]] as XZ[]))
          ]
        : [],
      ally: 1,
      blade: 1,
      swg: -1,
      post: i,
      yaw: fresh ? Math.PI / 2 : Math.PI,
      cd: rnd(0.3, 1),
      sp: 2.3,
      f: null,
      blk: 0
    });
    if (SHIP) standGuard(h, i, fresh);
    allies.push(h);
  });
}
export function duel(h: Husk, f: Husk, dt: number) {
  const dx = f.p.x - h.p.x,
    dz = f.p.z - h.p.z,
    d = Math.hypot(dx, dz) || 0.01,
    by = d > 1.7 && seek(h, f.p.x, f.p.z, dt, blocks);
  if (by) {
    turn(h, Math.atan2(by[0] - h.p.x, by[1] - h.p.z), dt, 3.6);
    pace(h, h.knife ? KNIFE.pace : 3, dt);
    h.p.x += Math.sin(h.yaw) * h.v * dt;
    h.p.z += Math.cos(h.yaw) * h.v * dt;
    h.swg = -1;
    return;
  }
  const off = turn(h, Math.atan2(dx, dz), dt, 3.6);
  h.blade = 1;
  h.aim = lerp(h.aim, 0, 1 - Math.exp(-dt * 6));
  h.cr = lerp(h.cr, 0.1, 1 - Math.exp(-dt * 5));
  h.draw = 0;
  h.look = 0;
  h.blk = Math.max(0, (h.blk || 0) - dt * 3);
  pace(h, d > 1.35 ? Math.min(h.knife ? KNIFE.pace : 3, d * 1.5) : 0, dt);
  const mv = Math.min(h.v * dt, Math.max(0, d - 1.12));
  h.p.x += (dx / d) * mv;
  h.p.z += (dz / d) * mv;
  if (d < 0.98) {
    h.p.x -= (dx / d) * dt * 0.8;
    h.p.z -= (dz / d) * dt * 0.8;
  }
  h.cd -= dt;
  if (!(h.swg >= 0) && d < 1.55 && h.cd < 0 && !(h.stag > 0.2) && off < 0.5) {
    h.swg = 0;
    h.done = 0;
  }
  if (h.swg >= 0) {
    h.swg += dt / (h.type == 'chief' ? 0.95 : 0.78);
    if (h.swg > 0.48 && !h.done) {
      h.done = 1;
      snd('swish', h.p, {g: 0.6, rank: 'far'});
      if (d < 1.7 && f.st != 'dead') {
        const at = f.pts[2]
          .clone()
          .add(f.pts[3])
          .multiplyScalar(0.5)
          .addScaledVector(cb.set(-dx / d, 0, -dz / d), 0.18);
        if (rnd() < (f.ally ? 0.45 : 0.34) && !(f.stag > 0.2)) {
          f.blk = 1;
          f.stag = 0.28;
          snd('sword', at, {g: 0.75, rank: 'far'});
          fx.sparks(at, 9, [5, 3.4, 1.6], 0.5);
        } else {
          snd('stick', at, {g: 0.8, rank: 'far'});
          for (let i = 0; i < 5; i++)
            fx.p(
              0,
              at.x,
              at.y,
              at.z,
              rnd(-0.6, 0.6),
              rnd(0.1, 0.8),
              rnd(-0.6, 0.6),
              rnd(0.3, 0.7),
              0.05,
              0.34,
              0.62,
              0.48,
              0.38,
              0.45,
              {d: 3}
            );
          f.stag = 0.55;
          f.hp -= h.type == 'chief' ? 1.6 : h.knife ? (f.job !== undefined ? KNIFE.villager : KNIFE.guard) : f.job !== undefined ? 1 : 0.5;
          if (f.hp <= 0 || f.type == 'chief') {
            const im = V((dx / d) * 2.6, 0.2, (dz / d) * 2.6);
            if (f.guard) {
              fallGuard(f, im);
            } else if (f.job !== undefined) hurtVillager(f, 0, im);
            else {
              if (f.type == 'chief') f.hp += 0.5;
              killHusk(f, im, 'body', 'm');
            }
          }
        }
      }
    }
    if (h.swg >= 1) {
      h.swg = -1;
      h.cd = rnd(0.35, 1.1);
    }
  }
}
export function guards(dt: number) {
  fallenGuards(dt);
  if (SHIP) return deckhands(dt);
  if (ARENA) return holdSand(dt);
  for (const h of allies) {
    if (h.st === 'dead') continue;
    h.t += dt;
    h.stag = Math.max(0, h.stag - dt);
    if (h.foe && (h.foe.st == 'dead' || h.foe.gone || h.foe.p.distanceTo(STATION) > 21)) h.foe = null;
    if (!h.foe) {
      let b: Husk | null = null,
        bd = 9.5;
      for (const q of husks.L)
        if (q.st != 'dead' && q.p.distanceTo(STATION) < 18 && allies.filter(o => o.foe == q).length < 2) {
          const d = q.p.distanceTo(h.p);
          if (d < bd) {
            bd = d;
            b = q;
          }
        }
      h.foe = b;
    }
    if (h.foe) duel(h, h.foe, dt);
    else {
      h.swg = -1;
      const [x, z] = h.way![0] || [STATION.x + POSTS[h.post][0], STATION.z + POSTS[h.post][1]],
        l = Math.hypot(x - h.p.x, z - h.p.z);
      if (h.way!.length && l < 1) h.way!.shift();
      if (l > 0.5) {
        const by = seek(h, x, z, dt, blocks) || [x, z];
        turn(h, Math.atan2(by[0] - h.p.x, by[1] - h.p.z), dt);
        pace(h, Math.min(l > 5 || h.way!.length ? 4.4 : 1.6, l + 0.6), dt);
        h.p.x += Math.sin(h.yaw) * h.v * dt;
        h.p.z += Math.cos(h.yaw) * h.v * dt;
      } else {
        pace(h, 0, dt);
        turn(h, Math.PI + Math.sin(h.t * 0.2 + h.post) * 0.3, dt);
      }
      h.cr = lerp(h.cr, 0, dt * 3);
      h.look = Math.sin(h.t * 0.5 + h.post * 2) * 0.4;
    }
    h.p.y = height(h.p.x, h.p.z);
    husks.pose(h, dt);
  }
}
