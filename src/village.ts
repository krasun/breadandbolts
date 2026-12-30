// The village in the pass: what buildWorld() makes at the Mountain Gates instead of the desert. The fight reads the same
// things from it as from the desert: solids to walk around, colliders for bolts and places to take cover.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {V,clamp,fbm,noise,sstep} from './core.ts';
import {LIGHT,COARSE,SHARP,mobile,ground,simplify,split} from './light.ts';
import {solid,free,SOLIDS} from './bodies.ts';
import {ORIGINS,onLanes,toSegment} from './routes.ts';
import {pools} from './water.ts';
import {camp} from './camp.ts';
import {Timber,RIG,amphora,block,coil,cord,crate,wheel,paint,sheet} from './wagons.ts';
import {pennant} from './banners.ts';
import {indexed} from './weld.ts';
import {farm,house,settle,square} from './houses.ts';
import {bridge,conifer,dealer,falls,gatehouse,golden,heart,posy,relief,snag,surface} from './gates.ts';
import {BRIDGE,GOAT,HOUSES,PERCHES,PILES,RIVER,at,doorstep,facing,goat,stream} from './place.ts';
import {COL,Drifts,Leaves,Masonry,OBST,PALMS,RUINS,STATION,STONES,apart,boulder,height,joinStill,layGround,lr,mark,onLane,shrub,skin,tiles,tussock} from './world.ts';
import type {Built,Part} from './world.ts';
import type {House} from './place.ts';
import type {Solid} from './types.ts';

