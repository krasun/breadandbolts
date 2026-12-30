// The western side of the arena looks out over open sea. The far slopes and the
// water only fill a narrow band of the screen, so they need no reflection pass.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BAYS,COLUMNS,oval} from './arena.ts';
import {grown} from './coast.ts';
import {SKY,U,V,fbm,noise,sstep} from './core.ts';
import {bush} from './foliage.ts';
import {FILM,LIGHT} from './light.ts';
import {Timber,sheet} from './wagons.ts';
import {indexed} from './weld.ts';
import {lr,skin,tussock} from './world.ts';

const level=-5;
function backdrop(body:string){
  return new T.ShaderMaterial({
    uniforms:{sun:U.sun,tM:U.tM,tN:U.tN,time:U.time,fogD:U.fogD},
    vertexShader:`varying vec3 w,n;
    void main(){w=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying vec3 w,n;uniform vec3 sun;uniform float time,fogD;uniform sampler2D tM,tN;
    ${SKY}${LIGHT?FILM:''}
    void main(){
      vec3 e=w-cameraPosition;float d=length(e);e/=d;
      vec2 p=w.xz;vec3 c;
      ${body}
      vec4 haze=air(e,d,fogD*.89,sun);
      c=mix(c,haze.rgb*vec3(.84,.96,1.1),haze.a);
      gl_FragColor=vec4(${LIGHT?'film(c)':'c'},1.);
    }`
  });
}
// Two crossing trains of short waves. Only the sides of the waves facing the
// viewer are seen at this distance, and the far ones reflect a higher, bluer sky.
export function adriatic(){
  return backdrop(`
    vec2 wind=vec2(.86,.51),a=vec2(dot(p,wind),dot(p,vec2(-.51,.86)));
    // At grazing angles automatic mipmaps would flatten the waves. Sample
    // the large crests explicitly, then fade them into the distant horizon.
    vec2 q=a*vec2(.054,.023)-time*vec2(.017,.002);
    float gust=textureLod(tN,a*.015-vec2(time*.007,0.),4.).r;
    vec2 ripple=textureLod(tN,q*vec2(1.27,1.)+.1,3.).ra-.5;
    vec2 crest=textureLod(tN,q*.45+time*.003,3.).ra-.5;
    float swell=cos(a.x*1.73-a.y*.28+21.*gust+5.*ripple.x-2.7*time)*.045;
    vec2 r=((ripple*vec2(.52,.26)+crest*vec2(.47,.26))*(.38+.82*gust)+wind*swell);
    r=r*(1.-smoothstep(115.,290.,d))-e.xz*(.05+.06*smoothstep(70.,200.,d));
    vec3 normal=normalize(vec3(r.x,1.,r.y)),up=reflect(e,normal);
    float see=max(.02,-dot(normal,e));
    float glare=pow(max(dot(up,sun),0.),410.)*10.;
    float shimmer=pow(max(dot(normalize(sun.xz),normalize(e.xz)),0.),29.)*smoothstep(.093,.20,-dot(r,wind));
    vec3 reflected=skyBase(vec3(up.x,abs(up.y),up.z),sun);
    float shoal=1.-smoothstep(65.,154.,length(p)+gust*26.);
    vec3 brine=mix(vec3(.005,.061,.102),vec3(.008,.24,.28),shoal);
    c=brine*(.83+.45*gust)+reflected*(.023+.27*pow(1.-see,5.));
    c+=vec3(1.,.90,.68)*(glare+shimmer*.82);
  `);
}
// Pale, jointed limestone exposed in bands where the slopes are too steep for
// the dark Mediterranean scrub. Wet feet and the foam line meet the sea.
export function limestone(){
  return backdrop(`
    // Break the rock into slanted facets along the bedding and deeper vertical cracks.
    vec3 slope=normalize(n);
    float bed=w.y+5.,strike=dot(p,vec2(.086,-.032));
    vec2 face=vec2(dot(p,vec2(.73,.61)),w.y);
    float cover=texture2D(tN,p*.026).r;
    vec4 chips=texture2D(tN,(face+p*.14)*vec2(.083,.032));
    vec2 fractures=textureLod(tM,face*vec2(.019,.012),1.7).xy-.5;
    slope=normalize(slope+vec3(1.26*fractures.x,.93*fractures.y,1.26*fractures.y));
    float fault=texture2D(tN,face*vec2(.103,.019)).r;
    float grain=texture2D(tN,p*.24+face*.095).r;
    float layer=fract((bed+strike+fault*.9+chips.r*.64)*.54);
    float split=(1.-smoothstep(.04,.29,layer))*(.42+.79*fault);
    float trees=smoothstep(.42,.83,slope.y+.81*(cover-.53)+.58*(grain-.52))*smoothstep(1.,4.,bed);
    vec3 rock=mix(vec3(.34,.285,.22),vec3(.77,.72,.61),fault);
    rock*=.39+.71*chips.r+.26*grain-.18*split+.19*chips.g;
    vec3 leaves=mix(vec3(.012,.029,.032),vec3(.12,.135,.055),cover)*(.37+1.13*grain);
    c=mix(rock,leaves,trees);
    // Blue sky reaches the shallow shelves on the face turned away from the sun.
    vec3 bounce=vec3(.22,.265,.34)*(.43+max(0.,dot(slope,vec3(.76,.58,-.29))));
    c*=bounce+vec3(1.12,1.,.78)*max(0.,dot(slope,sun));
    c*=.67+.65*fault;
    c*=mix(.51,1.,smoothstep(.08,2.7,bed));
    c+=vec3(.55,.62,.6)*(1.-smoothstep(.02,.36,bed+grain*.25));
  `);
}

