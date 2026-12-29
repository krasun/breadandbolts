// Proves that a change to the code leaves the game alone. Plays the same scripted battles in two builds
// with the same dice and compares every person, engine, tower, shot and counter along the way.
// Dust and spray are not counted: they are only for show.
// node tests/replay.ts before.html [after.html=bread-and-bolts.html]
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
// What this check leaves on the page for its later steps.
interface Tools {
  rolling: boolean;
}
declare const window: Window & typeof globalThis & Tools;
const files=[process.argv[2],process.argv[3]||'bread-and-bolts.html'].map(f=>pathToFileURL(f).href);
const run=async(file: string,seed: number)=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}}),errors: string[]=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(seed=>{// Loading may roll the dice in any order, so they only start to differ with the round.
      let s=seed;window.rolling=false;Math.random=()=>window.rolling?(s=(s*48271)%2147483647)/2147483647:.5;
      // Sound runs on real time and rolls the same dice, so a mute stand-in takes its place.
      const known={currentTime:0,sampleRate:8,state:'suspended',length:0,duration:0,then:undefined,getChannelData:()=>new Float32Array(9e4)};
      const mute: ()=>void=new Proxy(function(){},{get:(_,k)=>k in known?known[k as keyof typeof known]:k===Symbol.toPrimitive?()=>0:mute,set:()=>true,apply:()=>mute,construct:()=>mute});
      window.AudioContext=mute as unknown as typeof AudioContext},seed);
    await page.goto(file+'#test');await page.waitForFunction(()=>window.G);await page.waitForSelector('#load',{state:'detached'});
    const out=await page.evaluate((seed: number)=>{
      window.rolling=true;const {S,K,husks,cam,assault,pads}=G,marks=[],round=(v: number)=>typeof v==='number'?Math.round(v*1e6)/1e6:v;
      const text=(id: string)=>document.getElementById(id)!.textContent;
      const look=()=>JSON.stringify([
        S.clock,S.hp,S.st,S.kills,S.hits,S.shots,S.chain,S.form,S.view,S.mode,S.dead,S.pose,S.rel,S.wave,S.q.length,S.danger,S.heat,S.p,S.yaw,S.pitch,cam.position,cam.quaternion.toArray(),cam.fov,
        husks.L.map(h=>[h.type,h.st,h.hp,h.p,h.yaw,h.fire,h.aimAt===undefined?0:typeof h.aimAt==='object'?1:h.aimAt,h.scare,h.grudge,h.pts[4]]),
        husks.G.map(h=>[h.st,h.hp,h.p,h.yaw,h.pts[4]]),
        assault.engines.map(m=>[m.type,m.p,m.wait,m.crew.length,m.group.rotation.y]),assault.stones.length,assault.clouds.length,
        G.towers.map(w=>[w.x,w.z,w.hp,w.grow,w.men.length]),G.arrows.map(a=>[a.who,a.p,a.v,a.hits]),G.stuck.length,G.wrecks.length,
        G.gun.position,G.gun.rotation.toArray(),G.fx.fires.length,
        ['ammo','kills','count','tm','tml','landing','feed','msg','blurb'].map(text)
      ],(k,v: number)=>round(v));
      const hash=(t: string)=>{let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return h};
      for(let game=0;game<2;game++){
        S.mode==='menu'||(S.mode='end');G.begin();S.manual=1;
        for(let i=0;i<300*30+200;i++){
          const u=(seed*7+i*37+game*11)%1000;
          if(game&&S.st<30)S.st=60; // One battle may be lost, the other must reach dawn.
          if(game)for(const m of assault.engines)if(m.type==='ram'&&m.p.z>-86)for(const h of m.crew)G.killHusk(h,G.V(),'body','p');
          if(S.view==='archer'&&!S.ac&&!S.dead){
            // Aim at someone and shoot now and then. Every stance, Focus, a walk and a jump get their turn.
            if(i%60===0){
              const h=husks.L.filter(h=>h.st!=='dead'&&h.p.z>-200)[(i/60|0)%5];
              if(h){const o=cam.position,p=h.pts[i%180?2:4].clone(),t=p.distanceTo(o)/G.SPEED;p.x+=Math.sin(h.yaw)*h.v*t;p.z+=Math.cos(h.yaw)*h.v*t;const d=G.lob(o,p,G.SPEED);S.yaw=Math.atan2(-d.x,-d.z);S.pitch=Math.asin(d.y)}
            }
            if(i%60===4)G.press();
            if(i%700===0)S.want=!S.want;if(i%410===0)S.pose=(S.pose+1)%3;
            K.KeyA=u<60?1:0;K.KeyD=u>60&&u<130?1:0;K.ShiftLeft=u%2;
          }
          if(i%560===0&&!S.dead&&S.phase==='war'){const p=pads.find(p=>!p.tw&&!(p.ready!>S.t));if(p)G.tryBuild(p)}
          if(i%1900===1000&&!S.dead&&S.view==='archer'&&!S.ac){const w=G.towers.find(w=>w.grow>=1);if(w)G.enter(w)}
          if(i%1900===1800&&!S.dead)G.leave();
          if(i%1300===900&&!S.dead&&!S.ac)G.view('cmd');if(i%1300===960&&!S.dead)G.view('archer');
          if(S.dead===2&&i%50===0){const p=G.scr(G.V(0,G.height(0,-12.8),-12.8));G.cmdClick(p.x,p.y)}
          G.step(1/30);if(i%150===0)G.draw();
          if(i%30===0)marks.push([game,S.clock,hash(look()),marks.length<3||i%900===0?look().slice(0,3000):''])
        }
        marks.push([game,'end',hash(look()),text('stats')])
      }
      return marks
    },seed);
    return {out,errors}
  }finally{await browser.close()}
};
const seeds=[101,2024,77];let same=0;
const runs=await Promise.all(seeds.flatMap(s=>files.map(f=>run(f,s))));
for(let k=0;k<seeds.length;k++){
  const [a,b]=[runs[k*2],runs[k*2+1]];assert.deepEqual(b.errors,a.errors);assert.equal(a.out.length,b.out.length);
  a.out.forEach((m,i)=>{assert.deepEqual(b.out[i],m,`seed ${seeds[k]}: the battles part at game ${m[0]}, ${m[1]} s`);same++});
  console.log('seed',seeds[k],a.out.filter(m=>m[1]==='end').map(m=>m[3]).join(' | '))
}
console.log('Passed: both builds played the same battles, '+same+' snapshots.')
