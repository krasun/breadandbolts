// Continuous skinned people. Base anatomy: MakeHuman body (CC0). Clothing is grown from that body here.
import {LIGHT,COARSE,people,simplify} from './light.ts';
import * as T from 'three';
import {PH,V,Kit,U,clamp,lerp,sstep,rnd,noise} from './core.ts';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {helmets} from './human.ts';
import {MT,KIND,swatches} from './cloth.ts';
import {unpack} from './unpack.ts';
import {BUILT} from './built.ts';
import info from './tex/body.json';
import type {Geometry, Surface, Vec} from './types.ts';
export type Joint=keyof typeof info.j;
type Nums=number[]|Float32Array;
type Field=(x: number,y: number,z: number)=>number;
type PerVertex=(i: number,x: number,y: number,z: number)=>number;
type Keep=(i: number,x: number,y: number,z: number)=>boolean|number;
// Bones and their shares, [[bone, weight], ...], or a function that finds them for a point.
type Weights=number[][];
type Skin=(x: number,y: number,z: number,v?: number)=>Weights;
interface Anatomy{n:number;P:Float32Array;q:Uint16Array;w:Uint8Array;nb:number[][];wt:(i: number,b: number)=>number;along:(i: number,a: Joint,b: Joint)=>number}
interface Piece{near:Geometry;far:Geometry|null;shade:number}
interface Look{c?:number;ro?:number;m?:number;e?:number;w?:number;tn?:number}
interface LayerOptions extends Look{off?:number|PerVertex;sm?:number;fold?:((x: number,y: number,z: number,i: number)=>number)|null;paint?:((i: number,x: number,y: number,z: number,base: number[])=>number[])|null;occ?:PerVertex|null;edge?:PerVertex|null;shade?:number}
interface Card{path:number[][];n:Vec;w:number;s:Weights;taper?:number}
interface Stage{tS:{value:T.Texture|null};d:Float32Array;t:T.DataTexture;m:T.Material;dm:T.Material;I:T.InstancedBufferAttribute;L:Crowd[];n:number;done:number;ready:number;slots:number;eye:Float32Array}
export const J=Object.fromEntries(Object.entries(info.j).map(([k,a])=>[k,V(...a)]));
const NB=15,W=NB*3+3,len=(a: Joint,b: Joint)=>J[a].distanceTo(J[b]);
export const DIM={th:len('hipL','kneeL'),sh:len('kneeL','ankL'),ua:len('shL','elL'),fa:len('elL','gripL'),hx:J.hipL.x,sx:J.shL.x,ty:J.shL.y-J.hipL.y};
let B: Anatomy;
function load(){if(B)return B;const s=atob(BODY),d=new Uint8Array(s.length);for(let i=0;i<d.length;i++)d[i]=s.charCodeAt(i);const u=unpack(d,info.n,info.f);const n=info.n,p=new Int16Array(u.buffer,0,n*3),q=new Uint16Array(u.buffer.slice(n*6,n*6+info.f*2)),w=u.slice(n*6+info.f*2);const P=new Float32Array(n*3);for(let i=0;i<P.length;i++)P[i]=p[i]/16000;
  const nb=Array.from({length:n},()=>new Set<number>());for(let i=0;i<q.length;i+=4)for(let k=0;k<4;k++){const a=q[i+k],b=q[i+(k+1)%4];if(a!=b){nb[a].add(b);nb[b].add(a)}}
  const wt=(i: number,b: number)=>{let s=0;for(let k=0;k<4;k++)if(w[i*8+k]==b)s+=w[i*8+4+k];return s/255};
  const along=(i: number,a: Joint,b: Joint)=>{const A=J[a],D=J[b],dx=D.x-A.x,dy=D.y-A.y,dz=D.z-A.z;return((P[i*3]-A.x)*dx+(P[i*3+1]-A.y)*dy+(P[i*3+2]-A.z)*dz)/(dx*dx+dy*dy+dz*dz)};
  // The scan holds its thumbs out. Fold each one forward along the fist, by distance over the skin from its tip.
  for(const e of[1,-1]){const X=J.latL.clone().normalize(),Y=J.palmL.clone();Y.addScaledVector(X,-Y.dot(X)).normalize();const Z=V().crossVectors(X,Y),g=J.gripL,at=(i: number)=>V(P[i*3]*e,P[i*3+1],P[i*3+2]).sub(g),F=new Map<number,number>();let tip=-1,m=9;
    for(let i=0;i<n;i++)if(wt(i,e>0?7:8)>.5){const d=at(i).dot(X);if(d<m){m=d;tip=i}}
    const Q=[tip];F.set(tip,0);for(let h=0;h<Q.length;h++){const i=Q[h],a=at(i),f=F.get(i)!;for(const j of nb[i]){const d=f+a.distanceTo(at(j));if(d<.078&&d<(F.get(j)??9)-1e-6){F.set(j,d);Q.push(j)}}}
    const O=V().addScaledVector(X,-.050).addScaledVector(Y,-.012).addScaledVector(Z,.066),a0=V(-.044,-.020,-.033).normalize(),a1=V(-.013,.024,-.045).normalize(),q0=new T.Quaternion().setFromUnitVectors(V().addScaledVector(X,a0.x).addScaledVector(Y,a0.y).addScaledVector(Z,a0.z),V().addScaledVector(X,a1.x).addScaledVector(Y,a1.y).addScaledVector(Z,a1.z)),q=new T.Quaternion();
    for(const [i,d] of F){const v=at(i).sub(O).applyQuaternion(q.identity().slerp(q0,sstep(.074,.036,d))).add(O).add(g);P[i*3]=v.x*e;P[i*3+1]=v.y;P[i*3+2]=v.z}}
  return B={n,P,q,w,nb:nb.map(s=>[...s]),wt,along}}
const smoothed=new Map<number,Float32Array>();
const smooth=(it: number)=>{if(!it)return B.P;if(smoothed.has(it))return smoothed.get(it)!;const {n,nb}=B;let A=B.P;for(let t=0;t<it;t++){const C=A.slice();for(let i=0;i<n;i++){const L=nb[i];if(!L.length)continue;let x=0,y=0,z=0;for(const j of L){x+=A[j*3];y+=A[j*3+1];z+=A[j*3+2]}const q=.5/L.length;C[i*3]=A[i*3]*.5+x*q;C[i*3+1]=A[i*3+1]*.5+y*q;C[i*3+2]=A[i*3+2]*.5+z*q}A=C}smoothed.set(it,A);return A};
const normals=(P: Float32Array)=>{const {q,n}=B,N=new Float32Array(n*3),a=V(),b=V(),c=V();for(let i=0;i<q.length;i+=4){const[i0,i1,i2,i3]=[q[i],q[i+1],q[i+2],q[i+3]];a.set(P[i2*3]-P[i0*3],P[i2*3+1]-P[i0*3+1],P[i2*3+2]-P[i0*3+2]);b.set(P[i3*3]-P[i1*3],P[i3*3+1]-P[i1*3+1],P[i3*3+2]-P[i1*3+2]);c.crossVectors(a,b);for(const j of[i0,i1,i2,i3]){N[j*3]+=c.x;N[j*3+1]+=c.y;N[j*3+2]+=c.z}}for(let i=0;i<n;i++){const l=Math.hypot(N[i*3],N[i*3+1],N[i*3+2])||1;N[i*3]/=l;N[i*3+1]/=l;N[i*3+2]/=l}return N};
const col=new T.Color(),lin=(h: number)=>{col.set(h);return[col.r,col.g,col.b]},TAU=6.2832;
// Geometry detail draws from its own sequence, so restyling an outfit never moves the shared one.
let seed=77;const own=(a=1,b?: number)=>{seed=seed*16807%2147483647;const r=seed/2147483647;return b===undefined?r*a:a+r*(b-a)};
const raw=(p: Nums,n: number[] | Float32Array,c: number[] | Float32Array,m: number[] | Float32Array,s: Nums,w: Nums,t: Nums,I: number[])=>{const g=new T.BufferGeometry();([['position',p,3],['normal',n,3],['color',c,3],['aMat',m,4],['aSk',s,4],['aSw',w,4],['aTn',t,1]] as [string,Nums,number][]).forEach(([k,a,z])=>g.setAttribute(k,new T.BufferAttribute(a instanceof Float32Array?a:new Float32Array(a),z)));g.setIndex(I);return g};
// Every piece carries a near and a far version. shade=0 keeps small pieces out of the shadow pass.
const piece=(near: T.BufferGeometry,far: T.BufferGeometry|null=near,shade=1): Piece=>({near,far,shade});
// Far bodies collapse each small cell of the base mesh onto one of its own vertices. All layers share the
// cells, so cloth stays outside skin at any distance.
let cells: Int32Array;
const cell=()=>{if(cells)return cells;const {n,P,w}=B,M=new Map<number,number[]>(),K=new Float64Array(n);for(let i=0;i<n;i++){const x=P[i*3],y=P[i*3+1],z=P[i*3+2],s=y>1.54&&Math.abs(x)<.12?.020:.030,k=((((Math.floor(x/s)+64)*256+Math.floor(y/s))*256+Math.floor(z/s)+64)*32+w[i*8])*2+(i>=info.eye?1:0);K[i]=k;let c=M.get(k)!;if(!c)M.set(k,c=[0,0,0,0,-1,9]);c[0]+=x;c[1]+=y;c[2]+=z;c[3]++}
  for(let i=0;i<n;i++){const c=M.get(K[i])!,d=(P[i*3]-c[0]/c[3])**2+(P[i*3+1]-c[1]/c[3])**2+(P[i*3+2]-c[2]/c[3])**2;if(d<c[5]){c[5]=d;c[4]=i}}
  return cells=Int32Array.from(K,k=>M.get(k)![4])};
const thinIndex=(I: number[],to: (i: number)=>number)=>{const O: number[]=[],seen=new Set<number>();for(let i=0;i<I.length;i+=3){const a=to(I[i]),b=to(I[i+1]),c=to(I[i+2]);if(a==b||b==c||a==c)continue;const q=[a,b,c].sort((x: number,y: number)=>x-y),k=(q[0]*262144+q[1])*262144+q[2];if(seen.has(k))continue;seen.add(k);O.push(a,b,c)}return O};
// a layer of cloth, hide or metal grown from the body; keep(i) chooses the region
function layer(keep: Keep,{off=0,sm=0,c=0xffffff,ro=.9,m=0,e=0,w=1,tn=0,fold=null,paint=null,occ=null,edge=null,shade=1}: LayerOptions={}): Piece{const {n,q,w:bw}=B,P0=smooth(sm),N0=normals(P0),P=P0.slice(),F=new Float32Array(n);for(let i=0;i<n;i++){const x=P0[i*3],y=P0[i*3+1],z=P0[i*3+2],f=F[i]=fold?fold(x,y,z,i):0,o=(typeof off=='function'?off(i,x,y,z):off)+f;for(let k=0;k<3;k++)P[i*3+k]+=N0[i*3+k]*o}
  const N=normals(P),ok=new Uint8Array(n),base=lin(c);for(let i=0;i<n;i++)ok[i]=keep(i,B.P[i*3],B.P[i*3+1],B.P[i*3+2])?1:0;const I=[];
  for(let i=0;i<q.length;i+=4){const a=q[i],b=q[i+1],d=q[i+2],f=q[i+3];if(ok[a]&ok[b]&ok[d]&ok[f]){I.push(a,b,d);if(d!=f)I.push(a,d,f)}}
  const emit=(I: number[])=>{const map=new Int32Array(n).fill(-1),L: number[]=[],J=I.map((i: number)=>map[i]<0?(L.push(i),map[i]=L.length-1):map[i]),k=L.length,p=new Float32Array(k*3),nn=new Float32Array(k*3),C=new Float32Array(k*3),A=new Float32Array(k*4),S=new Float32Array(k*4),Wt=new Float32Array(k*4);
    L.forEach((i: number,j)=>{const x=B.P[i*3],y=B.P[i*3+1],z=B.P[i*3+2];for(let e=0;e<3;e++){p[j*3+e]=P[i*3+e];nn[j*3+e]=N[i*3+e]}C.set(paint?paint(i,x,y,z,base):base,j*3);A.set([ro,m,e+(edge?.9*clamp(edge(i,x,y,z)):0),w*(occ?occ(i,x,y,z):1)*(fold?clamp(.80+F[i]*28,.35,1):1)],j*4);for(let e=0;e<4;e++){S[j*4+e]=bw[i*8+e];Wt[j*4+e]=bw[i*8+4+e]/255}});return raw(p,nn,C,A,S,Wt,new Float32Array(k).fill(tn),J)};
  const rep=cell(),alt=new Int32Array(n).fill(-1);for(let i=0;i<n;i++)if(ok[i]&&(alt[rep[i]]<0||rep[i]==i))alt[rep[i]]=i;
  return piece(emit(I),emit(thinIndex(I,(i: number)=>alt[rep[i]])),shade)}
