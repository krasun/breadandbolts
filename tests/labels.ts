// Run after npm run build. Requires local Chrome with WebGL 2.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  await page.evaluate(()=>{G.begin();G.S.manual=1;G.step(1/60);G.draw()});
  await page.waitForSelector('#load',{state:'detached'});
  const step=(n: number)=>page.evaluate((n: number)=>{for(let i=0;i<n;i++)G.step(1/60);G.draw()},n);
  // The opening labels wait in the bottom centre. Each dims once used, and all three leave after the last.
  const labels=page.locator('#tut button'),shown=()=>page.evaluate(()=>document.getElementById('tut')!.classList.contains('on'));
  await step(400);
  assert.deepEqual(await labels.allTextContents(),['FFocus','ZSit behind cover','SpaceJump']);
  assert.ok(await shown());
  await page.waitForTimeout(400);
  const tut=await page.locator('#tut').boundingBox();
  assert.ok(Math.abs(tut!.x+tut!.width/2-640)<1&&tut!.y>620&&tut!.y+tut!.height<=720);
  const rest=()=>page.evaluate(()=>{Object.assign(G.S,{want:false,foc:0,pose:0,cr:0,air:0,vy:0})});
  const used=()=>labels.evaluateAll(all=>all.map(b=>b.classList.contains('used')));
  const keys=['f','z','Space'];
  for(const click of [true,false])for(const order of [[0,1,2],[2,1,0]]){
    await page.evaluate(()=>{G.S.tut=7});
    const done=[false,false,false];
    for(const [n,i] of order.entries()){
      await rest();await step(1);
      assert.ok(await shown());
      assert.deepEqual(await used(),done);
      if(click)await labels.nth(i).click();else await page.keyboard.press(keys[i]);
      const did=await page.evaluate(()=>[G.S.want,G.S.pose===2,!!G.S.air,G.S.shots]);
      assert.deepEqual(did,[i===0,i===1,i===2,0]);
      done[i]=true;await step(1);
      assert.deepEqual(await used(),done);
      assert.equal(await shown(),n<2);
      if(n===0&&click&&process.env.SHOT){await page.waitForTimeout(400);await page.screenshot({path:process.env.SHOT})}
      await step(60);
    }
    await page.waitForSelector('#tut',{state:'hidden'});
  }
  // A right-click for Focus dims its label. Crouching dims nothing.
  await page.evaluate(()=>{G.S.tut=7});await rest();
  await page.keyboard.press('c');await step(1);
  assert.deepEqual(await used(),[false,false,false]);
  await page.mouse.click(640,300,{button:'right'});await step(1);
  assert.deepEqual(await used(),[true,false,false]);
  assert.ok(await shown());
  // The prompt to build comes after a while, follows you into the tower view and leaves for good with the first tower.
  const prompt=()=>page.evaluate(()=>{const e=document.getElementById('raise')!;return e.classList.contains('on')?e.textContent:''});
  assert.equal(await page.evaluate(()=>G.S.raise),true);
  await page.evaluate(()=>{G.god(true);G.S.clock=11});await step(1);assert.equal(await prompt(),'');
  await page.evaluate(()=>{G.S.clock=12.5});await step(1);assert.equal(await prompt(),'TabBuild a tower');
  if(process.env.SHOT){await page.waitForTimeout(400);await page.screenshot({path:process.env.SHOT+'-raise.png'})}
  await page.keyboard.press('Tab');await step(1);assert.equal(await prompt(),'Click a free foundation');
  await page.evaluate(()=>G.select(G.pads.find(p=>!p.tw)!));await step(1);assert.equal(await prompt(),'');
  if(process.env.SHOT){await page.waitForTimeout(400);await page.screenshot({path:process.env.SHOT+'-pick.png'})}
  await page.locator('#pn button').first().click();await step(1);
  assert.deepEqual(await page.evaluate(()=>[G.S.built,G.S.raise,G.S.phase]),[1,false,'bal']);assert.equal(await prompt(),'');
  await page.evaluate(()=>{G.S.mode='end';G.begin()});assert.equal(await page.evaluate(()=>G.S.raise),false);
  // Once the first wave has come, later rounds and visits open without the labels and keycaps.
  const hints=()=>page.evaluate(()=>{G.begin();G.S.manual=1;G.step(1/60);G.draw();return [G.S.phase,G.S.tut,G.S.walk]});
  await page.reload();await page.waitForFunction(()=>window.G);
  assert.deepEqual(await hints(),['bal',7,1]);
  await page.evaluate(()=>{G.god(true);for(let i=0;i<60*50&&G.S.phase==='bal';i++)G.step(1/60)});
  assert.equal(await page.evaluate(()=>G.S.phase),'war');
  await page.reload();await page.waitForFunction(()=>window.G);
  assert.deepEqual(await hints(),['bal',0,0]);
  await page.waitForSelector('#tut',{state:'hidden'});await page.waitForSelector('#walk',{state:'hidden'});
  // After a second round past practice, rounds open with the first wave, its raiders already at the arches.
  await page.evaluate(()=>{G.god(true);for(let i=0;i<60*50&&G.S.phase==='bal';i++)G.step(1/60)});
  await page.reload();await page.waitForFunction(()=>window.G);
  assert.deepEqual(await hints(),['war',0,0]);
  const opening=()=>page.evaluate(()=>({clock:G.S.clock,wave:G.S.wave,msg:document.getElementById('msg')!.textContent,
    from:G.husks.L.map(h=>[h.p.x,h.p.z]),apart:Math.min(...G.husks.L.flatMap((a,i)=>G.husks.L.slice(i+1).map(b=>a.p.distanceTo(b.p))))}));
  let start=await opening();console.log(JSON.stringify(start));
  assert.ok(start.clock<.1);assert.equal(start.wave,0);assert.match(start.msg!,/Dust on the road/);
  assert.ok(start.from.filter(p=>p[1]>-215).length>=2&&start.from.every(p=>p[1]<-170));assert.ok(start.apart>.6);
  if(process.env.SHOT){await page.waitForTimeout(400);await page.screenshot({path:process.env.SHOT+'-war.png'})}
  assert.ok(await page.evaluate(()=>{for(let i=0;i<60*12;i++)G.step(1/60);return G.husks.L.some(h=>!h.gate&&h.st!=='dead')}));
  // The later waves spread out over the full five minutes, and the last one leaves time before dawn.
  const waves=await page.evaluate(()=>{const {S}=G,at: number[]=[];let last=0;
    while(!S.over){S.st=100;for(const m of G.assault.engines)if(m.type==='ram')for(const h of m.crew)G.killHusk(h,G.V(),'body','p');G.step(1/30);if(S.wave!==last){last=S.wave;at.push(Math.round(S.clock))}}
    return [...at,Math.round(S.clock)]});
  assert.deepEqual(waves,[35,94,167,258,300]);
  // Playing again in the same visit opens the same way.
  await page.evaluate(()=>{G.S.mode='end'});assert.deepEqual(await hints(),['war',0,0]);
  start=await opening();assert.ok(start.clock<.1);assert.equal(start.wave,0);
  // Learning the controls carries over to other maps. Finishing practice does not.
  for(const place of ['mountain-gates','ship']){
    await page.evaluate(place=>{location.hash='test&'+place},place);
    await page.reload();await page.waitForFunction(()=>window.G);
    assert.deepEqual(await hints(),['bal',0,0]);
    await page.evaluate(()=>{G.S.clock=45;G.step(.016)});
    assert.deepEqual(await page.evaluate(()=>['desert','mountain-gates','ship'].map(k=>localStorage.getItem('bread-and-bolts-practice-'+k))),['2','1',place==='ship'?'1':null])
  }
  assert.deepEqual(errors,[]);
  console.log('Passed opening labels: place, keys, clicks, dimming, hiding together and staying away for returning players, the prompt to build, and rounds without practice.');
} finally {
  await browser.close();
}
