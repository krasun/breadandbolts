// Run after npm run build. Fire real bolts, change posts, lose, replay, then let
// the full clock run with nobody killed. The last test needs invulnerability.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {GALLERY, PEN, START, TRAPS} from '../src/arena.ts';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try {
  const errors:string[]=[];
  for(const phone of [false,true]){
    const p=await browser.newPage({viewport:phone?{width:844,height:390}:{width:1440,height:810},hasTouch:phone,isMobile:phone});
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',e=>{if(e.type()==='error'||/INVALID_OPERATION/.test(e.text()))errors.push(e.text())});
    const step=(n:number)=>p.evaluate(n=>{
      for(let i=0;i<n;i++)G.step(1/30);
      G.draw();
    },n);
    const change=()=>phone?p.tap('#modes'):p.keyboard.press('Tab');
    await p.goto(new URL('../bread-and-bolts.html#test&arena&'+(phone?'light':'full'),import.meta.url).href);
    await p.waitForFunction(()=>window.G);
    await p.waitForSelector('#load',{state:'detached'});
    assert.deepEqual(await p.evaluate(()=>{
      G.begin();G.S.manual=1;G.step(1/30);G.draw();
      return [G.light,G.S.phase,G.S.wave,G.S.intro,G.pads.length,G.towers.length,G.allies.length,G.S.bal.length,G.S.p.toArray()];
    }),[phone,'war',0,0,0,0,9,0,[0,0,START]]);
    assert.equal(await p.textContent('#switchLabel'),'Gallery');
    // You and nine more along the top, and no arrows pointing at raiders.
    assert.equal(await p.locator('#mates .mate:not([hidden])').count(),10);
    assert.equal(await p.locator('#danger').count(),0);
    // Clear the sand and let the team hold its fire, to check one thing alone.
    const calm=()=>p.evaluate(()=>{G.S.q=[];for(const h of G.husks.L)h.gone=1;for(const h of G.allies)h.fire=99});
    await change();
    await step(2);
    assert.deepEqual(await p.evaluate(()=>G.S.p.toArray()),[0,GALLERY.y,GALLERY.z]);
    assert.ok(await p.isDisabled('#modes'));
    await p.keyboard.press('Tab');
    assert.equal(await p.evaluate(()=>G.S.mound),true);
    await step(244);
    await change();
    await step(2);
    assert.equal(await p.evaluate(()=>G.S.mound),false);
    // Put the first raider under a loaded awning, and take aim from just inside it.
    const trap=TRAPS[0];
    assert.equal(await p.evaluate(({x,z,yaw})=>{
      for(const h of G.allies)h.fire=99;
      const h=G.husks.L.find(h=>h.st!=='dead')!;
      h.p.set(x,0,z);h.st='cover';h.fire=6;h.v=0;
      const o=G.V(0,1.6,0),q=G.V(x+5*Math.sin(yaw),3.72,z+5*Math.cos(yaw));
      const hit=G.trace(o,q.clone().sub(o).normalize(),60,'p');
      G.loose(o,G.lob(o,q,G.SPEED),G.SPEED,{who:'p',x:true,o:o.clone()});
      return hit?.latch;
    },trap),0);
    await step(56);
    assert.equal(await p.evaluate(()=>G.S.kills),1);
    await calm();
    // An archer climbs over the wall, shoots from its edge and moves along it.
    assert.deepEqual(await p.evaluate(()=>{
      G.S.q.push({at:0,wave:0,type:'stands',side:1,from:'west',group:null});
      let up=0,shot=false,still=0,most=0;
      for(let i=0;i<600;i++){
        for(const h of G.allies)h.fire=99;
        G.S.hp=100;
        G.step(1/30);
        const h=G.husks.L.find(h=>h.ledge)!;
        up=Math.max(up,h.p.y);
        if(G.arrows.some(a=>a.who==='e'))shot=true;
        still=h.ledge!.out<0.5&&h.v<0.1?still+1/30:0;
        most=Math.max(most,still);
      }
      return [up>3,shot,most<4];
    }),[true,true,true]);
    await calm();
    await step(1);
    // The bull crosses the middle of the sand and can hit the player, too.
    const before=await p.evaluate(([u,v])=>{
      const o=G.V(-24,1.6,0),q=G.V(u,2.61,v);
      G.S.p.set(0,0,0);
      G.loose(o,G.lob(o,q,G.SPEED),G.SPEED,{who:'p',x:true,o:o.clone()});
      return G.S.hp;
    },PEN);
    await step(132);
    assert.equal(await p.evaluate(()=>G.S.hp),before-36);
    await p.evaluate(()=>{
      const a=G.loose(G.cam.position,G.V(1,0,0),60,{who:'e',stone:true,dmg:100});
      G.strike(a,{part:'player',t:0});G.arrowsClear()
    });
    await step(120);
    assert.deepEqual(await p.evaluate(()=>[G.S.mode,G.S.dead]),['end',1]);
    assert.match((await p.textContent('#blurb'))!,/fell in wave 1.*slinger/);
    assert.match((await p.textContent('#contributions'))!,/Guards.*Arbalesters/);
    await p.click('#go');
    await step(1);
    assert.deepEqual(await p.evaluate(()=>[G.S.hp,G.S.kills,G.S.shots,G.S.dead,G.S.mound,G.trace(G.V(-24,2.61,0),G.V(-1,0,0),20,'p')?.latch]),[100,0,0,0,false,4]);
    if(!phone){
      await p.evaluate(()=>{G.damage(40,G.V(0,0,1));G.god(true)});
      await step(49*30);
      assert.deepEqual(await p.evaluate(()=>[G.S.hp,G.S.wave]),[95,1]);
      await step(199*30);
      const x=await p.evaluate(()=>G.boss!.p.x);
      await step(60);
      assert.ok(await p.evaluate(x=>G.boss!.p.x>x+5&&G.boss!.p.y>0,x));
      await step(56*30);
      assert.deepEqual(await p.evaluate(()=>[G.S.mode,G.S.clock,G.S.kills,G.S.wave]),['end',300,0,4]);
      assert.match((await p.textContent('#blurb'))!,/gates open/);
      assert.match((await p.textContent('#stats'))!,/5:00/);
      assert.match((await p.textContent('#stats'))!,/\d+ of 10Team alive/);
    }
    await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Arena passed on desktop and touch.');
}finally{await browser.close()}
