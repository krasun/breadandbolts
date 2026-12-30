// Run after npm run build. Requires local Chrome with WebGL 2.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Husk, Side, XYZ, XZ} from '../src/types.ts';

const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const start=await page.evaluate(()=>{
    G.begin();G.S.manual=1;G.step(1/60);G.draw();
    return [G.alive(),G.S.rest,G.husks.L.map(h=>h.p.z)] as [number,number,number[]];
  });
  assert.equal(start[0],4);
  assert.ok(start[1]>31);
  await page.waitForSelector('#load',{state:'detached'});
  // The scouts start well beyond the aqueduct.
  assert.ok(start[2].every((z: number)=>z < -215));
  const step=(n: number)=>page.evaluate((n: number)=>{
    for(let i=0;i<n;i++)G.step(1/60);
    G.draw();
  },n);
  assert.equal(await page.locator('#arc,#inp,#q,#kc,#points,#left').count(),0);
  assert.equal(await page.textContent('#switchLabel'),'Towers');
  assert.equal(await page.locator('#gold,#chart footer').count(),0);
  // The movement keys show at the centre until the first step.
  assert.ok(await page.isVisible('#walk'));
  // Towers and Menu stack in one column well below the roster, flush with its left edge.
  const [team,tab,esc]=await Promise.all(['#team','#modes','#help'].map(s=>page.locator(s).boundingBox()));
  assert.ok(Math.abs(tab!.x-team!.x)<1&&Math.abs(tab!.x-esc!.x)<1&&Math.abs(tab!.height-esc!.height)<1);
  assert.ok(esc!.y>=tab!.y+tab!.height&&tab!.y-team!.y-team!.height>=46&&tab!.y-team!.y-team!.height<=58);
  await page.evaluate(()=>{G.S.tut=0});
  await step(1);
  await page.waitForSelector('#controls',{state:'visible'});
  assert.ok(await page.isHidden('#shoot'));
  assert.equal(await page.textContent('#help'),'EscMenu');
  await page.click('#help');
  assert.equal(await page.evaluate(()=>G.S.mode),'pause');
  assert.match(await page.innerText('#story'),/years of battle[^]*Hold out until the raiders give up/);
  await page.click('#go');
  await page.keyboard.press('Escape');
  assert.ok(await page.isVisible('#menu'));
  await page.keyboard.press('Escape');
  assert.ok(await page.isVisible('#chart'));
  assert.equal(await page.textContent('#ammo'),'100');
  assert.ok(await page.isVisible('#landing'));
  assert.match((await page.textContent('#landing'))!,/^\d+ m$/);
  await page.keyboard.press('q');
  await page.keyboard.down('a');
  await page.keyboard.press('e');
  await page.keyboard.press('e');
  await step(1);
  assert.ok(await page.evaluate(()=>G.S.shots===1 && G.S.last!.x && G.S.rel>0));
  assert.equal(await page.textContent('#ammo'),'99');
  assert.ok(await page.isHidden('#landing'));
  await page.evaluate(()=>G.arrowsClear());
  await step(30);
  assert.ok(await page.evaluate(()=>G.S.p.x<-.2));
  await page.waitForSelector('#walk',{state:'hidden'});
  await page.keyboard.up('a');
  for(const [key,axis,sign] of [['ArrowRight','x',1],['ArrowLeft','x',-1],['ArrowDown','z',1],['ArrowUp','z',-1]] as [string,'x' | 'z',number][]){
    const before=await page.evaluate(axis=>G.S.p[axis],axis);
    await page.keyboard.down(key);
    await step(20);
    await page.keyboard.up(key);
    await step(20);
    assert.ok(await page.evaluate(([axis,sign,before]: ['x' | 'z',number,number])=>(G.S.p[axis]-before)*sign>.2,[axis,sign,before] as ['x' | 'z',number,number]),key);
  }
  for(const [n,fire] of [[2,()=>page.keyboard.press('Enter')],[3,()=>page.keyboard.press('e')]] as [number,()=>Promise<void>][]){
    await step(181);
    await fire();
    assert.ok(await page.evaluate(n=>G.S.shots===n && G.arrows.length===1 && G.S.last!.x,n));
    await page.evaluate(()=>G.arrowsClear());
  }
  assert.equal(await page.evaluate(()=>G.S.wave),-1);
  const result=await page.evaluate(()=>{
    const {S,V,step,loose,cam}=G;
    for(let i=0;i<120;i++)step(1/60);
    const positions=G.husks.L.map(h=>h.p.z);
    // Actual collision and expiry for two close range shots, not synthetic score events.
    for(const b of S.bal.slice(0,2)){
      const o=b.p.clone().add(V(0,0,1));
      loose(o,V(0,0,-1),80,{who:'p',o:o.clone(),x:true});
      S.shots++;
      for(let i=0;i<8;i++)step(1/60);
    }
    G.K.KeyD=G.K.ShiftLeft=1;
    for(let i=0;i<24;i++)step(1/60);
    const sprint=cam.fov;
    G.K.KeyD=G.K.ShiftLeft=0;
    const hits=S.hits,chain=S.chain;
    for(let i=0;i<1330;i++)step(1/30);
    G.draw();
    return {standing:S.bal.filter(b=>!b.dead).length,drawn:G.wares.reduce((n,m)=>n+m.count,0),targets:S.bal.length,hits,chain,sprint,positions,wave:S.wave,alive:G.alive(),expired:S.chain,gl:G.R.getContext().getError()}
  });
  assert.ok(start[2].every((z: number,i: number)=>result.positions[i]>z+1));
  assert.ok(result.sprint>60);
  assert.deepEqual([result.hits,result.chain,result.expired],[2,2,0]);
  assert.deepEqual([result.gl,result.wave],[0,0]);
  assert.ok(result.alive>=6);
  // Practice targets the player has not shot outlast the warm-up.
  assert.equal(result.standing,result.targets-2);
  assert.equal(result.drawn,result.standing);
  assert.deepEqual(await page.locator('#tr span').allTextContents(),['']);
  await page.keyboard.press('Tab');
  assert.equal(await page.textContent('#switchLabel'),'Archer');
  await step(1);
  // Markers stand on whole pixels, see place() in src/game/command.ts.
  const markers=await page.evaluate(()=>G.pads.map(({e,p,tw})=>{
    const rect=e.getBoundingClientRect(),s=G.scr(p.clone().add(G.V(0,tw?10.2:.05,0)));
    return {x:s.x,y:s.y,error:Math.hypot(rect.x+rect.width/2-Math.round(s.x),rect.y+rect.height/2-Math.round(s.y))};
  }));
  assert.equal(markers.length,7);
  assert.ok(markers.every(m=>m.error<.1));
  await page.mouse.click(markers[0].x,markers[0].y);
  await step(1);
  // Towers come crewed. The only order in the panel is to shoot from one.
  assert.deepEqual(await page.locator('#pn button').allTextContents(),['Shoot from here']);
  assert.equal(await page.evaluate(()=>G.pads[0].tw!.men.length),2);
  // A newly built tower is crewed too and offers the same single order.
  await page.evaluate(()=>{const p=G.pads.find(p=>!p.tw);G.build(p!)});
  await step(90);
  assert.equal(await page.evaluate(()=>G.towers.at(-1)!.men.length),2);
  assert.deepEqual(await page.locator('#pn button').allTextContents(),['Shoot from here']);
  await page.evaluate(()=>G.select(G.pads[0]));
  await step(1);
  await page.click('#pn button');
  await step(1);
  assert.ok(await page.evaluate(()=>G.S.at===G.pads[0].tw&&G.S.view==='archer'));
  assert.equal(await page.textContent('#ammo'),'95');
  await page.keyboard.press('Tab');
  assert.ok(await page.evaluate(()=>G.S.at===G.pads[0].tw&&G.S.view==='cmd'));
  await page.click('#modes');
  assert.ok(await page.evaluate(()=>G.S.at===G.pads[0].tw&&G.S.view==='archer'));
  // The Ledge marker is the way back down.
  await page.keyboard.press('Tab');
  await step(1);
  await page.click('#post',{force:true});
  assert.ok(await page.evaluate(()=>!G.S.at&&G.S.view==='archer'));
  // Focus must survive time, a long right-click and a view switch until toggled off.
  await page.keyboard.press('f');
  await step(900);
  assert.ok(await page.evaluate(()=>G.S.want&&G.S.foc===1));
  await page.keyboard.press('Tab');
  await step(10);
  await page.keyboard.press('Tab');
  await step(30);
  assert.ok(await page.evaluate(()=>G.S.want&&G.S.foc===1));
  await page.keyboard.press('f');
  await step(30);
  assert.ok(await page.evaluate(()=>!G.S.want&&G.S.foc===0));
  await page.mouse.move(640,360);
  await page.mouse.down({button:'right'});
  await page.waitForTimeout(350);
  await page.mouse.up({button:'right'});
  assert.ok(await page.evaluate(()=>G.S.want));
  await page.mouse.click(640,360,{button:'right'});
  await step(30);
  assert.ok(await page.evaluate(()=>!G.S.want&&G.S.foc===0));
  // The nearby raider is below the parapet. Hover must respect stone cover.
  async function hover(z: number){
    const cursor=await page.evaluate((z: number)=>{
      const {S}=G,h=G.boss||G.spawn('chief',0);
      h.p.set(0,G.height(0,z),z);
      Object.assign(h,{st:'cover',fire:3,wait:10,v:0,gate:false,yaw:0});
      S.pitch=-.5;S.yaw=0;
      G.step(.016);
      const pt=G.scr(h.pts[2]);
      return [pt.x,pt.y];
    },z);
    await page.mouse.move(...cursor as XZ);
    // Test mode also simulates pointer lock. Restore aim to isolate the cursor.
    await page.evaluate(()=>{G.S.pitch=-.5;G.S.yaw=0});
    await step(1);
  }
  await hover(-39);
  assert.ok(await page.isHidden('#health'));
  await hover(-90);
  assert.ok(await page.isVisible('#health'));
  assert.equal(await page.textContent('#health'),'');
  assert.equal(await page.getAttribute('#health','aria-valuenow'),'100');
  await page.evaluate(()=>{
    const h=G.boss;
    const o=h!.pts[2].clone().add(G.V(0,0,1));
    G.loose(o,G.V(0,0,-1),80,{who:'p',o:o.clone()});
    G.S.shots++;
  });
  await step(2);
  assert.equal(await page.getAttribute('#health','aria-label'),'Raider health');
  assert.equal(await page.getAttribute('#health','aria-valuenow'),'88');
  // An incoming arrow should damage the wagon only after it reaches the roof.
  const convoy=await page.evaluate(()=>{
    const {STATION,V,S}=G;
    G.arrowsClear();
    const start=S.st;
    const shot=G.loose(STATION.clone().add(V(-4.6,6,1.8)),V(0,-1,0),46,{who:'e'});
    const inFlight=S.st;
    for(let i=0;i<12&&!shot.dead;i++)G.step(1/60);
    return {start,inFlight,after:S.st,warning:+document.querySelector('#caravan')!.style.getPropertyValue('--hurt')>.3};
  });
  assert.equal(convoy.start,convoy.inFlight);
  assert.ok(Math.abs(convoy.start-convoy.after-.5)<1e-6 && convoy.warning);
  // Test a fresh garrison before the incoming wave can injure anyone.
  await page.evaluate(()=>{G.S.mode='end';G.begin();G.S.manual=1;G.S.pitch=-.25;G.step(.016)});
  const guard=await page.evaluate(()=>{
    const h=G.allies[0],pt=G.scr(h.pts[2].clone().lerp(h.pts[3],.5));
    return [pt.x,pt.y]
  });
  await page.mouse.move(...guard as XZ);
  await page.evaluate(()=>{G.S.pitch=-.25;G.S.yaw=-.05});
  await step(1);
  assert.ok(await page.isVisible('#health.friendly'));
  assert.equal(await page.getAttribute('#health','aria-valuenow'),'100');
  const friendly=await page.evaluate(()=>{
    const {V,S}=G,h=G.allies[0];
    const shoot=(actor: Husk,who: string)=>{
      const o=actor.pts[2].clone().lerp(actor.pts[3],.5).add(V(0,0,1));
      G.loose(o,V(0,0,-1),112,{who: who as Side,x:true,o:o.clone()});
      for(let i=0;i<6;i++)G.step(1/60)
    };
    shoot(h,'p');
    const hp=h.hp,bar=document.querySelector('#health')!.getAttribute('aria-valuenow');
    shoot(h,'e');
    const hurt=h.hp<hp;
    for(let i=0;i<6&&h.st!=='dead';i++)shoot(h,'p');
    const w=G.pads[0].tw,crew=w!.men[0];
    for(let i=0;i<6&&crew.st!=='dead';i++)shoot(crew,'p');
    const count=w!.men.length;
    return {hp,bar,hurt,dead:h.st,crew:crew.st,count,
            hits:S.hits,kills:S.kills}
  });
  assert.deepEqual(friendly,{hp:2,bar:'67',hurt:true,dead:'dead',crew:'dead',count:1,hits:0,kills:0});
  await page.evaluate(()=>{G.S.shots=99;G.S.rel=0});
  await page.keyboard.press('e');await step(2);
  await page.keyboard.press('Enter');await step(2);
  assert.equal(await page.textContent('#ammo'),'0');
  assert.ok(await page.isDisabled('#shoot'));
  assert.ok(await page.evaluate(()=>G.S.shots===100&&!G.gun.userData.bolt.visible));
  await page.evaluate(()=>G.S.st=0);
  await step(180);
  assert.equal(await page.textContent('#go'),'Play again');
  await page.click('#go');await step(1);
  assert.equal(await page.textContent('#ammo'),'100');
  assert.ok(await page.isEnabled('#shoot'));
  assert.deepEqual(errors,[]);
  console.log('Passed opening, movement keys, Menu, movement, shooting, hidden kill count, wave transition, tower alignment, friendly fire, ammo, health and convoy damage checks.');
} finally {
  await browser.close()
}
