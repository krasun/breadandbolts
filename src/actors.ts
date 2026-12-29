import {capsule} from './physics.ts';
import {LIGHT,simplify} from './light.ts';
import * as T from 'three';
import {V,Kit,hullMat,upload,clamp,lerp,sstep,rnd} from './core.ts';
import {height} from './world.ts';
import {near,depth,OUT} from './bodies.ts';
import {outfits,Crowd,DIM,J as RJ,aimLimb,roll} from './body.ts';
import {indexed} from './weld.ts';
import {bowGeo,xbowGeo,arrowGeo} from './weapons.ts';
import type {Foot, Hit, HitPart, Husk, RaiderType, Solid, Vec, XYZ} from './types.ts';
const RP=V(0,RJ.hipL.y,RJ.hipL.z),RC=V(0,RJ.shL.y,RJ.shL.z),RH=V(0,1.647,.05);
const MAXH=140,X=V(),Y=V(),Z=V(),M=new T.Matrix4(),tA=V(),tB=V(),tC=V(),tD=V();
// Scratch space for drawing, reused by every actor.
const FW=V(),UPV=V(),RT=V(),AX=V(),GL=V(),GR=V(),NOCK=V(),TIP=V(),HOLD=V(),SX_=V(),SY=V(),SZ=V(),WUP=V(0,1,0),EU=new T.Euler();
const QS=Array.from({length:7},()=>new T.Quaternion()),SLUNG=new T.Matrix4().makeRotationZ(.6),ENDS=[-1,1];
interface Palms{l:Vec|null;r:Vec|null;kl:number;kr:number}
const GRIP: Palms={l:null,r:null,kl:0,kr:0},LIMP: Palms={l:null,r:null,kl:0,kr:0};
// joint indices
const HL=0,HR=1,SL=2,SR=3,HD=4,KL=5,KR=6,FL=7,FR=8,EL=9,ER=10,AL=11,AR=12;
const REST=[[DIM.hx,.94,0],[-DIM.hx,.94,0],[DIM.sx,.94+DIM.ty,0],[-DIM.sx,.94+DIM.ty,0],[0,.94+DIM.ty+.23,.04]];
type Limb=[number,number,number,Vec,Vec,Vec,Vec];
const ARMS: Limb[]=[[SL,EL,AL,RJ.shL,RJ.elL,RJ.gripL,RJ.latL],[SR,ER,AR,RJ.shR,RJ.elR,RJ.gripR,RJ.latR]];
const LEGS: [number,number,number,Vec,Vec,Vec][]=[[HL,KL,FL,RJ.hipL,RJ.kneeL,RJ.ankL],[HR,KR,FR,RJ.hipR,RJ.kneeR,RJ.ankR]];
const SHINS=[[HL,KL],[HR,KR],[KL,FL],[KR,FR]],SLEEVES=[[SL,EL],[SR,ER],[EL,AL],[ER,AR]];
const LEN={th:DIM.th,sh:DIM.sh,ua:DIM.ua,fa:DIM.fa},HX=DIM.hx,SX=DIM.sx,TY=DIM.ty;
const D=(a: number,b: number)=>Math.hypot(REST[a][0]-REST[b][0],REST[a][1]-REST[b][1],REST[a][2]-REST[b][2]);
const STICK=[...[[HL,HR],[SL,SR],[HL,SL],[HR,SR],[HL,SR],[HR,SL],[HD,SL],[HD,SR],[HD,HL],[HD,HR]].map(([a,b])=>[a,b,D(a,b)]),[HL,KL,LEN.th],[HR,KR,LEN.th],[KL,FL,LEN.sh],[KR,FR,LEN.sh],[SL,EL,LEN.ua],[SR,ER,LEN.ua],[EL,AL,LEN.fa],[ER,AR,LEN.fa]];

