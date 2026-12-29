// Run after npm run build. The game must start even when its workers are missing, broken, silent or never arrive.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
const cases: [name: string,init: ()=>void,stall?: boolean][]=[
  ['as built',()=>{}],
  ['no workers',()=>{Reflect.deleteProperty(window,'Worker')}],
  ['workers refused',()=>{window.Worker=class{constructor(){throw new Error('refused')}} as unknown as typeof Worker}],
  ['workers that fail',()=>{const W=Worker;window.Worker=class extends W{constructor(){super(URL.createObjectURL(new Blob(['throw 1'])))}}}],
  ['workers that never answer',()=>{const W=Worker;window.Worker=class extends W{constructor(){super(URL.createObjectURL(new Blob([''])))}}}],
  ['a stalled download',()=>{},true]
];
try{
  await Promise.all(cases.map(async([name,init,stall])=>{
    const p=await browser.newPage({viewport:{width:640,height:360}}),errors: string[]=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(init);
    await p.route('https://game.test/**',route=>{
      const path=new URL(route.request().url()).pathname;
      if(path.startsWith('/static/')||path.startsWith('/p/'))return route.abort(); // Analytics
      if(stall&&path.includes('shaper'))return; // Never answered.
      if(path.startsWith('/br/'))return route.fulfill({status:404});
      return route.fulfill({path:fileURLToPath(new URL('../dist'+path,import.meta.url))})
    });
    const start=performance.now();
    await p.goto('https://game.test/index.html#test-full');
    await p.waitForSelector('#load',{state:'detached',timeout:60000});
    const parts=await p.evaluate(()=>{let n=0;G.scene.traverse(()=>n++);return n});
    console.log(name,'- ready after',Math.round(performance.now()-start),'ms,',parts,'parts');
    assert.deepEqual(errors.filter(e=>!/^(Uncaught )?1$/.test(e)),[]);assert.ok(parts>400);
    await p.close()
  }));
  console.log('Passed: the game starts with or without its workers.')
}finally{await browser.close()}
