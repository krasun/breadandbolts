import {indexed} from './weld.ts';
import * as T from 'three';
import {V,Kit,hullMat,rnd,hash,noise,sstep} from './core.ts';
import {LIGHT} from './light.ts';
import {height} from './world.ts';
import {ARCHER, CREW, REPAIRED} from './game/rules.ts';
import {path} from './bodies.ts';
import {GATES,GREEN,HOUSES,ISLANDS,SHIP,at,doorstep} from './place.ts';
import {Timber,sheet,coil,cord,nail,paint,mark,hue} from './wagons.ts';
import {CREAM,OCHRE,RED,brush,finial,hide,pennant,vexillum} from './banners.ts';
import type {Husks} from './actors.ts';
import type {Geometry,Husk,PartOptions,Vec,XZ} from './types.ts';
export const DECK=5.6;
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
  // Everything drawn in f is one piece: it breaks off as a whole.
  one(f: () => void){const n=this.g.length;f();const [h,...r]=this.g.splice(n);this.g.push(h);for(const g of r)this.trim.push([h,g]);for(const q of this.trim)if(r.includes(q[0]))q[0]=h}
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
  const P=[],I=[],n=LIGHT?2:5,t=.055,R=(i: number,j: number)=>hash(i*7+s*31,j+s*5);
  for(let j=0;j<4;j++)for(let i=0;i<=n;i++){const x=(i/n-.5)*w*(j?1.10:.72),b=1-(2*i/n-1)**2;P.push(x,t*(.20+b*.9)*(j==0?.8:1)+(R(i,j)-.5)*.024,-l/2+l*j/3.3+(j==3?(R(i,9)-.5)*.12:0))}
  for(let j=0;j<3;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;I.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)}
  // The cut ends, and loose stems along the foot
  if(!LIGHT){for(let i=0;i<n;i++){const a=3*(n+1)+i,q=P.length/3;P.push(P[a*3],P[a*3+1]-.085,P[a*3+2]-.05,P[a*3+3],P[a*3+4]-.085,P[a*3+5]-.05);I.push(a,q,a+1,a+1,q,q+1)}
    for(let i=0;i<11;i++){const x=(R(i,1)-.5)*w,z=l*.34,e=l*(.46+.18*R(i,2)**2),d=(R(i,3)-.5)*.13,q=P.length/3,y=t*(.4+.6*R(i,4));P.push(x-.010,y,z,x+.010,y,z,x+d,y-.06*R(i,5)**2,e);I.push(q,q+2,q+1)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g
}
// Each place weathers its timber: old gold in the desert, dark and wet at the Gates, silver at the sea.
const [W,D,L,M]=GATES?[0x5c412c,0x3f2d20,0x74573b,0x664a33]:SHIP?[0x846a50,0x654e3a,0x9a8263,0x8c7357]:[0x6b482d,0x4a3222,0x86603d,0x73512f];
const STONES=GATES?[0x8a867c,0x77736a,0x9a958a]:SHIP?[0xb9ad95,0xa3967e,0xc9bda3]:[0xb08a63,0x9c7752,0xc49f76],SNOW=0xe4e9f0;
const iron={c:0x3f3b38,m:.65,ro:.55,w:.6},peg={c:0xb08c62,m:0,ro:.8,w:.16},tan={c:0x5c3b28,m:0,ro:.55,w:.14};
const SHADE=[RED,0x7d2418,0x8d3a1e];
const wood=(c: number,o: PartOptions={}): PartOptions=>({c,m:0,ro:.9,w:.16,...o});
const mid=(a: number[],b: number[],t=.5)=>a.map((v,i)=>v+(b[i]-v)*t);
// A squared timber from a to b, w across `side` and d the other way.
function beam(k: Kit,a: number[],b: number[],w: number,d: number,o: PartOptions,side=[1,0,0]){
  const A=V(...a),y=V(...b).sub(A),l=y.length();y.divideScalar(l);const x=V(...side);x.addScaledVector(y,-x.dot(y)).normalize();
  k.box(w,l,d,{b:.018,...o,p:mid(a,b),q:new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,V().crossVectors(x,y)))})
}
// An iron band round a timber that stands nearly upright
const strap=(k: Kit,p: number[],w: number,h=.07)=>{k.add(new T.BoxGeometry(w+.022,h,w+.022),{p,...iron});for(const [x,z] of [[0,1],[0,-1],[1,0],[-1,0]])for(const e of[-.3,.3])nail(k,[p[0]+x*(w/2+.012)+z*e*w,p[1],p[2]+z*(w/2+.012)+x*e*w],[x,0,z],.017)};
// A legion's shield hung on a wall: x,y,z its middle, ry the way it faces. Wings and bolts in gold on red.
function scutum(k: Timber,x: number,y: number,z: number,ry: number,c=RED,s=1){
  const C=Math.cos(ry),S=Math.sin(ry),f=(u: number,v: number)=>{const a=(u*2-1)*.72,X=Math.sin(a)*.46*s,Z=(Math.cos(a)-.74)*.46*s,Y=(.5-v)*1.02*s;return[x+X*C+Z*S,y+Y,z+Z*C-X*S]};
  k.add(sheet(f,8,6,true),{c,m:0,ro:.62,w:.05});paint(k,(o,a,b,d)=>{const n=noise(a*9+d*7,b*9);o.multiplyScalar(.62+.45*n);if(noise(a*17+d*13+x,b*6+y)>.76)o.lerp(hue(0xa58a66),.5)});
  const edge=[...[0,.25,.5,.75,1].map(u=>f(u,0)),...[.5,1].map(v=>f(1,v)),...[.75,.5,.25,0].map(u=>f(u,1)),f(0,.5),f(0,0)];
  for(let i=1;i<edge.length&&!LIGHT;i++)k.bar(edge[i-1],edge[i],.013*s,{c:0xa07a3c,m:.75,ro:.4,w:.17},5);
  const g=0xb58a3a,line=(p: number[][],w: (t: number)=>number)=>brush(k,f,p,w,g,undefined,.006,false);
  if(LIGHT)line([[.5,.06],[.5,.94]],()=>.12);
  else{for(const e of[-1,1])for(const h of[-1,1]){const at=(u: number,v: number)=>[.5+e*u,.5+h*v];for(let i=0;i<5;i++)line([at(.13+i*.045,.13),at(.17+i*.055,.21+i*.014),at(.21+i*.050,.33-i*.008)],t=>.066*(1-t*t)+.006);line([at(.08,.16),at(.20,.115),at(.40,.12)],t=>.075*(1-.6*t));line([at(.028,.16),at(.070,.27),at(.020,.28),at(.028,.43)],t=>.036*(1-.6*t))}}
  const q=f(.5,.5);k.add(new T.BoxGeometry(.24*s,.28*s,.02),{p:[q[0]+S*.01,q[1],q[2]+C*.01],r:[0,ry,0],c:0x8b857c,m:.8,ro:.4,w:.2});k.ball(.092*s,{p:q,s:[1,1,.9],c:0x9a948a,m:.85,ro:.35,w:.2},10)
}
// Snow lying on a flat top, thin and broken at its edges
function snow(k: Timber,x: number,y: number,z: number,w: number,d: number,t=.07,s=1){if(!GATES)return;
  k.add(sheet((u,v)=>{const e=Math.max(Math.abs(u*2-1),Math.abs(v*2-1)),n=noise(u*w*4+s*7+x*3,v*d*4+z*3);return[x+(u-.5)*w*(1+.06*(n-.5)),y+t*(1-e**4)*(.55+.9*n)-.012-(e>.99?.03*n:0),z+(v-.5)*d*(1+.06*(n-.5))]},Math.max(3,Math.min(18,w*8|0)),Math.max(3,Math.min(18,d*8|0)),true),{c:SNOW,m:0,ro:.85,w:.02})}
