import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {loosen,roundedBox} from './fast.ts';
import {LIGHT,SHARP,hull} from './light.ts';
import {shelter,summerSun,valleyAir} from './farm-light.ts';
import {CLOUDS,GRADE,TOSUN,VAULT} from './mood.ts';
import {ARENA,GATES,GREEN,HOME,SHIP} from './place.ts';
import type {Geometry, PartOptions, Uniforms, XYZ} from './types.ts';
export const V=(x=0,y=0,z=0):T.Vector3=>new T.Vector3(x,y,z);
export const clamp=(x:number,a=0,b=1):number=>x<a?a:x>b?b:x, lerp=(a:number,b:number,t:number):number=>a+(b-a)*t;
export const sstep=(a: number,b: number,x: number)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
let seed=7;export const seedNow=()=>seed,reseed=(s: number)=>{seed=s};export const rnd=(a=1,b?:number):number=>{seed=(seed*16807)%2147483647;const r=seed/2147483647;return b===undefined?r*a:a+r*(b-a)};
export const hash=(x:number,y:number):number=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
// The four corners of a cell share most of their hash, so it is written out once here.
export function noise(x: number,y: number){const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
  // hash() of the four corners, written out: building the world asks for noise millions of times.
  const p=Math.imul(i|0,374761393),q=Math.imul(i+1|0,374761393),r=Math.imul(j|0,668265263),s=Math.imul(j+1|0,668265263);let a=p+r|0,b=q+r|0,c=p+s|0,d=q+s|0;
  a=Math.imul(a^a>>>13,1274126177);b=Math.imul(b^b>>>13,1274126177);c=Math.imul(c^c>>>13,1274126177);d=Math.imul(d^d>>>13,1274126177);
  const A=((a^a>>>16)>>>0)/4294967296,B=((b^b>>>16)>>>0)/4294967296,C=((c^c>>>16)>>>0)/4294967296,D=((d^d>>>16)>>>0)/4294967296,E=A+(B-A)*u;
  return E+(C+(D-C)*u-E)*v}
export function fbm(x: number,y: number,o=4){let s=0,a=.5,t=0;for(let i=0;i<o;i++){s+=a*noise(x,y);t+=a;a*=.5;x=x*2.03+17.1;y=y*2.03+9.7}return s/t}

export const SUN=V(...TOSUN).normalize();
export const PH: Record<TextureKey,T.IUniform>={pFaces:{value:null},pS:{value:null},pR:{value:null},pP:{value:null},pL:{value:null},nR:{value:null},nS:{value:null},nP:{value:null},sky:{value:null},pQuill:{value:null}};
export const U: Record<'time'|'tN'|'tM'|'tG'|'tR'|'sun'|'fogD'|'depth',T.IUniform>={time:{value:0},tN:{value:null},tM:{value:null},tG:{value:null},tR:{value:null},sun:{value:SUN},fogD:{value:.00125},depth:{value:null}};
// Air colour and depth, shared by the sky dome, the fog and the particles.
export const SKY=`${VAULT||`vec3 skyBase(vec3 d,vec3 sun){float y=max(d.y,0.),k=dot(d,sun),s=max(k,0.),h=.5+.5*k,w=h*h*(.8+.2*h),q=s*s*s*s*s*s;
 vec3 c=mix(mix(vec3(.56,.61,.68),vec3(1.26,.92,.60),w),mix(vec3(.34,.50,.73),vec3(.70,.70,.68),w),smoothstep(0.,.24,y));c=mix(c,vec3(.10,.23,.47),smoothstep(.12,.8,y));
 c+=vec3(1.,.76,.46)*(q*.18+q*q*q*q*q*q*s*s*s*s*.34);return c;}`}
${HOME?valleyAir:`// Two airs: thin blue air that grows with distance alone, and warm dust that settles.
// Rims stay clear and cool while the foot of every ridge sinks into the dust before the next.
vec4 air(vec3 fv,float dist,float density,vec3 sun){float dy=fv.y*dist/24.;dy=abs(dy)<.01?.01:clamp(dy,-6.,30.);
 float low=min(exp(-clamp(cameraPosition.y/24.,-1.,4.))*(1.-exp(-dy))/dy,1.6);
 float thin=dist*density*${SHIP?'.34':GATES?'.36':'.54'},dust=dist*density*${ARENA?'.57':SHIP?'.10':GATES?'.40':'1.30'}*low*smoothstep(70.,420.,dist),sum=thin+dust;
 float k=.5+.5*dot(fv,sun);vec3 cool=${ARENA?'mix(vec3(.23,.39,.62),vec3(.86,.72,.52),k*k*k)':SHIP?'mix(vec3(.19,.36,.64),vec3(.58,.68,.78),k*k*k)':GATES?'mix(vec3(.15,.27,.48),vec3(.62,.56,.50),k*k*k)':'mix(vec3(.40,.53,.74),vec3(1.02,.82,.62),k*k*k)'};
 vec3 warm=skyBase(normalize(vec3(fv.x,max(fv.y,.015),fv.z)),sun)*${SHIP?'mix(vec3(.90,.98,1.06),vec3(.84,.92,.98),k)':GATES?'mix(vec3(.78,.94,1.12),vec3(.70,.82,.98),k)':'mix(vec3(1.16,.92,.68),vec3(1.10,.98,.82),k)'};
 return vec4(mix(cool,warm,dust/max(sum,1e-5))*.95,1.-exp(-sum*sqrt(sqrt(sum))));}`}
`;
// Shadows of the drifting clouds. They cross the far basin and stop short of the fight.
// They are far wider than a triangle, so the vertices carry them: x on the ground, y for the
// air on the way there, which draws faint shafts across the distance.
if(!SHAPER){
T.ShaderChunk.fog_pars_vertex=`#ifdef USE_FOG
varying float vFogDepth;varying vec2 vCloud;uniform vec2 cloudT;
float cloud(vec3 w){vec2 p=w.xz-vec2(${(SUN.x/SUN.y).toFixed(4)},${(SUN.z/SUN.y).toFixed(4)})*w.y;float e=length(p+vec2(0.,70.));if(e<150.)return 0.;vec2 q=p*.021-cloudT*vec2(.05,.016);
 float s=sin(q.x+1.7*sin(q.y*.63+.4))+sin(q.y*1.31+1.3*sin(q.x*.47+2.))+.45*sin(q.x*2.3-q.y*1.9);
 return smoothstep(.45,1.45,s)*smoothstep(150.,290.,e);}
#endif`;
T.ShaderChunk.fog_vertex=`#ifdef USE_FOG
vFogDepth=-mvPosition.z;
if(vFogDepth>40.){vec3 cr=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;vCloud=vec2(1.-.58*cloud(cameraPosition+cr),1.-.22*smoothstep(200.,380.,vFogDepth)*cloud(cameraPosition+cr*.72));}
else vCloud=vec2(1.);
#endif`;
// aerial perspective: fog takes the sky colour in the view direction
T.ShaderChunk.fog_pars_fragment=`#ifdef USE_FOG
varying float vFogDepth;varying vec2 vCloud;uniform vec3 fogColor;uniform float fogDensity;
${SKY}
${HOME?shelter:''}
#endif`;
T.ShaderChunk.fog_fragment=`#ifdef USE_FOG
vec3 fr=(vec4(-vViewPosition,0.)*viewMatrix).xyz;float fd=length(fr);
vec4 haze=air(fr/fd,fd,fogDensity,fogColor);
haze.rgb*=vCloud.y;
// Distance takes the colour out of stone before it takes the shape.
{float pale=${SHIP?'.20':GATES?'.24':'.42'}*smoothstep(70.,480.,fd);gl_FragColor.rgb=mix(gl_FragColor.rgb,dot(gl_FragColor.rgb,vec3(.3,.6,.1))*vec3(.90,1.,1.16),pale);}
gl_FragColor.rgb=mix(gl_FragColor.rgb,haze.rgb,haze.a);
#endif`;
if(HOME)T.ShaderChunk.lights_fragment_end+=`
#if defined(USE_FOG) && defined(STANDARD)
  vec3 farmPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
  float bounce=daylight(farmPoint);
  reflectedLight.indirectDiffuse*=bounce;
  reflectedLight.indirectSpecular*=bounce;
  reflectedLight.directDiffuse+=diffuseColor.rgb*windowLight(farmPoint,(vec4(normal,0.)*viewMatrix).xyz);
#endif`;
{const k='lights_fragment_begin',a='getDirectionalLightInfo( directionalLight, directLight );',c=T.ShaderChunk[k];
T.ShaderChunk[k]=c.replace(a,a+`
#ifdef USE_FOG
directLight.color*=vCloud.x;
#endif
#if defined(USE_SHADOWMAP)&&!defined(WRAPPED)
facing=dot(geometryNormal,directLight.direction);
#endif`);
// What faces away from the sun is dark already, so its shadow need not be worked out.
{const k='shadowmap_pars_fragment',a='bool frustumTest = inFrustum && shadowCoord.z <= 1.0;',c=T.ShaderChunk[k],i=c.indexOf(a);if(i<0)throw Error('shadow chunk');
T.ShaderChunk[k]='float facing=1.;\n'+c.slice(0,i)+'bool frustumTest = facing > 0.0 && inFrustum && shadowCoord.z <= 1.0;'+c.slice(i+a.length)}
// A plain object is not cloned with the library, so every material reads this one clock.
// Ten steps a second are too fine to see on a soft edge and spare most uniform calls.
const cloudT={value:{get x(){return Math.floor(U.time.value*10)/10},get y(){return this.x}}};
for(const n in T.ShaderLib)if(T.ShaderLib[n].uniforms.fogDensity)T.ShaderLib[n].uniforms.cloudT=cloudT}

{const k='shadowmap_pars_fragment',c=T.ShaderChunk[k],a=c.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'),b=c.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )',a);
T.ShaderChunk[k]=c.slice(0,a)+`#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
   // The slope of the receiver goes into every comparison, so the bias can be a few
   // centimetres and shadows meet the feet that cast them.
   vec2 tx=vec2(1.)/shadowMapSize;vec3 gx=dFdx(shadowCoord.xyz),gy=dFdy(shadowCoord.xyz);float gd=gx.x*gy.y-gx.y*gy.x;
   vec2 gs=abs(gd)<1e-14?vec2(0.):clamp(vec2(gy.y*gx.z-gx.y*gy.z,gx.x*gy.z-gy.x*gx.z)/gd,vec2(-2.2),vec2(2.2));shadowCoord.z-=.5*(tx.x*abs(gs.x)+tx.y*abs(gs.y));
   float an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,bs=0.,bn=0.,sr=clamp(shadowRadius*.02,2.*tx.x,22.*tx.x);
   for(int i=0;i<7;i++){float f=sqrt((float(i)+.5)/7.),g=an+float(i)*2.3999632;vec2 o=vec2(cos(g),sin(g))*f*sr;float d=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+o));if(d<shadowCoord.z+dot(gs,o)){bs+=d;bn+=1.;}}
   if(bn<.5)shadow=1.;else{float pn=clamp((shadowCoord.z-bs/bn)*shadowRadius,1.1*tx.x,22.*tx.x);shadow=0.;for(int i=0;i<12;i++){float f=sqrt((float(i)+.5)/12.),g=an+float(i)*2.3999632;vec2 o=vec2(cos(g),sin(g))*f*pn;shadow+=texture2DCompare(shadowMap,shadowCoord.xy+o,shadowCoord.z+dot(gs,o));}shadow/=12.;}
  `+c.slice(b)}
}
// Send only the instances in use. An empty batch costs no draw call and no upload.
export function upload(mesh:T.InstancedMesh){
  mesh.visible=mesh.count>0;if(!mesh.visible)return;
  const a=mesh.instanceMatrix;a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*16);a.needsUpdate=true
}
// Loose pieces and targets share one two-sided material per colour.
const tints=new Map<T.ColorRepresentation,T.Material>();
export const tinted=(color:T.ColorRepresentation=0xffffff):T.Material=>{if(!tints.has(color))tints.set(color,hullMat({color,side:T.DoubleSide}));return tints.get(color)!};
const quad=new T.Mesh(new T.PlaneGeometry(2,2)),qs=new T.Scene(),qc=new T.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false;quad.matrixAutoUpdate=false;qs.matrixWorldAutoUpdate=false;qs.add(quad);
export function pass(r:T.WebGLRenderer,mat:T.Material,rt:T.WebGLRenderTarget|null){quad.material=mat;r.setRenderTarget(rt);r.render(qs,qc)}
const vsQ='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fsm=(fragmentShader:string,uniforms:Uniforms,o:T.ShaderMaterialParameters={})=>new T.ShaderMaterial({vertexShader:vsQ,fragmentShader,uniforms,depthTest:false,depthWrite:false,...o});

