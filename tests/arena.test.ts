// Geometry shared by shots, the builders, the walking limits and the teams of animals.
import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {BAYS, COLUMNS, GALLERY, LEDGES, LIP, STANDS, brink, climb, ledgeFloor, TRAPS, RIM, RX, RZ, START, charge, chariot, columnDistance, courses, held, inside, oval, walkable, wallDistance, wallFloor, wallTop} from '../src/arena.ts';

(globalThis as {PLACE?:string}).PLACE='arena';
const {address,SPOT}=await import('../src/place.ts');
const {WAVES}=await import('../src/waves.ts');
const {BOLTS,PADS,ROUND,startOf}=await import('../src/game/rules.ts');

test('Arena is a five-minute survival round starting on the sand',()=>{
  assert.equal(SPOT,'at-arena');
  assert.equal(address({pathname:'/ship',search:'',hash:'#full'},'arena'),'/arena#full');
  assert.equal(address({pathname:'/game.html',search:'',hash:'#light&arena'},'ship'),'/game.html#light&ship');
  assert.deepEqual(PADS,[]);
  assert.equal(BOLTS,100);
  assert.equal(ROUND,300);
  assert.equal(WAVES.length,5);
  assert.equal(startOf(0,true),0);
  for(const [i,[at,,groups]] of WAVES.entries()){
    assert.equal(at,startOf(i,true));
    for(const [n,type,delay,side] of groups){
      assert.ok(side!==undefined&&side>=0&&side<8&&side!==6,'the west gate is barred');
      assert.ok(at+delay+(n-1)*1.2<(WAVES[i+1]?.[0]??ROUND));
      if(type==='chief')assert.equal(i,4);
    }
  }
  assert.ok(walkable(0,START,false));
  assert.ok(walkable(0,GALLERY.z,true));
  assert.ok(!walkable(0,GALLERY.z-1,true));
  assert.ok(!walkable(0,RZ,false));
  for(const {x,z} of COLUMNS)assert.ok(!walkable(x,z,false));
});
test('the team stands clear of the columns, the bull, the chariot, the awnings and your first view',()=>{
  assert.equal(STANDS.length,9);
  for(const [x,z] of STANDS){
    assert.ok(walkable(x,z,false)&&held(x,z));
    for(let u=-RX;u<=RX;u+=0.1)assert.ok(Math.hypot(u-x,charge(u).z-z)>2);
    assert.ok(z>START||Math.abs(x)/(START-z)>0.7);
  }
  // Nobody follows a raider onto the wheel tracks or under the linen.
  for(let t=3;t<54;t+=0.1){const {x,z}=chariot(t);assert.ok(!held(x*0.92,z*0.92))}
  for(const {x,z} of TRAPS)assert.ok(!held(x,z));
});
test('all eight archways have depth, the pen has bars and shots can clear unfinished stonework',()=>{
  const o=new Vector3(0,1,0);
  assert.equal(courses.length,BAYS);
  for(let b=0;b<BAYS;b++){
    const [x,z]=oval(b),d=new Vector3(x,0,z).normalize(),r=Math.hypot(x,z);
    assert.equal(wallFloor(x,z),wallTop(b));
    const dist=wallDistance(o.setY(0.4),d,80,false);
    assert.ok(dist!==null);
    assert.ok(Math.abs(dist-r-(b%6?0:4.85))<0.25);
    assert.equal(wallDistance(o,d,r-1,false),null);
    assert.equal(wallDistance(o.setY(wallTop(b)+0.1),d,80,false),null);
  }
  assert.ok(wallDistance(o.setY(1),new Vector3(-1,0,0),80,true)!<RX+0.1);
  assert.ok(wallDistance(o.setY(RIM-0.4),new Vector3(0,0,-1),80,false)!<RZ);
  const d=new Vector3(0,0,-1);
  assert.equal(columnDistance(o.setY(1.36),d,35),null);
  assert.ok(Math.abs(columnDistance(o.setY(1),d,35)!-19.06)<1e-5);
});
test('archers climb onto finished stone and come down to the edge without a jump',()=>{
  for(const b of [...LEDGES,0,6,12]){
    assert.ok(LEDGES.includes(b)===b%6>0&&wallTop(b)>=1.7);
    assert.ok(Math.abs(ledgeFloor(b,LIP)-wallTop(b))<1e-9);
    // He starts out of sight below the top, but never under the ground.
    assert.ok(ledgeFloor(b,climb(b))<ledgeFloor(b,brink(b))-1.5&&ledgeFloor(b,climb(b))>0);
    for(let out=LIP;out<climb(b);out+=0.01)assert.ok(Math.abs(ledgeFloor(b,out+0.01)-ledgeFloor(b,out))<0.07);
  }
  assert.ok(WAVES.every(([,,groups])=>groups.some(([,type])=>type==='stands')),'they come in every wave');
});
test('the charge and the chariot avoid the drums and the team stays inside after its turn',()=>{
  const clear=(x:number,z:number)=>assert.ok(COLUMNS.every(c=>Math.hypot(c.x-x,c.z-z)>2.2));
  for(let x=-RX;x<=RX;x+=0.1)clear(x,charge(x).z);
  for(let t=0;t<54;t+=0.03){
    const {x,z,yaw}=chariot(t);
    const prev=chariot(Math.max(0,t-0.03));
    assert.ok(Math.hypot(prev.x-x,prev.z-z)<0.4);
    clear(x,z);
    if(t>0.7)assert.ok(inside(x,z,1.4));
    clear(x+3*Math.sin(yaw),z+3*Math.cos(yaw));
  }
});
