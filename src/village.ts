// The village in the pass: what buildWorld() makes at the Mountain Gates instead of the desert. The fight reads the same
// things from it as from the desert: solids to walk around, colliders for bolts and places to take cover.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {V,clamp,fbm,noise,sstep} from './core.ts';
import {LIGHT,COARSE,ground,simplify,split} from './light.ts';
import {solid,free,SOLIDS} from './bodies.ts';
import {ORIGINS,onLanes,toSegment} from './routes.ts';
import {pools} from './water.ts';
import {camp} from './camp.ts';
import {Timber,RIG,amphora,block,coil,cord,crate,wheel,paint,sheet} from './wagons.ts';
import {indexed} from './weld.ts';
import {BRIDGE,GOAT,HOUSES,PERCHES,PILES,RIVER,at,doorstep,goat,stream} from './place.ts';
import {COL,Drifts,Leaves,Masonry,OBST,PALMS,RUINS,STATION,STONES,boulder,height,joinStill,layGround,lr,mark,onLane,shrub,skin,tiles,tussock} from './world.ts';
import type {Built,Part} from './world.ts';
import type {House} from './place.ts';
import type {Solid} from './types.ts';

// Meadow, earth, grey limestone and snow, laid over the desert's own ground just before it is lit. Turf, rock and
// pebbles are photographs (see scans.ts), each read at two sizes so that no pattern repeats in view.
export const FIELD=`vec3 crackA=vec3(.5),crackB=vec3(.5);
 {float high=vW.y+(a.r-.5)*30.+(b.r-.5)*12.,lum=dot(col,vec3(.34));
  float stony=clamp(max(wall,scree),0.,1.);
  if(stony>.01){vec2 q=wu*mix(.055,.42,vI);crackA=texture2D(gC,q).rgb;crackB=texture2D(gC,wu.yx*.013+.3).rgb;
   float body=crackA.r*.62+crackB.r*.55+(texture2D(gC,wu*.31).r-.55)*.5*smoothstep(70.,14.,vd);
   // cold grey limestone, stained rust where water runs down and dark in the clefts
   vec3 stone=mix(vec3(.30,.31,.33),vec3(.62,.58,.52),smoothstep(.25,.95,body))*(.35+1.05*body);
   float run=smoothstep(.50,.66,texture2D(tN,vec2(wu.x*.05,vW.y*.008)).r);stone=mix(stone,stone*vec3(1.05,.80,.60),run*.45);stone*=.80+.42*texture2D(tN,vec2(vW.y*.011+a.r*.2,.4)).r;
   col=mix(col,stone,stony*.96);}
  float bare=(1.-wall)*(1.-pv)*(1.-wet);
  vec3 t1=texture2D(gT,p*.27).rgb,t2=texture2D(gT,mat2(.8,-.6,.6,.8)*p*.043+.2).rgb;float grain=dot(t1,vec3(.34))*2.4;
  vec3 earth=mix(vec3(.190,.165,.125),vec3(.300,.262,.200),b.r)*(.45+1.0*grain)*(.75+.5*c.r);col=mix(col,earth,bare*(1.-stony)*.92);
  vec2 hv=(p-vec2(3.,-56.5))*vec2(.50,1.);float yard=smoothstep(12.5,7.,length(hv)+(b.r-.5)*9.+(c.r-.5)*3.),way=rm*smoothstep(5.4,3.4,abs(rx)+(b.r-.5)*2.);
  if(p.x>38.&&p.x<84.&&p.y<-80.&&p.y>-220.){float gd=99.;${GOAT.slice(1).map(([x,z],i)=>`{vec2 A=vec2(${GOAT[i][0].toFixed(1)},${GOAT[i][1].toFixed(1)}),D=vec2(${x.toFixed(1)},${z.toFixed(1)})-A;gd=min(gd,length(p-A-D*clamp(dot(p-A,D)/dot(D,D),0.,1.)));}`).join('')}float trail=smoothstep(2.1,1.1,gd+(b.r-.5)*1.4+(c.r-.5)*.8);way=max(way,trail);col=mix(col,earth*1.35,trail*.85);wall*=1.-trail;}
  // Grass gives way to trodden earth by its own blades: the photograph decides where the edge falls.
  float cover=smoothstep(.30,.42,a.r*.35+b.r*.45+c.r*.2),rim=(1.-max(yard,way)*.96)*cover*(1.-.85*track)*smoothstep(.60,.80,gn.y+(b.r-.5)*.25);
  float turf=bare*smoothstep(.34,.62,rim+(grain-.5)*.45);
  float dry=smoothstep(.36,.62,mq.r+(c.r-.5)*.35+(b.r-.5)*.3);
  vec3 green=(t1*.8+t2*.35)*mix(vec3(.62,.88,.40),vec3(1.02,.96,.52),dry)*1.02*(.72+.5*b.a);
  float bloom=step(.80,texture2D(tN,p*2.3).a)*smoothstep(.5,.62,texture2D(tN,p*.027+.6).r)*smoothstep(60.,20.,vd);green=mix(green,mix(vec3(.75,.72,.62),vec3(.70,.52,.10),step(.5,b.g)),bloom*.7);
  col=mix(col,green,turf*.97);
  // pebbles along the river and under it
  float shore=smoothstep(1.15,.35,vW.y+(b.r-.5)*.7)*smoothstep(-120.,-135.,p.y)*(1.-pv)*(1.-wall);if(shore>.01)col=mix(col,mix(texture2D(gP,p*.42).rgb,texture2D(gP,mat2(.8,-.6,.6,.8)*p*.13+.3).rgb,.35+.5*smoothstep(12.,60.,vd))*(.85+.5*b.r)*mix(1.,.62,wet),shore*.94);
  // snow on every ledge above the valley, and thin old patches that melt back from their edges
  float lies=smoothstep(.56,.78,gn.y+(b.r-.5)*.34+(c.r-.5)*.15),old=smoothstep(.56,.62,b.r*.62+a.b*.1+mq.r*.35+(grain-.5)*.10)*smoothstep(1.4,3.0,high+2.);
  float white=max(smoothstep(17.,38.,high+(crackA.r-.5)*14.),.92*old)*lies*(1.-yard)*(1.-way*.8);
  col=mix(col,vec3(.70,.77,.88)*(.84+.20*c.a+.10*b.r),white*.96);pan=max(pan,0.);snowy=white;}
`;
// The slopes of the photographed rock, for its light.
export const CRACKS='wn=mix(wn,(crackA.gb-.5)*vec2(2.6,2.6)+(crackB.gb-.5)*2.2,wall)*(1.-snowy*.8);dn*=1.-snowy*.7;';

export const GREY=[0xb9b2a4,0xa7a196,0xc6bfae,0x989287,0xb0a48f].map(c=>new T.Color(c));
const WOOD=0x6b482d,DARK=0x4a3222,PALE=0x86603d,LIMEWASH=[0xd9cbb0,0xcfb994,0xdcd2bf,0xc9ae88];
const wood=(c: number,o={})=>({c,m:0,ro:.9,w:.16,...o});
const flat=(c: number,o={})=>({c,m:0,ro:.95,w:.02,...o});
type Put=(k: Timber,x: number,z: number,ry?: number,dy?: number)=>void;
type Stand=(x: number,z: number,ry?: number,dy?: number)=>unknown;

