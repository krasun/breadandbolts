// Looks of the land at the Crossing: a skin of broken limestone over every steep face, stacks and arches in the sea, and
// ranges beyond the strait. height() stays as it is under all of it, and nobody walks there. Everything here comes from
// noise by place, so no dice are thrown and each worker shapes the same rock.
import * as T from 'three';
import {clamp,fbm,hash,noise,sstep} from './core.ts';
import {PERCHES,SHELF} from './place.ts';
import {GATE,JETTY,MOLES,SPIRES,STACKS} from './strait.ts';
import type {XYZ} from './types.ts';

type Ground=(x: number,z: number)=>number;
// aCl tells the ground's shader that this is a cliff: a flag, how deep in a cleft, and the tone of the bed.
class Rock{
  declare P: number[];
  declare O: number[];
  declare C: number[];
  declare I: number[];
  constructor(){this.P=[];this.O=[];this.C=[];this.I=[]}
  v(x: number,y: number,z: number,cave=0,tone=.5,dark=0){this.P.push(x,y,z);this.O.push(dark);this.C.push(1,cave,tone);return this.P.length/3-1}
  geometry(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.P,3));g.setAttribute('aOcc',new T.Float32BufferAttribute(this.O,1));g.setAttribute('aCl',new T.Float32BufferAttribute(this.C,3));g.setIndex(this.I);g.computeVertexNormals();return g}
}
// Blocks between the joints: [a number of its own, distance to the nearest joint] for the block over x, z.
const cell: [number,number]=[0,0];
function block(x: number,z: number,k: number){
  const i=Math.floor(x),j=Math.floor(z);let a=9,b=9,id=0;
  for(let u=-1;u<2;u++)for(let v=-1;v<2;v++){const h=hash(i+u+k*31,j+v),w=hash(j+v+7,i+u+k*17),d=(i+u+.15+.7*h-x)**2+(j+v+.15+.7*w-z)**2;if(d<a){b=a;a=d;id=h*7.13+w*3.7}else if(d<b)b=d}
  cell[0]=id-Math.floor(id);cell[1]=Math.sqrt(b)-Math.sqrt(a);return cell
}
const apart=(x: number,z: number,a: number,b: number,c: number,d: number)=>{const u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1));return Math.hypot(x-a-u*t,z-b-v*t)};
// Where masonry, planks and people need the ground as it is: 0 there, 1 where rock may grow.
const loose=(x: number,z: number)=>{
  let k=1;for(const p of PERCHES)k=Math.min(k,sstep(SHELF+.2,SHELF+2,Math.hypot(x-p.x,z-p.z)));
  for(const [[a,b],[c,d]] of MOLES)k=Math.min(k,sstep(3.6,6,apart(x,z,a,b,c,d)));for(const [a,b] of GATE)k=Math.min(k,sstep(6,8,Math.hypot(x-a,z-b)));
  return Math.min(k,sstep(2.5,5,apart(x,z,...JETTY[0],...JETTY[1])),sstep(5.5,7.5,Math.hypot(x+107,z+96)),z>-30&&Math.abs(x)<34?sstep(9,13,-3-z):1)};