// Flat paint for a curved board: a ribbon through pts, wide as w(t), laid on height z(x,y).
const ribbon=(pts: number[][],w: (t: number)=>number,z: (x: number,y: number)=>number)=>{const g=new T.PlaneGeometry(1,1,1,pts.length-1),p=g.attributes.position;pts.forEach(([x,y],i: number)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,h=w(i/(pts.length-1))*.5,u=-(b[1]-a[1])/l*h,v=(b[0]-a[0])/l*h;for(const e of[0,1]){const X=x+(e?-u:u),Y=y+(e?-v:v);p.setXYZ(i*2+e,X,Y,z(X,Y))}});g.computeVertexNormals();return g};
function parts(){const o={} as {plate: T.BufferGeometry; gilt: T.BufferGeometry; signum: T.BufferGeometry; sword: T.BufferGeometry; buck: T.BufferGeometry; gun: T.BufferGeometry; xb: T.BufferGeometry; arr: T.BufferGeometry; str: T.BufferGeometry; stone: T.BufferGeometry; shield: T.BufferGeometry; cell: T.BufferGeometry};let k: Kit;
  const BR=0xa07a3c,IR=0x6f6a63,brass={c:BR,m:.75,ro:.34,w:.17},iron={c:IR,m:.8,ro:.46,w:.45};
  // Bronze lames on the shoulders of the gang boss. His breastplate is part of his body mesh.
  k=new Kit();for(const s of[-1,1]){for(let i=0;i<3;i++)k.add(new T.SphereGeometry(1,16,5,0,6.2832,.55*+(i>0),i?.95:1.35),{p:[s*(.200+i*.020),.452-i*.030,.012],r:[0,0,s*(-.45-i*.24)],s:[.100+i*.006,.078,.112],...brass})}
  o.plate=k.done();
  // The standard-bearer: the same harness gilded, and a tall pole with discs, a hand and a red banner.
  {const g=o.plate.clone(),c=g.attributes.color,t=new T.Color();for(let i=0;i<c.count;i++){t.fromBufferAttribute(c,i);const l=Math.min(1.5,(t.r+t.g+t.b)*1.15);c.setXYZ(i,.98*l,.64*l,.17*l)}o.gilt=g;
   const gold={c:0xf2bd45,m:.8,ro:.26,w:.05};k=new Kit();k.bar([0,-1.25,0],[0,1.62,0],.018,{c:0x5f3a20,m:0,ro:.7,w:.2},9);k.add(new T.ConeGeometry(.026,.14,8),{p:[0,-1.31,0],r:[Math.PI,0,0],...gold});
   for(const y of[.42,.72,1.02]){k.cyl(.125,.125,.022,{p:[0,y,.016],r:[1.5708,0,0],...gold},24);k.tor(.125,.013,{p:[0,y,.016],...gold},24);k.ball(.036,{p:[0,y,.032],...gold},10)}
   k.bar([-.32,1.50,0],[.32,1.50,0],.013,gold,8);for(const e of[-1,1])k.ball(.026,{p:[e*.33,1.50,0],...gold},8);
   k.box(.56,.24,.012,{p:[0,1.36,.03],c:0xa3201a,m:0,ro:.9,w:.15,b:.003});k.box(.56,.026,.016,{p:[0,1.24,.03],...gold,b:.003});
   k.box(.085,.10,.026,{p:[0,1.69,0],...gold,b:.01});for(let i=0;i<4;i++)k.bar([-.032+i*.0215,1.72,0],[-.036+i*.024,1.84-.012*Math.abs(i-1.5),0],.010,gold,6);k.bar([.040,1.68,0],[.078,1.745,0],.010,gold,6);
   o.signum=k.done()}
  // Short sword: ribbed bone grip, bronze guard, a blade with a central ridge and ground edges.
  k=new Kit();for(let i=0;i<4;i++)k.tor(.0125,.0052,{p:[0,0,-.036+i*.024],c:0xc2a67a,m:0,ro:.55,w:.05},10);k.cyl(.0125,.0125,.10,{r:[1.5708,0,0],c:0xb0925f,m:0,ro:.55,w:.05},10);k.ball(.022,{p:[0,0,-.064],c:0x6b4326,m:0,ro:.5,w:.2},12);k.ball(.006,{p:[0,0,-.087],...brass},6);k.box(.090,.032,.020,{p:[0,0,.058],c:0x6b4326,m:0,ro:.5,w:.2,b:.007});k.box(.080,.028,.005,{p:[0,0,.0705],...brass,b:.002});
  {const st={c:0xc4c1b8,m:.95,ro:.26,w:.17},sh=[[.072,.024],[.20,.0215],[.34,.0225],[.475,.0245],[.555,.016],[.605,.0008]],P=[];for(let i=0;i<sh.length-1;i++){const [a,w]=sh[i],[b,v]=sh[i+1];for(const t of[-1,1]){const q=t*.0042,r=i==4?0:q;for(const e of[-1,1]){const A=[0,q,a],B=[e*w,0,a],C=[0,r,b],D=[e*v,0,b];P.push(...(e*t>0?[A,C,B,B,C,D]:[A,B,C,B,D,C]).flat())}}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.computeVertexNormals();k.add(g,st)}o.sword=k.done();
  // Round shield: painted limewood dome, laurel wreath and thunderbolts, rawhide-and-bronze rim, bare boards behind.
  {const Z=(x: number,y: number)=>Math.sqrt(Math.max(0,.36-x*x-y*y))-.52,face=(d: number) =>(x: number,y: number)=>Z(x,y)+d,gold={c:0xc9a255,m:0,ro:.7,w:.2},pale={c:0xd9c79c,m:0,ro:.75,w:.2};k=new Kit();
   k.add(new T.SphereGeometry(.60,32,7,0,6.2832,0,.505).rotateX(1.5708),{p:[0,0,-.52],c:0x8c2a1e,m:0,ro:.62,w:.215});
   for(let i=0;i<7;i++){const x=-.207+i*.069,h=Math.sqrt(.286*.286-(Math.abs(x)+.034)**2);k.add(ribbon([-1,-.5,0,.5,1].map(t=>[x,t*h]),()=>.0675,face(-.012)),{c:[0x8a6440,0x9a7149,0x7d5838][i%3],m:0,ro:.85,w:.2})}
   k.box(.030,.34,.016,{p:[0,0,.026],c:0x6b4a2e,m:0,ro:.7,w:.2,b:.005});k.tube([[-.09,-.06,.050],[-.10,-.05,.005],[-.10,.05,.005],[-.09,.06,.050]],.010,{c:0x4a2f1e,m:0,ro:.6,w:.2},10);
   k.tor(.298,.0125,brass,44);
   const ring=(r: number,w: number,c: { c: number; m: number; ro: number; w: number; })=>k.add(ribbon(Array.from({length:41},(_,i)=>[Math.cos(i/40*6.2832)*r,Math.sin(i/40*6.2832)*r]),()=>w,face(.0022)),c);ring(.268,.009,gold);ring(.252,.004,gold);ring(.110,.006,gold);
   for(let i=0;i<40;i++){const a=i/40*6.2832,up=Math.cos(a)>0?1:-1,s=Math.sin(a)>=0?1:-1,q=a+s*.10,e=i%2?.026:-.026;if(Math.abs(Math.sin(a))<.05)continue;const c=Math.cos,n=Math.sin,A=[n(a)*.212,-c(a)*.212],B=[n(q)*(.212+e),-c(q)*(.212+e)];k.add(ribbon([0,.35,.7,1].map(t=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t]),(t: number)=>.0155*Math.sin(.25+t*2.75),face(.0024)),gold)}ring(.212,.003,gold);
   for(let i=0;i<4;i++){const c=Math.cos(i*1.5708+.785),n=Math.sin(i*1.5708+.785),at=(r: number,s: number)=>[c*r-n*s,n*r+c*s];k.add(ribbon([at(.094,0),at(.128,.011),at(.124,-.010),at(.158,.002)],t=>.013,face(.0028)),pale);k.add(ribbon([at(.150,.0),at(.184,.0)],(t: number)=>.030*(1-t)+.0006,face(.0028)),pale);for(const e of[-1,1])k.add(ribbon([at(.090,e*.020),at(.118,e*.036),at(.146,e*.044),at(.166,e*.041)],(t: number)=>.013*(1-t*t*.95),face(.0026)),pale)}
   k.tor(.080,.0065,{p:[0,0,.076],...brass},26);k.add(new T.SphereGeometry(.072,20,9,0,6.2832,0,1.5).rotateX(1.5708),{p:[0,0,.066],...brass});for(let i=0;i<12;i++){const a=i*.5236+.26;k.add(new T.SphereGeometry(.0085,7,4,0,6.2832,0,1.6).rotateX(1.5708),{p:[Math.cos(a)*.281,Math.sin(a)*.281,Z(.281,0)+.001],...brass})}o.buck=k.done()}
  // recurve bow (+Z is the shot direction), crossbow, nocked arrow, string strand
  o.gun=bowGeo();o.xb=xbowGeo();o.arr=arrowGeo();k=new Kit();k.bar([0,0,0],[0,-1,0],.0035,{c:0xd9cba8,m:0,w:0},5);o.str=k.done();k=new Kit();k.ball(.05,{p:[0,0,0],c:0x5a4632,m:0,ro:.9,w:.1},10);o.stone=k.done();
  // Tall shield knocked together from wagon planks: hide lashings, iron straps, nails, and what it has already stopped.
  k=new Kit();const bow=(i: number)=>-.035*((i-2)**2)*.35,yaw=(i: number)=>(i-2)*-.10;for(let i=0;i<5;i++){k.box(.183,1.28-.10*Math.abs(i-2)+[.02,-.03,0,.025,-.02][i],.035,{p:[-.37+i*.185,[.012,-.008,0,.010,-.012][i],bow(i)],r:[0,yaw(i),[.006,-.004,0,.005,-.007][i]],c:[0xa07a50,0x8a6542,0xab8558,0x80603f,0x977047][i],m:0,ro:.88,w:.21,b:.008});
    for(const y of[-.42,.42]){k.box(.188,.062,.010,{p:[-.37+i*.185,y,bow(i)+.022],r:[0,yaw(i),0],...iron,b:.003});for(const x of[-.05,.05])k.add(new T.SphereGeometry(.0115,7,4,0,6.2832,0,1.6).rotateX(1.5708),{p:[-.37+i*.185+x,y,bow(i)+.026+x*(i-2)*.10],c:0x8b857c,m:.8,ro:.4,w:.2})}}
  for(const a of[.78,2.36,3.93,5.5])k.box(.040,.33,.012,{p:[Math.sin(a)*.27,Math.cos(a)*.27,.018],r:[Math.cos(a)*-.02,Math.sin(a)*.09,-a],c:0x8f3a2a,m:0,ro:.8,w:.2,b:.004});
  k.tor(.128,.010,{p:[0,0,.022],...iron},26);k.add(new T.SphereGeometry(.125,20,9,0,6.2832,0,1.4).rotateX(1.5708),{p:[0,0,-.005],...iron,w:.5});for(let i=0;i<8;i++)k.ball(.010,{p:[Math.cos(i*.785)*.128,Math.sin(i*.785)*.128,.030],c:0x8b857c,m:.8,ro:.4,w:.2},7);
  for(const [x,y,b] of[[.24,.27,.10],[-.16,-.25,.17]]){k.bar([x,y,.0],[x+.02,y+.03,b],.0052,{c:0xb99a6a,m:0,ro:.8,w:.1},6);k.add(new T.SphereGeometry(.013,6,4),{p:[x,y,.018],c:0x4a3322,m:0,ro:.9,w:.1})}
  k.box(.60,.045,.03,{p:[0,.10,-.045],c:0x5f452e,m:0,ro:.8,w:.2,b:.008});o.shield=k.done();
  k=new Kit();k.lathe([[0,-.17],[.06,-.15],[.105,-.04],[.095,.07],[.04,.13],[.05,.17]],{c:0xffffff,e:1,w:0},16);o.cell=k.done();return o}

