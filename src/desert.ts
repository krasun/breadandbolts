// What is left of the city that the aqueduct once served: tombs cut into the far cliff, a triple arch at the head of
// a street of columns, a fallen colossus and the stumps of houses. All of it stands where nobody walks, and is only
// looked at. Bolts still stop on the largest pieces.
import * as T from 'three';
import {V,sstep,noise} from './core.ts';
import {Masonry,COL,aside,height,quarry,lr} from './world.ts';
import {net,sdf} from './human.ts';
import {LIGHT} from './light.ts';
import {Timber,coil,cord} from './wagons.ts';
import type {Drifts} from './world.ts';

const {ell,cone,sm,rbox}=sdf,col=(c: number)=>new T.Color(c);
// A court cut into a cliff: the middle of its floor, the way it faces, how high and how wide it is.
export interface Court{id:number;x:number;z:number;nx:number;nz:number;d:number;y:number;h:number;w:number;kind:number}
type Fit=(u: number)=>number;

// A wall in courses, two stones thick, with round-headed openings [middle, half width, springing] and any top line.
function wall(M: Masonry,u0: number,u1: number,y0: number,z: number,top: Fit,holes: number[][],o: {ring?:number;h?:number;l?:number;stain?:number}={}){
  const ring=o.ring??.55,H=o.h??.62,L=o.l??1.25,peak=Math.max(...Array.from({length:41},(_,i)=>top(u0+(u1-u0)*i/40)));
  const half=([,w,s]: number[],y: number)=>y<=s?w:y<s+w+ring?Math.sqrt((w+ring)**2-(y-s)**2):0;
  for(let y=y0,r=0;y<peak;r++){const h=H*(r%4===3?1.2:.94),Y=y+h,cuts=holes.filter(q=>half(q,y)>0||half(q,Y)>0).sort((a,b)=>a[0]-b[0]),ends=[[u0,u0]];
    for(const q of cuts)ends.push([q[0]-half(q,y),q[0]-half(q,Y)],[q[0]+half(q,y),q[0]+half(q,Y)]);ends.push([u1,u1]);
    for(let i=0;i<ends.length;i+=2){const A=ends[i],B=ends[i+1],wide=Math.max(B[0]-A[0],B[1]-A[1]),n=Math.max(1,Math.round(wide/L)+(r&1&&wide>1.6?1:0));
      const at=(k: number,e: number)=>{const f=k?k===n?1:(k+(noise(r*3.1,k*5.7+i)-.5)*.35)/n:0;return A[e]+(B[e]-A[e])*f};
      for(let k=0;k<n;k++){const m=(at(k,0)+at(k+1,0)+at(k,1)+at(k+1,1))/4,t=top(m);if(Y>t+.2)continue;const open=t-Y<1.4;
        for(const b of[0,1])M.hexa([0,1,2,3,4,5,6,7].map(q=>[at(k+(q&1),q>>1&1),q&2?Y:y,q&4?(b?z:.02):(b?.02:-z)]),{vis:open?63:(b?32:16)|(k?0:1)|(k===n-1?2:0),tint:quarry(m,y),b:lr(.03,.055),out:.025,ero:.10,stain:o.stain??sstep(3,peak,y)*.7})}}
    y=Y}}
// The stones of a round arch, with a thin raised band round them.
function ring(M: Masonry,u: number,s: number,r: number,t: number,z: number,n: number,part=1){
  for(let j=0;j<n;j++){if(j/n>part)break;const a=j/n*Math.PI,b=(j+1)/n*Math.PI,key=j===n>>1,at=(q: number,R: number,Z: number)=>[u+Math.cos(q)*R,s+Math.sin(q)*R,Z];
    const stone=(r0: number,r1: number,Z: number)=>M.hexa([0,1,2,3,4,5,6,7].map(q=>at(q&1?a:b,q&2?r1:r0,q&4?Z:-Z)),{vis:part<1?63:Z>z+.12?56:52,tint:quarry(u+j,20),stain:.3,b:.04,ero:.06});
    stone(r-(key?.06:0),r+t*.72,z+.05+(key?.10:0));stone(r+t*.72,r+t,z+.14)}}
// Courses that step out under one another, round a block from (u0,z0) to (u1,z1).
function cornice(M: Masonry,u0: number,u1: number,y: number,z: number,steps: number[][],keep: (u: number)=>boolean=()=>true,mid=0){
  for(const [h,p] of steps){const n=Math.max(1,Math.round((u1-u0+2*p)/1.5));for(let k=0;k<n;k++){const a=u0-p+(u1-u0+2*p)*k/n,b=a+(u1-u0+2*p)/n;if(keep((a+b)/2))M.slab(a,y,mid-z-p,b,y+h,mid+z+p,{vis:63,tint:quarry(a,y),stain:.4,b:.035})}y+=h}}
// A smooth column on a moulded base, with a leafy capital when it still has one.
function pillar(M: Masonry,u: number,z: number,y: number,h: number,r: number,cap: boolean,seg=16){
  const tint=quarry(u,z*3);M.box(r*3,.34,r*3,{p:[u,y+.1,z],rough:.02,tint});M.drum(r*1.42,r*1.42,.2,{p:[u,y+.27,z],rows:2,seg,tint});M.drum(r*1.22,r*1.12,.18,{p:[u,y+.47,z],rows:2,seg,tint});
  const n=Math.max(1,Math.round(h/1.7));for(let k=0;k<n;k++)M.drum(r*(1-.13*k/n),r*(1-.13*(k+1)/n),h/n,{p:[u+lr(-.02,.02),y+.65+h*k/n,z+lr(-.02,.02)],r:[!cap&&k===n-1?lr(-.05,.05):0,lr(0,3),0],seg,rows:2,cap:k===n-1,tint});
  if(!cap)return;const Y=y+.65+h,q=r*.87;M.drum(q*1.08,q*1.08,.10,{p:[u,Y,z],rows:2,seg,tint});M.drum(q*.95,q*1.35,r*1.7,{p:[u,Y+.1,z],rows:3,seg,tint});
  if(!LIGHT)for(let row=0;row<2;row++)for(let i=0;i<(row?4:8);i++){const a=row?(i+.5)*1.5708:i*.7854,R=q*(1.02+.10*row),l=r*(.85-.05*row);M.box(q*.62,l,.12,{p:[u+Math.sin(a)*(R+.06),Y+.12+row*r*.62+l/2,z+Math.cos(a)*(R+.06)],r:[.22,a,0],rough:.02,b:.03,vis:43,tint});
    if(row)M.box(q*.5,.14,.2,{p:[u+Math.sin(a)*(R+.20),Y+.10+row*r*.62+l,z+Math.cos(a)*(R+.20)],r:[.5,a,0],rough:.02,b:.04,tint})}
  M.box(r*2.75,.24,r*2.75,{p:[u,Y+.22+r*1.7,z],rough:.02,tint})}
