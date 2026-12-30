import {capsule} from './physics.ts';
import {LIGHT,simplify} from './light.ts';
import * as T from 'three';
import {V,Kit,hullMat,upload,clamp,lerp,sstep,rnd} from './core.ts';
import {floorAt} from './farm.ts';
import {GALLERY,wallFloor} from './arena.ts';
import {height,mound} from './world.ts';
import {near,depth,OUT} from './bodies.ts';
import {outfits,spend,Crowd,DIM,J as RJ,aimLimb,roll} from './body.ts';
import {parts} from './parts.ts';
import {BUILT} from './built.ts';
import {indexed} from './weld.ts';
import {ARENA,GREEN,HOME,SHIP} from './place.ts';
import type {Foot, Hit, HitPart, Husk, RaiderType, Solid, Vec, XYZ} from './types.ts';
const usesArbalest=(h: Husk)=>h.type==='glint'||HOME&&h.type==='chief';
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

export class Husks{
  declare L: Husk[];
  declare G: Husk[];
  declare V: Husk[]; // Villagers, only at the Mountain Gates.
  declare hm: T.Material;
  declare lm: T.MeshBasicMaterial;
  declare m: Record<string, T.InstancedMesh>;
  declare C: Record<string, Crowd>;
  declare n?: number;
  // Set by game/people.ts: engines on the move, and what falls and footsteps stir up.
  declare moving?: () => Solid[];
  declare settle?: (h: Husk, dt: number) => void;
  // Decks afloat, and what falls into the sea.
  declare deck?: (x: number, z: number, y: number) => number | null;
  declare onSplash?: (p: Vec) => void;
  declare onFall?: (p: Vec, v: number, h: Husk) => void;
  declare onThump?: (p: Vec, v: number, h: Husk) => void;
  declare onSkid?: (p: Vec, vx: number, vz: number, h: Husk) => void;
  declare onDrop?: (p: Vec, v: number, h: Husk) => void;
  declare onStep?: (p: Vec, h: Husk, i: number) => void;
  constructor(scene: T.Scene){this.L=[];this.G=[];this.V=[];this.hm=hullMat({side:T.DoubleSide});this.lm=new T.MeshBasicMaterial({color:new T.Color(0xd8781c).multiplyScalar(.7),fog:false});this.m={};const P: Record<string,T.BufferGeometry>=BUILT.parts??parts(),mul: Record<string,number>={str:2};const OF: Record<string,T.BufferGeometry>=BUILT.outfits??outfits(GREEN);spend();this.C={};for(const n in OF)this.C[n]=new Crowd(scene,OF[n],n=='gA'?24:n=='gT'?40:n[0]=='v'?16:MAXH);
   for(const n in P){const glow=n=='cell';const q=new T.InstancedMesh(LIGHT?simplify(P[n],.035):indexed(P[n]),glow?this.lm:this.hm,MAXH*(mul[n]||1));q.frustumCulled=false;q.castShadow=!glow;q.receiveShadow=!glow;q.count=0;scene.add(q);this.m[n]=q}}
  spawn(type: RaiderType,p: Vec,o: Partial<Husk>={}): Husk{const h: Husk={type,p:p.clone(),yaw:0,v:0,ph:rnd(1),hp:type==='chief'?8:1,st:'run',cr:0,aim:0,t:rnd(2),tgt:null,pts:Array.from({length:13},()=>V()),old:null,stag:0,scale:type=='shield'?1.04:type=='chief'?1.07:type=='lob'?1.08:1,fire:rnd(1,3),sp:type=='shield'?1.5:type=='lob'?1.9:rnd(2.5,3.2),lean:0,cell:type=='lob',...o} as Husk;h.maxHP=h.hp;h.scale*=rnd(.95,1.05);h.wd=rnd(.94,1.13);h.sk=rnd(.70,1.10);this.L.push(h);this.pose(h,0);return h}
  // ---- locomotion: feet are planted in the world and the body travels over them ----
  pose(h: Husk,dt: number){if(dt>0&&h.duty!=='quay')this.settle?.(h,dt);const s=h.scale,P=h.pts,b=h.p,c=Math.cos(h.yaw),n=Math.sin(h.yaw),v=h.v,cr=h.cr,a=h.aim,TAU=6.2832,W=(o: Vec,x: number,y: number,z: number)=>o.set(b.x+(c*x+n*z)*s,b.y+y*s,b.z+(-n*x+c*z)*s),gr=(x: number,z: number)=>HOME||ARENA||h.duty==='quay'||h.boat||h.guard&&!h.ally?b.y:height(x,z);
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
    else if(h.type=='shield'&&!h.broken){mix(L,.17,.29,.38,1);mix(Rr,-.15,.33,.36,1)}else if(h.type=='sling'){const w=h.t*13;mix(L,.10,.20,.30,1);mix(Rr,-.12,.20,.20,1);mix(L,.05,.52+ay*.4,.50,a);mix(Rr,-.14+Math.cos(w)*.06,.80+Math.sin(w)*.05,.12,a)}else if(usesArbalest(h)){mix(L,.12,.17,.34,1);mix(Rr,-.10,.17,.17,1);mix(L,-.02,.55+ay*.3,.48,a);mix(Rr,-.08,.54,.14,a)}else{mix(L,.05,.56+ay*.5,.55,a);mix(Rr,lerp(.02,-.07,dr),lerp(.55,.62,dr)+ay*.5*(1-dr),lerp(.38,.02,dr),a)}
    if(h.st==='crew'&&!h.boat){
      const reach=h.machine==='ram'?.42:0,work=Math.sin(h.t*2.7)*.13;
      mix(L,.18-Math.sign(h.dx)*reach,.26+work,.44,1);
      mix(Rr,-.18-Math.sign(h.dx)*reach,.22+work,.44,1)
    }
    if(h.duty==='row'){const k=Math.cos(h.oar||0),e=.10*Math.max(0,Math.sin(h.oar||0));mix(L,.24,.20+e,.36-.17*k,1);mix(Rr,-.24,.20+e,.36-.17*k,1);h.ln=lerp(h.ln||0,.12-.26*k,.2)}
    else if(h.duty==='helm'){const k=.05*Math.sin(h.t*.9);mix(L,.10+k,.20,.36,1);mix(Rr,-.14+k,.26,.30,1)}
    else if(h.duty==='quay'&&h.guard){mix(L,.2,.4,.41,1);mix(Rr,-.2,.36,.41,1)}
    // Village work. Tools are drawn between the hands, see game/villagers.ts.
    if(h.job)toil(h,mix,L,Rr);
    if(h.hill&&!h.blade){const q=h.aim*sstep(0,.7,h.draw||0);mix(Rr,-.27,.20+.52*q,.16-.38*q,1);mix(L,.16,.10+.34*q,.24+.24*q,1)}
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
    const wet=SHIP&&!!this.deck,floor=(x: number,z: number,y=99)=>HOME?floorAt(x,z):ARENA?(h.mound?GALLERY.y:wallFloor(x,z)):wet?this.deck!(x,z,y)??height(x,z):deck&&Math.abs(x-tower!.x)<1.5&&Math.abs(z-tower!.z)<1.5?Math.max(deck,height(x,z)):h.mound?mound(x,z):height(x,z);
    h.acc=Math.min(h.acc+dt,.05);const s=h.scale,st=1/120;while(h.acc>=st){h.acc-=st;h.dt+=st;if(h.still>.5)continue;const P=h.pts,O=h.old,tone=Math.max(0,1-h.dt/.30);let mvt=0;
      const k0=h.ps||1/60,kk=st/k0;h.ps=st;for(let i=0;i<13;i++){const p=P[i],o=O![i],vx=clamp((p.x-o.x)*kk*.997,-.09,.09),vy=clamp((p.y-o.y)*kk*.997,-.09,.09),vz=clamp((p.z-o.z)*kk*.997,-.09,.09);o.copy(p);p.x+=vx;p.y+=wet&&p.y<-.05?vy*.93-1.4*st*st:vy-9.8*st*st;p.z+=vz;mvt=Math.max(mvt,Math.abs(vx)+Math.abs(vy)+Math.abs(vz))}
      // Nobody falls through a wagon, a pier or an engine.
      if(!tower)for(const list of [near(P[0].x,P[0].z),this.moving?.()||[]])for(const q of list)if(!(q.mound&&h.mound))for(let i=0;i<13;i++){const p=P[i],d=depth(q,p.x,p.z,.07*s);if(d>0&&p.y<height(p.x,p.z)+q.top!){const k=Math.min(d,.03);p.x+=OUT.x*k;p.z+=OUT.z*k;O![i].x+=OUT.x*k;O![i].z+=OUT.z*k}}
      const pull=(a: number,b: number,l: number,k: number)=>{tA.subVectors(P[b],P[a]);const d=tA.length()||1e-4,f=(d-l)/d*.5*k;P[a].addScaledVector(tA,f);P[b].addScaledVector(tA,-f)};
      for(let k=0;k<7;k++){for(const[a,b,l]of STICK)pull(a,b,l*s,1);
        // limits: no folding flat, no limb through the trunk
        const min=(a: number,b: number,l: number)=>{if(P[a].distanceTo(P[b])<l*s)pull(a,b,l*s,.8)};min(HL,FL,.34);min(HR,FR,.34);min(SL,AL,.22);min(SR,AR,.22);min(KL,KR,.13);min(FL,FR,.14);min(SL,KL,.42);min(SR,KR,.42);min(HD,KL,.55);min(HD,KR,.55);
        if(tone>0){pull(HL,FL,.80*s,.05*tone);pull(HR,FR,.80*s,.05*tone);pull(SL,KL,.92*s,.04*tone);pull(SR,KR,.92*s,.04*tone)}
        Y.addVectors(P[SL],P[SR]).sub(P[HL]).sub(P[HR]).normalize();X.subVectors(P[HL],P[HR]).normalize();Z.crossVectors(X,Y).normalize();
        for(const[a,b,c,g]of[[HL,KL,FL,1],[HR,KR,FR,1],[SL,EL,AL,-1],[SR,ER,AR,-1]]){tB.addVectors(P[a],P[c]).multiplyScalar(.5);const e=tC.subVectors(P[b],tB).dot(Z)*g;if(e<.012){const q=(.012-e)*.5*g;P[b].addScaledVector(Z,q);P[a].addScaledVector(Z,-q*.5);P[c].addScaledVector(Z,-q*.5)}}
        for(let i=0;i<13;i++){const p=P[i],r=(i<4?.115:i==4?.11:i<7?.065:i<9?.055:.045)*s,g=floor(p.x,p.z,p.y)+r;if(p.y<g){p.y=g;const o=O![i],m=h.dt<1.1?(i<7?.055:.035):i<7?.30:.16;if(h.dt>.12&&h.dt<4){const vx=(p.x-o.x)/st,vz=(p.z-o.z)/st,v=Math.hypot(vx,(p.y-o.y)/st,vz);if(i>3&&i<7&&!h.thump[i]&&v>1){h.thump[i]=1;this.onThump?.(p,v,h)}if(i<5&&h.dt>h.skid&&Math.hypot(vx,vz)>.9){h.skid=h.dt+.045;this.onSkid?.(p,vx,vz,h)}}if(i<4&&!h.hit0&&h.dt>.12){h.hit0=1;this.onFall?.(p,Math.hypot(p.x-o.x,p.y-o.y,p.z-o.z)/st,h)}o.x=lerp(o.x,p.x,m);o.z=lerp(o.z,p.z,m);if(o.y<p.y-.004)o.y=p.y-.004}}}
      steady(P,O,st);
      if(wet&&!h.wet&&P[0].y<0&&height(P[0].x,P[0].z)<-.3){h.wet=true;this.onSplash?.(P[0])}
      h.still=h.dt>1.3&&mvt<.0035?h.still+st:0;if(h.dt>6)h.still=1;
      h.gv.y-=9.8*st;h.gun.addScaledVector(h.gv,st);const g=floor(h.gun.x,h.gun.z,h.gun.y)+.03;if(h.gun.y<g){if(h.gv.y<-1.6)this.onDrop?.(h.gun,-h.gv.y,h);h.gun.y=g;h.gv.multiplyScalar(.35);h.gv.y*=-.4}else h.gr+=st*2.2}}
  draw(){
    for(const n in this.m)this.m[n].count=0;
    for(const n in this.C)this.C[n].n=0;
    for(const h of this.L)if(!h.gone)this.drawOne(h);
    for(const h of this.G)if(!h.gone)this.drawOne(h);
    for(const h of this.V)if(!h.gone)this.drawOne(h);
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
    const crowd=this.C[h.job!==undefined?h.woman?'vW':'vM':h.ally?'gA':h.guard?'gT':h.type!=='chief'&&h.id%5<3?'rB':'rA'];
    if(crowd.n<crowd.max)this.skin(crowd,h,alive);
    this.gear(h,alive)
  }
  // Which way each palm faces, and how firmly the hand is rolled to it.
  palms(h: Husk){
    const g=GRIP;g.l=g.r=null;g.kl=g.kr=0;
    if(h.job!==undefined&&h.job!=='hunt'||h.hill&&!h.blade)return g;
    if(h.blade){
      const a=h.bp||0;g.r=GR.copy(FW).multiplyScalar(-Math.cos(a)).addScaledVector(UPV,-Math.sin(a));g.kr=1;
      if(h.ally){g.l=GL.copy(UPV).negate();g.kl=1}
    }else if(h.type==='shield'&&!h.broken){g.l=g.r=GL.copy(UPV).negate();g.kl=g.kr=1}
    else if(h.type==='standard'){g.r=GR.copy(FW).negate();g.kr=1}
    else if(h.type==='sling'){g.l=GL.copy(FW).negate();g.kl=.5;g.r=GR.set(0,1,0);g.kr=h.aim}
    else if(usesArbalest(h)){g.l=GL.copy(RT);g.kl=.6*h.aim;g.r=GR.set(0,-1,0);g.kr=.8}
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
    if(h.duty==='quay'||h.job!==undefined&&(h.job!=='hunt'||!alive))return;
    // A hillman's javelin is drawn with the villagers' tools.
    if(h.hill&&!h.blade){(h.muz??=V()).copy(h.pts[AR]);return}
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
      M.makeBasis(Y,X,Z);if(h.knife)M.scale(tD.set(.8,.8,.5));this.put('sword',M.setPosition(this.held(h,1,HOLD)));
      M.makeBasis(RT,UPV,FW);
      if(h.knife)return;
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
    if(shield&&!h.bow||h.st==='crew'||h.duty==='helm'||h.duty==='gun')return;
    const xb=usesArbalest(h),name=h.ally?'sword':xb?'xb':'gun';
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
  villager(p: Vec){const h=this.spawn('husk',p,{st:'post',sp:0,job:'',hp:3});this.L.pop();this.V.push(h);return h}
  // returns nearest hit along ray segment. The dead stop bolts too, wherever they lie.
  hit(o: Vec,d: Vec,max: number,who='p'){
    let best: Hit | null=null;
    // Player bolts can strike either side. AI shots only test opponents.
    const raiders=who==='e'?0:this.L.length,romans=raiders+(who==='g'?0:this.G.length),total=romans+(who==='g'?0:this.V.length);
    for(let i=0;i<total;i++){
      const h=i<raiders?this.L[i]:i<romans?this.G[i-raiders]:this.V[i-romans];
      if(h.gone)continue;const dead=h.st==='dead';tA.copy(dead?h.pts[HL]:h.p).sub(o);const t=tA.dot(d);if(t<-3||t>max+3)continue;if(tA.addScaledVector(d,-t).lengthSq()>9)continue;const P=h.pts,s=h.scale;const T_=(a: T.Vector3,b: T.Vector3,r: number,part: HitPart,seg?: number[])=>{const q=capsule(o,d,a,b,r*s);if(q!==null&&q>=0&&q<=max&&(!best||q<best.t))best={t:q,h,part,seg}};
      if(h.shP&&!dead){tA.set(Math.sin(h.yaw),0,Math.cos(h.yaw));const dn=d.dot(tA);if(dn<-.05){const q=tB.copy(h.shP).sub(o).dot(tA)/dn;if(q>0&&q<=max){tC.copy(o).addScaledVector(d,q).sub(h.shP);const lx=tC.x*tA.z-tC.z*tA.x;if(Math.abs(lx)<.48&&Math.abs(tC.y)<.68&&(!best||q<best.t))best={t:q,h,part:'shield'}}}}
      T_(P[HD],P[HD],.17,'head');if(h.cell&&h.cellP&&!dead)T_(h.cellP,h.cellP,.24,'cell');tA.addVectors(P[HL],P[HR]).multiplyScalar(.5);tB.addVectors(P[SL],P[SR]).multiplyScalar(.5);T_(tA,tB,.22,'body');for(const g of SHINS)T_(P[g[0]],P[g[1]],.10,'leg',g);for(const g of SLEEVES)T_(P[g[0]],P[g[1]],.08,'arm',g)}return best}}

type Mix=(o: number[],x: number,y: number,z: number,k: number)=>void;
// Where the hands go at work: x to the left, y above the hips, z ahead.
function toil(h: Husk,mix: Mix,L: number[],R: number[]){
  const t=h.t,j=h.job;
  if(j==='knead'){const k=Math.sin(t*4.1);mix(L,.13,.12+.05*k,.42+.08*k,1);mix(R,-.13,.12-.05*k,.42-.08*k,1)}
  else if(j==='wash'){const k=Math.sin(t*2.6);mix(L,.10,.20+.16*k,.40,1);mix(R,-.08,.20-.16*k,.42,1)}
  else if(j==='sweep'||j==='hoe'){const k=j==='hoe'?Math.max(0,Math.sin(t*2.3))**.7:0,s=j==='sweep'?Math.sin(t*2.7)*.16:0;mix(L,.10+s,.06+.40*k,.40+.10*k,1);mix(R,-.16-s*.2,.40+.34*k,.20-.02*k,1)}
  else if(j==='chop'){const q=t*.55%1,up=q<.55?sstep(.05,.5,q):1-sstep(.55,.68,q);mix(L,.06,.02+.72*up,.46-.30*up,1);mix(R,-.05,.10+.86*up,.52-.44*up,1)}
  else if(j==='talk'){const k=Math.sin(t*1.9+(h.id||0)),b=Math.sin(t*.43+(h.id||0)*2);mix(L,.20,.18+.10*k,.26,clamp(b*3));mix(R,-.20,.22+.12*Math.sin(t*2.3),.30,clamp(-b*3))}
  else if(j==='jar'){mix(R,-.24,.74,.10,1)}
  else if(j==='sack'){mix(R,-.20,.66,.16,1);mix(L,.02,.50,.26,1)}
  else if(j==='staff')mix(R,-.30,.26,.24,1)
}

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