// ---------- houses ----------
// Fieldstone up to the knee, limewashed walls above it, a tiled roof and a door that stands open on a fire inside.
export function house(o: House,n: number,M: Masonry,stand: Stand,put: Put){
  const {w,d,h}=o,k=new Timber(),W=w/2,D=d/2,t=.42,wide=.62,tall=1.95,wash=LIMEWASH[n%4],barn=o.kind==='barn',eave=.42,rise=barn?1.15:.95;
  const tint=()=>GREY[lr(0,5)|0].clone().multiplyScalar(lr(.85,1.1));
  stand(o.x,o.z,o.ry);
  // the footing, in courses, left open at the door
  const run=(x0: number,z0: number,x1: number,z1: number,top: number)=>{const L=Math.hypot(x1-x0,z1-z0),a=-Math.atan2(z1-z0,x1-x0);
    for(let y=-.45,r=0;y<top-.05;r++){const H=Math.min(lr(.30,.42),top-y);for(let s=r&1?-lr(.1,.4):0;s<L-.04;){const l=lr(.45,.95),a0=Math.max(0,s),a1=Math.min(L,s+l);s+=l;if(a1-a0<.12)continue;const m=(a0+a1)/2/L;
      M.box(a1-a0-.012,H-.012,t+.07+lr(0,.05),{p:[x0+(x1-x0)*m,y+H/2,z0+(z1-z0)*m],r:[0,a,0],rough:.03,b:.05,tint:tint(),chip:.4})}y+=H}};
  const foot=barn?h:.78,l=o.door-wide,r=o.door+wide;
  run(-W,D-t/2,l,D-t/2,foot);run(r,D-t/2,W,D-t/2,foot);run(-W,-D+t/2,W,-D+t/2,foot);run(-W+t/2,-D,-W+t/2,D,foot);run(W-t/2,-D,W-t/2,D,foot);
  if(!barn){
    // Limewash over rubble: never quite flat, dirty at the foot and under the eaves.
    const wall=(x: number,y: number,z: number,a: number,b: number,c: number)=>{k.box(a,b,c,{p:[x,y,z],...flat(wash),b:.05});paint(k,(q,px,py,pz)=>{const s=noise(px*1.3+n*9+pz,py*1.6+pz*1.3);q.multiplyScalar(.80+.30*s);q.lerp(new T.Color(0x8d7354),.55*sstep(1.25,.75,py+.35*s)+.25*sstep(h-.35,h,py))})};
    const y=(foot+h)/2,H=h-foot;
    // windows beside the door, small and high
    const holes=[-1,1].map(e=>e<0?(l-W)/2:(r+W)/2).filter(x=>Math.abs(x)<W-.75&&Math.abs(x-o.door)>1.2);
    const cuts=[-W,...holes.flatMap(x=>[x-.3,x+.3]),W].sort((a,b)=>a-b);
    const front=(x0: number,x1: number)=>{if(x1-x0>.02)wall((x0+x1)/2,y,D-t/2,x1-x0,H,t-.03)};
    for(let i=0;i<cuts.length;i+=2){const a=cuts[i],b=cuts[i+1];if(a<l&&b>r){front(a,l);front(r,b)}else front(a,b)}
    wall(o.door,(tall+h)/2+.03,D-t/2,2*wide,h-tall-.02,t-.03);
    for(const x of holes){wall(x,(foot+1.28)/2,D-t/2,.6,1.28-foot,t-.03);wall(x,(1.86+h)/2,D-t/2,.6,h-1.86,t-.03);k.box(.62,.62,.05,{p:[x,1.57,D-t+.02],...flat(0x0b0706)});
      k.box(.74,.09,.16,{p:[x,1.27,D+.01],...wood(DARK)});k.box(.74,.09,.12,{p:[x,1.88,D-.01],...wood(DARK)});
      for(const e of[-1,1])k.box(.30,.60,.035,{p:[x+e*.45,1.57,D+.07],r:[0,e*-.28,0],...wood(n%2?0x3f5a58:0x5d4a30)});k.bar([x,1.28,D-.10],[x,1.86,D-.10],.018,wood(DARK),5)}
    wall(0,y,-D+t/2,w,H,t-.03);for(const e of[-1,1])wall(e*(W-t/2),y,0,t-.03,H,d-t);
    for(const e of[-1,1]){const g=new T.BufferGeometry();const X=e*(W-.03),I=e*(W-t+.02);// the gables
      g.setAttribute('position',new T.Float32BufferAttribute([X,h-.02,-D,X,h-.02,D,X,h+rise,0,I,h-.02,-D,I,h-.02,D,I,h+rise,0],3));g.setIndex(e>0?[0,2,1,3,4,5]:[0,1,2,3,5,4]);g.computeVertexNormals();k.add(g,flat(wash))}
  }else for(const e of[-1,1])for(let i=0;i<9;i++){const z=-D+d*(i+.5)/9,H=rise*(1-Math.abs(z)/D);k.box(.06,H+.06,d/9-.015,{p:[e*(W-.12),h+H/2,z],...wood([WOOD,PALE,DARK][i%3])})}
  // the door: threshold, frame, a leaf folded back against the wall and what glows inside
  k.box(2*wide+.3,.12,.62,{p:[o.door,.02,D+.02],...wood(0x8c8578,{w:.16}),b:.03});for(const e of[-1,1])k.box(.13,tall+.05,.20,{p:[o.door+e*(wide+.02),tall/2,D-.02],...wood(DARK)});k.box(2*wide+.5,.17,.26,{p:[o.door,tall+.06,D-.01],...wood(WOOD)});
  const side=o.door>0?-1:1,hinge=o.door+side*(wide+.02);
  for(let i=0;i<5;i++)k.box(.225,tall-.08,.045,{p:[hinge+side*(.13+i*.232),tall/2+.02,D+.09+.012*(i%2)],r:[0,side*-.09,0],...wood([WOOD,PALE,WOOD,DARK,PALE][i])});for(const y of[.45,1.5])k.box(1.12,.10,.03,{p:[hinge+side*.6,y,D+.145],r:[0,side*-.09,0],...wood(DARK)});
  k.box(w-.9,.05,d-.9,{p:[0,.03,0],...flat(0x2b1d13)});k.box(w-.86,h-.1,.05,{p:[0,h/2,-D+t+.05],...flat(0x1b110b)});for(const e of[-1,1])k.box(.05,h-.1,d-.9,{p:[e*(W-t-.05),h/2,0],...flat(0x1b110b)});
  if(!barn){k.box(.95,.5,.5,{p:[o.door+.1,.28,-D+.85],...flat(0x4a3a2e)});k.box(.62,.22,.1,{p:[o.door+.1,.62,-D+1.02],c:0xff7a26,e:2.4,m:0,ro:1,w:0});k.box(1.5,1.5,.02,{p:[o.door+.1,1.05,-D+.52],c:0xa2481a,e:.42,m:0,ro:1,w:0})}
  // roof: boards, then tiles laid in rows, a few slipped or paler than the rest. The barn is thatched.
  const L=Math.hypot(D+eave,rise*(D+eave)/D),pitch=Math.atan2(rise,D),ridge=h+rise+.10,X=W+.34;
  for(const e of[-1,1]){const mid=(D+eave)/2,yy=ridge-(D+eave)*Math.tan(pitch)/2;k.box(2*X,.07,L,{p:[0,yy-.06,e*mid],r:[e*pitch,0,0],...wood(WOOD)});
    for(let i=0;i<=6;i++)k.box(.10,.12,L+.10,{p:[-X+.12+i*(2*X-.24)/6,yy-.14,e*mid],r:[e*pitch,0,0],...wood(DARK)});
    if(barn){const rows=7;for(let j=0;j<rows;j++){const q=(j+.5)/rows,g=sheet((u,v)=>{const x=(u*2-1)*(X+.08),s=L*(q-.72/rows+v*1.5/rows),z=s*Math.cos(pitch),lump=.05*noise(x*4+j*3,v*5)+.04*noise(x*13,j+v*9);return[x,ridge-s*Math.sin(pitch)+.05+(1-v)*.02+.10*v+lump-(v>.95?.09*noise(x*19,j):0),e*z]},46,5,e<0);k.add(g,{c:[0x8f7c50,0x7d6a44,0x9a8858][j%3],m:0,ro:1,w:.09,axis:[0,-Math.sin(pitch),e*Math.cos(pitch)]})}continue}
    const cols=Math.round(2*X/.31),rows=5;for(let i=0;i<=cols;i++)for(let j=0;j<rows;j++){const x=-X+i*2*X/cols,q=(j+.5)/rows,s=L*q,c=new T.Color([0x7e4632,0x8a5440,0x6d3d2d,0x966349,0x7a5140][(lr()*5)|0]).multiplyScalar(lr(.82,1.08)),slip=lr()<.05?lr(.04,.12):0;
      const g=new T.CylinderGeometry(.105,.125,L/rows+.07,LIGHT?3:6,1,true,-1.5708,3.1416);g.rotateX(-1.5708);if(e<0)g.rotateY(3.1416);// a half round, open side down, narrow end up the roof
      k.add(g,{p:[x+slip*.4,ridge-s*Math.sin(pitch)-.005+(rows-j)*.004,e*(s*Math.cos(pitch)+slip)],r:[e*pitch,0,0],c:c.getHex(),m:0,ro:.9,w:.02})}
    k.box(2*X,.045,L,{p:[0,yy-.005,e*mid],r:[e*pitch,0,0],...flat(0x5d3527)})}
  if(!barn)for(let i=0;i<Math.round(2*X/.42);i++){const g=new T.CylinderGeometry(.13,.15,.47,LIGHT?4:8,1,true,0,3.1416);g.rotateZ(1.5708);g.rotateX(0);k.add(g,{p:[-X+.21+i*.42,ridge+.02,0],r:[0,0,0],...flat([0x82503a,0x744432,0x8c5c46][i%3])})}
  else k.cyl(.17,.17,2*X+.1,{p:[0,ridge+.10,0],r:[0,0,1.5708],c:0x8c7446,m:0,ro:1,w:.09},9);
  // the smoke hole: a short clay pipe on the ridge
  if(!barn){k.cyl(.17,.20,.62,{p:[-o.door*.9,ridge+.26,-.25],...flat(0x8d5236)},12);k.cyl(.13,.13,.63,{p:[-o.door*.9,ridge+.27,-.25],...flat(0x140e0b)},10)}
  put(k,o.x,o.z,o.ry);
  // What people and bolts meet. Bolts see the walls as upright posts and the roof as a few thicker ones.
  const y0=height(o.x,o.z),crew=o.kind==='crew',box=(u: number,v: number,hx: number,hz: number)=>{const [x,z]=at(o,u,v);solid({x,z,hx,hz,ry:o.ry,hood:crew})};
  box((l-W)/2,D-t/2,(l+W)/2,t/2);box((r+W)/2,D-t/2,(W-r)/2,t/2);box(0,-D+t/2,W,t/2);for(const e of[-1,1])box(e*(W-t/2),0,t/2,D);
  const post=(u: number,v: number,R: number,top: number,low=-1)=>{const [x,z]=at(o,u,v);COL.push({stone:true,x,z,r:R,y0:y0+low,y1:y0+top})};
  for(let u=-W+.25;u<W;u+=.42){post(u,-D+.24,.26,h+.1);if(u<l||u>r)post(u,D-.24,.26,h+.1)}
  for(let v=-D+.6;v<D-.4;v+=.42)for(const e of[-1,1])post(e*(W-.24),v,.26,h+.2);
  for(let u=-W+.5;u<W;u+=.7)post(u,0,.62,h+rise+.35,h-.2);
  OBST.push({x:o.x,z:o.z,r:Math.hypot(W,D)*.86})
}

