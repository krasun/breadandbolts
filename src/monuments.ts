// The buildings of the Crossing: the lighthouse, the temple above the far town, the town itself, the harbour with its quay,
// and everything else on both shores that people put up. coast.ts lays the ground, plants the trees and calls these.
// Looks only. The solids and what stops a bolt stay where the fight has always had them, apart from the taller lighthouse.
import * as T from 'three';
import {V,noise,sstep} from './core.ts';
import {LIGHT,COARSE,simplify} from './light.ts';
import {solid} from './bodies.ts';
import {pennant} from './banners.ts';
import {Timber,amphora,coil,cord,crate,hue,paint,sheet} from './wagons.ts';
import {indexed} from './weld.ts';
import {FOUNTAIN,GATE,JETTY,MOLES,PORCH,SHRINE,TEMPLE,TOMB,farShore} from './strait.ts';
import {COL,Masonry,OBST,uncounted,height,lr} from './world.ts';
import type {XYZ,XZ} from './types.ts';

const WOOD=0x6b482d,DARK=0x4a3222,PALE=0x86603d,ROPE=0xc7a878;
const wood=(c: number,o={})=>({c,m:0,ro:.9,w:.16,...o});
const flat=(c: number,o={})=>({c,m:0,ro:.92,w:.022,...o});
const BRONZE={c:0x9a7434,m:.85,ro:.42,w:.3},IRONS={c:0x3d3a38,m:.7,ro:.6,w:.6},EMBER={c:0xff7a26,e:3.2,m:0,ro:1,w:0};
// Own dice, so that nothing here moves the rocks, the trees or the fight.
let die=7;const own=(a=0,b=1)=>{die=die*16807%2147483647;return a+die/2147483647*(b-a)};
type Still=[T.BufferGeometry,T.Matrix4][];
export type Put=(k: Timber,x: number,z: number,ry?: number,dy?: number)=>void;
const at=(x: number,y: number,z: number,ry=0)=>new T.Matrix4().makeRotationY(ry).setPosition(x,y,z);
const over=(m: T.Matrix4,x: number,y: number,z: number,ry=0)=>m.clone().multiply(at(x,y,z,ry));

// ---------- cut stone, plaster and tiles ----------
// Large plain shapes with few faces. Every face is darker towards the ground, and every block has a tone of its own.
class Cut{
  // Ten numbers a corner: place, normal and colour, then the surface. Room grows as needed.
  declare d: Float32Array;declare i: Uint32Array;declare n: number;declare t: number;declare c: T.Color;declare s: number[];declare f: T.Matrix4 | null;
  constructor(){this.d=new Float32Array(13*4096);this.i=new Uint32Array(3*8192);this.n=this.t=0;this.c=new T.Color();this.s=[.92,0,0,.022];this.f=null}
  use(c: number,k=1,o: {ro?:number;m?:number;e?:number;w?:number}={}){this.c.copy(hue(c)).multiplyScalar(k);this.s=[o.ro??.92,o.m??0,o.e??0,o.w??.022];return this}
  // Everything that go() draws stands in the frame m.
  within(m: T.Matrix4,go: ()=>void){const had=this.f;this.f=had?had.clone().multiply(m):m;go();this.f=had;return this}
  v(x: number,y: number,z: number,a: number,b: number,c: number,k: number){
    if((this.n+1)*13>this.d.length){const d=new Float32Array(this.d.length*2);d.set(this.d);this.d=d}
    if(this.f){const e=this.f.elements,X=x,Y=y,A=a,B=b;x=e[0]*X+e[4]*Y+e[8]*z+e[12];y=e[1]*X+e[5]*Y+e[9]*z+e[13];z=e[2]*X+e[6]*Y+e[10]*z+e[14];a=e[0]*A+e[4]*B+e[8]*c;b=e[1]*A+e[5]*B+e[9]*c;c=e[2]*A+e[6]*B+e[10]*c}
    const d=this.d,q=this.c,s=this.s;let o=this.n*13;d[o++]=x;d[o++]=y;d[o++]=z;d[o++]=a;d[o++]=b;d[o++]=c;d[o++]=q.r*k;d[o++]=q.g*k;d[o++]=q.b*k;d[o++]=s[0];d[o++]=s[1];d[o++]=s[2];d[o]=s[3];return this.n++}
  link(a: number,b: number,c: number){if(this.t+3>this.i.length){const i=new Uint32Array(this.i.length*2);i.set(this.i);this.i=i}const i=this.i;i[this.t++]=a;i[this.t++]=b;i[this.t++]=c}
  tri(a: number[],b: number[],c: number[],ka=1,kb=1,kc=1,d?: number[],kd=1){
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=Math.sqrt(x*x+y*y+z*z)||1;x/=l;y/=l;z/=l;
    const i=this.v(a[0],a[1],a[2],x,y,z,ka);this.v(b[0],b[1],b[2],x,y,z,kb);this.v(c[0],c[1],c[2],x,y,z,kc);this.link(i,i+1,i+2);if(d){this.v(d[0],d[1],d[2],x,y,z,kd);this.link(i,i+2,i+3)}}
  quad(a: number[],b: number[],c: number[],d: number[],ka=1,kb=1,kc=1,kd=1){this.tri(a,b,c,ka,kb,kc,d,kd)}
  // A block standing on y. `foot`: how dark its base is. `under` closes it below.
  box(x: number,y: number,z: number,w: number,h: number,d: number,{ry=0,rx=0,rz=0,foot=.78,under=false}: {ry?:number;rx?:number;rz?:number;foot?:number;under?:boolean}={}){
    const t=rx||rz?new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).elements:null,C=Math.cos(ry),S=Math.sin(ry),c: number[][]=[];for(let i=0;i<8;i++){const a=(i&1?.5:-.5)*w,b=i&2?h:0,e=(i&4?.5:-.5)*d;c.push(t?[x+t[0]*a+t[4]*b+t[8]*e,y+t[1]*a+t[5]*b+t[9]*e,z+t[2]*a+t[6]*b+t[10]*e]:[x+C*a+S*e,y+b,z+C*e-S*a])}
    this.quad(c[5],c[1],c[3],c[7],foot,foot,1,1);this.quad(c[0],c[4],c[6],c[2],foot,foot,1,1);this.quad(c[4],c[5],c[7],c[6],foot,foot,1,1);this.quad(c[1],c[0],c[2],c[3],foot,foot,1,1);this.quad(c[6],c[7],c[3],c[2]);if(under)this.quad(c[0],c[1],c[5],c[4],.6,.6,.6,.6);return this}
  // Turned on a wheel: [radius, height] from the bottom up. `flute` cuts that many channels with sharp edges between them.
  turn(x: number,y: number,z: number,pts: number[][],n: number,flute=0){
    // Neighbouring rings share their light unless the outline turns sharply.
    const way=pts.slice(1).map(([r,h],i)=>{const a=h-pts[i][1],b=pts[i][0]-r,l=Math.hypot(a,b)||1;return[a/l,b/l]}),lit=(j: number,k: number)=>{const a=way[j],b=way[k];if(!b||a[0]*b[0]+a[1]*b[1]<.55)return a;const x=a[0]+b[0],y=a[1]+b[1],l=Math.hypot(x,y);return[x/l,y/l]};
    for(let j=1;j<pts.length;j++){const [r0,y0]=pts[j-1],[r1,y1]=pts[j],n0=lit(j-1,j-2),n1=lit(j-1,j);
      for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,g=(t: number,r: number,h: number)=>[x+Math.sin(t)*r,y+h,z+Math.cos(t)*r];
        if(flute){const m=(a+b)/2,q=1-flute,A=g(a,r0,y0),B=g(m,r0*q,y0),C=g(b,r0,y0),D=g(b,r1,y1),E=g(m,r1*q,y1),F=g(a,r1,y1);this.quad(A,B,E,F,1,.72,.72,1);this.quad(B,C,D,E,.72,1,1,.72);continue}
        const w=(t: number,r: number,h: number,q: number[])=>{const o=Math.sin(t),e=Math.cos(t);return this.v(x+o*r,y+h,z+e*r,o*q[0],q[1],e*q[0],1)};
        if(!i){w(0,r0,y0,n0);w(0,r1,y1,n1)}w(b,r0,y0,n0);const e=w(b,r1,y1,n1);if(r0>1e-4)this.link(e-3,e-1,e);if(r1>1e-4)this.link(e-3,e,e-2)}}
    return this}
  // A face of dressed blocks from a to b (seen with a on the left), with dark joints behind them.
  courses(a: XZ,b: XZ,y0: number,y1: number,w: number,h: number,c: number,k=1){
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,nx=-uz,nz=ux,p=(u: number,y: number,o: number)=>[a[0]+ux*u+nx*o,y,a[1]+uz*u+nz*o];
    this.use(c,.45*k);this.quad(p(0,y0,0),p(L,y0,0),p(L,y1,0),p(0,y1,0));if(LIGHT){this.use(c,k);this.quad(p(0,y0,.03),p(L,y0,.03),p(L,y1,.03),p(0,y1,.03),.7,.7);return this}
    const R=Math.max(1,Math.round((y1-y0)/h));h=(y1-y0)/R;for(let r=0;r<R;r++)for(let u=0;u<L-.05;){let e=u+w*own(.7,1.25);if(L-e<w*.4)e=L;const t=k*own(.8,1.1)*(.82+.18*(r+1)/R);this.use(c,t);const g=.025,y=y0+r*h;this.quad(p(u+g,y+g,.05),p(e-g,y+g,.05),p(e-g,y+h-g,.05),p(u+g,y+h-g,.05));u=e}
    return this}
  // The same for great blocks that are only seen from across the water: broad dark joints, worn edges that catch the light,
  // stains where rain runs down, and blocks that stand out or have sunk in. `cap` tells how high the wall is at u.
  ashlar(a: XZ,b: XZ,y0: number,y1: number,w: number,h: number,c: number,{k=1,cap,floor}: {k?:number;cap?:(u: number)=>number;floor?:(u: number)=>number}={}){
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,nx=-uz,nz=ux,p=(u: number,y: number,o: number)=>[a[0]+ux*u+nx*o,y,a[1]+uz*u+nz*o],R=Math.max(1,Math.round((y1-y0)/h));h=(y1-y0)/R;
    if(!cap){this.use(c,.34*k);this.quad(p(0,y0,0),p(L,y0,0),p(L,y1,0),p(0,y1,0))}
    const run=(u: number,y: number)=>.56+.72*noise(u*.42+a[0],y*.07+7)-.42*sstep(.50,.78,noise(u*1.3+3,y*.05));
    for(let r=0;r<R;r++)for(let u=0;u<L-.05;){let e=u+w*own(.68,1.3)*(!u&&r&1?.6:1);if(L-e<w*.4)e=L;const y=y0+r*h,m=(u+e)/2;
      if(cap&&y+h*.55>cap(m)||floor&&y+h<floor(m)){own();own();u=e;continue}
      const o=own(-.05,.13),t=k*own(.74,1.12)*(.80+.20*(r+1)/R),g=.02,q=.075,A=[p(u+g,y+g,0),p(e-g,y+g,0),p(e-g,y+h-g,0),p(u+g,y+h-g,0)],B=[p(u+q,y+q,.1+o),p(e-q,y+q,.1+o),p(e-q,y+h-q,.1+o),p(u+q,y+h-q,.1+o)];
      this.use(c,t);if(noise(m*.5+9,y*.6)>.62)this.c.lerp(hue(0x8f8a72),.45);const s=[run(u,y),run(e,y),run(e,y+h),run(u,y+h)];
      this.quad(B[0],B[1],B[2],B[3],s[0]*.92,s[1]*.92,s[2],s[3]);this.quad(B[3],B[2],A[2],A[3],s[3]*1.15,s[2]*1.15,s[2],s[3]);this.quad(A[0],A[1],B[1],B[0],.42,.42,.6,.6);this.quad(A[1],A[2],B[2],B[1],.6,.65,.9,.9);this.quad(A[3],A[0],B[0],B[3],.65,.6,.9,.9);
      // a caper bush or a mat of grass has rooted in the joint
      if(o<-.028)this.tuft(p(m,y+h,.12),nx,nz,own(.5,1.15));u=e}
    return this}
  // Leaves that hang from a joint in a wall, or stand up between two flagstones where nx and nz are 0.
  tuft(at: number[],nx: number,nz: number,s: number){if(LIGHT)return this;const hang=nx||nz;
    for(let i=0;i<7;i++){const a=i*2.4+at[0],r=s*(.55+.45*(i*.37%1)),dx=Math.cos(a),dz=Math.sin(a);this.use([0x5d7034,0x74854a,0x46592c][i%3],own(.7,1.1));
      const x=at[0]+dx*r*.55+nx*r*.45,y=at[1]+(hang?r*(.25-.12*i):r),z=at[2]+dz*r*.55+nz*r*.45,w=s*.17;this.tri([at[0]-dz*w-nx*.1,at[1],at[2]+dx*w-nz*.1],[at[0]+dz*w,at[1]+.03,at[2]-dx*w],[x,y,z],.55,.55,1.1);this.tri([at[0]+dz*w,at[1]+.03,at[2]-dx*w],[at[0]-dz*w-nx*.1,at[1],at[2]+dx*w-nz*.1],[x,y,z],.55,.55,1.1)}
    return this}
  // Paving of one stone: courses of uneven depth, flags of uneven length, joints that wander, corners rounded by feet, some
  // stones cracked across and some sunk. `long`: the courses run along x.
  paving(x0: number,x1: number,z0: number,z1: number,y: number,c: number,long=true){
    const [a0,a1,b0,b1]=long?[x0,x1,z0,z1]:[z0,z1,x0,x1],P=(a: number,b: number,h: number)=>long?[a,h,b]:[b,h,a],big=LIGHT?3.4:1;
    const way=(b: number,a: number)=>b<=b0+.01||b>=b1-.01?b:b+.10*(noise(a*.8,b*3)-.5)+.05*(noise(a*2.7,b)-.5);
    const flag=(Q: number[][],h: number,t: number)=>{let mx=0,mz=0;for(const q of Q){mx+=q[0]/Q.length;mz+=q[1]/Q.length}const I=(q: number[],d: number,e: number)=>{const l=Math.hypot(q[0]-mx,q[1]-mz)||1;return P(q[0]-(q[0]-mx)/l*d,q[1]-(q[1]-mz)/l*d,h+e)},n=Q.length;
      this.use(c,t);const T0=Q.map(q=>I(q,LIGHT?.02:.05,.01*(noise(q[0]*3,q[1]*3)-.5))),B0=Q.map(q=>I(q,.010,-.05)),k=Q.map(q=>.86+.28*noise(q[0]*1.7+5,q[1]*1.7));
      const face=(p: number[],q: number[],r: number[],s: number[]|undefined,i: number,j: number,l: number,m: number)=>long?this.tri(p,r,q,i,l,j):this.tri(p,q,r,i,j,l);
      for(let i=1;i<n-1;i++)face(T0[0],T0[i],T0[i+1],undefined,k[0],k[i],k[i+1],0);if(LIGHT)return;
      for(let i=0;i<n;i++){const j=(i+1)%n;face(T0[i],B0[i],B0[j],undefined,k[i],.42,.42,0);face(T0[i],B0[j],T0[j],undefined,k[i],.42,k[j],0)}};
    for(let b=b0;b<b1-.05;){let e=b+own(.75,1.45)*big;if(b1-e<.5)e=b1;
      for(let a=a0,s=0;a<a1-.05;){let f=a+own(.75,2.3)*big;if(a1-f<.6)f=a1;const t=f<a1?own(-.09,.09):0,h=y-(own()<.10?own(.02,.05):own(0,.014)),k=own(.86,1.06)*(.72+.52*noise(a*.22,b*.3+3)),Q=[[a,way(b,a)],[f,way(b,f)],[f+t,way(e,f+t)],[a+s,way(e,a+s)]];
        if(!LIGHT&&own()<.13){const u=own(.3,.7),v=u+own(-.25,.25),p=[Q[0][0]+(Q[1][0]-Q[0][0])*u,Q[0][1]+(Q[1][1]-Q[0][1])*u],q=[Q[3][0]+(Q[2][0]-Q[3][0])*v,Q[3][1]+(Q[2][1]-Q[3][1])*v];flag([Q[0],p,q,Q[3]],h,k);flag([p,Q[1],Q[2],q],h-.018,k*.96)}else flag(Q,h,k);
        if(own()<.035){const g=P(a,b,y-.05);this.tuft(g,0,0,own(.12,.24))}s=t;a=f}
      b=e}
    return this}
  // Pan tiles with a cover tile over every joint. The ridge runs along x, from x0 to x1. `gone(x, t)` leaves holes, t: how far up.
  tiles(x0: number,x1: number,d: number,rise: number,y: number,{c=0xa8664a,step=.5,row=.75,sides=[-1,1],top=1,gone}: {top?:number;c?:number;step?:number;row?:number;sides?:number[];gone?:(x: number,t: number,e: number)=>boolean}={}){
    const L=Math.hypot(d/2,rise),n=LIGHT?1:Math.max(2,Math.round((x1-x0)/step)),R=LIGHT?1:Math.max(1,Math.round(L*top/row)),nz=rise/L,ny=d/2/L,w=(x1-x0)/n;
    for(const e of sides){const p=(x: number,t: number,o: number)=>[x,y+rise*t+ny*o,e*(d/2*(1-t)+nz*o)],q=(A: number[],B: number[],C: number[],D: number[],a=1,b=1)=>e>0?this.quad(A,B,C,D,a,a,b,b):this.quad(B,A,D,C,a,a,b,b);
      for(let j=0;j<R;j++)for(let i=0;i<n;i++){const u=x0+i*w,s=j/R*top,t=(j+1)/R*top;if(gone?.(u+w/2,(s+t)/2,e))continue;const old=noise(u*.35+e*9,j*.8+x0);this.use(c,LIGHT?1:own(.80,1.10)*(.80+.36*old));if(old>.6)this.c.lerp(hue(0x8a6a50),(old-.6)*1.6);
        q(p(u,s,.07),p(u+w,s,.07),p(u+w,t,0),p(u,t,0),1,.72);if(LIGHT)continue;
        this.c.multiplyScalar(.96);const o=.14*w/step,h=.11;q(p(u-o,s,.05),p(u,s,h+.06),p(u,t,h-.01),p(u-o,t,0),.7,1);q(p(u,s,h+.06),p(u+o,s,.05),p(u+o,t,0),p(u,t,h-.01),1.05,1)}
      this.use(c,.35);if(!gone){q(p(x0,0,-.06),p(x1,0,-.06),p(x1,top,-.06),p(x0,top,-.06));q(p(x1,0,-.09),p(x0,0,-.09),p(x0,top,-.09),p(x1,top,-.09))}this.use(c,.6);if(!gone)q(p(x0,0,-.1),p(x1,0,-.1),p(x1,0,.07),p(x0,0,.07))}
    if(!gone&&top===1){this.use(c,.8);this.box((x0+x1)/2,y+rise-.04,0,x1-x0+.1,.22,.3)}return this}
  geometry(){const n=this.n,g=new T.BufferGeometry(),P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),A=new Float32Array(n*4),d=this.d;
    for(let i=0,o=0;i<n;i++){for(let k=0;k<3;k++)P[i*3+k]=d[o++];for(let k=0;k<3;k++)N[i*3+k]=d[o++];for(let k=0;k<3;k++)C[i*3+k]=d[o++];for(let k=0;k<4;k++)A[i*4+k]=d[o++]}
    for(const [k,a,s] of[['position',P,3],['normal',N,3],['color',C,3],['aMat',A,4]] as const)g.setAttribute(k,new T.BufferAttribute(a,s));g.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(this.i.subarray(0,this.t)):this.i.slice(0,this.t),1));g.computeBoundingSphere();return g}
}
const place=(still: Still,k: Timber | Cut,m: T.Matrix4,cell=.07)=>{if(k instanceof Cut){if(k.n)still.push([k.geometry(),m])}else if(k.g.length)still.push([LIGHT?simplify(k.done(),cell*COARSE):indexed(k.done()),m])};
const both=(still: Still,k: Timber,c: Cut,m: T.Matrix4,cell=.07)=>{place(still,k,m,cell);place(still,c,m)};
// A gable: a flat triangle at x, `half` wide to either side, facing `e`.
const gable=(c: Cut,x: number,half: number,y: number,rise: number,e: number)=>e>0?c.tri([x,y,half],[x,y,-half],[x,y+rise,0],.85,.85,1):c.tri([x,y,-half],[x,y,half],[x,y+rise,0],.85,.85,1);
// A Doric column: it swells a little on the way up, and carries a cushion and a square slab. `cut` breaks it off.
function doric(c: Cut,x: number,y: number,z: number,h: number,r: number,tone: number,k=1,cut=1,fine=false){
  const top=h-r*1.15,n=LIGHT?6:fine?20:12,R=LIGHT?1:fine?5:3,g=(t: number)=>r*(1-.24*t+.045*Math.sin(t*3.1416));c.use(tone,k);
  c.turn(x,y,z,Array.from({length:R+1},(_,j)=>{const t=j/R*cut;return[g(t),top*t]}),n,LIGHT?0:fine?.09:.12);
  if(cut<1){c.use(tone,k*1.05);c.turn(x,y,z,[[g(cut),top*cut],[g(cut)*.6,top*cut+.16],[0,top*cut+.05]],9);return}
  c.use(tone,k*.97);c.turn(x,y+top,z,[[r*.77,0],[r*.80,r*.08],[r*.84,r*.10],[r*1.22,r*.50],[r*1.24,r*.62]],LIGHT?6:fine?18:12);c.box(x,y+top+r*.62,z,r*2.62,r*.53,r*2.62,{foot:.8,under:true})
}
// A drum of a column on its side.
const drum=(c: Cut,x: number,y: number,z: number,ry: number,r: number,l: number)=>c.within(new T.Matrix4().makeRotationY(ry).multiply(new T.Matrix4().makeRotationX(1.5708)).setPosition(x,y+r,z),()=>{c.turn(0,0,0,[[r,-l/2],[r*.97,l/2]],LIGHT?8:16,LIGHT?0:.07);c.turn(0,0,0,[[0,-l/2],[r*.96,-l/2]],12);c.turn(0,0,0,[[r*.94,l/2],[0,l/2]],12)});
// ---------- walls of real blocks ----------
interface Hole{x:number;w:number;y0:number;y1:number;arch?:boolean;dark?:boolean}
const STONES=[0xcfb488,0xc6a97a,0xdac49a,0xb99c6f,0xd3bb90].map(c=>new T.Color(c)),BLACK=new T.Color(.035,.03,.026);
const tone=(k=1)=>STONES[own(0,5)|0].clone().multiplyScalar(k*own(1.0,1.32));
// Stone that was cut fine and laid tight, for a building that sailors should see from afar.
const FINE=new T.Color(0xdac7a2),dressed=(k=1)=>FINE.clone().multiplyScalar(k*own(1.06,1.24));
interface WallOptions{fine?:boolean;h?:number;s?:number;t?:number;z?:number;lean?:number;holes?:Hole[];odd?:number;stain?:number;floor?:number;k?:number;b?:number;out?:number;cap?:(x: number)=>number}
// It stands along x in the frame f and faces +z. Openings are left between the blocks and may end in an arch of wedge stones.
// odd: 0 or 1 lets the corner stones of two walls that meet take turns.
function wall(M: Masonry,f: T.Matrix4,L: number,y0: number,y1: number,{h=.62,s=1.5,t=.55,z=0,lean=0,holes=[],odd=-1,stain=.3,floor,k=1,b=.045,out=.02,cap,fine=false}: WallOptions={}){
  const hew=fine?dressed:tone;if(fine){b=.02;out=.005}
  if(LIGHT){h*=1.9;s*=2}M.m.copy(f);const R=Math.max(1,Math.round((y1-y0)/h));h=(y1-y0)/R;
  for(let r=0;r<R;r++){const y=y0+r*h,mid=y+h/2,zf=z-lean*(y-y0),half=L/2-lean*(y-y0),trim=odd>=0&&(r+odd)&1?t:0;let spans=[[-half+trim,half-trim]];
    for(const o of holes){const q=o.w/2;let w=mid>o.y0&&mid<o.y1?q:0;if(o.arch&&mid>=o.y1&&mid<o.y1+q)w=Math.sqrt(q*q-(mid-o.y1)**2);if(w)spans=spans.flatMap(([a,e])=>o.x-w>=e||o.x+w<=a?[[a,e]]:[[a,o.x-w],[o.x+w,e]].filter(([p,q])=>q-p>.06))}
    for(const [a,e] of spans)for(let u=a,first=true;u<e-.01;first=false){let v=u+s*own(.72,1.28)*(first&&r&1?.55:1);if(e-v<s*.38)v=e;
      if(cap&&y+h*.6>cap((u+v)/2)){u=v;continue}let vis=cap?41:32;if(u===a)vis|=1;if(v===e)vis|=2;if(r===R-1)vis|=8;
      M.slab(u,y,zf-t,v,y+h,zf,{vis,b,out,ero:fine?.004:.025,chip:fine?.25:1,tint:hew(k),stain,floor});u=v}}
  for(const o of holes){const zf=z-lean*((o.y0+o.y1)/2-y0),q=o.w/2;
    if(o.dark!==false)M.slab(o.x-q-.15,o.y0-.05,zf-t-.12,o.x+q+.15,o.y1+(o.arch?q:0)+.15,zf-t-.02,{vis:32,tint:BLACK,b:.01,out:0,stain:0,floor:-99});
    if(fine)for(const e of[-1,1]){M.slab(o.x+(e<0?-q-.26:q),o.y0,zf-.3,o.x+(e<0?-q:q+.26),o.y1,zf+.10,{b:.02,out:.004,tint:dressed(k*1.12),stain:.15});M.slab(o.x+(e<0?-q-.34:q-.02),o.y1-.16,zf-.3,o.x+(e<0?-q+.02:q+.34),o.y1,zf+.16,{b:.02,out:.004,tint:dressed(k*1.15),stain:.15})}
    if(o.arch)vault(M,o.x,o.y1,q,zf,t,k*(fine?1.12:1),fine);else M.slab(o.x-q-.3,o.y1,zf-t,o.x+q+.3,o.y1+.38,zf+.07,{tint:tone(k*1.1),stain});
    if(o.y0>y0+.5)M.slab(o.x-q-.22,o.y0-.2,zf-.3,o.x+q+.22,o.y0,zf+.14,{tint:tone(k*1.1),stain})}
}
// The wedge stones of an arch, with a taller one at the crown.
function vault(M: Masonry,x: number,y: number,r: number,z: number,t: number,k=1,fine=false){
  let n=Math.max(5,Math.round(3.14*r/(LIGHT?.8:.58)));n+=1-n%2;const d=Math.min(.6,.24+r*.2);
  for(let i=0;i<n;i++){const a=i/n*3.1416,b=(i+1)/n*3.1416,key=i===n>>1;M.hexa([0,1,2,3,4,5,6,7].map(q=>{const w=q&1?a:b,e=q&2?r+d*(key?1.35:1):r;return[x+Math.cos(w)*e,y+Math.sin(w)*e,q&4?z+(key?.13:.07)+(fine?.05:0):z-t]}),{vis:44,tint:(fine?dressed:tone)(k*1.1),b:fine?.018:.035,out:fine?.004:.015,stain:.25})}
}
// Projecting courses round a building with n sides, `r` from the middle to each side.
function cornice(M: Masonry,f: T.Matrix4,n: number,r: number,y: number,list: [out:number,h:number][],teeth=0,k=1.12,fine=false){
  const hew=fine?dressed:tone;
  for(const [out,h] of list){const w=2*(r+out)*Math.tan(Math.PI/n);
    for(let i=0;i<n;i++){M.m.copy(over(f,0,0,0,i/n*6.2832));const side=n===4&&i&1?w/2-.7:w/2,s=Math.max(1,Math.round(2*side/(LIGHT?3:2)));for(let j=0;j<s;j++)M.slab(-side+j*2*side/s,y,r+out-.7-out,-side+(j+1)*2*side/s,y+h,r+out,{vis:44|(j?0:1)|(j<s-1?0:2),b:fine?.02:.03,out:fine?.004:.012,tint:hew(k),stain:fine?.2:.35})}
    y+=h}
  if(teeth&&!LIGHT)for(let i=0;i<n;i++){M.m.copy(over(f,0,0,0,i/n*6.2832));const w=2*r*Math.tan(Math.PI/n),m=Math.round(w/teeth),top=y-list.at(-1)![1];for(let j=0;j<m;j++){const u=-w/2+(j+.5)*w/m;M.slab(u-.13,top-.3,r,u+.13,top,r+list.at(-1)![0]*.8,{vis:39,b:.02,out:.01,tint:hew(k),stain:.2})}}
  return y
}
const around=(M: Masonry,f: T.Matrix4,n: number,r: number,y0: number,y1: number,o: WallOptions&{open?:(i: number)=>Hole[]}={})=>{const w=2*r*Math.tan(Math.PI/n);for(let i=0;i<n;i++)wall(M,over(f,0,0,0,i/n*6.2832),w,y0,y1,{...o,z:r,odd:n===4?i&1:-1,holes:o.open?.(i)||[]})};

