import * as T from 'three';
import {V,clamp,lerp,rnd} from './core.ts';
import {height,STATION} from './world.ts';
import {SAY} from './place.ts';
import {engine} from './engines.ts';
import {arrival} from './tactics.ts';
import {curve} from './routes.ts';
import {near as around,depth} from './bodies.ts';
import {RAM,ONAGER,BALLISTA,RELIEVE} from './game/rules.ts';
import type {Accept, Engine, EngineType, Husk, RaiderType, Snd, Vec, XZ} from './types.ts';
import type {Tower} from './towers.ts';

const ground=(x: number,z: number)=>V(x,height(x,z),z);
const live=(h: Husk) =>h.st!=='dead';
const working=(h: Husk) =>h.st==='crew'; // A wounded man leaves the engine to shoot back.
const TREAD=.57; // Wheel radius over the iron tyre
const SLOTS={ram:[[-1.92,-1],[1.92,-1],[-1.92,1],[1.92,1]],onager:[[-2.05,.9],[2.05,.9],[2.05,-1.65]],ballista:[[-1.7,1.6],[1.7,1.6],[1.25,-1.95]]};
const radius=8;
// Raiders with free hands may take over a ram whose pushers are all dead, or an onager, once.
const HAULERS=['husk','glint','sling','lob'];
// What the engines ask of the rest of the game.
interface Host{recruit:(type: RaiderType,p: Vec)=>Husk;raiders:()=>Husk[];breach:(p: Vec)=>void;feed:(text: string)=>void;alarm:(still: ()=>boolean)=>void;snd:Snd;dust:(p: Vec,n?: number,s?: number)=>void;smoke:(p: Vec)=>void;hurtTower:(w: Tower,n: number)=>void;damageConvoy:(n: number)=>void;bolt:(from: Vec,to: Vec)=>void}
interface Stone{mesh:T.Mesh;start:Vec;aim:Vec;w?:Tower;t:number;duration:number}
interface Cloud{p:Vec;life:number;emit:number}
export function siege(scene: T.Scene,{recruit,raiders,breach,feed,alarm,snd,dust,smoke,hurtTower,damageConvoy,bolt}: Host){
  const engines: Engine[]=[],stones: Stone[]=[],clouds: Cloud[]=[];
  const rock=new T.DodecahedronGeometry(.38,1),stone=new T.MeshStandardMaterial({color:0x675347,roughness:1});
  // Kept hidden in the scene so its shader is ready before the first volley.
  const spare=new T.Mesh(rock,stone);spare.visible=false;scene.add(spare);
  // Only query the detailed timber mesh for shots near a machine.
  const ray=new T.Raycaster();
  function intercept(o: Vec,d: Vec,max: number,accept: Accept){
    for(const m of engines){
      const p=m.p;
      if(p.x<Math.min(o.x,o.x+d.x*max)-4||p.x>Math.max(o.x,o.x+d.x*max)+4||
         p.z<Math.min(o.z,o.z+d.z*max)-5||p.z>Math.max(o.z,o.z+d.z*max)+5)continue;
      ray.set(o,d);ray.far=max;
      m.group.updateMatrixWorld(true);
      const hit=ray.intersectObject(m.group,true).find(q=>q.object.visible);
      if(hit)accept(hit.distance,'wood',{engine:m})
    }
  }
  // A point on the engine, turned with it.
  function beside({p,group}: Pick<Engine,'p'|'group'>,dx: number,dz: number){
    const c=Math.cos(group.rotation.y),s=Math.sin(group.rotation.y);
    return ground(p.x+dx*c+dz*s,p.z+dz*c-dx*s)
  }
  // Build and show one engine of each type behind the loading screen. Making a model takes long
  // enough to be felt in a fight. Returns the way to take them down again.
  function rehearse(){
    const all=(Object.keys(SLOTS) as EngineType[]).map((type: EngineType) =>{const {group}=engine(type);group.position.copy(ground(0,-60));group.traverse(m=>{m.frustumCulled=false});scene.add(group);return group});
    return ()=>all.forEach(group=>scene.remove(group))
  }
  // Engines roll in from hiding with the crew pushing. `near` sets one down in place.
  function deploy(type: EngineType,side=0,near=false){
    const way=arrival(type,side),way0=near?[]:way.route,[x,z]=near?way.route.at(-1)!:way.start;
    const route=way0.length?curve([x,z],way0):[],m=engine(type),p=m.group.position;m.group.rotation.order='YXZ';
    p.copy(ground(x,z));scene.add(m.group);if(route.length)m.group.rotation.y=Math.atan2(route[0][0]-x,route[0][1]-z);
    const ram=type==='ram',crew: Husk[]=[];
    for(const [dx,dz] of SLOTS[type]){
      const h=recruit('husk',beside({p,group:m.group},dx,dz));
      h.st='crew';h.machine=type;h.dx=dx;h.dz=dz;crew.push(h)
    }
    engines.push({...m,p,crew,type,route,goal:way0.slice(),round:{x,z,r:2.6},boxes:[],pace:way.pace,slots:crew.map((h: Husk) =>[h.dx,h.dz]),helpers:[],wait:ram?0:type==='onager'?ONAGER.setup:BALLISTA.setup,kick:0} as Partial<Engine> as Engine);
    settle(engines.at(-1)!);
    if(near)ready(engines.at(-1)!);else feed({ram:'Ram sighted beyond the arches',onager:'Onager rolling in',ballista:'Ballista rolling in'}[type])
  }
  function ready(m: Engine){
    const {p,type}=m;dust(p,12,1.5);
    if(type==='onager')alarm(()=>engines.includes(m)&&m.crew.some(working));
    feed(type==='ram'?'Ram advancing · shoot the men pushing it':type==='onager'?'Onager deploying · shoot the crew':'Ballista readying · take cover')
  }
  // Heavy frames ease round to a new heading.
  function swing(group: T.Group,to: number,k: number){
    const turn=to-group.rotation.y;
    group.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-k))
  }
  // Stand the frame on its four wheels and note the ground it covers.
  function settle(m: Engine){
    const {p,group,wheels}=m,[x,z]=[Math.abs(wheels[0].position.x),Math.abs(wheels[0].position.z)];
    const at=(a: number,b: number)=>{const q=beside(m,a*x,b*z);return q.y},fl=at(-1,1),fr=at(1,1),bl=at(-1,-1),br=at(1,-1);
    p.y=(fl+fr+bl+br)/4;
    group.rotation.x=Math.atan((bl+br-fl-fr)/(4*z));group.rotation.z=Math.atan((fr+br-fl-bl)/(4*x));
    const ry=group.rotation.y,c=Math.cos(ry),s=Math.sin(ry);
    m.round.x=p.x;m.round.z=p.z;
    m.boxes=m.room.map(([u,v,hx,hz])=>({x:p.x+u*c+v*s,z:p.z+v*c-u*s,hx,hz,c,s,r:Math.hypot(hx,hz),top:9}))
  }
  // Each wheel turns by the ground its own rim covers: forward travel, less or more of it on
  // the inside or outside of a turn, and opposite ways when the frame turns on the spot.
  function tread(m: Engine,x: number,z: number,yaw: number){
    const ry=m.group.rotation.y,mid=(ry+yaw)/2,go=(m.p.x-x)*Math.sin(mid)+(m.p.z-z)*Math.cos(mid);
    for(const w of m.wheels)w.rotation.z+=(go-w.position.x*(ry-yaw))/TREAD
  }
  // Another engine in the way: wait behind one that is moving, go around one that is not.
  function yields(m: Engine){
    const {p,route}=m,[x,z]=route[Math.min(4,route.length-1)],l=Math.hypot(x-p.x,z-p.z)||1,dx=(x-p.x)/l,dz=(z-p.z)/l;
    for(const o of engines){
      if(o===m||m.passed===o)continue;
      const u=o.p.x-p.x,v=o.p.z-p.z,ahead=u*dx+v*dz,side=u*dz-v*dx;
      if(ahead<=0||ahead>14||Math.abs(side)>5)continue;
      if(o.route.length&&o.crew.some(working)){if(ahead<9)return true;continue}
      // Under the aqueduct the only way around is the next arch.
      const arch=Math.abs(o.p.z+193+o.p.x*.185)<9,gap=arch?9.2:6.4,line=-193-o.p.x*.185;
      const ways: XZ[][]=[-1,1].map(k=>arch?[[o.p.x+k*gap,line-9],[o.p.x+k*gap,line+9]]
        :[[o.p.x+dz*k*gap-dx*3,o.p.z-dx*k*gap-dz*3],[o.p.x+dz*k*gap+dx*3,o.p.z-dx*k*gap+dz*3]]);
      const cost=(w: XZ[])=>w.reduce((n,[a,b])=>n+around(a,b).reduce((s: number,q)=>s+Math.max(0,depth(q,a,b,2.4)),0),0)*10+Math.hypot(w[0][0]-p.x,w[0][1]-p.z);
      const way=ways.sort((a,b)=>cost(a)-cost(b))[0],end=way[1];
      m.goal=m.goal.filter(([a,b])=>(a-end[0])*dx+(b-end[1])*dz>2);
      if(!m.goal.length)m.goal=[end];else m.goal=[...way,...m.goal];
      m.route=curve([p.x,p.z],m.goal);m.passed=o;return false
    }
    return false
  }
  // One stretch of the way in. Returns the ground speed.
  function roll(m: Engine,dt: number,rate: number){
    if(yields(m))return 0;
    const {p,group,route}=m,[x,z]=route[0],dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),go=Math.min(d,m.pace*rate*dt);
    if(d>.05)swing(group,Math.atan2(dx,dz),dt*5);
    if(d>.01){p.x+=dx/d*go;p.z+=dz/d*go}
    if(rnd()<dt*5)dust(p,2,.9);
    if(d-go<.05){route.shift();if(!route.length)ready(m)}
    return go/dt
  }
  function volley(m: Engine,towers: Tower[]){
    const {p,type}=m,isBolt=type==='ballista';
    const targets=towers.filter(w=>w.grow>=1&&w.m.position.distanceTo(p)<=(isBolt?BALLISTA.reach:ONAGER.reach));
    // Stones go to tall towers while any is in reach. Concentrate them on a breach. Ballista crews seek occupied decks.
    targets.sort((a,b)=>isBolt?b.men.length-a.men.length:
      +a.low-+b.low||a.hp-b.hp||b.men.length-a.men.length||a.m.position.distanceTo(p)-b.m.position.distanceTo(p));
    const w=targets[0],aim=w?w.m.position.clone():STATION.clone();
    aim.y+=!w?1:w.low?1.4:4;
    const guard=isBolt&&targets.flatMap(t=>t.men).find((h: Husk) =>live(h)&&!h.gone);
    if(guard){aim.copy(guard.p);aim.y+=1.3}
    else if(isBolt&&!w)aim.x+=2;
    m.face=Math.atan2(aim.x-p.x,aim.z-p.z);
    const start=p.clone();start.y+=isBolt?2.12:4.25;
    if(isBolt){
      bolt(start,aim);snd('xbow',p,{g:3,rank:'key'})
    }else{
      const mesh=new T.Mesh(rock,stone);
      mesh.castShadow=true;mesh.position.copy(start);scene.add(mesh);
      stones.push({mesh,start,aim,w,t:0,duration:3.8});
      snd('wood',p,{g:3,rank:'key'});feed(w?'Stone inbound · clear the tower':SAY.stone)
    }
    m.kick=.32;m.wait=isBolt?BALLISTA.reload:ONAGER.reload
  }
  // A ram: one decision per lost crew, a few nearby raiders volunteer, or all leave it.
  // An onager: two or three always come, but only once, and only after it has reached its place.
  function rally(m: Engine,dt: number){
    const ram=m.type==='ram';
    if(m.abandoned||m.struck||!ram&&(m.relieved||m.route.length)||(m.call-=dt)>0)return;
    const near=raiders().filter((h: Husk) =>HAULERS.includes(h.type)&&(h.st==='run'||h.st==='cover')&&
      !h.gate&&!h.grudge&&!(h.scare>0)&&!h.foe&&!h.haul&&h.p.distanceTo(m.p)<(ram?RAM.rally:RELIEVE.rally));
    if(near.length<(ram?1:RELIEVE.least))return;
    m.call=rnd(1,2.5);
    // Math.random, unlike the seeded rnd, differs between page loads.
    if(!ram)m.relieved=true;
    else if(Math.random()>=RAM.willing){m.abandoned=true;feed('Raiders abandon the ram');return}
    near.sort((a,b)=>a.p.distanceTo(m.p)-b.p.distanceTo(m.p));
    const free=m.slots.map((_,i)=>i);
    for(const h of near.slice(0,2+Math.floor(Math.random()*(ram?3:2)))){
      // Prefer places on the volunteer's own side of the engine.
      const gap=(i: number)=>beside(m,m.slots[i][0],m.slots[i][1]).distanceTo(h.p);
      free.sort((a,b)=>gap(a)-gap(b));
      Object.assign(h,{st:'run',haul:m,place:free.shift(),sp:4.4,blade:0,draw:0,aimAt:null,av:null,stuck:0,last:null});
      m.helpers.push(h)
    }
    feed('Raiders running to the '+m.type)
  }
  function approach(m: Engine){
    const {p}=m,c=Math.cos(m.group.rotation.y),s=Math.sin(m.group.rotation.y);
    m.helpers=m.helpers.filter((h: Husk) =>live(h)&&h.haul===m);
    for(const h of m.helpers){
      const [dx,dz]=m.slots[h.place],side=Math.sign(dx);
      h.tgt=beside(m,dx,dz);
      // Where he is, seen from the engine: u to its side, v to its front.
      const x=h.p.x-p.x,z=h.p.z-p.z,u=x*c-z*s,v=x*s+z*c;
      if(u*side<0){
        // Go around the back instead of through the timber.
        const behind=v<-3.4;
        h.tgt=beside(m,side*(behind?2.3:-2.3),-4.4)
      }else if(Math.hypot(h.tgt.x-h.p.x,h.tgt.z-h.p.z)<.5){
        Object.assign(h,{st:'crew',machine:m.type,dx,dz,haul:null,look:0});
        m.crew[h.place]=h;
        if(m.disabled){
          m.disabled=false;
          if(m.type==='ram')feed('Ram moving again · shoot the pushers');
          else{m.wait=Math.max(m.wait,ONAGER.setup);feed('Onager manned again · shoot the crew')}
        }
      }
    }
  }
  function step(dt: number,towers: Tower[]){
    for(const m of engines){
      if(m.type!=='ballista')approach(m);
      const {crew,p,group,arm,type}=m,workers=crew.filter(working);
      if(!workers.length){
        if(!m.disabled){feed('Crew down · '+type+' stopped');m.disabled=true;m.call=type==='ram'?rnd(1,2.5):rnd(...RELIEVE.delay)}
        if(type!=='ballista'&&!m.helpers.length)rally(m,dt);
        continue
      }
      const rate=workers.length/crew.length;
      if(!m.route.length)m.wait-=dt*rate;m.kick=Math.max(0,m.kick-dt);
      const ram=type==='ram';
      let speed=0;const {x:x0,z:z0}=p,yaw=group.rotation.y;
      if(m.route.length)speed=roll(m,dt,rate);
      else if(ram){
        swing(group,0,dt*2);
        // Judge by the ground left, not by the last move: time nearly stops when a shot lands.
        const left=-70-p.z,travel=Math.min(left,dt*RAM.pace*rate);
        if(left>.001){
          p.z+=travel;speed=dt?travel/dt:0;
          if(rnd()<dt*5)dust(p,2,.7)
        }else if(!m.struck){
          m.struck=true;m.kick=.32;snd('wood',p,{g:3,rank:'key'});dust(ground(p.x,p.z+4),14,2);breach(ground(p.x,p.z+3.4))
        }
        arm.position.z=Math.sin(m.kick/.32*Math.PI)*.95
      }else{
        // Face the wagons while setting up, then whatever was shot at last.
        swing(group,m.face??=Math.atan2(STATION.x-p.x,STATION.z-p.z),dt*2);
        if(m.wait<=0)volley(m,towers);
        if(type==='onager')arm.rotation.x=-1.14*clamp((ONAGER.reload-m.wait)/10)*clamp(m.wait/.25);
        else arm.visible=m.wait<2
      }
      tread(m,x0,z0,yaw);settle(m);
      for(const h of workers){
        const c=Math.cos(group.rotation.y),s=Math.sin(group.rotation.y);
        const x=p.x+h.dx*c+h.dz*s,z=p.z+h.dz*c-h.dx*s;
        const ease=1-Math.exp(-dt*12);
        h.p.x=lerp(h.p.x,x,ease);h.p.z=lerp(h.p.z,z,ease);h.p.y=height(h.p.x,h.p.z);h.v=speed;h.ph=(h.ph+speed*dt*.55)%1;
        const turn=(ram||m.route.length?group.rotation.y:Math.atan2(p.x-x,p.z-z))-h.yaw;
        h.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*ease;h.aim=.35;h.cr=ram||m.route.length?.15:.28+.23*Math.sin(h.t*2.7)
      }
    }
    for(let i=stones.length-1;i>=0;i--){
      const b=stones[i],p=b.mesh.position,t0=b.t,w=towers.includes(b.w!)?b.w:null;let down=false;
      b.t+=dt;b.mesh.rotation.x+=dt*4;
      // Short steps, so it breaks on the first timber it meets instead of deep inside the tower.
      // If the tower is already gone, it flies on to the ground.
      for(let k=1;k<5&&!down;k++){
        const f=lerp(t0,b.t,k/4)/b.duration;
        p.lerpVectors(b.start,b.aim,f);p.y+=4.9*b.duration**2*f*(1-f);
        down=b.w?!!w?.meets(p)||p.y<height(p.x,p.z)+.2:f>=1
      }
      if(!down)continue;
      if(w)hurtTower(w,ONAGER.tower);else if(!b.w)damageConvoy(ONAGER.caravan);
      dust(p,24,2.4);snd('stone',p,{g:3,rank:'key'});scene.remove(b.mesh);stones.splice(i,1)
    }
    for(let i=clouds.length-1;i>=0;i--){
      const c=clouds[i];
      if((c.life-=dt)<=0){clouds.splice(i,1);continue}
      if((c.emit-=dt)<=0){smoke(c.p);c.emit=.08}
    }
  }
  function blocked(w: Tower,h: Husk){
    const dx=h.p.x-w.x,dz=h.p.z-w.z;
    return clouds.some(({p})=>{
      const f=clamp(((p.x-w.x)*dx+(p.z-w.z)*dz)/(dx*dx+dz*dz||1));
      return Math.hypot(w.x+f*dx-p.x,w.z+f*dz-p.z)<radius
    })
  }
  function screen(p: Vec){clouds.push({p:p.clone(),life:9,emit:0});feed('Smoke · towers lose sight')}
  function reset(){
    for(const m of engines){scene.remove(m.group);m.dispose()}
    for(const b of stones)scene.remove(b.mesh);
    engines.length=stones.length=clouds.length=0
  }
  return {rehearse,intercept,engines,stones,clouds,deploy,step,screen,blocked,reset}
}