// ---------- the square ----------
// Everything here is placed from the middle of the village, like the wagons in the desert.
function square(k: Timber,g: (x: number,z: number)=>number){
  const box=(x: number,z: number,hx: number,hz: number,ry=0,top=1)=>solid({x:STATION.x+x,z:STATION.z+z,hx,hz,ry,top}),disc=(x: number,z: number,r: number,top=1)=>solid({x:STATION.x+x,z:STATION.z+z,r,top});
  const jug=(x: number,z: number,s=1)=>amphora(k,x,g(x,z)-.06,z,s,[lr(-.08,.08),lr(0,6),lr(-.08,.08)]);
  // the well: a round kerb, a windlass on two posts and a bucket
  {const x=-.2,z=4.6,y=g(x,z);disc(x,z,.95,1.1);for(let j=0;j<3;j++)for(let i=0;i<13;i++){const a=(i+(j&1)*.5)/13*6.283;block(k,.40,.27,.26,{p:[x+Math.cos(a)*.78,y+.12+j*.26,z+Math.sin(a)*.78],r:[0,1.5708-a,0],c:GREY[(i+j)%5].getHex()})}
   k.cyl(.66,.66,.05,{p:[x,y+.36,z],...flat(0x0d1412)},20);for(const e of[-1,1])k.bar([x+e*.88,y-.1,z],[x+e*.80,y+1.95,z],.062,wood(WOOD),8);k.bar([x-.95,y+1.72,z],[x+.95,y+1.72,z],.05,wood(DARK),8);k.cyl(.10,.10,.7,{p:[x,y+1.72,z],r:[0,0,1.5708],...wood(PALE)},10);
   coil(k,[x-.2,y+1.72,z],[x+.2,y+1.72,z],.115,.014,9);k.bar([x+.1,y+1.62,z],[x+.1,y+1.12,z],.013,{c:0xc7a878,m:0,w:.115},5);k.cyl(.17,.13,.28,{p:[x+.1,y+.98,z],...wood(PALE)},12);k.tor(.165,.012,{p:[x+.1,y+1.05,z],r:[1.5708,0,0],c:0x4b4744,m:.6,w:.6},14);k.bar([x+.95,y+1.72,z],[x+1.05,y+1.42,z],.022,wood(DARK),6)}
  // the bread oven beside the bakery: a clay dome on a stone bench, its mouth lit
  {const x=-13.9+3.2,z=7.7,y=g(x,z);disc(x,z,1.05,1.6);for(let i=0;i<14;i++){const a=i/14*6.283;block(k,.5,.62,.4,{p:[x+Math.cos(a)*.86,y+.26,z+Math.sin(a)*.86],r:[0,1.5708-a,0],c:GREY[i%5].getHex()})}
   k.cyl(1.02,1.02,.1,{p:[x,y+.62,z],...flat(0x8f8778)},22);k.add(new T.SphereGeometry(.86,22,9,0,6.283,0,1.5708),{p:[x,y+.64,z],s:[1,.92,1],...flat(0xb07850)});paint(k,(c,px,py,pz)=>c.multiplyScalar(.72+.42*noise(px*4,pz*4+py*3)));
   k.box(.52,.42,.16,{p:[x+.1,y+.86,z+.80],...flat(0x120a07)});k.box(.40,.16,.04,{p:[x+.1,y+.76,z+.885],c:0xff7a26,e:2.2,m:0,ro:1,w:0});k.tor(.29,.055,{p:[x+.1,y+.86,z+.82],...flat(0x9a6340)},16,3.1416);k.cyl(.11,.13,.34,{p:[x-.1,y+1.52,z-.2],...flat(0x8d5236)},10);
   // a board of loaves cooling
   const bx=x+2.1,bz=z+.35,by=g(bx,bz);box(bx,bz,.75,.34,0,.8);for(const e of[-1,1])for(const f of[-1,1])k.bar([bx+e*.62,by-.05,bz+f*.22],[bx+e*.55,by+.72,bz+f*.18],.03,wood(DARK),6);k.box(1.5,.05,.62,{p:[bx,by+.74,bz],...wood(PALE)});
   for(let i=0;i<8;i++)k.ball(.125,{p:[bx-.54+(i%4)*.36,by+.80,bz-.14+(i>>2)*.29],s:[1,.55,1],...flat([0xb9803f,0xa66c32,0xc4914f][i%3])},12)}
  // the market stall under a striped awning
  {const x=8.4-1.6,z=6.4,y=g(x,z);box(x,z,1.35,.5,-.1,1);k.box(2.7,.07,1.0,{p:[x,y+.86,z],r:[0,-.1,0],...wood(PALE)});for(const e of[-1,1])for(const f of[-1,1])k.bar([x+e*1.28,y-.1,z+f*.52-.1*e*.6],[x+e*1.28,y+(f<0?2.35:2.0),z+f*.62-.1*e*.6],.042,wood(WOOD),7);k.box(2.6,.62,.05,{p:[x,y+.5,z+.45],r:[0,-.1,0],...wood(DARK)});
   k.add(sheet((u,v)=>[x+(u-.5)*3.1,y+2.42-.42*v-.14*Math.sin(u*3.14)*Math.sin(v*3.14)+.02*Math.sin(u*40),z-.78+v*1.7-(u-.5)*.3],30,12,true),{c:0xffffff,m:0,ro:1,w:.121});paint(k,(c,px)=>c.set(Math.floor((px+40)/.36)&1?0xb6452f:0xdccaa4));
   k.add(sheet((u,v)=>[x+(u-.5)*3.1,y+2.40-.42*v-.14*Math.sin(u*3.14)*Math.sin(v*3.14)+.02*Math.sin(u*40),z-.78+v*1.7-(u-.5)*.3],30,12),{c:0x9c7a58,m:0,ro:1,w:.121});
   for(let b=0;b<4;b++){const bx=x-.95+b*.63,bz=z-.02-b*.02;k.cyl(.25,.19,.20,{p:[bx,y+.99,bz],c:0x9a7f4c,m:0,ro:1,w:.09},14);for(let i=0;i<11;i++){const a=i*2.4,r=.055*Math.sqrt(i);k.ball(.055,{p:[bx+Math.cos(a)*r,y+1.10+.02*(i%3),bz+Math.sin(a)*r],...flat([0xa8371f,0x7f9237,0xc98a2b,0x5b2f45][b])},7)}}}
  // a cart of grain sacks standing on the road, with its shafts down
  {const x=.2,z=-1.3,y=g(x,z);box(x,z,1.0,1.75,.25,1.5);const q=(u: number,v: number)=>[x+u*Math.cos(.25)+v*Math.sin(.25),z+v*Math.cos(.25)-u*Math.sin(.25)];
   for(let i=0;i<6;i++){const [a,b]=q(-.75+i*.3,0);k.box(.285,.06,2.9,{p:[a,y+.82,b],r:[0,.25,0],...wood([WOOD,PALE,DARK][i%3])})}for(const e of[-1,1]){const [a,b]=q(e*.88,0);for(let j=0;j<2;j++)k.box(.05,.22,2.9,{p:[a,y+1.0+j*.25,b],r:[0,.25,0],...wood(j?PALE:WOOD)});const [c,d]=q(e*.62,-2.4),[f,h]=q(e*.7,-1.3);k.bar([f,y+.78,h],[c,y+.12,d],.05,wood(DARK),7)}
   const before=k.g.length;for(const e of[-1,1])wheel(k,e*1.03,.62,.1,{});const m=new T.Matrix4().makeRotationY(.25).setPosition(x,y,z);for(const w of k.g.slice(before))w.applyMatrix4(m);
   for(let i=0;i<9;i++){const [a,b]=q(-.5+(i%3)*.5,-.95+(i/3|0)*.85);k.ball(.34,{p:[a,y+1.06+(i%2)*.05,b],s:[.78,.72,1.15],r:[0,.25+lr(-.3,.3),0],c:[0xc2ab7e,0xb49b6b,0xcdb98f][i%3],m:0,ro:1,w:.12},14)}for(let i=0;i<4;i++){const [a,b]=q(-.27+(i%2)*.52,-.5+(i>>1)*.85);k.ball(.33,{p:[a,y+1.45,b],s:[.78,.68,1.1],r:[0,lr(0,1),0],c:0xbda578,m:0,ro:1,w:.12},14)}
   for(const v of[-.9,0,.9]){const [a,b]=q(0,v);COL.push({x:STATION.x+a,z:STATION.z+b,r:.95,y0:STATION.y,y1:STATION.y+2.0})}}
  // jars, crates and a stack of firewood along the walls
  for(const [x,z] of [[14.5,6.7],[15,6.4],[-13.9,1.0],[3.6,-4.6],[4.1,-4.3],[4.3,-4.9]]){jug(x,z,lr(.85,1.05));disc(x,z,.2,.9)}
  for(const [x,z,s] of [[-4.4,-4.3,1],[-3.7,-4.5,.8],[-4.1,-4.35,.7],[12.2,7.2,.9],[16.9,.3,1]]){const h=.52*s;crate(k,.72*s,h,.6*s,[x,g(x,z)+(s===.7?.78:h/2),z],lr(0,3),lr(0,5)|0);if(s!==.7)disc(x,z,.42*s,h)}
  {const x=-6.4,z=8.9,y=g(x,z);box(x,z,1.05,.45,.1,1);for(let j=0;j<5;j++)for(let i=0;i<9-j;i++){const u=-.9+i*.21+j*.105;k.cyl(.10,.095,.8,{p:[x+u,y+.09+j*.17,z+lr(-.04,.04)],r:[1.5708,0,0],...wood([WOOD,PALE,DARK][(i+j)%3])},7)}
   const bx=x-2.4,bz=z+1.1,b=g(bx,bz);k.cyl(.30,.34,.55,{p:[bx,b+.24,bz],...wood(PALE)},12);disc(bx,bz,.34,.6);for(let i=0;i<7;i++){const a=i*2.1,r=.6+lr(0,.5);k.box(.12,.09,.42,{p:[bx+Math.cos(a)*r,b+.05,bz+Math.sin(a)*r],r:[0,a*2,0],...wood(PALE)})}}
  // hurdles across the road side of the village, with gaps to run through
  for(let i=0;i<13;i++){const a=-2.86+i*.215;if(i===3||i===6||i===7||i===10)continue;const x=Math.cos(a)*8.05,z=Math.sin(a)*8.05,y=g(x,z),ry=-a-1.5708+lr(-.08,.08),c=Math.cos(ry),s=Math.sin(ry),p=(u: number,v: number,h: number)=>[x+u*c+v*s,y+h,z+v*c-u*s];
    box(x,z,.82,.13,ry,1);for(let j=0;j<6;j++){const u=-.75+j*.3;k.bar(p(u,0,-.25),p(u+lr(-.03,.03),lr(-.04,.04),1.12+lr(-.08,.12)),.030,wood(DARK,{r2:.02}),6)}
    for(let j=0;j<9;j++)k.tube(Array.from({length:7},(_,q)=>p(-.82+q*.273,(q+j&1?1:-1)*.045,.10+j*.105+lr(-.015,.015))),.024,wood([PALE,WOOD,0x7a5a3a][j%3]),12);
    COL.push({x:STATION.x+x,z:STATION.z+z,r:.5,y0:STATION.y-.5,y1:STATION.y+1.05})}
  // the lines and swing-poles that carry the kitchenware
  for(const[a,b,h]of RIG.lines){for(const q of[a,b])k.bar([q[0],g(...q)-.4,q[1]],[q[0],h+.25,q[1]],.07,wood(WOOD,{r2:.05}),9);cord(k,[[a[0],h,a[1]],[(a[0]+b[0])/2,h-.12,(a[1]+b[1])/2],[b[0],h,b[1]]],.018,{c:0xc7a878},20,6)}
  for(const[x,z,h,d]of RIG.arms){k.bar([x,g(x,z)-.4,z],[x,h+.3,z],.10,wood(WOOD,{r2:.07}),10);k.bar([x,h,z],[x+d*2.4,h+.15,z],.06,wood(DARK),8);k.bar([x,h-1.1,z],[x+d*1.1,h+.05,z],.045,wood(DARK),8);coil(k,[x,h-.10,z],[x,h+.10,z],.10,.017,6)}
  for(const [x,z] of [...RIG.lines.flatMap(([a,b])=>[a,b]),...RIG.arms])disc(x,z,.2,9);
  // washing between the bakery and the house of the crews
  {const a=[-12.4,3.0],b=[-16.1,1.2];for(const [x,z] of[a,b]){k.bar([x,g(x,z)-.3,z],[x,g(x,z)+2.1,z],.045,wood(WOOD),7);disc(x,z,.12,2)}const y=g(a[0],a[1])+2.0,line=(u: number)=>[a[0]+(b[0]-a[0])*u,y-.16*Math.sin(u*3.14),a[1]+(b[1]-a[1])*u];cord(k,[0,.25,.5,.75,1].map(line),.010,{},20,4);
   [0xd8cbb0,0x8c4a3a,0xcbbd9c,0x5a6c72].forEach((c,i)=>{const u0=.10+i*.215,f=(flip: boolean)=>k.add(sheet((u,v)=>{const q=line(u0+u*.17);return[q[0]+.03*Math.sin(u*9+i)*v,q[1]-v*(.62+.2*(i%2)),q[2]+.05*Math.sin(u*7+i*2)*v]},8,6,flip),{c,m:0,ro:1,w:.12});f(true);f(false)})}
}
// Fields and folds around the houses: fences, a kitchen garden, haystacks.
function farm(put: Put,M: Masonry,stand: Stand){
  const fence=(pts: number[][])=>{for(let i=1;i<pts.length;i++){const [a,b]=pts[i-1],[c,d]=pts[i],L=Math.hypot(c-a,d-b),ry=-Math.atan2(d-b,c-a),k=new Timber(),x=(a+c)/2,z=(b+d)/2,y0=height(x,z),y=(u: number)=>height(x+u*Math.cos(ry),z-u*Math.sin(ry))-y0;
    for(let j=0;j<=L/1.6;j++){const u=-L/2+j*1.6;k.bar([u,y(u)-.3,0],[u+lr(-.03,.03),y(u)+1.05,lr(-.03,.03)],.045,wood(DARK),6)}for(const h of[.4,.82])k.bar([-L/2,y(-L/2)+h,.05],[L/2,y(L/2)+h+lr(-.05,.05),.05],.034,wood(PALE),6);put(k,x,z,ry);solid({x,z,hx:L/2,hz:.09,ry,top:1})}};
  // the kitchen garden in front of the storehouse
  {const X=13.6,Z=-51.4;for(let r=0;r<5;r++){const k=new Timber();for(let i=0;i<13;i++){const u=-2.6+i*.43,h=lr(.14,.26);k.add(new T.IcosahedronGeometry(h,1),{p:[u+lr(-.05,.05),h*.55,0],s:[1.15,.9,1.15],...flat([0x4c6a2c,0x5f7c34,0x3f5a2b,0x7d8a3c][(i+r*2)%4])})}k.add(new T.CylinderGeometry(.24,.34,5.7,6,1),{p:[0,-.12,0],r:[0,0,1.5708],...flat(0x5a4029)});put(k,X,Z-1.7+r*.78,-.05)}
   fence([[X-3.4,Z-2.3],[X-3.4,Z+2.1],[X+3.4,Z+1.8]]);fence([[X+3.4,Z+1.8],[X+3.4,Z-2.6]])}
  // the goats' fold on the west meadow
  fence([[-44.5,-73.5],[-38.6,-70.8],[-35.4,-74.6]]);fence([[-37.6,-80.4],[-43.6,-81],[-46.4,-77.4],[-44.5,-73.5]]);
  const stack=(x: number,z: number,s: number)=>{const k=new Timber();k.bar([0,0,0],[0,2.9*s,0],.05,wood(DARK),6);const g=new T.SphereGeometry(1,26,14),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i),n=1+.10*(noise(a*4+x,c*4+b*3)-.5)+.05*(noise(a*15,c*15+b*9)-.5);p.setXYZ(i,a*n*(b>0?1-.35*b:1),b*n*(b>0?1.35:.5),c*n*(b>0?1-.35*b:1))}g.computeVertexNormals();k.add(g,{p:[0,.55*s,0],s:[1.25*s,1.45*s,1.25*s],c:0x9c8850,m:0,ro:1,w:.09,axis:[0,1,0]});put(k,x,z,lr(0,6));solid({x,z,r:1.15*s,top:2*s});OBST.push({x,z,r:1.2*s});COL.push({x,z,r:1.05*s,y0:height(x,z)-1,y1:height(x,z)+2.1*s})};
  stack(39.6,-58.6,1);stack(41.4,-61.8,.85);stack(-39,-64.2,.9);
  // a little shrine where the road leaves the village
  {const x=9.6,z=-78.6,y=height(x,z);stand(x,z,-.4);M.box(1.15,.28,.95,{p:[0,.06,0],tint:GREY[2],rough:.03});M.box(.86,1.0,.66,{p:[0,.70,0],tint:GREY[0],rough:.02});M.box(1.02,.16,.82,{p:[0,1.28,0],tint:GREY[2],rough:.02});M.drum(.2,.17,.34,{p:[0,1.36,0],rows:2,tint:GREY[3]});solid({x,z,r:.7,rock:1,top:1.6});COL.push({stone:true,x,z,r:.55,y0:y-.5,y1:y+1.5})}
}

