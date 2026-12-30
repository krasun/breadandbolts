// Moving pieces at Pula. The carpenters, harness and bronze share the caravan's materials.
import * as T from 'three';
import {PEN, RZ, TRAPS} from './arena.ts';
import {V, clamp, hullMat, noise} from './core.ts';
import {net, sdf} from './human.ts';
import {LIGHT} from './light.ts';
import {Timber, cord, ox, paint, sheet, sway, wheel} from './wagons.ts';
import {indexed} from './weld.ts';

const red={c:0xae2216,m:0,w:0.1}, gold={c:0xffc24d,m:0.52,ro:0.32,w:0.18};
const wood={c:0x62422a,m:0,w:0.16};
function part(k:Timber){
  const mesh=new T.Mesh(indexed(k.done()),hullMat({side:T.DoubleSide}));
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
function latch(k:Timber,y:number,z:number){
  k.cyl(0.54,0.54,0.1,{...red,p:[0,y,z],r:[Math.PI/2,0,0]},24);
  k.tor(0.49,0.095,{...gold,e:0.55,p:[0,y,z+0.09]},28);
  k.ball(0.15,{...gold,e:0.35,p:[0,y,z+0.13]});
}
function awning(scene:T.Scene,x:number,z:number,yaw:number) {
  const posts=new Timber(),k=new Timber();
  const fabric=(u:number,v:number)=>{
    const t=v-0.055*Math.pow(v,9)*noise(u*32,0.3);
    return [10*(u-0.5),6.8-2.1*t-0.48*Math.sin(Math.PI*u)-0.35*Math.sin(Math.PI*t)+0.075*Math.cos(u*40),10*t-5];
  };
  k.add(sheet(fabric,42,14),red);
  sway(k,(_,y)=>0.042*(7-y));
  for(const b of [0.88,0.935]){
    k.add(sheet((u,v)=>fabric(u,b+v*0.027),42,2),gold);
    sway(k,(_,y)=>0.042*(7-y));
  }
  for(const s of [-1,1]){
    const rear=[s*5.1,6.95,-5.1],front=[s*5,4.8,5];
    posts.bar([s*5.1,0,-5.1],rear,0.15,wood);
    posts.bar([s*5.1,3,-5.1],[s*5.1,6.86,-1.3],0.11,wood);
    posts.bar(rear,[s*5.1,6.86,-1.3],0.135,wood);
    cord(k,[[s*5.1,6.86,-1.3],front,[0,3.72,5]],0.057,{},8,5);
    cord(k,[rear,fabric((s+1)/2,0.5),front],0.055,{},8,5);
  }
  k.bar([-5.16,4.62,5],[5.16,4.62,5],0.11,wood);
  posts.bar([-5.15,6.86,-5],[5.15,6.86,-5],0.13,wood);
  latch(k,3.72,5);
  const roof=part(k),frame=part(posts);
  for(const mesh of [roof,frame]){
    mesh.position.set(x,0,z);
    mesh.rotation.y=yaw;
    scene.add(mesh);
  }
  return {mesh:roof,ring:V(x+5*Math.sin(yaw),3.72,z+5*Math.cos(yaw)),time:-1};
}
function pen(scene:T.Scene){
  const k=new Timber();
  for(let i=-5;i<=5;i++)k.bar([i*0.4,0,0],[i*0.4,3.5,0],0.067,wood);
  for(const y of [0.3,2.61,3.2])k.box(4.4,0.16,0.14,{...wood,p:[0,y,0.04]});
  latch(k,2.61,0.17);
  const mesh=part(k);
  mesh.position.set(PEN[0],0,PEN[1]);
  mesh.rotation.y=Math.PI/2;
  scene.add(mesh);
  return {mesh,ring:V(PEN[0]+0.23,2.61,PEN[1]),time:-1};
}

// Sculpt a team in harness, forelegs straight, rear hocks set back under the rump.
function horse() {
  const {ell,cone,sm}=sdf;
  const g=net((x,y,z)=>{
    const u=Math.abs(x);
    let d=ell(x,y,z,0,1.22,0,0.32,0.39,0.91);
    d=sm(d,ell(x,y,z,0,1.28,-0.65,0.34,0.4,0.36),0.14);
    d=sm(d,cone(x,y,z,[0,1.29,0.54],[0,1.96,0.92],0.31,0.149),0.13);
    d=sm(d,cone(x,y,z,[0,1.98,0.99],[0,1.64,1.39],0.175,0.11),0.093);
    for(const s of [-1,1]){
      const knee=[0.217,0.57,s>0?0.64:-0.83];
      d=sm(d,cone(u,y,z,[0.19,1.21,s*0.63],knee,0.171,0.072),0.1);
      d=sm(d,cone(u,y,z,knee,[0.22,0.105,s*0.66],0.062,0.052),0.05);
    }
    return d;
  },[-0.45,0,-1.08],[0.45,2.28,1.59],LIGHT?0.059:0.039,true);
  const k=new Timber(),mane={c:0x281811,m:0,w:0.13};
  k.add(g,{c:0x844528,m:0,w:0.13});
  paint(k,(c,x,y,z)=>c.multiplyScalar((0.78+noise(6*x+y,5*z)*0.37)*(y<0.48||z>1.3?0.4:1)));
  for(const s of [-1,1]){
    for(const end of [-1,1])k.cyl(0.075,0.091,0.105,{...mane,p:[0.22*s,0.059,end*0.66+0.02]},9);
    k.bar([s*0.09,2.07,0.91],[s*0.14,2.29,0.87],0.062,{...mane,r2:0.009});
    k.ball(0.032,{...mane,p:[s*0.148,2,1.086]});
    cord(k,[[s*0.14,2.08,0.93],[s*0.156,1.94,1.08],[s*0.105,1.69,1.35]],0.021,red);
    k.ball(0.045,{...gold,p:[s*0.151,1.95,1.04]});
  }
  k.tor(0.122,0.022,{...red,p:[0,1.72,1.29],r:[0.78,0,0]});
  k.tor(0.37,0.048,{...red,p:[0,1.27,0.21],s:[0.9,1.14,1]});
  for(let i=-3;i<=3;i++){
    k.bar([i*0.021,1.4,-0.86],[i*0.04,0.49,-1.32],0.054,{...mane,r2:0.02});
    k.bar([i*0.023,1.47,0.24],[i*0.02,2.11,0.83],0.071,mane);
  }
  return k;
}
// Swing each leg from its own shoulder or hip. A leading and trailing pair land at
// slightly different times. The hoof folds up on its return stroke.
function runner(k:Timber) {
  const mesh=part(k),p=mesh.geometry.getAttribute('position');
  const legs=Array.from({length:4},()=>[] as number[]);
  const rest=p.array.slice();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    if(p.getY(i)<1.02&&Math.abs(x)>0.086&&Math.abs(z)>0.34&&Math.abs(z)<1.03)
      legs[+(x>0)+2*+(z>0)].push(i);
  }
  function stride(t:number) {
    legs.forEach((leg,j)=>{
      const phase=t*14+(j%2)*1.3+(j>1?3.2:0);
      const swing=0.52*Math.cos(phase),fold=Math.max(0,-Math.sin(phase));
      for(const i of leg){
        const y=rest[3*i+1],r=clamp((1.02-y)*1.12);
        p.setY(i,y+r*(swing*swing*0.47+fold*fold*r*0.23));
        p.setZ(i,rest[3*i+2]+r*swing+fold*r*(1-r)*(j>1?0.42:-0.43));
      }
    });
    p.needsUpdate=true;
    mesh.rotation.x=0.048*Math.sin(14*t);
  }
  return {mesh,stride,rest:()=>{p.array.set(rest);p.needsUpdate=true;mesh.rotation.x=0}};
}
function cart(scene:T.Scene) {
  const group=new T.Group(),k=new Timber(),w=new Timber();
  k.box(1.46,0.16,1.48,{...wood,p:[0,0.72,0]});
  k.bar([-1,0.65,0],[1,0.65,0],0.091,wood);
  k.bar([0,0.69,0],[0,1.42,3.3],0.081,wood);
  k.bar([-1.15,1.42,3.3],[1.15,1.42,3.3],0.067,gold);
  const rail=(u:number,y:number)=>[0.74*Math.sin(u),y,0.83*Math.cos(u)];
  k.add(sheet((u,v)=>rail(4*u-2,0.78+0.69*v),20,3),red);
  for(const y of [0.8,1.47])cord(k,Array.from({length:17},(_,i)=>rail(i/4-2,y)),0.052,gold,24,7);
  for(let i=-4;i<=4;i++)k.ball(0.072,{...gold,p:rail(i*0.43,1.14)});
  wheel(w,0,0,0,{R:0.59,w:0.065,n:8,bronze:gold});
  const left=part(w),right=left.clone();
  const team=runner(horse());
  const near=team.mesh,far=near.clone();
  for(const s of [-1,1]){
    (s<0?left:right).position.set(s*0.9,0.65,0);
    (s<0?near:far).position.set(s*0.58,0,2.95);
    cord(k,[[s*0.53,1.49,0.62],[s*0.86,1.18,2.2],[s*0.73,1.74,4.24]],0.022,wood);
  }
  group.add(part(k),left,right,near,far);
  scene.add(group);
  return {group,roll(t:number,dist:number){
    left.rotation.x=right.rotation.x=dist/0.65;
    team.stride(t);
    far.rotation.x=near.rotation.x;
  }};
}
export function rig(scene:T.Scene){
  const awnings=TRAPS.map(({x,z,yaw})=>awning(scene,x,z,yaw));
  // The gate behind the chief lifts when help arrives.
  const boards=new Timber();
  for(let i=-6;i<=6;i++)boards.box(0.392,4.3,0.24,{...wood,p:[i*0.4,2.15,0],c:i%2?0x36241a:0x301f16});
  for(const y of [0.6,2.6,3.9])boards.box(5.2,0.26,0.18,{...wood,p:[0,y,0.2]});
  const exit=part(boards);
  exit.position.z=-RZ-5;
  scene.add(exit);
  const gate=pen(scene),k=new Timber();
  ox(k,0x352921);
  const bull=runner(k);
  bull.mesh.scale.setScalar(1.16);
  scene.add(bull.mesh);
  return {awnings,gate,exit,bull,cart:cart(scene)};
}