// a smooth sheet over u,v. f(u,v) -> [x,y,z, occlusion, brightness, tint, colour, edge]; v may be a list of rows
function sheet(nu: number,vs: number[] | number,f: (u: number,v: number)=>(number|undefined)[],{c=0xffffff,ro=.9,m=0,e=0,w=1,tn=0}: Look={},skin: Skin){if(!Array.isArray(vs))vs=Array.from({length:vs+1},(_,i)=>i/(vs as number));const nv=vs.length,R=nu+1,p: number[]=[],C: number[]=[],A: number[]=[],S: number[]=[],Wt: number[]=[],t: number[]=[],I: number[]=[],Q: number[][]=[];
  for(let j=0;j<nv;j++)for(let i=0;i<R;i++){const a=f(i/nu,vs[j]),b=lin(a[6]??c),l=a[4]??1;Q.push(a as number[]);p.push(a[0]!,a[1]!,a[2]!);C.push(b[0]*l,b[1]*l,b[2]*l);A.push(ro,m,e+.9*(a[7]??0),w*(a[3]??1));t.push(a[5]??tn);const s=skin(a[0]!,a[1]!,a[2]!,vs[j]);for(let k=0;k<4;k++){S.push(s[k]?.[0]??0);Wt.push(s[k]?.[1]??0)}if(i<nu&&j<nv-1){const k=j*R+i;I.push(k,k+1,k+R,k+1,k+R+1,k+R)}}
  const N=[],x=V(),y=V(),a0=Q[0],a1=Q[nu],loop=Math.hypot(a0[0]!-a1[0]!,a0[1]!-a1[1]!,a0[2]!-a1[2]!)<1e-3;for(let j=0;j<nv;j++)for(let i=0;i<R;i++){const l=Q[j*R+(i?i-1:loop?nu-1:0)],r=Q[j*R+(i<nu?i+1:loop?1:nu)],u=Q[Math.max(0,j-1)*R+i],d=Q[Math.min(nv-1,j+1)*R+i];x.set(r[0]!-l[0]!,r[1]!-l[1]!,r[2]!-l[2]!).cross(y.set(d[0]!-u[0]!,d[1]!-u[1]!,d[2]!-u[2]!)).normalize();N.push(x.x,x.y,x.z)}
  return raw(p,N,C,A,S,Wt,t,I)}
// Cards of hair or fleece. The colour slot carries u, v and a number of their own, metalness how many
// strands lie side by side, and the shader cuts them out.
function cards(L: Card[],{ro=.7,tn=0,fine=16,root=.25}: {ro?:number;tn?:number;fine?:number;root?:number}){const p: number[]=[],N: number[]=[],C: number[]=[],A: number[]=[],S: number[]=[],Wt: number[]=[],t: number[]=[],I: number[]=[],d=V(),q=V(),nn=V();for(const {path,n,w,s,taper=.5} of L){const b0=p.length/3,k=path.length,id=own();path.forEach((a: number[],j: number)=>{const z=path[Math.min(j+1,k-1)],y=path[Math.max(j-1,0)];d.set(z[0]-y[0],z[1]-y[1],z[2]-y[2]).normalize();q.crossVectors(d,n).normalize();const r=j/(k-1),h=w*.5*(1-taper*r);for(const e_ of[-1,1]){p.push(a[0]+q.x*h*e_,a[1]+q.y*h*e_,a[2]+q.z*h*e_);nn.copy(n).addScaledVector(q,e_*.45).normalize();N.push(nn.x,nn.y,nn.z);C.push(e_*.5+.5,r,id);A.push(ro,Math.round(w*fine*8)/8,KIND.CARD,root);t.push(tn);for(let i=0;i<4;i++){S.push(s[i]?.[0]??0);Wt.push(s[i]?.[1]??0)}}});
    for(let j=0;j<k-1;j++){const a=b0+j*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}}return raw(p,N,C,A,S,Wt,t,I)}
// ordinary geometry pinned to bones: skin(x,y,z) -> [[bone,weight],...]. The far copy welds vertices within g metres.
const weld=(g: Geometry,k?: number)=>{const a=g.attributes,p=a.position.array,n=a.normal.array,c=a.color.array,M=new Map<string,number>(),keep: number[]=[],to: number[]=[],near=!k;for(let i=0;i<p.length/3;i++){const q=(v: number,s: number)=>Math.round(v*s),h=near?q(p[i*3],2e4)+','+q(p[i*3+1],2e4)+','+q(p[i*3+2],2e4)+','+q(n[i*3],40)+','+q(n[i*3+1],40)+','+q(n[i*3+2],40)+','+c[i*3]:q(p[i*3],1/k)+','+q(p[i*3+1],1/k)+','+q(p[i*3+2],1/k);let v=M.get(h);if(v===undefined){M.set(h,v=keep.length);keep.push(i)}to.push(v)}
  const o=new T.BufferGeometry();for(const s in a){const z=a[s].itemSize,A=new Float32Array(keep.length*z);keep.forEach((i,j)=>{for(let e=0;e<z;e++)A[j*z+e]=a[s].array[i*z+e]});o.setAttribute(s,new T.BufferAttribute(A,z))}o.setIndex(thinIndex([...Array(p.length/3).keys()],(i: number)=>to[i]));return o};
function pin(k: Kit | Geometry,skin: Weights|Skin,{tn=0,far=.03,shade=1}: {tn?:number;far?:number;shade?:number}={}){const g=(k as Kit).done?(k as Kit).done():k as Geometry,p=g.attributes.position,n=p.count,S=new Float32Array(n*4),Wt=new Float32Array(n*4);for(let i=0;i<n;i++)(typeof skin=='function'?skin(p.getX(i),p.getY(i),p.getZ(i)):skin).slice(0,4).forEach(([b,w],e: number)=>{S[i*4+e]=b;Wt[i*4+e]=w});g.setAttribute('aSk',new T.BufferAttribute(S,4));g.setAttribute('aSw',new T.BufferAttribute(Wt,4));g.setAttribute('aTn',new T.BufferAttribute(new Float32Array(n).fill(tn),1));return piece(weld(g),far?weld(g,far):null,shade)}
// Radius of the trunk's convex outline at height y, as a function of the angle.
const ringR=(y: number,h=.035)=>{const {n,P,wt}=B,N=48,L: number[]=[];for(let i=0;i<n;i++)if(Math.abs(P[i*3+1]-y)<h&&wt(i,0)+wt(i,1)+wt(i,9)+wt(i,10)>.9)L.push(P[i*3],P[i*3+2]);const s=[...Array(N)].map((_,i)=>{const c=Math.cos(i/N*TAU),q=Math.sin(i/N*TAU);let m=0;for(let j=0;j<L.length;j+=2)m=Math.max(m,L[j]*c+L[j+1]*q);return m}),r=s.map((_,i)=>{let m=9;for(let d=-9;d<10;d++)m=Math.min(m,s[(i+d+N)%N]/Math.cos(d/N*TAU));return m});return (a: number)=>{const u=((a/TAU)%1+1)%1*N,i=u|0;return lerp(r[i%N],r[(i+1)%N],u-i)}};
// Cloth below the waist leaves the pelvis early and then rides on the thighs, so a raised knee lifts it.
const hang=(y0: number,y1: number,k=.95)=>(x: number,y: number)=>{const q=.04+k*sstep(0,.40,(y0-y)/(y0-y1))-.04*k,l=sstep(-.115,.115,x);return[[0,1-q],[9,q*l],[10,q*(1-l)]]};
const crease=(x: number,y: number,z: number,f: number,s: number)=>{const a=Math.atan2(z,x),w=noise(x*16+s,y*13+z*11)*6,q=1-Math.abs(Math.sin(y*f*1.25+a*1.7+w+s)),r=1-Math.abs(Math.sin(y*f*.7-a*2.3+w*1.4+s*2));return q*q*q*.75+r*r*r*.6-.45};
const skinTone=(c: number,stub: number)=>(i: number,x: number,y: number,z: number,b: number[])=>{const E=J.eyeL;if(i>=info.eye){const e=x>0?J.eyeL:J.eyeR,d=Math.hypot(x-e.x,y-e.y)/.0125,f=z>e.z;return f&&d<.18?[.01,.008,.006]:f&&d<.46?[.12,.055,.022]:[.32,.27,.225]}const n=noise(x*60+3,y*60+z*50),m=.86+.24*n;let r=b[0]*m,g=b[1]*m,l=b[2]*m;if(y>E.y-.16&&z>.05){const nose=Math.exp(-((x/.022)**2+((y-E.y+.040)/.022)**2)),ck=Math.exp(-(((Math.abs(x)-.045)/.02)**2+((y-E.y+.045)/.022)**2));r*=1+.16*(nose+ck);g*=1-.08*(nose+ck);l*=1-.10*(nose+ck);const br=Math.exp(-(((y-E.y-.0215-.10*Math.abs(Math.abs(x)-.03)*-1)/.0052)**2))*sstep(.006,.012,Math.abs(x))*sstep(.056,.046,Math.abs(x))*sstep(.12,.13,z);r=lerp(r,.035,br*.9);g=lerp(g,.022,br*.9);l=lerp(l,.015,br*.9);if(stub){const s=sstep(E.y-.050,E.y-.064,y)*sstep(E.y-.17,E.y-.12,y)*stub*(.6+.5*n);r=lerp(r,.055,s);g=lerp(g,.034,s);l=lerp(l,.022,s)}}const socket=Math.exp(-(((Math.abs(x)-.03)/.024)**2+((y-E.y)/.014)**2))*sstep(.09,.125,z);
  const shade=1-.38*socket;return[r*shade,g*shade,l*shade]};