// A drum on its side. Its worn rim is narrower than its flat ends, so these come from a second drum within it.
function lying(M: Masonry,x: number,y: number,z: number,r: number,l: number,turn: number,tip: number){const o={p:[x,y,z],r:[0,turn,1.5708+tip],seg:20,tint:quarry(x,z)};M.drum(r,r*.92,l,{...o,rows:4,cap:false});M.drum(r*.945,r*.945*.92,l,{...o,rows:2,shade:.9})}
// A sculpted shape joins the masonry as it is.
function pour(M: Masonry,g: T.BufferGeometry,at: T.Matrix4,tint: T.Color,floor: number,cave?: (x: number,y: number,z: number)=>number,reach=.1){
  const p=g.attributes.position,n=g.attributes.normal,ix=g.index!.array,b=M.P.length/3,o=M.m,N=new T.Matrix3().setFromMatrix4(at),v=V(),q=V();
  M.m=o.clone();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(at);q.fromBufferAttribute(n,i).applyMatrix3(N).normalize();let s=.94+.12*noise(v.x*.9+v.z,v.y*.9);
    // hollows are darker: how much of the way out from the surface is free
    if(cave)for(const k of[1,2.6]){const d=reach*k,e=cave(p.getX(i)+n.getX(i)*d,p.getY(i)+n.getY(i)*d,p.getZ(i)+n.getZ(i)*d)/d;s*=.42+.58*sstep(-.1,.95,e)}
    M.vert(v.x,v.y,v.z,q.x,q.y,q.z,v.x,v.y,tint,s,floor,.02)}
  for(let i=0;i<ix.length;i++)M.I.push(b+ix[i]);M.m=o}

