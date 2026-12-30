// The harbour village and the strait at the Crossing: what buildWorld() makes there. The plan is in strait.ts, the houses
// and the grass are those of the Mountain Gates.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {V,fbm,noise} from './core.ts';
import {LIGHT,COARSE,ground,simplify,split} from './light.ts';
import {solid,free,SOLIDS} from './bodies.ts';
import {pools} from './water.ts';
import {camp} from './camp.ts';
import {Timber,amphora,coil,cord,crate,paint,sheet} from './wagons.ts';
import {pennant} from './banners.ts';
import {indexed} from './weld.ts';
import {HOUSES,LOOK,PERCHES,doorstep} from './place.ts';
import {BEACHES,FOUNTAIN,GATE,JETTY,MOLES,PORCH,SHRINE,SITES,STACKS,TEMPLE,TOMB,farShore,shore} from './strait.ts';
import {clump,house} from './village.ts';
import {faces,ranges,stacks} from './crags.ts';
import {bush,grow} from './foliage.ts';
import {COL,Drifts,Leaves,Masonry,OBST,boulder,height,joinStill,layGround,lr,mark,shrub,skin,terrain,tiles,tussock} from './world.ts';
import type {Built,Part} from './world.ts';
import type {XZ} from './types.ts';

// Pale limestone with ochre and grey streaks, dry summer grass, thyme and scrub, trodden earth and a beach of sand and pebbles,
// laid over the desert's own ground just before it is lit.
export const SHORE=`vec3 crackA=vec3(.5),crackB=vec3(.5);
 {// fine noise repeats too often to be of use far away, and there the next coarser one is turned
  if(vd>50.)c=mix(c,vec4(.5),smoothstep(50.,170.,vd));if(vd>150.)b=mix(b,texture2D(tN,pr*.027+.4),smoothstep(150.,330.,vd));
  // cliffs of their own carry no width along the wall, so they are mapped by the way they face
  if(sk>.5){wu=vec2(abs(gn.x)+(c.r-.5)*.7>abs(gn.z)?p.y:p.x,vW.y);ru=wu*.062;}
  float up=smoothstep(.66,.88,gn.y+(b.r-.5)*.3),stony=clamp(max(wall,scree*smoothstep(330.,150.,vd)),0.,1.);if(sk>.5)stony=1.-up*smoothstep(.36,.52,b.r*.6+c.r*.4);
  float hy=vW.y+(b.r-.5)*1.1+(c.r-.5)*.55;vec3 t1=texture2D(gT,p*.27).rgb;float grain=dot(t1,vec3(.34))*2.4;
  if(stony>.01){vec2 q=wu*mix(.055,.42,vI);crackA=texture2D(gC,q).rgb;crackB=texture2D(gC,wu.yx*.013+.3).rgb;
   float body=crackA.r*.62+crackB.r*.55+(texture2D(gC,wu*.31).r-.55)*.6*smoothstep(90.,14.,vd);body=mix(body,.30+a.r*.35+b.r*.25,.75*smoothstep(250.,700.,vd));
   vec3 stone=mix(vec3(.33,.285,.215),vec3(.80,.715,.565),smoothstep(.15,.9,body))*(.52+.68*body)*mix(1.,.50,smoothstep(.40,.22,crackA.r)*smoothstep(260.,60.,vd));
   // beds differ in tone, ochre comes out of the joints in broad stains, and rain draws grey streaks down
   float bed=texture2D(tN,vec2(vW.y*.027+a.r*.16,.4)).r*mix(1.,.72+.6*vCl.z,sk),run=texture2D(tN,vec2(wu.x*.07,vW.y*.009)).r,st=texture2D(tN,wu*vec2(.017,.011)+.21).r;
   stone*=.70+.60*bed;stone=mix(stone,stone*vec3(1.06,.86,.62),smoothstep(.50,.76,st+(bed-.5)*.25)*.40);
   stone=mix(stone,stone*vec3(.54,.52,.47),smoothstep(.50,.70,run+(crackB.r-.5)*.15)*.60*(1.-.6*vI));
   stone*=1.-.62*vCl.y*sk;
   // moss and herbs hold on where the rock is less than sheer
   stone=mix(stone,vec3(.105,.125,.050)*(.6+.8*c.a),smoothstep(.40,.66,gn.y+(b.r-.5)*.5)*smoothstep(.50,.60,b.r*.5+a.r*.5)*(1.-vI)*smoothstep(2.5,5.,vW.y)*.75);
   // a dark weedy belt where the waves reach, and rock bleached by salt above it
   float reach=vW.y+(b.r-.5)*.9;stone=mix(stone,stone*vec3(1.22,1.22,1.18),smoothstep(3.2,1.3,reach)*.7);stone=mix(stone,vec3(.055,.058,.036)*(.6+.9*crackA.r),smoothstep(.85,.35,reach)*.92);
   col=mix(col,stone,stony);}
  float bare=1.-stony;grit*=.3;trod*=.4;
  if(bare>.01){
   float soil=dot(texture2D(pS,p*.31).rgb,vec3(.34))*3.1,far1=smoothstep(26.,110.,vd);
   // sand by the water, coarser and paler towards the top of the beach, with bands of pebbles left by the waves
   vec3 sand1=mix(vec3(.53,.43,.29),vec3(.68,.58,.42),b.r*.7+c.r*.3)*(.55+.45*soil)*(.84+.3*c.a);
   float band=sin(vW.y*9.+a.r*22.+b.r*5.),peb=smoothstep(.25,.8,band*.45+c.r*.9+b.a*.3-.15)*smoothstep(-1.5,.1,vW.y);
   vec3 shingle=texture2D(gP,p*.40).rgb;sand1=mix(sand1,shingle*vec3(1.42,1.30,1.10),peb*.72*smoothstep(75.,25.,vd));sand1=mix(sand1,vec3(.42,.37,.30),peb*.35*smoothstep(25.,75.,vd));
   // what the last storm left: a thin line of dry weed
   sand1=mix(sand1,vec3(.115,.080,.045),smoothstep(.10,.0,abs(vW.y-.98+(b.r-.5)*.8))*smoothstep(.44,.60,c.r)*.75);
   vec3 earth=mix(vec3(.33,.235,.140),vec3(.50,.385,.245),b.r*.6+a.r*.4)*(.50+.50*soil)*(.82+.36*c.a);
   float beach=smoothstep(1.75,1.10,hy);
   // people have worn a yard before the houses, a way along the shore and tracks between
   float yard=smoothstep(17.,5.,length((p-vec2(0.,-56.))*vec2(.36,1.))+(b.r-.5)*9.),way=p.y+61.5+2.2*sin(p.x*.071)+.03*p.x,w2=p.y+69.+(p.x-84.)*.12;
   float track=max(max(smoothstep(2.3,.7,abs(way)+(c.r-.5)*1.2)*smoothstep(-66.,-52.,p.x)*smoothstep(74.,60.,p.x),smoothstep(2.6,.8,abs(w2)+(c.r-.5)*1.4)*smoothstep(70.,84.,p.x)*smoothstep(184.,170.,p.x)),smoothstep(.030,.012,abs(mq.r+(b.r-.5)*.10-.52))*smoothstep(2.,3.,vW.y));
   float worn=max(yard*.80,track);
   // dry grass grows in drifts of every size, greener where water lingers
   float g0=a.r*.30+b.r*.42+c.r*.20+mq.r*.12,grass=smoothstep(.415,.60,g0+(grain-.5)*.16-worn*.24)*smoothstep(.45,.80,gn.y+(b.r-.5)*.2),dry=smoothstep(.34,.60,mq.r*.6+b.r*.45+(c.a-.5)*.2);
   vec3 straw=mix(vec3(.17,.185,.066),vec3(.47,.365,.165),dry)*(.42+.82*grain)*(.78+.44*b.a);straw=mix(straw,straw*vec3(.62,.78,.55),smoothstep(.55,.72,c.r)*.6);
   vec3 field=mix(earth,straw,grass*.94);
   float gravel=smoothstep(.54,.68,c.a*.5+b.a*.5)*(1.-grass)*smoothstep(40.,12.,vd);field=mix(field,shingle*vec3(1.05,.92,.72),gravel*.55);
   // cushions of thyme: grey-green, some in flower
   float thyme=smoothstep(.585,.66,c.r*.62+b.g*.10+a.r*.32)*(1.-worn)*smoothstep(1.7,2.4,hy);field=mix(field,mix(vec3(.125,.145,.085),vec3(.205,.165,.170),smoothstep(.45,.6,texture2D(tN,p*.027+.6).r)*.7)*(.55+.9*c.a),thyme*.72);
   // scrub covers the hills. Close by it stands as bushes, so its colour fades in with distance
   float high=smoothstep(2.5,8.,vW.y),maquis=smoothstep(.40,.49,a.r*.30+mq.r*.22+b.r*.30+(c.r-.5)*.34+.075)*high*far1;
   field=mix(field,mix(vec3(.034,.050,.020),vec3(.100,.120,.046),c.a)*(.55+.9*b.a),maquis*.92);
   // slabs of the same limestone lie bare among it
   float slab=smoothstep(.56,.63,b.r*.55+c.r*.25+(1.-gn.y)*.9*smoothstep(400.,150.,vd)+.05*far1)*high*(1.-maquis);field=mix(field,vec3(.52,.48,.41)*(.55+.7*texture2D(gC,p*.09).r),slab*.85);
   col=mix(col,mix(field,sand1,beach),bare);}
  col*=mix(1.,.93,smoothstep(0.,-3.,vW.y));col=mix(col,col*vec3(.42,.60,.50),smoothstep(-1.4,-4.,vW.y)*.7+.55*smoothstep(-.6,-1.6,vW.y)*smoothstep(.52,.60,a.r*.5+b.r*.5));}
`;

