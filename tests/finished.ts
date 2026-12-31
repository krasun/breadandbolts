// Finished places on the menu's map. Run after npm run build. Wins and loses real rounds in the single file.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']}),errors: string[]=[];
const GOLD='rgb(242, 193, 78)',RED='rgb(232, 64, 42)';
try{
  const p=await (await browser.newContext({viewport:{width:1440,height:810}})).newPage();p.on('pageerror',e=>errors.push(e.message));
  const open=async(hash: string,test='test&')=>{
    await p.goto('about:blank');await p.goto(new URL('../bread-and-bolts.html#'+test+'light'+hash,import.meta.url).href);
    if(test)await p.waitForFunction(()=>window.G);await p.waitForSelector('#load',{state:'detached',timeout:60000});
  };
  const done=()=>p.evaluate(()=>[...document.querySelectorAll('.done')].map(e=>e.id).sort());
  const kept=()=>p.evaluate(()=>localStorage.getItem('bread-and-bolts-finished'));
  const fill=(sel: string)=>p.evaluate(s=>getComputedStyle(document.querySelector(s)!).fill,sel);
  // No raider gets to act, so the clock alone decides.
  const play=(seconds: number,lose=false)=>p.evaluate(([seconds,lose])=>{
    G.begin();G.S.manual=1;G.god(true);
    for(let i=0;i<seconds*30&&!G.S.over;i++){G.S.q=[];for(const h of G.husks.L)h.gone=1;G.S.st=G.S.hp=100;G.step(1/30)}
    if(lose){G.god(false);G.S.st=0;G.step(1/30)}
    return [G.S.over,G.S.clock];
  },[seconds,lose] as const);
  await open('');assert.deepEqual(await done(),[]);
  await play(20);assert.deepEqual(await done(),[],'a round in progress is not finished');
  await open('');assert.equal((await play(5,true))[0],1);assert.equal(await kept(),null,'a defeat is not finished');
  await open('');const [over,clock]=await play(400);assert.equal(over,1);assert.ok(Number(clock)>=299);
  assert.equal(await kept(),'desert');assert.deepEqual(await done(),['at-caravan'],'gold at once, without a reload');
  await open('');assert.deepEqual(await done(),['at-caravan'],'gold after a reload');
  assert.equal(await fill('#at-caravan text'),GOLD);assert.equal(await fill('#at-caravan circle:not(.reach)'),RED);
  await play(5,true);assert.equal(await kept(),'desert','a later defeat keeps it');
  await open('&arena');await play(400);assert.equal(await kept(),'desert,arena');
  // A win leads on to the next place, by itself or with the button. A defeat does not, and Home is the end.
  const result=(seconds: number,lose=false)=>play(seconds,lose).then(()=>p.evaluate(()=>{for(let i=0;i<1200&&G.S.mode!=='end';i++)G.step(1/30);document.getElementById('menu')!.hidden=false})),next=p.locator('#next');
  await open('&onward');await result(5,true);assert.equal(await next.isVisible(),false,'a defeat stays');
  await p.click('#go');assert.equal(await p.evaluate(()=>G.S.mode),'play');
  await open('&onward');await result(400);assert.match((await next.textContent())!,/^On to the village \(\d+\)$/);
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT.replace(/(\.\w+)$/,'-won$1')});
  await p.keyboard.press('Escape');assert.equal(await next.textContent(),'On to the village','Esc stops the count');
  await p.click('#go');assert.equal(await next.isVisible(),false,'playing again puts the button away');
  await open('&onward');await result(400);await p.waitForEvent('load',{timeout:20000});assert.match(p.url(),/&village$/,'goes on by itself');
  for(const [from,label,to] of [['&village','On to the ship','ship'],['&ship','On to the arena','arena'],['&arena','Go home','home']]){
    await open(from);await result(400);assert.equal(await next.textContent(),label);
    await Promise.all([p.waitForEvent('load'),next.click()]);assert.ok(p.url().endsWith('&'+to),p.url());
  }
  await open('&home');await p.evaluate(()=>{G.begin();G.S.manual=1});assert.equal(await p.locator('#nextName').textContent(),'','the road ends at Home');
  // Every place at once, with a name nobody knows.
  await p.evaluate(()=>localStorage.setItem('bread-and-bolts-finished','home,desert,nowhere,mountain-gates'));
  await open('&ship','');assert.deepEqual(await done(),['at-caravan','at-village','home']);
  assert.equal(await fill('#at-village circle:not(.reach)'),GOLD);assert.equal(await fill('#at-village text'),GOLD);
  assert.equal(await fill('#home'),GOLD);assert.notEqual(await fill('#at-arena text'),GOLD);
  assert.equal(await p.getAttribute('#at-village','aria-description'),'Finished');
  if(!await p.locator('#menu').isVisible())await p.keyboard.press('Escape');
  await p.locator('#way').waitFor();
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
  assert.deepEqual(errors,[]);
  console.log('Passed: a win turns a place gold at once and after a reload, a defeat neither gives nor takes it, unknown names are ignored, and a win leads on to the next place.')
}finally{await browser.close()}
