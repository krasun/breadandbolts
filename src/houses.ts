// The houses of the two villages, their yards and the square. One set of masons' and carpenters' tools, two kits: at the Mountain
// Gates fieldstone, logs, roofs of slate, shingle and thatch with old snow on them, at the Crossing whitewash, blue wood and
// red tiles. The footprint, the door and what people and bolts meet come from HOUSES in place.ts. Only looks are made up here,
// and they grow upwards and outwards where nobody walks.
import * as T from 'three';
import {clamp,fbm,noise,sstep} from './core.ts';
import {LIGHT} from './light.ts';
import {solid} from './bodies.ts';
import {GATES,HOUSES,at} from './place.ts';
import {normals} from './fast.ts';
import {Timber,RIG,amphora,coil,cord,crate,hue,mark,nail,paint,sheet,sway,wheel} from './wagons.ts';
import {COL,OBST,STATION,deal,height} from './world.ts';
import {Masonry} from './world.ts';
import type {House} from './place.ts';
import type {PartOptions,XYZ} from './types.ts';

type Put=(k: Timber,x: number,z: number,ry?: number,dy?: number)=>void;
type Stand=(x: number,z: number,ry?: number,dy?: number)=>unknown;
// A surface to build on: along it, up it, and out of it. Always right-handed.
type Face=(u: number,y: number,o: number)=>number[];
interface Hole{u0:number;u1:number;y0:number;y1:number}

const WOOD=0x6b482d,DARK=0x4a3222,PALE=0x86603d,GREYED=0x7a6a56,IRON={c:0x3a3633,m:.7,ro:.6,w:.5},GLOW={m:0,ro:1,w:0};
const wood=(c: number,o={})=>({c,m:0,ro:.9,w:.16,...o});
const flat=(c: number,o={})=>({c,m:0,ro:.95,w:.02,...o});
const lime=(c: number)=>({c,m:0,ro:.96,w:.16});
// Lime this dark would pass for timber in the shader (see hullMat), so stains stop short of it.
const pale=(c: T.Color)=>{if(c.r<.375)c.r=.375;return c};
// Own dice, so that nothing here moves a rock or a raider.
let dice=1;const q=(a=0,b=1)=>{dice=Math.imul(dice^dice>>>15,dice|1);dice^=dice+Math.imul(dice^dice>>>7,dice|61);return a+(b-a)*(((dice^dice>>>14)>>>0)/4294967296)};
const pick=<A>(l: A[])=>l[Math.min(l.length-1,q()*l.length|0)];
const STONE=[0xb9b2a4,0xa7a196,0xc6bfae,0x8b857a,0xb0a48f].map(c=>new T.Color(c)),SLATE=[0x8d8a86,0x77756f,0xa19c92,0x67655f,0x99907f].map(c=>new T.Color(c));
const COAST=STONE.map(c=>c.clone().multiply(new T.Color(1.40,1.35,1.24)));
const LOCAL=GATES?STONE:COAST;
const tone=(list: T.Color[],a=.78,b=1.12)=>pick(list).clone().multiplyScalar(q(a,b));
const c1=new T.Color(),into=(c: T.Color,to: number,t: number)=>c.lerp(hue(to),clamp(t));

// ---------- tools ----------
// Boards and tiles come in thousands. They are written straight into one list per house, which takes a fifth of the time.
class Bulk{
  declare k: Timber;declare n: number;declare P: Float32Array;declare N: Float32Array;declare C: Float32Array;declare A: Float32Array;
  constructor(k: Timber){this.k=k;this.n=0;this.P=new Float32Array(3e5);this.N=new Float32Array(3e5);this.C=new Float32Array(3e5);this.A=new Float32Array(4e5)}
  room(n: number){if((this.n+n)*3<=this.P.length)return;for(const a of['P','N','C','A'] as const){const b=new Float32Array(this[a].length*2);b.set(this[a]);this[a]=b}}
  mesh(p: ArrayLike<number>,I: ArrayLike<number> | undefined,n: ArrayLike<number>,o: PartOptions,code: number,c?: ArrayLike<number>){if(!c)c1.set(o.c!);const w=o.w!,r=o.ro!,m=o.m!,L=I?I.length:p.length/3;this.room(L);const {P,N,C,A}=this;let j=this.n*3,a=this.n*4;
    for(let e=0;e<L;e++){const i=(I?I[e]:e)*3;for(let d=0;d<3;d++){P[j+d]=p[i+d];N[j+d]=n[i+d]}if(c){C[j]=c[i];C[j+1]=c[i+1];C[j+2]=c[i+2]}else{C[j]=c1.r;C[j+1]=c1.g;C[j+2]=c1.b}j+=3;A[a]=r;A[a+1]=m;A[a+2]=code;A[a+3]=w;a+=4}this.n+=L}
  done(){if(!this.n)return;const g=new T.BufferGeometry();for(const [n,a,s] of[['position',this.P,3],['normal',this.N,3],['color',this.C,3],['aMat',this.A,4]] as [string,Float32Array,number][])g.setAttribute(n,new T.BufferAttribute(a.subarray(0,this.n*s),s));this.k.g.push(g as never)}
}
let bulk: Bulk | null=null;
const begin=()=>{const k=new Timber();bulk=new Bulk(k);return k},finish=()=>{bulk?.done();bulk=null};
// Which way the fibre runs and where the heart of the log lay, as mark() writes it.
const note={g:[{attributes:{aMat:{array:[0,0,0,0]}}}]},fibre=(ax: T.Vector3,heart: T.Vector3)=>{mark(note as unknown as Timber,ax,heart);return note.g[0].attributes.aMat.array[2]};
const SIDES=[0,1,2,3,4,5].map(f=>{const a=f>>1,s=f&1?1:-1,u=(a+1)%3,v=(a+2)%3;return[[-1,-1],[1,-1],[1,1],[-1,1]].map(([p,r])=>{const c=[0,0,0];c[a]=s;c[u]=p*s;c[v]=r;return c})});
const bx=new T.Vector3(),by=new T.Vector3(),bz=new T.Vector3();
// Six plain faces round a middle, along the axes bx, by and bz.
function crate6(m: T.Vector3,w: number,h: number,d: number,o: PartOptions){const P: number[]=[],N: number[]=[],I: number[]=[];for(let f=0;f<6;f++){const n=[bx,by,bz][f>>1],s=f&1?1:-1,b=f*4;for(const [x,y,z] of SIDES[f]){P.push(m.x+bx.x*x*w/2+by.x*y*h/2+bz.x*z*d/2,m.y+bx.y*x*w/2+by.y*y*h/2+bz.y*z*d/2,m.z+bx.z*x*w/2+by.z*y*h/2+bz.z*z*d/2);N.push(n.x*s,n.y*s,n.z*s)}I.push(b,b+1,b+2,b,b+2,b+3)}
  const c=c1.set(o.c!),l=d>=w?bz:bx,code=o.w===.16&&c.r<.36?fibre(l,m.clone().addScaledVector(by,q(.02,.05)*(q()<.5?-1:1)).addScaledVector(l===bz?bx:bz,q(-.35,.35)*Math.min(w,d))):0;bulk!.mesh(P,I,N,o,code)}
const steps=(cuts: number[],size: number)=>{const s=[...new Set(cuts)].sort((a,b)=>a-b),r=[s[0]];for(let i=1;i<s.length;i++){const n=Math.max(1,Math.round((s[i]-s[i-1])/size));for(let j=1;j<=n;j++)r.push(s[i-1]+(s[i]-s[i-1])*j/n)}return r};
const inside=(h: Hole[],u: number,y: number)=>h.some(o=>u>o.u0&&u<o.u1&&y>o.y0&&y<o.y1);
// A skin over a face, such as plaster or snow. It ends where keep() falls below zero, with a broken edge as thick as it is.
function coat(F: Face,us: number[],ys: number[],o: PartOptions,{holes=[],keep,lift=()=>0,hue,back=0}: {holes?:Hole[];keep?:(u: number,y: number)=>number;lift?:(u: number,y: number,f: number)=>number;hue?:(c: T.Color,u: number,y: number,f: number)=>unknown;back?:number}){
  const P: number[]=[],C: number[]=[],I: number[]=[],R: number[]=[],RC: number[]=[],n=us.length,fs=new Float32Array(n*ys.length),id=new Int32Array(n*ys.length).fill(-1);
  const vert=(u: number,y: number,f: number)=>{P.push(...F(u,y,lift(u,y,f)));c1.set(o.c!);hue?.(c1,u,y,f);C.push(c1.r,c1.g,c1.b);return P.length/3-1};
  ys.forEach((y,j)=>us.forEach((u,i)=>{fs[j*n+i]=keep?keep(u,y):1}));
  const own=(g: number)=>id[g]<0?id[g]=vert(us[g%n],ys[g/n|0],fs[g]):id[g];
  for(let j=0;j<ys.length-1;j++)for(let i=0;i<n-1;i++){if(inside(holes,(us[i]+us[i+1])/2,(ys[j]+ys[j+1])/2))continue;const a=j*n+i;
    for(const t of (i+j)&1?[[a,a+1,a+n],[a+1,a+n+1,a+n]]:[[a,a+1,a+n+1],[a,a+n+1,a+n]]){
      const up=t.filter(g=>fs[g]>0).length;if(!up)continue;if(up===3){I.push(...t.map(own));continue}
      const poly: number[]=[],cut: number[]=[];
      t.forEach((g,e)=>{const h=t[(e+1)%3];if(fs[g]>0)poly.push(own(g));if(fs[g]>0!==fs[h]>0){const w=fs[g]/(fs[g]-fs[h]),u=us[g%n]+(us[h%n]-us[g%n])*w,y=ys[g/n|0]+(ys[h/n|0]-ys[g/n|0])*w;poly.push(vert(u,y,0));cut.push(u,y);if(fs[h]>0)cut.unshift(...cut.splice(2))}});
      for(let e=1;e<poly.length-1;e++)I.push(poly[0],poly[e],poly[e+1]);
      // the broken edge
      const [u0,y0,u1,y1]=cut,A=F(u0,y0,lift(u0,y0,0)),B=F(u1,y1,lift(u1,y1,0)),D=F(u0,y0,back),E=F(u1,y1,back);R.push(...A,...D,...B,...B,...D,...E);c1.set(o.c!);hue?.(c1,(u0+u1)/2,(y0+y1)/2,0);c1.multiplyScalar(.82);for(let e=0;e<6;e++)RC.push(c1.r,c1.g,c1.b)}}
  const add=(P: number[],C: number[],I?: number[])=>{const N=new Float32Array(P.length);normals(P,I||null,N);bulk!.mesh(P,I,N,o,0,C)};
  add(P,C,I);add(R,RC)
}
// A squared timber from a to b, w across and h high. Rough ones cost a tenth of those with worn edges.
// An upright one needs to know which way it faces.
function beam(k: Timber,a: number[],b: number[],w: number,h: number,o: PartOptions,rough=true,out=[1,0,0]){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),z=B.clone().sub(A),L=z.length();z.divideScalar(L);const y=Math.abs(z.y)>.9?new T.Vector3(...out):new T.Vector3(0,1,0),x=y.cross(z).normalize(),m=new T.Matrix4().makeBasis(x,z.clone().cross(x),z);
  const from=(bulk?.n??0)*3,mid=A.add(B).multiplyScalar(.5),fast=(rough||LIGHT)&&bulk?.k===k;
  if(fast){bx.copy(x);bz.copy(z);by.crossVectors(z,x);crate6(mid,w,h,L,o)}
  else{const at={...o,p:mid.toArray(),q:new T.Quaternion().setFromRotationMatrix(m)};rough||LIGHT?k.add(new T.BoxGeometry(w,h,L) as never,at):k.box(w,h,L,at)}
  // Paint fades and flakes along the edges of a board.
  if(o.w===.06){const f=q(.0,.35),s=q(0,50),worn=(c: T.Color,X: number,Y: number,Z: number)=>into(c,0x8a7c68,f*.6+.75*sstep(.58,.80,noise((X+Z)*7+s,Y*1.7+s)));
    if(!fast)paint(k,worn);else{const {P,C,n}=bulk!;for(let i=from;i<n*3;i+=3){c1.setRGB(C[i],C[i+1],C[i+2]);worn(c1,P[i],P[i+1],P[i+2]);C[i]=c1.r;C[i+1]=c1.g;C[i+2]=c1.b}}}}
// A round billet with sawn ends.
function billet(a: number[],b: number[],r: number,n: number,o: PartOptions,ends?: number){const A=new T.Vector3(...a),z=new T.Vector3(...b).sub(A),L=z.length();z.divideScalar(L);bx.set(0,1,0);by.crossVectors(z,bx).normalize();bx.crossVectors(by,z);const P: number[]=[],N: number[]=[],I: number[]=[];
  for(let i=0;i<=n;i++){const t=i/n*6.2832,c=Math.cos(t),s=Math.sin(t),x=bx.x*c+by.x*s,y=bx.y*c+by.y*s,w=bx.z*c+by.z*s;for(const l of[0,L]){P.push(a[0]+x*r+z.x*l,a[1]+y*r+z.y*l,a[2]+w*r+z.z*l);N.push(x,y,w)}if(i<n)I.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3)}
  bulk!.mesh(P,I,N,o,fibre(z,A));if(LIGHT||ends===undefined)return;const E: number[]=[...b],M: number[]=[z.x,z.y,z.z],J: number[]=[];for(let i=0;i<=n;i++){E.push(...P.slice(i*6+3,i*6+6));M.push(z.x,z.y,z.z);if(i<n)J.push(0,i+1,i+2)}bulk!.mesh(E,J,M,flat(ends),0)}
const facing=(F: Face)=>{const a=F(0,0,0);return F(0,0,1).map((v,i)=>v-a[i])};
const qa=new T.Quaternion(),ea=new T.Euler(),slat=(k: Timber,w: number,h: number,d: number,o: PartOptions)=>{if(bulk?.k!==k)return void k.add(new T.BoxGeometry(w,h,d) as never,o);const Q=o.q??qa.setFromEuler(ea.set(...(o.r||[0,0,0]) as XYZ));bx.set(1,0,0).applyQuaternion(Q);by.set(0,1,0).applyQuaternion(Q);bz.set(0,0,1).applyQuaternion(Q);crate6(new T.Vector3(...o.p as XYZ),w,h,d,o)};
// Fieldstones in wandering courses. y0 to top, with holes left open; seen() leaves out what plaster hides.
function rubble(M: Masonry,F: Face,u0: number,u1: number,y0: number,top: (u: number)=>number,{holes=[],big=1,seen,tint=LOCAL,out=0,level=false,floor=M.floor(0,0)}: {level?:boolean;holes?:Hole[];big?:number;seen?:(u: number,y: number)=>boolean;tint?:T.Color[];out?:number;floor?:number}={}){
  const s=big*(LIGHT?2.3:1),end=Math.max(top(u0),top(u1),top((u0+u1)/2)),breaks=[y0,...holes.flatMap(h=>[h.y0,h.y1]).filter(y=>y>y0+.05&&y<end-.05),end],rows=steps(breaks,.215*s).map((y,i,l)=>breaks.includes(y)||i===l.length-1?y:y+q(-.03,.03)*s);
  const seed=q(0,90),wave=(u: number,j: number)=>rows[j]+(breaks.includes(rows[j])?0:.055*s*(noise(u*1.6+seed,j*4.7)-.5));
  for(let j=0;j<rows.length-1;j++){const mid=(rows[j]+rows[j+1])/2;
    let free=[[u0,u1]];for(const h of holes)if(mid>h.y0&&mid<h.y1)free=free.flatMap(([a,b])=>[[a,Math.min(b,h.u0)],[Math.max(a,h.u1),b]].filter(([a,b])=>b-a>.03));
    for(const [a,b] of free)for(let u=a;u<b-.01;){let v=u+q(.17,.52)*s*(q()<.15?1.5:1);if(b-v<.13*s)v=b;const x=u;u=v;const m=(x+v)/2;if(top(m)<rows[j]+.05||seen&&!seen(m,mid))continue;
      // now and then two thin ones lie in place of a thick one
      const cut=!LIGHT&&q()<.16&&v-x>.25?[0,q(.4,.6),1]:[0,1];
      for(let c=0;c<cut.length-1;c++){const g=.011*s,J=()=>q(-.013,.013)*s,y=(u: number,t: number)=>{const a=wave(u,j),b=Math.min(wave(u,j+1),level?Math.min(top(x+.03),top(v-.03)):top(u));return a+(Math.max(b,a+.03)-a)*t},o0=out+q(-.03,.018),t0=cut[c],t1=cut[c+1];
        const P=([[x,t0],[v,t0],[x,t1],[v,t1]] as const).map(([u,t])=>{const e=u===x?1:-1;return[u+e*g+(u===a||u===b?0:J()),y(u,t)+(t===t0?g:-g)+J()]});
        M.hexa([0,1,2,3,4,5,6,7].map(i=>F(P[i&3][0],P[i&3][1],i&4?o0+J():out-.14)),{vis:32,b:.022*s,chip:1,out:.014,tint:tone(tint,.92,1.38),stain:.12,floor})}}}
}
// Long and short blocks that hold a corner. dir: which way the walls run from it.
function quoins(M: Masonry,x: number,z: number,dx: number,dz: number,y0: number,y1: number,out=.035){
  const floor=M.floor(0,0);for(let y=y0,i=q()*2|0;y<y1-.04;i++){const h=Math.min(q(.24,.34)*(LIGHT?1.6:1),y1-y),a=i&1?q(.46,.62):q(.26,.34),b=i&1?q(.26,.34):q(.46,.62),X=[x-dx*out,x+dx*a],Z=[z-dz*out,z+dz*b];
    M.slab(Math.min(...X),y+.008,Math.min(...Z),Math.max(...X),y+h-.008,Math.max(...Z),{vis:60|(dx>0?1:2),b:.035,out:.015,chip:.7,tint:tone(LOCAL,.9,1.2),stain:.4,floor});y+=h}}

// Roofs are laid on a surface that sags between its ends: along the ridge, down the slope, up from the boards.
interface Roof{X:number;L:number;top:(x: number)=>number;side:(e: number)=>Face}
function roofing(X: number,B: number,eave: number,h: number,rise: number,dip: number,turn: boolean,n: number): Roof{
  const run=B+eave,L=Math.hypot(run,rise*run/B),p=Math.atan2(rise,B),s=Math.sin(p),c=Math.cos(p),ridge=h+rise+.12;
  const sag=(x: number)=>dip*(1-(x/X)**2)+.05*(noise(x*.8+n*7,n)-.5);
  // The last hand's breadth at the eaves turns up a little.
  return {X,L,top:x=>ridge-sag(x),side:e=>(x,d,l)=>{const y=ridge-d*s-sag(x)*(1-.55*d/L)+.035*(noise(x*1.1+n*3+e,d*1.3)-.5)+.10*Math.max(0,d/L-.72)**2*8+l*c,b=e*(d*c+l*s),a=e*x;return turn?[b,y,-a]:[a,y,b]}}}
// Stone slates, thick and never two alike, each row over the one below.
function slates(M: Masonry,S: Face,X: number,L: number,{row=.29,wide=[.26,.72],thick=.05,tint=SLATE}={}){
  const s=LIGHT?2:1,n=Math.round(L/row/s),floor=M.floor(0,0);
  for(let j=n-1;j>=0;j--)for(let x=-X-q(0,.1);x<X;){const w=q(wide[0],wide[1])*s,a=x,b=Math.min(x+w,X+.06);x=b;if(b-a<.1)continue;
    const low=(j+1)/n*L+q(-.05,.07),up=Math.max(.02,j/n*L-.13),t=thick*q(.7,1.35),d=q(-.03,.03),g=.007,r=q(.0,.05),l0=q(0,.02),k=q(.03,.06);
    M.hexa([0,1,2,3,4,5,6,7].map(i=>S(i&1?b-g-(i&4?r:0):a+g+(i&4?r*q(.3,1):0),i&4?low+(i&1?d:-d):up,(i&4?k+l0:.0)+(i&2?t:0))),{vis:43,b:.02,chip:.8,out:.008,tint:tone(tint,.85,1.55),floor,stain:.04})}}
