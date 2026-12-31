// Where the round is fought. The menu map, site paths and single-file hashes all agree. index.html sets PLACE before anything
// runs and hands it to the workers.
import type {XZ} from './types.ts';
export type Place='desert'|'mountain-gates'|'ship'|'arena'|'home';
export const PLACE=((globalThis as {PLACE?: string}).PLACE||'desert') as Place;
export const HOME=PLACE==='home';
export const ARENA=PLACE==='arena';
export const GATES=PLACE==='mountain-gates';
// The Crossing: a strait where you protect a drifting ship. Its plan is in strait.ts.
export const SHIP=PLACE==='ship';
// Both have green ground, houses and several posts to choose from, and share how those are made.
export const GREEN=GATES||SHIP;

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
export const PERCHES: Perch[]=SHIP?[{name:'Lighthouse',x:-98,z:-103,y:17},{name:'Wreck',x:-50,z:-110,y:3.4},{name:'Pier',x:36,z:-99,y:1.9},{name:'Harbour',x:110,z:-108,y:9},{name:'Rock',x:42,z:-222,y:9}]:[{name:'West crag',x:-66,z:-147,y:21},{name:'East crag',x:84,z:-124,y:27},{name:'River rock',x:50,z:-171,y:13}];
// The one post across the water, from which you see the side of the ship that the others do not. -1 elsewhere.
export const ROCK=PERCHES.findIndex(p=>p.name==='Rock');
export const SHELF=3.7;
// Two tower foundations out in the strait, one on each side of the merchant ship's course.
export const ISLANDS: XZ[]=[[-68,-127],[64,-157]];
// Which way a crag looks, and where you stand on it: up at the breastwork, or its own edge would hide the field.
export const facing=(p: Perch)=>SHIP?Math.atan2(p.x-LOOK[p.name][0],p.z-LOOK[p.name][1]):Math.atan2(p.x-4,p.z+118);
export const LOOK: Record<string,XZ>={Lighthouse:[-70,-175],Wreck:[-30,-160],Pier:[20,-150],Harbour:[70,-160],Rock:[30,-124]};
export const stand=(p: Perch): XZ=>[p.x-Math.sin(facing(p))*2.35,p.z-Math.cos(facing(p))*2.35];
// The houses: middle, turn, width, depth and height of the walls. Every door looks at the ledge.
export interface House{x:number;z:number;ry:number;w:number;d:number;h:number;door:number;kind:'bakery'|'store'|'crew'|'home'|'barn'}
export const HOUSES: House[]=SHIP?[
  {x:0,z:-54,ry:.06,w:6.4,d:4.8,h:2.4,door:1,kind:'crew'},
  {x:-19,z:-53,ry:.22,w:7.2,d:5,h:2.5,door:-1.2,kind:'store'},
  {x:21,z:-53.5,ry:-.16,w:6.2,d:4.8,h:2.4,door:.8,kind:'home'},
  {x:-38,z:-57,ry:.4,w:5.8,d:4.6,h:2.35,door:.6,kind:'home'},
  {x:42,z:-56,ry:-.3,w:7,d:5,h:2.5,door:0,kind:'barn'},
  // around the harbour, their doors to the water
  {x:117,z:-64,ry:3.59,w:5.6,d:4.6,h:2.35,door:.6,kind:'home'},
  {x:131,z:-60.5,ry:3.26,w:6.4,d:4.8,h:2.45,door:-.9,kind:'home'},
  {x:150,z:-61,ry:3.04,w:6,d:4.8,h:2.4,door:.8,kind:'home'},
  {x:160.5,z:-66,ry:2.84,w:5.6,d:4.6,h:2.35,door:0,kind:'home'}
]:[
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
  protect:'Protect the caravan',goal:'Keep the raiders away from the wagons until dawn.',survive:'Survive and protect the caravan',safe:'The caravan is safe',lost:'Caravan lost',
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
  protect:'Protect the village',goal:'Keep its people alive until the raiders give up.',survive:'Survive and protect the village',safe:'The village is safe',lost:'Nobody is left',
  won:'The raiders give up, and the road home is open.',
  own:'Your own bolt killed the last villager, so shoot clear of them.',
  onager:()=>'',
  burned:'The raiders killed everyone in the village, so stop them before they get close.',
  ram:'', // No engines come here, so this and the two like it are never said.
  hit:'Your bolt hit the village',stone:'',signal:'A standard-bearer by the stream',
  ramNote:'Fire archers and sappers go for your towers. Knife runners go for the people.',
  charge:'Village',guard:'Village guard',mound:'Crag',laying:'Climbing to the pass'
};
const ship: typeof desert={
  protect:'Bring all eight to safety',goal:'Keep the ship afloat until she passes between the harbour beacons.',survive:'Keep the ship afloat',safe:'Everyone is safe',lost:'The ship is lost',
  won:'All eight made it ashore. The guards shut the gate behind them. Once the mast is mended, the ship will take you west.',
  own:'Your own bolt sank the ship with everyone on board, so shoot clear of her.',
  onager:()=>'',
  burned:'The ship sank short of the harbour. Watch for boarding hooks, fire ships and archers on the beach.',
  ram:'', // Nothing on wheels comes here, so this and the two like it are never said.
  hit:'Your bolt hit the ship',stone:'',signal:'A standard-bearer on one of the boats',
  ramNote:'Fire ships are coming. Shoot the oil jars on them while they are far away.',
  charge:'Ship',guard:'Ship guard',mound:'Post',laying:'Letting in the sea'
};
const arena: typeof desert={
  protect:'Survive the arena',goal:'One life each. Hold out together until the gates open.',survive:'Survive together',safe:'You survived',lost:'You fell in the arena',
  won:'The gates open, and your team walks out onto the road to Rome.',
  own:'',onager:()=>'',burned:'',ram:'',hit:'',stone:'',signal:'',ramNote:'',
  charge:'Arena',guard:'Guard',mound:'Gallery',laying:'Raising the stands'
};
const home: typeof desert={
  ...arena,protect:'The Last Duel',goal:'Tacfarinas followed you home. Find him before he finds you.',safe:'You are home',lost:'You fell at home',
  won:'You hang the arbalest by the door. There is fresh bread and wine on the table.',
  charge:'Home',mound:'Farmhouse',laying:'Sowing the wheat'
};
export const SAY=HOME?home:ARENA?arena:SHIP?ship:GATES?village:desert;
// The build puts these on the loading screen, under the names index.html has for the places.
export const MISSION=Object.fromEntries(Object.entries({'':desert,'mountain-gates':village,ship,arena,home}).map(([k,o])=>[k,[o.protect,o.goal]]));
export const STORY=HOME?[
  'You said goodbye to the last of your comrades this morning. By late afternoon you can see the red roof of your farm in the hills of Tuscany.',
  'A bolt buries itself in the gate. Somewhere in the fields an arbalest clicks.',
  'Tacfarinas lost his army, his ships and his chariot. He has followed you here alone.',
  'Crouch in the wheat. Listen for his footsteps. Break a clay pot to draw him away. When it is over, walk to your front door.'
]:ARENA?[
  'The masons left Pula’s arena half built. A gate slams behind you and your nine comrades.',
  'It will take the masons five minutes to raise it. Tacfarinas has men in the stands and more in the passages below.',
  'You have one arbalest and 100 bolts, and nobody gets a second life. Take cover behind the columns or shoot from the gallery.',
  'Hold out together until the gate opens.'
]:SHIP?[
  'After years of battle on the borders of the Roman world, you are on the long road home from the far east, back to your family.',
  'Beyond the mountains you reach the sea. A merchant ship was to take your group across the strait, but raiders found her first. Her mast is broken, and the current carries her towards the village.',
  'Six passengers and two sailors are trapped aboard. While some raiders row out to take the ship, others land on the beach to cut off her escape.',
  'You have your fellow legionaries, one arbalest and 100 bolts. Bring all eight to the village alive.'
]:[
  'After years of battle on the borders of the Roman world, you are on the long road home from the far east, back to your family.',
  'High up at the Mountain Gates, a small village took your group in. Its people gave you food, a fire and a place to sleep.',
  'They have no soldiers of their own, and raiders are coming down the pass.',
  'You have your fellow legionaries, one arbalest and 100 bolts. Protect the people who fed you, then keep going home.'
];
// The map in way-home.svg and the addresses of its places. The desert is also the front page.
export const SPOTS: Record<Place,string>={desert:'at-caravan','mountain-gates':'at-village',ship:'at-ship',arena:'at-arena',home:'home'};
const NAMES: Record<Place,string>={desert:'caravan','mountain-gates':'village',ship:'ship',arena:'arena',home:'home'};
// The road home: where a win takes you. Home is the end of it.
export const NEXT: Record<Place,Place|null>={desert:'mountain-gates','mountain-gates':'ship',ship:'arena',arena:'home',home:null};
export const SPOT=SPOTS[PLACE];
// The site has a page for each. The single file, or a copy under any other path, tells them apart after the #, where flags
// such as light may stand too.
export function address(at: {pathname:string;search:string;hash:string},to: Place,flags=true): string{
  const site=/^\/((mountain-gates|village|ship|arena|caravan|home)\/?)?$/.test(at.pathname),rest=flags?at.hash.replace(/^#/,'').replace(/[-,&]?\b(mountain-gates|village|ship|arena|caravan|home)\b/,'').replace(/^[-,&]/,''):'';
  const hash=[rest,to!=='desert'&&!site?NAMES[to]:''].filter(Boolean).join('&');
  return (site?'/'+NAMES[to]:at.pathname)+at.search+(hash&&'#'+hash)
}