// A front carved from the living rock. It is one piece with the cliff, so it takes the colour of the beds.
const BEDS=[0x9c3f26,0xb5532f,0xc9714a,0xd69066,0xa94a2c].map(col);
const bed=(u: number,y: number,k=1)=>{const n=noise(y*.55+u*.02,3.3)*4.99,i=n|0;return BEDS[i%5].clone().lerp(BEDS[(i+1)%5],n-i).multiplyScalar(k)};
function tomb(M: Masonry,c: Court){
  const {y:Y,kind}=c,floor=Y-2.2;M.m=new T.Matrix4().makeBasis(V(c.nz,0,-c.nx),V(0,1,0),V(c.nx,0,c.nz)).setPosition(c.x,0,c.z);
  const slab=(u0: number,y0: number,z0: number,u1: number,y1: number,z1: number,k=1)=>M.slab(u0,Y+y0,z0,u1,Y+y1,z1,{vis:47,tint:bed(u0,y0+Y,k),floor,stain:.5,b:.06,out:.02,chip:2.5,shade:1});
  // long members in pieces, so that they weather apart
  const run=(u0: number,u1: number,y0: number,y1: number,z: number,k=1)=>{const n=Math.max(1,Math.round((u1-u0)/2.2));for(let i=0;i<n;i++)slab(u0+(u1-u0)*i/n,y0,-.6,u0+(u1-u0)*(i+1)/n,y1,z+lr(-.03,.03),k)};
  const mould=(u0: number,u1: number,y: number,z: number,s=1)=>{run(u0,u1,y,y+.30*s,z);run(u0-.10,u1+.10,y+.30*s,y+.72*s,z-.10);run(u0-.35*s,u1+.35*s,y+.72*s,y+.94*s,z+.28*s);run(u0-.6*s,u1+.6*s,y+.94*s,y+1.2*s,z+.55*s);return y+1.2*s};
  const post=(u: number,y: number,h: number,r: number,z: number)=>{const tint=bed(u,Y+y);slab(u-r*1.45,y,-.4,u+r*1.45,y+.3,z+r*1.5);M.drum(r*1.25,r*1.1,.25,{p:[u,Y+y+.3,z],rows:2,seg:14,tint});M.drum(r,r*.86,h-1.05-r,{p:[u,Y+y+.5,z],rows:6,seg:16,tint});
    M.drum(r*.9,r*1.4,r+.35,{p:[u,Y+y+h-.6-r,z],rows:3,seg:14,tint});slab(u-r*1.5,y+h-.28,-.4,u+r*1.5,y+h,z+r*1.5)};
  const door=(u: number,y: number,w: number,h: number,z: number)=>{const black=col(0x1c0b07);M.slab(u-w,Y+y,z-.3,u+w,Y+y+h,z+.03,{vis:32,tint:black,b:.01,out:0,floor,shade:.35});for(const e of[-1,1])slab(u+e*w-.28,y,z-.3,u+e*w+.28,y+h+.3,z+.38,1.1);run(u-w-.55,u+w+.55,y+h,y+h+.42,z+.5,1.1);run(u-w-.8,u+w+.8,y+h+.42,y+h+.62,z+.72,1.05)};
  const gable=(u0: number,u1: number,y: number,h: number,z: number,from=0,to=1)=>{const m=(u0+u1)/2,n=8;for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n;if(a<from-.01||b>to+.01)continue;const f=(t: number)=>1-Math.abs(t*2-1),x=(t: number)=>u0+(u1-u0)*t;
     for(const [lo,hi,d] of[[-.02,1,z-.25],[1,1,z+.35]]){const ya=lo===1?h*f(a)-.05:0,yb=lo===1?h*f(b)-.05:0,Ya=h*f(a)+(lo===1?.42:0),Yb=h*f(b)+(lo===1?.42:0);
      M.hexa([0,1,2,3,4,5,6,7].map(q=>[x(q&1?b:a),Y+y+(q&2?(q&1?Yb:Ya)+.01:(q&1?yb:ya)),q&4?d:-.6]),{vis:47,tint:bed(m,Y+y+hi),floor,stain:.5,b:.04,shade:1})}}};
  if(kind){ // the plain sort: a tapering front, a door and a crown of steps
    const w=c.w-1.4,H=c.h-3.4;slab(-w-.5,-.8,-.5,w+.5,.35,1.7);
    for(const e of[-1,1]){for(let i=0;i<4;i++)slab(e>0?w-.95:-w,.35+i*(H-.35)/4,-.5,e>0?w:-w+.95,.35+(i+1)*(H-.35)/4,.95);slab(e>0?w-1.15:-w-.15,H-.55,-.5,e>0?w+.15:-w+1.15,H,1.2)}
    door(0,.35,.95,3.4,.18);gable(-1.9,1.9,4.7,1,.6);let y=mould(-w,w,H,.95,.8);if(kind>1){run(-w,w,y,y+1.1,.7);y=mould(-w,w,y+1.1,.75,.55)}
    for(const e of[-1,1])for(let i=0;i<5;i++)slab(e>0?.35+i*w/5.4:-w-.1+i*0,y+i*.42,-.6,e>0?w+.1:-.35-i*w/5.4,y+(i+1)*.42,.55)
  }else{ // the great one: six columns, a gable, and a round shrine above between two halves of a broken gable
    run(-8.2,8.2,-1.4,-.7,4.2);run(-7.9,7.9,-.7,0,3.4);const U=[-7,-4.55,-2.1,2.1,4.55,7],h=8.6;for(const u of U)post(u,0,h,.62,1.35+(Math.abs(u)<5?.9:0));
    door(0,0,1.35,5.6,.35);gable(-2.1,2.1,6.3,.9,.7);
    for(const e of[-1,1]){door(e*5.75,1.2,.62,2.6,.1);slab(e*5.75-1.25,4.7,-.5,e*5.75+1.25,7.4,.35);slab(e*3.3-.62,2.2,-.4,e*3.3+.62,6.6,.4);
      // a rider or a goddess, worn to a shape
      M.box(.8,2.4,.5,{p:[e*3.3,Y+3.9,.6],r:[0,0,e*.05],rough:.2,b:.2,tint:bed(e,Y+4),floor});M.box(.45,.55,.45,{p:[e*3.3,Y+5.35,.65],rough:.1,b:.14,tint:bed(e,Y+5),floor})}
    let y=mould(-7.7,7.7,h,1.9);y-=.1;for(let i=0;i<5;i++)slab(-5.4+i*2.16,y-.1,-.5,-5.4+(i+1)*2.16,y+.1,2.6);
    gable(-5.3,5.3,y,1.5,2.4);run(-7.7,7.7,y,y+1.9,.9);y+=1.9;y=mould(-7.5,7.5,y,.9,.45);
    const h2=5;for(const e of[-1,1]){for(const u of[6.8,4.5])post(e*u,y,h2,.46,.9);slab(e>0?5.1:-6.2,y+1,-.4,e>0?6.2:-5.1,y+3.9,.2);M.box(.6,2,.4,{p:[e*5.65,Y+y+2.1,.35],rough:.16,b:.16,tint:bed(e,Y+y),floor});
      const t=mould(e>0?3.9:-7.4,e>0?7.4:-3.9,y+h2,1,.55);for(let i=0;i<4;i++){const a=i/4,b=(i+1)/4,x=(t: number)=>e*(7.6-3.7*t);M.hexa([0,1,2,3,4,5,6,7].map(q=>{const right=e>0?!(q&1):!!(q&1),g=right?b:a;return[x(e>0?g:1-(1-g)),Y+t+(q&2?1.5*g+.35:0),q&4?1.25:-.6]}),{vis:63,tint:bed(e,Y+t),floor,stain:.5,b:.05,shade:1})}}
    const R=1.95;M.drum(R,R,h2,{p:[0,Y+y,.7],rows:8,seg:28,tint:bed(0,Y+y,.8)});for(let i=0;i<5;i++){const a=(i-2)*.62;post(Math.sin(a)*2.15,y,h2,.30,.7+Math.cos(a)*2.15)}
    for(const [r,d,q] of[[2.55,.3,0],[2.75,.35,.3],[3.0,.22,.65]])M.drum(r,r,d,{p:[0,Y+y+h2+q,.7],rows:2,seg:28,tint:bed(1,Y+y+h2)});
    M.drum(2.75,.55,1.9,{p:[0,Y+y+h2+.87,.7],rows:6,seg:28,tint:bed(2,Y+y+9)});M.drum(.5,.75,.4,{p:[0,Y+y+h2+2.7,.7],rows:2,seg:16,tint:bed(2,Y+y)});M.drum(.42,.85,.7,{p:[0,Y+y+h2+3.1,.7],rows:3,seg:16,tint:bed(2,Y+y)});M.drum(.85,.25,.6,{p:[0,Y+y+h2+3.8,.7],rows:3,seg:16,tint:bed(2,Y+y)})
  }
  // steps run down to the slope, half buried in rubble
  for(let i=0,y=Y+(kind?.1:-1.4);i<26;i++){const z=(kind?1.8:4.3)+i*.75,w=(kind?1.6:3.4)+i*.05,v=V(0,0,z).applyMatrix4(M.m),g=height(v.x,v.z);y=Math.min(y-.2,g+.55);if(g<1.6)break;for(let k=0;k<3;k++)if(lr()>.08+i*.012)M.slab(-w+k*w*.667,g-.9,z-.5,-w+(k+1)*w*.667,y,z+.42+lr(-.06,.06),{vis:43,tint:bed(k*9,y),floor:g-.5,b:.08,out:.05,stain:.1})}
  for(let i=0;i<(LIGHT?6:26);i++){const u=lr(-1,1)*(c.w+3),z=lr(3,12),v=V(u,0,z).applyMatrix4(M.m),s=lr(.4,1.5);M.box(s*lr(.8,1.5),s*.7,s,{p:[u,height(v.x,v.z)+s*.1,z],r:[lr(-.5,.5),lr(0,3),lr(-.5,.5)],rough:.12,b:.1,tint:bed(u,Y+i)})}}

