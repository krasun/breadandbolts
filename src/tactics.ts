import {V,rnd,clamp} from './core.ts';
import {height,STATION,OBST} from './world.ts';
import {ORIGINS,ARRIVALS} from './routes.ts';
import {free} from './bodies.ts';
import {GATES,GOAT,ROCK,SHIP,underBridge} from './place.ts';
import type {Aim, GameState, Husk, Origin, Vec, WaveType, XZ} from './types.ts';
import type {Tower} from './towers.ts';

// Score both edges of each ruin at decision time. Prefer progress toward
// the convoy, avoid exposed lanes, and spread squads over unoccupied cover.
export function takeCover(h: Husk,sites: Vec[],raiders: Husk[],towers: Tower[]){
  let chosen=null,cost=Infinity;
  const remaining=h.p.distanceTo(STATION);
  for(const q of sites){
    const distance=q.distanceTo(STATION);
    if(!SHIP&&distance>remaining-5||q.distanceTo(h.p)<7)continue;
    for(const side of [-1,1]){
      const x=q.x+side*2.05,z=q.z-2.5;
      if(OBST.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+.55)**2)||!free(x,z,.45))continue;
      const run=Math.hypot(h.p.x-x,h.p.z-z);
      let score=run+(SHIP?0:.36*distance)+rnd(0,4);
      for(const w of towers){
        const d=Math.hypot(w.x-x,w.z-z);
        if(d<3.7){score=Infinity;break}
        score+=clamp(1-d/w.range)*w.men.length*5
      }
      for(const peer of raiders){
        if(peer===h||peer.st==='dead'||!peer.tgt)continue;
        const d2=(peer.tgt.x-x)**2+(peer.tgt.z-z)**2;
        if(d2<2){score=Infinity;break}
        if(d2<36)score+=6;
      }
      if(score<cost){chosen=V(x,height(x,z),z);cost=score}
    }
  }
  return chosen
}

// The nearest free place behind a ruin for someone just shot at, or null if none is close.
export function hideout(h: Husk,sites: Vec[],raiders: Husk[],towers: Tower[],reach=15){
  let chosen=null,best=reach;
  for(const q of sites)for(const side of [-1,1]){
    const x=q.x+side*2.05,z=q.z-2.5,run=Math.hypot(h.p.x-x,h.p.z-z);
    if(run>=best||!free(x,z,.45)||OBST.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+.55)**2)||
      towers.some(w=>Math.hypot(w.x-x,w.z-z)<3.7)||
      raiders.some(o=>o!==h&&o.st!=='dead'&&o.tgt&&(o.tgt.x-x)**2+(o.tgt.z-z)**2<2))continue;
    chosen=V(x,height(x,z),z);best=run
  }
  return chosen
}

// Another place to shoot at the player from, a short run away: beside a ruin if possible, or else a
// few metres to one side. clear(x,z) tells whether a shot from there would arrive. Null if none would.
export function flank(h: Husk,player: Vec,sites: Vec[],raiders: Husk[],towers: Tower[],clear: (x: number, z: number) => boolean){
  const px=h.p.x-player.x,pz=h.p.z-player.z,n=Math.hypot(px,pz)||1,spots: { x: number; z: number; score: number; }[]=[];
  const home=Math.min(22,h.p.distanceTo(STATION)-.5);
  const consider=(x: number,z: number,bonus: number)=>{
    const run=Math.hypot(h.p.x-x,h.p.z-z),far=Math.hypot(player.x-x,player.z-z);
    if(run<3.5||run>16||far<Math.min(45,n-.5)||far>(h.type==='sling'?Math.max(112,n):n+6)||
      Math.hypot(STATION.x-x,STATION.z-z)<home||!free(x,z,.45)||
      OBST.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+.55)**2)||towers.some(w=>Math.hypot(w.x-x,w.z-z)<3.7))return;
    let score=run*.3-bonus+rnd(4);
    for(const o of raiders){
      if(o===h||o.st==='dead')continue;
      const q=o.st==='run'&&o.tgt||o.p,d=(q.x-x)**2+(q.z-z)**2;
      if(d<2)return;
      if(d<16)score+=3
    }
    spots.push({x,z,score})
  };
  for(const q of sites)for(const side of [-1,1])consider(q.x+side*2.05,q.z-2.5,6);
  for(let i=0;i<10;i++){
    const side=(i%2?1:-1)*rnd(4,9),back=rnd(-3,3);
    consider(h.p.x+(px*back-pz*side)/n,h.p.z+(pz*back+px*side)/n,0)
  }
  const best=spots.sort((a,b)=>a.score-b.score).slice(0,8).find(q=>clear(q.x,q.z));
  return best?V(best.x,height(best.x,best.z),best.z):null
}

