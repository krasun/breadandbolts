// The training board at the back of the camp: planks hung on ropes from a beam, with three painted aims.
import * as T from 'three';
import {V,hullMat} from './core.ts';
import {Timber,cord,coil,nail,sheet} from './wagons.ts';
import {arrowGeo} from './weapons.ts';
import {height} from './world.ts';
import type {Vec} from './types.ts';
export const PLACE=[-4,15];
const W=1.75,H=.82,BEAM=2.95,MID=1.42,FACE=.03,oak=0x7a5334,pale=0x9a7149,dark=0x553a27;
// Across, up, radius. Smaller aims are harder.
const AIMS=[[-1.05,-.06,.50],[.18,.10,.36],[1.18,-.02,.24]];
// Share of the radius at which each painted ring ends, from the outside in.
const RINGS=[[1,0x8c2a1e],[.80,0xe2d3ae],[.60,0x1f6f70],[.42,0xe2d3ae],[.24,0xd9a032]];
const wood={m:0,ro:.9,w:.16},limb: [T.Matrix4,Vec,Vec,Vec,T.Quaternion,Vec]=[new T.Matrix4(),V(),V(),V(),new T.Quaternion(),V(0,0,1)];
// A damped spring for one number, in small steps so a slow frame cannot upset it.
const spring=(s: Spring,k: number,c: number,dt: number)=>{for(let t=Math.min(dt,.1);t>0;t-=.008){const h=Math.min(t,.008);s.v+=(-k*(s.x-(s.to||0))-c*s.v)*h;s.x+=s.v*h}};
interface Spring{x:number;v:number;to?:number}
export class Range{
  declare mat: T.Material;
  declare root: T.Group;
  declare hang: T.Group;
  declare board: T.Group;
  declare aims: { g: T.Group; flag: T.Group; r: number; push: { x: number; v: number; }; tx: { x: number; v: number; }; ty: { x: number; v: number; }; rise: { x: number; v: number; to: number; }; up: number; }[];
  declare sway: { x: number; v: number; };
  declare twist: { x: number; v: number; };
  declare bolts: {m: T.Mesh; q: T.Quaternion; at: Vec; d: Vec; t: number}[];
  declare arrow: T.BufferGeometry;
  declare calm: boolean;
  
