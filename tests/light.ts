// Run after npm run build. The light path without a graphics card, the first aid for a weak
// one, and the message for browsers without WebGL 2. Requires local Chrome.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Husk, RaiderType, Vec, View} from '../src/types.ts';
import type {Page} from 'playwright-core';
const url=new URL('../bread-and-bolts.html',import.meta.url).href;
const GPU=['--enable-gpu','--ignore-gpu-blocklist'],SOFT=['--disable-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
async function open(args: string[],run: (p: Page,errors: string[])=>Promise<void>,hash='#test'){
  const browser=await chromium.launch({channel:'chrome',args});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>/Shader Error|TypeError/.test(m.text())&&errors.push(m.text().slice(0,600)));
    await page.goto(url+hash);await run(page,errors)
  }finally{await browser.close()}
}
const ready=(p: Page)=>p.waitForFunction(()=>window.G,null,{timeout:90000});
await Promise.all([
  // Nothing but the processor: the light path starts by itself and the fight keeps real time.
  open(SOFT,async(p,errors)=>{
    await ready(p);
    const r=await p.evaluate(async()=>{
      G.god(true);G.begin();const wait=(ms: number)=>new Promise(r=>setTimeout(r,ms));await wait(3000);
      const a=G.S.t,t=performance.now();let n=0;while(performance.now()<t+8000){await new Promise(requestAnimationFrame);n++}
      return {light:G.light,pace:(G.S.t-a)/((performance.now()-t)/1000),fps:n/8,triangles:G.R.info.render.triangles}
    });
    console.log('no graphics card:',r.fps.toFixed(1),'fps,',r.triangles,'triangles, pace',r.pace.toFixed(2));
    assert.ok(r.light);assert.ok(r.fps>4,'playable frame rate');assert.ok(r.pace>.8,'no slow motion');assert.ok(r.triangles<350000);
    assert.deepEqual(errors,[])
  }),
  // Every kind of thing in the light path compiles and draws, and hits register.
  open(GPU,async(p,errors)=>{
    await ready(p);
    const r=await p.evaluate(()=>{
      const {S}=G;G.god(true);G.begin();S.manual=1;S.clock=40;
      for(const t of ['husk','shield','sling','lob','chief','sapper','smoke'] as RaiderType[])G.spawn(t);
      for(const pad of G.pads.filter(q=>!q.tw).slice(0,2))G.build(pad);
      for(let i=0;i<300;i++)G.step(.016);
      const h=G.husks.L.find(h=>h.st!=='dead'),n=G.husks.L.filter(h=>h.st==='dead').length;
      (G.killHusk as (h: Husk,push: Vec)=>void)(h!,G.V(0,0,-1));G.fx.burst(G.V(4,1,-80));G.step(.016);
      for(const v of ['archer','cmd'] as View[]){G.view(v);G.step(.016);G.draw()}
      S.hurt=1;G.draw();const veil=!document.getElementById('veil')!.hidden;
      // Look at real pixels: the frame must not be empty.
      const g=G.R.getContext(),q=new Uint8Array(4);let lit=0;
      for(let i=1;i<9;i++){g.readPixels(g.drawingBufferWidth*i/9|0,g.drawingBufferHeight/3|0,1,1,g.RGBA,g.UNSIGNED_BYTE,q);if(q[0]+q[1]+q[2]>60)lit++}
      return {light:G.light,dead:G.husks.L.filter(h=>h.st==='dead').length-n,veil,lit}
    });
    assert.ok(r.light&&r.veil);assert.equal(r.dead,1);assert.ok(r.lit>=6,'the ground should be painted');
    assert.deepEqual(errors,[])
  },'#testlight'),
  // A weak card trims effects, settles, and never bounces between resolutions.
  open(GPU,async(p,errors)=>{
    await ready(p);
    const r=await p.evaluate(()=>{
      G.god(true);G.begin();G.S.manual=1;const log=[],feed=(ms: number,s: number)=>{for(let t=0;t<s*1000;t+=ms)G.adapt(ms);G.resize();log.push(+G.pr().toFixed(2))};
      feed(16.7,6);const fresh=[G.light,!!G.post.lean,G.pr()];
      feed(28,20);G.step(.016);G.draw();const lean=G.post.lean;
      // Quick when small, slow as soon as it grows.
      const seen=[];for(let i=0;i<40;i++){const a=G.pr();for(let t=0;t<1600;t+=16)G.adapt(a>.8?26:16);if(G.pr()!==a)seen.push(G.pr())}
      for(let t=0;t<30000;t+=250)G.adapt(250);
      return {fresh,lean,changes:seen.length,slow:localStorage.getItem('bread-and-bolts-slow'),message:document.getElementById('msg')!.textContent}
    });
    assert.deepEqual(r.fresh,[false,false,1]);assert.ok(r.lean);assert.ok(r.changes<=4,'resolution bounced '+r.changes+' times');
    assert.equal(r.slow,'1');assert.match(r.message,/Light graphics/);
    // The next visit starts light, and the menu can overrule it.
    await p.reload();await ready(p);assert.ok(await p.evaluate(()=>G.light));
    await p.evaluate(()=>{const s=document.getElementById('gfx');s!.value='full';s!.onchange!({target:s} as unknown as Event)});
    await p.waitForFunction(()=>!location.hash);await p.goto('about:blank');await p.goto(url+'#test');await ready(p);
    assert.equal(await p.evaluate(()=>G.light),false);
    assert.deepEqual(errors,[])
  }),
  // A fast machine that something else slowed for a moment gets the whole picture back.
  open(GPU,async(p,errors)=>{
    await ready(p);
    const r=await p.evaluate(()=>{
      G.god(true);G.begin();G.S.manual=1;
      const feed=(ms: number,s: number)=>{for(let t=0;t<s*1000;t+=ms)G.adapt(ms);G.resize();return G.pr()},whole=()=>G.pr()===1&&!G.post.lean&&!G.post.thrift;
      feed(16.7,6);const floor=feed(30,15),lean=G.post.lean;
      // The second slowdown comes right after a step up, which then has to wait for its next chance.
      feed(16.7,6);feed(30,3);const held=feed(16.7,15),back=feed(16.7,120),all=whole(),again=[];
      // Slowdowns long after the picture came back do not use up its returns.
      for(let i=0;i<4;i++){feed(30,15);feed(16.7,60);again.push(whole())}
      G.step(.016);G.draw();return {floor,lean,held,back,all,again}
    });
    console.log('after a slowdown:',JSON.stringify(r));
    assert.equal(r.floor,.75);assert.ok(r.lean);assert.ok(r.held<1,'a step that failed must wait');
    assert.equal(r.back,1);assert.ok(r.all);assert.deepEqual(r.again,[true,true,true,true]);
    assert.deepEqual(errors,[])
  }),
  // No WebGL at all: say what to do.
  open(['--disable-gpu','--disable-software-rasterizer'],async p=>{
    await p.waitForFunction(()=>/acceleration/.test(document.getElementById('lt')?.textContent),null,{timeout:20000})
  })
]);
console.log('Passed light graphics, real-time pace, weak-card trimming, stable resolution, the menu choice and the WebGL message.');
