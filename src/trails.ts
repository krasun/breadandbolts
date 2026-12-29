import {T} from './core.ts';
import type {Ghost, Shot} from './types.ts';

// Recover the last fraction of a second of each parabola from its current
// state. One depth-tested ribbon batch, no position history or particle churn.
// A shot on course to hit the player gets a longer, wider, pure white trail,
// which stays in the air for STAY seconds after the hit, the last FADE of them fading out.
interface Wake extends Ghost{hits:boolean;left:number}
const LENGTH=.3,STAY=3,FADE=.6;
export function makeTrails(scene: T.Scene,gravity: number){
  const count=192, geometry=new T.InstancedBufferGeometry();
  const strip=new T.PlaneGeometry(2,1,1,16);
  geometry.setIndex(strip.index);
  geometry.setAttribute('position',strip.attributes.position);
  const stream=(name: string)=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
    geometry.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
    return a
  };
  const head=stream('head'),speed=stream('speed'),threat=stream('threat');
  const mat=new T.ShaderMaterial({
    uniforms:{gravity:{value:gravity}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec4 head,speed,threat; // threat: will hit the player, fade
      uniform float gravity;
      varying vec3 ribbon;varying vec2 danger;
      void main(){
        float u=position.y+.5, t=head.w*u;
        vec3 p=head.xyz-speed.xyz*t;
        p.y-=.5*gravity*t*t;
        vec3 v=speed.xyz+vec3(0.,gravity*t,0.);
        vec3 eye=cameraPosition-p;
        vec3 side=cross(v,eye);
        float r=clamp(length(eye)*.00165,.009,.205)*(.68+abs(speed.w)*.45);
        p+=side*inversesqrt(max(dot(side,side),.00001))*position.x*r*mix((1.-.86*u*u)*(1.+.12*sin(u*21.)),4.*(1.-.6*u),threat.x);
        ribbon=vec3(position.x,u,speed.w);
        // Clear the last metres before the eye, where a ribbon would fill the view.
        float near=smoothstep(.8,4.,length(eye));
        danger=vec2(threat.x,threat.y*mix(1.,near,threat.x));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 ribbon;varying vec2 danger;
      void main(){
        float x=abs(ribbon.x),core=exp(-x*x*5.)*(1.-x);
        vec3 color=ribbon.z<0.?vec3(.84,.88,.90):vec3(.92,.78,.56);
        float u=1.-ribbon.y,a=core*u*sqrt(u)*min(1.,abs(ribbon.z)*1.25);
        color*=.95+.55*core*u;
        color=mix(color,vec3(1.),danger.x);
        a=mix(a,min(1.,core*1.5)*min(1.,u*1.6),danger.x)*danger.y;
        gl_FragColor=vec4(color,a);
      }`
  });
  const mesh=new T.Mesh(geometry,mat);
  mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh);
  let wakes: Wake[]=[];
  // Keep the trail of a shot that has just hit the player.
  const linger=(a: Shot)=>{
    if(!a.hurt)return;
    wakes.push({who:'e',hits:true,p:a.p.clone(),v:a.v.clone(),t:a.t,left:STAY});
    if(wakes.length>48)wakes.shift()
  };
  const step=(dt: number)=>{wakes=wakes.filter(w=>(w.left-=dt)>0)};
  const clear=()=>{wakes=[]};
  // In the bolt camera every trail is a plain one.
  const draw=(arrows: (Shot | Ghost)[],chain: number,warn: boolean)=>{
    let n=0;
    for(const a of (warn?[...arrows,...wakes]:arrows) as (Ghost&Partial<Wake>)[]){
      if(n===count)break;
      const mine=a.who==='p',enemy=a.who==='e',hits=warn&&a.hits,left=a.left===undefined?1:Math.min(1,a.left/FADE);
      const power=Math.min(1.4,a.v.length()/82);
      const alpha=mine?.62+Math.min(chain,5)*.018:enemy?.31:.46;
      head.setXYZW(n,a.p.x,a.p.y,a.p.z,hits?Math.min(a.t,LENGTH):Math.min(a.t,mine?.16:enemy?.105:.125));
      speed.setXYZW(n,a.v.x,a.v.y,a.v.z,(a.x?-1:1)*power*alpha);
      threat.setXYZW(n,hits?1:0,left,0,0);
      n++
    }
    geometry.instanceCount=n;mesh.visible=n>0;
    if(n)for(const a of [head,speed,threat]){
      a.clearUpdateRanges();a.addUpdateRange(0,n*4);a.needsUpdate=true
    }
  };
  return {draw,step,linger,clear,get wakes(){return wakes}}
}