// Meadow, earth, grey limestone and snow, laid over the desert's own ground just before it is lit. Turf, rock and
// pebbles are photographs (see scans.ts), each read at two sizes so that no pattern repeats in view.
export const FIELD=`vec3 crackA=vec3(.5),crackB=vec3(.5);
 {float high=vW.y+(a.r-.5)*30.+(b.r-.5)*12.,lum=dot(col,vec3(.34));
  float stony=clamp(max(wall,scree),0.,1.);
  if(stony>.01){vec2 q=wu*mix(.055,.42,vI);crackA=texture2D(gC,q).rgb;crackB=texture2D(gC,wu.yx*.013+.3).rgb;
   float body=crackA.r*.62+crackB.r*.55+(texture2D(gC,wu*.31).r-.55)*.5*smoothstep(70.,14.,vd);
   // cold grey limestone, stained rust where water runs down and dark in the clefts
   vec3 stone=mix(vec3(.30,.31,.33),vec3(.62,.58,.52),smoothstep(.25,.95,body))*(.35+1.05*body);
   // Beds of the rock, bent and tilted: pale hard ones, thin dark ones that weather back, and a crack under each step.
   float ht=vW.y+.05*p.x-.06*p.y+(a.r-.5)*17.+(b.r-.5)*3.5,bd=texture2D(tN,vec2(ht*.0105,.13)).r,thin=texture2D(tN,vec2(ht*.062,.71)).r;
   stone*=mix(vec3(.70,.69,.72),vec3(1.20,1.15,1.04),smoothstep(.34,.64,bd))*(.74+.52*smoothstep(.28,.62,thin));stone*=1.-.55*smoothstep(.40,.33,thin)*(1.-smoothstep(180.,420.,vd))*(1.-vI);
   float run=smoothstep(.50,.66,texture2D(tN,vec2(wu.x*.05,vW.y*.008)).r);stone=mix(stone,stone*vec3(1.05,.80,.60),run*.45);stone*=.80+.42*texture2D(tN,vec2(vW.y*.011+a.r*.2,.4)).r;
   // runnels where meltwater has cut and blackened the face
   float rill=texture2D(tN,vec2(wu.x*.021+b.r*.05,vW.y*.0035)).r*.6+texture2D(tN,vec2(wu.x*.083+a.r*.1,vW.y*.011+.5)).r*.4;stone*=mix(1.,.50+.2*c.r,smoothstep(.535,.64,rill)*(1.-vI));
   col=mix(col,stone,stony*.96);}
  float bare=(1.-wall)*(1.-pv)*(1.-wet);
  // Turf creeps up the rock wherever it can lie, and moss covers the backs of old boulders.
  float creep=stony*(1.-vI)*smoothstep(.50,.72,gn.y+(b.r-.5)*.36+(c.r-.5)*.22)*smoothstep(52.,24.,high)*smoothstep(.36,.56,a.r*.35+b.r*.4+c.r*.25);
  col=mix(col,mix(vec3(.085,.105,.036),vec3(.20,.165,.070),smoothstep(.35,.65,mq.r+(c.r-.5)*.4))*(.45+1.1*c.a),creep*.88);
  float moss=vI*smoothstep(.45,.80,gn.y+(c.r-.5)*.5)*smoothstep(.40,.58,b.r*.5+c.r*.5)*smoothstep(24.,12.,vW.y);col=mix(col,vec3(.075,.100,.028)*(.5+1.2*c.a),moss*.85);
  vec3 t1=texture2D(gT,p*.27).rgb,t2=texture2D(gT,mat2(.8,-.6,.6,.8)*p*.043+.2).rgb;float grain=dot(t1,vec3(.34))*2.4;
  vec3 earth=mix(vec3(.190,.165,.125),vec3(.300,.262,.200),b.r)*(.45+1.0*grain)*(.75+.5*c.r);col=mix(col,earth,bare*(1.-stony)*.92);
  vec2 hv=(p-vec2(3.,-56.5))*vec2(.50,1.);float yard=smoothstep(12.5,7.,length(hv)+(b.r-.5)*9.+(c.r-.5)*3.),way=rm*smoothstep(5.4,3.4,abs(rx)+(b.r-.5)*2.);
  if(p.x>38.&&p.x<84.&&p.y<-80.&&p.y>-220.){float gd=99.;${GOAT.slice(1).map(([x,z],i)=>`{vec2 A=vec2(${GOAT[i][0].toFixed(1)},${GOAT[i][1].toFixed(1)}),D=vec2(${x.toFixed(1)},${z.toFixed(1)})-A;gd=min(gd,length(p-A-D*clamp(dot(p-A,D)/dot(D,D),0.,1.)));}`).join('')}float trail=smoothstep(2.1,1.1,gd+(b.r-.5)*1.4+(c.r-.5)*.8);way=max(way,trail);col=mix(col,earth*1.35,trail*.85);wall*=1.-trail;}
  // Grass gives way to trodden earth by its own blades: the photograph decides where the edge falls.
  float cover=smoothstep(.30,.42,a.r*.35+b.r*.45+c.r*.2),rim=(1.-max(yard,way)*.96)*cover*(1.-.85*track)*smoothstep(.60,.80,gn.y+(b.r-.5)*.25);
  float turf=bare*smoothstep(.34,.62,rim+(grain-.5)*.45);
  float dry=smoothstep(.36,.62,mq.r+(c.r-.5)*.35+(b.r-.5)*.3);
  vec3 green=(t1*.8+t2*.35)*mix(vec3(.62,.88,.40),vec3(1.02,.96,.52),dry)*1.02*(.72+.5*b.a);
  float bloom=step(.80,texture2D(tN,p*2.3).a)*smoothstep(.5,.62,texture2D(tN,p*.027+.6).r)*smoothstep(60.,20.,vd);green=mix(green,mix(vec3(.75,.72,.62),vec3(.70,.52,.10),step(.5,b.g)),bloom*.7);
  col=mix(col,green,turf*.97);
  // pebbles along the river and under it
  float shore=smoothstep(.80,.16,vW.y+(b.r-.5)*.8)*smoothstep(-120.,-135.,p.y)*(1.-pv)*(1.-wall);if(shore>.01){vec3 peb=mix(texture2D(gP,p*.42).rgb,texture2D(gP,mat2(.8,-.6,.6,.8)*p*.13+.3).rgb,.35+.5*smoothstep(12.,60.,vd));peb=mix(peb,dot(peb,vec3(.34))*vec3(1.10,1.08,1.02),.65);col=mix(col,peb*(.80+.75*smoothstep(.3,.7,b.r))*mix(1.,.55,wet),shore*.94);}
  // snow on every ledge above the valley, and thin old patches that melt back from their edges
  float lies=smoothstep(.56,.78,gn.y+(b.r-.5)*.34+(c.r-.5)*.15),old=smoothstep(.56,.62,b.r*.62+a.b*.1+mq.r*.35+(grain-.5)*.10)*smoothstep(3.,11.,high);
  // high above the valley it holds on steeper rock, and at the posts it is trodden away
  float high2=smoothstep(95.,190.,vW.y);lies=max(lies,high2*smoothstep(.22,.50,gn.y+(crackA.r-.5)*.5));float post=1.;${PERCHES.map(p=>`post=min(post,smoothstep(6.,13.,length(p-vec2(${p.x.toFixed(1)},${p.z.toFixed(1)}))+(b.r-.5)*5.+(c.r-.5)*3.));`).join('')}lies*=post;
  float white=max(smoothstep(17.,38.,high+(crackA.r-.5)*14.),.92*old)*lies*(1.-yard)*(1.-way*.8);
  col=mix(col,vec3(.70,.77,.88)*(.84+.20*c.a+.10*b.r),white*.96);pan=max(pan,0.);snowy=white;grit*=.2;}
`;
// The slopes of the photographed rock, for its light.
export const CRACKS='wn=mix(wn,(crackA.gb-.5)*vec2(2.6,2.6)+(crackB.gb-.5)*2.2,wall)*(1.-snowy*.8);dn*=1.-snowy*.93;';

export {house};
export const GREY=[0xb9b2a4,0xa7a196,0xc6bfae,0x989287,0xb0a48f].map(c=>new T.Color(c));
const WOOD=0x6b482d,DARK=0x4a3222,PALE=0x86603d,LIMEWASH=[0xd9cbb0,0xcfb994,0xdcd2bf,0xc9ae88];
const wood=(c: number,o={})=>({c,m:0,ro:.9,w:.16,...o});
const flat=(c: number,o={})=>({c,m:0,ro:.95,w:.02,...o});
type Put=(k: Timber,x: number,z: number,ry?: number,dy?: number)=>void;
type Stand=(x: number,z: number,ry?: number,dy?: number)=>unknown;

}

