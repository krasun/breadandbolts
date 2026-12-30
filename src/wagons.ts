import * as T from 'three';
import {V,Kit,rnd,noise,clamp,sstep} from './core.ts';
import {LIGHT} from './light.ts';
import {net,sdf} from './human.ts';
import {roundedBox} from './fast.ts';
import {GATES} from './place.ts';
import type {Geometry, PartOptions, Surface, Vec, XYZ, XZ} from './types.ts';
const {ell,cone,sm}=sdf,WOOD=0x7a5334,DARK=0x4a3222,IRON=0x4b4744,LINEN=0xd9c8a5,CLAY=0xb0603a,ROPE=0xa58d68;
export const RIG: {lines:[XZ,XZ,number][];arms:[number,number,number,number][]}={lines:[[[-8.6,-5.2],[-2.4,-6.6],4.5],[[3.3,-6.6],[10,-5.0],5.6]],arms:GATES?[[-13.2,-3.9,8.2,1],[15.4,-3.6,8.6,-1]]:[[-10.6,2.4,8.2,1],[11.6,.6,8.6,-1]]};

// ---- timber, rope and cloth ----
// Own generator: the shared rnd() drives the game, so looks must not draw from it.
let seed=11;export const grain=(s?: number)=>{if(s)seed=s;return seed};const lot=(a=1,b=0)=>{seed=seed*48271%2147483647;return b+(a-b)*seed/2147483647};
const Y=V(0,1,0),X=V(1,0,0),qt=new T.Quaternion(),et=new T.Euler(),vt=V(),va=V(),v1=V(),v2=V();
// Write the fibre direction and the heart of the log into the last piece, packed in 24 bits
// of the emissive slot (see hullMat). The code is exact in a float32.
export function mark<K extends Kit>(k: K,axis: T.Vector3,heart: T.Vector3){
  const a=va.copy(axis).normalize();if(a.y<0)a.negate();
  const s=Math.abs(a.x)+Math.abs(a.y)+Math.abs(a.z),i=Math.round(((a.x+a.z)/s+1)*31),j=Math.round(((a.x-a.z)/s+1)*31);
  const p=i/31-1,q=j/31-1,x=(p+q)/2,z=(p-q)/2;a.set(x,1-Math.abs(x)-Math.abs(z),z).normalize();
  v1.crossVectors(a,Math.abs(a.y)<.9?Y:X).normalize();v2.crossVectors(a,v1);
  const cell=(v: number)=>((Math.round(v/.02)%64)+64)%64,code=-1-((i*64+j)*4096+cell(v1.dot(heart))*64+cell(v2.dot(heart)));
  const m=k.g.at(-1)!.attributes.aMat;for(let n=2;n<m.array.length;n+=4)m.array[n]=code;
  return k
}
// A Kit that knows how each timber was sawn: the grain runs along its longest side, and
// planks are cut beside the heart so that their faces show the arched figure.
export class Timber extends Kit{
  add(g: Geometry,o: PartOptions={}): this{
    const w=o.w??(o.m===0?.16:.6),c=new T.Color(o.c??0x777777),wood=!o.m&&w>.145&&w<.171&&c.r<.36;let ax: Vec | undefined,heart: Vec | undefined;
    if(wood||w===.115||w===.11||w===.09){
      g.computeBoundingBox();const b=g.boundingBox,d=b!.getSize(V()).toArray(),q=o.q||qt.setFromEuler(et.set(...(o.r||[0,0,0]) as XYZ));
      const i=d.indexOf(Math.max(...d)),t=d.indexOf(Math.min(...d)),e=V();ax=V().setComponent(i,1).applyQuaternion(q);
      b!.getCenter(e);const flat=d[t]<.5*d[3-i-t];e.setComponent(t,e.getComponent(t)+(flat?lot(.05,.02):d[t]*lot(.25,-.25))*(flat&&lot()<.5?-1:1));if(t!==i)e.setComponent(3-i-t,e.getComponent(3-i-t)+d[3-i-t]*lot(.35,-.35));
      heart=e.applyQuaternion(q).add(V(...o.p||[0,0,0]));if(o.axis)ax=V(...o.axis)
    }
    // The rounded arrises of a squared piece catch the wear.
    const N=g.type=='RoundedBoxGeometry'&&w===.16&&ax?g.attributes.normal.array.slice():0;
    super.add(g,{...o,w});if(N){const m=this.g.at(-1)!.attributes.aMat.array;for(let i=0,j=3;j<m.length;i+=3,j+=4)m[j]+=.008*Math.min(1,(1-Math.max(Math.abs(N[i]),Math.abs(N[i+1]),Math.abs(N[i+2])))*4)}
    return ax?mark(this,ax,heart!):this
  }
}
// Converted colours, kept because the painters ask for them at every vertex
const hues=new Map<number,T.Color>();export const hue=(c: number)=>hues.get(c)??hues.set(c,new T.Color(c)).get(c)!;
// Colour the last piece by position: f(colour, x, y, z)
export function paint<K extends Kit>(k: K,f: (c: T.Color,x: number,y: number,z: number)=>unknown){const g=k.g.at(-1),p=g!.attributes.position,c=g!.attributes.color,o=new T.Color();for(let i=0;i<p.count;i++){o.fromBufferAttribute(c,i);f(o,p.getX(i),p.getY(i),p.getZ(i));c.setXYZ(i,o.r,o.g,o.b)}return k}
// Let the last piece move in the wind by f(x, y, z) metres (see hullMat)
export function sway<K extends Kit>(k: K,f: (x: number,y: number,z: number)=>number){const g=k.g.at(-1),p=g!.attributes.position,m=g!.attributes.aMat.array;for(let i=0;i<p.count;i++)m[i*4+2]=-Math.min(.45,f(p.getX(i),p.getY(i),p.getZ(i))/.4);return k}
const surf=(P: number[],N: null | number[],I: number[])=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));if(N)g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setIndex(I);if(!N)g.computeVertexNormals();return g};
// Grid of points from f(u,v), both 0..1. Winding follows du x dv.
export const sheet=(f: Surface,nu: number,nv: number,flip?: boolean)=>{if(LIGHT){nu=Math.max(2,Math.ceil(nu/3));nv=Math.max(2,Math.ceil(nv/3))}const P=[],I=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)P.push(...f(i/nu,j/nv));for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;flip?I.push(a,c,b,b,c,d):I.push(a,b,c,b,d,c)}return surf(P,null,I)};
// Rope wound round the line a-b at radius R. rad and seg set its cost.
export function coil(k: Kit,a: number[],b: number[],R: number,r: number,n: number,o: PartOptions={},seg=9,rad=4){if(LIGHT){n=Math.min(n,2);seg=Math.min(seg,6);rad=3}
  const A=V(...a),D=V(...b).sub(A),L=D.length();D.divideScalar(L);const s=V().crossVectors(D,Math.abs(D.y)<.9?Y:X).normalize(),t=V().crossVectors(D,s),P=[],N=[],I=[],m=Math.ceil(n*seg),c=V(),q=V(),f=lot(6.28);
  for(let i=0;i<=m;i++){const an=i/seg*6.2832+f,l=L*i/m,out=vt.copy(s).multiplyScalar(Math.cos(an)).addScaledVector(t,Math.sin(an));c.copy(A).addScaledVector(D,l).addScaledVector(out,R);
    for(let j=0;j<rad;j++){const h=j/rad*6.2832+.785;q.copy(out).multiplyScalar(Math.cos(h)).addScaledVector(D,Math.sin(h));N.push(q.x,q.y,q.z);P.push(c.x+q.x*r,c.y+q.y*r,c.z+q.z*r)}}
  for(let i=0;i<m;i++)for(let j=0;j<rad;j++){const a=i*rad+j,b=i*rad+(j+1)%rad;I.push(a,a+rad,b,b,a+rad,b+rad)}
  Kit.prototype.add.call(k,surf(P,N,I),{c:ROPE,m:0,ro:1,w:.11,...o});return mark(k,D,A)
}
// Rope through points. The strands follow the straight line from end to end.
export const cord=(k: Kit,pts: number[][],r: number,o: PartOptions={},n=pts.length*4,rad=5)=>{if(LIGHT){n=Math.min(n,pts.length*2);rad=3}Kit.prototype.add.call(k,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),n,r,rad),{c:ROPE,m:0,ro:1,w:.115,...o});return mark(k,vt.set(...pts.at(-1) as XYZ).sub(V(...pts[0])),V())};
// Forged nail head on a face with normal n
// with a run of rust below it.
export const nail=(k: Kit,p: number[],n: number[],r=.015)=>{if(LIGHT)return k;const[a,b,c]=n;if(Math.abs(b)<.7&&r>.0125){const l=Math.hypot(a,c),x=c/l*r*.42,z=-a/l*r*.42,y=-r*(2.5+4*lot()),f=-b/l/l*y,e=.0025;
    Kit.prototype.add.call(k,surf([p[0]-x+a*e,p[1],p[2]-z+c*e,p[0]+a*(e+f)+x*.3,p[1]+y,p[2]+c*(e+f)+z*.3,p[0]+x+a*e,p[1],p[2]+z+c*e],null,[0,1,2]),{c:0x452c1b,m:0,ro:1,w:0})}
  return k.add(new T.SphereGeometry(r,5,2,0,6.2832,0,1.5),{p,q:new T.Quaternion().setFromUnitVectors(Y,V(...n).normalize()),s:[1,.6,1],c:IRON,m:.7,ro:.6,w:.6})};
