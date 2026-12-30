// The merchant ship you protect: a Roman corbita, round and heavy, with a swan's neck at the stern and a gallery round it.
// Raiders found her first. Her mast is snapped, and yard and sail hang over the side that the village sees.
import * as T from 'three';
import {V,clamp,hash,noise,sstep} from './core.ts';
import {LIGHT} from './light.ts';
import {Timber,amphora,coil,cord,crate,paint} from './wagons.ts';
import {BRONZE,CABIN,DARK,Form,HULL,IRON,OCHRE,PALE,RED,ROPES,TAR,TEAL,WHITE,WOOD,belt,canvas,coat,dart,eye,few,flat,limb,planks,steps,stitch,strakes,web,wood} from './hull.ts';

const h=HULL.ship,Y=h.deck,LINEN=0xd9cba8;
// The rail stays where people hold on to it. Only beyond them, at both ends, does the side sweep up.
const F=new Form(h,v=>13.3*(.76+.24*v**.8),v=>13.3*(.79+.21*Math.min(1,v*1.25)**.7),z=>z>10.6?1.0*((z-10.6)/2.7)**2:z< -10.4?1.5*((-10.4-z)/2.9)**1.8:0);

function hull(k: Timber){
  // Pitch below, bare planks above it, a red band between two wales and a painted one under the rail.
  const N=LIGHT?8:17,low=(j: number)=>(j+.5)/N,skin=(j: number)=>{const v=low(j);return v<.47?flat(TAR):v<.60?wood([0x68422a,0x754c2e,0x573622][j%3]):v<.725?coat(RED):v<.90?wood([0x6b442a,0x7a5031,0x5c3a24][j%3]):coat(TEAL)};
  for(const e of[-1,1]){
    strakes(k,F,e,N,skin,{cuts:5,nu:78,wet:.24,scars:e<0?[[-5.6,1.5,1.3],[8.6,1.9,1.0]]:[[2.2,1.6,1.5],[-7,2.2,1.0]]});
    strakes(k,F,e,LIGHT?1:4,j=>wood([0x6b482d,0x7a5a3a][j%2]),{v0:.70,v1:1,out:-.15,inside:true,cuts:3,nu:44,gap:.012,wet:-9});
    belt(k,F,e,.60,.085,.15,wood(DARK),{nu:72});belt(k,F,e,.725,.075,.13,coat(OCHRE),{nu:72});belt(k,F,e,.905,.045,.08,coat(OCHRE),{nu:72});
    belt(k,F,e,1,.07,.13,wood(0x75502f),{nu:78,back:-.24});
    if(LIGHT)continue;
    // Ends of the beams that carry the deck come through the side, capped where the weather gets in.
    for(let i=0;i<14;i++){const z=-8.3+i*1.36,s=F.lay(e,z,1.62,.03);k.box(.24,.20,.21,{p:s.p,q:s.q,...wood(i%3?WOOD:DARK),b:.02});const c=F.lay(e,z,1.62,.155);k.box(.02,.23,.24,{p:c.p,q:c.q,...IRON,b:.004})}
    // Frames inside the bulwark, and lozenges and discs on the painted band.
    for(let i=0;i<23;i++){const z=-7.9+i*.86,y=h.rail+h.sheer*Math.abs(z/h.l)**4,s=F.lay(e,z,(Y+y)/2,-.19);k.box(.10,y-Y,.13,{p:s.p,q:s.q,...wood(i%4?DARK:WOOD),b:.015})}
    for(let i=0;i<30;i++){const t=(-.86+i*1.72/29),p=F.p(e,t,.95,.006),q=F.lay(e,p[2],p[1]).q;
      i%2?k.cyl(.085,.085,.022,{p,q:q.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(0,0,1.5708))),...coat(WHITE)},12):k.add(new T.BoxGeometry(.022,.15,.15),{p,q:q.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(.785,0,0))),...coat(OCHRE)})}
    // Nails in rows down every frame, seen as a faint dotted line
    for(let i=0;i<26;i++)for(const v of[.63,.66,.695,.755,.80,.85]){const p=F.p(e,-.78+i*1.56/25,v,.008);k.add(new T.BoxGeometry(.03,.03,.03),{p,...IRON})}
  }
  planks(k,h,Y,-h.l+.8,h.l-.8,.29,4,undefined,z=>F.on(1,z,Y-.1)[0]);
}

// Stem and sternpost follow the ends of the planking. The sternpost rises into the goose of Isis that such ships carried.
function posts(k: Timber){
  const end=(t: number)=>steps(9).map(v=>F.p(1,t,v)).map(([,y,z])=>[0,y,z+t*.05]);
  limb(k,[...end(1),[0,5.5,13.72],[0,6.0,13.78],[0,6.38,13.55],[0,6.42,13.2],[0,6.18,13.05],[0,6.02,13.25]],u=>[.17-.03*u,.20-.10*sstep(.75,1,u)],wood(0x5d3d26),{box:true,n:44});
  for(const [v,c] of[[.97,OCHRE],[1.02,RED]])k.box(.40,.10,.48,{p:[0,F.p(1,1,1)[1]+(v-1)*8+.25,13.52],...coat(c)});
  limb(k,end(-1),()=>[.18,.22],wood(0x5d3d26),{box:true,n:26});
  // The neck is carved with feathers, row over row. The body of the bird grows out of the planks.
  const R=17,M=6,row=(u: number,a: number)=>{const f=u*R,q=((a*M+.5*(Math.floor(f)%2))%1+1)%1*2-1,d=f+.55*q*q;return d-Math.floor(d)},plain=(u: number)=>sstep(.74,.80,u);
  limb(k,[[0,3.9,-13.0],[0,5.2,-13.55],[0,6.4,-14.15],[0,7.6,-14.25],[0,8.6,-13.7],[0,8.95,-12.8],[0,8.6,-12.05],[0,8.32,-11.62],[0,7.98,-11.22],[0,7.66,-10.80]],
    u=>{const n=u<.74?.44-.29*sstep(0,.60,u):u<.90?.15+.19*Math.sin((u-.74)/.16*3.14159)**.8*.62:.15*(1-sstep(.90,1,u))**.7+.02;return[n*(u>.9?.9:.88),n*(u>.9?.62:1.06)]},flat(WHITE),
    {n:few(120,14),m:few(36,6),carve:(u,a)=>1+(1-plain(u))*(.20*row(u,a)-.10),tone:(u,a)=>u>.79?1:.34+.72*row(u,a)**.8});
  // Red at the breast, gold on the beak, as the mosaics show her
  paint(k,(c,x,y,z)=>{const n=noise(y*3,z*3+x*5);if(y<6.1)c.lerp(o1.setHex(RED),.85*sstep(6.1,5.4,y+n*.6));if(y>7.6&&z>-13.4)c.lerp(o1.setHex(OCHRE).multiplyScalar(.9),sstep(-11.24,-11.16,z));const m=noise(y*2.1+7,z*2.4);if(m>.62)c.lerp(o1.setHex(0x8a6a48),Math.min(.6,(m-.62)*4));c.multiplyScalar(.74+.40*n)});
  for(const e of[-1,1]){k.ball(.062,{p:[e*.205,8.38,-11.56],s:[.6,1,1],...flat(0x0c0908,{ro:.2})},10);k.tor(.075,.016,{p:[e*.20,8.38,-11.56],r:[0,1.5708,0],...coat(RED)},14);
    // folded wings along her back, long feathers over short ones
    for(let j=0;j<2;j++)for(let i=0;i<6;i++)limb(k,[F.p(e,-.985+j*.012,.98-i*.045,.05+.03*j),F.p(e,-.90+j*.02,1.02-i*.058,.10),F.p(e,-.80+i*.004-j*.03+.05,1.05-i*.066-.02*j,.07)],u=>[.02,.115*Math.sin(.5+u*2.4)],coat([WHITE,OCHRE][j],{w:.36}),{n:9,m:6,side:F.n(e,-.9,.95)})}
}

