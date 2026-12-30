// Shallow brine that stands in two hollows of the salt pan. It mirrors the arches, palms and cliffs
// with a second, clipped drawing of the scene, taken only while a pool is in view. Weak cards and
// phones reflect the sky alone, unless they draw Full graphics. The hollows are part of the old ground, so nobody's path changes.
import * as T from 'three';
import {U,SKY,clamp} from './core.ts';
import {FILM,LIGHT} from './light.ts';
import {ARENA,GATES,HOME,SHIP,LEVEL as BROOK} from './place.ts';
import {SPIRES,SWELL} from './strait.ts';
import type {Flag, Height} from './types.ts';

// Centre, reach and level. The lowest ground lies about fifteen and thirty centimetres under water.
export const POOLS=HOME||ARENA?[]:SHIP?[{x:0,z:-170,r:330,y:0}]:GATES?[{x:0,z:-193,r:150,y:BROOK}]:[{x:50,z:-113,r:27,y:.135},{x:51,z:-182,r:33,y:.335}];
const LEVEL=SHIP?0:GATES?BROOK:.2; // one mirror serves both: from afar nobody sees ten centimetres
let ground: Height | null=null;
// The river runs west. White water gathers where it is shallow and in long streaks that the current draws out.
const RAPIDS=`float s1=texture2D(tN,vec2(p.x+time*1.5,p.y)*vec2(.045,.33)).r,s2=texture2D(tN,vec2(p.x+time*2.1,p.y)*vec2(.13,.71)+.3).r,s3=texture2D(tN,vec2(p.x+time*1.7,p.y)*vec2(.62,2.7)).r,s4=texture2D(tN,vec2(p.x+time*1.3,p.y)*vec2(.34,.52)+.6).r;
 // steps in the bed, where the whole stream breaks up, and calmer runs between them
 float step0=smoothstep(.50,.62,texture2D(tN,vec2(p.x*.0105+p.y*.004,.37)).r),line=s1*.45+s2*.35+s4*.2;
 float white=smoothstep(.20,.02,d+(s4-.5)*.22)*smoothstep(.44,.60,s2*.5+s3*.5)*.9+smoothstep(mix(.60,.485,step0),mix(.72,.62,step0),line)*(.35+.5*step0)*smoothstep(.0,.10,d);
 white=clamp(white,0.,1.)*smoothstep(.26,.58,s3*.75+white*.22);
 c=mix(c,vec3(.50,.54,.58)*(.50+.7*s3),white*.75);a=max(a,white*.78);`;
// Clear over the sand, turquoise over the shelf, then the dark blue-green of the strait. Weed darkens the shelf in patches,
// and light shines through the thin tops of the short waves.
const DEEP='mix(mix(vec3(.10,.47,.43),vec3(.010,.195,.245),smoothstep(.25,1.7,bed+weed)),vec3(.0032,.036,.062),smoothstep(1.3,5.2,bed+weed*1.6))*(.84+.30*gust)+vec3(.0,.050,.050)*smoothstep(.03,.17,chop.x+sw.x*.12)*(.4+.6*pow(.5+.5*dot(e,sun),2.))';
// Short waves ride on the long ones. Each is [height, length, way x, way z, speed], with a crest sharper than its trough.
const CHOP=[[.082,6.1,.86,.51],[.056,3.7,.99,-.12],[.036,2.3,.55,.83]].map(([a,l,x,z])=>{const k=6.2832/l;return `q=(p.x*${(x*k).toFixed(4)}+p.y*${(z*k).toFixed(4)})+bend*${(1.1+2/l).toFixed(2)}-time*${(Math.sqrt(9.8*k)*.9).toFixed(4)};o=exp(sin(q)-1.)*${a};s+=vec3(o,o*cos(q)*vec2(${(x*k).toFixed(4)},${(z*k).toFixed(4)}));`}).join('');
// Ripples of every size, in three layers of one picture. They are longer along the crest than across it, as the wind draws them.
const RIPPLES=`vec2 ac=vec2(p.x*.86+p.y*.51,p.y*.86-p.x*.51);
 vec2 g1=texture2D(tM,ac*vec2(.155,.085)-time*vec2(.024,.004)).zw-.5,g2=texture2D(tM,ac*vec2(.49,.29)+.3-time*vec2(.052,-.009)).zw-.5,g3=texture2D(tM,ac*vec2(1.63,1.02)+.7-time*vec2(.11,.02)).zw-.5;
 vec2 fine=(g1*vec2(.80,.45)+g2*vec2(1.45,.90)+g3*vec2(1.90,1.25))*mix(.70,1.15,gust);fine=vec2(fine.x*.86-fine.y*.51,fine.x*.51+fine.y*.86);`;