type Grove=number[][];
// A stack is lofted in rings rather than lifted from a height map. This lets
// waves undercut the foot, and beds project beyond the face below. Vertical
// joints run from one course to the next and leave shaded clefts between them.
function stack(x:number,z:number,rx:number,rz:number,h:number){
  return sheet((u,v)=>{
    const a=2*Math.PI*u,c=Math.cos(a),s=Math.sin(a);
    const i=x*.19+c,j=z*.13+s;
    const split=fbm(i*4.5,j*4.5,3);
    const edge=fbm(i*1.4,j*1.4,3);
    const chip=noise(i*10+v*7,j*10+v*8);
    const beds=1+.038*Math.sin(41*v+2*c)+.048*Math.sin(35*v-5*s);
    const joint=.76+.54*(edge-.5)+.83*(split-.5)+.16*(chip-.5);
    const r=joint*beds*(1.27-.55*v+.22*sstep(.33,0,v)-.19*sstep(.13,.04,v))*(1-sstep(.8,1,v));
    const cap=sstep(.77,1,v),ridge=.90+.45*(edge-.5)+.22*(split-.5)+.08*(chip-.5);
    const y=level-2+v*h*(ridge*(1-cap)+.86*cap);
    return [x+rx*(c*r+.40*v),y,z+rz*(s*r+.22*v)];
  },58,19,true);
}
// Each headland has its own asymmetric ridgeline. Higher powers leave a skirt
// of low vertical cliffs and a flatter top. The narrow stacks stand clear of land.
function headlands(scene:T.Scene){
  const ridges=[
    [39,-392,297,112,39,1.8],[405,-28,206,367,62,2.1],[-46,394,246,158,48,2.1],
    [142,-73,55,124,39,3.2],[182,79,94,94,32,3.8],[42,-207,127,52,24,3],
    [42,190,132,47,24,3.2],[-207,148,67,88,31,3.8],[-219,-113,66,63,22,3.2],
    [-115,-178,22,25,22,3.4],[-87,-130,12,14,32,4.3],[-85,-117,7,7,26,4.4],
    [-97,-145,8,10,22,3.9],[-76,-126,3,5,11,3.4],
    [-123,111,18,29,17,4.1],[-148,70,13,14,23,4.3],[-113,-172,24,23,14,3.5]
  ];
  // Separate the quarters so the far half of the coast falls out of the frustum.
  const rock:T.BufferGeometry[][]=[[],[],[],[]],scrub:Grove=[];
  for(const [cx,cz,rx,rz,h,power] of ridges){
    const small=rx<36,far=Math.hypot(cx,cz)>350;
    const group=rock[Math.abs(cx)>Math.abs(cz)?(cx>0?0:1):(cz>0?2:3)];
    if(small){
      group.push(stack(cx,cz,rx,rz,h));
      continue;
    }
    const nx=far?63:49,nz=far?32:42;
    const surface=sheet((u,v)=>{
      const a=(u-.5)*2.4,b=(.5-v)*2.4;
      const x=cx+a*rx,z=cz+b*rz;
      const bend=(fbm(x*.051,z*.051)-.5)*.34;
      const r=Math.hypot(a+bend,b+bend*.56+noise(z*.11,x*.15)*.12);
      const divide=fbm(x*.024,z*.024);
      const seams=fbm(x*.18,z*.18,3);
      const top=h*(.77+(divide-.5)*(far?.73:1.02)+(seams-.5)*(far?.29:.45))*(1-Math.pow(Math.min(r,1),power));
      const y=level-2.7+top;
      const sx=x+(seams-.5)*1.8,sz=z+(seams-.5)*1.77;
      if(!LIGHT&&!far&&y>1&&divide>.39&&lr()<.072)scrub.push([sx,sz,lr(1.7,3.8),y-.96]);
      return [sx,y,sz];
    },nx,nz);
    group.push(surface);
  }
  const mat=skin('limestone');
  for(const group of rock){
    const g=mergeGeometries(group),p=g.attributes.position,faces=g.index!.array;
    // The water is opaque and level. Keep every triangle touching its surface,
    // including the breaking foam, but never submit the submerged skirts.
    let n=0;
    for(let i=0;i<faces.length;i+=3){
      const a=faces[i],b=faces[i+1],c=faces[i+2];
      if(p.getY(a)<level&&p.getY(b)<level&&p.getY(c)<level)continue;
      faces[n++]=a;faces[n++]=b;faces[n++]=c;
    }
    g.setIndex(new T.BufferAttribute(faces.slice(0,n),1));
    scene.add(new T.Mesh(g,mat));
  }
  if(scrub.length)plant(scene,bush('mastic'),'sprig',scrub,false);
}
// Coasting traders. Raised prows, dark wales, broad squares of patched linen,
// and braces from the yards to the rails, seen in profile from the gallery.
function traders(scene:T.Scene){
  const k=new Timber();
  const oak={c:0x613628,m:0,w:.16},gold={c:0xe0b961,m:.2,w:.1},rope={c:0x674a34,m:0,w:.12};
  for(const [x,z,size,bearing,tint] of [[-94,-3,1.33,.43,0xbc452a],[-118,33,.78,.92,0x205573],[-133,48,.56,.74,0xb78243],[-78,-72,.91,.26,0x993c23]]){
    const c=Math.cos(bearing),s=Math.sin(bearing);
    const point=(u:number,y:number,v:number)=>[x+size*(c*u+s*v),level+size*y,z+size*(c*v-s*u)];
    const hull=(u:number,v:number)=>{
      const a=u*2-1,t=Math.pow(Math.abs(a),3);
      return point(1.94*(1-t)*v,1.55+1.24*t-2.2*(1-Math.abs(v)**2),7.7*a);
    };
    k.add(sheet((u,v)=>hull(u,v*2-1),18,6),oak);
    k.add(sheet((u,v)=>hull(u,v*2-1),18,1),oak);
    for(const side of [-1,1]){
      k.add(sheet((u,v)=>{
        const a=hull(u,side*(1-.107*v));
        a[0]+=.062*c*side;
        a[2]-=.062*s*side;
        return a;
      },18,2),{...oak,c:tint});
      k.bar(point(0,2.65,side*7.5),point(0,3.85,side*7.98),.17,oak,5);
      k.bar(point(0,3.85,side*7.98),point(0,4.05,side*7.35),.15,gold,5);
      k.bar(point(0,13.7,0),point(0,2.69,side*7.5),.045,rope,4);
      for(const w of [-1,1])k.bar(point(w*5.6,12,0),point(w*1.2,1.74,side*5),.038,rope,4);
    }
    k.bar(point(0,1.46,0),point(0,14.35,0),.145,oak,7);
    k.bar(point(-5.9,12,0),point(5.9,12,0),.104,oak,6);
    const sail=(u:number,v:number)=>{
      const a=(2*u-1),b=Math.sin(v*Math.PI);
      return point(a*(5.4-v*1.05+.19*Math.sin(v*5)),11.9-7.8*v+v*1.24*(1-a*a),b*(2.65-1.48*a*a)+.37*v);
    };
    k.add(sheet(sail,18,12),{c:0xffe7b3,m:0,w:.121,e:.21});
    for(const [y,h] of [[.045,.071],[.84,.04]]){
      k.add(sheet((u,v)=>{const p=sail(u,y+h*v);p[0]+=.12;return p},18,2),{c:tint,m:0,w:.121,e:.15});
    }
    for(let i=0;i<=6;i++){
      const a=i/6;
      for(let j=0;j<4;j++)k.bar(sail(a,j/4),sail(a,(j+1)/4),.026,rope,3);
    }
    k.add(sheet((u,v)=>point(.15*Math.sin(6*u),14.3-.67*v+.23*Math.sin(5*u),-3.7*u),8,2),{c:tint,m:0,w:.121,e:.15});
  }
  scene.add(new T.Mesh(indexed(k.done()),skin('awning')));
}

