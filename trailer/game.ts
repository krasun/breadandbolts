// Builds a private copy of the current game with a sound log and a few internals exposed.
// The game itself is not touched. Its page shapes the world without the workers, so FILM reaches all of it.
import {MISSION} from '../src/place.ts';
import {TRAINED} from '../src/game/rules.ts';
import type {PluginBuild} from 'esbuild';import {build} from 'esbuild';import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname,[out,...modes]=process.argv.slice(2);
// Film quality. No machine has to keep up with a film, so everything the game saves on is turned up:
// supersampling, shadows, sun shafts, reflections, blur, and the detailed models at any distance.
// Each entry is [as it is in the game, as it is in the film]. The game's own files stay as they are.
const FILM: Record<string,[string,string][]>={
 'src/game/graphics.ts':[['export let pr = SOFTWARE && LIGHT ? 0.7 : 1;','export let pr = 1.5;']],
 'src/game/stage.ts':[['LIGHT ? 2048 : mobile && !SHARP ? 1536 : 4096','8192']],
 'src/game/loading.ts':[['LIGHT && SOFTWARE ? 1 : mobile && !SHARP ? 4 : 8','16']],
 'src/flock.ts':[['LIGHT?0:1','2']],
 'src/water.ts':[['w=Math.max(2,SHIP?w*.42|0:w>>1);h=Math.max(2,SHIP?h*.42|0:h>>1);','']],
 'src/world.ts':[['Math.hypot(x,z)<82?near:far','near'],['>120+45*span(m)','>900']],
 'src/core.ts':[['.matches&&!SHARP?9:14','.matches&&!SHARP?9:48'],['.matches&&!SHARP?18:36','.matches&&!SHARP?18:90'],['samples:this.lean?0:w*h>1600000?2:4','samples:4'],
  ['this.fog=new T.WebGLRenderTarget(w/3|0,h/3|0,o);this.fog2=new T.WebGLRenderTarget(w/3|0,h/3|0,o)','this.fog=new T.WebGLRenderTarget(w>>1,h>>1,o);this.fog2=new T.WebGLRenderTarget(w>>1,h>>1,o)'],['b.hp.value.set(3/this.w,3/this.h)','b.hp.value.set(2/this.w,2/this.h)'],
  // the picture is larger than the screen here, so depth is looked up by place and not by pixel
  ['texelFetch(ao,min(ivec2(gl_FragCoord.xy)/2,textureSize(ao,0)-1),0)','texelFetch(ao,min(ivec2(v*vec2(textureSize(ao,0))),textureSize(ao,0)-1),0)']]};
// The showcase uses a native UHD canvas at three pixels per CSS pixel.
// Keep the four multisamples per pixel and the same high-detail materials.
if (modes.includes('--uhd')) FILM['src/game/graphics.ts'] = [
  ['Math.min(devicePixelRatio || 1, most, Math.sqrt(budget / (width * height)))', '3']
];
// A portrait film shows the arbalest smaller, as an upright phone does, so that both ends of the bow are in the picture.
if (modes.includes('--portrait')) FILM['src/game/graphics.ts'].push(['if (mobile) {\n    const k = width < height ? 0.55 : 0.72;', '{\n    const k = 0.62;']);
const finest={name:'finest',setup(b: PluginBuild){b.onLoad({filter:/src\/(core|world|water|flock|game\/(graphics|stage|loading))\.ts$/},a=>{let code=fs.readFileSync(a.path,'utf8');
 for(const [x,y] of FILM[a.path.slice(root.length)]){if(!code.includes(x))throw Error('The game changed. Update FILM in game.ts: '+x);code=code.replace(x,()=>y)}return{contents:code,resolveDir:a.path.slice(0,a.path.lastIndexOf('/')),loader:'ts'}})}};
