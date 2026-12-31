// The plan of the Mountain Gates, checked as plain geometry. No browser, no dice: the same answer every time.
// PLACE has to be set before the modules load, so they are imported here and not above.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type {XZ} from '../src/types.ts';
import type {Place} from '../src/place.ts';
(globalThis as {PLACE?: string}).PLACE='mountain-gates';
const place=await import('../src/place.ts'),routes=await import('../src/routes.ts'),{WAVES}=await import('../src/waves.ts'),{PADS,KNIFE}=await import('../src/game/rules.ts');
const {HOUSES,GOAT,PERCHES,PILES,BRIDGE,RIVER,SHELF,at,doorstep,goat,stream,underBridge,SPOT,address,STORY,SAY}=place;
const gap=(a: number[],b: number[])=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// How far a point lies outside a house, below zero inside.
const outside=(o: typeof HOUSES[number],x: number,z: number)=>{const dx=x-o.x,dz=z-o.z,c=Math.cos(o.ry),s=Math.sin(o.ry),u=Math.abs(dx*c-dz*s)-o.w/2,v=Math.abs(dx*s+dz*c)-o.d/2;return u>0&&v>0?Math.hypot(u,v):Math.max(u,v)};
const along=(line: number[][],step=1)=>line.slice(1).flatMap(([x,z],i)=>{const [a,b]=line[i],n=Math.ceil(gap([a,b],[x,z])/step);return Array.from({length:n+1},(_,k): XZ=>[a+(x-a)*k/n,b+(z-b)*k/n])});

