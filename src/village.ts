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
import {ROOTED,bridge,conifer,dealer,falls,gatehouse,golden,heart,posy,relief,snag,surface} from './gates.ts';
import {BRIDGE,GOAT,HOUSES,PERCHES,PILES,RIVER,at,doorstep,facing,goat,stream} from './place.ts';
import {COL,Drifts,Leaves,Masonry,OBST,PALMS,RUINS,STATION,STONES,apart,boulder,height,joinStill,layGround,lr,mark,onLane,shrub,skin,tiles,tussock,uncounted} from './world.ts';
import type {Built,Part} from './world.ts';
import type {House} from './place.ts';
import type {Solid} from './types.ts';

// Meadow, earth, grey limestone and snow, laid over the desert's own ground just before it is lit. Turf, rock and
// pebbles are photographs (see scans.ts), each read at two sizes so that no pattern repeats in view.
export const FIELD=`vec3 crackA=vec3(.5),crackB=vec3(.5);float lay=0.;bool alongZ=false;
 {float high=vW.y+(a.r-.5)*30.+(b.r-.5)*12.,lum=dot(col,vec3(.34));
  float stony=clamp(max(wall,scree),0.,1.);
  if(stony>.01){
   // Steep rock is read from the side, a slope that lies back from above, and both share the direction along the wall, so
   // the photograph is never drawn out.
   lay=(1.-vI)*(1.-sk)*smoothstep(.40,.62,gn.y+(b.r-.5)*.12);alongZ=abs(gn.x)>abs(gn.z);vec2 q=wu*mix(.055,.42,vI),top=vec2(wu.x,(alongZ?p.x:p.y)+vW.y*.35);
   crackA=mix(texture2D(gC,q).rgb,texture2D(gC,top*.055).rgb,lay);crackB=mix(texture2D(gC,wu.yx*.013+.3).rgb,texture2D(gC,top*.013+.3).rgb,lay);
   float fine=mix(texture2D(gC,wu*.31).r,texture2D(gC,top*.31).r,lay),body=crackA.r*.62+crackB.r*.55+(fine-.55)*.5*smoothstep(70.,14.,vd);
   vec3 stone=mix(vec3(.26,.28,.31),vec3(.59,.555,.49),smoothstep(.25,.95,body))*(.38+1.02*body);
   // Beds of uneven thickness, some pale and proud, some dark and recessed. Faults have shifted them against each other, and
   // most of the face has weathered until none of it shows.
   float blk=wu.x*.023+(a.g-.5)*.3+(a.r-.5)*1.6,slip=fract(sin(floor(blk)*91.7)*437.58),edge=min(fract(blk),1.-fract(blk));
   float ht=vW.y+.05*p.x-.06*p.y+slip*31.+(a.r-.5)*5.+(b.r-.5)*2.2+(crackA.r-.5)*1.6,bd=texture2D(tN,vec2(ht*.0083,.13)).r,thin=texture2D(tN,vec2(ht*.039,.71)).r;
   vec4 worn=texture2D(tN,vec2(wu.x*.0115+slip*.3,vW.y*.0135+.2));float bare=smoothstep(.47,.60,worn.r+(crackB.r-.5)*.25)*(1.-.6*lay)*(1.-vI);
   stone*=1.+bare*(.30*smoothstep(.53,.57,bd)-.34*smoothstep(.455,.42,bd));stone*=1.-.40*bare*smoothstep(.43,.38,thin)*(1.-smoothstep(200.,460.,vd));
   // joints that run down the face, open here and closed there, and the crushed rock along a fault
   float jt=texture2D(tN,vec2(wu.x*.0145+b.r*.012+slip,vW.y*.0021)).r,open1=smoothstep(.40,.58,texture2D(tN,vec2(wu.x*.031,vW.y*.016+.6)).r),wide=.0045+vd*.000035;
   stone*=1.-.62*(1.-lay)*(1.-vI)*open1*max(smoothstep(wide*2.4,wide*.5,abs(jt-.5)),smoothstep(.030,.004,edge));
   // water: rust and black where it seeps, a bloom of lime beside it
   float seep=texture2D(tN,vec2(wu.x*.021+b.r*.05,vW.y*.0035)).r*.6+texture2D(tN,vec2(wu.x*.083+a.r*.1,vW.y*.011+.5)).r*.4,side_=(1.-vI)*(1.-.92*lay);
   stone=mix(stone,stone*vec3(1.10,.86,.66),smoothstep(.49,.55,seep)*.55*side_);stone*=mix(1.,.42+.25*c.r,smoothstep(.545,.64,seep)*side_);stone=mix(stone,vec3(.66,.63,.57)*(.45+.75*body),smoothstep(.445,.36,seep)*.45*side_);
   // lichen: ochre and grey green, in blotches where the rock has stood longest
   float lich=smoothstep(.52,.64,b.g*.10+b.r*.45+c.r*.45+(worn.g-.8)*.1);stone=mix(stone,mix(vec3(.30,.33,.25),vec3(.46,.36,.15),smoothstep(.5,.62,a.r+(c.a-.5)*.2))*(.35+1.05*body),lich*.42*(1.-bare*.6));
   stone*=(1.-.40*clamp(vCl.y,0.,1.)*sk)*(.86+.28*a.r);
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
  // At your feet a finer copy of the photograph gives the turf its single blades.
  if(vd<22.)t1*=mix(1.,clamp(.10+2.9*dot(texture2D(gT,p.yx*1.13+.4).rgb,vec3(.34)),.45,1.9),smoothstep(22.,6.,vd));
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
// The same for the Gates, whose slopes that lie back are read from above.
export const LAID='wn=((crackA.gb-.5)*2.6+(crackB.gb-.5)*2.2)*wall*(1.-lay)*(1.-snowy*.8);{float k=max(wall,scree);vec2 e=((crackA.gb-.5)*1.1+(crackB.gb-.5)*.7)*lay*k*k;dn+=alongZ?e.yx:e;}dn*=1.-snowy*.93;';
// Light on the rock. The west wall stands with its back to the sun: the bright side of the valley and the meadow shine back at
// it, here and there the sun comes through a gap in its crest and lights a ledge, and thin sheets of mist hang along its foot.
export const GLOW=`{float west=smoothstep(-28.,-78.,p.x),face=clamp(.30+gn.x*.75+gn.z*.30,0.,1.);
 vec2 along=p-sun.xz/sun.y*vW.y;float gap=smoothstep(.49,.54,texture2D(tN,along*.0052+.31).r)*smoothstep(30.,75.,vW.y)*west;lit=max(lit,gap*.9);
 reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(.36,.275,.18)*face*(.35+.65*smoothstep(150.,15.,vW.y))+vec3(.16,.19,.23)*max(gn.y,0.)+vec3(1.05,.72,.42)*gap*smoothstep(.15,.75,gn.y))*west*(1.-vI);
 float hh=vW.y+(texture2D(tN,p*.0031+vec2(driftTime*.0006,0.)).r-.5)*46.,sheet=smoothstep(8.,24.,hh)*smoothstep(52.,28.,hh)*.26+smoothstep(66.,82.,hh)*smoothstep(118.,88.,hh)*.24;
 sheet*=smoothstep(120.,300.,vd)*(1.-vI);reflectedLight.directDiffuse*=1.-sheet;reflectedLight.indirectDiffuse*=1.-sheet;totalEmissiveRadiance+=vec3(.50,.53,.58)*sheet;}