export function plant(scene:T.Scene,g:T.BufferGeometry,kind:string,places:Grove,shadow=true){
  const mesh=new T.InstancedMesh(g,skin(kind),places.length);
  places.forEach(([x,z,s,y=-.05],i)=>mesh.setMatrixAt(i,new T.Matrix4().makeRotationY(i*2.41).scale(V(s,s,s)).setPosition(x,y,z)));
  mesh.computeBoundingSphere();
  mesh.castShadow=mesh.receiveShadow=shadow;
  mesh.userData.scatter=true;
  mesh.userData.small=kind==='tussock';
  scene.add(mesh);
  return mesh;
}
export function coast(scene:T.Scene){
  const water=new T.PlaneGeometry(1800,1800).rotateX(-Math.PI/2).translate(0,level,0);
  scene.add(new T.Mesh(water,skin('adriatic')));
  headlands(scene);
  traders(scene);
  // Groups of umbrella pines, little files of cypresses and lower olive groves.
  for(const [kind,bays] of [
    ['pine',[1.1,5.1,10.7,14,19.3,23,26,29,36.76,44,45.4]],
    ['cypress',[1,6.9,13,18,24,27.2,32,36.56,46.7]],
    ['olive',[2,6,8,12,17,23,28,32,35,36.5,42,43,46]]
  ] as const){
    const places:Grove=[];
    for(const b of bays)for(let j=0;j<(kind==='pine'?2:3);j++){
      const [x,z]=oval(b+j*.42+lr(-.14,.14),lr(10.6,13.25));
      const scale=kind==='pine'?lr(1.10,1.72):kind==='cypress'?lr(.86,1.38):lr(1.07,1.69);
      places.push([x,z,scale,-.29]);
    }
    if(kind==='pine'&&!LIGHT){
      plant(scene,grown(kind,false),'sprig',places.filter((_,i)=>i%2===0));
      plant(scene,grown(kind,true,8),'sprig',places.filter((_,i)=>i%2===1));
    }else plant(scene,grown(kind,false),LIGHT?'palm':'sprig',places);
  }
  const grass:Grove=[],shrubs:Grove=[];
  for(let i=0;i<650;i++){
    const b=lr(0,BAYS);
    if(Math.abs(b-6*Math.round(b/6))<.5)continue;
    const [x,z]=oval(b,-lr(.1,2.4));
    const drift=sstep(.27,.69,noise(x*.38,z*.38));
    if(lr()<.16+drift*.84)grass.push([x,z,lr(.52,1.65)*(.57+.76*drift)]);
    if(!LIGHT&&drift>.54&&lr()<.27)shrubs.push([x,z,lr(.45,1.15)]);
  }
  for(const {x,z} of COLUMNS)for(let i=0;i<9;i++)grass.push([x+1.2*Math.cos(i),z+1.2*Math.sin(i),lr(.6,1.35)]);
  if(shrubs.length)plant(scene,bush('thyme'),'sprig',shrubs);
  plant(scene,tussock(Array.from({length:104},()=>lr()),0x737433,0xbaab58),'tussock',grass);
}
