// What every vessel of the Crossing is built from: the measures the fight uses, the drawn shape of a hull, and ways to lay
// planks, belts, posts and cloth on it. Every hull points along z, with the waterline at y = 0.
import * as T from 'three';
import {V,clamp,hash,noise} from './core.ts';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {normals} from './fast.ts';
import {LIGHT} from './light.ts';
import {Timber,amphora,cord,mark,paint} from './wagons.ts';
import type {Geometry,PartOptions} from './types.ts';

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

export const WOOD=0x6b482d,DARK=0x4a3222,PALE=0x86603d,ROPE=0xc7a878,TAR=0x1d1815;
export const RED=0xa8351f,OCHRE=0xcf983a,TEAL=0x2f716c,WHITE=0xdccfb2;
export const wood=(c: number,o={}): PartOptions=>({c,m:0,ro:.9,w:.16,...o});
// Paint that has flaked down to the wood in places, and pitch.
export const coat=(c: number,o={}): PartOptions=>({c,m:0,ro:.72,w:.42,...o}),flat=(c: number,o={}): PartOptions=>({c,m:0,ro:.85,w:.02,...o});
export const BRONZE={c:0xb9853c,m:.85,ro:.36,w:.35},IRON={c:0x4b4744,m:.65,ro:.55,w:.6},ROPES={c:ROPE,m:0,ro:1,w:.115};

