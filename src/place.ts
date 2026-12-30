// Where the round is fought. The desert is the game. The village at the Mountain Gates, a pass on the road home, opens from
// the map in the menu, at /village, or with #village in the single file. index.html sets PLACE before anything
// runs and hands it to the workers.
import type {XZ} from './types.ts';
export type Place='desert'|'mountain-gates';
export const PLACE=((globalThis as {PLACE?: string}).PLACE||'desert') as Place;
export const GATES=PLACE==='mountain-gates';

// ---------- the pass ----------
// The river crosses the valley where the aqueduct stands in the desert. LEVEL: its surface.
export const LEVEL=.03;
// How far from its middle the river is wade-deep, and where its banks end.
export const RIVER=[5,12.5] as const;
export const stream=(x: number)=>-193-.185*x+3*Math.sin(x*.045);
// The broken bridge on the road: its middle and the way it points, as [x, z, turn].
export const BRIDGE=[-13.6,-192,-.22] as const;
export const underBridge=(x: number,r=0)=>x>-19.5-r&&x<-7.6+r;
// The goat path: a ledge along the east wall, from the ford down to the village, as [x, z, height].
export const GOAT: [number,number,number][]=[[62,-214,.8],[66,-203,.1],[69,-186,6],[71,-162,12.5],[66,-130,13.5],[58,-105,8.5],[47,-87,1.5]];
// How far a point lies from the path, and how high the path is there.
export function goat(x: number,z: number): [away: number,y: number]{
  let best=1e9,y=0;for(let i=1;i<GOAT.length;i++){const [a,b,c]=GOAT[i-1],[d,e,f]=GOAT[i],u=d-a,v=e-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v))),r=Math.hypot(x-a-u*t,z-b-v*t);if(r<best){best=r;y=c+(f-c)*t}}
  return [best,y]
}
// Stacks of logs above the field, and the way each one rolls (0 is south, a quarter turn is east).
export const PILES: [x: number,z: number,yaw: number][]=[[60.6,-124,-1.75],[65.4,-156,-1.6],[-57,-118,1.5]];
// Posts on the mountains to choose from, much closer to the raiders than the ledge: [x, z, height of the shelf].
export interface Perch{name:string;x:number;z:number;y:number}
export const PERCHES: Perch[]=[{name:'West crag',x:-66,z:-147,y:21},{name:'East crag',x:84,z:-124,y:27},{name:'River rock',x:50,z:-171,y:13}];
export const SHELF=3.7;
// Which way a crag looks, and where you stand on it: up at the breastwork, or its own edge would hide the field.
export const facing=(p: Perch)=>Math.atan2(p.x-4,p.z+118);
export const stand=(p: Perch): XZ=>[p.x-Math.sin(facing(p))*2.35,p.z-Math.cos(facing(p))*2.35];
// The houses: middle, turn, width, depth and height of the walls. Every door looks at the ledge.
export interface House{x:number;z:number;ry:number;w:number;d:number;h:number;door:number;kind:'bakery'|'store'|'crew'|'home'|'barn'}
export const HOUSES: House[]=[
  {x:-6,z:-58.6,ry:.10,w:7.4,d:5,h:2.35,door:1.5,kind:'bakery'},
  {x:14.2,z:-58.8,ry:-.12,w:6.6,d:5,h:2.4,door:-1.2,kind:'store'},
  {x:-15.6,z:-54.4,ry:.34,w:5.2,d:4.4,h:2.3,door:.7,kind:'crew'},
  {x:24.6,z:-55.4,ry:-.36,w:6,d:4.8,h:2.4,door:.9,kind:'home'},
  {x:35,z:-63.4,ry:-.62,w:6.2,d:4.8,h:2.5,door:0,kind:'barn'},
  {x:-34.4,z:-59,ry:.55,w:5.6,d:4.6,h:2.35,door:-.8,kind:'home'}
];
// A point given in the frame of a house: u along its front, v out of the front wall.
export const at=(o: {x:number;z:number;ry:number},u: number,v: number): XZ=>
  [o.x+u*Math.cos(o.ry)+v*Math.sin(o.ry),o.z+v*Math.cos(o.ry)-u*Math.sin(o.ry)];
export const doorstep=(o: House,out: number)=>at(o,o.door,o.d/2+out);

// ---------- words ----------
const desert={
  protect:'Protect the caravan',survive:'Survive and protect the caravan',safe:'The caravan is safe',lost:'Caravan lost',
  won:'Dawn breaks, and the caravan rolls on down the salt road.',
  own:'Your own bolt finished the caravan, so shoot clear of the wagons.',
  onager:(what: string)=>what+' before the wagons burned, so shoot the onager crews first.',
  burned:'The wagons burned, so keep raiders and fire away from them.',
  ram:'The ram blew the caravan apart, so kill its pushers and anyone who replaces them.',
  hit:'Your bolt hit the caravan',stone:'Stone inbound · caravan',signal:'A standard-bearer by the aqueduct',
  ramNote:'A ram is coming. Shoot the men pushing it before they reach your wagons.',
  charge:'Caravan',guard:'Wagon guard',mound:'Mine entrance',laying:'Laying the salt road'
};
const village: typeof desert={
  protect:'Protect the village',survive:'Survive and protect the village',safe:'The village is safe',lost:'Nobody is left',
  won:'The raiders give up, and the road home is open.',
  own:'Your own bolt killed the last villager, so shoot clear of them.',
  onager:()=>'',
  burned:'The raiders killed everyone in the village, so stop them before they get close.',
  ram:'', // No engines come here, so this and the two like it are never said.
  hit:'Your bolt hit the village',stone:'',signal:'A standard-bearer by the stream',
  ramNote:'Fire archers and sappers go for your towers. Knife runners go for the people.',
  charge:'Village',guard:'Village guard',mound:'Crag',laying:'Climbing to the pass'
};
export const SAY=GATES?village:desert;
export const STORY=[
  'After years of battle on the borders of the Roman world, you are on the long road home from the far east, back to your family.',
  'High up at the Mountain Gates, a small village took your group in. Its people gave you food, a fire and a place to sleep.',
  'They have no soldiers of their own, and raiders are coming down the pass.',
  'You have your fellow legionaries, one arbalest and 100 bolts. Protect the people who fed you, then keep going home.'
];
// The mark of each place on the menu's map, which shows every one (way-home.svg), and its address. Each is named after what
// you protect there. The desert is also the front page.
export const SPOTS: Record<Place,string>={desert:'at-caravan','mountain-gates':'at-village'};
const NAMES: Record<Place,string>={desert:'caravan','mountain-gates':'village'};
export const SPOT=SPOTS[PLACE];
// The site has a page for each. The single file, or a copy under any other path, tells them apart after the #, where flags
// such as light may stand too.
export function address(at: {pathname:string;search:string;hash:string},to: Place,flags=true): string{
  const site=/^\/((mountain-gates|village|caravan)\/?)?$/.test(at.pathname),rest=flags?at.hash.replace(/^#/,'').replace(/[-,&]?\b(mountain-gates|village|caravan)\b/,'').replace(/^[-,&]/,''):'';
  const hash=[rest,to!=='desert'&&!site?NAMES[to]:''].filter(Boolean).join('&');
  return (site?'/'+NAMES[to]:at.pathname)+at.search+(hash&&'#'+hash)
}
