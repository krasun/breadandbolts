// Your team holds the sand, and you have two firing positions. The gallery is exposed to every bow,
// but out of reach of a blade. On the sand you can break a line of fire with a column.
import {BAYS, GALLERY, LEDGES, LIP, RX, RZ, STANDS, START, SWITCH, SWORDS, angle, brink, climb, columnDistance, held, inside, ledgeFloor, oval, wallDistance} from '../arena.ts';
import {free, seek} from '../bodies.ts';
import {V, clamp, lerp, rnd} from '../core.ts';
import {resetMotion} from '../feel.ts';
import type {Husk, RaiderType, WaveType, XZ} from '../types.ts';
import {shootAt} from './garrison.ts';
import {cut} from './graphics.ts';
import {allies, duel} from './guards.ts';
import {husks, pace, turn} from './people.ts';
import {damage, eyeP} from './player.ts';
import {blocks, spawnAt, weave} from './raiders.ts';
import {snd} from './sound.ts';
import {$, S, releaseKeys, set} from './state.ts';

let ready = 0;
export function takePost(high: boolean, start = false) {
  if (!start && S.clock < ready) return;
  ready = start ? 0 : S.clock + SWITCH;
  releaseKeys();
  resetMotion(S);
  S.pose = S.cr = S.air = S.vy = S.foc = S.yaw = 0;
  S.want = false;
  S.mound = high;
  S.pitch = high ? -0.13 : 0.018;
  S.p.set(0, high ? GALLERY.y : 0, high ? GALLERY.z : START);
  cut();
  if (!start) snd('wood', S.p);
  postLabel();
}
export function postLabel() {
  const wait = Math.max(0, Math.ceil(ready-S.clock));
  const text = (S.mound ? 'Sand' : 'Gallery') + (wait ? ' · '+wait : '');
  set('postLabel',text,v=>{
    $('switchLabel').textContent = v;
    $('modes').toggleAttribute('disabled',wait>0);
  });
}
// Marksmen climb up above the arch, archers over the walls between the entrances. The others come out of the
// shaded passage beneath.
export function enterArena(type: WaveType, side: number) {
  const bay = type==='glint' ? vacant([side*6]) : type==='stands' ? vacant(LEDGES.toSorted((a,b)=>apart(a,side*6)-apart(b,side*6)).slice(0,4)) : undefined;
  const up = bay!==undefined, u = up ? rnd(-SIDESTEP,SIDESTEP) : 0, out = up ? climb(bay) : 2.6;
  const [x,z] = oval((up ? bay : side*6)+u, out);
  const h = spawnAt(type==='knife'||type==='stands'?'husk':type as RaiderType,V(x,up?ledgeFloor(bay,out):0,z));
  h.yaw = Math.atan2(-x,-z);
  h.st = up ? 'cover' : 'run';
  h.fire = rnd(2.2,3.4);
  h.tall = true;
  h.swg = -1;
  if (up) h.ledge = {bay,u,to:u,out};
  if(type==='knife') {
    h.knife = true;
    h.hp = h.maxHP = 0.5;
  }
  if (type==='chief') h.hp = h.maxHP = 5;
  h.tgt = V(x,0,z);
  h.wait = h.roam = 0;
  snd('wood',h.p,{g:1.5});
  return h;
}
const apart = (a:number,b:number) => Math.min(Math.abs(a-b),BAYS-Math.abs(a-b));
// The first of these bays without a raider on it. A survivor from an earlier wave may still hold one.
const vacant = (bays:number[]) => bays.find(b=>!husks.L.some(h=>h.st!=='dead'&&h.ledge?.bay===b));
// ---------- the team ----------
export function fallIn() {
  return STANDS.map(([x,z],i)=>{
    const h=husks.guard(V(x,0,z)), sword=i<SWORDS;
    return Object.assign(h,{
      type:sword?'husk':'glint', ally:sword?1:0, blade:sword?1:0, post:i, swg:-1, blk:0, hp:LIFE, maxHP:LIFE,
      yaw:outward(i), cd:rnd(0.3,1), sp:2.3, fire:rnd(2,6), f:null
    });
  });
}
// Everyone looks away from the middle of the group.
const outward=(i:number)=>Math.atan2(STANDS[i][0],STANDS[i][1]-START);
// Between waves they bind their wounds. Nobody comes to replace the fallen.
export function regroup() {
  for (const h of allies) if (h.st!=='dead') h.hp=Math.min(h.maxHP,h.hp+MEND);
}
const sight=V(), way=V();
const clearShot=(h:Husk,q:Husk)=>open(h.p,way.copy(q.p).setY(q.p.y+1.1));
// Whether an archer standing at p could hit you. Crouching behind a drum hides you.
const exposed=(p:XYZ)=>open(p,eyeP(way));
interface XYZ {x:number;y:number;z:number}
function open(p:XYZ,to:typeof way) {
  sight.set(p.x,p.y+1.5,p.z);
  to.sub(sight);
  const d=way.length();
  way.divideScalar(d||1);
  return columnDistance(sight,way,d)===null && wallDistance(sight,way,d-0.6,true)===null;
}
// The nearest raider he has a clear shot at.
function quarry(h:Husk) {
  let best:Husk|null=null, least=Infinity;
  for (const q of husks.L) {
    const d=q.p.distanceTo(h.p);
    if (q.st==='dead'||d>=least||q.p.y<1&&!inside(q.p.x,q.p.z)||!clearShot(h,q)) continue;
    least=d;
    best=q;
  }
  return best;
}
// A swordsman meets whoever comes near his post. An arbalester draws a blade only for someone right beside him.
function challenger(h:Husk) {
  const [x,z]=STANDS[h.post];
  let best:Husk|null=null, least=h.ally?11:2.6;
  for (const q of husks.L) {
    if (q.st==='dead'||q.p.y>0||!held(q.p.x,q.p.z)) continue;
    const d=h.ally?Math.hypot(q.p.x-x,q.p.z-z):q.p.distanceTo(h.p);
    if (d<least&&allies.filter(o=>o!==h&&o.foe===q).length<2) {least=d;best=q}
  }
  return best;
}
export function holdSand(dt:number) {
  for (const h of allies) {
    if (h.st==='dead') continue;
    h.t+=dt;
    h.stag=Math.max(0,h.stag-dt);
    const f=h.foe;
    if (f&&(f.st==='dead'||f.gone||!held(f.p.x,f.p.z)||!h.ally&&f.p.distanceTo(h.p)>4)) h.foe=null;
    h.foe??=challenger(h);
    if (h.foe) duel(h,h.foe,dt);
    else {
      h.swg=-1;
      h.blade=h.ally?1:0;
      const [x,z]=STANDS[h.post], l=Math.hypot(x-h.p.x,z-h.p.z);
      h.cr=lerp(h.cr,0,1-Math.exp(-dt*3));
      if (l>(h.v>0.1?0.4:1.4)) {
        const by=seek(h,x,z,dt,blocks)||[x,z];
        turn(h,Math.atan2(by[0]-h.p.x,by[1]-h.p.z),dt);
        pace(h,Math.min(l>5?4.4:1.8,l+0.6),dt);
        h.p.x+=Math.sin(h.yaw)*h.v*dt;
        h.p.z+=Math.cos(h.yaw)*h.v*dt;
        h.aim=lerp(h.aim,0,dt*4);
      } else {
        pace(h,0,dt);
        if (h.ally) {
          turn(h,outward(h.post)+Math.sin(h.t*0.4+h.post)*0.5,dt);
          h.look=Math.sin(h.t*0.5+h.post*2)*0.4;
        } else {
          if (h.stag>0) h.fire=Math.max(h.fire,h.stag+0.2);
          h.fire-=dt;
          const q=quarry(h);
          h.look=0;
          if (q) {
            if (shootAt(h,q,false,dt)) h.fire=rnd(...TEAM_RELOAD);
          } else {
            h.aim=lerp(h.aim,0,dt*3);
            h.draw=0;
            h.fire=Math.max(h.fire,0.9);
            turn(h,outward(h.post),dt);
          }
        }
      }
    }
    // Make room for you.
    const dx=h.p.x-S.p.x, dz=h.p.z-S.p.z, d=Math.hypot(dx,dz);
    if (!S.mound&&d<0.95&&d>0.01) {
      h.p.x+=dx/d*Math.min(0.95-d,3*dt);
      h.p.z+=dz/d*Math.min(0.95-d,3*dt);
    }
    h.p.y=0;
    husks.pose(h,dt);
  }
}
// ---------- the raiders ----------
// Whom he goes for with a blade: the closest of you, but rather an arbalester than a swordsman, and rather you while
// you look the other way. Null means you.
function closest(h:Husk) {
  let best:Husk|null=null, least=S.mound?Infinity:Math.hypot(h.p.x-S.p.x,h.p.z-S.p.z)-(ahead(h.p.x,h.p.z)<0?3:0);
  for (const q of allies) {
    if (q.st==='dead') continue;
    const d=q.p.distanceTo(h.p)+(q.ally?3:0)+(q===h.foe?-3:0);
    if (d<least) {least=d;best=q}
  }
  return best;
}
// 1 in the middle of your view, -1 straight behind you.
function ahead(x:number,z:number) {
  const dx=x-S.p.x, dz=z-S.p.z;
  return -(Math.sin(S.yaw)*dx+Math.cos(S.yaw)*dz)/(Math.hypot(dx,dz)||1);
}
// Whom he shoots at: you, or the closest teammate he can see. Behind a column you are no target.
function pickTarget(h:Husk) {
  h.aimAt='p';
  if (exposed(h.p)&&rnd()<AT_YOU+0.025*S.wave) return;
  h.prey=allies.filter(q=>q.st!=='dead'&&clearShot(h,q)).sort((a,b)=>a.p.distanceTo(h.p)-b.p.distanceTo(h.p))[0]??null;
  if (h.prey) h.aimAt='c';
}
// Charge, telegraph the swing, and test the reach again at the instant the blade comes down.
function cutAtPlayer(h:Husk,d:number,dt:number) {
  const dx=S.p.x-h.p.x, dz=S.p.z-h.p.z;
  const off=turn(h,Math.atan2(dx,dz),dt,5);
  h.v=0;
  if (h.stag>0) return;
  if (h.swg<0) {
    if(off<0.48 && (h.fire-=dt)<=0) h.swg=0;
    return;
  }
  const old=h.swg;
  h.swg+=dt*0.94;
  if(old<0.48 && h.swg>=0.48) {
    snd('swish',h.p);
    if(d<1.95 && off<0.95 && S.p.y<1.3) damage(h.knife?8:13,V(dx,0,dz).normalize(),
      'A raider caught you with a blade. Move to the gallery when surrounded.');
  }
  if(h.swg>=1) {h.swg=-1;h.fire=0.7}
}
function advance(h:Husk,dt:number,melee:boolean) {
  const p=h.p,t=h.tgt!;
  const by=seek(h,t.x,t.z,dt,blocks,0.45);
  const dx=(by?.[0]??t.x)-p.x, dz=(by?.[1]??t.z)-p.z;
  // Nobody runs straight at an arbalest that is aimed at him.
  if (h.v>2&&rnd()<dt*2) weave(h);
  const slip=h.dodge>0&&!by?h.side*1.1:0;
  const off=turn(h,Math.atan2(dx+dz*slip,dz-dx*slip),dt,4.2);
  const speed=h.knife?5.9:h.type==='shield'?3.2:4.3;
  pace(h,h.stag>0?0:speed*clamp(1.3-off,0.1,1),dt);
  const x=p.x+Math.sin(h.yaw)*h.v*dt,z=p.z+Math.cos(h.yaw)*h.v*dt;
  if (inside(x,z,0.7) || !inside(p.x,p.z,0.7) && x*x+z*z<p.x*p.x+p.z*p.z) {
    p.x=x;p.z=z;
  }
  h.cr=h.aim=h.draw=0;
  if (melee) return;
  // He reloads on the run, so he only stops to aim.
  h.fire=Math.max(AIM,h.fire-dt);
  if (Math.hypot(dx,dz)<0.85&&!by || (h.wait-=dt)<0) {
    if (h.fire>LULL) return flankSite(h);
    h.st='cover';
    h.fire=Math.max(h.fire,rnd(AIM,1.7));
    h.roam=h.type==='sling'?rnd(2.5,4):0;
    h.aimAt=null;
  }
}
// How often a raider aims at you rather than at your team, a little more every wave, the least he needs to take aim,
// how much reloading is worth another run, how far along a bay men on the walls move, and how long the team's arbalests take to span.
const AT_YOU=0.12, AIM=1.2, LULL=2.4, SIDESTEP=0.3, TEAM_RELOAD:XZ=[6.5,8.5], MEND=3, LIFE=6;
type Shoot = (h:Husk,dt:number,mad:boolean)=>void;
export function fight(h:Husk,dt:number,shoot:Shoot) {
  const p=h.p, d=Math.hypot(p.x-S.p.x,p.z-S.p.z);
  if(!h.aimAt||h.aimAt==='c'&&(!h.prey||h.prey.st==='dead'))pickTarget(h);
  if(h.type==='chief')return shoot(h,dt,false);
  if(h.ledge)return perched(h,h.ledge,dt,shoot);
  const melee=!!h.knife || h.type==='shield';
  // A bowman defends himself against the swordsman in front of him.
  h.foe=melee?closest(h):allies.find(q=>q.st!=='dead'&&q.foe===h&&q.p.distanceTo(p)<2.6)??null;
  if (h.foe) {
    h.blade=1;
    h.st='run';
    if (h.foe.p.distanceTo(p)<3) return duel(h,h.foe,dt);
    h.tgt!.copy(h.foe.p);
    h.swg=-1;
    return advance(h,dt,true);
  }
  h.blade=melee&&!S.mound?1:0;
  if (h.blade) {
    h.st='run';
    h.tgt!.copy(S.p);
    if(d<1.48||h.swg>=0)return cutAtPlayer(h,d,dt);
    h.fire=Math.min(h.fire,0.18);
    return advance(h,dt,true);
  }
  // With nobody left on the sand, runners below the gallery put away their knives and draw bows.
  h.swg=-1;
  if (h.type==='shield') h.bow=true;
  if (h.st==='cover') {
    // You or his man stepped behind a column: look for another line instead of shooting the stone.
    if (h.fire>0.25&&h.fire<0.7&&!(h.aimAt==='c'?clearShot(h,h.prey!):exposed(p))) return freshAngle(h);
    return shoot(h,dt,false);
  }
  if(h.wait<=0 || !inside(h.tgt!.x,h.tgt!.z,1))flankSite(h);
  advance(h,dt,false);
}
// On a wall: climb up at the back, come forward to the edge, then shoot from one place along it after another.
function perched(h:Husk,l:NonNullable<Husk['ledge']>,dt:number,shoot:Shoot) {
  const left=l.to-l.u;
  if (l.out===LIP&&Math.abs(left)<0.02) {
    if (h.fire<LULL) return shoot(h,dt,false);
    return freshAngle(h);
  }
  const a=angle(l.bay+l.u), inward=Math.atan2(-Math.sin(a),Math.cos(a)), width=angle(1)*Math.hypot(RX*Math.cos(a),RZ*Math.sin(a));
  h.aim=lerp(h.aim,0,1-Math.exp(-dt*5));
  h.draw=0;
  h.fire=Math.max(AIM,h.fire-dt);
  if (l.out>LIP) {
    const rungs=l.out>brink(l.bay);
    turn(h,inward,dt,4);
    pace(h,rungs?0:2.7,dt);
    l.out=Math.max(LIP,l.out-dt*(rungs?0.45:Math.max(0.6,h.v)));
    if (rungs) h.f=null;
  } else {
    // Bay numbers run clockwise, so along the wall is a quarter turn from inward.
    const off=turn(h,Math.atan2(width*Math.sign(left)*Math.cos(a),width*Math.sign(left)*Math.sin(a)),dt,4.5);
    pace(h,h.stag>0?0:2.7*clamp(1.3-off,0,1),dt);
    h.cr=lerp(h.cr,0.35,1-Math.exp(-dt*4));
    const go=h.v*dt/width;
    l.u=Math.abs(left)<=Math.max(go,0.02)?l.to:l.u+Math.sign(left)*go;
  }
  const [x,z]=oval(l.bay+l.u,l.out);
  h.p.set(x,ledgeFloor(l.bay,l.out),z);
}
// The best of a dozen places to run to, along the edge of the sand and out of the swordsmen's reach: with a clear shot at
// you, out of your view, not too far, and not beside another archer.
function flankSite(h:Husk) {
  const from=Math.atan2(h.p.x/RX,h.p.z/RZ);
  let best=-Infinity, x=h.tgt!.x, z=h.tgt!.z;
  for (let i=0;i<12;i++) {
    const a=from+(i%2?-1:1)*rnd(0.2,1), k=rnd(0.62,0.82), u=RX*k*Math.sin(a), v=RZ*k*Math.cos(a);
    if (held(u,v)||!free(u,v,0.5)) continue;
    let score=rnd(3)-0.2*Math.hypot(u-h.p.x,v-h.p.z)-(S.mound?0:3*ahead(u,v));
    if (exposed({x:u,y:0,z:v})) score+=6;
    for (const q of husks.L) if (q!==h&&q.st!=='dead'&&!q.ledge&&Math.hypot((q.st==='run'?q.tgt!:q.p).x-u,(q.st==='run'?q.tgt!:q.p).z-v)<4) score-=4;
    if (score>best) {best=score;x=u;z=v}
  }
  h.tgt!.set(x,0,z);
  h.wait=7;
}
// Nobody stays where he has just shot from.
export function freshAngle(h:Husk) {
  if(h.type==='chief')return;
  if (h.ledge) {
    h.ledge.to=(h.ledge.u>0?-1:1)*rnd(0.1,SIDESTEP);
    return;
  }
  flankSite(h);
  h.st='run';
}
// A bolt has only just missed him. If he is not about to shoot, he may move.
const SHY=0.4;
export function shy(h:Husk) {
  if (h.st!=='cover'||h.fire<0.4||rnd()>SHY||h.type==='chief'||h.type==='shield'&&!h.bow) return;
  if (h.ledge&&(h.ledge.out>LIP||Math.abs(h.ledge.to-h.ledge.u)>0.02)) return;
  freshAngle(h);
}
