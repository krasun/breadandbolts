// Plays one place with fixed dice and a frozen clock, so every run gives the same answer. Run after npm run build.
// node tests/place.ts [desert|mountain-gates|all] [--seconds 300]
// For any place: the same battle twice, nobody stuck, floating or inside something, engines apart, crews reach every
// foundation and nothing lies where raiders gather. For the Mountain Gates also villagers, crags, logs and river.
// Add a check here whenever a bug turns up, so it cannot come back.
import {chromium,type Browser,type Page} from 'playwright-core';
import type {Husk} from '../src/types.ts';

const args=process.argv.slice(2),which=args[0]&&!args[0].startsWith('--')?args[0]:'all',seconds=+(args[args.indexOf('--seconds')+1]||0)||300;
const places=which==='all'?['desert','mountain-gates']:[which],file=process.env.GAME||new URL('../bread-and-bolts.html',import.meta.url).href;
let failed=0;
const report=(place: string,name: string,ok: boolean,info: unknown='')=>{if(!ok)failed++;console.log(`${ok?'ok  ':'FAIL'} ${place}: ${name}${info===''||ok&&typeof info==='object'?'':' '+JSON.stringify(info)}`)};

async function open(browser: Browser,place: string){
  const page=await browser.newPage({viewport:{width:960,height:540}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>{let s=12345;Math.random=()=>(s=(s*48271)%2147483647)/2147483647;Object.assign(window,{deal:(n: number)=>{s=n}})});
  await page.goto(file+'#test'+(place==='desert'?'':'-'+place));
  await page.waitForFunction(()=>window.G,null,{timeout:60000});await page.waitForSelector('#load',{state:'detached'});
  await page.evaluate(()=>{performance.now=()=>1e6;(window as unknown as {deal:(n:number)=>void}).deal(777);G.begin();G.S.manual=1;G.god(true)});
  return {page,errors}
}

// A scripted battle: towers go up on a schedule and the nearest raider falls now and then.
const battle=(page: Page,length: number)=>page.evaluate((length: number)=>{
  const {S,V,husks,assault,SOLIDS}=G,DT=1/30,marks: string[]=[],odd: Record<string,unknown[]>={},seen=new Map<Husk,{x:number;z:number;t:number}>();
  const note=(what: string,...info: unknown[])=>{(odd[what]??=[]).length<4&&odd[what].push([S.clock|0,...info])};
  const inside=(x: number,z: number)=>{for(const o of SOLIDS){if(o.pad||o.hood||o.mound)continue;const dx=x-o.x,dz=z-o.z;if(!o.hx){if(Math.hypot(dx,dz)<o.r-.25)return o;continue}const c=Math.cos(o.ry||0),s=Math.sin(o.ry||0);if(Math.abs(dx*c-dz*s)<o.hx-.2&&Math.abs(dx*s+dz*c)<o.hz!-.2)return o}return null};
  let peak=0,next=20,engines=0;
  for(let i=0;i<length*30&&!S.over;i++){
    if(S.clock>next){next+=17;const p=G.pads.find(p=>!p.tw&&!(p.ready!>S.t));if(p)G.tryBuild(p,false,false,i%2>0)}
    if(i%50===0){const h=husks.L.filter(h=>h.st!=='dead'&&h.p.z>-200).sort((a,b)=>b.p.z-a.p.z)[0];if(h)G.killHusk(h,V(0,0,-1),'body','g')}
    G.step(DT);
    if(i%6)continue;
    // Guards and crews walk round houses, also their own, except on the way out of its door.
    for(const h of husks.G)if(h.st!=='dead'&&!h.gone&&(!h.tower||h.way?.length&&h.p.y<G.height(h.p.x,h.p.z)+.3)&&!h.foe)for(const o of SOLIDS){
      if(!o.hx||o.pad||o.hood&&!G.gates)continue;const dx=h.p.x-o.x,dz=h.p.z-o.z,c=Math.cos(o.ry||0),s=Math.sin(o.ry||0);
      if(Math.abs(dx*c-dz*s)<o.hx-.12&&Math.abs(dx*s+dz*c)<o.hz!-.1)note('Roman inside something solid',h.ally?'guard':'crew',+h.p.x.toFixed(1),+h.p.z.toFixed(1),o.hood?'house':o.hx)}
    const men=husks.L.filter(h=>h.st!=='dead'&&!h.gone);peak=Math.max(peak,men.length);
    for(const h of men){
      if(!Number.isFinite(h.p.x+h.p.y+h.p.z+h.yaw+h.v))note('not a number',h.type,h.st);
      if(Math.abs(h.p.y-G.height(h.p.x,h.p.z))>.6)note('off the ground',h.type,h.st,h.p.x|0,h.p.z|0);
      const o=h.st==='run'&&inside(h.p.x,h.p.z);if(o)note('inside something solid',h.type,h.p.x|0,h.p.z|0,o.hx||o.r);
      const q=seen.get(h);
      if(!q||h.st!=='run'||h.foe||h.site||h.haul||Math.hypot(q.x-h.p.x,q.z-h.p.z)>2)seen.set(h,{x:h.p.x,z:h.p.z,t:h.t});
      else if(h.t-q.t>9){note('stuck for 9 s',h.type,h.knife?'knife':h.hill?'hill':'',+h.p.x.toFixed(1),+h.p.z.toFixed(1),h.tgt&&[+h.tgt.x.toFixed(1),+h.tgt.z.toFixed(1)]);q.t=h.t+1e9}
    }
    assault.engines.forEach((m,k)=>assault.engines.slice(0,k).forEach(n=>{if(Math.hypot(m.p.x-n.p.x,m.p.z-n.p.z)<2.6)note('engines overlap',m.type,n.type,m.p.x|0,m.p.z|0)}));
    engines=Math.max(engines,assault.engines.length);
    if(i%300===0)marks.push([S.clock.toFixed(2),men.length,S.st.toFixed(6),G.towers.length,husks.L.reduce((a,h)=>a+h.p.x*3.1+h.p.z*1.7,0).toFixed(6),assault.engines.map(m=>m.p.z.toFixed(4))].join(' '))
  }
  return {marks,odd,peak,engines,end:[S.clock|0,S.over,Math.round(S.st)]}
},length);

// Every foundation gets its crew: they come out of their home, find the way and climb.
const crews=(page: Page)=>page.evaluate(()=>{
  const {S,husks}=G,late: unknown[]=[];S.mode='end';G.begin();S.manual=1;S.q=[];husks.L.length=0;
  G.pads.forEach((p,i)=>{
    husks.L.length=0;if(p.tw)return;G.build(p);const w=p.tw as unknown as {men:Husk[]};w.men.forEach(h=>husks.G.splice(husks.G.indexOf(h),1));w.men.length=0;
    S.phase='war';S.nextBuild=0;(p.tw as unknown as {add:()=>void}).add();
    let t=0;for(;t<40&&w.men.some(h=>h.way);t+=1/30){husks.L.length=0;S.q=[];G.step(1/30)}
    if(t>=40)late.push([i,p.x,p.z,w.men.map(h=>[h.p.x|0,h.p.z|0])])
  });
  return late
});
// Loose rock keeps off the places where raiders gather, and off the ways of engines.
const clutter=(page: Page,spots: number[][])=>page.evaluate((spots: number[][])=>spots.flatMap(([x,z,r])=>G.SOLIDS.filter(o=>o.rock&&Math.hypot(o.x-x,o.z-z)<o.r+r).map(o=>[x|0,z|0,+o.r.toFixed(1)])),spots);

// ---------- only at the Mountain Gates ----------
const village=(page: Page)=>page.evaluate(()=>{
  const {S,V,husks}=G,out: [string,boolean,unknown][]=[],ok=(name: string,pass: boolean,info: unknown='')=>out.push([name,pass,info]);
  const fresh=()=>{S.mode='end';G.begin();S.manual=1;G.god(true);husks.L.length=0;S.q=[];S.sent=9;for(let i=0;i<10;i++)step()},step=(n=1)=>{for(let i=0;i<n;i++){S.q=[];S.reinforce=99;G.step(1/60)}};
  const V0=()=>husks.V.filter(h=>h.st!=='dead'),put=(type: 'husk'|'hill'|'knife',x: number,z: number)=>{const h=G.arrive(type,-1)!;h.p.set(x,G.height(x,z),z);h.route=[];h.gate=false;h.f=null;G.plan(h);return h};
  // Straight down, so nothing is in the way.
  const drop=(h: Husk,who: 'p'|'e',from=2.4)=>{const o=V(h.p.x,h.p.y+from,h.p.z);G.loose(o,V(0,-1,0),70,{who,x:who==='p',o:o.clone(),at:'c'});step(12)};
  fresh();
  const all=V0().length;ok('fifteen villagers, each with a name and a trade',all===15&&V0().every(h=>/^\w+, .+/.test(h.name!))&&new Set(husks.V.map(h=>h.name)).size===15);
  ok('nobody works inside a wall',V0().every(h=>!G.SOLIDS.some(o=>!o.pad&&!o.hx&&Math.hypot(o.x-h.p.x,o.z-h.p.z)<o.r)),V0().filter(h=>G.SOLIDS.some(o=>!o.pad&&!o.hx&&Math.hypot(o.x-h.p.x,o.z-h.p.z)<o.r)).map(h=>h.name));
  const a=V0()[0],before=S.st;drop(a,'e');ok('a raider\'s arrow wounds a villager',a.hp<3&&S.st<before,[a.hp,S.st]);
  const kills=S.kills;for(let i=0;i<8&&a.st!=='dead';i++)drop(a,'p');ok('your own bolts can kill one, and count for nothing',a.st==='dead'&&S.kills===kills&&V0().length===14);
  ok('the ring is the health of all of them',Math.abs(S.st-100*V0().reduce((n,h)=>n+h.hp,0)/45)<.01,S.st);
  ok('the number says who is left',document.getElementById('alive')!.textContent==='14');
  const b=V0()[1];b.hp=1;S.phase='war';G.wave(1);ok('the wounded recover between waves, the dead do not',b.hp===3&&V0().length===14);
  fresh();for(const h of V0().slice(1))h.hp=.01;for(const h of V0().slice(1))for(let i=0;i<6&&h.st!=='dead';i++)drop(h,'e',1.9);
  const one=V0().length===1&&!S.over;ok('one villager alive keeps the round going',one,[V0().length,S.over]);const last=V0()[0];if(last){last.hp=.01;for(let i=0;i<8&&last.st!=='dead';i++)drop(last,'e',1.9)}step(5);ok('the last death loses it',!!S.over&&S.st===0,[S.over,S.st]);
  ok('no siege engine comes up here',G.WAVES.every(w=>w[2].every(g=>!['ram','onager','ballista'].includes(g[1]))));
  // Archers look for a place with a clear shot, and shoot from there.
  fresh();{const men=Array.from({length:8},(_,i)=>put('husk',-28+i*8,-135));for(let i=0;i<40*60&&V0().length;i++){step();if(i%30===0)for(const h of V0())h.hp=Math.max(h.hp,.02)}
    ok('eight archers left alone hit somebody',S.st<100,S.st);ok('and stay out of the houses',men.filter(h=>h.st!=='dead'&&h.p.distanceTo(G.STATION)<18).length<3,men.map(h=>[h.p.x|0,h.p.z|0]))}
  // Two packs do not all run after the same person.
  fresh();{const men=Array.from({length:6},(_,i)=>put('knife',-6+i*3,-82));let most=0;for(let i=0;i<600;i++){step();for(const g of husks.G)if(!g.tower)g.hp=0,g.st==='dead'||husks.kill(g,V());for(const h of V0())h.hp=3;most=Math.max(most,new Set(men.map(h=>h.foe).filter(Boolean)).size)}
    ok('knife runners spread over several people',most>2,most)}
  fresh();const k=put('knife',-10,-150),n=put('husk',0,-150);let vk=0,vn=0;for(let i=0;i<300;i++){step();vk=Math.max(vk,k.v);vn=Math.max(vn,n.v)}
  ok('a knife runner is much faster and has half the life',vk>5.5&&vk>vn*1.4&&k.maxHP===.5,[vk,vn]);
  fresh();const r=put('knife',0,-193);step(150);const wet=r.v;ok('the river slows whoever wades',wet<5.2,wet);
  fresh();G.piles.forEach((p,i)=>{
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw),men=[9,15,22].map(d=>{const h=put('husk',p.p.x+s*d,p.p.z+c*d);Object.assign(h,{st:'cover',wait:99,fire:99,tgt:h.p.clone()});return h}),o=p.p.clone().add(V(0,5,0));
    G.loose(o,V(0,-1,0),70,{who:'p',x:true,o:o.clone()});step(420);ok('logs '+(i+1)+' roll and kill below',p.loose&&men.filter(h=>h.st==='dead').length>1,men.map(h=>h.st));men.forEach(h=>{h.gone=1})});
  // From every crag most of the field can be seen, and you stand on its top.
  for(const i of[0,1,2]){G.takeMound(i);step(30);const eye=V(S.p.x,S.p.y+1.66,S.p.z);let see=0,all=0;
    for(let x=-36;x<=36;x+=12)for(let z=-180;z<=-90;z+=15){all++;const to=V(x,G.height(x,z)+1.2,z).sub(eye),far=to.length(),hit=G.trace(eye.clone(),to.normalize(),far-1,'p');if(!hit)see++}
    ok('crag '+(i+1)+' overlooks the field',S.mound&&Math.abs(S.p.y-G.height(S.p.x,S.p.z))<.1&&S.p.y>10&&see/all>.6,[+S.p.y.toFixed(1),+(see/all).toFixed(2)])}
  G.takeLedge();return out
});

