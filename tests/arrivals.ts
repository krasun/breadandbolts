import type * as T from 'three';
// Nobody may appear in plain sight. Watch a full round and check where every person and engine first shows up.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Engine, Husk} from '../src/types.ts';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:640,height:360}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const out=await page.evaluate(()=>{
    const {S,height,assault,husks,PADS,WAVES}=G;G.begin();S.manual=1;G.god(true);
    const eyes=[...[-10,0,10].map(x=>[x,height(x,-13)+1.7,-13]),...PADS.map(([x,z])=>[x,height(x,z)+7.4,z-.9])];
    const seen=(p: T.Vector3,up: number)=>eyes.some(e=>{
      const y=p.y+up,n=Math.ceil(Math.hypot(p.x-e[0],p.z-e[2])/1.5);
      for(let i=1;i<n;i++){const t=i/n;if(height(e[0]+(p.x-e[0])*t,e[2]+(p.z-e[2])*t)>e[1]+(y-e[1])*t)return false}
      return true
    });
    const known=new Set<Husk | Engine>([...husks.L,...husks.G]),late: Record<string,number[]>={},bad=[],jumps=[],last=new Map();let engines=0,newcomers=0;
    for(let i=0;i<300*30&&!S.over;i++){
      S.st=100;
      if(i===1200)G.build(G.pads[2]);if(i===3000)G.build(G.pads[5]);
      if(i%600===599&&G.allies[0])G.allies[0].hp=.01;
      for(const m of assault.engines)if(m.type==='ram'&&m.p.z>-90)for(const h of m.crew)G.killHusk(h,G.V(),'body','p');
      G.step(1/30);
      for(const h of husks.L)if(!known.has(h)){known.add(h);newcomers++;if(seen(h.p,1.8))bad.push(['raider',h.type,h.p.x|0,h.p.z|0,S.clock|0])}
      for(const h of husks.G)if(!known.has(h)){known.add(h);newcomers++;
        // Guards start inside the mine mouth, crews inside the hooded wagon.
        const mine=h.p.x<-33&&Math.abs(h.p.z+57)<2,wagon=Math.hypot(h.p.x+.6,h.p.z+60.2)<1.5;if(!mine&&!wagon)bad.push(['guard',h.p.x|0,h.p.z|0])}
      for(const m of assault.engines)if(!known.has(m)){known.add(m);engines++;if(seen(m.p,4.2))bad.push(['engine',m.type,m.p.x|0,m.p.z|0])}
      for(const h of [...husks.L,...husks.G]){
        if(h.st==='dead')continue;
        const q=last.get(h);if(q&&Math.hypot(q[0]-h.p.x,q[1]-h.p.z)>.6)jumps.push([h.type,h.st,q.map((v: number)=>v|0),h.p.x|0,h.p.z|0]);
        last.set(h,[h.p.x,h.p.z])
      }
      for(const m of assault.engines as (Engine&{t0?:number})[])if(!m.route.length&&!(m.type+m.t0 in late)&&!m.t0){m.t0=S.clock;late[m.type+' '+(m.t0!|0)]=[m.p.x|0,m.p.z|0]}
    }
    return {bad,jumps:jumps.slice(0,6),engines,newcomers,late,crew:[2,5].map(i=>G.pads[i].tw?.men.map(h=>[!!h.way,+(h.p.y-G.pads[i].tw!.y).toFixed(1)])),wave:S.wave,clock:S.clock|0}
  });
  console.log(JSON.stringify(out));
  assert.deepEqual(errors,[]);
  assert.deepEqual([out.bad,out.jumps],[[],[]]);
  assert.ok(out.newcomers>80&&out.engines>=4&&out.wave===4);
  console.log('Passed: everyone comes in from out of sight.')
}finally{await browser.close()}
