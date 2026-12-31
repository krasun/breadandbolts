// What happens when a shot lands.
import {play} from '../audio.ts';
import {GATES, HOME, SAY, SHIP} from '../place.ts';
import {V, clamp} from '../core.ts';
import {award, impact, shake, slowmo} from '../feel.ts';
import {form} from '../waves.ts';
import {depthAt} from '../water.ts';
import {STATION, height} from '../world.ts';
import {blow, kindleAt, letGo} from './boats.ts';
import {heard} from './hunt.ts';
import {spray} from './foam.ts';
import {trip} from './rigging.ts';
import {release} from './logs.ts';
import {sight, stick} from './bolts.ts';
import {camReady, follow} from './cameras.ts';
import {damageConvoy} from './caravan.ts';
import {popShield} from './debris.ts';
import {hurtTower} from './garrison.ts';
import {fallGuard} from './guards.ts';
import {feed, mark, note} from './notices.ts';
import {buzz} from './phone.ts';
import {husks} from './people.ts';
import {damage} from './player.ts';
import {killHusk, takeStandard} from './raiders.ts';
import {ARROW, BURN, CARAVAN_HIT, CREW_HIT, OWN_BOLT, OWN_SOUL, TOWER_HIT} from './rules.ts';
import {cry, protest, snd} from './sound.ts';
import {cb, dOf2, fx} from './stage.ts';
import {S} from './state.ts';
import {popBal, practise} from './targets.ts';
import {crush, hurtVillager} from './villagers.ts';
import type {Hit, HitPart, Husk, Shot, Side, Vec} from '../types.ts';

// Your own hits stand out. Everyone else's are part of the battle around you.
const rank = (who: Side | undefined) => (who === 'p' ? 'key' : 'far');

