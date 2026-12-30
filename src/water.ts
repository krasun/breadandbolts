// Shallow brine that stands in two hollows of the salt pan. It mirrors the arches, palms and cliffs
// with a second, clipped drawing of the scene, taken only while a pool is in view. Weak cards and
// phones reflect the sky alone, unless they draw Full graphics. The hollows are part of the old ground, so nobody's path changes.
import * as T from 'three';
import {U,SKY,clamp} from './core.ts';
import {FILM,LIGHT} from './light.ts';
import {GATES,SHIP,LEVEL as BROOK} from './place.ts';
import {SPIRES,SWELL} from './strait.ts';
import type {Flag, Height} from './types.ts';

// Centre, reach and level. The lowest ground lies about fifteen and thirty centimetres under water.
export const POOLS=SHIP?[{x:0,z:-170,r:330,y:0}]:GATES?[{x:0,z:-193,r:150,y:BROOK}]:[{x:50,z:-113,r:27,y:.135},{x:51,z:-182,r:33,y:.335}];
const LEVEL=SHIP?0:GATES?BROOK:.2; // one mirror serves both: from afar nobody sees ten centimetres
let ground: Height | null=null;
// The river runs west. White water gathers where it is shallow and in long streaks that the current draws out.
const RAPIDS=`float s1=texture2D(tN,vec2(p.x+time*1.5,p.y)*vec2(.045,.33)).r,s2=texture2D(tN,vec2(p.x+time*2.1,p.y)*vec2(.13,.71)+.3).r,s3=texture2D(tN,vec2(p.x+time*1.7,p.y)*vec2(.62,2.7)).r,s4=texture2D(tN,vec2(p.x+time*1.3,p.y)*vec2(.34,.52)+.6).r;
 // steps in the bed, where the whole stream breaks up, and calmer runs between them
 float step0=smoothstep(.50,.62,texture2D(tN,vec2(p.x*.0105+p.y*.004,.37)).r),line=s1*.45+s2*.35+s4*.2;
 float white=smoothstep(.20,.02,d+(s4-.5)*.22)*smoothstep(.44,.60,s2*.5+s3*.5)*.9+smoothstep(mix(.60,.485,step0),mix(.72,.62,step0),line)*(.35+.5*step0)*smoothstep(.0,.10,d);
 white=clamp(white,0.,1.)*smoothstep(.26,.58,s3*.75+white*.22);
 c=mix(c,vec3(.50,.54,.58)*(.50+.7*s3),white*.75);a=max(a,white*.78);`;
// Clear over the sand, turquoise over the shelf, then the deep blue of the strait. Weed darkens the shelf in patches.
const DEEP='mix(mix(vec3(.10,.50,.47),vec3(.012,.225,.30),smoothstep(.25,1.7,bed+weed)),vec3(.0035,.052,.128),smoothstep(1.3,5.2,bed+weed*1.6))*(.80+.36*gust)+vec3(.0,.070,.075)*smoothstep(.02,.34,sw.x+chop.x*.5)*(.4+.6*pow(.5+.5*dot(e,sun),2.))';
// Short waves ride on the long ones. Each is [height, length, way x, way z, speed], with a crest sharper than its trough.
const CHOP=[[.082,6.1,.86,.51],[.056,3.7,.99,-.12],[.036,2.3,.55,.83]].map(([a,l,x,z])=>{const k=6.2832/l;return `q=(p.x*${(x*k).toFixed(4)}+p.y*${(z*k).toFixed(4)})+bend*${(1.1+2/l).toFixed(2)}-time*${(Math.sqrt(9.8*k)*.9).toFixed(4)};o=exp(sin(q)-1.)*${a};s+=vec3(o,o*cos(q)*vec2(${(x*k).toFixed(4)},${(z*k).toFixed(4)}));`}).join('');
// Foam: waves that break on the beach one behind another and leave lace, white water round the rocks, and crests where the wind blows.
const SURF=`float f1=texture2D(tN,p*.19+time*vec2(.016,-.010)).r,f2=texture2D(tN,p*.83+time*vec2(-.03,.02)).r,net=1.-smoothstep(.0,.075,abs(f1*.55+f2*.45-.49));
 float roll=bed*1.15+time*.13+(wide-.5)*2.2,w=fract(roll),brk=smoothstep(.62,.985,w)*smoothstep(1.,.985,w),lace=max(net*.8,smoothstep(.50,.66,f1*.5+f2*.5));
 float near1=smoothstep(1.9,.25,bed),white=near1*(brk*(.55+.45*smoothstep(.36,.52,f2))+smoothstep(.0,.62,w)*lace*.55)+smoothstep(.20,.02,bed+(f2-.5)*.22)*.8;
 float wash=surf*(.55+.45*sin(time*1.1+wide*21.+sw.x*9.));white+=smoothstep(.62-.52*wash,.78-.40*wash,f1*.5+f2*.5+.10*net)*smoothstep(.02,.4,surf)*1.1;
 // whitecaps are short, lie along a crest and trail a little lace behind it
 float cap=smoothstep(.142,.178,chop.x+sw.x*.05)*smoothstep(.50,.60,wide*.62+f1*.38)*smoothstep(.40,.60,f2+.25*net);white+=cap*smoothstep(.25,.8,gust)*smoothstep(1.2,3.,bed)*smoothstep(330.,110.,far)*.85;
 white=clamp(white,0.,1.);c=mix(c,vec3(.80,.87,.89)*(.46+.8*f2),white*.92);a=max(a,white*.92);`;
