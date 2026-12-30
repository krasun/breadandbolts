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
  if(path==='/')path='/index.html';if(path==='/mountain-gates')path+='.html';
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
  await go(p,'at-village');assert.equal(p.url(),site+'/mountain-gates');assert.equal(await here(p),'at-village');
  await go(p,'at-caravan');assert.equal(p.url(),site+'/');assert.equal(await here(p),'at-caravan');
  await p.goto(file);await ready(p);await menu(p);
  await go(p,'at-village');assert.equal(p.url(),file+'#mountain-gates');assert.equal(await here(p),'at-village');
  // New graphics restart the round in the same place.
  await p.selectOption('#gfx','full');await Promise.all([p.waitForEvent('load'),p.click('#yes')]);await ready(p);await menu(p);
  assert.equal(await here(p),'at-village','new graphics keep the place');
  await go(p,'at-caravan');assert.equal(p.url(),file);
  assert.deepEqual(errors,[]);
  console.log('Passed: highlight, question, No, Esc, a click elsewhere, keyboard, both ways on the site and in the single file, and graphics keep the place.')
}finally{await browser.close();server.close()}