// ---------- statues ----------
// Two figures, 1.9 m tall: a bearded god who raises his right hand, and a robed goddess with a spear hand. Each is a handful of
// limbs, drawn as rings along a line, [x, y, z, wide, deep], with cloth in pleats over them.
const cast=new Map<string,T.BufferGeometry>();
function figure(kind: 'god'|'robed',fine=false): T.BufferGeometry{
  const key=kind+fine,had=cast.get(key);if(had)return had.clone();
  const P: number[]=[],I: number[]=[],q=LIGHT?.5:fine?1.4:.6,d=V(),u=V(),w=V();
  const limb=(rings: number[][],n: number,fold?: (a: number,t: number)=>number)=>{
    n=Math.max(5,Math.round(n*q));let R=rings;if(!LIGHT&&rings.length>2){const s=fine?3:2;R=[];for(let i=0;i<rings.length-1;i++)for(let j=0;j<s;j++){const t=j/s,a=rings[Math.max(0,i-1)],b=rings[i],c=rings[i+1],e=rings[Math.min(rings.length-1,i+2)];R.push(b.map((_,k)=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-e[k])*t*t+(3*b[k]-a[k]-3*c[k]+e[k])*t*t*t)))}R.push(rings.at(-1)!)}
    // The rings are laid out from the axis that the line follows least.
    const most=[0,0,0];R.forEach((r,j)=>{if(j){const o=R[j-1],l=Math.hypot(r[0]-o[0],r[1]-o[1],r[2]-o[2])||1;for(let k=0;k<3;k++)most[k]=Math.max(most[k],Math.abs(r[k]-o[k])/l)}});const axis=most[2]<.9?2:most[0]<most[1]?0:1;
    const at=P.length/3;R.forEach(([x,y,z,a,b],j)=>{const o=R[Math.max(0,j-1)],e=R[Math.min(R.length-1,j+1)];d.set(e[0]-o[0],e[1]-o[1],e[2]-o[2]).normalize();u.set(0,0,0).setComponent(axis,1);w.crossVectors(d,u).normalize();u.crossVectors(w,d);
      for(let i=0;i<n;i++){const t=i/n*6.2832,k=1+(fold?.(t,j/(R.length-1))||0),A=Math.cos(t)*Math.max(.001,a)*k,B=Math.sin(t)*Math.max(.001,b)*k;P.push(x+w.x*A+u.x*B,y+w.y*A+u.y*B,z+w.z*A+u.z*B)}
      if(j)for(let i=0;i<n;i++){const g=at+(j-1)*n+i,h=at+(j-1)*n+(i+1)%n;I.push(g,g+n,h,h,g+n,h+n)}})};
  const head=()=>{limb([[0,1.46,0,.085,.075],[0,1.56,.0,.058,.058],[0,1.66,.012,.052,.056]],8);limb([[0,1.615,.055,.012,.015],[0,1.645,.05,.045,.052],[0,1.70,.03,.070,.082],[0,1.755,.018,.078,.094],[0,1.81,.008,.076,.090],[0,1.855,0,.05,.06],[0,1.87,0,.004,.004]],10);limb([[0,1.79,.098,.008,.006],[0,1.75,.108,.012,.013],[0,1.727,.112,.018,.018],[0,1.715,.10,.012,.01]],6);
    limb([[0,1.63,-.03,.055,.03],[0,1.70,-.03,.088,.075],[0,1.77,-.022,.097,.092],[0,1.83,-.016,.092,.098],[0,1.875,-.008,.062,.07],[0,1.89,0,.004,.004]],14,(a,t)=>.05*Math.sin(a*7+t*9))};
  if(kind==='god'){
    limb([[0,.92,0,.135,.10],[0,1.02,0,.145,.105],[0,1.14,.005,.150,.105],[0,1.27,.012,.185,.128],[0,1.38,.01,.215,.138],[0,1.46,0,.205,.115],[0,1.52,-.01,.12,.08],[0,1.55,-.01,.04,.04]],14);
    for(const e of[-1,1])limb([[e*.09,1.315,.085,.03,.01],[e*.09,1.345,.092,.080,.040],[e*.092,1.40,.088,.098,.046],[e*.10,1.47,.055,.085,.035],[e*.11,1.50,.03,.04,.02]],7);
    limb([[.09,.98,0,.095,.10],[.105,.78,.03,.090,.095],[.12,.55,.05,.062,.066],[.12,.42,.02,.066,.074],[.115,.22,0,.050,.054],[.11,.07,-.01,.040,.046]],9);limb([[.11,.05,-.06,.03,.03],[.115,.045,.02,.045,.045],[.125,.03,.12,.045,.028],[.128,.025,.17,.02,.015]],7);
    limb([[-.09,.98,0,.095,.10],[-.13,.77,.07,.090,.095],[-.16,.55,.13,.062,.066],[-.175,.42,.08,.066,.074],[-.19,.22,.01,.050,.054],[-.2,.08,-.03,.040,.046]],9);limb([[-.2,.05,-.07,.03,.03],[-.21,.045,.01,.045,.045],[-.23,.03,.11,.045,.028],[-.235,.025,.16,.02,.015]],7);
    limb([[.13,1.46,-.01,.07,.08],[.22,1.49,0,.085,.085],[.33,1.555,.015,.070,.074],[.45,1.63,.03,.058,.060],[.465,1.74,.045,.060,.060],[.46,1.88,.06,.044,.044],[.46,1.97,.07,.036,.040],[.46,2.02,.08,.050,.055],[.46,2.08,.085,.035,.045],[.46,2.10,.085,.004,.004]],9);
    limb([[-.13,1.46,-.01,.07,.08],[-.22,1.48,0,.085,.085],[-.29,1.36,-.01,.072,.074],[-.35,1.22,-.03,.056,.058],[-.33,1.17,.06,.058,.056],[-.28,1.09,.17,.042,.040],[-.26,1.05,.23,.045,.045],[-.25,1.03,.28,.02,.02]],9);
    limb([[0,1.16,0,.158,.112],[0,1.11,0,.172,.126],[0,1.08,0,.168,.122],[0,.98,0,.195,.150],[0,.80,.01,.235,.185],[0,.60,.02,.270,.225]],26,(a,t)=>.075*t*Math.sin(a*13));limb([[0,1.145,0,.168,.122],[0,1.125,0,.180,.132],[0,1.10,0,.168,.122]],14);
    // the cloak, over the shoulders and down his back
    limb([[.17,1.50,-.03,.05,.05],[.09,1.52,.08,.045,.05],[-.06,1.50,.11,.05,.05],[-.18,1.51,.05,.06,.055],[-.24,1.50,-.05,.05,.05]],8);
    limb([[-.02,1.53,-.10,.16,.03],[-.05,1.35,-.155,.215,.035],[-.07,1.05,-.17,.215,.04],[-.09,.75,-.19,.235,.045],[-.10,.48,-.20,.25,.05],[-.10,.46,-.20,.1,.02]],22,(a,t)=>(.10+.25*t)*Math.sin(a*9)*Math.abs(Math.sin(a)));
    limb([[-.31,1.16,.10,.05,.06],[-.33,1.0,.10,.06,.075],[-.33,.75,.09,.065,.09],[-.32,.55,.08,.07,.10]],14,a=>.14*Math.sin(a*7));
    head();limb([[0,1.525,.115,.008,.01],[0,1.57,.108,.040,.036],[0,1.63,.092,.066,.052],[0,1.685,.070,.080,.062],[0,1.725,.050,.080,.055],[0,1.75,.03,.07,.04]],10,(a,t)=>.08*Math.sin(a*6+t*8))
  }else{
    limb([[0,.0,0,.27,.215],[0,.03,0,.27,.215],[.0,.35,.01,.225,.18],[-.01,.70,.015,.195,.155],[0,.95,0,.170,.135],[0,1.08,0,.148,.112]],28,(a,t)=>.085*(1-t*.85)*Math.sin(a*14+t*2)+.05*(1-t)*Math.sin(a*5));
    limb([[0,.95,0,.17,.13],[0,1.08,0,.155,.12],[0,1.13,0,.140,.105],[0,1.25,.008,.160,.120],[0,1.37,.012,.178,.128],[0,1.46,0,.165,.095],[0,1.53,-.01,.09,.06]],16,(a,t)=>.03*Math.sin(a*11)*(1-t));for(const e of[-1,1])limb([[e*.075,1.31,.10,.01,.01],[e*.075,1.345,.115,.055,.045],[e*.075,1.40,.10,.055,.04],[e*.075,1.45,.06,.03,.02]],7);
    limb([[.11,1.45,-.01,.06,.065],[.185,1.47,0,.065,.066],[.28,1.43,.03,.056,.058],[.38,1.42,.08,.046,.048],[.42,1.54,.11,.046,.046],[.44,1.66,.14,.032,.034],[.445,1.72,.15,.038,.042],[.445,1.77,.155,.004,.004]],9);
    limb([[-.11,1.45,-.01,.06,.065],[-.185,1.46,0,.065,.066],[-.24,1.33,-.01,.056,.058],[-.27,1.2,-.02,.046,.048],[-.24,1.13,.10,.044,.044],[-.2,1.08,.2,.034,.034],[-.19,1.07,.25,.03,.03],[-.19,1.07,.28,.004,.004]],9);
    // the mantle, from the left shoulder round to the right hip
    limb([[-.17,1.51,-.02,.055,.07],[-.10,1.42,.10,.07,.045],[.02,1.27,.135,.085,.045],[.14,1.12,.09,.085,.05],[.17,1.02,-.02,.07,.06],[.08,1.08,-.13,.09,.045],[-.08,1.28,-.13,.09,.045],[-.17,1.46,-.07,.06,.05]],12,a=>.13*Math.sin(a*5));
    limb([[0,1.10,.01,.19,.15],[0,1.0,.01,.215,.17],[-.01,.80,.01,.232,.185],[-.04,.62,.01,.225,.18]],22,(a,t)=>.05*Math.sin(a*9+t*3));limb([[-.29,1.14,.06,.045,.06],[-.31,.95,.06,.055,.075],[-.31,.7,.05,.06,.085]],12,a=>.15*Math.sin(a*6));
    head();limb([[0,1.76,-.10,.03,.02],[0,1.75,-.13,.05,.05],[0,1.74,-.165,.035,.03],[0,1.74,-.18,.004,.004]],8)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();cast.set(key,g);return g.clone()
}
// Bronze goes green where the rain runs, and marble greys in its folds.
const patina=(k: Timber,amount=.75)=>paint(k,(c,x,y,z)=>{const n=noise(x*2.3+z*1.7,y*.8);c.lerp(hue(0x4f7a68),amount*Math.max(0,Math.min(1,(n-.32)*2.6)))});

