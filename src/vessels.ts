// The ships and boats of the Crossing as models. The merchant ship has ship.ts to herself. HULL, from hull.ts, holds the
// measures that the fight uses as well: where a deck ends, how high it is and what stops a bolt.
import * as T from 'three';
import {V,hash,noise,sstep} from './core.ts';
import {LIGHT} from './light.ts';
import {Timber,amphora,coil,cord,paint} from './wagons.ts';
import {BRONZE,DARK,Form,HULL,Hewn,IRON,OCHRE,PALE,ROPES,WOOD,belt,canvas,coat,dart,disc,eye,few,flat,jug,limb,moon,planks,steps,stitch,strakes,web,wood} from './hull.ts';
import {barrelAt,ship} from './ship.ts';
import type {Geometry} from './types.ts';
export {CABIN,CLUTTER,HULL,beam,rail} from './hull.ts';
export type {Hull,Kind} from './hull.ts';

const turn=(q: T.Quaternion,x: number,y: number,z: number)=>q.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)));

// ---------- skiffs ----------
// Clinker built: each plank laps over the one below. Two crews painted theirs in their own way.
function skiff(style=0){
  const k=new Hewn(),h=HULL.skiff,F=new Form(h,v=>3.95*(.80+.20*v**.7),v=>3.95*(.84+.16*v**.7),z=>.5*sstep(2.6,3.95,z)**2+.30*sstep(2.8,3.95,-z)**2),band=[0x8f2d20,0x2f6663][style],N=few(7,3);
  for(const e of[-1,1]){
    const skin=(v: number,j: number)=>v>1-1/N?coat(band,{w:.5}):v<.45?flat(0x231d19):wood([0x6b482d,0x7a5233,0x5d3f27][j%3]);
    k.part(0);strakes(k,F,e,N,skin,{lap:.026,cuts:2,nu:24,wet:.10});if(!LIGHT){k.part(3);strakes(k,F,e,0,skin,{edges:[0,.40,.52,.68,1-1/N,1],cuts:1,nu:16,wet:.10,far:true,out:-.012})}
    k.part(1);strakes(k,F,e,LIGHT?1:3,(_,j)=>wood([0x5d3f27,0x6b482d][j%2]),{v0:.42,v1:1,out:-.045,inside:true,cuts:1,nu:16,gap:.008,wet:-9});
    k.part(2);belt(k,F,e,1,.032,.05,wood(0x75502f),{nu:24,back:-.075});
    if(LIGHT)continue;k.part(0);
    // Ribs, thole pins with their grommets, and a rubbing strake
    for(let i=0;i<10;i++){const z=-2.75+i*.61;limb(k,[.36,.6,.8,.985].map(v=>F.p(e,F.where(z,.3)[0],v,-.075)),()=>[.034,.028],wood(DARK),{n:2,box:true,side:[0,0,1]})}
    belt(k,F,e,.70,.018,.045,wood(DARK),{nu:26});
    for(const z of[-1.55,-.1]){const p=F.on(e,z,.58,-.02);k.box(.07,.06,.34,{p:[p[0],p[1]+.03,z],...wood(DARK)});for(const d of[-.08,.08])k.bar([p[0],p[1]+.02,z+d],[p[0],p[1]+.19,z+d],.016,wood(PALE),5);k.add(new T.TorusGeometry(.085,.014,3,8),{p:[p[0],p[1]+.09,z],r:[1.5708,0,0],...ROPES})}
    // A few lozenges on the band
    for(let i=0;i<9;i++){const p=F.p(e,-.72+i*.18,.925,.012),l=F.lay(e,p[2],p[1]);k.add(new T.BoxGeometry(.014,.05,.05),{p,q:turn(l.q,.785,0,0),...coat([OCHRE,0xdccfb2][i%2])})}
  }
  // Boards on the ribs, thwarts, and little decks at both ends
  k.part(1);planks(k,h,h.deck,-2.9,2.9,.24,1,undefined,z=>F.on(1,z,h.deck)[0]);
  for(const z of[-1.55,-.1,1.3]){const w=F.on(1,z,.36)[0]-.05;for(const d of[-.075,.075])k.box(w*2,.045,.14,{p:[0,.34,z+d],...wood(d>0?PALE:WOOD),b:.01});if(!LIGHT)k.box(.07,.2,.07,{p:[0,.23,z],...wood(DARK)})}
  for(const e of[-1,1])web(k,[2.95*e,3.25*e,3.5*e,3.72*e],[-1,0,1],(z,x)=>{const p=F.on(1,z,.62+.35*sstep(2.9,3.8,Math.abs(z)));return[x*(p[0]-.03),p[1]-.02+.03*(1-x*x),z]},wood(PALE),{flip:e>0});
  k.part(2);// The bow post curls back and the stern one is cut straight
  const end=(t: number)=>[.05,.4,.7,1].map(v=>F.p(1,t,v)).map(([,y,z])=>[0,y,z+t*.02]);
  limb(k,[...end(1),...(style?[[0,1.72,4.16],[0,2.0,4.08],[0,2.06,3.86],[0,1.92,3.76]]:[[0,1.78,4.22],[0,2.1,4.36],[0,2.32,4.30]])],u=>[.05-.018*u,.075-.035*sstep(.6,1,u)],wood(DARK),{box:true,n:16});
  limb(k,[...end(-1),[0,1.58,-4.02],[0,1.86,-3.94]],u=>[.048-.01*u,.07-.03*u],wood(DARK),{box:true,n:12});k.ball(.07,{p:style?[0,1.90,3.80]:[0,2.36,4.29],...coat(band)},8);
  for(const e of[-1,1])if(!LIGHT){k.part(1);eye(k,F,e,3.12,.62,.105)}
  if(LIGHT)return k.done();
  k.part(0);// A dead man's trophy on the stern post, and what a raiding crew brings: rope, shields, spears, a bailer, a water jar
  for(let i=0;i<9;i++){const a=i*.7;k.bar([Math.cos(a)*.03,1.84,-3.95+Math.sin(a)*.03],[Math.cos(a)*.07+.04,1.38-.16*hash(i,4),-4.0+Math.sin(a)*.07-.03],.014,{c:0x2a1a12,m:0,ro:1,w:0,r2:.004},4)}
  for(let i=0;i<3;i++)k.add(new T.TorusGeometry(.20-.012*i,.024,4,12),{p:[.1,h.deck+.03+i*.035,-2.2],r:[1.5708,0,i],...ROPES});
  k.part(1);for(const [e,z,i] of[[-1,.75,0],[1,-.85,1],[1,2.05,2]] as const){const l=F.lay(e,z,.50,.05);disc(k,l.p,turn(l.q,0,0,0),.30,[0x7a1c16,0x2b2624,0x9a7434][(i+style)%3],[0xb8923f,0xb9b09a,0x2b2624][(i+style)%3],i)}
  k.part(0);for(let i=0;i<4;i++)k.bar([-.50+i*.045,.38+.02*(i%2),-2.0-.1*i],[-.44+i*.05,.42,.9+.1*i],.013,wood(PALE),4);
  k.cyl(.10,.08,.17,{p:[.42,h.deck+.09,-1.0],...wood(WOOD)},9);jug(k,.40,h.deck,.62,.42,[0,1,0]);
  k.add(new T.SphereGeometry(.2,9,6),{p:[-.34,h.deck+.09,2.3],s:[1,.55,1.35],c:0x8a7448,m:0,ro:1,w:.12});
  dart(k,F.on(1,-2.3,.42),F.n(1,-.5,.8),.55,0xd2c4a2);
  return k.done()
}
// What a fire ship carries besides: jars of oil in straw and brushwood, and a basket that already burns.
function load(){
  const k=new Hewn(),bed=(x: number,z: number)=>.34+.10*noise(x*5,z*4)-.18*Math.abs(x)**2;
  web(k,steps(few(10,4),-.72,.72),steps(few(26,8),-2.5,2.0),(x,z)=>[x*(1-.10*Math.abs(z)**1.5*.3),bed(x,z)+.06*hash(x*70|0,z*50|0),z],{c:0x8f7840,m:0,ro:1,w:.09},{flip:true});
  if(!LIGHT){k.part(0);for(let i=0;i<230;i++){const x=(hash(i,1)-.5)*1.5,z=-2.4+4.4*hash(i,2),a=hash(i,3)*6.3,l=.12+.20*hash(i,4),y=bed(x,z)+.06;k.bar([x-Math.cos(a)*l,y+.02,z-Math.sin(a)*l],[x+Math.cos(a)*l,y+.05+.22*hash(i,5),z+Math.sin(a)*l],.010,{c:[0xb49a58,0x9c8449,0xcbb274][i%3],m:0,ro:1,w:.09},3)}
    // Faggots of brushwood along the sides, tied twice
    for(const e of[-1,1])for(let j=0;j<3;j++){const z=-1.7+j*1.35,x=e*.64;for(let i=0;i<11;i++){const a=i*2.4,r=.035*Math.sqrt(i);k.bar([x+Math.cos(a)*r,.58+Math.sin(a)*r,z-.6-.12*hash(i,j)],[x+Math.cos(a)*r*1.4,.60+Math.sin(a)*r*1.4,z+.6+.16*hash(i,j+5)],.018,{c:[0x5a3d28,0x3f2b1d,0x6d4c30][i%3],m:0,ro:1,w:.09,r2:.008},4)}for(const d of[-.3,.3])coil(k,[x,.59,z+d-.02],[x,.59,z+d+.02],.14,.012,2)}}
  k.part(2);// Two rows of jars, black with pitch at the neck, a rag in each
  for(let i=0;i<8;i++){const x=i%2?.30:-.30,z=-1.7+(i>>1)*.86,r=[.10*(hash(i,7)-.5),i,.16*(hash(i,8)-.5)];const clay=[0xb4623a,0xa5552f,0xc07a4c][i%3];if(LIGHT)k.lathe([[0,0],[.10,.2],[.19,.56],[.09,.79],[.06,.95]],{p:[x,.16,z],r,c:clay,m:0,ro:.85,w:.135},7);else jug(k,x,.16,z,1.0,r,clay);k.cyl(.085,.10,.16,{p:[x-r[2]*.9,1.03,z+r[0]*.9],...flat(0x100c0a,{ro:.35})},9);k.bar([x,1.08,z],[x+.05,1.25,z+.03],.035,{c:0xcbb58a,m:0,ro:1,w:.12,r2:.05},5);if(!LIGHT)for(let j=0;j<3;j++){const a=j*2+i;k.bar([x+Math.cos(a)*.10,.99,z+Math.sin(a)*.10],[x+Math.cos(a)*.18,.72-.2*hash(i,j),z+Math.sin(a)*.18],.014,flat(0x100c0a,{ro:.3,r2:.004}),4)}}
  // The basket on its pole, coals under tongues of flame
  k.bar([0,0,2.2],[0,2.45,2.2],.055,wood(DARK),7);for(let i=0;i<few(9,5);i++){const a=i/few(9,5)*6.2832;k.tube([[.05,2.38],[.22,2.48],[.33,2.72],[.35,2.98]].map(([r,y])=>[Math.cos(a)*r,y,2.2+Math.sin(a)*r]),.014,IRON,6)}for(const [r,y] of[[.24,2.50],[.34,2.76],[.355,2.97]])k.tor(r,.016,{p:[0,y,2.2],r:[1.5708,0,0],...IRON},14);
  for(let i=0;i<few(11,4);i++){const a=i*2.4,r=.075*Math.sqrt(i);k.ball(.09,{p:[Math.cos(a)*r,2.62+.10*hash(i,2)+.02*i,2.2+Math.sin(a)*r],c:[0xff5a14,0x3a1208,0xff8a2a][i%3],e:i%3===1?.2:2.6,m:0,ro:1,w:0},6)}
  for(let i=0;i<few(8,4);i++){const a=i*2.4,r=.055*Math.sqrt(i),l=.45+.5*hash(i,9);limb(k,[[Math.cos(a)*r,2.68,2.2+Math.sin(a)*r],[Math.cos(a)*r*1.2+.05,2.68+l*.5,2.2+Math.sin(a)*r-.05],[Math.cos(a)*r*.6-.03,2.68+l,2.2+Math.sin(a)*r*.5-.16]],u=>[.09*(1-u)**.7+.004,.09*(1-u)**.7+.004],{c:i%2?0xffa23a:0xff6a1c,e:3,m:0,ro:1,w:0},{n:6,m:5})}
  return k.done()
}