// Foam is a net of threads round holes of every size. Where there is much of it the holes close, where there is little only
// threads are left. It lies where waves break on the beach, round the rocks, and on crests where the wind blows.
const SURF=`vec4 f1=texture2D(tN,p*.13+r*.10+time*vec2(.010,-.006)),f2=texture2D(tN,p.yx*.47+r*.12+time*vec2(-.016,.011));
 float net=(1.-f1.g)*.42+(1.-f2.g)*.40+(f1.r-.5)*.55+(f2.r-.5)*.75+f2.a*.22;
 float roll=bed*1.15+time*.13+(wide-.5)*2.2,w=fract(roll),brk=smoothstep(.62,.985,w)*smoothstep(1.,.985,w),near1=smoothstep(1.9,.25,bed);
 float much=near1*(brk*.95+smoothstep(.0,.62,w)*.42)+smoothstep(.24,.02,bed+(f2.r-.5)*.22)*.8;
 much=max(much,smoothstep(.05,1.,surf)*(.62+.30*sin(time*1.1+wide*21.+sw.x*9.)));
 // a whitecap is short, steep in front, and trails threads behind it
 much=max(much,smoothstep(.118,.170,chop.x+sw.x*.05)*smoothstep(.49,.62,wide*.62+f1.r*.38)*smoothstep(.25,.8,gust)*smoothstep(1.2,3.,bed)*smoothstep(330.,110.,far)*.80);
 much=clamp(much,0.,1.);float white=smoothstep(.0,.46,net-(.86-1.05*much))*smoothstep(.0,.22,much);
 c=mix(c,vec3(.74,.82,.84)*(.62+.5*f2.r+.25*f2.a)*clamp(1.+1.2*dot(r,sun.xz),.7,1.3),white*.94);a=max(a,white*.94);`;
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
  ground=height;const box=new T.Box3().setFromArray(P);if(SHIP){let far=-1e9;for(let i=0;i<D.length;i++)if(D[i]>0&&P[i*3+2]>far)far=P[i*3+2];box.max.z=far}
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
 ${SHIP?RIPPLES+`float wide=texture2D(tN,p*.031+time*vec2(.007,.003)).r;vec3 sw=swell(p,time)*calm(d),chop=chops(p,(wide-.5)*6.)*calm(d)*(.45+.85*gust);
 // far away only the sides of waves that face you are seen, so they mirror the higher, darker sky
 vec2 r=fine*mix(1.,.55,smoothstep(90.,420.,far))-sw.yz*mix(1.2,.7,smoothstep(60.,300.,far))-chop.yz*mix(1.15,.5,smoothstep(40.,260.,far))-normalize(e.xz)*.075*smoothstep(20.,200.,far);`
 :`vec2 r=(texture2D(tM,p*.21+time*vec2(-.020,.007)).zw+texture2D(tM,p*.47+vec2(.3)+time*vec2(-.031,-.012)).zw-1.)*mix(.05,.20,gust);`}
