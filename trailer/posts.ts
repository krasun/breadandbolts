// Makes the changelog's video of the two posts: a fight from the ledge, a click on Mine in the tower view, and the same fight from the mine.
//   node trailer/posts.ts          writes posts.mp4, posts-web.mp4 and posts.jpg to trailer/out/
//   node trailer/posts.ts --draft  only a sheet of small pictures
import {execFileSync} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const here=path.dirname(new URL(import.meta.url).pathname)+'/',out=here+'out/',draft=process.argv.includes('--draft'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'posts-'))+'/',frames=tmp+'frames';
// 642 frames are 40 steps of the music, which starts on the drop, as in the link preview.
const LENGTH=642,DROP=55.78;
const node=(f: string,...a: string[])=>{const log=execFileSync(process.execPath,[here+f,...a],{encoding:'utf8',stdio:['ignore','pipe','inherit']});process.stdout.write(log);return log},ff=(...a: string[])=>execFileSync('ffmpeg',['-v','error','-y',...a],{stdio:'inherit'});
fs.mkdirSync(out,{recursive:true});
try{
  node('game.ts',tmp+'game.html');
  const log=node('render.ts',draft?'draft':'full',tmp+'game.html',frames,'posts');
  if(draft)ff('-i',frames+'/posts/%04d.jpg','-vf','scale=640:-1,tile=3x4','-frames:v','1',out+'posts-draft.jpg');
  // Three jars and three raiders. The icon names what each bolt did.
  for(const [i,want] of[/Oil burst/,/Headshot/,/./,/Oil burst/,/Headshot/,/Oil burst/].entries()){const got=log.match(new RegExp(`check posts${i+1} (.*)`))?.[1]??'nothing';if(got==='nothing'||!want.test(got))throw Error(`Shot ${i+1} did not hit as planned: ${got}. Fix D.posts in page/shots.ts`)}
  if(!draft){
    node('effects.ts',frames,tmp+'fx.f32');
    ff('-framerate','60','-i',frames+'/posts/%04d.jpg','-f','f32le','-ar','44100','-ac','2','-i',tmp+'fx.f32','-ss',String(DROP),'-i',here+'../src/epic-middle-eastern-percussion.m4a','-filter_complex',
      `[0:v]scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709[v];[2:a]aresample=48000,volume=1.6[m];[1:a]aresample=48000,volume=.6[f];[m][f]amix=inputs=2:normalize=0,alimiter=limit=.86:level=0,afade=t=in:d=0.01,afade=t=out:st=${LENGTH/60-.5}:d=0.5[a]`,
      '-map','[v]','-map','[a]','-frames:v',String(LENGTH),'-t',String(LENGTH/60),'-c:v','libx264','-preset','slow','-crf','17','-maxrate','30M','-bufsize','40M','-profile:v','high','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','256k','-movflags','+faststart',out+'posts.mp4');
    // A lighter copy for git, and its picture: an explosion seen from the mine.
    ff('-i',out+'posts.mp4','-c:v','libx264','-preset','slow','-b:v','14M','-maxrate','20M','-bufsize','28M','-profile:v','high','-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart',out+'posts-web.mp4');
    ff('-ss','6.87','-i',out+'posts.mp4','-frames:v','1','-vf','scale=1280:-1','-q:v','3',out+'posts.jpg');
  }
}finally{fs.rmSync(tmp,{recursive:true,force:true})} // Only this run's own temporary folder.
