// The rings are one-shot targets. Nothing here is required for victory.
import {charge, chariot, columnDistance, RX, TRAPS, wallDistance} from '../arena.ts';
import {rig} from '../arena-props.ts';
import {V, clamp} from '../core.ts';
import {capsule} from '../physics.ts';
import type {Accept, Side, Vec} from '../types.ts';
import {husks} from './people.ts';
import {damage} from './player.ts';
import {boss, killHusk} from './raiders.ts';
import {snd} from './sound.ts';
import {fx, scene} from './stage.ts';
import {S} from './state.ts';

let props:ReturnType<typeof rig>;
let ride=0, travel=0, hitAt=-1, hitByBull=false;
export function resetRigging(){
  props??=rig(scene);
  const {gate,awnings,bull,cart}=props;
  for(const a of [gate,...awnings]){
    a.time=-1;
    a.mesh.visible=true;
    a.mesh.position.y=0;
    a.mesh.scale.y=1;
  }
  props.exit.position.y=0;
  bull.rest();
  bull.mesh.visible=true;
  bull.mesh.position.set(-RX-2,0,0);
  bull.mesh.rotation.y=Math.PI/2;
  cart.group.visible=false;
  ride=travel=0;
  hitAt=-1;
  hitByBull=false;
}
export function meetArena(o:Vec,d:Vec,max:number,who:Side,accept:Accept){
  const {gate,awnings}=props;
  accept(wallDistance(o,d,max,gate.time<0),'wood',{stone:true});
  accept(columnDistance(o,d,max),'wood',{stone:true});
  if(who!=='p')return;
  for(let i=0;i<=awnings.length;i++){
    const {ring,time}=awnings[i]??gate;
    if(time<0)accept(capsule(o,d,ring,ring,0.67),'wood',{latch:i});
  }
}
export function trip(i:number){
  const a=props.awnings[i]??props.gate;
  if(a.time>=0)return;
  a.time=0;
  snd('metal',a.ring,{g:1.5,rank:'key'});
}
function drop(i:number){
  const {x,z,yaw}=TRAPS[i],c=Math.cos(yaw),s=Math.sin(yaw);
  const p=V(x,0,z);
  snd('wood',p,{g:2,rank:'key'});
  fx.dust(p,22,1.3,5);
  for(const h of husks.L){
    if(h.st==='dead'||h.p.y>1)continue;
    const u=h.p.x-x,v=h.p.z-z;
    if(Math.abs(c*u-s*v)<5.3&&Math.abs(s*u+c*v)<5.3)
      killHusk(h,V(u,1,v),'pot','p');
  }
}
function stampede(dt:number){
  const {gate,bull}=props;
  const t=gate.time+=dt;
  gate.mesh.position.y=clamp(t*1.6)*3.5;
  if(t>0.62)gate.mesh.visible=false;
  if(t<0.48||!bull.mesh.visible)return;
  const x=-(RX+2)+12*(t-0.48);
  if(x>RX+3){bull.mesh.visible=false;return}
  const {z,yaw}=charge(x),p=bull.mesh.position;
  p.set(x,0,z);
  bull.mesh.rotation.y=yaw;
  bull.stride(t);
  if(t%0.21<dt){
    fx.dust(p,4,0.5,1.8);
    snd('dirt',p,{g:1.3});
  }
  for(const h of husks.L){
    if(h.st==='dead'||h.p.y>0||Math.hypot(h.p.x-x,h.p.z-z)>1.55)continue;
    killHusk(h,V(7,4,4*Math.cos(x*Math.PI/RX)),'pot','p');
  }
  if(!hitByBull&&S.p.y<1.4&&Math.hypot(S.p.x-x,S.p.z-z)<1.65){
    damage(36,V(Math.sin(yaw),0,Math.cos(yaw)),'The bull trampled you. Clear its path before shooting the latch.');
    hitByBull=true;
  }
}
function race(dt:number){
  if(!boss)return;
  const cart=props.cart,p=cart.group.position;
  const {x,z,yaw}=chariot(ride);
  if(ride)travel+=Math.hypot(x-p.x,z-p.z);
  cart.group.visible=true;
  p.set(x,0,z);
  cart.group.rotation.y=yaw;
  cart.roll(ride,travel);
  if(boss.st!=='dead'){
    boss.p.set(x,0.8,z);
    boss.f=null;
  }
  if(ride%0.18<dt){
    fx.dust(p,3,0.42,1.5);
    snd('dirt',p);
  }
  // Count a collision with the harness and the axle as one hit.
  const u=S.p.x-x,v=S.p.z-z,c=Math.cos(yaw),s=Math.sin(yaw);
  if(ride>hitAt&&S.p.y<1.4&&Math.abs(c*u-s*v)<1.28&&Math.abs(s*u+c*v-1.6)<2.7){
    hitAt=ride+1.5;
    damage(25,V(s,0,c),'The chariot ran you down. Move inside its path or up to the gallery.');
  }
  ride+=dt;
}
export function moveRigging(dt:number){
  if(S.over){
    if(S.hp>0)props.exit.position.y=Math.min(4,props.exit.position.y+dt*1.8);
    return;
  }
  props.awnings.forEach((a,i)=>{
    if(a.time<0||!a.mesh.visible)return;
    const old=a.time,t=a.time+=dt;
    if(old<0.72&&t>=0.72)drop(i);
    a.mesh.position.y=-Math.min(3.62,6.7*t*t);
    a.mesh.scale.y=1-0.49*clamp((t-0.72)*3);
    if(t>1.08)a.mesh.visible=false;
  });
  if(props.gate.time>=0)stampede(dt);
  race(dt);
}