// What the crew hangs over the rail. It goes down with the top plank. Leather is w .14.
function skin(k: Timber,x: number,y: number,z: number,s=1){k.lathe([[0,-.36],[.055,-.35],[.105,-.27],[.112,-.17],[.075,-.07],[.028,-.03],[.024,.02],[.036,.03],[0,.03]].map(([r,h])=>[r*s,h*s]),{...tan,p:[x,y-.16,z],s:[1,1,.72],r:[0,0,x*.06]},12);cord(k,[[x-.05,y-.36*s,z+.05],[x-.09,y-.1,z+.02],[x,y+.03,z-.04],[x+.07,y-.1,z+.02],[x+.02,y-.16,z+.03]],.008,{},10,4)}
function kit(k: Timber,H: number,xb: number){const y=H+.84,o=.12;
  // A striped blanket airs beside the ladder
  k.add(sheet((u: number,v: number)=>{const l=v*.92-.26,w=.86+(u-.5)*.62,n=.012*Math.sin(u*19+v*3)*sstep(.0,.3,Math.abs(l));return l<0?[w,y+l+.006,1.375-n-.012]:l<.10?[w+.004*Math.sin(u*9),y+.012+.018*Math.sin(l*31.4),1.375+l*2.3]:[w+.02*(l-.1)*Math.sin(u*7),y-(l-.1)+.012-.03*Math.sin(u*3.14)*(l-.1),1.515+o+n+.02*noise(u*5,v*3)]},16,18,true),{c:xb?0xa8793c:0x7d3226,m:0,ro:1,w:.12});
  paint(k,(c,x: number,Y: number,z: number)=>{const a=Math.sin((x-.35)*31);c.multiplyScalar(.75+.45*noise(x*7,Y*7));if(a>.55)c.lerp(hue(0xd2bd92),.8);if(Y<y-.50||z<1.38&&Y<y-.22)c.lerp(hue(0xcab58c),.7)});
  skin(k,-1.16,y,1.60);skin(k,-1.36,y+.01,1.59,.8);
  // Spears stand in the corner
  for(const[a,b]of[[-1.27,-1.33],[-1.18,-1.24],[-1.09,-1.16]]){k.bar([a,H+.05,1.02],[b,H+1.95,1.28],.014,{c:0x86603d,m:0,w:.16},6);k.add(new T.ConeGeometry(.026,.24,4),{p:[b-.004,H+2.06,1.296],r:[.15,0,.03],s:[1,1,.5],c:0x8a857d,m:.8,ro:.4,w:.6})}}