// A gallery carried round the stern on brackets, with a lattice in its rail.
function gallery(k: Timber){
  const T0=.565,n=few(44,12),path=(u: number,out: number,up: number): number[]=>{const e=u<.5?-1:1,t=-1+(1-T0)*Math.abs(2*u-1),y=3.0+1.15*sstep(T0,1,-t)**1.2+up,v=F.v(t,y),p=F.p(e,t,Math.min(v,.995)),m=F.n(e,t,Math.min(v,.98)),l=Math.hypot(m[0],m[2]),s=sstep(1,.93,-t);
    // Straight across behind the sternpost, where the two sides meet at an angle
    return[p[0]+m[0]/l*out*(.25+.75*s),y,p[2]+(m[2]/l*s-(1-s))*out]};
  const us=steps(n);
  for(const [a,b,up] of[[-.08,.30,0],[.31,.62,0],[-.08,.62,-.09]])web(k,us,[a,b],(u,o)=>path(u,o,up),wood(a<0?PALE:WOOD),{flip:up===0});
  // The fascia: a carved board with a red moulding under it
  const band=(out: number,y0: number,y1: number,o={},w=.05)=>web(k,us,[0,1,2,3,4],(u,j)=>path(u,out+[0,w,w,0,0][j],[y0,y0,y1,y1,y0][j]),o,{});
  band(.60,-.17,.07,coat(OCHRE));band(.62,-.25,-.17,coat(RED),.06);band(.60,.70,.79,wood(0x8d673f),.10);if(LIGHT)return;band(.61,.36,.41,coat(OCHRE),.04);
  const N=26;for(let i=0;i<=N;i++){const u=i/N,a=path(u,.63,.04),b=path(u,.63,.74);k.bar(a,b,.042,coat(i%2?OCHRE:RED),6);k.ball(.06,{p:path(u,.65,.83),s:[1,1.2,1],...coat(OCHRE)},8);
    if(i<N)for(const [p,q] of[[0,1],[1,0]])k.bar(path(u,.63,.08+.28*p),path((i+1)/N,.63,.08+.28*q),.019,coat(OCHRE),5);
    if(i<N){const m=path((i+.5)/N,.66,-.05);k.ball(.055,{p:m,s:[1,1,1],...coat(i%2?TEAL:WHITE)},7)}}
  // Curved brackets down to the side
  for(let i=1;i<N;i+=2){const u=i/N,a=path(u,.58,-.10),m=path(u,.28,-.36),b=path(u,-.02,-.92);limb(k,[a,m,b],q=>[.05,.09-.03*q],wood(DARK),{n:6,box:true,side:[path(u+.01,.3,0)[0]-path(u-.01,.3,0)[0],0,path(u+.01,.3,0)[2]-path(u-.01,.3,0)[2]]})}
}

