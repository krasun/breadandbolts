// Long player names wrap to two lines and then end in an ellipsis, under the circle and above the bar.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const shots=process.argv[2];
const NAMES=[[1,'Max'],[2,'Maximilian Aurelius'],[3,'Bartholomew Montgomery Featherstonehaugh the Third'],[4,'Xx_SaltRoadDestroyer_9000_xX']];
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  for(const [label,width,height,touch] of [['desktop',1280,720],['large',1920,1080],['landscape',844,390,true],['portrait',390,844,true]] as [string,number,number,boolean?][]){
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:!!touch,isMobile:!!touch}),page=await context.newPage(),errors: string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
    await page.waitForFunction(()=>window.G);
    await page.waitForSelector('#load',{state:'detached'});
    await page.evaluate(names=>{G.begin();G.S.manual=1;G.god(true);G.step(1/60);
      for(const [i,name] of names as [number,string][])G.team.join(i,true,name);G.team.join(5,true);
      G.S.phase='war';G.S.rest=0;G.S.clock=33;G.S.wave=0;for(let i=0;i<20;i++)G.step(1/60);G.draw()},NAMES);
    await page.waitForTimeout(700);
    const layout=()=>page.evaluate(()=>{const box=(e: Element | null)=>e!.getBoundingClientRect(),hit=(a: DOMRect,b: DOMRect)=>a.right>b.left+.5&&a.left<b.right-.5&&a.bottom>b.top+.5&&a.top<b.bottom-.5;
      const tags=[...document.querySelectorAll('.tag')].filter(e=>e.offsetWidth),mates=[...document.querySelectorAll('.mate')].filter(e=>e.offsetWidth);
      return {lines:tags.map(e=>Math.round(e.clientHeight/12)),cut:tags.map(e=>e.scrollHeight>e.clientHeight+2),
        overlap:tags.flatMap(t=>[...['#tc','#tr','#controls'].map(q=>document.querySelector(q)),...tags,...mates].filter(e=>e!==t&&e!==t.parentElement&&hit(box(t),box(e))).map(e=>t.textContent+' / '+(e!.id||e!.className)))}});
    const one=await layout();console.log(label,one);
    assert.deepEqual(one.overlap,[]);assert.ok(one.lines.every(n=>n<=2));assert.equal(one.cut[2],true);
    if(label==='desktop'){assert.equal(one.lines[0],1);assert.equal(one.lines[1],2)}
    if(shots)await page.screenshot({path:`${shots}/names-${label}.png`});
    // A tower built during the round starts the second row.
    await page.evaluate(()=>{document.querySelector('#hud')!.classList.add('two');const m=document.querySelector('#mates');for(let i=0;i<2;i++){const c=m!.children[1+i].cloneNode(true) as HTMLElement;c.querySelector('canvas').getContext('2d')!.drawImage(m!.children[1+i].querySelector('canvas'),0,0);m!.append(c)}});
    assert.deepEqual((await layout()).overlap,[]);
    if(shots)await page.screenshot({path:`${shots}/names-${label}-rows.png`});
    if(label==='desktop')for(const [i,name] of NAMES as [number,string][]){
      const who=await page.evaluate(i=>{const h=G.allies.find(h=>h.seat?.i===i);G.S.want=true;
        for(let k=0;k<40;k++){const p=h!.p.clone();p.y+=1.1;const d=G.lob(G.cam.position,p,G.SPEED);G.S.yaw=Math.atan2(-d.x,-d.z);G.S.pitch=Math.asin(d.y);G.S.foc=1;G.step(1/60)}G.draw();
        const e=document.querySelector('#who'),b=e!.getBoundingClientRect(),m=document.querySelector('#health')!.getBoundingClientRect();
        return {text:e!.textContent,lines:Math.round(e!.clientHeight/15),cut:e!.scrollHeight>e!.clientHeight+2,above:b.bottom<=m.top,x:m.left+m.width/2,y:m.top}},i);
      console.log(who);assert.equal(who.text,name);assert.ok(who.above);assert.equal(who.lines,i<=2?1:2);assert.equal(who.cut,i===3);
      if(shots)await page.screenshot({path:`${shots}/bar-${i}.png`,clip:{x:Math.max(0,who.x-160),y:Math.max(0,who.y-70),width:320,height:200}});
    }
    assert.deepEqual(errors,[]);await context.close();
  }
}finally{await browser.close()}