// The arch at the head of the street, and the columns behind it.
const GATE={x:80,z:-141,nx:-.80,nz:.60};
function gate(M: Masonry,drifts: Drifts){
  const g=GATE,Y=height(g.x,g.z)-.5,at=M.m=new T.Matrix4().makeBasis(V(g.nz,0,-g.nx),V(0,1,0),V(g.nx,0,g.nz)).setPosition(g.x,Y,g.z),world=(u: number,z: number)=>V(u,0,z).applyMatrix4(at);
  // The attic survives over the middle, and one wing has lost its head.
  const top=(u: number)=>{const a=Math.abs(u),n=noise(u*.9+4,2.2),m=noise(u*2.3,8.1);if(a<5.6)return u<-1.2?17.6-2.2*n-.6*m:u<3.4?16.3-1.5*m:13.4-1.2*m-(u-3.4)*.9;return u<0?10.6-(u<-9?1.7*m:.3*n):u>8.7?6.9+1.1*m:8.7-1.4*n};
  const holes=[[0,3.45,8.3],[-7.6,1.55,4.7],[7.6,1.55,4.7]],Z=1.75;
  wall(M,-10.9,10.9,0,Z,top,holes);
  ring(M,0,8.3,3.45,.62,Z,21);for(const e of[-1,1])ring(M,e*7.6,4.7,1.55,.5,Z,11);
  // plinths, piers and imposts step forward of the wall
  const piers=[[-10.9,-9.35],[-5.95,-3.65],[3.65,5.95],[9.35,10.9]];
  for(const [a,b] of piers){cornice(M,a,b,0,Z,[[.5,.42],[.45,.36],[.25,.2]]);const big=Math.abs(a+b)<10.5,s=big?8.3:4.7;cornice(M,a,b,s-.75,Z,[[.22,.08],[.24,.2],[.26,.34]]);if(big)cornice(M,a,b,4.2,Z,[[.2,.1],[.2,.22]])}
  for(const e of[-1,1])cornice(M,e<0?-10.9:5.9,e<0?-5.9:10.9,8.55,Z,[[.3,.12],[.28,.3],[.24,.55]],u=>top(u)>9.2);
  cornice(M,-5.6,5.6,13.1,Z,[[.3,.14],[.3,.34],[.26,.62]],u=>top(u)>13.9);
  // half columns on tall pedestals frame the great opening, front and back
  for(const z of[Z+.55,-Z-.55])for(const u of[-4.8,4.8]){M.box(1.7,2.2,1.5,{p:[u,1.1,z],rough:.03,b:.07});cornice(M,u-.75,u+.75,2.2,.65,[[.2,.12],[.18,.24]],undefined,z);const whole=u<0||z>0;pillar(M,u,z,2.5,whole?6.4:3.1,.52,whole);if(whole)cornice(M,u-.6,u+.6,11.0,.7,[[.5,.02],[.3,.14],[.3,.4]],undefined,z)}
  for(const u of[-10.1,-4.8,4.8,10.1])for(const z of[-1,1]){const p=world(u,z);COL.push({stone:true,x:p.x,z:p.z,r:1.4,y0:Y-1,y1:Y+(Math.abs(u)<6?13:8)})}
  // what came down lies in front of it
  for(let i=0;i<(LIGHT?24:70);i++){const right=lr()<.7,u=right?lr(2,13):lr(-13,3),z=(lr()<.65?1:-1)*(2.6+lr()**1.6*8),p=world(u,z),h=lr(.4,.95);M.box(lr(.7,1.9),h,lr(.6,1.1),{p:[u,height(p.x,p.z)-Y+h*lr(-.1,.35),z],r:[lr(-.35,.35),lr(0,3),lr(-.35,.35)],rough:.08,b:.08})}
  for(const [u,z,r,l] of[[9,5.2,.52,2.4],[11.5,7.4,.5,1.7],[5.5,7.6,.48,2]]){const p=world(u,z);lying(M,u,height(p.x,p.z)-Y+r*.72,z,r,l,lr(0,3),0)}
  for(const u of[-10.1,-4.8,4.8,10.1]){const p=world(u,.6);drifts.add(p.x,p.z,4.2,lr(.7,1.2),1.6)}
  // the street: two rows of columns, some with a stretch of their beam, some down
  const rows=8,step=4.7;for(const e of[-1,1]){let was=false;for(let k=0;k<rows;k++){const u=e*5.4,z=-6-k*step,p=world(u,z),y=height(p.x,p.z)-Y-.25,f=noise(k*3.7+e*5,1.3),stands=e<0?k!==3&&k!==6:k===0||k===3||k===4||k===7,h=stands?7.6:f*3.4;
      drifts.add(p.x,p.z,2.2,.35,1.6);if(h>.7){pillar(M,u,z,y,h,.55,stands);COL.push({stone:true,x:p.x,z:p.z,r:.5,y0:Y-1,y1:Y+h})}
      else M.box(1.7,.4,1.7,{p:[u,y+.1,z],rough:.03});
      if(stands&&was){const a=z+step+.55,b=z-.55,t=y+9.45;for(const [h,q] of[[.62,.02],[.3,.12],[.32,.38]]){const s=h===.62?0:h===.3?.62:.92;for(let i=0;i<3;i++)M.slab(u-.52-q,t+s,b+(a-b)*i/3-.0,u+.52+q,t+s+h,b+(a-b)*(i+1)/3,{vis:63,tint:quarry(u,k),stain:.35,b:.05})}}
      if(!stands&&h<2.4)for(let i=0;i<3;i++){const q=world(u+e*(1.5+i*1.9),z+lr(-.6,.6));lying(M,u+e*(1.2+i*1.85),height(q.x,q.z)-Y+.34,z+lr(-.4,.4),.5,1.65,lr(-.2,.2),0)}
      was=stands}}
  // kerbs and the worn paving between them
  for(let z=-4;z>-6-rows*step;z-=1.15)for(let k=0;k<5;k++){if(lr()<.38)continue;const u=-3.2+k*1.6,p=world(u,z);M.box(1.5,.3,1.08,{p:[u,height(p.x,p.z)-Y-.07,z],r:[lr(-.03,.03),lr(-.03,.03),lr(-.03,.03)],rough:.04,b:.06,floor:-2})}}

// Stumps of houses: rooms traced by a few courses, a door jamb left standing, a corner higher than the rest.
function houses(M: Masonry,drifts: Drifts,x: number,z: number,ry: number,rooms: number[][]){
  const Y=height(x,z)-.35;M.m.makeRotationY(ry).setPosition(x,Y,z);const at=M.m.clone();
  for(const [a,b,c,d,tall] of rooms){const n=Math.max(1,Math.round(Math.hypot(c-a,d-b)/1.25)),dx=(c-a)/n,dz=(d-b)/n,yaw=-Math.atan2(dz,dx);
    for(let i=0;i<n;i++){const u=a+dx*(i+.5),v=b+dz*(i+.5),p=V(u,0,v).applyMatrix4(at),g=height(p.x,p.z)-Y,k=tall*(1-i/n)**1.6+1.5*noise(u*.7+x,v*.7);for(let y=0,r=0;y<k;r++,y+=.52)if(lr()>.08)M.box(Math.hypot(dx,dz)*lr(.93,1),.51,.62,{p:[u+(r&1?dx*.4:0),g+y,v+(r&1?dz*.4:0)],r:[0,yaw+lr(-.03,.03),0],rough:.03,b:.05})}
    const m=V((a+c)/2,0,(b+d)/2).applyMatrix4(at);drifts.add(m.x,m.z,2.6,.35,1.5)}}