function cabin(k: Timber){
  const z1=CABIN,z0=-11.35,wide=(z: number)=>Math.min(2.15,F.on(1,z,Y+.05)[0]-.13),H=1.92;
  // Walls of upright boards between posts, limewashed once
  for(const e of[-1,1]){const n=few(15,2);for(let i=0;i<n;i++){const a=z0+(z1-z0)*i/n,b=z0+(z1-z0)*(i+1)/n,m=(a+b)/2,s=(wide(b)-wide(a))/(b-a);k.box(.06,H,(b-a)-.012,{p:[e*wide(m),Y+H/2,m],r:[0,e*Math.atan(s),0],...coat([WHITE,0xcabb98,0xd2c4a2][i%3],{w:.46}),b:.008})}
    for(const z of[z0,-10.1,z1-.03])k.box(.15,H+.04,.15,{p:[e*wide(z),Y+H/2,z],...wood(DARK),b:.02});
    k.box(.09,.12,z1-z0,{p:[e*(wide(-10)+.02),Y+H-.05,(z0+z1)/2],...wood(WOOD)});
    // A window with a lattice, its shutter propped on a stick
    const x=e*(wide(-9.3)+.035);k.box(.05,.62,.82,{p:[x,Y+1.18,-9.25],...flat(0x130d09)});for(const d of[-.34,.34])k.box(.09,.09,.98,{p:[x,Y+1.18+d,-9.25],...wood(DARK)});for(const d of[-.45,.45])k.box(.09,.72,.09,{p:[x,Y+1.18,-9.25+d],...wood(DARK)});
    if(!LIGHT){for(let i=0;i<4;i++)k.bar([x+e*.02,Y+.86,-9.55+i*.2],[x+e*.02,Y+1.5,-9.55+i*.2],.017,wood(WOOD),5);k.box(.035,.62,.86,{p:[x+e*.27,Y+1.40,-9.25],r:[0,0,e*.98],...coat(TEAL)})}}
  k.box(wide(z0)*2,H,.08,{p:[0,Y+H/2,z0],...wood(PALE)});
  // The front: boards, a door that stands ajar, and a painted lintel
  const w=wide(z1);for(let i=0;i<13;i++){const x=-w+(i+.5)*w*2/13;if(Math.abs(x-.9)<.44)continue;k.box(w*2/13-.01,H,.07,{p:[x,Y+H/2,z1-.03],...coat([WHITE,0xcabb98,0xd2c4a2][i%3],{w:.46}),b:.008})}
  k.box(1,1.62,.05,{p:[.9,Y+.8,z1-.28],...flat(0x120c08)});for(const e of[-1,1])k.box(.11,1.70,.13,{p:[.9+e*.48,Y+.85,z1],...wood(DARK)});k.box(1.24,.15,.17,{p:[.9,Y+1.72,z1+.01],...coat(RED)});
  for(let i=0;i<4;i++)k.box(.20,1.55,.045,{p:[1.44+.42*(i+.5)*.205,Y+.80,z1+.09+.907*(i+.5)*.205],r:[0,-1.137,0],...coat(TEAL),b:.008});
  k.box(w*2+.1,.17,.12,{p:[0,Y+H-.02,z1+.03],...coat(OCHRE)});
  k.box(.7,.5,.05,{p:[-1.05,Y+1.2,z1+.01],...flat(0x130d09)});for(let i=0;i<4;i++)k.bar([-1.32+i*.18,Y+.95,z1+.045],[-1.32+i*.18,Y+1.45,z1+.045],.018,wood(WOOD),5);for(const d of[-.29,.29])k.box(.84,.08,.09,{p:[-1.05,Y+1.2+d,z1+.02],...wood(DARK)});
  // A low roof of clay tiles, a few of them gone from the battens
  const zf=z1+.28,zb=z0-.14,ridge=Y+H+.60,n=few(108,10),rows=few(7,3);
  for(const e of[-1,1]){const gone=(z: number,s: number)=>!LIGHT&&(e<0?Math.hypot((z+9.4)/.42,(s-.62)/.17)<1||Math.hypot((z+11)/.3,(s-.9)/.2)<1:Math.hypot((z+10.4)/.55,(s-.75)/.16)<1);
    const at=(z: number,s: number,up: number)=>{const x=(wide(clamp(z,z0,z1))+.34)*s;return[e*x,ridge-.60*s-.05*s*s+up,z]};
    const vs: number[]=[];for(let j=0;j<rows;j++)vs.push(j/rows,(j+.97)/rows);
    web(k,steps(n,zb,zf),vs,(z,s,_,j)=>{const q=(((z-zb)/(zf-zb)*12)%1+1)%1,up=LIGHT?0:q<.36?.075*Math.sin(q/.36*3.14159)**.7:.02*Math.abs((q-.68)/.32)**4;return at(z,s,up+.02+(j%2?.05:0)+.012*noise(z*3,s*20))},{c:0xb5563a,m:0,ro:.9,w:.08},{flip:e<0,skip:gone,tone:(z,s,_,j)=>(j%2?.95:.62)*(.68+.55*hash(Math.floor((z-zb)/(zf-zb)*12),(j>>1)+e*9))});
    paint(k,(c,x,y,z)=>c.lerp(o1.setHex(0x8b8a63),.35*sstep(.55,.85,noise(z*2,x*2))));
    web(k,[zb,zf],[0,1],(z,s)=>at(z,s,-.03),wood(PALE),{flip:e<0});for(let i=0;i<8;i++)k.bar(at(zf-.03,i/8,-.01),at(zb,i/8,-.01),.022,wood(DARK),4);
    // a line of upright ornaments along the eaves
    if(!LIGHT)for(let i=0;i<12;i++){const p=at(zb+(i+.18)*(zf-zb)/12,1,.07);k.ball(.085,{p:[p[0]+e*.02,p[1]+.03,p[2]],s:[.35,1.1,.85],c:0xc56a48,m:0,ro:.9,w:.08},8)}
    k.bar([0,ridge,zf],at(zf,1.02,0),.07,coat(RED),6)}
  for(let i=0;i<9;i++)k.cyl(.12,.13,.44,{p:[0,ridge+.05,zb+(i+.5)*(zf-zb)/9],r:[1.5708+.04,0,0],c:[0xb5563a,0xa24c33,0xc06847][i%3],m:0,ro:.9,w:.08},9);
  // A clay pipe lets out the smoke of the galley's hearth
  k.cyl(.13,.16,.5,{p:[-.8,ridge+.02,-10.9],c:0x8d5540,m:0,ro:.9,w:.08},10);
}

