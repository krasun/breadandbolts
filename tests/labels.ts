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
  assert.deepEqual(await labels.allTextContents(),['FFocus','ZSit','SpaceJump']);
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
  assert.deepEqual(errors,[]);
  console.log('Passed opening labels: place, keys, clicks, dimming, hiding together and staying away for returning players, and the prompt to build.');
} finally {
  await browser.close();
}