export class Husks{
  declare L: Husk[];
  declare G: Husk[];
  declare hm: T.Material;
  declare lm: T.MeshBasicMaterial;
  declare m: Record<string, T.InstancedMesh>;
  declare C: Record<string, Crowd>;
  declare n?: number;
  // Set by game/people.ts: engines on the move, and what falls and footsteps stir up.
  declare moving?: () => Solid[];
  declare settle?: (h: Husk, dt: number) => void;
  declare onFall?: (p: Vec, v: number, h: Husk) => void;
  declare onThump?: (p: Vec, v: number, h: Husk) => void;
  declare onSkid?: (p: Vec, vx: number, vz: number, h: Husk) => void;
  declare onDrop?: (p: Vec, v: number, h: Husk) => void;
  declare onStep?: (p: Vec, h: Husk, i: number) => void;
  constructor(scene: T.Scene){this.L=[];this.G=[];this.hm=hullMat({side:T.DoubleSide});this.lm=new T.MeshBasicMaterial({color:new T.Color(0xd8781c).multiplyScalar(.7),fog:false});this.m={};const P: Record<string,T.BufferGeometry>=parts(),mul: Record<string,number>={str:2};const OF: Record<string,T.BufferGeometry>=outfits();this.C={};for(const n in OF)this.C[n]=new Crowd(scene,OF[n],n=='gA'?24:n=='gT'?40:MAXH);
   for(const n in P){const glow=n=='cell';const q=new T.InstancedMesh(LIGHT?simplify(P[n],.035):indexed(P[n]),glow?this.lm:this.hm,MAXH*(mul[n]||1));q.frustumCulled=false;q.castShadow=!glow;q.receiveShadow=!glow;q.count=0;scene.add(q);this.m[n]=q}}
  spawn(type: RaiderType,p: Vec,o: Partial<Husk>={}): Husk{const h: Husk={type,p:p.clone(),yaw:0,v:0,ph:rnd(1),hp:type==='chief'?8:1,st:'run',cr:0,aim:0,t:rnd(2),tgt:null,pts:Array.from({length:13},()=>V()),old:null,stag:0,scale:type=='shield'?1.04:type=='chief'?1.07:type=='lob'?1.08:1,fire:rnd(1,3),sp:type=='shield'?1.5:type=='lob'?1.9:rnd(2.5,3.2),lean:0,cell:type=='lob',...o} as Husk;h.maxHP=h.hp;h.scale*=rnd(.95,1.05);h.wd=rnd(.94,1.13);h.sk=rnd(.70,1.10);this.L.push(h);this.pose(h,0);return h}
  // ---- locomotion: feet are planted in the world and the body travels over them ----
  pose(h: Husk,dt: number){if(dt>0)this.settle?.(h,dt);const s=h.scale,P=h.pts,b=h.p,c=Math.cos(h.yaw),n=Math.sin(h.yaw),v=h.v,cr=h.cr,a=h.aim,TAU=6.2832,W=(o: Vec,x: number,y: number,z: number)=>o.set(b.x+(c*x+n*z)*s,b.y+y*s,b.z+(-n*x+c*z)*s),gr=(x: number,z: number)=>h.guard&&!h.ally?b.y:height(x,z);
    const mv=sstep(.08,.6,v),jog=sstep(1.9,2.9,v),fq=(.60+.25*v)/Math.sqrt(s),st=lerp(.63,.37,jog);const rest=(i: number,o: Vec)=>{const d=i?-1:1;W(o,d*(.115+cr*.07+a*.03),0,d*(.05+.13*a+.17*cr));o.y=gr(o.x,o.z);return o};
    if(!h.f||Math.hypot(h.f[0].p.x-b.x,h.f[0].p.z-b.z)>1.3||Math.hypot(h.f[1].p.x-b.x,h.f[1].p.z-b.z)>1.3){h.f=[0,1].map(i=>({p:rest(i,V()),a:V(),to:V(),sw:0,q:0,pt:0}));h.hy=0}
    if(v>.08)h.ph=(h.ph+fq*dt)%1;
    h.f.forEach((F,i)=>{const O=h.f![1-i],d=i?-1:1,u=(h.ph+(i?.5:0))%1;const swing=(q: number,lift: number)=>{const e=q*q*(3-2*q);F.p.lerpVectors(F.a,F.to,e);F.p.y+=Math.sin(Math.PI*Math.pow(q,.8))*lift;F.pt=lerp(.62,-.26,sstep(.05,.8,q))};
      if(v>.08){if(u>=st){const q=(u-st)/(1-st),left=(1-u)/fq;if(!F.sw){F.sw=1;F.a.copy(F.p)}const ahead=v*left+v*st/fq*.5;F.to.set(b.x+n*ahead+c*d*.085*s,0,b.z+c*ahead-n*d*.085*s);F.to.y=gr(F.to.x,F.to.z);F.q=q;swing(q,.075+.17*jog)}
        else if(F.sw){F.q+=dt/.12;if(F.q>=1){F.sw=0;F.p.copy(F.to);this.onStep?.(F.p,h,i)}else swing(F.q,.04)}else{const q=u/st;F.pt=q<.16?lerp(-.26,0,q/.16):lerp(0,.62,sstep(.60,1,q))}}
      else{if(F.sw){rest(i,F.to);F.q=Math.min(1,F.q+dt/.36);swing(F.q,.06);if(F.q>=1){F.sw=0;F.p.copy(F.to)}}else{F.pt*=Math.exp(-dt*9);if(!O.sw&&rest(i,tC).distanceTo(F.p)>.15){F.sw=1;F.q=0;F.a.copy(F.p);F.to.copy(tC)}}}
      // ankle pivots over the toe at push-off and over the heel at contact
      const up=.07+(F.pt>0?Math.sin(F.pt)*.135:Math.sin(-F.pt)*.035),fw=F.pt>0?(1-Math.cos(F.pt))*.135:0;P[FL+i].set(F.p.x+n*fw*s,F.p.y+up*s,F.p.z+c*fw*s)});
    // pelvis rides as high as the planted legs allow: an inverted pendulum gives the natural rise and fall
    const wv=Math.cos(TAU*(h.ph-st/2))*mv,tw=Math.cos(TAU*h.ph)*mv,lat=.024*wv;let top=9;for(let i=0;i<2;i++){const F=h.f[i];if(F.sw&&v>.08)continue;const d=i?-1:1,hx=b.x+c*(d*HX+lat)*s,hz=b.z-n*(d*HX+lat)*s,r=Math.hypot(P[FL+i].x-hx,P[FL+i].z-hz);top=Math.min(top,P[FL+i].y+Math.sqrt(Math.max(.2,((LEN.th+LEN.sh-.007)*s)**2-r*r)))}if(top>8)top=b.y+.94*s;
    const want=lerp(top,Math.min(top,b.y+.56*s),cr)-.012*s;h.hy=h.hy&&Math.abs(h.hy-want)<.6?lerp(h.hy,want,1-Math.exp(-dt*13)):want;const hy=(h.hy-b.y)/s;
    h.flinch=(h.flinch||0)*Math.exp(-dt*9);
    h.lean=lerp(h.lean,clamp((h.yr||0)*v*.026,-.13,.13),1-Math.exp(-dt*7));
    const bank=h.lean+(h.sideHit||0)*h.flinch*.12;
    h.ln=lerp(h.ln||0,.02+.045*v+.05*clamp((h.acc_||0),-1.5,1.5)+cr*.22+h.stag*.30-a*.03+jog*.10+(h.lunge||0)*.22,1-Math.exp(-dt*6));const br=(.005+.003*jog)*Math.sin(h.t*(1.7+.3*v)/s),tz=Math.sin(h.ln)*TY-.085*h.flinch,ty=Math.cos(h.ln)*TY*.999,sh=.030*tw+.035*h.flinch*(h.sideHit||0),am=.11*a;
    W(P[HL],HX+lat,hy+.006*wv,.018*tw);W(P[HR],-HX+lat,hy-.006*wv,-.018*tw);W(P[SL],SX+lat*.5+bank,hy+ty+br,tz-sh+am);W(P[SR],-SX+lat*.5+bank,hy+ty+br,tz+sh-am);W(P[HD],lat*.14+bank*1.3,hy+ty+.23+br,tz*1.12+.03+a*.04);
    for(const[d,H,K,F]of[[1,HL,KL,FL],[-1,HR,KR,FR]])ik(P[H],P[F],LEN.th*s,LEN.sh*s,W(tC,d*(.16+cr*.45),hy-.3,3),P[K]);
    // hands follow their targets with a little inertia
    const ay=h.aimP||0,dr=h.draw||0,L=[lerp(.30,.27,jog),lerp(-.10,.17,jog),lerp(.05,.17,jog)-lerp(.10,.17,jog)*tw],Rr=[lerp(-.30,-.27,jog),lerp(-.10,.17,jog),lerp(.04,.15,jog)+lerp(.17,.23,jog)*tw];const mix=(o: number[],x: number,y: number,z: number,k: number)=>{o[0]=lerp(o[0],x,k);o[1]=lerp(o[1],y,k);o[2]=lerp(o[2],z,k)};
    if(h.type=='standard'){const up=h.st=='sign'?.10+.09*Math.sin(h.t*4.2):0;mix(Rr,-.27,.34+up,.30,1)}
    else if(h.type=='shield'&&!h.broken){mix(L,.17,.29,.38,1);mix(Rr,-.15,.33,.36,1)}else if(h.type=='sling'){const w=h.t*13;mix(L,.10,.20,.30,1);mix(Rr,-.12,.20,.20,1);mix(L,.05,.52+ay*.4,.50,a);mix(Rr,-.14+Math.cos(w)*.06,.80+Math.sin(w)*.05,.12,a)}else if(h.type=='glint'){mix(L,.12,.17,.34,1);mix(Rr,-.10,.17,.17,1);mix(L,-.02,.55+ay*.3,.48,a);mix(Rr,-.08,.54,.14,a)}else{mix(L,.05,.56+ay*.5,.55,a);mix(Rr,lerp(.02,-.07,dr),lerp(.55,.62,dr)+ay*.5*(1-dr),lerp(.38,.02,dr),a)}
    if(h.st==='crew'){
      const reach=h.machine==='ram'?.42:0,work=Math.sin(h.t*2.7)*.13;
      mix(L,.18-Math.sign(h.dx)*reach,.26+work,.44,1);
      mix(Rr,-.18-Math.sign(h.dx)*reach,.22+work,.44,1)
    }
    if(h.st=='sap'){const k=Math.sin(h.t*5.2),q=k>0?k:k*.4;mix(L,.08,.34+q*.30,.42-q*.10,1);mix(Rr,-.06,.30+q*.34,.44-q*.12,1)}
    // sword work: guard, wind up over the shoulder, cut down and through, recover
    if(h.blade){const q=h.swg>=0?h.swg:-1,w=q<0?0:q<.40?sstep(0,.40,q):1-sstep(.40,.56,q),k=q<.40?0:q<.56?sstep(.40,.56,q):1-sstep(.62,1,q);h.lunge=k;h.bp=lerp(lerp(.85,2.15,w),-.12,k);mix(Rr,-.23,.27,.27,1);mix(Rr,-.27,.74,-.08,w);mix(Rr,.05,.24,.56,k);if(h.type!='shield')h.ally?mix(L,.13,.33+(h.blk||0)*.18,.36,1):mix(L,.27,.14,.14-k*.2,1)}else h.lunge=0;
    if(!h.hl||!dt){h.hl=L.slice();h.hr=Rr.slice()}else{const k=1-Math.exp(-dt*(h.blade?24:a>.6?17:11));mix(h.hl,...L as XYZ,k);mix(h.hr!,...Rr as XYZ,k)}
    W(P[AL],h.hl[0]+lat*.5+bank,hy+h.hl[1],tz+h.hl[2]);W(P[AR],h.hr![0]+lat*.5+bank,hy+h.hr![1],tz+h.hr![2]);ik(P[SR],P[AR],LEN.ua*s,LEN.fa*s,W(tC,-.75,hy-.5,-.9),P[ER]);ik(P[SL],P[AL],LEN.ua*s,LEN.fa*s,W(tC,.75,hy-.5,-.9),P[EL])}
  kill(h: Husk,imp: T.Vector3,hd?: boolean){if(h.st=='dead')return;h.st='dead';h.dt=0;const dt=1/60,vx=Math.sin(h.yaw)*h.v,vz=Math.cos(h.yaw)*h.v,big=clamp(.68+.072*imp.length(),.72,1.2)/h.scale,tw=clamp((h.sideHit||0)*.35+rnd(-.15,.15),-.45,.45),run=clamp(h.v/3.2);h.fw=V(Math.sin(h.yaw),0,Math.cos(h.yaw));h.side=rnd()<.5?1:-1;
    h.old=h.pts.map((p: Vec,i)=>{const up=i>=SL&&i<=HD?1:i<2?.6:i>=EL?.8:.12,k=hd?(i==HD?1.5:i==SL||i==SR?.9:.25):up;const sd=(i%2?-1:1)*tw*(i==SL||i==SR||i>=EL?1.5:.5),fx=Math.sin(h.yaw),fz=Math.cos(h.yaw),low=i==FL||i==FR||i==KL||i==KR,m=low?1-run*.75:1+run*.28;return V(p.x-(vx*m+imp.x*k*big+fx*sd)*dt,p.y-(imp.y*k*big+(low?run*1.5:.35+run*1.1))*dt,p.z-(vz*m+imp.z*k*big+fz*sd)*dt)});h.acc=0;h.still=0;h.gun=V().copy(h.pts[AL]);h.gv=V(vx*.6+rnd(-.5,.5),rnd(1.6,3.4),vz*.8+rnd(-1,1));h.gv.addScaledVector(imp,.45);h.gr=h.yaw;h.hit0=0;h.thump=[];h.skid=0}
  // ---- falling body: jointed, with muscle tone that drains away and knees and elbows that only bend one way ----
  rag(h: Husk,dt: number){
    const tower=h.tower;
    // A crew rides its deck down when the tower buckles.
    const deck=!tower||tower.down>=1?0:tower.hp>0?h.p.y:tower.y+(h.p.y-tower.y)*tower.m.scale.y;
    const floor=(x: number,z: number)=>deck&&Math.abs(x-tower!.x)<1.5&&Math.abs(z-tower!.z)<1.5?Math.max(deck,height(x,z)):height(x,z);
    h.acc=Math.min(h.acc+dt,.05);const s=h.scale,st=1/120;while(h.acc>=st){h.acc-=st;h.dt+=st;if(h.still>.5)continue;const P=h.pts,O=h.old,tone=Math.max(0,1-h.dt/.30);let mvt=0;
      const k0=h.ps||1/60,kk=st/k0;h.ps=st;for(let i=0;i<13;i++){const p=P[i],o=O![i],vx=clamp((p.x-o.x)*kk*.997,-.09,.09),vy=clamp((p.y-o.y)*kk*.997,-.09,.09),vz=clamp((p.z-o.z)*kk*.997,-.09,.09);o.copy(p);p.x+=vx;p.y+=vy-9.8*st*st;p.z+=vz;mvt=Math.max(mvt,Math.abs(vx)+Math.abs(vy)+Math.abs(vz))}
      // Nobody falls through a wagon, a pier or an engine.
      if(!tower)for(const list of [near(P[0].x,P[0].z),this.moving?.()||[]])for(const q of list)for(let i=0;i<13;i++){const p=P[i],d=depth(q,p.x,p.z,.07*s);if(d>0&&p.y<height(p.x,p.z)+q.top!){const k=Math.min(d,.03);p.x+=OUT.x*k;p.z+=OUT.z*k;O![i].x+=OUT.x*k;O![i].z+=OUT.z*k}}
      const pull=(a: number,b: number,l: number,k: number)=>{tA.subVectors(P[b],P[a]);const d=tA.length()||1e-4,f=(d-l)/d*.5*k;P[a].addScaledVector(tA,f);P[b].addScaledVector(tA,-f)};
      for(let k=0;k<7;k++){for(const[a,b,l]of STICK)pull(a,b,l*s,1);
        // limits: no folding flat, no limb through the trunk
        const min=(a: number,b: number,l: number)=>{if(P[a].distanceTo(P[b])<l*s)pull(a,b,l*s,.8)};min(HL,FL,.34);min(HR,FR,.34);min(SL,AL,.22);min(SR,AR,.22);min(KL,KR,.13);min(FL,FR,.14);min(SL,KL,.42);min(SR,KR,.42);min(HD,KL,.55);min(HD,KR,.55);
        if(tone>0){pull(HL,FL,.80*s,.05*tone);pull(HR,FR,.80*s,.05*tone);pull(SL,KL,.92*s,.04*tone);pull(SR,KR,.92*s,.04*tone)}
        Y.addVectors(P[SL],P[SR]).sub(P[HL]).sub(P[HR]).normalize();X.subVectors(P[HL],P[HR]).normalize();Z.crossVectors(X,Y).normalize();
        for(const[a,b,c,g]of[[HL,KL,FL,1],[HR,KR,FR,1],[SL,EL,AL,-1],[SR,ER,AR,-1]]){tB.addVectors(P[a],P[c]).multiplyScalar(.5);const e=tC.subVectors(P[b],tB).dot(Z)*g;if(e<.012){const q=(.012-e)*.5*g;P[b].addScaledVector(Z,q);P[a].addScaledVector(Z,-q*.5);P[c].addScaledVector(Z,-q*.5)}}
        for(let i=0;i<13;i++){const p=P[i],r=(i<4?.115:i==4?.11:i<7?.065:i<9?.055:.045)*s,g=floor(p.x,p.z)+r;if(p.y<g){p.y=g;const o=O![i],m=h.dt<1.1?(i<7?.055:.035):i<7?.30:.16;if(h.dt>.12&&h.dt<4){const vx=(p.x-o.x)/st,vz=(p.z-o.z)/st,v=Math.hypot(vx,(p.y-o.y)/st,vz);if(i>3&&i<7&&!h.thump[i]&&v>1){h.thump[i]=1;this.onThump?.(p,v,h)}if(i<5&&h.dt>h.skid&&Math.hypot(vx,vz)>.9){h.skid=h.dt+.045;this.onSkid?.(p,vx,vz,h)}}if(i<4&&!h.hit0&&h.dt>.12){h.hit0=1;this.onFall?.(p,Math.hypot(p.x-o.x,p.y-o.y,p.z-o.z)/st,h)}o.x=lerp(o.x,p.x,m);o.z=lerp(o.z,p.z,m);if(o.y<p.y-.004)o.y=p.y-.004}}}
      steady(P,O,st);
      h.still=h.dt>1.3&&mvt<.0035?h.still+st:0;if(h.dt>6)h.still=1;
      h.gv.y-=9.8*st;h.gun.addScaledVector(h.gv,st);const g=floor(h.gun.x,h.gun.z)+.03;if(h.gun.y<g){if(h.gv.y<-1.6)this.onDrop?.(h.gun,-h.gv.y,h);h.gun.y=g;h.gv.multiplyScalar(.35);h.gv.y*=-.4}else h.gr+=st*2.2}}
  draw(){
    for(const n in this.m)this.m[n].count=0;
    for(const n in this.C)this.C[n].n=0;
    for(const h of this.L)if(!h.gone)this.drawOne(h);
    for(const h of this.G)if(!h.gone)this.drawOne(h);
    for(const n in this.C)this.C[n].end();
    for(const n in this.m)upload(this.m[n])
  }
  // Fingers close a little short of the joint, so whatever the hand holds sits back in the palm.
  held(h: Husk,i: number,out: T.Vector3){return out.copy(h.pts[AL+i]).sub(h.pts[EL+i]).setLength(-.030*h.scale).add(h.pts[AL+i])}
  put(name: string,matrix: T.Matrix4){const q=this.m[name];q.setMatrixAt(q.count++,matrix)}
  strand(p: Vec,q: T.Vector3){
    SY.subVectors(p,q);const l=SY.length();SY.divideScalar(l);
    SX_.set(1,0,.3).cross(SY).normalize();SZ.crossVectors(SX_,SY);
    M.makeBasis(SX_,SY,SZ).scale(tD.set(1,l,1)).setPosition(p);this.put('str',M)
  }
  // Trunk frame: tA pelvis, tB shoulders, RT right, UPV up the spine, FW forward.
  trunk(h: Husk){
    const P=h.pts;
    tA.addVectors(P[HL],P[HR]).multiplyScalar(.5);tB.addVectors(P[SL],P[SR]).multiplyScalar(.5);
    UPV.subVectors(tB,tA).normalize();RT.subVectors(P[SL],P[SR]).normalize();
    FW.crossVectors(RT,UPV).normalize();RT.crossVectors(UPV,FW)
  }
  // Which way the head points, in X, Y and Z.
  gaze(h: Husk){
    if(h.st!=='dead'){
      const l=h.yaw+(h.look||0)*(h.guard?1-.9*sstep(.1,1.5,h.v):1),pt=clamp((h.ln||0)*.35+(h.cr||0)*-.05,-.3,.3);
      Z.set(Math.sin(l)*Math.cos(pt),-Math.sin(pt),Math.cos(l)*Math.cos(pt));X.set(Math.cos(l),0,-Math.sin(l));Y.crossVectors(Z,X)
    }else{
      Y.subVectors(h.pts[HD],tB).normalize();X.copy(RT).addScaledVector(Y,-RT.dot(Y)).normalize();Z.crossVectors(X,Y)
    }
  }
  // Place and turn of the part of the body that a hit landed on, the way the skin is drawn,
  // so that a bolt stuck in it moves with it. seg: the joints at either end of a limb.
  frame(h: Husk,part: string | undefined,seg: number[] | undefined,p: Vec,q: T.Quaternion){
    const P=h.pts;this.trunk(h);
    if(part==='head'){this.gaze(h);M.makeBasis(X,Y,Z);p.copy(P[HD])}
    else if(part==='body'){M.makeBasis(RT,UPV,FW);p.copy(tB)}
    else{
      const arm=part==='arm',[a,b,c,ra,rb,rc]=(arm?ARMS:LEGS).find(l=>l[0]===seg![0]||l[1]===seg![0])!;
      if(arm)M.makeBasis(RT,UPV,FW);
      else{X.subVectors(P[HL],P[HR]).normalize();Z.crossVectors(X,UPV).normalize();X.crossVectors(UPV,Z);M.makeBasis(X,UPV,Z)}
      aimLimb(QS[0].setFromRotationMatrix(M),ra,rb,P[a],P[b],q);
      if(seg![0]===b)aimLimb(QS[1].copy(q),rb,rc,P[b],P[c],q);
      p.copy(P[seg![0]]);return
    }
    q.setFromRotationMatrix(M)
  }
  // The middle line of that part, from a to b.
  core(h: Husk,part: string,seg: number[] | undefined,a: T.Vector3,b: T.Vector3){
    const P=h.pts;
    if(part==='head'){a.copy(P[HD]);b.copy(a).y+=.001} // Never quite a point, so it has a direction.
    else if(part==='body'){this.trunk(h);a.copy(tA);b.copy(tB)}
    else{a.copy(P[seg![0]]);b.copy(P[seg![1]])}
  }
  drawOne(h: Husk){
    h.id??=(this.n=(this.n||0)+1);
    const s=h.scale,alive=h.st!=='dead';
    this.trunk(h);
    M.makeBasis(RT,UPV,FW).scale(tD.set(s,s,s));
    if(h.type==='chief')this.put('plate',M.setPosition(tA));
    if(h.type==='standard')this.put('gilt',M.setPosition(tA));
    if(h.cell){
      (h.cellP??=V()).copy(tA).addScaledVector(UPV,.42*s).addScaledVector(FW,-.30*s);
      this.put('cell',M.setPosition(h.cellP))
    }
    const crowd=this.C[h.ally?'gA':h.guard?'gT':h.type!=='chief'&&h.id%5<3?'rB':'rA'];
    if(crowd.n<crowd.max)this.skin(crowd,h,alive);
    this.gear(h,alive)
  }
  // Which way each palm faces, and how firmly the hand is rolled to it.
  palms(h: Husk){
    const g=GRIP;g.l=g.r=null;g.kl=g.kr=0;
    if(h.blade){
      const a=h.bp||0;g.r=GR.copy(FW).multiplyScalar(-Math.cos(a)).addScaledVector(UPV,-Math.sin(a));g.kr=1;
      if(h.ally){g.l=GL.copy(UPV).negate();g.kl=1}
    }else if(h.type==='shield'&&!h.broken){g.l=g.r=GL.copy(UPV).negate();g.kl=g.kr=1}
    else if(h.type==='standard'){g.r=GR.copy(FW).negate();g.kr=1}
    else if(h.type==='sling'){g.l=GL.copy(FW).negate();g.kl=.5;g.r=GR.set(0,1,0);g.kr=h.aim}
    else if(h.type==='glint'){g.l=GL.copy(RT);g.kl=.6*h.aim;g.r=GR.set(0,-1,0);g.kr=.8}
    else{g.l=h.aim>.35?GL.set(0,-1,0):GL.copy(FW).negate();g.kl=1;g.r=GR.set(0,-1,0);g.kr=h.aim}
    return g
  }
  // ---- one continuous skin over fifteen bones ----
  skin(K: Crowd,h: Husk,alive: boolean){
    const P=h.pts,s=h.scale,wd=h.wd||1,[qp,qc,qh,qu,qf,q1,q2]=QS;
    X.subVectors(P[HL],P[HR]).normalize();Z.crossVectors(X,UPV).normalize();X.crossVectors(UPV,Z);
    K.basis(X,UPV,Z,qp);K.basis(RT,UPV,FW,qc);
    K.bone(0,tA,qp,s,RP,wd);K.bone(1,tB,qc,s,RC,wd);
    this.gaze(h);
    K.bone(2,P[HD],K.basis(X,Y,Z,qh),s,RH);
    const g=alive?this.palms(h):LIMP,rl=h.rl??=[];
    for(let i=0;i<2;i++){
      const [sh,el,ha,rs,re,rg,la]=ARMS[i],want=i?g.r:g.l;
      K.bone(3+i,P[sh],aimLimb(qc,rs,re,P[sh],P[el],qu),s,rs);
      aimLimb(qu,re,rg,P[el],P[ha],qf);AX.subVectors(P[ha],P[el]).normalize();
      let a=want?roll(qf,la,AX,want,i?g.kr:g.kl):0;rl[i]=a=lerp(rl[i]??a,a,.35);
      K.bone(5+i,P[el],q1.setFromAxisAngle(AX,a*.45).multiply(qf),s,re);
      K.bone(7+i,P[ha],q2.setFromAxisAngle(AX,a).multiply(qf),s,rg)
    }
    for(let i=0;i<2;i++){
      const [hi,kn,ft,rh,rk,ra]=LEGS[i];
      K.bone(9+i,P[hi],aimLimb(qp,rh,rk,P[hi],P[kn],qu),s,rh,wd);
      K.bone(11+i,P[kn],aimLimb(qu,rk,ra,P[kn],P[ft],qf),s,rk,wd);
      if(alive&&h.f){
        const pt=h.f[i].pt,c=Math.cos(pt),n=Math.sin(pt),cy=Math.cos(h.yaw),sy=Math.sin(h.yaw);
        Z.set(sy*c,-n,cy*c);Y.set(sy*n,c,cy*n);X.crossVectors(Y,Z);K.basis(X,Y,Z,q1)
      }else q1.copy(qf);
      K.bone(13+i,P[ft],q1,s,ra)
    }
    K.add(h.type,h.sk||1,h.id,alive?h.t:null,h.v,h.set)
  }
  // Shields, blades, slings, bows and crossbows.
  gear(h: Husk,alive: boolean){
    const P=h.pts,s=h.scale,shield=h.type==='shield';
    if(shield&&!h.broken){
      if(alive)M.makeBasis(RT,UPV,FW).setPosition((h.shP??=V()).copy(tA).addScaledVector(FW,.55*s).addScaledVector(UPV,.12));
      else M.makeRotationFromEuler(EU.set(-1.45,h.yaw,0,'YXZ')).setPosition(h.gun);
      this.put('shield',M)
    }
    if(h.blade&&alive){
      const a=h.bp||0;
      Z.copy(FW).multiplyScalar(Math.cos(a)).addScaledVector(UPV,Math.sin(a)).normalize();
      Y.crossVectors(Z,RT).normalize();X.crossVectors(Y,Z);
      this.put('sword',M.makeBasis(Y,X,Z).setPosition(this.held(h,1,HOLD)));
      M.makeBasis(RT,UPV,FW);
      if(h.ally)this.put('buck',M.setPosition(tC.copy(P[AL]).addScaledVector(FW,.07)));
      else if(!shield)this.put('gun',M.multiply(SLUNG).setPosition(tC.copy(tA).addScaledVector(UPV,.36).addScaledVector(FW,-.20)));
      return
    }
    if(h.type==='sling'){
      if(!alive)return;
      const w=h.t*13,r=.55,hand=P[AR],pouch=(h.muz??=V()).copy(hand);
      if(h.aim>.35)pouch.addScaledVector(FW,Math.cos(w)*r).addScaledVector(RT,Math.sin(w)*r).addScaledVector(UPV,.12);
      else pouch.addScaledVector(UPV,-.5).addScaledVector(FW,.05);
      this.strand(hand,pouch);this.put('stone',M.makeTranslation(pouch));return
    }
    if(h.type==='standard'){
      if(!alive){this.put('signum',M.makeRotationFromEuler(EU.set(1.5,h.gr,0,'YXZ')).setPosition(h.gun));return}
      // Carried upright, swinging a little from side to side while he shows it.
      Y.copy(WUP).addScaledVector(FW,.10).addScaledVector(RT,h.st==='sign'?.13*Math.sin(h.t*2.1):.03).normalize();
      X.crossVectors(Y,FW).normalize();Z.crossVectors(X,Y);
      this.put('signum',M.makeBasis(X,Y,Z).setPosition(P[AR]));return
    }
    if(shield&&!h.bow||h.st==='crew')return;
    const xb=h.type==='glint',name=h.ally?'sword':xb?'xb':'gun';
    if(!alive){this.put(name,M.makeRotationFromEuler(EU.set(h.gr*.3,h.gr,1.5,'XYZ')).setPosition(h.gun));return}
    const aimed=h.aim>.35,hand=this.held(h,xb?1:0,HOLD);
    if(aimed)Z.subVectors(P[AL],P[AR]);else Z.copy(FW).addScaledVector(UPV,-.35);
    Z.normalize();X.crossVectors(WUP,Z).normalize();Y.crossVectors(Z,X);
    if(!xb){Y.addScaledVector(X,-.22).normalize();X.crossVectors(Y,Z)}
    this.put(name,M.makeBasis(X,Y,Z).setPosition(hand));
    (h.muz??=V()).copy(P[AL]).addScaledVector(Z,.25);
    if(xb)return;
    const drawn=(h.draw||0)>.02;
    if(aimed&&drawn)this.held(h,1,NOCK);else NOCK.copy(hand).addScaledVector(Z,-.135);
    for(const e of ENDS)this.strand(TIP.copy(hand).addScaledVector(Y,e*.655).addScaledVector(Z,-.135),NOCK);
    if(!drawn)return;
    Z.subVectors(hand,NOCK).normalize();X.crossVectors(WUP,Z).normalize();Y.crossVectors(Z,X);
    this.put('arr',M.makeBasis(X,Y,Z).setPosition(NOCK))
  }
  guard(p: Vec){const h=this.spawn('husk',p,{guard:1,st:'post',sp:0,hp:3});this.L.pop();this.G.push(h);return h}
  // returns nearest hit along ray segment. The dead stop bolts too, wherever they lie.
  hit(o: Vec,d: Vec,max: number,who='p'){
    let best: Hit | null=null;
    // Player bolts can strike either side. AI shots only test opponents.
    const raiders=who==='e'?0:this.L.length,total=raiders+(who==='g'?0:this.G.length);
    for(let i=0;i<total;i++){
      const h=i<raiders?this.L[i]:this.G[i-raiders];
      if(h.gone)continue;const dead=h.st==='dead';tA.copy(dead?h.pts[HL]:h.p).sub(o);const t=tA.dot(d);if(t<-3||t>max+3)continue;if(tA.addScaledVector(d,-t).lengthSq()>9)continue;const P=h.pts,s=h.scale;const T_=(a: T.Vector3,b: T.Vector3,r: number,part: HitPart,seg?: number[])=>{const q=capsule(o,d,a,b,r*s);if(q!==null&&q>=0&&q<=max&&(!best||q<best.t))best={t:q,h,part,seg}};
      if(h.shP&&!dead){tA.set(Math.sin(h.yaw),0,Math.cos(h.yaw));const dn=d.dot(tA);if(dn<-.05){const q=tB.copy(h.shP).sub(o).dot(tA)/dn;if(q>0&&q<=max){tC.copy(o).addScaledVector(d,q).sub(h.shP);const lx=tC.x*tA.z-tC.z*tA.x;if(Math.abs(lx)<.48&&Math.abs(tC.y)<.68&&(!best||q<best.t))best={t:q,h,part:'shield'}}}}
      T_(P[HD],P[HD],.17,'head');if(h.cell&&h.cellP&&!dead)T_(h.cellP,h.cellP,.24,'cell');tA.addVectors(P[HL],P[HR]).multiplyScalar(.5);tB.addVectors(P[SL],P[SR]).multiplyScalar(.5);T_(tA,tB,.22,'body');for(const g of SHINS)T_(P[g[0]],P[g[1]],.10,'leg',g);for(const g of SLEEVES)T_(P[g[0]],P[g[1]],.08,'arm',g)}return best}}