// One big oar steers on this side, hung in a box on the quarter. The other was shot away.
function helm(k: Timber){
  for(const e of[-1,1]){
    for(const y of[2.05,2.62]){const a=F.on(e,-9.1,y,-.2),b=F.on(e,-9.1,y,.78);k.box(b[0]*e-a[0]*e,.20,.24,{p:[(a[0]+b[0])/2,y,-9.1],...wood(DARK),b:.02});k.box(b[0]*e-a[0]*e,.20,.24,{p:[(a[0]+b[0])/2,y-.02,-10.05],...wood(DARK),b:.02})}
    const x=F.on(e,-9.5,2.3,.62)[0];if(e<0)k.box(.09,.95,1.7,{p:[x-.12,2.34,-9.5],r:[.10,0,0],...coat(TEAL),b:.02});else k.box(.09,.95,.8,{p:[x+.12,2.38,-9.12],r:[.2,0,.06],...coat(TEAL),b:.02});
    for(const d of[-.46,.46])k.box(.12,.10,e<0?1.8:.7,{p:[x+e*.13,2.34+d,-9.5+(e<0?0:.42)],r:[.10,0,0],...coat(OCHRE),b:.012})}
  const A=V(-3.42,4.35,-8.65),B=V(-4.22,-1.45,-11.9),d=B.clone().sub(A).normalize(),at=(u: number)=>A.clone().lerp(B,u).toArray();
  limb(k,steps(5).map(i=>at(i)),u=>[.11-.03*u,.11-.03*u],wood(PALE),{n:12,m:9});
  const side=V(1,0,.12).normalize(),w=V().crossVectors(side,d).normalize();if(w.z>0)w.negate();
  // The blade: a leaf of three boards, black where it has been under water
  const leaf=(u: number)=>.09+.36*Math.sin(Math.min(1,u*3.2)*1.5708)*(1-.22*u);web(k,[...steps(few(12,4)),1],[0,1,2,3,4,5,6,7,8,9,10,11,12,13],(u,_,i,j)=>{const s=[-1,-.36,-.34,-.32,.32,.34,.36,1,.36,.34,.32,-.32,-.34,-.36][j],o=(j===0||j===7?.012:[2,5,9,12].includes(j)?.030:.045)*(j>7?-1:1)*(i>few(12,4)?0:1);return V(...at(.47+.55*u) as [number,number,number]).addScaledVector(w,s*leaf(u)).addScaledVector(side,o).toArray()},wood(0x7a5031),{tone:(u,_,__,j)=>([2,5,9,12].includes(j)?.35:1)*(u>.62?.45:1)});
  for(const u of[.60,.78,.95]){const p=at(u);limb(k,[V(...p as [number,number,number]).addScaledVector(w,-.40).toArray(),p,V(...p as [number,number,number]).addScaledVector(w,.40).toArray()],()=>[.09,.045],{...IRON},{n:4,box:true,side:side.toArray()})}
  k.bar(at(.03),V(...at(.03) as [number,number,number]).add(V(1.5,.05,.2)).toArray(),.045,wood(WOOD),7);
  coil(k,at(.27),at(.34),.13,.03,6);coil(k,at(.40),at(.43),.12,.03,4);
  // What is left of the other one: a splintered end in its lashing
  const C=[3.38,4.0,-8.7],D=[3.9,1.75,-9.9];limb(k,[C,[3.64,2.9,-9.3],D],()=>[.10,.10],wood(PALE),{n:6,m:8});for(let i=0;i<7;i++){const a=i*.9;k.bar([D[0]+Math.cos(a)*.05,D[1]+.1,D[2]+Math.sin(a)*.05],[D[0]+.08+Math.cos(a)*.07,D[1]-.12-.4*hash(i,2),D[2]-.12+Math.sin(a)*.07],.035,wood(0xb08a5a,{r2:.004}),4)}
  coil(k,[3.62,2.95,-9.27],[3.68,2.7,-9.4],.13,.03,5);cord(k,[[3.7,2.6,-9.4],[4.0,1.4,-9.6],[4.02,.4,-9.5],[4.06,-.3,-9.9]],.026,ROPES,14,4);
}

// Snapped a man's height above the deck. The heart of the wood is pale where it tore.
function mast(k: Timber){
  const y=Y,cx=.0,cz=1.2,n=few(40,9),top=(a: number)=>2.45+.95*hash(Math.floor(a*20)%20,3)*(.35+.65*noise(a*9,4))+.35*Math.sin(a*6.2832+1);
  web(k,steps(n),[0,.5,.86,1],(u,v)=>{const a=u*6.2832,hy=v*top(u),r=.27-.035*v-(v===1?.075:0);return[cx+Math.cos(a)*r+.02*v,y+hy,cz+Math.sin(a)*r]},wood(PALE,{axis:[0,1,0]}),{flip:true,tone:(_,v)=>v===1?1.35:1});
  web(k,steps(n),[0,1],(u,v)=>{const a=u*6.2832,r=.155*v+.02;return[cx+Math.cos(a)*r+.02,y+(v?top(u)-.03:1.9),cz+Math.sin(a)*r]},wood(0xb48c5c,{axis:[0,1,0]}));
  for(let i=0;i<few(13,4);i++){const a=i*2.4,r=.05+.12*hash(i,8),l=.35+.75*hash(i,5);k.bar([cx+Math.cos(a)*r,y+2.3,cz+Math.sin(a)*r],[cx+Math.cos(a)*r*1.5,y+2.45+l,cz+Math.sin(a)*r*1.5],.036,wood([0xb48c5c,0xa57c4c,PALE][i%3],{r2:.004}),4)}
  for(const q of[.55,1.25,1.95])k.cyl(.275-q*.012,.28-q*.012,.07,{p:[cx,y+q,cz],...IRON},16);coil(k,[0,y+.78,cz],[0,y+1.12,cz],.285,.03,8);
  // Chocks where it goes through the deck, and the bitts beside it
  for(let i=0;i<4;i++){const a=i*1.5708;k.box(.62,.13,.17,{p:[Math.cos(a)*.38,y+.06,cz+Math.sin(a)*.38],r:[0,-a+1.5708,0],...wood(DARK),b:.02})}
  for(const e of[-1,1])k.box(.13,.62,.13,{p:[e*.30,y+.31,cz-.44],...wood(DARK),b:.02});k.box(.84,.12,.14,{p:[0,y+.52,cz-.44],...wood(WOOD),b:.02});if(!LIGHT)coil(k,[-.18,y+.52,cz-.44],[.18,y+.52,cz-.44],.10,.024,8);
  // The mast lies over the rail with its top in the sea.
  const A=[-1.15,y+1.02,1.95],B=[-8.3,-.62,6.05],on=(u: number)=>A.map((a,i)=>a+(B[i]-a)*u);
  limb(k,[A,on(.33),on(.66),B],u=>[.235-.08*u,.235-.08*u],wood(PALE),{n:16,m:14});for(let i=0;i<few(15,4);i++){const a=i*2.4,r=.04+.15*hash(i,4),l=.2+.6*hash(i,6);k.bar([A[0]-.05,A[1]+Math.cos(a)*r,A[2]+Math.sin(a)*r],[A[0]+l*.8,A[1]+Math.cos(a)*r*1.5+l*.22,A[2]+Math.sin(a)*r*1.5-l*.42],.034,wood(0xb48c5c,{r2:.004}),4)}
  for(const u of[.12,.36,.55]){const p=on(u),q=on(u+.012);k.bar(p,q,.255-.07*u,{...IRON},14)}coil(k,on(.62),on(.68),.20,.03,7);
}
// Where the sail hangs: over the rail, down the side and out on the water, where it swells a little.
const fallen=(u: number,v: number)=>{
  const z=7.5-6.8*u,pull=.5+.5*Math.sin(u*9.5+1),side=F.on(-1,z,1.6)[0],a=u*21+1.6*Math.sin(u*5)+v*1.1,fold=(1-Math.abs(Math.sin(a)))**1.6*(.12+.30*Math.min(1,v*2.2))+(1-Math.abs(Math.sin(a*2.3+2)))*.07+.12*(noise(u*13,v*7)-.5);
  // along the cloth: up from inside the rail, over it, down, and then out
  if(v<.07){const t=v/.07;return[-F.on(1,z,2.5)[0]+.34-t*.32,2.50+t*(.36+.1*pull),z]}
  const L=.47,pin=(q: number)=>z+(4.3-z)*(.44-.52*sstep(.45,1,u))*sstep(.05,1,q),wide=(q: number)=>side-.12-fold-.85*q**2.2*(1+.4*pull);
  if(v<L){const t=(v-.07)/(L-.07);return[wide(t),2.86+.1*pull-.22*Math.sin(u*6.6+.5)**2*Math.sin(3.14159*t)-(2.68+.1*pull)*t**.92,pin(t)+.35*t*Math.sin(u*7)]}
  const t=(v-L)/(1-L);return[wide(1)-t*(2.5+.75*noise(u*5,3)+.5*Math.sin(u*3.1)),.18+.55*fold*(1-.3*t)+.08*Math.sin(t*9+u*8)-.12*t,pin(1)+.35*Math.sin(u*7)+t*((z-4.3)*.3+.9*(noise(u*4,8)-.4))]};
