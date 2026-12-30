import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {BANK,pools} from './water.ts';
import {convoy,convoyPlaces,amphora,PROPS,block,Timber,coil,cord} from './wagons.ts';
import {camp} from './camp.ts';
import {solid,free,SOLIDS} from './bodies.ts';
import {LANES,ORIGINS,onLanes,toSegment} from './routes.ts';
import * as T from 'three';
import {PH,V,U,SUN,Kit,hullMat,clamp,sstep,noise,fbm,rnd,seedNow,reseed} from './core.ts';
import {grain} from './wagons.ts';
import {LIGHT,SHARP,mobile,COARSE,lit,ground,simplify,split} from './light.ts';
import type {Collider, Obstacle, Solid, XYZ} from './types.ts';
import {indexed} from './weld.ts';
import {arenaSand} from './sand.ts';
import {buildArena} from './pula.ts';
import {buildHome, fieldsMaterial} from './tuscany.ts';
import {soil} from './farm.ts';
import {grainMat,oliveMat} from './home-flora.ts';
import {adriatic,limestone} from './pula-coast.ts';
import {ARENA,GATES,GREEN,HOME,SHIP,ISLANDS,PERCHES,RIVER,SHELF,goat,stream} from './place.ts';
import {buildVillage,CRACKS,FIELD,GLOW,LAID} from './village.ts';
import {fallMat,relief,RUINED} from './gates.ts';
import {buildCoast,SHORE} from './coast.ts';
import {ISLAND_RADIUS,coast,ship} from './strait.ts';
import {city,saltBlock,heap,mouth,gallery,platform} from './desert.ts';
import {SCANS} from './scans.ts';
import {sprigMat} from './foliage.ts';
import type {Water} from './water.ts';
import type {Court} from './desert.ts';
// Dressing draws from its own generator. The shared rnd() also drives the fight.
let dice=11;export const lr=(a=0,b=1)=>{dice=Math.imul(dice^dice>>>15,dice|1);dice^=dice+Math.imul(dice^dice>>>7,dice|61);return a+(b-a)*(((dice^dice>>>14)>>>0)/4294967296)};
// Looks that came later draw from a seed of their own, so that everything after them lands where it always has.
export const aside=<K>(seed: number,f: ()=>K)=>{const keep=dice;dice=seed;const r=f();dice=keep;return r};
// Where that generator stands. Houses with new looks hand it on as the old ones left it, so rocks and trees stay where they were.
export const deal=(s?: number)=>{if(s!==undefined)dice=s;return dice};
// Shape something with dice of its own, then let the shared ones go by as often as its first version drew them, so that every
// rock and solid after it stays where it was.
export function apart(seed: number,draws: number,f: ()=>void){const keep=dice;dice=seed;f();dice=keep;while(draws--)lr()}
// Whatever f draws from these dice does not count.
export const uncounted=(f: ()=>void)=>{const d=dice;f();dice=d};
// x,z,radius,height
// At the Mountain Gates only the ledge, a crag beside the village and the rocks that hide newcomers. Its ridges are in pass().
const MESAS=ARENA||HOME?[]:SHIP?[[0,6,30,15]]:GATES?[[0,6,30,15],[-62,-52,15,19],[78,-300,10,21],[-74,-268,9,18]]:[[0,6,30,15],[-60,-58,15,19],[-165,-150,44,50],[178,-190,52,62],[-250,-345,70,86],[255,-400,62,72],[-70,-600,60,58],[95,-660,90,100],[-350,-110,80,92],[340,-50,80,78],[75,150,60,46],[-95,160,70,58],
 [78,-300,9,19],[-74,-268,8,15],[-14,-455,14,25],[130,-470,11,30],[-150,-440,12,22]];
// lone towers on the skyline: drawn, but no part of height()
const SKYLINE=GREEN?MESAS:[...MESAS,[-128,-400,14,54],[-101,-418,9,37],[46,-505,13,60],[-300,-250,15,64],[292,-138,13,62],[150,-560,11,66]];
// At the Crossing it moves along with the ship, see game/ship.ts.
export const STATION=ARENA||HOME?V():SHIP?V(...ship(0).p):V(4,0,-62);
// The mound by the entrance of the salt mine, a second post to shoot from. half: how far you may step from
// its middle, foot: how far it reaches, top: how high it stands.
// At the Mountain Gates it stands for the crag you chose last.
export const MOUND=GREEN?{x:PERCHES[0].x,z:PERCHES[0].z,half:2.7,foot:4,top:1.1}:{x:-23.5,z:-60,half:1.25,foot:4,top:1.1};
// Which rocks can reach each 40 m square, in their own order. Most of the desert has none.
const NEAR=new Map<number[][],(number[][] | undefined)[]>();
function reaching(x: number,z: number,mesas: number[][]){
  const i=Math.floor(x/40)+20,j=Math.floor(z/40)+28;if(i<0||j<0||i>39||j>39)return mesas;
  let all=NEAR.get(mesas);if(!all)NEAR.set(mesas,all=Array(1600));
  return all[j*40+i]??=mesas.filter(([a,b,r])=>{const u=Math.max(0,Math.abs(a-(i-19.5)*40)-20),v=Math.max(0,Math.abs(b-(j-27.5)*40)-20);return u*u+v*v<=r*r*4.51})
}
// Everything is worked out only where it counts. The squares carry a margin, so a skipped term is exactly 0 or 1.
// The Mountain Gates: a gorge between steep ridges, a side valley for every way in and a stream.
const WAYS=[...LANES.map(l=>l.line),[...ORIGINS.east,[62,-214],[36,-200]],[...ORIGINS.west,[-41,-200]]];
// How far a point lies from the nearest of them, or a very large number where that is more than 46 m, beyond which pass() does
// not care. Each square of 8 m remembers the few pieces of the ways that can be nearest to a point in it.
const PIECES=WAYS.flatMap(line=>line.slice(1).map((b,i)=>[line[i],b])),CLOSE=new Map<number,typeof PIECES>();
function toWays(x: number,z: number){
  const i=Math.floor(x/8),j=Math.floor(z/8),k=(j+4096)*8192+i+4096;let l=CLOSE.get(k);
  if(!l){const d=PIECES.map(([a,b])=>toSegment(i*8+4,j*8+4,a,b)),m=Math.min(...d);CLOSE.set(k,l=m>52?[]:PIECES.filter((_,n)=>d[n]<m+11.4))}
  let m=1e9;for(const [a,b] of l)m=Math.min(m,toSegment(x,z,a,b));return m
}
function pass(x: number,z: number){
  const far=sstep(26,100,Math.hypot(x-4,z+60)),ds=Math.abs(z-stream(x))*.98,w=Math.abs(x-10*Math.sin(z*.011));
  let h=.62+Math.max(-.27,(fbm(x*.011+7,z*.011+3,3)-.47)*9*far)+(noise(x*.09,z*.09)-.5)*.22;
  const half=70-42*sstep(-330,-450,z);
  if(w>half-22){
    const up=sstep(half-22,half+112,w),dl=toWays(x,z);
    // Sharp crests come from noise folded at its middle.
    const f=1-Math.abs(fbm(x*.0062+11,z*.0062+5,4)-.5)*3.4,g=1-Math.abs(noise(x*.021+3,z*.021+8)-.5)*2;
    h+=up*(52+88*Math.max(0,f)**1.5+20*g*g*up+9*(fbm(x*.045,z*.045,3)-.5))*sstep(9,46,dl)*(sstep(13,60,ds)+.95*sstep(250,330,Math.abs(x)))
  }
  if(z<-430)h+=sstep(-430,-720,z)*(70+90*fbm(x*.008,z*.008+40,4));
  if(x>38&&x<82&&z<-76&&z>-226){const [away,y]=goat(x,z),k=1-sstep(1.9,6.5,away);if(k)h+=(y+(noise(x*.5,z*.5)-.5)*.2-h)*k}
  // A crag with a flat top for each post on the mountains.
  for(const p of PERCHES){const u=x-p.x,v=z-p.z;if(u*u+v*v<400){const r=Math.hypot(u,v),k=1-sstep(SHELF,SHELF+8.5+4*noise(x*.16+5,z*.16),r);if(k)h=r<SHELF?p.y:Math.max(h,h+(p.y-h)*k+1.3*(noise(x*.55,z*.55)-.5)*k*(1-k)*4)}}
  const bed=1-sstep(RIVER[0],RIVER[1],ds);return bed?h+(-.42+.12*noise(x*.4,z*.4)-h)*bed:h
}
export function terrain(x: number,z: number,mesas=MESAS){if(HOME)return soil(x,z);if(ARENA)return 0;const e=(x-4)*(x-4)+(z+62)*(z+62),far=e>8101?1:e<255.9?0:sstep(16,90,Math.hypot(x-4,z+62));
  let h=SHIP?coast(x,z):GATES?pass(x,z):(far?(fbm(x*.006+7,z*.006+3,3)-.5)*7*far:0)+(noise(x*.09,z*.09)-.5)*.25,w=-1;
  mesas=reaching(x,z,mesas);
  for(let i=0;i<mesas.length;i++){const m=mesas[i],r=m[2],H=m[3],dx=x-m[0],dz=z-m[1];if(dx*dx+dz*dz>r*r*4.5)continue;if(w<0)w=noise(x*.034+5,z*.034)*.5+noise(x*.11,z*.11+8)*.16+noise(x*.3,z*.3)*.05;const d=Math.sqrt(dx*dx+dz*dz)/(r*(.72+w*.8));if(d>1.6)continue;
    h=Math.max(h,h*.3+H*(sstep(1.6,.98,d)*.26+sstep(1.0,.94,d)*.34+sstep(.88,.83,d)*.24+sstep(.80,.76,d)*.16)+(noise(x*.2,z*.2)-.5)*.5)}
  if(GREEN)return h;
  const D=x*x+(z+150)*(z+150)>270399?Math.hypot(x,z+150):0;if(D>520){const k=sstep(520,720,D),m=fbm(x*.008,z*.008+40,4);h+=k*(40+150*Math.floor(m*7+sstep(.35,.65,m*7%1))/7)}
  return h}
// Feet, bolts, bodies and dust ask for the ground thousands of times a second. Corners of
// a quarter-metre grid over the battlefield are worked out once, on first use, then blended.
const CELL=4,X0=-140,Z0=-340,NX=280*CELL,NZ=400*CELL;let corners=new Float32Array((NX+1)*(NZ+1)).fill(NaN);
function corner(i: number,j: number){
  const k=j*(NX+1)+i,h=corners[k];
  return h===h?h:corners[k]=terrain(X0+i/CELL,Z0+j/CELL)
}
export const heights=()=>corners,takeHeights=(a: Float32Array<ArrayBuffer>)=>{corners=a};
export function height(x: number,z: number){
  if(HOME)return soil(x,z);if(ARENA)return 0;
  const u=(x-X0)*CELL,v=(z-Z0)*CELL;
  if(!(u>=0&&v>=0&&u<NX&&v<NZ))return terrain(x,z);
  const i=u|0,j=v|0,s=u-i,t=v-j;
  const a=corner(i,j),b=corner(i+1,j),c=corner(i,j+1),d=corner(i+1,j+1);
  return a+(b-a)*s+(c-a+(a-b-c+d)*s)*t
}
// The ground with the mound on it. Only you and your body stand on it, everyone else walks around.
export function mound(x: number,z: number){
  if(GREEN)return height(x,z);
  const u=x-MOUND.x,v=z-MOUND.z,g=height(x,z),d=Math.hypot(u,v)*(.9+.24*noise(u*.6+40,v*.6+7)),k=1-sstep(1.3,MOUND.foot,d);
  return k?g+(height(MOUND.x,MOUND.z)+MOUND.top-g+(noise(u*1.4+9,v*1.4+3)-.5)*.14)*k:g
}
const ROAD=[-520,-400,-300,-220,-150,-110,-80].map(z=>V(4+22*Math.sin((z+62)*.017),0,z));
const LANE: T.Vector3[]=[],road=new T.CatmullRomCurve3(ROAD);for(let i=0;i<=90;i++)LANE.push(road.getPointAt(i/90));
export const onLane=(x: number,z: number,r: number)=>LANE.some(p=>(p.x-x)**2+(p.z-z)**2<r*r);
export const OBST: Obstacle[]=[]; // circles {x,z,r}
MESAS.slice(1).forEach(([x,z,r])=>OBST.push({x,z,r:r*1.42}));
export const COL: Collider[]=[];  // bullet colliders: vertical cylinders {x,z,r,y0,y1}

