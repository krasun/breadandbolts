// Runs in a worker: shapes one part of the world and hands the bare numbers to the page (see crew.ts).
import * as T from 'three';
import {seedNow,reseed} from './core.ts';
import {SOLIDS} from './bodies.ts';
import {herd,convoy,grain} from './wagons.ts';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildWorld,layGround,tiles,joinStill,heights,OBST,COL,STATION,skin,height} from './world.ts';
import {flood} from './water.ts';
import {pack,strip,revive} from './crew.ts';
import {indexed} from './weld.ts';
import {sand,stands} from './pula.ts';
import {fields, orchard} from './tuscany.ts';
import {ARENA,GREEN,HOME,SHIP} from './place.ts';
import {cliffs} from './coast.ts';
import {store} from './shelf.ts';
import type {Part,Shelf} from './shelf.ts';
import type {Job} from './crew.ts';
import type {Bare} from './crew.ts';

type Rest=Parameters<NonNullable<NonNullable<Parameters<typeof buildWorld>[2]>['places']>>[0];
// index.html says where this world is kept, if at all. Ahead of a visit it is only stored.
const {SHELF,AHEAD}=globalThis as {SHELF?: Shelf | null;AHEAD?: boolean};
const start=performance.now(),post=(o: unknown,list: Transferable[])=>(postMessage as (m: unknown,t: Transferable[])=>void)(o,list);
// The page takes the numbers away, so the copy to store is made first.
async function send(o: Part,list: Transferable[]){
  if(AHEAD){await store('worlds',SHELF!,o);post({role:'stored'},[]);return}
  let copy;try{if(SHELF)copy=structuredClone(o)}catch{}
  post(o,list);
  if(copy)await store('worlds',SHELF!,copy);
  close()
}
const times=()=>[performance.timeOrigin+start,performance.timeOrigin+performance.now()];
const next=<K>(port: MessagePort)=>new Promise<K>(r=>{port.onmessage=e=>r(e.data)});
async function work(e: MessageEvent){
  const {role,port}=e.data as Job,scene=new T.Scene();
  if((HOME||ARENA)&&role==='ground'){
    const rim=(HOME?fields:sand)(scene).rim.image.data,p=pack(scene);
    await send({role,...p.data,rim,times:times()},[...p.list,rim.buffer as ArrayBuffer])
  }else if((HOME||ARENA)&&role==='convoy'){
    (HOME?orchard:stands)(scene);
    const p=pack(scene);await send({role,...p.data,after:[],times:times()},p.list)
  }else if(role==='ground'){
    const heaps=next<Bare>(port),out={} as {rim: T.DataTexture},{vast,near}=layGround(scene,skin('rock') as T.MeshStandardMaterial,out);
    tiles(scene,vast,70);near.userData.dry=true;
    near.geometry=mergeGeometries([near.geometry,revive(await heaps)]);tiles(scene,near,24,true);
    const p=pack(scene),rim=out.rim.image.data;await send({role,...p.data,rim,times:times()},[...p.list,rim.buffer as ArrayBuffer])
  }else if(role==='convoy'&&GREEN){
    // No wagons here, so this one shapes the river, or the sea and its cliffs.
    const river=flood(height);if(SHIP)cliffs(scene);
    const p=pack(scene);await send({role,...p.data,after:[],river,times:times()},[...p.list,river.P.buffer as ArrayBuffer,river.D.buffer as ArrayBuffer,river.I.buffer as ArrayBuffer])
  }
  else if(role==='convoy'){
    // The body of the ox needs no dice, so it is ready by the time they arrive.
    const dice=next<number>(port);herd();reseed(await dice);
    const still: [T.BufferGeometry,T.Matrix4][]=[];convoy(k=>still.push([indexed(k.done()),new T.Matrix4()]));
    const after=[seedNow(),grain()],all=await next<{g: Bare | null; m: number[]}[]>(port);
    const batch=joinStill(all.map(({g,m})=>[g?revive(g):still.shift()![0],new T.Matrix4().fromArray(m)]));
    scene.add(batch);const p=pack(scene);await send({role,...p.data,after,times:times()},p.list)
  }else{
    const calls: [number,number,number,boolean | undefined][]=[],o=OBST.length,after: number[]=[],[toGround,toConvoy]=e.ports;
    const out=buildWorld(scene,{convoy:(x,z,yaw,ox)=>calls.push([x,z,yaw,ox])},{role,
      heaps:g=>{const b=strip(g);toGround.postMessage(b.data,b.list)},seed:s=>toConvoy.postMessage(s),
      dealt:(...a)=>after.push(...a),
      places:(still: Rest)=>{const list: Transferable[]=[];toConvoy.postMessage(still.map(([g,m])=>{const b=g&&strip(g);if(b)list.push(...b.list);return{g:b&&b.data,m:m.toArray()}}),list)}});
    const p=pack(scene),h=heights();
    await send({role,...p.data,calls,heights:h,solids:SOLIDS,obst:OBST.slice(o),col:COL,after,seed:seedNow(),lot:grain(),station:STATION.y,
      cover:out.cover.map(v=>v.toArray()),mine:out.mine.toArray(),brazier:out.brazier.toArray(),solid:out.solid.slice(0,11),times:times()},[...p.list,h.buffer])
  }
}
// A failure in here is no error of the Worker by itself, so it is told.
onmessage=e=>{work(e).catch(()=>post({role:'failed'},[]))};