// Part of a wheel rim: section between radii r0 and r1, width w, chamfered, turning about x
function rim(r0: number,r1: number,w: number,a0: number,a1: number,n: number,ch=.008){
  const S=[[r1,-w+ch],[r1,w-ch],[r1-ch,w],[r0+ch,w],[r0,w-ch],[r0,-w+ch],[r0+ch,-w],[r1-ch,-w]],P=[],N=[],I=[];
  S.forEach(([ra,xa],i)=>{const [rb,xb]=S[(i+1)%8],l=Math.hypot(rb-ra,xb-xa),nr=(xb-xa)/l,nx=-(rb-ra)/l;
    for(let j=0;j<=n;j++){const t=a0+(a1-a0)*j/n,c=Math.cos(t),s=Math.sin(t),q=P.length/3;P.push(xa,c*ra,s*ra,xb,c*rb,s*rb);N.push(nx,nr*c,nr*s,nx,nr*c,nr*s);if(j<n)I.push(q,q+2,q+1,q+1,q+2,q+3)}});
  for(const[t,e]of[[a0,-1],[a1,1]]){const c=Math.cos(t),s=Math.sin(t),q=P.length/3;for(const[r,x]of S){P.push(x,c*r,s*r);N.push(0,-s*e,c*e)}for(let i=1;i<7;i++)e>0?I.push(q,q+i,q+i+1):I.push(q,q+i+1,q+i)}
  return surf(P,N,I)}
// Spoked wheel turning about x: bent felloes under an iron tyre, turned nave with bands.
export function wheel(k: Kit,x: number,y: number,z: number,{R=.62,w=.05,n=10,fel=5,c=DARK,hub=.13,bronze}: {R?:number;w?:number;n?:number;fel?:number;c?:number;hub?:number;bronze?:PartOptions}={}){
  const f=lot(6.28),p=[x,y,z],iron={c:IRON,m:.65,ro:.55,w:.6};
  for(let i=0;i<fel;i++){const a=f+i/fel*6.2832,b=f+(i+1)/fel*6.2832-.0015,m=(a+b)/2;k.add(rim(R-.055,R+.04,w,a,b,Math.ceil(30/fel)),{p,c:[c,0x553a27,0x43301f][i%3],m:0,ro:.9,w:.16,axis:[0,-Math.sin(m),Math.cos(m)]});for(const s of[-1,1])nail(k,[x+s*w,y+Math.cos(b)*(R-.01),z+Math.sin(b)*(R-.01)],[s,0,0],.012)}
  k.add(rim(R+.038,R+.055,w+.004,0,6.2832,40,.004),{p,...iron});
  // The road keeps the tread bright.
  paint(k,(o,a,b: number,d: number)=>{if(Math.hypot(b-y,d-z)>R+.052)o.setRGB(.30,.27,.235)});
  for(let i=0;i<n;i++){const a=f+.16+i/n*6.2832,c=Math.cos(a),s=Math.sin(a);k.bar([x,y+c*hub*.8,z+s*hub*.8],[x,y+c*(R-.04),z+s*(R-.04)],.030,{c:WOOD,m:0,w:.16,r2:.022},7)}
  k.add(new T.LatheGeometry([[0,-.17],[.055,-.17],[.075,-.155],[hub*.8,-.10],[hub,-.06],[hub,.06],[hub*.8,.10],[.075,.155],[.055,.17],[0,.17]].map(a=>new T.Vector2(...a)),14),{p,r:[0,0,1.5708],c:0x664429,m:0,w:.16,axis:[1,0,0]});
  for(const e of[-.082,.082])k.add(rim(hub*.8,hub*.98,.013,0,6.2832,14,.003),{p:[x+e,y,z],...iron,...bronze});
  const e=Math.sign(x)||1;k.cyl(.036,.036,.42,{p,r:[0,0,1.5708],...iron},8);k.box(.02,.13,.022,{p:[x+e*.195,y,z],r:[.2,0,0],...iron})}

export const amphora=(k: Kit,x: number,y: number,z: number,s=1,r=[0,0,0],c=CLAY)=>{const q=new T.Quaternion().setFromEuler(new T.Euler(...r)),up=V(0,1,0).applyQuaternion(q),o={p:[x,y,z],q,c,m:0,ro:.85,w:.135},put=(g: T.LatheGeometry | T.TubeGeometry)=>{Kit.prototype.add.call(k,g,o);mark(k,up,V(x,y,z))};
  put(new T.LatheGeometry([[0,0],[.028,.004],[.04,.03],[.062,.10],[.10,.20],[.15,.33],[.178,.45],[.188,.56],[.176,.655],[.14,.73],[.088,.785],[.062,.82],[.055,.87],[.054,.915],[.074,.93],[.078,.952],[.070,.966],[.052,.962],[.045,.93]].map(a=>new T.Vector2(a[0]*s,a[1]*s)),20));
  // Strap handles from neck to shoulder, and a pitch-sealed stopper
  for(const e of[-1,1])put(new T.TubeGeometry(new T.CatmullRomCurve3([[.05,.905],[.10,.912],[.142,.875],[.146,.79],[.128,.715]].map(a=>V(e*a[0]*s,a[1]*s,0))),9,.0165*s,6));
  Kit.prototype.add.call(k,new T.SphereGeometry(.05*s,9,4,0,6.2832,0,1.5),{p:V(0,.935*s,0).applyQuaternion(q).add(V(x,y,z)).toArray(),q,s:[1,.7,1],c:0x3a281c,m:0,ro:.8,w:.14})};