// How much more the archers in the boats want you while you stand on the Rock.
const ROCK_DRAW=.4;
// Pick a target before drawing and commit to it through the release.
export function chooseTarget(h: Husk,towers: Tower[],s: GameState): Aim{
  if(h.type==='lob')return towers.filter(w=>w.grow>=1&&!w.burn&&w.m.position.distanceTo(h.p)<85).sort((a,b)=>b.men.length-a.men.length)[0]||'c';
  if(GATES&&h.keen&&rnd()<.72)return 'c';
  const reach=!s.dead&&(h.type!=='sling'||h.p.distanceTo(s.p)<115);
  if(h.type==='sling'&&reach&&s.view==='archer'&&(s.pose!==2||rnd()<.3))return 'p';
  const marksman=h.type==='glint'||h.type==='chief';
  const exposed=s.pose!==2&&s.view==='archer';
  // On the Rock you stand among the boats, so their archers pick you more often.
  const amid=h.boat&&s.mound&&s.perch===ROCK?ROCK_DRAW:0;
  const scores={c:1.1+rnd(.45),p:(exposed?.76:.22)+(marksman?.55:0)+amid+rnd(.74)};
  let target: Aim=reach&&scores.p>scores.c?'p':'c',score=scores[target as 'p' | 'c'];
  for(const tower of towers){
    const dist=Math.hypot(h.p.x-tower.x,h.p.z-tower.z);
    if(tower.grow<1||dist>72)continue;
    const threat=.83+(1-dist/72)*.47+.11*tower.men.length+.35*(1-(tower.low?tower.life:tower.hp/100))+rnd(.36);
    if(threat>score){score=threat;target=tower}
  }
  return target
}

export const PACE=5.4;
const span=(from: XZ,...pts: XZ[])=>{let n=0;for(const p of pts){n+=Math.hypot(p[0]-from[0],p[1]-from[1]);from=p}return n};
export const origin=(side: number): Origin=>side<0?'west':side>0?'east':rnd()<.5?'northwest':'northeast';
// Seconds a runner needs from hiding to the arches.
export const lead=(from: Origin,pace=PACE)=>span(...ORIGINS[from],[{west:-41,northwest:-9,northeast:0,east:32}[from],-194])/pace;
export function arrival(type: WaveType,key=0){
  const [from,pace,...rest]=ARRIVALS[type]![key]||ARRIVALS[type]![0],[hide,corner]=ORIGINS[from];
  return {start:hide,route:[corner,...rest],pace,lead:span(hide,corner,...rest)/pace}
}
// Where a newcomer waits out of sight.
export const hiding=(type: WaveType,side: number,from: Origin)=>ARRIVALS[type]?arrival(type,side).start:ORIGINS[from][0];
export const wallLane=(wave: number) =>wave===3?21:wave===4?-21:-8;

// Route reinforcements behind actual piers, then through adjacent arches.
export function entry(side: number,actors: Husk[],from: Origin | null,high=false){
  const lanes=side===-1?[4,5,6,7]:side===1?[12,13,14,15]:[8,9,10,11];
  let best,space=-1;
  for(const i of lanes){
    const x=-92+i*9.2,z=-176-i*1.7;
    let clearance=25+rnd(4);
    for(const h of actors)if(h.st!=='dead')clearance=Math.min(clearance,(h.p.x-x)**2+(h.p.z-z+5)**2);
    if(clearance>space){best={x,z};space=clearance}
  }
  const {x,z}=best!,dir=GATES&&underBridge(x-4.6)?1:GATES&&underBridge(x+4.6)?-1:rnd()<.5?1:-1;
  const gate=V(x+dir*4.6,0,z-2.8);
  if(!from)return {start:V(x,height(x,z-5),z-5),route:[gate]};
  const [[u,v],[p,q]]=ORIGINS[from];let sx,sz,room=-1;
  // Others may still be waiting there: take a clear spot, or else the roomiest one found.
  for(let i=0;i<30&&room<1;i++){
    const a=u+rnd(-4,4),b=v+rnd(-3,3);let gap=Infinity;
    for(const h of actors)if(h.st!=='dead')gap=Math.min(gap,Math.hypot(h.p.x-a,h.p.z-b));
    if(gap>room){sx=a;sz=b;room=gap}
  }
  const corner=V(p+rnd(-3,3),0,q+rnd(-3,3)),start=V(sx,height(sx!,sz!),sz);
  // At the Mountain Gates every other raider from the east takes the goat path above the field.
  if(GATES&&side===1&&(rnd()<.5||high))return {start,route:[corner,...GOAT.map(([x,z])=>V(x+rnd(-.7,.7),0,z))]};
  return {start,route:[corner,gate]}
}
// Open ground south of the arches where a standard-bearer shows himself: clear of ruins
// and towers. The ledge is high, so only towers and things close to him can hide him from it.
export function openGround(){
  let p;
  for(let i=0;i<40;i++){
    const x=rnd(-24,24),z=rnd(-150,-136),n=Math.hypot(x,z+13);p=V(x,height(x,z),z);
    if(free(x,z,.5)&&OBST.every(o=>{
      const t=clamp((o.x*x+(o.z+13)*(z+13))/n**2);
      return !o.tw&&t<.8||Math.hypot(o.x-x*t,o.z+13-(z+13)*t)>o.r+(t<1?.6:2)
    }))break
  }
  return p
}