const WOOD=0x6b482d,DARK=0x4a3222,PALE=0x86603d,ROPE=0xc7a878;
const wood=(c: number,o={})=>({c,m:0,ro:.9,w:.16,...o});
const CHALK=[0xcdb48a,0xbda27a,0xd8c39c,0xae946c,0xc6ab80].map(c=>new T.Color(c));
const chalk=()=>CHALK[lr(0,5)|0].clone().multiplyScalar(lr(.86,1.06));
type Put=(k: Timber,x: number,z: number,ry?: number,dy?: number)=>void;
type Stand=(x: number,z: number,ry?: number,dy?: number)=>unknown;

// A ring of dressed stones with n sides.
function course(M: Masonry,n: number,r: number,y: number,h: number,t: number,turn=0){
  const wide=2*r*Math.tan(Math.PI/n);
  for(let i=0;i<n;i++){const a=(i+turn)/n*6.2832,parts=Math.max(1,Math.round(wide/1.5));
    for(let j=0;j<parts;j++){const u=(j+.5)/parts*wide-wide/2;M.box(wide/parts-.02,h-.015,t,{p:[Math.sin(a)*r+Math.cos(a)*u,y+h/2,Math.cos(a)*r-Math.sin(a)*u],r:[0,a,0],rough:.02,b:.04,out:.02,tint:chalk()})}}
}
// The lighthouse: a square foot, eight sides above it, a round top and a fire that burns by day too.
function lighthouse(M: Masonry,stand: Stand,put: Put,x: number,z: number){
  stand(x,z,.3);const H=.62;let y=-1;
  for(let i=0;i<15;i++,y+=H)course(M,4,3.1-.03*i,y,H,.7);
  M.box(6.9,.34,6.9,{p:[0,y+.15,0],tint:CHALK[2],rough:.02});y+=.32;
  for(let i=0;i<10;i++,y+=H)course(M,8,2.05-.02*i,y,H,.55,.5*(i&1));
  M.drum(2.5,2.4,.3,{p:[0,y,0],rows:1,tint:CHALK[2]});y+=.3;
  for(let i=0;i<3;i++,y+=H)course(M,10,1.25,y,H,.4);
  M.drum(1.65,1.6,.24,{p:[0,y,0],rows:1,tint:CHALK[1]});y+=.24;
  const k=new Timber();for(let i=0;i<8;i++){const a=i/8*6.283;k.bar([Math.cos(a)*.6,y,Math.sin(a)*.6],[Math.cos(a)*1.05,y+.95,Math.sin(a)*1.05],.05,{c:0x3d3a38,m:.7,ro:.6,w:.6},6)}
  for(const h of[.3,.9])k.tor(.6+.45*h,.05,{p:[0,y+h,0],r:[1.5708,0,0],c:0x3d3a38,m:.7,ro:.6,w:.6},18);
  for(let i=0;i<9;i++)k.bar([lr(-.5,.5),y+.2,lr(-.5,.5)],[lr(-.4,.4),y+lr(.8,1.2),lr(-.4,.4)],.09,wood(DARK),6);
  k.ball(.62,{p:[0,y+.62,0],s:[1,.8,1],c:0xff7a26,e:3.2,m:0,ro:1,w:0},12);
  // A door towards the village.
  k.box(1.2,2.1,.12,{p:[0,.75,3.18],...wood(DARK)});put(k,x,z,.3);
  solid({x,z,hx:3.5,hz:3.5,ry:.3});OBST.push({x,z,r:4.4});
  const g=height(x,z);COL.push({stone:true,x,z,r:3.3,y0:g-1,y1:g+9},{stone:true,x,z,r:2.1,y0:g+8,y1:g+15});
}
// One of the two beacons at the harbour's mouth: a squat stone foot with a fire basket and a flag.
function beacon(M: Masonry,stand: Stand,put: Put,[x,z]: XZ,ry: number){
  stand(x,z,ry);let y=-2.4;const H=.62;
  for(let i=0;i<9;i++,y+=H)course(M,4,1.75-.03*i,y,H,.7);
  M.box(3.7,.28,3.7,{p:[0,y+.12,0],tint:CHALK[2],rough:.02});y+=.26;
  const k=new Timber(),iron={c:0x3d3a38,m:.7,ro:.6,w:.6};k.bar([0,y-.1,0],[0,y+.8,0],.09,iron,7);k.cyl(.5,.24,.5,{p:[0,y+1,0],...iron},9);k.ball(.42,{p:[0,y+1.35,0],s:[1,.9,1],c:0xff7a26,e:3,m:0,ro:1,w:0},10);
  k.bar([1.2,y-.2,1.2],[1.2,y+4.2,1.2],.06,wood(WOOD),8);
  pennant(k,[1.2,y+4.15,1.2],{l:3.6,w:.95});put(k,x,z,ry);
  solid({x,z,hx:2,hz:2,ry});const g=height(x,z);COL.push({stone:true,x,z,r:1.95,y0:g-3,y1:g+3.6})
}
// The ribs and planks of a ship that never made it.
function wreck(put: Put,x: number,z: number){
  const k=new Timber();
  for(let i=0;i<9;i++){const u=-6+i*1.5,b=1.9*Math.sqrt(1-(u/8)**2);for(const e of[-1,1]){const top=lr(1.1,2.5)*(e<0?1:.7);k.tube([[0,-.7,u],[e*b*.7,-.45,u],[e*b*1.05,.5,u+.05],[e*b*1.18,top,u+.1]],.10,wood(i%3?DARK:WOOD),10)}}
  k.bar([0,-.75,-7],[0,-.6,6.6],.16,wood(DARK),8);k.bar([0,-.6,6.6],[0,2.3,8.2],.14,wood(DARK),8);
  for(let j=0;j<5;j++)for(const e of[-1,1]){const a=-6+lr(0,2),b=lr(-1,5);k.box(.06,.26,b-a,{p:[e*(1.45+j*.10),-.3+j*.34,(a+b)/2],r:[0,0,e*-.35],...wood([WOOD,PALE,DARK][j%3])})}
  k.bar([.3,-.4,-1],[3.6,3.9,-3.2],.13,wood(WOOD,{r2:.09}),8);cord(k,[[3.6,3.8,-3.2],[2.6,1.6,-1],[2.2,.2,2]],.02,{c:ROPE},14,4);
  put(k,x,z,.9,-height(x,z)+.1)
}
// A fishing boat pulled up on the beach, lying on its side.
export function dinghy(k: Timber,long: number,c=0x3d6a78){
  const L=long/2,B=long*.17,n=LIGHT?6:14,skinOf=(e: number,flip: boolean,inset: number)=>sheet((u,v)=>{const z=(u*2-1)*L,b=(B-inset)*Math.sqrt(Math.max(0,1-Math.abs(u*2-1)**2.6)),a=v*1.45;return[e*b*Math.sin(a)**.8,.62*(1-Math.cos(a))+.24*Math.abs(u*2-1)**3+inset*.6,z]},n*2,6,flip);
  for(const e of[-1,1]){k.add(skinOf(e,e>0,0),{c,m:0,ro:.8,w:.02});k.add(skinOf(e,e<0,.05),wood(PALE,{w:.02}));}
  for(const e of[-1,1])k.tube(Array.from({length:9},(_,i)=>{const u=i/8*2-1;return[e*(B+.01)*Math.sqrt(Math.max(0,1-Math.abs(u)**2.6)),.60+.24*Math.abs(u)**3,u*L]}),.045,wood(WOOD),24);
  for(const u of[-.42,.02,.45])k.box(B*1.75,.045,.24,{p:[0,.36,u*L],...wood(PALE)})
}
function boatOnBeach(put: Put,x: number,z: number,ry: number,c: number){
  const k=new Timber();dinghy(k,4.8,c);const m=new T.Matrix4().makeRotationZ(.42);for(const g of k.g)g.applyMatrix4(m);
  put(k,x,z,ry,.02);solid({x,z,hx:.95,hz:2.35,ry,top:1.1});for(const o of[-1.3,0,1.3])COL.push({x:x+Math.sin(ry)*o,z:z+Math.cos(ry)*o,r:.7,y0:height(x,z)-1,y1:height(x,z)+1.05});OBST.push({x,z,r:2.2})
}

