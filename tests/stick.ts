// Real shots from the ledge: a bolt stays in the first body it meets, in the part it hit,
// falls with it, and the bolt camera ends where the bolt sits. Add a folder to save pictures.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {BodyPart, Husk, Stuck, Vec} from '../src/types.ts';
// What this check leaves on the page for its later steps.
interface Tools {
  place: (z: number, x?: number) => Husk;
  clean: () => void;
  fire: (h: Husk, part: BodyPart, off?: number, back?: number) => void;
  run: (n: number) => void;
  gap: (s: Stuck) => number;
  pin?: Stuck | null;
  man: Husk;
}
declare const window: Window & typeof globalThis & Tools;
declare const place: Tools['place'], clean: Tools['clean'], fire: Tools['fire'], run: Tools['run'], gap: Tools['gap'], man: Tools['man'];
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  await page.evaluate(()=>{
    G.begin();G.S.manual=1;G.god(true);
    for(const p of G.pads)if(p.tw)G.hurtTower(p.tw,100);
    for(let i=0;i<60;i++)G.step(1/60);
    const {S,V,height,husks}=G;
    window.place=(z: number,x=0)=>{
      const h=husks.spawn('husk',V(x,height(x,z),z));
      Object.assign(h,{st:'cover',fire:50,wait:50,v:0,yaw:0,sp:0,cr:0});return h
    };
    window.clean=()=>{husks.L.length=0;G.stuck.length=0;G.arrowsClear();S.reinforce=1e9;S.lastCam=S.t};
    const joints={head:[4,4],body:[0,1,2,3],leg:[5,7],arm:[9,11]};
    // Fly a bolt into one part from close by, straight at its middle or off to one side.
    window.fire=(h,part,off=0,back=2.5)=>{
      const p=V();for(const i of joints[part])p.addScaledVector(h.pts[i],1/joints[part].length);p.x+=off;
      const from=p.clone();from.z+=back;from.y+=back*(back>9?.12:.35);const d=G.lob(from,p,82);
      return G.loose(from,d,82,{who:'p',x:true,o:from.clone()})
    };
    window.run=(n: number)=>{for(let i=0;i<n;i++)G.step(1/60)};
    // Distance from the bolt's head to the middle of the part it is in.
    window.gap=s=>{
      const a=V(),b=V();husks.core(s.h!,s.part!,s.seg,a,b);G.pinned(s);
      const l=b.clone().sub(a),t=l.lengthSq()?Math.max(0,Math.min(1,s.p.clone().sub(a).dot(l)/l.lengthSq())):0;
      return s.p.distanceTo(a.addScaledVector(l,t))
    }
  });
  const parts=await page.evaluate(()=>['head','body','leg','arm'].flatMap(part=>[0,part==='body'?.15:.05].map(off=>{
    clean();const front=place(-40),behind=place(-41.2);run(30);
    // Out of the way of the other limbs.
    fire(front,part as BodyPart,off);run(12);
    const [s]=G.stuck,first=s?.h&&gap(s),n=G.stuck.length,flying=G.arrows.filter(a=>a.who==='p').length;run(200);
    return {part,off,n,mine:s?.h===front,hit:s?.part,first,last:s?.h&&gap(s),low:s&&s.p.y-G.height(s.p.x,s.p.z),dead:front.st,behind:behind.hp,flying}
  })));
  console.table(parts);
  for(const r of parts){
    assert.ok(r.n===1&&r.mine&&!r.flying,'one bolt, in the first man');
    assert.equal(r.behind,1);
    assert.ok(r.first!<.13&&Math.abs(r.first!-r.last!)<.03,'the head stays inside the part');
    if(r.dead==='dead')assert.ok(r.low<.6,'the bolt goes down with him')
  }
  for(const part of ['head','body','leg'])assert.ok(parts.some(r=>r.hit===part));
  // A man already down stops the next bolt too, and it does not count as a hit.
  const fallen=await page.evaluate(()=>{
    clean();const h=place(-40);run(30);fire(h,'body');run(260);
    const hits=G.S.hits,p=h.pts[0].clone().add(h.pts[2]).multiplyScalar(.5),o=p.clone().add(G.V(0,4,3));
    G.loose(o,p.clone().sub(o).normalize(),82,{who:'p',x:true,o:o.clone()});run(12);
    return {st:h.st,n:G.stuck.length,same:G.stuck.every(s=>s.h===h),hits:G.S.hits-hits}
  });
  assert.deepEqual(fallen,{st:'dead',n:2,same:true,hits:0});
  // The replayed bolt arrives where the lodged one is drawn.
  const cam=await page.evaluate(()=>{
    clean();const h=place(-85),b=place(-88);run(30);G.S.lastCam=G.S.t-20;
    fire(h,'body',.1,60);let last=null,jump=null,from=null;
    for(let i=0;i<400&&jump===null;i++){
      G.step(1/60);const c=G.S.ac;
      if(c?.fly){last=c.p.clone();window.pin=c.pin}
      else if(c&&last){const s=G.pinned(c.pin!);jump=c.p.distanceTo(s.p.clone().addScaledVector(s.d,(.8-.874)*1.12))}
    }
    window.man=h;return {jump,cam:!!G.S.ac,behind:b.hp}
  });
  console.log(fallen,cam);
  assert.ok(cam.cam&&cam.jump!<.02&&cam.behind===1);
  if(process.argv[2])for(let i=0;i<8;i++){
    // Draw a few frames in a row, so the picture has no more blur than in play.
    await page.evaluate(()=>{for(let k=0;k<3;k++){G.step(1/240);G.draw()}});
    await page.screenshot({path:`${process.argv[2]}/stick${i}.png`});
    await page.evaluate(()=>run(25))
  }
  assert.deepEqual(errors,[]);
  console.log('Passed: bolts stay in the part of the body they hit.')
}finally{await browser.close()}
