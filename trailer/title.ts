import {chromium} from 'playwright-core';import fs from 'node:fs';
// The closing title, in the game's own font. The name comes from the game.
const R=new URL('../src/',import.meta.url).pathname,[out]=process.argv.slice(2);const name=fs.readFileSync(R+'index.html','utf8').match(/<title>([^<]+)/)![1];
const f=fs.readFileSync(R+'fonts/Rakkas.woff2').toString('base64');
const b=await chromium.launch({channel:'chrome',headless:true});const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.setContent(`<style>@font-face{font-family:Rakkas;src:url(data:font/woff2;base64,${f})}body{margin:0;height:1080px;display:grid;place-content:center;justify-items:center;font:168px/1 Rakkas;color:#ffe3a8;text-shadow:0 4px 22px #000b,0 2px 4px #0009}svg{margin-top:26px;filter:drop-shadow(0 2px 5px #0009)}</style><div>${name}</div><svg width="720" height="22" fill="#ffe3a8"><path d="M0 10h335v2H0zM385 10h335v2H385zM360 0l9 11-9 11-9-11z"/></svg>`);
await p.evaluate(()=>document.fonts.load('168px Rakkas'));if(!await p.evaluate(()=>document.fonts.check('168px Rakkas')))throw 1;await p.screenshot({path:out,omitBackground:true});await b.close()