// Boards under a roof, the rafters that carry them and the beams that show at its ends.
function frame(k: Timber,R: Roof,B: number,c=WOOD,o: {rafters?:number;ends?:number[];barge?:boolean;horns?:boolean}={}){
  const {X,L}=R,{rafters=.62,ends=[.06,.5,.86],barge=true}=o,cs=[c,DARK,PALE];
  for(const e of[-1,1]){const S=R.side(e);
    k.add(sheet((u,v)=>S((u*2-1)*X,v*L,.015),12,6,true),wood(DARK,{axis:[1,0,0]}));k.add(sheet((u,v)=>S((u*2-1)*X,v*L,-.026),8,4),wood(DARK,{axis:[1,0,0]}));
    // the soffit, in boards that run along the eaves
    const m=LIGHT?3:8;for(let j=0;j<m;j++){const d0=j/m*L+.006,d1=(j+1)/m*L-.006,x0=q(-.02,.03),x1=q(-.02,.03);k.add(sheet((u,v)=>S(-X+x0+u*(2*X-x0-x1),d0+(d1-d0)*v,-.035),8,1),wood(pick(cs),{axis:S(1,0,0).map((v,i)=>v-S(0,0,0)[i]) as XYZ}))}
    k.add(sheet((u,v)=>S((u*2-1)*X,L,.02-.06*v),8,1,true),wood(c,{axis:S(1,0,0).map((v,i)=>v-S(0,0,0)[i]) as XYZ}));
    const r=Math.round(2*X/rafters);for(let i=0;i<=r;i++){const x=-X+.10+i*(2*X-.2)/r+q(-.02,.02);beam(k,S(x,L*.60,-.10),S(x+q(-.02,.02),L+q(.02,.09),-.10),.095,.12,wood(pick(cs)))}
    // purlins run out through the gables, their ends cut to a curve
    for(const f of ends)for(const g of[-1,1]){const d=f*L,a=S(g*(X-.75),d,-.17),b=S(g*(X+.10),d,-.17);beam(k,a,b,.15,.17,wood(c),false);const m=S(g*(X+.10),d,-.215);k.add(new T.CylinderGeometry(.062,.062,.148,LIGHT?5:9) as never,{p:m,r:Math.abs(b[0]-a[0])>.3?[1.5708,0,0]:[0,0,1.5708],...wood(c)})}
    if(barge)for(const g of[-1,1])beam(k,S(g*(X+.02),o.horns?-.42:-.02,.0),S(g*(X+.02),L+.05,.0),.05,.21,wood(c),false)}
}
// Old snow, thick where it lies in the lee and gone where the hearth warms the roof.
function snow(k: Timber,R: Roof,much: number,warm=0,n=0){
  for(const e of[-1,1]){const S=R.side(e),L=R.L;
    coat((u,y,o)=>S(u,-y,o),steps([-R.X-.02,R.X+.02],LIGHT?.6:.125),steps([-L-.03,-.02],LIGHT?.5:.125),{c:0xdfe3e6,m:0,ro:.8,w:.0},{back:.03,
      keep:(u,y)=>{const d=-y/L;return fbm(u*.62+n*9+e*4,y*.85+n,3)*1.15+.20*sstep(.62,1,d)+.10*sstep(.12,0,d)-.92+much-warm*sstep(1.5,.2,Math.abs(u-warm))+.10*(noise(u*4.2,y*4.2)-.5)+.07*(noise(u*11,y*11+3)-.5)},
      lift:(u,y,f)=>.072+.085*sstep(0,.22,f)+.030*noise(u*2.3,y*2.3)+.012*noise(u*9,y*9),hue:(c,_u,_y,f)=>into(c,0xaebbd0,.5*sstep(.08,0,f))})}
}
// Tiles as in the whole Roman world: flat ones side by side, and a half round over every joint.
function tegulae(k: Timber,S: Face,X: number,L: number,wash=[0xa85a3c,0xb4664a,0x98482f,0xc07a56,0x8b4632]){
  const cols=Math.round(2*X/(LIGHT?.5:.30)),rows=Math.round(L/(LIGHT?.8:.37)),W=2*X/cols,H=L/rows,o0=S(0,0,0),o1=S(0,1,0),ax=new T.Vector3(...o1.map((v,i)=>v-o0[i])),seg=LIGHT?3:6;
  const tile=(P: number[],I: number[],at: number[])=>{const N=new Float32Array(P.length);normals(P,I,N);const c=new T.Color(pick(wash)).multiplyScalar(q(.72,1.18));if(q()<.10)into(c,0xd6b48e,.6);if(q()<.10)into(c,0x5b5a48,.55);bulk!.mesh(P,I,N,{c,m:0,ro:.9,w:.135},fibre(ax,new T.Vector3(...at)))};
  for(let i=0;i<=cols;i++)for(let j=rows-1;j>=0;j--){const x=-X+i*W,slip=q()<.05?q(.03,.12):q(0,.02),d0=Math.max(0,j*H-.06),d1=(j+1)*H+.015+slip,tilt=q(-.012,.012);
    if(i<cols){const a=x+.02,b=x+W-.02,P: number[]=[],l0=.018,l1=.050;for(const [u,d,l] of[[a,d0,l0],[b,d0,l0],[a,d1,l1],[b,d1,l1],[a,d1,l1-.03],[b,d1,l1-.03]])P.push(...S(u,d,l));tile(P,[0,2,1,1,2,3,2,4,3,3,4,5],S(a,d0,0))}
    if(q()<.012)continue;
    const P: number[]=[],I: number[]=[],n=seg+1;for(const [d,r,l] of[[d0,.068,.035],[d1,.086,.055],[d1,.066,.050]])for(let s=0;s<=seg;s++){const a=s/seg*Math.PI;P.push(...S(clamp(x,-X+.04,X-.04)-Math.cos(a)*r+tilt*(d-d0)*8,d,l+Math.sin(a)*r*.95))}
    for(let r=0;r<2;r++)for(let s=0;s<seg;s++){const a=r*n+s;I.push(a,a+n,a+1,a+1,a+n,a+n+1)}
    // the mouth of the lowest one is stopped with mortar
    if(j===rows-1){const m=P.length/3;P.push(...S(x,d1-.01,.05));for(let s=0;s<seg;s++)I.push(m,2*n+s+1,2*n+s)}
    tile(P,I,S(x,d0,0))}
}
function ridgeTiles(k: Timber,R: Roof,turn: boolean){const n=Math.round(2*R.X/(LIGHT?.9:.42));for(let i=0;i<n;i++){const x=-R.X+(i+.5)*2*R.X/n,g=new T.CylinderGeometry(.12,.145,2*R.X/n+.07,LIGHT?4:9,1,true,0,3.1416);g.rotateZ(1.5708);if(turn)g.rotateY(-1.5708);
    const y=R.top(x)+.02;k.add(g as never,{p:turn?[0,y,-x]:[x,y,0],r:[turn?q(-.03,.03):0,0,turn?0:q(-.03,.03)],c:pick([0xa3573b,0x8f4a33,0xb76f50]),m:0,ro:.9,w:.135});mark(k,new T.Vector3(turn?0:1,0,turn?1:0),new T.Vector3(x,y,0))}
  k.add(sheet((u,v)=>{const x=(u*2-1)*(R.X-.02),a=(v-.5)*2,y=R.top(x)-.0-.07*Math.abs(a),z=a*.17;return turn?[z,y,-x]:[x,y,z]},20,2,turn),flat(0xb9aa90));
  k.add(sheet((u,v)=>{const x=(u*2-1)*(R.X-.02),a=(v-.5)*2,y=R.top(x)-.0-.07*Math.abs(a),z=a*.17;return turn?[z,y,-x]:[x,y,z]},20,2,!turn),flat(0xb9aa90))}
// Straw in thick courses, held down by ropes with stones on their ends.
function thatch(k: Timber,R: Roof){
  const rows=LIGHT?4:8;for(const e of[-1,1]){const S=R.side(e),a=S(0,0,0),ax=S(0,1,0).map((v,i)=>v-a[i]) as XYZ;
    for(let j=rows-1;j>=0;j--){const d0=j/rows*R.L-.12,H=R.L/rows+.24;
      k.add(sheet((u,v)=>{const x=(u*2-1)*(R.X+.10),t=Math.min(1,v/.82),in_=Math.max(0,(v-.82)/.18),lump=.07*noise(x*1.9+j*5,v*2+e)+.045*noise(x*13,j*3+v*2),d=Math.max(0,d0+H*t+(.26*noise(x*3.1+e*9,j*7)+.12*noise(x*15,j)-.19)*t-.05*in_);return S(x,d,.06+.095*t+lump-in_*(.10+lump*.6))},LIGHT?20:64,LIGHT?4:7,true),{c:pick([0x9a8250,0x8a7446,0xa8905c,0x7e6c48]),m:0,ro:1,w:.09,axis:ax});
      paint(k,(c,x,y,z)=>c.multiplyScalar(.72+.5*noise(x*3+z*2,y*3+j)))}
    if(!LIGHT)for(let i=0;i<9;i++){const x=-R.X+.3+i*(2*R.X-.6)/8;cord(k,[0,.2,.4,.6,.8,1.03].map(t=>S(x+q(-.03,.03),t*R.L,.30-(t>1?.08:0))),.014,{},14,4);const p=S(x,R.L*1.03,.05);k.bar(S(x,R.L*1.03,.22),[p[0],p[1]-.18,p[2]],.012,{c:0xa58d68,m:0,w:.115},4);k.ball(.085,{p:[p[0],p[1]-.25,p[2]],s:[1,1.25,.9],...flat(0x8b857a,{w:.16})},8)}
    // loose ends of straw along the eaves and the gables
    if(!LIGHT){const P: number[]=[];for(let i=0;i<460;i++){const g=i%5<3,x=g?q(-1,1)*(R.X+.1):pick([-1,1])*(R.X+.09),d=g?R.L+q(-.03,.03):q(0,1)*R.L,l=q(.0,.2),b=q(.10,.24),w=.008;P.push(...S(x-w,d,l),...S(x+w,d,l),...S(x+(g?q(-.06,.06):Math.sign(x)*b*.7),d+(g?b*.55:.1),l-(g?b*.8:.08)))}
      for(const f of[0,1]){const g=new T.BufferGeometry(),Q=f?P.slice():P;if(f)for(let i=0;i<Q.length;i+=9)for(let c=0;c<3;c++){const t=Q[i+c];Q[i+c]=Q[i+3+c];Q[i+3+c]=t}g.setAttribute('position',new T.Float32BufferAttribute(Q,3));g.computeVertexNormals();k.add(g as never,{c:0xb39a62,m:0,ro:1,w:.09,axis:ax})}}}
}
// What lies along a ridge of slate, shingle or straw.
function capstones(M: Masonry,R: Roof,turn: boolean){for(let x=-R.X;x<R.X-.05;){const w=q(.34,.62)*(LIGHT?1.8:1),m=Math.min(x+w/2,R.X),y=R.top(m)+.07;x+=w;for(const e of[-1,1])M.box(w-.012,.06,.30,{p:turn?[e*.12,y,-m]:[m,y,e*.12],r:turn?[0,1.5708,-e*.5]:[e*.5,0,0],rough:.015,b:.02,tint:tone(SLATE,.8,1.25)})}}
function weights(M: Masonry,R: Roof,n: number){for(let i=0;i<n;i++){const S=R.side(i&1?1:-1),x=q(-.9,.9)*R.X,d=q()<.6?R.L*q(.80,.92):q(.15,.7)*R.L,s=q(.16,.30);M.box(s*1.3,s*.75,s,{p:S(x,d,.13+s*.3),r:[q(-.2,.2),q(0,3),q(-.2,.2)],rough:.035,b:.07,tint:tone(LOCAL,.8,1.1),floor:-9})}}

// ---------- what hangs on a wall or leans against it ----------
// A deep window. Holes for them are cut by whoever builds the wall.
function pane(k: Timber,F: Face,h: Hole,{lit=0,paint:c=DARK,rim=0xc9bca2,shut=2,bars=true,sill=true,folds=.35}: {lit?:number;paint?:number;rim?:number;shut?:number;bars?:boolean;sill?:boolean;folds?:number}={}){
  const {u0,u1,y0,y1}=h,m=(u0+u1)/2,w=u1-u0,H=y1-y0,D=-.30,face=(a: number[][],o: PartOptions)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();k.add(g as never,o)};
  const O=.05,r=(c: number)=>flat(c);face([F(u0,y0,O),F(u0,y0,D),F(u0,y1,D),F(u0,y1,O)],r(rim));face([F(u1,y0,D),F(u1,y0,O),F(u1,y1,O),F(u1,y1,D)],r(rim));face([F(u0,y0,O),F(u1,y0,O),F(u1,y0,D),F(u0,y0,D)],r(rim));face([F(u0,y1,D),F(u1,y1,D),F(u1,y1,O),F(u0,y1,O)],r(rim));
  // Lamplight is strongest where the lamp stands.
  k.add(sheet((u,v)=>F(u0+u*w,y0+v*H,D+.01),8,8),lit?{c:0xff9a3c,e:lit,...GLOW}:flat(0x0b0908));if(lit)paint(k,(c,x,y,z)=>{const p=F(m-w*.12,y0+H*.3,D),d=Math.hypot(x-p[0],(y-p[1]),z-p[2])/Math.hypot(w,H);c.multiplyScalar(.12+1.5*Math.exp(-d*d*9))});
  if(bars){for(const t of w>.7?[.33,.67]:[.5])beam(k,F(u0+w*t,y0,-.12),F(u0+w*t,y1,-.12),.035,.035,wood(DARK));beam(k,F(u0,y0+H*.5,-.12),F(u1,y0+H*.5,-.12),.035,.035,wood(DARK))}
  beam(k,F(u0-.14,y1+.055,-.02),F(u1+.14,y1+.055+q(-.01,.01),-.02),.16,.13,wood(c===DARK?WOOD:GREYED),false);
  if(sill)beam(k,F(u0-.10,y0-.03,.0),F(u1+.10,y0-.03,.0),.22,.07,flat(0xa79f90,{w:.16}),false);
  for(let s=0;s<shut;s++){const e=s?1:-1,hinge=s?u1+.02:u0-.02,a=folds*(s?1:.75),W=w/2+.01,n=W>.3?3:2,X=(t: number)=>hinge+e*Math.cos(a)*t,Z=(t: number)=>.075+Math.sin(a)*t;
    for(let i=0;i<n;i++){const t=(i+.5)*W/n;beam(k,F(X(t),y0+.01+q(0,.015),Z(t)),F(X(t),y1-.01-q(0,.015),Z(t)),W/n-.008,.028,{...wood(c),w:c===DARK?.16:.06},true,facing(F))}
    for(const y of[y0+H*.2,y1-H*.2])beam(k,F(X(.02),y,Z(.02)+.026),F(X(W-.02),y,Z(W-.02)+.026),.05,.022,{...wood(c),w:c===DARK?.16:.06})}
}
// Split logs, cut ends out, between two posts.
function firewood(k: Timber,F: Face,u0: number,u1: number,H: number,D=.40){
  const r=LIGHT?.13:.072;for(const u of[u0-.05,u1+.05])beam(k,F(u,-.15,D*.5+.03),F(u+q(-.03,.03),H+.18,D*.5+.03),.07,.07,wood(DARK));
  for(let y=r*.9,j=0;y<H;y+=r*1.72,j++)for(let u=u0+r+(j&1)*r;u<u1-r*.4;u+=r*2){const s=r*q(.80,1.04),d=q(-.05,.05);if(y>H-r*2&&q()<.3)continue;const a=F(u,y,.05),b=F(u,y,D+d);billet(a,b,s,LIGHT?5:7,wood(pick([DARK,0x5a4431,0x4f3a28])),pick([0xb08a5a,0xa07a4c,0xc09a68]))}
}
function strings(k: Timber,p: number[],kind: number){const [x,y,z]=p;if(LIGHT)return;
  if(kind<2){const n=kind?9:7;k.bar([x,y,z],[x,y-.62,z],.007,{c:0xb79f6a,m:0,w:.115},4);for(let i=0;i<n*2;i++){const a=i*2.4;k.ball(kind?.026:.036,{p:[x+Math.cos(a)*.035,y-.12-i*.5/n/2,z+Math.sin(a)*.035],s:[1,1.1,1],...flat(kind?pick([0xe4dac6,0xd8c8b4]):pick([0xa8552c,0xb8683a,0x8f3f2c]))},6)}}
  else{k.bar([x,y,z],[x,y-.12,z],.006,{c:0xb79f6a,m:0,w:.115},4);const P: number[]=[];for(let i=0;i<34;i++){const a=i*2.4,r=q(.03,.12),l=q(.24,.42),c=Math.cos(a),s=Math.sin(a);P.push(x-s*.012,y-.10,z+c*.012,x+s*.012,y-.10,z-c*.012,x+c*r,y-.10-l,z+s*r)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.computeVertexNormals();k.add(g as never,flat(pick([0x5f6b3c,0x77744a,0x6d5a72,0x8a8146])));k.cyl(.018,.03,.10,{p:[x,y-.12,z],c:0xa58d68,m:0,w:.11},6)}}
// A skin laced into a frame of poles that leans on the wall.
function hide(k: Timber,F: Face,u: number,y: number,w: number,h: number,c: number){
  const G=(a: number,b: number,o=0)=>F(u+a*w,y+b*h,.10+.12*(1-b)+o);for(const [a,b] of[[[0,-.12],[0,1.1]],[[1,-.12],[1,1.1]],[[-.1,0],[1.1,0]],[[-.1,1],[1.1,1]]])k.bar(G(a[0],a[1]),G(b[0],b[1]),.026,wood(WOOD),6);
  const S=(t: number)=>{const a=t*6.2832,r=.37+.055*Math.cos(4*a+.8)+.035*Math.sin(3*a)+.02*Math.sin(11*a);return[.5+Math.cos(a)*r*.98,.5+Math.sin(a)*r*1.12]};
  for(const f of[true,false])k.add(sheet((t,v)=>{const [a,b]=S(t);return G(.5+(a-.5)*v,.5+(b-.5)*v,.012+.03*Math.sin(v*2.6)*(f?1:.9))},LIGHT?12:28,4,f),{c,m:0,ro:1,w:.13});
  if(!LIGHT)for(let i=0;i<16;i++){const [a,b]=S(i/16),e=Math.abs(a-.5)*1.1>Math.abs(b-.5);k.bar(G(a,b,.01),e?G(a>.5?1:0,b+q(-.05,.05),0):G(a+q(-.05,.05),b>.5?1:0,0),.006,{c:0xb79f6a,m:0,w:.115},4)}}
function barrel(k: Timber,x: number,y: number,z: number,r: number,h: number){k.lathe([[0,.02],[r*.80,.02],[r*.82,0],[r*.96,h*.28],[r,h*.5],[r*.96,h*.72],[r*.82,h],[r*.76,h],[r*.76,h*.93],[0,h*.93]],{p:[x,y,z],...wood(PALE),axis:[0,1,0]},16);for(const t of[.12,.30,.70,.88])k.tor(r*(1-.17*(2*t-1)**2)+.004,.012,{p:[x,y+h*t,z],r:[1.5708,0,0],s:[1,1,1.7],...IRON},16)}
function basket(k: Timber,x: number,y: number,z: number,r: number,h: number,c?: number){k.lathe([[0,.01],[r*.72,0],[r*.86,h*.4],[r,h],[r*1.05,h*1.03],[r*.98,h*1.06],[r*.92,h],[r*.78,h*.5],[0,h*.45]],{p:[x,y,z],c:0x9a7f4c,m:0,ro:1,w:.09,axis:[1,0,0]},14);if(!LIGHT)for(let j=1;j<5;j++)k.tor(r*(.74+.27*j/5),.011,{p:[x,y+h*j/5,z],r:[1.5708,0,0],c:j&1?0x8a6f40:0xb0955e,m:0,ro:1,w:.09},14);
  if(c!==undefined)for(let i=0;i<(LIGHT?5:19);i++){const a=i*2.4,d=r*.21*Math.sqrt(i);k.ball(r*.21,{p:[x+Math.cos(a)*d,y+h*(1.02+.18*(1-(d/r)**2))+q(-.01,.01),z+Math.sin(a)*d],...flat(new T.Color(c).multiplyScalar(q(.75,1.2)).getHex())},7)}}
// A round loaf, cut in eight before it went into the oven.
export function loaf(k: Timber,x: number,y: number,z: number,r=.115){const g=new T.SphereGeometry(1,LIGHT?8:24,LIGHT?4:9),p=g.attributes.position,t=q(0,6);for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),d=Math.hypot(X,Z),a=Math.atan2(Z,X),cut=Y>-.1?sstep(.80,1,Math.abs(Math.cos(a*4+t)))*sstep(.05,.4,d):0,n=1+.07*(noise(X*3+x*9,Z*3+z*9)-.5);p.setXYZ(i,X*n*(1-.10*cut),Y*(Y>0?.50:.22)*(1-.45*cut)-.05*sstep(.35,0,d)*(Y>0?1:0),Z*n*(1-.10*cut))}
  g.computeVertexNormals();k.add(g as never,{p:[x,y+.22*r,z],s:r,...flat(pick([0xb0793f,0x9c6433,0xbf8a4c]))});paint(k,(c,X,Y,Z)=>{into(c,0x6a3c1c,.55*sstep(y+.35*r,y,Y));into(c,0xe6d3ac,.45*sstep(.55,.75,noise(X*28,Z*28)))})}
