// Pula, abandoned in the middle of construction.
import * as T from 'three';
import {BAYS, COLUMNS, GALLERY, RIM, RZ, angle, courses, oval, wallTop} from './arena.ts';
import {pennant, vexillum} from './banners.ts';
import {solid} from './bodies.ts';
import {V, clamp, fbm, noise} from './core.ts';
import {grown} from './coast.ts';
import {crane} from './monuments.ts';
import {LIGHT} from './light.ts';
import {Timber, coil, crate, paint, sheet} from './wagons.ts';
import {Masonry, aside, halfway, joinStill, lr, mark, skin, tussock} from './world.ts';
import type {Built, Part} from './world.ts';

const limestone = [0xd9cbb1, 0xe5d9c0, 0xcfc4b2, 0xd5c6ab, 0xe0d2b8].map(c => new T.Color(c));
const lime = () => limestone[Math.floor(lr(0, limestone.length))];
const wood = {c:0x805436, m:0, ro:0.86, w:0.16};
const scarlet = 0xa72419;
function add(scene: T.Scene, g: T.BufferGeometry, kind: string) {
  const mesh = new T.Mesh(g, skin(kind));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.sheer = kind === 'awning';
  scene.add(mesh);
  return mesh;
}
export function sand(scene: T.Scene) {
  const g = new T.PlaneGeometry(116, 136, 48, 56).rotateX(-Math.PI/2);
  const p=g.attributes.position,count=p.count;
  // Roll the edge of the headland down into the sea.
  for(let i=0;i<count;i++){
    const x=p.getX(i),z=p.getZ(i);
    const edge=Math.hypot(x/54,z/64)+0.055*noise(x*0.2,z*0.2);
    if(edge>0.94)p.setY(i,-135*(edge-0.94));
  }
  g.computeVertexNormals();
  g.setAttribute('aOcc', new T.BufferAttribute(new Float32Array(count), 1));
  g.setAttribute('aCl', new T.BufferAttribute(new Float32Array(3*count), 3));
  const mesh = add(scene, g, 'rock') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
  mesh.castShadow = false;
  // There are no mountains beyond the shadow map.
  const rim = new T.DataTexture(new Uint16Array(256*256),256,256,T.RedFormat,T.HalfFloatType);
  rim.needsUpdate = true;
  return {ground:[mesh],rim};
}
// Shape a curved course. Neighbours share the same end planes, even at the ends of the oval.
function block(m: Masonry, a: number, b: number, y: number, h: number, from: number, to: number, shade=1) {
  m.hexa(Array.from({length:8},(_,i)=>{
    const [x,z] = oval(i&1?b:a,i&4?from:to);
    return [x,i&2?y+h:y,z];
  }),{tint:lime(),b:0.024,chip:0.35,out:0.006,shade:shade*lr(0.86,1.02),stain:0.22,floor:0});
}
// Map a rectangular arch onto the oval. Wedge stones are cut radially around the
// springing line. The second course fills the haunches to a level cornice.
function arcade(m: Masonry, bay: number, out: number, base: number, h: number, gate=false) {
  const [x,z] = oval(bay-0.5,out), [u,v] = oval(bay+0.5,out);
  const span = Math.hypot(x-u,z-v), r = span*(gate?0.375:0.35), top = h-0.57, spring = top-r-0.6;
  const to = out + (gate?3:1.65);
  for (const side of [-1,1]) {
    const a = bay + side * r/span, b = bay + side*0.5;
    for(let i=0;i<4;i++) block(m,Math.min(a,b),Math.max(a,b),base+i*spring/4,spring/4,out,to);
    const at = bay+side*0.5;
    block(m,at-0.096,at+0.096,base,0.35,out-0.33,to);
    block(m,at-0.081,at+0.081,base+0.35,spring-0.35,out-0.24,out+0.15);
    block(m,at-0.18,at+0.18,base+spring-0.25,0.24,out-0.34,to);
  }
  const n = gate?11:13;
  for(let j=0;j<n;j++) {
    const key = j===(n-1)/2;
    for(const fill of [false,true]){
      const pts = Array.from({length:8},(_,i)=>{
        const a = Math.PI*((j+(i&1))/n-0.5), d = r+((i&2)||fill?0.53:0);
        const pos = bay+Math.sin(a)*d/span;
        const [x,z] = oval(pos,i&4?out-(fill?0:key?0.29:0.15):to);
        return [x,base+(fill&&(i&2)?top:spring+Math.cos(a)*d),z];
      });
      m.hexa(pts,{b:0.025,out:0.006,tint:lime(),floor:0,shade:fill?0.83:key?1.1:lr(0.88,1.04)});
    }
  }
  const end = (r+0.53)/span;
  for(const s of [-1,1]){
    const a = bay+s*end, b = bay+s*0.5;
    block(m,Math.min(a,b),Math.max(a,b),base+spring,top-spring,out,to,0.85);
  }
  block(m,bay-0.5,bay+0.5,base+top,0.3,out-0.18,to,0.8);
  block(m,bay-0.5,bay+0.5,base+h-0.27,0.27,out-0.49,to+0.25);
}
// Only the eastern end has enough masonry to carry benches. Elsewhere there are
// isolated spans, piers waiting for a keystone, and open views down to the water.
const seats = (b:number) => (b>=7&&b<=10)||(b>=19&&b<=21)||(b>=25&&b<=26);
const spans = [2,3,7,8,9,10,15,16,19,20,21,25,26,27,43,44];
export function stands(scene: T.Scene) {
  aside(52,()=>{
    for(let sector=0;sector<8;sector++){
      const m = new Masonry();
      for(let j=0;j<6;j++) {
        const b = sector*6+j;
        if(!j) arcade(m,b,0,0,RIM,true);
        else for(let i=0;i<courses[b];i++) {
          const a=b-0.5;
          for(const [lo,hi] of i%2?[[a,a+0.5],[a+0.5,a+1]]:[[a,a+0.27],[a+0.27,a+0.77],[a+0.77,a+1]])
            block(m,lo,hi,i*0.57,0.57,0,2.65,0.93);
        }
        if(seats(b))for(let i=0;i<5;i++) {
          const y=wallTop(b)+0.44*i, out=2.45+i*0.83;
          block(m,b-0.5,b+0.5,0,y+0.44,out,out+0.84,0.89);
        }
        if(spans.includes(b)) arcade(m,b,8,0,7.8);
        else if(spans.includes(b-1)||spans.includes(b+1)) {
          const at=b+(spans.includes(b-1)?0.5:-0.5);
          const n=2+(b*7)%6;
          for(let i=0;i<n;i++)block(m,at-0.14,at+0.14,i*0.73,0.73,7.8,9.7);
        }
      }
      add(scene,m.geometry(),'stone');
    }
  });
}
function scaffold(k:Timber,b:number) {
  const at=(x:number,y:number,d:number)=>{const [u,v]=oval(b+x,d);return [u,y,v]};
  const levels=b%2?2:3;
  for(let j=0;j<=2;j++){
    const u=j*0.65-0.65;
    for(const d of [4,5.8])k.bar(at(u,0,d),at(u,levels*2.05+lr(0.4,1.6),d),0.085,wood);
    for(let i=1;i<=levels;i++){
      const y=i*2.05;
      k.bar(at(u,y-0.15,3.7),at(u,y-0.15,6.1),0.09,wood);
      if(!j)continue;
      const from=at(u-0.65,y-2.05,4),to=at(u,y,4);
      k.bar(from,to,0.068,wood);
      k.bar([from[0],y,from[2]],[to[0],y-2.05,to[2]],0.068,wood);
      for(let p=0;p<5;p++){
        const d=4.08+p*0.4;
        const a=at(u-0.7,y,d),z=at(u+0.05,y,d);
        k.box(Math.hypot(z[0]-a[0],z[2]-a[2]),0.14,0.385,{...wood,p:at(u-0.325,y,d),r:[0,-Math.atan2(z[2]-a[2],z[0]-a[0]),0],c:p%2?0x91623e:0x795138});
      }
    }
  }
  // The top of a ladder projects a little above the working platform.
  const h=levels*2.05+0.8;
  for(const x of [-0.07,0.07])k.bar(at(x,0,2.8),at(x,h,4),0.054,wood);
  for(let y=0.28;y<h;y+=0.34)k.bar(at(-0.07,y,2.8+y*1.2/h),at(0.07,y,2.8+y*1.2/h),0.044,wood);
  const mast=at(0.65,h+1.15,4);
  k.bar(at(0.65,h-1,4),mast,0.05,wood);
  pennant(k,mast,{c:scarlet,l:2.6});
}
function carpentry(scene:T.Scene) {
  const still:[T.BufferGeometry,T.Matrix4][]=[];
  const platform=new Timber();
  for(const b of [2,11,22,29,40.2]){
    const [x,z]=oval(b,6.1);
    // A treadwheel above the north wall, on a temporary lifting platform.
    const raised=b===2;
    if(raised){
      for(const s of [-1,1]){
        const [u,v]=oval(b+s*0.56,3.7),[a,c]=oval(b+s*0.56,8.1);
        platform.bar([u,0,v],[u,3.5,v],0.19,wood);
        platform.bar([a,0,c],[a,3.5,c],0.19,wood);
        platform.bar([u,0,v],[a,3.4,c],0.15,wood);
        platform.bar([u,3.3,v],[a,3.3,c],0.18,wood);
      }
      for(let i=0;i<11;i++){
        const [u,v]=oval(b,3.6+i*0.43);
        platform.box(7.55,0.22,0.42,{...wood,p:[u,3.59,v],r:[0,-angle(b),0]});
      }
    }
    crane(still,x,raised?3.7:0,z,-angle(b)+(b>30?-0.85:raised?1.09:0.62));
  }
  add(scene,platform.done(),'timber');
  scene.add(joinStill(still));
  for(let sector=0;sector<8;sector++) {
    const k=new Timber(), m=new Masonry();
    for(let j=0;j<6;j++){
      const b=sector*6+j, a=angle(b);
      if([4,14,17,28,34,45].includes(b))scaffold(k,b);
      if(seats(b))for(let i=0;i<5;i++){
        const out=2.72+i*0.83, [x,z]=oval(b,out),y=wallTop(b)+0.44*(i+1);
        const [u,v]=oval(b-0.48,out),[p,q]=oval(b+0.48,out);
        k.box(Math.hypot(p-u,q-v),0.14,0.53,{p:[x,y+0.05,z],r:[0,-Math.atan2(q-v,p-u),0],...wood,c:[0x976748,0x815034,0x754027][(i+j)%3]});
      }
      if(!j){
        const [x,z]=oval(b,5);
        if(b)k.box(6.6,4.5,0.28,{p:[x,2,z],r:[0,-a,0],c:0x211610,m:0});
        k.box(5.6,0.4,4,{p:[x,4.1,z],r:[0,-a,0],...wood});
        if(b===24)continue;
        for(const s of [-1,1]){
          const c=(b+s+BAYS)%BAYS,[u,v]=oval(b+s*0.72,0.34);
          const north=!b;
          vexillum(k,{at:[u,wallTop(c),v],ry:-a,tall:north?5.6:3.45,w:north?1.95:1.22,h:north?3.6:2.1,mark:sector%2?'wreath':'eagle',r:0.065,discs:2});
        }
      }else if(!seats(b)&&j%2){
        // Ashlar left on the coping, planks on the workmen's side.
        for(let i=0;i<(b%4===1?5:2);i++){
          const [x,z]=oval(b+(i%3-1)*0.26+(i>2?0.1:0),0.96);
          m.box(1.22,0.54,1.05,{p:[x,wallTop(b)+0.26+(i>2?0.54:0),z],r:[0,-a+lr(-0.12,0.12),0],tint:lime(),rough:0.02});
        }
        for(let i=0;i<6;i++){
          const [x,z]=oval(b,3.34+i%2*0.36);
          k.box(4.3,0.19,0.34,{p:[x,0.095+Math.floor(i/2)*0.19,z],r:[0,-a+lr(-0.09,0.09),0],...wood});
        }
      }
    }
    add(scene,k.done(),'awning');
    add(scene,m.geometry(),'stone');
  }
}
// The site sits on a low headland. Small limestone islands and crossing sails break
// the horizon on the exposed, western side.
function coast(scene:T.Scene) {
  const k=new Timber();
  k.add(sheet((u,v)=>[(u-0.5)*780,-5+lr(-0.26,0.26),(0.5-v)*780],130,145),{c:0x298296,m:0,ro:0.35,w:0.02});
  paint(k,(c,x,_,z)=>c.multiplyScalar(0.86+0.33*noise(x*0.27,z*0.63)));
  for(const [cx,cz,w,d,h] of [[-225,-80,64,95,17],[-204,108,44,55,12],[40,-214,155,74,27],[170,-4,85,210,53],[26,202,154,53,22]]){
    k.add(sheet((u,v)=>{
      const x=(u-0.5)*2,z=1-2*v;
      return [cx+w*x+lr(-1,1),-8+h*(1-x*x-z*z)*(0.55+0.9*fbm(u*7,v*5)),cz+d*z+lr(-1,1)];
    },48,36),{c:0x687547,m:0,w:0.07});
    paint(k,(c,x,y,z)=>c.lerp(new T.Color(0xb5a891),clamp(0.6-y*0.18+0.5*noise(x,z))).multiplyScalar(lr(0.75,1.15)));
  }
  for(const [x,z,s] of [[-106,-34,1],[-131,29,0.75],[-145,43,0.58],[-68,-123,0.74]]){
    k.ball(1,{p:[x,-4.6,z],s:[2*s,1*s,7*s],...wood});
    k.bar([x,-5,z],[x,14*s-4,z],0.14,wood);
    k.add(sheet((u,v)=>[x+s*Math.sin(u*Math.PI)*2,(12-v*9)*s-4,z+(u-0.5)*s*(8+v)],9,7),{c:0xffebbf,m:0,w:0.1});
  }
  add(scene,k.done(),'awning').castShadow=false;
  const plant=(g:T.BufferGeometry,kind:string,places:number[][])=>{
    const mesh=new T.InstancedMesh(g,skin(kind),places.length);
    places.forEach(([x,z,s],i)=>mesh.setMatrixAt(i,new T.Matrix4().makeRotationY(i*2.41).scale(V(s,s,s)).setPosition(x,-0.05,z)));
    mesh.computeBoundingSphere();
    mesh.castShadow=mesh.receiveShadow=true;
    scene.add(mesh);
  };
  for(const kind of ['pine','cypress','olive'] as const){
    const places=[];
    for(const b of [0,5,9,12,13,16,20,23,27,32,38,43,46]){
      for(let i=0;i<(kind==='cypress'?3:1);i++){
        const [x,z]=oval(b+lr(-0.9,0.9),lr(10.5,14));
        places.push([x,z,lr(0.75,1.8)]);
      }
    }
    plant(grown(kind,false),LIGHT?'palm':'sprig',places);
  }
  const grass=[];
  for(let i=0;i<460;i++){
    const b=lr(0,BAYS);
    if(Math.abs(b-6*Math.round(b/6))<0.5)continue;
    const [x,z]=oval(b,-lr(0.1,2.6));
    grass.push([x,z,lr(0.7,2.25)]);
  }
  for(const {x,z} of COLUMNS)for(let i=0;i<9;i++)grass.push([x+1.2*Math.cos(i),z+1.2*Math.sin(i),lr(0.6,1.35)]);
  plant(tussock(Array.from({length:104},()=>lr()),0x737433,0xbaab58),'tussock',grass);
}
function furniture(scene:T.Scene) {
  const m=new Masonry(), k=new Timber();
  for(const {x,z,r,top} of COLUMNS){
    solid({x,z,r,top});
    m.drum(1.18,1.14,0.32,{p:[x,0,z],tint:lime()});
    m.drum(1.08,0.92,0.22,{p:[x,0.32,z],tint:lime()});
    const n=Math.ceil((top-0.54)/1.5), h=(top-0.54)/n;
    for(let i=0;i<n;i++)m.drum(0.93-i*0.03,0.90-i*0.03,h,{p:[x,0.54+i*h,z],tint:lime(),flute:0.055,seg:48});
    if(top>2){
      m.drum(0.85,1.04,0.24,{p:[x,top-0.32,z],tint:lime()});
      m.box(2.14,0.25,2.14,{p:[x,top,z],rough:0.016,tint:lime()});
      for(const y of [0.73,top-0.6])k.cyl(0.968,0.968,0.18,{p:[x,y,z],c:0x956125,m:0.65,w:0.28},32);
    }
    if(x&&top>2){
      // The lifting slings are still on two of the drums.
      if(x*z<0)coil(k,[x,1.1,z],[x,1.47,z],0.94,0.042,4,{c:0xb48e5d},28,5);
      for(let i=0;i<4;i++){
        const s=Math.sign(x),a=lr(-0.64,0.64);
        k.box(lr(1.2,2.9),0.08,lr(0.13,0.31),{...wood,p:[x+s*(1.7+i*0.35),0.025+i*0.016,z-0.8+i*0.43],r:[0,a,0]});
      }
    }
    for(let i=0;i<28;i++){
      const a=lr(0,Math.PI*2),d=lr(1.2,3.15),s=lr(0.04,0.19);
      m.box(s*1.5,s,s,{p:[x+d*Math.cos(a),0.012,z+d*Math.sin(a)],r:[lr(),a,lr()],rough:0.018,tint:lime()});
    }
  }
  // Chips from the stonecutters and loose boards around the edge. Keep the track clear.
  for(let b=1;b<BAYS;b++){
    if(b%6===0)continue;
    const [x,z]=oval(b,-0.56);
    if(b%3===1)for(let j=0;j<3;j++){
      k.box(3.5,0.18,0.27,{...wood,p:[x,j*0.17+0.08,z],r:[0,-angle(b)+lr(-0.14,0.14),0]});
    }
    for(let j=0;j<(LIGHT?3:10);j++){
      const [u,v]=oval(b+lr(-0.45,0.45),lr(-4,0)),s=lr(0.035,0.24);
      m.box(s*1.7,s,s,{p:[u,0.015,v],r:[lr(),lr(0,6),lr()],rough:0.04,tint:lime()});
    }
  }
  // The gallery projects clear of the benches, so even a low shot clears the front edge.
  const {y,z}=GALLERY;
  for(let i=0;i<20;i++)k.box(10,0.18,0.39,{p:[0,y-0.09,z-1+i*0.4],...wood,c:i%2?0x8e6040:0x744629});
  for(const x of [-4.7,-2.4,2.4,4.7]){
    k.bar([x,0,RZ+0.4],[x,y,RZ+0.4],0.19,wood);
    k.bar([x,RIM+1,RZ+0.4],[x,y-0.25,z-0.8],0.16,wood);
    k.box(0.32,0.35,8.2,{p:[x,y-0.3,z+2.7],...wood});
  }
  for(const s of [-1,1]){
    vexillum(k,{at:[s*4.8,y,z],tall:4.8,w:1.3,h:2.3,r:0.055,mark:'eagle',discs:2});
    crate(k,1.3,1,1.25,[s*3,y+0.5,z+4],s*0.2,1);
  }
  add(scene,m.geometry(),'stone');
  add(scene,k.done(),'awning');
}
export function buildArena(scene:T.Scene,part?:Part): Built {
  if(part)mark(scene,'ground');
  const floor = part?{ground:[],rim:new T.DataTexture()}:sand(scene);
  if(part)mark(scene,'batch');
  else stands(scene);
  halfway.run();
  aside(17,()=>{carpentry(scene); furniture(scene); coast(scene)});
  return {...floor,cover:[],brazier:V(),mine:V(),solid:COLUMNS};
}
