import test from 'node:test';
import assert from 'node:assert/strict';
import {WAVES,groups,crowd,steadiness,adapts,form,shift,bearer,BEARER} from '../src/waves.ts';
import type {Group, WaveType} from '../src/types.ts';
const size: Partial<Record<WaveType,number>>={wall:5,ram:4,onager:3,ballista:3};
const count=(list: Group[])=>list.reduce((n: number,[k,type])=>n+k*(size[type]||1),0);
test('each wave sends raiders faster than the one before',()=>{
  const pace=WAVES.map((w,i)=>count(w[2])/((WAVES[i+1]?.[0]??300)-w[0]));
  for(let i=1;i<pace.length;i++)assert.ok(pace[i]>pace[i-1],pace.join(' '))
});
test('every extra human adds raiders, precision and flank marksmen',()=>{
  for(let i=0;i<5;i++)for(let h=1;h<10;h++){
    assert.ok(count(groups(i,h+1))>count(groups(i,h)));
    assert.ok(crowd(i,h+1)>=crowd(i,h)&&steadiness(h+1)<=steadiness(h));
  }
  assert.deepEqual(groups(3),WAVES[3][2]);
  assert.ok(groups(3,3).slice(WAVES[3][2].length).every(g=>Math.abs(g[3]!)===1));
});
test('all groups enter before the next wave clears the queue',()=>{
  WAVES.forEach((w,i)=>{for(let h=1;h<=10;h++)for(const [n,type,t] of groups(i,h))
    assert.ok(t+n*.8+(adapts(i,type,t)?6:0)<(WAVES[i+1]?.[0]??300)-w[0])})
});
test('Caravan wave III separates the first threats without dropping any attackers',()=>{
  const wave=groups(2);
  assert.equal(count(wave),32);
  for(const [type,delay] of [['ram',9],['lob',12],['sapper',22],['smoke',31]] as const){
    assert.equal(wave.find(g=>g[1]===type)![2],delay);
    assert.equal(adapts(2,type,delay),false)
  }
  assert.ok(adapts(2,'sapper',36)&&adapts(2,'lob',25))
});
test('follow-up groups adapt within limits',()=>{
  assert.equal(Math.abs(shift(.5,1)),0);
  assert.equal(shift(1,1),-4);
  assert.equal(shift(0,1),6);
  assert.equal(shift(.5,.2),6);
  for(let c=0;c<.5;c+=.05)assert.ok(shift(1,c)>=0);
  for(let f=0;f<1;f+=.1)for(let c=0;c<1;c+=.1){
    assert.ok(shift(f+.1,c)<=shift(f,c)&&shift(f,c+.1)<=shift(f,c));
  }
  for(let f=.5,i=0;i<50;i++){f=form(f,true);assert.ok(f>.5&&f<=1)}
  assert.ok(!adapts(0,'husk',28)&&!adapts(2,'ram',10)&&!adapts(1,'wall',50)&&!adapts(1,'husk',8)&&adapts(1,'husk',20));
});
test('standard-bearers are occasional and leave time to act before the next wave',()=>{
  const rnd=Math.random;let seen=0;
  for(let i=0;i<4000;i++)for(let w=0;w<5;w++){
    const b=bearer(w,rnd);if(!b)continue;seen++;
    assert.ok(w>0&&w<4&&b[0]>=8&&b[0]+20<WAVES[w+1][0]-WAVES[w][0]&&Math.abs(b[1])===1);
  }
  assert.ok(Math.abs(seen/12000-BEARER.chance)<.05);
});
