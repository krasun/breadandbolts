// Plain-array versions of the few three.js geometry steps that the start leans on. They do the same
// arithmetic in the same order, so every bit of the result is the same.
import * as T from 'three';
import type {Geometry} from './types.ts';

const plain=(a: unknown): a is T.BufferAttribute=>!!a&&!(a as {isInterleavedBufferAttribute?: boolean}).isInterleavedBufferAttribute&&(a as T.BufferAttribute).array instanceof Float32Array;
export function normals(p: ArrayLike<number>,ix: ArrayLike<number> | null,N: Float32Array){
  N.fill(0);
  for(let i=0,l=ix?ix.length:p.length/3;i<l;i+=3){
    const a=(ix?ix[i]:i)*3,b=(ix?ix[i+1]:i+1)*3,c=(ix?ix[i+2]:i+2)*3,bx=p[b],by=p[b+1],bz=p[b+2];
    const ux=p[c]-bx,uy=p[c+1]-by,uz=p[c+2]-bz,vx=p[a]-bx,vy=p[a+1]-by,vz=p[a+2]-bz;
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    // Read all three before writing: a triangle may name one corner twice.
    const ax=N[a]+x,ay=N[a+1]+y,az=N[a+2]+z,dx=N[b]+x,dy=N[b+1]+y,dz=N[b+2]+z,ex=N[c]+x,ey=N[c+1]+y,ez=N[c+2]+z;
    N[a]=ax;N[a+1]=ay;N[a+2]=az;N[b]=dx;N[b+1]=dy;N[b+2]=dz;N[c]=ex;N[c+1]=ey;N[c+2]=ez
  }
  for(let i=0;i<N.length;i+=3){const x=N[i],y=N[i+1],z=N[i+2],k=1/(Math.sqrt(x*x+y*y+z*z)||1);N[i]=x*k;N[i+1]=y*k;N[i+2]=z*k}
}
const G=T.BufferGeometry.prototype,slowNormals=G.computeVertexNormals,slowMatrix=G.applyMatrix4,slowBox=G.computeBoundingBox;
G.computeVertexNormals=function(this: T.BufferGeometry){
  const p=this.attributes.position,n=this.attributes.normal;
  if(!plain(p)||n&&(!plain(n)||n.normalized))return slowNormals.call(this);
  if(!n)this.setAttribute('normal',new T.BufferAttribute(new Float32Array(p.count*3),3));
  const o=this.attributes.normal as T.BufferAttribute;normals(p.array,this.index?this.index.array:null,o.array as Float32Array);o.needsUpdate=true
};
const n3=new T.Matrix3();
G.applyMatrix4=function(this: T.BufferGeometry,m: T.Matrix4){
  const p=this.attributes.position,n=this.attributes.normal,e=m.elements;
  if(!plain(p)||n&&(!plain(n)||n.normalized)||this.attributes.tangent||e[3]||e[7]||e[11]||e[15]!==1)return slowMatrix.call(this,m);
  const P=p.array,[a,b,c,,d,f,g,,h,i,j,,x0,y0,z0]=e;
  for(let k=0;k<P.length;k+=3){const x=P[k],y=P[k+1],z=P[k+2];P[k]=a*x+d*y+h*z+x0;P[k+1]=b*x+f*y+i*z+y0;P[k+2]=c*x+g*y+j*z+z0}
  p.needsUpdate=true;
  if(n){const N=n.array,[a,b,c,d,f,g,h,i,j]=n3.getNormalMatrix(m).elements;
    for(let k=0;k<N.length;k+=3){const u=N[k],v=N[k+1],w=N[k+2],x=a*u+d*v+h*w,y=b*u+f*v+i*w,z=c*u+g*v+j*w,s=1/(Math.sqrt(x*x+y*y+z*z)||1);N[k]=x*s;N[k+1]=y*s;N[k+2]=z*s}
    n.needsUpdate=true}
  if(this.boundingBox!==null)this.computeBoundingBox();
  if(this.boundingSphere!==null)this.computeBoundingSphere();
  return this
};
G.computeBoundingBox=function(this: T.BufferGeometry){
  const p=this.attributes.position;if(!plain(p)||this.morphAttributes.position||!p.count)return slowBox.call(this);
  const P=p.array;let a=Infinity,b=a,c=a,d=-a,e=d,f=d;
  for(let k=0;k<P.length;k+=3){const x=P[k],y=P[k+1],z=P[k+2];if(x<a)a=x;if(x>d)d=x;if(y<b)b=y;if(y>e)e=y;if(z<c)c=z;if(z>f)f=z}
  (this.boundingBox??=new T.Box3()).min.set(a,b,c);this.boundingBox.max.set(d,e,f)
};
// One corner per use, without the texture coordinates that nothing here reads.
export function loosen(g: Geometry): Geometry{
  if(!g.index)return g;
  const I=g.index.array,n=I.length,o=new T.BufferGeometry() as Geometry;
  for(const k in g.attributes){if(k==='uv')continue;const a=g.attributes[k],s=a.itemSize,A=a.array,B=new (A.constructor as Float32ArrayConstructor)(n*s);
    if(s===3)for(let i=0,j=0;i<n;i++){const q=I[i]*3;B[j++]=A[q];B[j++]=A[q+1];B[j++]=A[q+2]}
    else for(let i=0,j=0;i<n;i++)for(let c=0,q=I[i]*s;c<s;c++)B[j++]=A[q++];
    o.setAttribute(k,new T.BufferAttribute(B,s,a.normalized))}
  return o
}
// RoundedBoxGeometry without its texture coordinates: the unit box is worked out once per detail.
const units=new Map<number,{side: Int8Array; normal: Float32Array; exact: Float64Array}>();
export function roundedBox(w: number,h: number,d: number,segments: number,radius: number): Geometry{
  let u=units.get(segments);const t=segments*2+1;
  if(!u){const p=new T.BoxGeometry(1,1,1,t,t,t).toNonIndexed().attributes.position.array,half=.5/t,v=new T.Vector3();u={side:new Int8Array(p.length),normal:new Float32Array(p.length),exact:new Float64Array(p.length)};
    for(let i=0;i<p.length;i+=3){v.fromArray(p,i);for(let k=0;k<3;k++)u.side[i+k]=Math.sign(p[i+k]);v.x-=Math.sign(v.x)*half;v.y-=Math.sign(v.y)*half;v.z-=Math.sign(v.z)*half;v.normalize().toArray(u.exact,i);v.toArray(u.normal,i)}
    units.set(segments,u)}
  const r=Math.min(w/2,h/2,d/2,radius),s=1/2,x=w*s-r,y=h*s-r,z=d*s-r,{side:S,exact:E}=u,P=new Float32Array(S.length);
  for(let i=0;i<P.length;i+=3){P[i]=x*S[i]+E[i]*r;P[i+1]=y*S[i+1]+E[i+1]*r;P[i+2]=z*S[i+2]+E[i+2]*r}
  const g=new T.BufferGeometry() as Geometry;(g as {type: string}).type='RoundedBoxGeometry';
  g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(u.normal.slice(),3));return g
}
