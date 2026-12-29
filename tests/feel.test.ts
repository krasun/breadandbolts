import assert from 'node:assert/strict';
import test from 'node:test';
import {resetFeel,move,award,miss,advance,impact,spread,settle,fade,slowmo,pace,WINDOW} from '../src/feel.ts';
import type {Feel, HitPart, Shot} from '../src/types.ts';

function state(){
  const s={p:{x:0,z:0},yaw:0,hits:0} as Feel;
  resetFeel(s);
  return s;
}

test('movement and braking cover the same distance at different frame rates',()=>{
  const positions=[30,60,144].map(fps=>{
    const s=state();
    for(let i=0;i<fps;i++)move(s,1/fps,6,0,()=>true);
    const d=s.p.x;
    for(let i=0;i<fps;i++)move(s,1/fps,0,0,()=>true);
    assert.ok(s.p.x>d && s.p.x-d<.33 && s.speed<.001);
    return s.p.x;
  });
  assert.ok(Math.max(...positions)-Math.min(...positions)<1e-6)
});

test('hitting a boundary cancels only the blocked velocity',()=>{
  const s=state();
  move(s,.05,3,3,(x,z)=>x<=0);
  assert.equal(s.vx,0);
  assert.ok(s.vz>0 && s.p.z>0)
});

test('only unaided long shots earn the arbalest bonus',()=>{
  for(const [unaided,part,distance,bonus] of [
    [true,'body',75,true],[false,'body',80,false],[true,'body',70,false],[true,'bal',80,false]
  ] as [boolean,HitPart,number,boolean][]){
    const arrow={who:'p',unaided} as Shot;
    award(state(),arrow,part,distance,true);
    assert.equal(arrow.perfect,bonus)
  }
});

test('streaks count once per bolt and ignore friendly fire',()=>{
  const s=state();
  for(let i=0;i<6;i++)award(s,{who:'p'} as Shot,'body',25,true);
  miss(s,{who:'g'} as Shot);
  const arrow={who:'p',unaided:true} as Shot;
  award(s,arrow,'body',80,true);
  award(s,arrow,'body',80,true);
  miss(s,arrow);
  assert.equal(s.chain,7);
  assert.equal(s.hits,7);
  miss(s,{who:'p'} as Shot);
  assert.equal(s.chain,0);
  assert.equal(s.bestChain,7)
});

test('a plain wound counts as a hit but shows no icon',()=>{
  const s=state();
  assert.equal(award(s,{who:'p'} as Shot,'leg',30,false),'');
  assert.equal(s.hits,1);
  assert.equal(s.reward,0);
  assert.equal(award(s,{who:'p'} as Shot,'shield',30,false),'shield');
  assert.ok(s.reward>0)
});

test('impact timing is bounded, does not stack and uses simulation time for expiry',()=>{
  const s=state();
  award(s,{who:'p'} as Shot,'bal',0,true);
  impact(s,.25);
  const light=s.stop;
  impact(s,1,true);
  for(let i=0;i<10;i++)impact(s,.2);
  assert.ok(s.stop>light && s.stop<=.061);
  advance(s,.05,0);
  assert.equal(s.ttl,WINDOW);
  advance(s,WINDOW,WINDOW);
  assert.equal(s.chain,0)
});

test('sitting beats crouching beats standing, and moving is worse than any of them',()=>{
  const s={speed:0,air:0,cr:0,foc:0} as Feel;
  for(const foc of [0,1]){
    const stand=spread({...s,foc}),crouch=spread({...s,foc,cr:1}),sit=spread({...s,foc,cr:2});
    assert.ok(sit>0 && sit<crouch && crouch<stand && stand<=.004);
    // Top speeds from game/player.ts: seated, focused, crouched, walking, sprinting.
    for(const [speed,cr] of [[.7,2],[1,0],[2,1],[4.1,0],[6,0]])assert.ok(spread({...s,foc,speed,cr})>1.5*stand)
  }
  assert.ok(spread({...s,foc:1})<spread(s));
  const walk=spread({...s,speed:4.1}),run=spread({...s,speed:6});
  assert.ok(run>walk && spread({...s,air:1})>run);
  // A quick tap of the crouch key gives no instant bonus.
  assert.ok(spread({...s,cr:.1})>.9*spread(s))
});

test('the aim circles glide to the real spread without overshoot, and fade as they widen',()=>{
  const ends=[30,60,144].map(fps=>{
    const s=state();
    Object.assign(s,{cr:0,foc:0,air:0});
    const rest=spread(s);
    for(let i=0;i<fps;i++)settle(s,1/fps);
    assert.ok(Math.abs(s.wide-rest)<1e-6);
    s.air=1;
    let last=s.wide;
    settle(s,1/fps);
    assert.ok(s.wide>last&&s.wide<.5*spread(s));
    for(let i=1;i<fps/2;i++){last=s.wide;settle(s,1/fps);assert.ok(s.wide>=last&&s.wide<=spread(s))}
    assert.ok(s.wide>.98*spread(s));
    s.air=0;
    for(let i=0;i<fps/6;i++){last=s.wide;settle(s,1/fps);assert.ok(s.wide<last&&s.wide>rest)}
    return s.wide
  });
  assert.ok(Math.max(...ends)-Math.min(...ends)<1e-6);
  assert.equal(fade(.004),1);
  assert.equal(fade(.0002),1);
  assert.ok(fade(.02)<1&&fade(.049)<fade(.02)&&fade(.08)>.3)
});

test('headshots are named and slow time longer than other kills',()=>{
  const s=state(),arrow={who:'p'} as Shot;
  assert.equal(award(s,arrow,'head',30,true),'head');
  assert.equal(award(s,arrow,'head',30,true),'head');
  assert.equal(pace(s),1);
  slowmo(s,false);const body=s.slow;
  slowmo(s,true);
  assert.ok(s.slow>body && pace(s)<.3);
  slowmo(s,false);
  assert.ok(s.slow>body);
  advance(s,s.slow-.1,0);
  assert.ok(pace(s)>.3 && pace(s)<1);
  advance(s,1,0);
  assert.equal(pace(s),1)
});
