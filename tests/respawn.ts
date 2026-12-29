// The player falls, waits five seconds, then returns to the ledge or a tower while the battle goes on.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Replay} from '../src/types.ts';
// What this check leaves on the page for its later steps.
interface Tools {
  deck: number;
}
declare const window: Window & typeof globalThis & Tools;
declare const deck: number;
const shots=process.env.SHOTS;
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  await page.evaluate(()=>{G.begin();G.S.manual=1;G.step(1/60);G.draw()});
  await page.waitForSelector('#load',{state:'detached'});
  const step=(s: number)=>page.evaluate((s: number)=>{for(let i=0;i<Math.round(s*60);i++)G.step(1/60);G.draw();G.step(1/60);G.draw()},s);
  const kill=()=>page.evaluate(()=>G.damage(200,G.V(.3,0,1)));
  const state=()=>page.evaluate(()=>({dead:G.S.dead,view:G.S.view,hp:G.S.hp,over:G.S.over,at:G.pads.findIndex(p=>p.tw&&p.tw===G.S.at),shots:G.S.shots,clock:G.S.clock}));
  const shot=async (n: string | number)=>{if(shots){await page.waitForTimeout(300);await page.screenshot({path:`${shots}/${n}.png`})}};
  const click=async (sel: string)=>{const b=await page.locator(sel).boundingBox();await page.mouse.click(b!.x+b!.width/2,b!.y+b!.height/2)};

  // Down: no shooting, no view switch, no recovery, and the round clock keeps running.
  const eye=await page.evaluate(()=>G.cam.position.toArray());
  await kill();await step(.4);await shot('fall-early');await step(2.7);await shot("fall");
  await page.keyboard.press('e');await page.keyboard.press('Tab');
  let s=await state();
  assert.deepEqual([s.dead,s.view,s.hp,s.over,s.shots],[1,'archer',0,0,0]);
  assert.ok(s.clock>2.9);
  assert.ok(await page.isVisible('#down'));
  // Only the number shows while down.
  assert.equal(await page.textContent('#down'),'2');
  assert.ok(await page.evaluate(e=>G.cam.position.distanceTo(G.V(...e))>2.5,eye));
  await step(2.1);s=await state();
  assert.deepEqual([s.dead,s.view],[2,'cmd']);
  await step(.6);await shot('pick');
  assert.ok(await page.isVisible('#post'));
  assert.equal(await page.locator('.pd.tw:visible').count(),4);
  assert.equal(await page.locator('.pd:not(.tw):visible').count(),0);
  // Empty ground does nothing. Tab cannot skip the choice.
  await page.mouse.click(640,250);await page.keyboard.press('Tab');
  assert.equal((await state()).dead,2);
  // A tower, by its marker.
  await click('.pd.tw:not(#post,#mine):visible >> nth=0');await step(.1);await shot('tower');s=await state();
  assert.deepEqual([s.dead,s.view,s.hp,s.at],[0,'archer',100,0]);
  assert.ok(await page.isHidden('#down'));
  await page.keyboard.press('e');await step(.1);assert.equal((await state()).shots,1);

  // Dying on a tower gives its hidden crewman back. A lost tower is no longer offered.
  await kill();await step(2);await shot('tower-fall');
  assert.ok(await page.evaluate(()=>G.pads[0].tw!.men.every(h=>!h.gone)));
  await step(3.1);
  await page.evaluate(()=>G.hurtTower(G.pads[0].tw!,999));await step(.1);
  assert.equal(await page.locator('.pd.tw:visible').count(),3);
  await click('#post');await step(.1);s=await state();
  assert.deepEqual([s.dead,s.view,s.hp,s.at],[0,'archer',100,-1]);
  assert.ok(await page.evaluate(()=>Math.abs(G.S.p.z+12.8)<.1));

  // A tower that collapses under the player kills him, with the same fall and countdown.
  await page.evaluate(()=>{G.enter(G.pads[1].tw!);G.S.hp=80});await step(.1);
  await page.evaluate(()=>{window.deck=G.S.p.y;G.S.ac={} as Replay;G.hurtTower(G.pads[1].tw!,999)});
  assert.equal(await page.evaluate(()=>G.S.ac),null,'the bolt camera ends');
  s=await state();assert.deepEqual([s.dead,s.view,s.hp,s.at],[1,'archer',0,-1]);
  for(const t of [.3,.5,.7])await step(t),await shot('collapse-'+t);
  assert.ok(await page.isVisible('#down'));
  await step(1.5);await shot('collapse-end');
  assert.ok(await page.evaluate(()=>{const b=G.S.fall!.h.pts[0];return b.y-G.height(b.x,b.z)<1&&b.y<deck-3}),'body reaches the ground');
  await step(2.2);assert.deepEqual([(await state()).dead,(await state()).view],[2,'cmd']);
  await click('#post');await step(.1);s=await state();
  assert.deepEqual([s.dead,s.hp,s.at],[0,100,-1]);
  await page.evaluate(()=>{G.S.t+=33;G.build(G.pads[1])});await step(1.5);

  // From a tower, Tab offers the ledge too, on desktop and phone sizes.
  for(const [n,width,height] of [['desktop',1280,720],['portrait',390,844],['landscape',844,390]] as [string,number,number][]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{G.resize();document.body.classList.toggle('touch',innerWidth<1000);G.enter(G.pads[1].tw!)});await step(.1);
    assert.ok(await page.isHidden('#post'));
    assert.equal((await state()).at,1);
    await page.keyboard.press('Tab');await step(.5);await shot('ledge-'+n);
    const b=await page.locator('#post').boundingBox();
    assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width&&b.y+b.height<=height,n);
    await click('#post');await step(.1);s=await state();
    assert.deepEqual([s.view,s.at],['archer',-1]);
    assert.ok(await page.evaluate(()=>Math.hypot(G.S.p.x,G.S.p.z+12.8)<.1));
    assert.ok(await page.isHidden('#post'))
  }
  await page.setViewportSize({width:1280,height:720});
  await page.evaluate(()=>{document.body.classList.remove('touch');G.resize()});

  // Tab keeps the player's post, place, aim and stance, even after building. The post never looks empty.
  await page.evaluate(()=>{G.enter(G.pads[1].tw!);Object.assign(G.S,{yaw:.4,pitch:-.3,pose:1})});await step(1);
  // Let the crew climb up first.
  for(let i=0;i<20&&await page.evaluate(()=>G.pads[1].tw!.men.some(h=>h.way));i++){await page.evaluate(()=>{G.S.hp=100});await step(1)}
  const post=()=>page.evaluate(()=>({at:G.pads.findIndex(p=>p.tw&&p.tw===G.S.at),p:G.S.p.toArray().map(v=>+v.toFixed(2)),yaw:G.S.yaw,pitch:G.S.pitch,pose:G.S.pose}));
  const crew=()=>page.evaluate(()=>G.pads[1].tw!.men.filter(h=>!h.gone).length);
  const before=await post(),full=await page.evaluate(()=>G.pads[1].tw!.men.length);
  assert.equal(before.at,1);assert.equal(await crew(),full-1);
  await page.keyboard.press('Tab');
  await page.evaluate(()=>G.build(G.pads.find(p=>!p.tw)!,false));await step(1);
  assert.equal((await state()).view,'cmd');assert.equal(await crew(),full);
  await page.keyboard.press('Tab');await step(.1);
  assert.equal((await state()).view,'archer');assert.deepEqual(await post(),before);assert.equal(await crew(),full-1);
  // The post stays dangerous in tower view: losing the tower there kills the player.
  await page.keyboard.press('Tab');await page.evaluate(()=>G.hurtTower(G.pads[1].tw!,999));s=await state();
  assert.deepEqual([s.dead,s.view,s.at],[1,'archer',-1]);
  await step(5.2);await click('#post');await step(.1);assert.equal((await state()).dead,0);

  // Hits also land in tower view.
  await page.keyboard.press('Tab');await kill();await step(1);
  assert.deepEqual([(await state()).dead,(await state()).view],[1,'archer']);
  await step(4.5);

  // Losing the caravan ends the round even while choosing, and replay starts clean.
  await page.evaluate(()=>G.S.st=0);await step(3);
  assert.ok(await page.isHidden('#story'));
  assert.match((await page.textContent('#blurb'))!,/scouts broke through|wagons burned/);
  assert.ok(await page.isHidden('#down'));
  await page.click('#go');await step(.1);s=await state();
  assert.deepEqual([s.dead,s.hp,s.over,s.view],[0,100,0,'archer']);
  assert.ok(await page.evaluate(()=>!document.body.matches('.down,.pick')));

  // Every tower built: no marker may sit under the heading.
  await page.evaluate(()=>{for(const p of G.pads)if(!p.tw)G.build(p);G.select(null)});await step(1.5);
  // Phone portrait and landscape must both reach the ledge marker.
  for(const [n,width,height] of [['desktop',1280,720],['portrait',390,844],['landscape',844,390]] as [string,number,number][]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{G.resize();document.body.classList.toggle('touch',innerWidth<1000)});
    await kill();await step(1);await shot(n+'-fall');await step(4.6);await shot(n);
    const b=await page.locator('#post').boundingBox();
    assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width&&b.y+b.height<=height,n);
    assert.deepEqual(await page.evaluate(()=>{
      const box=(e: HTMLElement)=>e.getBoundingClientRect(),h=box(document.querySelector('#down'));
      return [...document.querySelectorAll('.pd')].map(box).filter(r=>r.width&&r.right>h.left&&r.left<h.right&&r.bottom>h.top&&r.top<h.bottom).length
    }),0,n+' overlap');
    await page.evaluate(([x,y])=>G.cmdClick(x,y),[b.x+b.width/2,b.y+b.height/2]);
    await step(.1);assert.equal((await state()).dead,0)
  }
  // Lost health stays lost, in the archer view and in the tower view.
  await page.setViewportSize({width:1280,height:720});
  await page.evaluate(()=>{document.body.classList.remove('touch');G.resize();G.begin();G.S.manual=1;G.step(1/60);G.damage(30,G.V(.3,0,1))});
  for(const view of ['archer','cmd']){
    await step(8);s=await state();
    assert.equal(s.view,view);assert.ok(s.hp>0&&s.hp<=70,view+' health '+s.hp);
    await page.keyboard.press('Tab')
  }

  assert.deepEqual(errors,[]);
  console.log('Passed death, countdown, post choice, tower return, caravan loss and replay checks.')
}finally{await browser.close()}
