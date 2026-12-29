// The training board behind the ledge: real shots land where they are aimed, move the board and cost nothing.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
// What the player sees after one shot at the board.
interface Shown {
  shots: number;
  hits: number;
  bolts: number;
  label: string | null;
  tip: boolean;
  sway: number;
  jolt: number;
  flag: number;
  tipped: number;
}
// What this check leaves on the page for its later steps.
interface Tools {
  tick: (n: number) => void;
  shoot: (i: number, dx?: number, dy?: number, wait?: number) => Shown;
}
declare const window: Window & typeof globalThis & Tools;
declare const tick: Tools['tick'], shoot: Tools['shoot'];
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const snap=async (n: string)=>{if(process.argv[2]){await page.evaluate(()=>G.draw());await page.screenshot({path:`${process.argv[2]}/range-${n}.png`})}};
  await page.evaluate(()=>{
    const {S,V,cam,range}=G;G.begin();S.manual=1;G.god(true);
    window.tick=(n: number)=>{for(let i=0;i<n;i++){S.st=100;S.reinforce=1e9;G.step(1/60)}};
    // Aim a real shot at a point on one painted aim, or on bare planks.
    window.shoot=(i: number,dx=0,dy=0,wait=60)=>{
      S.reward=0;S.want=true;S.foc=1;S.pose=2;S.cr=2;S.rel=0;S.yaw=Math.PI;tick(8);S.rel=0;
      const at=(i<0?range.board:range.aims[i].g).localToWorld(V(dx,dy,0)),d=G.lob(cam.position,at,G.SPEED);
      S.yaw=Math.atan2(-d.x,-d.z);S.pitch=Math.asin(d.y);S.kick=S.kv=0;G.step(1/240);
      const tip=document.querySelector('#landing')!.classList.contains('target');G.press();
      let sway=0,jolt=0,flag=0,tipped=0;
      for(let k=0;k<wait;k++){tick(1);sway=Math.max(sway,Math.abs(range.sway.x));if(i>=0){const a=range.aims[i];jolt=Math.max(jolt,Math.abs(a.push.x));tipped=Math.max(tipped,Math.abs(a.tx.x)+Math.abs(a.ty.x));flag=Math.max(flag,a.rise.x)}}
      return {label:S.reward>0?document.querySelector('#reward')!.ariaLabel:'',tip,sway,jolt,tipped,flag,shots:S.shots,hits:S.hits,chain:S.chain,bolts:range.bolts.length}
    }
  });
  await page.evaluate(()=>{const {S}=G;S.yaw=Math.PI;S.pitch=0;tick(20)});await snap('start');
  const bull=await page.evaluate(()=>shoot(0,0,0,75));await snap('bullseye');
  const outer=await page.evaluate(()=>shoot(0,.44,0));
  const small=await page.evaluate(()=>shoot(2,0,0));
  const bare=await page.evaluate(()=>shoot(-1,.72,-.6));await snap('after');
  const rest=await page.evaluate(()=>{tick(60*20);return {calm:G.range.calm,flags:G.range.aims.map(a=>a.flag.visible),swing:G.range.hang.rotation.x}});
  const more=await page.evaluate(()=>{
    const {S,V}=G;for(let i=0;i<14;i++)shoot(1,0,0,30);const cap=G.range.bolts.length;
    // A streak survives practice, and the last bolt in the quiver comes back loaded.
    S.chain=3;S.ttl=6;shoot(1,0,0,40);const chain=S.chain;
    S.shots=G.BOLTS-1;const last=shoot(1,0,0,40),reload=S.rel>0;
    // Walk into the board from the front.
    S.p.set(-4,G.height(-4,10),10);S.pose=S.cr=0;S.want=false;S.yaw=Math.PI;G.K.KeyW=1;tick(240);G.K.KeyW=0;const z=S.p.z;
    S.over=1;return {cap,chain,last:last.shots,left:G.BOLTS-S.shots,reload,z}
  });
  console.log({bull,outer,small,bare,rest,more});
  assert.equal(bull.label,'Bullseye');assert.ok(bull.tip&&bull.sway>.05&&bull.sway<.5&&bull.jolt>.01&&bull.flag>.9);
  assert.equal(outer.label,'');assert.ok(outer.tipped>.05&&outer.tipped<.7);
  assert.equal(small.label,'Bullseye');assert.equal(bare.label,'');
  for(const r of [bull,outer,small,bare])assert.deepEqual([r.shots,r.hits],[0,0]);
  assert.equal(bare.bolts,4);
  assert.ok(rest.calm&&Math.abs(rest.swing)<.003&&!rest.flags.some(Boolean));
  assert.equal(more.cap,12);assert.equal(more.chain,3);assert.equal(more.left,1);assert.ok(more.reload);
  assert.ok(more.z>12&&more.z<14.9);
  assert.deepEqual(errors,[]);
  console.log('Passed: the training board.')
}finally{await browser.close()}
