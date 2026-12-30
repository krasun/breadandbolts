// The ships and boats of the Crossing as models. Every hull points along z, with the waterline at y = 0. HULL holds the
// measures that the fight uses as well: where a deck ends, how high it is and what stops a bolt.
import {noise} from './core.ts';
import {LIGHT} from './light.ts';
import {Timber,amphora,coil,cord,crate,paint,sheet} from './wagons.ts';
import type {Geometry} from './types.ts';

export type Kind='ship'|'skiff'|'fire'|'galley';
// l, b: half the length and the beam. deck: where people stand. rail: the top of the side. deep: the keel. full: how blunt.
export interface Hull{l:number;b:number;deck:number;rail:number;deep:number;full:number;sheer:number}
const SKIFF: Hull={l:3.7,b:.98,deck:.15,rail:.56,deep:.5,full:2.3,sheer:.42};
export const HULL: Record<Kind,Hull>={
  ship:{l:13,b:3.7,deck:1.75,rail:2.5,deep:1.7,full:3.1,sheer:1.5},skiff:SKIFF,fire:SKIFF,
  galley:{l:15.5,b:2.45,deck:1.6,rail:2.05,deep:1.1,full:3.4,sheer:1.0}
};
// Half the beam at z, and the height of the rail there.
export const beam=(h: Hull,z: number)=>h.b*Math.sqrt(Math.max(0,1-Math.abs(z/h.l)**h.full));
export const rail=(h: Hull,z: number)=>h.rail+h.sheer*Math.abs(z/h.l)**4;
// Things on the merchant ship's deck that people walk around: [x, z, reach].
export const CLUTTER: [number,number,number][]=[[0,1.2,.62],[0,-3.2,1.15],[1.5,8.2,.7],[-1.7,-6.3,.6]];
// Where her cabin begins.
export const CABIN=-8.4;

const WOOD=0x6b482d,DARK=0x4a3222,PALE=0x86603d,ROPE=0xc7a878;
const wood=(c: number,o={})=>({c,m:0,ro:.9,w:.16,...o}),flat=(c: number,o={})=>({c,m:0,ro:.85,w:.02,...o});
const BRONZE={c:0xb9853c,m:.85,ro:.36,w:.35};
// One side of a hull from the keel to the rail, between two heights.
function side(k: Timber,h: Hull,e: number,y0: number,y1: number,c: number,o: {inset?:number;flip?:boolean}={}){
  const n=LIGHT?14:44,inset=o.inset||0,top=(z: number)=>y1>=h.rail?rail(h,z):y1+h.sheer*.7*Math.abs(z/h.l)**4,low=(z: number)=>y0<=-h.deep?-h.deep*(1-.75*Math.abs(z/h.l)**5):y0+h.sheer*.7*Math.abs(z/h.l)**4;
  k.add(sheet((u,v)=>{const z=(u*2-1)*h.l,a=low(z),b=top(z),y=a+(b-a)*v,q=Math.max(0,Math.min(1,(y+h.deep)/(h.deep+h.rail*.75)));return[e*Math.max(0,beam(h,z)*(.12+.88*Math.sin(q*1.5708)**.62)-inset),y,z*(1+.03*q)]},n,LIGHT?3:8,(e>0)!==!!o.flip),flat(c));
  // Planks show as dark seams, with weed below the water.
  paint(k,(q,x,y,z)=>{const s=(y+h.deep)/.21,f=s-Math.floor(s);q.multiplyScalar((f<.16?.62:1)*(.82+.34*noise(z*1.3+x,Math.floor(s)*3.1)));if(y<.12)q.lerp(q.clone().setHex(0x2c3a2a),.55)})
}
const stripe=(k: Timber,h: Hull,y: number,r: number,c: number,out=.03)=>{for(const e of[-1,1])k.tube(Array.from({length:17},(_,i)=>{const z=(i/8-1)*h.l*.995;return[e*(beam(h,z)*(y>=h.rail?1:.985)+out),y+(y>=h.rail?h.sheer:h.sheer*.7)*Math.abs(z/h.l)**4,z*1.025]}),r,wood(c),LIGHT?16:48)};
function planks(k: Timber,h: Hull,y: number,z0: number,z1: number){for(let i=0,w=.30,n=Math.floor((h.b*2)/w);i<n;i++){const x=-h.b+(i+.5)*w;let a=z1,b=z0;for(let z=z0;z<=z1;z+=.25)if(beam(h,z)>Math.abs(x)+.12){a=Math.min(a,z);b=Math.max(b,z)}if(b-a>.4)k.box(w-.014,.07,b-a,{p:[x,y-.035,(a+b)/2],...wood([WOOD,PALE,0x7a5a3a][i%3]),b:.008})}}
const canvas=(k: Timber,f: (u: number,v: number)=>number[],c: number,nu=22,nv=14)=>{for(const e of[false,true])k.add(sheet(f,nu,nv,e),{c,m:0,ro:1,w:.121})};

