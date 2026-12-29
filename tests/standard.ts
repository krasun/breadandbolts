// The gilded standard-bearer comes in, shows himself for ten seconds and leaves. Only the player's bolt rallies the towers.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Husk, Side} from '../src/types.ts';
// What this check leaves on the page for its later steps.
interface Tools {
  tick: (n: number) => void;
  call: () => Husk;
}
declare const window: Window & typeof globalThis & Tools;
declare const tick: Tools['tick'], call: Tools['call'];
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  const visit=await page.evaluate(()=>{
    const {S,husks}=G;G.begin();S.manual=1;G.god(true);
    window.tick=(n: number)=>{for(let i=0;i<n;i++){S.st=100;S.reinforce=1e9;S.q=[];S.sent=5;G.step(1/60)}};
    while(S.phase!=='war')tick(1);
    husks.L.length=0;
    window.call=()=>{const h=G.arrive('standard',-1);h.sp=5.4;return h};
    const out=[];
    for(let k=0;k<6;k++){
      S.clock=40;husks.L.length=0;const h=call(),start=h.p.clone();let shown=0,spot=null,path=0,last=h.p.clone();
      for(let i=0;i<60*150&&!h.gone&&h.st!=='dead';i++){S.clock=40;tick(1);path+=last.distanceTo(h.p);last.copy(h.p);if(h.st==='sign'){shown+=1/60;spot=h.p.clone()}}
      out.push({gone:!!h.gone,st:h.st,shown,spot:spot&&[spot.x,spot.z],back:h.p.distanceTo(start),path})
    }
    return out
  });
  console.log(visit);
  for(const v of visit){assert.ok(v.gone&&v.st!=='dead'&&Math.abs(v.shown-10)<.1&&v.back<3);assert.ok(v.spot![1]<-134&&v.spot![1]>-152)}
  const shots=await page.evaluate(()=>{
    const {S,V,husks,height,cam}=G;
    const place=(z: number)=>{husks.L.length=0;S.rally=0;S.clock=40;S.lastCam=S.t;const h=husks.spawn('standard',V(0,height(0,z),z));Object.assign(h,{st:'sign',wait:1e3,home:[V(0,0,-190)],spot:V(0,0,z)});tick(30);return h};
    const fire=(h: Husk,who: string)=>{const p=h.pts[2].clone().add(h.pts[3]).multiplyScalar(.5);p.y-=.2;const o=p.clone().add(V(0,0,6));G.loose(o,V(0,0,-1),80,{who: who as Side,x:true,o:o.clone()});tick(20)};
    let h=place(-90);const near=S.rally,ignored=(tick(600),h.st);
    fire(h,'g');fire(h,'g');fire(h,'g');const guard=[h.st,S.rally];
    h=place(-90);S.chain=1;S.ttl=6;fire(h,'p');const mine=[h.st,S.rally-S.clock,document.querySelector('#reward')!.ariaLabel];
    const el=document.querySelector('#fuse'),ring=[el!.hidden,parseFloat(el!.style.getPropertyValue('--a'))];
    tick(60*4);const drained=parseFloat(el!.style.getPropertyValue('--a'));tick(60*3);const over=el!.hidden;
    // Bolts loosed by one crew in 40 seconds, with and without the rally.
    const count=(rally: boolean)=>{let n=0,q;husks.L.length=0;S.clock=40;const w=G.pads[0].tw,put=()=>{husks.L.length=0;q=husks.spawn('husk',V(w!.x,height(w!.x,w!.z-25),w!.z-25));
      Object.assign(q,{st:'rank',sp:0,breakZ:1e9,route:[],hp:1e9})};put();const seen=new Set();
      for(let i=0;i<2400;i++){S.clock=40;S.rally=rally?99:0;w!.hp=60;if(q!.st==='dead')put();tick(1);for(const a of G.arrows)if(a.who==='g'&&!seen.has(a)){seen.add(a);n++}}return n};
    return {ignored,guard,mine,ring,drained,over,slow:count(false),fast:count(true)}
  });
  console.log(shots);
  assert.equal(shots.ignored,'sign');
  assert.deepEqual(shots.guard,['dead',0]);
  assert.equal(shots.mine[0],'dead');assert.ok(+shots.mine[1]!>19&&+shots.mine[1]!<=20);assert.equal(shots.mine[2],'Standard taken');
  assert.ok(!shots.ring[0]&&+shots.ring[1]>330&&shots.drained<130&&shots.drained>60&&shots.over);
  assert.ok(shots.fast/shots.slow>1.35&&shots.fast/shots.slow<1.85);
  if(process.argv[2]){
    for(const [name,cx,cy,cz,fov] of [['near',1.6,1.7,5.5,42],['ledge',0,0,0,0]] as [string,number,number,number,number][]){
      await page.evaluate(([cx,cy,cz,fov])=>{
        const {S,V,husks,height,cam}=G;husks.L.length=0;const z=fov?-90:-142,h=husks.spawn('standard',V(4,height(4,z),z));Object.assign(h,{st:'sign',wait:1e3,home:[V()],spot:V()});
        S.chain=3;S.ttl=4.5;tick(60);S.chain=3;S.ttl=4.5;
        if(fov){cam.position.set(h.p.x+cx,h.p.y+cy,h.p.z+cz);cam.lookAt(h.p.x,h.p.y+1.5,h.p.z);cam.fov=fov;G.gun.visible=false}
        else{S.want=true;S.foc=1;const p=cam.position;S.yaw=Math.atan2(p.x-h.p.x,p.z-h.p.z);S.pitch=Math.atan2(h.p.y+1.4-p.y,Math.hypot(p.x-h.p.x,p.z-h.p.z));tick(2)}
        cam.updateProjectionMatrix();cam.updateMatrixWorld();husks.draw();G.draw()
      },[cx,cy,cz,fov]);
      await page.screenshot({path:`${process.argv[2]}/standard-${name}.png`})
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Passed: the standard-bearer, the rally and the streak ring.')
}finally{await browser.close()}
