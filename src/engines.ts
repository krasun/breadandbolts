import {indexed} from './weld.ts';
import {LIGHT,simplify} from './light.ts';
import * as T from 'three';
import {V,Kit,hullMat,noise,sstep} from './core.ts';
import {Timber,grain,sheet,coil,cord,nail,paint,hue,wheel as spoked} from './wagons.ts';
import {draco,hide} from './banners.ts';
import {BUILT} from './built.ts';
import type {Geometry, XYZ} from './types.ts';

// Original geometry. Proportions and construction references:
// https://commons.wikimedia.org/wiki/File:Roman_Onager.jpg
// https://commons.wikimedia.org/wiki/File:Balliste.jpg
// https://commons.wikimedia.org/wiki/File:Battering_ram.jpg
const oak=0x7a5334,pale=0x86603d,dark=0x553a27,iron=0x4b4744,bronze=0xc58b40,rope=0xa58d68,skin=0x6a4a33;
const cache=new Map<string,Geometry[]>();
const LEATHER={c:0x57392a,m:0,ro:.62,w:.14};
export function shapes(type: string){return [...geometry(type).map(g=>LIGHT?simplify(g,.06):indexed(g)),...solid(type)]}
function geometry(type: string){
  const frame=new Timber(),moving=new Timber(),wheel=new Timber();
  const mat=(c: number)=>c===iron?{c,m:.65,ro:.55,w:.6}:c===bronze?{c,m:.8,ro:.42,w:.17}:{c,m:0,ro:.9,w:.16};
  const bar=(a: number[],b: number[],r: number,c=oak,k=frame,o={})=>k.bar(a,b,r,{...mat(c),...o},12);
  const beam=(p: number[],s: number[],c=oak,k=frame,o={})=>k.box(...s as XYZ,{p,...mat(c),b:c===iron?.005:.016,...o});
  // Iron strap round a beam that runs along an axis, held by two rose-headed nails
  const strap=(p: number[],[w,h]: number[],wide=.09,ax='z',k=frame)=>{
    const size=ax==='z'?[w+.024,h+.024,wide]:ax==='x'?[wide,h+.024,w+.024]:[w+.024,wide,h+.024];beam(p,size,iron,k);
    for(const s of [-1,1])for(const e of [-.28,.28])nail(k,ax==='z'?[p[0]+s*(w/2+.012),p[1]+e*h,p[2]]:ax==='x'?[p[0],p[1]+e*h,p[2]+s*(w/2+.012)]:[p[0]+e*w,p[1],p[2]+s*(h/2+.012)],ax==='z'?[s,0,0]:[0,0,s],.021)
  };
  // Torsion spring from a to b: cords twisted into a waist, one lap over another
  const skein=(a: number[],b: number[],R: number,twist: number,k=frame,n=13)=>{
    const A=V(...a),D=V(...b).sub(A),u=V().crossVectors(D,Math.abs(D.y)>.5*D.length()?V(1,0,0):V(0,1,0)).normalize(),v=V().crossVectors(D,u).normalize();
    k.bar(a,b,R*.72,{c:0x6d583a,m:0,ro:1,w:.115},10);
    for(let i=0;i<n;i++){const pts=[];for(let j=0;j<=5;j++){const t=j/5,an=i/n*6.2832+twist*t,r=R*(1-.22*Math.sin(t*Math.PI));pts.push(A.clone().addScaledVector(D,t).addScaledVector(u,Math.cos(an)*r).addScaledVector(v,Math.sin(an)*r).toArray())}cord(k,pts,R*.235,{c:i%3?rope:0x8d7450},7,5)}
  };
  // Two trail poles from the frame to a crossbar at waist height, for the crew to push
  const trail=(x: number,y: number,z0: number,z1: number)=>{
    for(const s of [-1,1]){const p=(t: number)=>[s*x*(1-.12*t),y+(1.04-y)*t,z0+(z1-z0)*t];bar(p(-.12),p(1.05),.052,oak,frame,{r2:.042});coil(frame,p(.02),p(.13),.066,.016,6);const q=p(1);coil(frame,[q[0]-.07,q[1],q[2]],[q[0]+.07,q[1],q[2]],.072,.014,5)}
    const w=Math.max(x*.88,.75)+.28;bar([-w,1.04,z1],[w,1.04,z1],.045,pale);for(const s of [-1,1])coil(frame,[s*(w-.16),1.04,z1],[s*(w-.03),1.04,z1],.050,.009,8)
  };
  // Knock flats into a round stone, as a mason's pick would leave it.
  const hew=(k: Timber,x: number,y: number,z: number,r: number)=>{const p=k.g.at(-1)!.attributes.position;for(let i=0;i<p.count;i++){const a=p.getX(i)-x,b=p.getY(i)-y,c=p.getZ(i)-z,l=Math.hypot(a,b,c)||1;let q=1;for(let n=0;n<11;n++){const t=n*2.4+x*9+z*5,h=1-(n+.5)/5.5,m=Math.sqrt(1-h*h),d=(a*Math.cos(t)*m+b*h+c*Math.sin(t)*m)/l;if(d>.86)q=Math.min(q,.90/d)}p.setXYZ(i,x+a*q*1.05,y+b*q*1.05,z+c*q*1.05)}k.g.at(-1)!.computeVertexNormals()};
  const ram=type==='ram',bolt=type==='ballista';
  spoked(wheel,0,0,0,{R:.515,w:bolt?.045:.062,n:bolt?10:8,fel:6,c:dark,hub:.13});
  if(bolt){
    // Carriage: two sills on four wheels, with a braced post under the weapon
    for(const s of [-1,1]){
      beam([s*.62,.72,-.05],[.17,.19,3.0],s>0?dark:0x5f422c);
      for(const z of [-1.3,-.45,.45,1.3])strap([s*.62,.72,z],[.17,.19],.08);
      for(const z of [-.95,.95]){bar([s*.60,.82,z],[s*.09,1.58,z*.10],.062,oak,frame,{r2:.05});frame.box(.05,.22,.20,{p:[s*.62,.55,z],...mat(iron),b:.01})}
      for(const e of [-1,1])bar([s*1.13,.47,e*.95],[s*1.13,.67,e*.95],.016,iron)
    }
    for(const z of [-.95,.95])bar([-1.16,.57,z],[1.16,.57,z],.062,dark);
    for(const z of [-1.36,0,1.30])beam([0,.73,z],[1.10,.15,.17],oak);
    bar([0,.66,0],[0,1.86,0],.14,dark);
    coil(frame,[0,1.28,0],[0,1.50,0],.185,.022,8);
    bar([0,1.66,0],[0,1.80,0],.19,iron);
    trail(.62,.80,-1.30,-2.78);
    // Case, slider and the ratchet bars beside it
    beam([0,1.93,0],[.30,.20,3.8]);
    for(const s of [-1,1]){beam([s*.115,2.055,0],[.07,.07,3.8],pale);beam([s*.165,2.02,-.75],[.018,.055,2.1],iron);for(let i=0;i<20;i++)beam([s*.165,2.055,-1.75+i*.105],[.018,.03,.05],iron)}
    for(const z of [-1.78,-.6,.45,1.55,1.86])strap([0,1.93,z],[.30,.20],.075);
    beam([0,2.075,-.85],[.13,.055,1.9],dark);
    beam([0,2.13,-1.62],[.11,.10,.20],bronze);
    // Hole carriers, plated in iron, with a stanchion each side of both springs
    for(const y of [1.42,2.48]){
      beam([0,y,.82],[2.36,.14,.34],dark);
      for(const e of [-1,1])beam([0,y,.82+e*.176],[2.36,.10,.012],iron);
      for(const x of [-1.15,-.72,-.28,.28,.72,1.15])for(const e of [-1,1])nail(frame,[x,y,.82+e*.184],[0,0,e],.024)
    }
    for(const s of [-1,1]){
      const x=s*.96;
      for(const q of [.70,1.20])beam([s*q,1.95,.82],[.09,.92,.27],oak);
      beam([s*1.248,1.95,.82],[.012,.92,.18],iron);
      skein([x,1.42,.82],[x,2.48,.82],.125,s*1.3);
      // Bronze washers with the iron lever the cords pass over
      for(const e of [-1,1]){const y=e>0?2.55:1.35;frame.lathe([[.10,y+e*.075],[.165,y+e*.075],[.165,y+e*.04],[.185,y+e*.035],[.195,y],[.10,y]],mat(bronze),18);frame.g.at(-1)!.translate(x,0,.82);beam([x,y+e*.08,.82],[.035,.05,.34],iron);
        for(let i=0;i<5;i++)frame.ball(.05,{p:[x+(i-2)*.018,y+e*.09,.82+(i-2)*.03],c:rope,m:0,ro:1,w:.11,s:[1,.8,1]},7)}
      // Arms, tapered and bound, drawn back to the string
      bar([x,1.95,.82],[s*2.35,1.95,.08],.092,oak,frame,{r2:.052});
      for(const t of [.22,.5,.78])coil(frame,[x+s*1.39*t,1.95,.82-.74*t],[x+s*1.39*(t+.05),1.95,.82-.74*(t+.05)],.098-.038*t,.012,5);
      coil(frame,[s*2.27,1.95,.12],[s*2.33,1.95,.09],.062,.014,4);
      cord(frame,[[s*2.33,1.95,.09],[s*1.2,2.03,-.78],[0,2.12,-1.65]],.022);
      bar([x*.98,1.45,.76],[s*.12,1.86,-1.35],.055,dark);
      bar([s*.72,1.44,.80],[s*.09,.95,.02],.05,dark)
    }
    // Windlass: drum, ropes to the slider and four-armed handspikes
    bar([-.36,1.93,-1.98],[.36,1.93,-1.98],.062,oak);
    for(const s of [-1,1]){beam([s*.19,1.93,-1.93],[.06,.26,.26],oak);coil(frame,[s*.04,1.93,-1.98],[s*.13,1.93,-1.98],.075,.012,5);cord(frame,[[s*.09,2.0,-1.98],[s*.05,2.10,-1.70]],.011);
      frame.cyl(.095,.095,.03,{p:[s*.25,1.93,-1.98],r:[0,0,1.5708],...mat(iron)},14);
      for(let i=0;i<2;i++){const a=.5+s*.3+i*1.5708,c=Math.cos(a)*.36,d=Math.sin(a)*.36;bar([s*.34,1.93-c,-1.98-d],[s*.34,1.93+c,-1.98+d],.022,pale)}}
    // Bolt: turned shaft, square iron head, three leather vanes
    bar([0,2.12,-1.60],[0,2.12,1.75],.034,pale,moving,{r2:.030});
    moving.add(new T.ConeGeometry(.060,.34,4),{p:[0,2.12,2.0],r:[1.5708,0,0],...mat(iron)});bar([0,2.12,1.68],[0,2.12,1.84],.042,iron,moving);
    for(const a of [0,2.1,4.2])moving.add(new T.BoxGeometry(.006,.10,.42),{p:[Math.sin(a)*.075,2.12+Math.cos(a)*.075,-1.30],r:[0,0,-a],c:0x8e2f26,m:0,ro:.8,w:.14})
  }else{
    for(const s of [-1,1]){
      beam([s*1.13,.63,0],[.28,.32,5.2],s>0?dark:0x5f422c);
      beam([0,.59,s*2.18],[2.0,.24,.22],dark);
      for(const z of [-2.42,-1.2,1.2,2.42])strap([s*1.13,.63,z],[.28,.32],.10);
      // Through tenons, pinned
      for(const e of [-1,1]){beam([s*1.31,.60,e*2.18],[.12,.14,.13],pale);bar([s*1.33,.50,e*2.18],[s*1.33,.71,e*2.18],.016,oak)}
      bar([-1.62,.57,s*1.83],[1.62,.57,s*1.83],.068,dark);
      for(const e of [-1,1]){frame.box(.06,.24,.22,{p:[e*1.13,.45,s*1.83],...mat(iron),b:.01});bar([e*1.60,.47,s*1.83],[e*1.60,.67,s*1.83],.017,iron)}
    }
    if(ram){
      for(const s of [-1,1]){
        for(const z of [-2.2,-.75,.75,2.2])beam([s*.60,1.95,z],[.15,2.74,.15],z*z>1?dark:oak,frame,{r:[0,0,s*.452]});
        // Sloped roof: short planks laid in broken courses, each lapping the one below
        for(let j=0;j<11;j++){let z=-2.56,i=0;while(z<2.5){const l=Math.min(2.56-z,.8+((i*37+j*53+(s>0?17:0))%50)/50);frame.box(.31,.040,l-.014,{p:[s*(1.305-.116*j),.86+.232*j+((i*7+j*3)%5)*.005,z+l/2],r:[((i*5+j)%7-3)*.005,0,-s*(1.00-((i+j)%3)*.03)],...mat([0x957049,oak,pale,0x75553a][(i*3+j)%4]),b:.007});
          for(const q of [.05,l-.06])nail(frame,[s*(1.305-.116*j+.052),.86+.232*j-.056,z+q],[s*.84,.54,0],.014);z+=l;i++}}
        for(const z of [-2.52,2.52]){beam([s*.66,2.0,z],[.17,2.95,.07],dark,frame,{r:[0,0,s*.462]});for(const y of [.95,1.8,2.7])nail(frame,[s*(1.31-.497*(y-.8)),y,z+Math.sign(z)*.04],[0,0,z],.026)}
        // Slings that carry the ram: they swing with it
        for(const e of [-1,1])cord(moving,[[e*.07,3.12,s*1.45],[e*.25,1.9,s*1.45],[e*.27,1.32,s*1.45],[0,1.05,s*1.45]],.034,{},14,6);
        coil(moving,[0,1.32,s*1.45-.12],[0,1.32,s*1.45+.12],.262,.030,4,{},14,5);
        // Gable boards
        for(let j=0;j<3;j++)beam([0,2.50+j*.21,s*2.47],[1.06-j*.25,.20,.045],[oak,pale,0x6b482d][j])
        bar([s*1.13,.95,-2.6],[s*1.13,.95,-3.1],.045,pale)
      }
      draco(frame,[0,3.3,-2.2],{tall:1.9,l:2.7,s:1.25});
      // Wet hides over the boards against fire, and what the defenders have shot into them
      for(const s of [-1,1])for(const [z,w,l,n] of [[-1.62,1.75,2.35,1],[.05,1.9,2.0,s>0?0:2],[1.66,1.65,2.5,s>0?2:0]])hide(frame,s*.27,3.27,z,s*1.5708,w,l,n,.464);
      if(!LIGHT)for(let i=0;i<9;i++){const s=i&1?1:-1,j=1.5+(i*37%70)/10,z=-2.1+(i*53%43)/10,p=[s*(1.33-.116*j),.88+.232*j,z],q=[p[0]+s*.40,p[1]+.16+(i%3)*.07,z+.34];bar(p,q,.0085,pale);frame.box(.004,.05,.10,{p:q,r:[-.4,0,s*.4],c:i%3?0xc9b89a:0x8e2f26,m:0,ro:1,w:0,b:.001})}
      beam([0,3.24,0],[.20,.20,5.35],dark);
      for(const s of [-1,1])frame.box(.30,.035,5.25,{p:[s*.115,3.405,0],r:[0,0,-s*.62],...mat(0x6b482d),b:.01});
      for(const z of [-2.0,2.0])bar([-1.0,1.02,z],[1.0,1.02,z],.055,dark);
      bar([0,1.32,-2.25],[0,1.32,3.12],.225,oak,moving,{r2:.215});
      for(const z of [-2.1,-.8,.6,2.35,2.72])bar([0,1.32,z],[0,1.32,z+.09],.238,iron,moving);
      for(const z of [-.2,2.0])coil(moving,[0,1.32,z-.16],[0,1.32,z+.16],.236,.022,8,{},14,4);
      // Cast head: socket, neck and a blunt brow with curled horns, dark from the fire
      const cast={c:0x6f5c44,m:.72,ro:.5,w:.17};
      moving.add(new T.LatheGeometry([[0,0],[.262,0],[.268,.05],[.250,.08],[.255,.26],[.225,.34],[.235,.40],[.215,.52],[.150,.60],[0,.63]].map(a=>new T.Vector2(...a)),20),{p:[0,1.32,2.80],r:[1.5708,0,0],...cast});
      for(const s of [-1,1]){const pts=[];for(let i=0;i<=12;i++){const a=i/12*5.2;pts.push([s*(.20+.085*i/12),1.36+Math.sin(a+1.2)*(.155-.009*i),3.14-Math.cos(a+1.2)*(.155-.009*i)])}moving.tube(pts,.042,cast,26);for(let i=0;i<6;i++){const a=i*1.047;nail(moving,[Math.cos(a)*.262,1.32+Math.sin(a)*.262,2.94],[Math.cos(a),Math.sin(a),0],.024)}}
      moving.box(.14,.20,.12,{p:[0,1.24,3.36],...cast,b:.05})
    }else{
      for(const s of [-1,1]){
        bar([s*1.12,.7,1.95],[s*.91,3.4,.52],.115,oak,frame,{r2:.10});
        bar([s*1.12,.7,-1.5],[s*.91,3.4,.52],.105,dark,frame,{r2:.09});
        beam([s*1.13,.84,1.90],[.32,.12,.36],iron);beam([s*1.13,.84,-1.44],[.32,.12,.36],iron);
        const f=(z: number,t: number)=>[s*(1.12-.21*t),.7+2.7*t,z+(.52-z)*t];
        coil(frame,f(1.95,.86),f(1.95,.93),.125,.020,5,{},11);coil(frame,f(-1.5,.86),f(-1.5,.93),.118,.020,5,{},11);
        for(const t of [.25,.58])coil(frame,f(1.95,t),f(1.95,t+.035),.122,.016,4);
        bar(f(1.95,.42),f(-1.5,.42),.06,dark);for(const z of [1.95,-1.5]){const p=f(z,.42);coil(frame,[p[0],p[1]-.07,p[2]],[p[0],p[1]+.07,p[2]],.135,.017,4,{},10)}
        // Torsion skein, gripped by an iron-plated hole in each side beam
        skein([s*.16,.98,-.1],[s*1.05,.98,-.1],.185,s*1.7,frame,15);
        beam([s*1.13,.97,-.1],[.24,.50,.62],dark);beam([s*1.262,.93,-.1],[.022,.62,.56],iron);
        for(const y of [.70,1.16])for(const z of [-.32,.12])nail(frame,[s*1.275,y,z],[s,0,0],.028);
        frame.cyl(.205,.235,.10,{p:[s*1.31,.98,-.1],r:[0,0,-s*1.5708],...mat(bronze)},20);frame.cyl(.15,.15,.035,{p:[s*1.365,.98,-.1],r:[0,0,1.5708],c:rope,m:0,ro:1,w:.11,axis:[1,0,0]},14);
        beam([s*1.375,.98,-.1],[.05,.46,.055],iron);
        for(let i=0;i<8;i++){const a=i*.7854;nail(frame,[s*1.362,.98+Math.sin(a)*.18,-.1+Math.cos(a)*.18],[s,0,0],.016)}
        // Bearing cheeks of the windlass, with ratchet wheel and pawl
        beam([s*1.13,.96,-2],[.20,.38,.34],oak);strap([s*1.13,1.12,-2],[.20,.06],.36);
        frame.cyl(.20,.20,.045,{p:[s*.94,1,-2],r:[0,0,1.5708],...mat(iron)},18);for(let i=0;i<12;i++){const a=i*.5236;frame.box(.045,.06,.05,{p:[s*.94,1+Math.cos(a)*.21,-2+Math.sin(a)*.21],r:[a+.5,0,0],...mat(iron)})}
        beam([s*.94,1.23,-1.86],[.035,.045,.34],iron,frame,{r:[-.35,0,0]});
        for(let i=0;i<2;i++){const a=.45+i*1.5708,c=Math.cos(a)*.52,d=Math.sin(a)*.52;bar([s*1.44,1-c,-2-d],[s*1.44,1+c,-2+d],.030,pale,frame,{r2:.024})}
        // Rope wound on the drum, and the pair that hauls the arm
        coil(frame,[s*.10,1,-2],[s*.44,1,-2],.142,.021,8,{},12);cord(frame,[[s*.16,1.12,-1.92],[s*.13,.74,-1.35],[s*.10,.70,-.75],[s*.05,.82,-.36]],.019)
      }
      // Cross-beam with a stuffed buffer lashed to its face
      beam([0,3.3,.52],[2.5,.35,.32]);for(const x of [-1.16,-.62,.62,1.16])strap([x,3.3,.52],[.32,.35],.09,'x');
      for(const e of [-1,1])beam([e*.91,3.31,.54],[.30,.50,.42],dark);
      frame.add(sheet((u: number,v: number)=>{const a=v*6.2832,x=u*2-1,r=1-.35*x**6+.035*Math.sin(x*19);return[x*.56,3.29+Math.sin(a)*.245*r,.27-Math.cos(a)*.155*r]},22,14,true),{c:skin,m:0,ro:.8,w:.14});
      // Years of blows have polished and split the middle of the hide
      paint(frame,(c,x: number,y: number,z: number)=>{const n=Math.exp(-((x/.17)**2))*+(z<.27);c.lerp(hue(0x2c1c14),.75*n);c.lerp(hue(0xa98260),.55*n*+(noise(x*30,y*30)>.6));c.multiplyScalar(.75+.5*noise(x*9,y*9))});
      for(const x of [-.40,-.2,0,.2,.40]){const pts=[];for(let i=0;i<=16;i++){const a=i*.3927;pts.push([x+.02*Math.sin(a/2),3.29+Math.sin(a)*.25,Math.min(.27-Math.cos(a)*.165,.40)])}frame.tube(pts,.015,{c:rope,m:0,ro:1,w:.11,axis:[1,0,0]},24)}
      bar([-1.55,1,-2],[1.55,1,-2],.12,dark);
      // Oak pins through every joint, driven proud and left pale
      for(const s of [-1,1]){for(const [y,z,t] of [[.70,1.78,0],[.56,2.02,0],[.70,-1.32,0],[.56,-1.56,0]])bar([s*1.24,y,z],[s*1.31,y,z],.026,0xb08c62);
        for(const x of [.84,.98])for(const y of [3.20,3.42])bar([s*x,y,.74],[s*x,y,.785],.022,0xb08c62);
        // Tenons of the top beam, wedged outside the cheeks
        beam([s*1.30,3.3,.52],[.16,.20,.17],pale);beam([s*1.30,3.3,.52],[.045,.34,.06],oak,frame,{r:[.06,0,0]});
        // Iron knees where the frame meets the sills
        for(const e of [1.95,-1.5]){beam([s*1.285,.93,e],[.016,.46,.10],iron,frame,{r:[(e>0?-1:1)*.40,0,s*.05]});for(const y of [.80,.92,1.05])nail(frame,[s*1.295,y,e-(e>0?1:-1)*(y-.93)*.42],[s,0,0],.022)}}
      trail(1.13,.70,-2.45,-3.30);
      draco(frame,[1.13,1.12,2.48],{tall:2.85,l:2.3,s:1.1,c:0x33261c,band:0x7a4a18});
      // Floor boards, and stones ready for the crew
      for(let i=0;i<5;i++)beam([-.76+i*.38,.76,1.35],[.36,.05,1.5],[oak,pale,0x6b482d][i%3]);for(const[x,z,r]of [[-.5,1.0,.19],[-.08,1.12,.21],[.36,.95,.18],[-.28,1.5,.2],[.2,1.55,.19]]){frame.ball(r,{p:[x,.77+r*.9,z],s:[1,.93,1.04],c:0xa58868,m:0,ro:.95,w:.16},14);hew(frame,x,.77+r*.9,z,r)}
      // Throwing arm: spliced spar in iron and cord, with an iron-bound spoon
      bar([0,-.16,0],[0,3.2,0],.125,oak,moving,{r2:.098});
      for(const y of [.24,2.86,3.04])bar([0,y,0],[0,y+.07,0],.132-.009*y,iron,moving);
      for(const y of [.55,1.15,1.72,2.56])coil(moving,[0,y,0],[0,y+.16,0],.133-.0085*y,.016,6,{},11);
      coil(moving,[0,-.12,0],[0,.14,0],.15,.030,5,{},12);
      moving.lathe([[0,3.1],[.20,3.14],[.33,3.26],[.41,3.44],[.375,3.45],[.29,3.30],[.17,3.215],[0,3.20]],{c:0x5f422c,m:0,ro:.9,w:.16,axis:[0,1,0]},22);
      // Leather lines the spoon and is laced over its rim. A sleeve takes the blow of the buffer.
      moving.lathe([[0,3.205],[.165,3.222],[.282,3.306],[.366,3.452],[.408,3.462],[.424,3.440],[.418,3.40]],LEATHER,22);
      for(let i=0;i<14;i++){const a=i*.4488;cord(moving,[[Math.cos(a)*.375,3.44,Math.sin(a)*.375],[Math.cos(a+.1)*.425,3.455,Math.sin(a+.1)*.425],[Math.cos(a+.2)*.37,3.32,Math.sin(a+.2)*.37]],.0075,{},5,3)}
      moving.lathe([[.128,1.98],[.142,2.0],[.137,2.12],[.145,2.22],[.134,2.32],[.137,2.42],[.122,2.44]],LEATHER,14);paint(moving,(c,x: number,y: number,z: number)=>c.lerp(hue(0xb08a66),.8*sstep(.05,.12,z)*+(noise(x*25,y*14)>.35)));for(const y of [2.01,2.39])coil(moving,[0,y,0],[0,y+.04,0],.146,.010,3,{},10);
      moving.tor(.40,.018,{p:[0,3.44,0],r:[1.5708,0,0],...mat(iron)},26);for(let i=0;i<4;i++){const a=.785+i*1.5708;moving.bar([Math.cos(a)*.10,3.06,Math.sin(a)*.10],[Math.cos(a)*.375,3.33,Math.sin(a)*.375],.018,mat(iron),6)}
      moving.tor(.075,.018,{p:[0,2.72,-.17],...mat(iron)},14);moving.ball(.205,{p:[0,3.40,0],s:[1,.95,1.03],c:0xa58868,m:0,ro:.95,w:.16},14);hew(moving,0,3.4,0,.205)
    }
  }
  // Dust settles by height, which means nothing on the parts that turn: .158 is clean timber.
  for(const k of [moving,wheel])for(const g of k.g){const m=g.attributes.aMat.array;for(let i=0;i<m.length;i+=4)if(m[i+2]<-.5&&m[i+3]>.1595)m[i+3]=.158}
  return [frame.done(),moving.done(),wheel.done()]
}
// What a bolt can hit. Shots test every triangle near a machine, so they get these plain
// bars and beams in the same places instead of the drawn ropes, nails and straps.
function solid(type: string){
  const frame=new Kit(),moving=new Kit(),rim=new Kit();
  const bar=(a: number[],b: number[],r: number,k=frame)=>k.bar(a,b,r,{},10),beam=(p: number[],s: number[],k=frame)=>k.box(...s as XYZ,{p,b:.016});
  const ram=type==='ram',bolt=type==='ballista';
  if(bolt){
    for(const s of [-1,1]){beam([s*.62,.72,-.05],[.17,.19,3]);for(const z of [-.95,.95])bar([s*.6,.82,z],[s*.09,1.58,z*.1],.062)}
    for(const z of [-.95,.95])bar([-1.16,.57,z],[1.16,.57,z],.062);
    bar([0,.55,0],[0,2,0],.19);beam([0,1.95,0],[.37,.25,3.8]);
    for(const y of [1.44,2.46])beam([0,y,.82],[2.3,.15,.28]);
    for(const s of [-1,1]){
      const x=s*.96;
      bar([x,1.32,.82],[x,2.58,.82],.185);
      for(const y of [1.43,1.62,2.27,2.46])bar([x,y,.82],[x,y+.055,.82],.2);
      bar([x,1.95,.82],[s*2.35,1.95,.08],.106);bar([s*2.35,1.95,.08],[0,2.12,-1.65],.026);bar([x,1.45,.82],[0,1.84,-1.42],.068)
    }
    bar([0,2.12,-1.65],[0,2.12,1.9],.054,moving);bar([0,2.12,1.78],[0,2.12,2.1],.1,moving)
  }else{
    for(const s of [-1,1]){
      beam([s*1.13,.63,0],[.28,.32,5.2]);bar([-1.54,.57,s*1.83],[1.54,.57,s*1.83],.115);
      for(const z of [-2.22,0,2.22])beam([s*1.13,.63,z],[.31,.36,.15])
    }
    if(ram){
      for(const s of [-1,1]){
        for(const z of [-2.2,0,2.2])bar([s*1.2,.68,z],[0,3.14,z],.122);
        for(let j=0;j<10;j++)frame.box(.29,.09,5.05,{p:[s*(1.23-.13*j),.81+.257*j,0],r:[0,0,-s*1.1]});
        for(const z of [-2.3,2.3])bar([s*1.34,.7,z],[0,3.32,z],.069);
        bar([0,3.1,s*1.45],[0,1.45,s*1.45],.051,moving)
      }
      beam([0,3.27,0],[.25,.2,5.25]);bar([0,1.32,-2.25],[0,1.32,3.12],.245,moving);
      for(const z of [-1.5,1.5,2.4,2.84])bar([0,1.32,z],[0,1.32,z+.17],.274,moving);
      beam([0,1.32,3.16],[.54,.56,.46],moving)
    }else{
      for(const s of [-1,1]){
        bar([s*1.12,.7,1.95],[s*.91,3.4,.52],.15);bar([s*1.12,.7,-1.5],[s*.91,3.4,.52],.14);beam([s*.91,3.3,.54],[.33,.53,.4]);
        for(let i=0;i<6;i++)bar([s*.22,.85+.04*i,-.1],[s*1.28,.85+.04*i,-.1],.066)
      }
      beam([0,3.3,.52],[2.5,.35,.32]);beam([0,3.3,.33],[1.2,.45,.25]);bar([-1.55,1,-2],[1.55,1,-2],.13);
      for(const x of [-1.46,1.46])bar([x,.64,-2.35],[x,1.36,-1.65],.055);
      bar([0,0,0],[0,3.25,0],.14,moving);for(const y of [.12,.33,2.75,2.93])bar([0,y,0],[0,y+.11,0],.16,moving);
      moving.lathe([[0,3.1],[.26,3.17],[.41,3.44],[.35,3.45],[.2,3.23],[0,3.18]])
    }
  }
  rim.tor(.475,.079);rim.tor(.54,.031);
  for(let i=0;i<6;i++)bar([0,0,0],[.47*Math.cos(i*Math.PI/3),.47*Math.sin(i*Math.PI/3),0],.045,rim);
  bar([0,0,-.18],[0,0,.18],.128,rim);
  return [frame.done(),moving.done(),rim.done().rotateY(Math.PI/2)]
}
const cast=T.Mesh.prototype.raycast;
export function engine(type: string){
  if(!cache.has(type)){const made=BUILT.engines?.[type];cache.set(type,made?made.shapes:shapes(type));if(made)grain(made.grain)}
  const [base,action,rim,hitBase,hitAction,hitRim]=cache.get(type)!,group=new T.Group(),mat=hullMat();mat.userData.soil=1;
  function put(g: Geometry,hit: Geometry){
    const m=new T.Mesh(g,mat);m.raycast=(ray,out)=>{m.geometry=hit;cast.call(m,ray,out);m.geometry=g};m.castShadow=m.receiveShadow=true;group.add(m);return m
  }
  put(base,hitBase);
  const arm=put(action,hitAction),wheels=[];
  if(type==='onager')arm.position.set(0,.98,-.1);
  const [wx,wz]=type==='ballista'?[.99,.95]:[1.43,1.83];
  for(const x of [-wx,wx])for(const z of [-wz,wz]){
    // The wheel is modelled about x and turned here, so its grain codes stay true.
    const w=new T.Group(),m=put(rim,hitRim);m.rotation.y=-Math.PI/2;w.add(m);group.add(w);
    w.position.set(x,.57,z);w.rotation.y=Math.PI/2;wheels.push(w)
  }
  // Ground covered, as boxes [x, z, half width, half length] on the engine.
  const room={ram:[[0,.2,1.65,3.3]],onager:[[0,-.4,1.65,3.05]],ballista:[[0,-.4,1.2,2.45],[0,.45,2.4,.55]]}[type];
  return {group,arm,wheels,room,dispose:()=>mat.dispose()}
}