// ---------- trees ----------
// A fir built from photographed boughs: whorls of long cards that bend down at the tip, a second one tilted against
// each so the crown has depth from every side.
export function fir(tiers: number,boughs: number,segs: number,pair: boolean){
  const P: number[]=[],N: number[]=[],C: number[]=[],W: number[]=[],UV: number[]=[],I: number[]=[],H=9.2,put=(p: number[],n: number[],s: number,w: number,u: number,v: number)=>{P.push(...p);N.push(...n);C.push(s,s,s);W.push(w);UV.push(u,v);return P.length/3-1};
  for(let j=0;j<=4;j++){const y=-.5+j/4*H*.95,r=.20*(1-j/4.5),n=7;for(let i=0;i<=n;i++){const a=i/n*6.283;put([Math.cos(a)*r,y,Math.sin(a)*r],[Math.cos(a),.1,Math.sin(a)],lr(.55,.8),0,.012+.05*(i%2),.665+.002*j)}if(j)for(let i=0;i<n;i++){const a=(j-1)*(n+1)+i,b=a+n+1;I.push(a,b,a+1,a+1,b,b+1)}}
  for(let t=0;t<tiers;t++){const q=t/(tiers-1),y=.85+(H-1.05)*q**.93,reach=(1-q)**.78*2.55+.34,m=Math.max(4,Math.round(boughs*(1-.45*q)));
    for(let b=0;b<m;b++){const a=(b+(t%2)*.5+lr(-.18,.18))/m*6.283,l=reach*lr(.78,1.14),ca=Math.cos(a),sa=Math.sin(a),rise=lerpN(.02,.75,q**2)*l,drop=l*(.52-.42*q)*lr(.8,1.2),wide=l*lr(.22,.28)+.10,shade=lr(.72,1.05)*(.72+.34*q);
      for(const tilt of pair?[-.42,.55]:[lr(-.3,.3)]){const c=Math.cos(tilt),s=Math.sin(tilt),first=P.length/3;
        for(let i=0;i<=segs;i++){const u=i/segs,x=l*u,h=y+rise*u-drop*u*u;for(const e of[-1,1]){const side=e*wide*c,lift=e*wide*s;put([ca*x-sa*side,h+lift,sa*x+ca*side],[ca*.9-sa*e*.3,.62,sa*.9+ca*e*.3],shade*(.50+.56*u),u*u*.7,.008+.985*u,e>0?.985:.36)}}
        for(let i=0;i<segs;i++){const k=first+i*2;I.push(k,k+2,k+1,k+1,k+2,k+3)}}}}
  // the leader at the top
  {const k=P.length/3;for(const f of[0,1]){const x=f?.30:0,z=f?0:.30;for(const [e,h,u] of[[-1,H-.95,.55],[1,H-.95,.55],[-1,H+.35,.99],[1,H+.35,.99]])put([x*e,h,z*e],[x*e,.8,z*e],.95,.5,u,e>0?.93:.42)}for(const o of[0,4])I.push(k+o,k+o+2,k+o+1,k+o+1,k+o+2,k+o+3)}
  return cards(P,N,C,W,UV,I)}
const lerpN=(a: number,b: number,t: number)=>a+(b-a)*t;
export const cards=(P: number[],N: number[],C: number[],W: number[],UV: number[],I: number[])=>{const g=new T.BufferGeometry();for(const[k,a,n]of[['position',P,3],['normal',N,3],['color',C,3],['aW',W,1],['uv',UV,2]] as [string,number[],number][])g.setAttribute(k,new T.Float32BufferAttribute(a,n));g.setIndex(I);return g};
// A clump of real grass on three crossed cards. kind picks one of the four in the picture.
export function clump(kind: number){const P: number[]=[],N: number[]=[],C: number[]=[],W: number[]=[],UV: number[]=[],I: number[]=[];
  for(let i=0;i<3;i++){const a=i*1.047+.3,x=Math.cos(a)*.52,z=Math.sin(a)*.52,k=P.length/3,o=.06*(i-1);for(const [e,h] of[[-1,0],[1,0],[-1,1],[1,1]]){P.push(x*e-z*o,h*.95-.05,z*e+x*o);N.push(z*.3,.95,-x*.3);const s=h?1.05:.55;C.push(s,s,s);W.push(h*.8);UV.push((kind+.5+e*.47)/4,h*.32+.004)}I.push(k,k+1,k+2,k+2,k+1,k+3)}
  return cards(P,N,C,W,UV,I)}
