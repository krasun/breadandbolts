// The first bolt shatters a shield without hurting its bearer; the next hits the person.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Husk} from '../src/types.ts';
// The shield bearer and the record after one shot.
interface Struck {
  st: string;
  hp: number;
  broken: boolean;
  shield: boolean;
  hits: number;
  chain: number;
  kills: number;
  label: string;
}
// What this check leaves on the page for its later steps.
interface Tools {
  h: Husk;
  shot: (frames?: number) => Struck;
}
declare const window: Window & typeof globalThis & Tools;
declare const h: Tools['h'], shot: Tools['shot'];
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  await page.evaluate(()=>{
    G.begin();G.S.manual=1;G.god(true);
    for(const p of G.pads)if(p.tw)G.hurtTower(p.tw,100);
    const {S,V,height,cam}=G,z=-85;
    G.husks.L.length=0;S.reinforce=1e9;S.want=true;S.foc=1;S.yaw=0;
    window.h=G.husks.spawn('shield',V(0,height(0,z),z));
    Object.assign(h,{st:'cover',fire:1e3,wait:1e3,v:0,yaw:0,sp:0});
    for(let i=0;i<40;i++)G.step(1/60);
    window.shot=(frames=150)=>{
      S.rel=0;S.lastCam=S.t;
      G.step(1/240); // Restores the camera after a screenshot.
      const p=h.pts[2].clone().add(h.pts[3]).multiplyScalar(.5).setY(h.pts[2].y-.2);
      const d=G.lob(cam.position,p,G.SPEED);
      S.yaw=Math.atan2(-d.x,-d.z);S.pitch=Math.asin(d.y);S.kick=S.kv=0;
      G.step(1/240);S.shots=0;G.press();
      for(let i=0;i<frames;i++)G.step(1/60);
      return {st:h.st,hp:h.hp,broken:!!h.broken,shield:!!h.shP,hits:S.hits,chain:S.chain,kills:S.kills,
        label:document.querySelector('#reward')!.ariaLabel+document.querySelector('#reward')!.textContent}
    };
  });
  const snap=async (n: string)=>{if(process.argv[2]){
    await page.evaluate(()=>{
      const c=G.cam,p=h.p;c.position.set(p.x+2,p.y+1.8,p.z+4.5);c.lookAt(p.x,p.y+.9,p.z);c.fov=45;
      c.updateProjectionMatrix();c.updateMatrixWorld();G.gun.visible=false;G.husks.draw();G.draw()});
    await page.screenshot({path:`${process.argv[2]}/${n}.png`})}};
  await snap('before');
  const first=await page.evaluate(()=>shot(59));await snap('breaking');
  await page.evaluate(()=>{for(let i=0;i<90;i++)G.step(1/60)});await snap('broken');
  const second=await page.evaluate(()=>shot());await snap('dead');
  console.log({first,second});
  assert.deepEqual([first.st,first.hp,first.broken,first.shield],['cover',1,true,false]);
  assert.deepEqual([first.hits,first.chain,first.kills],[1,1,0]);
  assert.match(first.label,/^Shield broken$/);
  assert.deepEqual([second.st,second.hits,second.chain,second.kills],['dead',2,2,1]);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
