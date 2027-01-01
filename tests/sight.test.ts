import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {G,SPEED} from '../src/game/rules.ts';
import {ballistics,terrainEntry} from '../src/physics.ts';
import {aimBolt,createSight} from '../src/sight.ts';
import type {Actors,GameState,Hit,Shot} from '../src/types.ts';

// Exercise the HUD, including pixel rounding and clearing the previous frame.
function setup(height=1.7,fov=24,width=2000,water=false){
  const flags=new Set<string>(),props=new Map<string,string>();
  function toggle(key:string,on:boolean){if(on)flags.add(key);else flags.delete(key)}
  const tip={hidden:true,textContent:'',classList:{toggle},toggleAttribute:toggle,
    style:{left:'',top:'',setProperty:(k:string,v:string)=>props.set(k,v)}};
  Object.assign(globalThis,{innerWidth:width,innerHeight:1148,
    document:{pointerLockElement:{},getElementById:(id:string)=>id==='landing'?tip:{hidden:true}}});
  const camera=new PerspectiveCamera(fov,width/1148,.05,1500);
  camera.position.y=height;
  let wall=Infinity,top=Infinity;
  const flight=ballistics(G,(p,d,len):Hit|null=>{
    const t=terrainEntry(p,d,len,()=>0),cover=(-wall-p.z)/d.z;
    if(cover>=0&&cover<=(t??len)&&p.y+d.y*cover<=top)return {t:cover,part:'wall'};
    return t===null?null:{t,part:water?'water':'ground'}
  });
  const sight=createSight(camera,()=>null,flight);
  function draw(pitch:number,state:Partial<GameState>={},speed=SPEED){
    camera.rotation.x=pitch;
    camera.updateMatrixWorld();
    sight.update({view:'archer',...state} as GameState,{L:[],G:[]} as unknown as Actors,1/60,speed);
    const y=parseFloat(tip.style.top);
    return {hidden:tip.hidden,x:parseFloat(tip.style.left),y,range:parseInt(tip.textContent),
      mid:flags.has('data-path')?y+parseFloat(props.get('--my')!):null}
  }
  // Independently step a live bolt and compare its contact with the HUD.
  function check(pitch:number){
    const marker=draw(pitch);
    const d=camera.getWorldDirection(new Vector3());
    const shot={p:camera.position.clone().addScaledVector(d,.5),v:d.multiplyScalar(SPEED),d:new Vector3(),who:'p'} as Shot;
    for(let i=0;i<7*120&&!shot.dead;i++)flight.step(shot,1/120,()=>true);
    assert.ok(shot.dead&&!marker.hidden);
    const pixel=shot.p.clone().project(camera);
    assert.ok(Math.abs(marker.x-(pixel.x+1)*width/2)<=1);
    assert.ok(Math.abs(marker.y-(1-pixel.y)*574)<=2);
    assert.ok(Math.abs(marker.range-camera.position.distanceTo(shot.p))<.7);
    return marker
  }
  return {draw,check,sight,tip,cover:(range:number,height=Infinity)=>{wall=range;top=height}}
}

test('96 m low shot and focused village ledge both respond to raising aim',()=>{
  for(const height of [1.7,16.7]){
    const {check}=setup(height);
    const a=check(.0195),b=check(.04);
    if(height===1.7)assert.equal(a.range,96);
    assert.ok(b.range>a.range&&b.y>a.y);
    // Camera pans down over the landscape by about 55 px. The tick follows
    // the rising bolt and moves less than the ground at the impact point.
    assert.ok(a.mid&&b.mid&&b.mid>a.mid&&b.mid-a.mid<b.y-a.y);
  }
});

test('near to far sweeps agree with live shots across zoom, water and portrait',()=>{
  for(const fov of [24,58])for(const water of [true,false]){
    const {check}=setup(8,fov,water?480:2000,water);
    let previous=0;
    for(const pitch of [-1.3,-.5,-.2,-.1,-.08,-.06,-.04,0,.04,.08,.12]){
      const marker=check(pitch);
      assert.ok(marker.range>previous);
      previous=marker.range;
    }
  }
});

test('cover, clear sky, reload, command view and reset never leave a stale marker',()=>{
  const {cover,check,draw,sight,tip}=setup();
  cover(95);
  assert.equal(check(.04).range,95);
  cover(5);
  assert.equal(check(.04).mid,null);
  cover(Infinity);
  assert.ok(draw(1.2).hidden);
  assert.ok(!draw(.04).hidden);
  assert.ok(draw(.04,{},0).hidden);
  assert.ok(!draw(.04).hidden);
  assert.ok(draw(.04,{view:'cmd'}).hidden);
  assert.ok(!draw(.04).hidden);
  sight.reset();
  assert.ok(tip.hidden);
});

test('spread and release stay aligned with the dot at every yaw, pitch and lean',()=>{
  const camera=new PerspectiveCamera();
  camera.position.set(40,12,-60);
  const origin=new Vector3(),direction=new Vector3();
  for(const yaw of [0,Math.PI/2,-Math.PI/2,Math.PI,.72]){
    for(const pitch of [-1.3,0,1.2]){
      camera.rotation.set(pitch,yaw,.15,'YXZ');
      camera.updateMatrixWorld();
      for(const [right,up] of [[0,0],[.004,-.004],[-.079,.079]]){
        aimBolt(camera,origin,direction,right,up);
        assert.ok(Math.abs(direction.length()-1)<1e-12);
        assert.ok(origin.sub(camera.position).distanceTo(direction.clone().multiplyScalar(.5))<1e-12);
        direction.transformDirection(camera.matrixWorldInverse);
        assert.ok(Math.abs(direction.x/-direction.z-right)<1e-12);
        assert.ok(Math.abs(direction.y/-direction.z-up)<1e-12);
      }
    }
  }
});

test('a small pitch change clears cover and lowering aim reacquires it immediately',()=>{
  const {cover,check}=setup();
  cover(50,1.7);
  const low=check(.018),high=check(.020);
  assert.equal(low.range,50);
  assert.ok(high.range>90&&high.y>low.y);
  assert.deepEqual(check(.018),low);
});