export function outfits(village=false){load();const {wt,along,P,n}=B,E=J.eyeL,OUT={} as Record<'rA' | 'rB' | 'gA' | 'gT' | 'vM' | 'vW', T.BufferGeometry>;const SK=0xd9a588,LE=0x5a3a24,DK=0x3d281a,BR=0xb98f45,HD=(i: number)=>wt(i,2),ARM=(i: number)=>wt(i,3)+wt(i,4),FA=(i: number)=>wt(i,5)+wt(i,6),HA=(i: number)=>wt(i,7)+wt(i,8),TR=(i: number)=>wt(i,0)+wt(i,1),TH=(i: number)=>wt(i,9)+wt(i,10),SH=(i: number)=>wt(i,11)+wt(i,12),FT=(i: number)=>wt(i,13)+wt(i,14),isEye=(i: number)=>i>=info.eye;
  const ta=(i: number)=>ARM(i)+FA(i)<.30?-1:P[i*3]>0?along(i,'shL','elL'):along(i,'shR','elR'),tf=(i: number)=>P[i*3]>0?along(i,'elL','wrL'):along(i,'elR','wrR'),ts=(i: number)=>P[i*3]>0?along(i,'kneeL','ankL'):along(i,'kneeR','ankR');
  const waist=ringR(.985,.05),hips=[.92,.85,.78,.70].map(y=>ringR(y));
  // a hanging cloth clears the hips below it
  const clear=(a: number,y: number)=>{const u=clamp((.92-y)/.075,0,2.999),i=u|0;return lerp(hips[i](a),hips[i+1](a),u-i)};
  // Skin stops wherever a hood, helmet or hair always hides it. Shade gathers under the chin and collar.
  const skin=(stub: number,face: number,shin: number,lid: (x: number,y: number,z: number)=>boolean)=>layer((i: number,x,y: number,z: number)=>isEye(i)||shin&&SH(i)>.4&&ts(i)<shin||HA(i)+FA(i)>.5||ARM(i)>.5&&ta(i)>.52||(face?(HD(i)>.02||y>1.47&&TR(i)>.3&&Math.hypot(x,z-.01)<.12)&&!lid(x,y,z):HD(i)>.5&&Math.abs(y-E.y)<.05&&z>.045)||y>1.475&&Math.hypot(x,z-.01)<.085,{c:SK,...MT.skin,tn:2,paint:skinTone(SK,stub),occ:(i: number,x,y: number,z: number)=>HA(i)+FA(i)+ARM(i)>.5?1-.4*sstep(.62,.50,ARM(i)>.5?ta(i):1):1-.55*sstep(1.60,1.55,y)*sstep(.13,.06,z)*sstep(1.3,1.4,y)});
  // A bloused tunic: gathered at the belt, easy in the body, wide at the sleeve.
  const gather=(x: number,y: number,z: number,p: number,s=0)=>Math.sin(Math.atan2(z,x)*p+3*noise(x*9+s,y*7+s))*Math.exp(-(((y-1.06)/.075)**2));
  const tunic=(c: number,sl: number,o: number,f: number,blouse: number,mt: LayerOptions)=>layer((i: number,x,y: number)=>isEye(i)?0:(TR(i)+TH(i)+ARM(i)>(y>1.4?.45:.62)&&y>.955&&ta(i)<sl&&!(y>1.505&&Math.hypot(P[i*3],P[i*3+2]-.01)<.078)),{off:(i: number,x,y: number,z: number)=>o*sstep(.99,1.035,y)+(.010+blouse*.35+.010*sstep(-.03,.06,z))*sstep(1.33,1.19,y)*sstep(1.0,1.05,y)*TR(i)+blouse*1.2*Math.exp(-(((y-1.068)/.036)**2))+(ARM(i)>.5?.020*sstep(.05,sl,ta(i)):0),sm:14,edge:(i: number)=>blouse>.01?sstep(sl-.13,sl-.02,ta(i)):0,c,fold:(x: number,y: number,z: number,i: number)=>f*crease(x,y,z,26,2)*(.45+.8*ARM(i))+f*.8*gather(x,y,z,19)+f*.55*Math.sin(Math.atan2(z,x)*11+4*noise(x*7,y*5+z*6))*Math.exp(-(((y-1.05)/.20)**2))*TR(i),occ:(i,x,y: number)=>.62+.38*sstep(.99,1.05,y),...mt});
  const legs=(c: number,tn: number,to: number,mt: { e: number; ro: number; m: number; w: number; })=>layer((i: number,x,y: number)=>TH(i)+SH(i)+wt(i,0)>.6&&y<.86&&(SH(i)<.5||ts(i)<to),{off:(i: number,x,y: number)=>.014+.010*sstep(.75,.60,y)*(SH(i)>.4?0:1)+(SH(i)>.4?.014*sstep(0,.35,ts(i))*sstep(to+.05,to-.12,ts(i)):0),sm:3,c,tn,fold:(x: number,y: number,z: number,i)=>.0095*crease(Math.abs(x)-.15,y,z,30,5)*(.6+.8*sstep(.66,.50,y)),occ:(i,x,y: number)=>.5+.5*sstep(.62,.50,y),...mt});
  const skirt=(R: (a: number) => number,y0: number,y1: number,flare: number,o: number,{pl=21,tn=0,hem=0,amp=1,...mt})=>{const f=(d: number)=>(u: number,v: number)=>{const a=u*TAU,s=Math.sin(a*pl+1.3*Math.sin(a*3+1)),q=Math.sign(s)*Math.pow(Math.abs(s),.75),k=v*amp*d*1.25,y=lerp(y0,y1,v),r=Math.max((R(a)+o)*(1+flare*v),clear(a,y)+o*sstep(1,.93,y)*.8)+k*(.017*q+.012*Math.sin(a*pl*.37+1.3)),h=hem&&v>hem;return[Math.cos(a)*r,lerp(y0,y1,v)+k*(.010*Math.sin(a*pl*.5)+.008*Math.sin(a*3+.6)),Math.sin(a)*r,(.62+.38*q*Math.min(1,v*2.5))*(.6+.4*Math.min(1,v*5)),1,h?3+.5*v:tn+.5*v*(tn?1:0),,hem&&v>.99?1:0]},W=hang(y0,y1);
    return piece(sheet(126,[0,.07,.18,.32,.48,.64,.80,...(hem?[hem-.004,hem+.004]:[.9]),1],f(1),mt,W),sheet(28,[0,.35,.7,...(hem?[hem-.004,hem+.004]:[]),1],f(.35),mt,W))};
  // Foot outline measured from the body, then cut from thick hide.
  const soles=()=>{const k=new Kit();for(const e of[-1,1]){const A=e>0?J.ankL:J.ankR,N=9,z0=-.066,z1=.222,lo=Array(N).fill(9),hi=Array(N).fill(-9);let a=9,b=-9;for(let i=0;i<n;i++)if(FT(i)>.5&&P[i*3+1]<.045&&P[i*3]*e>0){a=Math.min(a,P[i*3+2]);b=Math.max(b,P[i*3+2])}for(let i=0;i<n;i++)if(FT(i)>.5&&P[i*3+1]<.045&&P[i*3]*e>0){const x=P[i*3],j=clamp(Math.round((P[i*3+2]-a)/(b-a)*(N-1)),0,N-1);lo[j]=Math.min(lo[j],x);hi[j]=Math.max(hi[j],x)}
      const s=new T.Shape(),pts=[];for(let j=0;j<N;j++)pts.push([hi[j]+.005,lerp(a-.006,b+.007,j/(N-1))]);for(let j=N-1;j>=0;j--)pts.push([lo[j]-.005,lerp(a-.006,b+.007,j/(N-1))]);pts.forEach(([x,z],i)=>i?s.lineTo(x,z):s.moveTo(x,z));const g=new T.ExtrudeGeometry(s,{depth:.015,bevelEnabled:false});g.rotateX(1.5708);g.translate(0,.013,0);k.add(g,{c:0x2e1f15,...MT.leather})}return pin(k,(x: number)=>[[x>0?13:14,1]],{far:.045})};
  // Turned shoe lofted round the foot, so no toes show through the hide.
  const shoes=(c: number)=>[-1,1].map(e=>{const f=(u: number,v: number)=>{const a=u*TAU,z=lerp(-.062,.226,v),x=e*(.198+.008*sstep(0,.10,z)-.012*sstep(.12,.23,z)),w=lerp(.030,.056,sstep(-.05,.13,z))*Math.sqrt(Math.max(0,1-Math.pow(Math.abs(v*2-1),v>.5?3.6:6)))+.004,h=lerp(lerp(.100,.122,sstep(0,.3,v)),.046,sstep(.30,.80,v))*Math.sqrt(Math.max(.02,1-Math.pow(Math.abs(v*2-1),7))),s=Math.sin(a);return[x+Math.cos(a)*w*(s>0?1-.22*s:1),s>0?.026+Math.pow(s,.8)*(h-.026):.026+s*.020,z,s<-.2?.5:.75+.25*Math.abs(Math.cos(v*14+Math.abs(Math.cos(a))*2)),1]},k=()=>[[e>0?13:14,1]],o={c,...MT.leather};return piece(sheet(14,11,f,o,k),sheet(6,4,f,o,k))});
  const boots=(c: number,h: number)=>[layer((i: number,x,y: number)=>FT(i)>.4&&y>.052||SH(i)>.4&&ts(i)>h,{off:(i: number)=>FT(i)>.4?.012:.012+.010*Math.exp(-(((ts(i)-h-.05)/.05)**2)),sm:44,c,...MT.leather,fold:(x: number,y: number,z: number)=>.0050*crease(Math.abs(x)-.2,y,z,48,3)}),...shoes(c),soles()];
  // Open military sandals. The shader cuts the straps out of one skin-tight layer.
  const caligae=(h: number)=>[layer((i: number)=>FT(i)>.3||SH(i)>.4&&ts(i)>h,{off:(i: number)=>.0035+.002*FT(i),sm:1,c:0x4e2f1c,...MT.caliga,tn:0}),soles()];
  const bracer=(c: number)=>layer((i: number)=>FA(i)>.55&&tf(i)>.30&&tf(i)<.93,{off:(i: number)=>.006+.0022*Math.pow(Math.abs(Math.sin(tf(i)*17)),6)+.004*sstep(.40,.31,tf(i))+.003*sstep(.86,.92,tf(i)),sm:2,c,...MT.leather,occ:(i: number)=>.72+.28*Math.pow(Math.abs(Math.cos(tf(i)*17)),.5)});
  const wraps=(c: number,a: number,b: number)=>layer((i: number)=>SH(i)>.5&&ts(i)>a&&ts(i)<b,{off:(i: number)=>.013+.005*((ts(i)*9+P[i*3+2]*2.2+9)%1),sm:4,c,...MT.linen,occ:(i: number)=>.55+.45*((ts(i)*9+P[i*3+2]*2.2+9)%1)});
  const pelvis=()=>[[0,.8],[1,.2]];
  const girdle=(y: number,h: number,o: number,mt: Look,fold=0)=>{const f=(u: number,v: number)=>{const a=u*TAU,q=fold*Math.sin(v*14+2*Math.sin(a*2)+a),r=waist(a)+o+(v<.02||v>.98?-.008:0)+.004*Math.sin(v*3.14)+q;return[Math.cos(a)*r,y+h*(1-2*v)+(fold?.006*Math.sin(a*3):0),Math.sin(a)*r,clamp(.86+q*50,.4,1)*(v<.02||v>.98?.55:1)]};return piece(sheet(44,fold?8:[0,.12,.88,1],f,mt,pelvis),sheet(14,1,f,mt,pelvis))};
  const buckle=(y: number,o: number)=>{const k=new Kit(),r=waist(1.5708)+o+.007;k.tor(.022,.0052,{p:[0,y,r],c:BR,...MT.bronze},14);k.box(.006,.036,.006,{p:[.004,y,r+.002],c:BR,...MT.bronze});return pin(k,pelvis(),{far:0,shade:0})};
  const scarf=(c: number,tn: number)=>{const f=(d: number)=>(u: number,v: number)=>{const a=u*TAU,w=v*9.6+1.1*Math.sin(a+.7)+.5*Math.sin(a*2+2),q=Math.pow(Math.abs(Math.sin(w)),.6),g=sstep(-.4,1,Math.sin(a)),r=lerp(.064,.118+.012*g,Math.pow(v,.75))+d*(.016*q*Math.min(1,v*6)+.004*Math.sin(a*5+v*7))-.022*sstep(.88,1,v);return[Math.cos(a)*r*1.04,1.560-.088*v-.050*v*v*g+.007*d*Math.sin(a*3+v*5),.016+Math.sin(a)*r,(.42+.58*q)*(.55+.45*sstep(0,.2,v))]},s=(x: number,y: number)=>{const h=sstep(1.47,1.56,y)*.7;return[[2,h],[1,1-h]]},o={c,...MT.linen,tn};return piece(sheet(52,18,f(1),o,s),sheet(14,4,f(.4),o,s))};
  // Goat-hide mantle: a thick hide with overlapping fleece planted on the shoulders of this very body.
  const mantle=()=>{const P1=smooth(5),N1=normals(P1),rim=(i: number,x: number,y: number,z: number)=>Math.min((y-lerp(1.265,1.365,sstep(-.02,.08,z))-.018*Math.sin(x*41+z*30))/.05,(.40-ta(i))/.16),paint=(i: number,x: number,y: number,z: number,b: number[])=>{const k=.55+.7*noise(x*38,y*38+z*30);return[b[0]*k,b[1]*k,b[2]*k]};
    const base=layer((i: number,x: number,y: number,z: number)=>TR(i)+ARM(i)>.8&&HD(i)<.35&&y<1.505&&rim(i,x,y,z)>-.3,{off:(i: number,x: number,y: number,z: number)=>lerp(.002,.040,sstep(-.25,.55,rim(i,x,y,z)))+.005*noise(x*60,y*60+z*50),sm:5,c:0x957652,...MT.hair,ro:.85,tn:5,paint,occ:()=>.7});
    const L: number[]=[];for(let i=0;i<n;i++){const x=P[i*3],y=P[i*3+1],z=P[i*3+2];if(TR(i)+ARM(i)>.8&&HD(i)<.25&&y<1.49&&rim(i,x,y,z)>-.05)L.push(i)}
    const grow=(N: number,gap: number,w: number,len: number,seg: number)=>{const D: number[][]=[],O: Card[]=[];for(let t=0;t<N*14&&O.length<N;t++){const i=L[own(L.length)|0],x=P1[i*3],y=P1[i*3+1],z=P1[i*3+2];if(D.some(d=>(d[0]-x)**2+(d[1]-y)**2+(d[2]-z)**2<gap*gap))continue;D.push([x,y,z]);const nn=V(N1[i*3],N1[i*3+1],N1[i*3+2]),h=Math.hypot(x,z)||1,d=V(x/h*.9+own(-.35,.35),-1,z/h*.9+own(-.35,.35));d.addScaledVector(nn,-d.dot(nn)).normalize();const l=len*own(.7,1.35),bx=own(-.16,.16),bz=own(-.16,.16),p=V(x,y,z).addScaledVector(nn,.042),path=[];for(let j=0;j<=seg;j++){path.push([p.x,p.y,p.z]);p.addScaledVector(d,l/seg).addScaledVector(nn,j?-.007:.012);d.y-=.16;d.x+=bx;d.z+=bz;d.normalize()}
        const s=[];for(let e=0;e<4;e++)s.push([B.w[i*8+e],B.w[i*8+4+e]/255]);O.push({path,n:nn,w:w*own(.8,1.3),s})}return cards(O,{ro:.9,tn:5,fine:15})};
    return[base,piece(grow(760,.0098,.026,.078,3),grow(80,.033,.060,.085,1),1)]};
  const cloak=()=>{const f=(d: number)=>(u: number,v: number)=>{const x=(u-.5),a=-1.5708+x*lerp(2.7,2.35,v),q=Math.sin(x*34+1.4*Math.sin(x*9+v*1.3)),g=Math.sqrt(v),r=lerp(.135,.232,sstep(0,.35,v))+.05*v+d*g*(.021*q+.008*Math.sin(x*71+v*3));return[Math.cos(a)*r*1.12,lerp(1.475-.10*Math.abs(x*2)**2.5,.60+.02*Math.sin(x*9),v),Math.sin(a)*r*.80-.018,.62+.38*q*g,1,4+.92*v*v,,v>.99?1:0]},s=(x: number,y: number)=>{const v=sstep(1.25,.62,y);return[[1,1-v*.75],[0,v*.55],[x>0?9:10,v*.20]]};return piece(sheet(54,16,f(1),MT.wool,s),sheet(12,5,f(.6),MT.wool,s))};
  // Strap from the left shoulder to the right hip, laid on the chest it crosses.
  const baldric=(o: number,w: number,phase=.25,tn=10)=>{const Y: number[]=[],R: number[]=[],N=40;for(let i=0;i<=N;i++){const a=i/N*TAU;Y.push(1.23+Math.cos(a+phase)*.15);R.push(ringR(Y[i],.03)(a)+o+.016*sstep(1.18,1.09,Y[i]))}const f=(u: number,v: number)=>{const i=Math.min(N-1,u*N|0),t=u*N-i,a=u*TAU,r=lerp(R[i],R[i+1],t)+(v<.1||v>.9?-.006:0);return[Math.cos(a)*r,lerp(Y[i],Y[i+1],t)+(v-.5)*w,Math.sin(a)*r,v<.1||v>.9?.6:1]};const s=()=>[[1,1]],m={c:LE,...MT.leather,tn};return piece(sheet(N,[0,.12,.88,1],f,m,s),sheet(14,1,f,m,s))};
  const quiver=()=>{const k=new Kit(),q=new T.Quaternion().setFromEuler(new T.Euler(.10,0,.38)),at=(x: number,y: number,z: number)=>{const v=V(x,y,z).applyQuaternion(q);return[v.x+.02,v.y+1.24,v.z-.205]};k.add(new T.CylinderGeometry(.058,.046,.46,14,1,true),{p:at(0,0,0),q,c:0x6a4329,...MT.leather});k.add(new T.CircleGeometry(.046,10).rotateX(1.5708),{p:at(0,-.23,0),q,c:DK,...MT.leather});k.add(new T.CircleGeometry(.055,10).rotateX(-1.5708),{p:at(0,.19,0),q,c:0x120c08,...MT.leather,w:.3});for(const y of[-.19,.05,.21])k.add(new T.CylinderGeometry(.060+y*.026,.0585+y*.026,.022,14,1,true),{p:at(0,y,0),q,c:y>.1?BR:DK,...(y>.1?MT.bronze:MT.leather)});
    for(let i=0;i<8;i++){const x=own(-.032,.032),z=own(-.032,.032),h=own(.32,.39);k.add(new T.CylinderGeometry(.0042,.0042,.2,4,1,true),{p:at(x,h-.1,z),q,c:0xc9a873,...MT.wood});for(const a of[0,2.09,4.19]){const g=new T.PlaneGeometry(.022,.07);g.translate(.011,0,0);g.rotateY(a+i);k.add(g,{p:at(x,h,z),q,c:i%3?0xe4d9c2:0xa33a2c,...MT.linen})}}return[pin(k,()=>[[1,1]],{far:.035,tn:10}),baldric(.046,.034)]};
  // The hairline runs high over the brow, down a sideburn, over the ear and low on the nape, as in the portraits.
  const line=(x: number,y: number,z: number)=>{const X=Math.abs(x);return y-E.y-lerp(lerp(lerp(.060+.008*sstep(.028,.050,X),-.030,sstep(.104,.080,z)),.022,sstep(.062,.050,z)*sstep(-.014,-.002,z)),-.088,sstep(-.002,-.018,z))};
  const headed=(x: number,y: number)=>{const h=sstep(1.46,1.58,y);return[[2,h],[1,1-h]]},even=[[2,1]];
  // Locks rooted on the scalp or jaw. flow(p) -> direction, length, lift.
  const P1=smooth(1),N1=normals(P1),grown=(keep: (x: number, y: number, z: number) => boolean,N: number,gap: number,w: number,seg: number,flow: (p: Vec,nn: Vec)=>[Vec,number,number],tn: number,curl=.5)=>{const L: number[]=[],D: T.Vector3[]=[],O: Card[]=[];for(let i=0;i<n;i++)if(HD(i)>.8&&!isEye(i)&&keep(P[i*3],P[i*3+1],P[i*3+2]))L.push(i);
    for(let t=0;t<N*12&&O.length<N;t++){const i=L[own(L.length)|0],p=V(P1[i*3]+own(-.004,.004),P1[i*3+1]+own(-.004,.004),P1[i*3+2]);if(D.some(d=>d.distanceToSquared(p)<gap*gap))continue;D.push(p.clone());const nn=V(N1[i*3],N1[i*3+1],N1[i*3+2]),[d,len,lift]=flow(p,nn),l=len*own(.75,1.25)/seg,side=V().crossVectors(nn,d).normalize(),bend=own(-curl,curl),path=[];d.addScaledVector(nn,-d.dot(nn)).normalize();p.addScaledVector(nn,.005);
      for(let e=0;e<=seg;e++){path.push(p.toArray());const u=e/seg;p.addScaledVector(d,l).addScaledVector(nn,l*lift*(1-1.9*u)).addScaledVector(side,l*bend*Math.sin(u*4+1));p.y-=l*.35*u}O.push({path,n:nn,w:w*own(.7,1.3),s:even})}return cards(O,{ro:.80,tn,root:tn==9?.9:.25,fine:tn==9?26:16})};
  const hair=()=>{const cap=layer((i: number,x: number,y: number,z: number)=>HD(i)>.8&&!isEye(i)&&line(x,y,z)>-.016,{off:(i,x: number,y: number,z: number)=>.0018+.0085*sstep(.0,.035,line(x,y,z))+.004*noise(x*90,z*80+y*40)*sstep(.01,.04,line(x,y,z)),sm:1,...MT.hair,tn:6,edge:(i,x: number,y: number,z: number)=>1-sstep(-.014,.016,line(x,y,z)),occ:(i,x: number,y: number,z: number)=>.5+.3*sstep(0,.05,line(x,y,z))});
    // Short curls fall away from the crown and forward over the brow.
    const flow=(p: Vec,nn: Vec): [Vec,number,number]=>{const f=sstep(.03,.10,p.z)*sstep(E.y+.02,E.y+.06,p.y),d=V(p.x*(5+4*f)+own(-.5,.5),-.75-.3*f,(p.z-.01)*7+f*.8+own(-.4,.4));return[d,lerp(.036,.046,f),.55+.25*f]},on=(x: number,y: number,z: number)=>line(x,y,z)>.002;
    const fall=(N: number,w: number,seg: number)=>{const O=[];for(let i=0;i<N;i++){const row=i%3,a=1.95+i/(N-1)*2.38+own(-.05,.05),sx=Math.sin(a),cz=Math.cos(a),r=1.0+row*.05,x=sx*.079*r,z=.030+cz*.092*r,l=own(.08,.17)*(1-row*.16),o=own(-.018,.018),y=E.y+.052+row*.012;let path=[[x*.95,y,z*.97],[x*1.10,y-.055,z*1.03-.004],[x*1.17+o,y-.055-l*.45,z*1.05-.012],[x*1.12-o,y-.055-l*.8,z*1.05-.018],[x*1.20+o,y-.075-l,z*1.06-.012]];if(seg<4)path=[path[0],path[2],path[4]];const m=path[1];O.push({path,n:V(sx,.12,cz).normalize(),w:w*own(.7,1.3),s:headed(m[0],m[1])})}return cards(O,{ro:.80,tn:7})};
    return[cap,piece(grown(on,420,.0068,.016,3,flow,16),grown(on,50,.021,.042,2,flow,16)),piece(fall(60,.026,4),fall(13,.075,2))]};
  // The portrait paints the beard. A thin shell carries it round the jaw, and short cards give the chin an edge.
  const jaw=(x: number,y: number,z: number)=>{const X=Math.abs(x),d=y-E.y;return Math.min((lerp(-.088,-.018,sstep(.040,.064,X))-d)/.022,(d+lerp(.128,.098,sstep(.03,.06,X)))/.016,(z-.040)/.020)};
  const beard=(shell?: number)=>[...(shell?[layer((i: number,x: number,y: number,z: number)=>HD(i)>.4&&!isEye(i)&&jaw(x,y,z)>-.2,{off:(i,x: number,y: number,z: number)=>.0012+.0030*sstep(0,1,jaw(x,y,z)),sm:1,...MT.hair,ro:.8,tn:9,edge:(i,x: number,y: number,z: number)=>1-.36*sstep(-.1,1,jaw(x,y,z)),occ:()=>1})]:[]),
    piece(grown((x: number,y: number,z: number)=>jaw(x,y,z)>.5&&y<E.y-.092,90,.0062,.011,2,p=>[V(p.x*3+own(-.3,.3),-1,.35+own(-.2,.2)),.020,.45],9,.3),null)];
  // Horsehair stands in four rows along the crest and splays at the tips.
  const crest=()=>{const f=(N: number,w: number,seg: number)=>{const O=[],y0=E.y+.023,z0=E.z-.0708;for(let i=0;i<N;i++){const q=i/(N-1),a=.33+q*2.38+own(-.03,.03),k=i%4-1.5,l=own(.056,.074),t=own(-.10,.10),path=[];for(let j=0;j<=seg;j++){const u=j/seg,r=.112+l*u,b=a+t*u*u;path.push([k*.0062+k*.0065*u*u+own(-.002,.002)*u,y0+Math.sin(b)*r,z0+Math.cos(b)*r])}O.push({path,n:V(k>0?1:-1,0,0),w:w*own(.8,1.2),taper:-.25,s:even})}return cards(O,{ro:.7,tn:8})};return piece(f(150,.021,3),f(26,.040,1))};
  // Tacfarinas alone wears a horsetail on his turban.
  const plume=()=>{const f=(N: number,w: number,seg: number)=>{const O: Card[]=[];for(let i=0;i<N;i++){const a=own(TAU),r=own(.4,1),l=own(.20,.30),path=[];for(let j=0;j<=seg;j++){const u=j/seg,o=.010+.055*r*u;path.push([Math.cos(a)*o*.8,E.y+.125+l*1.05*Math.sin(u*2.0)*.8,.045+Math.sin(a)*o-.17*u*u*(.6+.6*r)])}O.push({path,n:V(Math.cos(a),.1,Math.sin(a)+.01).normalize(),w:w*own(.8,1.2),taper:.1,s:even})}return cards(O,{ro:.6,tn:12})};return piece(f(64,.026,5),f(14,.050,3))};
  // Tall felt cap of the arbalesters, with a flap over the neck and the tip bent forward.
  const felt=()=>{const f=(u: number,v: number)=>{const a=u*TAU,s=Math.sin(a),fr=sstep(.25,.75,s),bk=sstep(.1,-.6,s),y0=.047*fr-.022*(1-fr)*(1-bk)-.115*bk,t=v,r=lerp(1.10-.06*Math.min(1,t*8),.12,Math.pow(sstep(.22,1,t),.85)),h=lerp(y0,.285,Math.pow(t,.9)),b=sstep(.60,1,t),w=.05*Math.sin(t*19+a*2)*sstep(.15,.4,t)*(1-b*.5);return[Math.cos(a)*(r+w)*.090,E.y+h-.030*b*b,.036+s*(r+w)*.113-.055*sstep(.2,.7,t)+.075*b*b-.018*bk*(1-sstep(0,.3,t)),.55+.45*Math.abs(Math.sin(t*9.5+a)),v<.07?1.35:1]},o={...MT.wool,tn:11};return piece(sheet(28,[0,.04,.08,.18,.28,.38,.48,.58,.68,.78,.88,.95,1],f,o,headed),sheet(10,[0,.2,.45,.7,1],f,o,headed))};
  const band=()=>{const f=(u: number,v: number)=>{const a=u*TAU,s=Math.sin(a);return[Math.cos(a)*.0840,E.y+.052+.030*v-.012*sstep(.3,-1,s)+.004*Math.sin(a*3),.034+s*.1105,.7+.3*Math.sin(v*9)]},t=(e: number)=>(u: number,v: number)=>[e*(.012+.030*v)+(u-.5)*.030,E.y+.060-.19*v,-.082-.022*Math.sin(v*2.2),.9,1,14+.95*v,,v>.99?1:0],o={...MT.linen,tn:14};return[piece(sheet(30,4,f,o,()=>even),sheet(10,1,f,o,()=>even)),...[-1,1].map(e=>piece(sheet(2,6,t(e),o,()=>even),sheet(1,2,t(e),o,()=>even),0))]};
  // Slingers carry their stones in a hide bag on the hip.
  const bag=()=>{const k=new Kit(),a=.12,r=waist(a)+.085,p=[Math.cos(a)*r,.90,Math.sin(a)*r];k.add(new T.SphereGeometry(1,14,10),{p,s:[.062,.105,.105],c:0x7d5a3a,...MT.leather});k.add(new T.SphereGeometry(1,14,5,0,TAU,0,1.75),{p:[p[0]+.004,.925,p[2]],s:[.066,.088,.110],c:0x5f4029,...MT.leather});for(let i=0;i<4;i++)k.ball(.021,{p:[p[0]+own(-.02,.03),1.006+own(.01),p[2]+(i-1.5)*.034],c:0x9d9484,...MT.wood,ro:.9},8);return[pin(k,[[0,.8],[9,.2]],{tn:13}),baldric(.052,.030,2.9,13)]};
  // Tacfarinas's muscled breastplate, beaten out over this same body. The shader trims it along neck, arms and waist.
  const plate=()=>{const trim=(x: number,y: number,z: number)=>Math.min(Math.hypot(x,z-.01)-.112+Math.max(0,1.44-y)*1.2,.198-Math.abs(x)+Math.max(0,1.33-y)*.7,(y-.990-.018*sstep(.02,.12,z)*Math.cos(x*14))),g=(x: number,s: number)=>Math.exp(-((x/s)**2));
    return layer((i: number,x: number,y: number,z: number)=>TR(i)+ARM(i)>.6&&y>.94&&y<1.52&&ta(i)<.35&&trim(x,y,z)>-.035,{off:(i,x: number,y: number,z: number)=>{const X=Math.abs(x),f=sstep(.0,.07,z),b=sstep(.0,-.05,z);return .036+.012*sstep(1.10,1.02,y)+1.7*f*(.012*g(X-.075,.052)*g(y-1.335,.050)-.010*g(y-1.275-.10*(X-.07)**2*20,.013)*sstep(.17,.13,X)-.009*g(X,.011)*sstep(1.40,1.34,y)+.006*g(X-.042,.024)*(g(y-1.225,.020)+g(y-1.168,.021)+g(y-1.108,.024))-.006*g(X-.095,.012)*sstep(1.28,1.24,y))+b*(-.010*g(X,.016)+.008*g(X-.07,.04)*g(y-1.36,.06))},sm:8,c:0xc08d45,...MT.bronze,ro:.40,tn:18,edge:(i,x: number,y: number,z: number)=>1-(trim(x,y,z)+.006)/.024})};
  // Fire carriers and sappers work behind a scorched hide apron.
  const apron=()=>{const Y=[1.44,1.35,1.24,1.12,1.0].map(y=>ringR(y,.03)),W=hang(1.0,.42),f=(u: number,v: number)=>{const x=u-.5,y=lerp(1.44,.42,v),w=lerp(.80,1.75,sstep(.08,.45,v)),a=1.5708-x*w,q=clamp((1.44-y)/.11,0,3.999),i=q|0,b=y>1?lerp(Y[i](a),Y[i+1](a),q-i):Math.max(waist(a)*(1+.40*(1-y)/.445),clear(a,Math.max(y,.7)))+.036*(1-y)/.445;return[Math.cos(a)*(b+.062),y-.02*Math.cos(x*6)*sstep(.9,1,v),Math.sin(a)*(b+.062)+.010*Math.sin(x*15+v*3)*v,.75+.25*Math.cos(x*15+v*3),Math.abs(x)>.46||v<.03||v>.97?.6:1]},o={c:0x6b4229,...MT.leather,tn:15};return piece(sheet(22,14,f,o,W),sheet(8,5,f,o,W))};
  // Desert headcloth: a veil drawn over the face and a turban wound above it.
  const veil=(tn: number,mt: { e: number; ro: number; m: number; w: number; })=>{const d=(x: number,y: number,z: number)=>z<.05?9:Math.max(Math.abs(y-E.y-.004)-.0185,Math.abs(x)-.060);return layer((i: number,x: number,y: number,z: number)=>HD(i)>.30&&!isEye(i)&&y<E.y+.085&&d(x,y,z)>-.009,{off:(i,x: number,y: number,z: number)=>lerp(-.007,.0095,sstep(-.003,.009,d(x,y,z)))+.004+.007*sstep(.04,.10,z)*sstep(E.y-.02,E.y-.05,y),sm:12,tn,fold:(x: number,y: number,z)=>.0065*(Math.pow(Math.abs(Math.sin(y*62-Math.abs(x)*26+noise(x*20,y*20)*2)),.6)-.5)*sstep(E.y-.012,E.y-.035,y),occ:(i,x: number,y: number,z: number)=>.55+.45*sstep(0,.02,d(x,y,z)),...mt})};
  const turban=(tn: number,mt: { e: number; ro: number; m: number; w: number; })=>{const f=(d: number)=>(u: number,v: number)=>{const a=u*TAU,t=Math.min(1,v/.86),q=Math.pow(Math.abs(Math.sin(v*10.5+Math.sin(a+.6)*1.25)),.55),w=Math.sin(t*2.9+.10),r=(.86+.36*w)*(v>.86?lerp(1,.05,(v-.86)/.14):1)+d*.085*q*(v>.93?0:1),y=E.y+.028+.096*Math.pow(t,1.1)+(v>.86?.018*(v-.86)/.14:0);return[Math.cos(a)*r*.092,y-.016*Math.cos(a-1.5708)*(1-t)*-1-.02*(1-t)*sstep(.2,-1,Math.sin(a)),.040+Math.sin(a)*r*.114,.45+.55*q]},s=()=>[[2,1]],o={tn,...mt};return piece(sheet(46,20,f(1),o,s),sheet(13,5,f(.5),o,s))};
  const pouch=()=>{const k=new Kit(),a=2.75,r=waist(a)+.055,p=[Math.cos(a)*r,.915,Math.sin(a)*r],R=[0,1.5708-a,0];k.add(new T.SphereGeometry(1,10,7),{p,r:R,s:[.050,.056,.028],c:LE,...MT.leather});k.add(new T.SphereGeometry(1,10,4,0,TAU,0,1.7),{p:[p[0]*1.02,.925,p[2]*1.02],r:R,s:[.053,.048,.032],c:DK,...MT.leather});return pin(k,[[0,.75],[10,.25]],{shade:0})};
  const LINEN=0xffffff,raider=(half: number)=>[skin(half?.32:0,half,0,(x: number,y: number,z: number)=>line(x,y,z)>.034),tunic(LINEN,.68,.018,.0165,.020,{...MT.linen,tn:1}),skirt(waist,1.0,.555,.40,.030,{c:LINEN,...MT.linen,tn:1,hem:.93}),legs(half?0x75634c:0x6b5a48,1,.62,half?MT.plaid:MT.wool),wraps(0x9c8a68,.40,.74),...boots(0x4a2f1d,.64),bracer(LE),girdle(1.0,.044,.030,{...MT.wool,tn:3},.007),girdle(.995,.017,.040,{c:LE,...MT.leather}),buckle(.995,.040),pouch(),...mantle(),cloak(),...quiver(),...(half?[scarf(0xffffff,3),...hair(),...beard(1),...band()]:[scarf(0xffffff,3),veil(3,MT.linen),turban(17,MT.linen),plume(),plate(),strips(18,.016)]),felt(),...bag(),apron()];
  const RED=0x8e2c20,STEEL=0xa8a298,hm=helmets(),fit=(g: T.BufferGeometry)=>{const c=g.clone();c.translate(0,E.y-.013,E.z-.0568);return c};
  const helm=(g: T.BufferGeometry)=>pin(fit(g),[[2,1]],{far:.020});
  // Mail shoulder doubling, hooked across the chest.
  const doubling=()=>{const rim=(i: number,y: number,z: number)=>Math.min((y-lerp(1.325,1.375,sstep(0,.08,z)))/.03,(.20-ta(i))/.10),k=new Kit();for(const s of[-1,1]){const q=ringR(1.40,.02),at=(x: number,y: number)=>{const a=Math.atan2(.15,x);return[x,y,Math.sin(a)*(q(a)+.040)]};k.tube([at(s*.002,1.390),at(s*.026,1.388),at(s*.048,1.398),at(s*.056,1.414),at(s*.046,1.424),at(s*.038,1.416)],.0044,{c:BR,...MT.bronze},12);k.ball(.0095,{p:at(s*.004,1.390),c:BR,...MT.bronze},8)}return[layer((i: number,x,y: number,z: number)=>TR(i)+ARM(i)>.5&&!(y>1.515&&Math.hypot(x,z-.01)<.078)&&rim(i,y,z)>-.4,{off:(i: number,x,y: number,z: number)=>lerp(.016,.031,sstep(-.35,.15,rim(i,y,z))),sm:5,c:0xa19b91,...MT.mail,occ:(i: number,x,y: number,z: number)=>.7+.3*sstep(0,.7,rim(i,y,z))}),pin(k,[[1,1]],{far:0,shade:0})]};
  // Leather straps with bronze ends hang over the skirt and move with it.
  const strips=(tn=0,out=0)=>{const k=new Kit(),far=[],W=hang(.94,.545),at=(a: number,y: number,o: number)=>{const v=clamp((.94-y)/.395);return Math.max((waist(a)+.036)*(1+.30*v),clear(a,y)+.029)+o+out*(1+v)+.016*Math.min(1,v*3)},strap=(a: number,w: number,y0: number,y1: number,o: number,c: number)=>{const g=new T.PlaneGeometry(1,1,1,4),p=g.attributes.position;for(let i=0;i<p.count;i++){const t=.5-p.getY(i),y=lerp(y0,y1,t),r=at(a,y,o),b=a-p.getX(i)*w/r*(t==1?.55:1);p.setXYZ(i,Math.cos(b)*r,y-(t==1?.012:0),Math.sin(b)*r)}g.computeVertexNormals();k.add(g,{c,...MT.leather})},stud=(a: number,y: number,o: number,s: number)=>{const r=at(a,y,o);k.add(new T.ConeGeometry(s,s*.6,6,1,true).rotateX(1.5708),{p:[Math.cos(a)*r,y,Math.sin(a)*r],r:[0,1.5708-a,0],c:BR,...MT.bronze})};
    for(let i=0;i<28;i++){const a=i/28*TAU+.1;if(Math.abs(a-1.5708)<.24)continue;strap(a,.040,.93,.755+.006*Math.sin(i*5),.012+(i%2)*.003,i%2?LE:0x68442c);stud(a,.778,.018,.010)}
    for(const x of[-.18,-.06,.06,.18]){const a=1.5708+x;strap(a,.027,.96,.700,.022,DK);for(let j=0;j<5;j++)stud(a,.925-j*.046,.026,.0085)}return pin(k,W,{far:.034,shade:0,tn})};
  const arms=()=>{const k=new Kit(),a=2.86,r=waist(a)+.058,x=Math.cos(a)*r,z=Math.sin(a)*r,R=[.06,1.5708-a,.05];k.box(.050,.165,.018,{p:[x,.885,z],r:R,c:DK,...MT.leather});for(const y of[.815,.955])k.box(.056,.016,.023,{p:[x,y,z],r:R,c:BR,...MT.bronze});k.box(.052,.012,.022,{p:[x,.980,z],r:R,c:0xa8a49c,...MT.steel});k.cyl(.010,.012,.070,{p:[x,1.018,z],c:0x8a6238,...MT.wood},7);k.ball(.015,{p:[x,1.058,z],c:0x8a6238,...MT.wood},7);
    for(let i=-3;i<4;i++){const b=1.5708+i*.27,q=waist(b)+.051;if(i)k.add(new T.BoxGeometry(.034,.036,.005),{p:[Math.cos(b)*q,.99,Math.sin(b)*q],r:[0,1.5708-b,0],c:BR,...MT.bronze})}
    const s=new Kit(),b=.10,q=waist(b)+.066,X=Math.cos(b)*q,Zz=Math.sin(b)*q-.02;s.box(.020,.46,.055,{p:[X,.80,Zz-.03],r:[.16,0,.05],c:0x5c2a1c,...MT.leather});for(const y of[.57,.80,1.0])s.box(.025,.018,.061,{p:[X-(y-.80)*-.05,y,Zz-.03+(y-.8)*.16],r:[.16,0,.05],c:BR,...MT.bronze});return[pin(k,[[0,.8],[10,.2]],{shade:0}),pin(s,[[0,.72],[9,.28]])]};
  // Both kinds of soldier wear the same harness, so it is modelled once.
  // A plait from under the helmet, over the left shoulder and down the chest.
  const braid=()=>{const k=new Kit(),path=[[.074,1.605,-.030],[.100,1.560,-.012],[.122,1.512,.045]];
    for(const y of[1.45,1.39,1.33,1.27]){const a=.98,r=ringR(y,.03)(a)+.037;path.push([Math.cos(a)*r,y,Math.sin(a)*r])}
    const c=new T.CatmullRomCurve3(path.map(p=>V(...p))),N=44;
    for(let i=0;i<N;i++){const u=i/(N-1),p=c.getPointAt(u),t=c.getTangentAt(u),e=i%2?1:-1,w=lerp(.0150,.0100,u);
      const q=new T.Quaternion().setFromUnitVectors(V(0,-1,0),t).multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),e*.6));
      k.add(new T.SphereGeometry(1,8,6),{p:[p.x+e*w*.45,p.y,p.z],q,s:[w*.78,w*1.45,w*.80],c:0xffffff,...MT.hair,ro:.7})}
    return pin(k,headed,{tn:7,far:.02,shade:0})};
  const lid=(x: number,y: number,z: number)=>y>E.y+.062||z<-.035&&y>E.y-.03,mail=[skin(.55,1,.56,lid),tunic(RED,.60,.013,.007,0,{...MT.wool,tn:1}),tunic(STEEL,.36,.024,.0045,.007,MT.mail),skirt(waist,.99,.855,.12,.036,{c:STEEL,...MT.mail,pl:9,amp:.25}),...doubling(),skirt(waist,.94,.545,.30,.036,{c:RED,...MT.wool,tn:1}),strips(),legs(0x6d5237,0,.10,MT.wool),...caligae(.50),bracer(LE),girdle(.99,.022,.044,{c:LE,...MT.leather}),buckle(.99,.044),...arms(),scarf(0xa03a2c,1),...beard()];
  // Shadow casters lead the far index, so one draw range serves both passes.
  const dress=(L: Piece[])=>{const g=mergeGeometries(L.map(p=>p.near)),F=L.filter(p=>p.far).sort((a,b)=>b.shade-a.shade),f=mergeGeometries(F.map(p=>p.far!));f.userData.shade=F.reduce((s,p)=>s+(p.shade?p.far!.index!.count:0),0);g.userData.far=f;return g};
  OUT.rA=dress(raider(0));OUT.rB=dress(raider(1));const plait=braid();OUT.gA=dress([...mail,helm(hm.crest),crest(),plait]);OUT.gT=dress([...mail,helm(hm.plain),...quiver(),plait]);
  OUT.gA.userData.roman=OUT.gT.userData.roman=true;
  // The people of the village: a belted tunic to the knee, or a long skirt under a shorter tunic and a shawl.
  if(village){const bare=(x: number,y: number,z: number)=>line(x,y,z)>.034;
    OUT.vM=dress([skin(.55,1,0,bare),tunic(LINEN,.55,.018,.0165,.018,{...MT.linen,tn:1}),skirt(waist,1.0,.60,.34,.030,{c:LINEN,...MT.linen,tn:1,hem:.93}),legs(0x75634c,1,.62,MT.wool),wraps(0x9c8a68,.40,.74),...boots(0x4a2f1d,.64),girdle(.995,.020,.036,{c:LE,...MT.leather}),buckle(.995,.036),pouch(),...hair(),...beard(1)]);
    OUT.vW=dress([skin(.55,1,0,bare),tunic(LINEN,.66,.018,.0165,.016,{...MT.linen,tn:1}),skirt(waist,1.0,.16,.42,.030,{c:0xffffff,...MT.wool,tn:3}),...boots(0x4a2f1d,.64),girdle(1.0,.044,.030,{...MT.wool,tn:3},.007),scarf(0xffffff,3),...hair(),plait])}
  smoothed.clear();
  // Older outfits drew this many values here. Raids still depend on the sequence that follows.
  return OUT}