// ---------- the galley ----------
// The ship of Tacfarinas: low, black and fast, with a bronze ram, a gangway outside her rail and a stern that curls over.
function galley(){
  const k=new Hewn(),h=HULL.galley,Y=h.deck,BLOOD=0x8f1f17,PITCH=0x241d1a,GOLD=0xc7973e,N=LIGHT?7:14;
  const F=new Form(h,v=>v<.38?15.35:14.45+8.8*(v-.70)**2,v=>15.9*(.80+.20*v**.8),z=>z>12?1.5*((z-12)/3.2)**2:z< -11?3.3*((-11-z)/4.9)**2:0,.05);
  for(const e of[-1,1]){
    const skin=(v: number,j: number)=>v<.52?flat(PITCH):v<.68?coat(BLOOD):v<.93?wood([0x3a2a20,0x45301f,0x33251d][j%3]):coat(BLOOD),scars: [number,number,number][]=[[2,1.4,1.2]];
    k.part(0);strakes(k,F,e,N,skin,{cuts:5,nu:56,wet:.16,scars});if(!LIGHT){k.part(3);strakes(k,F,e,0,skin,{edges:[0,.34,.44,.52,.60,.68,.80,.93,1],cuts:3,nu:34,wet:.16,scars,far:true,out:-.025})}
    k.part(1);strakes(k,F,e,LIGHT?1:3,(_,j)=>wood([0x5d432f,0x4a3222][j%2]),{v0:.72,v1:1,out:-.12,inside:true,cuts:3,nu:26,gap:.01,wet:-9});
    belt(k,F,e,.52,.06,.11,coat(GOLD),{nu:46});belt(k,F,e,.69,.05,.10,coat(GOLD),{nu:46});k.part(2);belt(k,F,e,1,.055,.10,wood(DARK),{nu:50,back:-.18});
    // The gangway stands out from the side on knees, over the oars
    const x=(z: number,o: number)=>F.on(e,z,1.45)[0]+e*o,zs=steps(few(40,10),-10.6,10.0),shut=(z: number)=>sstep(-10.6,-9.6,z)*sstep(10,8.8,z);
    web(k,zs,[0,1,2,3,4,5],(z,j)=>[x(z,[-.05,.40,.44,.44,.40,-.05][j]*(.12+.88*shut(z))),[1.43,1.43,1.47,1.74,1.78,1.78][j],z],wood(0x5d432f),{flip:e>0,tone:(_,j)=>j===1||j===4?.7:1});
    if(LIGHT)continue;k.part(1);
    web(k,zs,[0,1],(z,j)=>[x(z,.452*(.12+.88*shut(z))),1.53+.14*j,z],coat(BLOOD),{flip:e>0});
    for(let i=0;i<27;i++){const z=-9.9+i*.75,a=x(z,.40);limb(k,[[a,1.44,z],[x(z,.24),1.22,z],[F.on(e,z,.80)[0],.80,z]],()=>[.035,.055],wood(DARK),{n:5,box:true,side:[0,0,1]});if(i%2)k.ball(.045,{p:[x(z,.46),1.60,z],...BRONZE},7);else k.box(.02,.10,.10,{p:[x(z,.458),1.60,z],r:[.785,0,0],...coat(GOLD),b:.003})}
    // Each oar passes through a leather sleeve
    for(let i=0;i<13;i++){const z=-9.5+i*1.5,p=F.on(e,z,1.05,.02);k.add(new T.TorusGeometry(.15,.035,4,12),{p,r:[0,1.5708,0],...coat(GOLD)});k.cyl(.07,.15,.24,{p:[p[0]+e*.09,1.03,z],r:[0,0,-e*1.42],...flat(0x2c1a12)},8)}
    k.part(0);for(let i=0;i<20;i++){const z=-9.3+i*.98,s=F.lay(e,z,(Y+h.rail)/2,-.15);k.box(.07,h.rail-Y,.10,{p:s.p,q:s.q,...wood(DARK),b:.01})}
  }
  k.part(1);planks(k,h,Y,-h.l+.8,h.l-.8,.27,4,[0x5d432f,0x6b482d,0x4f3827],z=>F.on(1,z,Y-.1)[0]);
  k.part(2);// The ram: a bronze sleeve over the forefoot with three blades, and a boar's head on the beam above it
  const RAM={c:0x9c8052,m:.72,ro:.36,w:.04};for(const e of[-1,1])web(k,steps(few(12,4),.80,1),steps(5,0,.30),(t,v)=>F.p(e,t,v,.03),RAM,{flip:e>0});
  limb(k,[[0,.02,14.0],[0,.04,15.0],[0,.10,15.9],[0,.12,16.45]],u=>[.36-.13*u,.52-.10*u],RAM,{n:12,m:12});
  for(const y of[-.30,.10,.50])limb(k,[[0,y*.55+.02,14.5],[0,y*.8,15.3],[0,y,16.2],[0,y,16.62]],u=>[.24+.20*Math.sin(.4+u*2.1),.11-.05*u],RAM,{n:10,box:true});limb(k,[[0,-.36,16.5],[0,.10,16.58],[0,.56,16.5]],()=>[.16,.10],RAM,{n:4,box:true});
  for(const z of[14.75,15.25])limb(k,[[0,-.5,z],[0,.04,z],[0,.58,z]],u=>[.10+.27*Math.sin(3.14159*u)**.5,.05],{...RAM,c:0x7d6238},{n:8,m:8});
  limb(k,[[0,1.30,14.35],[0,1.36,14.9],[0,1.30,15.35],[0,1.20,15.62]],u=>[.20-.08*u,.20-.09*u],BRONZE,{n:10,m:10});for(const e of[-1,1]){k.bar([e*.11,1.46,14.95],[e*.19,1.66,14.8],.05,{...BRONZE,r2:.01},6);k.bar([e*.08,1.14,15.5],[e*.12,1.36,15.66],.026,{c:0xe6dcc4,m:0,ro:.4,w:.02,r2:.005},5);k.ball(.032,{p:[e*.155,1.42,15.15],e:.6,c:0xc23a12,m:0,ro:.3,w:0},7)}
  // Stem, and the post that throws its head back
  const end=(t: number)=>steps(8,.04,1).map(v=>F.p(1,t,v)).map(([,y,z])=>[0,y,z+t*.04]),top=F.p(1,1,1);
  limb(k,[...end(1).slice(2),[0,top[1]+.6,top[2]+.42],[0,top[1]+1.25,top[2]+.55],[0,top[1]+1.75,top[2]+.25],[0,top[1]+1.8,top[2]-.25],[0,top[1]+1.45,top[2]-.45],[0,top[1]+1.25,top[2]-.2]],u=>[.15-.05*u,.19-.10*sstep(.6,1,u)],coat(BLOOD),{box:true,n:44});
  // Ears of timber that take the blow for the gangway, and a big eye before them
  for(const e of[-1,1]){k.box(.72,.34,.40,{p:[F.on(e,10.2,1.5)[0]+e*.22,1.60,10.2],...wood(DARK),b:.05});k.box(.06,.38,.44,{p:[F.on(e,10.2,1.5)[0]+e*.58,1.60,10.2],...BRONZE,b:.02});eye(k,F,e,12.6,1.72,.36)}
  // The stern sweeps up and over, and opens in a fan of plumes with a disc at their root
  const tail=F.p(1,-1,1);limb(k,[...end(-1),[0,tail[1]+.55,tail[2]-.02],[0,tail[1]+1.1,tail[2]+.35]],u=>[.16+.10*sstep(.6,1,u),.22],coat(BLOOD),{box:true,n:36});
  for(let i=0;i<5;i++){const a=(i-2)*.13,q=(l: number,r: number)=>[Math.sin(a)*l*1.1,tail[1]+.75+r*(1+.16*(2-Math.abs(i-2)))+.20*i*.4*l*.3,tail[2]+.1+l*(1-.05*Math.abs(i-2))];limb(k,[q(-.05,0),q(.45,.95),q(1.35,1.62),q(2.35,1.72),q(3.05,1.42),q(3.3,1.62)],u=>[.055+.035*Math.sin(u*3.1),.13*(1-u)**.6+.035],coat(i%2?GOLD:BLOOD),{n:20,m:7})}
  for(const e of[-1,1]){k.cyl(.36,.36,.10,{p:[e*.24,tail[1]+.62,tail[2]+.38],r:[0,0,1.5708],...BRONZE},20);k.ball(.15,{p:[e*.30,tail[1]+.62,tail[2]+.38],s:[.6,1,1],...BRONZE},10)}
  // The seat of their lord under it, with a lion's skin
  k.box(1.1,.5,.8,{p:[0,Y+.25,-13.4],...wood(DARK),b:.03});k.box(1.2,1.25,.12,{p:[0,Y+.95,-13.85],r:[-.12,0,0],...coat(BLOOD),b:.03});for(const e of[-1,1])k.box(.12,.42,.8,{p:[e*.54,Y+.62,-13.4],...coat(GOLD),b:.02});k.ball(.4,{p:[0,Y+.52,-13.3],s:[1.2,.18,1],c:0xb0824a,m:0,ro:1,w:.13},12);
  // Steering oars on both quarters
  for(const e of[-1,1]){const A=V(e*(F.on(1,-11.6,1.9)[0]+.28),3.1,-11.0),B=V(e*(F.on(1,-11.6,1.0)[0]+.75),-1.0,-13.4),at=(u: number)=>A.clone().lerp(B,u).toArray();limb(k,[at(0),at(.5),at(1)],()=>[.075,.075],wood(PALE),{n:6,m:7});limb(k,[at(.48),at(.72),at(1.02)],u=>[.04,.30*Math.min(1,.4+u*3)],coat(BLOOD),{n:8,box:true,side:[1,0,0]});coil(k,at(.27),at(.33),.10,.025,5);k.box(.9,.18,.2,{p:[e*(F.on(1,-11.4,1.9)[0]+.05),1.95,-11.55],...wood(DARK)});k.bar(at(.03),[A.x-e*1.1,A.y+.02,A.z+.05],.035,wood(WOOD),6)}
  // Mast and a great dark sail with the crescent and the sun of his people
  {const y=Y,mz=-1.5;limb(k,[[0,y-.2,mz],[0,y+5,mz],[0,y+9.4,mz]],u=>[.19-.08*u,.19-.08*u],wood(DARK),{n:6,m:10});for(const q of[.5,1.4,6.2,8.4])k.cyl(.205-q*.008,.205-q*.008,.12,{p:[0,y+q,mz],...IRON},12);k.box(.9,.16,.9,{p:[0,y+.06,mz],...wood(DARK),b:.03});coil(k,[0,y+.9,mz],[0,y+1.2,mz],.21,.028,7);
   const top=y+7.75,yard=(s: number)=>[s*4.75,top+.16*Math.sin(s*2)-.18*s*s,mz+.22-.25*s*s];limb(k,[-1,-.5,0,.5,1].map(yard),u=>{const r=.04+.085*Math.sin(3.14159*u)**.7;return[r,r]},wood(WOOD),{n:14,m:8});
   const cloth=(u: number,v: number)=>{const s=(u-.5)*2,p=yard(s*.93),b=Math.sin(3.14159*u)**.6*Math.sin(v*2.75),q=(1-Math.abs(Math.sin(u*31)))**1.5*.13*(1-v)**1.5+.05*Math.sin(u*19+v*5);return[p[0]*(1-.075*v),p[1]-.10-4.95*v+.42*v*s*s,p[2]+.10+1.75*b+q]};
   canvas(k,cloth,0x5e1512,56,36,{skip:(u,v)=>v>.955+.045*noise(u*40,2)||Math.hypot((u-.84)/.02,(v-.62)/.06)<.5+noise(u*40,v*40)||Math.hypot((u-.17)/.018,(v-.36)/.05)<.5+noise(u*40,v*40),move:(u,v)=>.10*v*Math.sin(3.14159*u),dye:(c,u,v)=>{if(v<.045||v>.90||u<.022||u>.978)c.setHex(0x1f1916);else if(Math.floor(u*9)%2===0)c.multiplyScalar(.52);c.multiplyScalar(.78+.34*noise(u*13,v*8));if(v>.75)c.multiplyScalar(1-.6*(v-.75))}});
   moon(k,cloth,8.6,4.95,1.45,.47,[0,0,.022],0xc9963c,(u,v)=>.10*v*Math.sin(3.14159*u));
   if(!LIGHT){k.part(0);for(let i=1;i<9;i++)stitch(k,(a,b)=>{const p=cloth(a,b);return[p[0],p[1],p[2]+.012]},[i/9,.01],[i/9,.955],.013,0x2a1a14,18);for(const v of[.2,.4,.6,.8])stitch(k,(a,b)=>{const p=cloth(a,b);return[p[0],p[1],p[2]+.012]},[.02,v],[.98,v],.012,0x2a1a14,34);
    for(let i=0;i<17;i++){const p=yard(-.92+i*.115);coil(k,[p[0]-.02,p[1]-.01,p[2]+.02],[p[0]+.02,p[1]-.01,p[2]+.02],.125,.015,2)}
    canvas(k,(a,b)=>{const p=cloth(.70+a*.05,.66+b*.10);return[p[0],p[1],p[2]+.03]},0x3a2a20,5,5)}
   k.part(1);const rope=(a: number[],b: number[],sag=.2,r=.02)=>cord(k,[a,[(a[0]+b[0])/2,(a[1]+b[1])/2-sag,(a[2]+b[2])/2],b],r,ROPES,sag>.15?8:4,3);
   for(const e of[-1,1]){rope(cloth(e<0?.02:.98,.94),[e*2.1,2.15,-6.5],.25);rope(yard(e),[e*2.0,2.2,-8.5],.5,.017);for(const z of[-3.6,-2.6,1.4])rope([0,y+8.7,mz],[e*(F.on(1,z,2)[0]-.02),2.15,z],.1,.022);for(const s of[.45,.95])rope([0,y+9.2,mz],yard(e*s),.03,.013)}rope([0,y+9.1,mz],[0,4.6,14.4],.5,.026);rope([0,y+9.1,mz],[0,tail[1]+.9,tail[2]+.3],.6,.026);
   k.part(2);// Streamers: a long one at the masthead, and the standard of horse tails at the stern
   k.ball(.12,{p:[0,y+9.5,mz],...BRONZE},10);const pennant=(p: number[],l: number,w: number,c: number,d: number)=>canvas(k,(u,v)=>[p[0]+u*l*.25+.15*Math.sin(u*9+d)*u**.5,p[1]+(v-.5)*w*(1-.6*u)-.2*l*u*u+.10*Math.sin(u*8+d),p[2]+u*l*.95],c,34,6,{skip:(u,v)=>u>.6&&Math.abs(v-.5)<(u-.6)*.9,move:u=>.18*u,dye:(o,u,v)=>{if(Math.abs(v-.5)<.17)o.setHex(0xc9963c);o.multiplyScalar(.85+.2*noise(u*12,v*4))}});
   pennant([0,y+9.25,mz],3.3,.5,0x8f1f17,0);
   for(const [e,s] of[[-1,1.15],[1,.9]]){const x=e*1.25,z=-12.9,t=6.4+s;k.bar([x,2.3,z],[x*1.1,t,z-.2],.035,wood(DARK),6);k.ball(.10,{p:[x*1.1,t+.06,z-.2],...BRONZE},8);k.bar([x*1.1,t-.22,z+.28],[x*1.1,t-.22,z-.72],.022,wood(WOOD),5);
     const drape=(u: number,v: number)=>[x*1.1+.09*Math.sin(u*8+v*2)*(.3+v)+.2*v*v,t-.24-1.35*v,z+.25-.95*u];moon(k,drape,.95,1.35,.31,.42,[.014,0,0],0xc9963c,(_,v)=>.16*v);canvas(k,drape,0x211a18,20,18,{skip:(u,v)=>v>.78+.22*noise(u*13,e+5),move:(_,v)=>.16*v,dye:(c,u,v)=>{if(v<.06||u<.05||u>.95)c.setHex(0x8f1f17)}});
     if(!LIGHT)for(let i=0;i<16;i++){const a=i*2.4,r=.02+.03*hash(i,3);k.bar([x*1.1+Math.cos(a)*.02,t-.02,z-.2+Math.sin(a)*.02],[x*1.1+Math.cos(a)*r+.05,t-.5-.25*hash(i,6),z-.2+Math.sin(a)*r-.03],.012,{c:i%3?0x1b120d:0x6b1712,m:0,ro:1,w:0,r2:.004},3)}}}
  // Shields hung along the rail, no two crews alike
  for(let i=0;i<12;i++)for(const e of[-1,1]){const z=-10.5+i*1.95,s=F.lay(e,z,2.02,.13),q=new T.Quaternion().setFromEuler(new T.Euler(0,e<0?3.1416:0,e*(.10+.10*hash(i,e+3))));if(Math.abs(z-10.2)<.6)continue;disc(k,[s.p[0]+e*.05,2.06,z],turn(q,i*.8,0,0),.45,[0x7a1c16,0x2b2624,0x9a7434,0x6b1712][(i+(e>0?1:0))%4],[0xc7973e,0xb9b09a,0x2b2624][i%3],i%3)}
  // Spears in a rack, jars, spare rope
  if(!LIGHT){k.part(0);for(let i=0;i<10;i++){const e=i%2?1:-1,z=-9.3+(i>>1)*.16;k.bar([e*1.7,Y,z],[e*(1.95+.05*hash(i,2)),Y+2.3,z-.25+.3*hash(i,3)],.017,wood(PALE),4);k.bar([e*(1.95+.05*hash(i,2)),Y+2.3,z-.25+.3*hash(i,3)],[e*(1.98+.05*hash(i,2)),Y+2.55,z-.27+.3*hash(i,3)],.03,{...IRON,r2:.003},4)}
    for(const [x,z] of[[1.6,-1.6],[-1.6,-3.4],[1.2,11.2]])for(let i=0;i<4;i++)k.tor(.30-.03*i,.032,{p:[x,Y+.035+i*.045,z],r:[1.5708,0,i],...ROPES},16);
    for(let i=0;i<8;i++)jug(k,(i%2?1:-1)*1.75,Y,-6-(i>>1)*.36,.62,[0,i,(i%2?1:-1)*-.15]);
    for(let i=0;i<8;i++){const e=i%2?1:-1,z=-8+16*hash(i,12),y=.35+.5*hash(i,13),[t,v]=F.where(z,y);dart(k,F.p(e,t,v),F.n(e,t,v),.6,0xd2c4a2)}}
  k.part(2);ballista(k,Y,8.6);
  return k.done()
}
// The engine on the foredeck: a plated frame with two twisted springs, on a post.
function ballista(k: Hewn,y: number,z: number){
  for(const e of[-1,1])for(const d of[-1,1])k.bar([e*.72,y,z+d*.72],[e*.08,y+.62,z+d*.08],.06,wood(DARK),6);k.box(1.65,.12,.16,{p:[0,y+.07,z-.7],...wood(WOOD)});k.box(1.65,.12,.16,{p:[0,y+.07,z+.7],...wood(WOOD)});
  k.bar([0,y+.4,z],[0,y+1.0,z],.13,wood(WOOD),10);k.cyl(.17,.17,.08,{p:[0,y+.96,z],...IRON},12);
  for(const e of[-1,1])k.box(.07,.17,3.1,{p:[e*.085,y+1.12,z-.1],...wood(PALE),b:.012});k.box(.09,.10,3.0,{p:[0,y+1.10,z-.1],...wood(DARK)});k.cyl(.07,.07,.5,{p:[0,y+1.12,z-1.52],r:[0,0,1.5708],...wood(WOOD)},9);for(const e of[-1,1])for(let i=0;i<2;i++)k.bar([e*.27,y+1.12-.27*Math.cos(i*1.57+.6),z-1.52-.27*Math.sin(i*1.57+.6)],[e*.27,y+1.12+.27*Math.cos(i*1.57+.6),z-1.52+.27*Math.sin(i*1.57+.6)],.02,wood(PALE),5);
  for(const q of[.94,1.66]){k.box(1.56,.12,.24,{p:[0,y+q,z+.9],...wood(WOOD),b:.02});k.box(1.60,.05,.03,{p:[0,y+q,z+1.03],...BRONZE,b:.008})}
  for(const e of[-1,1]){for(const d of[.26,.76])k.box(.08,.62,.20,{p:[e*d,y+1.30,z+.9],...wood(DARK),b:.015});k.bar([e*.51,y+.98,z+.9],[e*.51,y+1.62,z+.9],.12,{c:0xb09468,m:0,ro:1,w:.115},12);for(const q of[.86,1.74]){k.cyl(.17,.17,.07,{p:[e*.51,y+q,z+.9],...BRONZE},14);k.box(.34,.05,.05,{p:[e*.51,y+q+(q>1?.05:-.05),z+.9],...IRON})}
    k.bar([e*.52,y+1.3,z+.9],[e*1.72,y+1.3,z+.42],.062,wood(PALE,{r2:.035}),8);coil(k,[e*1.3,y+1.3,z+.59],[e*1.45,y+1.3,z+.53],.055,.012,5);k.bar([e*1.69,y+1.3,z+.43],[0,y+1.24,z-.95],.014,{c:0xc7a878,m:0,w:.115},4)}
  k.box(1.3,.62,.03,{p:[0,y+1.30,z+1.02],s:[.28,1,1],...BRONZE,b:.008});k.bar([0,y+1.24,z-.95],[0,y+1.24,z+1.5],.02,wood(PALE),5);k.bar([0,y+1.24,z+1.5],[0,y+1.24,z+1.72],.035,{...IRON,r2:.004},5)
}

