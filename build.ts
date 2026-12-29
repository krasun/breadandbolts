import {build} from 'esbuild';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

type Data=string|Buffer;

const result=await build({entryPoints:['src/main.ts'],bundle:true,loader:{'.m4a':'dataurl','.svg':'text'},minify:true,format:'iife',write:false,target:'es2022',tsconfigRaw:{},legalComments:'none'});
const template=fs.readFileSync('src/index.html','utf8').replace('/*TOUCH*/',fs.readFileSync('src/touch.css','utf8'));
const read=(name: string)=>fs.readFileSync('src/'+name);
const inline=(name: string,type: string)=>'data:'+type+';base64,'+read(name).toString('base64');
// The eagle's feathers need a transparent ground.
const photo=(k: string)=>'tex/'+k+(k==='QUILL'?'.webp':'.jpg');
const music='epic-middle-eastern-percussion.m4a';
const opening='shots/opening.webp';
const wagon='tex/caravan.webp';
const code=result.outputFiles[0].text.replaceAll('</script','<\\/script');
const body=read('tex/BODY.bin').toString('base64');
const bundle=template.split('<!--game-->')[1]
  .replace('{{BODY}}',()=>body).replace('/*BUNDLE*/',()=>code);
const shell=template.replace(/<!--game-->[\s\S]*?<!--game-->/,'{{GAME}}');
const fonts=(url: (path: string)=>string)=>shell.replace(/\{\{F:([\w-]+)\}\}/g,(_,k)=>url('fonts/'+k+'.woff2'));
function write(path: string,data: Data){
  fs.writeFileSync(path,data);
  console.log(path,Buffer.byteLength(data),'bytes');
}
write('bread-and-bolts.html',fonts(n=>inline(n,'font/woff2')).replace('{{SHARE}}','').replace('{{ICON}}',inline('share/icon.svg','image/svg+xml')).replace('{{OPEN}}',inline(opening,'image/webp')).replace('{{WAGON}}',inline(wagon,'image/webp'))
  .replace('{{GAME}}',()=>'<script>'+bundle.replace(/\{\{T:(\w+)\}\}/g,(_,k)=>inline(photo(k),'image/'+(photo(k).endsWith('webp')?'webp':'jpeg')))+'</script>'
    +'<script>document.getElementById("soundtrack").src="'+inline(music,'audio/mp4')+'"</script>')
  .replace('{{AUDIO}}','preload="metadata"'));

// Only the network build needs separate, cacheable assets.
fs.mkdirSync('dist/assets',{recursive:true});
const used=new Set<string>();
function asset(name: string,data: Data){
  const hash=createHash('sha256').update(data).digest('hex').slice(0,16);
  const file=hash+'-'+name.split('/').pop();
  used.add(file);
  write('dist/assets/'+file,data);
  return 'assets/'+file;
}
const images: string[]=[],late=['R','RN','FACES','QUILL'];
const spoken=inline('voices.m4a','application/octet-stream');
if(!bundle.includes(spoken))throw new Error('voices are not embedded as expected');
const game=asset('game.js',bundle.replace(spoken,asset('voices.m4a',read('voices.m4a'))).replace(/\{\{T:(\w+)\}\}/g,(_,k)=>{
  const name=photo(k),url=asset(name,read(name));
  // Late textures start once the opening ones are in, so they never compete for bandwidth.
  if(!late.includes(k))images.push(url);
  return url;
}));
const hints=images.map(url=>'<link rel="preload" as="image" crossorigin="anonymous" href="'+url+'" onload="showProgress(.15*++fetched/'+images.length+')">').join('');
// Link previews need absolute addresses. The hashed image name makes sites fetch a new picture.
const SITE='https://breadandbolts.dmytrokrasun.com/',ABOUT='Defend a stranded Roman salt caravan with your arbalest until dawn. Play free in your browser.';
const picture=SITE+asset('share/og.jpg',read('share/og.jpg'));
// The clip starts on the exact picture above. Its plain address also serves other sites, and the tag in the query makes them fetch a new one.
const clip=SITE+'og.mp4?v='+createHash('sha256').update(read('share/og.mp4')).digest('hex').slice(0,8);
const share='<link rel="canonical" href="'+SITE+'"><meta name="description" content="'+ABOUT+'">'
  +Object.entries({'og:type':'website','og:site_name':'Bread and Bolts','og:title':'Bread and Bolts','og:description':ABOUT,'og:url':SITE,'og:image':picture,'og:image:type':'image/jpeg','og:image:width':1200,'og:image:height':630,'og:image:alt':'Shooting an arbalest from the ledge: an oil jar bursts among raiders between the watchtowers in a red desert canyon',
    'og:video':clip,'og:video:secure_url':clip,'og:video:type':'video/mp4','og:video:width':1920,'og:video:height':1008})
    .map(([k,v])=>'<meta property="'+k+'" content="'+v+'">').join('')
  +'<meta name="twitter:card" content="summary_large_image">'
  // Safari and phone home screens want a picture instead of the SVG.
  +'<link rel="apple-touch-icon" href="'+asset('share/icon.png',read('share/icon.png'))+'">';
// Page views go through src/worker/analytics.ts in the Worker. Async, so a slow answer never holds up the game.
const analytics='<script async fetchpriority="low" src="/static/files/pa.js" id="pianjs" data-hit-endpoint="/p/pv" data-event-endpoint="/p/e" data-session-endpoint="/p/s"></script>';
write('dist/trailer.mp4',read('share/trailer.mp4'));
for(const n of['og.mp4','og.jpg','og.gif'])write('dist/'+n,read('share/'+n));
write('dist/index.html',fonts(n=>asset(n,read(n))).replace('{{SHARE}}',share).replace('{{ICON}}',inline('share/icon.svg','image/svg+xml')).replace('{{OPEN}}',asset(opening,read(opening))).replace('{{WAGON}}',asset(wagon,read(wagon)))
  .replace('{{GAME}}',()=>'<script defer fetchpriority="high" src="'+game+'" onerror="loadFailure()"></script>'+hints+analytics)
  .replace('{{AUDIO}}','preload="none" data-src="'+asset(music,read(music))+'"'));
// Hashed files never change. The page is checked on every visit, so a deploy shows up at once.
// Accept-CH asks the browser for the system version, which the analytics cannot read from the user agent.
write('dist/_headers',`/
  Cache-Control: public, max-age=0, must-revalidate
  Accept-CH: Sec-CH-UA-Platform-Version
/index.html
  Cache-Control: public, max-age=0, must-revalidate
  Accept-CH: Sec-CH-UA-Platform-Version
/trailer.mp4
  Cache-Control: public, max-age=86400
/og.mp4
  Cache-Control: public, max-age=86400
/og.jpg
  Cache-Control: public, max-age=86400
/og.gif
  Cache-Control: public, max-age=86400
/assets/*
  Cache-Control: public, max-age=31536000, immutable
`);
for(const name of fs.readdirSync('dist/assets')){
  if(/^[a-f0-9]{16}-/.test(name)&&!used.has(name))fs.unlinkSync('dist/assets/'+name);
}