export function spend(){for(let i=0;i<22832;i++)rnd()}
// Actor rows in the data texture: three texels per bone, then face, identity and tint. The rows
// above them list which actors each mesh draws: far bodies first, near bodies in a list of their own.
const HEAD=3,ROWS=204,NEAR=24,CLOSE=.10;
const v3=(h: number)=>`vec3(${lin(h).map(x=>x.toFixed(4))})`,DYE=[0xb39a72,0xc6b799,0xa97a3c,0x6f503a,0x7f7a56,0x6a6663,0x8d5a3f],ACC=[0x7e3b2c,0x505c60,0x7f4c30,0x5a5c38,0x5e4734,0xb9a582];
// Skin and hair of the twelve people in the portraits, a square of four then the next square:
// top left, top right, bottom left, bottom right.
const SKINT=['.84,.90,.84','.74,.72,.70','.74,.74,.66','.80,.80,.78','.35,.29,.25','.34,.285,.25','.25,.215,.195','.53,.445,.37','.80,.72,.66','.36,.29,.25','.25,.205,.18','.80,.77,.68'],HAIRS=['.030,.018,.012','.130,.104,.088','.022,.014,.010','.125,.047,.018','.012,.010,.009','.075,.070,.066','.012,.010,.009','.012,.010,.009','.070,.027,.013','.012,.010,.009','.030,.027,.025','.030,.018,.012'];
const KINDS=['husk','shield','sling','glint','lob','chief','sapper','smoke'];
const GL=`attribute vec4 aSk,aSw,aMat;attribute float aTn,aSlot;uniform highp sampler2D tB;uniform float time;
int row;vec4 ids;
vec4 at(int x){return texelFetch(tB,ivec2(x,row),0);}
void seat(){int s=int(aSlot+.5);row=int(texelFetch(tB,ivec2((s>>2)%${W},(s>>2)/${W}),0)[s&3]+.5);ids=at(${W-2});}
int man(){return (ids.y<0.?2:0)+(ids.x<0.?1:0)+4*int(at(${W-3}).w*.25+.01);}
float pick(float k){return fract(abs(sin(ids.y*k+ids.w*3.1))*41.7);}
// Apply the same local face deformation to the skin, eyes and shadow pass.
vec3 portrait(vec3 p){
  if(p.y<1.52||abs(p.x)>.11||p.z<.02)return p;
  vec4 id=at(${W-2});bool her=man()>7;
  float jaw=1.-smoothstep(1.57,1.65,p.y);
  float nose=(1.-smoothstep(.004,.029,abs(p.x)))*smoothstep(.125,.153,p.z);
  float cheek=smoothstep(.01,.05,abs(p.x))*(1.-smoothstep(.006,.05,abs(p.y-1.625)));
  float face=smoothstep(.02,.115,p.z)*(1.-smoothstep(1.68,1.74,p.y))*smoothstep(1.52,1.56,p.y);
  // Move the mesh under its rest-space portrait so skin detail follows the muscles.
  vec3 expression=at(${W-3}).xyz*face;
  float side=abs(p.x);
  float corner=expression.x*smoothstep(.005,.024,side)
    *(1.-smoothstep(.027,.045,side))*(1.-smoothstep(.003,.022,abs(p.y-1.588)));
  float eyeBand=1.-smoothstep(.009,.025,abs(side-.03));
  float lid=1.-smoothstep(.002,.013,abs(p.y-1.6603));
  float brow=1.-smoothstep(.005,.021,abs(p.y-1.681));
  p.x+=sign(p.x)*.0025*corner;
  p.y+=.0045*corner+.002*cheek*expression.x+eyeBand*
    (.003*brow*expression.y-(p.y-1.6603)*lid*expression.z*.48);
  p.z+=.0015*cheek*expression.x;
  // Women get a narrower jaw and a finer nose.
  if(her)id=vec4(id.x*.5,-.55,id.z*.6,min(id.w,0.));
  p.x*=1.+face*(.085*id.x+.15*jaw*id.y);
  p.y+=face*(p.y-1.66)*id.z*.12;
  p.z+=face*(.013*nose*id.w+.009*cheek*id.z+.012*jaw*id.y);
  return p;
}
vec3 rest(vec3 p){
  int kind=int(aTn);
  float state=at(${W-3}).w;bool roman=state>1.6;int type=int(at(${W-1}).x+.5);
  // Each trade has its own kit, and no two archers own the same. Folding a piece to a point hides it.
  // Women have no beard, and three of the four wear a braid under the helmet.
  bool off=kind==9?man()%4==0||man()>7:kind==7&&roman?man()<8||man()==10:!roman&&(
    kind==4?!(type==3||type==5||type==0&&pick(5.3)<.55):
    kind==5?!(type==1||type==0&&pick(5.3)>.42):
    kind==7?type==3||pick(8.3)>.45:
    kind==10?!(type==0||type==5):
    kind==11?type!=3:kind==12?type!=5:kind==13?type!=2:
    kind==14?!(type==2||type==0&&pick(6.7)<.35):
    kind==15?!(type==4||type==6):
    kind==18?type!=5:
    (kind==16||kind==17)&&type==3);
  if(off)return vec3(0.,1.2,-.02);
  float hang=fract(aTn),loose=hang*float(int(state)&1),go=at(${W-1}).y*loose,w=time*(2.3+2.6*at(${W-1}).y)+ids.x*9.;
  if(!roman){if(kind==1||kind==3)p.y-=hang*(type==2?-.16:type==5?.10:pick(3.3)*.26-.13);if(kind==4)p.y-=hang*(type==3||type==5?.30:pick(2.3)*.34-.20);}
  p.z+=loose*(.030*sin(w+p.x*8.+p.y*5.)+.012*sin(w*2.7+p.x*21.));p.x+=loose*.016*sin(w*.8+p.y*7.);
  // Tacfarinas's plate takes the room his tunic would need.
  if(type==5&&kind==1&&hang<.001&&!roman)p.xz*=mix(mix(.70,.88,smoothstep(1.04,1.20,p.y)),1.,smoothstep(.17,.23,abs(p.x)));
  // A runner's cloak streams behind him.
  if(kind==4){p.z-=go*(.34+.07*sin(w*1.7+p.x*9.));p.y+=go*(.14+.05*sin(w*1.3+p.x*6.));}
  else if(kind==1&&p.z<0.)p.z-=go*.10;
  return portrait(p);
}
mat4 bn(float b){int x=int(b+.5)*3;vec4 a=at(x),c=at(x+1),d=at(x+2);return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);}`,SM='mat4 sM=bn(aSk.x)*aSw.x+bn(aSk.y)*aSw.y+bn(aSk.z)*aSw.z+bn(aSk.w)*aSw.w;';
const v0=V(),v1=V(),v2=V(),m0=new T.Matrix4();
// layer, repeats per metre, relief, shade contrast, gloss range, per kind
const FACE=[[3,9,.18,.45,.25],[0,9.5,.42,.62,.1],[1,9,.42,.62,.1],[2,27,.95,.86,.30],[3,12,.42,.85,.42],[4,8,.95,1.25,.3],[5,13,.34,.9,.25],[7,6,.26,.9,.46],[3,12,.42,.8,.4],[1,9,.42,.62,.1],[4,8,0,0,.2]];
const VARY=`flat varying int vK;varying vec4 vM,vPortrait;varying vec3 vO,vNo,vGrain,vH;varying float vE;`;
const SURFACE=`
      vec3 bw=abs(vNo);bw*=bw;bw*=bw;bw/=bw.x+bw.y+bw.z;
      float fine=length(fwidth(vO));
      // One swatch gives relief, shade and gloss. relief stays a gradient in rest space.
      vec4 fc=FC[vK];float layer=FL[vK];
      vec3 ox=dFdx(vO),oy=dFdy(vO);
      #define TRI(k) sx=textureGrad(tS,vec3(vO.zy*k,layer),ox.zy*k,oy.zy*k),sy=textureGrad(tS,vec3(vO.xz*k,layer),ox.xz*k,oy.xz*k),sz=textureGrad(tS,vec3(vO.xy*k,layer),ox.xy*k,oy.xy*k)
      // Rings too small for the screen hand over to rings twice the size, so mail stays mail far away.
      float far_=vK==MAIL?clamp(log2(fine/.0021),0.,2.99):0.,hop=smoothstep(.55,1.,fract(far_)),k1=fc.x*exp2(-floor(far_));
      vec4 sx,sy,sz;TRI(k1);if(hop>0.){vec4 ax=sx,ay=sy,az=sz;float k2=k1*.5;TRI(k2);sx=mix(ax,sx,hop);sy=mix(ay,sy,hop);sz=mix(az,sz,hop);}
      vec4 sw=sx*bw.x+sy*bw.y+sz*bw.z;
      vec3 relief=(bw.x*vec3(0.,sx.y-.5,sx.x-.5)+bw.y*vec3(sy.x-.5,0.,sy.y-.5)+bw.z*vec3(sz.x-.5,sz.y-.5,0.))*2.*fc.y;
      float shade=1.+(sw.z*2.-1.)*fc.z,gloss=(sw.w-.5)*GG[vK],cave=vM.w;
      vec4 soil=texture2D(tN,vO.xy*.9+vO.z*.7),spot=texture2D(tN,vO.zy*2.3+vO.x*1.7);
      bool cloth=vK==LINEN||vK==WOOL||vK==PLAID,hide=vK==LEATHER,skin=vK==SKIN,metal=vK==METAL,mail=vK==MAIL,strand=vK==HAIR||vK==CARD;
      // Edges that fray, hairlines and the strands of a card are all cut by coverage.
      float cov=1.;vec4 fib=vec4(.5);
      if(vK==CARD){vec2 h=vec2(vH.x*vM.y+vH.z*9.,vH.y*.07+vH.z*5.);fib=texture(tS,vec3(h,4.));float e=abs(vH.x*2.-1.);cov=fib.w*2.2+.18-e*e*.75-vH.y*vH.y*1.05;shade=.55+fib.z*.75+.5*(vH.z-.5);gloss=(fib.w-.5)*.3;cave=mix(vM.w,1.,smoothstep(0.,.55,vH.y));cov-=(vM.w>.6?.9:.62)*smoothstep(.40,0.,vH.y);relief=vec3(0.);}
      else if(vE>.004){float t=1.-vE/.9;if(strand)cov=t*2.1+(sw.w-.5)*1.9-.2;else if(metal){cov=t*4.-.5;shade*=1.+.35*smoothstep(.62,.35,t);}else{float th=texture2D(tN,vec2((vO.x+vO.z*.7)*3.,vO.y*.35)).a,rag=texture2D(tN,vO.xz*.8+vO.y*.2).r;cov=t*2.6+th*1.5+rag*1.5-1.35;shade*=mix(.70,1.,smoothstep(0.,.8,t));}}
      if(vE>.004||vK==CARD){float fw=max(fwidth(cov),.02);diffuseColor.a=clamp((cov-.5)/fw+.5,0.,1.);if(diffuseColor.a<.06)discard;}
      if(vK==PLAID){vec2 pu=vec2(atan(vO.x,vO.z)*.075,vO.y)*vec2(34.,26.),pq=abs(fract(pu)-.5);float ck=smoothstep(.22,.26,pq.x)*.5+smoothstep(.22,.26,pq.y)*.5,fn=smoothstep(.45,.485,max(pq.x,pq.y));
        diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.22,1.13,1.),vec3(.55,.58,.62),ck),vec3(.30,.12,.08),fn*.6);}
      if(vK==CALIGA){
        // Straps over the instep, a ridge down the middle, bands up the shin. The toes stay bare.
        vec3 q=vec3(abs(vO.x)-.2-.095*(vO.z-.02),vO.y,vO.z);float edge=.12+fine*30.;
        float bands=abs(fract(q.z*46.+.2)-.5)*2.,rings=abs(fract(q.y*27.)-.5)*2.;
        float top=smoothstep(.095,.115,q.y),cut=mix(smoothstep(.42-edge,.42+edge,1.-bands),smoothstep(.40-edge,.40+edge,1.-rings),top);
        cut=max(cut,smoothstep(.0085+fine,.0065,abs(q.x))*step(0.,q.z));
        cut=max(cut,smoothstep(.026,.018,q.y));cut=max(cut,smoothstep(.012,-.002,q.z)*smoothstep(.085,.070,q.y));
        cut*=1.-smoothstep(.128,.134,q.z)*step(.018,q.y);
        diffuseColor.rgb=mix(${v3(0xb07a55)}*vPortrait.w*vPortrait.x*.9,diffuseColor.rgb,cut);cave*=mix(.72+.28*abs(cut*2.-1.),1.,cut);skin=cut<.5;hide=!skin;relief*=cut;}
      // Broad folds that the mesh is too coarse to hold.
      if(cloth){vec4 fx=texture(tS,vec3(vO.zy*vec2(2.7,1.1),6.)),fy=texture(tS,vec3(vO.xz*2.,6.)),fz=texture(tS,vec3(vO.xy*vec2(2.7,1.1),6.)),fo=fx*bw.x+fy*bw.y+fz*bw.z;
        relief+=(bw.x*vec3(0.,fx.y-.5,fx.x-.5)+bw.y*vec3(fy.x-.5,0.,fy.y-.5)+bw.z*vec3(fz.x-.5,fz.y-.5,0.))*1.05;
        shade*=.76+.48*fo.z;cave*=.62+.76*fo.z;
        shade*=.80+.42*soil.r;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(1.25,1.08,.88),.30*smoothstep(.45,.75,spot.r));}
      if(skin&&vK==SKIN&&vO.y<1.52)diffuseColor.rgb*=mix(vec3(1.04,.95,.92),vec3(.96,1.01,1.),smoothstep(.35,.62,spot.r));
      if(hide){float worn=smoothstep(.40,.90,sw.w*.5+spot.r*.6)*vM.w;diffuseColor.rgb=mix(diffuseColor.rgb*.92,diffuseColor.rgb*1.5+vec3(.028,.018,.010),worn*.55);gloss-=worn*.10-.03;}
      // Warm alloys keep a burnished edge. Patina dulls the recesses.
      if(metal){bool bronze=vColor.r-vColor.b>.12;relief+=(vec3(soil.b,spot.b,soil.b)-.5)*.10;float dull=smoothstep(.40,.72,spot.r*.7+soil.r*.25+(1.-vM.w)*.5);diffuseColor.rgb=mix(diffuseColor.rgb*1.12,bronze?diffuseColor.rgb*vec3(.44,.42,.36):vec3(.17,.135,.105),dull*.62);gloss-=dull*.22;}
      if(mail){shade*=.84+.32*texture2D(tN,vec2((vO.x+vO.z)*.5,vO.y*5.)).r;relief*=1.-.6*smoothstep(.010,.03,fine);diffuseColor.rgb*=mix(vec3(.90,.86,.80),vec3(.66,.50,.38),smoothstep(.42,.72,spot.r)*.6);gloss-=.12*smoothstep(.0009,.004,fine);}
      if(vK==HAIR){shade*=.75+.5*soil.a;}
      diffuseColor.rgb*=max(shade,.06)*mix(.66,1.06,cave);
      // Desert dust climbs from the ground and settles in folds and on what faces up.
      float dust=(smoothstep(.50,.0,vO.y)*.36+smoothstep(.92,.50,vO.y)*.12)*smoothstep(.20,.62,spot.r*.6+soil.r*.5)+.16*smoothstep(.55,1.,vNo.y)*float(!skin&&!strand);
      dust*=metal||mail||vK==CALIGA?.5:1.;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.345,.22),dust);gloss-=dust*.35;
      if(cloth&&vH.x>.5){float cl=smoothstep(.0125+fine,.0105,abs(abs(vO.x)-.085))*step(.5,abs(vNo.z));diffuseColor.rgb=mix(diffuseColor.rgb,vH.yzz*shade,cl*.75);}
      // Sweat darkens the cloth down the breastbone and between the shoulders.
      if(cloth)diffuseColor.rgb*=1.-.30*smoothstep(.13,.02,abs(vO.x)+.05*soil.r)*smoothstep(1.10,1.24,vO.y)*smoothstep(1.52,1.40,vO.y)*smoothstep(.25,.6,spot.g+soil.r*.5);`;