// ---------- buildings of the time ----------
const TILE=0xa5573a,ANDESITE=0xb3a48c;
const flat=(c: number,o={})=>({c,m:0,ro:.92,w:.02,...o});
// A pitched roof over w by d, its ridge along x, with a gable at either end.
function pitched(k: Timber,w: number,d: number,rise: number,y: number,gable: number){
  const a=w/2,b=d/2,g=new T.BufferGeometry(),P: number[]=[],quad=(...q: number[][])=>{for(const i of[0,1,2,0,2,3])P.push(...q[i])};
  for(const e of[-1,1]){const q=[[-a*e,y,b*e],[a*e,y,b*e],[a*e,y+rise,0],[-a*e,y+rise,0]];quad(...q)}
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(Array.from({length:12},(_,i)=>i));g.computeVertexNormals();k.add(g,flat(TILE));
  const t=new T.BufferGeometry(),u=a-.35;t.setAttribute('position',new T.Float32BufferAttribute([u,y,b,u,y,-b,u,y+rise,0,-u,y,-b,-u,y,b,-u,y+rise,0],3));t.setIndex([0,1,2,3,4,5]);t.computeVertexNormals();k.add(t,flat(gable));
  // cover tiles down the slope, and the eaves
  const n=LIGHT?0:Math.round(w/1.1);for(let i=0;i<=n;i++)for(const e of[-1,1])k.bar([-a+i*w/n,y+.05,b*e],[-a+i*w/n,y+rise+.05,0],.09,flat(0x94492f),4);
  k.bar([-a,y+rise,0],[a,y+rise,0],.2,flat(0x94492f),6)
}
const column=(k: Timber,x: number,y: number,z: number,h: number,r: number,c=ANDESITE)=>{k.cyl(r*.76,r,h-r,{p:[x,y+(h-r)/2,z],...flat(c)},LIGHT?6:12);k.cyl(r*1.25,r*.8,r*.5,{p:[x,y+h-r*.75,z],...flat(c)},LIGHT?6:12);k.box(r*2.7,r*.5,r*2.7,{p:[x,y+h-r*.25,z],...flat(c)})};
// The temple of Athena at Assos, about 530 BC: 6 by 13 Doric columns of the local stone, 4.78 m high, on 30.3 by 14 m.
function temple(put: Put){
  const k=new Timber(),W=30.31,D=14.03,H=4.78;
  for(let i=0;i<2;i++)k.box(W+1.4-i*.7,i?.3:2.6,D+1.4-i*.7,{p:[0,i?.45:-1,0],...flat([0x9c8f7a,ANDESITE][i])});
  for(let i=0;i<13;i++)for(let j=0;j<6;j++)if(!i||i===12||!j||j===5)column(k,-W/2+.55+i*(W-1.1)/12,.6,-D/2+.55+j*(D-1.1)/5,H,.457);
  k.box(22.4,H,7.97,{p:[-.6,.6+H/2,0],...flat(0xd9ccb2)});k.box(.1,3.8,2,{p:[10.62,2.5,0],...flat(0x2a1c12)});
  k.box(W-.1,.85,D-.1,{p:[0,.6+H+.42,0],...flat(ANDESITE)});k.box(W-.2,.8,D-.2,{p:[0,.6+H+1.24,0],...flat(0xcfc0a2)});
  // the blocks between the reliefs
  if(!LIGHT)for(const [n,L,q] of[[24,W,D/2],[10,D,W/2]])for(let i=0;i<=n;i++)for(const e of[-1,1]){const u=-L/2+.3+i*(L-.6)/n;k.box(L===W?.5:.12,.78,L===W?.12:.5,{p:L===W?[u,.6+H+1.24,e*q]:[e*q,.6+H+1.24,u],...flat(0x3f5f78)})}
  k.box(W+.9,.3,D+.9,{p:[0,.6+H+1.8,0],...flat(ANDESITE)});pitched(k,W+.9,D+.9,2.1,.6+H+1.95,0xd3c4a6);
  put(k,TEMPLE.x,TEMPLE.z)
}
// A market porch, a small copy of the hall of columns at Assos.
function porch(put: Put){
  const k=new Timber(),{x,z,ry}=PORCH,L=11,D=4.6,F=-D/2+.4,c=0xd8c7a4;
  for(let i=0;i<2;i++)k.box(L+1-i*.6,i?.2:1.5,D+1-i*.6,{p:[0,i?.12:-.73,0],...flat([0xa99a82,0xcbbda3][i])});
  const wash=(q: T.Color,a: number,b: number,d: number)=>q.multiplyScalar(.82+.26*noise((a+d)*.7,Math.floor(b/.5)*1.9));
  k.box(L,2.7,.42,{p:[0,1.55,D/2-.25],...flat(0xcbb48c)});paint(k,wash);for(const e of[-1,1]){k.box(.42,2.7,D-1.4,{p:[e*(L/2-.21),1.55,.45],...flat(0xcbb48c)});paint(k,wash)}
  for(let i=0;i<6;i++)column(k,-L/2+.4+i*(L-.8)/5,.2,F,2.7,.2,c);
  k.box(L,.3,.5,{p:[0,3.05,F],...flat(c)});pitched(k,L+.8,D+.8,1.05,3.18,c);
  for(let i=0;i<3;i++){const u=-3.4+i*3.4;k.box(1.7,.08,.8,{p:[u,1.0,.4],...wood(PALE)});for(const e of[-.7,.7])k.bar([u+e,.2,.4],[u+e,1,.4],.05,wood(DARK),6);for(let j=0;j<7;j++)k.ball(.1,{p:[u-.6+j*.2,1.12,.3+.18*(j&1)],c:[0xc2571f,0x8a9a3a,0x7a2f4a][i],m:0,ro:.8,w:.02},7);amphora(k,u+1.3,.2,.9,.95,[.05,i,.05])}
  put(k,x,z,ry);solid({x,z,hx:L/2+.5,hz:D/2+.5,ry});const s=Math.sin(ry),q=Math.cos(ry);for(let i=0;i<5;i++){const u=-4.4+i*2.2;COL.push({stone:true,x:x+u*q+1.4*s,z:z-u*s+1.4*q,r:1.15,y0:height(x,z)-1,y1:height(x,z)+3.6})}
}
// Water from the hills runs into a stone basin under a little roof.
function fountain(put: Put){
  const k=new Timber(),{x,z,ry}=FOUNTAIN,c=0xcdbd9c;k.box(3.6,1.2,2.6,{p:[0,-.42,0],...flat(0xa99a82)});k.box(3.2,2.5,.4,{p:[0,1.4,.9],...flat(c)});paint(k,(q,a,b)=>q.multiplyScalar(.82+.26*noise(a*.9,Math.floor(b/.42)*1.9)));
  for(const e of[-1,1]){k.box(.36,2.5,1.1,{p:[e*1.42,1.4,.35],...flat(c)});column(k,e*1.4,.18,-.95,2.45,.15,0xd8c7a4)}
  for(const [w,d,u,v] of[[2.4,.16,0,-.6],[2.4,.16,0,.55],[.16,1.2,-1.12,0],[.16,1.2,1.12,0]])k.box(w,.62,d,{p:[u,.48,v],...flat(0xbcae96)});k.box(2.2,.04,1.1,{p:[0,.68,0],c:0x2f6470,m:.1,ro:.12,w:0});
  for(const e of[-.6,.6]){k.ball(.15,{p:[e,1.35,.66],s:[1,1,.8],c:0x8a6a35,m:.7,ro:.45,w:.3},10);k.bar([e,1.3,.52],[e,.68,.28],.025,{c:0xb9d6dc,m:.1,ro:.1,w:0},5)}
  k.box(3.4,.22,2.5,{p:[0,2.72,0],...flat(0xd8c7a4)});pitched(k,3.7,2.8,.75,2.83,c);amphora(k,-1.5,.15,-1.5,1,[.05,1,.05]);amphora(k,1.1,.15,-1.6,.9,[.05,2,.05]);
  put(k,x,z,ry);solid({x,z,hx:1.9,hz:1.5,ry});COL.push({stone:true,x,z,r:1.5,y0:height(x,z)-1,y1:height(x,z)+3.2})
}
// The tomb of Publius Varus at Assos, 1st century BC: a plain block of the local stone under a tall curved roof, with benches in
// front for those who came to remember him.
function memorial(M: Masonry,stand: Stand,put: Put){
  const {x,z,ry}=SHRINE,k=new Timber(),H=.52;stand(x,z,ry);
  M.box(4.6,1.2,4.6,{p:[0,-.4,0],tint:CHALK[1],rough:.03});for(let i=0;i<5;i++)course(M,4,1.62,.2+i*H,H,.55);M.box(3.9,.26,3.9,{p:[0,2.92,0],tint:CHALK[2],rough:.02});
  for(let i=0;i<6;i++){const w=3.2*(1-i/6)**.62;M.box(w,.36,w,{p:[0,3.22+i*.35,0],tint:chalk(),rough:.03})}
  k.box(.95,1.75,.12,{p:[0,1.08,-1.66],...flat(0x2b1c12)});k.box(1.3,.2,.2,{p:[0,2.05,-1.68],...flat(0xd8c7a4)});k.ball(.2,{p:[0,5.45,0],s:[1,1.3,1],...flat(0xd8c7a4)},10);
  for(const e of[-1,1])M.box(.5,.45,2,{p:[e*1.7,.35,-3.2],tint:chalk(),rough:.03});put(k,x,z,ry);
  solid({x,z,hx:2.2,hz:2.2,ry});COL.push({stone:true,x,z,r:1.8,y0:height(x,z)-1,y1:height(x,z)+4.6})
}
// The mound of Protesilaos, the first Greek to die at Troy. Such mounds stood near the shore for sailors to see.
function tomb(M: Masonry,stand: Stand){
  const {x,z,r}=TOMB,n=LIGHT?16:30;
  for(let i=0;i<n;i++){const a=i/n*6.283,u=x+Math.sin(a)*r,v=z+Math.cos(a)*r;stand(u,v,a);M.box(3.2,1.2,.9,{p:[0,.25,0],rough:.07,b:.07,tint:chalk()})}
  stand(x,z,.1);M.box(2.4,.6,1.7,{p:[0,.1,0],tint:CHALK[1],rough:.03});M.box(1.5,4.2,.5,{p:[0,2.4,0],tint:CHALK[2],rough:.02});M.box(1.9,.4,.75,{p:[0,4.7,0],tint:CHALK[0],rough:.02});
  COL.push({stone:true,x,z,r:.7,y0:height(x,z)-.5,y1:height(x,z)+4});solid({x,z,r:1.4})
}

