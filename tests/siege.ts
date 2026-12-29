import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1024,height:640}});
  const errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const fortified=process.argv.includes('--fortified');
  const result=await page.evaluate(fortified=>{
    const {S,assault,step,draw,begin,spawn,build,pads,V}=G;
    begin();S.manual=1;G.god(true);
    // Clear both old watchtowers and build one full-strength tower.
    // Practice allows a single tower; after it, new towers need seven seconds between them.
    G.hurtTower(pads[0].tw!,100);G.hurtTower(pads[1].tw!,100);S.t+=33;
    G.tryBuild(pads[0]);G.tryBuild(pads[1]);const practiceBlocked=!!pads[0].tw&&!pads[1].tw;G.hurtTower(pads[0].tw!,100);S.t+=33;
    S.phase='war';G.tryBuild(pads[2]);G.tryBuild(pads[3]);const gapBlocked=!!pads[2].tw&&!pads[3].tw;
    S.t+=7;G.tryBuild(pads[3]);const gapOver=!!pads[3].tw;
    G.hurtTower(pads[2].tw!,100);G.hurtTower(pads[3].tw!,100);S.phase='bal';S.t+=33;
    build(pads[0]);
    const w=pads[0].tw;w!.step(2);
    spawn('onager',-1);
    const m=assault.engines[0];
    const advance=(n: number)=>{for(let i=0;i<n*60;i++)assault.step(1/60,G.towers)};
    advance(7);const before=assault.stones.length;
    advance(5);const hp=w!.hp;
    G.killHusk(m.crew[0],V(),'head','p');
    advance(10);const delayed=!assault.stones.length;
    advance(3);const fired=assault.stones.length;
    for(const h of m.crew)G.killHusk(h,V(),'head','p');
    advance(22);const stopped=w!.hp;
    assault.screen(w!.m.position);const blocked=assault.blocked(w!,m.crew[0]);
    advance(10);const clear=!assault.blocked(w!,m.crew[0]);
    G.hurtTower(w!,100);build(pads[0]);const locked=!pads[0].tw;
    S.t+=33;build(pads[0]);const rebuilt=!!pads[0].tw;
    assault.reset();
    if(fortified)for(const p of pads)build(p);
    const log=[],seen=new Set();
    for(let i=0;i<302*30&&!S.over;i++){
      // Towers without an archer often lose. Keep the caravan up to see every wave.
      S.st=Math.max(S.st,50);
      step(1/30);
      // An unopposed ram ends the round, so stop every crew before it arrives.
      for(const m of assault.engines)if(m.type==='ram'&&m.p.z>-90)
        for(const h of m.crew)G.killHusk(h,V(),'body','p');
      if(i%6===0)for(const h of G.husks.L)seen.add(h.type);
      if(i%90===0){
        draw();
        if(i%450===0)log.push([S.clock|0,S.st|0,G.alive(),G.towers.length]);
      }
    }
    draw();
    return {practiceBlocked,gapBlocked,gapOver,before,hp,delayed,fired,stopped,blocked,clear,locked,rebuilt,log,seen:[...seen],
      engines:assault.engines.map(m=>m.type),gl:G.R.getContext().getError(),wave:S.wave,towers:G.towers.length}
  },fortified);
  console.log(result);
  assert.deepEqual(errors,[]);
  assert.deepEqual([result.practiceBlocked,result.gapBlocked,result.gapOver],[true,true,true]);
  const {before,hp,delayed,fired,stopped,blocked,clear,locked,rebuilt,gl,wave}=result;
  assert.deepEqual([before,hp,delayed,fired,stopped,blocked,clear,locked,rebuilt,gl,wave],
    [0,60,true,1,20,true,true,true,true,0,4]);
  assert.deepEqual(result.engines,[...(fortified?['onager']:[]),'ram','onager','ballista','onager']);
  if(fortified)assert.ok(result.towers<7);
  for(const type of ['smoke','sapper','shield','lob','sling'])assert.ok(result.seen.includes(type));
}finally{await browser.close()}