const smooth=(g: T.BufferGeometry | T.IcosahedronGeometry)=>{g.deleteAttribute('uv');g.deleteAttribute('normal');g=mergeVertices(g);g.computeVertexNormals();return g};
export function rockMat(){if(HOME)return fieldsMaterial();if(ARENA)return arenaSand();const m=new T.MeshStandardMaterial({roughness:.95,metalness:0,envMapIntensity:.8});
  m.onBeforeCompile=s=>{s.uniforms.driftTime=U.time;if(GATES)s.uniforms.sun=U.sun;s.uniforms.tN=U.tN;s.uniforms.tM=U.tM;s.uniforms.tG=U.tG;s.uniforms.tR=U.tR;Object.assign(s.uniforms,PH);if(GREEN)Object.assign(s.uniforms,SCANS);
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aOcc;attribute vec3 aCl;varying float vOc,vL,vI;varying vec3 vW,vNw,vCl;')
    .replace('#include <begin_vertex>',`#include <begin_vertex>
     #ifdef USE_INSTANCING
     vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vNw=mat3(instanceMatrix)*normal;
     #else
     vW=(modelMatrix*vec4(position,1.)).xyz;vNw=normal;
     #endif
     vOc=aOcc;vCl=aCl;vL=position.y;
     #ifdef USE_INSTANCING
     vI=1.;
     #else
     vI=0.;
     #endif`);
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float driftTime;uniform sampler2D tN,tM,tG,tR,pS,pR,pP,nR,nS,nP;'+(GREEN?'uniform sampler2D gC,gT,gP;':'')+(GATES?'uniform vec3 sun;':'')+'varying float vOc,vL,vI;varying vec3 vW,vNw,vCl;')
    .replace('#include <color_fragment>',`
     vec3 gn=normalize(vNw);vec2 p=vW.xz;float vd=length(vViewPosition);
     // cliff skin: vCl is distance along the wall, cavity, and the tone of the bed
     float sk=step(.5,vCl.x);if(sk>.5)gn=normalize(gn+1.4*normalize(cross(dFdx(vW),dFdy(vW))));
     vec4 a=texture2D(tN,p*.0093),b=texture2D(tN,p*.061),c=texture2D(tN,p*.37);
     vec2 wu=vec2(abs(gn.x)>abs(gn.z)?p.y:p.x,vW.y);wu=mix(wu,vec2(vCl.x+vCl.z*61.,vW.y),sk);${GATES?'':'vec4 wa=texture2D(tN,wu*vec2(.045,.09)),wb=texture2D(tN,wu*vec2(.21,.5));'}
     float wall=smoothstep(.80,.62,gn.y+(b.r-.5)*.25);
     ${GATES?'vec3 rock=vec3(.3),phR=rock;// FIELD paints the rock here':`float yy=vW.y+(a.r-.5)*7.+(wa.r-.5)*2.2;float s1=texture2D(tN,vec2(yy*.0135,.31)).r,s2=texture2D(tN,vec2(yy*.071,.77)).r;
     vec3 rock=mix(vec3(.36,.115,.085),vec3(.66,.29,.165),smoothstep(.36,.62,s1));rock=mix(rock,vec3(.80,.55,.38),smoothstep(.56,.70,s2)*.75);rock=mix(rock,vec3(.20,.075,.09),smoothstep(.44,.30,s2)*.7);
     rock*=.55+.62*wb.r+.32*wa.g*wa.r;`}
     vec3 sand=mix(vec3(.60,.285,.165),vec3(.76,.43,.275),b.r*1.1);sand*=.82+.32*c.a;
     // The pan breaks into plates at two scales, turned against each other, and heals into plain
     // crust here and there. Sand lies in the seams first and leaves the curled rims for last.
     vec2 pr=mat2(.8,-.6,.6,.8)*p;vec4 mq=texture2D(tN,pr*.0041+.13);
     float crust=smoothstep(.36,.47,mq.g*.12+a.r*.3+b.r*.5),drift=clamp(-vOc,0.,1.);
     ${GREEN?'float snowy=0.;':''}float bank=.5+(.535-a.r*.75-b.r*.28)*9.+(c.r-.5)*.55+(c.a-.5)*.30+smoothstep(.10,.55,drift+(c.r-.5)*.7+(b.r-.5)*.7)*smoothstep(0.,.05,drift)*2.6;
     // Each lookup is skipped where its weight is nil, so the undefined mip at the border never shows.
     bool open0=wall<.999,near0=open0&&vd<60.;vec4 pl=vec4(.5,.5,.66,.5);
     if(open0&&bank<1.15&&vW.y<6.5){float tw=smoothstep(.45,.55,b.r*.45+a.b*.1+mq.r*.5);if(tw<1.)pl=texture2D(tG,p*.111);if(tw>0.)pl=mix(pl,texture2D(tG,pr*.037),tw);}
     float ph=mix(.66,pl.b,mix(.22,1.,crust));
     float pan=smoothstep(-.09,.11,ph-max(bank,.10+.55*(b.r-.32)))*smoothstep(6.5,2.5,vW.y);${GREEN?'pan=0.;':''}
     float salty=smoothstep(.40,.62,mq.r+(c.r-.5)*.3);
     vec3 salt=mix(vec3(.64,.46,.34),vec3(.88,.76,.65),salty*.86+.14*pl.a)*(.90+.16*pl.a)*(.82+.32*c.r);
     salt=mix(salt,vec3(.95,.90,.85),smoothstep(.70,.92,ph)*(.25+.5*salty));
     // real photographs, tied together by the painted strata and large-scale colour
     // a boulder is metres wide, not hundreds: bring the strata down to its size
     vec2 ru=wu*mix(.062,.52,vI);
     ${GATES?'':`vec3 phR=texture2D(pR,ru).rgb*.72+texture2D(pR,wu*.017+.37).rgb*.45;rock=phR*mix(vec3(1.),rock/max(dot(rock,vec3(.34)),.05),.20)*(.92+.6*dot(rock,vec3(.34)));
     if(sk>.5){float s=vCl.x,tn=vCl.z;
      vec3 ph=mix(phR,texture2D(pR,wu*.021+.6).rgb*1.2,.35);
      float lam=texture2D(tN,vec2(s*.006,vW.y*.13)).r*.6+texture2D(tN,vec2(s*.013+.3,vW.y*.47)).r*.4;
      rock=ph*mix(vec3(1.12,.66,.52),vec3(1.95,1.42,1.12),smoothstep(.1,.95,tn))*(.45+1.15*lam);
      // desert varnish and washed lime hang in streaks from the ledges
      float st=texture2D(tN,vec2(s*.085,vW.y*.011)).r*.66+texture2D(tN,vec2(s*.31,vW.y*.02+.4)).r*.34,wh=texture2D(tN,vec2(s*.011+.2,vW.y*.017)).r;
      rock=mix(rock,rock*vec3(.36,.32,.36),smoothstep(.47,.57,st+(wh-.5)*.55)*.9);
      rock=mix(rock,vec3(.74,.50,.36)*(.4+.9*lam),smoothstep(.43,.33,st+(wh-.5)*.5)*.28);
      // Close by the photograph runs out of detail, so finer copies of it take over: grit, chips and hairline beds.
      float hd=smoothstep(130.,12.,vd);if(hd>0.){float m0=dot(textureLod(pR,vec2(.5),9.).rgb,vec3(.34)),f1=dot(texture2D(pR,wu.yx*.23+.3).rgb,vec3(.34))/m0,f2=dot(texture2D(pR,wu*.83).rgb,vec3(.34))/m0,f3=dot(texture2D(pS,wu*1.7).rgb,vec3(.34));
       rock*=mix(1.,clamp(.30+.42*f1+.34*f2,.35,1.8),hd)*mix(1.,.72+2.1*f3,hd*.7);}
      float lr=dot(rock,vec3(.35,.5,.15));rock=mix(rock,lr*vec3(1.42,.93,.70),.34);
      rock*=1.-.78*clamp(vCl.y,0.,1.);}`}
     vec3 phS=texture2D(pS,p*.31).rgb;float lS=dot(texture2D(pS,p*.047+.2).rgb,vec3(.34));sand=mix(sand*vec3(.95,1.12,1.25),phS*vec3(1.95,1.78,1.62),.78)*(.70+1.35*lS);
     salt*=.92+.16*c.a;salt*=mix(vec3(.30,.22,.18),vec3(1.),smoothstep(.06,.50,ph));
     // dry washes wander along one contour of the broad noise: pale silt between bars of gravel
     float ws=abs(mq.r+(b.r-.5)*.07-.50),wash=smoothstep(.016,.004,ws)*(1.-pan);
     float open_=(1.-pan)*(1.-drift),grit=smoothstep(.50,.62,b.r*.55+c.r*.2+mq.a*.05+a.a*.2+.10*smoothstep(.034,.016,ws))*(1.-.7*drift)*(1.-.55*pan)*smoothstep(60.,22.,vd);
     vec2 gq=p*.385;vec4 rs=vec4(.5,.5,0.,.5),rb=rs;const vec2 SH=vec2(-.899,-.437);vec2 es=vec2(0.,.5);if(near0){rs=texture2D(tR,gq);es=texture2D(tR,gq+SH*.0042).ba;}if(open0&&pan<1.)rb=texture2D(tR,p*.0713);
     sand*=mix(vec3(.86,.80,.80),vec3(1.10,1.08,1.05),smoothstep(.34,.64,mq.r));sand=mix(sand,vec3(.80,.60,.44)*(.8+.3*c.r),wash*.6);
     // coarse grains ride the crests, pale dust settles in the troughs
     float rp=(rb.x-.5)*.79+(rb.y-.5)*.61;sand*=1.-rp*.55*open_*mix(.2,1.,smoothstep(.46,.58,a.r*.30+b.r*.40+mq.r*.30))*smoothstep(.94,.985,gn.y)*smoothstep(300.,60.,vd);
     vec3 col=mix(sand,salt,pan);
     vec2 sweep=vec2(p.x,p.y-p.x*.17)*vec2(.045,.49)-vec2(driftTime*.16,0.);
     float veil=0.;if(vd<130.&&pan<1.)veil=smoothstep(.55,.81,texture2D(tN,sweep).r)*(1.-smoothstep(40.,130.,vd));
     col=mix(col,vec3(.93,.70,.48),veil*.18*(1.-pan));
     // wheel-worn track through the basin
     float rx=p.x-(4.+22.*sin((p.y+62.)*.017)),rm=${SHIP?'0.*':''}smoothstep(-36.,-44.,p.y)*(1.-wall)*smoothstep(560.,500.,-p.y);float rz=p.y;
     vec2 rq=vec2(rx,p.y)*.21;vec3 phP=vec3(0.);vec2 phN=vec2(0.);float pv=0.,slab=0.,rr=abs(rx+(b.a-.5)*.12)-.74,rut=exp(-rr*rr*42.);
     // paving between the kerbs, polished along two ruts and crossed by tongues of blown sand
     if(open0&&rm>0.&&abs(rx)<3.6){
      phP=texture2D(pP,rq).rgb*1.75;phN=(texture2D(nP,rq).xy-.5)*vec2(1.,-1.);slab=dot(phP,vec3(.34));
      float tongue=texture2D(tN,vec2(p.x*.021+p.y*.008,p.y*.055)).r*.62+b.r*.38+.05*smoothstep(1.4,2.8,abs(rx))-.10*(slab-.5);
      pv=smoothstep(2.95,2.75,abs(rx)+(c.r-.5)*.5)*rm*smoothstep(.63,.57,tongue)*smoothstep(.30,.10,drift);
      phP=mix(phP,vec3(max(slab,.34))*vec3(1.08,.98,.86),.6)*mix(.68,1.,smoothstep(.20,.36,slab));phP*=mix(vec3(1.),vec3(.66,.61,.58),rut*.75)*(.70+.72*c.r);
      col=mix(col,sand*.92,smoothstep(3.6,2.6,abs(rx))*rm*(1.-pv));col=mix(col,phP,pv);}
     // carts that keep off the paving leave their own tracks in the sand beside it
     float t1=rx-(6.8+2.4*sin(rz*.043)+1.6*sin(rz*.0171)),t2=rx+7.6+3.*sin(rz*.037+1.)+1.3*sin(rz*.09),tt=abs(t1)<abs(t2)?t1:t2;float tr=abs(tt)-.70;
     float worn=rm*(1.-pv)*(1.-wall)*(1.-drift)*smoothstep(.38,.55,b.r*.6+mq.r*.4+.02),track=worn*exp(-tr*tr*55.)*smoothstep(150.,60.,vd);
     float trod=(max(worn*smoothstep(1.7,.5,abs(tt)),smoothstep(17.,8.,length(p-vec2(4.,-62.))))+smoothstep(6.5,3.2,abs(rx))*rm*.7)*(1.-pv)*(1.-wall)*smoothstep(45.,12.,vd);trod=min(trod,1.)*(1.-.75*pan)*smoothstep(.36,.56,b.r*.6+c.r*.4);
     col*=1.-.26*track;col*=1.-.30*trod*max(rs.a-.5,0.)*2.;
     pan*=1.-pv;float gv=smoothstep(.12,.4,rs.b)*grit*(1.-pv);col=mix(col,mix(vec3(.30,.16,.12),vec3(.70,.56,.44),fract(rs.b*17.+b.a))*(.7+.5*c.a),gv*.85);
     // loose stone is bleached and dusty, and sits in the sand rather than on it
     rock=mix(rock,vec3(dot(rock,vec3(.4,.42,.18)))*mix(vec3(1.75,1.32,.98),vec3(1.7,.92,.62),smoothstep(1.5,5.,vW.y)),.6*vI);
     wall=mix(wall,smoothstep(.93,.70,gn.y+(b.r-.5)*.35)*smoothstep(-.30,-.02,vL+(c.r-.5)*.5),vI);wall=max(wall,vI*.85*smoothstep(1.5,5.,vW.y));
     wall=max(wall,.6*vI*smoothstep(-.1,.1,vL));wall=max(wall,sk*min(1.,.3+vCl.y*2.));
     // talus: a fan of broken rock below the cliff, coarse at its head, combed by gullies, thinning into sand
     float scree=(1.-vI)*(1.-sk)*(1.-drift)*smoothstep(.992,.93,gn.y)*smoothstep(1.,5.,vW.y+(a.r-.5)*6.)*smoothstep(.33,.50,a.r*.3+b.r*.4+c.r*.3+(1.-gn.y)*.55)*(1.-.9*smoothstep(260.,430.,vd));
     ${GATES?'':`if(scree>.01){
      // rubble: each lump is bright toward the sun and dark behind
      vec2 q1=p*.0137,q2=p.yx*.043+.4,sd=vec2(-.74,-.36);
      float rl=(texture2D(tN,q1).a-texture2D(tN,q1+sd*.0046).a)*1.5+(texture2D(tN,q2).a-texture2D(tN,q2+sd.yx*.0046).a)*1.1;
      vec3 pr=texture2D(pR,p*.13).rgb;col=mix(col,mix(pr*vec3(1.45,.88,.66),vec3(.34,.135,.075),.6)*(.6+.8*b.r)*clamp(1.-rl*.95,.4,1.7),scree*.92);
      // thin beds still crop out through the fan
      float crop=smoothstep(.50,.56,texture2D(tN,vec2(a.r*.12+dot(p,vec2(.0012)),vW.y*.052)).r+(b.r-.5)*.22);
      col=mix(col,phR*vec3(1.35,.95,.8)*(.35+1.1*texture2D(tN,vec2(dot(p,vec2(.02)),vW.y*.31)).r),crop*scree*.75);}`}
     col=mix(col,rock,wall);
     // spilled salt around the mine mouth
     float ms=smoothstep(15.,4.,length((p-vec2(-37.,-57.))*vec2(1.,1.25))+(b.r-.5)*9.)${GREEN?'*0.':''};col=mix(col,vec3(.90,.87,.83)*(.72+.45*c.r),ms*.85*(1.-wall));
     // grains and grit underfoot
     if(vd<16.)col*=mix(1.,.42+5.2*dot(texture2D(pS,p*1.45).rgb,vec3(.34)),smoothstep(16.,3.,vd)*.75*(1.-wall));
     float wet=0.;${BANK}
     ${SHIP?SHORE:GATES?FIELD:''}diffuseColor.rgb=col;`)
    .replace('#include <normal_fragment_maps>',`
     vec4 n1=texture2D(tM,p*.061)-.5,n2=texture2D(tM,p*.37)-.5;float nf=1./(1.+vd*.0016);
     float rk=open_*(1.-pv)*(1.-wash)*mix(.38,1.,smoothstep(.46,.58,a.r*.30+b.r*.40+mq.r*.30))*smoothstep(.94,.985,gn.y);${GREEN?'rk*=.12;':''}
     vec2 dn=(pl.xy-.5)*2.6*pan*mix(.25,1.,crust)+n1.zw*.8+n2.zw*.55+(rb.xy-.5)*.90*rk*smoothstep(330.,60.,vd)+(rs.xy-.5)*.85*rk*(1.-trod)*smoothstep(26.,7.,vd);if(open0&&vd<90.)dn+=(texture2D(nS,p*.31).xy-.5)*vec2(1.,-1.)*.9*(1.-pan)*(1.-pv)*smoothstep(90.,50.,vd);dn+=phN*2.*pv*(1.-.6*rut);
     dn+=SH*((rs.b-es.x)*2.6*grit*(1.-pv)-(rs.a-es.y)*2.2*trod);
     dn.x+=tr*sign(tt)*track*9.;
     if(scree>.01)dn+=smoothstep(360.,150.,vd)*(texture2D(nR,p*.13).xy-.5)*2.4*scree;
     dn*=(1.-wall)*nf;
     ${GATES?'vec2 wn=vec2(0.);':`vec4 w1=texture2D(tM,wu*vec2(.045,.09))-.5,w2=texture2D(tM,wu*vec2(.21,.5))-.5;vec2 wn=vec2(0.);if(wall>0.)wn=(w1.zw*1.9+w1.xy*1.1+w2.zw*1.1+(texture2D(nR,ru).xy-.5)*3.2+(sk>.5&&vd<130.?((texture2D(nR,wu.yx*.23+.3).yx-.5)*2.6+(texture2D(nR,wu*.83).xy-.5)*2.2)*smoothstep(130.,12.,vd):vec2(0.)))*wall;`}
     ${GATES?LAID:SHIP?CRACKS:''}vec3 tx=normalize(vec3(gn.z,0.,-gn.x)+vec3(1e-4,0.,0.));
     vec3 nw=normalize(gn+vec3(dn.x,0.,dn.y)*1.25+tx*wn.x+vec3(0.,1.,0.)*wn.y);normal=normalize((viewMatrix*vec4(nw,0.)).xyz);`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(.95,.62,pan*(1.-wall)*salty),.30,wet);')
    .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nfloat lit=1.-clamp(vOc,0.,1.);'+(GATES?GLOW:'')+'reflectedLight.directDiffuse*=lit;reflectedLight.directSpecular*=lit;')};
  return m}

// Dressed stone. Every block is a chamfered hexahedron: 24 corners, one set per face, so the
// chamfers shade as worn edges. Only faces that can be seen are emitted. The buried side of
// a joint is stored dark, which puts contact shade in the mortar line without a texture.
const TINTS=[0xc9ac82,0xbd9b70,0xd8c29b,0xb0906a,0xc4a67e,0xcdb48d,0xc0976c].map(c=>new T.Color(c));
const AXES=[[1,2],[0,2],[0,1]];
interface StoneOptions{vis?:number;b?:number;out?:number;chip?:number;tint?:T.Color;shade?:number;stain?:number;ero?:number;floor?:number}
interface DrumOptions{p?:number[];r?:number[];flute?:number;seg?:number;rows?:number;cap?:boolean;tint?:T.Color;shade?:number}
export class Masonry{
  declare P: number[];
  declare N: number[];
  declare C: number[];
  declare S: number[];
  declare U: number[];
  declare I: number[];
  declare m: T.Matrix4;
  declare v: T.Vector3;
  declare plain: boolean; // blocks without worn edges, for walls that nobody comes near
  
  constructor(){this.plain=LIGHT;this.P=[];this.N=[];this.C=[];this.S=[];this.U=[];this.I=[];this.m=new T.Matrix4();this.v=V()}
  vert(x: number,y: number,z: number,nx: number,ny: number,nz: number,u: number,w: number,c: T.Color,shade: number,floor: number,stain: number,open=1){
    const v=this.v.set(x,y,z).applyMatrix4(this.m);this.P.push(v.x,v.y,v.z);this.S.push(v.y-floor,stain,open);
    v.set(nx,ny,nz).transformDirection(this.m);this.N.push(v.x,v.y,v.z);this.U.push(u,w);this.C.push(c.r*shade,c.g*shade,c.b*shade);return this.P.length/3-1}
  floor(x: number,z: number){this.v.set(x,0,z).applyMatrix4(this.m);return height(this.v.x,this.v.z)}
  // c: corners indexed by bits x|y<<1|z<<2, right-handed. vis: bit axis*2+side.
  hexa(c: number[][],{vis=63,b=.04,out=.018,chip=1,tint=TINTS[lr(0,TINTS.length)|0],shade=lr(.90,1.06),stain=0,ero=0,floor}: StoneOptions={}){
    if(LIGHT)out=0;if(this.plain)b=chip=0;
    const base=this.P.length/3,n: number[][]=[],push: number[]=[],ou=lr(0,40),ow=lr(0,40),mid=[0,0,0];
    for(const p of c)for(let k=0;k<3;k++)mid[k]+=p[k]/8;floor??=this.floor(mid[0],mid[2]);
    for(let f=0;f<6;f++){const a=f>>1,o=(f&1)<<a,u=1<<(a+1)%3,w=1<<(a+2)%3,O=c[o],A=c[o|u],B=c[o|w],E=c[o|u|w];
      const p=[0,1,2].map(k=>A[k]-O[k]+E[k]-B[k]),q=[0,1,2].map(k=>B[k]-O[k]+E[k]-A[k]),s=f&1?1:-1;
      const x=(p[1]*q[2]-p[2]*q[1])*s,y=(p[2]*q[0]-p[0]*q[2])*s,z=(p[0]*q[1]-p[1]*q[0])*s,l=Math.hypot(x,y,z)||1;n.push([x/l,y/l,z/l]);push.push(lr(-out,out)-ero*lr()**4)}
    for(let q=0;q<8;q++){const worn=b*(1+chip*lr()**5*4);for(let a=0;a<3;a++){const f=a*2+(q>>a&1),see=vis>>f&1,N=n[f],p=c[q].slice(),r=see?worn:b;
      for(const k of AXES[a]){const e=c[q^1<<k],dx=e[0]-c[q][0],dy=e[1]-c[q][1],dz=e[2]-c[q][2],l=Math.hypot(dx,dy,dz)||1,g=Math.min(r/l,.42);p[0]+=dx*g;p[1]+=dy*g;p[2]+=dz*g}
      if(see){const d=push[f]+lr(-.4,.4)*out;for(let k=0;k<3;k++)p[k]+=N[k]*d}
      const T1=a===0?2:0,T2=a===1?2:1;
      this.vert(...p as XYZ,N[0]+lr(-.05,.05),N[1]+lr(-.05,.05),N[2]+lr(-.05,.05),p[T1]+ou,p[T2]+ow,tint,shade,floor,stain,see?1:.13)}}
    const tri=(i: number,j: number,k: number,x: number,y: number,z: number)=>{const P=this.P,a=i*3,e=j*3,g=k*3,ux=P[e]-P[a],uy=P[e+1]-P[a+1],uz=P[e+2]-P[a+2],vx=P[g]-P[a],vy=P[g+1]-P[a+1],vz=P[g+2]-P[a+2];
      if((uy*vz-uz*vy)*x+(uz*vx-ux*vz)*y+(ux*vy-uy*vx)*z<0)this.I.push(i,k,j);else this.I.push(i,j,k)};
    const N=this.N,quad=(i: number,j: number,k: number,l: number)=>{const x=N[i*3]+N[k*3],y=N[i*3+1]+N[k*3+1],z=N[i*3+2]+N[k*3+2];tri(i,j,k,x,y,z);tri(i,k,l,x,y,z)};
    for(let a=0;a<3;a++){const [k,l]=AXES[a];
      for(let s=0;s<2;s++)if(vis>>a*2+s&1){const o=s<<a;quad(...[0,1<<k,1<<k|1<<l,1<<l].map(q=>base+(o|q)*3+a) as [number,number,number,number])}
      if(this.plain)continue; // no chamfers to fill
      for(let s=0;s<4;s++){const i=s&1,j=s>>1;if(!(vis>>k*2+i&1||vis>>l*2+j&1))continue;const q=i<<k|j<<l,r=q|1<<a;quad(base+q*3+k,base+r*3+k,base+r*3+l,base+q*3+l)}}
    if(!this.plain)for(let q=0;q<8;q++)if([0,1,2].some(a=>vis>>a*2+(q>>a&1)&1)){const i=base+q*3;tri(i,i+1,i+2,N[i*3]+N[i*3+3]+N[i*3+6],N[i*3+1]+N[i*3+4]+N[i*3+7],N[i*3+2]+N[i*3+5]+N[i*3+8])}}
  // an axis-aligned course block from two opposite corners
  slab(x0: number,y0: number,z0: number,x1: number,y1: number,z1: number,o: StoneOptions){this.hexa([0,1,2,3,4,5,6,7].map(q=>[q&1?x1:x0,q&2?y1:y0,q&4?z1:z0]),o)}
  // a loose block, corners knocked about by rough
  box(w: number,h: number,d: number,{p,r=[0,0,0],rough=.04,...o}: StoneOptions&{p:number[];r?:number[];rough?:number}){const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(...r)).setPosition(...p as XYZ),v=V();
    this.hexa([0,1,2,3,4,5,6,7].map(q=>v.set((q&1?.5:-.5)*w+lr(-rough,rough),(q&2?.5:-.5)*h+lr(-rough,rough),(q&4?.5:-.5)*d+lr(-rough,rough)).applyMatrix4(m).toArray()),{b:.05,...o})}
  // one drum along local y. flute carves shallow channels, eroded near the rims.
  drum(r0: number,r1: number,h: number,{p=[0,0,0],r=[0,0,0],flute=0,seg=32,rows=4,cap=true,tint=TINTS[lr(0,TINTS.length)|0],shade=lr(.88,1.08)}: DrumOptions={}){if(LIGHT){seg=Math.min(seg,10);rows=2;flute=0}
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(...r)).setPosition(...p as XYZ),o=this.m;this.m=o.clone().multiply(m);
    const floor=this.floor(0,0),base=this.P.length/3,su=lr(0,30),sw=lr(0,30),W=seg+1,ys=[0,.03,...Array.from({length:rows-1},(_,i)=>.03+(h-.06)*(i+1)/rows),h-.03,h];
    for(const y of ys)for(let i=0;i<W;i++){const a=i/seg*6.2832,t=y/h,rim=y===0||y===h,wear=noise(Math.cos(a)*2+su,Math.sin(a)*2+y*2.3+sw),R=(r0+(r1-r0)*t)*(1-(rim?.05:0)-(wear>.7?(wear-.7)*.35:0)),f=i%2?1-flute*(wear>.72?.3:1):1;
      this.vert(Math.cos(a)*R*f,y,Math.sin(a)*R*f,Math.cos(a),rim?(y?.5:-.5):0,Math.sin(a),a*r0+su,y+sw,tint,(rim?.85:1)*shade*(i%2&&flute?.72:1),floor,-.001)}
    for(let j=0;j<ys.length-1;j++)for(let i=0;i<seg;i++){const a=base+j*W+i,b=a+W;this.I.push(a,b,a+1,a+1,b,b+1)}
    if(cap)for(const y of[0,h]){const c=this.vert(0,y,0,0,y?1:-1,0,su,sw,tint,shade,floor,-.001);for(let i=0;i<W;i++){const a=i/seg*6.2832,R=y?r1:r0;this.vert(Math.cos(a)*R,y,Math.sin(a)*R,0,y?1:-1,0,su+Math.cos(a)*R,sw+Math.sin(a)*R,tint,shade*.9,floor,-.001)}
      for(let i=1;i<=seg;i++)y?this.I.push(c,c+i+1,c+i):this.I.push(c,c+i,c+i+1)}
    this.m=o}
  geometry(){const g=new T.BufferGeometry();for(const[k,a,n]of[['position',this.P,3],['normal',this.N,3],['color',this.C,3],['aSt',this.S,3],['uv',this.U,2]] as [string,number[],number][])g.setAttribute(k,new T.Float32BufferAttribute(a,n));g.setIndex(this.I);return g}}

