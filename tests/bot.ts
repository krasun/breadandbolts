// Plays whole rounds the way a person would and reports how they went. Balance and bugs, not graphics.
// node tests/bot.ts [games per skill=8] [skills=novice,average,sharp] [--json file] [--low share] [--post ledge|mine|tower|mix|rock|swap]
// --low: how many of the towers it builds are archer towers, 0 to 1. --post: where it shoots from.
// mix goes to the mine whenever fewer than three towers stand. At the Crossing mix takes the post closest to the ship, rock
// stays on the Rock, and swap moves between the two, to whichever side has more boats.
// --seed: a number that fixes the dice, so the same rounds are played again. slowest at: round clock and ms of the slowest steps.
// The bot obeys every rule of the real game: spread, reload, bolt drop, building waits and stance.
import {chromium} from 'playwright-core';
import fs from 'node:fs';
import type {Husk, RaiderType, Shot} from '../src/types.ts';

// error: how far off the aim settles, in radians. react: seconds before noticing a new target.
// turn: radians a second. build: seconds between trips to the tower view, and towers wanted.
export const SKILLS={
  novice:{error:.011,reach:120,react:1.3,turn:1.6,focus:.35,head:0,hide:.25,build:26,towers:4,safe:.6},
  average:{error:.0052,reach:150,react:.7,turn:2.6,focus:.7,head:.15,hide:.6,build:13,towers:7,safe:.9},
  sharp:{error:.0022,reach:180,react:.35,turn:4.5,focus:.95,head:.5,hide:.9,build:7,towers:7,safe:1}
};
type Skill=typeof SKILLS.average;
interface Odd{n:number;first:unknown[]}
type Round=ReturnType<typeof round>;
const args=process.argv.slice(2),file=args.includes('--json')&&args[args.indexOf('--json')+1];
const games=+(+args[0]>0?args[0]:8),names=(args[1]&&!args[1].startsWith('--')?args[1]:Object.keys(SKILLS).join()).split(',');
const flag=(n: string,d: string)=>args.includes(n)?args[args.indexOf(n)+1]:d,low=+flag('--low','.5'),seed=+flag('--seed','0'),post=flag('--post','mix');
const page_=process.env.GAME||new URL('../bread-and-bolts.html',import.meta.url).href;

