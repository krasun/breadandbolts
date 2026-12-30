// Helper threads make the people, the weapon and the engines while the page builds the world.
import {BUILT} from './built.ts';
import {LIGHT} from './light.ts';
import {GATES} from './place.ts';
import {unpack} from './parcel.ts';
import type {Order} from './helper.ts';
import type {Shelf} from './shelf.ts';
const jobs=['arbalest','people','engines'];
let ready=()=>{};
// The first step of a worker needs this thread for a moment, so the long work here waits for it.
let up=0;
const first=new Promise<void>(done=>{ready=()=>{if(++up===jobs.length)done()}});
export const running=()=>LIGHT||typeof Worker==='undefined'?Promise.resolve():Promise.race([first,new Promise<void>(done=>{setTimeout(done,250)})]);
let game: Promise<string>|undefined;
const script=()=>game||=(globalThis as unknown as {ME: ()=>Promise<string>}).ME();
// The version of the game is in the name of its file. The single file has none and stores nothing.
const version=typeof document==='undefined'?'':/([\da-f]{16})-game\.js/.exec((document.currentScript as HTMLScriptElement|null)?.src??'')?.[1];
const shelf=(gates: boolean): Shelf|null=>version?[version,gates?'mountain-gates':'desert']:null;
function start(url: string,order: Order,made: (o: unknown)=>void){
  return new Promise<void>(done=>{
    let w: Worker;
    try{w=new Worker(url)}catch{return done()}
    const fail=()=>{w.terminate();done()};
    w.onerror=fail;
    // One that never answers must not hold up the game.
    const late=setTimeout(fail,15000);
    // It closes itself once it has stored what it made.
    w.onmessage=e=>{if(e.data==='up')return ready();clearTimeout(late);if(order.ahead)w.terminate();else made(e.data.made);done()};
    w.postMessage(order)
  })
}
async function work(gates: boolean,ahead: boolean,made: (o: unknown)=>void=()=>{}){
  const url=URL.createObjectURL(new Blob([gates?'var PLACE="mountain-gates";':'',await script()],{type:'text/javascript'}));
  await Promise.all(jobs.map(job=>start(url,{job,shelf:shelf(gates),ahead},made)));
  URL.revokeObjectURL(url)
}
const take=(o: unknown)=>{Object.assign(BUILT,unpack(o))};
const able=()=>!LIGHT&&typeof Worker!=='undefined';
// Without workers everything is still made on this thread, later.
export const helped: Promise<unknown>=!able()?Promise.resolve():(async()=>{
  const at=shelf(GATES),kept=at&&await stored('models',at);
  if(kept){for(const {made} of kept as unknown as {made: unknown}[])take(made);jobs.forEach(ready);return}
  await Promise.race([script(),new Promise<never>((_,fail)=>{setTimeout(fail,15000)})]);
  await work(GATES,false,take)
})().catch(()=>{});
// Makes the models of the other place while the player thinks about going there.
let ahead: Promise<unknown>|undefined;
export const helpAhead=()=>ahead||=(async()=>{
  const at=able()&&shelf(!GATES);
  if(at&&!await stored('models',at,true))await work(!GATES,true)
})().catch(()=>{});
