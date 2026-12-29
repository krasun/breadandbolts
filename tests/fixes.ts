// Bugs found by playing hundreds of rounds, so that they stay fixed.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Activity, Engine, Replay, Shot} from '../src/types.ts';
import type {BrowserContextOptions} from 'playwright-core';
const url=process.env.GAME||new URL('../bread-and-bolts.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
const open=async(context: BrowserContextOptions={},init?: () => void)=>{
  const page=await (await browser.newContext({viewport:{width:1280,height:600},...context})).newPage();const errors: string[]=[];page.on('pageerror',e=>errors.push(e.message));
  if(init)await page.addInitScript(init);await page.goto(url+'#test');await page.waitForFunction(()=>window.G);
  await page.evaluate(()=>{G.begin();G.S.manual=1;G.god(true);G.step(1/60)});return Object.assign(page,{errors})
};
try{
  const page=await open();
  // ---- towers ----
  const tower=await page.evaluate(()=>{
    const {S,V,husks}=G,run=(s: number)=>{for(let i=0;i<s*60;i++)G.step(1/60)},w=G.towers[0];
    for(let i=0;i<5;i++){const o=V(w.x-.6+i*.3,w.y+4,w.z+8);G.loose(o,V(0,0,-1),80,{who:'e',o:o.clone()})}
    run(.4);const held=G.stuck.length;
    // One man dies on the deck and settles before the tower goes.
    const h=w.men[0];G.damage(0,V(0,0,1));h.hp=0;husks.kill(h,V(0,0,.1));w.men.splice(0,1);run(5);
    const up=h.pts[0].y-G.height(h.pts[0].x,h.pts[0].z);
    G.hurtTower(w,500);run(4);
    return {held,left:G.stuck.length,up,down:h.pts[0].y-G.height(h.pts[0].x,h.pts[0].z)}
  });
  assert.ok(tower.held>0&&tower.left===0,'bolts hang where a tower stood '+JSON.stringify(tower));
  assert.ok(tower.up>3&&tower.down<1,'a body stays up in the air '+JSON.stringify(tower));
  // A crew whose tower falls early always gets back to the wagon.
  const strays=await page.evaluate(()=>{
    const {S,husks}=G;let left=0;
    for(const n of [2,3,5])for(const wait of [3,6,9]){
      S.mode='end';G.begin();S.manual=1;const p=G.pads[n];G.build(p);const men=[...p.tw!.men];
      for(let i=0;i<wait*30;i++)G.step(1/30);husks.L.length=0;G.hurtTower(p.tw!,500);
      for(let i=0;i<40*30;i++){husks.L.length=0;G.step(1/30)}
      left+=men.filter(h=>h.st!=='dead'&&!h.gone).length
    }
    return left
  });
  assert.equal(strays,0,'crew stuck on the way back');
  // Seated in a tower, shots that meet the rail leave nothing in the air.
  const rail=await page.evaluate(()=>{
    const {S,V}=G;S.mode='end';G.begin();S.manual=1;G.enter(G.towers[0]);S.pose=2;S.cr=2;G.step(1/60);
    for(let i=0;i<4;i++){const o=G.cam.position.clone().add(V(-.3+i*.2,0,-12));G.loose(o,V(0,0,1),60,{who:'e',o:o.clone()})}
    for(let i=0;i<40;i++)G.step(1/60);return G.stuck.filter(s=>!s.h&&!s.tw).length
  });
  assert.equal(rail,0,'bolts freeze in front of a seated player');
  // Two stones may finish the same tower in one step.
  await page.evaluate(()=>{const w=G.towers[0];G.hurtTower(w,500);G.hurtTower(w,500)});
  // ---- raiders ----
  // A raider wedged between a pier and a rock, or inside a ruin, finds the way out instead of pushing into a gap too narrow for him.
  const wedged=await page.evaluate(()=>{
    const {S,V,husks}=G;let worst=0;
    for(const [type,x,z,tx,tz] of [['shield',-35.67,-188.6,25.99,-108.5],['husk',22.05,-87.04,18,-103]] as ['shield'|'husk',number,number,number,number][])for(let k=0;k<12;k++){
      S.mode='end';G.begin();S.manual=1;for(const w of [...G.towers])G.hurtTower(w,999);G.step(1/60);husks.L.length=0;
      const h=husks.spawn(type,V(x,G.height(x,z),z),{sp:2.65,tgt:V(tx,0,tz),stage:1,yaw:k});let t=0;
      for(;t<15*60&&Math.hypot(h.p.x-x,h.p.z-z)<3;t++){S.reinforce=1e9;S.st=100;S.q=[];husks.L=husks.L.filter(q=>q===h);G.step(1/60)}
      worst=Math.max(worst,t/60)
    }
    return worst
  });
  assert.ok(wedged<9,'a raider stays wedged for '+wedged+' s');
  const minds=await page.evaluate(()=>{
    const {S,V,assault,husks}=G;let smoke=0;
    for(let k=0;k<4;k++){
      S.mode='end';G.begin();S.manual=1;husks.L.length=0;const h=G.spawn('smoke',0);h.p.set(-10+k*6,0,-130);G.plan(h);
      G.strike({p:h.pts[7].clone(),d:V(0,0,-1),v:V(0,0,-90),o:S.p.clone(),who:'p',pow:1} as Shot,{t:0,h,part:'leg',seg:[5,7]});
      for(let i=0;i<25*30;i++)G.step(1/30);if(h.st!=='dead')smoke+=assault.clouds.length+(h.spent?1:0)
    }
    S.mode='end';G.begin();S.manual=1;husks.L.length=0;G.spawn('ram',0);const m=assault.engines[0];
    for(const h of m.crew)G.killHusk(h,V(),'body','g');
    const scared=[0,1,2].map(i=>{const h=G.spawn('husk',0);h.p.set(m.p.x+6+i*2,0,m.p.z-4);h.gate=false;G.plan(h);h.scare=20;return h});
    for(let i=0;i<8*30;i++)G.step(1/30);
    return {smoke,hauling:scared.filter(h=>h.haul||h.st==='crew').length}
  });
  assert.deepEqual(minds,{smoke:0,hauling:0});
  // Time nearly stops when a shot lands. A ram far from the wagons must not take that for having arrived.
  const ram=await page.evaluate(()=>{
    const {S,assault}=G;S.mode='end';G.begin();S.manual=1;G.husks.L.length=0;G.spawn('ram',0);const m=assault.engines[0];
    for(let i=0;i<60;i++)assault.step(1/60,G.towers);
    for(const dt of [1e-4,1e-5,1e-7,1e-9])assault.step(dt,G.towers);
    return {struck:!!m.struck,far:m.p.z<-140,caravan:S.st}
  });
  assert.deepEqual(ram,{struck:false,far:true,caravan:100});
  // A runner stopped by a boulder on his way finds a way around it instead of turning in circles beside it.
  const around=await page.evaluate(()=>{
    const {S,V,husks}=G,times=[],clear=(x: number,z: number)=>G.SOLIDS.every(o=>Math.hypot(o.x-x,o.z-z)>o.r+.5);S.mode='end';G.begin();S.manual=1;while(G.towers.length)G.hurtTower(G.towers[0],500);
    for(const o of G.SOLIDS.filter(o=>o.rock&&o.r>1.5&&o.z>-300&&o.z<-60&&Math.abs(o.x)<150))for(const side of [-.4,0,.4]){
      husks.L.length=0;G.assault.engines.length=0;
      if(!clear(o.x+side,o.z-o.r-6)||!clear(o.x-side,o.z+o.r+6))continue;
      const h=G.spawn('husk',0);
      h.p.set(o.x+side,0,o.z-o.r-6);h.p.y=G.height(h.p.x,h.p.z);h.yaw=0;h.gate=false;h.sp=4;h.st='run' as Activity;h.route=[];
      const goal=V(o.x-side,0,o.z+o.r+6);h.tgt=goal.clone();h.haul={} as Engine;let t=0;
      while(t<30&&h.st!=='dead'&&Math.hypot(h.p.x-goal.x,h.p.z-goal.z)>1.2){h.tgt.copy(goal);G.step(1/30);S.st=100;t+=1/30}
      if(h.st!=='dead')times.push(+(t-(2*o.r+12)/4).toFixed(1)) // Seconds lost against the straight way.
    }
    husks.L.length=0;times.sort((a,b)=>a-b);
    return {runs:times.length,middle:times[times.length>>1],p90:times[times.length*.9|0],worst:times.at(-1)}
  });
  if(process.argv.includes('-v'))console.log(around);
  assert.ok(around.runs>60&&around.worst!<13,'runners get stuck at boulders '+JSON.stringify(around));
  // A goal nobody can reach, here the middle of a boulder, is given up for another.
  const given=await page.evaluate(()=>{
    const {S,V,husks}=G;S.mode='end';G.begin();S.manual=1;while(G.towers.length)G.hurtTower(G.towers[0],500);husks.L.length=0;
    const o=G.SOLIDS.find(o=>o.rock&&o.r>1.9&&o.z>-150&&o.z<-110&&Math.abs(o.x)<60),h=G.spawn('husk',0);
    h.p.set(o!.x,0,o!.z-9);h.gate=false;h.st='run' as Activity;h.route=[];h.tgt=V(o!.x,0,o!.z);h.sp=4;let t=0;
    while(t<40&&Math.hypot(h.tgt.x-o!.x,h.tgt.z-o!.z)<o!.r&&h.st!=='dead'){G.step(1/30);t+=1/30}
    return +t.toFixed(1)
  });
  if(process.argv.includes('-v'))console.log('unreachable goal given up after',given);
  assert.ok(given<12,'a runner never gives up a goal he cannot reach '+given);
  // What the game remembers lives in localStorage only.
  const memory=await page.evaluate(async()=>({cookie:document.cookie,session:sessionStorage.length,bases:(await indexedDB.databases()).length}));
  assert.deepEqual(memory,{cookie:'',session:0,bases:0});
  // ---- controls ----
  const keys=await page.evaluate(()=>{
    const {S}=G;S.mode='end';G.begin();S.manual=1;const key=(code: string,o: { metaKey: boolean; } | { ctrlKey: boolean; } | {})=>dispatchEvent(new KeyboardEvent('keydown',{code,...o}));
    key('KeyZ',{metaKey:true});const sat=S.pose;key('KeyF',{ctrlKey:true});const zoomed=S.want;
    // Right-click during a bolt camera leaves Focus alone, like F does.
    S.ac={} as Replay;document.getElementById('c')!.dispatchEvent(new MouseEvent('mousedown',{button:2,bubbles:true}));const during=S.want;S.ac=null;
    key('KeyZ',{});const plain=S.pose;key('KeyZ',{});
    const vol=document.getElementById('vol'),drag=(v: number)=>{vol!.value=String(v);vol!.dispatchEvent(new Event('input'))};
    drag(.7);vol!.dispatchEvent(new Event('change'));drag(.3);drag(.05);drag(0);vol!.dispatchEvent(new Event('change'));
    document.getElementById('mute')!.click();
    return {sat,zoomed,during,plain,back:+vol!.value}
  });
  assert.deepEqual(keys,{sat:0,zoomed:false,during:false,plain:2,back:.7});
  // The menu covers the bars of the bolt camera, and hides the opening labels from the keyboard.
  const menu=await page.evaluate(()=>{
    const {S}=G;S.tut=7;S.walk=1;G.step(1/60);document.body.classList.add('cine');document.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true}));
    const s=(e: string)=>getComputedStyle(document.querySelector(e));
    const out={paused:S.mode,over:+s('#menu').zIndex>+getComputedStyle(document.body,'::before').zIndex};document.body.classList.remove('cine');return out
  });
  await page.waitForTimeout(500);
  assert.deepEqual(menu,{paused:'pause',over:true});
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#tut')).visibility),'hidden');
  // A banner that starts in tower view is still there on the way back.
  const banner=await page.evaluate(()=>{
    const {S}=G;S.mode='end';G.begin();S.manual=1;G.view('cmd');G.wave(2);for(let i=0;i<600;i++)G.step(1/60);G.view('archer');G.step(1/60);
    return [document.querySelector('#msg')!.style.opacity,document.querySelector('#msg h2')?.textContent||document.querySelector('#msg')!.textContent]
  });
  assert.equal(banner[0],'1');assert.match(banner[1],/Oil and flame/);
  assert.deepEqual(page.errors,[]);
  // ---- browsers without pointer lock ----
  const bare=await open({},()=>{delete (Element.prototype as Partial<Element>).requestPointerLock});
  assert.deepEqual(bare.errors,[]);
  // ---- phones ----
  const phone=await open({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
  const small=await phone.evaluate(()=>{
    G.S.wave=2;G.wave(2);document.getElementById('hud')!.classList.add('two');G.strike({p:G.STATION.clone(),d:G.V(0,0,-1),v:G.V(0,0,-90),o:G.S.p.clone(),who:'p',pow:1} as Shot,{t:0,part:'wood',convoy:true});G.step(1/60);
    const r=(s: string)=>document.querySelector(s)!.getBoundingClientRect(),msg=r('#msg'),bar=r('#controls'),feed=[...document.querySelectorAll('#feed div')].at(-1);
    return {notice:!!feed?.checkVisibility(),clear:msg.top>=bar.bottom-1,gap:msg.top-bar.bottom}
  });
  assert.ok(small.notice&&small.clear,'phone notices '+JSON.stringify(small));
  console.log('Passed: towers, bodies, crews, smoke, rams, controls, menu, banners and phone notices.')
}finally{await browser.close()}
