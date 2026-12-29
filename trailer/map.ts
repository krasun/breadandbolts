// Lays the map and the captions over the filmed opening.  node map.ts <folder with the frames> <output folder> <first picture of the film>
import {chromium} from 'playwright-core';import fs from 'node:fs';import {script as page_} from './script.ts';
const here=new URL('./',import.meta.url).pathname,[from,out,first]=process.argv.slice(2);
const {words}=JSON.parse(fs.readFileSync(here+'sound/story.json','utf8')),font=(n: string,f: string)=>`@font-face{font-family:"${n}";font-weight:100 900;src:url(data:font/woff2;base64,${fs.readFileSync(here+'../src/fonts/'+f).toString('base64')})}`;
const files=fs.readdirSync(from).filter(f=>f.endsWith('.jpg')).sort(),N=files.length?1+parseInt(files.at(-1)!):0,pic=(f: string)=>'data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64');
fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({channel:'chrome',headless:true});
const page=`<style>${font('Rakkas','Rakkas.woff2')}${font('Sofia Sans Condensed','SofiaSansCondensed.woff2')}
body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#121a25}img,#shade{position:absolute;inset:0;width:1920px;height:1080px}
#shade{background:radial-gradient(ellipse at 50% 45%,#121a2580,#121a25a0 55%,#121a25c8)}
#way{position:absolute;left:49%;top:43%;width:1480px;overflow:visible}#way text{font:400 32px Rakkas;fill:#fffaf0;text-anchor:middle}
#say p{position:absolute;left:50%;bottom:158px;margin:0;white-space:nowrap;font:800 78px/1 "Sofia Sans Condensed";letter-spacing:.5px;filter:drop-shadow(0 3px 3px #000c) drop-shadow(0 0 16px #000a)}
/* the spoken part of each word is gold, the rest still pale */
#say span{display:inline-block;color:transparent;background:linear-gradient(90deg,#ffb52e calc(var(--u) - 5%),#fff7e6 calc(var(--u) + 5%));-webkit-background-clip:text;background-clip:text;padding:.1em .04em;margin:-.1em 0}</style>
<img id="bg"><div id="shade"></div>${fs.readFileSync(here+'../src/way-home.svg','utf8')}<div id="say"></div><img id="next" style="opacity:0">`;
try{await Promise.all([0,1,2,3].map(async k=>{const p=await b.newPage({viewport:{width:1920,height:1080}});p.on('pageerror',e=>{console.log('ERR',e.stack!.slice(0,500));process.exitCode=1});
 await p.setContent(page);await p.addScriptTag({content:`window.WORDS=${JSON.stringify(words)}`});await p.evaluate(()=>Promise.all([document.fonts.load('40px Rakkas'),document.fonts.load('800 40px "Sofia Sans Condensed"')]));await p.addScriptTag({content:page_('map')});
 await p.evaluate(s=>{const n=document.querySelector('#next') as HTMLImageElement;n.src=s;return n.decode()},pic(first));
 for(let j=k;j<files.length;j+=4){const i=parseInt(files[j]);await p.evaluate(async([s,t,l]: [string,number,number])=>{const e=document.querySelector('#bg') as HTMLImageElement;e.src=s;await e.decode();document.querySelector('#next').style.opacity=String(Math.min(1,Math.max(0,(t-l+.45)/.43)));paint(t)},[pic(`${from}/${files[j]}`),i/60,N/60] as [string,number,number]);
  await p.screenshot({path:`${out}/${files[j]}`,type:'jpeg',quality:95})}}));console.log('map',files.length)}finally{await b.close()}
