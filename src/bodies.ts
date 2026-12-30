// Footprints. Everything solid has a circle or a turned box on the ground, and people are
// moved out of them, and off each other, before they are drawn.
import {GREEN} from './place.ts';
import type {Flag, Husk, Solid, SolidShape, XZ} from './types.ts';
const CELL=6,REACH=3.5,grid=new Map<number,Solid[]>(),none: Solid[]=[];
export const SOLIDS: Solid[]=[];
const key=(i: number,j: number)=>i*4096+j;
// Circle {x,z,r} or box {x,z,hx,hz,ry}. rock: people steer around it. top: its height above
// the ground, for falling bodies.
export function solid(o: SolidShape): Solid{
  if(o.hx){o.c=Math.cos(o.ry||0);o.s=Math.sin(o.ry||0);o.r=Math.hypot(o.hx,o.hz!)}
  o.top??=9;SOLIDS.push(o as Solid);
  const n=o.r!+REACH,f=(v: number)=>Math.floor(v/CELL);
  for(let i=f(o.x-n);i<=f(o.x+n);i++)for(let j=f(o.z-n);j<=f(o.z+n);j++){
    const k=key(i,j);grid.has(k)?grid.get(k)!.push(o as Solid):grid.set(k,[o as Solid])
  }
  return o as Solid
}
export const near=(x: number,z: number)=>grid.get(key(Math.floor(x/CELL),Math.floor(z/CELL)))||none;
// How far a disc at x,z reaches into a solid. The way out is left in OUT.
export const OUT={x:0,z:0};
export function depth(o: Solid,x: number,z: number,r: number){
  const dx=x-o.x,dz=z-o.z;
  if(!o.hx){
    const d=Math.hypot(dx,dz);
    if(d>1e-4){OUT.x=dx/d;OUT.z=dz/d}else{OUT.x=1;OUT.z=0}
    return o.r+r-d
  }
  // Into the frame of the box
  const u=dx*o.c!-dz*o.s!,v=dx*o.s!+dz*o.c!,a=Math.abs(u)-o.hx,b=Math.abs(v)-o.hz!;let nu,nv,d;
  if(a>0&&b>0){d=Math.hypot(a,b);nu=Math.sign(u)*a/d;nv=Math.sign(v)*b/d}
  else if(a>b){d=a;nu=Math.sign(u)||1;nv=0}
  else{d=b;nu=0;nv=Math.sign(v)||1}
  OUT.x=nu*o.c!+nv*o.s!;OUT.z=nv*o.c!-nu*o.s!;
  return r-d
}
export const free=(x: number,z: number,r: number)=>near(x,z).every((o: Solid) =>depth(o,x,z,r)<=0);
// Room a person takes up. A shield is wider than the man behind it.
export const girth=(h: Husk) =>h.type==='shield'&&!h.broken?.42:h.type==='chief'?.38:.33;
// Crews hold their places on the engine; men on a deck or a ladder hold theirs.
export const fixed=(h: Husk) =>h.boat||h.st==='crew'||h.tower&&!h.way?.length;
export const skips=(h: Husk,o: Solid)=>
  o.hood&&h.way&&(!h.ally||GREEN&&h.way.length>0)|| // The tower crews live in the hooded wagon.
  // A tower's crew may cross its footing, also on the way out after it falls.
  o.pad&&(h.tower||h.left)&&Math.hypot(o.x-(h.tower||h.left)!.x,o.z-(h.tower||h.left)!.z)<1;
