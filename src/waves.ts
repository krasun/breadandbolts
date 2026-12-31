// The attack. Every group is [count, type, delay in seconds, side], with side -1 west, 1 east.
// An optional last entry is a one-sentence subheadline for the wave's banner.
// Numbers grow wave by wave, then again for every human beyond the first.
import {ARENA, GATES, HOME, PLACE, SAY, SHIP} from './place.ts';
import type {Group, WaveType} from './types.ts';
export type Wave=[start: number,title: string,groups: Group[],note?: string];
export const WAVES: Wave[]=HOME?[]:ARENA?[
  // Here side is the number of the tunnel, clockwise from north. Marksmen climb up above it, and archers of the 'stands' over the walls on either side.
  [0,'Arena',[[2,'husk',2,0],[3,'knife',9,1],[2,'husk',15,7],[2,'stands',20,1],[3,'knife',25,0],[2,'husk',32,2],[3,'knife',38,5]],'Hold out together for five minutes. Watch the tops of the walls.'],
  [48,'Crossfire',[[1,'glint',0,0],[2,'stands',3,3],[3,'knife',7,3],[2,'husk',13,5],[1,'shield',18,1],[1,'glint',24,7],[2,'stands',28,0],[4,'knife',32,2],[1,'sling',39,0],[2,'husk',43,4]],'Shoot the gold rings to drop the red awnings on the raiders.'],
  [108,'The bull pen',[[1,'shield',0,7],[2,'husk',4,1],[1,'glint',8,3],[2,'stands',11,4],[4,'knife',15,5],[2,'husk',23,0],[1,'stands',28,1],[1,'sling',33,1],[4,'knife',37,7],[1,'glint',43,5],[2,'stands',47,0],[4,'knife',51,3]],'Shoot the latch in the west gate to loose the bull. Stay out of its path.'],
  [171,'No quarter',[[1,'glint',0,1],[2,'stands',2,3],[1,'shield',5,3],[4,'knife',10,7],[1,'sling',15,4],[2,'husk',19,2],[1,'stands',23,0],[4,'knife',27,1],[1,'glint',33,5],[1,'shield',37,7],[2,'stands',41,1],[2,'husk',46,0],[4,'knife',51,3],[1,'sling',56,2],[1,'glint',60,7],[4,'knife',65,5]],'Arbalesters in the stands. Keep moving between shots.'],
  [246,'Tacfarinas',[[1,'chief',0,0],[4,'knife',4,1],[2,'stands',7,4],[2,'husk',11,5],[1,'glint',15,0],[1,'shield',19,3],[4,'knife',24,7],[2,'stands',29,1],[1,'glint',34,2],[2,'husk',38,0],[4,'knife',43,5]],'He rides in from the north. Survive until the gates open.']
]:[
  [45,'Dust on the road',[[2,'husk',0,-1],[3,'husk',7,1],[2,'husk',18,-1],[2,'husk',23,1],[3,'husk',26,1]]],
  [75,'Both sides',[[2,'husk',0,-1],[1,'wall',3],[2,'husk',8,1],[2,'shield',12,-1],[2,'sling',15,1],[2,'husk',20,1],[3,'husk',24,-1],[2,'shield',34,1],[2,'husk',36,1],[2,'husk',40,-1]]],
  // Give the ram the first clear approach. The pass keeps its own opening without engines.
  [125,'Oil and flame',GATES?[
    [2,'lob',0],[2,'husk',5],[2,'sapper',1,1],[1,'smoke',2,-1],[2,'sling',8,-1],[2,'lob',14,-1],[1,'glint',22,1],[2,'sapper',34,-1],[1,'smoke',35,1],[1,'glint',38,-1],[2,'lob',42,1]
  ]:[
    [1,'ram',9],[2,'husk',5],[2,'sling',8,-1],[2,'lob',12],[2,'husk',19,-1],[2,'sapper',22,-1],[2,'lob',25,-1],
    [3,'husk',26,1],[1,'glint',28,1],[1,'smoke',31,-1],[2,'sapper',36,-1],[1,'glint',38,-1],[2,'lob',42,1],[1,'smoke',45,1],[3,'husk',48],[2,'husk',52,-1]
  ],SAY.ramNote],
  [187,'The masked host',[[1,'onager',0,-1],[1,'ballista',4],[2,'glint',0],[3,'husk',3],[1,'wall',8],[2,'sling',10,1],[2,'lob',13,1],[2,'glint',16,-1],[3,'husk',21,1],[3,'husk',28,-1],[2,'sling',34,-1],[2,'husk',38,-1],[2,'glint',42,1],[1,'wall',50],[2,'lob',56,-1],[3,'husk',60,1],[2,'husk',65,-1]]],
  [264,'Tacfarinas',[[1,'chief',0],[1,'onager',0,1],[1,'wall',0],[1,'smoke',1,1],[1,'sapper',2,-1],[2,'glint',3],[3,'husk',6,-1],[2,'sling',7,1],[2,'lob',9,1],[1,'glint',11,1],[1,'glint',11,-1],[3,'husk',14,1],[3,'husk',18,-1]]]
];
// The Mountain Gates see no engines. Archers, hillmen with javelins and packs of knife runners come instead.
if(GATES)([
  [[4,'knife',9,-1],[2,'hill',13,1],[3,'husk',16,-1],[3,'knife',22,1]],
  [[2,'hill',9,1],[3,'husk',12,-1],[5,'knife',17,1],[1,'glint',22,-1],[3,'husk',27,1],[2,'hill',33,-1],[5,'knife',39,-1]],
  [[3,'husk',9,1],[6,'knife',14,-1],[2,'hill',20,1],[2,'glint',24,-1],[4,'husk',29,-1],[6,'knife',36,1],[2,'hill',42,-1],[2,'husk',47,1]],
  [[3,'husk',8,-1],[2,'hill',12,1],[6,'knife',17,1],[4,'husk',25,1],[2,'glint',31,-1],[6,'knife',38,-1],[2,'hill',44,-1],[3,'husk',50,-1],[6,'knife',60,1]],
  [[6,'knife',4,-1],[2,'hill',5,1],[4,'husk',8,1],[6,'knife',13,1],[2,'hill',15,-1],[3,'husk',18,-1]]
] as Group[][]).forEach((g,i)=>{
  WAVES[i][2]=[...WAVES[i][2].filter(([,type,delay])=>!['ram','onager','ballista'].includes(type)&&(type!=='husk'||delay<8)),...g]
});
// Everyone comes by boat to the Crossing, and each entry is a number of boats.
if(SHIP)([
  ['Oars in the water',[[1,'skiff',0,1],[1,'landing',9,-1],[1,'skiff',17,-1]],'Raiders ashore attack you and your towers. Keep the ship afloat.'],
  ['Grappling irons',[[1,'skiff',0,-1],[1,'skiff',4,1],[1,'landing',9,1],[1,'bowmen',16,-1],[1,'skiff',23,1],[1,'javelins',31,-1]]],
  ['Burning tide',[[1,'fireship',0,1],[1,'landing',6,1],[1,'skiff',13,-1],[1,'fireship',19,-1],[1,'bowmen',25,1],[1,'skiff',32,1],[1,'fireship',39,1],[1,'landing',45,-1]],SAY.ramNote],
  ['The blockade',[[2,'skiff',0,1],[1,'javelins',8,-1],[1,'landing',14,1],[1,'fireship',21,1],[1,'skiff',28,-1],[1,'bowmen',35,1],[1,'fireship',42,-1],[2,'skiff',50,1],[1,'fireship',62,1]],'A landing party is heading for the harbour. Stop the archers on the eastern beach.'],
  ['Tacfarinas',[[1,'galley',-16,1],[1,'skiff',2,-1],[1,'fireship',8,1],[1,'skiff',13,1]]]
] as [string,Group[],string?][]).forEach(([title,g,note],i)=>{WAVES[i]=note?[WAVES[i][0],title,g,note]:[WAVES[i][0],title,g]});
// Each extra human draws a squad onto the flanks: runners first, marksmen from wave three.
const SQUAD: [count: number,type: WaveType][][]=SHIP?WAVES.map(()=>[[1,'skiff']]):[[[2,'husk']],[[2,'husk'],[1,'sling']],[[2,'husk'],[1,'sling'],[1,'glint']],[[2,'husk'],[1,'sling'],[2,'glint']],[[3,'husk'],[1,'sling'],[2,'glint']]];
export function groups(wave: number,humans=1){
  const out=[...WAVES[wave][2]];
  for(let k=0;k<humans-1;k++)for(const [i,[n,type]] of SQUAD[wave].entries())
    out.push([n,type,4+(k%4)*6+i*2,(k+i)%2?-1:1]);
  return out
}
// The most regular raiders allowed on the field at once.
export const crowd=(wave: number,humans=1)=>Math.min(66,30+2*Math.max(0,wave)+4*(humans-1));
// Aim error against people: each extra human makes raiders 6% steadier, to a floor of 60%.
export const steadiness=(humans=1)=>Math.max(.6,1-.06*(humans-1));
// Follow-up groups adapt to how the defence is going. Practice, the first wave, wave openings,
// engines, shield walls and Tacfarinas always keep to the schedule.
const FIXED: WaveType[]=['wall','ram','onager','ballista','chief'];
export function adapts(wave: number,type: WaveType,delay: number){
  if(wave<=0||delay<10||FIXED.includes(type))return false;
  // In Caravan wave III keep the first fire archers, sappers and smoke apart.
  if(PLACE==='desert'&&wave===2&&(type==='lob'||type==='sapper'||type==='smoke'))
    return delay!==WAVES[wave][2].find(g=>g[1]===type)?.[2];
  return true
}
// Recent accuracy from 0 to 1, where each bolt counts for a sixth and older ones fade.
export const form=(now: number,hit: boolean)=>now+((hit?1:0)-now)/6;
// Seconds to move a group: up to 4 early for a sharp shot, up to 6 late when bolts miss or the
// caravan is hurt. Even accuracy with a whole caravan leaves the schedule alone, and a caravan
// below half health never draws anyone early.
export function shift(form: number,caravan: number){
  const push=Math.max(-1,Math.min(1,2*(form-.5)-1.5*(1-caravan)));
  return push>0?(caravan<.5?0:-4*push):-6*push
}
// A gilded standard-bearer may come once in each of waves two to four, at an unannounced moment.
// Returns [delay, side], or null when the wave has none.
export const BEARER={chance:.55,stand:10,rally:20,haste:1.6};
export function bearer(wave: number,rnd: () => number){
  if(wave<1||wave>3||rnd()>=BEARER.chance)return null;
  const gap=WAVES[wave+1][0]-WAVES[wave][0];
  return [8+rnd()*(gap-33),rnd()<.5?-1:1]
}
