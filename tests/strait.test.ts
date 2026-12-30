// The plan of the Crossing, checked as plain numbers. No browser, no dice: the same answer every time.
// PLACE has to be set before the modules load, so they are imported here and not above.
import test from 'node:test';
import assert from 'node:assert/strict';
import type {XZ} from '../src/types.ts';
Object.assign(globalThis,{PLACE:'ship',SHAPER:true}); // As in the workers, which draw nothing.
const place=await import('../src/place.ts'),sea=await import('../src/strait.ts'),routes=await import('../src/routes.ts'),{WAVES}=await import('../src/waves.ts'),{PADS}=await import('../src/game/rules.ts');
const {PERCHES,HOUSES,SHELF,SPOT,SAY,STORY}=place,{coast,shore,farShore,ship,swell,SWELL,COVES,STACKS,GATE,JETTY,BEACHES,LONG}=sea;
const gap=(a: number[],b: number[])=>Math.hypot(a[0]-b[0],a[1]-b[1]),way=Array.from({length:LONG+1},(_,t)=>{const {p}=ship(t);return [p[0],p[2]] as XZ});

test('the switch picks the place',()=>{assert.equal(place.SHIP,true);assert.equal(place.GATES,false);assert.equal(SAY.charge,'Ship');assert.equal(SPOT,'at-ship')});
test('the ship never touches the ground, a rock or a mole',()=>{
  way.forEach(([x,z],t)=>{
    const {yaw}=ship(t);
    for(let w=-12;w<=12;w+=4)for(const u of [-3.4,0,3.4]){
      const a=x+Math.cos(yaw)*u+Math.sin(yaw)*w,b=z+Math.cos(yaw)*w-Math.sin(yaw)*u;
      assert.ok(coast(a,b)<-1.9,`aground after ${t} s at ${a|0},${b|0}: ${coast(a,b).toFixed(2)}`)
    }
  })
});
test('she drifts smoothly and passes the gate as the round ends',()=>{
  for(let t=1;t<=LONG;t++)assert.ok(gap(way[t],way[t-1])<2,'a jump at '+t);
  const middle=[(GATE[0][0]+GATE[1][0])/2,(GATE[0][1]+GATE[1][1])/2];
  assert.ok(gap(way[LONG],middle)<3,'not in the gate: '+way[LONG]);
  assert.ok(way.slice(0,LONG-12).every(p=>gap(p,middle)>8),'she is there too early');
  assert.ok(gap(GATE[0],GATE[1])>26,'the gate is too narrow')
});
test('she starts far off, passes close to the ledge and leaves again',()=>{
  const far=way.map(p=>gap(p,[0,-13])),near=Math.min(...far),at=far.indexOf(near);
  assert.ok(far[0]>200&&near<125&&far[LONG]>170&&at>100&&at<220,[far[0],near,at,far[LONG]].map(Math.round).join())
});
test('each post by the village is the nearest one for a part of the way',()=>{
  const near=PERCHES.filter((_,i)=>i!==place.ROCK),best=new Set(way.map(p=>near.map(q=>gap(p,[q.x,q.z])).reduce((a,d,i,l)=>d<l[a]?i:a,0)));
  assert.equal(best.size,near.length);
  for(const p of PERCHES){assert.ok(Math.abs(coast(p.x,p.z)-p.y)<.01,p.name);assert.ok(way.every(q=>gap(q,[p.x,p.z])>SHELF+9),p.name+' is in her way')}
});
test('the Rock lies across the water, in reach of her all the way and clear of the coves',()=>{
  const {x,z}=PERCHES[place.ROCK],fight=way.slice(60);
  assert.ok(fight.every(p=>p[1]>z+40),'she passes behind it');
  assert.ok(fight.every(p=>gap(p,[x,z])<150),'too far: '+Math.max(...fight.map(p=>gap(p,[x,z]))));
  for(const c of COVES)assert.ok(gap(c,[x,z])>20,'a cove is too close')
});
test('the two offshore foundations stand level and cover different parts of the crossing',()=>{
  const islands=PADS.filter(([x,z])=>z<shore(x));
  assert.equal(islands.length,2);
  assert.equal(PADS.length-islands.length,7);
  for(const [i,p] of islands.entries()){
    const [x,z]=p;
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12,c=Math.cos(a),s=Math.sin(a);
      assert.equal(coast(x+3*c,z+3*s),coast(x,z),'uneven footing or ladder');
      assert.ok(coast(x+12*c,z+12*s)<-2,'connected to land');
    }
    const distances=way.map(q=>gap(p,q));
    assert.ok(Math.min(...distances)>24,'no room for boats alongside the ship');
    assert.ok(distances.filter(d=>d<40).length>=40,'too little time in archer range');
    assert.ok(distances[i?235:105]<40,'the western tower should help early and the eastern one late');
  }
});
test('boats set out from deep water, hidden from the ledge and away from the ship',()=>{
  COVES.forEach(([x,z],i)=>{
    assert.ok(coast(x,z)<-.6,'cove '+i+' is dry');
    let hidden=false;for(let k=0;k<1;k+=.005)hidden||=coast(x*k,-13+(z+13)*k)>16.7+(1.6-16.7)*k&&k>.6;
    assert.ok(hidden,'cove '+i+' can be seen');
    assert.ok(z<way.reduce((a,p)=>Math.abs(p[0]-x)<Math.abs(a[0]-x)?p:a)[1]-20,'cove '+i+' is too close')
  });
  assert.equal(COVES.length,STACKS.length)
});
test('landing parties find a beach, clear of the pier and the foundations of towers stand dry',()=>{
  for(const x of BEACHES){assert.ok(Math.abs(coast(x,shore(x)))<.6,'no beach at '+x);assert.ok(Math.abs(x-JETTY[0][0])>12)}
  for(const [x,z] of PADS){assert.ok(coast(x,z)>.5,`foundation ${x},${z} is wet`);for(const o of HOUSES)assert.ok(gap([x,z],[o.x,o.z])>6)}
  for(const o of HOUSES)assert.ok(coast(o.x,o.z)>.9,o.kind);
  for(let x=-200;x<=200;x+=5)assert.ok(shore(x)-farShore(x)>55,'the strait closes at '+x)
});
test('the shader and the boats ride the same waves',()=>{
  // Evaluate the GLSL of the first component by hand.
  const js=(x: number,z: number,t: number)=>[...SWELL.matchAll(/q=p\.x\*(-?[\d.]+)\+p\.y\*(-?[\d.]+)-t\*(-?[\d.]+);s\+=vec3\((-?[\d.]+)\*sin/g)].reduce((h,[,a,b,c,d])=>h+ +d*Math.sin(x*+a+z*+b-t*+c),0);
  for(const [x,z,t] of [[0,-120,0],[-90,-170,33.3],[104,-141,250]])assert.ok(Math.abs(js(x,z,t)-swell(x,z,t))<.02);
  for(let t=0;t<200;t++)assert.ok(Math.abs(swell(t*3,-150+t,t))<.5)
});
test('only boats come, in time for their wave, and Tacfarinas last',()=>{
  const boats=['skiff','landing','bowmen','javelins','fireship','galley'];
  WAVES.forEach(([start,title,groups],i)=>{for(const [n,type,t] of groups){assert.ok(boats.includes(type),title);assert.ok(start+t+n*2.5<(WAVES[i+1]?.[0]??300),title+' '+type)}});
  assert.ok(WAVES[4][2].some(g=>g[1]==='galley'));assert.equal(WAVES.slice(0,4).some(w=>w[2].some(g=>g[1]==='galley')),false);
  assert.ok(WAVES.slice(0,2).every(w=>w[2].every(g=>g[1]!=='fireship')));
  assert.deepEqual(Object.keys(routes.ARRIVALS),[])
});
test('no text speaks of the other places',()=>{
  const text=[...STORY,...Object.values(SAY).map(v=>typeof v==='function'?v('x'):v)].join(' ');
  assert.doesNotMatch(text,/caravan|wagon|aqueduct|salt|mine\b/i)
});
