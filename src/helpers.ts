// Helper threads make the people, the weapon and the engines while the page builds the world.
import {BUILT} from './built.ts';
import {LIGHT} from './light.ts';
import {GATES} from './place.ts';
import {unpack} from './parcel.ts';
const jobs=['arbalest','people','engines'];
let ready=()=>{};
// The first step of a worker needs this thread for a moment, so the long work here waits for it.
let up=0;
const first=new Promise<void>(done=>{ready=()=>{if(++up===jobs.length)done()}});
export const running=()=>LIGHT||typeof Worker==='undefined'?Promise.resolve():Promise.race([first,new Promise<void>(done=>{setTimeout(done,250)})]);
let url='';
function start(job: string){
  return new Promise<void>(done=>{
    let w: Worker;
    try{w=new Worker(url)}catch{return done()}
    const end=()=>{w.terminate();done()};
    w.onerror=end;
    // One that never answers must not hold up the game.
    setTimeout(end,15000);
    w.onmessage=e=>{if(e.data==='up')return ready();Object.assign(BUILT,unpack(e.data.made));end()};
    w.postMessage(job)
  })
}
// Without workers everything is still made on this thread, later.
export const helped: Promise<unknown>=LIGHT||typeof Worker==='undefined'?Promise.resolve():Promise.race([(globalThis as unknown as {ME: ()=>Promise<string>}).ME(),new Promise<never>((_,fail)=>{setTimeout(fail,15000)})]).then(async me=>{
  url=URL.createObjectURL(new Blob([GATES?'var PLACE="mountain-gates";':'',me],{type:'text/javascript'}));
  await Promise.all(jobs.map(start));
  URL.revokeObjectURL(url)
}).catch(()=>{});
