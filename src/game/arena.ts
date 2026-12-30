// Your team holds the sand, and you have two firing positions. The gallery is exposed to every bow,
// but out of reach of a blade. On the sand you can break a line of fire with a column.
import {GALLERY, RIM, STANDS, START, SWITCH, SWORDS, columnDistance, held, inside, oval, wallDistance} from '../arena.ts';
import {seek} from '../bodies.ts';
import {V, clamp, lerp, rnd} from '../core.ts';
import {resetMotion} from '../feel.ts';
import type {Husk, RaiderType, WaveType, XZ} from '../types.ts';
import {shootAt} from './garrison.ts';
import {cut} from './graphics.ts';
import {allies, duel} from './guards.ts';
import {husks, pace, turn} from './people.ts';
import {damage} from './player.ts';
import {blocks, spawnAt} from './raiders.ts';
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
// The marksmen look over the coping, the others come out of the shaded passage beneath.
export function enterArena(type: WaveType, side: number) {
  let stand = type === 'glint';
  // A survivor from an earlier wave may still be covering this entrance.
  const [u,v] = oval(side*6,0.45);
  if (stand && husks.L.some(h=>h.st!=='dead' && h.type==='glint' && Math.hypot(h.p.x-u,h.p.z-v)<3)) stand=false;
  const [x,z] = oval(side*6 + (stand ? 0.31 : 0), stand ? 0.45 : 2.6);
  const h = spawnAt(type==='knife'?'husk':type as RaiderType,V(x,stand?RIM:0,z));
  h.yaw = Math.atan2(-x,-z);
  h.st = stand ? 'cover' : 'run';
  h.fire = rnd(2.7,4);
  h.aimAt = 'p';
  h.tall = true;
  h.swg = -1;
  if(type==='knife') {
    h.knife = true;
    h.hp = h.maxHP = 0.5;
  }
  if (type==='chief') h.hp = h.maxHP = 5;
  h.tgt = V(x,0,z);
  h.wait = 0;
  snd('wood',h.p,{g:1.5});
  return h;
}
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
function clearShot(h:Husk,q:Husk) {
  sight.copy(h.p).setY(h.p.y+1.5);
  way.copy(q.p).setY(q.p.y+1.1).sub(sight);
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
// Whom he goes for with a blade: the closest of you. Null means you.
function closest(h:Husk) {
  let best:Husk|null=null, least=S.mound?Infinity:Math.hypot(h.p.x-S.p.x,h.p.z-S.p.z);
  for (const q of allies) {
    if (q.st==='dead') continue;
    const d=q.p.distanceTo(h.p)+(q===h.foe?-2:0);
    if (d<least) {least=d;best=q}
  }
  return best;
}
// Whom he shoots at: you, or now and then the closest teammate he can see.
function pickTarget(h:Husk) {
  h.aimAt='p';
  if (rnd()<AT_YOU) return;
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
    if(d<1.95 && off<0.95 && S.p.y<1.3) damage(h.knife?8:13,V(dx,0,dz).normalize());
  }
  if(h.swg>=1) {h.swg=-1;h.fire=0.7}
}
function advance(h:Husk,dt:number,melee:boolean) {
  const p=h.p,t=h.tgt!;
  const by=seek(h,t.x,t.z,dt,blocks,0.45);
  const dx=(by?.[0]??t.x)-p.x, dz=(by?.[1]??t.z)-p.z;
  const off=turn(h,Math.atan2(dx,dz),dt,4.2);
  const speed=h.knife?5.9:h.type==='shield'?3.2:3.9;
  pace(h,h.stag>0?0:speed*clamp(1.3-off,0.1,1),dt);
  const x=p.x+Math.sin(h.yaw)*h.v*dt,z=p.z+Math.cos(h.yaw)*h.v*dt;
  if (inside(x,z,0.7) || !inside(p.x,p.z,0.7) && x*x+z*z<p.x*p.x+p.z*p.z) {
    p.x=x;p.z=z;
  }
  h.cr=h.aim=h.draw=0;
  if (!melee && (Math.hypot(dx,dz)<0.85&&!by || (h.wait-=dt)<0)) {
    h.st='cover';
    h.fire=rnd(1.6,2.9);
    h.roam=rnd(6,12);
  }
}
// How often a raider aims at you rather than at your team, and how long the team's arbalests take to span.
const AT_YOU=0.2, TEAM_RELOAD:XZ=[6.5,8.5], MEND=3, LIFE=6;
type Shoot = (h:Husk,dt:number,mad:boolean)=>void;
export function fight(h:Husk,dt:number,shoot:Shoot) {
  const p=h.p, d=Math.hypot(p.x-S.p.x,p.z-S.p.z);
  if(!h.aimAt||h.aimAt==='c'&&(!h.prey||h.prey.st==='dead'))pickTarget(h);
  if(h.type==='chief'||h.type==='glint'&&p.y>0){
    shoot(h,dt,false);
    return;
  }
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
  if (h.st==='cover') return shoot(h,dt,false);
  if(h.wait<=0 || !inside(h.tgt!.x,h.tgt!.z,1)){
    const a=Math.atan2(p.x,p.z)+rnd(-0.32,0.32);
    const r=rnd(21,28);
    h.tgt!.set(r*Math.sin(a),0,r*Math.cos(a));
    h.wait=6;
  }
  advance(h,dt,false);
}
// After a few shots archers on the sand break away, especially when blocked by a pillar.
export function freshAngle(h:Husk) {
  h.roam=rnd(7,11);
  if(h.type==='glint'&&h.p.y>0||h.type==='chief')return;
  const a=Math.atan2(h.p.x,h.p.z)+(rnd()<0.5?-1:1)*rnd(0.5,1.2);
  h.tgt!.set(24*Math.sin(a),0,24*Math.cos(a));
  h.st='run';
  h.wait=7;
}