// Linen that slumps, tied at the neck. Lying down when a is given a tilt.
const sacks: T.BufferGeometry[]=[];
function sack(k: Timber,p: number[],r: number[],s=1,c=0xa98f63){const n=(q()*3)|0;if(!sacks[n]){const m=LIGHT?9:22,g=sheet((u,v)=>{const a=-u*6.2832,ca=Math.cos(a),sa=Math.sin(a),pw=(x: number)=>Math.sign(x)*Math.abs(x)**.62,t=Math.max(0,v*1.12-.12),floor=v<.107?v/.107:1,shoulder=sstep(.66,.88,t),flare=sstep(.90,1,t);
    // full below, folded where the cord draws it in, with two ears of cloth above
    const R=floor*(1+.10*Math.sin(Math.min(1,t*1.4)*3.14)-.03*sstep(.05,.0,t))*(1-.80*shoulder)*(1+1.1*flare)*(1+.13*Math.sin(a*11+n*2)*sstep(.45,.86,t)*(1-.4*flare)+.07*(noise(ca*2+n*7,sa*2+t*4)-.5)*(1-shoulder)),sag=.035*Math.sin(t*16+ca*2+n)*sstep(.1,.4,t)*(1-shoulder);
    return[pw(ca)*.235*R+sag*ca,t*.64+(t<.02?.02*(1-floor):0)-.03*ca*shoulder*(n-1),pw(sa)*.165*R+sag*sa]},m,LIGHT?8:22);g.computeVertexNormals();sacks[n]=g}
  k.add(sacks[n].clone() as never,{p,r:r as XYZ,s,c,m:0,ro:1,w:.12});const Q=new T.Quaternion().setFromEuler(new T.Euler(...r as XYZ)),v=new T.Vector3(0,.570*s,0).applyQuaternion(Q);k.tor(.056*s,.013*s,{p:[p[0]+v.x,p[1]+v.y,p[2]+v.z],q:Q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),1.5708)),c:0x8a6f48,m:0,w:.11},10)}
function ladder(k: Timber,a: number[],b: number[],side: number[],w=.42){const [x,y,z]=side,P=(t: number,e: number)=>a.map((v,i)=>v+(b[i]-v)*t+[x,y,z][i]*e*w*.5*(1-.15*t)),n=Math.round(Math.hypot(...a.map((v,i)=>b[i]-v))/.30);for(const e of[-1,1])k.bar(P(-.02,e),P(1.03,e),.030,wood(WOOD),6);for(let i=1;i<n;i++)k.bar(P(i/n,-1.12),P(i/n,1.12),.018,wood(PALE),5)}
// Leaves on a stem that climbs by the given points.
function vine(k: Timber,pts: number[][],n: number,reach: number,leaf: number[],fruit?: number){
  const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));k.tube(pts,.026,wood(0x5a4530),LIGHT?6:26);k.tube(pts.map(p=>p.map(v=>v+q(-.04,.04))),.016,wood(0x6a5238),LIGHT?6:26);
  const P: number[][]=[[],[],[]],v=new T.Vector3(),m=LIGHT?n/5|0:n;for(let i=0;i<m;i++){curve.getPoint(q(.12,1),v);const s=q(.05,.095)*(LIGHT?2:1),x=v.x+q(-1,1)*reach,y=v.y+q(-1,.7)*reach*.9,z=v.z+q(-1,1)*reach*.8,a=q(0,6.28),b=q(-.7,.5),c=Math.cos(a),d=Math.sin(a),A=[c*s,Math.sin(b)*s,d*s],B=[-d*s*.9,.02,c*s*.9],V=(u: number,w: number)=>[x+A[0]*u+B[0]*w,y+A[1]*u+B[1]*w-.3*s*u*u,z+A[2]*u+B[2]*w];
    const o=V(-1,0),l=V(-.1,-.85),r=V(-.1,.85),t=V(1.15,0),L=P[i%3];L.push(...o,...t,...l,...o,...r,...t,...o,...l,...t,...o,...t,...r)}
  P.forEach((L,i)=>{if(!L.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(L,3));g.computeVertexNormals();const N=g.attributes.normal;for(let j=0;j<N.count;j++)if(N.getY(j)<0)N.setXYZ(j,-N.getX(j)*.5,-N.getY(j),-N.getZ(j)*.5);k.add(g as never,{c:leaf[i%leaf.length],m:0,ro:.8,w:.02});paint(k,(c,x,y,z)=>c.multiplyScalar(.6+.75*noise(x*5+z*3,y*5)));sway(k,()=>.018)});
  if(fruit!==undefined&&!LIGHT)for(let i=0;i<n/55;i++){curve.getPoint(q(.4,1),v);const x=v.x+q(-.6,.6)*reach,y=v.y-.10,z=v.z+q(-.6,.6)*reach;for(let j=0;j<13;j++)k.ball(.021,{p:[x+q(-.04,.04)*(1-j/16),y-j*.013,z+q(-.04,.04)*(1-j/16)],...flat(fruit)},5)}}
// A small oil lamp in an iron cage.
function lantern(k: Timber,p: number[]){const [x,y,z]=p;k.bar([x,y+.30,z],[x,y+.16,z],.006,IRON,4);k.cyl(.02,.085,.05,{p:[x,y+.14,z],...IRON},8);k.cyl(.075,.075,.02,{p:[x,y-.08,z],...IRON},8);for(let i=0;i<4;i++){const a=i*1.571+.4;k.bar([x+Math.cos(a)*.07,y-.08,z+Math.sin(a)*.07],[x+Math.cos(a)*.07,y+.12,z+Math.sin(a)*.07],.006,IRON,4)}k.lathe([[0,-.06],[.045,-.05],[.05,-.01],[.03,.03],[.018,.075],[0,.10]],{p,c:0xffa045,e:3.4,...GLOW},8)}
function bench(k: Timber,F: Face,u: number,w: number){beam(k,F(u-w/2,.43,.26),F(u+w/2,.44,.26),.30,.07,wood(PALE),false);for(const e of[-1,1])for(const o of[.16,.36])k.bar(F(u+e*(w/2-.14),-.08,o+(o>.2?.03:-.03)),F(u+e*(w/2-.18),.42,o),.03,wood(DARK),6)}

// ---------- the houses ----------
// lift: how far the walls rise above h, for a loft. rise: the roof above that. turn: the gable looks to the door side.
// stone: up to where the walls show their fieldstone. flake: how much plaster has come off.
interface Look{rise:number;lift:number;roof:'slate'|'shingle'|'thatch'|'tile'|'flat';stone:number;upper:'lime'|'boards'|'logs';wash:number;flake?:number;shutter:number;turn?:boolean;over?:number;dip?:number;white?:number;band?:number}
const LOOKS: Look[]=GATES?[
  {rise:1.5,lift:.15,roof:'slate',stone:.8,upper:'lime',wash:0xe0d0b2,flake:.45,shutter:0x6d3a2a,dip:.17,white:.27},
  {rise:1.55,lift:.45,roof:'slate',stone:9,upper:'lime',wash:0xd6c5a4,shutter:0x4a3222,dip:.13,white:.36},
  {rise:1.55,lift:.35,roof:'shingle',stone:2.2,upper:'boards',wash:0xd6c5a4,shutter:0x4a3222,turn:true,over:1.12,dip:.10,white:.29},
  {rise:1.4,lift:.5,roof:'slate',stone:1.05,upper:'lime',wash:0xd9b483,flake:.40,shutter:0x3f5a58,dip:.15,white:.33},
  {rise:2.1,lift:0,roof:'thatch',stone:.5,upper:'logs',wash:0,shutter:0x4a3222,dip:.16,over:.5,white:.20},
  {rise:1.85,lift:.1,roof:'slate',stone:9,upper:'lime',wash:0xcdbb9a,shutter:0x5d4a30,turn:true,over:.55,dip:.09,white:.38}
]:[
  {rise:1.15,lift:.5,roof:'tile',stone:.5,upper:'lime',wash:0xfaf3e4,flake:.25,shutter:0x4f7f92,dip:.08,band:0x8c3a2b},
  {rise:1.1,lift:.4,roof:'tile',stone:1.1,upper:'lime',wash:0xe3b877,flake:.34,shutter:0x74845c,dip:.12},
  {rise:0,lift:.35,roof:'flat',stone:.35,upper:'lime',wash:0xfbf5e8,flake:.24,shutter:0x5589a0},
  {rise:1.2,lift:.35,roof:'tile',stone:.6,upper:'lime',wash:0xdfa489,flake:.31,shutter:0x5c8f8f,turn:true,over:.5,dip:.06},
  {rise:1.2,lift:.1,roof:'tile',stone:9,upper:'lime',wash:0xe6dcc6,shutter:0x4f7f92,dip:.14},
  {rise:0,lift:.5,roof:'flat',stone:.4,upper:'lime',wash:0xf1e6d2,flake:.27,shutter:0x5589a0,band:0x7fa9b8},
  {rise:1.05,lift:.75,roof:'tile',stone:.5,upper:'lime',wash:0xfbf5e8,flake:.26,shutter:0x4f7f92,turn:true,over:1.1,dip:.05},
  {rise:1.1,lift:.3,roof:'tile',stone:.9,upper:'lime',wash:0xf0d0a4,flake:.33,shutter:0x6d8a62,dip:.12},
  {rise:1.15,lift:.3,roof:'tile',stone:9,upper:'lime',wash:0xf0e8d8,shutter:0x5589a0,turn:true,over:.6,dip:.07}
];
// Where the smoke of a hearth leaves the roof, above the ground of the house. The chimney stands beside the ridge.
export const smokeAt=(o: House)=>{const l=LOOKS[HOUSES.indexOf(o)];return o.h+l.lift+l.rise+.95};