const {ORIGINS}=await import('../src/routes.ts'),{GOAT}=await import('../src/place.ts');
await Promise.all(places.map(async place=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
  try{
    const [one,two]=await Promise.all([open(browser,place),open(browser,place)]),[a,b]=await Promise.all([battle(one.page,seconds),battle(two.page,Math.min(120,seconds))]);
    const parted=b.marks.findIndex((m,i)=>m!==a.marks[i]);
    report(place,'the same dice give the same battle',parted<0,parted<0?'':[a.marks[parted],b.marks[parted]]);
    for(const what of ['not a number','off the ground','inside something solid','Roman inside something solid','stuck for 9 s','engines overlap'])report(place,'nobody '+what,!a.odd[what],a.odd[what]);
    report(place,'at most 100 raiders at once',a.peak<=100,a.peak);
    const late=await crews(two.page);report(place,'every foundation gets its crew',!late.length,late);
    const grown=await two.page.evaluate(()=>{
      const reach=(o: {x:number;z:number;r:number;hx?:number;hz?:number;ry?:number},x: number,z: number,r: number)=>{const dx=x-o.x,dz=z-o.z;if(!o.hx)return o.r+r-Math.hypot(dx,dz);const c=Math.cos(o.ry||0),s=Math.sin(o.ry||0),a=Math.abs(dx*c-dz*s)-o.hx,b=Math.abs(dx*s+dz*c)-o.hz!;return r-(a>0&&b>0?Math.hypot(a,b):Math.max(a,b))};
      const made=G.SOLIDS.filter(o=>!o.rock&&!o.pad);return G.SOLIDS.filter(o=>o.rock).flatMap(q=>made.filter(o=>reach(o,q.x,q.z,q.r*.75)>.05).map(o=>[+q.x.toFixed(1),+q.z.toFixed(1),+q.r.toFixed(2),+o.x.toFixed(1),+o.z.toFixed(1),+(o.hx||o.r).toFixed(2)]))});
    report(place,'no boulder grows out of anything built',!grown.length,grown);
    const rock=await clutter(two.page,Object.values(ORIGINS).flatMap(([p,q])=>[[...p,4],[...q,3]]).concat(place==='desert'?[]:Array.from({length:12},(_,i)=>[140-78*i/11,-262+48*i/11,1.2])).concat(place==='desert'?[]:GOAT.flatMap(([x,z],i)=>i?[.25,.5,.75,1].map(t=>[GOAT[i-1][0]+(x-GOAT[i-1][0])*t,GOAT[i-1][1]+(z-GOAT[i-1][1])*t,1]):[])));report(place,'no rock where raiders gather or climb',!rock.length,rock);
    if(place==='mountain-gates')report(place,'no engine shows up in the battle',!a.engines,a.engines);
    if(place==='mountain-gates')for(const [name,ok,info] of await village(two.page))report(place,name,ok,info);
    const errors=[...one.errors,...two.errors];report(place,'no errors in the console',!errors.length,errors.slice(0,3));
    console.log(`     ${place}: ended at ${a.end[0]} s with ${a.end[2]}% left, at most ${a.peak} raiders`)
  }finally{await browser.close()}
}));
console.log(failed?failed+' failed':'All passed.');process.exitCode=failed?1:0;
