// Run after npm run build. Times the opening on the web build. Requires local Chrome with WebGL 2.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {gzipSync} from 'node:zlib';
import type {AddressInfo} from 'node:net';
// Every step of the loading bar: its label, how far, and when.
type Mark=[label: string,value: number,time: number];
declare const window: Window & typeof globalThis & {marks?: Mark[]};

const root=new URL('../dist',import.meta.url).pathname;
const types={html:'text/html',js:'text/javascript',jpg:'image/jpeg',webp:'image/webp',woff2:'font/woff2',m4a:'audio/mp4'};
const server=http.createServer((q,r)=>{
  const path=new URL(q.url!,'http://x').pathname,ext=path.split('.').pop();
  // As the Worker does it, and with the site's caching.
  const packed=path.startsWith('/br/'),zip=!packed&&(ext==='html'||ext==='js');
  let data;try{data=fs.readFileSync(root+(packed?path.replace('/br/','/assets/')+'.br':path))}catch{r.writeHead(404);return r.end()}
  if(ext==='html')data=Buffer.from(data.toString().replace('progress=value;','progress=value;(window.marks||=[]).push([label||"",value,performance.now()|0]);'));
  r.writeHead(200,{'content-type':(types as Record<string,string>)[ext!],'access-control-allow-origin':'*','cache-control':ext==='html'?'no-cache':'public, max-age=31536000, immutable',...packed&&{'content-encoding':'br'},...zip&&{'content-encoding':'gzip'}});
  r.end(zip?gzipSync(data):data)
}).listen(0);
await new Promise(r=>server.once('listening',r));
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-shader-disk-cache']});
try{
  for(const [name,mbps,latency,cpu] of [['local',0,0,1],['10 Mbps, 4x slower CPU',10,60,4],['1.6 Mbps',1.6,150,1]] as [string,number,number,number][]){
    const page=await browser.newPage({viewport:{width:1280,height:720}}),errors: string[]=[];
    let faces=false;
    page.on('requestfinished',r=>{if(r.url().endsWith('FACES.webp'))faces=true});
    page.on('pageerror',e=>errors.push(e.message));
    const cdp=await page.context().newCDPSession(page);
    if(mbps){await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency,downloadThroughput:mbps*125000,uploadThroughput:mbps*125000})}
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});
    await page.goto('http://localhost:'+(server.address() as AddressInfo).port+'/index.html',{waitUntil:'commit'});
    await page.waitForFunction(()=>document.querySelector('#load.go')||window.marks&&!document.getElementById('load'),null,{timeout:120000,polling:20});
    const early=!faces,marks: Mark[]=await page.evaluate(()=>window.marks!);
    console.log(name,'- playable at',marks.at(-1)![2],'ms');
    if(process.argv.includes('-v'))console.log(marks.map(m=>m[2]+' '+m[1].toFixed(2)+' '+m[0]).join('\n'));
    // The faces are the largest texture, so a slow connection must not wait for them.
    if(mbps&&mbps<2)assert.ok(early,'the opening should not wait for the faces');
    await page.waitForFunction(()=>[...document.querySelectorAll('.mate canvas')].every(c=>c.getContext('2d')!.getImageData(48,48,1,1).data[3]),null,{timeout:30000});
    assert.deepEqual(errors,[]);
    await page.close()
  }
}finally{await browser.close();server.close()}