// The colossus. Units are metres, the statue once stood some thirty high.
const curls=(x: number,y: number,z: number)=>Math.abs(Math.sin(x*21+Math.sin(z*9)*1.3)*Math.sin(y*24+Math.sin(x*11)*.8)*Math.sin(z*19+y*5))**.6;
const face=(x: number,y: number,z: number)=>{const X=Math.abs(x);
  let d=sm(ell(x,y,z,0,.10,-.05,.335,.40,.40),ell(x,y,z,0,-.20,.06,.255,.30,.29),.10);d=sm(d,cone(x,y,z,[0,-.25,-.10],[0,-.72,-.13],.20,.235),.07);
  d=sm(d,ell(X,y,z,.195,-.08,.225,.10,.09,.10),.07);d=-sm(-d,ell(X,y,z,.145,.035,.375,.115,.062,.105),.030);
  d=Math.min(d,ell(X,y,z,.142,.020,.262,.080,.042,.060));for(const s of[1,-1])d=sm(d,cone(X,y,z,[.060,.022+s*.034,.318],[.225,.016+s*.026,.258],.017,.014),.008);
  d=sm(d,cone(X,y,z,[.035,.112,.362],[.26,.112,.262],.036,.022),.022);
  d=sm(d,cone(x,y,z,[0,.10,.352],[0,-.085,.468],.034,.048),.024);d=sm(d,ell(X,y,z,.043,-.098,.392,.030,.026,.038),.018);
  d=sm(d,ell(x,y,z,0,-.150,.335,.10,.05,.06),.04);d=sm(d,ell(X,y,z,.030,-.196,.385,.062,.020,.036),.014);d=sm(d,ell(x,y,z,0,-.243,.375,.072,.024,.036),.016);d=-sm(-d,cone(X,y,z,[0,-.219,.425],[.098,-.213,.375],.013,.009),.008);
  d=sm(d,ell(x,y,z,0,-.385,.300,.105,.080,.075),.05);d=sm(d,ell(X,y,z,.335,.0,-.03,.035,.105,.065),.02);
  // hair in rows of curls under a wreath
  const h=ell(x,y,z,0,.155,-.085,.365,.395,.425)-.034*curls(x,y,z),line=y-.21+.75*Math.max(0,.10-z)*-1.2;d=sm(d,Math.max(h,-(line)*.8),.012);
  const w=Math.abs(Math.hypot(x,(z+.085)*.88)-.372)-.012,leaf=.028+.018*Math.abs(Math.sin(Math.atan2(x,z)*13));d=sm(d,Math.max(w,Math.abs(y-.26-.16*z)-leaf)-.010,.010);
  // The fall took the back of the head off, and a chip of the nose.
  return Math.max(d,-(z+.36-.5*(y-.1)+.05*Math.sin(x*14+y*9)),(z-.43)+(noise(x*30+9,y*30)-.5)*.02)-.004*noise(x*17+3,y*15+z*13)};
const leg=(x: number,y: number,z: number)=>{let d=cone(x,y,z,[0,.5,-.35],[0,3.6,-.25],.62,.98);d=sm(d,ell(x,y,z,0,4.1,-.55,.98,1.7,1.0),.5);d=sm(d,cone(x,y,z,[0,4.6,-.2],[0,7.2,.05],.95,.84),.5);d=sm(d,ell(x,y,z,0,7.4,.35,.78,.8,.65),.4);
  d=sm(d,cone(x,y,z,[0,.55,-.3],[0,.32,1.7],.62,.40),.35);d=sm(d,ell(x,y,z,0,.35,1.7,.72,.36,.75),.25);for(let i=0;i<5;i++)d=sm(d,ell(x,y,z,-.56+i*.27,.26,2.35-.07*i,.155,.21,.36),.05);d=sm(d,ell(x,y,z,0,.35,-.95,.5,.5,.5),.3);
  // the straps of a boot
  for(const [h,r] of[[1.5,.80],[2.3,.92],[3.1,1.05]])d=sm(d,Math.max(Math.abs(y-h-.12*Math.sin(x*3))-.12,Math.hypot(x,z+.3)-r),.05);
  const jag=y-(7.4+.9*x*.6+.5*Math.sin(z*3.1+1)+.35*Math.sin(x*5));return Math.max(d,jag*.8,-(y-.02))-.03*noise(x*3+5,y*2.6+z*3)};
const hand=(x: number,y: number,z: number)=>{let d=rbox(x,y,z,0,1.0,0,.62,.72,.24,.2);d=sm(d,cone(x,y,z,[0,-1.6,-.05],[0,.4,0],.50,.40),.25);
  const bent=[.35,.12,.05,.22];for(let i=0;i<4;i++){const u=-.48+i*.32,l=[.82,1.0,.94,.70][i]*(i===2?.45:1),b=bent[i],k=[u*1.05,1.62,.02],m=[u*1.14,1.62+l*.62,.05+b*.5],t=[u*1.18,1.62+l*1.22,.10+b*1.6];d=sm(d,cone(x,y,z,k,m,.175,.155),.07);if(i!==2)d=sm(d,cone(x,y,z,m,t,.155,.115),.04)}
  d=sm(d,cone(x,y,z,[.5,.55,.10],[1.05,1.15,.30],.21,.17),.12);d=sm(d,cone(x,y,z,[1.05,1.15,.30],[1.18,1.72,.34],.17,.12),.05);return d-.012*noise(x*7+3,y*6+z*7)};