const RELIEF=`{vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float dt=dot(px,r1);vec3 gr=sign(dt)*(dot(relief,dFdx(vO))*r1+dot(relief,dFdy(vO))*r2);normal=normalize(abs(dt)*normal-gr*faceDirection);
  gGrain=vGrain;if(vK==CARD){gGrain=sign(dt)*(dFdx(vH.y)*r1+dFdy(vH.y)*r2);vec3 across=normalize(cross(gGrain,normal)+vec3(1e-5));normal=normalize(normal+across*(fib.x-.5)*1.4);}}`;
// Direct light per material: red bleeds past the edge of shadow on skin, cloth has a soft nap,
// and hair catches light in bands across the strands.
const GLOW=`#include <lights_physical_pars_fragment>
vec3 gGrain;
void RE_Direct_Body(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
  RE_Direct_Physical(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
  float nl=dot(geometryNormal,directLight.direction),nv=saturate(dot(geometryNormal,geometryViewDir));vec3 base=directLight.color*material.diffuseColor*RECIPROCAL_PI;
  if(vK==SKIN)reflectedLight.directDiffuse+=base*vec3(.60,.24,.12)*smoothstep(-.30,.12,nl)*(1.-smoothstep(.12,.70,nl))*.36;
  else if(vK==LINEN||vK==WOOL||vK==PLAID)reflectedLight.directDiffuse+=base*(pow(1.-nv,3.)*.55*smoothstep(-.15,.4,nl)+.16*smoothstep(-.3,.1,nl)*(1.-smoothstep(.1,.5,nl)));
  else if(vK==HAIR||vK==CARD){vec3 h=normalize(directLight.direction+geometryViewDir),t=normalize(gGrain+geometryNormal*.10),t2=normalize(gGrain-geometryNormal*.14);float a=dot(t,h),b=dot(t2,h),s=sqrt(max(0.,1.-a*a)),s2=sqrt(max(0.,1.-b*b)),lit=smoothstep(-.1,.4,nl)*(vK==CARD?vH.y:vM.w);
    // One white band, one tinted band lower down, and light that bleeds through the tips.
    reflectedLight.directSpecular+=directLight.color*lit*(pow(s,90.)*.009+pow(s2,18.)*.60*material.diffuseColor);if(vK==CARD)reflectedLight.directDiffuse+=base*vH.y*.7*smoothstep(-.9,.2,nl)*(1.-saturate(nl));}
}
#undef RE_Direct
#define RE_Direct RE_Direct_Body`;
const PAINT=`seat();vM=aMat;vO=position;vK=int(aMat.z+.01);vE=max(0.,aMat.z-float(vK));vH=vec3(0.);if(vK==CARD){vH=color.rgb;vColor.rgb=vec3(1.);}
      const vec3 DYE[7]=vec3[](${DYE.map(v3)}),ACC[6]=vec3[](${ACC.map(v3)}),HAIRS[12]=vec3[](${HAIRS.map(c=>`vec3(${c})`)}),SKINT[12]=vec3[](${SKINT.map(c=>`vec3(${c})`)});
      vec4 tI=at(${W-1});int kind=int(aTn),type=int(tI.x+.5);bool roman=mod(at(${W-3}).w,4.)>1.6;float worn=pick(7.7);
      if(kind==1||roman&&kind==3)vColor.rgb*=roman?mix(vec3(.80,.82,.86),vec3(1.16,1.36,1.30),worn):vK==LINEN?type==5?vec3(.085,.060,.055):DYE[int(pick(2.9)*6.99)]*mix(.80,1.12,worn):mix(vec3(.66,.62,.62),vec3(1.14,1.02,.88),pick(9.1));
      else if(kind==2)vColor.rgb*=SKINT[man()]*tI.a*mix(.80,1.,smoothstep(1.40,1.52,position.y));
      else if(type==5&&(kind==3||kind==17)&&!roman)vColor.rgb*=kind==3?vec3(.055,.040,.036):vec3(.26,.040,.028);
      else if(kind==3)vColor.rgb*=ACC[int(pick(3.7)*5.99)];
      else if(kind==4||kind==11)vColor.rgb*=type==5?vec3(.33,.032,.024):type==3&&kind==4?vec3(.060,.052,.050):ACC[int(pick(6.1)*5.99)]*.82;
      else if(kind==5)vColor.rgb*=mix(vec3(.62,.58,.55),vec3(1.5,1.46,1.38),worn);
      else if(kind==6||kind==7||kind==9||kind==16)vColor.rgb*=HAIRS[man()]*mix(.8,1.25,worn)*(kind==9?2.1:1.);
      else if(kind==8)vColor.rgb*=vec3(.36,.030,.020);
      else if(kind==12)vColor.rgb*=vec3(.20,.022,.018);
      else if(kind==14||kind==17)vColor.rgb*=ACC[int(pick(3.7)*5.99)];
      // Grey comes in strand by strand.
      if(vK==CARD&&(kind==7||kind==9||kind==16))vColor.rgb*=man()%4==1&&man()<8?mix(.35,2.1,vH.z*vH.z):mix(.75,1.3,vH.z);
      if(kind==5&&vK==CARD)vColor.rgb*=mix(vec3(.17,.105,.060),vec3(.40,.275,.165),fract(vH.z*7.3));
      // Some tunics carry the two woven stripes of the period.
      if(!roman&&kind==1&&vK==LINEN&&pick(1.7)<.45)vH=vec3(1.,ACC[int(pick(3.7)*5.99)].xy*.8);
      // Project the atlas in rest space before joint animation and facial variation.
      // Use eye, nose and lip landmarks in each photograph. Fade into the skin at
      // the jaw, temples and hairline, leaving helmet, veil and scarf untouched.
      // Off the face, x carries how light the bare feet are.
      vPortrait=vec4(man()>3?SKINT[man()].x*1.25:1.,0.,0.,tI.a);
      if(kind==2&&position.y>1.52&&position.y<1.75&&position.z>.045){
        // Eye line, half the eye spacing, and eyes to lips, in pixels of the atlas.
        const vec4 MARK[12]=vec4[](vec4(324.,228.,70.,153.),vec4(944.,227.,70.,156.),vec4(320.,842.,69.,161.),vec4(952.,848.,73.,158.),
          vec4(1572.,244.,72.,150.),vec4(2203.5,246.,69.5,150.),vec4(1576.5,867.,70.5,157.),vec4(2204.5,868.,68.5,146.),
          vec4(2834.5,232.,66.5,145.),vec4(3454.5,237.,68.5,141.),vec4(2836.5,852.,68.5,148.),vec4(3460.5,845.,68.5,151.));
        vec4 mark=MARK[man()];
        float dy=1.6603-position.y;
        float py=mark.y+dy*mark.w/.072;
        float px=mark.x+position.x*mark.z/.0297;
        float fade=smoothstep(.057,.116,position.z)*(1.-smoothstep(.052,.075,abs(position.x)));
        fade*=smoothstep(-.057,-.032,dy)*(1.-smoothstep(.106,.125,dy));
        vPortrait=vec4(px/3762.,1.-py/1254.,fade,tI.a);
      }`;
