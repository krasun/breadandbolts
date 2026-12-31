// Towers lose life out of sight of the HUD. The damage shows on the timber, and a lost tower collapses.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Husk} from '../src/types.ts';
import type {Tower} from '../src/towers.ts';
// What this check leaves on the page for its later steps.
interface Tools {
  run: (s: number) => void;
  stone: (w: Tower) => void;
  whole: (w: Tower) => number;
  crew: Husk[];
}
declare const window: Window & typeof globalThis & Tools;
declare const run: Tools['run'], stone: Tools['stone'], whole: Tools['whole'], crew: Tools['crew'];
const shots=process.env.SHOTS;
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  await page.evaluate(()=>{
    const {S,V}=G;G.begin();S.manual=1;G.god(true);S.reinforce=1e9;S.tut=0;
    window.run=(s: number)=>{for(let i=0;i<s*60;i++){G.husks.L.length=0;G.step(1/60)}G.draw()};
    // Throw one stone at the timber below the deck, clear of the crew.
    window.stone=w=>{
      const o=V(w.x+4,w.y+3,w.z-25);
      G.loose(o,G.lob(o,V(w.x,w.y+3.5,w.z),55),55,{who:'e',stone:true,dmg:9});run(.6)
    };
    // Share of the tower's pieces still standing.
    window.whole=w=>w.n/w.parts.length;
    run(.1)
  });
  await page.waitForSelector('#load',{state:'detached'});
  const shot=async (n: string)=>{if(shots){await page.waitForTimeout(500);await page.screenshot({path:`${shots}/${n}.png`})}};
  const share=()=>page.evaluate(()=>window.whole(G.pads[0].tw!));

  assert.equal(await share(),1);await shot('intact');
  const hp=await page.evaluate(()=>{const w=G.pads[0].tw;stone(w!);return w!.hp});
  assert.equal(hp,56);
  // Damage breaks pieces off step by step, on that tower alone.
  await page.evaluate(()=>{G.hurtTower(G.pads[0].tw!,17);run(1)});
  const mid=await share();
  assert.ok(mid<.9&&mid>.4,'two thirds of life leaves '+mid);
  await shot('worn');
  await page.evaluate(()=>{G.hurtTower(G.pads[0].tw!,23);run(1)});
  const low=await share();
  assert.ok(low<mid-.2,'low life leaves '+low);
  assert.equal(await page.evaluate(()=>whole(G.pads[1].tw!)),1);
  await shot('ledge');

  // Direction follows the camera. Even a hit to a post behind you is visible.
  await page.evaluate(()=>{G.S.yaw=Math.PI;run(.05)});
  assert.match((await page.textContent('#watch'))!,/^[←→] Tower I may fall/);
  await page.evaluate(()=>{G.S.yaw=0;run(.05)});
  // The occupied post takes priority, and a damaged marker keeps its crew count.
  await page.evaluate(()=>{G.enter(G.pads[0].tw!);run(.1)});await shot('inside');
  assert.equal(await page.textContent('#watch'),'Tower I may fall. Tab to move.');
  await page.evaluate(()=>{G.view('cmd');run(.1)});
  assert.deepEqual(await page.locator('.pd.fort:visible b').allTextContents(),['2','2']);
  assert.equal(await page.getAttribute('.pd.fort.low','aria-label'),'Tower I, 16 of 60 health, 2 crew');
  assert.equal(await page.locator('.pd.fort.low').evaluate(e=>e.style.getPropertyValue('--life')),'27%');
  await page.evaluate(()=>{const w=G.pads[0].tw!;G.hurtTower(w,1);w.burn=1;run(.05)});
  assert.ok(await page.isVisible('.pd.low.burning.struck'));
  await page.evaluate(()=>{G.pads[0].tw!.burn=0;run(.3)});
  assert.equal(await page.locator('.pd.burning,.pd.struck').count(),0);
  await shot('command');

  // Repairs put the pieces back over a few seconds.
  await page.evaluate(()=>{G.view('archer');for(let i=0;i<4;i++)G.pads[0].tw!.repair(15);run(.5)});
  const mending=await share();
  assert.ok(mending>low&&mending<1);
  await page.evaluate(()=>run(8));
  assert.equal(await share(),1);

  // The last hit takes the crew down and leaves a collapsing wreck, then a free foundation.
  await page.evaluate(()=>{const w=G.pads[0].tw;w!.hp=2;window.crew=[...w!.men];stone(w!)});
  assert.deepEqual(await page.evaluate(()=>[!!G.pads[0].tw,G.wrecks.length,crew.map(h=>h.st)]),[false,1,['dead','dead']]);
  await page.evaluate(()=>run(.4));await shot('collapse');
  assert.match((await page.textContent('#feed'))!,/Tower I lost · Rebuild in 32s/);
  await page.evaluate(()=>run(2));await shot('rubble');
  assert.equal(await page.evaluate(()=>G.wrecks.length),0);
  await page.evaluate(()=>{G.view('cmd');run(.1)});
  assert.match(await page.locator('.pd.rubble').innerText(),/^30s$/);
  await page.evaluate(()=>{G.view('archer');run(.1)});
  // The bodies reach the ground instead of hanging where the deck was.
  assert.ok(await page.evaluate(()=>crew.every(h=>h.pts[0].y-G.height(h.pts[0].x,h.pts[0].z)<1)));
  // Replaying during a collapse clears the wreck.
  await page.evaluate(()=>{G.hurtTower(G.pads[1].tw!,999);run(.2);G.S.over=1;G.begin()});
  assert.deepEqual(await page.evaluate(()=>[G.wrecks.length,G.towers.length]),[0,2]);

  // An onager stone breaks on the first timber it meets instead of deep inside the tower.
  const landing=await page.evaluate(()=>{
    G.assault.deploy('onager',0,true);const m=G.assault.engines.at(-1);m!.wait=.01;let last,w;
    for(let i=0;i<60*6;i++){G.S.reinforce=1e9;G.step(1/60);const b=G.assault.stones[0];if(b){last=b.mesh.position.clone();w=b.w}else if(last)break}
    G.assault.reset();return {side:Math.max(Math.abs(last!.x-w!.x),Math.abs(last!.z-w!.z)),up:last!.y-w!.y,hp:w!.hp<w!.max}});
  assert.ok(landing.hp&&(landing.side>1.1||landing.up>6),'the stone got inside the tower: '+JSON.stringify(landing));
  // Every new crew joins the roster, and a lost tower takes its crew off it.
  const seats=()=>page.evaluate(()=>G.team.seats.filter(s=>/Tower/.test(s.role)).map(s=>s.name));
  const circles=()=>page.locator('#mates .mate:visible').count();
  const first=await seats();assert.equal(await circles(),10);
  await page.evaluate(()=>{G.build(G.pads[2]);G.build(G.pads[3]);G.view('cmd');G.select(G.pads[4]);run(.1)});
  assert.match(await page.locator('#pn p').innerText(),/5 fully crewed towers can draw reinforcements/);
  await page.evaluate(()=>{for(const p of G.pads)if(!p.tw)G.build(p);G.select(null);G.view('archer');run(2)});
  const all=await seats();
  assert.equal(all.length,14);assert.equal(new Set(all).size,14);
  assert.deepEqual(all.slice(0,4),first);assert.equal(await circles(),20);
  for(const [n,width,height] of [['full',1280,720],['portrait',390,844],['landscape',844,390]] as [string,number,number][]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{document.body.classList.toggle('touch',innerWidth<1000);G.resize();run(.1)});await shot('roster-'+n);
    assert.deepEqual(await page.evaluate(()=>{
      const box=(e: HTMLElement)=>e.getBoundingClientRect(),mates=[...document.querySelectorAll('.mate')].map(box);
      return ['#tc','#tr','#controls'].filter(q=>{const b=box(document.querySelector(q));return mates.some(m=>m.right>b.left&&m.left<b.right&&m.bottom>b.top&&m.top<b.bottom)})
    }),[],n+' overlap')
  }
  await page.evaluate(()=>{run(16);G.hurtTower(G.pads[4].tw!,999);run(1.5)});
  assert.equal(await circles(),18);assert.equal((await seats()).length,12);
  await page.evaluate(()=>{G.S.t+=33;G.build(G.pads[4]);run(2)});
  assert.equal(await circles(),20);
  await page.evaluate(()=>{G.S.over=1;G.begin();run(.1)});
  assert.equal(await circles(),10);
  assert.deepEqual(errors,[]);
  console.log('Passed tower damage, repair, collapse and roster checks.')
}finally{await browser.close()}
