import * as T from 'three';
import {clamp} from './core.ts';
import {height} from './world.ts';
import type {Tower} from './towers.ts';
import type {Actors, Husk} from './types.ts';

// One depth-tested batch for sub-pixel contact detail that fades out of the
// shadow map at range. The first instances are baked with the convoy.
export function contactShadows(scene: T.Scene){
  const geometry=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2);
  geometry.setIndex(quad.index);
  geometry.setAttribute('position',quad.attributes.position);
  function stream(name: string){
    const data=new T.InstancedBufferAttribute(new Float32Array(256*4),4);
    geometry.setAttribute(name,data.setUsage(T.DynamicDrawUsage));
    return data
  }
  const center=stream('anchor'),basis=stream('basis');
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,premultipliedAlpha:true,blending:T.MultiplyBlending,
    vertexShader:`
      attribute vec4 anchor,basis;
      varying vec2 local;
      varying float strength;
      void main(){
        local=position.xy;
        vec3 p=anchor.xyz;
        p.xz+=basis.xy*local.x+basis.zw*local.y;
        vec4 view=modelViewMatrix*vec4(p,1.);
        strength=anchor.w*(1.-smoothstep(95.,175.,-view.z));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec2 local;
      varying float strength;
      void main(){
        float m=max(0.,1.-dot(local,local));
        gl_FragColor=vec4(vec3(1.)-vec3(1.,.95,.84)*strength*m*m,1.);
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.renderOrder=-2;scene.add(mesh);
  let n=0;
  function put(x: number,y: number,z: number,c: number,s: number,rx: number,rz: number,alpha: number){
    if(n>=center.count)return;
    center.setXYZW(n,x,y+.023,z,alpha);
    basis.setXYZW(n,rx*c,-rx*s,-rz*s,-rz*c);
    n++
  }
  function convoy(x: number,z: number,yaw: number,ox?: boolean){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    function patch(u: number,v: number,rx: number,rz: number,alpha: number){
      const px=x+c*u+s*v,pz=z-s*u+c*v;
      put(px,height(px,pz),pz,c,s,rx,rz,alpha)
    }
    if(ox)patch(0,0,.66,1.38,.27);
    else patch(0,0,1.68,2.9,.34);
    for(const side of [-1,1])for(const end of [-1,1]){
      if(ox)patch(side*.22,end*.66-.07,.18,.26,.45);
      else patch(side*.98,end*1.25,.33,.65,.56)
    }
    geometry.instanceCount=n
  }
  function feet(list: Husk[]){
    for(const h of list){
      if(h.gone||h.st==='dead'||h.tower||h.boat||!h.f)continue;
      const c=Math.cos(h.yaw),s=Math.sin(h.yaw);
      for(const foot of h.f){
        const p=foot.p;
        const y=foot.sw?height(p.x,p.z):p.y;
        const weight=clamp(1-(p.y-y)*5);
        if(weight>.05)put(p.x+.05*s,y,p.z+.05*c,c,s,.21*h.scale,.32*h.scale,.46*weight)
      }
    }
  }
  let fixed: number | undefined;
  function update(husks: Actors,towers: Tower[]){
    fixed??=n;n=fixed;
    feet(husks.L);feet(husks.G);if(husks.V)feet(husks.V);
    for(const w of towers)for(const x of [-1.5,1.5])for(const z of [-1.5,1.5])
      put(w.x+x,height(w.x+x,w.z+z),w.z+z,1,0,.52,.52,.35);
    geometry.instanceCount=n;
    center.needsUpdate=basis.needsUpdate=true
  }
  return {convoy,update}
}