// A pine: a bare lower trunk, then whorls of drooping boughs, each a few overlapping cards of needles.
export function pine(tiers: number,boughs: number,fine: boolean){
  const L=new Leaves(),bark=[0x5a4231,0x6e5140,0x49352a].map(c=>new T.Color(c)),dark=new T.Color(0x24391f),fresh=new T.Color(0x56713a),c=new T.Color(),H=9,seg=fine?7:4;
  for(let j=0;j<=4;j++){const y=-.4+j/4*(H*.92),r=.21*(1-j/4.6);for(let i=0;i<seg;i++){const a=i/seg*6.283;L.v([Math.cos(a)*r,y,Math.sin(a)*r],[Math.cos(a),.1,Math.sin(a)],bark[(i+j)%3],lr(.7,1.1))}if(j)for(let i=0;i<seg;i++){const a=(j-1)*seg+i,b=(j-1)*seg+(i+1)%seg;L.I.push(a,a+seg,b,b,a+seg,b+seg)}}
  for(let t=0;t<tiers;t++){const q=t/(tiers-1),y=1.5+q*(H-1.75),reach=(1-q)**.82*2.25+.16;
    for(let b=0;b<boughs;b++){const a=(b+(t%2)*.5)/boughs*6.283+lr(-.16,.16),l=reach*lr(.82,1.12),ca=Math.cos(a),sa=Math.sin(a),drop=l*(.34-.30*q)+.05,w=fine?.13+.135*l:(.30+.24*l)*1.35,n=[ca*.55,.8,sa*.55];
      // spine of three points, cards to both sides that hang a little
      const P=(u: number,s: number,h=0)=>[ca*l*u-sa*w*s*(1-.55*u),y-drop*u*u-Math.abs(s)*.13*l*.5+h,sa*l*u+ca*w*s*(1-.55*u)],sh=lr(.72,1.1);
      const v=(p: number[],k: number,s: number,u: number)=>L.v(p,n,c.copy(dark).lerp(fresh,clamp(k+lr(-.12,.12))),s*sh,u*u*.7);
      if(fine){const m=6;let last: number[]=[];for(let i=0;i<=m;i++){const u=i/m,jag=i&1?1.45:.55,row=[v(P(u,-jag),.35+.5*u,.55+.35*u,u),v(P(u*.98,0,.10),.15+.45*u,.42+.5*u,u),v(P(u,jag),.35+.5*u,.55+.35*u,u)];if(last.length)for(const s of[0,1])L.I.push(last[s],row[s],last[s+1],last[s+1],row[s],row[s+1]);last=row}
        const e=v(P(1.13,0,-.02),.9,1,1);L.I.push(last[0],e,last[1],last[1],e,last[2])}
      else{const o=v(P(.05,0,.08),.15,.45,0),x=v(P(.62,-1),.55,.72,.6),z=v(P(.62,1),.55,.72,.6),e=v(P(1.05,0),.85,.95,1);L.I.push(o,x,e,o,e,z)}}}
  tip(L,[0,H-.55,0],[0,H+.25,0]);return L.geometry()}
const tip=(L: Leaves,a: number[],b: number[])=>{const c=new T.Color(0x4c6836),o=[0,1,2].map(i=>L.v([Math.cos(i*2.09)*.13,a[1],Math.sin(i*2.09)*.13],[Math.cos(i*2.09),.5,Math.sin(i*2.09)],c,.8,.5)),t=L.v(b,[0,1,0],c,1,.6);for(let i=0;i<3;i++)L.I.push(o[i],t,o[(i+1)%3])};

