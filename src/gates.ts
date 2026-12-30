// What gives the Mountain Gates their name, and the wild country around the field: the shape of the high rock, the ruined
// Roman gate fortress across the pass, the waterfall beside it, woods, flowers and the broken bridge. All of it is for the eye:
// nobody walks there, and it draws from dice of its own, so the fight deals the same numbers with it or without it.
import * as T from 'three';
import {U,SKY,V,clamp,fbm,hash,noise,sstep} from './core.ts';
import {FILM,LIGHT} from './light.ts';
import {BRIDGE,PERCHES,PILES,goat} from './place.ts';
import {COL,Leaves,Masonry,OBST,height,lr} from './world.ts';
import {solid} from './bodies.ts';
import type {XYZ} from './types.ts';

// A generator for looks alone.
export function dealer(seed: number){let s=seed|0;return (a=0,b=1)=>{s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,s|1);t^=t+Math.imul(t^t>>>7,t|61);return a+(b-a)*(((t^t>>>14)>>>0)/4294967296)}}
const ridge=(a: number)=>1-Math.abs(a-.5)*2;

// ---------- the high rock ----------
// The waterfall: where it lands, and the way into the mountain behind it.
export const FALL={x:-64,z:-338,dx:-.72,dz:-.694,top:92};
// How far a point lies behind the edge of that cliff, and how far along it.
const behind=(x: number,z: number)=>(x-FALL.x)*FALL.dx+(z-FALL.z)*FALL.dz,along=(x: number,z: number)=>(z-FALL.z)*FALL.dx-(x-FALL.x)*FALL.dz;
// The mountain that stands in the gap behind the gate.
const PEAK={x:44,z:-800,r:190,h:318};
// Where each bed of the rock ends, over a stack that repeats.
const BEDS=[0,8,13,35,41,48,75,82,101,106,128],STACK=128;
// What the eye sees above height(): beds of rock, gullies, buttresses and jagged crests. It is nil on the floor of the valley,
// on the goat path, at the posts and around the log piles, so feet, bolts and logs meet the ground that is drawn.
export function relief(x: number,z: number,h: number){
  let r=0;
  const p=behind(x,z),q=along(x,z);
  if(p>-12&&p<120&&Math.abs(q)<64){const e=p+7*(noise(q*.075+4,7)-.5)+2.4*(noise(q*.31,3)-.5),k=sstep(0,8,e)*(1-sstep(34,60,Math.abs(q)+14*(noise(p*.05,q*.05)-.5)));
    if(k)r=Math.max(0,FALL.top+9*(noise(q*.09,p*.05)-.5)+.25*p-9*sstep(8,3,Math.abs(q))-h)*k}
  // The valley runs on behind the gate, so that its towers stand against bright haze and the horn rises between them.
  if(z<-372){const c=x-23+(z+356)*.066,w=78+Math.max(0,-z-420)*.36,a=sstep(-372,-420,z)*sstep(1,.76,Math.abs(c)/(w+22*(noise(x*.03,z*.03)-.5)))*sstep(-925,-860,z);
    if(a){r-=Math.max(0,h+r-1.5-3*noise(x*.04,z*.04)-Math.max(0,-z-420)*.09-14*ridge(noise(x*.02,z*.02))*sstep(-430,-520,z))*a;if(z>-600&&a>.98)return r}}
  const H=h+r;if(H<13)return r;
  let k=sstep(13,34,H);
  for(const o of PERCHES){const d=Math.hypot(x-o.x,z-o.z);if(d<34)k*=sstep(15,34,d)}
  for(const [a,b] of PILES){const d=Math.hypot(x-a,z-b);if(d<30)k*=sstep(13,30,d)}
  if(x>30&&x<110&&z<-60&&z>-250)k*=sstep(6,20,goat(x,z)[0]);
  if(z>-60)k*=sstep(52,84,Math.hypot(x,z-4));
  if(!k)return r;
  const wet=p>-6&&p<26?sstep(4,13,Math.abs(q)):1,far=Math.hypot(x,z+150),wx=x+26*(noise(x*.021+3,z*.021)-.5),wz=z+26*(noise(x*.021,z*.021+8)-.5);
  // gullies cut down the walls, with sharp buttresses between them
  const cut=1-Math.min(1,Math.abs(noise(wz*.031+wx*.007+3,wx*.012+7)-.5)*7),rib=ridge(noise(wx*.047+5,wz*.047+2)),small=noise(x*.12,z*.12+4)-.5;
  let d=(-15*cut*cut+17*(rib-.62)+5*small)*wet*Math.min(1,H/40);
  // crests rise and break up where their shadow stays clear of the field
  const high=Math.max(sstep(-262,-320,z),sstep(95,150,x),sstep(330,440,far));
  if(high)d+=high*sstep(52,118,H)*54*ridge(noise(wx*.018+9,wz*.018+1))**2.4;
  if(far>380){const f=sstep(380,620,far);const open=sstep(110,230,Math.hypot((x-PEAK.x)*.9,Math.max(0,z-PEAK.z)*.3));d+=f*open*(70*ridge(fbm(wx*.0095+2,wz*.0095+6,4))**2+34*ridge(noise(wx*.027,wz*.027+3))**2-26);
    // one great horn, with four faces that meet in edges
    const u=(x-PEAK.x)*.88+(z-PEAK.z)*.47,v=(z-PEAK.z)*.88-(x-PEAK.x)*.47,l=(Math.max(Math.abs(u),Math.abs(v)*.86)*.72+Math.hypot(u,v)*.28)/PEAK.r+.17*(fbm(wx*.013,wz*.013+5,4)-.5);
    if(l<1)d=Math.max(d,(PEAK.h*(1-l)**1.12+26*(ridge(noise(wx*.034,wz*.034))-.6)*Math.min(1,l*4)-H)*sstep(1,.8,l))}
  // Beds of hard and soft rock: a steep face, then a ledge that holds snow and trees. No two are as thick, and every fault along
  // the wall has shifted them.
  const s=(wz*.9+wx*.35)/52,m=Math.floor(s),slip=hash(m,3)+(hash(m+1,3)-hash(m,3))*sstep(.86,1,s-m),Y=H+d+.05*x-.06*z+9*(noise(x*.013+2,z*.013)-.5)+44*slip,y=Y-Math.floor(Y/STACK)*STACK;
  let n=1;while(BEDS[n]<y)n++;const thick=BEDS[n]-BEDS[n-1],f=(y-BEDS[n-1])/thick;
  d+=(sstep(.34,.94,f)-f)*Math.min(thick,24)*(.35+.75*hash(n+Math.floor(Y/STACK)*9,5+m%2))*wet*(1-.5*sstep(420,700,far));
  return r+d*k
}
export const surface=(x: number,z: number)=>{const h=height(x,z);return h+relief(x,z,h)};