// Two-sided only so that the pinhole where joints meet shows dark stone, not sky.
// A single texture read for the pale beds and chips of close stonework on light graphics.
function lightStone(){
  const m=lit({side:T.DoubleSide,mats:false,head:'attribute vec3 aSt; varying vec2 face;',tint:`
    col=mix(col,dot(col,vec3(.3,.55,.15))*vec3(${GREEN||ARENA?'1.07,1.,.89':'1.22,1.,.70'}),.55)*.80*aSt.z;
    col*=.6+.4*smoothstep(0.,1.35,aSt.x);
    vec3 side=abs(n);
    face=(side.y>max(side.x,side.z)?position.xz:side.x>side.z?position.zy:position.xy)*vec2(.32,.49);
    face+=vec2(floor(vColor.r*59.)*.17);`});
  m.uniforms.pR=PH.pR;
  m.fragmentShader=`varying vec3 c; varying vec2 face; uniform sampler2D pR;
  void main(){float k=dot(texture2D(pR,face).rgb,vec3(.333));gl_FragColor=vec4(c*clamp(.82+k*1.56,.78,1.23),1.);}`;
  return m;
}
export function stoneMat(){if(LIGHT)return lightStone();const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94,metalness:0,envMapIntensity:.8,normalMap:PH.nS.value});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tN:U.tN,tM:U.tM,pS:PH.pS,pR:PH.pR,nR:PH.nR,...(GREEN&&{gC:SCANS.gC})});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aSt;varying vec3 vSt;varying vec3 vW,vNw;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSt=aSt;vW=position;vNw=normal;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tN,tM,pS,pR,nR;'+(GREEN?'uniform sampler2D gC;':'')+'varying vec3 vSt;varying vec3 vW,vNw;')
    .replace('#include <color_fragment>',`#include <color_fragment>
     float vd=length(vViewPosition);vec3 gn=normalize(vNw);
     // Drums carry their own unwrapping. Blocks are mapped by the plane each facet lies in, so worn
     // corners and tumbled stones never smear, and shifted by tint so neighbours differ.
     vec2 q=vNormalMapUv;if(vSt.y>-.0005){vec3 fl=abs(cross(dFdx(vW),dFdy(vW)));q=(fl.y>max(fl.x,fl.z)?vW.xz:fl.x>fl.z?vW.zy:vW.xy)+floor(vColor.r*61.)*vec2(.37,.61);}
     vec4 a=texture2D(tN,q*.13),b=texture2D(tN,q*.47),c=texture2D(tN,q*1.9);
     float grain=dot(texture2D(pS,q*.9).rgb,vec3(.34)),bed=dot(texture2D(pR,q*.21).rgb,vec3(.34));
     // horizontal coordinate that runs along the wall for streaks and washes
     float run=vW.x+vW.z*.73;vec4 big=texture2D(tN,vec2(run,vW.y)*.031);
     float soft=smoothstep(.44,.60,a.r+(big.r-.5)*.6),fine=texture2D(tN,q*5.3).r,pit=smoothstep(.55,.70,b.r*.12+c.r*.33+fine*.55+.05*soft);
     vec3 col=diffuseColor.rgb*(.30+5.4*grain+2.6*bed);
     col*=mix(1.,.45,pit*.75)*(.80+.4*c.a)*(.84+.32*a.r);
     col=mix(col,col*vec3(1.08,.90,.74),smoothstep(.52,.68,big.r)*.3);
     col=mix(col,dot(col,vec3(.3,.55,.15))*vec3(${GREEN?'1.04,1.,.92':'1.22,1.,.70'}),${GREEN?'.85':'.55'});
     // soot and lichen run down from ledges, lime bleeds out beside them
     float drip=texture2D(tN,vec2(run*.23,vW.y*.021)).r*.65+texture2D(tN,vec2(run*.9,vW.y*.05)).r*.35;
     float side=1.-abs(gn.y);col=mix(col,col*vec3(.36,.33,.32),smoothstep(.47,.60,drip)*vSt.y*side*.85);
     col=mix(col,vec3(${GREEN?'.56,.55,.50':'.72,.58,.41'})*(.7+.5*b.r),smoothstep(.49,.27,drip)*(.05+.32*vSt.y)*side);
     // sand blasts the foot of the wall and settles on every ledge
     float foot=smoothstep(1.3,.0,vSt.x+(b.r-.5)*1.8),top=smoothstep(.45,.9,gn.y)*smoothstep(.28,.55,b.r*.7+a.r*.3);
     col=mix(col,vec3(${GREEN?'.50,.43,.32':'.60,.42,.28'})*(.62+2.6*grain),max(foot*.55,top*.5));
     ${GREEN?`{vec3 k1=texture2D(gC,q*.31).rgb,k2=texture2D(gC,q.yx*.09+.4).rgb;float tone=dot(diffuseColor.rgb,vec3(.3,.55,.15)),k=k1.r*.6+k2.r*.5;
      col=tone*mix(vec3(.62,.60,.56),vec3(1.02,.97,.87),k)*(.42+1.15*k)*(.86+.28*a.r);
      // moss on what lies level, earth at the foot
      col=mix(col,vec3(.13,.16,.06)*(.5+1.1*k),smoothstep(.55,.95,gn.y)*smoothstep(.46,.60,b.r*.6+a.r*.4)*.75);
      col=mix(col,vec3(.21,.18,.13)*(.5+k),smoothstep(.7,.0,vSt.x+(b.r-.5)*1.2)*.6);}`:''}
     ${GATES?RUINED:''}
     ${ARENA?`// Soft white Istrian limestone, with honey-coloured inclusions and grey deposits where the wall meets the soil.
     float chalk=dot(col,vec3(.31,.53,.16));
     float seam=smoothstep(.40,.69,.4*a.r+.35*b.r+.25*big.r);
     col=chalk*mix(vec3(.94,.91,.83),vec3(1.12,1.02,.84),seam);
     col*=1.-.46*foot*side-.14*pit-.14*smoothstep(.42,.61,drip)*side;
     col=mix(col,col*vec3(.49,.58,.29),foot*smoothstep(.46,.66,b.r*.7+c.r*.3)*.8);`:''}
     diffuseColor.rgb=col*(gl_FrontFacing?vSt.z:.1);`)
    .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\ntbn=getTangentFrame(-vViewPosition,normal,q);')
    .replace('#include <normal_fragment_maps>',`
     vec2 dn=(texture2D(normalMap,q*.9).xy-.5)*vec2(1.,-1.)*2.4+(texture2D(nR,q*.21).xy-.5)*3.4+(texture2D(tM,q*.47)-.5).zw*1.5+(texture2D(tM,q*1.9)-.5).zw*(.8+1.6*soft)+(texture2D(tM,q*5.3)-.5).zw*pit*2.;
     ${ARENA?'dn*=.43/(1.+vd*.016);':''}normal=normalize(tbn*normalize(vec3(dn/(1.+vd*.012),1.)));`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=.95-.12*b.a;')};
  return m}