// ---- wagons ----
const HOOP=[-1.9,-1.08,-.26,.56,1.38];
// Linen drawn over five hoops, slack between them, laced down at the hem and gathered at
// both ends. a: angle from the crown, z: along the wagon. Below the side it hangs straight.
function hood(a: number,z: number,lift=0){
  let s=0,near=9;for(const h of HOOP)near=Math.min(near,Math.abs(z-h));
  if(z>HOOP[0]&&z<HOOP[4])s=Math.pow(Math.sin(Math.min(1,near/.41)*1.5708),1.4);
  const b=Math.abs(a),e=Math.sign(a),low=sstep(.9,1.7,b),end=Math.max(sstep(1.44,1.95,z),sstep(-1.96,-2.55,z)),shut=z<0?.42:.20;
  // Folds fan out from each lacing point, and the gathers deepen toward the drawstring.
  let r=1.045+lift-s*(.050+.060*Math.max(0,Math.cos(a)))-.016*low*s+.062*low+.012*low*Math.sin(z*19+e*2)*s;
  r+=.012*(noise(a*3.1+7,z*4.3)-.5)+.010*Math.sin(a*5+z*9+3*noise(z*2,a*2))*s*(1-low)+.026*end*Math.sin(a*23);
  r*=1-shut*end;const t=Math.min(b,1.5708),over=b-t,hem=over*(1.02+.22*s);
  return[e*Math.sin(t)*r,1.6+Math.cos(t)*r-hem,z]}
function cover(k: Kit){
  const A=1.80,Z0=-2.42,Z1=1.88,at=(u: number,v: number,l: number)=>hood((u*2-1)*A,Z0+v*(Z1-Z0),l),cloth={c:LINEN,m:0,ro:1,w:.122};
  // The sun has bleached the crown. Dust climbs from the hem and stops at a tide line,
  // and the cloth is rubbed grey where it lies over a hoop.
  const dirt=(c: T.Color,x: number,y: number,z: number)=>{let near=9;for(const h of HOOP)near=Math.min(near,Math.abs(z-h));
    const up=sstep(1.7,2.55,y),q=y-1.22-.20*noise(z*2.1,x+9)-.07*noise(z*9,3),old=sstep(.55,.85,noise(z*1.7+4,x*1.5+y*2));
    c.lerp(hue(0xf3e8d2),.75*up);c.lerp(hue(0xb58c5c),.62*sstep(.16,-.08,q));c.lerp(hue(0x9c7f58),.30*Math.exp(-(((q-.15)/.035)**2)));
    c.lerp(hue(0xa89a80),.30*Math.exp(-((near/.04)**2))+.22*old*(1-up));c.multiplyScalar(1.04-.10*noise(z*3,y*3))};
  k.add(sheet((u: number,v: number)=>at(u,v,0),46,64,true),cloth);paint(k,dirt);
  k.add(sheet((u: number,v: number)=>at(u,v,-.016),30,34),{...cloth,c:0xb59a6c,w:.121});
  for(const z of HOOP){const pts=[];for(let i=0;i<=16;i++){const a=(i/16-.5)*Math.PI;pts.push([Math.sin(a)*.975,1.6+Math.cos(a)*.985,z])}k.tube(pts,.022,{c:WOOD,m:0,w:.16},20)}
  // Felled seams between the widths of cloth, and a hem rolled over a cord
  const line=(f: (t: number) => number[],n: number,r: number,o?: PartOptions)=>{const pts=[];for(let i=0;i<=n;i++)pts.push(f(i/n));cord(k,pts,r,o,n*2,4)};
  for(const z of[-1.47,-.66,.17,.98])line((t: number)=>hood((t*2-1)*A,z,.001),18,.0062,{...cloth,c:0xb39d75});
  for(const e of[0,1])line((t: number)=>at(e,t*.80+.105,0),30,.012);
  for(const e of[.012,.988])line((t: number)=>at(t,e,.012),40,.011);
  // Two patches, stitched on
  for(const[a,z,w,h,c]of[[.85,-.72,.17,.21,0xb99a6b],[-.62,.75,.15,.17,0xc7ab84],[-1.1,-1.42,.14,.14,0xa98d66]]){const f=(u: number,v: number,l=.007)=>hood(a+(u-.5)*w*2+.03*(v-.5),z+(v-.5)*h*2,l);k.add(sheet((u: number,v: number)=>f(u,v),5,6,true),{...cloth,c});for(let i=0;i<18;i++){const t=i/4.5%1,s=i/4.5|0,q=[[t,0],[1,t],[1-t,1],[0,1-t]][s],n=[[0,.05],[-.05,0],[0,-.05],[.05,0]][s];k.bar(f(...q as XZ,.010),f(q[0]+n[0],q[1]+n[1],.012),.0035,{c:0x6d5539,m:0,w:.1},4)}}
  // Lacing from the hem to pegs on the side rail
  for(const s of[-1,1])for(const z of[...HOOP,-1.5,-.66,.15,.97]){const h=hood(s*1.74,z,.012);cord(k,[h,[s*1.075,h[1]-.10,z+.015],[s*1.045,1.20,z+.03]],.0085,{},6,4);k.bar([s*.95,1.20,z+.03],[s*1.07,1.21,z+.03],.014,{c:WOOD,m:0,w:.16},6)}}
// Sawn salt: no two corners are alike, and some have broken off
export const block=(k: Kit,w: number,h: number,d: number,o: { p: number[]; r: number[]; c: number; })=>{const g=roundedBox(w,h,d,2,Math.min(w,h,d)*.11),q=g.attributes.position,cut=Array.from({length:8},()=>lot()<.4?lot(.34,.12):0),c=V();
  for(let i=0;i<q.count;i++){c.fromBufferAttribute(q,i);const n=cut[+(c.x>0)+2*+(c.y>0)+4*+(c.z>0)],e=(Math.abs(c.x)/w+Math.abs(c.y)/h+Math.abs(c.z)/d)*2-(3-n*2.2),j=.010*(noise(c.x*9+w*50,c.z*9+c.y*7)-.5);
    if(n&&e>0)c.addScaledVector(v1.set(Math.sign(c.x)*w,Math.sign(c.y)*h,Math.sign(c.z)*d),-e/6);q.setXYZ(i,c.x+j,c.y+j,c.z-j)}
  g.computeVertexNormals();return Kit.prototype.add.call(k,g,{m:0,ro:.42,w:.1,...o})};
const sack=(()=>{let g;return()=>(g??=net((x: number,y,z: number)=>{const c=Math.min(1,(Math.abs(x)/.40)**3),e=Math.min(1,(Math.abs(z)/.31)**4),n=noise(x*7+3,z*7+9);
    return ell(x,y,z,0,0,0,.40,.205*(1-.35*c)*(1-.2*e),.30)-.022*n-.010*Math.sin(Math.atan2(z,Math.abs(x)-.42)*13)*sstep(.12,.34,Math.abs(x))},[-.46,-.27,-.36],[.46,.27,.36],.040)).clone()})();