`;

export {house};
export const GREY=[0xb9b2a4,0xa7a196,0xc6bfae,0x989287,0xb0a48f].map(c=>new T.Color(c));
const WOOD=0x6b482d,DARK=0x4a3222,PALE=0x86603d,LIMEWASH=[0xd9cbb0,0xcfb994,0xdcd2bf,0xc9ae88];
const wood=(c: number,o={})=>({c,m:0,ro:.9,w:.16,...o});
const flat=(c: number,o={})=>({c,m:0,ro:.95,w:.02,...o});
type Put=(k: Timber,x: number,z: number,ry?: number,dy?: number)=>void;
type Stand=(x: number,z: number,ry?: number,dy?: number)=>unknown;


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
  const rough=boulder(LIGHT?0:2,12),fine=boulder(LIGHT?1:5,20);let pebble=rough;if(!LIGHT)uncounted(()=>{pebble=boulder(1,9)});
  const stones=scatter(620,c=>{const near=c<30,x=near?lr(-26,26):lr(-230,230),z=near?lr(-22,28):lr(-420,-42),y=height(x,z);if(near?y<11.5||Math.hypot(x,z-2)<15:onLane(x,z,7))return false;const s=near?lr(.25,.8):.28+lr()**4*3.4;if(!near&&(steep(x,z)>1.1||!open(x,z,s*1.25)))return false;if(s>.3)solid({x,z,r:s*1.25,rock:1,top:s*.75});return[x,z,s,s*.18,1]});
  // more of them on the bed and the banks of the stream
  const bank=scatter(520,()=>{const x=lr(-120,120),z=stream(x)+lr(-1.2,1.2)*RIVER[1],s=.10+lr()**3*.62;if(goat(x,z)[0]<1.4+s*1.2||s>.2&&!free(x,z,s*1.2)||onLanes(x,z,s)&&s>.2||s>.3&&keep.some(([a,b,q])=>(a-x)**2+(b-z)**2<(q+s)**2))return false;if(s>.32)solid({x,z,r:s*1.2,rock:1,top:s*.7});return[x,z,s,s*.25,1]});
  // The rock that is drawn can be steeper than the ground they were dealt on, and there none may hang.
  const lies=(m: T.Matrix4)=>{const x=m.elements[12],z=m.elements[14],h=height(x,z),y=h+relief(x,z,h);return Math.abs(y-h)<.5||Math.hypot(surface(x+1.5,z)-y,surface(x,z+1.5)-y)<1.3};
  const span=(m: T.Matrix4)=>Math.hypot(m.elements[8],m.elements[9],m.elements[10]);
  inst(fine,loose,stones.filter(m=>span(m)>.8&&lies(m)));// pebbles are smaller than their shadow could show
  const lesser=[...stones.filter(m=>span(m)<=.8&&lies(m)),...bank];if(LIGHT)inst(rough,loose,lesser);else{inst(rough,loose,lesser.filter(m=>span(m)>.42));inst(pebble,loose,lesser.filter(m=>span(m)<=.42),160,false)}
  const leaf=skin(LIGHT?'palm':'fir'),tree=(x: number,z: number,s: number,n: number)=>{solid({x,z,r:.34*s});OBST.push({x,z,r:.5});COL.push({x,z,r:.22*s,y0:height(x,z),y1:height(x,z)+7*s});d.position.set(x,height(x,z)-.1,z);d.rotation.set(0,n*2.4,0);d.scale.setScalar(s);d.updateMatrix();return d.matrix.clone()};
  // Without a graphics card the trees stay plain triangles.
  const tall=LIGHT?pine(7,6,false):heart(fir(20,13,4,true),.62),small=LIGHT?pine(5,5,false):(fir(13,9,2,false),conifer(8,12,9)),larch=LIGHT?tall:golden(tall);
  // Each of those in the field stands alone, so what is out of view costs nothing.
  [...PALMS,...GROVES].forEach(([x,z],n)=>{if(HOUSES.some(o=>Math.hypot(o.x-x,o.z-z)<5)||onLanes(x,z,1)||yard(x,z))return;inst(n%5===2?larch:tall,leaf,[tree(x,z,lr(.72,1.12),n)])});
  // Woods on the slopes, larches gone gold among the spruce. They stand thick at the foot and on the ledges, thin out upwards
  // and leave the ways in, the gate and the waterfall clear. From here on nothing is solid, so they draw from their own dice.
  {const R=dealer(9),some=mobile&&!SHARP?.5:1,wood=(n: number,f: ()=>false | [x: number,z: number,s: number])=>{const a: T.Matrix4[]=[];for(let t=0;t<n*12&&a.length<n;t++){const p=f();if(!p)continue;const [x,z,s]=p;d.position.set(x,surface(x,z)-.35*s,z);d.rotation.set(R(-.05,.05),R(0,6.283),R(-.05,.05));d.scale.set(s*R(.8,1.15),s*R(.9,1.3),s*R(.8,1.15));d.updateMatrix();a.push(d.matrix.clone())}return a};
   const slope=(x: number,z: number,y: number)=>Math.hypot(surface(x+1.4,z)-y,surface(x,z+1.4)-y)/1.4;
   // The cheap questions come first, and the shape of the rock last.
   const site=(x: number,z: number)=>{if(Math.abs(x)<48&&z>-250||Math.abs(x)<30&&z>-330||z<-318&&z>-375&&x>-30&&x<70||z>-60&&Math.abs(x)<56||Math.hypot(x,z-4)<46||Math.abs(z-stream(x))<RIVER[1]+3||Math.hypot(x+60,z+332)<13||PILES.some(([a,b])=>Math.hypot(a-x,b-z)<9)||PERCHES.some(p=>Math.hypot(p.x-x,p.z-z)<19)||x>40&&x<90&&z>-222&&goat(x,z)[0]<3.4)return false;
     const thick=fbm(x*.021+3,z*.021,3),sunny=x>58&&z>-215&&z<-60?.07:0;if(thick<.38-sunny)return false;
     const y=height(x,z);if(y<1.4||PERCHES.some(p=>{const u=x-p.x,v=z-p.z,l=Math.hypot(u,v),a=facing(p);return l<75&&y+10>p.y-.1*l&&-u*Math.sin(a)-v*Math.cos(a)>.15*l}))return false; // none stands in the view of a post
     const top=y+relief(x,z,y);if(top>66+44*noise(x*.02,z*.02+3)||thick<.37-sunny+.0016*top)return false;const k=slope(x,z,top);return k<1.25&&!onLanes(x,z,6)&&thick>.37-sunny+.0016*top+.12*Math.max(0,k-.8)};
   // Trees seed themselves around older ones, so they stand in groups, tallest in the middle, with clearings between.
   const all: T.Matrix4[]=[],near: T.Matrix4[]=[],far: T.Matrix4[][]=[[],[],[]],gold: T.Matrix4[]=[],late: T.Matrix4[]=[],most=LIGHT?520:4600*some;
   for(let t=0;t<16000&&all.length<most;t++){const X=R(-290,290),Z=R(-500,40);if(!site(X,Z))continue;const n=1+R()**1.7*11|0,wide=1.6+n*.62,old=R(.72,1.12)+.5*R()**3,amber=noise(X*.03+40,Z*.03)*.7+R()*.5+(Math.abs(X)>105?.03:0)>.69,kind=(noise(X*.017,Z*.017+9)*2.4+R(-.3,.9))%3|0;
     for(let i=0;i<n;i++){const a=i*2.4+R(-.5,.5),q=i?Math.sqrt(i/n)*R(.8,1.15):0,x=X+Math.cos(a)*q*wide,z=Z+Math.sin(a)*q*wide;if(i&&!site(x,z))continue;const s=old*(1-.5*q)*R(.8,1.1);
       d.position.set(x,surface(x,z)-.35*s,z);d.rotation.set(R(-.05,.05),R(0,6.283),R(-.05,.05));d.scale.set(s*R(.85,1.15),s*R(.9,1.3),s*R(.85,1.15));d.updateMatrix();const m=d.matrix.clone();all.push(m);
       // The way each tree is seen decides how much of it is built: close to the field, or across the valley.
       const by=!LIGHT&&Math.abs(x)<100&&z>-215&&z<-55;(amber!==R()<.06?by?late:gold:by?near:far[R()<.75?kind:R(0,3)|0]).push(m)}}
   if(LIGHT)inst(small,leaf,all,150);
   else{for(const [x,y,z] of ROOTED){d.position.set(x,y,z);d.rotation.set(R(-.1,.1),R(0,6.283),R(-.1,.1));d.scale.setScalar(R(.28,.62));d.updateMatrix();(R()<.3?gold:far[0]).push(d.matrix.clone())}
    // A young spire, an old spruce with a heavy skirt, and one that wind and snow have thinned.
    inst(small,leaf,near.filter((_,i)=>i%5<3),200);inst(conifer(15,11,8,false,{wide:2.3,sag:.7,gaps:.12,bare:.9}),leaf,near.filter((_,i)=>i%5>2),200);inst(conifer(12,11,9,true),leaf,late,200);
    [conifer(3,9,5,false,{wide:1.6,sag:.75,full:1.8}),conifer(23,8,6,false,{wide:2.6,sag:.62,full:1.7}),conifer(31,8,6,false,{wide:2.15,sag:1.0,gaps:.14,bare:.7,full:1.8})].forEach((g,i)=>inst(g,leaf,far[i],300));inst(conifer(5,8,6,true,{gaps:.08,full:1.6}),leaf,gold,300);
    // dead trunks among them, some fallen, and stumps by the village
    const bare=wood(110,()=>{const x=R(-150,150),z=R(-300,-50);return site(x,z)&&[x,z,R(.6,1)]});bare.forEach((m,i)=>{if(i%3===0)m.multiply(new T.Matrix4().makeRotationZ(1.45).setPosition(0,.5,0))});inst(snag(4,7.5,16),leaf,bare,200);
    inst(snag(6,.62,0),leaf,wood(46,()=>{const x=R(-62,62),z=R(-150,-48);return !yard(x,z)&&open(x,z,.6)&&fbm(x*.05,z*.05,2)>.5&&height(x,z)<9&&[x,z,R(.7,1.25)]}),200)}
   // flowers in drifts over the meadow, and tall grass where nobody mows
   const meadow=(x: number,z: number,off: number)=>{if(fbm(x*.05+off,z*.05+off,2)<=.53||yard(x,z))return false;const y=height(x,z);return y>.5&&y<20&&!onLane(x,z,3.8)&&goat(x,z)[0]>1.5&&steep(x,z)<.8};
   [[0xf3efe4,0xe9e2f2],[0xe8b92e,0xf0cf50],[0x5a55b8,0x7a5cc0,0xb06ac0]].forEach((c,i)=>{inst(posy(20+i,c,.40+.07*i),skin('tussock'),wood(LIGHT?70:850*some,()=>{const x=R(-80,80),z=R(-172,-44);return fbm(x*.21+i*5,z*.21,2)>.5&&meadow(x,z,i*13)&&[x,z,R(.7,1.35)]}),160,false);
    if(!LIGHT)inst(posy(30+i,c,.20+.04*i,true),skin('tussock'),wood(80,()=>{const x=R(-24,24),z=R(-24,22);return height(x,z)>11.5&&Math.hypot(x,z)>3.5&&fbm(x*.16+i*7,z*.16,2)>.5&&[x,z,R(.7,1.2)]}),160,false)});
   // The turf at the player's feet and on the brow before the breastwork: short blades close together, longer in tufts, so
   // that the photograph below only fills the gaps.
   if(!LIGHT)for(let k=0;k<2;k++)inst(clump(k*2+1),skin('fir'),wood(4600*some,()=>{const in_=R()<.22,x=in_?R(-13,13):R(-1,1)*(10+14*R()),z=in_?R(-13,3):-14.6-7*R()**1.25;return Math.hypot(x,z)>1.6&&height(x,z)>10&&fbm(x*.23+k*3,z*.23,2)*.7+R()*.4>.44&&[x,z,.10+.08*R()+.14*R()**7]}),160,false);
   if(!LIGHT)for(let k=0;k<2;k++)inst(clump(k*3),skin('fir'),wood(3800*some,()=>{const x=R(-95,95),z=R(-186,-44);return fbm(x*.17+k*5,z*.17,2)>.46&&meadow(x,z,30+k*9)&&!onLanes(x,z,1.5)&&PERCHES.every(p=>Math.hypot(p.x-x,p.z-z)>8)&&[x,z,.42+.6*R()**1.6]}),120,false)}
  const grass=skin('tussock'),seeds=Array.from({length:104},()=>lr()),blade=(c: number,most: number): false | [number,number,number,number]=>{const near=c<most*.03,x=near?lr(-26,26):lr(-105,105),z=near?lr(-24,30):lr(-245,-44),y=near||fbm(x*.045,z*.045,2)*.7+fbm(x*.31,z*.31,2)*.3>=.46?height(x,z):-1;if(near&&(y<11.5||Math.hypot(x,z)<5)||!near&&(y<.35||yard(x,z)||onLane(x,z,3.6)||goat(x,z)[0]<1.6||steep(x,z)>.9))return false;return[x,z,near?lr(.25,.45):lr(.22,.52),.02]};
  if(LIGHT)inst(tussock(seeds,0x4f6a2c,0x9aa04c),grass,scatter(700,c=>blade(c,700)));
  else for(let k=0;k<4;k++)inst(clump(k),skin('fir'),scatter(5200,c=>blade(c,5200)),60,false);
  inst(shrub(),grass,scatter(LIGHT?90:360,()=>{const x=lr(-120,120),z=lr(-260,-44),y=height(x,z);if(y<.3||fbm(x*.03+9,z*.03,2)<.5||!open(x,z,.4)||steep(x,z)>1)return false;return[x,z,lr(.6,1.9),.03]}),120,LIGHT);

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