// ---------- the lighthouse ----------
// Three storeys, as at Alexandria: a square one with a stair up to its door, one with eight sides and a round one, which carries
// a ring of columns and the fire.
const LIGHTHOUSE=[-107,-96,.3] as const;
function lighthouse(M: Masonry,still: Still){
  const [x,z,ry]=LIGHTHOUSE,g=height(x,z),f=at(x,g,z,ry),k=new Timber(),c=new Cut();
  // the foot: three broad steps on the rock
  around(M,f,4,5.0,-3,.45,{h:.7,s:1.9,k:.95,t:.9});around(M,f,4,4.62,.45,.95,{h:.5,s:2,fine:true,t:.9});around(M,f,4,4.34,.95,1.45,{h:.5,s:2,fine:true,t:.9});
  // The first storey leans in a little. Its field is smooth, its corners are strong pale blocks, long and short in turn, and it has
  // framed windows on two floors and an open gallery of arches under the cornice.
  const lean=.035,R=3.98,win=(u: number,y: number,w: number,h: number): Hole=>({x:u,w,y0:y,y1:y+h,arch:true});
  around(M,f,4,R,1.45,16.6,{h:.72,s:1.9,lean,k:1.1,fine:true,open:i=>[...(i===0?[win(0,4.9,1.5,1.9)]:i===2?[win(0,3.6,1.1,1.6)]:[win(-1.3,4.5,.9,1.5),win(1.3,4.5,.9,1.5)]),win(-1.25,9.3,.95,1.5),win(1.25,9.3,.95,1.5),...[-2.02,-.68,.68,2.02].map(u=>win(u,13.35,.86,1.35))]});
  {const n=LIGHT?8:16,h=15.1/n;for(let i=0;i<4;i++){M.m.copy(over(f,0,0,0,i*1.5708));for(let j=0;j<n;j++)for(const e of[-1,1]){const y=1.45+j*h,z=R+.13-lean*(y-1.45),w=j&1?1.30:.80,o=z-.01,g=(j+i)&1?.45:0;M.slab(e<0?-o:o-w,y+.02,z-.5,e<0?-o+w:o,y+h-.02,z,{vis:44|(e<0?2:1)|(g?(e<0?1:2):0),b:.035,out:.008,chip:.4,tint:dressed(1.32),stain:.2})}}}
  cornice(M,f,4,R-.20,8.0,[[.18,.16],[.36,.24]],0,1.3,true);cornice(M,f,4,R-.34,12.55,[[.16,.14],[.32,.22]],0,1.3,true);
  let y=cornice(M,f,4,R-.54,16.4,[[.35,.35],[.74,.30],[1.22,.36]],.62,1.32,true);
  // a parapet, and a bronze triton at each corner
  around(M,f,4,4.25,y,y+.85,{h:.85,s:1.3,t:.4,k:1.12,fine:true});cornice(M,f,4,4.0,y+.85,[[.32,.14]],0,1.3,true);
  for(let i=0;i<4;i++){const a=i*1.5708+.7854,q=5.45;k.add(figure('god'),{p:[Math.sin(a)*q,y+1.15,Math.cos(a)*q],r:[0,a,0],s:1.45,...BRONZE});patina(k);c.use(0xf4e6c4);c.box(Math.sin(a)*q,y-.1,Math.cos(a)*q,1.25,1.3,1.25,{ry:a});k.tube([[Math.sin(a)*q+Math.cos(a)*.66,y+4.15,Math.cos(a)*q-Math.sin(a)*.66],[Math.sin(a)*(q+.4)+Math.cos(a)*.5,y+4.35,Math.cos(a)*(q+.4)-Math.sin(a)*.5],[Math.sin(a)*(q+.95)+Math.cos(a)*.4,y+4.8,Math.cos(a)*(q+.95)-Math.sin(a)*.4]],.05,BRONZE,8)}
  // the second storey: eight sides, a pale pilaster on every corner
  const e8=y;around(M,f,8,2.72,y,y+9.4,{h:.70,s:2.2,lean:.02,k:1.14,fine:true,open:i=>i&1?[win(0,e8+5.9,.7,1.3)]:[win(0,e8+2.0,.95,1.9),win(0,e8+6.0,.8,1.3)]});
  for(let i=0;i<8;i++){M.m.copy(over(f,0,0,0,(i+.5)/8*6.2832));for(let j=0;j<6;j++){const Y=y+j*1.53,z=2.99-.02*(Y-y);M.slab(-.24,Y+.015,z-.4,.24,Y+1.515,z+.05,{vis:35,b:.025,out:.004,chip:.4,tint:dressed(1.34),stain:.2})}}
  y=cornice(M,f,8,2.50,y+9.2,[[.3,.3],[.56,.24],[.90,.32]],.46,1.32,true);around(M,f,8,2.95,y,y+.7,{h:.7,s:1.3,t:.32,k:1.15,fine:true});cornice(M,f,8,2.72,y+.7,[[.30,.12]],0,1.3,true);
  // the third: round, with half columns against it, and the open ring of columns round the fire
  around(M,f,14,1.72,y,y+4.2,{h:.7,s:1.3,k:1.16,fine:true,open:i=>i%7===0?[win(0,y+.9,.55,1.7)]:[]});for(let i=0;i<14;i+=2){const a=(i+.5)/14*6.2832+.2244;if(i%7)doric(c,Math.sin(a)*1.80,y,Math.cos(a)*1.80,4.2,.2,0xfff4da)}y=cornice(M,f,14,1.70,y+4.2,[[.22,.24],[.52,.28]],0,1.32,true);
  M.m.copy(f);M.drum(2.1,2.1,.1,{p:[0,y-.04,0],rows:1,seg:14,tint:dressed(1)});
  for(let i=0;i<8;i++){const a=(i+.5)/8*6.2832;doric(c,Math.sin(a)*1.72,y,Math.cos(a)*1.72,2.9,.2,0xfff4da)}
  y=cornice(M,f,14,1.62,y+2.9,[[.32,.3],[.42,.2],[.70,.24]],0,1.32,true);
  // the bronze bowl and what burns in it
  c.use(BRONZE.c,1,{m:.8,ro:.45,w:.3});c.turn(0,y-.2,0,[[.5,0],[.32,.35],[.42,.6],[1.15,1.05],[1.55,1.55],[1.62,1.72],[1.5,1.72],[1.05,1.2],[0,1.0]],LIGHT?9:22);
  for(let i=0;i<16;i++){const a=i*2.4,r=1.15*Math.sqrt((i+.5)/16);k.ball(.34,{p:[Math.sin(a)*r,y+1.25+.3*(1-r),Math.cos(a)*r],s:[1.2,.7,1],...EMBER,e:i%3?2.6:.7,c:i%3?0xff6a20:0x3a1c10},7)}
  for(let i=0;i<9;i++){const a=i*.7;k.bar([Math.sin(a)*1.15,y+1.15,Math.cos(a)*1.15],[Math.sin(a+2.6)*.35,y+2.1+.3*(i%3),Math.cos(a+2.6)*.35],.10,wood(0x2a1a10),6)}
  // The stair climbs along the side of the village to the door. Two arches carry it, and a wall guards its edge.
  {const n=14,top=4.75,s0=over(f,0,0,R+.1,0),x1=.95,w=.56;for(let i=0;i<n;i++){const u=x1+.75+i*w,h=top*(1-i/n);M.m.copy(s0);M.slab(u,h-.42,0,u+w+.02,h,1.75,{vis:42|16,b:.03,out:.01,tint:tone(1.15),stain:.2});M.slab(u,h-.1,1.75,u+w+.02,h+.62,2.05,{b:.03,tint:tone(1.1),stain:.3})}
   M.m.copy(s0);M.slab(-1.35,top-.45,0,x1+.8,top,2.05,{tint:tone(1.15),b:.04});M.slab(-1.35,top-.1,1.78,x1+.8,top+.75,2.05,{tint:tone(1.1),b:.04});M.slab(-1.62,top-.45,0,-1.33,top+.75,2.05,{tint:tone(1.1),b:.04});
   {const cap=(u: number)=>Math.min(top-.3,top*(1-(u-x1-.75)/w/n)-.05),y0=-3.35,h=.4;wall(M,over(s0,3.9,0,0),11,y0,top-.3,{z:1.98,t:.6,k:1.05,h,s:1.1,cap:u=>cap(u+3.9),holes:[{x:-3.9,w:2.1,y0,y1:2.0,arch:true},{x:-.9,w:1.9,y0,y1:.7,arch:true}]});wall(M,over(s0,6.8,0,0,Math.PI),5.2,y0,3,{z:0,t:.5,h,s:1.1,cap:u=>cap(6.8-u)})}
   M.m.copy(s0);M.slab(9.2,-1.2,0,9.6,.9,2.05,{tint:tone(1.1)});
   k.box(1.35,1.85,.1,{p:[0,5.75,R-.62],...wood(DARK)});for(let i=0;i<4;i++)k.box(.3,1.8,.06,{p:[-.5+i*.33,5.75,R-.55],...wood(i&1?WOOD:PALE)})}
  // people left jars, wood and a cart track of ash at the foot
  for(let i=0;i<7;i++)k.bar([-5.6-(i%3)*.05,1.2+Math.floor(i/4)*.36-1.0,-1.6+(i%4)*.38+(i>3?.19:0)],[-8.0,1.2+Math.floor(i/4)*.36-1.1,-1.5+(i%4)*.38+(i>3?.19:0)],.17,wood([DARK,WOOD][i&1]),7);
  both(still,k,c,f,.12);
  solid({x,z,hx:3.5,hz:3.5,ry});OBST.push({x,z,r:4.4});
  COL.push({stone:true,x,z,r:4.1,y0:g-1,y1:g+17},{stone:true,x,z,r:2.8,y0:g+16,y1:g+28},{stone:true,x,z,r:1.9,y0:g+27,y1:g+36})
}

