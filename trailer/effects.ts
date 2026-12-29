// Plays the logged game sounds through page/synth.ts, a copy of the game's own synthesiser, offline.
import {chromium} from 'playwright-core';import fs from 'node:fs';import {script} from './script.ts';
const [from,out]=process.argv.slice(2);const B=.692,ev=[],skip=new Set(['road','hold','loose','ow','ugh','tick','hurt']);
for(const n of fs.readdirSync(from))ev.push(...(JSON.parse(fs.readFileSync(`${from}/${n}/ev.json`,'utf8')) as Heard[]).filter(e=>!skip.has(e.n)&&e.t>=0&&!(e.n==='step'&&e.t<8)));
const add=(b: number,n: string,g: number,pan=0,d=2)=>ev.push({t:b*B,n,o:{g,pan,d}});
const k=(x: number)=>x*.26772/B;add(k(42),'thud',.9);add(k(64),'thud',1.2);add(k(74.2),'boom',.6);add(k(101.7),'boom',.6);
const all=ev.filter(e=>e.t<29.6).sort((a,b)=>a.t-b.t).map(e=>({...e,o:{...e.o,d:Math.min(e.o?.d??0,16)}}));
const c: Record<string,number>={};all.forEach(e=>c[e.n]=(c[e.n]||0)+1);console.log(JSON.stringify(c));
let src=script('synth').replace(/^import .*$/gm,'').replaceAll('export ','');
const swap=(a: string,b: string)=>{if(!src.includes(a))throw Error('missing '+a);src=src.replace(a,b)};
swap("new AudioContext({latencyHint:'balanced'})",'new OfflineAudioContext(2,30*44100,44100)');swap('loadVoices(A)}','}');swap("||A.state!=='running')return;",')return;');swap('if(playing>23&&d>30)return;','');swap('const t=A.currentTime;if(t-last[n]<.025)','const t=NOW;if(t-last[n]<.045)');
src='const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),voices="";let NOW=0;'+src+';window.go=async ev=>{initAudio();for(const e of ev){NOW=e.t;play(e.n,e.o)}const b=await A.startRendering();return[b.getChannelData(0),b.getChannelData(1)]}';
const b=await chromium.launch({channel:'chrome',headless:true});try{const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));await p.addScriptTag({content:src});await p.evaluate(async e=>{window.s=await go(e)},all);
const f=fs.openSync(out,'w');for(let j=0;j<30;j+=3)fs.writeSync(f,Buffer.from(await p.evaluate((j: number)=>{const [l,r]=s,a=new Float32Array(6*44100);for(let i=0;i<a.length/2;i++){a[i*2]=l[j*44100+i];a[i*2+1]=r[j*44100+i]}const u=new Uint8Array(a.buffer);let q='';for(let i=0;i<u.length;i+=16384)q+=String.fromCharCode(...u.subarray(i,i+16384));return btoa(q)},j),'base64'))}finally{await b.close()}