// One material and one data texture dress every crowd. Meshes only choose geometry and rows.
let stage: Stage | undefined;
function setup(scene: T.Scene){const d=new Float32Array(W*(HEAD+ROWS)*4),t=new T.DataTexture(d,W,HEAD+ROWS,T.RGBAFormat,T.FloatType),tB={value:t},K=Object.entries(KIND).map(([k,v])=>`#define ${k} ${v}\n`).join(''),tS={value:null as T.Texture|null},m=LIGHT?people({tB,time:U.time},{head:K+GL,bones:SM,paint:PAINT}):new T.MeshStandardMaterial({vertexColors:true,envMapIntensity:.8,side:T.DoubleSide,alphaToCoverage:true});t.needsUpdate=true;
   if(!LIGHT)m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tB,tS,tN:U.tN,tFaces:PH.pFaces,time:U.time});
   s.vertexShader=(K+VARY+'\n'+s.vertexShader).replace('#include <common>','#include <common>\n'+GL)
    .replace('#include <beginnormal_vertex>',SM+`
      #include <beginnormal_vertex>
      vNo=normal;objectNormal=mat3(sM)*objectNormal;vGrain=normalMatrix*(mat3(sM)*vec3(0.,1.,0.));`)
    .replace('#include <begin_vertex>','vec3 transformed=(sM*vec4(rest(position),1.)).xyz;')
    .replace('#include <color_vertex>',`#include <color_vertex>
${PAINT}`);
   s.fragmentShader=('#define WRAPPED\n'+K+VARY+'\n'+s.fragmentShader).replace('#include <common>',`#include <common>
      uniform sampler2D tFaces,tN;uniform highp sampler2DArray tS;
      const float FL[11]=float[](${FACE.map(f=>f[0].toFixed(1))}),GG[11]=float[](${FACE.map(f=>f[4].toFixed(3))});
      const vec4 FC[11]=vec4[](${FACE.map(f=>`vec4(${f[1].toFixed(2)},${f[2].toFixed(3)},${f[3].toFixed(3)},0.)`)});`)
    .replace('#include <color_fragment>','#include <color_fragment>'+SURFACE+`
      if(vPortrait.z>.001){
        vec3 scan=texture2D(tFaces,vPortrait.xy).rgb*vec3(1.12,1.04,.92)*vPortrait.w;
        diffuseColor.rgb=mix(diffuseColor.rgb,scan*mix(.6,1.,vM.w),vPortrait.z);relief*=1.-.6*vPortrait.z;
        // Wet eyes under the shade of the brow.
        float eye=smoothstep(1.,.55,length(vec2((abs(vO.x)-.0297)/.0135,(vO.y-1.6603)/.0060)));gloss+=eye*.42;relief*=1.-eye;diffuseColor.rgb*=1.-.22*smoothstep(1.,.2,length(vec2((abs(vO.x)-.027)/.024,(vO.y-1.6665)/.0135)))*vPortrait.z;
      }`)
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nif(vK==CARD)normal*=faceDirection;'+RELIEF)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vM.x-gloss,.18,1.);')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=(skin||strand||hide&&vK==CALIGA?0.:vM.y)*(1.-dust);')
    .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*vPortrait.z*.13;')
    .replace('#include <lights_physical_pars_fragment>',GLOW)
    .replace('#include <aomap_fragment>','{float ao=mix(.42,1.,cave)*clamp(.45+.55*shade,.4,1.);reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao*ao;}')};
   m.customProgramCacheKey=()=>'crowd';
   const dm=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});dm.onBeforeCompile=s=>{Object.assign(s.uniforms,{tB,time:U.time});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+GL).replace('#include <begin_vertex>','seat();'+SM+'vec3 transformed=(sM*vec4(rest(position),1.)).xyz;')};dm.customProgramCacheKey=()=>'crowdDepth';
   const one=new T.Matrix4(),I=new Float32Array(16*160);for(let i=0;i<160;i++)one.toArray(I,i*16);
   const st=stage={d,t,m,dm,tS,I:new T.InstancedBufferAttribute(I,16),L:[] as Crowd[],n:0,done:0,ready:0,slots:0,eye:new Float32Array(ROWS*3)};
   // The first upload sizes the texture on the GPU. Later ones send only the rows in use.
   t.onUpdate=()=>{st.ready=1};
   // Sort bodies by size on screen just before each render, when the final camera is known.
   const next=scene.onBeforeRender;scene.onBeforeRender=(r,s,c,...a)=>{next?.call(scene,r,s,c,...a);let moved=0;for(const k of st.L)moved|=k.sort(c);if(moved)st.t.needsUpdate=true};
   return st}
