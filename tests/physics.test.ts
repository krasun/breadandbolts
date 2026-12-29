import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {ballistics, capsule, terrainEntry} from '../src/physics.ts';
import type {Hit, Shot} from '../src/types.ts';
import type {Query} from '../src/physics.ts';

const v=(...args: number[])=>new Vector3(...args);
const shot=()=>({p:v(0,1,0),v:v(100,0,0),d:v()}) as Shot;
const meet=(t: number)=>({t,part:'wood'}) as Hit;

test('capsules return the first surface, including round ends and parallel rays',()=>{
  const a=v(5,0,0),b=v(5,2,0),d=v(1,0,0);
  assert.equal(capsule(v(0,1,0),d,a,b,.5),4.5);
  assert.equal(capsule(v(5,4,0),v(0,-1,0),a,b,.5),1.5);
  assert.equal(capsule(v(5,1,0),d,a,b,.5),0);
  assert.equal(capsule(v(0,0,0),d,a,a,.5),4.5);
  assert.equal(capsule(v(0,1,.6),d,a,b,.5),null);
  assert.equal(capsule(v(6,1,0),d,a,b,.5),null);
});

test('gravity and travel agree across frame rates',()=>{
  const sim=ballistics(9.8,()=>null);
  for(const fps of [24,30,60,144]){
    const a=shot();
    for(let i=0;i<fps;i++)sim.step(a,1/fps,()=>assert.fail());
    assert.ok(a.p.distanceTo(v(100,-3.9,0))<1e-8);
    assert.ok(a.v.distanceTo(v(100,-9.8,0))<1e-8);
  }
});

test('the landing marker and the live shot both stop at thin cover',()=>{
  const sim=ballistics(9.8,(p,d,len)=>{
    const t=capsule(p,d,v(12,0,0),v(12,2,0),.03);
    return t!==null&&t<=len?meet(t):null;
  });
  const a=shot(),prediction=sim.predict(a.p,a.v,{} as Query);
  assert.ok(Math.abs(prediction!.time-.1197)<1e-7);
  for(let i=0;i<5&&!a.dead;i++)sim.step(a,1/30,()=>true);
  assert.ok(a.dead);
  assert.ok(a.p.distanceTo(prediction!.point)<.006);
});

test('a bolt that breaks a pot can stop on a second surface in the same step',()=>{
  const a=shot(),contacts: number[]=[];
  const sim=ballistics(0,(p,d,len)=>{
    const t=(contacts.length?2:1)-p.x;
    return t>=0&&t<=len?meet(t):null;
  });
  sim.step(a,.033,(a)=>contacts.push(a.p.x)===2);
  assert.deepEqual(contacts,[1,2]);
  assert.ok(a.dead);
});

test('terrain sweep checks the last partial metre and respects its limit',()=>{
  const p=v(0,1.25,0),d=v(0,-1,0),flat=()=>0;
  assert.equal(terrainEntry(p,d,1.2,flat),null);
  assert.ok(Math.abs(terrainEntry(p,d,1.4,flat)!-1.25)<.004);
});