// Runs inside the page. Plays one round and returns its record.
function round(k: Skill,low: number,post: string,seed: number){
  const real=(window as unknown as {real?:()=>number}).real||(()=>performance.now()),{S,K,V,husks,cam,assault,pads,STATION}=G,DT=1/30,own={s:seed},rand=seed?()=>(own.s=(own.s*48271)%2147483647)/2147483647:Math.random; // Sounds use Math.random by the real clock.
  const gauss=()=>Math.sqrt(-2*Math.log(1-rand()))*Math.cos(6.283*rand());
  if(S.mode!=='menu')S.mode='end';
  G.begin();S.manual=1;
  const log={curve:[] as number[][],falls:0,odd:{} as Record<string,Odd>,lowest:100,peak:0,maxStep:0,slow:0,slowAt:[] as number[][],range:{} as Record<number,number[]>,own:0,built:0,lostTowers:0,rams:0,sources:{} as Record<string,number>};
  const odd=(what: string,info: unknown)=>{const o=log.odd[what]??={n:0,first:[S.clock|0,info]};o.n++};
  let target=null,since=0,moved=0,arena=location.hash.includes('arena'),ex=0,ey=0,trip=k.build*.4+12,cmd=0,ducked=0,was=S.st,dead=0,towers=G.towers.length;
  // Take the post he plays from, if he is not there yet.
  const settle=()=>{
    if(arena)return;
    // The ship drifts by, so the best post is always the one she is about to pass.
    if(G.fleet.ship&&['mix','rock','swap'].includes(post)){
      const x=STATION.x,s=G.fleet.ship;let near=x<-75?0:x<-5?1:x<72?2:3;
      if(post==='rock')near=4;
      if(post==='swap'){
        if(now0()<moved)return;
        let far=0;for(const v of G.fleet.vessels)if(v.kind!=='ship'&&v.errand!=='land'&&(v.st==='row'||v.st==='tied')&&v.p.distanceTo(s.p)<60)far+=(v.p.z<s.p.z?1:-1)*(v.st==='tied'?2:1);
        if(far>0||far===0&&S.perch===4&&S.mound)near=4
      }
      // It takes a person about two seconds to move.
      if(now0()>8&&(!S.mound||S.perch!==near)){G.takeMound(near);if(post==='swap'){moved=now0()+10;since=-2}}return
    }
    const w=post==='tower'&&G.towers.filter(w=>w.grow>=1).sort((a,b)=>b.hp-a.hp)[0],mine=post==='mine'||post==='tower'&&!w||post==='mix'&&now0()>60&&G.towers.length<3;
    if(w){if(!S.at)G.enter(w)}else if(mine){if(!S.mound)G.takeMound()}else if(S.mound)G.takeLedge()
  },now0=()=>S.clock;
  const slots=new Map<Husk,{x:number;z:number;st:string;at:number;told?:number}>();let shots: [Shot,number][]=[];
  const at=(h: Husk)=>h.pts[4].clone();
  // Whether something solid stands between the eye and him. A person does not shoot at a tower or a ruin.
  const hidden=(h: Husk)=>{const o=cam.position,t=at(h),n=o.distanceTo(t),d=t.sub(o).normalize(),hit=G.trace(o.clone().addScaledVector(d,.5),d,n-1.5,'p');return !!hit&&(hit.part==='wood'||hit.part==='ground')};
  // At the Crossing the jars on a fire ship are a target as well. They stand in for a person here.
  const jars=new Map<unknown,Husk>(),burning=()=>(G.fleet.vessels||[]).filter(v=>v.kind==='fire'&&v.st==='row').map(v=>{let h=jars.get(v);const p=V(0,.8,0).applyMatrix4(v.m);if(!h)jars.set(v,h={type:'lob',st:'sea',p,pts:Array.from({length:5},()=>p),yaw:0,v:0,boat:v,jar:1} as unknown as Husk);h.p.copy(p);h.pts[4].copy(p);h.pts[4].y+=.42;return h});
  const worth=(h: Husk)=>{
    const d=h.p.distanceTo(S.p);let w=d;
    if(d>k.reach*(h.st==='crew'?1.2:1)||d<(arena?1.5:9))return 1e9; // A person waits until he can hit.
    if((h as {jar?:number}).jar)w-=150;
    if(h.boat&&h.boat!==G.fleet.ship&&h.duty==='helm')w-=30;
    if(h.duty==='raid')w-=70;
    if(h.st==='crew'&&!h.boat)w-=h.machine==='ram'?170:60;
    if(h.haul)w-=150;
    if(h.st==='sap')w-=60;
    if(h.type==='lob'||h.type==='sapper')w-=35;
    if(h.type==='glint'||h.type==='sling'||h.grudge)w-=40;
    if(h.type==='standard')w-=k.head*160;
    if(!arena&&h.p.distanceTo(STATION)<13)w+=60*k.safe; // Too close to the wagons.
    return w
  };
  for(let i=0;i<310*30&&!S.over;i++){
    const now=S.clock;
    if(S.dead===2){G.cmdClick(innerWidth/2,innerHeight-1e4);const p=G.scr(V(0,G.height(0,-12.8),-12.8));G.cmdClick(p.x,p.y)}
    if(S.dead&&!dead)log.falls++;dead=S.dead;
    // Building: a short visit to the tower view.
    if(!S.dead&&S.view==='archer'&&!S.ac&&now>trip&&(S.phase==='war'||!S.built)){
      const free=pads.filter(p=>!p.tw&&!(p.ready!>S.t));
      if(free.length&&G.towers.length<k.towers){G.view('cmd');cmd=1.2+1.5*k.react}
      trip=now+k.build*(.7+.6*rand())
    }
    if(S.view==='cmd'&&!S.dead&&(cmd-=DT)<=0){
      const free=pads.filter(p=>!p.tw&&!(p.ready!>S.t))[0];
      if(free){const n=G.towers.length;G.tryBuild(free,false,false,rand()<low);log.built+=G.towers.length-n}
      G.view('archer')
    }
    if(S.view==='archer'&&!S.dead&&!S.ac&&!S.rel)settle();
    if(S.view==='archer'&&!S.dead&&!S.ac&&S.shots<G.BOLTS){
      if((target as {jar?:number}|null)?.jar&&(target as Husk).boat!.st!=='row')target=null;
      burning();
      if(!target||target.st==='dead'||target.gone||i%15===0&&hidden(target)||since>6||rand()<DT*.25){
        let best=null,bw=1e8;for(const h of [...husks.L,...burning()]){if(h.st==='dead'||h.gone)continue;const w=worth(h)+rand()*12;if(w<bw&&!hidden(h)){bw=w;best=h}}
        if(best!==target){target=best;since=-k.react*(.6+.8*rand());ex=gauss()*k.error;ey=gauss()*k.error*.8}
      }
      since+=DT;
      // Take cover while loading, and when a shot is about to land.
      const threat=G.arrows.some(a=>a.hits&&a.t>.25*k.react);
      if(S.rel>.45&&rand()<k.hide*DT*6||threat&&rand()<k.hide*DT*9)ducked=1;
      if(S.rel<.35&&!threat)ducked=0;
      S.pose=ducked?2:1;
      const far=target?target.p.distanceTo(S.p):0;S.want=!ducked&&far>45&&k.focus>.5||far>90&&k.focus>.2;
      if(target&&since>0&&!ducked){
        const o=cam.position.clone(),d=target.p.distanceTo(o),t=d/G.SPEED,part=at(target);
        part.y-=k.head>.4&&d<70?0:.42; // Sharp players go for the head up close.
        // Lead by the pace he keeps, as well as this player can judge it.
        const go=target.boat||target;part.x+=Math.sin(go.yaw)*go.v*t;part.z+=Math.cos(go.yaw)*go.v*t;
        const dir=G.lob(o,part,G.SPEED),yaw=Math.atan2(-dir.x,-dir.z)+ex,pitch=Math.asin(dir.y)+ey;
        let dy=Math.atan2(Math.sin(yaw-S.yaw),Math.cos(yaw-S.yaw)),dp=pitch-S.pitch;const lim=k.turn*DT;
        // What the hand sees is the sight itself, breath and sway included.
        const seen=new G.T.Vector3(0,0,-1).applyQuaternion(cam.quaternion),off=seen.angleTo(V(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)));
        S.yaw+=Math.max(-lim,Math.min(lim,dy*.7));S.pitch+=Math.max(-lim,Math.min(lim,dp*.7));
        const tip=document.getElementById('landing');
        if(!S.rel&&off<.0012+.12*k.error&&(!tip!.classList.contains('friendly')||rand()>k.safe)){
          G.press();const b=Math.floor(d/30)*30;(log.range[b]??=[0,0])[0]++;const shot=S.last;shots.push([shot!,b]);ex=gauss()*k.error;ey=gauss()*k.error*.8;since=-.15*k.react
        }
      }
    }
    const t0=real();G.step(DT);const took=real()-t0;log.maxStep=Math.max(log.maxStep,took);if(took>25){log.slow++;log.slowAt.push([+S.clock.toFixed(1),Math.round(took)])}
    // ---- what should never happen ----
    if(S.st>was+.01&&Math.abs(S.st-Math.min(100,was+28))>.6)odd('caravan healed oddly',S.st-was);was=S.st;
    shots=shots.filter(([a,b])=>{if(a.scored)log.range[b][1]++;return !a.scored&&!a.dead});
    log.lowest=Math.min(log.lowest,S.st);
    if(!(S.hp>=0&&S.hp<=100)||!(S.st>=0&&S.st<=100))odd('health out of range',[S.hp,S.st]);
    if(G.towers.length<towers)log.lostTowers+=towers-G.towers.length;towers=G.towers.length;
    if(i%6===0){
      let alive=0;
      for(const h of husks.L){
        if(h.st==='dead'||h.gone)continue;alive++;
        if(!Number.isFinite(h.p.x+h.p.y+h.p.z+h.yaw+h.v))odd('not a number',h.type+'/'+h.st);
        if(!h.boat&&!arena&&Math.abs(h.p.y-G.height(h.p.x,h.p.z))>.6)odd('off the ground',h.type+'/'+h.st);
        if(Math.hypot(h.p.x,h.p.z)>420)odd('left the map',h.type);
        // Runners only, in their own time: the bolt camera slows them, and sappers stand still to chop.
        const s=slots.get(h);
        if(!s||Math.hypot(s.x-h.p.x,s.z-h.p.z)>2||h.st!==s.st||h.foe||h.st!=='run'||h.site&&h.p.distanceTo(h.site.m.position)<4)slots.set(h,{x:h.p.x,z:h.p.z,st:h.st,at:h.t});
        else if(h.t-s.at>8&&!s.told){s.told=1;odd('stuck for 8 s',[h.type,h.st,h.p.x|0,h.p.z|0])}
      }
      log.peak=Math.max(log.peak,alive);
      if(i%300===0)log.curve.push([now|0,Math.round(S.st),Math.round(S.hp),alive,G.towers.length,S.kills,G.BOLTS-S.shots])
    }
  }
  const won=S.clock>=300;
  for(let i=0;i<30*30&&S.mode!=='end';i++)G.step(DT);
  return {won,clock:Math.round(S.clock),why:document.getElementById('blurb')!.textContent,caravan:Math.round(S.st),shots:S.shots,hits:S.hits,kills:S.kills,heads:S.heads,
    best:Math.round(S.best),wave:S.wave,hp:Math.round(S.hp),team:G.allies.filter(h=>h.st!=='dead').length,...log}
}