// ---------- the harbour ----------
// One beacon keeps its fire basket and flag. It stays low, because you shoot over it at the gate. Across from it stands a
// colossus of the sun god with a burning torch.
function beacon(M: Masonry,still: Still,[x,z]: XZ,ry: number,colossus: boolean){
  const g=height(x,z),f=at(x,g,z,ry),k=new Timber(),c=new Cut();let y=3.18;
  if(colossus){around(M,f,8,3.3,-4.2,-.3,{h:.75,s:1.7,stain:.6,floor:0,k:.95});around(M,f,8,2.6,-.3,2.5,{h:.62,s:1.4,k:1.1});y=cornice(M,f,8,2.45,2.5,[[.25,.25],[.5,.28]],.5);M.m.copy(f);M.drum(1.7,1.5,.7,{p:[0,y-.02,0],rows:2,seg:20,tint:tone(1.15)});y+=.66;
    const s=4.5,turn=-.75-ry,m=new T.Matrix4().makeRotationY(turn);k.add(figure('god',true),{p:[0,y,0],r:[0,turn,0],s,...BRONZE,ro:.36});patina(k,.6);
    const p=(a: number,b: number,d: number)=>{const v=V(a*s,b*s,d*s).applyMatrix4(m);return[v.x,v.y+y,v.z]};
    k.bar(p(.46,1.86,.08),p(.46,2.22,.10),.16,{...BRONZE,r2:.22},9);k.cyl(.55,.24,.55,{p:p(.46,2.27,.10),...BRONZE},14);k.ball(.42,{p:p(.46,2.32,.10),...EMBER},9);
    // his crown of rays, gilded
    for(let i=0;i<9;i++){const a=(i/8-.5)*3.6;k.add(new T.ConeGeometry(.09,1.35,5),{p:p(Math.sin(a)*.215,1.80+Math.cos(a)*.215,.0),r:[0,turn,0],...BRONZE,c:0xe0b04a,ro:.3});const q=k.g.at(-1)!,o=p(Math.sin(a)*.215,1.80+Math.cos(a)*.215,0);q.applyMatrix4(new T.Matrix4().makeTranslation(-o[0],-o[1],-o[2]).premultiply(new T.Matrix4().makeRotationAxis(V(0,0,1).applyMatrix4(m),-a)).premultiply(new T.Matrix4().makeTranslation(o[0],o[1],o[2])))}}
  else{around(M,f,10,2.35,-4.2,-.5,{h:.7,s:1.5,stain:.6,floor:0,k:.95});around(M,f,10,1.82,-.5,2.7,{h:.53,s:1.2,k:1.1});y=cornice(M,f,10,1.7,2.7,[[.2,.22],[.38,.24]],.4);M.m.copy(f);M.drum(1.9,1.9,.08,{p:[0,y-.06,0],rows:1,seg:12,tint:tone(1)});
    k.bar([0,y-.1,0],[0,y+.7,0],.09,IRONS,7);c.use(IRONS.c,1,IRONS);c.turn(0,y+.6,0,[[.12,0],[.34,.12],[.56,.5],[.5,.5],[.3,.18]],LIGHT?7:14);k.ball(.42,{p:[0,y+1.05,0],s:[1,.7,1],...EMBER},10);for(let i=0;i<5;i++)k.bar([Math.sin(i*1.3)*.4,y+1,Math.cos(i*1.3)*.4],[Math.sin(i*1.3+2)*.2,y+1.6,Math.cos(i*1.3+2)*.2],.05,wood(0x2a1a10),5);
    k.bar([1.2,y-.2,1.2],[1.2,y+4.2,1.2],.06,wood(WOOD),8);k.ball(.09,{p:[1.2,y+4.25,1.2],...BRONZE},8);pennant(k,[1.2,y+4.1,1.2],{l:2.7,w:.85,c:0x9c2f24})}
  // rings for the ropes
  if(!LIGHT)for(let i=0;i<4;i++){const a=i*1.5708+.4,r=colossus?2.66:1.9;k.tor(.2,.035,{p:[Math.sin(a)*r,.6,Math.cos(a)*r],r:[0,a,0],...IRONS},14)}
  both(still,k,c,f,.12);solid({x,z,hx:2,hz:2,ry});COL.push({stone:true,x,z,r:1.95,y0:g-3,y1:g+3.6})
}
// A jar with few faces, for the stacks.
const jar=(c: Cut,x: number,y: number,z: number,s: number,tip=0)=>{c.use([0xb0603a,0xa85a38,0xbf7a4a,0x9c5534][own(0,4)|0],own(.8,1.1),{w:.02,ro:.85});const p=[[0,0],[.15,.33],[.188,.56],[.14,.73],[.06,.82],[.055,.93],[.08,.95]].map(([r,h])=>[r*s,h*s]);
  c.within(new T.Matrix4().makeRotationFromEuler(new T.Euler(tip,own(0,6.28),0,'YXZ')).setPosition(x,y,z),()=>{c.turn(0,0,0,p,LIGHT?5:8);if(!LIGHT)for(const e of[-1,1])c.box(e*.115*s,.72*s,0,.03*s,.2*s,.05*s,{rz:e*.45})})};
// The boats at the quay, at the pier and at anchor: where they lie, half their length, and the colours of hull, band and sail.
// boats.ts lets them rise and fall, and finds them by their places.
export const MOORED: [x:number,z:number,ry:number,l:number,hull:number,band:number,sail:number][]=[[129.0,-98.2,3.05,6.2,0x6f4b30,0x2f5a6a,0xd9c8a5],[137.2,-99.6,.08,7,0x7a5334,0x9c3a26,0xe3d6ba],[154,-93.3,1.5708,8.2,0x5b3d29,0x9c7f48,0xc9a27a],[166,-107,-.7,6,0x6a4a34,0x4d6a45,0xd9c8a5]];
// A merchant boat at its moorings. Its sail is furled along the yard. l: half its length.
function trader(still: Still,x: number,z: number,ry: number,l: number,hullC: number,band: number,sailC: number){
  const k=new Timber(),c=new Cut(),b=l*.31,deck=.62+l*.03,rail=deck+.55,deep=1,sheer=l*.17,wide=(u: number)=>b*Math.sqrt(Math.max(0,1-Math.abs(u)**2.7)),up=(u: number)=>rail+sheer*Math.abs(u)**3.2*(u<0?1.25:1),flatC=(q: number)=>({c:q,m:0,ro:.85,w:.02});
  for(const e of[-1,1]){k.add(sheet((u,v)=>{const s=u*2-1,h=-deep*(1-.7*s**4)+(up(s)+deep*(1-.7*s**4))*v;return[e*wide(s)*(.1+.9*Math.sin(Math.min(1,v*1.25)*1.5708)**.7),h,s*l*(1+.05*v)]},18,16,e>0),flatC(0xffffff));
    paint(k,(q,_x,y,w)=>{const u=w/l,s=(y-sheer*.75*Math.abs(u)**3.2)/.26,i=Math.floor(s),bandy=s*.26>rail-.55&&s*.26<rail-.2;q.copy(hue(bandy?band:hullC)).multiplyScalar((s-i<.34?.55:1)*(.72+.5*noise(w*1.1,i*2.7)));if(y<.16)q.lerp(hue(0x2c3a2a),.6)});
    k.add(sheet((u,v)=>{const s=u*2-1;return[e*Math.max(0,wide(s)-.09),deck-.1+(up(s)-deck+.1)*v,s*l]},14,1,e<0),flatC(PALE));
    k.tube(Array.from({length:13},(_,i)=>{const s=i/6-1;return[e*(wide(s)+.03),up(s),s*l*1.05]}),.075,wood(DARK),18);
    k.bar([e*(b*.72),rail+.5,-l*.80],[e*(b*1.02),-.7,-l*1.0],.06,wood(WOOD),6);k.box(.07,1.1,.42,{p:[e*(b*1.0),-.35,-l*.985],r:[.35,0,e*.2],...wood(PALE)})}
  k.add(sheet((u,v)=>{const s=(u*2-1)*.97;return[(v*2-1)*wide(s)*.97,deck,s*l]},14,8,false),flatC(0xa48660));paint(k,(q,a,_y,w)=>{const i=Math.floor(a/.26);q.multiplyScalar(((a/.26-i)<.14?.45:1)*(.7+.5*noise(i*3.7,w*.7)))});
  k.tube([[0,-.8,l*.93],[0,.8,l*1.03],[0,up(1)+.7,l*1.10]],.13,wood(DARK),10);k.tube([[0,-.8,-l*.93],[0,1,-l*1.04],[0,up(-1)+.7,-l*1.12],[0,up(-1)+1.7,-l*1.02],[0,up(-1)+1.75,-l*.90],[0,up(-1)+1.35,-l*.88]],.13,{c:0xb98a3e,m:.4,ro:.5,w:.3},20);
  // cabin, hatch and cargo
  k.box(b*1.15,1.15,l*.3,{p:[0,deck+.55,-l*.62],...wood(PALE)});k.box(b*1.35,.1,l*.36,{p:[0,deck+1.17,-l*.62],...wood(WOOD)});k.box(b*.4,.8,.05,{p:[0,deck+.45,-l*.465],...flatC(0x1c120b)});
  k.box(b*.95,.2,l*.3,{p:[0,deck+.08,l*.42],...wood(DARK)});k.box(b*.8,.06,l*.25,{p:[0,deck+.17,l*.42],...flatC(0x140d08)});for(let i=0;i<9;i++)jar(c,-b*.3+(i%3)*b*.3,deck-.1,l*.34+Math.floor(i/3)*l*.08,.95);
  crate(k,.8,.5,.6,[b*.4,deck+.25,-l*.2],.3,1);coil(k,[-b*.5,deck,-l*.15],[-b*.5,deck+.18,-l*.15],.3,.04,4);
  // the mast, the yard with its sail rolled up on it, and the ropes
  const H=l*1.45,yy=deck+H*.80,Y=l*.78,m=l*.10;k.bar([0,deck-.3,m],[0,deck+H,m-.1],.15,wood(PALE,{r2:.08}),10);
  const sag=(u: number)=>yy-.5*Math.abs(u)**2+.12*Math.sin(u*2),q=(u: number)=>[u*Y,sag(u)+.0,m+.22];k.tube([q(-1),q(-.5),q(0),q(.5),q(1)],.075,wood(WOOD),16);
  k.add(sheet((u,v)=>{const s=u*1.86-.93,a=v*6.2832,r=(.20+.05*Math.sin(s*21)+.035*Math.sin(s*47+a*2))*(1-.45*Math.abs(s)**3),o=q(s);return[o[0],o[1]-.26+Math.cos(a)*r*1.25,o[2]+.06+Math.sin(a)*r]},32,7,true),{c:sailC,m:0,ro:1,w:.12});
  if(!LIGHT)for(let i=0;i<9;i++){const o=q(-.88+i*.22);coil(k,[o[0]-.03,o[1]-.2,o[2]+.03],[o[0]+.03,o[1]-.2,o[2]+.03],.27*(1-.4*Math.abs(-.88+i*.22)**3),.022,2,{},10,3)}
  const line=(a: number[],e: number[],r=.022,g=.0)=>cord(k,[a,[(a[0]+e[0])/2,(a[1]+e[1])/2-g,(a[2]+e[2])/2],e],r,{c:ROPE},g?8:1,3),top=[0,deck+H-.25,m-.1];
  line(top,[0,up(1)+.5,l*1.06]);line(top,[0,up(-1)+.5,-l*1.0]);for(const e of[-1,1]){for(const o of[-.4,.6])line(top,[e*b*.96,rail,m+o*1.3]);line(q(e),[e*b*.7,rail,-l*.4],.018);line(top,q(e*.95),.018)}
  both(still,k,c,at(x,0,z,ry),.12)
}
// A crane for heavy blocks: two legs, a block and tackle and a wheel that men walk in.
export function crane(still: Still,x: number,y: number,z: number,ry: number){
  const k=new Timber(),c=new Cut(),t=[0,7.4,3.0];for(const e of[-1,1]){k.bar([e*1.5,-.1,-.6],[e*.12,t[1],t[2]],.17,wood(e>0?WOOD:PALE,{r2:.12}),8);k.box(.4,.25,2.6,{p:[e*1.5,.1,-.5],...wood(DARK)})}
  for(const h of[.2,.5,.78])k.bar([-1.5*(1-h)-.1,h*t[1],h*3.6-.6],[1.5*(1-h)+.1,h*t[1],h*3.6-.6],.09,wood(DARK),6);cord(k,[t,[0,4,-3],[0,.2,-6]],.03,{},4,4);cord(k,[[.1,7.2,2.9],[.6,4,-3],[1.2,.2,-6]],.03,{},4,4);
  for(const e of[-1,1]){k.tor(1.55,.07,{p:[1.5+e*.42+.6,1.75,-.4],r:[0,1.5708,0],...wood(WOOD)},26);for(let i=0;i<6;i++){const a=i*1.047;k.bar([2.1+e*.42,1.75,-.4],[2.1+e*.42,1.75+Math.cos(a)*1.55,-.4+Math.sin(a)*1.55],.05,wood(DARK),5)}}
  for(let i=0;i<20;i++){const a=i*.3142;k.add(new T.BoxGeometry(.86,.05,.22),{p:[2.1,1.75+Math.cos(a)*1.5,-.4+Math.sin(a)*1.5],r:[a,0,0],...wood(PALE)})}k.bar([-1.5,1.75,-.4],[2.7,1.75,-.4],.11,wood(DARK),8);coil(k,[-.5,1.75,-.4],[.5,1.75,-.4],.15,.035,9);
  cord(k,[[0,1.9,-.3],[0,4.6,1.5],[0,7.2,3.05]],.03,{},3,4);k.box(.3,.5,.22,{p:[0,6.7,3.1],...wood(DARK)});for(const e of[-.07,.07])cord(k,[[e,6.6,3.1],[e,4.5,3.1],[e,2.6,3.1]],.022,{},2,4);
  c.use(0xe0d3b6);c.box(0,1.6,3.1,1.5,.8,.9,{ry:.3,under:true});for(const e of[-.5,.5])cord(k,[[0,2.75,3.1],[e,2.42,3.1],[e,1.62,3.1]],.025,{},4,4);both(still,k,c,at(x,y,z,ry),.1)
}
const QUAY={x0:120.5,x1:171,z0:-80,z1:-90,y:2.1};
function harbour(M: Masonry,still: Still){
  const {x0,x1,z0,z1,y}=QUAY,L=x1-x0,cx=(x0+x1)/2,O=new T.Matrix4(),k=new Timber(),c=new Cut();
  // the front, the two ends and the paving. The lowest courses are green with weed.
  wall(M,at(cx,0,z1,Math.PI),L,-2.6,y,{h:.78,s:2.1,t:.9,stain:.7,floor:0,k:1.05,b:.06});wall(M,at(x0,0,(z0+z1)/2,-1.5708),z0-z1,-1.4,y,{h:.78,s:1.9,t:.9,stain:.6,floor:0,k:1.05});wall(M,at(x1,0,(z0+z1)/2,1.5708),z0-z1,-1.4,y,{h:.78,s:1.9,t:.9,stain:.6,floor:0,k:1.05});
  M.m.copy(O);c.use(0x5d523f,.6);c.box(cx,y-.44,(z0+z1)/2,L-.4,.38,z0-z1-.4);const PAVE=0xcfbf9d;c.paving(x0+.05,x1-.05,z1+.75,z0-.05,y,PAVE);
  for(let u=x0;u<x1-.1;u+=2.2)M.slab(u,y-.16,z1-.14,Math.min(x1,u+2.2),y+.12,z1+.75,{tint:tone(1.15),b:.05,stain:.4,floor:0});
  // stairs down to the water on both sides of the stone pier
  for(const [u,e] of[[139,1],[126.5,-1]] as const)for(let i=0;i<9;i++)M.slab(Math.min(u+e*i*.55,u+e*(i+1)*.55),-2.2,z1-1.7,Math.max(u+e*i*.55,u+e*(i+1)*.55),y-.05-i*.3,z1,{tint:tone(1.1),stain:.6,floor:0,b:.03});
  // the pier, with an honorary column at its end
  {const px=133,p1=-107,w=4.4,n=z1-p1;for(const e of[-1,1])wall(M,at(px+e*w/2,0,z1-n/2,e*1.5708),n,-4,1.75,{h:.8,s:2,t:.8,stain:.7,floor:0,k:1.05});wall(M,at(px,0,p1,Math.PI),w,-4.6,1.75,{h:.8,s:1.8,t:.8,stain:.7,floor:0,k:1.05});
   c.paving(px-w/2,px+w/2,p1,z1,1.85,PAVE,false);c.use(0x5d523f,.6);c.box(px,1.37,p1+n/2,w-.4,.4,n-.4);
   const f=at(px,1.8,p1+2.1,.4);around(M,f,4,1.15,0,1.3,{h:.65,s:1.2,k:1.15});cornice(M,f,4,1.05,1.3,[[.25,.22]]);doric(c,px,3.3,p1+2.1,5.6,.42,0xfffaec,1,1,true);k.add(figure('robed'),{p:[px,8.9,p1+2.1],r:[0,3.1,0],s:1.3,...BRONZE});patina(k,.5);k.bar([px-.6,8.9,p1+1.9],[px-.55,12.1,p1+1.9],.035,BRONZE,6)}
  // bollards with ropes, and rings on the wall
  for(let u=x0+2;u<x1;u+=6.2){c.use(0xb9a888);c.turn(u,y,z1+.5,[[.2,0],[.17,.35],[.25,.45],[.24,.62],[0,.68]],LIGHT?6:12);if(!LIGHT){k.tor(.19,.034,{p:[u+3,.95,z1-.1],r:[.15,0,0],...IRONS},14);k.box(.14,.14,.12,{p:[u+3,1.16,z1-.05],...IRONS})}}
  // the warehouse: five deep arches below, a plastered floor with small windows above
  {const f=at(158,y-.1,-78.4,Math.PI),W=17,D=6,h=3.7,arches=[-6.6,-3.3,0,3.3,6.6].map(x=>({x,w:2.3,y0:-.4,y1:1.75,arch:true,dark:false}));
   wall(M,f,W,-.4,h,{z:3,h:.6,s:1.3,t:.8,holes:arches,odd:0,k:1.08});for(const e of[-1,1])wall(M,over(f,e*W/2,0,0,e*1.5708),D,-.4,h,{h:.6,s:1.3,t:.6,odd:1,k:1.02});M.m.copy(f);
   for(let i=0;i<=11;i++)M.slab(-W/2-.15+i*(W+.3)/12,h,2.2,-W/2-.15+(i+1)*(W+.3)/12,h+.24,3.2,{tint:tone(1.15),b:.03});
   const q=new Cut(),w=new Timber();q.use(0xe0cda4);q.box(0,h-.03,0,W-.1,2.73,D-.1,{foot:.85});for(let i=0;i<5;i++){const u=-6.6+i*3.3;q.use(0x2a1d14);q.box(u,h+1.15,D/2-.1,.85,.95,.12);q.use(0xb9a47c);q.box(u,h+1.02,D/2,1.15,.12,.2);q.box(u,h+2.12,D/2,1.15,.13,.16);
     // inside: dark, with goods in the front
     q.use(0x17100b);q.box(u,-.3,1.4,2.7,3.6,.1);q.use(0x6b5d48);q.box(u,-.35,2.2,2.6,.3,1.6);if(i%2)for(let j=0;j<8;j++)jar(q,u-.85+(j%4)*.56,-.1,1.9+(j>3?.5:0),1.05);else if(i===2)for(const e of[-1,1])w.box(1.1,2.5,.09,{p:[u+e*1.35,1.15,3.02+.45],r:[0,e*1.15,0],...wood(PALE)});else{crate(w,1.1,.8,.8,[u-.4,.35,2.2],.1,1);crate(w,.8,.7,.7,[u+.7,.3,2.3],.4,3)}}
   q.tiles(-W/2-.45,W/2+.45,D+1.1,1.75,h+2.7);q.use(0xe0cda4);for(const e of[-1,1])gable(q,e*(W/2-.05),D/2-.05,h+2.7,1.62,e);
   w.bar([0,h+3.6,1.2],[0,h+3.75,4.9],.12,wood(DARK),7);cord(w,[[0,h+3.6,4.7],[0,h+2,4.7],[0,2.6,4.7]],.03,{},3,4);w.box(1,.7,.7,{p:[0,2.2,4.7],...wood(PALE)});both(still,w,q,f)}
  // cranes, and what waits to be loaded: jars, crates, sacks, timber, ingots of marble and column drums
  crane(still,127.5,y,-86.6,Math.PI-.35);crane(still,166.5,y,-86.4,Math.PI+.2);
  const pile=(X: number,Z: number,w: number,d: number)=>{for(let l=0;l<2;l++)for(let i=0;i<w-l;i++)for(let j=0;j<d-l;j++)if(!l||own()<.75)jar(c,X+(i+l*.5)*.42,y+l*.62,Z+(j+l*.5)*.42,.98)};
  if(LIGHT)pile(149,-86.5,3,2);else{pile(148.5,-87.2,7,4);pile(137.6,-84,5,3);pile(160,-88,6,2)}for(let i=0;i<6;i++)jar(c,145.5+i*.55,y+.17,-85.3+own(-.5,.5),1,1.5);
  for(const [u,v,r,n] of[[154,-86.3,.1,1],[155.2,-86.5,.5,2],[154.5,-86.3,-.2,3],[141.6,-85.5,.2,4],[124.4,-82.6,.4,1],[163.4,-85,.2,2]])crate(k,1.1,.75,.85,[u,y+(n===3?1.13:.38),v],r,n);
  for(let i=0;i<9;i++){const l=i>6?2:i>3?1:0,o=[0,4,7][l];k.bar([144.5,y+.18+l*.31,-81.2-(i-o)*.36-l*.18],[149.5,y+.18+l*.31,-81.3-(i-o)*.36-l*.18],.17,wood([WOOD,PALE,DARK][i%3]),8)}
  c.use(0xe9e2d2);for(let i=0;i<3;i++)drum(c,129.6+i*1.08,y,-83.6,.03*i,.52,2);for(let i=0;i<4;i++)c.box(135.3+(i&1)*.1,y+(i>>1)*.6,-82.2-(i%2)*1.5,2,.6,1.2,{ry:own(-.08,.08)});
  for(let i=0;i<10;i++)k.ball(.38,{p:[157+(i%5)*.62+(i>4?.3:0),y+(i>4?.62:.24),-85.4+own(-.1,.1)],s:[1,.68,.8],r:[0,own(-.3,.3),0],c:[0xc9b07e,0xb89c6a,0xd6c294][i%3],m:0,ro:1,w:.12},10);
  // nets hung to dry between poles
  for(const u of[0,3,6])k.bar([121.6+u,y-.2,-81],[121.6+u,y+2.6,-81],.06,wood(DARK),6);k.bar([121.4,y+2.5,-81],[127.8,y+2.5,-81],.045,wood(PALE),6);
  if(!LIGHT){for(let i=0;i<=16;i++)cord(k,[[121.6+i*.375,y+2.5,-81],[121.65+i*.37,y+1.4-.2*Math.sin(i*.9),-80.8],[121.6+i*.375,y+.2,-80.6]],.011,{c:0x8f8a6a},4,3);for(let j=0;j<9;j++)cord(k,Array.from({length:7},(_,i)=>[121.6+i,y+2.3-j*.24-.10*Math.sin(i*1.6),-80.98+j*.045]),.011,{c:0x8f8a6a},9,3)}
  both(still,k,c,O.clone(),.1);
  for(const o of MOORED)trader(still,...o);
  if(!LIGHT)for(const [a,b] of[[[129,1.9,-104],[131.2,1.9,-103]],[[137.4,1.9,-92.4],[135.2,1.9,-93]],[[146,2.2,-93.2],[143.4,2.5,-89.6]],[[162,2.2,-93.2],[163.9,2.5,-89.6]]]){const q=new Timber();cord(q,[a,[(a[0]+b[0])/2,1.5,(a[2]+b[2])/2],b],.03,{},8,4);place(still,q,new T.Matrix4())}
}
// The far mole carries a covered walk with columns, so that sailors enter past a row of white shafts.
function colonnade(still: Still){
  const [[a,b],[p,q]]=MOLES[1],L=Math.hypot(p-a,q-b),k=new Timber(),c=new Cut(),n=LIGHT?8:15,W=39,H=3.5,D=3.3;
  c.use(0xbfae8e);c.box(0,-.3,0,W+1.2,.45,D+.9);c.use(0xd3c4a4);c.box(0,.1,0,W+.7,.25,D+.5);
  for(let i=0;i<n;i++)for(const e of[-1,1])doric(c,-W/2+.4+i*(W-.8)/(n-1),.35,e*(D/2-.2),H,.25,e>0?0xfffaec:0xf8eed2,1);
  for(const e of[-1,1]){c.use(0xf8eed4);c.box(0,H+.35,e*(D/2-.2),W,.34,.5,{under:true});c.use(0xa8563c);c.box(0,H+.69,e*(D/2-.2),W,.3,.42);c.use(0xf8eed4);c.box(0,H+.99,e*(D/2-.12),W+.3,.16,.72,{under:true})}
  c.tiles(-W/2-.3,W/2+.3,D+.9,.95,H+1.15);c.use(0xf8eed4);for(const e of[-1,1]){gable(c,e*(W/2+.05),D/2+.2,H+1.1,.88,e);c.box(e*(W/2+1.9),-.3,0,1.6,1.9,1.6);k.add(figure(e>0?'god':'robed'),{p:[e*(W/2+1.9),1.6,0],r:[0,3.2,0],s:1.45,...flat(0xe8e0cd,{})})}
  both(still,k,c,at(a+(p-a)*.58,2.0,b+(q-b)*.58,-Math.atan2(q-b,p-a)),.1)
}
// A round tomb on the cliff above the harbour, like that of Caecilia Metella on the Appian Way: a drum of travertine on a
// square foot, with a band of garlands and battlements around a mound of earth.
const MAUSOLEUM=[203,-86] as const;
function mausoleum(M: Masonry,still: Still){
  const [x,z]=MAUSOLEUM,g=Math.min(...[-7,7].flatMap(a=>[-7,7].map(b=>height(x+a,z+b))))+.6,f=at(x,g,z,-.5),k=new Timber(),c=new Cut(),n=22,r=6.6;
  around(M,f,4,7.6,-3.5,3.0,{h:.95,s:2.4,t:1,k:.92,open:i=>i===3?[{x:0,w:1.5,y0:-.5,y1:1.5,arch:true}]:[]});cornice(M,f,4,7.35,3,[[.4,.34]]);
  around(M,f,n,r,3.2,10.6,{h:.82,s:1.95,t:.8,k:1.2});let y=cornice(M,f,n,r-.15,10.5,[[.25,.28]],0);
  around(M,f,n,r-.05,y,y+1.05,{h:1.05,s:1.9,k:1.25});for(let i=0;i<n;i++){const a=i/n*6.2832,w=r*.2856;c.use(0xe8dcc0);c.box(Math.sin(a)*r,y+.45,Math.cos(a)*r,.42,.5,.3,{ry:a});if(!LIGHT)k.tube([-1,-.5,0,.5,1].map(u=>[Math.sin(a)*r*1.01+Math.cos(a)*u*w*.5,y+.78-.36*(1-u*u),Math.cos(a)*r*1.01-Math.sin(a)*u*w*.5]),.09,flat(0xf8eed2),7)}
  y=cornice(M,f,n,r-.1,y+1.05,[[.3,.24],[.55,.28]],.55);
  for(let i=0;i<n;i++){M.m.copy(over(f,0,0,0,i/n*6.2832));M.slab(-.55,y,r-.5,.55,y+(i%7===3?.55:1.15),r+.1,{tint:tone(1.12),b:.05});M.slab(-.98,y,r-.5,.98,y+.35,r+.05,{tint:tone(1.1)})}
  c.use(0x8a8250,1,{});c.turn(0,y,0,[[6.1,0],[4.6,1.3],[2.6,2.5],[.9,3.1],[0,3.2]],LIGHT?10:22);c.use(0xf8eed4);c.turn(0,y+3,0,[[.8,0],[.7,.8],[.45,1],[.5,1.9],[.75,2.3],[0,2.4]],LIGHT?7:14);
  both(still,k,c,f,.15)
}

