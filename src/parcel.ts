// Models on their way between threads: plain arrays, moved and not copied.
import {BufferAttribute,BufferGeometry} from 'three';
interface Flat{flat:1;a:Record<string,[ArrayBufferView,number,boolean]>;i:ArrayBufferView|null;m:Record<string,[ArrayBufferView,number,boolean][]>;rel:boolean;groups:BufferGeometry['groups'];user:unknown}
const strip=(q: unknown)=>{const {array,itemSize,normalized}=q as BufferAttribute;return [array,itemSize,normalized] as [ArrayBufferView,number,boolean]};
const dress=([array,size,normal]: [ArrayBufferView,number,boolean])=>new BufferAttribute(array as Float32Array,size,normal);
const each=<A,B>(o: Record<string,A>,f: (a: A)=>B)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,f(v)]));
export function pack(v: unknown,move: Set<Transferable>): unknown{
  if(v instanceof BufferGeometry){
    const flat: Flat={flat:1,a:each(v.attributes,strip),i:v.index?v.index.array as ArrayBufferView:null,m:each(v.morphAttributes,l=>l!.map(strip)),rel:v.morphTargetsRelative,groups:v.groups,user:pack(v.userData,move)};
    for(const [q] of [...Object.values(flat.a),...Object.values(flat.m).flat()])move.add(q.buffer as ArrayBuffer);
    if(flat.i)move.add(flat.i.buffer as ArrayBuffer);
    return flat
  }
  if(ArrayBuffer.isView(v)){move.add(v.buffer as ArrayBuffer);return v}
  if(Array.isArray(v))return v.map(q=>pack(q,move));
  return v&&typeof v==='object'?each(v as Record<string,unknown>,q=>pack(q,move)):v
}
export function unpack(v: unknown): unknown{
  if(!v||typeof v!=='object'||ArrayBuffer.isView(v))return v;
  if(Array.isArray(v))return v.map(unpack);
  const f=v as Flat;if(!f.flat)return each(v as Record<string,unknown>,unpack);
  const g=new BufferGeometry();for(const k in f.a)g.setAttribute(k,dress(f.a[k]));
  if(f.i)g.setIndex(new BufferAttribute(f.i as Uint32Array,1));
  for(const k in f.m)g.morphAttributes[k as 'position']=f.m[k].map(dress);
  g.morphTargetsRelative=f.rel;g.groups=f.groups;g.userData=unpack(f.user) as Record<string,unknown>;return g
}
