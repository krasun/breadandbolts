import type * as T from 'three';
import type {EngineType, Husk, RaiderType, Side, Ware} from '../../src/types.ts';
import type {Tower} from '../../src/towers.ts';
// The approved trailer, shot by shot. See README.md in this folder before changing anything.
type Film=Window['G']&{say:(text: string,seconds?: number,number?: string,note?: string)=>void;F?:Record<string,T.IUniform>};
// A first-person shot: when in the round, from which tower, at whom, and the frame of the shot (f, and f2 for a second one).
interface Take{c:number;chain:number;pad:number;shots:number;f:number;f2?:number;d?:number;x?:number;ax?:number;type?:RaiderType;part?:string;id?:number;hp?:number;foc?:number;hold?:number;off?:number;msg?:[string,number,string];near?:[number,number,RaiderType?][]}
window.CHECK=(n: string)=>console.log('check '+n+' '+(G.S.reward>0?document.querySelector('#reward').ariaLabel:'nothing'));
window.FILM=()=>{
const MORE=window.MORE; // Steps the last seconds add before the closing title.
const {S,cam,V,T,height,husks,gun,STATION,assault,fx}=G,F=(G as Film).F??G.post.fin.uniforms,BEAT=window.BEAT,Q=.26772/BEAT;
const at=(x: number,y: number,z: number)=>V(x,height(x,z)+y,z),lerp=(a: number,b: number,k: number)=>a+(b-a)*k,cl=(x: number)=>Math.min(1,Math.max(x,0)),ease=(t: number)=>cl(t)**2*(3-2*cl(t));
const mid=(a: Vec3,b: Vec3,u: number)=>a.clone().lerp(b,u);
G.begin();S.manual=1;G.god(true);(document.querySelector('#soundtrack') as HTMLAudioElement).pause();
document.head.append(Object.assign(document.createElement('style'),{textContent:'#menu,#mobile,#walk,#tut,#raise{display:none!important}body:not(.film-hud) #hud{display:none!important}#cur{position:fixed;left:0;top:0;width:26px;z-index:20;filter:drop-shadow(0 2px 3px #0009)}body::before,body::after{display:none!important}#reward svg{width:44px!important;height:44px!important}#hit{scale:1.35}#chain{font-size:22px!important}.filmbar{position:fixed;left:0;right:0;height:0;background:#000;z-index:9}'}));
const bars=['top','bottom'].map(k=>{const d=document.createElement('div');d.className='filmbar';d.style[k as 'top']=String(0);document.body.append(d);return d});
const bar=(v: number)=>bars.forEach(b=>b.style.height=(v*10.5)+'vh');
husks.L=[];S.sent=9;S.q=[];window.EV=[];window.VT=-1;
const cine=(pos: T.Vector3,tar: T.Vector3,fov=36)=>{gun.visible=false;cam.position.copy(pos);cam.lookAt(tar);cam.fov=fov};
const run=(type: RaiderType,x: number,z: number,sp: number,id: number,o: Partial<Husk>={})=>husks.spawn(type,at(x,0,z),{sp,v:sp,tgt:at(x,0,-60),id,yaw:0,gate:false,stage:1,...o});
let keep=false,clock=0,quiet=false,caravan=100;document.querySelector('#hud').classList.add('on');
const war=(c=92)=>{S.phase='war';S.wave=[75,125,187,264].filter(t=>t<=c).length;S.rest=0;clock=c};
const step=(n: number,ts=1)=>{for(let i=0;i<n;i++){S.stop=0;S.tut=0;if(quiet)for(const w of G.towers)if(!w.low)hold(w,2);S.clock=clock||=1;clock+=clock>1?ts/60:0;S.nextBuild=0;S.sent=9;S.q=[];S.reinforce=999;if(!keep){S.lastCam=9999;S.ac=null}S.st=caravan;S.hp=100;S.slow=0;G.step(ts/60)}};
const chest=(h: Husk)=>h.pts[2].clone().lerp(h.pts[3],.5).setY(h.pts[2].y-.16);
const shoot=(h: Husk,v: number,who: Side,o: T.Vector3,x?: boolean)=>{const q=chest(h),dt=q.distanceTo(o)/v;q.x+=Math.sin(h.yaw)*dt*h.v;q.z+=Math.cos(h.yaw)*dt*h.v;return G.loose(o.clone(),G.lob(o,q,v),v,{o:o.clone(),x,who})};
const eyeOf=()=>S.p.clone().add(V(0,1.66,0));
const look=(q: T.Vector3,lead=1)=>{const d=G.lob(eyeOf(),q,112);const y=Math.atan2(-d.x,-d.z),p=Math.asin(d.y);S.yaw=lerp(S.yaw,y,lead);S.pitch=lerp(S.pitch,p,lead)};
const aimAt=(h: Husk,k?: number)=>{const q=chest(h),dt=q.distanceTo(eyeOf())/112;q.z+=h.v*dt*Math.cos(h.yaw);q.x+=h.v*dt*Math.sin(h.yaw);look(q,k)};
const potAt=(b: Ware,dt: number)=>{const t=S.t+dt,a=b.amp*Math.sin(t*b.w+b.ph),c=b.amp*.35*Math.cos(t*b.w*.8+b.ph);return V(b.o.x+Math.sin(a)*b.len,b.o.y-Math.cos(a)*b.len,b.o.z+Math.sin(c)*b.len*.5)};
const TY: RaiderType[]=['husk','husk','shield','husk','husk','glint','husk'];
const army=(x0: number,z0: number,n: number,sp=3.3,o={})=>{const a=[];for(let i=0;i<n;i++)a.push(run(TY[i%7],x0+(i%7-3)*2.7+(i*37%10)*.09,z0-(i%3)*1.7-5.5*Math.floor(i/7),sp+(i%4)*.12,20+i,o));return a};
const tower=(i: number,old: boolean,men=2)=>{if(G.pads[i].tw)return G.pads[i].tw;G.build(G.pads[i],old);G.select(null);const w=G.pads[i].tw;return w};
const ready=(w: Tower)=>{w.grow=1;w.m.scale.y=1;for(const h of w.men)h.way=null;w.men.forEach((h,i: number)=>h.p.set(w.x+[-.75,.75,0,.4][i],w.y+(w.deck??5.6)+.05,w.z-.85+(i>1?.9:0)));return w};
const hold=(w: Tower,t: number)=>{for(const h of w.men)h.fire=Math.max(h.fire,t)};
const dep=(type: EngineType,x: number,z: number,wait=99)=>{assault.deploy(type,0,true);const m=assault.engines.at(-1);m!.p.copy(at(x,0,z));m!.wait=wait;m!.crew.forEach(h=>{h.p.x=x+h.dx;h.p.z=z+h.dz});return m};
const face=(h: Husk,dist: number,side: number,up: number,fov: number)=>{const p=h.p.clone().add(V(0,1.60*h.scale,.1));cine(p.clone().add(V(Math.sin(h.yaw+side)*dist,up,Math.cos(h.yaw+side)*dist)),p,fov)};
const D={} as Record<string,Pick<Scene,'b' | 'setup' | 'cam'>&Partial<Scene>&ThisType<Scene>>;
// ---- practice ----
const aimPt=(k: number)=>G.range.aims[k].g.getWorldPosition(V());
D.pot={b:[0*Q,6*Q],pov:1,hud:1,setup(){this.pot=S.bal[1];clock=12;step(30);S.yaw=0;S.pitch=-.13;look(potAt(this.pot,.5),.6)},tick(t,i: number){S.want=true;if(i<24)look(potAt(this.pot,.5),i>17?.6:.13);if(i===24){S.rel=0;S.foc=1;G.press()}if(i===80)CHECK('pot')},cam(){}};
// ---- the opening: the same view before anything happens, for the map and the voice (see map.mjs) ----
D.map={b:[0,1],pov:1,setup(){D.pot.setup()},tick(){S.want=false},cam(){}};
D.board={b:[6*Q,12*Q],pov:1,hud:1,setup(){clock=16;const q=aimPt(1);S.yaw=Math.atan2(-(q.x-S.p.x),-(q.z-S.p.z));S.want=true;step(40);S.shots=S.hits=1;look(q);S.yaw+=.03;S.pitch+=.015},tick(t,i: number){S.want=true;if(i<16)look(aimPt(1),i>10?.6:.2);if(i===16){S.rel=0;S.foc=1;G.press()}if(i===38)CHECK('board')},cam(){}};
// ---- eagle ----
// The game's own eagle, with every feather. The approved build has none, so it gets its old one from eagle.js.
const eagle=()=>window.EAGLE??=G.eagles?(()=>{const m=G.eagles(1,2),e=new T.Object3D() as Eagle;G.scene.add(m);e.rotation.order='YXZ';e.fly=(ph: number,amp: number,t: number)=>{e.updateMatrix();m.set(0,e.matrix,ph,Math.max(.05,amp*1.5),t,.06)};return e})():makeEagle();
D.ride={b:[12*Q,29*Q],setup(){this.e=eagle();for(const i of[2,4])ready(tower(i,false,2)!);
   army(-4,-128,35,3.4);army(-24,-146,14,3.5);army(18,-142,14,3.5);dep('ram',4.5,-150)!.wait=99;dep('onager',-14,-160);dep('ballista',14,-158);const v=run('chief',-2,-122,3.0,28);step(40)},
 cam(u,t: number){F.blur.value=0;const e=this.e,k=u;const p=V(lerp(13,-4,ease(k)),lerp(33,11.5,Math.pow(k,1.15)),lerp(-52,-112,k)),bank=.42*Math.sin(k*3.0+.2)*(1-.4*k);
  const yaw=lerp(.22,.02,k);const beat=k<.42?.028*(1-k/.42)*Math.cos(t*7.5):0;e.position.copy(p);e.position.y+=beat;e.rotation.set(lerp(-.16,-.34,k),yaw,bank);e.fly(t*7.5,k<.42?.55*(1-k/.5):.03,t);
  const q=new T.Quaternion().setFromEuler(new T.Euler(lerp(-.20,-.30,k),yaw,bank*.55,'YXZ'));
  const o=V(lerp(.35,0,ease(k*1.3)),lerp(.72,.36,ease(k)),lerp(2.0,.62,ease(k))).applyQuaternion(q);gun.visible=false;cam.position.copy(p).add(o);cam.quaternion.copy(q);cam.rotateX(-.10);cam.fov=lerp(58,66,k)}};
D.army={b:[29*Q,33*Q],setup(){army(-5,-128,28,3.6);dep('ram',-5,-141)!.wait=99;step(50)},cam(u: number){cine(at(lerp(-9.4,-8.4,u),lerp(1.0,1.2,u),-110.5+u*.5),at(-4,1.75,-126),40)}};
// ---- tower view: build two towers, then step into one ----
D.towers={b:[33*Q,42*Q],pov:1,hud:1,setup(){war(96);army(-2,-128,21,3.0);army(-22,-134,7,3);G.view('cmd');S.cz=S.czs=54;S.cx=4;S.cy=-88;step(40);
  this.c=document.body.appendChild(Object.assign(document.createElement('div'),{id:'cur',innerHTML:'<svg viewBox="0 0 16 22"><path d="M1 1v16l4-3.6 2.7 6 2.6-1.2-2.6-5.8H13z" fill="#fff" stroke="#111" stroke-width="1.2"/></svg>'}));this.x=innerWidth*.62;this.y=innerHeight*.72;
  const pad=(k: number)=>()=>{const p=G.pads[k],q=G.scr(p.p.clone().setY(p.p.y+(p.tw?9:.05)));return[q.x,q.y]},btn=()=>{const e=document.querySelector('#pn button').getBoundingClientRect();return[e.x+e.width*.5,e.y+e.height*.55]};
  const press=()=>document.querySelector('#pn button').click(),sel=(k: number)=>()=>G.select(G.pads[k]);
  this.go=[[.34,pad(2),sel(2)],[.60,btn,press],[1.02,pad(4),sel(4)],[1.27,btn,press],[1.92,pad(2),sel(2)],[2.3,btn,()=>{}]];this.k=0;this.t0=0},
 tick(t: number){const g=this.go[this.k];if(!g)return;const [x,y]=g[1](),u=ease((t-this.t0)/(g[0]-this.t0-.05));if(this.px===undefined){this.px=this.x;this.py=this.y}this.x=lerp(this.px,x,u);this.y=lerp(this.py,y,u);
  if(t>=g[0]){g[2]();this.k++;this.t0=t;this.px=this.x;this.py=this.y;this.ring=t}this.c.style.transform=`translate(${this.x}px,${this.y}px) scale(${1-.22*Math.max(0,1-(t-(this.ring??-9))*7)})`},cam(){}};
D.towerpov={b:[42*Q,48*Q],pov:1,hud:1,setup(){quiet=true;war(99);const w=this.w=ready(tower(2,false,2)!);ready(tower(4,false,2)!);army(8,-122,21,3.3);this.h=run('husk',8,-117,3.4,31);step(40);S.view='archer';G.enter(w);step(6);aimAt(this.h);S.yaw+=.05;S.want=true;S.shots=S.hits=3;this.say=1},
 tick(t,i: number){if(!i)(G as Film).say('Both sides',1.1,'II.');const f=30;for(const w of G.towers)hold(w,2);S.want=true;if(i<f)aimAt(this.h,i>f-6?.6:.25);if(i===f){S.rel=0;G.press()}if(i===f+20)CHECK('towerpov')},cam(){}};
// ---- shooting ----
D.pov={b:[54*Q,58*Q],pov:1,hud:1,setup(){quiet=true;war(104);S.shots=S.hits=9;S.chain=2;S.ttl=6;this.h=run('husk',3,-91,3.4,31);army(3,-96,21,3.3);step(50);aimAt(this.h);S.yaw+=.03;S.pitch+=.02;S.want=true},tick(t,i: number){const f=46;S.want=i<f+18;if(i<f)aimAt(this.h,.2);if(i===f){aimAt(this.h);S.rel=0;S.foc=1;G.press()}},cam(){}};
// ---- the game's own bolt camera ----
D.slow={b:[58*Q,72*Q],pov:1,setup(){keep=true;this.h=run('husk',1.5,-88,3.2,31);run('husk',4,-91,3.2,33);run('husk',-1,-93,3.2,38);army(1.5,-112,21,2.8);step(50);this.h.hp=.5;S.lastCam=-99;S.view='archer';let tries=0;while(!S.ac&&tries++<9){for(const h of husks.L)if(h.st!=='dead')Object.assign(h,{scare:0,grudge:0,st:'run',yaw:0,tgt:at(h.p.x,0,-60)});if(G.stuck)G.stuck.length=0;console.log('try '+tries);const h=this.h=husks.L.filter(h=>h.st!=='dead'&&h.type==='husk').sort((p,q)=>q.p.z-p.p.z)[0];h.hp=.5;S.lastCam=-99;const o=eyeOf().add(V(.1*(tries%3-1),0,0)),q=chest(h);q.y-=.22;const k=q.distanceTo(o)/112;q.x+=Math.sin(h.yaw)*k*h.v;q.z+=Math.cos(h.yaw)*k*h.v;const a=G.loose(o.clone(),G.lob(o,q,112),112,{o:o.clone(),x:true,who:'p'});let n=0;while(!S.ac&&n++<60&&!a.dead)step(1);}console.log("check tries "+tries);if(!S.ac)throw Error('no bolt camera');console.log('check slow Bolt camera');this.dur=S.ac.dur;husks.L=husks.L.filter(h=>h===S.ac!.h||h.p.distanceTo(S.ac!.h.p)>11);S.ac.s=-1},
 ts(t){return S.ac?.fly?this.dur/(6*.26772):S.ac?1.6:1},cam(u,t){},post(u,t: number,L: number){if(S.ac&&!S.ac.fly){const c=S.ac.look,k=lerp(1.25,2.0,ease(S.ac.t/1.4)),d=cam.position.clone().sub(c).multiplyScalar(k);cam.position.copy(c).add(d);cam.position.y=Math.max(cam.position.y+.35,height(cam.position.x,cam.position.z)+.6);cam.lookAt(c)}bar(ease(t/.3)*(1-ease((t-L+.3)/.3)))}};
// ---- siege and explosions ----
D.smash={b:[72*Q,77*Q],from:3.17,setup(){const w=this.w=ready(tower(5,false,2)!);w.hp=30;army(-8,-122,14,3.2);dep('onager',-4,-150,.02);let n=0;while(!assault.stones.length&&n++<60)step(1);while(assault.stones[0].t<this.from)step(1);hold(w,9);w.hp=30;assault.engines[0].wait=99},ts:(t: number)=>t<.3?1:t<.6?.6:1.65,
 tick(t: number){hold(this.w,9);if(assault.stones.length)this.stone=assault.stones[0].mesh.position.clone();if(!assault.stones.length&&!this.hit){this.hit=t+.001;console.log('check stone '+t.toFixed(2)+' '+(this.stone.y-this.w.y).toFixed(1));if(G.towers.includes(this.w))G.hurtTower(this.w,200);const w=this.w,p=this.stone.clone().lerp(V(w.x,w.y+5.4,w.z),.4);G.burst(p,'g');fx.fire(V(w.x,w.y+3,w.z),1.6,7)}},
 cam(u: number,t: number){const w=this.w,k=this.hit?Math.exp(-(t-this.hit)*3.2):0,q=V(w.x,w.y+4.4,w.z);cine(q.clone().add(V(-8.2,-2.0,-8.4+u*.8)).add(V(.10*k*Math.sin(t*61),.14*k*Math.sin(t*74),0)),q.add(V(0,lerp(1.2,-1.4,ease(u)),.8)),50)}};
D.jars={b:[83*Q,86*Q],setup(){const mk=(x: number,z: number,id: number)=>{const h=husks.spawn('lob',at(x,0,z),{id,st:'run',tgt:at(x,0,-60),yaw:0,sp:3,v:3,gate:false,stage:1});return h};this.v=[mk(-4,-108,31),mk(-7.6,-111,33),mk(-.4,-112.5,36)];army(-4,-114,17,3);for(const [x,z,i] of[[-5.6,-107.2,41],[-2.4,-107.4,42],[-8.8,-109.6,43],[1.2,-111,44]])run('husk',x,z,3,i);step(45)},
 tick(t,i){[0,17,32].forEach((f,k)=>{if(i===f+1&&this.v[k].st!=='dead'){const h=this.v[k],q=h.p.clone().setY(h.p.y+1.2);h.cell=false;G.burst(q,'p');G.killHusk(h,V(0,5,3),'pot','p')}})},ts:()=>.72,
 cam(u: number,t: number){const k=Math.exp(-((t/BEAT)%1)*4);cine(at(lerp(-8.6,-8.0,u),1.1,-96.5).add(V(.05*k*Math.sin(t*60),.08*k*Math.sin(t*71),0)),at(-3.8,1.9,-108),50)}};
// ---- swords ----
const extra=(n: number)=>{for(let i=0;i<n;i++){const x=STATION.x-9+i*3.1,z=STATION.z-12.6-(i%2)*1.6;const h=husks.guard(at(x,0,z));Object.assign(h,{way:[],ally:1,blade:1,swg:-1,post:i%5,yaw:Math.PI,cd:.3,sp:2.3,f:null,blk:0});G.allies.push(h)}};
const melee=(prs: [Husk,number,RaiderType?,number?][],pre: number,hp=4)=>{const r=prs.map(([a,id,type,dx=.2],i: number)=>{const h=run(type||'husk',a.p.x+dx,a.p.z-2.5,3,id);h.sap=1;h.foe=a;h.blade=1;h.cd=.05+(i*.37%.5);h.swg=-1;h.hp=hp;a.foe=h;a.cd=.2+(i*.53%.5);a.hp=9;return h});step(pre);return r};
D.brawl={b:[95*Q,97.5*Q],setup(){step(10);extra(7);const A=G.allies;this.r=melee(A.map((a,i)=>[a,21+i]),62);army(4,-88,14,3.5);step(12);this.r.forEach((h,i: number)=>{if(i%3===0)h.hp=.3})},ts:()=>1,
 cam(u: number){cine(at(lerp(-11.5,-9.8,u),2.5,-82),at(3.5,.6,-73),36)}};
// Only in the approved film. The current one has the last seconds below in its place.
D.breach={b:[101.5*Q,104*Q],setup(){const m=this.m=dep('ram',4.4,-71.6,0)!;army(4,-80,10,2.5);step(24)},tick(t,i: number){if(i===2){const s=STATION;[[0,-6.2,1.3,0],[2,-1.8,1.4,8],[-4.6,1.8,1.4,16],[5.2,3.6,1.4,24]].forEach(([x,z,y,f])=>this.l=[...(this.l||[]),[i+f,V(s.x+x,s.y+y,s.z+z)]])}for(const [f,p] of this.l||[])if(f===i){G.burst(p,'e');fx.fire(p.clone().setY(height(p.x,p.z)),1.6,9)}},
 cam(u: number,t: number){const k=.5+.5*Math.exp(-t*2);cine(at(lerp(-9.5,-10.2,u),3.0,-78).add(V(.10*k*Math.sin(t*58),.13*k*Math.sin(t*73),0)),at(3.5,1.9,-64),54)}};
D.end={b:[(104+MORE)*Q,(113+MORE)*Q],setup(){for(const i of[5,2,6,3,4])ready(tower(i,false,2)!);army(2,-124,35,3.1);dep('onager',-6,-150);for(const [x,z] of[[-2,-108],[9,-116],[-18,-104]])fx.fire(at(x,0,z),1.8,30);step(70)},cam(u: number,t){F.blur.value=0;cine(V(lerp(-6,-3,u),lerp(23,25.5,u),-40),V(5,9,-96),46)}};
// ---- first person: one real shot each, from a tower ----
const fp=(name: string,b: number[],o: Take)=>D[name]={b,pov:1,hud:1,setup(){quiet=true;war(o.c);const w=ready(tower(o.pad,false,2)!);const [x,z]=[w.x+(o.x||0),w.z-(o.d||26)];this.h=run(o.type||'husk',x,z-4.5,3.2,o.id||31);if(o.hp)this.h.hp=o.hp;
   for(const [i,[dx,dz,ty]] of (o.near||[]).entries())run(ty||'husk',x+dx,z-4.5+dz,3.2,41+i);army(x+(o.ax||0),z-14,21,3.3);S.view='archer';step(38);G.enter(w);S.want=true;S.foc=o.foc??.6;step(6);S.shots=o.shots;S.hits=o.shots;S.kills=o.shots;S.chain=o.chain;S.ttl=o.chain?6:0;if(o.part==='cell'||o.type==='shield'){const hit=husks.hit.bind(husks);husks.hit=(...a)=>{const q=hit(...a);if(q&&q.h===this.h){if(o.part==='cell')q.part='cell';else if(!q.h!.broken)q.part='shield'}return q}}this.at();S.yaw+=o.off||.05;S.pitch+=.015},
  at(k: number){const h=this.h,q=o.part==='head'?h.pts[4].clone():o.part==='cell'&&h.cellP?h.cellP.clone():chest(h),dt=q.distanceTo(eyeOf())/112;q.z+=h.v*dt*Math.cos(h.yaw);q.x+=h.v*dt*Math.sin(h.yaw);look(q,k)},
  tick(t,i: number){for(const w of G.towers)hold(w,2);if(!i&&o.msg)(G as Film).say(...o.msg);S.want=i<(o.hold??70);if(i<o.f)this.at(i>o.f-6?.6:.25);if(i===o.f){S.foc=1;S.rel=0;G.press()}if(o.f2&&i>o.f+50&&i<o.f2)this.at(i>o.f2-6?.6:.2);if(o.f2&&i===o.f2){S.foc=1;G.press()}if(o.f2&&i===o.f2+26)CHECK(name+'2');if(i===o.f+22)CHECK(name)},cam(){}};
fp('fphead',[48*Q,54*Q],{c:101,chain:1,pad:3,d:24,part:'head',f:15,id:26,shots:7,off:-.05,near:[[-2.4,-2],[2.6,-3]]});
fp('fpjar',[77*Q,83*Q],{c:128,chain:3,msg:['Oil and flame',1.0,'III.'],pad:1,d:22,type:'lob',part:'cell',f:2,id:33,shots:19,near:[[-1.7,-.6],[1.6,-1],[.4,-2.2],[-3,-3]],off:.004});
fp('fpshield',[86*Q,95*Q],{c:134,chain:4,pad:2,d:21,type:'shield',f:4,f2:114,hold:999,shots:24,near:[[-2.2,-1,'shield'],[2.3,-1.4,'shield']],off:-.06});
fp('fpvask',[97.5*Q,101.5*Q],{c:270,chain:6,msg:['Tacfarinas',.8,'V.'],pad:4,d:23,type:'chief',hp:.5,f:14,shots:41,near:[[-2.6,-2],[2.8,-2.4]],ax:-3});
// ---- the last seconds: the wagons are overrun, the clock runs out, and the game itself says the caravan is safe ----
// A second here is 3.5 steps, 6% short of a real one, so every change of the clock falls on the music.
D.last={b:[101.5*Q,(104+MORE)*Q],pov:1,hud:1,setup(){quiet=true;war(290);caravan=26;for(const i of[2,4])ready(tower(i,false,2)!);
   const raid=(x: number,z: number,id: number,sp=3.6)=>{const a=Math.atan2(z-STATION.z,x-STATION.x);return run(TY[id%7]==='shield'?'husk':TY[id%7],x,z,sp,id,{sap:1,stage:9,tgt:at(STATION.x+Math.cos(a)*6.5,0,STATION.z+Math.sin(a)*6.5)})};
   for(let i=0;i<20;i++)raid(-12+i*1.7,-70.5-(i*5%4)*1.2,60+i);
   for(let i=0;i<40;i++)raid(-17+(i%10)*4.3+(i*7%5)*.5,-78-Math.floor(i/10)*4.5-(i*3%4),80+i,4.3);
   S.view='archer';S.want=true;S.foc=1;step(64);
   // Some have got past the guards already. The last bolt is for the first of them.
   this.h=run('husk',-9.5,-61.5,3.4,31,{sap:1,stage:9,tgt:at(-1,0,-57.5),yaw:1.1});this.h.hp=.5;raid(-15,-63,33);raid(-13.4,-60.6,34);raid(-17.5,-60,36);raid(17,-60,38);raid(19.5,-62.5,40);
   step(26);S.shots=S.hits=S.kills=46;S.chain=6;S.ttl=6;aimAt(this.h);S.yaw-=.05;S.pitch+=.012;document.querySelector('#tm').style.transformOrigin='top'},
  tick(t,i: number){const f=50,left=3+(1.5*.26772-t)/(3.5*.26772);clock=300-Math.max(0,left);caravan=Math.max(6,26-t*6);
   // The clock jumps at each second.
   document.querySelector('#tm').style.scale=String(1.45+.4*Math.exp(-(left>3?1:left>0?Math.ceil(left)-left:-left)*6));
   if(S.over)return;S.want=true;if(i<=f)aimAt(this.h,i>f-8?.5:.12);else if(i<f+44&&this.h.st!=='dead')look(chest(this.h),.12);if(i===f){S.foc=1;S.rel=0;G.press()}if(i===f+45)CHECK('last');
   // Then from one raider to the next, with no time left for another bolt.
   if(i>f+48){const x=i<f+92?9:-3,far=(h: Husk)=>Math.abs(h.p.x-x)+(h.p.z<-74?99:0),n=husks.L.filter(h=>h.st!=='dead').sort((a,b)=>far(a)-far(b))[0];if(n)aimAt(n,.07)}},
  cam(){},post(u,t){if(S.over&&!this.hit){this.hit=1;console.log('check safe '+document.querySelector('#msg h2')!.textContent+' '+document.querySelector('#tm').textContent)}}};
// ---- not in the film: the link preview, from the ledge. Three oil jars; clip.ts keeps frames 88 to 328 ----
// It starts and ends 76 frames after a shot, with the fireball up, so the last frame leads back into the first.
D.clip={b:[0,329/60/BEAT],pov:1,hud:1,setup(){quiet=true;war(128);document.head.append(Object.assign(document.createElement('style'),{textContent:'#modes,#help,#speaker{display:none!important}'}));for(const i of[2,4])ready(tower(i,false,2)!);
   this.v=[run('lob',-1,-81,3,31),run('lob',4.5,-88,3,33),run('lob',.5,-95,3,36)];
   for(const [k,h] of this.v.entries())for(const [i,[dx,dz]] of[[-1.7,-.6],[1.6,-1],[.4,-2.2],[-2.8,-2.6],[3,-2.4]].entries())run('husk',h.p.x+dx,h.p.z+dz,3,41+k*5+i);
   army(1,-101,28,3.1);S.view='archer';S.want=true;S.foc=1;step(40);S.shots=S.hits=19;S.kills=19;S.chain=3;S.ttl=6;
   const hit=husks.hit.bind(husks);husks.hit=(...a)=>{const q=hit(...a);if(q&&this.v.includes(q.h!))q.part='cell';return q};this.at(1)},
  at(k: number,n=0){const h=this.v[n],q=h.cellP?h.cellP.clone():chest(h),dt=q.distanceTo(eyeOf())/112;q.z+=h.v*dt*Math.cos(h.yaw);q.x+=h.v*dt*Math.sin(h.yaw);look(q,k)},
  tick(t,i: number){S.want=true;[12,135,253].forEach((f,n,a)=>{if(i<=f&&i>(n?a[n-1]+58:-1))this.at(i>f-8?.5:.09,n);if(i===f){S.foc=1;S.rel=0;G.press()}if(i===f+60)CHECK('clip'+(n+1))})},cam(){}};
// ---- not in the film: the changelog's video of the two posts, see posts.ts. From the ledge to the mine in one go ----
// Three bolts find oil jars and three find raiders. Every hit is decided by the game itself.
const AIM=['cell','head','body','cell','head','cell'];
D.posts={b:[0,642/60/BEAT],pov:1,hud:1,setup(){quiet=true;war(131);document.head.append(Object.assign(document.createElement('style'),{textContent:'#modes,#help,#speaker{display:none!important}'}));
   for(const i of[2,4])ready(tower(i,false,2)!);
   for(const i of[3,6]){G.build(G.pads[i],false,true);G.select(null);ready(G.pads[i].tw!)}
   this.v=[[-1,-83],[4.5,-89],[.5,-97],[-13,-101],[-9,-106],[-13.5,-116]].map(([x,z],i)=>run(AIM[i]==='cell'?'lob':'husk',x,z,3,31+i));
   for(const [k,h] of this.v.entries())for(const [i,[dx,dz]] of[[-1.7,-.6],[1.6,-1],[.4,-2.2],[-2.8,-2.6],[3,-2.4]].entries())run('husk',h.p.x+dx,h.p.z+dz,3,41+k*5+i);
   army(6,-106,28,3.1);army(-9,-132,21,3.1);dep('ram',4.5,-128);dep('onager',-24,-150);S.view='archer';S.want=true;S.foc=1;step(8);this.veer(0);step(32);S.shots=S.hits=S.kills=21;S.chain=2;S.ttl=6;this.at(1);
   this.c=document.body.appendChild(Object.assign(document.createElement('div'),{id:'cur',innerHTML:'<svg viewBox="0 0 16 22"><path d="M1 1v16l4-3.6 2.7 6 2.6-1.2-2.6-5.8H13z" fill="#fff" stroke="#111" stroke-width="1.2"/></svg>'}));this.c.style.display='none'},
  // The jar hangs on his back, so he turns aside before the bolt meant for it.
  veer(n: number){const h=this.v[n];if(AIM[n]==='cell'&&h.st!=='dead'){h.st='run';h.tgt=at(h.p.x+30,0,h.p.z+6)}},
  at(k: number,n=0){const h=this.v[n],q=AIM[n]==='head'?h.pts[4].clone():AIM[n]==='cell'&&h.cellP?h.cellP.clone():chest(h),dt=q.distanceTo(eyeOf())/112;q.z+=h.v*dt*Math.cos(h.yaw);q.x+=h.v*dt*Math.sin(h.yaw);look(q,k)},
  tick(t,i: number){const fire=[12,122,232,372,482,592],tab=274,click=340;
   fire.forEach((f,n,a)=>{if(n&&i>f-(n===3?90:150)&&i<f+35)this.veer(n);if(i<=f&&i>(n===3?click:n?a[n-1]+50:-1))this.at(i>f-8?.5:.09,n);if(i===f){S.rel=0;if(n<3)S.foc=1;G.press()}if(i===f+(n<3?60:44))CHECK('posts'+(n+1))});
   S.want=i<tab||i>425;
   // The archers beside the mine shoot at raiders the player leaves alone.
   for(const w of G.towers)if(w.low)w.focus=husks.L.filter(h=>h.st!=='dead'&&!this.v.includes(h)&&Math.hypot(h.p.x-w.x,h.p.z-w.z)<39).sort((a,b)=>a.p.distanceTo(w.m.position)-b.p.distanceTo(w.m.position))[0]??null;
   // An onager stone brings a tower down between two shots.
   if(i===176){const w=G.pads[2].tw!;G.burst(V(w.x,w.y+4.6,w.z-1),'g');fx.fire(V(w.x,w.y+3,w.z),1.6,7);G.hurtTower(w,999)}
   if(i===tab){G.view('cmd');S.foc=0;this.c.style.display=''}
   if(i>=tab&&i<=click){const b=document.querySelector('#mine')!.getBoundingClientRect(),u=ease((i-tab-8)/(click-tab-16)),x=lerp(innerWidth*.5,b.x+b.width/2,u),y=lerp(innerHeight*.55,b.y+b.height/2,u);
     this.c.style.transform=`translate(${x}px,${y}px) scale(${i>click-8?.8:1})`;if(i===click){this.c.style.display='none';G.cmdClick(x,y);if(!S.mound)throw Error('the click missed the mine');S.foc=0;this.at(1,3);S.yaw+=.12;console.log('check posts Mine')}}},cam(){}};
const late: [number,()=>void][]=[];let now=0;window.setTimeout=((f: ()=>void,ms=0)=>{late.push([now+ms,f]);return late.length}) as typeof window.setTimeout;
const animate=()=>{now+=1000/60;for(let i=late.length;i--;)if(late[i][0]<=now)late.splice(i,1)[0][1]();
 for(const a of document.getAnimations() as (Animation&{film?: number})[]){if(a.film===undefined){a.film=0;a.pause()}else a.film!+=1000/60;const end=a.effect?.getComputedTiming().endTime??0;if(a.film!>=+end)a.finish();else a.currentTime=a.film!}};
window.D=D as Record<string,Scene>;
window.startShot=n=>{const s=window.CUR=D[n] as Scene;s.i=0;document.body.classList.toggle('film-hud',!!s.hud);(G as Film).say(' ',.01);s.setup();for(let k=0;k<3;k++){document.body.offsetWidth;for(const a of document.getAnimations())a.finish()}EV.length=0;G.resize()};
window.nextFrame=async draw=>{const s=CUR,t=s.i/60,len=(s.b[1]-s.b[0])*BEAT;VT=s.b[0]*BEAT+t;s.tick?.(t,s.i);step(1,s.ts?s.ts(t):1);if(!s.pov)s.cam(Math.min(1,t/len),t);s.post?.(t/len,t,len);await new Promise(requestAnimationFrame);animate();if(draw){if(!s.i||draw===2)G.draw();G.draw()}s.i++};
};