const WIDE=.62,TALL=1.95;
export function house(o: House,n: number,M: Masonry,stand: Stand,put: Put){
  dice=9176*(n+1)+(GATES?1:0);
  const {w,d,h}=o,look=LOOKS[n],k=begin(),W=w/2,D=d/2,t=.42,{lift,rise,turn=false,roof,shutter,wash}=look,H=h+lift,flatTop=roof==='flat',door=o.door,l=door-WIDE,r=door+WIDE,sd=n*13.7+(GATES?0:5);
  stand(o.x,o.z,o.ry);
  const base=height(o.x,o.z),ground=(u: number,v: number)=>{const [x,z]=at(o,u,v);return height(x,z)-base},floor=M.floor(0,0);
  const A=turn?D:W,B=turn?W:D,R=roofing(A+(look.over??.36),B,.46,H,rise,look.dip??.1,turn,n+(GATES?0:20));
  const front: Face=(u,y,q)=>[u,y,D+q],back: Face=(u,y,q)=>[-u,y,-D-q],right: Face=(u,y,q)=>[W+q,y,-u],left: Face=(u,y,q)=>[-W-q,y,u],faces=[front,back,right,left];
  const gable=(i: number)=>!flatTop&&(i<2)===turn,half=(i: number)=>i<2?W:D;
  const top=(i: number)=>flatTop?()=>H+.42:gable(i)?(u: number)=>R.top(A)-.13-Math.abs(u)*rise/B:(u: number)=>R.top(u)-rise-.14;
  // ---------- doors and windows, before the walls that leave room for them ----------
  const hole=(u: number,y: number,w: number,H: number): Hole=>({u0:u-w/2,u1:u+w/2,y0:y,y1:y+H}),holes: Hole[][]=[[{u0:l,u1:r,y0:-1,y1:TALL+.03}],[],[],[]],lit=GATES?1.7:.10;
  const win=(i: number,u: number,y: number,w: number,H: number,o: Parameters<typeof pane>[3]={})=>{const z=hole(u,y,w,H);holes[i].push(z);pane(k,faces[i],z,{paint:shutter,rim:look.stone>5?0x9b9080:wash,...o})};
  const barn=o.kind==='barn',flip=door>0?-1:1;
  // Windows go in the middle of what the open leaf of the door leaves free, if there is room.
  const beside=[-1,1].flatMap(e=>{const a=e<0?-W+.22:r+(flip>0?1.34:.12),b=e<0?l-(flip<0?1.34:.12):W-.22;return b-a>1.15?[(a+b)/2]:[]});
  const climb=GATES?n===3?2:-1:n===0||n===2?3:-1;
  if(!barn){
    for(const x of beside)win(0,x,1.12,.62,.74,{lit:lit*q(.7,1.1)});
    win(1,W*.45,1.25,.50,.62,{lit:n%2?lit:0});win(1,-W*.42,1.25,.50,.62,{lit:n%2?0:lit,folds:.9});
    for(const i of[2,3])if(i!==climb)win(i,q(-.5,.5),1.3,.46,.56,{lit:q()<.5?lit:0,shut:i-1})
  }
  const loft=(i: number,u: number,y: number,w: number,H: number)=>{const z=hole(u,y,w,H);holes[i].push(z);closed(k,faces[i],z,shutter)};
  const high=(i: number)=>top(i)(0),gallery=turn&&(look.over??0)>1;
  if(gallery){loft(0,-.35,h+.02,.82,Math.min(1.62,high(0)-h-.30));win(0,.85,h+.55,.46,.50,{lit,shut:2,sill:false});win(1,0,H+.40,.50,.56,{lit:lit*.7})}
  else if(gable(0)){win(0,0,H+.15,.54,.62,{lit});win(1,0,H+.15,.5,.55,{lit:lit*.7})}
  if(GATES&&n===1){loft(3,0,H-.28,.98,1.18);win(2,0,H+.1,.5,.55,{lit:lit*.8})}
  if(GATES&&n===0)for(const i of[2,3])win(i,0,H+.12,.46,.5,{lit:lit*.7,shut:1});
  if(climb>0)loft(climb,flatTop?.2:.0,H-(flatTop?1.0:.55),.80,flatTop?1.28:1.34);
  if(!GATES&&[1,4,7].includes(n))for(const i of[2,3])win(i,0,H+.05,.44,.48,{shut:1});
  if(GATES&&n===3)win(3,0,H+.05,.5,.56,{lit});
  // ---------- walls ----------
  const dim=(c: T.Color,u: number,y: number)=>c.multiplyScalar(.7+.5*noise(u*2,y*2));
  if(look.upper==='logs')logs(k,o,H,R,rise);
  faces.forEach((F,i)=>{const w=half(i),T0=top(i),hs=holes[i],stone=Math.min(look.stone,9),peak=T0(0)+.1,side=i*31.3+sd;
    const under=look.upper==='logs'?.5:look.upper==='boards'?look.stone+.05:peak;
    coat(F,steps([-w,0,w,...hs.flatMap(h=>[h.u0,h.u1])],.7),steps([-.5,Math.min(under,H),under,...hs.flatMap(h=>[h.y0,h.y1]).filter(y=>y>-.5&&y<under)],.7),flat(0x9a8d78),{holes:hs,keep:(u,y)=>T0(u)-y+.02,lift:()=>-.034,hue:dim});
    // where plaster still holds: ragged at its lower edge, off in patches, first at the corners and near the ground
    const keep=(u: number,y: number)=>{const a=(y-stone+.30*(fbm(u*1.1+side,y*.8,2)-.5)*(stone>.45?1:.4)),f=fbm(u*.52+side,y*.72+side,3)-(look.flake??.3)-.10*sstep(1.5,.4,y)-.07*sstep(.5,0,w-Math.abs(u));return Math.min(a*.6,f)};
    const limed=stone<5&&look.upper==='lime';
    rubble(M,F,-w+.02,w-.02,-.45,u=>Math.min(T0(u),stone<5&&!limed?stone:99),{holes:hs,seen:limed?(u,y)=>keep(u,y)<.035||keep(u-.16,y)<.02||keep(u+.16,y)<.02||y<stone+.1:undefined,floor,big:look.stone>5?1.12:1,tint:LOCAL});
    if(limed){const drips=hs.filter(h=>h.y0>0);
      coat(F,steps([-w-.045,0,w+.045,...hs.flatMap(h=>[h.u0,h.u1])],LIGHT?.8:.145),steps([stone-.35,H,...hs.flatMap(h=>[h.y0,h.y1]).filter(y=>y>stone-.3),peak],LIGHT?.8:.145),lime(wash),{holes:hs,back:.0,keep:(u,y)=>Math.min(T0(u)-y,keep(u,y)),
        lift:(u,y,f)=>.040+.022*(noise(u*1.3+side,y*1.7)-.5)+.008*noise(u*6,y*6+side)-.012*sstep(.05,0,f),
        hue:(c,u,y,f)=>{const s=noise(u*1.1+side,y*1.3),b=noise(u*4.1+side,y*3.7);
          if(look.band&&y<1.06+.02*b)into(c,look.band,.88);else if(look.band&&y<1.12)into(c,0x6a4a38,.5);
          c.multiplyScalar(.80+.26*s+.10*b);into(c,0x8a6f50,.55*sstep(stone+.75,stone+.0,y+.5*s));into(c,0x6f5a45,.40*sstep(.42,.0,T0(u)-y+.25*b));
          into(c,0x5d5346,.5*sstep(.56,.80,noise(u*5.5+side,y*.45))*sstep(.3,1.4,y));for(const h of drips)if(u>h.u0-.12&&u<h.u1+.12&&y<h.y0)into(c,0x5f5140,.42*sstep(.9,0,h.y0-y)*(.4+.8*noise(u*13,3)));
          into(c,0xf3ead8,.35*sstep(.05,.0,f));pale(c)}});
      if(!LIGHT)for(let j=0;j<5;j++){let u=q(-w,w)*.8,y=q(stone+.3,H-.1);const p: number[][]=[[u,y]];const lean=q(-.045,.045);for(let e=0;e<13;e++){u+=q(-.045,.045)+lean;y-=q(.015,.085);p.push([u,y])}
        for(let e=0;e<13;e++){const [a,b]=p[e],[c,d]=p[e+1];if(keep(a,b)<.03||keep(c,d)<.03||hs.some(h=>a>h.u0-.2&&a<h.u1+.2&&b>h.y0-.25&&b<h.y1+.25)||b<stone+.15||d<stone+.15)break;beam(k,F(a,b,.052),F(c,d,.052),.0055*(1-e/16),.006,flat(0x5f5344))}}
    }
    if(look.upper==='boards')boards(k,F,-w,w,look.stone-.12,T0,hs,GATES?GREYED:shutter)
  });
  if(look.upper!=='logs')for(const x of[-1,1])for(const z of[-1,1])if(look.stone>.55||q()<.6)quoins(M,x*W,z*D,-x,-z,-.45,look.stone>5||look.upper==='boards'?Math.min(H,look.stone)-.02:look.stone+q(.1,.5),look.stone>5?.05:.03);
  // stones that the frost and the goats have pulled out
  if(!LIGHT)for(let i=0;i<14;i++){const f=pick(faces),i0=faces.indexOf(f),u=q(-1,1)*half(i0),s=q(.10,.24),p=f(u,0,q(.10,.34));if(i0===0&&Math.abs(u-door)<1.1)continue;M.box(s*1.3,s*.8,s,{p:[p[0],ground(p[0],p[2])+s*.18,p[2]],r:[q(-.3,.3),q(0,3),q(-.3,.3)],rough:.03,b:.05,tint:tone(LOCAL),floor:floor-.2})}
  doorway(k,M,o,shutter,floor);
  // what glows inside
  k.box(w-.9,.05,d-.9,{p:[0,.03,0],...flat(0x2b1d13)});k.box(w-.86,H-.1,.05,{p:[0,H/2,-D+t+.05],...flat(0x1b110b)});for(const e of[-1,1])k.box(.05,H-.1,d-.9,{p:[e*(W-t-.05),H/2,0],...flat(0x1b110b)});k.box(w-.8,.05,d-.8,{p:[0,H-.05,0],...flat(0x140c08)});
  if(!barn){k.box(.95,.5,.5,{p:[door+.1,.28,-D+.85],...flat(0x4a3a2e)});k.box(.62,.22,.1,{p:[door+.1,.62,-D+1.02],c:0xff7a26,e:GATES?2.4:.9,...GLOW});k.add(sheet((u,v)=>[door+.1+(u-.5)*2.6,.1+v*2,-D+.52],10,10),{c:0xc4561c,e:GATES?.6:.16,...GLOW});paint(k,(c,x,y)=>c.multiplyScalar(.03+1.1*Math.exp(-(((x-door-.1)/.62)**2)-((y-.7)/.62)**2)))}
  // ---------- roof ----------
  if(flatTop)terrace(k,o,H,wash,n);
  else{
    frame(k,R,B,GATES?WOOD:0x6f5136,{horns:gallery&&GATES||barn&&GATES,rafters:gallery?.7:.62,ends:roof==='tile'?[.05,.55]:[.06,.5,.86]});
    if(roof==='slate'){for(const e of[-1,1])slates(M,R.side(e),R.X+.05,R.L+.06);capstones(M,R,turn);weights(M,R,9)}
    else if(roof==='tile'){for(const e of[-1,1])tegulae(k,R.side(e),R.X+.02,R.L+.05);ridgeTiles(k,R,turn);weights(M,R,3)}
    else if(roof==='thatch'){thatch(k,R);for(let i=0;i<9;i++){const x=-R.X+.25+i*(2*R.X-.5)/8,y=R.top(x)+.24;for(const e of[-1,1])k.bar([x+e*.03,y+.17,-e*.17],[x-e*.03,y-.42,e*.62],.030,wood(GREYED),6)}k.cyl(.16,.16,2*R.X+.1,{p:[0,R.top(0)+.21,0],r:[0,0,1.5708],c:0x8c7446,m:0,ro:1,w:.09},9)}
    else shingles(k,R,M);
    if(look.white&&GATES)snow(k,R,look.white,barn?0:-door*.6,n)
  }
  if(!barn&&!flatTop){const x=-door*.9,z=-.25,y1=H+rise+.12+.62,y0=H+rise-.95;
    if(GATES){for(let y=y0,j=0;y<y1;j++){const c=q(.17,.23);for(const e of[-1,1])M.box(j&1?.70:.345,c-.012,j&1?.30:.62,{p:j&1?[x,y+c/2,z+e*.155]:[x+e*.177,y+c/2,z],rough:.018,b:.04,tint:tone(LOCAL,.6,.95),floor:-9});y+=c}
      for(const e of[-1,1])for(const f of[-1,1])M.box(.16,.16,.16,{p:[x+e*.25,y1+.10,z+f*.22],rough:.02,b:.04,tint:tone(LOCAL,.5,.8),floor:-9});M.box(.88,.07,.80,{p:[x,y1+.22,z],r:[.03,.1,-.04],rough:.03,b:.03,tint:tone(SLATE),floor:-9});M.box(.24,.15,.2,{p:[x+.1,y1+.32,z],r:[0,.6,0],rough:.03,b:.05,tint:tone(LOCAL),floor:-9});k.box(.5,.14,.45,{p:[x,y1+.08,z],...flat(0x120d0a)})}
    else{k.box(.52,y1-y0,.50,{p:[x,(y0+y1)/2,z],...lime(wash),b:.05});k.box(.55,.10,.53,{p:[x,y1-.16,z],...flat(0x8a7a66),b:.03});k.box(.62,.07,.60,{p:[x,y1,z],...flat(0xa3573b)});for(const e of[-1,1]){const g=new T.CylinderGeometry(.10,.12,.44,LIGHT?4:8,1,true,0,3.1416);g.rotateZ(1.5708);k.add(g as never,{p:[x,y1+.16,z+e*.11],r:[e*.6,0,0],c:0xa3573b,m:0,ro:.9,w:.135})}k.box(.4,.16,.36,{p:[x,y1+.06,z],...flat(0x120d0a)})}}
  if(gallery)balcony(k,o,u=>top(0)(u),GATES?WOOD:shutter,GATES?GREYED:0xb9b0a0);
  if(climb>0)steepStairs(M,k,faces[climb],flatTop?.2:0,H-(flatTop?1.0:.55),floor);
  (GATES?hill:shoreSide)(n,{k,M,o,front,back,right,left,W,D,H,R,l,r,top,ground,door,lit,beside,floor});
  finish();
  put(k,o.x,o.z,o.ry);
  // ---------- what people and bolts meet ----------
  // Bolts see the walls as upright posts and the roof as a few thicker ones.
  const y0=base,crew=o.kind==='crew',ridge=barn?1.15:.95,box=(u: number,v: number,hx: number,hz: number)=>{const [x,z]=at(o,u,v);solid({x,z,hx,hz,ry:o.ry,hood:crew})};
  box((l-W)/2,D-t/2,(l+W)/2,t/2);box((r+W)/2,D-t/2,(W-r)/2,t/2);box(0,-D+t/2,W,t/2);for(const e of[-1,1])box(e*(W-t/2),0,t/2,D);
  const post=(u: number,v: number,R: number,top: number,low=-1)=>{const [x,z]=at(o,u,v);COL.push({stone:true,x,z,r:R,y0:y0+low,y1:y0+top})};
  for(let u=-W+.25;u<W;u+=.42){post(u,-D+.24,.26,h+.1);if(u<l||u>r)post(u,D-.24,.26,h+.1)}
  for(let v=-D+.6;v<D-.4;v+=.42)for(const e of[-1,1])post(e*(W-.24),v,.26,h+.2);
  for(let u=-W+.5;u<W;u+=.7)post(u,0,.62,h+ridge+.35,h-.2);
  OBST.push({x:o.x,z:o.z,r:Math.hypot(W,D)*.86});
  // Rocks and trees are dealt after the houses, from where the first houses left the dice.
  if(n===HOUSES.length-1)deal(GATES?-95707906:296577767)
}
// Upright boards with battens over the joints.
function boards(k: Timber,F: Face,u0: number,u1: number,y0: number,top: (u: number)=>number,holes: Hole[],c: number){
  const B=LIGHT?.45:.205,n=Math.round((u1-u0)/B),b=(u1-u0)/n;for(let i=0;i<n;i++){const m=u0+(i+.5)*b,end=Math.min(top(m-b*.4),top(m+b*.4))+.03,low=y0+q(-.05,.03);let spans=[[low,end]];for(const h of holes)if(m>h.u0-b*.4&&m<h.u1+b*.4)spans=spans.flatMap(([a,e])=>[[a,Math.min(e,h.y0)],[Math.max(a,h.y1),e]].filter(([a,e])=>e-a>.05));
    for(const [a,e] of spans){beam(k,F(m,a,.02+q(0,.02)),F(m+q(-.008,.008),e,.02),b-.012,.045,wood(pick([c,WOOD,c,GREYED])),true,facing(F));if(!LIGHT&&i)beam(k,F(m-b/2,a+.05,.058),F(m-b/2,e-.02,.058),.05,.025,wood(pick([DARK,c])),true,facing(F))}}
  beam(k,F(u0-.05,y0-.03,.07),F(u1+.05,y0-.03,.07),.17,.17,wood(WOOD),false)}
// Round logs that cross at the corners.
function logs(k: Timber,o: House,H: number,R: Roof,rise: number){
  const W=o.w/2-.10,D=o.d/2-.10,r=LIGHT?.2:.125,l=o.door-WIDE,g=o.door+WIDE,s=r*1.88,o9=(c: number)=>wood(c),log=(a: number[],b: number[])=>{k.bar(a,b,r*q(.92,1.05),o9(pick([WOOD,DARK,0x5f4630,GREYED])),LIGHT?5:9)};
  for(let y=.5+r,j=0;y<H-.02;y+=s,j++){const e=.30;for(const z of[-1,1]){if(z>0&&y<TALL+.05){log([-W-e,y,D],[l,y,D]);log([g,y,D],[W+e,y,D])}else log([-W-e+q(-.05,.05),y,z*D],[W+e+q(-.05,.05),y,z*D])}for(const x of[-1,1])log([x*W,y+s/2,-D-e+q(-.05,.05)],[x*W,y+s/2,D+e+q(-.05,.05)])}
  // the gables: boards with a hatch that hay spills from
  for(const e of[-1,1]){const F: Face=e>0?(u,y,q)=>[W+q,y,-u]:(u,y,q)=>[-W-q,y,u];boards(k,F,-D-.1,D+.1,H+.06,u=>R.top(W)-.13-Math.abs(u)*rise/(o.d/2),[{u0:-.45,u1:.45,y0:H+.25,y1:H+1.15}],GREYED);
    beam(k,F(-.5,H+.22,.06),F(.5,H+.22,.06),.12,.09,wood(WOOD),false);beam(k,F(-.55,H+1.2,.06),F(.55,H+1.2,.06),.12,.09,wood(WOOD),false);k.add(sheet((u,v)=>F(-.45+u*.9,H+.25+v*.9,-.12),2,2),flat(0x15100b));
    k.add(sheet((u,v)=>{const a=(u*2-1),t=v;return F(a*(.44-.06*t)+.03*noise(u*9,v*9),H+.27+(1-t)*(.55-.25*a*a)-t*t*.42,-.08+.30*Math.sin(Math.min(1,t*1.3)*2.2)+.06*noise(u*13,v*11))},LIGHT?6:16,LIGHT?4:9,true),{c:0xa8904f,m:0,ro:1,w:.09,axis:[0,1,0]});
    if(!LIGHT)for(let i=0;i<70;i++){const u=q(-.42,.42),a=F(u,H+.30+q(-.35,.35),.16+q(0,.08)),b=F(u+q(-.12,.12),a[1]-q(.10,.30),.18+q(0,.12));k.bar(a,b,.005,{c:0xb59c5c,m:0,w:.09},3)}}
}
// Split shingles under poles and stones, as in the high valleys.
function shingles(k: Timber,R: Roof,M: Masonry){const rows=LIGHT?6:12;for(const e of[-1,1]){const S=R.side(e),a=S(0,0,0),up=S(0,0,1).map((v,i)=>v-a[i]),ax=S(0,1,0).map((v,i)=>v-a[i]),x1=S(1,0,0).map((v,i)=>v-a[i]),Q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...x1),new T.Vector3(...up),new T.Vector3(...ax)).multiply(new T.Matrix4().makeRotationX(.055))),H=R.L/rows;
    for(let j=rows-1;j>=0;j--)for(let x=-R.X-.04;x<R.X;){const w=q(.11,.24)*(LIGHT?2.4:1),b=Math.min(w,R.X+.05-x),m=x+b/2,L=H*1.75,d=(j+1)*H-L/2+q(-.03,.05);x+=w;if(b<.05||q()<.008)continue;slat(k,b-.008,.022,L,{p:S(m,Math.max(L*.42,d),.055),q:Q,...wood(pick([GREYED,0x84725c,0x6a5a48,0x8d7a5f,WOOD]))})}
    for(const f of[.30,.62,.92]){k.bar(S(-R.X-.12,f*R.L,.125),S(R.X+.12,f*R.L+q(-.05,.05),.125),.036,wood(DARK),7);if(!LIGHT||f>.5)for(let i=0;i<5;i++){const s=q(.20,.32),x=-R.X+.25+i*(2*R.X-.5)/4+q(-.15,.15);M.box(s*1.35,s*.6,s,{p:S(x,f*R.L-.12,.10+s*.25),r:[e*.3,q(0,3),0],rough:.03,b:.06,tint:tone(LOCAL,.75,1.1),floor:-9})}}}
  capstones(M,R,true)}
// A shut door of planks with straps of iron.
function closed(k: Timber,F: Face,h: Hole,c: number){const {u0,u1,y0,y1}=h,w=u1-u0,n=LIGHT?2:Math.max(3,Math.round(w/.19)),s={...wood(c),w:c===DARK?.16:.06};for(let i=0;i<n;i++)beam(k,F(u0+(i+.5)*w/n,y0,-.07+q(0,.012)),F(u0+(i+.5)*w/n,y1,-.07),w/n-.01,.05,s,true,facing(F));
  for(const u of[u0-.05,u1+.05])beam(k,F(u,y0-.05,.0),F(u,y1+.12,.0),.13,.16,wood(DARK),false,facing(F));beam(k,F(u0-.18,y1+.07,.02),F(u1+.18,y1+.07,.02),.18,.15,wood(WOOD),false);beam(k,F(u0-.10,y0-.05,.02),F(u1+.10,y0-.05,.02),.20,.08,wood(WOOD),false);iron(k,F,u0+.02,u1-.06,[y0+(y1-y0)*.22,y0+(y1-y0)*.76],-.03)}
function iron(k: Timber,F: Face,a: number,b: number,ys: number[],o: number){if(LIGHT)return;const e=Math.sign(b-a);for(const y of ys){beam(k,F(a,y,o),F(b-e*.10,y,o),.055,.014,IRON);for(const s of[-1,1])k.tube([F(b-e*.12,y,o),F(b-e*.05,y+s*.02,o),F(b-e*.02,y+s*.07,o),F(b-e*.08,y+s*.085,o)],.010,IRON,8);for(let i=0;i<4;i++)k.ball(.017,{p:F(a+(b-a)*(i+.4)/4.6,y,o+.008),...IRON},6)}}
// The way in: a sill worn hollow, heavy posts, a carved lintel and a leaf folded back against the wall.
function doorway(k: Timber,M: Masonry,o: House,c: number,floor: number){const D=o.d/2,u=o.door,F: Face=(a,y,q)=>[a,y,D+q],cd=c===DARK;
  M.box(2*WIDE+.42,.20,.66,{p:[u,-.02,D+.10],rough:.02,b:.05,tint:tone(LOCAL,.95,1.1),floor});M.box(2*WIDE+.1,.16,.42,{p:[u+.05,-.06,D+.58],r:[0,.05,0],rough:.03,b:.05,tint:tone(LOCAL,.9,1.1),floor});
  for(const e of[-1,1]){beam(k,F(u+e*(WIDE+.03),-.05,-.10),F(u+e*(WIDE+.03),TALL+.02,-.10),.17,.40,wood(DARK),false,[0,0,1]);beam(k,F(u+e*(WIDE+.03),TALL-.34,.12),F(u+e*(WIDE-.12),TALL-.02,.12),.09,.09,wood(WOOD))}
  beam(k,F(u-WIDE-.38,TALL+.13,-.02),F(u+WIDE+.38,TALL+.13+q(-.02,.02),-.02),.42,.24,wood(WOOD),false);
  // a sun and two stars cut into the lintel
  if(!LIGHT){for(const [x,r] of[[0,.085],[-.45,.055],[.45,.055]]){k.tor(r,.010,{p:F(u+x,TALL+.13,.195),...wood(PALE)},18);for(let i=0;i<6;i++){const a=i*1.047;k.bar(F(u+x,TALL+.13,.193),F(u+x+Math.cos(a)*r*.9,TALL+.13+Math.sin(a)*r*.9,.193),.008,wood(PALE),4)}}}
  const s=u>0?-1:1,h=u+s*(WIDE+.13),X=(a: number)=>h+s*a*Math.cos(.10),Z=(a: number)=>.10+a*Math.sin(.10);
  for(let i=0;i<6;i++){const a=.10+i*.192;beam(k,F(X(a),.04,Z(a)+.006*(i%2)),F(X(a),TALL-.06-q(0,.02),Z(a)),.184,.048,{...wood(cd?pick([WOOD,PALE,GREYED]):c),w:cd?.16:.06},false,[0,0,1])}
  for(const y of[.40,1.50])beam(k,F(X(.02),y,Z(.02)-.045),F(X(1.14),y,Z(1.14)-.045),.12,.03,wood(DARK));
  iron(k,(a,y,q)=>F(X(a),y,Z(a)+q),.0,1.02,[.40,.96,1.50],.036);if(!LIGHT){k.tor(.065,.011,{p:F(X(1.0),1.12,Z(1.0)+.06),...IRON},14);for(let i=0;i<18;i++)k.ball(.013,{p:F(X(.10+(i%6)*.192),[.20,.68,1.24][i/6|0],Z(.10+(i%6)*.192)+.032),...IRON},5)}
}
// A gallery under the gable, on beams that run out of the house.
function balcony(k: Timber,o: House,top: (u: number)=>number,c: number,pale: number){const D=o.d/2,y=o.h-.06,out=.92;let W=o.w/2-.12;while(W>1&&top(W)<y+1.0)W-=.05;const F: Face=(u,v,q)=>[u,v,D+q],col={...wood(c),w:GATES?.16:.06};
  for(let i=0;i<5;i++){const u=-W+.1+i*(2*W-.2)/4;beam(k,F(u,y-.13,-.2),F(u,y-.13,out+.12),.13,.16,wood(WOOD),false);beam(k,F(u,y-.72,.04),F(u,y-.20,out-.22),.10,.10,wood(DARK));k.add(new T.CylinderGeometry(.06,.06,.128,LIGHT?5:9) as never,{p:F(u,y-.17,out+.12),r:[0,0,1.5708],...wood(WOOD)})}
  const n=LIGHT?3:6;for(let i=0;i<n;i++)beam(k,F(-W-.12,y-.03,(i+.5)*(out+.06)/n),F(W+.12+q(-.04,.04),y-.03,(i+.5)*(out+.06)/n),(out+.06)/n-.012,.045,wood(pick([pale,WOOD,PALE])));
  const post=[-W,-W/3,W/3,W];for(const u of post){k.lathe([[.055,0],[.055,.12],[.04,.16],[.05,.42],[.038,.70],[.055,.76],[.055,.98]],{p:F(u,y,out-.05),...col,axis:[0,1,0]},9);if(Math.abs(u)>W*.9){const t=.95;k.bar(F(u,y+t,out-.05),F(u,Math.max(y+t,top(u)-.10),out-.05),.045,col,7)}}
  for(const [y1,h] of[[.84,.075],[.16,.055]]){beam(k,F(-W-.05,y+y1,out-.05),F(W+.05,y+y1,out-.05),h+.015,h,col,false);for(const e of[-1,1])beam(k,F(e*W,y+y1,.02),F(e*W,y+y1,out-.05),.06,h,col)}
  // balusters sawn to a waist
  const m=LIGHT?9:26;for(let i=0;i<m;i++){const u=-W+(i+.5)*2*W/m;for(const [a,b,w] of LIGHT?[[.18,.82,.09]]:[[.18,.36,.095],[.36,.44,.05],[.44,.60,.105],[.60,.68,.05],[.68,.82,.095]])beam(k,F(u,y+a,out-.05),F(u,y+b,out-.05),w,.026,col,true,[0,0,1])}
  for(const e of[-1,1])for(let i=0;i<(LIGHT?2:5);i++)beam(k,F(e*W,y+.18,.12+i*.15),F(e*W,y+.82,.12+i*.15),.026,.08,col)}