function quiver(k: Timber,x: number,y: number,z0: number){for(const z of[z0-.10,z0+.10]){k.cyl(.070,.055,.44,{...tan,p:[x,y-.26,z],r:[(z-z0)*.3,0,0],open:true},9);k.tor(.071,.010,{...tan,c:0x3c261a,p:[x,y-.05,z],r:[1.5708,0,0]},10);
    for(let i=0;i<6;i++){const a=i*2.4,q=.045*Math.sqrt(i/6),u=[x+Math.cos(a)*q,y-.2,z+Math.sin(a)*q],h=y+.06+.03*(i%3);k.bar(u,[u[0],h,u[2]],.006,{c:0xa8865c,m:0,w:0},4);for(const r of[0,1.57])k.add(new T.PlaneGeometry(.034,.085),{p:[u[0],h-.045,u[2]],r:[0,r+i,0],c:i%3?0xc9b89a:0x8e2f26,m:0,ro:1,w:0})}}}
// A box of bolts on the deck, and stones beside it to throw at whoever climbs
function rack(k: Timber,H: number){for(const e of[-1,1]){const x=e*1.24,z=.35;for(const [w,d,a,b] of [[.03,.62,-.13,0],[.03,.62,.13,0],[.26,.03,0,-.31],[.26,.03,0,.31]])k.add(new T.BoxGeometry(w,.30,d),{p:[x+a,H+.20,z+b],...wood(L)});
    for(let i=0;i<14;i++){const u=x-.07+(i%3)*.07,v=z-.24+(i/3|0)*.115,t=.03*(hash(i,e+3)-.5);k.bar([u,H+.08,v],[u+t,H+.52+.05*hash(i,2),v+t],.011,{c:0xa8865c,m:0,w:.02},4);k.add(new T.BoxGeometry(.006,.13,.05),{p:[u+t,H+.45,v+t],r:[0,i,0],c:[0x8e2f26,0xc9b89a,0x5a4632][i%3],m:0,ro:1,w:0})}}
  for(let i=0;i<6;i++)k.ball(.085+.02*hash(i,1),{p:[1.12+.13*(i%2),H+.12+(i>3?.13:0),-.30-.17*(i%4>>1)-(i>3?.09:0)],s:[1,.86,1.08],c:STONES[i%3],m:0,ro:.95,w:.16},8)}
