import {indexed} from './weld.ts';
import * as T from 'three';
import {V,hullMat,rnd,hash,noise,sstep} from './core.ts';
import {LIGHT} from './light.ts';
import {height} from './world.ts';
import {ARCHER, REPAIRED} from './game/rules.ts';
import {path} from './bodies.ts';
import {GREEN,HOUSES,at,doorstep} from './place.ts';
import {Timber,sheet,coil,cord,nail,paint,mark,sway,hue} from './wagons.ts';
import type {Husks} from './actors.ts';
import type {Geometry,Husk,PartOptions,Vec,XZ} from './types.ts';
const W=0x6b482d,D=0x4a3222,L=0x86603d;export const DECK=5.6;
// The archer tower is low, broad and roofless: a deck the raiders cannot knock over so fast.
export const LOW=2.5;
// New crews come out of the hooded wagon: its bed, its open tail, then the clear way to the tower.
// At the Mountain Gates they live in one of the houses and come out of its door.
export const HOME=HOUSES.find(o=>o.kind==='crew')!;
// Out of the door, then around the corner of the house, for those who go to the road side of the village.
export const ROUND: XZ[]=[doorstep(HOME,1.1),at(HOME,HOME.w/2+1.2,HOME.d/2+1),at(HOME,HOME.w/2+1.2,-HOME.d/2-1.2)];
export const BED: XZ=GREEN?doorstep(HOME,-1):[-.6,-60.2];export const TAIL: XZ=GREEN?doorstep(HOME,1.1):[-2.9,-61.9];
// Every piece has the share of tower life at which it breaks off. The legs, deck and
// ladder poles have none, so the frame stands until the tower falls.
const tag=(k: Frame,lo=0,hi=lo)=>{k.at??=[];for(let i=k.at.length;i<k.g.length;i++)k.at.push(lo+(hi-lo)*hash(i,7))};
// Lashings, nails and straw ride on the piece they hold and fall with it. They are not
// pieces themselves: the game drops one plank per piece, and that count must not change.
class Frame extends Timber{
  declare at?: number[];
  trim: [Geometry,Geometry][]=[];
  on(host: number,f: (k: Frame) => void){if(LIGHT)return;const n=this.g.length;f(this);for(const g of this.g.splice(n))this.trim.push([this.g[host],g])}
}
// A piece of the tower: the share of life at which it breaks off, its middle, its colour and where
// it ends in the shared mesh.
export interface Piece{at:number;p:Vec;c:T.Color;end:number}
// Merge the pieces with the longest lasting first. A tower then shows its damage by drawing
// only the start of the shared mesh, in the shadow pass too.
function assemble(k: Frame): {mesh: Geometry; parts: Piece[]}{
  const rides=new Map<Geometry,Geometry[]>();for(const[h,g]of k.trim)rides.has(h)?rides.get(h)!.push(g):rides.set(h,[g]);
  const parts=k.g.map((g,i)=>{
    g.computeBoundingBox();const c=g.attributes.color;
    return {g:[g,...rides.get(g)??[]],at:k.at![i],p:g.boundingBox!.getCenter(V()),c:new T.Color(c.getX(0),c.getY(0),c.getZ(0))} as Piece&{g:Geometry[]}
  }).sort((a,b)=>a.at-b.at);
  let end=0;for(const q of parts)q.end=end+=q.g.reduce((n,g)=>n+g.attributes.position.count,0);
  k.g=parts.flatMap(q=>q.g);const mesh=LIGHT?k.done():indexed(k.done());
  return {mesh,parts:parts.map(({at,p,c,end})=>({at,p,c,end}))}
}
// A tied sheaf of reeds, hanging from its thin top at z=-l/2 to a ragged foot.
function sheaf(w: number,l: number,s: number){
  const P=[],I=[],n=LIGHT?2:6,t=.030,R=(i: number,j: number)=>hash(i*7+s*31,j+s*5);
  for(let j=0;j<4;j++)for(let i=0;i<=n;i++){const x=(i/n-.5)*w*(j?1.06:.72),b=1-(2*i/n-1)**2;P.push(x,t*(.25+b*.9)*(j==0?.8:1)+(R(i,j)-.5)*.020,-l/2+l*j/3.3+(j==3?(R(i,9)-.5)*.10:0))}
  for(let j=0;j<3;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;I.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)}
  // Loose stems along the foot
  if(!LIGHT)for(let i=0;i<17;i++){const x=(R(i,1)-.5)*w,z=l*.34,e=l*(.48+.24*R(i,2)**2),d=(R(i,3)-.5)*.13,q=P.length/3,y=t*(.4+.6*R(i,4));P.push(x-.008,y,z,x+.008,y,z,x+d,y-.075*R(i,5)**2,e);I.push(q,q+2,q+1)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g
}
// What the crew hangs over the rail. It goes down with the top plank. Leather is w .14.
const leather={c:0x5c3b28,m:0,ro:.55,w:.14};
function skin(k: Timber,x: number,y: number,z: number,s=1){k.lathe([[0,-.36],[.055,-.35],[.105,-.27],[.112,-.17],[.075,-.07],[.028,-.03],[.024,.02],[.036,.03],[0,.03]].map(([r,h])=>[r*s,h*s]),{...leather,p:[x,y-.16,z],s:[1,1,.72],r:[0,0,x*.06]},12);cord(k,[[x-.05,y-.36*s,z+.05],[x-.09,y-.1,z+.02],[x,y+.03,z-.04],[x+.07,y-.1,z+.02],[x+.02,y-.16,z+.03]],.008,{},10,4)}
function kit(k: Timber,H: number,xb: number){const y=H+.82;
  // A striped blanket airs beside the ladder
  k.add(sheet((u: number,v: number)=>{const l=v*.92-.26,w=.66+(u-.5)*.62,n=.012*Math.sin(u*19+v*3)*sstep(.0,.3,Math.abs(l));return l<0?[w,y+l+.006,1.375-n-.012]:l<.10?[w+.004*Math.sin(u*9),y+.012+.018*Math.sin(l*31.4),1.375+l*1.15]:[w+.02*(l-.1)*Math.sin(u*7),y-(l-.1)+.012-.03*Math.sin(u*3.14)*(l-.1),1.515+n+.02*noise(u*5,v*3)]},20,22,true),{c:xb?0xa8793c:0x7d3226,m:0,ro:1,w:.12});
  paint(k,(c,x: number,Y: number,z: number)=>{const a=Math.sin((x-.35)*31);c.multiplyScalar(.75+.45*noise(x*7,Y*7));if(a>.55)c.lerp(hue(0xd2bd92),.8);if(Y<y-.50||z<1.38&&Y<y-.22)c.lerp(hue(0xcab58c),.7)});
  skin(k,-.86,y,1.50);skin(k,-1.13,y+.01,1.49,.8);
  // Spears stand in the corner
  for(const[a,b]of[[-1.27,-1.37],[-1.18,-1.22]]){k.bar([a,H+.05,1.06],[b,H+2.02,1.36],.014,{c:0x86603d,m:0,w:.16},6);k.add(new T.ConeGeometry(.026,.24,4),{p:[b-.004,H+2.13,1.376],r:[.15,0,.03],s:[1,1,.5],c:0x8a857d,m:.8,ro:.4,w:.6})}}