// A Roman bridge whose middle has gone into the stream. What is left cannot be crossed.
function bridge(M: Masonry){
  const [X,Z,ry]=BRIDGE,y=.03,R=2.9,B=2.05,tint=()=>GREY[lr(0,5)|0].clone().multiplyScalar(lr(.85,1.08));
  M.m.makeRotationY(ry+1.5708).setPosition(X,y,Z);// local x runs along the road, z across it
  const deck=(s: number)=>Math.max(.25,3.5-.024*s*s),STAY=[4,3];
  for(const e of[-1,1]){
    // Abutment and ramp: coursed faces, and a paved top that follows the slope.
    const block=(s0: number,s1: number,y0: number,top0: number,top1: number,z0: number,z1: number,o={})=>M.hexa([0,1,2,3,4,5,6,7].map(i=>{const s=(i&1)!==(e<0?1:0)?s1:s0;return[e*s,i&2?(s===s1?top1:top0):y0,i&4?z1:z0]}),{vis:63,tint:tint(),b:.035,out:.02,ero:.05,stain:.3,floor:0,...o});
    for(let h=-.7,r=0;h<3.4;r++){const H=r%3?.40:.48;for(let s=3.75+(r&1?-.3:0);s<12.6;s+=.86){const s0=Math.max(3.75,s),s1=s+.85,t=deck(s0)-.16,u=deck(s1)-.16;if(h>Math.min(t,u)-.12)continue;for(let f=0;f<4;f++)if(f===0||f===3||s0<4.4)block(s0,s1-.012,h,Math.min(h+H-.012,t),Math.min(h+H-.012,u),-B+f*B/2,-B+(f+1)*B/2-.012)}h+=H}
    for(let s=3.75,n=0;s<12.8;s+=.62,n++)for(let b=0;b<5;b++)block(s,s+.605,Math.min(deck(s),deck(s+.6))-.34,deck(s),deck(s+.6),-B+b*2*B/5,-B+(b+1)*2*B/5-.015,{out:.012});
    // what still springs from it towards the middle
    const n=11,stay=STAY[e<0?0:1];for(let j=0;j<stay;j++)for(let b=0;b<4;b++){if(j===stay-1&&lr()<.4)continue;const t0=j/n*Math.PI,t1=(j+1)/n*Math.PI,z0=-B+b*B/2,q=(t: number,r: number,z: number)=>[e*(.95+Math.cos(t)*r),-.35+Math.sin(t)*r,z];
      M.hexa([0,1,2,3,4,5,6,7].map(i=>q((i&1)!==(e<0?1:0)?t0:t1,i&2?R+.6:R,z0+(i>>2)*(B/2-.015))),{vis:63,tint:tint(),b:.035,ero:.05,stain:.3,floor:0});
      const rr=R+.6,x0=.95+Math.cos(t0)*rr,x1=.95+Math.cos(t1)*rr,yy=-.35+Math.sin(t0)*rr,top=deck(Math.abs(x0+x1)/2)-(j===stay-1?lr(.3,.9):0);if(x1<3.55&&top-yy>.25&&(b===0||b===3||j<stay-1))block(x1,Math.min(x0,3.75),yy-.12,top,top,z0,z0+B/2-.015)}
    // parapets, with gaps
    for(const f of[-1,1])for(let s=e<0?2.2:3;s<12.6;s+=.95)if(lr()>.14){const y0=Math.min(deck(s),deck(s+.94))-.06,z=f*(B-.17);block(s,s+.93,y0,deck(s)+.52,deck(s+.94)+.52,z-.17,z+.17,{b:.05,ero:.1,stain:.5})}
    const mid=e*8.1,c=Math.cos(ry+1.5708),s=Math.sin(ry+1.5708);solid({x:X+mid*c,z:Z-mid*s,hx:4.8,hz:B+.15,ry:ry+1.5708,top:3.2});
    for(let q=3.4;q<12.6;q+=1.25)for(const f of[-1,1]){const u=e*q,v=f*1.1;COL.push({stone:true,x:X+u*c+v*s,z:Z+v*c-u*s,r:1.0,y0:y-1,y1:y+deck(q)+.5})}
    OBST.push({x:X+mid*c,z:Z-mid*s,r:4.2})
  }
  // the fallen crown, lying in the water
  for(let i=0;i<17;i++){const u=lr(-3,3),v=lr(-3.4,3.4),w=lr(.5,1.1),h=lr(.35,.6),d=lr(.45,.8);M.box(w,h,d,{p:[u,-.12+lr(0,.22),v],r:[lr(-.5,.5),lr(0,3),lr(-.5,.5)],rough:.06,b:.07,tint:tint(),floor:0})}
  M.m.identity()
}

