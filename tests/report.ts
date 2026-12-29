// The web build reports each round once: started, finished or left. Uses the real Pirsch script, but nothing leaves this machine.
// node tests/report.ts
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
const TYPES={html:'text/html',js:'text/javascript',webp:'image/webp',jpg:'image/jpeg',woff2:'font/woff2',m4a:'audio/mp4',png:'image/png'};
const script=await (await fetch('https://api.pirsch.io/pa.js')).text();
// A real server, because request interception misses what a closing page sends.
interface Sent {
  event_name: string;
  event_duration?: number;
  event_meta?: Record<string, string>;
  non_interactive?: boolean;
}
let current: {mode: string; held: Promise<unknown>; events: Sent[]};
const server=http.createServer(async(q,a)=>{
  const path=new URL(q.url!,'http://x').pathname,reply=(status: number,type?: string,body?: string | Buffer)=>{a.writeHead(status,type?{'Content-Type':type}:{});a.end(body)},{mode,held,events}=current;
  if(path==='/static/files/pa.js'){if(mode==='blocked')return q.socket.destroy();if(mode==='late')await held;return reply(200,'text/javascript',script)}
  if(path==='/p/e'){let body='';for await(const part of q)body+=part;events.push(JSON.parse(body));return reply(200)}
  if(path.startsWith('/p/'))return reply(200);
  const file='dist'+(path==='/'?'/index.html':path);
  return fs.existsSync(file)?reply(200,(TYPES as Record<string,string>)[file.split('.').pop()!],fs.readFileSync(file)):reply(404)
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok as ()=>void));
// Pirsch sends nothing from localhost, so the page gets another name.
const SITE=`http://game.test:${(server.address() as AddressInfo).port}/`;
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--host-resolver-rules=MAP game.test 127.0.0.1']});
async function open(mode?: string){
  const context=await browser.newContext({viewport:{width:800,height:450}}),page=await context.newPage(),events: Sent[]=[],errors: string[]=[];
  let release!: (v?: unknown)=>void;const held=new Promise(ok=>release=ok);
  page.on('pageerror',e=>errors.push(e.message));
  // Pirsch ignores automated browsers.
  await page.addInitScript(()=>Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false}));
  current={mode: mode!,held,events};
  await page.goto(SITE+'#test',{waitUntil:'commit'});
  await page.waitForFunction(()=>window.G&&!document.getElementById('load'),null,{timeout:60000});
  return {page,events,errors,release,context}
}
const until=async(events: Sent[],n: number)=>{for(let i=0;i<50&&events.length<n;i++)await new Promise(ok=>setTimeout(ok,100));assert.equal(events.length,n,JSON.stringify(events.map(e=>e.event_name)))};
const brief=(e: Sent)=>[e.event_name,e.event_duration,e.event_meta,!!e.non_interactive];
try{
  const {page,events,errors,context}=await open();
  await page.evaluate(()=>{G.begin(true);G.S.manual=1});await until(events,1);
  assert.deepEqual(brief(events[0]),['Game started',0,{replay:'no'},true]);
  await page.evaluate(()=>{Object.assign(G.S,{clock:123.4,wave:1,kills:14,shots:20,hits:9,built:3,st:0,phase:'war'});G.step(1/60);for(let i=0;i<400;i++)G.step(1/30)});await until(events,2);
  const [name,seconds,meta,quiet]=brief(events[1]);
  assert.deepEqual([name,seconds,meta,quiet],['Game finished',123,{result:'lost',wave:'2',kills:'10-19',accuracy:'40-49%',towers:'3'},false]);
  await page.evaluate(()=>G.begin(true));await until(events,3);
  assert.deepEqual(brief(events[2]),['Game started',0,{replay:'yes'},false]);
  await page.evaluate(()=>{G.S.clock=12});
  await page.goto('about:blank');await until(events,4);
  assert.equal(events[3].event_name,'Game left');assert.deepEqual(events[3].event_meta,{wave:'practice'});assert(events[3].event_duration!>=12);assert.equal(events[3].non_interactive,true);
  assert.deepEqual(errors,[]);await context.close();
  const late=await open('late');
  await late.page.evaluate(()=>G.begin(true));assert.equal(late.events.length,0);late.release!();await until(late.events,1);
  assert.equal(late.events[0].event_name,'Game started');await late.context.close();
  const blocked=await open('blocked');
  await blocked.page.evaluate(()=>{G.begin(true);G.S.st=0;G.step(1/60)});assert.deepEqual(blocked.errors,[]);assert.equal(blocked.events.length,0);
  console.log('Round events are right, also with a late or blocked script.')
}finally{await browser.close();server.close()}