// ---------- the temple ----------
// The temple of Athena at Assos, about 530 BC: 6 by 13 Doric columns. It stands askew on a walled terrace, so that you see its front
// and its long side at once. An earthquake took the last bays, and drums lie where they fell. A stair leads down to the town.
const FACING=-.965,TERRACE={x0:-25,x1:25,z:14.6},STAIR=[25,48,6.2] as const;
function temple(still: Still){
  const k=new Timber(),c=new Cut(),W=36,D=17.2,H=6.3,r=.64,S=1.29,bay=(W-1.5)/12,X=(i: number)=>-W/2+.75+i*bay,Z=(j: number)=>-D/2+.75+j*(D-1.5)/5,MARBLE=0xfffaec,WARM=0xf6e8c8,y0=TEMPLE.y+.15;
  // the terrace, its buttresses and the paving
  {const {x0,x1,z}=TERRACE,C=0xd9c69e,sides=[[[x0,z],[x1,z]],[[x1,-z],[x0,-z]],[[x0,-z],[x0,z]],[[x1,z],[x1,-z]]] as [XZ,XZ][];
   for(const [a,b] of sides)LIGHT?c.courses(a,b,-13,0,1.9,.8,C):c.ashlar(a,b,-13,0,3.0,1.3,C);
   // Buttresses that grow broader towards the ground, block on block, under a sloping cap
   const pier=(u: number,v: number,turned: boolean)=>{const n=LIGHT?1:9,H=11.6/n;for(let i=0;i<n;i++){const t=i/n,w=2.3-.55*t+own(-.05,.05),d=2.5-1.35*t+own(-.05,.05);c.use(C,own(.80,1.02)*(LIGHT?.9:1));turned?c.box(u+d/2-.05,-13+i*H,v,d,H-.05,w,{foot:.62}):c.box(u,-13+i*H,v+d/2-.05,w,H-.05,d,{foot:.62})}
    c.use(0xeadab4,.95);turned?c.box(u+.5,-1.45,v,1.5,.32,1.9,{rz:-.55}):c.box(u,-1.45,v+.5,1.9,.32,1.5,{rx:.55})};
   for(let u=x0+3;u<x1;u+=7.1)pier(u,z,false);for(const v of[-10.6,10.6])pier(x1,v,true);
   // The coping and the low wall above it. Frost and earthquakes have thrown some of its blocks down.
   c.use(0xf0e2c0,.9);c.box(0,-.33,0,x1-x0+.4,.36,2*z+.4);
   for(const [a,b] of sides){const l=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,front=a[0]===x1&&b[0]===x1,ry=-Math.atan2(uz,ux);for(let u=0;u<l-.1;){const e=Math.min(l,u+own(1.5,2.9)),m=(u+e)/2,x=a[0]+ux*m,y=a[1]+uz*m,s=own();u=e;if(front&&Math.abs(y)<6.4)continue;
     c.use(0xeadab4,own(.80,1.06));c.box(x-uz*.12,-.36+own(-.02,.02),y+ux*.12,e-u+(e-(m*2-e))-.05,.42,1.1,{ry,foot:.7,under:true});if(s<.22&&!LIGHT){if(s<.07)c.box(x+uz*own(1,2),.0,y-ux*own(1,2),1.4,.6,.6,{ry:own(0,3),rz:.12});continue}
     c.use(0xe2d1aa,own(.82,1.06));c.box(x,.05,y,(e-m)*2-.06,s<.4?.5:.9,.55,{ry})}}}
  // three steps
  for(let i=0;i<3;i++){c.use([0xe2d2ae,0xeedfbc,0xf8eccc][i]);const e=1.5-i*.5;if(LIGHT){c.box(0,i*.42+.05,0,W+2*e,.42,D+2*e);continue}
    const L=W+2*e,B=D+2*e;c.box(0,i*.42+.03,0,L-.1,.41,B-.1);for(const [len,q,s] of[[L,B/2,0],[L,-B/2,0],[B,L/2,1],[B,-L/2,1]] as const)for(let u=-len/2;u<len/2-.1;){const v=Math.min(len/2,u+own(1.6,2.5));c.use([0xe2d2ae,0xeedfbc,0xf8eccc][i],own(.84,1.08));const w=v-u-.03,m=(u+v)/2;s?c.box(q-Math.sign(q)*.45,i*.42+.05,m,.92,.42,w):c.box(m,i*.42+.05,q-Math.sign(q)*.45,w,.42,.92);u=v}}
  // The columns. The last three rows stand alone, some broken off.
  const broke: Record<string,number>={'0,0':.35,'0,1':1,'0,2':.62,'0,3':.2,'0,4':.8,'0,5':1,'1,0':1,'1,5':.45,'2,0':.7,'2,5':1};
  for(let i=0;i<13;i++)for(let j=0;j<6;j++)if(!i||i===12||!j||j===5)doric(c,X(i),S,Z(j),H,r,MARBLE,own(.92,1.05),broke[i+','+j]??1);
  const y1=S+H,xr=X(3)-r,xf=W/2-.05,zs=D/2-.75;
  // architrave, triglyphs with their grooves, reliefs between them and the cornice
  const band=(len: number,m: number,q: number,side: boolean,e: number)=>{const b=(y: number,h: number,out: number,d: number,color: number,s=1)=>{c.use(color,s);side?c.box(m,y,q-e*(d/2-.5-out),len,h,d,{under:true,foot:.9}):c.box(q-e*(d/2-.5-out),y,m,d,h,len,{under:true,foot:.9})};
    const n=Math.round(len/bay);for(let i=0;i<n;i++){const u=m-len/2+(i+.5)*len/n;c.use(MARBLE,own(.9,1.03));side?c.box(u,y1,q,len/n-.03,.9,1.02,{under:true,foot:.88}):c.box(q,y1,u,1.02,.9,len/n-.03,{under:true,foot:.88})}
    b(y1+.9,.1,.07,.5,WARM);b(y1+1.0,.95,-.10,.9,0xc49a7a,.9);b(y1+1.95,.14,.18,1.2,WARM);b(y1+2.09,.3,.62,1.6,MARBLE);
    const t=n*2;for(let i=0;i<=t;i++){const u=m-len/2+.36+i*(len-.72)/t,g=(o: number,w: number,d: number,yy: number,h: number)=>side?c.box(u+o,yy,q+e*(.5+d/2-.08),w,h,d):c.box(q+e*(.5+d/2-.08),yy,u+o,d,h,w);c.use(0xb4b2a6,LIGHT?1:.6);g(0,.72,.06,y1+1.0,.95);if(LIGHT)continue;c.use(0xc9c8bc);for(const o of[-.25,0,.25])g(o,.17,.16,y1+1.0,.86);c.use(0xb4b2a6);g(0,.76,.17,y1+1.83,.13);c.use(MARBLE);g(0,.74,.16,y1+.82,.09);
      if(i<t){const s=(len-.72)/t/2;c.use(0xefe6d0);for(const [o,w,h,rz] of[[-.28,.2,.62,.25],[.26,.22,.66,-.2],[0,.5,.2,.5]]){const v=u+s+o;side?c.box(v,y1+1.08+(h<.3?.3:0),q+e*.47,w,h,.12,{rz}):c.box(q+e*.47,y1+1.08+(h<.3?.3:0),v,.12,h,w,{rx:rz})}}}};
  for(const e of[-1,1])band(xf-xr,(xf+xr)/2,e*zs,true,e);band(D-.1,0,W/2-.75,false,1);
  // broken ends of the entablature, one block still reaching out
  c.use(MARBLE,.95);c.box(xr-.9,y1,zs,1.9,.9,1,{rz:-.05,under:true});c.box(X(1)+.2,y1+.02,-zs,3.4,.86,1,{under:true});
  // the front gable: a dark red field with marble figures, under sloping cornices
  const yg=y1+2.39,rise=2.75,half=D/2+.55;c.use(0x8c4434,.95);gable(c,W/2-.35,half-.5,yg,rise-.12,1);const len=Math.hypot(half,rise),lean=Math.atan2(rise,half);
  for(const e of[-1,1]){c.use(MARBLE);c.box(W/2+.05,yg+rise/2-.02,e*half/2,1.35,.42,len+.1,{rx:e*lean,under:true});c.use(WARM);c.box(W/2-.05,yg+rise/2-.2,e*half/2,.9,.2,len-.4,{rx:e*lean,under:true})}
  if(!LIGHT){const fig=(kind: 'god'|'robed',v: number,s: number,rx=0,dy=0,turn=0)=>k.add(figure(kind),{p:[W/2+.02,yg+.05+dy,v],q:new T.Quaternion().setFromEuler(new T.Euler(rx,1.5708+turn,0,'XYZ')),s,...flat(0xf3ecdc,{})});
    fig('robed',0,1.13);fig('god',1.35,.93,0,0,.4);fig('robed',-1.4,.98,0,0,-.4);fig('robed',2.75,.80,0,0,.5);fig('god',-2.75,.76,0,0,-.5);fig('robed',4.0,.6,0,0,.6);fig('robed',-4.0,.6,0,0,-.6);fig('god',5.15,.8,1.35,.12);fig('god',-5.2,.8,-1.35,.12)}
  // acroteria: a goddess on the ridge, palm leaves at the corners
  k.add(figure('robed'),{p:[W/2,yg+rise+.35,0],r:[0,1.5708,0],s:1.0,...flat(MARBLE,{})});for(const e of[-1,0,1]){const y=e?yg+.3:yg+rise+.05,v=e*(half-.2);c.use(WARM);c.box(W/2,y-.1,v,.9,.45,.9);if(e)for(let i=-2;i<=2;i++){c.use(0xe9d8ae);c.box(W/2,y+.3,v+i*.1,.16,1.15-.2*Math.abs(i),.24,{rx:i*.38})}}
  // The roof ends in a ragged edge with rafters showing.
  const edge=(e: number,t: number)=>xr+1.2+2.4*noise(t*5+e*3,7.3)+(1-t)*1.2;c.tiles(xr-.2,W/2+.5,2*half,rise,yg+.12,{c:0xb27a58,step:.78,row:1.15,gone:(u,t,e)=>u<edge(e,t)||Math.hypot(u-4,(t-.55)*7)<1.3&&e>0});
  c.use(0xb27a58,.55);for(const e of[-1,1]){const p=(u: number,t: number)=>[u,yg-.03+rise*t,e*half*(1-t)];e>0?c.quad(p(W/2,0),p(xr+3.5,0),p(xr+3.5,1),p(W/2,1),.4,.4,.4,.4):c.quad(p(xr+3.5,0),p(W/2,0),p(W/2,1),p(xr+3.5,1),.4,.4,.4,.4)}
  c.use(0xa87050,.9);c.box((xr+2.5+W/2)/2,yg+rise,0,W/2-xr-2.2,.3,.45);for(let i=0;i<7;i++)for(const e of[-1,1])if((i*3+e)%5)k.bar([xr-.2+i*.75,yg,e*half*.96],[xr-.2+i*.75,yg+rise-.12,0],.10,wood(DARK),4);k.bar([xr-1.2,yg+rise-.2,0],[xr+5,yg+rise-.2,0],.16,wood(DARK),5);
  // The hall inside: courses of pale stone, a tall door in front, its back wall fallen in steps.
  {const a=X(2)+.4,b=X(10)+.6,w=4.7,h=H+1.1,cc=0xf6e6c2;for(const e of[-1,1]){e>0?c.courses([a+4,w],[b,w],S,S+h,1.7,.72,cc):c.courses([b,-w],[a+4,-w],S,S+h,1.7,.72,cc);for(let i=0;i<4;i++){c.use(cc,own(.85,1));c.box(a+.5+i,S,e*(w-.4),1,1.2+i*1.5+own(-.3,.5),.8)}c.use(cc,.8);c.box(a+4+(b-a-4)/2,S+h-.4,e*(w-.45),b-a-4,.4,.9);c.use(MARBLE);c.box(b+1.1,S,e*(w-.4),2.2,h,.8);doric(c,b+1.6,S,e*1.55,H+.2,.5,MARBLE)}
   c.courses([b,w],[b,-w],S,S+h,1.7,.72,cc);c.use(0x1d140d);c.box(b+.06,S,0,.12,5,2.5);c.use(MARBLE);for(const e of[-1,1])c.box(b+.1,S,e*1.45,.3,5.2,.42);c.box(b+.1,S+5,0,.35,.5,3.5);c.use(cc,.7);c.box(a+4.4,S,0,.8,h-.6,2*w-.8);c.use(cc,.6);c.box(a+9,S,0,.5,1,1)}
  // drums, slabs and a capital on the terrace
  const fallen=(u: number,v: number,ry: number)=>{c.use(MARBLE,own(.85,1.02));drum(c,u,0,v,ry,r,1.35)};
  for(let i=0;i<5;i++)fallen(X(1)+own(-.3,.3)-i*.2,D/2+2.4+i*.9,.2+own(-.15,.15));for(let i=0;i<4;i++)fallen(-W/2-2.4-i*.4,-3+i*1.5,.1+own(-.4,.4));fallen(X(4),D/2+2.6,.9);for(let i=0;i<14;i++){c.use([MARBLE,WARM][i&1],own(.8,1));c.box(X(own(-1,3)),own(0,.15),(i%3?1:-1)*own(D/2+1.6,D/2+4.6),own(.7,1.9),own(.5,.9),own(.6,1.1),{ry:own(0,3),rz:own(-.25,.25)})}
  // an altar before the front, with two bronze tripods
  c.use(WARM);c.box(21.8,.05,0,1.8,1.2,4.6);c.use(MARBLE);c.box(21.8,1.25,0,2.1,.25,5);for(const e of[-1,1]){c.use(MARBLE);c.box(23,.05,e*7.6,1.5,1.7,1.5);k.add(figure(e>0?'god':'robed'),{p:[23,1.75,e*7.6],r:[0,1.5708,0],s:1.5,...BRONZE});patina(k)}
  // The stair to the town, between low walls that step down with it.
  {const [a,b,w]=STAIR,n=LIGHT?14:42,run=(b-a-3)/n,drop=TEMPLE.y+.15-3.9;let y=0,u=a;for(let i=0;i<n;i++){const y2=y-drop/n;
    // Every step is laid of a few long stones, hollowed in the middle where people walk.
    for(let v=-w;v<w-.1;){const e=LIGHT||w-v<3?w:v+own(1.7,3.4),k=own(.80,1.04)*(.90+.14*(1-Math.abs((v+e)/2/w)));c.use(0xeadab6,k);c.quad([u,y,e],[u,y2,e],[u,y2,v],[u,y,v],.95,.5,.5,.95);c.quad([u,y2,e],[u+run,y2,e],[u+run,y2,v],[u,y2,v],.72,1.06,1.06,.72);if(own()<.05)c.tuft([u+.05,y2,own(v,e)],0,0,own(.3,.55));v=e}
    y=y2;u+=run;if(i===(n>>1)-1){c.use(0xeadab6,.96);c.quad([u,y,w],[u+3,y,w],[u+3,y,-w],[u,y,-w]);u+=3}}
   const m=9,g=(b-a)/m,top=(q: number)=>-drop*Math.max(0,q/m-.02)+.9,C=0xd9c69e,W=w+1.2;for(let i=0;i<m;i++)for(const e of[-1,1]){const t=top(i);c.use(C,LIGHT?own(.9,1.04):.62);c.box(a+(i+.5)*g,t-9,e*(w+.6),g-.01,9,LIGHT?1.2:1.16,{foot:.6});c.use(0xf0e2c0,own(.86,1.04));c.box(a+(i+.5)*g,t,e*(w+.6),g+.1,.26,1.5,{under:true});if(i%4===2){c.use(MARBLE);c.box(a+(i+.5)*g,t+.26,e*(w+.6),1,.9,1);k.add(figure(i%8===2?'robed':'god'),{p:[a+(i+.5)*g,t+1.16,e*(w+.6)],r:[0,1.5708,0],s:1.25,...flat(0xeee6d4,{})})}
     // the end of each length of wall looks down the stair
     if(!LIGHT)c.ashlar([a+(i+1)*g,e*(w+.6)+.6],[a+(i+1)*g,e*(w+.6)-.6],t-2.6,t,1.3,1.3,C)}
   if(!LIGHT){const cap=(q: number)=>top(Math.min(m-1,Math.floor(q/g))),low=(q: number)=>cap(q)-9;c.ashlar([a,W],[b,W],-drop-9,1.1,2.7,1.2,C,{cap,floor:low});c.ashlar([b,-W],[a,-W],-drop-9,1.1,2.7,1.2,C,{cap:q=>cap(b-a-q-.001),floor:q=>low(b-a-q-.001)})}}
  both(still,k,c,at(TEMPLE.x,y0,TEMPLE.z,FACING),.18)
}

