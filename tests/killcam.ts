// Real shots from the ledge: bolt camera, slow motion and falling-body effects.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {BodyPart, Husk, RaiderType} from '../src/types.ts';
import type * as T from 'three';
// What the bolt camera and the fallen body did, second by second.
interface Seen {
  cam: boolean;
  slowest: number;
  ever: boolean;
  flew: boolean;
  trail: number;
  stray: number;
  landedOnCamera?: boolean;
  cam2?: boolean;
  dead?: string;
  label?: string | null;
  seen: Record<string, number>;
}
// What this check leaves on the page for its later steps.
interface Tools {
  seen: Record<string, number>;
  shoot: (type: RaiderType, joint: number | string, late?: number, dodge?: number) => Husk;
  play: (h: Husk, seconds: number) => Seen;
  h: Husk;
}
declare const window: Window & typeof globalThis & Tools;
declare const seen: Tools['seen'], shoot: Tools['shoot'], play: Tools['play'], h: Tools['h'];
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../bread-and-bolts.html#test',import.meta.url).href);
  await page.waitForFunction(()=>window.G);
  await page.evaluate(()=>{
    G.begin();G.S.manual=1;G.god(true);
    for(const p of G.pads)if(p.tw)G.hurtTower(p.tw,100);
    const {fx,husks}=G;window.seen={};
    for(const [o,names] of [[fx,['fall','skid','helmet']],[husks,['onThump','onDrop']]] as unknown as [Record<string,(...a: unknown[])=>unknown>,string[]][])for(const n of names){
      const f=o[n];o[n]=function(...a: unknown[]){seen[n]=(seen[n]||0)+1;return f.apply(this,a)}
    }
    // Stand a raider in the open and solve the aim with the game's own ballistics.
    window.shoot=(type,joint,late,dodge)=>{
      const {S,V,height,cam}=G;
      G.husks.L.length=0;G.arrowsClear();S.reinforce=1e9;S.rel=0;S.want=true;S.foc=1;S.yaw=0;window.seen={};
      const z=-85,h=G.husks.spawn(type,V(0,height(0,z),z));
      Object.assign(h,{st:'cover',fire:50,wait:50,v:0,yaw:0,sp:0,cr:1});
      for(let i=0;i<40;i++)G.step(1/60);
      const p=joint==='head'?h.pts[4].clone():h.pts[2].clone().add(h.pts[3]).multiplyScalar(.5).setY(h.pts[2].y-.2);
      const d=G.lob(cam.position,p,G.SPEED);
      S.yaw=Math.atan2(-d.x,-d.z);S.pitch=Math.asin(d.y);S.kick=S.kv=0;
      G.step(1/240);S.shots=0;G.press();
      // Runner case: the raider steps into a bolt whose predicted path was clear.
      if(late){G.S.ac=null;G.S.lastCam=G.S.t-late}
      // Miss case: the raider steps out of the way while the bolt flies.
      if(dodge){h.p.x+=6;for(const q of h.pts)q.x+=6}
      return h
    };
    window.play=(h,seconds)=>{
      const {S}=G,o={cam:!!S.ac,slowest:1,ever:false,flew:false,trail:0,stray:0} as Seen;
      let ribbon: T.InstancedBufferGeometry | undefined;G.scene.traverse(((m: T.Mesh)=>{if(m.geometry?.attributes.head)ribbon=m.geometry as T.InstancedBufferGeometry}) as (o: T.Object3D)=>void);
      for(let i=0;i<seconds*60;i++){
        const t=S.t;G.step(1/60);const rate=(S.t-t)*60;if(rate>.02)o.slowest=Math.min(o.slowest,rate);
        if(S.ac){o.ever=true;if(S.ac.fly){
          o.flew=true;
          // Player trails near the shot must start at the replayed bolt.
          const head=ribbon!.attributes.head,c=S.ac,end=c.path.at(-1);
          for(let k=0;k<ribbon!.instanceCount;k++){
            const q=G.V(head.getX(k),head.getY(k),head.getZ(k));
            if(q.distanceTo(c.p)<.01)o.trail++;
            else if(q.distanceTo(end!)<3)o.stray++
          }
        }}
        if(h.st==='dead'&&S.ac&&h.hit0)o.landedOnCamera=true
      }
      return {...o,dead:h.st,cam2:!!S.ac,seen:{...seen},label:document.querySelector('#reward')!.ariaLabel+document.querySelector('#reward')!.textContent}
    };
  });
  // Spread makes about one scripted shot in eight miss, so fire again until one kills.
  const run=(type: RaiderType,joint: string,wait: number,seconds=9)=>page.evaluate(([type,joint,wait,seconds]: [RaiderType,string,number,number])=>{
    let r: Seen | undefined;for(let i=0;i<5&&r?.dead!=='dead';i++){G.S.lastCam=G.S.t-wait;r=play(shoot(type,joint),seconds)}
    return r},[type,joint,wait,seconds] as [RaiderType,string,number,number]);
  const head=await run('husk','head',20);
  const other=await run('glint','body',16);
  const plain=await run('husk','body',10);
  const quick=await run('husk','head',1);
  const late=await page.evaluate(()=>{G.S.lastCam=G.S.t;const h=shoot('husk','body',16),r=play(h,9);return r});
  const dodge=await page.evaluate(()=>{G.S.lastCam=G.S.t-20;const h=shoot('husk','body',0,1),r=play(h,4);return r});
  console.log({late,head,other,plain,quick,dodge});
  // Headshots never get the replay, even when the camera is ready.
  assert.ok(!head!.ever&&head!.dead==='dead'&&head!.slowest<.3);
  assert.match(head!.label!,/^Headshot$/);
  assert.ok(head!.seen.helmet&&head!.seen.fall&&head!.seen.onDrop);
  assert.ok(!late.cam&&late.landedOnCamera&&!late.cam2);
  // The replay starts only after a body-shot kill, never at release.
  assert.ok(!other!.cam&&other!.ever&&other!.flew&&other!.landedOnCamera&&!other!.cam2&&other!.dead==='dead');
  // The trail follows the replayed bolt and never waits at the body.
  assert.ok(other!.trail>60&&!other!.stray&&late.trail>60&&!late.stray);
  assert.ok(!dodge.ever&&dodge.dead!=='dead');
  for(const r of [plain,quick])assert.ok(!r!.ever&&!r!.landedOnCamera&&r!.dead==='dead'&&r!.slowest<.3&&r!.seen.fall);
  if(process.argv[2]){
    await page.evaluate(()=>{G.S.lastCam=-99;window.h=shoot('husk','body')});
    for(let i=0;i<9;i++){
      await page.evaluate(i=>{
        if(!i)for(let k=0;k<200&&h.st!=='dead';k++)G.step(1/60);
        else for(let k=0;k<26;k++)G.step(1/60);
        G.draw()},i);
      await page.screenshot({path:`${process.argv[2]}/cam${i}.png`})
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Passed bolt camera, slow motion and falling-body checks.')
}finally{await browser.close()}