// An oil jar goes up and takes everyone close by with it.
export function burst(p: Vec, by: Side | 'hunter') {
  const distance = dOf2(p),
    force = 1 / (1 + distance * 0.045);
  shake(S, 0.86 * force);
  S.flash = Math.max(S.flash, force * 0.22);
  const light = fx.lights[fx.li++ % 2];
  light.position.copy(p);
  light.userData.i = 135;
  snd('boom', p, {g: 0.5, rank: by === 'p' ? 'key' : 'near'});
  fx.burst(p);
  // Over the sea the flames do not go down to its bed.
  if (!SHIP || height(p.x, p.z) > 0) fx.fire(p.clone().setY(height(p.x, p.z)), 0.55, 7);
  snd('fire', p, {g: 1.6});
  snd('pop', p);
  for (const h of husks.L) {
    const d = h.p.distanceTo(p);
    if (h.st === 'dead' || d >= 3.6) continue;
    const push = V().subVectors(h.p, p).setY(1.6).normalize();
    killHusk(h, push.multiplyScalar(7.8 - 1.48 * d), 'pot', by);
    if (by === 'p') takeStandard(h);
  }
}
// Credit your hit: streak, icon, slow motion or the bolt camera.
function reward(a: Shot, part: HitPart, kill: boolean, power: number, h?: Husk) {
  if (a.who != 'p' || S.over) return;
  const distance = a.o!.distanceTo(a.p);
  if (part != 'bal') S.best = Math.max(S.best, distance);
  const first = !a.scored;
  if (first && S.phase === 'war') S.form = form(S.form, true);
  const kind = award(S, a, part, distance, kill);
  if (kind) note(kill && h?.type === 'standard' ? 'standard' : kind);
  if (first && S.chain > 1) play('chain', {rank: 'key', wet: 0.12, power: Math.min(S.chain, 5) - 1});
  impact(S, power, a.perfect || part === 'cell' || part === 'head');
  // Moving targets defeat the prediction at release, so cut to the kill itself.
  if (kill && h && part === 'body' && camReady(part, distance)) {
    a.contact = a.p.clone();
    follow(a, h);
  }
  if (kill && part !== 'bal' && !S.ac && !S.dead && S.view === 'archer') slowmo(S, part === 'head');
  // The bolt camera saves the cry for its own impact. Heads, shields and oil jars leave no time for one.
  if (h && !S.ac && !['head', 'shield', 'cell'].includes(part)) cry(h, 0.35);
  mark(kill || part == 'bal' || part == 'cell');
}
// A body on the ground keeps the bolt, and jolts if it is still settling.
function hitFallen(a: Shot, {h: q, part, seg}: Hit, force: number, n: Vec) {
  const p = a.p;
  if (q!.old && q!.dt < 5) {
    q!.still = 0;
    const k = (q!.ps || 1 / 60) * 0.5;
    for (const i of seg || (part === 'head' ? [4] : [0, 1, 2, 3])) q!.old[i].addScaledVector(n, -k);
  }
  snd('stick', p, {g: 0.54 + 0.46 * force, rank: rank(a.who)});
  fx.debris(p, a.d, 0.6 * force, false);
  fx.impact(p, a.d, 0.7 * force, 'cloth');
}
// Romans can be hit by either side. Your own bolts cost you your streak, and someone calls it out.
function hitGuard(a: Shot, {h: q, part}: Hit, force: number, n: Vec) {
  const p = a.p,
    oldHP = q!.hp;
  const damage = a.heavy ? 3 : (part === 'head' ? 2 : part === 'body' ? 1 : 0.5) * (a.who === 'p' ? 1 : 0.65);
  q!.hp = Math.max(0, q!.hp - damage);
  q!.stag = 0.45;
  snd('armor', p, {g: 0.75 * force, rank: rank(a.who)});
  fx.debris(p, a.d, force * 0.7, false);
  fx.impact(p, a.d, force, 'metal');
  if (!q!.hp) fallGuard(q!, n);
  if (a.who === 'p') {
    sight.hit(q, oldHP);
    buzz(10);
    S.ttl = S.chain = 0;
    impact(S, 0.45 * force);
    if (part !== 'head') cry(q!, 0.5);
    protest(q!);
  }
}
// Villagers can be hit by raiders and by you. Yours hurt them as much as they would a guard.
function hitVillager(a: Shot, {h: q, part}: Hit, force: number, n: Vec) {
  const p = a.p,
    oldHP = q!.hp;
  if (SHIP) {
    // Nobody aboard dies alone: every wound counts against the ship, and with her everyone is lost.
    fx.impact(p, a.d, force, 'cloth');
    snd('stick', p, {g: 0.6, rank: a.who === 'p' ? 'key' : 'far'});
    q!.stag = 0.5;
    damageConvoy(a.who === 'p' ? OWN_SOUL : 0.5, a.who === 'p'
      ? 'Your bolt hit someone aboard. Wait for a clear shot past the deck.'
      : 'Someone aboard was shot. Cover the deck from the nearest post.');
    if (a.who === 'p') {
      S.ttl = S.chain = 0;
      cry(q!, 0.8);
      feed('Your bolt hit the ' + q!.name!.toLowerCase());
    }
    return;
  }
  fx.debris(p, a.d, force, false);
  fx.impact(p, a.d, force, 'cloth');
  snd('stick', p, {g: 0.54 + 0.46 * force, rank: a.who === 'p' ? 'key' : 'near'});
  hurtVillager(q!, a.heavy ? 3 : a.spear ? 1.6 : part === 'head' ? 2 : part === 'body' ? 1 : 0.5, n,
    a.who === 'p' ? 'own' : a.spear ? 'spear' : 'shot');
  if (a.who === 'p') {
    sight.hit(q, oldHP);
    buzz(10);
    S.ttl = S.chain = 0;
    impact(S, 0.45 * force);
    if (q!.st !== 'dead') feed('Your bolt hit ' + q!.name);
  }
}
// A shield takes one bolt. After that one to the head or body kills, and an arm or leg takes two.
// Tacfarinas alone takes more, see killHusk. Whoever survives your bolt turns on you.
function hitRaider(a: Shot, h: Hit, force: number, n: Vec) {
  const p = a.p,
    q = h.h,
    oldHP = q!.hp,
    part = h.part,
    by = a.hunter ? 'hunter' : a.x ? 'x' : a.who;
  if (part === 'shield') {
    // The shield takes the whole bolt and shatters. The bearer is unhurt but exposed.
    snd('wood', p, {g: 1.3 * force, rank: rank(a.who)});
    fx.debris(p, a.d, 1.5 * force, true);
    fx.impact(p, a.d, 1.4 * force, 'wood');
    popShield(q!, n);
    q!.stag = 0.6;
  } else {
    fx.debris(p, a.d, force, false);
    fx.impact(p, a.d, force, 'cloth');
    snd('stick', p, {g: 0.54 + 0.46 * force, rank: rank(a.who)});
    if (part === 'cell') {
      q!.cell = false;
      const source = a.hunter ? 'hunter' : a.who;
      burst(p.clone(), source);
      killHusk(q!, n, 'pot', source);
    } else if (part === 'head') {
      if (a.who === 'p') S.heads++;
      fx.helmet(p, a.d, clamp(force, 0.6, 1.3));
      snd('metal', p, {g: 1.2 * force, rank: rank(a.who)});
      killHusk(q!, n, 'head', by, a.who === 'p');
    } else {
      const dm = (part === 'body' ? 1 : 0.5) * (a.who === 'g' ? CREW_HIT * a.pow : a.pow + 0.12);
      killHusk(q!, n, 'body', by, a.who === 'p', dm);
      if (q!.type !== 'chief' && q!.hp > 0) {
        // Arrows from a low tower come fast. At a bolt's weight they would pin him to the spot.
        const light = a.who === 'g' && a.pow < 1;
        q!.stag = Math.max(q!.stag, light ? ARROW.stag : 0.9);
        q!.sp *= light ? ARROW.slow : 0.75;
      }
    }
  }
  if (a.who === 'p') {
    sight.hit(q, oldHP);
    buzz(10);
    takeStandard(q!);
    if (q!.st !== 'dead' && q!.type !== 'standard') {
      if (!q!.grudge) q!.hide = 0;
      q!.grudge = true;
    }
  }
  // An oil jar or a shield is gone after the hit; anything else keeps the bolt.
  if (part !== 'cell' && part !== 'shield') a.pin = stick(a, h);
  reward(a, part, q!.st === 'dead', force * (q!.st === 'dead' ? 1 : 0.65), q);
}
function hitPerson(a: Shot, h: Hit, force: number, n: Vec) {
  const q = h.h;
  if (q!.st !== 'dead') {
    q!.flinch = force;
    q!.sideHit = clamp(n.x * Math.cos(q!.yaw) - n.z * Math.sin(q!.yaw), -1, 1);
    if (q!.job !== undefined) hitVillager(a, h, force, n);
    else if (!q!.guard) return hitRaider(a, h, force, n);
    else
    hitGuard(a, h, force, n);
  } else hitFallen(a, h, force, n);
  stick(a, h);
}
// Wagons, towers, engines, stone and sand.
function hitThing(a: Shot, h: Hit, force: number) {
  const p = a.p;
  if (h.convoy && a.who === 'e' && !a.fire) {
    const cause = a.heavy ? 'A ballista hit the ' + (SHIP ? 'ship' : 'wagons') + '. Shoot the operators.'
      : SHIP ? 'Enemy fire sank the ship. Change posts to cover her far side.'
      : a.stone ? 'A sling stone struck the wagons. Pick off the slingers in the ruins.'
      : 'Enemy fire destroyed the wagons. Target the shooters lining up on them.';
    damageConvoy(a.heavy ? CARAVAN_HIT.heavy : CARAVAN_HIT.arrow, cause);
  }
  // The player's own bolts hurt the wagons.
  if (h.convoy && a.who === 'p' && !S.over) {
    damageConvoy(OWN_BOLT, SAY.own);
    S.ttl = S.chain = 0;
    impact(S, 0.45 * force);
    feed(SAY.hit);
  }
  if (h.tw && a.who === 'e') {
    if (a.fire && !h.tw.burn) {
      h.tw.burn = BURN.time;
      fx.fire(h.tw.m.position.clone().add(V(0, h.tw.low ? 1.6 : 3, 0)), 1, BURN.time);
    }
    hurtTower(h.tw, TOWER_HIT[a.fire ? 'fire' : a.heavy ? 'heavy' : a.stone ? 'stone' : 'bolt']);
  }
  if (h.part === 'water') {
    spray(p, 0.35 + 0.35 * force);
    snd('dirt', p, {g: 0.3 * force, rank: a.who === 'p' ? 'near' : 'far'});
    return;
  }
  if (h.hook || h.latch !== undefined) {
    if (h.hook) letGo(h.hook, 'p');
    else trip(h.latch!);
    S.reward = 1.4;
    note('hook');
    if (!a.scored) reward(a, 'wood', false, 0.8 * force);
    return;
  }
  if (h.jar) {
    const own = a.who === 'p';
    blow(h.jar, a.who);
    if (own) reward(a, 'cell', false, force);
    return;
  }
  if (h.convoy && a.fire) kindleAt(p);
  if (h.pile) release(h.pile);
  // Bolts stay in the timber, and go when the tower does.
  if (!h.engine && !h.pile) {
    const s = stick(a, h);
    if (s && h.tw) s.tw = h.tw;
  }
  const ground = h.part === 'ground';
  snd(ground ? 'dirt' : h.part === 'wall' || h.stone ? 'stone' : 'wood', p, {
    g: 0.35 + 0.4 * force,
    // The caravan's own damage counts as much as yours. A miss of yours is worth hearing, but dips nothing.
    rank: h.convoy && (a.who === 'p' || a.heavy || a.fire) ? 'key' : a.who === 'p' || h.convoy ? 'near' : 'far'
  });
  const before = fx.l.length;
  if (ground) fx.dust(p, 3, 0.27 + 0.18 * force, 1.4);
  fx.debris(p, a.d, force, !ground);
  fx.impact(p, a.d, force, ground ? 'sand' : h.part === 'wall' || h.stone ? 'stone' : 'wood');
  if (ground && depthAt(p.x, p.z)) fx.splash(p, before, 0.6 + 0.4 * force);
  if (a.fire) {
    fx.fire(p.clone(), 0.32, 5);
    if (SHIP) {}
    else if (GATES) crush(p, 2, 0.6);
    else if (a.at === 'c' && p.distanceTo(cb.copy(STATION).setY(p.y)) < 11) {
      damageConvoy(CARAVAN_HIT.fire, 'Fire arrows burned the wagons. Shoot the fire archers first.');
      S.heat = clamp(S.heat + 0.26);
    }
  }
}
// A shot meets whatever trace() found. Returns 1 when it stops there and 0 when it flies on.
export function strike(a: Shot, h: Hit) {
  const force = clamp(a.v.length() / 82, 0.18, 1.45),
    n = a.d.clone().multiplyScalar(2.65 * force);
  if (h.board) return practise(a, h, force);
  if (h.bal) {
    popBal(h.bal, a.who, n);
    if (HOME) { heard(h.bal.p, 'jar'); return 1; }
    reward(a, 'bal', true, 0.7 * force);
    return a.x || a.pow > 0.6 ? 0 : 1;
  }
  if (h.part === 'player') {
    if (HOME && a.dmg === 0) return 1;
    a.hurt = true;
    damage(a.dmg || 14, a.d, a.stone ? 'A slinger hit you. Duck behind a column between shots.'
      : 'You were shot. Break the line of sight behind a column while reloading.');
  } else if (h.h) hitPerson(a, h, force, n);
  else if (h.part !== 'cover') hitThing(a, h, force);
  // Cover stands for the rail of a deck. A bolt that meets it is simply gone, so none hangs in the air.
  return 1;
}
