import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {brotliCompressSync,constants} from 'node:zlib';
import {MISSION} from './src/place.ts';
import {TRAINED} from './src/game/rules.ts';

type Data=string|Buffer;

const options={bundle:true,loader:{'.m4a':'dataurl','.svg':'text'},minify:true,format:'iife',write:false,target:'es2022',tsconfigRaw:{},legalComments:'none'} as const;
const result=await build({...options,entryPoints:['src/start.ts'],define:{SHAPER:'false'}});
// The workers that shape the world draw nothing, so theirs is a much smaller three.js.
const world=await build({...options,entryPoints:['src/shaper.ts'],define:{SHAPER:'true'},plugins:[{name:'slim three',setup(b){b.onResolve({filter:/^three$/},()=>({path:path.resolve('src/three-shapes.ts')}))}}]});
const template=fs.readFileSync('src/index.html','utf8').replace('/*TOUCH*/',fs.readFileSync('src/touch.css','utf8'))
  .replace('{{MISSION}}',()=>JSON.stringify(MISSION)).replace('{{TRAINED}}',String(TRAINED));
const read=(name: string)=>fs.readFileSync('src/'+name);
const inline=(name: string,type: string)=>'data:'+type+';base64,'+read(name).toString('base64');
// The eagle's feathers need a transparent ground, and the two largest pictures shrink by a third. The rest are smaller as JPEG.
const photo=(k: string)=>'tex/'+k+(['QUILL','SKY','FACES'].includes(k)?'.webp':'.jpg');
// The music is not in git, see music.ts. Without it the game builds and plays silently.
const music='epic-middle-eastern-percussion.m4a',phoneMusic='percussion-phone.m4a';
const scored=[music,phoneMusic].every(n=>fs.existsSync('src/'+n));
if(!scored)console.warn('No music in src/, so this build has none. See Sound in README.md.');
const opening='shots/opening.webp',ledge='shots/ledge.webp';
const wagon='tex/caravan.webp';
// The other places: their own opening pictures, and a house and a ship in place of the wagon.
const gates='shots/gates.webp',pass='shots/gates-ledge.webp',shore='shots/ship-ledge.webp',hut='tex/village.webp',strait='shots/ship.webp',vessel='tex/ship.webp',scans={FIR:'tex/FIR.webp',CRAG:'tex/CRAG.jpg',TURF:'tex/TURF.jpg',BED:'tex/BED.jpg'};
const scan=(page: string,url: (name: string,type: string)=>string)=>Object.entries(scans).reduce((p,[k,name])=>p.replace('{{'+k+'}}',()=>url(name,name.endsWith('webp')?'image/webp':'image/jpeg')),page);
const views=(page: string,url: (name: string,type: string)=>string)=>Object.entries({ARENA:'shots/arena.webp',HOME:'shots/home.webp',OPEN:opening,LEDGE:ledge,WAGON:wagon,GATES:gates,PASS:pass,VILLAGE:hut,STRAIT:strait,SHORE:shore,SHIP:vessel})
  .reduce((p,[k,name])=>p.replace('{{'+k+'}}',()=>url(name,'image/webp')),page);
const shaper=world.outputFiles[0].text.replaceAll('</script','<\\/script');
const code=result.outputFiles[0].text.replaceAll('</script','<\\/script');
const body=read('tex/BODY.pack').toString('base64');
const bundle=template.split('<!--game-->')[1]
  .replace('{{BODY}}',()=>body).replace('/*BUNDLE*/',()=>code);