function sails(k: Timber){
  const torn=(u: number,v: number)=>Math.hypot((u-.30-.25*(v-.3))/.03,(v-.33)/.12)<.6+noise(u*60,v*40)*.9||Math.hypot((u-.76)/.022,(v-.26)/.08)<.6+noise(u*50,v*30)*.9||v>.90+.10*noise(u*24,1)||Math.abs(u-.55+.03*Math.sin(v*30))<.012+.05*(v-.75)&&v>.6;
  canvas(k,fallen,LINEN,98,54,{skip:torn,dye:(c,u,v)=>{const p=fallen(u,v),n=noise(u*14,v*11);
    if(Math.abs(u-.12)<.028||Math.abs(u-.88)<.028)c.setHex(0x8f3626);const f=u*21+1.6*Math.sin(u*5)+v*1.1;c.multiplyScalar((.80+.28*n)*(.62+.46*(1-Math.abs(Math.sin(f)))**.7));if(p[1]<.75)c.lerp(o1.setHex(0x6d6553),.75*sstep(.75,.12,p[1]+n*.3));c.lerp(o1.setHex(0x7d6a4a),.35*sstep(.55,.8,noise(u*5+3,v*6)))}});
  if(!LIGHT){for(const u of[.2,.36,.5,.64,.8])stitch(k,(a,b)=>{const p=fallen(a,b);return[p[0]-.015,p[1]+.02,p[2]]},[u,.05],[u,.86],.016,0x8a6f47,30);for(const v of[.18,.29,.40,.62])stitch(k,(a,b)=>{const p=fallen(a,b);return[p[0]-.015,p[1]+.02,p[2]]},[.03,v],[.97,v],.014,0x8a6f47,60);
    // Patches sewn on over old holes, and the rings the brails ran through
    for(const [u,v,c] of[[.43,.22,0xa98f62],[.82,.34,0xb89a68],[.17,.27,0x9d5a40]])canvas(k,(a,b)=>{const p=fallen(u+(a-.5)*.075,v+(b-.5)*.085);return[p[0]-.03,p[1]+.012,p[2]]},c,6,6);
    for(const u of[.2,.36,.5,.64,.8])for(const v of[.18,.29,.40]){const p=fallen(u,v);k.tor(.045,.012,{p:[p[0]-.04,p[1],p[2]],r:[0,1.5708,0],...BRONZE},10)}}
  // Its yard, two spars lashed together, floats beside the hull
  limb(k,[[-3.55,1.75,7.95],[-4.9,.82,5.2],[-6.2,.30,2.4],[-7.1,-.05,.2]],u=>{const r=.05+.075*Math.sin(.35+u*2.5);return[r,r]},wood(0x7a5a3a),{n:16,m:8});for(const [a,b] of[[[-4.72,.95,5.55],[-4.95,.80,5.1]],[[-5.6,.52,3.75],[-5.8,.44,3.3]]])coil(k,a,b,.15,.025,6);
  // The small sail over the bow still stands, in rags. It is set across the wind and high above everybody's heads.
  const m0=[.36,Y-.1,11.35],m1=[.36,8.9,14.75],on=(u: number)=>m0.map((a,i)=>a+(m1[i]-a)*u);
  limb(k,[m0,on(.5),m1],u=>[.115-.055*u,.115-.055*u],wood(PALE),{n:10,m:9});k.ball(.09,{p:m1,...coat(OCHRE)},8);for(const u of[.1,.45,.83])coil(k,on(u),on(u+.03),.125-.055*u,.02,5);
  const c=on(.86),dx=.62,dz=.78,yard=(s: number)=>[c[0]+dx*s,c[1]+.10*s-.05*s*s,c[2]+.12+dz*s];
  limb(k,[-2.45,-1.2,0,1.2,2.45].map(yard),u=>{const r=.03+.045*Math.sin(3.14159*u)**.6;return[r,r]},wood(0x7a5a3a),{n:12,m:7});
  const small=(u: number,v: number)=>{const s=(u-.5)*4.5,p=yard(s),b=Math.sin(3.14159*u)**.7*Math.sin(Math.min(1,v*1.05)*2.7),l=v*3.55,n=.10*Math.sin(u*28+v*3)*(.25+.75*v);return[p[0]+dz*(.75*b+n)-(u>.8?(u-.8)*2.4*v*v:0),p[1]-.08-l*(1-.06*b)-(u<.12?.35*v*v*(1-u/.12):0),p[2]-dx*(.75*b+n)+.10*Math.sin(v*5)]};
  const rag=(u: number,v: number)=>v>.60+.40*noise(u*17,6)*(.7+.6*hash(u*30|0,2))||Math.hypot((u-.33)/.055,(v-.38)/.10)<.5+noise(u*40,v*30)*.9||Math.hypot((u-.70)/.045,(v-.24)/.07)<.8+noise(u*40,v*30)*.7||Math.abs(u-.57-.05*v)<.006+.03*Math.max(0,v-.42)&&v>.38;
  canvas(k,small,LINEN,58,44,{skip:rag,move:(u,v)=>.17*v*v*Math.sin(3.14159*Math.min(1,u*1.0+.05)),dye:(c,u,v)=>{if(u<.09||u>.91||v>.50&&v<.565)c.setHex(0x9c3a27);c.multiplyScalar(.82+.30*noise(u*12,v*9));if(v>.55)c.multiplyScalar(1-.25*(v-.55))}});
  if(!LIGHT){for(let i=0;i<12;i++){const p=yard(-2.2+i*.4);coil(k,[p[0]-.02,p[1],p[2]-.03],[p[0]+.02,p[1],p[2]+.03],.09,.014,2)}for(const u of[.18,.34,.5,.66,.82])stitch(k,(a,b)=>{const p=small(a,b);return[p[0]+dz*.012,p[1],p[2]-dx*.012]},[u,.01],[u,.55],.010,0x8a6f47,10);for(const v of[.16,.32,.48])stitch(k,(a,b)=>{const p=small(a,b);return[p[0]+dz*.012,p[1],p[2]-dx*.012]},[.03,v],[.97,v],.009,0x8a6f47,24)}
  const rope=(a: number[],b: number[],sag=.25,r=.018)=>cord(k,[a,[(a[0]+b[0])/2,(a[1]+b[1])/2-sag,(a[2]+b[2])/2],b],r,ROPES,10,4);
  for(const e of[-1,1]){rope(on(.93),F.on(e,8.9,h.rail+.35),.15);rope(on(.93),F.on(e,10.4,3.1),.12);rope(yard(e*2.4),F.on(e,9.6,2.95),.5,.014)}rope(on(.95),[0,5.4,13.7],.1,.022);for(const s of[-2.3,-1.2,1.2,2.3])rope(on(.99),yard(s),.02,.012);
  // Loose ends of the brails
  for(const u of[.22,.44,.8]){const p=small(u,.5);cord(k,[p,[p[0]+.1,p[1]-.8,p[2]+.1],[p[0]-.05,p[1]-1.5,p[2]+.2]],.012,ROPES,8,4)}
}
const o1=new T.Color();