// ---------- the far town ----------
// Houses of one to three floors along streets that climb from the beach, a theatre on arches, and a wall with towers behind.
const THEATRE={x:50,z:-306,r:21},WALL: XZ[]=[[-14,-324],[-9,-341],[12,-350],[36,-349],[60,-342],[78,-325],[83,-300],[80,-277]];
const lots: [number,number,number][]=[];
function town(still: Still){
  lots.length=0;let c=new Cut(),k=new Timber(),count=0;const flush=()=>{both(still,k,c,new T.Matrix4(),.3);c=new Cut();k=new Timber()};
  const PLASTER=[0xfff0cc,0xf4deb0,0xfff4d8,0xecc88c,0xf0d0a0,0xdea478,0xffeac0];
  const home=(x: number,z: number,ry: number,w: number,d: number,floors: number,kind: number)=>{
    const g=Math.min(height(x-w/2,z),height(x+w/2,z),height(x,z+d/2)),b=c,wash=PLASTER[own(0,7)|0],h=2.75*floors+.3,f=at(x,g,z,ry),roofed=kind%4!==3;c.within(f,()=>{
    b.use(wash,own(.88,1.05));b.box(0,-2.2,0,w,h+2.2,d,{foot:.62});b.use(0x9d8b6c,.95);b.box(0,-2.2,0,w+.14,3.0,d+.14,{foot:.7});
    // windows and doors, with frames and shutters
    const slot=(u: number,y: number,v: number,ww: number,hh: number,turned: boolean,s=1)=>{b.use(0x231811);turned?b.box(s*(w/2-.02),y,u,.1,hh,ww):b.box(u,y,v,ww,hh,.1);b.use(0xb7a07a);turned?b.box(s*(w/2+.04),y+hh,u,.16,.16,ww+.3):b.box(u,y+hh,v+.05,ww+.3,.16,.16);if(!turned&&!LIGHT&&own()<.5){b.use([0x4f6f6a,0x7a4a30,0x5d4a38][own(0,3)|0]);for(const e of[-1,1])b.box(u+e*(ww*.5+.22),y,v+.06,.4,hh,.07)}};
    slot(own(-.25,.25)*w,.0,d/2,1.15,2.1,false);for(let i=0;i<floors;i++){const n=Math.max(2,Math.floor(w/2.9));for(let j=0;j<n;j++){const u=-w/2+(j+.5)*w/n;if(i||j!==n>>1)slot(u,i*2.75+1.1,d/2,.7,.95,false)}for(const e of[-1,1])if(own()<.7)slot(own(-.2,.2)*d,i*2.75+1.1,0,.65,.9,true,e)}
    if(roofed){const rise=d*.23;b.tiles(-w/2-.35,w/2+.35,d+.9,rise,h,{c:[0xa86a4a,0x9c6246,0xb57c56,0x925c42][own(0,4)|0],step:.74,row:1.4});b.use(wash,.95);for(const e of[-1,1])gable(b,e*(w/2-.02),d/2,h,rise*.93,e)}
    else{b.use(wash,1.02);for(const e of[-1,1]){b.box(0,h,e*(d/2-.13),w,.75,.26);b.box(e*(w/2-.13),h,0,.26,.75,d)}b.use(0xbfa780,.9);b.box(0,h-.02,0,w-.4,.08,d-.4);if(!LIGHT){b.use(0x6b5138);for(const e of[-1,1])for(const q of[-1,1])b.box(e*w*.3,h,q*d*.28,.14,2.3,.14);b.use(0x9c7c54);for(let i=0;i<7;i++)b.box(-w*.33+i*w*.11,h+2.3,0,.12,.12,d*.72)}}
    // a wing, a porch or an outside stair, so that no two are alike
    if(kind%5===1){const ww=w*.5;b.use(wash,.92);b.box(-w*.22,-2.2,d/2+1.3,ww,4.9,2.7,{foot:.62});{const o=d/2+3;b.tiles(-w*.22-ww/2-.25,-w*.22+ww/2+.25,o*2,o*.24,2.42,{sides:[1],step:.74,row:1.4,top:3.4/o})}}
    else if(kind%5===2&&!LIGHT){b.use(0xf8eed4);for(let i=0;i<4;i++)b.turn(-w*.4+i*w*.267,0,d/2+1.7,[[.16,0],[.13,2.2],[.2,2.35]],7);b.use(0xa8906a);b.box(0,2.35,d/2+1.6,w*.9,.2,.3);b.use(0xa8664a,.9);b.box(0,2.5,d/2+.95,w*.95,.14,2.2,{rx:.2,under:true})}
    else if(kind%5===3&&floors>1)for(let i=0;i<8;i++){b.use(0xa8987a,own(.9,1));b.box(w/2+.55,-1,d/2-.4-i*.45,1.1,1.3+i*.34,.46)}
    });
    lots.push([x,z,Math.hypot(w,d)/2+1.2]);if(++count%14===0)flush()};
  // streets, row by row up the slope. The stair of the temple, the theatre and the mound keep their room.
  const [sx,sz]=[Math.cos(FACING),-Math.sin(FACING)],free=(x: number,z: number,r: number)=>{const u=x-TEMPLE.x,v=z-TEMPLE.z,a=u*sx+v*sz,b=Math.abs(-u*sz+v*sx);return(a>STAIR[1]+4||a<-30||b>(a>25?STAIR[2]+r+1:TERRACE.z+r+1))&&Math.hypot(x-TOMB.x,z-TOMB.z)>TOMB.r+r+2&&Math.hypot(x-THEATRE.x,z-THEATRE.z)>THEATRE.r+r+1&&lots.every(([p,q,s])=>Math.hypot(p-x,q-z)>(s+r)*.84)};
  [7,17,28,40,53,66].forEach((d,row)=>{for(let x=row<2?-78:-30;x<74;x+=own(8.2,10.6)){const z=farShore(x)-d-own(-1.6,1.6),y=height(x,z);if(y<.75||y>24||own()<.10||z<-338)continue;if(row>1&&x<-14&&z<-300)continue;
    const w=own(5.4,8.2),e=own(4.8,6.2);if(!free(x,z,Math.hypot(w,e)/2))continue;home(x,z,own(-.16,.16)+.12*Math.sin(x*.06),w,e,own()<.18?3:own()<.62?2:1,own(0,20)|0)}});flush();
  // the theatre: rising rings of seats open to the sea, over two storeys of arches
  {const {x,z,r}=THEATRE,g=height(x,z),n=LIGHT?10:36,rows=LIGHT?5:14,A=1.72,p=(a: number,q: number,y: number)=>[Math.sin(a)*q,y,-Math.cos(a)*q],r0=7.5,H=.62*14;
   for(let j=0;j<rows;j++)for(let i=0;i<n;i++){const a=-A+i/n*2*A,b=-A+(i+1)/n*2*A,q0=r0+j*(r-r0)/rows,q1=r0+(j+1)*(r-r0)/rows,ya=.4+j*H/rows,yb=.4+(j+1)*H/rows,aisle=i%6===0;c.use(0xf8eed2,aisle?.72:own(.88,1.05));c.quad(p(a,q0,ya),p(b,q0,ya),p(b,q0,yb),p(a,q0,yb),.62,.62,.9,.9);c.quad(p(a,q0,yb),p(b,q0,yb),p(b,q1,yb),p(a,q1,yb),1.04,1.04,.72,.72)}
   for(let i=0;i<n;i++){const a=-A+i/n*2*A,b=-A+(i+1)/n*2*A,m=(a+b)/2,top=H+1.9;c.use(0xf2e2bc,own(.9,1.04));c.quad(p(b,r+1,-3),p(a,r+1,-3),p(a,r+1,top),p(b,r+1,top),.6,.6,1,1);c.quad(p(a,r+1,top),p(a,r-.2,top),p(b,r-.2,top),p(b,r+1,top));c.quad(p(a,r-.2,H),p(b,r-.2,H),p(b,r-.2,top),p(a,r-.2,top),.8,.8,1,1);
     c.use(0x2a1f16);for(const y of[.3,5]){const s=(b-a)*.29;c.quad(p(m+s,r+1.06,y),p(m-s,r+1.06,y),p(m-s,r+1.06,y+2.9),p(m+s,r+1.06,y+2.9));c.tri(p(m+s,r+1.06,y+2.9),p(m-s,r+1.06,y+2.9),p(m,r+1.06,y+3.8))}c.use(0xf8eed4);c.box(Math.sin(a)*(r+1.1),-2,-Math.cos(a)*(r+1.1),.5,top+2.3,.5,{ry:-a})}
   for(const e of[-1,1]){const a=e*A;c.use(0xf2e2bc);for(let j=0;j<rows;j++){const q0=r0+j*(r-r0)/rows,q1=r0+(j+1)*(r-r0)/rows,y=.4+(j+1)*H/rows;e>0?c.quad(p(a,q1,-3),p(a,q0,-3),p(a,q0,y),p(a,q1,y),.6,.6):c.quad(p(a,q0,-3),p(a,q1,-3),p(a,q1,y),p(a,q0,y),.6,.6)}}
   c.use(0xe8d6ae);c.turn(0,.3,0,[[7.6,-2.5],[7.6,.05],[0,.05]],LIGHT?12:30);
   // the stage, with what is left of its columns
   c.use(0xe0cda4);c.box(0,-2.5,9.5,22,3.9,3.4,{foot:.7});for(let i=0;i<8;i++)doric(c,-9.4+i*2.69,1.4,9.8,4.4,.34,0xfffaec,1,[1,1,1,.4,.7,1,1,1][i]);c.use(0xf8eed4);c.box(-6.7,5.8,9.8,6.6,.7,.9,{under:true});c.box(6.7,5.8,9.8,6.6,.7,.9,{under:true});
   both(still,k,c,at(x,g,z,-.12),.3);c=new Cut();k=new Timber();lots.push([x,z,r+3])}
  // the town wall
  for(let i=0;i<WALL.length;i++){const [x,z]=WALL[i],y=height(x,z);c.use(0xe2cfa6,own(.92,1.02));c.box(x,y-3,z,5.2,12.5,5.2,{ry:i*.35,foot:.6});c.use(0xf0e0ba);c.box(x,y+9.4,z,5.9,.5,5.9,{ry:i*.35,under:true});c.use(0xe6d3ac);for(let q=0;q<4;q++)for(let j=0;j<4;j++){const a=i*.35+q*1.5708,o=-2.5+j*1.55;c.box(x+Math.sin(a)*2.68+Math.cos(a)*o,y+9.9,z+Math.cos(a)*2.68-Math.sin(a)*o,.85,1.0,.5,{ry:a})}for(let q=0;q<4;q++){const a=i*.35+q*1.5708;c.use(0x2a1f16);c.box(x+Math.sin(a)*2.58,y+6.6,z+Math.cos(a)*2.58,.7,1.4,.12,{ry:a});c.use(0xe6d3ac)}lots.push([x,z,4]);
    if(!i)continue;const [a,b]=WALL[i-1],L=Math.hypot(x-a,z-b),n=Math.round(L/2.6),ry=-Math.atan2(z-b,x-a);for(let j=0;j<n;j++){const t=(j+.5)/n,X=a+(x-a)*t,Z=b+(z-b)*t,g=height(X,Z);if(g<.3)continue;c.use(0xdcc89e,own(.86,1.03));c.box(X,g-3,Z,L/n+.1,8.4,1.9,{ry,foot:.6});c.use(0xe6d3ac);const o=L/n/4;for(const e of[-1,1])c.box(X+Math.cos(ry)*o*e+Math.sin(ry)*.65,g+5.4,Z-Math.sin(ry)*o*e+Math.cos(ry)*.65,.72,.95,.5,{ry});if(j%2)lots.push([X,Z,2.8])}}
  flush();
  // boats drawn up on their beach
  for(const [x,ry,b] of[[-52,.4,0x3d6a78],[-9,-.5,0x8f3d2c],[4,.3,0xb08a3e],[23,-.2,0x4d6a45]]){const z=farShore(x)-1.6,q=new Timber();dinghy(q,5.2,b);const m=new T.Matrix4().makeRotationZ(.36);for(const g of q.g)g.applyMatrix4(m);place(still,q,at(x,height(x,z)-.02,z,1.5708+ry),.2)}
}
// Whether a tree or a rock would stand in something built. The terrace, its stair and the quays clear their ground too.
export function built(x: number,z: number){
  if(z<-262){const u=x-TEMPLE.x,v=z-TEMPLE.z,a=u*Math.cos(FACING)-v*Math.sin(FACING),b=Math.abs(u*Math.sin(FACING)+v*Math.cos(FACING));if(a>-27&&a<27&&b<TERRACE.z+2||a>=27&&a<STAIR[1]+3&&b<STAIR[2]+3)return true;return lots.some(([p,q,r])=>(p-x)**2+(q-z)**2<r*r)}
  return x>119&&x<173&&z<-74.5&&z>-109&&(z<-79||x>148&&x<168)||(x-MAUSOLEUM[0])**2+(z-MAUSOLEUM[1])**2<130||(x+107)**2+(z+96)**2<64
}