// four-wheeled wagon; style 0 linen hood, 1 amphora rack, 2 grain sacks and chests
function wagon(k: Kit,style: number){
  const iron={c:IRON,m:.65,ro:.55,w:.6},R=style==1?.56:.62;
  for(const s of[-1,1])for(const z of[-1.25,1.25])wheel(k,s*.98,.66,z,{R});
  for(const z of[-1.25,1.25]){k.box(1.62,.13,.13,{p:[0,.68,z],c:DARK,m:0,w:.16,b:.015});k.box(1.5,.12,.15,{p:[0,.89,z],c:0x5d4029,m:0,w:.16,b:.015});for(const s of[-1,1]){k.box(.05,.40,.16,{p:[s*.62,.80,z],...iron,b:.008});coil(k,[s*.40,.70,z],[s*.52,.70,z],.105,.014,4)}}
  k.box(.12,.11,3.3,{p:[0,.79,0],c:0x5d4029,m:0,w:.16,b:.015});
  for(let i=0;i<8;i++)k.box(.200,.06,4+lot(.08,-.04),{p:[-.72+i*.206,1.0+lot(.004,-.004),0],c:[WOOD,0x86603d,0x6b482d][i%3],m:0,ro:.9,w:.16,b:.008});
  for(const z of[-1.7,-.4,.4,1.7])k.box(1.7,.07,.09,{p:[0,.94,z],c:DARK,m:0,w:.16,b:.01});
  for(const s of[-1,1]){const lean=(y: number)=>s*(.86+(y-1.14)*.158);
    for(let j=0;j<3;j++){k.box(.045,.165,4.05+lot(.09,-.05),{p:[s*(.86+j*.03),1.14+j*.19,lot(.02,-.02)],r:[lot(.004,-.004),0,s*-.13],c:[WOOD,0x86603d,0x70502f][j],m:0,ro:.9,w:.16,b:.008});
      for(let i=0;i<5;i++)for(const q of[-.05,.05])nail(k,[s*(.905+j*.03+.002),1.14+j*.19+q*.8,-1.9+i*.95+(i<4?.065:-.065)],[s,.13,0])}
    for(let i=0;i<5;i++){const z=-1.9+i*.95;k.box(.07,style?.78:.62,.08,{p:[s*(style?.95:.94),style?1.27:1.19,z],r:[0,0,s*-.13],c:DARK,m:0,w:.16,b:.012});k.box(.012,.05,.10,{p:[lean(1.02)+s*.092,1.02,z],r:[0,0,s*-.13],...iron,b:.003});
      if(style)coil(k,[lean(1.56)+s*.05,1.53,z],[lean(1.62)+s*.05,1.61,z],.068,.011,3.4)}
    // Drawbar hounds, bolted to the front axle
    k.bar([s*.45,.85,1.25],[s*.10,.82,4.4],.055,{c:WOOD,m:0,w:.16,r2:.042},8);
    if(style){k.bar([s*1.01,1.66,-2.05],[s*1.01,1.66,2.05],.030,{c:0x6b482d,m:0,w:.16},7)}}
  coil(k,[0,.82,4.02],[0,.82,4.28],.115,.016,7);
  for(const z of[-2,2]){for(let j=0;j<2;j++)k.box(1.70,.20,.045,{p:[0,1.12+j*.21,z],c:[0x86603d,0x75512f][j],m:0,w:.16,b:.008});for(const s of[-.55,.55]){k.box(.09,.46,.03,{p:[s,1.22,z+Math.sign(z)*.035],c:DARK,m:0,w:.16,b:.008});for(const y of[1.08,1.16,1.29,1.37])nail(k,[s,y,z+Math.sign(z)*.05],[0,0,z])}for(const s of[-1,1])k.box(.012,.44,.12,{p:[s*.895,1.22,z-Math.sign(z)*.05],r:[0,0,s*-.13],...iron,b:.003})}
  // Water bucket under the tail and a spare coil of rope on the side
  k.add(new T.CylinderGeometry(.15,.12,.27,14,1,true),{p:[.38,.52,-2.02],c:0x6d4a2d,m:0,w:.16,axis:[0,1,0]});k.add(new T.CircleGeometry(.146,14),{p:[.38,.62,-2.02],r:[-1.5708,0,0],c:0x1c1712,m:0,ro:.2,w:0});for(const y of[.43,.60])k.cyl(.143+(y-.43)*.09,.139+(y-.43)*.09,.022,{p:[.38,y,-2.02],...iron,open:true},14);cord(k,[[.24,.64,-2.02],[.30,.86,-2.02],[.38,.96,-2.02],[.46,.86,-2.02],[.52,.64,-2.02]],.009);
  for(let i=0;i<4;i++)k.add(new T.TorusGeometry(.15+lot(.03,-.02),.015,5,20),{p:[(style==1?-1:1)*(1.035+i%2*.024),1.30-(i>1?.02:0),.47+lot(.02,-.02)],r:[0,1.5708,lot(3)],s:[1,1.25,1],c:ROPE,m:0,ro:1,w:.11,axis:[1,0,0]});
  k.box(1.5,.07,.36,{p:[0,1.62,1.75],c:WOOD,m:0,w:.16,b:.012});
  if(style==0){cover(k);k.box(1.4,.05,.10,{p:[0,1.60,-1.98],c:DARK,m:0,w:.16})}
  if(style==1){for(let i=0;i<4;i++)for(let j=0;j<8;j++)amphora(k,-.6+i*.4,1.03,-1.7+j*.45,1.05,[rnd(-.07,.07),rnd(6),rnd(-.07,.07)],[CLAY,0xc07a4c,0x9b5232][(i+j)%3]);
    // Straw packing, and ropes across the load
    for(let i=0;i<120;i++){const x=lot(.8,-.8),z=lot(1.85,-1.85),a=lot(3.14),l=lot(.24,.1);k.bar([x-Math.cos(a)*l,1.13+lot(.16),z-Math.sin(a)*l],[x+Math.cos(a)*l,1.13+lot(.16),z+Math.sin(a)*l],.006,{c:[0xb59a5e,0xa3874c,0xc9b07a][i%3],m:0,ro:1,w:.09},3)}
    for(let i=0;i<4;i++){const z=-1.47+i*.9;cord(k,[[-.99,1.66,z],[-.6,1.87,z+.02],[0,1.83,z-.02],[.6,1.87,z+.01],[.99,1.66,z]],.013,{},16)}for(const x of[-.2,.2])cord(k,[[x,1.86,-1.95],[x+.03,1.88,-.6],[x-.02,1.86,.5],[x,1.84,1.72]],.013,{},16)}
  if(style==2){for(let i=0;i<9;i++){const a=rnd(-.2,.2),p=[-.45+(i%3)*.45,1.22+(i>5?.33:0),-1.45+(i%6/3|0)*.62+(i>5?.3:0)],t=i>5?lot(.12,-.12):0;k.add(sack(),{p,r:[t,a,t],c:[0xb89b6a,0xa5855a,0xc6ab7c][i%3],m:0,ro:1,w:.12});paint(k,(c,x: number,y: number,z: number)=>c.multiplyScalar(.78+.34*noise(x*6+i,z*6+y*5)-.25*sstep(.02,-.16,y-p[1])));
      // Whipped seam along the mouth of the sack
      const s=Math.cos(a),n=Math.sin(a),e=i%2?.385:-.385;cord(k,[-.17,-.08,0,.08,.17].map((z,j)=>[p[0]+e*s+z*n,p[1]+.05-.012*(j-2)**2,p[2]-e*n+z*s]),.012,{},8,4)}
    for(let i=0;i<9;i++)block(k,.455,.285,.37,{p:[-.5+(i%3)*.5,1.2+(i/3|0)*.29,1.45],r:[0,rnd(-.08,.08),0],c:[0xf0ebe3,0xe6d8ca,0xf2e6de][i%3]});
    for(const x of[-.5,0,.5])cord(k,[[x-.03,1.05,1.26],[x-.03,1.93,1.26],[x-.02,1.935,1.64],[x-.03,1.05,1.65]],.010,{},14,4);
    // Coopered chest with a coved lid, straps and hasp
    for(let j=0;j<3;j++)for(const e of[-1,1])k.box(1.1,.145,.05,{p:[0,1.12+j*.15,.75+e*.325],c:[0x6b3f2a,0x774a30,0x633a26][j],m:0,w:.16,b:.008});for(const e of[-1,1])k.box(.05,.44,.62,{p:[e*.525,1.27,.75],c:0x6b3f2a,m:0,w:.16,b:.008});
    for(let j=0;j<6;j++){const t=(j-2.5)*.42;k.box(1.14,.045,.155,{p:[0,1.44+Math.cos(t)*.21-.0,.75+Math.sin(t)*.36],r:[t*.75,0,0],c:[0x774a30,0x6b3f2a][j%2],m:0,w:.16,b:.01})}
    for(const x of[-.35,.35]){for(const e of[-1,1])k.box(.06,.46,.014,{p:[x,1.27,.75+e*.357],...iron,b:.004});for(let j=0;j<6;j++){const t=(j-2.5)*.42;k.box(.06,.014,.165,{p:[x,1.465+Math.cos(t)*.212,.75+Math.sin(t)*.375],r:[t*.75,0,0],...iron,b:.004})}for(const y of[1.12,1.27,1.42])nail(k,[x,y,1.116],[0,0,1])}
    k.box(.11,.15,.03,{p:[0,1.42,1.112],c:0xb08a42,m:.85,ro:.4,w:.3,b:.006})}
}