function flags(k: Timber){
  // The banner of the house that owns her: red with a gold ear of wheat, on a pole beside the cabin
  const b=[-2.32,2.7,-8.62],t=[-2.45,9.7,-8.62];limb(k,[b,t],u=>[.05-.018*u,.05-.018*u],wood(PALE),{n:4,m:7});k.lathe([[0,0],[.05,.05],[.09,.16],[.03,.30],[0,.46]],{p:[t[0],t[1]-.03,t[2]],...BRONZE},10);
  const z0=t[2]+.98,x=t[0]+.03;k.bar([x,9.15,z0],[x,9.22,z0-1.95],.032,wood(DARK),6);for(const z of[z0,z0-1.95])k.ball(.06,{p:[x,9.15+(z0-z)*.035,z],...BRONZE},8);
  for(const z of[z0-.05,z0-1.9])cord(k,[[x,9.18,z],[x-.02,9.40,(z+t[2])/2],[x,9.58,t[2]]],.010,ROPES,6,4);
  const flag=(u: number,v: number)=>[x-.05+.10*Math.sin(u*9+v*2.5)*(.3+v)+.16*v*v,9.12+.06*u-2.05*v,z0-.10-1.75*u-.22*v*v],ear=(u: number,v: number)=>{const a=(u-.5)*1.75,y=(v-.46)*2.05;return Math.abs(a)<.025&&y>-.62&&y<.66||y<.34&&y>-.66&&(()=>{const s=((y+.66)/.145)%1,d=Math.abs(a);return Math.hypot((d-.085-.10*(1-s))/.075,(s-.5)/.46)<1&&d<.24*(1-Math.max(0,-y-.35)*1.4)})()};
  canvas(k,flag,0xa3261a,52,60,{skip:(u,v)=>v>.90+.10*noise(u*30,4)||u>.86&&v>.62&&noise(u*20,v*20)>.35,move:(_,v)=>.17*v,dye:(c,u,v)=>{if(ear(u,v)||v<.035||Math.abs(v-.075)<.012||u<.05&&u>.02||u>.95&&u<.98||v>.86)c.setHex(0xd9a441);c.multiplyScalar(.80+.30*noise(u*9,v*9))}});
  // A long pennant streams from the pole of the small sail, and another from the stern
  const pennant=(p: number[],l: number,w: number,c: number,d: number)=>canvas(k,(u,v)=>[p[0]+u*l*.28+.13*Math.sin(u*9+d)*u**.5,p[1]+(v-.5)*w*(1-.55*u)-.35*l*u*u*.55+.10*Math.sin(u*7+d),p[2]+u*l*.92],c,34,6,{skip:(u,v)=>u>.55&&Math.abs(v-.5)<(u-.55)*.9,move:u=>.18*u,dye:(o,u,v)=>{if(Math.abs(v-.5)<.2)o.setHex(WHITE);o.multiplyScalar(.85+.2*noise(u*12,v*4))}});
  pennant([.36,8.72,14.68],2.7,.42,0xa3261a,0);
  const s=[1.35,3.5,-12.25],q=[1.75,8.0,-13.0];k.bar(s,q,.04,wood(PALE,{r2:.025}),7);k.ball(.07,{p:q,...BRONZE},8);pennant([q[0],q[1]-.25,q[2]],2.5,.5,0x2f716c,2);
}

