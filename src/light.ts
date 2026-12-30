// The light path, for browsers that draw without a graphics card and for very weak ones.
// Nothing here casts shadows or runs post effects. The ground is painted once by the full
// material, shadows included, and everything else is lit at its vertices.
import * as T from 'three';
import {GUST,U,PH,SKY,pass} from './core.ts';
import {grainUV,grainColour,shelter} from './farm-light.ts';
import {GRADE,TOSUN} from './mood.ts';
import {ARENA,GATES,HOME,SHIP} from './place.ts';
import type {Geometry, Vec, XYZ} from './types.ts';
// Sunlight, and the light from below and above. A low golden sun at the Mountain Gates, a white one over the sea.
const [SUNLIT,LOW,HIGH]=HOME?['vec3(1.90,1.21,.64)','vec3(.193,.165,.139)','vec3(.252,.37,.53)']:SHIP||ARENA?['vec3(1.74,1.44,1.06)','vec3(.22,.21,.19)','vec3(.28,.40,.56)']:GATES?['vec3(1.62,1.08,.62)','vec3(.20,.18,.15)','vec3(.28,.35,.46)']:['vec3(1.78,1.27,.77)','vec3(.26,.18,.12)','vec3(.30,.36,.48)'];

const KEY='bread-and-bolts-graphics',SLOW='bread-and-bolts-slow';
export const recall=(k: string)=>{try{return localStorage.getItem(k)}catch{return null}};
export const keep=(k: string,v: string)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch{}};
// A worker cannot ask, so index.html tells it in PHONE.
export const mobile=typeof document==='undefined'?!!(globalThis as {PHONE?:boolean}).PHONE:matchMedia('(pointer: coarse)').matches;
// Ask a throwaway context what will do the drawing. Null means no WebGL 2 at all.
function probe(){
  // Workers draw nothing. They only shape the full world.
  if(typeof document==='undefined')return '';
  const g=document.createElement('canvas').getContext('webgl2');if(!g)return null;
  const e=g.getExtension('WEBGL_debug_renderer_info'),name=String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER));
  g.getExtension('WEBGL_lose_context')?.loseContext();return name
}
const renderer=probe();
export const SUPPORTED=renderer!==null;
export const SOFTWARE=/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer||'');
const forced=typeof document==='undefined'?'full':/light|full/.exec(location.hash)?.[0];
export const choice=forced||recall(KEY)||'auto';
// Full graphics on a phone draw as on a computer, with nothing taken away for speed. index.html tells a worker in SHARP.
export const SHARP=mobile&&(typeof document==='undefined'?!!(globalThis as {SHARP?:boolean}).SHARP:choice==='full');
export const LIGHT=choice==='light'||choice!=='full'&&(SOFTWARE||!!recall(SLOW));
// Without a card every triangle counts, and the picture is small enough to hide coarser shapes.
export const COARSE=SOFTWARE?1.7:1;
if(LIGHT&&typeof document!=='undefined')document.body.classList.add('light');
export const choose=(v: string)=>{keep(KEY,v==='auto'?'':v);keep(SLOW,'')};
export const tooSlow=()=>keep(SLOW,'1');

// AgX, as in the last pass of the full path.
export const FILM=`vec3 film(vec3 c){c=c*.94+${HOME?'vec3(.014,.017,.022)':'vec3(.035,.036,.036)'};c=mat3(.842479,.0423282,.0423757,.0784336,.878469,.0784336,.0792237,.0791661,.879143)*c*${GRADE.exposure.toFixed(2)};
 c=clamp((log2(max(c,1e-6))+12.47393)/16.5,0.,1.);vec3 q=c*c,w=q*q;c=15.5*w*q-40.14*w*c+31.96*w-6.868*q*c+.4298*q+.1191*c-.00232;
 c=pow(max(c,0.),vec3(${GRADE.curve}));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,${GRADE.colour});
 return clamp(mat3(1.196879,-.0528969,-.0529716,-.0980209,1.151903,-.0980434,-.0990297,-.0989612,1.151074)*c,0.,1.);}
`;
// Sun and sky in the frame of the scene. The weapon's scene turns with the camera.
interface Lamp{key:T.IUniform<Vec>;up:T.IUniform<Vec>}
export const world: Lamp={key:{value:new T.Vector3(...TOSUN).normalize()},up:{value:new T.Vector3(0,1,0)}},hands: Lamp={key:{value:new T.Vector3(...TOSUN).normalize()},up:{value:new T.Vector3(0,1,0)}};
const LAMP=`uniform vec3 key,up,sun;uniform float fogD;
vec3 lamp(vec3 n){float h=.5+.5*dot(n,up);return ${SUNLIT}*max(dot(n,key),0.)+mix(${LOW},${HIGH},h);}
`;
const base=(o?: Lamp)=>({sun:U.sun,fogD:U.fogD,time:U.time,...(o||world)});
const PLACE=`mat4 M=modelMatrix;
 #ifdef USE_INSTANCING
 M=M*instanceMatrix;
 #endif
 #ifdef USE_BATCHING
 M=M*batchingMatrix;
 #endif
`;
const HAZE='vec3 e=w-cameraPosition;float far=length(e);vec4 a=air(e/far,far,fogD,sun);';
const flatFragment='varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}';