// Steps of stone up the side of a house to the door of its loft.
function steepStairs(M: Masonry,k: Timber,F: Face,u: number,y: number,floor: number){
  const n=8,run=.27,w=.74,u1=u-.52,u0=u1-n*run,rise=(y+.02)/(n),step=(a: number)=>a>u1?y:clamp(Math.ceil((a-u0)/run),0,n)*rise,G: Face=(a,b,q)=>F(a,b,q+w);
  rubble(M,G,u0,u+.55,-.4,a=>step(a)-.05,{floor,out:-.01,level:true});
  const block=(a: number,b: number,y0: number,y1: number,vis=63)=>M.hexa([0,1,2,3,4,5,6,7].map(i=>F(i&1?b:a,(i&2?y1:y0)+q(-.012,.012),i&4?w+.05+q(-.02,.02):.0)),{vis,b:.035,tint:tone(LOCAL,.95,1.15),floor,stain:.3});
  for(let i=0;i<n;i++)block(u0+i*run-.04,u0+(i+1)*run+.02,(i+1)*rise-.13,(i+1)*rise);block(u1-.02,u+.58,y-.13,y+.01);
  // the ends of the pier
  const E=(s: number): Face=>s<0?(a,b,q)=>F(u0-q,b,w/2+a):(a,b,q)=>F(u+.55+q,b,w/2-a);rubble(M,E(1),-w/2,w/2,-.4,()=>y-.1,{floor});rubble(M,E(-1),-w/2,w/2,-.4,()=>rise-.08,{floor});
  // a rail of poles
  const rail=(a: number)=>F(a,step(a)+.82,w-.04);for(const a of[u0+.1,u0+n*run*.5,u1+.1,u+.5])k.bar(F(a,step(a)-.05,w-.04),rail(a),.032,wood(DARK),6);k.bar(rail(u0+.02),rail(u1+.1),.030,wood(WOOD),6);k.bar(rail(u1+.1),rail(u+.55),.030,wood(WOOD),6);k.bar(rail(u+.5),F(u+.5,y+.82,.02),.030,wood(WOOD),6)}
// A flat roof by the sea: a parapet round a floor of beaten earth, with a shade of reeds.
function terrace(k: Timber,o: House,H: number,wash: number,n: number){const W=o.w/2,D=o.d/2,y=H+.42,c=lime(wash);
  k.box(o.w-.3,.08,o.d-.3,{p:[0,H+.03,0],...flat(0xb7a487)});paint(k,(c,x,_y,z)=>c.multiplyScalar(.75+.45*noise(x*2,z*2)));
  for(const e of[-1,1]){k.box(o.w-.04,.44,.26,{p:[0,H+.21,e*(D-.15)],...c,b:.04});k.box(.26,.44,o.d-.04,{p:[e*(W-.15),H+.21,0],...c,b:.04});
    for(const [a,b] of[[[-W+.12,y,e*(D-.10)],[W-.12,y,e*(D-.10)]],[[e*(W-.10),y,-D+.12],[e*(W-.10),y,D-.12]]]){k.bar(a,b,.155,c,LIGHT?5:12);paint(k,(c,x,_y,z)=>c.multiplyScalar(.82+.25*noise(x*2+n,z*2)))}for(const f of[-1,1])k.ball(.17,{p:[e*(W-.10),y+.01,f*(D-.10)],...c},10)}
  // ends of the beams that carry it, and clay spouts for the rain
  for(let i=0;i<9;i++){const x=-W+.4+i*(o.w-.8)/8;for(const e of[-1,1]){k.bar([x,H-.12,e*(D-.1)],[x+q(-.02,.02),H-.12+q(-.02,.02),e*(D+q(.14,.26))],.065,wood(pick([DARK,GREYED,WOOD])),LIGHT?4:8)}}
  for(const x of[-W*.55,W*.6]){const g=new T.CylinderGeometry(.075,.09,.55,LIGHT?4:9,1,true,1.5708,3.1416);g.rotateX(1.5708);k.add(g as never,{p:[x,H+.10,D+.16],r:[.18,0,0],c:0xa3573b,m:0,ro:.9,w:.135});const f=new T.CylinderGeometry(.07,.085,.55,LIGHT?4:9,1,true,1.5708,3.1416);f.scale(-1,1,1);f.rotateX(1.5708);k.add(f as never,{p:[x,H+.11,D+.16],r:[.18,0,0],...flat(0x6d3a28)})}
  const X=(u: number)=>-W+.35+u*o.w*.52,Z=(v: number)=>-D+.4+v*(o.d-.8),t=H+1.75;for(const u of[0,1])for(const v of[0,1])k.bar([X(u),H,Z(v)],[X(u)+q(-.04,.04),t+(v?-.12:.08),Z(v)],.045,wood(GREYED),6);for(const v of[0,1])k.bar([X(-.08),t+(v?-.12:.08),Z(v)],[X(1.08),t+(v?-.12:.08),Z(v)],.038,wood(DARK),6);
  for(let i=0;i<(LIGHT?8:34);i++){const u=(i+.5)/(LIGHT?8:34);k.bar([X(u*1.12-.06),t+.13,Z(-.07)+q(-.08,.08)],[X(u*1.12-.06)+q(-.05,.05),t-.09,Z(1.07)+q(-.12,.12)],LIGHT?.05:.021,{c:pick([0xa8935c,0x94804e,0xb8a36c]),m:0,ro:1,w:.09},4)}
  // jars, a mat and figs laid out to dry
  amphora(k,W-.55,H+.05,-D+.55,.85,[0,1,0]);amphora(k,W-.95,H+.05,-D+.5,.7,[0,2,.1]);k.add(sheet((u,v)=>[W*.25+u*1.5,H+.10+.02*noise(u*5,v*5),v*1.5-.4],6,6,true),{c:0xb29a63,m:0,ro:1,w:.09,axis:[1,0,0]});if(!LIGHT)for(let i=0;i<48;i++)k.ball(.035,{p:[W*.25+.15+(i%8)*.17+q(-.03,.03),H+.14,-.25+(i>>3)*.22+q(-.03,.03)],s:[1,.6,1],...flat(pick([0x5b3a44,0x7a4a3a,0x8f7a3f]))},6)}

interface Site{k:Timber;M:Masonry;o:House;front:Face;back:Face;right:Face;left:Face;W:number;D:number;H:number;R:Roof;l:number;r:number;door:number;lit:number;beside:number[];floor:number;top:(i: number)=>(u: number)=>number;ground:(u: number,v: number)=>number}
// A little roof over a door, on two brackets.
function hood(s: Site,F: Face,u: number,y: number,half: number,out: number,kind: 'slate'|'tile'){const p=.42,c=Math.cos(p),n=Math.sin(p),L=out/c,S: Face=(x,d,l)=>F(u+x,y-d*n+l*c,.03+d*c+l*n),k=s.k;
  for(const e of[-1,1]){const x=e*(half-.12);beam(k,S(x,0,-.09),S(x,L+.02,-.09),.10,.12,wood(WOOD),false);beam(k,F(u+x,y-.95,.06),S(x,L*.72,-.14),.09,.09,wood(DARK),false);beam(k,F(u+x,y-1.05,.05),F(u+x,y-.05,.05),.11,.09,wood(WOOD))}
  beam(k,S(-half,L-.04,-.05),S(half,L-.04,-.05),.10,.10,wood(WOOD),false);k.add(sheet((a,v)=>S((a*2-1)*half,v*L,-.01),3,1),wood(PALE));k.add(sheet((a,v)=>S((a*2-1)*half,v*L,.01),3,1,true),wood(DARK));kind==='slate'?slates(s.M,S,half+.06,L+.06,{row:.26,wide:[.22,.5]}):tegulae(k,S,half+.03,L+.04)}
