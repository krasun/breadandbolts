// Your bolts scare people they strike near or fly past: bowmen hide or drop, shoot back at you for a while and move between shots, others swerve.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Activity, Husk, RaiderType, Side, Vec} from '../src/types.ts';
// Where he stood when the check began to watch him.
type Watched=Husk&{from: Vec};
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:640,height:360}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const out=await page.evaluate(()=>{
    const {S,V,husks,step,height,pads}=G,out={} as {calm: { at: Record<string,number>; off: number; low: number; stood: number; end: number | null; moved: number; st: Activity; }; again: { at: Record<string,number>; off: number; low: number; stood: number; end: number | null; moved: number; st: Activity; }; wide: number; friendly: number; past: boolean; hide: { at: Record<string,number>; off: number; low: number; stood: number; end: number | null; moved: number; st: Activity; } | null; sign: (boolean | "sign")[]; crew: Activity[]};
    const setup=()=>{
      S.mode='end';G.begin();S.manual=1;G.god(true);S.reinforce=1e9;
      for(const p of pads)if(p.tw)G.hurtTower(p.tw,100);
      husks.L.length=0;G.arrowsClear()
    };
    // Open ground, or right by the ruin nearest to it.
    const put=(type: string,x=0,z=-110)=>{
      const h=husks.spawn(type as RaiderType,V(x,height(x,z),z));h.spot=V(0,0,z+20);h.home=[V(0,0,-190)];G.plan(h);
      h.tgt=V(x,0,z+30);for(let i=0;i<20;i++)step(1/30);(h as Watched).from=h.p.clone();return h
    };
    // A bolt straight down into the sand, dx metres beside him.
    const near=(h: Husk,dx: number,who='p')=>{const o=h.p.clone();o.x+=dx;o.y+=3;G.loose(o,V(0,-1,0),82,{who: who as Side,o:o.clone()});for(let i=0;i<6;i++)step(1/60)};
    const watch=(h: Husk,seconds: number,spot=h.p)=>{
      const seen=new Set(G.arrows),at: Record<string,number>={};let low=0,stood=0,end=null,off=Infinity;
      for(let i=0;i<seconds*30;i++){
        step(1/30);low=Math.max(low,h.cr);off=Math.min(off,h.p.distanceTo(spot));if(h.stand)stood+=1/30;else if(stood&&end===null&&!(h.scare>0))end=i/30;
        for(const a of G.arrows)if(a.who==='e'&&!seen.has(a)){seen.add(a);at[String(a.at)]=(at[String(a.at)]||0)+1}
      }
      return {at,off,low,stood,end,moved:h.p.distanceTo((h as Watched).from),st:h.st}
    };
    for(const type of ['husk','glint','sling','lob','chief']){
      setup();const h=put(type);near(h,3);const hid=h.hide>0;(out as Record<string,unknown>)[type]={hid,hp:h.hp,...watch(h,17)}
    }
    setup();let h=put('husk');near(h,3);out.calm=watch(h,32);
    setup();h=put('husk');near(h,3);watch(h,10);near(h,-3);out.again=watch(h,17);
    setup();h=put('husk');near(h,8);out.wide=h.scare||0;
    setup();h=put('husk');near(h,3,'g');out.friendly=h.scare||0;
    // A bolt flying past at head height, landing far behind him.
    setup();h=put('husk');{const o=h.p.clone().add(V(2,1.7,8));G.loose(o,V(0,0,-1),82,{who:'p',o:o.clone()});for(let i=0;i<12;i++)step(1/60)}out.past=h.scare>0;
    // By a ruin he runs behind it before fighting.
    setup();{
      let best=null;
      for(let x=-40;x<=40&&!best;x+=4)for(let z=-140;z<=-60&&!best;z+=4){
        husks.L.length=0;const q=put('husk',x,z);near(q,3);if(q.hide>0){const t=q.tgt!.clone(),r=watch(q,14,t);best=r}
      }
      out.hide=best
    }
    // Unarmed people swerve and carry on, each time.
    for(const type of ['sapper','smoke','shield','standard']){
      setup();if(type==='sapper'){pads[0].ready=0;G.build(pads[0],true);for(const m of pads[0].tw!.men)m.fire=1e9} // The crew must not shoot him first.
      h=put(type);const turns=[];
      for(const dx of [2.5,-2.5]){
        h.stag=0;const at=h.p.clone(),dir=V(h.tgt!.x-at.x,0,h.tgt!.z-at.z).normalize();near(h,dx);let side=0;
        for(let i=0;i<40;i++)step(1/30);
        const m=h.p.clone().sub(at);side=Math.abs(m.x*dir.z-m.z*dir.x);turns.push(side)
      }
      (out as Record<string,unknown>)[type]={turns,scare:h.scare||0,st:h.st}
    }
    setup();h=put('standard');h.st='sign';h.wait=10;near(h,3);out.sign=[!!h.fled,h.st];
    setup();G.spawn('ram');const m=G.assault.engines[0];for(let i=0;i<60;i++)step(1/30);near(m.crew[0],-3);out.crew=m.crew.map(c=>c.st);
    return out
  });
  const seen=out as unknown as Record<string,{at:Record<string,number>;low:number;stand:boolean;moved:number;turns:number[];scare:number}>;
  console.log(JSON.stringify(out));
  assert.deepEqual(errors,[]);
  for(const t of ['husk','glint','sling','lob','chief']){
    assert.deepEqual(Object.keys(seen[t].at),['p'],t);assert.ok(seen[t].at.p>=2&&seen[t].low>.5&&seen[t].moved<40,t)
  }
  assert.ok(out.calm.end!>18&&out.calm.end!<26);assert.equal(out.again.end,null);
  assert.deepEqual([out.wide,out.friendly,out.past],[0,0,true]);
  assert.ok(out.hide&&out.hide.off<1.5&&out.hide.at.p>=1);
  for(const t of ['sapper','smoke','shield','standard'])assert.ok(seen[t].turns.every((n: number)=>n>.5)&&!seen[t].scare,t);
  assert.deepEqual(out.sign,[true,'run']);assert.ok(out.crew.every(s=>s==='crew'));
  console.log('Passed near miss checks.')
}finally{await browser.close()}
