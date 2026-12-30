// Cloth on poles: the square standard of a legion with its gold emblem, long pennants, and the wind serpents the raiders carry.
// The shader (GUST in core.ts) moves it. Waves run along the wind and grow with the weight each point carries here.
import * as T from 'three';
import {V,Kit,hullMat,noise,hash,sstep} from './core.ts';
import {LIGHT} from './light.ts';
import {GATES,SHIP} from './place.ts';
import {indexed} from './weld.ts';
import {Timber,coil,cord,hue,paint,sheet} from './wagons.ts';
import type {Geometry,Height} from './types.ts';
type Spot=(u: number,v: number)=>number[];
export type Emblem='eagle'|'wreath'|'boar'|'sun';
export const RED=0x9a1f18,OCHRE=0xb9822c,CREAM=0xcbb88f;
const GILT=0xc9973a,POLE=0x5a3b26,gold={c:0xc08a35,m:.85,ro:.36,w:.17},wood={c:POLE,m:0,ro:.8,w:.16};
// Which way the wind blows, as in GUST.
const DX=.894,DZ=.447;
// One corner per use, so that colour and weight can be written point by point. Both faces are drawn, a hair apart.
function weave(k: Kit,f: Spot,nu: number,nv: number,colour: (u: number,v: number,c: T.Color)=>void,sway: (u: number,v: number)=>number,gap=.004){
  if(LIGHT){nu=Math.max(3,Math.ceil(nu/2.6));nv=Math.max(2,Math.ceil(nv/2.6))}
  const P: number[]=[],I: number[]=[],n=nu+1,c=new T.Color(),at: [number,number][]=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){P.push(...f(i/nu,j/nv));at.push([i/nu,j/nv])}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*n+i;I.push(a,a+n,a+1,a+1,a+n,a+n+1)}
  const g=new T.BufferGeometry() as Geometry;g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
  // Where a point of the woven grid really is, for paint that must lie on it
  const on=(u: number,v: number,F: (i: number,j: number)=>number[])=>{const i=Math.max(0,Math.min(nu-1,Math.floor(u*nu))),j=Math.max(0,Math.min(nv-1,Math.floor(v*nv))),x=u*nu-i,y=v*nv-j,low=x+y<1,a=low?F(i,j):F(i+1,j+1),b=low?F(i+1,j):F(i,j+1),c=low?F(i,j+1):F(i+1,j);return a.map((q,e)=>low?q+(b[e]-q)*x+(c[e]-q)*y:q+(b[e]-q)*(1-x)+(c[e]-q)*(1-y))};
  const N=g.attributes.normal.array.slice();
  for(const s of[1,-1]){
    const h=g.clone() as Geometry,p=h.attributes.position.array,q=h.attributes.normal.array;for(let i=0;i<p.length;i++){p[i]+=N[i]*gap*s;q[i]=N[i]*s}
    const J=s>0?I:I.slice().reverse();h.setIndex(J);Kit.prototype.add.call(k,h,{c:0xffffff,m:0,ro:1,w:.121});
    const o=k.g.at(-1)!,C=o.attributes.color.array,M=o.attributes.aMat.array;
    J.forEach((v,i)=>{const [a,b]=at[v];colour(a,b,c);C[i*3]=c.r;C[i*3+1]=c.g;C[i*3+2]=c.b;M[i*4+2]=-.5-Math.min(.49,sway(a,b)/1.2)})}
  return {f:(u: number,v: number)=>on(u,v,(i,j)=>P.slice((j*n+i)*3,(j*n+i)*3+3)),sway:(u: number,v: number)=>on(u,v,(i,j)=>[sway(i/nu,j/nv)])[0]}
}
// A painted line of changing width, laid on a surface f. Points and widths are in the units of f.
export function brush(k: Kit,f: Spot,pts: number[][],w: (t: number)=>number,c: number,sway?: (u: number,v: number)=>number,lift=.016,both=true,m=0){
  const N=pts.length-1,P: number[]=[],S: number[]=[],I: number[]=[];
  pts.forEach(([x,y],i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(N,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,h=w(i/N)/2,u=-(b[1]-a[1])/l*h,v=(b[0]-a[0])/l*h;
    for(const e of[-1,1]){const X=x+u*e,Y=y+v*e,q=f(X,Y),r=f(X+.01,Y),s=f(X,Y+.01),n=V(r[0]-q[0],r[1]-q[1],r[2]-q[2]).cross(V(s[0]-q[0],s[1]-q[1],s[2]-q[2])).normalize();P.push(...q,n.x,n.y,n.z);S.push(sway?sway(X,Y):0)}
    if(i){const q=i*2;I.push(q-2,q-1,q,q,q-1,q+1)}});
  for(const s of both?[-1,1]:[-1]){const g=new T.BufferGeometry(),A: number[]=[],B: number[]=[];
    const J: number[]=[];for(let i=0;i<I.length;i+=3){
      // Wound so that it faces the side it lies on, whichever way the line runs.
      const [a,b,d]=[I[i],I[i+1],I[i+2]],p=(v: number)=>V(P[v*6],P[v*6+1],P[v*6+2]),o=p(b).sub(p(a)).cross(p(d).sub(p(a))).dot(V(P[a*6+3],P[a*6+4],P[a*6+5]))*s>0;J.push(...(o?[a,b,d]:[a,d,b]))}
    for(const v of J){for(let e=0;e<3;e++){A.push(P[v*6+e]+P[v*6+3+e]*lift*s);B.push(P[v*6+3+e]*s)}}
    g.setAttribute('position',new T.Float32BufferAttribute(A,3));g.setAttribute('normal',new T.Float32BufferAttribute(B,3));
    Kit.prototype.add.call(k,g as Geometry,{c,m,ro:m?.4:.85,w:m?.17:.05});if(sway){const M=k.g.at(-1)!.attributes.aMat.array;J.forEach((v,i)=>{M[i*4+2]=-.5-Math.min(.49,S[v]/1.2)})}}
}
// Emblems, drawn with a broad brush in a square from -1 to 1 with y up.
const arc=(x: number,y: number,r: number,a: number,b: number,n=10)=>Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n;return[x+Math.cos(t)*r,y+Math.sin(t)*r]});
type Stroke=[number[][],(t: number)=>number];
const EMBLEMS: Record<Emblem,()=>Stroke[]>={
  eagle:()=>{const o: Stroke[]=[[[[.02,.62],[.0,.40],[-.02,.1],[0,-.25],[0,-.46]],t=>[.16,.30,.42,.30,.14][Math.round(t*4)]],[[[-.02,.66],[.10,.72],[.24,.62]],t=>.20*(1-t)+.02]];
    for(const e of[-1,1]){o.push([[[e*.10,.34],[e*.38,.62],[e*.70,.70],[e*.92,.60]],t=>.24-.12*t]);for(let i=0;i<6;i++){const q=i/5;o.push([[[e*(.20+.68*q),.40+.30*q-.10*q*q],[e*(.26+.70*q),.02+.26*q],[e*(.24+.68*q),-.22+.34*q]],t=>.135*(1-.75*t*t)])}
      o.push([[[e*.04,-.36],[e*.14,-.62],[e*.24,-.80]],t=>.13*(1-.5*t)],[[[e*.10,-.30],[e*.26,-.42]],()=>.07])}
    o.push([[[0,-.4],[0,-.86]],t=>.14*(1-.4*t)],[[[-.62,-.92],[.62,-.92]],t=>.05+.05*Math.sin(t*3.14)]);return o},
  wreath:()=>{const o: Stroke[]=[];for(const e of[-1,1]){o.push([arc(0,0,.68,-1.57,-1.57+e*2.85,14),()=>.035]);for(let i=0;i<10;i++){const a=-1.35+i*.285,g=e>0?a:Math.PI-a;for(const s of[-.16,.16]){const x=Math.cos(g)*(.68+s*.3),y=Math.sin(g)*(.68+s*.3),t=g+e*(1.57-s*3.2);o.push([[[x,y],[x+Math.cos(t)*.12,y+Math.sin(t)*.12],[x+Math.cos(t)*.25,y+Math.sin(t)*.25]],q=>q>.2&&q<.8?.115:.012])}}
      o.push([[[0,-.70],[e*.18,-.86],[e*.30,-1.0]],t=>.07+.05*t])}
    for(let i=0;i<8;i++){const a=i*.7854;o.push([[[Math.cos(a)*.05,Math.sin(a)*.05],[Math.cos(a)*(i%2?.24:.36),Math.sin(a)*(i%2?.24:.36)]],t=>.13*(1-t)+.004])}return o},
  sun:()=>{const o: Stroke[]=[[arc(0,0,.30,0,6.2832,20),()=>.09],[arc(0,0,.09,0,6.2832,10),()=>.18]];for(let i=0;i<16;i++){const a=i*.3927,r=i%2?.66:.92,s=i%2?0:.05;o.push([[[Math.cos(a)*.40,Math.sin(a)*.40],[Math.cos(a+s)*.62,Math.sin(a+s)*.62],[Math.cos(a)*r,Math.sin(a)*r]],t=>.13*(1-t)+.004])}return o},
  boar:()=>{const o: Stroke[]=[[[[.92,-.10],[.74,-.02],[.56,.10],[.34,.14],[.02,.13],[-.32,.08],[-.60,.10],[-.76,.04]],t=>[.09,.17,.34,.58,.56,.46,.44,.12][Math.round(t*7)]],[[[.52,.34],[.60,.50]],t=>.12*(1-t)+.004],[[[.74,-.10],[.86,-.02],[.84,.12]],t=>.055*(1-t)+.004],[[[-.72,.18],[-.88,.24],[-.86,.38],[-.76,.34]],()=>.035]];
    for(const [x,y,u] of [[.36,-.02,.12],[.20,-.02,-.03],[-.42,-.02,.08],[-.60,.0,-.08]])o.push([[[x,y+.05],[x+u,-.30],[x+u*.4,-.52],[x+u*.4+.08,-.56]],t=>.21*(1-.72*t)]);for(let i=0;i<9;i++)o.push([[[.44-i*.10,.38+.05*Math.sin(i*.5)],[.38-i*.10,.60-.02*i]],t=>.055*(1-t)+.004]);o.push([[[-.86,-.62],[.86,-.62]],()=>.04]);return o}};