// A horn lantern in an iron cage, and a small signal fire on a bracket
function lantern(k: Timber,x: number,y: number,z: number){cord(k,[[x,y+.30,z],[x+.004,y+.2,z],[x,y+.10,z]],.007,{},3,4);k.cyl(.02,.085,.06,{p:[x,y+.075,z],...iron},8);k.cyl(.060,.060,.17,{p:[x,y-.04,z],c:0xffa04a,e:1.3,m:0,ro:.6,w:0},8);k.cyl(.075,.070,.025,{p:[x,y-.135,z],...iron},8);for(let i=0;i<4;i++){const a=i*1.5708+.4;k.bar([x+Math.cos(a)*.070,y-.13,z+Math.sin(a)*.070],[x+Math.cos(a)*.070,y+.05,z+Math.sin(a)*.070],.006,iron,4)}}
function brazier(k: Timber,x: number,y: number,z: number,X: number,Z: number){k.bar([X,y-.35,Z],[x,y-.10,z],.018,iron,6);k.bar([X,y-.02,Z],[x,y-.08,z],.016,iron,6);k.lathe([[0,-.10],[.07,-.09],[.14,-.02],[.175,.09],[.165,.09],[.12,0],[0,-.04]],{...iron,p:[x,y,z]},12);for(let i=0;i<11;i++){const a=i*2.4,r=.115*Math.sqrt(i/11);k.add(new T.IcosahedronGeometry(.036,0),{p:[x+Math.cos(a)*r,y+.055,z+Math.sin(a)*r],r:[i,i*2,0],c:i%3?0xff6a20:0x241d1a,e:i%3?1.6+.5*(i%2):0,m:0,ro:1,w:0})}}
// Shakes: split boards laid in courses up a hipped roof. Two of its four faces.
function shakes(k: Frame,H: number,front: number){
  const E=1.86,y0=H+2.18,y1=H+3.72,rows=LIGHT?4:9;
  for(let q=0;q<2;q++){const a=q*1.5708+(front?0:3.1416),C=Math.cos(a),S=Math.sin(a),sl=Math.atan2(y1-y0,E),at=(u: number,o: number,h: number)=>[u*C-o*S,h,-o*C-u*S];
    for(let j=0;j<rows;j++){const t=(j+.35)/rows,o=E*(1-t),half=o+.07,n=Math.max(1,Math.round(half*2/(LIGHT?.6:.235))),len=(LIGHT?.62:.40)*(1+.12*hash(j,q));
      for(let i=0;i<n;i++){const h=hash(i+j*31,q+front*2),w=half*2/n,u=-half+w*(i+.5);if(h<.012&&j)continue;
        k.add(new T.BoxGeometry(w*(.93+.05*h),.030+.012*h,len*(.92+.2*h)),{p:at(u,o+.05*(h-.5)*.6,y0+(y1-y0)*t+.035+.012*(i&1)+.02*h),q:new T.Quaternion().setFromEuler(new T.Euler(-sl+.10+.05*(h-.5),-a,.05*(hash(i,j+9)-.5),'YXZ')),...wood([L,M,W,GATES?0x7d7468:0x8f7354][(h*97|0)%4])})}}
    // A board under the shakes closes the roof from below.
    k.add(sheet((u,v)=>{const o=E*(1-v)*.985;return at((u*2-1)*o,o,y0+(y1-y0)*v-.01)},4,4,true),wood(D));
    for(let i=0;i<7;i++){const u=-1.5+i*.5,b=1-Math.abs(u)/E;if(!LIGHT)k.bar(at(u,E*.99,y0-.02),at(u,E*(1-b*.98),y0+(y1-y0)*b*.98-.04),.030,wood(M),5)}
    beam(k,at(-E*1.02,E*1.02,y0+.05),at(0,0,y1+.05),.13,.05,wood(M),[C,0,-S]);
    k.on(k.g.length-1,(g: Frame)=>{if(SHIP)for(const u of[-.7,.2,.9]){cord(g,[at(u,.3,y1-.18),at(u,1.0,H+2.95),at(u*1.02,E+.08,y0+.02),at(u*1.02,E+.02,y0-.10)],.013,{},8,4);g.ball(.09,{p:at(u*1.02,E*.80,y0+(y1-y0)*.2+.12),s:[1,.8,1],...wood(STONES[q])},7)}
      if(GATES)g.add(sheet((u,v)=>{const t=.03+.90*v,o=E*(1-t),X=(u*2-1)*(o-.05),n=noise(X*2.1+q*4+9,t*5+front*3),m=noise(X*7+q,t*17);return at(X,o,y0+(y1-y0)*t+.055+.42*(n-.42)*(.35+.65*sstep(0,.5,t))+.03*m)},18,12,true),{c:SNOW,m:0,ro:.85,w:.02})})}
}
// xb: 0 an old watchtower, 1 an arbalest tower, 2 an archer tower.
// The number of pieces, their order and when each breaks off are part of the game: every lost piece drops a plank.
const geo=(xb: number)=>{const k=new Frame(),low=xb===2,H=low?LOW:DECK,post=low?1:2.5,T0=low?.27:.23;
  // The roof and the rails used to take these from the game's dice, and the game still counts on it.
  for(let i=xb?12:212;i--;)rnd();
  // Leg centre line at height y, as a multiple of the corner sign
  const S=(y: number)=>1.55-.43*(y+.8)/(H+post+.8),leg=(a: number,b: number,y: number)=>[a*S(y),y,b*S(y)],hold=(host: number,a: number[],b: number[],R: number,r: number,n: number,seg=7)=>k.on(host,()=>coil(k,a,b,R,r,n,{},seg,3));
  const ring=(s: number,x: number,y: number,z: number)=>s===0?[x,y,-z]:s===1?[z,y,x]:s===2?[-x,y,z]:[-z,y,-x]; // side 0 looks at the enemy, 2 has the ladder
  // ---- the four posts, scarfed out of two timbers, on sills over a dry stone footing ----
  for(const a of[-1,1])for(const b of[-1,1]){const j=low?1.3:3.05;
    k.one(()=>{beam(k,leg(a,b,-.8),leg(a,b,low?H+post:j+.22),T0,T0,wood(W));
      if(!low)beam(k,leg(a,b,j-.22),leg(a,b,H+post),T0-.035,T0-.035,wood(M));
      if(low){const t=leg(a,b,H+post);k.box(.36,.07,.36,{p:t,...wood(D),b:.01});k.add(new T.ConeGeometry(.24,.17,4),{p:[t[0],t[1]+.12,t[2]],r:[0,.7854,0],...wood(L)});snow(k,t[0],t[1]+.17,t[2],.22,.22,.09)}
      if(!LIGHT){for(const y of low?[.55,2.0,H+.9]:[.55,j-.17,j+.17,5.2,H+2.05])strap(k,leg(a,b,y),T0);
        for(const y of low?[1.2]:[j-.06,j+.06,1.5,4.4]){const p=leg(a,b,y);k.bar([p[0]-a*.10,y,p[2]],[p[0]+a*(T0/2+.05),y,p[2]],.018,peg,6)}}
      // Sills lap over each other at the corners.
      if(b<0){const x=a*1.60;beam(k,[x,.40,-1.86],[x,.40,1.86],.24,.24,wood(D),[1,0,0])}else{const z=a*1.60;beam(k,[-1.86,.52,z],[1.86,.52,z],.22,.22,wood(W),[0,0,1])}});
    // The footing goes well into the ground, which is not level everywhere.
    k.one(()=>{const s=a<0?(b<0?0:3):(b<0?1:2);for(let r=0;r<(SHIP?4:3);r++){let x=-1.80+(r&1?.0:.22),i=0;while(x<1.6){const h=hash(i+r*13,s+xb*5),w=Math.min(1.82-x,.34+.34*h),y=.21-r*.27;if(LIGHT&&r>1)break;
          const slab=[w-.02,.265,.34+.10*h] as const;(r?k.add.bind(k,new T.BoxGeometry(...slab)):k.box.bind(k,...slab))({p:ring(s,x+w/2,y+.012*h,1.60+.06*r+.05*(h-.5)),r:[.06*(h-.5),-s*1.5708+.05*(hash(i,r)-.5),.04*(h-.5)],c:STONES[(h*31|0)%3],m:0,ro:.95,w:.16,b:.045});x+=w;i++}}
      // Loose stones and earth thrown up against it
      if(!LIGHT)for(let i=0;i<5;i++){const h=hash(i,s+20+xb),x=-1.8+3.6*hash(i,s+30+xb);k.box(.20+.20*h,.16+.10*h,.16+.16*h,{p:ring(s,x,.0,1.98+.14*h),r:[.5*(h-.5),i*1.7,.5*(hash(i,5)-.5)],c:STONES[i%3],m:0,ro:.95,w:.16,b:.05})}
      if(a<0&&b<0){k.add(sheet((u,v)=>[(u*2-1)*1.62,.27+.06*noise(u*9,v*9),(v*2-1)*1.62],8,8,true),{c:GATES?0x4d4634:SHIP?0xa8946c:0xa06a42,m:0,ro:1,w:.02})}});
  }
  tag(k);
  // ---- three storeys of braces, the lowest behind a palisade of split logs ----
  const logs=(s: number,u0: number,u1: number)=>{const n=Math.round((u1-u0)*(LIGHT?4:5.4));for(let i=0;i<n;i++){const u=u0+(u1-u0)*(i+.5)/n,h=hash(i+s*17,xb+u0*9|0),y=2.02+.20*(h-.5)+(xb?0:.10*(hash(i,s+4)-.5)),w=(u1-u0)*1.45/n;if(!xb&&h>.93)continue;
      const a=ring(s,u*1.52,.30,1.52),b=ring(s,u*1.33,y,1.38);k.bar(a,b,w*.60,wood([W,L,M,D][(h*53|0)%4],{r2:w*.54}),LIGHT?4:7);k.bar(b,[b[0],y+.20,b[2]].map((v,j)=>j===1?v:v*.99),w*.54,wood(L,{r2:.012}),LIGHT?4:7)}};
  for(let l=0;l<(low?1:3);l++){const y0=l?.45+l*1.7:.62,y1=.5+l*1.7+1.55,s=S;for(const e of[-1,1]){const f=e<0?0:2,out=(y: number,o=.08)=>s(y)+o;
      const cross=(q: number,dir: number,o: number)=>{const g=ring(q,-dir*s(y0),y0,out(y0,o)),h=ring(q,dir*s(y1),y1-.05,out(y1,o));beam(k,g,h,.15,.085,wood(D,{b:.012}),q&1?[0,0,1]:[1,0,0]);
        k.on(k.g.length-1,()=>{for(const t of[.05,.95]){const p=mid(g,h,t);k.bar(ring(q,0,0,-.05).map((v,i)=>v+p[i]),ring(q,0,0,.075).map((v,i)=>v+p[i]),.017,peg,6)}const m=mid(g,h);coil(k,ring(q,-.06,0,0).map((v,i)=>v+m[i]),ring(q,.06,0,0).map((v,i)=>v+m[i]),.115,.013,SHIP?5:3,{},7,3)})};
      // To the front, and at the sides below, logs take the place of the braces.
      if(low||!l&&e<0){if(low)for(const d of[-1,1])cross(f,d,-.14);else for(const d of[-1,1])k.one(()=>logs(0,d<0?-1:0,d<0?0:1));k.one(()=>low?cross(e<0?3:1,1,-.14):logs(3,-1,1))}
      else if(!l){for(const d of[-1,1])cross(f,d,d*.045);k.one(()=>logs(1,-1,1))}
      else{for(const d of[-1,1])cross(f,d,d*.045);cross(e<0?3:1,l&1?1:-1,0)}
      // Girts run past the posts and are pinned there.
      for(const q of[0,1]){const d=q?e<0?0:2:e<0?3:1,r=s(y1)+(l||low?0:.02),end=s(y1)+.30;beam(k,ring(d,-end,y1+(q?0:.16),r),ring(d,end,y1+(q?0:.16),r),.17,.17,wood(W),[0,1,0]);
        k.on(k.g.length-1,()=>{for(const x of[-1,1]){const p=ring(d,x*s(y1),y1+(q?0:.16),r+.08);k.bar(p,ring(d,x*s(y1),y1+(q?0:.16),r+.14),.022,peg,6);if(SHIP||!xb)coil(k,ring(d,x*(s(y1)-.20),y1+(q?0:.16),r),ring(d,x*(s(y1)-.08),y1+(q?0:.16),r),.125,.015,4,{},8,3)}
                    if(!l&&!low&&!q)xb&&scutum(k,...ring(d,e*.55,1.45,1.62) as [number,number,number],e<0?-1.5708:1.5708,SHADE[1])})}
      }}tag(k,.15,.97);
  // Squared logs, notched over each other, wall the low tower in on the three sides the raiders come from.
  if(low){for(let i=0;i<6;i++){const y=.42+i*.345,q=1.64-.36*y/H,o=.26+.10*hash(i,2);k.one(()=>{beam(k,[-q-o,y,-q],[q+o,y,-q],.33,.27,wood([W,L,M][i%3],{b:.035}),[0,1,0]);
          if(!LIGHT){if(i===0)for(const e of[-1,1])k.box(1.5,1.9,.10,{p:[e*.74,1.15,1.20],...wood(D)});
            if(i===4)for(const x of[-.62,.62])scutum(k,x,y-.40,-q-.17,3.1416,SHADE[x>0?2:0],1.08);
            if(i===2)for(const x of[-1.25,-.5,.5,1.25])k.bar([x,y+.1,-q-.10],[x*1.04,y-.10,-q-.34],.045,wood(L,{r2:.006}),6)}});
        for(const e of[-1,1])k.one(()=>{beam(k,[e*q,y+.17,-q-o],[e*q,y+.17,q+.24],.33,.25,wood([L,M,W][i%3],{b:.035}),[0,1,0]);})}tag(k,.10,.90)}
  // ---- the deck, on joists and knees ----
  for(let i=0;i<11;i++){const x=-1.40+i*.28;k.box(.262,.09,3.10+.16*(hash(i,3)-.5),{p:[x,H+.016*(hash(i,5)-.5),.05*(hash(i,8)-.5)],r:[.010*(hash(i,6)-.5),.012*(hash(i,4)-.5),.05*(hash(i,9)-.5)],...wood([W,L,M][i%3]),b:.012});
    k.on(k.g.length-1,()=>{for(const z of[-1.2,1.2])for(const e of[-.07,.07])nail(k,[x+e,H+.045,z],[0,1,0],.014);
      if(!i){for(const z of[-1.2,0,1.2])k.box(3.34,.19,.16,{p:[0,H-.14,z],...wood(D),b:.02});for(const x of[-1.2,1.2])k.box(.15,.15,3.34,{p:[x,H-.31,0],...wood(W),b:.02});
        if(!low)for(let s=0;s<4;s++)for(const e of[-1,1]){const y=H-1.05;beam(k,ring(s,e*S(y),y,S(y)+.08),ring(s,e*1.22,H-.26,1.60),.11,.11,wood(L),s&1?[0,0,1]:[1,0,0])}
        rack(k,H)}
      if(i===10){lantern(k,-1.02,H+(low?.55:1.75),1.38);if(low)k.bar([-1.02,H+.8,1.42],[-1.02,H+.88,1.30],.015,iron,5);brazier(k,-1.86,H+.95,1.72,-1.45,1.46)}})}tag(k);
  // ---- the hoarding: upright boards, three bays to a side ----
  const bay=(s: number,j: number)=>{const u0=-1.54+j*1.027,n=LIGHT?2:5;for(let i=0;i<n;i++){const h=hash(i+j*7+s*29,xb+3),w=1.027/n,x=u0+w*(i+.5),t=H+.77+.028*(h-.5),b=H-(low?.16:.44)-.10*hash(i+j*5,s+xb);
      if(s===2&&Math.abs(x)<.34&&!LIGHT){k.box(w-.012,t-H-.02,.055,{p:ring(s,x,(t+H)/2,1.50),r:[0,-s*1.5708,.012*(h-.5)],...wood([L,W,M][(h*41|0)%3]),b:.008});continue}
      k.box(w-.010,t-b,.055,{p:ring(s,x,(t+b)/2,1.505+.010*(h-.5)),r:[0,-s*1.5708,.014*(h-.5)],...wood([L,W,M,L][(h*41|0)%4]),b:.008});if(!LIGHT)for(const y of[H+.10,H+.62])nail(k,ring(s,x,y,1.537),ring(s,0,0,1),.015)}};
  for(const e of[-1,1]){const f=e<0?0:2,g=e<0?3:1;
    for(let j=0;j<3;j++){k.one(()=>{bay(f,j);
          if(e<0&&j!==1)scutum(k,(j-1)*1.0,H+(low?.36:.22),-1.56,3.1416,SHADE[j]);if(!LIGHT){if(e<0&&j===1)hide(k,.05,H+.80,-1.53,3.1416,1.15,low?.95:1.15,low?1:0);if(j===2&&e>0)kit(k,H,xb)}});
      k.one(()=>{bay(g,j);if(!LIGHT){if(j===0&&e>0||j===2&&e<0)scutum(k,e*1.56,H+.24,-.95,e*1.5708,SHADE[1],.95);if(j===1)hide(k,e*1.53,H+.80,e*-.30+.05,e*1.5708,1.25,low?1.0:1.1,e<0?2:low?3:4);if(j===2&&e>0)for(let i=0;i<3;i++)k.add(new T.TorusGeometry(.13+.012*i,.013,4,16),{p:[1.56+.018*i,H+.55-.01*i,.95],r:[0,1.5708,i],s:[1,1.3,1],c:0xa58d68,m:0,ro:1,w:.11,axis:[1,0,0]});if(j===1&&e<0)quiver(k,-1.62,H+.78,1.05)}})}
    // Rails inside, and a cap to lean on
    for(const x of[-.7,.7]){k.one(()=>{k.add(new T.BoxGeometry(.09,.84,.08),{p:[x,H+.42,e*1.44],...wood(D)});if(x<0){beam(k,[-1.60,H+.80,e*1.475],[1.60,H+.80,e*1.475],.075,.19,wood(L,{b:.014}),[0,1,0]);snow(k,0,H+.835,e*1.475,3.1,.17,.045,e+2)}else beam(k,[-1.44,H+.20,e*1.435],[1.44,H+.20,e*1.435],.09,.07,wood(W),[0,1,0])});
      k.one(()=>{k.add(new T.BoxGeometry(.08,.84,.09),{p:[e*1.44,H+.42,x],...wood(D)});if(x<0){beam(k,[e*1.475,H+.803,-1.60],[e*1.475,H+.803,1.60],.075,.19,wood(M,{b:.014}),[0,1,0]);snow(k,e*1.475,H+.838,0,.17,3.1,.045,e+5)}else beam(k,[e*1.435,H+.20,-1.44],[e*1.435,H+.20,1.44],.09,.07,wood(W),[0,1,0])
        // The legion's colours hang from the back, where the ledge sees them.
        if(x>0&&e<0&&!low)vexillum(k,{at:[-1.0,H-.26,1.60],tall:0,w:.62,h:1.25,mark:xb?'eagle':'wreath',pole:false,gust:.8})})}}tag(k,.12,.95);
  // ---- the ladder ----
  for(let i=0;i<(low?5:13);i++){const y=.35+i*.43,z=1.70-i*(low?.030:.012);k.bar([-.30,y,z],[.30,y,z],.027,wood(L),7);for(const s of[-1,1])hold(k.g.length-1,[s*.30,y-.032,z],[s*.30,y+.032,z],.052,.010,2.5,6)}tag(k,.1,.9);for(const s of[-.3,.3])k.bar([s,0,1.73],[s,H+1.15,low?1.62:1.56],.042,wood(D,{r2:.036}),8);tag(k);
  // ---- the roof ----
  const y2=H+2.22,truss=()=>{for(const e of[-1,1]){beam(k,[-1.52,y2-.10,e*1.13],[1.52,y2-.10,e*1.13],.13,.12,wood(D),[0,1,0]);beam(k,[e*1.13,y2,-1.52],[e*1.13,y2,1.52],.12,.11,wood(W),[0,1,0])}
    beam(k,[-1.13,y2-.02,0],[1.13,y2-.02,0],.12,.12,wood(D),[0,1,0]);beam(k,[0,y2,0],[0,H+3.9,0],.13,.13,wood(W))};
  if(xb===1){k.one(()=>shakes(k,H,1));k.one(()=>shakes(k,H,0));tag(k,.3);
    k.on(0,()=>{truss();for(const a of[-1,1])for(const b of[-1,1])k.bar([a*1.7,y2-.02,b*1.7],[0,H+3.62,0],.045,wood(D,{r2:.035}),6)})}
  else if(!xb){
    // A square roof with round corners. slope: a point r out from the middle, along angle a.
    const sq=(a: number)=>1/(Math.abs(Math.cos(a))**5+Math.abs(Math.sin(a))**5)**.2,slope=(r: number,a: number)=>[Math.sin(a)*r*sq(a),H+3.67-r*.76,Math.cos(a)*r*sq(a)];
    for(let r=0;r<4;r++){const R=1.86-r*.47;for(let i=0;i<34-r*6;i++){const a=(i+.5*(r&1))/(34-r*6)*6.283+.05,b=a-.30*Math.sin(4*a)*.55,h=r*40+i,q=new T.Quaternion().setFromEuler(new T.Euler(.66+.10*(hash(h,8)-.5),b,.14*(hash(h,9)-.5),'YXZ')),o=slope(R-.30,a);o[1]+=.06+.02*r;k.one(()=>{k.add(sheaf(.50-r*.025,1.0,h),{p:o,q,c:GATES?[0x8d7a50,0x7b683f,0x9a875c][i%3]:SHIP?[0xb5a47c,0x9c8a62,0xc6b68e][i%3]:[0xb59a5e,0xa3874c,0xc4aa6e][i%3],m:0,ro:1,w:.09,axis:V(0,0,1).applyQuaternion(q).toArray()});
        paint(k,(c,x: number,Y,z: number)=>{const d=Math.hypot(x-o[0],z-o[2])*Math.sign(Math.hypot(x,z)-Math.hypot(o[0],o[2]));c.multiplyScalar((.46+.60*sstep(-.40,.15,d))*(.60+.68*hash(h,3)));c.lerp(hue(GATES?0x5f6b3c:0x8b8672),.42*hash(h,5)*sstep(-.1,.4,d))});
          // Older straw underneath, so that no sky shows between two sheaves
          k.add(new T.BoxGeometry(.82-r*.06,.012,.92),{p:[o[0],o[1]-.055,o[2]],q,c:0x6a5836,m:0,ro:1,w:.09,axis:V(0,0,1).applyQuaternion(q).toArray()})})}}tag(k,.12,.97);
    // Rafters and battens stay up while the reeds thin out
    k.on(0,()=>{truss();for(let i=0;i<12;i++){const a=i*.5236;k.bar(slope(1.78,a),slope(.05,a),.034,{c:D,m:0,w:.16,r2:.024},6)}for(const r of[1.72,1.25,.75]){const pts=[];for(let i=0;i<=24;i++)pts.push(slope(r,i*.2618));k.tube(pts,.020,{c:W,m:0,w:.16},28);mark(k,V(1,0,0),V())}
      for(const a of[-1,1])for(const b of[-1,1])coil(k,[a*1.14,y2-.16,b*1.14],[a*1.13,y2+.08,b*1.13],.165,.016,5,{},9,3)});
    k.one(()=>{k.lathe([[0,-.24],[.24,-.26],[.15,-.10],[.085,0],[.12,.10],[.17,.22],[.07,.18],[0,.16]],{p:[0,H+3.84,0],c:0x8f7844,m:0,ro:1,w:.09,axis:[0,1,0]},12);
      // Hazel rods and ropes hold the thatch down against the wind.
      if(!LIGHT){coil(k,[0,H+3.78,0],[0,H+3.90,0],.092,.014,4);for(const r of[.62,1.18]){const pts=[];for(let i=0;i<=24;i++){const p=slope(r,i*.2618);p[1]+=.155;pts.push(p)}k.tube(pts,.017,{c:0x5c4a2e,m:0,w:.16},32)}
        for(let i=0;i<(SHIP?12:8);i++){const a=i*6.2832/(SHIP?12:8)+.2,o=(r: number,u: number)=>{const p=slope(r,a);p[1]+=u;return p};cord(k,[o(.10,.12),o(.9,.17),o(1.70,.16),o(1.93,.03),o(1.90,-.10)],.012,{},9,4);if(SHIP)k.ball(.085,{p:o(1.52,.20),s:[1,.9,1],...wood(STONES[i%3])},7)}
        if(GATES)for(let i=0;i<9;i++){const a=i*.698+.3,s=.34+.30*hash(i,1);k.add(sheet((u,v)=>{const r=.12+(.35+1.15*hash(i,2))*v,p=slope(r+.02,a+(u-.5)*2*s*(1-.4*v)),n=noise(u*4+i,v*5),e=1-Math.max(Math.abs(u*2-1),Math.abs(v*2-1))**4;p[1]+=.12+(.09+.10*n)*e;return p},7,8,true),{c:SNOW,m:0,ro:.85,w:.02})}}})}
  // ---- the colours: a long pennant on the roof, or a square standard on the open deck ----
  if(low)vexPole();else{k.bar([0,H+3.5,0],[0,H+5.9,0],.036,wood(D,{r2:.024}),8);k.one(()=>{pennant(k,[.03*.894,H+5.78,.03*.447],{l:3.3,w:.72,c:xb?RED:0x8d2a1c,band:xb?OCHRE:CREAM});if(!LIGHT){finial(k,0,H+5.88,0,1);for(const y of[5.28,5.74])coil(k,[0,H+y-.03,0],[0,H+y+.03,0],.036,.009,3,{},7,3)}})}
  function vexPole(){const p=[1.34,H-.2,1.34];k.bar([p[0],p[1],p[2]],[p[0],H+3.3,p[2]],.036,wood(D,{r2:.028}),8);k.one(()=>{vexillum(k,{at:[p[0],H+3.1,p[2]],tall:0,w:.95,h:1.05,mark:'boar',pole:false});if(!LIGHT)finial(k,p[0],H+3.28,p[2],1.2)})}
  tag(k);return assemble(k)};
