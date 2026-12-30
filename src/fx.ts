import * as T from 'three';
import {SHIP} from './place.ts';
import {V,U,SKY,rnd,clamp,pass} from './core.ts';
import {height} from './world.ts';
import {LIGHT,sparks} from './light.ts';
import type {Vec, XYZ} from './types.ts';
const MAX=LIGHT?700:2200;
// How a particle behaves beyond the plain ones. d drag, g fall, w wind, hug the ground, b another look.
// Over the sea everything stays on its surface.
const floor=(x: number,z: number)=>SHIP?Math.max(height(x,z),0):height(x,z);
interface Drift{d?:number;g?:number;w?:number;hug?:number;b?:number;own?:(a:number,b:number)=>number}
interface Particle{t:number;x:number;y:number;z:number;vx:number;vy:number;vz:number;life:number;age:number;s0:number;s1:number;r:number;g:number;b:number;a:number;rot:number;vr:number;u:number;v:number;gr:number;dr:number;w:number;hug:number;d:number;bounced:boolean}
interface Blaze{o:Vec;s:number;t:number;a:number;lone?:number}
interface Fragment{x:number;y:number;z:number;vx:number;vy:number;vz:number;t:number;a:number;oil:number}
type RGB=[number,number,number];

// Looks only: the shared generator drives the battle and must keep its order.
let seed=11;const own=(a?: number,b?: number)=>{seed=seed*16807%2147483647;return a!+seed/2147483647*(b!-a!)};
const CORE={own},BALL={d:2.1,own,w:.7,b:4},SOOT={d:1.1,own,w:1.5,b:0},RING={d:2.3,own,hug:1},EMBER={g:3.5,d:.9,own},CLOD={g:9.8,d:.35,own},RISE={g:-1.2,d:.5,own,w:1.6},
  HAZE={d:.9,own,w:.8},SPOUT={d:2.6,own,w:.5},SHEET={d:.02,own,hug:1,b:5},CHIP={g:9.8,d:.5,own,b:6},LICK={d:.5,own,w:.9},FRAG={g:9.8,d:.25,own};