export function bake(r:T.WebGLRenderer){
  const mk=()=>{const t=new T.WebGLRenderTarget(1024,1024,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,depthBuffer:false});t.texture.anisotropy=8;return t};
  const a=mk(),b=mk();
  pass(r,fsm(`varying vec2 v;
  vec2 h2(vec2 p,float n){p=mod(p,n);return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
  float vn(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i,n).x,h2(i+vec2(1,0),n).x,f.x),mix(h2(i+vec2(0,1),n).x,h2(i+1.,n).x,f.x),f.y);}
  float fb(vec2 p,float n){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p*n,n);n*=2.;a*=.5;}return s;}
  float cr(vec2 p,float n){p=p*n+vec2(fb(v,8.),fb(v+.4,8.))*.7;vec2 i=floor(p),f=fract(p);float d1=9.,d2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);float d=length(g+h2(i+g,n)*.9-f);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return d2-d1;}
  void main(){float f=fb(v,5.);float c=smoothstep(0.,.13,cr(v,11.))*.75+.25*smoothstep(0.,.1,cr(v+.3,29.));
  float sc=smoothstep(.62,.8,vn(vec2(v.x*6.+v.y*2.,v.y*160.),320.))*vn(v*24.,24.);gl_FragColor=vec4(f,c,sc,vn(v*256.,256.)*.6+vn(v*96.,96.)*.4);}`,{}),a);
  pass(r,fsm(`varying vec2 v;uniform sampler2D t;void main(){float e=1./1024.;vec4 c=texture2D(t,v),x=texture2D(t,v+vec2(e,0)),y=texture2D(t,v+vec2(0,e));
  vec4 dx=c-x,dy=c-y;gl_FragColor=vec4(vec2(dx.g,dy.g)*1.6+.5,vec2(dx.r+dx.a*.06,dy.r+dy.a*.06)*9.+.5);}`,{t:{value:a.texture}}),b);
  U.tN.value=a.texture;U.tM.value=b.texture;if(CLOUDS&&!LIGHT)bakeClouds(r);bakeGround(r)}
// The sky of the places without a photograph, one turn of the horizon wide. Rows gather near the horizon.
const dome:T.IUniform={value:null};
function bakeClouds(r:T.WebGLRenderer){const n=matchMedia('(pointer: coarse)').matches&&!SHARP?2048:4096,t=new T.WebGLRenderTarget(n,n/4,{depthBuffer:false,wrapS:T.RepeatWrapping}),m=fsm(CLOUDS,{tN:U.tN,sun:U.sun});
  pass(r,m,t);m.dispose();dome.value?.dispose();dome.value=t.texture}