function deck(k: Timber){
  const y=Y;
  // The hatch stands open. Jars in the hold, and the cover thrown aside against the coaming
  for(const e of[-1,1]){k.box(.13,.34,2.15,{p:[e*.99,y+.15,-3.2],...wood(DARK),b:.02});k.box(2.1,.34,.13,{p:[0,y+.15,-3.2+e*1.02],...wood(DARK),b:.02})}
  k.box(1.86,.04,1.92,{p:[0,y-.02,-3.2],...flat(0x0d0906)});for(let i=0;i<few(12,6);i++)amphora(k,-.75+(i%6)*.27,y-.62+.06*hash(i,2),-3.95+(i/6|0)*.46,.86,[.10*(hash(i,1)-.5),i,.10*(hash(i,3)-.5)],[0xb0603a,0xc07a4c,0x9b5232][i%3]);
  for(let i=0;i<4;i++)k.box(.24,.05,2.05,{p:[.50+i*.255*.88,y+.36+.012*i,-3.2+.03*i],r:[0,.04,.05],...wood([WOOD,PALE][i%2]),b:.01});
  if(!LIGHT)for(let i=0;i<4;i++)k.box(.95,.045,.07,{p:[.88,y+.415,-4+i*.52],...wood(DARK),b:.01});
  // Cargo that slid about, roped where somebody found the time
  crate(k,1.0,.7,.8,[1.4,y+.35,8.3],.3,1);crate(k,.7,.5,.6,[1.55,y+.95,8.15],.9,3);crate(k,.55,.42,.5,[1.05,y+.21,7.62],-.3,2);amphora(k,-1.5,y+.13,-6.4,.95,[1.5,.4,0]);amphora(k,-1.95,y+.13,-5.95,.9,[1.5,1.9,0]);
  barrelAt(k,-1.6,y+.40,-7.0);
  // Along the bulwark, out of everybody's way: jars, sacks, bales and spare rope
  if(!LIGHT){for(let i=0;i<9;i++){const e=i<5?1:-1,z=e>0?5.9+i*.36:-7.6+(i-5)*.36,x=F.on(e,z,2.2,-.42)[0];amphora(k,x,y+.02,z,.72,[0,i*1.3,e*-.22],[0xb0603a,0xc07a4c][i%2])}
    for(const [e,z,c] of[[1,.3,0xb89b6a],[1,1.0,0xa5855a],[-1,-.2,0xc6ab7c],[1,-7.6,0xa5855a],[-1,9.0,0xb89b6a]] as const){const x=F.on(e,z,2.0,-.42)[0];k.ball(.27,{p:[x,y+.20,z],s:[.75,.78,1.25],c,m:0,ro:1,w:.12},14);k.ball(.09,{p:[x,y+.38,z+.26],c,m:0,ro:1,w:.12},7);coil(k,[x,y+.33,z+.20],[x,y+.36,z+.23],.075,.012,2)}
    for(const [x,z] of[[2.45,2.8],[-2.6,-.9],[2.55,-6],[-2.0,8.9],[.95,10.2]])for(let i=0;i<5;i++)k.tor(.37-.045*(i%3)-.02*i,.035,{p:[x+.02*(i%2),y+.035+i*.045,z],r:[1.5708,0,i],...ROPES},18);
    // Cleats and pins on the rail, some with a turn of rope
    for(const e of[-1,1])for(let i=0;i<8;i++){const z=-7.4+i*2.1,p=F.on(e,z,h.rail+h.sheer*Math.abs(z/h.l)**4-.02,-.08);p[1]+=.13;k.box(.05,.05,.30,{p,...wood(DARK),b:.015});k.box(.05,.09,.07,{p:[p[0],p[1]-.05,p[2]],...wood(DARK)});if(i%2){coil(k,[p[0],p[1]-.02,p[2]-.05],[p[0],p[1]-.02,p[2]+.05],.045,.017,3);cord(k,[[p[0],p[1],p[2]+.05],[p[0]-e*.10,p[1]-.25,p[2]+.10],[p[0]-e*.16,p[1]-.62,p[2]+.2]],.015,ROPES,8,4)}}
    // Splinters and straw
    for(let i=0;i<26;i++){const x=(hash(i,21)-.5)*3.4,z=1.2+(hash(i,22)-.5)*6,a=hash(i,23)*6.3,l=.06+.16*hash(i,24);k.bar([x-Math.cos(a)*l,y+.015,z-Math.sin(a)*l],[x+Math.cos(a)*l,y+.02,z+Math.sin(a)*l],.012,wood(0xb48c5c,{r2:.003}),4)}}
}
export function barrelAt(k: Timber,x: number,y: number,z: number){
  k.lathe([[0,-.42],[.29,-.42],[.29,-.45],[.33,-.45],[.385,-.2],[.40,0],[.385,.2],[.33,.45],[.29,.45],[.29,.42],[0,.42]],{p:[x,y,z],...wood(PALE)},20);if(!LIGHT)for(let i=0;i<14;i++){const a=i/14*6.2832;k.tube([-.44,-.22,0,.22,.44].map(q=>{const r=.40-.33*q*q;return[x+Math.cos(a)*r,y+q,z+Math.sin(a)*r]}),.006,flat(0x1a110b),4)}
  for(const q of[-.36,-.16,.16,.36])k.cyl(.408-.33*q*q,.408-.33*q*q,.045,{p:[x,y+q,z],...IRON,open:true},20)}

