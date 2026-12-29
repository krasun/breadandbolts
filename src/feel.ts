// Simulation time drives streaks. Camera springs and impact pauses use wall time.
import type {Feel, HitPart, Shot} from './types.ts';
const unit = (n: number) => Math.max(0, Math.min(n, 1));
export const WINDOW = 6;

export function resetMotion(s: Feel) {
  Object.assign(s, {vx:0, vz:0, speed:0, lean:0, dip:0, dipV:0, mv:0,
    panX:0, panZ:0, rush:0, buffer:0, jumpBuffer:0, shake:0, jolt:0});
}

export function resetFeel(s: Feel) {
  resetMotion(s);
  Object.assign(s, {chain:0, bestChain:0, ttl:0, reward:0,
    stop:0, slow:0, heat:0, danger:0, impact:0, noise:0, flash:0, wide:.004, wideV:0});
}

// Analytic displacement for exponential response, including the braking tail.
export function move(s: Feel, dt: number, x: number, z: number, ok: (x: number, z: number) => boolean) {
  const braking = !(x || z), reversing = x*s.vx + z*s.vz < 0;
  const rate = s.air ? 5 : braking ? 19 : reversing ? 21 : 14;
  const k = 1 - Math.exp(-rate*dt);
  const nx = s.p.x + x*dt + (s.vx-x)*k/rate;
  const nz = s.p.z + z*dt + (s.vz-z)*k/rate;
  s.vx += (x-s.vx)*k;
  s.vz += (z-s.vz)*k;
  if (ok(nx,s.p.z)) s.p.x=nx; else s.vx=0;
  if (ok(s.p.x,nz)) s.p.z=nz; else s.vz=0;
  s.speed = Math.hypot(s.vx,s.vz);
  const side = (s.vx*Math.cos(s.yaw)-s.vz*Math.sin(s.yaw))/6;
  const ease = 1-Math.exp(-dt*10);
  s.lean += (side-s.lean)*ease;
  s.rush += (unit(s.speed/6)-s.rush)*ease;
  s.mv += ((s.air ? 0 : unit(s.speed/4))-s.mv)*ease;
}

// Shot spread in radians. A lower stance steadies the shot as the body settles into it
// (cr eases from 0 standing through 1 crouched to 2 seated). Focus cuts the resting spread
// to a quarter. Moving costs accuracy in any stance, even at a slow walk.
export function spread(s: Feel) {
  const low = Math.max(0, Math.min(s.cr, 2));
  const rest = low < 1 ? .004-.002*low : .002-.0012*(low-1);
  const still = rest*(1-.75*unit(s.foc));
  const moving = .03*Math.sqrt(unit((s.speed-.3)/5.7));
  const air = s.air ? .045 : 0;
  return still + moving + air;
}

// The spread the aim circles show. It glides to the real spread instead of snapping when a
// jump or a step starts or ends: critically damped, quicker to open than to close.
export function settle(s: Feel, dt: number) {
  const goal = spread(s), w = goal > s.wide ? 20 : 11;
  const d = s.wide-goal, v = s.wideV+w*d, decay = Math.exp(-w*dt);
  s.wide = goal+(d+v*dt)*decay;
  s.wideV = (s.wideV-w*v*dt)*decay;
  return s.wide;
}

// Opacity of the aim circles: full at rest, fading as they widen.
export function fade(wide: number) {
  const k = unit((wide-.004)/.041);
  return 1-.65*k*k*(3-2*k);
}

export function shake(s: Feel, amount: number, side=0) {
  s.shake = Math.min(1, Math.hypot(s.shake,amount));
  s.jolt = Math.max(-1, Math.min(1,s.jolt+amount*side));
}

export function impact(s: Feel, strength: number, skill=false) {
  const k = unit(strength * (1 + .04*Math.min(s.chain,5)));
  s.stop = Math.max(s.stop, .012+.036*k+(skill?.012:0));
  s.impact = Math.max(s.impact,k);
  s.heat = unit(s.heat+.12+.19*k);
  shake(s,.11*k);
}

// Slow motion for shots seen from the ledge. Headshots hold it longer.
export function slowmo(s: Feel, head: boolean) {
  s.slow = Math.max(s.slow, head ? .95 : .42);
}
// World speed while it lasts, easing back to normal at the end.
export function pace(s: Feel) {
  return s.slow > 0 ? 1-.76*unit(s.slow/.3) : 1;
}

export function advance(s: Feel, real: number, dt: number) {
  s.slow = Math.max(0,s.slow-real);
  s.noise += real;
  s.shake *= Math.exp(-real*10);
  s.jolt *= Math.exp(-real*13);
  s.flash *= Math.exp(-real*14);
  s.impact *= Math.exp(-real*12);
  s.heat *= Math.exp(-dt*.58);
  s.reward = Math.max(0,s.reward-real);
  s.ttl = Math.max(0,s.ttl-dt);
  if (!s.ttl) s.chain=0;
  // Critically damped camera suspension after a landing.
  const v = s.dipV+16*s.dip, decay = Math.exp(-16*real);
  s.dip = (s.dip+v*real)*decay;
  s.dipV = (s.dipV-16*v*real)*decay;
}

export function miss(s: Feel,arrow: Shot) {
  if (arrow.who==='p' && !arrow.scored) s.ttl=s.chain=0;
}

// Count a projectile once for accuracy and chain length, even when it breaks a clay pot and flies on.
export function award(s: Feel,arrow: Shot,part: HitPart,distance: number,kill: boolean) {
  const extra = !!arrow.scored;
  if (!extra) {
    arrow.scored=true;
    s.hits++;
    s.bestChain=Math.max(s.bestChain,++s.chain);
    s.ttl=WINDOW;
  }
  const pot=part==='bal', long=!pot && distance>=75;
  arrow.perfect=long&&!!arrow.unaided;
  // A plain wound counts but returns nothing, so the icon on screen always means something.
  const kind=part==='shield'?'shield':part==='head'?'head':extra?'pierced':pot?'practice':part==='cell'?'oil':
    long?'long':kill?'down':'';
  if(kind)s.reward=part==='head'?2:1.4;
  return kind;
}
