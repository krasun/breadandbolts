// A golden eagle, laid feather by feather over the shape of the bird. Forward is -Z, sizes in metres.
// Every feather follows the surface under it and borrows its normal, so plumage shades as one soft
// volume and not as shingles. The wings beat in the vertex shader, so a whole flock is one draw.
// The flight and tail feathers and the coverts are photographs of a real bird (see tex/CREDITS.txt).
// quality 2 is for a camera beside the bird, 1 for the sky, 0 for the light renderer.
import * as T from 'three';
import {U,PH,pass,clamp,lerp,sstep} from './core.ts';
import {LIGHT,lit} from './light.ts';

// Own dice: the shared generator also drives the fight.
let dice=77;const rn=(a=0,b=1)=>{dice=Math.imul(dice^dice>>>15,dice|1);dice^=dice+Math.imul(dice^dice>>>7,dice|61);return a+(b-a)*(((dice^dice>>>14)>>>0)/4294967296)};
const PLUME: Record<'map'|'rel',T.IUniform<T.Texture|null>>={map:{value:null},rel:{value:null}};
const rnj=(n: number)=>{const s=Math.sin(n*91.7)*43758.5;return s-Math.floor(s)};
const FLIGHT=0,COVERT=1,BODY=2,HACKLE=3;

// One picture holds four kinds of feather, root to tip along x: tone, pale fringe, shaft and outline,
// and in the second the slope of the vane and how much light it lets through.
export function bakePlumage(r: T.WebGLRenderer){
  const W=1024,H=1024,flat={depthBuffer:false},raw=new T.WebGLRenderTarget(W,H,{...flat,type:T.HalfFloatType}),out=()=>{const t=new T.WebGLRenderTarget(W,H,{...flat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});t.texture.anisotropy=16;return t};
  const draw=(fragmentShader: string,uniforms: {} | { t: { value: T.Texture; }; },to: T.WebGLRenderTarget)=>{const m=new T.ShaderMaterial({vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader,uniforms,depthTest:false,depthWrite:false});pass(r,m,to);m.dispose()};
  const lib=`varying vec2 v;
  float h1(float n){return fract(sin(n*127.1)*43758.5453);}
  float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
  // x height, y tone, z fringe or minus the shaft, w outline
  vec4 plume(vec2 v){float k=floor(v.y*4.),t=v.x,s=(fract(v.y*4.)-.5)*2.12,m=abs(s),side=step(0.,s);
   float p,ang,fq,fray,split;
   if(k<.5){p=min(1.,.42+sqrt(t*6.)*.58)*(t>.80?sqrt(max(0.,1.-pow((t-.80)/.20,2.2))):1.)*(side>.5?.66:1.);ang=.085;fq=170.;fray=.05;split=.10;}
   else if(k<1.5){p=min(1.,.36+sqrt(t*4.)*.64)*(t>.52?sqrt(max(0.,1.-pow((t-.52)/.48,2.5))):1.);ang=.24;fq=64.;fray=.13;split=.16;}
   else if(k<2.5){p=min(1.,.45+t*2.)*(t>.36?sqrt(max(0.,1.-pow((t-.36)/.64,2.1))):1.);ang=.30;fq=46.;fray=.34;split=.34;}
   else{p=min(1.,.55+t*3.)*pow(max(0.,1.-t),.62)*1.12;ang=.30;fq=44.;fray=.42;split=.42;}
   p*=.97;float wob=(vn(vec2(t*9.,s*2.+k*7.))-.5)*.05,b=t-m*ang+wob*.35,n=floor(b*fq),f=fract(b*fq),r=h1(n+side*999.+k*71.);
   float clump=vn(vec2(b*fq*.17,side*9.+k*3.)),seam=vn(vec2(b*fq*.33+50.,side*5.+k));
   float edge=p-fray*r*r-split*smoothstep(.70,.86,seam)*smoothstep(.35,1.,m/p);
   float px=.012,a=1.-smoothstep(-px,px,m-edge);
   // barbs part from each other toward the edge of the loose feathers
   if(k>1.5)a*=mix(1.,smoothstep(.05,.45,sin(f*3.1416)+.25*r),smoothstep(.45,1.,m/max(p,.01))*.8);
   float shaft=1.-smoothstep(.022,.045,m/(1.-.65*t)),x=clamp(m/max(p,.01),0.,1.);
   float h=(1.-x*x)*.55+.20*clump+(k<.5?.045:.075)*sin(f*3.1416)*(.5+r)+shaft*.10*(k>2.5?0.:1.);
   float tone=(.84+.16*sin(f*3.1416))*(.86+.28*r)*(.80+.40*clump);
   tone*=1.-.16*smoothstep(.16,.03,m)*(1.-shaft);
   if(k<.5){// faint grey bars, broken by the barbs, and a dark end
    float q=t*7.5+.55*(vn(vec2(b*60.,side))-.5)+m*.35,bar=smoothstep(.45,.75,vn(vec2(q*2.,3.+side))*.55+.45*(.5+.5*sin(q*6.283)));tone*=mix(1.,.60,bar*smoothstep(.08,.2,t))*mix(1.,.70,smoothstep(.70,.86,t));tone*=mix(1.18,.94,smoothstep(.1,.9,x));}
   float fr=1.-smoothstep(0.,k<.5?.10:.30,min(edge-m,(1.-t)*(k<.5?.6:1.4)));
   return vec4(h,tone,shaft>.5?-shaft:fr,a);}
`;
  draw(lib+'void main(){gl_FragColor=plume(v);}',{},raw);
  const a=out(),b=out(),t={value:raw.texture};
  draw('varying vec2 v;uniform sampler2D t;void main(){vec4 c=texture2D(t,v);gl_FragColor=vec4(c.y*.6,max(c.z,0.),max(-c.z,0.),c.w);}',{t},a);
  // Across the vane a texel spans four times less of the picture, and feathers are long and thin.
  draw(`varying vec2 v;uniform sampler2D t;void main(){vec2 e=1./vec2(${W}.,${H}.);float x=texture2D(t,v-vec2(e.x,0)).x-texture2D(t,v+vec2(e.x,0)).x,y=texture2D(t,v-vec2(0,e.y)).x-texture2D(t,v+vec2(0,e.y)).x;
   vec3 n=normalize(vec3(x*7.,y*9.,1.));vec4 c=texture2D(t,v);gl_FragColor=vec4(n*.5+.5,.35+.65*clamp(c.y,0.,1.));}`,{t},b);
  raw.dispose();PLUME.map.value?.dispose?.();PLUME.rel.value?.dispose?.();PLUME.map.value=a.texture;PLUME.rel.value=b.texture;r.setRenderTarget(null)
}