const FALLEN={x:-80,z:-121,ry:.62};
function colossus(M: Masonry,drifts: Drifts){
  const {x,z,ry}=FALLEN,Y=height(x,z)-.4,at=M.m.makeRotationY(ry).setPosition(x,Y,z).clone(),C=(c: number)=>col(c),ground=(u: number,v: number)=>{const p=V(u,0,v).applyMatrix4(at);return height(p.x,p.z)-Y};
  // the base, one corner of it gone
  wall(M,-4.6,4.6,.6,3.2,u=>3.9-(u>3?1.6*(u-3):0)-.3*noise(u*2,1),[],{h:.8,l:1.7});cornice(M,-4.6,4.6,0,3.2,[[.45,.5],[.35,.25]]);cornice(M,-4.6,4.6,3.7,3.2,[[.3,.12],[.35,.4]],u=>u<2.4);
  const cell=LIGHT?.55:.19,limb=net(leg,[-1.3,0,-1.9],[1.3,8.6,2.9],cell,true),put=(g: T.BufferGeometry,p: number[],r: number[] | T.Quaternion,s: number,floor: number,f: typeof face,reach: number)=>pour(M,g,new T.Matrix4().compose(V(...p),Array.isArray(r)?new T.Quaternion().setFromEuler(new T.Euler(r[0],r[1],r[2],'YXZ')):r,V(s,s,s)),C(0xcdae84),floor,f,reach);
  // One leg is broken at the knee, the other above the ankle.
  put(limb,[-1.7,4.3,-.2],[0,.12,0],1.12,Y+1,leg,.25);
  const low=limb.clone(),I=limb.index!.array,q=limb.attributes.position,few: number[]=[];for(let i=0;i<I.length;i+=3)if([0,1,2].every(k=>q.getY(I[i+k])<3.3+.6*Math.sin(q.getX(I[i+k])*3+q.getZ(I[i+k])*2)))few.push(I[i],I[i+1],I[i+2]);low.setIndex(few);
  put(low,[1.75,4.3,.5],[0,-.16,0],1.12,Y+1,leg,.25);M.box(1.75,1.5,1.75,{p:[1.75,7.6,.15],r:[.15,.4,.12],rough:.22,b:.2,tint:C(0xb89870)});
  // The head lies on its back, its profile against the light, and looks past the wagons at the sky.
  const h=LIGHT?.075:.022,G=net(face,[-.45,-.80,-.55],[.45,.62,.50],h,true),g=ground(8,11);
  // which way it looks, and its crown to the left
  const F=V(-.12,.36,.92).normalize(),side=V(-.94,.30,.06).cross(F).normalize(),up=F.clone().cross(side);
  put(G,[8.5,g+1.7,11.5],new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(side,up,F)),8.2,Y-3,face,.035);
  put(net(hand,[-.95,-1.9,-.6],[1.5,3.1,.9],LIGHT?.3:.095,true),[-9.5,ground(-9.5,8)+.5,8],[-.15,.5,.32],1.55,Y-2,hand,.16);
  // drums of the arms and body, and splinters
  for(const [u,v,r,l,a,t] of[[1.5,9.5,1.5,3.4,.5,.1],[-3.6,12,1.25,2.8,-.7,.16],[13.5,4,1.1,2.4,1.3,.2]])lying(M,u,ground(u,v)+r*.42,v,r,l,a,t)
  for(let i=0;i<(LIGHT?14:46);i++){const a=lr(0,6.283),r=5.5+lr()**1.4*12,u=Math.cos(a)*r+2,v=Math.sin(a)*r+4,s=lr(.4,1.5);M.box(s*lr(.8,1.5),s*lr(.5,.9),s,{p:[u,ground(u,v)+s*.12,v],r:[lr(-.6,.6),lr(0,3),lr(-.6,.6)],rough:.13,b:.09})}
  const far=(u: number,v: number,r: number,h: number)=>{const p=V(u,0,v).applyMatrix4(at);drifts.add(p.x,p.z,r,h,1.6)};far(8,10.5,5,1.0);far(-9.5,8,2.6,.6);far(-3,3.6,5.5,.9);far(4,-1,6,1.1);far(1.5,9.5,3,.7);
  const hit=(u: number,v: number,r: number,y1: number)=>{const p=V(u,0,v).applyMatrix4(at);COL.push({stone:true,x:p.x,z:p.z,r,y0:Y-1,y1:Y+y1})};hit(-2,0,2.8,4);hit(2,0,2.8,4);hit(-1.7,0,1.1,12);hit(8.5,11.5,2.4,5)}

export function city(M: Masonry,drifts: Drifts,courts: Court[]){aside(90211,()=>{
  for(const c of courts)if(c.kind<3)tomb(M,c);
  gate(M,drifts);colossus(M,drifts);
  houses(M,drifts,68,-126,.5,[[-7,-5,1,-5,1.2],[-7,-5,-7,3,2.6],[1,-5,1,3,.6],[-7,3,1,3,.4],[1,-1,8,-1,.5],[8,-5,8,4,1.8],[1,-5,8,-5,.8]]);
  houses(M,drifts,100,-120,-.3,[[-5,-4,5,-4,2.8],[-5,-4,-5,5,1.4],[5,-4,5,5,.5],[-5,5,5,5,.7],[0,-4,0,5,.4]]);
  houses(M,drifts,-62,-142,.2,[[-6,-4,4,-4,1.6],[-6,-4,-6,4,2.4],[4,-4,4,4,.6],[-6,4,4,4,.3]]);
  for(const [x,z,h,cap] of[[58,-108,5.2,1],[62.5,-106,2.1,0],[-60,-128,6.2,1],[-66,-150,3,0]]){M.m.makeTranslation(x,height(x,z)-.2,z);pillar(M,0,0,0,h,.5,!!cap);drifts.add(x,z,2,.35);COL.push({stone:true,x,z,r:.45,y0:height(x,z)-1,y1:height(x,z)+h})}
  M.m=new T.Matrix4()})}

// ---------- the salt mine ----------
// Blue stays above .56 everywhere: that is how the shader of small things knows salt.
const SALT=[0xf0ebe3,0xe3d3c8,0xe9ded2,0xf0dcd2,0xd9cfca].map(col),GREY=new T.Color(.43,.45,.565),ROSE=new T.Color(.84,.60,.565),DIRT=new T.Color(.78,.63,.565);
let own=1;const rand=(a=0,b=1)=>{own=own*16807%2147483647;return a+own/2147483647*(b-a)};
// Rock salt cut with picks: every face is uneven from the blows and banded with grey and rose, and corners have split off.
export function saltBlock(k: Timber,w: number,h: number,d: number,p: number[],r: number[],seed: number){
  if(LIGHT){k.add(new T.BoxGeometry(w,h,d),{p,r,c:0xe9ded2,m:0,ro:.6,w:.1});return}
  own=1+seed*7919;const n=(s: number)=>Math.max(4,Math.min(8,2*Math.round(s/.19))),g=new T.BoxGeometry(w,h,d,n(w),n(h),n(d)),q=g.attributes.position,edge=(v: number,l: number)=>Math.sign(v)*Math.abs(v*2/l)**.42*l/2,s=seed*13.7,cut=Array.from({length:8},()=>rand()<.7?rand(.15,.5):0),v=V(),tilt=rand(-.35,.35),
    base=SALT[seed%5],C: number[]=[];
  for(let i=0;i<q.count;i++){v.fromBufferAttribute(q,i);v.set(edge(v.x,w),edge(v.y,h),edge(v.z,d));const a=v.x/w*2,b=v.y/h*2,c=v.z/d*2,A=Math.abs(a),B=Math.abs(b),D=Math.abs(c);
    // worn edges, one or two broken corners, a rib for every stroke
    const e=A+B+D-Math.max(A,B,D)-Math.min(A,B,D),corner=A+B+D-(3-cut[+(a>0)+2*+(b>0)+4*+(c>0)]*2.6),band=noise((v.y+v.x*tilt*.4)*13+s,s);
    C.push(band,corner>0?1:0);const pull=.020*Math.max(0,e-.90)/.10+(corner>0?corner*.12:0)+.045*(noise(v.x*7+s,v.y*11+v.z*7)-.5);
    q.setXYZ(i,v.x*(1-pull/w*2*(A>.98?1:.3)),v.y*(1-pull/h*2*(B>.98?1:.3)),v.z*(1-pull/d*2*(D>.98?1:.3)))}
  g.computeVertexNormals();k.add(g,{p,r,c:0xffffff,m:0,ro:.55,w:.1});
  const o=k.g.at(-1)!.attributes.color,ix=g.index!.array,t=new T.Color();for(let i=0;i<o.count;i++){const j=ix[i],f=C[j*2];t.copy(base).lerp(f>.5?ROSE:GREY,sstep(.05,.22,Math.abs(f-.5))*.95);if(C[j*2+1])t.lerp(SALT[0],.7);o.setXYZ(i,t.r,t.g,t.b)}}
