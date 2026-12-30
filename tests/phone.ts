// Run after npm run build. What only phones get: one-thumb fire and aim, the stick under the thumb, a steady
// picture in Low Power Mode, the packed download, offline visits, full screen, vibration and a screen that stays on.
import {chromium, type Page} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
declare const window: Window & typeof globalThis & {locks: number; buzzes: number[]; turned: string; drew: boolean};
const root=new URL('../dist',import.meta.url).pathname;
const types: Record<string,string>={html:'text/html',js:'text/javascript',jpg:'image/jpeg',webp:'image/webp',woff2:'font/woff2',m4a:'audio/mp4',webmanifest:'application/manifest+json'};
let asked: string[]=[];
const server=http.createServer((q,r)=>{
  let path=new URL(q.url!,'http://x').pathname;asked.push(path);
  if(path==='/')path='/index.html';
  // As the Worker does it.
  const packed=path.startsWith('/br/');
  try{
    const data=fs.readFileSync(root+(packed?path.replace('/br/','/assets/')+'.br':path));
    r.writeHead(200,{'content-type':types[path.split('.').pop()!]??'',...packed&&{'content-encoding':'br'}});r.end(data)
  }catch{r.writeHead(404);r.end()}
}).listen(0);
await new Promise(r=>server.once('listening',r));
const site='http://localhost:'+(server.address() as AddressInfo).port+'/';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
const PHONE={isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:3},errors: string[]=[];
const watch=(p: Page)=>p.on('pageerror',e=>errors.push(e.message));
const game=async(hash: string,init?: ()=>void)=>{
  const context=await browser.newContext(PHONE),p=await context.newPage();watch(p);
  if(init)await p.addInitScript(init);
  await p.goto(site+hash);await p.waitForSelector('#load',{state:'detached',timeout:60000});return p
};
async function thumbs(){
  const p=await game('#test'),cdp=await p.context().newCDPSession(p);
  const touch=async(type: 'touchStart'|'touchMove'|'touchEnd',...touchPoints: {x:number;y:number;id?:number}[])=>{
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    // Moves arrive with the next frame.
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  };
  await p.evaluate(()=>{G.begin();G.S.manual=1;G.step(.016);G.draw()});
  const b=(await p.locator('#shoot').boundingBox())!,x=b.x+b.width/2,y=b.y+b.height/2,yaw=()=>p.evaluate(()=>G.S.yaw);
  // The thumb that fires also aims, and a small slip does not count.
  const was=await yaw();
  await touch('touchStart',{x,y,id:1});await touch('touchMove',{x:x-4,y:y+2,id:1});
  assert.equal(await p.evaluate(()=>G.S.shots),1);assert.equal(await yaw(),was);
  await touch('touchMove',{x:x-20,y,id:1});await touch('touchMove',{x:x-60,y,id:1});
  assert.ok(await yaw()>was+.05,'Shoot aims too');
  await touch('touchEnd');
  // The bolt camera ignores the finger, and the aim stays where it was afterwards.
  const held=await p.evaluate(()=>{(G.S as {ac: unknown}).ac={};return G.S.yaw});
  await touch('touchStart',{x:300,y:300,id:1});await touch('touchMove',{x:200,y:300,id:1});
  await p.evaluate(()=>{G.S.ac=null});await touch('touchMove',{x:199,y:300,id:1});
  assert.ok(Math.abs(await yaw()-held)<.02,'no jump after the bolt camera');await touch('touchEnd');
  // The stick comes to the thumb, starts at rest and goes back.
  const place=()=>p.evaluate(()=>{const r=document.getElementById('stick')!.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2].map(Math.round)}),rest=await place();
  await touch('touchStart',{x:110,y:560,id:1});
  assert.deepEqual(await place(),[110,560]);assert.ok(await p.evaluate(()=>!G.K.KeyW&&!G.K.KeyA));
  await touch('touchMove',{x:110,y:510,id:1});assert.ok(await p.evaluate(()=>G.K.KeyW&&G.K.ShiftLeft));
  await touch('touchEnd');assert.ok(await p.evaluate(()=>!G.K.KeyW));assert.deepEqual(await place(),rest);
  // The aim slows over a raider, and quick drags turn farther than slow ones.
  const turn=async(on: boolean,wait: number,steps=5)=>{
    await p.evaluate(on=>{G.S.yaw=0;G.S.onT=on},on);await touch('touchStart',{x:200,y:300,id:1});
    for(let i=1;i<=steps;i++){await p.waitForTimeout(wait);await touch('touchMove',{x:200+i*80/steps,y:300,id:1})}
    await touch('touchEnd');return Math.abs(await yaw())
  };
  const slow=await turn(false,150),sticky=await turn(true,150),quick=await turn(false,0,2);
  console.log('turn: slow',slow.toFixed(3),'over a raider',sticky.toFixed(3),'quick',quick.toFixed(3));
  assert.ok(Math.abs(sticky/slow-.55)<.06);assert.ok(quick>slow*1.1);
  await p.context().close()
}
// Phones at 30 frames a second: one held there by the browser, one whose card is slow, and one
// whose card is slow but whose player chose Full graphics.
async function rate(name: string,init: ()=>void,hash='#test'){
  const p=await game(hash,init);
  await p.evaluate(()=>{G.begin();G.god(true)});await p.waitForTimeout(13000);
  const out=await p.evaluate(()=>{const c=document.querySelector('canvas') as HTMLCanvasElement;return {pr:G.pr(),ema:G.ema(),thrift:G.post.thrift,px:c.width*c.height}});
  console.log(name,out);await p.context().close();return out
}
const capped=()=>{
  const raf=requestAnimationFrame.bind(window);let last=0;
  window.requestAnimationFrame=f=>raf(function wait(t){if(t-last<31)return void raf(wait);last=t;f(t)})
};
const weak=()=>{
  const raf=requestAnimationFrame.bind(window),draw=WebGL2RenderingContext.prototype.drawElements;let last=0;
  WebGL2RenderingContext.prototype.drawElements=function(...a){window.drew=true;return draw.apply(this,a)};
  window.requestAnimationFrame=f=>raf(function wait(t){if(window.drew&&t-last<31)return void raf(wait);last=t;window.drew=false;f(t)})
};
async function visits(){
  asked=[];
  const p=await game('',()=>{
    window.locks=0;window.buzzes=[];
    Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{window.locks++;const l=new EventTarget() as EventTarget&{release:()=>Promise<void>};l.release=async()=>{window.locks--};return l}}});
    navigator.vibrate=ms=>{window.buzzes.push(ms as number);return true};
    Object.getPrototypeOf(screen.orientation).lock=async(to: string)=>{window.turned=to}
  });
  const packed=asked.filter(x=>x.endsWith('-game.js'));
  assert.ok(packed.length===1&&packed[0].startsWith('/br/'),'a phone loads the packed game once');
  assert.ok(await p.evaluate(()=>document.querySelector('link[rel=manifest]')));
  assert.equal(await p.evaluate(()=>window.locks),1,'the screen stays on');
  // The first tap only skips the opening.
  if(await p.evaluate(()=>document.body.classList.contains('intro'))){const n=await p.evaluate(()=>window.buzzes.length);await p.tap('#shoot');await p.waitForFunction(()=>!document.body.classList.contains('intro'));assert.equal(await p.evaluate(()=>window.buzzes.length),n,'the tap that skips the opening shoots nothing')}
  await p.tap('#shoot');
  await p.waitForFunction(()=>document.fullscreenElement&&window.turned==='landscape');
  assert.ok(await p.evaluate(()=>window.buzzes.length>0),'a shot is felt');
  await p.tap('#help');await p.waitForSelector('#menu:visible');
  assert.equal(await p.evaluate(()=>window.locks),0,'the menu lets the screen sleep');
  await p.locator('#sens').fill('1.6');await p.uncheck('#buzz');await p.uncheck('#full');
  await p.waitForFunction(()=>!document.fullscreenElement);
  await p.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:30000});
  assert.ok(asked.some(x=>x.includes('percussion-phone'))&&!asked.some(x=>x.includes('epic-')),'phones take the smaller music');
  await p.context().setOffline(true);asked=[];
  await p.reload();await p.waitForSelector('#load',{state:'detached',timeout:60000});
  assert.equal(asked.filter(x=>x!=='/').length,0);
  assert.deepEqual(await p.evaluate(()=>['sens','buzz','full'].map(id=>{const e=document.getElementById(id) as HTMLInputElement;return e.type==='range'?e.value:e.checked})),['1.6',false,false]);
  await p.context().close()
}
// None of it reaches a computer.
async function computer(){
  asked=[];
  const p=await browser.newPage({viewport:{width:1280,height:720}});watch(p);
  await p.goto(site);await p.waitForSelector('#load',{state:'detached',timeout:60000});
  await p.mouse.click(640,300);await p.waitForTimeout(13000);
  const loads=asked.filter(x=>x.endsWith('-game.js'));
  assert.ok(loads.length===1&&loads[0].startsWith('/br/'),'a computer loads the packed game once');
  assert.ok(!asked.some(x=>/sw\.js|webmanifest|percussion-phone/.test(x)));
  assert.ok(asked.some(x=>x.includes('epic-')));
  assert.deepEqual(await p.evaluate(()=>[!!document.fullscreenElement,...['full','buzz'].map(id=>getComputedStyle(document.getElementById(id)!.parentElement!).display)]),[false,'none','none']);
  await p.close()
}
try{
  await thumbs();
  const [held,slow]=[await rate('held at 30',capped),await rate('slow card',weak)];
  assert.ok(held.pr===1&&!held.thrift,'a held rate must not cost sharpness');
  assert.ok(slow.pr<1&&slow.thrift,'a slow card still gets a lighter picture');
  assert.ok(held.px>1.2e6&&held.px<=1.4e6,'adaptive phones start sharper');
  const sharp=await rate('slow card, Full',weak,'#test-full');
  assert.ok(sharp.pr===1&&!sharp.thrift&&sharp.px>2.4e6&&sharp.px<2.6e6,'Full on a phone keeps a computer\'s picture');
  await visits();await computer();
  assert.deepEqual(errors,[]);
  console.log('Passed: thumbs, a held frame rate, the packed game, offline, full screen, vibration, and nothing new on a computer.')
}finally{await browser.close();server.close()}