// Joints of the wing in the resting, outstretched pose.
const SH=[.070,.030,-.120],WR=[.560,.038,-.185];
// aFly: side, how far the point follows the arm and the hand, and how freely it bends.
// aPose: phase of the beat, its strength, a clock for small corrections, and how far the wing is drawn in.
const FLY=`attribute vec4 aFly,aPose;
void spin(inout vec2 p,float a){float c=cos(a),s=sin(a);p=mat2(c,s,-s,c)*p;}
void fly(inout vec3 p,inout vec3 n){
 float ph=aPose.x,am=aPose.y,t=aPose.z,fold=aPose.w,sd=aFly.x,u=sin(ph),v=cos(ph);
 if(sd==0.){
  float hd=smoothstep(-.22,-.32,p.z),tl=smoothstep(.17,.25,p.z);
  float a=hd*(.17*sin(t*.9)+.06*sin(t*2.3)),b=hd*(.05*sin(t*1.3)-.03);vec3 o=vec3(0.,.02,-.24);p-=o;spin(p.xz,a);spin(p.yz,b);spin(n.xz,a);spin(n.yz,b);p+=o;
  float r=tl*(.16*sin(t*1.1)+.05*sin(t*2.9)),q=tl*(.05*sin(t*1.7)-.10*am*v);o=vec3(0.,0.,.20);p-=o;p.x*=1.+tl*.22*(am+.4*sin(t*.7));spin(p.xy,r);spin(p.yz,q);spin(n.xy,r);spin(n.yz,q);p+=o;
  p.y-=am*.030*u*(1.-hd);return;}
 // the air holds the tips up in a glide and more so on the way down
 float bend=aFly.w*(.075-am*.16*v+.006*sin(t*23.+p.x*40.)+.004*sin(t*37.+p.z*60.));p.y+=bend;
 float up=max(0.,v)*am,hz=-.06+am*.62*sin(ph-1.05)+.02*sin(t*2.1+sd),hy=-(fold*.75+up*.55),hx=-.05+up*.25;
 vec3 o=vec3(sd*${WR[0]},${WR[1]},${WR[2]});p-=o;float w=aFly.z;spin(p.yz,hx*w);spin(n.yz,hx*w);spin(p.xz,sd*-hy*w);spin(n.xz,sd*-hy*w);spin(p.xy,sd*hz*w);spin(n.xy,sd*hz*w);p+=o;
 float az=.10+am*.62*u+.012*sin(t*1.7+sd*2.),ay=fold*.30+up*.12,ax=am*.20*v+.02*sin(t*2.7+sd);w=aFly.y;
 o=vec3(sd*${SH[0]},${SH[1]},${SH[2]});p-=o;spin(p.yz,-ax*w);spin(n.yz,-ax*w);spin(p.xz,sd*-ay*w);spin(n.xz,sd*-ay*w);spin(p.xy,sd*az*w);spin(n.xy,sd*az*w);p+=o;p.y-=am*.030*u;
}`;