  constructor(scene: T.Scene){
    const mat=this.mat=hullMat({side:T.DoubleSide}),mesh=(k: Timber,parent: T.Group)=>{const m=k.mesh(mat);parent.add(m);return m};
    const root=this.root=new T.Group(),[x,z]=PLACE;
    root.position.set(x,height(x,z),z);root.rotation.y=Math.atan2(-x,-12.8-z);scene.add(root);
    let k=new Timber();
    for(const e of[-1,1]){
      k.bar([e*2.05,-.5,0],[e*2.05,BEAM+.2,0],.075,{c:oak,...wood,r2:.06},10);
      for(const s of[-1,1])k.bar([e*2.05,-.2,s*.85],[e*2.05,1.55,0],.045,{c:dark,...wood},8);
      coil(k,[e*2.05,1.44,0],[e*2.05,1.62,0],.085,.014,5);coil(k,[e*2.05,BEAM-.1,0],[e*2.05,BEAM+.1,0],.085,.015,5);
      k.box(.42,.26,.42,{p:[e*2.05,.04,0],c:0xb08a63,m:0,w:.16,b:.07})
    }
    k.bar([-2.35,BEAM,0],[2.35,BEAM,0],.06,{c:oak,...wood},10);
    mesh(k,root);
    // Everything below the beam swings from it.
    const hang=this.hang=new T.Group();hang.position.y=BEAM;root.add(hang);
    const board=this.board=new T.Group();board.position.y=MID-BEAM;hang.add(board);
    k=new Timber();
    for(let i=0;i<5;i++){
      const y=-H+.165+i*.327;
      k.box(W*2-[.02,.09,0,.06,.03][i],.315,.045,{p:[[0,.03,-.02,.01,-.03][i],y,0],c:[pale,0x8a6542,0xa07a50,0x80603f,0x977047][i],...wood,b:.008});
      for(const e of[-1.35,1.35])for(const q of[-.08,.08])nail(k,[e,y+q,FACE-.006],[0,0,1],.014)
    }
    for(const e of[-1.35,1.35])k.box(.14,H*2+.02,.05,{p:[e,0,-.045],c:dark,...wood,b:.01});
    for(const e of[-1.35,1.35]){cord(k,[[e,H-.06,0],[e,(BEAM-MID+H)/2,.01],[e,BEAM-MID,0]],.017,{},8);coil(k,[e-.05,BEAM-MID,0],[e+.05,BEAM-MID,0],.072,.016,4)}
    mesh(k,board);
    this.aims=AIMS.map(([ax,ay,r],i)=>{
      const g=new T.Group();g.position.set(ax,ay,FACE);board.add(g);
      const d=new Timber();
      RINGS.forEach(([q,c],n)=>d.cyl(r*q,r*q,.03,{p:[0,0,.012+n*.004],r:[Math.PI/2,0,0],c,m:0,ro:.85,w:.1},36));
      d.tor(r,.016,{p:[0,0,.018],c:0xa58d68,m:0,ro:1,w:.11},36);mesh(d,g);
      // A pennant behind the beam springs up for a bullseye.
      const f=new Timber();f.bar([0,0,0],[0,.62,0],.014,{c:dark,...wood},6);
      f.add(sheet((u: number,v: number)=>[.012+u*.42,.60-v*.26*(1-u)-u*.13,.02*Math.sin(u*6)],10,4),{c:0xe0a83a,m:0,ro:1,w:.12});
      const flag=new T.Group();flag.position.set(ax,BEAM+.05,-.07);root.add(flag);mesh(f,flag);flag.visible=false;
      return {g,flag,r,push:{x:0,v:0},tx:{x:0,v:0},ty:{x:0,v:0},rise:{x:0,v:0,to:0},up:0}
    });
    this.sway={x:0,v:0};this.twist={x:0,v:0};this.bolts=[];this.arrow=arrowGeo();this.calm=true;
    root.updateMatrixWorld(true)
  }
  // Where the walls of the player's path should be.
  get solid(){const c=Math.cos(this.root.rotation.y),s=Math.sin(this.root.rotation.y);return[-2,-1.2,-.4,.4,1.2,2].map(u=>({x:PLACE[0]+u*c,z:PLACE[1]-u*s,r:.45}))}
  // Distance along a ray to the board, or null. `aim` holds the painted aim it meets.
  trace(o: Vec,d: Vec,max: number){
    if(Math.abs(o.x-PLACE[0])>max+4||Math.abs(o.z-PLACE[1])>max+4)return null;
    const [inv,p,q]=limb;inv.copy(this.board.matrixWorld).invert();
    p.copy(o).applyMatrix4(inv);q.copy(d).transformDirection(inv);
    if(Math.abs(q.z)<1e-6)return null;
    const t=(FACE-p.z)/q.z;if(t<0||t>max)return null;
    const x=p.x+q.x*t,y=p.y+q.y*t;if(Math.abs(x)>W||Math.abs(y)>H)return null;
    const aim=q.z<0?AIMS.findIndex(([a,b,r])=>Math.hypot(x-a,y-b)<=r):-1;
    return {t,aim}
  }
  // Take a bolt: it stays in the wood, the board swings and the struck aim rebounds.
  // Returns how far from the centre it hit, 0 to 1, or null for bare planks.
  hit(p: Vec,d: Vec,force: number,aim: number | undefined){
    const [inv,local,dir,,,Z]=limb;
    inv.copy(this.board.matrixWorld).invert();local.copy(p).applyMatrix4(inv);dir.copy(d).transformDirection(inv);
    const side=Math.sign(dir.z)||-1,A=this.aims[aim!];
    this.sway.v-=side*(.75-.25*local.y)*force;this.twist.v+=side*local.x*.55*force;this.calm=false;
    let off: number | null=null;
    if(A){
      const [ax,ay,r]=AIMS[aim!],u=(local.x-ax)/r,v=(local.y-ay)/r;off=Math.min(1,Math.hypot(u,v));
      A.push.v-=1.5*force;A.tx.v-=v*7*force;A.ty.v+=u*7*force;
      if(off<=RINGS.at(-1)![0]){A.rise.to=1;A.up=1.8;A.flag.visible=true}
      local.x-=ax;local.y-=ay;local.z-=FACE
    }
    const m=new T.Mesh(this.arrow,this.mat);m.castShadow=true;m.scale.setScalar(1.12);
    m.position.copy(local).addScaledVector(dir,-.74);m.quaternion.setFromUnitVectors(Z,dir);
    (A?A.g:this.board).add(m);
    this.bolts.push({m,q:m.quaternion.clone(),at:local.clone(),d:dir.clone(),t:0});
    if(this.bolts.length>12)this.bolts.shift()!.m.removeFromParent();
    return off
  }
  step(dt: number){
    if(this.calm)return;
    let live=0;const feel=(s: Spring,k: number,c: number)=>{spring(s,k,c,dt);live=Math.max(live,Math.abs(s.x-(s.to||0)),Math.abs(s.v)*.1)};
    feel(this.sway,9.5,.75);feel(this.twist,26,1.5);
    this.hang.rotation.set(this.sway.x,this.twist.x*.5,0);
    for(const a of this.aims){
      feel(a.push,420,9);feel(a.tx,330,7);feel(a.ty,330,7);
      a.up-=dt;if(a.up<=0)a.rise.to=0;feel(a.rise,120,11);
      a.g.position.z=FACE+Math.max(-.02,a.push.x)+.02*Math.abs(a.tx.x)+.02*Math.abs(a.ty.x);
      a.g.rotation.set(a.tx.x,a.ty.x,0);
      const pop=1+Math.min(.12,Math.abs(a.push.x)*1.6);a.g.scale.set(pop,pop,1);
      a.flag.rotation.z=(1-a.rise.x)*-1.75;a.flag.scale.setScalar(Math.max(.01,Math.min(1,a.rise.x*1.4)));
      a.flag.visible=a.up>0||a.rise.x>.03;if(a.up>0)live=1
    }
    for(const b of this.bolts)if(b.t<.7){
      // The shaft quivers about its buried point.
      b.t+=dt;live=1;const w=b.t<.7?.05*Math.exp(-b.t*7)*Math.sin(b.t*95):0;
      limb[4].setFromAxisAngle(limb[1].set(1,0,0),w);b.m.quaternion.copy(limb[4]).multiply(b.q);
      b.m.position.copy(b.at).addScaledVector(limb[2].copy(b.d).applyQuaternion(limb[4]),-.74)
    }
    if(live<.0015){this.calm=true;for(const s of[this.sway,this.twist,...this.aims.flatMap(a=>[a.push,a.tx,a.ty])])s.x=s.v=0}
    this.root.updateMatrixWorld(true)
  }
  reset(){
    for(const b of this.bolts)b.m.removeFromParent();this.bolts.length=0;
    for(const a of this.aims){a.up=0;for(const s of[a.push,a.tx,a.ty,a.rise])s.x=s.v=0;a.rise.to=0}
    this.sway.x=this.sway.v=this.twist.x=this.twist.v=0;this.calm=false;this.step(.001)
  }
}
