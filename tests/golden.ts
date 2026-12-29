// Proves that a new build plays and looks the same as an old one. Run it alone, with local Chrome.
// node tests/golden.ts OLD.html [NEW.html] [--save DIR] [--short]
// The same seeded battle runs in both. It compares the built world, the exact state of the battle
// every ten seconds and the finished frames. With one file it runs that file twice, to show the noise.
import {chromium,type Browser,type Page} from 'playwright-core';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

interface Shot{name:string;png:string}
interface Run{world:Record<string,string>;state:{at:number;hash:string;brief:string;parts:Record<string,string>}[];shots:Shot[];errors:string[];calls:number[];ms:number}
declare const window: Window & typeof globalThis & {clock:number|null;dice:(seed:number)=>void};

const args=process.argv.slice(2),at=args.indexOf('--save'),save=at<0?'':args.splice(at,2)[1],short=args.includes('--short');
const files=args.filter(a=>!a.startsWith('--')).map(f=>/^\w+:\/\//.test(f)?f:pathToFileURL(f).href);
if(!files.length)files.push(new URL('../bread-and-bolts.html',import.meta.url).href);
if(files.length<2)files.push(files[0]);
// A pixel counts as changed past this difference in any channel, of 255.
// Two runs of one build differ by up to 0.0003% loud pixels and a mean of 0.0005. The limits are ten times that.
const LOUD=8,LIMITS={loud:0.00003,mean:0.005};

async function run(browser: Browser,file: string): Promise<Run>{
  const began=performance.now(),page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  // Dice and clock belong to the harness, so nothing depends on how fast the machine is.
  await page.addInitScript(()=>{
    let s=12345;Math.random=()=>(s=(s*48271)%2147483647)/2147483647;window.dice=n=>{s=n};
    const real=performance.now.bind(performance);window.clock=null;performance.now=()=>window.clock??real();
  });
  await page.goto(file+'#test-full');await page.waitForFunction(()=>window.G,null,{timeout:60000});
  await page.waitForSelector('#load',{state:'detached'});
  await page.evaluate(()=>{G.begin();G.S.manual=1;G.god(true);window.clock=1e6});
  // The faces, the cliffs and the feathers arrive after the start. The portraits use the faces.
  await page.waitForFunction(()=>{G.team.step(G.husks.G,0);return [...document.querySelectorAll('.mate canvas')].every(c=>c.getContext('2d')!.getImageData(48,48,1,1).data[3])},null,{timeout:30000});
  // Then the frame must stay the same for a while before it counts.
  await page.evaluate(async()=>{
    let last='',calm=0;
    for(let i=0;i<60&&calm<4;i++){window.clock!+=100;G.draw();window.clock!+=100;G.draw();const now=G.R.domElement.toDataURL();calm=now===last?calm+1:0;last=now;await new Promise(r=>setTimeout(r,150))}
  });
  const out=await page.evaluate(short=>{
    const {S,V,assault}=G,bits=new Float64Array(1),words=new Uint32Array(bits.buffer);
    // FNV-1a over whole words. Exact: one different last digit gives another hash.
    let h=0;const start=()=>{h=0x811c9dc5},word=(w: number)=>{h=Math.imul(h^w,16777619);h^=h>>>15},num=(n: number)=>{bits[0]=n;word(words[0]);word(words[1])},hex=()=>(h>>>0).toString(16).padStart(8,'0');
    const text=(t: string)=>{for(let i=0;i<t.length;i++)word(t.charCodeAt(i))};
    const plain=(o: object)=>{const p=Object.getPrototypeOf(o);return p===Object.prototype||p===null};
    // Numbers, flags, texts, points and lists of them. Links to other people or models are skipped.
    const put=(v: unknown,deep: number)=>{
      if(typeof v==='number')num(v);else if(typeof v==='boolean')word(v?1:2);else if(typeof v==='string')text(v);else if(v==null)word(3);
      else if(Array.isArray(v)||ArrayBuffer.isView(v)){if(deep)for(const e of v as unknown as unknown[])put(e,deep-1)}
      else if((v as {isVector3?:boolean}).isVector3){const p=v as {x:number;y:number;z:number};num(p.x);num(p.y);num(p.z)}
      else if(plain(v as object)&&deep)own(v as object,deep-1);
    };
    const own=(o: object,deep=1)=>{for(const k of Object.keys(o).sort()){const v=(o as Record<string,unknown>)[k];if(typeof v==='function'||k==='foe'||k==='tgt'||k==='ac'||k==='sel'||k==='dirty'||k==='manual')continue;text(k);put(v,deep)}};
    const part=(f: ()=>void)=>{start();f();return hex()};
    const world: Record<string,string>={};let n=0;
    const list=(a: ArrayLike<number>&ArrayBufferView)=>{const w=a.byteLength>>2;if(a.byteOffset%4===0){const u=new Uint32Array(a.buffer,a.byteOffset,w);for(let i=0;i<w;i++)word(u[i])}for(let i=w*4/(a.byteLength/a.length)|0;i<a.length;i++)num(a[i])};
    G.scene.updateMatrixWorld();
    G.scene.traverse(o=>{
      const m=o as import('three').InstancedMesh;if(!m.geometry)return;
      world[n+++' '+m.type+' '+(m.material as import('three').Material).type]=part(()=>{
        const g=m.geometry;for(const k of Object.keys(g.attributes).sort()){text(k);list(g.attributes[k].array as Float32Array)}
        if(g.index)list(g.index.array as Uint32Array);if(m.instanceMatrix)list(m.instanceMatrix.array as Float32Array);m.matrixWorld.elements.forEach(num);num(+m.castShadow+2*+m.receiveShadow+4*+m.frustumCulled)});
    });
    world.solids=part(()=>G.SOLIDS.forEach(o=>own(o,0)));
    world.ground=part(()=>{for(let x=-300;x<=300;x+=7)for(let z=-450;z<=60;z+=7)num(G.height(x,z))});
    // three.js draws its ids from the same dice, also for textures that arrive late, so start afresh here.
    window.dice(12345);window.clock=2e6;
    const state: Run['state']=[],shots: Shot[]=[],calls: number[]=[];
    const check=(i: number)=>{
      const parts={self:part(()=>own(S)),raiders:part(()=>G.husks.L.forEach(h=>own(h,2))),romans:part(()=>[...G.allies,...G.husks.G].forEach(h=>own(h,2))),
        bolts:part(()=>[...G.arrows,...G.stuck].forEach(a=>own(a))),towers:part(()=>G.towers.forEach(t=>own(t,0))),engines:part(()=>assault.engines.forEach(e=>own(e))),effects:part(()=>{num(G.fx.l.length);G.fx.l.forEach(p=>own(p,1))}),camera:part(()=>{G.cam.matrixWorld.elements.forEach(num);G.cam.projectionMatrix.elements.forEach(num)}),
        page:part(()=>text(document.getElementById('hud').innerText))};
      state.push({at:i/60,hash:part(()=>Object.values(parts).forEach(text)),brief:`alive ${G.alive()} kills ${S.kills} shots ${S.shots} towers ${G.towers.length} wave ${S.wave} caravan ${S.st}`,parts})
    };
    // Two draws a frame apart, so motion blur has a past.
    const shoot=(name: string)=>{G.draw();window.clock!+=1000/60;G.step(1/60);G.draw();shots.push({name,png:G.R.domElement.toDataURL('image/png')});calls.push(G.R.info.render.calls)};
    let replay=0,flew=0;
    const end=short?60*60:299*60;
    for(let i=0;i<end&&!S.over;i++){
      if(i%600===0)check(i);
      S.st=100;
      if(i%480===0&&S.phase==='war'){const p=G.pads.find(p=>!p.tw&&!(p.ready!>S.t));if(p)G.tryBuild(p)}
      for(const m of assault.engines)if(m.type==='ram'&&m.p.z>-90)for(const h of m.crew)G.killHusk(h,V(),'body','g');
      if(S.view==='archer'&&i%110===0&&S.shots<100){
        // Every other shot goes at someone, so there are hits, falls and bolt cameras too.
        const t=G.husks.L.find(h=>h.st!=='dead'&&!h.gone&&h.p.z>-150);
        if(t&&i%220===0){const o=G.cam.position,p=t.pts[2],d=p.distanceTo(o)/G.SPEED,dx=p.x-o.x,dz=p.z-o.z;S.yaw=Math.atan2(-dx,-dz);S.pitch=Math.atan2(p.y-o.y+4.9*d*d,Math.hypot(dx,dz))}
        else{S.pitch=-.08-.1*(i%7)/7;S.yaw=.3*Math.sin(i)}
        G.press()
      }
      window.clock!+=1000/60;G.step(1/60);
      if(i===5)shoot('opening');
      if(i%2700===2699)shoot('battle '+(i/60|0)+' s');
      if(S.ac&&++flew===12&&replay<3)shoot('bolt camera '+ ++replay);
      if(!S.ac)flew=0;
      if(i===3000){G.view('cmd')}
      if(i===3060){shoot('towers');G.view('archer')}
    }
    if(!short){shoot('end');check(end)}
    return {world,state,shots,calls};
  },short);
  await page.close();
  return {...out,errors,ms:Math.round(performance.now()-began)};
}
// Chrome decodes and subtracts the pictures, so no image library is needed.
const compare=(page: Page,a: string,b: string)=>page.evaluate(async([a,b,LOUD])=>{
  const read=async(u: string)=>{const i=new Image;i.src=u;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d')!;x.drawImage(i,0,0);return x.getImageData(0,0,c.width,c.height)};
  const p=await read(a as string),q=await read(b as string);if(p.width!==q.width||p.height!==q.height)return {any:1,loud:1,mean:255,max:255,diff:''};
  let any=0,loud=0,sum=0,max=0;const n=p.width*p.height;
  for(let i=0;i<n*4;i+=4){const d=Math.max(Math.abs(p.data[i]-q.data[i]),Math.abs(p.data[i+1]-q.data[i+1]),Math.abs(p.data[i+2]-q.data[i+2]));sum+=d;if(d)any++;if(d>(LOUD as number))loud++;if(d>max)max=d;p.data[i]=p.data[i+1]=p.data[i+2]=Math.min(255,d*16);p.data[i+3]=255}
  const c=document.createElement('canvas');c.width=p.width;c.height=p.height;c.getContext('2d')!.putImageData(p,0,0);
  return {any:any/n,loud:loud/n,mean:sum/n,max,diff:any?c.toDataURL():''}
},[a,b,LOUD] as (string|number)[]);

const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-shader-disk-cache']});
let bad=0;const fail=(...m: unknown[])=>{bad++;console.log('DIFFERENT',...m)};
try{
  const [a,b]=[await run(browser,files[0]),await run(browser,files[1])];
  console.log('ran',a.ms,'and',b.ms,'ms');
  for(const r of [a,b])if(r.errors.length)fail('errors',r.errors);
  const world=[...new Set([...Object.keys(a.world),...Object.keys(b.world)])].filter(k=>a.world[k]!==b.world[k]);
  if(world.length)fail('world:',world.length,'of',Object.keys(a.world).length,'parts:',world.slice(0,8).join(', '));else console.log('same world,',Object.keys(a.world).length,'parts');
  const first=a.state.findIndex((s,i)=>s.hash!==b.state[i]?.hash);
  if(first<0&&a.state.length===b.state.length)console.log('same battle at',a.state.length,'checkpoints. Last:',a.state.at(-1)!.at+' s,',a.state.at(-1)!.brief,a.state.at(-1)!.hash);
  else{const p=a.state[first],q=b.state[first];fail('battle from',p?.at,'s in',Object.keys(p?.parts||{}).filter(k=>p.parts[k]!==q?.parts[k]).join(', '),'\n  old',p?.brief,'\n  new',q?.brief)}
  const page=await browser.newPage();if(save)fs.mkdirSync(save,{recursive:true});
  const put=(name: string,url: string)=>fs.writeFileSync(save+'/'+name+'.png',Buffer.from(url.split(',')[1],'base64'));
  for(const [i,s] of a.shots.entries()){
    const t=b.shots.find(t=>t.name===s.name);if(!t){fail('missing picture',s.name);continue}
    const d=await compare(page,s.png,t.png),line=`${s.name.padEnd(15)} changed ${(100*d.any).toFixed(3)}%, visibly ${(100*d.loud).toFixed(4)}%, mean ${d.mean.toFixed(4)}, max ${d.max}, draw calls ${a.calls[i]} ${b.calls[b.shots.indexOf(t)]}`;
    if(d.loud>LIMITS.loud||d.mean>LIMITS.mean)fail(line);else console.log('same picture',line);
    if(save){put(s.name+' old',s.png);put(s.name+' new',t.png);if(d.diff)put(s.name+' diff',d.diff)}
  }
}finally{await browser.close()}
console.log(bad?bad+' differences':'The builds play and look the same.');
process.exitCode=bad?1:0;