// Things of the mountain houses.
function hill(n: number,s: Site){const {k,M,o,front,back,right,left,W,D,H,R,door,ground,beside,floor}=s,eave=H-.32,hang=(u: number,o=.36)=>front(u,eave-.02,o);
  if(n===0){
    // The bakery: a shelf of bread under the window, a wide oven chimney at the back, wood stacked dry under the eaves.
    const u=beside[0]??-1.9;beam(k,front(u-.62,.92,.24),front(u+.62,.92,.24),.36,.05,wood(PALE),false);for(const e of[-1,1])beam(k,front(u+e*.45,.62,.06),front(u+e*.45,.90,.36),.06,.06,wood(DARK));for(let i=0;i<6;i++){const p=front(u-.42+(i%3)*.40,.95,.16+(i/3|0)*.20);loaf(k,p[0],p[1],p[2],.10)}
    for(const [x,g] of[[-2.9,0],[-2.65,1],[-2.4,2],[2.35,2],[3.35,0]])strings(k,hang(x),g);
    const p=front(3.3,0,.28);basket(k,p[0],ground(p[0],p[2]),p[2],.24,.34,0xb0793f);sack(k,front(-3.3,ground(-3.3,D+.3)-.02,.30),[0,.4,0],1.05);sack(k,front(-2.85,ground(-2.85,D+.3)-.02,.28),[0,1.9,.06],.95,0xb7a077);
    k.bar(front(-2.35,.02,.42),front(-2.45,2.05,.10),.020,wood(PALE),6);beam(k,front(-2.45,1.70,.17),front(-2.46,2.16,.10),.24,.02,wood(PALE),false);
    firewood(k,back,-2.6,.3,1.35);firewood(k,right,-1.7,1.5,1.15);
    // the back of the great oven swells out of the wall
    const E: Face=(a,y,q)=>{const t=a/1.15*1.5708;return back(1.9+Math.sin(t)*(.95+q),y,Math.cos(t)*(.50+q)-.06)};rubble(M,E,-1.15,1.15,-.45,()=>1.55,{floor});
    k.add(sheet((a,v)=>{const t=(a*2-1)*1.5708,r=Math.cos(v*1.5708);return back(1.9+Math.sin(t)*(.97*r),1.52+.55*Math.sin(v*1.5708)+.03*noise(a*9,v*7),Math.max(0,Math.cos(t)*.52*r))},16,8),lime(0xa88a66));lantern(k,front(door+1.0,1.72,.30));beam(k,front(door+1.0,2.03,.0),front(door+1.0,2.03,.36),.04,.05,wood(DARK))}
  if(n===1){
    // The storehouse: sacks and jars wait by the door, a beam with a rope lifts them to the loft.
    hood(s,front,door,2.52,1.02,.86,'slate');
    const y=R.top(W)-.52;beam(k,left(0,y,-.3),left(0,y,1.05),.15,.18,wood(WOOD),false);k.cyl(.12,.12,.07,{p:left(0,y-.19,.88),r:[1.5708,0,0],...wood(DARK)},12);k.bar(left(.11,y-.19,.88),left(.11,1.0,.86),.013,{c:0xc7a878,m:0,w:.115},5);sack(k,left(.10,.40,.86),[0,.6,.05],.95);
    for(let i=0;i<7;i++){const u=1.0+(i%4)*.46+(i>3?.22:0),p=front(u,(i>3?.40:0)+ground(u,D+.35),.33);sack(k,[p[0],p[1]-.02+(i>3?.02:0),p[2]],i>3?[1.45,q(-.4,.4),q(-.2,.2)]:[0,q(0,6),q(-.06,.06)],1,pick([0xa98f63,0xb7a077,0x957c52]))}
    for(const [u,r] of[[2.95,.30],[-2.75,.30]]){const p=front(u,0,.36);barrel(k,p[0],ground(p[0],p[2])-.03,p[2],r,.80)}
    for(let i=0;i<6;i++){const p=right(-1.6+i*.42,0,.26);amphora(k,p[0],ground(p[0],p[2])-.05,p[2],.82,[0,i,q(-.10,.02)])}
    ladder(k,back(1.8,-.1,.85),back(1.8,H-.1,.10),[1,0,0]);firewood(k,back,-2.7,-.9,1.0);strings(k,hang(-.05,.36),2)}
  if(n===2){
    // The house of the crews: shields and spears by the door, a trophy of horns under the gable.
    const y=R.top(D+1)-.62;for(const e of[-1,1])k.tube([front(e*.06,y,.12),front(e*.30,y+.06,.16),front(e*.46,y+.26,.18),front(e*.38,y+.46,.20)],.030,flat(0xcbbd9c),14);k.lathe([[0,-.24],[.05,-.22],[.09,.0],[.11,.10],[0,.16]],{p:front(0,y-.05,.12),s:[1,1,.6],...flat(0xd4c8ad)},9);
    for(const [u,y,c] of[[-1.55,1.62,0x8c2a1e],[-2.0,1.0,0x33544f]] as const){const p=front(u,y,.13);k.add(new T.SphereGeometry(.62,LIGHT?8:22,LIGHT?3:6,0,6.2832,0,.52).rotateX(1.5708) as never,{p:[p[0],p[1],p[2]-.46],c,m:0,ro:.6,w:.05});k.tor(.305,.018,{p:[p[0],p[1],p[2]+.075],...IRON,c:0x8c6b3a},22);k.ball(.07,{p:[p[0],p[1],p[2]+.16],c:0xa07a3c,m:.75,ro:.35,w:.2},10);for(let i=0;i<8;i++){const a=i*.785;k.bar([p[0]+Math.cos(a)*.10,p[1]+Math.sin(a)*.10,p[2]+.15],[p[0]+Math.cos(a)*.25,p[1]+Math.sin(a)*.25,p[2]+.108],.012,flat(0xc9a255),4)}}
    for(let i=0;i<4;i++){const u=1.75+i*.17;k.bar(front(u,-.05,.38),front(u+q(-.05,.05),2.0,.12),.016,wood(PALE),5);k.add(new T.ConeGeometry(.03,.22,5) as never,{p:front(u,2.1,.10),r:[-.13,0,0],...IRON})}
    for(const u of[-2.0,1.55,.55])strings(k,front(u,o.h-.30,.55),u>1?0:2);lantern(k,front(-.35-.75,o.h+1.05,.55));for(const e of[-.9,.0,.8]){const p=front(e-.30+e*.12,o.h+.74,.98);k.add(sheet((u,v)=>[p[0]+u*.62+.02*Math.sin(v*9),p[1]+.07-Math.abs(v-.12)*.62,p[2]+(v<.12?-.07:.05)+.02*Math.sin(u*14)],8,8,true),{c:e<-.5?0x8c3a2e:e<.5?0xc9b48a:0x3f5a66,m:0,ro:1,w:.12});k.add(sheet((u,v)=>[p[0]+u*.62+.02*Math.sin(v*9),p[1]+.07-Math.abs(v-.12)*.62,p[2]+(v<.12?-.07:.05)+.02*Math.sin(u*14)],8,8),{c:e<-.5?0x6c2d24:e<.5?0x9b8a69:0x2f444d,m:0,ro:1,w:.12})}
    firewood(k,left,-1.7,1.6,1.25);hide(k,back,-1.95,.45,1.2,1.35,0x8f6a48)}
  if(n===3){
    // The elders' house: a bench by the door, a vine over it and steps to the loft.
    bench(k,front,-1.3,1.7);for(let i=0;i<4;i++)beam(k,front(-2.7+i*1.18,2.30,-.05),front(-2.7+i*1.18,2.42,1.0),.09,.10,wood(WOOD));for(const o of[.45,.92])k.bar(front(-2.95,2.44,o),front(1.05,2.46,o),.032,wood(DARK),6);
    for(const u of[-2.7,.84])beam(k,front(u,1.65,.05),front(u,2.32,.82),.08,.08,wood(DARK));
    vine(k,[front(-2.75,-.1,.14),front(-2.72,.9,.10),front(-2.68,1.9,.16),front(-2.4,2.45,.45),front(-1.4,2.55,.75),front(-.2,2.52,.55),front(.9,2.5,.8)],360,.34,[0x6b6a2c,0x8a6a2a,0x7e4a26],0x4a2c4e);
    const p=front(2.75,0,.3);basket(k,p[0],ground(p[0],p[2]),p[2],.24,.30,0xc9a23c);amphora(k,2.35,ground(2.35,D+.3)-.05,D+.28,.8,[0,1,0]);for(const u of[1.95,2.2,2.5])strings(k,hang(u),u>2.3?0:1);
    firewood(k,back,-2.6,-.2,1.2);braces(k,left,D,H,s.top(3));braces(k,right,D,H,s.top(2),.5);lantern(k,front(1.75,1.95,.30));beam(k,front(1.75,2.27,.0),front(1.75,2.27,.36),.04,.05,wood(DARK))}
  if(n===4){
    // The barn: hay, tools and a trough.
    for(const [u,l] of[[1.35,1.9],[1.62,1.75]]){k.bar(front(u,-.05,.40),front(u+.08,l,.14),.018,wood(PALE),6);for(let i=-1;i<2;i++)k.tube([front(u+.08,l-.02,.14),front(u+.09+i*.06,l+.08,.13),front(u+.10+i*.075,l+.34,.10)],.010,IRON,6)}
    ladder(k,right(.75,-.1,1.0),right(.42,H+.35,.30),[0,0,1]);
    k.add(sheet((u,v)=>{const a=u*6.2832,r=Math.cos(v*1.5708);return[-2.2+Math.cos(a)*r*(.85+.1*noise(u*9,v*4)),ground(-2.2,D+.2)+.62*Math.sin(v*1.5708)+.08*noise(u*13,v*9)-.03,D+.12+Math.max(-.1,Math.sin(a)*r*.48)]},LIGHT?9:26,LIGHT?4:9,false),{c:0xa8904f,m:0,ro:1,w:.09,axis:[0,1,0]});
    k.add(sheet((u,v)=>{const a=-u*6.2832,r=Math.cos(v*1.5708);return[-2.2+Math.cos(a)*r*(.85+.1*noise(1-u*9,v*4)),ground(-2.2,D+.2)+.62*Math.sin(v*1.5708)+.08*noise((1-u)*13,v*9)-.03,D+.12+Math.max(-.1,Math.sin(a)*r*.48)]},LIGHT?9:26,LIGHT?4:9,false),{c:0xa8904f,m:0,ro:1,w:.09,axis:[0,1,0]});
    for(let i=0;i<3;i++){const p=front(2.35+i*.05,1.15+i*.28,.14);k.tor(.19,.020,{p,...wood(DARK)},14)}coil(k,front(2.75,1.35,.12),front(2.75,1.42,.24),.16,.016,5);firewood(k,back,-1.9,1.9,1.15)}
  if(n===5){
    // The hunter's house: skins stretched to dry, antlers and a chopping block's worth of wood.
    hide(k,left,-1.2,.55,1.25,1.35,0x77543a);hood(s,front,door,2.62,.98,.80,'slate');
    firewood(k,right,-1.9,1.6,1.3);firewood(k,back,-2.2,-.4,1.05);const y=R.top(D)-.62;for(const e of[-1,1]){k.tube([front(e*.04,y,.12),front(e*.22,y+.10,.20),front(e*.40,y+.34,.24),front(e*.36,y+.60,.20)],.022,flat(0xb8a27c),14);for(const t of[.16,.36])k.tube([front(e*.22+e*(t-.16)*.8,y+t-.02,.21),front(e*.20+e*t*.9,y+t+.16,.32)],.014,flat(0xb8a27c),5)}
    bench(k,front,-2.05,1.1);for(const u of[-2.5,-2.2,2.4])strings(k,front(u,H-.55-Math.abs(u)*.02,.30),2);lantern(k,front(door+.98,1.75,.32));beam(k,front(door+.98,2.06,.0),front(door+.98,2.06,.38),.04,.05,wood(DARK))}
}
// Posts and braces let into the plaster of a gable.
function braces(k: Timber,F: Face,half: number,H: number,top: (u: number)=>number,gap=0){if(gap)for(const e of[-1,1])beam(k,F(e*half,H-.02,.05),F(e*gap,H-.02,.05),.14,.17,wood(WOOD),false);else beam(k,F(-half,H-.02,.05),F(half,H-.02,.05),.14,.17,wood(WOOD),false);for(const u of[-half*.55,half*.55]){beam(k,F(u,H+.05,.04),F(u,top(u)-.02,.04),.10,.13,wood(DARK));beam(k,F(u,H+.05,.035),F(u*.55,top(u*.55)-.06,.035),.09,.11,wood(DARK))}}
// Things of the houses by the sea.
function shoreSide(n: number,s: Site){const {k,M,o,front,back,right,left,W,D,H,door,ground,beside,floor}=s,eave=H-.30,hang=(u: number,o=.34)=>front(u,eave,o);
  const twine=(p: number[][])=>{for(let i=1;i<p.length;i++)billet(p[i-1],p[i],.0065,3,{c:0x7f7a5a,m:0,ro:1,w:.05})},net=(F: Face,u0: number,u1: number,y: number,drop: number)=>{if(LIGHT)return;const P=(a: number,b: number)=>F(u0+(u1-u0)*a,y-.18*Math.sin(a*9.42)**2-b*drop*(.75+.35*Math.sin(a*7+1)),.07+.05*b+.03*Math.sin(a*17));for(let i=0;i<=22;i++){const a=i/22;twine([0,.25,.5,.75,1].map(b=>P(Math.min(1,a+.05*(1-Math.abs(b*2-1))),b)))}for(let j=0;j<9;j++)twine(Array.from({length:12},(_,i)=>P(i/11,j/8)));for(let i=0;i<9;i++)k.ball(.045,{p:P((i+.5)/9,1),...flat(0xb4623a)},7);for(const a of[0,.333,.667,1])k.bar(F(u0+(u1-u0)*a,y+.02,-.02),F(u0+(u1-u0)*a,y+.04,.12),.018,wood(DARK),5)};
  const oars=(F: Face,u: number,m: number)=>{for(let i=0;i<m;i++){const a=u+i*.16;k.bar(F(a,-.05,.44),F(a+.06,2.1,.12),.022,wood(PALE),6);beam(k,F(a+.06,2.05,.13),F(a+.08,2.65,.06),.13,.022,flat(i&1?0x8c3a2b:0xe8e0cf),false)}};
  const fish=(F: Face,u0: number,u1: number,y: number)=>{k.bar(F(u0,y,.42),F(u1,y+.02,.42),.018,wood(GREYED),5);for(const u of[u0,u1])k.bar(F(u,y+.06,-.02),F(u,y,.46),.022,wood(DARK),5);if(!LIGHT)for(let u=u0+.12;u<u1;u+=.13){const p=F(u,y-.19,.42);k.ball(.10,{p,s:[.22,1.35,.5],r:[0,q(0,3),q(-.1,.1)],...flat(pick([0xa9a89a,0x8f9396,0xb9ab90]))},7);k.add(new T.ConeGeometry(.045,.09,3) as never,{p:[p[0],p[1]-.16,p[2]],s:[.4,1,1],...flat(0x8a8a80)})}};
  const pot=(u: number,v: number,h: number,c: number)=>{const y=ground(u,v);k.lathe([[0,0],[.13,0],[.20,h*.6],[.19,h*.9],[.215,h],[.18,h],[.16,h*.85],[0,h*.8]],{p:[u,y-.02,v],c:0xb0603a,m:0,ro:.85,w:.135,axis:[0,1,0]},14);vine(k,[[u,y+h*.8,v],[u+.02,y+h+.25,v],[u-.02,y+h+.5,v+.02]],70,.20,[0x4d6b35,0x5f7d3f,c])};
  const pergola=(u0: number,u1: number,y: number,out: number,leaf=true)=>{for(let u=u0,i=0;u<=u1+.01;u+=(u1-u0)/4,i++){beam(k,front(u,y,-.05),front(u,y+.06,out+.12),.08,.09,wood(GREYED));if(i%2===0)beam(k,front(u,y-.62,.05),front(u,y-.02,out*.75),.07,.07,wood(DARK))}for(const o of[.3,.62,out])k.bar(front(u0-.15,y+.09,o),front(u1+.15,y+.10,o),.026,wood(DARK),5);
    if(leaf)vine(k,[front(u0-.1,-.1,.14),front(u0-.05,1,.10),front(u0,y-.1,.16),front(u0+(u1-u0)*.3,y+.16,.6),front(u0+(u1-u0)*.65,y+.18,.45),front(u1,y+.14,.75)],460,.36,[0x55752f,0x6d8a3a,0x46652b],0x5a2f5e)};
  if(n===0){net(right,.75,2.0,1.95,1.0);oars(right,-1.9,4);pot(2.95,D+.30,.34,0xb0413a);hood(s,front,door,2.58,1.0,.82,'tile');for(let i=0;i<4;i++)strings(k,hang(-1.7+i*.35),i%3);fish(back,-2.2,-.4,2.0);firewood(k,back,.6,2.5,.9)}
  if(n===1){hood(s,front,door,2.55,1.05,.88,'tile');for(let i=0;i<7;i++){const u=.35+i*.42;amphora(k,u,ground(u,D+.28)-.06,D+.26+.04*(i%2),.92,[0,i,q(-.08,.02)])}for(const u of[3.15,-3.1]){const p=front(u,0,.34);barrel(k,p[0],ground(p[0],p[2])-.03,p[2],.28,.75)}oars(left,-.6,3);net(back,-1.0,1.05,2.0,1.15);sack(k,front(2.7,ground(2.7,D+.3),.75),[1.45,.4,0],1)}
  if(n===2){pergola(-2.6,.1,2.35,.95);bench(k,front,-1.7,1.4);pot(2.7,D+.3,.36,0xc0576a);pot(2.25,D+.26,.26,0xb0413a);net(back,-.80,.90,2.0,1.1);oars(right,.75,3)}
  if(n===3){fish(front,-2.5,-.75,2.15);pot(-2.55,D+.3,.32,0xb0413a);net(right,.75,1.95,2.0,1.0);oars(left,.2,4);firewood(k,back,-1.9,.6,.95);bench(k,front,-1.6,1.3)}
  if(n===4){net(front,1.0,3.2,2.1,1.2);oars(front,-2.9,5);net(left,-2,1.8,2.1,1.1);
    // a skiff on its side against the back wall
    const hull=(u: number,v: number,out=0)=>{const a=u*2-1,b=v*3.1416,w=1-Math.abs(a)**2.4,s=1+out+.030*((v*5+1e-4)%1);return back(a*(2.1+.16*Math.sin(b)),.56+.10*a*a-Math.cos(b)*.60*w*s,.12+Math.sin(b)*.46*w*s)};
    for(let j=0;j<10;j++){const col=j===0||j===9?0xd8cdb6:j===1||j===8?0x8c4334:0x54788a;k.add(sheet((u,v)=>hull(u,(j+v*.998)/10),LIGHT?8:22,1),{c:col,m:0,ro:.85,w:.02});paint(k,(c,x,y,z)=>into(c.multiplyScalar(.72+.4*noise(x*5+z*2,y*9)),0x7d6a52,.85*sstep(.55,.78,noise(x*3+j*7+z,y*14))))}
    k.tube(Array.from({length:13},(_,i)=>hull(i/12,.5,.03)),.028,wood(0x5f4a38),LIGHT?10:26);for(const v of[0,1])k.tube(Array.from({length:13},(_,i)=>hull(i/12,v,.02)),.026,wood(PALE),LIGHT?10:26);for(const u of[-1.2,1.1])k.bar(back(u,-.2,.62),back(u*.9,1.0,.05),.04,wood(DARK),6);
    for(let i=0;i<3;i++)k.tor(.17,.022,{p:front(1.05,1.0+i*.05,.12+i*.03),c:0xa58d68,m:0,w:.115},14)}
  if(n===5){pergola(-2.5,.0,2.4,.95);pot(-2.6,D+.55,.3,0xb0413a);pot(2.4,D+.3,.36,0xd98a9a);oars(right,-1,3);fish(back,-2,.2,1.95);bench(k,front,-1.5,1.3)}
  if(n===6){pot(.5,D+.3,.34,0xb0413a);pot(2.9,D+.3,.28,0xc0576a);net(left,.75,2.1,1.95,1.0);for(const u of[-2.2,-1.1,1.2,2.3])strings(k,front(u,H-.34,.60),(u*3|0)&1);for(let i=0;i<4;i++){const p=front(-2.4+i*1.5,o.h+.76,1.0);if(i!==1)vine(k,[[p[0],p[1]+.02,p[2]],[p[0]+.1,p[1]-.25,p[2]+.08],[p[0]+.05,p[1]-.6,p[2]+.10]],60,.16,[0x4d6b35,0x5f7d3f,0xb0413a])}firewood(k,back,-2.4,.4,1.0)}
  if(n===7){pergola(-2.7,-.1,2.35,.9);hood(s,right,0,2.45,.8,.6,'tile');fish(back,-2.2,.6,2.0);pot(2.6,D+.3,.36,0xc0576a);oars(left,.4,3);const p=front(-2.2,0,.4);basket(k,p[0],ground(p[0],p[2]),p[2],.26,.3,0x8f9396)}
  if(n===8){hood(s,front,door,2.5,1.0,.85,'tile');net(right,.75,2.0,1.95,1.0);pot(2.35,D+.3,.34,0xb0413a);pot(1.9,D+.27,.25,0xd98a9a);vine(k,[front(2.65,-.1,.12),front(2.55,1.0,.08),front(2.3,2.0,.10),front(1.4,2.35,.10),front(.4,2.75,.10)],300,.26,[0x55752f,0x6d8a3a,0xb0413a]);oars(right,-1,2);firewood(k,left,-1.7,1.2,1.0)}
}

