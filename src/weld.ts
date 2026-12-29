// Parts are built as loose triangles. Give a finished model an index, so the graphics card works out
// each corner once. Only corners alike to the last bit are joined, and the triangles keep their order,
// so the picture and every draw range stay as they were.
import * as T from 'three';
export function indexed<G extends T.BufferGeometry>(g: G): G{
  if(g.index||Object.keys(g.morphAttributes).length)return g;
  const names=Object.keys(g.attributes),n=g.attributes.position.count,size=1<<(33-Math.clz32(n)),table=new Int32Array(size).fill(-1),index=new Uint32Array(n),first=new Uint32Array(n);
  const data: {a:T.BufferAttribute;w:Uint32Array;k:number}[]=[];
  for(const name of names){const a=g.attributes[name] as T.BufferAttribute;if(!(a.array instanceof Float32Array))return g;data.push({a,w:new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length),k:a.itemSize})}
  let count=0;
  for(let i=0;i<n;i++){
    let h=0;for(const {w,k} of data)for(let e=i*k,end=e+k;e<end;e++){h=Math.imul(h^w[e],0x9e3779b1);h^=h>>>15}
    let s=h&(size-1);
    for(;;s=(s+1)&(size-1)){
      const at=table[s];if(at<0){table[s]=count;first[count]=i;index[i]=count++;break}
      const j=first[at];let same=true;
      for(const {w,k} of data){for(let e=0;e<k;e++)if(w[i*k+e]!==w[j*k+e]){same=false;break}if(!same)break}
      if(same){index[i]=at;break}
    }
  }
  if(count>n*.9)return g;
  for(const {a,w,k} of data){const o=new Uint32Array(count*k);for(let i=0;i<count;i++)for(let e=0;e<k;e++)o[i*k+e]=w[first[i]*k+e];g.setAttribute(names[data.findIndex(d=>d.a===a)],new T.BufferAttribute(new Float32Array(o.buffer),k,a.normalized))}
  g.setIndex(new T.BufferAttribute(count<65536?new Uint16Array(index):index,1));return g
}
