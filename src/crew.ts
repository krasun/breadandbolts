// The page's side of the workers that shape the world: start them early, then dress what they send.
import * as T from 'three';
import {reseed} from './core.ts';
import {grain} from './wagons.ts';
import {solid,SOLIDS} from './bodies.ts';
import {pools} from './water.ts';
import type {Flood} from './water.ts';
import {OBST,COL,STATION,height,takeHeights,skin} from './world.ts';
import type {Solid} from './types.ts';
import type {World} from './world.ts';

export interface Job{role:'ground'|'convoy'|'rest';port:MessagePort}
interface Attr{a: T.TypedArray; s: number}
export interface Bare{at: Record<string,number>; ix: number; type: string; ball?: number[]; box?: number[]; attrs: Attr[]}
type Shape=Omit<Bare,'attrs'>;
interface Thing{kind: 'mesh'|'many'|'batch'|'mark'; mark?: string; g: number; skin: string; p: number[]; q: number[]; cast: boolean; take: boolean; data: Record<string,unknown>; m?: number; ball?: number[]; infos?: unknown[]; seen?: unknown[]; next?: number[]}
interface Packed{attrs: Attr[]; shapes: Shape[]; things: Thing[]}

const sphere=(s?: T.Sphere | null)=>s?[...s.center.toArray(),s.radius]:undefined,ball=(a: number[])=>new T.Sphere(new T.Vector3(a[0],a[1],a[2]),a[3]);
const box=(b?: T.Box3 | null)=>b?[...b.min.toArray(),...b.max.toArray()]:undefined,unbox=(a: number[])=>new T.Box3(new T.Vector3(a[0],a[1],a[2]),new T.Vector3(a[3],a[4],a[5]));
function packer(){
  const attrs: Attr[]=[],seen=new Map<unknown,number>(),shapes: Shape[]=[],known=new Map<T.BufferGeometry,number>();
  const attr=(a: {array: T.TypedArray; itemSize: number} | null)=>{if(!a)return -1;let i=seen.get(a);if(i===undefined){i=attrs.length;seen.set(a,i);attrs.push({a:a.array,s:a.itemSize})}return i};
  const shape=(g: T.BufferGeometry)=>{let i=known.get(g);if(i===undefined){i=shapes.length;known.set(g,i);const at: Record<string,number>={};for(const k in g.attributes)at[k]=attr(g.attributes[k] as T.BufferAttribute);shapes.push({at,ix:attr(g.index),type:g.type,ball:sphere(g.boundingSphere),box:box(g.boundingBox)})}return i};
  return {attrs,shapes,attr,shape,list:()=>[...new Set(attrs.map(a=>a.a.buffer as ArrayBuffer))]}
}
export function strip(g: T.BufferGeometry){const p=packer();p.shape(g);return{data:{...p.shapes[0],attrs:p.attrs} as Bare,list:p.list()}}
const attribute=({a,s}: Attr)=>new T.BufferAttribute(a,s);
function shapeOf(b: Shape,attrs: T.BufferAttribute[]){const g=new T.BufferGeometry();for(const k in b.at)g.setAttribute(k,attrs[b.at[k]]);if(b.ix>=0)g.setIndex(attrs[b.ix]);if(b.ball)g.boundingSphere=ball(b.ball);if(b.box)g.boundingBox=unbox(b.box);return g}
export const revive=(b: Bare)=>shapeOf(b,b.attrs.map(attribute));
interface Batch extends T.BatchedMesh{_geometryInfo: {boundingBox: T.Box3 | null; boundingSphere: T.Sphere | null}[]; _instanceInfo: unknown[]; _geometryCount: number; _nextVertexStart: number; _nextIndexStart: number; _geometryInitialized: boolean; _maxVertexCount: number; _maxIndexCount: number; _matricesTexture: T.DataTexture}
export function pack(scene: T.Scene){
  const p=packer(),things=scene.children.map((o): Thing=>{
    const m=o as T.Mesh,i=o as T.InstancedMesh,b=o as unknown as Batch;
    if(o.userData.mark)return{kind:'mark',mark:o.userData.mark} as Thing;
    const t: Thing={kind:i.isInstancedMesh?'many':b.isBatchedMesh?'batch':'mesh',g:p.shape(m.geometry),skin:(m.material as T.Material).userData.skin,p:o.position.toArray(),q:o.quaternion.toArray(),cast:o.castShadow,take:o.receiveShadow,data:o.userData};
    if(i.isInstancedMesh){t.m=p.attr(i.instanceMatrix);t.ball=sphere(i.boundingSphere)}
    if(b.isBatchedMesh){t.m=p.attr({array:b._matricesTexture.image.data as Float32Array,itemSize:4});t.seen=b._instanceInfo;t.next=[b._nextVertexStart,b._nextIndexStart,b._maxVertexCount,b._maxIndexCount];
      t.infos=b._geometryInfo.map(g=>({...g,boundingBox:box(g.boundingBox)||null,boundingSphere:sphere(g.boundingSphere)||null}))}
    return t});
  return{data:{attrs:p.attrs,shapes:p.shapes,things} as Packed,list:p.list()}
}
const skins=new Map<string,T.Material>(),dress=(k: string)=>{let m=skins.get(k);if(!m)skins.set(k,m=skin(k));return m};
function unpack(p: Packed,add: (o: T.Object3D)=>void,marks: Record<string,()=>void>={}){
  const attrs=p.attrs.map(attribute),shapes=p.shapes.map(s=>shapeOf(s,attrs));
  for(const t of p.things){
    if(t.kind==='mark'){marks[t.mark!]();continue}
    const g=shapes[t.g],mat=dress(t.skin);let o: T.Mesh;
    if(t.kind==='many'){const a=p.attrs[t.m!].a as Float32Array,n=new T.InstancedMesh(g,mat,0);n.instanceMatrix=new T.InstancedBufferAttribute(a,16);n.count=a.length/16;n.boundingSphere=ball(t.ball!);o=n}
    else if(t.kind==='batch'){const [v,i,most,index]=t.next!,b=new T.BatchedMesh(t.seen!.length,most,index,mat) as Batch;b.geometry=g;b._geometryInitialized=true;b._instanceInfo=t.seen!;b._geometryCount=t.infos!.length;b._nextVertexStart=v;b._nextIndexStart=i;
      b._geometryInfo=(t.infos as {boundingBox: number[] | null; boundingSphere: number[] | null}[]).map(q=>({...q,boundingBox:q.boundingBox&&unbox(q.boundingBox),boundingSphere:q.boundingSphere&&ball(q.boundingSphere)}));
      (b._matricesTexture.image.data as Float32Array).set(p.attrs[t.m!].a as Float32Array);b._matricesTexture.needsUpdate=true;b.perObjectFrustumCulled=true;b.sortObjects=b.frustumCulled=false;o=b}
    else o=new T.Mesh(g,mat);
    o.position.fromArray(t.p);o.quaternion.fromArray(t.q as [number,number,number,number]);o.castShadow=t.cast;o.receiveShadow=t.take;Object.assign(o.userData,t.data);add(o)
  }
}
interface Ground extends Packed{rim: Uint16Array<ArrayBuffer>}
interface Convoy extends Packed{after: number[]; river?: Flood}
interface Rest extends Packed{calls: [number,number,number,boolean?][]; heights: Float32Array<ArrayBuffer>; solids: Solid[]; obst: typeof OBST; col: typeof COL; after: number[]; seed: number; lot: number; station: number; cover: number[][]; mine: number[]; brazier: number[]; solid: World['solid']}
export type Parts=[Ground,Convoy,Rest];
// Put the parts together exactly as buildWorld() would have left them.
export function openParts([ground,herd,rest]: Parts,scene: T.Scene,contacts: {convoy:(x: number,z: number,yaw: number,ox?: boolean)=>void}): World{
  takeHeights(rest.heights);STATION.y=rest.station;reseed(rest.seed);grain(rest.lot);
  for(const o of rest.solids)solid(o);OBST.push(...rest.obst);COL.push(...rest.col);for(const c of rest.calls)contacts.convoy(...c);
  const add=(o: T.Object3D)=>{scene.add(o)},v=(a: number[])=>new T.Vector3().fromArray(a),rim=new T.DataTexture(ground.rim,256,256,T.RedFormat,T.HalfFloatType);rim.minFilter=rim.magFilter=T.LinearFilter;rim.needsUpdate=true;
  let water;unpack(rest,add,{ground:()=>unpack(ground,add),water:()=>{water=pools(scene,height,herd.river)},batch:()=>unpack(herd,add)});
  return{rim,cover:rest.cover.map(v),mine:v(rest.mine),brazier:v(rest.brazier),ground:[],water,solid:[...rest.solid,...SOLIDS.filter(o=>o.rock&&Math.hypot(o.x,o.z-2)<22)]} as unknown as World
}
// Null when a worker cannot run or its dice fell differently. Then the page does the work itself.
export function crewWork(wanted: boolean): Promise<Parts | null>{
  return new Promise<Parts | null>(done=>{
    const crew=typeof CREW==='undefined'?undefined:CREW,parts: {ground?: Ground; convoy?: Convoy; rest?: Rest}={};if(!crew)return done(null);
    const end=(p: Parts | null)=>{crew.done=true;crew.hear=()=>{};
      // Workers that did their part store it and then close themselves.
      if(!p)for(const w of crew.workers)w.terminate();done(p)};
    const hear=(n: {role: string})=>{
      if(n.role==='failed')return end(null);
      Object.assign(parts,{[n.role]:n});const {ground,convoy,rest}=parts;
      if(!ground||!convoy||!rest)return;
      if(convoy.after.join()===rest.after.join())return end([ground,convoy,rest]);
      end(null);forgetStored()
    };
    if(!wanted)return end(null);
    crew.hear=hear;crew.news.forEach(hear);
    // A stalled download or a worker that never answers must not hold up the game.
    setTimeout(()=>{if(!crew.done)end(null)},15000)
  })
}