${GATES?'r=r*1.15+(texture2D(tM,vec2(p.x+time*1.25,p.y)*vec2(.16,.43)).zw+texture2D(tM,vec2(p.x+time*1.7,p.y)*vec2(.5,1.1)).xy-1.)*.17*smoothstep(260.,30.,far);':''}vec3 n=normalize(vec3(r.x,1.,r.y));float see=max(-dot(n,e),.02),mir=clamp(.03+.97*pow(1.-see,5.),0.,.96);
 ${SHIP?'mir*=.66;':''}vec3 up=reflect(e,n);up.y=abs(up.y);vec3 c=skyBase(up,sun)*.92;
 #ifndef LIGHT
 ${SHIP?`// a tilted ripple shifts the picture sideways a little and up or down a lot, so clouds break into streaks
 if(on>.5){vec2 ve=normalize(e.xz);c=mix(c,texture2D(mirror,q.xy/q.w+vec2(dot(r,vec2(-ve.y,ve.x))*.36,-dot(r,ve)*.95)*clamp(8./sqrt(far),.25,1.)).rgb,.22+.60*smoothstep(.42,.07,see));}`
 :`if(on>.5){vec2 u=q.xy/q.w+r*vec2(.10,.26)*clamp(8./sqrt(far),.25,1.);c=mix(c,texture2D(mirror,u).rgb,on);}`}
 #endif
 ${SHIP?`// every ripple is a small mirror for the sun: single sparks close by, a broken path of light far away
 float hit=max(dot(up,sun),0.),glint=pow(hit,700.)*14.;{vec3 u2=reflect(e,normalize(vec3((r.x-fine.x)*.6,1.,(r.y-fine.y)*.6)));glint+=pow(max(dot(u2,sun),0.),40.)*smoothstep(.02,.13,dot(fine,sun.xz)+.03)*2.4*smoothstep(14.,90.,far);}`
 :`float glint=pow(max(dot(up,sun),0.),420.)*9.;`}
 // brine is milky green over a pale bed, and goes brown where it runs out
 float bed=max(d,0.),murk=1.-exp(-bed*${SHIP?'1.15':GATES?'4.6':'11.'});${SHIP?'float weed=smoothstep(.50,.60,texture2D(tN,p*.043+.7).r)*1.3*smoothstep(.7,1.6,bed);':''}vec3 body=${SHIP?DEEP:GATES?'mix(vec3(.10,.145,.125),vec3(.024,.105,.118),smoothstep(.05,.42,bed))':'mix(vec3(.30,.21,.13),vec3(.11,.215,.19),smoothstep(.02,.11,bed))'};
 ${SHIP?'// the side of every ripple that faces the sun is lighter, also where you look straight down\n body*=clamp(1.+2.0*dot(n.xz,sun.xz),.55,1.8);':''}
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
  // Nothing shows through deep water, so one dark sheet stands in for the bed there, see layGround().
  if(SHIP&&!LIGHT){const deep=new T.Mesh(new T.PlaneGeometry(1500,300).rotateX(-Math.PI/2).translate(0,-4.75,-190),new T.MeshBasicMaterial({color:new T.Color(.004,.040,.060),fog:false}));deep.userData.dry=true;scene.add(deep)}
  const ball=box.getBoundingSphere(new T.Sphere()),view=new T.Frustum(),M=new T.Matrix4(),crop=new T.Matrix4(),eye=new T.PerspectiveCamera(),v=new T.Vector3(),look=new T.Vector3(),cutter=new T.Plane(),clip=new T.Vector4(),Q=new T.Vector4(),ahead=new T.Sphere();let rt: null | T.WebGLRenderTarget=null,hide: T.Object3D[] | null=null,home: T.Object3D[] | null=null,away: T.Object3D[]=[],turn=0;
  // How far a point lies from the river at the Gates, more than 0 on the side of the village.
  const side=(x: number,z: number)=>(z+193+.185*x)*.983;
  // Draw the scene as seen from under the water. `calm` is false when frames run late: then every other one is reused.
  water.reflect=(R: T.WebGLRenderer,cam: T.PerspectiveCamera,w: number,h: number,on: boolean,calm: Flag | undefined)=>{
    if(!on){uniforms.on.value=0;if(rt){rt.dispose();rt=null}return}
    M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);view.setFromProjectionMatrix(M);
    if(!view.intersectsSphere(ball)||cam.position.y<LEVEL+.05)return;
    if(!calm&&uniforms.on.value&&(turn=(turn+1)%2))return;
    w=Math.max(2,SHIP?w*.42|0:w>>1);h=Math.max(2,SHIP?h*.42|0:h>>1);// ripples at sea break the picture up, so it can be smaller there
    if(!rt||rt.width!==w||rt.height!==h){rt?.dispose();rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:2})}
    // loose stones and flat overlays are lost in the ripples
    hide??=scene.children.filter(m=>m===water||m.userData.scatter||m.userData.dry||(m as T.Mesh).isMesh&&((m as T.Mesh).material as T.Material).transparent);
    // A view from the village's side of the river can mirror nothing that stands on that side.
    if(GATES&&side(cam.position.x,cam.position.z)>14){home??=scene.children.filter(m=>{const o=m as T.Mesh & {boundingSphere?: T.Sphere | null;computeBoundingSphere?: ()=>void;isBatchedMesh?: boolean;isInstancedMesh?: boolean};if(!o.isMesh||Array.isArray(o.material)||!/^(rock|stone|timber)$/.test(o.material.userData.skin)||o.position.lengthSq())return false;// only what never moves
      if(o.isBatchedMesh&&!o.boundingSphere)o.computeBoundingSphere!();const b=o.isBatchedMesh||o.isInstancedMesh?o.boundingSphere:o.geometry.boundingSphere;return !!b&&side(b.center.x,b.center.z)-b.radius>14});away=home}else away=[];
    const from=cam.position;eye.position.set(from.x,2*LEVEL-from.y,from.z);
    look.set(0,0,-1).applyQuaternion(cam.quaternion);look.y=-look.y;v.set(0,1,0).applyQuaternion(cam.quaternion);eye.up.set(v.x,-v.y,v.z);look.add(eye.position);eye.lookAt(look);
    eye.near=cam.near;eye.far=cam.far;eye.updateMatrixWorld();eye.projectionMatrix.copy(cam.projectionMatrix);
    uniforms.place.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // only the part of the picture that the pools can show
    let x0=1,x1=0,y0=1,y1=0;const seen=(o: T.Vector4)=>{x0=Math.min(x0,o.x/o.w);x1=Math.max(x1,o.x/o.w);y0=Math.min(y0,o.y/o.w);y1=Math.max(y1,o.y/o.w)},corner=(o: T.Vector4,i: number)=>o.set(i&1?box.max.x:box.min.x,LEVEL,i&2?box.max.z:box.min.z,1).applyMatrix4(uniforms.place.value);
    // The sheet of the sea passes under the camera, so it is cut where it goes behind. What stands on land before it never shows in it.
    if(SHIP)for(let k=0;k<4;k++){corner(Q,[0,1,3,2][k]);corner(clip,[1,3,2,0][k]);if(Q.w>=.1)seen(Q);if((Q.w<.1)!==(clip.w<.1))seen(Q.lerp(clip,(.1-Q.w)/(clip.w-Q.w)))}
    else for(let i=0;i<4;i++){if(corner(Q,i).w<.1){x0=y0=0;x1=y1=1;break}seen(Q)}
    const m=SHIP?.09:.05;x0=clamp(x0-m);x1=clamp(x1+m);y0=clamp(y0-m);y1=clamp(y1+m);if(x1<=x0||y1<=y0)return;
    // cut away what lies under the surface (Lengyel's oblique near plane)
    cutter.setFromNormalAndCoplanarPoint(v.set(0,1,0),look.set(0,LEVEL-.02,0)).applyMatrix4(eye.matrixWorldInverse);clip.set(cutter.normal.x,cutter.normal.y,cutter.normal.z,cutter.constant);
    const e=eye.projectionMatrix.elements;Q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);clip.multiplyScalar(2/clip.dot(Q));e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    const out=[...hide,...away],was=out.map(o=>o.visible);for(const o of out)o.visible=false;
    // Seen from land, the sea mirrors nothing that stands before it: the houses and rocks this side of the shore are left out.
    const gone: (()=>void)[]=[],before=(b: T.Sphere,m: T.Matrix4)=>{ahead.copy(b).applyMatrix4(m);return ahead.center.z-ahead.radius>box.max.z};
    if(SHIP&&from.z>box.max.z)for(const o of scene.children as T.Mesh[]){if(!o.isMesh||!o.visible||(o as unknown as T.InstancedMesh).isInstancedMesh)continue;
      const batch=o as unknown as T.BatchedMesh;
      if(batch.isBatchedMesh)for(let i=0;i<batch.instanceCount;i++){if(batch.getVisibleAt(i)&&before(batch.getBoundingSphereAt(batch.getGeometryIdAt(i),ahead)!,batch.getMatrixAt(i,crop) as unknown as T.Matrix4)){batch.setVisibleAt(i,false);gone.push(()=>batch.setVisibleAt(i,true))}}
      else if(o.geometry.boundingSphere&&before(o.geometry.boundingSphere,o.matrixWorld)){o.visible=false;gone.push(()=>{o.visible=true})}}
    // The camera is narrowed to that part, so whatever stands outside it is culled and never sent.
    const X=x0*w|0,Y=y0*h|0,W=Math.min(w-X,Math.ceil((x1-x0)*w)),H=Math.min(h-Y,Math.ceil((y1-y0)*h)),kx=w/W,ky=h/H;
    crop.set(kx,0,0,kx-1-2*X/W,0,ky,0,ky-1-2*Y/H,0,0,1,0,0,0,0,1);eye.userData.tall=cam.projectionMatrix.elements[5];eye.projectionMatrix.premultiply(crop);eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    rt.scissorTest=true;rt.scissor.set(X,Y,W,H);rt.viewport.set(X,Y,W,H);
    R.setRenderTarget(rt);R.autoClear=true;R.render(scene,eye);out.forEach((o,i)=>{o.visible=was[i]});gone.forEach(f=>f());
    uniforms.mirror.value=rt.texture;uniforms.on.value=1
  };
  return water
}
// The bank: how wet the ground is and where salt has dried in a crust, for the ground's own shader.
export const BANK=SHIP?`{float dw=vW.y+(b.r-.5)*.12;wet=smoothstep(.42,.05,dw+.18*sin(driftTime*.6+p.x*.05))*(1.-wall);col*=mix(1.,.66,wet);if(dw<-.1){float ca=texture2D(tN,p*.19+driftTime*.013).r,cb=texture2D(tN,p*.23-driftTime*.011).a;col*=1.+smoothstep(-.1,-.6,dw)*smoothstep(-4.,-1.,dw)*(smoothstep(.10,.0,abs(ca-cb))*.8-.12);wet*=.3;}}`:GATES?`{float dw=vW.y-${BROOK}+(b.r-.5)*.10;if(dw<.5&&vW.z<-120.){float near1=smoothstep(.42,.05,dw);col=mix(col,vec3(.34,.32,.28)*(.55+.9*c.r),near1*.85*(1.-wall));wet=smoothstep(.12,.0,dw)*(1.-wall);col*=mix(1.,.5,wet);}}`:`{float dw=9.,rb=(b.r-.5)*.05+(c.r-.5)*.03;${POOLS.map(p=>`{float s=smoothstep(${p.r}.,${p.r-5}.,length(p-vec2(${p.x}.,${p.z}.)));if(s>0.)dw=min(dw,vW.y-${p.y.toFixed(3)}+(1.-s)*.5);}`).join('')}
 if(dw<.5){float crust=smoothstep(.02,.05,dw+rb)*smoothstep(.17,.07,dw+rb*1.6);col=mix(col,vec3(.93,.89,.84)*(.74+.42*c.r),crust*.80*(1.-wall));wet=smoothstep(.055,.0,dw+rb*.6)*(1.-wall);col*=mix(vec3(1.),vec3(.47,.50,.52),wet);}}`;