type P3=[number,number,number];
// ---------- near and far ----------
// One model holds what is seen up close and what stands for it far away, in this order: 0 only up close, 1 always, 2 always
// and in the shadow, 3 only far away and in the shadow. So every way to draw it is one run of triangles, and boats.ts picks it.
// `lod` says where 1, 2 and 3 begin.
const boxes=new Map<string,number[]>();
export class Hewn extends Timber{
  declare marks: [number,number][];
  constructor(){super();this.marks=[[0,2]]}
  // What follows belongs to this part.
  part(n: number){this.marks.push([this.g.length,n]);return this}
  // A squared timber with its edges taken off. The light rounds them, so 44 triangles do.
  box(w: number,h: number,d: number,o: PartOptions={}){
    if(LIGHT)return super.box(w,h,d,o);const b=Math.min(o.b??Math.min(w,h,d)*.16,w*.45,h*.45,d*.45),S=[w/2,h/2,d/2],P: number[]=[],N: number[]=[];
    // Corner q of the box on the face that looks along a, and the list of triangles, which is the same for all.
    let T0=boxes.get('');if(!T0){T0=[];const tri=(i: number,j: number,k: number)=>{const at=(v: number)=>{const q=v/3|0,a=v%3,p=[0,1,2].map(e=>(q>>e&1?1:-1)*(e===a?1:.8));return V(...p as P3)},A=at(i),n=A.clone().add(at(j)).add(at(k));if(at(j).sub(A).cross(at(k).sub(A)).dot(n)<0)T0!.push(i,k,j);else T0!.push(i,j,k)};
      for(let a=0;a<3;a++){const u=1<<(a+1)%3,v=1<<(a+2)%3;for(const s of[0,1<<a]){const c=[s,s|u,s|u|v,s|v].map(q=>q*3+a);tri(c[0],c[1],c[2]);tri(c[0],c[2],c[3])}
        const k=(a+1)%3,l=(a+2)%3;for(const q of[0,1<<k,1<<l,1<<k|1<<l]){const r=q|1<<a;tri(q*3+k,r*3+k,r*3+l);tri(q*3+k,r*3+l,q*3+l)}}
      for(let q=0;q<8;q++)tri(q*3,q*3+1,q*3+2);boxes.set('',T0)}
    for(const v of T0){const q=v/3|0,a=v%3;for(let e=0;e<3;e++){const s=q>>e&1?1:-1;P.push(s*(S[e]-(e===a?0:b)));N.push(e===a?s:0)}}
    const g=new T.BufferGeometry() as Geometry;(g as {type: string}).type='RoundedBoxGeometry';g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));return this.add(g,o)}
  done(){
    if(LIGHT)return super.done();const L: Geometry[][]=[[],[],[],[]],lod: number[]=[];let at=0;
    this.g.forEach((g,i)=>{while(at<this.marks.length-1&&this.marks[at+1][0]<=i)at++;L[this.marks[at][1]].push(g)});
    let n=0;for(const l of L){lod.push(n);for(const g of l)n+=g.attributes.position.count}
    const g=mergeGeometries(L.flat()) as Geometry;g.userData={lod:lod.slice(1)};g.computeBoundingSphere();return g}
}
// The drawn shape. Both ends lean out over the water and rise above the rail that the fight knows, which ends short of them.
// t runs from stern to bow, -1 to 1, and v from the keel to the rail, 0 to 1. e is the side.
export class Form{
  declare h: Hull;declare bow: (v: number)=>number;declare stern: (v: number)=>number;declare lift: (z: number)=>number;declare belly: number;
  constructor(h: Hull,bow: Form['bow'],stern: Form['stern'],lift: Form['lift'],belly=.03){Object.assign(this,{h,bow,stern,lift,belly})}
  // The last share is kept, because a column of points asks for the same one.
  declare last: readonly [number,number,number];declare t: number;
  span(t: number){if(t===this.t)return this.last;this.t=t;const s=Math.abs(Math.sin(t*1.5708)),z=t>0?s*this.bow(1):-s*this.stern(1);return this.last=[-this.h.deep*(1-.6*s**5),rail(this.h,z)+this.lift(z),s] as const}
  p(e: number,t: number,v: number,out=0): P3{
    const {h}=this,[y0,y1,s]=this.span(t),full=2+(h.full-2)*Math.min(1,v*2),q=Math.min(1,v*1.22);
    const x=h.b*Math.sqrt(Math.max(0,1-s**full))*(.06+.94*Math.sin(q*1.5708)**(.62+.9*s**6))*(1+this.belly*Math.sin(Math.min(1,v)*3.14159)**2),z=t>0?s*this.bow(v):-s*this.stern(v);
    if(!out)return[e*x,y0+(y1-y0)*v,z];
    const n=this.n(e,t,v);return[e*x+n[0]*out,y0+(y1-y0)*v+n[1]*out,z+n[2]*out]}
  n(e: number,t: number,v: number): P3{
    t=clamp(t,-.985,.985);v=clamp(v,.02,.98);const a=this.p(e,t-.01,v),b=this.p(e,t+.01,v),c=this.p(e,t,v-.01),d=this.p(e,t,v+.01),u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[d[0]-c[0],d[1]-c[1],d[2]-c[2]];
    const x=e*(w[1]*u[2]-w[2]*u[1]),y=e*(w[2]*u[0]-w[0]*u[2]),z=e*(w[0]*u[1]-w[1]*u[0]),l=Math.hypot(x,y,z)||1;return[x/l,y/l,z/l]}
  // The height y as a share of the side, and the place of a point given by z and y.
  v(t: number,y: number){const [a,b]=this.span(t);return clamp((y-a)/(b-a),0,1)}
  where(z: number,y: number): [number,number]{let v=.6,t=0;for(let i=0;i<7;i++){t=Math.sign(z)*Math.asin(Math.min(1,Math.abs(z)/(z>0?this.bow(v):this.stern(v))))/1.5708;v=this.v(t,y)}return[t,v]}
  on(e: number,z: number,y: number,out=0){const [t,v]=this.where(z,y);return this.p(e,t,v,out)}
  // A place on the side with its own axes: x out of the hull, y up it and z along it.
  lay(e: number,z: number,y: number,out=0){const [t,v]=this.where(z,y),n=V(...this.n(e,t,v)),a=V(...this.p(e,t+.01,v)).sub(V(...this.p(e,t-.01,v)));a.addScaledVector(n,-a.dot(n)).normalize();
    const up=V().crossVectors(a,n);return{p:this.p(e,t,v,out) as number[],q:new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(n,up,a)),n}}
}
// A grid over the given columns and rows. tone darkens a corner. skip leaves a hole. Winding follows du x dv.
export function web(k: Timber,us: number[],vs: number[],f: (u: number,v: number,i: number,j: number)=>number[],o: PartOptions,{flip,tone,skip}: {flip?:boolean;tone?:(u: number,v: number,i: number,j: number)=>number;skip?:(u: number,v: number)=>boolean}={}){
  const g=new T.BufferGeometry(),n=us.length,P: number[]=[],S: number[]=[],I: number[]=[];
  vs.forEach((v,j)=>us.forEach((u,i)=>{P.push(...f(u,v,i,j));if(tone)S.push(tone(u,v,i,j))}));
  for(let j=0;j<vs.length-1;j++)for(let i=0;i<n-1;i++){if(skip?.((us[i]+us[i+1])/2,(vs[j]+vs[j+1])/2))continue;const a=j*n+i,b=a+1,c=a+n,d=c+1;flip?I.push(a,c,b,b,c,d):I.push(a,b,c,b,d,c)}
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();k.add(g,o);
  if(tone){const c=k.g.at(-1)!.attributes.color;for(let i=0;i<I.length;i++){const s=S[I[i]];c.setXYZ(i,c.getX(i)*s,c.getY(i)*s,c.getZ(i)*s)}}
  return k}