// Raked salt lies at its own steep angle, with slides down its sides and lumps that rolled to the foot.
export function heap(k: Timber,x: number,z: number,R: number,H: number,seed: number,ground: (x: number,z: number)=>number){
  const n=LIGHT?16:56,m=LIGHT?5:20,g=new T.CylinderGeometry(.001,1,1,n,m,true),p=g.attributes.position,C: number[]=[];
  for(let i=0;i<p.count;i++){const t=.5-p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i)),cx=Math.cos(a),cz=Math.sin(a),X0=cx*t*R,Z0=cz*t*R,slide=1-Math.abs(noise(X0*.8+seed*5,Z0*.8+seed)-.5)*2,rill=noise(X0*3.1+seed*3,Z0*3.1),q=t*R*(.84+.26*slide),fan=t>.8?(t-.8)*1.3:0,r=q+fan*R*.55;
    const X=x+cx*r+.30*R*(noise(seed,1)-.5)*(1-t),Z=z+cz*r,y=H*(1-Math.min(1,t/.93))**1.08*(.90+.14*slide)-.16*rill*(1-t)*Math.min(1,t*4)+(t<.12?-.35*(.12-t)*H:0)+.05*(noise(X*4,Z*4)-.5);
    p.setXYZ(i,X,ground(X,Z)+y-(t>.96?.10:0),Z);C.push(t,rill)}
  g.computeVertexNormals();k.add(g,{c:0xffffff,m:0,ro:.6,w:.1});const o=k.g.at(-1)!.attributes.color,pos=k.g.at(-1)!.attributes.position,t=new T.Color();
  for(let i=0;i<o.count;i++){const X=pos.getX(i),Y=pos.getY(i),Z=pos.getZ(i),up=(Y-ground(X,Z))/H;t.copy(SALT[0]).lerp(SALT[1],noise(X*2.3,Z*2.3+Y)*.8).lerp(DIRT,sstep(.22,-.02,up+(noise(X*3,Z*3)-.5)*.2)*.8);o.setXYZ(i,t.r,t.g,t.b)}
  own=seed*331+7;if(!LIGHT)for(let i=0;i<14;i++){const a=rand(0,6.283),r=R*rand(.75,1.35),s=rand(.05,.2),X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r;k.add(new T.IcosahedronGeometry(s,0),{p:[X,ground(X,Z)+s*.4+(r<R?(1-r/R)*H:0),Z],r:[rand(0,3),rand(0,3),0],s:[1.3,.8,1],c:SALT[i%3].getHex(),m:0,ro:.5,w:.1})}}
const OAK=0x6b482d,DARK=0x4a3222,PALE=0x86623f;
const basket=(k: Timber,x: number,y: number,z: number,s: number,full: number)=>{k.lathe([[.22*s,0],[.27*s,.18*s],[.30*s,.36*s],[.32*s,.5*s],[.29*s,.5*s],[.25*s,.3*s]],{p:[x,y,z],c:0x9a8460,m:0,ro:1,w:.12},16);for(const [h,r] of[[.06,.245],[.2,.28],[.35,.303],[.48,.325]])coil(k,[x,y+h*s-.01,z],[x,y+h*s+.01,z],r*s,.016,1,{},20,5);k.ball(.27*s,{p:[x,y+.42*s,z],s:[1,.5*full,1],c:0xf0ebe3,m:0,ro:.6,w:.1},12)};
// What can be seen of the working: sets of timber going back into the dark and one lamp far in. The rock starts
// right behind the first of them, so each is a smaller frame a hand's breadth in front of a black wall.
export function mouth(k: Timber){
  [[.17,1.50,3.25,0x3a2618],[.12,1.12,2.62,0x24170f],[.07,.80,2.06,0x140d09],[.03,.55,1.62,0x0c0806]].forEach(([x,w,h,c],i)=>{const t=.17-.035*i,floor=.03+.20*i+.05*i*i;
    for(const e of[-1,1])k.box(.05,h-floor,t,{p:[x,(h+floor)/2,e*w],r:[e*.05,0,0],c,m:0,ro:1,w:.16,b:.01});k.box(.06,t,w*2+t*2.2,{p:[x+.01,h,0],c,m:0,ro:1,w:.16,b:.01});
    for(const e of[-1,1])k.box(.04,.05,.09,{p:[x+.03,floor+.04,e*.45*(1-i*.22)],c,m:0,w:.16})});
  k.ball(.035,{p:[.05,1.28,.42],c:0xff8a2a,e:1.6,w:0},7);
  // picks, a shovel and coils of rope left by the door
  if(LIGHT)return;for(const [x,z,a] of[[3.05,-1.72,.12],[3.1,1.62,-.16]]){k.bar([x+.35,.02,z],[x+.02,1.25,z+a],.022,{c:PALE,m:0,w:.16},7);k.tube([[x-.02,1.12,z+a-.30],[x+.03,1.24,z+a],[x-.02,1.12,z+a+.30]],.022,{c:0x3a3633,m:.7,ro:.5,w:.5},10)}
  for(let i=0;i<3;i++)k.tor(.24-.02*i,.024,{p:[3.0,.05+.045*i,2.45],r:[1.5708,0,0],c:0xb79a68,m:0,ro:1,w:.12},26)}