// Far ruins stand beyond the reach of the shadow map, so what faces away from the sun is shaded here.
function ruinMat(){const m=stoneMat() as T.MeshStandardMaterial;if(LIGHT)return m;const base=m.onBeforeCompile;
  m.onBeforeCompile=(s,r)=>{base.call(m,s,r);s.uniforms.sun=U.sun;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 sun;')
    .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n{float day=smoothstep(-.02,.20,dot(gn,sun));reflectedLight.directDiffuse*=day;reflectedLight.directSpecular*=day;}')};
  m.customProgramCacheKey=()=>'ruin';return m}
// One quarry, so neighbours match; the odd replacement does not.
export const quarry=(x: number,y: number)=>new T.Color(0xd2b68c).lerp(new T.Color(0xbd9668),clamp(noise(x*.21+3,y*.33)*1.5-.35)).lerp(TINTS[lr(0,7)|0],lr()<.07?.8:lr(0,.28));
const PITCH=9.2,LEAN=1.7,SPAN=Math.hypot(PITCH,LEAN),SPRING=11.1; // pier spacing, set-back per pier, along the line
const brokenPier=(i: number)=>i===6||i===7||i===12;
// The line is level like a real channel, whatever the ground does under it.
function aqueduct(M: Masonry,tops: number[]){
  const d=V(PITCH/SPAN,0,-LEAN/SPAN),keep=M.m;M.m=new T.Matrix4().makeBasis(d,V(0,1,0),V(-d.z,0,d.x)).setPosition(-92,0,-176);
  const footing=(S: number,z: number,o: { hx: number; hz: number; ry: number; } | { r: number; rock: number; top: number; })=>{const v=V(S,0,z).applyMatrix4(M.m);return solid({x:v.x,z:v.z,...o})};
  for(let i=0;i<17;i++)footing(i*SPAN,0,{hx:1.45,hz:1.75,ry:Math.atan2(LEAN,PITCH)});
  const beds=[-.9];while(beds.at(-1)!<10.1)beds.push(beds.at(-1)!+(beds.length%3?lr(.44,.62):lr(.66,.84)));beds[beds.length-1]=SPRING-.42;
  for(let i=0;i<17;i++){const S=i*SPAN,ground=M.floor(S,0),top=brokenPier(i)?ground+tops[i]:99;
    const rows=[];for(let j=0;j<beds.length-1&&beds[j]<top;j++)rows.push(j);
    const cells=rows.map((j,r)=>{const y=beds[j],w=y<1.7?.2:y<5.6?.09:0,hs=1.25+w,ht=1.55+w,cut=(n: number,h: number)=>Array.from({length:n+1},(_,k)=>k?k===n?h:-h+2*h*k/n+lr(-.24,.24):-h);
      const X=cut(j&1?3:2,hs),Z=cut(j&1?2:3,ht),last=top<99?rows.length-1-r:9;
      const gone=new Set();for(let a=0;a<X.length-1;a++)for(let b=0;b<Z.length-1;b++)if(lr()<(last<1?.45:last<2?.14:y>ground+1.5?.045:0))gone.add(a*4+b);return{X,Z,gone,y,h:beds[j+1]}});
    cells.forEach(({X,Z,gone,y,h},r)=>{if(h<ground-.4)return;const open=gone.size||cells[r-1]?.gone.size||cells[r+1]?.gone.size||(top<99&&r===cells.length-1);
      for(let a=0;a<X.length-1;a++)for(let b=0;b<Z.length-1;b++){if(gone.has(a*4+b))continue;const na=X.length-2,nb=Z.length-2;
        let vis=+(a===0)|+(a===na)<<1|+(b===0)<<4|+(b===nb)<<5;if(open||y<1.7&&h>=1.7||y<5.6&&h>=5.6)vis|=open?63:8;
        if(vis)M.slab(S+X[a],y,Z[b],S+X[a+1],h,Z[b+1],{vis,tint:quarry(S+X[a],y),b:lr(.05,.085),out:.045,ero:.12,stain:top<99?.25:.2+sstep(5,10.4,h)*.7})}
    });
    // a plinth and two weathered string courses where the pier steps in
    for(const[y,h,w,o]of[[.55,.24,.2,.10],[1.62,.2,.2,.05],[5.5,.22,.09,.10]])if(y+h<top-.6)for(let a=0;a<2;a++)for(let b=0;b<2;b++)if(lr()>.12)M.slab(S+(a-1)*(1.25+w+o),y,(b-1)*(1.55+w+o),S+a*(1.25+w+o),y+h,b*(1.55+w+o),{vis:63,tint:quarry(S+a,y),stain:.35,b:.05});
    // rubble and mortar of the core, laid bare where the facing is gone
    if(top<99){const y=beds[rows.length];for(let k=0;k<16;k++){const w=lr(.22,.5);M.box(w,lr(.16,.34),lr(.2,.45),{p:[S+lr(-.85,.85),y+lr(-.62,-.22),lr(-1.1,1.1)],r:[lr(-.5,.5),lr(0,3),lr(-.5,.5)],rough:.06,b:.05,tint:quarry(S,y)})}
     // and a heap of it round the foot, no wider than the pier's own footprint
     for(let k=0;k<(LIGHT?8:34);k++){const a=lr(0,6.283),q=1.25+.65*lr()**.8,X=clamp(Math.cos(a)*q*1.35,-1.85,1.85),Z=clamp(Math.sin(a)*q*1.5,-2.2,2.2),w=lr(.2,.62);M.box(w*lr(1,1.5),w*.7,w,{p:[S+X,M.floor(S+X,Z)+lr(0,.5)*(2-q),Z],r:[lr(-.6,.6),lr(0,3),lr(-.6,.6)],rough:.06,b:.06})}continue}
    // impost: two projecting courses that carried the centring
    for(const[y0,y1,o]of[[SPRING-.78,SPRING-.60,.07],[SPRING-.42,SPRING-.18,.20],[SPRING-.18,SPRING,.38]])for(let a=0;a<2;a++)for(let b=0;b<3;b++)if(lr()>.05)M.slab(S+(a-1)*(1.25+o),y0,-1.55-o+b*(3.1+2*o)/3,S+a*(1.25+o),y1,-1.55-o+(b+1)*(3.1+2*o)/3,{vis:63,stain:.3,b:.03})}
  const R0=3.42,R1=4.16,HT=1.36,half=SPAN/2;
  for(const[i0,i1]of[[0,5],[8,11],[13,16]]){const A=i0*SPAN,B=i1*SPAN,ends=[[lr(1.5,2.3),lr(1.2,2.1)],[lr(1.5,2.3),lr(1.2,2.1)]];
    // how high the wall still stands at s: weathered along the crown, tumbled at the open ends
    const crown=(s: number)=>{const e0=s-A+ends[0][0],e1=B+ends[1][0]-s;return Math.min(15.55+2.3*noise(s*.31+i0,3.7)+.5*noise(s*1.7,i0),e0<0?0:SPRING+.6+e0*ends[0][1]+noise(s*1.3,9)*.9,e1<0?0:SPRING+.6+e1*ends[1][1]+noise(s*1.3,5)*.9)};
    // voussoirs, with a stub springing from each open end
    for(let i=i0-1;i<=i1;i++){const C=i*SPAN+half,n=17,first=i<i0,last=i===i1,up=[1,1,1];
      for(let j=0;j<n;j++){const k=last?n-1-j:j;if((first||last)&&j>3+(i&1))break;const t0=k/n*Math.PI,t1=(k+1)/n*Math.PI,key=k===8,edge=first||last;
        for(let b=0;b<3;b++){if(edge&&lr()<j*.16)up[b]=0;if(!up[b])continue;const jog=k&1?.22:-.22,Z=[-HT-.045,-.45+jog,.45+jog,HT+.045],r0=R0-(key?.07:0),r1=R1+(key?.16:0)+lr(-.03,.05);
          const at=(t: number,r: number,z: number)=>[C+Math.cos(t)*r,SPRING+Math.sin(t)*r,z];const open=edge||crown(C+Math.cos(t0)*R1)<SPRING+Math.sin(t0)*R1+1.3;
          M.hexa([0,1,2,3,4,5,6,7].map(q=>at(q&1?t0:t1,q&2?r1:r0,Z[b+(q>>2)])),{vis:open?63:4|+(b===0)<<4|+(b===2)<<5,tint:quarry(C+k,20),stain:.25,b:lr(.03,.05),out:.022,ero:.06})}}}
    // spandrels and the wall above, two stones thick
    const g=(y: number)=>{const h=y-SPRING;return h>=R1?half:half-Math.sqrt(R1*R1-h*h)};
    let row=0;for(let y=SPRING;y<15.4;row++){const h=Math.min(y+(row%3?.56:.66),15.45),g0=g(y),g1=g(h);
      for(let i=i0;i<=i1;i++){const S=i*SPAN,n=Math.max(1,Math.round((g0+g1)/1.25)+(row&1?0:n0(g0)));
        for(let k=0;k<n;k++){const u0=-1+2*(k+(k?joint(row,k):0))/n,u1=-1+2*(k+1+(k+1<n?joint(row,k+1):0))/n,s=S+(u0+u1)/2*g1,c=crown(s);if(h>c+.15)continue;const near=c-h<1.3||s<A+1.4||s>B-1.4;
          for(const b of[0,1])M.hexa([0,1,2,3,4,5,6,7].map(q=>[S+(q&1?u1:u0)*(q&2?g1:g0),q&2?h:y,q&4?(b?HT:.02):(b?.02:-HT)]),{vis:near?63:b?32:16,tint:quarry(s,y),b:lr(.03,.05),out:.022,ero:.08,stain:sstep(13,15.4,h)})}}
      y=h}
    // a band of thin stones stands proud of each arch
    for(let i=i0;i<i1;i++)for(let j=0;j<21;j++)for(const e of[-1,1]){const C=i*SPAN+half,a=j/21*Math.PI,b=(j+1)/21*Math.PI,R2=R1+.05;if(crown(C+Math.cos(a)*R2)<SPRING+Math.sin(a)*R2+.9||lr()<.05)continue;
      M.hexa([0,1,2,3,4,5,6,7].map(q=>{const t=q&1?a:b,r=q&2?R2+.24:R2-.02;return[C+Math.cos(t)*r,SPRING+Math.sin(t)*r,q&4?(e>0?HT+.13:-HT+.1):(e>0?HT-.1:-HT-.13)]}),{vis:e>0?40:24,tint:quarry(C+j,7),stain:.4,b:.035})}
    // stones the masons left sticking out to carry their scaffolds
    for(let i=i0;i<=i1;i++)for(const e of[-1,1])for(const [u,y]of[[-.7,12.6],[.7,12.6],[-.9,9.2],[.9,9.2],[0,7.2]])if(lr()<.8&&crown(i*SPAN+u)>y+1.5){const z=e*((y>SPRING?HT:1.6)+.16);M.box(.34,.34,.5,{p:[i*SPAN+u,y,z],rough:.03,b:.05,stain:.5})}
    // The upper storey carries the water. It stands only along part of each stretch and comes down in steps at its ends.
    const [ua,ub]=i0===0?[A+.9*SPAN,A+4.2*SPAN]:i0===8?[A-.2*SPAN,A+1.62*SPAN]:[A+1.36*SPAN,B+1],DECK=15.95,HU=1.02,UP=2.45,r0=1.60,r1=2.08,SP=DECK+UP,TOP=SP+r1+.32,hp=SPAN/4;
    const upper=(s: number)=>{if(crown(s)<15.3)return 0;const out=Math.max(ua-s,s-ub);return out<=0?99:DECK+(TOP+1.4-DECK)*(1-out/3.4)+1.3*(noise(s*.9,i0+2.5)-.5)};
    // cornice of the lower storey on its row of small brackets
    const line=(y0: number,y1: number,z0: number,z1: number,step: number,keep: (s: number)=>boolean,o: StoneOptions)=>{for(let s=A-2.5;s<B+2.5;){const e=s+lr(.75,1.25)*step;if(keep((s+e)/2)&&lr()>.03)M.slab(s,y0,z0,e,y1,z1,{vis:z0<-.5&&z1<=0?31:z0>=0?47:63,tint:quarry(s,y0),...o});s=e}};
    const whole=(s: number)=>crown(s)>15.4;
    for(const b of[-1,1]){line(15.45,15.67,b<0?-HT-.16:0,b<0?0:HT+.16,1.4,whole,{stain:.3,b:.035});line(15.67,15.95,b<0?-HT-.42:0,b<0?0:HT+.42,1.5,whole,{stain:.35,b:.05});
      if(!LIGHT)for(let s=A-2;s<B+2;s+=1.1)if(whole(s))M.slab(s-.13,15.36,b<0?-HT-.36:HT-.05,s+.13,15.68,b<0?-HT+.05:HT+.36,{vis:b<0?23:39,tint:quarry(s,9),stain:.5,b:.03})}
    for(let k=2*i0-1;k<=2*i1+1;k++){const S=k*SPAN/2,t=Math.min(upper(S),SP-.36);
      for(let y=DECK,j=0;y<t-.2;j++){const h=Math.min(y+(j%3?.44:.54),SP-.36);for(let a=0;a<2;a++){const w=.72,o={vis:(j&1?a?47:31:a?62:61)&(t<SP-.4||y<DECK+.1?63:51),tint:quarry(S+a,y),stain:.3,b:lr(.045,.07),out:.035,ero:.1};if(j&1)M.slab(S-w,y,(a-1)*HU,S+w,h,a*HU,o);else M.slab(S+(a-1)*w,y,-HU,S+a*w,h,HU,o)}y=h}
      if(upper(S)>SP)for(const [y,h,o]of[[SP-.36,.16,.09],[SP-.20,.20,.20]])for(let a=0;a<2;a++)M.slab(S-.72-o,y,(a-1)*(HU+o),S+.72+o,y+h,a*(HU+o),{vis:63,tint:quarry(S,y),stain:.4,b:.04});
      // small arches, or the first stones of one where its other side is gone
      const C=S+hp,left=upper(S)>SP,right=upper(S+2*hp)>SP&&k<=2*i1;if(left||right)for(let j=0;j<11;j++){const at=11-1-j;if(!(left&&right)&&(left?at:j)>2)continue;const a=j/11*Math.PI,b=(j+1)/11*Math.PI;for(const e of[0,1])M.hexa([0,1,2,3,4,5,6,7].map(q=>{const t=q&1?a:b,r=q&2?r1+lr(0,.04):r0-(j===5?.05:0);return[C+Math.cos(t)*r,SP+Math.sin(t)*r,q&4?(e?HU+.05:.02):(e?.02:-HU-.05)]}),{vis:left&&right?e?36:20:63,tint:quarry(C+j,30),stain:.35,b:.04,ero:.08})}
      // the wall between them
      const g=(y: number)=>{const h=y-SP;return h>=r1?hp:hp-Math.sqrt(r1*r1-h*h)};if(left)for(let y=SP,j=0;y<TOP-.05;j++){const h=Math.min(y+.4,TOP),n=g(y)>1?2:1;for(let q=0;q<n;q++)for(const e of[0,1]){const u0=-1+2*q/n,u1=-1+2*(q+1)/n;if(upper(S+(u0+u1)/2*hp)<h)continue;M.hexa([0,1,2,3,4,5,6,7].map(v=>[S+(v&1?u1:u0)*(v&2?g(h):g(y)),v&2?h:y,v&4?(e?HU:.02):(e?.02:-HU)]),{vis:upper(S+2*hp)>SP&&upper(S-2*hp)>SP?e?32:16:63,tint:quarry(S+q,y),stain:.4,b:.04,out:.03,ero:.08})}y=h}}
    const high=(s: number)=>upper(s-.3)>98&&upper(s+.3)>98;for(const b of[-1,1]){line(TOP,TOP+.18,b<0?-HU-.14:0,b<0?0:HU+.14,1.3,high,{stain:.35,b:.035});line(TOP+.18,TOP+.42,b<0?-HU-.34:0,b<0?0:HU+.34,1.4,high,{stain:.4,b:.045});
      // the channel: lime-streaked walls, and here and there a slab of its cover
      for(let k=0;k<3;k++)line(TOP+.42+k*.44,TOP+.86+k*.44,b<0?-HU:HU-.44,b<0?.44-HU:HU,.95,s=>high(s)&&(k<1||noise(s*.35,k*2.2+b)>.12+k*.12),{vis:63,stain:.7,out:.03,ero:.12,b:.05})}
    line(TOP+1.74,TOP+2.0,-HU-.12,HU+.12,.9,s=>high(s-1)&&high(s+1)&&noise(s*.35,3.3)>.52,{stain:.4,b:.05,out:.04});
    // where the storey is gone its stones still lie about on the deck
    for(let k=0;k<(LIGHT?6:26);k++){const s=lr(A,B),w=lr(.3,.8);if(whole(s)&&upper(s)<DECK+1)M.box(w*1.3,w*.7,w,{p:[s,DECK+w*.3,lr(-.9,.9)],r:[lr(-.2,.2),lr(0,3),lr(-.2,.2)],rough:.06,b:.06,stain:.3})}}
  dice=LIGHT?-324247515:-1855788130;
  // what fell, half swallowed by the sand
  for(let i=0;i<64;i++){const S=[5,6,7,8,11,12,13][i%7]*SPAN+lr(-3.4,3.4),z=(lr()<.5?-1:1)*lr(1.7,4.6),h=lr(.26,.56),w=lr(.4,1.1),d=lr(.4,.8),up=h*lr(-.1,.35),r=Math.hypot(w,d)/2,v=V(S,0,z).applyMatrix4(M.m);
    if(onLanes(v.x,v.z,r)||gateway(v.x,v.z,r)||!free(v.x,v.z,r*.9))continue;
    footing(S,z,{r,rock:1,top:h});M.box(w,h,d,{p:[S,M.floor(S,z)+up,z],r:[lr(-.4,.4),lr(0,3),lr(-.4,.4)],rough:.07,b:.06})}
  M.m=keep}
// Raiders slip in through the middle of each arch.
const gateway=(x: number,z: number,r: number)=>Array.from({length:17},(_,i)=>[-92+i*PITCH+PITCH/2,-176-i*LEAN-2.8]).some(([a,b])=>Math.abs(x-a)<1+r&&Math.abs(z-b)<6+r);
const n0=(g: number)=>g>1?1:0,joint=(r: number,k: number)=>noise(r*3.1,k*5.7)*.3-.15;

// Angular boulders: a sphere cut by random planes keeps flat faces and worn arrises.
export function boulder(detail: number,cuts: number){
  const g=smooth(new T.IcosahedronGeometry(1,detail)),p=g.attributes.position,n=[];for(let i=0;i<cuts;i++){const y=lr(-.7,1),a=lr(0,6.283),r=Math.sqrt(1-y*y*.98);n.push([Math.cos(a)*r,y,Math.sin(a)*r,lr(y>.5?.71:.52,y>.5?.80:.86)])}
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),l=Math.hypot(x,y,z);let k=1;for(const[a,b,c,d]of n){const q=(a*x+b*y+c*z)/l;if(q>.05)k=Math.min(k,d/q)}
    k*=1-.09*((y*k*2.9+9)%1)+(detail>1?.12*(fbm(x*2.6+4,y*2.6+z*3.1+7,3)-.5):0)-(detail>3?.10*sstep(.56,.70,fbm(x*3.1+y*.8+9,y*6.5+z*3.1,3)):0);p.setXYZ(i,x/l*k*1.2,y/l*k*.82,z/l*k)}
  g.computeVertexNormals();return g}

// Sand banked against anything that stands in the wind, tail pointing downwind (+x).
// A negative aOcc tells the ground shader that this is blown sand.
export class Drifts{
  declare P: number[];
  declare O: number[];
  declare I: number[];
  declare at: number[][];
  constructor(){this.P=[];this.O=[];this.I=[];this.at=[]}
  add(x: number,z: number,r: number,h: number,tail=1.7){this.at.push([x,z,r]);const b=this.P.length/3,rings=LIGHT?3:6,n=LIGHT?10:20;for(let j=0;j<=rings;j++)for(let i=0;i<n;i++){const q=j/rings,a=i/n*6.283,dx=Math.cos(a)*q,wob=.8+.4*noise(Math.cos(a)*1.7+x,Math.sin(a)*1.7+z),X=x+dx*r*wob*(dx>0?tail:1),Z=z+Math.sin(a)*q*r*wob*.9+dx*r*.17,k=(1-q*q)**2;
      this.P.push(X,height(X,Z)+h*k*(.75+.5*noise(X*1.3,Z*1.3))-.05*q*q,Z);this.O.push(q*q-1)}
    for(let j=0;j<rings;j++)for(let i=0;i<n;i++){const a=b+j*n+i,c=b+j*n+(i+1)%n;this.I.push(a,c,a+n,c,c+n,a+n)}}
  mound(){const b=this.P.length/3,rings=LIGHT?6:14,n=LIGHT?16:40,R=MOUND.foot*1.12;for(let j=0;j<=rings;j++)for(let i=0;i<n;i++){const q=j/rings,a=i/n*2*Math.PI,x=MOUND.x+Math.cos(a)*q*R,z=MOUND.z+Math.sin(a)*q*R;
      this.P.push(x,mound(x,z)-.05*q**6,z);this.O.push(q*q-1)}
    for(let j=0;j<rings;j++)for(let i=0;i<n;i++){const a=b+j*n+i,c=b+j*n+(i+1)%n;this.I.push(a,c,a+n,c,c+n,a+n)}}
  geometry(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.P,3));g.setAttribute('aOcc',new T.Float32BufferAttribute(this.O,1));g.setIndex(this.I);g.computeVertexNormals();return g}}

// Bare triangles with colour and a sway weight, for palms and scrub.
export class Leaves{
  declare P: number[];
  declare N: number[];
  declare C: number[];
  declare W: number[];
  declare I: number[];
  constructor(){this.P=[];this.N=[];this.C=[];this.W=[];this.I=[]}
  v(p: number[],n: number[],c: T.Color,s: number,w=0){this.P.push(...p);this.N.push(...n);this.C.push(c.r*s,c.g*s,c.b*s);this.W.push(w);return this.P.length/3-1}
  geometry(){const g=new T.BufferGeometry();for(const[k,a,n]of[['position',this.P,3],['normal',this.N,3],['color',this.C,3],['aW',this.W,1]] as [string,number[],number][])g.setAttribute(k,new T.Float32BufferAttribute(a,n));g.setIndex(this.I);return g}}