// Relief of the basin floor. tG is the dry pan, one tile in nine metres: slope, height and a number
// per plate. tR is blown sand: slope of the ripples, then gravel and trodden hollows as heights.
function bakeGround(r:T.WebGLRenderer){
  const lib=`varying vec2 v;uniform vec2 s;
  vec2 h2(vec2 p,float n){p=mod(p,n);vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
  float vn(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i,n).x,h2(i+vec2(1,0),n).x,f.x),mix(h2(i+vec2(0,1),n).x,h2(i+1.,n).x,f.x),f.y);}
  float fb(vec2 p,float n){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p*n,n);n*=2.;a*=.5;}return s/.94;}
  vec2 vo(vec2 p,float n){vec2 i=floor(p),f=fract(p),mg,mr;float m=9.,id=0.;
   for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g,n),r=g+.1+o*.8-f;float d=dot(r,r);if(d<m){m=d;mr=r;mg=g;id=fract(o.x*7.3+o.y*3.7);}}
   m=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=mg+vec2(x,y),r=g+.1+h2(i+g,n)*.8-f;if(dot(mr-r,mr-r)>1e-5)m=min(m,dot(.5*(mr+r),normalize(r-mr)));}
   return vec2(m,id);}
`,go=(n:number,k:string,height:string)=>{
    const o={depthBuffer:false,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping},raw=new T.WebGLRenderTarget(n,n,{...o,type:T.HalfFloatType}),out=new T.WebGLRenderTarget(n,n,{...o,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});out.texture.anisotropy=8;
    const m=fsm(lib+'void main(){'+height+'}',{s:{value:null}}),q=fsm(`varying vec2 v;uniform sampler2D t;void main(){float e=1./${n}.;vec4 c=texture2D(t,v);vec2 d=vec2(texture2D(t,v-vec2(e,0)).r-texture2D(t,v+vec2(e,0)).r,texture2D(t,v-vec2(0,e)).r-texture2D(t,v+vec2(0,e)).r);gl_FragColor=vec4(d*${k}+.5,c.g,c.b);}`,{t:{value:raw.texture}});
    pass(r,m,raw);pass(r,q,out);raw.dispose();m.dispose();q.dispose();return out.texture};
  U.tG.value=go(matchMedia('(pointer: coarse)').matches&&!SHARP?1024:2048,'2.4',`
   vec2 w=v+(vec2(fb(v,14.),fb(v+.37,14.))-.5)*.034+(vec2(vn(v*90.,90.),vn(v*90.+31.,90.))-.5)*.0032;
   vec2 A=vo(w*8.,8.),B=vo(w*23.,23.),C=vo(w*61.,61.);float n=fb(v,6.),f=fb(v,40.);
   float k1=smoothstep(.004,.026+.05*n*n,A.x),p2=smoothstep(.30,.56,fb(v+.6,9.)),k2=mix(1.,smoothstep(.004,.045,B.x),p2),k3=mix(1.,smoothstep(0.,.05,C.x),smoothstep(.50,.66,n)*.30);
   float h=.60+.26*exp(-A.x*9.)*(.4+n)+.14*p2*exp(-B.x*9.)+(f-.5)*.16+(A.y-.5)*.10;h*=k1*(.30+.70*k2)*k3;
   gl_FragColor=vec4(h,h,fract(A.y+B.y*.35*p2),1.);`);
  U.tR.value=go(1024,'5.',`
   float n=fb(v,3.),m=fb(v+.4,5.),g=0.,d=0.;vec2 wa=vec2(13.,10.),wb=vec2(15.,8.);
   float t1=6.28318*(dot(v,wa)+1.5*n+.75*m),t2=6.28318*(dot(v,wb)+1.3*n+.7*m),k=smoothstep(.42,.58,m);
   float h=mix(.5+.5*sin(t1+.55*sin(t1)),.5+.5*sin(t2+.55*sin(t2)),k)*(.45+.75*fb(v+.2,7.));
   for(int i=0;i<3;i++){float z=i==0?19.:i==1?37.:71.;vec2 q=v*z,c=floor(q),o=h2(c+float(i)*11.,z);vec2 e=(fract(q)-.5-(o-.5)*.45);e*=mat2(cos(o.x*6.),sin(o.x*6.),-sin(o.x*6.),cos(o.x*6.));e.x*=1.3+o.y;float s=mix(.14,.34,fract(o.x*9.7));if(fract(o.y*13.3)<(i==0?.10:i==1?.22:.35))g=max(g,(1.-smoothstep(s*.45,s,length(e)+(vn(v*180.,180.)-.5)*.09))*(.45+.55*fract(o.y*5.1)));}
   for(int i=0;i<2;i++){float z=i==0?7.:11.;vec2 q=v*z,c=floor(q),o=h2(c+5.+float(i)*3.,z),e=fract(q)-.5-(o-.5)*.62;float a=.6+(o.y-.5)*3.;e*=mat2(cos(a),sin(a),-sin(a),cos(a));e.y*=.62+.3*o.x;float l=length(e+(vec2(vn(v*44.,44.),vn(v*44.+9.,44.))-.5)*.13)/mix(.12,.20,fract(o.y*7.));d+=step(.45,fract(o.x*3.7))*mix(.35,1.,fract(o.x*11.))*(smoothstep(1.05,.45,l)-.22*smoothstep(.45,.0,abs(l-1.2)));}
   gl_FragColor=vec4(h,g,.5+.5*d,1.);`);
  r.setRenderTarget(null)}

// Shared material for every machine/prop. aMat = roughness, metalness, emissive, wear.
// A negative emissive is a grain code from wagons.js: the direction of the fibre and the
// heart of the log it was cut from. Wear then names the stuff: .09 reed, .11 wound rope,
// .022 cut stone and plaster, .115 straight rope, .12 linen, .121 linen with the sun behind it, .122 the lit side of a hood, .135 clay, .145 to .17
// timber, where the part above .16 is a worn edge and .158 takes no dust. Timber without a code gets a guess.
// Emissive between -.5 and 0 is how far a flag, tail or ear sways, in units of 0.4 m.
// Between -1 and -.5 it is cloth in the wind (see banners.ts): waves run away from the pole and down, and turn the shading with them.
export const GUST=`float ga=-1.2*aMat.z-.6,gp=time*4.1+(modelMatrix[3].x+modelMatrix[3].z)*.7-dot(position.xz,vec2(.894,.447))*3.1+position.y*1.3,gq=gp*1.83+position.y*1.9;
        gust=vec3(-.447,0.,.894)*ga*(sin(gp)*(.8+.2*sin(time*.6))+.28*sin(gq)+.9)-vec3(.2,.1,.1)*ga*cos(gp*.5);float gs=ga*(cos(gp)+.5*cos(gq));`;