function quiver(k: Timber,H: number){const x=-1.52,y=H+.80;for(const z of[-.25,-.05]){k.cyl(.070,.055,.44,{...leather,p:[x,y-.26,z],r:[z*.3,0,0],open:true},11);k.tor(.071,.010,{...leather,c:0x3c261a,p:[x,y-.05,z],r:[1.5708,0,0]},12);cord(k,[[x+.03,y-.08,z-.06],[x+.08,y+.03,z],[x+.03,y-.08,z+.06]],.008,{},8,4);
    for(let i=0;i<7;i++){const a=i*2.4,q=.045*Math.sqrt(i/7),u=[x+Math.cos(a)*q,y-.2,z+Math.sin(a)*q],h=y+.06+.03*(i%3);k.bar(u,[u[0],h,u[2]],.006,{c:0xa8865c,m:0,w:0},4);for(const r of[0,1.57])k.add(new T.PlaneGeometry(.034,.085),{p:[u[0],h-.045,u[2]],r:[0,r+i,0],c:i%3?0xc9b89a:0x8e2f26,m:0,ro:1,w:0})}}}
// xb: 0 an old watchtower, 1 an arbalest tower, 2 an archer tower.
const geo=(xb: number)=>{const k=new Frame(),low=xb===2,H=low?LOW:DECK,post=low?1:2.5,iron={c:0x4b4744,m:.65,ro:.55,w:.6};
  // Leg centre line at height y, as a multiple of the corner sign
  const S=(y: number)=>1.55-.43*(y+.8)/(H+post+.8),hold=(host: number,a: number[],b: number[],R: number,r: number,n: number,seg=7)=>k.on(host,()=>coil(k,a,b,R,r,n,{},seg,3));
  for(const a of[-1,1])for(const b of[-1,1]){k.bar([a*1.55,-.8,b*1.55],[a*1.12,H+post,b*1.12],low?.16:.115,{c:W,m:0,w:.16,r2:low?.13:.085},11);const leg=k.g.length-1;k.box(.55,.4,.55,{p:[a*1.5,.05,b*1.5],c:0xb08a63,m:0,w:.16,b:.08});
    for(const y of low?[2.05]:[2.05,3.75,5.45]){const f=(q: number)=>[a*S(q),q,b*S(q)];hold(leg,f(y-.10),f(y+.10),low?.17:.122,.017,5,9)}
    k.on(leg,()=>{const f=(q: number)=>[a*S(q),q,b*S(q)];k.bar(f(.24),f(.36),low?.17:.124,iron,11)})}
  tag(k);
  for(let l=0;l<(low?1:3);l++){const y0=.5+l*1.7,y1=y0+1.55,s=(y: number)=>1.55-.43*y/H,mid=(y0+y1)/2,m=s(mid);for(const e of[-1,1]){k.bar([-s(y0),y0,e*s(y0)],[s(y1),y1,e*s(y1)],.05,{c:D,m:0,w:.15},8);k.bar([s(y0),y0,e*s(y0)],[-s(y1),y1,e*s(y1)],.05,{c:D,m:0,w:.15},8);k.bar([e*s(y0),y0,-s(y0)],[e*s(y1),y1,s(y1)],.05,{c:D,m:0,w:.15},8);
      const n=k.g.length;hold(n-1,[0,mid-.05,e*m],[0,mid+.05,e*m],.082,.013,3.4);hold(n-2,[-.05,mid,e*m],[.05,mid,e*m],.080,.013,3.4);
      for(const x of[-1,1])hold(n-(x<0?3:2),[x*S(y0),y0-.05,e*S(y0)],[x*S(y0),y0+.05,e*S(y0)],.126,.014,2.6,8);
      for(const q of[0,1]){k.bar(q?[-s(y1),y1,e*s(y1)]:[e*s(y1),y1,-s(y1)],q?[s(y1),y1,e*s(y1)]:[e*s(y1),y1,s(y1)],.06,{c:W,m:0,w:.15},8);const h=k.g.length-1;for(const x of[-1,1]){const p=x*(s(y1)-.17);q?hold(h,[p-.05,y1,e*s(y1)],[p+.05,y1,e*s(y1)],.070,.013,3.5):hold(h,[e*s(y1),y1,p-.05],[e*s(y1),y1,p+.05],.070,.013,3.5)}}}}tag(k,.15,.97);
  // Split logs wall the low frame in on the three sides the raiders come from.
  if(low){for(let i=0;i<6;i++){const y=.28+i*.36,q=1.62-.40*y/H;k.bar([-q-.12,y,-q],[q+.12,y,-q],.165,{c:[W,L,0x73512f][i%3],m:0,w:.16},9);for(const e of[-1,1])k.bar([e*q,y+.04,-q-.10],[e*q,y+.04,q+.10],.155,{c:[L,0x73512f,W][i%3],m:0,w:.16},9)}tag(k,.10,.90)}
  for(let i=0;i<11;i++){k.box(.250,.09,3.02+.20*(hash(i,3)-.5),{p:[-1.35+i*.27,H+.016*(hash(i,5)-.5),.06*(hash(i,8)-.5)],r:[.010*(hash(i,6)-.5),.012*(hash(i,4)-.5),.05*(hash(i,9)-.5)],c:[W,L,0x73512f][i%3],m:0,ro:.9,w:.16,b:.012});const x=-1.35+i*.27;k.on(k.g.length-1,()=>{for(const z of[-1.2,1.2])for(const e of[-.07,.07])nail(k,[x+e,H+.045,z],[0,1,0],.014);if(!i)for(const z of[-1.18,0,1.18])k.box(3.06,.13,.12,{p:[0,H-.11,z],c:D,m:0,w:.16,b:.012})})}tag(k);
  for(const e of[-1,1]){for(let j=0;j<3;j++){const y=H+.25+j*.23;k.box(2.95,.2,.05,{p:[0,y,e*1.42],r:[rnd(-.03,.03),0,rnd(-.012,.012)],c:[L,W,0x7d5a38][j],m:0,ro:.9,w:.16,b:.009});k.on(k.g.length-1,()=>{for(const x of[-.7,.7])for(const q of[-.05,.05])nail(k,[x+.07,y+q,e*1.448],[0,0,e],.013)});if(j==2&&e>0)k.on(k.g.length-1,()=>kit(k,H,xb));k.box(.05,.2,2.95,{p:[e*1.42,y,0],c:[W,L,0x7d5a38][j],m:0,ro:.9,w:.16,b:.009});k.on(k.g.length-1,()=>{for(const x of[-.7,.7])for(const q of[-.05,.05])nail(k,[e*1.448,y+q,x+.07],[e,0,0],.013);for(const z of[-1.36,1.36])if(j==1)coil(k,[e*1.40,y-.12,z],[e*1.40,y+.14,z],.082,.013,6,{},7,3);if(j==2&&e<0)quiver(k,H);if(j==2&&e>0)for(let i=0;i<3;i++)k.add(new T.TorusGeometry(.13+.012*i,.013,4,18),{p:[1.50+.018*i,H+.62-.01*i,.10],r:[0,1.5708,i],s:[1,1.3,1],c:0xa58d68,m:0,ro:1,w:.11,axis:[1,0,0]})})}for(const x of[-.7,.7]){k.box(.07,.85,.09,{p:[x,H+.45,e*1.46],c:D,m:0,w:.15});k.box(.09,.85,.07,{p:[e*1.46,H+.45,x],c:D,m:0,w:.15})}}tag(k,.12,.95);
  for(let i=0;i<(low?5:13);i++){const y=.35+i*.43,z=1.66-i*(low?.045:.022);k.bar([-.28,y,z],[.28,y,z],.024,{c:L,m:0,w:.15},7);for(const s of[-1,1])hold(k.g.length-1,[s*.30,y-.028,z+.03],[s*.30,y+.028,z+.03],.044,.010,2.5,6)}tag(k,.1,.9);for(const s of[-.3,.3])k.bar([s,0,1.72],[s,H+.7,1.38],.035,{c:D,m:0,w:.15},8);tag(k);
  // linen awning for a new arbalest tower, or the reed roof of an old watchtower
  if(xb===1){const f=(x: number,y: number)=>{const a=(x/1.75)**2,b=(y/1.75)**2,r=Math.max(a,b);return H+2.5-.28*(1-a)*(1-b)-.1*Math.abs(y)-.05*sstep(.55,1,r)*Math.sin(x*6.3+y*6.3)**2+.018*(noise(x*3+5,y*3)-.5)},at=(u: number,v: number)=>{const x=(u-.5)*3.5,y=(v-.5)*3.5;return[x,f(x,y),y]};
    const wear=(c: T.Color,x: number,y: number,z: number)=>{const e=Math.max(Math.abs(x),Math.abs(z)),h=noise(x*2.3+4,z*2.3);c.multiplyScalar(.74+.5*noise(x*4,z*4+9));c.lerp(hue(0x9db3a0),.30*sstep(.35,.8,h));c.lerp(hue(0x7d6a48),.55*sstep(1.45,1.78,e)*h+.3*sstep(.62,.85,noise(x*3.1,z*3.1+3)));if(Math.abs(e-1.62)<.045)c.lerp(hue(0xc8a257),.85)};
    k.add(sheet(at,32,32,true),{c:0x2b8a86,m:0,ro:1,w:.12});paint(k,wear);const cloth=k.g.length-1;k.add(sheet((u: number,v: number)=>{const p=at(u,v);p[1]-=.02;return p},16,16),{c:0x246f6c,m:0,ro:1,w:.121});tag(k,.3);
    k.on(cloth,()=>{const q=[[-1,-1],[1,-1],[1,1],[-1,1]];
      q.forEach(([x,z],i)=>{const[x1,z1]=q[(i+1)%4],e=(u: number)=>{const X=(x+(x1-x)*u)*1.75,Z=(z+(z1-z)*u)*1.75;return[X,f(X,Z),Z]};
        // Scalloped valance on a bolt rope
        k.add(sheet((u: number,v: number)=>{const p=e(u),n=Math.sin(u*21)*.035*v;return[p[0]*(1+n*.6),p[1]-v*(.13+.07*Math.abs(Math.sin(u*Math.PI*7))),p[2]*(1+n*.6)]},42,3),{c:0x2b8a86,m:0,ro:1,w:.12});paint(k,(c,a: number,y: number,b: number)=>{const u=x==x1?(b/3.5+.5):(a/3.5+.5),w=.13+.07*Math.abs(Math.sin(u*Math.PI*7)),d=f(Math.max(-1.75,Math.min(1.75,a)),Math.max(-1.75,Math.min(1.75,b)))-y;c.multiplyScalar(.8+.3*noise(a*5,b*5));if(d>w-.05)c.set(0xb8924c).multiplyScalar(.9)});
        cord(k,[0,.2,.4,.6,.8,1].map(e),.013,{},24,4);
        const c=e(0);cord(k,[c,[x*1.62,H+1.75,z*1.62],[x*1.47,H+.80,z*1.47]],.011,{},8,4);
        coil(k,[x*1.155,H+2.2,z*1.155],[x*1.15,H+2.36,z*1.15],.098,.014,4.5,{},7,3);cord(k,[[x*1.16,H+2.33,z*1.16],[x*1.4,H+2.36,z*1.4],c],.011,{},5,4)});
      for(const e of[-1,1]){k.bar([-1.72,H+2.27,e*1.12],[1.72,H+2.27,e*1.12],.036,{c:W,m:0,w:.16},7);k.bar([e*1.12,H+2.19,-1.72],[e*1.12,H+2.19,1.72],.036,{c:W,m:0,w:.16},7)}})}
  else if(!xb){const slope=(r: number,a: number)=>[Math.sin(a)*r,H+3.67-r*.72,Math.cos(a)*r];
    for(let r=0;r<4;r++){const R=2.15-r*.5,y=H+2.35+r*.36;for(let i=0;i<34-r*6;i++){const a=i/(34-r*6)*6.283+r*.1,q=new T.Quaternion().setFromEuler(new T.Euler(.62+rnd(-.05,.05),a,rnd(-.07,.07),'YXZ')),h=r*40+i;k.add(sheaf(.40-r*.035,.94,h),{p:[Math.sin(a)*(R-.36),y+.13,Math.cos(a)*(R-.36)],q,c:[0xb59a5e,0xa3874c,0xc4aa6e][i%3],m:0,ro:1,w:.09,axis:V(0,0,1).applyQuaternion(q).toArray()});
        paint(k,(c,x: number,Y,z: number)=>{const d=Math.hypot(x-Math.sin(a)*(R-.36),z-Math.cos(a)*(R-.36))*Math.sign(Math.hypot(x,z)-(R-.36));c.multiplyScalar((.50+.56*sstep(-.40,.15,d))*(.64+.62*hash(h,3)));c.lerp(hue(0x8b8672),.42*hash(h,5)*sstep(-.1,.4,d))})}}tag(k,.12,.97);
    // Rafters and battens stay up while the reeds thin out
    k.on(0,()=>{for(let i=0;i<10;i++){const a=i*.6283;k.bar(slope(1.98,a),slope(.05,a),.032,{c:D,m:0,w:.16,r2:.024},6)}for(const r of[1.88,1.35,.8]){const pts=[];for(let i=0;i<=20;i++)pts.push(slope(r,i*.31416));k.tube(pts,.020,{c:W,m:0,w:.16},30);mark(k,V(1,0,0),V())}
      for(const e of[-1,1]){k.bar([-1.45,H+2.36,e*1.12],[1.45,H+2.36,e*1.12],.045,{c:D,m:0,w:.16},7);k.bar([e*1.12,H+2.30,-1.45],[e*1.12,H+2.30,1.45],.045,{c:D,m:0,w:.16},7)}
      for(const a of[-1,1])for(const b of[-1,1])coil(k,[a*1.15,H+2.24,b*1.15],[a*1.14,H+2.46,b*1.14],.098,.015,6,{},8,3)});
    k.add(new T.LatheGeometry([[0,-.24],[.20,-.24],[.115,-.10],[.075,0],[.10,.10],[.15,.22],[.06,.18],[0,.16]].map(a=>new T.Vector2(...a)),12),{p:[0,H+3.95,0],c:0x8f7844,m:0,ro:1,w:.09,axis:[0,1,0]});k.on(k.g.length-1,()=>coil(k,[0,H+3.89,0],[0,H+3.99,0],.082,.014,4))}
  const F=low?H-1.2:H; // the foot of the flag
  k.bar([1.3,H+(low?.3:.8),-1.3],[1.3,F+3.6,-1.3],.03,{c:D,m:0,w:.16},8);k.add(sheet((u: number,v: number)=>[1.3+.07*u*Math.sin(u*7+v*1.5)+.004,F+3.5-v*(.5-.10*u)-.05*u*u,-1.27+u*.75],14,8),{c:low?0x9c2f26:xb?0xc8963c:0x2b8a86,m:0,ro:1,w:.121});sway(k,(x,y,z: number)=>.13*sstep(-1.25,-.5,z));tag(k);k.on(k.g.length-1,()=>{for(const y of[3.02,3.48])coil(k,[1.3,F+y-.03,-1.3],[1.3,F+y+.03,-1.3],.036,.009,3,{},7,3);k.add(new T.ConeGeometry(.045,.18,6),{p:[1.3,F+3.68,-1.3],c:0xb08a42,m:.85,ro:.4,w:.3})});return assemble(k)};