// How deep the water is at a point, or nil.
export function depthAt(x: number,z: number){for(const p of POOLS)if((x-p.x)**2+(z-p.z)**2<p.r*p.r){const d=p.y-ground!(x,z);if(d>.015)return d}return 0}

export interface Water extends T.Mesh<T.BufferGeometry,T.ShaderMaterial>{
  reflect?:(R: T.WebGLRenderer,cam: T.PerspectiveCamera,w: number,h: number,on: boolean,calm: Flag | undefined)=>void;
}
// Which ground stands under water: corners, depths and triangles. For the river that takes a while, so a worker does it.
// S: how much white water stands there, because rock is close.
export interface Flood{P:Float32Array;D:Float32Array;I:Uint32Array;S?:Float32Array}
// The sea is one sheet, fine where the boats row and coarse towards the horizon.
function sea(height: Height): Flood{
  const nx=LIGHT?130:300,nz=LIGHT?64:130,X=(i: number)=>{const u=i/(nx-1)*2-1;return 640*Math.sign(u)*(.34*Math.abs(u)+.66*Math.abs(u)**3)},Z=(j: number)=>-62-j/(nz-1)*248;
  const P=new Float32Array(nx*nz*3),D=new Float32Array(nx*nz),S=new Float32Array(nx*nz),I: number[]=[];
  for(let j=0,k=0;j<nz;j++)for(let i=0;i<nx;i++,k++){const x=X(i),z=Z(j);P[k*3]=x;P[k*3+2]=z;D[k]=-height(x,z)}
  // The bed falls away at a rock and slopes gently at a beach.
  for(let j=0,k=0;j<nz;j++)for(let i=0;i<nx;i++,k++){const x=P[k*3],z=P[k*3+2];if(D[k]<-1||Math.abs(x)>420)continue;let s=0;
    for(let v=Math.max(0,j-3);v<=Math.min(nz-1,j+3);v++)for(let u=Math.max(0,i-3);u<=Math.min(nx-1,i+3);u++){const q=v*nx+u,rise=Math.min(.3,D[k])-D[q];if(rise<.6)continue;const l=Math.hypot(P[q*3]-x,P[q*3+2]-z);if(rise>l*.42)s=Math.max(s,1.35-l*.24)}
    for(const [a,b,r] of SPIRES){const d=Math.hypot(x-a,z-b)-r*.95;if(d<5)s=Math.max(s,1-Math.max(0,d-1)/4)}S[k]=Math.min(1,s)}
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const k=j*nx+i,c=[k,k+1,k+nx,k+nx+1];if(c.every(q=>D[q]<-.5))continue;I.push(k,k+1,k+nx,k+1,k+nx+1,k+nx)}
  return{P,D,S,I:new Uint32Array(I)}
}
export function flood(height: Height): Flood{
  if(SHIP)return sea(height);
  const P: number[]=[],D: number[]=[],I: number[]=[],step=LIGHT?1.5:GATES?.9:.6;
  for(const p of POOLS){
    // flood out from the deepest point, so other hollows within reach stay dry
    const n=Math.ceil(p.r*2/step)+1,X=(i: number)=>p.x+(i-(n-1)/2)*step,Z=(j: number)=>p.z+(j-(n-1)/2)*step,d=new Float32Array(n*n),wet=new Uint8Array(n*n);let low=0;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i,x=X(i),z=Z(j);d[k]=Math.hypot(x-p.x,z-p.z)<p.r?p.y-height!(x,z):-1;if(d[k]>d[low])low=k}
    const open=[low];wet[low]=1;while(open.length){const k=open.pop(),i=k!%n,j=k!/n|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b,q=v*n+u;if(u<0||v<0||u>=n||v>=n||wet[q]||d[k!]<-.03)continue;wet[q]=1;open.push(q)}}
    const at=new Int32Array(n*n).fill(-1),put=(k: number)=>{if(at[k]<0){at[k]=P.length/3;const x=X(k%n),z=Z(k/n|0);P.push(x,p.y,z);D.push(d[k])}return at[k]};
    for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const k=j*n+i,c=[k,k+n,k+1,k+n+1];if(!c.every(q=>wet[q]&&d[q]>-.9)||c.every(q=>d[q]<0))continue;const[a,b,e,f]=c.map(put);I.push(a,b,e,e,b,f)}
  }
  return{P:new Float32Array(P),D:new Float32Array(D),I:new Uint32Array(I)}
}
export function pools(scene: T.Scene,height: Height,{P,D,I,S}=flood(height)){
  ground=height;const box=new T.Box3().setFromArray(P);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('deep',new T.BufferAttribute(D,1));if(S)g.setAttribute('foam',new T.BufferAttribute(S,1));g.setIndex(new T.BufferAttribute(I,1));
  const uniforms={sun:U.sun,time:U.time,fogD:U.fogD,tM:U.tM,tN:U.tN,mirror:{value:null as T.Texture | null},place:{value:new T.Matrix4()},on:{value:0}};
  const water: Water=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,premultipliedAlpha:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms,defines:LIGHT?{LIGHT:1}:{},
    vertexShader:`${SHIP?'uniform float time;attribute float foam;varying float surf;'+SWELL:''}attribute float deep;varying float d;varying vec3 w;varying vec4 q;uniform mat4 place;void main(){${SHIP?'surf=foam;':''}d=deep;w=position;q=place*vec4(position,1.);${SHIP?'w.y+=swell(position.xz,time).x*calm(deep);':''}gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying float d;varying vec3 w;varying vec4 q;uniform vec3 sun;uniform float time,fogD,on;uniform sampler2D tM,tN,mirror;${SKY}${LIGHT?FILM:''}${SHIP?'varying float surf;'+SWELL+`
vec3 chops(vec2 p,float bend){vec3 s=vec3(0.);float q,o;${CHOP}return s;}`:''}
void main(){
 vec3 e=w-cameraPosition;float far=length(e);e/=far;
 // two trains of ripples, and cat's paws where the wind touches down
 vec2 p=w.xz;float gust=smoothstep(.42,.62,texture2D(tN,p*.012+time*vec2(-.006,.002)).r);
 vec2 r=(texture2D(tM,p*.21+time*vec2(-.020,.007)).zw+texture2D(tM,p*.47+vec2(.3)+time*vec2(-.031,-.012)).zw-1.)*mix(${SHIP?'.12':'.05'},.20,gust);
 ${SHIP?`float wide=texture2D(tN,p*.031+time*vec2(.007,.003)).r;vec3 sw=swell(p,time)*calm(d),chop=chops(p,(wide-.5)*6.)*calm(d)*(.45+.85*gust);r=r*1.35+(texture2D(tM,p*1.37+time*vec2(-.09,.05)).zw-.5)*.42*smoothstep(70.,8.,far);r*=mix(1.,.55,smoothstep(60.,400.,far));r-=sw.yz*mix(1.3,.7,smoothstep(60.,300.,far))+chop.yz*mix(1.5,.5,smoothstep(40.,260.,far));`:''}${GATES?'r=r*1.15+(texture2D(tM,vec2(p.x+time*1.25,p.y)*vec2(.16,.43)).zw+texture2D(tM,vec2(p.x+time*1.7,p.y)*vec2(.5,1.1)).xy-1.)*.17*smoothstep(260.,30.,far);':''}vec3 n=normalize(vec3(r.x,1.,r.y));float see=max(-dot(n,e),.02),mir=clamp(.03+.97*pow(1.-see,5.),0.,.96);
 ${SHIP?'mir*=.62;':''}vec3 up=reflect(e,n);up.y=abs(up.y);vec3 c=skyBase(up,sun)*.92;
 #ifndef LIGHT
 if(on>.5){vec2 u=q.xy/q.w+r*vec2(${SHIP?'.16,.42':'.10,.26'})*clamp(8./sqrt(far),.25,1.);c=mix(c,texture2D(mirror,u).rgb,on);}
 #endif
 float glint=pow(max(dot(up,sun),0.),${SHIP?'240.)*4.':'420.)*9.'};${SHIP?`{vec3 u2=reflect(e,normalize(vec3(r.x*.55,1.,r.y*.55)));float lobe=pow(max(dot(u2,sun),0.),36.),sp=texture2D(tN,p*.55+time*vec2(.031,-.019)).a+texture2D(tN,p*.43-time*vec2(.017,.027)).a;glint=glint*.5+lobe*smoothstep(1.22,1.36,sp+chop.x*1.)*mix(5.,2.,smoothstep(20.,200.,far));}`:''}
 // brine is milky green over a pale bed, and goes brown where it runs out
 float bed=max(d,0.),murk=1.-exp(-bed*${SHIP?'1.15':GATES?'4.6':'11.'});${SHIP?'float weed=smoothstep(.50,.60,texture2D(tN,p*.043+.7).r)*1.3*smoothstep(.7,1.6,bed);':''}vec3 body=${SHIP?DEEP:GATES?'mix(vec3(.10,.145,.125),vec3(.024,.105,.118),smoothstep(.05,.42,bed))':'mix(vec3(.30,.21,.13),vec3(.11,.215,.19),smoothstep(.02,.11,bed))'};
 ${SHIP?'// the side of every ripple that faces the sun is lighter, also where you look straight down\n body*=clamp(1.+2.6*dot(n.xz,sun.xz),.5,2.);':''}
 float shore=smoothstep(.0,.022,d+(texture2D(tN,p*.31).r-.5)*.035);
 c=c*mir+vec3(1.,.8,.55)*glint+body*murk*.92*(1.-mir);float a=1.-(1.-mir)*(1.-murk*${SHIP?'.97':'.8'});
 ${SHIP?SURF:GATES?RAPIDS:''}
 vec4 h=air(e,far,fogD,sun);
 #ifdef LIGHT
 c=film(c/max(a,.01))*a;h.rgb=film(h.rgb);
 #endif
 c=mix(c,h.rgb*a,h.a);gl_FragColor=vec4(c,a)*shore;
}`}));
  water.renderOrder=-1;scene.add(water);
  const ball=box.getBoundingSphere(new T.Sphere()),view=new T.Frustum(),M=new T.Matrix4(),crop=new T.Matrix4(),eye=new T.PerspectiveCamera(),v=new T.Vector3(),look=new T.Vector3(),cutter=new T.Plane(),clip=new T.Vector4(),Q=new T.Vector4();let rt: null | T.WebGLRenderTarget=null,hide: T.Object3D[] | null=null,turn=0;
  // Draw the scene as seen from under the water. `calm` is false when frames run late: then every other one is reused.
  water.reflect=(R: T.WebGLRenderer,cam: T.PerspectiveCamera,w: number,h: number,on: boolean,calm: Flag | undefined)=>{
    if(!on){uniforms.on.value=0;if(rt){rt.dispose();rt=null}return}
    M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);view.setFromProjectionMatrix(M);
    if(!view.intersectsSphere(ball)||cam.position.y<LEVEL+.05)return;
    if(!calm&&uniforms.on.value&&(turn=(turn+1)%2))return;
    w=Math.max(2,w>>1);h=Math.max(2,h>>1);if(!rt||rt.width!==w||rt.height!==h){rt?.dispose();rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:2})}
    // loose stones and flat overlays are lost in the ripples
    hide??=scene.children.filter(m=>m===water||m.userData.scatter||m.userData.dry||(m as T.Mesh).isMesh&&((m as T.Mesh).material as T.Material).transparent);
    const from=cam.position;eye.position.set(from.x,2*LEVEL-from.y,from.z);
    look.set(0,0,-1).applyQuaternion(cam.quaternion);look.y=-look.y;v.set(0,1,0).applyQuaternion(cam.quaternion);eye.up.set(v.x,-v.y,v.z);look.add(eye.position);eye.lookAt(look);
    eye.near=cam.near;eye.far=cam.far;eye.updateMatrixWorld();eye.projectionMatrix.copy(cam.projectionMatrix);
    uniforms.place.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // only the part of the picture that the pools can show
    let x0=1,x1=0,y0=1,y1=0;for(let i=0;i<8;i++){Q.set(i&1?box.max.x:box.min.x,LEVEL,i&2?box.max.z:box.min.z,1).applyMatrix4(uniforms.place.value);if(Q.w<.1){x0=y0=0;x1=y1=1;break}x0=Math.min(x0,Q.x/Q.w);x1=Math.max(x1,Q.x/Q.w);y0=Math.min(y0,Q.y/Q.w);y1=Math.max(y1,Q.y/Q.w)}
    const m=.05;x0=clamp(x0-m);x1=clamp(x1+m);y0=clamp(y0-m);y1=clamp(y1+m);if(x1<=x0||y1<=y0)return;
    // cut away what lies under the surface (Lengyel's oblique near plane)
    cutter.setFromNormalAndCoplanarPoint(v.set(0,1,0),look.set(0,LEVEL-.02,0)).applyMatrix4(eye.matrixWorldInverse);clip.set(cutter.normal.x,cutter.normal.y,cutter.normal.z,cutter.constant);
    const e=eye.projectionMatrix.elements;Q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);clip.multiplyScalar(2/clip.dot(Q));e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    const was=hide.map(o=>o.visible);for(const o of hide)o.visible=false;
    // The camera is narrowed to that part, so whatever stands outside it is culled and never sent.
    const X=x0*w|0,Y=y0*h|0,W=Math.min(w-X,Math.ceil((x1-x0)*w)),H=Math.min(h-Y,Math.ceil((y1-y0)*h)),kx=w/W,ky=h/H;
    crop.set(kx,0,0,kx-1-2*X/W,0,ky,0,ky-1-2*Y/H,0,0,1,0,0,0,0,1);eye.userData.tall=cam.projectionMatrix.elements[5];eye.projectionMatrix.premultiply(crop);eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    rt.scissorTest=true;rt.scissor.set(X,Y,W,H);rt.viewport.set(X,Y,W,H);
    R.setRenderTarget(rt);R.autoClear=true;R.render(scene,eye);hide.forEach((o,i)=>{o.visible=was[i]});
    uniforms.mirror.value=rt.texture;uniforms.on.value=1
  };
  return water
}
// The bank: how wet the ground is and where salt has dried in a crust, for the ground's own shader.
export const BANK=SHIP?`{float dw=vW.y+(b.r-.5)*.12;wet=smoothstep(.42,.05,dw+.18*sin(driftTime*.6+p.x*.05))*(1.-wall);col*=mix(1.,.66,wet);if(dw<-.1){float ca=texture2D(tN,p*.19+driftTime*.013).r,cb=texture2D(tN,p*.23-driftTime*.011).a;col*=1.+smoothstep(-.1,-.6,dw)*smoothstep(-4.,-1.,dw)*(smoothstep(.10,.0,abs(ca-cb))*.8-.12);wet*=.3;}}`:GATES?`{float dw=vW.y-${BROOK}+(b.r-.5)*.10;if(dw<.5&&vW.z<-120.){float near1=smoothstep(.42,.05,dw);col=mix(col,vec3(.34,.32,.28)*(.55+.9*c.r),near1*.85*(1.-wall));wet=smoothstep(.12,.0,dw)*(1.-wall);col*=mix(1.,.5,wet);}}`:`{float dw=9.,rb=(b.r-.5)*.05+(c.r-.5)*.03;${POOLS.map(p=>`{float s=smoothstep(${p.r}.,${p.r-5}.,length(p-vec2(${p.x}.,${p.z}.)));if(s>0.)dw=min(dw,vW.y-${p.y.toFixed(3)}+(1.-s)*.5);}`).join('')}
 if(dw<.5){float crust=smoothstep(.02,.05,dw+rb)*smoothstep(.17,.07,dw+rb*1.6);col=mix(col,vec3(.93,.89,.84)*(.74+.42*c.r),crust*.80*(1.-wall));wet=smoothstep(.055,.0,dw+rb*.6)*(1.-wall);col*=mix(vec3(1.),vec3(.47,.50,.52),wet);}}`;