const G: {mesh: Geometry; parts: Piece[]}[]=[];const SLOTS=[[-.72,-.72],[.72,-.72],[0,.3]];
// A tower is built with its crew: two arbalesters on a tall one, three archers on a low one. An old watchtower has less health.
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
  hitAt = -Infinity;
  warnedAt = -Infinity;
  // The crew it was built with, and how much of it is left on a scale where two is everyone. Raiders weigh a tower by that.
  get crew(){return (this.low?ARCHER:CREW).men}
  get manned(){return this.men.length*2/this.crew}
  get island(){return SHIP&&ISLANDS.some(([x,z])=>this.x===x&&this.z===z)}
  constructor(scene: T.Scene,husks: Husks,x: number,z: number,old=false,low=false){const xb=low?2:old?0:1;this.scene=scene;this.husks=husks;this.xb=1;this.old=old;this.low=low;this.deck=low?LOW:DECK;this.x=x;this.z=z;this.y=height(x,z);this.max=this.hp=low?ARCHER.life:old?60:REPAIRED;this.mat=hullMat({side:T.DoubleSide});this.mat.userData.soil=1;this.char=this.mat.userData.burn={value:0};const {mesh,parts}=G[xb]??=geo(xb);this.parts=parts;this.n=parts.length;this.shown=1;this.jolt=this.t=this.down=0;this.way=rnd(6.283);this.m=new T.Mesh(mesh,this.mat);this.m.onBeforeRender=this.m.onBeforeShadow=()=>mesh.setDrawRange(0,this.n?parts[this.n-1].end:0);this.m.castShadow=this.m.receiveShadow=true;this.m.position.set(x,this.y,z);this.m.scale.y=.02;scene.add(this.m);this.grow=0;this.men=[];this.range=low?ARCHER.range:CREW.range;this.focus=null;this.pt=null}
  add(){const i=SLOTS.findIndex((_,j)=>j<this.crew&&!this.men.some((h: Husk) =>h.slot===j));if(i<0)return;const h=this.husks.guard(V(this.x+SLOTS[i][0],this.y+this.deck+.05,this.z+SLOTS[i][1]));h.tower=this;h.type=this.low?'husk':'glint';h.fire=.4+i*.35;h.yaw=Math.PI;h.slot=i;this.men.push(h);
    // The island watch is already at the foot of the ladder. An empty route starts the climb once it is up.
    if(this.island){h.p.set(this.x+(i-(this.crew-1)/2)*.8,this.y,this.z+2.45);h.f=null;h.wait=i*1.1;h.way=[]}
    else if(!this.old){h.p.set(BED[0]+(i-(this.crew-1)/2)*.66,height(...BED)+(GREEN?0:1.06),BED[1]+(i-(this.crew-1)/2)*.46);h.f=null;h.yaw=Math.atan2(TAIL[0]-BED[0],TAIL[1]-BED[1]);h.wait=i*1.1;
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
