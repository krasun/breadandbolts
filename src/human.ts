import * as T from 'three';
import {Kit,clamp,lerp} from './core.ts';
import {MT} from './cloth.ts';
import type {XYZ} from './types.ts';
// ---- signed-distance sculpting -> surface nets ----
// Distances to simple shapes: an ellipsoid, a tapered limb, a rounded box, and a smooth join of two.
export const sdf={} as {ell:typeof ell;cone:typeof cone;sm:typeof sm;rbox:typeof rbox};
// Plain square roots: Math.hypot is several times slower, and sculpting calls this millions of times.
const L=(x: number,y: number,z=0)=>Math.sqrt(x*x+y*y+z*z),sm=(a: number,b: number,k: number)=>{const h=clamp(.5+.5*(b-a)/k);return lerp(b,a,h)-k*h*(1-h)},sub=(a: number,b: number,k: number)=>-sm(-a,b,k);
const ell=(x: number,y: number,z: number,cx: number,cy: number,cz: number,a: number,b: number,c: number)=>{const p=(x-cx)/a,q=(y-cy)/b,r=(z-cz)/c,k=L(p,q,r);return k<1e-5?-Math.min(a,b,c):k*(k-1)/L(p/a,q/b,r/c)};
const cone=(x: number,y: number,z: number,a: number[],b: number[],r1: number,r2: number)=>{const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],wx=x-a[0],wy=y-a[1],wz=z-a[2],t=clamp((ux*wx+uy*wy+uz*wz)/(ux*ux+uy*uy+uz*uz));return L(wx-ux*t,wy-uy*t,wz-uz*t)-lerp(r1,r2,t)};
const rbox=(x: number,y: number,z: number,cx: number,cy: number,cz: number,a: number,b: number,c: number,r: number)=>{const p=Math.abs(x-cx)-a+r,q=Math.abs(y-cy)-b+r,s=Math.abs(z-cz)-c+r;return L(Math.max(p,0),Math.max(q,0),Math.max(s,0))+Math.min(Math.max(p,q,s),0)-r};
Object.assign(sdf,{ell,cone,sm,rbox});
export function net(f: (x: number,y: number,z: number)=>number,[x0,y0,z0]: number[],[x1,y1,z1]: number[],h: number,band=false){h*=h>.03?1:h<.0085?1.3:1.7;const nx=Math.ceil((x1-x0)/h)+1,ny=Math.ceil((y1-y0)/h)+1,nz=Math.ceil((z1-z0)/h)+1,F=new Float32Array(nx*ny*nz),id=(i: number,j: number,k: number)=>i+nx*(j+ny*k);
  // Sample every other point first. Where one is far from the surface its neighbours only need the sign.
  const wide=h*3.2,put=(i: number,j: number,k: number)=>F[id(i,j,k)]=f(x0+i*h,y0+j*h,z0+k*h);
  if(!band)for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)put(i,j,k);
  else{for(let k=0;k<nz;k+=2)for(let j=0;j<ny;j+=2)for(let i=0;i<nx;i+=2)put(i,j,k);
   for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(!(i&1||j&1||k&1))continue;
    let far=true,s=0;for(let c=0;c<8&&far;c++){const a=i+(c&1?i&1:-(i&1)),b=j+(c&2?j&1:-(j&1)),e=k+(c&4?k&1:-(k&1));if(a>=nx||b>=ny||e>=nz){far=false;break}const v=F[id(a,b,e)];if(c&&v<0!=s<0||Math.abs(v)<wide)far=false;s=v}
    if(far)F[id(i,j,k)]=s;else put(i,j,k)}}
  const V=new Int32Array(F.length).fill(-1),P=[],I: number[]=[];const at=new Float32Array(8),C=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let n=0,X=0,Y=0,Z=0,inside=0;for(let c=0;c<8;c++)if((at[c]=F[id(i+(c&1),j+(c>>1&1),k+(c>>2))])<0)inside++;if(!inside||inside===8)continue;for(const[a,b]of C)if(at[a]<0!=at[b]<0){const t=at[a]/(at[a]-at[b]);X+=lerp(a&1,b&1,t);Y+=lerp(a>>1&1,b>>1&1,t);Z+=lerp(a>>2,b>>2,t);n++}if(n){V[id(i,j,k)]=P.length/3;P.push(x0+(i+X/n)*h,y0+(j+Y/n)*h,z0+(k+Z/n)*h)}}
  const q=(a: number,b: number,c: number,d: number,s: boolean)=>s?I.push(a,b,c,a,c,d):I.push(a,c,b,a,d,c);
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const s=F[id(i,j,k)]<0;if(s!=F[id(i+1,j,k)]<0)q(V[id(i,j-1,k-1)],V[id(i,j,k-1)],V[id(i,j,k)],V[id(i,j-1,k)],s);if(s!=F[id(i,j+1,k)]<0)q(V[id(i-1,j,k-1)],V[id(i-1,j,k)],V[id(i,j,k)],V[id(i,j,k-1)],s);if(s!=F[id(i,j,k+1)]<0)q(V[id(i-1,j-1,k)],V[id(i,j-1,k)],V[id(i,j,k)],V[id(i-1,j,k)],s)}
  const N=new Float32Array(P.length),e=h*.5;for(let i=0;i<P.length;i+=3){const[x,y,z]=[P[i],P[i+1],P[i+2]];const a=f(x+e,y,z)-f(x-e,y,z),b=f(x,y+e,z)-f(x,y-e,z),c=f(x,y,z+e)-f(x,y,z-e),l=L(a,b,c)||1;N[i]=a/l;N[i+1]=b/l;N[i+2]=c/l}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setIndex(I);return g}