// ---------- the gate fortress ----------
// Where it stands. The road runs through its arch, and the raiders gather in front of it.
const GATE={x:23,z:-356};
interface Hole{c:number;w:number;lo:number;sp:number} // an arched opening: middle, half width, sill and where the arch springs
type Line=(s: number)=>[x: number,z: number,nx: number,nz: number];
const NIGRA=[0xc4b89c,0xaa9d84,0xd2c4a4,0x978b76,0xbcab8c].map(c=>new T.Color(c));
// Courses of large blocks along a line, with openings left in them. top(s) is how high the wall still stands.
function courses(M: Masonry,at: Line,L: number,y0: number,y1: number,o: {holes?:Hole[];top?:(s: number)=>number;t?:number;w?:number;h?:number;shade?:(s: number,y: number)=>number}={}){
  const {holes=[],top=()=>1e9,t=1.5,w=LIGHT?6:2.5,h=LIGHT?3:1.32,shade=()=>1}=o,tint=(y: number,s: number)=>NIGRA[lr(0,5)|0].clone().multiplyScalar(lr(.72,1.14)*(1-.22*sstep(20,0,y))*shade(s,y));
  const block=(a: number,b: number,y: number,Y: number,vis: number)=>{const A=at(a),B=at(b),out=lr()<.12?lr(.06,.16):0;
    M.hexa([0,1,2,3,4,5,6,7].map(i=>{const q=i&1?B:A,d=i&4?out:-t;return[q[0]+q[2]*d,i&2?Y:y,q[1]+q[3]*d]}),{vis,tint:tint((y+Y)/2,(a+b)/2),b:.09,out:.07,ero:.35,stain:.55,floor:-9})};
  for(let y=y0,r=0;y<y1-.1;r++){const Y=Math.min(y+h*(r%4?1:1.22),y1),m=(y+Y)/2,gaps: number[][]=[];
    for(const q of holes){const g=m<q.lo?0:m<q.sp?q.w:m<q.sp+q.w?Math.sqrt(q.w**2-(m-q.sp)**2):0;if(g>.15)gaps.push([q.c-g,q.c+g])}
    let from=0;for(const [a,b] of [...gaps,[L,L]]){if(a-from>.1){const n=Math.max(1,Math.round((a-from)/w+(r&1?.5:0)));for(let i=0;i<n;i++){
        const cut=(k: number)=>k<=0?from:k>=n?a:from+(a-from)*(k+(r&1&&n>1?-.22:.12)*(k%2?1:-.6))/n,s0=cut(i),s1=cut(i+1),stand=top((s0+s1)/2);if(m>stand)continue;
        const bare=Y+h*1.6>stand;block(s0,s1-.02,y,Y-.02,bare?63:32|(i===0&&from>0?1:0)|(i===n-1&&a<L?2:0)|(gaps.length?8:0))}}from=b}
    y=Y}
  // the rings of wedge-shaped stones over the openings
  if(!LIGHT)for(const q of holes){if(q.w<.8||q.w<4&&top(q.c)<q.sp+q.w+.6)continue;const n=q.w>4?19:7,R=q.w+(q.w>4?1.7:.75);for(let j=0;j<n;j++){const a=j/n*Math.PI,b=(j+1)/n*Math.PI;if(q.w>4&&top(q.c+Math.cos((a+b)/2)*q.w)<q.sp)continue;
    M.hexa([0,1,2,3,4,5,6,7].map(i=>{const e=i&1?a:b,r=i&2?R+(j===n>>1?.35:0):q.w,c=at(q.c+Math.cos(e)*r),d=i&4?.30:-t*.9;return[c[0]+c[2]*d,q.sp+Math.sin(e)*r,c[1]+c[3]*d]}),{vis:63,tint:tint(q.sp+q.w,q.c).multiplyScalar(1.3),b:.06,out:.03,stain:.3,floor:-9})}}
}
// A course that stands out from the wall.
function band(M: Masonry,at: Line,L: number,y: number,h: number,out: number,top: (s: number)=>number){
  if(!LIGHT&&out>1.2){band(M,at,L,y-h*.55,h*.55,out*.5,top);// brackets under it
    const n=Math.round(L/1.5);for(let i=0;i<n;i++){const s=(i+.5)*L/n,q=at(s);if(top(s)>y+h)M.box(.55,h*.6,out*1.5,{p:[q[0]+q[2]*out*.2,y-h*.3,q[1]+q[3]*out*.2],r:[0,Math.atan2(q[2],q[3]),0],tint:NIGRA[1],rough:0,floor:-9})}}
  const n=Math.round(L/(LIGHT?9:3.1));for(let i=0;i<n;i++){const a=i*L/n,b=(i+1)*L/n-.05,A=at(a),B=at(b);if(top((a+b)/2)<y+h||lr()<.05)continue;
  M.hexa([0,1,2,3,4,5,6,7].map(k=>{const q=k&1?B:A,d=k&4?out:-.4,e=k&2?1:k&4?.55:1;return[q[0]+q[2]*d*e,k&2?y+h:y,q[1]+q[3]*d*e]}),{vis:63,tint:NIGRA[lr(0,5)|0].clone().multiplyScalar(lr(.95,1.2)),b:.08,out:.05,ero:.2,stain:.7,floor:-9})}}