// The materials of the people, before there are any.
export const crowd=(scene: T.Scene)=>stage||setup(scene);
export class Crowd{
  declare S: Stage;
  declare max: number;
  declare roman: number;
  declare n: number;
  declare rows: Int16Array;
  declare big: Uint8Array;
  declare far: number;
  declare near: number;
  declare m: T.InstancedMesh;
  declare c: T.InstancedMesh;
  constructor(scene: T.Scene,geo: T.BufferGeometry,max: number){const S=this.S=crowd(scene);if(!LIGHT)S.tS.value||=swatches(BUILT.swatches);this.max=max;this.roman=geo.userData.roman?2:0;this.n=0;this.rows=new Int16Array(max);this.big=new Uint8Array(max);let far=geo.userData.far;const shade=far.userData.shade;
   if(LIGHT){const lead=(g: T.BufferGeometry)=>(i: number)=>g.attributes.aSk.getX(i)+100*Math.floor(g.attributes.aTn.getX(i));far=simplify(far,.085*COARSE**.6,lead(far));geo=simplify(geo,.026,lead(geo))}
   const mesh=(g: T.BufferGeometry,cap: number,slot: number)=>{const a=new Float32Array(cap);for(let i=0;i<cap;i++)a[i]=slot+i;g.setAttribute('aSlot',new T.InstancedBufferAttribute(a,1));const k=new T.InstancedMesh(g,S.m,1);k.instanceMatrix=S.I;k.customDepthMaterial=S.dm;k.frustumCulled=false;k.receiveShadow=true;k.count=0;scene.add(k);return k};
   this.far=S.slots;this.near=S.slots+max;S.slots+=max+NEAR;this.m=mesh(far,max,this.far);this.c=mesh(geo,NEAR,this.near);S.L.push(this);
   // Shadows come from the far bodies alone, less the pieces too small to matter.
   this.m.castShadow=true;let k=0;this.m.onBeforeShadow=()=>{k=this.m.count;if(this.n)this.m.count=this.n;far.setDrawRange(0,shade)};this.m.onAfterShadow=()=>{this.m.count=k;far.setDrawRange(0,Infinity)}}
  sort(c: T.Camera){const n=this.n,S=this.S;if(!n)return 0;const e=c.matrixWorld.elements,z=(c.userData.tall||c.projectionMatrix.elements[5])/CLOSE,E=S.eye,d=S.d;let near=0,moved=0;
    for(let i=0;i<n;i++){const o=this.rows[i]*3,q=near<NEAR&&(E[o]-e[12])**2+(E[o+1]-e[13])**2+(E[o+2]-e[14])**2<z*z;this.big[i]=q?1:0;if(q)near++}
    for(let i=0,a=this.far,b=this.near,f=this.far+n-near;i<n;i++){const r=this.rows[i]+HEAD;if(this.big[i]){if(d[b]!==r||d[f]!==r)moved=1;d[b++]=d[f++]=r}else{if(d[a]!==r)moved=1;d[a++]=r}}
    this.m.count=n-near;this.c.count=near;this.m.visible=true;this.c.visible=near>0;return moved}
  end(){const S=this.S;this.m.visible=this.n>0;if(!this.n)this.c.visible=false;S.done=1;if(this.n){if(S.ready)S.t.image.height=HEAD+S.n;S.t.needsUpdate=true}}
  set(b: number,M: T.Matrix4){const S=this.S;if(S.done){S.done=0;S.n=0}const e=M.elements,o=((HEAD+S.n)*W+b*3)*4,d=S.d;for(let r=0;r<3;r++){d[o+r*4]=e[r];d[o+r*4+1]=e[4+r];d[o+r*4+2]=e[8+r];d[o+r*4+3]=e[12+r]}}
  // bone = rotation q and scale s about rest point r, carried to p
  bone(b: number,p: T.Vector3,q: T.Quaternion,s: number,r: T.Vector3,w=1){m0.compose(p,q,v2.set(s*w,s,s*w));v2.copy(r).applyMatrix4(m0).sub(p);m0.elements[12]-=v2.x;m0.elements[13]-=v2.y;m0.elements[14]-=v2.z;this.set(b,m0);if(b===1){const E=this.S.eye,o=this.S.n*3;E[o]=p.x;E[o+1]=p.y;E[o+2]=p.z}}
  basis(x: T.Vector3,y: T.Vector3,z: T.Vector3,q: T.Quaternion){m0.makeBasis(x,y,z);return q.setFromRotationMatrix(m0)}
  add(type: string,tone=1,id=1,time: number|null=null,v=0,set=0){const S=this.S,d=S.d,o=((HEAD+S.n)*W+W-1)*4;
    // Stagger expressions by actor, independent of draw order and frame rate.
    const phase=time===null?0:(time+id*3.71)%(8+id%4);
    const smile=id%3===1?sstep(.4,1.25,phase)*(1-sstep(1.7,2.9,phase)):0;
    d[o-8]=smile;
    d[o-7]=(id%2?1:-1)*sstep(3,3.48,phase)*(1-sstep(3.7,4.5,phase));
    d[o-6]=.45*smile+sstep(5,5.3,phase)*(1-sstep(5.55,6.2,phase));
    // alive (cloth stirs) + 2 for Romans + 4 or 8 for a face from the second or third square
    d[o-5]=(time===null?0:1)+this.roman+4*set;
    d[o-4]=Math.sin(id*2.3);d[o-3]=Math.sin(id*3.7);
    d[o-2]=Math.cos(id*4.2);d[o-1]=Math.sin(id*5.3);d[o+3]=tone;d[o]=Math.max(0,KINDS.indexOf(type));d[o+1]=clamp(v/3.4);this.rows[this.n++]=S.n;S.n=Math.min(S.n+1,ROWS-1)}}
export const aimLimb=(pq: T.Quaternion,ra: T.Vector3,rb: T.Vector3,a: T.Vector3,b: T.Vector3,out: T.Quaternion)=>{v0.subVectors(rb,ra).normalize().applyQuaternion(pq);v1.subVectors(b,a).normalize();return out.setFromUnitVectors(v0,v1).multiply(pq)};
// roll a limb about its own axis so the grip lines up with whatever the hand holds
export const roll=(q: T.Quaternion,lat: T.Vector3,axis: T.Vector3,want: T.Vector3,k: number)=>{v0.copy(lat).applyQuaternion(q);v0.addScaledVector(axis,-v0.dot(axis)).normalize();v1.copy(want).addScaledVector(axis,-want.dot(axis));if(v1.lengthSq()<1e-4)return 0;v1.normalize();v2.crossVectors(v0,v1);return clamp(Math.atan2(v2.dot(axis),v0.dot(v1)),-1.9,1.9)*k};
