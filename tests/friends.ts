// A seat played by another person turns blue and makes the attack stronger.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Killer} from '../src/types.ts';
const shots=process.argv[2];
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const out=await page.evaluate(()=>{
    // The standard-bearer comes at random, so he does not count.
    const {S,team,step}=G,queue=()=>{S.q=[];G.send(3);return S.q.filter(q=>q.type!=='standard').length};
    G.begin();S.manual=1;G.god(true);step(1/60);
    const label=()=>{const e=document.querySelector('#tr');return getComputedStyle(e).visibility==='visible'?e!.innerText.trim():'hidden'},none=label();
    // Only your own kills count, not those of the guards and towers.
    const slay=(by: Killer)=>G.killHusk(G.husks.L.find(h=>h.st!=='dead')!,G.V(0,0,-1),'body',by);
    slay('g');slay('m');step(1/60);const others=label();
    slay('p');slay('p');step(1/60);const some=label();
    // The test teammate is marked like a person but does not make the attack stronger.
    const before=queue();team.join(5,true);step(1/60);
    const mock=[team.humans,team.friends.length,queue()===before];
    const tags=()=>[...document.querySelectorAll('.tag')].filter(e=>e.offsetWidth).map(e=>e.textContent),tag=tags();
    S.mode='end';G.begin();step(1/60);
    // Only the player is human until someone joins.
    const solo=[team.humans,team.friends.length-1,queue()];
    const joined=[team.join(0),team.join(1),team.join(2),team.join(2),team.join(5)];step(1/60);
    const more=[team.humans,team.friends.length,queue()];
    S.shots=S.hits=0;S.mode='end';G.begin();step(1/60);
    G.wave(0);step(1/60);G.draw();
    return {mock,tag,tags:tags(),none,others,some,solo,joined,more,replay:team.friends.length,icons:document.querySelectorAll('.mate.friend').length,goal:document.querySelector('#tml')!.textContent,gl:G.R.getContext().getError()}
  });
  console.log(out);
  assert.deepEqual(errors,[]);
  assert.deepEqual([out.mock,out.tag,out.tags],[[1,1,true],['Decius'],['Valerius','Junius','Decius']]);
  assert.deepEqual([out.none,out.others,out.some,out.joined,out.replay,out.icons,out.gl],['hidden','hidden','2',[false,true,true,false,true],3,3,0]);
  assert.deepEqual([out.solo[0],out.solo[1],out.more[0],out.more[1]],[1,0,4,3]);
  assert.ok(out.more[2]>out.solo[2]);
  if(shots){
    await page.waitForSelector('#load',{state:'detached'});
    await page.evaluate(()=>{G.S.phase='war';G.S.rest=0;G.S.clock=33;G.S.wave=0;for(let i=0;i<20;i++)G.step(1/60);G.draw()});
    await page.waitForTimeout(900);
    const box=()=>page.evaluate(()=>['tml','tr','team'].map(i=>{const r=document.getElementById(i)!.getBoundingClientRect();return [i,r.left|0,r.right|0,r.top|0,r.bottom|0]}));
    console.log(await box());await page.screenshot({path:shots+'/friends.png'});
    await page.evaluate(()=>{const h=G.allies[0];G.S.want=true;for(let i=0;i<40;i++){const p=h.p.clone();p.y+=1.1;const d=G.lob(G.cam.position,p,G.SPEED);G.S.yaw=Math.atan2(-d.x,-d.z);G.S.pitch=Math.asin(d.y);G.S.foc=1;G.step(1/60)}G.draw()});
    assert.deepEqual(await page.evaluate(()=>{const m=document.querySelector('#health');return [m!.hidden,m!.className,getComputedStyle(document.querySelector('#life')).backgroundColor]}),[false,'friendly human','rgb(90, 169, 255)']);
    assert.equal(await page.locator('#who').innerText(),'Gaius Valerius');
    assert.deepEqual(await page.evaluate(()=>{const m=document.querySelector('#landing');return [m!.hidden,m!.className,getComputedStyle(m,':before').color]}),[false,'target friendly human','rgb(90, 169, 255)']);
    await page.screenshot({path:shots+'/aura.png'});
    for(const [w,h] of [[1024,768],[960,540]]){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(100);console.log(w,await box())}
  }
}finally{await browser.close()}