// A closed outline of a tower: flat behind, swelling out in a half oval towards the enemy's field.
function oval(cx: number,cz: number,W: number,back: number,bow: number): [Line,number]{
  const P: number[][]=[];for(let i=0;i<=20;i++){const a=i/20*Math.PI;P.push([cx-W*Math.cos(a),cz+bow*Math.sin(a)])}P.push([cx+W,cz-back],[cx-W,cz-back],[cx-W,cz]);
  const S=[0];for(let i=1;i<P.length;i++)S.push(S[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const L=S.at(-1)!;
  return [s=>{s=clamp(s,0,L-1e-3);let i=1;while(S[i]<s)i++;const [a,b]=P[i-1],[c,d]=P[i],l=S[i]-S[i-1],t=(s-S[i-1])/l;return[a+(c-a)*t,b+(d-b)*t,-(d-b)/l,(c-a)/l]},L]}
const straight=(a: number,b: number,c: number,d: number): [Line,number]=>{const l=Math.hypot(c-a,d-b);return[s=>[a+(c-a)*s/l,b+(d-b)*s/l,-(d-b)/l,(c-a)/l],l]};
const FLOORS=[0,17.5,31.5,45,57.5];
// Ledges and broken tops of the ruin where trees have taken root, as [x, y, z] in the world.
export const ROOTED: XYZ[]=[];
const HUGE=1.3; // built at the size of the Porta Nigra twice over, then once more by this
const sited=(x: number,z: number)=>surface(GATE.x+(x-GATE.x)*HUGE,GATE.z+(z-GATE.z)*HUGE)/HUGE;
export function gatehouse(M: Masonry){
  const {x:X,z:Z}=GATE,own=dealer(55),root=(x: number,y: number,z: number)=>{ROOTED.push([X+(x-X)*HUGE,y*HUGE,Z+(z-Z)*HUGE])};M.plain=true;ROOTED.length=0;M.m.makeScale(HUGE,HUGE,HUGE).setPosition(X*(1-HUGE),0,Z*(1-HUGE));
  for(const e of[-1,1]){
    // The west tower stands to its cornice. The east one has lost a corner and most of its crown.
    const W=15.5,cx=X+e*28,[at,L]=oval(cx,Z+3,W,17,11),n=LIGHT?9:17,bay=L/n,g=sited(cx,Z)-3;
    const top=(s: number)=>{const [x,z]=at(s),u=(x-cx)/W,v=(z-Z)/14,rough=3.2*(noise(x*.31+e,z*.31)-.5)*2+1.6*(noise(x*1.1,z*1.1)-.5);return e<0?60.5-Math.max(0,24*sstep(.35,1,u)*sstep(.35,-.9,v)+rough*(u>.3&&v<.3?1:0),(15+rough*2)*sstep(.30,.72,u),(7.5+rough)*sstep(.17,.06,Math.abs(u+.52))):Math.min(61,34+17*sstep(.55,-.75,u)-9*sstep(.2,-1,v)+rough*1.7)};
    if(!LIGHT)for(let i=0;i<30;i++){const s=own(0,L),[x,z,a,b]=at(s),y=top(s);if(y<58&&own()<.62)root(x-a*1.2,y-.3,z-b*1.2);if(own()<.35){const f=FLOORS[own(1,3)|0];if(y>f+3)root(x+a*.7,f+1,z+b*.7)}}
    for(let f=0;f<4;f++){const lo=FLOORS[f],hi=FLOORS[f+1],holes: Hole[]=[];
      for(let i=0;i<n;i++)holes.push(f?{c:(i+.5)*bay,w:f===3?1.45:1.75,lo:lo+2.2,sp:lo+(f===3?6.4:7.6)}:{c:(i+.5)*bay,w:.42,lo:lo+6,sp:lo+10});
      if(!f&&!LIGHT)for(const i of[4,10])holes.push({c:(i+.5)*bay,w:.95,lo:-2,sp:3}); // a door as tall as two men shows how big all this is
      // The sun is behind the ruin, so its face gets depth from what keeps the sky off it: the cornice above and the columns beside.
      const shade=(s: number,y: number)=>(1.12-.58*sstep(3.4,.2,hi-y))*(1-.30*sstep(1.5,.7,Math.abs(s/bay-Math.round(s/bay))*bay))*(f?1-.25*sstep(2.2,0,y-lo-1):1);
      courses(M,at,L,f?lo+1.1:g,hi,{holes,top,shade,t:f?3:1.5});band(M,at,L,hi,1.1,1.6,s=>top(s)-.4);if(f)band(M,at,L,lo+2.9-.9,.55,.35,top);
      if(!LIGHT)for(let i=0;i<n;i++){const s=i*bay,[x,z,a,b]=at(s+.01),h=hi-lo-(f?1.1:0),y=f?lo+1.1:1;if(top(s)<hi)continue;const ry=Math.atan2(a,b),r=f===3?.62:.82;
        M.drum(r,r*.88,h-1.5-y+(f?lo+1.1:1),{p:[x+a*.55,y+.6,z+b*.55],r:[0,ry,0],seg:8,rows:1,cap:false,tint:NIGRA[2],shade:lr(1.05,1.3)});
        M.box(r*2.7,.7,1.9,{p:[x+a*.45,y+.25,z+b*.45],r:[0,ry,0],tint:NIGRA[0],floor:-9});M.box(r*2.8,.9,2.1,{p:[x+a*.45,hi-.45,z+b*.45],r:[0,ry,0],tint:NIGRA[2],floor:-9})}}
    // Floors and a wall down the middle keep the lower galleries dark. The sky shows through the top one.
    const dark=new T.Color(0x4a4338),inner=e<0?44:32;for(const y of FLOORS.slice(1,e<0?4:3))M.box(W*2-2,.8,24,{p:[cx,y,Z-1],tint:dark,floor:-9});M.box(W*2-2,inner,1.2,{p:[cx,inner/2,Z-3],tint:dark,floor:-9});
    if(e<0&&!LIGHT)for(let i=0;i<34;i++){const s=(i+.5)*L/34,[x,z,a,b]=at(s);if(top(s)>59&&i%3!==2)M.box(1.9,2.2,1.4,{p:[x-a*.4,59.6,z-b*.4],r:[0,Math.atan2(a,b),0],tint:NIGRA[lr(0,5)|0],b:.1,floor:-9})}
  }
  // The gateway between them. Its arch has fallen at the crown, and the gallery above it is gone but for two stumps.
  const half=12.8,R=8.6,sp=14.5;
  const top=(u: number)=>{const r=1.5*(noise(u*.9,3)-.5)*2;return u<-.9?29+17*clamp((-u-3)/9)**1.2+r:u>2.8?27+13*clamp((u-3.5)/9)**1.4+r:0};
  for(const [z,face] of[[Z+4.5,1],[Z-6,-1]]){const [at,L]=face>0?straight(X-half,z,X+half,z):straight(X+half,z,X-half,z),u=(s: number)=>(s-half)*face;
    courses(M,at,L,-1,46,{holes:[{c:L/2,w:R,lo:-2,sp},{c:L/2-face*9.4,w:1.6,lo:30.5,sp:35.5}],top:s=>top(u(s)),t:3.4});for(const y of[27,44])band(M,at,L,y,1,.8,s=>top(u(s)))}
  // under the arch: the vault, broken like the wall
  if(!LIGHT)for(let j=0;j<21;j++){const a=j/21*Math.PI,b=(j+1)/21*Math.PI;if(Math.cos((a+b)/2)*R>-.8&&Math.cos((a+b)/2)*R<2.7)continue;for(let k=0;k<3;k++)M.hexa([0,1,2,3,4,5,6,7].map(i=>{const e=i&1?a:b,r=i&2?R+1.7:R+.05;return[X+Math.cos(e)*r,sp+Math.sin(e)*r,Z-4+k*2.4+(i&4?2.35:0)]}),{vis:63,tint:NIGRA[lr(0,5)|0].clone().multiplyScalar(.8),b:.06,floor:-9})}
  for(const e of[-1,1])M.box(3.9,16,8,{p:[X+e*(R+2.1),7,Z-.8],tint:NIGRA[1],floor:-9});
  // what fell from it
  for(let i=0;i<(LIGHT?16:90);i++){const a=lr(0,6.283),d=lr()**.6,x=X+1+Math.cos(a)*d*17,z=Z+9+Math.sin(a)*d*13,s=lr(.6,2.1)*(1.1-.5*d);M.box(s*lr(1,1.9),s*lr(.6,1),s*lr(.8,1.3),{p:[x,sited(x,z)+s*.2+(1-d)*lr(0,1.6),z],r:[lr(-.5,.5),lr(0,3),lr(-.5,.5)],rough:.16,b:.12,tint:NIGRA[lr(0,5)|0]})}
  // Curtain walls that climb the rock to both sides, with a turret half way.
  const way=(pts: number[][],e: number)=>{for(let i=1;i<pts.length;i++){let [a,b]=pts[i-1],[c,d]=pts[i];if(e<0)[a,b,c,d]=[c,d,a,b];const L=Math.hypot(c-a,d-b),n=Math.ceil(L/(LIGHT?10:5.2));
    for(let k=0;k<n;k++){const p=(t: number)=>[a+(c-a)*t/n,b+(d-b)*t/n],[x0,z0]=p(k),[x1,z1]=p(k+1),g0=sited(x0,z0),g1=sited(x1,z1),mid=(g0+g1)/2;if(LIGHT&&mid>18)continue; // the coarse rock of light graphics would leave it in the air
      const y0=(Math.floor((Math.min(g0,g1)-4)/1.32))*1.32,gone=hash(k+i*31,e+7)<.13?5:0,Y=Math.round((Math.max(mid,Math.min(g0,g1)+4)+11.5-gone)/1.32)*1.32,[at,l]=straight(x0,z0,x1,z1);
      courses(M,at,l,y0,Y,{t:2.6,top:gone?s=>Y-2-3*noise(s*.8,k):undefined,holes:k%3===1&&!gone?[{c:l/2,w:.35,lo:Y-7,sp:Y-4.4}]:[]});if(gone)continue;
      band(M,at,l,Y,.7,.5,()=>1e9);for(let m=0;m<2;m++){const q=at((m+.5)*l/2);M.box(1.5,1.9,1.1,{p:[q[0],Y+1.5,q[1]],r:[0,Math.atan2(q[2],q[3]),0],tint:NIGRA[lr(0,5)|0],b:.09,floor:-9})}}}};
  const turret=(x: number,z: number,h: number,cut: number)=>{if(LIGHT&&sited(x,z)>18)return;const [at,L]=oval(x,z,4.6,4.4,4.6),g=sited(x,z),y0=Math.min(sited(x-5,z+4),sited(x+5,z+4),g)-3,Y=g+h,top=(s: number)=>{const [a,b]=at(s);return Y-cut*noise(a*.25,b*.25+3)-(cut?2*noise(a,b):0)};
    courses(M,at,L,y0,Y,{top,holes:[2.5,7.2,12].map(c=>({c,w:.7,lo:Y-9,sp:Y-6}))});band(M,at,L,Y-3,.8,.7,top);if(!cut){band(M,at,L,Y,.8,.8,()=>1e9);for(let i=0;i<9;i++){const q=at((i+.5)*L/9);M.box(1.6,1.9,1.1,{p:[q[0],Y+1.6,q[1]],r:[0,Math.atan2(q[2],q[3]),0],tint:NIGRA[2],b:.09,floor:-9})}}};
  way([[X-43,Z-4],[X-62,Z-2],[X-77,Z-8]],-1);turret(X-62,Z-1,21,0);
  way([[X+43,Z-4],[X+66,Z-9],[X+88,Z-16],[X+112,Z-30],[X+134,Z-48]],1);turret(X+67,Z-8,20,5);turret(X+111,Z-29,18,0);
  M.plain=LIGHT;M.m.identity()
}
// What has settled on the ruin, for the shader of all stone here: snow on every ledge, ivy that climbs from the foot and hangs
// from the cornices, and the wet dark under them.
export const RUINED=`if(vW.z<-290.){float up=smoothstep(.55,.85,gn.y),run1=vW.x+vW.z*.73;
 vec4 v1=texture2D(tN,vec2(run1*.013,vW.y*.0065+.3)),v2=texture2D(tN,vec2(run1*.071,vW.y*.047));float leafy=texture2D(tN,vec2(run1,vW.y)*.137).r*.5+texture2D(tN,vec2(vW.y*.61+run1*.2,run1*.53)).r*.5;
 col*=vec3(1.10,1.03,.93);
 float ivy=smoothstep(.0,.05,v1.r*.62+v2.r*.38-.53+.10*smoothstep(26.,0.,vW.y)+(leafy-.5)*.10)*(1.-.6*up);
 col=mix(col,mix(vec3(.030,.052,.022),vec3(.13,.165,.055),smoothstep(.36,.62,leafy))*(1.+.5*v2.r),ivy*.92);
 col=mix(col,vec3(.70,.77,.88)*(.85+.2*c.a),up*smoothstep(.40,.52,b.r*.6+a.r*.4+vW.y*.0012)*.95);}`;

// ---------- the waterfall ----------
// Falling water, the spray around it and the fires in the gate share one mesh. aF: kind (0 water, 1 spray, 2 fire), a seed, and
// for water its width in metres; for the others the offset of the corner is in aB.
export function fallMat(){return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms:{sun:U.sun,time:U.time,fogD:U.fogD,tN:U.tN},
  vertexShader:`attribute vec3 aF;attribute vec2 aB;varying vec3 w,f;varying vec2 v;uniform float time;void main(){f=aF;v=uv;w=position;
 if(aF.x>.5){float t=fract(time*(aF.x>1.5?.0:.055)+aF.y),k=aF.x>1.5?1.+.12*sin(time*9.+aF.y*40.)*sin(time*5.3+aF.y*17.):.7+.8*t;f.z=aF.x>1.5?1.:sin(t*3.1416);
  vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);w+=r*aB.x*k+vec3(0.,1.,0.)*aB.y*k;if(aF.x<1.5)w+=vec3(4.*t,7.*t,1.5*t);}
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader:`varying vec3 w,f;varying vec2 v;uniform vec3 sun;uniform float time,fogD;uniform sampler2D tN;${SKY}${LIGHT?FILM:''}
void main(){vec3 e=w-cameraPosition;float far=length(e);e/=far;vec3 c;float a;
 if(f.x<.5){
  // Threads of water that speed up as they fall. v.y counts metres of the fall, v.x runs across it.
  float x=v.x*f.z,run=sqrt(v.y*.9+1.)*5.2-time*3.6;
  float s1=texture2D(tN,vec2(x*.055+f.y,run*.021)).r,s2=texture2D(tN,vec2(x*.17+f.y*3.,run*.047)).r,s3=texture2D(tN,vec2(x*.42,run*.12)).r;
  float body=s1*.45+s2*.38+s3*.25,edge=1.-pow(abs(v.x*2.-1.),2.2);
  a=smoothstep(.36,.66,body*(.55+.62*edge))*smoothstep(0.,.5,edge)*(.92-.40*smoothstep(20.,85.,v.y));
  c=mix(vec3(.36,.42,.50),vec3(1.05,1.0,.95),smoothstep(.40,.74,body))*.66;
 }else{float r=length(v*2.-1.);if(r>1.)discard;
  if(f.x<1.5){float n=texture2D(tN,v*.21+vec2(f.y,f.y*3.-time*.012)).r;a=(1.-r)*(1.-r)*smoothstep(.28,.72,n+.18*(1.-r))*.42*f.z;c=vec3(.60,.64,.72)*(.62+.35*max(0.,dot(e,sun)));}
  else{// a fire: tongues over a bed of embers, and a wide soft glow on the smoke
   vec2 q=v*2.-1.;q.y+=.12;float n=texture2D(tN,vec2(v.x*.95+f.y,v.y*.50-time*.55)).r*.6+texture2D(tN,vec2(v.x*2.3+f.y,v.y*.9-time*.9)).r*.4,tall=q.y*1.9+.35,body=1.-abs(q.x)*(3.1+1.7*max(tall,0.))-max(tall,0.)*.95-max(-tall,0.)*3.+(n-.5)*4.4*step(-.2,tall);
   float core=smoothstep(.0,.45,body);a=clamp(core+.52*pow(1.-r,2.2),0.,1.);c=mix(vec3(1.7,.52,.12),vec3(3.6,1.9,.62),core);}}
 if(a<.004)discard;vec4 h=air(e,far,fogD,sun);
 if(f.x>1.5)h.a*=.45;
 c=mix(c,h.rgb,h.a);
 #ifdef LIGHT
 c=film(c);
 #endif
 gl_FragColor=vec4(c,a);}`,defines:LIGHT?{LIGHT:1}:{}})}
export function falls(){
  const P: number[]=[],F: number[]=[],B: number[]=[],Q: number[]=[],I: number[]=[],R=dealer(77);
  const {dx,dz}=FALL,to=(p: number,q: number): [number,number]=>[FALL.x+dx*p-dz*q,FALL.z+dz*p+dx*q],put=(p: XYZ,f: number[],b: number[],u: number[])=>{P.push(...p);F.push(...f);B.push(...b);Q.push(...u);return P.length/3-1};
  // The lip is where the ground behind the edge first falls away.
  const ground=(p: number,q=0)=>surface(...to(p,q));let lip=16;while(lip>0&&ground(lip-1)>ground(lip)-2.2)lip-=.5;
  const top=ground(lip)+.5,foot=height(...to(-5,0));
  for(const [side,w0,w1,push,seed] of[[0,4.2,8.5,1,.1],[.9,2.6,6.2,1.55,.43],[-1.3,2.2,7.4,.7,.77],[2.6,1,3.4,.5,.21]] as number[][]){const n=LIGHT?14:44;let first=-1,reach=16;
    for(let j=0;j<=n;j++){const t=j/n,drop=(top-foot)*t,out=lip+1.2-push*2.1*Math.sqrt(drop/9)-t*1.2,p=Math.min(out,16);// what leaps free of the wall lands a little way out
      let q=side+.5*Math.sin(drop*.13+seed*9)*t;const w=w0+(w1-w0)*t**.8;let near=p;while(near>-14&&t<.96&&(ground(near,q-w*.3)>top-drop||ground(near,q+w*.3)>top-drop))near-=.4;near=reach=LIGHT?lip-6-6*t:Math.min(reach,near);
      const a=[-1,1].map(e=>{const [x,z]=to(near,q+e*w/2);return put([x,top-drop,z],[0,seed,w],[0,0],[(e+1)/2,drop])});if(j)I.push(first,first+1,a[0],a[0],first+1,a[1]);first=a[0]}}
  const puff=(x: number,y: number,z: number,s: number,kind: number,sy=s)=>{const f=[kind,R(),1],k=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>put([x,y,z],f,[a*s,b*sy],[(a+1)/2,(b+1)/2]));I.push(k[0],k[1],k[2],k[2],k[1],k[3])};
  for(let i=0;i<(LIGHT?6:22);i++){const [x,z]=to(R(-11,1),R(-9,9));puff(x,foot+R(1,9),z,R(5,12),1,R(4,8))}
  if(!LIGHT)for(let i=0;i<9;i++){const [x,z]=to(R(-3,2),R(-3.5,3.5));puff(x,foot+R(12,40),z,R(4,7),1,R(9,15))}
  // Raiders keep fires in the ruin.
  const {x:X,z:Z}=GATE;for(const [x0,y0,z0,s0] of[[X-10.5,2.4,Z+10,5],[X+11,2.2,Z+10.5,4.4],[X-28,22,Z+11.6,3.4],[X-34,22,Z+10,3],[X-21.4,35.6,Z+11,2.8],[X+25,22,Z+12,3.2],[X+2,3,Z-9,6]]){const x=X+(x0-X)*HUGE,z=Z+(z0-Z)*HUGE;puff(x,y0*HUGE,z,s0*1.15,2)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aF',new T.Float32BufferAttribute(F,3));g.setAttribute('aB',new T.Float32BufferAttribute(B,2));g.setAttribute('uv',new T.Float32BufferAttribute(Q,2));g.setIndex(I);g.computeBoundingSphere();return g}

// ---------- the bridge ----------
// A Roman bridge of one arch, whose middle has gone into the stream. What is left cannot be crossed.
const STONE=[0xb9b2a4,0xa7a196,0xc6bfae,0x989287,0xb0a48f].map(c=>new T.Color(c));
export function bridge(M: Masonry){
  const [X,Z,ry]=BRIDGE,y=.03,R=3.72,B=2.05,low=-.78,tint=(k=1)=>STONE[lr(0,5)|0].clone().multiplyScalar(k*lr(.8,1.1));
  M.m.makeRotationY(ry+1.5708).setPosition(X,y,Z);// local x runs along the road, z across it
  const deck=(s: number)=>Math.max(.25,3.5-.024*s*s),ring=(s: number,r: number)=>s>=r?-9:low+Math.sqrt(r*r-s*s),O=6.9,OR=1.12,OL=.35; // a small flood arch in each ramp
  for(const e of[-1,1]){
    const six=(s0: number,s1: number,y0: number,Y0: number,Y1: number,z0: number,z1: number,o={})=>M.hexa([0,1,2,3,4,5,6,7].map(i=>{const s=(i&1)!==(e<0?1:0)?s1:s0;return[e*s,i&2?(s===s1?Y1:Y0):y0,i&4?z1:z0]}),{vis:63,tint:tint(),b:.035,out:.022,ero:.06,stain:.45,floor:0,...o});
    // Spandrels and ramp in courses. They stop at the arch and at the flood arch, whose back is left dark.
    for(let h=-.8,r=0;h<3.4;r++){const H=[.42,.36,.46][r%3];for(let s=2.2+(r&1?-.36:0);s<12.6;s+=.84){let s0=Math.max(s,Math.sqrt(Math.max(0,(R+.55)**2-(Math.max(h,low)+H*.5-low)**2))),s1=s+.83;const t=deck(s0)-.3,u=deck(s1)-.3;if(s1-s0<.16||h>Math.min(t,u)-.12)continue;
      const m=h+H/2,g=m<OL?OR+.42:m<OL+OR+.42?Math.sqrt((OR+.42)**2-(m-OL)**2):0,cut=g>0&&s1>O-g&&s0<O+g;
      for(let f=0;f<4;f++)if(f===0||f===3||s0<4.7){if(cut&&(f===0||f===3)){if(s0<O-g-.12)six(s0,O-g,h,Math.min(h+H-.012,t),Math.min(h+H-.012,u),-B+f*B/2,-B+(f+1)*B/2);if(s1>O+g+.12)six(O+g,s1,h,Math.min(h+H-.012,t),Math.min(h+H-.012,u),-B+f*B/2,-B+(f+1)*B/2)}
        else six(s0,s1-.012,h,Math.min(h+H-.012,t),Math.min(h+H-.012,u),-B+f*B/2,-B+(f+1)*B/2-.012)}}h+=H}
    M.box(3.4,2.6,2*B-1.5,{p:[e*O,.7,0],tint:new T.Color(0x26231e),floor:0});
    for(const f of[-1,1])for(let j=0;j<9;j++){const a=j/9*Math.PI,b=(j+1)/9*Math.PI,z=f*(B-.38);M.hexa([0,1,2,3,4,5,6,7].map(i=>{const t=i&1?a:b,r=i&2?OR+.44:OR;return[e*O+Math.cos(t)*r,OL+Math.sin(t)*r,z+(i&4?.44:-.44)]}),{vis:63,tint:tint(1.06),b:.03,floor:0})}
    // the string course under the parapet, and paving worn by carts
    for(let s=1.9;s<12.7;s+=1.02)for(const f of[-1,1])if(s>(e<0?2.1:2.7)&&lr()>.07)six(s,s+1,Math.min(deck(s),deck(s+1))-.30,deck(s)-.12,deck(s+1)-.12,f*(B+.06)-.16,f*(B+.06)+.16,{b:.03,stain:.2});
    for(let s=2.3,n=0;s<12.8;s+=.62,n++)for(let b=0;b<5;b++){if(s<(e<0?2.4:3)+.5*hash(n,b))continue;six(s,s+.605,Math.min(deck(s),deck(s+.6))-.30,deck(s)-(b===1||b===3?.035:0),deck(s+.6)-(b===1||b===3?.035:0),-B+b*2*B/5,-B+(b+1)*2*B/5-.015,{out:.014})}
    // The arch: two rings of wedge stones that spring from the pier and break off over the water.
    const n=15,stay=e<0?5:4;for(let j=0;j<stay;j++)for(let b=0;b<5;b++){if(j===stay-1&&hash(b,e+3)<.45)continue;const t0=(j/n+.02)*Math.PI,t1=((j+1)/n+.02)*Math.PI,z0=-B-.05+b*(2*B+.1)/5,z1=z0+(2*B+.1)/5-.015;
      for(const [r0,r1] of[[R,R+.55]])M.hexa([0,1,2,3,4,5,6,7].map(i=>{const t=(i&1)!==(e<0?1:0)?t0:t1,r=i&2?r1:r0;return[e*Math.cos(t)*r,low+Math.sin(t)*r,i&4?z1:z0]}),{vis:63,tint:tint(j%2?1.12:.98),b:.04,ero:.08,stain:.5,floor:0})}
    // the hood over it, thin and proud of the wall
    for(const f of[-1,1])for(let j=0;j<stay-1;j++){const t0=(j/n+.02)*Math.PI,t1=((j+1)/n+.02)*Math.PI;M.hexa([0,1,2,3,4,5,6,7].map(i=>{const t=(i&1)!==(e<0?1:0)?t0:t1,r=i&2?R+.74:R+.55,z=f*(B+.03);return[e*Math.cos(t)*r,low+Math.sin(t)*r,z+(i&4?.13:-.13)]}),{vis:63,tint:tint(1.1),b:.02,floor:0})}
    // cutwaters: a wedge of masonry with a sloping cap on each side of the pier
    for(const f of[-1,1]){const c=4.55,w=.78,out=.82;for(let j=0;j<5;j++){const h=-.8+j*.42,k=.41,q=tint();M.hexa([0,1,2,3,4,5,6,7].map(i=>{const tip=f>0?!!(i&4):!(i&4);return[e*c+(i&1?1:-1)*(tip?.10:w),h+(i&2?k:0),f*(tip?B+out:B-.1)]}),{vis:63,tint:q,b:.04,out:.02,stain:.6,floor:0})}
      M.hexa([0,1,2,3,4,5,6,7].map(i=>{const tip=f>0?!!(i&4):!(i&4);return[e*c+(i&1?1:-1)*(tip?.06:w*(i&2?.55:1)),1.3+(i&2?tip?.10:.85:0),f*(tip?B+out:B-.05)]}),{vis:63,tint:tint(1.1),b:.04,floor:0})}
    // parapet with a coping, in long slabs, some of them gone
    for(const f of[-1,1])for(let s=e<0?2.5:3.1,k=0;s<12.5;s+=1.12,k++)if(hash(k+e*9,f+2)>.16){const y0=Math.min(deck(s),deck(s+1.1))-.05,z=f*(B-.16);six(s,s+1.1,y0,deck(s)+.50,deck(s+1.1)+.50,z-.15,z+.15,{b:.05,ero:.12,stain:.6});if(hash(k,f+e+4)>.25)six(s+.01,s+1.09,Math.min(deck(s),deck(s+1.1))+.46,deck(s)+.64,deck(s+1.1)+.64,z-.21,z+.21,{b:.05,ero:.05,stain:.4})}
    for(const f of[-1,1])M.box(.62,1.5,.62,{p:[e*12.75,.62,f*(B-.12)],tint:tint(1.1),b:.06,floor:0});
    const mid=e*8.1,c=Math.cos(ry+1.5708),s=Math.sin(ry+1.5708);solid({x:X+mid*c,z:Z-mid*s,hx:4.8,hz:B+.15,ry:ry+1.5708,top:3.2});
    for(let q=3.4;q<12.6;q+=1.25)for(const f of[-1,1]){const u=e*q,v=f*1.1;COL.push({stone:true,x:X+u*c+v*s,z:Z+v*c-u*s,r:1.0,y0:y-1,y1:y+deck(q)+.5})}
    OBST.push({x:X+mid*c,z:Z-mid*s,r:4.2})
  }
  // the fallen crown, lying in the water: wedge stones, slabs of paving and a length of parapet
  for(let i=0;i<30;i++){const u=lr(-3,3),v=lr(-3.6,3.6)*(i<20?.75:1.1),w=lr(.4,1.15),h=lr(.3,.6),d=lr(.4,.8);M.box(w,h,d,{p:[u,-.16+lr(0,.24)*(i<20?1.3:.6),v],r:[lr(-.5,.5),lr(0,3),lr(-.5,.5)],rough:.07,b:.07,tint:tint(.9),floor:0})}
  M.m.identity()
}

// ---------- trees and flowers ----------
// A larch in autumn, against the green of the picture.
const AMBER=[2.7,1.42,.38];
// A conifer for the slopes: skirts of boughs, each a photograph, that overlap like tiles around a dark heart, so that no light
// falls between them from afar. gold is a larch in autumn, thinner and lighter.
// wide: reach of the lowest boughs, sag: how far their tips hang, gaps: how many are missing, bare: how much trunk shows below,
// full: how far neighbouring boughs overlap.
export function conifer(seed: number,tiers: number,round: number,gold=false,{wide=gold?1.85:1.95,sag=gold?.16:.42,gaps=0,bare=0,full=1.42}={}){
  const r=dealer(seed),P: number[]=[],N: number[]=[],C: number[]=[],W: number[]=[],UV: number[]=[],I: number[]=[],H=9.2,tone=gold?AMBER:[1,1,1];
  const put=(p: number[],n: number[],s: number,w: number,u: number,v: number,bark=false)=>{P.push(...p);N.push(...n);C.push(...tone.map(c=>bark?s:s*c));W.push(w);UV.push(u,v);return P.length/3-1};
  // trunk, then the heart
  for(const [y,a] of[[-.6,.21],[H*.9,.05]])for(let i=0;i<5;i++){const t=i*1.2566;put([Math.cos(t)*a,y,Math.sin(t)*a],[Math.cos(t),.1,Math.sin(t)],.6,0,.02,.665,true)}for(let i=0;i<5;i++){const a=i,b=(i+1)%5;I.push(a,a+5,b,b,a+5,b+5)}
  {const n=6,b=P.length/3,s=gold?.20:.52,core=wide*(gold?.27:.40);for(let i=0;i<n;i++){const t=i/n*6.283;put([Math.cos(t)*core,1.5+bare,Math.sin(t)*core],[Math.cos(t),.35,Math.sin(t)],s,.1,.30,.665)}const t=put([0,H*.93,0],[0,1,0],s*1.4,.4,.32,.665);for(let i=0;i<n;i++)I.push(b+i,t,b+(i+1)%n)}
  for(let t=0;t<tiers;t++){const q=t/(tiers-1),y=1.35+bare+(H-1.75-bare)*q**.94,R=((1-q)**.82*wide+.30)*r(.9,1.1),m=Math.max(4,Math.round(round*(1-.42*q))),drop=R*sag*(1-.5*q),lift=.30+.35*q;
    for(let i=0;i<m;i++){if(r()<gaps)continue;const a=(i+(t&1)*.5+r(-.16,.16))/m*6.283,l=R*r(.80,1.18),w=l*Math.sin(Math.PI/m)*full+.10,ca=Math.cos(a),sa=Math.sin(a),s=r(.72,1.08)*(.62+.42*q),d=drop*r(.8,1.25);
      const v=(u: number,e: number,h: number,x: number)=>put([ca*l*u-sa*w*e,y+h,sa*l*u+ca*w*e],[ca*.8-sa*e*.4,.6,sa*.8+ca*e*.4],s*x,u*u*.6,.03+.96*u,.66+e*.31);
      const k=[v(.04,-.55,lift,.5),v(.04,.55,lift,.5),v(1,-1,-d,1.1),v(1,1,-d,1.1)];I.push(k[0],k[2],k[1],k[1],k[2],k[3])}}
  {const k=P.length/3;for(const f of[0,1]){const x=f?.26:0,z=f?0:.26;for(const [e,h,u] of[[-1,H-1.1,.55],[1,H-1.1,.55],[-1,H+.45,.99],[1,H+.45,.99]])put([x*e,h,z*e],[x*e,.8,z*e],1,.5,u,e>0?.93:.42)}for(const o of[0,4])I.push(k+o,k+o+2,k+o+1,k+o+1,k+o+2,k+o+3)}
  return shape(P,N,C,W,UV,I)}
const shape=(P: number[],N: number[],C: number[],W: number[],UV: number[],I: number[])=>{const g=new T.BufferGeometry();for(const[k,a,n]of[['position',P,3],['normal',N,3],['color',C,3],['aW',W,1],['uv',UV,2]] as [string,number[],number][])g.setAttribute(k,new T.Float32BufferAttribute(a,n));g.setIndex(I);return g};
// The dark heart of a tree that stands close, added to what fir() makes.
export function heart(g: T.BufferGeometry,wide: number){const n=7,m=g.attributes.position.count,add: Record<string,number[]>={position:[],normal:[],color:[],aW:[],uv:[]};
  for(let j=0;j<2;j++)for(let i=0;i<n;i++){const t=i/n*6.283,c=Math.cos(t),s=Math.sin(t),r=j?.05:wide*(i&1?.8:1);add.position.push(c*r,j?8.4:1.1,s*r);add.normal.push(c,.4,s);const k=j?.42:.24;add.color.push(k,k,k);add.aW.push(j*.3);add.uv.push(.31,.665)}
  const I=[...g.index!.array];for(let i=0;i<n;i++){const a=m+i,b=m+(i+1)%n;I.push(a,a+n,b,b,a+n,b+n)}
  const o=new T.BufferGeometry();for(const k in add){const a=g.attributes[k];o.setAttribute(k,new T.Float32BufferAttribute([...a.array,...add[k]],a.itemSize))}o.setIndex(I);return o}
// The same tree as a larch: gold needles, the bark left as it is.
export function golden(g: T.BufferGeometry){const o=g.clone(),c=o.attributes.color,u=o.attributes.uv;for(let i=0;i<c.count;i++)if(!(u.getX(i)<.07&&Math.abs(u.getY(i)-.67)<.02))c.setXYZ(i,c.getX(i)*AMBER[0],c.getY(i)*AMBER[1],c.getZ(i)*AMBER[2]);return o}
// A dead trunk with the stubs of its boughs, and a stump.
export function snag(seed: number,H: number,stubs: number){const r=dealer(seed),P: number[]=[],N: number[]=[],C: number[]=[],W: number[]=[],UV: number[]=[],I: number[]=[];
  const limb=(a: number[],b: number[],ra: number,rb: number,n: number,s: number)=>{const d=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),u=V(0,1,0);if(Math.abs(d.y)>.9)u.set(1,0,0);const x=V().crossVectors(d,u).normalize(),z=V().crossVectors(d,x),k=P.length/3;
    for(const [q,R] of[[a,ra],[b,rb]] as [number[],number][])for(let i=0;i<n;i++){const t=i/n*6.283,c=Math.cos(t),e=Math.sin(t),v=V().addScaledVector(x,c).addScaledVector(z,e);P.push(q[0]+v.x*R,q[1]+v.y*R,q[2]+v.z*R);N.push(v.x,v.y,v.z);const g=s*r(1.5,2.2);C.push(g*1.15,g*1.05,g);W.push(0);UV.push(.012+.05*(i&1),.665)}
    for(let i=0;i<n;i++){const p=k+i,q=k+(i+1)%n;I.push(p,p+n,q,q,p+n,q+n)}if(H<2)for(let i=1;i<n-1;i++)I.push(k+n,k+n+i+1,k+n+i)};
  let p=[0,-.4,0];const n=H<2?1:4;for(let j=0;j<n;j++){const q=[p[0]+r(-.12,.12),p[1]+(H+.4)/n,p[2]+r(-.12,.12)];limb(p,q,(H<2?.36:.26)*(1-j/n*.8),(H<2?.30:.26)*(1-(j+1)/n*.8),7,.95);
    for(let i=0;i<stubs/n;i++){const t=r(.2,1),a=r(0,6.283),l=r(.3,1.3)*(1-j/n*.6),o=p.map((v,k)=>v+(q[k]-v)*t);limb(o,[o[0]+Math.cos(a)*l,o[1]+r(-.2,.3),o[2]+Math.sin(a)*l],.05,.012,3,.85)}p=q}
  return shape(P,N,C,W,UV,I)}
// A handful of alpine flowers on thin stems. cs: their colours. fine: with five round petals, for those at your feet.
export function posy(seed: number,cs: number[],tall: number,fine=false){const L=new Leaves(),r=dealer(seed),stem=new T.Color(0x4c6a2a);
  for(let i=0;i<(LIGHT?5:8);i++){const a=i*2.4,d=.5*Math.sqrt((i+.4)/8)*r(.7,1.3),x=Math.cos(a)*d,z=Math.sin(a)*d,h=tall*r(.6,1.1),c=new T.Color(cs[i%cs.length]),b=[x*1.2,h,z*1.2],w=h*h*.6;
    L.I.push(L.v([x-.008,0,z],[0,1,0],stem,.6),L.v([x+.008,0,z],[0,1,0],stem,.6),L.v(b,[0,1,0],stem,1,w));
    const s=fine?r(.018,.028):r(.052,.088),n=fine?15:4,k=L.v([b[0],b[1]+.004,b[2]],[0,1,0],new T.Color(0xd8a63a),1,w);for(let j=0;j<n;j++){const t=j/n*6.283;const q=fine&&j%3===0?s*.45:s;L.v([b[0]+Math.cos(t)*q,b[1]+q*.35,b[2]+Math.sin(t)*q],[Math.cos(t)*.3,.9,Math.sin(t)*.3],c,r(.85,1.1),w)}for(let j=0;j<n;j++)L.I.push(k,k+1+j,k+1+(j+1)%n)}
  return L.geometry()}
export {GATE};