// ---------- trees ----------
// A tree with leaves. Its crown is a handful of round boughs, [x, y, z, radius], each a dark heart under a coat of single leaves.
interface Kind{bark:number[];stem:number[][];thick:number;crown:number[][];leaf:[long:number,wide:number];tones:number[];coat:number;squash?:number}
// What grows along the Dardanelles: Turkish pine, valonia oak, olive, oriental plane and cypress.
const KINDS={
  pine:{bark:[0x7d5239,0x8f6146],stem:[[0,0,0],[.1,1.6,.05],[.5,3.4,.2],[.6,5.2,.2]],thick:.24,crown:[[-1.1,5.6,.3,1.25],[2.1,5.6,-.2,1.25],[.5,5.7,1.7,1.25],[.4,5.7,-1.5,1.25],[.6,6.2,.2,1.5]],leaf:[.42,.10],tones:[0x55752f,0x67873a,0x466528],coat:1.25,squash:.40},
  oak:{bark:[0x5d5043,0x6f6152],stem:[[0,0,0],[.1,1.1,0],[-.05,2.2,.05],[.1,3.2,0]],thick:.3,crown:[[-1.5,2.9,.2,1.35],[1.4,3.0,.5,1.4],[.2,2.9,-1.5,1.3],[-.2,3.1,1.5,1.3],[-.6,4.1,-.3,1.4],[.7,4.2,.2,1.35]],leaf:[.36,.19],tones:[0x4d6b2c,0x5f7f38,0x3e5a26,0x77873f],coat:1.1,squash:.8},
  olive:{bark:[0x776a5a,0x8b7d6b],stem:[[0,0,0],[.22,.6,.1],[-.05,1.2,.15],[.25,1.9,0]],thick:.27,crown:[[-1.0,2.0,.2,.85],[.95,2.1,.4,.9],[.2,2.0,-.95,.8],[-.1,2.75,.2,1.0],[.5,2.7,-.4,.8]],leaf:[.30,.085],tones:[0x7c8c62,0x98a583,0x65784c,0xaab596],coat:1.35,squash:.85},
  plane:{bark:[0xb5a88c,0x9c8f72,0xcfc4aa],stem:[[0,0,0],[-.1,1.6,0],[.1,3.2,.1],[0,5,0]],thick:.38,crown:[[-1.9,3.9,.4,1.6],[1.9,4.0,-.3,1.65],[.3,3.8,1.9,1.5],[-.3,4.0,-1.9,1.5],[-.9,5.6,.2,1.7],[1.0,5.8,.3,1.6],[.1,6.6,-.2,1.6]],leaf:[.27,.19],tones:[0x64883a,0x7a9d48,0x54762f],coat:1.05,squash:.88},
  cypress:{bark:[0x5f4b3a],stem:[[0,0,0],[0,2,0],[0,5,0],[0,7,0]],thick:.14,crown:[[0,1.2,0,.62],[.03,2.1,0,.72],[0,3.0,.03,.74],[-.03,3.9,0,.70],[0,4.8,0,.61],[0,5.7,0,.49],[0,6.5,0,.35],[0,7.2,0,.2]],leaf:[.34,.075],tones:[0x35502a,0x42603a,0x2b4424],coat:1.5,squash:1.25}
} satisfies Record<string,Kind>;
// Those near the houses: a plane tree gives shade by the pier and by the harbour, olives grow between the houses and cypresses
// beside the way up. [x, z, size]
const GROVE: [keyof typeof KINDS,number[][]][]=[
  ['plane',[[31,-49.5,1],[144.5,-79,.95]]],
  ['olive',[[-27,-62.5,1.15],[-9.5,-49,1],[10.5,-49.5,1.05],[50,-63,1.1],[-47,-61,1.2],[124,-62,1],[140,-60,1.1],[155,-72,1]]],
  ['oak',[[-71,-69.5,1],[72,-66,1],[-30,-49,.9]]],['pine',[[-52,-52,1.1],[60,-54,1.1],[110,-62,1]]],['cypress',[[48,-50,1],[-46,-51,.95],[166,-61,1],[175.5,-70,.9]]]
];
function leafy(o: Kind,fine: boolean){
  const L=new Leaves(),seg=fine?7:4,bark=o.bark.map(c=>new T.Color(c)),tones=o.tones.map(c=>new T.Color(c)),squash=o.squash??1,low=Math.min(...o.crown.map(b=>b[1]-b[3])),top=Math.max(...o.crown.map(b=>b[1]+b[3]));
  const limb=(P: number[][],r0: number,r1: number)=>{const b=L.P.length/3;P.forEach(([x,y,z],j)=>{const r=r0+(r1-r0)*j/(P.length-1);for(let i=0;i<seg;i++){const a=i/seg*6.283;L.v([x+Math.cos(a)*r,y-(j?0:.5),z+Math.sin(a)*r],[Math.cos(a),.1,Math.sin(a)],bark[(i+j)%bark.length],lr(.75,1.1))}if(j)for(let i=0;i<seg;i++){const a=b+(j-1)*seg+i,c=b+(j-1)*seg+(i+1)%seg;L.I.push(a,a+seg,c,c,a+seg,c+seg)}})};
  limb(o.stem,o.thick,o.thick*.45);
  if(fine)for(const [x,y,z] of o.crown){const f=o.stem.findLast(p=>p[1]<y-.5)||o.stem[0];limb([f,[(f[0]+x)/2,(f[1]+y)/2+.1,(f[2]+z)/2],[x,y,z]],o.thick*.42,o.thick*.12)}
  const heart=tones[2].clone().multiplyScalar(.42),e=V(),n=V(),side=V(),way=V(),c=new T.Color();
  for(const [x,y,z,r] of o.crown){
    const tall=r*squash,b=L.P.length/3,ring=fine?8:5;
    // the heart
    for(const [v,q] of[[-.62,.42],[0,.74],[.55,.5]])for(let i=0;i<ring;i++){const a=i/ring*6.283;L.v([x+Math.cos(a)*r*q,y+tall*v,z+Math.sin(a)*r*q],[Math.cos(a)*.8,.3+v,Math.sin(a)*.8],heart,.8+.5*v,.2)}
    const cap=L.v([x,y+tall*.78,z],[0,1,0],heart,1.2,.2);for(let j=0;j<2;j++)for(let i=0;i<ring;i++){const a=b+j*ring+i,d=b+j*ring+(i+1)%ring;L.I.push(a,a+ring,d,d,a+ring,d+ring)}for(let i=0;i<ring;i++)L.I.push(b+2*ring+i,cap,b+2*ring+(i+1)%ring);
    // the leaves
    const big=fine?1:LIGHT?4.2:2.4,[l0,w0]=o.leaf,l=l0*(fine?1:big*.85),w=w0*(fine?1:big*1.35),count=Math.round(o.coat*12.57*r*r/(l*w*.5)*(fine?.62:.5));
    for(let i=0;i<count;i++){const v=1-2*(i+.5)/count,a=i*2.39996+lr(-.2,.2);if(v<-.72)continue;const q=Math.sqrt(1-v*v),d=lr(.72,1.06);e.set(Math.cos(a)*q,v,Math.sin(a)*q);
      const px=x+e.x*r*d,py=y+e.y*tall*d,pz=z+e.z*r*d;n.set(e.x+px*.25,e.y+.35,e.z+pz*.25).normalize();
      way.set(lr(-1,1),lr(-.7,1),lr(-1,1)).addScaledVector(e,.7).normalize();side.crossVectors(way,n).normalize().multiplyScalar(w/2);way.multiplyScalar(l);
      c.copy(tones[i%tones.length]);const s=lr(.8,1.15)*(.52+.55*(py-low)/(top-low))*(.55+.5*d),k=.25+.3*(py/top),m=[n.x,n.y,n.z];
      const p0=L.v([px,py,pz],m,c,s*.75,k),p1=L.v([px+way.x*.5+side.x,py+way.y*.5+side.y,pz+way.z*.5+side.z],m,c,s,k),p2=L.v([px+way.x*.5-side.x,py+way.y*.5-side.y,pz+way.z*.5-side.z],m,c,s,k),p3=L.v([px+way.x,py+way.y,pz+way.z],m,c,s*1.12,k);L.I.push(p0,p1,p2,p1,p3,p2)}
  }
  return L.geometry()
}