// ---- oxen ----
// One body for both, in body and head halves so the head can have finer cells.
let G: Geometry[] | undefined,flesh: (x: number, y: number, z: number) => number;const hide=()=>G??=(()=>{const D=flesh=(x: number,y: number,z: number)=>{const X=Math.abs(x);let d;
    // Each part is worked out only where it can reach the surface
    if(z<1.02){d=9;if(y>.52){
      d=ell(x,y,z,0,1.11,-.10,.350,.385,.88);                                  // barrel
      d=sm(d,ell(x,y,z,0,.98,-.02,.385,.31,.48),.14);                          // paunch
      d=sm(d,ell(x,y,z,0,.98,.52,.205,.31,.30),.12);                           // brisket
      d=sm(d,cone(x,y,z,[0,1.415,-.96],[0,1.43,.20],.050,.070),.13);           // spine
      d=sm(d,ell(x,y,z,0,1.50,.30,.105,.185,.235),.11);                        // hump
      d=sm(d,cone(X,y,z,[.135,1.44,.33],[.225,1.02,.60],.090,.110),.055);      // shoulder blade down to its point
      d=sm(d,cone(X,y,z,[.205,1.42,.37],[.295,1.13,.52],.020,.024),.05);       // ridge of the blade
      d=sm(d,ell(X,y,z,.235,1.03,.42,.092,.17,.15),.045);                      // triceps
      d=sm(d,cone(X,y,z,[.225,1.365,-.60],[.095,1.325,-.955],.050,.034),.11);   // hook bone to pin bone
      d=sm(d,ell(X,y,z,.190,1.10,-.78,.160,.34,.25),.07);                      // haunch
      d=sm(d,cone(X,y,z,[.175,1.16,-.93],[.225,.84,-.84],.095,.085),.05);     // ham, set off by a crease
      d=sm(d,cone(X,y,z,[.240,.92,-.60],[.300,1.00,-.28],.075,.030),.08);      // stifle and the fold to the flank
      }
      if(y<1.12){if(z>.1){
      d=sm(d,cone(X,y,z,[.225,.94,.52],[.212,.55,.550],.112,.062),.06);d=sm(d,ell(X,y,z,.212,.505,.565,.060,.074,.066),.025);
      d=sm(d,cone(X,y,z,[.212,.47,.55],[.212,.18,.545],.043,.038),.025);d=sm(d,cone(X,y,z,[.212,.48,.505],[.212,.17,.500],.024,.026),.018);d=sm(d,cone(X,y,z,[.212,.150,.545],[.212,.085,.575],.050,.050),.022);
      }else if(z<-.3){
      d=sm(d,cone(X,y,z,[.225,.88,-.72],[.205,.60,-.925],.128,.056),.06);d=sm(d,cone(X,y,z,[.215,.84,-.93],[.205,.615,-1.00],.040,.026),.030);d=sm(d,ell(X,y,z,.205,.545,-.950,.050,.085,.066),.025);
      d=sm(d,cone(X,y,z,[.205,.50,-.945],[.212,.18,-.885],.046,.039),.025);d=sm(d,cone(X,y,z,[.205,.56,-.995],[.212,.17,-.925],.024,.026),.018);d=sm(d,cone(X,y,z,[.212,.150,-.885],[.212,.085,-.855],.050,.050),.022);}}
      if(y>.9)d=-sm(-d,ell(X,y,z,.375,1.235,-.42,.075,.125,.135),.085);                // hollow of the flank
      if(X>.18&&z>-.42&&z<.36&&y>.80)d-=.0060*Math.max(-.5,Math.sin((z+.30*(y-1.1))*42))*sstep(.20,.30,X)*sstep(.36,.20,z)*sstep(-.42,-.24,z)*sstep(.80,.98,y)*sstep(1.42,1.28,y);  // ribs
    }else d=9;
    if(z>.15&&y>.6)d=sm(d,cone(x,y,z,[0,1.27,.60],[0,1.325,1.12],.205,.135),.10);             // neck
    if(z>.45&&z<1.3)d=sm(d,ell(x+.016*Math.sin(z*17+y*5),y,z,0,1.02,.82,.026,.205,.33),.085);  // dewlap
    if(z>.8){let h=cone(x,y,z,[0,1.375,1.17],[0,1.225,1.40],.120,.092);         // skull
      h=sm(h,cone(x,y,z,[0,1.225,1.40],[0,1.095,1.565],.086,.066),.045);h=sm(h,ell(x,y,z,0,1.060,1.595,.088,.058,.054),.030);h=sm(h,ell(X,y,z,.044,1.085,1.622,.032,.026,.028),.018);  // muzzle
      h=sm(h,ell(x,y,z,0,.998,1.565,.056,.030,.060),.022);h=sm(h,ell(x,y,z,0,1.455,1.16,.112,.045,.07),.05);h=sm(h,ell(X,y,z,.074,1.195,1.235,.036,.105,.085),.035);                      // chin, poll, jaw
      h=sm(h,cone(X,y,z,[.092,1.365,1.225],[.106,1.345,1.315],.022,.018),.020);h=-sm(-h,ell(X,y,z,.121,1.313,1.295,.020,.021,.027),.010);h=sm(h,cone(X,y,z,[.092,1.275,1.29],[.062,1.17,1.45],.016,.012),.03);  // brow, socket, cheek bone
      h=-sm(-h,ell(X,y,z,.047,1.080,1.650,.013,.010,.017),.008);h=-sm(-h,cone(X,y,z,[0,1.017,1.655],[.080,1.022,1.560],.006,.004),.010);                                                  // nostrils, mouth
      d=sm(d,h,.05)}
    if(z>.58&&z<1.2)d-=.0060*Math.sin(z*58-y*15+2*noise(y*5,3))*sstep(.58,.74,z)*sstep(1.2,1.05,z)*sstep(1.45,1.25,y);  // skin folds
    return d-.006*noise(X*9+2,y*7+z*8)};
  return[net(D,[-.45,.05,-1.14],[.45,1.74,1.02],.031,true),net(D,[-.22,.72,.98],[.22,1.58,1.70],.0135,true)]})();