// ---------- trees ----------
// A fir built from photographed boughs: whorls of long cards that bend down at the tip, a second one tilted against
// each so the crown has depth from every side.
export function fir(tiers: number,boughs: number,segs: number,pair: boolean){
  const P: number[]=[],N: number[]=[],C: number[]=[],W: number[]=[],UV: number[]=[],I: number[]=[],H=9.2,put=(p: number[],n: number[],s: number,w: number,u: number,v: number)=>{P.push(...p);N.push(...n);C.push(s,s,s);W.push(w);UV.push(u,v);return P.length/3-1};
  for(let j=0;j<=4;j++){const y=-.5+j/4*H*.95,r=.20*(1-j/4.5),n=7;for(let i=0;i<=n;i++){const a=i/n*6.283;put([Math.cos(a)*r,y,Math.sin(a)*r],[Math.cos(a),.1,Math.sin(a)],lr(.55,.8),0,.012+.05*(i%2),.665+.002*j)}if(j)for(let i=0;i<n;i++){const a=(j-1)*(n+1)+i,b=a+n+1;I.push(a,b,a+1,a+1,b,b+1)}}
  for(let t=0;t<tiers;t++){const q=t/(tiers-1),y=.85+(H-1.05)*q**.93,reach=(1-q)**.78*2.55+.34,m=Math.max(4,Math.round(boughs*(1-.45*q)));
    for(let b=0;b<m;b++){const a=(b+(t%2)*.5+lr(-.18,.18))/m*6.283,l=reach*lr(.78,1.14),ca=Math.cos(a),sa=Math.sin(a),rise=lerpN(.02,.75,q**2)*l,drop=l*(.52-.42*q)*lr(.8,1.2),wide=l*lr(.22,.28)+.10,shade=lr(.72,1.05)*(.72+.34*q);
      for(const tilt of pair?[-.42,.55]:[lr(-.3,.3)]){const c=Math.cos(tilt),s=Math.sin(tilt),first=P.length/3;
        for(let i=0;i<=segs;i++){const u=i/segs,x=l*u,h=y+rise*u-drop*u*u;for(const e of[-1,1]){const side=e*wide*c,lift=e*wide*s;put([ca*x-sa*side,h+lift,sa*x+ca*side],[ca*.9-sa*e*.3,.62,sa*.9+ca*e*.3],shade*(.50+.56*u),u*u*.7,.008+.985*u,e>0?.985:.36)}}
        for(let i=0;i<segs;i++){const k=first+i*2;I.push(k,k+2,k+1,k+1,k+2,k+3)}}}}
  // the leader at the top
  {const k=P.length/3;for(const f of[0,1]){const x=f?.30:0,z=f?0:.30;for(const [e,h,u] of[[-1,H-.95,.55],[1,H-.95,.55],[-1,H+.35,.99],[1,H+.35,.99]])put([x*e,h,z*e],[x*e,.8,z*e],.95,.5,u,e>0?.93:.42)}for(const o of[0,4])I.push(k+o,k+o+2,k+o+1,k+o+1,k+o+2,k+o+3)}
  return cards(P,N,C,W,UV,I)}
