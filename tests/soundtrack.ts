// Run after building the single-file game. Exercise autoplay restrictions too.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=user-gesture-required']});
try {
  const p=await browser.newPage({viewport:{width:960,height:540}});
  const errors: string[]=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('../bread-and-bolts.html',import.meta.url).href);
  // Every look into the page counts as a gesture for a few seconds. The game now starts faster than that, so look late.
  await new Promise(r=>setTimeout(r,8000));
  await p.waitForSelector('#load',{state:'detached'});
  const audio=p.locator('#soundtrack');
  const state=()=>audio.evaluate((el: HTMLAudioElement)=>[el.currentTime,el.paused,el.volume,el.duration]);
  // The speaker shows silence until the first input, which starts the sound without muting it.
  const waits=()=>p.locator('#speaker').evaluate(el=>[el.classList.contains('wait'),el.ariaPressed]);
  assert.deepEqual(await waits(),[true,'false']);
  await p.click('#speaker');
  await p.waitForFunction(()=>!document.querySelector('#speaker')!.classList.contains('wait'));
  assert.deepEqual(await waits(),[false,'false']);
  await p.click('#speaker');assert.deepEqual(await waits(),[false,'true']);
  await p.keyboard.press('m');assert.deepEqual(await waits(),[false,'false']);
  await p.waitForFunction(()=>document.querySelector('audio')!.currentTime>.5&&!document.querySelector('audio')!.paused);
  const [t,,vol,len]=await state();
  assert.ok(Math.abs(+len-75)<.05);
  assert.ok(+vol>.2&&+vol<.24);
  await p.keyboard.press('Escape');
  await p.waitForSelector('#menu:visible');
  const [halt,paused]=await state();
  assert.ok(paused&&halt>=t);
  await p.waitForTimeout(350);
  assert.equal((await state())[0],halt);
  // Mute silences the music and a second click restores the chosen volume.
  await p.locator('#vol').fill('0.6');
  const sound=()=>audio.evaluate((el: HTMLAudioElement)=>[el.muted,+document.querySelector('#vol')!.value,document.querySelector('#mute')!.ariaPressed]);
  await p.click('#mute');assert.deepEqual(await sound(),[true,0,'true']);
  await p.click('#mute');assert.deepEqual(await sound(),[false,.6,'false']);
  // Music alone can be turned off, and a reload keeps every sound setting.
  await p.uncheck('#music');assert.deepEqual(await sound(),[true,.6,'false']);
  await p.click('#mute');
  await p.reload();await p.waitForSelector('#load',{state:'detached'});
  assert.deepEqual(await sound(),[true,0,'true']);
  assert.equal(await p.isChecked('#music'),false);
  await p.keyboard.press('m');assert.deepEqual(await sound(),[true,.6,'false']);
  await p.keyboard.press('Escape');await p.waitForSelector('#menu:visible');
  await p.check('#music');assert.deepEqual(await sound(),[false,.6,'false']);
  await p.locator('#vol').fill('0');
  assert.equal((await state())[2],0);
  await p.click('#go');
  await p.waitForFunction((t: number)=>document.querySelector('audio')!.currentTime>t+.3,halt as number);
  await p.goto(new URL('../bread-and-bolts.html?timing#test',import.meta.url).href);
  await p.waitForFunction(()=>window.G&&document.querySelector('audio')!.duration);
  // Let the music run through each loop point: it carries on from the start.
  await p.evaluate(()=>G.begin());
  await p.keyboard.press('e');
  await p.waitForFunction(()=>!document.querySelector('audio')!.paused);
  for(const clock of [73,148,223]){
    await p.evaluate(clock=>{G.god(true);G.S.st=100;G.S.clock=clock},clock);
    await p.waitForFunction(()=>{const a=document.querySelector('audio');return !a!.seeking&&a!.currentTime>72.5});
    await p.waitForFunction(()=>{const a=document.querySelector('audio');return !a!.paused&&!a!.seeking&&a!.currentTime>1&&a!.currentTime<5});
    assert.ok(await p.evaluate(()=>Math.abs(G.S.clock%75-document.querySelector('audio')!.currentTime)<.5));
  }
  // The last pass is lined up with the end of the recording.
  await p.evaluate(()=>{G.S.st=100;G.S.clock=290});
  await p.waitForFunction(()=>{const a=document.querySelector('audio');return !a!.seeking&&a!.currentTime>65});
  assert.ok(await p.evaluate(()=>Math.abs((300-G.S.clock)-(75-document.querySelector('audio')!.currentTime))<.5));
  // Both ends of the file fade to silence.
  const edges=await p.evaluate(async()=>{
    const c=new OfflineAudioContext(1,1,44100);
    const b=await c.decodeAudioData(await (await fetch(document.querySelector('audio')!.src)).arrayBuffer());
    const d=b.getChannelData(0),peak=(a: number,z: number)=>{let m=0;for(let i=a*b.sampleRate|0;i<z*b.sampleRate&&i<d.length;i++)m=Math.max(m,Math.abs(d[i]));return m};
    return [peak(0,.05),peak(20,30),peak(74.9,75)]
  });
  assert.ok(edges[0]<.03&&edges[1]>.2&&edges[2]<.01,String(edges));
  const result=await p.evaluate(()=>{
    G.S.mode='end';
    G.begin();G.S.manual=1;G.god(true); // Keep random damage from ending the timing test.
    const audio=document.querySelector('audio'),S=G.S;
    for(const pad of G.pads)G.build(pad);
    G.select(null);
    const seen=new Set();
    for(let i=0;i<299*30;i++){
      S.want=i%240<36;
      S.st=Math.max(S.st,50); // This checks timing, not whether an idle player wins.
      // An idle player cannot stop the ram, and its arrival would end the round.
      for(const m of G.assault.engines)if(m.type==='ram')for(const h of m.crew)G.killHusk(h,G.V(),'body','p');
      G.step(1/30);
      seen.add(S.wave);
    }
    const before=[S.over,S.clock,S.t,Array.from(seen),!!G.boss];
    for(let i=0;i<31;i++)G.step(1/30);
    const after=[S.over,S.clock,audio!.paused,S.st];
    for(let i=0;i<160;i++)G.step(1/30);
    const title=document.querySelector('#blurb')!.textContent;
    G.begin();
    return {before,after,title,replay:[S.clock,audio!.currentTime,S.wave,S.over]}
  });
  console.log(result);
  assert.equal(result.before[0],0);
  assert.ok(Math.abs(+result.before[1]!-299)<.001&&+result.before[2]!<298);
  assert.deepEqual(result.before[3],[-1,0,1,2,3,4]);
  assert.ok(result.before[4]);
  assert.ok(result.after[0]&&Math.abs(+result.after[1]-300)<.01&&result.after[2]&&+result.after[3]>0);
  assert.match(result.title,/rolls on/);
  // Two rounds went past practice by now, so this one opens with the first wave.
  assert.deepEqual(result.replay,[0,0,0,0]);
  // The web build on a host that ignores range requests, with one failed download.
  const web=await browser.newPage({viewport:{width:960,height:540}});
  web.on('pageerror',e=>errors.push(e.message));
  let tries=0;
  await web.route('https://game.test/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.startsWith('/static/')||path.startsWith('/p/'))return route.abort(); // Analytics
    if(path.startsWith('/br/'))return route.fulfill({status:404}); // Without the Worker the page takes the plain files.
    if(path.includes('percussion')&&!tries++)return route.fulfill({status:503});
    return route.fulfill({path:fileURLToPath(new URL('../dist'+path,import.meta.url))})
  });
  await web.goto('https://game.test/index.html');
  await web.waitForSelector('#load',{state:'detached'});
  await web.keyboard.press('e');
  await web.waitForTimeout(1500);
  await web.keyboard.press('e');
  await web.waitForFunction(()=>document.querySelector('audio')!.currentTime>2);
  assert.equal(tries,2);
  // The browser may take a moment to say how far it can seek.
  await web.waitForFunction(()=>{const s=document.querySelector('audio')!.seekable;return s.length>0&&s.end(0)>74});
  assert.deepEqual(errors,[]);
  console.log('Passed autoplay unlock, pause, volume, resume, faded loops, all waves, slow motion, final cue and replay.');
} finally {await browser.close()}
