import type * as T from 'three';
// The arbalest in your hands.
import {lerp, sstep} from '../core.ts';
import {HOME} from '../place.ts';
import {BEAT, makeArbalest} from '../weapons.ts';
import {INTRO, RELOAD} from './rules.ts';
import {gs} from './stage.ts';
import {S, reduced, remaining} from './state.ts';

export let gun: T.Group;
export function gunPose(dt: number) {
  const g = gun,
    f = sstep(0, 1, S.foc),
    decay = Math.exp(-dt * 9);
  S.gk *= decay;
  S.lx *= decay;
  S.ly *= decay;
  const bx = Math.sin(S.bob) * 0.007 * S.mv,
    by = Math.abs(Math.cos(S.bob)) * 0.007 * S.mv;
  // Reload: drop and roll the stock to span it, level it to lay the bolt. The
  // pull drags the muzzle, the nut jolts it, the falling bolt taps it.
  const u = S.rel ? 1 - S.rel / RELOAD : 1,
    tip = sstep(0.02, 0.18, u) * (1 - sstep(BEAT.latch + 0.03, 0.72, u)),
    lay = sstep(0.62, 0.8, u) * (1 - sstep(BEAT.seat, 1, u));
  const load = sstep(BEAT.pull, BEAT.latch, u) * (u < BEAT.latch ? 1 : 0),
    ring = (x: number, k: number, w: number) => (u > x && u < 1 ? Math.exp(-(u - x) * k) * Math.cos((u - x) * w) : 0);
  const jolt = reduced.matches ? 0 : ring(BEAT.latch, 38, 150),
    tap = reduced.matches ? 0 : ring(BEAT.seat, 50, 170),
    strain = reduced.matches ? 0 : load * Math.sin(u * 190) * 0.0035;
  g.position.set(
    lerp(0.09, 0.055, f) + bx + S.lx * 0.3 - tip * 0.02,
    lerp(-0.148, -0.137, f) - by - tip * 0.075 - lay * 0.012 + strain * 0.3 - tap * 0.003,
    lerp(-0.39, -0.33, f) - tip * 0.07 - lay * 0.03 + load * 0.018 - jolt * 0.012 + S.gk * 0.05
  );
  g.rotation.set(
    S.gk * 0.05 - tip * 0.1 + load * 0.05 - jolt * 0.03 - lay * 0.05 - tap * 0.012 + strain + S.ly,
    S.lx + lerp(0.03, 0, f) + tip * 0.16 + lay * 0.12,
    -tip * 0.2 - lay * 0.1 + jolt * 0.02 + strain,
    'YXZ'
  );
  if (!reduced.matches) {
    g.rotation.z -= S.lean * 0.08;
    g.position.x -= S.lean * 0.014;
    g.position.y -= S.dip * 0.38 + S.rush * 0.024 * (1 - f);
  }
  if (!reduced.matches) {
    // Breath, steadier on the sight, and the shudder of the limbs after a shot.
    const calm = 1 - 0.65 * f,
      shot = u < BEAT.pull ? Math.exp(-u * 26) * Math.sin(u * 150) : 0;
    g.position.y += Math.sin(S.t * 1.7) * 0.0011 * calm;
    g.rotation.x += Math.sin(S.t * 1.7 - 0.6) * 0.0016 * calm;
    g.rotation.z += Math.sin(S.t * 0.9) * 0.0022 * calm + shot * 0.016;
    g.position.x += shot * 0.0012;
  }
  // After the opening he raises it from below.
  if (S.rise > 0) {
    const low = (S.rise / INTRO.rise) ** 2;
    g.position.y -= 0.55 * low;
    g.rotation.x -= 0.6 * low;
  }
  g.userData.pose(remaining() > 0, u);
  g.visible = !(HOME && S.kills) && !S.ac && !S.winT && !S.lost && !S.intro && S.view == 'archer' && S.mode != 'menu' && !S.dead;
}
export function takeGun() {
  gun = makeArbalest();
  gs.add(gun);
}
