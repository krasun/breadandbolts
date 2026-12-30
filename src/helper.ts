// The script of a helper thread. It builds one group of models and hands them over.
import {outfits} from './body.ts';
import {weave} from './cloth.ts';
import {GATES} from './place.ts';
import {shapes} from './engines.ts';
import {pack} from './parcel.ts';
import {parts} from './parts.ts';
import {grain} from './wagons.ts';
import {store} from './shelf.ts';
import type {Shelf} from './shelf.ts';
import {indexed} from './weld.ts';
import {arbalestShapes} from './weapons.ts';

export interface Order{job:string;shelf:Shelf|null;ahead:boolean}
const JOBS: Record<string,()=>object>={
  people:()=>({outfits:outfits(GATES),parts:Object.fromEntries(Object.entries(parts()).map(([k,g])=>[k,indexed(g)]))}),
  arbalest:()=>({arbalest:arbalestShapes()}),
  // The grain of the timber goes on from where the wagons leave it.
  engines:()=>{grain(GRAIN);return {swatches:weave(),engines:Object.fromEntries(['ram','onager','ballista'].map(k=>[k,{shapes:shapes(k),grain:grain()}]))}}
};
const GRAIN=1133390578;
const post=postMessage as (v: unknown,move: Transferable[])=>void;
post('up',[]);
// The site keeps what was made, see shelf.ts. Ahead of a visit it is only stored.
onmessage=async e=>{
  const {job,shelf,ahead}=e.data as Order,move=new Set<Transferable>(),made=pack(JOBS[job](),move);
  if(ahead){await store('models',shelf!,{role:job,made});return post({},[])}
  let copy;try{if(shelf)copy=structuredClone(made)}catch{}
  post({made},[...move]);
  if(copy)await store('models',shelf!,{role:job,made:copy});
  close()
};