export function buildVillage(scene: T.Scene,contacts: {convoy:(x: number,z: number,yaw: number,ox?: boolean)=>void},part?: Part): Built{
  const out={cover:[],solid:[]} as unknown as Built,mat=skin('rock') as T.MeshStandardMaterial,{vast,near}=part?{} as Partial<ReturnType<typeof layGround>>:layGround(scene,mat,out);
  const loose=LIGHT?ground(true):mat,d=new T.Object3D(),S=STATION,drifts=new Drifts();S.y=height(S.x,S.z);
  const steep=(x: number,z: number)=>Math.hypot(height(x+.6,z)-height(x-.6,z),height(x,z+.6)-height(x,z-.6))/1.2;
  const inst=(g: T.BufferGeometry,m: T.Material,list: T.Matrix4[],size=120,cast=true)=>{
    if(m===loose&&LIGHT){const n=g.attributes.position.count;g.setAttribute('aOcc',new T.BufferAttribute(new Float32Array(n),1));g.setAttribute('aCl',new T.BufferAttribute(new Float32Array(n*3),3))}
    const patch=new Map<string,T.Matrix4[]>();for(const k of list){const e=k.elements,q=Math.floor(e[12]/size)+','+Math.floor(e[14]/size);(patch.get(q)||patch.set(q,[]).get(q)!).push(k)}
    for(const L of patch.values()){const q=new T.InstancedMesh(g,m,L.length);L.forEach((k,i)=>q.setMatrixAt(i,k));q.castShadow=cast;q.receiveShadow=!LIGHT;q.computeBoundingSphere();q.userData.scatter=true;q.userData.small=!!g.attributes.aW||list.length>1500;scene.add(q)}};
  const scatter=(n: number,f: (c: number)=>false | [x: number,z: number,s: number,sink?: number,flat?: number])=>{const a: T.Matrix4[]=[];for(let t=0;t<n*14&&a.length<n;t++){const p=f(a.length);if(!p)continue;const [x,z,s,sink=0,flat=0]=p;{const h=height(x,z);d.position.set(x,h+relief(x,z,h)-sink,z)}d.rotation.set(flat*lr(-.3,.3),lr(0,6.283),flat*lr(-.3,.3));d.scale.set(s*lr(.85,1.2),s*lr(.8,1.15),s*lr(.85,1.2));d.updateMatrix();a.push(d.matrix.clone())}return a};
  // What nothing may grow or lie on.
  // Small groups of firs in the field, besides those that stand where the desert has palms.
  const GROVES=[[-31,-101],[-28.4,-104.5],[35,-95],[38.5,-98],[1,-132],[5,-135.5],[-9.5,-137],[-45,-117],[-47.5,-113],[46,-111],[23,-124],[-20.5,-122],[52,-135]];
  const keep=[...GROVES.map(([x,z])=>[x,z,1.1]),...HOUSES.map(o=>[o.x,o.z,5]),...RUINS.map(([x,z])=>[x,z,3]),...PALMS.map(([x,z])=>[x,z,.9]),[-13,-75,3.4],[15,-74,3.4],[10,-91,3.4],[-27,-67,3.4],[27,-71,3.4],[-13,-98,3.4],[18,-101,3.4],[-11,-116,1.5],[18,-116,1.5],...PERCHES.map(p=>[p.x,p.z,6]),[-41,-76,8],[39.6,-60,4],[BRIDGE[0],BRIDGE[1],9],...[-5.4,5.5,16.4,27.4].map(x=>[x,-225,6]),...Object.values(ORIGINS).flatMap(([a,b])=>[[...a,9],[...b,7]]),...PILES.map(([x,z])=>[x,z,3]),
    ...Array.from({length:17},(_,i)=>[-92+i*9.2,-176-i*1.7,2.6]),...Array.from({length:17},(_,i)=>[-87.4+i*9.2,-179.6-i*1.7,3])];
  const yard=(x: number,z: number)=>Math.hypot((x-3)*.42,z+57)<9.6;
  const open=(x: number,z: number,r: number)=>!onLanes(x,z,r)&&goat(x,z)[0]>2+r&&toSegment(x,z,ORIGINS.east[1],GOAT[0].slice(0,2))>2.5+r&&!yard(x,z)&&keep.every(([a,b,q])=>(a-x)**2+(b-z)**2>(q+r)**2)&&free(x,z,r*.8);

  // ---------- houses and everything of timber ----------
  const still: [T.BufferGeometry,T.Matrix4][]=[],put: Put=(k,x,z,ry=0,dy=0)=>{still.push([LIGHT?simplify(k.done(),.07*COARSE):indexed(k.done()),new T.Matrix4().makeRotationY(ry).setPosition(x,height(x,z)+dy,z)])};
  const M=new Masonry(),stand: Stand=(x,z,ry=0,dy=0)=>M.m.makeRotationY(ry).setPosition(x,height(x,z)+dy,z);
  HOUSES.forEach((o,n)=>house(o,n,M,stand,put));
  {const k=new Timber();square(k,(x,z)=>height(S.x+x,S.z+z)-S.y,M);put(k,S.x,S.z)}
  OBST.push({x:S.x,z:S.z,r:8.4});
  farm(put,M,stand);apart(31,61721,()=>bridge(M));

  // ---------- cover in the field ----------
  // field walls half fallen down, a load of logs and broken carts
  RUINS.forEach(([x,z,t],n)=>{const ry=lr(-.35,.35),k=new Timber(),piece=(u: number,v: number,o: Partial<Solid>)=>{solid({x:x+u*Math.cos(ry)+v*Math.sin(ry),z:z+v*Math.cos(ry)-u*Math.sin(ry),...o,ry:ry+(o.ry||0)})};stand(x,z,ry);
    if(t<2){piece(0,0,{hx:2.05,hz:.42,top:1.35});for(let i=0;i<34;i++){const row=i/9|0,u=-1.75+(i%9)*.44+(row%2)*.2;if(row===3&&Math.abs(u)>1||u>1.95)continue;M.box(lr(.38,.56),.36,lr(.55,.78),{p:[u,.13+row*.33,lr(-.05,.05)],r:[lr(-.06,.06),lr(-.12,.12),lr(-.05,.05)],rough:.05,b:.07,tint:GREY[lr(0,5)|0]})}
      for(let i=0;i<8;i++){const u=lr(-2,2),v=lr(.80,1.35),w=lr(.25,.5);piece(u,v,{r:w*.6,top:.3});M.box(w,lr(.2,.34),lr(.25,.42),{p:[u,.08,v],r:[lr(-.4,.4),lr(0,3),lr(-.4,.4)],rough:.06,b:.07,tint:GREY[lr(0,5)|0]})}
      if(t===0){for(const [u,h] of[[-2.2,1.5],[2.25,1.2]])k.bar([u,-.3,.1],[u+lr(-.1,.1),h,.1],.07,wood(DARK),7);k.bar([-2.2,1.2,.1],[2.25,.9,.1],.045,wood(PALE),6);put(k,x,z,ry)}}
    else{piece(0,0,{hx:1.7,hz:.72,top:1.3});for(let j=0;j<4;j++)for(let i=0;i<4-j;i++)k.cyl(.19,.175,3.3+lr(-.2,.2),{p:[lr(-.1,.1),.17+j*.31,-.57+i*.38+j*.19],r:[0,0,1.5708],...wood([WOOD,DARK,PALE][(i+j+n)%3])},9);for(const u of[-1,1])for(const e of[-1,1])k.bar([u,-.3,e*.86],[u,.95,e*.80],.05,wood(DARK),6);put(k,x,z,ry)}
    out.cover.push(V(x,0,z));for(const o of[-1.3,0,1.3])COL.push({stone:t<2,x:x+Math.cos(ry)*o,z:z-Math.sin(ry)*o,r:.62,y0:height(x,z)-1,y1:height(x,z)+1.25});OBST.push({x,z,r:2.2})});
  for(const [x,z] of STONES){if(Math.hypot(x-BRIDGE[0],z-BRIDGE[1])<14||onLanes(x,z,.8))continue;solid({x,z,r:.5,rock:1,top:2.1});stand(x,z,lr(-.3,.3));M.box(.85,.4,.85,{p:[0,.12,0],tint:GREY[1]});M.drum(.30,.25,1.75,{p:[0,.3,0],rows:7,tint:GREY[2]})}
  // kerbs of the old road
  M.m.identity();for(const e of[-1,1])for(let z=-73;z>-300;){const l=lr(.55,1.15),x=4+22*Math.sin((z+62)*.017)+e*2.95,dx=.374*Math.cos((z+62)*.017);z-=l;if(lr()<.42||Math.abs(z-stream(x))<RIVER[1]||Math.abs(z-BRIDGE[1])<15)continue;M.box(.34,.5,l-.05,{p:[x+lr(-.06,.06),height(x,z)-lr(.13,.24),z+l/2],r:[lr(-.08,.08),Math.atan(dx)+lr(-.08,.08),lr(-.1,.1)],b:.05,rough:.05,tint:GREY[lr(0,5)|0],floor:height(x,z)-1.15})}
  // ---------- posts on the mountains, each behind a breastwork of fieldstones ----------
  for(const {x:X,z:Z,y:Y} of PERCHES){const front=Math.atan2(4-X,-(-108-Z));
   for(const [n,y,wide] of [[13,0,86],[10,.36,66]] as const)for(let i=0;i<n;i++){const a=front+(-wide+2*wide*i/(n-1))*Math.PI/180,u=Math.sin(a)*3.25,v=-Math.cos(a)*3.25;M.m.makeTranslation(X,Y,Z);M.box(lr(.62,.82),.42,lr(.40,.52),{p:[u,.13+y,v],r:[lr(-.07,.07),-a+lr(-.12,.12),lr(-.07,.07)],rough:.05,b:.08,tint:GREY[lr(0,5)|0]});COL.push({stone:true,x:X+u,z:Z+v,r:.34,y0:Y-.4+y,y1:Y+.32+y})}
   const k=new Timber(),f=front+2.6,u=Math.sin(f)*2.9,v=-Math.cos(f)*2.9;crate(k,.7,.46,.55,[u,.2,v],lr(0,3),1);k.bar([u+.6,-.3,v],[u+.62,2.6,v+.05],.04,wood(DARK),7);pennant(k,[u+.62,2.58,v+.05],{l:1.9,w:.5});put(k,X,Z);OBST.push({x:X,z:Z,r:9})}
  // ---------- the ledge ----------
  M.m.identity();for(let i=0;i<34;i++){const x=-11+i*.68,z=-14.2+Math.abs(x)*.12+lr(-.12,.12),y=height(x,z);for(let l=0;l<2;l++)M.box(lr(.62,.8),.33,lr(.42,.56),{p:[x+(l%2)*.3,y+.13+l*.31,z+lr(-.05,.05)],r:[lr(-.05,.05),lr(-.2,.2),lr(-.05,.05)],b:.05,rough:.045,chip:.35,tint:GREY[lr(0,5)|0]})}
  out.brazier=camp(skin,scene,height,6,-3,-.35);
  {const m=new T.Mesh(LIGHT?simplify(M.geometry(),(_x,_y,z: number)=>(z<-150?.4:.10)*COARSE):M.geometry(),skin('stone') as T.MeshStandardMaterial);m.castShadow=m.receiveShadow=true;if(LIGHT)split(scene,m,m.material);else tiles(scene,m,40)}

  // The gate fortress across the pass, in a mesh of its own, and the waterfall beside it.
  {const G=new Masonry();apart(47,0,()=>gatehouse(G));const m=new T.Mesh(G.geometry(),skin('stone') as T.MeshStandardMaterial);m.castShadow=false;m.receiveShadow=true;if(LIGHT)split(scene,m,m.material,150);else scene.add(m);
   const w=new T.Mesh(falls(),skin('fall'));w.renderOrder=2;scene.add(w)}

  // ---------- rocks, trees and grass ----------
  const rough=boulder(LIGHT?0:2,12),fine=boulder(LIGHT?1:5,20);
  const stones=scatter(620,c=>{const near=c<30,x=near?lr(-26,26):lr(-230,230),z=near?lr(-22,28):lr(-420,-42),y=height(x,z);if(near?y<11.5||Math.hypot(x,z-2)<15:onLane(x,z,7))return false;const s=near?lr(.25,.8):.28+lr()**4*3.4;if(!near&&(steep(x,z)>1.1||!open(x,z,s*1.25)))return false;if(s>.3)solid({x,z,r:s*1.25,rock:1,top:s*.75});return[x,z,s,s*.18,1]});
  // more of them on the bed and the banks of the stream
  const bank=scatter(520,()=>{const x=lr(-120,120),z=stream(x)+lr(-1.2,1.2)*RIVER[1],s=.10+lr()**3*.62;if(goat(x,z)[0]<1.4+s*1.2||s>.2&&!free(x,z,s*1.2)||onLanes(x,z,s)&&s>.2||s>.3&&keep.some(([a,b,q])=>(a-x)**2+(b-z)**2<(q+s)**2))return false;if(s>.32)solid({x,z,r:s*1.2,rock:1,top:s*.7});return[x,z,s,s*.25,1]});
  const span=(m: T.Matrix4)=>Math.hypot(m.elements[8],m.elements[9],m.elements[10]);
  inst(fine,loose,stones.filter(m=>span(m)>.8));inst(rough,loose,[...stones.filter(m=>span(m)<=.8),...bank]);
  const leaf=skin(LIGHT?'palm':'fir'),tree=(x: number,z: number,s: number,n: number)=>{solid({x,z,r:.34*s});OBST.push({x,z,r:.5});COL.push({x,z,r:.22*s,y0:height(x,z),y1:height(x,z)+7*s});d.position.set(x,height(x,z)-.1,z);d.rotation.set(0,n*2.4,0);d.scale.setScalar(s);d.updateMatrix();return d.matrix.clone()};
  // Without a graphics card the trees stay plain triangles.
  const tall=LIGHT?pine(7,6,false):heart(fir(20,13,4,true),.62),small=LIGHT?pine(5,5,false):(fir(13,9,2,false),conifer(8,12,9)),larch=LIGHT?tall:golden(tall);
  // Each of those in the field stands alone, so what is out of view costs nothing.
  [...PALMS,...GROVES].forEach(([x,z],n)=>{if(HOUSES.some(o=>Math.hypot(o.x-x,o.z-z)<5)||onLanes(x,z,1)||yard(x,z))return;inst(n%5===2?larch:tall,leaf,[tree(x,z,lr(.72,1.12),n)])});
  // Woods on the slopes, larches gone gold among the spruce. They stand thick at the foot and on the ledges, thin out upwards
  // and leave the ways in, the gate and the waterfall clear. From here on nothing is solid, so they draw from their own dice.
  {const R=dealer(9),some=mobile&&!SHARP?.5:1,wood=(n: number,f: ()=>false | [x: number,z: number,s: number])=>{const a: T.Matrix4[]=[];for(let t=0;t<n*12&&a.length<n;t++){const p=f();if(!p)continue;const [x,z,s]=p;d.position.set(x,surface(x,z)-.35*s,z);d.rotation.set(R(-.05,.05),R(0,6.283),R(-.05,.05));d.scale.set(s*R(.8,1.15),s*R(.9,1.3),s*R(.8,1.15));d.updateMatrix();a.push(d.matrix.clone())}return a};
   const slope=(x: number,z: number,y: number)=>Math.hypot(surface(x+1.4,z)-y,surface(x,z+1.4)-y)/1.4;
   const site=(x: number,z: number)=>{const thick=fbm(x*.021+3,z*.021,3);const sunny=x>58&&z>-215&&z<-60?.07:0;if(thick<.38-sunny||Math.abs(x)<48&&z>-250||Math.abs(x)<30&&z>-330||z<-318&&z>-375&&x>-30&&x<70||z>-60&&Math.abs(x)<56||goat(x,z)[0]<3.4||PILES.some(([a,b])=>Math.hypot(a-x,b-z)<9)||Math.hypot(x,z-4)<46||Math.abs(z-stream(x))<RIVER[1]+3||PERCHES.some(p=>Math.hypot(p.x-x,p.z-z)<19)||Math.hypot(x+60,z+332)<13)return false;
     const y=height(x,z);if(y<1.4||PERCHES.some(p=>{const u=x-p.x,v=z-p.z,l=Math.hypot(u,v),a=facing(p);return l<75&&y+10>p.y-.1*l&&-u*Math.sin(a)-v*Math.cos(a)>.15*l}))return false; // none stands in the view of a post
     const top=y+relief(x,z,y);if(top>66+44*noise(x*.02,z*.02+3)||thick<.37-sunny+.0016*top)return false;const k=slope(x,z,top);return k<1.25&&!onLanes(x,z,6)&&thick>.37-sunny+.0016*top+.12*Math.max(0,k-.8)};
   // The way each tree is seen decides how much of it is built: close to the field, or across the valley.
   const all=wood(LIGHT?520:4900*some,()=>{const x=R(-290,290),z=R(-500,40);return site(x,z)&&[x,z,R(.55,1.05)+.55*R()**3]}),near: T.Matrix4[]=[],far: T.Matrix4[]=[],gold: T.Matrix4[]=[],late: T.Matrix4[]=[];
   for(const m of all){const x=m.elements[12],z=m.elements[14],by=!LIGHT&&Math.abs(x)<100&&z>-215&&z<-55;(noise(x*.03+40,z*.03)*.7+R()*.45>.61?by?late:gold:by?near:far).push(m)}
   if(LIGHT)inst(small,leaf,all,150);
   else{inst(small,leaf,near,200);inst(conifer(12,11,9,true),leaf,late,200);inst(conifer(3,8,7),leaf,far,200);inst(conifer(5,7,7,true),leaf,gold,200);
    // dead trunks among them, some fallen, and stumps by the village
    const bare=wood(110,()=>{const x=R(-150,150),z=R(-300,-50);return site(x,z)&&[x,z,R(.6,1)]});bare.forEach((m,i)=>{if(i%3===0)m.multiply(new T.Matrix4().makeRotationZ(1.45).setPosition(0,.5,0))});inst(snag(4,7.5,16),leaf,bare,200);
    inst(snag(6,.62,0),leaf,wood(46,()=>{const x=R(-62,62),z=R(-150,-48);return !yard(x,z)&&open(x,z,.6)&&fbm(x*.05,z*.05,2)>.5&&height(x,z)<9&&[x,z,R(.7,1.25)]}),200)}
   // flowers in drifts over the meadow, and tall grass where nobody mows
   const meadow=(x: number,z: number,off: number)=>{const y=height(x,z);return y>.5&&y<20&&!onLane(x,z,3.8)&&!yard(x,z)&&goat(x,z)[0]>1.5&&steep(x,z)<.8&&fbm(x*.05+off,z*.05+off,2)>.53};
   [[0xf3efe4,0xe9e2f2],[0xe8b92e,0xf0cf50],[0x5a55b8,0x7a5cc0,0xb06ac0]].forEach((c,i)=>{inst(posy(20+i,c,.40+.07*i),skin('tussock'),wood(LIGHT?70:850*some,()=>{const x=R(-80,80),z=R(-172,-44);return meadow(x,z,i*13)&&fbm(x*.21+i*5,z*.21,2)>.5&&[x,z,R(.7,1.35)]}),160,false);
    if(!LIGHT)inst(posy(30+i,c,.20+.04*i,true),skin('tussock'),wood(80,()=>{const x=R(-24,24),z=R(-24,22);return height(x,z)>11.5&&Math.hypot(x,z)>3.5&&fbm(x*.16+i*7,z*.16,2)>.5&&[x,z,R(.7,1.2)]}),160,false)});
   if(!LIGHT)for(let k=0;k<2;k++)inst(clump(k*3),skin('fir'),wood(3800*some,()=>{const x=R(-95,95),z=R(-186,-44);return meadow(x,z,30+k*9)&&fbm(x*.17+k*5,z*.17,2)>.46&&!onLanes(x,z,1.5)&&PERCHES.every(p=>Math.hypot(p.x-x,p.z-z)>8)&&[x,z,.42+.6*R()**1.6]}),120,false)}
  const grass=skin('tussock'),seeds=Array.from({length:104},()=>lr()),blade=(c: number,most: number): false | [number,number,number,number]=>{const near=c<most*.03,x=near?lr(-26,26):lr(-105,105),z=near?lr(-24,30):lr(-245,-44),y=height(x,z);if(near&&(y<11.5||Math.hypot(x,z)<5)||!near&&(y<.35||fbm(x*.045,z*.045,2)*.7+fbm(x*.31,z*.31,2)*.3<.46||onLane(x,z,3.6)||yard(x,z)||goat(x,z)[0]<1.6||steep(x,z)>.9))return false;return[x,z,near?lr(.25,.45):lr(.22,.52),.02]};
  if(LIGHT)inst(tussock(seeds,0x4f6a2c,0x9aa04c),grass,scatter(700,c=>blade(c,700)));
  else for(let k=0;k<4;k++)inst(clump(k),skin('fir'),scatter(5200,c=>blade(c,5200)),60,false);
  inst(shrub(),grass,scatter(LIGHT?90:360,()=>{const x=lr(-120,120),z=lr(-260,-44),y=height(x,z);if(y<.3||fbm(x*.03+9,z*.03,2)<.5||!open(x,z,.4)||steep(x,z)>1)return false;return[x,z,lr(.6,1.9),.03]}));

  {const heaps=drifts.geometry();if(!near)part!.heaps!(heaps);else{const bare=near.geometry;if(LIGHT)for(const g of[heaps,bare])g.setAttribute('aCl',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));near.geometry=mergeGeometries([bare,heaps]);bare.dispose()}}
  if(vast&&near){out.ground=[vast,near];near.userData.dry=true;if(!LIGHT){tiles(scene,vast,70);tiles(scene,near,24,true)}out.water=pools(scene,height)}else{mark(scene,'ground');mark(scene,'water')}
  settle();
  scene.add(joinStill(still));
  for(const o of HOUSES)contacts.convoy(o.x,o.z,o.ry);
  // The convoy's worker has nothing to do here, and both sides say so with the same empty list.
  if(part)part.dealt!(...[] as unknown as [number,number]);
  // Fresh guards and tower crews come out of this door.
  {const o=HOUSES.find(q=>q.kind==='crew')!,[x,z]=doorstep(o,-1.2);out.mine=V(x,height(x,z),z)}
  const c=Math.cos(-.35),s=Math.sin(-.35);
  out.solid=[[-3,0,.1],[3,0,.1],[-3,4,.1],[3,4,.1],[3.9,.2,.45],[1.4,3,.5],[2.1,3,.45],[-2.2,3,.5],[-1.6,3,.5],[-1,3,.5],[2.72,2.05,.42]].map(([u,v,r])=>({x:6+u*c+v*s,z:-3+v*c-u*s,r}));
  out.solid.push(...SOLIDS.filter(o=>o.rock&&Math.hypot(o.x,o.z-2)<22));
  return out}