const G: {mesh: Geometry; parts: Piece[]}[]=[];const SLOTS=[[-.72,-.72],[.72,-.72]];
// A tower is built with a crew of two: arbalesters on a tall one, archers on a low one. An old watchtower has less health.
export class Tower{
  declare scene: T.Scene;
  declare husks: Husks;
  declare xb: number;
  declare old: boolean;
  declare low: boolean;
  declare deck: number;
  declare x: number;
  declare z: number;
  declare y: number;
  declare max: number;
  declare hp: number;
  declare mat: T.Material;
  declare char: { value: number; };
  declare parts: Piece[];
  declare n: number;
  declare shown: number;
  declare jolt: number;
  declare t: number;
  declare down: number;
  declare way: number;
  declare m: T.Mesh;
  declare grow: number;
  declare men: Husk[];
  declare range: number;
  declare focus: Husk | null;
  declare pt: Vec | null;
  declare burn?: number;
  constructor(scene: T.Scene,husks: Husks,x: number,z: number,old=false,low=false){const xb=low?2:old?0:1;this.scene=scene;this.husks=husks;this.xb=1;this.old=old;this.low=low;this.deck=low?LOW:DECK;this.x=x;this.z=z;this.y=height(x,z);this.max=this.hp=low?ARCHER.life:old?60:REPAIRED;this.mat=hullMat({side:T.DoubleSide});this.mat.userData.soil=1;this.char=this.mat.userData.burn={value:0};const {mesh,parts}=G[xb]??=geo(xb);this.parts=parts;this.n=parts.length;this.shown=1;this.jolt=this.t=this.down=0;this.way=rnd(6.283);this.m=new T.Mesh(mesh,this.mat);this.m.onBeforeRender=this.m.onBeforeShadow=()=>mesh.setDrawRange(0,this.n?parts[this.n-1].end:0);this.m.castShadow=this.m.receiveShadow=true;this.m.position.set(x,this.y,z);this.m.scale.y=.02;scene.add(this.m);this.grow=0;this.men=[];this.range=low?ARCHER.range:60;this.focus=null;this.pt=null}
  add(){const i=SLOTS.findIndex((_,j)=>!this.men.some((h: Husk) =>h.slot===j));if(i<0)return;const h=this.husks.guard(V(this.x+SLOTS[i][0],this.y+this.deck+.05,this.z+SLOTS[i][1]));h.tower=this;h.type=this.low?'husk':'glint';h.fire=.4+i*.35;h.yaw=Math.PI;h.slot=i;this.men.push(h);
    if(!this.old){h.p.set(BED[0]-.33+i*.66,height(...BED)+(GREEN?0:1.06),BED[1]-.23+i*.46);h.f=null;h.yaw=Math.atan2(TAIL[0]-BED[0],TAIL[1]-BED[1]);h.wait=i*1.1;
      const foot: XZ=[this.x,this.z+2.05];
      h.way=[TAIL,...path(...TAIL,...foot,{r:.6,far:1e3,skip:o=>!GREEN&&o.hood||o.pad&&o.x===this.x&&o.z===this.z})];if(h.way!.at(-1)!==foot)h.way!.push(foot)}
    return h}
  // A crewman runs to the ladder, climbs it and steps to his place. True once he stands there.
  climb(h: Husk,dt: number){
    if((h.wait-=dt)>0)return false;
    const p=h.p,deck=this.y+this.deck+.05,go=(x: number,z: number,v: number)=>{const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),k=Math.min(d,v*dt);
      if(d>.01){const t=Math.atan2(dx,dz)-h.yaw;h.yaw+=Math.atan2(Math.sin(t),Math.cos(t))*(1-Math.exp(-dt*9));p.x+=dx/d*k;p.z+=dz/d*k}h.v=d>k?v:0;return d-k<.05};
    if(h.way!.length){
      const near=go(...h.way![0],5.4);if(near||h.way!.length>1&&Math.hypot(h.way![0][0]-p.x,h.way![0][1]-p.z)<.45)h.way!.shift();
      p.y+=(height(p.x,p.z)-p.y)*(1-Math.exp(-dt*9));return false
    }
    if(this.grow<1){h.v=0;return false}
    if(p.y<deck-.02){h.v=.9;h.yaw=Math.PI;p.x=this.x;p.y=Math.min(deck,p.y+dt*3.2);p.z=this.z+2.05-.75*(p.y-this.y)/this.deck;h.f=null;return false}
    const [x,z]=SLOTS[h.slot!];
    if(!go(this.x+x,this.z+z,1.8))return false;
    h.v=0;h.way=null;return true
  }
  step(dt: number){if(this.grow<1){this.grow=Math.min(1,this.grow+dt/1.3);this.m.scale.y=Math.max(.02,1-(1-this.grow)**3)}
    // Repairs put the pieces back one after another.
    if(this.shown<this.life){this.shown=Math.min(this.life,this.shown+dt*.12);this.fit()}
    this.t+=dt;this.jolt*=Math.exp(-dt*3.2);
    this.tilt(.03*(1-this.shown)**1.5+this.jolt*Math.sin(this.t*17));
    this.char.value=.38*(1-this.shown)}
  tilt(a: number){this.m.rotation.set(Math.cos(this.way)*a,0,Math.sin(this.way)*a)}
  // Match the drawn pieces to the life shown. Returns the ones that just broke off.
  fit(){const i=this.parts.findIndex(q=>q.at>=this.shown),n=i<0?this.parts.length:i,lost=this.parts.slice(n,this.n);this.n=n;return lost}
  hurt(n: number){this.hp-=n;if(this.hp<=0)return [];
    this.shown=Math.min(this.shown,this.life);if(n>=1){this.jolt=Math.min(.035,this.jolt+.006+n*.0008);this.t=0}
    return this.fit()}
  // The frame lists, buckles and sheds what is left. True once it is flat.
  collapse(dt: number){this.down=Math.min(1,this.down+dt/1.5);const f=this.down**2;
    this.tilt(.03+.6*f);this.m.scale.y=this.grow*(1-.93*f);
    this.shown=Math.min(this.shown,Math.max(.01,.6*(1-this.down)));return this.fit()}
  // Whether a thrown stone at p touches the frame, the parapet or the roof.
  meets(p: Vec){const y=p.y-this.y;return Math.abs(p.x-this.x)<1.7&&Math.abs(p.z-this.z)<1.7&&(y<this.deck+.95||!this.low&&y>DECK+2.05&&y<DECK+2.65)}
  // Share of its life left. Repairs can raise an old watchtower above its first 60.
  get life(){return Math.max(0,Math.min(1,this.hp/this.max))}
  repair(n: number){this.hp=Math.min(this.low?ARCHER.life:REPAIRED,this.hp+n);this.max=Math.max(this.max,this.hp)}
  retire(){this.husks.G=this.husks.G.filter((h: Husk) =>{if(!this.men.includes(h))return true;h.gone=1;return false})}
  dispose(){this.scene.remove(this.m);this.mat.dispose();this.retire()}}