// What the raiders left in her, and the gear that hangs along the side
function side(k: Timber){
  for(const e of[-1,1]){eye(k,F,e,11.3,2.3,.30);
    // An anchor under each bow, its stock of lead
    {const c=F.on(e,9.7,3.15,.0),z=9.7,o=F.on(e,z,1.4,.24)[0],q=F.on(e,z,.55,.26)[0];k.box(1.0,.17,.19,{p:[c[0]+e*.12,3.10,z],...wood(DARK),b:.02});limb(k,[[o+e*.12,2.75,z],[o,1.6,z],[q,.45,z]],()=>[.075,.095],wood(WOOD),{n:5,box:true});
      for(const d of[-1,1])limb(k,[[q,.42,z],[q+e*.02,.62,z+d*.42],[q+e*.04,1.05,z+d*.72]],u=>[.06-.02*u,.10-.05*u],wood(WOOD),{n:7,box:true});for(const d of[-1,1])k.bar([q+e*.035,.90,z+d*.64],[q+e*.05,1.16,z+d*.77],.055,{...IRON,r2:.01},5);
      limb(k,[[o+e*.09,2.32,z-.72],[o+e*.10,2.30,z],[o+e*.09,2.32,z+.72]],u=>[.065,.05+.06*Math.sin(3.14159*u)],flat(0x565a5c,{ro:.6}),{n:8,box:true});coil(k,[o+e*.12,2.72,z],[o+e*.12,2.90,z],.09,.025,4);cord(k,[[o+e*.12,2.75,z],[c[0]+e*.45,3.15,z],[c[0]-e*.1,3.28,z-.2],[c[0]-e*.5,3.0,z-.6]],.03,ROPES,12,5)}
    if(LIGHT)continue;
    // Deadeyes on a channel. The shrouds that were set up to them hang cut.
    const ch=F.lay(e,-.2,2.28,.14);k.box(.30,.07,3.1,{p:ch.p,q:ch.q,...wood(DARK),b:.015});
    for(let i=0;i<5;i++){const z=-1.5+i*.65,p=F.on(e,z,2.42,.22),t=[p[0],p[1]+.46,z+.03];for(const [a,c] of[[p,DARK],[t,WOOD]] as const)k.cyl(.085,.085,.075,{p:a as number[],r:[0,0,1.5708],...wood(c)},12);for(const d of[-.04,0,.04])k.bar([p[0]+e*.03,p[1],z+d],[t[0]+e*.03,t[1],t[2]+d],.009,ROPES,4);k.bar([p[0],p[1]-.1,z],[p[0]-e*.12,1.72,z],.016,{...IRON},4);
      const l=.8+1.5*hash(i,e+40);cord(k,[t,[t[0]+e*.05,t[1]+.10,z+.10],[t[0]+e*.20,t[1]-.45,z+.22],[t[0]+e*.24,t[1]-.5-l,z+.25]],.021,ROPES,12,4)}
    // Fenders of old rope and lines over the side
    for(const z of e<0?[-2.6,-6.9,8.4]:[6,3.1,-2.4,-6.4]){const p=F.on(e,z,1.05,.22);limb(k,[[p[0],1.62,z],[p[0],1.05,z],[p[0],.48,z]],u=>{const r=.07+.11*Math.sin(3.14159*u)**.5;return[r,r]},{...ROPES,w:.11,c:0x8f774f},{n:20,m:8,tone:u=>.55+.45*Math.abs(Math.sin(u*31))});cord(k,[[p[0],1.6,z],[p[0]+e*.02,2.3,z],F.on(e,z,h.rail+.02,-.1)],.022,ROPES,6,4)}
    for(const z of e<0?[-4.7,9.0]:[7.6,-4.2,.8]){const f=(y: number,o: number,d=0)=>{const p=F.on(e,z+d,y,o);return p};cord(k,[f(2.5,-.05),f(2.45,.17),f(1.5,.20,.05),f(.5,.1,.15),[F.on(e,z,.3,.12)[0],-.5,z+.5]],.026,ROPES,18,4)}
    // A hole stopped with boards and a tarred cloth
    const hz=e<0?-4.6:3.9,hy=1.12;{const s=F.lay(e,hz,hy,.012);k.box(.03,.86,1.25,{p:s.p,q:s.q,...flat(0x15110f)});for(let i=0;i<4;i++){const b=F.lay(e,hz+(hash(i,31)-.5)*.2,hy-.33+i*.22,.05),r=(hash(i,32)-.5)*.16;k.box(.05,.19,1.35+.4*hash(i,33),{p:b.p,q:b.q.multiply(new T.Quaternion().setFromEuler(new T.Euler(r,0,0))),...wood([0xa57c4c,PALE,0x8d673f][i%3]),b:.01});for(const d of[-.52,.52]){const c=F.on(e,hz+d,hy-.33+i*.22,.08);k.ball(.024,{p:c,...IRON},6)}}}
    // Arrows and javelins, thick where the boats came close
    for(let i=0;i<19;i++){const z=-7.5+16*hash(i,50+e),y=.5+1.9*hash(i,60+e);if(e<0&&z>.6&&z<7.6)continue;const [t,v]=F.where(z,y);dart(k,F.p(e,t,v),F.n(e,t,v),i%4?.62:1.05,[0x8d2b1e,0x2b2624,0xd2c4a2][i%3])}
    // Planks that sprang when she was rammed
    for(let i=0;i<5;i++){const s=F.lay(e,(e<0?-5.9:2.0)+i*.16,1.95+i*.05-.15*(i%2),.08);k.box(.03,.05,.5+.4*hash(i,70),{p:s.p,q:s.q.multiply(new T.Quaternion().setFromEuler(new T.Euler(.5-.25*i,.35,0))),...wood(0xb48c5c),b:.004})}
  }
  // More of them stand in the cabin's wall and the stump
  if(!LIGHT){for(const [x,y,z,a,b,c] of[[-.35,Y+1.5,CABIN+.04,0,.2,1],[.2,Y+1.2,CABIN+.04,-.3,.1,1],[-2.2,Y+1.5,-9.95,-1,.1,.2],[-2.2,Y+.95,-8.75,-1,.2,.3],[2.2,Y+1.4,-10.6,1,.1,0],[-.26,Y+2.1,1.2,-1,.2,.2]])dart(k,[x,y,z],[a,b,c],.62);
    // Ropes from the stump to the rail that nobody has cleared away
    for(const [a,b] of[[[0,Y+2.2,1.2],[2.95,2.55,5.5]],[[0,Y+2.2,1.2],[3.2,2.5,-3.5]],[[-1.8,2.6,2.6],[-3.35,2.55,-2]]])cord(k,[a,[(a[0]+b[0])/2,(a[1]+b[1])/2-.5,(a[2]+b[2])/2],b],.024,ROPES,14,4)}
}
export function ship(){const k=new Timber();hull(k);posts(k);gallery(k);cabin(k);helm(k);mast(k);sails(k);flags(k);deck(k);side(k);return k.done()}
