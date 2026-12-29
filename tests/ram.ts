// The ram destroys the caravan on arrival, and raiders may replace its dead pushers.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Engine, RaiderType} from '../src/types.ts';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1024,height:640}});
  const errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const result=await page.evaluate(()=>{
    const {S,V,assault,step,begin,spawn,husks,height}=G,random=Math.random;
    function setup(){
      S.mode='end';begin();S.manual=1;G.god(true);
      for(const p of G.pads)if(p.tw)G.hurtTower(p.tw,100);
      husks.L.length=0;S.reinforce=1e9;
      spawn('ram');
      return assault.engines[0]
    }
    const run=(n: number,until: ()=>unknown=()=>false)=>{for(let i=0;i<n*30&&!until();i++)step(1/30)};
    const wipe=(m: Engine)=>m.crew.forEach(h=>G.killHusk(h,V(),'body','p'));
    const live=(m: Engine)=>m.crew.filter(h=>h.st!=='dead').length;
    // Three helpers start on one side, so at least one has to go around.
    const squad=(m: Engine,types: string[])=>types.map((type,i: number)=>{
      const x=m.p.x-9-i*2,z=m.p.z+i,h=husks.spawn(type as RaiderType,V(x,height(x,z),z));
      G.plan(h);return h
    });
    const out={} as {early: (number | boolean)[]; before: number; arrival: (number | boolean)[]; after: number; breached: number; called: number; shield: boolean; joined: number; moved: boolean; abandoned: (number | boolean | undefined)[]; helped: number};
    let m=setup();
    // Guards sometimes kill a full crew at the wagons, so keep luck out of the arrival check.
    m.crew.forEach(h=>h.hp=1e3);
    run(20);out.early=[S.st,!!S.over];
    run(15,()=>{out.before=S.kills;return S.over});out.arrival=[S.st,!!S.over,m.p.z];
    out.after=S.kills;

    // With normal health, an untouched ram usually gets past the guards.
    out.breached=0;
    for(let i=0;i<12;i++){
      m=setup();run(i*.1);m=setup();
      run(45,()=>S.over||!live(m));
      if(S.over)out.breached++
    }

    m=setup();run(3);wipe(m);
    const team=squad(m,['husk','glint','lob','husk','shield']);
    const z=m.p.z;
    Math.random=()=>.5; // Below the 60% threshold: three volunteers.
    run(2.6,()=>m.helpers.length);
    out.called=m.helpers.length;out.shield=!!team[4].haul;
    Math.random=random;
    run(15,()=>live(m)===3);
    out.joined=live(m);
    run(2);out.moved=m.p.z>z+1;
    wipe(m);
    Math.random=()=>.9; // Above the threshold: the ram is left for good.
    squad(m,['husk','husk']);
    run(4);Math.random=random;
    const stop=m.p.z;
    run(10);
    out.abandoned=[m.abandoned,m.helpers.length,live(m),m.p.z===stop,!!S.over];

    // Real dice: both outcomes must occur.
    out.helped=0;
    for(let i=0;i<40;i++){
      m=setup();run(.2);wipe(m);squad(m,['husk','husk']);
      run(3,()=>m.helpers.length||m.abandoned);
      if(m.helpers.length)out.helped++
    }
    return out
  });
  console.log(result);
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.early,[100,false]);
  assert.deepEqual([result.arrival[0],result.arrival[1]],[0,true]);
  assert.ok(Math.abs(+result.arrival[2]+70)<.01);
  assert.equal(result.after,result.before); // The blast itself earns no kills.
  assert.ok(result.breached>=5);
  assert.deepEqual([result.called,result.shield,result.joined,result.moved],[3,false,3,true]);
  assert.deepEqual(result.abandoned,[true,0,0,true,false]);
  assert.ok(result.helped>8&&result.helped<39);
}finally{await browser.close()}
