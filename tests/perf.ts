// Measures how long the game's own work takes, on one repeatable battle. Run it alone.
// node tests/perf.ts [--profile]   GAME=file:///… compares another build.
import {chromium} from 'playwright-core';
const file=process.env.GAME||new URL('../bread-and-bolts.html',import.meta.url).href,profile=process.argv.includes('--profile');
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  // The same dice on every run, so two builds fight the same battle.
  await page.addInitScript(()=>{let s=12345;Math.random=()=>(s=(s*48271)%2147483647)/2147483647});
  await page.goto(file+'#test'+(process.env.PLACE?'-'+process.env.PLACE:''));await page.waitForFunction(()=>window.G);
  const cdp=await page.context().newCDPSession(page);
  await page.evaluate(()=>{G.begin();G.S.manual=1;G.god(true)});
  if(profile){await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:200});await cdp.send('Profiler.start')}
  interface Row{name:string;step:object;draw:object;gpu:object;calls:number;tris:number}
  const out=await page.evaluate(()=>{
    const {S,V,assault}=G,gl=G.R.getContext(),px=new Uint8Array(4),rows: Row[]=[],spikes=[];let steps: number[]=[],draws: number[]=[],gpu: number[]=[],calls=0,tris=0,i=0;
    const sum=(l: number[])=>{l=[...l].sort((a: number,b: number)=>a-b);const at=(q: number)=>+(l[Math.min(l.length-1,l.length*q|0)]||0).toFixed(2);return {median:at(.5),p95:at(.95),p99:at(.99),max:at(1)}};
    const flush=(name: string)=>{rows.push({name,step:sum(steps),draw:sum(draws),gpu:sum(gpu),calls,tris});steps=[];draws=[];gpu=[]};
    for(;i<299*60&&!S.over;i++){
      S.st=100;
      if(i%480===0&&S.phase==='war'){const p=G.pads.find(p=>!p.tw&&!(p.ready!>S.t));if(p)G.tryBuild(p)}
      for(const m of assault.engines)if(m.type==='ram'&&m.p.z>-90)for(const h of m.crew)G.killHusk(h,V(),'body','g');
      if(i%110===0&&S.shots<100){S.pitch=-.08-.1*(i%7)/7;S.yaw=.3*Math.sin(i);G.press()}
      let t=performance.now();G.step(1/60);let d=performance.now()-t;steps.push(d);if(d>12)spikes.push([+S.clock.toFixed(1),+d.toFixed(1)]);
      if(i%20===0){t=performance.now();G.draw();draws.push(performance.now()-t);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gpu.push(performance.now()-t);calls=G.R.info.render.calls;tris=G.R.info.render.triangles}
      if(i%3600===3599)flush((i/3600|0)*60+'-'+((i/3600|0)*60+60)+' s')
    }
    flush('rest');return {rows,spikes}
  });
  for(const r of out.rows)console.log(r.name.padEnd(10),'step',JSON.stringify(r.step),'draw',JSON.stringify(r.draw),'with gpu',JSON.stringify(r.gpu),r.calls+' calls',(r.tris/1e6).toFixed(2)+'M triangles');
  console.log('steps over 12 ms:',out.spikes.length,JSON.stringify(out.spikes.slice(0,30)));
  if(profile){
    const {profile:p}=await cdp.send('Profiler.stop'),self=new Map(),dt=p.timeDeltas,byId=new Map(p.nodes.map(n=>[n.id,n]));
    p.samples!.forEach((id,i)=>{const f=byId.get(id)!.callFrame,k=f.functionName+' '+f.lineNumber+':'+f.columnNumber;self.set(k,(self.get(k)||0)+dt![i]/1000)});
    const total=[...self.values()].reduce((a: number,b: number)=>a+b);
    for(const [k,v] of [...self].sort((a,b)=>b[1]-a[1]).slice(0,40))console.log((100*v/total).toFixed(1).padStart(5)+'%',v.toFixed(0).padStart(6)+' ms',k)
  }
}finally{await browser.close()}
