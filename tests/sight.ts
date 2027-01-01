// Run after npm run build. Sweep the actual Mountain Gates view in Focus.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:2000,height:1148}});
  await page.goto(new URL('../bread-and-bolts.html#test-mountain-gates',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  await page.waitForSelector('#load',{state:'detached'});
  const sweep=await page.evaluate(()=>{
    G.begin();
    const {S}=G;
    S.manual=1;
    S.yaw=0;
    S.want=true;
    S.foc=1;
    const tip=document.getElementById('landing')!;
    return [-.06,-.04,-.02,0,.02,.04,.06].map(pitch=>{
      S.pitch=pitch;
      G.step(1/60);
      return {pitch,hidden:tip.hidden,range:parseInt(tip.textContent!),y:parseFloat(tip.style.top),
        tick:getComputedStyle(tip,'::after').content!=='none'}
    })
  });
  console.table(sweep);
  assert.ok(sweep.every(m=>!m.hidden&&m.tick&&m.range>75));
  assert.ok(sweep.every((m,i)=>!i||m.range>sweep[i-1].range&&m.y>sweep[i-1].y));
  // Turn side-on to the world axes. Measure fired bolts in the sight's frame.
  const groups=await page.evaluate(()=>{
    const {S,cam}=G;
    S.speed=S.air=S.cr=0;
    S.foc=1;
    return [0,Math.PI/2,-Math.PI/2,Math.PI].map(yaw=>{
      cam.rotation.set(0,yaw,0,'YXZ');
      const inverse=cam.quaternion.clone().invert();
      const offsets=[];
      for(let i=0;i<12;i++){
        S.rel=0;
        G.press();
        const local=S.last!.v.clone().applyQuaternion(inverse);
        offsets.push(local.x/-local.z);
      }
      return {yaw,width:Math.max(...offsets)-Math.min(...offsets)}
    });
  });
  console.table(groups);
  assert.ok(groups.every(g=>g.width>1e-8&&g.width<=.002001));
}finally{await browser.close()}