export const steps=(n: number,a=0,b=1)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
export const few=(n: number,light: number)=>LIGHT?light:n;
// The waterline: weed below it, above it wood that every wave wets again, dark with a ragged edge, and a line of dried salt.
// Rain drew streaks down from the rail.
export const weather=(k: Timber,wet: number,scars: [number,number,number][]=[])=>paint(k,(c,x,y,z)=>{
  const n=noise(z*1.7+x*.4,y*2.3+x),m=noise(z*6.1,y*.7+x*2);c.multiplyScalar(.80+.30*n+.14*m);
  const w=y-wet*(.6+.9*noise(z*.9,x)),up=.16+.34*noise(z*2.3+7,x);
  if(w<up){const q=o1.setHex(0x9a917f);if(w>up-.10)c.lerp(q,.42*(.4+m));else c.multiplyScalar(.46+.12*n)}
  if(w<.04)c.lerp(o1.setHex(m>.5?0x3f4f22:0x26331f).multiplyScalar(.5+.8*m),clamp(.55-w*6,0,.9));
  for(const [a,b,r] of scars){const d=Math.hypot(z-a,y-b)/r+(n-.5)*.7;if(d<1)c.multiplyScalar(1-.84*(1-d)**.5)}});
const o1=new T.Color();
// The planking of one side, strake by strake and each of several planks: gaps, butts and colours of their own.
// `edges` gives the seams by hand. `far` leaves out gaps and butts, for the ship seen from afar.
export function strakes(k: Timber,F: Form,e: number,n: number,look: (v: number,j: number)=>PartOptions,{v0=0,v1=1,out=0,lap=0,cuts=4,nu=72,gap=.022,inside=false,wet=.16,scars,far=LIGHT,edges}: {v0?:number;v1?:number;out?:number;lap?:number;cuts?:number;nu?:number;gap?:number;inside?:boolean;wet?:number;scars?:[number,number,number][];far?:boolean;edges?:number[]}={}){
  if(LIGHT){cuts=1;nu=Math.ceil(nu/4)}if(edges)n=edges.length-1;const rows=far?[0,1]:lap?[0,.12,1]:[0,.10,.90,1];
  for(let j=0;j<n;j++){const a=edges?edges[j]:v0+(v1-v0)*j/n,b=edges?edges[j+1]:v0+(v1-v0)*(j+1)/n,ends=[-1];for(let i=1;i<cuts;i++)ends.push(-1+2*(i+(hash(j*7+i,e*3+n)-.5)*.62+(j%2-.5)*.4)/cuts);ends.push(1);
    for(let i=0;i<ends.length-1;i++){const [p,q]=[ends[i],ends[i+1]],m=Math.max(2,Math.round((q-p)/2*nu)),us=far?steps(m,p,q):[p,...steps(m,p+.005,q-.005),q],tone=.80+.38*hash(i*13+j,e+5),jut=(hash(i+j*5,e+9)-.5)*.012;
      const dark=(c: number,w: number)=>!far&&((lap?w===0:w===0||w===3)||c===0&&i>0||c===us.length-1&&i<ends.length-2);
      // One plank is so narrow that a single direction out of the hull serves its whole width.
      const P=us.map((u,c)=>{const d=F.n(e,u,(a+b)/2);return rows.map((r,w)=>{const o=out+jut+lap*(1-r)*(!far&&(lap?w===0:w===0||w===3)?0:1)-(dark(c,w)&&!(lap&&w===0)?gap:0),x=F.p(e,u,a+(b-a)*r);return[x[0]+d[0]*o,x[1]+d[1]*o,x[2]+d[2]*o]})});
      web(k,us,rows,(_u,_r,c,w)=>P[c][w],look((a+b)/2,j),{flip:e>0!==inside,tone:(_u,_r,c,w)=>dark(c,w)?.24:tone});
      weather(k,wet,scars)}}}