const shell=template.replace(/<!--game-->[\s\S]*?<!--game-->/,'{{GAME}}');
const fonts=(url: (path: string)=>string)=>shell.replace(/\{\{F:([\w-]+)\}\}/g,(_,k)=>url('fonts/'+k+'.woff2'));
function write(path: string,data: Data){
  fs.writeFileSync(path,data);
  console.log(path,Buffer.byteLength(data),'bytes');
}
write('bread-and-bolts.html',views(scan(fonts(n=>inline(n,'font/woff2')),inline),inline).replace('{{SHARE}}','').replace('{{CREW}}',()=>'<script type="text/plain" id="shaper">'+shaper+'</script><script>hireCrew(Promise.resolve(document.getElementById("shaper").textContent))</script>').replace('{{ICON}}',inline('share/icon.svg','image/svg+xml'))
  .replace('{{GAME}}',()=>'<script>'+bundle.replace(/\{\{T:(\w+)\}\}/g,(_,k)=>inline(photo(k),'image/'+(photo(k).endsWith('webp')?'webp':'jpeg')))+'</script>'
    +(scored?'<script>document.getElementById("soundtrack").src="'+inline(music,'audio/mp4')+'"</script>':''))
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
// The host compresses in a hurry. Brotli at its slowest is a sixth smaller. The Worker hands it out under /br/.
// It has no file there, so where there is no Worker the page falls back to the plain one.
function script(name: string,data: string){
  const url=asset(name,data),plain=Buffer.from(data);used.add(url.slice(7)+'.br');
  write('dist/'+url+'.br',brotliCompressSync(plain,{params:{[constants.BROTLI_PARAM_QUALITY]:11,[constants.BROTLI_PARAM_LGWIN]:22,[constants.BROTLI_PARAM_SIZE_HINT]:plain.length}}));
  return url;
}
const images: string[]=[],late=['R','RN','FACES','QUILL'];
const spoken=inline('voices.m4a','application/octet-stream');
if(!bundle.includes(spoken))throw new Error('voices are not embedded as expected');
const voices=asset('voices.m4a',read('voices.m4a'));
const game=script('game.js',bundle.replace(spoken,voices).replace(/\{\{T:(\w+)\}\}/g,(_,k)=>{
  const name=photo(k),url=asset(name,read(name));
  // Late textures start once the opening ones are in, so they never compete for bandwidth.
  if(!late.includes(k))images.push(url);
  return url;
}));
const hints=images.map(url=>'<link rel="preload" as="fetch" crossorigin="anonymous" href="'+url+'" onload="showProgress(.15*++fetched/'+images.length+')">').join('');
// Link previews need absolute addresses. The hashed image name makes sites fetch a new picture.
const SITE='https://breadandbolts.dmytrokrasun.com/',ABOUT='Defend a stranded Roman salt caravan with your arbalest until dawn. Play free in your browser.';
// Half the size, for phones. The ear cannot tell on a phone's speaker.
const quiet=scored?asset(phoneMusic,read(phoneMusic)):'';
const picture=SITE+asset('share/og.jpg',read('share/og.jpg'));
// The clip starts on the exact picture above. Its plain address also serves other sites, and the tag in the query makes them fetch a new one.
const clip=SITE+'og.mp4?v='+createHash('sha256').update(read('share/og.mp4')).digest('hex').slice(0,8);
const share='<link rel="canonical" href="'+SITE+'"><meta name="description" content="'+ABOUT+'">'
  +Object.entries({'og:type':'website','og:site_name':'Bread and Bolts','og:title':'Bread and Bolts','og:description':ABOUT,'og:url':SITE,'og:image':picture,'og:image:type':'image/jpeg','og:image:width':1200,'og:image:height':630,'og:image:alt':'Shooting an arbalest from the ledge: an oil jar bursts among raiders between the watchtowers in a red desert canyon',
    'og:video':clip,'og:video:secure_url':clip,'og:video:type':'video/mp4','og:video:width':1920,'og:video:height':1008})
    .map(([k,v])=>'<meta property="'+k+'" content="'+v+'">').join('')
  +'<meta name="twitter:card" content="summary_large_image">'
  // Safari and phone home screens want a picture instead of the SVG.
  +'<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'
  +'<link rel="apple-touch-icon" href="'+asset('share/icon.png',read('share/icon.png'))+'">';
// Page views go through src/worker/analytics.ts in the Worker. Async, so a slow answer never holds up the game.
const analytics='<script async fetchpriority="low" src="/static/files/pa.js" id="pianjs" data-hit-endpoint="/p/pv" data-event-endpoint="/p/e" data-session-endpoint="/p/s"></script>';
// The landscape trailer keeps its plain address, which other sites link to.
write('dist/trailer.mp4',read('share/trailer-landscape.mp4'));
for(const n of['preview.mp4','og.mp4','og.jpg','og.gif'])write('dist/'+n,read('share/'+n));
const icon=(name: string,size: number,purpose='any')=>({src:'/'+asset('share/'+name+'.png',read('share/'+name+'.png')),sizes:size+'x'+size,type:'image/png',purpose});
const manifest=asset('app.webmanifest',JSON.stringify({id:'/',name:'Bread and Bolts',short_name:'Bread & Bolts',description:ABOUT,start_url:'/',scope:'/',display:'fullscreen',orientation:'any',
  background_color:'#18212e',theme_color:'#0e1520',icons:[icon('icon-192',192),icon('icon-512',512),icon('icon-mask',512,'maskable')]}));
// The tightly packed copy first, then the plain one. Phones also get the service worker, once the opening is over.
const start=`<script>(()=>{const add=(tag,o)=>document.body.append(Object.assign(document.createElement(tag),o)),plain=${JSON.stringify(game)},
load=(src,onerror)=>add('script',{src,onerror,async:false,fetchPriority:'high'});
load(plain.replace('assets/','br/'),()=>load(plain,loadFailure));
if(!matchMedia('(pointer: coarse)').matches)return;
document.head.append(Object.assign(document.createElement('link'),{rel:'manifest',href:${JSON.stringify(manifest)}}));
if(navigator.serviceWorker&&!location.hash.includes('test'))setTimeout(()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}),12000)})()</script>`;
// Where the shaper and the scans of each place are, so the page can prepare a place ahead.
const web=(n: string)=>asset(n,read(n)),shaping=script('shaper.js',shaper);
const crew=`<script>SITE={version:${JSON.stringify(shaping.slice(7,23))},scans:${JSON.stringify({'':[],arena:[],home:[],'mountain-gates':Object.values(scans).map(web),ship:Object.values(scans).map(web)})},
async shaper(){const plain=${JSON.stringify(shaping)};for(const url of[plain.replace("assets/","br/"),plain]){const r=await fetch(url,{priority:"high"});if(r.ok)return r.text()}throw 0}};
hireCrew(SITE.shaper())</script>`;
write('dist/index.html',views(scan(fonts(web),web),web).replace('{{SHARE}}',share).replace('{{CREW}}',()=>crew).replace('{{ICON}}',inline('share/icon.svg','image/svg+xml'))
  .replace('{{GAME}}',()=>start+hints+analytics)
  .replace('{{AUDIO}}','preload="none"'+(scored?' data-src="'+asset(music,read(music))+'" data-phone="'+quiet+'"':'')));
const html=fs.readFileSync('dist/index.html','utf8');
// The same page again for each place, under the name of what you protect there. Search engines are asked to skip the other
// places.
const another=(name: string,title: string)=>
  write('dist/'+name+'.html',html.replace(share,'<meta name="robots" content="noindex,nofollow">').replace('<title>Bread and Bolts','<title>Bread and Bolts: '+title));
write('dist/caravan.html',html);
another('village','The Mountain Gates');another('mountain-gates','The Mountain Gates');another('ship','The Crossing');another('arena','Arena');
another('home','The Last Duel');
// Everything a round in the desert needs, without the pictures of the other places. The music and the shouts join once they have been played.
const own=[...used].filter(f=>!/\.br$|og\.jpg$|icon.*\.png$|webmanifest$|-(arena|home|gates|village|ship|gates-ledge|ship-ledge|FIR)\.webp$|-(CRAG|TURF|BED)\.jpg$/.test(f)&&!f.endsWith(music)).map(f=>'/assets/'+f);
const sound=(f: string)=>f.endsWith('.m4a');
const worker=read('offline.js').toString().replace('/*START*/[]',JSON.stringify(['/',...own.filter(f=>!sound(f))])).replace('/*LATER*/[]',JSON.stringify(own.filter(sound)));
write('dist/sw.js',worker.replace('{{VERSION}}','bread-and-bolts-'+createHash('sha256').update(html+worker).digest('hex').slice(0,12)));
// Hashed files never change. The page is checked on every visit, so a deploy shows up at once.
// Accept-CH asks the browser for the system version, which the analytics cannot read from the user agent.
write('dist/_headers',`/
  Cache-Control: public, max-age=0, must-revalidate
  Accept-CH: Sec-CH-UA-Platform-Version
/index.html
  Cache-Control: public, max-age=0, must-revalidate
  Accept-CH: Sec-CH-UA-Platform-Version
/caravan
  Cache-Control: public, max-age=0, must-revalidate
  Accept-CH: Sec-CH-UA-Platform-Version
${['village','mountain-gates','ship','arena','home'].map(n=>`/${n}
  Cache-Control: public, max-age=0, must-revalidate
  X-Robots-Tag: noindex
`).join('')}/trailer.mp4
  Cache-Control: public, max-age=86400
/preview.mp4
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