// Stands in for hullMat, the stone, the leaves and the weapon. `tint` edits col, `bend` moves the vertex.
export function lit({color=0xffffff,side=T.FrontSide,tint='',bend='',head='',mats=true,frame}: {color?:T.ColorRepresentation;side?:T.Side;tint?:string;bend?:string;head?:string;mats?:boolean;frame?:Lamp}={}){
  const m=new T.ShaderMaterial({vertexColors:true,side,forceSinglePass:true,fragmentShader:flatFragment,
    uniforms:{...base(frame),diffuse:{value:new T.Color(color)},burn:{value:0}},
    vertexShader:`#include <common>
#include <batching_pars_vertex>
#include <morphtarget_pars_vertex>
#include <color_pars_vertex>
varying vec3 c;uniform vec3 diffuse;uniform float time,burn;${mats?'attribute vec4 aMat;':''}${head}
${LAMP}${SKY}${FILM}${HOME&&!frame?shelter:''}
void main(){
 #include <batching_vertex>
 #include <beginnormal_vertex>
 #include <morphnormal_vertex>
 #include <begin_vertex>
 #include <morphtarget_vertex>
 #include <color_vertex>
 ${PLACE}
 vec3 col=vColor.rgb*diffuse,n=normalize(mat3(M)*objectNormal);float glow=0.;
 ${bend}${tint}
 vec3 w=(M*vec4(transformed,1.)).xyz;${HAZE}
 ${HOME&&!frame?`vec3 sunlit=col*lamp(n)*daylight(w);
 sunlit+=col*windowLight(w,n);
 c=mix(film(sunlit+vColor.rgb*glow),film(a.rgb),a.a);`:
 'c=mix(film(col*lamp(n)+vColor.rgb*glow),film(a.rgb),a.a);'}
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`});
  // Towers char through the same handle as in the full material.
  m.onBeforeRender=()=>{if(m.userData.burn){m.uniforms.burn.value=m.userData.burn.value;m.uniformsNeedUpdate=true}};
  return m
}
export const hull=(o: {color?:T.ColorRepresentation;side?:T.Side}={})=>{
 const material=lit({...o,head:HOME?'varying vec3 board;':'',bend:`if(aMat.z<-.5&&aMat.z>-1.){vec3 gust;${GUST}transformed+=gust;n=normalize(n+mat3(M)*vec3(2.77,-1.3,1.39)*gs*dot(objectNormal,vec3(-.447,0.,.894)));}else if(aMat.z<0.&&aMat.z>-.5){float t=time*1.7+position.x*2.6+position.z*1.3-position.y*2.2;transformed.xz-=aMat.z*.4*vec2(.9,.7)*sin(t);}`,
  tint:`${HOME?grainUV:''}glow=max(aMat.z,0.);
 // Sawn timber bleaches in the sun, and what faces up holds dust.
 if(aMat.z<-.5&&aMat.w>.145){float tone=clamp(dot(col,vec3(.21,.72,.07))/.11,0.,1.3);col=mix(col,vec3(.40,.29,.19)*(.42+.5*tone),.72);}
 col=mix(col,vec3(.62,.38,.27),.22*smoothstep(.5,.95,n.y)*min(1.,aMat.w*2.));
 col=mix(col,vec3(.03,.026,.024),burn*.85);`});
 if(HOME){
   material.uniforms.tN=U.tN;
   material.fragmentShader=grainColour;
 }
 return material;
};