// A timber that runs along the side at share v of its height: tall half the height, out how far it stands off.
export function belt(k: Timber,F: Form,e: number,v: number,tall: number,out: number,o: PartOptions,{t0=-1,t1=1,nu=64,back=-.03}={}){
  const S=LIGHT?[[back,-tall],[out,-tall],[out,tall],[back,tall]]:[[back,-tall],[out*.8,-tall],[out,-tall*.6],[out,tall*.6],[out*.8,tall],[back,tall],[back,-tall]];
  const us=steps(few(nu,14),t0,t1),L=us.map(u=>{const p=F.p(e,u,v),q=F.n(e,u,v),l=Math.hypot(q[0],q[2])||1;return[p[0],p[1],p[2],q[0]/l,q[2]/l]});
  web(k,us,S.map((_,i)=>i),(_u,j,i)=>{const [x,y,z,a,b]=L[i];return[x+a*S[j][0],y+S[j][1],z+b*S[j][0]]},o,{flip:e>0});
  if(!o.m)paint(k,(c,x,y,z)=>c.multiplyScalar(.74+.44*noise(z*2.3+x,y*3)))}
// A shaped timber through points. size gives half its breadth along side and half its depth; carve swells the skin at an angle.
export function limb(k: Timber,pts: number[][],size: (u: number)=>[number,number],o: PartOptions,{n=pts.length*5,m=8,side=[1,0,0],box=false,carve,tone}: {n?:number;m?:number;side?:number[];box?:boolean;carve?:(u: number,a: number)=>number;tone?:(u: number,a: number)=>number}={}){
  if(LIGHT){n=Math.min(n,pts.length*2);m=Math.min(m,6);carve=tone=undefined}
  const c=new T.CatmullRomCurve3(pts.map(p=>V(...p as P3))),X=V(...side as P3),S=box?[[1,-.72],[1,.72],[.72,1],[-.72,1],[-1,.72],[-1,-.72],[-.72,-1],[.72,-1],[1,-.72]]:steps(m).map(a=>[Math.cos(a*6.2832),Math.sin(a*6.2832)]);
  const F=steps(n).map(u=>{const p=c.getPoint(u),d=c.getTangent(u),x=X.clone().addScaledVector(d,-X.dot(d)).normalize();return{p,x,y:V().crossVectors(d,x),s:size(u)}});
  // An empty ring at either end shuts it.
  web(k,[0,...steps(n),1],S.map((_,i)=>i),(u,j,i)=>{const {p,x,y,s}=F[clamp(i-1,0,n)],w=i===0||i===n+2?0:carve?carve(u,j/(S.length-1)):1,q=S[j];return p.clone().addScaledVector(x,q[0]*s[0]*w).addScaledVector(y,q[1]*s[1]*w).toArray()},o,{flip:true,tone:tone&&((u,j)=>tone!(u,j/(S.length-1)))});
  if(o.w===.16)mark(k,V().subVectors(F[n].p,F[0].p),F[0].p);
  return k}
