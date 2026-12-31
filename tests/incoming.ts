// Only shots about to hit the player have the wide white trail, which stays three seconds after the hit.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Aim, Shot} from '../src/types.ts';
// What this check leaves on the page for its later steps.
interface Tools {
  fire: (side?: number, at?: Aim, z?: number) => Shot;
  go: (n: number) => void;
  land: (a: Shot) => number;
  a: Shot;
}
declare const window: Window & typeof globalThis & Tools;
declare const fire: Tools['fire'], go: Tools['go'], land: Tools['land'], a: Tools['a'];
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  await page.evaluate(()=>{
    const {S,V,height,cam}=G;G.begin();S.manual=1;S.reinforce=1e9;
    G.husks.L.length=0;G.arrowsClear();S.yaw=0;S.pitch=-.03;G.step(1/60);
    document.head.insertAdjacentHTML('beforeend','<style>#hud,#hud *,#walk,#walk *{visibility:hidden!important}</style>'); // Its keycaps cover the view.
    // side moves the aim off the player
    window.fire=(side=0,at='p',z=-90)=>{
      const o=V(24,height(24,z)+1.5,z),t=cam.position.clone();t.y-=.2;t.x+=side;
      return G.loose(o,G.lob(o,t,46),46,{who:'e',at,dmg:9})
    };
    window.go=(n: number)=>{for(let i=0;i<n;i++)G.step(1/60)};
    window.land=a=>{let i=0;while(!a.dead&&i++<400)G.step(1/60);return i};
  });
  const snap=async (n: string)=>{if(process.argv[2]){await page.evaluate(()=>G.draw());await page.screenshot({path:`${process.argv[2]}/${n}.png`})}};
  const hint=()=>page.evaluate(()=>!document.getElementById('cover').hidden);
  assert.equal(await hint(),false);
  const flying=await page.evaluate(()=>{window.a=fire();go(50);return a.hits});await snap('far');assert.equal(await hint(),true);
  await page.evaluate(()=>go(42));await snap('close');
  const hit=await page.evaluate(()=>{land(a);return {hp:G.S.hp,n:G.trails.wakes.length}});
  await page.evaluate(()=>go(4));await snap('hit');
  const held=await page.evaluate(()=>{go(146);return G.trails.wakes.length});await snap('held');
  const later=await page.evaluate(()=>{go(40);return G.trails.wakes.length});
  // A near miss is never marked, and stepping aside clears the mark.
  const miss=await page.evaluate(()=>{
    const hp=G.S.hp,b=fire(2);let marked=false;
    for(let i=0;i<400&&!b.dead;i++){G.step(1/60);marked||=!!b.hits}
    return [marked,G.trails.wakes.length,G.S.hp===hp]
  });
  const dodge=await page.evaluate(()=>{
    const b=fire(),p=G.S.p;go(30);const before=b.hits;p.x-=2.5;go(2);const after=b.hits;p.x+=2.5;return [before,after]
  });
  console.log({flying,hit,later,miss,dodge});
  assert.equal(flying,true);
  assert.deepEqual(hit,{hp:91,n:1});assert.equal(held,1);assert.equal(later,0);
  assert.deepEqual(miss,[false,0,true]);assert.deepEqual(dodge,[true,false]);
  await page.keyboard.press('c');await page.evaluate(()=>go(2));
  assert.equal(await page.evaluate(()=>localStorage.getItem('bread-and-bolts-cover')),'1');
  await page.keyboard.press('c');await page.evaluate(()=>{G.S.over=1;G.begin();G.S.manual=1;go(2);fire();go(40)});
  assert.equal(await hint(),false);
  assert.deepEqual(errors,[]);
  console.log('Passed incoming shot checks.')
}finally{await browser.close()}