test('the switch picks the place',()=>{assert.equal(place.GATES,true);assert.equal(SAY.charge,'Village')});
test('houses stand apart from each other and from every foundation',()=>{
  HOUSES.forEach((o,i)=>{
    HOUSES.slice(0,i).forEach(q=>assert.ok(gap([o.x,o.z],[q.x,q.z])>(o.w+q.w)/2+.5,`${o.kind} and ${q.kind}`));
    for(const [x,z] of PADS)assert.ok(outside(o,x,z)>3,`${o.kind} at ${x},${z}`)
  });
});
test('every door faces the ledge and opens onto free ground',()=>{
  for(const o of HOUSES){
    const [x,z]=doorstep(o,1.2),[a,b]=at(o,o.door,o.d/2);assert.ok(z>b,o.kind); // South, where the ledge is.
    for(const q of HOUSES)assert.ok(outside(q,x,z)>.6,`${o.kind} opens into ${q.kind}`);
    assert.ok(Math.abs(o.door)+.62<o.w/2-.3,'the door fits its wall');void a
  }
});
test('shield walls keep clear of the bridge, the crags and the logs',()=>{
  for(const {type,line,half} of routes.LANES)for(const [x,z] of along(line)){
    if(Math.abs(z-BRIDGE[1])<13)assert.ok(!underBridge(x,half),`${type} meets the bridge at ${x|0},${z|0}`);
    for(const p of PERCHES)assert.ok(gap([x,z],[p.x,p.z])>SHELF+half+3,`${type} climbs ${p.name}`);
    for(const [a,b] of PILES)assert.ok(gap([x,z],[a,b])>half+2.5,`${type} meets a pile`);
    for(const o of HOUSES)assert.ok(outside(o,x,z)>half,`${type} drives into the ${o.kind}`)
  }
});
test('the goat path never jumps, and passes no pile, crag or house',()=>{
  GOAT.slice(1).forEach(([x,z,y],i)=>{const [a,b,c]=GOAT[i];assert.ok(Math.abs(y-c)/gap([x,z],[a,b])<.45,'too steep at '+z)});
  for(const [x,z] of along(GOAT.map(p=>[p[0],p[1]]))){
    assert.ok(goat(x,z)[0]<1e-6);
    for(const [a,b] of PILES)assert.ok(gap([x,z],[a,b])>3,'a pile lies on the path');
    for(const p of PERCHES)assert.ok(gap([x,z],[p.x,p.z])>SHELF+2,p.name);
    for(const o of HOUSES)assert.ok(outside(o,x,z)>1,o.kind)
  }
});
test('logs roll towards the field and stop short of the village',()=>{
  for(const [x,z,yaw] of PILES)for(let d=0;d<=62;d+=2){
    const a=x+Math.sin(yaw)*d,b=z+Math.cos(yaw)*d;
    for(const o of HOUSES)assert.ok(outside(o,a,b)>3);
    if(d===20)assert.ok(Math.abs(a)<Math.abs(x),'it rolls downhill, to the middle')
  }
});
test('crags are nearer to the raiders than the ledge, and outside the river',()=>{
  const field: XZ=[4,-150],ledge=gap([0,-12.8],field);
  for(const p of PERCHES){assert.ok(gap([p.x,p.z],field)<ledge*.75,p.name);assert.ok(Math.abs(p.z-stream(p.x))>RIVER[1],p.name)}
});
test('new raiders come in every wave, and knife runners are the weaker, faster ones',()=>{
  for(const [,title,groups] of WAVES){
    const n=(k: string)=>groups.reduce((s,[c,type])=>s+(type===k?c:0),0);
    assert.ok(n('knife')>n('hill')*.5&&n('hill')>0,title);assert.ok(groups.length)
  }
  assert.ok(KNIFE.life<1&&KNIFE.pace>5.4&&KNIFE.guard<.5&&KNIFE.villager<1);
  assert.ok(WAVES.every(w=>w[2].every(g=>!['ram','onager','ballista'].includes(g[1]))),'no engines');
  assert.ok(['ram','onager','ballista'].every(k=>!(k in routes.ARRIVALS)));
  WAVES.forEach((w,i)=>{for(const [n,,t] of w[2])assert.ok(t+n*.8+(i?6:0)<(WAVES[i+1]?.[0]??300)-w[0]+.01,w[1]+' '+t)});
});
test('every place is on the menu map, and this one is the village',()=>{
  const svg=fs.readFileSync(new URL('../src/way-home.svg',import.meta.url),'utf8');
  const spots=[...svg.matchAll(/<g class="spot" id="([^"]+)" role="button"/g)].map(m=>m[1]);
  assert.deepEqual(spots.sort(),Object.values(place.SPOTS).sort());
  assert.match(svg,/id="at-caravan".*>Caravan</);assert.match(svg,/id="at-village".*>Village</);assert.match(svg,/id="at-ship".*>Ship</);
  assert.ok(!svg.includes('here'),'the game marks the place being played');
  assert.equal(SPOT,'at-village')
});
test('each place has its own address, on the site and in the single file',()=>{
  const go=(pathname: string,hash: string,to: Place,flags?: boolean)=>address({pathname,search:'',hash},to,flags);
  // Each is named after what you protect there. The old address of the village still works.
  assert.equal(go('/','','mountain-gates'),'/village');assert.equal(go('/village','','desert'),'/caravan');assert.equal(go('/mountain-gates','','ship'),'/ship');
  assert.equal(go('/caravan','','ship'),'/ship');assert.equal(go('/','#light','ship'),'/ship#light');assert.equal(go('/','#mountain-gates','desert'),'/caravan');
  assert.equal(go('/a/game.html','','mountain-gates'),'/a/game.html#village');assert.equal(go('/a/game.html','#village','desert'),'/a/game.html');
  assert.equal(go('/a/game.html','#test&mountain-gates','desert'),'/a/game.html#test');assert.equal(go('/a/game.html','#test&village','ship'),'/a/game.html#test&ship');
  assert.equal(go('/arena','#light','home'),'/home#light');assert.equal(go('/a/game.html','#test&arena','home'),'/a/game.html#test&home');
  // New graphics drop the flags but stay in the same place.
  assert.equal(go('/a/game.html','#light&ship','ship',false),'/a/game.html#ship')
});
test('no text names the desert, or a real place in the mountains',()=>{
  const text=[...STORY,...Object.values(SAY).map(v=>typeof v==='function'?v('x'):v)].join(' ');
  assert.doesNotMatch(text,/caravan|wagon|aqueduct|salt|mine\b|cilici|galicia|taurus/i)
});
test('the road on the map runs through every dot to the house at Home and leaves the same space around it',()=>{
  const map=fs.readFileSync(new URL('../src/way-home.svg',import.meta.url),'utf8');
  const road=/<path d="([^"]*)" fill="none" stroke="#fffaf0"/.exec(map)![1];
  const dashes=[...road.matchAll(/M([^M]+)/g)].map(m=>m[1].split('L').map(p=>p.split(' ').map(Number)));
  const dots=[...map.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="(\d+)"/g)].map(m=>m.slice(1).map(Number));
  assert.equal(dots.length,4);assert.ok(dots.every(d=>d[2]===9),'all circles are the same size');
  // Home is a small house. Where the road comes in, its roof is as far out as a circle of 11 would be.
  const [,hx,hy]=/id="home"[^>]* transform="translate\(([\d.]+) ([\d.]+)\)"/.exec(map)!.map(Number);dots.push([hx,hy,11]);
  for(const [x,y,r] of dots){
    const rim=r+1,away=(p: number[])=>Math.hypot(p[0]-x,p[1]-y)-rim;
    const ends=dashes.map(d=>[d[0],d.at(-1)!].sort((a,b)=>away(a)-away(b))[0]).filter(p=>away(p)<12);
    // The road starts at the Caravan and ends at Home. Everywhere else it goes on.
    assert.equal(ends.length,x===1026.4||x===hx?1:2);
    for(const p of ends)assert.ok(Math.abs(away(p)-8)<0.5,`${away(p)} units from the dot at ${x},${y}`);
    // Both sides lie on one smooth line through the middle.
    if(ends.length===2){const [a,b]=ends;assert.ok(Math.abs((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/Math.hypot(b[0]-a[0],b[1]-a[1])<4)}
  }
});