// Older workings higher up: a ledge cut into the cliff, black mouths, a gallery of planks on struts, a boom and ladders.
export function gallery(k: Timber,c: Court,O: number[],seed: number){
  own=seed*97+3;const wood={m:0,ro:.9,w:.16},U=[c.nz,-c.nx],Y=c.y-O[1],at=(u: number,y: number,z: number)=>[c.x+U[0]*u+c.nx*z-O[0],Y+y,c.z+U[1]*u+c.nz*z-O[2]],ry=Math.atan2(c.nx,c.nz),w=c.w-.5;
  const beam=(a: number[],b: number[],r: number,t=OAK)=>k.bar(at(a[0],a[1],a[2]),at(b[0],b[1],b[2]),r,{...wood,c:t},7);
  for(const u of w>2.6?[-w*.52,w*.52]:[0]){k.box(1.5,2.1,.3,{p:at(u,1.12,-.02),r:[0,ry,0],c:0x050404,m:0,ro:1,w:0,b:.01});for(const e of[-1,1])k.box(.2,2.3,.24,{p:at(u+e*.82,1.15,.14),r:[0,ry,e*.03],c:OAK,...wood});k.box(2.15,.24,.28,{p:at(u,2.32,.16),r:[0,ry,.02],c:DARK,...wood})}
  const deep=2.3;for(let i=0;i<=4;i++){const u=-w+i*w/2;beam([u,-.1,-.4],[u,-.14,deep],.085,DARK);beam([u,-1.9,.35],[u,-.16,deep-.35],.075);beam([u,-.1,deep-.1],[u,1.0,deep-.05],.045);k.box(.3,.3,.3,{p:at(u,-1.95,.3),r:[0,ry,0],c:DARK,...wood})}
  const n=Math.round(w*2/.3);for(let i=0;i<n;i++)if(rand()>.06)k.box(.27,.055,deep+rand(-.15,.2),{p:at(-w+(i+.5)*w*2/n,.02+rand(0,.02),deep/2),r:[rand(-.01,.01),ry+rand(-.02,.02),0],c:[OAK,PALE,0x5d4029][i%3],...wood,b:.01});
  beam([-w-.2,1.0,deep-.05],[w+.2,.96,deep-.05],.035,PALE);beam([-w-.2,.55,deep-.08],[w+.2,.6,deep-.08],.028,PALE);
  // a boom with a wheel, a rope and a block on its way down
  const b=w*.35;beam([b,-.05,.5],[b,3.0,1.2],.09);beam([b,2.2,.3],[b,3.2,deep+1.5],.08,DARK);k.tor(.24,.045,{p:at(b,2.85,deep+1.35),r:[0,ry+1.5708,0],c:DARK,...wood},18);beam([b,2.62,deep+1.35],[b,-1.6,deep+1.4],.018,0xc7a878);
  const q=at(b,-1.95,deep+1.4);saltBlock(k,.72,.5,.55,q,[0,ry+.4,.04],seed+3);for(const e of[-1,1])cord(k,[at(b,-1.55,deep+1.4),at(b+e*.36,-1.72,deep+1.4),at(b+e*.38,-2.2,deep+1.4),at(b,-2.22,deep+1.4)],.014,{},12,5);
  for(let i=0;i<5;i++)saltBlock(k,rand(.45,.62),rand(.3,.4),rand(.4,.5),at(-w+.45+(i%3)*.62,.22+(i/3|0)*.37,1.5+rand(-.1,.1)),[0,ry+rand(-.1,.1),0],seed+i);basket(k,...at(w-.5,.05,1.5) as [number,number,number],1,1);
  // ladders down to the slope
  const foot=at(-w-.4,0,deep+.5),ground=height(foot[0]+O[0],foot[2]+O[2])-c.y;for(const e of[-.24,.24])beam([-w-.35+e,1.1,deep-.2],[-w-.35+e,ground,deep+1.0],.04,PALE);const L=1.1-ground;for(let y=.3;y<L-.2;y+=.32){const t=y/L,z=deep+1-1.2*t;beam([-w-.62,ground+y,z],[-w-.08,ground+y,z],.022,OAK)}}
// The brow of the mound: cut blocks bedded round its foot, stakes and boards that hold the spoil, a floor of planks.
export function platform(k: Timber,O: number[],X: number,Z: number,ground: (x: number,z: number)=>number,flat: (x: number,z: number)=>number){
  own=4177;const wood={m:0,ro:.9,w:.16},at=(deg: number,r: number): [number,number]=>{const a=deg*Math.PI/180;return[X+Math.sin(a)*r,Z-Math.cos(a)*r]};
  let n=40;for(const [r,from,to,sink] of[[3.18,-118,112,.10],[2.80,-100,96,.02]]){for(let a=from;a<to;){const w=rand(.46,.86),step=w/r*57.3+rand(.6,2.4),m=a+step/2;a+=step;if(rand()<(r>3?.10:.16))continue;const h=rand(.36,.50),d=rand(.36,.5),[x,z]=at(m,r+rand(-.06,.06)),y=Math.min(ground(x,z),ground(...at(m,r+.3)))+h/2-sink+(r<3?.03:0);saltBlock(k,w,h,d,[x-O[0],y-O[1],z-O[2]],[rand(-.06,.06),-m*Math.PI/180+rand(-.09,.09),rand(-.07,.07)],n++)}}
  // boards on the back slope, where feet went up and down
  for(let i=0;i<5;i++){const r=1.7+i*.42,[x,z]=at(178,r);k.box(1.15,.07,.30,{p:[x-O[0],ground(x,z)+.035-O[1],z-O[2]],r:[-.05,rand(-.08,.08),rand(-.03,.03)],c:[OAK,PALE][i&1],...wood,b:.015});for(const e of[-.5,.5])k.bar([x+e-O[0],ground(x,z)-.2-O[1],z+.19-O[2]],[x+e-O[0],ground(x,z)+.12-O[1],z+.2-O[2]],.03,{...wood,c:DARK},6)}
  for(let i=0;i<7;i++){const z=Z-.95+i*.30,l=2*Math.sqrt(Math.max(.2,1.62-(z-Z)**2));k.box(l*rand(.92,1.04),.045,.275,{p:[X+rand(-.05,.05)-O[0],Math.max(flat(X,z),flat(X-l*.4,z),flat(X+l*.4,z))+.018-O[1],z-O[2]],r:[0,rand(-.03,.03),rand(-.008,.008)],c:[PALE,OAK,0x7a5a3a][i%3],...wood,b:.012})}
  for(const [deg,r,s] of[[-128,2.05,.95],[122,2.0,.85],[118,2.75,.9]]){const [x,z]=at(deg,r);basket(k,x-O[0],ground(x,z)-.05-O[1],z-O[2],s,1)}
  if(!LIGHT)for(let i=0;i<70;i++){const [x,z]=at(rand(-180,180),rand(1.5,4.1)),s=rand(.025,.10);k.add(new T.IcosahedronGeometry(s,0),{p:[x-O[0],ground(x,z)+s*.3-O[1],z-O[2]],r:[rand(0,3),rand(0,3),0],s:[1.4,.7,1],c:SALT[i%5].getHex(),m:0,ro:.55,w:.1})}}