// ---------- the wreck ----------
// A merchant ship broken in two on the rocks. One side has lost its planks down to the ribs, her keel is bare amidships and
// her cargo lies in the shallows.
function wreck(still: Still,x: number,z: number){
  const k=new Timber(),c=new Cut(),L=8.2,B=2.5,wide=(u: number)=>B*Math.sqrt(Math.max(0,1-Math.abs(u/L)**2.5)),low=(u: number)=>-1.05+.9*Math.abs(u/L)**4;
  const skin=(e: number,u: number,v: number)=>[e*wide(u)*Math.sin(Math.min(1,v*1.1)*1.5708)**.72,low(u)+(2.35-low(u)+.9*Math.abs(u/L)**3)*v,u];
  k.tube([[0,-1.0,-L],[0,-1.15,-3],[.1,-1.2,.6]],.17,wood(DARK),14);k.tube([[.3,-1.3,1.4],[.25,-1.05,4],[.2,-.7,7.2],[.2,1.2,8.9],[.2,3.1,9.4]],.17,wood(DARK),18);k.tube([[0,-1,-L+.1],[0,.6,-L-.7],[0,1.9,-L-1.0]],.16,wood(DARK),8);
  // ribs: whole ones on the one side, broken ones on the other
  for(let i=0;i<21;i++){const u=-7.4+i*.74;if(u>.2&&u<1.3)continue;for(const e of[-1,1]){const tall=e<0?own(.86,1.03):own(.32,.95)*(Math.abs(u)<3?.72:1),P=Array.from({length:6},(_,j)=>{const p=skin(e,u,Math.max(.02,j/5*tall));return[p[0]*.95,p[1]+.04,p[2]+(u>1?.12*j/5:0)]});k.tube(P,own(.07,.095),wood(i%3?DARK:WOOD),6);
      if(own()<.6&&!LIGHT){const p=P[5];k.bar(p,[p[0]*1.01,p[1]+.22,p[2]+.05],.05,wood(0xa98256,{r2:.008}),4)}}
    k.box(wide(u)*1.3,.16,.17,{p:[0,low(u)+.28,u],...wood(DARK)})}
  // the planks that still hold, bleached and with their ends torn
  const strake=(e: number,v: number,a: number,b: number,q: number)=>{const n=LIGHT?4:Math.max(4,Math.round((b-a)/.7));k.add(sheet((s,t)=>{const u=a+(b-a)*s,p=skin(e,u,v+(t-.5)*.088);return[p[0]*1.045+(t-.5)*.02*e,p[1],p[2]+(s>.98?.18*Math.sin(t*9+v*40):0)]},n,1,e>0),wood(q));k.add(sheet((s,t)=>{const u=a+(b-a)*s,p=skin(e,u,v+(t-.5)*.088);return[p[0]*1.0,p[1],p[2]]},n,1,e<0),wood(DARK))};
  for(let j=0;j<11;j++){const v=.06+j*.092,q=[WOOD,PALE,0x8f6f4c,DARK][j%4];strake(-1,v,-7.6+own(0,.5),own(-.6,.2)-(j>7?own(1,3):0),q);if(j<9)strake(-1,v,1.5+own(0,.9)+(j>6?1.4:0),7.5-own(0,.5),q);if(j<4)strake(1,v,-7.5,own(-3.5,-.5),q);if(j<7&&j!==4)strake(1,v,own(2.6,5),7.5,q)}
  for(const [a,b] of[[-7.7,-2.8],[2.6,7.6]])k.tube(Array.from({length:7},(_,i)=>{const p=skin(-1,a+(b-a)*i/6,1);return[p[0]*1.05,p[1],p[2]]}),.10,wood(WOOD),14);
  // deck beams with a few boards, the mast fallen over the side and its ropes and rags
  for(const u of[-6,-4.9,-3.8,3.6,4.8,6])k.box(wide(u)*1.85,.15,.17,{p:[0,1.15+own(-.05,.05),u],r:[0,own(-.05,.05),own(-.06,.06)],...wood(DARK)});for(let i=0;i<9;i++)k.box(.26,.06,own(1.6,3),{p:[-1.5+(i%5)*.6,1.27,i<5?-5+own(-.3,.3):5+own(-.3,.3)],r:[own(-.03,.03),own(-.04,.04),0],...wood([PALE,WOOD,0x8f6f4c][i%3])});
  k.bar([-.6,-1,2.1],[4.9,1.9,-2.7],.19,wood(PALE,{r2:.12}),10);k.bar([3.2,.4,-3.2],[4.4,1.5,1.6],.09,wood(WOOD),7);for(const e of[false,true])k.add(sheet((u,v)=>{const s=3.3+1*u;return[s+.25*v,.55+.95*u-v*(.8+.35*Math.sin(u*7)),-2.8+4*u+.2*Math.sin(u*14+v*3)]},18,8,e),{c:0xb9a985,m:0,ro:1,w:.121});
  cord(k,[[4.4,1.6,-2.2],[1.6,1.1,-3.4],[-2.2,2.2,-4.2]],.026,{c:ROPE},12,4);cord(k,[[3.9,1.3,-1.8],[2.8,-.1,1.6],[2.2,.2,4.4]],.026,{c:ROPE},12,4);
  for(let i=0;i<14;i++)jar(c,own(-1.4,1.4),-.55+own(0,.35),own(-1.5,3.4),1,own(.7,1.9));crate(k,1,.7,.8,[-.5,.0,-2.6],.5,2);
  // loose timbers washed against the rock
  for(let i=0;i<8;i++){const u=own(-5,5);k.add(new T.BoxGeometry(.28,.07,own(1.4,3.2)),{p:[B+own(.6,2.2),-.05,u],r:[own(-.1,.1),own(0,3),own(-.1,.1)],...wood([PALE,WOOD,DARK][i%3])})}
  both(still,k,c,at(x,.1,z,.9).multiply(new T.Matrix4().makeRotationZ(-.13)))
}
// A fishing boat pulled up on the beach, lying on its side.
export function dinghy(k: Timber,long: number,c=0x3d6a78){
  const L=long/2,B=long*.17,n=LIGHT?6:14,half=(z: number,inset=0)=>(B-inset)*Math.sqrt(Math.max(0,1-Math.abs(z/L)**2.6)),skinOf=(e: number,flip: boolean,inset: number)=>sheet((u,v)=>{const z=(u*2-1)*L,b=half(z,inset),a=v*1.45;return[e*b*Math.sin(a)**.8,.62*(1-Math.cos(a))+.24*Math.abs(u*2-1)**3+inset*.6,z]},n*2,6,flip);
  // planks under paint that has flaked and faded, with a pale line along the top
  for(const e of[-1,1]){k.add(skinOf(e,e>0,0),{c,m:0,ro:.8,w:.02});paint(k,(q,x,y,z)=>{const s=(y-.24*Math.abs(z/L)**3)/.115,i=Math.floor(s),t=noise(z*2.1+x,i*3.3);if(s>4.1)q.copy(hue(0xe2d3ae));if(t>.6||y<.12)q.lerp(hue(0x8a6a48),.75);q.multiplyScalar((s-i<.2?.6:1)*(.75+.45*t))});k.add(skinOf(e,e<0,.05),wood(PALE,{}));}
  for(const e of[-1,1])k.tube(Array.from({length:9},(_,i)=>{const u=i/8*2-1;return[e*(B+.01)*Math.sqrt(Math.max(0,1-Math.abs(u)**2.6)),.60+.24*Math.abs(u)**3,u*L]}),.045,wood(WOOD),24);
  for(const u of[-.42,.02,.45])k.box(B*1.75,.045,.24,{p:[0,.36,u*L],...wood(PALE)});
  if(LIGHT)return;for(let i=0;i<7;i++){const z=(-.72+i*.24)*L,b=half(z,.07);k.tube([-1,-.7,0,.7,1].map(e=>[e*b*.98,.05+.52*Math.abs(e)**2.6,z]),.024,wood(DARK),8)}
  k.tube([[0,.0,-L],[0,.5,-L-.05],[0,1.0,-L-.12]],.045,wood(DARK),6);k.tube([[0,.0,L],[0,.5,L+.05],[0,1.12,L+.14]],.045,wood(DARK),6);for(const e of[-1,1])k.bar([e*.18,.42,-L*.7],[e*.28,.46,L*.75],.026,wood(PALE),6);k.box(.13,.02,.5,{p:[.29,.46,L*.8],...wood(PALE)});k.box(.13,.02,.5,{p:[-.29,.46,L*.8],...wood(PALE)});coil(k,[0,.3,-L*.66],[0,.4,-L*.66],.16,.022,3)
}

