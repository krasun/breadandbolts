// Follow-up groups must set out earlier for a sharp shot and later for a struggling one.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Queued} from '../src/types.ts';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:640,height:360}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  // Hold form and health steady, clear the field so the crowd limit never interferes, and note departures.
  const run=(form: number,health: number)=>page.evaluate(([form,health])=>{
    const {S,husks}=G;if(S.mode==='play')(G as unknown as {end?: ()=>void}).end?.();
    S.mode='end';G.begin();S.manual=1;G.god(true);
    const out=[],start=S.form;let old: Queued[]=[];
    for(let i=0;i<299*30&&!S.over;i++){
      S.form=form;S.st=health;G.step(1/30);
      for(const q of old)if(!S.q.includes(q))out.push([q.wave,q.type,!!q.group,S.clock-q.at,q.group?.shift??0]);
      old=[...S.q];
      for(const h of husks.L)if(h.st!=='dead')G.killHusk(h,G.V(),'body','x');
    }
    return {out,start,clock:S.clock}
  },[form,health]);
  // Real bolts must feed the form.
  const bolts=await page.evaluate(()=>{
    const {S}=G;G.begin();S.manual=1;G.god(true);
    const shoot=()=>{G.loose(G.V(0,60,0),G.V(0,1,0),80,{who:'p',x:true,o:G.V(0,60,0)});for(let i=0;i<300;i++){S.st=100;G.step(1/30)}return S.form};
    const practice=shoot();while(S.phase!=='war'){S.st=100;G.step(1/30)}
    return {practice,war:shoot()}
  });
  console.log(bolts);
  assert.equal(bolts.practice,.5);assert.ok(bolts.war<.5);
  for(const [form,health,want] of [[.5,100,0],[1,100,-4],[0,100,6],[1,40,0]]){
    const {out,start,clock}=await run(form,health);
    const moved=out.filter(x=>x[2]),fixed=out.filter(x=>!x[2]);
    console.log({form,health,want,clock,moved:moved.length,fixed:fixed.length,start});
    assert.equal(start,.5);assert.ok(clock>290&&moved.length>50&&fixed.length>30);
    for(const x of moved)assert.ok(Math.abs(+x[4]-want)<1e-6&&Math.abs(+x[3]-want)<.1,JSON.stringify(x));
    for(const x of fixed)assert.ok(Math.abs(+x[3])<.1,JSON.stringify(x));
  }
  assert.deepEqual(errors,[]);
  console.log('Passed: pressure follows form and caravan health.')
}finally{await browser.close()}