// Leaves keep their authored normal on both sides, so a crown lights as one soft volume,
// and let some sun through. Tint and sway vary with the plant's place in the world.
// Something to do in the middle of the long build.
export const halfway={run:()=>{}};
export const GRASS='transformed.xz+=aW*.09*vec2(sin(time*2.1+ph),cos(time*1.7+ph*1.3));';
export function leafMat(sway: string){if(LIGHT)return lit({side:T.DoubleSide,mats:false,head:'attribute float aW;',bend:'float ph=instanceMatrix[3].x+instanceMatrix[3].z;'+sway,tint:'float dry=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*43758.5);col*=mix(vec3(.86,.98,.86),vec3(1.22,1.02,.80),dry)*1.15;'});const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82,envMapIntensity:.8});m.onBeforeCompile=s=>{s.uniforms.time=U.time;s.uniforms.sun=U.sun;
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aW;uniform float time;')
    .replace('#include <color_vertex>',`#include <color_vertex>
     float dry=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*43758.5);vColor.rgb*=mix(vec3(.86,.98,.86),vec3(1.22,1.02,.80),dry);`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
     float ph=instanceMatrix[3].x+instanceMatrix[3].z;${sway}`);
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
    .replace('#include <common>','#include <common>\nuniform vec3 sun;')
    .replace('#include <lights_fragment_begin>',`#include <lights_fragment_begin>
     {vec3 sv=normalize((viewMatrix*vec4(sun,0.)).xyz),vd=normalize(vViewPosition);float back=pow(clamp(dot(-vd,sv)*.5+.5,0.,1.),4.);
      reflectedLight.directDiffuse*=mix(.55,1.,1.-back);reflectedLight.directDiffuse+=reflectedLight.directDiffuse*vec3(.55,.75,.05)*back;reflectedLight.indirectDiffuse*=.82;}`)};return m}
// Photographed needles and grass. Read a little sharper than usual, or they melt into one shape from afar, and the
// cut widens with distance so that crowns keep their mass.
function firMat(){
  const m=leafMat(PALM) as T.MeshStandardMaterial,base=m.onBeforeCompile;m.map=SCANS.gF.value;m.alphaTest=.45;m.alphaToCoverage=true;m.roughness=.92;m.envMapIntensity=.7;
  m.onBeforeCompile=(s,r)=>{base.call(m,s,r);
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`vec4 leaf=texture2D(map,vMapUv,-1.6);float vd=length(vViewPosition);
     bool wood=vMapUv.y>.34;leaf.a*=1.+.35*smoothstep(12.,90.,vd);float lum=dot(leaf.rgb,vec3(.3,.6,.1));
     diffuseColor*=vec4(wood?${GATES?'mix(vec3(.034,.062,.034),vec3(.155,.200,.078),smoothstep(.0,.13,lum))*2.1':'mix(leaf.rgb,lum*vec3(.72,1.18,.70),.65)*(.62+8.*lum)'}:leaf.rgb*vec3(1.20,1.45,.95)*mix(1.,2.1,smoothstep(12.,75.,vd)),leaf.a);`)
     .replace('reflectedLight.directDiffuse*=mix(.55,1.,1.-back);reflectedLight.directDiffuse+=reflectedLight.directDiffuse*vec3(.55,.75,.05)*back;','reflectedLight.directDiffuse*=mix(.60,1.,1.-back);reflectedLight.directDiffuse+=reflectedLight.directDiffuse*vec3(.05,.30,.0)*back;');
    // A crown is one body: bright on the side of the sun and on top, blue and dim away from it, never black. Each tree has a green of its own.
    if(GATES){s.vertexShader=s.vertexShader.replace('vColor.rgb*=mix(vec3(.86,.98,.86),vec3(1.22,1.02,.80),dry);','if(uv.y>.34){float own=fract(dry*37.7);vColor.rgb*=mix(vec3(.80,.95,.94),vec3(1.20,1.10,.78),dry*dry)*(.68+.50*own);}else vColor.rgb*=mix(vec3(.86,.98,.86),vec3(1.22,1.02,.80),dry);');
     s.fragmentShader=s.fragmentShader.replace('reflectedLight.indirectDiffuse*=.82;',`if(vMapUv.y>.34){vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);float day=.5+.5*dot(wn,normalize(vec3(sun.x,.35,sun.z)));
      reflectedLight.indirectDiffuse*=.62+.85*day*day+.35*max(wn.y,0.);reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(.30,.25,.15)*day+vec3(.10,.13,.17)*(1.-day));reflectedLight.directDiffuse*=.72;}else reflectedLight.indirectDiffuse*=.82;`)}};
  m.customProgramCacheKey=()=>'fir';return m}
function palm(R: number[],mid=1){ // mid: how much coarser, for trees that nobody stands beside
  const L=new Leaves(),col=(c: number)=>new T.Color(c),at=(y: number)=>Math.sin(y/.9*.25)*.55,top=7.05,tx=at(top);
  // trunk: overlapping rows of cut leaf bases, each row turned half a step
  const bark=[0x8a6a49,0x6d5138,0x9b7c58].map(col),rows=LIGHT?9:50/mid|0,seg=LIGHT?6:mid>1?8:12;
  // The trunk of a date palm is a dark fibrous core set all round with the stubs of old fronds, each cut off at a slant.
  const R0=(y: number)=>.135+.12*Math.exp(-Math.max(0,y+.1)*2.2)+.075*sstep(5.9,6.9,y);
  if(!LIGHT){const N=14,n=9,b=L.P.length/3,core=[0x3d2c1f,0x2e2119,0x4b3828].map(col);for(let j=0;j<=N;j++)for(let i=0;i<=n;i++){const y=-.3+(top+.35)*j/N,a=i/n*6.283,q=R0(y);L.v([at(y)+Math.cos(a)*q,y,Math.sin(a)*q],[Math.cos(a),0,Math.sin(a)],core[(i+j)%3],.8);if(i<n&&j<N){const k=b+j*(n+1)+i;L.I.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)}}
   const stubs=mid>1?170:380,tone=[0x8f7a60,0x7a644c,0xa08a6c,0x6a5641].map(col),cutc=[0xc0a67c,0xa88d66].map(col);
   for(let i=0;i<stubs;i++){const y=-.12+(top+.1)*(i+lr(-.4,.4))/stubs,a=i*2.39996+lr(-.10,.10),q=R0(y)-.012,k=mid>1?1.45:1,w=(.062+.35*(q-.12)*.25)*k*lr(.85,1.15),h=lr(.13,.22)*k*(y>6?1.35:1),out=lr(.035,.065)+(y>6?.05:0),ca=Math.cos(a),sa=Math.sin(a),lean=lr(-.02,.02),grey=lr(.72,1.12)*(.8+.2*sstep(0,3,y)),c=tone[i&3];
    const P=(s: number,u: number,o: number)=>[at(y+u)+ca*(q+o)-sa*(s+lean*u*4),y+u,sa*(q+o)+ca*(s+lean*u*4)],nn=(s: number,u: number)=>[ca-sa*s,u,sa+ca*s];
    const v=[L.v(P(-w,0,0),nn(-.9,-.1),c,grey*.45),L.v(P(w,0,0),nn(.9,-.1),c,grey*.45),L.v(P(-w*.62,h,out),nn(-.7,.15),c,grey*1.05),L.v(P(w*.62,h,out),nn(.7,.15),c,grey*1.05),L.v(P(0,h*.55,out*1.25),nn(0,0),c,grey*1.15),
      L.v(P(-w*.62,h,out),nn(0,1.4),cutc[i&1],grey),L.v(P(w*.62,h,out),nn(0,1.4),cutc[i&1],grey),L.v(P(w*.4,h*1.02,-.01),nn(0,1.4),cutc[i&1],grey*.5),L.v(P(-w*.4,h*1.02,-.01),nn(0,1.4),cutc[i&1],grey*.5),L.v(P(0,h+.012,out*1.25),nn(0,1.4),cutc[i&1],grey)];
    for(const f of[[0,1,4],[0,4,2],[1,3,4],[2,4,3],[5,9,8],[9,7,8],[9,6,7],[0,2,8],[1,7,3]])L.I.push(...f.map(e=>v[e]))}}
  else for(let j=0;j<rows;j++){const y0=-.3+(top+.3)*j/rows,y1=-.3+(top+.3)*(j+1.12)/rows,r=(y: number)=>.165+.13*Math.exp(-Math.max(0,y+.1)*2.6)+.10*sstep(6.1,7,y),b=L.P.length/3;
    for(const[y,o,s]of[[y0,-.012,.42],[y0*.35+y1*.65,.018,.95],[y1,.038,1.2],[y1+.01,-.02,.5]])for(let i=0;i<seg;i++){const a=(i+(j&1)*.5)/seg*6.283,k=i&1?.012:-.012,q=r(y)+o+k*(o>0?1:0)+lr(-.012,.016)*(o>0?1.3:.5),n=[Math.cos(a),o>0?.25:-.5,Math.sin(a)];L.v([at(y)+Math.cos(a)*q,y+(i&1?.035:0)+(o>0?lr(-.022,.022):0),Math.sin(a)*q],n,bark[(i*7+j*5)%3],s*lr(.62,1.18))}
    for(let q=0;q<3;q++)for(let i=0;i<seg;i++){const a=b+q*seg+i,c=b+q*seg+(i+1)%seg;L.I.push(a,a+seg,c,c,a+seg,c+seg)}}
  const fresh=[0x667040,0x757c48,0x566032,0x848650].map(col),old=[0xa58a55,0x8f7147,0xb59a66].map(col),rib=[0x9aa05c,0x8a6b42].map(col);
  // fronds: spears in the heart, arches outside, then a skirt of dead ones on the trunk
  const count=LIGHT?(28/COARSE**.5|0):mid>1?74:98,live=LIGHT?.77:.60;for(let f=0;f<count;f++){const q=f/count,dead=q>live,a=f*2.39996+R[f%72]*.5,len=dead?lr(1.5,2.6):lr(2.5,3.25)*(.72+.28*sstep(0,.2,q)),cx=Math.cos(a),cz=Math.sin(a);
    let e=dead?lr(-1.45,-.70):1.42-1.72*(q/live)**.85+lr(-.13,.13),x=.10,y=top+.14-(dead?LIGHT?lr(.15,.75):.08+1.05*(q-live)/(1-live)+lr(0,.12):q*.28),side=lr(-.25,.25);const pts: number[][]=[],N=LIGHT?4:mid>1?6:9,droop=dead?.55:lr(1.0,1.55)*(.55+.6*q);
    for(let i=0;i<=N;i++){pts.push([x,y,e]);x+=Math.max(-.04,Math.cos(e))*len/N;y+=Math.sin(e)*len/N;e=Math.max(-1.52,e-droop/N*(.45+1.4*i/N))}
    const P=(u: number)=>{const i=Math.min(N-1,u*N|0),t=u*N-i,A=pts[i],B=pts[i+1],r=A[0]+(B[0]-A[0])*t,w=side*u*u*len*.4;return[tx+cx*r-cz*w,A[1]+(B[1]-A[1])*t,cz*r+cx*w,A[2]+(B[2]-A[2])*t]};
    const c=dead?old[f%3]:fresh[f%4],rc=rib[dead?1:0],b=L.P.length/3,tone=dead?lr(.55,.95):lr(.8,1.1);
    for(let i=0;i<=N;i++){const u=i/N,p=P(u),w=.034*(1-u)+.006;for(const s of[-1,0,1])L.v([p[0]-cz*w*s,p[1]+(s?0:w*1.1),p[2]+cx*w*s],[-cz*s*.6,1,cx*s*.6],rc,tone*(s?.75:1.05),u*u)}
    for(let i=0;i<N;i++)for(const s of[0,1]){const k=b+i*3+s;L.I.push(k,k+3,k+1,k+1,k+3,k+4)}
    const pairs=LIGHT?(6/COARSE**.5|0):(dead?20:32)/mid|0;for(let j=0;j<pairs;j++)for(const s of[-1,1]){if(dead&&lr()<.3)continue;const u=.13+.87*(j+(s>0?.5:0))/pairs,p=P(u),ce=Math.cos(p[3]),se=Math.sin(p[3]),l=(dead?.36:.52)*Math.sin(Math.min(3,.55+u*2.35))**.7*lr(.85,1.12);
      const fw=.55+u*.55,lift=dead?-.3:.34-.25*u,ax=cx*ce*fw-cx*se*lift-cz*s*.78,ay=se*fw+ce*lift,az=cz*ce*fw-cz*se*lift+cx*s*.78,k=l/Math.hypot(ax,ay,az),d=[ax*k,ay*k,az*k],w=(dead?.014:.027)*(LIGHT?4.5*COARSE**.5:mid),wx=cx*ce*w,wy=se*w,wz=cz*ce*w;
      const n=[cx*.55*ce-cx*se*.4-cz*s*.35,.85,cz*.55*ce-cz*se*.4+cx*s*.35],sh=tone*lr(.82,1.12)*(.62+.45*u),tip=u>.8||dead?1.15:1,g=l*(dead?.3:.13);
      const o=L.v(p.slice(0,3),n,c,sh*.7,u*u),m1=L.v([p[0]+d[0]*.45+wx,p[1]+d[1]*.45+wy,p[2]+d[2]*.45+wz],n,c,sh,u*u+.05),m2=L.v([p[0]+d[0]*.45-wx,p[1]+d[1]*.45-wy,p[2]+d[2]*.45-wz],n,c,sh,u*u+.05),t=L.v([p[0]+d[0],p[1]+d[1]-g,p[2]+d[2]],n,c,sh*tip,u*u+.15);L.I.push(o,m1,m2,m1,t,m2)}}
  // hanging date bunches
  const date=[0xa4521f,0x7d3517,0xc07a2c].map(col);if(!LIGHT)for(let k=0;k<6/mid;k++){const a=k*1.05*(mid>1?2:1)+.4,cx=Math.cos(a),cz=Math.sin(a);for(let i=0;i<26;i++){const h=lr(),r=.36+.12*Math.sin(h*3)*lr(-1,1),z=.13*Math.sin(.4+h*2.4)*lr(-1,1),p=[tx+cx*r-cz*z,top-.12-h*.62,cz*r+cx*z],s=.026,o=[[s,0,0],[0,0,s],[-s,0,0],[0,0,-s],[0,s*1.5,0],[0,-s*1.5,0]].map(q=>L.v(p.map((v,i)=>v+q[i]),[q[0]/s+cx*.5,q[1]/s+.3,q[2]/s+cz*.5],date[i%3],1));
      for(let j=0;j<4;j++)L.I.push(o[j],o[(j+1)%4],o[4],o[(j+1)%4],o[j],o[5])}}
  return L.geometry()}
// A dry desert tussock: a dense cushion of fine arching blades, green at the heart.
export function tussock(R: number[],heart=0x6f7743,tip=0xc2a86c){const L=new Leaves(),A=new T.Color(heart),B=new T.Color(tip),c=new T.Color();
  for(let i=0;i<44;i+=LIGHT?4:1){const a=i*2.39996,o=(i/44)**.7,l=(.95-.45*o)*(.7+.5*R[i]),r=.17*o*(.5+R[i+44]),cx=Math.cos(a),cz=Math.sin(a),w=LIGHT?.036:.0115,sp=.18+o*.62,b=L.P.length/3;
    for(const[q,k]of[[0,1],[.5,.8],[1,0]]){const x=r+sp*l*q*(.55+.6*q),y=l*q*(1-.42*q*o)-.02,n=[cx*.45,.85,cz*.45];c.copy(A).lerp(B,clamp(q*.75+(R[(i*3)%104]-.35)*.7));for(const s of k?[-1,1]:[0])L.v([cx*x-cz*w*k*s,y,cz*x+cx*w*k*s],n,c,.42+.72*q,y*y)}
    L.I.push(b,b+1,b+2,b+2,b+1,b+3,b+2,b+3,b+4)}
  return L.geometry()}

// The mesas in height() are smooth drums, and bolts and feet depend on them. What the player
// sees is a skin of carved sandstone hung just outside: beds of hard and soft rock, master
// joints, alcoves, a broken rim. It never dips below the drum, so no bolt stops in clear air.
const hash=(a: number,b=0)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
// where s falls in a row of blocks of uneven width: [block number, distance to the nearest joint]
const course=(s: number,w: number,k: number)=>{const i=Math.floor(s/w),at=(n: number)=>(n+hash(n,k)*.72)*w,a=at(i);return s<a?[i-1,Math.min(s-at(i-1),a-s)]:[i,Math.min(s-a,at(i+1)-s)]};
// where the camera can be: the ledge, the towers and the map view
const EYES=[[0,-6],[-45,-60],[45,-60],[-45,-150],[45,-150]];
// Courts cut into the cliffs for the tombs of desert.ts: [mesa, bearing, half width, floor, height, kind]. Each has a flat back just outside the drum.
let cuts: Court[] | undefined;
const courts=()=>cuts??=GREEN?[]:[[3,2.70,9.4,17.4,25,0],[3,2.36,5.2,17.0,13.5,1],[3,3.02,5,17.4,14.5,2],[2,.72,5.6,14.6,14,2],[2,1.02,4.6,14.4,12,1],[1,.70,3.5,8.1,3.7,3],[1,-.42,2.3,7.7,3.5,3]].map(([id,a,w,y,h,kind])=>{const [mx,mz,r]=MESAS[id],nx=Math.cos(a),nz=Math.sin(a);let d=0;
  for(let t=-w;t<=w;t+=w/8){let e=r*1.4;while(e>r*.5&&terrain(mx+nx*e+nz*t,mz+nz*e-nx*t,SKYLINE)<y+1.6)e-=.4;d=Math.max(d,e)}
  d+=.5;return{id,x:mx+nx*d,z:mz+nz*d,nx,nz,d,y,h,w,kind}});
interface Column{c:number;q:number;s:number;D:number[];Q:number[][];lim:number;top:number;edge:number;s1:boolean}
function cliffs(occ: (x: number, y: number, z: number) => number){
  const P: number[]=[],O: number[]=[],C: number[]=[],I: number[]=[];
  SKYLINE.forEach(([mx,mz,r,H],id)=>{if(!id)return;
    const far=Math.hypot(mx,mz+60)-r,ds=clamp(far*(mz>100?.017:.0089),.42,Math.min(2.8,r*.12))*(LIGHT?2.4:mobile&&!SHARP?1.4:1),k=clamp(r/42,.42,1.35),base=H*.30+1,n=Math.ceil(r*6.6/ds),step=6.2832/n;
    // thick cliff-forming beds between packs of thin ledges, thicker on far mesas where thin ones would only shimmer
    const rows: [y: number,hard: number,tone: number,bed: number,big: boolean][]=[],beds: number[]=[];for(let y=base-4*k,j=0;y<H*1.27+4;j++){const big=hash(j,id+40)>.76,t=big?(5+8*hash(j,id))*k:(.4+hash(j,id)**2*2.4)*clamp(ds*1.25,.7,2.3),hard=big?.75+.4*hash(j,id+9):hash(j,id+9)*.9,tone=hash(j,id+21),q=Math.max(1,Math.round(t/ds/1.9));
      beds.push(y);for(const u of[0,...(big?[.1]:[]),...Array.from({length:q},(_,i)=>.1+.82*(i+1)/(q+1)),.92])rows.push([y+u*t,hard-(u===0?.25:u>.9?.18:0),tone,j,big]);y+=t}
    const R=rows.length,W: Column[]=[],raw: boolean[]=[],cut=courts().filter(t=>t.id===id),bold=GREEN?0:sstep(70,190,far)*r;
    // the drum steps back twice; the skin steps back on the next bedding plane above that
    const steps=[.61,.85].map(q=>beds.findIndex((y: number)=>y>H*q+2*k+1));
    for(let i=0;i<=n;i++){const a=i*step-1.5,c=Math.cos(a),q=Math.sin(a);raw.push(EYES.some(([x,z])=>(x-mx-c*r)*c+(z-mz-q*r)*q>-r*.22))}
    // start in the unseen part, so the seen arc is one run of columns
    let s0=raw.indexOf(false),s=40,last=0;if(s0<0)s0=0;
    for(let e=1;e<=n;e++){const i=(s0+e)%n;if(!raw[i])continue;const a=i*step-1.5,c=Math.cos(a),q=Math.sin(a),ring: number[][]=[];
      let top=0,m=0;for(let d=1.34*r;d>.45*r;d-=Math.min(.02*r,.9)){const y=terrain(mx+c*d,mz+q*d,SKYLINE);if(y>top){top=y;ring.push([d,y])}}
      const Rt=(y: number)=>{while(m<ring.length-1&&ring[m][1]<y)m++;const[d1,y1]=ring[m],[d0,y0]=ring[Math.max(0,m-1)];return y1>y0&&y<y1?d0+(d1-d0)*clamp((y-y0)/(y1-y0)):d1};
      const foot=Rt(base);s+=Math.hypot(ds,last&&foot-last);last=foot;const fill=sstep(.42,.60,noise(s*.028/k,id*7.3)),bay=noise(s*.045/k,id*3.1)*2.6,edge=raw[(i+3)%n]&&raw[(i-3+n)%n]?1:0;
      // From afar only what is as big as a building shows, so far walls stand in buttresses with rounded heads and deep clefts between.
      const [fb,fg]=course(s+4*noise(s*.05,id),r*.36,id+90),flank=bold?Math.sqrt(clamp(fg/(r*.13)))*(.35+.65*hash(fb,id+4)):0;
      const[B,gap]=course(s,11*k,id),off=hash(B,id+2),spire=hash(B,id+61)>.92?(.07+.10*hash(B,3))*sstep(0,2.6*k,gap):0,dip=(noise(s*.013/k,id+.5)-.5)*4*k;
      const rim=top+H*(.13*sstep(.42,.72,noise(s*.026/k,id+20))+.05*hash(course(s,6*k,id+3)[0],id)**2+spire)*edge-dip+(bold?H*(.16*flank*hash(fb,id+8)):0)*edge;
      let lim=beds.reduce((v,y)=>Math.abs(y-rim)<Math.abs(v-rim)?y:v,-99);if(Math.abs(lim-rim)>.8*k)lim=rim;const D: number[]=[],Q: number[][]=[];let tier=foot;
      const niche=hash(B,id+77)>.62?[base+H*(.06+.5*hash(B,5)),(1.5+3*hash(B,8))*k]:0,mouth=clamp(gap/(2.6*k));
      for(let j=0;j<R;j++){if(j&&rows[j-1][0]>lim){D.push(D[j-1]);Q.push(Q[j-1]);continue}const[y,hard,,bed,big]=rows[j],up=Math.min(y,lim)+dip,h=clamp((up-base)/(H-base)),b0=Rt(Math.max(base,Math.min(up,top-.2))),[M,mg]=course(s+hash(bed,3)*9,(big?6.5:3.1)*k*(.6+hash(bed,4)),bed),storey=h*3.3|0,[J,jg]=course(s+(noise(up*.09/k,id)-.5)*5*k,11*k,id),late=hash(J,storey+id*5),deep=hash(J,storey+31);if(!rows[j-1]||rows[j-1][3]!==bed&&steps.includes(bed))tier=j?b0:foot;const b=Math.max(b0,tier-(up-base)*.05);
        let d=.7+bay+1.1*hash(J,id+2)+.9*late+1.35*hard+.7*hash(M,bed)**2+(big?1.1*k*noise(s*.21/k,up*.16/k+id):0);
        // most joints are hairlines, a few have opened into slots
        d-=2.6*deep**2.5*Math.max(0,1-jg/((.2+.6*deep)*k+ds*.6))+.5*(hash(M,9)>.5?1:.2)*Math.max(0,1-mg/(.12*k+ds*.7));
        if(up>top)d-=(up-top)*.22;
        // an alcove: flat arch above, floor running out below
        if(niche){const v=(up-niche[0])/niche[1],u=mouth;if(v>-.6&&v<1.4)d-=2.6*sstep(0,.5,u-(v>0?v*v*.5:0))*sstep(-.6,.2,v)*(v<1.25?1:0)}
        d=Math.max(.12,d*k)+bold*.11*flank*(1-.45*h);const sheer=foot-(up-base)*.10;
        let out=edge?d+Math.max(0,sheer-b)*fill:-.8;
        for(const t of cut){const cs=c*t.nx+q*t.nz;if(cs>.5&&up>t.y-3&&up<t.y+t.h&&Math.abs(t.d*Math.sqrt(1-cs*cs)/cs)<t.w)out=t.d/cs-b}
        D.push(out);Q.push([b+out,up])}
      W.push({c,q,s,D,Q,lim,top,edge,s1:raw[(i-1+n)%n]&&e>1})}
    const first=P.length/3,L=R+2,at=(y: number)=>{let j=0;while(j<R-1&&rows[j+1][0]<=y)j++;return j},jy=rows.map(r=>at(r[0]));
    W.forEach((w,i)=>{
      const sn=SUN.x*w.c+SUN.z*w.q,st=-SUN.x*w.q+SUN.z*w.c;
      for(let j=0;j<R;j++){const[d,y]=w.Q[j],over=rows[j][0]>w.lim,x=mx+w.c*d,z=mz+w.q*d;
        // the relief shades itself: march toward the sun across the skin, then gather what overhangs
        let o=0;if(sn>0&&!over)for(const t of[.7,1.5,2.8,5,8]){const V=W[Math.round(clamp(i+st*t/ds,0,W.length-1))],J=at(y+SUN.y*t);if(rows[J][0]<=V.lim)o=Math.max(o,clamp((V.Q[J][0]-d-sn*t)*2.2))}
        let v=0;if(!over)for(const[u,l]of[[-1,0],[1,0],[-3,0],[3,0],[0,1],[0,2],[0,4],[0,-2],[-2,3],[2,3]]){const V=W[clamp(i+u,0,W.length-1)],J=clamp(j+l,0,R-1);v+=clamp((V.Q[J][0]-d)/(.35+.45*(Math.abs(u)*ds+Math.abs(rows[J][0]-rows[j][0]))))}
        P.push(x,y,z);O.push(sn<-.25?1:o<1&&!over?Math.max(o,occ(x,y+.4,z)):o);C.push(w.s,clamp(v/4.2),rows[j][2])}
      const[b,b0]=w.Q[R-1],x=(e: number)=>P.push(mx+w.c*(b-e),0,mz+w.q*(b-e));
      x(3.2*k);P[P.length-2]=b0+.3;x(6*k);P[P.length-2]=w.top-1.5;for(let e=0;e<2;e++){O.push(0);C.push(w.s,e*.5,.5)}
      if(w.s1)for(let j=0;j<L-1;j++){const a=first+(i-1)*L+j;if(j<R-1&&rows[j][0]>=w.lim&&rows[j][0]>=W[i-1].lim)continue;I.push(a,a+1,a+L,a+L,a+1,a+L+1)}})});
  return{P,O,C,I}}

// A desert shrub, mostly dry twigs, in the wreath of sticks and leaf litter it has dropped.
export function shrub(){const L=new Leaves(),A=[0x7b7b55,0x8d8660,0x9a8a60].map(c=>new T.Color(c)),D=[0x6b543c,0x8d7454].map(c=>new T.Color(c));
  const blade=(p: number[],q: number[],w: number,n: number[],c: T.Color,s: number,k: number)=>{const dx=q[0]-p[0],dz=q[2]-p[2],l=Math.hypot(dx,dz)||1,x=-dz/l*w,z=dx/l*w;const a=L.v([p[0]-x,p[1],p[2]-z],n,c,s*.6,k),b=L.v([p[0]+x,p[1],p[2]+z],n,c,s*.6,k),t=L.v(q,n,c,s,k*1.3);L.I.push(a,b,t)};
  for(let i=0;i<30;i+=LIGHT?3:1){const a=i*2.39996,o=Math.sqrt((i+.5)/30),h=.50*Math.sqrt(1-o*o*.86)*lr(.8,1.12),r=o*.46*lr(.8,1.1),cx=Math.cos(a),cz=Math.sin(a),e=[cx*r,h,cz*r],n=[cx*o*.8,.75,cz*o*.8];
    blade([cx*.04,-.03,cz*.04],e,.008,n,D[i&1],.8,h*h);
    for(let j=0;j<(LIGHT?3:7);j++){const t=lr(.34,1),b=a+lr(-1.7,1.7),l=lr(.06,.17),p=[e[0]*t,e[1]*t,e[2]*t];blade(p,[p[0]+Math.cos(b)*l*.8,p[1]+l*lr(.2,.95),p[2]+Math.sin(b)*l*.8],.0075,n,j%3?A[(i+j)%3]:D[1],lr(.6,1.1)*(.5+.5*t),h*h)}}
  if(!LIGHT)for(let i=0;i<16;i++){const a=lr(0,6.283),r=lr(.35,.95),b=lr(0,6.283),l=lr(.06,.24),x=Math.cos(a)*r,z=Math.sin(a)*r;blade([x,.025,z],[x+Math.cos(b)*l,lr(.02,.05),z+Math.sin(b)*l],.009,[0,1,0],D[i&1],.9,0)}
  return L.geometry()}

// Where things stand: [x, z, kind] for ruins and [x, z] for palms.
export const RUINS=[[-23,-84,0],[21,-86,1],[-5,-93,2],[36,-80,0],[-36,-76,1],[9.8,-104,0],[-17,-108,1],[29,-106,2],[-1,-120,0],[47,-97,1]];
export const PALMS=[[-15,-58],[-19,-64],[24,-56],[28,-63],[-46,-92],[52,-78],[-30,-128],[40,-130],[66,-112],[-52,-140],[14,-146],[-15.5,-152],[-20,-50],[33,-50]];
export const STONES=[-80,-128,-160].map(z=>[4+22*Math.sin((z+62)*.017)+4.2,z]);
// Ground that loose rock must leave clear, listed before anything is scattered.
const KEEP=[...RUINS.map(([x,z])=>[x,z,3]),...PALMS.map(([x,z])=>[x,z,.9]),...STONES.map(([x,z])=>[x,z,1]),
  [-13,-75,3.4],[15,-74,3.4],[10,-91,3.4],[-27,-67,3.4],[27,-71,3.4],[-13,-98,3.4],[18,-101,3.4], // tower foundations
  [-11,-116,1.5],[18,-116,1.5],[-37,-57,13],[MOUND.x,MOUND.z,3.6], // smoke carriers' marks and the mine yard
  ...Array.from({length:17},(_,i)=>[-92+i*9.2,-176-i*1.7,2.6]),
  ...Object.values(ORIGINS).flatMap(([a,b])=>[[...a,6],[...b,5]])];
const open=(x: number,z: number,r: number)=>!onLanes(x,z,r)&&!gateway(x,z,r)&&KEEP.every(([a,b,q])=>(a-x)**2+(b-z)**2>(q+r)**2)&&free(x,z,r*.8);

// Draw a large still mesh in tiles, so that what lies behind the camera costs nothing. The tiles share
// one set of vertices and only the lists of triangles are cut up, which takes a few milliseconds.
interface Bin{n:number;i:number;ix:Uint32Array;box:T.Box3}
export function tiles(scene: T.Scene,mesh: T.Mesh,size: number,lie?: boolean){
  const g=mesh.geometry,p=g.attributes.position.array,ix=g.index!.array,n=ix.length/3,own=new Uint32Array(n),bins=new Map<number,Bin>();
  for(let i=0;i<n;i++){const a=ix[i*3]*3,x=p[a],z=p[a+2],s=Math.max(Math.abs(x),Math.abs(z+60))>240?size*3:size,k=Math.floor(x/s)*4096+Math.floor(z/s)+(s>size?1e8:0);let b=bins.get(k);if(!b)bins.set(k,b={n:0,i:bins.size} as Bin);b.n++;own[i]=b.i}
  const all=[...bins.values()];for(const b of all){b.ix=new Uint32Array(b.n*3);b.box=new T.Box3()}
  const at=new Uint32Array(all.length),low=new Float64Array(all.length*3).fill(Infinity),top=new Float64Array(all.length*3).fill(-Infinity),lists=all.map(b=>b.ix);
  for(let i=0;i<n;i++){const o=own[i],e=o*3,L=lists[o];let t=at[o];for(let k=i*3;k<i*3+3;k++){const v=ix[k],q=v*3,x=p[q],y=p[q+1],z=p[q+2];L[t++]=v;
    if(x<low[e])low[e]=x;if(x>top[e])top[e]=x;if(y<low[e+1])low[e+1]=y;if(y>top[e+1])top[e+1]=y;if(z<low[e+2])low[e+2]=z;if(z>top[e+2])top[e+2]=z}at[o]=t}
  all.forEach((b,i)=>{b.box.min.fromArray(low,i*3);b.box.max.fromArray(top,i*3)});
  scene.remove(mesh);
  return all.map(b=>{const t=new T.BufferGeometry();for(const k in g.attributes)t.setAttribute(k,g.attributes[k]);t.setIndex(new T.BufferAttribute(b.ix,1));t.boundingBox=b.box;t.boundingSphere=b.box.getBoundingSphere(new T.Sphere());
    const m=new T.Mesh(t,mesh.material);// level sand casts nothing
    m.castShadow=mesh.castShadow&&(!lie||(SHIP?b.box.max.y>2&&b.box.max.y-b.box.min.y>4:b.box.max.y-b.box.min.y>1.2));m.receiveShadow=mesh.receiveShadow;Object.assign(m.userData,mesh.userData);scene.add(m);return m})
}
// Everything that never moves is drawn as one batch.
export function joinStill(still: [T.BufferGeometry,T.Matrix4][]){
  const batch=new T.BatchedMesh(still.length,still.reduce((n,[g])=>n+g.attributes.position.count,0),still.reduce((n,[g])=>n+(g.index?.count||0),0),skin('timber'));
  for(const [g,at] of still){batch.setMatrixAt(batch.addInstance(batch.addGeometry(g)),at);g.dispose()}
  batch.perObjectFrustumCulled=true;batch.sortObjects=batch.frustumCulled=false;batch.castShadow=batch.receiveShadow=true;return batch
}
// Materials by name, so that a worker can shape the world and the page can dress it.
const wear=(m: T.Material,name: string)=>{m.userData.skin=name;return m};
const PALM='float gust=.6+.4*sin(time*.37+ph*.05);transformed+=aW*gust*vec3(.10*sin(time*1.1+ph+position.z*.8),.07*sin(time*1.9+ph+position.x*1.3),.08*cos(time*1.3+ph+position.x));';
const SKINS: Record<string,()=>T.Material>=SHAPER?{}:{adriatic,limestone,rock:rockMat,stone:stoneMat,ruin:ruinMat,wheat:grainMat,meadow:()=>grainMat(true),olive:()=>oliveMat(PALM),tussock:()=>leafMat(GRASS),palm:()=>leafMat(PALM),timber:()=>{const m=hullMat();m.userData.soil=1;return m},fir:firMat,fall:fallMat,sprig:()=>sprigMat(PALM),awning:()=>{const m=hullMat({side:T.DoubleSide});m.shadowSide=T.DoubleSide;return m}};
export const skin=(k: string)=>wear(SHAPER?{userData:{}} as T.Material:SKINS[k](),k);
// Three workers share the work: the ground, the convoy, and everything else. Without them one call does it all.
export interface Part{role:'ground'|'convoy'|'rest';heaps?:(g: T.BufferGeometry)=>void;places?:(still: [T.BufferGeometry | null,T.Matrix4][])=>void;seed?:(rnd: number)=>void;dealt?:(rnd: number,lot: number)=>void}
const DRAWS=189,LOT=472019572; // how often the convoy draws from rnd(), and where it leaves the carpenters' dice
export const mark=(scene: T.Scene,kind: string)=>{const o=new T.Object3D();o.userData.mark=kind;scene.add(o)};
export interface Built{rim: T.DataTexture; cover: T.Vector3[]; mine: T.Vector3; brazier: T.Vector3; ground: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]; water?: Water; solid: { x: number; z: number; r: number; }[]}
export type World=Built;
// How far the fine ground reaches to either side.
const WIDE=SHIP?128:92;
export function layGround(scene: T.Scene,mat: T.MeshStandardMaterial,out: {rim: T.DataTexture}){
  // The rock high above the field is only drawn, see relief().
  const lay=GATES?(x: number,z: number)=>{const h=terrain(x,z,SKYLINE);return h+relief(x,z,h)}:(x: number,z: number)=>terrain(x,z,SKYLINE);
  const R=1500,N=440,ras=new Float32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)ras[j*N+i]=lay((i/(N-1)-.5)*R,(j/(N-1)-.5)*R-150);
  let peak=0;for(let i=0;i<ras.length;i++)if(ras[i]>peak)peak=ras[i];// a ray above every summit is done
  const rh=(x: number,z: number)=>{const i=((x/R+.5)*(N-1))|0,j=(((z+150)/R+.5)*(N-1))|0;return i<0||j<0||i>=N||j>=N?0:ras[j*N+i]};
  const occ=(x: number,y: number,z: number)=>{let o=0;for(let t=6,k=0;k<40&&y+SUN.y*t<peak;k++,t*=1.12){const d=rh(x+SUN.x*t,z+SUN.z*t)-(y+SUN.y*t);if(d>0)o=Math.max(o,clamp(d/(1.2+t*.025)));if(o>=1)break}return o};
  // How high the shadow of the cliffs reaches over each spot, for the sun shafts.
  if(!LIGHT){const n=256,a=new Uint16Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=((i+.5)/n-.5)*R,z=((j+.5)/n-.5)*R-150;let h=-20;for(let t=6;t<420&&peak-SUN.y*t>h;t*=1.07)h=Math.max(h,rh(x+SUN.x*t,z+SUN.z*t)-SUN.y*t);a[j*n+i]=T.DataUtils.toHalfFloat(h)}
    const t=out.rim=new T.DataTexture(a,n,n,T.RedFormat,T.HalfFloatType);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true}
  const grid=(n: number,fx: (u: number) => number,fz: (u: number) => number,sink?: boolean,skin?: { P: number[]; O: number[]; C: number[]; I: number[]; })=>{const P=new Float32Array(n*n*3),O=new Float32Array(n*n),I=new Uint32Array((n-1)*(n-1)*6);
    for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
      const x=fx(i/(n-1)*2-1),z=fz(j/(n-1)*2-1);
      // The wide grid can miss an island altogether on light graphics. Leave the bed here and lay each island below.
      const y=sink&&SHIP&&ISLANDS.some(([a,b])=>(x-a)**2+(z-b)**2<ISLAND_RADIUS**2)?-7:lay(x,z);
      P[k*3]=x;P[k*3+1]=y-(sink&&Math.abs(x)<88&&Math.abs(z+20)<88?2.5:0);P[k*3+2]=z;O[k]=occ(x,y+.4,z)}
    const buried=(a: number)=>Math.abs(P[a*3])<WIDE-6&&Math.abs(P[a*3+2]+20)<86;
    // the sea hides its bed where it is deep
    const deep=(a: number)=>SHIP&&!LIGHT&&P[a*3+1]<-4.9;let q=0;
    for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i;if(sink&&buried(a)&&buried(a+n+1)||deep(a)&&deep(a+1)&&deep(a+n)&&deep(a+n+1))continue;I[q++]=a;I[q++]=a+n;I[q++]=a+1;I[q++]=a+1;I[q++]=a+n;I[q++]=a+n+1}
    let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('aOcc',new T.BufferAttribute(O,1));g.setIndex(new T.BufferAttribute(SHIP?I.slice(0,q):I,1));
    // the skin goes first, so that depth rejects the drums behind it before they are shaded
    if(skin){let s=new T.BufferGeometry();s.setAttribute('position',new T.Float32BufferAttribute(skin.P,3));s.setAttribute('aOcc',new T.Float32BufferAttribute(skin.O,1));s.setIndex(skin.I);s.setAttribute('aCl',new T.Float32BufferAttribute(skin.C,3));if(LIGHT){s.computeVertexNormals();s=simplify(s,3.2*COARSE);s.deleteAttribute('normal')}g.setAttribute('aCl',new T.BufferAttribute(new Float32Array(n*n*3),3));g=mergeGeometries([s,g])}
    g.computeVertexNormals();return g};
  // A phone's picture is too small to show the difference, and it opens sooner.
  const wide=LIGHT?(110/COARSE**.5|0):mobile&&!SHARP?270:SHIP?310:380,close=LIGHT?(100/COARSE**.5|0):mobile&&!SHARP?280:400;
  const wp=(u: number)=>Math.sign(u)*(.42*Math.abs(u)+.58*Math.abs(u)**2.4)*735;
  const vast=new T.Mesh(grid(wide,wp,u=>wp(u)-190,true,cliffs(occ)),mat);
  const field=grid(close,u=>u*WIDE,u=>u*92-20);
  const islands=SHIP?ISLANDS.map(([x,z])=>grid(LIGHT?21:41,u=>x+u*ISLAND_RADIUS,u=>z+u*ISLAND_RADIUS)):[];
  const near=new T.Mesh(SHIP?mergeGeometries([field,...islands]):field,mat);
  vast.receiveShadow=near.receiveShadow=near.castShadow=true;scene.add(vast,near);
  if(GATES&&!LIGHT){near.castShadow=false;scene.add(shade(near,close,mat))}
  return {vast,near}
}

// The shadow of the ground needs a quarter of its triangles, and none where it lies level. This stand-in never shows, see
// fenceShadows(). It keeps below the ground it stands for, or that would lie in a shadow of its own.
function shade(near: T.Mesh,n: number,mat: T.Material){
  const p=near.geometry.attributes.position.array,m=(n>>1)+1,P=new Float32Array(m*m*3),I: number[]=[],B=6,at=(i: number)=>Math.min(n-1,i*2);
  for(let j=0,k=0;j<m;j++)for(let i=0;i<m;i++,k++){const a=at(i),b=at(j);let y=1e9;for(let v=Math.max(0,b-1);v<=Math.min(n-1,b+1);v++)for(let u=Math.max(0,a-1);u<=Math.min(n-1,a+1);u++)y=Math.min(y,p[(v*n+u)*3+1]);const o=(b*n+a)*3;P[k*3]=p[o];P[k*3+1]=y;P[k*3+2]=p[o+2]}
  for(let J=0;J<m-1;J+=B)for(let K=0;K<m-1;K+=B){const j1=Math.min(m-1,J+B),i1=Math.min(m-1,K+B);let low=1e9,top=-1e9;for(let j=J;j<=j1;j++)for(let i=K;i<=i1;i++){const y=P[(j*m+i)*3+1];low=Math.min(low,y);top=Math.max(top,y)}
    if(top-low>.8)for(let j=J;j<j1;j++)for(let i=K;i<i1;i++){const a=j*m+i;I.push(a,a+m,a+1,a+1,a+m,a+m+1)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setIndex(I);g.computeBoundingSphere();
  const o=new T.Mesh(g,mat);o.castShadow=true;o.userData.shade=true;return o
}

export function buildWorld(scene: T.Scene,contacts: {convoy:(x: number,z: number,yaw: number,ox?: boolean)=>void},part?: Part): Built{
  if(HOME)return buildHome(scene,part);
  if(ARENA)return buildArena(scene,part);
  if(SHIP)return buildCoast(scene,contacts,part);
  if(GATES)return buildVillage(scene,contacts,part);
  const out={} as Built,mat=skin('rock') as T.MeshStandardMaterial,{vast,near}=part?{} as Partial<ReturnType<typeof layGround>>:layGround(scene,mat,out);
  const loose=LIGHT&&ground(true),d=new T.Object3D(),scatter=(n: number,f: (o: T.Object3D,c: number)=>boolean | void)=>{const a: T.Matrix4[]=[];for(let t=0;t<n*12&&a.length<n;t++){if(f(d,a.length)===false)continue;d.updateMatrix();a.push(d.matrix.clone())}return a},
    inst=(g: T.BufferGeometry,m: T.Material,...sets: T.Matrix4[][])=>{if(m===mat&&LIGHT){m=loose as T.Material;g.setAttribute('aOcc',new T.BufferAttribute(new Float32Array(g.attributes.position.count),1));g.setAttribute('aCl',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3))}const all=LIGHT&&m===loose?sets.flat().filter(k=>Math.hypot(k.elements[8],k.elements[9],k.elements[10])>.33):sets.flat();
      // Plants thin out, and each patch of ground is skipped when out of view.
      if(LIGHT){const patch=new Map<string,T.Matrix4[]>();all.forEach((k,i)=>{if(g.attributes.aW&&i%(all.length>500?4:all.length>100?2:1))return;const e=k.elements,at=Math.floor(e[12]/70)+','+Math.floor(e[14]/70);(patch.get(at)||patch.set(at,[]).get(at)!).push(k)});for(const L of patch.values()){const q=new T.InstancedMesh(g,m,L.length);L.forEach((k: T.Matrix4,i: number)=>q.setMatrixAt(i,k));q.castShadow=true;q.computeBoundingSphere();scene.add(q)}return}
      const patch=new Map<number,T.Matrix4[]>();for(const k of all){const e=k.elements,at=Math.floor((e[12]+60)/120)*999+Math.floor(e[14]/120);(patch.get(at)||patch.set(at,[]).get(at)!).push(k)}
      for(const L of patch.values()){const q=new T.InstancedMesh(g,m,L.length);L.forEach((k: T.Matrix4,i: number)=>q.setMatrixAt(i,k));q.castShadow=q.receiveShadow=true;q.computeBoundingSphere();q.userData.scatter=true;q.userData.small=g===rough||!!g.attributes.aW||all.length>2000;scene.add(q)}};
  // rocks reuse the terrain material so strata and dust match
  const drifts=new Drifts(),steep=(x: number,z: number)=>Math.hypot(height(x+.6,z)-height(x-.6,z),height(x,z+.6)-height(x,z-.6))/1.2;
  const rough=boulder(LIGHT?0:2,12),fine=boulder(LIGHT?1:6,20),size=V();for(const g of[rough,fine]){g.computeBoundingBox();size.max(g.boundingBox!.max)}
  const stones=[];for(let v=0;v<3;v++)stones.push(...scatter(430,(o,c: number)=>{const near=c<40,x=near?rnd(-27,27):rnd(-330,330),z=near?rnd(-24,30):rnd(-430,-44);const y=height(x,z);if(near&&(y<11.5||Math.hypot(x,z-2)<15))return false;if(!near&&(Math.hypot(x-4,z+62)<15||onLane(x,z,8)))return false;
      const s=near?rnd(.25,.9):Math.min(3.4,.22+rnd()**5*3.6);o.position.set(x,y-s*.12,z);o.rotation.set(rnd(-.25,.25),rnd(6.28),rnd(-.25,.25));o.scale.set(s*rnd(.8,1.3),s*rnd(.7,1.2),s);
      // none may hang on a cliff face; the big ones gather sand
      const wide=Math.max(o.scale.x*size.x,o.scale.z*size.z)*.95;
      if(near?!free(x,z,wide):steep(x,z)>1.1||!open(x,z,wide)){o.scale.setScalar(0);return}
      if(s>.3)solid({x,z,r:wide,rock:1,top:o.scale.y*.7});
      if(!near&&s>1.1&&Math.abs(x)<130&&z>-240)drifts.add(x+s*.9,z+s*.15,s*1.25,s*.2,1.8)}));
  // detail goes to the few that are big enough to show it
  {const span=(m: T.Matrix4)=>Math.hypot(m.elements[8],m.elements[9],m.elements[10]),fit=LIGHT?1.8:.85,// far off, a coarse stone looks the same
   far=(m: T.Matrix4)=>!LIGHT&&Math.hypot(m.elements[12],m.elements[14]+70)>120+45*span(m),big=stones.filter(m=>span(m)>fit&&!far(m)),small=stones.filter(m=>{const s=span(m);return s>0&&(s<=fit||far(m))});
   inst(fine,mat,big);inst(rough,mat,small)}
  const chipStone=(w: number,h: number,d: number)=>{const M=new Masonry();M.box(w,h,d,{p:[0,0,0],rough:.26,b:.2,out:.03,floor:0});const g=M.geometry();for(const k of['color','aSt','uv'])g.deleteAttribute(k);return g};
  const pebbles=scatter(3200,(o,c: number)=>{const nr=c<420,x=nr?rnd(-20,20):rnd(-130,130),z=nr?rnd(-13,20):rnd(-230,-40),y=height(x,z);if(nr&&(y<13||fbm(x*.3,z*.3,2)<.45)||!nr&&fbm(x*.06+4,z*.06,2)<.5)return false;const s=(nr?.03:.07)+rnd()**4*(nr?.09:.30);o.position.set(x,y+s*.1,z);o.rotation.set(rnd(6),rnd(6),rnd(6));o.scale.set(s*rnd(.8,1.5),s*rnd(.5,.9),s)});
  halfway.run();
  // tussocks
  {const g=tussock(Array.from({length:104},()=>rnd())),m=skin('tussock');
    const wild=scatter(2200,(o,c: number)=>{const near=c<70,x=near?rnd(-26,26):rnd(-280,280),z=near?rnd(-24,30):rnd(-480,-45),y=height(x,z);if(near&&(y<11.5||Math.hypot(x,z)<5)||!near&&fbm(x*.02,z*.02,2)<.45)return false;const s=near?rnd(.35,.8):rnd(.6,2);o.position.set(x,y-.04,z);o.rotation.set(0,rnd(6.28),0);o.scale.set(s,s*rnd(.7,1.1),s)});
   // more of it where water lingers: round the piers, the ruins and the bigger stones
   const spots=[...drifts.at];for(let i=0;i<17;i++)spots.push([-92+i*PITCH,-176-i*LEAN,2.6]);
   for(const[x,z]of PALMS)spots.push([x,z,.75],[x,z,1.3]);
   // The seeded draw above stays as it is. Three in four then move into stands of a few plants,
   // and those too far off to be seen are dropped.
   const homes: number[][]=[];for(let t=0;t<4000&&homes.length<96;t++){const x=lr(-170,170),z=lr(-300,-44);if(fbm(x*.02,z*.02,2)>.45&&height(x,z)<7&&!onLane(x,z,6)&&Math.hypot(x-4,z+62)>15)homes.push([x,z,lr(1.2,3.6)])}
   const settle=(k: T.Matrix4,x: number,z: number,s=1)=>{if(onLane(x,z,3.6))return false;k.elements[12]=x;k.elements[13]=height(x,z)-.04;k.elements[14]=z;if(s!==1)k.scale(new T.Vector3(s,s,s));return true};
   const grown=wild.filter((k,i)=>{if(i<70)return true;const e=k.elements;if(i%4===0)return Math.hypot(e[12],e[14])<260;const[x,z,r]=homes[i*7%homes.length],a=lr(0,6.283),q=r*lr()**.7;return i%9<5&&settle(k,x+Math.cos(a)*q*1.3,z+Math.sin(a)*q,Math.min(1,1.15/Math.hypot(e[0],e[2]))*lr(.5,1))});
   const bush=scatter(270,(o,c: number)=>{const[x0,z0,r]=c%3?homes[c%homes.length]:spots[c%spots.length],a=lr(0,6.283),q=c%3?r*lr(0,.8):r*lr(.8,1.2),x=x0+Math.cos(a)*q,z=z0+Math.sin(a)*q,s=lr(.5,1.25);if(onLane(x,z,3.6)||Math.hypot(x-4,z+62)<9)return false;o.position.set(x,height(x,z),z);o.rotation.set(0,lr(0,6.28),0);o.scale.set(s*lr(.9,1.2),s*lr(.75,1),s)});
   inst(shrub(),m,bush);
   inst(g,m,grown,scatter(900,(o,c: number)=>{const[x0,z0,r]=spots[c%spots.length],a=lr(0,6.283),q=r*lr(.75,1.5),x=x0+Math.cos(a)*q,z=z0+Math.sin(a)*q,s=lr(.3,1.1);if(fbm(x*.05,z*.05+3,2)<.42)return false;o.position.set(x,height(x,z)-.04,z);o.rotation.set(0,lr(0,6.28),0);o.scale.set(s,s*lr(.6,1),s)}))}

  const still: [T.BufferGeometry | null,T.Matrix4][]=[];const put=(k: Timber | null,x: number,z: number,ry=0,dy=0)=>still.push([!k?null:LIGHT?simplify(k.done(),.08*COARSE):indexed(k.done()),new T.Matrix4().makeRotationY(ry).setPosition(x,height(x,z)+dy,z)]);
  const S=STATION;S.y=height(S.x,S.z);
  // the caravan
  const settle=(k: Timber | null,x: number,z: number,ry: number,dy: number,kind?: 'wagon' | 'ox')=>{
    put(k,S.x+x,S.z+z,ry,dy);
    // Bed and wheels, the drawbar or the yoked pair, and each ox.
    const box=(u: number,v: number,hx: number,hz: number,o: {hood?: boolean; top: number})=>solid({x:S.x+x+u*Math.cos(ry)+v*Math.sin(ry),z:S.z+z+v*Math.cos(ry)-u*Math.sin(ry),hx,hz,ry,...o});
    if(kind==='wagon'){const hood=x===-4.6;box(0,-.05,1.2,2.2,{hood,top:1.7});if(hood)box(0,4.7,1.08,2.5,{hood,top:1.6});else box(0,3.3,.3,1.15,{top:.95})}
    if(kind)contacts.convoy(S.x+x,S.z+z,ry,kind==='ox')
  };
  if(part){part.seed!(seedNow());convoyPlaces((...a)=>settle(null,...a));for(let i=0;i<DRAWS;i++)rnd();grain(LOT);part.dealt!(seedNow(),LOT)}else{let n=0;const s0=seedNow();convoy(settle);if((globalThis as any).DICE){const e=seedNow();reseed(s0);while(seedNow()!==e){rnd();n++}(globalThis as any).DICE=[n,grain()]}}
  for(const [x,z,r] of PROPS)solid({x:S.x+x,z:S.z+z,r,top:r>.3?.6:9});
  OBST.push({x:S.x,z:S.z,r:8.4});for(const[x,z,ry,l,h]of[[-4.6,1.8,.95,1.5,2.5],[2,-1.8,.35,1.5,2],[5.2,3.6,-.7,1.5,1.9]])for(const q of[-1,0,1])COL.push({convoy:true,x:S.x+x+Math.sin(ry)*q*l,z:S.z+z+Math.cos(ry)*q*l,r:.95,y0:S.y,y1:S.y+h});
  // all masonry goes into one mesh with its own material
  const M=new Masonry(),far=new Masonry(),stand=(x: number,z: number,ry=0,dy=0)=>M.m.makeRotationY(ry).setPosition(x,height(x,z)+dy,z);
  // broken aqueduct across the basin
  {const tops=[];for(let i=0;i<17;i++){const x=-92+i*PITCH,z=-176-i*LEAN,y=height(x,z),top=tops[i]=brokenPier(i)?rnd(4,8):15.5;COL.push({stone:true,x,z,r:1.34,y0:y-1,y1:y+top-1});OBST.push({x,z,r:2});drifts.add(x,z,3.1,.62,1.6);if(i%3)drifts.add(x+lr(-.6,1.6),z+lr(.8,1.8)*(i&1?1:-1),lr(1.6,2.4),lr(.5,.95),1.7)}
   aqueduct(far,tops);city(far,drifts,courts());M.m.identity();
   for(let i=0;i<14;i++){const x=-38+rnd(16),z=-184+rnd(-7,9),w=rnd(.8,2),h=rnd(.7,1.4),l=rnd(.8,1.8),r=[rnd(-.4,.4),rnd(3),rnd(-.4,.4)],wide=Math.hypot(w,l)/2;
     if(onLanes(x,z,wide)||gateway(x,z,wide)||!free(x,z,wide))continue;
     solid({x,z,r:wide,rock:1,top:h*.7});M.box(w,h,l,{p:[x,height(x,z)+.2,z],r,b:.08,rough:.1});drifts.add(x,z,1.7,.24)}}
  // ruins, jars and a broken cart as cover
  out.cover=[];
  // a fluted shaft on an Attic base, built of drums that no longer quite line up
  const column=(x: number,z: number,h: number)=>{const tint=TINTS[lr(0,5)|0];M.box(1.15,.24,1.15,{p:[x,.10,z],rough:.02});M.drum(.60,.60,.11,{p:[x,.22,z],rows:2});M.drum(.52,.48,.10,{p:[x,.33,z],rows:2});
    for(let y=.43,n=Math.max(1,Math.round((h-.13)/.85)),k=0;k<n;k++){const d=(h-.13)/n;M.drum(.46-.05*y/5,.46-.05*(y+d)/5,d,{p:[x+lr(-.02,.02),y,z+lr(-.02,.02)],r:[lr(-.012,.012),lr(0,3),k===n-1?lr(-.02,.02):0],flute:.13,seg:40,cap:k===n-1,tint});y+=d}};
  const ruin=(x: number,z: number,t: number)=>{const k=new Timber(),ry=rnd(-.35,.35);stand(x,z,ry);
    const part=(u: number,v: number,o: Partial<Solid>)=>solid({x:x+u*Math.cos(ry)+v*Math.sin(ry),z:z+v*Math.cos(ry)-u*Math.sin(ry),...o,ry:ry+(o.ry||0)});
    if(t==0){part(-1.5,0,{r:.66});part(1.5,0,{r:.66});part(0,.1,{hx:.8,hz:.5,top:.9});part(.27,-1.2,{hx:1.06,hz:.46,ry:.3,top:.85});part(-1.6,-1.35,{r:.42,top:.4})}
    else if(t==1)part(0,0,{hx:2.05,hz:.45,top:1.4});
    else{part(0,.05,{hx:1.55,hz:.85,top:1.4});part(1.2,1,{hx:.66,hz:.24,top:1.2});part(-1.15,-1.3,{hx:.95,hz:.45,top:.9})}
   drifts.add(x,z,t===2?1.9:2.5,t===2?.12:.2,1.5);
    if(t==0){column(-1.5,0,rnd(2.4,4.4));column(1.5,0,rnd(1.2,2.1));M.box(1.5,.5,.85,{p:[0,.2,.1],r:[0,.2,0]});M.box(1.0,.42,.8,{p:[-.2,.66,.12],r:[.03,.32,.05],b:.07});M.drum(.44,.42,2.1,{p:[1.25,.40,-1.5],r:[0,.3,1.5708],flute:.13,seg:40,rows:8});M.box(.7,.4,.5,{p:[-1.6,.12,-1.35],r:[.2,.7,.15],rough:.08})}
    else if(t==1){for(let i=0;i<9;i++)M.box(rnd(.7,1.1),.46,rnd(.6,.8),{p:[-1.5+(i%4)*.95+(i>3?.4:0),.22+(i/4|0)*.46,rnd(-.06,.06)],r:[0,rnd(-.08,.08),0],rough:.035});for(let i=0;i<5;i++){const w=lr(.3,.7),h=lr(.22,.4),d=lr(.3,.5),u=-1.7+i*.85+lr(-.1,.1),y=lr(0,.12),v=lr(.95,1.5)*(i&1?1:-1);part(u,v,{r:Math.hypot(w,d)/2,top:h});M.box(w,h,d,{p:[u,y,v],r:[lr(-.4,.4),lr(0,3),lr(-.4,.4)],rough:.07,b:.06})}}
    else{for(let i=0;i<5;i++)k.box(3+[.05,-.12,.02,-.4,.08][i],.055,.285,{p:[[0,.05,-.02,.18,.03][i],.75+[0,.006,-.004,.01,0][i],-.6+i*.3],r:[0,0,.32],c:[0x7a5a3d,0x6b482d,0x856647,0x73523a,0x6b482d][i],m:0,ro:.95,w:.16,b:.012});for(const u of[-1.2,0,1.2])k.box(.11,.09,1.52,{p:[u*.949+.02,.68+u*.315,0],r:[0,0,.32],c:0x4a3222,m:0,w:.16,b:.015});
      for(let j=0;j<2;j++)k.box(3,.27,.05,{p:[-.09*j,.93+j*.28,.72],r:[0,0,.32],c:[0x7a5334,0x8a6646][j],m:0,ro:.95,w:.16,b:.012});for(const u of[-1.3,-.4,.5,1.35])k.box(.08,.62,.07,{p:[u*.949-.1,1.0+u*.315,.78],r:[0,0,.32],c:0x4a3222,m:0,w:.16,b:.012});
      k.tor(.58,.055,{p:[1.2,.6,1.0],r:[.25,0,0],c:0x4a3222,m:0,ro:.9,w:.16},26);k.tor(.63,.016,{p:[1.2,.6,1.0],r:[.25,0,0],c:0x4b4744,m:.6,w:.7},26);k.cyl(.10,.12,.24,{p:[1.2,.6,1.0],r:[1.82,0,0],c:0x6b482d,m:0,w:.16},12);for(let i=0;i<6;i++){const a=i*.524;k.bar([1.2-Math.cos(a)*.56,.6-Math.sin(a)*.54,1-Math.sin(a)*.14],[1.2+Math.cos(a)*.56,.6+Math.sin(a)*.54,1+Math.sin(a)*.14],.026,{c:0x7a5334,m:0,w:.16},6)}for(let i=0;i<4;i++)amphora(k,-1.8+i*.42,i%2?.17:.02,-1.02-rnd(.06),.95,[i%2?-1.5:0,rnd(6),0]);put(k,x,z,ry)}
    out.cover.push(V(x,0,z));for(const o of[-1.3,0,1.3])COL.push({stone:true,x:x+Math.cos(ry)*o,z:z-Math.sin(ry)*o,r:.62,y0:height(x,z)-1,y1:height(x,z)+1.25});OBST.push({x,z,r:2.2})};
  RUINS.forEach(a=>ruin(...a as XYZ));
  // milestones along the road
  for(const [x,z] of STONES){solid({x,z,r:.56,rock:1,top:2.2});stand(x,z,lr(-.3,.3));M.box(.9,.42,.9,{p:[0,.12,0]});M.drum(.33,.31,.12,{p:[0,.33,0],rows:2});M.drum(.31,.27,1.72,{p:[0,.44,0],rows:8});M.drum(.27,.22,.05,{p:[0,2.15,0],rows:2});drifts.add(x,z,1.1,.16)}
  // kerbstones, most of them sunk to the shoulder, some heaved or gone
  M.m.identity();for(const e of[-1,1])for(let z=-73;z>-300;){const l=lr(.55,1.15),x=4+22*Math.sin((z+62)*.017)+e*2.95,dx=.374*Math.cos((z+62)*.017);z-=l;if(lr()<.2||z<-172&&z>-184)continue;const loose=lr()<.14;
   M.box(.34,.5,l-.05,{p:[x+(loose?lr(0,.4)*e:lr(-.04,.04)),height(x,z)-(loose?.10:lr(.155,.24)),z+l/2],r:[loose?lr(-.2,.2):0,Math.atan(dx)+(loose?lr(-.6,.6):lr(-.05,.05)),lr(-.08,.08)],b:.035,rough:.05,out:.03,tint:quarry(x,z),floor:height(x,z)-1.15})}
  // the salt mine: timbered mouth, hoist, heaps and cut blocks
  {let x=-33;while(x>-58&&height(x-1.2,-57)<3.6)x-=.25;const z=-57,y=height(x+1.5,z);out.mine=V(x-1.4,y,z);const k=new Timber(),T0=0x6b482d,T1=0x4a3222,SW=0xf0ebe3;
   k.box(5,3.9,3.7,{p:[-2.55,1.9,0],c:0x050404,m:0,ro:1,w:0,b:.02});
   // Lagging boards hold the rubble back, wedges and lashings hold the sets
   for(const e of[-1,1]){for(let j=0;j<7;j++)k.box(3.0+.24*Math.sin(j*5+e),.40,.055,{p:[1.30+.1*Math.sin(j*3),.25+j*.5,e*(1.97-.022*j)],r:[e*.05,0,.014*Math.sin(j*7+e)],c:[T0,0x7d5a3a,0x5d4029][(j+ +(e>0))%3],m:0,ro:.9,w:.16,b:.012});
    for(let i=0;i<3;i++){const X=.25+i*1.15;k.bar([X,2.75,e*1.62],[X,3.52,e*1.05],.075,{c:T0,m:0,w:.16},8);k.box(.44,.07,.30,{p:[X,3.485,e*1.70],r:[0,0,.05],c:0xa88460,m:0,w:.16,b:.01});coil(k,[X,3.14,e*1.70],[X,3.36,e*1.70],.245,.020,5);k.box(.52,.14,.52,{p:[X,.02,e*1.83],c:T1,m:0,w:.16,b:.02})}}
   for(let i=0;i<3;i++){const X=.25+i*1.15;for(const e of[-1,1])k.box(.34,3.7,.34,{p:[X,1.75,e*1.75],r:[e*.05,0,0],c:T0,m:0,ro:.9,w:.16,b:.04});k.box(.38,.38,4.4,{p:[X,3.7,0],c:T1,m:0,ro:.9,w:.16,b:.04})}for(let i=0;i<9;i++)k.box(3.1,.09,.46,{p:[1.35,3.95+(i%2)*.02,-1.95+i*.49],c:[T0,0x7d5a3a][i%2],m:0,ro:.9,w:.16,b:.015});
   M.m.makeTranslation(x,y,z);for(const e of[-1,1])for(let i=0,up=0;i<7;i++){const w=rnd(.7,1.1),h=rnd(.5,.8),d=rnd(.6,1);if(i===4)up=0;up+=h;M.box(w,h,d,{p:[-.1+rnd(-.2,.3),up-h/2,e*(2.55+(i>3?.8:0))],r:[rnd(-.1,.1)*.4,rnd(-.3,.3),rnd(-.1,.1)*.4],b:.08,rough:.06})}
   for(const e of[-.45,.45])k.box(9,.07,.12,{p:[4.2,.10,e],c:T1,m:0,w:.16});for(let i=0;i<10;i++)k.box(.16,.07,1.5,{p:[.2+i*.9,.05,0],c:T0,m:0,w:.16});
   // ore sled heaped with salt
   k.box(1.7,.12,1.1,{p:[5.6,.34,0],c:T0,m:0,w:.16});for(const e of[-1,1]){k.box(1.7,.5,.07,{p:[5.6,.6,e*.55],c:0x7d5a3a,m:0,w:.16});for(const q of[-.55,.55])k.cyl(.19,.19,.1,{p:[5.6+q,.2,e*.5],r:[1.5708,0,0],c:T1,m:0,w:.16},14)}for(let i=0;i<14;i++)block(k,rnd(.2,.36),rnd(.18,.3),rnd(.2,.34),{p:[5.6+rnd(-.6,.6),.72+rnd(.25),rnd(-.35,.35)],r:[rnd(3),rnd(3),0],c:SW});
   const O=[x,y,z],low=(a: number,b: number)=>height(x+a,z+b)-y;[[3.2,5.4,2.5,2.1],[7.4,6.6,1.9,1.5],[4.4,-5.2,2.2,1.8],[8.8,-4.4,1.4,1.1]].forEach(([a,b,R,H],i)=>heap(k,a,b,R*1.05,H*.86,i+2,low));
   mouth(k);courts().filter(c=>c.kind===3).forEach((c,i)=>gallery(k,c,O,11+i));
   for(let i=0;i<16;i++)saltBlock(k,.62,.365,.445,[9.6+(i%4)*.02,low(9.6,-1.2)+.2+(i>>2)*.37,-1.9+(i%4)*.46+((i>>2)%2)*.05],[0,rnd(-.05,.05),0],i+20);
   for(const e of[-1.75,-.55])k.box(.8,.12,.14,{p:[9.6,low(9.6,-1.2)-.03,e],c:T1,m:0,w:.16});
   for(let i=0;i<6;i++){const a=rnd(-.5,.5);const p=[7.3+(i%3)*.78+rnd(.06),2.35+(i/3|0)*.8+rnd(.06)];solid({x:x+p[0],z:z+p[1],r:.34,top:.6});k.cyl(.33,.25,.5,{p:[p[0],.26,p[1]],c:0x9a8460,m:0,ro:1,w:.12},16);const o=k.g.at(-1);o!.computeBoundingBox();const m=o!.boundingBox!.getCenter(V());for(const[q,R]of[[.235,.335],[.08,.312],[-.10,.285]])coil(k,[m.x,m.y+q-.008,m.z],[m.x,m.y+q+.008,m.z],R-.01,.018,1,{},22,5);k.ball(.3,{p:[p[0],.47,p[1]],s:[1,.5,1],r:[0,a,0],c:SW,m:0,ro:.5,w:.1},12)}
   // tripod hoist with a hanging block
   const top=[4.2,5.6,-2.7];for(const a of[.4,2.5,4.6])k.bar([4.2+Math.cos(a)*1.5,0,-2.7+Math.sin(a)*1.5],top,.075,{c:T0,m:0,w:.16});k.tor(.3,.05,{p:[4.2,5.1,-2.7],c:T1,m:0},18);k.bar([4.2,5.1,-2.7],[4.2,2.3,-2.7],.02,{c:0xc7a878,m:0,w:0});block(k,.8,.55,.6,{p:[4.2,2.05,-2.7],r:[0,.4,0],c:SW});cord(k,[[4.2,2.36,-2.7],[4.60,2.30,-2.72],[4.64,1.76,-2.72],[4.2,1.755,-2.7],[3.78,1.76,-2.68],[3.80,2.30,-2.68],[4.21,2.37,-2.7]],.018,{},30,5);coil(k,[4.2,5.42,-2.7],[4.2,5.56,-2.7],.13,.022,5);
   for(const e of[-1,1]){k.bar([1.9,1.9,e*2.1],[2.3,2.5,e*2.2],.035,{c:T1,m:0});k.lathe([[0,-.10],[.055,-.08],[.085,0],[.060,.12],[.026,.24],[0,.36]],{p:[2.32,2.60,e*2.2],c:0xff8a2a,e:2.6,w:0},9);k.lathe([[.03,-.14],[.10,-.10],[.115,.0]],{p:[2.32,2.60,e*2.2],c:0x2c2a29,m:.8,w:.2},9);for(let i=0;i<6;i++){const a=i*1.047;k.bar([2.32+Math.cos(a)*.06,2.48,e*2.2+Math.sin(a)*.06],[2.32+Math.cos(a)*.115,2.68,e*2.2+Math.sin(a)*.115],.009,{c:0x2c2a29,m:.8,w:.2},4)}}
   // The mound by the entrance: sand over spoil, a rough breastwork of salt blocks on its brow and a few that slid off.
  {const {x:X,z:Z,top}=MOUND,Y=height(X,Z),O=[x,y,z];drifts.mound();platform(k,O,X,Z,mound,mound);
   // Bearing from north in degrees, distance, width, height, depth, and whether it lies on the block below it.
   [[-55,1.86,.60,.40,.44],[-35,1.92,.66,.44,.40],[-14,1.84,.58,.38,.46],[6,1.93,.64,.43,.42],[27,1.85,.62,.40,.45],[47,1.93,.60,.42,.40],
    [-45,1.90,.58,.36,.40,.36],[-23,1.86,.62,.34,.38,.37],[15,1.90,.60,.38,.40,.37],[36,1.87,.54,.34,.42,.36],
    [-84,1.90,.64,.42,.42],[-108,1.98,.48,.34,.40],[74,1.88,.60,.44,.42],[99,1.97,.62,.36,.40],
    [-68,2.75,.60,.38,.40],[20,2.72,.56,.36,.42],[58,2.98,.62,.40,.38],[-26,3.05,.44,.32,.36],[138,2.60,.58,.36,.42]].forEach(([deg,r,w,h,d,on],n)=>{
     const a=deg*Math.PI/180,u=Math.sin(a)*r,v=-Math.cos(a)*r,brow=r<2.1,q=(i: number)=>hash(n+1,i)-.5,tip=on?.09:brow?.16:.7;
     const low=on?Y+top+on:mound(X+u,Z+v)-.06,tall=on||!brow?h:Y+top+h-low,mid=low+tall/2;
     saltBlock(k,w*1.04,tall*1.03,d*1.06,[X-x+u,mid-y,Z-z+v],[tip*q(3),-a+q(4)*(brow?.6:3),tip*q(5)],n+60);
     if(brow)COL.push({stone:true,x:X+u,z:Z+v,r:.28,y0:low-.2,y1:low+tall-.08})});
   COL.push({stone:true,x:X,z:Z,r:2.1,y0:Y-1,y1:Y+top*.5},{stone:true,x:X,z:Z,r:1.5,y0:Y-1,y1:Y+top-.15});
   solid({x:X,z:Z,r:3.2,top,mound:1});OBST.push({x:X,z:Z,r:3.2})}
   put(k,x,z,0,y-height(x,z));OBST.push({x:x+5,z:z,r:6.5});
   for(const e of[-1,1])solid({x:x+1.4,z:z+e*1.95,hx:1.4,hz:.34});solid({x:x+5.6,z,hx:.9,hz:.66,top:1.1});solid({x:x+9.65,z:z-1.2,hx:.36,hz:.95,top:1.6});
   for(const[a,c,r]of[[3.2,5.4,2.4],[7.4,6.6,1.8],[4.4,-5.2,2.1],[8.8,-4.4,1.35]])solid({x:x+a,z:z+c,r});
   for(const a of[.4,2.5,4.6])solid({x:x+4.2+Math.cos(a)*1.5,z:z-2.7+Math.sin(a)*1.5,r:.12});for(const[a,c,r]of[[3.2,5.4,1.5],[4.4,-5.2,1.4],[5.6,0,.8]])COL.push({x:x+a,z:z+c,r,y0:y-1,y1:y+1.3})}
  // date palms
  {const R=Array.from({length:72},()=>rnd()),leaf=skin('palm'),near=aside(71,()=>palm(R)),far=LIGHT?near:aside(72,()=>palm(R,1.9));dice=LIGHT?102505726:-1387235199;
   // Each tree on its own, so that those out of view are skipped.
   PALMS.forEach(([x,z],i)=>{solid({x,z,r:.36});const d=new T.Object3D(),s=rnd(.8,1.15);d.position.set(x,height(x,z)-.15,z);d.rotation.set(0,rnd(6),0);d.scale.setScalar(s);d.updateMatrix();const q=new T.InstancedMesh(Math.hypot(x,z)<82?near:far,leaf,1);q.setMatrixAt(0,d.matrix);q.castShadow=q.receiveShadow=true;q.computeBoundingSphere();q.boundingSphere!.radius+=1;scene.add(q);OBST.push({x,z,r:.5});COL.push({x,z,r:.2,y0:height(x,z),y1:height(x,z)+6*s});drifts.add(x,z,1.3*s,.2)})}
  // the lookout: dry-stone wall, awning, brazier, jars and spare quivers
  {M.m.identity();for(let i=0;i<34;i++){const x=-11+i*.68,z=-14.2+Math.abs(x)*.12+rnd(-.12,.12),y=height(x,z);for(let l=0;l<2;l++)M.box(rnd(.62,.8),.33,rnd(.42,.56),{p:[x+(l%2)*.3,y+.13+l*.31,z+rnd(-.05,.05)],r:[rnd(-.05,.05),rnd(-.2,.2),rnd(-.05,.05)],b:.05,rough:.045,chip:.35})}
   // The old tent drew 38 numbers here. They still go by, because the fight uses the same dice.
   for(let i=0;i<38;i++)rnd();out.brazier=camp(skin,scene,height,6,-3,-.35)}
  for(const N of[M,far]){const m=new T.Mesh(LIGHT?simplify(N.geometry(),(x,y,z: number)=>(z<-150?.4:z<-30?.12:.08)*COARSE):N.geometry(),skin(N===far?'ruin':'stone') as T.MeshStandardMaterial);m.castShadow=m.receiveShadow=true;if(LIGHT)split(scene,m,m.material,N===far?160:60);else tiles(scene,m,N===far?160:40)}
  {const heaps=drifts.geometry();if(!near)part!.heaps!(heaps);else{const bare=near.geometry;if(LIGHT)heaps.setAttribute('aCl',new T.BufferAttribute(new Float32Array(heaps.attributes.position.count*3),3));if(LIGHT)bare.setAttribute('aCl',new T.BufferAttribute(new Float32Array(bare.attributes.position.count*3),3));near.geometry=mergeGeometries([bare,heaps]);bare.dispose()}}
  if(vast&&near){out.ground=[vast,near];near.userData.dry=true;if(!LIGHT){tiles(scene,vast,70);tiles(scene,near,24,true)}out.water=pools(scene,height)}else{mark(scene,'ground');mark(scene,'water')}
  // talus: broken rock on the slopes under the cliffs, most of it where the player looks
  const FANS=[3,2,3,2,3,5,4,1];
  inst(chipStone(1.7,1.5,1.6),mat,pebbles,scatter(2600,o=>{const[mx,mz,r]=MESAS[FANS[lr()*8|0]],a=lr(0,6.283),q=r*lr(.9,1.75),x=mx+Math.cos(a)*q,z=mz+Math.sin(a)*q;if(z>-34&&Math.abs(x)<50||(mx-x)*mx+(mz-z)*(mz+60)<0)return false;
    const y=height(x,z),k=steep(x,z);if(y<1.2||k>1.0||k<.12||fbm(x*.07,z*.07,2)<lr(.3,.62))return false;const s=.16+lr()**3*1.35;o.position.set(x,y+s*.12,z);o.rotation.set(lr(-.6,.6),lr(0,6.28),lr(-.6,.6));o.scale.set(s*lr(.8,1.4),s*lr(.45,.85),s);
    if(!open(x,z,s))o.scale.setScalar(0);else if(s>.35)solid({x,z,r:s,rock:1,top:s*.7})}),
   // slabs that came down whole lie against the foot of the wall
   scatter(260,o=>{const[mx,mz,r]=MESAS[FANS[lr()*8|0]],a=lr(0,6.283),q=r*lr(.85,1.45),x=mx+Math.cos(a)*q,z=mz+Math.sin(a)*q,y=height(x,z),k=steep(x,z);if(z>-34||(mx-x)*mx+(mz-z)*(mz+60)<0||Math.hypot(x+44,z+57)<14||y<2||k>.9||k<.2||fbm(x*.05+9,z*.05,2)<.44)return false;
    const s=.5+lr()**2.6*2.3;o.position.set(x,y+s*.15,z);o.rotation.set(lr(-.5,.5),lr(0,6.28),lr(-.5,.5));o.scale.set(s*lr(.8,1.6),s*lr(.4,.9),s);
    if(!open(x,z,s*1.2))o.scale.setScalar(0);else solid({x,z,r:s*1.2,rock:1,top:s*.7})}));
  if(part)mark(scene,'batch'),part.places!(still);else scene.add(joinStill(still as [T.BufferGeometry,T.Matrix4][]));
  // What the player walks around at the camp: tent posts, bed, jars, brazier and boulders.
  const c=Math.cos(-.35),s=Math.sin(-.35);
  out.solid=[[-3,0,.1],[3,0,.1],[-3,4,.1],[3,4,.1],[3.9,.2,.45],[1.4,3,.5],[2.1,3,.45],[-2.2,3,.5],[-1.6,3,.5],[-1,3,.5],[2.72,2.05,.42]].map(([u,v,r])=>({x:6+u*c+v*s,z:-3+v*c-u*s,r}));
  out.solid.push(...SOLIDS.filter(o=>o.rock&&Math.hypot(o.x,o.z-2)<22));
  return out}