// Point on the hide, seen from a along d, lifted by e: straps and hair lie on the animal
const on=(a: number[],d: number[],e=0,far=.5)=>{let t=far;for(let i=0;i<9;i++)t-=flesh(a[0]+d[0]*t,a[1]+d[1]*t,a[2]+d[2]*t)*.8;t+=e;return[a[0]+d[0]*t,a[1]+d[1]*t,a[2]+d[2]*t]};
function ox(k: Kit,c: number){
  const dark=0x1d130d,o1=new T.Color(),o2=new T.Color(dark),rough=(f: (x: number,y: number,z: number)=>number)=>{const g=k.g.at(-1),p=g!.attributes.position,m=g!.attributes.aMat.array;for(let i=0;i<p.count;i++)m[i*4]=f(p.getX(i),p.getY(i),p.getZ(i))},base=new T.Color(c);
  for(const g of hide()){k.add(g.clone(),{c,m:0,ro:.8,w:.13});paint(k,(o,x: number,y: number,z: number)=>{const X=Math.abs(x);
    // Pale belly and eye rings, dark neck, hump, points and muzzle
    o.multiplyScalar(.72+.50*noise(x*3+z*2.2+c%7,y*3));o.lerp(hue(0xa9713f),.42*sstep(.45,.8,noise(z*4.1+c%5,y*4+x*3))*sstep(.55,.2,z));o.lerp(o1.copy(base).multiplyScalar(.30).lerp(hue(0x4d443e),.6),.80*sstep(.22,.70,z+.5*sstep(1.36,1.52,y))*sstep(1.34,1.05,z)*sstep(.85,1.10,y)+.45*sstep(-.80,-1.05,z)*sstep(.6,1.0,y)+.45*sstep(1.42,1.58,y)*sstep(.95,.7,z));
    o.lerp(hue(0xd3bb96),.50*sstep(.98,.70,y)*sstep(1.1,.5,Math.abs(z))+.45*sstep(.17,.07,X)*sstep(1.1,.9,y)*sstep(.6,.8,-z));o.lerp(o2,(.50*sstep(.60,.42,y)+.45*sstep(.24,.12,y))*+(z<1));
    o.lerp(hue(0xcdb48c),.6*sstep(1.06,.92,y)*sstep(.55,.75,z)*sstep(1.15,1.0,z));
    // Road dust on the legs and under the belly
    o.lerp(hue(0xb98d61),+(z<1)*sstep(.78,.05,y)*(.08+.50*sstep(.42,.75,noise(x*13+z*9,y*8))));
    o.multiplyScalar(1-.10*+(X>.2&&z<.3&&z>-.36&&y>.95&&y<1.35)*Math.max(0,-Math.sin((z+.30*(y-1.1))*42)));
    const e=Math.hypot((X-.118)*.6,y-1.313,(z-1.295)*.85);o.lerp(hue(0xe0cda9),.62*sstep(.070,.036,e));o.lerp(hue(0x1a110c),.95*sstep(.032,.022,e));
    o.lerp(hue(0xd9c6a2),.62*sstep(1.44,1.50,z)*sstep(1.555,1.53,z));o.lerp(hue(0x241a18),.93*sstep(1.545,1.575,z)*sstep(.985,1.01,y));o.lerp(hue(0xcab694),.5*sstep(1.50,1.54,z)*sstep(1.0,.98,y))});
    rough((x,y: number,z: number)=>z>1.56?.80-.52*sstep(1.56,1.60,z)*sstep(1.03,1.045,y):.70+.28*sstep(.8,.3,y))}
  for(const s of[-1,1]){
    // Horns swept out and up: ringed grey at the root, black at the tip
    const C=new T.CatmullRomCurve3([[.080,1.450,1.155],[.21,1.475,1.16],[.33,1.54,1.19],[.385,1.655,1.235],[.365,1.765,1.265]].map(a=>V(s*a[0],a[1],a[2]))),g=new T.TubeGeometry(C,26,1,10),p=g.attributes.position;
    for(let i=0;i<=26;i++){const q=C.getPointAt(i/26),r=.039*Math.pow(1-i/26.8,.62)+(i<13?.0022*(i%2):0);for(let j=0;j<11;j++){const n=i*11+j;p.setXYZ(n,q.x+(p.getX(n)-q.x)*r,q.y+(p.getY(n)-q.y)*r,q.z+(p.getZ(n)-q.z)*r)}}g.computeVertexNormals();k.add(g,{c:0xb7a585,m:0,ro:.42,w:0});paint(k,(o,x: number,y: number)=>o.lerp(hue(0x6f6250),.6*sstep(.24,.12,Math.abs(x))).lerp(hue(0x231b17),sstep(1.57,1.73,y)).multiplyScalar(.72+.45*noise(Math.abs(x)*60,y*60)));
    k.add(new T.TorusGeometry(.038,.012,5,12),{p:[s*.100,1.453,1.155],r:[0,1.5708,0],c:0x5f4632,m:0,ro:1,w:.13});
    // Ears hang behind the horns: a cupped leaf, pale and hairy inside
    {const f=(u: number,v: number,t: number)=>{const a=(u*2-1),l=v*.225,w=.052*Math.pow(Math.sin(Math.min(1,v*1.02+.10)*3.0),.75);return[s*(.112+l*.97),1.385-l*.34-.02*v*v+a*w*.95,1.13-.030*Math.cos(a*1.5)+.012+t+a*w*.25]};
      for(const[t,col]of[[-.004,c],[.004,0xc8a888]]){k.add(sheet((u: number,v: number)=>f(u,v,t),8,9,(s>0)==(t<0)),{c:col,m:0,ro:.9,w:.13});paint(k,(o,x: number)=>o.multiplyScalar(t>0?.55+.5*sstep(.12,.24,Math.abs(x)):1).lerp(o2,.5*sstep(.28,.33,Math.abs(x))));sway(k,(x: number)=>.05*sstep(.12,.33,Math.abs(x)))}
      for(let i=0;i<16;i++){const v=.10+.045*i,q=f(.2+.6*lot(),v,.006);k.bar(q,[q[0]+s*lot(.030,.014),q[1]-.020+lot(.026),q[2]+.016],.0026,{c:0x9a8062,m:0,ro:1,w:0,r2:.0005},3)}}
    // A dark wet eye under a heavy upper lid with lashes
    const E=[s*.1115,1.313,1.295],q=new T.Quaternion().setFromUnitVectors(Y,V(s*.93,.10,.36).normalize());
    k.ball(.0205,{p:E,c:0x140b07,m:0,ro:.05,w:0},14);
    for(const[r,a,t]of[[.0236,-1.0,.62],[.0232,2.15,1.05]])k.add(new T.SphereGeometry(r,12,5,0,6.2832,0,t),{p:E,q:new T.Quaternion().setFromAxisAngle(V(s*.36,0,-.93).normalize(),s*(a<0?-.95:1.02)*-1).multiply(q),c:0x2a1b13,m:0,ro:.55,w:0});
    for(let i=0;i<7;i++){const a=(i/6-.5)*1.5,z=1.297+Math.sin(a)*.021,x=.1125+Math.cos(a)*.0195;k.bar([s*x,1.324,z],[s*(x+.016),1.319,z+Math.sin(a)*.012],.0012,{c:0x120c08,m:0,ro:1,w:0,r2:.0004},3)}
    k.add(new T.SphereGeometry(1,9,6),{p:[s*.049,1.080,1.640],r:[.3,s*.5,s*.5],s:[.015,.0085,.011],c:0x080504,m:0,ro:.7,w:0});
    // Cloven hooves, worn and dusty, with dew claws above
    for(const z of[.590,-.840]){for(const e of[-1,1]){const g=new T.CylinderGeometry(.029,.043,.095,10,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=p.getZ(i),y=.5-p.getY(i)/.095;p.setZ(i,a*1.35+y*(a>0?.040:.012));p.setX(i,p.getX(i)*(1-.28*sstep(.02,.07,a)))}g.computeVertexNormals();
        k.add(g,{p:[s*.212+e*.0275,.050,z],r:[0,e*.10,0],c:0x51423a,m:0,ro:.6,w:0});paint(k,(o,x,y: number)=>o.lerp(hue(0x8f7458),.5*sstep(.05,.0,y)).multiplyScalar(.75+.4*+(Math.sin(y*260)>.3)));
        k.ball(.013,{p:[s*.212+e*.024,.165,z-.088],c:0x2a1f19,m:0,ro:.7,w:0},6)}}}
  // Curls on the poll
  for(let i=0;i<90;i++){const x=lot(.075,-.075),z=lot(1.275,1.125),p=on([x,1.2,z],[0,1,0],-.004),q=on([x*1.1+lot(.02,-.01),1.2,z+lot(.045,.025)],[0,1,0],.007);k.bar(p,q,.0075,{c:o1.copy(base).multiplyScalar(lot(.75,.35)).getHex(),m:0,ro:1,w:.13,r2:.002},4)}
  // Rope halter with a red browband, and a bronze bell under the throat
  k.add(new T.TorusGeometry(.112,.009,5,22),{p:[0,1.165,1.465],r:[.88,0,0],s:[.86,.97,1],c:ROPE,m:0,ro:1,w:.115,axis:[1,0,0]});
  for(const s of[-1,1]){cord(k,[[s*.099,1.18,1.452],[s*.122,1.24,1.32],[s*.121,1.40,1.13]],.008,{},8);k.ball(.018,{p:[s*.122,1.405,1.185],c:0x8e3426,m:0,ro:1,w:.12},7);for(let i=0;i<5;i++)k.bar([s*.123,1.40,1.185],[s*(.128+lot(.012)),1.335-lot(.02),1.175+lot(.03)],.0045,{c:0x7c2a20,m:0,ro:1,w:0,r2:.003},4)}
  k.add(sheet((u: number,v: number)=>{const a=(u*2-1)*1.25;return[Math.sin(a)*.129,1.372+Math.cos(a)*.040-(v-.5)*.028,1.195+Math.cos(a)*.062+v*.010]},16,2,true),{c:0x7c2a20,m:0,ro:1,w:.12});paint(k,(o,x: number)=>o.lerp(hue(0xd0a24c),Math.sin(x*150)>.55?.8:0));
  cord(k,[[-.121,1.40,1.13],[0,1.500,1.11],[.121,1.40,1.13]],.008,{},8);
  k.add(sheet((u: number,v: number)=>{const a=u*6.2832;return on([0,1.25,1.02-Math.cos(a)*.03+(v-.5)*.030],[Math.sin(a),-Math.cos(a),0],.005)},36,2),{c:0x4d3020,m:0,ro:.7,w:.14});k.lathe([[0,-.085],[.034,-.085],[.030,-.045],[.022,-.018],[.012,-.006],[0,0]],{p:[0,on([0,1.25,.99],[0,-1,0])[1]-.004,.99],c:0xb08a42,m:.85,ro:.36,w:.2},12);
  cord(k,[[.095,1.12,1.43],[.17,1.00,1.22],[.21,1.18,.95],[.17,1.50,.80],[.14,1.62,.76]],.009,{},16);
  // Tail with its switch
  const tail=k.g.length;cord(k,[[0,1.37,-1.00],[.012,1.31,-1.085],[.02,1.05,-1.125],[.02,.72,-1.115]],.022,{c:o1.copy(base).multiplyScalar(.75).getHex(),w:.13},14,7);
  k.g.at(-1)!.attributes.aMat.array.forEach((_,i,a)=>{if(i%4==2)a[i]=0});paint(k,(o,x,y: number)=>o.lerp(o2,.7*sstep(1.0,.72,y)));
  for(let i=0;i<30;i++){const a=i*2.4,r=.010+.034*(i%4)/3;k.bar([.02+Math.cos(a)*.010,.80-lot(.10),-1.116+Math.sin(a)*.010],[.02+Math.cos(a)*r,.40+lot(.10),-1.12+Math.sin(a)*r],.008,{c:i%3?0x1d130d:0x3a271a,m:0,ro:1,w:0,r2:.0015},4)}
  for(const g of k.g.splice(tail)){k.g.push(g);sway(k,(x,y: number)=>.16*sstep(1.30,.45,y))}}

