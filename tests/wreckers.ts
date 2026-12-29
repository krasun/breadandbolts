// A crowd at the wagons drains the caravan no faster than three raiders, and a dead ram crew costs it nothing.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:640,height:360}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const out=await page.evaluate(()=>{
    const {S,V,STATION,husks,assault,step,height}=G;
    function setup(){
      S.mode='end';G.begin();S.manual=1;G.god(true);S.reinforce=1e9;
      for(const p of G.pads)if(p.tw)G.hurtTower(p.tw,100);
      husks.L.length=0
    }
    // Health lost in five seconds of the last wave to n raiders at the wagons.
    const drain=(n: number)=>{
      setup();G.allies.length=husks.G.length=0;S.wave=4;
      for(let i=0;i<n;i++){
        const a=-2.6+i*2/n,x=STATION.x+Math.cos(a)*9.2,z=STATION.z+Math.sin(a)*9.2;
        const h=husks.spawn('husk',V(x,height(x,z),z));h.st='sap';h.sap=1
      }
      for(let i=0;i<150;i++)step(1/30);
      return 100-S.st
    };
    const out={drains:[1,3,12].map(drain)} as {drains: number[]; ram: (number | boolean)[]};
    setup();G.spawn('ram');
    const m=assault.engines[0];m.crew.forEach(h=>h.hp=1e3);
    for(let i=0;i<1200&&m.p.z<-71;i++)step(1/30);
    m.crew.forEach(h=>G.killHusk(h,V(),'body','p'));
    for(let i=0;i<150;i++)step(1/30);
    out.ram=[m.p.z>=-71,!!m.struck,S.st,!!S.over];
    return out
  });
  console.log(out);
  assert.deepEqual(errors,[]);
  const [one,three,crowd]=out.drains;
  assert.ok(Math.abs(one-4.25)<.1&&Math.abs(three-12.75)<.2);
  assert.ok(Math.abs(crowd-three)<.01);
  assert.deepEqual(out.ram,[true,false,100,false]);
  console.log('Passed wagon drain checks.')
}finally{await browser.close()}
