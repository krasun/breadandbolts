// Raiders shooting at you sometimes reload standing, and move between places with a clear shot.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {RaiderType} from '../src/types.ts';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:640,height:360}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  // One kind of raider: how often he shot and moved, how he stood, and how far he strayed.
  interface Watched{men:number;shots:number;moves:number;tall:number;low:number;farthest:number;nearest:number;home:number;slow:number;stay:number[]}
  const out=await page.evaluate(()=>{
    const {S,V,STATION,husks,step,height}=G,out: Record<string,Watched>={};
    for(const type of ['husk','glint','sling','lob','chief']){
      const r=out[type]={men:0,shots:0,moves:0,tall:0,low:0,farthest:0,nearest:Infinity,home:Infinity,slow:0,stay:[] as number[]};
      for(const [x,z] of [[0,-110],[-22,-120],[24,-100],[8,-85]]){
        S.mode='end';G.begin();S.manual=1;G.god(true);S.reinforce=1e9;
        for(const p of G.pads)if(p.tw)G.hurtTower(p.tw,100);
        husks.L.length=0;G.arrowsClear();
        const h=husks.spawn(type as RaiderType,V(x,height(x,z),z));h.hp=99;G.plan(h);step(1/30);
        // A graze: it wounds without a near miss, so he starts calm.
        h.grudge=true;r.men++;
        const seen=new Set();let was=null,from=null,ran=0,since=0;
        for(let i=0;i<45*30;i++){
          step(1/30);const run=h.st==='run';
          for(const a of G.arrows)if(a.who==='e'&&!seen.has(a)){seen.add(a);r.shots++}
          if(run&&was==='cover'){from=h.p.clone();ran=0;r.stay.push(+(i/30-since).toFixed(1))}
          if(run)ran+=1/30;
          if(!run&&was==='run'&&from){r.moves++;since=i/30;r.farthest=Math.max(r.farthest,from.distanceTo(h.p));r.slow=Math.max(r.slow,ran)}
          // Between shots, well before he draws.
          if(!run&&h.fire>1.8){if(h.cr<.15)r.tall++;if(h.cr>.6)r.low++}
          r.nearest=Math.min(r.nearest,h.p.distanceTo(S.p));r.home=Math.min(r.home,h.p.distanceTo(STATION));was=h.st
        }
      }
    }
    return out
  });
  console.log(JSON.stringify(out));
  assert.deepEqual(errors,[]);
  for(const [t,r] of Object.entries(out)){
    assert.ok(r.moves>=r.men*2&&r.moves<=r.men*9,t+' moves '+r.moves);
    assert.ok(r.shots>r.moves&&r.farthest<18&&r.slow<=7,t);
    assert.ok(r.nearest>40&&r.home>18,t);
    if(t!=='sling'&&t!=='chief')assert.ok(r.tall>30&&r.low>30,t+' stance') // These two reload too fast to settle.
  }
  console.log('Passed flanking checks.')
}finally{await browser.close()}