// ---------- small buildings by the harbour ----------
// A market porch, a small copy of the hall of columns at Assos.
function porch(still: Still,put: Put){
  const k=new Timber(),q=new Cut(),{x,z,ry}=PORCH,L=11,D=4.6,F=-D/2+.4,c=0xf4e8cc;
  for(let i=0;i<2;i++)for(let j=0;j<7;j++){q.use([0xa99a82,0xcbbda3][i],own(.88,1.06));const w=(L+1-i*.6)/7;q.box(-(L+1-i*.6)/2+(j+.5)*w,i?.02:-1.5,0,w-.02,i?.2:1.52,D+1-i*.6)}
  const wash=(p: T.Color,a: number,b: number,d: number)=>{p.multiplyScalar(.80+.30*noise((a+d)*.7,b*1.3));if(b<1.15)p.lerp(hue(0x8f3d2c),.8);else if(b<1.24)p.lerp(hue(0xe8dcc0),.8)};
  k.add(new T.BoxGeometry(L,2.9,.42,16,10,1),{p:[0,1.65,D/2-.25],...flat(0xdcc79c)});paint(k,wash);for(const e of[-1,1]){k.add(new T.BoxGeometry(.42,2.9,D-1.4,1,10,6),{p:[e*(L/2-.21),1.65,.45],...flat(0xdcc79c)});paint(k,wash)}
  for(let i=0;i<6;i++)doric(q,-L/2+.4+i*(L-.8)/5,.2,F,2.75,.24,c,1,1,true);
  q.use(c);q.box(0,2.95,F,L,.26,.52,{under:true});q.use(0x7f9490);q.box(0,3.21,F,L,.22,.44);q.use(c);for(let i=0;i<=20;i++)q.box(-L/2+.2+i*(L-.4)/20,3.19,F-.03,.2,.24,.46);q.box(0,3.43,F-.05,L+.3,.12,.75,{under:true});q.use(0xdcc79c);q.box(0,3.1,D/2-.25,L,.45,.42);
  q.tiles(-L/2-.45,L/2+.45,D+1.1,1.2,3.5,{step:.42,row:.5});q.use(c);for(const e of[-1,1])gable(q,e*(L/2-.02),D/2+.1,3.42,1.12,e);for(let i=0;i<9;i++)k.bar([-L/2+.4+i*(L-.8)/8,3.42,-D/2],[-L/2+.4+i*(L-.8)/8,3.5,D/2],.07,wood(DARK),5);
  // stalls: fruit, bread and cloth under an awning
  for(let i=0;i<3;i++){const u=-3.4+i*3.4;k.box(1.7,.08,.8,{p:[u,1.0,.4],...wood(PALE)});for(const e of[-.7,.7])for(const v of[.1,.7])k.bar([u+e,.2,v],[u+e,1,v],.04,wood(DARK),6);for(const e of[-.42,.05,.5]){k.lathe([[.16,0],[.24,.16],[.22,.16],[.14,.03]],{p:[u+e,1.04,.42],...wood(0x9c7c54,{})},10);for(let j=0;j<7;j++)k.ball(.075,{p:[u+e+.12*Math.sin(j*2.4)*(j>4?.4:1),1.17+(j>4?.08:0),.42+.12*Math.cos(j*2.4)*(j>4?.4:1)],c:[0xc2571f,0x8a9a3a,0x7a2f4a][(i+(e>0?1:0))%3],m:0,ro:.8,w:.02},6)}jar(q,u+1.3,.2,.9,.95,.05);jar(q,u+1.6,.2,1.3,.9,-.05)}
  put(k,x,z,ry);place(still,q,at(x,height(x,z),z,ry));solid({x,z,hx:L/2+.5,hz:D/2+.5,ry});const s=Math.sin(ry),e=Math.cos(ry);for(let i=0;i<5;i++){const u=-4.4+i*2.2;COL.push({stone:true,x:x+u*e+1.4*s,z:z-u*s+1.4*e,r:1.15,y0:height(x,z)-1,y1:height(x,z)+3.6})}
}
// Water from the hills runs into a stone basin under a little temple front.
function fountain(still: Still,put: Put){
  const k=new Timber(),q=new Cut(),{x,z,ry}=FOUNTAIN,c=0xf4e8cc;q.use(0xa99a82);q.box(0,-1,0,3.9,1.02,3);q.use(0xbcae90);q.box(0,.02,0,3.6,.17,2.6);
  q.courses([1.7,.72],[-1.7,.72],.18,2.7,.8,.42,0xd3c4a2);q.use(0xc4b490);q.box(0,.18,1.0,3.4,2.5,.5);for(const e of[-1,1]){q.use(0xd3c4a2);q.box(e*1.5,.18,.35,.4,2.5,1.1);doric(q,e*1.42,.18,-.95,2.5,.17,c,1,1,true)}
  for(const [w,d,u,v] of[[2.5,.18,0,-.6],[2.5,.18,0,.6],[.18,1.2,-1.16,0],[.18,1.2,1.16,0]]){q.use(0xbcae96);q.box(u,.18,v,w,.62,d);q.use(0xd3c4a2);q.box(u,.8,v,w+.06,.08,d+.08)}k.box(2.2,.04,1.1,{p:[0,.72,0],c:0x2f6470,m:.1,ro:.12,w:0});
  // two bronze lion heads pour the water
  for(const e of[-.6,.6]){k.ball(.19,{p:[e,1.38,.66],s:[1,1.05,.6],...BRONZE},12);k.ball(.10,{p:[e,1.33,.54],s:[1,.8,1],...BRONZE},8);for(const o of[-1,1])k.ball(.05,{p:[e+o*.13,1.53,.62],...BRONZE},6);k.bar([e,1.3,.5],[e,.72,.26],.025,{c:0xb9d6dc,m:.1,ro:.1,w:0},5)}
  q.use(c);q.box(0,2.68,-.05,3.4,.24,2.6,{under:true});q.box(0,2.92,-.05,3.7,.1,2.9,{under:true});
  // the gable looks at the water
  q.within(at(0,0,-.05,1.5708),()=>{q.tiles(-1.55,1.55,3.9,.85,3.02,{step:.36,row:.45});q.use(c);gable(q,-1.4,1.75,3.0,.8,-1);gable(q,1.4,1.75,3.0,.8,1)});
  amphora(k,-1.5,.15,-1.6,1,[.05,1,.05]);amphora(k,1.1,.15,-1.7,.9,[.05,2,.05]);
  put(k,x,z,ry);place(still,q,at(x,height(x,z),z,ry));solid({x,z,hx:1.9,hz:1.5,ry});COL.push({stone:true,x,z,r:1.5,y0:height(x,z)-1,y1:height(x,z)+3.2})
}
// The tomb of Publius Varus at Assos, 1st century BC: a plain block of the local stone under a tall curved roof, with benches in
// front for those who came to remember him.
function memorial(M: Masonry,still: Still){
  const {x,z,ry}=SHRINE,g=height(x,z),f=at(x,g,z,ry),k=new Timber(),c=new Cut();
  around(M,f,4,2.3,-1,.2,{h:.6,s:1.5,t:.8});around(M,f,4,1.95,.2,.5,{h:.3,s:1.3,t:.7,k:1.05});around(M,f,4,1.72,.5,3.0,{h:.5,s:1.1,k:1.12,open:i=>i===2?[{x:0,w:1,y0:.5,y1:2.1}]:[]});let y=cornice(M,f,4,1.6,3.0,[[.22,.22],[.42,.24]],.36);
  for(let i=0;i<7;i++){const w=1.75*(1-i/7)**.6;around(M,f,4,w,y,y+.36,{h:.36,s:1,t:Math.min(.8,w),k:1.02});y+=.35}
  c.use(0xf8eed4);c.turn(0,y-.15,0,[[.42,0],[.3,.2],[.34,.45],[.42,.7],[.22,1.0],[.08,1.15],[.14,1.35],[0,1.5]],LIGHT?7:14);for(const e of[-1,1]){c.use(0xf8eed4);c.box(e*1.35,.5,-1.72,.34,2.4,.2);c.turn(e*1.05,.0,-3.0,[[.3,0],[.22,.15],[.2,.9],[.32,1.05],[.3,1.2],[0,1.2]],LIGHT?6:12);M.m.copy(f);M.box(.5,.45,2,{p:[e*1.9,.35,-3.2],tint:tone(1.1),rough:.03})}
  both(still,k,c,f);solid({x,z,hx:2.2,hz:2.2,ry});COL.push({stone:true,x,z,r:1.8,y0:g-1,y1:g+4.6})
}
// The mound of Protesilaos, the first Greek to die at Troy. Such mounds stood near the shore for sailors to see.
function tomb(M: Masonry,still: Still){
  const {x,z,r}=TOMB,n=LIGHT?16:34,k=new Timber(),c=new Cut();
  for(let i=0;i<n;i++){const a=i/n*6.283,u=x+Math.sin(a)*r,v=z+Math.cos(a)*r;M.m.copy(at(u,height(u,v),v,a));for(let j=0;j<2;j++)M.box(3.1,.8,.9,{p:[(j-.5)*.8,-.05+j*.8,-j*.18],rough:.06,b:.07,tint:tone(1)})}
  const g=height(x,z),f=at(x,g,z,.1);M.m.copy(f);M.box(2.9,.5,2.4,{p:[0,.05,0],tint:tone(1.1),rough:.03});M.box(2.3,.5,1.8,{p:[0,.5,0],tint:tone(1.15),rough:.03});M.box(1.6,4.4,.55,{p:[0,2.95,0],tint:tone(1.2),rough:.02});M.box(2.0,.35,.8,{p:[0,5.3,0],tint:tone(1.2),rough:.02});
  c.use(0xf6e6c2);c.tri([-1,5.45,.42],[1,5.45,.42],[0,6.2,.42]);c.tri([1,5.45,-.42],[-1,5.45,-.42],[0,6.2,-.42]);c.quad([-1,5.45,-.42],[-1,5.45,.42],[0,6.2,.42],[0,6.2,-.42]);c.quad([1,5.45,.42],[1,5.45,-.42],[0,6.2,-.42],[0,6.2,.42]);k.add(figure('god'),{p:[0,1.5,.32],s:[1,1,.45],...flat(0xfffaec)});
  both(still,k,c,f,.15);COL.push({stone:true,x,z,r:.7,y0:g-.5,y1:g+4});solid({x,z,r:1.4})
}

// ---------- the beach ----------
function jetty(still: Still){
  const [[x,z0],[,z1]]=JETTY,L=z0-z1,k=new Timber(),y=2.02;
  for(let i=0;i<L/.32;i++)k.box(3.5+own(-.16,.16),.075,.295,{p:[own(-.06,.06),y+own(-.012,.012),-i*.32],r:[0,own(-.012,.012),0],...wood([WOOD,PALE,0x7a5a3a,0x8f6f4c][own(0,4)|0])});
  for(let i=0;i<=L/3.2;i++){for(const e of[-1,1]){k.bar([e*1.80,-3,-i*3.2],[e*1.72,y+(i%2?.55:.95),-i*3.2],.14,wood(DARK),9);if(i%2===0)coil(k,[e*1.72,y+.25,-i*3.2],[e*1.72,y+.5,-i*3.2],.15,.024,5);if(!LIGHT&&i<L/3.2-1)k.bar([e*1.78,-1.2,-i*3.2],[e*1.74,y-.3,-(i+1)*3.2],.07,wood(WOOD),6)}k.box(4,.2,.2,{p:[0,y-.25,-i*3.2],...wood(DARK)});if(!LIGHT)k.bar([-1.75,-.9,-i*3.2],[1.72,y-.4,-i*3.2],.07,wood(WOOD),6)}
  for(const e of[-1,1])k.bar([e*1.6,y-.16,.3],[e*1.6,y-.16,-L],.10,wood(DARK),6);
  // the platform at its end, and what waits there to be loaded
  for(let i=0;i<24;i++)k.box(7.2*Math.sqrt(1-((i-11.5)/13.5)**2),.075,.295,{p:[0,y+.01,-L-3.6+i*.31],...wood([PALE,WOOD,0x7a5a3a][i%3])});
  if(!LIGHT)for(let i=0;i<8;i++){const a=i*.7854+.39;k.bar([Math.sin(a)*3.1,-6,-L+Math.cos(a)*3.1],[Math.sin(a)*3.05,y+.02,-L+Math.cos(a)*3.05],.13,wood(DARK),8)}
  place(still,k,at(x,0,z0));
  // a rowing boat tied to it, in the shallows
  {const q=new Timber();dinghy(q,4.4,0x8f3d2c);cord(q,[[0,.75,2.2],[-.7,.65,2.7],[-1.35,1.9,3.0]],.02,{},8,4);place(still,q,at(x+3.2,-.12,z0-12,.06))}
}
// Nets drying, jars and crates between the houses and the water.
function strand(put: Put){
  for(const [x,z,ry] of [[-11,-60.5,.2],[13,-60,-.25],[33,-61,.1]]){const k=new Timber();for(const u of[-2.4,0,2.4])k.bar([u,-.3,0],[u+own(-.05,.05),1.9,0],.055,wood(DARK),6);k.bar([-2.6,1.8,0],[2.6,1.84,0],.035,wood(PALE),6);
    for(let i=0;i<=13;i++)cord(k,[[-2.4+i*.37,1.8,0],[-2.3+i*.35,1.0-.12*Math.sin(i*.24*3),.16],[-2.4+i*.37,.12,.32]],.010,{c:0x8f8a6a},6,3);for(let j=0;j<8;j++)cord(k,Array.from({length:7},(_,i)=>[-2.4+i*.8,1.62-j*.2-.06*Math.sin(i*1.6),.02+j*.04]),.010,{c:0x8f8a6a},12,3);
    for(let i=0;i<7;i++)k.ball(.075,{p:[-2.3+i*.76,.10,.33],c:0xb4623a,m:0,ro:.8,w:.02},8);put(k,x,z,ry);solid({x,z,hx:2.6,hz:.2,ry,top:1.8})}
  for(const [x,z] of [[6.4,-58.5],[7,-58.9],[-9,-57],[29.5,-58],[-28,-60],[48.5,-60]]){const k=new Timber();amphora(k,0,-.05,0,own(.85,1.05),[own(-.08,.08),own(0,6),own(-.08,.08)]);amphora(k,.5,-.05,.2,.9,[own(-.08,.08),own(0,6),1.5]);crate(k,.8,.5,.6,[-.8,.25,.1],own(0,3),own(0,5)|0);put(k,x,z);solid({x:x-.2,z,r:.85,top:.9})}
}

// Where fires burn all day: [x, y, z, size]. The game sets them alight (see weather() in loop.ts).
export const flames=(): [number,number,number,number][]=>{const [a,b]=GATE;const [x,z]=LIGHTHOUSE,y=height(x,z)+37.1;return[[x,y,z,1.9],[x+.5,y,z-.3,.95],[x-.4,y,z+.4,.95],[a[0],height(...a)+4.2,a[1],.45],[TORCH[0]+b[0],TORCH[1]+height(...b),TORCH[2]+b[1],.6]]};
const TORCH=[1.21,14.3,1.74];// in his raised hand, from the foot of the beacon
// How often the first buildings here drew from the shared dice: all but the town, and the town. Later rocks and trees, some of
// them solid, lie where they do because of it, so these draws are made up for.
const DRAWN=LIGHT?137154:139184,TOWN=216;
const skip=(n: number)=>{while(n--)lr()};
// The near shore, before the cover on the beach is laid.
export function monuments(M: Masonry,still: Still,put: Put){
  uncounted(()=>{die=7;
    lighthouse(M,still);beacon(M,still,GATE[0],.35,false);beacon(M,still,GATE[1],.35,true);wreck(still,-41,-104);
    porch(still,put);fountain(still,put);memorial(M,still);tomb(M,still);
    // The moles are faced with blocks and end in the beacons.
    for(const [[a,b],[c,e]] of MOLES){const L=Math.hypot(c-a,e-b),ry=Math.atan2(c-a,e-b);for(const q of[-1,1])wall(M,at((a+c)/2,0,(b+e)/2,ry+q*1.5708),L,-3.2,2.15,{z:2.35,h:.78,s:1.9,t:.8,lean:.05,stain:.7,floor:0,k:1});M.m.copy(at(a,0,b,ry));if(!LIGHT)for(let s=0;s<L-.2;s+=1.5)for(let i=0;i<3;i++)M.slab(-2.2+i*1.47,1.85,s,-2.2+(i+1)*1.47,2.16+own(-.04,.05),Math.min(L,s+1.5),{vis:8,tint:tone(1),b:.04,out:.015,floor:-99})}
    harbour(M,still);colonnade(still);mausoleum(M,still);jetty(still);strand(put)});
  skip(DRAWN)
}
// The far shore.
export function acropolis(still: Still){uncounted(()=>{die=31;town(still);temple(still)});skip(TOWN)}