const LIMIT=8; // Metres a second, so that nobody is ever thrown.
export function settle(h: Husk,others: Husk[][],moving: Solid[],dt: number){
  if(h.gone||fixed(h))return;
  const p=h.p,r=girth(h),x0=p.x,z0=p.z;
  for(const list of others)for(const o of list){
    if(o===h||o.gone||o.st==='dead'||Math.abs(o.p.y-p.y)>1.6)continue;
    const need=r+girth(o);let dx=p.x-o.p.x,dz=p.z-o.p.z;
    if(Math.abs(dx)>=need||Math.abs(dz)>=need)continue;
    let d=Math.hypot(dx,dz);if(d>=need)continue;
    if(d<1e-3){dx=Math.cos(h.t*9);dz=Math.sin(h.t*9);d=1}
    const k=(need-Math.min(d,need))*(fixed(o)?1:.6);
    // Give way a little to one side, so two men meeting head-on slip past each other.
    p.x+=(dx/d-dz/d*.35)*k;p.z+=(dz/d+dx/d*.35)*k
  }
  for(let i=0;i<4;i++){
    let hit=false;
    const out=(o: Solid) =>{if(skips(h,o))return;const d=depth(o,p.x,p.z,r);if(d>.001){p.x+=OUT.x*d;p.z+=OUT.z*d;hit=true}};
    for(const o of near(p.x,p.z))out(o);
    for(const o of moving)out(o);
    if(!hit)break
  }
  const dx=p.x-x0,dz=p.z-z0,d=Math.hypot(dx,dz),most=LIMIT*dt;
  if(d>most){p.x=x0+dx/d*most;p.z=z0+dz/d*most}
  return d>0
}
// A way around solid things from a to b, as points to walk to, by A* on a fine grid. A search
// for a runner stops once it has cleared what is close by (far); the rest is open ground.
const STEP=.75;
interface Node{i:number;j:number;g:number;f:number;done?:boolean;from?:Node}
export function path(ax: number,az: number,bx: number,bz: number,{r=.45,far=18,step=STEP,moving=none,skip=()=>false}: {r?:number;far?:number;step?:number;moving?:Solid[];skip?:(o: Solid)=>unknown}={}){
  const seen=new Map<number,Node>(),heap: Node[]=[],id=(i: number,j: number)=>(i+512)*1024+j+512;
  // Someone wedged between two things already stands closer to them than r. His first steps may be as
  // tight as that, or no way out would ever be found.
  const tight=new Map<Solid,number>();for(const o of [...near(ax,az),...moving]){const d=depth(o,ax,az,r);if(d>0)tight.set(o,d)}
  const fits=(o: Solid,x: number,z: number)=>depth(o,x,z,r)<=(tight.size&&Math.hypot(x-ax,z-az)<1.6&&tight.get(o)||0);
  const clear=(x: number,z: number)=>near(x,z).every((o: Solid) =>skip(o)||fits(o,x,z))&&moving.every((o: Solid) =>fits(o,x,z));
  const put=(n: Node)=>{let i=heap.push(n)-1;while(i){const p=(i-1)>>1;if(heap[p].f<=n.f)break;heap[i]=heap[p];i=p}heap[i]=n};
  const take=()=>{
    const top=heap[0],n=heap.pop();if(!heap.length)return top;
    let i=0;for(;;){let c=i*2+1;if(c>=heap.length)break;if(heap[c+1]?.f<heap[c].f)c++;if(heap[c].f>=n!.f)break;heap[i]=heap[c];i=c}
    heap[i]=n!;return top
  };
  const first={i:0,j:0,g:0,f:0};seen.set(id(0,0),first);put(first);
  let end: Node | null=null,best: Node=first,bestLeft=Infinity;
  for(let tries=0;heap.length&&tries<6000;tries++){
    const n=take();if(n.done)continue;n.done=true;
    const x=ax+n.i*step,z=az+n.j*step,left=Math.hypot(bx-x,bz-z);
    if(left<bestLeft){bestLeft=left;best=n}
    if(left<step||n.g>far&&Math.hypot(x-ax,z-az)>far*.6){end=n;break}
    for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){
      if(!a&&!b)continue;
      const i=n.i+a,j=n.j+b,u=ax+i*step,v=az+j*step,k=id(i,j),g=n.g+Math.hypot(a,b)*step,old=seen.get(k);
      if(Math.abs(i)>500||Math.abs(j)>500||old&&old.g<=g||!clear(u,v)||!clear((x+u)/2,(z+v)/2))continue; // Both ends of a step may be clear with a pinch between them.
      const next={i,j,g,f:g+Math.hypot(bx-u,bz-v),from:n};seen.set(k,next);put(next)
    }
  }
  const reached=end&&Math.hypot(bx-ax-end.i*step,bz-az-end.j*step)<step,line: XZ[]=[];
  for(let n=end||best;n?.from;n=n.from)line.unshift([ax+n.i*step,az+n.j*step]);
  if(reached){line.pop();line.push([bx,bz])}
  // Cut the corners the grid left in.
  const open=([a,b]: number[],[c,d]: number[])=>{const n=Math.ceil(Math.hypot(c-a,d-b)/.3);for(let i=1;i<n;i++)if(!clear(a+(c-a)*i/n,b+(d-b)*i/n))return false;return true};
  const out: XZ[]=[];let at: XZ=[ax,az];
  for(let i=0;i<line.length;){let k=line.length-1;while(k>i&&!open(at,line[k]))k--;out.push(at=line[k]);i=k+1}
  return out
}
// Whether h can walk straight to x,z, past everything solid and those in moving.
const open=(h: Husk,x: number,z: number,moving: Solid[])=>{
  const p=h.p,n=Math.ceil(Math.hypot(x-p.x,z-p.z)/.3),r=.4;
  for(let i=1;i<=n;i++){
    const u=p.x+(x-p.x)*i/n,v=p.z+(z-p.z)*i/n;
    if(!near(u,v).every((o: Solid) =>skips(h,o)||depth(o,u,v,r)<=0)||!moving.every((o: Solid) =>depth(o,u,v,r)<=0))return false
  }
  return true
};
// Watches whether a person gets closer to x,z. If he does not for a moment, finds a way around
// before he starts turning in circles, and returns the point to walk to meanwhile, or null while
// the straight way serves. On the way around he has to get closer to its next corner instead.
// Every search that does not help makes him wait longer before the next, up to MOST seconds.
const PATIENCE=.6,DETOUR=1.2,MOST=4;
export function seek(h: Husk,x: number,z: number,dt: number,moving: (h: Husk)=>Solid[],patience=PATIENCE){
  const p=h.p,w=h.nav??={x,z,best:Infinity,idle:0,way:null,tries:0,left:Infinity};
  const fresh=(way?: XZ[] | null)=>{w.way=way?.length?way:null;w.best=Infinity;w.idle=0};
  if(Math.hypot(x-w.x,z-w.z)>3){fresh();w.tries=0;w.left=Infinity} // Somewhere new to go.
  w.x=x;w.z=z;
  const [u,v]=w.way?.[0]||[x,z],l=Math.hypot(u-p.x,v-p.z),left=Math.hypot(x-p.x,z-p.z);
  if(left<w.left-3){w.left=left;w.tries=0}
  if(l<w.best-.4){w.best=l;w.idle=0}else if(!(h.stag>0))w.idle+=dt;
  if(w.idle>Math.min(MOST,Math.max(patience,w.way?DETOUR:0)*(1+w.tries))){
    w.tries++;w.left=Math.min(w.left,left);
    const round={moving:moving(h),skip:(o: Solid) =>skips(h,o)},way=path(p.x,p.z,x,z,round);
    // No way at all, as in a niche with a narrow mouth: look close by again, finer, and only as wide as he is.
    fresh(way.length?way:path(p.x,p.z,x,z,{...round,r:girth(h)+.02,step:.25,far:6}))
  }
  while(w.way&&Math.hypot(w.way[0][0]-p.x,w.way[0][1]-p.z)<.6)fresh(w.way.slice(1));
  // He moves on while thinking, so a corner he can already see past is behind him.
  if(w.way?.length!>1&&open(h,...w.way![1],moving(h)))fresh(w.way!.slice(1));
  return w.way?.[0]||null
}