export function helmets(){let k: Kit;
  const skull=(x: number,y: number,z: number)=>{const X=Math.abs(x);let d=ell(x,y,z,0,.034,-.016,.074,.090,.094);d=sm(d,ell(x,y,z,0,-.034,.020,.056,.078,.068),.035);d=sm(d,ell(x,y,z,0,-.090,.052,.026,.020,.022),.025);d=sm(d,ell(X,y,z,.046,-.012,.050,.020,.017,.024),.022);d=sm(d,cone(X,y,z,[.012,.036,.080],[.042,.034,.062],.010,.009),.014);
    d=sub(d,-ell(X,y,z,.031,.014,.0935,.0170,.0105,.019),.012)>d?sub(d,-0-ell(X,y,z,.031,.014,.0935,.0170,.0105,.019),.010):d;d=sm(d,cone(x,y,z,[0,.024,.079],[0,-.018,.099],.0075,.0115),.012);d=sm(d,ell(X,y,z,.010,-.022,.088,.008,.007,.009),.008);d=sm(d,ell(X,y,z,0,-.050,.082,.022,.007,.009),.010);
    d=sm(d,ell(X,y,z,.077,.004,-.012,.009,.026,.017),.008);return sm(d,cone(x,y,z,[0,-.05,-.022],[0,-.19,-.03],.052,.056),.03)};
  // Both helmets share one bowl, neck guard and pair of cheek pieces.
  const IRON={c:0xa39c90,...MT.steel},GOLD={c:0xc9a050,...MT.bronze};
  const o={} as Record<'crest' | 'plain', T.BufferGeometry>,shell=new Kit();k=shell;
  // Beaten sheet, so each plate is a single surface: a bowl, a flared neck guard and two shaped cheek pieces.
  const sheet=(nu: number,nv: number,f: (u: number, v: number) => number[])=>{const g=new T.PlaneGeometry(1,1,nu,nv),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setXYZ(i,...f(p.getX(i)+.5,.5-p.getY(i)) as XYZ);g.computeVertexNormals();const n=g.attributes.normal,q=p;
    // close the seam and turn normals outward
    for(let j=0;j<=nv;j++){const a=j*(nu+1),b=a+nu;if(L(q.getX(a)-q.getX(b),q.getY(a)-q.getY(b),q.getZ(a)-q.getZ(b))<1e-4){const x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),l=L(x,y,z)||1;for(const i of[a,b])n.setXYZ(i,x/l,y/l,z/l)}}k.add(g,IRON)};
  const edge=(z: number)=>.026-.046*clamp(-z*13),bowl=(a: number,t: number)=>[Math.cos(a)*Math.sin(t)*.0975,.036+Math.cos(t)*.1135,-.014+Math.sin(a)*Math.sin(t)*.1155],low=(a: number)=>{let b=2.6;for(let i=0;i<8;i++){const p=bowl(a,b);b+=(p[1]-edge(p[2]))/.115*.7}return b};
  sheet(36,11,(u: number,v: number)=>bowl(u*6.2832,.02+v*(low(u*6.2832)-.02)));
  sheet(18,5,(u: number,v: number)=>{const a=-1.5708+(u-.5)*2.7,p=bowl(a,low(a)),k=-.004*(1-v)+.058*v*v*v,s=1+k/.105;return[p[0]*s,p[1]+.014*(1-v)-.058*Math.sin(Math.min(1,v*1.25)*1.5708)-.008*v,(p[2]+.014)*s-.014]});
  for(const e of[-1,1])sheet(7,12,(u: number,v: number)=>{const y=.034-.108*v,w=.041-.010*Math.sin(v*6.3)-.024*v*v,z=.004+.020*v+(u-.5)*2*w;let a=0,b=.13;for(let i=0;i<14;i++){const m=(a+b)/2;skull(m,y,z)<.0125+.004*v?a=m:b=m}return[e*Math.max(a,.044),y,z]});
  {
   k.tube([[-.093,.036,.030],[-.066,.041,.082],[0,.045,.107],[.066,.041,.082],[.093,.036,.030]],.0075,GOLD,22);
   // rim along the ear and a second brow band pressed into the bowl
   k.tube([[-.099,.052,-.014],[-.076,.060,.062],[0,.064,.1045],[.076,.060,.062],[.099,.052,-.014]],.0034,GOLD,20);
   for(const e of[-1,1]){for(const [y,z] of[[.016,.012],[-.030,.020]])k.ball(.0085,{p:[e*.0865,y,z],...GOLD},8)}}
  k=new Kit();k.g=[...shell.g];
  // Holder of the crest and a dark core behind its horsehair.
  {const rr=.116;for(const s of[-1,1])k.add(new T.RingGeometry(rr,rr+.050,22,1,.40,2.25).rotateY(-Math.PI/2),{p:[s*.0055,.036,-.014],c:0x5c1712,...MT.hair});k.tube([[0,.075,.098],[0,.135,.058],[0,.155,-.014],[0,.130,-.090],[0,.065,-.128]],.007,{c:0x5c1712,...MT.leather},20)}
  o.crest=k.done();
  k=new Kit();k.g=[...shell.g];k.ball(.013,{p:[0,.153,-.014],...GOLD},10);o.plain=k.done();return o}
