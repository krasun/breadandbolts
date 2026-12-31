// The map in the menu: highlights a place, asks before it goes there, and goes. Run after npm run build.
// Plays both the single file and the site, with real clicks and keys.
import {chromium,type Page} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
const root=new URL('../dist',import.meta.url).pathname,types: Record<string,string>={html:'text/html',js:'text/javascript',jpg:'image/jpeg',webp:'image/webp',woff2:'font/woff2',m4a:'audio/mp4'};
const server=http.createServer((q,r)=>{
  let path=new URL(q.url!,'http://x').pathname;const packed=path.startsWith('/br/');
  if(path==='/')path='/index.html';if(/^\/(caravan|village|mountain-gates|ship|arena|home)$/.test(path))path+='.html';
  try{const data=fs.readFileSync(root+(packed?path.replace('/br/','/assets/')+'.br':path));r.writeHead(200,{'content-type':types[path.split('.').pop()!]??'',...packed&&{'content-encoding':'br'}});r.end(data)}
  catch{r.writeHead(404);r.end()}
}).listen(0);
await new Promise(r=>server.once('listening',r));
const site='http://localhost:'+(server.address() as AddressInfo).port,file=new URL('../bread-and-bolts.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']}),errors: string[]=[];
const ready=(p: Page)=>p.waitForSelector('#load',{state:'detached',timeout:60000});
const menu=async(p: Page)=>{if(!await p.locator('#menu').isVisible())await p.keyboard.press('Escape');await p.locator('#way').waitFor()};
const dot=(p: Page,id: string)=>p.locator('#'+id+' .reach').click();
const asked=(p: Page)=>p.locator('#move').isVisible();
const go=async(p: Page,id: string)=>{await dot(p,id);await Promise.all([p.waitForEvent('load',{timeout:60000}),p.click('#leave')]);await ready(p);await menu(p)};
const here=(p: Page)=>p.evaluate(()=>document.querySelector('.spot.here')!.id);
try{
  const p=await (await browser.newContext({viewport:{width:1440,height:810}})).newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(site+'/');await ready(p);await menu(p);
  assert.equal(await here(p),'at-caravan');assert.equal(await asked(p),false);
  // The unlabeled farmhouse is the last stop. Rome is only a landmark.
  assert.equal(await p.locator('#home text').count(),0);
  const home=p.getByRole('button',{name:'Home',exact:true});
  await home.focus();await p.keyboard.press('Space');
  assert.equal(await p.textContent('#where'),'Go home?');assert.ok(await asked(p));
  await p.click('#stay');assert.ok(await home.evaluate(el=>document.activeElement===el));
  assert.equal(await p.textContent('#rome text'),'Rome');
  const rome=p.locator('#rome');
  assert.equal(await rome.getAttribute('tabindex'),null);
  await rome.click({force:true});assert.equal(await asked(p),false);
  const glow=()=>p.evaluate(()=>+getComputedStyle(document.getElementById('at-village')!).opacity),muted=await glow();
  await p.hover('#at-village .reach');await p.waitForTimeout(250);assert.ok(await glow()>muted,'hovering highlights a place');
  await dot(p,'at-village');assert.ok(await asked(p));assert.equal(await p.textContent('#where'),'Go to the village?');
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
  await p.click('#stay');assert.equal(await asked(p),false,'No keeps the round');
  await dot(p,'at-village');await p.keyboard.press('Escape');
  assert.equal(await asked(p),false);assert.ok(await p.locator('#menu').isVisible(),'Esc closes only the question');
  await dot(p,'at-village');await p.mouse.click(300,60);assert.equal(await asked(p),false,'a click elsewhere closes it');
  await p.locator('#at-caravan .reach').click({force:true});assert.equal(await asked(p),false,'the place you are in asks nothing');
  await p.focus('#at-village');await p.keyboard.press('Enter');assert.ok(await asked(p),'the keyboard works too');await p.click('#stay');
  assert.equal(p.url(),site+'/');
  // An experienced caravan player still gets the opening at each new place.
  await p.evaluate(()=>{localStorage.setItem('bread-and-bolts-played','2');localStorage.setItem('bread-and-bolts-practice-desert','2')});
  await go(p,'at-village');assert.equal(p.url(),site+'/village');assert.equal(await here(p),'at-village');
  await go(p,'at-ship');assert.equal(p.url(),site+'/ship');assert.equal(await here(p),'at-ship');assert.match(await p.title(),/The Crossing/);
  // A newcomer reads the mission while the place loads, and the opening goes on with the same words in the same spot.
  // Once practice is over for a player, both are gone and the picture is the view from the ledge.
  const words=(sel: string)=>p.evaluate(s=>{const e=document.querySelector(s)!,h=e.querySelector('h2')!.getBoundingClientRect();return [e.textContent,Math.round(h.top),Math.round(h.height)]},sel);
  const picture=()=>p.evaluate(()=>(document.querySelector('#load img') as HTMLImageElement).src);
  await p.goto(site+'/ship',{waitUntil:'commit'});await p.waitForSelector('#load.tale .say');await p.evaluate(()=>document.fonts.ready);
  const told=await words('#load .say');assert.match(await picture(),/-ship\.webp$/);
  await ready(p);assert.ok(await p.evaluate(()=>document.body.classList.contains('intro')),'the opening follows');
  assert.deepEqual(await words('#msg'),told);
  await p.waitForFunction(()=>!document.body.classList.contains('intro'),null,{timeout:15000});
  const kept0=await p.evaluate(()=>{const n=localStorage.getItem('bread-and-bolts-practice-ship');localStorage.setItem('bread-and-bolts-practice-ship','2');return n});
  await p.reload({waitUntil:'commit'});await p.waitForSelector('#load img[src]');
  assert.match(await picture(),/-ship-ledge\.webp$/);assert.equal(await p.locator('#load.tale').count(),0);
  await ready(p);assert.equal(await p.evaluate(()=>document.body.className.includes('cine')),false,'no opening after practice');
  await p.evaluate(n=>n===null?localStorage.removeItem('bread-and-bolts-practice-ship'):localStorage.setItem('bread-and-bolts-practice-ship',n),kept0);
  await menu(p);await go(p,'at-arena');assert.equal(p.url(),site+'/arena');assert.equal(await here(p),'at-arena');
  assert.match(await p.title(),/Arena/);assert.equal(await p.textContent('#switchLabel'),'Gallery');
  await go(p,'home');assert.equal(p.url(),site+'/home');assert.equal(await here(p),'home');
  assert.match(await p.title(),/The Last Duel/);assert.equal(await home.getAttribute('aria-current'),'location');
  assert.equal(await home.getAttribute('aria-disabled'),'true');
  // The village keeps its old address.
  await p.goto(site+'/mountain-gates');await ready(p);await menu(p);assert.equal(await here(p),'at-village');
  await go(p,'at-caravan');assert.equal(p.url(),site+'/caravan');assert.equal(await here(p),'at-caravan');
  // Worlds and models are stored once. The question already prepares the other place, so going there starts no worker.
  const kept=(p: Page)=>p.evaluate(()=>new Promise<string[]>((done,fail)=>{const q=indexedDB.open('bread-and-bolts',1);q.onerror=fail;q.onsuccess=()=>{
    const names: string[]=[],t=q.result.transaction(['worlds','models']);for(const k of['worlds','models'])t.objectStore(k).getAllKeys().onsuccess=e=>names.push(...(e.target as IDBRequest<string[]>).result.map(n=>k+n.slice(n.indexOf('/'))));
    t.oncomplete=()=>{q.result.close();done(names)}}}));
  const filled=async(p: Page,n: number)=>{for(let i=0;i<100;i++){if((await kept(p)).length===n)return;await p.waitForTimeout(100)}assert.fail('stored only '+await kept(p))};
  const f=await (await browser.newContext({viewport:{width:1440,height:810}})).newPage();f.on('pageerror',e=>errors.push(e.message));
  await f.addInitScript(()=>{const W=Worker;let n=0;window.Worker=class extends W{constructor(u: string|URL){super(u);document.documentElement.dataset.hired=String(++n)}}});
  const hired=()=>f.evaluate(()=>+(document.documentElement.dataset.hired??0));
  await f.goto(site+'/');await ready(f);assert.equal(await hired(),6);await filled(f,6);
  await f.reload();await ready(f);assert.equal(await hired(),0,'a second visit makes nothing again');
  await menu(f);await dot(f,'at-village');await filled(f,12);
  await Promise.all([f.waitForEvent('load'),f.click('#leave')]);await ready(f);assert.equal(await hired(),0,'the village was ready');
  await menu(f);assert.equal(await here(f),'at-village');
  // An immediate Yes waits for the rest behind the picture. Damaged copies are dropped, and the next visit starts over.
  await f.evaluate(()=>new Promise<void>(done=>{const q=indexedDB.open('bread-and-bolts',1);q.onsuccess=()=>{const t=q.result.transaction(['worlds','models'],'readwrite');t.objectStore('worlds').clear();t.objectStore('models').clear();t.oncomplete=()=>{q.result.close();done()}}}));
  await go(f,'at-caravan');assert.equal(await hired(),0,'nothing was made twice');
  await f.evaluate(()=>new Promise<void>(done=>{const q=indexedDB.open('bread-and-bolts',1);q.onsuccess=()=>{const o=q.result.transaction('worlds','readwrite').objectStore('worlds');o.getAllKeys().onsuccess=e=>{for(const k of(e.target as IDBRequest<string[]>).result)if(k.endsWith('/rest'))o.put({role:'rest',after:[]},k)};o.transaction.oncomplete=()=>{q.result.close();done()}}}));
  await f.reload();await f.waitForFunction(()=>!document.getElementById('load')||/Could not/.test(document.getElementById('lt').textContent!));
  await f.reload();await ready(f);await filled(f,6);
  // A browser that stores nothing still plays.
  const g=await (await browser.newContext()).newPage();g.on('pageerror',e=>errors.push(e.message));
  await g.addInitScript(()=>{IDBFactory.prototype.open=()=>{throw new Error('refused')}});await g.goto(site+'/mountain-gates');await ready(g);
  await p.goto(file);await ready(p);await menu(p);
  await go(p,'at-village');assert.equal(p.url(),file+'#village');assert.equal(await here(p),'at-village');
  // New graphics restart the round in the same place.
  await p.selectOption('#gfx','full');await Promise.all([p.waitForEvent('load'),p.click('#yes')]);await ready(p);await menu(p);
  assert.equal(await here(p),'at-village','new graphics keep the place');
  await go(p,'at-ship');assert.equal(p.url(),file+'#ship');assert.equal(await here(p),'at-ship');
  await go(p,'at-arena');assert.equal(p.url(),file+'#arena');assert.equal(await here(p),'at-arena');
  await go(p,'home');assert.equal(p.url(),file+'#home');assert.equal(await here(p),'home');
  await go(p,'at-caravan');assert.equal(p.url(),file);
  assert.deepEqual(errors,[]);
  console.log('Passed: the mission on the loading screen, highlight, question, No, Esc, a click elsewhere, keyboard, both ways on the site and in the single file, graphics keep the place, and stored worlds are used, prepared ahead and replaced.')
}finally{await browser.close();server.close()}
