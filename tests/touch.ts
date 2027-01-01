import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import type {XZ} from '../src/types.ts';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=user-gesture-required']});
try{
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:3});
  const errors: string[]=[],requests: string[]=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://game.test/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.startsWith('/static/')||path.startsWith('/p/'))return route.abort(); // Analytics
    if(path.startsWith('/br/'))return route.fulfill({status:404}); // Without the Worker the page takes the plain file.
    // The helper threads read the script once more, on the site from the browser's cache.
    if(!(path.endsWith('-game.js')&&requests.includes(path)))requests.push(path);
    return route.fulfill({path:fileURLToPath(new URL('../dist'+path,import.meta.url))})
  });
  await p.goto('https://game.test/index.html#test');
  await p.waitForFunction(()=>window.G);
  await p.evaluate(()=>{G.begin();G.S.manual=1;G.step(.016);G.draw()});
  await p.waitForSelector('#load',{state:'detached'});
  assert.ok(!requests.some(x=>x.endsWith('hell.m4a')));
  assert.equal(requests.length,new Set(requests).size,"each startup asset should load once");
  assert.ok(await p.isVisible('#stick'));
  assert.equal(await p.isVisible('#shoot'),true);
  assert.equal(await p.textContent('#stance'),'Standing');
  await p.evaluate(()=>{
    const from=G.V(24,G.height(24,-90)+1.5,-90),to=G.cam.position.clone();to.y-=.2;
    G.loose(from,G.lob(from,to,46),46,{who:'e',at:'p',dmg:9});
    for(let i=0;i<4;i++)G.step(1/60)
  });
  assert.ok(await p.isVisible('#pose.hint'));
  for(const stance of ['Crouched','Seated','Standing']){
    await p.tap('#pose');await p.evaluate(()=>G.step(1/60));
    assert.equal(await p.textContent('#stance'),stance);
    assert.equal(await p.isVisible('#pose.hint'),false)
  }
  await p.evaluate(()=>G.arrowsClear());
  const cdp=await p.context().newCDPSession(p);
  const touch=(type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',...touchPoints: {x:number;y:number;id?:number}[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',{x:72,y:770,id:1},{x:202,y:420,id:2});
  await touch('touchMove',{x:72,y:725,id:1},{x:260,y:400,id:2});
  assert.ok(await p.evaluate(()=>G.K.KeyW&&G.K.ShiftLeft&&G.S.yaw<-.1));
  await touch('touchEnd');
  assert.ok(await p.evaluate(()=>!G.K.KeyW));
  // Buttons respond as the finger lands, even while the other thumb steers.
  const jump=await p.locator('#jump').boundingBox();
  await touch('touchStart',{x:72,y:725,id:1});
  await touch('touchStart',{x:72,y:725,id:1},{x:jump!.x+jump!.width/2,y:jump!.y+jump!.height/2,id:2});
  assert.ok(await p.evaluate(()=>G.S.air||G.S.jumpBuffer>0));
  await touch('touchEnd');
  await p.evaluate(()=>{for(let i=0;i<120;i++)G.step(.016)});
  await p.tap('#focus');
  assert.ok(await p.evaluate(()=>G.S.want));
  await p.tap('#shoot');
  await p.evaluate(()=>G.step(.016));
  assert.equal(await p.evaluate(()=>G.S.shots),1);
  await p.waitForFunction(()=>document.querySelector('audio')!.currentTime>0);
  // Controls keep clear of the notch, rounded corners and home indicator.
  const clear=async(width: number,height: number,insets: {top?: number;left?: number;right?: number;bottom?: number})=>{
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets});
    await p.setViewportSize({width,height});
    const out=await p.evaluate(({top=0,left=0,right=0,bottom=0})=>['stick','pose','jump','focus','shoot','modes','help','speaker','team','tc'].filter(id=>{
      const r=document.getElementById(id)!.getBoundingClientRect();
      return !r.width||r.left<left||r.top<top||r.right>innerWidth-right||r.bottom>innerHeight-bottom
    }),insets);
    assert.deepEqual(out,[],`${width}x${height} controls in the unsafe area`);
    assert.ok(await p.evaluate(()=>{const [a,b]=['speaker','tm'].map(id=>document.getElementById(id)!.getBoundingClientRect());return a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom}),`${width}x${height} speaker over the timer`);
    // Your kills stand level with the time, and no button lies over another or over the stick.
    const over=await p.evaluate(()=>{
      G.S.kills=12;G.step(.016);
      const box=(id: string)=>document.getElementById(id)!.getBoundingClientRect(),mid=(id: string)=>box(id).top+box(id).height/2;
      const round=['stick','shoot','focus','jump','pose'].map(id=>{const r=box(id);return {id,x:r.x+r.width/2,y:r.y+r.height/2,r:r.width/2}}),out: string[]=[];
      if(Math.abs(mid('tm')-mid('tr'))>1)out.push('kills not level with the time');
      round.forEach((a,i)=>round.slice(i+1).forEach(b=>{if(Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r)out.push(a.id+' over '+b.id)}));
      const left=['help','speaker','modes','chart','stick','focus'].map(id=>({id,r:box(id)})).filter(({r})=>r.width);
      left.forEach((a,i)=>left.slice(i+1).forEach(b=>{if(a.id+b.id!=='stickfocus'&&a.r.left<b.r.right&&b.r.left<a.r.right&&a.r.top<b.r.bottom&&b.r.top<a.r.bottom)out.push(a.id+' over '+b.id)}));
      // The left thumb takes Focus in landscape. In portrait one thumb reaches it beside Shoot.
      if((box('focus').left+box('focus').width/2<innerWidth/2)!==(innerWidth>innerHeight))out.push('focus on the wrong side');
      return out
    });
    assert.deepEqual(over,[],`${width}x${height} layout`);
    if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/${width}x${height}.png`})
  };
  await clear(390,844,{top:47,bottom:34});
  await clear(320,560,{});
  await clear(667,375,{});
  await clear(568,320,{});
  await clear(740,330,{left:50,right:50,bottom:21});
  await clear(812,375,{left:50,right:50,bottom:21});
  await clear(1180,820,{bottom:20});
  // Focus works under the left thumb while the right one aims.
  const zoom=await p.locator('#focus').boundingBox(),was=await p.evaluate(()=>[G.S.want,G.S.yaw] as const);
  const tap={x:zoom!.x+30,y:zoom!.y+30,id:2};
  await touch('touchStart',{x:700,y:300,id:1});
  await touch('touchStart',{x:700,y:300,id:1},tap);
  await touch('touchMove',{x:760,y:300,id:1},tap);
  await touch('touchEnd');
  assert.ok(await p.evaluate(([want,yaw])=>!!G.S.want!==!!want&&G.S.yaw<yaw,was),'focus while aiming');
  await clear(932,430,{left:59,right:59,bottom:21});
  await clear(844,390,{left:59,right:59,bottom:21});
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{}});
  // Preview remains available while construction waits for wave I.
  assert.deepEqual(await p.evaluate(()=>{
    const {S}=G,pad=G.pads.find(q=>!q.tw);
    G.view('cmd');G.select(pad!);S.clock=9;const state=()=>{G.step(.016);return [document.querySelector('#pn p').textContent,!!document.querySelector('#pn [aria-pressed=true] .tap').offsetWidth]};
    const early=state();S.built=1;
    const out=[10,11].map(t=>{S.clock=t;return state()});
    G.select(null);G.view('archer',false);return [early,...out]
  }),[['One build before wave I.',true],['Build in 35 s',false],['Build in 34 s',false]]);
  // Building opens once practice ends.
  await p.evaluate(()=>{G.S.clock=46;G.step(.016)});
  await p.tap('#modes');
  const point=await p.evaluate(()=>{
    G.resize();G.step(.016);G.draw();
    const r=Array.from(document.querySelectorAll('.pd:not(.tw)')).map(el=>el.getBoundingClientRect()).find(r=>r.x>140&&r.right<700&&r.y>50&&r.bottom<340);
    return [r!.x+r!.width/2,r!.y+r!.height/2]
  });
  await p.touchscreen.tap(...point as XZ);
  await p.evaluate(()=>G.step(.016));
  assert.deepEqual(await p.locator('#pn p span').allTextContents(),['7 s between builds','32 s to rebuild a fallen tower']);
  await p.tap('#pn button:nth-child(2)');
  assert.deepEqual(await p.evaluate(()=>[G.towers.length,Math.round(G.ringM.geometry.attributes.position.getX(0))]),[2,40]);
  await p.tap('#pn button:first-child');
  assert.equal(await p.evaluate(()=>G.towers.length),2,'the first tap only previews');
  if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/touch-preview.png'});
  await p.tap('#pn button:first-child');
  assert.equal(await p.evaluate(()=>G.towers.length),3);
  await p.tap('#modes');
  const muted=()=>p.getAttribute('#speaker','aria-pressed');
  await p.tap('#speaker');assert.equal(await muted(),'true');
  await p.tap('#speaker');assert.equal(await muted(),'false');
  await p.tap('#help');
  // A pinch on the menu must not zoom the page: the game takes every touch, so nobody could zoom back out.
  await cdp.send('Input.synthesizePinchGesture',{x:195,y:300,scaleFactor:2,gestureSourceType:'touch'});
  assert.equal(await p.evaluate(()=>visualViewport!.scale),1,'the menu zooms');
  await p.tap('#go');
  assert.ok(await p.evaluate(()=>G.S.mode==='play'&&!document.pointerLockElement));
  assert.deepEqual(errors,[]);
  console.log('Passed deferred music, touch movement, aim, two-thumb buttons, focus, shot, safe areas, rotation, tower construction and resume.');
}finally{await browser.close()}