type Report=Round[]&{errors:string[]};
const all: Record<string,Report>={};
// One browser for each skill, so at most three heavy processes run at once.
await Promise.all(names.map(async name=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}}),errors: string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
    if(seed)await page.addInitScript(n=>{let s=n;Math.random=()=>(s=(s*48271)%2147483647)/2147483647;const real=performance.now.bind(performance);Object.assign(window,{real,deal:(k: number)=>{s=k}})},seed);
    await page.goto(page_+'#test'+(process.env.PLACE?'-'+process.env.PLACE:''));await page.waitForFunction(()=>window.G);
    const list=all[name]=[] as unknown as Report;
    if(seed){await page.waitForSelector('#load',{state:'detached'});await page.evaluate(()=>{performance.now=()=>1e6;G.S.manual=1})}
    for(let i=0;i<games;i++){if(seed)await page.evaluate(n=>(window as unknown as {deal:(k:number)=>void}).deal(n),seed+i);list.push(await page.evaluate('('+round+')('+JSON.stringify(SKILLS[name as keyof typeof SKILLS])+','+low+','+JSON.stringify(post)+','+(seed&&seed+i)+')'))}
    list.errors=errors
  }finally{await browser.close()}
}));
const mean=(l: Round[],f: (g: Round)=>number)=>l.reduce((n: number,g)=>n+f(g),0)/l.length;
for(const name of names){
  const l=all[name],tally: Record<string,number>={},odd: Record<string,Odd>={};
  for(const g of l){if(!g.won)tally[g.why!]=(tally[g.why!]||0)+1;for(const [w,o] of Object.entries(g.odd)){(odd[w]??={n:0,first:o.first}).n+=o.n}}
  console.log(`\n${name}: won ${l.filter(g=>g.won).length}/${l.length}  health ${mean(l,g=>g.hp).toFixed(0)}  team ${mean(l,g=>g.team).toFixed(1)}  caravan at the end ${mean(l,g=>g.caravan).toFixed(0)} (lowest ${mean(l,g=>g.lowest).toFixed(0)})  falls ${mean(l,g=>g.falls).toFixed(1)}  kills ${mean(l,g=>g.kills).toFixed(0)}  bolts ${mean(l,g=>g.shots).toFixed(0)}  accuracy ${(100*mean(l,g=>g.hits/Math.max(1,g.shots))).toFixed(0)}%  built ${mean(l,g=>g.built).toFixed(1)}  towers lost ${mean(l,g=>g.lostTowers).toFixed(1)}  most raiders ${mean(l,g=>g.peak).toFixed(0)}  slowest step ${Math.max(...l.map(g=>g.maxStep)).toFixed(0)} ms`);
  console.log('  lost at',l.filter(g=>!g.won).map(g=>g.clock).join(' ')||'-',JSON.stringify(tally));
  if(Object.keys(odd).length)console.log('  odd',JSON.stringify(odd));
  if(l.some(g=>g.slowAt.length))console.log('  slowest at',JSON.stringify(l.map(g=>g.slowAt.slice(0,6))));
  if(l.errors.length)console.log('  errors',[...new Set(l.errors)].slice(0,5))
}
if(file)fs.writeFileSync(file,JSON.stringify(all));