export function hullMat(o:T.MeshStandardMaterialParameters={}):T.Material{if(LIGHT)return hull(o);const m=new T.MeshStandardMaterial({vertexColors:true,envMapIntensity:.75,...o});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tN:U.tN,pL:PH.pL,time:U.time,sun:U.sun,soil:{value:m.userData.soil||0},burn:m.userData.burn||(m.userData.burn={value:0})});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float time;attribute vec4 aMat;varying vec4 vM;varying vec3 vO,vNo,vUpN;flat varying vec4 vAx;flat varying vec2 vPi;')
     .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
      vM=aMat;vO=position;vNo=normal;vAx=vec4(0.);vPi=vec2(0.);
      vec3 gust=vec3(0.);
      if(aMat.z<=-1.){
        float gc=-aMat.z-1.,ga=floor(gc/4096.),gp=gc-ga*4096.;
        vec2 go=vec2(floor(ga/64.),mod(ga,64.))/31.-1.;go=vec2(go.x+go.y,go.x-go.y)*.5;
        vAx=vec4(normalize(vec3(go.x,1.-abs(go.x)-abs(go.y),go.y)),1.);
        vPi=vec2(floor(gp/64.),mod(gp,64.))*.02;vM.z=0.;
      }
      else if(aMat.z<0.){vM.z=0.;if(aMat.z<-.5){${GUST}objectNormal=normalize(objectNormal+vec3(2.77,-1.3,1.39)*gs*dot(objectNormal,vec3(-.447,0.,.894)));}}
      #ifdef USE_INSTANCING
      vUpN=mat3(modelMatrix)*mat3(instanceMatrix)*normal;
      #elif defined(USE_BATCHING)
      vUpN=mat3(modelMatrix)*mat3(batchingMatrix)*normal;
      #else
      vUpN=mat3(modelMatrix)*normal;
      #endif`)
     .replace('#include <begin_vertex>',`#include <begin_vertex>
      transformed+=gust;
      if(aMat.z<0.&&aMat.z>-.5){float t=time*1.7+position.x*2.6+position.z*1.3-position.y*2.2;transformed.xz-=aMat.z*.4*vec2(.9,.7)*(sin(t)*(.65+.35*sin(time*.43+position.z))+.3*sin(t*2.3+1.));}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tN,pL;uniform float burn,soil;uniform vec3 sun;varying vec4 vM;varying vec3 vO,vNo,vUpN;flat varying vec4 vAx;flat varying vec2 vPi;')
     .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 bw=abs(vNo);bw/=(bw.x+bw.y+bw.z);
      #define TP(k) (texture2D(tN,vO.yz*k)*bw.x+texture2D(tN,vO.xz*k)*bw.y+texture2D(tN,vO.xy*k)*bw.z)
      vec4 g1=TP(.33),g2=TP(1.7);float w=vM.w;float ml=step(.30,w)*step(w,.34),pl=step(.1625,w)*step(w,.1635)*(1.-vAx.w),glow=0.,glint=0.;
      vec3 col=diffuseColor.rgb;bool coded=vAx.w>.5,plain=vM.y<.01&&pl<.5;
      bool brown=plain&&col.r<.36&&col.g>col.r*.3&&col.b<col.g*.8&&(w>.145&&w<.1715||abs(w-.6)<.003);
      float dusty=soil*step(.001,abs(w-.158));bool wood=brown||coded&&w>.145,rope=coded&&w>.1&&w<.12,reed=coded&&w<.1,clay=coded&&w>.12&&w<.145;
      bool stone=plain&&!coded&&w>.155&&w<.165&&col.r>=.36,salt=plain&&!coded&&w>.09&&w<.11&&col.b>.55,hide=plain&&!coded&&abs(w-.13)<.002;
      float edge=coded?clamp((w-.16)/.008,0.,1.):0.;if(wood)w=.16;
      float chip=smoothstep(.60-.12*w,.66-.1*w,g1.r*.6+g2.r*.45)*step(.171,w)*(1.-ml)*(1.-.75*step(.5,vM.y)*step(.45,w));
      float rust=smoothstep(.42,.62,g2.r+g1.g*.08)*w*step(.171,w)*(1.-ml);
      float cl=step(.05,w)*step(w,.17)*step(vM.y,.01),ln=.5,rel=0.;vec4 g3=vec4(.5);
      if(wood||rope||reed||clay){
        cl=0.;vec3 ax=vAx.xyz;vec2 hp=vPi;
        if(!coded){ax=abs(vO.x)+abs(vO.y)<.14?vec3(0,0,1):bw.y>.6?vec3(1,0,0):vec3(0,1,0);hp=vec2(.05,.09);}
        vec3 t1=normalize(abs(ax.y)<.9?cross(ax,vec3(0,1,0)):cross(ax,vec3(1,0,0))),t2=cross(ax,t1);
        float u=dot(vO,ax),sd=fract(sin(dot(hp,vec2(91.7,47.3))+dot(ax,vec3(3.1,7.7,5.3)))*437.58);
        float px=length(fwidth(vO));
        if(rope){
          // Three laid strands: pitch follows the rope, or the turns of a winding.
          float an=atan(dot(vNo,t1),dot(vNo,t2))/6.283185;
          float ph=w<.1125?an*24.+u/.034:an*3.+u/.042,st=sqrt(max(0.,1.-pow(abs(fract(ph)*2.-1.),2.)));
          st=mix(st,.75,smoothstep(.006,.02,px));
          diffuseColor.rgb*=(.46+.58*st)*(.66+.56*g2.r)*mix(vec3(1.06,.98,.86),vec3(.92,.95,.98),g1.r);rel=st*.0032+g2.a*.0006;
        }else if(clay){
          // Throwing rings, a lime bloom and darker firing on one side
          float rg=sin(u*210.+g1.r*9.)*.5+.5;rg=mix(rg,.5,smoothstep(.004,.014,px));
          diffuseColor.rgb*=(.80+.36*g1.r)*(.93+.12*rg)*(.92+.16*g2.a)*mix(vec3(1.22,1.10,1.),vec3(.76,.80,.90),sd);
          // Every jar met the fire differently: a smoke cloud on one flank
          float fc=dot(vNo,normalize(t1*cos(sd*40.)+t2*sin(sd*40.)));
          diffuseColor.rgb*=1.-.62*smoothstep(.35,.95,fc+.7*(g1.r-.5))*smoothstep(.35,.6,fract(sd*9.));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.46,.36),.55*smoothstep(.50,.66,g2.r+.22*g1.r-.05));
          rel=rg*.0010+g2.r*.004;
        }else{
          vec2 d=vec2(dot(vO,t1),dot(vO,t2))-hp;if(coded)d-=1.28*floor(d/1.28+.5);
          d+=.012*vec2(sin(u*1.7+sd*20.),cos(u*2.3+sd*9.));
          float n1=abs(dot(vNo,t1)),n2=abs(dot(vNo,t2)),sk=smoothstep(.35,.65,n2/(n1+n2+1e-4)),en=smoothstep(.70,.95,abs(dot(vNo,ax)));
          vec2 o=vec2(sd*7.3,sd*3.1);
          // The same fibre is read on the two faces along it. The end grain gets rings.
          #define GR(a,b,c) mix(texture2D(tN,vec2(d.y*a+o.x+.37,u*b+o.y)),texture2D(tN,vec2(d.x*a+o.x,u*b+o.y)),sk).c
          float fb=GR(1.15,.055,r),fa=GR(1.7,.05,a);
          if(reed){
            float fs=GR(3.9,.09,a);diffuseColor.rgb*=(.50+.62*fa+.42*fs)*(.72+.56*g1.r);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.36,.42,.22)))*vec3(1.04,1.,.92),.30+.3*g2.r);
            rel=fs*.006+fa*.006;
          }else{
            float ck=mix(texture2D(tN,vec2(u*.21+o.y,d.y*1.1+o.x)),texture2D(tN,vec2(u*.21+o.y,d.x*1.1+o.x)),sk).b*(1.-en);
            ck=smoothstep(.34,.78,ck);
            // A knot is a branch running out from the heart. The rings bend round it.
            float ku=u/.62+sd*5.,kh=fract(sin(floor(ku)*12.98+sd*78.2)*43758.5),ks=mix(.010,.022,fract(kh*31.))*step(.5,fract(kh*5.7));
            vec2 kd=vec2(cos(kh*19.),sin(kh*19.));float kr=length(vec3(d-kd*max(dot(d,kd),0.),(fract(ku)-.5-(fract(kh*17.)-.5)*.6)*.62*.6));
            float kn=ks>0.?exp(-kr*kr/(ks*ks*3.)):0.,kc=ks>0.?1.-smoothstep(ks*.55,ks*.95,kr):0.;
            float rr=length(d)+kn*.028+(fb-.5)*.022,fw=fwidth(rr)*88.,rf=fract(rr*88.);
            float lt=mix(.36,smoothstep(.15,.88,rf)*(1.-smoothstep(.92,1.,rf)),clamp(1.35-fw*2.,0.,1.));
            vec3 wc=col*(.84+.58*fb)*(1.14-.36*lt)*(.84+.30*fa)*mix(1.10,1.75,sd)*mix(vec3(1.05,1.,.93),vec3(.97,1.,1.04),fract(sd*7.));
            // Sun and sand turn the open grain silver; the late wood keeps its brown.
            wc+=.010;float gy=smoothstep(.30,.75,g1.r+.25*fb)*(1.-.5*lt)*(.34+.30*max(0.,normalize(vUpN).y));
            wc=mix(wc,(dot(wc,vec3(.4,.45,.15))*1.25+.018)*vec3(1.05,.98,.88),gy);
            float pit=0.,tone=clamp(dot(col,vec3(.21,.72,.07))/.11,0.,1.3);
            if(coded){
              // Years of sun: tan where the wood is sound, silver where it has opened, dark in the pores
              vec3 old=mix(vec3(.450,.305,.175),vec3(.390,.325,.250),smoothstep(.38,.66,g1.r*.7+fb*.5+.25*(sd-.5)));
              old*=(.42+.50*tone)*(.36+1.02*fb)*(.72+.52*fa)*(1.26-.52*lt)*(.60+.70*fract(sd*5.))*mix(vec3(1.),col/max(dot(col,vec3(.21,.72,.07)),.001),.16);
              wc=mix(wc,old,.58+.24*fract(sd*11.)+.16*max(0.,normalize(vUpN).y));
              // Adze scallops along the faces of the squared pieces
              float ad=fract(u/.115+.35*sin(d.x*31.+d.y*23.+sd*9.)+sd*6.);pit=ad*(1.-ad)*4.*step(.4,fract(sd*13.))*(1.-en)*smoothstep(.012,.003,px);
              wc*=1.08-.14*pit;
              // Handled and knocked arrises show clean wood, with dirt beside them
              float rb=edge*smoothstep(.30,.62,g2.r+.4*fb);wc*=1.-.30*edge*(1.-rb);wc=mix(wc,vec3(.44,.300,.180)*(.70+.5*fa)*(.7+.35*tone),rb*.72);
              wc=mix(wc,vec3(.47,.315,.195)*(.62+.5*g2.r+.3*fa),dusty*.66*smoothstep(.95,.02,vO.y+(g1.r-.5)*1.5+(fa-.5)*.35));
            }
            wc=mix(wc,wc*vec3(.36,.27,.22),kc*(1.-en)*.9);wc*=1.-.30*kn*(1.-kc);
            float rd=abs(sin(atan(d.y,d.x)*3.5+sd*9.+fb*2.));ck=max(ck,en*(1.-smoothstep(.02,.10,rd))*step(.006,length(d))*.8);
            wc*=mix(1.,.66+.2*g2.a,en);wc*=1.-.62*ck;
            diffuseColor.rgb=wc;// Screen-space relief breaks into 2x2 blocks once the fibre nears a pixel, so it goes first.
            rel=(fa*.0016-ck*.0030-lt*.0008)*smoothstep(.0030,.0010,px)+fb*.0030*smoothstep(.0080,.0015,px)+kn*.002-pit*.0026;
          }
        }
      }else if(stone||salt||hide){
        cl=0.;float nr=smoothstep(.030,.004,length(fwidth(vO)));g3=mix(g2,TP(6.3),nr*.6);
        if(stone){
          // Bedded sandstone, pitted by blown sand and streaked by the few rains
          float bd=texture2D(tN,vec2(g1.r*.10+vO.x*.03+vO.z*.03,vO.y*.62)).r;
          diffuseColor.rgb*=(.76+.48*bd)*(.86+.28*g3.a)*mix(vec3(1.05,.98,.90),vec3(.97,1.,1.05),g1.r);
          float pit=smoothstep(.60,.74,g3.r)*smoothstep(.35,.6,g1.r);diffuseColor.rgb*=1.-.36*pit;
          rel=g3.r*.006+g3.a*.0012+bd*.012-pit*.006;
        }else if(salt){diffuseColor.rgb*=(.80+.30*g3.r)*(.90+.18*g3.a);rel=g3.r*.007+g3.a*.0022+g2.g*.002;
          // Crystal faces that catch the sun, gone before they are smaller than a pixel
          vec3 sc=floor(vO*170.);float gl=fract(sin(dot(sc,vec3(12.99,78.23,37.72)))*43758.5),fl=dot(normalize(vViewPosition),normalize(fract(vec3(gl,gl*57.,gl*131.))-.5));
          glint=step(.90,gl)*smoothstep(.88,.985,fl)*nr*7.;diffuseColor.rgb*=mix(vec3(1.),vec3(.93,.86,.80),smoothstep(.52,.70,g1.r));}
        else{
          // Short hair lying back along the flanks
          vec4 fr=mix(texture2D(tN,vec2(vO.x*4.1,(vO.z+vO.y*.35)*.5)),texture2D(tN,vec2(vO.y*4.1+vO.z*1.3,(vO.z+vO.y*.35)*.5)),smoothstep(.3,.6,bw.x));
          diffuseColor.rgb*=(.36+.70*fr.a+.62*fr.r)*(.62+.76*g1.r);g2.r=mix(g2.r,.75-.5*fr.r,.8);rel=(fr.a*.0013+fr.r*.0022)*smoothstep(.008,.002,length(fwidth(vO)))-g3.r*.0012;
        }
      }else if(cl>.5){
        if(abs(w-.121)<.0025){
          // Homespun linen: slubs run both ways through the weave
          #define SL(q) (texture2D(tN,vO.yz*q).a*bw.x+texture2D(tN,vO.xz*q).a*bw.y+texture2D(tN,vO.xy*q).a*bw.z)
          float s1=SL(vec2(.13,2.3)),s2=SL(vec2(2.3,.13));g3=vec4(mix(g2.r,(s1+s2)*.5,.45));ln=.5+(max(s1,s2)-.62)*.62;float ds=dot(normalize(vUpN),sun);if(w>.1205)glow=(w>.1215?.34*smoothstep(.45,-.6,ds):max(0.,-ds))*(.45+.75*ln);g3.r=.5+(g3.r-.5)*.22;ln=.5+(ln-.5)*1.5;rel=-.0012*ln;g2=mix(g2,vec4(.5),.6);
        }else{g3=TP(6.3);ln=dot((texture2D(pL,vO.yz*3.1)*bw.x+texture2D(pL,vO.xz*3.1)*bw.y+texture2D(pL,vO.xy*3.1)*bw.z).rgb,vec3(1.));ln=clamp((ln-1.15)*1.6+.5,0.,1.);}
        diffuseColor.rgb*=(.72+.5*ln)*(.70+.55*g3.r)*(.90+.20*g3.a);
      }else if(vM.y>.01)g3=TP(6.3);
      // Cut stone and plaster (.022): broad stains and streaks of rain in place of the fine grain, which would show as a pattern on a large wall.
      bool wide=plain&&!coded&&abs(w-.022)<.0008;if(wide){vec4 g0=TP(.043);float run=texture2D(tN,vec2((vO.x+vO.z)*.27,vO.y*.024)).r;diffuseColor.rgb*=(.66+.46*g0.r+.24*g1.r)*mix(1.,.74,smoothstep(.52,.70,run)*(1.-bw.y))*(.93+.14*g2.a);rel=g2.r*.006+g1.r*.012;}
      diffuseColor.rgb*=mix(1.,.62+.76*g2.r,wide?.12:wood||rope||reed?.28:.75);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.20,.085,.045),vec3(.40,.17,.08),g2.a),chip*.85);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.52,.44),rust*.5);
      // Warm alloys keep a burnished edge. Patina dulls the recesses.
      float bronze=step(.76,vM.y)*smoothstep(.08,.23,vColor.r-vColor.b);
      float patina=bronze*smoothstep(.54,.72,g3.r+.14*g2.g);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.088,.132,.089),patina*.42);
      diffuseColor.rgb+=g2.b*.10*vM.y;
      vec2 mu=vec2(atan(vO.x,vO.z)*.155,vO.y)*128.;mu.x+=.5*mod(floor(mu.y),2.);vec2 mc=fract(mu)-.5;float ring=1.-smoothstep(.05,.17,abs(length(mc*vec2(1.,1.15))-.34));float far_=smoothstep(9.,3.,length(vViewPosition));ring=mix(.55,ring,far_);diffuseColor.rgb*=mix(1.,.28+1.0*ring,ml);
      vec2 pu=vec2(atan(vO.x,vO.z)*.075,vO.y)*vec2(34.,26.);vec2 pq=abs(fract(pu)-.5);float ck=smoothstep(.22,.26,pq.x)*.5+smoothstep(.22,.26,pq.y)*.5,fn=smoothstep(.46,.485,max(pq.x,pq.y));diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*mix(vec3(1.25,1.15,1.),vec3(.52,.56,.62),ck),vec3(.42,.16,.11),fn*.75),pl);
      float up=smoothstep(.35,.95,normalize(vUpN).y)*smoothstep(.3,.65,g1.r+g2.a*.2)*min(1.,w*2.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${GATES?'.40,.36,.28':'.62,.38,.27'}),up*${GATES?'.25':'.5'});
      // Char takes the raised patches first and leaves some bare wood between them.
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.016,.016)*(.5+g2.r*2.),clamp(burn*(.45+1.1*smoothstep(.38,.62,g1.r*.6+g2.r*.4)),0.,1.));`)
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {float bh=ring*ml*.0016+rel+(g3.r*.6+ln*.35)*mix(.0,.006,cl)+(g2.r*.010+g2.a*.0008)*w*(1.-cl);vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec3 r1=cross(py,normal),r2=cross(normal,px);float dt=dot(px,r1);vec3 gr=sign(dt)*(dFdx(bh)*r1+dFdy(bh)*r2);normal=normalize(abs(dt)*normal-gr*faceDirection);}`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vM.x+(g2.r-.5)*.35+chip*.3+up*.3-g2.b*.15+patina*.18-bronze*.035,.16,1.);')
     .replace('#include <metalnessmap_fragment>','float metalnessFactor=vM.y*(1.-chip*.7)*(1.-up*.8);')
     .replace('#include <aomap_fragment>','reflectedLight.directDiffuse*=1.+glint;\n#include <aomap_fragment>')
     .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vColor.rgb*(max(vM.z,0.)+glow*vec3(.60,.52,.41))*(1.-burn);')};
  return m}

const few=(n:number,most:number)=>Math.min(n,most);
const q0=new T.Quaternion(),e0=new T.Euler(),m0=new T.Matrix4(),c0=new T.Color(),UP=V(0,1,0);
export class Kit{declare g:Geometry[];constructor(){this.g=[]}
  add(g:Geometry,o:PartOptions={}){g=loosen(g);const {p=[0,0,0],r=[0,0,0],s=1,c=0x777777,ro=.6,m=.3,e=0,w=.6}=o;
    m0.compose(V(...p),o.q||q0.setFromEuler(e0.set(...r as XYZ)),Array.isArray(s)?V(...s):V(s,s,s));g.applyMatrix4(m0);
    const n=g.attributes.position.count,C=new Float32Array(n*3),A=new Float32Array(n*4);c0.set(c);
    for(let i=0;i<n;i++){C[i*3]=c0.r;C[i*3+1]=c0.g;C[i*3+2]=c0.b;A[i*4]=ro;A[i*4+1]=m;A[i*4+2]=e;A[i*4+3]=w}
    g.setAttribute('color',new T.BufferAttribute(C,3));g.setAttribute('aMat',new T.BufferAttribute(A,4));g.deleteAttribute('uv');this.g.push(g);return this}
  // The light path builds every part from fewer faces.
  box(w:number,h:number,d:number,o:PartOptions={}){if(LIGHT)return this.add(new T.BoxGeometry(w,h,d),o);const b=Math.min(w,h,d);return this.add(roundedBox(w,h,d,1,o.b??b*.16),o)}
  cyl(a:number,b:number,h:number,o:PartOptions={},n=14){if(LIGHT)n=few(n,7);return this.add(new T.CylinderGeometry(a,b,h,n,1,o.open||false),o)}
  ball(r:number,o:PartOptions={},n=14){if(LIGHT)n=few(n,6);return this.add(new T.SphereGeometry(r,n,Math.max(6,n*.6|0)),o)}
  tor(R:number,r:number,o:PartOptions={},n=20,arc=6.2832){return this.add(new T.TorusGeometry(R,r,LIGHT?3:7,LIGHT?few(n,12):n,arc),o)}
  lathe(pts:number[][],o:PartOptions={},n=18){if(LIGHT)n=few(n,8);if(pts[0][1]>pts.at(-1)![1])pts=pts.slice().reverse();return this.add(new T.LatheGeometry(pts.map(a=>new T.Vector2(...a)),n),o)}
  tube(pts:number[][],r:number,o:PartOptions={},n?:number){return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),LIGHT?Math.min(n||99,pts.length*2):n||pts.length*5,r,LIGHT?3:7),o)}
  bar(a:number[],b:number[],r:number,o:PartOptions={},n=7){if(LIGHT)n=few(n,4);const A=V(...a),B=V(...b),d=B.clone().sub(A),L=d.length();const q=new T.Quaternion().setFromUnitVectors(UP,d.normalize());
    return this.add(new T.CylinderGeometry(o.r2??r,r,L,n),{...o,p:A.add(B).multiplyScalar(.5).toArray(),q})}
  done(){const g=mergeGeometries(this.g);g.computeBoundingSphere();return g}
  mesh(mat:T.Material,sh=true){const m=new T.Mesh(this.done(),mat);m.castShadow=sh;m.receiveShadow=true;return m}}

// The lighting copy drops the sun disc: the key light already carries it, and a
// second, shadowless sun would warm every shadow that the blue sky should fill.
export function makeSky(fill=false){return new T.Mesh(new T.SphereGeometry(2400,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{sun:U.sun,tN:U.tN,time:U.time,sky:CLOUDS&&!LIGHT?dome:PH.sky,fill:{value:fill?1:0}},
  vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=p.xyww;}',
  fragmentShader:`varying vec3 d;uniform vec3 sun;uniform sampler2D tN,sky;uniform float time,fill;${SKY}
  void main(){vec3 n=normalize(d);vec3 c=skyBase(n,sun);float s=max(dot(n,sun),0.);
  // Advect cloud detail without dragging the sun or horizon along.
  float drift=(1.-smoothstep(.70,.99,s))*smoothstep(.015,.24,n.y);
  vec3 skyDir=normalize(n+drift*vec3(-.14*sin(time*.021),0.,.08*sin(time*.017)));
  float az=(atan(skyDir.z,skyDir.x)-atan(sun.z,sun.x))/6.283185;vec2 su=vec2(${CLOUDS&&!LIGHT?'fract(atan(skyDir.z,skyDir.x)/6.283185)':'fract(az+0.5947)'},clamp(pow(asin(clamp(skyDir.y,0.,1.))/1.570796,.70),.002,.998));
  // Tiled noise frays the photograph finer than its pixels and lets the edges churn.
  vec2 fu=su*vec2(31.,9.)+time*.0009;su+=(vec2(textureLod(tN,fu,2.).r,textureLod(tN,fu.yx+.4,2.).r)-.5)*${CLOUDS&&!LIGHT?'vec2(.0007,.0024)':'vec2(.0014,.0050)'}*(1.-fill);
  ${CLOUDS&&!LIGHT?'vec4 Q=textureLod(sky,su,0.);vec3 q=Q.rgb;Q.a=clamp(Q.a+((textureLod(tN,su*vec2(23.,7.),0.).r*.6+textureLod(tN,su.yx*vec2(19.,61.),0.).r*.4)-.52)*2.6*Q.a*(1.-Q.a),0.,1.);':'vec3 q=textureLod(sky,su,0.).rgb;'}q*=q;q=q/max(1.-q,vec3(.02));q=min(q,vec3(9.))${CLOUDS&&!LIGHT?'':'*vec3(1.40,1.33,1.27)'};
  float hz=smoothstep(.0,.16,n.y);${CLOUDS&&!LIGHT?'c=mix(c,q,Q.a*smoothstep(0.,.03,n.y));':'c=mix(c,q,hz*.94);'}${ARENA&&!LIGHT?'c=mix(skyBase(n,sun),c,.84);':''}if(fill>.5)c=min(c,vec3(1.5))*${HOME?'vec3(.77,1.,1.33)':GATES?'vec3(.72,.95,1.32)':SHIP?'vec3(.86,1.02,1.26)':'vec3(.84,1.,1.28)'};
  ${HOME?summerSun:''}
  gl_FragColor=vec4(c,1.);}`}))}

const tone=new T.Color();
// `thrift` drops the sun shafts and the mirror in the pools.
// `lean` drops multisampling and ambient occlusion. Set it, then size again.
export class Post{
  declare r: T.WebGLRenderer;
  declare w: number;
  declare down: T.ShaderMaterial;
  declare up: T.ShaderMaterial;
  declare gt: T.ShaderMaterial;
  declare bl: T.ShaderMaterial;
  declare air: T.ShaderMaterial;
  declare calm: T.ShaderMaterial;
  declare coc: T.ShaderMaterial;
  declare bokeh: T.ShaderMaterial;
  declare fin: T.ShaderMaterial;
  declare h: number;
  declare was?: boolean;
  declare lean?: boolean;
  declare lens?: number[];
  declare thrift?: boolean;
  declare rt: T.WebGLRenderTarget;
  declare ao: T.WebGLRenderTarget;
  declare ao2: T.WebGLRenderTarget;
  declare fog: T.WebGLRenderTarget;
  declare fog2: T.WebGLRenderTarget;
  declare near: T.WebGLRenderTarget;
  declare near2: T.WebGLRenderTarget;
  declare mips: T.WebGLRenderTarget[];
  constructor(r: T.WebGLRenderer){this.r=r;this.w=0;const S=(v: unknown): T.IUniform=>({value:v});
  this.down=fsm(`varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float first;vec3 g(vec2 o){vec3 c=clamp(texture2D(t,v+o*px).rgb,0.,24.);return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.12):c;}
   void main(){vec3 c=g(vec2(0))*4.+g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1));c+=(g(vec2(-2,0))+g(vec2(2,0))+g(vec2(0,-2))+g(vec2(0,2)))*.5;c/=10.;if(first>.5)c*=smoothstep(1.5,3.6,max(c.r,max(c.g,c.b)));gl_FragColor=vec4(c,1.);}`,{t:S(null),px:S(new T.Vector2()),first:S(0)});
  this.up=fsm(`varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture2D(t,v+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y)));gl_FragColor=vec4(c/16.*.92,1.);}`,{t:S(null),px:S(new T.Vector2())},{blending:T.AdditiveBlending,transparent:true});
  const LZ='uniform sampler2D z;uniform vec2 nf,px;float lz(vec2 u){float d=texture2D(z,u).r;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}';
  this.gt=fsm(`varying vec2 v;uniform vec2 k;${LZ}// Rebuild positions at depth texel centres. Half-resolution fragments sit on
   // texel edges, where rounding would shade flat ground in horizontal bands.
   vec3 P(vec2 u){u=(floor(u/px)+.5)*px;return vec3((u*2.-1.)*k,1.)*lz(u);}
   void main(){vec2 c=(floor(v/px+.25)+.5)*px;vec3 p=P(c);if(p.z>520.){gl_FragColor=vec4(1);return;}vec3 r=P(c+vec2(px.x,0)),l=P(c-vec2(px.x,0)),u=P(c+vec2(0,px.y)),d=P(c-vec2(0,px.y));vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(u.z-p.z)<abs(p.z-d.z)?u-p:p-d;vec3 n=normalize(cross(dy,dx));if(dot(n,p)>0.)n=-n;
   float B=.95+p.z*.012,K=1./(p.z*k.y*2.),a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,o=0.;
   // Alternate a wide ring for form with a tight one for contact.
   for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,R=(i&1)==0?B:B*.27,s=clamp(R*K,3.*px.y,.11);a+=2.39996;vec2 q=c+vec2(cos(a)*px.x/px.y,sin(a))*s*sqrt(f);vec3 w=P(q)-p;float e=dot(w,w);o+=max(0.,dot(w,n)-.004*p.z*.25-.008)/(e+.02*R)*sqrt(e+1e-5)*(1.-smoothstep(0.,R*R*4.,e));}
   gl_FragColor=vec4(vec3(clamp(1.-o/12.*2.3,0.,1.)),1.);}`,{z:S(null),nf:S(new T.Vector2()),px:S(new T.Vector2()),k:S(new T.Vector2())});
  this.bl=fsm(`varying vec2 v;uniform sampler2D t;${LZ}void main(){float c=lz(v),s=0.,w=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){if(abs(x)+abs(y)>2)continue;vec2 u=v+vec2(x,y)*px;float k=exp(-abs(lz(u)-c)/(c*.02+.02));s+=texture2D(t,u).r*k;w+=k;}// Preserve world depth across the first-person depth clear. Two spare 8-bit
    // AO channels hold it for the motion blur here and the soft particles next frame.
    float e=floor(sqrt(max(0.,1.-texture2D(z,v).r))*65535.),h=floor(e/256.);gl_FragColor=vec4(s/w,h/255.,(e-h*256.)/255.,1.);}`,{t:S(null),z:S(null),nf:S(new T.Vector2()),px:S(new T.Vector2())});
  // Sunlight in the dusty air. Each ray is followed to what it hits, and every step asks the shadow map
  // and, beyond it, the map of cliff shadows whether the sun reaches it. x lit air, y all air.
  this.air=fsm(`varying vec2 v;uniform sampler2D sm,rim,tN;uniform mat4 smat,eye;uniform vec2 k;uniform vec3 sun;uniform float time,near;${LZ}
   void main(){vec2 c=(floor(v/px)+.5)*px;vec3 r=vec3((v*2.-1.)*k,-1.);float len=length(r),d=min(lz(c)*len,420.);r=mat3(eye)*r/len;vec3 o=eye[3].xyz;
   float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),lit=0.,all=0.,last=0.;
   for(int i=0;i<STEPS;i++){float f=(float(i)+j)/float(STEPS),t=d*f*sqrt(f),dt=t-last;last=t;vec3 p=o+r*t;
    float mist=texture2D(tN,p.xz*.0045+vec2(-time*.0016,p.y*.004)).r;
    float w=dt*(.00055*exp(-max(p.y,0.)/14.)*(.25+1.5*mist)+.00062*exp(-max(p.y,0.)/60.)${GATES?'+.0016*(.1+1.5*mist)*exp(-max(p.y,0.)/4.5)*exp(-pow((p.z+193.+.185*p.x)/24.,2.))':''})*exp(-t*.0022),s=1.;
    vec4 q=smat*vec4(p,1.);if(near>.5&&all3(q.xyz)){s=step(q.z-.0006,unpackRGBAToDepth(texture2D(sm,q.xy)));}
    vec2 e=(p.xz-vec2(0.,-150.))/1500.+.5;if(e.x>0.&&e.y>0.&&e.x<1.&&e.y<1.)s*=smoothstep(-2.5,2.5,p.y-texture2D(rim,e).r);
    // Gaps in the clouds break the light into beams that all lean the way of the sun.
    vec2 b=p.xz-sun.xz/sun.y*p.y;b=vec2(dot(b,vec2(.8,-.6)),dot(b,vec2(.6,.8)))-time*vec2(.22,.05);float gap=texture2D(tN,b*vec2(.0042,.0016)).r*.70+texture2D(tN,b*vec2(.013,.006)+.3).r*.30;s*=.06+2.6*smoothstep(.465,.575,gap);
    lit+=w*s;all+=w;}
   float g=dot(r,sun),ph=.06+.40*pow(.5+.5*g,2.5)+.55*pow(max(g,0.),12.);gl_FragColor=vec4(lit*ph,all-lit,0.,1.)${SHIP?'*.22':HOME?'*.64':ARENA?'*.53':''};}`.replace('void main','#include <packing>\n   bool all3(vec3 q){return q.x>0.&&q.y>0.&&q.z>0.&&q.x<1.&&q.y<1.&&q.z<1.;}\n   void main'),{sm:S(null),rim:S(null),tN:U.tN,smat:S(new T.Matrix4()),eye:S(new T.Matrix4()),k:S(new T.Vector2()),sun:U.sun,time:U.time,near:S(1),z:S(null),nf:S(new T.Vector2()),px:S(new T.Vector2())},{defines:{STEPS:matchMedia('(pointer: coarse)').matches&&!SHARP?9:14}});
  this.calm=fsm(`varying vec2 v;uniform sampler2D t;uniform vec2 hp;${LZ}void main(){float c=lz(v),w=0.;vec2 s=vec2(0.);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){if(abs(x)+abs(y)>2)continue;vec2 u=v+vec2(x,y)*hp*1.3;float k=exp(-abs(lz(u)-c)/(c*.06+.05));s+=texture2D(t,u).xy*k;w+=k;}gl_FragColor=vec4(s/w,0.,1.);}`,{t:S(null),hp:S(new T.Vector2()),z:S(null),nf:S(new T.Vector2()),px:S(new T.Vector2())});
  // A wide aperture. The first pass keeps the size of the blur in alpha, below zero in front of the focus.
  // lens: focus in metres, blur behind it, blur before it, blur of the weapon.
  this.coc=fsm(`varying vec2 v;uniform sampler2D t,ao;uniform vec4 lens;uniform float gunOn;${LZ}void main(){vec4 a=texture2D(ao,v);float far=(a.g*65280.+a.b*255.)/65535.,zd=texture2D(z,v).r,c;
   if(gunOn>.5&&zd<.9999)c=-lens.w*smoothstep(.62,.22,.1/(10.-zd*9.99));else{float d=1.-far*far,q=nf.x*nf.y/(nf.y-d*(nf.y-nf.x)),e=1.-lens.x/q;c=e>0.?e*lens.y:max(e*.5,-1.)*lens.z;}
   gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(14.)),clamp(c,-1.,1.));}`,{t:S(null),ao:S(null),lens:S(new T.Vector4()),gunOn:S(0),z:S(null),nf:S(new T.Vector2()),px:S(new T.Vector2())});
  this.bokeh=fsm(`varying vec2 v;uniform sampler2D t;uniform vec2 rad;void main(){vec4 c=texture2D(t,v);vec3 s=c.rgb;float w=1.,cover=0.,j=6.2831853*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
   for(int i=0;i<TAPS;i++){float f=sqrt((float(i)+.5)/float(TAPS)),a=float(i)*2.3999632+j;vec4 q=texture2D(t,v+vec2(cos(a),sin(a))*rad*f);
    // what is sharp and behind does not smear over the blur, and what is blurred in front does spread
    float r=q.a>c.a?min(abs(q.a),abs(c.a)):abs(q.a),k=smoothstep(f-.18,f+.04,r);s+=q.rgb*k;w+=k;if(q.a<-.03)cover+=k;}
   gl_FragColor=vec4(s/w,max(smoothstep(.02,.14,abs(c.a)),smoothstep(.05,.5,cover/float(TAPS)*2.)));}`,{t:S(null),rad:S(new T.Vector2())},{defines:{TAPS:matchMedia('(pointer: coarse)').matches&&!SHARP?18:36}});
  this.fin=fsm(`uniform sampler2D rays,soft;uniform float softOn,raysOn,lean;uniform sampler2D ao,dz;uniform float gunOn,blur,exposure;uniform mat4 iVP,pVP;uniform vec2 pxl;varying vec2 v;uniform sampler2D t,b;uniform float time,asp,hurt,dark,flash,kick;uniform vec2 sunP;uniform float sunV;
   // AgX: highlights bleach smoothly toward white instead of clipping by channel.
   vec3 film(vec3 c){c=mat3(.842479,.0423282,.0423757,.0784336,.878469,.0784336,.0792237,.0791661,.879143)*c*exposure;
    c=clamp((log2(max(c,1e-6))+12.47393)/16.5,0.,1.);vec3 q=c*c,w=q*q;c=15.5*w*q-40.14*w*c+31.96*w-6.868*q*c+.4298*q+.1191*c-.00232;
    c=pow(max(c,0.),vec3(${GRADE.curve}));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,${GRADE.colour});
    return mat3(1.196879,-.0528969,-.0529716,-.0980209,1.151903,-.0980434,-.0990297,-.0989612,1.151074)*c;}
   void main(){
    vec2 u=v;
    float ca=hurt*.003+kick*.002;vec2 cd=(v-.5)*ca*2.;
    // The channels only separate during recoil or a hit. Otherwise fetch the
    // original once. Clamp negative edge samples before they bleed into bloom.
    vec3 c=texture2D(t,u).rgb;
    if(ca>0.)c.rb=vec2(texture2D(t,u+cd).r,texture2D(t,u-cd).b);
    c=max(c,0.);
    vec4 world=texelFetch(ao,min(ivec2(gl_FragCoord.xy)/2,textureSize(ao,0)-1),0);float far=(world.g*65280.+world.b*255.)/65535.;float zd=texture2D(dz,u).r;bool isGun=gunOn>.5&&zd<.9999;
    if(!isGun){vec4 w=iVP*vec4(u*2.-1.,(gunOn>.5?1.-far*far:zd)*2.-1.,1.);w/=w.w;vec4 q=pVP*w;vec2 mv=(u-(q.xy/q.w*.5+.5))*blur;float ml=length(mv*vec2(asp,1.));mv*=min(1.,.045/max(ml,1e-5));
     if(ml>.0012){float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5;vec3 a=c;for(int i=1;i<10;i++){vec2 o=mv*((float(i)+j)/9.-.5);a+=min(texture2D(t,u+o).rgb,vec3(12.));}c=a/10.;}
     else if(lean>.5){// without multisampling, blur along the edges and leave the rest alone
      vec3 W=vec3(.3,.6,.1);
      #define LM(o) sqrt(dot(min(texture2D(t,u+(o)*pxl).rgb,vec3(4.)),W))
      float nw=LM(vec2(-1.,-1.)),ne=LM(vec2(1.,-1.)),sw=LM(vec2(-1.,1.)),se=LM(vec2(1.,1.)),mm=sqrt(dot(min(c,vec3(4.)),W)),lo=min(mm,min(min(nw,ne),min(sw,se))),hi=max(mm,max(max(nw,ne),max(sw,se)));
      if(hi-lo>max(.045,hi*.09)){vec2 dr=vec2((sw+se)-(nw+ne),(nw+sw)-(ne+se));float rd=max((nw+ne+sw+se)*.03,.008);dr=clamp(dr/(min(abs(dr.x),abs(dr.y))+rd),-6.,6.)*pxl;
       vec3 A=.5*(texture2D(t,u-dr/6.).rgb+texture2D(t,u+dr/6.).rgb),Bb=A*.5+.25*(texture2D(t,u-dr*.5).rgb+texture2D(t,u+dr*.5).rgb);float lb=sqrt(dot(min(Bb,vec3(4.)),W));c=max(lb<lo||lb>hi?A:Bb,0.);}}
     else{
      // Keep texture in stone and cloth without ringing thin ropes and branches
      // against the sky. The four neighbours already used for sharpening give
      // a local brightness range, independent of this location's exposure.
      vec3 a=texture2D(t,u+vec2(pxl.x,0)).rgb,bx=texture2D(t,u-vec2(pxl.x,0)).rgb;
      vec3 d=texture2D(t,u+vec2(0,pxl.y)).rgb,e=texture2D(t,u-vec2(0,pxl.y)).rgb;
      vec3 lo=min(c,min(min(a,bx),min(d,e))),hi=max(c,max(max(a,bx),max(d,e)));
      vec3 W=vec3(.3,.6,.1);
      float contrast=dot(hi-lo,W)/(.03+dot(hi+lo,W));
      float gain=mix(.45,.04,smoothstep(.18,.68,contrast));
      c=max(c+clamp((c-(a+bx+d+e)*.25)*gain,-.22*c,.30*c),0.);
     }}
    if(softOn>.5){vec4 so=texture2D(soft,u);c=mix(c,so.rgb,so.a);}float oc=isGun?1.:texture2D(ao,u).r;float lm=dot(c,vec3(.3,.6,.1));c*=mix(vec3(1.),mix(vec3(${GRADE.occlusion}),vec3(1.),oc),1.-.65*smoothstep(.5,1.5,lm));if(raysOn>.5&&!isGun){vec2 ry=texture2D(rays,u).xy;c=c*(1.-.75*(1.-exp(-max(ry.y,0.)*2.2)))+vec3(${GRADE.rays})*ry.x${GRADE.mist};}
    vec3 bl=texture2D(b,u).rgb;c+=bl*${GRADE.bloom};
    if(sunV>0.){vec2 d=(sunP-v)/8.;vec3 g=vec3(0);vec2 p=v;for(int i=0;i<8;i++){g+=min(texture2D(b,p).rgb,vec3(3.));p+=d;}c+=g/8.*vec3(1.,.72,.45)*${HOME?'.045':'.14'}*sunV;}
    c*=1.-${GRADE.edge}*smoothstep(.35,1.05,length((v-.5)*vec2(1.25,1.1))*1.25);
    // Warm key, cool sky fill.
    float tone=dot(c,vec3(.3,.6,.1));c*=mix(vec3(${GRADE.shade}),mix(vec3(1.),vec3(${GRADE.light}),smoothstep(.5,1.4,tone)),smoothstep(.02,.42,tone));
    c+=flash*vec3(1.,.8,.55);float l=dot(c,vec3(.3,.6,.1));
    c=mix(c,vec3(l*.42,l*.07,l*.06)+vec3(.05,0.,.0),hurt*smoothstep(.25,.85,length(v-.5)*1.3));
    // Death mutes the colours and closes in like the hit effect, in black.
    c=mix(c,mix(c,vec3(dot(c,vec3(.3,.6,.1))),.97)*.46*(1.-.97*smoothstep(.2,.8,length(v-.5)*1.3)),dark);
    c=film(max(c,0.));
    c+=(fract(sin(dot(gl_FragCoord.xy+mod(time*60.,97.),vec2(12.9898,78.233)))*43758.5453)-.5)*.012;gl_FragColor=vec4(c,1.);}`,
   {rays:S(null),soft:S(null),softOn:S(0),raysOn:S(0),lean:S(0),exposure:S(GRADE.exposure),blur:S(.5),iVP:S(new T.Matrix4()),pVP:S(new T.Matrix4()),pxl:S(new T.Vector2()),ao:S(null),dz:S(null),gunOn:S(0),t:S(null),b:S(null),time:U.time,asp:S(1),hurt:S(0),dark:S(0),flash:S(0),kick:S(0),sunP:S(new T.Vector2()),sunV:S(0)})}
  size(w: number,h: number){if(w===this.w&&h===this.h&&this.was===this.lean)return;this.w=w;this.h=h;this.was=this.lean;this.rt?.dispose();this.mips?.forEach(m=>m.dispose());
    const o={type:T.HalfFloatType,depthBuffer:false};
    this.rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:this.lean?0:w*h>1600000?2:4});this.rt.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);this.ao?.dispose();this.ao2?.dispose();const a={depthBuffer:false};this.ao=new T.WebGLRenderTarget(w>>1,h>>1,a);this.ao2=new T.WebGLRenderTarget(w>>1,h>>1,a);this.fog?.dispose();this.fog2?.dispose();this.near?.dispose();this.near2?.dispose();if(!this.lean){this.fog=new T.WebGLRenderTarget(w/3|0,h/3|0,o);this.fog2=new T.WebGLRenderTarget(w/3|0,h/3|0,o);this.near=new T.WebGLRenderTarget(w>>1,h>>1,o);this.near2=new T.WebGLRenderTarget(w>>1,h>>1,o)}this.mips=[];for(let i=1;i<=5;i++)this.mips.push(new T.WebGLRenderTarget(Math.max(2,w>>i),Math.max(2,h>>i),{...o,depthBuffer:false}))}
  // half-resolution ambient occlusion, taken before the arbalest is drawn
  occl(cam: T.PerspectiveCamera){const u=this.gt.uniforms,b=this.bl.uniforms,t=Math.tan(cam.fov*Math.PI/360);u.z.value=b.z.value=this.rt.depthTexture;u.nf.value.set(cam.near,cam.far);b.nf.value.copy(u.nf.value);u.k.value.set(t*cam.aspect,t);u.px.value.set(1/this.w,1/this.h);b.px.value.set(2/this.w,2/this.h);if(this.lean){this.r.setRenderTarget(this.ao);this.r.getClearColor(tone);const a=this.r.getClearAlpha();this.r.setClearColor(0xffffff,1);this.r.clear();this.r.setClearColor(tone,a)}else pass(this.r,this.gt,this.ao);b.t.value=this.ao.texture;pass(this.r,this.bl,this.ao2);this.fin.uniforms.ao.value=U.depth.value=this.ao2.texture;this.fin.uniforms.dz.value=this.rt.depthTexture}
  // Taken with the ambient occlusion, while the depth is still that of the world.
  shafts(cam: T.PerspectiveCamera,sun: T.DirectionalLight,rim: T.Texture | null | undefined){const on=!this.lean&&!this.thrift&&!!sun.shadow.map&&!!rim;this.fin.uniforms.raysOn.value=on?1:0;if(!on)return;const u=this.air.uniforms,b=this.calm.uniforms,t=Math.tan(cam.fov*Math.PI/360);
    u.z.value=b.z.value=this.rt.depthTexture;u.nf.value.set(cam.near,cam.far);b.nf.value.copy(u.nf.value);u.px.value.set(1/this.w,1/this.h);b.hp.value.set(3/this.w,3/this.h);u.k.value.set(t*cam.aspect,t);u.eye.value.copy(cam.matrixWorld);u.smat.value.copy(sun.shadow.matrix);u.sm.value=sun.shadow.map!.texture;u.rim.value=rim;
    pass(this.r,this.air,this.fog);b.t.value=this.fog.texture;pass(this.r,this.calm,this.fog2);this.fin.uniforms.rays.value=this.fog2.texture}
  // Depth of field, only while a view asks for it.
  blur(cam: T.PerspectiveCamera,lens: number[] | false){const on=!this.lean&&!!lens;this.fin.uniforms.softOn.value=on?1:0;if(!on)return;const u=this.coc.uniforms,k=this.h*.020;u.t.value=this.rt.texture;u.z.value=this.rt.depthTexture;u.ao.value=this.ao2.texture;u.nf.value.set(cam.near,cam.far);u.gunOn.value=this.fin.uniforms.gunOn.value;u.lens.value.fromArray(lens);
    pass(this.r,this.coc,this.near);this.bokeh.uniforms.t.value=this.near.texture;this.bokeh.uniforms.rad.value.set(k/this.w,k/this.h);pass(this.r,this.bokeh,this.near2);this.fin.uniforms.soft.value=this.near2.texture}
  render(){const r=this.r,M=this.mips,d=this.down.uniforms,u=this.up.uniforms,f=this.fin.uniforms;let s=this.rt;
    M.forEach((m,i)=>{d.t.value=s.texture;d.px.value.set(1/s.width,1/s.height);d.first.value=i?0:1;pass(r,this.down,m);s=m});
    const ac=r.autoClear;r.autoClear=false;for(let i=M.length-1;i>0;i--){u.t.value=M[i].texture;u.px.value.set(1/M[i].width,1/M[i].height);pass(r,this.up,M[i-1])}r.autoClear=ac;
    f.lean.value=this.lean?1:0;f.t.value=this.rt.texture;f.b.value=M[0].texture;f.asp.value=this.w/this.h;f.pxl.value.set(1/this.w,1/this.h);pass(r,this.fin,null)}}
