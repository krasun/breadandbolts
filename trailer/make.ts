// Makes the trailer from the fixed scenario in this folder.
//   node trailer/make.ts             with the current game
//   node trailer/make.ts --approved  with the game exactly as it was in the approved trailer
//   node trailer/make.ts --draft     only a sheet of small pictures, to check the framing
import {execFileSync,spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const here=path.dirname(new URL(import.meta.url).pathname)+'/',has=(f: string)=>process.argv.includes('--'+f),draft=has('draft');
const out=here+'out/',tmp=fs.mkdtempSync(path.join(os.tmpdir(),'trailer-'))+'/',frames=tmp+'frames',seq=tmp+'seq/';
// Longest first, so four browsers finish together.
const SHOTS='slow ride fpshield towers end pot board towerpov fphead fpjar smash fpvask last pov army jars brawl'.split(' ');
const STORY='pot board ride army towers towerpov fphead pov slow smash fpjar jars fpshield brawl fpvask last end'.split(' ');
// The last seconds replaced the caravan's explosion, which only the approved film still has. They add MORE steps.
const MORE=has('approved')?0:13,FILM=1800+Math.floor(MORE*.26772*60),LAST=(FILM-1800)/60;process.env.MORE=String(MORE);
if(!MORE)for(const l of[SHOTS,STORY])l[l.indexOf('last')]='breach';
// What the player's bolt must do in each shooting shot. A changed game can break one of these.
const EXPECT={pot:'Practice target',board:'Bullseye',towerpov:'Raider down',fphead:'Headshot',slow:'Bolt camera',fpjar:'Oil burst',fpshield:'Shield broken',fpshield2:'Raider down',fpvask:'Raider down',...MORE?{last:'Raider down',safe:'The caravan is safe 0:00'}:{}};
// The map with the legionary's voice comes first. The approved film has none.
const LEAD=has('approved')?0:Math.round(JSON.parse(fs.readFileSync(here+'sound/story.json','utf8')).steps*.26772*60)/60;
const run=(cmd: string,...a: string[])=>execFileSync(cmd,a,{stdio:['ignore','inherit','inherit']}),ff=(...a: string[])=>run('ffmpeg','-v','error','-y',...a);
const node=(f: string,...a: string[])=>new Promise<string>((ok,no)=>{let log='';const p=spawn(process.execPath,[here+f,...a]);for(const s of [p.stdout,p.stderr])s.on('data',d=>{log+=d;process.stdout.write(d)});p.on('close',c=>c?no(Error(f+' '+a.at(-1)+' failed')):ok(log))});
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(seq);
try{
  let game=here+'approved/game.html';
  if(!has('approved'))await node('game.ts',game=tmp+'game.html');
  process.env.LEAD=String(Math.round(LEAD*60));const queue=LEAD?['map',...SHOTS]:[...SHOTS];const logs: string[]=[];
  await Promise.all([0,1,2,3].map(async()=>{while(queue.length)logs.push(await node('render.ts',draft?'draft':'full',game,frames,queue.shift()!))}));
  const seen=Object.fromEntries([...logs.join('\n').matchAll(/^check (\w+) (.+)$/gm)].map(m=>[m[1],m[2]])),wrong=Object.entries(EXPECT).filter(([k,v])=>seen[k]!==v);
  if(wrong.length)throw Error('The story changed. Fix these shots in page/shots.ts:\n'+wrong.map(([k,v])=>`  ${k}: expected "${v}", got "${seen[k]}"`).join('\n'));
  if(LEAD)await node('map.ts',`${frames}/map`,tmp+'map/',`${frames}/pot/`+fs.readdirSync(`${frames}/pot`).filter(f=>f.endsWith('.jpg')).sort()[0]);
  if(draft){
    const pics=(LEAD?fs.readdirSync(tmp+'map').sort().map(f=>tmp+'map/'+f):[]).concat(STORY.flatMap(n=>fs.readdirSync(`${frames}/${n}`).filter(f=>f.endsWith('.jpg')).filter((_,i,a)=>a.length<7||i%2===0).slice(0,6).map(f=>`${frames}/${n}/${f}`)));
    pics.forEach((f,i)=>fs.linkSync(f,seq+String(i).padStart(4,'0')+'.jpg'));
    ff('-i',seq+'%04d.jpg','-vf',`scale=400:-1,tile=6x${Math.ceil(pics.length/6)}`,'-frames:v','1',out+'draft.jpg');console.log('Saved '+out+'draft.jpg')
  }else{
    const M=Math.round(LEAD*60),pad=(i: number)=>String(i).padStart(4,'0')+'.jpg';
    if(M)for(const f of fs.readdirSync(tmp+'map'))fs.linkSync(tmp+'map/'+f,seq+f);
    for(const n of SHOTS)for(const f of fs.readdirSync(`${frames}/${n}`))if(f.endsWith('.jpg'))fs.linkSync(`${frames}/${n}/${f}`,seq+pad(M+parseInt(f)));
    const count=fs.readdirSync(seq).length;if(count!==FILM+M)throw Error('Expected '+(FILM+M)+' frames, got '+count);
    await node('title.ts',tmp+'title.png');
    await node('effects.ts',frames,tmp+'fx44.f32');
    const raw=['-f','f32le','-ar','48000','-ac','2'];
    ff('-f','f32le','-ar','44100','-ac','2','-i',tmp+'fx44.f32',...raw,tmp+'fx.f32');ff('-i',here+'../src/epic-middle-eastern-percussion.m4a',...raw,tmp+'music.f32');
    run('python3',here+'mix.py',here+'sound',tmp+'music.f32',tmp+'fx.f32',tmp+'mix.f32',String(LEAD),String(MORE));
    const sound=['-af','volume=-3.2dB,alimiter=limit=0.86:attack=4:release=65:level=0:latency=1','-c:a','aac','-movflags','+faststart','-t',String(FILM/60+LEAD)],at=(s: number)=>(s+LAST+LEAD).toFixed(4);
    ff('-framerate','60','-i',seq+'%04d.jpg','-loop','1','-framerate','60','-i',tmp+'title.png',...raw,'-i',tmp+'mix.f32','-filter_complex',
      `[0:v]scale=1920:1080:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,eq=brightness='-0.20*min(1,max(0,(t-${at(27.84)})/0.5))':eval=frame,fade=t=out:st=${at(29.3)}:d=0.7[bg];[1:v]scale=1920:1080,format=rgba,fade=t=in:st=${at(27.84)}:d=0.12:alpha=1,fade=t=out:st=${at(29.5)}:d=0.45:alpha=1[ti];[bg][ti]overlay=shortest=1:format=auto,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709[v]`,
      '-map','[v]','-map','2:a','-c:v','h264_videotoolbox','-b:v','18M','-maxrate','26M','-bufsize','36M','-profile:v','high','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',...sound,'-b:a','256k',out+'trailer.mp4');
    // The site allows 25 MB per file.
    ff('-i',out+'trailer.mp4','-c:v','libx264','-preset','medium','-profile:v','high','-b:v',Math.round(Math.min(5600,22.3*8000/(FILM/60+LEAD)-160))+'k','-maxrate','10M','-bufsize','14M','-pix_fmt','yuv420p','-g','120','-c:a','aac','-b:a','160k','-movflags','+faststart',out+'trailer-web.mp4');
    ff('-i',out+'trailer.mp4','-vf','fps=2,scale=400:-1,tile=6x'+Math.ceil((FILM/60+LEAD)/3)+'','-frames:v','1',out+'sheet.jpg');
    console.log('Saved '+out+'trailer.mp4 and trailer-web.mp4')
  }
}finally{fs.rmSync(tmp,{recursive:true,force:true})} // Only this run's own temporary folder.
