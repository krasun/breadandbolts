import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {G,SPEED} from '../src/game/rules.ts';
import {ballistics,terrainEntry} from '../src/physics.ts';
import {sightPoint} from '../src/sight.ts';

const field=ballistics(G,(p,d,len)=>{
  const t=terrainEntry(p,d,len,()=>0);
  return t===null?null:{t,part:'ground'}
});
function aim(pitch: number){
  const direction=new Vector3(Math.cos(pitch),Math.sin(pitch),0);
  const origin=new Vector3(0,1.7,0).addScaledVector(direction,.5);
  return [origin,direction.multiplyScalar(SPEED),{who:'p'}] as const
}

test('raising the sight from a low post lifts the guide above distant ground',()=>{
  const low=aim(.0195),high=aim(.04);
  assert.equal(Math.round(field.predict(...low)!.point.x),96);
  const a=sightPoint(field,...low),b=sightPoint(field,...high);
  assert.equal(a.hit,null);
  assert.equal(b.hit,null);
  assert.ok(a.point.y>0 && b.point.y>a.point.y+1.4);
  assert.ok(Math.abs(b.point.x-75*Math.cos(.04))<1e-6);
  assert.equal(sightPoint(field,...aim(-.1)).hit?.part,'ground');
});

test('a distant obstruction takes precedence over the drop guide',()=>{
  const wall=ballistics(G,(p,d,len)=>{
    const t=(95-p.x)/d.x;
    return t>=0&&t<=len?{t,part:'wall'}:null
  });
  const marker=sightPoint(wall,...aim(.04));
  assert.equal(marker.hit?.part,'wall');
  assert.equal(marker.point.x,95);
});
