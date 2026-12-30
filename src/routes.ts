// The ways in, kept apart from the world so that scenery can stay clear of them.
// Newcomers gather behind rocks 270 to 340 m out, where neither the ledge nor any tower can
// see even a siege engine, then come around the side. [hiding place, first corner]
import {ARENA,GATES,SHIP} from './place.ts';
import type {Origin, WaveType, XZ} from './types.ts';
export const ORIGINS: Record<Origin,[XZ,XZ]>={
  west:[[-186,-228],[-140,-222]],northwest:[[-82,-292],[-60,-282]],
  northeast:[[86,-326],[62,-314]],east:[[186,-284],[140,-262]]
};
// The way in for a shield wall or an engine: around the rock, straight through one arch, then on.
// Every engine that can share the field has its own arch and its own place to stand.
// Onagers stop within reach of an arbalest tower on the forward foundations, but not of an archer tower.
export type Way=[from: Origin,pace: number,...corners: XZ[]];
export const ARRIVALS: Partial<Record<WaveType,Record<string,Way>>>={
  onager:{'-1':['west',4.4,[-41.4,-206],[-41.4,-177],[-30,-150]],0:['northwest',4.4,[-4.6,-208],[-4.6,-182],[-2,-145]],1:['northeast',4.4,[32.2,-216],[32.2,-188],[30,-150]]},
  ballista:{0:['northwest',4.2,[-13.8,-206],[-13.8,-184],[-9,-153]]},
  ram:{0:['northeast',4.4,[24,-296],[8,-255],[4.6,-212],[4.6,-178],[4.4,-156]]},
  wall:{'-8':['northwest',4.6,[-13.8,-206],[-13.8,-186],[-8,-167]],'-21':['northwest',4.6,[-23,-204],[-21,-167]],21:['northeast',4.6,[23,-214],[21,-167]]}
};
// No engine gets up to the Mountain Gates, and the broken bridge stands in the way of one of the shield walls.
if(GATES){
  delete ARRIVALS.onager;delete ARRIVALS.ballista;delete ARRIVALS.ram;
  ARRIVALS.wall!['-8']=['northwest',4.6,[-3.6,-207],[-3.6,-184],[-8,-167]]
}
// Everyone comes by boat to the Crossing, see game/boats.ts.
if(SHIP||ARENA)for(const k in ARRIVALS)delete ARRIVALS[k as WaveType];
// After the last corner the ram and the shield walls go straight on to these lines.
const ONWARD: Partial<Record<string,number>>={ram:-66,wall:-113};
const LANES: {type:string;line:XZ[];half:number}[]=[];
for(const [type,ways] of Object.entries(ARRIVALS))for(const [from,,...rest] of Object.values(ways)){
  const line=[...ORIGINS[from],...rest],end=line.at(-1);
  if(ONWARD[type])line.push([end![0],ONWARD[type]!]);
  LANES.push({type,line,half:type==='wall'?1.7:2.7})
}
export {LANES};
// Distance from a point to the segment a-b.
export function toSegment(x: number,z: number,[ax,az]: number[],[bx,bz]: number[]){
  const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-ax-dx*t,z-az-dz*t)
}
export const onLanes=(x: number,z: number,r: number)=>LANES.some(({line,half})=>line.some((p,i: number)=>i&&toSegment(x,z,line[i-1],p)<half+r));
// Engines turn on fixed axles, so round every corner into a curve they can follow.
export function curve(from: XZ,points: XZ[]){
  const line=[from,...points],out: XZ[]=[];
  for(let i=1;i<line.length-1;i++){
    const [a,b,c]=[line[i-1],line[i],line[i+1]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.hypot(c[0]-b[0],c[1]-b[1]);
    const cut=Math.min(7,l*.45,n*.45),p=b.map((v: number,k)=>v+(a[k]-v)*cut/(l||1)),q=b.map((v: number,k)=>v+(c[k]-v)*cut/(n||1));
    for(let j=0;j<=10;j++){const t=j/10;out.push(b.map((v: number,k)=>(1-t)**2*p[k]+2*t*(1-t)*v+t*t*q[k]) as XZ)}
  }
  out.push(line.at(-1)!);return out
}