const lerpN=(a: number,b: number,t: number)=>a+(b-a)*t;
export const cards=(P: number[],N: number[],C: number[],W: number[],UV: number[],I: number[])=>{const g=new T.BufferGeometry();for(const[k,a,n]of[['position',P,3],['normal',N,3],['color',C,3],['aW',W,1],['uv',UV,2]] as [string,number[],number][])g.setAttribute(k,new T.Float32BufferAttribute(a,n));g.setIndex(I);return g};
// A clump of real grass on three crossed cards. kind picks one of the four in the picture.
export function clump(kind: number){const P: number[]=[],N: number[]=[],C: number[]=[],W: number[]=[],UV: number[]=[],I: number[]=[];
  for(let i=0;i<3;i++){const a=i*1.047+.3,x=Math.cos(a)*.52,z=Math.sin(a)*.52,k=P.length/3,o=.06*(i-1);for(const [e,h] of[[-1,0],[1,0],[-1,1],[1,1]]){P.push(x*e-z*o,h*.95-.05,z*e+x*o);N.push(z*.3,.95,-x*.3);const s=h?1.05:.55;C.push(s,s,s);W.push(h*.8);UV.push((kind+.5+e*.47)/4,h*.32+.004)}I.push(k,k+1,k+2,k+2,k+1,k+3)}
  return cards(P,N,C,W,UV,I)}
// A pine: a bare lower trunk, then whorls of drooping boughs, each a few overlapping cards of needles.
export function pine(tiers: number,boughs: number,fine: boolean){
  const L=new Leaves(),bark=[0x5a4231,0x6e5140,0x49352a].map(c=>new T.Color(c)),dark=new T.Color(0x24391f),fresh=new T.Color(0x56713a),c=new T.Color(),H=9,seg=fine?7:4;
  for(let j=0;j<=4;j++){const y=-.4+j/4*(H*.92),r=.21*(1-j/4.6);for(let i=0;i<seg;i++){const a=i/seg*6.283;L.v([Math.cos(a)*r,y,Math.sin(a)*r],[Math.cos(a),.1,Math.sin(a)],bark[(i+j)%3],lr(.7,1.1))}if(j)for(let i=0;i<seg;i++){const a=(j-1)*seg+i,b=(j-1)*seg+(i+1)%seg;L.I.push(a,a+seg,b,b,a+seg,b+seg)}}
  for(let t=0;t<tiers;t++){const q=t/(tiers-1),y=1.5+q*(H-1.75),reach=(1-q)**.82*2.25+.16;
    for(let b=0;b<boughs;b++){const a=(b+(t%2)*.5)/boughs*6.283+lr(-.16,.16),l=reach*lr(.82,1.12),ca=Math.cos(a),sa=Math.sin(a),drop=l*(.34-.30*q)+.05,w=fine?.13+.135*l:(.30+.24*l)*1.35,n=[ca*.55,.8,sa*.55];
      // spine of three points, cards to both sides that hang a little
      const P=(u: number,s: number,h=0)=>[ca*l*u-sa*w*s*(1-.55*u),y-drop*u*u-Math.abs(s)*.13*l*.5+h,sa*l*u+ca*w*s*(1-.55*u)],sh=lr(.72,1.1);
      const v=(p: number[],k: number,s: number,u: number)=>L.v(p,n,c.copy(dark).lerp(fresh,clamp(k+lr(-.12,.12))),s*sh,u*u*.7);
      if(fine){const m=6;let last: number[]=[];for(let i=0;i<=m;i++){const u=i/m,jag=i&1?1.45:.55,row=[v(P(u,-jag),.35+.5*u,.55+.35*u,u),v(P(u*.98,0,.10),.15+.45*u,.42+.5*u,u),v(P(u,jag),.35+.5*u,.55+.35*u,u)];if(last.length)for(const s of[0,1])L.I.push(last[s],row[s],last[s+1],last[s+1],row[s],row[s+1]);last=row}
        const e=v(P(1.13,0,-.02),.9,1,1);L.I.push(last[0],e,last[1],last[1],e,last[2])}
      else{const o=v(P(.05,0,.08),.15,.45,0),x=v(P(.62,-1),.55,.72,.6),z=v(P(.62,1),.55,.72,.6),e=v(P(1.05,0),.85,.95,1);L.I.push(o,x,e,o,e,z)}}}
  tip(L,[0,H-.55,0],[0,H+.25,0]);return L.geometry()}
const tip=(L: Leaves,a: number[],b: number[])=>{const c=new T.Color(0x4c6836),o=[0,1,2].map(i=>L.v([Math.cos(i*2.09)*.13,a[1],Math.sin(i*2.09)*.13],[Math.cos(i*2.09),.5,Math.sin(i*2.09)],c,.8,.5)),t=L.v(b,[0,1,0],c,1,.6);for(let i=0;i<3;i++)L.I.push(o[i],t,o[(i+1)%3])};