// Deck boards laid fore and aft between the sides, in lengths, with a gap between them.
export function planks(k: Timber,h: Hull,y: number,z0: number,z1: number,w=.30,cuts=3,cs=[WOOD,PALE,0x7a5a3a],half=(z: number)=>beam(h,z)){
  const n=Math.floor(h.b*2/w);if(LIGHT)cuts=1;
  for(let i=0;i<n;i++){const x=-h.b+(i+.5)*w;let a=z1,b=z0;for(let z=z0;z<=z1;z+=.25)if(half(z)>Math.abs(x)+.12){a=Math.min(a,z);b=Math.max(b,z)}if(b-a<.4)continue;
    const at=[a];for(let j=1;j<cuts;j++)at.push(a+(b-a)*(j+(hash(i,j*3+n)-.5)*.6)/cuts);at.push(b);
    for(let j=0;j<at.length-1;j++){const o={p:[x,y+(hash(i,j)-.6)*.012,(at[j]+at[j+1])/2],...wood(cs[(i*2+j)%cs.length])},l=at[j+1]-at[j]-.012;LIGHT?k.box(w-.014,.07,l,{...o,p:[o.p[0],o.p[1]-.035,o.p[2]]}):k.add(board(w-.014,l),o)}}}
// A board of a deck: its top and the worn edges round it. Nobody sees it from below.
function board(w: number,l: number){const a=w/2,b=l/2,c=.014,d=-.045,g=new T.BufferGeometry() as Geometry,R=[[-a+c,0,-b+c],[a-c,0,-b+c],[a-c,0,b-c],[-a+c,0,b-c],[-a,d,-b],[a,d,-b],[a,d,b],[-a,d,b]],P: number[]=[],N: number[]=[];
  for(const [i,x,z] of[[0,0,0],[2,0,0],[4,0,-1],[5,0,-1],[6,1,0],[7,1,0],[8,0,1],[9,0,1],[10,-1,0],[11,-1,0]]){const e=(i-4)>>1,f=(e+1)%4,t=i===0?[0,2,1]:i===2?[0,3,2]:i&1?[e,f+4,e+4]:[e,f,f+4];for(const v of t){P.push(...R[v]);N.push(v>3?x*.8:0,v>3?.6:1,v>3?z*.8:0)}}
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));return g}
// Cloth. dye(colour, u, v) paints it before the light finds out where it is. The material shows both of its sides.
export function canvas(k: Timber,f: (u: number,v: number)=>number[],c: number,nu: number,nv: number,{skip,dye,move}: {skip?:(u: number,v: number)=>boolean;dye?:(c: T.Color,u: number,v: number)=>unknown;move?:(u: number,v: number)=>number}={}){
  if(LIGHT){nu=Math.max(3,Math.ceil(nu/4));nv=Math.max(3,Math.ceil(nv/4))}
  const n=nu+1,gone=new Uint8Array(nu*nv),P=new Float32Array(n*(nv+1)*3),N=new Float32Array(P.length),D=new Float32Array(P.length),I: number[]=[],o=new T.Color(),base=new T.Color(c),W=new Float32Array(n*(nv+1));
  if(skip)for(let j=0;j<nv;j++)for(let i=0;i<nu;i++)if(skip((i+.5)/nu,(j+.5)/nv))gone[j*nu+i]=1;
  const hole=(i: number,j: number)=>i>=0&&j>=0&&i<nu&&j<nv?gone[j*nu+i]:0;
  for(let j=0,q=0;j<=nv;j++)for(let i=0;i<=nu;i++,q++){let u=i/nu,v=j/nv;const near=skip?hole(i-1,j-1)+hole(i,j-1)+hole(i-1,j)+hole(i,j):0;
    o.copy(base);dye?.(o,u,v);if(near)o.multiplyScalar(.66);D[q*3]=o.r;D[q*3+1]=o.g;D[q*3+2]=o.b;if(move)W[q]=-Math.min(.45,move(u,v)/.4);
    // Corners beside a hole wander, so that a tear is ragged and not cut in squares.
    if(near){const e=Math.min(1,20*Math.min(u,1-u)),d=Math.min(1,20*v);u+=e*(hash(i*7+3,j*5)-.5)*.8/nu;v=Math.min(1,v+d*(hash(i*11,j*3+1)-.5)*.8/nv)}
    P.set(f(u,v),q*3)}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){if(gone[j*nu+i])continue;const a=j*n+i;I.push(a,a+n,a+1,a+1,a+n,a+n+1)}
  normals(P,I,N);const m=I.length,g=new T.BufferGeometry() as Geometry,p=new Float32Array(m*3),q=new Float32Array(m*3),d=new Float32Array(m*3),A=new Float32Array(m*4);
  for(let i=0;i<m;i++){const v=I[i];for(let e=0;e<3;e++){p[i*3+e]=P[v*3+e];q[i*3+e]=N[v*3+e];d[i*3+e]=D[v*3+e]}A[i*4]=1;A[i*4+2]=W[v];A[i*4+3]=.121}
  for(const [name,a,e] of[['position',p,3],['normal',q,3],['color',d,3],['aMat',A,4]] as const)g.setAttribute(name,new T.BufferAttribute(a,e));k.g.push(g)}
