import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker/index.ts';

const SITE='https://game.test',PAGE=encodeURIComponent(SITE+'/?utm_source=x');
// What the worker sent on to Pirsch.
interface Call {
  url: unknown;
  method: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}
async function run(path: string,init: RequestInit={},env: {PIRSCH_ACCESS_KEY?: string}={PIRSCH_ACCESS_KEY:'pa_test'},status: number | 'down'=200){
  const calls: Call[]=[],real=globalThis.fetch,log=console.error;
  globalThis.fetch=async(url: unknown,o?: RequestInit)=>{calls.push({url,...o,body:o!.body&&JSON.parse(String(o!.body))} as Call);if(status==='down')throw new Error('down');return new Response('x',{status})};
  console.error=()=>{};
  try{
    const headers={'CF-Connecting-IP':'192.0.2.1','User-Agent':'UA','Accept-Language':'en',...init.headers};
    const assets={fetch:async()=>new Response('',{status:404})};
    return {calls,answer:await worker.fetch(new Request(SITE+path,{...init,headers}),{ASSETS:assets,...env},{waitUntil(){}})}
  }finally{globalThis.fetch=real;console.error=log}
}

test('a page view reaches Pirsch with the visitor and the key',async()=>{
  const {calls:[c],answer}=await run(`/p/pv?url=${PAGE}&t=Bread&ref=https%3A%2F%2Fa.test&w=1280&h=720`);
  assert.equal(answer.status,200);
  assert.equal(c.url,'https://api.pirsch.io/api/v1/hit');assert.equal(c.method,'POST');
  assert.equal(c.headers.Authorization,'Bearer pa_test');
  assert.equal(c.body.url,SITE+'/?utm_source=x');assert.equal(c.body.ip,'192.0.2.1');assert.equal(c.body.user_agent,'UA');
  assert.equal(c.body.accept_language,'en');assert.equal(c.body.referrer,'https://a.test');assert.equal(c.body.screen_width,1280);
});
test('an event keeps its data but cannot choose its address',async()=>{
  const {calls:[c]}=await run('/p/e',{method:'POST',body:JSON.stringify({url:SITE+'/',event_name:'Win',ip:'203.0.113.9'})});
  assert.equal(c.url,'https://api.pirsch.io/api/v1/event');assert.equal(c.body.event_name,'Win');assert.equal(c.body.ip,'192.0.2.1');
});
test('bad requests and a missing key send nothing',async()=>{
  for(const [path,init,env,status] of [
    ['/p/pv?url=https%3A%2F%2Fother.test',{},undefined,400],['/p/pv',{},undefined,400],
    ['/p/e',{method:'POST',body:'{'},undefined,400],['/p/pv?url='+PAGE,{method:'POST'},undefined,405],
    ['/p/pv?url='+PAGE,{},{},503]
  ] as [string,RequestInit,{PIRSCH_ACCESS_KEY?: string} | undefined,number][]){
    const {calls,answer}=await run(path,init,env);
    assert.equal(answer.status,status);assert.equal(calls.length,0);
  }
});
test('an outage stays quiet and other paths are untouched',async()=>{
  assert.equal((await run('/p/pv?url='+PAGE,{},undefined,'down')).answer.status,502);
  assert.equal((await run('/static/files/pa.js',{},undefined,'down')).answer.status,502);
  const {calls,answer}=await run('/missing');
  assert.equal(answer.status,404);assert.equal(calls.length,0);
});