// A slatted crate, roped shut
const slats=(k: Kit,w: number,h: number,d: number,p: number[],q: T.Quaternion,i: number,at: (x: number, y: number, z: number) => T.Vector3Tuple)=>{
    k.box(w-.05,h-.04,d-.05,{p,q,c:0x2a1c12,m:0,w:.16});const n=3;for(let j=0;j<n;j++){const y=(j-1)*h/n,o={q,m:0,w:.16,b:.007,c:[0x6b482d,0x7a5334,0x5d4029][(i+j)%3]};for(const e of[-1,1]){k.box(w,h/n-.012,.03,{...o,p:at(0,y,e*(d/2-.012))});k.box(.03,h/n-.012,d-.04,{...o,p:at(e*(w/2-.012),y,0)})}k.box(w,.03,d/n-.012,{...o,p:at(0,h/2-.01,(j-1)*d/n)})}
    for(const a of[-1,1])for(const b of[-1,1])k.box(.05,h+.02,.05,{p:at(a*(w/2-.012),0,b*(d/2-.012)),q,c:DARK,m:0,w:.16,b:.007});const e=.012;cord(k,[[0,-h/2,-d/2-e],[0,h/2+e,-d/2-e],[.01,h/2+.02,0],[0,h/2+e,d/2+e],[0,-h/2,d/2+e]].map(a=>at(...a as XYZ)),.012,{},16)};
export const crate=(k: Kit,w: number,h: number,d: number,p: number[],ry: number,i=0)=>{const q=new T.Quaternion().setFromEuler(new T.Euler(0,ry,0));slats(k,w,h,d,p,q,i,(x: number,y: number,z: number)=>V(x,y,z).applyQuaternion(q).add(V(...p)).toArray())};
export type Put=(k: Timber,x: number,z: number,ry: number,dy: number,kind?: 'wagon' | 'ox')=>void;
// What convoy() places, in its order, for those who need only the places.
export function convoyPlaces(put: (x: number,z: number,ry: number,dy: number,kind?: 'wagon' | 'ox')=>void){
  for(const[style,x,z,ry]of[[0,-4.6,1.8,.95],[1,2.0,-1.8,.35],[2,5.2,3.6,-.7]]){put(x,z,ry,style===1?-.045:0,'wagon');
    if(!style)for(const s of[-1,1]){const c=Math.cos(ry),n=Math.sin(ry),lx=s*.62,lz=5.35;put(x+c*lx+n*lz,z-n*lx+c*lz,ry,0,'ox')}}
  put(0,0,0,0)}