const col=(h: number)=>new T.Color(h);
const add=(a: number[],b: number[],k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a: number[],b: number[])=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a: number[],b: number[])=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=(a: number[])=>{const l=Math.hypot(...a)||1;return a.map((v: number)=>v/l)},dot=(a: number[],b: number[])=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// Outline for the light path, which has no picture of a feather to cut it.
const outline=(k: number,t: number)=>[.45+.55*Math.min(1,t*5),.5+.5*Math.min(1,t*3),.6,.8*(1-t*.6)][k]*(t>.6?Math.sqrt(Math.max(.02,1-((t-.6)/.4)**2)):1);

type Fly=(t: number)=>number[];
// Where a point of the feather lies, and the way it faces.
type Place=(t: number,k: number)=>number[][];
interface Feather{c0:T.Color;c1:T.Color;tone?:number;root?:number;n?:number;fly:Fly;narrow?:((t: number)=>number)|null;cols?:number;photo?:number[]|null}
// A flight feather: how high it sits, and how it bows, curves, bends and tilts.
interface Quill extends Omit<Feather,'fly'>{photo?:number[];y:number;flex:number;fly?:Fly;bow?:number;curve?:number;tilt?:number;few?:number}
class Plumage{
  declare q: number;
  declare p: number[];
  declare n: number[];
  declare c: number[];
  declare f: number[];
  declare u: number[];
  declare i: number[];
  
