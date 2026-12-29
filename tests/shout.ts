// "Friendly fire!" follows every hit of yours on a Roman, and nothing else.
// Cries of pain follow only the bolt camera's impact, some of your other hits and your own wounds.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type {Husk, Replay, Side} from '../src/types.ts';
// What this check leaves on the page for its later steps.
interface Tools {
  heard: number[];
  voices: AudioBuffer;
}
declare const window: Window & typeof globalThis & Tools;
declare const heard: Tools['heard'], voices: Tools['voices'];
const source=fs.readFileSync(new URL('../src/audio.ts',import.meta.url),'utf8');
const [start,length]=JSON.parse(source.match(/friendly:(\[[^\]]+\])/)![1].replace(/(^|[^\d])\./g,'$10.'));
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
try{
  const page=await browser.newPage({viewport:{width:1024,height:640}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.heard=[];
    const play=AudioBufferSourceNode.prototype.start,decode=BaseAudioContext.prototype.decodeAudioData;
    AudioBufferSourceNode.prototype.start=function(...a){if(a.length===3)heard.push(a[1]!);return play.apply(this,a)};
    BaseAudioContext.prototype.decodeAudioData=function(...a){return decode.apply(this,a).then(b=>{window.voices=b;return b})}
  });
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  await page.evaluate(()=>{G.S.mode='end';G.begin();G.S.manual=1});
  await page.waitForFunction(()=>window.voices);
  const level=await page.evaluate(([a,n])=>{
    const r=voices.sampleRate,d=voices.getChannelData(0).slice(a*r,(a+n)*r);
    return {long:voices.duration>=a+n,peak:d.reduce((m,x: number)=>Math.max(m,Math.abs(x)),0)}
  },[start,length]);
  assert.ok(level.long&&level.peak>.5,JSON.stringify(level));
  const shouts=await page.evaluate(async start=>{
    const {V,S}=G,out={} as {wound: unknown; enemy: unknown; kill: unknown; dead: string; body: unknown; crew: unknown};
    S.mode='end';G.begin();S.manual=1;G.god(true);
    const count=async (f: () => void)=>{
      heard.length=0;await new Promise(r=>setTimeout(r,150));f();for(let i=0;i<60;i++)G.step(1/60);
      await new Promise(r=>setTimeout(r,60));
      return heard.filter((x: number)=>x===start).length
    };
    const shoot=(h: Husk,who: string)=>{
      const o=h.pts[2].clone().lerp(h.pts[3],.5).add(V(0,0,1));
      G.loose(o,V(0,0,-1),112,{who: who as Side,x:true,o:o.clone()})
    };
    const h=G.allies[0];
    out.wound=await count(()=>shoot(h,'p'));
    out.enemy=await count(()=>shoot(h,'e'));
    out.kill=await count(()=>{h.hp=.1;shoot(h,'p')});
    out.dead=h.st;
    out.body=await count(()=>shoot(h,'p'));
    out.crew=await count(()=>shoot(G.pads[0].tw!.men[0],'p'));
    return out
  },start);
  assert.deepEqual(shouts,{wound:1,enemy:0,kill:1,dead:'dead',body:0,crew:1});
  const cries=await page.evaluate(async()=>{
    const {V,S,husks,height}=G,out={} as Record<'camera' | 'mine' | 'head' | 'crew' | 'fight' | 'guard' | 'me', unknown>,real=Math.random;
    S.mode='end';G.begin();S.manual=1;G.god(true);
    for(const p of G.pads)if(p.tw)G.hurtTower(p.tw,100);
    const pained=()=>heard.filter((x: number)=>x>5&&x<6).length;
    const count=async(f: (h: Husk)=>void,cam?: boolean,seconds=1)=>{
      husks.L.length=0;G.arrowsClear();S.reinforce=1e9;S.ac=null;S.lastCam=cam?-99:S.t;S.t+=20;if(!cam)S.lastCam=S.t;
      await new Promise(r=>setTimeout(r,200));heard.length=0;
      const h=husks.spawn('husk',V(0,height(0,-85),-85));Object.assign(h,{st:'cover',fire:50,wait:50,v:0,sp:0,cr:1,yaw:0});
      for(let i=0;i<20;i++)G.step(1/60);
      // Every chance comes up.
      Math.random=()=>0;f(h);let flying=0;
      for(let i=0;i<seconds*60;i++){G.step(1/60);if((S.ac as Replay | null)?.fly)flying=Math.max(flying,pained())}
      Math.random=real;await new Promise(r=>setTimeout(r,60));
      return cam?{flying,after:pained()}:pained()
    };
    const shoot=(h: Husk,who: string,head?: boolean)=>{
      const p=head?h.pts[4].clone():h.pts[2].clone().lerp(h.pts[3],.5).setY(h.pts[2].y-.2),o=p.clone().add(V(0,0,1));
      h.hp=.1;G.loose(o,V(0,0,-1),112,{who: who as Side,x:who==='p',o:V(0,p.y,-10)})
    };
    out.camera=await count(h=>shoot(h,'p'),true,6);
    out.mine=await count(h=>shoot(h,'p'));
    out.head=await count(h=>shoot(h,'p',true));
    out.crew=await count(h=>shoot(h,'g'));
    out.fight=await count(h=>G.killHusk(h,V(),'body','m'));
    out.guard=await count(()=>{const g=G.allies[0];g.hp=.1;shoot(g,'e')});
    G.god(false);
    out.me=await count(()=>{G.damage(5,V(0,0,1));G.damage(5,V(0,0,1))});
    G.god(true);
    return out
  });
  assert.deepEqual(cries,{camera:{flying:0,after:1},mine:1,head:0,crew:0,fight:0,guard:0,me:1});
  assert.deepEqual(errors,[]);
  console.log('Passed friendly fire and cry of pain checks.')
}finally{await browser.close()}
