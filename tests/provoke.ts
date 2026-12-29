// A raider who survives your bolt shoots at you, and only you, until he dies, moving now and then.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Activity, HitPart, Husk, RaiderType, Shot, Side, Vec} from '../src/types.ts';
// Where he stood when the check began to watch him.
type Watched=Husk&{from: Vec};
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:640,height:360}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const out=await page.evaluate(()=>{
    const {S,V,STATION,husks,assault,step,height}=G,out={} as {leg: { broken: boolean; at: Record<string,number>; st: Activity; type: RaiderType; stand: boolean; moved: number; }; standard: { at: Record<string,number>; st: Activity; type: RaiderType; stand: boolean; moved: number; }; friendly: boolean; sap: { at: Record<string,number>; st: Activity; type: RaiderType; stand: boolean; moved: number; }; far: (number | boolean)[]; near: (number | boolean)[]; ram: (boolean | Activity[])[]; down: boolean[]; dead: string};
    const setup=()=>{
      S.mode='end';G.begin();S.manual=1;G.god(true);S.reinforce=1e9;
      for(const p of G.pads)if(p.tw)G.hurtTower(p.tw,100);
      husks.L.length=0;G.arrowsClear()
    };
    const hit=(h: Husk,part='leg',who='p')=>G.strike({p:h.p.clone(),v:V(0,0,-82),d:V(0,0,-1),o:S.p.clone(),t:1,pow:1,who: who as Side} as Shot,{t:0,h,part: part as HitPart,seg:part==='leg'?[5,7]:undefined});
    // Seconds are simulated; counts the arrows this man looses, by target.
    const watch=(h: Husk,seconds: number)=>{
      const seen=new Set(),at: Record<string,number>={};let stood=0;
      for(let i=0;i<seconds*30;i++){step(1/30);if(h.stand)stood+=1/30;for(const a of G.arrows)if(a.who==='e'&&!seen.has(a)){seen.add(a);at[String(a.at)]=(at[String(a.at)]||0)+1}}
      return {at,st:h.st,type:h.type,stand:stood>seconds*.5,moved:h.p.distanceTo((h as Watched).from)}
    };
    const put=(type: string,z=-110)=>{
      const h=husks.spawn(type as RaiderType,V(0,height(0,z),z));h.spot=V(0,0,z+20);h.home=[V(0,0,z)];G.plan(h);(h as Watched).from=h.p.clone();
      for(let i=0;i<10;i++)step(1/30);(h as Watched).from=h.p.clone();return h
    };
    for(const type of ['husk','glint','sling','lob','sapper','smoke','chief','shield']){
      setup();const h=put(type);hit(h,type==='shield'?'shield':'leg');(out as Record<string,unknown>)[type]=watch(h,20)
    }
    setup();let h=put('shield');hit(h);out.leg={...watch(h,12),broken:!!h.broken};
    setup();h=put('standard');hit(h);out.standard=watch(h,8);
    setup();h=put('husk');h.hp=2;hit(h,'leg','x');out.friendly=!!h.grudge;
    // At the wagons, with guards around.
    setup();h=husks.spawn('husk',V(STATION.x,0,STATION.z-14));h.p.y=height(h.p.x,h.p.z);h.st='sap';h.sap=1;h.hp=50;(h as Watched).from=h.p.clone();
    hit(h);out.sap=watch(h,10);
    // Too far to shoot: he keeps coming, then stands.
    setup();h=G.arrive('husk',0);(h as Watched).from=h.p.clone();hit(h);step(1/30);out.far=[!!h.stand,h.p.distanceTo(S.p)];
    for(let i=0;i<3000&&!h.stand;i++)step(1/30);out.near=[!!h.stand,h.p.distanceTo(S.p)];
    // A wounded pusher leaves the ram, and it stops once all have.
    setup();G.spawn('ram');const m=assault.engines[0];for(let i=0;i<1500&&m.p.z<-140;i++)step(1/30);
    for(const c of [...m.crew])hit(c);for(let i=0;i<10;i++)step(1/30);out.ram=[m.crew.map(c=>c.st),!!m.disabled];
    // Down, he goes back to the attack; back up, he turns on you again.
    setup();h=put('husk');hit(h);watch(h,3);G.god(false);G.damage(1e3,V(0,0,1));
    let left=false;for(let i=0;i<240;i++){step(1/30);left||=!h.stand}
    G.god(true);S.dead=0;step(1/30);out.down=[left,!!h.stand];
    hit(h);out.dead=h.st;
    return out
  });
  const seen=out as unknown as Record<string,{at:Record<string,number>;low:number;stand:boolean;moved:number;turns:number[];scare:number}>;
  console.log(JSON.stringify(out,null,1));
  assert.deepEqual(errors,[]);
  for(const t of ['husk','glint','sling','lob','sapper','smoke','chief','shield','leg','sap']){
    assert.deepEqual(Object.keys(seen[t].at),['p'],t);// The guards' blows keep interrupting the man at the wagons.
    assert.ok(seen[t].at.p>=(t==='sap'?1:2)&&seen[t].stand&&seen[t].moved<40,t)
  }
  assert.ok(out.leg.broken);
  assert.deepEqual([out.standard.at,out.standard.stand,out.friendly],[{},false,false]);
  assert.ok(!out.far[0]&&+out.far[1]>190&&out.near[0]&&+out.near[1]<=190);
  assert.deepEqual(out.ram,[['cover','cover','cover','cover'],true]);
  assert.deepEqual([out.down,out.dead],[[true,true],'dead']);
  console.log('Passed wounded raider checks.')
}finally{await browser.close()}
