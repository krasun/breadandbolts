// Everyone on the field, and what their falls and footsteps stir up.
import {Husks} from '../actors.ts';
import {settle as keepClear, solid} from '../bodies.ts';
import {V, clamp, lerp} from '../core.ts';
import {shake} from '../feel.ts';
import {height} from '../world.ts';
import {bulk} from './caravan.ts';
import {footprint} from './footprints.ts';
import {PADS} from './rules.ts';
import {snd} from './sound.ts';
import {dOf2, fx, scene} from './stage.ts';
import {S} from './state.ts';
import {deckUnder} from './boats.ts';
import {spray} from './foam.ts';
import {ARENA, HOME, SHIP} from '../place.ts';
import type {Husk, Vec} from '../types.ts';

export let husks: Husks;
export function turn(h: Husk, y: number, dt: number, max = 2.2) {
  const d = Math.atan2(Math.sin(y - h.yaw), Math.cos(y - h.yaw)),
    w = clamp(d * 3.2, -max, max);
  h.yr = (h.yr || 0) + clamp(w - (h.yr || 0), -7 * dt, 7 * dt);
  h.yaw += h.yr * dt;
  return Math.abs(d);
}
export function pace(h: Husk, v: number, dt: number) {
  const a = clamp(v - h.v, -3.2 * dt, (v > 2.4 ? 3 : 1.5) * dt);
  h.v = Math.max(0, h.v + a);
  h.acc_ = lerp(h.acc_ || 0, a / Math.max(dt, 1e-4), 1 - Math.exp(-dt * 5));
}
// Those you brought down fall louder than the rest.
const rank = (h: Husk) => (h.yours ? 'near' : 'far');
export function raisePeople() {
  husks = new Husks(scene);
  husks.moving = bulk;
  husks.settle = (h: Husk, dt: number) => {
    if (HOME || ARENA && h.p.y > 0) return;
    if (keepClear(h, [husks.L, husks.G], bulk(), dt) && !h.way?.length) h.p.y = height(h.p.x, h.p.z);
  };
  for (const [x, z] of PADS) {
    solid({x, z, hx: 1.8, hz: 1.8, pad: 1});
    solid({x, z, r: 2.1, pad: 1});
  }
  if (SHIP) {
    husks.deck = deckUnder;
    husks.onSplash = (p: Vec) => {
      spray(p, 1.1);
      snd('dirt', p, {g: 1, rank: 'far'});
    };
  }
  husks.onFall = (p: Vec, v: number, h: Husk) => {
    const q = V(p.x, p.y - 0.1, p.z),
      k = clamp((v * h.scale) / 5, 0.45, 1.6);
    fx.fall(q, k);
    fx.debris(q, h.fw, k, false);
    snd('thud', q, {g: 0.85 * k, rank: rank(h)});
    shake(S, (0.31 * k) / (1 + (dOf2(q) / 14) ** 2));
  };
  husks.onThump = (p: Vec, v: number, h: Husk) => {
    const k = clamp((v * h.scale) / 6, 0.25, 1);
    fx.dust(p, Math.ceil(4 * k), 0.6 * k, 1.2);
    fx.debris(p, h.fw, 0.6 * k, false);
    snd('dirt', p, {g: 0.4 * k, rank: rank(h)});
  };
  husks.onSkid = (p: Vec, vx: number, vz: number, h: Husk) => fx.skid(p, vx, vz, h.scale);
  husks.onDrop = (p: Vec, v: number, h: Husk) => {
    if (h.broken && !h.blade) return;
    const k = clamp(v / 6, 0.3, 1);
    fx.dust(p, 2, 0.4 * k, 1);
    if (h.type === 'chief' || h.blade || h.guard) fx.sparks(p, 4, [4, 2.6, 1], 0.3);
    snd(h.type === 'shield' || !h.blade ? 'wood' : 'sword', p, {g: 0.35 * k, rank: rank(h)});
  };
  husks.onStep = (p: Vec, h: Husk, i: number) => {
    if (h.tower || h.boat || h.duty === 'quay') return;
    if (HOME) {
      const distance = dOf2(p);
      if (distance < 32) snd('step', p, {g: Math.min(1, h.v/3)*(1-distance/32), wet: .06});
      if (p.y > height(p.x, p.z) + .2) return;
    }
    footprint(p, h.yaw, i, h.scale, h.v);
    fx.footfall(p, h.yaw, h.v, h.scale, i);
  };
}