// The merchant ship: round and heavy, her mast snapped and its top hanging over the side with what is left of the sail.
function ship(){
  const k=new Timber(),h=HULL.ship;
  for(const e of[-1,1]){side(k,h,e,-9,.95,0x5b3d29);side(k,h,e,.95,1.45,0x9c3a26);side(k,h,e,1.45,9,0x6f4b30);side(k,h,e,1.4,9,0x7d5a3c,{inset:.14,flip:true})}
  stripe(k,h,.95,.085,DARK);stripe(k,h,1.45,.085,DARK);stripe(k,h,h.rail,.10,WOOD);
  planks(k,h,h.deck,-h.l+.8,h.l-.8);
  // stem and sternpost, which ends in a gilded swan's neck
  k.tube([[0,-1.2,12.4],[0,.6,13.5],[0,2.6,14.1],[0,4.4,14.2]],.21,wood(DARK),16);k.tube([[0,-1.2,-12.4],[0,1.6,-13.6],[0,4.2,-14.4],[0,6.0,-14.1],[0,6.9,-13.0],[0,6.5,-12.1],[0,5.9,-12.0]],.22,{c:0xc79a45,m:.5,ro:.45,w:.3},30);k.ball(.24,{p:[0,5.85,-12.0],s:[.9,1,1.3],c:0xc79a45,m:.5,ro:.45,w:.3},12);
  // the cabin at the stern
  {const y=h.deck,z=CABIN-1.8;k.box(4.3,1.9,3.4,{p:[0,y+.95,z],...wood(PALE)});for(let i=0;i<9;i++)k.box(.06,1.86,.06,{p:[-2.1+i*.525,y+.95,z+1.72],...wood(DARK)});k.box(4.9,.14,4.0,{p:[0,y+1.98,z],...wood(WOOD)});k.box(.95,1.5,.07,{p:[.9,y+.78,z+1.74],...flat(0x1c120b)});
   for(const e of[-1,1]){for(let i=0;i<4;i++)k.bar([e*2.35,y+2.0,z-1.7+i*1.12],[e*2.35,y+2.7,z-1.7+i*1.12],.05,wood(DARK),6);k.bar([e*2.35,y+2.7,z-1.9],[e*2.35,y+2.7,z+1.9],.05,wood(WOOD),6)}}
  // The steering oars: one is gone, the other hangs from its lashing.
  k.bar([3.15,2.6,-10.1],[4.1,-.9,-11.7],.09,wood(WOOD),8);k.box(.09,1.5,.62,{p:[4.0,-.7,-11.6],r:[.4,0,.26],...wood(PALE)});
  // the stump, splintered, and the mast over the port side
  {const y=h.deck;k.bar([0,y-.3,1.2],[.05,y+2.7,1.15],.27,wood(PALE),12);for(let i=0;i<9;i++){const a=i*.7;k.bar([.05+Math.cos(a)*.15,y+2.55,1.15+Math.sin(a)*.15],[.05+Math.cos(a)*.22,y+2.8+.6*noise(i*3,1),1.15+Math.sin(a)*.22],.055,wood(0xa98256,{r2:.01}),5)}
   for(const q of[.4,1.1])coil(k,[0,y+q,1.2],[0,y+q+.2,1.2],.29,.03,6);
   k.bar([-1.2,y+1.0,2.0],[-8.2,-.5,6.0],.24,wood(PALE,{r2:.15}),12);k.bar([-3.2,1.1,7.4],[-6.6,.1,1.0],.10,wood(WOOD),8);
   canvas(k,(u,v)=>{const x=-3.3-3.3*u-1.4*v,z=7.3-6.2*u+1.2*v;return[x,1.05-1.0*u-1.15*v-.12*Math.sin(u*9)*v+(v>.8?.12*Math.sin(u*31):0),z]},0xd8c9a6);
   canvas(k,(u,v)=>[-1.7-1.9*u,2.62-.25*u-v*(1.2+.5*Math.sin(u*5))+.06*Math.sin(u*14),3.2+3.6*u+.2*Math.sin(v*4)],0xcdbb94,16,10);
   for(const [a,b] of[[[0,y+2.5,1.2],[2.9,2.5,5.5]],[[0,y+2.4,1.2],[3.1,2.4,-3.5]],[[-1.8,2.6,2.6],[-3.3,2.5,-2]]])cord(k,[a,[(a[0]+b[0])/2,(a[1]+b[1])/2-.5,(a[2]+b[2])/2],b],.022,{c:ROPE},14,4)}
  // the hatch, its cargo and what slid about in the storm
  {const y=h.deck;for(const e of[-1,1]){k.box(.12,.3,2.0,{p:[e*.98,y+.13,-3.2],...wood(DARK)});k.box(2.0,.3,.12,{p:[0,y+.13,-3.2+e*1.0],...wood(DARK)})}k.box(1.85,.04,1.9,{p:[0,y+.06,-3.2],...flat(0x140d08)});for(let i=0;i<5;i++)amphora(k,-.65+i*.33,y-.35,-3.6+.35*(i&1),.8,[.05,i,.05]);
   crate(k,1.0,.7,.8,[1.4,y+.35,8.3],.3,1);crate(k,.7,.5,.6,[1.55,y+.95,8.15],.9,3);amphora(k,-1.5,y+.02,-6.4,.95,[1.5,.4,0]);amphora(k,-1.9,y+.02,-5.9,.9,[1.5,1.9,0]);k.cyl(.33,.33,.8,{p:[-1.6,y+.4,-7.0],...wood(WOOD)},14);
   for(const [x,z] of[[2.4,2.8],[-2.6,-.9],[2.5,-6]])for(let i=0;i<4;i++)k.tor(.34-.03*i,.035,{p:[x,y+.04+i*.05,z],r:[1.5708,0,0],c:ROPE,m:0,ro:1,w:.115},18)}
  // ropes and fenders trailing over the side
  for(const [e,z] of[[1,6],[1,-5],[-1,-6.5]]){const b=e*(beam(h,z)+.1);cord(k,[[b*.94,2.5,z],[b*1.03,1.6,z+.1],[b*1.04,.3,z+.25],[b*1.06,-.6,z+.7]],.028,{c:ROPE},16,4)}
  for(const z of[4.4,7.5])for(const e of[-1,1])k.cyl(.34,.34,.07,{p:[e*(beam(h,z)+.13),1.95,z],r:[0,0,1.5708],c:[0x2f6f86,0xc9a24a][z>5?1:0],m:0,ro:.7,w:.02},16);
  return k.done()
}
function skiff(){
  const k=new Timber(),h=HULL.skiff;
  for(const e of[-1,1]){side(k,h,e,-9,9,0x37302b);side(k,h,e,-.35,9,0x6f553c,{inset:.05,flip:true})}
  stripe(k,h,h.rail,.055,0x7a2a1e,.0);stripe(k,h,.26,.03,DARK,.02);
  planks(k,h,h.deck,-3,3);
  for(const z of[-1.55,-.1,1.3])k.box(beam(h,z)*1.9,.05,.28,{p:[0,.34,z],...wood(PALE)});
  k.tube([[0,-.3,3.5],[0,.5,3.95],[0,1.15,4.05],[0,1.5,3.85]],.075,wood(DARK),12);k.tube([[0,-.3,-3.5],[0,.6,-3.95],[0,1.2,-3.95]],.07,wood(DARK),10);
  for(const e of[-1,1])k.ball(.14,{p:[e*.30,.62,3.45],s:[.35,1,1.2],...flat(0xe6dcc6)},10);
  return k.done()
}
// What a fire ship carries besides: jars of oil in straw, and a basket that already burns.
function load(){
  const k=new Timber();
  for(let i=0;i<9;i++)k.ball(.42,{p:[-.45+(i%3)*.45,.22,-1.9+(i/3|0)*1.7],s:[1,.5,1.5],c:[0xb49a58,0x9c8449,0xc2a868][i%3],m:0,ro:1,w:.09},10);
  for(let i=0;i<8;i++)amphora(k,(i%2?.32:-.32),.12,-1.7+(i>>1)*.86,.92,[.06,i,.06],0xb4623a);
  k.bar([0,0,2.2],[0,2.5,2.2],.06,wood(DARK),7);k.cyl(.36,.2,.42,{p:[0,2.6,2.2],c:0x3d3a38,m:.6,ro:.6,w:.6},9);k.ball(.3,{p:[0,2.85,2.2],c:0xff7a26,e:3,m:0,ro:1,w:0},10);
  return k.done()
}
function galley(){
  const k=new Timber(),h=HULL.galley;
  for(const e of[-1,1]){side(k,h,e,-9,.75,0x2a2422);side(k,h,e,.75,1.25,0x8f1f17);side(k,h,e,1.25,9,0x2f2826);side(k,h,e,1.2,9,0x5d432f,{inset:.12,flip:true})}
  stripe(k,h,.75,.07,0xb08a3e);stripe(k,h,1.25,.07,0xb08a3e);stripe(k,h,h.rail,.085,DARK);
  planks(k,h,h.deck,-h.l+.8,h.l-.8);
  // the bronze ram at the waterline and an eye on either side of the bow
  k.lathe([[.05,2.0],[.22,1.7],[.34,.9],[.42,0]],{p:[0,.05,15.1],r:[1.5708,0,0],...BRONZE},12);for(const y of[-.2,.1,.4])k.box(.95-.1*Math.abs(y),.09,1.5,{p:[0,y,15.6],...BRONZE});
  k.tube([[0,-.6,14.8],[0,1.4,15.8],[0,3.2,16.0],[0,4.3,15.4],[0,4.4,14.6]],.19,wood(DARK),18);
  for(const e of[-1,1]){k.ball(.36,{p:[e*1.42,1.75,13.1],s:[.35,.8,1.35],...flat(0xe9e0cc)},14);k.ball(.17,{p:[e*1.55,1.75,13.2],s:[.4,1,1],...flat(0x14100d)},10)}
  k.tube([[0,-.4,-15],[0,2.2,-16.2],[0,4.6,-16.2],[0,6.0,-15.0],[0,5.6,-13.8]],.2,{c:0x8f1f17,m:0,ro:.6,w:.02},24);for(const e of[-.4,0,.4])k.tube([[e*.3,5.6,-15.2],[e*.9,6.8,-14.6],[e*1.3,7.2,-13.4]],.06,{c:0xb08a3e,m:.6,ro:.45,w:.3},10);
  // mast and a dark sail with a wide gold band
  {const y=h.deck;k.bar([0,y-.2,-1.5],[0,y+8.6,-1.5],.19,wood(DARK,{r2:.12}),10);k.bar([-4.3,y+7.7,-1.35],[4.3,y+7.7,-1.35],.11,wood(WOOD),8);
   for(const f of[false,true]){k.add(sheet((u,v)=>[(u-.5)*(8.2-.6*v),y+7.6-4.9*v+.12*Math.sin(u*3.14)*v,-1.2+1.25*Math.sin(v*3.0)*Math.sin(u*3.14)**.7],LIGHT?8:30,LIGHT?6:20,f),{c:0x6a1a16,m:0,ro:1,w:.121});paint(k,(q,x,yy)=>{if(Math.abs(yy-y-5.2)<.42||Math.hypot(x,(yy-y-6.55))<.5)q.setHex(0xb8923f)})}
   for(const e of[-1,1]){cord(k,[[e*4.2,y+7.6,-1.4],[e*3.0,y+3.4,-5],[e*2.2,2.1,-8.5]],.022,{c:ROPE},14,4);cord(k,[[0,y+8.4,-1.5],[e*1.2,y+4.5,1.4],[e*2.2,2.1,4]],.024,{c:ROPE},12,4)}}
  // round shields along the rail
  for(let i=0;i<12;i++)for(const e of[-1,1]){const z=-10.5+i*1.95;k.cyl(.44,.44,.08,{p:[e*(beam(h,z)+.14),1.9,z],r:[0,0,1.5708],c:[0x7a1c16,0x2b2624,0x9a7434][i%3],m:0,ro:.7,w:.02},16);k.ball(.12,{p:[e*(beam(h,z)+.20),1.9,z],...BRONZE},8)}
  // the ballista on the foredeck
  {const y=h.deck,z=8.6;k.box(1.5,.5,1.5,{p:[0,y+.25,z],...wood(DARK)});k.bar([0,y+.4,z],[0,y+1.0,z],.16,wood(WOOD),8);k.box(.26,.2,3.0,{p:[0,y+1.12,z-.1],...wood(PALE)});k.box(1.5,.13,.2,{p:[0,y+.96,z+.9],...wood(WOOD)});k.box(1.5,.13,.2,{p:[0,y+1.62,z+.9],...wood(WOOD)});
   for(const e of[-1,1]){k.bar([e*.55,y+.98,z+.9],[e*.55,y+1.62,z+.9],.13,{c:0x8d7450,m:0,ro:1,w:.115},10);k.bar([e*.55,y+1.3,z+.9],[e*1.65,y+1.3,z+.45],.06,wood(PALE,{r2:.04}),8);k.bar([e*1.62,y+1.3,z+.46],[0,y+1.26,z-.9],.014,{c:ROPE,m:0,w:.115},4)}}
  k.box(3.2,.12,2.6,{p:[0,h.deck+1.1,-12.0],...wood(WOOD)});for(const e of[-1,1])for(const z of[-13.1,-10.9])k.bar([e*1.4,h.deck,z],[e*1.4,h.deck+1.1,z],.07,wood(DARK),6);
  return k.done()
}
function oar(){const k=new Timber();k.bar([-.75,0,0],[2.5,0,0],.034,wood(PALE),7);k.box(.95,.035,.21,{p:[2.75,0,0],...wood(WOOD),b:.012});return k.done()}
// Three bronze claws on a ring, larger than life so that you can hit it.
function hook(){const k=new Timber(),c={c:0x55504c,m:.75,ro:.42,w:.6};k.bar([0,0,-.35],[0,0,.25],.05,c,8);k.tor(.10,.03,{p:[0,0,-.42],r:[0,1.5708,0],...c},12);for(let i=0;i<4;i++){const a=i*1.5708,x=Math.cos(a),y=Math.sin(a);k.tube([[0,0,.2],[x*.16,y*.16,.40],[x*.36,y*.36,.30],[x*.44,y*.44,.02]],.042,c,10)}return k.done()}
function rope(){const k=new Timber();k.bar([0,0,0],[0,1,0],.03,{c:ROPE,m:0,ro:1,w:.115},6);return k.done()}
function barrel(){const k=new Timber();k.lathe([[0,-.5],[.33,-.5],[.42,-.2],[.44,0],[.42,.2],[.33,.5],[0,.5]],wood(PALE),18);for(const y of[-.33,-.12,.12,.33])k.tor(.43-.25*y*y*2,.022,{p:[0,y,0],r:[1.5708,0,0],c:0x3d3a38,m:.6,ro:.6,w:.6},20);return k.done()}
export const MODELS={ship,skiff,load,galley,oar,hook,rope,barrel} satisfies Record<string,()=>Geometry>;