export function convoy(put: Put){hide();let k=new Timber();const place=(style: number,x: number,z: number,ry: number,oxen: number)=>{k=new Timber();wagon(k,style);if(oxen){
      k.bar([0,.82,4.1],[0,1.38,6.34],.060,{c:WOOD,m:0,w:.16,r2:.048},9);
      // Yoke: a carved beam that lies on both necks in front of the hump, lashed to the pole
      k.add(sheet((u: number,v: number)=>{const x=u*2-1,a=v*6.2832,n=Math.exp(-(((Math.abs(x)-.62)/.2)**2)),r=.070-.014*Math.abs(x)**3+.003*Math.sin(x*31);return[x*1.02,1.555+.075*n+Math.sin(a)*r*(1-.18*n),6.09-Math.cos(a)*r*1.05]},36,10,true),{c:WOOD,m:0,w:.16,axis:[1,0,0]});
      for(const s of[-1,1]){k.ball(.056,{p:[s*1.02,1.555,6.09],s:[.35,1,1],c:WOOD,m:0,w:.16,axis:[1,0,0]},9);
        // Bent bow under the throat, pinned above the beam, and a sheepskin pad against the galls
        const X=(a: number)=>s*.62+a;k.tube([[X(-.235),1.73,6.09],[X(-.25),1.36,6.10],[X(-.20),1.05,6.13],[X(0),.93,6.15],[X(.20),1.05,6.13],[X(.25),1.36,6.10],[X(.235),1.73,6.09]],.021,{c:0x86603d,m:0,w:.16},30);for(const e of[-1,1])k.bar([X(e*.235-.05),1.70,6.09],[X(e*.235+.05),1.70,6.09],.010,{c:IRON,m:.65,ro:.55,w:.6},5);
        k.add(sheet((u: number,v: number)=>{const a=(u*2-1)*1.35,p=on([0,1.30,.62+v*.24],[Math.sin(a),Math.cos(a),0],.006+.020*Math.sqrt(Math.sin(v*3.14))+.008*noise(u*17+s,v*9));return[X(p[0]),p[1],5.35+p[2]]},22,8),{c:0xcbb890,m:0,ro:1,w:.12});
        for(const e of[-.17,.17])coil(k,[X(e-.022),1.600,6.09],[X(e+.022),1.600,6.09],.082,.010,3)}
      coil(k,[-.10,1.555,6.09],[.10,1.555,6.09],.084,.014,7);coil(k,[0,1.29,5.98],[0,1.345,6.20],.072,.014,7);for(const s of[-1,1])cord(k,[[s*.05,1.62,6.07],[s*.075,1.46,6.08],[s*.03,1.27,6.09]],.014)}
    put(k,x,z,ry,style===1?-.045:0,'wagon');if(oxen)for(const s of[-1,1]){k=new Timber();ox(k,s>0?0xbd9e78:0x6e4a34);const c=Math.cos(ry),n=Math.sin(ry),lx=s*.62,lz=5.35;put(k,x+c*lx+n*lz,z-n*lx+c*lz,ry,0,'ox')}};
  place(0,-4.6,1.8,.95,1);place(1,2.0,-1.8,.35,0);place(2,5.2,3.6,-.7,0);
  k=new Timber();for(let i=0;i<9;i++)amphora(k,8.7+(i%3)*.56+rnd(.05),0,-2.3+(i/3|0)*.56+rnd(.05),1,[rnd(-.1,.1),rnd(6),rnd(-.1,.1)]);amphora(k,10.9,.16,-.2,1,[1.5,.6,0]);
  // Slatted crates, roped shut
  for(let i=0;i<5;i++){const w=rnd(.6,.9),h=rnd(.45,.65),d=rnd(.5,.7),p=[[-7.4,-6.2,-5,-6.8,-5.6][i]+rnd(.04),h/2-.02,[-2.9,-2.95,-3,-1.75,-1.8][i]+rnd(.04)],q=new T.Quaternion().setFromEuler(new T.Euler(0,rnd(3),0)),at=(x: number,y: number,z: number)=>V(x,y,z).applyQuaternion(q).add(V(...p)).toArray();
slats(k,w,h,d,p,q,i,at)}
  // rope lines and swing-poles that carry the kitchenware
  for(const[a,b,h]of RIG.lines){for(const q of[a,b]){k.bar([q[0],-.4,q[1]],[q[0],h+.25,q[1]],.07,{c:WOOD,m:0,w:.16,r2:.05},9);coil(k,[q[0],h-.06,q[1]],[q[0],h+.05,q[1]],.066,.014,5);k.box(.4,.3,.4,{p:[q[0],.05,q[1]],c:0xb08a63,m:0,w:.16,b:.08})}cord(k,[[a[0],h,a[1]],[(a[0]+b[0])/2,h-.12,(a[1]+b[1])/2],[b[0],h,b[1]]],.018,{c:0xc7a878},20,6)}
  for(const[x,z,h,d]of RIG.arms){k.bar([x,-.4,z],[x,h+.3,z],.10,{c:WOOD,m:0,w:.16,r2:.07},10);k.bar([x,h,z],[x+d*2.4,h+.15,z],.06,{c:DARK,m:0,w:.16},8);k.bar([x,h-1.1,z],[x+d*1.1,h+.05,z],.045,{c:DARK,m:0,w:.16},8);coil(k,[x,h-.10,z],[x,h+.10,z],.10,.017,6);coil(k,[x,h-1.18,z],[x,h-1.0,z],.105,.017,5);coil(k,[x+d*1.02,h+.06,z],[x+d*1.18,h+.075,z],.078,.014,5)}
  // caravan standard: plain teal cloth on a cross-pole
  k.bar([6.9,0,-3.2],[6.9,5.2,-3.2],.045,{c:DARK,m:0,w:.16},9);k.bar([6.2,4.7,-3.2],[7.6,4.7,-3.2],.03,{c:DARK,m:0,w:.16},8);coil(k,[6.87,4.7,-3.2],[6.93,4.7,-3.2],.058,.012,4);k.ball(.09,{p:[6.9,5.28,-3.2],c:0xc49a45,m:.8,ro:.35,w:.3});{const g=new T.PlaneGeometry(1.2,1.3,24,20),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=.65-p.getY(i);p.setZ(i,.07*Math.sin(x*8)*y+.02*Math.sin(x*21+y*3)*y);p.setY(i,p.getY(i)+.012*Math.cos(x*31.4)*(y<.01?1:0))}g.computeVertexNormals();
    const back=g.clone();back.setIndex(Array.from(g.index!.array).reverse());back.attributes.normal.array.forEach((v,i,a)=>a[i]=-v);const fade=(c: T.Color,x: number,y: number,z: number)=>{const h=y-3.38;c.multiplyScalar(.80+.35*noise(x*5,y*5));c.lerp(hue(0xcaa054),(h>.07&&h<.13||Math.abs(x-6.9)>.54&&Math.abs(x-6.9)<.57)?.8:0);c.lerp(hue(0x8d6a45),.35*sstep(.35,0,h))};for(const f of[g,back]){k.add(f,{p:[6.9,4.03,-3.18],c:0x2b8a86,m:0,ro:1,w:.121});paint(k,fade);sway(k,(x,y: number)=>.10*sstep(4.68,3.38,y))}for(let i=0;i<7;i++)k.tor(.034,.006,{p:[6.36+i*.18,4.695,-3.2],r:[0,1.5708,0],c:0xc49a45,m:.8,w:.3},9)}put(k,0,0,0,0)}
// The props around the wagons, as [x, z, radius] from the middle of the camp.
export const herd=hide;
export const PROPS=[...RIG.lines.flatMap(([a,b])=>[a,b]).map(q=>[...q,.24]),...RIG.arms.map(([x,z])=>[x,z,.14]),[6.9,-3.2,.08],
  [-7.4,-2.9,.55],[-6.2,-2.95,.55],[-5,-3,.55],[-6.8,-1.75,.55],[-5.6,-1.8,.55],[10.9,.2,.5],
  ...Array.from({length:9},(_,i)=>[8.72+(i%3)*.56,-2.28+(i/3|0)*.56,.21])];
