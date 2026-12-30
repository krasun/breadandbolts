// Nothing may stand or pass through anything else, and engine wheels must roll over the ground.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import type {Engine, Origin, Solid, SolidShape, Vec} from '../src/types.ts';
const file=process.env.GAME||new URL('../bread-and-bolts.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:640,height:360}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(file+'#test'+(process.env.PLACE?'-'+process.env.PLACE:''));
  await page.waitForFunction(()=>window.G);
  const out=await page.evaluate(()=>{
    const {S,V,assault,husks,T,PADS,STATION}=G,solids=G.SOLIDS||[];
    // How far a disc reaches into a circle or a turned box, worked out apart from the game.
    const reach=(o: SolidShape,x: number,z: number,r: number)=>{
      const dx=x-o.x,dz=z-o.z;if(!o.hx)return o.r!+r-Math.hypot(dx,dz);
      const ry=o.ry||0,c=Math.cos(ry),s=Math.sin(ry),a=Math.abs(dx*c-dz*s)-o.hx,b=Math.abs(dx*s+dz*c)-o.hz!;
      return r-(a>0&&b>0?Math.hypot(a,b):Math.max(a,b))
    };
    const ROOM={ram:[1.6,2.6],onager:[1.6,2.6],ballista:[1.1,2.0]},frame=(m: Engine)=>({x:m.p.x,z:m.p.z,hx:ROOM[m.type][0],hz:ROOM[m.type][1],ry:m.group.rotation.y});
    const res={frames:0,pairs:0,stood:0,solid:0,engine:0,crew:0,engines:0,towers:0,worst:{} as Record<string,unknown[]>,slip:0,side:0,rolled:0,lift:0,lost:[] as unknown[],where:[] as unknown[],rock:0,solids:0,wave:0};
    const bad=(k: string,d: number,...info: unknown[])=>{(res as unknown as Record<string,number>)[k]++;if(d>Number(res.worst[k]?.[0]||0))res.worst[k]=[+d.toFixed(2),...info,S.clock|0]};
    G.begin();S.manual=1;G.god(true);
    const dt=1/30,was=new Map(),v=V(),stay=new Map();
    for(let i=0;i<299*30&&!S.over;i++){
      S.st=100;for(const h of husks.V)h.hp=3; // Nobody loses this round.if(i>1200&&i%200===0)G.build(PADS.length?G.pads[(i/200|0)%G.pads.length]:null!);
      if(i>4200&&i%1500===0&&G.towers.length)G.hurtTower(G.towers[0],1e3);
      for(const m of assault.engines)if(m.type==='ram'&&m.p.z>-86)for(const h of m.crew)G.killHusk(h,V(),'body','p');
      const before=new Map(assault.engines.map(m=>[m,m.wheels.map(w=>[w.getWorldPosition(V()),w.rotation.z,m.group.rotation.y])]));
      G.step(dt);res.frames++;
      const men=[...husks.L,...husks.G].filter(h=>h.st!=='dead'&&!h.gone);
      for(let a=0;a<men.length;a++){
        const h=men[a],deck=h.tower&&!h.way?.length;
        for(let b=0;b<a;b++){const q=men[b];if(Math.abs(q.p.y-h.p.y)>1.4)continue;const d=.5-Math.hypot(h.p.x-q.p.x,h.p.z-q.p.z);if(d>.02)bad('pairs',d,h.type+'/'+h.st,q.type+'/'+q.st,h.p.x|0,h.p.z|0)}
        if(deck)continue;
        for(const o of solids){if(o.hood&&h.way&&(!h.ally||G.gates&&h.way.length)||o.pad&&(h.tower||h.left&&Math.hypot(o.x-h.left.x,o.z-h.left.z)<1))continue;const d=reach(o,h.p.x,h.p.z,.25);if(d>.05)bad(h.st==='crew'?'crew':'solid',d,h.type+'/'+h.st,o.hx||o.r,o.x|0,o.z|0)}
        for(const m of assault.engines){if(m.crew.includes(h))continue;const d=reach(frame(m),h.p.x,h.p.z,.22);if(d>.05)bad('engine',d,h.type+'/'+h.st,m.type)}
        for(const w of G.towers)if(!h.tower){const d=1.7-Math.max(Math.abs(h.p.x-w.x),Math.abs(h.p.z-w.z));if(d>.05&&w.grow>=1)bad('towers',d,h.type+'/'+h.st)}
        // Runners must keep getting somewhere. A sapper at work on a tower stands still.
        if(h.site&&h.p.distanceTo(h.site.m.position)<3.7){stay.delete(h);continue}
        if((h.st==='run'||h.st==='rank')&&!h.foe){const q=stay.get(h);if(!q||Math.hypot(q[0]-h.p.x,q[1]-h.p.z)>1.5)stay.set(h,[h.p.x,h.p.z,S.clock]);else if(S.clock-q[2]>9&&!q[3]){q[3]=1;res.lost.push([h.type,h.st,+h.p.x.toFixed(1),+h.p.z.toFixed(1),S.clock|0,h.tgt&&[+h.tgt.x.toFixed(1),+h.tgt.z.toFixed(1)],+h.v.toFixed(1),solids.filter(o=>reach(o,h.p.x,h.p.z,1.2)>0).map(o=>[+o.x.toFixed(1),+o.z.toFixed(1),+(o.hx||o.r).toFixed(1)])])}}else stay.delete(h)
      }
      for(const m of assault.engines){
        const f=frame(m);
        for(const [u,w] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]){
          const c=Math.cos(f.ry),s=Math.sin(f.ry),a=u*f.hx,b=w*f.hz,x=f.x+a*c+b*s,z=f.z+b*c-a*s;
          for(const o of solids){const d=reach(o,x,z,0);if(d>.05)bad('engines',d,m.type,o.hx||o.r,o.x|0,o.z|0)}
          for(const n of assault.engines)if(n!==m){const d=reach(frame(n),x,z,0);if(d>.05)bad('engines',d,m.type,n.type,x|0,z|0)}
        }
        // The rim must cover as much ground as the wheel travels, the same way, without sliding.
        const old=before.get(m);if(!old)continue;m.group.updateMatrixWorld(true);
        m.wheels.forEach((w,k)=>{
          w.getWorldPosition(v);const [p,turn,yaw]=old[k] as [Vec,number,number],mid=(yaw+m.group.rotation.y)/2,dx=v.x-p.x,dz=v.z-p.z;
          const go=dx*Math.sin(mid)+dz*Math.cos(mid),across=Math.abs(dx*Math.cos(mid)-dz*Math.sin(mid));
          res.rolled+=Math.abs(go);res.slip+=Math.abs(go-(w.rotation.z-turn)*.57);
          if(m.route.length)res.side+=across;
          if(m.group.rotation.y!==yaw||go)res.lift=Math.max(res.lift,Math.abs(v.y-.57-G.height(v.x,v.z)))
        })
      }
    }
    res.where=assault.engines.map(m=>[m.type,m.p.x|0,m.p.z|0,m.route.length]);
    // Built things against each other: loose rock must not grow out of them.
    res.rock=0;const rocks=solids.filter(o=>o.rock),made=solids.filter(o=>!o.rock&&!o.pad);
    for(const q of rocks)for(const o of made)if(reach(o,q.x,q.z,q.r*.75)>.05)res.rock++;
    res.solids=solids.length;res.wave=S.wave;return res
  });
  // Newcomers must not appear on top of each other, even when their hiding place is busy.
  const gap=await page.evaluate(()=>{
    const {S,husks,arrive}=G;let least=Infinity;
    for(const [from,side] of [['west',-1],['northwest',0],['northeast',0],['east',1]] as [Origin,number][])for(let n=0;n<10;n++){
      S.mode='end';G.begin();S.manual=1;husks.L.length=0;
      for(let i=0;i<8;i++)arrive('husk',side,false,from);
      husks.L.forEach((h,i)=>husks.L.slice(0,i).forEach(q=>{least=Math.min(least,Math.hypot(h.p.x-q.p.x,h.p.z-q.p.z))}))
    }
    return least
  });
  console.log(JSON.stringify(out,null,1),gap);
  if(process.env.GAME)process.exit();
  assert.deepEqual(errors,[]);
  assert.ok(gap>=1,'newcomers appeared '+gap+' m apart');
  assert.equal(out.wave,4);
  assert.deepEqual([out.solid,out.engine,out.crew,out.engines,out.towers,out.rock],[0,0,0,0,0,0]);
  assert.ok(out.pairs<40&&Number(out.worst.pairs?.[0]||0)<.25); // A crowd may brush shoulders for an instant.
  // The Mountain Gates have no engines, so nothing rolls there.
  if(process.env.PLACE!=='mountain-gates')assert.ok(out.rolled>500&&out.slip/out.rolled<.01&&out.side/out.rolled<.06&&out.lift<.2);
  assert.deepEqual(out.lost,[]);
  console.log('Passed: nothing passes through anything else, and the wheels roll true.')
}finally{await browser.close()}