// The ground, once painted. Steep faces and loose rock keep a photograph of stone.
const PATCH: Record<'near'|'far',XYZ>={near:ARENA||HOME?[0,0,128]:[0,-88,230],far:[0,-150,1500]},painted: Record<'near'|'far',T.IUniform>={near:{value:null},far:{value:null}};
export function ground(rock=false){
  // Around an island the wall turns quickly. Blend the two projections, not their unrelated coordinates.
  const coast=SHIP&&!rock;
  return new T.ShaderMaterial({defines:rock?{ROCK:1}:{},uniforms:{...base(),near:painted.near,far:painted.far,pR:PH.pR},
    vertexShader:`attribute float aOcc;attribute vec3 aCl;varying vec3 p,l;varying vec4 h;varying float k,s;
${LAMP}${SKY}${FILM}
void main(){
 ${PLACE}
 vec3 n=normalize(mat3(M)*normal),w=(M*vec4(position,1.)).xyz;p=w;
 float skin=${rock?'0.':'step(.5,aCl.x)'};s=${coast?'smoothstep(-.4,.4,abs(n.x)-abs(n.z))':'mix(abs(n.x)>abs(n.z)?w.z:w.x,aCl.x+aCl.z*61.,skin)'};
 k=${rock?'1.':'max(skin,smoothstep(.80,.66,n.y))'};
 vec3 tone=mix(${rock?'vec3(.62,.60,.56)':'vec3(1.35,.86,.66)'},mix(vec3(.80,.60,.54),vec3(1.40,1.16,1.02),smoothstep(.1,.95,aCl.z))*(1.-.78*clamp(aCl.y,0.,1.)),skin);
 float open=1.-clamp(aOcc,0.,1.);
 l=tone*(${SUNLIT}*max(dot(n,key),0.)*open+mix(${LOW},${HIGH},.5+.5*n.y));l=film(l*vec3(${SHIP?'.270,.258,.232':GATES?'.105,.110,.112':'.165,.060,.024'}));
 ${HAZE}h=vec4(film(a.rgb),pow(a.a,.75));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`,
    fragmentShader:`varying vec3 p,l;varying vec4 h;varying float k,s;uniform sampler2D near,far,pR;
void main(){vec3 c=vec3(0.);
 #ifdef NEAR
 vec2 u=vec2(p.x-(${PATCH.near[0]}.),${PATCH.near[1]}.-p.z)/${PATCH.near[2]}.+.5;c=texture2D(near,u).rgb;
 ${HOME?'c*=clamp(.79+1.68*dot(texture2D(pR,mat2(.71,.83,-.83,.71)*p.xz).rgb,vec3(.333)),.79,1.26);':''}
 #endif
 #ifdef FAR
 vec3 b=texture2D(far,vec2(p.x-(${PATCH.far[0]}.),${PATCH.far[1]}.-p.z)/${PATCH.far[2]}.+.5).rgb;
 #ifdef NEAR
 vec2 e=abs(u-.5);c=mix(c,b,smoothstep(.47,.495,max(e.x,e.y)));
 #else
 c=b;
 #endif
 #endif
 #ifdef ROCK
 // The vertex colour is that of average rock, already toned. The photograph varies it.
 vec3 stone=${coast?'mix(texture2D(pR,p.xy*.062).rgb,texture2D(pR,p.zy*.062).rgb,s)':`texture2D(pR,vec2(s,p.y)*${rock?'.4':'.062'}).rgb`};
 c=mix(c,l*sqrt(stone)*vec3(2.24,3.45,5.5),k);
 #endif
 gl_FragColor=vec4(mix(c,h.rgb,h.a),1.);}`})
}
// Each tile of ground looks up only the pictures it needs.
export function groundFor(){
  const kinds=new Map<string,T.ShaderMaterial>();
  return (g: Geometry)=>{
    const p=g.attributes.position,n=g.attributes.normal,c=g.attributes.aCl;let near=false,far=false,rock=false;
    for(let i=0;i<p.count;i++){const d=Math.max(Math.abs(p.getX(i)-PATCH.near[0]),Math.abs(p.getZ(i)-PATCH.near[1]))/PATCH.near[2];near||=d<.495;far||=d>.47;rock||=c.getX(i)>.5||n.getY(i)<.8}
    // A triangle can reach past its corners' side of the seam only where both kinds meet.
    const key=''+near+far+rock;if(!kinds.has(key)){const m=ground();m.defines={};if(near)m.defines.NEAR=1;if(far)m.defines.FAR=1;if(rock)m.defines.ROCK=1;kinds.set(key,m)}
    return kinds.get(key)!}
}
// Paint the ground from above with the full material, under the shadows of all that stands on it.
export function paintGround(r: T.WebGLRenderer,scene: T.Scene,sun: T.DirectionalLight,meshes: T.Mesh[]){
  const fog=(scene.fog as T.FogExp2).density,cam=new T.OrthographicCamera(),shown: T.Object3D[]=[];
  (scene.fog as T.FogExp2).density=0;cam.rotation.x=-Math.PI/2;
  const aim=([x,z,size]: number[])=>{cam.left=cam.bottom=-size/2;cam.right=cam.top=size/2;cam.near=-400;cam.far=400;cam.position.set(x,0,z);cam.updateProjectionMatrix();cam.updateMatrixWorld()};
  const film=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:{value:null}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 v;uniform sampler2D t;${FILM}void main(){gl_FragColor=vec4(film(texture2D(t,v).rgb),1.);}`});
  // One tiny frame with everything in place fills the shadow map.
  const dot=new T.WebGLRenderTarget(4,4);aim(PATCH.near);sun.shadow.needsUpdate=true;r.setRenderTarget(dot);r.render(scene,cam);dot.dispose();
  for(const m of scene.children)if(!(m as T.Light).isLight&&m.visible&&!meshes.includes(m as T.Mesh)){shown.push(m);m.visible=false}
  for(const [k,n] of [['near',2048],['far',1024]] as ['near'|'far',number][]){
    const raw=new T.WebGLRenderTarget(n,n,{type:T.HalfFloatType}),out=new T.WebGLRenderTarget(n,n,{depthBuffer:false,generateMipmaps:true,minFilter:SOFTWARE?T.LinearMipmapNearestFilter:T.LinearMipmapLinearFilter});
    out.texture.anisotropy=SOFTWARE?1:8;aim(PATCH[k]);r.setRenderTarget(raw);r.clear();r.render(scene,cam);
    film.uniforms.t.value=raw.texture;pass(r,film,out);raw.dispose();painted[k].value?.dispose();painted[k].value=out.texture
  }
  r.setRenderTarget(null);film.dispose();for(const m of shown)m.visible=true;(scene.fog as T.FogExp2).density=fog
}
// The sky with its clouds held still, so each pixel costs one lookup.
export function stillSky(r: T.WebGLRenderer,sky: T.Mesh<T.SphereGeometry, T.ShaderMaterial>){
  const cube=new T.WebGLCubeRenderTarget(SOFTWARE?512:1024),s=new T.Scene(),eye=new T.CubeCamera(1,5000,cube),m=sky.material;
  m.fragmentShader=FILM+m.fragmentShader.replace('gl_FragColor=vec4(c,1.);','gl_FragColor=vec4(film(c),1.);');m.needsUpdate=true;
  s.add(sky);eye.update(r,s);r.setRenderTarget(null);m.dispose();
  sky.material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{t:{value:cube.texture}},vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader:'varying vec3 d;uniform samplerCube t;void main(){gl_FragColor=vec4(textureCube(t,d).rgb,1.);}'});
  return sky
}
// People: `seat` finds the row, `rest` and the bones place the body, `paint` colours it.
export const people=(uniforms: { tB: { value: T.DataTexture; }; time: { value: number; }; },{head,bones,paint}: Record<'head'|'bones'|'paint',string>)=>new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,forceSinglePass:true,uniforms:{...base(),...uniforms},fragmentShader:flatFragment,
  vertexShader:`#include <common>
#include <color_pars_vertex>
varying vec3 c;int vK;vec4 vM,vPortrait;vec3 vO,vH;float vE;
${head}
${LAMP}${SKY}${FILM}
void main(){
 vColor=color;${paint}
 ${bones}
 vec3 n=normalize(mat3(sM)*normal),w=(sM*vec4(rest(position),1.)).xyz,col=vColor.rgb;${HAZE}
 c=mix(film(col*lamp(n)*mix(.55,1.,vM.w)),film(a.rgb),a.a);
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`});
// Particles keep their shapes and colours but skip noise, depth and firelight.
export const sparks=(vertexShader: string)=>new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{sun:U.sun,fogD:U.fogD},vertexShader,
  fragmentShader:`varying vec2 v;varying vec4 c,x,haze;${FILM}
void main(){float r=dot(v,v),k=x.x,t=x.y,d=c.a;vec3 g=c.rgb;
 if(k==3.||k==6.){if(abs(v.x)+abs(v.y)>.8)discard;}
 else if(k==1.){float y=v.y*.5+.5;d*=smoothstep(0.,.5,1.-abs(v.x)/max(.05,.8*(1.-y)))*(1.-t);g=mix(vec3(3.4,1.45,.24),vec3(1.4,.2,.02),y);}
 else{if(r>1.)discard;float s=1.-r;d*=k==2.?s*s:s*(1.-t);
  if(k==4.)g=mix(vec3(4.,1.5,.2),g+.03,smoothstep(.15,.55,t));else if(k!=2.)g*=1.3;}
 g=mix(film(g),haze.rgb,k==0.||k==3.?haze.a:0.);gl_FragColor=vec4(g*d,k==2.?d*.5:d);}`});

// Merge vertices that share a cell. Within a cell each facing keeps its own shading, and `group`
// (such as the leading bone) keeps parts apart that touch only by chance. A group of -1 is left out.
export function simplify(g: T.BufferGeometry,cell: number | ((x: number,y: number,z: number)=>number),group?: (i: number) => number){
  const p=g.attributes.position,q=g.attributes.normal,ix=g.index,n=ix?ix.count:p.count,spots=new Map<string,number>(),kinds=new Map<number,number>(),to=new Int32Array(p.count).fill(-1),at=new Int32Array(p.count),from: number[]=[],lead: number[]=[],out=[],seen=new Set<string>();
  const visit=(i: number)=>{if(to[i]>=0)return;
    const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),e=typeof cell==='function'?cell(X,Y,Z):cell,key=Math.round(X/e)+','+Math.round(Y/e)+','+Math.round(Z/e)+','+(group?group(i):0);
    let s=spots.get(key);if(s===undefined){s=lead.length;lead.push(i);spots.set(key,s)}at[i]=s;
    const x=q.getX(i),y=q.getY(i),z=q.getZ(i),a=Math.abs(x),b=Math.abs(y),c=Math.abs(z),face=a>b&&a>c?+(x>0):b>c?2+ +(y>0):4+ +(z>0),kind=s*6+face;
    let v=kinds.get(kind);if(v===undefined){v=from.length;from.push(i);kinds.set(kind,v)}to[i]=v};
  for(let i=0;i<n;i+=3){const a=ix?ix.getX(i):i,b=ix?ix.getX(i+1):i+1,c=ix?ix.getX(i+2):i+2;if(group&&group(a)===-1)continue;visit(a);visit(b);visit(c);
    const A=at[a],B=at[b],C=at[c];if(A===B||B===C||A===C)continue;
    const m=Math.min(A,B,C),id=m===A?A+','+B+','+C:m===B?B+','+C+','+A:C+','+A+','+B;if(seen.has(id))continue;seen.add(id);out.push(to[a],to[b],to[c])}
  const r=new T.BufferGeometry(),take=(a: T.BufferAttribute | T.InterleavedBufferAttribute,moved: boolean)=>{const k=a.itemSize,o=new (a.array.constructor as Float32ArrayConstructor)(from.length*k);from.forEach((i: number,j)=>{const s=moved?lead[at[i]]:i;for(let e=0;e<k;e++)o[j*k+e]=a.array[s*k+e]});return new T.BufferAttribute(o,k,a.normalized)};
  for(const k in g.attributes)r.setAttribute(k,take(g.attributes[k],k==='position'));
  for(const k in g.morphAttributes)r.morphAttributes[k as 'position']=g.morphAttributes[k as 'position']!.map(a=>take(a,k==='position'));
  r.morphTargetsRelative=g.morphTargetsRelative;r.setIndex(out);r.userData={...g.userData};r.computeBoundingSphere();return r
}
// Cut one large still mesh into tiles, so that only those in view are drawn.
export function split(scene: T.Scene,mesh: T.Mesh,material: T.Material | ((g: Geometry)=>T.Material),size=60){
  const g=mesh.geometry,p=g.attributes.position,ix=g.index!.array,tiles=new Map<string,number[]>();
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2],x=(p.getX(a)+p.getX(b)+p.getX(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
    // Far tiles hold little, so they are larger.
    const s=Math.hypot(x,z+60)>200?size*4:size,k=s+','+Math.floor(x/s)+','+Math.floor(z/s);
    (tiles.get(k)||tiles.set(k,[]).get(k)!).push(a,b,c)
  }
  for(const I of tiles.values()){
    const to=new Map<number,number>(),index=I.map(v=>to.get(v)??(to.set(v,to.size),to.size-1)),r=new T.BufferGeometry();
    for(const n in g.attributes){const a=g.attributes[n],k=a.itemSize,o=new Float32Array(to.size*k);let j=0;for(const v of to.keys())for(let e=0;e<k;e++)o[j++]=a.array[v*k+e];r.setAttribute(n,new T.BufferAttribute(o,k))}
    r.setIndex(index);const m=new T.Mesh(r,typeof material==='function'?material(r):material);m.castShadow=mesh.castShadow;m.position.copy(mesh.position);scene.add(m)
  }
  scene.remove(mesh);g.dispose()
}