const r=await build({absWorkingDir:root,entryPoints:['src/start.ts'],bundle:true,loader:{'.m4a':'dataurl','.svg':'text'},format:'iife',write:false,target:'es2022',tsconfigRaw:{},define:{SHAPER:'false'},plugins:[finest,{name:'film',setup(b: PluginBuild){
 // Sounds are only written down here, with their time. effects.ts plays them later.
 // With --sound the game keeps its own synthesizer, for a film that records it directly.
 if(!modes.includes('--sound'))b.onLoad({filter:/src\/audio\.ts$/},a=>{const names=[...fs.readFileSync(a.path,'utf8').matchAll(/^export (?:const|let|function) (\w+)/gm)].map(m=>m[1]).filter(n=>n!=='play');
  return{contents:'export const play=(n,o={})=>{window.EV?.push({t:window.VT,n,o:{...o}})};'+names.map(n=>`export const ${n}=()=>{};`).join('')}});
 // In a film many swords clash at once, so each one is quieter there than in the game.
 else b.onLoad({filter:/src\/audio\.ts$/},a=>{let code=fs.readFileSync(a.path,'utf8');
  for(const [x,y] of [['nz(t,o,.052,.58,5800','nz(t,o,.052,.22,5800'],['tn(t,o,.15*variation(),.065,f*k','tn(t,o,.15*variation(),.022,f*k']]){if(!code.includes(x))throw Error('The game changed. Update the sword in game.ts: '+x);code=code.replace(x,y)}
  return{contents:code,resolveDir:root+'src',loader:'ts'}});
 // The scenario also needs the wave banner.
 b.onLoad({filter:/src\/game\/testing\.ts$/},a=>{const code=fs.readFileSync(a.path,'utf8');if(!code.includes('const handle = () => ({'))throw Error('testing.ts no longer builds the handle this way');
  return{contents:"import {say} from './notices.ts';\n"+code.replace('const handle = () => ({','const handle = () => ({say,'),resolveDir:root+'src/game',loader:'ts'}})}}]});
const t=fs.readFileSync(root+'src/index.html','utf8').replace('/*TOUCH*/',fs.readFileSync(root+'src/touch.css','utf8'));
const in_=(n: string,y: string)=>'data:'+y+';base64,'+fs.readFileSync(root+'src/'+n).toString('base64');
const code=r.outputFiles[0].text.replaceAll('</script','<\\/script');
const scans: Record<string,string>={FIR:'webp',CRAG:'jpg',TURF:'jpg',BED:'jpg'};
const shell=t.replace('{{MISSION}}',()=>JSON.stringify(MISSION)).replace('{{TRAINED}}',String(TRAINED))
 .replace(/\{\{(FIR|CRAG|TURF|BED)\}\}/g,(_,k)=>in_('tex/'+k+'.'+scans[k],k==='FIR'?'image/webp':'image/jpeg'))
 .replace(/\{\{(VILLAGE|SHIP)\}\}/g,(_,k)=>in_('tex/'+k.toLowerCase()+'.webp','image/webp'))
 .replace(/\{\{(ARENA|HOME|LEDGE|GATES|PASS|STRAIT|SHORE)\}\}/g,'');
const g=t.split('<!--game-->')[1].replace('{{BODY}}',()=>fs.readFileSync(root+'src/tex/BODY.pack').toString('base64')).replace('/*BUNDLE*/',()=>code).replace(/\{\{T:(\w+)\}\}/g,(_,k)=>['QUILL','SKY','FACES'].includes(k)?in_('tex/'+k+'.webp','image/webp'):in_('tex/'+k+'.jpg','image/jpeg'));
fs.writeFileSync(out,shell.replace(/<!--game-->[\s\S]*?<!--game-->/,()=>'<script>'+g+'</script>').replace(/\{\{F:([\w-]+)\}\}/g,(_,k)=>in_('fonts/'+k+'.woff2','font/woff2')).replace('{{SHARE}}','').replace('{{ICON}}','').replace('{{CREW}}','').replace('{{OPEN}}','').replace('{{WAGON}}',in_('tex/caravan.webp','image/webp')).replace('{{AUDIO}}',''));