export function buildVillage(scene: T.Scene,contacts: {convoy:(x: number,z: number,yaw: number,ox?: boolean)=>void},part?: Part): Built{
  const out={cover:[],solid:[]} as unknown as Built,mat=skin('rock') as T.MeshStandardMaterial,{vast,near}=part?{} as Partial<ReturnType<typeof layGround>>:layGround(scene,mat,out);
  const loose=LIGHT?ground(true):mat,d=new T.Object3D(),S=STATION,drifts=new Drifts();S.y=height(S.x,S.z);
  const steep=(x: number,z: number)=>Math.hypot(height(x+.6,z)-height(x-.6,z),height(x,z+.6)-height(x,z-.6))/1.2;
  const inst=(g: T.BufferGeometry,m: T.Material,list: T.Matrix4[],size=120,cast=true)=>{
    if(m===loose&&LIGHT){const n=g.attributes.position.count;g.setAttribute('aOcc',new T.BufferAttribute(new Float32Array(n),1));g.setAttribute('aCl',new T.BufferAttribute(new Float32Array(n*3),3))}
    const patch=new Map<string,T.Matrix4[]>();for(const k of list){const e=k.elements,q=Math.floor(e[12]/size)+','+Math.floor(e[14]/size);(patch.get(q)||patch.set(q,[]).get(q)!).push(k)}
    for(const L of patch.values()){const q=new T.InstancedMesh(g,m,L.length);L.forEach((k,i)=>q.setMatrixAt(i,k));q.castShadow=cast;q.receiveShadow=!LIGHT;q.computeBoundingSphere();q.userData.scatter=true;q.userData.small=!!g.attributes.aW||list.length>1500;scene.add(q)}};
  const scatter=(n: number,f: (c: number)=>false | [x: number,z: number,s: number,sink?: number,flat?: number])=>{const a: T.Matrix4[]=[];for(let t=0;t<n*14&&a.length<n;t++){const p=f(a.length);if(!p)continue;const [x,z,s,sink=0,flat=0]=p;d.position.set(x,height(x,z)-sink,z);d.rotation.set(flat*lr(-.3,.3),lr(0,6.283),flat*lr(-.3,.3));d.scale.set(s*lr(.85,1.2),s*lr(.8,1.15),s*lr(.85,1.2));d.updateMatrix();a.push(d.matrix.clone())}return a};
  // What nothing may grow or lie on.
  // Small groups of firs in the field, besides those that stand where the desert has palms.
  const GROVES=[[-31,-101],[-28.4,-104.5],[35,-95],[38.5,-98],[1,-132],[5,-135.5],[-9.5,-137],[-45,-117],[-47.5,-113],[46,-111],[23,-124],[-20.5,-122],[52,-135]];
  const keep=[...GROVES.map(([x,z])=>[x,z,1.1]),...HOUSES.map(o=>[o.x,o.z,5]),...RUINS.map(([x,z])=>[x,z,3]),...PALMS.map(([x,z])=>[x,z,.9]),[-13,-75,3.4],[15,-74,3.4],[10,-91,3.4],[-27,-67,3.4],[27,-71,3.4],[-13,-98,3.4],[18,-101,3.4],[-11,-116,1.5],[18,-116,1.5],...PERCHES.map(p=>[p.x,p.z,6]),[-41,-76,8],[39.6,-60,4],[BRIDGE[0],BRIDGE[1],9],...[-5.4,5.5,16.4,27.4].map(x=>[x,-225,6]),...Object.values(ORIGINS).flatMap(([a,b])=>[[...a,9],[...b,7]]),...PILES.map(([x,z])=>[x,z,3]),
    ...Array.from({length:17},(_,i)=>[-92+i*9.2,-176-i*1.7,2.6]),...Array.from({length:17},(_,i)=>[-87.4+i*9.2,-179.6-i*1.7,3])];
  const yard=(x: number,z: number)=>Math.hypot((x-3)*.42,z+57)<9.6;
  const open=(x: number,z: number,r: number)=>!onLanes(x,z,r)&&goat(x,z)[0]>2+r&&toSegment(x,z,ORIGINS.east[1],GOAT[0].slice(0,2))>2.5+r&&!yard(x,z)&&keep.every(([a,b,q])=>(a-x)**2+(b-z)**2>(q+r)**2)&&free(x,z,r*.8);

  // ---------- houses and everything of timber ----------
  const still: [T.BufferGeometry,T.Matrix4][]=[],put: Put=(k,x,z,ry=0,dy=0)=>{still.push([LIGHT?simplify(k.done(),.07*COARSE):indexed(k.done()),new T.Matrix4().makeRotationY(ry).setPosition(x,height(x,z)+dy,z)])};
  const M=new Masonry(),stand: Stand=(x,z,ry=0,dy=0)=>M.m.makeRotationY(ry).setPosition(x,height(x,z)+dy,z);
  HOUSES.forEach((o,n)=>house(o,n,M,stand,put));
  {const k=new Timber();square(k,(x,z)=>height(S.x+x,S.z+z)-S.y);put(k,S.x,S.z)}
  OBST.push({x:S.x,z:S.z,r:8.4});
  farm(put,M,stand);bridge(M);

  // ---------- cover in the field ----------
  // field walls half fallen down, a load of logs and broken carts
  RUINS.forEach(([x,z,t],n)=>{const ry=lr(-.35,.35),k=new Timber(),piece=(u: number,v: number,o: Partial<Solid>)=>{solid({x:x+u*Math.cos(ry)+v*Math.sin(ry),z:z+v*Math.cos(ry)-u*Math.sin(ry),...o,ry:ry+(o.ry||0)})};stand(x,z,ry);
    if(t<2){piece(0,0,{hx:2.05,hz:.42,top:1.35});for(let i=0;i<34;i++){const row=i/9|0,u=-1.75+(i%9)*.44+(row%2)*.2;if(row===3&&Math.abs(u)>1||u>1.95)continue;M.box(lr(.38,.56),.36,lr(.55,.78),{p:[u,.13+row*.33,lr(-.05,.05)],r:[lr(-.06,.06),lr(-.12,.12),lr(-.05,.05)],rough:.05,b:.07,tint:GREY[lr(0,5)|0]})}
      for(let i=0;i<8;i++){const u=lr(-2,2),v=lr(.80,1.35),w=lr(.25,.5);piece(u,v,{r:w*.6,top:.3});M.box(w,lr(.2,.34),lr(.25,.42),{p:[u,.08,v],r:[lr(-.4,.4),lr(0,3),lr(-.4,.4)],rough:.06,b:.07,tint:GREY[lr(0,5)|0]})}
      if(t===0){for(const [u,h] of[[-2.2,1.5],[2.25,1.2]])k.bar([u,-.3,.1],[u+lr(-.1,.1),h,.1],.07,wood(DARK),7);k.bar([-2.2,1.2,.1],[2.25,.9,.1],.045,wood(PALE),6);put(k,x,z,ry)}}
    else{piece(0,0,{hx:1.7,hz:.72,top:1.3});for(let j=0;j<4;j++)for(let i=0;i<4-j;i++)k.cyl(.19,.175,3.3+lr(-.2,.2),{p:[lr(-.1,.1),.17+j*.31,-.57+i*.38+j*.19],r:[0,0,1.5708],...wood([WOOD,DARK,PALE][(i+j+n)%3])},9);for(const u of[-1,1])for(const e of[-1,1])k.bar([u,-.3,e*.86],[u,.95,e*.80],.05,wood(DARK),6);put(k,x,z,ry)}
    out.cover.push(V(x,0,z));for(const o of[-1.3,0,1.3])COL.push({stone:t<2,x:x+Math.cos(ry)*o,z:z-Math.sin(ry)*o,r:.62,y0:height(x,z)-1,y1:height(x,z)+1.25});OBST.push({x,z,r:2.2})});
  for(const [x,z] of STONES){if(Math.hypot(x-BRIDGE[0],z-BRIDGE[1])<14||onLanes(x,z,.8))continue;solid({x,z,r:.5,rock:1,top:2.1});stand(x,z,lr(-.3,.3));M.box(.85,.4,.85,{p:[0,.12,0],tint:GREY[1]});M.drum(.30,.25,1.75,{p:[0,.3,0],rows:7,tint:GREY[2]})}
  // kerbs of the old road
  M.m.identity();for(const e of[-1,1])for(let z=-73;z>-300;){const l=lr(.55,1.15),x=4+22*Math.sin((z+62)*.017)+e*2.95,dx=.374*Math.cos((z+62)*.017);z-=l;if(lr()<.42||Math.abs(z-stream(x))<RIVER[1]||Math.abs(z-BRIDGE[1])<15)continue;M.box(.34,.5,l-.05,{p:[x+lr(-.06,.06),height(x,z)-lr(.13,.24),z+l/2],r:[lr(-.08,.08),Math.atan(dx)+lr(-.08,.08),lr(-.1,.1)],b:.05,rough:.05,tint:GREY[lr(0,5)|0],floor:height(x,z)-1.15})}
  // ---------- posts on the mountains, each behind a breastwork of fieldstones ----------
  for(const {x:X,z:Z,y:Y} of PERCHES){const front=Math.atan2(4-X,-(-108-Z));
   for(const [n,y,wide] of [[13,0,86],[10,.36,66]] as const)for(let i=0;i<n;i++){const a=front+(-wide+2*wide*i/(n-1))*Math.PI/180,u=Math.sin(a)*3.25,v=-Math.cos(a)*3.25;M.m.makeTranslation(X,Y,Z);M.box(lr(.62,.82),.42,lr(.40,.52),{p:[u,.13+y,v],r:[lr(-.07,.07),-a+lr(-.12,.12),lr(-.07,.07)],rough:.05,b:.08,tint:GREY[lr(0,5)|0]});COL.push({stone:true,x:X+u,z:Z+v,r:.34,y0:Y-.4+y,y1:Y+.32+y})}
   const k=new Timber(),f=front+2.6,u=Math.sin(f)*2.9,v=-Math.cos(f)*2.9;crate(k,.7,.46,.55,[u,.2,v],lr(0,3),1);k.bar([u+.6,-.3,v],[u+.62,2.6,v+.05],.04,wood(DARK),7);for(const e of[false,true])k.add(sheet((p,q)=>[u+.64+p*.95,2.5-q*.62-.10*p*p,v+.05+.10*Math.sin(p*7)*p],10,6,e),{c:0x8c3a2c,m:0,ro:1,w:.121});put(k,X,Z);OBST.push({x:X,z:Z,r:9})}
  // ---------- the ledge ----------
  M.m.identity();for(let i=0;i<34;i++){const x=-11+i*.68,z=-14.2+Math.abs(x)*.12+lr(-.12,.12),y=height(x,z);for(let l=0;l<2;l++)M.box(lr(.62,.8),.33,lr(.42,.56),{p:[x+(l%2)*.3,y+.13+l*.31,z+lr(-.05,.05)],r:[lr(-.05,.05),lr(-.2,.2),lr(-.05,.05)],b:.05,rough:.045,chip:.35,tint:GREY[lr(0,5)|0]})}
  out.brazier=camp(skin,scene,height,6,-3,-.35);
  {const m=new T.Mesh(LIGHT?simplify(M.geometry(),(_x,_y,z: number)=>(z<-150?.4:.10)*COARSE):M.geometry(),skin('stone') as T.MeshStandardMaterial);m.castShadow=m.receiveShadow=true;if(LIGHT)split(scene,m,m.material);else tiles(scene,m,40)}

  // ---------- rocks, trees and grass ----------
  const rough=boulder(LIGHT?0:2,12),fine=boulder(LIGHT?1:5,20);
  const stones=scatter(620,c=>{const near=c<30,x=near?lr(-26,26):lr(-230,230),z=near?lr(-22,28):lr(-420,-42),y=height(x,z);if(near?y<11.5||Math.hypot(x,z-2)<15:onLane(x,z,7))return false;const s=near?lr(.25,.8):.28+lr()**4*3.4;if(!near&&(steep(x,z)>1.1||!open(x,z,s*1.25)))return false;if(s>.3)solid({x,z,r:s*1.25,rock:1,top:s*.75});return[x,z,s,s*.18,1]});
  // more of them on the bed and the banks of the stream
  const bank=scatter(520,()=>{const x=lr(-120,120),z=stream(x)+lr(-1.2,1.2)*RIVER[1],s=.10+lr()**3*.62;if(goat(x,z)[0]<1.4+s*1.2||s>.2&&!free(x,z,s*1.2)||onLanes(x,z,s)&&s>.2||s>.3&&keep.some(([a,b,q])=>(a-x)**2+(b-z)**2<(q+s)**2))return false;if(s>.32)solid({x,z,r:s*1.2,rock:1,top:s*.7});return[x,z,s,s*.25,1]});
  const span=(m: T.Matrix4)=>Math.hypot(m.elements[8],m.elements[9],m.elements[10]);
  inst(fine,loose,stones.filter(m=>span(m)>.8));inst(rough,loose,[...stones.filter(m=>span(m)<=.8),...bank]);
  const leaf=skin(LIGHT?'palm':'fir'),tree=(x: number,z: number,s: number,n: number)=>{solid({x,z,r:.34*s});OBST.push({x,z,r:.5});COL.push({x,z,r:.22*s,y0:height(x,z),y1:height(x,z)+7*s});d.position.set(x,height(x,z)-.1,z);d.rotation.set(0,n*2.4,0);d.scale.setScalar(s);d.updateMatrix();return d.matrix.clone()};
  // Without a graphics card the trees stay plain triangles.
  const tall=LIGHT?pine(7,6,false):fir(20,13,4,true),small=LIGHT?pine(5,5,false):fir(13,9,2,false);
  // Each of those in the field stands alone, so what is out of view costs nothing.
  [...PALMS,...GROVES].forEach(([x,z],n)=>{if(HOUSES.some(o=>Math.hypot(o.x-x,o.z-z)<5)||onLanes(x,z,1)||yard(x,z))return;inst(tall,leaf,[tree(x,z,lr(.72,1.12),n)])});
  // Woods on the slopes. They thin out upwards and leave the ways in clear.
  inst(small,leaf,scatter(LIGHT?420:1500,()=>{const x=lr(-250,250),z=lr(-470,60),y=height(x,z),k=steep(x,z);if(Math.abs(x)<54&&z>-260||goat(x,z)[0]<3.4||PILES.some(([a,b])=>Math.hypot(a-x,b-z)<9)||y<1.6||y>lr(48,92)||k>1.35||k<.10||fbm(x*.022+3,z*.022,3)<.45||onLanes(x,z,6)||Math.hypot(x,z-4)<46||Math.abs(z-stream(x))<RIVER[1]+3||PERCHES.some(p=>Math.hypot(p.x-x,p.z-z)<17))return false;return[x,z,lr(.65,1.35),.3]}),90);
  const grass=skin('tussock'),seeds=Array.from({length:104},()=>lr()),blade=(c: number,most: number): false | [number,number,number,number]=>{const near=c<most*.03,x=near?lr(-26,26):lr(-105,105),z=near?lr(-24,30):lr(-245,-44),y=height(x,z);if(near&&(y<11.5||Math.hypot(x,z)<5)||!near&&(y<.35||fbm(x*.045,z*.045,2)*.7+fbm(x*.31,z*.31,2)*.3<.46||onLane(x,z,3.6)||yard(x,z)||goat(x,z)[0]<1.6||steep(x,z)>.9))return false;return[x,z,near?lr(.25,.45):lr(.22,.52),.02]};
  if(LIGHT)inst(tussock(seeds,0x4f6a2c,0x9aa04c),grass,scatter(700,c=>blade(c,700)));
  else for(let k=0;k<4;k++)inst(clump(k),skin('fir'),scatter(5200,c=>blade(c,5200)),60,false);
  inst(shrub(),grass,scatter(LIGHT?90:360,()=>{const x=lr(-120,120),z=lr(-260,-44),y=height(x,z);if(y<.3||fbm(x*.03+9,z*.03,2)<.5||!open(x,z,.4)||steep(x,z)>1)return false;return[x,z,lr(.6,1.9),.03]}));

  {const heaps=drifts.geometry();if(!near)part!.heaps!(heaps);else{const bare=near.geometry;if(LIGHT)for(const g of[heaps,bare])g.setAttribute('aCl',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));near.geometry=mergeGeometries([bare,heaps]);bare.dispose()}}
  if(vast&&near){out.ground=[vast,near];near.userData.dry=true;if(!LIGHT){tiles(scene,vast,70);tiles(scene,near,24,true)}out.water=pools(scene,height)}else{mark(scene,'ground');mark(scene,'water')}
  scene.add(joinStill(still));
  for(const o of HOUSES)contacts.convoy(o.x,o.z,o.ry);
  // The convoy's worker has nothing to do here, and both sides say so with the same empty list.
  if(part)part.dealt!(...[] as unknown as [number,number]);
  // Fresh guards and tower crews come out of this door.
  {const o=HOUSES.find(q=>q.kind==='crew')!,[x,z]=doorstep(o,-1.2);out.mine=V(x,height(x,z),z)}
  const c=Math.cos(-.35),s=Math.sin(-.35);
  out.solid=[[-3,0,.1],[3,0,.1],[-3,4,.1],[3,4,.1],[3.9,.2,.45],[1.4,3,.5],[2.1,3,.45],[-2.2,3,.5],[-1.6,3,.5],[-1,3,.5],[2.72,2.05,.42]].map(([u,v,r])=>({x:6+u*c+v*s,z:-3+v*c-u*s,r}));
  out.solid.push(...SOLIDS.filter(o=>o.rock&&Math.hypot(o.x,o.z-2)<22));
  return out}