// ---------- the square ----------
// Everything here is placed from the middle of the village, like the wagons in the desert. The hurdles stand as they always did.
const HURDLES: [number,number][]=[[0,1.2873709],[1,1.10392],[2,.9210251],[4,.4045078],[5,.2890147],[8,-.4891316],[9,-.5865557],[11,-1.0211074],[12,-1.2172861]];
export function square(k: Timber,g: (x: number,z: number)=>number,M: Masonry){
  dice=77123;bulk=new Bulk(k);M.m.makeTranslation(STATION.x,STATION.y,STATION.z);const Y=STATION.y;
  const box=(x: number,z: number,hx: number,hz: number,ry=0,top=1)=>solid({x:STATION.x+x,z:STATION.z+z,hx,hz,ry,top}),disc=(x: number,z: number,r: number,top=1)=>solid({x:STATION.x+x,z:STATION.z+z,r,top});
  const ring=(x: number,z: number,r: number): Face=>(u,y,o)=>[x+Math.sin(u/r)*(r+o),y,z+Math.cos(u/r)*(r+o)];
  // flagstones round something, worn level with the earth
  const flags=(x: number,z: number,r0: number,r1: number,a0=0,a1=6.283)=>{for(let r=r0;r<r1;){const d=Math.min(q(.38,.55)*(LIGHT?1.8:1),r1-r);for(let a=a0+q(0,.3);a<a1+.1;){const w=q(.42,.80)*(LIGHT?1.6:1)/(r+d/2),m=a+w/2;a+=w;if(q()<.07+.25*(r-r0)/(r1-r0))continue;const u=x+Math.sin(m)*(r+d/2),v=z+Math.cos(m)*(r+d/2),y=g(u,v);
      const P=(t: number,R: number,h: number)=>[x+Math.sin(t)*R,g(x+Math.sin(t)*R,z+Math.cos(t)*R)+h,z+Math.cos(t)*R],j=[0,1,2,3].map(()=>q(-.04,.04)),h=q(.012,.030);
      M.hexa([0,1,2,3,4,5,6,7].map(i=>{const c=(i&1)+(i>>2)*2;return P(m+(i&1?.5:-.5)*(w-.03/r)+j[c]/r,r+(i&4?d-.03:.0)+j[3-c],i&2?h:-.2)}),{vis:59,b:.03,chip:.8,tint:tone(LOCAL,.72,1.0),floor:Y+y-.5})}r+=d}};
  // the well: a kerb of rubble under worn slabs, and a windlass in the shade of its own little roof
  {const x=-.2,z=4.6,y=g(x,z);disc(x,z,.95,1.1);rubble(M,ring(x,z,.86),0,.86*6.283,y-.3,()=>y+.70,{floor:Y+y});for(let i=0;i<9;i++){const a=i/9*6.283,F=ring(x,z,.90),w=.90*6.283/9;M.hexa([0,1,2,3,4,5,6,7].map(j=>F(a*.90+(j&1?w-.02:.0),y+(j&2?.84:.70)+q(-.01,.01),j&4?.07+q(-.015,.015):-.34)),{b:.035,tint:tone(LOCAL,.95,1.2),floor:Y+y,stain:.4})}
   k.cyl(.64,.64,.05,{p:[x,y+.36,z],...flat(0x0d1412)},20);k.add(new T.CylinderGeometry(.62,.62,.6,LIGHT?9:20,1,true) as never,{p:[x,y+.55,z],s:[-1,1,1],...flat(0x2c2923)});
   for(const e of[-1,1]){beam(k,[x+e*.90,y-.1,z],[x+e*.90,y+2.06,z],.13,.15,wood(WOOD),false);for(const f of[-1,1])beam(k,[x+e*.90,y+1.62,z],[x+e*.90,y+2.06,z+f*.46],.07,.08,wood(DARK))}
   beam(k,[x-1.12,y+2.72,z],[x+1.12,y+2.72,z],.11,.13,wood(WOOD),false);for(const e of[-1,1])for(const f of[-1,1])beam(k,[x+e*.90,y+2.74,z],[x+e*.90,y+2.02,z+f*.72],.08,.09,wood(DARK));
   for(const f of[-1,1])for(let j=3;j>=0;j--)for(let u=-1.14;u<1.10;){const w=q(.12,.23)*(LIGHT?2:1),d=.13+j*.21;u+=w;slat(k,w-.008,.022,.34,{p:[x+u-w/2,y+2.86-d*.68,z+f*(d*.98)],r:[f*(.62-.06),q(-.03,.03),0],...wood(pick([GREYED,WOOD,0x84725c]))})}k.bar([x-1.2,y+2.86,z],[x+1.2,y+2.86,z],.045,wood(DARK),7);
   k.cyl(.10,.10,1.62,{p:[x,y+1.50,z],r:[0,0,1.5708],...wood(PALE)},10);coil(k,[x-.28,y+1.50,z],[x+.28,y+1.50,z],.115,.014,12);k.bar([x+.1,y+1.40,z],[x+.1,y+1.12,z],.013,{c:0xc7a878,m:0,w:.115},5);
   k.lathe([[0,.01],[.12,0],[.165,.27],[.15,.28],[.13,.05],[0,.04]],{p:[x+.1,y+.84,z],...wood(PALE)},12);for(const t of[.06,.21])k.tor(.128+t*.16,.010,{p:[x+.1,y+.84+t,z],r:[1.5708,0,0],...IRON},14);k.tor(.15,.008,{p:[x+.1,y+1.10,z],...IRON},12,3.1416);
   k.bar([x+.95,y+1.50,z],[x+1.10,y+1.50,z],.022,IRON,6);k.bar([x+1.10,y+1.50,z],[x+1.13,y+1.22,z],.018,IRON,6);k.bar([x+1.10,y+1.22,z],[x+1.28,y+1.22,z],.022,wood(PALE),6);flags(x,z,1.02,2.2)}
  // the bread oven beside the bakery: a clay dome on a stone bench, its mouth lit
  {const x=-13.9+3.2,z=7.7,y=g(x,z);disc(x,z,1.05,1.6);const mouth: Hole={u0:-.30,u1:.34,y0:y-.4,y1:y+.40};rubble(M,ring(x,z,.98),-Math.PI*.98,Math.PI*.98,y-.35,()=>y+.60,{floor:Y+y,holes:[mouth]});
   for(let i=0;i<11;i++){const F=ring(x,z,1.0),w=6.283/11;M.hexa([0,1,2,3,4,5,6,7].map(j=>F(i*w+(j&1?w-.02:0),y+(j&2?.68:.59)+q(-.01,.01),j&4?.09+q(-.02,.02):-.55)),{b:.025,tint:tone(LOCAL,.9,1.1),floor:Y+y,stain:.3})}
   k.box(.66,.62,.1,{p:[x+.02,y+.14,z+.72],...flat(0x0f0a07)});for(let i=0;i<7;i++)k.bar([x-.2+(i%4)*.14+(i>>2)*.07,y+.02+(i>>2)*.12,z+.70],[x-.2+(i%4)*.14+(i>>2)*.07,y+.03+(i>>2)*.12,z+1.04+q(-.04,.04)],.055,wood(pick([DARK,WOOD])),7);
   k.add(sheet((u,v)=>{const a=-u*6.283,b=v*1.5708,s=1+.045*(noise(Math.cos(a)*2+5,Math.sin(a)*2+v*4)-.5)+.02*noise(u*30,v*12);return[x+Math.cos(a)*Math.cos(b)*.90*s,y+.66+Math.sin(b)*.86*s,z+Math.sin(a)*Math.cos(b)*.90*s]},44,14),flat(0xb58a62));
   paint(k,(c,px,py,pz)=>{const n=noise(px*4,pz*4+py*3),d=Math.hypot(px-x-.1,(py-y-1.0)*.8);c.multiplyScalar(.70+.40*n);if(pz>z)into(c,0x1a130e,.85*sstep(.62,.18,d+.15*n)*sstep(y+.8,y+1.1,py));into(c,0xc9ab86,.4*sstep(.55,.75,noise(px*9+3,py*9+pz*5)))});
   k.box(.50,.40,.16,{p:[x+.1,y+.84,z+.80],...flat(0x120a07)});k.box(.40,.16,.04,{p:[x+.1,y+.75,z+.885],c:0xff7a26,e:2.2,...GLOW});for(let i=0;i<9;i++){const a=i/8*3.1416;M.box(.14,.13,.20,{p:[x+.1+Math.cos(a)*.31,y+.76+Math.sin(a)*.33,z+.90],r:[0,0,a],rough:.006,b:.02,tint:tone(LOCAL,.45,.75),floor:Y+y-.6})}
   k.lathe([[.10,0],[.10,.30],[.14,.36],[.10,.36],[.08,.30],[.08,0]],{p:[x-.1,y+1.44,z-.2],c:0x8d5236,m:0,ro:.9,w:.135,axis:[0,1,0]},12);
   k.bar([x-.95,y-.05,z+.62],[x-.72,y+1.72,z+.42],.018,wood(PALE),6);beam(k,[x-.74,y+1.62,z+.43],[x-.68,y+2.05,z+.38],.26,.018,wood(PALE),false);flags(x,z,1.14,2.0,-1.3,1.5);
   // a board of loaves cooling, a cloth under them and more in a basket below
   const bx=x+2.1,bz=z+.35,by=g(bx,bz);box(bx,bz,.75,.34,0,.8);for(const e of[-1,1]){for(const f of[-1,1])beam(k,[bx+e*.62,by-.05,bz+f*.26],[bx+e*.55,by+.72,bz+f*.14],.06,.06,wood(DARK));beam(k,[bx+e*.60,by+.26,bz-.22],[bx+e*.60,by+.26,bz+.22],.05,.05,wood(DARK))}beam(k,[bx-.6,by+.28,bz],[bx+.6,by+.28,bz],.05,.05,wood(DARK));
   for(let i=0;i<3;i++)beam(k,[bx-.78,by+.74,bz-.21+i*.21],[bx+.78+q(-.03,.03),by+.74,bz-.21+i*.21],.20,.045,wood(pick([PALE,WOOD])),false);
   k.add(sheet((u,v)=>{const s=v*1.06-.12;return[bx-.42+u*.95,by+.775+.006*noise(u*8,v*8)-(s<0?(-s)*1.6:0)-(s>.70?(s-.70)*1.1:0),bz+.36-Math.max(0,Math.min(.72,s))]},14,14),{c:0xd8cbb0,m:0,ro:1,w:.12});k.add(sheet((u,v)=>{const s=v*.12;return[bx-.42+u*.95,by+.765-s*1.6-.02*Math.sin(u*20)*v,bz+.365+.01*Math.sin(u*20)*v]},16,3,true),{c:0xcabd9f,m:0,ro:1,w:.12});
   for(let i=0;i<12;i++){const u=bx-.62+(i%6)*.25+q(-.02,.02),v=bz-.17+(i/6|0)*.29+q(-.02,.02);loaf(k,u,by+.78,v,q(.095,.118))}for(let i=0;i<3;i++)loaf(k,bx-.32+i*.24,by+.83,bz-.02+q(-.04,.04),.105);
   basket(k,bx+.25,by-.02,bz,.22,.24);for(let i=0;i<5;i++)loaf(k,bx+.25+Math.cos(i*1.26)*.10,by+.17+(i>3?.05:0),bz+Math.sin(i*1.26)*.10,.09);sack(k,[bx-.32,by-.02,bz],[0,.5,.05],.85,0xb7a077)}
  // the market stall under a striped awning
  {const x=8.4-1.6,z=6.4,y=g(x,z),c=Math.cos(-.1),s=Math.sin(-.1),P=(u: number,h: number,v: number)=>[x+u*c+v*s,y+h,z+v*c-u*s];box(x,z,1.35,.5,-.1,1);
   for(let i=0;i<4;i++)beam(k,P(-1.38,.88,-.42+i*.28),P(1.38+q(-.04,.04),.88,-.42+i*.28),.27,.05,wood(pick([PALE,WOOD])),false);for(const e of[-1,1])for(const f of[-1,1]){k.bar(P(e*1.30,-.1,f*.56),P(e*1.30,f<0?2.42:2.04,f*.62),.045,wood(WOOD),8);if(!LIGHT)coil(k,P(e*1.30,f<0?2.24:1.86,f*.61),P(e*1.30,f<0?2.36:1.98,f*.62),.052,.010,4)}
   for(let i=0;i<9;i++)beam(k,P(-1.16+i*.29,.10+q(-.02,.02),.50),P(-1.16+i*.29,.84,.50),.265,.03,wood(pick([DARK,WOOD,GREYED])),true,[0,0,1]);beam(k,P(-1.3,.30,.53),P(1.3,.30,.53),.06,.03,wood(DARK));for(const f of[-1,1])k.bar(P(-1.5,f<0?2.40:2.0,f*.64),P(1.5,f<0?2.40:2.02,f*.64),.030,wood(DARK),6);
   const roof=(u: number,v: number)=>P((u-.5)*3.15,2.46-.44*v-.13*Math.sin(u*3.14)*Math.sin(v*3.14)+.015*Math.sin(u*40)-.05*Math.abs(Math.sin(u*9.42))*Math.sin(v*3.14),-.80+v*1.72),fall=(u: number,v: number)=>{const p=roof(u,1);return[p[0],p[1]-v*(.17+.07*Math.abs(Math.sin(u*28.3))),p[2]+.02+.02*Math.sin(u*26)*v]};
   for(let i=0;i<9;i++){const at=(u: number)=>(u+i)/9,o={c:i&1?0xa83c2a:0xdccaa4,m:0,ro:1,w:.121},worn=(c: T.Color,x: number,y: number,z: number)=>c.multiplyScalar(.72+.42*noise(x*3,z*3+y));
     k.add(sheet((u,v)=>roof(at(u),v),4,14,true),o);paint(k,worn);k.add(sheet((u,v)=>{const p=roof(at(u),v);return[p[0],p[1]-.012,p[2]]},4,14),{...o,c:i&1?0x7a3022:0xa8926a});for(const f of[true,false]){k.add(sheet((u,v)=>fall(at(u),v),7,3,f),o);paint(k,worn)}}
   // baskets of apples, olives, onions and lemons, cheeses, a scale and herbs from the beam
   for(let b=0;b<4;b++){const p=P(-.98+b*.56,.90,.12);basket(k,p[0],p[1],p[2],.235,.17,[0xa8371f,0x7f9237,0xc98a2b,0x6b3345][b])}for(let i=0;i<3;i++){const p=P(1.10,.93+i*.085,-.05);k.cyl(.15-i*.015,.155-i*.015,.08,{p,...flat([0xe0c58a,0xd2b06c,0xe8d6a8][i])},16)}for(let i=0;i<4;i++){const p=P(-1.0+i*.24,.91,-.28);loaf(k,p[0],p[1],p[2],.10)}
   for(let i=0;i<7;i++){const p=P(-1.05+i*.35,1.98,.60);strings(k,p,i%3)}{const p=P(.55,1.78,.58);k.bar([p[0]-.26,p[1],p[2]],[p[0]+.26,p[1]+.02,p[2]],.010,{c:0xa07a3c,m:.75,ro:.4,w:.2},5);for(const e of[-1,1]){k.lathe([[0,0],[.08,.015],[.11,.04],[.105,.045],[0,.012]],{p:[p[0]+e*.26,p[1]-.36,p[2]],c:0xa07a3c,m:.75,ro:.4,w:.2},12);for(let j=0;j<3;j++)k.bar([p[0]+e*.26,p[1],p[2]],[p[0]+e*.26+Math.cos(j*2.1)*.10,p[1]-.32,p[2]+Math.sin(j*2.1)*.10],.003,{c:0xc7a878,m:0,w:.1},3)}}}
  // a cart of grain sacks standing on the road, with its shafts down
  {const x=.2,z=-1.3,y=g(x,z);box(x,z,1.0,1.75,.25,1.5);const q2=(u: number,h: number,v: number)=>[x+u*Math.cos(.25)+v*Math.sin(.25),y+h,z+v*Math.cos(.25)-u*Math.sin(.25)];
   for(let i=0;i<7;i++)beam(k,q2(-.78+i*.26,.82,-1.45),q2(-.78+i*.26,.82,1.45+q(-.05,.05)),.25,.05,wood(pick([WOOD,PALE,DARK])),false);for(const v of[-1.1,0,1.1])beam(k,q2(-.95,.75,v),q2(.95,.75,v),.10,.10,wood(DARK),false);
   for(const e of[-1,1]){for(let j=0;j<3;j++)beam(k,q2(e*.90,.98+j*.19,-1.46),q2(e*.93,.98+j*.19,1.46),.035,.165,wood(j&1?PALE:WOOD),false);for(const v of[-1.25,-.42,.42,1.25])beam(k,q2(e*.95,.70,v),q2(e*.99,1.58,v),.07,.06,wood(DARK),false);k.bar(q2(e*.7,.78,-1.3),q2(e*.62,.14,-2.5),.05,wood(DARK),7);nailRow(k,q2,e)}
   for(let j=0;j<2;j++)beam(k,q2(-.86,.98+j*.19,-1.47),q2(.86,.98+j*.19,-1.47),.035,.165,wood(j?PALE:WOOD),false);
   const before=k.g.length;for(const e of[-1,1])wheel(k,e*1.10,.62,.1,{});k.bar([-1.1,.62,.1],[1.1,.62,.1],.055,wood(DARK),8);const m=new T.Matrix4().makeRotationY(.25).setPosition(x,y,z);for(const w of k.g.slice(before))w.applyMatrix4(m);
   // two rows stand, a third lies across them under a rope
   const cs=[0xa98f63,0xb7a077,0x957c52,0xb0966a];for(let i=0;i<12;i++)sack(k,q2(-.55+(i%3)*.55+q(-.03,.03),.84,-1.12+(i/3|0)*.72+q(-.04,.04)),[q(-.10,.10),q(0,6),q(-.10,.10)],q(.98,1.12),pick(cs));
   for(let i=0;i<5;i++)sack(k,q2(-.30+(i%2)*.62,1.46,-1.0+i*.44),[1.5,.25+(i&1?2.9:.1)+q(-.3,.3),q(-.1,.1)],1.02,pick(cs));cord(k,[q2(-.96,1.35,-.3),q2(-.6,1.62,-.35),q2(0,1.72,-.3),q2(.6,1.62,-.25),q2(.96,1.35,-.3)],.016,{},20,5);
   for(const v of[-.9,0,.9]){const a=q2(0,0,v);COL.push({x:STATION.x+a[0],z:STATION.z+a[2],r:.95,y0:STATION.y,y1:STATION.y+2.0})}}
  // jars, crates and a stack of firewood along the walls
  const jug=(x: number,z: number,s=1)=>amphora(k,x,g(x,z)-.06,z,s,[q(-.08,.08),q(0,6),q(-.08,.08)]);
  for(const [x,z] of [[14.5,6.7],[15,6.4],[-13.9,1.0],[3.6,-4.6],[4.1,-4.3],[4.3,-4.9]]){jug(x,z,q(.85,1.05));disc(x,z,.2,.9)}
  for(const [x,z,s] of [[-4.4,-4.3,1],[-3.7,-4.5,.8],[-4.1,-4.35,.7],[12.2,7.2,.9],[16.9,.3,1]]){const h=.52*s;crate(k,.72*s,h,.6*s,[x,g(x,z)+(s===.7?.78:h/2),z],q(0,3),q(0,5)|0);if(s!==.7)disc(x,z,.42*s,h)}
  {const x=-6.4,z=8.9,y=g(x,z);box(x,z,1.05,.45,.1,1);const F: Face=(u,h,o)=>[x+u*.995+(o-.42)*.1,y+h,z-u*.1+(o-.42)*.995];firewood(k,F,-.98,.98,.98,.82);
   for(let i=0;i<9;i++)slat(k,.30,.035,1.02,{p:F(-.92+i*.23,1.08+.02*(i&1),.42),r:[0,.1,q(-.06,.06)],...wood(pick([0x4f3a28,0x5a4431,DARK]))});
   const bx=x-2.4,bz=z+1.1,b=g(bx,bz);k.lathe([[0,0],[.36,0],[.345,.2],[.32,.50],[.30,.53],[0,.545]],{p:[bx,b-.03,bz],...wood(PALE),axis:[0,1,0]},14);disc(bx,bz,.34,.6);k.bar([bx-.10,b+.50,bz],[bx-.50,b+.84,bz-.10],.018,wood(PALE),6);k.add(new T.CylinderGeometry(.035,.075,.18,5) as never,{p:[bx-.09,b+.53,bz],r:[0,0,-.9],...IRON});
   for(let i=0;i<22;i++){const a=i*2.1,r=.5+q(0,.75),u=bx+Math.cos(a)*r,v=bz+Math.sin(a)*r;i<9?k.add(new T.CylinderGeometry(.075,.085,.40,6,1,false,0,3.1416) as never,{p:[u,g(u,v)+.03,v],r:[0,a*2,1.5708],...wood(pick([PALE,WOOD]))}):slat(k,q(.03,.07),.02,q(.05,.14),{p:[u,g(u,v)+.015,v],r:[0,a,0],...flat(0xb08a5a)})}}
  // hurdles across the road side of the village, with gaps to run through
  for(const [i,ry] of HURDLES){const a=-2.86+i*.215,x=Math.cos(a)*8.05,z=Math.sin(a)*8.05,y=g(x,z),c=Math.cos(ry),s=Math.sin(ry),p=(u: number,v: number,h: number)=>[x+u*c+v*s,g(x+u*c,z-u*s)*.5+y*.5+h,z+v*c-u*s];
    box(x,z,.82,.13,ry,1);for(let j=0;j<7;j++){const u=-.78+j*.26,big=j%6===0;k.bar(p(u,0,-.25),p(u+q(-.03,.03),q(-.04,.04),(big?1.26:1.10)+q(-.06,.08)),big?.042:.026,wood(DARK,{r2:big?.032:.018}),big?8:6)}
    for(let j=0;j<13;j++)k.tube(Array.from({length:8},(_,e)=>p(-.86+e*.246+q(-.01,.01),(e+j&1?1:-1)*.040,.06+j*.076+q(-.014,.014))),q(.017,.024),wood(pick([PALE,WOOD,0x7a5a3a,GREYED])),LIGHT?7:14);
    // a footing of stones keeps the wind and the pigs out
    for(let j=0;j<7;j++){const w=q(.18,.32),P=p(-.75+j*.25,q(-.16,.16),.04);M.box(w,w*.7,w*.8,{p:P,r:[q(-.2,.2),q(0,3),q(-.2,.2)],rough:.03,b:.05,tint:tone(LOCAL,.75,1.05),floor:Y+y-.1})}
    COL.push({x:STATION.x+x,z:STATION.z+z,r:.5,y0:STATION.y-.5,y1:STATION.y+1.05})}
  // the lines and swing-poles that carry the kitchenware: tall spars wedged into cairns, bound and carved at the top
  const spar=(x: number,z: number,top: number,r: number,r2: number)=>{const y=g(x,z);k.bar([x,y-.4,z],[x,top,z],r,wood(WOOD,{r2}),10);k.lathe([[0,0],[r2*1.1,0],[r2*1.7,.05],[r2*1.7,.09],[r2,.13],[r2*1.5,.20],[r2*1.2,.27],[0,.34]],{p:[x,top-.02,z],...wood(DARK),axis:[0,1,0]},9);for(const h of[.55,1.35])if(!LIGHT)coil(k,[x,y+h,z],[x,y+h+.16,z],r*1.06,.013,5);
    for(let i=0;i<(LIGHT?5:11);i++){const a=i*1.25,d=.17+(i>5?.02:.12),s=q(.16,.26);M.box(s*1.2,s*.8,s,{p:[x+Math.cos(a)*d,y+(i>5?.20:.05),z+Math.sin(a)*d],r:[q(-.3,.3),q(0,3),q(-.3,.3)],rough:.03,b:.05,tint:tone(LOCAL,.75,1.1),floor:Y+y-.1})}};
  const wool=[0xa83c2a,0xd9b25a,0x3f6a72,0xd8cbb0];
  for(const[a,b,h]of RIG.lines){for(const e of[a,b])spar(e[0],e[1],h+.25,.085,.055);const line=(t: number)=>[a[0]+(b[0]-a[0])*t,h-.12*Math.sin(t*3.1416),a[1]+(b[1]-a[1])*t];cord(k,[line(0),line(.5),line(1)],.018,{c:0xc7a878},20,6);
    if(!LIGHT)for(let i=1;i<18;i++){if(q()<.35)continue;const p=line(i/18);for(let j=0;j<3;j++)k.bar(p,[p[0]+q(-.03,.03),p[1]-q(.10,.20),p[2]+q(-.03,.03)],.007,flat(wool[i%4]),3)}}
  for(const[x,z,h,d]of RIG.arms){spar(x,z,h+.3,.12,.075);k.bar([x,h,z],[x+d*2.4,h+.15,z],.065,wood(DARK,{r2:.05}),8);k.bar([x,h-1.1,z],[x+d*1.1,h+.05,z],.050,wood(DARK),8);coil(k,[x,h-.10,z],[x,h+.10,z],.10,.017,6);coil(k,[x+d*1.06,h-.02,z],[x+d*1.2,h+.13,z],.075,.013,4);
    for(let j=0;j<5;j++)k.bar([x-.16,g(x,z)+1.9+j*.5,z],[x+.16,g(x,z)+1.9+j*.5,z],.022,wood(PALE),5)}
  for(const [x,z] of [...RIG.lines.flatMap(([a,b])=>[a,b]),...RIG.arms])disc(x,z,.2,9);
  // washing between the bakery and the house of the crews
  {const a=[-12.4,3.0],b=[-16.1,1.2];for(const [x,z] of[a,b]){k.bar([x,g(x,z)-.3,z],[x,g(x,z)+2.1,z],.045,wood(WOOD),7);for(const e of[-1,1])k.bar([x,g(x,z)+1.96,z],[x+e*.10,g(x,z)+2.22,z],.022,wood(DARK),5);disc(x,z,.12,2)}const y=g(a[0],a[1])+2.0,line=(u: number)=>[a[0]+(b[0]-a[0])*u,y-.16*Math.sin(u*3.14),a[1]+(b[1]-a[1])*u];cord(k,[0,.25,.5,.75,1].map(line),.010,{},20,4);
   [[0xd8cbb0,.16,.62],[0x8c4a3a,.18,.80],[0xcbbd9c,.13,.55],[0x5a6c72,.20,.86],[0xc9a25c,.10,.40]].forEach(([c,w,L],i)=>{const u0=.05+i*.19;for(const flip of[true,false]){k.add(sheet((u,v)=>{const p=line(u0+u*w),s=Math.max(0,v-.08),back=v<.08?-.05:.0;return[p[0]+.05*Math.sin(u*9+i)*s,p[1]+.01-(v<.08?(.08-v)*2.4:s*L*(1+.05*Math.sin(u*7))),p[2]+back+.09*Math.sin(u*8+i*2)*s]},14,10,flip),{c,m:0,ro:1,w:.12});paint(k,(o,_x,py)=>{if(i===1&&py<y-.70&&py>y-.80||i===3&&py<y-.12&&py>y-.2)o.set(0xd9b25a)});sway(k,(_x,py)=>Math.max(0,y-.1-py)*.12)}});basket(k,a[0]-.9,g(a[0]-.9,a[1]+.4)-.02,a[1]+.45,.26,.24,0xd8cbb0)}
  stele(k,g,M);finish();
}
const nailRow=(k: Timber,at: (u: number,h: number,v: number)=>number[],e: number)=>{const a=at(0,0,0),b=at(1,0,0),n=[(b[0]-a[0])*e,0,(b[2]-a[2])*e];for(const v of[-1.25,-.42,.42,1.25])for(const h of[.98,1.17,1.36])nail(k,at(e*1.02,h,v),n,.018)};
// The old stone of the valley: a sun with eyes that was carved long before Rome, on three steps, among lamps and wool ties. It
// stands on the grass below the ledge, behind the washing, where nobody has work.
const STELE=[-15.5,14.5] as const;
function stele(k: Timber,g: (x: number,z: number)=>number,M: Masonry){
  const [x,z]=STELE,y=g(x,z)-.06,Y=STATION.y,keep=M.m.clone(),ry=.28;M.m.multiply(new T.Matrix4().makeRotationY(ry).setPosition(x,y,z));const c=Math.cos(ry),s=Math.sin(ry),P=(u: number,h: number,v: number)=>[x+u*c+v*s,y+h,z+v*c-u*s],floor=Y+y;
  // steps of long slabs
  [[1.55,.24],[1.18,.24],[.82,.24]].forEach(([r,h],j)=>{for(const e of[-1,1])for(const [a,b] of[[-1,-.25],[-.25,.35],[.35,1]]){M.slab(a*r+.01,-.3*+(j===0)+j*.24,e>0?r*.40:-r,b*r-.01,j*.24+h,e>0?r:-r*.40,{b:.045,chip:1,out:.02,tint:tone(LOCAL,.9,1.15),floor,stain:.3})}M.slab(-r+.02,j*.24-.1,-r*.42,r-.02,j*.24+h-.015,r*.42,{b:.03,tint:tone(LOCAL,.9,1.1),floor})});
  // the stone: broad at the shoulder, leaning a hair, rounded at the top
  const H=3.25,rows=LIGHT?6:15,wide=(t: number)=>(.50+.12*Math.sin(Math.min(1,t*1.15)*2.4)+.02*noise(t*7,2))*(t>.80?Math.sqrt(Math.max(.02,1-((t-.80)/.215)**2)):1),deep=(t: number)=>.23-.05*t,N=LIGHT?8:28;
  const V=(t: number,i: number)=>{const a=i/N*6.2832,ca=Math.cos(a),sa=Math.sin(a),w=wide(t),d=deep(t)*(t>.9?1-(t-.9)*2:1),e=.42,X=Math.sign(ca)*Math.abs(ca)**e*w,Z=Math.sign(sa)*Math.abs(sa)**e*d;return[X+.03*(noise(t*5,i*.6)-.5)+.05*t,.70+t*H,Z+.035*(noise(t*6+9,i*.7)-.5)]};
  for(let j=0;j<=rows;j++)for(let i=0;i<=N;i++){const p=V(j/rows,i%N),q0=V(j/rows,(i+1)%N),q1=V(j/rows,(i+N-1)%N),nx=q0[2]-q1[2],nz=-(q0[0]-q1[0]),l=Math.hypot(nx,nz)||1;M.vert(p[0],p[1],p[2],nx/l,j===rows?.8:.05,nz/l,0,0,STONE[2],.95+.12*noise(j,i),floor,.45)}
  {const b=M.P.length/3-(rows+1)*(N+1);for(let j=0;j<rows;j++)for(let i=0;i<N;i++){const a=b+j*(N+1)+i,e=a+N+1;M.I.push(a,e,a+1,a+1,e,e+1)}const top=M.vert(.05,.70+H+.02,0,0,1,0,0,0,STONE[2],1,floor,.2);for(let i=0;i<N;i++)M.I.push(top,b+rows*(N+1)+i+1,b+rows*(N+1)+i)}
  // relief on both faces: the sun, its rays, a spiral on either side, a stag and two goats below
  for(const f of[1,-1]){const F=(u: number,h: number,o=0)=>[u*f+.035,h,f*(.205-.05*(h-.7)/H+o)],line=(p: number[][],w: number,d=.045)=>{for(let i=0;i<p.length-1;i++){const [a,b]=p[i],[u,v]=p[i+1],l=Math.hypot(u-a,v-b)||1,nx=-(v-b)/l*w/2,ny=(u-a)/l*w/2,ex=(u-a)/l*w*.2,ey=(v-b)/l*w*.2;
      const q=[[a-nx-ex,b-ny-ey],[u-nx+ex,v-ny+ey],[a+nx-ex,b+ny-ey],[u+nx+ex,v+ny+ey]];M.hexa([0,1,2,3,4,5,6,7].map(i=>{const e=q[i&3],o=i&4?d:-.05;return F(e[0],e[1],o)}).map((p,i,L)=>f>0?p:L[i^4]),{vis:f>0?47:31,b:.012,chip:.4,out:.0,tint:STONE[2],shade:1.35,floor,stain:.1})}};
    if(LIGHT&&f<0)continue;const arc=(cx: number,cy: number,r: number,a0: number,a1: number,n: number,g=0)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n,R=r*(1-g*i/n);return[cx+Math.cos(a)*R,cy+Math.sin(a)*R]});
    line(arc(0,3.12,.30,0,6.2832,LIGHT?8:20),.055,.06);line(arc(0,3.12,.17,0,6.2832,LIGHT?6:14),.035);if(!LIGHT)for(let i=0;i<12;i++){const a=i*.5236;line([[Math.cos(a)*.345,3.12+Math.sin(a)*.345],[Math.cos(a)*(i&1?.41:.46),3.12+Math.sin(a)*(i&1?.41:.46)]],.05)}
    for(const e of[-1,1])line([[e*.075,3.17],[e*.055,3.17]],.045);line([[-.07,3.03],[0,3.01],[.07,3.03]],.022);if(LIGHT)continue;
    for(const e of[-1,1])line(arc(e*.27,2.38,.17,e>0?3.1416:0,e>0?3.1416+11:-11,22,.82),.030);
    line([[-.50,2.62],[.50,2.62]],.035);line([[-.50,2.12],[.50,2.12]],.035);
    const beast=(X: number,Yy: number,s: number,e: number,horn: number)=>{const p=(a: number,b: number)=>[X+a*s*e,Yy+b*s];line([p(-.26,.02),p(.20,.04)],.15*s);line([p(.18,.06),p(.32,.26)],.08*s);line([p(.30,.27),p(.42,.22)],.065*s);for(const a of[-.26,-.17,.12,.21])line([p(a,-.02),p(a+.03,-.20),p(a-.01,-.34)],.035*s);line(horn?[p(.31,.30),p(.22,.44),p(.08,.46),p(.0,.38)]:[p(.30,.30),p(.24,.48),p(.34,.66)],.030*s);if(!horn){line([p(.26,.44),p(.12,.56)],.025*s);line([p(.33,.30),p(.42,.48),p(.40,.64)],.028*s)}line([p(-.27,.06),p(-.33,.0)],.03*s)};
    beast(-.02,1.72,.92,1,0);beast(-.20,1.12,.60,1,1);beast(.24,1.14,.52,-1,1)}
  // two smaller stones, half sunk, and what people leave here
  for(const [u,v,h,w,a] of[[-1.9,-.3,1.35,.50,.08],[1.95,-.15,1.05,.46,-.10],[-1.35,-1.75,.75,.4,.05],[1.3,-1.7,.85,.42,-.05]])M.box(w,h+.5,.30,{p:[u,h/2-.1,v],r:[a*.6,a*3,a],rough:.06,b:.09,chip:1.2,tint:tone(LOCAL,.85,1.05),floor});
  for(let i=0;i<30;i++){const a=q(0,6.28),r=q(1.7,2.7),e=q(.10,.26);M.box(e*1.3,e*.7,e,{p:[Math.cos(a)*r,.03,Math.sin(a)*r],r:[q(-.3,.3),a,q(-.3,.3)],rough:.03,b:.05,tint:tone(LOCAL,.75,1.05),floor:floor-.1})}
  M.m.copy(keep);
  for(const [u,v,h] of[[-.55,.98,.48],[.0,1.05,.48],[.50,.95,.48],[-1.05,1.30,.24],[1.1,1.28,.24],[.95,.55,.48]]){const p=P(u,h,v);k.lathe([[0,0],[.05,0],[.085,.035],[.09,.055],[.06,.05],[0,.03]],{p,c:0x9a5636,m:0,ro:.85,w:.02},10);k.lathe([[0,.03],[.016,.055],[.010,.10],[0,.13]],{p:[p[0],p[1],p[2]+.05],c:0xffa045,e:4,...GLOW},6)}
  for(const e of[-1,1]){const p=P(e*1.0,.24,.95);amphora(k,p[0],p[1]-.02,p[2],.55,[0,e,0])}{const p=P(.28,.48,.82);basket(k,p[0],p[1],p[2],.16,.12,0xa8371f);for(let i=0;i<3;i++){const p=P(-.28+i*.16,.48,.80);loaf(k,p[0],p[1],p[2],.085)}}
  // ties of dyed wool round its foot and a wreath of fir
  for(let j=0;j<3;j++){const h=1.02+j*.06;k.tube(Array.from({length:17},(_,i)=>{const a=i/16*6.2832,ca=Math.cos(a),sa=Math.sin(a);return P(.02+Math.sign(ca)*Math.abs(ca)**.5*.625,h+.02*Math.sin(a*3+j),Math.sign(sa)*Math.abs(sa)**.5*.275)}),.018,flat([0xa83c2a,0xd9b25a,0x3f6a72][j]),LIGHT?12:44)}if(!LIGHT)for(let i=0;i<16;i++){const p=P(q(-.5,.5),1.04,.30);k.bar(p,[p[0]+q(-.03,.03),p[1]-q(.18,.42),p[2]+q(.0,.05)],.008,flat([0xa83c2a,0xd9b25a,0x3f6a72,0xd8cbb0][i%4]),4)}
}
// Nobody walks through the stone. It is made solid last, so that it moves nothing that is dealt by chance.
export function settle(){const x=STATION.x+STELE[0],z=STATION.z+STELE[1];solid({x,z,r:1.5,top:4});for(const y of[0,.9,1.8,2.7])COL.push({stone:true,x,z,r:.5,y0:height(x,z)+y,y1:height(x,z)+y+1.05});OBST.push({x,z,r:1.8})}

