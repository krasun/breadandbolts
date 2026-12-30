// Takes pictures of the world from any point, to judge the models. Run npm run build first, or name another file in BUILD.
// node tests/shoot.ts PLACE OUT_DIR name:x,y,z:tx,ty,tz[:fov[:seconds]] ...     PLACE is caravan, village or ship.
// y counts from the ground or the water. "ship:" before the point (name:ship:x,y,z:tx,ty,tz) measures from the merchant ship.
// "play:Ledge" in place of the points is the view of a player at a post. FLAGS=light gives light graphics, SIZE=1600x900.
// "play:opening" and "play:start" are the first frame of the opening and of a round, which src/shots shows while the game loads.
import {chromium} from 'playwright-core';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const [place,out,...views]=process.argv.slice(2),[w,h]=(process.env.SIZE||'1600x900').split('x').map(Number);
const file=process.env.BUILD?pathToFileURL(process.env.BUILD).href:new URL('../bread-and-bolts.html',import.meta.url).href;
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:w,height:h}});
  page.on('pageerror',e=>console.log('ERROR',e.message));page.on('console',m=>{if(m.type()==='error')console.log('ERROR',m.text())});
  await page.goto(file+'#test-'+(process.env.FLAGS||'full')+(place==='caravan'?'':'&'+place));
  await page.waitForFunction(()=>window.G,null,{timeout:90000});await page.waitForSelector('#load',{state:'detached',timeout:90000});
  await page.evaluate(()=>{G.begin();G.S.manual=1;G.god(true);for(let i=0;i<30;i++)G.step(1/60)});
  await page.waitForTimeout(2500);
  let now=0;
  for(const view of views){
    const p=view.split(':'),name=p.shift()!,post=p[0]==='play',rel=p[0]==='ship';if(rel||post)p.shift();
    const v=post?null:{at:p[0].split(',').map(Number),to:p[1].split(',').map(Number),fov:+(p[2]||50),rel},t=+(post?p[1]||0:p[3]||0);
    const png=await page.evaluate(async({v,wait,post})=>{
      for(let i=0;i<wait*60;i++)G.step(1/60);
      const {cam}=G,frame=()=>{G.step(post==='opening'?1e-4:1/60);if(!v)return G.draw();
        const s=v.rel?G.fleet.ship:null,put=(a: number[])=>{const o=G.V(a[0],a[1],a[2]);if(s){o.applyAxisAngle(G.V(0,1,0),s.yaw);o.x+=s.p.x;o.z+=s.p.z}else o.y+=Math.max(0,G.height(o.x,o.z));return o};
        cam.position.copy(put(v.at));cam.up.set(0,1,0);cam.lookAt(put(v.to));cam.fov=v.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);if(G.gun)G.gun.visible=false;G.draw()};
      if(post==='start'||post==='opening'){G.begin();G.S.manual=1;if(post==='opening')G.present(true)}else if(post==='Ledge')G.takeLedge();else if(post)G.takeMound(Math.max(0,Object.keys(G.posts).indexOf(post)-1));
      for(let i=0;i<14;i++){frame();await new Promise(r=>setTimeout(r,30))}
      frame();return G.R.domElement.toDataURL('image/png')},{v,wait:Math.max(0,t-now),post:post?p[0]:''});
    now=Math.max(now,t);
    fs.writeFileSync(`${out}/${name}.png`,Buffer.from(png.split(',')[1],'base64'));console.log(`${out}/${name}.png`);
  }
  console.log(await page.evaluate(()=>`calls ${G.R.info.render.calls} triangles ${G.R.info.render.triangles}`));
}finally{await browser.close()}
