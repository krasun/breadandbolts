import {chromium} from 'playwright-core';import fs from 'node:fs';import {script as page_} from './script.ts';
// node render.ts <draft|full> <game.html> <output folder> <shot>...
const [mode,game,to,...names]=process.argv.slice(2),draft=mode==='draft',BEAT=.692,here=new URL('./',import.meta.url).pathname;
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const page=async()=>{const p=await b.newPage({...names[0]==='clip'?{viewport:{width:1200,height:630},deviceScaleFactor:1.6}:{viewport:{width:1280,height:720},deviceScaleFactor:1.5}});p.on('pageerror',e=>{console.log('ERR',e.stack!.slice(0,500));process.exitCode=1});p.on('console',m=>/^check /.test(m.text())&&console.log(m.text()));
 await p.addInitScript(()=>{window.BEAT=.692;let s=1234567;window.reseed=()=>{s=1234567};Math.random=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}});
 await p.addInitScript(m=>{window.MORE=m},+(process.env.MORE??0));
 await p.goto('file://'+game+'#test');await p.waitForFunction(()=>window.G,null,{timeout:90000});await p.addScriptTag({content:page_('eagle')});await p.addScriptTag({content:page_('shots')});await p.waitForSelector('#load',{state:'detached'});await p.waitForTimeout(1200);return p};
try{for(const n of names){const p=await page();
 const [b0,b1]=await p.evaluate(n=>{reseed();FILM();startShot(n);return D[n].b},n);
 const f0=Math.round(b0*BEAT*60),f1=n==='map'?+process.env.LEAD!:n==='end'?f0+129:Math.round(b1*BEAT*60),N=f1-f0,dir=to+'/'+n;
 fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});const cdp=await p.context().newCDPSession(p);
 const P=n==='map'?18:N>200?12:6,pick=new Set(Array.from({length:P},(_,k)=>Math.min(N-1,Math.round((k+.15)*N/(P-.7)))));let j=0;
 for(let i=0;i<N;i++){const d=!draft||pick.has(i);await p.evaluate(d=>nextFrame(d),d?(draft?2:1):0);
  if(d){const shot=await p.screenshot({type:'jpeg',quality:draft?80:95});fs.writeFileSync(`${dir}/${String(draft&&n!=='map'?j++:f0+i).padStart(4,'0')}.jpg`,shot)}}
 fs.writeFileSync(dir+'/ev.json',JSON.stringify(await p.evaluate(()=>EV)));console.log(n,N,await p.evaluate(()=>G.R.getContext().getError()));await p.close()}}finally{await b.close()}
