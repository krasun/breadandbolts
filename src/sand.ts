// Pula's floor. Bake the traffic into one small field instead of drawing a decal for
// each scuff. The two scales of relief stay in world space when the player focuses.
import * as T from 'three';
import {COLUMNS, RX, RZ, oval} from './arena.ts';
import {PH, U} from './core.ts';
import {LIGHT} from './light.ts';

let tracks:T.DataTexture | undefined;
function traffic(){
  const n=LIGHT?1024:1536,k=n/100,field=new Uint8Array(n*n*4);
  let state=533;
  const dice=()=> (state=state*16807%2147483647)/2147483647;
  // Elliptical brush, with a firm centre and a feathered edge.
  function stamp(channel:number,x:number,z:number,w:number,h:number,yaw:number,value:number){
    const u=n/2+x*k,v=n/2+z*k,span=Math.ceil(k*Math.max(w,h));
    const sn=Math.sin(yaw),cs=Math.cos(yaw);
    const left=Math.max(0,Math.floor(u-span)),right=Math.min(n,u+span);
    const low=Math.max(0,Math.floor(v-span)),high=Math.min(n,v+span);
    for(let i=low;i<high;i++)for(let j=left;j<right;j++){
      const a=(cs*(j-u)-sn*(i-v))/(w*k),b=(sn*(j-u)+cs*(i-v))/(h*k);
      const d=1-a*a-b*b;
      if(d<=0)continue;
      const id=(i*n+j)*4+channel;
      field[id]=Math.max(field[id],255*value*Math.min(1,d*1.65));
    }
  }
  for(const {x,z} of COLUMNS){
    stamp(2,x,z,2.55,2.55,0,0.45);
    stamp(2,x,z,1.58,1.58,0,1);
    for(let i=0;i<18;i++){
      const a=dice()*6.28,r=1.1+dice()*2.2;
      stamp(3,x+r*Math.sin(a),z+r*Math.cos(a),0.2+dice()*0.6,0.3+dice(),a,dice());
    }
  }
  // Scuffed paths through the entrances. Stagger the heels either side of each stride.
  for(let gate=0;gate<8;gate++){
    const [x,z]=oval(gate*6);
    for(let run=0;run<6;run++){
      const dx=32*(dice()-0.5)-x,dz=32*(dice()-0.5)-z;
      const len=Math.hypot(dx,dz),a=Math.atan2(dx,dz),s=Math.sin(a),c=Math.cos(a);
      for(let step=0,t=0;t<len;step++,t+=0.62+dice()*0.45){
        const by=(step%2?0.13:-0.13)+Math.sin(t*0.22+run)*0.64;
        const u=x+t*s+by*c,v=z+t*c-by*s,pressure=dice()**2;
        stamp(1,u,v,0.4+dice()*0.9,1+dice(),a,0.15+0.55*pressure);
        stamp(0,u,v,0.086,0.145,a+by*0.22,pressure);
        stamp(0,u-0.15*s,v-0.15*c,0.071,0.068,a,pressure*0.88);
      }
    }
  }
  // The wheelwright's two narrow ruts are drawn analytically in the shader.
  // Pairs of hooves churn up the strip in between.
  for(let i=0;i<1100;i++){
    const a=i*0.035,off=(dice()-0.5)*1.5,x=Math.sin(a)*(26+off),z=-Math.cos(a)*(36+off);
    stamp(0,x,z,0.093,0.125,1.57-a,dice());
    stamp(1,x,z,0.44+dice()*0.56,0.85,1.57-a,dice()*0.95);
  }
  const t=new T.DataTexture(field,n,n);
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}

export function arenaSand(){
  const m=new T.MeshStandardMaterial({roughness:0.95,envMapIntensity:0.69});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{tN:U.tN,pS:PH.pS,nS:PH.nS,pR:PH.pR,nR:PH.nR,traffic:{value:tracks??=traffic()}});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSite;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSite=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D tN,pS,nS,pR,nR,traffic;
      varying vec3 vSite;`)
    .replace('#include <color_fragment>',`
      vec2 p=vSite.xz;
      vec4 a=texture2D(tN,p*.022),b=texture2D(tN,p*.104),c=texture2D(tN,p*.59);
      vec2 uv=p*.01+.5;
      vec4 wear=texture2D(traffic,uv);
      // The outer courses collect gravel and weeds. The middle is a thin layer
      // of crushed lime over compacted red earth, worn through along the paths.
      float edge=length(p/vec2(${RX}.,${RZ}.));
      float fringe=smoothstep(.86,1.05,edge+(b.r-.5)*.15+(c.r-.5)*.05);
      float gravel=clamp(fringe+wear.a*.92,0.,1.);
      vec3 grit=texture2D(pS,p*.36).rgb,chip=texture2D(pR,p*.46).rgb;
      float fine=texture2D(pS,p.yx*1.47).r;
      float powder=smoothstep(.32,.62,.55*a.r+.32*b.r+.13*c.r-.14*wear.g);
      vec3 base=mix(vec3(.352,.264,.175),vec3(.634,.54,.405),powder);
      base*=vec3(.48)+grit*3.22;
      // An uneven rake crosses the surface in short strokes and fades where
      // traffic has disturbed it. Fine marks disappear before they alias.
      vec2 comb=vec2(p.x*.79+p.y*.61,p.y*.79-p.x*.61);
      float rake=comb.x*37.+a.r*16.+b.r*3.5+c.r;
      float strokes=(1.-smoothstep(1.,4.,fwidth(rake)))*smoothstep(.37,.60,b.r)*(1.-wear.g);
      base*=1.-.07*strokes*(.55+.45*cos(rake));
      base=mix(base,vec3(.27,.225,.13)*(.41+chip*4.4),gravel*.92);
      float ridge=length(p/vec2(26.,36.));
      float meters=(ridge-1.)*30.,rut=abs(meters)-.92+.14*(c.r-.5)+.3*(b.r-.5);
      float worn=exp(-meters*meters*.26);
      float cut=exp(-rut*rut*52.),bank=abs(rut)-.19,lip=exp(-bank*bank*83.);
      float scrape=wear.r*(.85+c.r);
      base*=1.-.35*cut+.095*lip-.19*worn-.21*wear.g-.38*scrape;
      base*=1.-.47*wear.b-.28*smoothstep(.975,1.,edge);
      base*=.70+.39*c.r+.55*fine;
      diffuseColor.rgb=base;`)
    .replace('#include <normal_fragment_maps>',`
      vec2 grains=(texture2D(nS,p*.36).xy-.5)*vec2(1.,-1.);
      vec2 chips=(texture2D(nR,p*.46).xy-.5)*vec2(1.,-1.);
      vec2 dn=mix(grains*1.27,chips*1.45,gravel);
      vec2 pressure=vec2(texture2D(traffic,uv+vec2(.00065,0.)).r,texture2D(traffic,uv+vec2(0.,.00065)).r);
      dn+=(pressure-wear.r)*.34+vec2(.79,.61)*sin(rake)*.048*strokes;
      dn-=normalize(p*vec2(1.,.52)+.0001)*sign(meters)*rut*cut*3.9;
      float nearSand=1.-smoothstep(8.,31.,length(vViewPosition));
      dn+=(texture2D(nS,p.yx*1.47).yx-.5)*nearSand*.95;
      normal=normalize(mat3(viewMatrix)*vec3(dn.x,1.,dn.y));`);
  };
  return m;
}
