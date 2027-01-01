// The archer tower and the mound of the salt mine: building one, shooting from both, falling on both and moving between posts.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const shots=process.env.SHOTS;
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  await page.evaluate(()=>{G.begin();G.S.manual=1;G.step(1/60);G.draw()});
  await page.waitForSelector('#load',{state:'detached'});
  // Time without raiders, so that only the test acts.
  const step=(s: number)=>page.evaluate((s: number)=>{for(let i=0;i<Math.round(s*60);i++){G.husks.L.length=0;G.S.reinforce=1e9;G.step(1/60)}G.draw();G.step(1/60);G.draw()},s);
  const shot=async (n: string)=>{if(shots){await page.waitForTimeout(300);await page.screenshot({path:`${shots}/${n}.png`})}};
  const click=async (sel: string)=>{const b=await page.locator(sel).boundingBox();await page.mouse.click(b!.x+b!.width/2,b!.y+b!.height/2)};
  const at=()=>page.evaluate(()=>({view:G.S.view,dead:G.S.dead,hp:G.S.hp,mound:G.S.mound,tower:G.pads.findIndex(p=>p.tw&&p.tw===G.S.at),up:+(G.S.p.y-G.height(G.S.p.x,G.S.p.z)).toFixed(1),off:+Math.hypot(G.S.p.x-G.MOUND.x,G.S.p.z-G.MOUND.z).toFixed(1)}));

  // The panel offers both towers, and one build uses up the practice allowance for either.
  await page.keyboard.press('Tab');await page.evaluate(()=>G.select(G.pads[2]));await step(.1);
  const options=page.locator('#pn button[aria-pressed]');
  assert.deepEqual(await options.locator('strong').allTextContents(),['Arbalest','Archer']);
  assert.deepEqual(await options.locator('.tower-row:last-child span').allTextContents(),['3 hits to kill','Reload 5.4–6.4 s','5 hits to kill','Reload 2.3–2.9 s']);
  assert.deepEqual(await options.locator('.durability i').evaluateAll(bars=>bars.map(bar=>Math.round(parseFloat(getComputedStyle(bar).getPropertyValue('--health'))))),[67,100]);
  assert.match(await page.locator('#pn').innerText(),/2 crew/);
  const range=()=>page.evaluate(()=>G.ringM.visible&&Math.round(G.ringM.geometry.attributes.position.getX(0)));
  assert.equal(await range(),60);
  await options.nth(1).hover();assert.equal(await range(),40);
  assert.equal(await page.evaluate(()=>G.towers.length),2);
  await shot('preview');
  await page.locator('#pn button').nth(1).click();await step(.2);
  assert.deepEqual(await page.evaluate(()=>{const w=G.pads[2].tw!;return [w.low,w.old,w.hp,w.range,G.S.built,w.men.length]}),[true,false,150,40,1,2]);
  await page.evaluate(()=>G.select(G.pads[3]));await step(.1);
  assert.match(await page.locator('#pn p').innerText(),/^Build in \d+s$/);
  await step(20);
  const crew=await page.evaluate(()=>G.pads[2].tw!.men.map(h=>[h.type,!!h.way,+(h.p.y-G.pads[2].tw!.y).toFixed(2)]));
  assert.deepEqual(crew,[['husk',false,2.55],['husk',false,2.55]]);

  // Archers reach 40 metres and arbalesters 60. Archers shoot more often, with arrows that do less.
  const duty=await page.evaluate(()=>{
    const {S,husks,V}=G,out: Record<string,number>={};
    for(const [n,pad] of [['low',2],['tall',0]] as [string,number][])for(const d of [35,50]){
      husks.L.length=0;G.arrowsClear();const w=G.pads[pad].tw!,h=husks.spawn('husk',V(w.x,G.height(w.x,w.z-d),w.z-d));h.st='rank';w.focus=h;
      let count=0;const seen=new Set();for(const m of w.men)m.fire=1;
      for(let i=0;i<60*20;i++){h.hp=1e6;h.st='cover';h.p.set(w.x,G.height(w.x,w.z-d),w.z-d);h.fire=9;S.reinforce=1e9;G.step(1/60);for(const a of G.arrows)if(a.who==='g'&&!seen.has(a)&&Math.hypot(a.p.x-w.x,a.p.z-w.z)<9){seen.add(a);count++}if(h.st as string==='dead')break}
      out[n+d]=count;w.focus=null
    }
    husks.L.length=0;G.arrowsClear();return out
  });
  assert.equal(duty.low50,0,'archers shoot too far');assert.ok(duty.tall50>=2,JSON.stringify(duty));assert.ok(duty.low35>=1,JSON.stringify(duty));

  // Onagers leave a low tower alone while a tall one is in reach, then turn on it.
  const aims=await page.evaluate(()=>{
    const {S}=G,low=G.pads[2].tw!;low.hp=5;G.assault.deploy('onager',0,true);const m=G.assault.engines.at(-1)!;const out: (boolean|undefined)[]=[];
    const volley=()=>{G.assault.stones.length=0;m.wait=.01;for(let i=0;i<60*20&&!G.assault.stones.length;i++){S.reinforce=1e9;G.step(1/60)}return G.assault.stones[0]?.w?.low};
    out.push(volley());low.hp=150;G.assault.stones.forEach(b=>G.scene.remove(b.mesh));G.assault.stones.length=0;
    for(const w of [...G.towers])if(!w.low)G.hurtTower(w,999);
    out.push(volley());const hp=low.hp;for(let i=0;i<60*5;i++){S.reinforce=1e9;m.wait=99;G.step(1/60)}out.push(low.hp===hp-40);G.assault.reset();return out
  });
  assert.deepEqual(aims,[false,true,true]);

  // Repairs reach its own full health and no more.
  assert.equal(await page.evaluate(()=>{const w=G.pads[2].tw!;w.repair(15);w.repair(500);return w.hp}),150);

  // You can shoot from it, over the rail.
  await page.evaluate(()=>G.enter(G.pads[2].tw!));await step(.5);
  assert.deepEqual([(await at()).tower,(await at()).up],[2,2.5]);await shot('archer-tower');

  // To the mound from tower view, by its marker. The ledge brings you back.
  await page.keyboard.press('Tab');await step(.4);await shot('markers');await click('#mine');await step(.4);
  const onTop=()=>assert.ok(Math.abs(s.up-1.1)<.21,'stands '+s.up+' high');
  let s=await at();assert.deepEqual([s.view,s.mound,s.tower],['archer',true,-1]);assert.ok(s.off<1);onTop();await shot('mound');
  assert.equal(await page.evaluate(()=>G.pads[2].tw!.men.filter(h=>!h.gone).length),2,'the crewman takes his place back');

  // You cannot walk off it in any direction, and jumping lands you on it.
  for(const key of ['KeyW','KeyA','KeyS','KeyD']){
    await page.evaluate(k=>{G.K[k]=1;G.K.ShiftLeft=1},key);await step(2);await page.evaluate(k=>{G.K[k]=0;G.K.ShiftLeft=0},key);
    s=await at();assert.ok(s.off<1.3,key+' leaves the mound');onTop()
  }
  await page.keyboard.press('Space');await step(.2);assert.ok((await at()).up>1.3);await step(1.5);s=await at();onTop();
  // Tab there and back keeps the place, aim and stance.
  await page.evaluate(()=>{G.takeMound();Object.assign(G.S,{yaw:-.6,pose:1})});await step(1);
  await page.keyboard.press('Tab');await step(.3);await page.keyboard.press('Tab');await step(.1);
  assert.deepEqual(await page.evaluate(()=>[G.S.mound,G.S.yaw,G.S.pose,G.S.view]),[true,-.6,1,'archer']);

  // Bolts leave over the parapet in every stance, toward each arch, the wagons' front and the ram.
  const blocked=await page.evaluate(()=>{
    const {S,V}=G,out: string[]=[];
    for(const pose of [0,1,2])for(const [x,z] of [[-30,-150],[-8,-140],[4,-130],[4,-90],[20,-120]]){
      G.takeMound();S.pose=S.cr=pose;const o=V(S.p.x,S.p.y+[1.66,1.26,.95][pose],S.p.z),d=G.lob(o,V(x,G.height(x,z)+1.2,z),G.SPEED);
      const hit=G.trace(o.addScaledVector(d,.5),d,4,'p');if(hit)out.push(pose+' '+x+','+z+' '+hit.part)
    }return out
  });
  assert.deepEqual(blocked,[]);
  // Sitting behind it stops most level shots, standing does not.
  const cover=await page.evaluate(()=>{
    const {S,V}=G,share=(pose: number)=>{G.takeMound();S.pose=S.cr=pose;let hits=0;
      for(let i=0;i<40;i++){const o=V(S.p.x+10+i*.4,1.6,S.p.z-50),to=V(S.p.x+((i%5)-2)*.1,S.p.y+[1.66,1.26,.95][pose]-.2,S.p.z),d=to.sub(o).normalize();if(G.trace(o,d,70,'e')?.part==='player')hits++}return hits/40};
    return [share(0),share(2)]
  });
  assert.ok(cover[0]>.5&&cover[1]<cover[0]*.5,'cover '+cover);

  // Falling there leaves the body on the mound, not inside it. Then the map offers the mound again.
  await page.evaluate(()=>{G.takeMound();G.damage(200,G.V(.3,0,1))});await step(2.5);await shot('mound-fall');
  assert.ok(await page.evaluate(()=>{return G.S.fall!.h.pts.every(p=>p.y>G.mound(p.x,p.z)-.1)}),'the body sinks into the mound');
  await step(3);assert.equal((await at()).dead,2);await shot('pick');
  await click('#mine');await step(.2);s=await at();assert.deepEqual([s.dead,s.hp,s.mound,s.view],[0,100,true,'archer']);
  // From the mound to a tower, and from a tower that falls to the ledge or the mound.
  await page.evaluate(()=>G.enter(G.pads[2].tw!));await step(.1);assert.deepEqual([(await at()).mound,(await at()).tower],[false,2]);
  await page.evaluate(()=>G.hurtTower(G.pads[2].tw!,999));await step(2);
  assert.ok(await page.evaluate(()=>{const b=G.S.fall!.h.pts[0];return b.y-G.height(b.x,b.z)<1}));
  await step(3.4);assert.equal((await at()).dead,2);await click('#post');await step(.1);
  s=await at();assert.deepEqual([s.dead,s.mound],[0,false]);

  // A new round starts on the ledge, wherever the last one ended.
  await page.evaluate(()=>{G.takeMound();G.S.over=1;G.begin();G.S.manual=1});await step(.1);assert.equal((await at()).mound,false);

  // Phones: both markers stay on the screen and apart, and both buttons fit.
  await page.evaluate(()=>{for(const p of G.pads)if(!p.tw&&p!==G.pads[5])G.build(p,false,p===G.pads[3])});
  for(const [n,width,height] of [['portrait',390,844],['landscape',844,390]] as [string,number,number][]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{G.resize();document.body.classList.toggle('touch',innerWidth<1000);G.view('archer');G.damage(200,G.V(.3,0,1))});await step(6);await shot('pick-'+n);
    for(const id of ['#post','#mine']){const b=await page.locator(id).boundingBox();assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width&&b.y+b.height<=height,n+' '+id)}
    await click('#mine');await step(.2);s=await at();assert.deepEqual([s.dead,s.mound],[0,true],n);await shot('mound-'+n);
    await page.evaluate(()=>{G.view('cmd');G.select(G.pads[5]);G.S.phase='war';G.S.nextBuild=0;G.S.t+=50});await step(.3);await shot('build-'+n);
    const box=await page.locator('#pn').boundingBox();assert.ok(box&&box.y>=0&&box.y+box.height<=height&&box.x+box.width<=width,n+' panel '+JSON.stringify(box));
    await page.evaluate(()=>{G.select(null);G.view('archer');G.takeLedge()})
  }
  assert.deepEqual(errors,[]);
  console.log('Passed archer tower and mine mound checks.',JSON.stringify(duty),'hits standing and seated',JSON.stringify(cover))
}finally{await browser.close()}
