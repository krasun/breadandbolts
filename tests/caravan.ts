import type * as T from 'three';
// The player's own bolts damage the caravan, and practice targets stay safe to shoot.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const out=await page.evaluate(()=>{
    const {S,V,STATION,cam}=G;
    function setup(){
      S.mode='end';G.begin();S.manual=1;G.god(true);S.reinforce=1e9;
      for(const p of G.pads)if(p.tw)G.hurtTower(p.tw,100);
      G.husks.L.length=G.husks.G.length=0;G.step(1/60)
    }
    const run=(n: number)=>{for(let i=0;i<n*60;i++)G.step(1/60)};
    const aimAt=(p: T.Vector3)=>{
      const d=G.lob(cam.position,p,G.SPEED);
      S.want=true;S.foc=1;S.rel=0;S.kick=S.kv=0;
      S.yaw=Math.atan2(-d.x,-d.z);S.pitch=Math.asin(d.y);G.step(1/240)
    };
    const fire=(p: T.Vector3)=>{aimAt(p);G.press();run(1.2)};
    const wagon=V(STATION.x+2,STATION.y+1.4,STATION.z-1.8),out={} as {tip: boolean; hit: (string | number)[]; guard: number; miss: number; pots: (number | boolean)[][]; lost: (number | boolean)[]; blurb: string; reset: (number | boolean)[]; enemy: string};

    setup();S.chain=3;S.ttl=6;aimAt(wagon);
    out.tip=document.querySelector('#landing')!.classList.contains('friendly');
    fire(wagon);
    out.hit=[S.st,S.chain,document.querySelector('#feed')!.textContent];
    G.loose(cam.position.clone(),G.lob(cam.position,wagon,G.SPEED),G.SPEED,{who:'g'});run(1.2);
    out.guard=S.st;
    fire(V(30,G.height(30,-60),-60));out.miss=S.st;

    // How much each practice target costs the caravan when hit from the ledge.
    setup();out.pots=[];
    for(const b of [...S.bal]){const st=S.st;fire(b.p.clone());out.pots.push([b.k,!!b.dead,st-S.st])}

    setup();let shots=0;
    while(!S.over&&shots<30){fire(wagon);shots++}
    out.lost=[shots,S.st,!!S.over];
    run(3);out.blurb=document.querySelector('#blurb')!.textContent;
    setup();out.reset=[S.st,!!S.over];
    // A wound and the finishing blow share one raider's health. Earlier tower losses do not explain this defeat.
    const h=G.husks.spawn('husk',V(15,G.height(15,-60),-60));
    G.strike(G.loose(h.p,V(0,0,1),90,{who:'g'}),{part:'body',t:0,h});
    G.arrowsClear();G.killHusk(h,V(),'body','m',false,.5);G.killHusk(h,V(),'body','p');
    S.st=.01;S.broken=1;
    G.loose(V(STATION.x+2,STATION.y+1.4,STATION.z-12),V(0,0,1),60,{who:'e'});run(3.5);
    out.enemy=document.querySelector('#blurb')!.textContent;
    return out
  });
  console.log(JSON.stringify(out));
  assert.equal(await page.textContent('#go'),'Try again');
  const rows=()=>page.locator('#contributions tr').evaluateAll(rows=>rows.map(row=>[...row.children].map(cell=>cell.textContent)));
  assert.deepEqual(await rows(),[['Defenders','Kills','Damage'],['You','1','5'],['Guards','0','50'],['Tower crews','0','45']]);
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/results.png'});
  await page.evaluate(()=>{G.begin();G.S.manual=1;G.step(.016)});
  await page.keyboard.press('Escape');
  assert.ok(await page.isVisible('#menu'));
  assert.equal(await page.isVisible('#contributions'),false);
  await page.evaluate(()=>{G.begin();G.S.st=0;for(let i=0;i<120;i++)G.step(1/30)});
  assert.ok((await rows()).slice(1).every(row=>row[1]==='0'&&row[2]==='0'));
  assert.deepEqual(errors,[]);
  assert.ok(out.tip);
  assert.deepEqual(out.hit.slice(0,2),[92,0]);
  assert.match(String(out.hit[2]),/Your bolt hit the caravan/);
  assert.deepEqual([out.guard,out.miss],[92,92]);
  assert.deepEqual(out.lost,[13,0,true]);
  assert.match(out.blurb,/Your own bolt/);
  assert.deepEqual(out.reset,[100,false]);
  assert.match(out.enemy,/Enemy fire destroyed the wagons/);
  assert.ok(out.pots.every(p=>p[2]===0),'practice targets must be safe to shoot');
  console.log('Passed own-bolt caravan damage checks.')
}finally{await browser.close()}