// The cliffs, the stacks with what grows on them, and the mountains beyond the strait.
export function cliffs(scene: T.Scene,mat=skin('rock') as T.Material){
  const {rock,tops}=stacks(height,LIGHT),// what this was made for is loose stones, so the picture on it is stretched to the size of a cliff
    plain=(k: string)=>{const m=ground(true);m.fragmentShader=m.fragmentShader.replace('*.4)',k);m.vertexShader=m.vertexShader.replace('vec3(.62,.60,.56)','vec3(.98,.92,.80)');return m},
    lay=(g: T.BufferGeometry,size: number,cast=true)=>{const m=new T.Mesh(g,LIGHT?plain(cast?'*.05)':'*.0045)'):mat);m.castShadow=cast&&!LIGHT;m.receiveShadow=!LIGHT;if(size&&!LIGHT)tiles(scene,m,size);else scene.add(m)};
  lay(rock,300);lay(ranges(LIGHT),0,false);if(LIGHT)return;
  lay(faces(terrain,-160,212,-140,-18,.42,3.2),190);lay(faces(terrain,20,66,-246,-198,.42,3),190);lay(faces(terrain,-270,250,-420,-256,.9,5),400);
  const d=new T.Object3D(),leaf=skin('sprig');
  const q=new T.InstancedMesh(bush('mastic'),leaf,tops.length);
  tops.forEach(([x,y,z],i)=>{d.position.set(x,y-.15,z);d.rotation.set(0,i*2.4,0);d.scale.setScalar(1.4*(.6+.7*(i*.37%1))*(Math.abs(x)>200?1.9:1));d.updateMatrix();q.setMatrixAt(i,d.matrix)});
  q.castShadow=q.receiveShadow=true;q.computeBoundingSphere();q.userData.scatter=true;scene.add(q)
}