  constructor(q: number){this.q=q;this.p=[];this.n=[];this.c=[];this.f=[];this.u=[];this.i=[]}
  vert(p: number[],n: number[],c: {r:number;g:number;b:number},uv: number[],f: number[]){this.p.push(...p);this.n.push(...n);this.c.push(c.r,c.g,c.b);this.u.push(...uv);this.f.push(...f);return this.p.length/3-1}
  // at(t,s): place and normal, t from root to tip and s across from -1 to 1
  // photo: which cut-out to use, and the part of its length
  feather(at: Place,kind: number,{c0,c1,tone=1,root=.5,n=4,fly,narrow,cols=2,photo}: Feather){
    if(!this.q)photo=null;else if(photo)narrow=null;
    const flip=rn()<.5&&kind!==FLIGHT?-1:1,base=this.p.length/3,shape=!this.q;if(cols<2||shape)cols=1;
    for(let i=0;i<=n;i++){const t=i/n,k=(narrow?narrow(t):1)*(shape?outline(kind,t):1),m0=tone*lerp(root,1,Math.min(1,t*1.7)),c=photo&&kind===FLIGHT?{r:m0,g:m0,b:2}:c0.clone().lerp(c1,t).multiplyScalar(m0);
      for(let j=0;j<=cols;j++){const s=j/cols*2-1,[p,m]=at(t,s*k);this.vert(p,m,c,photo?[2+((photo[0]/12|0)+lerp(photo[1],.997,t))/2,1-(photo[0]%12+.5-s*photo[2]*.485)/12]:[clamp(t,.004,.996),(kind+.5+s*flip*(narrow?Math.min(1,k*1.25):1)*.47)/4],fly(t))}}
    const W=cols+1,P=(i: number)=>this.p.slice(i*3,i*3+3),a=base+W*(n>>1),face=dot(cross(sub(P(a+W),P(a)),sub(P(a+1),P(a))),this.n.slice(a*3,a*3+3))>0;
    for(let i=0;i<n;i++)for(let j=0;j<cols;j++){const q=base+i*W+j;face?this.i.push(q,q+W,q+1,q+1,q+W,q+W+1):this.i.push(q,q+1,q+W,q+1,q+W+1,q+W)}}
  // plain skin, painted by a patch of the covert's solid middle
  skin(rows: number,cols: number,at: Place,c: T.Color | ((u: number,v: number)=>T.Color),fly: number[] | Fly=[0,0,0,0]){const b=this.p.length/3;for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const [p,n]=at(i/rows,j/cols);this.vert(p,n,typeof c==='function'?c(i/rows,j/cols):c,[.35,.40],typeof fly==='function'?fly(i/rows):fly)}
    const W=cols+1,P=(i: number)=>this.p.slice(i*3,i*3+3),m=b+W*(rows>>1)+(cols>>2),face=dot(cross(sub(P(m+W),P(m)),sub(P(m+1),P(m))),this.n.slice(m*3,m*3+3))>0;
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const q=b+i*W+j;face?this.i.push(q,q+W,q+1,q+1,q+W,q+W+1):this.i.push(q,q+1,q+W,q+1,q+W+1,q+W)}}
  geometry(){const g=new T.BufferGeometry();for(const[k,a,n]of[['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.u,2],['aFly',this.f,4]] as [string,number[],number][])g.setAttribute(k,new T.Float32BufferAttribute(a,n));g.setIndex(this.i);return g}
}
// The trunk from the brow to the root of the tail: z, half width, half height, centre.
const TRUNK=[[-.425,.004,.004,.014],[-.416,.020,.017,.014],[-.400,.030,.026,.018],[-.375,.038,.034,.022],[-.345,.041,.037,.023],[-.310,.041,.038,.020],[-.268,.054,.049,.013],[-.212,.080,.068,.006],[-.150,.098,.082,-.004],[-.070,.103,.088,-.010],[.020,.092,.078,-.009],[.100,.072,.060,-.005],[.170,.050,.040,0],[.240,.030,.020,.001]];
const trunk=(z: number)=>{let i=0;while(i<TRUNK.length-2&&TRUNK[i+1][0]<z)i++;const a=TRUNK[Math.max(0,i-1)],b=TRUNK[i],c=TRUNK[i+1],d=TRUNK[Math.min(TRUNK.length-1,i+2)],t=clamp((z-b[0])/(c[0]-b[0]));
  return [1,2,3].map(k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t**3))};
const hide=(z: number,a: number,lift=0)=>{const [w,h,y]=trunk(z),e=.01,[w1,h1,y1]=trunk(z+e),c=Math.cos(a),s=Math.sin(a),n=unit([c*h,s*w,-((w1-w)/e*c*c+(h1-h)/e*s*s+(y1-y)/e*s)*Math.min(w,h)]);return [add([c*w,y+s*h,z],n,lift),n]};
// The wing: distance out from the shoulder and distance back round the leading edge, over the top or, below zero, under it.
const lead=(x: number)=>lerp(-.115,-.190,Math.sin(clamp(x/.50)*1.571))+.085*sstep(.50,.80,x)+.075*sstep(.10,-.06,x);
const thick=(x: number)=>lerp(.0215,.0125,sstep(0,.50,x))*lerp(1,.55,sstep(.5,.78,x));
const plane=(x: number,a: number,s: number,lift=0)=>{const f=(x: number,a: number)=>{const r=thick(x),l=Math.abs(a),q=r*1.571,g=Math.sign(a)||1;let z,y;if(l<q){z=r*(1-Math.cos(l/r));y=r*Math.sin(l/r)}else{const d=l-q;z=r+d;y=(r+.010*sstep(0,.05,d)*sstep(.6,0,x))*Math.exp(-((d/.13)**2))}return [SH[0]+x,SH[1]+y*(g>0?1:-.45)+.012*Math.sin(clamp(x/.5)*3.1),lead(x)+z]};
  const e=.004,p=f(x,a),dx=sub(f(x+e,a),f(x-e,a)),da=sub(f(x,a+e),f(x,a-e));let n=unit(cross(da,dx));const g=a>=0?1:-1;if(n[1]*g<0&&Math.abs(a)>thick(x))n=n.map((v: number)=>-v);else if(Math.abs(a)<=thick(x)&&n[2]>0)n=n.map((v: number)=>-v);const o=add(p,n,lift);return [[o[0]*s,o[1],o[2]],[n[0]*s,n[1],n[2]]]};

export function eagleGeometry(q: number){
  dice=77;const L=new Plumage(q),many=(a: number,b: number,c?: number)=>[c!,b,a][q],still=()=>[0,0,0,0];
  const C={umber:col(0x2a1d14),brown:col(0x443122),bark:col(0x584230),tawny:col(0x796049),straw:col(0x96816a),gold:col(0x8a6238),honey:col(0xb48d5a),slate:col(0x33281f),coal:col(0x15100d),horn:col(0x17140f),cere:col(0xc99a1c)};
  const patchy=(x: number,y: number)=>.82+.36*(.5+.5*Math.sin(x*23+Math.sin(y*17)*1.7)*Math.cos(y*29+x*9));
  // --- trunk
  L.skin(many(40,14,8),many(28,12,8),(i: number,j: number)=>hide(lerp(-.424,.24,i),j*6.2832,-.004),C.umber);
  const rows=many(64,20,7),round=many(44,14,6);
  for(let k=rows-1;k>=0;k--){const z0=lerp(-.418,.215,(k+rn(-.2,.2))/rows),neck=sstep(-.20,-.30,z0),head=sstep(-.31,-.37,z0),[w]=trunk(z0),n=Math.max(5,Math.round(round*lerp(1,.62,neck)));
    for(let j=0;j<n;j++){const a0=(j+(k&1)*.5+rn(-.28,.28))/n*6.2832,top=Math.sin(a0);
      if(q&&z0<-.36&&z0>-.405&&[.50,2.64].some(e=>Math.abs(a0%6.2832-e)<.34))continue;
      const len=lerp(lerp(.074,.056,neck),.022,head)*rn(.85,1.18)*many(1,1.7,2.6),wide=lerp(lerp(.0155,.0085,neck),.0048,head)*rn(.85,1.2)*many(1,2.1,3.2),turn=rn(-.16,.16)*lerp(1,.8,neck);
      const hack=neck>.35,g=clamp(neck*(.40+.60*top)+.04);let c0=C.umber.clone().lerp(C.gold,g*.85),c1=C.brown.clone().lerp(rn()<.35?C.honey:C.gold,g);
      if(!hack&&rn()<.22)c1.lerp(C.tawny,.7);if(top<-.2)c1.lerp(C.umber,.35);
      L.feather((t: number,s: number)=>{const z=Math.min(z0+len*t,.25),a=a0+turn*t*len/Math.max(w,.03)+s*wide/Math.max(trunk(z)[0],.02);return hide(z,a,-.003+(.007+.006*rnj(j+k*7))*t+.0045*(1-s*s)*lerp(1,.5,head))},hack?HACKLE:BODY,{c0,c1,tone:rn(.80,1.18)*patchy(z0,a0),root:lerp(.62,.72,neck),n:many(4,2,1),cols:q>1?2:1,fly:still})}}
  // --- beak, brow and eye
  {const m=many(16,8,5),n=many(16,7,4),cen=(i: number)=>{const a=i*1.72;return [0,.010-.040*(1-Math.cos(a)),-.408-.050*Math.sin(a)]};
   L.skin(n,m,(i: number,j: number)=>{const a=j*6.2832,g=i*1.72,r=.0225*Math.pow(1-i,.62)+.0008,o=cen(i),nn=unit([Math.cos(a),Math.sin(a)*Math.cos(g),-Math.sin(a)*Math.sin(g)*1.]);return [[o[0]+Math.cos(a)*r*.62,o[1]+Math.sin(a)*r*Math.cos(g*.8)*.95,o[2]-Math.sin(a)*r*Math.sin(g*.8)*.8],nn]},(i: number)=>i<.26?C.cere:C.horn.clone().lerp(C.slate,clamp(1-(i-.26)*4)));
   for(const s of[-1,1]){const [p,nn]=hide(-.383,s>0?.50:2.64,-.0045);const e=many(12,6,3);L.skin(e,e,(i: number,j: number)=>{const b=i*3.1416,a=j*6.2832,d=[Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)];return [add(p,d,.0088),d]},(i: number,j: number)=>{const d=[Math.sin(i*3.1416)*Math.cos(j*6.2832),Math.cos(i*3.1416),Math.sin(i*3.1416)*Math.sin(j*6.2832)],k=dot(d,nn);return k>.86?C.coal:C.cere});
    // the brow that gives an eagle its frown
    for(let i=0;i<many(9,3,1);i++)L.feather((t: number,k: number)=>hide(-.408+i*many(.0032,.01,.02)+.030*t,(s>0?.84:2.30)+k*.13,.0045+.003*t),BODY,{c0:C.umber,c1:C.gold,n:many(3,2,1),fly:still})}}
  // --- legs drawn up under the tail
  if(q)for(const s of[-1,1]){const n=many(60,12);for(let i=0;i<n;i++){const u=i/n,z=.02+.12*u+rn(-.01,.01),a=rn(-.9,.9),r=.024*(1-.4*u);const p=[s*(.040-.012*u)+Math.sin(a)*r,-.070+.020*u-Math.cos(a)*r*.8,z],nn=unit([Math.sin(a),-Math.cos(a),0]);L.feather((t: number,k: number)=>[add([p[0]+k*.010*many(1,2),p[1],p[2]+.06*t],nn,.004*t),nn],BODY,{c0:C.umber,c1:C.bark,tone:rn(.8,1.15),n:many(3,2),fly:still})}
    for(let i=0;i<4;i++){const a=(i-1.5)*.35;L.skin(3,many(6,4),(t: number,j: number)=>{const b=j*6.2832,r=.0075*(1-t*.75),d=[Math.cos(b),Math.sin(b),0];return [[s*.030+Math.sin(a)*.045*t+d[0]*r,-.052-.012*t*t+d[1]*r,.150+.050*t],d]},(t: number)=>t>.7?C.horn:C.cere)}}
  // --- tail: twelve broad feathers under their coverts
  {const n=12;for(const i of[0,11,1,10,2,9,3,8,4,7,5,6]){const x=i-5.5,a=x*.052,len=.295-.0022*x*x;L.feather((t: number,s: number)=>{const w=q?.175*len*1.12:.0285*(1+.25*t),d=[Math.sin(a),0,Math.cos(a)],o=[x*.0052,.004-.0011*Math.abs(x)-.012*t*t,.205];return [[o[0]+d[0]*len*t+d[2]*s*w,o[1]-.0035*s*s,o[2]+d[2]*len*t-d[0]*s*w],unit([s*.22,1,.05])]},FLIGHT,{photo:[18+Math.min(5,Math.floor(5.5-Math.abs(x))),.03,x>0?1:-1],c0:C.straw.clone().lerp(C.slate,.55),c1:C.slate,tone:rn(.92,1.1),root:.8,n:many(12,4,1),fly:t=>[0,0,0,0]})}
   for(const [z,l,h,m]of[[.185,.105,.008,many(15,7,3)],[.160,.095,.012,many(15,7,0)],[.135,.085,.016,many(13,6,0)]])for(const g of[1,-1])for(let i=0;i<m;i++){const a=m>1?(i/(m-1)*2-1):0;L.feather((t: number,s: number)=>[[a*.036+Math.sin(a*.33)*l*t+s*.0135*many(1,1.7,2.6),(h*(1-.75*a*a)-.007*t)*g*(g<0?.7:1)-.0015*s*s*g,z+l*t],unit([a*.5+s*.25,g,.1])],COVERT,{photo:[10+(rn(0,4)|0),.55,rn()<.5?1:-1],c0:C.brown,c1:g>0?C.bark:C.brown,tone:rn(.82,1.15),n:many(5,2,1),fly:still})}}
  // --- wings
  for(const s of[-1,1]){
    const fly=(x: number,flex: number)=>(t: number)=>[s,sstep(-.05,.09,x),sstep(.40,.60,x),flex*t*t];
    // hidden arm, so nothing shows between the feathers
    L.skin(many(26,10,5),many(12,6,4),(i: number,j: number)=>plane(lerp(-.05,.70,i),(j*2-1)*lerp(.115,.045,i),s,-.004),C.umber,(i: number)=>[s,sstep(-.05,.09,lerp(-.05,.70,i)),sstep(.40,.60,lerp(-.05,.70,i)),0]);
    // a flight feather leaves the arm at x and points out by the angle a
    const quill=(x: number,d: number,a: number,len: number,w: number,o: Quill)=>{if(!w)w=len*(o.photo![0]<10?.150:.185);L.feather((t: number,k: number)=>{const z=lead(x)+d,c=Math.cos(a),q=Math.sin(a),bow=(o.bow||0)*t*t;const sweep=a+(o.curve||0)*t,dc=Math.cos(sweep),dq=Math.sin(sweep);
      return [[s*(SH[0]+x+dq*len*t+dc*w*k),SH[1]+o.y-.004*k*k+.004*k*(o.tilt||0)-bow,z+dc*len*t-dq*w*k],unit([s*(k*.20*c+.06),1,-k*.20*q+.10])]},FLIGHT,{root:.72,n:many(16,5,o.few||1),fly:fly(x,o.flex),...o})};
    // secondaries, from the elbow of the hand to the body, bulging in the middle
    const S=many(17,17,6);for(let i=0;i<S;i++){const u=i/(S-1),x=lerp(.555,-.02,u),bul=Math.sin(clamp(u*.92+.10)*3.1416);quill(x,.070,lerp(.13,-.02,u)+rn(-.012,.012),lerp(.235,.215,u)+.060*bul,many(0,0,.068),{photo:[10+Math.round(clamp(u*7+rn(-.6,.6),0,7)),.02,1],y:-.004-.0006*i+rn(-.001,.001),bow:.030,flex:.10,tilt:1,c0:C.straw.clone().lerp(C.slate,.45),c1:C.slate,tone:rn(.86,1.18)})}
    // primaries: ten, the outer ones notched into fingers
    const P=many(10,10,5),LEN=[.311,.321,.339,.374,.426,.448,.458,.444,.400,.312].map(v=>v/.90);
    for(let i=0;i<P;i++){const g=many(i,i,Math.round(i*9/4)),u=g/9,a=lerp(.16,1.44,u**.86),notch=clamp((g-2.5)/3);quill(lerp(.575,.755,u),.058-.026*u,a,LEN[g]*rn(.985,1.015),many(0,0,1.5)*lerp(.0325,.0255,u),{photo:[9-g,.02,1],y:-.004-.0010*g,flex:lerp(.25,1,u),curve:.10-.22*u,tilt:1,c0:C.slate,c1:C.coal,tone:rn(.9,1.12),few:2,narrow:(t: number)=>1-.46*notch*sstep(.42,.60,t)})}
    // coverts over the top and under the wing, long to short. The middle row is bleached, as on a real bird.
    const row=(d: number,len: number,w: number,c0: T.Color,c1: T.Color,lift: number,pale: number,far: number)=>{const under=d<0,n=Math.round((far+.05)/(w*(q>1?1.02:1.15)*many(1,1.7,3.4)));if(under&&!q)return;
      for(let i=0;i<=n;i++){const u=i/n,x=lerp(far,-.05,u)+rn(-.15,.15)*w,hand=sstep(.50,.70,x),a=lerp(lerp(.72,.12,sstep(0,.07,Math.abs(d))),1.05,hand)+rn(-.07,.07),l=len*lerp(1,.80,hand)*rn(.90,1.10)*many(1,1.15,1.6),ww=w*lerp(1,.80,hand)*many(1,1.75,3.6),fade=patchy(x*1.3+(under?3:0),d*9),b=c1.clone().lerp(C.straw,rn()<pale?rn(.3,1):0).lerp(C.umber,rn()<.25?rn(.2,.6):0);
        const d0=d+rn(-.004,.004);
        L.feather((t: number,k: number)=>{const along=l*t,side=k*ww,X=x+Math.sin(a)*along+Math.cos(a)*side,A=Math.abs(d0)+Math.cos(a)*along-Math.sin(a)*side;return plane(X,(under?-1:1)*Math.max(.001,A),s,lift-.004+.0055*t+.0022*(1-k*k))},COVERT,{photo:[[10,11,12,13,14,15][rn(0,6)|0],.50+rn(0,.08),rn()<.5?1:-1],c0:c0.clone().multiplyScalar(under?.9:1),c1:b.clone().lerp(C.umber,under?.35:0),tone:rn(.82,1.16)*fade,root:.60,n:many(4,2,1),cols:q>1?2:1,fly:fly(x,0)})}};
    for(const g of[-1,1]){
      row(g*.088,.120,.0205,C.umber,C.brown,.002,.04,.735);
      row(g*.064,.092,.0180,C.brown,g>0?C.tawny:C.bark,.005,g>0?.35:.05,.735);
      row(g*.046,.070,.0150,C.brown,g>0?C.tawny:C.brown,.008,.16,.74);
      if(q){row(g*.032,.054,.0125,C.umber,C.bark,.010,.08,.75);row(g*.020,.042,.0105,C.umber,C.brown,.012,.06,.76)}
      if(q>1){row(g*.010,.033,.0088,C.umber,C.bark,.013,.10,.76);row(g*.003,.024,.0072,C.brown,C.bark,.012,.10,.77);row(g*.0002,.020,.0064,C.umber,C.brown,.011,.10,.77)}}
    // scapulars run off the back over the root of the wing
    const N=many(5,3,1);for(let r=0;r<N;r++)for(let i=0;i<many(9,5,2);i++){const u=i/many(8,4,1),z=lerp(-.135,.060,(r+.3*rn())/N),x0=lerp(.030,.105,u),len=lerp(.105,.135,r/N);
      L.feather((t: number,k: number)=>{const zz=z+len*t,xx=x0+.030*t*u+k*.0165*many(1,1.7,3.2),b=trunk(Math.min(zz,.2)),y=b[2]+b[1]*Math.sqrt(Math.max(.05,1-Math.min(.95,(xx/(b[0]*1.35))**2)))+.010-.010*u*t-.0016*k*k-r*.0012;return [[s*xx,y,zz],unit([s*(xx*4+k*.2),1,.08])]},COVERT,{photo:[10+(rn(0,4)|0),.52,rn()<.5?1:-1],c0:C.umber,c1:rn()<.3?C.tawny:C.bark,tone:rn(.8,1.15),root:.62,n:many(5,2,1),fly:t=>[s,.30*u,0,0]})}
    // the thumb feathers on the wrist
    if(q)for(let i=0;i<3;i++)quill(.548+.012*i,-.004,.85+.13*i,.098-.012*i,.0115,{y:.022+.002*i,flex:.05,c0:C.slate,c1:C.coal,tone:1,n:many(5,2)});
  }
  const g=L.geometry();g.scale(.90,.90,.90);g.computeBoundingSphere();return g
}

// Joints are given at full size and the bird is drawn at nine tenths.
const SCALED=FLY.replace('float ph=aPose.x','p/=.90;float ph=aPose.x').replace('return;}','p*=.90;return;}').replace(/\}$/,'p*=.90;\n}');
type Defined=T.Material&{defines?:Record<string,unknown>};
export interface Eagles extends T.InstancedMesh{
  set(i: number,at: T.Matrix4,phase: number,strength: number,clock: number,fold?: number): void;
}
// A flock in one mesh. set(i, matrix, phase, strength, clock, fold) places a bird.
export function eagles(count: number,quality: number){
  const g=eagleGeometry(quality),pose=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);g.setAttribute('aPose',pose);let m: T.MeshStandardMaterial | T.ShaderMaterial;
  if(LIGHT)m=lit({side:T.DoubleSide,mats:false,head:SCALED,bend:'vec3 on=objectNormal;fly(transformed,on);n=normalize(mat3(M)*on);'});
  else{
    m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.7,metalness:0,envMapIntensity:.65,alphaTest:.45,alphaToCoverage:true});
    (m as Defined).defines={...(m as Defined).defines,USE_UV:''};
    m.onBeforeCompile=s=>{Object.assign(s.uniforms,{quills:PH.pQuill,plume:PLUME.map,vane:PLUME.rel,sun:U.sun});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+SCALED).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 flown=position;fly(flown,objectNormal);').replace('#include <begin_vertex>','vec3 transformed=flown;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D plume,vane,quills;uniform vec3 sun;')
       .replace('#include <color_fragment>',`bool real=vUv.x>1.5;vec2 at=real?vec2(vUv.x-2.,vUv.y):vUv;vec4 fe=texture2D(plume,at),va=texture2D(vane,at),ph=texture2D(quills,at);if(real){fe=vec4(.6,0.,0.,ph.a);va=vec4(.5,.5,1.,.7);}bool quill=!real&&vUv.y<.25;
        vec3 ink=vColor.rgb*fe.r/.6;ink=mix(ink,ink*vec3(1.9,1.75,1.55)+vec3(.012,.009,.006),fe.g*(quill?.25:.75));ink=mix(ink,vec3(.20,.15,.10)*(gl_FrontFacing?.45:1.3)+ink*.3,fe.b*(quill?.75:.25));
        // the underside of the quills is paler and shows its bars
        if(quill&&!gl_FrontFacing)ink=ink*1.45+vec3(.014,.013,.012);
        if(real){// a covert takes its own colour and the light and dark of the picture
         float l=dot(ph.rgb,vec3(.3,.6,.1));ink=vColor.b>1.5?ph.rgb*vec3(1.16,1.,.84)*vColor.r*1.02:vColor.rgb*clamp(l/.032,.35,2.4)*.95;quill=vColor.b>1.5;if(quill&&!gl_FrontFacing)ink=ink*1.5+vec3(.010,.009,.008);}
        diffuseColor.rgb=ink;diffuseColor.a=fe.a;`)
       .replace('#include <normal_fragment_maps>',`{vec3 e1=dFdx(-vViewPosition),e2=dFdy(-vViewPosition);vec2 d1=dFdx(vUv),d2=dFdy(vUv);vec3 k2=cross(e2,normal),k1=cross(normal,e1),tt=k2*d1.x+k1*d2.x,bb=k2*d1.y+k1*d2.y;float iv=inversesqrt(max(max(dot(tt,tt),dot(bb,bb)),1e-20));vec3 q=va.xyz*2.-1.;normal=normalize(tt*iv*q.x+bb*iv*q.y+normal*q.z);
        if(real){float hh=dot(ph.rgb,vec3(.3,.6,.1))*.012,dd=dot(e1,k2);vec3 gr=sign(dd)*(dFdx(hh)*k2+dFdy(hh)*k1);normal=normalize(abs(dd)*normal-gr*faceDirection);}}`)
       .replace('#include <roughnessmap_fragment>','float roughnessFactor=quill?(real?.68:.50):.80;')
       // thin vanes glow with the sun behind them
       .replace('#include <emissivemap_fragment>',`{vec3 sv=normalize((viewMatrix*vec4(sun,0.)).xyz);float through=max(0.,-dot(normal,sv));totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.6,1.05,.55)*through*va.a*(quill?(real?.42:.75):.10);}`)
       // loose barbs catch light at the rim
       .replace('#include <opaque_fragment>',`{float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);outgoingLight+=diffuseColor.rgb*rim*vec3(.9,.8,.7)*(quill?.25:.8);}
       #include <opaque_fragment>`)};
  }
  const mesh=new T.InstancedMesh(g,m,count) as T.InstancedMesh as Eagles;mesh.frustumCulled=false;mesh.castShadow=!LIGHT;
  if(!LIGHT){const d=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});d.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+SCALED).replace('#include <begin_vertex>','vec3 transformed=position,on=vec3(0.,1.,0.);fly(transformed,on);')};mesh.customDepthMaterial=d}
  mesh.set=(i: number,at: T.Matrix4,phase: number,strength: number,clock: number,fold=0)=>{mesh.setMatrixAt(i,at);pose.setXYZW(i,phase,strength,clock,fold);mesh.instanceMatrix.needsUpdate=pose.needsUpdate=true};
  return mesh
}
