// Makes the link preview: a four-second loop of shooting from the ledge, and its first frame as the picture.
//   node trailer/clip.ts          writes og.mp4, og.jpg and og.gif to trailer/out/
//   node trailer/clip.ts --draft  only a sheet of small pictures
import {execFileSync} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const here=path.dirname(new URL(import.meta.url).pathname)+'/',out=here+'out/',draft=process.argv.includes('--draft'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'clip-'))+'/',frames=tmp+'frames';
// 241 frames are 15 steps of the music. The frames before FROM only set the scene.
const FROM=88,LENGTH=241,DROP=55.78;
const node=(f: string,...a: string[])=>{const log=execFileSync(process.execPath,[here+f,...a],{encoding:'utf8',stdio:['ignore','pipe','inherit']});process.stdout.write(log);return log},ff=(...a: string[])=>execFileSync('ffmpeg',['-v','error','-y',...a],{stdio:'inherit'});
fs.mkdirSync(out,{recursive:true});
try{
  node('game.ts',tmp+'game.html');
  const log=node('render.ts',draft?'draft':'full',tmp+'game.html',frames,'clip');
  for(const n of[1,2,3])if(!log.includes(`check clip${n} Oil burst`))throw Error(`Shot ${n} no longer hits its oil jar. Fix D.clip in page/shots.ts`);
  const pics=['-framerate','60','-start_number',String(FROM),'-i',frames+'/clip/%04d.jpg'];
  if(draft)ff('-i',frames+'/clip/%04d.jpg','-vf','scale=800:-1,tile=2x6','-frames:v','1',out+'clip-draft.jpg');
  else{
    node('effects.ts',frames,tmp+'fx.f32');
    ff(...pics,'-ss',String(FROM/60),'-f','f32le','-ar','44100','-ac','2','-i',tmp+'fx.f32','-ss',String(DROP),'-i',here+'../src/epic-middle-eastern-percussion.m4a','-filter_complex',
      '[0:v]scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709[v];[2:a]aresample=48000,volume=1.6[m];[1:a]aresample=48000,volume=.6[f];[m][f]amix=inputs=2:normalize=0,alimiter=limit=.86:level=0,afade=t=in:d=0.01,afade=t=out:st=3.98:d=0.03[a]',
      '-map','[v]','-map','[a]','-frames:v',String(LENGTH),'-t',String(LENGTH/60),'-c:v','libx264','-preset','slow','-crf','20','-maxrate','12M','-bufsize','12M','-profile:v','high','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','160k','-movflags','+faststart',out+'og.mp4');
    ff('-i',`${frames}/clip/${String(FROM).padStart(4,'0')}.jpg`,'-vf','scale=1200:630:flags=lanczos','-q:v','2',out+'og.jpg');
    ff('-i',out+'og.mp4','-vf','fps=12,scale=720:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=single[p];[b][p]paletteuse=dither=none:diff_mode=rectangle:new=1','-loop','0',out+'og.gif');
  }
}finally{fs.rmSync(tmp,{recursive:true,force:true})} // Only this run's own temporary folder.
