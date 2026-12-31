// Bugs of timing, found by checking the models in tests/models. Each one is played here as its counterexample goes.
// Run after npm run build. Name a check to run only that one.
import {chromium,type Page} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
const root=new URL('../dist',import.meta.url).pathname,types: Record<string,string>={html:'text/html',js:'text/javascript',jpg:'image/jpeg',webp:'image/webp',woff2:'font/woff2',m4a:'audio/mp4'};
const server=http.createServer((q,r)=>{
  let path=new URL(q.url!,'http://x').pathname;const packed=path.startsWith('/br/');
  if(path==='/')path='/index.html';if(path==='/ship')path+='.html';
  try{const data=fs.readFileSync(root+(packed?path.replace('/br/','/assets/')+'.br':path));r.writeHead(200,{'content-type':types[path.split('.').pop()!]??'',...packed&&{'content-encoding':'br'}});r.end(data)}
  catch{r.writeHead(404);r.end()}
}).listen(0);
await new Promise(r=>server.once('listening',r));
const site='http://localhost:'+(server.address() as AddressInfo).port,file=new URL('../bread-and-bolts.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
const open=async(url: string,init?: () => void)=>{
  const page=await (await browser.newContext({viewport:{width:1440,height:810}})).newPage();
  await page.addInitScript(()=>{try{for(const place of ['desert','mountain-gates','ship'])localStorage.setItem('bread-and-bolts-practice-'+place,'2');localStorage.setItem('bread-and-bolts-played','1');localStorage.setItem('bread-and-bolts-built','1')}catch{}});
  if(init)await page.addInitScript(init);await page.goto(url);return page
};
// The game as a player has it, and the Crossing with the handle for the checks.
const play=async(init?: () => void)=>{const page=await open(site+'/',init);await page.waitForSelector('#load',{state:'detached',timeout:60000});return page};
const crossing=async()=>{
  const page=await open(file+'#test&ship');await page.waitForFunction(()=>window.G,null,{timeout:60000});
  await page.evaluate(()=>{G.S.manual=1;G.begin();G.god(true)});return page
};
const menuOpen=(page: Page)=>page.locator('#menu').isVisible();
const checks: Record<string,() => Promise<void>>={
  // The browser grants the pointer after the player has left the aim again.
  async pointer(){
    const page=await play();
    const state=()=>page.evaluate(()=>({held:!!document.pointerLockElement,towers:document.body.classList.contains('cmd'),menu:!document.getElementById('menu')!.hidden}));
    const keys=async(...codes: string[])=>{await page.evaluate(codes=>{for(const code of codes)window.dispatchEvent(new KeyboardEvent('keydown',{code}))},codes);await page.waitForTimeout(600)};
    await page.mouse.click(700,400);await page.waitForTimeout(600);assert.deepEqual(await state(),{held:true,towers:false,menu:false},'a click takes the pointer');
    await keys('Tab');assert.deepEqual(await state(),{held:false,towers:true,menu:false});
    await keys('Tab','Tab');assert.deepEqual(await state(),{held:false,towers:true,menu:false},'the pointer is caught in the tower view');
    await keys('Tab','Escape');assert.deepEqual(await state(),{held:false,towers:false,menu:true},'the pointer is caught in the menu');
  },
  // The last man of a boat is shot while its hook is in the air.
  async crew(){
    const page=await crossing();
    const boat=await page.evaluate(()=>{
      const {S,fleet}=G,run=(n: number)=>{for(let i=0;i<n;i++){S.st=100;G.step(1/60)}};
      for(let k=0;k<4;k++)fleet.setOut('skiff',k%2?1:-1,1);
      const throwing=()=>fleet.vessels.find(v=>v.errand==='board'&&v.st==='row'&&v.hook&&v.hook.fly<1);
      for(let i=0;i<6000&&!throwing();i++)run(1);
      const v=throwing();if(!v)return null;
      for(const h of fleet.aboard(v))G.killHusk(h,G.V(0,1,0),'body','p');
      run(60);return {st:v.st,hook:!!v.hook}
    });
    assert.deepEqual(boat,{st:'adrift',hook:false},'a hook hangs in the air without anyone to throw it')
  },
  // The round ends while a hook is in the air.
  async over(){
    const page=await crossing();
    const boat=await page.evaluate(()=>{
      const {S,fleet}=G;for(let k=0;k<4;k++)fleet.setOut('skiff',k%2?1:-1,1);
      const throwing=()=>fleet.vessels.find(v=>v.errand==='board'&&v.st==='row'&&v.hook&&v.hook.fly<1);
      for(let i=0;i<6000&&!throwing();i++){S.st=100;G.step(1/60)}
      const v=throwing();if(!v)return null;
      S.st=0;for(let i=0;i<60;i++)G.step(1/60);
      return {over:S.over,st:v.st,hook:!!v.hook}
    });
    assert.deepEqual(boat,{over:1,st:'row',hook:false},'a boat that turns away drags a frozen rope')
  },
  // A banner still waits for its turn when the round ends. Only a round that opens with practice has none of its own to replace it.
  async banner(){
    const page=await crossing();
    const heard=await page.evaluate(()=>{
      const again=()=>{localStorage.setItem('bread-and-bolts-practice-ship','1');G.begin()};
      const {S,fleet}=G,said=()=>document.getElementById('msg')!.textContent!,far='far side';
      S.mode='end';again();
      // Tries until a boat ties up while the first banner still shows, so that the next one has to wait.
      for(let n=0;n<6;n++){
        for(let k=0;k<4;k++)fleet.setOut('skiff',1,1);
        const tied=()=>fleet.vessels.some(v=>v.st==='tied');
        for(let i=0;i<8000&&!tied();i++){S.st=100;G.step(1/60)}
        const waits=tied()&&!said().includes(far);
        for(let i=0;i<600&&S.mode!=='end';i++){S.st=0;G.step(1/60)}
        again();if(!waits)continue;
        for(let i=0;i<600;i++){G.step(1/60);if(said().includes(far))return 'the last round'}
        return 'nothing'
      }
      return null
    });
    assert.equal(heard,'nothing','a new round opens with the banner of the last one')
  },
  // Safari reports a sound that is about to stop as still running. Chrome is made to do the same here.
  async sound(){
    const page=await play(()=>{
      const A=AudioContext.prototype,suspend=A.suspend,state=Object.getOwnPropertyDescriptor(BaseAudioContext.prototype,'state')!.get!,w=window as unknown as {race: boolean;late: number;sound: () => string};
      w.late=0;Object.defineProperty(A,'state',{get(){return performance.now()<w.late?'running':state.call(this)}});
      A.suspend=function(){
        const done=suspend.call(this);w.sound=()=>state.call(this);
        if(w.race){w.race=false;w.late=performance.now()+50;document.getElementById('go')!.click()}
        return done
      }
    });
    // Without the music, whose start would wake the sound by itself.
    await page.evaluate(()=>{const e=document.getElementById('music') as HTMLInputElement;e.checked=false;e.dispatchEvent(new Event('change'))});
    await page.mouse.click(700,400);await page.waitForTimeout(600);
    await page.evaluate(()=>{(window as unknown as {race: boolean}).race=true;window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}))});
    assert.ok(await menuOpen(page));await page.waitForTimeout(1200);
    assert.equal(await menuOpen(page),false,'the round resumed as the sound stopped');
    assert.equal(await page.evaluate(()=>(window as unknown as {sound: () => string}).sound()),'running','the round goes on in silence')
  },
  // Esc while the next place gets ready behind the loading picture.
  async travel(){
    const page=await play();await page.keyboard.press('Escape');if(!await menuOpen(page))await page.keyboard.press('Escape');
    await page.locator('#way').waitFor();await page.locator('#at-ship .reach').click();
    const paused=await page.evaluate(async()=>{
      document.getElementById('leave')!.click();await new Promise(r=>setTimeout(r,50));
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));
      return {leaving:document.getElementById('menu')!.inert,playing:document.getElementById('menu')!.hidden}
    });
    assert.deepEqual(paused,{leaving:true,playing:false},'the round goes on behind the loading picture');
    await page.waitForURL(site+'/ship',{timeout:30000})
  },
};
try{
  // Two at a time, because each draws the whole game.
  const names=Object.keys(checks).filter(n=>process.argv.length<3||process.argv.includes(n)),failed: unknown[]=[];
  const next=async(): Promise<void>=>{const n=names.shift();if(!n)return;try{await checks[n]();console.log('ok',n)}catch(e){failed.push(e);console.log('FAILED',n,(e as Error).message)}return next()};
  await Promise.all([next(),next()]);
  assert.equal(failed.length,0,failed.length+' failed')
}finally{await browser.close();server.close()}