// A line drawn on cloth with thread or tape, a little proud of it on both sides.
export const stitch=(k: Timber,f: (u: number,v: number)=>number[],a: number[],b: number[],r: number,c: number,n=14)=>cord(k,steps(n).map(i=>f(a[0]+(b[0]-a[0])*i,a[1]+(b[1]-a[1])*i)),r,{c,w:.12},n,3);
// A javelin or an arrow that stuck, with its feathers.
export function dart(k: Timber,at: number[],n: number[],long=.9,c=0x8d2b1e){
  const d=V(...n as P3).add(V(hash(at[2]*90|0,3)-.5,.35+.3*hash(at[2]*70|0,1),hash(at[2]*50|0,2)-.5).multiplyScalar(.8)).normalize(),p=V(...at as P3),q=(l: number)=>p.clone().addScaledVector(d,l).toArray();
  k.bar(q(-.1),q(long),.013,wood(PALE),4);if(LIGHT)return;const s=V().crossVectors(d,V(0,1,0)).normalize(),u=V().crossVectors(s,d);
  for(let i=0;i<3;i++){const a=i*2.094,w=s.clone().multiplyScalar(Math.cos(a)*.06).addScaledVector(u,Math.sin(a)*.06),e=(l: number,r: number)=>V(...q(l) as P3).addScaledVector(w,r).toArray();web(k,[0,1],[0,1],(x,y)=>e(long-.24+x*.2-y*.05,y),flat(c))}}
// A carved and painted eye on the bow.
export function eye(k: Timber,F: Form,e: number,z: number,y: number,r: number){
  const {p,q}=F.lay(e,z,y,.02),put=(s: number[],o: PartOptions,du=0,out=0)=>k.ball(r,{p:V(out,0,du).applyQuaternion(q).add(V(...p as P3)).toArray(),q,s,...o},r<.2?8:12);
  put([.14,.74,1.5],coat(0x14100d));put([.20,.60,1.32],coat(0xe6dcc4,{w:.05}));put([.34,.46,.46],coat(TEAL,{w:.05}),r*.12);put([.42,.24,.24],flat(0x0c0908),r*.14);
  const at=(u: number,v: number)=>V(.05,v*r,u*r).applyQuaternion(q).add(V(...p as P3)).toArray();
  limb(k,[at(-2.3,.75),at(-1.2,.98),at(0,1.08),at(1.2,.7),at(1.9,-.1)],u=>[r*.13*Math.sin(.4+u*2.4),r*.13*Math.sin(.4+u*2.4)],coat(RED),{n:r<.2?7:14,m:r<.2?4:6});limb(k,[at(-1.7,-.05),at(-.7,-.62),at(.5,-.6),at(1.7,-.1)],()=>[r*.07,r*.07],coat(OCHRE),{n:r<.2?5:10,m:r<.2?3:5})}