// One cloud, ray marched at load into a sheet: two shapes, eight ages each. The channels
// hold the surface slope, how far a lobe stands out of its creases, and the coverage.
const cloud=new T.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv*4.;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 v;
  float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+1.),f.x),f.y),f.z);}
  float t,id;
  float lobes(vec3 p){vec3 q=p*(2.5-.7*t)+id*7.3+vec3(0.,-t*.9,t*.7);q+=.35*vec3(vn(q*1.3+4.),vn(q*1.3+9.),0.);
   return abs(vn(q)*2.-1.)*.62+abs(vn(q*2.1+3.1)*2.-1.)*.30+abs(vn(q*4.4+1.7)*2.-1.)*.16+abs(vn(q*9.1)*2.-1.)*.07;}
  float shell(vec3 p){return .47+.46*lobes(p)-.10*t-length(p*vec3(1.,1.06,1.));}
  void main(){vec2 c=floor(v),q=(fract(v)*2.-1.)*1.04;id=floor(c.y*.5);t=(c.x+4.*mod(c.y,2.))/7.;
   if(dot(q,q)>1.){gl_FragColor=vec4(.5,.5,.5,0.);return;}
   float through=1.,w=0.;vec3 at=vec3(0.);
   for(int i=0;i<30;i++){vec3 p=vec3(q,.95-float(i)*.0633);float s=shell(p);if(s<=0.)continue;
    float d=1.-exp(-s*4.6*pow(.10,t));at+=p*through*d;w+=through*d;through*=1.-d;if(through<.02)break;}
   if(w<.004){gl_FragColor=vec4(.5,.5,.5,0.);return;}
   at/=w;float e=.05,s=shell(at);vec3 n=normalize(vec3(s-shell(at+vec3(e,0,0)),s-shell(at+vec3(0,e,0)),s-shell(at+vec3(0,0,e)))+vec3(0,0,.012));
   gl_FragColor=vec4(n.xy*.5+.5,clamp(lobes(at)*1.35,0.,1.),smoothstep(0.,.96,1.-through)*(1.-smoothstep(.8,1.,length(q))));}`});
const BLAZES=6;
export class FX{
  declare A: T.InstancedBufferAttribute;
  declare B: T.InstancedBufferAttribute;
  declare C: T.InstancedBufferAttribute;
  declare g: T.InstancedBufferGeometry;
  declare l: Particle[];
  declare sheet: T.WebGLRenderTarget;
  declare blaze: T.Vector4[];
  declare m: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
  declare born: T.InstancedBufferAttribute;
  declare scorch: T.InstancedMesh<T.CircleGeometry, T.ShaderMaterial>;
  declare sc: number;
  declare lights: T.PointLight[];
  declare li: number;
  declare fires: Blaze[];
  declare frags: Fragment[];
  constructor(scene: T.Scene,r: T.WebGLRenderer){const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);
   this.A=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage);this.B=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage);this.C=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage);
   g.setAttribute('aP',this.A);g.setAttribute('aC',this.B);g.setAttribute('aX',this.C);this.g=g;this.l=[];
   this.sheet=new T.WebGLRenderTarget(1024,1024,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:false});this.bake(r);
   this.blaze=Array.from({length:BLAZES},()=>new T.Vector4());
   let m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{tN:U.tN,sun:U.sun,fogD:U.fogD,depth:U.depth,time:U.time,cl:{value:this.sheet.texture},blaze:{value:this.blaze}},
    vertexShader:`attribute vec4 aP,aC,aX;varying vec2 v;varying vec4 c,x,haze,glow;varying vec3 sv,soft;uniform vec3 sun;uniform float fogD;uniform vec4 blaze[${BLAZES}];${SKY}
    void main(){v=position.xy;c=aC;float k=floor(aX.y),size=aP.w;x=vec4(k,fract(aX.y),aX.zw);
     vec4 p=viewMatrix*vec4(aP.xyz,1.);vec2 q=v*size;sv=mat3(viewMatrix)*sun;glow=vec4(0.);
     // Nearby fires light smoke and dust from their own side.
     if(k==0.||k==4.){for(int i=0;i<${BLAZES};i++){vec3 l=blaze[i].xyz-aP.xyz;float r=dot(l,l),a=blaze[i].w/(1.+r*.5);glow+=vec4(l*inversesqrt(r+.2)*a,a);}glow.xyz=mat3(viewMatrix)*glow.xyz;}
     if(k==2.){ // sparks streak along their flight
      vec3 f=mat3(viewMatrix)*aX.xzw;float l=length(f.xy);vec2 d=l>.01?f.xy/l:vec2(0.,1.);float w=mix(1.,.24,smoothstep(.2,2.,l));
      q=d*v.y*(size*w+min(l*.022,.4))+vec2(d.y,-d.x)*v.x*size*w;}
     else if(k==1.)q=vec2(v.x*1.25+(v.y+1.)*(.30*(mat3(viewMatrix)*vec3(1.,0.,.2)).x+.18*sin(aX.x)),v.y*2.1+1.35)*size;
     else if(k==5.){vec2 d=(mat3(viewMatrix)*vec3(1.,0.,.17)).xy;q=vec2(v.x*max(abs(d.x),.35),d.y*sign(d.x+.001)*v.x*.6+v.y*.17+.10)*size;x.z+=aX.x;}
     else{float s=sin(aX.x),o=cos(aX.x);mat2 m=mat2(o,s,-s,o);if(k==6.)q.y*=.16;q=m*q;sv.xy=sv.xy*m;glow.xy=glow.xy*m;}
     p.xy+=q;soft=vec3(-p.z,size,dot(normalize((vec4(p.xyz,0.)*viewMatrix).xyz),sun));
     vec3 e=aP.xyz-cameraPosition;float r=length(e);haze=air(e/r,r,fogD,sun);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 v;varying vec4 c,x,haze,glow;varying vec3 sv,soft;uniform sampler2D tN,cl;uniform float time;uniform highp sampler2D depth;
    // Last frame's world depth. One frame of lag is invisible under a soft edge.
    float gap(){vec4 a=texelFetch(depth,min(ivec2(gl_FragCoord.xy)/2,textureSize(depth,0)-1),0);float e=(a.g*65280.+a.b*255.)/65535.;return .12/max(e*e,1e-6)-soft.x;}
    vec4 puff(vec2 p,float f,float s,float b){return texture2D(cl,(vec2(mod(f,4.),floor(f*.25)+s*2.)+clamp(p/1.04*.5+.5,.004,.996))*.25,b);}
    void main(){float r=length(v),k=x.x,t=x.y;
     if(k==3.||k==6.){ // grit: a faceted chip, or a long splinter
      if(max(abs(v.x+v.y*(x.w-.5))*(1.3+x.z),abs(v.y)+abs(v.x)*(.3+x.w))>.74)discard;
      gl_FragColor=vec4(mix(c.rgb*mix(vec3(.72,.46,.30),vec3(.36,.22,.16),1.-smoothstep(-.35,.35,dot(v+.5*(x.zw-.5),sv.xy))),haze.rgb,haze.a),1.)*c.a;return;}
     if(k==1.){ // flame: tongues that tear off at the top
      float y=v.y*.5+.5;vec2 u=vec2(v.x*.085+x.z,y*.17+x.w-t*.40);float a=texture2D(tN,u*.8).r-.5,b=texture2D(tN,vec2(v.x*.21+x.w,y*.30+x.z-t*.95)).r-.5;
      float w=.66*sqrt(clamp(y*3.4+.10,0.,1.))*pow(1.-y,.62),f=1.-abs(v.x+a*4.6*y+b*1.7*y)/max(w,.02);
      float h=f-(b*2.6+a*1.2)*(.30+1.5*y)-t*t*.9-y*.28-.05,d=smoothstep(0.,.18,h)*smoothstep(0.,.22,y+a*.5);
      vec3 g=mix(vec3(1.05,.10,.008),vec3(2.5,.62,.05),smoothstep(0.,.30,h));g=mix(g,vec3(3.4,1.45,.24),smoothstep(.36,1.,h*(1.3-y*.8)));
      d*=c.a*smoothstep(-.1,.25,gap()+.1);gl_FragColor=vec4(g*d*.72,d*.55);return;}
     if(k==5.){ // a sheet of sand running low over the pan
      vec2 u=vec2(v.x*.21+x.z-time*.11,v.y*.05+x.w);float n=texture2D(tN,u).r*.6+texture2D(tN,u*vec2(2.3,3.1)-vec2(time*.10,0.)).r*.4;
      float d=smoothstep(.36,.64,n)*(1.-v.x*v.x)*(1.-v.x*v.x)*smoothstep(-1.,-.5,v.y)*pow(max(0.,.5-.5*v.y),1.4)*2.;
      d*=c.a*smoothstep(0.,1.4,gap())*smoothstep(2.,9.,soft.x);gl_FragColor=vec4(mix(c.rgb*(vec3(1.62,1.22,.84)*.62+vec3(.41,.39,.39)*.8),haze.rgb,haze.a),1.)*d;return;}
     if(r>1.)discard;
     if(k==2.){float d=pow(1.-r,1.8);if(soft.y>.5)d*=smoothstep(0.,1.6,gap()+.1);gl_FragColor=vec4(c.rgb*vec3(1.,1.-.45*t,1.-.8*t)*c.a*d*1.5,soft.y>.5?0.:c.a*d*.5);return;}
     // Fire and smoke are the same rolling cloud. Two ages blend while fine noise frays the rim.
     float side=x.z>.5?-1.:1.,id=step(.5,x.w),fine=texture2D(tN,v*.24+x.zw-t*.07).r-.5;
     vec2 p=vec2(v.x*side,v.y)+vec2(fine,-fine)*.09;float age=(k==4.?min(.15+t*.9,.999):.12+t*.86)*7.,f=floor(age);
     vec4 a=mix(puff(p,f,id,t*2.2),puff(p,min(f+1.,7.),id,t*2.2),age-f);
     float rise=a.b+fine*.35,d=smoothstep(0.,1.,a.a*(1.+.5*t)-(.08+.62*t)*(.5-fine*1.9)*(1.-.45*a.a));
     // Old smoke thins from the rim inward, so stacked puffs melt together.
     d=pow(d,1.+2.2*t)*mix(1.,1.-r*r,smoothstep(.05,.45,t))*smoothstep(0.,1.,(gap()+.12)/min(.12+soft.y*.55,1.4));
     vec3 N=vec3((a.rg*2.-1.)*vec2(side,1.),0.);N.xy+=v*.25;N.z=sqrt(max(.06,1.-dot(N.xy,N.xy)));N=normalize(N);
     float lit=clamp(dot(N,sv)*.70+.30,0.,1.)*mix(.42,1.12,smoothstep(.12,.62,rise)),dark=1.-smoothstep(.10,.30,c.r);
     vec3 g=(c.rgb+.022*dark)*(vec3(1.62,1.22,.84)*lit*1.15+vec3(.41,.39,.39)*(.60+.40*N.y)*mix(.5,1.08,smoothstep(.1,.6,rise)));
     g+=(c.rgb+.03)*vec3(1.5,1.05,.62)*pow(max(soft.z,0.),5.)*(1.-d)*.9;
     g+=(c.rgb*.8+.05)*vec3(3.4,.98,.14)*max(0.,glow.w*.45+dot(N,glow.xyz)*.75);
     if(k==4.){ // It burns white for a moment, orange on the lobes, then only down in the creases.
      float q=t*2.7+x.z*x.z*.62-.10,h=.98-q*.92+(rise-.42)*mix(1.7,-1.1,smoothstep(.30,.72,q))+fine*mix(1.3,2.8,smoothstep(.3,.7,q));
      vec3 e=mix(vec3(.55,.035,.004),vec3(2.1,.42,.03),smoothstep(.10,.42,h));e=mix(e,vec3(3.4,1.25,.15),smoothstep(.45,.95,h));e=mix(e,vec3(6.5,4.6,2.1),smoothstep(.98,1.5,h));
      g=mix(g,e,smoothstep(.02,.24,h));}
     gl_FragColor=vec4(mix(g,haze.rgb,haze.a*(k==4.?.5:1.)),1.)*(d*c.a);}`});
   if(LIGHT)m=sparks(m.vertexShader.replace(/if\(k==0\.\|\|k==4\.\)\{for[^\n]*/,'').replace(/uniform vec4 blaze[^;]*;/,''));else m.uniforms.cl.value=this.sheet.texture;
   this.m=new T.Mesh(g,m);this.m.frustumCulled=false;this.m.renderOrder=5;scene.add(this.m);
   const disc=new T.CircleGeometry(1,24).rotateX(-1.5708);this.born=new T.InstancedBufferAttribute(new Float32Array(24).fill(-99),1);disc.setAttribute('born',this.born);
   this.scorch=new T.InstancedMesh(disc,new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,uniforms:{tN:U.tN,time:U.time},vertexShader:'attribute float born;varying vec4 v;uniform float time;void main(){v=vec4(position,time-born);gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec4 v;uniform sampler2D tN;void main(){float r=length(v.xz);vec2 d=v.xz/max(r,.01);float n=texture2D(tN,v.xz*.22).r-.5,m=texture2D(tN,v.xz*.8+.3).r-.5,ray=texture2D(tN,d*.27+r*.03).r-.5;
     float a=smoothstep(1.,.42,r+ray*1.3+n*.5),e=smoothstep(.02,.16,abs(m))*.3+.7;vec3 c=mix(vec3(.013,.010,.009),vec3(.12,.10,.088),smoothstep(.34,.0,r+n*.8)*(.35+m));
     // Tar keeps glowing in the cracks for a few seconds.
     float h=exp(-v.w*.42)*smoothstep(.62,.05,r+n)*smoothstep(.55,.15,texture2D(tN,v.xz*.42).g);
     gl_FragColor=vec4(c*(.8+m)+vec3(3.2,.62,.05)*h,min(1.,a*.95*e+h));}`}),24);this.scorch.count=0;this.scorch.frustumCulled=false;this.sc=0;scene.add(this.scorch);
   this.lights=[0,1].map(()=>{const l=new T.PointLight(0xff8840,0,60,1.6);scene.add(l);return l});this.li=0;this.fires=[];this.frags=[]}
  static cloud(r: T.WebGLRenderer,to: T.WebGLRenderTarget){pass(r,cloud,to)}
  bake(r: T.WebGLRenderer){if(LIGHT)return;pass(r,cloud,this.sheet);r.setRenderTarget(null)}
  // t: 0 smoke 1 flame 2 spark. Heavy smoke is grit (3). `b` names the other looks: 4 fireball, 5 sand sheet, 6 splinter.
  // `w` is the wind it settles into, `hug` keeps it on the terrain.
  p(t: number,x: number,y: number,z: number,vx: number,vy: number,vz: number,life: number,s0: number,s1: number,r: number,g: number,b: number,a: number,o?: Drift){const R=o?.own||rnd;if(o?.b)t=o.b;else if(t===0&&o?.g!>5)t=3;if(this.l.length>=MAX)this.l.splice(0,20);this.l.push({t,x,y,z,vx,vy,vz,life,age:0,s0,s1,r,g,b,a,rot:R(0,6.28),vr:R(-.5,.5)*(t===3||t===6?14:t===5?0:1),u:R(0,1),v:R(0,1),gr:o?.g||0,dr:o?.d??1,w:o?.w||0,hug:o?.hug?y-floor(x,z):0,d:0,bounced:false})}
  debris(p: T.Vector3,d: T.Vector3,force: number,wood: boolean){
    const k=clamp(force,.2,1.5);
    for(let i=0;i<3+5*k;i++){
      const a=rnd(6.28),r=rnd(.4,2.1)*k,axial=rnd(-.7,1.9)*k;
      this.p(0,p.x,p.y+.045,p.z,Math.sin(a)*r+d.x*axial,rnd(.4,2.8)*k,Math.cos(a)*r+d.z*axial,
        rnd(.38,.84),.028*k,.014,.62,wood?.28:.48,wood?.1:.33,.95,{g:9.8,d:.45})
    }
  }
  // A planted foot throws coarse grit backwards. The finer dust drifts
  // with the valley breeze. Both use the same particle buffer as impacts.
  footfall(p: T.Vector3,yaw: number,speed: number,scale: number,foot: number){
    const power=clamp((speed-.7)/3.2)*scale;
    if(power<.1)return;
    const s=Math.sin(yaw),c=Math.cos(yaw),side=foot?1:-1;
    const drift=.52+.23*Math.sin(U.time.value*.43+p.z*.08);
    const kick=power*rnd(.65,1.18);
    this.p(0,p.x,p.y+.055,p.z,drift-s*kick*.62,rnd(.21,.45)*power,-c*kick*.62,
      rnd(.74,1.36)*1.35,.07,.24+power*.62,.90,.68,.48,.30+.34*power,{d:.8,w:.7});
    if(power<.55)return;
    for(let i=0;i<2;i++){
      const lateral=side*rnd(-.18,.66)*power;
      this.p(0,p.x,p.y+.04,p.z,c*lateral-s*kick,rnd(.55,1.44)*power,-s*lateral-c*kick,
        .41,.023,.012,.69,.43,.24,.83,{g:9.8,d:.48})
    }
  }
  // A body lands: a low ring rolls outwards, grit jumps, a haze hangs behind.
  fall(p: T.Vector3,k: number){
    const n=Math.ceil(12*k),turn=rnd(6.28);
    for(let i=0;i<n;i++){
      const a=turn+i/n*6.28+rnd(-.2,.2),v=rnd(2.2,3.8)*k,c=Math.cos(a),s=Math.sin(a);
      this.p(0,p.x+c*.3,p.y+.1,p.z+s*.3,c*v,rnd(.2,.7)*k,s*v,rnd(1,1.9),.2,rnd(.8,1.3)*k,.95,.72,.5,rnd(.8,1),{d:2.4})
    }
    for(let i=0;i<4;i++)this.p(0,p.x+rnd(-.4,.4),p.y+.25,p.z+rnd(-.4,.4),rnd(.1,.6),rnd(.4,1)*k,rnd(-.2,.2),
      rnd(2.2,3.6),.4,rnd(1.4,2.2)*k,.95,.74,.53,.6,{d:.9});
    for(let i=0;i<14*k;i++){
      const a=rnd(6.28),v=rnd(.6,2.8)*k;
      this.p(0,p.x,p.y+.06,p.z,Math.cos(a)*v,rnd(1.2,3.6)*k,Math.sin(a)*v,rnd(.5,1),rnd(.028,.06),.018,.46,.29,.17,.95,{g:9.8,d:.4})
    }
  }
  skid(p: T.Vector3,vx: number,vz: number,s: number){
    this.p(0,p.x,p.y,p.z,vx*.3+rnd(-.3,.3),rnd(.25,.7),vz*.3+rnd(-.3,.3),rnd(.7,1.3),.1,rnd(.5,.9)*s,.92,.69,.48,.65,{d:1.4});
    this.p(0,p.x,p.y,p.z,vx*.6+rnd(-.4,.4),rnd(.5,1.5),vz*.6+rnd(-.4,.4),.5,.026,.012,.52,.35,.22,.9,{g:9.8,d:.5})
  }
  // A helmet strike rings off sparks and shears red hairs from the crest.
  helmet(p: T.Vector3,d: T.Vector3,k: number){
    this.sparks(p,Math.ceil(12*k),[5,3.2,1.3],.55);
    for(let i=0;i<14;i++)this.p(0,p.x+rnd(-.08,.08),p.y+rnd(.05,.2),p.z+rnd(-.08,.08),d.x*rnd(.5,3)+rnd(-1,1),rnd(.6,2.6),d.z*rnd(.5,3)+rnd(-1,1),
      rnd(1,1.9),rnd(.025,.045),.02,.62,.10,.07,.95,{g:2.2,d:1.8})
  }
  dust(p: T.Vector3,n=8,s=1,up=1.5){for(let i=0;i<n;i++)this.p(0,p.x+rnd(-.3,.3)*s,p.y+.1,p.z+rnd(-.3,.3)*s,rnd(-1.6,1.6)*s,rnd(.3,up)*s,rnd(-1.6,1.6)*s,rnd(.8,2.2),.18*s,rnd(.8,1.7)*s,.80,.58,.40,rnd(.3,.6),{d:2})}
  // A smoke screen: broad low rolls at the rim, taller ones behind, all inside the radius that blinds the towers.
  bank(p: T.Vector3){
    const a=rnd(6.28),r=5.6*Math.sqrt(rnd()),c=Math.cos(a),s=Math.sin(a),x=p.x+c*r,z=p.z+s*r,u=r/5.6,lift=rnd(.2,1);rnd();rnd();rnd();
    this.p(0,x,floor(x,z)+.7+lift*1.1,z,c*.7*u,own(.5,1.3)*(1.3-u),s*.7*u,own(2.8,3.4),1.9,own(3.2,4.2)*(1.12-.25*u),.52,.48,.43,1,HAZE);
    const e=own(0,6.28),h=own(1,5),X=p.x+Math.cos(e)*h,Z=p.z+Math.sin(e)*h;
    this.p(0,X,floor(X,Z)+1.1,Z,own(-.4,.4),own(.2,.7),own(-.4,.4),own(2.8,3.4),2.6,own(4,4.6),.44,.41,.37,1,HAZE)
  }
  // Sand running in the wind, close to the ground.
  gust(x: number,z: number,v: number){if(LIGHT)return;for(let i=0;i<3;i++){const a=x+own(-9,9),b=z+own(-5,5);this.p(0,a,floor(a,b)+.03,b,v*own(1,1.5),0,v*.17,own(2.2,4),own(2.4,3.6),own(4.5,7.5),.90,.68,.46,own(.75,1),SHEET)}}
  // What a hit throws up depends on what it hit.
  // Water throws no sand: what a hit has just kicked up turns into a crown of drops and some spray.
  splash(p: T.Vector3,from: number,k=1){for(let i=Math.min(from,this.l.length);i<this.l.length;i++){const q=this.l[i],a=own(0,6.28),v=own(.3,1.7)*k,mist=i%5===0;
    Object.assign(q,{t:mist?0:2,x:p.x+Math.cos(a)*.08,y:p.y+.05,z:p.z+Math.sin(a)*.08,vx:Math.cos(a)*v,vy:own(1.4,4.6)*k*(mist?.4:1),vz:Math.sin(a)*v,s0:mist?.10:.045,s1:mist?.5*k:.02,r:.66,g:.72,b:.75,a:mist?.4:.8,gr:mist?1:9.8,dr:mist?1.5:.2,w:0,hug:0,bounced:true})}}
  impact(p: T.Vector3,d: T.Vector3,k: number,kind: string){
    const c: RGB=kind==='stone'?[.74,.62,.50]:kind==='cloth'?[.80,.70,.56]:kind==='wood'?[.66,.50,.34]:[.86,.63,.42];
    const back=(v: number,s: number): XYZ=>[-d.x*v+own(-s,s),-d.y*v*.6+own(-s*.4,s),-d.z*v+own(-s,s)];
    if(kind==='sand'){
      for(let i=0;i<7;i++){const u=i/6;this.p(0,p.x,p.y+.05,p.z,own(-.8,.8)*(1.2-u)+d.x*.7,(.6+3.9*u)*k,own(-.8,.8)*(1.2-u)+d.z*.7,own(.7,1.5),.08,own(.45,.7)*(1.35-.7*u)*k,...c as XYZ,own(.75,1),SPOUT)}
      for(let i=0;i<16;i++){const a=own(0,6.28),v=own(.1,1.3);this.p(0,p.x,p.y+.04,p.z,Math.cos(a)*v+d.x*own(0,1.4),own(1.5,5.6)*k,Math.sin(a)*v+d.z*own(0,1.4),own(.5,1.1),own(.014,.032),.012,.62,.40,.24,.95,CLOD)}
      return}
    const n=kind==='cloth'?4:6;
    for(let i=0;i<n;i++)this.p(0,p.x,p.y,p.z,...back(own(.4,kind==='stone'?3.4:1.7)*k,.7),own(.5,1.3),.05,own(.26,.62)*k,...c,own(.5,.85),SPOUT);
    if(kind==='wood')for(let i=0;i<12;i++)this.p(0,p.x,p.y,p.z,...back(own(.8,4.6)*k,1.7),own(.6,1.3),own(.05,.15),.05,...(i%3?[.86,.62,.36]:[.50,.32,.18]) as RGB,1,CHIP);
    else if(kind==='stone'){for(let i=0;i<12;i++)this.p(0,p.x,p.y,p.z,...back(own(.8,4.2)*k,1.9) as XYZ,own(.6,1.2),own(.018,.052),.02,.92,.76,.58,1,CLOD);this.glint(p,d,4,k)}
    else if(kind==='metal')this.glint(p,d,14,k);
    else for(let i=0;i<5;i++)this.p(0,p.x,p.y,p.z,...back(own(.3,1.6),.8) as XYZ,own(.7,1.4),own(.02,.05),.02,.62,.50,.36,.9,CHIP)
  }
  glint(p: T.Vector3,d: T.Vector3,n: number,k: number){for(let i=0;i<n;i++)this.p(2,p.x,p.y,p.z,-d.x*own(1,5)*k+own(-2.4,2.4),own(-.5,4.4)*k,-d.z*own(1,5)*k+own(-2.4,2.4),own(.12,.42),.035,.012,6,3.2,1.1,1,FRAG);this.p(2,p.x,p.y,p.z,0,0,0,.07,.34*k,.2,6,3.4,1.4,.8,CORE)}
  // Rolling wheels leave two low plumes that hang behind the machine.
  wheels(p: T.Vector3,s: number){for(const e of [-1.2,1.2])for(let i=0;i<2;i++)this.p(0,p.x+e+own(-.3,.3),p.y+.15,p.z+own(-1.2,.6),own(-.2,.5),own(.15,.5),own(-.5,.1),own(1.9,3.6),.28,own(1.2,2.2)*s,.94,.74,.54,own(.6,.9),HAZE)}
  // A stone from the onager: a tall jet of sand, a skirt of dust and lumps that trail it.
  slam(p: T.Vector3){
    const g=floor(p.x,p.z);
    for(let i=0;i<14;i++){const u=i/13;this.p(0,p.x+own(-.4,.4),g+.2,p.z+own(-.4,.4),own(-3,3)*(1.2-u),1.2+8.5*u,own(-3,3)*(1.2-u),own(1.4,2.8),.4,own(1.5,2.2)*(1.2-.6*u),.80,.58,.39,own(.8,1),SPOUT)}
    this.skirt(p,g,1.1,16);
    for(let i=0;i<22;i++){const a=own(0,6.28),v=own(1,6);this.p(0,p.x,g+.1,p.z,Math.cos(a)*v,own(3,9),Math.sin(a)*v,own(.9,1.7),own(.03,.12),.03,.52,.36,.25,1,CLOD)}
    this.throw(p,g,5,0)
  }
  skirt(p: T.Vector3,g: number,s: number,n: number){for(let i=0;i<n;i++){const a=i/n*6.28+own(-.2,.2),v=own(6,11)*s,c=Math.cos(a),q=Math.sin(a);this.p(0,p.x+c*.6,g+own(.16,.34),p.z+q*.6,c*v,0,q*v,own(1.5,3.2),.5*s,own(1.3,2.2)*s,.90,.68,.48,own(.5,.8),RING)}}
  // Lumps that drag smoke, and burn when they are oil.
  throw(p: T.Vector3,g: number,n: number,oil: number){for(let i=0;i<n;i++){const a=own(0,6.28),v=own(2.4,6.5);this.frags.push({x:p.x,y:g+.7,z:p.z,vx:Math.cos(a)*v,vy:own(3,6.5),vz:Math.sin(a)*v,t:0,a:0,oil})}}
  // The head of a fire arrow drags its flame, a few sparks and a thread of soot.
  torch(p: Vec,v: Vec){
    for(let i=0;i<2;i++){const u=own(0,.02);this.p(2,p.x-v.x*u,p.y-v.y*u+own(0,.05),p.z-v.z*u,v.x*.9,v.y*.9,v.z*.9,own(.05,.11),.13,.05,...(i?[4.2,1.1,.12]:[5,2.5,.7]) as RGB,1,CORE)}
    const e=own(0,1);if(e<.3)this.p(2,p.x,p.y,p.z,v.x*.3+own(-.7,.7),v.y*.3,v.z*.3+own(-.7,.7),own(.3,.8),.022,.008,6,2.2,.4,1,EMBER);
    else if(e<.75)this.p(0,p.x,p.y,p.z,v.x*.05,.5,v.z*.05,own(.7,1.5),.05,own(.24,.42),.20,.17,.15,.26,HAZE)
  }
  sparks(p: T.Vector3,n=14,c: RGB=[6,3,1],s=1){for(let i=0;i<n;i++)this.p(2,p.x,p.y,p.z,rnd(-6,6)*s,rnd(-1,8)*s,rnd(-6,6)*s,rnd(.25,.9),.09*s,.02,...c,1,{g:14,d:.6});this.p(2,p.x,p.y,p.z,0,0,0,.1,.9*s,.5*s,...c,.8)}
  mark(p: T.Vector3,r: number){const m=new T.Matrix4(),e=.8,n=V(floor(p.x-e,p.z)-floor(p.x+e,p.z),2*e,floor(p.x,p.z-e)-floor(p.x,p.z+e)).normalize(),i=this.sc++%24;m.compose(V(p.x,floor(p.x,p.z)+.06,p.z),new T.Quaternion().setFromUnitVectors(V(0,1,0),n).multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),own(0,6.28))),V(r,1,r));this.scorch.setMatrixAt(i,m);this.born.array[i]=U.time.value;this.born.needsUpdate=true;this.scorch.count=Math.min(24,this.sc);this.scorch.instanceMatrix.needsUpdate=true}
  // An oil jar goes up: a flash, a rolling ball that chokes on its own soot, dust along the
  // ground, burning spills, and lumps that trail smoke.
  burst(p: T.Vector3){
    // The shared generator has always moved this far on a burst, and the battle depends on it.
    for(let i=234;i--;)rnd();
    const g=floor(p.x,p.z),y=Math.max(p.y,g+.5);this.mark(p,2.5);
    this.p(2,p.x,y+.3,p.z,0,0,0,.11,3.4,2.0,7,4.6,2.2,1,CORE);
    for(let i=0;i<13;i++){const a=i*2.4+own(-.4,.4),v=own(.6,5),e=own(.7,1.35);this.p(1,p.x+Math.cos(a)*.35,y+own(-.1,.6),p.z+Math.sin(a)*.35,Math.cos(a)*v,own(.4,4.6),Math.sin(a)*v,own(1.4,2.3),.62*e,own(1.7,2.2)*e,.036,.029,.026,1,BALL)}
    for(let i=0;i<5;i++)this.p(1,p.x+own(-.3,.3),y+.4,p.z+own(-.3,.3),own(-1.1,1.1),3+i*1.25,own(-1.1,1.1),own(1.9,2.8),.6,own(1.8,2.5)-i*.16,.036,.029,.026,1,BALL);
    for(let i=0;i<6;i++)this.p(1,p.x+own(-.9,.9),g+own(.4,.8),p.z+own(-.9,.9),own(-1,1),own(.5,1.9),own(-1,1),own(1.5,2.4),.5,own(1.1,1.6),.03,.024,.021,1,BALL);
    for(let i=0;i<8;i++)this.p(0,p.x+own(-.6,.6),y+own(.6,1.8),p.z+own(-.6,.6),own(-.6,.6),own(1.4,4),own(-.6,.6),own(2.4,3.8),.6,own(2,3),.03,.025,.023,.85,SOOT);
    this.skirt(p,g,1,20);
    // Jets of sand between the lobes, a haze behind them, and pieces of the jar and its crate.
    for(let i=0;i<5;i++){const a=i*1.26+own(-.4,.4),e=own(.7,1.35),c=Math.cos(a)*e,q=Math.sin(a)*e,l=own(5,9);for(let u=.2;u<=1;u+=.16)this.p(0,p.x+c*.5,g+.3,p.z+q*.5,c*l*u,l*1.15*u,q*l*u,own(.7,1.3),.14,.62-.36*u,.96,.80,.62,.9,SPOUT)}
    for(let i=0;i<5;i++)this.p(0,p.x+own(-2,2),g+own(.5,1.1),p.z+own(-2,2),own(-1,1),own(.2,.7),own(-1,1),own(2.6,4.2),1.2,own(2.4,3.4),.86,.66,.47,.42,HAZE);
    for(let i=0;i<9;i++){const a=own(0,6.28),v=own(2,6.5);this.p(0,p.x,y,p.z,Math.cos(a)*v,own(4,9),Math.sin(a)*v,own(1.2,2),own(.08,.22),.1,...(i%2?[.34,.20,.11]:[.55,.24,.13]) as RGB,1,i%2?CHIP:CLOD)}
    for(let i=0;i<30;i++){const a=own(0,6.28),v=own(1,7);this.p(2,p.x,y,p.z,Math.cos(a)*v,own(2,10),Math.sin(a)*v,own(.5,1.9),own(.03,.06),.012,7,2.4,.4,1,EMBER)}
    for(let i=0;i<18;i++){const a=own(0,6.28),v=own(1.5,6);this.p(0,p.x,g+.1,p.z,Math.cos(a)*v,own(3,8),Math.sin(a)*v,own(.7,1.5),own(.03,.09),.03,.40,.27,.19,1,CLOD)}
    this.throw(p,g,5,1)
  }
  // `lone` fires are spills. They burn on their own random numbers and carry no lamp. 2 is a beacon, with a long trail of smoke.
  fire(o: T.Vector3,s: number,t: number,lone?: number){this.fires.push({o,s,t,a:0,lone})}
  step(dt: number,cam: T.PerspectiveCamera){for(const l of this.lights){const i=l.userData.i||0;l.userData.i=i*Math.exp(-dt*(i>45?7:2.6));l.intensity=l.userData.i*(.9+.1*Math.sin(U.time.value*41))}
    this.frags=this.frags.filter(q=>{q.t+=dt;q.a+=dt;q.vy-=9.8*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;
      while(q.a>.028){q.a-=.028;if(q.oil)this.p(1,q.x,q.y-.1,q.z,q.vx*.4,q.vy*.4,q.vz*.4,own(.16,.36),.14,.05,1,1,1,1,LICK);
        this.p(0,q.x,q.y,q.z,q.vx*.1,.2,q.vz*.1,own(.5,1.7),.09,own(.35,.75),...(q.oil?[.09,.075,.068]:[.80,.58,.40]) as RGB,own(.12,.42),HAZE)}
      if(q.y>floor(q.x,q.z)&&q.t<2.5)return true;
      if(q.oil)this.fire(V(q.x,floor(q.x,q.z),q.z),own(.12,.24),own(1.6,4.5),1);return false});
    this.fires=this.fires.filter(f=>{f.t-=dt;f.a+=dt;while(f.a>.07){f.a-=.07;const R=f.lone?own:rnd,s=f.s*clamp(f.t/6,f.lone?.6:.3,1),o=f.o;this.p(1,o.x+R(-.9,.9)*s,o.y+R(.2,.8)*(f.s>.5?.3:.1),o.z+R(-.9,.9)*s,.4,R(1.6,3.4)*s*.6,.2,R(.5,1.1),.62*s,.34*s,1,1,1,.95,f.lone?LICK:{d:.4});
        if(R()<.55&&!(f.lone&&own(0,1)<.5))this.p(0,o.x+R(-.5,.5)*s,o.y+1.8*s,o.z,R(.8,1.8)*.5,R(2.2,3.8)*s,R(-.3,.5),R(5,9)*(f.lone===1?.3:1),.62*s,R(4,6.5)*s*.8,.052,.044,.042,.86,f.lone?{d:.12,own,w:1.7}:{d:.12,w:1.7});
        if(f.lone)continue;
        // Low flames spread at the foot, one tall lick stands in the middle.
        this.p(1,o.x+own(-1.2,1.2)*s,o.y,o.z+own(-1.2,1.2)*s,.3,own(.3,1)*s,.1,own(.35,.7),.38*s,.2*s,1,1,1,1,LICK);
        if(own(0,1)<.5)this.p(1,o.x+own(-.4,.4)*s,o.y+.3*s,o.z+own(-.4,.4)*s,.5,own(1.4,2.6)*s,.1,own(.6,1.1),.85*s,.5*s,1,1,1,.95,LICK);
        if(own(0,1)<.4)this.p(2,o.x+own(-.6,.6)*s,o.y+own(.5,1.6)*s,o.z+own(-.6,.6)*s,own(-.2,1.4),own(1.5,3.6),own(-.6,.6),own(.8,2.2),.03,.012,6,2.1,.35,1,RISE)}return f.t>0});
    // The newest blaze holds a flickering lamp whenever no blast needs it.
    const f=this.fires.filter(f=>!f.lone).pop(),lamp=this.lights[1];if(f){const i=34*f.s*clamp(f.t/3)*(.82+.18*Math.sin(f.t*23+Math.sin(f.t*9)*2));if(lamp.userData.i<i){lamp.userData.i=i;lamp.position.set(f.o.x,f.o.y+1.2*f.s,f.o.z)}}
    let b=0;for(const l of this.lights)this.blaze[b++].set(l.position.x,l.position.y,l.position.z,Math.min(l.userData.i*.02,1.6));
    for(let i=this.fires.length;i--&&b<BLAZES;){const f=this.fires[i];if(f.s>.3)this.blaze[b++].set(f.o.x,f.o.y+.8*f.s,f.o.z,f.s*clamp(f.t/3)*(.85+.15*Math.sin(f.t*19+i)))}
    while(b<BLAZES)this.blaze[b++].w=0;
    const L=this.l,e=cam.matrixWorld.elements,cx=e[12],cy=e[13],cz=e[14],fx=-e[8],fy=-e[9],fz=-e[10];let n=0;
    for(const q of L){q.age+=dt;if(q.age>=q.life)continue;const k=Math.exp(-q.dr*dt),w=q.w&&q.w*(1-Math.exp(-dt*.9));q.vx=q.vx*k+w;q.vz=q.vz*k+w*.17;q.vy=q.vy*k-q.gr*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;if(q.hug)q.y=floor(q.x,q.z)+q.hug+q.age*.12;else if(q.gr>0&&q.vy<0){
        const ground=floor(q.x,q.z)+.012;
        if(q.y<ground){if(q.vy>-.65||q.bounced)continue;
          q.bounced=true;q.y=ground;q.vy*=-.32;q.vx*=.62;q.vz*=.62}
      }
      q.rot+=q.vr*dt;q.d=(q.x-cx)*fx+(q.y-cy)*fy+(q.z-cz)*fz;L[n++]=q}
    L.length=n;L.sort((a,b)=>b.d-a.d);const A=this.A.array,B=this.B.array,C=this.C.array;let i=0;
    for(const q of L){if(q.d<.2)continue;
      const t=q.age/q.life,u=1-t,f=q.t===0?Math.min(1,t*7)*u*(1-t*.3)*clamp(q.d/4):q.t===4?Math.min(1,u*1.6)*clamp(q.d/3):q.t===5?Math.min(1,t*4,u*3):q.t===3||q.t===6?Math.min(1,u*4):q.t===2?u:1-t*t;
      A[i]=q.x;A[i+1]=q.y;A[i+2]=q.z;A[i+3]=q.s0+(q.s1-q.s0)*(q.t===0||q.t===4?1-u*u:t);
      B[i]=q.r;B[i+1]=q.g;B[i+2]=q.b;B[i+3]=q.a*f;
      C[i+1]=q.t+Math.min(t,.999);if(q.t===2){C[i]=q.vx;C[i+2]=q.vy;C[i+3]=q.vz}else{C[i]=q.rot;C[i+2]=q.u;C[i+3]=q.v}i+=4}
    this.g.instanceCount=i/4;this.m.visible=i>0;if(i)for(const a of[this.A,this.B,this.C]){a.clearUpdateRanges();a.addUpdateRange(0,i);a.needsUpdate=true}}}