const emblem=(k: Kit,kind: Emblem,f: Spot,x: number,y: number,r: number,c: number,sway?: (u: number,v: number)=>number,aspect=1,lift=.016)=>{for(const [pts,w] of EMBLEMS[kind]())brush(k,(a,b)=>f(x+a*r*aspect,y-b*r),pts,w,c,sway&&((a,b)=>sway(x+a*r*aspect,y-b*r)),lift)};
export {emblem};

// A leaf-shaped spearhead over a turned socket.
export function finial(k: Kit,x: number,y: number,z: number,s=1){
  k.lathe([[0,0],[.030,0],[.034,.03],[.022,.05],[.040,.075],[.040,.095],[.020,.12],[.014,.17]].map(([r,h])=>[r*s,y+h*s]),gold,10);k.g.at(-1)!.translate(x,0,z);
  for(const [h,a] of [[.25,1],[.055,-1]])Kit.prototype.add.call(k,new T.ConeGeometry(1,1,4),{p:[x,y+(a>0?.215+h/2:.1875)*s,z],r:a>0?[0,0,0]:[Math.PI,0,0],s:[.052*s,h*s,.018*s],...gold})}
interface Pole{at: number[];tall: number;ry?: number}
// A vexillum. at: the foot of the pole; tall: height of the crossbar; w,h: size of the cloth; it faces +z turned by ry.
export function vexillum(k: Timber,{at:[x,y,z],tall,ry=0,w=1.1,h=1.2,c=RED,ink=GILT,mark='eagle',r=.035,pole=true,discs=0,gust=1,sun=.4}: Pole&{w?: number;h?: number;c?: number;ink?: number;mark?: Emblem|'';r?: number;pole?: boolean;discs?: number;gust?: number;sun?: number}){
  const C=Math.cos(ry),S=Math.sin(ry),at=(a: number,b: number,d: number)=>[x+a*C+d*S,y+tall+b,z+d*C-a*S],seed=Math.round((x*7+z*3+w*11)*10),ties=Math.max(4,Math.round(w*5));
  if(pole){k.bar([x,y-.4,z],[x,y+tall+.16,z],r,{...wood,r2:r*.72},9);finial(k,x,y+tall+.14,z,1.3*Math.min(1.25,w));
    for(let i=0;i<discs;i++){const q=at(0,-h-.34-i*.30,r);k.add(new T.CylinderGeometry(.12,.12,.02,LIGHT?8:18),{p:q,q:new T.Quaternion().setFromEuler(new T.Euler(1.5708,ry,0,'YXZ')),...gold});k.add(new T.SphereGeometry(.045,8,5),{p:at(0,-h-.34-i*.30,r+.012),...gold})}}
  const d=r+.03,l=-w/2-.12;k.bar(at(l,0,d),at(-l,0,d),.020+.004*w,{...wood,c:0x6b4a30},8);for(const e of[-1,1])k.ball(.040+.006*w,{p:at(e*(w/2+.13),0,d),...gold},9);
  if(!LIGHT&&pole)coil(k,[x,y+tall-.05,z],[x,y+tall+.05,z],r+.024,.010,4,{},8,3);
  // The cloth sags between its ties, hangs in folds that open downward, and its foot is worn uneven.
  const hung: Spot=(u,v)=>{const a=(u-.5)*w,g=.05*w,hang=.3+.7*v;return at(a*(1-.05*Math.sin(v*2.6))*(1+.015*Math.sin(v*17+u*9)),-.045-.028*Math.abs(Math.sin(u*Math.PI*ties))*(1-v)**2-v*h*(1+.018*Math.sin(u*8+seed)),d+hang*g*(Math.sin(u*11.2+seed+v*1.7)+.35*Math.sin(u*21+v*3))+.04*w*v*v)};
  const move=(u: number,v: number)=>.20*gust*w*Math.max(0,Math.min(1,v))**1.4*(.75+.5*Math.abs(u-.5)),base=hue(c),rim=hue(ink);
  const {f,sway}=weave(k,hung,LIGHT?10:18,LIGHT?8:14,(u,v,o)=>{const a=(u-.5)*w,b=v*h,n=noise(a*4+seed,b*4),e=Math.min(w/2-Math.abs(a),h-b);
    // Sun has taken the colour from the shoulders of the folds, and rain has drawn dirt to the foot.
    o.copy(base).multiplyScalar(.78+.38*n);o.lerp(hue(0xb98a66),sun*sstep(.45,.9,noise(a*1.7+3,b*1.2+seed)));o.lerp(hue(0x4b3320),.42*sstep(.80,1,v)*n+.18*sstep(.62,.9,noise(a*7,b*2.2+seed)));if(e<.02)o.multiplyScalar(.6)},move);
  // A gold border, a fringe of twisted threads, and a tie at each scallop
  const m=.075*Math.min(w,h),X=m/w,Y=m/h;
  brush(k,f,[...Array.from({length:11},(_,i)=>[X,Y*1.3+(1-Y*2.3)*i/10]),...Array.from({length:12},(_,i)=>[X+(1-2*X)*(i+1)/12,1-Y]),...Array.from({length:10},(_,i)=>[1-X,1-Y-(1-Y*2.3)*(i+1)/10])],()=>.022,ink,sway);
  const n=LIGHT?12:Math.round(w*46),P: number[]=[],M: number[]=[];for(let i=0;i<n;i++){const u=i/n,q=f(u,.995),s=f(u+.86/n,.995),e=f(u+.43/n+.004*(hash(i,seed)-.5),1),t=.075+.035*hash(i,seed+3)-(hash(i,seed+5)>.93?.06:0);P.push(...q,...s,e[0],e[1]-t*Math.sqrt(w),e[2]+.01);M.push(sway(u,1),sway(u,1),sway(u,1)*1.12)}
  for(const s of[1,-1]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(s>0?P:P.flatMap((_,i)=>i%9?[]:[...P.slice(i+3,i+6),...P.slice(i,i+3),...P.slice(i+6,i+9)]),3));g.computeVertexNormals();Kit.prototype.add.call(k,g as Geometry,{c:ink,m:0,ro:.8,w:.05});const A=k.g.at(-1)!.attributes.aMat.array;for(let i=0;i<M.length;i++)A[i*4+2]=-.5-Math.min(.49,M[i]/1.2)}
  if(!LIGHT)for(let i=0;i<=ties;i++)k.tor(.034+.004*w,.007,{p:at((i/ties-.5)*w*.97,-.01,d),r:[0,ry+1.5708,0],c:0x9d7c46,m:0,ro:.9,w:.11},8);
  if(mark)emblem(k,mark,f,.5,.47,.33*Math.min(1,h/w),ink,sway,h/w>1?1:h/w);
  // Cords with tassels, and a ribbon, from both ends of the bar
  for(const e of[-1,1]){const g=(s: number,q: number): Spot=>(u,v)=>at(e*(w/2+.09+s*.05*Math.sin(v*7)+(u-.5)*q),-.02-v*h*.62,d+.03*Math.sin(v*9+e));
    weave(k,g(1,.055),1,8,(_u,_v,o)=>o.copy(base).multiplyScalar(.8),(_u,v)=>.24*gust*w*v);
    if(!LIGHT){weave(k,g(-.4,.02),1,6,(_u,_v,o)=>o.copy(rim).multiplyScalar(.75),(_u,v)=>.12*gust*w*v);const t=at(e*(w/2+.09+.02*Math.sin(7)),-.02-h*.62,d+.03*Math.sin(9+e));Kit.prototype.add.call(k,new T.ConeGeometry(.034,.13,7),{p:[t[0],t[1]-.05,t[2]],c:ink,m:0,ro:.9,w:.05});const A=k.g.at(-1)!.attributes.aMat.array;for(let i=2;i<A.length;i+=4)A[i]=-.5-Math.min(.49,.12*gust*w/1.2)}}
}
// A long streamer from a pole at `at` (its top edge). It tapers to two frayed tails and flies with the wind.
export function pennant(k: Kit,[x,y,z]: number[],{l=2.4,w=.5,c=RED,band=CREAM,fork=true}: {l?: number;w?: number;c?: number;band?: number;fork?: boolean}={}){
  const a=hue(c),b=hue(band),s0=Math.round((x+z+l)*13),sway=(u: number)=>Math.min(.5,(.05+.16*l*u)*Math.min(1,u*5));
  for(const e of fork?[0,1]:[.5])weave(k,(u,v)=>{const W=w*(1-.80*u),split=fork?.10*w*sstep(.45,1,u)*(e?1:-1):0,q=fork?(e+v)/2:v,s=u*l*(1-.10*(u>.98&&v>.2&&v<.8?hash(v*20,s0):0)),n=.045*l*u*Math.sin(u*6.5+.8)+.015*Math.sin(u*19+q*2);
      return[x+s*DX-n*DZ,y-w/2+(.5-q)*W-split-.10*l*u*u+.02*Math.sin(u*14)*u,z+s*DZ+n*DX]},LIGHT?14:30,fork?2:4,(u,v,o)=>{const q=fork?(e+v)/2:v,n=noise(u*l*4,q*3+s0);o.copy(a);if(Math.abs(q-.5)<.13||u<.045)o.copy(b);o.multiplyScalar(.76+.4*n);o.lerp(hue(0x5a4632),.35*sstep(.7,1,u))},sway,.003);
}
// The raiders' standard: a bronze wolf's head on a pole, and a long sleeve behind it that fills with the wind.
export function draco(k: Timber,[x,y,z]: number[],{tall=3.4,l=2.6,c=0x2c2430,band=0x6b1512,s=1,pole=true}: {tall?: number;l?: number;c?: number;band?: number;s?: number;pole?: boolean}={}){
  const Y=y+tall,bronze={c:0x8d6a35,m:.8,ro:.42,w:.17},N=LIGHT?6:10,at=(d: number,r: number,h: number)=>[x+d*DX-r*DZ,Y+h,z+d*DZ+r*DX];
  if(pole){k.bar([x,y-.4,z],[x,Y-.05*s,z],.034,{...wood,c:0x3a2a1f,r2:.026},8);if(!LIGHT)coil(k,[x,Y-.30,z],[x,Y-.14,z],.040,.010,6,{c:0x5a1c16},8,3)}
  // The head: jaws open to the wind, ears laid back
  const R=[[-.30,.075,.13],[-.24,.125,.10],[-.10,.120,.05],[.02,.135,.04],[.12,.125,.02],[.20,.105,0]].map(([d,r,h])=>[d*s,r*s,h*s]),jaw=[[-.24,.05,-.13],[-.16,.07,-.10],[-.02,.085,-.05]].map(([d,r,h])=>[d*s,r*s,h*s]);
  const tube=(Q: number[][],flat: number)=>{const P: number[]=[],I: number[]=[];Q.forEach(([d,r,h])=>{for(let i=0;i<=N;i++){const t=i/N*6.2832;P.push(...at(d,Math.cos(t)*r,h+Math.sin(t)*r*flat))}});for(let j=0;j<Q.length-1;j++)for(let i=0;i<N;i++){const q=j*(N+1)+i;I.push(q,q+1,q+N+1,q+1,q+N+2,q+N+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g};
  k.add(tube(R,.9) as Geometry,bronze);k.add(tube(jaw,.45) as Geometry,bronze);
  for(const e of[-1,1]){k.bar(at(.02*s,e*.08*s,.13*s),at(.20*s,e*.13*s,.25*s),.040*s,{...bronze,r2:.004},5);k.ball(.022*s,{p:at(-.13*s,e*.085*s,.12*s),c:0xb8201a,m:0,ro:.3,w:.05},7);
    for(let i=0;i<4;i++){k.bar(at((-.28+i*.05)*s,e*(.055+i*.010)*s,.06*s),at((-.28+i*.05)*s,e*(.055+i*.010)*s,-.005*s),.012*s,{c:0xd8ccae,m:0,ro:.6,w:.05,r2:.001},4);k.bar(at((-.22+i*.05)*s,e*(.04+i*.010)*s,-.10*s),at((-.22+i*.05)*s,e*(.04+i*.010)*s,-.045*s),.011*s,{c:0xd8ccae,m:0,ro:.6,w:.05,r2:.001},4)}}
  const a=hue(c),b=hue(band),sway=(u: number)=>.34*s*Math.min(1,u*2.2)*(.45+.55*u);
  weave(k,(u,v)=>{const t=v*6.2832,r=s*(.125+.035*Math.sin(u*5.5)-.115*u*u)*(1+.05*Math.sin(u*46)),d=.16*s+u*l;return at(d,Math.cos(t)*r+.05*l*u*Math.sin(u*7),Math.sin(t)*r-.13*l*u*u)},LIGHT?12:24,LIGHT?5:8,(u,v,o)=>{o.copy(Math.abs((u*7)%1-.5)<.17||v>.2&&v<.3?b:a).multiplyScalar(.75+.45*noise(u*9,v*5));},sway,.002);
  for(let i=0;i<3;i++)weave(k,(u,v)=>at(.16*s+l*(.97+u*(.26+.06*i)),(i-1)*.05*(1+u)+.05*l*Math.sin(7),-.13*l*(1+u*.5)+(v-.5)*.06*(1-.6*u)+(i-1)*.03),LIGHT?3:6,1,(_u,_v,o)=>o.copy(i%2?a:b),()=>.38*s)
}
// A raw hide pegged over a wall, wet against fire arrows. It hangs from (x,y,z) down l, facing ry. lean: how far the wall is
// from upright.
export function hide(k: Timber,x: number,y: number,z: number,ry: number,w: number,l: number,s: number,lean=0){
  const C=Math.cos(ry),S=Math.sin(ry),cl=Math.cos(lean),sl=Math.sin(lean),f=(u: number,v: number)=>{const e=Math.abs(u*2-1),leg=sstep(.05,.22,v)*(1-sstep(.30,.48,v))+(v>.72?sstep(.72,.9,v)*(e>.45?1.15:-.1):0),a=(u-.5)*w*(.74+.30*leg+.07*(noise(v*7+s,u>.5?3:8)-.5)),
      b=v*l*(1-.20*(v>.8&&e<.4?1:0)-.05*noise(u*9,s)),d=.035+.05*noise(u*3+s,v*3)*sstep(0,.2,v)+.025*Math.sin(u*9+s)*v;const o=d*cl+b*sl;return[x+a*C+o*S,y-b*cl+d*sl,z+o*C-a*S]};
  k.add(sheet(f,LIGHT?6:16,LIGHT?6:14,true),{c:0xffffff,m:0,ro:.95,w:.13});const coat=[[0x7b4a2b,0xd9c9ab],[0x3a2a20,0xc9b592],[0x9a6a3e,0x4d3322]][s%3];
  paint(k,(c,a,b,d)=>{const n=noise(a*2.6+s*5+d*2.2,b*2.4+s);c.copy(hue(coat[0])).lerp(hue(coat[1]),sstep(.50,.58,n)).multiplyScalar(.66+.5*noise(a*13+d*11,b*5))});
  if(!LIGHT)for(const u of[.14,.5,.86]){const p=f(u,.02);k.bar([p[0]-S*.05,p[1],p[2]-C*.05],[p[0]+S*.06,p[1]+.02,p[2]+C*.06],.013,{c:0xb08c62,m:0,ro:.8,w:.16},5)}
}
// The large standards of each place. They stand behind what is defended or far to a side, never where you shoot.
interface Stand{x:number;z:number;tall:number;w:number;h:number;c:number;mark:Emblem;ink?:number;turn?:number;discs?:number}
const PLACES: Stand[]=SHIP?[
  {x:-28.5,z:-49.5,tall:5.8,w:1.9,h:2.3,c:RED,mark:'eagle',discs:2},{x:21.5,z:-48.5,tall:5.8,w:1.9,h:2.3,c:0x1f5563,mark:'sun'},
  {x:141,z:-60,tall:7.4,w:2.4,h:3,c:RED,mark:'wreath',turn:3.5},{x:124,z:-60.5,tall:6.4,w:1.9,h:2.4,c:0x1f5563,mark:'sun',turn:3.5}
]:GATES?[
  {x:-25,z:-49,tall:6,w:1.9,h:2.4,c:RED,mark:'boar',discs:2},{x:30.5,z:-51.5,tall:6,w:1.9,h:2.4,c:RED,mark:'wreath'},{x:4.4,z:-49.5,tall:4.6,w:1.3,h:1.6,c:OCHRE,ink:0x6b1512,mark:'sun'}
]:[
  {x:-24.5,z:-52,tall:5.8,w:1.9,h:2.3,c:RED,mark:'eagle',discs:2},{x:24.5,z:-53,tall:5.8,w:1.9,h:2.3,c:RED,mark:'wreath'}
];
export function raiseBanners(scene: T.Scene,height: Height){
  const k=new Timber();
  for(const o of PLACES){const y=height(o.x,o.z),n=k.g.length;vexillum(k,{at:[0,0,0],tall:o.tall,w:o.w,h:o.h,c:o.c,ink:o.ink,mark:o.mark,r:.055,discs:o.discs??0,ry:o.turn??Math.atan2(-o.x,-12-o.z)});
    // Stones packed round the foot, and two guy ropes
    for(let i=0;i<7;i++){const a=i*.9+o.x,r=.20+.05*hash(i,3);k.box(.22+.10*hash(i,1),.20,.20,{p:[Math.cos(a)*r,.03,Math.sin(a)*r],r:[.2*hash(i,4),-a,.2],c:GATES?0x8d8a80:SHIP?0xb8ad94:0xb08a63,m:0,ro:.95,w:.16,b:.05})}
    if(!LIGHT)for(const a of[.6,3.7]){const u=Math.cos(a)*1.5,v=Math.sin(a)*1.5,g=height(o.x+u,o.z+v)-y;cord(k,[[0,o.tall-o.h-.35,0],[u*.5,(o.tall-o.h)*.46,v*.5],[u,g+.05,v]],.012,{},8,4);k.bar([u*1.04,g-.2,v*1.04],[u*.96,g+.16,v*.96],.025,wood,6)}
    for(const g of k.g.slice(n))g.translate(o.x,y,o.z)}
  if(!k.g.length)return;
  const m=new T.Mesh(LIGHT?k.done():indexed(k.done()),hullMat());m.castShadow=m.receiveShadow=true;m.userData.sheer=true;scene.add(m)
}