// Hollows that the sea has cut: [x, z, half as wide, as high].
const CAVES=[[-93,-122,2.6,3.6],[-117,-128,3.2,4.4],[-124,-113,2.2,3],[101,-113,2.4,3.4]];
// The broken face of every steep slope inside a rectangle. big: the size of its blocks in metres.
export function faces(height: Ground,x0: number,x1: number,z0: number,z1: number,step: number,big: number){
  // First a coarse look at where it is steep at all, as most of the land is not.
  const R=new Rock(),T0=7.5,nx=Math.ceil((x1-x0)/T0),nz=Math.ceil((z1-z0)/T0),steep=new Uint8Array(nx*nz),q0=T0/3,cx=nx*3+1,cz=nz*3+1,C=new Float32Array(cx*cz);
  for(let j=0;j<cz;j++)for(let i=0;i<cx;i++)C[j*cx+i]=height(x0+i*q0,z0+j*q0);
  for(let j=0;j<cz-1;j++)for(let i=0;i<cx-1;i++){const h=C[j*cx+i],k=Math.hypot(C[j*cx+i+1]-h,C[j*cx+cx+i]-h)/q0;if(k<.5||h<-5.5)continue;const a=i/3|0,b=j/3|0;for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)if(a+u>=0&&b+v>=0&&a+u<nx&&b+v<nz)steep[(b+v)*nx+a+u]=1}
  const n=Math.round((x1-x0)/step),m=Math.round((z1-z0)/step),at=new Int32Array((n+1)*(m+1)).fill(-1),on=new Uint8Array((n+1)*(m+1)),seen=new Float32Array((n+1)*(m+1)).fill(NaN),ground=(i: number,j: number)=>{i=clamp(i,0,n);j=clamp(j,0,m);const q=j*(n+1)+i,h=seen[q];return h===h?h:seen[q]=height(x0+i*step,z0+j*step)},w0=Math.max(1,Math.round(.7/step)),e2=2*w0*step,wanted=(i: number,j: number)=>steep[Math.min(nz-1,j*step/T0|0)*nx+Math.min(nx-1,i*step/T0|0)];
  const put=(i: number,j: number)=>{const q=j*(n+1)+i;if(at[q]>=0)return at[q];
    const x=x0+i*step,z=z0+j*step,h=ground(i,j),gx=(ground(i+w0,j)-ground(i-w0,j))/e2,gz=(ground(i,j+w0)-ground(i,j-w0))/e2,s=Math.hypot(gx,gz);
    const k=sstep(.60,1.05,s+(noise(x*.21,z*.21)-.5)*.5)*loose(x,z)*sstep(-5.5,-3,h),nxx=-gx/(s||1),nzz=-gz/(s||1);
    if(k<.02)return at[q]=R.v(x,h-.4,z);
    on[q]=1;const w=noise(x*.13+4,z*.13)*1.4,wx=(noise(x*.055+3,z*.055)-.5)*13,wz=(noise(x*.055,z*.055+31)-.5)*13,[id,gap]=block((x*.9+z*.44+wx)/big,(z*.9-x*.44+wz)/big,1),far=gap*big,tilt=x*.05+z*.03+id*2.2+w,thick=big*(.34+.12*(id*5%1)),bed=(h+tilt)/thick,u=bed-Math.floor(bed),tone=hash(Math.floor(bed),3),[ib,gb]=block((x+wz*.4)/big*2.3+9,(z+wx*.4)/big*2.3,2),bench=(h+w*2+id*1.6)/(big*1.35),ledge=bench-Math.floor(bench);
    const calm=Math.min(1,...PERCHES.map(p=>Math.max(sstep(13,28,Math.hypot(p.x-x,p.z-z)),sstep(6,12,p.y-h)))),cut=sstep(0,.5,far),chip=sstep(0,.16,gb);
    let out=k*(cut*(big*.06+big*.42*id*id*id+big*.06*ib)*(.75+.25*chip)+.10*big*tone+big*.24*(1-ledge)*hash(Math.floor(bench),5))*(.12+.88*calm),up=k*(thick*(sstep(0,.42,u)-u)*.6+big*.5*(sstep(0,.5,ledge)-ledge)*sstep(.9,1.6,s)*calm)+k*cut*sstep(.8,2.5,s)*.18*big*id*calm,cave=k*(1-cut)*.7+k*.22*sstep(.22,.0,gb)+k*.25*sstep(.7,.95,u)+k*.3*sstep(.8,1,ledge);
    for(const [a,b,r,t] of CAVES){const d=Math.hypot(x-a,z-b);if(d<r*3){const v=1-((x-a)**2+(z-b)**2)/(r*r)-(h/t)**2;out+=1.6*sstep(-1.6,-.1,v)*(1-sstep(-.05,.12,v));if(v>0){out*=.1;up*=.1;cave=Math.max(cave,1)}}}
    return at[q]=R.v(x+nxx*out,h+Math.max(0,up)-(1-k)*.35*(1-sstep(0,.5,k)),z+nzz*out,clamp(cave),tone,cave>=1?1:0)};
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){if(!wanted(i,j))continue;const a=put(i,j),b=put(i+1,j),c=put(i,j+1),d=put(i+1,j+1),q=j*(n+1)+i;if(!(on[q]|on[q+1]|on[q+n+1]|on[q+n+2]))continue;
    // cut each square along the fold that lies lower, so that arrises stay sharp
    const P=R.P;if(Math.abs(P[a*3+1]-P[d*3+1])<Math.abs(P[b*3+1]-P[c*3+1]))R.I.push(a,c,d,a,d,b);else R.I.push(a,c,b,b,c,d)}
  return R.geometry()
}
interface Spire{x: number;z: number;r: number;H: number;id: number;long?: number;turn?: number}
// A tower of rock that stands in the sea, wide where it stands and broken along its joints at the top. floor(a, y) is how
// far it must reach at least, so that a stack which already stands there is covered. tops collects places for shrubs.
function spire(R: Rock,{x,z,r,H,id,long=1,turn=0}: Spire,n: number,rows: number,tops: XYZ[],floor?: (a: number,y: number)=>number){
  const wall=Math.round(rows*.74),low=-5,b=R.P.length/3,ct=Math.cos(turn),st=Math.sin(turn),big=r*.42;
  const crown=(u: number,v: number)=>{const [i]=block(u/big+id,v/big,id),j=i,d=Math.hypot(u,v)/r;return H*clamp(1.04-.50*d*d*(.45+noise(u*.09+id,v*.09))-.50*j*j+.10*(noise(u*.35,v*.35+id)-.5),.25,1.05)};
  for(let j=0;j<=rows;j++)for(let i=0;i<n;i++){
    const a=i/n*6.2832,c=Math.cos(a),s=Math.sin(a),t=Math.min(1,j/wall),lobe=.80+.42*noise(c*1.7+id*3.1,s*1.7+5)+.10*noise(c*5+id,s*5),R1=r*lobe,peak=Math.max(3,crown(c*R1*.72,s*R1*.72)),y=low+(peak-low)*t,q=clamp(y/peak),foot=floor?floor(a,.6):0,k0=Math.round(6.2832*r/big),side0=hash(id,3);
    // joints run from the foot to the top and lean a little, beds go round
    const arc=(a+.55*Math.sin(a*2+id)*.5+.2*Math.sin(a*5+id*2))*k0/6.2832+(side0*.5+.35)*q*(Math.sin(a+id)>0?1:0),w=Math.floor(arc),jog=.2+.6*hash(w,id),near=Math.min(Math.abs(arc-w-jog),1-Math.abs(arc-w-jog)),side=hash(w+(arc-w>jog?1:0),id+9),thick=.055*H+.8,bed=(y+side*2.4+c*r*.12)/thick,u=bed-Math.floor(bed),tone=hash(Math.floor(bed),id+4);
    const cleft=(1-sstep(0,.13,near))*(.35+.65*hash(w,id+2)),drum=(foot?foot*.95:R1)*(1-(foot?.22:.20)*q**1.7-.13*sstep(.52,.60,q)*side-.07*sstep(.26,.31,q)*(1-side)-.05*sstep(.75,.8,q));
    let d=drum*(1+.10*(side-.5)-.13*cleft)+(.16*tone+.10*(u<.14?-1:0))*(.6+.03*H)+.5*(fbm(a*r*.35+id,y*.35,3)-.5)*(1+.03*H)-.06*r*(1-sstep(.3,1.6,Math.abs(y-.4)));
    if(floor){const f=floor(a,y);if(f>0)d=Math.max(d,f+.3+.25*side-.15*cleft)}
    let Y=y;if(j>wall){const g=(j-wall)/(rows-wall);d*=1-g**.9;Y=0}
    const lx=c*d*long,lz=s*d,X=x+lx*ct-lz*st,Z=z+lx*st+lz*ct;if(j>wall)Y=Math.max(crown(c*d,s*d),0)*(floor?1:1);if(j===wall)Y=peak;
    R.v(X,Y+(j>=wall?.35*(noise(X*.8,Z*.8)-.5):0),Z,clamp(cleft*.8+(u<.14?.35:0)+(j>wall?0:.35*sstep(1.2,.2,Math.abs(y-.5)))),tone);
    if(j>wall&&j<rows&&hash(i*7+id,j)>.90)tops.push([X,Y,Z])
  }
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){const p=b+j*n+i,q=b+j*n+(i+1)%n;R.I.push(p,p+n,q,q,p+n,q+n)}
}
// A bridge of rock from one foot to another, thick at the ends and cracked across.
function arch(R: Rock,x0: number,z0: number,x1: number,z1: number,top: number,thick: number,id: number,n: number,seg: number){
  const b=R.P.length/3,L=Math.hypot(x1-x0,z1-z0),dx=(x1-x0)/L,dz=(z1-z0)/L;
  for(let j=0;j<=n;j++){const u=j/n,a=Math.PI*u,mx=L/2*(1-Math.cos(a)),my=-6+(top+6)*Math.sin(a)**.62,tx=Math.sin(a),ty=Math.cos(a),fat=thick*(1.02+.55*Math.abs(Math.cos(a))**2+.35*(hash(Math.floor(u*11),id)-.5));
    for(let i=0;i<seg;i++){const f=i/seg*6.2832,c=Math.cos(f),s=Math.sin(f),box=1/Math.max(Math.abs(c),Math.abs(s))**.55,d=fat*box*(.82+.4*noise(u*9+c*1.3+id,s*1.6+u*4)),o=c*d*(c>0?1.05:.72),w=s*d*.85,px=mx-ty*o*(1),py=my+tx*o,bed=(py+w*.2)/1.9,k=bed-Math.floor(bed),e=k<.16?-.25:.12*hash(Math.floor(bed),id);
      R.v(x0+dx*px-dz*(w+Math.sign(s)*e),py+.5*(noise(px*.5,w*.5+id)-.5),z0+dz*px+dx*(w+Math.sign(s)*e),k<.16?.45:0,hash(Math.floor(bed),id+4))}}
  for(let j=0;j<n;j++)for(let i=0;i<seg;i++){const p=b+j*seg+i,q=b+j*seg+(i+1)%seg;R.I.push(p,q,p+seg,q,q+seg,p+seg)}
}
// The stacks that hide the boats, higher than they are for a bolt, and the great ones far out to either side.
const CROWNS=[16,12,8.4,8,24];
export function stacks(height: Ground,light: boolean){
  const R=new Rock(),tops: XYZ[]=[],q=light?.42:1;
  STACKS.forEach(([x,z,r],id)=>{const N=48,Y=26,far=new Float32Array(N*Y);
    for(let i=0;i<N;i++){const a=i/N*6.2832,c=Math.cos(a),s=Math.sin(a);let d=1.7*r;for(let k=0;k<Y;k++){const y=-5+k*.95;while(d>0&&height(x+c*d,z+s*d)<y)d-=.35;far[i*Y+k]=Math.max(0,d)}}
    spire(R,{x,z,r:r*.86,H:CROWNS[id],id:id+1},Math.round(88*q),Math.round(40*q),tops,(a,y)=>{const i=a/6.2832*N|0,k=clamp((y+5)/.95,0,Y-1.01),l=k|0,at=(i: number)=>far[(i%N)*Y+l]+(far[(i%N)*Y+l+1]-far[(i%N)*Y+l])*(k-l),g=a/6.2832*N-i;return at(i)+(at(i+1)-at(i))*g})});
  SPIRES.forEach(([x,z,r,H,long,turn],i)=>spire(R,{x,z,r,H,id:i+11,long,turn},Math.round(120*q),Math.round(66*q),tops));
  arch(R,SPIRES[0][0]-4,SPIRES[0][1]+5,SPIRES[2][0],SPIRES[2][1],23,5,5,Math.round(70*q),Math.round(34*q));
  arch(R,SPIRES[3][0],SPIRES[3][1],SPIRES[4][0],SPIRES[4][1],19,4.4,8,Math.round(60*q),Math.round(30*q));
  return{rock:R.geometry(),tops}
}
// Ranges far beyond the strait, one behind another, to the haze. Folded noise gives the crests.
export function ranges(light: boolean){
  const n=light?150:560,m=light?16:52,P: number[]=[],I: number[]=[];
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=i/n*6.2832,r=470+1500*(j/(m-1))**1.35,x=Math.cos(a)*r,z=Math.sin(a)*r-130;
    const warp=fbm(x*.0021+9,z*.0021,2)*2.2,f=1-Math.abs(fbm(x*.0021+3+warp*.35,z*.0021+warp*.35,5)-.5)*3.0,g=1-Math.abs(noise(x*.0083+5+warp,z*.0083+1)-.5)*2,w=1-Math.abs(noise(x*.019+warp,z*.019+3)-.5)*2,mass=.42+1.1*sstep(.32,.68,noise(x*.0019+13,z*.0019+2));
    // open sky over the way in from the west and out to the east
    const gap=1-.62*Math.exp(-(((Math.atan2(z+190,Math.abs(x)))/.16)**2));
    const rise=sstep(500,1150,r)*(150+130*sstep(900,1900,r)),h=-26+rise*gap*mass*(.16+.80*Math.max(0,f)**1.25+.22*g*(.4+.6*Math.max(0,f))+.10*w)+22*(fbm(x*.03,z*.03,2)-.5)*sstep(560,900,r)+sstep(500,640,r)*22;
    P.push(x,h,z)}
  for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){const p=j*n+i,q=j*n+(i+1)%n;I.push(p,q,p+n,q,q+n,p+n)}
  const g=new T.BufferGeometry(),k=P.length/3;g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aOcc',new T.BufferAttribute(new Float32Array(k),1));g.setAttribute('aCl',new T.BufferAttribute(new Float32Array(k*3),3));g.setIndex(I);g.computeVertexNormals();return g
}
