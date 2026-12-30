// One arbalester, two firing positions. The gallery is exposed to every bow, but out of
// reach of a blade. On the sand you can break a line of fire with a column.
import {GALLERY, RIM, START, SWITCH, inside, oval} from '../arena.ts';
import {seek} from '../bodies.ts';
import {V, clamp, rnd} from '../core.ts';
import {resetMotion} from '../feel.ts';
import type {Husk, RaiderType, WaveType} from '../types.ts';
import {cut} from './graphics.ts';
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
function postLabel() {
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
type Shoot = (h:Husk,dt:number,mad:boolean)=>void;
export function fight(h:Husk,dt:number,shoot:Shoot) {
  const p=h.p, d=Math.hypot(p.x-S.p.x,p.z-S.p.z);
  if(h.type==='chief'||h.type==='glint'&&p.y>0){
    shoot(h,dt,true);
    return;
  }
  const melee=!!h.knife || h.type==='shield';
  h.blade=melee&&!S.mound?1:0;
  if (h.blade) {
    h.st='run';
    h.tgt!.copy(S.p);
    if(d<1.48||h.swg>=0)return cutAtPlayer(h,d,dt);
    h.fire=Math.min(h.fire,0.18);
    return advance(h,dt,true);
  }
  // Runners below the gallery put away their knives and draw bows.
  h.swg=-1;
  if (h.type==='shield') h.bow=true;
  if (h.st==='cover') return shoot(h,dt,true);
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
// A mark for threats behind you or outside the view, including on small phones without a map.
let danger: HTMLElement | undefined;
export function warnings() {
  postLabel();
  if(!danger) {
    danger=document.createElement('div');
    danger.id='danger';
    danger.ariaHidden='true';
    $('hud').append(danger);
  }
  let count=0;
  const wide=Math.atan(Math.tan(0.50-0.29*S.foc)*innerWidth/innerHeight);
  for(const h of husks.L){
    if(h.st==='dead'||h.gone||S.over)continue;
    const dx=h.p.x-S.p.x, dz=h.p.z-S.p.z;
    const a=Math.atan2(dx,-dz)+S.yaw;
    if(Math.cos(a)>Math.cos(wide*0.92))continue;
    const near=h.blade?Math.hypot(dx,dz)<10:h.fire<1.65&&h.st==='cover';
    const arrow=(danger.children[count] as HTMLElement)||danger.appendChild(document.createElement('i'));
    count++;
    arrow.hidden=false;
    arrow.classList.toggle('imminent',near);
    const radius=Math.min(innerWidth,innerHeight)*(near?0.26:0.32);
    arrow.style.transform='rotate('+a.toFixed(3)+'rad) translateY(-'+Math.round(radius)+'px)';
  }
  for(let i=count;i<danger.children.length;i++)(danger.children[i] as HTMLElement).hidden=true;
}
