// What people carry and wear besides their clothes.
import * as T from 'three';
import {Kit,clamp,lerp,V} from './core.ts';
import {bowGeo,xbowGeo,arrowGeo} from './weapons.ts';
import {vexillum} from './banners.ts';
import {Timber} from './wagons.ts';
import type {XYZ} from './types.ts';
// Flat paint for a curved board: a ribbon through pts, wide as w(t), laid on height z(x,y).
const ribbon=(pts: number[][],w: (t: number)=>number,z: (x: number,y: number)=>number)=>{const g=new T.PlaneGeometry(1,1,1,pts.length-1),p=g.attributes.position;pts.forEach(([x,y],i: number)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,h=w(i/(pts.length-1))*.5,u=-(b[1]-a[1])/l*h,v=(b[0]-a[0])/l*h;for(const e of[0,1]){const X=x+(e?-u:u),Y=y+(e?-v:v);p.setXYZ(i*2+e,X,Y,z(X,Y))}});g.computeVertexNormals();return g};
export function parts(){const o={} as {plate: T.BufferGeometry; gilt: T.BufferGeometry; signum: T.BufferGeometry; sword: T.BufferGeometry; buck: T.BufferGeometry; gun: T.BufferGeometry; xb: T.BufferGeometry; arr: T.BufferGeometry; str: T.BufferGeometry; stone: T.BufferGeometry; shield: T.BufferGeometry; cell: T.BufferGeometry};let k: Kit;
  const BR=0xa07a3c,IR=0x6f6a63,brass={c:BR,m:.75,ro:.34,w:.17},iron={c:IR,m:.8,ro:.46,w:.45};
  // Bronze lames on the shoulders of the gang boss. His breastplate is part of his body mesh.
  k=new Kit();for(const s of[-1,1]){for(let i=0;i<3;i++)k.add(new T.SphereGeometry(1,16,5,0,6.2832,.55*+(i>0),i?.95:1.35),{p:[s*(.200+i*.020),.452-i*.030,.012],r:[0,0,s*(-.45-i*.24)],s:[.100+i*.006,.078,.112],...brass})}
  o.plate=k.done();
  // The standard-bearer: the same harness gilded, and a tall pole with discs, a hand and a red banner.
  {const g=o.plate.clone(),c=g.attributes.color,t=new T.Color();for(let i=0;i<c.count;i++){t.fromBufferAttribute(c,i);const l=Math.min(1.5,(t.r+t.g+t.b)*1.15);c.setXYZ(i,.98*l,.64*l,.17*l)}o.gilt=g;
   const gold={c:0xf2bd45,m:.8,ro:.26,w:.05};k=new Timber();k.bar([0,-1.25,0],[0,1.62,0],.018,{c:0x5f3a20,m:0,ro:.7,w:.2},9);k.add(new T.ConeGeometry(.026,.14,8),{p:[0,-1.31,0],r:[Math.PI,0,0],...gold});
   for(const y of[.24,.54,.84]){k.cyl(.125,.125,.022,{p:[0,y,.016],r:[1.5708,0,0],...gold},24);k.tor(.125,.013,{p:[0,y,.016],...gold},24);k.ball(.036,{p:[0,y,.032],...gold},10)}
   k.bar([-.32,1.50,0],[.32,1.50,0],.013,gold,8);for(const e of[-1,1])k.ball(.026,{p:[e*.33,1.50,0],...gold},8);
   vexillum(k as Timber,{at:[0,1.50,0],tall:0,w:.60,h:.46,mark:'eagle',ink:0xf2bd45,pole:false,r:.012,gust:.6,sun:0});
   k.box(.085,.10,.026,{p:[0,1.69,0],...gold,b:.01});for(let i=0;i<4;i++)k.bar([-.032+i*.0215,1.72,0],[-.036+i*.024,1.84-.012*Math.abs(i-1.5),0],.010,gold,6);k.bar([.040,1.68,0],[.078,1.745,0],.010,gold,6);
   o.signum=k.done()}
  // Short sword: ribbed bone grip, bronze guard, a blade with a central ridge and ground edges.
  k=new Kit();for(let i=0;i<4;i++)k.tor(.0125,.0052,{p:[0,0,-.036+i*.024],c:0xc2a67a,m:0,ro:.55,w:.05},10);k.cyl(.0125,.0125,.10,{r:[1.5708,0,0],c:0xb0925f,m:0,ro:.55,w:.05},10);k.ball(.022,{p:[0,0,-.064],c:0x6b4326,m:0,ro:.5,w:.2},12);k.ball(.006,{p:[0,0,-.087],...brass},6);k.box(.090,.032,.020,{p:[0,0,.058],c:0x6b4326,m:0,ro:.5,w:.2,b:.007});k.box(.080,.028,.005,{p:[0,0,.0705],...brass,b:.002});
  {const st={c:0xc4c1b8,m:.95,ro:.26,w:.17},sh=[[.072,.024],[.20,.0215],[.34,.0225],[.475,.0245],[.555,.016],[.605,.0008]],P=[];for(let i=0;i<sh.length-1;i++){const [a,w]=sh[i],[b,v]=sh[i+1];for(const t of[-1,1]){const q=t*.0042,r=i==4?0:q;for(const e of[-1,1]){const A=[0,q,a],B=[e*w,0,a],C=[0,r,b],D=[e*v,0,b];P.push(...(e*t>0?[A,C,B,B,C,D]:[A,B,C,B,D,C]).flat())}}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.computeVertexNormals();k.add(g,st)}o.sword=k.done();
  // Round shield: painted limewood dome, laurel wreath and thunderbolts, rawhide-and-bronze rim, bare boards behind.
  {const Z=(x: number,y: number)=>Math.sqrt(Math.max(0,.36-x*x-y*y))-.52,face=(d: number) =>(x: number,y: number)=>Z(x,y)+d,gold={c:0xc9a255,m:0,ro:.7,w:.2},pale={c:0xd9c79c,m:0,ro:.75,w:.2};k=new Kit();
   k.add(new T.SphereGeometry(.60,32,7,0,6.2832,0,.505).rotateX(1.5708),{p:[0,0,-.52],c:0x8c2a1e,m:0,ro:.62,w:.215});
   for(let i=0;i<7;i++){const x=-.207+i*.069,h=Math.sqrt(.286*.286-(Math.abs(x)+.034)**2);k.add(ribbon([-1,-.5,0,.5,1].map(t=>[x,t*h]),()=>.0675,face(-.012)),{c:[0x8a6440,0x9a7149,0x7d5838][i%3],m:0,ro:.85,w:.2})}
   k.box(.030,.34,.016,{p:[0,0,.026],c:0x6b4a2e,m:0,ro:.7,w:.2,b:.005});k.tube([[-.09,-.06,.050],[-.10,-.05,.005],[-.10,.05,.005],[-.09,.06,.050]],.010,{c:0x4a2f1e,m:0,ro:.6,w:.2},10);
   k.tor(.298,.0125,brass,44);
   const ring=(r: number,w: number,c: { c: number; m: number; ro: number; w: number; })=>k.add(ribbon(Array.from({length:41},(_,i)=>[Math.cos(i/40*6.2832)*r,Math.sin(i/40*6.2832)*r]),()=>w,face(.0022)),c);ring(.268,.009,gold);ring(.252,.004,gold);ring(.110,.006,gold);
   for(let i=0;i<40;i++){const a=i/40*6.2832,up=Math.cos(a)>0?1:-1,s=Math.sin(a)>=0?1:-1,q=a+s*.10,e=i%2?.026:-.026;if(Math.abs(Math.sin(a))<.05)continue;const c=Math.cos,n=Math.sin,A=[n(a)*.212,-c(a)*.212],B=[n(q)*(.212+e),-c(q)*(.212+e)];k.add(ribbon([0,.35,.7,1].map(t=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t]),(t: number)=>.0155*Math.sin(.25+t*2.75),face(.0024)),gold)}ring(.212,.003,gold);
   for(let i=0;i<4;i++){const c=Math.cos(i*1.5708+.785),n=Math.sin(i*1.5708+.785),at=(r: number,s: number)=>[c*r-n*s,n*r+c*s];k.add(ribbon([at(.094,0),at(.128,.011),at(.124,-.010),at(.158,.002)],t=>.013,face(.0028)),pale);k.add(ribbon([at(.150,.0),at(.184,.0)],(t: number)=>.030*(1-t)+.0006,face(.0028)),pale);for(const e of[-1,1])k.add(ribbon([at(.090,e*.020),at(.118,e*.036),at(.146,e*.044),at(.166,e*.041)],(t: number)=>.013*(1-t*t*.95),face(.0026)),pale)}
   k.tor(.080,.0065,{p:[0,0,.076],...brass},26);k.add(new T.SphereGeometry(.072,20,9,0,6.2832,0,1.5).rotateX(1.5708),{p:[0,0,.066],...brass});for(let i=0;i<12;i++){const a=i*.5236+.26;k.add(new T.SphereGeometry(.0085,7,4,0,6.2832,0,1.6).rotateX(1.5708),{p:[Math.cos(a)*.281,Math.sin(a)*.281,Z(.281,0)+.001],...brass})}o.buck=k.done()}
  // recurve bow (+Z is the shot direction), crossbow, nocked arrow, string strand
  o.gun=bowGeo();o.xb=xbowGeo();o.arr=arrowGeo();k=new Kit();k.bar([0,0,0],[0,-1,0],.0035,{c:0xd9cba8,m:0,w:0},5);o.str=k.done();k=new Kit();k.ball(.05,{p:[0,0,0],c:0x5a4632,m:0,ro:.9,w:.1},10);o.stone=k.done();
  // Tall shield knocked together from wagon planks: hide lashings, iron straps, nails, and what it has already stopped.
  k=new Kit();const bow=(i: number)=>-.035*((i-2)**2)*.35,yaw=(i: number)=>(i-2)*-.10;for(let i=0;i<5;i++){k.box(.183,1.28-.10*Math.abs(i-2)+[.02,-.03,0,.025,-.02][i],.035,{p:[-.37+i*.185,[.012,-.008,0,.010,-.012][i],bow(i)],r:[0,yaw(i),[.006,-.004,0,.005,-.007][i]],c:[0xa07a50,0x8a6542,0xab8558,0x80603f,0x977047][i],m:0,ro:.88,w:.21,b:.008});
    for(const y of[-.42,.42]){k.box(.188,.062,.010,{p:[-.37+i*.185,y,bow(i)+.022],r:[0,yaw(i),0],...iron,b:.003});for(const x of[-.05,.05])k.add(new T.SphereGeometry(.0115,7,4,0,6.2832,0,1.6).rotateX(1.5708),{p:[-.37+i*.185+x,y,bow(i)+.026+x*(i-2)*.10],c:0x8b857c,m:.8,ro:.4,w:.2})}}
  for(const a of[.78,2.36,3.93,5.5])k.box(.040,.33,.012,{p:[Math.sin(a)*.27,Math.cos(a)*.27,.018],r:[Math.cos(a)*-.02,Math.sin(a)*.09,-a],c:0x8f3a2a,m:0,ro:.8,w:.2,b:.004});
  k.tor(.128,.010,{p:[0,0,.022],...iron},26);k.add(new T.SphereGeometry(.125,20,9,0,6.2832,0,1.4).rotateX(1.5708),{p:[0,0,-.005],...iron,w:.5});for(let i=0;i<8;i++)k.ball(.010,{p:[Math.cos(i*.785)*.128,Math.sin(i*.785)*.128,.030],c:0x8b857c,m:.8,ro:.4,w:.2},7);
  for(const [x,y,b] of[[.24,.27,.10],[-.16,-.25,.17]]){k.bar([x,y,.0],[x+.02,y+.03,b],.0052,{c:0xb99a6a,m:0,ro:.8,w:.1},6);k.add(new T.SphereGeometry(.013,6,4),{p:[x,y,.018],c:0x4a3322,m:0,ro:.9,w:.1})}
  k.box(.60,.045,.03,{p:[0,.10,-.045],c:0x5f452e,m:0,ro:.8,w:.2,b:.008});o.shield=k.done();
  k=new Kit();k.lathe([[0,-.17],[.06,-.15],[.105,-.04],[.095,.07],[.04,.13],[.05,.17]],{c:0xffffff,e:1,w:0},16);o.cell=k.done();return o}