// Fields and folds around the houses: fences, a kitchen garden, haystacks.
export function farm(put: Put,M: Masonry,stand: Stand){
  dice=5512;
  // Split rails in notched posts, no two of one length.
  const fence=(pts: number[][])=>{for(let i=1;i<pts.length;i++){const [a,b]=pts[i-1],[c,d]=pts[i],L=Math.hypot(c-a,d-b),ry=-Math.atan2(d-b,c-a),k=new Timber(),x=(a+c)/2,z=(b+d)/2,y0=height(x,z),y=(u: number)=>height(x+u*Math.cos(ry),z-u*Math.sin(ry))-y0,n=Math.max(1,Math.round(L/1.5));
    for(let j=0;j<=n;j++){const u=-L/2+j*L/n,h=1.12+q(-.08,.10);beam(k,[u,y(u)-.3,0],[u+q(-.05,.05),y(u)+h,q(-.05,.05)],.11,.10,wood(pick([DARK,GREYED])),false);if(!LIGHT)coil(k,[u,y(u)+.74,0],[u,y(u)+.84,0],.082,.010,3);if(j<n){const v=u+L/n;for(const h of[.30,.56,.82]){const a=q(-.05,.05),b=q(-.05,.05),r=q(.030,.044);k.bar([u-q(.05,.22),y(u)+h+a,.075],[v+q(.05,.22),y(v)+h+b,.075],r,wood(pick([PALE,GREYED,WOOD]),{r2:r*q(.7,1)}),6)}}}
    put(k,x,z,ry);solid({x,z,hx:L/2,hz:.09,ry,top:1})}};
  // the kitchen garden in front of the storehouse: cabbages, leeks and beans on poles in beds edged with stone
  {const X=13.6,Z=-51.4;for(let r=0;r<5;r++){const k=new Timber();
     if(r===1||r===3)for(let i=0;i<(LIGHT?10:34);i++){const u=-2.7+i*(LIGHT?.56:.16)+q(-.03,.03),h=q(.22,.38);for(let j=0;j<3;j++){const a=j*2.1+i,c=Math.cos(a),s=Math.sin(a),P=[u-s*.02,.0,c*.02,u+s*.02,.0,-c*.02,u+c*h*.45,h,s*h*.45],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...P,...P.slice(3,6),...P.slice(0,3),...P.slice(6)],3));g.computeVertexNormals();k.add(g as never,flat(pick([0x5f8a3c,0x4c7434,0x7a9a4a])))}}
     else if(r===0)for(let i=0;i<7;i++){const u=-2.5+i*.82;for(const e of[-1,1])k.bar([u+e*.16,-.1,e*.14],[u-e*.05,1.35,-e*.04],.014,wood(PALE),5);vine(k,[[u+.15,0,.13],[u+.05,.5,.05],[u+.02,.9,.02],[u-.03,1.3,0]],46,.12,[0x4c6a2c,0x5f7c34,0x7d8a3c])}
     else for(let i=0;i<12;i++){const u=-2.6+i*.47+q(-.04,.04),h=q(.13,.20),c=pick([0x5f8248,0x6f9455,0x587a50]);if(LIGHT){k.add(new T.IcosahedronGeometry(h,0) as never,{p:[u,h*.5,0],...flat(c)});continue}k.ball(h*.62,{p:[u,h*.55,0],...flat(0x8fae66)},8);for(let j=0;j<9;j++){const a=j*2.4,t=.35+.6*(j/9);k.add(sheet((p,v)=>{const w=(p-.5)*1.5,e=.25+v*.95;return[u+(Math.cos(a)*e-Math.sin(a)*w*Math.sin(v*2.6+.3))*h,h*(.15+v*(1.25-t)+.12*Math.sin(p*9)*v-.3*w*w),(Math.sin(a)*e+Math.cos(a)*w*Math.sin(v*2.6+.3))*h]},4,3,true),flat(c))}}
     k.add(new T.CylinderGeometry(.24,.36,5.8,LIGHT?6:9,LIGHT?1:14) as never,{p:[0,-.14,0],r:[0,0,1.5708],...flat(0x4a3524)});put(k,X,Z-1.7+r*.78,-.05)}
   fence([[X-3.4,Z-2.3],[X-3.4,Z+2.1],[X+3.4,Z+1.8]]);fence([[X+3.4,Z+1.8],[X+3.4,Z-2.6]])}
  // the goats' fold on the west meadow
  fence([[-44.5,-73.5],[-38.6,-70.8],[-35.4,-74.6]]);fence([[-37.6,-80.4],[-43.6,-81],[-46.4,-77.4],[-44.5,-73.5]]);
  const stack=(x: number,z: number,s: number)=>{const k=new Timber(),n=q(0,50);k.bar([0,0,0],[q(-.05,.05),3.0*s,0],.05,wood(DARK),6);
    // raked into skirts, one over the other, and roped down
    for(let j=4;j>=0;j--)k.add(sheet((u,v)=>{const a=-u*6.2832,t=(j+v*1.25)/5,h=2.35*(1-t*.98),r=(.16+1.28*Math.sin(Math.min(1,t*1.02)*1.62))*(1+.05*v)+.09*noise(Math.cos(a)*3+n+j,Math.sin(a)*3+v)+.05*noise(u*40,j+v*3);return[Math.cos(a)*r*s*.92,h*s+.05*noise(u*31,j)*v,Math.sin(a)*r*s*.92]},LIGHT?12:44,LIGHT?2:5,true),{c:pick([0xc4ab66,0xb09a5a,0xd0b974]),m:0,ro:1,w:.09,axis:[0,1,0]});
    if(!LIGHT){for(let i=0;i<4;i++){const a=i*1.57+n,c=Math.cos(a),d=Math.sin(a);cord(k,[[c*.1,2.4*s,d*.1],[c*.86*s,1.72*s,d*.86*s],[c*1.36*s,.85*s,d*1.36*s],[c*1.40*s,.42*s,d*1.40*s]],.014,{},12,4);k.ball(.10,{p:[c*1.40*s,.34*s,d*1.40*s],...flat(0x8b857a,{w:.16})},8)}
      for(let i=0;i<120;i++){const a=q(0,6.28),r=s*q(1.15,1.6),b=a+q(-.5,.5);k.bar([Math.cos(a)*r,.02+q(0,.2),Math.sin(a)*r],[Math.cos(b)*(r+.12),.02,Math.sin(b)*(r+.12)],.006,{c:0xb39a62,m:0,w:.09},3)}}
    put(k,x,z,n);solid({x,z,r:1.15*s,top:2*s});OBST.push({x,z,r:1.2*s});COL.push({x,z,r:1.05*s,y0:height(x,z)-1,y1:height(x,z)+2.1*s})};
  stack(39.6,-58.6,1);stack(41.4,-61.8,.85);stack(-39,-64.2,.9);
  // a little shrine where the road leaves the village: a niche with a lamp under two leaning slates
  {const x=9.6,z=-78.6,y=height(x,z),k=new Timber();stand(x,z,-.4);const floor=M.floor(0,0);M.box(1.25,.34,1.05,{p:[0,.03,0],tint:STONE[2],rough:.03,b:.06});for(const [a,b] of[[-.36,.14],[.36,.14],[0,-.22]]){for(let i=0;i<4;i++)M.box(a?.20:.86,.215,a?.50:.24,{p:[a,.31+i*.215,b*(a?.2:1)],rough:.016,b:.035,tint:tone(LOCAL,.85,1.15),floor})}
   M.box(.98,.14,.72,{p:[0,1.14,0],tint:STONE[0],rough:.02,floor});M.box(.52,.09,.40,{p:[0,.36,.02],tint:STONE[2],rough:.01,floor});for(const e of[-1,1])M.box(.74,.07,.86,{p:[e*.27,1.38,0],r:[0,0,-e*.62],tint:tone(SLATE,.8,1.1),rough:.02,b:.02,floor});M.box(.30,.10,.90,{p:[0,1.60,0],tint:tone(SLATE),rough:.02,floor});
   k.lathe([[0,0],[.07,0],[.05,.10],[.065,.20],[.05,.30],[.035,.32],[.055,.38],[.04,.46],[0,.47]],{p:[.0,.40,-.02],...flat(0xb9b2a4)},10);k.lathe([[0,.0],[.02,.03],[.012,.08],[0,.11]],{p:[.12,.45,.15],c:0xffa045,e:4,...GLOW},6);k.lathe([[0,0],[.045,0],[.06,.03],[0,.03]],{p:[.12,.41,.15],...flat(0x9a5636)},8);for(let i=0;i<8;i++)k.bar([-.2+i*.05,.42,.16],[-.24+i*.055,.50+.02*(i%3),.26],.009,flat([0xa83c2a,0xd9b25a,0x5f7c34][i%3]),4);
   put(k,x,z,-.4);solid({x,z,r:.7,rock:1,top:1.6});COL.push({stone:true,x,z,r:.55,y0:y-.5,y1:y+1.5})}
  deal(1344787257)
}

// The Tuscan farm uses the same tegulae and curved joint covers as the coast.
export {strings, basket, sack, barrel, vine};
export function tiledRoof(k: Timber, x: number, y: number, z: number, width: number, depth: number) {
  const pitch = .36, half = depth / 2, over = .72;
  const roof = roofing(width / 2 + over, half, over, y, half * pitch, .09, false, x);
  const local = begin();
  frame(local, roof, half, 0x603e28);
  for (const e of [-1, 1]) tegulae(local, roof.side(e), roof.X + .02, roof.L + .05);
  ridgeTiles(local, roof, false);
  finish();
  for (const piece of local.g) k.g.push(piece.translate(x, 0, z));
}