// The joint limits can wind a falling body up like a top. Take out any turn about the vertical
// faster than SPIN radians a second, so he goes down the way he was hit.
const SPIN=.6;
function steady(P: T.Vector3[],O: T.Vector3[] | null,dt: number){
  // Measured on the hips and shoulders, then taken out of the whole body.
  let x=0,z=0,u=0,w=0,turn=0,mass=0;
  for(let i=0;i<4;i++){x+=P[i].x/4;z+=P[i].z/4;u+=(P[i].x-O![i].x)/4;w+=(P[i].z-O![i].z)/4}
  for(let i=0;i<4;i++){const a=P[i].x-x,b=P[i].z-z;turn+=b*(P[i].x-O![i].x-u)-a*(P[i].z-O![i].z-w);mass+=a*a+b*b}
  const r=turn/Math.max(mass,.02),over=r-clamp(r,-SPIN*dt,SPIN*dt);
  if(over)for(const p of P){const a=p.x-x,b=p.z-z;p.x-=over*b;p.z+=over*a}
}
function ik(a: T.Vector3,b: T.Vector3,l1: number,l2: number,pole: T.Vector3,out: T.Vector3){const d=tA.subVectors(b,a);let L=d.length();const m=(l1+l2)*.999;if(L>m){d.multiplyScalar(m/L);b.copy(a).add(d);L=m}d.divideScalar(L||1);const x=(l1*l1-l2*l2+L*L)/(2*L),y=Math.sqrt(Math.max(0,l1*l1-x*x));tB.subVectors(pole,a);tB.addScaledVector(d,-tB.dot(d)).normalize();return out.copy(a).addScaledVector(d,x).addScaledVector(tB,y)}