// ---------- small things ----------
function oar(){const k=new Timber();k.bar([-.75,0,0],[2.35,0,0],.036,wood(PALE,{r2:.03}),6);k.bar([-1.0,0,0],[-.75,0,0],.024,wood(WOOD),5);
  // A leaf of a blade, painted at the tip
  web(k,[0,.12,.45,.8,1],[-1,-.12,.12,1],(u,v)=>[2.15+1.1*u,.018*(1-Math.abs(v)),v*(.05+.085*Math.sin(Math.min(1,u*1.6)*1.5708))*(u===1?.7:1)],wood(WOOD),{flip:true});paint(k,(c,x)=>{if(x>2.95)c.setHex(0x8f2d20)});return k.done()}
// Three bronze claws on a ring, larger than life so that you can hit it.
function hook(){const k=new Timber(),c={c:0x55504c,m:.75,ro:.42,w:.6};k.bar([0,0,-.35],[0,0,.25],.05,c,8);k.tor(.10,.03,{p:[0,0,-.42],r:[0,1.5708,0],...c},12);for(let i=0;i<4;i++){const a=i*1.5708,x=Math.cos(a),y=Math.sin(a);limb(k,[[0,0,.2],[x*.16,y*.16,.40],[x*.36,y*.36,.30],[x*.45,y*.45,-.02]],u=>[.046*(1-.8*u*u),.046*(1-.8*u*u)],c,{n:10,m:7})}coil(k,[0,0,-.30],[0,0,-.12],.055,.016,5);return k.done()}
function rope(){const k=new Timber();k.bar([0,0,0],[0,1,0],.03,{...ROPES},6);return k.done()}
function barrel(){const k=new Timber();barrelAt(k,0,0,0);return k.done()}
export const MODELS={ship,skiff:()=>skiff(0),skiff2:()=>skiff(1),load,galley,oar,hook,rope,barrel} satisfies Record<string,()=>Geometry>;