// A round shield hung on the side, by its middle, the way it faces and its size.
export function disc(k: Timber,p: number[],q: T.Quaternion,r: number,field: number,ring: number,kind=0){
  const n=few(r<.4?14:24,8),R=LIGHT?[[0,.10],[.56,.07],[.6,.07],[1,.02]]:r<.4?[[0,.17],[.2,.085],[.22,.085],[.57,.075],[.59,.073],[.93,.04],[.95,.045],[1,.04]]:[[0,.17],[.14,.15],[.2,.08],[.24,.09],[.55,.075],[.60,.07],[.88,.03],[.90,.05],[1,.04],[1,-.02]],a=new T.Color(field),b=new T.Color(ring),br=new T.Color(0xb9853c);
  web(k,steps(n),R.map((_,i)=>i),(u,j)=>V(R[j][1],Math.sin(u*6.2832)*R[j][0]*r,Math.cos(u*6.2832)*R[j][0]*r).applyQuaternion(q).add(V(...p as P3)).toArray(),{c:0xffffff,m:0,ro:.6,w:.35});
  const c=k.g.at(-1)!.attributes.color,s=k.g.at(-1)!.attributes.position,w=V(),i=q.clone().invert(),o=V(...p as P3);
  for(let j=0;j<c.count;j++){w.fromBufferAttribute(s,j).sub(o).applyQuaternion(i);const l=Math.hypot(w.y,w.z)/r,an=Math.atan2(w.y,w.z),x=!LIGHT&&(l<.21||l>.94)?br:kind===0?(l>.58?b:a):kind===1?(Math.sin(an*4+.4)>0?a:b):(Math.sin(an*8+l*5)>.2&&l>.3?b:a);c.setXYZ(j,x.r,x.g,x.b)}}
// A shape cut from other cloth and sewn on both sides: g bends its own square onto the cloth, d is the way it stands off.
export const badge=(k: Timber,f: (u: number,v: number)=>number[],g: (a: number,b: number)=>number[],d: number[],c: number,nu: number,nv: number,move?: (u: number,v: number)=>number)=>{for(const e of[-1,1])canvas(k,(a,b)=>{const [u,v]=g(a,b),p=f(u,v);return[p[0]+d[0]*e,p[1]+d[1]*e,p[2]+d[2]*e]},c,nu,nv,{dye:(o,a,b)=>o.multiplyScalar(.82+.28*noise(a*9,b*7)),move:move&&((a,b)=>move(...g(a,b) as [number,number]))})};
// The crescent and the sun, on cloth w wide and h high, r across, their middle at share m of its height.
export function moon(k: Timber,f: (u: number,v: number)=>number[],w: number,h: number,r: number,m: number,d: number[],c: number,move?: (u: number,v: number)=>number){
  if(LIGHT)d=d.map(a=>a*10);// Coarse cloth would poke through it.
  const put=(x: number,y: number)=>[.5+x/w,m-y/h];
  badge(k,f,(a,b)=>{const t=-3.45+3.76*a,q=r*(1-.34*b*Math.sin(3.14159*a)**.75);return put(Math.cos(t)*q,Math.sin(t)*q)},d,c,few(28,40),3,move);
  badge(k,f,(a,b)=>{const t=a*6.28318,q=r*.36*b;return put(Math.cos(t)*q,Math.sin(t)*q+r*.42)},d,c,few(22,32),2,move)}
// A jar with half the faces of the wagons' own, for cargo that lies about on a deck.
export function jug(k: Timber,x: number,y: number,z: number,s=1,r=[0,0,0],c=0xb0603a){
  if(LIGHT){amphora(k,x,y,z,s,r,c);return}
  const o={p:[x,y,z],r,c,m:0,ro:.85,w:.135},up=V(0,1,0).applyEuler(new T.Euler(...r as P3)),put=()=>mark(k,up,V(x,y,z));
  k.add(new T.LatheGeometry([[0,0],[.05,.04],[.10,.20],[.165,.39],[.188,.56],[.14,.73],[.062,.82],[.054,.915],[.077,.945],[.045,.95],[0,.90]].map(a=>new T.Vector2(a[0]*s,a[1]*s)),11),o);put();
  for(const e of[-1,1]){k.add(new T.TubeGeometry(new T.CatmullRomCurve3([[.05,.905],[.142,.875],[.128,.715]].map(a=>V(e*a[0]*s,a[1]*s,0))),5,.0165*s,4),o);put()}}
