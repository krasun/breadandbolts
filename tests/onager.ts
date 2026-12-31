// The onager: where it stops, the crews that shoot at it, its one new crew, and how the player hears of it.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Engine, RaiderType} from '../src/types.ts';
const shots=process.env.SHOTS;
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const result=await page.evaluate(()=>{
    const {S,V,assault,step,husks,height,pads}=G,random=Math.random;
    const reset=()=>{S.mode='end';G.begin();S.manual=1;G.god(true);husks.L.length=0;S.reinforce=1e9;S.clock=100;S.q=[];S.sent=9;S.phase='war'};
    const run=(n: number,until: ()=>unknown=()=>false)=>{let i=0;for(;i<n*30&&!until();i++){S.st=100;S.clock=100;step(1/30)}return i/30};
    const put=(side=-1)=>{assault.deploy('onager',side,true);return assault.engines.at(-1)!};
    const wipe=(m: Engine)=>m.crew.forEach(h=>G.killHusk(h,V(),'body','p'));
    const live=(m: Engine)=>m.crew.filter(h=>h.st==='crew').length;
    const squad=(m: Engine,types: string[],a=0)=>types.map((type,i)=>{
      const x=m.p.x+Math.cos(a)*(9+i*2),z=m.p.z+Math.sin(a)*(9+i*2),h=husks.spawn(type as RaiderType,V(x,height(x,z),z));G.plan(h);return h
    });
    // From each side: the ledge, and the nearest foundation.
    reset();
    const spots=[-1,0,1].map(side=>{const m=put(side);return [Math.hypot(m.p.x,m.p.z+12.8),Math.min(...pads.map(p=>Math.hypot(p.x-m.p.x,p.z-m.p.z)))]});

    // A forward tower leaves a runner 35 metres off for the crew, but not one close by, and orders come first.
    const aim=(gap: number,order: ''|'man'|'ground'='')=>{
      reset();for(const p of pads)if(p.tw)G.hurtTower(p.tw,999);
      S.nextBuild=0;const w=G.build(pads[5])||pads[5].tw!;run(20,()=>w.grow>=1&&w.men.every(h=>!h.way));
      const m=put();m.wait=99;const z=w.z-gap,h=husks.spawn('husk',V(w.x+6,height(w.x+6,z),z));
      h.st='cover';if(order==='man')w.focus=h;if(order==='ground')w.pt=h.p.clone();
      for(const q of w.men)q.fire=.1;G.arrowsClear();
      let shot;for(let i=0;i<150&&!shot;i++){h.p.set(w.x+6,height(w.x+6,z),z);h.st='cover';h.hp=1e6;m.wait=99;step(1/30);shot=G.arrows.find(a=>a.who==='g'&&Math.hypot(a.p.x-w.x,a.p.z-w.z)<9)}
      // West of the tower is the onager, east the runner.
      return shot?shot.v.x<0?'crew':'runner':'nobody'
    };
    const aims=[aim(35),aim(14),aim(35,'man'),aim(35,'ground')];

    // From all around, the new crew walks to its places instead of through the timber.
    const relief=[0,1,2,3,4,5].map(k=>{
      reset();for(const p of pads)if(p.tw)G.hurtTower(p.tw,999);
      const m=put();run(1);m.wait=.5;wipe(m);const one=squad(m,['husk'],k);
      const alone=(run(8),m.helpers.length);G.killHusk(one[0],V(),'body','p');
      squad(m,['husk','glint','husk','shield'],k);
      const pause=run(20,()=>live(m)>=1),wait=m.wait;run(15,()=>!m.helpers.length);const joined=live(m);
      wipe(m);squad(m,['husk','husk','husk'],k);run(12);
      return {alone,pause,wait,joined,again:live(m)+m.helpers.length}
    });
    // One that never reached its place stays where it stopped.
    reset();G.spawn('onager',-1);let m=assault.engines[0];
    if(!m.route.length){assault.deploy('onager',-1);m=assault.engines.at(-1)!}
    run(1);wipe(m);squad(m,['husk','husk','husk']);run(10);const stranded=m.helpers.length+live(m);

    // Three stones fell a tower, and the end screen says so.
    reset();m=put();run(.1);const tall=pads[0].tw!;tall.hp=30;m.wait=.01;run(12,()=>S.broken);
    const broken=S.broken;S.st=0;step(1/30);Math.random=random;
    return {spots,aims,relief,stranded,broken}
  });
  console.log(JSON.stringify(result));
  await page.waitForFunction(()=>{G.step(1/30);return G.S.mode==='end'});
  assert.doesNotMatch((await page.locator('#blurb').textContent())!,/onager/i);
  assert.match((await page.locator('#contributions').textContent())!,/Towers lost to onagers: 1/);
  // The banner lets the wave's own pass first, and a dead crew cancels it.
  const banner=await page.evaluate(()=>{
    const {S}=G,seen: string[]=[],read=(n: number)=>{for(let i=0;i<n*30;i++){G.husks.L.forEach(h=>{h.hp=1e6});S.st=100;G.step(1/30);const m=document.getElementById('msg')!,t=m.style.opacity==='1'?m.textContent!:'';if(t&&t!==seen.at(-1))seen.push(t)}};
    G.begin();S.manual=1;G.god(true);S.reinforce=1e9;S.q=[];S.sent=9;S.phase='war';S.clock=187;
    G.wave(3);G.assault.deploy('onager',-1,true);read(9);G.draw();return seen
  });
  console.log(banner);
  assert.equal(banner.length,2);assert.match(banner[0],/The masked host/);assert.match(banner[1],/Onager in range/);
  if(shots){await page.waitForTimeout(400);await page.evaluate(()=>{G.assault.deploy('ballista',0,true);G.assault.deploy('onager',1,true);for(let i=0;i<6;i++)G.step(1/30);G.draw()});await page.screenshot({path:shots+'/onager.png'})}
  assert.deepEqual(errors,[]);
  for(const [ledge,pad] of result.spots){assert.ok(ledge<142,'too far from the ledge');assert.ok(pad>40&&pad<57,'wrong reach: '+pad)}
  assert.deepEqual(result.aims,['crew','runner','runner','runner']);
  for(const r of result.relief){
    assert.equal(r.alone,0);assert.ok(r.joined>=2&&r.joined<=3);assert.ok(r.wait>7);assert.equal(r.again,0)
  }
  assert.equal(result.stranded,0);assert.equal(result.broken,1);
  console.log('Passed: the onager, its new crew and the towers that reach it.')
}finally{await browser.close()}