export function buildCoast(scene: T.Scene,contacts: {convoy:(x: number,z: number,yaw: number,ox?: boolean)=>void},part?: Part): Built{
  const out={cover:[],solid:[]} as unknown as Built,mat=skin('rock') as T.MeshStandardMaterial,{vast,near}=part?{} as Partial<ReturnType<typeof layGround>>:layGround(scene,mat,out);
  const loose=LIGHT?ground(true):mat,d=new T.Object3D(),drifts=new Drifts();
  const steep=(x: number,z: number)=>Math.hypot(height(x+.6,z)-height(x-.6,z),height(x,z+.6)-height(x,z-.6))/1.2;
  // The same for looks alone, straight from the shape of the land: height() keeps every corner it is asked for.
  const tilt=(x: number,z: number,y: number)=>Math.hypot(terrain(x+.8,z)-y,terrain(x,z+.8)-y)/.8;
  const inst=(g: T.BufferGeometry,m: T.Material,list: T.Matrix4[],size=120,cast=true)=>{
    if(m===loose&&LIGHT){const n=g.attributes.position.count;g.setAttribute('aOcc',new T.BufferAttribute(new Float32Array(n),1));g.setAttribute('aCl',new T.BufferAttribute(new Float32Array(n*3),3))}
    const patch=new Map<string,T.Matrix4[]>();for(const k of list){const e=k.elements,q=size?Math.floor(e[12]/size)+','+Math.floor(e[14]/size):'';(patch.get(q)||patch.set(q,[]).get(q)!).push(k)}
    for(const L of patch.values()){const q=new T.InstancedMesh(g,m,L.length);L.forEach((k,i)=>q.setMatrixAt(i,k));q.castShadow=cast;q.receiveShadow=!LIGHT;q.computeBoundingSphere();q.userData.scatter=true;q.userData.small=!!g.attributes.aW||list.length>1500;scene.add(q)}};
  const scatter=(n: number,f: (c: number)=>false | [x: number,z: number,s: number,sink?: number,flat?: number,thin?: number])=>{const a: T.Matrix4[]=[];for(let t=0;t<n*14&&a.length<n;t++){const p=f(a.length);if(!p)continue;const [x,z,s,sink=0,flat=0,thin=1]=p;d.position.set(x,(z<-262||Math.abs(x)>140?terrain:height)(x,z)-sink,z);d.rotation.set(flat*lr(-.3,.3),lr(0,6.283),flat*lr(-.3,.3));d.scale.set(s*lr(.85,1.2)*thin,s*lr(.8,1.15),s*lr(.85,1.2)*thin);d.updateMatrix();a.push(d.matrix.clone())}return a};
  // Where raiders find cover on the beach: boats pulled ashore, walls and stacked cargo. [x, z, kind]
  const COVER: number[][]=[[-82,-73,0],[-66,-66,1],[-45,-70,2],[-24,-73,0],[-13,-66,1],[8,-69,2],[27,-67,0],[45,-73,1],[63,-68,2],[78,-70,0],[95,-83,1]];
  const pads=[[-58,-73],[-32,-71],[-3,-74],[24,-75],[54,-72],[82,-79],[104,-93]];
  const keep=[...GROVE.flatMap(([,l])=>l.map(([x,z])=>[x,z,1.1])),...HOUSES.map(o=>[o.x,o.z,5]),...COVER.map(([x,z])=>[x,z,2.6]),...pads.map(([x,z])=>[x,z,3.4]),...PERCHES.map(p=>[p.x,p.z,5.5]),...SITES,...BEACHES.map(x=>[x,shore(x)+3,4]),[-107,-96,6],[JETTY[0][0],JETTY[0][1],4]];
  const yard=(x: number,z: number)=>Math.hypot(x*.36,z+56)<13;
  const open=(x: number,z: number,r: number)=>!yard(x,z)&&keep.every(([a,b,q])=>(a-x)**2+(b-z)**2>(q+r)**2)&&free(x,z,r*.8);

  // ---------- everything built ----------
  const still: [T.BufferGeometry,T.Matrix4][]=[],put: Put=(k,x,z,ry=0,dy=0)=>{still.push([LIGHT?simplify(k.done(),.07*COARSE):indexed(k.done()),new T.Matrix4().makeRotationY(ry).setPosition(x,height(x,z)+dy,z)])};
  const M=new Masonry(),stand: Stand=(x,z,ry=0,dy=0)=>M.m.makeRotationY(ry).setPosition(x,height(x,z)+dy,z);
  HOUSES.forEach((o,n)=>house(o,n,M,stand,put));
  lighthouse(M,stand,put,-107,-96);
  beacon(M,stand,put,GATE[0],.35);beacon(M,stand,put,GATE[1],.35);
  wreck(put,-41,-104);
  porch(put);fountain(put);memorial(M,stand,put);tomb(M,stand);
  // The moles are faced with blocks and end in the beacons.
  const quay=([[a,b],[c,e]]: [XZ,XZ],half: number,top: number)=>{const L=Math.hypot(c-a,e-b),ry=Math.atan2(c-a,e-b);M.m.makeRotationY(ry).setPosition(a,0,b);
    for(let s=0;s<L;s+=1.55)for(const q of[-1,1])for(let j=0;j<3;j++)M.box(.8,.78,1.52,{p:[q*(half+.12*(2-j)),top-.42-j*.8,s+.77+(j&1)*.6],rough:.05,b:.06,tint:chalk(),stain:.4,floor:0})};
  quay(MOLES[0],2.2,2.2);quay(MOLES[1],2.2,2.2);
  // ---------- the pier ----------
  {const [[x,z0],[,z1]]=JETTY,L=z0-z1,k=new Timber(),y=2.02;
   for(let i=0;i<L/.32;i++)k.box(3.5+lr(-.12,.12),.075,.295,{p:[lr(-.05,.05),y,-i*.32],...wood([WOOD,PALE,0x7a5a3a][i%3])});
   for(let i=0;i<=L/3.2;i++)for(const e of[-1,1]){k.bar([e*1.72,-3,-i*3.2],[e*1.72,y+(i%2?.55:.95),-i*3.2],.13,wood(DARK),8);if(i%2===0)coil(k,[e*1.72,y+.25,-i*3.2],[e*1.72,y+.5,-i*3.2],.14,.022,4)}
   for(const e of[-1,1])k.bar([e*1.6,y-.16,.3],[e*1.6,y-.16,-L],.09,wood(DARK),6);
   // the platform at its end, and what waits there to be loaded
   for(let i=0;i<24;i++)k.box(7.2*Math.sqrt(1-((i-11.5)/13.5)**2),.075,.295,{p:[0,y+.01,-L-3.6+i*.31],...wood([PALE,WOOD,0x7a5a3a][i%3])});
   still.push([LIGHT?simplify(k.done(),.07*COARSE):indexed(k.done()),new T.Matrix4().setPosition(x,0,z0)])}
  // nets drying, jars and crates between the houses and the water
  for(const [x,z,ry] of [[-11,-60.5,.2],[13,-60,-.25],[33,-61,.1]]){const k=new Timber();for(const u of[-2.4,0,2.4])k.bar([u,-.3,0],[u+lr(-.05,.05),1.9,0],.055,wood(DARK),6);k.bar([-2.6,1.8,0],[2.6,1.84,0],.035,wood(PALE),6);
    for(let i=0;i<=13;i++)cord(k,[[-2.4+i*.37,1.8,0],[-2.3+i*.35,1.0-.12*Math.sin(i*.24*3),.16],[-2.4+i*.37,.12,.32]],.010,{c:0x8f8a6a},6,3);for(let j=0;j<8;j++)cord(k,Array.from({length:7},(_,i)=>[-2.4+i*.8,1.62-j*.2-.06*Math.sin(i*1.6),.02+j*.04]),.010,{c:0x8f8a6a},12,3);
    for(let i=0;i<7;i++)k.ball(.075,{p:[-2.3+i*.76,.10,.33],c:0xb4623a,m:0,ro:.8,w:.02},8);put(k,x,z,ry);solid({x,z,hx:2.6,hz:.2,ry,top:1.8})}
  for(const [x,z] of [[6.4,-58.5],[7,-58.9],[-9,-57],[29.5,-58],[-28,-60],[48.5,-60]]){const k=new Timber();amphora(k,0,-.05,0,lr(.85,1.05),[lr(-.08,.08),lr(0,6),lr(-.08,.08)]);amphora(k,.5,-.05,.2,.9,[lr(-.08,.08),lr(0,6),1.5]);crate(k,.8,.5,.6,[-.8,.25,.1],lr(0,3),lr(0,5)|0);put(k,x,z);solid({x:x-.2,z,r:.85,top:.9})}

  // ---------- cover on the beach ----------
  COVER.forEach(([x,z,kind],n)=>{const ry=lr(-.3,.3);
    if(kind===0){boatOnBeach(put,x,z,1.5708+ry,[0x3d6a78,0x8f3d2c,0x4d6a45,0xb08a3e][n%4])}
    else if(kind===1){stand(x,z,ry);solid({x,z,hx:2.05,hz:.42,ry,top:1.35});for(let i=0;i<34;i++){const row=i/9|0,u=-1.75+(i%9)*.44+(row%2)*.2;if(row===3&&Math.abs(u)>1||u>1.95)continue;M.box(lr(.38,.56),.36,lr(.55,.78),{p:[u,.13+row*.33,lr(-.05,.05)],r:[lr(-.06,.06),lr(-.12,.12),lr(-.05,.05)],rough:.05,b:.07,tint:chalk()})}}
    else{const k=new Timber();solid({x,z,hx:1.7,hz:.72,ry,top:1.3});for(let i=0;i<5;i++)crate(k,lr(.8,1.05),.62,.9,[-1.25+i*.98-(i>2?2.4:0),i>2?.93:.3,lr(-.1,.1)],lr(-.15,.15),i);for(const u of[-1.6,1.7])amphora(k,u,-.05,.75,1,[.1,u,.05]);put(k,x,z,ry)}
    out.cover.push(V(x,0,z));if(kind){for(const o of[-1.3,0,1.3])COL.push({stone:kind===1,x:x+Math.cos(ry)*o,z:z-Math.sin(ry)*o,r:.62,y0:height(x,z)-1,y1:height(x,z)+1.25});OBST.push({x,z,r:2.2})}});
  // ---------- the posts, each behind something to sit behind ----------
  for(const p of PERCHES){const {name,x:X,z:Z,y:Y}=p,to=LOOK[name],front=Math.atan2(to[0]-X,-(to[1]-Z)),k=new Timber(),pier=name==='Pier';
    M.m.makeTranslation(X,Y,Z);
    for(const [n,y,wide] of [[13,0,86],[10,.36,66]] as const)for(let i=0;i<n;i++){const a=front+(-wide+2*wide*i/(n-1))*Math.PI/180,u=Math.sin(a)*3.25,v=-Math.cos(a)*3.25;
      if(pier){if(!y)crate(k,.68,.72,.55,[u,.42,v],-a,i);continue}
      M.box(lr(.62,.82),.42,lr(.40,.52),{p:[u,.13+y,v],r:[lr(-.07,.07),-a+lr(-.12,.12),lr(-.07,.07)],rough:.05,b:.08,tint:chalk()})}
    const f=front+2.6,u=Math.sin(f)*2.9,v=-Math.cos(f)*2.9;k.bar([u,-.3,v],[u+.02,2.9,v+.05],.045,wood(DARK),7);pennant(k,[u+.02,2.86,v+.05],{l:2,w:.55,c:0x2f6f86});
    put(k,X,Z);OBST.push({x:X,z:Z,r:4.4})}
  // ---------- the ledge ----------
  M.m.identity();for(let i=0;i<34;i++){const x=-11+i*.68,z=-14.2+Math.abs(x)*.12+lr(-.12,.12),y=height(x,z);for(let l=0;l<2;l++)M.box(lr(.62,.8),.33,lr(.42,.56),{p:[x+(l%2)*.3,y+.13+l*.31,z+lr(-.05,.05)],r:[lr(-.05,.05),lr(-.2,.2),lr(-.05,.05)],b:.05,rough:.045,chip:.35,tint:chalk()})}
  out.brazier=camp(skin,scene,height,6,-3,-.35);
  // ---------- a few houses on the far shore, and the temple above them ----------
  {const k=new Timber(),lots: XZ[]=[];for(let i=0;i<400&&lots.length<22;i++){const x=lr(-88,60),z=farShore(x)-8-30*lr()**1.5;if(height(x,z)<.7||height(x,z)>9||lots.some(([a,b])=>Math.hypot(a-x,b-z)<8)||SITES.some(([a,b,r])=>Math.hypot(a-x,b-z)<r+4))continue;
     lots.push([x,z]);const n=lots.length,w=lr(5,7.5),h=lr(2.5,3.4),e=lr(4.2,5.4),t=new Timber(),wash=[0xe3d6ba,0xd6c39d,0xe9e1d0,0xcbb48c][n%4];
     t.box(w,h+2,e,{p:[0,h/2-1,0],...flat(wash)});t.box(1,1.9,.1,{p:[lr(-1.2,1.2),.95,e/2+.02],...flat([0x4b3423,0x2f5a63][n%2])});for(const u of[-1,1])t.box(.55,.6,.1,{p:[u*w*.36,1.75,e/2+.02],...flat(0x2b1c12)});pitched(t,w+.7,e+.8,1.05,h,wash);
     const m=new T.Matrix4().makeRotationY(lr(-.45,.45)).setPosition(x,height(x,z),z);for(const g of t.g)g.applyMatrix4(m);k.g.push(...t.g)}
   still.push([LIGHT?simplify(k.done(),.4*COARSE):indexed(k.done()),new T.Matrix4()])}
  temple(put);
  {const m=new T.Mesh(LIGHT?simplify(M.geometry(),(_x,_y,z: number)=>(z<-100?.4:.10)*COARSE):M.geometry(),skin('stone') as T.MeshStandardMaterial);m.castShadow=m.receiveShadow=true;if(LIGHT)split(scene,m,m.material);else tiles(scene,m,40)}

  // The worker that shapes the sea does the cliffs as well, and what it made comes in here.
  if(part)mark(scene,'batch');else cliffs(scene,mat);

  // ---------- rocks, trees and grass ----------
  const rough=boulder(LIGHT?0:2,12),fine=boulder(LIGHT?1:5,20);
  const stones=scatter(520,c=>{const near=c<30,x=near?lr(-26,26):lr(-190,200),z=near?lr(-22,28):lr(-120,-42),y=height(x,z);if(near?y<11.5||Math.hypot(x,z-2)<15:y<.2)return false;const s=near?lr(.25,.8):.22+lr()**5*2.6;if(!near&&(steep(x,z)>1.1||!open(x,z,s*1.25)))return false;if(s>.3)solid({x,z,r:s*1.25,rock:1,top:s*.75});return[x,z,s,s*.14,1]});
  // boulders in the surf below every cliff
  const surf=scatter(420,c=>{const a=c%5,x=a<2?lr(-150,-70):a<4?lr(-190,210):lr(88,125),z=a===3?farShore(x)+lr(-2,6):shore(x)-lr(-1,6),s=.35+lr()**3*2.2;if(Math.abs(x)<92&&a!==3&&x>-84||keep.some(([p,q,r])=>(p-x)**2+(q-z)**2<(r+s)**2)||height(x,z)<-2.6||GATE.some(([p,q])=>Math.hypot(p-x,q-z)<9))return false;return[x,z,s,s*.2,1]});
  const foot=scatter(LIGHT?30:110,c=>{const [a,b,r]=STACKS[c%STACKS.length],t=lr(0,6.283),q=r*lr(.9,1.3),x=a+Math.cos(t)*q,z=b+Math.sin(t)*q;return[x,z,lr(.8,2.6),.3,1]});
  const span=(m: T.Matrix4)=>Math.hypot(m.elements[8],m.elements[9],m.elements[10]);
  inst(fine,loose,[...stones,...surf].filter(m=>span(m)>.8));inst(rough,loose,[...[...stones,...surf].filter(m=>span(m)<=.8),...foot]);
  const leaf=skin(LIGHT?'palm':'sprig'),grown=(k: keyof typeof KINDS,fine: boolean,form=0)=>LIGHT?leafy(KINDS[k],fine):grow(k,fine,form);
  const tree=(g: T.BufferGeometry,x: number,z: number,s: number,thin: number,n: number)=>{solid({x,z,r:.32*s});OBST.push({x,z,r:.5});COL.push({x,z,r:.22*s,y0:height(x,z),y1:height(x,z)+5*s});d.position.set(x,height(x,z)-.1,z);d.rotation.set(0,n*2.4,0);d.scale.set(s*thin,s,s*thin);d.updateMatrix();inst(g,leaf,[d.matrix.clone()])};
  for(const [kind,list] of GROVE){const g=[0,1].map(f=>LIGHT&&f?null!:grown(kind,!LIGHT,f));list.forEach(([x,z,k],n)=>tree(g[LIGHT?0:n%2],x,z,k,1,n))}
  const slope=(x: number,z: number,s: number)=>{const y=height(x,z),k=steep(x,z);return y>2.6&&y<70&&k<1.05&&fbm(x*.024+3,z*.024,3)>.43&&(z<farShore(x)-12||z>shore(x)+15)&&Math.hypot(x,z-4)>36&&PERCHES.every(p=>Math.hypot(p.x-x,p.z-z)>8+s)&&Math.hypot(x+107,z+96)>8&&!yard(x,z)&&SITES.every(([a,b,r])=>Math.hypot(a-x,b-z)>r+s)};
  const far=()=>[lr()<.2?lr(-430,430):lr(-260,260),lr()<.62?lr(-470,-262):lr(-128,60)] as XZ;
  // Pines on the heights, oaks lower down and olives in the last fields above the beach.
  const wild=(kind: keyof typeof KINDS,n: number,a: number,b: number,s0: number,s1: number,seed: number)=>inst(grown(kind,false,seed),leaf,scatter(LIGHT?n*.22|0:n,()=>{const [x,z]=far(),s=lr(s0,s1),y=height(x,z);return y>=a&&y<=b&&slope(x,z,s)&&fbm(x*.03+seed,z*.03,2)>.44&&[x,z,s,.15]}),LIGHT?120:420);
  wild('pine',480,7,70,.85,1.5,3);if(!LIGHT)wild('pine',330,5,70,.8,1.3,4);wild('oak',360,3,34,.8,1.4,11);wild('olive',230,2.6,16,.9,1.5,23);wild('cypress',80,3,30,.8,1.3,41);
  const grass=skin('tussock'),seeds=Array.from({length:104},()=>lr()),blade=(c: number,most: number): false | [number,number,number,number]=>{const near=c<most*.05,x=near?lr(-26,26):lr(-125,125),z=near?lr(-24,30):lr(-110,-40),y=height(x,z);
    if(near&&(y<11.5||Math.hypot(x,z)<5)||!near&&(y<1.5||fbm(x*.045,z*.045,2)*.7+fbm(x*.31,z*.31,2)*.3<.47)||!near&&!open(x,z,.2)||(near?steep(x,z)>1.1:tilt(x,z,y)>.8))return false;return[x,z,near?lr(.25,.5):lr(.35,.95)*(LIGHT?1:.8),.03]};
  if(LIGHT)inst(tussock(seeds,0x7d7a34,0xb8a657),grass,scatter(600,c=>blade(c,600)));
  else{for(let k=0;k<4;k++){const g=clump(k),c=g.attributes.color,t=k%2?[1.62,1.02,.72]:[1.05,.86,.62];for(let i=0;i<c.count;i++)c.setXYZ(i,c.getX(i)*t[0],c.getY(i)*t[1],c.getZ(i)*t[2]);
     inst(g,skin('fir'),scatter(3600,c=>blade(c,3600)),200,false)}}
  // Scrub on the slopes and along every edge: round mastic, cushions of thyme and broom.
  const scrub=(most: number,low: number,s0: number,s1: number,seed: number)=>scatter(most,()=>{const x=lr(-195,205),z=lr()<.42?lr(-400,-268):lr(-128,34);if(fbm(x*.045+seed,z*.045,2)<.42)return false;const y=terrain(x,z);if(y<low||y>50||!open(x,z,.4)||tilt(x,z,y)>1.25||Math.hypot(x,z-4)<(z<4?40:15)||PERCHES.some(p=>Math.hypot(p.x-x,p.z-z)<11))return false;return[x,z,lr(s0,s1)*(z<-200?1.35:1),.05]});
  if(LIGHT)inst(shrub(),grass,scrub(160,1.7,.7,2.3,9));
  else{inst(bush('mastic'),leaf,scrub(1500,2.2,.9,2.5,9),0);inst(bush('thyme'),leaf,scrub(1500,1.7,.7,1.5,21),0);inst(bush('broom'),leaf,scrub(700,2,.8,1.7,33),0);
    // shingle in drifts along the waterline, and reeds where the ground is wet
    inst(boulder(0,8),loose,scatter(2600,()=>{const x=lr(-125,185),z=shore(x)+lr(-1.5,7),y=terrain(x,z);if(y<-.5||y>1.9||fbm(x*.16,z*.16,2)<.47||GATE.some(([a,b])=>Math.hypot(a-x,b-z)<8))return false;return[x,z,.05+.22*lr()**3,.01,1]}),0,false);
    const reed=clump(2),rc=reed.attributes.color;for(let i=0;i<rc.count;i++)rc.setXYZ(i,rc.getX(i)*1.5,rc.getY(i)*1.2,rc.getZ(i)*.9);
    const reeds=scatter(420,c=>{const [a,b]=([[-88,-72],[118,-83],[156,-82],[-60,-79],[99,-80]] as XZ[])[c%5],x=a+lr(-7,7),z=b+lr(-3,3),y=terrain(x,z);return y>.35&&y<2.6&&tilt(x,z,y)<.7&&keep.every(([p,q,r])=>Math.hypot(p-x,q-z)>r)&&[x,z,lr(.9,1.4),.05]});for(const m of reeds)m.scale(V(1,1.9,1));inst(reed,skin('fir'),reeds,0,false)}

  {const heaps=drifts.geometry();if(!near)part!.heaps!(heaps);else{const bare=near.geometry;if(LIGHT)for(const g of[heaps,bare])g.setAttribute('aCl',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));near.geometry=mergeGeometries([bare,heaps]);bare.dispose()}}
  if(vast&&near){out.ground=[vast,near];near.userData.dry=true;if(!LIGHT){tiles(scene,vast,70);tiles(scene,near,24,true)}out.water=pools(scene,height)}else{mark(scene,'ground');mark(scene,'water')}
  scene.add(joinStill(still));
  for(const o of HOUSES)contacts.convoy(o.x,o.z,o.ry);
  // The convoy's worker has no dice to share here, and both sides say so with the same empty list.
  if(part)part.dealt!(...[] as unknown as [number,number]);
  {const o=HOUSES.find(q=>q.kind==='crew')!,[x,z]=doorstep(o,-1.2);out.mine=V(x,height(x,z),z)}
  const c=Math.cos(-.35),s=Math.sin(-.35);
  out.solid=[[-3,0,.1],[3,0,.1],[-3,4,.1],[3,4,.1],[3.9,.2,.45],[1.4,3,.5],[2.1,3,.45],[-2.2,3,.5],[-1.6,3,.5],[-1,3,.5],[2.72,2.05,.42]].map(([u,v,r])=>({x:6+u*c+v*s,z:-3+v*c-u*s,r}));
  out.solid.push(...SOLIDS.filter(o=>o.rock&&Math.hypot(o.x,o.z-2)<22));
  return out}
